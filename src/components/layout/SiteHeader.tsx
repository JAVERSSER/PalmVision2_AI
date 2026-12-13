import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { LanguageSwitch } from "./LanguageSwitch";
import { MobileMenu } from "./MobileMenu";
import { Logo } from "./Logo";
import { NavLinks } from "./NavLinks";

/** Sticky top navigation. Desktop links inline; mobile uses a disclosure menu. */
export async function SiteHeader() {
  const t = await getTranslations("nav");
  const links = [
    { href: "/palm", label: t("palm") },
    { href: "/horoscope", label: t("zodiac") },
    { href: "/birth-chart", label: t("birthChart") },
    { href: "/compatibility", label: t("compatibility") },
    { href: "/history", label: t("history") },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[#e8b96a]/20 bg-[#0b1530] bg-[linear-gradient(180deg,#101d40,#0b1530)] text-white">
      <nav className="container-page flex h-16 items-center justify-between gap-4" aria-label={t("main")}>
        <Link href="/" className="flex min-h-11 items-center gap-2" aria-label={t("home")}>
          <Logo />
        </Link>
        <NavLinks links={links} />
        <div className="flex items-center gap-2">
          <LanguageSwitch label={t("language")} />
          <Link href="/palm" className="hidden min-h-11 sm:inline-flex items-center justify-center gap-2 rounded-full bg-[linear-gradient(110deg,#f6e7c8,#e8b96a)] px-6 py-2.5 text-[15px] font-extrabold text-[#0b1530] shadow-[0_6px_20px_-8px_#e8b96a99] transition hover:brightness-105">
            {t("cta")}
          </Link>
          <MobileMenu links={links} labels={{ menu: t("menu"), close: t("close"), cta: t("cta") }} />
        </div>
      </nav>
    </header>
  );
}
