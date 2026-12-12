"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { Link } from "@/i18n/navigation";

/** One row of the Lucky tab; `swatch` shows a colour dot, `href` makes the value a link. */
export interface LuckyRow {
  label: string;
  value: string;
  swatch?: string;
  href?: string;
}

export interface SignTrait {
  label: string;
  value: number; // 0–100
  color: string;
}

type TabKey = "overview" | "love" | "work" | "lucky";

/** Right-hand panel of the sign page: tab bar, trait bars + radar, today's reading. */
export function SignTabs({
  tabs,
  title,
  subtitle,
  traits,
  general,
  love,
  work,
  lucky,
}: {
  tabs: Record<TabKey, string>;
  title: string;
  subtitle: string;
  traits: SignTrait[];
  general: string;
  love: string;
  work: string;
  lucky: LuckyRow[];
}) {
  const keys: TabKey[] = ["overview", "love", "work", "lucky"];
  const [active, setActive] = useState<TabKey>("overview");
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKey(e: KeyboardEvent, i: number) {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (i + step + keys.length) % keys.length;
    setActive(keys[next]);
    refs.current[next]?.focus();
  }

  return (
    <div className="flex h-full flex-col">
      <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-white/10">
        {keys.map((k, i) => (
          <button
            key={k}
            ref={(el) => {
              refs.current[i] = el;
            }}
            role="tab"
            id={`tab-${k}`}
            aria-controls={`panel-${k}`}
            aria-selected={active === k}
            tabIndex={active === k ? 0 : -1}
            onClick={() => setActive(k)}
            onKeyDown={(e) => onKey(e, i)}
            className={`-mb-px min-h-11 shrink-0 border-b-2 px-3 text-sm whitespace-nowrap transition-colors ${
              active === k ? "border-[#e8b96a] font-semibold text-white" : "border-transparent text-white/60 hover:text-white"
            }`}
          >
            {tabs[k]}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`panel-${active}`} aria-labelledby={`tab-${active}`} className="flex flex-1 flex-col pt-5">
        {active === "overview" && (
          <>
            <h2 className="text-2xl text-white">{title}</h2>
            <p className="mt-1 text-sm text-white/60">{subtitle}</p>
            <div className="mt-5 grid grid-cols-[1fr_auto] items-center gap-4">
              <ul className="space-y-3.5">
                {traits.map((tr) => (
                  <li key={tr.label}>
                    <div className="flex justify-between text-sm text-white/85">
                      <span>{tr.label}</span>
                      <span className="tabular-nums text-white/60">{tr.value}%</span>
                    </div>
                    <div className="mt-1.5 h-2 rounded-full bg-white/10">
                      <div className="h-2 rounded-full" style={{ width: `${tr.value}%`, background: tr.color }} />
                    </div>
                  </li>
                ))}
              </ul>
              <Radar traits={traits} />
            </div>
            <Reading text={general} />
          </>
        )}
        {active === "love" && <Reading title={tabs.love} text={love} />}
        {active === "work" && <Reading title={tabs.work} text={work} />}
        {active === "lucky" && (
          <dl className="grid gap-3">
            {lucky.map((row) => (
              <div key={row.label} className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                <dt className="text-sm text-white/65">{row.label}</dt>
                <dd className="flex items-center justify-end gap-2 text-right font-semibold text-[#f6e7c8]">
                  {row.swatch && <span className="h-4 w-4 shrink-0 rounded-full border border-white/30" style={{ background: row.swatch }} aria-hidden="true" />}
                  {row.href ? (
                    <Link href={row.href} className="underline decoration-[#e8b96a]/40 underline-offset-4 hover:decoration-[#e8b96a]">
                      {row.value}
                    </Link>
                  ) : (
                    row.value
                  )}
                </dd>
              </div>
            ))}
          </dl>
        )}

      </div>
    </div>
  );
}

function Reading({ title, text }: { title?: string; text: string }) {
  return (
    <div className="mt-5 rounded-2xl border border-[#e8b96a]/35 bg-[#e8b96a]/[0.06] p-4">
      {title && <h3 className="mb-2 text-xl text-[#f6e7c8]">{title}</h3>}
      <p className="text-[15px] leading-relaxed text-white/85">{text}</p>
    </div>
  );
}

/** Four-axis radar (top, right, bottom, left) of the trait scores. */
function Radar({ traits }: { traits: SignTrait[] }) {
  const c = 60;
  const r = 46;
  const dirs = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ];
  const shape = traits
    .slice(0, 4)
    .map((tr, i) => `${c + dirs[i][0] * r * (tr.value / 100)},${c + dirs[i][1] * r * (tr.value / 100)}`)
    .join(" ");
  return (
    <svg viewBox="0 0 120 120" className="h-28 w-28 sm:h-32 sm:w-32" aria-hidden="true">
      {[1, 0.66, 0.33].map((k) => (
        <polygon
          key={k}
          points={dirs.map(([x, y]) => `${c + x * r * k},${c + y * r * k}`).join(" ")}
          fill="none"
          stroke="#ffffff"
          strokeOpacity="0.15"
        />
      ))}
      {dirs.map(([x, y], i) => (
        <line key={i} x1={c} y1={c} x2={c + x * r} y2={c + y * r} stroke="#ffffff" strokeOpacity="0.15" />
      ))}
      <polygon points={shape} fill="#e8b96a" fillOpacity="0.35" stroke="#e8b96a" strokeWidth="1.5" />
      {traits.slice(0, 4).map((tr, i) => (
        <circle key={tr.label} cx={c + dirs[i][0] * (r + 6)} cy={c + dirs[i][1] * (r + 6)} r="4" fill={tr.color} />
      ))}
    </svg>
  );
}
