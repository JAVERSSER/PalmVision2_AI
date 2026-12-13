import type { Element, Modality, RulerKey, Sign } from "@/lib/zodiac";

/** One sign's lesson: everything a reader learns on /horoscope/[sign]. */
export interface SignLesson {
  /** What the sign's picture shows, e.g. "The Ram". */
  symbol: string;
  /** Short motto, e.g. "I am". */
  motto: string;
  /** One-sentence summary shown under the title. */
  summary: string;
  /** Personality overview, a few short paragraphs. */
  overview: string[];
  strengths: string[];
  challenges: string[];
  love: string;
  work: string;
  careers: string[];
  friends: string;
  /** The life lesson this sign is learning. */
  lesson: string;
  /** How to get along with someone of this sign. */
  tips: string[];
  /** Story and constellation behind the sign. */
  myth: string;
  /** Part of the body traditionally linked to the sign. */
  body: string;
  /** Traditional colours and stone. */
  colors: string;
  stone: string;
}

/** General lessons shown on the /horoscope hub. */
export interface ZodiacBasics {
  intro: { title: string; body: string[] };
  sunSign: { title: string; body: string[] };
  elements: Record<Element, string>;
  modalities: Record<Modality, string>;
  planets: Partial<Record<RulerKey, string>>;
}

export type LessonBook = { signs: Record<Sign, SignLesson>; basics: ZodiacBasics };
