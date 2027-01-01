import type { CountryDraft } from "./types";

const EMB = "Embassy of Japan in Iran";
const MOFA = "Ministry of Foreign Affairs of Japan";

export const JP: CountryDraft = {
  iso: "JP",
  intro: [
    "ژاپن برای سفر کوتاه، کار، تحصیل و خانواده ویزا دارد. برای اقامت بلندمدت معمولاً نخست در ژاپن گواهی واجد شرایط بودن (COE) گرفته می‌شود و سپس درخواست ویزا در سفارت ثبت می‌شود.",
    "Japan has visas for short visits, work, study and family. For a long stay, a Certificate of Eligibility (COE) is usually issued in Japan first and the visa is then requested at the embassy.",
    "visa",
  ],
  iranians: [
    [
      "سفارت ژاپن در تهران از **۱ ژوئیهٔ ۲۰۲۶** پذیرش عادی ویزا را از سر گرفته است. مدارک حضوری، یکشنبه تا پنجشنبه ساعت ۸:۳۰ تا ۱۰:۳۰ تحویل داده می‌شود.",
      "The Japanese Embassy in Tehran resumed normal visa acceptance on **1 July 2026**. Applications are handed in in person, Sunday to Thursday from 8:30 to 10:30.",
      "embassy",
    ],
    [
      "هزینهٔ ویزای یک‌بار ورود از ۱ ژوئیهٔ ۲۰۲۶ برای ایرانیان ۶۸ میلیون ریال است.",
      "Since 1 July 2026 the single-entry visa fee in Iran is 68 million rials.",
      "embassy",
    ],
    [
      "سفارت دلیل رد را اعلام نمی‌کند و تا ۶ ماه درخواست دوباره برای همان هدف پذیرفته نمی‌شود. پس پرونده را بار اول کامل تحویل دهید.",
      "The Embassy does not give reasons for a refusal, and you cannot apply again for the same purpose for 6 months. Hand in a complete file the first time.",
      "embassy",
    ],
    [
      "سفارت دربارهٔ دلالان ویزا هشدار داده است.",
      "The Embassy warns about visa brokers.",
      "embassy",
    ],
  ],
  authorities: [
    { name: ["سفارت ژاپن در ایران", "Embassy of Japan in Iran"], url: "https://www.ir.emb-japan.go.jp/itprtop_fa/index.html" },
    { name: ["آژانس خدمات مهاجرت ژاپن", "Immigration Services Agency of Japan"], url: "https://www.moj.go.jp/isa/index.html" },
  ],
  sources: {
    embassy: { type: "government_guidance", title: "ویزا (Visa information in Persian)", url: "https://www.ir.emb-japan.go.jp/itpr_fa/visa.html", publisher: EMB, checked: "2027-01-01" },
    visa: { type: "government_guidance", title: "Visa", url: "https://www.mofa.go.jp/j_info/visit/visa/index.html", publisher: MOFA, checked: "2027-01-01" },
    hsp: { type: "government_guidance", title: "Highly skilled professional visa", url: "https://www.mofa.go.jp/j_info/visit/visa/long/visa16.html", publisher: MOFA, checked: "2027-01-01" },
  },
  routes: [
    {
      slug: "short-stay-visa",
      category: "visitor",
      officialName: "Short-term stay visa",
      authority: 0,
      sections: {
        overview: ["برای گردشگری، دیدار خانواده و آشنایان یا کار تجاری تا ۹۰ روز و بدون درآمد.", "For tourism, visiting relatives or friends, or business for up to 90 days, without paid work.", "visa"],
        processing: [
          "درخواست حضوری در سفارت تهران ثبت می‌شود. پرسش‌ها از راه ایمیل یا تلفن بخش ویزا پاسخ داده می‌شود.",
          "Apply in person at the Embassy in Tehran. The visa section answers questions by email or phone.",
          "embassy",
        ],
      },
      requirements: [{ type: "document", code: "fresh_documents", text: ["مدارکی که در ۳ ماه اخیر صادر شده‌اند", "Documents issued within the last 3 months"], source: "embassy" }],
      fees: [{ label: ["ویزای یک‌بار ورود", "Single-entry visa"], amount: "68000000", currency: "IRR", source: "embassy", from: "2026-07-01" }],
      reviewerNotes: ["Add the document checklist for each purpose from the Embassy's Persian page."],
    },
    {
      slug: "highly-skilled-professional",
      category: "work",
      officialName: "Highly Skilled Professional visa",
      authority: 1,
      sections: {
        overview: [
          "برای متخصصان بسیار ماهر که در نظام امتیازی ژاپن پذیرفته شده‌اند. اقامت ۵ ساله است.",
          "For highly skilled professionals accepted under Japan's points system. The period of stay is 5 years.",
          "hsp",
        ],
        processing: [
          "نخست باید گواهی واجد شرایط بودن (COE) در ژاپن صادر شود. نسخهٔ الکترونیکی هم پذیرفته است. داشتن COE صدور ویزا را تضمین نمی‌کند.",
          "A Certificate of Eligibility must first be issued in Japan. An electronic copy is accepted. Having a COE does not guarantee the visa.",
          "hsp",
        ],
        family: ["برای اعضای خانواده هم می‌توان COE گرفت.", "Family members can also be issued a COE on application.", "hsp"],
      },
      requirements: [
        { type: "document", code: "coe", text: ["اصل یا کپی گواهی واجد شرایط بودن (COE)", "Certificate of Eligibility, original or copy"], source: "hsp" },
        { type: "document", code: "basic_documents", text: ["گذرنامه، فرم درخواست و یک قطعه عکس", "Passport, application form and one photo"], source: "hsp" },
      ],
      fees: [{ label: ["ویزای یک‌بار ورود", "Single-entry visa"], amount: "68000000", currency: "IRR", source: "embassy", from: "2026-07-01" }],
      reviewerNotes: ["Add the points table and salary conditions from the Immigration Services Agency."],
    },
    {
      slug: "long-stay-visa",
      category: "other",
      officialName: "Work or long-term stay visa (study, work, family)",
      authority: 1,
      sections: {
        overview: [
          "برای کار با درآمد یا اقامت بیش از ۹۰ روز. اصل بر این است که پیش از درخواست ویزا، گواهی واجد شرایط بودن (COE) از آژانس مهاجرت ژاپن گرفته شود.",
          "For paid work or a stay of more than 90 days. In principle a Certificate of Eligibility (COE) from the Immigration Services Agency is needed before you apply for the visa.",
          "visa",
        ],
        processing: [
          "اگر مدارک کامل باشد بررسی حدود یک هفته طول می‌کشد. اگر پرونده به توکیو فرستاده شود زمان بیشتری لازم است.",
          "Processing takes about one week if everything is in order. It takes longer if Tokyo has to be consulted.",
          "visa",
        ],
      },
      requirements: [{ type: "document", code: "coe", text: ["گواهی واجد شرایط بودن (COE)", "Certificate of Eligibility (COE)"], source: "visa" }],
      fees: [{ label: ["ویزای یک‌بار ورود", "Single-entry visa"], amount: "68000000", currency: "IRR", source: "embassy", from: "2026-07-01" }],
      reviewerNotes: ["Split into student, work and spouse routes once their conditions are confirmed by the Immigration Services Agency."],
    },
  ],
};
