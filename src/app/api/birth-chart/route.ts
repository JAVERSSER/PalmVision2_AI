import { computeChart } from "@/lib/astro";
import { writeFullReading } from "@/lib/claude";
import { toPublicChart } from "@/lib/public-chart";
import { chartPromptData, PlaceNotFoundError, resolveBirth } from "@/lib/reading";
import { canStartReading, consumeReading } from "@/lib/ratelimit";
import { getClientIp, jsonError } from "@/lib/request";
import { birthChartRequestSchema } from "@/lib/schemas";
import { verifyCaptcha } from "@/lib/turnstile";

// The full reading is written inside this request (the AI may take a few minutes).
export const maxDuration = 300;
export const runtime = "nodejs";

/**
 * POST /api/birth-chart
 * Calculates the chart (Swiss Ephemeris), writes the full report and returns
 * both: the chart for the wheel + big three, the report for preview and PDF.
 * Nothing is stored.
 */
export async function POST(req: Request) {
  const parsed = birthChartRequestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError("invalid_input");
  const input = parsed.data;
  const ip = await getClientIp();

  if (!(await verifyCaptcha(input.captchaToken, ip))) return jsonError("captcha_failed", 403);
  if (!(await canStartReading(ip))) return jsonError("rate_limited", 429);

  let birth;
  try {
    birth = await resolveBirth(input.birth);
  } catch (err) {
    return jsonError(err instanceof PlaceNotFoundError ? "place_not_found" : "generic");
  }

  const chart = computeChart(birth);
  if (!(await consumeReading(ip))) return jsonError("rate_limited", 429);

  try {
    const reading = await writeFullReading({
      kind: "BIRTH_CHART",
      locale: input.locale,
      data: chartPromptData(chart, input.name || null, null),
    });
    return Response.json({ ok: true, type: "BIRTH_CHART", chart: toPublicChart(chart), reading });
  } catch (err) {
    console.error("Birth chart reading failed", err);
    return jsonError("ai_unavailable", 503);
  }
}
