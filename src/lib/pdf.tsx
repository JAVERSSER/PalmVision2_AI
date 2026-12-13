import "server-only";
import path from "node:path";
import { Document, Font, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import type { Style } from "@react-pdf/stylesheet";
import type { FullReading } from "./ai-schemas";
import { emailCopy, formatDate, reportTypeName } from "./email-copy";
import type { Locale } from "@/i18n/routing";

/**
 * PDF report rendered with @react-pdf/renderer.
 * Fonts are bundled in src/assets/fonts (Latin: Instrument Serif + Figtree,
 * Khmer: Noto Sans Khmer) and shipped with the function via outputFileTracingIncludes.
 */
const fontDir = path.join(process.cwd(), "src/assets/fonts");
let fontsRegistered = false;
function registerFonts() {
  if (fontsRegistered) return;
  Font.register({ family: "Instrument Serif", src: path.join(fontDir, "instrument-serif-latin-400-normal.woff") });
  Font.register({
    family: "Figtree",
    fonts: [
      { src: path.join(fontDir, "figtree-latin-400-normal.woff") },
      { src: path.join(fontDir, "figtree-latin-700-normal.woff"), fontWeight: 700 },
    ],
  });
  Font.register({
    family: "Noto Sans Khmer",
    fonts: [
      { src: path.join(fontDir, "noto-sans-khmer-khmer-400-normal.woff") },
      { src: path.join(fontDir, "noto-sans-khmer-khmer-700-normal.woff"), fontWeight: 700 },
    ],
  });
  // Never hyphenate: it breaks Khmer clusters and looks odd in short paragraphs.
  Font.registerHyphenationCallback((word) => [word]);
  fontsRegistered = true;
}

/**
 * Khmer layout workaround.
 * react-pdf's line breaker mis-measures Khmer clusters (pre-base vowels are
 * reordered during shaping): lines break inside words and trailing characters
 * get dropped. So for Khmer we:
 *  1. split text into words with ICU's Khmer dictionary (Intl.Segmenter),
 *  2. render each word as its own <Text> inside a flex-wrap row, so flexbox
 *     (not the line breaker) decides where lines wrap, and
 *  3. pad each word with zero-width spaces, which absorb the character the
 *     shaper would otherwise drop at the end of a run.
 * Verified visually with mixed Khmer/Latin text.
 */
const segmenter = new Intl.Segmenter("km", { granularity: "word" });
const ZW_PAD = "\u200B\u200B";
const TEXT_STYLE_KEYS = new Set(["fontSize", "fontFamily", "fontWeight", "color", "lineHeight", "letterSpacing", "textTransform"]);

// react-pdf style object (type lives in its stylesheet package; type-only import).
type PdfStyle = Style;

/** Paragraph-safe text: plain <Text> for English, word-flow layout for Khmer. */
function PdfText({ text, style = {}, locale }: { text: string; style?: PdfStyle; locale: Locale }) {
  if (locale !== "km") return <Text style={style}>{text}</Text>;
  const textStyle: PdfStyle = {};
  const boxStyle: PdfStyle = {};
  for (const [k, v] of Object.entries(style)) {
    (TEXT_STYLE_KEYS.has(k) ? textStyle : boxStyle)[k as keyof Style] = v as never;
  }
  const parts = Array.from(segmenter.segment(text), (seg) => seg.segment);
  const space = Number(textStyle.fontSize ?? 11) * 0.3;
  return (
    <View style={{ ...boxStyle, flexDirection: "row", flexWrap: "wrap" }}>
      {parts.map((part, i) =>
        /^\s+$/.test(part) ? null : (
          <Text key={i} style={{ ...textStyle, marginRight: /^\s+$/.test(parts[i + 1] ?? "") ? space : 0 }}>
            {part + ZW_PAD}
          </Text>
        ),
      )}
    </View>
  );
}

const navy = "#0e2f6b";
const rose = "#ff6f91";
const ink = "#0b1a33";

function makeStyles(locale: Locale) {
  const body = locale === "km" ? "Noto Sans Khmer" : "Figtree";
  const display = locale === "km" ? "Noto Sans Khmer" : "Instrument Serif";
  return StyleSheet.create<Record<string, PdfStyle>>({
    page: { padding: "48 52 64 52", fontFamily: body, fontSize: 11, color: ink },
    // lineHeight lives on the content wrapper, not the page: an inherited
    // multiplier pushes the absolutely positioned footer off the page.
    content: { lineHeight: locale === "km" ? 1.65 : 1.55 },
    cover: { backgroundColor: navy, color: "#ffffff", padding: 56, fontFamily: body, justifyContent: "space-between" },
    brand: { fontFamily: display, fontSize: 22, color: "#ffffff" },
    coverType: { fontSize: 11, letterSpacing: locale === "km" ? 0 : 1.5, color: "#cfe0ff", marginTop: 160, textTransform: "uppercase" },
    coverTitle: { fontFamily: display, fontSize: locale === "km" ? 28 : 40, marginTop: 12, lineHeight: 1.3 },
    coverMeta: { fontSize: 11, color: "#cfe0ff", marginTop: 4 },
    h2: { fontFamily: display, fontSize: locale === "km" ? 17 : 22, color: navy, marginTop: 18, marginBottom: 6, fontWeight: locale === "km" ? 700 : 400 },
    p: { marginBottom: 8 },
    box: { backgroundColor: "#ffe1e9", borderRadius: 10, padding: 14, marginVertical: 12 },
    basis: { backgroundColor: "#eef4ff", borderRadius: 8, padding: 10, marginBottom: 8 },
    boxTitle: { fontWeight: 700, marginBottom: 4 },
    bullet: { flexDirection: "row", marginBottom: 3 },
    dot: { width: 12, color: rose },
    footer: { position: "absolute", bottom: 28, left: 52, right: 52, flexDirection: "row", justifyContent: "space-between", fontSize: 8.5, color: "#4a5875" },
  });
}

function ReportDocument({
  reading,
  locale,
  type,
  name,
  createdAt,
}: {
  reading: FullReading;
  locale: Locale;
  type: string;
  name?: string | null;
  createdAt: Date;
}) {
  const s = makeStyles(locale);
  const c = emailCopy(locale);
  const T = (props: { text: string; style?: PdfStyle }) => <PdfText locale={locale} {...props} />;

  const bulletList = (items: string[]) =>
    items.map((item) => (
      <View key={item} style={s.bullet}>
        <Text style={s.dot}>•</Text>
        <T text={item} style={{ flex: 1 }} />
      </View>
    ));

  return (
    <Document title={reading.title} author="PalmVision AI" language={locale}>
      <Page size="A4" style={s.cover}>
        <View>
          <Text style={s.brand}>PalmVision AI</Text>
          <T text={reportTypeName(locale, type)} style={s.coverType} />
          <T text={reading.title} style={s.coverTitle} />
          {name ? <T text={`${c.pdfFor}: ${name}`} style={{ ...s.coverMeta, marginTop: 24 }} /> : null}
          <T text={`${c.pdfCreated}: ${formatDate(locale, createdAt)}`} style={name ? s.coverMeta : { ...s.coverMeta, marginTop: 24 }} />
        </View>
        <T text={c.disclaimer} style={{ fontSize: 9, color: "#cfe0ff" }} />
      </Page>

      <Page size="A4" style={s.page} wrap>
        {/* Disclaimer + page number, repeated on every page */}
        <View style={s.footer} fixed>
          <T text={c.disclaimer} style={{ flex: 1, marginRight: 12 }} />
          <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
        </View>

        <View style={s.content}>
        <T text={reading.intro} style={s.p} />
        {reading.highlights.length > 0 && (
          <View style={s.box} wrap={false}>
            <T text={c.highlights} style={s.boxTitle} />
            {bulletList(reading.highlights)}
          </View>
        )}
        {reading.sections.map((section) => (
          <View key={section.heading}>
            <View minPresenceAhead={60}>
              <T text={section.heading} style={s.h2} />
            </View>
            {section.basis ? (
              <View style={s.basis} wrap={false}>
                <T text={c.seen} style={{ fontSize: 9, color: "#4a5875" }} />
                <T text={section.basis.seen} style={{ marginBottom: 5 }} />
                <T text={c.meaning} style={{ fontSize: 9, color: "#4a5875" }} />
                <T text={section.basis.meaning} style={{ fontWeight: 700, color: navy }} />
              </View>
            ) : null}
            {section.paragraphs.map((p, i) => (
              <T key={i} text={p} style={s.p} />
            ))}
          </View>
        ))}
        {reading.reflectionQuestions.length > 0 && (
          <View style={s.box} wrap={false}>
            <T text={c.reflect} style={s.boxTitle} />
            {bulletList(reading.reflectionQuestions)}
          </View>
        )}
        <T text={reading.closing} style={s.p} />
        </View>

      </Page>
    </Document>
  );
}

export async function renderReportPdf(params: {
  reading: FullReading;
  locale: Locale;
  type: string;
  name?: string | null;
  createdAt: Date;
}): Promise<Buffer> {
  registerFonts();
  return renderToBuffer(<ReportDocument {...params} />);
}
