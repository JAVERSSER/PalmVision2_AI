import { getFormatter, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { SIGNS, SIGN_INFO } from "@/lib/zodiac";
import { ZodiacGlyph } from "@/components/art/ZodiacGlyph";
import { SectionHeading } from "./SectionHeading";
import { MySignShortcut } from "./MySignShortcut";
import { FindSign } from "@/components/horoscope/FindSign";
import { findSignProps } from "@/components/horoscope/find-sign-props";

/** Formats [month, day] as a short localized date, e.g. "Mar 21". */
export async function signDateRange(sign: (typeof SIGNS)[number]) {
  const format = await getFormatter();
  const fmt = ([m, d]: [number, number]) =>
    format.dateTime(new Date(Date.UTC(2001, m - 1, d)), { month: "short", day: "numeric", timeZone: "UTC" });
  return { start: fmt(SIGN_INFO[sign].start), end: fmt(SIGN_INFO[sign].end) };
}

export async function ZodiacGrid() {
  const t = await getTranslations("zodiacSection");
  const z = await getTranslations("zodiac");
  const h = await getTranslations("horoscope");
  const ranges = await Promise.all(SIGNS.map(signDateRange));
  const sp = await getTranslations("signPage");
  const find = await findSignProps();
  const names = Object.fromEntries(SIGNS.map((s) => [s, z(s)])) as Record<(typeof SIGNS)[number], string>;

  return (
    <section id="zodiac" aria-labelledby="zodiac-title" className="scroll-mt-20 bg-white py-20">
      <div className="container-page">
        <SectionHeading id="zodiac-title" title={t("title")} subtitle={t("subtitle")} />
        <MySignShortcut
          names={names}
          labels={{ title: sp.raw("mySignHome.title") as string, read: sp("mySignHome.read"), change: sp("mySignHome.change") }}
        />
        <div className="mx-auto mt-8 max-w-2xl rounded-3xl border border-sky bg-white p-5 sm:p-6">
          <FindSign names={find.names} ranges={find.ranges} months={find.months} labels={find.labels} />
        </div>
        <ul id="zodiac-grid" className="mt-12 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {SIGNS.map((sign, i) => (
            <li key={sign}>
              <Link
                href={`/horoscope/${sign}`}
                className="group flex h-full min-h-11 items-center gap-4 rounded-3xl border border-sky bg-white p-4 transition-colors hover:border-navy hover:bg-mist"
              >
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-blush text-navy">
                  <ZodiacGlyph sign={sign} className="h-8 w-8" />
                </span>
                <span>
                  <span className="block font-display text-2xl text-navy">{z(sign)}</span>
                  <span className="block text-sm text-ink/70">{h("dates", ranges[i])}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
