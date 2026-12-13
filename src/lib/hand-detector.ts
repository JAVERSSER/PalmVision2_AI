/**
 * Real hand detection for the live palm scanner, using MediaPipe's
 * HandLandmarker (21 landmarks per hand). Runs fully in the browser; no frame
 * leaves the device. The WASM runtime and model are served from /public/mediapipe
 * (see scripts/copy-mediapipe.mjs), and loaded lazily the first time the
 * camera opens.
 *
 * Frames must be the camera's real, unmirrored image. Seen from the palm side
 * (by its owner or by any camera), a left palm with fingers up has the thumb on
 * the left and a right palm has it on the right. Verified against MediaPipe's
 * own handedness on a sample photo.
 */
import type { HandLandmarker, NormalizedLandmark } from "@mediapipe/tasks-vision";

const WASM_PATH = "/mediapipe/wasm";
const MODEL_PATH = "/mediapipe/hand_landmarker.task";

export type HandIssue = "no_hand" | "whole_hand" | "move_closer" | "open_hand" | "wrong_hand";

export interface Point {
  x: number;
  y: number;
}

export interface HandCheck {
  issue: HandIssue | null;
  /** The 21 landmarks (normalised 0..1), or null if no hand was found. */
  points: Point[] | null;
  /** Mean landmark movement since the previous frame (normalised), Infinity if unknown. */
  motion: number;
}

/** Bone connections between the 21 landmarks, for drawing the hand skeleton. */
export const HAND_CONNECTIONS: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

// Landmark indices, see https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker
const WRIST = 0;
const INDEX_MCP = 5;
const PINKY_MCP = 17;
const FINGERS = [
  { pip: 6, tip: 8 },
  { pip: 10, tip: 12 },
  { pip: 14, tip: 16 },
  { pip: 18, tip: 20 },
];

// Tuning.
const EDGE_MARGIN = 0.02; // every landmark must be at least this far inside the frame
const MIN_HAND_SIZE = 0.4; // hand's larger bounding-box side, as a share of the frame
const FINGER_EXTENDED = 1.1; // tip must be this much farther from the wrist than the PIP joint
const MIN_EXTENDED = 4; // index..pinky all extended

type Mode = "VIDEO" | "IMAGE";
const loading: Record<Mode, Promise<HandLandmarker | null> | null> = { VIDEO: null, IMAGE: null };

function load(mode: Mode): Promise<HandLandmarker | null> {
  loading[mode] ??= (async () => {
    try {
      const { FilesetResolver, HandLandmarker } = await import("@mediapipe/tasks-vision");
      const fileset = await FilesetResolver.forVisionTasks(WASM_PATH);
      const create = (delegate: "GPU" | "CPU") =>
        HandLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: MODEL_PATH, delegate },
          runningMode: mode,
          numHands: 1,
          minHandDetectionConfidence: mode === "IMAGE" ? 0.5 : 0.6,
          minHandPresenceConfidence: mode === "IMAGE" ? 0.5 : 0.6,
          minTrackingConfidence: 0.5,
        });
      try {
        return await create("GPU");
      } catch {
        return await create("CPU");
      }
    } catch (err) {
      console.warn(`[hand-detector] MediaPipe (${mode}) failed to load`, err);
      loading[mode] = null; // allow a retry next time
      return null;
    }
  })();
  return loading[mode]!;
}

/** Loads the live (video) detector once (shared by every scanner on the page). Resolves to null if it can't load. */
export function loadHandDetector(): Promise<HandLandmarker | null> {
  return load("VIDEO");
}

/**
 * Finds the hand on a still photo with a fresh, full detection. The live (video)
 * detector can't be used for this: in VIDEO mode MediaPipe tracks the hand from
 * the previous frames, so on a still it can return a stale, shifted position and
 * the palm lines would be drawn off the hand.
 */
export async function detectHandInImage(image: HTMLCanvasElement): Promise<Point[] | null> {
  const detector = await load("IMAGE");
  if (!detector) return null;
  const landmarks = detector.detect(image).landmarks[0];
  return landmarks ? landmarks.map(({ x, y }) => ({ x, y })) : null;
}

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

export interface HandChecks {
  /** Fingertips and wrist are all inside the frame. */
  inFrame: boolean;
  /** Hand is big enough for its lines to be readable. */
  sizeOk: boolean;
  /** Index to pinky are extended. */
  open: boolean;
  /** Palm side of the expected hand faces the camera (true when no hand is expected). */
  palmFacing: boolean;
}

/**
 * Runs every hand check on a set of landmarks (normalised to the frame).
 * Landmarks alone can't tell palm from back: MediaPipe's handedness label
 * follows the same 2D geometry as sideOf, so it can't either (tested). The
 * palm side of still photos is checked by Claude vision instead (palm-trace.ts).
 */
export function handChecks(points: Point[], expectedHand: "left" | "right" | null): HandChecks {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const inFrame = minX >= EDGE_MARGIN && minY >= EDGE_MARGIN && maxX <= 1 - EDGE_MARGIN && maxY <= 1 - EDGE_MARGIN;
  const sizeOk = Math.max(maxX - minX, maxY - minY) >= MIN_HAND_SIZE;

  const wrist = points[WRIST];
  const extended = FINGERS.filter(({ pip, tip }) => dist(points[tip], wrist) > dist(points[pip], wrist) * FINGER_EXTENDED).length;
  const open = extended >= MIN_EXTENDED;

  // Correct hand, palm side: seeing the other side's turn means it's either the
  // other hand or the back of this hand (see sideOf).
  const palmFacing = !expectedHand || sideOf(points) === expectedHand;
  return { inFrame, sizeOk, open, palmFacing };
}

/**
 * Which hand this is, assuming its palm faces the camera (as the scanner asks):
 * in an unmirrored image the turn wrist → index → pinky is clockwise (y down)
 * for a left palm and counter-clockwise for a right palm. A back of hand
 * can't be told apart from the other hand's palm this way.
 */
export function sideOf(points: Point[]): "left" | "right" {
  const wrist = points[WRIST], a = points[INDEX_MCP], b = points[PINKY_MCP];
  const cross = (a.x - wrist.x) * (b.y - wrist.y) - (a.y - wrist.y) * (b.x - wrist.x);
  return cross > 0 ? "left" : "right";
}

/** The first failed check, in the order the user should fix them. */
export function firstIssue(checks: HandChecks): HandIssue | null {
  if (!checks.inFrame) return "whole_hand";
  if (!checks.sizeOk) return "move_closer";
  if (!checks.open) return "open_hand";
  if (!checks.palmFacing) return "wrong_hand";
  return null;
}

/**
 * Detects a hand in an unmirrored frame and says what (if anything) is wrong.
 * `expectedHand` enables the left/right + palm-side check.
 */
export function checkHand(
  detector: HandLandmarker,
  frame: HTMLCanvasElement,
  expectedHand: "left" | "right" | null,
  prev: Point[] | null,
): HandCheck {
  const result = detector.detectForVideo(frame, performance.now());
  const landmarks: NormalizedLandmark[] | undefined = result.landmarks[0];
  if (!landmarks) return { issue: "no_hand", points: null, motion: Infinity };
  const points = landmarks.map(({ x, y }) => ({ x, y }));

  let motion = Infinity;
  if (prev && prev.length === points.length) {
    motion = points.reduce((sum, p, i) => sum + dist(p, prev[i]), 0) / points.length;
  }
  return { issue: firstIssue(handChecks(points, expectedHand)), points, motion };
}
