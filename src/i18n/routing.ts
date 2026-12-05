import { defineRouting } from "next-intl/routing";

/**
 * English is served without a prefix (/palm), Khmer under /km (/km/palm).
 */
export const routing = defineRouting({
  locales: ["en", "km"],
  defaultLocale: "en",
  localePrefix: "as-needed",
});

export type Locale = (typeof routing.locales)[number];

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (routing.locales as readonly string[]).includes(value);
}
