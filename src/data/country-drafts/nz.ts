import type { CountryDraft } from "./types";

const src = (title: string, url: string, recheck?: string) => ({ type: "government_guidance" as const, title, url, publisher: "Immigration New Zealand", checked: "2027-01-01", ...(recheck ? { recheck } : {}) });
const V = "https://www.immigration.govt.nz/visas";

export const NZ: CountryDraft = {
  iso: "NZ",
  intro: [
    "نیوزیلند ویزای بازدید، تحصیل، کار با کارفرمای معتبر، اقامت نیروی ماهر و ویزای خانواده دارد. مسیر کار و اقامت معمولاً به پیشنهاد شغلی از کارفرمای دارای مجوز وابسته است.",
    "New Zealand has visitor, student, accredited employer work, skilled residence and family visas. Work and residence routes usually depend on a job offer from an accredited employer.",
    "aewv",
    "smc",
  ],
  iranians: [
    [
      "برای ویزای کار باید دست‌کم دو سال تجربهٔ مرتبط یا مدرک سطح ۴ به بالا را با سند مستقل مانند فیش حقوقی یا گواهی مالیاتی ثابت کرد. رزومه به‌تنهایی کافی نیست، پس سوابق بیمه و مالیات ایران را از پیش آماده و ترجمه کنید.",
      "For the work visa you must prove at least two years' relevant experience, or a qualification at level 4 or higher, with third-party evidence such as payslips or tax certificates. A CV alone is not enough, so prepare and translate Iranian insurance and tax records early.",
      "aewv",
    ],
    [
      "در صفحه‌های رسمی بررسی‌شده، محدودیت ویژه‌ای برای اتباع ایران نیامده است. این به معنی نبودن محدودیت نیست و باید پیش از درخواست دوباره بررسی شود.",
      "The official pages that were read mention no special restriction for Iranian citizens. That does not prove there is none, so check again before you apply.",
      "visitor",
      "aewv",
    ],
  ],
  authorities: [{ name: ["ادارهٔ مهاجرت نیوزیلند", "Immigration New Zealand"], url: "https://www.immigration.govt.nz/" }],
  sources: {
    visitor: src("Visitor Visa", `${V}/visitor-visa/`),
    student: src("Fee Paying Student Visa", `${V}/fee-paying-student-visa/`),
    aewv: src("Accredited Employer Work Visa", `${V}/accredited-employer-work-visa/`),
    smc: src("Skilled Migrant Category Resident Visa", `${V}/skilled-migrant-category-resident-visa/`, "the copy read had no date"),
    partner: src("Partner of a New Zealander Work Visa", `${V}/partner-of-a-new-zealander-work-visa/`),
  },
  routes: [
    {
      slug: "visitor-visa",
      category: "visitor",
      officialName: "Visitor Visa",
      authority: 0,
      sections: {
        overview: [
          "برای گردش، دیدار خانواده یا تحصیل تا سه ماه. ویزای چندبار ورود تا ۶ ماه در هر ۱۲ ماه و ویزای یک‌بار ورود تا ۹ ماه در ۱۸ ماه اعتبار دارد.",
          "For holidays, family visits or up to three months' study. A multiple-entry visa allows up to 6 months in each 12 months. A single-entry visa allows up to 9 months in 18 months.",
          "visitor",
        ],
        processing: ["۸۰ درصد درخواست‌ها ظرف ۲٫۵ هفته بررسی می‌شود. از سپتامبر تا مارس شلوغ‌تر است.", "80% of applications are processed within 2.5 weeks. September to March is the busiest time.", "visitor"],
      },
      requirements: [
        { type: "financial", code: "funds", text: ["دست‌کم ۱٬۰۰۰ دلار نیوزیلند در ماه، یا ۴۰۰ دلار اگر هزینهٔ اقامت پرداخت شده باشد، یا حامی واجد شرایط", "At least NZD 1,000 a month, or NZD 400 if accommodation is prepaid, or an acceptable sponsor"], source: "visitor" },
        { type: "document", code: "onward_travel", text: ["بلیت خروج یا پول کافی برای خرید آن", "Onward ticket, or enough money to buy one"], source: "visitor" },
      ],
      fees: [{ label: ["هزینهٔ درخواست، از", "Application, from"], amount: "441", currency: "NZD", source: "visitor" }],
    },
    {
      slug: "fee-paying-student-visa",
      category: "study",
      officialName: "Fee Paying Student Visa",
      authority: 0,
      sections: {
        overview: ["برای دوره‌های تمام‌وقت با پرداخت شهریه، تا ۴ سال.", "For full-time courses where you pay the fees, for up to 4 years.", "student"],
        processing: ["۸۰ درصد درخواست‌ها ظرف ۵ هفته بررسی می‌شود. دست‌کم سه ماه پیش از سفر اقدام کنید.", "80% of applications are processed within 5 weeks. Apply at least three months before you travel.", "student"],
        work_rights: ["کار تا ۲۵ ساعت در هفته ممکن است.", "You may be able to work up to 25 hours a week.", "student"],
      },
      requirements: [
        { type: "financial", code: "funds", text: ["۲۰٬۰۰۰ دلار نیوزیلند در سال یا ۱٬۶۶۷ دلار در ماه برای زندگی", "NZD 20,000 a year or NZD 1,667 a month for living costs"], source: "student" },
        { type: "financial", code: "tuition", text: ["شهریهٔ پرداخت‌شده یا توان پرداخت آن", "Tuition fees paid, or the money to pay them"], source: "student" },
        { type: "health", code: "insurance", text: ["بیمهٔ درمانی و مسافرتی", "Health and travel insurance"], source: "student" },
      ],
      fees: [{ label: ["هزینهٔ درخواست، از", "Application, from"], amount: "850", currency: "NZD", source: "student" }],
    },
    {
      slug: "accredited-employer-work-visa",
      category: "work",
      officialName: "Accredited Employer Work Visa (AEWV)",
      authority: 0,
      sections: {
        overview: [
          "برای کار تمام‌وقت (دست‌کم ۳۰ ساعت در هفته) نزد کارفرمای معتبری که شغل را تأیید کرده است. مدت تا ۵ سال و برای مشاغل سطح ۴ و ۵ سه سال است.",
          "For full-time work (at least 30 hours a week) with an accredited employer whose job has been approved. It lasts up to 5 years, or 3 years for skill level 4 and 5 jobs.",
          "aewv",
        ],
        processing: ["کارفرما پیوند درخواست را می‌فرستد. ۸۰ درصد درخواست‌ها ظرف ۵٫۵ هفته بررسی می‌شود.", "The employer sends you the application link. 80% of applications are decided within 5.5 weeks.", "aewv"],
        family: [
          "همسر و فرزند در همین درخواست نمی‌آیند، ولی بسته به درآمد و سطح شغل می‌توان برای آنها جداگانه درخواست داد.",
          "Partners and children are not included in this visa. Depending on your pay and skill level, you may be able to support separate visas for them.",
          "aewv",
        ],
      },
      requirements: [
        { type: "eligibility", code: "job_offer", text: ["پیشنهاد کار از کارفرمای معتبر با شغل تأییدشده", "Job offer from an accredited employer with an approved job check"], source: "aewv" },
        { type: "eligibility", code: "experience", text: ["دست‌کم ۲ سال تجربهٔ مرتبط یا مدرک سطح ۴ به بالا", "At least 2 years' relevant experience or a level 4 or higher qualification"], source: "aewv" },
        { type: "language", code: "english", text: ["مدرک انگلیسی برای مشاغل سطح ۳ تا ۵، با حداکثر ۲ سال قدمت", "English test for skill levels 3 to 5, no more than 2 years old"], source: "aewv" },
      ],
      fees: [{ label: ["هزینهٔ درخواست، از", "Application, from"], amount: "1540", currency: "NZD", source: "aewv" }],
    },
    {
      slug: "skilled-migrant-category",
      category: "permanent_residence",
      officialName: "Skilled Migrant Category Resident Visa",
      authority: 0,
      sections: {
        overview: [
          "اقامت برای نیروی ماهر با ۶ امتیاز. ۳ تا ۶ امتیاز از مدرک، مجوز حرفه‌ای یا درآمد و تا ۳ امتیاز از سابقهٔ کار ماهرانه در نیوزیلند به دست می‌آید.",
          "Residence for skilled workers with 6 points. You get 3 to 6 points from a qualification, professional registration or income, and up to 3 from skilled work in New Zealand.",
          "smc",
        ],
        family: ["همسر و فرزندان وابسته تا ۲۴ سال می‌توانند در درخواست باشند.", "A partner and dependent children aged 24 or under can be included.", "smc"],
      },
      requirements: [
        { type: "eligibility", code: "age", text: ["سن ۵۵ سال یا کمتر", "Aged 55 or under"], source: "smc" },
        { type: "eligibility", code: "job", text: ["کار یا پیشنهاد کار دست‌کم ۳۰ ساعته از کارفرمای معتبر", "Job or job offer of at least 30 hours a week with an accredited employer"], source: "smc" },
        { type: "language", code: "english", text: ["مدرک زبان انگلیسی با حداکثر ۲ سال قدمت", "English test result no more than 2 years old"], source: "smc" },
      ],
      fees: [{ label: ["هزینهٔ درخواست، از", "Application, from"], amount: "6450", currency: "NZD", source: "smc" }],
    },
    {
      slug: "partner-work-visa",
      category: "family",
      officialName: "Partner of a New Zealander Work Visa",
      authority: 0,
      sections: {
        overview: [
          "برای شریک زندگی شهروند یا مقیم نیوزیلند. با کمتر از ۱۲ ماه زندگی مشترک، ویزا یک‌ساله است و با ۱۲ ماه یا بیشتر می‌تواند تا ۳ سال باشد.",
          "For the partner of a New Zealand citizen or resident. If you have lived together under 12 months the visa lasts 1 year. With 12 months or more it can last up to 3 years.",
          "partner",
        ],
        processing: ["۸۰ درصد درخواست‌ها ظرف ۵٫۵ هفته بررسی می‌شود.", "80% of applications are decided within 5.5 weeks.", "partner"],
      },
      requirements: [
        { type: "eligibility", code: "relationship", text: ["رابطهٔ واقعی و پایدار، زندگی مشترک و سن دست‌کم ۱۸ سال برای هر دو", "Genuine and stable relationship, living together, both aged at least 18"], source: "partner" },
        { type: "document", code: "passport", text: ["گذرنامه با اعتبار دست‌کم ۳ ماه پس از تاریخ خروج", "Passport valid for at least 3 months after the planned departure"], source: "partner" },
        { type: "character", code: "police", text: ["گواهی پلیس برای اقامت ۲۴ ماه یا بیشتر", "Police certificate for stays of 24 months or more"], source: "partner" },
      ],
      fees: [{ label: ["هزینهٔ درخواست، از", "Application, from"], amount: "1630", currency: "NZD", source: "partner" }],
    },
  ],
  openQuestions: ["Whether extra checks or a local application centre apply to residents of Iran."],
};
