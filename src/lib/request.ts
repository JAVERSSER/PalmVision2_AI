import "server-only";
import { headers } from "next/headers";

/** Best-effort client IP behind Vercel's proxy. */
export async function getClientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}

/** Standard JSON error response used by every API route. */
export function jsonError(code: string, status = 400, extra: Record<string, unknown> = {}) {
  return Response.json({ ok: false, error: code, ...extra }, { status });
}
