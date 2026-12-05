/**
 * Browser helper for calling our API routes.
 * Every route answers { ok: true, ... } or { ok: false, error: "<code>" };
 * the code maps to a translated message under "errors.<code>".
 */
export type ApiResult<T> = ({ ok: true } & T) | { ok: false; error: string };

export async function callApi<T>(url: string, body: unknown | FormData): Promise<ApiResult<T>> {
  try {
    const res = await fetch(url, {
      method: "POST",
      ...(body instanceof FormData
        ? { body }
        : { body: JSON.stringify(body), headers: { "Content-Type": "application/json" } }),
    });
    const data = (await res.json().catch(() => null)) as ApiResult<T> | null;
    return data ?? { ok: false, error: "generic" };
  } catch {
    return { ok: false, error: "generic" };
  }
}

const KNOWN_ERRORS = new Set([
  "generic", "invalid_input", "invalid_date", "time_required", "captcha_failed", "rate_limited",
  "place_not_found", "image_missing", "image_type", "image_too_large", "not_a_palm", "too_blurry",
  "too_dark", "lines_not_visible", "ai_unavailable", "invalid_email",
]);

/** Normalizes an error code to one that has a translation. */
export function errorKey(code: string): string {
  return KNOWN_ERRORS.has(code) ? code : "generic";
}
