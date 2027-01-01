import type { CountryDraft } from "./types";

const IND = "Immigration and Naturalisation Service (IND)";
const NWW = "Netherlands Worldwide, Ministry of Foreign Affairs";
const old = "the copy read had no date";

export const NL: CountryDraft = {
  iso: "NL",
  intro: [
    "در هلند بیشتر مسیرهای بلندمدت با اجازهٔ اقامت (از راه IND) و ویزای ورود MVV آغاز می‌شود. در مسیر کار و تحصیل، کارفرما یا دانشگاه باید حامی شناخته‌شده باشد.",
    "In the Netherlands most long stays start with a residence permit from the IND and an MVV entry visa. For work and study the employer or university must be a recognised sponsor.",
    "hsm",
    "mvv",
  ],
  iranians: [
    [
      "سفارت هلند در تهران برای وقت‌های MVV، آزمون ادغام مدنی و تأیید مدارک باز است. مرکز VFS Global تهران از **۶ اکتبر ۲۰۲۶** درخواست شنگن می‌پذیرد و وقت‌ها به‌تدریج اضافه می‌شود.",
      "The Dutch Embassy in Tehran is open for MVV appointments, the civic integration exam and document legalisation. VFS Global in Tehran has taken Schengen applications again since **6 October 2026**, and appointments are added gradually.",
      "faq",
    ],
    [
      "ایرانیان مقیم ایران MVV را فقط در سفارت تهران می‌گیرند و باید نامهٔ موافقت IND را داشته باشند. درخواست باید ظرف سه ماه پس از این نامه باشد. صدور برچسب معمولاً ۲ روز کاری و حداکثر ۱۰ روز طول می‌کشد.",
      "Residents of Iran get the MVV only at the Embassy in Tehran and need the IND's letter of approval. Apply within three months of that letter. The sticker usually takes 2 working days and up to 10.",
      "mvv",
    ],
    [
      "**محدودیت دانش فنی:** برای برخی رشته‌های هسته‌ای و مرتبط با موشک، دانشجو و پژوهشگر باید معافیت وزارت آموزش هلند را بگیرد. مبنای قانونی این قاعده شامل تحریم‌های اتحادیهٔ اروپا علیه ایران است.",
      "**Knowledge embargo:** for certain nuclear and missile-related subjects, students and researchers need an exemption from the Dutch Ministry of Education. The legal basis includes EU sanctions on Iran.",
      "embargo",
    ],
  ],
  authorities: [
    { name: ["ادارهٔ مهاجرت و تابعیت هلند (IND)", "Immigration and Naturalisation Service (IND)"], url: "https://ind.nl/en" },
    { name: ["هلند در جهان (وزارت خارجه)", "Netherlands Worldwide (Ministry of Foreign Affairs)"], url: "https://www.netherlandsworldwide.nl/" },
  ],
  sources: {
    faq: { type: "government_guidance", title: "Iran: frequently asked questions", url: "https://www.netherlandsworldwide.nl/crisis/iran/faq", publisher: NWW, checked: "2026-10-05", recheck: "this is a crisis page that may have changed since" },
    mvv: { type: "government_guidance", title: "Applying for a long-stay visa (MVV) in Iran", url: "https://www.netherlandsworldwide.nl/visa-the-netherlands/mvv-long-stay/apply-iran", publisher: NWW, checked: "2027-01-01", recheck: old },
    schengen: { type: "government_guidance", title: "Applying for a Schengen visa in Iran", url: "https://www.netherlandsworldwide.nl/visa-the-netherlands/schengen-visa/apply-iran", publisher: NWW, checked: "2027-01-01" },
    euvisa: { type: "government_guidance", title: "Applying for a Schengen visa", url: "https://home-affairs.ec.europa.eu/policies/schengen/visa-policy/applying-schengen-visa_en", publisher: "European Commission", checked: "2026-12-30" },
    fees: { type: "government_fee_table", title: "Fees: costs of an application", url: "https://ind.nl/en/fees-costs-of-an-application", publisher: IND, checked: "2026-11-19", recheck: "confirm the fees for 2027" },
    income: { type: "government_guidance", title: "Required amounts: income requirements", url: "https://ind.nl/en/required-amounts-income-requirements", publisher: IND, checked: "2027-01-01" },
    hsm: { type: "government_guidance", title: "Residence permit for highly skilled migrant", url: "https://ind.nl/en/residence-permits/work/highly-skilled-migrant", publisher: IND, checked: "2027-01-01", recheck: old },
    study: { type: "government_guidance", title: "Student residence permit for university or higher professional education", url: "https://ind.nl/en/residence-permits/study/student-residence-permit-for-university-or-higher-professional-education", publisher: IND, checked: "2027-01-01", recheck: old },
    startup: { type: "government_guidance", title: "Residence permit for start-up", url: "https://ind.nl/en/residence-permits/work/start-up", publisher: IND, checked: "2026-12-22" },
    partner: { type: "government_guidance", title: "Residence permit for partner", url: "https://ind.nl/en/residence-permits/family-and-partner/residence-permit-for-partner", publisher: IND, checked: "2027-01-01" },
    embargo: { type: "government_guidance", title: "Request a knowledge embargo exemption for technical and nuclear studies", url: "https://www.government.nl/themes/education/secondary-vocational-education-mbo-and-tertiary-higher-education/tertiary-higher-education/request-a-knowledge-embargo-exemption-for-technical-and-nuclear-studies", publisher: "Government of the Netherlands", checked: "2027-01-01", recheck: old },
  },
  routes: [
    {
      slug: "schengen-visa",
      category: "visitor",
      officialName: "Schengen visa (type C)",
      authority: 1,
      sections: {
        overview: ["برای سفر تا ۹۰ روز در هر ۱۸۰ روز، وقتی هلند مقصد اصلی است.", "For trips of up to 90 days in any 180 days, when the Netherlands is the main destination.", "euvisa"],
        processing: ["ساکنان ایران در مرکز VFS Global تهران اقدام می‌کنند. ظرفیت هنوز محدود است.", "Residents of Iran apply at VFS Global in Tehran. Capacity is still limited.", "schengen", "faq"],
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
      slug: "highly-skilled-migrant",
      category: "work",
      officialName: "Highly skilled migrant residence permit (kennismigrant)",
      authority: 0,
      sections: {
        overview: [
          "برای نیروی متخصص با قرارداد کار در هلند. کارفرمای شناخته‌شده به‌جای متقاضی به IND درخواست می‌دهد و حقوق باید با بازار همخوان باشد.",
          "For skilled workers with a Dutch employment contract. A recognised sponsor employer applies to the IND for you, and the salary must be in line with the market.",
          "hsm",
        ],
        eligibility: [
          "**حداقل حقوق ناخالص ماهانه در ۲۰۲۷** (بدون ۸ درصد پول تعطیلات): ۶٬۱۶۸ یورو از ۳۰ سالگی، ۴٬۵۲۳ یورو زیر ۳۰ سال، و ۳٬۲۴۱ یورو برای معیار کاهش‌یافته (مثلاً پس از سال جست‌وجوی کار). برای کارت آبی اروپا ۶٬۱۶۸ یورو یا ۴٬۹۳۵ یورو با معیار کاهش‌یافته.",
          "**Minimum gross monthly salary in 2027** (without the 8% holiday allowance): €6,168 from age 30, €4,523 under 30, and €3,241 for the reduced criterion (for example after an orientation year). For the EU Blue Card: €6,168, or €4,935 with the reduced criterion.",
          "income",
        ],
      },
      requirements: [
        { type: "eligibility", code: "recognised_sponsor", text: ["کارفرمای شناخته‌شده نزد IND", "Employer recognised as a sponsor by the IND"], source: "hsm" },
        { type: "financial", code: "salary", text: ["حقوق ناخالص ماهانهٔ دست‌کم ۶٬۱۶۸ یورو (زیر ۳۰ سال: ۴٬۵۲۳ یورو)", "Gross monthly salary of at least €6,168 (under 30: €4,523)"], source: "income" },
      ],
      fees: [{ label: ["اجازهٔ اقامت", "Residence permit"], amount: "438", currency: "EUR", source: "fees" }],
    },
    {
      slug: "student-permit",
      category: "study",
      officialName: "Residence permit for study (university or HBO)",
      authority: 0,
      sections: {
        overview: [
          "دانشگاه شناخته‌شده به‌جای دانشجو برای MVV و اجازهٔ اقامت اقدام می‌کند. دانشجو باید هر سال دست‌کم نیمی از واحدها را بگذراند.",
          "The recognised university applies for the MVV and residence permit for you. You must earn at least half the credits each year.",
          "study",
        ],
        work_rights: [
          "با مجوز کار (TWV) تا ۱۶ ساعت در هفته، یا تمام‌وقت در ژوئن، ژوئیه و اوت.",
          "With a work permit (TWV), up to 16 hours a week, or full time in June, July and August.",
          "study",
        ],
      },
      requirements: [
        { type: "eligibility", code: "admission", text: ["پذیرش از مؤسسه‌ای که حامی شناخته‌شده است", "Admission from an institution that is a recognised sponsor"], source: "study" },
        { type: "financial", code: "funds", text: ["۱٬۱۶۷٫۶۴ یورو در ماه برای ۲۰۲۷", "€1,167.64 a month for 2027"], source: "income" },
        { type: "eligibility", code: "embargo", text: ["برای رشته‌های حساس فنی: معافیت از وزارت آموزش", "For sensitive technical subjects: an exemption from the Ministry of Education"], source: "embargo" },
      ],
      fees: [{ label: ["اجازهٔ اقامت تحصیلی", "Study residence permit"], amount: "263", currency: "EUR", source: "fees" }],
    },
    {
      slug: "partner-permit",
      category: "family",
      officialName: "Residence permit for partner",
      authority: 0,
      sections: {
        overview: [
          "برای همسر یا شریک کسی که در هلند زندگی می‌کند. حامی باید درآمد کافی و پایدار داشته باشد.",
          "For the spouse or partner of someone living in the Netherlands. The sponsor must have sufficient, stable income.",
          "partner",
        ],
        work_rights: ["اگر حامی حق کار آزاد داشته باشد، شریک او هم معمولاً همین حق را دارد.", "If the sponsor may work freely, the partner usually may too.", "partner"],
      },
      requirements: [
        { type: "financial", code: "income", text: ["درآمد ناخالص ماهانهٔ حامی: ۲٬۳۸۵ یورو بدون پول تعطیلات (ژانویه تا ژوئن ۲۰۲۷)", "Sponsor's gross monthly income: €2,385 without holiday allowance (January to June 2027)"], source: "income" },
        { type: "language", code: "integration_exam", text: ["آزمون ادغام مدنی در خارج، که در سفارت تهران برگزار می‌شود", "Civic integration exam abroad, held at the Embassy in Tehran"], source: "faq" },
      ],
      fees: [
        { label: ["شریک یا همسر", "Partner or spouse"], amount: "263", currency: "EUR", source: "fees" },
        { label: ["فرزند", "Child"], amount: "88", currency: "EUR", source: "fees", appliesTo: "child" },
      ],
    },
    {
      slug: "start-up-permit",
      category: "business_investment",
      officialName: "Residence permit for start-up",
      authority: 0,
      sections: {
        overview: [
          "اقامت حداکثر یک‌ساله برای راه‌اندازی کسب‌وکار نوآور زیر نظر یک راهنمای معتبر (facilitator). پس از آن می‌توان برای اقامت خوداشتغالی درخواست داد.",
          "A stay of up to one year to start an innovative business with a recognised facilitator. After that you can apply for a self-employment permit.",
          "startup",
        ],
      },
      requirements: [
        { type: "eligibility", code: "facilitator", text: ["قرارداد با راهنمای معتبر در هلند", "Agreement with a recognised facilitator in the Netherlands"], source: "startup" },
        { type: "eligibility", code: "innovative", text: ["محصول یا خدمت نوآورانه و برنامهٔ گام‌به‌گام", "Innovative product or service and a step-by-step plan"], source: "startup" },
        { type: "document", code: "kvk", text: ["ثبت در اتاق بازرگانی هلند (KVK)", "Registration with the Dutch Chamber of Commerce (KVK)"], source: "startup" },
      ],
      fees: [{ label: ["اجازهٔ اقامت", "Residence permit"], amount: "438", currency: "EUR", source: "fees" }],
    },
  ],
};
