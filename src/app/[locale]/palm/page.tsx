import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PalmFlow } from "@/components/palm/PalmFlow";
import { alternates } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return { title: t("palmTitle"), description: t("palmDescription"), alternates: alternates(locale, "/palm") };
}

export default async function PalmPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("palm");
  return (
    <section className="bg-mist py-10 sm:py-16">
      <div className="container-page">
        <h1 className="sr-only">{t("title")}</h1>
        <PalmFlow />
      </div>
    </section>
  );
}
