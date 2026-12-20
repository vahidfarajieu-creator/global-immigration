<?php require __DIR__ . '/inc/layout.php';
page_head('', 'index.php', 'آمیتیس آذر (آمیتیس مهاجر)، مشاوره مهاجرت کاری با مجوز رسمی ۱۰۱۸۸۵. دفتر تهران، میرداماد، میدان مادر. رزرو وقت مشاوره حضوری، تلفنی یا آنلاین.'); ?>
<div class="hero">
  <div class="wrap hero-grid">
   <div>
    <p class="eyebrow"><?= e($C['tagline']) ?></p>
    <h1>راهنمایی روشن و قابل‌اعتماد برای مهاجرت شما</h1>
    <p class="lead">ما مسیر مهاجرت شما را بر پایهٔ اطلاعات منابع رسمی دولتی بررسی می‌کنیم و قدم‌به‌قدم کنار شما هستیم؛ از نخستین مشاوره تا آماده‌سازی مدارک.</p>
    <div class="btns">
      <a class="btn btn-gold" href="appointment.php">درخواست وقت مشاوره</a>
      <a class="btn btn-line" href="destinations.php">کشورها و شرایط</a>
    </div>
   </div>
   <img class="hero-logo" src="assets/poster-600.jpg" alt="لوگوی <?= e($C['brand']) ?>" width="600" height="900">
  </div>
</div>

<section>
  <div class="wrap">
    <h2 class="section-title">دربارهٔ شرکت</h2>
    <?php if ($C['about'] !== ''): ?>
      <p class="intro"><?= nl2br(e($C['about'])) ?></p>
    <?php else: ?>
      <p class="intro"><?= e($C['brand']) ?> در زمینهٔ مشاورهٔ مهاجرت بین‌المللی فعالیت می‌کند. هدف ما این است که هر متقاضی، پیش از هر تصمیم و هزینه‌ای، تصویری درست و روشن از مسیر پیش رو داشته باشد.</p>
    <?php endif; ?>
    <div class="grid g3">
      <div class="card"><h3>فقط منابع رسمی</h3><p>اطلاعات هر کشور از صفحه‌های رسمی دولتی همان کشور گرفته می‌شود و تاریخ آخرین بررسی آن مشخص است.</p></div>
      <div class="card"><h3>صداقت در ارزیابی</h3><p>اگر مسیری با شرایط شما هم‌خوانی نداشته باشد، همان ابتدا به شما می‌گوییم. هیچ نتیجه‌ای را تضمین نمی‌کنیم، چون تصمیم نهایی با مرجع دولتی است.</p></div>
      <div class="card"><h3>حفظ اطلاعات شما</h3><p>اطلاعات و مدارکی که به ما می‌سپارید فقط برای پروندهٔ خودتان استفاده می‌شود و در اختیار دیگران قرار نمی‌گیرد.</p></div>
    </div>
  </div>
</section>

<section class="dark">
  <div class="wrap">
    <h2 class="section-title">زمینهٔ مشاوره</h2>
    <p class="intro">ابتدا شرایط شما را بررسی می‌کنیم و سپس مسیرهای ممکن را توضیح می‌دهیم.</p>
    <div class="card focus-card"><h3>مشاوره و مجری کاریابی بین‌المللی و مهاجرت کاری</h3><p>بررسی سابقهٔ کار، مدرک و زبان برای ویزاها و اجازه‌های کار.</p></div>
  </div>
</section>

<section>
  <div class="wrap">
    <h2 class="section-title">روند همکاری</h2>
    <div class="grid g4">
      <div class="card"><h3>۱. درخواست وقت</h3><p>فرم درخواست مشاوره را پر می‌کنید.</p></div>
      <div class="card"><h3>۲. جلسهٔ مشاوره</h3><p>شرایط و هدف شما را دقیق بررسی می‌کنیم.</p></div>
      <div class="card"><h3>۳. انتخاب مسیر</h3><p>مسیرهای ممکن، مدارک لازم و زمان‌بندی را توضیح می‌دهیم.</p></div>
      <div class="card"><h3>۴. همراهی</h3><p>در آماده‌سازی مدارک و مراحل درخواست کنار شما هستیم.</p></div>
    </div>
  </div>
</section>
<?php page_foot();
