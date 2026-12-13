"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { PALM_OUTLINE } from "@/components/art/PalmIllustration";
import type { HandLandmarker } from "@mediapipe/tasks-vision";
import {
  analyzeLiveFrame,
  regionAround,
  type LiveHint,
  type PreparedPhoto,
} from "@/lib/image-quality";
import { checkHand, loadHandDetector, type Point } from "@/lib/hand-detector";
import {
  grabSharpest,
  processCanvas,
  processFile,
  uploadError as checkUpload,
  UPLOAD_MAX_MB,
  UPLOAD_ACCEPT,
} from "@/lib/palm-capture";
import { PalmLineReveal } from "./PalmLineReveal";
import { HandSkeleton } from "./HandSkeleton";

type CameraState = "idle" | "starting" | "live" | "error";
type InputMode = "camera" | "upload";
type Facing = "environment" | "user";
/** What the picker is doing with a captured or uploaded image. */
type Phase = "idle" | "quality" | "processing";

/** Frame aspect ratio (width / height), matches the aspect-[3/4] viewfinder. */
const FRAME_RATIO = 3 / 4;
const MIN_SHORT_SIDE = 600;
/** Auto-scan: check a frame every CHECK_MS; capture after READY_CHECKS good frames in a row. */
const CHECK_MS = 200;
const READY_CHECKS = 5; // ≈ 1 s of a steady, well-lit palm
const ANALYSIS_WIDTH = 256;
/** Max mean landmark movement per check (share of the frame) that still counts as "still". */
const HAND_STILL = 0.02;
/** Stop waiting for the hand detector after this long and use the basic skin check. */
const DETECTOR_TIMEOUT_MS = 6000;
/** Blurry frames don't count towards auto-capture, unless focus still hasn't settled after this long. */
const BLURRY_GRACE_MS = 8000;

const SCAN_GREEN = "#3ddc84";

/** What to tell the user about the traced lines. */
function lineStatus(
  photo: PreparedPhoto,
  t: (key: "good" | "traced" | "estimated" | "unclear") => string,
) {
  if (!photo.lines) return { tone: "ok", text: t("good") };
  // The fate line is often missing on real palms, so only the three main lines count.
  const main = (["heart", "head", "life"] as const).map(
    (k) => photo.confidence?.[k] ?? "uncertain",
  );
  if (main.filter((c) => c === "none").length >= 2)
    return { tone: "warn", text: t("unclear") };
  return main.every((c) => c === "clear")
    ? { tone: "ok", text: t("traced") }
    : { tone: "warn", text: t("estimated") };
}

/** Centre crop of the video matching the 3:4 frame the user sees. */
function cropRect(vw: number, vh: number) {
  let sw = vw,
    sh = vh;
  if (vw / vh > FRAME_RATIO) sw = Math.round(vh * FRAME_RATIO);
  else sh = Math.round(vw / FRAME_RATIO);
  return { sx: (vw - sw) / 2, sy: (vh - sh) / 2, sw, sh };
}

const LIGHT_TONE = {
  tabs: "bg-mist",
  tabOn: "bg-white text-navy shadow-sm",
  tabOff: "text-ink/65 hover:text-navy",
  frame: "bg-navy",
  dragRing: "ring-rose",
  statusInfo: "bg-mist text-navy",
  statusOk: "bg-mist text-navy",
  statusWarn: "bg-blush text-ink",
  statusError: "bg-blush text-[#8a0f30]",
  primary: "btn-primary",
  secondary: "btn-outline",
};

/** Night-sky colours, matching the zodiac sign and birth chart pages. */
const DARK_TONE: typeof LIGHT_TONE = {
  tabs: "border border-white/10 bg-[#0b1530]",
  tabOn: "bg-[#e8b96a] text-[#0b1530] shadow-sm",
  tabOff: "text-white/65 hover:text-[#f6e7c8]",
  frame: "border border-white/10 bg-[radial-gradient(ellipse_at_top,#16275a_0%,#0b1530_70%)]",
  dragRing: "ring-[#e8b96a]",
  statusInfo: "border border-white/10 bg-white/[0.05] text-white/85",
  statusOk: "border border-[#3ddc84]/30 bg-[#3ddc84]/10 text-[#a7f3c9]",
  statusWarn: "border border-[#fbbf24]/30 bg-[#fbbf24]/10 text-[#fde68a]",
  statusError: "border border-[#f87171]/30 bg-[#f87171]/10 text-[#fecaca]",
  primary:
    "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[10px] bg-[linear-gradient(110deg,#f6e7c8,#e8b96a)] px-6 py-2.5 font-extrabold text-[#0b1530] transition-opacity disabled:cursor-not-allowed disabled:opacity-50",
  secondary:
    "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[10px] border border-white/20 px-6 py-2.5 font-semibold text-white transition-colors hover:border-[#e8b96a] hover:text-[#f6e7c8] disabled:cursor-not-allowed disabled:opacity-50",
};

/**
 * Compact palm picker (compatibility form) with two inputs:
 *  - Camera: live view inside a hand-shaped guide with the detected hand's
 *    skeleton drawn on it; captures automatically once a palm is centred, well
 *    lit and held steady. If the live camera can't be opened (no HTTPS,
 *    permission denied, old browser), falls back to the phone's camera app.
 *  - Upload: drop or pick a photo.
 * Either way the image is checked and its palm lines traced. The palm reading
 * page uses the full PalmScanner instead.
 */
export function PhotoPicker({
  photo,
  onPhoto,
  serverError,
  compact = false,
  hand: expectedHand = null,
  tone = "light",
}: {
  /** "dark" matches the night-sky pages (compatibility). */
  tone?: "light" | "dark";
  /** Which hand is being scanned; flips the guide outline to match. */
  hand?: "left" | "right" | null;
  photo: PreparedPhoto | null;
  onPhoto: (photo: PreparedPhoto | null) => void;
  serverError?: string | null;
  compact?: boolean;
}) {
  const t = useTranslations("palm.photo");
  const c = tone === "dark" ? DARK_TONE : LIGHT_TONE;
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fallbackRef = useRef<HTMLInputElement>(null);
  const uploadRef = useRef<HTMLInputElement>(null);
  const [camera, setCamera] = useState<CameraState>("idle");
  const [mode, setMode] = useState<InputMode>("camera");
  const [facing, setFacing] = useState<Facing>("environment");
  const [canSwitch, setCanSwitch] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const checking = phase !== "idle";
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [hint, setHint] = useState<LiveHint>("no_hand");
  const [progress, setProgress] = useState(0); // 0..1 towards auto-capture
  // Camera frames are analysed and captured unmirrored, on purpose: the raw frame is
  // the real hand (a left palm stays a left palm). Only what's shown on screen is
  // mirrored for front cameras and laptop webcams, like a mirror, so moving your
  // hand right moves it right on screen. The user can flip it back.
  const [mirrored, setMirrored] = useState(false);
  // Full-screen camera view (the card is small, especially on a laptop).
  const [expanded, setExpanded] = useState(false);
  // MediaPipe hand detector: undefined while loading, null if it failed (skin check fallback).
  const detectorRef = useRef<HandLandmarker | null | undefined>(undefined);
  const [points, setPoints] = useState<Point[] | null>(null);
  const pointsRef = useRef<Point[] | null>(null);
  pointsRef.current = points;
  // True from a fresh capture until the line-drawing animation has finished.
  const [revealing, setRevealing] = useState(false);
  // Camera-shutter flash, bumped on every capture.
  const [flash, setFlash] = useState(0);
  // Phone flashlight (torch): only offered when the camera supports it (mainly Android Chrome).
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);

  function stopCamera() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setTorchOn(false);
    setTorchSupported(false);
  }

  async function toggleTorch() {
    const [track] = streamRef.current?.getVideoTracks() ?? [];
    if (!track) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      setTorchSupported(false);
    }
  }

  // Release the camera when the component goes away.
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopCamera();
    };
  }, []);

  async function startCamera(useFacing: Facing = facing) {
    // Start loading the hand detector in parallel with the camera permission prompt.
    if (!detectorRef.current) {
      detectorRef.current = undefined;
      void loadHandDetector().then((detector) => {
        detectorRef.current = detector;
      });
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamera("error");
      return;
    }
    setCamera("starting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: useFacing },
          width: { ideal: 2560 },
          height: { ideal: 1440 },
        },
      });
      // The user left the step while the permission prompt was open: don't keep the camera on.
      if (!mountedRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      // Ask for continuous autofocus where the browser supports it (mainly Android Chrome).
      const [track] = stream.getVideoTracks();
      const caps = (track?.getCapabilities?.() ?? {}) as {
        focusMode?: string[];
        torch?: boolean;
      };
      if (caps.focusMode?.includes("continuous")) {
        track
          .applyConstraints({
            advanced: [{ focusMode: "continuous" } as MediaTrackConstraintSet],
          })
          .catch(() => {});
      }
      setTorchSupported(!!caps.torch);
      setTorchOn(false);
      setFacing(useFacing);
      // Many webcams don't say which way they face: on a computer it's a front camera;
      // on a phone, trust the camera we asked for.
      const settings = track?.getSettings?.() ?? {};
      const reported =
        settings.facingMode === "user" || settings.facingMode === "environment"
          ? settings.facingMode
          : null;
      const mobile =
        /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
        navigator.maxTouchPoints > 1;
      setMirrored((reported ?? (mobile ? useFacing : "user")) === "user");
      setUploadError(null);
      // Offer "switch camera" only when there is more than one.
      navigator.mediaDevices
        .enumerateDevices?.()
        .then(
          (devices) =>
            mountedRef.current &&
            setCanSwitch(
              devices.filter((d) => d.kind === "videoinput").length > 1,
            ),
        )
        .catch(() => {});
      onPhoto(null);
      setRevealing(false);
      setHint("loading");
      setPoints(null);
      setProgress(0);
      setCamera("live");
    } catch {
      stopCamera();
      setCamera("error");
    }
  }

  function cancelCamera() {
    stopCamera();
    setCamera("idle");
  }

  function switchCamera() {
    stopCamera();
    void startCamera(facing === "environment" ? "user" : "environment");
  }

  function chooseMode(next: InputMode) {
    if (next === mode) return;
    if (camera === "live" || camera === "starting") cancelCamera();
    if (camera === "error") setCamera("idle");
    setUploadError(null);
    setMode(next);
  }

  /** Checks an uploaded file's type and size before reading it. */
  function acceptUpload(file: File | undefined) {
    setUploadError(null);
    if (!file) return;
    const problem = checkUpload(file);
    if (problem)
      return setUploadError(
        t(problem.key, { max: problem.max ?? UPLOAD_MAX_MB }),
      );
    void handlePickedFile(file);
  }

  const capturingRef = useRef(false);

  async function capture() {
    const video = videoRef.current;
    if (
      !video ||
      !video.videoWidth ||
      !streamRef.current ||
      capturingRef.current
    )
      return;
    capturingRef.current = true;
    const vw = video.videoWidth;
    const vh = video.videoHeight;

    // Crop to the 3:4 frame the user sees, unless that makes the photo too small.
    let { sx, sy, sw, sh } = cropRect(vw, vh);
    const cropped = Math.min(sw, sh) >= MIN_SHORT_SIDE;
    if (!cropped) ({ sx, sy, sw, sh } = { sx: 0, sy: 0, sw: vw, sh: vh });
    // Last live landmarks are relative to the 3:4 crop: only reusable if we kept it.
    const livePoints = cropped ? pointsRef.current : null;
    // Compare sharpness on the hand only, so a sharp background can't win.
    const region = livePoints ? regionAround(livePoints) : undefined;

    // Burst: keep the sharpest of a few frames.
    const canvas = await grabSharpest(
      video,
      { sx, sy, sw, sh },
      region,
      () => !!streamRef.current,
    );
    capturingRef.current = false;
    if (!canvas) return;

    stopCamera();
    setCamera("idle");
    setFlash((n) => n + 1);
    navigator.vibrate?.(60);
    const result = {
      ...(await processCanvas(canvas, livePoints, setPhase)),
      mirrored,
    };
    setRevealing(!!result.lines && !result.blocking);
    onPhoto(result);
    setPhase("idle");
  }

  /** Photo from the phone's camera app (fallback): prepare it and trace its lines too. */
  async function handlePickedFile(file: File) {
    onPhoto(null);
    setRevealing(false);
    const result = await processFile(file, setPhase);
    setRevealing(!!result.lines && !result.blocking);
    onPhoto(result);
    setPhase("idle");
  }

  // Keep the latest capture() for the interval below without restarting it.
  const captureRef = useRef(capture);
  captureRef.current = capture;

  // While live: attach the stream, then analyse frames and auto-capture.
  useEffect(() => {
    if (camera !== "live") return;
    const video = videoRef.current;
    if (!video || !streamRef.current) return;
    video.srcObject = streamRef.current;
    video.play().catch(() => {});

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    let prevGray: Float32Array | null = null;
    let prevPoints: Point[] | null = null;
    let streak = 0;
    const openedAt = performance.now();

    const timer = window.setInterval(() => {
      if (!video.videoWidth || video.readyState < 2) return;
      const { sx, sy, sw, sh } = cropRect(video.videoWidth, video.videoHeight);
      const w = ANALYSIS_WIDTH;
      const h = Math.round((w * sh) / sw);
      canvas.width = w;
      canvas.height = h;
      // Analyse exactly the region the captured photo will contain.
      ctx.drawImage(video, sx, sy, sw, sh, 0, 0, w, h);

      // Slow network / device: don't block auto-scan forever on the detector download.
      if (
        detectorRef.current === undefined &&
        performance.now() - openedAt > DETECTOR_TIMEOUT_MS
      ) {
        detectorRef.current = null;
      }
      const detector = detectorRef.current;
      let next: LiveHint;
      if (detector === undefined) {
        next = "loading"; // never auto-capture before the detector is ready
      } else if (detector) {
        const hand = checkHand(detector, canvas, expectedHand, prevPoints);
        prevPoints = hand.points;
        setPoints(hand.points);
        if (hand.issue) next = hand.issue;
        else {
          const light = analyzeLiveFrame(
            ctx,
            w,
            h,
            null,
            true,
            regionAround(hand.points!),
          ).hint;
          next =
            light !== "ready"
              ? light
              : hand.motion > HAND_STILL
                ? "hold_still"
                : "ready";
        }
      } else {
        // Fallback: basic skin/brightness/motion check.
        const frame = analyzeLiveFrame(ctx, w, h, prevGray);
        prevGray = frame.gray;
        next = frame.hint;
      }

      // Only sharp frames count, so the auto-capture doesn't take a blurry photo. If the camera
      // can't focus for a long time, blurry frames count too (the user can also capture manually).
      // A single bad frame only slows the scan down instead of wiping out the progress.
      const good =
        next === "ready" ||
        (next === "blurry" && performance.now() - openedAt > BLURRY_GRACE_MS);
      streak = good ? streak + 1 : Math.max(0, streak - 1);
      setHint(next);
      setProgress(Math.min(1, streak / READY_CHECKS));
      if (streak >= READY_CHECKS) {
        window.clearInterval(timer);
        void captureRef.current();
      }
    }, CHECK_MS);

    return () => window.clearInterval(timer);
  }, [camera, expectedHand]);

  const live = camera === "live";
  const locked = live && hint === "ready";
  const fullscreen = expanded && live;

  // Leave full screen when the camera stops (photo taken or cancelled).
  useEffect(() => {
    if (!live) setExpanded(false);
  }, [live]);

  // Full screen: Escape closes it and the page behind doesn't scroll.
  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) =>
      e.key === "Escape" && setExpanded(false);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [fullscreen]);

  const status = uploadError
    ? { tone: "error", text: uploadError }
    : checking
      ? {
          tone: "info",
          text: t(phase === "processing" ? "tracing" : "checking"),
        }
      : revealing && photo && !serverError
        ? { tone: "info", text: t("tracing") }
        : camera === "starting"
          ? { tone: "info", text: t("starting") }
          : camera === "error"
            ? { tone: "warn", text: t("cameraError") }
            : live
              ? {
                  tone: locked ? "ok" : "info",
                  text: t(`live.${hint}`, {
                    hand: expectedHand ? t(`hands.${expectedHand}`) : "",
                  }),
                }
              : serverError
                ? { tone: "error", text: serverError }
                : photo?.issue
                  ? {
                      tone: photo.blocking ? "error" : "warn",
                      text: t(`quality.${photo.issue}`),
                    }
                  : photo
                    ? lineStatus(photo, t)
                    : null;

  const showDropZone = mode === "upload" && !photo?.dataUrl && !checking;

  return (
    <div className="space-y-4">
      {/* Input method: live camera or photo upload. */}
      <div
        role="tablist"
        aria-label={t("mode.label")}
        className={`mx-auto grid max-w-xs grid-cols-2 gap-1 rounded-full p-1 ${c.tabs}`}
      >
        {(["camera", "upload"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            disabled={checking}
            onClick={() => chooseMode(m)}
            className={`flex min-h-10 items-center justify-center gap-2 rounded-full px-3 text-sm font-semibold transition-colors ${
              mode === m ? c.tabOn : c.tabOff
            }`}
          >
            <svg
              viewBox="0 0 24 24"
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              {m === "camera" ? (
                <>
                  <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
                  <circle cx="12" cy="13" r="3" />
                </>
              ) : (
                <>
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <path d="M17 8l-5-5-5 5M12 3v12" />
                </>
              )}
            </svg>
            {t(`mode.${m}`)}
          </button>
        ))}
      </div>

      <div
        className={
          fullscreen
            ? "fixed inset-0 z-[100] flex flex-col items-center justify-center gap-4 bg-[#050a18]/95 p-4 backdrop-blur"
            : "contents"
        }
        role={fullscreen ? "dialog" : undefined}
        aria-modal={fullscreen || undefined}
        aria-label={fullscreen ? t("title") : undefined}
      >
        <div
          className={`relative mx-auto aspect-[3/4] overflow-hidden rounded-3xl ${c.frame} ${
            fullscreen
              ? "w-auto shadow-2xl"
              : `w-full ${compact ? "max-w-[220px]" : "max-w-xs"}`
          } ${dragging ? `ring-4 ${c.dragRing}` : ""}`}
          style={
            fullscreen
              ? {
                  height:
                    "min(calc(100dvh - 7rem), calc((100vw - 2rem) * 4 / 3))",
                }
              : undefined
          }
          onDragOver={(e) => {
            if (mode !== "upload" || checking) return;
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            if (mode !== "upload" || checking) return;
            e.preventDefault();
            setDragging(false);
            acceptUpload(e.dataTransfer.files?.[0]);
          }}
        >
          {showDropZone ? (
            <button
              type="button"
              onClick={() => uploadRef.current?.click()}
              className="absolute inset-0 z-10 flex flex-col items-center justify-end gap-1 bg-navy/40 p-6 pb-8 text-center text-white"
            >
              <svg
                viewBox="0 0 24 24"
                className="mb-1 h-8 w-8"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <path d="M17 8l-5-5-5 5M12 3v12" />
              </svg>
              <span className="font-semibold">{t("upload.title")}</span>
              <span className="text-sm text-white/75">
                {t("upload.hint", { max: UPLOAD_MAX_MB })}
              </span>
            </button>
          ) : null}
          {live ? (
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className={`h-full w-full object-cover ${mirrored ? "-scale-x-100" : ""}`}
            />
          ) : photo?.dataUrl && photo.lines && !photo.blocking ? (
            // The user's own palm with their traced lines drawn on it.
            <PalmLineReveal
              key={photo.dataUrl}
              src={photo.dataUrl}
              width={photo.width}
              height={photo.height}
              lines={photo.lines}
              confidence={photo.confidence}
              alt={t("previewAlt")}
              animate={revealing}
              onDone={() => setRevealing(false)}
              mirrored={photo.mirrored}
            />
          ) : photo?.dataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- local data URL preview
            <img
              src={photo.dataUrl}
              alt={t("previewAlt")}
              className={`h-full w-full object-cover ${photo.mirrored ? "-scale-x-100" : ""}`}
            />
          ) : null}
          {/* Everything drawn in camera-frame coordinates is flipped together with the video. */}
          <div
            className={`pointer-events-none absolute inset-0 ${(live ? mirrored : photo?.mirrored) ? "-scale-x-100" : ""}`}
          >
            {/* Guide overlay: hand outline; turns green and solid when a palm is locked on. Hidden once lines are drawn. */}
            <svg
              viewBox="0 0 260 410"
              className={`pointer-events-none absolute inset-0 h-full w-full p-6 ${!live && photo?.lines && !photo.blocking ? "hidden" : ""}`}
              role="img"
              aria-label={t("guideAlt")}
              fill="none"
            >
              {/* PALM_OUTLINE is a left palm seen from the palm side (thumb on the left); mirror it for the right hand. */}
              <path
                d={PALM_OUTLINE}
                transform={
                  expectedHand === "right"
                    ? "translate(260 0) scale(-1 1)"
                    : undefined
                }
                stroke={
                  locked ? "#3ddc84" : photo || live ? "#ffffff" : "#cfe0ff"
                }
                strokeOpacity={photo && !live ? 0.55 : 0.9}
                strokeWidth={locked ? 4 : 3}
                strokeDasharray={locked ? undefined : "8 8"}
                strokeLinecap="round"
                className="transition-all duration-200"
              />
            </svg>
            {live &&
              points &&
              (() => {
                // Scan beam sweeping over the detected hand's bounding box.
                const xs = points.map((p) => p.x),
                  ys = points.map((p) => p.y);
                const [x0, x1, y0, y1] = [
                  Math.min(...xs),
                  Math.max(...xs),
                  Math.min(...ys),
                  Math.max(...ys),
                ];
                return (
                  <div
                    className="pointer-events-none absolute transition-all duration-200"
                    style={{
                      left: `${x0 * 100}%`,
                      top: `${y0 * 100}%`,
                      width: `${(x1 - x0) * 100}%`,
                      height: `${(y1 - y0) * 100}%`,
                    }}
                    aria-hidden
                  >
                    <div className="pv-scan-beam absolute inset-x-[-6%]">
                      <div
                        className="h-[2px] -translate-y-1/2"
                        style={{
                          background: locked ? SCAN_GREEN : "#5ab0ff",
                          boxShadow: `0 0 14px 4px ${locked ? "rgba(61,220,132,0.7)" : "rgba(90,176,255,0.7)"}`,
                        }}
                      />
                    </div>
                  </div>
                );
              })()}
            {live && points && (
              <HandSkeleton
                points={points}
                aspect={FRAME_RATIO}
                color={locked ? SCAN_GREEN : "#a78bfa"}
              />
            )}
          </div>
          {live && (
            // Viewfinder corner brackets.
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-3 h-[calc(100%-1.5rem)] w-[calc(100%-1.5rem)]"
              aria-hidden
            >
              {[
                "M0 12V0H12",
                "M88 0H100V12",
                "M100 88V100H88",
                "M12 100H0V88",
              ].map((d) => (
                <path
                  key={d}
                  d={d}
                  fill="none"
                  stroke={locked ? SCAN_GREEN : "#ffffff"}
                  strokeWidth="3"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                  className="transition-colors duration-200"
                />
              ))}
            </svg>
          )}
          {live && (
            <div
              className="absolute inset-x-6 bottom-4 flex items-center gap-2"
              aria-hidden
            >
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/25">
                <div
                  className="h-full rounded-full bg-[#3ddc84] transition-[width] duration-200"
                  style={{ width: `${progress * 100}%` }}
                />
              </div>
              <span className="w-9 text-right text-xs font-semibold tabular-nums text-white">
                {Math.round(progress * 100)}%
              </span>
            </div>
          )}
          {live && torchSupported && (
            // Flashlight toggle: lights up the palm so its lines show clearly.
            <button
              type="button"
              onClick={() => void toggleTorch()}
              aria-pressed={torchOn}
              aria-label={torchOn ? t("lightOff") : t("lightOn")}
              title={torchOn ? t("lightOff") : t("lightOn")}
              className={`absolute right-4 top-[4.25rem] flex h-11 w-11 items-center justify-center rounded-full shadow-lg backdrop-blur transition-colors ${
                torchOn ? "bg-[#ffd54a] text-navy" : "bg-black/45 text-white"
              }`}
            >
              <svg
                viewBox="0 0 24 24"
                className="h-6 w-6"
                fill={torchOn ? "currentColor" : "none"}
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z" />
              </svg>
            </button>
          )}
          {live && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-pressed={fullscreen}
              aria-label={fullscreen ? t("exitFullscreen") : t("fullscreen")}
              title={fullscreen ? t("exitFullscreen") : t("fullscreen")}
              className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-black/45 text-white shadow-lg backdrop-blur"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                {fullscreen ? (
                  <path d="M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6" />
                ) : (
                  <path d="M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6" />
                )}
              </svg>
            </button>
          )}
          {live && (
            <button
              type="button"
              onClick={() => setMirrored((v) => !v)}
              aria-pressed={mirrored}
              aria-label={t("flip")}
              title={t("flip")}
              className={`absolute left-4 flex h-11 w-11 items-center justify-center rounded-full shadow-lg backdrop-blur transition-colors ${
                canSwitch ? "top-[4.25rem]" : "top-4"
              } ${mirrored ? "bg-white/85 text-navy" : "bg-black/45 text-white"}`}
            >
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <path d="M12 3v18" />
                <path d="M8 7 3 12l5 5V7z" />
                <path d="M16 7l5 5-5 5V7z" />
              </svg>
            </button>
          )}
          {live && canSwitch && (
            <button
              type="button"
              onClick={switchCamera}
              aria-label={t("switchCamera")}
              title={t("switchCamera")}
              className="absolute left-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-black/45 text-white shadow-lg backdrop-blur"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <path d="M3 12a9 9 0 0 1 15.5-6.2L21 8" />
                <path d="M21 3v5h-5" />
                <path d="M21 12a9 9 0 0 1-15.5 6.2L3 16" />
                <path d="M3 21v-5h5" />
              </svg>
            </button>
          )}
          {checking && (
            <div
              className="absolute inset-0 grid place-items-center bg-navy/55"
              aria-hidden
            >
              <span className="h-10 w-10 animate-spin rounded-full border-4 border-white/30 border-t-white" />
            </div>
          )}
          {flash > 0 && (
            <div
              key={flash}
              className="pv-flash pointer-events-none absolute inset-0 bg-white"
              aria-hidden
            />
          )}
        </div>
        {fullscreen && (
          <div className="flex w-full max-w-md flex-col items-center gap-3">
            <p
              aria-live="polite"
              className={`text-center text-[15px] font-medium ${locked ? "text-[#3ddc84]" : "text-white/85"}`}
            >
              {status?.text}
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                className="btn-outline-light"
                onClick={cancelCamera}
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => void capture()}
              >
                {t("capture")}
              </button>
            </div>
          </div>
        )}
      </div>

      {status && !fullscreen && (
        <p
          role={status.tone === "error" ? "alert" : "status"}
          aria-live="polite"
          className={`rounded-2xl px-4 py-3 text-[15px] font-medium ${
            status.tone === "error" ? c.statusError : status.tone === "warn" ? c.statusWarn : status.tone === "ok" ? c.statusOk : c.statusInfo
          }`}
        >
          {status.text}
        </p>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
        {live ? (
          <>
            <button
              type="button"
              className={c.secondary}
              onClick={cancelCamera}
            >
              {t("cancel")}
            </button>
            {/* Manual override in case auto-scan doesn't lock on (unusual light, gloves…). */}
            <button
              type="button"
              className={c.secondary}
              onClick={() => void capture()}
            >
              {t("capture")}
            </button>
          </>
        ) : camera === "error" ? (
          <>
            <button
              type="button"
              className={c.primary}
              onClick={() => fallbackRef.current?.click()}
            >
              {t("openCameraApp")}
            </button>
            <button
              type="button"
              className={c.secondary}
              onClick={() => chooseMode("upload")}
            >
              {t("upload.instead")}
            </button>
            <button
              type="button"
              className={c.secondary}
              onClick={() => void startCamera()}
            >
              {t("tryAgain")}
            </button>
          </>
        ) : mode === "upload" ? (
          photo?.dataUrl || checking ? (
            <button
              type="button"
              className={c.secondary}
              disabled={checking}
              onClick={() => uploadRef.current?.click()}
            >
              {t("upload.another")}
            </button>
          ) : (
            <button
              type="button"
              className={c.primary}
              onClick={() => uploadRef.current?.click()}
            >
              {t("upload.choose")}
            </button>
          )
        ) : (
          <button
            type="button"
            className={c.primary}
            disabled={camera === "starting" || checking}
            onClick={() => void startCamera()}
          >
            {photo ? t("rescan") : t("scan")}
          </button>
        )}
      </div>

      <input
        ref={uploadRef}
        type="file"
        accept={UPLOAD_ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          acceptUpload(file);
        }}
      />
      {/* Fallback only: capture="environment" opens the phone's rear camera app. */}
      <input
        ref={fallbackRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          await handlePickedFile(file);
        }}
      />
    </div>
  );
}
