import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { horoscopeFor } from "@/lib/horoscopes";
import { HOROSCOPE_RANGE, horoscopeWindow, pickDay, shiftDay } from "@/lib/dates";
import { skyForDay } from "@/lib/sky";
import { HoroscopeDatePicker } from "@/components/horoscope/HoroscopeDatePicker";
import { HoroscopeRatings } from "@/components/horoscope/HoroscopeRatings";
import { SkyCard, type SkyCardData } from "@/components/horoscope/SkyCard";
import { DoAvoid } from "@/components/horoscope/DoAvoid";
import { ShareButtons } from "@/components/horoscope/ShareButtons";
import { MySignButton } from "@/components/horoscope/MySignButton";
import { DeeperReadingCta } from "@/components/horoscope/DeeperReadingCta";
import { FindSign } from "@/components/horoscope/FindSign";
import { findSignProps } from "@/components/horoscope/find-sign-props";
import { alternates, localePath, siteUrl } from "@/lib/seo";
import { isSign, SIGN_INFO, SIGNS, signProfile, TRAIT_KEYS, type Sign } from "@/lib/zodiac";
import { ZodiacGlyph } from "@/components/art/ZodiacGlyph";
import { Constellations, SignWheel } from "@/components/art/SignWheel";
import { SignTabs } from "@/components/home/SignTabs";
import { signDateRange } from "@/components/home/ZodiacGrid";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

// Rendered per request (it reads ?date); the horoscope text itself is cached per day (see lib/horoscopes).

// No pages at build time (no AI call during the build); each sign is rendered on first visit, then cached.
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; sign: string }>;
  searchParams: Promise<{ date?: string | string[] }>;
}): Promise<Metadata> {
  const { locale, sign } = await params;
  if (!isSign(sign)) return {};
  const { date } = await searchParams;
  const card = `${siteUrl()}/api/horoscope-card?sign=${sign}&date=${pickDay(typeof date === "string" ? date : undefined)}`;
  const t = await getTranslations({ locale, namespace: "meta" });
  const z = await getTranslations({ locale, namespace: "zodiac" });
  const name = z(sign);
  return {
    title: t("horoscopeTitle", { sign: name }),
    description: t("horoscopeDescription", { sign: name }),
    alternates: alternates(locale, `/horoscope/${sign}`),
    openGraph: {
      title: t("horoscopeTitle", { sign: name }),
      description: t("horoscopeDescription", { sign: name }),
      type: "article",
      images: [{ url: card, width: 1200, height: 630, alt: t("horoscopeTitle", { sign: name }) }],
    },
    twitter: { card: "summary_large_image", images: [card] },
  };
}

export default async function HoroscopePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; sign: string }>;
  searchParams: Promise<{ date?: string | string[] }>;
}) {
  const { locale, sign } = await params;
  const query = await searchParams;
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
  if (!isSign(sign)) notFound();
  setRequestLocale(locale);

  const t = await getTranslations("horoscope");
  const z = await getTranslations("zodiac");
  const el = await getTranslations("elements");
  const meta = await getTranslations("meta");
  const format = await getFormatter();
  const range = await signDateRange(sign);
  const win = horoscopeWindow();
  const day = pickDay(one(query.date));
  const row = await horoscopeFor(sign, (locale === "km" ? "km" : "en") as Locale, day);
  const content = row?.content;
  const name = z(sign);

  const jsonLd = row && content && {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: meta("horoscopeTitle", { sign: name }),
    datePublished: row.date,
    inLanguage: locale,
    articleBody: content.general,
    author: { "@type": "Organization", name: "PalmVision AI" },
    mainEntityOfPage: `${siteUrl()}${localePath(locale, `/horoscope/${sign}`)}`,
  };

  const sp = await getTranslations("signPage");
  const find = await findSignProps();
  const planets = await getTranslations("planets");
  const profile = signProfile(sign);
  const info = SIGN_INFO[sign];
  const names = Object.fromEntries(SIGNS.map((s) => [s, z(s)])) as Record<Sign, string>;
  const utcDay = (d: string) => new Date(`${d}T00:00:00Z`);

  // ── date bar ──
  const base = `/horoscope/${sign}`;
  const href = (d: string) => (d === win.current ? base : `${base}?date=${d}`);
  const isToday = day === win.current;
  const dayLabel = format.dateTime(utcDay(day), { dateStyle: "full", timeZone: "UTC" });
  const barHeading = isToday ? sp("todayBar", { date: dayLabel }) : sp(day < win.current ? "pastBar" : "futureBar", { date: dayLabel });
  // Every readable day, a week back to a week ahead, for the date strip.
  const stripDays = Array.from({ length: HOROSCOPE_RANGE.back + HOROSCOPE_RANGE.ahead + 1 }, (_, i) => {
    const d = shiftDay(win.min, i);
    const at = utcDay(d);
    return {
      value: d,
      href: href(d),
      weekday: format.dateTime(at, { weekday: "short", timeZone: "UTC" }),
      day: format.dateTime(at, { day: "numeric", timeZone: "UTC" }),
      month: format.dateTime(at, { month: "short", timeZone: "UTC" }),
      isToday: d === win.current,
    };
  });

  // ── ratings ──
  const ratingColors = { love: "#ff6f91", career: "#4aa3ff", health: "#2dd4a8", money: "#f0b44c" };
  const ratings = content?.ratings
    ? (Object.keys(ratingColors) as (keyof typeof ratingColors)[]).map((k) => ({
        key: k,
        label: sp(`ratings.${k}`),
        value: content.ratings[k],
        color: ratingColors[k],
      }))
    : null;

  // ── sky ──
  const daySky = skyForDay(day);
  const sky: SkyCardData = {
    title: sp(isToday ? "sky.day" : "sky.dayOther"),
    subtitle: sp("sky.subtitle"),
    moon: {
      elongation: daySky.elongation,
      headline: sp("sky.moonIn", { sign: z(daySky.moonSign) }),
      phase: sp(`sky.phases.${daySky.phase}`),
      lit: sp("sky.lit", { n: daySky.illumination }),
      ingress: daySky.moonIngress ? sp("sky.ingress", { sign: z(daySky.moonIngress.sign), time: daySky.moonIngress.time }) : null,
    },
    retroTitle: sp("sky.retro"),
    retrogrades: daySky.retrogrades.map((p) => planets(p)),
    noRetro: sp("sky.noRetro"),
  };
  const weekday = format.dateTime(new Date(Date.UTC(2023, 0, 1 + profile.luckyDay)), { weekday: "long", timeZone: "UTC" });
  const keywords = sp.raw(`kw.${sign}`) as string[];
  const elementColor = { fire: "#ff7a59", earth: "#8bc34a", air: "#7cc6ff", water: "#4f8dff" }[info.element];
  const traitColors = { leadership: "#4aa3ff", intellect: "#2dd4a8", wealth: "#f0b44c", love: "#ff6f91" };

  const details = [
    { label: sp("name"), value: name },
    { label: sp("dates"), value: t("dates", range) },
    { label: sp("element"), value: el(info.element), dot: elementColor },
    { label: sp("ruler"), value: planets(profile.ruler) },
    { label: sp("modality"), value: sp(`modalities.${profile.modality}`) },
    { label: sp("polarity"), value: sp(`polarities.${profile.polarity}`) },
  ];

  return (
    <>
      <div className="bg-[#0b1530] bg-[radial-gradient(ellipse_at_top,#16275a_0%,#0b1530_55%,#070e22_100%)] pb-16 text-white">
        <div className="container-page max-w-7xl pt-10">
          <h1 className="text-4xl text-white sm:text-5xl">{sp("title", { sign: name })}</h1>
          <p className="mt-2 text-white/65">{sp("subtitle", { sign: name })}</p>

          <details className="group mt-4 rounded-2xl border border-white/10 bg-white/[0.03] open:bg-white/[0.05]">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 text-sm font-semibold text-[#f6e7c8] [&::-webkit-details-marker]:hidden">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <circle cx="11" cy="11" r="6.5" />
                <path d="M16 16l4.5 4.5" strokeLinecap="round" />
              </svg>
              {find.notYours}
              <svg viewBox="0 0 24 24" className="ml-auto h-4 w-4 text-white/55 transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </summary>
            <div className="px-4 pb-4">
              <FindSign
                tone="dark"
                currentSign={sign}
                names={find.names}
                ranges={find.ranges}
                months={find.months}
                labels={{ ...find.labels, title: "" }}
              />
            </div>
          </details>

          <HoroscopeDatePicker
            heading={barHeading}
            days={stripDays}
            selected={day}
            labels={{ pick: sp("datePicker.pick"), today: sp("datePicker.today") }}
          />

          {ratings && <HoroscopeRatings title={sp("ratings.title")} items={ratings} outOf={(n) => sp("ratings.outOf", { n })} />}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <MySignButton sign={sign} labels={{ set: sp("mySign.set"), saved: sp("mySign.saved"), remove: sp("mySign.remove") }} />
            <ShareButtons
              url={`${siteUrl()}${localePath(locale, base)}?date=${day}`}
              title={meta("horoscopeTitle", { sign: name })}
              text={sp("share.text", { sign: name, date: dayLabel })}
              imageUrl={`/api/horoscope-card?sign=${sign}&date=${day}`}
              fileName={`${sign}-horoscope-${day}.png`}
              labels={{
                share: sp("share.share"),
                facebook: sp("share.facebook"),
                telegram: sp("share.telegram"),
                copy: sp("share.copy"),
                copied: sp("share.copied"),
                download: sp("share.download"),
              }}
            />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,2.4fr)]">
            {/* left: sign profile */}
            <aside className="rounded-3xl border border-white/10 bg-[#0f1c3d]/80 p-6">
              <h2 className="text-2xl text-white">{sp("details")}</h2>
              <dl className="mt-4 space-y-3">
                {details.map((d) => (
                  <div key={d.label}>
                    <dt className="text-xs text-white/55">{d.label}</dt>
                    <dd className="flex items-center gap-2 text-[15px] font-medium text-white">
                      {d.dot && <span className="h-2.5 w-2.5 rounded-full" style={{ background: d.dot }} />}
                      {d.value}
                    </dd>
                  </div>
                ))}
              </dl>

              <div className="mt-6 border-t border-white/10 pt-5">
                <h3 className="text-lg font-semibold text-white">{sp("keywords")}</h3>
                <ul className="mt-3 space-y-2">
                  {keywords.map((k) => (
                    <li key={k} className="flex items-center gap-2.5 text-sm text-white/85">
                      <span className="h-1.5 w-1.5 rotate-45 bg-[#e8b96a]" />
                      {k}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-6 border-t border-white/10 pt-5">
                <h3 className="text-lg font-semibold text-white">{sp("bestMatch")}</h3>
                <ul className="mt-3 space-y-2">
                  {profile.matches.map((m) => (
                    <li key={m}>
                      <Link href={`/horoscope/${m}`} className="flex min-h-9 items-center justify-between rounded-lg px-1 text-sm text-white/85 hover:text-[#f6e7c8]">
                        <span className="flex items-center gap-2.5">
                          <ZodiacGlyph sign={m} className="h-4 w-4 text-[#e8b96a]" />
                          {z(m)}
                        </span>
                        <span className="text-white/45">{el(SIGN_INFO[m].element)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </aside>

            {/* centre + right */}
            <div className="grid overflow-hidden rounded-3xl border border-white/10 bg-[#0d1838]/80 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
              <div className="relative flex items-center justify-center p-4 sm:p-6">
                <Constellations className="pointer-events-none absolute inset-0 h-full w-full" />
                <SignWheel
                  sign={sign}
                  names={names}
                  hrefs={Object.fromEntries(SIGNS.map((s) => [s, `/horoscope/${s}`])) as Record<Sign, string>}
                  centerLabel={sp("center")}
                  title={sp("wheelLabel", { sign: name })}
                  className="relative h-auto w-full max-w-[460px]"
                />
              </div>
              <div className="border-t border-white/10 bg-[#0b1430]/70 p-5 sm:p-6 md:border-t-0 md:border-l">
                <SignTabs
                  tabs={{ overview: sp("tabs.overview"), love: sp("tabs.love"), work: sp("tabs.work"), lucky: sp("tabs.lucky") }}
                  title={sp("overviewTitle", { sign: name })}
                  subtitle={sp("overviewSub")}
                  traits={TRAIT_KEYS.map((k) => ({ label: sp(`traits.${k}`), value: profile.traits[k], color: traitColors[k] }))}
                  general={content?.general ?? t("notReady")}
                  love={content?.love ?? t("notReady")}
                  work={content?.work ?? t("notReady")}
                  lucky={[
                    ...(content
                      ? [
                          { label: t("lucky"), value: String(content.luckyNumber) },
                          { label: sp("luckyExtra.color"), value: content.luckyColor.name, swatch: content.luckyColor.hex },
                          { label: sp("luckyExtra.time"), value: content.luckyTime },
                          { label: sp("luckyExtra.compatible"), value: z(content.compatibleSign), href: `/horoscope/${content.compatibleSign}` },
                          { label: t("mood"), value: content.mood },
                        ]
                      : []),
                    { label: sp("luckyDay"), value: weekday },
                    { label: sp("ruler"), value: planets(profile.ruler) },
                    { label: sp("bestMatch"), value: profile.matches.map((m) => z(m)).join(" · ") },
                  ]}
                />
              </div>
            </div>
          </div>

          {content && (content.dos.length > 0 || content.donts.length > 0) && (
            <DoAvoid doTitle={sp("doAvoid.do")} avoidTitle={sp("doAvoid.avoid")} dos={content.dos} donts={content.donts} />
          )}

          <SkyCard data={sky} />

          <DeeperReadingCta
            title={sp("deeper.title", { sign: name })}
            subtitle={sp("deeper.subtitle")}
            items={[
              { href: "/birth-chart", icon: "chart", title: sp("deeper.chart.title"), body: sp("deeper.chart.body"), cta: sp("deeper.chart.cta") },
              { href: "/palm", icon: "palm", title: sp("deeper.palm.title"), body: sp("deeper.palm.body"), cta: sp("deeper.palm.cta") },
              {
                href: "/compatibility",
                icon: "heart",
                title: sp("deeper.compat.title"),
                body: content ? sp("deeper.compat.bodySign", { sign: z(content.compatibleSign) }) : sp("deeper.compat.body"),
                cta: sp("deeper.compat.cta"),
              },
            ]}
          />
        </div>
      </div>
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />}
    </>
  );
}
