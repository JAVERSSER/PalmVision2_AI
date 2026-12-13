import type { Relation } from "@/lib/compat";

/** Icon and accent colour of each relationship type (labels live in messages under compat.rel). */
export const RELATION_STYLE: Record<Relation, { icon: string; join: string; color: string }> = {
  love: { icon: "💞", join: "❤️", color: "#ff6f91" },
  crush: { icon: "💘", join: "✨", color: "#ff7ac8" },
  friends: { icon: "🤝", join: "🤝", color: "#f0b44c" },
  family: { icon: "🏡", join: "💛", color: "#4fd18b" },
  work: { icon: "💼", join: "⚡", color: "#7cc6ff" },
};

/** Shared night-sky look, matching the zodiac sign and birth chart pages. */
export const DARK = {
  page: "bg-[#0b1530] bg-[radial-gradient(ellipse_at_top,#16275a_0%,#0b1530_55%,#070e22_100%)] text-white",
  panel: "rounded-3xl border border-white/10 bg-[#0f1c3d]/80 p-5 sm:p-6",
  gold: "#e8b96a",
  input:
    "block min-h-11 w-full rounded-[10px] border border-white/10 bg-[#0b1530] px-3 py-2.5 text-white [color-scheme:dark] placeholder:text-white/35 focus:border-[#e8b96a] focus:outline-none",
  label: "mb-1.5 block text-[13px] text-white/65",
  goldButton:
    "min-h-12 cursor-pointer rounded-[10px] bg-[linear-gradient(110deg,#f6e7c8,#e8b96a)] px-8 py-3 text-[15px] font-extrabold text-[#0b1530] transition-opacity disabled:cursor-not-allowed disabled:opacity-50",
  ghostButton:
    "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[10px] border border-white/20 px-6 py-2.5 font-semibold text-white transition-colors hover:border-[#e8b96a] hover:text-[#f6e7c8]",
};

/** 0 = best tier … 3 = lowest; scores run 45–97. */
export function tierIndex(total: number) {
  return total >= 85 ? 0 : total >= 72 ? 1 : total >= 60 ? 2 : 3;
}
