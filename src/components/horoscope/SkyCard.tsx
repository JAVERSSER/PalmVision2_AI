export interface SkyCardData {
  title: string;
  subtitle: string;
  moon: { elongation: number; headline: string; phase: string; lit: string; ingress: string | null };
  retroTitle: string;
  retrogrades: string[];
  noRetro: string;
}

/** The Moon drawn at a given Sun–Moon elongation (0 new, 180 full), lit side on the right while waxing. */
export function MoonPhaseIcon({ elongation, className }: { elongation: number; className?: string }) {
  const r = 40;
  const e = (elongation * Math.PI) / 180;
  const s = elongation < 180 ? 1 : -1;
  const pts: string[] = [];
  for (let i = 0; i <= 36; i++) {
    const t = -Math.PI / 2 + (Math.PI * i) / 36; // top to bottom along the limb
    pts.push(`${(s * r * Math.cos(t)).toFixed(2)},${(r * Math.sin(t)).toFixed(2)}`);
  }
  for (let i = 36; i >= 0; i--) {
    const t = -Math.PI / 2 + (Math.PI * i) / 36; // back up along the terminator
    pts.push(`${(s * r * Math.cos(t) * Math.cos(e)).toFixed(2)},${(r * Math.sin(t)).toFixed(2)}`);
  }
  return (
    <svg viewBox="-48 -48 96 96" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="moon-glow">
          <stop offset="60%" stopColor="#f6e7c8" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#f6e7c8" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle r="48" fill="url(#moon-glow)" />
      <circle r={r} fill="#1a2650" stroke="#ffffff" strokeOpacity="0.15" />
      <polygon points={pts.join(" ")} fill="#f6e7c8" />
    </svg>
  );
}

/** "Today's sky" card: Moon sign and phase, and retrograde planets. */
export function SkyCard({ data }: { data: SkyCardData }) {
  return (
    <section className="mt-6 rounded-3xl border border-white/10 bg-[#0f1c3d]/80 p-6">
      <h2 className="text-2xl text-white">{data.title}</h2>
      <p className="mt-1 text-sm text-white/60">{data.subtitle}</p>

      <div className="mt-5 grid gap-6 md:grid-cols-[auto_minmax(0,1fr)]">
        <div className="flex items-center gap-4">
          <MoonPhaseIcon elongation={data.moon.elongation} className="h-24 w-24 shrink-0" />
          <div>
            <p className="text-lg font-semibold text-[#f6e7c8]">{data.moon.headline}</p>
            <p className="text-sm text-white/80">{data.moon.phase}</p>
            <p className="text-sm text-white/55">{data.moon.lit}</p>
            {data.moon.ingress && <p className="mt-1 text-sm text-white/70">{data.moon.ingress}</p>}
          </div>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-white/80">{data.retroTitle}</h3>
          {data.retrogrades.length ? (
            <ul className="mt-2 flex flex-wrap gap-2">
              {data.retrogrades.map((p) => (
                <li key={p} className="rounded-full border border-[#ff7a59]/40 bg-[#ff7a59]/10 px-3 py-1 text-sm text-[#ffc2b0]">
                  {p} <span aria-hidden="true">℞</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-white/60">{data.noRetro}</p>
          )}
        </div>

      </div>
    </section>
  );
}
