/** Finds the hand on a photo and traces its palm lines. Shared by the scanner and the accuracy test. */
import { detectHandInImage, type Point } from "./hand-detector";
import type { PreparedPhoto } from "./image-quality";
import { cropPalm } from "./palm-crop";
import { LINE_ORDER, tracePalmLines, type PalmLineConfidence, type PalmLines } from "./palm-lines";
import { fetchLineGuides } from "./palm-lines-ai";

/** Side of the copy the hand detector reads. */
const TRACE_DETECT_SIDE = 640;

export type Trace = Pick<PreparedPhoto, "lines" | "cropLines" | "confidence" | "landmarks" | "facing">;

const ESTIMATED: PalmLineConfidence = { heart: "uncertain", head: "uncertain", life: "uncertain", fate: "uncertain" };

function shrink(image: HTMLCanvasElement, side: number): HTMLCanvasElement {
  const scale = Math.min(1, side / Math.max(image.width, image.height));
  const small = document.createElement("canvas");
  small.width = Math.round(image.width * scale);
  small.height = Math.round(image.height * scale);
  small.getContext("2d")!.drawImage(image, 0, 0, small.width, small.height);
  return small;
}

export const findHand = (image: HTMLCanvasElement) => detectHandInImage(shrink(image, TRACE_DETECT_SIDE));

/**
 * Traces the lines on an upright close-up of the palm, where the creases are
 * largest. `useAi` false skips the AI (facing is then "unchecked"); `usedAi`
 * says whether it really guided the result. Unless Claude confirms the palm
 * side, no lines are traced: only the landmarks and facing come back.
 */
export async function traceWithHand(image: HTMLCanvasElement, points: Point[], useAi = true): Promise<{ trace: Trace; usedAi: boolean } | null> {
  const crop = cropPalm(image, points);
  if (!crop) return null;
  const cropPoints = points.map(crop.frame.toCrop);
  // Claude vision checks the palm side and finds where each line really runs; the local tracer then snaps it onto the crease.
  const guides = useAi ? await fetchLineGuides(crop.canvas, cropPoints) : null;
  const facing = guides?.side ?? "unchecked";
  if (facing === "back" || facing === "unclear") return { usedAi: false, trace: { landmarks: points, facing } };
  const cropLines = tracePalmLines(crop.canvas, cropPoints, guides?.lines ?? null);
  if (!cropLines) return { usedAi: false, trace: { landmarks: points, facing } };
  return {
    usedAi: !!guides?.lines,
    trace: {
      landmarks: points,
      facing,
      cropLines,
      lines: Object.fromEntries(LINE_ORDER.map((k) => [k, cropLines[k].map(crop.frame.toPhoto)])) as PalmLines,
      // Without the AI's guidance the lines are only where they usually run.
      confidence: guides?.confidence ?? ESTIMATED,
    },
  };
}

/** The earlier method (AI looks at the whole photo, no close-up), kept only for comparison. Null if the AI didn't answer. */
export async function traceWholePhoto(image: HTMLCanvasElement, points: Point[]): Promise<PalmLines | null> {
  const guides = await fetchLineGuides(shrink(image, 1024), points, false);
  return guides.lines && tracePalmLines(image, points, guides.lines);
}

/**
 * Returns null when no hand is found. When a hand is found but its lines
 * can't be traced (back of hand, palm side not confirmed, crop failed), only
 * its landmarks and facing are returned; a palm that couldn't be cropped
 * counts as "unchecked", since Claude never saw it.
 */
export async function traceOnImage(image: HTMLCanvasElement, fallbackPoints: Point[] | null): Promise<Trace | null> {
  try {
    const points = (await findHand(image)) ?? fallbackPoints;
    if (!points) return null;
    return (await traceWithHand(image, points))?.trace ?? { landmarks: points, facing: "unchecked" };
  } catch (err) {
    console.warn("[palm-lines] tracing failed", err);
    return null;
  }
}
