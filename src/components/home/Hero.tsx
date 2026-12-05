import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { PalmIllustration } from "@/components/art/PalmIllustration";

export async function Hero() {
  const t = await getTranslations("hero");
  return (
    <section className="relative overflow-hidden bg-navy text-white">
      {/* faint concentric rings in the background */}
      <svg aria-hidden className="pointer-events-none absolute -right-40 -top-40 h-[720px] w-[720px] text-sky opacity-15" viewBox="0 0 200 200" fill="none" stroke="currentColor" strokeWidth="0.4">
        <circle cx="100" cy="100" r="98" />
        <circle cx="100" cy="100" r="78" />
        <circle cx="100" cy="100" r="58" />
      </svg>
      <div className="container-page relative grid items-center gap-10 py-16 md:grid-cols-[1.15fr_1fr] md:py-24">
        <div>
          <p className="text-sm font-semibold tracking-wide text-sky uppercase">{t("eyebrow")}</p>
          <h1 className="mt-4 text-5xl leading-[1.05] sm:text-6xl lg:text-7xl">{t("title")}</h1>
          <p className="mt-6 max-w-xl text-lg text-white/85">{t("subtitle")}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href="/palm" className="btn-primary px-8 text-lg">
              {t("ctaPalm")}
            </Link>
            <Link href="/birth-chart" className="btn-outline-light px-8 text-lg">
              {t("ctaChart")}
            </Link>
          </div>
          <p className="mt-5 text-sm text-white/70">{t("note")}</p>
        </div>
        <div className="mx-auto w-full max-w-sm text-sky">
          <PalmIllustration className="h-auto w-full" />
        </div>
      </div>
    </section>
  );
}
