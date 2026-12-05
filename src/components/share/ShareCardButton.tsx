"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { drawShareCard, type ShareCardParams } from "@/lib/share-card";

type Status = "making" | "downloaded" | "copied" | "copyFailed" | "failed" | null;

/**
 * "Share my result card" button. Opens a preview of the PNG card with
 * Download, Copy image and (where the browser can share files) Share.
 */
export function ShareCardButton({
  card,
  fileName,
  className = "btn-outline",
}: {
  /** Everything the card shows except the locale-independent footer. */
  card: Omit<ShareCardParams, "footer">;
  fileName: string;
  className?: string;
}) {
  const t = useTranslations("share");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>(null);
  const [canShare, setCanShare] = useState(false);
  const [canCopy, setCanCopy] = useState(false);

  // Drop a stale card when the result or language changes.
  const cardKey = JSON.stringify(card);
  useEffect(() => {
    setFile(null);
    setUrl(null);
  }, [cardKey]);
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);

  async function open() {
    dialogRef.current?.showModal();
    setCanCopy(typeof ClipboardItem !== "undefined" && !!navigator.clipboard?.write);
    if (file) return setStatus(null);
    setStatus("making");
    try {
      const blob = await drawShareCard({ ...card, footer: t("cardFooter") });
      const f = new File([blob], fileName, { type: "image/png" });
      setFile(f);
      setUrl(URL.createObjectURL(blob));
      setCanShare(!!navigator.canShare?.({ files: [f] }));
      setStatus(null);
    } catch {
      setStatus("failed");
    }
  }

  function download() {
    if (!file || !url) return;
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setStatus("downloaded");
  }

  async function copy() {
    if (!file) return;
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": file })]);
      setStatus("copied");
    } catch {
      setStatus("copyFailed");
    }
  }

  async function share() {
    if (!file) return;
    setStatus(null);
    try {
      // Files only: adding text makes some targets (e.g. macOS "Copy") paste a file path instead of the image.
      await navigator.share({ files: [file] });
    } catch (err) {
      if (!(err instanceof DOMException && err.name === "AbortError")) download();
    }
  }

  return (
    <>
      <button type="button" className={className} onClick={open}>
        {t("button")}
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby="share-card-title"
        className="m-auto w-[min(92vw,460px)] rounded-3xl bg-white p-5 text-ink shadow-2xl backdrop:bg-ink/60"
        onClick={(e) => e.target === dialogRef.current && dialogRef.current.close()}
      >
        <div className="flex items-center justify-between gap-4">
          <h2 id="share-card-title" className="text-2xl text-navy">
            {t("previewTitle")}
          </h2>
          <button type="button" className="btn-ghost" onClick={() => dialogRef.current?.close()} aria-label={t("close")}>
            ✕
          </button>
        </div>

        <div className="mt-3 aspect-[4/5] w-full overflow-hidden rounded-2xl bg-navy">
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element -- local blob URL
            <img src={url} alt={t("previewAlt")} className="h-full w-full object-contain" />
          ) : (
            <div className="flex h-full items-center justify-center text-sky">{status === "failed" ? "" : t("making")}</div>
          )}
        </div>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-center">
          {canShare && (
            <button type="button" className="btn-primary" onClick={share} disabled={!file}>
              {t("shareAction")}
            </button>
          )}
          <button type="button" className={canShare ? "btn-outline" : "btn-primary"} onClick={download} disabled={!file}>
            {t("download")}
          </button>
          {canCopy && (
            <button type="button" className="btn-outline" onClick={copy} disabled={!file}>
              {t("copy")}
            </button>
          )}
        </div>

        <p aria-live="polite" className="mt-3 min-h-[1.5em] text-center text-sm text-ink/70">
          {status && status !== "making" && t(status)}
        </p>
      </dialog>
    </>
  );
}
