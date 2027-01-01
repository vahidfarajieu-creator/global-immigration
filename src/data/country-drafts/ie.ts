import type { CountryDraft } from "./types";

const DETE = "Department of Enterprise, Trade and Employment";
const ISD = "Immigration Service Delivery";

export const IE: CountryDraft = {
  iso: "IE",
  intro: [
    "ایرلند عضو شنگن نیست و ویزای جداگانه دارد. ویزای C برای اقامت کمتر از سه ماه و ویزای D برای کار، تحصیل یا زندگی با خانواده است.",
    "Ireland is not part of Schengen and has its own visas. A C visa is for stays under three months. A D visa is for work, study or living with family.",
    "visas",
  ],
  iranians: [
    [
      "اتباع ایران برای ورود به ایرلند به ویزا نیاز دارند.",
      "Iranian citizens need a visa to enter Ireland.",
      "visas",
    ],
    [
      "درخواست آنلاین ثبت می‌شود و باید دست‌کم ۸ هفته پیش از سفر باشد.",
      "Applications are made online, at least 8 weeks before travel.",
      "visas",
    ],
  ],
  authorities: [
    { name: ["ادارهٔ خدمات مهاجرت ایرلند (ISD)", "Immigration Service Delivery (ISD)"], url: "https://www.irishimmigration.ie/" },
    { name: ["وزارت کسب‌وکار، تجارت و اشتغال ایرلند (مجوز کار)", "Department of Enterprise, Trade and Employment (employment permits)"], url: "https://enterprise.gov.ie/en/what-we-do/workplace-and-skills/employment-permits/" },
  ],
  sources: {
    visas: { type: "other_official", title: "Visa requirements for entering Ireland", url: "https://www.citizensinformation.ie/en/moving-country/visas-for-ireland/visa-requirements-for-entering-ireland/", publisher: "Citizens Information Board", checked: "2027-01-01", recheck: "the copy read had no date" },
    fees: { type: "government_fee_table", title: "Preclearance and entry visas fees", url: "https://www.irishimmigration.ie/preclearance-and-entry-visas-fees/", publisher: ISD, checked: "2027-01-01", recheck: "the copy read had no date" },
    critical: { type: "government_guidance", title: "Critical Skills Employment Permit", url: "https://enterprise.gov.ie/en/what-we-do/workplace-and-skills/employment-permits/permit-types/critical-skills-employment-permit/", publisher: DETE, checked: "2027-01-01" },
    general: { type: "government_guidance", title: "General Employment Permit", url: "https://enterprise.gov.ie/en/what-we-do/workplace-and-skills/employment-permits/permit-types/general-employment-permit/", publisher: DETE, checked: "2027-01-01" },
    student: { type: "other_official", title: "Student in Ireland, EU Immigration Portal", url: "https://home-affairs.ec.europa.eu/policies/migration-and-asylum/eu-immigration-portal/student-ireland_en", publisher: "European Commission", checked: "2026-10-31", recheck: "the funds amount (€7,000) may be out of date; confirm with Immigration Service Delivery" },
    family: { type: "government_guidance", title: "Non-EEA Family Reunification Policy, 12 June 2026", url: "https://www.irishimmigration.ie/wp-content/uploads/2026/06/Family-Reunification-Policy-12-June-2026.pdf", publisher: ISD, checked: "2027-01-01", recheck: "the copy read had no date" },
    familynote: { type: "government_guidance", title: "Amendments to Policy on Non-EEA Family Reunification", url: "https://www.irishimmigration.ie/amendments-to-policy-on-non-eea-family-reunification/", publisher: ISD, checked: "2027-01-01", recheck: "the copy read had no date" },
  },
  routes: [
    {
      slug: "short-stay-c-visa",
      category: "visitor",
      officialName: "Short stay 'C' visa",
      authority: 0,
      sections: {
        overview: [
          "برای گردشگری، دیدار، جلسهٔ کاری یا دورهٔ کوتاه کمتر از ۳ ماه. این ویزا در ایرلند قابل تمدید نیست.",
          "For tourism, visits, business meetings or short courses of under 3 months. It cannot be extended in Ireland.",
          "visas",
        ],
        processing: ["درخواست آنلاین، دست‌کم ۸ هفته پیش از سفر.", "Apply online at least 8 weeks before travel.", "visas"],
        appeals: ["در صورت رد، می‌توان کتبی اعتراض کرد.", "A refusal can be appealed in writing.", "visas"],
      },
      requirements: [{ type: "document", code: "passport", text: ["گذرنامهٔ معتبر و مدارک هدف سفر", "Valid passport and documents showing the purpose of the trip"], source: "visas" }],
      fees: [
        { label: ["ویزای یک‌بار ورود", "Single entry visa"], amount: "60", currency: "EUR", source: "fees" },
        { label: ["ویزای چندبار ورود", "Multiple entry visa"], amount: "100", currency: "EUR", source: "fees" },
      ],
      reviewerNotes: ["Add the full document checklist: the official page that could be opened does not list it."],
    },
    {
      slug: "study-d-visa",
      category: "study",
      officialName: "Long stay 'D' visa: study",
      authority: 0,
      sections: {
        overview: [
          "برای دورهٔ تمام‌وقت مورد تأیید با دست‌کم ۱۵ ساعت درس در هفته و به مدت یک سال تحصیلی. دورهٔ پاره‌وقت و از راه دور پذیرفته نیست.",
          "For an approved full-time course of at least 15 hours a week lasting an academic year. Part-time and distance courses do not qualify.",
          "student",
        ],
        work_rights: [
          "دارندهٔ Stamp 2 می‌تواند ۲۰ ساعت در هفته کار کند. از ژوئن تا سپتامبر و از ۱۵ دسامبر تا ۱۵ ژانویه سقف ۴۰ ساعت است.",
          "Stamp 2 students may work 20 hours a week, and up to 40 hours from June to September and from 15 December to 15 January.",
          "student",
        ],
        renewal: [
          "پس از تحصیل، فارغ‌التحصیلان سطح ۸ تا ۱۲ ماه و سطح ۹ به بالا تا ۲۴ ماه می‌توانند برای کار بمانند.",
          "After graduating, Level 8 graduates can stay to work for 12 months, and Level 9 or higher for 24 months.",
          "student",
        ],
      },
      requirements: [
        { type: "eligibility", code: "course", text: ["پذیرش در دورهٔ تمام‌وقت مورد تأیید و پرداخت شهریه", "Place on an eligible full-time course, with fees paid"], source: "student" },
        { type: "financial", code: "funds", text: ["۷٬۰۰۰ یورو برای ابتدای اقامت طبق پرتال اتحادیهٔ اروپا (نیازمند تأیید رقم روز)", "€7,000 for the initial period according to the EU portal (current amount to be confirmed)"], source: "student" },
        { type: "health", code: "insurance", text: ["بیمهٔ درمانی خصوصی", "Private medical insurance"], source: "student" },
      ],
      fees: [{ label: ["ویزای یک‌بار ورود", "Single entry visa"], amount: "60", currency: "EUR", source: "fees" }],
      reviewerNotes: ["Do not approve the €7,000 figure before checking it with Immigration Service Delivery: the source copy may be old."],
    },
    {
      slug: "critical-skills-employment-permit",
      category: "work",
      officialName: "Critical Skills Employment Permit",
      authority: 1,
      sections: {
        overview: [
          "برای مشاغل پرتقاضا با پیشنهاد کار دست‌کم دوساله. درخواست باید دست‌کم ۱۲ هفته پیش از شروع کار برسد.",
          "For in-demand occupations with a job offer of at least two years. The application must arrive at least 12 weeks before the start date.",
          "critical",
        ],
        eligibility: [
          "**حقوق سالانه:** ۴۰٬۹۰۴ یورو برای مشاغل فهرست مهارت‌های حیاتی با مدرک مرتبط؛ ۳۶٬۸۴۸ یورو اگر مدرک در ۱۲ ماه اخیر گرفته شده باشد؛ ۶۸٬۹۱۱ یورو برای سایر مشاغل مجاز.",
          "**Annual salary:** €40,904 for occupations on the Critical Skills list with a relevant degree; €36,848 if the degree was awarded in the last 12 months; €68,911 for other eligible occupations.",
          "critical",
        ],
        family: [
          "دارندگان این مجوز می‌توانند بی‌درنگ برای پیوستن خانوادهٔ نزدیک درخواست دهند. همسر پس از اقامت می‌تواند هر کاری جست‌وجو کند.",
          "Holders can apply for immediate family reunification. Once resident, a spouse or partner can look for any job.",
          "critical",
        ],
        permanent_residence: [
          "دارندهٔ مجوز می‌تواند به‌جای تمدید، برای Stamp 4 درخواست دهد که ۲ ساله و قابل تمدید است. پس از ۶۰ ماه اقامت، اقامت بلندمدت ممکن است.",
          "Instead of renewing, holders can apply for a Stamp 4, valid for 2 years and renewable. Long-term residence is possible after 60 months.",
          "critical",
        ],
      },
      requirements: [
        { type: "eligibility", code: "job_offer", text: ["پیشنهاد کار دست‌کم ۲ ساله از کارفرمای ثبت‌شده در ایرلند", "Job offer of at least 2 years from an employer registered in Ireland"], source: "critical" },
        { type: "financial", code: "salary", text: ["حقوق سالانهٔ دست‌کم ۴۰٬۹۰۴ یورو (مشاغل فهرست حیاتی)", "Annual salary of at least €40,904 (critical skills list)"], source: "critical" },
        { type: "eligibility", code: "fifty_fifty", text: ["دست‌کم ۵۰ درصد کارکنان شرکت شهروند منطقهٔ اقتصادی اروپا باشند (با استثنای برخی استارتاپ‌ها)", "At least 50% of the company's staff are EEA nationals (some start-ups are exempt)"], source: "critical" },
      ],
      fees: [{ label: ["رسیدگی (در صورت رد، ۹۰ درصد بازگردانده می‌شود)", "Processing fee (90% refunded if refused)"], amount: "1000", currency: "EUR", source: "critical" }],
    },
    {
      slug: "general-employment-permit",
      category: "work",
      officialName: "General Employment Permit",
      authority: 1,
      sections: {
        overview: [
          "برای سایر مشاغلی که در فهرست ممنوع نیستند. در بیشتر موارد کارفرما باید نخست شغل را در بازار کار آگهی کند.",
          "For other occupations not on the ineligible list. In most cases the employer must first advertise the job.",
          "general",
        ],
        eligibility: [
          "حداقل حقوق عمومی ۳۶٬۶۰۵ یورو در سال است. برای کارگران باغبانی، فرآوری گوشت و مراقبت ۳۲٬۶۹۱ یورو است.",
          "The general minimum salary is €36,605 a year. It is €32,691 for horticulture, meat processing and care workers.",
          "general",
        ],
        family: [
          "همسر دارندهٔ این مجوز باید مجوز کار مستقل بگیرد. دورهٔ انتظار برای پیوستن خانوادهٔ هسته‌ای ۱۲ ماه است.",
          "A spouse needs their own employment permit. There is a 12-month waiting period before the nuclear family can join.",
          "general",
          "family",
        ],
      },
      requirements: [
        { type: "financial", code: "salary", text: ["حقوق سالانهٔ دست‌کم ۳۶٬۶۰۵ یورو", "Annual salary of at least €36,605"], source: "general" },
        { type: "other", code: "labour_market_test", text: ["آزمون نیاز بازار کار در بیشتر موارد", "Labour market needs test in most cases"], source: "general" },
      ],
      fees: [
        { label: ["مجوز ۶ تا ۲۴ ماهه", "Permit for 6 to 24 months"], amount: "1000", currency: "EUR", source: "general" },
        { label: ["مجوز تا ۶ ماه", "Permit for up to 6 months"], amount: "500", currency: "EUR", source: "general" },
      ],
    },
    {
      slug: "join-family",
      category: "family",
      officialName: "Join family: non-EEA family reunification",
      authority: 0,
      sections: {
        overview: [
          "قوانین جدید از ۱۲ ژوئن ۲۰۲۶ اجرا می‌شود. همسر باید دست‌کم ۱۸ سال داشته باشد و زوج باید یکدیگر را حضوری دیده باشند. فقط فرزند مجرد زیر ۱۸ سال عضو خانوادهٔ هسته‌ای است.",
          "New rules apply from 12 June 2026. A spouse must be at least 18 and the couple must have met in person. Only unmarried children under 18 count as nuclear family.",
          "family",
          "familynote",
        ],
        eligibility: [
          "**حامی شهروند ایرلند:** درآمد ناخالص ۷۵٬۰۰۰ یورو در سه سال. **دارندهٔ مجوز مهارت‌های حیاتی:** بدون دورهٔ انتظار. **دارندهٔ مجوز کار عمومی:** ۱۲ ماه انتظار و بیش از ۳۰٬۰۰۰ یورو درآمد ناخالص برای زوج بدون فرزند.",
          "**Irish citizen sponsor:** €75,000 gross income over three years. **Critical Skills permit holder:** no waiting period. **General Employment Permit holder:** 12 months' wait and more than €30,000 gross for a couple without children.",
          "family",
          "familynote",
        ],
        processing: ["هدف اعلام‌شده برای پرونده‌های ساده حدود ۱۲ ماه است.", "The stated goal for straightforward applications is about 12 months.", "family"],
      },
      requirements: [
        { type: "financial", code: "income", text: ["درآمد حامی مطابق گروه او (شهروند ایرلند: ۷۵٬۰۰۰ یورو در سه سال)", "Sponsor's income according to category (Irish citizen: €75,000 over three years)"], source: "familynote" },
        { type: "other", code: "accommodation", text: ["مسکن کافی بدون تراکم بیش از حد", "Accommodation without overcrowding"], source: "family" },
      ],
      fees: [{ label: ["ویزای یک‌بار ورود", "Single entry visa"], amount: "60", currency: "EUR", source: "fees" }],
    },
  ],
  openQuestions: ["Which visa office takes applications from residents of Iran: ireland.ie and irishimmigration.ie pages on this could not be opened."],
};
