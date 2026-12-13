"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { jumpToTop } from "@/lib/jump-to-top";
import type { PalmHistoryEntry } from "@/lib/palm-history";
import { useTranslatedResult } from "@/lib/use-translated-result";
import { TranslationStatus } from "@/components/report/TranslationStatus";
import { DarkPage } from "./DarkPage";
import { PalmHistory } from "./PalmHistory";
import { PalmResult } from "./PalmResult";

/** History page: every reading saved in this browser; open one to read it again. */
export function HistoryView() {
  const t = useTranslations("palm.history");
  const router = useRouter();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [open, setOpen] = useState<PalmHistoryEntry | null>(null);
  // Shown in the current language (translated if it was written in another one).
  const { result, translating, failed } = useTranslatedResult("pv-history-tr", open?.data.type ?? "PALM", open?.data ?? null, open?.locale);

  function show(entry: PalmHistoryEntry | null) {
    setOpen(entry);
    jumpToTop();
  }

  return (
    <DarkPage>
      {open && result ? (
        <>
          <button
            type="button"
            onClick={() => show(null)}
            className="mb-6 inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#a78bfa]/16 bg-white/[0.02] px-4 text-sm font-semibold text-[#f8fafc] hover:border-[#a78bfa] hover:bg-[#a78bfa]/8"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M15 5l-7 7 7 7" />
            </svg>
            {t("back")}
          </button>
          <TranslationStatus translating={translating} failed={failed} dark />
          <PalmResult data={result} photo={open.photo} headingRef={headingRef} onRestart={() => router.push("/palm")} />
        </>
      ) : (
        <>
          <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#d8b56d]">{t("eyebrow")}</p>
              <h1 className="mt-1 text-3xl text-white sm:text-4xl">{t("pageTitle")}</h1>
              <p className="mt-2 max-w-2xl text-[#a1a1aa]">{t("pageSubtitle")}</p>
            </div>
            <Link
              href="/palm"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[linear-gradient(135deg,#f1d79a,#d8b56d)] px-5 py-2.5 text-sm font-semibold text-[#1a1406] shadow-[0_8px_28px_-10px_#d8b56d99] transition hover:-translate-y-px hover:brightness-[1.06]"
            >
              {t("newScan")}
            </Link>
          </header>
          <PalmHistory onOpen={show} />
        </>
      )}
    </DarkPage>
  );
}
