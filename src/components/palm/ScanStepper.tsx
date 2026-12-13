"use client";

import { useTranslations } from "next-intl";

export const SCAN_STEPS = ["waiting", "detecting", "detected", "quality", "processing", "complete"] as const;
export type ScanStep = (typeof SCAN_STEPS)[number];

/** Six-stage progress of a palm scan, from "waiting for hand" to "complete" (styled for the dark scanner page). */
export function ScanStepper({ current }: { current: ScanStep }) {
  const t = useTranslations("palm.photo.steps");
  const index = SCAN_STEPS.indexOf(current);
  return (
    <ol className="grid grid-cols-3 gap-2 sm:grid-cols-6" aria-label={t("label")}>
      {SCAN_STEPS.map((step, i) => {
        const done = i < index || current === "complete";
        const active = i === index && !done;
        return (
          <li
            key={step}
            aria-current={active ? "step" : undefined}
            className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-[11px] font-medium leading-tight transition ${
              active
                ? "border-[#e8b96a]/60 bg-[#e8b96a]/12 text-[#f8fafc]"
                : done
                  ? "border-[#34d399]/30 bg-[#34d399]/5 text-[#6ee7b7]"
                  : "border-white/10 text-white/65"
            }`}
          >
            <span
              className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] font-semibold ${
                active ? "bg-[#e8b96a] text-[#0b1530]" : done ? "bg-[#10b981] text-white" : "bg-white/5"
              }`}
              aria-hidden
            >
              {done ? (
                <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 6 9 17l-5-5" />
                </svg>
              ) : (
                i + 1
              )}
            </span>
            <span>
              {t(step)}
              {done && <span className="sr-only"> ✓</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
