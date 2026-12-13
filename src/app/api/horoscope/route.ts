import { horoscopeWindow, pickDay } from "@/lib/dates";
import { horoscopeFor } from "@/lib/horoscopes";
import { allowPlaces } from "@/lib/ratelimit";
import { getClientIp, jsonError } from "@/lib/request";
import { skyForDay } from "@/lib/sky";
import { isSign } from "@/lib/zodiac";
import { isLocale } from "@/i18n/routing";

export const runtime = "nodejs";

/**
 * GET /api/horoscope?sign=leo&locale=km&date=YYYY-MM-DD
 * One sign's daily horoscope and that day's sky, as JSON: used by the Android app.
 * The date defaults to today (Cambodia time) and must be inside the allowed window.
 * Horoscopes are cached per day and language (lib/horoscopes), so only the first request
 * for a new day costs an AI call.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const sign = url.searchParams.get("sign") ?? "";
  const locale = url.searchParams.get("locale") ?? "en";
  if (!isSign(sign) || !isLocale(locale)) return jsonError("invalid_input");
  if (!(await allowPlaces(await getClientIp()))) return jsonError("rate_limited", 429);

  const date = pickDay(url.searchParams.get("date") ?? undefined);
  const row = await horoscopeFor(sign, locale, date);
  const { current, min, max } = horoscopeWindow();
  return Response.json({
    ok: true,
    sign,
    date,
    today: current,
    min,
    max,
    // Null while the AI couldn't write it: the app shows "check back shortly".
    horoscope: row?.content ?? null,
    sky: skyForDay(date),
  });
}
