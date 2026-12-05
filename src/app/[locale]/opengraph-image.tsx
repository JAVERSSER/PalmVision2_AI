import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { PALM_LINES, PALM_OUTLINE } from "@/components/art/PalmIllustration";
import en from "../../../messages/en.json";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "PalmVision AI";

/**
 * Default Open Graph image for every page.
 * The image renderer (Satori) can't shape Khmer script (vowel signs break),
 * so both languages use the English tagline; page titles and descriptions in
 * the metadata are still localized.
 */
export default async function OgImage() {
  const m = en;
  const fontDir = path.join(process.cwd(), "src/assets/fonts");
  const [serif, sans] = await Promise.all([
    readFile(path.join(fontDir, "instrument-serif-latin-400-normal.woff")),
    readFile(path.join(fontDir, "figtree-latin-400-normal.woff")),
  ]);

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#0e2f6b", color: "#fff", padding: 70, fontFamily: "Figtree" }}>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "space-between" }}>
          <div style={{ fontFamily: "Serif", fontSize: 44, display: "flex" }}>
            PalmVision<span style={{ color: "#ff6f91", marginLeft: 10 }}>AI</span>
          </div>
          <div style={{ fontFamily: "Serif", fontSize: 76, lineHeight: 1.15, display: "flex", maxWidth: 720 }}>{m.hero.title}</div>
          <div style={{ fontSize: 28, color: "#cfe0ff", display: "flex" }}>{m.hero.eyebrow}</div>
        </div>
        <svg width="300" height="470" viewBox="0 0 260 410" fill="none">
          <path d={PALM_OUTLINE} stroke="#cfe0ff" strokeWidth="3" />
          {Object.values(PALM_LINES).map((l) => (
            <path key={l.d} d={l.d} stroke={l.color} strokeWidth="5" strokeLinecap="round" />
          ))}
        </svg>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Serif", data: serif, weight: 400, style: "normal" },
        { name: "Figtree", data: sans, weight: 400, style: "normal" },
      ],
    },
  );
}
