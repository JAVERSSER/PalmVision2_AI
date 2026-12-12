import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { GLYPHS } from "@/components/art/ZodiacGlyph";
import { pickDay } from "@/lib/dates";
import { horoscopeFor } from "@/lib/horoscopes";
import { siteUrl } from "@/lib/seo";
import { isSign } from "@/lib/zodiac";
import en from "../../../../messages/en.json";

/**
 * Share card (1200×630 PNG) for one sign's daily reading:
 * used as the page's Open Graph image and for the Share / Download buttons.
 * The image renderer (Satori) can't shape Khmer script, so the card is always
 * in English (same rule as the site-wide Open Graph image).
 */

/** Card size; kept private: route files may only export handlers and route settings. */
const size = { width: 1200, height: 630 };

const RATING_COLORS = { love: "#ff6f91", career: "#4aa3ff", health: "#2dd4a8", money: "#f0b44c" } as const;

/** Cut text to about `max` characters at a word boundary. */
function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max - 20)).trimEnd()}…`;
}

function dayLabel(day: string): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric", year: "numeric" });
}

function Stars({ value, color }: { value: number; color: string }) {
  return (
    <div style={{ display: "flex", gap: 4 }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <svg key={n} width="26" height="26" viewBox="0 0 24 24">
          <path
            d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z"
            fill={n <= value ? color : "none"}
            stroke={n <= value ? color : "rgba(255,255,255,0.3)"}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </svg>
      ))}
    </div>
  );
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const sign = url.searchParams.get("sign") ?? "";
  if (!isSign(sign)) return new Response("Unknown sign", { status: 404 });
  const day = pickDay(url.searchParams.get("date") ?? undefined);

  const row = await horoscopeFor(sign, "en", day);
  const c = row?.content;
  const name = en.zodiac[sign];
  const host = siteUrl().replace(/^https?:\/\//, "");

  const fontDir = path.join(process.cwd(), "src/assets/fonts");
  const [serif, sans, sansBold] = await Promise.all([
    readFile(path.join(fontDir, "instrument-serif-latin-400-normal.woff")),
    readFile(path.join(fontDir, "figtree-latin-400-normal.woff")),
    readFile(path.join(fontDir, "figtree-latin-700-normal.woff")),
  ]);

  const image = new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          color: "#fff",
          fontFamily: "Figtree",
          background: "radial-gradient(ellipse at top, #16275a 0%, #0b1530 60%, #070e22 100%)",
          padding: "56px 64px",
          gap: 56,
        }}
      >
        {/* left: who, when, what */}
        <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
          <div style={{ display: "flex", fontFamily: "Serif", fontSize: 34 }}>
            PalmVision<span style={{ color: "#ff6f91", marginLeft: 8 }}>AI</span>
          </div>
          <div style={{ display: "flex", marginTop: 34, fontSize: 22, letterSpacing: 3, color: "#e8b96a", fontWeight: 700 }}>
            DAILY HOROSCOPE
          </div>
          <div style={{ display: "flex", fontFamily: "Serif", fontSize: 92, lineHeight: 1, marginTop: 8 }}>{name}</div>
          <div style={{ display: "flex", fontSize: 24, color: "rgba(255,255,255,0.7)", marginTop: 12 }}>{dayLabel(day)}</div>
          <div style={{ display: "flex", fontSize: 27, lineHeight: 1.45, color: "rgba(255,255,255,0.9)", marginTop: 28 }}>
            {c ? clip(c.general, 230) : "Your horoscope is being written. Open the page to read it."}
          </div>
          <div style={{ display: "flex", marginTop: "auto", fontSize: 22, color: "rgba(255,255,255,0.55)" }}>{host}</div>
        </div>

        {/* right: glyph, ratings, lucky */}
        <div style={{ display: "flex", flexDirection: "column", width: 330, alignItems: "center" }}>
          <div
            style={{
              display: "flex",
              width: 150,
              height: 150,
              borderRadius: 999,
              border: "2px solid rgba(232,185,106,0.6)",
              background: "rgba(232,185,106,0.1)",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg width="92" height="92" viewBox="0 0 24 24" fill="none" stroke="#f6e7c8" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
              <path d={GLYPHS[sign]} />
            </svg>
          </div>

          {c && (
            <div style={{ display: "flex", flexDirection: "column", width: "100%", marginTop: 30, gap: 12 }}>
              {(Object.keys(RATING_COLORS) as (keyof typeof RATING_COLORS)[]).map((k) => (
                <div key={k} style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <span style={{ fontSize: 22, color: "rgba(255,255,255,0.75)" }}>{en.signPage.ratings[k]}</span>
                  <Stars value={c.ratings[k]} color={RATING_COLORS[k]} />
                </div>
              ))}
              <div style={{ display: "flex", height: 1, background: "rgba(255,255,255,0.15)", margin: "8px 0" }} />
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 22 }}>
                <span style={{ color: "rgba(255,255,255,0.75)" }}>Lucky number</span>
                <span style={{ fontWeight: 700, color: "#f6e7c8" }}>{c.luckyNumber}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 22 }}>
                <span style={{ color: "rgba(255,255,255,0.75)" }}>Lucky colour</span>
                <span style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700, color: "#f6e7c8" }}>
                  <span style={{ width: 18, height: 18, borderRadius: 999, background: c.luckyColor.hex, border: "1px solid rgba(255,255,255,0.4)" }} />
                  {c.luckyColor.name}
                </span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 22 }}>
                <span style={{ color: "rgba(255,255,255,0.75)" }}>Best match</span>
                <span style={{ fontWeight: 700, color: "#f6e7c8" }}>{en.zodiac[c.compatibleSign]}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Serif", data: serif, weight: 400, style: "normal" },
        { name: "Figtree", data: sans, weight: 400, style: "normal" },
        { name: "Figtree", data: sansBold, weight: 700, style: "normal" },
      ],
      headers: {
        // A missing reading (still being written) should not be cached for long.
        "Cache-Control": c ? "public, max-age=600, s-maxage=3600" : "public, max-age=0, s-maxage=60",
      },
    },
  );
  return image;
}
