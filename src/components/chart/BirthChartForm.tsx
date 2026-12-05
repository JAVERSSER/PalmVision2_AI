"use client";

import { useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { BirthFields, birthComplete, emptyBirth, toBirthPayload, type BirthValue } from "@/components/forms/BirthFields";
import { Turnstile } from "@/components/forms/Turnstile";
import { callApi, errorKey } from "@/lib/api-client";
import { useSessionState } from "@/lib/use-session-state";
import { jumpToTop } from "@/lib/jump-to-top";
import { usePathname } from "@/i18n/navigation";
import type { PublicChart } from "@/lib/chart-types";
import type { FullReading } from "@/lib/ai-schemas";
import { ReadingPreview } from "@/components/report/ReadingPreview";
import { useTranslatedResult } from "@/lib/use-translated-result";
import { TranslationStatus } from "@/components/report/TranslationStatus";
import { ChartResult } from "./ChartResult";

/** Free birth chart: shows the chart and the full report, with a PDF download. */
export function BirthChartForm() {
  const t = useTranslations("chartForm");
  const common = useTranslations("common");
  const errors = useTranslations("errors");
  const locale = useLocale();

  // Form and result are kept in sessionStorage so switching language doesn't reset them.
  const [name, setName] = useSessionState("pv-chart-name", "");
  const [birth, setBirth] = useSessionState<BirthValue>("pv-chart-birth", emptyBirth);
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [captchaKey, setCaptchaKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setResult] = useSessionState<{
    chart: PublicChart;
    reading: FullReading;
    name: string;
    /** Language the reading was written in. */
    locale?: string;
  } | null>("pv-chart-result", null);
  // Shown in the current language (translated after a language switch).
  const { result, translating, failed } = useTranslatedResult("pv-chart-result-tr", "BIRTH_CHART", saved, saved?.locale);

  const topRef = useRef<HTMLDivElement>(null);
  // On the home page the form is one section: jump to it, not to the page top.
  const onHome = usePathname() === "/";
  const showTop = () => jumpToTop(onHome ? topRef : undefined);

  const ready = birthComplete(birth) && !!captcha;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    const res = await callApi<{ chart: PublicChart; reading: FullReading }>("/api/birth-chart", {
      locale,
      captchaToken: captcha,
      name: name || undefined,
      birth: toBirthPayload(birth),
    });
    setBusy(false);
    setCaptchaKey((k) => k + 1); // tokens are single-use
    if (res.ok) {
      setResult({ chart: res.chart, reading: res.reading, name: name.trim(), locale });
      showTop();
    } else {
      setError(errors(errorKey(res.error)));
    }
  }

  if (result) {
    return (
      <div ref={topRef} className="scroll-mt-24 space-y-6">
        <TranslationStatus translating={translating} failed={failed} />
        <ChartResult chart={result.chart} />
        <ReadingPreview reading={result.reading} type="BIRTH_CHART" name={result.name} />
        <div className="text-center">
          <button
            type="button"
            className="btn-outline"
            onClick={() => {
              setResult(null);
              showTop();
            }}
          >
            {common("startOver")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div ref={topRef} className="scroll-mt-24">
      <form onSubmit={onSubmit} className="card space-y-6 p-6 sm:p-8" noValidate>
        <div>
          <label htmlFor="chart-name" className="field-label">
            {t("name")}
          </label>
          <input
            id="chart-name"
            className="field-input"
            autoComplete="given-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
          />
        </div>
        <BirthFields value={birth} onChange={setBirth} />
        <Turnstile onToken={setCaptcha} resetKey={captchaKey} />
        {error && (
          <p role="alert" className="field-error">
            {error}
          </p>
        )}
        <button type="submit" className="btn-primary w-full sm:w-auto" disabled={!ready || busy}>
          {busy ? common("sending") : t("submit")}
        </button>
        {busy && (
          <p role="status" className="flex items-center gap-3 text-navy">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-sky border-t-navy" aria-hidden />
            {common("writing")}
          </p>
        )}
      </form>
    </div>
  );
}
