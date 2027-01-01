import type { CountryDraft } from "./types";

const EMB = "Embassy of Spain in Tehran";
const BASE = "https://www.exteriores.gob.es/Embajadas/teheran";

export const ES: CountryDraft = {
  iso: "ES",
  intro: [
    "اسپانیا ویزای شنگن، تحصیل، اقامت بدون کار (تمکن مالی)، کار و خانواده دارد. درخواست ایرانیان مقیم ایران در حوزهٔ سفارت اسپانیا در تهران است.",
    "Spain has Schengen, study, non-working residence, work and family visas. Residents of Iran apply within the consular area of the Spanish Embassy in Tehran.",
    "contact",
  ],
  iranians: [
    [
      "مرجع درخواست برای ساکنان ایران سفارت اسپانیا در تهران است. وقت سفارت با ایمیل گرفته می‌شود و سفارت یکشنبه تا پنجشنبه کار می‌کند.",
      "The Spanish Embassy in Tehran is responsible for residents of Iran. Embassy appointments are made by email and it works Sunday to Thursday.",
      "contact",
    ],
    [
      "صفحهٔ ویزای تحصیلی سفارت، مرکز BLS تهران را محل تحویل مدارک اعلام می‌کند، ولی سایت سفارت هم اطلاعیهٔ «توقف خدمات مشتریان» دارد و هم اطلاعیهٔ «ادامهٔ بی‌وقفهٔ خدمات ویزا». **پیش از هر پرداختی وضعیت فعلی را از سفارت بپرسید.**",
      "The Embassy's study visa page names the BLS centre in Tehran as the place to apply, but the Embassy's site lists both a “Customer service suspended” notice and one saying visa service continues uninterrupted. **Ask the Embassy about the current situation before you pay anything.**",
      "study",
      "hqw",
    ],
  ],
  authorities: [{ name: ["سفارت اسپانیا در تهران", "Embassy of Spain in Tehran"], url: `${BASE}/en/Paginas/index.aspx` }],
  sources: {
    contact: { type: "government_guidance", title: "Horarios, localización y contacto", url: `${BASE}/es/Embajada/Paginas/Horarios,-Localizaci%C3%B3n-y-Contacto.aspx`, publisher: EMB, checked: "2026-12-30" },
    prices: { type: "government_fee_table", title: "Consular price list, 1 January 2026", url: `${BASE}/en/Embajada/PublishingImages/Paginas/tasas-consulares/2026.01.01-Listado_de_Precios.pdf`, publisher: EMB, checked: "2027-01-01", recheck: "this is the 2026 list; look for the 2027 list" },
    euvisa: { type: "government_guidance", title: "Applying for a Schengen visa", url: "https://home-affairs.ec.europa.eu/policies/schengen/visa-policy/applying-schengen-visa_en", publisher: "European Commission", checked: "2026-12-30" },
    study: { type: "government_guidance", title: "Study visa", url: `${BASE}/en/ServiciosConsulares/Paginas/Consular/Visado-de-estudios.aspx`, publisher: EMB, checked: "2026-12-30", recheck: "open the linked notice “Customer service suspended” and confirm whether BLS Tehran is working" },
    hqw: { type: "government_guidance", title: "Visa for highly qualified workers and for intra-company transfers", url: `${BASE}/en/ServiciosConsulares/Paginas/Consular/Visado-para-trabajador-altamente-cualificado-y-para-traslado-intraempresarial.aspx`, publisher: EMB, checked: "2026-12-28", recheck: "confirm whether BLS Tehran is working: the page lists two notices that contradict each other" },
    family: { type: "government_guidance", title: "General scheme for the family reunification visa", url: `${BASE}/en/ServiciosConsulares/Paginas/Consular/Visado-de-reagrupacion-familiar-en-regimen-general.aspx`, publisher: EMB, checked: "2027-01-01", recheck: "the copy read had no date; confirm whether BLS Tehran is working" },
    nlv: { type: "government_guidance", title: "Non-working residence visa", url: `${BASE}/en/ServiciosConsulares/Paginas/Consular/Visado-de-residencia-no-lucrativa.aspx`, publisher: EMB, checked: "2027-01-01", recheck: "the copy read had no date" },
  },
  routes: [
    {
      slug: "schengen-visa",
      category: "visitor",
      officialName: "Schengen visa (type C)",
      authority: 0,
      sections: {
        overview: ["برای سفر تا ۹۰ روز در هر ۱۸۰ روز، وقتی اسپانیا مقصد اصلی است.", "For trips of up to 90 days in any 180 days, when Spain is the main destination.", "euvisa"],
        processing: ["تصمیم معمولاً ۱۵ روز و در موارد خاص تا ۴۵ روز زمان می‌برد. پیش از اقدام، باز بودن مرکز پذیرش در تهران را بپرسید.", "A decision normally takes 15 days and up to 45 in some cases. Ask whether the application centre in Tehran is open before you apply.", "euvisa", "study"],
      },
      requirements: [
        { type: "document", code: "passport", text: ["گذرنامه با اعتبار دست‌کم ۳ ماه پس از خروج", "Passport valid for at least 3 months after departure"], source: "euvisa" },
        { type: "health", code: "insurance", text: ["بیمهٔ درمانی شامل اورژانس، بستری و بازگرداندن", "Medical insurance covering emergencies, hospital care and repatriation"], source: "euvisa" },
        { type: "financial", code: "means", text: ["مدارک هدف سفر، توان مالی، اقامت و بازگشت", "Proof of purpose, means, accommodation and return"], source: "euvisa" },
      ],
      fees: [
        { label: ["بزرگسال", "Adult"], amount: "90", currency: "EUR", source: "prices", from: "2026-01-01" },
        { label: ["کودک ۶ تا ۱۲ سال", "Child aged 6 to 12"], amount: "45", currency: "EUR", source: "prices", from: "2026-01-01", appliesTo: "child" },
      ],
    },
    {
      slug: "study-visa",
      category: "study",
      officialName: "Study visa (visado de estudios)",
      authority: 0,
      sections: {
        overview: ["برای تحصیل بیش از ۹۰ روز در مؤسسهٔ مجاز اسپانیا.", "For studies of more than 90 days at an authorised institution in Spain.", "study"],
        family: [
          "برای همراهی خانواده باید توان مالی بیشتری نشان داد: ۷۵ درصد IPREM برای نفر اول و ۵۰ درصد برای هر نفر دیگر.",
          "To bring family you must show more funds: 75% of IPREM for the first member and 50% for each other member.",
          "study",
        ],
      },
      requirements: [
        { type: "financial", code: "funds", text: ["۱۰۰ درصد شاخص IPREM در ماه", "100% of the IPREM index per month"], source: "study" },
        { type: "health", code: "insurance", text: ["بیمهٔ درمانی", "Health insurance"], source: "study" },
        { type: "character", code: "criminal_record", text: ["گواهی سوءپیشینه برای اقامت بیش از ۱۸۰ روز", "Criminal record certificate for stays over 180 days"], source: "study" },
        { type: "health", code: "medical_certificate", text: ["گواهی پزشکی برای اقامت بیش از ۱۸۰ روز", "Medical certificate for stays over 180 days"], source: "study" },
      ],
      fees: [{ label: ["ویزای تحصیلی", "Study visa"], amount: "80", currency: "EUR", source: "study" }],
      reviewerNotes: ["Add the current monthly IPREM amount in euros from an official source."],
    },
    {
      slug: "highly-qualified-worker",
      category: "work",
      officialName: "Visa for highly qualified workers and intra-company transfers",
      authority: 0,
      sections: {
        overview: [
          "برای مدیران ارشد، متخصصان بسیار ماهر، فارغ‌التحصیلان دانشگاه‌های معتبر و کسانی که درون یک گروه شرکتی جابه‌جا می‌شوند. نخست باید اجازهٔ اقامت از واحد شرکت‌های بزرگ در اسپانیا صادر شود.",
          "For senior managers, highly qualified professionals, graduates of prestigious universities and staff moving within a company group. A residence permit from Spain's Large Companies Unit must be issued first.",
          "hqw",
        ],
        processing: [
          "مهلت قانونی تصمیم ۱۰ روز است و اگر مصاحبه یا مدرک بیشتری لازم باشد تمدید می‌شود. ویزا را باید ظرف یک ماه پس از اعلام موافقت تحویل گرفت.",
          "The legal time limit for a decision is 10 days, longer if an interview or more documents are needed. Collect the visa within one month of the approval notice.",
          "hqw",
        ],
        family: [
          "همسر یا شریک زندگی، فرزندان وابسته و پدر و مادر تحت تکفل هم می‌توانند درخواست دهند.",
          "A spouse or partner, dependent children and dependent parents can also apply.",
          "hqw",
        ],
        appeals: ["پس از رد، یک ماه برای درخواست بازنگری و دو ماه برای شکایت به دادگاه عالی مادرید فرصت هست.", "After a refusal you have one month to ask for reconsideration, or two months to go to the High Court of Justice of Madrid.", "hqw"],
      },
      requirements: [
        { type: "document", code: "residence_permit", text: ["اجازهٔ اقامت از واحد شرکت‌های بزرگ و گروه‌های راهبردی", "Residence permit from the Large Companies and Strategic Groups Unit"], source: "hqw" },
        { type: "document", code: "passport", text: ["گذرنامه با اعتبار دست‌کم یک سال و دو صفحهٔ خالی", "Passport valid for at least 1 year with two blank pages"], source: "hqw" },
        { type: "character", code: "criminal_record", text: ["گواهی سوءپیشینهٔ ۵ سال گذشته با تأیید رسمی و ترجمهٔ اسپانیایی", "Criminal records for the last 5 years, legalised and translated into Spanish"], source: "hqw" },
      ],
      fees: [{ label: ["ویزای ملی", "National visa"], amount: "80", currency: "EUR", source: "hqw" }],
    },
    {
      slug: "family-reunification",
      category: "family",
      officialName: "Family reunification visa (reagrupación familiar, régimen general)",
      authority: 0,
      sections: {
        overview: [
          "برای همسر یا شریک زندگی، فرزندان زیر ۱۸ سال و پدر و مادر بالای ۶۵ سال تحت تکفل کسی که در اسپانیا اقامت قانونی دارد. این مسیر برای خانوادهٔ شهروندان اتحادیهٔ اروپا نیست.",
          "For the spouse or partner, children under 18 and dependent parents over 65 of a legal resident in Spain. This route is not for family members of EU citizens.",
          "family",
        ],
        processing: [
          "نخست در اسپانیا موافقت پیوستن خانواده صادر می‌شود. درخواست ویزا باید ظرف ۲ ماه پس از اعلام آن ثبت شود. تصمیم تا ۲ ماه طول می‌کشد و ویزا ۹۰ روز اعتبار دارد.",
          "Spain first approves the reunification. The visa must be requested within 2 months of that notice. A decision takes up to 2 months and the visa is valid for 90 days.",
          "family",
        ],
      },
      requirements: [
        { type: "document", code: "permit", text: ["اصل و کپی موافقت اولیهٔ پیوستن خانواده و کپی کارت اقامت حامی", "Original and copy of the initial reunification permit, and a copy of the sponsor's residence card"], source: "family" },
        { type: "document", code: "relationship", text: ["مدرک رابطهٔ خانوادگی با تأیید رسمی و ترجمهٔ اسپانیایی", "Proof of relationship, legalised and translated into Spanish"], source: "family" },
        { type: "character", code: "criminal_record", text: ["گواهی سوءپیشینهٔ ۵ سال گذشته برای بزرگسالان", "Criminal record for the last 5 years for adults"], source: "family" },
        { type: "health", code: "medical_certificate", text: ["گواهی پزشکی", "Medical certificate"], source: "family" },
      ],
      fees: [{ label: ["ویزای ملی", "National visa"], amount: "80", currency: "EUR", source: "family" }],
    },
    {
      slug: "non-working-residence",
      category: "other",
      officialName: "Non-working residence visa (residencia no lucrativa)",
      authority: 0,
      sections: {
        overview: [
          "برای کسانی که می‌خواهند بدون کار در اسپانیا زندگی کنند و درآمد یا پس‌انداز کافی دارند. با این ویزا کار مجاز نیست.",
          "For people who want to live in Spain without working and have enough income or savings. Work is not allowed on this visa.",
          "nlv",
        ],
        processing: ["تصمیم ظرف سه ماه گرفته می‌شود.", "A decision is made within three months.", "nlv"],
      },
      requirements: [
        { type: "financial", code: "funds", text: ["۴۰۰ درصد IPREM برای متقاضی اصلی و ۱۰۰ درصد برای هر عضو خانواده", "400% of IPREM for the main applicant and 100% for each family member"], source: "nlv" },
        { type: "document", code: "passport", text: ["گذرنامه با اعتبار دست‌کم یک سال", "Passport valid for at least one year"], source: "nlv" },
        { type: "health", code: "insurance", text: ["بیمهٔ درمانی", "Health insurance"], source: "nlv" },
        { type: "character", code: "criminal_record", text: ["گواهی سوءپیشینه", "Criminal record certificate"], source: "nlv" },
        { type: "health", code: "medical_certificate", text: ["گواهی پزشکی", "Medical certificate"], source: "nlv" },
      ],
      fees: [{ label: ["ویزا، حدود ۸۰ یورو", "Visa, about €80"], amount: "80", currency: "EUR", source: "nlv" }],
      reviewerNotes: ["Add the current IPREM amount in euros from an official source."],
    },
  ],
  openQuestions: [
    "Telework (digital nomad): the Embassy in Tehran's page for this visa has not been read.",
  ],
};
