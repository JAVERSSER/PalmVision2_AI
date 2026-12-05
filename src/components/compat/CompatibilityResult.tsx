"use client";

import { useLocale, useTranslations } from "next-intl";
import { ShareCardButton } from "@/components/share/ShareCardButton";
import { ZodiacGlyph } from "@/components/art/ZodiacGlyph";
import { isSign } from "@/lib/zodiac";
import type { FullReading } from "@/lib/ai-schemas";

export interface CompatResult {
  reading: FullReading;
  mode: "dates" | "palms";
  score: { total: number; parts: { outlook: number; emotion: number; chemistry: number } };
  summary: { headline: string; summary: string };
  a: { name: string | null; sun?: string; handShape?: string };
  b: { name: string | null; sun?: string; handShape?: string };
}

/** Score ring + three sub-scores + AI summary. */
export function CompatibilityResult({ result }: { result: CompatResult }) {
  const t = useTranslations("compat");
  const z = useTranslations("zodiac");
  const el = useTranslations("elements");
  const share = useTranslations("share");
  const locale = useLocale();
  const sub = (p: CompatResult["a"]) => (p.sun && isSign(p.sun) ? z(p.sun) : p.handShape ? el(p.handShape as "fire") : "");
  const person = (p: CompatResult["a"], fallback: string) => ({
    name: p.name || fallback,
    sub: sub(p),
    sign: p.sun && isSign(p.sun) ? p.sun : undefined,
  });
  const circumference = 2 * Math.PI * 52;
  const offset = circumference * (1 - result.score.total / 100);

  const who = (p: CompatResult["a"], fallback: string) => (
    <div className="flex flex-col items-center gap-2 text-center">
      {p.sun && isSign(p.sun) && <ZodiacGlyph sign={p.sun} className="h-10 w-10 text-navy" />}
      <span className="font-semibold">{p.name || fallback}</span>
      <span className="text-sm text-ink/70">
        {sub(p)}
      </span>
    </div>
  );

  return (
    <div className="card space-y-6 text-center">
      <div className="flex items-center justify-center gap-6 sm:gap-10">
        {who(result.a, t("personA"))}
        <div className="relative h-36 w-36">
          <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden>
            <circle cx="60" cy="60" r="52" fill="none" stroke="#e4edff" strokeWidth="10" />
            <circle cx="60" cy="60" r="52" fill="none" stroke="#ff6f91" strokeWidth="10" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={offset} />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-display text-5xl text-navy">{result.score.total}</span>
            <span className="text-xs font-semibold text-ink/70">{t("score")}</span>
          </div>
        </div>
        {who(result.b, t("personB"))}
      </div>

      <h2 className="text-3xl text-navy">{result.summary.headline}</h2>
      <p className="mx-auto max-w-xl text-ink/80">{result.summary.summary}</p>

      <dl className="mx-auto grid max-w-lg grid-cols-3 gap-3">
        {(["outlook", "emotion", "chemistry"] as const).map((k) => (
          <div key={k} className="rounded-2xl bg-mist p-3">
            <dt className="text-sm text-ink/70">{t(k)}</dt>
            <dd className="font-display text-3xl text-navy">{Math.round(result.score.parts[k])}</dd>
          </div>
        ))}
      </dl>

      <ShareCardButton
        fileName="palmvision-compatibility.png"
        card={{
          locale,
          title: share("compatTitle"),
          art: { kind: "palm" },
          body: {
            kind: "score",
            total: result.score.total,
            scoreLabel: t("score"),
            left: person(result.a, t("personA")),
            right: person(result.b, t("personB")),
            headline: result.summary.headline,
            summary: result.summary.summary,
            parts: (["outlook", "emotion", "chemistry"] as const).map((k) => ({ label: t(k), value: result.score.parts[k] })),
          },
        }}
      />
    </div>
  );
}
