import "server-only";
import { unstable_cache } from "next/cache";
import { computeChart } from "./astro";
import { chartForPrompt } from "./chart-summary";
import { writeDailyHoroscopes } from "./claude";
import { SERVICE_ZONE, todayInServiceZone } from "./dates";
import { skyForDay } from "./sky";
import type { DailyHoroscopeSet, HoroscopeContent } from "./ai-schemas";
import type { Sign } from "./zodiac";
import type { Locale } from "@/i18n/routing";

/**
 * Horoscopes without a database: the first visit for a day writes all 12 signs
 * for that language from the real planet positions, and Next.js keeps the result
 * in its data cache. The date is part of the cache key, so each new day
 * automatically gets fresh horoscopes.
 */

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(n)));

function tidy(set: DailyHoroscopeSet) {
  return set.signs.map(({ sign, ...content }) => ({
    sign,
    content: {
      ...content,
      luckyNumber: clamp(content.luckyNumber, 1, 99),
      luckyColor: { name: content.luckyColor.name, hex: /^#[0-9a-f]{6}$/i.test(content.luckyColor.hex) ? content.luckyColor.hex : "#e8b96a" },
      dos: content.dos.slice(0, 3),
      donts: content.donts.slice(0, 3),
      ratings: {
        love: clamp(content.ratings.love, 1, 5),
        career: clamp(content.ratings.career, 1, 5),
        health: clamp(content.ratings.health, 1, 5),
        money: clamp(content.ratings.money, 1, 5),
      },
    },
  }));
}

/** Sky at 05:00 Cambodia time: the factual basis for every sign. */
function skyAt(date: string) {
  return chartForPrompt(computeChart({ birthDate: date, birthTime: "05:00", timeUnknown: false, timezone: SERVICE_ZONE }));
}

const dailySet = unstable_cache(
  async (date: string, locale: Locale) => {
    const sky = { ...skyAt(date), moonToday: skyForDay(date) };
    return tidy(await writeDailyHoroscopes({ date, locale, sky }));
  },
  ["daily-horoscopes-v3"],
  // Kept until evicted: a day's sky never changes, so re-writing it would only cost another AI call.
  { revalidate: false },
);

export type HoroscopeRow = { date: string; content: HoroscopeContent };

/** Today's horoscope for one sign, or null if it couldn't be written. */
export function todaysHoroscope(sign: Sign, locale: Locale) {
  return horoscopeFor(sign, locale, todayInServiceZone());
}

/**
 * The horoscope for one sign for a day (YYYY-MM-DD), or null if it couldn't be written.
 * Callers must keep `date` inside the allowed window (see pickDay in lib/dates).
 */
export async function horoscopeFor(sign: Sign, locale: Locale, date: string): Promise<HoroscopeRow | null> {
  try {
    const entry = (await dailySet(date, locale)).find((e) => e.sign === sign);
    return entry ? { date, content: entry.content } : null;
  } catch (err) {
    console.error(`Horoscope generation failed (${date})`, err);
    return null;
  }
}
