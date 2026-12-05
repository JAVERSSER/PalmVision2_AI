import { PALM_LINES, PALM_OUTLINE } from "@/components/art/PalmIllustration";
import { GLYPHS } from "@/components/art/ZodiacGlyph";
import type { Sign } from "@/lib/zodiac";

/**
 * Draws a shareable result card (1080×1350 PNG) in the browser.
 *
 * Done client-side on purpose: the browser's text engine shapes Khmer
 * correctly, while server-side image generators (Satori / next/og) don't
 * support complex scripts. Lines wrap at word boundaries via Intl.Segmenter,
 * which also segments Khmer (written without spaces) into words.
 */

const W = 1080;
const H = 1350;
const PAD = 80;
const ROSE = "#ff6f91";
const SKY = "#cfe0ff";
const NAVY = "#0e2f6b";

/** A labelled text box with a coloured accent bar (palm lines, Sun/Moon/Rising). */
export interface CardRow {
  label: string;
  text: string;
  color: string;
  /** Optional zodiac glyph drawn at the right of the box. */
  sign?: Sign;
}

export type CardBody =
  | { kind: "rows"; rows: CardRow[] }
  | {
      kind: "score";
      total: number;
      scoreLabel: string;
      left: { name: string; sub: string; sign?: Sign };
      right: { name: string; sub: string; sign?: Sign };
      headline: string;
      summary: string;
      parts: { label: string; value: number }[];
    };

export interface ShareCardParams {
  locale: string;
  title: string;
  footer: string;
  /** Top-right art: the palm illustration or a zodiac glyph. */
  art: { kind: "palm" } | { kind: "sign"; sign: Sign };
  body: CardBody;
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, locale: string): string[] {
  const segments: string[] =
    typeof Intl.Segmenter === "function"
      ? Array.from(new Intl.Segmenter(locale, { granularity: "word" }).segment(text), (s) => s.segment)
      : text.split(/(\s+)/); // older browsers: split on spaces
  const lines: string[] = [];
  let line = "";
  for (const segment of segments) {
    const candidate = line + segment;
    if (line && ctx.measureText(candidate).width > maxWidth) {
      lines.push(line.trimEnd());
      line = segment.trimStart();
    } else {
      line = candidate;
    }
  }
  if (line.trim()) lines.push(line.trim());
  return lines;
}

/** Cuts the last line with an ellipsis when text runs over `max` lines. */
function clampLines(ctx: CanvasRenderingContext2D, lines: string[], max: number, maxWidth: number): string[] {
  if (lines.length <= max) return lines;
  const kept = lines.slice(0, max);
  let last = kept[max - 1];
  while (last && ctx.measureText(last + "…").width > maxWidth) last = last.slice(0, -1);
  kept[max - 1] = last.trimEnd() + "…";
  return kept;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

function drawGlyph(ctx: CanvasRenderingContext2D, sign: Sign, x: number, y: number, size: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 24, size / 24);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke(new Path2D(GLYPHS[sign]));
  ctx.restore();
}

export async function drawShareCard(params: ShareCardParams): Promise<Blob> {
  await document.fonts.ready;
  const km = params.locale === "km";
  const bodyFont = getComputedStyle(document.body).fontFamily;
  const displayFont = km ? bodyFont : getComputedStyle(document.querySelector("h1, h2") ?? document.body).fontFamily;
  const lineGap = km ? 1.75 : 1.4;

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available");
  ctx.textBaseline = "alphabetic";

  // Background
  ctx.fillStyle = NAVY;
  ctx.fillRect(0, 0, W, H);

  // Brand
  ctx.fillStyle = "#ffffff";
  ctx.font = `48px ${displayFont === bodyFont ? "Georgia, serif" : displayFont}`;
  ctx.fillText("PalmVision", PAD, 130);
  const brandWidth = ctx.measureText("PalmVision ").width;
  ctx.fillStyle = ROSE;
  ctx.fillText("AI", PAD + brandWidth, 130);

  // Art (top right)
  if (params.art.kind === "palm") {
    ctx.save();
    ctx.translate(W - PAD - 130, 50);
    ctx.scale(0.5, 0.5);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = SKY;
    ctx.lineWidth = 5;
    ctx.stroke(new Path2D(PALM_OUTLINE));
    for (const l of Object.values(PALM_LINES)) {
      ctx.strokeStyle = l.color;
      ctx.lineWidth = 8;
      ctx.shadowColor = l.color;
      ctx.shadowBlur = 14;
      ctx.stroke(new Path2D(l.d));
    }
    ctx.restore();
  } else {
    ctx.save();
    ctx.shadowColor = ROSE;
    ctx.shadowBlur = 18;
    drawGlyph(ctx, params.art.sign, W - PAD - 150, 50, 150, ROSE);
    ctx.restore();
  }

  // Title
  ctx.fillStyle = "#ffffff";
  const titleSize = km ? 60 : 76;
  ctx.font = `${titleSize}px ${displayFont}`;
  let y = 330;
  for (const line of clampLines(ctx, wrapText(ctx, params.title, W - 2 * PAD, params.locale), 2, W - 2 * PAD)) {
    ctx.fillText(line, PAD, y);
    y += titleSize * 1.2;
  }
  y += 30;

  if (params.body.kind === "rows") drawRows(ctx, params.body.rows, y);
  else drawScore(ctx, params.body, y);

  // Footer
  ctx.fillStyle = SKY;
  ctx.font = `26px ${bodyFont}`;
  ctx.fillText(params.footer, PAD, H - 70);

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), "image/png"),
  );

  function drawRows(ctx: CanvasRenderingContext2D, rows: CardRow[], top: number) {
    let y = top;
    for (const row of rows) {
      const textWidth = W - 2 * PAD - 80 - (row.sign ? 110 : 0);
      ctx.font = `34px ${bodyFont}`;
      const lines = clampLines(ctx, wrapText(ctx, row.text, textWidth, params.locale), 4, textWidth);
      const boxH = Math.max(60 + 34 * lineGap * lines.length + 40, row.sign ? 170 : 0);
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      roundRect(ctx, PAD, y, W - 2 * PAD, boxH, 32);
      ctx.fill();
      ctx.fillStyle = row.color;
      ctx.fillRect(PAD, y + 24, 10, boxH - 48);

      ctx.fillStyle = SKY;
      ctx.font = `600 28px ${bodyFont}`;
      ctx.fillText(row.label, PAD + 40, y + 56);
      ctx.fillStyle = "#ffffff";
      ctx.font = `34px ${bodyFont}`;
      let ly = y + 56 + 34 * lineGap;
      for (const line of lines) {
        ctx.fillText(line, PAD + 40, ly);
        ly += 34 * lineGap;
      }
      if (row.sign) drawGlyph(ctx, row.sign, W - PAD - 40 - 90, y + (boxH - 90) / 2, 90, row.color);
      y += boxH + 26;
    }
  }

  function drawScore(ctx: CanvasRenderingContext2D, body: Extract<CardBody, { kind: "score" }>, top: number) {
    const cx = W / 2;
    const cy = top + 130;
    const r = 115;

    // Ring
    ctx.lineWidth = 22;
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = ROSE;
    ctx.beginPath();
    const pct = Math.max(0, Math.min(100, body.total)) / 100;
    ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = "#ffffff";
    ctx.font = `96px ${displayFont}`;
    ctx.fillText(String(Math.round(body.total)), cx, cy + 34);
    // Label under the ring (inside it, long or Khmer labels collide with the arc).
    ctx.fillStyle = SKY;
    ctx.font = `600 26px ${bodyFont}`;
    ctx.fillText(body.scoreLabel, cx, cy + r + 56);

    // People on either side of the ring
    for (const [p, x] of [
      [body.left, PAD + 135],
      [body.right, W - PAD - 135],
    ] as const) {
      let py = cy - 50;
      if (p.sign) {
        drawGlyph(ctx, p.sign, x - 35, py - 55, 70, SKY);
        py += 50;
      }
      ctx.fillStyle = "#ffffff";
      ctx.font = `600 34px ${bodyFont}`;
      ctx.fillText(clampLines(ctx, wrapText(ctx, p.name, 260, params.locale), 1, 260)[0] ?? "", x, py);
      ctx.fillStyle = SKY;
      ctx.font = `28px ${bodyFont}`;
      ctx.fillText(p.sub, x, py + 42);
    }

    // Headline + summary
    let y = cy + r + 140;
    ctx.fillStyle = "#ffffff";
    const hSize = km ? 44 : 52;
    ctx.font = `${hSize}px ${displayFont}`;
    for (const line of clampLines(ctx, wrapText(ctx, body.headline, W - 2 * PAD, params.locale), 2, W - 2 * PAD)) {
      ctx.fillText(line, cx, y);
      y += hSize * 1.25;
    }
    y += 6;
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.font = `32px ${bodyFont}`;
    for (const line of clampLines(ctx, wrapText(ctx, body.summary, W - 2 * PAD - 40, params.locale), 4, W - 2 * PAD - 40)) {
      ctx.fillText(line, cx, y);
      y += 32 * lineGap;
    }

    // Sub-scores
    const gap = 24;
    const boxW = (W - 2 * PAD - gap * 2) / 3;
    const boxY = Math.max(y + 20, H - 140 - 150);
    body.parts.forEach((part, i) => {
      const bx = PAD + i * (boxW + gap);
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      roundRect(ctx, bx, boxY, boxW, 150, 28);
      ctx.fill();
      ctx.fillStyle = SKY;
      ctx.font = `26px ${bodyFont}`;
      ctx.fillText(part.label, bx + boxW / 2, boxY + 50);
      ctx.fillStyle = "#ffffff";
      ctx.font = `64px ${displayFont}`;
      ctx.fillText(String(Math.round(part.value)), bx + boxW / 2, boxY + 120);
    });
    ctx.textAlign = "left";
  }
}
