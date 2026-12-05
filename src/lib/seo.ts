import type { Metadata } from "next";

/** Absolute site URL, safe on client and server. */
export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

/** Path for a locale under the "as-needed" prefix strategy. */
export function localePath(locale: string, path: string): string {
  const clean = path === "/" ? "" : path;
  return locale === "en" ? clean || "/" : `/${locale}${clean}`;
}

/** Canonical URL plus hreflang alternates for a page. */
export function alternates(locale: string, path: string): Metadata["alternates"] {
  return {
    canonical: localePath(locale, path),
    languages: {
      en: localePath("en", path),
      km: localePath("km", path),
      "x-default": localePath("en", path),
    },
  };
}
