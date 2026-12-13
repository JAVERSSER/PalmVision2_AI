"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { HandLandmarker } from "@mediapipe/tasks-vision";
import { PALM_OUTLINE } from "@/components/art/PalmIllustration";
import { checkHand, handChecks, loadHandDetector, sideOf, type Point } from "@/lib/hand-detector";
import { analyzeLiveFrame, regionAround, type LiveHint, type PreparedPhoto } from "@/lib/image-quality";
import {
  grabSharpest,
  handRotation,
  processCanvas,
  processFile,
  qualityScore,
  reviewChecks,
  uploadError,
  UPLOAD_MAX_MB,
  UPLOAD_ACCEPT,
  type CheckTone,
  type ProcessPhase,
} from "@/lib/palm-capture";
import { HandSkeleton } from "./HandSkeleton";
import { PalmLineReveal } from "./PalmLineReveal";
import { ScanStepper, type ScanStep } from "./ScanStepper";

type Hand = "left" | "right";
type CameraStatus = "idle" | "requesting" | "active" | "error";
type CameraError = "denied" | "notFound" | "inUse" | "insecure" | "unsupported" | "generic";

/** Auto-scan: check a frame every CHECK_MS; capture after READY_CHECKS good frames in a row (≈ 1.2 s). */
const CHECK_MS = 200;
const READY_CHECKS = 6;
const ANALYSIS_WIDTH = 256;
/** Max mean landmark movement per check (share of the frame) that still counts as "still". */
const HAND_STILL = 0.02;
/** Stop waiting for the hand detector after this long and use the basic skin check. */
const DETECTOR_TIMEOUT_MS = 6000;
/** Blurry frames don't count towards auto-capture, unless focus still hasn't settled after this long. */
const BLURRY_GRACE_MS = 8000;

const GREEN = "#34d399";
const VIOLET = "#a78bfa";
const TIPS = ["light", "flat", "fill", "steady", "background", "palmUp"] as const;
const HAND_ISSUES = new Set<LiveHint>(["whole_hand", "move_closer", "open_hand", "wrong_hand"]);
/** Auto hand: switch only after the same side is seen this many checks in a row (no flicker). */
const SIDE_CHECKS = 3;

function cameraError(err: unknown): CameraError {
  const name = (err as { name?: string })?.name;
  if (name === "NotAllowedError" || name === "SecurityError") return "denied";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "notFound";
  if (name === "NotReadableError" || name === "AbortError") return "inUse";
  return "generic";
}

/* Reference scanner palette: violet primary, gold accent, glass surfaces. */
const card = "rounded-2xl border border-white/10 bg-[#0f1c3d]/80 p-5 backdrop-blur-[14px] sm:p-6";

function Card({ title, subtitle, icon, children }: { title: string; subtitle?: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className={card}>
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-[#e8b96a]/10 text-[#e8b96a]" aria-hidden>
          {icon}
        </span>
        <div>
          <h3 className="text-lg font-semibold text-white">{title}</h3>
          {subtitle && <p className="mt-0.5 text-sm text-white/65">{subtitle}</p>}
        </div>
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

const HandIcon = ({ className = "h-5 w-5", flip = false }: { className?: string; flip?: boolean }) => (
  <svg viewBox="0 0 260 410" className={`${className} ${flip ? "-scale-x-100" : ""}`} fill="none" aria-hidden>
    <path d={PALM_OUTLINE} stroke="currentColor" strokeWidth="16" strokeLinejoin="round" />
  </svg>
);

const Icon = {
  camera: (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
      <circle cx="12" cy="13" r="3" />
    </svg>
  ),
  upload: (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <path d="M17 8l-5-5-5 5M12 3v12" />
    </svg>
  ),
  switch: (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3 12a9 9 0 0 1 15.5-6.2L21 8" />
      <path d="M21 3v5h-5" />
      <path d="M21 12a9 9 0 0 1-15.5 6.2L3 16" />
      <path d="M3 21v-5h5" />
    </svg>
  ),
  retake: (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
    </svg>
  ),
  check: (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M20 6 9 17l-5-5" />
    </svg>
  ),
  bulb: (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" />
      <path d="M9 18h6M10 22h4" />
    </svg>
  ),
  lock: (
    <svg viewBox="0 0 24 24" className="mt-0.5 h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  ),
  alert: (
    <svg viewBox="0 0 24 24" className="mx-auto mb-3 h-10 w-10 text-[#f87171]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
      <path d="M12 9v4M12 17h.01" />
    </svg>
  ),
};

const Spinner = ({ className = "h-4 w-4" }: { className?: string }) => (
  <span className={`inline-block animate-spin rounded-full border-2 border-current border-t-transparent ${className}`} aria-hidden />
);

const TONE_TEXT: Record<CheckTone, string> = { ok: "text-[#34d399]", warn: "text-[#fbbf24]", fail: "text-[#f87171]" };

function ToneIcon({ tone }: { tone: CheckTone }) {
  return (
    <svg viewBox="0 0 24 24" className={`mt-0.5 h-4 w-4 shrink-0 ${TONE_TEXT[tone]}`} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="12" r="10" />
      {tone === "ok" ? <path d="m8 12 3 3 5-6" /> : tone === "warn" ? <path d="M12 7v6M12 16.5h.01" /> : <path d="m9 9 6 6M15 9l-6 6" />}
    </svg>
  );
}

const btnGold =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[linear-gradient(110deg,#f6e7c8,#e8b96a)] px-5 py-2.5 text-sm font-extrabold text-[#0b1530] shadow-[0_8px_28px_-10px_#e8b96a99] transition hover:-translate-y-px hover:brightness-[1.06] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0";
const btnGhost =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.02] px-5 py-2.5 text-sm font-semibold text-[#f8fafc] transition hover:border-[#e8b96a] hover:bg-[#e8b96a]/8 disabled:cursor-not-allowed disabled:opacity-50";
const chip = "inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#0b1530]/80 px-2.5 py-1 text-xs font-medium";

/**
 * Full palm scanner (palm reading page): hand choice, live camera with real
 * hand-landmark detection and auto-capture, or photo upload, then a review of
 * the measured image quality before the user confirms the scan.
 * Camera frames are processed unmirrored (the palm-side check and the line
 * tracing depend on the real hand). Only what's shown on screen is mirrored
 * for front cameras and webcams, like a mirror, so your left hand appears on
 * the left and moves the way you move it; the rear camera is shown as is.
 */
export function PalmScanner({
  hand,
  onHand,
  photo,
  onPhoto,
  onConfirm,
  serverError,
  headingRef,
  submitting = false,
  submitError,
}: {
  /** The confirmed scan is being read (shows progress, locks the controls). */
  submitting?: boolean;
  /** Reading failed for a reason other than the photo; Confirm retries. */
  submitError?: string | null;
  /** Receives focus when the step opens. */
  headingRef?: React.Ref<HTMLHeadingElement>;
  hand: Hand | null;
  onHand: (hand: Hand) => void;
  photo: PreparedPhoto | null;
  onPhoto: (photo: PreparedPhoto | null) => void;
  onConfirm: () => void;
  serverError?: string | null;
}) {
  const t = useTranslations("palm.photo");
  const tp = useTranslations("palm");

  const [mode, setMode] = useState<"camera" | "upload">("camera");
  const [phase, setPhase] = useState<ProcessPhase | null>(null);
  const [revealing, setRevealing] = useState(false);
  const [upError, setUpError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const uploadRef = useRef<HTMLInputElement>(null);

  // Camera.
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [status, setStatus] = useState<CameraStatus>("idle");
  const [camError, setCamError] = useState<CameraError | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  // Front camera / webcam: show the preview (and the photo) like a mirror.
  const [mirrored, setMirrored] = useState(false);
  const [videoSize, setVideoSize] = useState<{ w: number; h: number } | null>(null);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  // Full-screen camera view; closes itself when the camera stops.
  const [expanded, setExpanded] = useState(false);

  // Detection.
  const detectorRef = useRef<HandLandmarker | null | undefined>(undefined);
  const [model, setModel] = useState<"loading" | "ready" | "error">("loading");
  const [hint, setHint] = useState<LiveHint>("loading");
  const [points, setPoints] = useState<Point[] | null>(null);
  const pointsRef = useRef<Point[] | null>(null);
  pointsRef.current = points;
  const [progress, setProgress] = useState(0);
  const [flash, setFlash] = useState(0);
  const capturingRef = useRef(false);
  const mountedRef = useRef(true);

  const busy = phase !== null || submitting;

  // Hand: detected automatically until the user picks one themselves.
  const [manualHand, setManualHand] = useState(false);
  const autoHand = !manualHand;
  /** The hand the checks expect: only a hand the user picked (auto mode can't tell palm from back). */
  const expectedHand = manualHand ? hand : null;
  const onHandRef = useRef(onHand);
  onHandRef.current = onHand;
  const handRef = useRef(hand);
  handRef.current = hand;
  /** In auto mode, take the hand from a photo's landmarks. */
  function autoSelect(result: PreparedPhoto) {
    if (autoHand && result.landmarks && result.facing === "palm") onHand(sideOf(result.landmarks));
  }
  function pickHand(h: Hand) {
    setManualHand(true);
    onHand(h);
  }
  const reviewing = !!photo || busy;

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setTorchOn(false);
    setTorchSupported(false);
  }, []);

  const start = useCallback(
    async (opts: { deviceId?: string; facing?: "environment" | "user" } = {}) => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCamError(window.isSecureContext ? "unsupported" : "insecure");
        setStatus("error");
        return;
      }
      stop();
      setStatus("requesting");
      setCamError(null);
      const video: MediaTrackConstraints = { width: { ideal: 2560 }, height: { ideal: 1440 } };
      if (opts.deviceId) video.deviceId = { exact: opts.deviceId };
      else video.facingMode = { ideal: opts.facing ?? facing };
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video, audio: false });
        if (!mountedRef.current) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        const [track] = stream.getVideoTracks();
        const settings = track?.getSettings?.() ?? {};
        setDeviceId(settings.deviceId ?? opts.deviceId ?? null);
        if (settings.facingMode === "user" || settings.facingMode === "environment") setFacing(settings.facingMode);
        else if (opts.facing) setFacing(opts.facing);
        // Many webcams don't report which way they face: on a computer it's a front camera;
        // on a phone, trust the camera we asked for.
        const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || navigator.maxTouchPoints > 1;
        const reported = settings.facingMode === "user" || settings.facingMode === "environment" ? settings.facingMode : null;
        const requested = opts.deviceId ? null : (opts.facing ?? facing);
        setMirrored((reported ?? (mobile ? requested : "user") ?? "user") === "user");
        const caps = (track?.getCapabilities?.() ?? {}) as { focusMode?: string[]; torch?: boolean };
        if (caps.focusMode?.includes("continuous")) {
          track.applyConstraints({ advanced: [{ focusMode: "continuous" } as MediaTrackConstraintSet] }).catch(() => {});
        }
        setTorchSupported(!!caps.torch);
        const all = await navigator.mediaDevices.enumerateDevices().catch(() => []);
        setDevices(all.filter((d) => d.kind === "videoinput"));
        setHint("loading");
        setPoints(null);
        setProgress(0);
        setStatus("active");
      } catch (err) {
        console.warn("[camera]", err);
        setCamError(cameraError(err));
        setStatus("error");
      }
    },
    [facing, stop],
  );

  // Load the hand model once.
  useEffect(() => {
    mountedRef.current = true;
    void loadHandDetector().then((detector) => {
      detectorRef.current = detector;
      if (mountedRef.current) setModel(detector ? "ready" : "error");
    });
    return () => {
      mountedRef.current = false;
      stop();
    };
  }, [stop]);

  // The camera runs only while the camera tab is open and nothing is being reviewed.
  const wantCamera = mode === "camera" && !reviewing;
  useEffect(() => {
    if (!wantCamera) {
      stop();
      setStatus("idle");
      return;
    }
    if (status === "idle") void start();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- start only on entering camera mode
  }, [wantCamera]);

  async function capture() {
    const video = videoRef.current;
    if (!video?.videoWidth || !streamRef.current || capturingRef.current) return;
    capturingRef.current = true;
    const livePoints = pointsRef.current;
    const rect = { sx: 0, sy: 0, sw: video.videoWidth, sh: video.videoHeight };
    const canvas = await grabSharpest(video, rect, livePoints ? regionAround(livePoints) : undefined, () => !!streamRef.current);
    capturingRef.current = false;
    if (!canvas) return;
    setFlash((n) => n + 1);
    navigator.vibrate?.(60);
    stop();
    setStatus("idle");
    setPhase("quality");
    const result = await processCanvas(canvas, livePoints, setPhase);
    if (!mountedRef.current) return;
    setRevealing(!!result.lines && !result.blocking);
    autoSelect(result);
    onPhoto({ ...result, mirrored });
    setPhase(null);
  }
  const captureRef = useRef(capture);
  captureRef.current = capture;

  async function acceptFile(file: File | undefined) {
    setUpError(null);
    if (!file) return;
    const problem = uploadError(file);
    if (problem) return setUpError(t(problem.key, { max: problem.max ?? UPLOAD_MAX_MB }));
    setPhase("quality");
    const result = await processFile(file, setPhase);
    if (!mountedRef.current) return;
    setRevealing(!!result.lines && !result.blocking);
    autoSelect(result);
    onPhoto(result);
    setPhase(null);
  }

  function retake() {
    setRevealing(false);
    setUpError(null);
    onPhoto(null);
  }

  async function toggleTorch() {
    const [track] = streamRef.current?.getVideoTracks() ?? [];
    if (!track) return;
    try {
      await track.applyConstraints({ advanced: [{ torch: !torchOn } as MediaTrackConstraintSet] });
      setTorchOn(!torchOn);
    } catch {
      setTorchSupported(false);
    }
  }

  function switchCamera() {
    if (devices.length > 1) {
      const i = devices.findIndex((d) => d.deviceId === deviceId);
      void start({ deviceId: devices[(i + 1) % devices.length].deviceId });
    } else {
      void start({ facing: facing === "user" ? "environment" : "user" });
    }
  }

  // While live: attach the stream, analyse frames and auto-capture.
  useEffect(() => {
    if (status !== "active") return;
    const video = videoRef.current;
    if (!video || !streamRef.current) return;
    video.srcObject = streamRef.current;
    video.play().catch(() => {});
    const onSize = () => video.videoWidth && setVideoSize({ w: video.videoWidth, h: video.videoHeight });
    video.addEventListener("loadedmetadata", onSize);
    video.addEventListener("resize", onSize);

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    let prevGray: Float32Array | null = null;
    let prevPoints: Point[] | null = null;
    let streak = 0;
    let side: Hand | null = null;
    let sideStreak = 0;
    const openedAt = performance.now();

    const timer = window.setInterval(() => {
      if (!video.videoWidth || video.readyState < 2) return;
      const w = ANALYSIS_WIDTH;
      const h = Math.round((w * video.videoHeight) / video.videoWidth);
      canvas.width = w;
      canvas.height = h;
      ctx.drawImage(video, 0, 0, w, h);

      if (detectorRef.current === undefined && performance.now() - openedAt > DETECTOR_TIMEOUT_MS) detectorRef.current = null;
      const detector = detectorRef.current;
      let next: LiveHint;
      if (detector === undefined) {
        next = "loading";
      } else if (detector) {
        const found = checkHand(detector, canvas, expectedHand, prevPoints);
        prevPoints = found.points;
        setPoints(found.points);
        // Auto hand: follow the hand on camera once it's been the same side for a moment.
        if (autoHand && found.points) {
          const seen = sideOf(found.points);
          sideStreak = seen === side ? sideStreak + 1 : 1;
          side = seen;
          if (sideStreak >= SIDE_CHECKS && handRef.current !== seen) onHandRef.current(seen);
        }
        if (found.issue) next = found.issue;
        else {
          const light = analyzeLiveFrame(ctx, w, h, null, true, regionAround(found.points!)).hint;
          next = light !== "ready" ? light : found.motion > HAND_STILL ? "hold_still" : "ready";
        }
      } else {
        const frame = analyzeLiveFrame(ctx, w, h, prevGray);
        prevGray = frame.gray;
        next = frame.hint;
      }

      const good = next === "ready" || (next === "blurry" && performance.now() - openedAt > BLURRY_GRACE_MS);
      streak = good ? streak + 1 : Math.max(0, streak - 1);
      setHint(next);
      setProgress(Math.min(1, streak / READY_CHECKS));
      if (streak >= READY_CHECKS) {
        window.clearInterval(timer);
        void captureRef.current();
      }
    }, CHECK_MS);

    return () => {
      window.clearInterval(timer);
      video.removeEventListener("loadedmetadata", onSize);
      video.removeEventListener("resize", onSize);
    };
  }, [status, expectedHand, autoHand]);

  // Stepper.
  const live = status === "active";
  const locked = live && hint === "ready";
  const step: ScanStep =
    phase === "quality"
      ? "quality"
      : phase === "processing" || (revealing && photo)
        ? "processing"
        : photo?.dataUrl && !photo.blocking
          ? "complete"
          : !live || !points
            ? "waiting"
            : HAND_ISSUES.has(hint)
              ? "detecting"
              : hint === "ready"
                ? "quality"
                : "detected";
  const liveStep: "waiting" | "detecting" | "detected" = !points ? "waiting" : HAND_ISSUES.has(hint) ? "detecting" : "detected";

  const aspect = videoSize ? videoSize.w / videoSize.h : 16 / 9;
  const fullscreen = expanded && live && mode === "camera" && !reviewing;
  const handName = hand ? t(`hands.${hand}`) : "";

  // Leave full screen once the camera stops (photo taken, error or mode change).
  useEffect(() => {
    if (!live) setExpanded(false);
  }, [live]);

  // Full screen: Escape closes it and the page behind doesn't scroll.
  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setExpanded(false);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [fullscreen]);

  // Review.
  const checks = photo?.dataUrl ? reviewChecks(photo, expectedHand) : [];
  const blocking = !!photo?.blocking;
  const hasWarnings = checks.some((c) => c.tone !== "ok");
  const score = qualityScore(checks);
  const palmSide = photo?.landmarks ? photo.facing !== "back" && photo.facing !== "unclear" && handChecks(photo.landmarks, expectedHand).palmFacing : null;

  return (
    <div className="space-y-5">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#e8b96a]">{t("eyebrow")}</p>
        <h2 ref={headingRef} tabIndex={-1} className="mt-1 text-3xl text-white outline-none sm:text-4xl">
          {t("title")}
        </h2>
        <p className="mt-2 max-w-2xl text-white/65">{t("body")}</p>
      </header>

      <ScanStepper current={step} />

      {serverError && !photo && (
        <p role="alert" className="rounded-2xl border border-[#f87171]/30 bg-[#f87171]/10 px-4 py-3 text-sm text-[#fecaca]">
          {serverError}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-4">
          {!reviewing && (
            <>
              <div role="tablist" aria-label={t("mode.label")} className="inline-flex rounded-xl border border-white/10 p-1">
                {(["camera", "upload"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="tab"
                    aria-selected={mode === m}
                    onClick={() => {
                      setUpError(null);
                      setMode(m);
                    }}
                    className={`flex min-h-10 items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
                      mode === m ? "bg-[#e8b96a] text-[#0b1530]" : "text-white/65 hover:text-[#f8fafc]"
                    }`}
                  >
                    {Icon[m]}
                    {t(`mode.${m}`)}
                  </button>
                ))}
              </div>

              {mode === "camera" ? (
                <div
                  className={fullscreen ? "fixed inset-0 z-[100] flex flex-col items-center justify-center gap-4 bg-[#050a18]/95 p-4 backdrop-blur" : "space-y-4"}
                  role={fullscreen ? "dialog" : undefined}
                  aria-modal={fullscreen || undefined}
                  aria-label={fullscreen ? t("title") : undefined}
                >
                  <div
                    className="relative mx-auto overflow-hidden rounded-2xl border border-white/10 bg-black"
                    style={{
                      aspectRatio: `${aspect}`,
                      width: fullscreen ? `min(100%, calc((100dvh - 8rem) * ${aspect}))` : `min(100%, calc(58vh * ${aspect}))`,
                    }}
                  >
                    <div className={`absolute inset-0 ${mirrored ? "-scale-x-100" : ""}`}>
                      <video ref={videoRef} autoPlay muted playsInline aria-label={t("camera.videoLabel")} className="h-full w-full object-contain" />
                      {live && points && <HandSkeleton points={points} aspect={aspect} color={locked ? GREEN : VIOLET} />}
                    </div>

                    {/* Palm guide frame with a sweeping scan beam. */}
                    {live && (
                      <div className="pointer-events-none absolute inset-0 grid place-items-center" aria-hidden>
                        <div
                          className={`relative aspect-[3/4] h-[82%] max-w-[92%] rounded-[40%_40%_30%_30%] border-2 border-dashed transition-colors duration-200 ${
                            locked ? "border-[#34d399]/80" : "border-white/30"
                          }`}
                        >
                          <div className="absolute inset-x-0 top-0 h-full overflow-hidden rounded-[inherit]">
                            <div className="pv-beam h-16 bg-gradient-to-b from-transparent to-[#e8b96a]/40" />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Auto-capture ring. */}
                    {live && progress > 0 && (
                      <div className="pointer-events-none absolute inset-0 grid place-items-center" aria-hidden>
                        <svg viewBox="0 0 100 100" className="h-24 w-24 -rotate-90 drop-shadow">
                          <circle cx="50" cy="50" r="44" fill="rgba(0,0,0,0.35)" stroke="rgba(255,255,255,0.2)" strokeWidth="6" />
                          <circle
                            cx="50"
                            cy="50"
                            r="44"
                            fill="none"
                            stroke={GREEN}
                            strokeWidth="6"
                            strokeLinecap="round"
                            pathLength={1}
                            strokeDasharray="1"
                            strokeDashoffset={1 - progress}
                            className="transition-[stroke-dashoffset] duration-200"
                          />
                        </svg>
                      </div>
                    )}

                    {status === "requesting" && (
                      <div className="absolute inset-0 grid place-items-center bg-[#0b1530]/80 text-center text-sm text-white/65">
                        <div>
                          <Spinner className="mx-auto mb-3 h-8 w-8 text-[#e8b96a]" />
                          {t("camera.requesting")}
                        </div>
                      </div>
                    )}

                    {status === "error" && (
                      <div role="alert" className="absolute inset-0 grid place-items-center overflow-y-auto bg-[#0b1530]/90 p-6 text-center">
                        <div className="max-w-sm">
                          {Icon.alert}
                          <p className="font-semibold text-white">{t("camera.errorTitle")}</p>
                          <p className="mt-1 text-sm text-white/65">{t(`camera.errors.${camError ?? "generic"}`)}</p>
                          <div className="mt-4 flex flex-wrap justify-center gap-2">
                            <button type="button" className={btnGhost} onClick={() => void start()}>
                              {t("tryAgain")}
                            </button>
                            <button type="button" className={btnGold} onClick={() => setMode("upload")}>
                              {t("upload.instead")}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {live && (
                      <div className="absolute left-3 top-3 flex flex-wrap gap-2">
                        {model === "loading" ? (
                          <span className={`${chip} text-white/65`}>
                            <Spinner className="h-3 w-3" /> {t("camera.loadingModel")}
                          </span>
                        ) : model === "error" ? (
                          <span className={`${chip} text-[#fbbf24]`}>{t("camera.modelError")}</span>
                        ) : (
                          <span className={`${chip} ${locked ? "text-[#6ee7b7]" : points ? "text-[#e8b96a]" : "text-white/65"}`}>
                            {t(`steps.${liveStep}`)}
                          </span>
                        )}
                        {hand && (
                          <span className={`${chip} text-white/65`}>
                            {tp(`hand.${hand}`)}
                            {autoHand && <span className="text-[#e8b96a]">· {t("hand.auto")}</span>}
                          </span>
                        )}
                      </div>
                    )}

                    {live && torchSupported && (
                      <button
                        type="button"
                        onClick={() => void toggleTorch()}
                        aria-pressed={torchOn}
                        aria-label={torchOn ? t("lightOff") : t("lightOn")}
                        title={torchOn ? t("lightOff") : t("lightOn")}
                        className={`absolute right-3 top-[3.75rem] grid h-10 w-10 place-items-center rounded-full backdrop-blur ${torchOn ? "bg-[#ffd54a] text-[#0b1530]" : "border border-white/10 bg-[#0b1530]/80 text-white"}`}
                      >
                        <svg viewBox="0 0 24 24" className="h-5 w-5" fill={torchOn ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden>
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
                        className="absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full border border-white/10 bg-[#0b1530]/80 text-white backdrop-blur"
                      >
                        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                          {fullscreen ? <path d="M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6" /> : <path d="M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6" />}
                        </svg>
                      </button>
                    )}
                    {live && videoSize && (
                      <span className={`${chip} absolute bottom-3 right-3 text-[10px] text-white/65`}>
                        {videoSize.w}×{videoSize.h}
                      </span>
                    )}
                    {flash > 0 && <div key={flash} className="pv-flash pointer-events-none absolute inset-0 bg-white" aria-hidden />}
                  </div>

                  <div className={`flex flex-wrap items-center gap-3 ${fullscreen ? "w-full max-w-3xl justify-center" : ""}`}>
                    <button type="button" className={`${btnGold} flex-1 sm:flex-none`} onClick={() => void capture()} disabled={!live}>
                      {Icon.camera} {t("camera.capture")}
                    </button>
                    {(devices.length > 1 || /Android|iPhone|iPad/i.test(globalThis.navigator?.userAgent ?? "")) && (
                      <button type="button" className={btnGhost} onClick={switchCamera} disabled={status === "requesting"}>
                        {Icon.switch} {t("camera.switch")}
                      </button>
                    )}
                    {devices.length > 1 && (
                      <select
                        className="min-h-11 max-w-[220px] rounded-xl border border-white/10 bg-[#0b1530] px-3 text-sm text-[#f8fafc]"
                        value={deviceId ?? ""}
                        onChange={(e) => void start({ deviceId: e.target.value })}
                        aria-label={t("camera.select")}
                      >
                        {devices.map((d, i) => (
                          <option key={d.deviceId} value={d.deviceId}>
                            {d.label || `${t("camera.camera")} ${i + 1}`}
                          </option>
                        ))}
                      </select>
                    )}
                    <p role="status" aria-live="polite" className={`w-full text-xs sm:ml-auto sm:w-auto ${locked ? "text-[#6ee7b7]" : "text-white/65"}`}>
                      {live ? (progress > 0 ? t("camera.autoCapturing") : t(`live.${hint}`, { hand: handName })) : null}
                    </p>
                  </div>
                </div>
              ) : (
                <div>
                  <button
                    type="button"
                    onClick={() => uploadRef.current?.click()}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragging(true);
                    }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragging(false);
                      void acceptFile(e.dataTransfer.files?.[0]);
                    }}
                    className={`group flex aspect-[4/3] w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed p-6 text-center transition ${
                      dragging ? "border-[#e8b96a] bg-[#e8b96a]/5" : "border-white/10 hover:border-[#e8b96a]/60 hover:bg-[#e8b96a]/5"
                    }`}
                  >
                    <span className="grid h-16 w-16 place-items-center rounded-2xl bg-[#e8b96a]/10 text-[#e8b96a] transition group-hover:scale-105">
                      <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <path d="M17 8l-5-5-5 5M12 3v12" />
                      </svg>
                    </span>
                    <span className="text-base font-semibold text-white">{t("upload.title")}</span>
                    <span className="text-sm text-white/65">{t("upload.hint", { max: UPLOAD_MAX_MB })}</span>
                    <span className="rounded-full border border-white/10 px-2.5 py-1 text-xs font-medium text-white/65">JPG · JPEG · PNG · WEBP</span>
                  </button>
                  {upError && (
                    <p role="alert" className="mt-3 rounded-xl border border-[#f87171]/30 bg-[#f87171]/10 px-3 py-2 text-sm text-[#fecaca]">
                      {upError}
                    </p>
                  )}
                </div>
              )}
            </>
          )}

          {reviewing && (
            <Card title={t("review.title")} subtitle={t("review.subtitle")} icon={<HandIcon />}>
              <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
                <div
                  className="relative mx-auto w-full overflow-hidden rounded-2xl border border-white/10 bg-black"
                  style={photo?.width ? { aspectRatio: `${photo.width} / ${photo.height}`, maxWidth: `calc(58vh * ${photo.width / photo.height})` } : { aspectRatio: "3 / 4" }}
                >
                  {photo?.dataUrl && photo.lines && !blocking ? (
                    <PalmLineReveal
                      key={photo.dataUrl}
                      src={photo.dataUrl}
                      width={photo.width}
                      height={photo.height}
                      lines={photo.lines}
                      confidence={photo.confidence}
                      alt={t("review.imageAlt")}
                      animate={revealing}
                      onDone={() => setRevealing(false)}
                      mirrored={photo.mirrored}
                    />
                  ) : photo?.dataUrl ? (
                    <div className={`absolute inset-0 ${photo.mirrored ? "-scale-x-100" : ""}`}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- local data URL preview */}
                      <img src={photo.dataUrl} alt={t("review.imageAlt")} className="absolute inset-0 h-full w-full object-contain" />
                      {photo.landmarks && <HandSkeleton points={photo.landmarks} aspect={photo.width / photo.height} color={blocking ? "#f87171" : GREEN} />}
                    </div>
                  ) : null}
                  {busy && (
                    <div className="absolute inset-0 grid place-items-center bg-[#0b1530]/70 text-center text-sm text-[#f8fafc]">
                      <div>
                        <Spinner className="mx-auto mb-3 h-10 w-10 text-[#e8b96a]" />
                        {t(submitting ? "review.reading" : phase === "processing" ? "tracing" : "review.checking")}
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-4">
                  {photo?.dataUrl && !photo.landmarks && (
                    <div role="alert" className="rounded-xl border border-[#fbbf24]/30 bg-[#fbbf24]/10 p-4">
                      <p className="font-semibold text-[#fde68a]">{t("review.noHand")}</p>
                      <p className="mt-1 text-sm text-white/65">{t("review.noHandHelp")}</p>
                    </div>
                  )}
                  {photo && !photo.dataUrl && (
                    <p role="alert" className="rounded-xl border border-[#f87171]/30 bg-[#f87171]/10 p-3 text-sm text-[#fecaca]">
                      {t("quality.unreadable")}
                    </p>
                  )}

                  {photo?.dataUrl && (
                    <dl className="grid grid-cols-2 gap-2 text-sm">
                      <div className="rounded-xl bg-white/[0.03] p-3">
                        <dt className="text-xs text-white/65">{t("review.detectedHand")}</dt>
                        <dd className="font-semibold text-white">
                          {photo.landmarks && hand ? `${tp(`hand.${hand}`)}${autoHand ? ` · ${t("hand.auto")}` : ""}` : "—"}
                        </dd>
                      </div>
                      <div className="rounded-xl bg-white/[0.03] p-3">
                        <dt className="text-xs text-white/65">{t("review.orientation")}</dt>
                        <dd className="font-semibold text-white">
                          {photo.landmarks ? `${t(palmSide ? "review.palmSide" : "review.backSide")} · ${Math.round(handRotation(photo.landmarks))}°` : "—"}
                        </dd>
                      </div>
                      <div className="rounded-xl bg-white/[0.03] p-3">
                        <dt className="text-xs text-white/65">{t("review.landmarks")}</dt>
                        <dd className="font-semibold text-white">{photo.landmarks ? "21 / 21" : "0 / 21"}</dd>
                      </div>
                      <div className="rounded-xl bg-white/[0.03] p-3">
                        <dt className="text-xs text-white/65">{t("review.quality")}</dt>
                        <dd className={`font-semibold ${blocking ? "text-[#f87171]" : "text-white"}`}>{blocking ? t("review.rejected") : `${score}/100`}</dd>
                      </div>
                    </dl>
                  )}

                  {checks.length > 0 && (
                    <ul className="space-y-1.5" aria-label={t("review.checks")}>
                      {checks.map(({ tone, key }) => (
                        <li key={key} className="flex items-start gap-2 text-sm">
                          <ToneIcon tone={tone} />
                          <span className={tone === "ok" ? "text-white/65" : "text-[#f8fafc]"}>
                            <span className="sr-only">{t(`review.tone.${tone}`)}: </span>
                            {t(`review.${key}`)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="flex flex-wrap gap-3 pt-2">
                    <button type="button" className={btnGhost} onClick={retake} disabled={busy}>
                      {Icon.retake} {t("review.retake")}
                    </button>
                    <button type="button" className={`${btnGold} flex-1`} onClick={onConfirm} disabled={busy || !photo?.dataUrl || blocking || !hand}>
                      {busy ? <Spinner /> : Icon.check}
                      {submitting ? t("review.reading") : hasWarnings && !blocking ? t("review.confirmAnyway") : t("review.confirm")}
                    </button>
                  </div>
                  {submitting && (
                    <p role="status" className="text-sm text-white/65">
                      {t("review.readingHint")}
                    </p>
                  )}
                  {submitError && !submitting && (
                    <p role="alert" className="rounded-xl border border-[#f87171]/30 bg-[#f87171]/10 px-3 py-2 text-sm text-[#fecaca]">
                      {submitError}
                    </p>
                  )}
                  {!busy && blocking && photo?.issue && (
                    <p role="alert" className="rounded-xl border border-[#f87171]/30 bg-[#f87171]/10 px-3 py-2 text-sm text-[#fecaca]">
                      {t(`quality.${photo.issue}`)}
                    </p>
                  )}
                  {!busy && !blocking && !hand && photo?.dataUrl && (
                    <p role="alert" className="rounded-xl border border-[#fbbf24]/30 bg-[#fbbf24]/10 px-3 py-2 text-sm text-[#fde68a]">
                      {t("hand.pick")}
                    </p>
                  )}
                </div>
              </div>
            </Card>
          )}
        </div>

        <aside className="space-y-4">
          <Card title={t("hand.title")} subtitle={t("hand.subtitle")} icon={<HandIcon />}>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={t("hand.title")}>
              {(["left", "right"] as const).map((h) => (
                <button
                  key={h}
                  type="button"
                  role="radio"
                  aria-checked={hand === h}
                  disabled={busy}
                  onClick={() => pickHand(h)}
                  className={`flex flex-col items-center gap-2 rounded-xl border p-4 text-sm font-medium transition disabled:opacity-60 ${
                    hand === h ? "border-[#e8b96a]/60 bg-[#e8b96a]/10 text-[#f8fafc]" : "border-white/10 text-white/65 hover:border-[#e8b96a]/40"
                  }`}
                >
                  <HandIcon className="h-8 w-6" flip={h === "right"} />
                  {tp(`hand.${h}`)}
                  {autoHand && hand === h && <span className="text-[10px] font-semibold uppercase tracking-wide text-[#e8b96a]">{t("hand.detected")}</span>}
                </button>
              ))}
            </div>
            <div className="mt-3 flex items-center justify-between gap-3">
              <p className="text-xs leading-relaxed text-white/65">{t(autoHand ? (hand ? "hand.autoOn" : "hand.autoWaiting") : "hand.manualOn")}</p>
              {!autoHand && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setManualHand(false);
                    if (photo?.landmarks && photo.facing === "palm") onHand(sideOf(photo.landmarks));
                  }}
                  className="shrink-0 rounded-lg border border-white/10 px-2.5 py-1 text-xs font-medium text-[#e8b96a] hover:border-[#e8b96a] disabled:opacity-50"
                >
                  {t("hand.useAuto")}
                </button>
              )}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-white/50">{t("hand.note")}</p>
          </Card>

          <Card title={t("guide.title")} icon={Icon.bulb}>
            <ol className="list-decimal space-y-2 pl-4 text-sm text-white/65 marker:text-[#e8b96a]">
              {TIPS.map((tip) => (
                <li key={tip}>{t(`guide.${tip}`)}</li>
              ))}
            </ol>
          </Card>

          <p className="flex items-start gap-2 text-xs leading-relaxed text-white/65">
            {Icon.lock}
            {t("privacy")}
          </p>
        </aside>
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
          void acceptFile(file);
        }}
      />
    </div>
  );
}
