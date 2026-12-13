import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { KhmerChart } from "@/components/khmer-chart/KhmerChart";
import { alternates } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return { title: t("chartTitle"), description: t("chartDescription"), alternates: alternates(locale, "/birth-chart") };
}

/** Birth Chart & Khmer Zodiac: full-screen page, chart + Khmer calendar. */
export default async function BirthChartPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <KhmerChart />;
}
