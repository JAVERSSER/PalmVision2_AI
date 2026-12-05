import { setRequestLocale } from "next-intl/server";
import { Hero } from "@/components/home/Hero";
import { HowItWorks } from "@/components/home/HowItWorks";
import { PalmLines } from "@/components/home/PalmLines";
import { ZodiacGrid } from "@/components/home/ZodiacGrid";
import { ReportTypes } from "@/components/home/ReportTypes";
import { FreeChartSection } from "@/components/home/FreeChartSection";
import { Faq } from "@/components/home/Faq";
import { ClosingCta } from "@/components/home/ClosingCta";

/** Home: hero → how it works → lines → zodiac → reports → chart form → FAQ → CTA. */
export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <>
      <Hero />
      <HowItWorks />
      <PalmLines />
      <ZodiacGrid />
      <ReportTypes />
      <FreeChartSection />
      <Faq />
      <ClosingCta />
    </>
  );
}
