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
