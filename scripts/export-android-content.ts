/**
 * Copies the zodiac lessons and the website's text for the zodiac and
 * compatibility pages into the Android app, so both stay word-for-word the same.
 *
 *   npm run android:content
 *
 * Writes plamvision_android/app/src/main/assets/content/{en,km}.json.
 * Run it again whenever src/lib/lessons/* or messages/*.json change.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import en from "../src/lib/lessons/en";
import km from "../src/lib/lessons/km";

const root = join(__dirname, "..");
const out = join(root, "plamvision_android/app/src/main/assets/content");
mkdirSync(out, { recursive: true });

type Messages = Record<string, Record<string, unknown>>;

for (const [locale, lessons] of [["en", en], ["km", km]] as const) {
  const m = JSON.parse(readFileSync(join(root, `messages/${locale}.json`), "utf8")) as Messages;
  const signPage = m.signPage as Record<string, unknown>;
  const pick = (from: Record<string, unknown>, keys: string[]) => Object.fromEntries(keys.map((k) => [k, from[k]]));
  const text = {
    nav: pick(m.nav, ["zodiac", "compatibility", "birthChart"]),
    zodiac: m.zodiac,
    elements: m.elements,
    planets: m.planets,
    lessons: m.lessons,
    signPage: pick(signPage, ["title", "center", "wheelLabel", "modalities", "polarities", "mySign", "mySignHome", "kw"]),
    findSign: m.findSign,
    compat: m.compat,
    chartForm: m.chartForm,
    horoscope: m.horoscope,
    birth: pick(m.birth, ["date", "time"]),
    common: pick(m.common, ["startOver", "sending", "writing", "loading", "retry"]),
    errors: pick(m.errors, ["place_not_found", "invalid_date"]),
    dates: (m.horoscope as Record<string, unknown>).dates,
  };
  writeFileSync(join(out, `${locale}.json`), JSON.stringify({ lessons, text }, null, 1) + "\n");
  console.log(`Wrote ${locale}.json`);
}
