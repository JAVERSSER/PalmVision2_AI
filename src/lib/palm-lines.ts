/**
 * Traces the four main palm lines (heart, head, life, fate) on the user's real
 * photo, fully in the browser.
 *
 *  1. Each line gets a "prior" path. Best: the path Claude vision traced on this
 *     photo (`guides`). Fallback: where that line normally runs, placed with
 *     the MediaPipe landmarks (any size, rotation, left or right).
 *  2. The photo is turned into a crease map: how much darker each pixel is than
 *     its surroundings (palm lines are thin dark valleys in the skin).
 *  3. Along each prior path, a dynamic-programming search (Viterbi) picks the
 *     smoothest path through the darkest creases within a corridor, so the drawn
 *     line snaps onto the real crease, and falls back to the prior where the
 *     photo shows nothing.
 *
 * All output points are normalised (0..1) to the photo, like the landmarks.
 */
import type { Point } from "./hand-detector";

export type PalmLineKey = "heart" | "head" | "life" | "fate";
/** Normalised points per line; an empty array means the line isn't visible (e.g. no fate line). */
export type PalmLines = Record<PalmLineKey, Point[]>;
/**
 * AI-traced paths (normalised). A line missing from the object falls back to the
 * template; `null` means the AI saw no such line, so none is drawn.
 */
export type PalmLineGuides = Partial<Record<PalmLineKey, Point[] | null>>;

/** "clear": seen on the photo; "uncertain": faint or only estimated; "none": not on this palm. */
export type LineConfidence = "clear" | "uncertain" | "none";
export type PalmLineConfidence = Record<PalmLineKey, LineConfidence>;

export const LINE_ORDER: PalmLineKey[] = ["life", "head", "heart", "fate"];

// Landmark indices (MediaPipe hand model).
const WRIST = 0;
const INDEX_MCP = 5;
const PINKY_MCP = 17;
/** Landmarks around the palm (wrist, thumb base, knuckles), in order around the outline. */
const PALM_OUTLINE = [0, 1, 2, 5, 9, 13, 17];
/** Polygon scale around its centre: full weight inside CORE, reduced weight up to OUTER, none beyond. */
const MASK_CORE = 1.08;
const MASK_OUTER = 1.25;
const MASK_OUTER_WEIGHT = 0.35;

/**
 * Control points in palm coordinates (s, t):
 *   s: 0 at the index knuckle, 1 at the pinky knuckle (negative = thumb side)
 *   t: 0 on the knuckle line, 1 at the wrist
 * The frame comes from the landmarks, so it already handles left vs right hands.
 */
const PRIORS: Record<PalmLineKey, { ctrl: [number, number][]; corridor: number }> = {
  heart: { ctrl: [[1.08, 0.26], [0.8, 0.25], [0.52, 0.22], [0.28, 0.15], [0.12, 0.05]], corridor: 0.09 },
  head: { ctrl: [[-0.12, 0.3], [0.15, 0.37], [0.45, 0.45], [0.72, 0.54], [0.88, 0.62]], corridor: 0.09 },
  life: { ctrl: [[-0.1, 0.32], [0.08, 0.48], [0.17, 0.66], [0.18, 0.84], [0.14, 0.98]], corridor: 0.08 },
  fate: { ctrl: [[0.46, 0.96], [0.45, 0.75], [0.42, 0.52], [0.38, 0.3]], corridor: 0.07 },
};

const ANALYSIS_WIDTH = 480;
const STATIONS = 44; // samples along each line
const OFFSETS = 25; // candidate positions across the corridor at each station
const MAX_JUMP = 2; // max change of offset index between neighbouring stations
const PRIOR_WEIGHT = 0.35; // pull towards the prior path
const SMOOTH_WEIGHT = 0.6; // penalty for bends
/** With an AI-traced guide the line is already in the right place: only fine-tune onto the groove. */
const GUIDE_CORRIDOR = 0.035;
const GUIDE_PRIOR_WEIGHT = 0.6;

/** Box blur via an integral image (radius r). */
export function boxBlur(src: Float32Array, w: number, h: number, r: number): Float32Array {
  const sat = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      row += src[y * w + x];
      sat[(y + 1) * (w + 1) + x + 1] = sat[y * (w + 1) + x + 1] + row;
    }
  }
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
      const s = sat[y1 * (w + 1) + x1] - sat[y0 * (w + 1) + x1] - sat[y1 * (w + 1) + x0] + sat[y0 * (w + 1) + x0];
      out[y * w + x] = s / ((x1 - x0) * (y1 - y0));
    }
  }
  return out;
}

function insidePolygon(poly: Point[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

function scalePolygon(poly: Point[], k: number): Point[] {
  const c = poly.reduce((acc, p) => ({ x: acc.x + p.x / poly.length, y: acc.y + p.y / poly.length }), { x: 0, y: 0 });
  return poly.map((p) => ({ x: c.x + (p.x - c.x) * k, y: c.y + (p.y - c.y) * k }));
}

/** Catmull-Rom spline through the control points, resampled evenly by arc length. */
function resample(ctrl: Point[], n: number): Point[] {
  const dense: Point[] = [];
  const P = [ctrl[0], ...ctrl, ctrl[ctrl.length - 1]];
  for (let i = 1; i < P.length - 2; i++) {
    const [p0, p1, p2, p3] = [P[i - 1], P[i], P[i + 1], P[i + 2]];
    for (let k = 0; k < 20; k++) {
      const t = k / 20, t2 = t * t, t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      dense.push({ x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y) });
    }
  }
  dense.push(ctrl[ctrl.length - 1]);
  const cum = [0];
  for (let i = 1; i < dense.length; i++) cum.push(cum[i - 1] + Math.hypot(dense[i].x - dense[i - 1].x, dense[i].y - dense[i - 1].y));
  const total = cum[cum.length - 1];
  const out: Point[] = [];
  let j = 0;
  for (let i = 0; i < n; i++) {
    const target = (total * i) / (n - 1);
    while (j < cum.length - 2 && cum[j + 1] < target) j++;
    const seg = cum[j + 1] - cum[j] || 1;
    const u = Math.min(1, (target - cum[j]) / seg);
    out.push({ x: dense[j].x + (dense[j + 1].x - dense[j].x) * u, y: dense[j].y + (dense[j + 1].y - dense[j].y) * u });
  }
  return out;
}

/**
 * Traces the palm lines on an image. `landmarks` are normalised to the image.
 * Returns null if the hand is too small to trace.
 */
export function tracePalmLines(
  image: CanvasImageSource & { width: number; height: number },
  landmarks: Point[],
  guides: PalmLineGuides | null = null,
): PalmLines | null {
  if (landmarks.length < 21) return null;
  const w = ANALYSIS_WIDTH;
  const h = Math.round((image.height / image.width) * w);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  const gray = new Float32Array(w * h);
  for (let i = 0, p = 0; i < data.length; i += 4, p++) gray[p] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];

  // Palm frame in analysis pixels.
  const px = (p: Point): Point => ({ x: p.x * w, y: p.y * h });
  const O = px(landmarks[INDEX_MCP]);
  const pinky = px(landmarks[PINKY_MCP]);
  const wrist = px(landmarks[WRIST]);
  const U = { x: pinky.x - O.x, y: pinky.y - O.y };
  const mid = { x: (O.x + pinky.x) / 2, y: (O.y + pinky.y) / 2 };
  const V = { x: wrist.x - mid.x, y: wrist.y - mid.y };
  const palmWidth = Math.hypot(U.x, U.y);
  if (palmWidth < 20) return null;
  const toImage = ([s, t]: [number, number]): Point => ({ x: O.x + s * U.x + t * V.x, y: O.y + s * U.y + t * V.y });

  // Crease map: local mean minus fine detail, relative to brightness (lighting-independent).
  const fine = boxBlur(gray, w, h, 1);
  const coarse = boxBlur(gray, w, h, Math.max(3, Math.round(palmWidth * 0.06)));
  const crease = new Float32Array(w * h);
  for (let i = 0; i < crease.length; i++) crease[i] = Math.max(0, (coarse[i] - fine[i]) / (coarse[i] + 12));

  // Keep only creases on the palm. Without this the search snaps onto the dark
  // edge between the hand and the background, or onto the finger-base creases.
  const outline = PALM_OUTLINE.map((i) => px(landmarks[i]));
  const core = scalePolygon(outline, MASK_CORE);
  const outer = scalePolygon(outline, MASK_OUTER);
  const bx0 = Math.max(0, Math.floor(Math.min(...outer.map((p) => p.x))));
  const bx1 = Math.min(w - 1, Math.ceil(Math.max(...outer.map((p) => p.x))));
  const by0 = Math.max(0, Math.floor(Math.min(...outer.map((p) => p.y))));
  const by1 = Math.min(h - 1, Math.ceil(Math.max(...outer.map((p) => p.y))));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (x < bx0 || x > bx1 || y < by0 || y > by1) crease[i] = 0;
      else if (!insidePolygon(core, x, y)) crease[i] *= insidePolygon(outer, x, y) ? MASK_OUTER_WEIGHT : 0;
    }
  }

  // Normalise by a high percentile of the crease values inside the palm area.
  const samples: number[] = [];
  for (let s = -0.1; s <= 1.1; s += 0.05) {
    for (let t = 0; t <= 1; t += 0.05) {
      const p = toImage([s, t]);
      const x = Math.round(p.x), y = Math.round(p.y);
      if (x >= 0 && y >= 0 && x < w && y < h && insidePolygon(core, x, y)) samples.push(crease[y * w + x]);
    }
  }
  samples.sort((a, b) => a - b);
  const scale = samples[Math.floor(samples.length * 0.95)] || 1;

  const sample = (x: number, y: number) => {
    if (x < 0 || y < 0 || x > w - 2 || y > h - 2) return 0;
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    const i = y0 * w + x0;
    const v =
      crease[i] * (1 - fx) * (1 - fy) + crease[i + 1] * fx * (1 - fy) + crease[i + w] * (1 - fx) * fy + crease[i + w + 1] * fx * fy;
    return Math.min(1.5, v / scale);
  };

  const result = {} as PalmLines;
  for (const key of LINE_ORDER) {
    const guide = guides?.[key];
    if (guide === null) {
      // The AI saw no such line on this palm (common for the fate line): draw nothing.
      result[key] = [];
      continue;
    }
    const useGuide = !!guide && guide.length >= 3;
    const prior = useGuide
      ? resample(guide.map(px), STATIONS)
      : resample(PRIORS[key].ctrl.map(toImage), STATIONS);
    const radius = (useGuide ? GUIDE_CORRIDOR : PRIORS[key].corridor) * palmWidth;
    const priorWeight = useGuide ? GUIDE_PRIOR_WEIGHT : PRIOR_WEIGHT;

    // Unit normals along the prior path.
    const normals = prior.map((_, i) => {
      const a = prior[Math.max(0, i - 1)], b = prior[Math.min(prior.length - 1, i + 1)];
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      return { x: -(b.y - a.y) / len, y: (b.x - a.x) / len };
    });
    const offset = (k: number) => ((k / (OFFSETS - 1)) * 2 - 1) * radius;
    const at = (i: number, k: number): Point => ({ x: prior[i].x + normals[i].x * offset(k), y: prior[i].y + normals[i].y * offset(k) });

    // Unary cost: dark crease is cheap; far from the prior costs a little.
    const unary = (i: number, k: number) => {
      const p = at(i, k);
      const rel = (k / (OFFSETS - 1)) * 2 - 1;
      return -sample(p.x, p.y) + priorWeight * rel * rel;
    };

    // Viterbi.
    let cost = new Float32Array(OFFSETS);
    const back: Int8Array[] = [];
    for (let k = 0; k < OFFSETS; k++) cost[k] = unary(0, k);
    for (let i = 1; i < STATIONS; i++) {
      const next = new Float32Array(OFFSETS);
      const from = new Int8Array(OFFSETS);
      for (let k = 0; k < OFFSETS; k++) {
        let best = Infinity, arg = k;
        for (let d = -MAX_JUMP; d <= MAX_JUMP; d++) {
          const j = k + d;
          if (j < 0 || j >= OFFSETS) continue;
          const c = cost[j] + SMOOTH_WEIGHT * (d * d) / (MAX_JUMP * MAX_JUMP);
          if (c < best) [best, arg] = [c, j];
        }
        next[k] = best + unary(i, k);
        from[k] = arg;
      }
      back.push(from);
      cost = next;
    }
    let k = 0;
    for (let j = 1; j < OFFSETS; j++) if (cost[j] < cost[k]) k = j;
    const path: Point[] = new Array(STATIONS);
    for (let i = STATIONS - 1; i >= 0; i--) {
      path[i] = at(i, k);
      if (i > 0) k = back[i - 1][k];
    }

    // Light smoothing so the drawn stroke flows like a pen line.
    const smooth = path.map((p, i) => {
      if (i === 0 || i === path.length - 1) return p;
      const a = path[i - 1], b = path[i + 1];
      return { x: (a.x + 2 * p.x + b.x) / 4, y: (a.y + 2 * p.y + b.y) / 4 };
    });
    result[key] = smooth.map((p) => ({ x: Math.min(1, Math.max(0, p.x / w)), y: Math.min(1, Math.max(0, p.y / h)) }));
  }
  return result;
}

/** Smooth SVG path (Catmull-Rom → cubic Bézier) through points scaled to w × h. */
export function linePath(points: Point[], w: number, h: number): string {
  const P = points.map((p) => ({ x: p.x * w, y: p.y * h }));
  if (P.length < 2) return "";
  let d = `M${P[0].x.toFixed(1)} ${P[0].y.toFixed(1)}`;
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += ` C${c1.x.toFixed(1)} ${c1.y.toFixed(1)} ${c2.x.toFixed(1)} ${c2.y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

/** Point at fraction `f` (0..1) of a polyline's length, in normalised coordinates. */
export function pointAlong(points: Point[], f: number, w: number, h: number): Point {
  const lens = [0];
  for (let i = 1; i < points.length; i++) {
    lens.push(lens[i - 1] + Math.hypot((points[i].x - points[i - 1].x) * w, (points[i].y - points[i - 1].y) * h));
  }
  const target = lens[lens.length - 1] * Math.min(1, Math.max(0, f));
  let i = 1;
  while (i < lens.length - 1 && lens[i] < target) i++;
  const u = (target - lens[i - 1]) / (lens[i] - lens[i - 1] || 1);
  return { x: points[i - 1].x + (points[i].x - points[i - 1].x) * u, y: points[i - 1].y + (points[i].y - points[i - 1].y) * u };
}
