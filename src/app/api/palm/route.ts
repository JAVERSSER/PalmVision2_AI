import { computeChart } from "@/lib/astro";
import { analyzePalm, writeFullReading } from "@/lib/claude";
import { palmProblem } from "@/lib/ai-errors";
import { palmPromptData, PlaceNotFoundError, resolveBirth } from "@/lib/reading";
import { canStartReading, consumeReading } from "@/lib/ratelimit";
import { getClientIp, jsonError } from "@/lib/request";
import { palmRequestSchema } from "@/lib/schemas";
import { verifyCaptcha } from "@/lib/turnstile";
import { readImage } from "@/lib/upload";

// The full reading is written inside this request (the AI may take a few minutes).
export const maxDuration = 300;
export const runtime = "nodejs";

/**
 * POST /api/palm (multipart: "data" = JSON fields, "photo" = image)
 *
 * 1. Validate input, verify captcha, check the daily limit.
 * 2. Quick Claude vision analysis. Unusable photos return a friendly error.
 * 3. Write the full reading and return it with three short insights.
 * Nothing is stored: the photo only lives in memory for this request.
 */
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  if (!form) return jsonError("invalid_input");

  let raw: unknown;
  try {
    raw = JSON.parse(String(form.get("data") ?? ""));
  } catch {
    return jsonError("invalid_input");
  }
  const parsed = palmRequestSchema.safeParse(raw);
  if (!parsed.success) return jsonError("invalid_input");
  const input = parsed.data;
  const ip = await getClientIp();

  if (!(await verifyCaptcha(input.captchaToken, ip))) return jsonError("captcha_failed", 403);
  if (!(await canStartReading(ip))) return jsonError("rate_limited", 429);

  const image = await readImage(form.get("photo"));
  if ("error" in image) return jsonError(image.error);

  // Run the AI analysis and the birth-place lookup in parallel.
  const [analysisResult, birthResult] = await Promise.allSettled([
    analyzePalm({
      imageBase64: image.base64,
      mediaType: image.mediaType,
      hand: input.hand,
      focus: input.focus,
      locale: input.locale,
    }),
    input.birth ? resolveBirth(input.birth) : Promise.resolve(null),
  ]);

  if (analysisResult.status === "rejected") {
    console.error("Palm analysis failed", analysisResult.reason);
    return jsonError("ai_unavailable", 503);
  }
  const analysis = analysisResult.value;
  const problem = palmProblem(analysis);
  if (problem) return jsonError(problem, 422);

  if (birthResult.status === "rejected") {
    return jsonError(birthResult.reason instanceof PlaceNotFoundError ? "place_not_found" : "generic");
  }
  const birth = birthResult.value;

  if (!(await consumeReading(ip))) return jsonError("rate_limited", 429);

  const type = birth ? "PALM_PLUS_ASTRO" : "PALM";
  try {
    const reading = await writeFullReading({
      kind: type,
      locale: input.locale,
      focus: input.focus,
      data: palmPromptData(input.hand, analysis, birth ? computeChart(birth) : null),
    });
    return Response.json({ ok: true, type, insights: analysis.insights, reading });
  } catch (err) {
    console.error("Palm reading failed", err);
    return jsonError("ai_unavailable", 503);
  }
}
