import type { CountryDraft } from "./types";

export const KR: CountryDraft = {
  iso: "KR",
  intro: [
    "کرهٔ جنوبی برای سفر کوتاه، تحصیل، کار و خانواده ویزا دارد. ایرانیان از راه سفارت کره در تهران اقدام می‌کنند و برخی ویزاها به شمارهٔ تأیید از پرتال ویزای کره نیاز دارد.",
    "South Korea has visas for short visits, study, work and family. Iranians apply through the Korean Embassy in Tehran, and some visas need a grant notice from the Korea Visa Portal.",
    "embassy",
  ],
  iranians: [
    [
      "طبق صفحهٔ سفارت، ویزای دوبار و چندبار ورود برای متقاضیان در ایران **موقتاً بسته** است و فقط ویزای یک‌بار ورود صادر می‌شود.",
      "According to the Embassy's page, double and multiple-entry visas are **temporarily closed** for applicants in Iran. Only single-entry visas are issued.",
      "embassy",
    ],
    [
      "برای دعوت‌نامهٔ کره‌ای باید گواهی ثبت شرکت و گواهی مالیاتی دعوت‌کننده هم ارائه شود. سفارت ممکن است متقاضی را به مصاحبه دعوت کند.",
      "A Korean invitation letter must come with the inviter's business registration and tax certificate. The Embassy may call applicants for an interview.",
      "embassy",
    ],
  ],
  authorities: [
    { name: ["سفارت جمهوری کره در ایران", "Embassy of the Republic of Korea in Iran"], url: "https://overseas.mofa.go.kr/ir-en/index.do" },
    { name: ["پرتال ویزای کره", "Korea Visa Portal"], url: "https://www.visa.go.kr/" },
  ],
  sources: {
    embassy: { type: "government_guidance", title: "Visa information, Embassy of the Republic of Korea in Iran", url: "https://overseas.mofa.go.kr/ir-en/wpge/m_11373/contents.do", publisher: "Ministry of Foreign Affairs, Republic of Korea", checked: "2027-01-01", recheck: "the copy read had no date; confirm that the visa section is open and the fees are current" },
  },
  routes: [
    {
      slug: "short-term-visa",
      category: "visitor",
      officialName: "Single-entry visa, up to 90 days",
      authority: 0,
      sections: {
        overview: ["برای اقامت تا ۹۰ روز با یک بار ورود.", "For one entry and a stay of up to 90 days.", "embassy"],
        processing: ["رسیدگی عادی و فوری ممکن است. رسیدگی فوری دو برابر هزینه دارد.", "Normal and express processing are offered. Express costs twice as much.", "embassy"],
      },
      requirements: [
        { type: "document", code: "form_photos", text: ["فرم درخواست و ۲ قطعه عکس", "Application form and 2 photos"], source: "embassy" },
        { type: "document", code: "passport", text: ["گذرنامه و کپی آن", "Passport and a copy"], source: "embassy" },
        { type: "document", code: "national_id", text: ["کپی کارت ملی و شناسنامه", "Copies of the national ID card and birth certificate"], source: "embassy" },
        { type: "document", code: "invitation", text: ["دعوت‌نامهٔ کره‌ای با گواهی ثبت شرکت و گواهی مالیاتی", "Korean invitation letter with business registration and tax certificate"], source: "embassy", optional: true },
      ],
      fees: [
        { label: ["تا ۹۰ روز، عادی", "Up to 90 days, normal"], amount: "50", currency: "USD", source: "embassy" },
        { label: ["تا ۹۰ روز، فوری", "Up to 90 days, express"], amount: "100", currency: "USD", source: "embassy" },
      ],
    },
    {
      slug: "long-term-visa",
      category: "other",
      officialName: "Single-entry visa, more than 90 days",
      authority: 0,
      sections: {
        overview: [
          "برای اقامت بیش از ۹۰ روز. در موارد لازم باید شمارهٔ تأیید ویزا از پرتال visa.go.kr داشته باشید.",
          "For stays of more than 90 days. Where required, you need a visa grant notice from visa.go.kr.",
          "embassy",
        ],
      },
      requirements: [
        { type: "document", code: "form_photos", text: ["فرم درخواست و ۲ قطعه عکس", "Application form and 2 photos"], source: "embassy" },
        { type: "document", code: "grant_notice", text: ["تأییدیهٔ صدور ویزا از پرتال ویزای کره", "Visa grant notice from the Korea Visa Portal"], source: "embassy" },
      ],
      fees: [
        { label: ["بیش از ۹۰ روز، عادی", "More than 90 days, normal"], amount: "80", currency: "USD", source: "embassy" },
        { label: ["بیش از ۹۰ روز، فوری", "More than 90 days, express"], amount: "160", currency: "USD", source: "embassy" },
      ],
      reviewerNotes: ["Split into student (D-2), work (E-7) and family (F) routes once their conditions are confirmed on an official page."],
    },
  ],
  openQuestions: ["Conditions for student (D-2), skilled work (E-7), job search (D-10) and family visas: no official page with them could be opened."],
};
