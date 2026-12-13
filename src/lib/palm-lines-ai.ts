/**
 * Asks the server (Claude vision) where the palm lines really run on a photo.
 * The result guides `tracePalmLines`, which then snaps each line onto the exact
 * crease pixels. It also says which side of the hand faces the camera: a back
 * of hand or an unsure answer comes back without lines and with side "back" /
 * "unclear". No answer at all (mock mode, failure, timeout) gives side
 * "unchecked" and no lines, so the caller falls back to the template.
 */
import { callApi } from "./api-client";
import type { Point } from "./hand-detector";
import type { Facing } from "./image-quality";
import { canvasToJpeg, enhanceCreases } from "./palm-crop";
import type { PalmLineConfidence, PalmLineGuides } from "./palm-lines";

/** Give up and draw the local estimate after this long. */
const TIMEOUT_MS = 45_000;

const ANCHORS = {
  wrist: 0,
  thumbBase: 1,
  thumbKnuckle: 2,
  indexKnuckle: 5,
  middleKnuckle: 9,
  ringKnuckle: 13,
  pinkyKnuckle: 17,
} as const;

export interface LineGuides {
  /** Which side of the hand Claude saw ("unchecked" when it didn't answer). */
  side: Facing;
  /** Null unless side is "palm" and the AI answered. */
  lines: PalmLineGuides | null;
  confidence: PalmLineConfidence | null;
}

const NO_ANSWER: LineGuides = { side: "unchecked", lines: null, confidence: null };

/** `canvas` is the upright palm crop; `landmarks` are normalised to it. */
export async function fetchLineGuides(canvas: HTMLCanvasElement, landmarks: Point[], enhance = true): Promise<LineGuides> {
  try {
    const [blob, enhanced] = await Promise.all([canvasToJpeg(canvas), enhance ? canvasToJpeg(enhanceCreases(canvas)) : null]);
    if (!blob) return NO_ANSWER;

    const anchors = Object.fromEntries(
      Object.entries(ANCHORS).map(([name, i]) => [name, { x: landmarks[i].x * canvas.width, y: landmarks[i].y * canvas.height }]),
    );
    const form = new FormData();
    form.set("data", JSON.stringify({ width: canvas.width, height: canvas.height, anchors }));
    form.set("photo", blob, "palm.jpg");
    if (enhanced) form.set("photoEnhanced", enhanced, "palm-enhanced.jpg");

    const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), TIMEOUT_MS));
    const res = await Promise.race([
      callApi<{ side: Facing; lines: PalmLineGuides | null; confidence: PalmLineConfidence | null }>("/api/palm/lines", form),
      timeout,
    ]);
    if (!res || !res.ok) return NO_ANSWER;
    if (res.side !== "palm") return { side: res.side ?? "unchecked", lines: null, confidence: null };
    return res.lines && res.confidence ? { side: "palm", lines: res.lines, confidence: res.confidence } : { ...NO_ANSWER, side: "palm" };
  } catch (err) {
    console.warn("[palm-lines] AI tracing failed", err);
    return NO_ANSWER;
  }
}
