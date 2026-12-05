/**
 * Zodiac reference data, safe to import on client and server.
 * Display names live in messages/*.json under "zodiac.<slug>".
 */
export const SIGNS = [
  "aries", "taurus", "gemini", "cancer", "leo", "virgo",
  "libra", "scorpio", "sagittarius", "capricorn", "aquarius", "pisces",
] as const;

export type Sign = (typeof SIGNS)[number];
export type Element = "fire" | "earth" | "air" | "water";

export const SIGN_INFO: Record<Sign, { element: Element; start: [number, number]; end: [number, number] }> = {
  aries: { element: "fire", start: [3, 21], end: [4, 19] },
  taurus: { element: "earth", start: [4, 20], end: [5, 20] },
  gemini: { element: "air", start: [5, 21], end: [6, 20] },
  cancer: { element: "water", start: [6, 21], end: [7, 22] },
  leo: { element: "fire", start: [7, 23], end: [8, 22] },
  virgo: { element: "earth", start: [8, 23], end: [9, 22] },
  libra: { element: "air", start: [9, 23], end: [10, 22] },
  scorpio: { element: "water", start: [10, 23], end: [11, 21] },
  sagittarius: { element: "fire", start: [11, 22], end: [12, 21] },
  capricorn: { element: "earth", start: [12, 22], end: [1, 19] },
  aquarius: { element: "air", start: [1, 20], end: [2, 18] },
  pisces: { element: "water", start: [2, 19], end: [3, 20] },
};

export function isSign(value: string): value is Sign {
  return (SIGNS as readonly string[]).includes(value);
}

/** Sign for an ecliptic longitude in degrees (0° = 0° Aries). */
export function signFromLongitude(lon: number): Sign {
  const normalized = ((lon % 360) + 360) % 360;
  return SIGNS[Math.floor(normalized / 30)];
}

/** Degree within the sign, e.g. 15.4 → "15°24′". */
export function formatDegree(lon: number): string {
  const within = (((lon % 360) + 360) % 360) % 30;
  const deg = Math.floor(within);
  const min = Math.floor((within - deg) * 60);
  return `${deg}°${String(min).padStart(2, "0")}′`;
}

/** Sun sign from a calendar date (tropical date ranges; cusp days may vary by year). */
export function signFromDate(isoDate: string): Sign {
  const [, m, d] = isoDate.split("-").map(Number);
  const value = m * 100 + d;
  for (const sign of SIGNS) {
    const { start, end } = SIGN_INFO[sign];
    const s = start[0] * 100 + start[1];
    const e = end[0] * 100 + end[1];
    if (s <= e ? value >= s && value <= e : value >= s || value <= e) return sign;
  }
  return "capricorn";
}
