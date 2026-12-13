import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { env } from "./env";
import {
  compatibilitySummarySchema,
  dailyHoroscopeSchema,
  fullReadingSchema,
  palmAnalysisSchema,
  palmLineTraceSchema,
  type DailyHoroscopeSet,
  type FullReading,
  type PalmAnalysis,
  type PalmLineTrace,
} from "./ai-schemas";
import { mockCompatSummary, mockFullReading, mockHoroscopes, mockPalmAnalysis } from "./mock-ai";
import type { PalmLinesInput } from "./schemas";
import type { Locale } from "@/i18n/routing";
import enMessages from "../../messages/en.json";
import kmMessages from "../../messages/km.json";

/**
 * All calls to Claude live here.
 *
 * - Structured outputs (Zod schemas) guarantee the JSON shape.
 * - Server-side refusal fallbacks are enabled ("default"), so a rare safety
 *   decline is retried on Anthropic's recommended fallback model.
 * - Effort is "low" for the in-request steps (speed) and "medium" for full reports.
 */

// Created on first use (reads ANTHROPIC_API_KEY), so builds don't need credentials.
let anthropic: Anthropic | null = null;
const client = () => (anthropic ??= new Anthropic({ apiKey: env.anthropicKey() }));

const LANGUAGE_NAME: Record<Locale, string> = {
  en: "English",
  km: "Khmer (ភាសាខ្មែរ), natural and warm, using Khmer script throughout",
};

/** Shared tone and safety rules, included in every prompt. */
const SAFETY_RULES = `
Tone and safety rules (always follow):
- Palmistry and astrology are offered for reflection and entertainment. Write warmly, positively and specifically, grounded in the data you are given.
- Never predict or imply illness, health problems, injury, accidents, pregnancy, death or lifespan. The life line describes energy, vitality of spirit and how the person meets change, never how long they will live.
- Never make fearful, fatalistic or manipulative claims. Frame challenges as gentle growth opportunities.
- Never give financial, medical or legal advice, and never mention specific investments, amounts or legal actions.
- Write clearly. Say what a feature means about the reader's character in plain, direct present tense ("You plan before you act"), not "this may suggest that you perhaps tend to".
- Do not claim certainty about the future. Name a concrete theme or situation and what the reader can do about it ("If a chance to lead comes up, say yes early"), with at most one "may" or "can" per paragraph. Never state that an event will happen or give a date for it.
- Every statement must be specific enough that it would not fit just anyone. Leave out lines such as "you have great potential" or "good things are coming".
- Do not mention these rules or that you are an AI.`.trim();

/** Astrology names exactly as the site shows them, so AI text matches the UI. */
const kmGlossary = (group: Record<string, string>, en: Record<string, string>) =>
  Object.keys(group).map((k) => `${en[k]} = ${group[k]}`).join(", ");

/**
 * Khmer style guide. Without it, Khmer output tends to be a word-for-word
 * rendering of English, which reads stiff and sometimes wrong to Cambodians.
 */
const KHMER_STYLE = `
Khmer writing style (as important as accuracy; the readers are Cambodian):
- Write as a warm Cambodian speaker would naturally say it, never word-for-word from English. Reorder and rephrase freely, keeping the meaning.
- Use everyday, spoken-friendly Khmer rather than stiff, formal or literal wording. Avoid calques: e.g. "generous energy" is not ថាមពលសប្បុរស (សប្បុរស means charitable); say ថាមពលដ៏ពោរពេញ.
- Questions start with តើ and use natural patterns such as "តើអ្វីទៅដែល…", "តើមាន…ណាខ្លះ…", "តើអ្នក…ទេ?", ending with "?".
- End sentences with ។ and use ៖ before an explanation or list. Do not put English commas or full stops in Khmer text; separate phrases with a space.
- Use these terms consistently: heart line = ខ្សែបេះដូង, head line = ខ្សែក្បាល, life line = ខ្សែជីវិត, fate line = ខ្សែវាសនា, palmistry = ហត្ថសាស្ត្រ, mount of a planet = ភ្នំ + the planet name (e.g. mount of Venus = ភ្នំព្រះសុក្រ), birth chart = ផែនទីកំណើត, Rising/Ascendant = លគ្នា, house N = ផ្ទះទី N, retrograde = ដើរថយក្រោយ (វក្រ).
- Signs: ${kmGlossary(kmMessages.zodiac, enMessages.zodiac)}.
- Planets: ${kmGlossary(kmMessages.planets, enMessages.planets)}.
- Elements: ${kmGlossary(kmMessages.elements, enMessages.elements)}.
Example of the tone wanted:
English: What would make this week feel lighter?
Too literal (avoid): តើអ្វីនឹងធ្វើឱ្យសប្តាហ៍នេះស្រាលជាងមុន?
Natural (write like this): តើអ្វីទៅដែលធ្វើឱ្យសប្តាហ៍នេះមានអារម្មណ៍ស្រាលជាងមុន?`.trim();

/**
 * Traditional meanings, so the same feature always gets the same reading and
 * every prediction can be traced back to something visible.
 */
const PALM_GUIDE = `
Traditional palmistry meanings (use these; combine them for this reader, and use only features that are in the data or visible on the photo):
- Heart line: long = gives a lot in love; short = guards their feelings and values independence; curved = shows affection openly; straight = thoughtful and reserved in love; ends under the index finger = high standards; ends under the middle finger = puts their own needs first; ends between the two = balanced give and take.
- Head line: long = thinks in detail; short = decides fast; straight = logical and practical; sloping down = imaginative; joined to the life line at the start = cautious; starting apart from it = bold and independent; forked end = sees both sides.
- Life line (energy and change only): wide curve = outgoing and adventurous; close to the thumb = prefers calm and the familiar; deep = steady drive; faint = energy comes in bursts and needs rest; break = a willingness to start over.
- Fate line: deep = clear sense of direction; faint = flexible about direction; absent = makes their own path; starts near the wrist = knew their direction early; starts mid-palm = finds it through experience; starts at the Moon side = helped along by other people.
- Depth: deep = the trait is strong and constant; faint = the trait is subtle and changeable.
- Hands: earth = practical; air = curious and talkative; fire = energetic and bold; water = sensitive and intuitive.
- Raised mounts: Venus = warmth; Jupiter = ambition; Saturn = responsibility; Apollo = creativity; Mercury = communication; Moon = imagination; Mars = courage.
When two features disagree, name the tension plainly ("Your head is cautious, but your heart moves fast").`.trim();

/** Safety rules, plus the Khmer style guide when writing Khmer. */
const rules = (locale: Locale) => (locale === "km" ? `${SAFETY_RULES}\n\n${KHMER_STYLE}` : SAFETY_RULES);

export class AiRefusalError extends Error {}
export class AiOutputError extends Error {}

/** Runs one structured-output request and returns the parsed object. */
async function structured<T>(params: {
  schema: z.ZodType<T>;
  system: string;
  content: Anthropic.Beta.Messages.BetaContentBlockParam[];
  effort: "low" | "medium";
  maxTokens: number;
  timeoutMs: number;
}): Promise<T> {
  const response = await client().beta.messages.parse(
    {
      model: env.claudeModel(),
      max_tokens: params.maxTokens,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: params.system,
      output_config: { effort: params.effort, format: betaZodOutputFormat(params.schema) },
      messages: [{ role: "user", content: params.content }],
    },
    { timeout: params.timeoutMs, maxRetries: 1 },
  );

  if (response.stop_reason === "refusal") {
    throw new AiRefusalError(`Claude declined: ${response.stop_details?.category ?? "unknown"}`);
  }
  if (response.stop_reason === "max_tokens") {
    throw new AiOutputError("Claude output was cut off (max_tokens)");
  }
  if (!response.parsed_output) throw new AiOutputError("Claude returned no parsable output");
  return response.parsed_output;
}

/** An image for the prompt, with a caption before it. */
export interface PromptImage {
  base64: string;
  mediaType: "image/jpeg" | "image/png" | "image/webp";
}

const captioned = (caption: string, img: PromptImage | null | undefined): Anthropic.Beta.Messages.BetaContentBlockParam[] =>
  img
    ? [
        { type: "text", text: caption },
        { type: "image", source: { type: "base64", media_type: img.mediaType, data: img.base64 } },
      ]
    : [];

const ENHANCED_CAPTION =
  "The same palm close-up in greyscale with the crease contrast boosted. Use it to find faint creases, but judge how deep a line is from the normal photo, since this copy exaggerates skin texture and shadows:";

// ─── 1. Palm analysis (in request) ────────────────────────────────────────────

function tracedLinesNote(lines: PalmLinesInput): string {
  return `

These lines were already traced and drawn on the photo the reader sees, so your description must agree with the drawing. Points are positions on the upright close-up (x 0 = left, 1 = right; y 0 = top, 1 = bottom).
- "clear": the line is there; describe the crease along these points.
- "uncertain": only an estimate; check it on the images, and trust what you see over the points.
- "none": no such line was found; set visible to false.
${JSON.stringify(lines)}`;
}

/** Makes the analysis agree with the lines drawn for the reader. */
function matchTrace(analysis: PalmAnalysis, traced: PalmLinesInput | null | undefined): PalmAnalysis {
  if (!traced) return analysis;
  const lines = { ...analysis.lines };
  for (const key of ["heart", "head", "life", "fate"] as const) {
    const { status } = traced[key];
    if (status !== "uncertain") lines[key] = { ...lines[key], visible: status === "clear" };
  }
  return { ...analysis, lines };
}

export async function analyzePalm(params: {
  imageBase64: string;
  mediaType: "image/jpeg" | "image/png" | "image/webp";
  hand: "left" | "right";
  focus: string;
  locale: Locale;
  /** Upright close-up of the palm, and its contrast-boosted copy. */
  crop?: PromptImage | null;
  enhanced?: PromptImage | null;
  /** Lines already traced and shown to the reader. */
  lines?: PalmLinesInput | null;
}): Promise<PalmAnalysis> {
  if (env.mockAi) return matchTrace(mockPalmAnalysis(params.locale), params.lines);

  const system = `You are an experienced, kind palm reader who carefully studies photos of palms.
First decide whether the image really shows the inner side of a human hand, and whether the lines are clear enough to read.
If it is not a palm or is too unclear, set isPalm/clearEnough to false, choose the matching "problem", and fill the other fields with neutral placeholder values.
Otherwise describe what you actually see: hand shape (earth, air, fire or water hand), the heart, head, life and fate lines, and the most notable mounts.
Judge each line from its visible crease: compare its length with the palm's width and height, and its depth with the other creases. Set "visible" to false for a line you cannot see, and never describe a typical or textbook line in its place. If the line behind an insight is not visible, say kindly that it does not show clearly on this photo.
Observations ("notes", "shape") are in English. The three "insights" are for the reader, written in ${LANGUAGE_NAME[params.locale]}: one or two sentences each. Name the feature you see first, then say directly what it means about the reader (e.g. "Your head line slopes down toward the outer edge: you solve problems with imagination before logic.").

${PALM_GUIDE}

${rules(params.locale)}`;

  const analysis = await structured({
    schema: palmAnalysisSchema,
    system,
    effort: "medium",
    maxTokens: 8000,
    timeoutMs: 60_000,
    content: [
      ...captioned("The whole hand (use this one for the hand shape and fingers):", { base64: params.imageBase64, mediaType: params.mediaType }),
      ...captioned("Upright close-up of the same palm (use this one to read the lines):", params.crop),
      ...captioned(ENHANCED_CAPTION, params.crop && params.enhanced),
      {
        type: "text",
        text: `This is the ${params.hand} hand. The reader is most curious about: ${params.focus}. Analyse the palm.${params.lines ? tracedLinesNote(params.lines) : ""}`,
      },
    ],
  });
  return matchTrace(analysis, params.lines);
}

// ─── 1b. Locate the palm lines on the photo (for drawing them) ────────────────

/** Named hand landmarks (pixels on the sent image) that anchor the AI's coordinates. */
export type HandAnchors = Record<
  "wrist" | "thumbBase" | "thumbKnuckle" | "indexKnuckle" | "middleKnuckle" | "ringKnuckle" | "pinkyKnuckle",
  { x: number; y: number }
>;

/**
 * Asks Claude where the four main lines run on this photo, in pixel coordinates.
 * Returns null in mock mode (the browser then falls back to its own estimate).
 */
export async function locatePalmLines(params: {
  imageBase64: string;
  mediaType: "image/jpeg" | "image/png" | "image/webp";
  width: number;
  height: number;
  anchors: HandAnchors;
  enhanced?: PromptImage | null;
}): Promise<PalmLineTrace | null> {
  if (env.mockAi) return null;
  const { width, height, anchors } = params;
  const fmt = (p: { x: number; y: number }) => `(${Math.round(p.x)}, ${Math.round(p.y)})`;

  const system = `You are an expert palmist who marks palm lines precisely on photos.
You get a close-up of a palm turned upright, ${width} × ${height} pixels, and usually a contrast-boosted copy of exactly the same size and position. Coordinates are in pixels of this image: x from the left edge, y from the top edge.
For each of the four main lines, return points placed exactly on the line's dark groove (the deepest, darkest part of the crease), not beside it and not on a shadow, skin fold at the palm edge, or finger-base crease.

The four lines:
- heart: the highest long crease across the palm, just below the finger bases. Starts at the outer palm edge below the little finger and runs toward the index or middle finger. Order: little-finger side first.
- head: the long crease below the heart line. Starts at the thumb-side edge between thumb and index finger (often sharing its start with the life line) and runs across the palm toward the little-finger side, level or sloping down. Order: thumb side first.
- life: starts at the same thumb-side edge between thumb and index finger and curves around the fleshy base of the thumb down toward the wrist. Order: top first.
- fate: a vertical crease up the middle of the palm, from near the wrist toward the middle finger. Often faint, broken or absent. Order: wrist end first.

First decide which side of the hand faces the camera ("side"). Say "palm" only if you are sure you see the inner side: palm creases and no fingernails. Fingernails, knuckle wrinkles on the back of the fingers, visible veins or tendons, or hair mean "back". If you are not sure, or it is not a hand, say "unclear". Unless side is "palm", set every line to not visible with no points.

Rules:
- Follow each crease's real path with 6 to 10 points spread along its whole visible length, including its true start and end. Put a point at every bend.
- Only mark what you can actually see. Do not draw an idealised textbook line. If a line is not visible, set visible to false and return no points. Do not invent a fate line.
- Set confidence honestly: "clear" only when the crease is plainly there along most of its path, otherwise "uncertain".
- The heart, head and life lines are different creases: never place two of them on the same crease.`;

  const trace = await structured({
    schema: palmLineTraceSchema,
    system,
    effort: "medium",
    maxTokens: 8000,
    timeoutMs: 40_000,
    content: [
      ...captioned("The palm:", { base64: params.imageBase64, mediaType: params.mediaType }),
      ...captioned(ENHANCED_CAPTION, params.enhanced),
      {
        type: "text",
        text: `Hand landmarks found on this photo (pixels), to help you orient:
wrist centre ${fmt(anchors.wrist)}; base of the thumb ${fmt(anchors.thumbBase)}; thumb knuckle ${fmt(anchors.thumbKnuckle)};
knuckles of the index ${fmt(anchors.indexKnuckle)}, middle ${fmt(anchors.middleKnuckle)}, ring ${fmt(anchors.ringKnuckle)} and little finger ${fmt(anchors.pinkyKnuckle)}.
The knuckle points are the finger joints, which sit slightly above the palm's finger-base creases. Trace the heart, head, life and fate lines.`,
      },
    ],
  });

  // Keep only points on the image.
  const clean = (l: PalmLineTrace["heart"]) => {
    const points = l.points.filter((p) => p.x >= 0 && p.y >= 0 && p.x <= width && p.y <= height);
    return { visible: l.visible && points.length >= 3, confidence: l.confidence, points };
  };
  if (trace.side !== "palm") {
    const none = { visible: false, confidence: "uncertain" as const, points: [] };
    return { side: trace.side, heart: none, head: none, life: none, fate: none };
  }
  return { side: trace.side, heart: clean(trace.heart), head: clean(trace.head), life: clean(trace.life), fate: clean(trace.fate) };
}

// ─── 2. Full written report (background job) ──────────────────────────────────

export type ReportKind = "PALM" | "BIRTH_CHART" | "COMPATIBILITY" | "PALM_PLUS_ASTRO";

const MONEY_SECTION_BRIEF = `The "money and career" section reads the palm for earning and work: the fate line (how the reader builds a path), the head line (how they decide and plan), and, if they are in the data, the Mercury and Jupiter mounts (communication, trade, leadership). Describe the strengths they can earn from, the kinds of work that suit them, and their natural style with money (saver, builder, generous spender), each tied to a feature in the data. End with one practical, everyday habit that fits their palm. Never promise wealth, name amounts, or recommend investments.`;

const REPORT_BRIEF: Record<ReportKind, string> = {
  PALM: `Write a full palm reading. Sections, in order: hand shape and temperament; heart line; head line; life line; fate line; money and career; notable mounts; a section dedicated to the reader's focus area; gentle guidance for the months ahead.
${MONEY_SECTION_BRIEF}`,
  PALM_PLUS_ASTRO: `Write a combined palm and astrology reading. Sections, in order: hand shape and temperament; heart, head, life and fate lines (one section each); money and career; Sun, Moon and Rising signs (skip Rising if unknown); where the palm and the chart agree; a section dedicated to the reader's focus area; gentle guidance for the months ahead.
${MONEY_SECTION_BRIEF}`,
  BIRTH_CHART: `Write a full birth chart reading. Sections, in order: overview of the chart; Sun sign; Moon sign; Rising sign (skip if unknown, and say a birth time would add it); Mercury, Venus and Mars (one short section each); Jupiter and Saturn as growth and structure; strengths to lean into; gentle guidance for the year ahead.`,
  COMPATIBILITY: `Write a compatibility report for two people. Use both names if given. The data's "relationship" says what kind of relationship this is: write for exactly that kind (for friends, family or colleagues never frame it as romance; for a crush, write about the spark and how to get closer, not as an established couple). Sections, in order: overall dynamic and the score's meaning; how each person tends to show care and communicate; where you naturally flow; where you can grow together; everyday tips for this relationship. Never predict a breakup, cheating or other fearful outcomes.`,
};

export async function writeFullReading(params: {
  kind: ReportKind;
  locale: Locale;
  focus?: string | null;
  data: Record<string, unknown>;
}): Promise<FullReading> {
  if (env.mockAi) return mockFullReading(params.kind, params.locale);

  const system = `You are PalmVision, a thoughtful palm reader and astrologer who writes personal readings.
${REPORT_BRIEF[params.kind]}

Writing guidelines:
- Write everything in ${LANGUAGE_NAME[params.locale]}.
- Address the reader as "you". Every section must refer to concrete details from the data (line length, depth, shape, sign placements, houses, scores). Never mention a line, mark or placement that is not in the data. Avoid generic horoscope filler.
- If a palm line in the data has visible: false, say in one or two sentences that it does not show clearly on this palm, and do not describe or interpret it as if it did.
- 6 to 10 sections, each with a "basis" and 2 short paragraphs of 2 or 3 sentences.
- "basis" shows the reasoning: "seen" is the feature (e.g. "Your head line is long and slopes down."), "meaning" is the conclusion (e.g. "You think creatively and look at a problem from every side."). For an astrology section "seen" is the placement; for compatibility it is how the two people's features compare.
- First paragraph: how this shows up in the reader's daily life, with one recognisable example. Second paragraph: what to look out for or do next, as one specific action. Do not repeat the basis.
- The guidance section gives exactly three themes for the period ahead: for each, the feature behind it, the situation it points to, and one step to take.
- Highlights are the clearest conclusions, short (under 15 words each), and start with "You" or its natural equivalent.
${params.kind.startsWith("PALM") ? `\n${PALM_GUIDE}\n` : ""}

${rules(params.locale)}`;

  const payload = {
    focus: params.focus ?? null,
    ...params.data,
  };

  return structured({
    schema: fullReadingSchema,
    system,
    effort: "medium",
    maxTokens: 16000,
    timeoutMs: 240_000,
    content: [
      {
        type: "text",
        text: `Here is the reader's data as JSON. Write their report.\n\n<data>\n${JSON.stringify(payload, null, 2)}\n</data>`,
      },
    ],
  });
}

// ─── 2b. Translate a finished result (language switch) ───────────────────────

const translatableSchema = z.object({
  reading: fullReadingSchema,
  insights: z.object({ heart: z.string(), head: z.string(), life: z.string() }).nullable(),
  summary: compatibilitySummarySchema.nullable(),
});
export type Translatable = z.infer<typeof translatableSchema>;

/** Translates a reading (plus palm insights or compatibility summary) into another site language. */
export async function translateResult(params: {
  kind: ReportKind;
  locale: Locale;
  data: Translatable;
}): Promise<Translatable> {
  if (env.mockAi) {
    return {
      reading: mockFullReading(params.kind, params.locale),
      insights: params.data.insights && mockPalmAnalysis(params.locale).insights,
      summary: params.data.summary && mockCompatSummary(params.locale),
    };
  }
  return structured({
    schema: translatableSchema,
    system: `You translate a personal reading into ${LANGUAGE_NAME[params.locale]}.
Translate every text field faithfully and naturally. Keep the same structure: the same number of highlights, sections, paragraphs and questions, in the same order. Keep fields that are null as null. Do not add, remove or change meaning. Keep people's names as they are.
If a field is already in the target language, keep it as it is.

${rules(params.locale)}`,
    effort: "low",
    maxTokens: 16000,
    timeoutMs: 120_000,
    content: [{ type: "text", text: `Translate this JSON.\n\n<data>\n${JSON.stringify(params.data)}\n</data>` }],
  });
}

// ─── 3. Short compatibility summary (in request) ──────────────────────────────

export async function summarizeCompatibility(params: {
  locale: Locale;
  data: Record<string, unknown>;
}): Promise<z.infer<typeof compatibilitySummarySchema>> {
  if (env.mockAi) return mockCompatSummary(params.locale);
  return structured({
    schema: compatibilitySummarySchema,
    system: `You write a short, warm compatibility summary for two people, in ${LANGUAGE_NAME[params.locale]}. Base it on the signs, elements and score given, and write for the kind of relationship in "relationship" (only romantic for partners or a crush). The headline is under 10 words.\n\n${rules(params.locale)}`,
    effort: "low",
    maxTokens: 2000,
    timeoutMs: 14_000,
    content: [{ type: "text", text: `<data>\n${JSON.stringify(params.data)}\n</data>` }],
  });
}

// ─── 4. Daily horoscopes (cron) ───────────────────────────────────────────────

export async function writeDailyHoroscopes(params: {
  date: string; // YYYY-MM-DD
  locale: Locale;
  sky: Record<string, unknown>; // today's planet signs, from computeChart
}): Promise<DailyHoroscopeSet> {
  if (env.mockAi) return mockHoroscopes(params.locale);
  return structured({
    schema: dailyHoroscopeSchema,
    system: `You write daily horoscopes for all 12 zodiac signs, in ${LANGUAGE_NAME[params.locale]}.
Base each one on today's real planetary positions given in the data (e.g. which sign the Moon is in and how it relates to the reader's sign).
For each sign: "general" is 2-3 sentences, "love" and "work" are 1-2 sentences each, "mood" is one or two words, "luckyNumber" is 1-99.
"ratings" scores love, career, health and money from 1 to 5 for the day; they must agree with the text, and use the whole scale across the 12 signs rather than giving everyone 3 or 4.
"luckyTime" is a 2-hour window in Cambodia time written like 14:00–16:00. "luckyColor" is a colour with its name and #RRGGBB hex. "compatibleSign" is the sign they get on best with, chosen from the sky, not always the same element. "dos" and "donts" are 2-3 short, concrete actions each (under 8 words), matching the text.
Return exactly 12 entries, one per sign, each clearly distinct.

${rules(params.locale)}`,
    effort: "medium",
    maxTokens: 16000,
    timeoutMs: 240_000,
    content: [
      {
        type: "text",
        text: `Date: ${params.date}\n<sky>\n${JSON.stringify(params.sky)}\n</sky>`,
      },
    ],
  });
}
