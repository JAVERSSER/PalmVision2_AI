"use client";

import { useEffect, useState } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { useNav } from "./NavLinks";

/** Accessible disclosure menu for small screens. Closes on navigation and Escape. */
export function MobileMenu({
  links,
  labels,
}: {
  links: { href: string; label: string }[];
  labels: { menu: string; close: string; cta: string };
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const items = useNav(links);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="lg:hidden">
      <button
        type="button"
        className="inline-flex h-11 w-11 items-center justify-center rounded-full hover:bg-white/10"
        aria-expanded={open}
        aria-controls="mobile-menu"
        aria-label={open ? labels.close : labels.menu}
        onClick={() => setOpen((v) => !v)}
      >
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          {open ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
        </svg>
      </button>
      {open && (
        <div id="mobile-menu" className="absolute inset-x-0 top-16 border-b border-[#e8b96a]/20 bg-[#0b1530] px-5 pb-6 shadow-xl">
          <ul className="flex flex-col py-2">
            {items.map((l) => (
              <li key={l.key}>
                <Link
                  href={l.href}
                  aria-current={l.active ? "page" : undefined}
                  onClick={() => setOpen(false)}
                  className={`flex min-h-12 items-center rounded-xl px-3 text-lg hover:bg-white/[0.06] ${l.active ? "bg-[#e8b96a]/15 text-[#f6e7c8]" : "text-white"}`}
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
          <Link href="/palm" onClick={() => setOpen(false)} className="w-full inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[linear-gradient(110deg,#f6e7c8,#e8b96a)] px-6 py-2.5 text-[15px] font-extrabold text-[#0b1530] shadow-[0_6px_20px_-8px_#e8b96a99] transition hover:brightness-105">
            {labels.cta}
          </Link>
        </div>
      )}
    </div>
  );
}
