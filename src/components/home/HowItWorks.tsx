import { getTranslations } from "next-intl/server";
import { SectionHeading } from "./SectionHeading";

/** Line icons for the four steps. */
const ICONS = [
  // camera
  "M4 8h3l2-2.5h6L17 8h3v11H4z M12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z",
  // checklist
  "M9 6h11 M9 12h11 M9 18h11 M4 6l1 1 2-2 M4 12l1 1 2-2 M4 18l1 1 2-2",
  // envelope
  "M3 6h18v12H3z M3 7l9 6 9-6",
  // inbox / sparkle
  "M3 13h5l1.5 2.5h5L16 13h5 M3 13l2.5-7h13L21 13v6H3z",
];

export async function HowItWorks() {
  const t = await getTranslations("how");
  const steps = t.raw("steps") as { title: string; body: string }[];
  return (
    <section aria-labelledby="how-title" className="bg-white py-20">
      <div className="container-page">
        <SectionHeading id="how-title" title={t("title")} subtitle={t("subtitle")} />
        <ol className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, i) => (
            <li key={step.title} className="card relative">
              <span className="absolute top-5 right-6 font-display text-4xl text-sky" aria-hidden>
                {i + 1}
              </span>
              <svg viewBox="0 0 24 24" className="h-10 w-10 text-navy" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d={ICONS[i]} />
              </svg>
              <h3 className="mt-4 text-2xl text-navy">{step.title}</h3>
              <p className="mt-2 text-ink/75">{step.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
