import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { SectionHeading } from "./SectionHeading";

const ITEMS = [
  { key: "palm", href: "/palm" },
  { key: "combo", href: "/palm" },
  { key: "chart", href: "/birth-chart" },
  { key: "compat", href: "/compatibility" },
  { key: "daily", href: "/horoscope/aries" },
] as const;

export async function ReportTypes() {
  const t = await getTranslations("reports");
  return (
    <section aria-labelledby="reports-title" className="bg-blush py-20">
      <div className="container-page">
        <SectionHeading id="reports-title" title={t("title")} subtitle={t("subtitle")} />
        <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {ITEMS.map(({ key, href }) => (
            <li key={key} className="card flex flex-col">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-2xl text-navy">{t(`items.${key}.title`)}</h3>
                <span className="rounded-full bg-mist px-3 py-1 text-sm font-semibold text-navy">{t("free")}</span>
              </div>
              <p className="mt-2 flex-1 text-ink/75">{t(`items.${key}.body`)}</p>
              <Link href={href} className="btn-outline mt-5 self-start">
                {t("start")}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
