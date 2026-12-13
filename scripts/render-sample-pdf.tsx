/**
 * Dev utility: renders sample PDF reports (EN + KM) without a database, to
 * check layout and Khmer text rendering. Run with:  npm run pdf:sample -- <outDir>
 */
import fs from "node:fs";
import path from "node:path";
import React from "react";
import type { FullReading } from "../src/lib/ai-schemas";

// jiti compiles JSX with the classic runtime, which expects a global React.
(globalThis as unknown as { React: typeof React }).React = React;

const km: FullReading = {
  title: "ការអានបាតដៃរបស់អ្នក",
  intro: "បាតដៃរបស់អ្នកប្រាប់រឿងរ៉ាវអំពីមនុស្សម្នាក់ដែលស្រឡាញ់ដោយស្មោះត្រង់ និងគិតយ៉ាងហ្មត់ចត់មុននឹងសម្រេចចិត្ត។",
  highlights: ["ខ្សែបេះដូងវែង និងជ្រៅ", "ការស្រមើស្រមៃដែលមានតុល្យភាព", "ថាមពលសប្បុរសសម្រាប់ការផ្លាស់ប្ដូរ"],
  sections: [
    {
      heading: "ខ្សែបេះដូង",
      basis: { seen: "ខ្សែបេះដូងរបស់អ្នកវែង និងជ្រៅ។", meaning: "អ្នកស្រឡាញ់អស់ពីចិត្ត ហើយអារម្មណ៍របស់អ្នកមិនងាយប្រែប្រួលទេ។" },
      paragraphs: [
        "ខ្សែបេះដូងរបស់អ្នកកោងឡើងទៅម្រាមដៃចង្អុល៖ អ្នកស្រឡាញ់ដោយភាពកក់ក្ដៅ និងមានក្ដីសង្ឃឹមខ្ពស់ចំពោះមនុស្សជាទីស្រឡាញ់។ ខ្សែក្បាលដែលស្ថិរ និងទេរបន្តិច បង្ហាញពីការស្រមើស្រមៃដែលមានតុល្យភាពជាមួយការគិតជាក់ស្ដែង។ ".repeat(3),
        "នៅពេលដែលអ្នកទុកចិត្តនរណាម្នាក់ អ្នកផ្ដល់ឲ្យទាំងស្រុង។ ខែខាងមុខនេះអញ្ជើញអ្នកឲ្យនិយាយពីតម្រូវការរបស់អ្នកដោយបើកចំហ។",
      ],
    },
    { heading: "ខ្សែក្បាល", basis: null, paragraphs: ["ការគិតរបស់អ្នកមានរបៀបរៀបរយ ប៉ុន្តែក៏មានកន្លែងសម្រាប់ក្តីស្រមៃដែរ។ ".repeat(6)] },
  ],
  reflectionQuestions: ["តើអ្វីនឹងធ្វើឲ្យសប្ដាហ៍នេះស្រាលជាងមុន?", "តើអ្នកចង់ប្រាប់នរណាម្នាក់ពីអ្វី?"],
  closing: "សូមអរគុណដែលបានចែករំលែកបាតដៃរបស់អ្នកជាមួយយើង។",
};

const en: FullReading = {
  title: "Your palm reading",
  intro: "Your palm tells the story of someone who loves sincerely and thinks carefully before deciding.",
  highlights: ["A long, deep heart line", "Imagination balanced with practicality", "Generous energy for change"],
  sections: [
    { heading: "Heart line", basis: { seen: "Your heart line is long and deep.", meaning: "You love wholeheartedly, and your feelings stay steady." }, paragraphs: ["Your heart line curves up toward your index finger, a sign of warmth and high hopes for the people you love. ".repeat(4)] },
    { heading: "Head line", basis: null, paragraphs: ["A steady, gently sloping head line suggests imagination balanced by practical thinking. ".repeat(5)] },
  ],
  reflectionQuestions: ["What would make this week feel lighter?"],
  closing: "Thank you for sharing your palm with us.",
};

async function main() {
  const { renderReportPdf } = await import("../src/lib/pdf");
  const out = process.argv[2] ?? ".";
  for (const [locale, reading] of [["km", km], ["en", en]] as const) {
    const pdf = await renderReportPdf({ reading, locale, type: "PALM", name: "Sample Reader", createdAt: new Date() });
    fs.writeFileSync(path.join(out, `sample-${locale}.pdf`), pdf);
    console.log(`wrote sample-${locale}.pdf (${pdf.length} bytes)`);
  }
}
main();
