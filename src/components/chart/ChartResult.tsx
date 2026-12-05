"use client";

import { useLocale, useTranslations } from "next-intl";
import { ChartWheel } from "@/components/art/ChartWheel";
import { ZodiacGlyph } from "@/components/art/ZodiacGlyph";
import { PLANET_ABBR, type PublicChart } from "@/lib/chart-types";
import { formatDegree } from "@/lib/zodiac";
import { ShareCardButton } from "@/components/share/ShareCardButton";

/** Chart wheel + Sun/Moon/Rising cards + a table of planet positions. */
export function ChartResult({ chart }: { chart: PublicChart }) {
  const t = useTranslations("chartForm");
  const z = useTranslations("zodiac");
  const p = useTranslations("planets");
  const share = useTranslations("share");
  const locale = useLocale();

  const bigThree = [
    { label: t("sun"), sign: chart.sun, note: null, color: "#ff6f91" },
    { label: t("moon"), sign: chart.moon, note: chart.moonUncertain ? t("moonUncertain") : null, color: "#cfe0ff" },
    { label: t("rising"), sign: chart.rising, note: chart.rising ? null : t("risingUnknown"), color: "#ffe1e9" },
  ];

  return (
    <div className="space-y-8">
      <h3 className="text-center text-3xl text-navy">{t("resultTitle")}</h3>
      <ul className="grid gap-4 sm:grid-cols-3">
        {bigThree.map((b) => (
          <li key={b.label} className="card text-center">
            <p className="eyebrow">{b.label}</p>
            {b.sign ? (
              <>
                <ZodiacGlyph sign={b.sign} className="mx-auto mt-3 h-12 w-12 text-navy" />
                <p className="mt-2 font-display text-3xl text-navy">{z(b.sign)}</p>
              </>
            ) : (
              <p className="mt-4 text-ink/70">{b.note}</p>
            )}
            {b.sign && b.note && <p className="mt-2 text-sm text-ink/70">{b.note}</p>}
          </li>
        ))}
      </ul>

      <div className="mx-auto max-w-md rounded-full bg-white p-3">
        <ChartWheel
          className="h-auto w-full"
          title={t("resultTitle")}
          ascendant={chart.ascendant}
          houseCusps={chart.houseCusps}
          planets={chart.planets.map((pl) => ({ key: pl.key, lon: pl.lon, label: PLANET_ABBR[pl.key] ?? pl.key }))}
        />
      </div>

      <div className="card overflow-x-auto">
        <h4 className="font-display text-2xl text-navy">{t("positions")}</h4>
        <table className="mt-3 w-full text-left text-[15px]">
          <tbody>
            {chart.planets.map((pl) => (
              <tr key={pl.key} className="border-t border-sky">
                <th scope="row" className="py-2 pr-3 font-semibold">
                  <span className="mr-2 inline-block w-7 text-ink/50">{PLANET_ABBR[pl.key]}</span>
                  {p(pl.key)}
                </th>
                <td className="py-2 pr-3">
                  {z(pl.sign)} {formatDegree(pl.lon)}
                  {pl.retrograde && <span className="ml-2 text-sm text-ink/60">({t("retro")})</span>}
                </td>
                <td className="py-2 text-ink/70">{pl.house ? t("house", { n: pl.house }) : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex justify-center">
        <ShareCardButton
          fileName="palmvision-birth-chart.png"
          card={{
            locale,
            title: share("chartTitle"),
            art: { kind: "sign", sign: chart.sun },
            body: {
              kind: "rows",
              rows: bigThree.map((b) => ({
                label: b.label,
                text: [b.sign ? z(b.sign) : null, b.note].filter(Boolean).join(" · "),
                color: b.color,
                sign: b.sign ?? undefined,
              })),
            },
          }}
        />
      </div>
    </div>
  );
}
