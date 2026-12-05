import type { Sign } from "./zodiac";

/** Chart data returned to the browser (subset of ChartData in astro.ts). */
export interface PublicChart {
  sun: Sign;
  moon: Sign;
  rising: Sign | null;
  moonUncertain: boolean;
  ascendant: number | null;
  houseCusps: number[] | null;
  planets: { key: string; lon: number; sign: Sign; retrograde: boolean; house: number | null }[];
}

/** Two-letter wheel labels for each planet. */
export const PLANET_ABBR: Record<string, string> = {
  sun: "Su", moon: "Mo", mercury: "Me", venus: "Ve", mars: "Ma",
  jupiter: "Ju", saturn: "Sa", uranus: "Ur", neptune: "Ne", pluto: "Pl",
};
