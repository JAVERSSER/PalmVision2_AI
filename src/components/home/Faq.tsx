import { getTranslations } from "next-intl/server";
import { SectionHeading } from "./SectionHeading";

/** FAQ using native <details>: accessible and works without JavaScript. Includes FAQPage JSON-LD. */
export async function Faq() {
  const t = await getTranslations("faq");
  const items = t.raw("items") as { q: string; a: string }[];
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((i) => ({ "@type": "Question", name: i.q, acceptedAnswer: { "@type": "Answer", text: i.a } })),
  };
  return (
    <section id="faq" aria-labelledby="faq-title" className="scroll-mt-20 bg-white py-20">
      <div className="container-page max-w-3xl">
        <SectionHeading id="faq-title" title={t("title")} />
        <div className="mt-10 divide-y divide-sky rounded-3xl border border-sky">
          {items.map((item) => (
            <details key={item.q} className="group px-6">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 text-lg font-semibold text-navy [&::-webkit-details-marker]:hidden">
                {item.q}
                <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 transition-transform group-open:rotate-45" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </summary>
              <p className="pb-5 text-ink/80">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    </section>
  );
}
