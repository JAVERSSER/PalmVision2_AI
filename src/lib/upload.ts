import "server-only";
import { ACCEPTED_IMAGE_TYPES, MAX_IMAGE_BYTES } from "./schemas";

export type ImageMediaType = (typeof ACCEPTED_IMAGE_TYPES)[number];

export interface UploadedImage {
  buffer: Buffer;
  base64: string;
  mediaType: ImageMediaType;
}

/** Detects the real image type from magic bytes (never trust the browser's MIME type). */
function sniff(buf: Buffer): ImageMediaType | null {
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") return "image/webp";
  return null;
}

/** Reads and validates an image from multipart form data. Returns an error code on failure. */
export async function readImage(value: FormDataEntryValue | null): Promise<UploadedImage | { error: string }> {
  if (!value || typeof value === "string") return { error: "image_missing" };
  if (value.size > MAX_IMAGE_BYTES) return { error: "image_too_large" };
  const buffer = Buffer.from(await value.arrayBuffer());
  const mediaType = sniff(buffer);
  if (!mediaType) return { error: "image_type" };
  return { buffer, base64: buffer.toString("base64"), mediaType };
}
