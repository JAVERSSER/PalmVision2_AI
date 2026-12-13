/**
 * Scores traced palm lines against lines marked by hand (see /dev/accuracy).
 * The rules are fixed here, before looking at any results, so they can't be
 * adjusted to flatter the numbers.
 */
import type { Point } from "./hand-detector";

/** A traced point counts as on the line if it is within this share of the palm's width. */
export const TOLERANCE = 0.05;
/** A traced line is correct if its overlap with the marked line (F1) reaches this. */
export const PASS_F1 = 0.7;

export interface LineScore {
  /** Line marked by hand as visible / drawn by the app. */
  expected: boolean;
  drawn: boolean;
  correct: boolean;
  /** 0..1 overlap, null unless the line is both marked and drawn. */
  f1: number | null;
  /** Mean distance between the two lines as a share of the palm's width. */
  distance: number | null;
}

/** Evenly spaced points along a polyline. */
function spread(points: Point[], n = 80): Point[] {
  const cum = [0];
  for (let i = 1; i < points.length; i++) cum.push(cum[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  const total = cum[cum.length - 1];
  let j = 1;
  return Array.from({ length: n }, (_, i) => {
    const target = (total * i) / (n - 1);
    while (j < points.length - 1 && cum[j] < target) j++;
    const u = (target - cum[j - 1]) / (cum[j] - cum[j - 1] || 1);
    return { x: points[j - 1].x + (points[j].x - points[j - 1].x) * u, y: points[j - 1].y + (points[j].y - points[j - 1].y) * u };
  });
}

const nearest = (p: Point, line: Point[]) => Math.min(...line.map((q) => Math.hypot(p.x - q.x, p.y - q.y)));
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** `truth` and `drawn` are in pixels; an empty array means "no such line". */
export function scoreLine(truth: Point[], drawn: Point[], palmWidth: number): LineScore {
  const expected = truth.length >= 2;
  const isDrawn = drawn.length >= 2;
  if (!expected || !isDrawn) return { expected, drawn: isDrawn, correct: expected === isDrawn, f1: null, distance: null };
  const a = spread(truth), b = spread(drawn);
  const ab = a.map((p) => nearest(p, b) / palmWidth);
  const ba = b.map((p) => nearest(p, a) / palmWidth);
  const recall = mean(ab.map((d) => (d <= TOLERANCE ? 1 : 0)));
  const precision = mean(ba.map((d) => (d <= TOLERANCE ? 1 : 0)));
  const f1 = precision + recall ? (2 * precision * recall) / (precision + recall) : 0;
  return { expected, drawn: isDrawn, correct: f1 >= PASS_F1, f1, distance: (mean(ab) + mean(ba)) / 2 };
}

/** 95% Wilson interval for k correct out of n: the honest range when n is small. */
export function wilson(k: number, n: number): [number, number] {
  if (!n) return [0, 1];
  const z = 1.96, p = k / n, d = 1 + (z * z) / n;
  const c = (p + (z * z) / (2 * n)) / d;
  const m = (z / d) * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return [Math.max(0, c - m), Math.min(1, c + m)];
}
