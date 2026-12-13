import type { Locale } from "@/i18n/routing";
import en from "../../messages/en.json";
import km from "../../messages/km.json";

/**
 * Strings used in emails and PDFs (rendered outside a page request, so they
 * don't go through next-intl). Shared names (zodiac, report types) come from
 * the main message catalogues so they never drift.
 */
const COPY = {
  en: {
    preview: "Your PalmVision reading is ready",
    greeting: "Hello,",
    readyIntro: "Your reading is ready. We've attached it as a PDF, and you can open it online any time.",
    open: "Open my reading",
    highlights: "Highlights",
    keep: "Keep this email: the link is your private key to this reading.",
    linksSubject: "Your PalmVision report links",
    linksIntro: "Here are all the readings linked to this email address.",
    linksPending: "still being written",
    horoscopeSubject: (sign: string) => `Your ${sign} horoscope for today`,
    horoscopeAllSubject: "Today's horoscope for every sign",
    horoscopeAllIntro: "Add your birth date in any reading and we'll send just your own sign.",
    readMore: "Read more",
    love: "Love",
    work: "Work",
    mood: "Mood",
    lucky: "Lucky number",
    unsubscribe: "Unsubscribe from daily horoscopes",
    why: "You're receiving this because you asked for a free daily horoscope.",
    disclaimer: en.footer.disclaimerText,
    pdfFor: "Prepared for",
    pdfCreated: "Created",
    reflect: en.report.reflect,
    seen: en.report.seen,
    meaning: en.report.meaning,
    page: "Page",
  },
  km: {
    preview: "ការអាន PalmVision របស់អ្នករួចរាល់ហើយ",
    greeting: "សួស្ដី",
    readyIntro: "ការអានរបស់អ្នករួចរាល់ហើយ។ យើងបានភ្ជាប់វាជា PDF ហើយអ្នកអាចបើកមើលលើអ៊ីនធឺណិតបានគ្រប់ពេល។",
    open: "បើកការអានរបស់ខ្ញុំ",
    highlights: "ចំណុចសំខាន់ៗ",
    keep: "សូមរក្សាអ៊ីមែលនេះ៖ តំណនេះជាកូនសោឯកជនសម្រាប់ការអានរបស់អ្នក។",
    linksSubject: "តំណរបាយការណ៍ PalmVision របស់អ្នក",
    linksIntro: "នេះជាការអានទាំងអស់ដែលភ្ជាប់ជាមួយអាសយដ្ឋានអ៊ីមែលនេះ។",
    linksPending: "កំពុងសរសេរ",
    horoscopeSubject: (sign: string) => `ហោរាសាស្ត្ររាសី${sign} សម្រាប់ថ្ងៃនេះ`,
    horoscopeAllSubject: "ហោរាសាស្ត្រថ្ងៃនេះសម្រាប់រាសីទាំងអស់",
    horoscopeAllIntro: "បន្ថែមថ្ងៃកំណើតក្នុងការអានណាមួយ នោះយើងនឹងផ្ញើតែរាសីរបស់អ្នក។",
    readMore: "អានបន្ថែម",
    love: "ស្នេហា",
    work: "ការងារ",
    mood: "អារម្មណ៍",
    lucky: "លេខសំណាង",
    unsubscribe: "ឈប់ទទួលហោរាសាស្ត្រប្រចាំថ្ងៃ",
    why: "អ្នកទទួលអ៊ីមែលនេះ ដោយសារអ្នកបានស្នើសុំហោរាសាស្ត្រប្រចាំថ្ងៃឥតគិតថ្លៃ។",
    disclaimer: km.footer.disclaimerText,
    pdfFor: "រៀបចំសម្រាប់",
    pdfCreated: "បង្កើតនៅ",
    reflect: km.report.reflect,
    seen: km.report.seen,
    meaning: km.report.meaning,
    page: "ទំព័រ",
  },
} as const;

export function emailCopy(locale: Locale) {
  return COPY[locale];
}

export function zodiacName(locale: Locale, sign: string): string {
  const names = (locale === "km" ? km : en).zodiac as Record<string, string>;
  return names[sign] ?? sign;
}

export function reportTypeName(locale: Locale, type: string): string {
  const types = (locale === "km" ? km : en).report.types as Record<string, string>;
  return types[type] ?? type;
}

export function formatDate(locale: Locale, date: Date): string {
  return new Intl.DateTimeFormat(locale === "km" ? "km-KH" : "en-GB", { dateStyle: "long", timeZone: "Asia/Phnom_Penh" }).format(date);
}
