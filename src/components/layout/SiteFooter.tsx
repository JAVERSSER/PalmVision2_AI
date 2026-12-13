import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Logo } from "./Logo";

export async function SiteFooter() {
  const t = await getTranslations("footer");
  const nav = await getTranslations("nav");
  const contactEmail = process.env.EMAIL_REPLY_TO ?? "thirithheng@gmail.com";

  const columns = [
    {
      title: t("explore"),
      links: [
        { href: "/palm", label: nav("palm") },
        { href: "/birth-chart", label: nav("birthChart") },
        { href: "/compatibility", label: nav("compatibility") },
        { href: "/horoscope", label: nav("zodiac") },
        { href: "/history", label: nav("history") },
      ],
    },
    {
      title: t("help"),
      links: [
        { href: "/contact", label: t("contact") },
      ],
    },
    {
      title: t("legal"),
      links: [
        { href: "/privacy", label: t("privacy") },
        { href: "/terms", label: t("terms") },
        { href: "/disclaimer", label: t("disclaimer") },
      ],
    },
  ];

  return (
    <footer className="bg-ink text-white/80">
      <div className="container-page grid gap-10 py-14 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm">{t("tagline")}</p>
          <p className="mt-4 text-sm">
            <a href={`mailto:${contactEmail}`} className="underline underline-offset-4 hover:text-white">
              {contactEmail}
            </a>
          </p>
        </div>
        {columns.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h2 className="font-sans text-sm font-semibold tracking-wide text-white uppercase">{col.title}</h2>
            <ul className="mt-3 space-y-1">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="inline-flex min-h-11 items-center text-[15px] hover:text-white">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-white/10">
        <div className="container-page flex flex-col gap-2 py-6 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p className="font-medium text-white">{t("disclaimerText")}</p>
          <p>{t("rights", { year: new Date().getFullYear() })}</p>
        </div>
      </div>
    </footer>
  );
}
