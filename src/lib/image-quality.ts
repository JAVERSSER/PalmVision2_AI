/**
 * Browser-side photo preparation and quality checks, run before upload:
 *  1. Decode the file, applying EXIF rotation.
 *  2. Check resolution, brightness and sharpness (variance of the Laplacian).
 *  3. Re-encode as a JPEG with a max side of 2048 px. Smaller uploads mean a
 *     faster AI response, and re-encoding drops EXIF metadata such as GPS location.
 */
import type { Point } from "./hand-detector";
import type { PalmLineConfidence, PalmLines } from "./palm-lines";

export type QualityIssue = "too_small" | "too_dark" | "too_bright" | "blurry" | "unreadable" | "no_hand" | "back_of_hand" | "palm_unclear";

/**
 * Which side of the hand Claude vision saw. "unclear" is Claude's own answer
 * (blocks the photo); "unchecked" means Claude wasn't asked or didn't answer
 * (mock-AI mode, no credits, network error, timeout, rate limit), which doesn't block.
 */
export type Facing = "palm" | "back" | "unclear" | "unchecked";

export interface PreparedPhoto {
  dataUrl: string; // JPEG, for preview and localStorage
  width: number;
  height: number;
  /** Blocking problems prevent continuing; "blurry" is only a warning. */
  issue: QualityIssue | null;
  blocking: boolean;
  /** Palm lines traced on this photo (normalised points), if a hand was found. */
  lines?: PalmLines | null;
  /** The same lines, normalised to the upright palm crop (see palm-crop.ts). */
  cropLines?: PalmLines | null;
  /** How sure we are of each traced line. */
  confidence?: PalmLineConfidence | null;
  /** The 21 hand landmarks (normalised to the photo), used to crop the palm. */
  landmarks?: Point[] | null;
  /** Palm or back of the hand toward the camera, as Claude vision saw it (see Facing). */
  facing?: Facing;
  /**
   * Display only: taken with a front camera / webcam, so it is shown like a
   * mirror (as the user saw it while scanning). The image data, landmarks and
   * lines are never flipped; the analysis always uses the real hand.
   */
  mirrored?: boolean;
}

const MAX_SIDE = 2048;
const MIN_SHORT_SIDE = 600;
const ANALYSIS_SIDE = 400;

// Thresholds tuned for palm photos: skin is smooth, so blur detection is lenient.
const DARK_MEAN = 55;
const BRIGHT_MEAN = 228;
const BLUR_VARIANCE = 14;

async function decode(file: Blob): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch (err) {
    // Only Safari decodes HEIC natively; elsewhere convert it to JPEG first.
    if (!(await isHeic(file))) throw err;
    const jpeg = await heicToJpeg(file);
    return createImageBitmap(jpeg, { imageOrientation: "from-image" });
  }
}

/** HEIC/HEIF brands found after "ftyp" at byte 4 (checked by content, since file.type is often blank). */
const HEIC_BRANDS = ["heic", "heix", "heim", "heis", "hevc", "hevx", "mif1", "msf1"];

async function isHeic(file: Blob): Promise<boolean> {
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (head.length < 12) return false;
  const text = String.fromCharCode(...head.subarray(4, 12));
  return text.startsWith("ftyp") && HEIC_BRANDS.includes(text.slice(4));
}

async function heicToJpeg(file: Blob): Promise<Blob> {
  // Loaded on demand: the library is large and touches `window` at import time.
  const { default: heic2any } = await import("heic2any");
  const out = await heic2any({ blob: file, toType: "image/jpeg", quality: 0.92 });
  return Array.isArray(out) ? out[0] : out;
}

function drawScaled(bitmap: ImageBitmap, maxSide: number) {
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(bitmap, 0, 0, w, h);
  return { canvas, ctx, w, h };
}

/** Region of an image as fractions (0..1) of its width and height. */
export interface Region {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

const CENTRE: Region = { x0: 0.1, y0: 0.1, x1: 0.9, y1: 0.9 };

/**
 * Mean luminance (0–255) and Laplacian variance of a grayscale version. The
 * sharpness is measured inside `region` only (default: the central 80%), so a
 * sharp background can't hide a blurry hand.
 */
function measure(ctx: CanvasRenderingContext2D, w: number, h: number, region: Region = CENTRE) {
  const { data } = ctx.getImageData(0, 0, w, h);
  const gray = new Float32Array(w * h);
  let sum = 0;
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    const y = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    gray[p] = y;
    sum += y;
  }
  const mean = sum / gray.length;

  // 4-neighbour Laplacian over the region.
  const x0 = Math.floor(w * region.x0), x1 = Math.ceil(w * region.x1);
  const y0 = Math.floor(h * region.y0), y1 = Math.ceil(h * region.y1);
  let lapSum = 0, lapSq = 0, n = 0;
  for (let y = Math.max(1, y0); y < Math.min(h - 1, y1); y++) {
    for (let x = Math.max(1, x0); x < Math.min(w - 1, x1); x++) {
      const i = y * w + x;
      const lap = gray[i - 1] + gray[i + 1] + gray[i - w] + gray[i + w] - 4 * gray[i];
      lapSum += lap;
      lapSq += lap * lap;
      n++;
    }
  }
  if (!n) return { mean, sharpness: 0 };
  const lapMean = lapSum / n;
  return { mean, sharpness: lapSq / n - lapMean * lapMean };
}

export async function preparePhoto(file: Blob): Promise<PreparedPhoto> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await decode(file);
  } catch {
    return { dataUrl: "", width: 0, height: 0, issue: "unreadable", blocking: true };
  }

  const { width, height } = bitmap;
  const small = drawScaled(bitmap, ANALYSIS_SIDE);
  const { mean, sharpness } = measure(small.ctx, small.w, small.h);
  const full = drawScaled(bitmap, MAX_SIDE);
  bitmap.close();
  const dataUrl = full.canvas.toDataURL("image/jpeg", 0.88);

  let issue: QualityIssue | null = null;
  if (Math.min(width, height) < MIN_SHORT_SIDE) issue = "too_small";
  else if (mean < DARK_MEAN) issue = "too_dark";
  else if (mean > BRIGHT_MEAN) issue = "too_bright";
  else if (sharpness < BLUR_VARIANCE) issue = "blurry";

  return { dataUrl, width: full.w, height: full.h, issue, blocking: issue !== null && issue !== "blurry" };
}

/** Sharpness (Laplacian variance) of `region` of a canvas, for picking the sharpest of several frames. */
export function sharpnessOf(ctx: CanvasRenderingContext2D, w: number, h: number, region?: Region): number {
  return measure(ctx, w, h, region).sharpness;
}

/** Bounding box of landmarks (normalised), padded and clamped to the image. */
export function regionAround(points: { x: number; y: number }[], pad = 0.03): Region {
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
  return {
    x0: Math.max(0, Math.min(...xs) - pad),
    y0: Math.max(0, Math.min(...ys) - pad),
    x1: Math.min(1, Math.max(...xs) + pad),
    y1: Math.min(1, Math.max(...ys) + pad),
  };
}

/** Converts a data URL back to a Blob for multipart upload. */
export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  return (await fetch(dataUrl)).blob();
}

/* ------------------------------------------------------------------ */
/* Live auto-scan: cheap per-frame checks on a small downscaled frame. */
/* ------------------------------------------------------------------ */

export type LiveHint =
  | "loading"
  | "no_hand"
  | "whole_hand"
  | "move_closer"
  | "open_hand"
  | "wrong_hand"
  | "too_dark"
  | "too_bright"
  | "hold_still"
  | "blurry"
  | "ready";

export interface LiveFrame {
  hint: LiveHint;
  gray: Float32Array; // pass back in as `prev` to measure motion
}

// Live thresholds. The analysis frame is small, so blur detection is lenient;
// the full-size check in preparePhoto still runs after capture.
const LIVE_SKIN_RATIO = 0.35; // share of the centre that must look like skin
const LIVE_MOTION = 7; // mean absolute grey change between frames
const LIVE_BLUR = 20;

/** Skin test in YCbCr space; works across a wide range of skin tones. */
function isSkin(r: number, g: number, b: number) {
  const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
  const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
  return cb >= 77 && cb <= 127 && cr >= 133 && cr <= 173;
}

/**
 * Checks one viewfinder frame: is the light OK, is it in focus, and (unless
 * `handChecked`, i.e. MediaPipe already found and tracked the hand) is a palm
 * filling the centre and is the camera steady? `prev` is the previous frame's grey data.
 * `handRegion` (the detected hand's box) is where focus is measured.
 */
export function analyzeLiveFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  prev: Float32Array | null,
  handChecked = false,
  handRegion?: Region,
): LiveFrame {
  const { data } = ctx.getImageData(0, 0, w, h);
  const gray = new Float32Array(w * h);
  let sum = 0;
  let skin = 0, centre = 0;
  const cx0 = w * 0.2, cx1 = w * 0.8, cy0 = h * 0.25, cy1 = h * 0.85;
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const y = 0.299 * r + 0.587 * g + 0.114 * b;
    gray[p] = y;
    sum += y;
    const x = p % w, row = (p / w) | 0;
    if (x >= cx0 && x < cx1 && row >= cy0 && row < cy1) {
      centre++;
      if (isSkin(r, g, b)) skin++;
    }
  }
  const mean = sum / gray.length;

  let motion = Infinity;
  if (prev && prev.length === gray.length) {
    let diff = 0;
    for (let p = 0; p < gray.length; p++) diff += Math.abs(gray[p] - prev[p]);
    motion = diff / gray.length;
  }

  let hint: LiveHint;
  if (mean < DARK_MEAN) hint = "too_dark";
  else if (mean > BRIGHT_MEAN) hint = "too_bright";
  else if (!handChecked && skin / centre < LIVE_SKIN_RATIO) hint = "no_hand";
  else if (!handChecked && motion > LIVE_MOTION) hint = "hold_still";
  else {
    const { sharpness } = measure(ctx, w, h, handRegion);
    hint = sharpness < LIVE_BLUR ? "blurry" : "ready";
  }
  return { hint, gray };
}
