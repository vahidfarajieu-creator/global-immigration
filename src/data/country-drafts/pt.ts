import type { CountryDraft } from "./types";

const MNE = "Portuguese Ministry of Foreign Affairs";

export const PT: CountryDraft = {
  iso: "PT",
  intro: [
    "پرتغال ویزای شنگن، ویزای اقامت موقت (تا یک سال) و ویزای اقامت دارد. ویزای اقامت دو بار ورود در چهار ماه می‌دهد و پس از ورود، کارت اقامت از سازمان AIMA گرفته می‌شود.",
    "Portugal has Schengen visas, temporary stay visas (up to one year) and residence visas. A residence visa allows two entries within four months, and the residence permit is then issued by AIMA in Portugal.",
    "types",
  ],
  iranians: [
    [
      "سفارت پرتغال در تهران از **۱ ژوئیهٔ ۲۰۲۶** دوباره باز شده است.",
      "The Portuguese Embassy in Tehran reopened on **1 July 2026**.",
      "iran",
    ],
    [
      "**ویزای جست‌وجوی کار** برای نیروی متخصص اکنون متوقف است. به کسی که وعدهٔ این ویزا را می‌دهد پول ندهید.",
      "**The job seeker visa** for skilled work is currently suspended. Do not pay anyone who promises it.",
      "types",
    ],
    [
      "گواهی سوءپیشینه نباید بیش از ۹۰ روز قدمت داشته باشد، پس آن را نزدیک به روز درخواست بگیرید.",
      "The criminal record certificate must be no more than 90 days old, so get it close to the day you apply.",
      "residency",
    ],
  ],
  authorities: [
    { name: ["پرتال ویزای وزارت خارجهٔ پرتغال", "Visa portal of the Portuguese Ministry of Foreign Affairs"], url: "https://vistos.mne.gov.pt/en/" },
    { name: ["سازمان ادغام، مهاجرت و پناهندگی (AIMA)", "Agency for Integration, Migration and Asylum (AIMA)"], url: "https://aima.gov.pt/pt" },
  ],
  sources: {
    iran: { type: "government_guidance", title: "Conselhos aos viajantes: Irão", url: "https://portaldascomunidades.mne.gov.pt/pt/vai-viajar/conselhos-aos-viajantes/asia/irao", publisher: MNE, checked: "2026-11-02", recheck: "travel advice may have changed since November 2026" },
    types: { type: "government_guidance", title: "National visas: type of visa", url: "https://vistos.mne.gov.pt/en/national-visas/general-information/type-of-visa", publisher: MNE, checked: "2027-01-01" },
    fees: { type: "government_fee_table", title: "National visas: fees", url: "https://vistos.mne.gov.pt/en/national-visas/general-information/fees", publisher: MNE, checked: "2027-01-01" },
    residency: { type: "government_guidance", title: "Necessary documentation: residency", url: "https://vistos.mne.gov.pt/en/national-visas/necessary-documentation/residency", publisher: MNE, checked: "2027-01-01" },
    means: { type: "government_guidance", title: "Necessary documentation: means of subsistence", url: "https://vistos.mne.gov.pt/en/national-visas/necessary-documentation/means-of-subsistence", publisher: MNE, checked: "2027-01-01", recheck: "the page gives the 2026 reference amount; check the 2027 amount" },
    euvisa: { type: "government_guidance", title: "Applying for a Schengen visa", url: "https://home-affairs.ec.europa.eu/policies/schengen/visa-policy/applying-schengen-visa_en", publisher: "European Commission", checked: "2026-12-30" },
  },
  routes: [
    {
      slug: "schengen-visa",
      category: "visitor",
      officialName: "Schengen visa (type C)",
      authority: 0,
      sections: {
        overview: ["برای سفر تا ۹۰ روز در هر ۱۸۰ روز، وقتی پرتغال مقصد اصلی است.", "For trips of up to 90 days in any 180 days, when Portugal is the main destination.", "euvisa"],
        processing: ["تصمیم معمولاً ۱۵ روز و در موارد خاص تا ۴۵ روز زمان می‌برد. از ۶ ماه تا ۱۵ روز پیش از سفر می‌توان درخواست داد.", "A decision normally takes 15 days and up to 45 in some cases. You can apply from 6 months to 15 days before travel.", "euvisa"],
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
      reviewerNotes: ["Confirm that the Embassy in Tehran currently accepts Schengen applications."],
    },
    {
      slug: "residence-visa-passive-income",
      category: "other",
      officialName: "Residence visa: retirement or own income (D7)",
      authority: 0,
      sections: {
        overview: [
          "برای بازنشستگان و کسانی که با درآمد خود زندگی می‌کنند. با این ویزا وارد پرتغال می‌شوید و سپس کارت اقامت می‌گیرید.",
          "For retired people and those living on their own income. You enter Portugal with this visa and then get a residence permit.",
          "residency",
          "types",
        ],
        family: [
          "توان مالی برای نفر اول ۹۲۰ یورو در ماه است. برای بزرگسال دوم ۵۰ درصد و برای هر فرزند ۳۰ درصد افزوده می‌شود (مبنای ۲۰۲۶).",
          "The first adult needs €920 a month. A second adult adds 50% and each child 30% (2026 basis).",
          "means",
        ],
      },
      requirements: [
        { type: "financial", code: "means", text: ["۹۲۰ یورو در ماه برای متقاضی اصلی (رقم ۲۰۲۶)", "€920 a month for the main applicant (2026 figure)"], source: "means" },
        { type: "document", code: "passport", text: ["گذرنامه با اعتبار دست‌کم ۳ ماه پس از بازگشت", "Passport valid for at least 3 months after return"], source: "residency" },
        { type: "character", code: "criminal_record", text: ["گواهی سوءپیشینه با حداکثر ۹۰ روز قدمت", "Criminal record certificate no more than 90 days old"], source: "residency" },
        { type: "health", code: "insurance", text: ["بیمهٔ مسافرتی", "Travel insurance"], source: "residency" },
      ],
      fees: [{ label: ["ویزای ملی", "National visa"], amount: "110", currency: "EUR", source: "fees" }],
    },
    {
      slug: "residence-visa-work",
      category: "work",
      officialName: "Residence visa: employment, highly qualified work or remote work",
      authority: 0,
      sections: {
        overview: [
          "برای کار با قرارداد در پرتغال، فعالیت بسیار تخصصی یا کار از راه دور برای کارفرمای خارجی (کوچ‌گردان دیجیتال).",
          "For work with a contract in Portugal, highly qualified activity, or remote work for an employer abroad (digital nomads).",
          "residency",
        ],
      },
      requirements: [
        { type: "document", code: "contract", text: ["مدرک هدف اقامت، مانند قرارداد یا پیشنهاد کار", "Proof of the purpose of stay, such as a contract or job offer"], source: "residency" },
        { type: "financial", code: "means", text: ["توان مالی، دست‌کم ۹۲۰ یورو در ماه (رقم ۲۰۲۶)", "Means of subsistence of at least €920 a month (2026 figure)"], source: "means" },
        { type: "character", code: "criminal_record", text: ["گواهی سوءپیشینه با حداکثر ۹۰ روز قدمت", "Criminal record certificate no more than 90 days old"], source: "residency" },
      ],
      fees: [{ label: ["ویزای ملی", "National visa"], amount: "110", currency: "EUR", source: "fees" }],
      reviewerNotes: ["Add the higher income needed for digital nomads: the official page that was read does not state it."],
    },
    {
      slug: "residence-visa-entrepreneur",
      category: "business_investment",
      officialName: "Residence visa: independent work or entrepreneurs",
      authority: 0,
      sections: {
        overview: ["برای کار مستقل یا راه‌اندازی کسب‌وکار در پرتغال.", "For independent work or starting a business in Portugal.", "residency"],
      },
      requirements: [
        { type: "document", code: "activity", text: ["مدرک فعالیت مستقل یا سرمایه‌گذاری", "Proof of the independent activity or investment"], source: "residency" },
        { type: "financial", code: "means", text: ["توان مالی، دست‌کم ۹۲۰ یورو در ماه (رقم ۲۰۲۶)", "Means of subsistence of at least €920 a month (2026 figure)"], source: "means" },
      ],
      fees: [{ label: ["ویزای ملی", "National visa"], amount: "110", currency: "EUR", source: "fees" }],
      reviewerNotes: ["Check how EU sanctions on Iran affect moving business funds before this route is published."],
    },
    {
      slug: "residence-visa-study",
      category: "study",
      officialName: "Residence visa: study, research or exchange",
      authority: 0,
      sections: {
        overview: ["برای تحصیل، پژوهش یا تبادل دانشجویی بیش از یک سال. برای دورهٔ کوتاه‌تر ویزای اقامت موقت به کار می‌رود.", "For study, research or student exchange of more than one year. Shorter courses use the temporary stay visa.", "residency", "types"],
      },
      requirements: [
        { type: "eligibility", code: "admission", text: ["پذیرش از مؤسسهٔ آموزشی یا پژوهشی", "Admission to an educational or research institution"], source: "residency" },
        { type: "financial", code: "means", text: ["توان مالی، دست‌کم ۹۲۰ یورو در ماه (رقم ۲۰۲۶)", "Means of subsistence of at least €920 a month (2026 figure)"], source: "means" },
      ],
      fees: [{ label: ["ویزای ملی", "National visa"], amount: "110", currency: "EUR", source: "fees" }],
    },
    {
      slug: "residence-visa-family",
      category: "family",
      officialName: "Residence visa: family reunification",
      authority: 0,
      sections: {
        overview: ["برای پیوستن به عضو خانواده‌ای که در پرتغال اقامت دارد.", "For joining a family member who lives in Portugal with a residence permit.", "residency"],
      },
      requirements: [{ type: "financial", code: "means", text: ["توان مالی: ۵۰ درصد ۹۲۰ یورو برای هر بزرگسال دیگر و ۳۰ درصد برای هر فرزند (رقم ۲۰۲۶)", "Means: 50% of €920 for each further adult and 30% for each child (2026 figure)"], source: "means" }],
      fees: [{ label: ["ویزای ملی", "National visa"], amount: "110", currency: "EUR", source: "fees" }],
      reviewerNotes: ["Confirm the waiting period and AIMA's prior approval, which the pages read do not describe."],
    },
  ],
};
