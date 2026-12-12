import { SIGNS, SIGN_INFO, type Sign } from "@/lib/zodiac";
import { Link } from "@/i18n/navigation";
import { ZODIAC_PATHS } from "./ZodiacGlyph";

/**
 * Decorative zodiac wheel with one sign highlighted (dark theme).
 * Gold triangle links the signs of the same element (trine), teal square
 * links the signs of the same quality. Aries sits at 9 o'clock, counter-clockwise.
 */
const SIZE = 440;
const C = SIZE / 2;
const GOLD = "#e8b96a";
const TEAL = "#3fc1c9";
const LINE = "#c9b48a";

function pt(deg: number, r: number) {
  const a = ((180 - deg) * Math.PI) / 180;
  return { x: C + r * Math.cos(a), y: C - r * Math.sin(a) };
}

function sector(start: number, end: number, r1: number, r2: number) {
  const a = pt(start, r2);
  const b = pt(end, r2);
  const c = pt(end, r1);
  const d = pt(start, r1);
  // Increasing longitude runs clockwise on screen, so the outer arc uses sweep flag 1.
  return `M${a.x} ${a.y} A${r2} ${r2} 0 0 1 ${b.x} ${b.y} L${c.x} ${c.y} A${r1} ${r1} 0 0 0 ${d.x} ${d.y}Z`;
}

export function SignWheel({
  sign,
  names,
  centerLabel,
  title,
  className,
  hrefs,
}: {
  hrefs?: Record<Sign, string>;
  sign: Sign;
  names: Record<Sign, string>;
  centerLabel: string;
  title: string;
  className?: string;
}) {
  const idx = SIGNS.indexOf(sign);
  const rOuter = 205;
  const rName = 186;
  const rBand = 166;
  const rGlyph = 145;
  const rInner = 124;
  const rCore = 62;

  const sameElement = SIGNS.filter((s) => SIGN_INFO[s].element === SIGN_INFO[sign].element);
  const sameQuality = SIGNS.filter((_, i) => i % 3 === idx % 3);
  const poly = (list: Sign[]) =>
    list.map((s) => pt(SIGNS.indexOf(s) * 30 + 15, rInner - 2)).map((p) => `${p.x},${p.y}`).join(" ");

  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className={className} role="img" aria-label={title} fill="none">
      <defs>
        <radialGradient id="sw-core" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#1d2c55" />
          <stop offset="100%" stopColor="#0d1733" />
        </radialGradient>
        <filter id="sw-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* highlighted sector */}
      <path d={sector(idx * 30, idx * 30 + 30, rInner, rOuter)} fill={GOLD} fillOpacity="0.16" stroke={GOLD} strokeWidth="1.6" />

      {/* rings */}
      <circle cx={C} cy={C} r={rOuter + 6} stroke={LINE} strokeOpacity="0.35" strokeWidth="0.8" />
      <circle cx={C} cy={C} r={rOuter} stroke={LINE} strokeOpacity="0.8" strokeWidth="1.4" />
      <circle cx={C} cy={C} r={rBand} stroke={LINE} strokeOpacity="0.55" />
      <circle cx={C} cy={C} r={rInner} stroke={LINE} strokeOpacity="0.8" strokeWidth="1.2" />
      <circle cx={C} cy={C} r={rInner - 14} stroke={LINE} strokeOpacity="0.25" strokeDasharray="2 4" />

      {/* sectors: dividers, names, glyphs */}
      {SIGNS.map((s, i) => {
        const a = pt(i * 30, rInner);
        const b = pt(i * 30, rOuter);
        const n = pt(i * 30 + 15, rName);
        const g = pt(i * 30 + 15, rGlyph);
        const active = s === sign;
        const color = active ? GOLD : LINE;
        const body = (
          <>
            {hrefs && <path d={sector(i * 30, i * 30 + 30, rInner, rOuter)} fill="#ffffff" fillOpacity="0" className="sw-hit" />}
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={LINE} strokeOpacity="0.5" />
            <text
              x={n.x}
              y={n.y}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={active ? 14 : 12}
              fontWeight={active ? 700 : 500}
              fill={color}
              fillOpacity={active ? 1 : 0.85}
              style={{ fontFamily: "inherit" }}
            >
              {names[s]}
            </text>
            <g transform={`translate(${g.x - 12} ${g.y - 12})`} filter={active ? "url(#sw-glow)" : undefined}>
              <path d={ZODIAC_PATHS[s]} stroke={color} strokeWidth={active ? 2 : 1.5} strokeLinecap="round" strokeLinejoin="round" />
            </g>
          </>
        );
        return hrefs && !active ? (
          <Link key={s} href={hrefs[s]} aria-label={names[s]} className="cursor-pointer">
            {body}
          </Link>
        ) : (
          <g key={s}>{body}</g>
        );
      })}

      {/* aspect geometry */}
      <polygon points={poly(sameQuality)} stroke={TEAL} strokeOpacity="0.75" strokeWidth="1.2" />
      <polygon points={poly(sameElement)} stroke={GOLD} strokeWidth="1.6" fill={GOLD} fillOpacity="0.06" />
      {[...sameElement, ...sameQuality].map((s, i) => {
        const p = pt(SIGNS.indexOf(s) * 30 + 15, rInner - 2);
        return <circle key={`${s}-${i}`} cx={p.x} cy={p.y} r={s === sign ? 4.5 : 3} fill={s === sign ? GOLD : "#0d1733"} stroke={i < sameElement.length ? GOLD : TEAL} strokeWidth="1.2" />;
      })}

      {/* core */}
      <circle cx={C} cy={C} r={rCore} fill="url(#sw-core)" stroke={GOLD} strokeWidth="1.4" />
      <circle cx={C} cy={C} r={rCore - 7} stroke={GOLD} strokeOpacity="0.35" strokeDasharray="1 3" />
      <g transform={`translate(${C - 15} ${C - 36}) scale(1.25)`}>
        <path d={ZODIAC_PATHS[sign]} stroke={GOLD} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <text x={C} y={C + 12} textAnchor="middle" fontSize="18" fontWeight="700" fill="#f6e7c8" style={{ fontFamily: "inherit" }}>
        {names[sign]}
      </text>
      <text x={C} y={C + 32} textAnchor="middle" fontSize="10.5" fill="#cfd8ee" fillOpacity="0.75" style={{ fontFamily: "inherit" }}>
        {centerLabel}
      </text>
    </svg>
  );
}

/** Faint constellation sketches for the dark panels' background. */
export function Constellations({ className }: { className?: string }) {
  const groups = [
    [[30, 40], [62, 28], [90, 52], [118, 44], [104, 80]],
    [[380, 30], [410, 62], [446, 50], [470, 86]],
    [[24, 420], [56, 450], [40, 490], [88, 470]],
    [[420, 440], [452, 412], [486, 438], [470, 480], [430, 486]],
  ];
  return (
    <svg viewBox="0 0 520 520" preserveAspectRatio="none" className={className} aria-hidden="true">
      {groups.map((g, i) => (
        <g key={i} stroke="#9fb3e0" strokeOpacity="0.35" strokeWidth="0.8">
          <polyline points={g.map((p) => p.join(",")).join(" ")} fill="none" />
          {g.map(([x, y], j) => (
            <circle key={j} cx={x} cy={y} r={j % 2 ? 1.6 : 2.2} fill="#e8eefc" fillOpacity="0.8" stroke="none" />
          ))}
        </g>
      ))}
      {Array.from({ length: 26 }, (_, i) => (
        <circle key={`s${i}`} cx={(i * 197) % 520} cy={(i * 131 + 57) % 520} r={i % 3 ? 0.8 : 1.3} fill="#ffffff" fillOpacity={i % 4 ? 0.35 : 0.7} />
      ))}
    </svg>
  );
}
