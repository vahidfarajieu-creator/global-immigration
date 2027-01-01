import type { CountryDraft } from "./types";

const MIIG = "Make it in Germany (Federal Government)";
const EMB = "German Embassy Tehran";

export const DE: CountryDraft = {
  iso: "DE",
  intro: [
    "آلمان برای نیروی متخصص، تحصیل، جست‌وجوی کار، خوداشتغالی و پیوستن به خانواده مسیرهای جداگانه دارد. مهم‌ترین محدودیت ایرانیان، ظرفیت کم سفارت آلمان در تهران است.",
    "Germany has separate routes for skilled work, study, job search, self-employment and family reunification. The main limit for Iranians is the reduced capacity of the German Embassy in Tehran.",
    "restricted",
  ],
  iranians: [
    [
      "بخش ویزای سفارت آلمان در تهران با **ظرفیت محدود** کار می‌کند و تاریخ قابل‌اعتمادی برای بازگشت به روال عادی اعلام نشده است.",
      "The visa section of the German Embassy in Tehran is working in a **restricted mode**. It gives no reliable date for a return to normal service.",
      "restricted",
    ],
    [
      "**ویزای شنگن:** برای اتباع ایران که به‌طور قانونی در ایران زندگی می‌کنند فقط سفارت تهران صلاحیت دارد. درخواست در کشورهای همسایه رد می‌شود. ثبت‌نام در فهرست انتظار جدید از ۱۵ ژوئیهٔ ۲۰۲۶ از راه TLScontact ممکن است، اما هنوز تاریخی برای وقت‌ها تعیین نشده است.",
      "**Schengen visas:** for Iranian nationals living legally in Iran, only the Embassy in Tehran is responsible. Applications filed in neighbouring countries are rejected. Registration on the new waiting list has been possible through TLScontact since 15 July 2026, but no appointment dates have been set.",
      "restricted",
    ],
    [
      "**ویزای ملی برای کار، پژوهش، پزشکی و تحصیل:** کسانی که از ۱۵ ژوئیهٔ ۲۰۲۶ در فهرست‌های انتظار ثبت‌نام کرده‌اند می‌توانند از TLScontact وقت بگیرند.",
      "**National visas for work, research, medicine and study:** applicants registered on the waiting lists since 15 July 2026 can get TLScontact appointments.",
      "restricted",
    ],
    [
      "**پیوستن خانواده:** مسئولیت با سفارت تهران است، نوبت‌ها به ترتیب ثبت‌نام داده می‌شود و پرونده از راه دفتر IOM FAP در استانبول پیش می‌رود. در کنسولگری استانبول یا iDATA ثبت‌نام نکنید.",
      "**Family reunification:** the Embassy in Tehran is responsible, appointments follow the order of registration, and applications go through the IOM FAP office in Istanbul. Do not register with the Istanbul consulate or iDATA.",
      "restricted",
    ],
    [
      "سفارت هشدار می‌دهد که فقط هزینهٔ ویزا و هزینهٔ خدمات TLScontact دریافت می‌شود و نباید به واسطه‌ها پول اضافه داد.",
      "The Embassy warns that only the visa fee and the TLScontact service fee apply. Do not pay agents extra.",
      "schengen",
    ],
  ],
  authorities: [
    { name: ["وزارت خارجهٔ فدرال آلمان", "Federal Foreign Office"], url: "https://www.auswaertiges-amt.de/en/" },
    { name: ["پرتال رسمی نیروی متخصص «Make it in Germany»", "Make it in Germany, the Federal Government's portal for skilled workers"], url: "https://www.make-it-in-germany.com/en/" },
  ],
  sources: {
    restricted: { type: "government_guidance", title: "Eingeschränkter Betrieb der Botschaft", url: "https://teheran.diplo.de/ir-de/2752046-2752046", publisher: EMB, checked: "2027-01-01" },
    schengen: { type: "government_guidance", title: "Schengen-Visa", url: "https://teheran.diplo.de/ir-de/02-service/2404274-2404274", publisher: EMB, checked: "2027-01-01" },
    fees: { type: "government_fee_table", title: "Gebühren", url: "https://teheran.diplo.de/ir-de/2402332-2402332", publisher: EMB, checked: "2026-11-29" },
    spouse: { type: "government_guidance", title: "Nachzug zum ausländischen Ehepartner", url: "https://teheran.diplo.de/ir-de/02-service/2769742-2769742", publisher: EMB, checked: "2027-01-01", recheck: "the copy read had no date" },
    euvisa: { type: "government_guidance", title: "Applying for a Schengen visa", url: "https://home-affairs.ec.europa.eu/policies/schengen/visa-policy/applying-schengen-visa_en", publisher: "European Commission", checked: "2026-12-30" },
    bluecard: { type: "government_guidance", title: "EU Blue Card", url: "https://www.make-it-in-germany.com/en/visa-residence/types/eu-blue-card", publisher: MIIG, checked: "2027-01-01" },
    chance: { type: "government_guidance", title: "Job search opportunity card", url: "https://www.make-it-in-germany.com/en/visa-residence/types/job-search-opportunity-card", publisher: MIIG, checked: "2027-01-01", recheck: "the funds amount shown was for 2026; check the 2027 amount" },
    study: { type: "government_guidance", title: "Visa for studying", url: "https://www.make-it-in-germany.com/en/visa-residence/types/studying", publisher: MIIG, checked: "2027-01-01", recheck: "the blocked-account amount shown was for 2026; check the 2027 amount" },
    self: { type: "government_guidance", title: "Visa for self-employment", url: "https://www.make-it-in-germany.com/en/visa-residence/types/other/self-employment", publisher: MIIG, checked: "2027-01-01" },
  },
  routes: [
    {
      slug: "schengen-visa",
      category: "visitor",
      officialName: "Schengen visa (type C)",
      authority: 0,
      sections: {
        overview: [
          "برای سفر کوتاه به آلمان یا وقتی آلمان مقصد اصلی سفر شنگن است. ساکنان ایران فقط باید از سفارت آلمان در تهران اقدام کنند و اکنون ظرفیت بسیار محدود است.",
          "For short trips to Germany, or when Germany is the main destination of a Schengen trip. Residents of Iran must use the German Embassy in Tehran, where capacity is currently very limited.",
          "schengen",
          "restricted",
        ],
        processing: [
          "فرم VIDEX را به آلمانی یا انگلیسی پر کنید، مدارک فهرست (Merkblatt) را آماده کنید و در فهرست انتظار TLScontact ثبت‌نام کنید. پس از ارائهٔ مدارک، تصمیم معمولاً حدود سه هفته طول می‌کشد.",
          "Fill in the VIDEX form in German or English, prepare the documents on the checklist and join the TLScontact waiting list. A decision usually takes about three weeks after submission.",
          "schengen",
        ],
      },
      requirements: [
        { type: "document", code: "passport", text: ["گذرنامه با اعتبار دست‌کم ۳ ماه پس از خروج از شنگن", "Passport valid for at least 3 months after leaving the Schengen area"], source: "euvisa" },
        { type: "health", code: "insurance", text: ["بیمهٔ درمانی شامل اورژانس، بستری و بازگرداندن به کشور", "Medical insurance covering emergencies, hospital care and repatriation"], source: "euvisa" },
        { type: "financial", code: "means", text: ["مدارک هدف سفر، توان مالی، محل اقامت و قصد بازگشت", "Proof of purpose, financial means, accommodation and intention to return"], source: "euvisa" },
      ],
      fees: [
        { label: ["ویزای شنگن، بزرگسال", "Schengen visa, adult"], amount: "90", currency: "EUR", source: "fees" },
        { label: ["ویزای شنگن، کودک ۶ تا ۱۲ سال", "Schengen visa, child aged 6 to 12"], amount: "45", currency: "EUR", source: "fees", appliesTo: "child" },
      ],
    },
    {
      slug: "eu-blue-card",
      category: "work",
      officialName: "EU Blue Card (Blaue Karte EU)",
      authority: 1,
      sections: {
        overview: [
          "برای دارندگان مدرک دانشگاهی آلمانی یا معادل با پیشنهاد کار دست‌کم ۶ ماهه و متناسب با مدرک. کارت برای مدت قرارداد به‌علاوهٔ ۶ ماه و حداکثر ۴ سال صادر می‌شود.",
          "For people with a German or comparable university degree and a job offer of at least 6 months that matches it. The card is issued for the length of the contract plus 6 months, up to 4 years.",
          "bluecard",
        ],
        eligibility: [
          "**حداقل حقوق ناخالص سالانه در ۲۰۲۷:** ۵۳٬۱۰۰ یورو. برای مشاغل کمبود نیرو، فارغ‌التحصیلان سه سال اخیر و متخصصان IT بدون مدرک (با دست‌کم سه سال تجربه در هفت سال گذشته) ۴۸٬۱۰۸٫۶۰ یورو است.",
          "**Minimum gross salary for 2027:** €53,100 a year. For shortage occupations, graduates of the last three years and IT specialists without a degree (at least three years' experience in the last seven) it is €48,108.60.",
          "bluecard",
        ],
        family: ["اعضای خانواده می‌توانند با دارندهٔ کارت در آلمان زندگی کنند.", "Family members can live in Germany with the card holder.", "bluecard"],
        permanent_residence: [
          "اجازهٔ اقامت دائم پس از ۲۷ ماه با آلمانی سطح A1، یا پس از ۲۱ ماه با سطح B1 ممکن است.",
          "A settlement permit is possible after 27 months with German at level A1, or after 21 months with level B1.",
          "bluecard",
        ],
      },
      requirements: [
        { type: "eligibility", code: "degree", text: ["مدرک دانشگاهی آلمانی یا معادل شناخته‌شده", "German or recognised comparable university degree"], source: "bluecard" },
        { type: "eligibility", code: "job_offer", text: ["پیشنهاد کار مشخص، دست‌کم ۶ ماهه", "Specific job offer for at least 6 months"], source: "bluecard" },
        { type: "financial", code: "salary", text: ["حقوق ناخالص سالانهٔ دست‌کم ۵۳٬۱۰۰ یورو (۴۸٬۱۰۸٫۶۰ یورو در موارد ویژه)", "Gross annual salary of at least €53,100 (€48,108.60 in special cases)"], source: "bluecard" },
        { type: "other", code: "licence", text: ["مجوز کار حرفه‌ای برای مشاغل دارای مقررات مانند پزشکی", "Licence to practise for regulated professions such as medicine"], source: "bluecard" },
      ],
      fees: [{ label: ["ویزای ملی، بزرگسال (نقدی به یورو)", "National visa, adult (cash in euros)"], amount: "75", currency: "EUR", source: "fees" }],
    },
    {
      slug: "opportunity-card",
      category: "work",
      officialName: "Opportunity Card (Chancenkarte)",
      authority: 1,
      sections: {
        overview: [
          "اقامت تا یک سال برای جست‌وجوی کار در آلمان. متقاضی یا باید مدرک کاملاً شناسایی‌شده داشته باشد، یا دست‌کم ۶ امتیاز بگیرد.",
          "A stay of up to one year to look for work in Germany. You need either a fully recognised qualification or at least 6 points.",
          "chance",
        ],
        eligibility: [
          "**امتیازها:** شناسایی جزئی مدرک ۴؛ شغل کمبود نیرو ۱؛ دو سال تجربه در ۵ سال اخیر ۲ یا پنج سال تجربه در ۷ سال اخیر ۳؛ آلمانی A2 یک، B1 دو، B2 سه؛ انگلیسی C1 یک؛ سن زیر ۳۵ سال ۲ یا ۳۵ تا ۴۰ سال ۱؛ اقامت قبلی ۶ ماهه در آلمان ۱؛ همسر واجد شرایط ۱.",
          "**Points:** partial recognition 4; shortage occupation 1; two years' experience in the last 5 years 2, or five years in the last 7 years 3; German A2 1, B1 2, B2 3; English C1 1; under 35 2, or 35 to 40 1; earlier stay of 6 months in Germany 1; qualifying spouse 1.",
          "chance",
        ],
        work_rights: [
          "کار پاره‌وقت تا ۲۰ ساعت در هفته و کار آزمایشی تا دو هفته برای هر کارفرما مجاز است.",
          "Part-time work of up to 20 hours a week is allowed, and job trials of up to two weeks per employer.",
          "chance",
        ],
        renewal: [
          "اگر پیشنهاد کار مشخص داشته باشید ولی هنوز اقامت عادی ممکن نباشد، تمدید تا دو سال ممکن است.",
          "If you have a concrete job offer but cannot yet get a regular permit, it may be extended by up to two years.",
          "chance",
        ],
      },
      requirements: [
        { type: "eligibility", code: "qualification", text: ["مدرکی که در کشور محل تحصیل رسماً شناخته‌شده باشد", "Qualification recognised by the state where it was obtained"], source: "chance" },
        { type: "language", code: "language", text: ["آلمانی سطح A1 یا انگلیسی سطح B2 در مسیر امتیازی", "German at level A1 or English at level B2 for the points option"], source: "chance" },
        { type: "financial", code: "funds", text: ["حساب مسدود با دست‌کم ۱٬۰۹۱ یورو خالص در ماه (رقم ۲۰۲۶) یا تعهدنامه", "Blocked account with at least €1,091 net a month (2026 figure) or a declaration of commitment"], source: "chance" },
      ],
      fees: [{ label: ["ویزای ملی، بزرگسال (نقدی به یورو)", "National visa, adult (cash in euros)"], amount: "75", currency: "EUR", source: "fees" }],
      reviewerNotes: ["Confirm the 2027 monthly funds amount."],
    },
    {
      slug: "study-visa",
      category: "study",
      officialName: "Visa for the purpose of studying",
      authority: 0,
      sections: {
        overview: [
          "برای کسانی که از یک دانشگاه شناخته‌شدهٔ آلمان پذیرش دارند. باید هزینهٔ زندگی کل دوره را نشان دهید.",
          "For people admitted to a state-recognised university in Germany. You must show you can cover living costs for the programme.",
          "study",
        ],
        processing: [
          "ساکنان ایران از راه سفارت تهران اقدام می‌کنند. متقاضیان ثبت‌شده در فهرست انتظار از ۱۵ ژوئیهٔ ۲۰۲۶ از TLScontact وقت می‌گیرند.",
          "Residents of Iran apply through the Embassy in Tehran. Applicants registered on the waiting list since 15 July 2026 get appointments from TLScontact.",
          "restricted",
        ],
        work_rights: [
          "کار دانشجویی تا ۱۴۰ روز کامل یا ۲۸۰ نیم‌روز در سال، یا تا ۲۰ ساعت در هفته مجاز است.",
          "Students may work up to 140 full days or 280 half days a year, or up to 20 hours a week.",
          "study",
        ],
      },
      requirements: [
        { type: "eligibility", code: "admission", text: ["پذیرش از دانشگاه مورد تأیید دولت", "Admission to a state-recognised higher education institution"], source: "study" },
        { type: "financial", code: "blocked_account", text: ["حساب مسدود با دست‌کم ۱۱٬۹۰۴ یورو (رقم ۲۰۲۶)، بورس یا تعهدنامه", "Blocked account with at least €11,904 (2026 figure), a scholarship or a declaration of commitment"], source: "study" },
        { type: "language", code: "language", text: ["مدرک زبان در برخی دوره‌ها، معمولاً سطح B2", "Language certificate for some programmes, usually level B2"], source: "study" },
      ],
      fees: [{ label: ["ویزای ملی، بزرگسال (نقدی به یورو)", "National visa, adult (cash in euros)"], amount: "75", currency: "EUR", source: "fees" }],
      reviewerNotes: ["Confirm the 2027 blocked-account amount."],
    },
    {
      slug: "spouse-reunification",
      category: "family",
      officialName: "Visa for joining a foreign spouse (Ehegattennachzug)",
      authority: 0,
      sections: {
        overview: [
          "برای همسر کسی که با اجازهٔ اقامت در آلمان زندگی می‌کند. نوبت‌های سفارت تهران به ترتیب ثبت‌نام است و پرونده از راه دفتر IOM FAP در استانبول پیش می‌رود.",
          "For the spouse of a foreign national living in Germany with a residence permit. The Embassy in Tehran gives appointments in the order of registration, and cases go through the IOM FAP office in Istanbul.",
          "spouse",
          "restricted",
        ],
        documents: [
          "**مدارک اصلی:** گذرنامهٔ امضاشده با دست‌کم یک سال اعتبار، دو عکس بیومتریک، فرم VIDEX، شناسنامه و عقدنامه با ترجمهٔ رسمی، کپی گذرنامه و اجازهٔ اقامت همسر، گواهی محل سکونت او (حداکثر ۶ ماه قدمت) و مدرک آلمانی A1. اگر ازدواج قبلی بوده، طلاق‌نامه یا گواهی فوت همهٔ آنها لازم است.",
          "**Main documents:** a signed passport valid for at least one more year, two biometric photos, the VIDEX form, birth certificate (shenasnameh) and marriage certificate with official translations, copies of your spouse's passport and residence permit, their registration certificate no older than 6 months, and a German A1 certificate. If there were earlier marriages, divorce or death certificates for all of them.",
          "spouse",
        ],
      },
      requirements: [
        { type: "language", code: "german_a1", text: ["مدرک زبان آلمانی سطح A1 (استثناهایی هست)", "German certificate at level A1 (there are exceptions)"], source: "spouse" },
        { type: "document", code: "marriage_certificate", text: ["اصل عقدنامه و ترجمهٔ رسمی تأییدشده. برای عقد وکالتی، اصل وکالت‌نامه هم لازم است", "Original marriage certificate and legalised translation. For a proxy marriage, also the original power of attorney"], source: "spouse" },
        { type: "document", code: "passport", text: ["گذرنامهٔ امضاشده با دست‌کم یک سال اعتبار", "Signed passport valid for at least one more year"], source: "spouse" },
      ],
      fees: [
        { label: ["ویزای ملی، بزرگسال (نقدی به یورو)", "National visa, adult (cash in euros)"], amount: "75", currency: "EUR", source: "spouse" },
        { label: ["ویزای ملی، فرزند (نقدی به یورو)", "National visa, child (cash in euros)"], amount: "40", currency: "EUR", source: "spouse", appliesTo: "child" },
      ],
      reviewerNotes: ["The Embassy's fee page says adults are 12 and over, but this page says 18 and over. Confirm which one applies."],
    },
    {
      slug: "self-employment",
      category: "business_investment",
      officialName: "Visa for self-employment (Section 21 AufenthG)",
      authority: 0,
      sections: {
        overview: [
          "برای راه‌اندازی کسب‌وکار یا کار آزاد در حرفه‌های مستقل. برای کسب‌وکار باید منفعت اقتصادی یا نیاز منطقه‌ای، اثر مثبت بر اقتصاد و تأمین مالی نشان داده شود.",
          "For setting up a business or freelancing in a liberal profession. A business must show economic interest or regional demand, a positive effect on the economy and secured funding.",
          "self",
        ],
      },
      requirements: [
        { type: "document", code: "business_plan", text: ["طرح کسب‌وکار با نشان دادن منفعت اقتصادی یا نیاز منطقه‌ای", "Business plan showing economic interest or regional demand"], source: "self" },
        { type: "financial", code: "funding", text: ["سرمایهٔ شخصی یا وام تأییدشده", "Own capital or an approved loan"], source: "self" },
        { type: "financial", code: "pension", text: ["برای افراد بالای ۴۵ سال: پوشش بازنشستگی کافی", "For people over 45: adequate pension provision"], source: "self" },
      ],
      fees: [{ label: ["ویزای ملی، بزرگسال (نقدی به یورو)", "National visa, adult (cash in euros)"], amount: "75", currency: "EUR", source: "fees" }],
      reviewerNotes: ["Confirm whether the Embassy in Tehran currently accepts self-employment applications."],
    },
  ],
};
