import "server-only";
import { unstable_cache } from "next/cache";
import { computeChart } from "./astro";
import { chartForPrompt } from "./chart-summary";
import { writeDailyHoroscopes } from "./claude";
import { SERVICE_ZONE, todayInServiceZone } from "./dates";
import type { HoroscopeContent } from "./ai-schemas";
import type { Sign } from "./zodiac";
import type { Locale } from "@/i18n/routing";

/**
 * Daily horoscopes without a database: the first visit of the day writes all
 * 12 signs for that language from today's real planet positions, and Next.js
 * keeps the result in its data cache for the rest of the day. The date is part
 * of the cache key, so a new day automatically gets fresh horoscopes.
 */
const dailySet = unstable_cache(
  async (date: string, locale: Locale) => {
    // Sky at 05:00 Cambodia time, the factual basis for every sign.
    const sky = chartForPrompt(computeChart({ birthDate: date, birthTime: "05:00", timeUnknown: false, timezone: SERVICE_ZONE }));
    const set = await writeDailyHoroscopes({ date, locale, sky });
    return set.signs.map(({ sign, ...content }) => ({
      sign,
      content: { ...content, luckyNumber: Math.min(99, Math.max(1, content.luckyNumber)) },
    }));
  },
  ["daily-horoscopes-v1"],
  { revalidate: 60 * 60 * 26 },
);

/** Today's horoscope for one sign, or null if it couldn't be written. */
export async function todaysHoroscope(sign: Sign, locale: Locale): Promise<{ date: string; content: HoroscopeContent } | null> {
  const date = todayInServiceZone();
  try {
    const entry = (await dailySet(date, locale)).find((e) => e.sign === sign);
    return entry ? { date, content: entry.content } : null;
  } catch (err) {
    console.error("Horoscope generation failed", err);
    return null;
  }
}
