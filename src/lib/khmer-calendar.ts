import { format, fromGregorian } from "@/vendor/momentkh";

/** Animal years in Khmer order, starting at Rat (index 0). */
export const ANIMAL_EMOJI = ["🐀", "🐂", "🐅", "🐇", "🐉", "🐍", "🐎", "🐐", "🐒", "🐓", "🐕", "🐖"] as const;

export interface KhmerBirth {
  /** Full Khmer lunar date, e.g. "ថ្ងៃសុក្រ ៥កើត ខែស្រាពណ៍ ឆ្នាំច អដ្ឋស័ក ពុទ្ធសករាជ ២៥៥០". */
  lunarDate: string;
  animalIndex: number;
  animalName: string;
  sakName: string;
  beYear: number;
  weekdayName: string;
  day: number;
  moonPhaseName: string;
  monthName: string;
}

/**
 * Khmer lunar calendar info for a birth date ("YYYY-MM-DD") and optional time ("HH:MM").
 * The animal year turns at Khmer New Year (mid-April), which is why the time matters.
 * Returns null if the date cannot be converted.
 */
export function khmerBirth(date: string, time?: string | null): KhmerBirth | null {
  const [y, m, d] = date.split("-").map(Number);
  const [h, min] = (time || "12:00").split(":").map(Number);
  if (!y || !m || !d) return null;
  try {
    const kh = fromGregorian(y, m, d, h || 0, min || 0, 0);
    const k = kh.khmer;
    return {
      lunarDate: format(kh),
      animalIndex: k.animalYear,
      animalName: k.animalYearName,
      sakName: k.sakName,
      beYear: k.beYear,
      weekdayName: k.dayOfWeekName,
      day: k.day,
      moonPhaseName: k.moonPhaseName,
      monthName: k.monthName,
    };
  } catch {
    return null;
  }
}
