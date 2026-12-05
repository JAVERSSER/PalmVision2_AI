import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CompatibilityForm } from "@/components/compat/CompatibilityForm";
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
    <>
      <section className="bg-blush py-14">
        <div className="container-page max-w-3xl text-center">
          <h1 className="text-5xl text-navy sm:text-6xl">{t("title")}</h1>
          <p className="mt-4 text-lg text-ink/80">{t("subtitle")}</p>
        </div>
      </section>
      <section className="bg-mist py-12">
        <div className="container-page max-w-5xl">
          <CompatibilityForm />
        </div>
      </section>
    </>
  );
}
