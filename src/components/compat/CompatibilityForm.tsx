"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { BirthFields, birthComplete, emptyBirth, toBirthPayload, type BirthValue } from "@/components/forms/BirthFields";
import { Turnstile } from "@/components/forms/Turnstile";
import { PhotoPicker } from "@/components/palm/PhotoPicker";
import { callApi, errorKey } from "@/lib/api-client";
import { useSessionState } from "@/lib/use-session-state";
import { jumpToTop } from "@/lib/jump-to-top";
import { dataUrlToBlob, type PreparedPhoto } from "@/lib/image-quality";
import { ReadingPreview } from "@/components/report/ReadingPreview";
import { useTranslatedResult } from "@/lib/use-translated-result";
import { TranslationStatus } from "@/components/report/TranslationStatus";
import { CompatibilityResult, type CompatResult } from "./CompatibilityResult";

type Mode = "dates" | "palms";
interface Person {
  name: string;
  birth: BirthValue;
  photo: PreparedPhoto | null;
}
const emptyPerson: Person = { name: "", birth: emptyBirth, photo: null };

/** Compatibility by two birth dates or two palm photos. */
export function CompatibilityForm() {
  const t = useTranslations("compat");
  const common = useTranslations("common");
  const errors = useTranslations("errors");
  const locale = useLocale();

  // Form and result are kept in sessionStorage so switching language doesn't reset them.
  const dropPhoto = (p: Person) => ({ ...p, photo: null });
  const [mode, setMode] = useSessionState<Mode>("pv-compat-mode", "dates");
  const [a, setA] = useSessionState<Person>("pv-compat-a", emptyPerson, dropPhoto);
  const [b, setB] = useSessionState<Person>("pv-compat-b", emptyPerson, dropPhoto);
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [captchaKey, setCaptchaKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setResult] = useSessionState<(CompatResult & { locale?: string }) | null>("pv-compat-result", null);
  // Shown in the current language (translated after a language switch).
  const { result, translating, failed } = useTranslatedResult("pv-compat-result-tr", "COMPATIBILITY", saved, saved?.locale);

  const personReady = (p: Person) => (mode === "dates" ? birthComplete(p.birth) : !!p.photo?.dataUrl && !p.photo.blocking);
  const ready = personReady(a) && personReady(b) && !!captcha;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    const base = { locale, captchaToken: captcha, mode };
    let body: unknown | FormData;
    if (mode === "dates") {
      body = {
        ...base,
        a: { name: a.name || undefined, birth: toBirthPayload(a.birth) },
        b: { name: b.name || undefined, birth: toBirthPayload(b.birth) },
      };
    } else {
      const form = new FormData();
      form.set(
        "data",
        JSON.stringify({
          ...base,
          a: { name: a.name || undefined },
          b: { name: b.name || undefined },
        }),
      );
      form.set("photoA", await dataUrlToBlob(a.photo!.dataUrl), "a.jpg");
      form.set("photoB", await dataUrlToBlob(b.photo!.dataUrl), "b.jpg");
      body = form;
    }
    const res = await callApi<CompatResult>("/api/compatibility", body);
    setBusy(false);
    setCaptchaKey((k) => k + 1);
    if (res.ok) {
      setResult({ ...res, locale });
      jumpToTop();
    } else setError(errors(errorKey(res.error)));
  }

  if (result) {
    return (
      <div className="space-y-6">
        <TranslationStatus translating={translating} failed={failed} />
        <CompatibilityResult result={result} />
        <ReadingPreview reading={result.reading} type="COMPATIBILITY" />
        <div className="text-center">
          <button
            type="button"
            className="btn-outline"
            onClick={() => {
              setResult(null);
              jumpToTop();
            }}
          >
            {common("startOver")}
          </button>
        </div>
      </div>
    );
  }

  const personPanel = (label: string, p: Person, set: (p: Person) => void, key: string) => (
    <fieldset className="card space-y-5">
      <legend className="sr-only">{label}</legend>
      <h2 className="text-2xl text-navy" aria-hidden>
        {label}
      </h2>
      <div>
        <label htmlFor={`${key}-name`} className="field-label">
          {t("name")}
        </label>
        <input id={`${key}-name`} className="field-input" maxLength={80} value={p.name} onChange={(e) => set({ ...p, name: e.target.value })} />
      </div>
      {mode === "dates" ? (
        <BirthFields value={p.birth} onChange={(birth) => set({ ...p, birth })} />
      ) : (
        <div>
          <p className="field-label">{t("photo")}</p>
          <PhotoPicker compact photo={p.photo} onPhoto={(photo) => set({ ...p, photo })} />
        </div>
      )}
    </fieldset>
  );

  return (
    <div>
      <form onSubmit={onSubmit} className="space-y-6" noValidate>
        <div role="radiogroup" aria-label={t("title")} className="mx-auto flex max-w-md rounded-full border-2 border-navy bg-white p-1">
          {(["dates", "palms"] as const).map((m) => (
            <label
              key={m}
              className={`flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-full px-4 font-semibold has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-rose ${mode === m ? "bg-navy text-white" : "text-navy"}`}
            >
              <input type="radio" name="mode" className="sr-only" checked={mode === m} onChange={() => setMode(m)} />
              {m === "dates" ? t("modeDates") : t("modePalms")}
            </label>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {personPanel(t("personA"), a, setA, "a")}
          {personPanel(t("personB"), b, setB, "b")}
        </div>

        <div className="card space-y-6">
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
        </div>
      </form>
    </div>
  );
}
