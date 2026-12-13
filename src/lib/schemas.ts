import { z } from "zod";
import { RELATIONS } from "./compat";

/**
 * Request validation shared by the browser forms and the API routes.
 * The server always re-validates; client-side use is only for early feedback.
 */

export const HANDS = ["left", "right"] as const;
export const FOCUSES = ["love", "career", "money", "personality", "year"] as const;
export type Focus = (typeof FOCUSES)[number];

const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((v) => {
    const d = new Date(`${v}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.getUTCFullYear() >= 1900 && d <= new Date();
  }, "invalid_date");

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

export const birthSchema = z
  .object({
    birthDate: date,
    birthTime: time.optional().nullable(),
    timeUnknown: z.boolean().default(false),
    placeId: z.string().min(1).max(300).optional().nullable(),
    placeLabel: z.string().max(300).optional().nullable(),
  })
  .refine((b) => b.timeUnknown || !!b.birthTime, { message: "time_required", path: ["birthTime"] });

export type BirthFields = z.infer<typeof birthSchema>;

const contact = {
  locale: z.enum(["en", "km"]),
};

/** Palm lines traced in the browser, as positions on the upright palm crop. */
const tracedLine = z.object({
  status: z.enum(["clear", "uncertain", "none"]),
  points: z.array(z.object({ x: z.number().min(-1).max(2), y: z.number().min(-1).max(2) })).max(12),
});
export const palmLinesSchema = z.object({ heart: tracedLine, head: tracedLine, life: tracedLine, fate: tracedLine });
export type PalmLinesInput = z.infer<typeof palmLinesSchema>;

/** Palm flow: sent as multipart form-data; "data" holds this JSON, "photo" the image. */
export const palmRequestSchema = z.object({
  ...contact,
  hand: z.enum(HANDS),
  focus: z.enum(FOCUSES),
  birth: birthSchema.optional().nullable(),
  lines: palmLinesSchema.optional().nullable(),
});

export const birthChartRequestSchema = z.object({
  ...contact,
  birth: birthSchema,
  name: z.string().trim().max(80).optional(),
});

const person = z.object({
  name: z.string().trim().max(80).optional(),
  birth: birthSchema,
});

/** Compatibility by birth data ("dates") or by two palm photos ("palms", multipart). */
const relation = z.enum(RELATIONS).default("love");
export const compatibilityRequestSchema = z.discriminatedUnion("mode", [
  z.object({ ...contact, relation, mode: z.literal("dates"), a: person, b: person }),
  z.object({
    ...contact,
    relation,
    mode: z.literal("palms"),
    a: z.object({ name: z.string().trim().max(80).optional(), lines: palmLinesSchema.optional().nullable() }),
    b: z.object({ name: z.string().trim().max(80).optional(), lines: palmLinesSchema.optional().nullable() }),
  }),
]);

export const READING_TYPES = ["PALM", "PALM_PLUS_ASTRO", "BIRTH_CHART", "COMPATIBILITY"] as const;
export type ReadingType = (typeof READING_TYPES)[number];

/**
 * PDF download: the browser sends back the reading it was given, so nothing has
 * to be stored. Lengths are capped so the endpoint can't be used to render huge files.
 */
const text = (max: number) => z.string().max(max);
export const pdfRequestSchema = z.object({
  locale: contact.locale,
  type: z.enum(READING_TYPES),
  name: z.string().trim().max(80).optional().nullable(),
  reading: z.object({
    title: text(200),
    intro: text(2000),
    highlights: z.array(text(300)).max(10),
    sections: z.array(z.object({ heading: text(200), basis: z.object({ seen: text(600), meaning: text(800) }).nullable().default(null), paragraphs: z.array(text(3000)).max(6) })).max(14),
    reflectionQuestions: z.array(text(400)).max(8),
    closing: text(2000),
  }),
});

export const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
