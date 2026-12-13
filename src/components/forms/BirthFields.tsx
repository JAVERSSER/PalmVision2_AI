"use client";

import { useId } from "react";
import { useTranslations } from "next-intl";

export interface BirthValue {
  birthDate: string;
  /** Kept for saved form state; the time is no longer asked for. */
  birthTime: string;
  timeUnknown: boolean;
}

export const emptyBirth: BirthValue = { birthDate: "", birthTime: "", timeUnknown: true };

/** Client-side completeness check (the server validates again). */
export function birthComplete(b: BirthValue): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(b.birthDate) && b.birthDate <= new Date().toISOString().slice(0, 10);
}

/**
 * There is no birth city field: all of Cambodia is one time zone, and Phnom
 * Penh's coordinates let the Rising sign still be worked out.
 */
const DEFAULT_PLACE_ID = "kh:phnom-penh";

/** Converts form state to the API's birth object. Only the date is asked for, so the time is sent as unknown. */
export function toBirthPayload(b: BirthValue) {
  return {
    birthDate: b.birthDate,
    birthTime: null,
    timeUnknown: true,
    placeId: DEFAULT_PLACE_ID,
    placeLabel: null,
  };
}

const DARK_INPUT =
  "block min-h-11 w-full rounded-[10px] border border-white/10 bg-[#0b1530] px-3 py-2.5 text-white [color-scheme:dark] focus:border-[#e8b96a] focus:outline-none";

/** One date field (day, month and year together). tone="dark" matches the night-sky pages. */
export function BirthFields({
  value,
  onChange,
  tone = "light",
}: {
  value: BirthValue;
  onChange: (v: BirthValue) => void;
  tone?: "light" | "dark";
}) {
  const t = useTranslations("birth");
  const id = useId();
  const dark = tone === "dark";
  const today = new Date().toISOString().slice(0, 10);
  // Older saved state may hold a half-filled "YYYY--" value from the previous menus.
  const current = /^\d{4}-\d{2}-\d{2}$/.test(value.birthDate) ? value.birthDate : "";

  return (
    <div>
      <label htmlFor={`${id}-date`} className={dark ? "mb-1.5 block text-[13px] text-white/65" : "field-label"}>
        {t("date")}
      </label>
      <input
        id={`${id}-date`}
        type="date"
        required
        min="1900-01-01"
        max={today}
        className={dark ? DARK_INPUT : "field-input"}
        value={current}
        onChange={(e) => onChange({ ...value, birthDate: e.target.value, birthTime: "", timeUnknown: true })}
      />
    </div>
  );
}
