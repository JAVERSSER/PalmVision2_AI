/**
 * Line-art open palm with the four main lines glowing.
 * Pure SVG, no client JS. `highlight` dims every line except one.
 */
type LineKey = "heart" | "head" | "life" | "fate";

/** Hand outline: thumb on the left, four fingers, wrist at the bottom. */
export const PALM_OUTLINE =
  "M104 392 C101 352 95 322 86 292 C72 264 54 238 38 210 C28 192 31 172 47 171 C59 170 68 182 78 198 C88 214 94 224 100 228 " +
  "L98 122 C97 99 124 97 124 121 L126 196 L131 94 C131 69 159 69 159 94 L161 194 L169 106 C170 83 197 85 195 109 L191 204 " +
  "L206 142 C210 121 234 125 230 147 L216 240 C210 282 207 322 205 352 C204 372 205 384 207 392";

export const PALM_LINES: Record<LineKey, { d: string; color: string }> = {
  heart: { d: "M214 238 C182 222 142 220 112 212", color: "#ff6f91" },
  head: { d: "M101 242 C132 254 168 266 198 292", color: "#cfe0ff" },
  life: { d: "M103 236 C134 272 136 322 120 374", color: "#ffe1e9" },
  fate: { d: "M154 384 C155 334 157 284 160 232", color: "#ffffff" },
};

export function PalmIllustration({
  className,
  highlight,
  title,
}: {
  className?: string;
  highlight?: LineKey;
  title?: string;
}) {
  return (
    <svg
      viewBox="0 0 260 410"
      className={className}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      fill="none"
    >
      <defs>
        <filter id="palm-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <path d={PALM_OUTLINE} stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" opacity="0.85" />
      {/* small crease details on the fingers */}
      <g stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.35">
        <path d="M104 150 h14 M137 140 h16 M175 150 h14 M210 175 h12" />
      </g>
      {(Object.keys(PALM_LINES) as LineKey[]).map((key) => (
        <path
          key={key}
          d={PALM_LINES[key].d}
          stroke={PALM_LINES[key].color}
          strokeWidth="3.5"
          strokeLinecap="round"
          filter="url(#palm-glow)"
          opacity={highlight && highlight !== key ? 0.25 : 1}
        />
      ))}
      {/* sparkle points */}
      <g fill="#ffe1e9">
        <circle cx="30" cy="60" r="2" />
        <circle cx="236" cy="70" r="1.6" />
        <circle cx="244" cy="300" r="2.2" />
        <circle cx="20" cy="330" r="1.4" />
      </g>
    </svg>
  );
}
