"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { FullReading } from "@/lib/ai-schemas";
import type { ReadingType } from "@/lib/schemas";

const isIOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isMobile = () => isIOS() || /Android|Mobi/i.test(navigator.userAgent);
const isInAppBrowser = () => /FBAN|FBAV|FB_IAB|Instagram|Messenger|Line\/|Telegram|TikTok|musical_ly|; wv\)/i.test(navigator.userAgent);

/**
 * The full written reading, shown on the page, with a "Download PDF" button.
 * The PDF is made on demand from this same reading: nothing is stored anywhere.
 */
export function ReadingPreview({ reading, type, name }: { reading: FullReading; type: ReadingType; name?: string | null }) {
  const t = useTranslations("report");
  const footer = useTranslations("footer");
  const errors = useTranslations("errors");
  const locale = useLocale();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [downloaded, setDownloaded] = useState(false);

  // Nothing is stored: warn before the tab closes or reloads if the PDF was never downloaded.
  useEffect(() => {
    if (downloaded) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = t("leaveWarning");
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [downloaded, t]);

  // Facebook, Messenger, Instagram, TikTok… in-app browsers often can't save files at all.
  const [inAppBrowser, setInAppBrowser] = useState(false);
  useEffect(() => setInAppBrowser(isInAppBrowser()), []);

  const sectionId = (i: number) => `reading-section-${i + 1}`;

  // Ready PDF waiting for a second tap (phones): browsers there block downloads not started by a tap.
  const [ready, setReady] = useState<File | null>(null);
  const fileName = `palmvision-${type.toLowerCase().replace(/_/g, "-")}.pdf`;

  /** Hands the file to the browser. Must run straight from a tap (no await before it). */
  async function savePdf(file: File) {
    // iPhone/iPad: the share sheet ("Save to Files", AirDrop, Messages…) is the reliable way to keep a file.
    if (isIOS() && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: file.name });
        setDownloaded(true);
        setReady(null);
        return;
      } catch (err) {
        if ((err as Error)?.name === "AbortError") return; // the user closed the sheet
      }
    }
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    setDownloaded(true);
    setReady(null);
  }

  async function downloadPdf() {
    if (ready) return void savePdf(ready);
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/report-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale, type, name: name || null, reading }),
      });
      if (!res.ok) throw new Error(`PDF request failed: ${res.status}`);
      const blob = await res.blob();
      const file = new File([blob], fileName, { type: "application/pdf" });
      // Desktop: download right away. Phones: the wait above used up the tap, so ask for one more.
      if (isMobile()) setReady(file);
      else await savePdf(file);
    } catch {
      setError(errors("generic"));
    } finally {
      setBusy(false);
    }
  }

  const downloadLabel = busy ? t("downloading") : ready ? t("savePdf") : t("downloadPdf");

  return (
    <article className="overflow-clip rounded-3xl bg-white shadow-sm">
      <header className="bg-navy px-6 py-10 text-white sm:px-10">
        <p className="text-sm font-semibold tracking-wide text-sky uppercase">
          {t("previewLabel")}
          {name && <> · {t("forName", { name })}</>}
        </p>
        <h2 className="mt-3 text-4xl sm:text-5xl">{reading.title}</h2>
        <p className="mt-4 max-w-xl text-white/80">{t("previewBody")}</p>
      </header>

      <div className="px-6 py-10 sm:px-10">
        <p className="text-xl leading-relaxed">{reading.intro}</p>

        {reading.highlights.length > 0 && (
          <aside className="mt-8 rounded-3xl bg-blush p-6">
            <h3 className="text-2xl text-navy">{t("highlights")}</h3>
            <ul className="mt-3 space-y-2">
              {reading.highlights.map((h) => (
                <li key={h} className="flex gap-3">
                  <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose" aria-hidden />
                  {h}
                </li>
              ))}
            </ul>
          </aside>
        )}

        {reading.sections.length > 1 && (
          <nav aria-label={t("contents")} className="mt-8">
            <h3 className="eyebrow">{t("contents")}</h3>
            <ol className="mt-3 flex flex-wrap gap-2">
              {reading.sections.map((s, i) => (
                <li key={s.heading}>
                  <a href={`#${sectionId(i)}`} className="inline-block rounded-full bg-mist px-4 py-1.5 text-sm font-semibold text-navy hover:bg-sky">
                    {s.heading}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        )}

        {reading.sections.map((s, i) => (
          <section key={s.heading} id={sectionId(i)} className="mt-10 scroll-mt-24">
            <h3 className="text-3xl text-navy">{s.heading}</h3>
            {s.paragraphs.map((p, i) => (
              <p key={i} className="mt-4 leading-relaxed text-ink/90">
                {p}
              </p>
            ))}
          </section>
        ))}

        {reading.reflectionQuestions.length > 0 && (
          <aside className="mt-10 rounded-3xl bg-mist p-6">
            <h3 className="text-2xl text-navy">{t("reflect")}</h3>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              {reading.reflectionQuestions.map((q) => (
                <li key={q}>{q}</li>
              ))}
            </ul>
          </aside>
        )}

        <p className="mt-10 text-lg">{reading.closing}</p>
        <p className="mt-10 border-t border-sky pt-6 text-sm font-semibold">{footer("disclaimerText")}</p>
      </div>

      {/* Stays at the bottom of the screen while the reading is in view. */}
      <div className="sticky bottom-0 z-30 border-t border-sky bg-white/95 px-6 py-4 backdrop-blur sm:px-10">
        <div className="flex flex-col items-center gap-2 sm:flex-row sm:justify-between">
          <p className="text-center text-sm text-ink/75 sm:text-left">
            {ready ? t("pdfReady") : downloaded ? t("downloaded") : t("notSaved")}
          </p>
          <button type="button" className="btn-primary w-full shrink-0 sm:w-auto" onClick={downloadPdf} disabled={busy}>
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M12 3v12m0 0-5-5m5 5 5-5M5 21h14" />
            </svg>
            {downloadLabel}
          </button>
        </div>
        {inAppBrowser && !downloaded && (
          <p className="mt-2 text-center text-sm text-ink/75 sm:text-right">{t("openInBrowser")}</p>
        )}
        {error && (
          <p role="alert" className="mt-2 text-center text-sm font-semibold text-rose-600 sm:text-right">
            {error}
          </p>
        )}
      </div>
    </article>
  );
}
