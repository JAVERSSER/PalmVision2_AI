"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { PALM_OUTLINE } from "@/components/art/PalmIllustration";
import type { HandLandmarker } from "@mediapipe/tasks-vision";
import { analyzeLiveFrame, preparePhoto, regionAround, sharpnessOf, type LiveHint, type PreparedPhoto } from "@/lib/image-quality";
import { checkHand, detectHandInImage, loadHandDetector, type Point } from "@/lib/hand-detector";
import { tracePalmLines, type PalmLines } from "@/lib/palm-lines";
import { fetchLineGuides } from "@/lib/palm-lines-ai";
import { PalmLineReveal } from "./PalmLineReveal";

type CameraState = "idle" | "starting" | "live" | "error";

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
/** On capture, grab this many frames FRAME_GAP_MS apart and keep the sharpest (beats motion blur and focus hunting). */
const BURST_FRAMES = 5;
const FRAME_GAP_MS = 70;
/** Width of the copy used to compare burst frames' sharpness. */
const BURST_ANALYSIS_WIDTH = 480;

const SCAN_GREEN = "#3ddc84";

/** Side of the copy the hand detector reads when tracing a captured photo. */
const TRACE_DETECT_SIDE = 640;

/**
 * Finds the hand on a still image (fresh detection, not the live tracker) and
 * traces its palm lines. Returns null when no hand is found (the photo is still usable).
 */
async function traceOnImage(image: HTMLCanvasElement, fallbackPoints: Point[] | null): Promise<PalmLines | null> {
  try {
    const scale = Math.min(1, TRACE_DETECT_SIDE / Math.max(image.width, image.height));
    const small = document.createElement("canvas");
    small.width = Math.round(image.width * scale);
    small.height = Math.round(image.height * scale);
    small.getContext("2d")!.drawImage(image, 0, 0, small.width, small.height);
    const points = (await detectHandInImage(small)) ?? fallbackPoints;
    if (!points) return null;
    // Claude vision finds where each line really runs; the local tracer then snaps it onto the crease.
    const guides = await fetchLineGuides(image, points);
    return tracePalmLines(image, points, guides);
  } catch (err) {
    console.warn("[palm-lines] tracing failed", err);
    return null;
  }
}

/** Centre crop of the video matching the 3:4 frame the user sees. */
function cropRect(vw: number, vh: number) {
  let sw = vw, sh = vh;
  if (vw / vh > FRAME_RATIO) sw = Math.round(vh * FRAME_RATIO);
  else sh = Math.round(vw / FRAME_RATIO);
  return { sx: (vw - sw) / 2, sy: (vh - sh) / 2, sw, sh };
}

/**
 * Live palm scanner: shows the phone's rear camera inside a hand-shaped guide
 * and captures automatically once a palm is centred, well lit and held steady.
 * No gallery upload. If the live camera can't be opened (no HTTPS, permission
 * denied, old browser), falls back to the phone's native camera app.
 */
export function PhotoPicker({
  photo,
  onPhoto,
  serverError,
  compact = false,
  hand: expectedHand = null,
}: {
  /** Which hand is being scanned; flips the guide outline to match. */
  hand?: "left" | "right" | null;
  photo: PreparedPhoto | null;
  onPhoto: (photo: PreparedPhoto | null) => void;
  serverError?: string | null;
  compact?: boolean;
}) {
  const t = useTranslations("palm.photo");
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fallbackRef = useRef<HTMLInputElement>(null);
  const [camera, setCamera] = useState<CameraState>("idle");
  const [checking, setChecking] = useState(false);
  const [hint, setHint] = useState<LiveHint>("no_hand");
  const [progress, setProgress] = useState(0); // 0..1 towards auto-capture
  // Note: camera frames are never mirrored, on purpose. A camera's raw frame is
  // the real hand (a left palm stays a left palm, front or rear camera); a
  // selfie-style mirrored view would turn it into what looks like a right palm.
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
      await track.applyConstraints({ advanced: [{ torch: next } as MediaTrackConstraintSet] });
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

  async function startCamera() {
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
          facingMode: { ideal: "environment" },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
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
      const caps = (track?.getCapabilities?.() ?? {}) as { focusMode?: string[]; torch?: boolean };
      if (caps.focusMode?.includes("continuous")) {
        track.applyConstraints({ advanced: [{ focusMode: "continuous" } as MediaTrackConstraintSet] }).catch(() => {});
      }
      setTorchSupported(!!caps.torch);
      setTorchOn(false);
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

  const capturingRef = useRef(false);

  async function capture() {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !streamRef.current || capturingRef.current) return;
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
    const aw = Math.min(BURST_ANALYSIS_WIDTH, sw);
    const ah = Math.round((aw * sh) / sw);
    const probe = document.createElement("canvas");
    probe.width = aw;
    probe.height = ah;
    const probeCtx = probe.getContext("2d", { willReadFrequently: true })!;
    let canvas: HTMLCanvasElement | null = null;
    let best = -1;
    for (let i = 0; i < BURST_FRAMES; i++) {
      if (i > 0) await new Promise((resolve) => setTimeout(resolve, FRAME_GAP_MS));
      if (!streamRef.current) break;
      const frame = document.createElement("canvas");
      frame.width = sw;
      frame.height = sh;
      frame.getContext("2d")!.drawImage(video, sx, sy, sw, sh, 0, 0, sw, sh);
      probeCtx.drawImage(frame, 0, 0, aw, ah);
      const sharpness = sharpnessOf(probeCtx, aw, ah, region);
      if (sharpness > best) [best, canvas] = [sharpness, frame];
    }
    capturingRef.current = false;
    if (!canvas) return;

    stopCamera();
    setCamera("idle");
    setChecking(true);
    setFlash((n) => n + 1);
    navigator.vibrate?.(60);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
    if (!blob) {
      onPhoto({ dataUrl: "", width: 0, height: 0, issue: "unreadable", blocking: true });
      setChecking(false);
      return;
    }
    const [prepared, lines] = await Promise.all([preparePhoto(blob), traceOnImage(canvas, livePoints)]);
    setRevealing(!!lines && !prepared.blocking);
    onPhoto({ ...prepared, lines });
    setChecking(false);
  }

  /** Photo from the phone's camera app (fallback): prepare it and trace its lines too. */
  async function handlePickedFile(file: File) {
    setChecking(true);
    const prepared = await preparePhoto(file);
    let lines: PalmLines | null = null;
    if (prepared.dataUrl && !prepared.blocking) {
      const img = new Image();
      img.src = prepared.dataUrl;
      await img.decode().catch(() => {});
      const canvas = document.createElement("canvas");
      canvas.width = prepared.width;
      canvas.height = prepared.height;
      canvas.getContext("2d")!.drawImage(img, 0, 0);
      lines = await traceOnImage(canvas, null);
    }
    setRevealing(!!lines);
    onPhoto({ ...prepared, lines });
    setChecking(false);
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
      if (detectorRef.current === undefined && performance.now() - openedAt > DETECTOR_TIMEOUT_MS) {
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
          const light = analyzeLiveFrame(ctx, w, h, null, true, regionAround(hand.points!)).hint;
          next = light !== "ready" ? light : hand.motion > HAND_STILL ? "hold_still" : "ready";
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
      const good = next === "ready" || (next === "blurry" && performance.now() - openedAt > BLURRY_GRACE_MS);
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

  const status = checking
    ? { tone: "info", text: t("checking") }
    : revealing && photo && !serverError
      ? { tone: "info", text: t("tracing") }
    : camera === "starting"
      ? { tone: "info", text: t("starting") }
      : camera === "error"
        ? { tone: "warn", text: t("cameraError") }
        : live
          ? { tone: locked ? "ok" : "info", text: t(`live.${hint}`, { hand: expectedHand ? t(`hands.${expectedHand}`) : "" }) }
          : serverError
            ? { tone: "error", text: serverError }
            : photo?.issue
              ? { tone: photo.blocking ? "error" : "warn", text: t(`quality.${photo.issue}`) }
              : photo
                ? { tone: "ok", text: photo.lines ? t("traced") : t("good") }
                : null;

  return (
    <div className="space-y-4">
      <div className={`relative mx-auto aspect-[3/4] w-full overflow-hidden rounded-3xl bg-navy ${compact ? "max-w-[220px]" : "max-w-xs"}`}>
        {live ? (
          <video ref={videoRef} autoPlay muted playsInline className="h-full w-full object-cover" />
        ) : photo?.dataUrl && photo.lines && !photo.blocking ? (
          // The user's own palm with their traced lines drawn on it.
          <PalmLineReveal
            key={photo.dataUrl}
            src={photo.dataUrl}
            width={photo.width}
            height={photo.height}
            lines={photo.lines}
            alt={t("previewAlt")}
            animate={revealing}
            onDone={() => setRevealing(false)}
          />
        ) : photo?.dataUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- local data URL preview
          <img src={photo.dataUrl} alt={t("previewAlt")} className="h-full w-full object-cover" />
        ) : null}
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
            transform={expectedHand === "right" ? "translate(260 0) scale(-1 1)" : undefined}
            stroke={locked ? "#3ddc84" : photo || live ? "#ffffff" : "#cfe0ff"}
            strokeOpacity={photo && !live ? 0.55 : 0.9}
            strokeWidth={locked ? 4 : 3}
            strokeDasharray={locked ? undefined : "8 8"}
            strokeLinecap="round"
            className="transition-all duration-200"
          />
        </svg>
        {live && points && (() => {
          // Scan beam sweeping over the detected hand's bounding box.
          const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
          const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
          return (
            <div
              className="pointer-events-none absolute transition-all duration-200"
              style={{ left: `${x0 * 100}%`, top: `${y0 * 100}%`, width: `${(x1 - x0) * 100}%`, height: `${(y1 - y0) * 100}%` }}
              aria-hidden
            >
              <div className="pv-scan-beam absolute inset-x-[-6%]">
                <div
                  className="h-[2px] -translate-y-1/2"
                  style={{ background: locked ? SCAN_GREEN : "#5ab0ff", boxShadow: `0 0 14px 4px ${locked ? "rgba(61,220,132,0.7)" : "rgba(90,176,255,0.7)"}` }}
                />
              </div>
            </div>
          );
        })()}
        {live && (
          // Viewfinder corner brackets.
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-3 h-[calc(100%-1.5rem)] w-[calc(100%-1.5rem)]" aria-hidden>
            {["M0 12V0H12", "M88 0H100V12", "M100 88V100H88", "M12 100H0V88"].map((d) => (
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
          <div className="absolute inset-x-6 bottom-4 flex items-center gap-2" aria-hidden>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/25">
              <div className="h-full rounded-full bg-[#3ddc84] transition-[width] duration-200" style={{ width: `${progress * 100}%` }} />
            </div>
            <span className="w-9 text-right text-xs font-semibold tabular-nums text-white">{Math.round(progress * 100)}%</span>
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
            className={`absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full shadow-lg backdrop-blur transition-colors ${
              torchOn ? "bg-[#ffd54a] text-navy" : "bg-black/45 text-white"
            }`}
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill={torchOn ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z" />
            </svg>
          </button>
        )}
        {flash > 0 && <div key={flash} className="pv-flash pointer-events-none absolute inset-0 bg-white" aria-hidden />}
      </div>

      {status && (
        <p
          role={status.tone === "error" ? "alert" : "status"}
          aria-live="polite"
          className={`rounded-2xl px-4 py-3 text-[15px] font-medium ${
            status.tone === "error" ? "bg-blush text-[#8a0f30]" : status.tone === "warn" ? "bg-blush text-ink" : "bg-mist text-navy"
          }`}
        >
          {status.text}
        </p>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
        {live ? (
          <>
            <button type="button" className="btn-outline" onClick={cancelCamera}>
              {t("cancel")}
            </button>
            {/* Manual override in case auto-scan doesn't lock on (unusual light, gloves…). */}
            <button type="button" className="btn-outline" onClick={() => void capture()}>
              {t("capture")}
            </button>
          </>
        ) : camera === "error" ? (
          <>
            <button type="button" className="btn-primary" onClick={() => fallbackRef.current?.click()}>
              {t("openCameraApp")}
            </button>
            <button type="button" className="btn-outline" onClick={startCamera}>
              {t("tryAgain")}
            </button>
          </>
        ) : (
          <button type="button" className="btn-primary" disabled={camera === "starting" || checking} onClick={startCamera}>
            {photo ? t("rescan") : t("scan")}
          </button>
        )}
      </div>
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
