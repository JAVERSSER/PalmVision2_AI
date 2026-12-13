"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { callApi, errorKey } from "@/lib/api-client";
import { useSessionState } from "@/lib/use-session-state";
import { jumpToTop } from "@/lib/jump-to-top";
import type { PreparedPhoto } from "@/lib/image-quality";
import { appendPalm, linesPayload } from "@/lib/palm-upload";
import { LINE_ORDER, type PalmLineKey } from "@/lib/palm-lines";
import type { Focus } from "@/lib/schemas";
import { useTranslatedResult } from "@/lib/use-translated-result";
import { TranslationStatus } from "@/components/report/TranslationStatus";
import { addHistory } from "@/lib/palm-history";
import { DarkPage } from "./DarkPage";
import { PalmScanner } from "./PalmScanner";
import { PalmResult, type PalmResultData } from "./PalmResult";

/**
 * Palm reading flow: scan (hand + photo) → result. Every reading is also saved
 * to the browser's history (see palm-history.ts); the history list itself is
 * not shown on this page.
 * Confirming the scan sends it for reading straight away (general focus, no
 * birth details). The scan in progress (including the downscaled photo) is kept
 * in localStorage so a reload doesn't lose it; it is cleared on success.
 */

const STORAGE_KEY = "pv-palm-flow-v4";
/** The scanner asks no questions: the reading covers personality and strengths. */
const DEFAULT_FOCUS: Focus = "personality";

/** Errors from the AI check that mean "take a new photo". */
const PHOTO_ERRORS = new Set(["not_a_palm", "too_blurry", "too_dark", "lines_not_visible", "image_type", "image_too_large", "image_missing"]);

interface FlowState {
  hand: "left" | "right" | null;
  photo: PreparedPhoto | null;
}

interface SavedResult {
  data: PalmResultData;
  photo: PreparedPhoto | null;
  /** Language the reading was written in. */
  locale?: string;
  /** The history entry this result is saved as / was opened from. */
  historyId?: string | null;
}

const initialState: FlowState = { hand: null, photo: null };

/** Drops estimated lines the analysis couldn't see, so the drawing and the text agree. */
function hideLines(photo: PreparedPhoto, visible: Record<PalmLineKey, boolean>): PreparedPhoto {
  if (!photo.lines || !photo.confidence) return photo;
  const lines = { ...photo.lines };
  const confidence = { ...photo.confidence };
  for (const key of LINE_ORDER) {
    if (visible[key]) continue;
    lines[key] = [];
    confidence[key] = "none";
  }
  return { ...photo, lines, confidence };
}

export function PalmFlow() {
  const errors = useTranslations("errors");
  const locale = useLocale();

  const [state, setState] = useState<FlowState>(initialState);
  const [hydrated, setHydrated] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  // The result (and the photo it was read from) survives a language switch.
  const [saved, setSaved, resultHydrated] = useSessionState<SavedResult | null>("pv-palm-result-v1", null, (v) => v && { ...v, photo: null });
  // Shown in the current language (translated after a language switch).
  const {
    result,
    translating,
    failed: translateFailed,
  } = useTranslatedResult("pv-palm-result-tr", saved?.data.type ?? "PALM", saved?.data ?? null, saved?.locale);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const shownOnce = useRef(false);

  // Restore a scan in progress once, on mount.
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) setState({ ...initialState, ...(JSON.parse(stored) as Partial<FlowState>) });
    } catch {
      /* corrupted or unavailable storage: start fresh */
    }
    setHydrated(true);
  }, []);

  // Persist on every change (after the initial restore).
  useEffect(() => {
    if (!hydrated || result) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage full (large photo): keep the hand only.
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, photo: null }));
      } catch {
        /* ignore */
      }
    }
  }, [state, hydrated, result]);

  // Move keyboard/screen-reader focus to the heading; show the result from the top.
  const hasResult = !!result;
  useEffect(() => {
    if (!hydrated) return;
    headingRef.current?.focus({ preventScroll: true });
    if (shownOnce.current) jumpToTop();
    shownOnce.current = true;
  }, [hydrated, hasResult]);

  const set = (patch: Partial<FlowState>) => setState((s) => ({ ...s, ...patch }));

  async function submit() {
    const { photo, hand } = state;
    if (!photo?.dataUrl || photo.blocking || !hand || busy) return;
    setBusy(true);
    setError(null);
    const form = new FormData();
    await appendPalm(form, "photo", photo);
    form.set("data", JSON.stringify({ locale, hand, focus: DEFAULT_FOCUS, birth: null, lines: linesPayload(photo) }));
    const res = await callApi<PalmResultData & { visible: Record<PalmLineKey, boolean> }>("/api/palm", form);
    setBusy(false);

    if (res.ok) {
      const data: PalmResultData = { type: res.type, insights: res.insights, reading: res.reading };
      const shown = hideLines(photo, res.visible);
      setSaved({ data, photo: shown, locale });
      localStorage.removeItem(STORAGE_KEY);
      // Keep it in this browser's history (if switched on).
      void addHistory({ hand, locale, data, photo: shown }).then((historyId) => {
        if (historyId) setSaved((s) => (s && s.data === data ? { ...s, historyId } : s));
      });
      return;
    }
    const key = errorKey(res.error);
    if (PHOTO_ERRORS.has(res.error)) {
      // Back to the camera with a friendly explanation.
      setPhotoError(errors(key));
      set({ photo: null });
    } else {
      setError(errors(key));
    }
  }

  function restart() {
    localStorage.removeItem(STORAGE_KEY);
    setSaved(null);
    setPhotoError(null);
    setError(null);
    setState(initialState);
  }

  if (!hydrated || !resultHydrated) {
    return (
      <DarkPage>
        <div className="h-[70vh] animate-pulse rounded-2xl border border-white/10 bg-[#0f1c3d]/80" aria-busy="true" />
      </DarkPage>
    );
  }

  if (result) {
    return (
      <DarkPage>
        <TranslationStatus translating={translating} failed={translateFailed} dark />
        <PalmResult data={result} onRestart={restart} headingRef={headingRef} photo={saved?.photo ?? null} />
      </DarkPage>
    );
  }

  return (
    <DarkPage>
      <PalmScanner
        headingRef={headingRef}
        hand={state.hand}
        onHand={(hand) => set({ hand })}
        photo={state.photo}
        serverError={photoError}
        submitting={busy}
        submitError={error}
        onPhoto={(photo) => {
          setPhotoError(null);
          setError(null);
          set({ photo });
        }}
        onConfirm={() => void submit()}
      />
    </DarkPage>
  );
}
