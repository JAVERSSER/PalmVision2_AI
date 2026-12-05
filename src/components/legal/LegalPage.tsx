import type { Metadata } from "next";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { alternates } from "@/lib/seo";

type LegalKey = "privacy" | "terms" | "disclaimer";
const UPDATED = new Date("2026-12-04T00:00:00Z");

export async function legalMetadata(locale: string, key: LegalKey): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: `legal.${key}` });
  return { title: t("title"), alternates: alternates(locale, `/${key}`) };
}

/** Renders a legal page from "legal.<key>.sections" in the message catalogue. */
export async function LegalPage({ locale, page }: { locale: string; page: LegalKey }) {
  setRequestLocale(locale);
  const t = await getTranslations("legal");
  const format = await getFormatter();
  const sections = t.raw(`${page}.sections`) as { h: string; p: string }[];
  return (
    <article className="container-page max-w-3xl py-14">
      <h1 className="text-5xl text-navy">{t(`${page}.title`)}</h1>
      <p className="mt-3 text-sm text-ink/70">{t("updated", { date: format.dateTime(UPDATED, { dateStyle: "long" }) })}</p>
      {sections.map((s) => (
        <section key={s.h} className="mt-8">
          <h2 className="text-2xl text-navy">{s.h}</h2>
          <p className="mt-2 leading-relaxed text-ink/85">{s.p}</p>
        </section>
      ))}
    </article>
  );
}
