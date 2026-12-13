import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ZodiacGlyph } from "@/components/art/ZodiacGlyph";
import { signDateRange } from "@/components/home/ZodiacGrid";
import { FindSign } from "@/components/horoscope/FindSign";
import { findSignProps } from "@/components/horoscope/find-sign-props";
import { lessonBook } from "@/lib/lessons";
import { alternates } from "@/lib/seo";
import { SIGN_INFO, SIGNS, signProfile, type Element, type Modality, type RulerKey } from "@/lib/zodiac";
import { Link } from "@/i18n/navigation";
import { DARK } from "@/components/compat/relations";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return {
    title: t("hubTitle"),
    description: t("hubDescription"),
    alternates: alternates(locale, "/horoscope"),
    openGraph: { title: t("hubTitle"), description: t("hubDescription") },
  };
}

const ELEMENTS: { key: Element; color: string }[] = [
  { key: "fire", color: "#ff7a59" },
  { key: "earth", color: "#8bc34a" },
  { key: "air", color: "#7cc6ff" },
  { key: "water", color: "#4f8dff" },
];
const MODALITIES: Modality[] = ["cardinal", "fixed", "mutable"];

function LessonBlock({ n, title, intro, children }: { n: number; title: string; intro?: string; children: React.ReactNode }) {
  return (
    <section className={`${DARK.panel} sm:p-8`}>
      <p className="text-[11px] tracking-[1px] text-[#e8b96a] uppercase">{String(n).padStart(2, "0")}</p>
      <h3 className="mt-1 text-2xl text-white sm:text-3xl">{title}</h3>
      {intro && <p className="mt-2 text-[15px] text-white/65">{intro}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

export default async function ZodiacLessonsHub({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("lessons");
  const z = await getTranslations("zodiac");
  const el = await getTranslations("elements");
  const planets = await getTranslations("planets");
  const sp = await getTranslations("signPage");
  const h = await getTranslations("horoscope");
  const find = await findSignProps();
  const { basics, signs } = lessonBook(locale);
  const ranges = await Promise.all(SIGNS.map(async (s) => h("dates", await signDateRange(s))));

  // Ruling planets, each with the signs it rules, in zodiac order.
  const rulers = [...new Set(SIGNS.map((s) => signProfile(s).ruler))] as RulerKey[];
  const ruled = (p: RulerKey) => SIGNS.filter((s) => signProfile(s).ruler === p);

  return (
    <div className={`pb-16 ${DARK.page}`}>
      <div className="container-page max-w-7xl pt-10">
        <header className="mb-6">
          <p className="text-[11px] tracking-[1px] text-[#e8b96a] uppercase">{t("breadcrumb")}</p>
          <h1 className="mt-1 text-4xl text-white sm:text-5xl">{t("hubTitle")}</h1>
          <p className="mt-2 max-w-2xl text-white/65">{t("hubSubtitle")}</p>
        </header>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <div className={DARK.panel}>
            <FindSign tone="dark" names={find.names} ranges={find.ranges} months={find.months} labels={find.labels} />
          </div>
          <div className={DARK.panel}>
            <h2 className="text-2xl text-white">{t("signsTitle")}</h2>
            <ul className="mt-4 grid grid-cols-4 gap-2">
              {SIGNS.map((s) => (
                <li key={s}>
                  <Link
                    href={`/horoscope/${s}`}
                    className="flex flex-col items-center gap-1 rounded-xl border border-transparent p-2 text-center text-xs text-white/75 transition-colors hover:border-white/10 hover:text-[#f6e7c8]"
                  >
                    <ZodiacGlyph sign={s} className="h-7 w-7 text-[#e8b96a]" />
                    {z(s)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* ── basics ── */}
        <div className="mt-12 max-w-2xl">
          <h2 className="text-3xl text-white sm:text-4xl">{t("basicsTitle")}</h2>
          <p className="mt-2 text-white/65">{t("basicsSubtitle")}</p>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          {[basics.intro, basics.sunSign].map((b, i) => (
            <LessonBlock key={b.title} n={i + 1} title={b.title}>
              <div className="space-y-3 text-[17px] leading-[1.8] text-white/80">
                {b.body.map((p) => (
                  <p key={p.slice(0, 24)}>{p}</p>
                ))}
              </div>
            </LessonBlock>
          ))}
        </div>

        <div className="mt-6">
          <LessonBlock n={3} title={t("elementsTitle")} intro={t("elementsIntro")}>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {ELEMENTS.map(({ key, color }) => (
                <div key={key} className="rounded-2xl border border-white/10 bg-[#0b1530] p-5" style={{ borderTopColor: color, borderTopWidth: 3 }}>
                  <h4 className="flex items-center gap-2 text-lg font-semibold" style={{ color }}>
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
                    {el(key)}
                  </h4>
                  <p className="mt-2 text-sm leading-relaxed text-white/70">{basics.elements[key]}</p>
                  <ul className="mt-3 flex flex-wrap gap-1.5">
                    {SIGNS.filter((s) => SIGN_INFO[s].element === key).map((s) => (
                      <li key={s}>
                        <Link
                          href={`/horoscope/${s}`}
                          className="flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1 text-sm text-white/85 hover:border-[#e8b96a]/60 hover:text-[#f6e7c8]"
                        >
                          <ZodiacGlyph sign={s} className="h-4 w-4 text-[#e8b96a]" />
                          {z(s)}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </LessonBlock>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <LessonBlock n={4} title={t("modalitiesTitle")} intro={t("modalitiesIntro")}>
            <ul className="space-y-3">
              {MODALITIES.map((m) => (
                <li key={m} className="rounded-2xl border border-white/10 bg-[#0b1530] p-4">
                  <h4 className="text-base font-semibold text-[#e8b96a]">{sp(`modalities.${m}`)}</h4>
                  <p className="mt-1 text-sm leading-relaxed text-white/70">{basics.modalities[m]}</p>
                </li>
              ))}
            </ul>
          </LessonBlock>

          <LessonBlock n={5} title={t("planetsTitle")} intro={t("planetsIntro")}>
            <ul className="divide-y divide-white/10">
              {rulers.map((p) => (
                <li key={p} className="py-3 first:pt-0 last:pb-0">
                  <p className="text-[15px] text-white/85">{basics.planets[p]}</p>
                  <p className="mt-1 text-xs text-white/55">
                    {planets(p)} · {t("rules", { signs: ruled(p).map((s) => z(s)).join(", ") })}
                  </p>
                </li>
              ))}
            </ul>
          </LessonBlock>
        </div>

        {/* ── sign lessons ── */}
        <div id="signs" className="mt-12 max-w-2xl scroll-mt-24">
          <h2 className="text-3xl text-white sm:text-4xl">{t("signsTitle")}</h2>
          <p className="mt-2 text-white/65">{t("signsSubtitle")}</p>
        </div>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SIGNS.map((s, i) => (
            <li key={s}>
              <Link href={`/horoscope/${s}`} className={`group flex h-full flex-col ${DARK.panel} transition-colors hover:border-[#e8b96a]/60`}>
                <span className="flex items-center gap-4">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#e8b96a]/15 text-[#e8b96a]">
                    <ZodiacGlyph sign={s} className="h-7 w-7" />
                  </span>
                  <span>
                    <span className="block text-[11px] tracking-[1px] text-white/55 uppercase">{t("lessonOf", { n: i + 1 })}</span>
                    <span className="block font-serif text-2xl text-[#e8b96a]">{z(s)}</span>
                    <span className="block text-sm text-white/60">
                      {signs[s].symbol} · {ranges[i]}
                    </span>
                  </span>
                </span>
                <span className="mt-4 flex-1 text-[15px] leading-relaxed text-white/75">{signs[s].summary}</span>
                <span className="mt-4 text-sm font-semibold text-[#f6e7c8] group-hover:underline">{t("readLesson")} →</span>
              </Link>
            </li>
          ))}
        </ul>

        <p className="mt-10 text-[11px] leading-relaxed text-white/55">{t("disclaimer")}</p>
      </div>
    </div>
  );
}
