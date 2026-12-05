import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { ChartWheel } from "@/components/art/ChartWheel";

export async function ClosingCta() {
  const t = await getTranslations("closing");
  return (
    <section className="relative overflow-hidden bg-navy py-20 text-white">
      <ChartWheel tone="dark" className="pointer-events-none absolute -bottom-40 -left-32 h-[420px] w-[420px] opacity-20" />
      <div className="container-page relative text-center">
        <h2 className="text-4xl sm:text-5xl">{t("title")}</h2>
        <p className="mx-auto mt-4 max-w-lg text-lg text-white/85">{t("body")}</p>
        <Link href="/palm" className="btn-primary mt-8 px-10 text-lg">
          {t("cta")}
        </Link>
      </div>
    </section>
  );
}
