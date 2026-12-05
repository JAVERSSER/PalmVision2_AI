import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { todaysHoroscope } from "@/lib/horoscopes";
import { alternates, localePath, siteUrl } from "@/lib/seo";
import { isSign, SIGN_INFO, SIGNS } from "@/lib/zodiac";
import { ZodiacGlyph } from "@/components/art/ZodiacGlyph";
import { signDateRange } from "@/components/home/ZodiacGrid";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

// Re-rendered at most once an hour; the horoscope text itself is cached per day (see lib/horoscopes).
export const revalidate = 3600;

// No pages at build time (no AI call during the build); each sign is rendered on first visit, then cached.
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string; sign: string }> }): Promise<Metadata> {
  const { locale, sign } = await params;
  if (!isSign(sign)) return {};
  const t = await getTranslations({ locale, namespace: "meta" });
  const z = await getTranslations({ locale, namespace: "zodiac" });
  const name = z(sign);
  return {
    title: t("horoscopeTitle", { sign: name }),
    description: t("horoscopeDescription", { sign: name }),
    alternates: alternates(locale, `/horoscope/${sign}`),
    openGraph: { title: t("horoscopeTitle", { sign: name }), description: t("horoscopeDescription", { sign: name }), type: "article" },
  };
}

export default async function HoroscopePage({ params }: { params: Promise<{ locale: string; sign: string }> }) {
  const { locale, sign } = await params;
  if (!isSign(sign)) notFound();
  setRequestLocale(locale);

  const t = await getTranslations("horoscope");
  const z = await getTranslations("zodiac");
  const el = await getTranslations("elements");
  const meta = await getTranslations("meta");
  const format = await getFormatter();
  const range = await signDateRange(sign);
  const row = await todaysHoroscope(sign, (locale === "km" ? "km" : "en") as Locale);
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

  return (
    <>
      <section className="bg-navy py-14 text-white">
        <div className="container-page flex flex-col items-center gap-6 text-center sm:flex-row sm:text-left">
          <span className="flex h-28 w-28 shrink-0 items-center justify-center rounded-full border border-white/30 text-sky">
            <ZodiacGlyph sign={sign} className="h-16 w-16" />
          </span>
          <div>
            <h1 className="text-5xl sm:text-6xl">{meta("horoscopeTitle", { sign: name })}</h1>
            <p className="mt-3 text-white/80">
              {t("dates", range)} · {t("element", { element: el(SIGN_INFO[sign].element) })}
            </p>
          </div>
        </div>
      </section>

      <section className="bg-mist py-12">
        <div className="container-page max-w-3xl">
          {content && row ? (
            <article className="card space-y-6 p-6 sm:p-8">
              <p className="eyebrow">{format.dateTime(new Date(`${row.date}T00:00:00Z`), { dateStyle: "full", timeZone: "UTC" })}</p>
              <div>
                <h2 className="text-3xl text-navy">{t("general")}</h2>
                <p className="mt-2 text-lg leading-relaxed">{content.general}</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl bg-blush p-5">
                  <h3 className="text-2xl text-navy">{t("love")}</h3>
                  <p className="mt-1">{content.love}</p>
                </div>
                <div className="rounded-2xl bg-mist p-5">
                  <h3 className="text-2xl text-navy">{t("work")}</h3>
                  <p className="mt-1">{content.work}</p>
                </div>
              </div>
              <dl className="flex flex-wrap gap-x-10 gap-y-2">
                <div>
                  <dt className="text-sm text-ink/70">{t("mood")}</dt>
                  <dd className="text-lg font-semibold">{content.mood}</dd>
                </div>
                <div>
                  <dt className="text-sm text-ink/70">{t("lucky")}</dt>
                  <dd className="text-lg font-semibold">{content.luckyNumber}</dd>
                </div>
              </dl>
            </article>
          ) : (
            <p className="card text-center text-lg">{t("notReady")}</p>
          )}

          <div className="mt-8 rounded-3xl bg-navy p-6 text-center text-white">
            <p className="text-lg">{t("subscribe")}</p>
            <Link href="/palm" className="btn-primary mt-4">
              {t("subscribeCta")}
            </Link>
          </div>

          <nav aria-labelledby="other-signs" className="mt-12">
            <h2 id="other-signs" className="text-3xl text-navy">
              {t("otherSigns")}
            </h2>
            <ul className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
              {SIGNS.filter((s) => s !== sign).map((s) => (
                <li key={s}>
                  <Link href={`/horoscope/${s}`} className="flex min-h-11 flex-col items-center gap-1 rounded-2xl bg-white p-3 text-navy hover:bg-sky">
                    <ZodiacGlyph sign={s} className="h-7 w-7" />
                    <span className="text-sm font-semibold">{z(s)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </section>
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />}
    </>
  );
}
