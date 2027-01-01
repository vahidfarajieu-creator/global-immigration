import type { CountryDraft } from "./types";

const EMB = "Embassy of Italy in Tehran";

export const IT: CountryDraft = {
  iso: "IT",
  intro: [
    "ایتالیا ویزای شنگن و ویزای ملی برای تحصیل، کار و خانواده دارد. سفارت ایتالیا در تهران دوباره باز است و وقت همهٔ ویزاها از راه VisaMetric داده می‌شود.",
    "Italy has Schengen visas and national visas for study, work and family. The Italian Embassy in Tehran is open again and all visa appointments are given through VisaMetric.",
    "embassy",
  ],
  iranians: [
    [
      "سفارت ایتالیا از ۱۹ ژوئن ۲۰۲۶ بازگشایی شده و همهٔ خدمات کنسولی از **۸ ژوئیهٔ ۲۰۲۶** از سر گرفته شده است. وقت ویزا فقط از راه VisaMetric و **رایگان** است و فقط ۵۰ میلیون ریال ودیعهٔ قابل‌بازگشت می‌گیرند.",
      "The Italian Embassy reopened on 19 June 2026 and all consular services resumed from **8 July 2026**. Visa appointments are only through VisaMetric and are **free**, with a refundable deposit of 50 million rials.",
      "embassy",
    ],
    [
      "سفارت هشدار داده است که برای گرفتن وقت به واسطه‌ها پول ندهید.",
      "The Embassy warns against paying intermediaries for appointments.",
      "embassy",
    ],
    [
      "**ویزای تحصیلی:** VisaMetric جزئیات وقت را به ایمیلی می‌فرستد که در سامانهٔ Universitaly ثبت شده است. برای مدارک تحصیلی، گواهی CIMEA به‌جای DOV پیشنهاد می‌شود.",
      "**Study visas:** VisaMetric sends appointment details to the email registered on Universitaly. A CIMEA certificate is suggested for academic documents instead of a DOV.",
      "studynotice",
    ],
    [
      "بستگان درجه‌یک شهروندان اتحادیهٔ اروپا مستقیم به سفارت ایمیل می‌زنند.",
      "First-degree relatives of EU citizens write to the Embassy directly by email.",
      "embassy",
    ],
  ],
  authorities: [{ name: ["سفارت ایتالیا در تهران", "Embassy of Italy in Tehran"], url: "https://ambteheran.esteri.it/it/" }],
  sources: {
    embassy: { type: "government_guidance", title: "L'Ambasciata d'Italia comunica la ripresa delle attività a Teheran", url: "https://ambteheran.esteri.it/it/news/dall_ambasciata/2026/08/lambasciata-ditalia-comunica-la-ripresa-delle-attivita-a-teheran-a-partire-dal-19-giugno-2026/", publisher: EMB, checked: "2027-01-01" },
    studynotice: { type: "government_guidance", title: "Domande di visto per studio, immatricolazione anno accademico 2026-2027", url: "https://ambteheran.esteri.it/it/news/dall_ambasciata/2026/06/domande-di-visto-per-studio-immatricolazione-anno-accademico-2026-2027-avviso-allutenza/", publisher: EMB, checked: "2027-01-01" },
    euvisa: { type: "government_guidance", title: "Applying for a Schengen visa", url: "https://home-affairs.ec.europa.eu/policies/schengen/visa-policy/applying-schengen-visa_en", publisher: "European Commission", checked: "2026-12-30" },
    mur: { type: "other_official", title: "Ministry of University and Research circular on international students 2026-2027 (university copy)", url: "https://backoffice.lumsa.it/sites/default/files/file/3564/2026-05/Circolare_2026-2027_studenti_internazionali.pdf", publisher: "Italian Ministry of University and Research, copy hosted by LUMSA University", checked: "2027-01-01", recheck: "this copy is on a university website; replace it with the Ministry's own link" },
    bluecard: { type: "other_official", title: "EU Blue Card in Italy, EU Immigration Portal", url: "https://home-affairs.ec.europa.eu/policies/migration-and-asylum/eu-immigration-portal/eu-blue-card/eu-blue-card-italy_en", publisher: "European Commission", checked: "2026-11-22", recheck: "the page was last updated in April 2025 and gives the 2024 salary; confirm the current amount" },
  },
  routes: [
    {
      slug: "schengen-visa",
      category: "visitor",
      officialName: "Schengen visa (type C)",
      authority: 0,
      sections: {
        overview: ["برای سفر تا ۹۰ روز در هر ۱۸۰ روز، وقتی ایتالیا مقصد اصلی است.", "For trips of up to 90 days in any 180 days, when Italy is the main destination.", "euvisa"],
        processing: ["وقت از راه VisaMetric گرفته می‌شود. تصمیم معمولاً ۱۵ روز و در موارد خاص تا ۴۵ روز زمان می‌برد.", "Appointments are made through VisaMetric. A decision normally takes 15 days and up to 45 in some cases.", "embassy", "euvisa"],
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
      slug: "study-visa",
      category: "study",
      officialName: "National study visa (type D, immatricolazione)",
      authority: 0,
      sections: {
        overview: [
          "برای ورود به دانشگاه. نخست پیش‌ثبت‌نام در Universitaly انجام می‌شود و سپس VisaMetric وقت ویزا می‌دهد.",
          "For university enrolment. You first pre-enrol on Universitaly and VisaMetric then gives you a visa appointment.",
          "studynotice",
        ],
        processing: [
          "مهلت ویزا برای سال تحصیلی ۲۰۲۶–۲۰۲۷ تا ۳۰ نوامبر ۲۰۲۶ بود و تمام شده است. برای ۲۰۲۷–۲۰۲۸ مهلت ۳۱ اکتبر ۲۰۲۷ اعلام شده است.",
          "The visa deadline for 2026–2027 was 30 November 2026 and has passed. For 2027–2028 the date given is 31 October 2027.",
          "mur",
        ],
      },
      requirements: [
        { type: "financial", code: "funds", text: ["۱۰٬۱۷۹٫۸۵ یورو در سال", "€10,179.85 a year"], source: "mur" },
        { type: "other", code: "housing", text: ["مدرک محل اقامت", "Proof of accommodation"], source: "mur" },
        { type: "health", code: "insurance", text: ["بیمهٔ درمانی", "Health insurance"], source: "mur" },
        { type: "language", code: "language", text: ["زبان دوره در سطح B2", "Language of the course at level B2"], source: "mur" },
      ],
      fees: [],
      reviewerNotes: ["Add the national visa fee from an official page."],
    },
    {
      slug: "eu-blue-card",
      category: "work",
      officialName: "EU Blue Card (Carta Blu UE)",
      authority: 0,
      sections: {
        overview: [
          "برای نیروی بسیار متخصص با مدرک دانشگاهی دست‌کم سه‌ساله یا صلاحیت حرفه‌ای معادل و قرارداد کار دست‌کم ۶ ماهه.",
          "For highly qualified workers with a higher education degree of at least three years, or an equivalent professional qualification, and a job contract of at least 6 months.",
          "bluecard",
        ],
        processing: ["حداکثر زمان بررسی ۹۰ روز است.", "The maximum processing time is 90 days.", "bluecard"],
        renewal: ["کارت برای قرارداد دائم دو سال و برای قرارداد موقت به مدت قرارداد به‌علاوهٔ سه ماه اعتبار دارد.", "The card lasts two years for a permanent contract, or the contract length plus three months for a temporary one.", "bluecard"],
      },
      requirements: [
        { type: "eligibility", code: "qualification", text: ["مدرک دانشگاهی دست‌کم ۳ ساله یا صلاحیت حرفه‌ای معادل", "Degree of at least 3 years or equivalent professional qualification"], source: "bluecard" },
        { type: "financial", code: "salary", text: ["حقوق ناخالص سالانهٔ دست‌کم ۳۳٬۵۰۰ یورو (رقم ۲۰۲۴)", "Gross annual salary of at least €33,500 (2024 figure)"], source: "bluecard" },
      ],
      fees: [],
    },
  ],
  openQuestions: [
    "Seasonal and non-seasonal work quotas (decreto flussi) for 2027: no official page with the application dates could be opened.",
    "Family reunification: no official page could be opened.",
  ],
};
