"use client";

import { useTranslations } from "next-intl";
import type { FullReading } from "@/lib/ai-schemas";
import type { ReadingType } from "@/lib/schemas";

/**
 * The full written reading, shown on the page.
 */
export function ReadingPreview({ reading, name }: { reading: FullReading; type?: ReadingType; name?: string | null }) {
  const t = useTranslations("report");
  const footer = useTranslations("footer");
  const sectionId = (i: number) => `reading-section-${i + 1}`;

  return (
    <article className="overflow-clip rounded-3xl bg-white shadow-sm">
      <header className="bg-navy px-6 py-10 text-white sm:px-10">
        <p className="text-sm font-semibold tracking-wide text-sky uppercase">
          {t("previewLabel")}
          {name && <> · {t("forName", { name })}</>}
        </p>
        <h2 className="mt-3 text-4xl sm:text-5xl">{reading.title}</h2>
        <p className="mt-4 max-w-xl text-white/80">{t("previewBody")}</p>
      </header>

      <div className="px-6 py-10 sm:px-10">
        <p className="text-xl leading-relaxed">{reading.intro}</p>

        {reading.highlights.length > 0 && (
          <aside className="mt-8 rounded-3xl bg-blush p-6">
            <h3 className="text-2xl text-navy">{t("highlights")}</h3>
            <ul className="mt-3 space-y-2">
              {reading.highlights.map((h) => (
                <li key={h} className="flex gap-3">
                  <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose" aria-hidden />
                  {h}
                </li>
              ))}
            </ul>
          </aside>
        )}

        {reading.sections.length > 1 && (
          <nav aria-label={t("contents")} className="mt-8">
            <h3 className="eyebrow">{t("contents")}</h3>
            <ol className="mt-3 flex flex-wrap gap-2">
              {reading.sections.map((s, i) => (
                <li key={s.heading}>
                  <a href={`#${sectionId(i)}`} className="inline-block rounded-full bg-mist px-4 py-1.5 text-sm font-semibold text-navy hover:bg-sky">
                    {s.heading}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        )}

        {reading.sections.map((s, i) => (
          <section key={s.heading} id={sectionId(i)} className="mt-10 scroll-mt-24">
            <h3 className="text-3xl text-navy">{s.heading}</h3>
            {s.paragraphs.map((p, i) => (
              <p key={i} className="mt-4 leading-relaxed text-ink/90">
                {p}
              </p>
            ))}
          </section>
        ))}

        {reading.reflectionQuestions.length > 0 && (
          <aside className="mt-10 rounded-3xl bg-mist p-6">
            <h3 className="text-2xl text-navy">{t("reflect")}</h3>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              {reading.reflectionQuestions.map((q) => (
                <li key={q}>{q}</li>
              ))}
            </ul>
          </aside>
        )}

        <p className="mt-10 text-lg">{reading.closing}</p>
        <p className="mt-10 border-t border-sky pt-6 text-sm font-semibold">{footer("disclaimerText")}</p>
      </div>
    </article>
  );
}
