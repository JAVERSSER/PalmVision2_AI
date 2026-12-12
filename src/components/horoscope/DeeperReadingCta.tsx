import { Link } from "@/i18n/navigation";

export interface CtaItem {
  href: string;
  title: string;
  body: string;
  cta: string;
  icon: "chart" | "palm" | "heart";
}

const ICONS: Record<CtaItem["icon"], string> = {
  chart: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z M12 3v18 M3 12h18 M5.6 5.6l12.8 12.8",
  palm: "M8 21v-6.5L5.5 11a1.6 1.6 0 0 1 2.6-1.9L9 10.5V4.5a1.5 1.5 0 0 1 3 0V10V3.5a1.5 1.5 0 0 1 3 0V10V5a1.5 1.5 0 0 1 3 0v9c0 3.9-2.2 7-6 7H8Z",
  heart: "M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20Z",
};

/** "Go deeper than your Sun sign": links from the daily horoscope to the full readings. */
export function DeeperReadingCta({ title, subtitle, items }: { title: string; subtitle: string; items: CtaItem[] }) {
  return (
    <section className="mt-6 rounded-3xl border border-[#e8b96a]/30 bg-gradient-to-br from-[#1a2a5c]/90 to-[#0f1c3d]/90 p-6 sm:p-8">
      <h2 className="text-2xl text-white sm:text-3xl">{title}</h2>
      <p className="mt-1 max-w-2xl text-white/65">{subtitle}</p>
      <ul className="mt-6 grid gap-4 md:grid-cols-3">
        {items.map((it) => (
          <li key={it.href}>
            <Link
              href={it.href}
              className="group flex h-full flex-col rounded-2xl border border-white/10 bg-white/[0.04] p-5 transition hover:border-[#e8b96a]/60 hover:bg-white/[0.07]"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#e8b96a]/15 text-[#e8b96a]">
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d={ICONS[it.icon]} />
                </svg>
              </span>
              <span className="mt-4 text-lg font-semibold text-white">{it.title}</span>
              <span className="mt-1 flex-1 text-sm leading-relaxed text-white/70">{it.body}</span>
              <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#f6e7c8]">
                {it.cta}
                <svg viewBox="0 0 24 24" className="h-4 w-4 transition-transform group-hover:translate-x-0.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
