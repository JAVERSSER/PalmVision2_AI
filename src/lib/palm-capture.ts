/**
 * Shared steps of a palm capture, used by the full scanner and the compact picker:
 * grab the sharpest of a short burst of camera frames, prepare the photo
 * (quality checks + re-encode), find the hand and trace its lines, and list
 * the quality checks for the "Check your image" review.
 */
import { handChecks, type Point } from "./hand-detector";
import { preparePhoto, sharpnessOf, type PreparedPhoto, type Region } from "./image-quality";
import { traceOnImage, type Trace } from "./palm-trace";

/**
 * Merges the trace into the photo. No hand found blocks the photo, and so
 * does a hand Claude judged to be the back, or couldn't tell ("unclear").
 * When Claude didn't answer at all ("unchecked"), the photo isn't blocked.
 */
function withTrace(prepared: PreparedPhoto, trace: Trace | null): PreparedPhoto {
  const photo = { ...prepared, ...trace };
  if (photo.blocking) return photo;
  if (!trace?.landmarks) return { ...photo, issue: "no_hand", blocking: true };
  if (trace?.facing === "back") return { ...photo, issue: "back_of_hand", blocking: true };
  if (trace?.facing === "unclear") return { ...photo, issue: "palm_unclear", blocking: true };
  return photo;
}

export interface Rect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

/** On capture, grab this many frames FRAME_GAP_MS apart and keep the sharpest (beats motion blur and focus hunting). */
const BURST_FRAMES = 5;
const FRAME_GAP_MS = 70;
/** Width of the copy used to compare burst frames' sharpness. */
const BURST_ANALYSIS_WIDTH = 480;

export const UPLOAD_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/pjpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/bmp",
  "image/avif",
  "image/heic",
  "image/heif",
];
/** File extensions accepted too, since some pickers (Files app, Finder, Windows) leave `file.type` blank. */
export const UPLOAD_EXTENSIONS = [".jpg", ".jpeg", ".jfif", ".png", ".webp", ".gif", ".bmp", ".avif", ".heic", ".heif"];
/** Value for the file input's `accept` attribute. */
export const UPLOAD_ACCEPT = [...UPLOAD_TYPES, ...UPLOAD_EXTENSIONS].join(",");

function isAcceptedImage(file: File) {
  const type = file.type.toLowerCase();
  if (UPLOAD_TYPES.includes(type)) return true;
  const name = file.name.toLowerCase();
  // Blank or generic type: fall back to the extension. Decoding still validates the content.
  if (!type || type === "application/octet-stream") return UPLOAD_EXTENSIONS.some((ext) => name.endsWith(ext));
  return false;
}
export const UPLOAD_MAX_MB = 15;

/** Grabs `rect` of the video a few times and returns the sharpest frame (null if the stream stopped). */
export async function grabSharpest(video: HTMLVideoElement, rect: Rect, region?: Region, isLive: () => boolean = () => true) {
  const { sx, sy, sw, sh } = rect;
  const aw = Math.min(BURST_ANALYSIS_WIDTH, sw);
  const ah = Math.round((aw * sh) / sw);
  const probe = document.createElement("canvas");
  probe.width = aw;
  probe.height = ah;
  const probeCtx = probe.getContext("2d", { willReadFrequently: true })!;
  let best = -1;
  let bestCanvas: HTMLCanvasElement | null = null;
  for (let i = 0; i < BURST_FRAMES; i++) {
    if (i > 0) await new Promise((resolve) => setTimeout(resolve, FRAME_GAP_MS));
    if (!isLive()) break;
    const frame = document.createElement("canvas");
    frame.width = sw;
    frame.height = sh;
    frame.getContext("2d")!.drawImage(video, sx, sy, sw, sh, 0, 0, sw, sh);
    probeCtx.drawImage(frame, 0, 0, aw, ah);
    const sharpness = sharpnessOf(probeCtx, aw, ah, region);
    if (sharpness > best) [best, bestCanvas] = [sharpness, frame];
  }
  return bestCanvas;
}

export type ProcessPhase = "quality" | "processing";

/** Quality-checks a captured frame and traces its lines. `livePoints` (normalised to the canvas) help if detection misses. */
export async function processCanvas(canvas: HTMLCanvasElement, livePoints: Point[] | null, onPhase?: (p: ProcessPhase) => void): Promise<PreparedPhoto> {
  onPhase?.("quality");
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
  if (!blob) return { dataUrl: "", width: 0, height: 0, issue: "unreadable", blocking: true };
  const tracing = traceOnImage(canvas, livePoints);
  const prepared = await preparePhoto(blob);
  if (!prepared.blocking) onPhase?.("processing");
  const trace = await tracing;
  return withTrace(prepared, trace);
}

/** Same for an uploaded photo. */
export async function processFile(file: Blob, onPhase?: (p: ProcessPhase) => void): Promise<PreparedPhoto> {
  onPhase?.("quality");
  const prepared = await preparePhoto(file);
  if (!prepared.dataUrl || prepared.blocking) return prepared;
  onPhase?.("processing");
  const img = new Image();
  img.src = prepared.dataUrl;
  await img.decode().catch(() => {});
  const canvas = document.createElement("canvas");
  canvas.width = prepared.width;
  canvas.height = prepared.height;
  canvas.getContext("2d")!.drawImage(img, 0, 0);
  const trace = await traceOnImage(canvas, null);
  return withTrace(prepared, trace);
}

/** Translation key (under palm.photo) of what's wrong with an upload, or null if it's fine. */
export function uploadError(file: File): { key: string; max?: number } | null {
  if (!isAcceptedImage(file)) return { key: "upload.errors.type" };
  if (file.size === 0) return { key: "upload.errors.empty" };
  if (file.size > UPLOAD_MAX_MB * 1024 * 1024) return { key: "upload.errors.size", max: UPLOAD_MAX_MB };
  return null;
}

export type CheckTone = "ok" | "warn" | "fail";
export interface ReviewCheck {
  tone: CheckTone;
  /** Translation key under palm.photo.review. */
  key: string;
}

/** The "Check your image" list: what was really measured on the photo. */
export function reviewChecks(photo: PreparedPhoto, expectedHand: "left" | "right" | null): ReviewCheck[] {
  const list: ReviewCheck[] = [];
  if (!photo.landmarks) {
    list.push({ tone: "fail", key: "noHand" });
  } else {
    const c = handChecks(photo.landmarks, expectedHand);
    list.push({ tone: "ok", key: "hand" });
    list.push(c.inFrame ? { tone: "ok", key: "inFrame" } : { tone: "warn", key: "cutOff" });
    list.push(c.sizeOk ? { tone: "ok", key: "sizeOk" } : { tone: "warn", key: "small" });
    list.push(c.open ? { tone: "ok", key: "open" } : { tone: "warn", key: "notOpen" });
    // Palm side, as Claude judged it.
    if (photo.facing === "back") list.push({ tone: "fail", key: "backOfHand" });
    else if (photo.facing === "unclear") list.push({ tone: "fail", key: "palmUnclear" });
    else if (expectedHand && !c.palmFacing) list.push({ tone: "warn", key: "backOrWrongHand" });
    else if (photo.facing === "palm") list.push({ tone: "ok", key: "palmFacing" });
    else list.push({ tone: "warn", key: "palmUnchecked" });
  }
  if (photo.issue === "too_small") list.push({ tone: "fail", key: "lowRes" });
  list.push(
    photo.issue === "too_dark"
      ? { tone: "fail", key: "tooDark" }
      : photo.issue === "too_bright"
        ? { tone: "fail", key: "tooBright" }
        : { tone: "ok", key: "lightOk" },
  );
  list.push(photo.issue === "blurry" ? { tone: "warn", key: "blurry" } : { tone: "ok", key: "sharp" });
  return list;
}

/** 0..100 summary of the checks (each warning costs 12 points, each failure 30). */
export function qualityScore(checks: ReviewCheck[]): number {
  const lost = checks.reduce((sum, c) => sum + (c.tone === "fail" ? 30 : c.tone === "warn" ? 12 : 0), 0);
  return Math.max(0, 100 - lost);
}

/** How far the hand leans from upright (wrist → middle-finger base), in degrees. */
export function handRotation(points: Point[]): number {
  const wrist = points[0], middle = points[9];
  return Math.abs((Math.atan2(middle.x - wrist.x, wrist.y - middle.y) * 180) / Math.PI);
}
