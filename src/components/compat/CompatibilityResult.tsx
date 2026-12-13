"use client";

import { useLocale, useTranslations } from "next-intl";
import { ShareCardButton } from "@/components/share/ShareCardButton";
import { ZodiacGlyph } from "@/components/art/ZodiacGlyph";
import { isSign } from "@/lib/zodiac";
import { RELATIONS, type Relation } from "@/lib/compat";
import type { FullReading } from "@/lib/ai-schemas";
import { Constellations } from "@/components/art/SignWheel";
import { DARK, RELATION_STYLE, tierIndex } from "./relations";

export interface CompatResult {
  reading: FullReading;
  mode: "dates" | "palms";
  relation?: Relation;
  score: { total: number; parts: { outlook: number; emotion: number; chemistry: number } };
  summary: { headline: string; summary: string };
  a: { name: string | null; sun?: string; handShape?: string };
  b: { name: string | null; sun?: string; handShape?: string };
}

const PARTS = ["outlook", "emotion", "chemistry"] as const;

/** Relationship badge, score ring with tier, AI summary and per-part bars. */
export function CompatibilityResult({ result }: { result: CompatResult }) {
  const t = useTranslations("compat");
  const z = useTranslations("zodiac");
  const el = useTranslations("elements");
  const share = useTranslations("share");
  const locale = useLocale();

  // Older saved results have no relation: they were all romantic.
  const relation: Relation = result.relation && RELATIONS.includes(result.relation) ? result.relation : "love";
  const style = RELATION_STYLE[relation];
  const tier = t(`rel.${relation}.tiers.${tierIndex(result.score.total)}`);
  const partLabel = (k: (typeof PARTS)[number]) => t(`rel.${relation}.${k}`);
  const labelA = t("you");
  const labelB = t(`rel.${relation}.other`);

  const sub = (p: CompatResult["a"]) => (p.sun && isSign(p.sun) ? z(p.sun) : p.handShape ? el(p.handShape as "fire") : "");
  const person = (p: CompatResult["a"], fallback: string) => ({
    name: p.name || fallback,
    sub: sub(p),
    sign: p.sun && isSign(p.sun) ? p.sun : undefined,
  });
  const circumference = 2 * Math.PI * 52;
  const offset = circumference * (1 - result.score.total / 100);

  const who = (p: CompatResult["a"], fallback: string) => (
    <div className="flex w-24 flex-col items-center gap-2 text-center sm:w-32">
      <span
        className="flex h-16 w-16 items-center justify-center rounded-full border bg-[#0b1530] sm:h-20 sm:w-20"
        style={{ borderColor: `${style.color}80`, boxShadow: `0 0 24px ${style.color}40` }}
      >
        {p.sun && isSign(p.sun) ? (
          <ZodiacGlyph sign={p.sun} className="h-9 w-9 text-[#e8b96a] sm:h-11 sm:w-11" />
        ) : (
          <span className="font-display text-3xl text-[#e8b96a]">{(p.name || fallback).charAt(0).toUpperCase()}</span>
        )}
      </span>
      <span className="font-semibold break-words text-white">{p.name || fallback}</span>
      <span className="text-sm text-white/55">{sub(p)}</span>
    </div>
  );

  return (
    <div className="overflow-hidden rounded-3xl border border-white/10 bg-[#0d1838]/80">
      <div className="relative space-y-6 px-6 pt-8 pb-10 text-center" style={{ background: `radial-gradient(ellipse at top, ${style.color}30, transparent 70%)` }}>
        <Constellations className="pointer-events-none absolute inset-0 h-full w-full opacity-60" />
        <span className="relative inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-4 py-1.5 text-sm font-semibold text-white">
          <span aria-hidden>{style.icon}</span>
          {t(`rel.${relation}.label`)}
        </span>

        <div className="relative flex items-center justify-center gap-3 sm:gap-8">
          {who(result.a, labelA)}
          <div className="relative h-36 w-36 shrink-0 sm:h-44 sm:w-44">
            <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden>
              <circle cx="60" cy="60" r="52" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="10" />
              <circle
                cx="60"
                cy="60"
                r="52"
                fill="none"
                stroke={style.color}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={offset}
                style={{ transition: "stroke-dashoffset 1s ease-out", filter: `drop-shadow(0 0 6px ${style.color})` }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-lg" aria-hidden>
                {style.join}
              </span>
              <span className="font-display text-5xl leading-none text-white sm:text-6xl">
                {result.score.total}
                <span className="text-xl text-white/65">%</span>
              </span>
              <span className="sr-only">{t("score")}</span>
            </div>
          </div>
          {who(result.b, labelB)}
        </div>

        <p
          className="relative inline-block rounded-full px-5 py-1.5 text-sm font-extrabold tracking-wide text-[#0b1530] uppercase"
          style={{ background: style.color }}
        >
          {tier}
        </p>
      </div>

      <div className="space-y-8 border-t border-white/10 bg-[#0b1430]/70 p-6 sm:p-10">
        <div className="text-center">
          <h2 className="text-3xl text-white sm:text-4xl">{result.summary.headline}</h2>
          <p className="mx-auto mt-3 max-w-xl text-white/75">{result.summary.summary}</p>
        </div>

        <div className="mx-auto max-w-xl rounded-2xl border border-white/10 bg-white/[0.04] p-5">
          <h3 className="mb-4 text-lg font-semibold text-white">✦ {t("breakdown")}</h3>
          <dl className="space-y-4">
            {PARTS.map((k) => {
              const v = Math.round(result.score.parts[k]);
              return (
                <div key={k}>
                  <div className="mb-1.5 flex items-baseline justify-between">
                    <dt className="text-[15px] font-medium text-white/85">{partLabel(k)}</dt>
                    <dd className="font-display text-2xl text-[#f6e7c8]">{v}</dd>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-white/[0.08]" aria-hidden>
                    <div className="h-full rounded-full" style={{ width: `${Math.min(100, v)}%`, background: `linear-gradient(90deg, ${style.color}99, ${style.color})` }} />
                  </div>
                </div>
              );
            })}
          </dl>
        </div>

        <div className="text-center">
          <ShareCardButton
            className={DARK.ghostButton}
            fileName="palmvision-compatibility.png"
            card={{
              locale,
              title: `${share("compatTitle")} · ${t(`rel.${relation}.label`)}`,
              art: { kind: "palm" },
              body: {
                kind: "score",
                total: result.score.total,
                scoreLabel: tier,
                left: person(result.a, labelA),
                right: person(result.b, labelB),
                headline: result.summary.headline,
                summary: result.summary.summary,
                parts: PARTS.map((k) => ({ label: partLabel(k), value: result.score.parts[k] })),
              },
            }}
          />
        </div>
      </div>
    </div>
  );
}
