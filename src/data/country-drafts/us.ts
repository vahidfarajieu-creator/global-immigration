import type { Cited, CountryDraft } from "./types";

const suspended = (fa: string, en: string, ...src: string[]): Cited => [
  `**صدور این ویزا برای اتباع ایران متوقف است.** از ۱ ژانویهٔ ۲۰۲۶ وزارت خارجهٔ آمریکا بر اساس اعلامیهٔ ریاست‌جمهوری ۱۰۹۹۸ صدور همهٔ ویزاهای مهاجرتی و غیرمهاجرتی برای اتباع ایران را متوقف کرده است و استثناها محدودند. می‌توان درخواست داد و وقت مصاحبه گرفت، اما ممکن است ویزا صادر نشود.\n\n${fa}`,
  `**This visa is currently not being issued to Iranian nationals.** Since 1 January 2026 the U.S. Department of State has suspended all immigrant and nonimmigrant visas for nationals of Iran under Presidential Proclamation 10998, with limited exceptions. You may still apply and attend an interview, but the visa may not be issued.\n\n${en}`,
  "pp10998",
  ...src,
];

export const US: CountryDraft = {
  iso: "US",
  intro: [
    "ایالات متحده برای کار، تحصیل، خانواده، سرمایه‌گذاری و بازدید ویزاهای جداگانه دارد. در حال حاضر مهم‌ترین نکته برای ایرانیان توقف صدور ویزاست.",
    "The United States has separate visas for work, study, family, investment and visits. For Iranian citizens the most important fact today is the suspension of visa issuance.",
    "pp10998",
  ],
  iranians: [
    [
      "از ۱ ژانویهٔ ۲۰۲۶ صدور **همهٔ** ویزاهای مهاجرتی و غیرمهاجرتی برای اتباع ایران متوقف است (اعلامیهٔ ۱۰۹۹۸).",
      "Since 1 January 2026 **all** immigrant and nonimmigrant visas are suspended for nationals of Iran (Proclamation 10998).",
      "pp10998",
    ],
    [
      "استثناهای اعلام‌شده: برخی ویزاهای دیپلماتیک و رسمی، ویزای مهاجرتی اقلیت‌های قومی و مذهبی تحت آزار در ایران، دوتابعیتی‌هایی که با گذرنامهٔ کشور غیرمشمول درخواست می‌دهند، ویزای ویژهٔ کارکنان دولت آمریکا، شرکت‌کنندگان برخی رویدادهای بزرگ ورزشی و دارندگان گرین‌کارت.",
      "Published exceptions: certain diplomatic and official visas, immigrant visas for ethnic and religious minorities facing persecution in Iran, dual nationals applying with a passport of a country that is not suspended, special immigrant visas for U.S. government employees, participants in certain major sporting events, and lawful permanent residents.",
      "pp10998",
    ],
    [
      "ویزاهایی که پیش از ۱ ژانویهٔ ۲۰۲۶ صادر شده‌اند به دلیل این اعلامیه باطل نشده‌اند. استثنای «منافع ملی» فقط موردی بررسی می‌شود.",
      "Visas issued before 1 January 2026 were not revoked by this proclamation. National-interest exceptions are decided case by case.",
      "pp10998",
    ],
    [
      "ایران در فهرست ۷۵ کشوری بود که صدور ویزای مهاجرتی آن‌ها از ۲۱ ژانویهٔ ۲۰۲۶ متوقف شد. وزارت خارجه اعلام کرده که این توقف جداگانه از ۲۱ اوت ۲۰۲۶ با حکم دادگاه اجرا نمی‌شود. توقف اعلامیهٔ ۱۰۹۹۸ موضوع دیگری است و همچنان اعمال می‌شود.",
      "Iran was also on the list of 75 countries whose immigrant visas were paused from 21 January 2026. The Department of State says that separate pause has not been in effect since 21 August 2026 because of a court order. The suspension under Proclamation 10998 is a different measure and still applies.",
      "iv75",
      "pp10998",
    ],
    [
      "آمریکا در ایران سفارت ندارد. طبق «سفارت مجازی»، متقاضیان ساکن ایران می‌توانند در هر سفارتی که ویزای غیرمهاجرتی می‌پذیرد درخواست دهند. آنکارا، ایروان و دبی کارمند فارسی‌زبان دارند. مقررات هر سفارت برای متقاضیان کشور ثالث باید پیش از سفر بررسی شود.",
      "There is no U.S. embassy in Iran. The Virtual Embassy says applicants living in Iran may apply at any post that processes nonimmigrant visas. Ankara, Yerevan and Dubai have Farsi-speaking officers. Check each post's rules for third-country applicants before travelling.",
      "virtual",
    ],
  ],
  authorities: [
    { name: ["وزارت خارجهٔ آمریکا، ادارهٔ امور کنسولی", "U.S. Department of State, Bureau of Consular Affairs"], url: "https://travel.state.gov/" },
    { name: ["ادارهٔ شهروندی و مهاجرت آمریکا (USCIS)", "U.S. Citizenship and Immigration Services (USCIS)"], url: "https://www.uscis.gov/" },
    { name: ["سفارت مجازی آمریکا برای ایران", "U.S. Virtual Embassy Iran"], url: "https://ir.usembassy.gov/" },
  ],
  sources: {
    pp10998: { type: "government_guidance", title: "Suspension of Visa Issuance to Foreign Nationals to Protect the Security of the United States", url: "https://travel.state.gov/content/travel/en/News/visas-news/suspension-of-visa-issuance-to-foreign-nationals-to-protect-the-security-of-the-united-states.html", publisher: "U.S. Department of State", checked: "2027-01-01" },
    iv75: { type: "government_guidance", title: "Immigrant Visa Processing Updates for Nationalities at High Risk of U.S. Public Benefits Reliance", url: "https://travel.state.gov/en/newsroom/visas/2026/immigrant-visa-processing-updates-for-nationalities-at-high-risk-of-public-benefits-usage.html", publisher: "U.S. Department of State", checked: "2027-01-01" },
    virtual: { type: "government_guidance", title: "Nonimmigrant Visas, U.S. Virtual Embassy Iran", url: "https://ir.usembassy.gov/nonimmigrant-visas/", publisher: "U.S. Virtual Embassy Iran", checked: "2027-01-01", recheck: "the copy read had no date; confirm the posts that currently accept applicants from Iran" },
    visitor: { type: "government_guidance", title: "Visitor Visa", url: "https://travel.state.gov/content/travel/en/us-visas/tourism-visit/visitor.html", publisher: "U.S. Department of State", checked: "2027-01-01" },
    student: { type: "government_guidance", title: "Student Visa", url: "https://travel.state.gov/content/travel/en/us-visas/study/student-visa.html", publisher: "U.S. Department of State", checked: "2026-12-31" },
    worker: { type: "government_guidance", title: "Temporary Worker Visas", url: "https://travel.state.gov/content/travel/en/us-visas/employment/temporary-worker-visas.html", publisher: "U.S. Department of State", checked: "2027-01-01" },
    investor: { type: "government_guidance", title: "Immigrant Investor Visas", url: "https://travel.state.gov/content/travel/en/us-visas/immigrate/immigrant-investor-visas.html", publisher: "U.S. Department of State", checked: "2027-01-01", recheck: "the page still shows pre-2022 investment amounts; take the current amount from USCIS" },
    fees: { type: "government_fee_table", title: "Fees for Visa Services", url: "https://travel.state.gov/content/travel/en/us-visas/visa-information-resources/fees/fees-visa-services.html", publisher: "U.S. Department of State", checked: "2027-01-01" },
  },
  routes: [
    {
      slug: "visitor-b1-b2",
      category: "visitor",
      officialName: "Visitor Visa (B-1/B-2)",
      authority: 0,
      sections: {
        overview: suspended(
          "ویزای بازدید برای سفرهای کاری کوتاه (B-1) مانند جلسه و همایش، و برای گردشگری، دیدار خانواده یا درمان (B-2) است. با این ویزا کار و تحصیل مجاز نیست.",
          "The visitor visa covers short business trips (B-1), such as meetings and conferences, and tourism, family visits or medical treatment (B-2). Work and study are not allowed on it.",
          "visitor",
        ),
        processing: [
          "فرم آنلاین DS-160 را پر کنید، عکس بارگذاری کنید، وقت مصاحبه بگیرید، هزینه را بپردازید و با مدارک در مصاحبه حاضر شوید. اثر انگشت معمولاً هنگام مصاحبه گرفته می‌شود. زمان انتظار مصاحبه در هر سفارت متفاوت است.",
          "Complete the online DS-160, upload a photo, book an interview, pay the fee and attend with your documents. Fingerprints are usually taken at the interview. Waiting times differ by post.",
          "visitor",
        ],
      },
      requirements: [
        { type: "document", code: "passport", text: ["گذرنامه با اعتبار دست‌کم ۶ ماه پس از پایان اقامت موردنظر", "Passport valid for at least six months beyond the intended stay"], source: "visitor" },
        { type: "document", code: "ds160", text: ["صفحهٔ تأیید فرم DS-160 و عکس", "DS-160 confirmation page and photo"], source: "visitor" },
        { type: "eligibility", code: "purpose_and_return", text: ["ممکن است مدارکی دربارهٔ هدف سفر، قصد بازگشت و توان پرداخت هزینه‌ها خواسته شود", "Evidence of the purpose of the trip, intent to leave and ability to pay may be requested"], source: "visitor" },
      ],
      fees: [{ label: ["هزینهٔ درخواست ویزا (غیرقابل‌برگشت)", "Visa application fee (non-refundable)"], amount: "185", currency: "USD", source: "fees" }],
    },
    {
      slug: "student-f1",
      category: "study",
      officialName: "Student Visa (F-1)",
      authority: 0,
      sections: {
        overview: suspended(
          "ویزای F برای تحصیل در دانشگاه، کالج، دبیرستان یا دورهٔ زبان، و ویزای M برای دوره‌های فنی و حرفه‌ای است.",
          "The F visa is for university, college, high school or language study. The M visa is for vocational programmes.",
          "student",
        ),
        processing: [
          "نخست از مؤسسه‌ای با تأیید SEVP پذیرش بگیرید و هزینهٔ SEVIS را بپردازید. مؤسسه فرم I-20 را صادر می‌کند. سپس DS-160 را پر کنید و مصاحبه بگیرید. ویزای دانشجوی جدید تا ۳۶۵ روز پیش از شروع دوره قابل صدور است، اما ورود زودتر از ۳۰ روز پیش از شروع مجاز نیست.",
          "First get a place at a SEVP-approved school and pay the SEVIS fee. The school issues Form I-20. Then complete the DS-160 and book an interview. A new student visa can be issued up to 365 days before the start date, but you cannot enter more than 30 days before it.",
          "student",
        ],
        family: [
          "همسر و فرزندان همراه هم در SEVIS ثبت می‌شوند و فرم I-20 جداگانه می‌گیرند، اما هزینهٔ SEVIS نمی‌پردازند.",
          "An accompanying spouse and children are also registered in SEVIS and get their own I-20, but do not pay the SEVIS fee.",
          "student",
        ],
      },
      requirements: [
        { type: "eligibility", code: "sevp_admission", text: ["پذیرش از مؤسسهٔ مورد تأیید SEVP و فرم I-20", "Acceptance by a SEVP-approved school and Form I-20"], source: "student" },
        { type: "document", code: "passport", text: ["گذرنامه با اعتبار دست‌کم ۶ ماه پس از پایان اقامت", "Passport valid for at least six months beyond the stay"], source: "student" },
        { type: "financial", code: "funds", text: ["ممکن است ریزنمرات، نمرهٔ آزمون، توان مالی و قصد خروج پس از تحصیل خواسته شود", "Transcripts, test scores, proof of funds and intent to leave after study may be requested"], source: "student" },
      ],
      fees: [{ label: ["هزینهٔ درخواست ویزا", "Visa application fee"], amount: "185", currency: "USD", source: "fees" }],
    },
    {
      slug: "specialty-occupation-h1b",
      category: "work",
      officialName: "Specialty Occupation Worker (H-1B)",
      authority: 1,
      sections: {
        overview: suspended(
          "ویزای H-1B برای مشاغل تخصصی است که دست‌کم به مدرک کارشناسی یا تجربهٔ معادل نیاز دارند. کارفرمای آمریکایی باید درخواست بدهد.",
          "H-1B is for specialty occupations that need at least a bachelor's degree or equivalent experience. A U.S. employer must file the petition.",
          "worker",
        ),
        processing: [
          "کارفرما فرم I-129 را به USCIS می‌دهد. پس از تأیید، متقاضی با شمارهٔ رسید پرونده درخواست ویزا و مصاحبه می‌دهد.",
          "The employer files Form I-129 with USCIS. Once it is approved, the worker uses the petition receipt number to apply for the visa and attend an interview.",
          "worker",
        ],
        family: [
          "همسر و فرزندان مجرد زیر سن قانونی می‌توانند برای همراهی درخواست دهند. باید توان تأمین مالی خانواده نشان داده شود.",
          "A spouse and unmarried minor children may apply to accompany the worker, who must show they can support the family.",
          "worker",
        ],
      },
      requirements: [
        { type: "eligibility", code: "approved_petition", text: ["درخواست تأییدشدهٔ کارفرما (فرم I-129)", "Approved employer petition (Form I-129)"], source: "worker" },
        { type: "eligibility", code: "degree", text: ["مدرک کارشناسی یا تجربهٔ معادل در همان تخصص", "Bachelor's degree or equivalent experience in the specialty"], source: "worker" },
        { type: "document", code: "passport", text: ["گذرنامه با اعتبار دست‌کم ۶ ماه پس از پایان اقامت", "Passport valid for at least six months beyond the stay"], source: "worker" },
      ],
      fees: [{ label: ["هزینهٔ درخواست ویزا (ویزاهای مبتنی بر درخواست کارفرما)", "Visa application fee (petition-based visas)"], amount: "205", currency: "USD", source: "fees" }],
      reviewerNotes: ["USCIS pages could not be opened by the research tool: add the annual cap, employer fees and any extra payment for new H-1B petitions from uscis.gov."],
    },
    {
      slug: "family-immigrant-visa",
      category: "family",
      officialName: "Family-Based Immigrant Visa",
      authority: 0,
      sections: {
        overview: suspended(
          "شهروندان آمریکا می‌توانند برای همسر، فرزند و والدین خود درخواست ویزای مهاجرتی بدهند. طبق اعلام وزارت خارجه، ویزای بستگان درجه‌یک (IR-1/CR-1، IR-2/CR-2 و IR-5) دیگر جزو استثناها نیست و برای اتباع ایران متوقف است.",
          "U.S. citizens can petition for a spouse, child or parent. The Department of State says immediate-family visas (IR-1/CR-1, IR-2/CR-2 and IR-5) are no longer an exception, so they are suspended for nationals of Iran.",
        ),
      },
      requirements: [{ type: "eligibility", code: "petition_i130", text: ["درخواست تأییدشدهٔ I-130 از سوی عضو خانواده در آمریکا", "Approved Form I-130 petition from the family member in the United States"], source: "fees" }],
      fees: [
        { label: ["هزینهٔ پروندهٔ ویزای مهاجرتی بستگان، هر نفر", "Immigrant visa processing fee, family-based, per person"], amount: "325", currency: "USD", source: "fees" },
        { label: ["هزینهٔ درخواست I-130 (برای USCIS)", "Form I-130 petition fee (collected for USCIS)"], amount: "675", currency: "USD", source: "fees", appliesTo: "sponsor" },
      ],
      reviewerNotes: ["The State Department's spouse-visa page could not be opened: add sponsor income rules and processing steps from the official page."],
    },
    {
      slug: "immigrant-investor-eb5",
      category: "business_investment",
      officialName: "Immigrant Investor Visa (EB-5)",
      authority: 1,
      sections: {
        overview: suspended(
          "سرمایه‌گذار باید در یک کسب‌وکار آمریکایی سرمایه‌گذاری کند و ظرف دو سال دست‌کم ۱۰ شغل تمام‌وقت ایجاد کند.",
          "The investor must invest in a U.S. business and create at least 10 full-time jobs within two years.",
          "investor",
        ),
        processing: [
          "نخست درخواست سرمایه‌گذار باید به تأیید USCIS برسد و سپس درخواست ویزای مهاجرتی در سفارت ارائه می‌شود.",
          "USCIS must first approve the investor petition. The immigrant visa application at an embassy follows.",
          "investor",
        ],
      },
      requirements: [
        { type: "eligibility", code: "ten_jobs", text: ["ایجاد دست‌کم ۱۰ شغل تمام‌وقت ظرف دو سال (بدون احتساب سرمایه‌گذار و خانوادهٔ او)", "At least 10 full-time jobs within two years, not counting the investor's family"], source: "investor" },
      ],
      fees: [{ label: ["هزینهٔ پروندهٔ ویزای مهاجرتی بر پایهٔ کار یا سرمایه‌گذاری، هر نفر", "Immigrant visa processing fee, employment and investor cases, per person"], amount: "345", currency: "USD", source: "fees" }],
      reviewerNotes: ["Minimum investment amount is left out on purpose: the official pages that could be opened still show old figures. Take the current amount from USCIS."],
    },
  ],
  openQuestions: ["USCIS pages refused the research tool, so USCIS filing fees and the status of applications filed inside the United States are not covered."],
};
