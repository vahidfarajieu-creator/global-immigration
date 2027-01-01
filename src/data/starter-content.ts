/**
 * Starter texts for the public pages, in Persian and English. They describe only what the platform does.
 * No client numbers, success rates, licences, awards or country rules: those must come from the owner or an official source.
 * `npm run content:starter` saves them as drafts; a person reads, edits and publishes each one in the content editor.
 */
export interface StarterText { title: string; summary: string; body: string }
export interface StarterArticle { type: "page" | "service" | "faq" | "knowledge"; slug: string; fa: StarterText; en: StarterText }

export const STARTER_CONTENT: StarterArticle[] = [
  {
    type: "page", slug: "about",
    fa: {
      title: "دربارهٔ ما",
      summary: "مهاجرت تصمیم بزرگی است. ما اطلاعات درست، متخصص مناسب و پیگیری روشن را در یک جا کنار هم گذاشته‌ایم.",
      body: `## چه کاری انجام می‌دهیم\n\nبرای هر کشور، مسیرهای مهاجرت را از سایت رسمی همان دولت جمع می‌کنیم. هر متن را یک نفر می‌نویسد و یک نفر دیگر با منبع رسمی تطبیق می‌دهد. تاریخ آخرین بررسی همیشه روی صفحه دیده می‌شود.\n\n## چطور با متخصصان کار می‌کنیم\n\nمشاور یا وکیل فقط وقتی در سایت دیده می‌شود که هویت و مجوز او را بررسی کرده باشیم. هر متخصص فقط برای کشورهایی مشاوره می‌دهد که مجوزش را دارد.\n\n## چه قولی نمی‌دهیم\n\nهیچ‌کس نمی‌تواند صدور ویزا را تضمین کند. تصمیم نهایی با دولت مقصد است. ما شرایط، مدارک و زمان‌بندی را شفاف می‌گوییم تا با آگاهی تصمیم بگیرید.\n\n## اطلاعات شما\n\nمدارک شما رمزگذاری می‌شود و فقط افرادی که روی پروندهٔ شما کار می‌کنند آن را می‌بینند. هر وقت بخواهید می‌توانید نسخه‌ای از اطلاعات خود را بگیرید یا درخواست حذف بدهید.`,
    },
    en: {
      title: "About us",
      summary: "Moving country is a big decision. We bring reliable information, the right professional and clear follow-up together in one place.",
      body: `## What we do\n\nFor each country we collect the immigration routes from that government's own website. One person writes each text and a second person checks it against the official source. The date of the last check is always shown on the page.\n\n## How we work with professionals\n\nA lawyer or adviser only appears on this site after we have checked their identity and licence. Each professional only advises on countries their licence covers.\n\n## What we do not promise\n\nNobody can guarantee a visa. The destination government makes the decision. We explain the conditions, documents and timing openly so you can decide with the facts.\n\n## Your information\n\nYour documents are encrypted, and only the people working on your case can see them. You can download a copy of your data or ask for it to be deleted at any time.`,
    },
  },
  {
    type: "service", slug: "initial-assessment",
    fa: { title: "ارزیابی اولیهٔ شرایط", summary: "بررسی سن، تحصیلات، سابقهٔ کار، زبان و خانواده برای پیدا کردن مسیرهای ممکن.", body: `## این خدمت برای چه کسی است؟\n\nبرای کسی که هنوز نمی‌داند کدام کشور یا کدام نوع ویزا به شرایطش نزدیک‌تر است.\n\n## چه چیزی دریافت می‌کنید؟\n\n- فهرست مسیرهایی که با شرایط شما قابل بررسی است\n- مواردی که هنوز کم دارید، مثل مدرک زبان یا سابقهٔ کار\n- پیوند منبع رسمی هر شرط\n\n## مراحل\n\n1. به پرسش‌های سایت پاسخ می‌دهید.\n2. نتیجه را با دلیل هر شرط می‌بینید.\n3. اگر خواستید، وقت مشاوره می‌گیرید.` },
    en: { title: "First assessment", summary: "A look at your age, education, work history, language and family to find possible routes.", body: `## Who is this for?\n\nAnyone who does not yet know which country or type of visa is closest to their situation.\n\n## What do you receive?\n\n- A list of routes worth looking at in your situation\n- What is still missing, such as a language certificate or work experience\n- A link to the official source for each condition\n\n## Steps\n\n1. You answer the questions on this site.\n2. You see the result with the reason for each condition.\n3. If you wish, you book a consultation.` },
  },
  {
    type: "service", slug: "work-visa",
    fa: { title: "ویزای کار", summary: "همراهی در انتخاب مسیر، آماده کردن مدارک و پیگیری درخواست ویزای کار.", body: `## چه کمکی می‌کنیم؟\n\n- توضیح شرایط رسمی کشور مقصد\n- فهرست مدارک لازم برای شغل و وضعیت شما\n- بررسی کامل بودن مدارک پیش از ارسال\n- پیگیری مهلت‌ها و پاسخ به درخواست‌های اداره\n\n## چه کاری انجام نمی‌دهیم؟\n\nما شغل نمی‌فروشیم و صدور ویزا را تضمین نمی‌کنیم.` },
    en: { title: "Work visa", summary: "Help with choosing a route, preparing documents and following a work visa application.", body: `## How we help\n\n- Explain the destination country's official conditions\n- List the documents needed for your job and situation\n- Check that everything is complete before it is sent\n- Follow deadlines and answer requests from the authority\n\n## What we do not do\n\nWe do not sell jobs and we do not guarantee a visa.` },
  },
  {
    type: "service", slug: "study-visa",
    fa: { title: "ویزای تحصیلی", summary: "از پذیرش تا ویزا: مدارک، تمکن مالی و زمان‌بندی درخواست.", body: `## چه کمکی می‌کنیم؟\n\n- بررسی شرایط رسمی ویزای تحصیلی کشور مقصد\n- برنامهٔ زمانی از گرفتن پذیرش تا درخواست ویزا\n- فهرست مدارک مالی و تحصیلی\n- توضیح حق کار در زمان تحصیل و پس از آن، طبق منبع رسمی` },
    en: { title: "Study visa", summary: "From admission to visa: documents, proof of funds and timing.", body: `## How we help\n\n- Check the official conditions for a study visa in your destination\n- Plan the timing from admission to visa application\n- List the financial and academic documents\n- Explain work rights during and after study, from the official source` },
  },
  {
    type: "service", slug: "family-visa",
    fa: { title: "پیوستن به خانواده", summary: "درخواست همسر، فرزند یا والدین برای زندگی در کنار هم.", body: `## چه کمکی می‌کنیم؟\n\n- توضیح این‌که چه کسانی در قانون کشور مقصد عضو خانواده به حساب می‌آیند\n- فهرست مدارک نسبت خانوادگی و ترجمهٔ رسمی\n- آماده کردن پروندهٔ هر عضو خانواده در یک جا` },
    en: { title: "Joining family", summary: "Applications for a spouse, child or parent to live together.", body: `## How we help\n\n- Explain who counts as family under the destination country's law\n- List the relationship documents and official translations\n- Prepare each family member's file in one place` },
  },
  {
    type: "service", slug: "investment-business",
    fa: { title: "سرمایه‌گذاری و کسب‌وکار", summary: "بررسی مسیرهای رسمی برای کارآفرینان و سرمایه‌گذاران.", body: `## چه کمکی می‌کنیم؟\n\n- معرفی مسیرهای رسمی فعال در کشور مقصد\n- توضیح شرایط مبلغ، منشأ سرمایه و نوع فعالیت، طبق منبع رسمی\n- هماهنگی با وکیل دارای مجوز در همان کشور\n\n## پیش از هر پرداخت\n\nقوانین سرمایه‌گذاری زیاد تغییر می‌کند. پیش از انتقال پول، حتماً شرایط روز را با وکیل دارای مجوز بررسی کنید.` },
    en: { title: "Investment and business", summary: "A look at the official routes for entrepreneurs and investors.", body: `## How we help\n\n- Show the official routes open in the destination country\n- Explain conditions on amount, source of funds and type of activity, from the official source\n- Work with a lawyer licensed in that country\n\n## Before you pay anything\n\nInvestment rules change often. Check the current conditions with a licensed lawyer before you move money.` },
  },
  {
    type: "service", slug: "document-review",
    fa: { title: "بررسی و ترجمهٔ مدارک", summary: "کنترل کامل بودن مدارک و راهنمایی برای ترجمهٔ رسمی.", body: `## چه کمکی می‌کنیم؟\n\n- فهرست مدارک مخصوص مسیر شما\n- بارگذاری امن مدارک در حساب شخصی\n- اعلام ایراد هر مدرک با دلیل روشن\n- راهنمایی دربارهٔ ترجمهٔ رسمی و تأییدهای لازم` },
    en: { title: "Document review and translation", summary: "A completeness check of your documents and guidance on official translation.", body: `## How we help\n\n- A document list made for your route\n- Secure upload in your own account\n- A clear reason whenever a document needs fixing\n- Guidance on official translation and certification` },
  },
  {
    type: "faq", slug: "general",
    fa: { title: "پرسش‌های عمومی", summary: "پاسخ کوتاه به پرسش‌هایی که بیشتر می‌شنویم.", body: `## آیا صدور ویزا را تضمین می‌کنید؟\n\nخیر. تصمیم فقط با دولت کشور مقصد است. اگر کسی ویزای تضمینی پیشنهاد داد، به آن اعتماد نکنید.\n\n## اطلاعات کشورها از کجا می‌آید؟\n\nفقط از سایت رسمی دولت‌ها. در هر صفحه پیوند منبع و تاریخ آخرین بررسی را می‌بینید.\n\n## بررسی شرایط رایگان است؟\n\nبله، بررسی اولیه در سایت رایگان است و به ثبت‌نام نیاز ندارد.\n\n## مشاور چطور تأیید می‌شود؟\n\nهویت و مجوز هر مشاور را یک نفر از تیم ما بررسی می‌کند. شمارهٔ مجوز و پیوند سامانهٔ رسمی در صفحهٔ او آمده است.\n\n## چه کسی مدارک من را می‌بیند؟\n\nفقط افرادی که روی پروندهٔ شما کار می‌کنند. هر بار که مدرکی باز شود، ثبت می‌شود.\n\n## کارفرمای من پرونده‌ام را می‌بیند؟\n\nفقط اگر خودتان اجازه بدهید، و هر وقت بخواهید می‌توانید اجازه را پس بگیرید.\n\n## چطور پرداخت کنم؟\n\nصورت‌حساب در حساب شما نمایش داده می‌شود. اطلاعات کارت شما فقط در درگاه بانک وارد می‌شود و ما آن را نگه نمی‌داریم.` },
    en: { title: "General questions", summary: "Short answers to what we are asked most.", body: `## Do you guarantee a visa?\n\nNo. Only the destination government decides. Do not trust anyone who offers a guaranteed visa.\n\n## Where does the country information come from?\n\nOnly from official government websites. Each page shows the source link and the date of the last check.\n\n## Is the eligibility check free?\n\nYes. The first check on this site is free and needs no account.\n\n## How are professionals approved?\n\nA member of our team checks each person's identity and licence. Their profile shows the licence number and a link to the official register.\n\n## Who sees my documents?\n\nOnly the people working on your case. Every time a document is opened, it is recorded.\n\n## Can my employer see my case?\n\nOnly if you allow it, and you can withdraw that permission at any time.\n\n## How do I pay?\n\nInvoices appear in your account. You enter your card details only on the bank's payment page, and we never store them.` },
  },
  {
    type: "knowledge", slug: "spot-a-fake-visa-website",
    fa: { title: "چطور سایت رسمی را از سایت جعلی تشخیص دهیم؟", summary: "چند نشانهٔ ساده پیش از وارد کردن اطلاعات یا پرداخت پول.", body: `## نشانی سایت را کامل بخوانید\n\nبیشتر دولت‌ها دامنهٔ مخصوص خود را دارند، مثل gov.uk یا canada.ca. سایتی که فقط شبیه این نام‌هاست، رسمی نیست.\n\n## از خود سایت دولت شروع کنید\n\nپیوند فرم و پرداخت را از سایت رسمی همان کشور باز کنید، نه از پیام یا تبلیغ.\n\n## به این جمله‌ها شک کنید\n\n- ویزای تضمینی\n- فقط امروز\n- پرداخت به کارت شخصی\n\n## اگر مطمئن نیستید\n\nپیش از پرداخت، نشانی سایت را برای ما بفرستید تا بررسی کنیم.` },
    en: { title: "How do you tell an official site from a fake one?", summary: "A few simple signs to look for before you enter details or pay.", body: `## Read the whole address\n\nMost governments have their own domain, such as gov.uk or canada.ca. A site that only looks similar is not official.\n\n## Start from the government's own site\n\nOpen forms and payment pages from the country's official website, not from a message or an advert.\n\n## Be careful with these phrases\n\n- Guaranteed visa\n- Today only\n- Pay to a personal card\n\n## If you are not sure\n\nSend us the address before you pay and we will check it.` },
  },
  {
    type: "knowledge", slug: "prepare-your-documents",
    fa: { title: "آماده کردن مدارک: از کجا شروع کنیم؟", summary: "چند کار که بهتر است پیش از انتخاب نهایی کشور انجام دهید.", body: `## گذرنامه\n\nتاریخ اعتبار را ببینید. اگر کمتر از یک سال مانده، زودتر برای تمدید اقدام کنید.\n\n## مدارک تحصیلی و شغلی\n\nاصل مدارک را جمع کنید و از هر کدام یک اسکن خوانا بگیرید. نام شما باید در همهٔ مدارک یکسان نوشته شده باشد.\n\n## ترجمهٔ رسمی\n\nپیش از ترجمه بپرسید کشور مقصد چه نوع ترجمه و تأییدی می‌خواهد. بعضی مدارک تاریخ مصرف دارند؛ خیلی زود ترجمه نکنید.\n\n## سابقهٔ کار\n\nنامهٔ کارفرما بهتر است عنوان شغل، شرح کار، ساعت هفتگی و تاریخ شروع و پایان را داشته باشد.` },
    en: { title: "Preparing your documents: where to start", summary: "A few things worth doing before you settle on a country.", body: `## Passport\n\nCheck the expiry date. If less than a year is left, renew it early.\n\n## Education and work documents\n\nCollect the originals and make a clear scan of each. Your name should be written the same way on all of them.\n\n## Official translation\n\nBefore translating, ask which type of translation and certification the destination country wants. Some documents expire, so do not translate too early.\n\n## Work history\n\nAn employer's letter should show the job title, duties, weekly hours, and start and end dates.` },
  },
];
