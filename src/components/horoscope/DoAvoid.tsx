/** Two short lists: what to lean into and what to steer clear of in this period. */
export function DoAvoid({ doTitle, avoidTitle, dos, donts }: { doTitle: string; avoidTitle: string; dos: string[]; donts: string[] }) {
  const col = (title: string, items: string[], tone: "do" | "avoid") => (
    <div className={`rounded-2xl border p-4 ${tone === "do" ? "border-[#2dd4a8]/30 bg-[#2dd4a8]/[0.06]" : "border-[#ff7a59]/30 bg-[#ff7a59]/[0.06]"}`}>
      <h3 className={`text-lg font-semibold ${tone === "do" ? "text-[#8ef0d2]" : "text-[#ffc2b0]"}`}>{title}</h3>
      <ul className="mt-2 space-y-2">
        {items.map((it) => (
          <li key={it} className="flex gap-2.5 text-[15px] text-white/85">
            <svg viewBox="0 0 24 24" className={`mt-0.5 h-5 w-5 shrink-0 ${tone === "do" ? "text-[#2dd4a8]" : "text-[#ff7a59]"}`} fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              {tone === "do" ? <path d="M5 12.5l4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" /> : <path d="M7 7l10 10M17 7L7 17" strokeLinecap="round" />}
            </svg>
            {it}
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <section className="mt-6 grid gap-4 sm:grid-cols-2">
      {col(doTitle, dos, "do")}
      {col(avoidTitle, donts, "avoid")}
    </section>
  );
}
