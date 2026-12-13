/** Wordmark: a small line-art palm inside a circle + the name. */
export function Logo({ dark = false }: { dark?: boolean }) {
  const color = dark ? "#0e2f6b" : "#ffffff";
  return (
    <span className="flex items-center gap-2">
      <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden fill="none">
        <circle cx="16" cy="16" r="15" stroke={color} strokeWidth="1.5" opacity="0.6" />
        <path
          d="M12 25c-.5-3-1.5-5-3-7.5-1-1.7-.4-2.9.9-2.3l2.1 2.3V9.5c0-1.5 2-1.5 2 0V15l.3-7c0-1.6 2.2-1.6 2.2 0l.1 7 .6-6c.2-1.5 2.2-1.3 2.1.2l-.4 6.6 1-4.6c.4-1.4 2.2-1 2 .4L21 19c-.5 2.5-.8 4-1 6"
          stroke={color}
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M13.5 20.5c1.5-.8 3.5-.8 5.5.3" stroke={dark ? "#ff6f91" : "#e8b96a"} strokeWidth="1.4" strokeLinecap="round" />
      </svg>
      <span className={`font-display text-2xl leading-none ${dark ? "text-navy" : "text-white"}`} style={{ fontFamily: "var(--font-instrument), serif" }}>
        PalmVision <span className={dark ? "text-rose" : "text-[#e8b96a]"}>AI</span>
      </span>
    </span>
  );
}
