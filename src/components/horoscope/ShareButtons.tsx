"use client";

import { useState, useSyncExternalStore } from "react";

const noop = () => () => {};

/**
 * Share row of a sign page: the phone's own share sheet (with the card image when
 * the browser allows files), Facebook, Telegram, copy link and download the card.
 */
export function ShareButtons({
  url,
  title,
  text,
  imageUrl,
  fileName,
  labels,
}: {
  url: string;
  title: string;
  text: string;
  imageUrl: string;
  fileName: string;
  labels: { share: string; facebook: string; telegram: string; copy: string; copied: string; download: string };
}) {
  const [copied, setCopied] = useState(false);
  // Known only in the browser; false during server rendering so the markup matches.
  const canShare = useSyncExternalStore(noop, () => "share" in navigator, () => false);

  async function nativeShare() {
    try {
      const blob = await fetch(imageUrl).then((r) => (r.ok ? r.blob() : null));
      const file = blob ? new File([blob], fileName, { type: "image/png" }) : null;
      if (file && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ title, text: `${text}\n${url}`, files: [file] });
      } else {
        await navigator.share({ title, text, url });
      }
    } catch {
      // Cancelled by the user, or the share sheet failed: nothing to do.
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt(labels.copy, url);
    }
  }

  const btn =
    "inline-flex min-h-10 items-center gap-2 rounded-full border border-white/15 px-4 text-sm text-white/85 transition hover:border-[#e8b96a]/60 hover:text-[#f6e7c8]";
  const enc = encodeURIComponent;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {canShare && (
        <button type="button" onClick={nativeShare} className={`${btn} border-[#e8b96a]/50 bg-[#e8b96a]/10 font-semibold text-[#f6e7c8]`}>
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 3v12M7 8l5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" />
          </svg>
          {labels.share}
        </button>
      )}
      <a className={btn} href={`https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`} target="_blank" rel="noopener noreferrer">
        {labels.facebook}
      </a>
      <a className={btn} href={`https://t.me/share/url?url=${enc(url)}&text=${enc(text)}`} target="_blank" rel="noopener noreferrer">
        {labels.telegram}
      </a>
      <button type="button" onClick={copy} className={btn} aria-live="polite">
        {copied ? labels.copied : labels.copy}
      </button>
      <a className={btn} href={imageUrl} download={fileName}>
        {labels.download}
      </a>
    </div>
  );
}
