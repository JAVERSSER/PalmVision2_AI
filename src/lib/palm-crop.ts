/**
 * Cuts the palm out of a photo and turns it upright (fingers up), so the AI and
 * the line tracer see the creases large instead of mostly fingers and background.
 * Runs in the browser.
 */
import type { Point } from "./hand-detector";
import { boxBlur } from "./palm-lines";

const WRIST = 0;
const INDEX_MCP = 5;
const MIDDLE_MCP = 9;
const PINKY_MCP = 17;
/** Wrist, thumb base and knuckles: the landmarks that surround the palm. */
const PALM = [0, 1, 2, 5, 9, 13, 17];
/** Space kept around those landmarks (share of the palm's width); the palm's real edge lies outside them. */
const PAD = 0.3;
/** Long side of the crop in pixels. */
const CROP_SIDE = 1024;

export interface PalmFrame {
  width: number;
  height: number;
  /** Canvas transform (a, b, c, d, e, f) that draws the photo into the crop. */
  transform: [number, number, number, number, number, number];
  /** Normalised (0..1) photo point → normalised crop point, and back. */
  toCrop: (p: Point) => Point;
  toPhoto: (p: Point) => Point;
}

/** Works out the upright crop for a photo of w × h pixels. Null if the hand is too small. */
export function palmFrame(landmarks: Point[], w: number, h: number): PalmFrame | null {
  if (landmarks.length < 21) return null;
  const px = landmarks.map((p) => ({ x: p.x * w, y: p.y * h }));
  const palmWidth = Math.hypot(px[PINKY_MCP].x - px[INDEX_MCP].x, px[PINKY_MCP].y - px[INDEX_MCP].y);
  const len = Math.hypot(px[WRIST].x - px[MIDDLE_MCP].x, px[WRIST].y - px[MIDDLE_MCP].y);
  if (palmWidth < 20 || len < 20) return null;

  // Axes of the upright crop, in photo pixels: `down` runs middle knuckle → wrist.
  const down = { x: (px[WRIST].x - px[MIDDLE_MCP].x) / len, y: (px[WRIST].y - px[MIDDLE_MCP].y) / len };
  const right = { x: down.y, y: -down.x };
  const rotated = PALM.map((i) => ({
    x: px[i].x * right.x + px[i].y * right.y,
    y: px[i].x * down.x + px[i].y * down.y,
  }));
  const pad = palmWidth * PAD;
  const x0 = Math.min(...rotated.map((p) => p.x)) - pad;
  const x1 = Math.max(...rotated.map((p) => p.x)) + pad;
  const y0 = Math.min(...rotated.map((p) => p.y)) - pad;
  const y1 = Math.max(...rotated.map((p) => p.y)) + pad;
  const s = CROP_SIDE / Math.max(x1 - x0, y1 - y0);
  const width = Math.round((x1 - x0) * s);
  const height = Math.round((y1 - y0) * s);

  return {
    width,
    height,
    transform: [s * right.x, s * down.x, s * right.y, s * down.y, -s * x0, -s * y0],
    toCrop: (p) => {
      const x = p.x * w, y = p.y * h;
      return {
        x: ((x * right.x + y * right.y - x0) * s) / width,
        y: ((x * down.x + y * down.y - y0) * s) / height,
      };
    },
    toPhoto: (p) => {
      const u = (p.x * width) / s + x0, v = (p.y * height) / s + y0;
      return { x: (u * right.x + v * down.x) / w, y: (u * right.y + v * down.y) / h };
    },
  };
}

export interface PalmCrop {
  frame: PalmFrame;
  canvas: HTMLCanvasElement;
}

export function cropPalm(image: HTMLCanvasElement | HTMLImageElement, landmarks: Point[]): PalmCrop | null {
  const frame = palmFrame(landmarks, image.width, image.height);
  if (!frame) return null;
  const canvas = document.createElement("canvas");
  canvas.width = frame.width;
  canvas.height = frame.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.fillStyle = "#808080"; // parts of the crop that lie outside the photo
  ctx.fillRect(0, 0, frame.width, frame.height);
  ctx.imageSmoothingQuality = "high";
  ctx.setTransform(...frame.transform);
  ctx.drawImage(image, 0, 0);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  return { frame, canvas };
}

/** Greyscale copy with uneven light removed and the creases' contrast boosted. */
export function enhanceCreases(source: HTMLCanvasElement): HTMLCanvasElement {
  const { width: w, height: h } = source;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(source, 0, 0);
  const img = ctx.getImageData(0, 0, w, h);
  const { data } = img;
  const gray = new Float32Array(w * h);
  for (let i = 0, p = 0; i < data.length; i += 4, p++) gray[p] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  const fine = boxBlur(gray, w, h, 1);
  const coarse = boxBlur(gray, w, h, Math.round(w * 0.04));
  for (let p = 0, i = 0; p < gray.length; p++, i += 4) {
    const v = 150 + (400 * (fine[p] - coarse[p])) / (coarse[p] + 12); // Uint8ClampedArray clamps to 0..255
    data[i] = data[i + 1] = data[i + 2] = v;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

export const canvasToJpeg = (canvas: HTMLCanvasElement) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88));
