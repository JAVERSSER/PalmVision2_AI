import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { alternates } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "legal.contact" });
  return { title: t("title"), alternates: alternates(locale, "/contact") };
}

export default async function ContactPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("legal.contact");
  const email = process.env.EMAIL_REPLY_TO ?? "thirithheng@gmail.com";
  return (
    <section className="container-page max-w-2xl py-14">
      <h1 className="text-5xl text-navy">{t("title")}</h1>
      <p className="mt-4 text-lg text-ink/80">{t("body")}</p>
      <div className="card mt-8">
        <p className="eyebrow">{t("email")}</p>
        <a href={`mailto:${email}`} className="mt-2 inline-flex min-h-11 items-center text-2xl text-navy underline underline-offset-4">
          {email}
        </a>
      </div>
    </section>
  );
}
