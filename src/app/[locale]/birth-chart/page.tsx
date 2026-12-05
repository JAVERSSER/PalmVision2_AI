import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { BirthChartForm } from "@/components/chart/BirthChartForm";
import { ChartWheel } from "@/components/art/ChartWheel";
import { alternates } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return { title: t("chartTitle"), description: t("chartDescription"), alternates: alternates(locale, "/birth-chart") };
}

export default async function BirthChartPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("chartForm");
  return (
    <>
      <section className="relative overflow-hidden bg-navy py-14 text-white">
        <ChartWheel tone="dark" className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 opacity-25" />
        <div className="container-page relative max-w-3xl">
          <h1 className="text-5xl sm:text-6xl">{t("title")}</h1>
          <p className="mt-4 text-lg text-white/85">{t("subtitle")}</p>
        </div>
      </section>
      <section className="bg-mist py-12">
        <div className="container-page max-w-3xl">
          <BirthChartForm />
        </div>
      </section>
    </>
  );
}
