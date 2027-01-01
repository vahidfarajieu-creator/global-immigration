import type { CountryDraft } from "./types";

const ICA = "Immigration & Checkpoints Authority (ICA)";
const MOM = "Singapore Ministry of Manpower (MOM)";

export const SG: CountryDraft = {
  iso: "SG",
  intro: [
    "سنگاپور برای ورود ایرانیان ویزا می‌خواهد. برای کار و تحصیل، کارفرما یا دانشگاه نقش اصلی را دارد و مجوز پیش از سفر صادر می‌شود.",
    "Singapore requires a visa for Iranian visitors. For work and study, the employer or university plays the main part and the pass is approved before you travel.",
    "iran",
    "ep",
  ],
  iranians: [
    [
      "ادارهٔ مهاجرت سنگاپور برای ایران صفحهٔ جداگانه دارد: ایرانیان پیش از سفر به ویزا نیاز دارند.",
      "Singapore's immigration authority has a separate page for Iran: Iranians need a visa before they travel.",
      "iran",
    ],
    [
      "معمولاً یک آشنای محلی باید نامهٔ معرفی (فرم V39A) بدهد: شهروند یا مقیم دائم سنگاپور با دست‌کم ۲۱ سال و حساب Singpass، یا شرکت ثبت‌شده. اگر ندارید، ممکن است نامهٔ سفارت ایران پذیرفته شود.",
      "A local contact normally gives a Letter of Introduction (Form V39A): a Singapore citizen or permanent resident aged 21 or over with Singpass, or a registered business. If you have none, a letter from the Iranian Embassy may be accepted.",
      "iran",
    ],
  ],
  authorities: [
    { name: ["ادارهٔ مهاجرت و مرزبانی سنگاپور (ICA)", "Immigration & Checkpoints Authority (ICA)"], url: "https://www.ica.gov.sg/" },
    { name: ["وزارت نیروی انسانی سنگاپور (MOM)", "Ministry of Manpower (MOM)"], url: "https://www.mom.gov.sg/" },
  ],
  sources: {
    iran: { type: "government_guidance", title: "Entry visa to Singapore: Iran", url: "https://www.ica.gov.sg/enter-transit-depart/entering-singapore/visa_requirements/visa-detail-page/iran", publisher: ICA, checked: "2027-01-01" },
    ep: { type: "government_guidance", title: "Employment Pass", url: "https://www.mom.gov.sg/passes-and-permits/employment-pass", publisher: MOM, checked: "2027-01-01", recheck: "the copy read had no date; confirm the salary for 2027" },
    compass: { type: "government_guidance", title: "Eligibility for Employment Pass", url: "https://www.mom.gov.sg/passes-and-permits/employment-pass/eligibility", publisher: MOM, checked: "2027-01-01", recheck: "the copy read had no date" },
    dependant: { type: "government_guidance", title: "Eligibility for Dependant's Pass", url: "https://www.mom.gov.sg/passes-and-permits/dependants-pass/eligibility", publisher: MOM, checked: "2027-01-01", recheck: "the copy read had no date" },
    student: { type: "government_guidance", title: "Student's Pass: Institutes of Higher Learning", url: "https://www.ica.gov.sg/reside/STP/apply/ihl", publisher: ICA, checked: "2027-01-01" },
  },
  routes: [
    {
      slug: "entry-visa",
      category: "visitor",
      officialName: "Entry visa for Iranian nationals",
      authority: 0,
      sections: {
        overview: ["برای سفر کوتاه. درخواست با فرم 14A و نامهٔ معرفی محلی ثبت می‌شود.", "For short visits. You apply with Form 14A and a local Letter of Introduction.", "iran"],
      },
      requirements: [
        { type: "document", code: "form_14a", text: ["فرم 14A و عکس", "Form 14A and a photo"], source: "iran" },
        { type: "document", code: "passport", text: ["گذرنامه با اعتبار دست‌کم ۶ ماه", "Passport valid for at least 6 months"], source: "iran" },
        { type: "document", code: "introduction_letter", text: ["نامهٔ معرفی (فرم V39A)", "Letter of Introduction (Form V39A)"], source: "iran" },
      ],
      fees: [],
      reviewerNotes: ["Add the visa fee and processing time: the page that was read does not show them."],
    },
    {
      slug: "employment-pass",
      category: "work",
      officialName: "Employment Pass (EP)",
      authority: 1,
      sections: {
        overview: [
          "برای مدیران، متخصصان و نیروی فنی با حقوق ماهانهٔ دست‌کم ۶٬۰۰۰ دلار سنگاپور. کارفرما باید نخست شغل را آگهی کند و خودش درخواست می‌دهد.",
          "For managers, professionals and technicians earning at least SGD 6,000 a month. The employer must first advertise the job, and the employer makes the application.",
          "ep",
          "compass",
        ],
        eligibility: [
          "متقاضی باید در نظام امتیازی COMPASS دست‌کم ۴۰ امتیاز بگیرد. امتیاز از حقوق، مدرک تحصیلی، تنوع ملیت‌ها در شرکت و سهم کارکنان محلی به دست می‌آید.",
          "You need at least 40 points in the COMPASS system. Points come from salary, qualifications, nationality diversity in the company and its share of local staff.",
          "compass",
        ],
      },
      requirements: [
        { type: "financial", code: "salary", text: ["حقوق ماهانهٔ دست‌کم ۶٬۰۰۰ دلار سنگاپور", "Monthly salary of at least SGD 6,000"], source: "ep" },
        { type: "eligibility", code: "compass", text: ["دست‌کم ۴۰ امتیاز COMPASS", "At least 40 COMPASS points"], source: "compass" },
      ],
      fees: [],
      reviewerNotes: ["Add the pass fees and its length."],
    },
    {
      slug: "students-pass",
      category: "study",
      officialName: "Student's Pass (Institutes of Higher Learning)",
      authority: 0,
      sections: {
        overview: ["برای دانشجوی تمام‌وقت در مؤسسهٔ آموزش عالی مورد تأیید.", "For full-time students at an approved Institute of Higher Learning.", "student"],
        processing: [
          "۲ تا ۳ ماه پیش از شروع دوره آنلاین درخواست دهید و تا پایان بررسی بیرون از سنگاپور بمانید. بررسی برای کسانی که ویزا لازم دارند تا ۲ هفته طول می‌کشد.",
          "Apply online 2 to 3 months before the course starts, and stay outside Singapore while it is processed. Processing takes up to 2 weeks for people who need a visa.",
          "student",
        ],
      },
      requirements: [
        { type: "eligibility", code: "admission", text: ["ثبت‌نام تمام‌وقت در مؤسسهٔ مورد تأیید", "Full-time enrolment at an approved institution"], source: "student" },
        { type: "document", code: "documents", text: ["صفحهٔ مشخصات گذرنامه، شناسنامه، عکس جدید و ترجمهٔ رسمی مدارک غیرانگلیسی", "Passport details page, birth certificate, recent photo and official translations of documents not in English"], source: "student" },
      ],
      fees: [{ label: ["هزینهٔ درخواست", "Application fee"], amount: "45", currency: "SGD", source: "student" }],
    },
    {
      slug: "dependants-pass",
      category: "family",
      officialName: "Dependant's Pass",
      authority: 1,
      sections: {
        overview: [
          "برای همسر قانونی و فرزندان مجرد زیر ۲۱ سال کسی که با مجوز کار در سنگاپور زندگی می‌کند. حقوق خود حامی حساب می‌شود، نه درآمد مشترک خانواده.",
          "For the legally married spouse and unmarried children under 21 of a work pass holder in Singapore. Only the sponsor's own salary counts, not the household income.",
          "dependant",
        ],
      },
      requirements: [{ type: "financial", code: "salary", text: ["حقوق ثابت ماهانهٔ حامی: دست‌کم ۶٬۰۰۰ دلار سنگاپور", "Sponsor's fixed monthly salary of at least SGD 6,000"], source: "dependant" }],
      fees: [],
      reviewerNotes: ["Add the pass fees."],
    },
  ],
  openQuestions: ["EntrePass and permanent residence: not written, their pages were not read."],
};
