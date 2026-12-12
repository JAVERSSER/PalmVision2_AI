"use client";

import { useEffect, useRef, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";

export interface StripDay {
  /** YYYY-MM-DD */
  value: string;
  href: string;
  /** Short weekday, e.g. "Sat" */
  weekday: string;
  /** Day of month, e.g. "12" */
  day: string;
  /** Short month, shown on the first pill and wherever the month changes */
  month: string;
  isToday: boolean;
}

/**
 * Date bar of the sign page: the heading plus a strip of every day that can be
 * read (a week back to a week ahead). One tap opens a day; the strip scrolls
 * sideways on small screens and keeps the selected day in view.
 */
export function HoroscopeDatePicker({
  heading,
  days,
  selected,
  labels,
}: {
  heading: string;
  days: StripDay[];
  selected: string;
  labels: { pick: string; today: string };
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const stripRef = useRef<HTMLDivElement>(null);

  // Centre the selected day in the strip (scrolls only the strip, never the page).
  useEffect(() => {
    const strip = stripRef.current;
    const pill = strip?.querySelector<HTMLElement>('[aria-current="date"]');
    if (!strip || !pill) return;
    strip.scrollTo({ left: pill.offsetLeft - strip.clientWidth / 2 + pill.clientWidth / 2, behavior: "smooth" });
  }, [selected]);

  function go(href: string) {
    startTransition(() => router.push(href, { scroll: false }));
  }

  return (
    <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3.5 sm:px-5" aria-busy={pending}>
      <div className="flex items-center gap-3">
        <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-white/70" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <rect x="3.5" y="5" width="17" height="15" rx="2" />
          <path d="M3.5 9.5h17M8 3v4M16 3v4" strokeLinecap="round" />
        </svg>
        <span className={`text-sm font-semibold transition-opacity ${pending ? "opacity-50" : ""}`} aria-live="polite">
          {heading}
        </span>
        {pending && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/20 border-t-[#e8b96a]" aria-hidden="true" />}
      </div>

      <div
        ref={stripRef}
        role="group"
        aria-label={labels.pick}
        className="relative -mx-1 mt-3 flex snap-x gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] lg:justify-between [&::-webkit-scrollbar]:hidden"
      >
        {days.map((d, i) => {
          const active = d.value === selected;
          const showMonth = i === 0 || d.month !== days[i - 1].month;
          return (
            <button
              key={d.value}
              type="button"
              onClick={() => !active && go(d.href)}
              disabled={pending}
              aria-current={active ? "date" : undefined}
              aria-label={`${d.weekday} ${d.day} ${d.month}${d.isToday ? ` (${labels.today})` : ""}`}
              className={`flex min-h-[4.5rem] w-14 shrink-0 snap-center flex-col items-center justify-center rounded-2xl border text-center transition disabled:cursor-wait ${
                active
                  ? "border-[#e8b96a] bg-[#e8b96a] text-[#0b1530]"
                  : d.isToday
                    ? "border-[#e8b96a]/60 text-white hover:bg-white/[0.06]"
                    : "border-white/10 text-white/80 hover:border-white/30 hover:bg-white/[0.06]"
              }`}
            >
              <span className={`text-[11px] uppercase tracking-wide ${active ? "font-semibold" : "opacity-70"}`}>
                {d.isToday ? labels.today : d.weekday}
              </span>
              <span className="text-xl leading-tight font-semibold tabular-nums">{d.day}</span>
              <span className={`text-[10px] ${showMonth ? (active ? "" : "opacity-60") : "invisible"}`}>{d.month}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
