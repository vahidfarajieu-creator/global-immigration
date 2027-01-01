import type { CountryDraft } from "./types";

const SP = "Service-Public.gouv.fr (Prime Minister's Office)";

export const FR: CountryDraft = {
  iso: "FR",
  intro: [
    "فرانسه ویزای کوتاه‌مدت شنگن و ویزای بلندمدت برای تحصیل، استعداد و کار، سرمایه‌گذاری و خانواده دارد. پس از ماه‌ها وقفه، پذیرش درخواست از ساکنان ایران دوباره آغاز شده است.",
    "France has short-stay Schengen visas and long-stay visas for study, talent and work, investment and family. Applications from residents of Iran have resumed after a break.",
    "notice",
  ],
  iranians: [
    [
      "سفارت فرانسه اعلام کرده است که پذیرش درخواست ویزای ساکنان ایران از **۱۴ ژوئن ۲۰۲۶** از راه VFS Global از سر گرفته می‌شود. اطلاعیه نوع ویزاهای قابل پذیرش را مشخص نکرده است.",
      "The French Embassy announced that visa applications from residents of Iran resume from **14 June 2026** through VFS Global. The notice does not say which visa types are accepted.",
      "notice",
    ],
    [
      "**ایران در فهرست «Études en France» است.** بیشتر دانشجویان ایرانی باید پیش از ویزا پروندهٔ آنلاین Campus France را کامل کنند.",
      "**Iran is on the “Études en France” list.** Most Iranian students must complete the online Campus France procedure before the visa.",
      "eef",
    ],
    [
      "برای سال اول لیسانس (DAP) مهلت از ۱ اکتبر تا ۱۵ دسامبر ۲۰۲۶ بود، پس برای ورودی ۲۰۲۷ بسته شده است. پاسخ دانشگاه‌ها تا ۳۰ آوریل ۲۰۲۷ اعلام می‌شود.",
      "For first-year bachelor's places (DAP) the window ran from 1 October to 15 December 2026, so it is closed for 2027 entry. Universities answer by 30 April 2027.",
      "eef",
    ],
  ],
  authorities: [
    { name: ["پرتال رسمی ویزای فرانسه (France-Visas)", "France-Visas, the official visa portal"], url: "https://france-visas.gouv.fr/en/" },
    { name: ["سفارت فرانسه در تهران", "French Embassy in Tehran"], url: "https://ir.diplomatie.gouv.fr/fr" },
  ],
  sources: {
    notice: { type: "government_guidance", title: "Message à l'intention des demandeurs de visas résidant en Iran", url: "https://ir.diplomatie.gouv.fr/fr/message-lintention-des-demandeurs-de-visas-residant-en-iran", publisher: "French Embassy in Iran", checked: "2027-01-01" },
    eef: { type: "other_official", title: "The Études en France application procedure", url: "https://www.campusfrance.org/en/application-etudes-en-france-procedure", publisher: "Campus France", checked: "2027-01-01" },
    euvisa: { type: "government_guidance", title: "Applying for a Schengen visa", url: "https://home-affairs.ec.europa.eu/policies/schengen/visa-policy/applying-schengen-visa_en", publisher: "European Commission", checked: "2026-12-30" },
    student: { type: "government_guidance", title: "Student", url: "https://france-visas.gouv.fr/en/student", publisher: "France-Visas", checked: "2027-01-01", recheck: "the copy read had no date; confirm the €50 and €99 fees" },
    permit: { type: "government_guidance", title: "Student long-stay visa and residence permit (F2231)", url: "https://www.service-public.gouv.fr/particuliers/vosdroits/F2231?lang=en", publisher: SP, checked: "2027-01-01" },
    talent: { type: "government_guidance", title: "Talent residence permit (F16922)", url: "https://www.service-public.gouv.fr/particuliers/vosdroits/F16922?lang=en", publisher: SP, checked: "2027-01-01" },
    family: { type: "government_guidance", title: "Family reunification (F11166)", url: "https://www.service-public.gouv.fr/particuliers/vosdroits/F11166?lang=en", publisher: SP, checked: "2026-12-31" },
  },
  routes: [
    {
      slug: "schengen-visa",
      category: "visitor",
      officialName: "Short-stay Schengen visa (type C)",
      authority: 0,
      sections: {
        overview: ["برای سفر تا ۹۰ روز در هر ۱۸۰ روز، وقتی فرانسه مقصد اصلی است.", "For trips of up to 90 days in any 180 days, when France is the main destination.", "euvisa"],
        processing: [
          "ساکنان ایران از راه VFS Global وقت می‌گیرند. تصمیم معمولاً ۱۵ روز و در موارد خاص تا ۴۵ روز زمان می‌برد. از ۶ ماه تا ۱۵ روز پیش از سفر می‌توان درخواست داد.",
          "Residents of Iran book through VFS Global. A decision normally takes 15 days and up to 45 in some cases. You can apply from 6 months to 15 days before travel.",
          "notice",
          "euvisa",
        ],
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
      reviewerNotes: ["Confirm with VFS Global whether short-stay visas are open to residents of Iran, and the service fee."],
    },
    {
      slug: "student-long-stay-visa",
      category: "study",
      officialName: "Long-stay visa for studies (VLS-TS étudiant)",
      authority: 0,
      sections: {
        overview: [
          "برای دوره‌های بیش از سه ماه. متقاضی ایرانی نخست پروندهٔ Études en France را می‌سازد، پذیرش می‌گیرد و سپس درخواست ویزا می‌دهد. دورهٔ دکترا مشمول این روند نیست و ویزای استعداد دارد.",
          "For courses of more than three months. Iranian applicants first create an Études en France file, get admission and then apply for the visa. Doctoral students are not covered by this procedure and use the talent visa.",
          "eef",
        ],
        processing: [
          "پس از ورود، ویزا باید ظرف سه ماه آنلاین اعتبارسنجی شود. هزینهٔ آن ۱۰۰ یورو است.",
          "After arrival, the visa must be validated online within three months. This costs €100.",
          "permit",
        ],
        work_rights: ["دانشجو می‌تواند تا ۹۶۴ ساعت در سال کار کند.", "Students may work up to 964 hours a year.", "student"],
      },
      requirements: [
        { type: "eligibility", code: "admission", text: ["پذیرش از دانشگاه یا مؤسسهٔ آموزش عالی", "Admission to a university or higher education institution"], source: "eef" },
        { type: "financial", code: "funds", text: ["دست‌کم ۸۹۱٫۸۰ یورو در ماه", "At least €891.80 a month"], source: "permit" },
      ],
      fees: [
        { label: ["ویزا برای متقاضیان Études en France", "Visa for Études en France applicants"], amount: "50", currency: "EUR", source: "student" },
        { label: ["اعتبارسنجی ویزا پس از ورود", "Visa validation after arrival"], amount: "100", currency: "EUR", source: "permit" },
      ],
    },
    {
      slug: "talent-qualified-employee",
      category: "work",
      officialName: "Talent residence permit: qualified employee, EU Blue Card, researcher, medical",
      authority: 0,
      sections: {
        overview: [
          "اقامت چندساله تا ۴ سال برای نیروی کار متخصص، پژوهشگر و کادر پزشکی.",
          "A multi-year permit of up to 4 years for qualified employees, researchers and medical staff.",
          "talent",
        ],
        eligibility: [
          "**کارمند متخصص:** مدرک کارشناسی ارشد و حقوق ناخالص سالانهٔ دست‌کم ۳۹٬۵۸۲ یورو. **کارت آبی اتحادیهٔ اروپا:** ۵۹٬۳۷۳ یورو و قرارداد دست‌کم ۶ ماهه. **حرفه‌های پزشکی:** ۴۱٬۳۸۶٫۴۸ یورو. **پژوهشگر:** قرارداد میزبانی با مؤسسهٔ تأییدشده.",
          "**Qualified employee:** a master's degree and a gross annual salary of at least €39,582. **EU Blue Card:** €59,373 and a contract of at least 6 months. **Medical professions:** €41,386.48. **Researcher:** a hosting agreement with an approved institution.",
          "talent",
        ],
      },
      requirements: [
        { type: "eligibility", code: "degree", text: ["مدرک کارشناسی ارشد یا معادل برای کارمند متخصص", "Master's degree or equivalent for a qualified employee"], source: "talent" },
        { type: "financial", code: "salary", text: ["حقوق ناخالص سالانهٔ دست‌کم ۳۹٬۵۸۲ یورو (کارت آبی: ۵۹٬۳۷۳ یورو)", "Gross annual salary of at least €39,582 (Blue Card: €59,373)"], source: "talent" },
      ],
      fees: [{ label: ["ویزای بلندمدت", "Long-stay visa"], amount: "99", currency: "EUR", source: "student" }],
    },
    {
      slug: "talent-business-investment",
      category: "business_investment",
      officialName: "Talent residence permit: business creation or direct investment",
      authority: 0,
      sections: {
        overview: [
          "برای ایجاد کسب‌وکار، سرمایه‌گذاری مستقیم یا مدیریت شرکت در فرانسه، تا ۴ سال.",
          "For creating a business, making a direct investment or running a company in France, for up to 4 years.",
          "talent",
        ],
        eligibility: [
          "**ایجاد کسب‌وکار:** سرمایه‌گذاری دست‌کم ۳۰٬۰۰۰ یورو و درآمدی برابر حداقل دستمزد سالانه (۲۲٬۷۶۸٫۲۰ یورو). **سرمایه‌گذاری مستقیم:** دست‌کم ۳۰۰٬۰۰۰ یورو. **مدیر شرکت:** حقوق ناخالص سالانهٔ ۶۸٬۳۰۴٫۶۰ یورو.",
          "**Business creation:** an investment of at least €30,000 and resources equal to the annual minimum wage (€22,768.20). **Direct investment:** at least €300,000. **Corporate officer:** gross annual pay of €68,304.60.",
          "talent",
        ],
      },
      requirements: [{ type: "financial", code: "investment", text: ["۳۰٬۰۰۰ یورو برای ایجاد کسب‌وکار یا ۳۰۰٬۰۰۰ یورو برای سرمایه‌گذاری مستقیم", "€30,000 for business creation or €300,000 for direct investment"], source: "talent" }],
      fees: [{ label: ["ویزای بلندمدت", "Long-stay visa"], amount: "99", currency: "EUR", source: "student" }],
      reviewerNotes: ["Check how EU sanctions on Iran affect moving the investment funds before this route is published."],
    },
    {
      slug: "family-reunification",
      category: "family",
      officialName: "Family reunification (regroupement familial)",
      authority: 0,
      sections: {
        overview: [
          "برای همسر بالای ۱۸ سال و فرزندان زیر ۱۸ سال کسی که دست‌کم ۱۸ ماه با اقامت قانونی در فرانسه زندگی کرده است.",
          "For the spouse aged 18 or over and children under 18 of a person who has lived legally in France for at least 18 months.",
          "family",
        ],
        eligibility: [
          "**درآمد ماهانهٔ ناخالص حامی:** ۱٬۸۹۷٫۳۵ یورو برای ۲ تا ۳ نفر، ۲٬۰۸۷٫۰۹ یورو برای ۴ تا ۵ نفر و ۲٬۲۷۶٫۸۲ یورو برای ۶ نفر یا بیشتر. **مسکن:** ۲۲ تا ۲۸ متر مربع بسته به منطقه برای دو نفر و ۱۰ متر برای هر نفر دیگر.",
          "**Sponsor's gross monthly income:** €1,897.35 for 2 to 3 people, €2,087.09 for 4 to 5, and €2,276.82 for 6 or more. **Housing:** 22 to 28 m² for two people depending on the area, plus 10 m² for each further person.",
          "family",
        ],
        processing: [
          "فرماندار (préfet) ظرف ۶ ماه تصمیم می‌گیرد. پاسخ ندادن در این مدت به معنی رد است.",
          "The prefect decides within 6 months. No answer in that time means refusal.",
          "family",
        ],
      },
      requirements: [
        { type: "eligibility", code: "sponsor_stay", text: ["حامی دست‌کم ۱۸ ماه اقامت قانونی داشته باشد", "Sponsor has at least 18 months' legal residence"], source: "family" },
        { type: "financial", code: "income", text: ["درآمد پایدار حامی مطابق تعداد اعضای خانواده", "Stable income according to family size"], source: "family" },
      ],
      fees: [{ label: ["کارت اقامت پس از ورود", "Residence permit after arrival"], amount: "150", currency: "EUR", source: "family" }],
    },
  ],
};
