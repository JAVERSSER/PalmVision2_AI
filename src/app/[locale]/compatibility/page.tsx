import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CompatibilityForm } from "@/components/compat/CompatibilityForm";
import { DARK } from "@/components/compat/relations";
import { alternates } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return { title: t("compatTitle"), description: t("compatDescription"), alternates: alternates(locale, "/compatibility") };
}

export default async function CompatibilityPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("compat");
  return (
    <div className={`min-h-[calc(100dvh-4rem)] pb-16 ${DARK.page}`}>
      <div className="container-page max-w-6xl pt-10">
        <header className="mb-8">
          <h1 className="text-4xl text-white sm:text-5xl">{t("title")}</h1>
          <p className="mt-2 max-w-2xl text-white/65">{t("subtitle")}</p>
        </header>
        <CompatibilityForm />
      </div>
    </div>
  );
}
