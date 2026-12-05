import type { ChartData } from "./astro";
import { formatDegree } from "./zodiac";

/** Compact, model-friendly description of a chart (for prompts). */
export function chartForPrompt(chart: ChartData) {
  return {
    timeUnknown: chart.timeUnknown,
    sun: chart.sun,
    moon: chart.moon,
    moonSignUncertain: chart.moonUncertain,
    rising: chart.rising,
    midheaven: chart.midheaven?.sign ?? null,
    planets: chart.planets.map((p) => ({
      planet: p.key,
      sign: p.sign,
      degree: formatDegree(p.lon),
      house: p.house,
      retrograde: p.retrograde,
    })),
  };
}
