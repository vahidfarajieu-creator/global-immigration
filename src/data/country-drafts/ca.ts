import type { CountryDraft } from "./types";

const IRCC = "Immigration, Refugees and Citizenship Canada";
const src = (title: string, url: string, checked = "2027-01-01") => ({ type: "government_guidance" as const, title, url, publisher: IRCC, checked });

export const CA: CountryDraft = {
  iso: "CA",
  intro: [
    "کانادا مسیرهای جداگانه‌ای برای بازدید، تحصیل، کار، اقامت دائم نیروی متخصص و حمایت خانوادگی دارد. ایرانیان برای ورود به ویزا نیاز دارند.",
    "Canada has separate routes for visits, study, work, skilled permanent residence and family sponsorship. Iranian citizens need a visa to enter.",
    "secu",
  ],
  iranians: [
    [
      "**تدابیر ویژهٔ ایرانیان داخل کانادا:** کسانی که اجازهٔ کار معتبرِ صادرشده تا ۲۸ فوریهٔ ۲۰۲۵ دارند می‌توانند برای تمدید آن درخواست دهند. این تدبیر تا ۳۱ مارس ۲۰۲۷ اعتبار دارد و هزینه‌های عادی گرفته می‌شود. تمدید اقامت بازدید و اجازهٔ تحصیل از روند عادی انجام می‌شود.",
      "**Special measures for Iranians already in Canada:** holders of a valid work permit issued on or before 28 February 2025 can apply to extend it. The measure ends on 31 March 2027 and standard fees apply. Visitor and study permit extensions use the regular process.",
      "measures",
    ],
    [
      "**ممنوعیت ورود مقام‌ها:** کانادا سپاه پاسداران را از ۱۹ ژوئن ۲۰۲۴ نهاد تروریستی شناخته است. مقام‌های ارشد حکومت، از جمله اعضای ارشد سپاه، از نظر قانون مهاجرت کانادا غیرقابل‌پذیرش هستند. بررسی امنیتی پرونده‌های پیچیده ممکن است زمان رسیدگی را طولانی کند.",
      "**Inadmissibility:** Canada listed the IRGC as a terrorist entity on 19 June 2024. Senior officials of the Iranian regime, including senior IRGC members, are inadmissible. Security screening of complex cases can lengthen processing.",
      "secu",
    ],
    [
      "پرونده‌های ساکنان ایران زیر نظر دفتر ویزای کانادا در آنکارا است.",
      "Applications from Iran are handled by the Canadian visa office in Ankara, Türkiye.",
      "offices",
    ],
    [
      "برای انگشت‌نگاری، کسی که در کشورش مرکز درخواست ویزا (VAC) نیست می‌تواند به هر مرکز دیگری برود. پیش از سفر، خدمات همان مرکز را در وب‌سایتش بررسی کنید.",
      "For biometrics, people with no visa application centre (VAC) in their country can use any other VAC. Check that centre's website before travelling.",
      "biometrics",
    ],
  ],
  authorities: [{ name: ["وزارت مهاجرت، پناهندگان و شهروندی کانادا (IRCC)", "Immigration, Refugees and Citizenship Canada (IRCC)"], url: "https://www.canada.ca/en/immigration-refugees-citizenship.html" }],
  sources: {
    measures: src("Canada extends certain temporary special measures for Iranian nationals", "https://www.canada.ca/en/immigration-refugees-citizenship/news/notices/canada-extends-certain-temporary-special-measures-iranian-nationals.html", "2026-12-20"),
    secu: src("SECU committee briefing, 30 April 2026: Iran", "https://www.canada.ca/en/immigration-refugees-citizenship/corporate/transparency/committees/secu-apr-30-2026/iran.html", "2026-12-30"),
    offices: src("Visa offices outside Canada", "https://www.canada.ca/en/immigration-refugees-citizenship/corporate/contact-ircc/offices/international-visa-offices.html", "2026-12-29"),
    biometrics: src("Where to give your fingerprints and photo", "https://www.canada.ca/en/immigration-refugees-citizenship/services/biometrics/where-to-give.html"),
    fees: { type: "government_fee_table", title: "Citizenship and immigration application fees", url: "https://ircc.canada.ca/english/information/fees/fees.asp", publisher: IRCC, checked: "2026-12-26" },
    visitor: src("Visitor visa: How to apply", "https://www.canada.ca/en/immigration-refugees-citizenship/services/visit-canada/apply-visitor-visa.html"),
    studydocs: src("Study permit: Get the right documents", "https://www.canada.ca/en/immigration-refugees-citizenship/services/study-canada/study-permit/get-documents.html"),
    studyfunds: src("Study permit: Proof of financial support", "https://www.canada.ca/en/immigration-refugees-citizenship/services/study-canada/study-permit/get-documents/financial-support.html"),
    pgwp: src("Post-graduation work permit: Who can apply", "https://www.canada.ca/en/immigration-refugees-citizenship/services/study-canada/work/after-graduation/eligibility.html"),
    fsw: src("Express Entry: Federal Skilled Worker Program", "https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/who-can-apply/federal-skilled-workers.html"),
    eefunds: src("Express Entry: Proof of funds", "https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/documents/proof-funds.html", "2026-12-31"),
    spouse: src("Sponsor your spouse, partner or child: Who you can sponsor", "https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/family-sponsorship/spouse-partner-children/who-you-can-sponsor.html", "2026-12-31"),
    sponsor: src("Sponsor your spouse, partner or child: Check if you're eligible", "https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/family-sponsorship/spouse-partner-children/eligibility.html"),
    startup: src("Start-up visa program", "https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/start-visa.html"),
  },
  routes: [
    {
      slug: "visitor-visa",
      category: "visitor",
      officialName: "Visitor visa (temporary resident visa)",
      authority: 0,
      sections: {
        overview: [
          "ویزای بازدید برای گردشگری، دیدار خانواده یا سفر کاری است. ویزا می‌تواند تا ۱۰ سال اعتبار داشته باشد، اما نه بیشتر از اعتبار گذرنامه یا انگشت‌نگاری.",
          "A visitor visa is for tourism, family visits or business trips. It can be valid for up to 10 years, but not beyond the expiry of the passport or biometrics.",
          "visitor",
        ],
        processing: [
          "درخواست به‌صورت آنلاین در درگاه IRCC ثبت می‌شود. پس از ثبت، منتظر نامهٔ انگشت‌نگاری بمانید و سپس وقت بگیرید.",
          "Apply online through an IRCC portal. After you apply, wait for the biometrics instruction letter and then book an appointment.",
          "visitor",
        ],
      },
      requirements: [
        { type: "document", code: "passport", text: ["گذرنامه با اعتبار دست‌کم ۶ ماه پس از تاریخ سفر", "Passport valid at least 6 months beyond the planned travel date"], source: "visitor" },
        { type: "financial", code: "bank_statements", text: ["برای گردشگری: گردش حساب ۶ ماه اخیر", "For tourism: bank statements for the last 6 months"], source: "visitor" },
        { type: "document", code: "employer_letter", text: ["نامهٔ کارفرما که حداکثر ۳ ماه پیش از درخواست صادر شده باشد، برنامهٔ سفر و سابقهٔ سفر", "Employer letter dated within 3 months of applying, itinerary and travel history"], source: "visitor" },
        { type: "document", code: "invitation", text: ["دعوت‌نامه و مدرک نسبت با دعوت‌کننده، اگر به دیدار کسی می‌روید", "Invitation letter and proof of relationship, if you are visiting someone"], source: "visitor", optional: true },
      ],
      fees: [
        { label: ["ویزای بازدید، هر نفر", "Visitor visa, per person"], amount: "100", currency: "CAD", source: "fees" },
        { label: ["انگشت‌نگاری، هر نفر", "Biometrics, per person"], amount: "85", currency: "CAD", source: "fees" },
      ],
    },
    {
      slug: "study-permit",
      category: "study",
      officialName: "Study permit",
      authority: 0,
      sections: {
        overview: [
          "اجازهٔ تحصیل برای کسانی است که از یک مؤسسهٔ آموزشی کانادا پذیرش گرفته‌اند. در بیشتر موارد، علاوه بر نامهٔ پذیرش، نامهٔ تأیید استان (PAL/TAL) هم لازم است. برای کبک گواهی CAQ جای آن را می‌گیرد.",
          "A study permit is for people accepted by a Canadian school. Most applicants also need a provincial or territorial attestation letter (PAL/TAL). In Quebec, a CAQ is used instead.",
          "studydocs",
        ],
        eligibility: [
          "**توان مالی (خارج از کبک، بدون شهریه و سفر، برای درخواست‌های از ۱ سپتامبر ۲۰۲۶):** یک نفر ۲۳٬۴۴۸ دلار کانادا، دو نفر ۲۹٬۱۹۲، سه نفر ۳۵٬۸۸۸ و چهار نفر ۴۳٬۵۷۲ در سال.",
          "**Funds (outside Quebec, excluding tuition and travel, for applications from 1 September 2026):** CAD 23,448 for one person, 29,192 for two, 35,888 for three and 43,572 for four, per year.",
          "studyfunds",
        ],
        work_rights: [
          "**پس از فارغ‌التحصیلی (PGWP):** دوره باید دست‌کم ۸ ماه بوده باشد. دارندگان کارشناسی، کارشناسی ارشد و دکتری به سطح زبان CLB/NCLC ۷ نیاز دارند و محدودیت رشته ندارند. برای کالج‌ها سطح ۵ و رشتهٔ واجد شرایط لازم است.",
          "**After graduation (PGWP):** the programme must have lasted at least 8 months. Bachelor's, master's and doctoral graduates need CLB/NCLC 7 and have no field-of-study limit. College graduates need level 5 and an eligible field.",
          "pgwp",
        ],
      },
      requirements: [
        { type: "document", code: "loa", text: ["نامهٔ پذیرش (LOA) که مؤسسه آن را تأیید کند", "Letter of acceptance (LOA), validated by the school"], source: "studydocs" },
        { type: "document", code: "pal", text: ["نامهٔ تأیید استان یا قلمرو (PAL/TAL) در بیشتر موارد", "Provincial or territorial attestation letter (PAL/TAL) in most cases"], source: "studydocs" },
        { type: "financial", code: "funds", text: ["اثبات توان مالی: ۲۳٬۴۴۸ دلار کانادا در سال برای یک نفر، علاوه بر شهریه و هزینهٔ سفر", "Proof of funds: CAD 23,448 a year for one person, plus tuition and travel"], source: "studyfunds" },
        { type: "document", code: "explanation", text: ["توضیح‌نامه دربارهٔ دلیل تحصیل در کانادا (توصیه‌شده)", "Letter explaining why you want to study in Canada (recommended)"], source: "studydocs", optional: true },
        { type: "health", code: "medical", text: ["معاینهٔ پزشکی در برخی موارد، مثلاً اقامت بیش از ۶ ماه", "Medical exam in some cases, for example stays over 6 months"], source: "studydocs", optional: true },
      ],
      fees: [
        { label: ["اجازهٔ تحصیل، هر نفر", "Study permit, per person"], amount: "150", currency: "CAD", source: "fees" },
        { label: ["انگشت‌نگاری، هر نفر", "Biometrics, per person"], amount: "85", currency: "CAD", source: "fees" },
      ],
    },
    {
      slug: "express-entry-federal-skilled-worker",
      category: "permanent_residence",
      officialName: "Express Entry: Federal Skilled Worker Program",
      authority: 0,
      sections: {
        overview: [
          "مسیر اقامت دائم برای نیروی متخصص که قصد زندگی خارج از کبک دارد. متقاضی باید حداقل شرایط را داشته باشد و دست‌کم ۶۷ از ۱۰۰ امتیاز عوامل انتخاب (زبان، تحصیلات، تجربه، سن، پیشنهاد کار و سازگاری) را بگیرد.",
          "A permanent residence route for skilled workers who plan to live outside Quebec. You must meet the minimum requirements and score at least 67 out of 100 on language, education, experience, age, arranged employment and adaptability.",
          "fsw",
        ],
        eligibility: [
          "**وجوه اسکان (به‌روزشده در ۷ ژوئیهٔ ۲۰۲۵):** یک نفر ۱۵٬۲۶۳ دلار کانادا، دو نفر ۱۹٬۰۰۱، سه نفر ۲۳٬۳۶۰ و چهار نفر ۲۸٬۳۶۲. دارندهٔ اجازهٔ کار و پیشنهاد کار معتبر در کانادا از این شرط معاف است.",
          "**Settlement funds (updated 7 July 2025):** CAD 15,263 for one person, 19,001 for two, 23,360 for three and 28,362 for four. People authorised to work in Canada with a valid job offer do not need them.",
          "eefunds",
          "fsw",
        ],
      },
      requirements: [
        { type: "eligibility", code: "experience", text: ["دست‌کم یک سال کار تخصصی پیوسته و با حقوق (TEER ۰ تا ۳) در ۱۰ سال گذشته", "At least one year of continuous paid skilled work (TEER 0 to 3) in the last 10 years"], source: "fsw" },
        { type: "language", code: "language_test", text: ["آزمون زبان انگلیسی یا فرانسوی مورد تأیید با حداقل نمره در هر چهار مهارت", "Approved English or French test with the minimum score in all four skills"], source: "fsw" },
        { type: "document", code: "eca", text: ["ارزیابی مدرک تحصیلی (ECA) برای مدارک خارج از کانادا", "Educational Credential Assessment for education outside Canada"], source: "fsw" },
        { type: "eligibility", code: "points_67", text: ["دست‌کم ۶۷ از ۱۰۰ امتیاز", "At least 67 of 100 points"], source: "fsw" },
        { type: "financial", code: "settlement_funds", text: ["وجوه اسکان: ۱۵٬۲۶۳ دلار کانادا برای یک نفر", "Settlement funds: CAD 15,263 for one person"], source: "eefunds" },
      ],
      fees: [
        { label: ["رسیدگی و حق اقامت دائم، متقاضی اصلی", "Processing and right of permanent residence fee, main applicant"], amount: "1590", currency: "CAD", source: "fees" },
        { label: ["رسیدگی و حق اقامت دائم، همسر یا شریک", "Processing and right of permanent residence fee, spouse or partner"], amount: "1590", currency: "CAD", source: "fees", appliesTo: "partner" },
        { label: ["هر فرزند وابسته", "Each dependent child"], amount: "270", currency: "CAD", source: "fees", appliesTo: "child" },
      ],
    },
    {
      slug: "spouse-partner-child-sponsorship",
      category: "family",
      officialName: "Family sponsorship: spouse, partner or dependent child",
      authority: 0,
      sections: {
        overview: [
          "شهروند یا مقیم دائم کانادا می‌تواند همسر، شریک زندگی یا فرزند وابستهٔ خود را برای اقامت دائم حمایت کند. فرزند باید زیر ۲۲ سال و مجرد باشد، مگر اینکه به دلیل وضعیت جسمی یا روانی وابسته باشد.",
          "A Canadian citizen or permanent resident can sponsor a spouse, partner or dependent child for permanent residence. A child must be under 22 and without a spouse or partner, unless dependent because of a physical or mental condition.",
          "spouse",
        ],
        eligibility: [
          "حامی باید دست‌کم ۱۸ سال داشته باشد و در کانادا زندگی کند. مقیم دائمی که خارج از کانادا زندگی می‌کند نمی‌تواند حامی باشد. کسی که خودش با حمایت همسر مقیم شده، تا ۵ سال نمی‌تواند همسر جدید را حمایت کند.",
          "The sponsor must be at least 18 and live in Canada. Permanent residents living abroad cannot sponsor. Someone who was sponsored as a spouse cannot sponsor a new spouse for 5 years.",
          "sponsor",
        ],
      },
      requirements: [
        { type: "eligibility", code: "sponsor_status", text: ["حامی شهروند یا مقیم دائم کانادا و دست‌کم ۱۸ ساله باشد", "Sponsor is a Canadian citizen or permanent resident, aged 18 or over"], source: "sponsor" },
        { type: "eligibility", code: "genuine", text: ["رابطه واقعی باشد؛ شریک زندگی دست‌کم ۱۲ ماه پیوسته با حامی زندگی کرده باشد", "Genuine relationship; a common-law partner must have lived with the sponsor for 12 consecutive months"], source: "spouse" },
        { type: "document", code: "undertaking", text: ["امضای تعهدنامه و توافق‌نامهٔ حمایت", "Signed undertaking and sponsorship agreement"], source: "sponsor" },
      ],
      fees: [
        { label: ["حمایت همسر یا شریک، همراه با حق اقامت دائم", "Sponsor a spouse or partner, including the right of permanent residence fee"], amount: "1260", currency: "CAD", source: "fees" },
        { label: ["هر فرزند وابسته", "Each dependent child"], amount: "180", currency: "CAD", source: "fees", appliesTo: "child" },
      ],
    },
    {
      slug: "start-up-visa",
      category: "business_investment",
      officialName: "Start-up Visa Program",
      authority: 0,
      sections: {
        overview: [
          "**این برنامه برای درخواست‌های جدید بسته است.** طبق وب‌سایت رسمی، برنامه متوقف شده و آخرین مهلت برای دارندگان گواهی تعهد سال ۲۰۲۵، ۳۰ ژوئن ۲۰۲۶ بوده است. صفحهٔ رسمی برنامهٔ جایگزینی معرفی نکرده است.",
          "**This programme is closed to new applications.** The official page says it is paused. The last deadline, for holders of a 2025 commitment certificate, was 30 June 2026. The page names no replacement.",
          "startup",
        ],
      },
      requirements: [],
      fees: [],
    },
  ],
  openQuestions: ["Current processing times come from IRCC's interactive tool and were not recorded.", "Employer work permits (LMIA) are not covered: the official page that was opened lists no conditions."],
};
