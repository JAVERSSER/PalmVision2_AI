import type { Locale } from "@/i18n/routing";
import type { DailyHoroscopeSet, FullReading, PalmAnalysis } from "./ai-schemas";
import { SIGNS } from "./zodiac";

/**
 * Canned AI responses for MOCK_AI=1, so the full flow (UI, DB, PDF, email)
 * can be developed without calling the Claude API.
 */

const km = (locale: Locale, en: string, kmText: string) => (locale === "km" ? kmText : en);

export function mockPalmAnalysis(locale: Locale): PalmAnalysis {
  const line = (length: "short" | "medium" | "long", depth: "faint" | "moderate" | "deep") => ({
    visible: true,
    length,
    depth,
    shape: "gentle curve",
    notes: "Clearly visible in the photo.",
  });
  return {
    isPalm: true,
    clearEnough: true,
    problem: "none",
    handShape: { type: "water", notes: "Long fingers and an oval palm." },
    lines: {
      heart: line("long", "deep"),
      head: line("medium", "moderate"),
      life: line("long", "deep"),
      fate: line("medium", "faint"),
    },
    mounts: [{ name: "venus", prominence: "high", notes: "Full and soft." }],
    insights: {
      heart: km(locale,
        "Your heart line curves up toward your index finger: you love with warmth and keep high hopes for the people you care about.",
        "ខ្សែបេះដូងរបស់អ្នកកោងឡើងទៅរកម្រាមដៃចង្អុល៖ អ្នកស្រឡាញ់គេដោយកក់ក្ដៅ ហើយតែងមានក្ដីសង្ឃឹមខ្ពស់ចំពោះមនុស្សដែលអ្នកស្រឡាញ់។"),
      head: km(locale,
        "A steady, gently sloping head line suggests imagination balanced by practical thinking.",
        "ខ្សែក្បាលរបស់អ្នកនឹងនរ ហើយទេរចុះបន្តិចៗ បង្ហាញថាអ្នកមានការស្រមើស្រមៃ ដែលមានតុល្យភាពល្អជាមួយការគិតបែបជាក់ស្ដែង។"),
      life: km(locale,
        "Your life line sweeps wide around the thumb, a sign of generous energy and a love of new experiences.",
        "ខ្សែជីវិតរបស់អ្នកកោងធំទូលាយជុំវិញគល់មេដៃ ដែលជាសញ្ញានៃថាមពលដ៏ពោរពេញ និងចិត្តចូលចិត្តបទពិសោធន៍ថ្មីៗ។"),
    },
  };
}

export function mockFullReading(kind: string, locale: Locale): FullReading {
  const t = (en: string, kmText: string) => km(locale, en, kmText);
  const section = (heading: [string, string], basis: FullReading["sections"][number]["basis"], p1: [string, string], p2: [string, string]) => ({
    heading: t(...heading),
    basis,
    paragraphs: [t(...p1), t(...p2)],
  });
  return {
    title: t(`Your ${kind.toLowerCase().replace(/_/g, " ")} reading`, "ការអានរបស់អ្នក"),
    intro: t(
      "Your hands tell a story of warmth, careful thought and a love of new experiences. Here is what your lines say about you.",
      "បាតដៃរបស់អ្នកប្រាប់ពីភាពកក់ក្ដៅ ការគិតដោយប្រុងប្រយ័ត្ន និងចំណង់ចំពោះបទពិសោធន៍ថ្មីៗ។ នេះជាអ្វីដែលខ្សែបាតដៃរបស់អ្នកនិយាយអំពីអ្នក។",
    ),
    highlights: [
      t("You care deeply and show it through small, steady actions.", "អ្នកយកចិត្តទុកដាក់យ៉ាងជ្រាលជ្រៅ ហើយបង្ហាញវាតាមរយៈទង្វើតូចៗជាប្រចាំ។"),
      t("You think things through, then trust your own judgement.", "អ្នកគិតឲ្យបានល្អិតល្អន់ រួចទុកចិត្តលើការវិនិច្ឆ័យរបស់ខ្លួនឯង។"),
      t("New experiences give you energy.", "បទពិសោធន៍ថ្មីៗផ្ដល់ថាមពលដល់អ្នក។"),
      t("You earn best from work you build and shape yourself.", "អ្នករកប្រាក់បានល្អបំផុត ពីការងារដែលអ្នកកសាង និងរៀបចំដោយខ្លួនឯង។"),
    ],
    sections: [
      section(
        ["Heart line: how you love", "ខ្សែបេះដូង៖ របៀបដែលអ្នកស្រឡាញ់"],
        { seen: t("Your heart line is long and deep.", "ខ្សែបេះដូងរបស់អ្នកវែង និងជ្រៅ។"), meaning: t("You love wholeheartedly, and your feelings stay steady.", "អ្នកស្រឡាញ់អស់ពីចិត្ត ហើយអារម្មណ៍របស់អ្នកមិនងាយប្រែប្រួលទេ។") },
        ["Your heart line is long and clear. You give warmth freely and remember the small things that matter to people.", "ខ្សែបេះដូងរបស់អ្នកវែង និងច្បាស់។ អ្នកផ្ដល់ភាពកក់ក្ដៅដោយសេរី ហើយចងចាំរឿងតូចៗដែលសំខាន់ចំពោះអ្នកដទៃ។"],
        ["Try saying what you need as openly as you offer care to others.", "សាកល្បងប្រាប់ពីអ្វីដែលអ្នកត្រូវការដោយបើកចំហ ដូចដែលអ្នកតែងតែយកចិត្តទុកដាក់អ្នកដទៃដែរ។"],
      ),
      section(
        ["Head line: how you think", "ខ្សែក្បាល៖ របៀបដែលអ្នកគិត"],
        { seen: t("Your head line is medium length and slopes gently.", "ខ្សែក្បាលរបស់អ្នកមានប្រវែងមធ្យម ហើយទេរចុះបន្តិច។"), meaning: t("You mix imagination with common sense.", "អ្នកចេះស្រមើស្រមៃ ហើយក៏គិតបែបជាក់ស្ដែងដែរ។") },
        ["A gently sloping head line points to imagination balanced by practical sense.", "ខ្សែក្បាលដែលទេរចុះបន្តិចៗ បង្ហាញថាអ្នកមានការស្រមើស្រមៃ ដែលមានតុល្យភាពល្អជាមួយការគិតបែបជាក់ស្ដែង។"],
        ["You do your best work when you have time to plan before you act.", "អ្នកធ្វើការបានល្អបំផុត ពេលដែលមានពេលគិតគូរ និងរៀបចំផែនការជាមុនសិន។"],
      ),
      section(
        ["Life line: your energy", "ខ្សែជីវិត៖ ថាមពលរបស់អ្នក"],
        { seen: t("Your life line curves wide around the thumb.", "ខ្សែជីវិតរបស់អ្នកកោងធំជុំវិញគល់មេដៃ។"), meaning: t("You go looking for new experiences.", "អ្នកចូលចិត្តស្វែងរកបទពិសោធន៍ថ្មីៗ។") },
        ["Your life line sweeps wide around the thumb, a classic sign of generous energy and curiosity.", "ខ្សែជីវិតរបស់អ្នកកោងធំទូលាយជុំវិញគល់មេដៃ ដែលជាសញ្ញាបុរាណនៃថាមពលដ៏ពោរពេញ និងចិត្តចង់ដឹងចង់ឃើញ។"],
        ["Rest is part of that energy: plan quiet time the way you plan adventures.", "ការសម្រាកក៏ជាផ្នែកមួយនៃថាមពលនោះដែរ៖ រៀបចំពេលស្ងប់ស្ងាត់ ដូចដែលអ្នករៀបចំដំណើរផ្សងព្រេង។"],
      ),
      section(
        ["Fate line: your path", "ខ្សែវាសនា៖ ផ្លូវរបស់អ្នក"],
        { seen: t("Your fate line is faint.", "ខ្សែវាសនារបស់អ្នកមើលឃើញស្រាលៗ។"), meaning: t("You choose your own path and change course easily.", "អ្នកជ្រើសរើសផ្លូវដោយខ្លួនឯង ហើយងាយប្ដូរទិសដៅ។") },
        ["A faint fate line suggests a path you shape yourself rather than one set for you.", "ខ្សែវាសនាដែលមើលឃើញស្រាលៗ បង្ហាញថាផ្លូវជីវិតរបស់អ្នក គឺអ្នកជាអ្នកកំណត់ដោយខ្លួនឯង មិនមែនជាផ្លូវដែលគេកំណត់ឱ្យនោះទេ។"],
        ["Changes of direction are a strength for you, not a setback.", "ការប្ដូរទិសដៅគឺជាចំណុចខ្លាំងរបស់អ្នក មិនមែនជាឧបសគ្គនោះទេ។"],
      ),
      {
        heading: t("Money and career: how you earn", "លុយ និងការងារ៖ របៀបដែលអ្នករកប្រាក់"),
        basis: { seen: t("A faint fate line, a medium head line and a full Venus mount.", "ខ្សែវាសនាស្រាលៗ ខ្សែក្បាលប្រវែងមធ្យម និងភ្នំព្រះសុក្រពេញ។"), meaning: t("You earn best from work you shape yourself, with people who trust you.", "អ្នករកប្រាក់បានល្អបំផុតពីការងារដែលអ្នករៀបចំដោយខ្លួនឯង ជាមួយមនុស្សដែលទុកចិត្តអ្នក។") },
        paragraphs: [
          t(
            "Your self-made fate line and balanced head line point to someone who earns best by building something of their own: a side project, a skill people come back for, or a role where you can shape how the work is done.",
            "ខ្សែវាសនាដែលអ្នកកំណត់ដោយខ្លួនឯង និងខ្សែក្បាលដែលមានតុល្យភាព បង្ហាញថាអ្នករកប្រាក់បានល្អបំផុត តាមរយៈការកសាងអ្វីមួយជារបស់ខ្លួនឯង៖ គម្រោងក្រៅម៉ោង ជំនាញដែលធ្វើឱ្យគេត្រឡប់មករកអ្នកជានិច្ច ឬតួនាទីដែលអ្នកអាចរៀបចំរបៀបធ្វើការដោយខ្លួនឯង។",
          ),
          t(
            "Your long fingers and full Venus mount suggest your income may grow through people: teaching, design, sales, service or any work where your warmth and care for detail are noticed. Trust and word of mouth tend to be your strongest assets.",
            "ម្រាមដៃវែង និងភ្នំព្រះសុក្រដែលពេញរបស់អ្នក បង្ហាញថាប្រាក់ចំណូលរបស់អ្នកអាចកើនឡើងតាមរយៈមនុស្ស៖ ការបង្រៀន ការរចនា ការលក់ សេវាកម្ម ឬការងារណាដែលភាពកក់ក្ដៅ និងការយកចិត្តទុកដាក់លើព័ត៌មានលម្អិតរបស់អ្នកត្រូវបានគេកត់សម្គាល់។ ការទុកចិត្ត និងការនិយាយតៗគ្នាពីអតិថិជន ច្រើនតែជាចំណុចខ្លាំងបំផុតរបស់អ្នក។",
          ),
          t(
            "With money you tend to be a careful builder who can also be generous. A simple habit that fits your palm: set aside a small amount each time you are paid, before you spend, and review your plans once a month.",
            "ខាងលុយកាក់ អ្នកច្រើនតែសន្សំ និងកសាងដោយប្រុងប្រយ័ត្ន ប៉ុន្តែក៏ចេះចិត្តទូលាយផងដែរ។ ទម្លាប់សាមញ្ញមួយដែលស័ក្តិសមនឹងបាតដៃរបស់អ្នក៖ ទុកប្រាក់មួយចំណែកតូចរាល់ពេលទទួលបានប្រាក់ មុនពេលចាយ ហើយពិនិត្យផែនការរបស់អ្នកម្ដងក្នុងមួយខែ។",
          ),
        ],
      },
    ],
    reflectionQuestions: [
      t("What would make this week feel lighter?", "តើអ្វីទៅដែលធ្វើឱ្យសប្តាហ៍នេះមានអារម្មណ៍ស្រាលជាងមុន?"),
      t("Who would you like to spend more time with?", "តើអ្នកចង់ចំណាយពេលនៅជាមួយនរណាឱ្យបានច្រើនជាងមុន?"),
      t("What small step could you take toward something you enjoy?", "តើមានជំហានតូចមួយណាដែលអ្នកអាចចាប់ផ្ដើមធ្វើ ដើម្បីឆ្ពោះទៅរកអ្វីដែលអ្នកចូលចិត្ត?"),
      t("Which of your skills could people pay you for this year?", "តើជំនាញណាខ្លះរបស់អ្នក ដែលគេអាចជួលអ្នកឱ្យធ្វើនៅឆ្នាំនេះ?"),
    ],
    closing: t(
      "Your hands describe tendencies, not limits. Take what feels true and leave the rest.",
      "បាតដៃរបស់អ្នកពិពណ៌នាពីទំនោរ មិនមែនដែនកំណត់ទេ។ យកតែអ្វីដែលអ្នកយល់ថាត្រូវនឹងខ្លួន ហើយទុកចោលអ្វីដែលនៅសល់។",
    ),
  };
}

export function mockCompatSummary(locale: Locale) {
  return {
    headline: km(locale, "An easy, curious connection", "ទំនាក់ទំនងដែលចុះសម្រុង និងចង់ស្វែងយល់គ្នា"),
    summary: km(locale,
      "Your elements support each other, and conversation comes naturally between you.",
      "ធាតុរបស់អ្នកទាំងពីរជួយគាំទ្រគ្នាទៅវិញទៅមក ហើយអ្នកទាំងពីរនិយាយគ្នាបានយ៉ាងងាយស្រួល ដោយមិនចាំបាច់ប្រឹង។"),
  };
}

export function mockHoroscopes(locale: Locale): DailyHoroscopeSet {
  return {
    signs: SIGNS.map((sign, i) => ({
      sign,
      ratings: { love: (i % 5) + 1, career: ((i + 2) % 5) + 1, health: ((i + 4) % 5) + 1, money: ((i + 1) % 5) + 1 },
      general: km(locale, `A calm day for ${sign}. Small steps count.`, `ថ្ងៃនេះជាពេលស្ងប់ស្ងាត់។ សូម្បីតែជំហានតូចៗក៏មានតម្លៃដែរ។`),
      love: km(locale, "Listen a little longer than usual.", "ស្ដាប់ឲ្យបានយូរជាងធម្មតាបន្តិច។"),
      work: km(locale, "Finish one thing before starting another.", "បញ្ចប់កិច្ចការមួយមុននឹងចាប់ផ្ដើមមួយទៀត។"),
      mood: km(locale, "Hopeful", "មានក្ដីសង្ឃឹម"),
      luckyNumber: i * 7 + 3,
      luckyColor: [
        { name: km(locale, "Gold", "មាស"), hex: "#e8b96a" },
        { name: km(locale, "Sky blue", "ខៀវផ្ទៃមេឃ"), hex: "#7cc6ff" },
        { name: km(locale, "Rose", "ផ្កាឈូក"), hex: "#ff6f91" },
        { name: km(locale, "Jade", "បៃតងត្បូង"), hex: "#2dd4a8" },
      ][i % 4],
      luckyTime: `${String(8 + (i % 10)).padStart(2, "0")}:00–${String(10 + (i % 10)).padStart(2, "0")}:00`,
      compatibleSign: SIGNS[(i + 4) % 12],
      dos: [km(locale, "Write down one clear goal", "សរសេរគោលដៅច្បាស់លាស់មួយ"), km(locale, "Call someone you miss", "ទូរស័ព្ទទៅអ្នកដែលអ្នកនឹក")],
      donts: [km(locale, "Rush big money decisions", "កុំប្រញាប់សម្រេចរឿងលុយធំៗ"), km(locale, "Argue over small things", "កុំឈ្លោះគ្នារឿងតូចតាច")],
    })),
  };
}
