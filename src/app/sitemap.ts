import type { MetadataRoute } from "next";
import { localePath, siteUrl } from "@/lib/seo";
import { SIGNS } from "@/lib/zodiac";

/** sitemap.xml: every public page in both languages, with hreflang alternates. */
export default function sitemap(): MetadataRoute.Sitemap {
  const pages: { path: string; priority: number; freq: "daily" | "weekly" | "yearly" }[] = [
    { path: "/", priority: 1, freq: "weekly" },
    { path: "/palm", priority: 0.9, freq: "weekly" },
    { path: "/birth-chart", priority: 0.9, freq: "weekly" },
    { path: "/compatibility", priority: 0.8, freq: "weekly" },
    { path: "/horoscope", priority: 0.8, freq: "weekly" },
    ...SIGNS.map((s) => ({ path: `/horoscope/${s}`, priority: 0.7, freq: "yearly" as const })),
    { path: "/contact", priority: 0.3, freq: "yearly" },
    { path: "/privacy", priority: 0.2, freq: "yearly" },
    { path: "/terms", priority: 0.2, freq: "yearly" },
    { path: "/disclaimer", priority: 0.2, freq: "yearly" },
  ];
  const base = siteUrl();
  return pages.flatMap(({ path, priority, freq }) =>
    (["en", "km"] as const).map((locale) => ({
      url: `${base}${localePath(locale, path)}`,
      changeFrequency: freq,
      priority,
      alternates: { languages: { en: `${base}${localePath("en", path)}`, km: `${base}${localePath("km", path)}` } },
    })),
  );
}
