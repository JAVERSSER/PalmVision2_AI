"use client";

import { useTranslations } from "next-intl";

/** "Translating…" / "Couldn't translate" note shown above a result after a language switch. */
export function TranslationStatus({ translating, failed }: { translating: boolean; failed: boolean }) {
  const t = useTranslations("report");
  if (translating) {
    return (
      <p role="status" className="mx-auto mb-4 flex max-w-xl items-center justify-center gap-3 text-navy">
        <span className="h-5 w-5 animate-spin rounded-full border-2 border-sky border-t-navy" aria-hidden />
        {t("translating")}
      </p>
    );
  }
  if (failed) {
    return (
      <p role="alert" className="field-error mx-auto mb-4 max-w-xl text-center">
        {t("translateFailed")}
      </p>
    );
  }
  return null;
}
