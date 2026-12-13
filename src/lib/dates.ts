import { DateTime } from "luxon";

/** The service's "today" is the calendar date in Cambodia (UTC+7). */
export const SERVICE_ZONE = "Asia/Phnom_Penh";

export function todayInServiceZone(): string {
  return DateTime.now().setZone(SERVICE_ZONE).toISODate()!;
}

/** A YYYY-MM-DD string as a Date for Prisma @db.Date columns. */
export function dbDate(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00.000Z`);
}

/**
 * How many days back and ahead a horoscope can be requested.
 * Each new day costs one AI call per language, so the window stays small.
 */
export const HOROSCOPE_RANGE = { back: 365, ahead: 365 };

function serviceNow(): DateTime {
  return DateTime.now().setZone(SERVICE_ZONE).startOf("day");
}

/** Move a YYYY-MM-DD date by whole days. */
export function shiftDay(date: string, by: number): string {
  return DateTime.fromISO(date, { zone: SERVICE_ZONE }).plus({ days: by }).toISODate()!;
}

/** Today and the first/last day a horoscope can be requested for. */
export function horoscopeWindow(): { current: string; min: string; max: string } {
  const current = serviceNow().toISODate()!;
  return { current, min: shiftDay(current, -HOROSCOPE_RANGE.back), max: shiftDay(current, HOROSCOPE_RANGE.ahead) };
}

/** A requested YYYY-MM-DD date if valid and inside the window; otherwise today. */
export function pickDay(requested: string | undefined): string {
  const { current, min, max } = horoscopeWindow();
  if (!requested || !/^\d{4}-\d{2}-\d{2}$/.test(requested)) return current;
  if (!DateTime.fromISO(requested, { zone: SERVICE_ZONE }).isValid) return current;
  return requested < min || requested > max ? current : requested;
}
