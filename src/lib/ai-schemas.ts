import { z } from "zod";
import { SIGNS } from "./zodiac";

/**
 * JSON shapes Claude must return (enforced with structured outputs).
 * Kept free of min/max constraints, which structured outputs does not support;
 * ranges are clamped in code where needed.
 */

const lineObservation = z.object({
  visible: z.boolean(),
  length: z.enum(["short", "medium", "long"]),
  depth: z.enum(["faint", "moderate", "deep"]),
  shape: z.string().describe("The path: where it starts, how it runs (straight, curved, sloping) and where it ends, e.g. 'curves up and ends under the index finger'"),
  notes: z.string().describe("One or two sentences on what is visible, including any fork, break, chain or branch you can really see, in English"),
});

export const palmAnalysisSchema = z.object({
  isPalm: z.boolean().describe("True only if the image shows the inner side of a human hand"),
  clearEnough: z.boolean().describe("True if the main lines can be read"),
  problem: z.enum(["none", "not_a_palm", "too_blurry", "too_dark", "lines_not_visible"]),
  handShape: z.object({
    type: z.enum(["earth", "air", "fire", "water"]),
    notes: z.string(),
  }),
  lines: z.object({
    heart: lineObservation,
    head: lineObservation,
    life: lineObservation,
    fate: lineObservation,
  }),
  mounts: z.array(
    z.object({
      name: z.enum(["venus", "jupiter", "saturn", "apollo", "mercury", "moon", "mars"]),
      prominence: z.enum(["low", "medium", "high"]),
      notes: z.string(),
    }),
  ),
  insights: z
    .object({
      heart: z.string(),
      head: z.string(),
      life: z.string(),
    })
    .describe("One or two warm sentences each, written in the user's language"),
});
export type PalmAnalysis = z.infer<typeof palmAnalysisSchema>;

export const fullReadingSchema = z.object({
  title: z.string(),
  intro: z.string().describe("Two or three sentences that speak directly to the reader"),
  highlights: z.array(z.string()).describe("Three to five short key takeaways"),
  sections: z.array(
    z.object({
      heading: z.string(),
      basis: z
        .object({
          seen: z.string().describe("The concrete feature in the data this section rests on, under 20 words"),
          meaning: z.string().describe("What that feature says about the reader, in one plain, direct sentence under 25 words"),
        })
        .nullable()
        .describe("Null only if the data has nothing concrete for this section, e.g. the line is not visible"),
      paragraphs: z.array(z.string()),
    }),
  ),
  reflectionQuestions: z.array(z.string()).describe("Three gentle questions for the reader"),
  closing: z.string(),
});
export type FullReading = z.infer<typeof fullReadingSchema>;

const rating = z.number().int().describe("1 (challenging) to 5 (excellent)");

export const dailyHoroscopeSchema = z.object({
  signs: z.array(
    z.object({
      sign: z.enum(SIGNS),
      general: z.string(),
      love: z.string(),
      work: z.string(),
      mood: z.string().describe("One or two words"),
      luckyNumber: z.number().int(),
      ratings: z.object({ love: rating, career: rating, health: rating, money: rating }),
      luckyColor: z.object({
        name: z.string().describe("Colour name in the output language, one or two words"),
        hex: z.string().describe("The colour as #RRGGBB"),
      }),
      luckyTime: z.string().describe("Day: a time window like 14:00–16:00. Week or month: the best day or dates"),
      compatibleSign: z.enum(SIGNS).describe("The sign this reader gets on best with in this period"),
      dos: z.array(z.string()).describe("2 or 3 short things to do, each under 8 words"),
      donts: z.array(z.string()).describe("2 or 3 short things to avoid, each under 8 words"),
    }),
  ),
});
export type DailyHoroscopeSet = z.infer<typeof dailyHoroscopeSchema>;
export type HoroscopeRatings = DailyHoroscopeSet["signs"][number]["ratings"];
export type HoroscopeContent = Omit<DailyHoroscopeSet["signs"][number], "sign">;

export const compatibilitySummarySchema = z.object({
  headline: z.string(),
  summary: z.string().describe("Two or three sentences"),
});

// ─── Palm line tracing (pixel coordinates of each crease on the photo) ─────────

const tracedLine = z.object({
  visible: z.boolean().describe("True only if this crease can actually be seen on the photo"),
  confidence: z
    .enum(["clear", "uncertain"])
    .describe("clear: the crease is plainly visible along most of its path; uncertain: faint, broken, or you are unsure where it runs"),
  points: z
    .array(z.object({ x: z.number().describe("Pixels from the left edge"), y: z.number().describe("Pixels from the top edge") }))
    .describe("6 to 10 points placed exactly on the dark groove of the crease, in drawing order; empty if not visible"),
});

export const palmLineTraceSchema = z.object({
  side: z
    .enum(["palm", "back", "unclear"])
    .describe(
      "Which side of the hand faces the camera. palm: the inner side (palm creases, no fingernails visible). back: the back of the hand (knuckles, fingernails, veins, tendons, hair). unclear: you can't tell for sure, or it isn't a hand",
    ),
  heart: tracedLine,
  head: tracedLine,
  life: tracedLine,
  fate: tracedLine,
});
export type PalmLineTrace = z.infer<typeof palmLineTraceSchema>;
