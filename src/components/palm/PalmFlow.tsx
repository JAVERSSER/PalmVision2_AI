"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { BirthFields, birthComplete, emptyBirth, toBirthPayload, type BirthValue } from "@/components/forms/BirthFields";
import { Turnstile } from "@/components/forms/Turnstile";
import { callApi, errorKey } from "@/lib/api-client";
import { useSessionState } from "@/lib/use-session-state";
import { jumpToTop } from "@/lib/jump-to-top";
import { dataUrlToBlob, type PreparedPhoto } from "@/lib/image-quality";
import { FOCUSES, type Focus } from "@/lib/schemas";
import { PALM_OUTLINE } from "@/components/art/PalmIllustration";
import { useTranslatedResult } from "@/lib/use-translated-result";
import { TranslationStatus } from "@/components/report/TranslationStatus";
import { PhotoPicker } from "./PhotoPicker";
import { PalmResult, type PalmResultData } from "./PalmResult";

/**
 * Palm reading flow, one step per screen:
 * hand → photo → focus → birth (optional) → captcha/submit → result.
 * Progress (including the downscaled photo) is kept in localStorage so a reload
 * or an accidental back-navigation doesn't lose it; it is cleared on success.
 */

const STORAGE_KEY = "pv-palm-flow-v2";
const STEPS = ["hand", "photo", "focus", "birth", "submit"] as const;
type Step = (typeof STEPS)[number];

/** Errors from the AI check that mean "take a new photo". */
const PHOTO_ERRORS = new Set(["not_a_palm", "too_blurry", "too_dark", "lines_not_visible", "image_type", "image_too_large", "image_missing"]);

interface FlowState {
  step: number;
  hand: "left" | "right" | null;
  photo: PreparedPhoto | null;
  focus: Focus | null;
  wantsAstro: boolean | null;
  birth: BirthValue;
}

interface SavedResult {
  data: PalmResultData;
  photo: PreparedPhoto | null;
  /** Language the reading was written in. */
  locale?: string;
}

const initialState: FlowState = {
  step: 0,
  hand: null,
  photo: null,
  focus: null,
  wantsAstro: null,
  birth: emptyBirth,
};

export function PalmFlow() {
  const t = useTranslations("palm");
  const common = useTranslations("common");
  const errors = useTranslations("errors");
  const locale = useLocale();

  const [state, setState] = useState<FlowState>(initialState);
  const [hydrated, setHydrated] = useState(false);
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [captchaKey, setCaptchaKey] = useState(0);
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

  // Restore saved progress once, on mount.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const restored = { ...initialState, ...(JSON.parse(saved) as Partial<FlowState>) };
        // The photo may not have fit in storage: resume at the photo step if it's missing.
        const photoStep = STEPS.indexOf("photo");
        if (!restored.photo && restored.step > photoStep) restored.step = photoStep;
        setState(restored);
      }
    } catch {
      /* corrupted or unavailable storage: start fresh */
    }
    setHydrated(true);
  }, []);

  // Persist progress on every change (after the initial restore).
  useEffect(() => {
    if (!hydrated || result) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage full (large photo): save everything except the photo.
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, photo: null }));
      } catch {
        /* ignore */
      }
    }
  }, [state, hydrated, result]);

  // Move keyboard/screen-reader focus to the new step's heading.
  // On a new step or the result, show it at the top of the screen at once.
  const hasResult = !!result;
  useEffect(() => {
    if (!hydrated) return;
    headingRef.current?.focus({ preventScroll: true });
    if (shownOnce.current) jumpToTop();
    shownOnce.current = true;
  }, [state.step, hydrated, hasResult]);

  const set = (patch: Partial<FlowState>) => setState((s) => ({ ...s, ...patch }));
  const step: Step = STEPS[state.step];
  const go = (delta: number) => {
    setError(null);
    set({ step: Math.max(0, Math.min(STEPS.length - 1, state.step + delta)) });
  };

  const canContinue: Record<Step, boolean> = {
    hand: !!state.hand,
    photo: !!state.photo?.dataUrl && !state.photo.blocking && !photoError,
    focus: !!state.focus,
    birth: state.wantsAstro === false || (state.wantsAstro === true && birthComplete(state.birth)),
    submit: !!captcha && !busy,
  };

  async function submit() {
    if (!state.photo || !state.hand || !state.focus || !captcha) return;
    setBusy(true);
    setError(null);
    const form = new FormData();
    form.set("photo", await dataUrlToBlob(state.photo.dataUrl), "palm.jpg");
    form.set(
      "data",
      JSON.stringify({
        locale,
        captchaToken: captcha,
        hand: state.hand,
        focus: state.focus,
        birth: state.wantsAstro ? toBirthPayload(state.birth) : null,
      }),
    );
    const res = await callApi<PalmResultData>("/api/palm", form);
    setBusy(false);
    setCaptchaKey((k) => k + 1); // a Turnstile token is single-use

    if (res.ok) {
      setSaved({ data: { type: res.type, insights: res.insights, reading: res.reading }, photo: state.photo, locale });
      localStorage.removeItem(STORAGE_KEY);
      return;
    }
    const key = errorKey(res.error);
    if (PHOTO_ERRORS.has(res.error)) {
      // Send the user back to retake the photo with a friendly explanation.
      setPhotoError(errors(key));
      set({ step: STEPS.indexOf("photo"), photo: null });
    } else {
      setError(errors(key));
    }
  }

  function restart() {
    localStorage.removeItem(STORAGE_KEY);
    setSaved(null);
    setPhotoError(null);
    setState(initialState);
  }

  if (!hydrated || !resultHydrated) {
    return <div className="mx-auto h-96 max-w-xl animate-pulse rounded-3xl bg-mist" aria-busy="true" />;
  }

  if (result) {
    return (
      <div>
        <TranslationStatus translating={translating} failed={translateFailed} />
        <PalmResult data={result} onRestart={restart} headingRef={headingRef} photo={saved?.photo ?? null} />
      </div>
    );
  }

  const progress = ((state.step + 1) / STEPS.length) * 100;

  return (
    <div className="mx-auto max-w-xl">
      {/* Progress bar + back button */}
      <div className="mb-6 flex items-center gap-3">
        <button
          type="button"
          onClick={() => go(-1)}
          disabled={state.step === 0 || busy}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-sky text-navy hover:bg-mist disabled:invisible"
          aria-label={common("back")}
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <div className="flex-1">
          <p className="mb-1 text-sm font-medium text-ink/70">{common("step", { current: state.step + 1, total: STEPS.length })}</p>
          <div
            className="h-2 overflow-hidden rounded-full bg-mist"
            role="progressbar"
            aria-label={t("progress")}
            aria-valuemin={1}
            aria-valuemax={STEPS.length}
            aria-valuenow={state.step + 1}
          >
            <div className="h-full rounded-full bg-rose transition-[width] duration-300" style={{ width: `${progress}%` }} />
          </div>
        </div>
      </div>

      <div className="card p-6 sm:p-8">
        {step === "hand" && (
          <fieldset>
            <legend>
              <h2 ref={headingRef} tabIndex={-1} className="text-3xl text-navy outline-none sm:text-4xl">
                {t("hand.title")}
              </h2>
            </legend>
            <p className="mt-3 text-ink/75">{t("hand.body")}</p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {(["left", "right"] as const).map((hand) => (
                <label key={hand} className="choice">
                  <input type="radio" name="hand" className="sr-only" checked={state.hand === hand} onChange={() => set({ hand })} />
                  <svg
                    viewBox="0 0 260 410"
                    className={`h-10 w-7 shrink-0 text-navy ${hand === "right" ? "-scale-x-100" : ""}`}
                    aria-hidden
                    fill="none"
                  >
                    <path d={PALM_OUTLINE} stroke="currentColor" strokeWidth="14" strokeLinejoin="round" />
                  </svg>
                  <span>
                    {t(`hand.${hand}`)}
                    <span className="block text-sm font-normal text-ink/60">{t("hand.dominant")}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        {step === "photo" && (
          <div>
            <h2 ref={headingRef} tabIndex={-1} className="text-3xl text-navy outline-none sm:text-4xl">
              {t("photo.title")}
            </h2>
            <p className="mt-3 text-ink/75">{t("photo.body")}</p>
            <ul className="mt-4 grid gap-2 text-[15px] sm:grid-cols-2">
              {(t.raw("photo.tips") as string[]).map((tip) => (
                <li key={tip} className="flex gap-2">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-rose" aria-hidden />
                  {tip}
                </li>
              ))}
            </ul>
            <div className="mt-6">
              <PhotoPicker
                hand={state.hand}
                photo={state.photo}
                serverError={photoError}
                onPhoto={(photo) => {
                  setPhotoError(null);
                  set({ photo });
                }}
              />
            </div>
          </div>
        )}

        {step === "focus" && (
          <fieldset>
            <legend>
              <h2 ref={headingRef} tabIndex={-1} className="text-3xl text-navy outline-none sm:text-4xl">
                {t("focus.title")}
              </h2>
            </legend>
            <p className="mt-3 text-ink/75">{t("focus.body")}</p>
            <div className="mt-6 grid gap-3">
              {FOCUSES.map((focus) => (
                <label key={focus} className="choice">
                  <input type="radio" name="focus" className="sr-only" checked={state.focus === focus} onChange={() => set({ focus })} />
                  {t(`focus.${focus}`)}
                </label>
              ))}
            </div>
          </fieldset>
        )}

        {step === "birth" && (
          <div>
            <h2 ref={headingRef} tabIndex={-1} className="text-3xl text-navy outline-none sm:text-4xl">
              {t("birth.title")}
            </h2>
            <p className="mt-3 text-ink/75">{t("birth.body")}</p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2" role="radiogroup">
              <label className="choice">
                <input type="radio" name="astro" className="sr-only" checked={state.wantsAstro === true} onChange={() => set({ wantsAstro: true })} />
                {t("birth.add")}
              </label>
              <label className="choice">
                <input
                  type="radio"
                  name="astro"
                  className="sr-only"
                  checked={state.wantsAstro === false}
                  onChange={() => set({ wantsAstro: false })}
                />
                {t("birth.skip")}
              </label>
            </div>
            {state.wantsAstro && (
              <div className="mt-6">
                <BirthFields value={state.birth} onChange={(birth) => set({ birth })} />
              </div>
            )}
          </div>
        )}

        {step === "submit" && (
          <div>
            <h2 ref={headingRef} tabIndex={-1} className="text-3xl text-navy outline-none sm:text-4xl">
              {t("captcha.title")}
            </h2>
            <p className="mt-3 text-ink/75">{t("captcha.body")}</p>
            <div className="mt-6 flex gap-4 rounded-2xl bg-mist p-4">
              {state.photo?.dataUrl && (
                // eslint-disable-next-line @next/next/no-img-element -- local data URL preview
                <img src={state.photo.dataUrl} alt="" className="h-24 w-18 rounded-xl object-cover" />
              )}
              <div className="text-[15px]">
                <p className="font-semibold text-navy">{t("captcha.summary")}</p>
                <p>{t("captcha.summaryHand", { hand: state.hand ? t(`hand.${state.hand}`) : "" })}</p>
                <p>{t("captcha.summaryFocus", { focus: state.focus ? t(`focus.${state.focus}`) : "" })}</p>
                {state.wantsAstro && <p>{t("captcha.summaryAstro")}</p>}
              </div>
            </div>
            <div className="mt-6">
              <Turnstile onToken={setCaptcha} resetKey={captchaKey} />
            </div>
            {busy && (
              <p role="status" className="mt-4 flex items-center gap-3 text-navy">
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-sky border-t-navy" aria-hidden />
                {t("captcha.reading")}
              </p>
            )}
          </div>
        )}

        {error && (
          <p role="alert" className="field-error mt-4">
            {error}
          </p>
        )}

        <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
          {state.step > 0 ? (
            <button type="button" className="btn-ghost" onClick={() => go(-1)} disabled={busy}>
              {common("back")}
            </button>
          ) : (
            <span />
          )}
          {step === "submit" ? (
            <button type="button" className="btn-primary" disabled={!canContinue.submit} onClick={submit}>
              {busy ? common("sending") : common("submit")}
            </button>
          ) : (
            <button type="button" className="btn-primary" disabled={!canContinue[step]} onClick={() => go(1)}>
              {common("next")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
