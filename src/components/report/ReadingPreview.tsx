"use client";

import { useTranslations } from "next-intl";
import type { FullReading } from "@/lib/ai-schemas";
import type { ReadingType } from "@/lib/schemas";

const LIGHT = {
  article: "bg-white shadow-sm",
  header: "bg-navy",
  label: "text-sky",
  body: "",
  highlights: "bg-blush",
  heading: "text-navy",
  dot: "bg-rose",
  contents: "eyebrow",
  chip: "bg-mist text-navy hover:bg-sky",
  basis: "bg-mist",
  basisLabel: "text-ink/70",
  meaning: "text-navy",
  paragraph: "text-ink/90",
  reflect: "bg-mist",
  rule: "border-sky",
};

/** Night-sky look, matching the zodiac sign, birth chart and compatibility pages. */
const DARK: typeof LIGHT = {
  article: "border border-white/10 bg-[#0d1838]/80 text-white",
  header: "border-b border-white/10 bg-[radial-gradient(ellipse_at_top,#16275a_0%,#0b1530_70%)]",
  label: "text-[#e8b96a]",
  body: "bg-[#0b1430]/70",
  highlights: "border border-[#e8b96a]/25 bg-[linear-gradient(145deg,#16295a,#0f1c3d)]",
  heading: "text-white",
  dot: "bg-[#e8b96a]",
  contents: "text-sm font-semibold tracking-wide text-white/55 uppercase",
  chip: "border border-white/10 bg-white/[0.06] text-white/85 hover:border-[#e8b96a]/50 hover:text-[#f6e7c8]",
  basis: "border border-white/10 bg-white/[0.04]",
  basisLabel: "text-white/55",
  meaning: "text-[#f6e7c8]",
  paragraph: "text-white/80",
  reflect: "border border-white/10 bg-white/[0.04]",
  rule: "border-white/10 text-white/65",
};

/**
 * The full written reading, shown on the page.
 */
export function ReadingPreview({
  reading,
  name,
  tone = "light",
}: {
  reading: FullReading;
  type?: ReadingType;
  name?: string | null;
  tone?: "light" | "dark";
}) {
  const c = tone === "dark" ? DARK : LIGHT;
  const t = useTranslations("report");
  const footer = useTranslations("footer");
  const sectionId = (i: number) => `reading-section-${i + 1}`;

  return (
    <article className={`overflow-clip rounded-3xl ${c.article}`}>
      <header className={`px-6 py-10 text-white sm:px-10 ${c.header}`}>
        <p className={`text-sm font-semibold tracking-wide uppercase ${c.label}`}>
          {t("previewLabel")}
          {name && <> · {t("forName", { name })}</>}
        </p>
        <h2 className="mt-3 text-4xl sm:text-5xl">{reading.title}</h2>
        <p className="mt-4 max-w-xl text-white/80">{t("previewBody")}</p>
      </header>

      <div className={`px-6 py-10 sm:px-10 ${c.body}`}>
        <p className="text-xl leading-relaxed">{reading.intro}</p>

        {reading.highlights.length > 0 && (
          <aside className={`mt-8 rounded-3xl p-6 ${c.highlights}`}>
            <h3 className={`text-2xl ${c.heading}`}>{t("highlights")}</h3>
            <ul className="mt-3 space-y-2">
              {reading.highlights.map((h) => (
                <li key={h} className="flex gap-3">
                  <span className={`mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full ${c.dot}`} aria-hidden />
                  {h}
                </li>
              ))}
            </ul>
          </aside>
        )}

        {reading.sections.length > 1 && (
          <nav aria-label={t("contents")} className="mt-8">
            <h3 className={c.contents}>{t("contents")}</h3>
            <ol className="mt-3 flex flex-wrap gap-2">
              {reading.sections.map((s, i) => (
                <li key={s.heading}>
                  <a href={`#${sectionId(i)}`} className={`inline-block rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${c.chip}`}>
                    {s.heading}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        )}

        {reading.sections.map((s, i) => (
          <section key={s.heading} id={sectionId(i)} className="mt-10 scroll-mt-24">
            <h3 className={`text-3xl ${c.heading}`}>{s.heading}</h3>
            {s.basis && (
              // The evidence behind this section: the feature, then what it says.
              <dl className={`mt-4 space-y-3 rounded-2xl p-5 ${c.basis}`}>
                <div>
                  <dt className={`text-sm font-semibold ${c.basisLabel}`}>{t("seen")}</dt>
                  <dd className="mt-0.5">{s.basis.seen}</dd>
                </div>
                <div>
                  <dt className={`text-sm font-semibold ${c.basisLabel}`}>{t("meaning")}</dt>
                  <dd className={`mt-0.5 text-lg font-semibold ${c.meaning}`}>{s.basis.meaning}</dd>
                </div>
              </dl>
            )}
            {s.paragraphs.map((p, i) => (
              <p key={i} className={`mt-4 leading-relaxed ${c.paragraph}`}>
                {p}
              </p>
            ))}
          </section>
        ))}

        {reading.reflectionQuestions.length > 0 && (
          <aside className={`mt-10 rounded-3xl p-6 ${c.reflect}`}>
            <h3 className={`text-2xl ${c.heading}`}>{t("reflect")}</h3>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              {reading.reflectionQuestions.map((q) => (
                <li key={q}>{q}</li>
              ))}
            </ul>
          </aside>
        )}

        <p className="mt-10 text-lg">{reading.closing}</p>
        <p className={`mt-10 border-t pt-6 text-sm font-semibold ${c.rule}`}>{footer("disclaimerText")}</p>
      </div>
    </article>
  );
}
