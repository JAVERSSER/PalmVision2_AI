export interface RatingItem {
  key: string;
  label: string;
  value: number; // 1–5
  color: string;
}

/** "Love ★★★★☆" strip: the period's ratings at a glance. */
export function HoroscopeRatings({ title, items, outOf }: { title: string; items: RatingItem[]; outOf: (n: number) => string }) {
  return (
    <section aria-label={title} className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
      {items.map((it) => (
        <div key={it.key} className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3">
          <div className="flex items-center gap-2 text-sm text-white/70">
            <span className="h-2 w-2 rounded-full" style={{ background: it.color }} aria-hidden="true" />
            {it.label}
          </div>
          <div className="mt-1.5 flex items-center gap-0.5" role="img" aria-label={`${it.label}: ${outOf(it.value)}`}>
            {[1, 2, 3, 4, 5].map((n) => (
              <svg key={n} viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
                <path
                  d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z"
                  fill={n <= it.value ? it.color : "none"}
                  stroke={n <= it.value ? it.color : "rgba(255,255,255,0.25)"}
                  strokeWidth="1.4"
                  strokeLinejoin="round"
                />
              </svg>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
