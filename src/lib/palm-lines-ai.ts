/**
 * Asks the server (Claude vision) where the palm lines really run on a photo.
 * The result guides `tracePalmLines`, which then snaps each line onto the exact
 * crease pixels. Resolves to null on any failure or in mock mode, so the caller
 * falls back to the landmark-only estimate.
 */
import { callApi } from "./api-client";
import type { Point } from "./hand-detector";
import type { PalmLineGuides } from "./palm-lines";

/** Long side of the copy sent to the AI: enough detail to see the creases, still a fast upload. */
const SEND_SIDE = 1024;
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

export async function fetchLineGuides(image: HTMLCanvasElement, landmarks: Point[]): Promise<PalmLineGuides | null> {
  try {
    const scale = Math.min(1, SEND_SIDE / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
    if (!blob) return null;

    const anchors = Object.fromEntries(
      Object.entries(ANCHORS).map(([name, i]) => [name, { x: landmarks[i].x * canvas.width, y: landmarks[i].y * canvas.height }]),
    );
    const form = new FormData();
    form.set("data", JSON.stringify({ width: canvas.width, height: canvas.height, anchors }));
    form.set("photo", blob, "palm.jpg");

    const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), TIMEOUT_MS));
    const res = await Promise.race([callApi<{ lines: PalmLineGuides | null }>("/api/palm/lines", form), timeout]);
    return res && res.ok ? res.lines : null;
  } catch (err) {
    console.warn("[palm-lines] AI tracing failed", err);
    return null;
  }
}
