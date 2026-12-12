import "server-only";
import { DateTime } from "luxon";
import { PLANET_KEYS, planetAt, type PlanetKey } from "./astro";
import { SERVICE_ZONE } from "./dates";
import { signFromLongitude, type Sign } from "./zodiac";

/**
 * "Today's sky" facts computed straight from the ephemeris (no AI): Moon sign and
 * phase, and retrograde planets. All times are Cambodia time.
 */

export type MoonPhase =
  | "new" | "waxingCrescent" | "firstQuarter" | "waxingGibbous"
  | "full" | "waningGibbous" | "lastQuarter" | "waningCrescent";

export interface DaySky {
  moonSign: Sign;
  phase: MoonPhase;
  /** 0–100, share of the Moon's disc that is lit. */
  illumination: number;
  /** Sun–Moon elongation in degrees (0 new, 180 full), for drawing the Moon. */
  elongation: number;
  retrogrades: PlanetKey[];
  /** Set when the Moon changes sign during the day. */
  moonIngress: { sign: Sign; time: string } | null;
}

// Retrogrades worth showing: the Sun and Moon never go retrograde.
const MOVERS = PLANET_KEYS.filter((k) => k !== "sun" && k !== "moon");
const norm = (deg: number) => ((deg % 360) + 360) % 360;

function elongationAt(t: DateTime): number {
  return norm(planetAt(t, "moon").lon - planetAt(t, "sun").lon);
}

function phaseOf(elong: number): MoonPhase {
  // Principal phases get a ±6° band (about half a day either side).
  if (elong < 6 || elong >= 354) return "new";
  if (elong < 84) return "waxingCrescent";
  if (elong < 96) return "firstQuarter";
  if (elong < 174) return "waxingGibbous";
  if (elong < 186) return "full";
  if (elong < 264) return "waningGibbous";
  if (elong < 276) return "lastQuarter";
  return "waningCrescent";
}

/** The sky on one calendar day (Cambodia time), sampled at 05:00 like the daily horoscope. */
export function skyForDay(date: string): DaySky {
  const at = DateTime.fromISO(`${date}T05:00`, { zone: SERVICE_ZONE });
  const elongation = elongationAt(at);
  const moonSign = signFromLongitude(planetAt(at, "moon").lon);

  // The Moon changes sign roughly every 2.5 days; look for a change during this day.
  let moonIngress: DaySky["moonIngress"] = null;
  const dayStart = DateTime.fromISO(`${date}T00:00`, { zone: SERVICE_ZONE });
  let prev = signFromLongitude(planetAt(dayStart, "moon").lon);
  for (let m = 30; m <= 24 * 60; m += 30) {
    const t = dayStart.plus({ minutes: m });
    const s = signFromLongitude(planetAt(t, "moon").lon);
    if (s !== prev) {
      moonIngress = { sign: s, time: t.toFormat("HH:mm") };
      break;
    }
    prev = s;
  }

  return {
    moonSign,
    phase: phaseOf(elongation),
    illumination: Math.round(((1 - Math.cos((elongation * Math.PI) / 180)) / 2) * 100),
    elongation,
    retrogrades: MOVERS.filter((k) => planetAt(at, k).speed < 0),
    moonIngress,
  };
}
