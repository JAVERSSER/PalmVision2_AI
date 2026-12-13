"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ChartWheel } from "@/components/art/ChartWheel";
import { ZodiacGlyph } from "@/components/art/ZodiacGlyph";
import { PLANET_ABBR, type PublicChart } from "@/lib/chart-types";
import { formatDegree, signFromLongitude, SIGNS, type Sign } from "@/lib/zodiac";
import { ANIMAL_EMOJI, khmerBirth } from "@/lib/khmer-calendar";
import { callApi, errorKey } from "@/lib/api-client";
import { useSessionState } from "@/lib/use-session-state";

const ANIMAL_KEYS = ["rat", "ox", "tiger", "rabbit", "dragon", "snake", "horse", "goat", "monkey", "rooster", "dog", "pig"] as const;
const DEFAULT_PLACE_ID = "kh:phnom-penh";
/** One icon per house topic, House 1 to 12. */
const HOUSE_ICONS = ["👤", "💰", "📚", "🏠", "❤️", "🩺", "🤝", "🔑", "✈️", "💼", "👥", "🔮"] as const;
const PLANET_GLYPH: Record<string, string> = {
  sun: "☉", moon: "☽", mercury: "☿", venus: "♀", mars: "♂",
  jupiter: "♃", saturn: "♄", uranus: "♅", neptune: "♆", pluto: "♇",
};

// Night-sky palette.
const panel = "rounded-3xl border border-white/10 bg-[#0f1c3d]/80 p-5 sm:p-6";
const panelTitle = "mb-4 text-2xl text-white";
const subPanel = "rounded-2xl border border-white/10 bg-white/[0.04] p-4";
const card = "min-h-[130px] rounded-2xl border border-white/10 bg-[linear-gradient(145deg,#16295a,#0f1c3d)] p-4 transition-colors hover:border-[#e8b96a]/40";
const label = "mt-3 mb-1.5 block text-[13px] text-white/65";
const input =
  "block min-h-11 w-full rounded-[10px] border border-white/10 bg-[#0b1530] px-3 py-2.5 text-white [color-scheme:dark] focus:border-[#e8b96a] focus:outline-none";

interface Result {
  chart: PublicChart;
  date: string;
  time?: string;
}

/**
 * Birth Chart & Khmer Zodiac: birth date on the left, Western chart + Khmer calendar on the right.
 * Date required, birth time optional (place: Phnom Penh). Without a time: Sun, Moon, solar houses
 * and the Khmer animal year. With a time: also the Rising sign and Placidus houses.
 */
export function KhmerChart() {
  const t = useTranslations("chartForm");
  const bt = useTranslations("birth");
  const z = useTranslations("zodiac");
  const p = useTranslations("planets");
  const common = useTranslations("common");
  const errors = useTranslations("errors");

  // Kept in sessionStorage so switching language doesn't reset the page.
  const [date, setDate] = useSessionState("pv-kz-date", "");
  const [time, setTime] = useSessionState("pv-kz-time", "");
  const [result, setResult, hydrated] = useSessionState<Result | null>("pv-kz-result", null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ready = !!date;
  // The date was changed after the last calculation: the result on screen is out of date.
  const stale = !!result && (result.date !== date || (result.time ?? "") !== time);
  const today = new Date().toISOString().slice(0, 10);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    const res = await callApi<{ chart: PublicChart }>("/api/birth-chart/basic", {
      birth: { birthDate: date, birthTime: time || null, timeUnknown: !time, placeId: DEFAULT_PLACE_ID, placeLabel: null },
    });
    setBusy(false);
    if (res.ok) setResult({ chart: res.chart, date, time });
    else setError(errors(errorKey(res.error)));
  }

  const chart = result?.chart ?? null;
  // With a birth time the server returns Placidus cusps; without one, solar houses:
  // the Sun's sign is House 1, then the signs in order.
  const exactHouses = !!chart?.houseCusps;
  const sunIndex = chart ? SIGNS.indexOf(chart.sun) : 0;
  const houseSigns: Sign[] | null = chart
    ? chart.houseCusps
      ? chart.houseCusps.map((lon) => signFromLongitude(lon))
      : Array.from({ length: 12 }, (_, i) => SIGNS[(sunIndex + i) % 12])
    : null;
  const houseOf = (pl: PublicChart["planets"][number]) =>
    pl.house ?? ((SIGNS.indexOf(pl.sign) - sunIndex + 12) % 12) + 1;
  // Planets per house (index 0 = House 1).
  const planetsByHouse: string[][] = Array.from({ length: 12 }, () => []);
  for (const pl of chart?.planets ?? []) planetsByHouse[houseOf(pl) - 1].push(pl.key);
  const khmer = useMemo(() => (result ? khmerBirth(result.date, null) : null), [result]);

  const cards = [
    { icon: "☀️", label: t("sunSign"), sign: chart?.sun ?? null, desc: chart ? t(`traits.${chart.sun}`) : t("sun") },
    {
      icon: "🌙",
      label: t("moonSign"),
      sign: chart?.moon ?? null,
      desc: chart
        ? [t(`traits.${chart.moon}`), chart.moonUncertain ? t("moonUncertain") : null].filter(Boolean).join(" · ")
        : t("moon"),
    },
    {
      icon: "↗️",
      label: t("risingSign"),
      sign: chart?.rising ?? null,
      desc: chart?.rising ? t(`traits.${chart.rising}`) : chart ? t("risingUnknown") : t("rising"),
    },
  ];

  return (
    <div className="min-h-[calc(100dvh-4rem)] bg-[#0b1530] bg-[radial-gradient(ellipse_at_top,#16275a_0%,#0b1530_55%,#070e22_100%)] pb-16 text-white">
      <div className="container-page max-w-7xl pt-10">
        <header className="mb-6">
          <h1 className="text-4xl text-white sm:text-5xl">{t("heroTitle")}</h1>
          <p className="mt-2 text-white/65">{t("heroSub")}</p>
        </header>

        {/* Fades in once saved entries are restored, so nothing jumps after navigation. */}
        <div
          className={`grid gap-6 transition-opacity duration-300 ease-out motion-reduce:transition-none lg:grid-cols-[minmax(0,0.85fr)_minmax(0,2.4fr)] ${
            hydrated ? "opacity-100" : "opacity-0"
          }`}
        >
          {/* Left: birth information */}
          <aside className="space-y-6">
            <form onSubmit={onSubmit} className={panel} noValidate>
              <h2 className={panelTitle}>✦ {t("birthInfo")}</h2>

              <label htmlFor="kz-date" className={label}>
                {bt("date")}
              </label>
              <input
                id="kz-date"
                type="date"
                min="1900-01-01"
                max={today}
                className={input}
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />

              <label htmlFor="kz-time" className={label}>
                {bt("time")}
              </label>
              <input id="kz-time" type="time" className={input} value={time} onChange={(e) => setTime(e.target.value)} />
              <p className="mt-1.5 text-[11px] leading-relaxed text-white/55">{t("timeOptional")}</p>

              {error && (
                <p role="alert" className="mt-3 text-sm text-[#ffb8b8]">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={!ready || busy}
                className="mt-5 min-h-12 w-full cursor-pointer rounded-[10px] bg-[linear-gradient(110deg,#f6e7c8,#e8b96a)] px-4 py-3 text-[15px] font-extrabold text-[#0b1530] transition-opacity disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy ? common("loading") : `${t("submit")} ✦`}
              </button>
              <p className="mt-3 text-[11px] leading-relaxed text-white/65">{t("dateOnlyHint")}</p>
            </form>

            {chart && (
              <div className={panel}>
                <div className="mx-auto max-w-[320px] rounded-full bg-[#0b1530] p-2 ring-1 ring-white/10">
                  <ChartWheel
                    tone="dark"
                    className="h-auto w-full"
                    title={t("resultTitle")}
                    ascendant={chart.ascendant}
                    houseCusps={chart.houseCusps}
                    planets={chart.planets.map((pl) => ({ key: pl.key, lon: pl.lon, label: PLANET_ABBR[pl.key] ?? pl.key }))}
                  />
                </div>
              </div>
            )}
          </aside>

          {/* Right: the reading */}
          <section className={panel} aria-live="polite">
            <h2 className={panelTitle}>✧ {t("yourReading")}</h2>
            {stale && (
              <p role="status" className="mb-3 rounded-xl border border-[#e8b96a]/40 bg-[#e8b96a]/10 px-3 py-2 text-sm text-[#f6e7c8]">
                {t("stale")}
              </p>
            )}

            <ul className="grid gap-3 sm:grid-cols-3">
              {cards.map((c) => (
                <li key={c.label} className={card}>
                  <div className="flex items-start justify-between">
                    <span className="text-2xl" aria-hidden>
                      {c.icon}
                    </span>
                    {c.sign && <ZodiacGlyph sign={c.sign} className="h-7 w-7 text-[#e8b96a]/70" />}
                  </div>
                  <p className="mt-1.5 text-[11px] tracking-[1px] text-white/65 uppercase">{c.label}</p>
                  <p className="my-1.5 font-serif text-2xl text-[#e8b96a]">{c.sign ? z(c.sign) : "—"}</p>
                  <p className="text-xs leading-relaxed text-white/65">{c.desc}</p>
                </li>
              ))}
            </ul>

            <div className="mt-3 grid gap-3">
              {/* Khmer calendar */}
              <div className={subPanel}>
                <h3 className="mb-2.5 text-base font-semibold text-[#e8b96a]">🇰🇭 {t("khmerTitle")}</h3>
                {!result ? (
                  <p className="text-[15px] text-white/65">—</p>
                ) : khmer ? (
                  <>
                    <p className="text-[17px] leading-[1.8]">{khmer.lunarDate}</p>
                    <p className="mt-2 text-2xl text-[#e8b96a]">
                      {ANIMAL_EMOJI[khmer.animalIndex]}{" "}
                      {t("animalYear", { animal: t(`animals.${ANIMAL_KEYS[khmer.animalIndex]}`) })} · {khmer.sakName} ·
                      ព.ស. {khmer.beYear}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-white/65">
                      {t("bornOn")}: ថ្ងៃ{khmer.weekdayName} · ថ្ងៃទី {khmer.day}
                      {khmer.moonPhaseName} ខែ{khmer.monthName}
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-[#ffb8b8]">{t("khmerUnavailable")}</p>
                )}
                <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
                  {ANIMAL_KEYS.map((key, i) => {
                    const active = khmer?.animalIndex === i;
                    return (
                      <li
                        key={key}
                        aria-current={active ? "true" : undefined}
                        className={`rounded-[9px] px-1 py-2 text-center text-xs ${
                          active ? "bg-[#e8b96a]/15 outline outline-1 outline-[#e8b96a]" : "bg-white/[0.06]"
                        }`}
                      >
                        <span className="block text-[19px]" aria-hidden>
                          {ANIMAL_EMOJI[i]}
                        </span>
                        {t(`animals.${key}`)}
                      </li>
                    );
                  })}
                </ul>
              </div>

              {/* 12 houses: plain cards, each with its icon, sign, topic and planets */}
              <div className={subPanel}>
                <h3 className="mb-2.5 text-base font-semibold text-[#e8b96a]">{t("housesTitle")}</h3>
                {chart && (
                  <p className="mb-2.5 text-xs leading-relaxed text-white/65">{t(exactHouses ? "housesExact" : "housesSolar")}</p>
                )}
                <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                  {HOUSE_ICONS.map((icon, i) => {
                    const sign = houseSigns?.[i] ?? null;
                    const inHouse = planetsByHouse[i];
                    return (
                      <li key={i} className="rounded-xl border border-white/10 bg-white/[0.06] p-3">
                        <div className="flex items-center gap-2">
                          <span className="text-xl" aria-hidden>
                            {icon}
                          </span>
                          <span className="text-sm font-semibold text-white">{t("house", { n: i + 1 })}</span>
                        </div>
                        <p className="mt-1.5 flex items-center gap-1 text-sm text-[#e8b96a]">
                          {sign ? (
                            <>
                              <ZodiacGlyph sign={sign} className="h-3.5 w-3.5" />
                              {z(sign)}
                            </>
                          ) : (
                            "—"
                          )}
                        </p>
                        <p className="mt-1 text-xs text-white/65">{t(`houseTopics.h${i + 1}`)}</p>
                        {inHouse.length > 0 && (
                          <p className="mt-1.5 text-xs text-white/80">
                            {inHouse.map((key) => `${PLANET_GLYPH[key]} ${p(key)}`).join(" · ")}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>

            {chart && (
              <div className={`${subPanel} mt-3 overflow-x-auto`}>
                <h3 className="mb-2 text-base font-semibold text-[#e8b96a]">{t("positions")}</h3>
                <table className="w-full text-left text-sm">
                  <tbody>
                    {chart.planets.map((pl) => (
                      <tr key={pl.key} className="border-t border-white/10">
                        <th scope="row" className="py-2 pr-3 font-semibold">
                          <span className="mr-2 inline-block w-7 text-white/45">{PLANET_ABBR[pl.key]}</span>
                          {p(pl.key)}
                        </th>
                        <td className="py-2 pr-3 text-[#e8b96a]">
                          {z(pl.sign)} {formatDegree(pl.lon)}
                          {pl.retrograde && <span className="ml-2 text-xs text-white/65">({t("retro")})</span>}
                        </td>
                        <td className="py-2 text-white/65">{t("house", { n: houseOf(pl) })}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <p className="mt-3.5 text-[11px] leading-relaxed text-white/55">{t("disclaimer")}</p>
          </section>
        </div>

        <p className="mt-6 text-center text-[11px] text-white/40">
          {t("brand")} · Khmer calendar: MomentKH (MIT)
        </p>
      </div>
    </div>
  );
}
