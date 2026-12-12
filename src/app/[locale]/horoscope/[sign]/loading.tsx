/** Dark placeholder shown instantly while a sign page loads, matching its layout. */
export default function Loading() {
  const block = "animate-pulse rounded-2xl bg-white/[0.06]";
  return (
    <div className="bg-[#0b1530] bg-[radial-gradient(ellipse_at_top,#16275a_0%,#0b1530_55%,#070e22_100%)] pb-16" aria-busy="true">
      <div className="container-page max-w-7xl pt-10">
        <div className={`${block} h-12 w-72`} />
        <div className={`${block} mt-3 h-5 w-96 max-w-full`} />
        <div className={`${block} mt-6 h-[52px] w-full`} />
        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,2.4fr)]">
          <div className="h-[560px] rounded-3xl border border-white/10 bg-[#0f1c3d]/80 p-6">
            <div className={`${block} h-7 w-40`} />
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className={`${block} mt-5 h-9 w-48`} />
            ))}
          </div>
          <div className="grid min-h-[560px] rounded-3xl border border-white/10 bg-[#0d1838]/80 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
            <div className="flex items-center justify-center p-6">
              <div className="aspect-square w-full max-w-[420px] animate-pulse rounded-full border border-[#e8b96a]/30 bg-white/[0.03]" />
            </div>
            <div className="border-t border-white/10 p-6 md:border-t-0 md:border-l">
              <div className={`${block} h-9 w-full`} />
              <div className={`${block} mt-6 h-8 w-56`} />
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className={`${block} mt-5 h-8 w-3/5`} />
              ))}
              <div className={`${block} mt-6 h-20 w-full`} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
