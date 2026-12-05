import "server-only";

/**
 * Birth-city lookup, limited to Cambodia.
 *
 * Uses a built-in list of Cambodia's 25 provinces / provincial capitals, so no
 * external API key is needed. All of Cambodia uses one time zone (Asia/Phnom_Penh).
 */

export interface CitySuggestion {
  placeId: string;
  label: string;
}

export interface ResolvedPlace {
  placeId: string;
  name: string;
  lat: number;
  lng: number;
  timezone: string;
}

interface City {
  id: string;
  en: string;
  km: string;
  aliases?: string[];
  lat: number;
  lng: number;
}

const CAMBODIA_TZ = "Asia/Phnom_Penh";

const CITIES: City[] = [
  { id: "phnom-penh", en: "Phnom Penh", km: "ភ្នំពេញ", aliases: ["pp", "phnum penh", "pnom penh"], lat: 11.5564, lng: 104.9282 },
  { id: "siem-reap", en: "Siem Reap", km: "សៀមរាប", aliases: ["siemreap"], lat: 13.3633, lng: 103.8564 },
  { id: "battambang", en: "Battambang", km: "បាត់ដំបង", aliases: ["batdambang"], lat: 13.0957, lng: 103.2022 },
  { id: "sihanoukville", en: "Sihanoukville (Preah Sihanouk)", km: "ព្រះសីហនុ", aliases: ["kampong som", "kompong som", "preah sihanouk"], lat: 10.6253, lng: 103.5234 },
  { id: "kampong-cham", en: "Kampong Cham", km: "កំពង់ចាម", aliases: ["kompong cham"], lat: 11.9934, lng: 105.4635 },
  { id: "kampot", en: "Kampot", km: "កំពត", lat: 10.6104, lng: 104.1815 },
  { id: "kep", en: "Kep", km: "កែប", lat: 10.4829, lng: 104.3167 },
  { id: "takeo", en: "Takeo", km: "តាកែវ", lat: 10.9908, lng: 104.785 },
  { id: "kandal", en: "Ta Khmau (Kandal)", km: "កណ្ដាល", aliases: ["kandal", "takhmao", "ta khmao"], lat: 11.4833, lng: 104.95 },
  { id: "prey-veng", en: "Prey Veng", km: "ព្រៃវែង", lat: 11.4868, lng: 105.3253 },
  { id: "svay-rieng", en: "Svay Rieng", km: "ស្វាយរៀង", lat: 11.0879, lng: 105.7993 },
  { id: "kampong-speu", en: "Kampong Speu", km: "កំពង់ស្ពឺ", aliases: ["kompong speu", "chbar mon"], lat: 11.4533, lng: 104.5209 },
  { id: "kampong-chhnang", en: "Kampong Chhnang", km: "កំពង់ឆ្នាំង", aliases: ["kompong chhnang"], lat: 12.2505, lng: 104.6664 },
  { id: "pursat", en: "Pursat", km: "ពោធិ៍សាត់", aliases: ["pouthisat"], lat: 12.5388, lng: 103.9192 },
  { id: "koh-kong", en: "Koh Kong", km: "កោះកុង", lat: 11.6153, lng: 102.9838 },
  { id: "banteay-meanchey", en: "Serei Saophoan (Banteay Meanchey)", km: "បន្ទាយមានជ័យ", aliases: ["banteay meanchey", "sisophon"], lat: 13.5859, lng: 102.9737 },
  { id: "pailin", en: "Pailin", km: "ប៉ៃលិន", lat: 12.8489, lng: 102.6093 },
  { id: "oddar-meanchey", en: "Samraong (Oddar Meanchey)", km: "ឧត្ដរមានជ័យ", aliases: ["oddar meanchey", "samrong"], lat: 14.1818, lng: 103.5176 },
  { id: "preah-vihear", en: "Tbeng Meanchey (Preah Vihear)", km: "ព្រះវិហារ", aliases: ["preah vihear"], lat: 13.8073, lng: 104.9805 },
  { id: "kampong-thom", en: "Kampong Thom", km: "កំពង់ធំ", aliases: ["kompong thom"], lat: 12.7111, lng: 104.8887 },
  { id: "stung-treng", en: "Stung Treng", km: "ស្ទឹងត្រែង", aliases: ["steung treng"], lat: 13.5259, lng: 105.9683 },
  { id: "ratanakiri", en: "Banlung (Ratanakiri)", km: "រតនគិរី", aliases: ["ratanakiri", "ratanakkiri", "ban lung"], lat: 13.7394, lng: 106.9873 },
  { id: "mondulkiri", en: "Sen Monorom (Mondulkiri)", km: "មណ្ឌលគិរី", aliases: ["mondulkiri", "senmonorom"], lat: 12.4558, lng: 107.1881 },
  { id: "kratie", en: "Kratie", km: "ក្រចេះ", aliases: ["kracheh"], lat: 12.4881, lng: 106.0188 },
  { id: "tbong-khmum", en: "Suong (Tbong Khmum)", km: "ត្បូងឃ្មុំ", aliases: ["tbong khmum", "tboung khmum"], lat: 11.9122, lng: 105.6519 },
];

/**
 * Towns, districts and Phnom Penh khans: [id, English, Khmer, province id, lat, lng, aliases?].
 * Coordinates are approximate district centres (close enough for a birth chart).
 */
type DistrictRow = [string, string, string, string, number, number, string[]?];

const DISTRICT_ROWS: DistrictRow[] = [
  // Phnom Penh
  ["pp-chamkar-mon", "Chamkar Mon", "ចំការមន", "phnom-penh", 11.545, 104.925],
  ["pp-boeng-keng-kang", "Boeng Keng Kang", "បឹងកេងកង", "phnom-penh", 11.555, 104.92, ["bkk"]],
  ["pp-daun-penh", "Daun Penh", "ដូនពេញ", "phnom-penh", 11.57, 104.92],
  ["pp-7-makara", "7 Makara", "៧មករា", "phnom-penh", 11.565, 104.91, ["prampir makara"]],
  ["pp-tuol-kouk", "Tuol Kouk", "ទួលគោក", "phnom-penh", 11.58, 104.9, ["toul kork"]],
  ["pp-dangkao", "Dangkao", "ដង្កោ", "phnom-penh", 11.5, 104.88],
  ["pp-mean-chey", "Mean Chey", "មានជ័យ", "phnom-penh", 11.52, 104.93],
  ["pp-russey-keo", "Russey Keo", "ឫស្សីកែវ", "phnom-penh", 11.61, 104.9],
  ["pp-sen-sok", "Sen Sok", "សែនសុខ", "phnom-penh", 11.59, 104.86],
  ["pp-pou-senchey", "Pou Senchey", "ពោធិ៍សែនជ័យ", "phnom-penh", 11.54, 104.83, ["por sen chey"]],
  ["pp-chroy-changvar", "Chroy Changvar", "ជ្រោយចង្វារ", "phnom-penh", 11.59, 104.94],
  ["pp-prek-pnov", "Prek Pnov", "ព្រែកព្នៅ", "phnom-penh", 11.66, 104.86],
  ["pp-chbar-ampov", "Chbar Ampov", "ច្បារអំពៅ", "phnom-penh", 11.53, 104.96],
  ["pp-kamboul", "Kamboul", "កំបូល", "phnom-penh", 11.51, 104.77],
  // Kandal
  ["kd-kien-svay", "Kien Svay", "កៀនស្វាយ", "kandal", 11.48, 105.06],
  ["kd-ang-snuol", "Ang Snuol", "អង្គស្នួល", "kandal", 11.43, 104.77],
  ["kd-mukh-kampul", "Mukh Kampul", "មុខកំពូល", "kandal", 11.7, 104.95],
  ["kd-ponhea-leu", "Ponhea Leu (Oudong)", "ពញាឮ", "kandal", 11.73, 104.83, ["oudong", "udong"]],
  ["kd-kandal-stueng", "Kandal Stueng", "កណ្ដាលស្ទឹង", "kandal", 11.33, 104.85],
  ["kd-saang", "S'ang", "ស្អាង", "kandal", 11.33, 105.05, ["saang"]],
  ["kd-lvea-aem", "Lvea Aem", "ល្វាឯម", "kandal", 11.53, 105.08],
  ["kd-khsach-kandal", "Khsach Kandal", "ខ្សាច់កណ្ដាល", "kandal", 11.7, 105.05],
  // Siem Reap
  ["sr-puok", "Puok", "ពួក", "siem-reap", 13.44, 103.73],
  ["sr-kralanh", "Kralanh", "ក្រឡាញ់", "siem-reap", 13.62, 103.43],
  ["sr-sout-nikom", "Sout Nikom", "សូទ្រនិគម", "siem-reap", 13.3, 104.1],
  ["sr-chi-kraeng", "Chi Kraeng", "ជីក្រែង", "siem-reap", 13.2, 104.32],
  ["sr-varin", "Varin", "វ៉ារិន", "siem-reap", 13.78, 104.05],
  ["sr-banteay-srei", "Banteay Srei", "បន្ទាយស្រី", "siem-reap", 13.6, 103.96],
  ["sr-prasat-bakong", "Prasat Bakong", "ប្រាសាទបាគង", "siem-reap", 13.33, 103.97, ["roluos"]],
  ["sr-srei-snam", "Srei Snam", "ស្រីស្នំ", "siem-reap", 13.84, 103.5],
  ["sr-svay-leu", "Svay Leu", "ស្វាយលើ", "siem-reap", 13.7, 104.27],
  // Battambang
  ["bb-thma-koul", "Thma Koul", "ថ្មគោល", "battambang", 13.27, 103.1],
  ["bb-moung-ruessei", "Moung Ruessei", "មោងឫស្សី", "battambang", 12.77, 103.45, ["moung russei"]],
  ["bb-bavel", "Bavel", "បវេល", "battambang", 13.25, 102.87],
  ["bb-sangkae", "Sangkae", "សង្កែ", "battambang", 13.1, 103.3],
  ["bb-ek-phnom", "Ek Phnom", "ឯកភ្នំ", "battambang", 13.2, 103.25],
  ["bb-rotonak-mondol", "Rotonak Mondol", "រតនមណ្ឌល", "battambang", 12.92, 102.85],
  ["bb-samlout", "Samlout", "សំឡូត", "battambang", 12.6, 102.83],
  ["bb-kamrieng", "Kamrieng", "កំរៀង", "battambang", 13.04, 102.5],
  ["bb-phnom-proek", "Phnom Proek", "ភ្នំព្រឹក", "battambang", 13.3, 102.7],
  ["bb-banan", "Banan", "បាណន់", "battambang", 13.0, 103.15],
  // Banteay Meanchey
  ["bm-poipet", "Poipet", "ប៉ោយប៉ែត", "banteay-meanchey", 13.66, 102.56, ["paoy paet"]],
  ["bm-mongkol-borei", "Mongkol Borei", "មង្គលបូរី", "banteay-meanchey", 13.55, 103.0],
  ["bm-thma-puok", "Thma Puok", "ថ្មពួក", "banteay-meanchey", 13.93, 103.08],
  ["bm-preah-netr-preah", "Preah Netr Preah", "ព្រះនេត្រព្រះ", "banteay-meanchey", 13.68, 103.27],
  ["bm-svay-chek", "Svay Chek", "ស្វាយចេក", "banteay-meanchey", 13.8, 102.97],
  ["bm-ou-chrov", "Ou Chrov", "អូរជ្រៅ", "banteay-meanchey", 13.63, 102.68],
  // Oddar Meanchey
  ["om-anlong-veng", "Anlong Veng", "អន្លង់វែង", "oddar-meanchey", 14.23, 104.08],
  ["om-banteay-ampil", "Banteay Ampil", "បន្ទាយអំពិល", "oddar-meanchey", 14.2, 103.3],
  ["om-chong-kal", "Chong Kal", "ចុងកាល់", "oddar-meanchey", 13.95, 103.6],
  // Preah Vihear
  ["pv-choam-ksant", "Choam Ksant", "ជាំក្សាន្ដ", "preah-vihear", 14.2, 105.05],
  ["pv-rovieng", "Rovieng", "រវៀង", "preah-vihear", 13.35, 105.1],
  ["pv-kulen", "Kulen", "គូលែន", "preah-vihear", 13.8, 104.6],
  // Kampong Thom
  ["kt-baray", "Baray", "បារាយណ៍", "kampong-thom", 12.4, 105.07],
  ["kt-stoung", "Stoung", "ស្ទោង", "kampong-thom", 12.85, 104.55],
  ["kt-santuk", "Santuk", "សន្ទុក", "kampong-thom", 12.62, 105.1],
  ["kt-kampong-svay", "Kampong Svay", "កំពង់ស្វាយ", "kampong-thom", 12.8, 104.85],
  // Kampong Cham
  ["kc-cheung-prey", "Cheung Prey", "ជើងព្រៃ", "kampong-cham", 12.1, 105.13],
  ["kc-prey-chhor", "Prey Chhor", "ព្រៃឈរ", "kampong-cham", 12.05, 105.27],
  ["kc-batheay", "Batheay", "បាធាយ", "kampong-cham", 11.98, 104.95],
  ["kc-kang-meas", "Kang Meas", "កងមាស", "kampong-cham", 11.9, 105.3],
  ["kc-kampong-siem", "Kampong Siem", "កំពង់សៀម", "kampong-cham", 12.05, 105.4],
  ["kc-srey-santhor", "Srey Santhor", "ស្រីសន្ធរ", "kampong-cham", 11.85, 105.1],
  ["kc-stueng-trang", "Stueng Trang", "ស្ទឹងត្រង់", "kampong-cham", 12.25, 105.5],
  ["kc-koh-sotin", "Koh Sotin", "កោះសូទិន", "kampong-cham", 11.92, 105.55],
  // Tbong Khmum
  ["tk-memot", "Memot", "មេមត់", "tbong-khmum", 11.83, 106.18],
  ["tk-ponhea-kraek", "Ponhea Kraek", "ពញាក្រែក", "tbong-khmum", 11.73, 105.97],
  ["tk-dambae", "Dambae", "តំបែរ", "tbong-khmum", 12.08, 105.97],
  ["tk-krouch-chhmar", "Krouch Chhmar", "ក្រូចឆ្មារ", "tbong-khmum", 12.2, 105.7],
  ["tk-ou-reang-ov", "Ou Reang Ov", "អូររាំងឪ", "tbong-khmum", 11.85, 105.85],
  // Prey Veng
  ["pg-neak-loeung", "Neak Loeung (Peam Ro)", "អ្នកលឿង", "prey-veng", 11.27, 105.28, ["peam ro", "neak leung"]],
  ["pg-kampong-trabaek", "Kampong Trabaek", "កំពង់ត្របែក", "prey-veng", 11.13, 105.43],
  ["pg-ba-phnum", "Ba Phnum", "បាភ្នំ", "prey-veng", 11.27, 105.43],
  ["pg-pea-reang", "Pea Reang", "ពារាំង", "prey-veng", 11.55, 105.1],
  ["pg-kamchay-mear", "Kamchay Mear", "កំចាយមារ", "prey-veng", 11.6, 105.65],
  ["pg-mesang", "Mesang", "មេសាង", "prey-veng", 11.33, 105.4],
  // Svay Rieng
  ["sv-bavet", "Bavet", "បាវិត", "svay-rieng", 11.07, 106.13],
  ["sv-romeas-haek", "Romeas Haek", "រមាសហែក", "svay-rieng", 11.3, 105.9],
  ["sv-svay-chrum", "Svay Chrum", "ស្វាយជ្រំ", "svay-rieng", 11.12, 105.73],
  ["sv-chantrea", "Chantrea", "ចន្ទ្រា", "svay-rieng", 11.03, 106.05],
  // Takeo
  ["tf-angkor-borei", "Angkor Borei", "អង្គរបុរី", "takeo", 10.98, 104.98],
  ["tf-bati", "Bati", "បាទី", "takeo", 11.2, 104.75],
  ["tf-kiri-vong", "Kiri Vong", "គិរីវង់", "takeo", 10.65, 104.8],
  ["tf-tram-kak", "Tram Kak", "ត្រាំកក់", "takeo", 11.0, 104.6],
  ["tf-treang", "Treang", "ទ្រាំង", "takeo", 10.85, 104.6],
  ["tf-borei-cholsar", "Borei Cholsar", "បុរីជលសារ", "takeo", 10.8, 104.9],
  // Kampong Speu
  ["ks-oral", "Aoral", "ឱរ៉ាល់", "kampong-speu", 11.75, 104.1, ["oral"]],
  ["ks-kong-pisei", "Kong Pisei", "គងពិសី", "kampong-speu", 11.3, 104.6],
  ["ks-phnom-sruoch", "Phnom Sruoch", "ភ្នំស្រួច", "kampong-speu", 11.3, 104.3],
  ["ks-samraong-tong", "Samraong Tong", "សំរោងទង", "kampong-speu", 11.53, 104.62],
  ["ks-thpong", "Thpong", "ថ្ពង", "kampong-speu", 11.7, 104.4],
  ["ks-basedth", "Basedth", "បរសេដ្ឋ", "kampong-speu", 11.6, 104.7],
  // Kampong Chhnang
  ["kn-kampong-tralach", "Kampong Tralach", "កំពង់ត្រឡាច", "kampong-chhnang", 11.93, 104.73],
  ["kn-rolea-bier", "Rolea B'ier", "រលាប្អៀរ", "kampong-chhnang", 12.17, 104.6, ["rolea bier"]],
  ["kn-baribour", "Baribour", "បរិបូណ៌", "kampong-chhnang", 12.4, 104.4],
  ["kn-tuek-phos", "Tuek Phos", "ទឹកផុស", "kampong-chhnang", 12.07, 104.4],
  // Pursat
  ["pu-krakor", "Krakor", "ក្រគរ", "pursat", 12.5, 104.2],
  ["pu-bakan", "Bakan", "បាកាន", "pursat", 12.7, 103.8],
  ["pu-phnom-kravanh", "Phnom Kravanh", "ភ្នំក្រវាញ", "pursat", 12.25, 103.7],
  ["pu-veal-veang", "Veal Veang", "វាលវែង", "pursat", 12.2, 102.95],
  // Kampot
  ["kp-chhuk", "Chhuk", "ឈូក", "kampot", 10.83, 104.47],
  ["kp-kampong-trach", "Kampong Trach", "កំពង់ត្រាច", "kampot", 10.57, 104.47],
  ["kp-dang-tong", "Dang Tong", "ដងទង", "kampot", 10.65, 104.35],
  ["kp-tuek-chhou", "Tuek Chhou", "ទឹកឈូ", "kampot", 10.65, 104.15],
  ["kp-chum-kiri", "Chum Kiri", "ជុំគិរី", "kampot", 10.87, 104.25],
  ["kp-banteay-meas", "Banteay Meas", "បន្ទាយមាស", "kampot", 10.62, 104.45],
  ["kp-bokor", "Bokor", "បូកគោ", "kampot", 10.65, 104.03],
  // Preah Sihanouk
  ["sh-prey-nob", "Prey Nob", "ព្រៃនប់", "sihanoukville", 10.65, 103.78],
  ["sh-stueng-hav", "Stueng Hav", "ស្ទឹងហាវ", "sihanoukville", 10.75, 103.6],
  ["sh-koh-rong", "Koh Rong", "កោះរ៉ុង", "sihanoukville", 10.72, 103.25],
  // Koh Kong
  ["kk-sre-ambel", "Sre Ambel", "ស្រែអំបិល", "koh-kong", 11.12, 103.75],
  ["kk-botum-sakor", "Botum Sakor", "បូទុមសាគរ", "koh-kong", 11.1, 103.3],
  ["kk-thma-bang", "Thma Bang", "ថ្មបាំង", "koh-kong", 11.7, 103.4],
  // Kratie
  ["kr-chhlong", "Chhlong", "ឆ្លូង", "kratie", 12.25, 105.97],
  ["kr-snuol", "Snuol", "ស្នួល", "kratie", 12.05, 106.43],
  ["kr-sambour", "Sambour", "សំបូរ", "kratie", 12.77, 105.97],
  // Stung Treng
  ["st-siem-pang", "Siem Pang", "សៀមប៉ាង", "stung-treng", 14.12, 106.38],
  ["st-thala-barivat", "Thala Barivat", "ថាឡាបរិវ៉ាត់", "stung-treng", 13.55, 105.95],
  ["st-sesan", "Sesan", "សេសាន", "stung-treng", 13.6, 106.1],
  // Ratanakiri
  ["rk-lumphat", "Lumphat", "លំផាត់", "ratanakiri", 13.48, 106.98],
  ["rk-veun-sai", "Veun Sai", "វើនសៃ", "ratanakiri", 13.98, 106.75],
  ["rk-bokeo", "Bar Kaev", "បរកែវ", "ratanakiri", 13.68, 107.2, ["bokeo", "bor keo"]],
  // Mondulkiri
  ["mk-koh-nhek", "Koh Nhek", "កោះញែក", "mondulkiri", 13.1, 106.8],
  ["mk-keo-seima", "Keo Seima", "កែវសីមា", "mondulkiri", 12.2, 106.93],
  // Pailin
  ["pl-sala-krau", "Sala Krau", "សាលាក្រៅ", "pailin", 12.9, 102.5],

  // ── Remaining districts, so every province is complete ──
  // Banteay Meanchey
  ["bm-phnum-srok", "Phnum Srok", "ភ្នំស្រុក", "banteay-meanchey", 13.8, 103.25, ["phnom srok"]],
  ["bm-malai", "Malai", "ម៉ាឡៃ", "banteay-meanchey", 13.45, 102.6],
  // Battambang
  ["bb-sampov-loun", "Sampov Loun", "សំពៅលូន", "battambang", 13.45, 102.45, ["sampov lun"]],
  ["bb-koas-krala", "Koas Krala", "គាស់ក្រឡ", "battambang", 12.85, 103.25],
  ["bb-rukhak-kiri", "Rukhak Kiri", "រុក្ខគិរី", "battambang", 12.75, 103.05],
  // Kampong Cham
  ["kc-chamkar-leu", "Chamkar Leu", "ចំការលើ", "kampong-cham", 12.25, 105.25],
  // Kampong Chhnang
  ["kn-chol-kiri", "Chol Kiri", "ជលគិរី", "kampong-chhnang", 12.2, 104.85],
  ["kn-kampong-leaeng", "Kampong Leaeng", "កំពង់លែង", "kampong-chhnang", 12.35, 104.75, ["kampong leng"]],
  ["kn-sameakki-mean-chey", "Sameakki Mean Chey", "សាមគ្គីមានជ័យ", "kampong-chhnang", 12.0, 104.55],
  // Kampong Speu
  ["ks-odongk", "Odongk", "ឧដុង្គ", "kampong-speu", 11.8, 104.6, ["udong district"]],
  // Kampong Thom
  ["kt-prasat-ballangk", "Prasat Ballangk", "ប្រាសាទបល្ល័ង្គ", "kampong-thom", 13.2, 105.05],
  ["kt-prasat-sambour", "Prasat Sambour", "ប្រាសាទសំបូរ", "kampong-thom", 12.87, 105.1, ["sambor prei kuk"]],
  ["kt-sandan", "Sandan", "សណ្ដាន់", "kampong-thom", 12.9, 105.45],
  ["kt-taing-kouk", "Taing Kouk", "តាំងគោក", "kampong-thom", 12.55, 104.85],
  // Kampot
  ["kp-angkor-chey", "Angkor Chey", "អង្គរជ័យ", "kampot", 10.85, 104.65],
  // Kandal
  ["kd-koh-thum", "Koh Thum", "កោះធំ", "kandal", 11.12, 105.08],
  ["kd-leuk-daek", "Leuk Daek", "លើកដែក", "kandal", 11.3, 105.22],
  // Kep
  ["kep-damnak-changaeur", "Damnak Chang'aeur", "ដំណាក់ចង្អើរ", "kep", 10.52, 104.38, ["damnak chang aeur"]],
  // Koh Kong
  ["kk-kiri-sakor", "Kiri Sakor", "គិរីសាគរ", "koh-kong", 11.3, 103.1],
  ["kk-mondol-seima", "Mondol Seima", "មណ្ឌលសីមា", "koh-kong", 11.5, 103.05, ["cham yeam"]],
  ["kk-koh-kong-district", "Koh Kong District", "ស្រុកកោះកុង", "koh-kong", 11.4, 102.9],
  // Kratie
  ["kr-prek-prasab", "Prek Prasab", "ព្រែកប្រសព្វ", "kratie", 12.4, 105.8],
  ["kr-chetr-borei", "Chetr Borei", "ចិត្របុរី", "kratie", 12.55, 106.1],
  // Mondulkiri
  ["mk-ou-reang", "Ou Reang", "អូររាំង", "mondulkiri", 12.45, 107.3],
  ["mk-pech-chreada", "Pech Chreada", "ពេជ្រាដា", "mondulkiri", 12.65, 107.15],
  // Preah Vihear
  ["pv-chey-saen", "Chey Saen", "ជ័យសែន", "preah-vihear", 13.75, 105.35],
  ["pv-chhaeb", "Chhaeb", "ឆែប", "preah-vihear", 14.05, 105.35],
  ["pv-sangkom-thmei", "Sangkom Thmei", "សង្គមថ្មី", "preah-vihear", 13.55, 104.95],
  // Prey Veng
  ["pg-kanhchriech", "Kanhchriech", "កញ្ជ្រៀច", "prey-veng", 11.45, 105.55],
  ["pg-peam-chor", "Peam Chor", "ពាមជរ", "prey-veng", 11.25, 105.15],
  ["pg-preah-sdach", "Preah Sdach", "ព្រះស្ដេច", "prey-veng", 11.15, 105.55],
  ["pg-kampong-leav", "Kampong Leav", "កំពង់លាវ", "prey-veng", 11.48, 105.32],
  ["pg-sithor-kandal", "Sithor Kandal", "ស៊ីធរកណ្ដាល", "prey-veng", 11.7, 105.3],
  ["pg-svay-antor", "Svay Antor", "ស្វាយអន្ទរ", "prey-veng", 11.65, 105.45],
  // Pursat
  ["pu-kandieng", "Kandieng", "កណ្ដៀង", "pursat", 12.55, 103.95],
  ["pu-ta-lou-senchey", "Ta Lou Senchey", "តាលោសែនជ័យ", "pursat", 12.6, 103.6],
  // Ratanakiri
  ["rk-andoung-meas", "Andoung Meas", "អណ្ដូងមាស", "ratanakiri", 13.9, 107.2],
  ["rk-koun-mom", "Koun Mom", "កូនមុំ", "ratanakiri", 13.65, 106.75],
  ["rk-ou-chum", "Ou Chum", "អូរជុំ", "ratanakiri", 13.8, 106.95],
  ["rk-ou-ya-dav", "Ou Ya Dav", "អូរយ៉ាដាវ", "ratanakiri", 13.6, 107.4],
  ["rk-ta-veaeng", "Ta Veaeng", "តាវែង", "ratanakiri", 14.1, 107.0],
  // Siem Reap
  ["sr-angkor-chum", "Angkor Chum", "អង្គរជុំ", "siem-reap", 13.65, 103.65],
  ["sr-angkor-thom", "Angkor Thom", "អង្គរធំ", "siem-reap", 13.55, 103.85],
  // Preah Sihanouk
  ["sh-kampong-seila", "Kampong Seila", "កំពង់សីលា", "sihanoukville", 11.25, 103.7],
  // Stung Treng
  ["st-siem-bouk", "Siem Bouk", "សៀមបូក", "stung-treng", 13.35, 105.95],
  ["st-borei-ou-svay-senchey", "Borei Ou Svay Senchey", "បុរីអូរស្វាយសែនជ័យ", "stung-treng", 13.95, 105.95],
  // Svay Rieng
  ["sv-kampong-rou", "Kampong Rou", "កំពង់រោទិ៍", "svay-rieng", 11.05, 105.95],
  ["sv-rumduol", "Rumduol", "រំដួល", "svay-rieng", 11.2, 105.95],
  ["sv-svay-teab", "Svay Teab", "ស្វាយទាប", "svay-rieng", 11.0, 105.85],
  // Takeo
  ["tf-kaoh-andaet", "Kaoh Andaet", "កោះអណ្ដែត", "takeo", 10.85, 104.75, ["koh andet"]],
  ["tf-prey-kabbas", "Prey Kabbas", "ព្រៃកប្បាស", "takeo", 11.05, 104.85],
  ["tf-samraong", "Samraong", "សំរោង", "takeo", 11.15, 104.55],
  // Oddar Meanchey
  ["om-trapeang-prasat", "Trapeang Prasat", "ត្រពាំងប្រាសាទ", "oddar-meanchey", 14.1, 103.85],
  // Tbong Khmum
  ["tk-tbong-khmum-district", "Tbong Khmum District", "ស្រុកត្បូងឃ្មុំ", "tbong-khmum", 11.9, 105.6],
];

const PREFIX = "kh:";

interface Place extends City {
  provinceEn?: string;
  provinceKm?: string;
}

const PLACES: Place[] = [
  ...CITIES,
  ...DISTRICT_ROWS.map(([id, en, km, provinceId, lat, lng, aliases]) => {
    const province = CITIES.find((c) => c.id === provinceId)!;
    // "Serei Saophoan (Banteay Meanchey)" -> "Banteay Meanchey"
    const provinceEn = province.en.match(/\(([^)]+)\)/)?.[1] ?? province.en;
    return { id, en, km, lat, lng, aliases, provinceEn, provinceKm: province.km };
  }),
];

function normalize(s: string): string {
  return s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, "");
}

function label(place: Place, language: string): string {
  if (language === "km") {
    // Khmer name with the English name alongside, e.g. "ភ្នំពេញ (Phnom Penh), កម្ពុជា".
    return [`${place.km} (${place.en})`, place.provinceKm, "កម្ពុជា"].filter(Boolean).join(", ");
  }
  return [place.en, place.provinceEn, "Cambodia"].filter(Boolean).join(", ");
}

/** Edit distance allowing swapped neighbours ("pnhom" vs "phnom" = 1). */
function typoDistance(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
}

/** True when the query is a misspelling of the start of the name (1 typo per 4 letters, max 2). */
function closeMatch(q: string, name: string): boolean {
  if (q.length < 3) return false;
  const allowed = Math.min(2, Math.floor(q.length / 4) || 1);
  // Compare against name prefixes of similar length, so partial typing still works.
  for (let len = Math.max(1, q.length - allowed); len <= Math.min(name.length, q.length + allowed); len++) {
    if (typoDistance(q, name.slice(0, len)) <= allowed) return true;
  }
  return false;
}

export async function autocompleteCities(
  input: string,
  language: string,
  _sessionToken?: string,
): Promise<CitySuggestion[]> {
  const q = normalize(input);
  if (!q) return [];
  // 0: name starts with query, 1: name contains it, 2: its province matches (lists a province's districts),
  // 3: spelling mistake ("pnhom penh" finds Phnom Penh).
  const scored = PLACES.map((c) => {
    const names = [c.en, c.km, ...(c.aliases ?? [])].map(normalize);
    const provinces = [c.provinceEn, c.provinceKm].filter((n): n is string => !!n).map(normalize);
    const score = names.some((n) => n.startsWith(q))
      ? 0
      : names.some((n) => n.includes(q))
        ? 1
        : provinces.some((n) => n.includes(q))
          ? 2
          : names.some((n) => closeMatch(q, n))
            ? 3
            : -1;
    // Provinces before districts at the same score.
    return { c, score: score * 2 + (c.provinceEn ? 1 : 0) };
  }).filter((x) => x.score >= 0);
  scored.sort((a, b) => a.score - b.score);
  return scored.slice(0, 10).map(({ c }) => ({ placeId: PREFIX + c.id, label: label(c, language) }));
}

/** Resolves a place ID from autocompleteCities to coordinates + time zone. */
export async function resolvePlace(
  placeId: string,
  _atIso: string,
  _sessionToken?: string,
): Promise<ResolvedPlace> {
  const city = PLACES.find((c) => PREFIX + c.id === placeId);
  if (!city) throw new Error(`Unknown place: ${placeId}`);
  return {
    placeId,
    name: label(city, "en"),
    lat: city.lat,
    lng: city.lng,
    timezone: CAMBODIA_TZ,
  };
}
