"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { BirthFields, birthComplete, emptyBirth, toBirthPayload, type BirthValue } from "@/components/forms/BirthFields";
import { PhotoPicker } from "@/components/palm/PhotoPicker";
import { callApi, errorKey } from "@/lib/api-client";
import { useSessionState } from "@/lib/use-session-state";
import { jumpToTop } from "@/lib/jump-to-top";
import type { PreparedPhoto } from "@/lib/image-quality";
import { appendPalm, linesPayload } from "@/lib/palm-upload";
import { RELATIONS, type Relation } from "@/lib/compat";
import { ReadingPreview } from "@/components/report/ReadingPreview";
import { useTranslatedResult } from "@/lib/use-translated-result";
import { TranslationStatus } from "@/components/report/TranslationStatus";
import { CompatibilityResult, type CompatResult } from "./CompatibilityResult";
import { DARK, RELATION_STYLE } from "./relations";

type Mode = "dates" | "palms";
interface Person {
  name: string;
  birth: BirthValue;
  photo: PreparedPhoto | null;
}
const emptyPerson: Person = { name: "", birth: emptyBirth, photo: null };

/** Compatibility for partners, crushes, friends, family or colleagues, by birth dates or palm photos. */
export function CompatibilityForm() {
  const t = useTranslations("compat");
  const common = useTranslations("common");
  const errors = useTranslations("errors");
  const locale = useLocale();

  // Form and result are kept in sessionStorage so switching language doesn't reset them.
  const dropPhoto = (p: Person) => ({ ...p, photo: null });
  const [relation, setRelation] = useSessionState<Relation>("pv-compat-relation", "love");
  const [mode, setMode] = useSessionState<Mode>("pv-compat-mode", "dates");
  const [a, setA] = useSessionState<Person>("pv-compat-a", emptyPerson, dropPhoto);
  const [b, setB] = useSessionState<Person>("pv-compat-b", emptyPerson, dropPhoto);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setResult] = useSessionState<(CompatResult & { locale?: string }) | null>("pv-compat-result", null);
  // Shown in the current language (translated after a language switch).
  const { result, translating, failed } = useTranslatedResult("pv-compat-result-tr", "COMPATIBILITY", saved, saved?.locale);

  const style = RELATION_STYLE[relation];
  const personReady = (p: Person) => (mode === "dates" ? birthComplete(p.birth) : !!p.photo?.dataUrl && !p.photo.blocking);
  const ready = personReady(a) && personReady(b);
  const labelA = t("you");
  const labelB = t(`rel.${relation}.other`);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    const base = { locale, mode, relation };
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
          a: { name: a.name || undefined, lines: linesPayload(a.photo!) },
          b: { name: b.name || undefined, lines: linesPayload(b.photo!) },
        }),
      );
      await appendPalm(form, "photoA", a.photo!);
      await appendPalm(form, "photoB", b.photo!);
      body = form;
    }
    const res = await callApi<CompatResult>("/api/compatibility", body);
    setBusy(false);
    if (res.ok) {
      setResult({ ...res, relation, locale });
      jumpToTop();
    } else setError(errors(errorKey(res.error)));
  }

  if (result) {
    return (
      <div className="space-y-6">
        <div className="[&_[role=status]]:text-white/80">
          <TranslationStatus translating={translating} failed={failed} />
        </div>
        <CompatibilityResult result={result} />
        <ReadingPreview tone="dark" reading={result.reading} type="COMPATIBILITY" />
        <div className="text-center">
          <button
            type="button"
            className={DARK.ghostButton}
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

  const step = (n: string, title: string) => (
    <div className="mb-4 flex items-baseline gap-3">
      <span className="rounded-full border border-[#e8b96a]/50 px-3 py-0.5 text-xs font-semibold tracking-wide text-[#e8b96a] uppercase">{n}</span>
      <h2 className="text-2xl text-white">✦ {title}</h2>
    </div>
  );

  const initial = (p: Person, fallback: string) => (p.name.trim() || fallback).charAt(0).toUpperCase();

  const personPanel = (label: string, p: Person, set: (p: Person) => void, key: string) => (
    <fieldset className={`${DARK.panel} relative space-y-5`}>
      <legend className="sr-only">{label}</legend>
      <div className="flex items-center gap-4">
        <span
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full font-display text-2xl text-white ring-2"
          style={{ background: `${style.color}26`, boxShadow: `0 0 24px ${style.color}33`, borderColor: style.color, color: style.color }}
          aria-hidden
        >
          {initial(p, label)}
        </span>
        <div className="min-w-0">
          <p className="text-xs tracking-wide text-white/55 uppercase">{label}</p>
          <p className="truncate font-display text-xl text-white">{p.name.trim() || "—"}</p>
        </div>
        {personReady(p) && (
          <span className="ml-auto flex h-7 w-7 items-center justify-center rounded-full bg-[#e8b96a] text-sm font-bold text-[#0b1530]" aria-hidden>
            ✓
          </span>
        )}
      </div>
      <div>
        <label htmlFor={`${key}-name`} className={DARK.label}>
          {t("name")}
        </label>
        <input id={`${key}-name`} className={DARK.input} maxLength={80} value={p.name} onChange={(e) => set({ ...p, name: e.target.value })} />
      </div>
      {mode === "dates" ? (
        <BirthFields tone="dark" value={p.birth} onChange={(birth) => set({ ...p, birth })} />
      ) : (
        <div>
          <p className={DARK.label}>{t("photo")}</p>
          <PhotoPicker compact tone="dark" photo={p.photo} onPhoto={(photo) => set({ ...p, photo })} />
        </div>
      )}
    </fieldset>
  );

  return (
    <form onSubmit={onSubmit} className="space-y-10" noValidate>
      {/* Step 1: relationship type */}
      <section>
        {step(t("stepRelation"), t("relationQ"))}
        <div role="radiogroup" aria-label={t("relationQ")} className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {RELATIONS.map((r) => {
            const on = relation === r;
            const s = RELATION_STYLE[r];
            return (
              <label
                key={r}
                className={`group relative flex min-h-32 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border p-4 text-center transition-all has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-[#e8b96a] ${
                  on ? "-translate-y-0.5" : "border-white/10 bg-[linear-gradient(145deg,#16295a,#0f1c3d)] hover:-translate-y-0.5 hover:border-[#e8b96a]/40"
                }`}
                style={on ? { borderColor: s.color, background: `linear-gradient(145deg, ${s.color}33, #0f1c3d)`, boxShadow: `0 0 28px ${s.color}33` } : undefined}
              >
                <input type="radio" name="relation" className="sr-only" checked={on} onChange={() => setRelation(r)} />
                <span className={`text-3xl transition-transform ${on ? "scale-110" : "group-hover:scale-110"}`} aria-hidden>
                  {s.icon}
                </span>
                <span className="font-semibold text-white">{t(`rel.${r}.label`)}</span>
                <span className="text-xs leading-snug text-white/55">{t(`rel.${r}.hint`)}</span>
                {on && (
                  <span
                    className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold text-[#0b1530]"
                    style={{ background: s.color }}
                    aria-hidden
                  >
                    ✓
                  </span>
                )}
              </label>
            );
          })}
        </div>
      </section>

      {/* Step 2: method */}
      <section>
        {step(t("stepMethod"), t("methodQ"))}
        <div role="radiogroup" aria-label={t("methodQ")} className="grid gap-3 sm:grid-cols-2">
          {(["dates", "palms"] as const).map((m) => {
            const on = mode === m;
            return (
              <label
                key={m}
                className={`flex min-h-16 cursor-pointer items-center gap-4 rounded-2xl border p-4 transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-[#e8b96a] ${
                  on ? "border-[#e8b96a] bg-[#e8b96a]/10" : "border-white/10 bg-[#0f1c3d]/80 hover:border-[#e8b96a]/40"
                }`}
              >
                <input type="radio" name="mode" className="sr-only" checked={on} onChange={() => setMode(m)} />
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-2xl ${on ? "bg-[#e8b96a]/20" : "bg-white/[0.06]"}`} aria-hidden>
                  {m === "dates" ? "🌙" : "✋"}
                </span>
                <span>
                  <span className={`block font-semibold ${on ? "text-[#f6e7c8]" : "text-white"}`}>{m === "dates" ? t("modeDates") : t("modePalms")}</span>
                  <span className="block text-sm text-white/55">{m === "dates" ? t("modeDatesHint") : t("modePalmsHint")}</span>
                </span>
              </label>
            );
          })}
        </div>
      </section>

      {/* Step 3: the two people */}
      <section>
        {step(t("stepPeople"), t("peopleQ"))}
        <div className="relative grid gap-6 lg:grid-cols-2 lg:gap-10">
          {personPanel(labelA, a, setA, "a")}
          <span
            className="pointer-events-none absolute top-1/2 left-1/2 z-10 hidden h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-[#0b1530] text-2xl lg:flex"
            style={{ boxShadow: `0 0 30px ${style.color}55` }}
            aria-hidden
          >
            {style.join}
          </span>
          {personPanel(labelB, b, setB, "b")}
        </div>
      </section>

      {/* Submit */}
      <div className={`${DARK.panel} space-y-4 text-center`} style={{ background: `linear-gradient(145deg, ${style.color}22, #0f1c3d)` }}>
        <p className="font-display text-2xl text-white" aria-hidden>
          {a.name.trim() || labelA} <span className="mx-2">{style.join}</span> {b.name.trim() || labelB}
        </p>
        {error && (
          <p role="alert" className="text-sm text-[#ffb8b8]">
            {error}
          </p>
        )}
        <button type="submit" className={`${DARK.goldButton} w-full sm:w-auto`} disabled={!ready || busy}>
          {busy ? common("sending") : `${t(`rel.${relation}.submit`)} ✦`}
        </button>
        {!ready && !busy && <p className="text-sm text-white/55">{t("readyHint")}</p>}
        {busy && (
          <p role="status" className="flex items-center justify-center gap-3 text-white/80">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/20 border-t-[#e8b96a]" aria-hidden />
            {common("writing")}
          </p>
        )}
      </div>
    </form>
  );
}
