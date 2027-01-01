import type { CountryDraft } from "./types";

const HA = "Australian Department of Home Affairs";
const STUDY = "Study Australia (Austrade)";

export const AU: CountryDraft = {
  iso: "AU",
  intro: [
    "استرالیا برای بازدید، تحصیل، کار ماهرانه و خانواده ویزاهای جداگانه دارد. در سال ۲۰۲۶ برای دارندگان ویزای بازدید با گذرنامهٔ ایرانی محدودیت ورود اعمال شد.",
    "Australia has separate visas for visits, study, skilled work and family. In 2026 it restricted entry for visitor visa holders with Iranian passports.",
    "restriction",
  ],
  iranians: [
    [
      "از **۲۶ مارس ۲۰۲۶** به مدت شش ماه، دارندگان ویزای بازدید (زیرگروه ۶۰۰) با گذرنامهٔ ایرانی که خارج از استرالیا بودند اجازهٔ ورود نداشتند. همسر، شریک و فرزند وابستهٔ شهروند یا مقیم دائم، پدر یا مادر کودک زیر ۱۸ سال در استرالیا و دارندگان گواهی سفر مجاز معاف بودند.",
      "From **26 March 2026** for six months, visitor visa (subclass 600) holders with Iranian passports who were outside Australia could not enter. Spouses, partners and dependent children of citizens or permanent residents, parents of a child under 18 in Australia, and holders of a Permitted Travel Certificate were exempt.",
      "restriction",
    ],
    [
      "**وضعیت کنونی باید تأیید شود.** دورهٔ شش‌ماهه در سپتامبر ۲۰۲۶ به پایان می‌رسید، ولی سند رسمی پایان یا تمدید آن یافت نشد. پیش از خرید بلیت، صفحهٔ وزارت کشور استرالیا را ببینید.",
      "**The current position must be confirmed.** The six months were due to end in September 2026, but no official notice of its end or extension was found. Check the Department of Home Affairs page before you buy a ticket.",
      "determination",
      "restriction",
    ],
  ],
  authorities: [{ name: ["وزارت کشور استرالیا (مهاجرت)", "Department of Home Affairs"], url: "https://immi.homeaffairs.gov.au/" }],
  sources: {
    restriction: { type: "government_guidance", title: "Temporary travel restrictions for visitor visa holders with Iranian passports", url: "https://www.studyaustralia.gov.au/en/tools-and-resources/news/temporary-travel-restrictions-for-visitor-visa-holders-with-iran", publisher: STUDY, checked: "2026-04-02", recheck: "the page is from April 2026; confirm whether the restriction ended, was extended or was replaced" },
    determination: { type: "government_guidance", title: "Arrival control determination", url: "https://www.homeaffairs.gov.au/help-and-support/arrival-control-determination", publisher: HA, checked: "2027-01-01", recheck: "the copy read had no date" },
    visitor: { type: "government_guidance", title: "Visitor visa (subclass 600)", url: "https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/visitor-600", publisher: HA, checked: "2027-01-01", recheck: "only the length of stay could be read; add the charge and conditions" },
    student: { type: "government_guidance", title: "Student visa (subclass 500)", url: "https://www.studyaustralia.gov.au/en/plan-your-move/your-guide-to-visas/student-visa-subclass-500", publisher: STUDY, checked: "2027-01-01" },
    studentlaw: { type: "legislation", title: "Explanatory statement F2026L00874: visa application charges from 1 July 2026", url: "https://www.legislation.gov.au/F2026L00874/asmade/2026-06-25/es/original/pdf", publisher: "Federal Register of Legislation", checked: "2026-12-31" },
  },
  routes: [
    {
      slug: "visitor-600",
      category: "visitor",
      officialName: "Visitor visa (subclass 600)",
      authority: 0,
      sections: {
        overview: [
          "برای گردشگری یا دیدار خانواده به مدت ۳، ۶ یا ۱۲ ماه. ایرانیان باید پیش از اقدام، محدودیت ورود سال ۲۰۲۶ را بررسی کنند.",
          "For tourism or visiting family for 3, 6 or 12 months. Iranian citizens must check the 2026 entry restriction before applying.",
          "visitor",
          "restriction",
        ],
      },
      requirements: [{ type: "eligibility", code: "entry_restriction", text: ["نبودن محدودیت ورود فعال یا داشتن معافیت", "No entry restriction in force, or an exemption from it"], source: "restriction" }],
      fees: [],
    },
    {
      slug: "student-500",
      category: "study",
      officialName: "Student visa (subclass 500)",
      authority: 0,
      sections: {
        overview: [
          "برای تحصیل تمام‌وقت در دورهٔ ثبت‌شده. داشتن بیمهٔ درمانی دانشجویی (OSHC) در بیشتر موارد لازم است. قوانین درخواست از ۲ اکتبر ۲۰۲۶ تغییر کرده است.",
          "For full-time study in a registered course. Overseas Student Health Cover (OSHC) is needed in most cases. Application rules changed on 2 October 2026.",
          "student",
        ],
        work_rights: [
          "در زمان کلاس‌ها تا ۴۸ ساعت در هر دو هفته، و در تعطیلات رسمی دوره بدون سقف. دانشجویان ارشد پژوهشی و دکترا پس از شروع دوره سقف ندارند.",
          "Up to 48 hours a fortnight in term, with no limit in scheduled breaks. Master's by research and doctoral students have no limit once their course starts.",
          "student",
        ],
        family: ["همراهی خانواده فقط با شرایط خاص ممکن است و پس از صدور ویزا نمی‌توان کسی را افزود.", "Family can be included only if an exemption applies, and cannot be added after the visa is granted.", "student"],
      },
      requirements: [
        { type: "health", code: "oshc", text: ["بیمهٔ درمانی دانشجویی (OSHC) برای کل اقامت", "Overseas Student Health Cover for the whole stay"], source: "student" },
        { type: "financial", code: "funds", text: ["مدرک توان مالی (مبلغ روز را از وزارت کشور بگیرید)", "Evidence of funds (check the current amount with Home Affairs)"], source: "student" },
      ],
      fees: [
        { label: ["متقاضی اصلی", "Main applicant"], amount: "2500", currency: "AUD", source: "studentlaw", from: "2026-07-01" },
        { label: ["همراه ۱۸ سال به بالا", "Additional applicant aged 18 or over"], amount: "1530", currency: "AUD", source: "studentlaw", from: "2026-07-01", appliesTo: "partner" },
        { label: ["همراه زیر ۱۸ سال", "Additional applicant under 18"], amount: "500", currency: "AUD", source: "studentlaw", from: "2026-07-01", appliesTo: "child" },
      ],
      reviewerNotes: ["Add the financial capacity amount and English scores from Home Affairs: the official page would not load its content."],
    },
  ],
  openQuestions: [
    "Skilled (189, 190, 482), partner and other visa charges: Home Affairs pages loaded without content, so nothing was written about them.",
    "News reports say visitor visas for Iranians were still being refused in December 2026. No official source was found, so it is not stated as fact.",
  ],
};
