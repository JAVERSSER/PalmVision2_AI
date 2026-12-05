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
  const done = (issue: HandIssue | null): HandCheck => ({ issue, points, motion });

  // Whole hand inside the frame (fingertips and wrist not cut off).
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  if (minX < EDGE_MARGIN || minY < EDGE_MARGIN || maxX > 1 - EDGE_MARGIN || maxY > 1 - EDGE_MARGIN) {
    return done("whole_hand");
  }

  // Big enough for the lines to be readable.
  if (Math.max(maxX - minX, maxY - minY) < MIN_HAND_SIZE) return done("move_closer");

  // Fingers open.
  const wrist = points[WRIST];
  const extended = FINGERS.filter(({ pip, tip }) => dist(points[tip], wrist) > dist(points[pip], wrist) * FINGER_EXTENDED).length;
  if (extended < MIN_EXTENDED) return done("open_hand");

  // Correct hand, palm side. In image coordinates (y down) the turn wrist → index → pinky
  // is clockwise for a left palm and counter-clockwise for a right palm. Seeing
  // the wrong turn means it's either the other hand or the back of this hand.
  if (expectedHand) {
    const a = points[INDEX_MCP], b = points[PINKY_MCP];
    const cross = (a.x - wrist.x) * (b.y - wrist.y) - (a.y - wrist.y) * (b.x - wrist.x);
    const looksLeftPalm = cross > 0;
    if (looksLeftPalm !== (expectedHand === "left")) return done("wrong_hand");
  }

  return done(null);
}
