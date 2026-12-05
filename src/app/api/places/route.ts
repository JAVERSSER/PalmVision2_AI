import { autocompleteCities } from "@/lib/places";
import { allowPlaces } from "@/lib/ratelimit";
import { getClientIp, jsonError } from "@/lib/request";

export const runtime = "nodejs";

/** GET /api/places?q=phnom&lang=en&session=<uuid>: city suggestions (server-side key). */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").trim().slice(0, 100);
  const lang = url.searchParams.get("lang") === "km" ? "km" : "en";
  const session = url.searchParams.get("session")?.slice(0, 64) || undefined;
  if (q.length < 2) return Response.json({ ok: true, results: [] });
  if (!(await allowPlaces(await getClientIp()))) return jsonError("rate_limited", 429);
  try {
    const results = await autocompleteCities(q, lang, session);
    return Response.json({ ok: true, results }, { headers: { "Cache-Control": "private, max-age=300" } });
  } catch (err) {
    console.error("Places autocomplete failed", err);
    return jsonError("generic", 502);
  }
}
