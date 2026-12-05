import type { Sign } from "@/lib/zodiac";

/**
 * Hand-drawn line glyphs for the 12 signs (24×24 grid).
 * Drawn as SVG paths, never emoji, so they render identically everywhere.
 */
export const GLYPHS: Record<Sign, string> = {
  aries: "M12 21V10 M12 10C12 5.5 9.5 3 7 3S3 5 3 7.5 4.5 11 6.5 11 M12 10c0-4.5 2.5-7 5-7s4 2 4 4.5-1.5 3.5-3.5 3.5",
  taurus: "M4 3.5c1.6 3.2 4.5 5 8 5s6.4-1.8 8-5 M17 15a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z",
  gemini: "M4.5 4c4.5 1.7 10.5 1.7 15 0 M4.5 20c4.5-1.7 10.5-1.7 15 0 M9 5.2v13.6 M15 5.2v13.6",
  cancer:
    "M9.5 8.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z M4.5 8.5C5 5 8.2 3.5 12 3.5s6.6 1.5 7.5 4 M14.5 15.5a2.5 2.5 0 1 0 5 0 2.5 2.5 0 0 0-5 0Z M19.5 15.5c-.5 3.5-3.7 5-7.5 5s-6.6-1.5-7.5-4",
  leo: "M10 15a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z M10 15c0-4-1.5-6-1.5-8a4 4 0 0 1 8 0c0 4-3.5 6.5-3.5 10.5a2.5 2.5 0 0 0 5 0",
  virgo: "M3 5.5c1-1 2.2-1 3 0V18 M6 8c.8-2.3 4-2.3 4 0v10 M10 8c.8-2.3 4-2.3 4 0v8.5c0 2 1 3.5 3 3.5 M14 15c1.8-3 5.5-3.2 6-1 .5 2-2.5 4.5-6 6.5",
  libra: "M3 20h18 M3 16h5.5a4.5 4.5 0 1 1 7 0H21",
  scorpio: "M3 5.5c1-1 2.2-1 3 0V18 M6 8c.8-2.3 4-2.3 4 0v10 M10 8c.8-2.3 4-2.3 4 0v10c0 1.2.8 2 2 2h4 M18 17.5l2.5 2.5-2.5 2.5",
  sagittarius: "M4 20 20 4 M12.5 4H20v7.5 M7 11.5l5.5 5.5",
  capricorn: "M3 5.5c1.6 0 3 1.6 3 4V18 M6 10c0-3 1.6-5 3.5-5S13 7 13 10v4.5c0 3 1.5 5.5 4 5.5a3 3 0 1 0 0-6c-1.8 0-3 1.2-4 3",
  aquarius: "M3 10.5l3-3 3 3 3-3 3 3 3-3 3 3 M3 17.5l3-3 3 3 3-3 3 3 3-3 3 3",
  pisces: "M5.5 3c4 4.5 4 13.5 0 18 M18.5 3c-4 4.5-4 13.5 0 18 M4 12h16",
};

export function ZodiacGlyph({ sign, className, title }: { sign: Sign; className?: string; title?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <path d={GLYPHS[sign]} />
    </svg>
  );
}

/** Raw path data, for embedding inside other SVGs (chart wheel, OG images). */
export const ZODIAC_PATHS = GLYPHS;
