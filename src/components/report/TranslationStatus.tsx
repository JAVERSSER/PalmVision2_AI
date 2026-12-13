"use client";

import { useTranslations } from "next-intl";

/** "Translating…" / "Couldn't translate" note shown above a result after a language switch. */
export function TranslationStatus({ translating, failed, dark = false }: { translating: boolean; failed: boolean; dark?: boolean }) {
  const t = useTranslations("report");
  if (translating) {
    return (
      <p role="status" className={`mx-auto mb-4 flex max-w-xl items-center justify-center gap-3 ${dark ? "text-[#f8fafc]" : "text-navy"}`}>
        <span className={`h-5 w-5 animate-spin rounded-full border-2 ${dark ? "border-white/20 border-t-[#e8b96a]" : "border-sky border-t-navy"}`} aria-hidden />
        {t("translating")}
      </p>
    );
  }
  if (failed) {
    return (
      <p role="alert" className={`mx-auto mb-4 max-w-xl text-center ${dark ? "text-sm font-medium text-[#fecaca]" : "field-error"}`}>
        {t("translateFailed")}
      </p>
    );
  }
  return null;
}
