"use client";

import { useState } from "react";
import type { QuizQuestion } from "@/lib/lessons";
import { DARK } from "@/components/compat/relations";

export interface SignQuizLabels {
  check: string;
  correct: string;
  wrong: string;
  score: string; // "{n} / {total}"
  retry: string;
  pickAll: string;
}

/** Short self-test at the end of a sign lesson. */
export function SignQuiz({ questions, labels }: { questions: QuizQuestion[]; labels: SignQuizLabels }) {
  const [picked, setPicked] = useState<(number | null)[]>(() => questions.map(() => null));
  const [checked, setChecked] = useState(false);
  const allPicked = picked.every((p) => p !== null);
  const score = picked.filter((p, i) => p === questions[i].answer).length;

  return (
    <div>
      <ol className="space-y-5">
        {questions.map((q, qi) => (
          <li key={q.question} className="rounded-2xl border border-white/10 bg-[#0b1530] p-4 sm:p-5">
            <p className="text-[15px] font-semibold text-white">
              {qi + 1}. {q.question}
            </p>
            <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label={q.question}>
              {q.options.map((opt, oi) => {
                const selected = picked[qi] === oi;
                const isAnswer = q.answer === oi;
                let tone = selected ? "border-[#e8b96a] bg-[#e8b96a]/15 text-[#f6e7c8]" : "border-white/15 text-white/80 hover:border-[#e8b96a]/60";
                if (checked && isAnswer) tone = "border-[#2dd4a8] bg-[#2dd4a8]/15 text-[#8ef0d2]";
                else if (checked && selected) tone = "border-[#ff6f91] bg-[#ff6f91]/15 text-[#ffb8c8]";
                return (
                  <button
                    key={opt}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={checked}
                    onClick={() => setPicked((p) => p.map((v, i) => (i === qi ? oi : v)))}
                    className={`min-h-10 cursor-pointer rounded-[10px] border px-4 text-sm font-medium transition-colors disabled:cursor-default ${tone}`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
            {checked && (
              <p className={`mt-2 text-sm font-medium ${picked[qi] === q.answer ? "text-[#8ef0d2]" : "text-[#ffb8c8]"}`}>
                {picked[qi] === q.answer ? labels.correct : `${labels.wrong} ${q.options[q.answer]}`}
              </p>
            )}
          </li>
        ))}
      </ol>

      <div className="mt-5 flex flex-wrap items-center gap-4" aria-live="polite">
        {checked ? (
          <>
            <p className="font-serif text-2xl text-[#e8b96a]">
              {labels.score.replace("{n}", String(score)).replace("{total}", String(questions.length))}
            </p>
            <button
              type="button"
              onClick={() => {
                setPicked(questions.map(() => null));
                setChecked(false);
              }}
              className={DARK.ghostButton}
            >
              {labels.retry}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              disabled={!allPicked}
              onClick={() => setChecked(true)}
              className={DARK.goldButton}
            >
              {labels.check}
            </button>
            {!allPicked && <p className="text-sm text-white/55">{labels.pickAll}</p>}
          </>
        )}
      </div>
    </div>
  );
}
