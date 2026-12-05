import { getTranslations } from "next-intl/server";
import { PalmIllustration } from "@/components/art/PalmIllustration";
import { SectionHeading } from "./SectionHeading";

const KEYS = ["heart", "head", "life", "fate"] as const;

export async function PalmLines() {
  const t = await getTranslations("lines");
  return (
    <section aria-labelledby="lines-title" className="bg-mist py-20">
      <div className="container-page">
        <SectionHeading id="lines-title" title={t("title")} subtitle={t("subtitle")} />
        <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {KEYS.map((key) => (
            <li key={key} className="card flex flex-col items-center text-center">
              <div className="w-28 rounded-2xl bg-navy p-3 text-sky">
                <PalmIllustration highlight={key} className="h-auto w-full" />
              </div>
              <h3 className="mt-5 text-2xl text-navy">{t(`${key}.title`)}</h3>
              <p className="mt-2 text-ink/75">{t(`${key}.body`)}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
