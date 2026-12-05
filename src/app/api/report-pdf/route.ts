import { renderReportPdf } from "@/lib/pdf";
import { allowPdf } from "@/lib/ratelimit";
import { getClientIp, jsonError } from "@/lib/request";
import { pdfRequestSchema } from "@/lib/schemas";

export const runtime = "nodejs";

const MAX_BODY_BYTES = 256 * 1024;

/**
 * POST /api/report-pdf  { locale, type, name?, reading }
 * Turns a reading the browser already has into a PDF download. Nothing is
 * stored: the reading comes from the request and the PDF goes straight back.
 */
export async function POST(req: Request) {
  const body = await req.text().catch(() => "");
  if (!body || body.length > MAX_BODY_BYTES) return jsonError("invalid_input");

  let raw: unknown;
  try {
    raw = JSON.parse(body);
  } catch {
    return jsonError("invalid_input");
  }
  const parsed = pdfRequestSchema.safeParse(raw);
  if (!parsed.success) return jsonError("invalid_input");

  if (!(await allowPdf(await getClientIp()))) return jsonError("rate_limited", 429);

  const { locale, type, name, reading } = parsed.data;
  let pdf: Buffer;
  try {
    pdf = await renderReportPdf({ reading, locale, type, name, createdAt: new Date() });
  } catch (err) {
    console.error("PDF render failed", err);
    return jsonError("generic", 500);
  }

  const fileName = `palmvision-${type.toLowerCase().replace(/_/g, "-")}.pdf`;
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Content-Length": String(pdf.length),
      "Cache-Control": "private, no-store",
    },
  });
}
