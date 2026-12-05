"use client";

import { useEffect, useState } from "react";
import { useLocale } from "next-intl";
import type { FullReading } from "./ai-schemas";
import { callApi } from "./api-client";
import type { ReadingType } from "./schemas";
import { useSessionState } from "./use-session-state";

/** The AI-written parts of a result: what gets translated on a language switch. */
export interface TranslatableResult {
  reading: FullReading;
  insights?: { heart: string; head: string; life: string } | null;
  summary?: { headline: string; summary: string } | null;
}

interface Cache {
  /** Identifies the source result, so a new reading never shows an old translation. */
  source: string;
  byLocale: Record<string, Required<TranslatableResult>>;
}

const fingerprint = (r: TranslatableResult) => `${r.reading.title}|${r.reading.intro.slice(0, 80)}`;

/**
 * AI results are written in the language used when the form was sent. When the
 * visitor switches EN ⇄ ខ្មែរ afterwards, this translates the result once per
 * language (cached in sessionStorage) and returns it in the current language.
 *
 * `sourceLocale` is the language the result was written in; leave it undefined
 * for results saved before it was recorded (they are translated to be safe).
 */
export function useTranslatedResult<T extends TranslatableResult>(
  storageKey: string,
  type: ReadingType,
  source: T | null,
  sourceLocale: string | undefined,
): { result: T | null; translating: boolean; failed: boolean } {
  const locale = useLocale();
  const [cache, setCache, hydrated] = useSessionState<Cache | null>(storageKey, null);
  const [translating, setTranslating] = useState(false);
  const [failed, setFailed] = useState(false);

  const id = source ? fingerprint(source) : null;
  const cached = id && cache?.source === id ? cache.byLocale[locale] : undefined;
  const needed = !!source && sourceLocale !== locale && !cached;

  useEffect(() => {
    setFailed(false);
    if (!hydrated || !needed || !source || !id) {
      setTranslating(false);
      return;
    }
    let cancelled = false;
    setTranslating(true);
    callApi<Required<TranslatableResult>>("/api/translate", {
      locale,
      type,
      reading: source.reading,
      insights: source.insights ?? null,
      summary: source.summary ?? null,
    }).then((res) => {
      if (cancelled) return;
      setTranslating(false);
      if (!res.ok) {
        setFailed(true);
        return;
      }
      const entry = { reading: res.reading, insights: res.insights, summary: res.summary };
      setCache((c) => ({ source: id, byLocale: { ...(c?.source === id ? c.byLocale : {}), [locale]: entry } }));
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per result and language
  }, [hydrated, needed, id, locale]);

  if (!source) return { result: null, translating: false, failed: false };
  if (!cached) return { result: source, translating, failed };
  return {
    result: {
      ...source,
      reading: cached.reading,
      ...(source.insights ? { insights: cached.insights ?? source.insights } : {}),
      ...(source.summary ? { summary: cached.summary ?? source.summary } : {}),
    },
    translating: false,
    failed: false,
  };
}
