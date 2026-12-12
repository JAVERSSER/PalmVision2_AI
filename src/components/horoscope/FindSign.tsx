"use client";

import { useState } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import { ZodiacGlyph } from "@/components/art/ZodiacGlyph";
import { writeMySign } from "@/lib/my-sign";
import { cuspNeighbour, daysInMonth, signFromDayMonth, type Sign } from "@/lib/zodiac";

export interface FindSignLabels {
  title: string;
  subtitle: string;
  day: string;
  month: string;
  /** Contains {sign} */
  result: string;
  read: string;
  thisIsYours: string;
  save: string;
  saved: string;
  remember: string;
  /** Contains {a} and {b} */
  cusp: string;
  cuspCta: string;
}

/**
 * "Find your sign" from birth day + month (no year needed). Shows the sign at once,
 * with a button that remembers it as "my sign" and opens its page. Dates on the
 * edge of two signs get a note pointing to the birth chart for the exact answer.
 */
export function FindSign({
  names,
  ranges,
  months,
  labels,
  currentSign,
  tone = "light",
}: {
  names: Record<Sign, string>;
  /** Localized date range per sign, e.g. "Mar 21 – Apr 19" */
  ranges: Record<Sign, string>;
  /** Localized month names, January first */
  months: string[];
  labels: FindSignLabels;
  /** On a sign page: that page's sign, so picking it doesn't navigate away. */
  currentSign?: Sign;
  tone?: "light" | "dark";
}) {
  const router = useRouter();
  const [day, setDay] = useState("");
  const [month, setMonth] = useState("");
  const [savedHere, setSavedHere] = useState(false);

  const d = Number(day);
  const m = Number(month);
  const valid = d > 0 && m > 0 && d <= daysInMonth(m);
  const sign = valid ? signFromDayMonth(d, m) : null;
  const neighbour = valid ? cuspNeighbour(d, m) : null;
  const dark = tone === "dark";

  function pickMonth(v: string) {
    setMonth(v);
    setSavedHere(false);
    // 31 → 30 when switching to a shorter month, so the pick stays valid.
    if (day && v && Number(day) > daysInMonth(Number(v))) setDay(String(daysInMonth(Number(v))));
  }

  function open() {
    if (!sign) return;
    writeMySign(sign);
    if (sign === currentSign) setSavedHere(true);
    else router.push(`/horoscope/${sign}`);
  }

  const select = dark
    ? "min-h-11 w-full rounded-xl border border-white/15 bg-[#0b1430] px-3 text-white focus:border-[#e8b96a]/70 focus:outline-none"
    : "min-h-11 w-full rounded-xl border border-sky bg-white px-3 text-ink focus:border-navy focus:outline-none";
  const label = dark ? "text-xs text-white/60" : "text-sm text-ink/70";

  return (
    <div className={dark ? "text-white" : "text-ink"}>
      {labels.title && <h3 className={dark ? "text-xl text-white" : "font-display text-2xl text-navy"}>{labels.title}</h3>}
      {labels.subtitle && <p className={`mt-1 text-sm ${dark ? "text-white/60" : "text-ink/70"}`}>{labels.subtitle}</p>}

      <div className="mt-4 grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] gap-3 sm:max-w-md">
        <label className="block">
          <span className={label}>{labels.day}</span>
          <select
            value={day}
            onChange={(e) => {
              setDay(e.target.value);
              setSavedHere(false);
            }}
            className={`mt-1 ${select}`}
          >
            <option value="">–</option>
            {Array.from({ length: month ? daysInMonth(m) : 31 }, (_, i) => (
              <option key={i + 1} value={i + 1}>
                {i + 1}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={label}>{labels.month}</span>
          <select value={month} onChange={(e) => pickMonth(e.target.value)} className={`mt-1 ${select}`}>
            <option value="">–</option>
            {months.map((name, i) => (
              <option key={name} value={i + 1}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div aria-live="polite">
        {sign && (
          <div
            className={`mt-4 flex flex-wrap items-center gap-4 rounded-2xl border p-4 ${
              dark ? "border-[#e8b96a]/40 bg-[#e8b96a]/[0.07]" : "border-navy/15 bg-mist"
            }`}
          >
            <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${dark ? "bg-[#e8b96a]/15 text-[#e8b96a]" : "bg-blush text-navy"}`}>
              <ZodiacGlyph sign={sign} className="h-7 w-7" />
            </span>
            <span className="min-w-0 flex-1">
              <span className={`block text-lg font-semibold ${dark ? "text-[#f6e7c8]" : "text-navy"}`}>
                {labels.result.replace("{sign}", names[sign])}
              </span>
              <span className={`block text-sm ${dark ? "text-white/60" : "text-ink/65"}`}>
                {sign === currentSign ? labels.thisIsYours : ranges[sign]}
              </span>
            </span>
            {sign === currentSign && savedHere ? (
              <span className={`text-sm font-semibold ${dark ? "text-[#8ef0d2]" : "text-navy"}`}>✓ {labels.saved}</span>
            ) : (
              <button
                type="button"
                onClick={open}
                className={`inline-flex min-h-11 items-center rounded-full px-5 text-sm font-semibold ${
                  dark ? "bg-[#e8b96a] text-[#0b1530] hover:bg-[#f0c987]" : "bg-navy text-white hover:bg-navy/90"
                }`}
              >
                {sign === currentSign ? labels.save : labels.read}
              </button>
            )}
            <p className={`basis-full text-xs ${dark ? "text-white/45" : "text-ink/55"}`}>{labels.remember}</p>
          </div>
        )}

        {sign && neighbour && (
          <p className={`mt-3 text-sm ${dark ? "text-white/70" : "text-ink/75"}`}>
            {labels.cusp.replace("{a}", names[sign]).replace("{b}", names[neighbour])}{" "}
            <Link href="/birth-chart" className={`font-semibold underline underline-offset-4 ${dark ? "text-[#f6e7c8]" : "text-navy"}`}>
              {labels.cuspCta}
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
