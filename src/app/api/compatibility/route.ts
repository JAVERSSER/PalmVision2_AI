import { computeChart } from "@/lib/astro";
import { chartForPrompt } from "@/lib/chart-summary";
import { analyzePalm, summarizeCompatibility, writeFullReading } from "@/lib/claude";
import { palmProblem } from "@/lib/ai-errors";
import { compatibilityScore, RELATION_PROMPT } from "@/lib/compat";
import { palmCompatibility } from "@/lib/compat-palms";
import { PlaceNotFoundError, resolveBirth } from "@/lib/reading";
import { canStartReading, consumeReading } from "@/lib/ratelimit";
import { getClientIp, jsonError } from "@/lib/request";
import { compatibilityRequestSchema } from "@/lib/schemas";
import { readImage } from "@/lib/upload";
import { SIGN_INFO } from "@/lib/zodiac";

// The full reading is written inside this request (the AI may take a few minutes).
export const maxDuration = 300;
export const runtime = "nodejs";

/**
 * POST /api/compatibility
 *  - JSON body, mode "dates": two sets of birth details → charts → score.
 *  - multipart, mode "palms": "data" JSON + "photoA" + "photoB" → palm analyses → score.
 * Returns the score, a short summary and the full reading. Nothing is stored.
 */
export async function POST(req: Request) {
  const isMultipart = req.headers.get("content-type")?.includes("multipart/form-data");
  const form = isMultipart ? await req.formData().catch(() => null) : null;
  let raw: unknown = null;
  try {
    raw = form ? JSON.parse(String(form.get("data") ?? "")) : await req.json();
  } catch {
    return jsonError("invalid_input");
  }

  const parsed = compatibilityRequestSchema.safeParse(raw);
  if (!parsed.success) return jsonError("invalid_input");
  const input = parsed.data;
  const ip = await getClientIp();
  if (!(await canStartReading(ip))) return jsonError("rate_limited", 429);

  const names = { a: input.a.name || null, b: input.b.name || null };
  const relation = input.relation;
  const relationship = RELATION_PROMPT[relation];
  const palmFocus = relation === "love" || relation === "crush" ? "love" : relation === "work" ? "career" : "relationships";

  try {
    if (input.mode === "dates") {
      let birthA, birthB;
      try {
        [birthA, birthB] = await Promise.all([resolveBirth(input.a.birth), resolveBirth(input.b.birth)]);
      } catch (err) {
        return jsonError(err instanceof PlaceNotFoundError ? "place_not_found" : "generic");
      }
      const chartA = computeChart(birthA);
      const chartB = computeChart(birthB);
      const score = compatibilityScore(chartA, chartB, relation);
      const people = {
        a: { name: names.a, sun: chartA.sun, moon: chartA.moon, element: SIGN_INFO[chartA.sun].element },
        b: { name: names.b, sun: chartB.sun, moon: chartB.moon, element: SIGN_INFO[chartB.sun].element },
      };
      if (!(await consumeReading(ip))) return jsonError("rate_limited", 429);

      const [summary, reading] = await Promise.all([
        summarizeCompatibility({ locale: input.locale, data: { relationship, ...people, score } }),
        writeFullReading({
          kind: "COMPATIBILITY",
          locale: input.locale,
          data: { method: "two birth charts", relationship, names, score, personA: chartForPrompt(chartA), personB: chartForPrompt(chartB) },
        }),
      ]);
      return Response.json({ ok: true, type: "COMPATIBILITY", mode: "dates", relation, score, summary, ...people, reading });
    }

    // mode === "palms": photos only live in memory for this request.
    const [imgA, imgB] = await Promise.all([readImage(form?.get("photoA") ?? null), readImage(form?.get("photoB") ?? null)]);
    if ("error" in imgA) return jsonError(imgA.error);
    if ("error" in imgB) return jsonError(imgB.error);

    const optional = async (name: string) => {
      const img = await readImage(form?.get(name) ?? null);
      return "error" in img ? null : img;
    };
    const analyze = async (img: typeof imgA & { base64: string }, name: "photoA" | "photoB", lines: typeof input.a.lines) =>
      analyzePalm({
        crop: await optional(`${name}Crop`),
        enhanced: await optional(`${name}Enhanced`),
        lines, imageBase64: img.base64, mediaType: img.mediaType, hand: "right", focus: palmFocus, locale: input.locale });
    const [palmA, palmB] = await Promise.all([analyze(imgA, "photoA", input.a.lines), analyze(imgB, "photoB", input.b.lines)]);
    const problem = palmProblem(palmA) ?? palmProblem(palmB);
    if (problem) return jsonError(problem, 422);

    const score = palmCompatibility(palmA, palmB, relation);
    const people = {
      a: { name: names.a, handShape: palmA.handShape.type },
      b: { name: names.b, handShape: palmB.handShape.type },
    };
    if (!(await consumeReading(ip))) return jsonError("rate_limited", 429);

    const [summary, reading] = await Promise.all([
      summarizeCompatibility({
        locale: input.locale,
        data: { relationship, ...people, heartLines: [palmA.lines.heart, palmB.lines.heart], score },
      }),
      writeFullReading({
        kind: "COMPATIBILITY",
        locale: input.locale,
        focus: palmFocus,
        data: {
          method: "two palms",
          relationship,
          names,
          score,
          personA: { handShape: palmA.handShape, lines: palmA.lines },
          personB: { handShape: palmB.handShape, lines: palmB.lines },
        },
      }),
    ]);
    return Response.json({ ok: true, type: "COMPATIBILITY", mode: "palms", relation, score, summary, ...people, reading });
  } catch (err) {
    console.error("Compatibility request failed", err);
    return jsonError("ai_unavailable", 503);
  }
}
