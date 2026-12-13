"use client";

import { useEffect, useState } from "react";

/** Sticky "In this lesson" list that highlights the section being read. */
export function LessonToc({ title, items }: { title: string; items: { id: string; label: string }[] }) {
  const [active, setActive] = useState(items[0]?.id);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-20% 0px -65% 0px" },
    );
    items.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [items]);

  return (
    <nav aria-label={title} className="rounded-3xl border border-white/10 bg-[#0f1c3d]/80 p-5">
      <p className="text-[11px] tracking-[1px] text-white/55 uppercase">{title}</p>
      <ol className="mt-3 space-y-1">
        {items.map((item, i) => (
          <li key={item.id}>
            <a
              href={`#${item.id}`}
              aria-current={active === item.id ? "true" : undefined}
              className={`flex min-h-9 items-center gap-3 rounded-xl px-2 text-sm transition-colors ${
                active === item.id ? "bg-[#e8b96a]/10 font-semibold text-[#f6e7c8]" : "text-white/70 hover:text-[#f6e7c8]"
              }`}
            >
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs ${
                  active === item.id ? "bg-[#e8b96a] text-[#0b1530]" : "bg-white/10 text-white/70"
                }`}
              >
                {i + 1}
              </span>
              {item.label}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
