import { getTranslations } from "next-intl/server";
import { BirthChartForm } from "@/components/chart/BirthChartForm";
import { SectionHeading } from "./SectionHeading";

export async function FreeChartSection() {
  const t = await getTranslations("chartForm");
  return (
    <section id="birth-chart" aria-labelledby="chart-title" className="scroll-mt-20 bg-mist py-20">
      <div className="container-page">
        <SectionHeading id="chart-title" title={t("title")} subtitle={t("subtitle")} />
        <div className="mx-auto mt-10 max-w-3xl">
          <BirthChartForm />
        </div>
      </div>
    </section>
  );
}
