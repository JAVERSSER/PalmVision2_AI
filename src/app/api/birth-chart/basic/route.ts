import { z } from "zod";
import { computeChart } from "@/lib/astro";
import { khmerBirth } from "@/lib/khmer-calendar";
import { toPublicChart } from "@/lib/public-chart";
import { PlaceNotFoundError, resolveBirth } from "@/lib/reading";
import { allowPlaces } from "@/lib/ratelimit";
import { getClientIp, jsonError } from "@/lib/request";
import { birthSchema } from "@/lib/schemas";

export const runtime = "nodejs";

const requestSchema = z.object({ birth: birthSchema });

/**
 * POST /api/birth-chart/basic
 * Chart only (Swiss Ephemeris), no AI reading: used by the Khmer zodiac page.
 * Also returns the Khmer lunar calendar date, which the Android app can't work out itself
 * (the website computes it in the browser). Nothing is stored.
 */
export async function POST(req: Request) {
  const parsed = requestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError("invalid_input");
  if (!(await allowPlaces(await getClientIp()))) return jsonError("rate_limited", 429);

  let birth;
  try {
    birth = await resolveBirth(parsed.data.birth);
  } catch (err) {
    return jsonError(err instanceof PlaceNotFoundError ? "place_not_found" : "generic");
  }

  try {
    return Response.json({
      ok: true,
      chart: toPublicChart(computeChart(birth)),
      khmer: khmerBirth(parsed.data.birth.birthDate, null),
    });
  } catch (err) {
    console.error("Basic chart failed", err);
    return jsonError("generic", 500);
  }
}
