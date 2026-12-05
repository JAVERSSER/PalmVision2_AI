"use client";

import { useId } from "react";
import { useTranslations } from "next-intl";

export interface BirthValue {
  birthDate: string;
  birthTime: string;
  timeUnknown: boolean;
}

export const emptyBirth: BirthValue = { birthDate: "", birthTime: "", timeUnknown: false };

/** Client-side completeness check (the server validates again). */
export function birthComplete(b: BirthValue): boolean {
  return !!b.birthDate && (b.timeUnknown || !!b.birthTime);
}

/**
 * There is no birth city field: all of Cambodia is one time zone, and Phnom
 * Penh's coordinates let the Rising sign still be worked out.
 */
const DEFAULT_PLACE_ID = "kh:phnom-penh";

/** Converts form state to the API's birth object. */
export function toBirthPayload(b: BirthValue) {
  return {
    birthDate: b.birthDate,
    birthTime: b.timeUnknown ? null : b.birthTime || null,
    timeUnknown: b.timeUnknown,
    placeId: DEFAULT_PLACE_ID,
    placeLabel: null,
  };
}

/** Date and time (with "I don't know") fields. */
export function BirthFields({ value, onChange }: { value: BirthValue; onChange: (v: BirthValue) => void }) {
  const t = useTranslations("birth");
  const id = useId();
  const today = new Date().toISOString().slice(0, 10);
  const set = (patch: Partial<BirthValue>) => onChange({ ...value, ...patch });

  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <div>
        <label htmlFor={`${id}-date`} className="field-label">
          {t("date")}
        </label>
        <input
          id={`${id}-date`}
          type="date"
          required
          min="1900-01-01"
          max={today}
          className="field-input"
          value={value.birthDate}
          onChange={(e) => set({ birthDate: e.target.value })}
        />
      </div>
      <div>
        <label htmlFor={`${id}-time`} className="field-label">
          {t("time")}
        </label>
        <input
          id={`${id}-time`}
          type="time"
          className="field-input disabled:bg-mist disabled:text-ink/50"
          value={value.timeUnknown ? "" : value.birthTime}
          disabled={value.timeUnknown}
          required={!value.timeUnknown}
          onChange={(e) => set({ birthTime: e.target.value })}
        />
        <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-3 text-[15px]">
          <input
            type="checkbox"
            className="h-5 w-5 accent-navy"
            checked={value.timeUnknown}
            onChange={(e) => set({ timeUnknown: e.target.checked })}
          />
          {t("timeUnknown")}
        </label>
        {value.timeUnknown && <p className="field-hint">{t("timeHint")}</p>}
      </div>
    </div>
  );
}
