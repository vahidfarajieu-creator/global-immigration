import type { CountryDraft } from "./types";

const ICP = "Federal Authority for Identity, Citizenship, Customs & Port Security (ICP)";

export const AE: CountryDraft = {
  iso: "AE",
  intro: [
    "امارات اقامت کاری، اقامت سبز برای متخصصان و آزادکاران و اقامت خانواده دارد. در سال ۲۰۲۶ وضعیت ورود دارندگان گذرنامهٔ ایرانی تغییر کرده و باید پیش از هر اقدام تأیید شود.",
    "The UAE has work residence, Green residence for skilled workers and freelancers, and family residence. The position of Iranian passport holders changed during 2026 and must be confirmed before any step.",
    "green",
    "family",
  ],
  iranians: [
    [
      "**پیش از پرداخت پول یا خرید بلیت، اجازهٔ ورود را کتبی از مرجع ویزا و شرکت هواپیمایی بپرسید.** هیچ صفحهٔ رسمی اماراتی که قاعدهٔ کنونی برای گذرنامهٔ ایرانی را روشن بگوید یافت نشد. صفحهٔ ویزای هواپیمایی امارات هم نامی از ایران نمی‌برد.",
      "**Before you pay or buy a ticket, ask the visa authority and the airline in writing whether you may enter.** No official UAE page was found that states the current rule for Iranian passports. The Emirates visa page does not mention Iran either.",
      "emirates",
    ],
    [
      "این احتیاط برای توقف کوتاه (ترانزیت) در دبی و ابوظبی هم لازم است.",
      "The same caution applies to transit through Dubai and Abu Dhabi.",
      "emirates",
    ],
  ],
  authorities: [
    { name: ["سازمان فدرال هویت، تابعیت، گمرک و امنیت بنادر (ICP)", "Federal Authority for Identity, Citizenship, Customs & Port Security (ICP)"], url: "https://icp.gov.ae/en/" },
    { name: ["ادارهٔ اقامت و امور خارجیان دبی (GDRFA)", "General Directorate of Residency and Foreigners Affairs, Dubai (GDRFA)"], url: "https://www.gdrfad.gov.ae/en" },
  ],
  sources: {
    emirates: { type: "other_official", title: "UAE visa information", url: "https://www.emirates.com/english/before-you-fly/visa-passport-information/uae-visa-information/", publisher: "Emirates airline", checked: "2026-10-25", recheck: "find the official rule for Iranian passport holders; news reports describe entry and transit limits since April 2026 and a partial reopening in December 2026" },
    green: { type: "government_guidance", title: "UAE Green Residency", url: "https://icp.gov.ae/en/services/uae-residency-system-guide/uae-green-residency/", publisher: ICP, checked: "2027-01-01" },
    family: { type: "government_guidance", title: "Residence visa for family members", url: "https://u.ae/en/information-and-services/visa-and-emirates-id/Types-of-visas/Residence-visa/residence-visa-for-family-members", publisher: "The Official Portal of the UAE Government", checked: "2027-01-01" },
  },
  routes: [
    {
      slug: "visit-visa",
      category: "visitor",
      officialName: "Tourist visa, 30 or 60 days",
      authority: 0,
      sections: {
        overview: [
          "ویزای گردشگری ۳۰ یا ۶۰ روزه با یک یا چند بار ورود است و باید پیش از سفر گرفته شود. باز بودن این ویزا برای ایرانیان باید تأیید شود.",
          "Tourist visas last 30 or 60 days with single or multiple entry and are arranged before travel. Whether they are open to Iranians must be confirmed.",
          "emirates",
        ],
      },
      requirements: [{ type: "eligibility", code: "nationality_open", text: ["تأیید رسمی که متقاضی با گذرنامهٔ ایرانی پذیرفته می‌شود", "Official confirmation that applicants with an Iranian passport are accepted"], source: "emirates" }],
      fees: [],
      reviewerNotes: ["Do not publish before the rule for Iranian passports is confirmed in writing by ICP or GDRFA."],
    },
    {
      slug: "green-residence",
      category: "work",
      officialName: "Green Residence (skilled workers, freelancers, investors)",
      authority: 0,
      sections: {
        overview: [
          "اقامت ۵ سالهٔ قابل تمدید برای نیروی متخصص، آزادکار و سرمایه‌گذار یا شریک تجاری.",
          "A renewable 5-year residence for skilled workers, freelancers, and investors or business partners.",
          "green",
        ],
        eligibility: [
          "**نیروی متخصص:** قرارداد کار معتبر، ردهٔ شغلی ۱ تا ۳، مدرک کارشناسی و حقوق ماهانهٔ دست‌کم ۱۵٬۰۰۰ درهم. **آزادکار:** مجوز کار آزاد، مدرک کارشناسی یا دیپلم تخصصی و درآمد دست‌کم ۳۶۰٬۰۰۰ درهم در هر یک از دو سال گذشته.",
          "**Skilled workers:** a valid employment contract, job level 1 to 3, a bachelor's degree and a monthly salary of at least AED 15,000. **Freelancers:** a freelance permit, a bachelor's degree or specialised diploma, and income of at least AED 360,000 in each of the last two years.",
          "green",
        ],
        family: ["دارندهٔ اقامت سبز می‌تواند همسر، فرزندان و بستگان درجه‌یک را کفالت کند.", "Green residence holders can sponsor their spouse, children and first-degree relatives.", "green", "family"],
      },
      requirements: [
        { type: "eligibility", code: "degree", text: ["مدرک کارشناسی یا معادل", "Bachelor's degree or equivalent"], source: "green" },
        { type: "financial", code: "income", text: ["حقوق ۱۵٬۰۰۰ درهم در ماه، یا ۳۶۰٬۰۰۰ درهم در سال برای آزادکار", "Salary of AED 15,000 a month, or AED 360,000 a year for freelancers"], source: "green" },
      ],
      fees: [],
      reviewerNotes: ["Confirm that new residence permits are being issued to Iranian citizens."],
    },
    {
      slug: "family-residence",
      category: "family",
      officialName: "Residence visa for family members",
      authority: 0,
      sections: {
        overview: [
          "مقیم امارات می‌تواند همسر، دختران مجرد، پسران زیر ۲۵ سال و فرزندان دارای نیازهای ویژه را کفالت کند.",
          "A UAE resident can sponsor a spouse, unmarried daughters, sons under 25 and children with special needs.",
          "family",
        ],
        renewal: ["پس از پایان یا لغو ویزا، اعضای خانواده ۶ ماه برای گرفتن اقامت جدید فرصت دارند.", "After the visa ends or is cancelled, family members have 6 months to get a new residence permit.", "family"],
      },
      requirements: [
        { type: "financial", code: "salary", text: ["حقوق حامی: ۴٬۰۰۰ درهم، یا ۳٬۰۰۰ درهم به‌همراه مسکن", "Sponsor's salary: AED 4,000, or AED 3,000 plus accommodation"], source: "family" },
        { type: "health", code: "medical", text: ["آزمایش پزشکی برای اعضای ۱۸ سال به بالا", "Medical fitness test for family members aged 18 or over"], source: "family" },
      ],
      fees: [],
      reviewerNotes: ["Confirm that new residence permits are being issued to Iranian citizens."],
    },
  ],
  openQuestions: [
    "News reports (not official) say Emirates and flydubai stopped carrying Iranian nationals to or through the UAE on 1 April 2026, with exceptions such as golden visa holders, and that tourist visa applications reopened on 23 December 2026 without confirmed approvals.",
    "Golden residence: conditions not written, the official service pages were not read.",
  ],
};
