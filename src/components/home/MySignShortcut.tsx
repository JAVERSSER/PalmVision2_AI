"use client";

import { Link } from "@/i18n/navigation";
import { ZodiacGlyph } from "@/components/art/ZodiacGlyph";
import { useMySign } from "@/lib/use-my-sign";
import type { Sign } from "@/lib/zodiac";

/** Home page shortcut to the visitor's saved sign; renders nothing until a sign is saved. */
export function MySignShortcut({
  names,
  labels,
}: {
  names: Record<Sign, string>;
  labels: { title: string; read: string; change: string };
}) {
  const sign = useMySign();
  if (!sign) return null;
  return (
    <div className="mx-auto mt-8 flex max-w-2xl flex-wrap items-center gap-4 rounded-3xl border border-navy/20 bg-mist px-5 py-4">
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-blush text-navy">
        <ZodiacGlyph sign={sign} className="h-7 w-7" />
      </span>
      <span className="flex-1 font-display text-2xl text-navy">{labels.title.replace("{sign}", names[sign])}</span>
      <Link href={`/horoscope/${sign}`} className="inline-flex min-h-11 items-center rounded-full bg-navy px-5 text-sm font-semibold text-white hover:bg-navy/90">
        {labels.read}
      </Link>
      <a href="#zodiac-grid" className="text-sm text-ink/70 underline underline-offset-4 hover:text-navy">
        {labels.change}
      </a>
    </div>
  );
}
