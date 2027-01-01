import type { CountryDraft } from "./types";

const SEM = "State Secretariat for Migration (SEM)";
const EMB = "Swiss Embassy in Iran (FDFA)";

export const CH: CountryDraft = {
  iso: "CH",
  intro: [
    "سوئیس عضو شنگن است ولی عضو اتحادیهٔ اروپا نیست. اجازهٔ کار برای شهروندان غیراروپایی سهمیه‌بندی شده و بیشتر به نیروی بسیار متخصص داده می‌شود. اقامت را کانتون تأیید می‌کند.",
    "Switzerland is in Schengen but not in the EU. Work permits for non-Europeans are limited by quotas and mostly go to highly qualified staff. The canton approves residence.",
    "work",
    "national",
  ],
  iranians: [
    [
      "سفارت سوئیس در تهران ویزای شنگن و ویزای ملی را بررسی می‌کند. برگه‌های راهنما به انگلیسی و فارسی منتشر شده است.",
      "The Swiss Embassy in Tehran handles Schengen and national visas. Its guidance leaflets are available in English and Persian.",
      "schengen",
    ],
    [
      "ویزای ملی برای اقامت بیش از ۹۰ روز پیش از صدور به موافقت کانتون محل اقامت نیاز دارد.",
      "A national visa for stays over 90 days needs authorisation from the canton of residence before it is issued.",
      "national",
    ],
  ],
  authorities: [
    { name: ["دبیرخانهٔ دولتی مهاجرت سوئیس (SEM)", "State Secretariat for Migration (SEM)"], url: "https://www.sem.admin.ch/sem/en/home.html" },
    { name: ["سفارت سوئیس در ایران", "Embassy of Switzerland in Iran"], url: "https://www.schweiz-iran.eda.admin.ch/en" },
  ],
  sources: {
    schengen: { type: "government_guidance", title: "Application for Schengen visa: procedure", url: "https://www.schweiz-iran.eda.admin.ch/en/application-schengen-visa-procedure", publisher: EMB, checked: "2026-12-27" },
    national: { type: "government_guidance", title: "Visa: entry to and residence in Switzerland", url: "https://www.schweiz-iran.eda.admin.ch/en/visa-entry-to-and-residence-in-switzerland", publisher: EMB, checked: "2026-04-27", recheck: "the copy read is from April 2026" },
    euvisa: { type: "government_guidance", title: "Applying for a Schengen visa", url: "https://home-affairs.ec.europa.eu/policies/schengen/visa-policy/applying-schengen-visa_en", publisher: "European Commission", checked: "2026-12-30" },
    quotas: { type: "government_guidance", title: "Federal Council sets quotas for skilled workers in 2027", url: "https://www.admin.ch/en/newnsb/dvHGtzzJ-yR0", publisher: "Swiss Federal Council", checked: "2027-01-01" },
    work: { type: "government_guidance", title: "Non-EU/EFTA nationals: work", url: "https://www.sem.admin.ch/sem/en/home/themen/arbeit/nicht-eu_efta-angehoerige.html", publisher: SEM, checked: "2027-01-01", recheck: "the copy read had no date" },
    faq: { type: "government_guidance", title: "Frequently asked questions: working in Switzerland", url: "https://www.sem.admin.ch/en/faq-working", publisher: SEM, checked: "2027-01-01" },
    family: { type: "other_official", title: "Family reunification", url: "https://www.ch.ch/en/foreign-nationals-in-switzerland/living-in-switzerland/family-reunification/", publisher: "ch.ch, Swiss Confederation, cantons and communes", checked: "2027-01-01" },
  },
  routes: [
    {
      slug: "schengen-visa",
      category: "visitor",
      officialName: "Schengen visa (type C)",
      authority: 1,
      sections: {
        overview: ["برای سفر تا ۹۰ روز در هر ۱۸۰ روز، وقتی سوئیس مقصد اصلی است.", "For trips of up to 90 days in any 180 days, when Switzerland is the main destination.", "schengen", "euvisa"],
        processing: ["فرم نوع C را پر کنید و تا ۶ ماه پیش از سفر درخواست دهید. تصمیم معمولاً ۱۵ روز زمان می‌برد.", "Fill in the type C form and apply up to 6 months before travel. A decision generally takes 15 days.", "schengen"],
        appeals: ["تا ۳۰ روز پس از رد می‌توان اعتراض کرد.", "A refusal can be appealed within 30 days.", "schengen"],
      },
      requirements: [
        { type: "document", code: "passport", text: ["گذرنامه با اعتبار دست‌کم ۳ ماه پس از خروج", "Passport valid for at least 3 months after departure"], source: "euvisa" },
        { type: "health", code: "insurance", text: ["بیمهٔ درمانی شامل اورژانس، بستری و بازگرداندن", "Medical insurance covering emergencies, hospital care and repatriation"], source: "euvisa" },
        { type: "financial", code: "means", text: ["مدارک هدف سفر، توان مالی، اقامت و بازگشت", "Proof of purpose, means, accommodation and return"], source: "euvisa" },
      ],
      fees: [
        { label: ["بزرگسال", "Adult"], amount: "90", currency: "EUR", source: "euvisa" },
        { label: ["کودک ۶ تا ۱۲ سال", "Child aged 6 to 12"], amount: "45", currency: "EUR", source: "euvisa", appliesTo: "child" },
      ],
    },
    {
      slug: "work-permit",
      category: "work",
      officialName: "Work and residence permit for non-EU/EFTA nationals (L or B permit)",
      authority: 0,
      sections: {
        overview: [
          "فقط برای مدیران، متخصصان و نیروی بسیار ماهر. کارفرما درخواست می‌دهد و باید نشان دهد نیروی مناسب سوئیسی یا اروپایی پیدا نکرده است.",
          "Only for managers, specialists and highly qualified staff. The employer applies and must show that no suitable Swiss or European candidate was found.",
          "work",
        ],
        eligibility: [
          "**سهمیهٔ ۲۰۲۷ برای کشورهای غیراروپایی:** ۸٬۵۰۰ مجوز، شامل ۴٬۵۰۰ مجوز B و ۴٬۰۰۰ مجوز کوتاه‌مدت L.",
          "**2027 quota for non-European countries:** 8,500 permits, made up of 4,500 B permits and 4,000 short-stay L permits.",
          "quotas",
        ],
        processing: [
          "کانتون پرونده را بررسی می‌کند و سپس SEM تأیید نهایی را می‌دهد. کل روند معمولاً ۶ تا ۸ هفته است.",
          "The canton reviews the file and SEM then gives final approval. The whole process usually takes 6 to 8 weeks.",
          "faq",
        ],
      },
      requirements: [
        { type: "eligibility", code: "qualification", text: ["مدرک دانشگاهی و چند سال تجربهٔ حرفه‌ای", "University degree and several years of professional experience"], source: "work" },
        { type: "financial", code: "salary", text: ["حقوق و شرایط مطابق عرف محل و حرفه", "Salary and conditions in line with local and professional norms"], source: "work" },
      ],
      fees: [],
      reviewerNotes: ["Add cantonal permit fees and the national visa fee."],
    },
    {
      slug: "self-employment",
      category: "business_investment",
      officialName: "Self-employment permit for non-EU/EFTA nationals",
      authority: 0,
      sections: {
        overview: [
          "برای راه‌اندازی کسب‌وکار باید طرح کسب‌وکار و سود پایدار برای بازار کار سوئیس نشان داده شود.",
          "To start a business you need a business plan and must show a lasting benefit for the Swiss labour market.",
          "faq",
        ],
      },
      requirements: [{ type: "document", code: "business_plan", text: ["طرح کسب‌وکار و اثبات منفعت برای بازار کار", "Business plan and proof of benefit to the labour market"], source: "faq" }],
      fees: [],
    },
    {
      slug: "study-stay",
      category: "study",
      officialName: "National visa and residence permit for studies",
      authority: 1,
      sections: {
        overview: [
          "اقامت تحصیلی بیش از ۹۰ روز به ویزای ملی و موافقت کانتون نیاز دارد.",
          "A study stay of more than 90 days needs a national visa and approval from the canton.",
          "national",
        ],
        work_rights: [
          "کار دانشجویی پس از ۶ ماه و حداکثر ۱۵ ساعت در هفته مجاز است. پس از فارغ‌التحصیلی ۶ ماه برای یافتن کار فرصت هست.",
          "Students may work up to 15 hours a week after the first 6 months. Graduates have 6 months to find a job.",
          "faq",
        ],
      },
      requirements: [{ type: "eligibility", code: "admission", text: ["پذیرش از مؤسسهٔ آموزشی در سوئیس", "Admission to an institution in Switzerland"], source: "national" }],
      fees: [],
      reviewerNotes: ["Add the financial proof and language conditions from the Embassy's student leaflet, which was not read."],
    },
    {
      slug: "family-reunification",
      category: "family",
      officialName: "Family reunification",
      authority: 0,
      sections: {
        overview: [
          "برای همسر و فرزندان مجرد زیر ۱۸ سال. دارندهٔ مجوز C معمولاً حق قانونی دارد و برای دارندهٔ مجوز B تصمیم با کانتون است.",
          "For the spouse and unmarried children under 18. C permit holders generally have a legal right. For B permit holders the canton decides.",
          "family",
        ],
        eligibility: [
          "مهلت درخواست ۵ سال است و برای فرزند بالای ۱۲ سال یک سال.",
          "The deadline to apply is 5 years, or one year for children over 12.",
          "family",
        ],
        work_rights: ["اعضای خانواده می‌توانند کار کنند.", "Family members may work.", "family"],
      },
      requirements: [
        { type: "other", code: "housing", text: ["زندگی مشترک در خانهٔ مناسب", "Living together in suitable housing"], source: "family" },
        { type: "financial", code: "no_social_aid", text: ["وابسته نبودن به کمک اجتماعی", "Not depending on social assistance"], source: "family" },
        { type: "language", code: "language", text: ["زبان محلی در سطح A1 یا ثبت‌نام در دورهٔ زبان", "Local language at level A1 or enrolment in a language course"], source: "family" },
      ],
      fees: [],
    },
  ],
};
