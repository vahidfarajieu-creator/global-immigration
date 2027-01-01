import type { CountryDraft } from "./types";

export const QA: CountryDraft = {
  iso: "QA",
  intro: [
    "قطر ویزای گردشگری را از راه پلتفرم Hayya صادر می‌کند. قواعد ورود در سال ۲۰۲۶ چند بار تغییر کرده و باید پیش از خرید بلیت دوباره بررسی شود.",
    "Qatar issues tourist visas through the Hayya platform. Entry rules changed several times in 2026, so check them again before you buy a ticket.",
    "visit",
  ],
  iranians: [
    [
      "سایت رسمی گردشگری قطر ایران را جزو کشورهایی آورده است که شهروندانشان باید **هزینهٔ ویزای فرودگاهی را بپردازند یا پیش از سفر ویزای گردشگری بگیرند**.",
      "Qatar's official tourism site lists Iran among the nationalities that must **pay for a visa on arrival or get a tourist visa before travel**.",
      "visit",
    ],
    [
      "فقط گذرنامهٔ عادی پذیرفته می‌شود و داشتن بیمهٔ درمانی معتبر در قطر توصیه شده است.",
      "Only a normal passport is accepted, and health insurance valid in Qatar is recommended.",
      "visit",
    ],
  ],
  authorities: [
    { name: ["پلتفرم Hayya", "Hayya platform"], url: "https://hayya.qa/en" },
    { name: ["وزارت کشور قطر", "Qatar Ministry of Interior"], url: "https://portal.moi.gov.qa/" },
  ],
  sources: {
    visit: { type: "other_official", title: "Visas", url: "https://visitqatar.com/intl-en/plan-your-trip/visas", publisher: "Visit Qatar", checked: "2027-01-01", recheck: "the copy read had no date; enter an Iranian passport in the Hayya tool and record the answer" },
  },
  routes: [
    {
      slug: "tourist-visa-hayya",
      category: "visitor",
      officialName: "Tourist visa (Hayya A1)",
      authority: 0,
      sections: {
        overview: ["ویزای گردشگری که پیش از سفر در پلتفرم Hayya درخواست می‌شود.", "A tourist visa requested on the Hayya platform before travel.", "visit"],
      },
      requirements: [
        { type: "document", code: "passport", text: ["گذرنامهٔ عادی معتبر", "Valid normal passport"], source: "visit" },
        { type: "health", code: "insurance", text: ["بیمهٔ درمانی معتبر در قطر (توصیه‌شده)", "Health insurance valid in Qatar (recommended)"], source: "visit", optional: true },
      ],
      fees: [{ label: ["هزینهٔ ویزا در Hayya", "Visa fee on Hayya"], amount: "100", currency: "QAR", source: "visit" }],
      reviewerNotes: ["Add the length of stay, hotel and ticket conditions from the Hayya platform."],
    },
  ],
  openQuestions: ["Work, family residence and study in Qatar: no official page with their conditions could be opened."],
};
