import { z } from "zod";
import { translateResult } from "@/lib/claude";
import { allowTranslate } from "@/lib/ratelimit";
import { getClientIp, jsonError } from "@/lib/request";
import { READING_TYPES } from "@/lib/schemas";

export const maxDuration = 150;
export const runtime = "nodejs";

const text = z.string().max(4000);
const requestSchema = z.object({
  locale: z.enum(["en", "km"]),
  type: z.enum(READING_TYPES),
  reading: z.object({
    title: text,
    intro: text,
    highlights: z.array(text).max(10),
    sections: z.array(z.object({ heading: text, basis: z.object({ seen: text, meaning: text }).nullable().default(null), paragraphs: z.array(text).max(8) })).max(15),
    reflectionQuestions: z.array(text).max(10),
    closing: text,
  }),
  insights: z.object({ heart: text, head: text, life: text }).nullable().default(null),
  summary: z.object({ headline: text, summary: text }).nullable().default(null),
});

/**
 * POST /api/translate (JSON)
 * Translates a finished AI result (palm, birth chart or compatibility) into the
 * other site language, so switching EN ⇄ ខ្មែរ on a result page translates it too.
 */
export async function POST(req: Request) {
  const parsed = requestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError("invalid_input");
  const { locale, type, ...data } = parsed.data;

  if (!(await allowTranslate(await getClientIp()))) return jsonError("rate_limited", 429);

  try {
    const translated = await translateResult({ kind: type, locale, data });
    return Response.json({ ok: true, ...translated });
  } catch (err) {
    console.error("Translation failed", err);
    return jsonError("ai_unavailable", 503);
  }
}
