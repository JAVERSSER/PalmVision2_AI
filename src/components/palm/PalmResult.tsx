"use client";

import type { RefObject } from "react";
import { useLocale, useTranslations } from "next-intl";
import { PALM_LINES, PalmIllustration } from "@/components/art/PalmIllustration";
import { ReadingPreview } from "@/components/report/ReadingPreview";
import type { FullReading } from "@/lib/ai-schemas";
import type { PreparedPhoto } from "@/lib/image-quality";
import { LINE_COLORS, PalmLineReveal } from "./PalmLineReveal";
import { ShareCardButton } from "@/components/share/ShareCardButton";

export interface PalmResultData {
  type: "PALM" | "PALM_PLUS_ASTRO";
  insights: { heart: string; head: string; life: string };
  reading: FullReading;
}

const LINES = ["heart", "head", "life"] as const;

/** Result: three insights, the full reading with a PDF download, and a shareable card. */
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
  const share = useTranslations("share");
  const locale = useLocale();
  const palmPhoto = photo?.dataUrl && photo.lines ? { ...photo, lines: photo.lines } : null;
  return (
    <div className="mx-auto max-w-3xl">
      <div className="text-center">
        <h2 ref={headingRef} tabIndex={-1} className="text-4xl text-navy outline-none sm:text-5xl">
          {t("title")}
        </h2>
      </div>

      <ul className="mt-10 grid gap-5 md:grid-cols-3">
        {LINES.map((line) => (
          <li key={line} className="card flex flex-col">
            {palmPhoto ? (
              // The user's own palm, with this line drawn on it as the card comes into view.
              <div className="mx-auto aspect-[3/4] w-full max-w-[240px] overflow-hidden rounded-2xl bg-navy">
                <PalmLineReveal
                  src={palmPhoto.dataUrl}
                  width={palmPhoto.width}
                  height={palmPhoto.height}
                  lines={palmPhoto.lines}
                  highlight={line}
                  alt={t("lineOnPalm", { line: t(line) })}
                />
              </div>
            ) : (
              <div className="mx-auto w-20 rounded-2xl bg-navy p-2 text-sky">
                <PalmIllustration highlight={line} className="h-auto w-full" />
              </div>
            )}
            <h3 className="mt-4 flex items-center justify-center gap-2 text-center text-2xl text-navy">
              {palmPhoto && <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: LINE_COLORS[line] }} aria-hidden />}
              {t(line)}
            </h3>
            <p className="mt-2 text-ink/80">{data.insights[line]}</p>
          </li>
        ))}
      </ul>

      <div className="mt-10">
        <ReadingPreview reading={data.reading} type={data.type} />
      </div>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
        <ShareCardButton
          fileName="palmvision-palm-reading.png"
          card={{
            locale,
            title: share("cardTitle"),
            art: { kind: "palm" },
            body: {
              kind: "rows",
              rows: LINES.map((line) => ({ label: t(line), text: data.insights[line], color: PALM_LINES[line].color })),
            },
          }}
        />
        <button type="button" className="btn-ghost" onClick={onRestart}>
          {t("another")}
        </button>
      </div>
    </div>
  );
}
