"use client";

import type { RefObject } from "react";
import { useTranslations } from "next-intl";
import { PalmIllustration } from "@/components/art/PalmIllustration";
import { ReadingPreview } from "@/components/report/ReadingPreview";
import type { FullReading } from "@/lib/ai-schemas";
import type { PreparedPhoto } from "@/lib/image-quality";
import { LINE_COLORS, PalmLineReveal } from "./PalmLineReveal";

export interface PalmResultData {
  type: "PALM" | "PALM_PLUS_ASTRO";
  insights: { heart: string; head: string; life: string };
  reading: FullReading;
}

const LINES = ["heart", "head", "life"] as const;

/** Result (dark scanner style): three insights and the full reading with a PDF download. */
export function PalmResult({
  data,
  onRestart,
  headingRef,
  photo,
}: {
  data: PalmResultData;
  /** The scanned palm; when its lines were traced, each insight shows its line on the real photo. */
  photo?: PreparedPhoto | null;
  onRestart: () => void;
  headingRef: RefObject<HTMLHeadingElement | null>;
}) {
  const t = useTranslations("palm.result");
  const palmPhoto = photo?.dataUrl && photo.lines ? { ...photo, lines: photo.lines } : null;
  return (
    <div className="mx-auto max-w-5xl">
      <div className="text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#e8b96a]">{t("eyebrow")}</p>
        <h2 ref={headingRef} tabIndex={-1} className="mt-2 text-4xl text-white outline-none sm:text-5xl">
          {t("title")}
        </h2>
      </div>

      <ul className="mt-8 grid gap-5 md:grid-cols-3">
        {LINES.map((line) => (
          <li key={line} className="flex flex-col rounded-2xl border border-white/10 bg-[#0f1c3d]/80 p-5 backdrop-blur-[14px]">
            {palmPhoto ? (
              // The user's own palm, with this line drawn on it as the card comes into view.
              <div className="mx-auto aspect-[3/4] w-full max-w-[240px] overflow-hidden rounded-xl border border-white/10 bg-black">
                <PalmLineReveal
                  src={palmPhoto.dataUrl}
                  width={palmPhoto.width}
                  height={palmPhoto.height}
                  lines={palmPhoto.lines}
                  confidence={palmPhoto.confidence}
                  highlight={line}
                  mirrored={palmPhoto.mirrored}
                  alt={t("lineOnPalm", { line: t(line) })}
                />
              </div>
            ) : (
              <div className="mx-auto w-20 rounded-xl bg-[#e8b96a]/10 p-2 text-[#e8b96a]">
                <PalmIllustration highlight={line} className="h-auto w-full" />
              </div>
            )}
            <h3 className="mt-4 flex items-center justify-center gap-2 text-center text-2xl text-white">
              {palmPhoto && <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: LINE_COLORS[line] }} aria-hidden />}
              {t(line)}
            </h3>
            {palmPhoto && palmPhoto.confidence?.[line] !== "clear" && (
              <p className="mt-1 text-center text-sm text-white/65">{t(palmPhoto.confidence?.[line] === "none" ? "lineNotVisible" : "lineEstimated")}</p>
            )}
            <p className="mt-2 text-white/80">{data.insights[line]}</p>
          </li>
        ))}
      </ul>

      <div className="mt-10">
        <ReadingPreview reading={data.reading} type={data.type} tone="dark" />
      </div>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
        <button
          type="button"
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.02] px-5 py-2.5 text-sm font-semibold text-[#f8fafc] transition hover:border-[#e8b96a] hover:bg-[#e8b96a]/8"
          onClick={onRestart}
        >
          {t("another")}
        </button>
      </div>
    </div>
  );
}
