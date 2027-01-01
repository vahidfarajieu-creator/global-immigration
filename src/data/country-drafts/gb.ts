import type { CountryDraft } from "./types";

const src = (title: string, url: string, checked = "2027-01-01") => ({ type: "government_guidance" as const, title, url, publisher: "GOV.UK", checked });

export const GB: CountryDraft = {
  iso: "GB",
  intro: [
    "بریتانیا برای بازدید، تحصیل، کار، پیوستن به خانواده و راه‌اندازی کسب‌وکار ویزاهای جداگانه دارد. درخواست‌ها آنلاین ثبت می‌شود.",
    "The United Kingdom has separate visas for visits, study, work, joining family and starting a business. Applications are made online.",
    "visitor",
  ],
  iranians: [
    [
      "وب‌سایت دولت بریتانیا ایران را در فهرست کشورهای دارای مرکز درخواست ویزا (VFS Global) آورده است. باز بودن مرکز و وجود وقت را پیش از ثبت درخواست بررسی کنید.",
      "GOV.UK lists Iran among the countries with a visa application centre (VFS Global). Check that the centre is open and has appointments before you apply.",
      "vac",
    ],
    [
      "**تأییدیهٔ ATAS:** ایران در فهرست کشورهای معاف نیست. دانشجویان و پژوهشگران ایرانی برای برخی رشته‌ها و پژوهش‌های حساس باید پیش از درخواست ویزا تأییدیهٔ ATAS بگیرند. این تأییدیه رایگان است و دست‌کم ۳۰ روز کاری زمان می‌برد.",
      "**ATAS certificate:** Iran is not on the list of exempt countries. Iranian students and researchers in certain sensitive subjects need an ATAS certificate before applying for a visa. It is free and takes at least 30 working days.",
      "atas",
    ],
    [
      "توقف ویزای دانشجویی که از ۲۶ مارس ۲۰۲۶ اجرا می‌شود شامل افغانستان، کامرون، میانمار و سودان است. در راهنمای رسمی، ایران جزو این کشورها نیست.",
      "The student visa “brake” in force since 26 March 2026 covers Afghanistan, Cameroon, Myanmar and Sudan. Iran is not among the countries named in the official guidance.",
      "studentguide",
    ],
    [
      "ایران در فهرست کشورهایی که آزمایش سل برای ویزای بلندمدت لازم دارند نیست.",
      "Iran is not on the list of countries where a tuberculosis test is required.",
      "tb",
    ],
  ],
  authorities: [{ name: ["ادارهٔ ویزا و مهاجرت بریتانیا (UKVI)", "UK Visas and Immigration (UKVI)"], url: "https://www.gov.uk/government/organisations/uk-visas-and-immigration" }],
  sources: {
    vac: src("Find a visa application centre", "https://www.gov.uk/find-a-visa-application-centre", "2026-12-31"),
    atas: src("Academic Technology Approval Scheme (ATAS)", "https://www.gov.uk/guidance/academic-technology-approval-scheme"),
    studentguide: { type: "government_guidance", title: "Student and Child Student: caseworker guidance, 31 December 2026", url: "https://assets.publishing.service.gov.uk/media/6ad09e010f7b53973e0266f3/Student_and_Child_Student.pdf", publisher: "UK Home Office", checked: "2027-01-01", recheck: "only the first 52 pages were read; search the full PDF for Iran" },
    tb: src("Countries where you need a TB test to enter the UK", "https://www.gov.uk/tb-test-visa/countries-where-you-need-a-tb-test-to-enter-the-uk", "2026-12-31"),
    visitor: src("Standard Visitor", "https://www.gov.uk/standard-visitor"),
    visitorapply: src("Apply for a Standard Visitor visa", "https://www.gov.uk/standard-visitor/apply-standard-visitor-visa"),
    student: src("Student visa", "https://www.gov.uk/student-visa"),
    studentmoney: src("Student visa: Money you need", "https://www.gov.uk/student-visa/money"),
    studentenglish: src("Student visa: Knowledge of English", "https://www.gov.uk/student-visa/knowledge-of-english", "2026-12-31"),
    studentfamily: src("Student visa: Your partner and children", "https://www.gov.uk/student-visa/family-members"),
    sw: src("Skilled Worker visa", "https://www.gov.uk/skilled-worker-visa"),
    swjob: src("Skilled Worker visa: Your job", "https://www.gov.uk/skilled-worker-visa/your-job"),
    swcost: src("Skilled Worker visa: How much it costs", "https://www.gov.uk/skilled-worker-visa/how-much-it-costs"),
    swenglish: src("Skilled Worker visa: Knowledge of English", "https://www.gov.uk/skilled-worker-visa/knowledge-of-english"),
    family: src("Family visas", "https://www.gov.uk/uk-family-visa"),
    partner: src("Family visas: Apply as a partner or spouse", "https://www.gov.uk/uk-family-visa/partner-spouse"),
    income: src("Family visas: Proof of income (partner)", "https://www.gov.uk/uk-family-visa/proof-income-partner", "2026-12-31"),
    times: src("Visa processing times: applications outside the UK", "https://www.gov.uk/guidance/visa-processing-times-applications-outside-the-uk"),
    founder: src("Innovator Founder visa", "https://www.gov.uk/innovator-founder-visa", "2026-12-31"),
  },
  routes: [
    {
      slug: "standard-visitor",
      category: "visitor",
      officialName: "Standard Visitor visa",
      authority: 0,
      sections: {
        overview: [
          "برای گردشگری، دیدار خانواده و دوستان و برخی فعالیت‌های کاری کوتاه مانند جلسه، معمولاً تا ۶ ماه. کار برای شرکت بریتانیایی و زندگی بلندمدت از راه سفرهای پیاپی مجاز نیست.",
          "For tourism, visiting family and friends and some short business activities such as meetings, usually for up to 6 months. Working for a UK company or living in the UK through repeated visits is not allowed.",
          "visitor",
        ],
        processing: [
          "زودترین زمان درخواست ۳ ماه پیش از سفر است. تصمیم معمولاً ظرف ۳ هفته پس از ارائهٔ مدارک و انگشت‌نگاری اعلام می‌شود.",
          "You can apply up to 3 months before you travel. A decision usually comes within 3 weeks of giving documents and biometrics.",
          "visitorapply",
        ],
      },
      requirements: [
        { type: "document", code: "passport", text: ["گذرنامهٔ معتبر برای کل مدت اقامت", "Passport valid for the whole stay"], source: "visitor" },
        { type: "financial", code: "funds", text: ["توان پرداخت هزینهٔ اقامت و بازگشت، یا حامی مالی", "Enough money for the stay and the return journey, or someone who pays"], source: "visitor" },
        { type: "eligibility", code: "leave", text: ["اثبات اینکه در پایان سفر بریتانیا را ترک می‌کنید", "Proof that you will leave at the end of the visit"], source: "visitor" },
        { type: "document", code: "translations", text: ["ترجمهٔ رسمی مدارکی که به انگلیسی یا ولزی نیستند", "Certified translation of documents not in English or Welsh"], source: "visitorapply" },
      ],
      fees: [
        { label: ["ویزای بازدید تا ۶ ماه", "Visitor visa, up to 6 months"], amount: "135", currency: "GBP", source: "visitorapply" },
        { label: ["ویزای بلندمدت ۲ ساله", "Long-term visitor visa, 2 years"], amount: "506", currency: "GBP", source: "visitorapply" },
      ],
    },
    {
      slug: "student-visa",
      category: "study",
      officialName: "Student visa",
      authority: 0,
      sections: {
        overview: [
          "برای افراد ۱۶ سال به بالا که از یک مؤسسهٔ دارای مجوز پذیرش گرفته‌اند. اقامت برای مقطع دانشگاهی معمولاً تا ۵ سال و برای مقاطع پایین‌تر تا ۲ سال است.",
          "For people aged 16 or over with an offer from a licensed student sponsor. The stay is usually up to 5 years for degree-level courses and up to 2 years below degree level.",
          "student",
        ],
        eligibility: [
          "**هزینهٔ زندگی:** ۱٬۵۷۰ پوند در ماه برای لندن و ۱٬۲۰۳ پوند در ماه برای خارج از لندن، حداکثر برای ۹ ماه. پول باید ۲۸ روز پیاپی در حساب بوده باشد. ایران جزو ملیت‌های معاف از ارائهٔ این مدرک نیست.",
          "**Living costs:** £1,570 a month in London or £1,203 a month elsewhere, for up to 9 months. The money must have been held for 28 days in a row. Iranians are not among the nationalities exempt from showing this.",
          "studentmoney",
        ],
        processing: [
          "از خارج بریتانیا تا ۶ ماه پیش از شروع دوره می‌توان درخواست داد. تصمیم معمولاً حدود ۳ هفته زمان می‌برد. اگر رشته به ATAS نیاز دارد، دست‌کم ۳۰ روز کاری هم برای آن در نظر بگیرید.",
          "From outside the UK you can apply up to 6 months before the course starts. A decision usually takes about 3 weeks. If your subject needs ATAS, allow at least 30 more working days.",
          "student",
          "atas",
        ],
        family: [
          "فقط دانشجویان دورهٔ دکتری یا پژوهشی و دانشجویان دارای بورس دولتی با دورهٔ بیش از ۶ ماه می‌توانند همسر و فرزند زیر ۱۸ سال بیاورند. برای هر همراه ۸۴۵ پوند در ماه (لندن) یا ۶۸۰ پوند (خارج از لندن) تا ۹ ماه لازم است.",
          "Only students on a PhD or research-based higher degree, or on a government-sponsored course longer than 6 months, can bring a partner and children under 18. Each dependant needs £845 a month in London or £680 elsewhere, for up to 9 months.",
          "studentfamily",
        ],
        work_rights: [
          "امکان کار به نوع دوره و زمان ترم بستگی دارد. خوداشتغالی مجاز نیست.",
          "Whether you can work depends on the course and on term time. Self-employment is not allowed.",
          "student",
        ],
      },
      requirements: [
        { type: "document", code: "cas", text: ["پذیرش از مؤسسهٔ دارای مجوز اسپانسری دانشجو", "Offer of a place from a licensed student sponsor"], source: "student" },
        { type: "language", code: "english", text: ["انگلیسی سطح B2 برای مقطع دانشگاهی و B1 برای پایین‌تر", "English at level B2 for degree level, B1 below degree level"], source: "studentenglish" },
        { type: "financial", code: "funds", text: ["شهریه به‌علاوهٔ ۱٬۵۷۰ پوند در ماه (لندن) یا ۱٬۲۰۳ پوند (خارج از لندن)، تا ۹ ماه", "Course fee plus £1,570 a month (London) or £1,203 (elsewhere), for up to 9 months"], source: "studentmoney" },
        { type: "other", code: "atas", text: ["تأییدیهٔ ATAS برای رشته‌ها و پژوهش‌های مشمول", "ATAS certificate for subjects and research that require it"], source: "atas" },
      ],
      fees: [{ label: ["درخواست ویزای دانشجویی از خارج بریتانیا (هزینهٔ بیمهٔ درمانی جداست)", "Student visa from outside the UK (healthcare surcharge is extra)"], amount: "558", currency: "GBP", source: "student" }],
    },
    {
      slug: "skilled-worker-visa",
      category: "work",
      officialName: "Skilled Worker visa",
      authority: 0,
      sections: {
        overview: [
          "برای کسانی که از کارفرمای دارای مجوز وزارت کشور پیشنهاد کار قطعی و گواهی اسپانسری دارند. ویزا تا ۵ سال صادر می‌شود و قابل تمدید است.",
          "For people with a confirmed job offer and a certificate of sponsorship from an employer approved by the Home Office. It lasts up to 5 years and can be extended.",
          "sw",
        ],
        eligibility: [
          "حقوق باید دست‌کم ۴۱٬۷۰۰ پوند در سال یا «نرخ رایج» همان شغل باشد، هرکدام بیشتر است. در برخی شرایط حداقل ۳۳٬۴۰۰ پوند پذیرفته می‌شود. شغل باید در فهرست مشاغل «مهارت بالاتر» باشد یا جزو مشاغل مهارت متوسطِ فهرست‌های ویژه.",
          "Salary must be at least £41,700 a year or the going rate for the job, whichever is higher. In some cases at least £33,400 is accepted. The occupation must be listed as “higher skilled”, or as medium skilled and on one of the special lists.",
          "swjob",
        ],
        processing: [
          "تا ۳ ماه پیش از شروع کار می‌توان درخواست داد. تصمیم از خارج بریتانیا معمولاً حدود ۳ هفته طول می‌کشد.",
          "You can apply up to 3 months before the job starts. A decision from outside the UK usually takes about 3 weeks.",
          "sw",
        ],
        family: ["همسر یا شریک و فرزندان در صورت داشتن شرایط می‌توانند به‌عنوان همراه درخواست دهند.", "A partner and children can apply as dependants if they meet the requirements.", "sw"],
        permanent_residence: ["پس از ۵ سال ممکن است بتوان برای اقامت دائم (ILR) درخواست داد.", "After 5 years you may be able to apply for settlement (indefinite leave to remain).", "sw"],
      },
      requirements: [
        { type: "eligibility", code: "sponsorship", text: ["گواهی اسپانسری از کارفرمای دارای مجوز", "Certificate of sponsorship from a licensed employer"], source: "sw" },
        { type: "financial", code: "salary", text: ["حقوق سالانهٔ دست‌کم ۴۱٬۷۰۰ پوند یا نرخ رایج شغل، هرکدام بیشتر است", "Salary of at least £41,700 a year or the going rate, whichever is higher"], source: "swjob" },
        { type: "language", code: "english_b2", text: ["انگلیسی سطح B2", "English at level B2"], source: "swenglish" },
        { type: "financial", code: "savings", text: ["پس‌انداز ۱٬۲۷۰ پوند به مدت ۲۸ روز پیاپی، مگر اینکه کارفرما هزینهٔ ماه اول را تضمین کند", "Savings of £1,270 held for 28 days in a row, unless the employer covers the first month"], source: "swcost" },
      ],
      fees: [
        { label: ["درخواست از خارج بریتانیا، تا ۳ سال", "Application from outside the UK, up to 3 years"], amount: "819", currency: "GBP", source: "swcost" },
        { label: ["درخواست از خارج بریتانیا، بیش از ۳ سال", "Application from outside the UK, more than 3 years"], amount: "1618", currency: "GBP", source: "swcost" },
        { label: ["هزینهٔ بیمهٔ درمانی، هر سال", "Healthcare surcharge, per year"], amount: "1035", currency: "GBP", source: "swcost" },
      ],
    },
    {
      slug: "partner-or-spouse-visa",
      category: "family",
      officialName: "Family visa: partner or spouse",
      authority: 0,
      sections: {
        overview: [
          "برای همسر یا شریک زندگی شهروند بریتانیا یا ایرلند، یا فرد دارای اقامت دائم و برخی وضعیت‌های دیگر. هر دو نفر باید دست‌کم ۱۸ سال داشته باشند و قصد زندگی دائم با هم در بریتانیا را داشته باشند.",
          "For the spouse or partner of a British or Irish citizen, a settled person or someone with certain other statuses. Both must be 18 or over and intend to live together permanently in the UK.",
          "partner",
        ],
        processing: ["برای درخواست از خارج بریتانیا، زمان اعلام‌شده ۱۲ هفته است.", "The published time for applications from outside the UK is 12 weeks.", "times"],
        renewal: ["اقامت اولیه ۲ سال و ۹ ماه است و هر بار ۲ سال و ۶ ماه تمدید می‌شود.", "The first stay is 2 years and 9 months. Each extension is for 2 years and 6 months.", "partner"],
        permanent_residence: ["زودترین زمان درخواست اقامت دائم، پس از ۵ سال پیوسته با ویزای خانوادگی به‌عنوان شریک است.", "The earliest you can apply for settlement is after 5 continuous years on a family visa as a partner.", "partner"],
      },
      requirements: [
        { type: "financial", code: "income", text: ["درآمد مشترک دست‌کم ۲۹٬۰۰۰ پوند در سال؛ گاهی می‌توان از پس‌انداز استفاده کرد", "Combined income of at least £29,000 a year; savings can sometimes be used"], source: "income" },
        { type: "eligibility", code: "relationship", text: ["ازدواج یا مشارکت مدنی معتبر، یا دست‌کم ۲ سال زندگی مشترک", "Recognised marriage or civil partnership, or at least 2 years of living together"], source: "partner" },
        { type: "language", code: "english", text: ["دانش کافی زبان انگلیسی", "Good knowledge of English"], source: "partner" },
      ],
      fees: [
        { label: ["پیوستن به همسر، والد یا فرزند، از خارج بریتانیا", "Joining a partner, parent or child, from outside the UK"], amount: "2064", currency: "GBP", source: "family" },
        { label: ["هزینهٔ بیمهٔ درمانی بزرگسال برای ۲ سال و ۹ ماه", "Healthcare surcharge for an adult, 2 years and 9 months"], amount: "3105", currency: "GBP", source: "family" },
      ],
    },
    {
      slug: "innovator-founder-visa",
      category: "business_investment",
      officialName: "Innovator Founder visa",
      authority: 0,
      sections: {
        overview: [
          "برای راه‌اندازی کسب‌وکاری نو، نوآورانه، قابل‌اجرا و قابل‌رشد در بریتانیا. یک نهاد تأییدکنندهٔ رسمی باید طرح را تأیید کند.",
          "For setting up a business in the UK that is new, innovative, viable and scalable. An approved endorsing body must endorse the idea.",
          "founder",
        ],
        processing: ["تصمیم از خارج بریتانیا حدود ۳ هفته زمان می‌برد.", "A decision from outside the UK takes about 3 weeks.", "founder"],
        renewal: ["ویزا ۳ ساله است و می‌توان آن را برای دوره‌های ۳ ساله تمدید کرد. جلسه با نهاد تأییدکننده در ماه ۱۲ و ۲۴ الزامی است.", "The visa lasts 3 years and can be extended for 3 years at a time. You must meet the endorsing body after 12 and 24 months.", "founder"],
        permanent_residence: ["پس از ۳ سال ممکن است بتوان برای اقامت دائم درخواست داد.", "You may be able to apply for settlement after 3 years.", "founder"],
      },
      requirements: [
        { type: "eligibility", code: "endorsement", text: ["تأییدیهٔ نهاد تأییدکنندهٔ رسمی", "Endorsement from an approved endorsing body"], source: "founder" },
        { type: "language", code: "english", text: ["توانایی خواندن، نوشتن، صحبت و درک انگلیسی", "Ability to read, write, speak and understand English"], source: "founder" },
      ],
      fees: [
        { label: ["درخواست از خارج بریتانیا، هر نفر", "Application from outside the UK, per person"], amount: "1357", currency: "GBP", source: "founder" },
        { label: ["تأییدیهٔ طرح (به نهاد تأییدکننده)", "Endorsement (paid to the endorsing body)"], amount: "1000", currency: "GBP", source: "founder" },
      ],
    },
  ],
  openQuestions: ["Whether the VFS centre in Iran is taking UK applications today: the VFS page could not be read by the research tool."],
};
