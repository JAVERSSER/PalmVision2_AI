"use client";

import { useEffect, useRef } from "react";
import { useLocale, useTranslations } from "next-intl";

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, opts: Record<string, unknown>) => string;
      remove: (id: string) => void;
      reset: (id: string) => void;
    };
    __turnstileLoading?: Promise<void>;
  }
}

/** Loads the Turnstile script once per page. */
function loadScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  window.__turnstileLoading ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Turnstile failed to load"));
    document.head.appendChild(s);
  });
  return window.__turnstileLoading;
}

/**
 * Cloudflare Turnstile widget. Calls onToken with a fresh token, or null when
 * it expires. Change `resetKey` to force a new challenge (e.g. after a failed submit).
 */
export function Turnstile({ onToken, resetKey = 0 }: { onToken: (token: string | null) => void; resetKey?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const locale = useLocale();
  const t = useTranslations("captcha");
  const onTokenRef = useRef(onToken);
  onTokenRef.current = onToken;

  useEffect(() => {
    let widgetId: string | undefined;
    let cancelled = false;
    onTokenRef.current(null);
    loadScript()
      .then(() => {
        if (cancelled || !ref.current || !window.turnstile) return;
        // Trim stray spaces/quotes that can sneak in when pasting the key into a hosting dashboard.
        const sitekey = (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "").trim().replace(/^["']|["']$/g, "");
        if (!sitekey) console.error("Turnstile: NEXT_PUBLIC_TURNSTILE_SITE_KEY is empty in this build");
        widgetId = window.turnstile.render(ref.current, {
          sitekey,
          language: locale === "km" ? "auto" : "en",
          theme: "light",
          callback: (token: string) => onTokenRef.current(token),
          "expired-callback": () => onTokenRef.current(null),
          "error-callback": (code: string) => {
            console.error(`Turnstile error code: ${code} (sitekey starts with "${sitekey.slice(0, 6)}")`);
            onTokenRef.current(null);
          },
        });
      })
      .catch(console.error);
    return () => {
      cancelled = true;
      if (widgetId && window.turnstile) window.turnstile.remove(widgetId);
    };
  }, [locale, resetKey]);

  return (
    <div>
      <p className="field-label">{t("label")}</p>
      <div ref={ref} className="min-h-[65px]" aria-live="polite" />
    </div>
  );
}
