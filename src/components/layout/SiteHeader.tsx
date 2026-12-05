import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { LanguageSwitch } from "./LanguageSwitch";
import { MobileMenu } from "./MobileMenu";
import { Logo } from "./Logo";

/** Sticky top navigation. Desktop links inline; mobile uses a disclosure menu. */
export async function SiteHeader() {
  const t = await getTranslations("nav");
  const links = [
    { href: "/palm", label: t("palm") },
    { href: "/#zodiac", label: t("zodiac") },
    { href: "/birth-chart", label: t("birthChart") },
    { href: "/compatibility", label: t("compatibility") },
    { href: "/#faq", label: t("faq") },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-navy/95 text-white backdrop-blur supports-[backdrop-filter]:bg-navy/85">
      <nav className="container-page flex h-16 items-center justify-between gap-4" aria-label={t("main")}>
        <Link href="/" className="flex min-h-11 items-center gap-2" aria-label={t("home")}>
          <Logo />
        </Link>
        <ul className="hidden items-center gap-1 lg:flex">
          {links.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="inline-flex min-h-11 items-center rounded-full px-3 text-[15px] font-medium text-white/90 hover:bg-white/10 hover:text-white">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-2">
          <LanguageSwitch label={t("language")} />
          <Link href="/palm" className="btn-primary hidden sm:inline-flex">
            {t("cta")}
          </Link>
          <MobileMenu links={links} labels={{ menu: t("menu"), close: t("close"), cta: t("cta") }} />
        </div>
      </nav>
    </header>
  );
}
