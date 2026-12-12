"use client";

import { writeMySign } from "@/lib/my-sign";
import { useMySign } from "@/lib/use-my-sign";
import type { Sign } from "@/lib/zodiac";

/** "Set as my sign" toggle on a sign page; the choice is remembered in a cookie. */
export function MySignButton({ sign, labels }: { sign: Sign; labels: { set: string; saved: string; remove: string } }) {
  const mine = useMySign();
  const isMine = mine === sign;
  const base = "inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-sm transition";

  if (isMine) {
    return (
      <span className="inline-flex items-center gap-1">
        <span className={`${base} border border-[#e8b96a]/50 bg-[#e8b96a]/10 font-semibold text-[#f6e7c8]`}>
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
            <path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z" />
          </svg>
          {labels.saved}
        </span>
        <button type="button" onClick={() => writeMySign(null)} className="min-h-10 rounded-full px-3 text-sm text-white/55 underline-offset-4 hover:text-white hover:underline">
          {labels.remove}
        </button>
      </span>
    );
  }
  return (
    <button type="button" onClick={() => writeMySign(sign)} className={`${base} border border-white/15 text-white/85 hover:border-[#e8b96a]/60 hover:text-[#f6e7c8]`}>
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z" />
      </svg>
      {labels.set}
    </button>
  );
}
