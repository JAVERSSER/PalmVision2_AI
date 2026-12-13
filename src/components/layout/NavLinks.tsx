"use client";

import { Link, usePathname } from "@/i18n/navigation";

export interface NavItem {
  href: string;
  label: string;
}

/** Navigation items with the one matching the current page marked active. */
export function useNav(links: NavItem[]) {
  const pathname = usePathname();

  return links.map((l) => {
    const base = l.href.split("#")[0];
    const active = base !== "/" && (pathname === base || pathname.startsWith(`${base}/`));
    return { ...l, key: l.href, active };
  });
}

/** Desktop navigation links with the current page highlighted. */
export function NavLinks({ links }: { links: NavItem[] }) {
  const items = useNav(links);
  return (
    <ul className="hidden items-center gap-1 lg:flex">
      {items.map((l) => (
        <li key={l.key}>
          <Link
            href={l.href}
            aria-current={l.active ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-full px-3 text-[15px] font-medium transition-colors ${
              l.active ? "bg-[#e8b96a]/15 text-[#f6e7c8] ring-1 ring-[#e8b96a]/40" : "text-white/80 hover:bg-white/[0.06] hover:text-[#f6e7c8]"
            }`}
          >
            {l.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}
