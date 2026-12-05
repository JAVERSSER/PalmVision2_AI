import { z } from "zod";
import { locatePalmLines } from "@/lib/claude";
import { allowLineTrace } from "@/lib/ratelimit";
import { getClientIp, jsonError } from "@/lib/request";
import { readImage } from "@/lib/upload";

export const maxDuration = 60;
export const runtime = "nodejs";

const point = z.object({ x: z.number().finite(), y: z.number().finite() });
const requestSchema = z.object({
  width: z.number().int().min(100).max(2000),
  height: z.number().int().min(100).max(2000),
  anchors: z.object({
    wrist: point,
    thumbBase: point,
    thumbKnuckle: point,
    indexKnuckle: point,
    middleKnuckle: point,
    ringKnuckle: point,
    pinkyKnuckle: point,
  }),
});

/**
 * POST /api/palm/lines (multipart: "data" = { width, height, anchors }, "photo" = image)
 *
 * Claude vision locates the heart, head, life and fate lines on the photo, so
 * the browser can draw them where they really are. Returns each line as
 * normalised (0..1) points, or null for a line that isn't visible. Nothing is stored.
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
  const parsed = requestSchema.safeParse(raw);
  if (!parsed.success) return jsonError("invalid_input");
  const { width, height, anchors } = parsed.data;

  if (!(await allowLineTrace(await getClientIp()))) return jsonError("rate_limited", 429);

  const image = await readImage(form.get("photo"));
  if ("error" in image) return jsonError(image.error);

  try {
    const trace = await locatePalmLines({ imageBase64: image.base64, mediaType: image.mediaType, width, height, anchors });
    if (!trace) return Response.json({ ok: true, lines: null }); // mock mode
    const norm = (l: (typeof trace)["heart"]) =>
      l.visible ? l.points.map((p) => ({ x: p.x / width, y: p.y / height })) : null;
    return Response.json({
      ok: true,
      lines: { heart: norm(trace.heart), head: norm(trace.head), life: norm(trace.life), fate: norm(trace.fate) },
    });
  } catch (err) {
    console.error("Palm line tracing failed", err);
    return jsonError("ai_unavailable", 503);
  }
}
