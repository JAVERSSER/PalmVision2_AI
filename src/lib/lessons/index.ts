import en from "./en";
import km from "./km";
import type { LessonBook } from "./types";

export type { LessonBook, SignLesson, ZodiacBasics } from "./types";

/** Static zodiac lessons for a locale (English is the fallback). */
export function lessonBook(locale: string): LessonBook {
  return locale === "km" ? km : en;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  answer: number;
}

/**
 * Builds a quiz question with the right answer and two wrong ones, in a
 * stable shuffled order (same on server and client, so no hydration mismatch).
 */
export function quizQuestion(question: string, correct: string, pool: string[], seed: number): QuizQuestion {
  const wrong = [...new Set(pool.filter((p) => p !== correct))];
  const picks = [wrong[seed % wrong.length], wrong[(seed + 3) % wrong.length]].filter((v, i, a) => a.indexOf(v) === i);
  const options = [correct, ...picks];
  const shift = seed % options.length;
  const rotated = [...options.slice(shift), ...options.slice(0, shift)];
  return { question, options: rotated, answer: rotated.indexOf(correct) };
}
