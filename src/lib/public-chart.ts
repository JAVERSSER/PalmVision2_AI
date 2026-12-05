import type { ChartData } from "./astro";
import type { PublicChart } from "./chart-types";

/** Strips server-only fields from a computed chart before sending it to the browser. */
export function toPublicChart(chart: ChartData): PublicChart {
  return {
    sun: chart.sun,
    moon: chart.moon,
    rising: chart.rising,
    moonUncertain: chart.moonUncertain,
    ascendant: chart.ascendant?.lon ?? null,
    houseCusps: chart.houseCusps,
    planets: chart.planets.map((p) => ({ key: p.key, lon: p.lon, sign: p.sign, retrograde: p.retrograde, house: p.house })),
  };
}
