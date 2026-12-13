import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { SectionHeading } from "./SectionHeading";

/** Home teaser for the Birth Chart & Khmer Zodiac page. */
export async function FreeChartSection() {
  const t = await getTranslations("chartForm");
  return (
    <section id="birth-chart" aria-labelledby="chart-title" className="scroll-mt-20 bg-mist py-20">
      <div className="container-page">
        <SectionHeading id="chart-title" title={t("title")} subtitle={t("subtitle")} />
        <div className="mt-10 text-center">
          <Link href="/birth-chart" className="btn-primary">
            {t("openPage")} ✦
          </Link>
        </div>
      </div>
    </section>
  );
}
