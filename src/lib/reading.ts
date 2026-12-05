import "server-only";
import type { ChartData } from "./astro";
import { chartForPrompt } from "./chart-summary";
import type { PalmAnalysis } from "./ai-schemas";
import { resolvePlace } from "./places";
import type { BirthFields } from "./schemas";

/**
 * Shared steps for every reading request. Nothing is stored: each request
 * resolves its inputs, asks Claude for the full reading and returns it to the
 * browser, which shows it and can turn it into a PDF.
 */

export interface ResolvedBirth {
  birthDate: string;
  birthTime: string | null;
  timeUnknown: boolean;
  birthPlace: string | null;
  lat: number | null;
  lng: number | null;
  timezone: string | null;
}

export class PlaceNotFoundError extends Error {}

/** Looks up coordinates and time zone for the chosen city (if any). */
export async function resolveBirth(birth: BirthFields): Promise<ResolvedBirth> {
  const base = {
    birthDate: birth.birthDate,
    birthTime: birth.timeUnknown ? null : (birth.birthTime ?? null),
    timeUnknown: birth.timeUnknown,
  };
  if (!birth.placeId) {
    return { ...base, birthPlace: birth.placeLabel ?? null, lat: null, lng: null, timezone: null };
  }
  try {
    const place = await resolvePlace(birth.placeId, `${birth.birthDate}T12:00:00Z`);
    return { ...base, birthPlace: place.name, lat: place.lat, lng: place.lng, timezone: place.timezone };
  } catch (err) {
    console.error("Place lookup failed", err);
    throw new PlaceNotFoundError();
  }
}

/** Prompt data for a palm reading, optionally combined with a birth chart. */
export function palmPromptData(hand: string, palm: PalmAnalysis, chart: ChartData | null) {
  return {
    hand,
    handShape: palm.handShape,
    lines: palm.lines,
    mounts: palm.mounts,
    ...(chart ? { birthChart: chartForPrompt(chart) } : {}),
  };
}

/** Prompt data for a birth chart reading. */
export function chartPromptData(chart: ChartData, name: string | null, birthPlace: string | null) {
  return { name, birthPlace, birthChart: chartForPrompt(chart) };
}
