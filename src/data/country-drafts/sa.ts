import type { CountryDraft } from "./types";

const GUIDE = "https://misa.gov.sa/app/uploads/2026/11/Investor_Guide_13_04_EN.pdf";

export const SA: CountryDraft = {
  iso: "SA",
  intro: [
    "عربستان ویزای بازدید تجاری و مسیر ثبت سرمایه‌گذاری خارجی دارد. این صفحه فقط چیزهایی را می‌آورد که در سند رسمی وزارت سرمایه‌گذاری تأیید شده است.",
    "Saudi Arabia has business visit visas and a registration route for foreign investment. This page covers only what was confirmed in an official Ministry of Investment document.",
    "guide",
  ],
  iranians: [
    [
      "در راهنمای رسمی، ممنوعیتی بر اساس تابعیت برای سرمایه‌گذاران فهرست نشده است. این به معنی پذیرش حتمی ایرانیان نیست. پیش از هر هزینه، از وزارت خارجه یا وزارت سرمایه‌گذاری عربستان پاسخ کتبی بگیرید.",
      "The official guide lists no ban by nationality for investors. That does not mean Iranians are certain to be accepted. Get a written answer from the Saudi Ministry of Foreign Affairs or Ministry of Investment before you spend anything.",
      "guide",
    ],
    [
      "مدارک ثبت شرکت و صورت‌های مالی باید به تأیید سفارت عربستان برسد. پیش از شروع بپرسید این تأیید برای شرکت‌های ایرانی کجا انجام می‌شود.",
      "Company registration papers and financial statements must be certified by a Saudi embassy. Ask first where this is done for Iranian companies.",
      "guide",
    ],
  ],
  authorities: [
    { name: ["وزارت خارجهٔ عربستان، پرتال ویزا", "Saudi Ministry of Foreign Affairs, visa platform"], url: "https://visa.mofa.gov.sa/" },
    { name: ["وزارت سرمایه‌گذاری عربستان (MISA)", "Saudi Ministry of Investment (MISA)"], url: "https://misa.gov.sa/" },
  ],
  sources: {
    guide: { type: "government_guidance", title: "Investor Guide, 13th edition", url: GUIDE, publisher: "Saudi Ministry of Investment", checked: "2027-01-01", recheck: "the last part of the guide was not read; look for rules by nationality" },
  },
  routes: [
    {
      slug: "business-visit-visa",
      category: "visitor",
      officialName: "Business visit visa",
      authority: 0,
      sections: {
        overview: ["برای دیدار تجاری با شرکت میزبان در عربستان. درخواست در پرتال ویزای وزارت خارجه ثبت می‌شود.", "For business visits to a host company in Saudi Arabia. You apply on the Ministry of Foreign Affairs visa platform.", "guide"],
        processing: ["بررسی ۱ تا ۳ روز کاری طول می‌کشد.", "Processing takes 1 to 3 working days.", "guide"],
      },
      requirements: [
        { type: "document", code: "invitation", text: ["دعوت‌نامهٔ الکترونیکی از اتاق بازرگانی عربستان", "Electronic invitation from the Saudi Chamber of Commerce"], source: "guide" },
        { type: "document", code: "passport", text: ["گذرنامه با اعتبار دست‌کم ۶ ماه و عکس", "Passport valid for at least 6 months, and a photo"], source: "guide" },
        { type: "document", code: "host_registration", text: ["مدرک ثبت شرکت میزبان", "Registration of the host company"], source: "guide" },
      ],
      fees: [],
      reviewerNotes: ["Confirm that business visas are open to Iranian citizens, and add the fee."],
    },
    {
      slug: "foreign-investment-registration",
      category: "business_investment",
      officialName: "Foreign investment registration (MISA)",
      authority: 1,
      sections: {
        overview: [
          "برای تأسیس شرکت یا شعبه در عربستان. شرکت‌های نوپای دارای نهاد حامی مورد تأیید وزارت، مسیر جداگانه دارند.",
          "For setting up a company or branch in Saudi Arabia. Start-ups backed by an entity the Ministry approves have a separate route.",
          "guide",
        ],
        eligibility: [
          "شرایط به نوع فعالیت بستگی دارد. فعالیت تجاری با شریک سعودی ۲۵ درصد سهم سعودی و حدود ۲۶٫۷ میلیون ریال سعودی سرمایه می‌خواهد. فعالیت تجاری صددرصد خارجی حدود ۳۰ میلیون ریال سعودی سرمایه و حضور در دست‌کم سه بازار منطقه‌ای یا جهانی می‌خواهد.",
          "Conditions depend on the activity. Commercial activity with a Saudi partner needs a 25% Saudi share and about SAR 26.7 million in capital. Fully foreign commercial activity needs about SAR 30 million and presence in at least three regional or global markets.",
          "guide",
        ],
        processing: ["هزینهٔ ثبت پس از تأیید اعلام می‌شود و باید ظرف ۱۵ روز کاری پرداخت شود، وگرنه ثبت باطل است.", "The registration fee is set after approval and must be paid within 15 business days, or the registration is void.", "guide"],
      },
      requirements: [
        { type: "document", code: "company_registration", text: ["مدرک ثبت شرکت شریک خارجی با تأیید سفارت عربستان", "Foreign partner's company registration certified by a Saudi embassy"], source: "guide" },
        { type: "financial", code: "financial_statements", text: ["صورت مالی سال گذشته با تأیید سفارت عربستان", "Last year's financial statements authenticated by a Saudi embassy"], source: "guide" },
      ],
      fees: [],
      reviewerNotes: ["Check sanctions and banking limits for Iranian investors with a lawyer before this route is published."],
    },
  ],
  openQuestions: [
    "Umrah and hajj, tourist, work, family and study visas for Iranians: no official page with their current conditions could be opened.",
    "Premium Residency: the official portal loaded without content.",
  ],
};
