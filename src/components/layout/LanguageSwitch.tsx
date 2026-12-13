"use client";

import { useLocale } from "next-intl";
import { useTransition } from "react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";

const LABELS: Record<Locale, string> = { en: "EN", km: "ខ្មែរ" };

/** EN / ខ្មែរ toggle that keeps the current page. */
export function LanguageSwitch({ label }: { label: string }) {
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <div role="group" aria-label={label} className="flex rounded-full border border-[#e8b96a]/35 p-0.5">
      {routing.locales.map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          aria-pressed={l === locale}
          disabled={pending}
          onClick={() => startTransition(() => router.replace(pathname, { locale: l }))}
          className={`min-h-10 min-w-11 rounded-full px-3 text-sm font-semibold transition-colors ${
            l === locale ? "bg-[#e8b96a] text-[#0b1530]" : "text-white/80 hover:bg-white/[0.06] hover:text-[#f6e7c8]"
          }`}
        >
          {LABELS[l]}
        </button>
      ))}
    </div>
  );
}
