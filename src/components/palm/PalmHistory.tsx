"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  clearHistory,
  deleteHistory,
  historyEnabled,
  HISTORY_EVENT,
  listHistory,
  setHistoryEnabled,
  type PalmHistoryEntry,
} from "@/lib/palm-history";

/**
 * "Your history": readings saved automatically in this browser. Open one to see
 * it again, delete it, clear them all, or switch saving off.
 */
export function PalmHistory({ onOpen, activeId }: { onOpen: (entry: PalmHistoryEntry) => void; activeId?: string | null }) {
  const t = useTranslations("palm.history");
  const tp = useTranslations("palm");
  const locale = useLocale();
  const [entries, setEntries] = useState<PalmHistoryEntry[] | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [confirmClear, setConfirmClear] = useState(false);

  const refresh = useCallback(() => {
    setEnabled(historyEnabled());
    void listHistory().then(setEntries);
  }, []);

  useEffect(() => {
    refresh();
    window.addEventListener(HISTORY_EVENT, refresh);
    return () => window.removeEventListener(HISTORY_EVENT, refresh);
  }, [refresh]);

  const dateFmt = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" });

  return (
    <section className="rounded-2xl border border-white/10 bg-[#0f1c3d]/80 p-5 backdrop-blur-[14px] sm:p-6" aria-labelledby="pv-history-title">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="pv-history-title" className="text-2xl text-white">
            {t("title")}
            {entries && entries.length > 0 && <span className="ml-2 align-middle text-sm font-medium text-white/65">({entries.length})</span>}
          </h2>
          <p className="mt-1 text-sm text-white/65">{t("subtitle")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {/* Keep (save automatically) or stop saving. */}
          <label className="flex cursor-pointer items-center gap-2 text-sm text-[#f8fafc]">
            <input
              type="checkbox"
              role="switch"
              className="peer sr-only"
              checked={enabled}
              onChange={(e) => {
                setEnabled(e.target.checked);
                setHistoryEnabled(e.target.checked);
              }}
            />
            <span
              className="relative h-6 w-11 rounded-full bg-white/15 transition-colors peer-checked:bg-[#e8b96a] peer-focus-visible:outline-2 peer-focus-visible:outline-[#e8b96a] after:absolute after:top-0.5 after:left-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-5"
              aria-hidden
            />
            {t("keep")}
          </label>
          {entries && entries.length > 0 &&
            (confirmClear ? (
              <span className="flex items-center gap-2">
                <button
                  type="button"
                  className="rounded-xl border border-[#f87171]/40 bg-[#f87171]/10 px-3 py-1.5 text-sm font-semibold text-[#fecaca] hover:bg-[#f87171]/20"
                  onClick={() => {
                    setConfirmClear(false);
                    void clearHistory();
                  }}
                >
                  {t("clearConfirm")}
                </button>
                <button type="button" className="rounded-xl px-3 py-1.5 text-sm text-white/65 hover:text-white" onClick={() => setConfirmClear(false)}>
                  {t("cancel")}
                </button>
              </span>
            ) : (
              <button
                type="button"
                className="rounded-xl border border-white/10 px-3 py-1.5 text-sm font-semibold text-[#f8fafc] hover:border-[#f87171]/60 hover:text-[#fecaca]"
                onClick={() => setConfirmClear(true)}
              >
                {t("clear")}
              </button>
            ))}
        </div>
      </div>

      {!enabled && <p className="mt-4 rounded-xl border border-[#fbbf24]/30 bg-[#fbbf24]/10 px-3 py-2 text-sm text-[#fde68a]">{t("off")}</p>}

      {entries === null ? (
        <div className="mt-5 h-24 animate-pulse rounded-xl bg-white/[0.03]" aria-busy="true" />
      ) : entries.length === 0 ? (
        <p className="mt-5 rounded-xl border border-dashed border-white/10 px-4 py-6 text-center text-sm text-white/65">{t("empty")}</p>
      ) : (
        <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {entries.map((entry) => {
            const active = entry.id === activeId;
            return (
              <li
                key={entry.id}
                className={`flex gap-3 rounded-xl border p-3 transition-colors ${active ? "border-[#e8b96a]/60 bg-[#e8b96a]/10" : "border-white/10 bg-white/[0.02]"}`}
              >
                <div className="h-20 w-16 shrink-0 overflow-hidden rounded-lg bg-black">
                  {entry.photo?.dataUrl && (
                    // eslint-disable-next-line @next/next/no-img-element -- stored data URL thumbnail
                    <img src={entry.photo.dataUrl} alt="" className={`h-full w-full object-cover ${entry.photo.mirrored ? "-scale-x-100" : ""}`} />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-white">
                    {entry.hand ? tp(`hand.${entry.hand}`) : t("palm")}
                    {active && <span className="ml-2 text-xs font-medium text-[#e8b96a]">{t("viewing")}</span>}
                  </p>
                  <p className="text-xs text-white/65">
                    <time dateTime={entry.createdAt}>{dateFmt.format(new Date(entry.createdAt))}</time>
                  </p>
                  <p className="mt-1 line-clamp-2 text-xs text-white/80">{entry.data.insights.heart}</p>
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      className="rounded-lg bg-[#e8b96a] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#f6e7c8] disabled:opacity-60"
                      disabled={active}
                      onClick={() => onOpen(entry)}
                    >
                      {t("open")}
                    </button>
                    <button
                      type="button"
                      className="rounded-lg border border-white/10 px-2.5 py-1 text-xs font-medium text-white/65 hover:border-[#f87171]/60 hover:text-[#fecaca]"
                      onClick={() => void deleteHistory(entry.id)}
                      aria-label={t("deleteLabel", { date: dateFmt.format(new Date(entry.createdAt)) })}
                    >
                      {t("delete")}
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
