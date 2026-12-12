import "server-only";
import { DateTime } from "luxon";
import sweph from "sweph";
import { signFromLongitude, type Sign } from "./zodiac";

/**
 * Birth chart calculation with the Swiss Ephemeris.
 * Uses the built-in Moshier ephemeris (SEFLG_MOSEPH), so no data files are needed
 * on Vercel; precision is well under one arc-second for planets, far beyond
 * what sign/house placement needs.
 */

const PLANETS = [
  ["sun", 0], ["moon", 1], ["mercury", 2], ["venus", 3], ["mars", 4],
  ["jupiter", 5], ["saturn", 6], ["uranus", 7], ["neptune", 8], ["pluto", 9],
] as const;

export type PlanetKey = (typeof PLANETS)[number][0];

export interface BirthInput {
  birthDate: string; // YYYY-MM-DD
  birthTime?: string | null; // HH:mm local
  timeUnknown: boolean;
  lat?: number | null;
  lng?: number | null;
  timezone?: string | null; // IANA
}

export interface PlanetPosition {
  key: PlanetKey;
  lon: number;
  sign: Sign;
  retrograde: boolean;
  house: number | null;
}

export interface ChartData {
  utc: string;
  timeUnknown: boolean;
  planets: PlanetPosition[];
  ascendant: { lon: number; sign: Sign } | null;
  midheaven: { lon: number; sign: Sign } | null;
  houseCusps: number[] | null;
  sun: Sign;
  moon: Sign;
  rising: Sign | null;
  /** True when the Moon changes sign during the birth day and time is unknown. */
  moonUncertain: boolean;
}

/** Converts local birth date/time at a place to a UTC Julian day. */
function toJulianDay(input: BirthInput, timeOverride?: string): { jd: number; utc: DateTime } {
  const time = timeOverride ?? (input.timeUnknown || !input.birthTime ? "12:00" : input.birthTime);
  const zone = input.timezone || "UTC";
  const local = DateTime.fromISO(`${input.birthDate}T${time}`, { zone });
  if (!local.isValid) throw new Error(`Invalid birth date/time: ${local.invalidReason}`);
  const utc = local.toUTC();
  const hour = utc.hour + utc.minute / 60 + utc.second / 3600;
  const jd = sweph.julday(utc.year, utc.month, utc.day, hour, sweph.constants.SE_GREG_CAL);
  return { jd, utc };
}

function planetLongitude(jd: number, id: number): { lon: number; speed: number } {
  const flags = sweph.constants.SEFLG_MOSEPH | sweph.constants.SEFLG_SPEED;
  const result = sweph.calc_ut(jd, id, flags);
  if (result.error && result.flag < 0) throw new Error(`Ephemeris error: ${result.error}`);
  return { lon: result.data[0], speed: result.data[3] };
}

/** House number (1–12) for a longitude given 12 cusps. */
function houseOf(lon: number, cusps: number[]): number {
  for (let i = 0; i < 12; i++) {
    const start = cusps[i];
    const end = cusps[(i + 1) % 12];
    const span = (end - start + 360) % 360;
    if ((lon - start + 360) % 360 < span) return i + 1;
  }
  return 1;
}

export function computeChart(input: BirthInput): ChartData {
  const { jd, utc } = toJulianDay(input);
  const knowsPlace = input.lat != null && input.lng != null;
  const knowsTime = !input.timeUnknown && !!input.birthTime;

  // Ascendant and houses need both an exact time and a place (Placidus houses).
  let cusps: number[] | null = null;
  let ascendant: ChartData["ascendant"] = null;
  let midheaven: ChartData["midheaven"] = null;
  if (knowsTime && knowsPlace) {
    // Placidus is undefined near the poles (|lat| > ~66°); fall back to whole-sign houses.
    let h = sweph.houses(jd, input.lat!, input.lng!, "P");
    if (h.flag < 0) h = sweph.houses(jd, input.lat!, input.lng!, "W");
    cusps = h.data.houses.slice(0, 12);
    const [asc, mc] = h.data.points;
    ascendant = { lon: asc, sign: signFromLongitude(asc) };
    midheaven = { lon: mc, sign: signFromLongitude(mc) };
  }

  const planets: PlanetPosition[] = PLANETS.map(([key, id]) => {
    const { lon, speed } = planetLongitude(jd, id);
    return {
      key,
      lon,
      sign: signFromLongitude(lon),
      retrograde: speed < 0,
      house: cusps ? houseOf(lon, cusps) : null,
    };
  });

  // Without a birth time the Moon (moves ~13°/day) may change sign that day.
  let moonUncertain = false;
  if (!knowsTime) {
    const early = planetLongitude(toJulianDay(input, "00:00").jd, 1).lon;
    const late = planetLongitude(toJulianDay(input, "23:59").jd, 1).lon;
    moonUncertain = signFromLongitude(early) !== signFromLongitude(late);
  }

  return {
    utc: utc.toISO()!,
    timeUnknown: !knowsTime,
    planets,
    ascendant,
    midheaven,
    houseCusps: cusps,
    sun: planets[0].sign,
    moon: planets[1].sign,
    rising: ascendant?.sign ?? null,
    moonUncertain,
  };
}

export const PLANET_KEYS = PLANETS.map(([key]) => key) as PlanetKey[];

/** Geocentric ecliptic longitude (degrees) and daily speed of one planet at a UTC instant. */
export function planetAt(utc: DateTime, key: PlanetKey): { lon: number; speed: number } {
  const u = utc.toUTC();
  const hour = u.hour + u.minute / 60 + u.second / 3600;
  const jd = sweph.julday(u.year, u.month, u.day, hour, sweph.constants.SE_GREG_CAL);
  const id = PLANETS.find(([k]) => k === key)![1];
  return planetLongitude(jd, id);
}
