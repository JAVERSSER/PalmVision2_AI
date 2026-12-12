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

/** Sun sign from a birth day and month (1-based month); the year doesn't matter. */
export function signFromDayMonth(day: number, month: number): Sign {
  return signFromDate(`2000-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`);
}

/**
 * For a birth date on the first or last day of a sign, the neighbouring sign it may
 * really belong to (the Sun's change of sign shifts by about a day between years).
 * Null when the date is safely inside one sign.
 */
export function cuspNeighbour(day: number, month: number): Sign | null {
  const sign = signFromDayMonth(day, month);
  const { start, end } = SIGN_INFO[sign];
  const i = SIGNS.indexOf(sign);
  if (start[0] === month && start[1] === day) return SIGNS[(i + 11) % 12];
  if (end[0] === month && end[1] === day) return SIGNS[(i + 1) % 12];
  return null;
}

/** Days in a month, allowing 29 February (birthdays only, no year). */
export function daysInMonth(month: number): number {
  return [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1] ?? 31;
}

export type Modality = "cardinal" | "fixed" | "mutable";
export type Polarity = "yang" | "yin";
export type TraitKey = "leadership" | "intellect" | "wealth" | "love";
export type RulerKey = "sun" | "moon" | "mercury" | "venus" | "mars" | "jupiter" | "saturn" | "uranus" | "neptune" | "pluto";

/** Weekday (0 = Sunday) traditionally tied to each ruling planet. */
const RULER_DAY: Record<RulerKey, number> = {
  sun: 0, moon: 1, mars: 2, mercury: 3, jupiter: 4, venus: 5, saturn: 6, uranus: 6, neptune: 4, pluto: 2,
};

const PROFILE: Record<Sign, { ruler: RulerKey; matches: [Sign, Sign, Sign]; traits: [number, number, number, number] }> = {
  aries: { ruler: "mars", matches: ["leo", "sagittarius", "gemini"], traits: [92, 70, 65, 72] },
  taurus: { ruler: "venus", matches: ["virgo", "capricorn", "cancer"], traits: [60, 68, 90, 80] },
  gemini: { ruler: "mercury", matches: ["libra", "aquarius", "aries"], traits: [62, 92, 66, 70] },
  cancer: { ruler: "moon", matches: ["scorpio", "pisces", "taurus"], traits: [55, 72, 70, 92] },
  leo: { ruler: "sun", matches: ["aries", "sagittarius", "libra"], traits: [95, 72, 78, 82] },
  virgo: { ruler: "mercury", matches: ["taurus", "capricorn", "cancer"], traits: [58, 90, 80, 64] },
  libra: { ruler: "venus", matches: ["gemini", "aquarius", "leo"], traits: [66, 80, 70, 90] },
  scorpio: { ruler: "pluto", matches: ["cancer", "pisces", "capricorn"], traits: [80, 84, 78, 86] },
  sagittarius: { ruler: "jupiter", matches: ["aries", "leo", "aquarius"], traits: [76, 86, 64, 70] },
  capricorn: { ruler: "saturn", matches: ["taurus", "virgo", "scorpio"], traits: [88, 82, 92, 60] },
  aquarius: { ruler: "uranus", matches: ["gemini", "libra", "sagittarius"], traits: [70, 94, 68, 62] },
  pisces: { ruler: "neptune", matches: ["cancer", "scorpio", "taurus"], traits: [50, 78, 60, 94] },
};

export const TRAIT_KEYS: TraitKey[] = ["leadership", "intellect", "wealth", "love"];

/** Static profile of a sign: quality, polarity, ruler, lucky weekday, best matches and trait scores (0–100). */
export function signProfile(sign: Sign) {
  const i = SIGNS.indexOf(sign);
  const p = PROFILE[sign];
  return {
    modality: (["cardinal", "fixed", "mutable"] as const)[i % 3] as Modality,
    polarity: (i % 2 === 0 ? "yang" : "yin") as Polarity,
    ruler: p.ruler,
    luckyDay: RULER_DAY[p.ruler],
    matches: p.matches,
    traits: Object.fromEntries(TRAIT_KEYS.map((k, j) => [k, p.traits[j]])) as Record<TraitKey, number>,
  };
}
