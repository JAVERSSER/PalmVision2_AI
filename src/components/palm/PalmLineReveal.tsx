"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { LINE_ORDER, linePath, pointAlong, type PalmLineConfidence, type PalmLineKey, type PalmLines } from "@/lib/palm-lines";

/** Bright, high-contrast colours that read on any skin tone. */
export const LINE_COLORS: Record<PalmLineKey, string> = {
  life: "#3ddc84",
  head: "#5ab0ff",
  heart: "#ff6f91",
  fate: "#ffd166",
};
/** Where along each line its label sits (0 = start, 1 = end). */
const LABEL_AT: Record<PalmLineKey, number> = { life: 1, head: 1, heart: 0.5, fate: 0 };

// Timeline (ms).
const SCAN_MS = 1100;
const DRAW_MS = 1050;
const GAP_MS = 250;

/** Dash pattern (on a path of length 1) that has drawn the share `p` of a dashed line. */
function dashes(p: number): string {
  const out: number[] = [];
  for (let x = 0; x < p; x += 0.09) out.push(Math.min(0.05, p - x), 0.04);
  out[out.length - 1] = 2;
  return out.map((n) => n.toFixed(3)).join(" ");
}

const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/**
 * The user's own palm photo with their traced lines drawn on it by a glowing pen.
 *
 * - Default: a scan beam passes over the hand, then all four lines are drawn one
 *   at a time, each with its name.
 * - `highlight`: only that line is drawn (no scan, no labels); the other lines
 *   stay faint. Drawing starts when the image scrolls into view.
 *
 * Lines that are only estimated (`confidence` isn't "clear") are dashed.
 *
 * With `animate` false (or reduced motion) the finished drawing shows straight away.
 */
export function PalmLineReveal({
  src,
  width,
  height,
  lines,
  confidence,
  alt,
  animate = true,
  highlight,
  onDone,
  mirrored = false,
}: {
  src: string;
  width: number;
  height: number;
  lines: PalmLines;
  confidence?: PalmLineConfidence | null;
  alt: string;
  animate?: boolean;
  highlight?: PalmLineKey;
  onDone?: () => void;
  /** Show the photo and its lines mirrored (front-camera photos); labels stay readable. */
  mirrored?: boolean;
}) {
  const t = useTranslations("lines");
  const glowId = `pv-glow-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const boxRef = useRef<HTMLDivElement>(null);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  // Lines the palm doesn't show (empty) are skipped, e.g. no fate line.
  const has = (k: PalmLineKey) => lines[k].length >= 2;
  const order = (highlight ? [highlight] : LINE_ORDER).filter(has);
  const scanMs = highlight ? 0 : SCAN_MS;
  const totalMs = scanMs + order.length * (DRAW_MS + GAP_MS);
  const [elapsed, setElapsed] = useState(animate ? 0 : totalMs);

  useEffect(() => {
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!animate || reduced) {
      setElapsed(totalMs);
      onDoneRef.current?.();
      return;
    }
    let raf = 0;
    let started: number | null = null;
    let buzzed = -1;
    const tick = (now: number) => {
      started ??= now;
      const e = now - started;
      setElapsed(e);
      // A light tap as each line starts, like a pen touching paper (full reveal only).
      const line = Math.floor((e - scanMs) / (DRAW_MS + GAP_MS));
      if (!highlight && e >= scanMs && line > buzzed && line < order.length) {
        buzzed = line;
        navigator.vibrate?.(12);
      }
      if (e < totalMs) raf = requestAnimationFrame(tick);
      else onDoneRef.current?.();
    };
    const start = () => (raf = requestAnimationFrame(tick));

    // A single highlighted line waits until it's on screen, so the user sees it drawn.
    const box = boxRef.current;
    if (!highlight || !box || !("IntersectionObserver" in window)) {
      start();
      return () => cancelAnimationFrame(raf);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          observer.disconnect();
          start();
        }
      },
      { threshold: 0.6 },
    );
    observer.observe(box);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restart only for a new photo/line
  }, [animate, src, highlight]);

  const paths = useMemo(
    () => Object.fromEntries(LINE_ORDER.map((k) => [k, linePath(lines[k], width, height)])) as Record<PalmLineKey, string>,
    [lines, width, height],
  );

  const scanning = elapsed < scanMs;
  const scan = scanMs ? Math.min(1, elapsed / scanMs) : 1;
  const done = elapsed >= totalMs;
  const unit = Math.max(width, height) / 100; // 1% of the photo's long side
  const progressOf = (i: number) => {
    const start = scanMs + i * (DRAW_MS + GAP_MS);
    return easeInOut(Math.min(1, Math.max(0, (elapsed - start) / DRAW_MS)));
  };

  return (
    <div ref={boxRef} className="relative h-full w-full">
      {/* eslint-disable-next-line @next/next/no-img-element -- local data URL preview */}
      <img src={src} alt={alt} className={`h-full w-full object-cover ${mirrored ? "-scale-x-100" : ""}`} />
      {/* Soft dim so the coloured lines pop; lifts once drawing is done. */}
      <div
        className="pointer-events-none absolute inset-0 bg-navy transition-opacity duration-700"
        style={{ opacity: highlight ? 0.3 : done ? 0.12 : 0.28 }}
        aria-hidden
      />

      {scanning && (
        <div className="pointer-events-none absolute inset-x-0" style={{ top: `${scan * 100}%` }} aria-hidden>
          <div className="-translate-y-full h-24 bg-gradient-to-b from-transparent to-[#5ab0ff]/35" />
          <div className="h-[3px] bg-white shadow-[0_0_18px_6px_rgba(90,176,255,0.85)]" />
        </div>
      )}

      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="xMidYMid slice"
        className={`pointer-events-none absolute inset-0 h-full w-full ${mirrored ? "-scale-x-100" : ""}`}
        aria-hidden
      >
        <defs>
          <filter id={glowId} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation={unit * 0.9} />
          </filter>
        </defs>

        {/* In highlight mode, the other lines stay faint for context. */}
        {highlight &&
          LINE_ORDER.filter((k) => k !== highlight && has(k)).map((key) => (
            <path key={key} d={paths[key]} fill="none" stroke="#ffffff" strokeOpacity="0.35" strokeWidth={unit * 0.4} strokeLinecap="round" />
          ))}

        {order.map((key, i) => {
          const p = progressOf(i);
          if (p <= 0) return null;
          const color = LINE_COLORS[key];
          const drawing = p < 1;
          const tip = pointAlong(lines[key], p, width, height);
          const label = pointAlong(lines[key], LABEL_AT[key], width, height);
          // Where the label sits on screen (mirrored photos are flipped left-right).
          const screenX = mirrored ? 1 - label.x : label.x;
          const anchor = screenX < 0.3 ? "start" : screenX > 0.7 ? "end" : "middle";
          const dash =
            confidence?.[key] === "clear"
              ? ({ pathLength: 1, strokeDasharray: "1 1", strokeDashoffset: 1 - p, strokeLinecap: "round" } as const)
              : ({ pathLength: 1, strokeDasharray: dashes(p), strokeLinecap: "butt" } as const);
          const weight = highlight ? 1.4 : 1; // thicker when shown small in a card
          return (
            <g key={key}>
              {/* Dark under-stroke for contrast on light skin. */}
              <path d={paths[key]} {...dash} fill="none" stroke="#0b1a33" strokeOpacity="0.45" strokeWidth={unit * 1.3 * weight} />
              {/* Glow. */}
              <path d={paths[key]} {...dash} fill="none" stroke={color} strokeWidth={unit * 1.6 * weight} filter={`url(#${glowId})`} />
              {/* Ink. */}
              <path d={paths[key]} {...dash} fill="none" stroke={color} strokeWidth={unit * 0.6 * weight} />
              {drawing && (
                <g transform={`translate(${tip.x * width} ${tip.y * height})`}>
                  <circle r={unit * 2.2 * weight} fill={color} opacity="0.55" filter={`url(#${glowId})`} />
                  <circle r={unit * 0.9 * weight} fill="#ffffff" />
                </g>
              )}
              {!highlight && (
                <text
                  // In a mirrored drawing, flip the text back so it reads normally.
                  transform={mirrored ? "scale(-1 1)" : undefined}
                  x={(mirrored ? -label.x : label.x) * width}
                  y={label.y * height - unit * 2}
                  textAnchor={anchor}
                  fontSize={unit * 3.6}
                  fontWeight={700}
                  fill="#ffffff"
                  stroke="#0b1a33"
                  strokeOpacity="0.7"
                  strokeWidth={unit * 0.7}
                  paintOrder="stroke"
                  style={{ opacity: Math.max(0, (p - 0.6) / 0.4), transition: "opacity 200ms" }}
                >
                  {t(`${key}.title`)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
