/** Puts a scanned palm into an upload form: the photo plus, if the hand was found, its crops. */
import { dataUrlToBlob, type PreparedPhoto } from "./image-quality";
import { canvasToJpeg, cropPalm, enhanceCreases } from "./palm-crop";
import { LINE_ORDER } from "./palm-lines";
import type { PalmLinesInput } from "./schemas";

/** Adds `name` (photo), `nameCrop` and `nameEnhanced` to the form. */
export async function appendPalm(form: FormData, name: string, photo: PreparedPhoto): Promise<void> {
  form.set(name, await dataUrlToBlob(photo.dataUrl), "palm.jpg");
  if (!photo.landmarks) return;
  try {
    const img = new Image();
    img.src = photo.dataUrl;
    await img.decode();
    const crop = cropPalm(img, photo.landmarks);
    if (!crop) return;
    const [plain, enhanced] = await Promise.all([canvasToJpeg(crop.canvas), canvasToJpeg(enhanceCreases(crop.canvas))]);
    if (plain) form.set(`${name}Crop`, plain, "palm-crop.jpg");
    if (enhanced) form.set(`${name}Enhanced`, enhanced, "palm-enhanced.jpg");
  } catch (err) {
    console.warn("[palm-upload] crop failed, sending the photo only", err);
  }
}

/** The traced lines as the server expects them: positions on the palm crop (0..1), about 8 points each. */
export function linesPayload(photo: PreparedPhoto): PalmLinesInput | null {
  const { lines, confidence, cropLines } = photo;
  if (!lines || !confidence) return null;
  return Object.fromEntries(
    LINE_ORDER.map((key) => {
      const points = cropLines?.[key] ?? [];
      const step = Math.max(1, Math.ceil(points.length / 8));
      return [
        key,
        {
          status: confidence[key],
          points: points
            .filter((_, i) => i % step === 0 || i === points.length - 1)
            .map((p) => ({ x: Math.round(p.x * 1000) / 1000, y: Math.round(p.y * 1000) / 1000 })),
        },
      ];
    }),
  ) as PalmLinesInput;
}
