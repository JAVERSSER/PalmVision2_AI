import { SIGNS } from "@/lib/zodiac";
import { ZODIAC_PATHS } from "./ZodiacGlyph";

/**
 * Birth-chart wheel: 12 sign sectors with glyphs, house cusps (if known),
 * and planet markers. With no planets it works as a decorative illustration.
 *
 * Orientation follows astrological convention: the Ascendant sits at 9 o'clock
 * and longitude increases counter-clockwise. Without an Ascendant, 0° Aries
 * is placed at 9 o'clock.
 */
export interface WheelPlanet {
  key: string;
  label: string; // short label, e.g. "Su"
  lon: number;
}

const SIZE = 400;
const C = SIZE / 2;

function point(lon: number, radius: number, ascLon: number) {
  // 180° puts the ascendant on the left; minus sign makes it counter-clockwise.
  const angle = ((180 - (lon - ascLon)) * Math.PI) / 180;
  return { x: C + radius * Math.cos(angle), y: C - radius * Math.sin(angle) };
}

export function ChartWheel({
  planets = [],
  ascendant,
  houseCusps,
  className,
  title,
  tone = "light",
}: {
  planets?: WheelPlanet[];
  ascendant?: number | null;
  houseCusps?: number[] | null;
  className?: string;
  title?: string;
  tone?: "light" | "dark";
}) {
  const asc = ascendant ?? 0;
  // Dark: gold on navy, like the zodiac sign and birth chart pages.
  const dark = tone === "dark";
  const stroke = dark ? "#e8b96a" : "#0e2f6b";
  const accent = dark ? "#f6e7c8" : "#ff6f91";
  const labelFill = dark ? "#f6e7c8" : stroke;
  const rOuter = 190;
  const rSigns = 158;
  const rInner = 128;
  const rPlanets = 104;

  // Spread planets that sit close together so their labels don't overlap.
  const placed = [...planets]
    .sort((a, b) => a.lon - b.lon)
    .map((p, i, arr) => {
      const prev = arr[i - 1];
      const tight = prev && Math.abs(p.lon - prev.lon) < 8;
      return { ...p, radius: tight && i % 2 === 1 ? rPlanets - 24 : rPlanets };
    });

  return (
    <svg
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      className={className}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      fill="none"
    >
      <circle cx={C} cy={C} r={rOuter} stroke={stroke} strokeWidth="1.5" />
      <circle cx={C} cy={C} r={rInner} stroke={stroke} strokeWidth="1" opacity="0.6" />
      <circle cx={C} cy={C} r={40} stroke={stroke} strokeWidth="0.8" opacity="0.35" />

      {/* sign boundaries + glyphs */}
      {SIGNS.map((sign, i) => {
        const start = i * 30;
        const a = point(start, rInner, asc);
        const b = point(start, rOuter, asc);
        const g = point(start + 15, rSigns + 1, asc);
        return (
          <g key={sign}>
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={stroke} strokeWidth="1" opacity="0.6" />
            <g transform={`translate(${g.x - 11} ${g.y - 11}) scale(0.92)`}>
              <path d={ZODIAC_PATHS[sign]} stroke={stroke} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            </g>
          </g>
        );
      })}

      {/* house cusps */}
      {houseCusps?.map((cusp, i) => {
        const a = point(cusp, 40, asc);
        const b = point(cusp, rInner, asc);
        const isAngle = i === 0 || i === 3 || i === 6 || i === 9;
        return (
          <line
            key={i}
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke={isAngle ? accent : stroke}
            strokeWidth={isAngle ? 1.6 : 0.8}
            opacity={isAngle ? 0.9 : 0.4}
          />
        );
      })}

      {/* planets */}
      {placed.map((p) => {
        const dot = point(p.lon, rInner - 6, asc);
        const label = point(p.lon, p.radius, asc);
        return (
          <g key={p.key}>
            <circle cx={dot.x} cy={dot.y} r="3.5" fill={accent} style={dark ? { filter: "drop-shadow(0 0 3px #e8b96a)" } : undefined} />
            <text
              x={label.x}
              y={label.y}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="13"
              fontWeight="600"
              fill={labelFill}
              fontFamily="var(--font-figtree), system-ui, sans-serif"
            >
              {p.label}
            </text>
          </g>
        );
      })}

      {/* ascendant marker */}
      {ascendant != null && (
        <text x={C - rInner + 6} y={C - 9} textAnchor="start" fontSize="11" fontWeight="700" fill={accent}>
          AC
        </text>
      )}
    </svg>
  );
}
