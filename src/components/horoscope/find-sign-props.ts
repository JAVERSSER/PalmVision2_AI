import "server-only";
import { getFormatter, getTranslations } from "next-intl/server";
import { signDateRange } from "@/components/home/ZodiacGrid";
import { SIGNS, type Sign } from "@/lib/zodiac";
import type { FindSignLabels } from "./FindSign";

/** Translated names, date ranges, month names and labels for <FindSign>. */
export async function findSignProps() {
  const f = await getTranslations("findSign");
  const z = await getTranslations("zodiac");
  const h = await getTranslations("horoscope");
  const format = await getFormatter();

  const names = Object.fromEntries(SIGNS.map((s) => [s, z(s)])) as Record<Sign, string>;
  const ranges = Object.fromEntries(
    await Promise.all(SIGNS.map(async (s) => [s, h("dates", await signDateRange(s))] as const)),
  ) as Record<Sign, string>;
  const months = Array.from({ length: 12 }, (_, i) => format.dateTime(new Date(Date.UTC(2000, i, 1)), { month: "long", timeZone: "UTC" }));
  const labels: FindSignLabels = {
    title: f("title"),
    subtitle: f("subtitle"),
    day: f("day"),
    month: f("month"),
    result: f.raw("result") as string,
    read: f("read"),
    thisIsYours: f("thisIsYours"),
    save: f("save"),
    saved: f("saved"),
    remember: f("remember"),
    cusp: f.raw("cusp") as string,
    cuspCta: f("cuspCta"),
  };
  return { names, ranges, months, labels, notYours: f("notYours") };
}
