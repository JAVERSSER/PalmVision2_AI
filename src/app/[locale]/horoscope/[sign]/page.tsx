import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { MySignButton } from "@/components/horoscope/MySignButton";
import { LessonToc } from "@/components/lessons/LessonToc";
import { SignQuiz } from "@/components/lessons/SignQuiz";
import { ZodiacGlyph } from "@/components/art/ZodiacGlyph";
import { Constellations, SignWheel } from "@/components/art/SignWheel";
import { signDateRange } from "@/components/home/ZodiacGrid";
import { lessonBook, quizQuestion } from "@/lib/lessons";
import { alternates, localePath, siteUrl } from "@/lib/seo";
import { isSign, SIGN_INFO, SIGNS, signProfile, type Element, type Sign } from "@/lib/zodiac";
import { routing } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { DARK } from "@/components/compat/relations";

// Lessons are static text, so every sign page is built ahead of time.
export function generateStaticParams() {
  return routing.locales.flatMap((locale) => SIGNS.map((sign) => ({ locale, sign })));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string; sign: string }> }): Promise<Metadata> {
  const { locale, sign } = await params;
  if (!isSign(sign)) return {};
  const t = await getTranslations({ locale, namespace: "meta" });
  const z = await getTranslations({ locale, namespace: "zodiac" });
  const title = t("lessonTitle", { sign: z(sign) });
  const description = t("lessonDescription", { sign: z(sign) });
  return {
    title,
    description,
    alternates: alternates(locale, `/horoscope/${sign}`),
    openGraph: { title, description, type: "article" },
  };
}

const ELEMENT_COLOR: Record<Element, string> = { fire: "#ff7a59", earth: "#8bc34a", air: "#7cc6ff", water: "#4f8dff" };
/** Fire feeds on air, earth holds water. */
const SUPPORTS: Record<Element, Element> = { fire: "air", air: "fire", earth: "water", water: "earth" };

function Section({ id, n, title, children }: { id: string; n: number; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={`scroll-mt-24 ${DARK.panel} sm:p-8`}>
      <p className="text-[11px] tracking-[1px] text-[#e8b96a] uppercase">{String(n).padStart(2, "0")}</p>
      <h2 id={`${id}-title`} className="mt-1 text-3xl text-white">
        {title}
      </h2>
      <div className="mt-4 space-y-4 text-[17px] leading-[1.8] text-white/80">{children}</div>
    </section>
  );
}

export default async function SignLessonPage({ params }: { params: Promise<{ locale: string; sign: string }> }) {
  const { locale, sign } = await params;
  if (!isSign(sign)) notFound();
  setRequestLocale(locale);

  const t = await getTranslations("lessons");
  const z = await getTranslations("zodiac");
  const el = await getTranslations("elements");
  const planets = await getTranslations("planets");
  const sp = await getTranslations("signPage");
  const h = await getTranslations("horoscope");
  const meta = await getTranslations("meta");
  const format = await getFormatter();

  const book = lessonBook(locale);
  const lesson = book.signs[sign];
  const profile = signProfile(sign);
  const info = SIGN_INFO[sign];
  const index = SIGNS.indexOf(sign);
  const name = z(sign);
  const names = Object.fromEntries(SIGNS.map((s) => [s, z(s)])) as Record<Sign, string>;
  const dates = h("dates", await signDateRange(sign));
  const opposite = SIGNS[(index + 6) % 12];
  const prev = SIGNS[(index + 11) % 12];
  const next = SIGNS[(index + 1) % 12];
  const quality = sp(`modalities.${profile.modality}`);
  const weekday = format.dateTime(new Date(Date.UTC(2023, 0, 1 + profile.luckyDay)), { weekday: "long", timeZone: "UTC" });

  const facts = [
    { label: t("facts.symbol"), value: lesson.symbol },
    { label: t("facts.dates"), value: dates },
    { label: t("facts.element"), value: el(info.element), dot: ELEMENT_COLOR[info.element] },
    { label: t("facts.quality"), value: quality },
    { label: t("facts.ruler"), value: planets(profile.ruler) },
    { label: t("facts.polarity"), value: sp(`polarities.${profile.polarity}`) },
    { label: t("facts.opposite"), value: z(opposite), href: `/horoscope/${opposite}` },
    { label: t("facts.motto"), value: `“${lesson.motto}”` },
    { label: t("facts.body"), value: lesson.body },
    { label: t("facts.colors"), value: lesson.colors },
    { label: t("facts.stone"), value: lesson.stone },
    { label: t("facts.luckyDay"), value: weekday },
  ];

  const sections = (["overview", "strengths", "love", "work", "friends", "lesson", "tips", "myth", "matches", "quiz"] as const).map((id) => ({
    id,
    label: t(`sections.${id}`),
  }));
  const num = (id: (typeof sections)[number]["id"]) => sections.findIndex((s) => s.id === id) + 1;

  const matchReason = (m: Sign) => {
    const a = info.element;
    const b = SIGN_INFO[m].element;
    if (a === b) return t("matchWhy.same");
    if (SUPPORTS[a] === b) return t("matchWhy.support", { a: el(a), b: el(b) });
    return t("matchWhy.other");
  };

  // Quiz: wrong answers come from the other signs' facts.
  const symbols = SIGNS.map((s) => book.signs[s].symbol);
  const quiz = [
    quizQuestion(t("quiz.element", { sign: name }), el(info.element), (["fire", "earth", "air", "water"] as const).map((e) => el(e)), index),
    quizQuestion(t("quiz.ruler", { sign: name }), planets(profile.ruler), SIGNS.map((s) => planets(signProfile(s).ruler)), index + 1),
    quizQuestion(t("quiz.symbol", { sign: name }), lesson.symbol, symbols, index + 2),
    quizQuestion(t("quiz.quality", { sign: name }), quality, (["cardinal", "fixed", "mutable"] as const).map((m) => sp(`modalities.${m}`)), index),
    quizQuestion(t("quiz.opposite", { sign: name }), z(opposite), SIGNS.filter((s) => s !== sign).map((s) => z(s)), index + 4),
  ];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: meta("lessonTitle", { sign: name }),
    description: lesson.summary,
    inLanguage: locale,
    articleSection: t("breadcrumb"),
    author: { "@type": "Organization", name: "PalmVision AI" },
    mainEntityOfPage: `${siteUrl()}${localePath(locale, `/horoscope/${sign}`)}`,
  };

  return (
    <>
      <div className={`pb-16 ${DARK.page}`}>
        <div className="container-page max-w-7xl pt-10">
          <nav aria-label="Breadcrumb" className="text-sm text-white/55">
            <Link href="/horoscope" className="hover:text-[#f6e7c8]">
              {t("breadcrumb")}
            </Link>
            <span className="mx-2" aria-hidden="true">
              ›
            </span>
            <span className="text-white/85">{name}</span>
          </nav>
          <header className="mt-4 mb-6">
            <p className="text-[11px] tracking-[1px] text-[#e8b96a] uppercase">{t("lessonOf", { n: index + 1 })}</p>
            <h1 className="mt-1 text-4xl text-white sm:text-5xl">{sp("title", { sign: name })}</h1>
            <p className="mt-2 max-w-2xl text-white/65">{lesson.summary}</p>
          </header>

          {/* ── profile + wheel ── */}
          <div className="grid gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,2.4fr)]">
            <aside className={DARK.panel}>
              <h2 className="text-2xl text-white">{t("keyFacts")}</h2>
              <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 lg:grid-cols-1">
                {facts.map((f) => (
                  <div key={f.label}>
                    <dt className="text-xs text-white/55">{f.label}</dt>
                    <dd className="flex items-center gap-2 text-[15px] font-medium text-white">
                      {f.dot && <span className="h-2.5 w-2.5 rounded-full" style={{ background: f.dot }} />}
                      {f.href ? (
                        <Link href={f.href} className="underline decoration-white/30 underline-offset-4 hover:text-[#f6e7c8] hover:decoration-[#e8b96a]">
                          {f.value}
                        </Link>
                      ) : (
                        f.value
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </aside>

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
              <div className="flex flex-col border-t border-white/10 bg-[#0b1430]/70 p-5 sm:p-6 md:border-t-0 md:border-l">
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#e8b96a]/15 text-[#e8b96a]">
                  <ZodiacGlyph sign={sign} className="h-9 w-9" />
                </span>
                <p className="mt-4 font-serif text-3xl text-[#e8b96a]">{name}</p>
                <p className="mt-1 text-[15px] text-white/65">
                  {lesson.symbol} · {dates}
                </p>
                <p className="mt-4 font-serif text-2xl text-[#f6e7c8]">“{lesson.motto}”</p>
                <ul className="mt-5 flex flex-wrap gap-2">
                  {[
                    { label: el(info.element), dot: ELEMENT_COLOR[info.element] },
                    { label: quality },
                    { label: planets(profile.ruler) },
                  ].map((chip) => (
                    <li key={chip.label} className="flex min-h-9 items-center gap-2 rounded-full border border-white/10 bg-[#0b1530] px-3.5 text-sm text-white/85">
                      {chip.dot && <span className="h-2.5 w-2.5 rounded-full" style={{ background: chip.dot }} />}
                      {chip.label}
                    </li>
                  ))}
                </ul>
                <div className="mt-auto pt-6">
                  <MySignButton sign={sign} labels={{ set: sp("mySign.set"), saved: sp("mySign.saved"), remove: sp("mySign.remove") }} />
                </div>
              </div>
            </div>
          </div>

          {/* ── lesson ── */}
          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,2.4fr)]">
            <aside className="hidden lg:sticky lg:top-24 lg:block lg:self-start">
              <LessonToc title={t("contents")} items={sections} />
            </aside>

            <article className="space-y-6">
              <Section id="overview" n={num("overview")} title={t("sections.overview")}>
                {lesson.overview.map((p) => (
                  <p key={p.slice(0, 24)}>{p}</p>
                ))}
              </Section>

              <Section id="strengths" n={num("strengths")} title={t("sections.strengths")}>
                <div className="grid gap-4 sm:grid-cols-2">
                  {[
                    { title: t("strengths"), items: lesson.strengths, mark: "+", color: "#2dd4a8" },
                    { title: t("challenges"), items: lesson.challenges, mark: "!", color: "#ff6f91" },
                  ].map((col) => (
                    <div key={col.title} className="rounded-2xl border border-white/10 bg-[#0b1530] p-5">
                      <h3 className="text-base font-semibold" style={{ color: col.color }}>
                        {col.title}
                      </h3>
                      <ul className="mt-3 space-y-2.5">
                        {col.items.map((item) => (
                          <li key={item} className="flex gap-3 text-[15px] text-white/85">
                            <span
                              className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold text-[#0b1530]"
                              style={{ background: col.color }}
                            >
                              {col.mark}
                            </span>
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </Section>

              <Section id="love" n={num("love")} title={t("sections.love")}>
                <p>{lesson.love}</p>
              </Section>

              <Section id="work" n={num("work")} title={t("sections.work")}>
                <p>{lesson.work}</p>
                <h3 className="pt-2 text-base font-semibold text-[#e8b96a]">{t("careers", { sign: name })}</h3>
                <ul className="flex flex-wrap gap-2">
                  {lesson.careers.map((c) => (
                    <li key={c} className="rounded-full border border-white/10 bg-[#0b1530] px-4 py-1.5 text-[15px] text-white/85">
                      {c}
                    </li>
                  ))}
                </ul>
              </Section>

              <Section id="friends" n={num("friends")} title={t("sections.friends")}>
                <p>{lesson.friends}</p>
              </Section>

              <Section id="lesson" n={num("lesson")} title={t("sections.lesson")}>
                <figure className="rounded-xl border border-[#e8b96a]/40 bg-[#e8b96a]/10 p-5 sm:p-6">
                  <figcaption className="text-sm text-white/60">{t("lessonIntro", { sign: name })}</figcaption>
                  <blockquote className="mt-2 font-serif text-2xl leading-snug text-[#f6e7c8]">{lesson.lesson}</blockquote>
                </figure>
              </Section>

              <Section id="tips" n={num("tips")} title={t("sections.tips")}>
                <p>{t("tipsIntro", { sign: name })}</p>
                <ol className="grid gap-3 sm:grid-cols-2">
                  {lesson.tips.map((tip, i) => (
                    <li key={tip} className="flex gap-3 rounded-2xl border border-white/10 bg-[#0b1530] p-4 text-[15px] text-white/85">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#e8b96a]/15 text-sm font-semibold text-[#e8b96a]">
                        {i + 1}
                      </span>
                      {tip}
                    </li>
                  ))}
                </ol>
              </Section>

              <Section id="myth" n={num("myth")} title={t("sections.myth")}>
                <p>{lesson.myth}</p>
              </Section>

              <Section id="matches" n={num("matches")} title={t("sections.matches")}>
                <p>{t("matchesIntro", { sign: name })}</p>
                <ul className="grid gap-3 sm:grid-cols-3">
                  {profile.matches.map((m) => (
                    <li key={m}>
                      <Link
                        href={`/horoscope/${m}`}
                        className="flex h-full flex-col rounded-2xl border border-white/10 bg-[#0b1530] p-4 transition-colors hover:border-[#e8b96a]/60"
                      >
                        <span className="flex items-center gap-3">
                          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#e8b96a]/15 text-[#e8b96a]">
                            <ZodiacGlyph sign={m} className="h-6 w-6" />
                          </span>
                          <span className="text-lg font-semibold text-[#f6e7c8]">{z(m)}</span>
                        </span>
                        <span className="mt-2 text-sm text-white/65">{matchReason(m)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <p className="rounded-xl border border-white/10 bg-[#0b1530] p-4 text-[15px] text-white/75">
                  {t("oppositeNote", { sign: name, opposite: z(opposite) })}
                </p>
              </Section>

              <Section id="quiz" n={num("quiz")} title={t("sections.quiz")}>
                <p>{t("quizIntro")}</p>
                <SignQuiz
                  questions={quiz}
                  labels={{
                    check: t("quiz.check"),
                    correct: t("quiz.correct"),
                    wrong: t("quiz.wrong"),
                    score: t.raw("quiz.score") as string,
                    retry: t("quiz.retry"),
                    pickAll: t("quiz.pickAll"),
                  }}
                />
              </Section>

              <p className="text-[11px] leading-relaxed text-white/55">{t("disclaimer")}</p>
            </article>
          </div>

          {/* ── prev / next ── */}
          <nav aria-label={t("allLessons")} className="mt-10">
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                { s: prev, label: t("prev"), align: "" },
                { s: next, label: t("next"), align: "sm:flex-row-reverse sm:text-right" },
              ].map(({ s, label, align }) => (
                <Link
                  key={label}
                  href={`/horoscope/${s}`}
                  className={`flex items-center gap-4 ${DARK.panel} transition-colors hover:border-[#e8b96a]/60 ${align}`}
                >
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#e8b96a]/15 text-[#e8b96a]">
                    <ZodiacGlyph sign={s} className="h-7 w-7" />
                  </span>
                  <span>
                    <span className="block text-[11px] tracking-[1px] text-white/55 uppercase">{label}</span>
                    <span className="block text-lg font-semibold text-[#f6e7c8]">{z(s)}</span>
                  </span>
                </Link>
              ))}
            </div>

            <div className={`mt-6 ${DARK.panel}`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-2xl text-white">{t("otherSigns")}</h2>
                <Link href="/horoscope" className="text-sm font-semibold text-[#f6e7c8] underline underline-offset-4">
                  {t("allLessons")}
                </Link>
              </div>
              <ul className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-12">
                {SIGNS.map((s) => (
                  <li key={s}>
                    <Link
                      href={`/horoscope/${s}`}
                      aria-current={s === sign ? "page" : undefined}
                      className={`flex flex-col items-center gap-1 rounded-xl border p-2 text-center text-xs transition-colors ${
                        s === sign
                          ? "border-[#e8b96a]/60 bg-[#e8b96a]/10 text-[#f6e7c8]"
                          : "border-transparent text-white/75 hover:border-white/10 hover:text-[#f6e7c8]"
                      }`}
                    >
                      <ZodiacGlyph sign={s} className="h-6 w-6 text-[#e8b96a]" />
                      {z(s)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </nav>
        </div>
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    </>
  );
}
