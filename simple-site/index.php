<?php require __DIR__ . '/inc/layout.php';
page_head('', 'index.php', 'آمیتیس آذرداد (آمیتیس مهاجر)، کاریابی بین‌المللی و مهاجرت کاری با مجوز رسمی ۱۰۱۸۸۵: مشاوره، یافتن کار در خارج از کشور و اخذ ویزای کاری. دفتر تهران، میرداماد، میدان مادر. رزرو وقت مشاوره حضوری، تلفنی یا آنلاین.'); ?>
<div class="hero">
  <div class="wrap hero-grid">
   <div>
    <p class="eyebrow"><?= e($C['tagline']) ?></p>
    <h1>کاریابی بین‌المللی و مهاجرت کاری؛ از مشاوره تا شروع کار</h1>
    <p class="lead">به‌عنوان مؤسسهٔ کاریابی بین‌المللی دارای مجوز رسمی، برای شما در خارج از کشور کار پیدا می‌کنیم، پروندهٔ ویزای کاری‌تان را تشکیل می‌دهیم و پیگیری می‌کنیم و تا روز شروع کار کنارتان هستیم.</p>
    <div class="btns">
      <a class="btn btn-gold" href="appointment.php">درخواست وقت مشاوره</a>
      <a class="btn btn-line" href="destinations.php">کشورها و مشاغل</a>
    </div>
   </div>
   <img class="hero-logo" src="assets/poster-600.jpg" alt="لوگوی <?= e($C['brand']) ?>" width="600" height="900">
  </div>
</div>

<?php $offer = require __DIR__ . '/inc/offer.php'; if ($offer['show']): $tel = $C['phones'][0] ?? ''; ?>
<section class="offer-sec" aria-labelledby="offer-title">
  <div class="wrap">
    <div class="offer">
      <p class="offer-limits"><?php foreach ($offer['limits'] as $l): ?><span><?= icon('clock') . e($l) ?></span><?php endforeach; ?></p>
      <h2 id="offer-title"><?= e($offer['title']) ?></h2>
      <p class="offer-sub"><?= e($offer['subtitle']) ?></p>
      <ul class="offer-flags">
        <?php foreach ($offer['countries'] as $code => $name): ?><li><img src="assets/flags/<?= e($code) ?>.svg" alt="" width="72" height="54"><?= e($name) ?></li><?php endforeach; ?>
      </ul>
      <p class="offer-promise"><?= e($offer['promise']) ?></p>
      <ul class="offer-perks">
        <?php foreach ($offer['perks'] as $perk): ?><li><?= icon($perk[0]) . e($perk[1]) ?><?php if (!empty($perk[2])): ?><small><?= e($perk[2]) ?></small><?php endif; ?></li><?php endforeach; ?>
      </ul>
      <ul class="offer-points">
        <?php foreach ($offer['points'] as $pt): ?><li><?= icon('check') . e($pt) ?></li><?php endforeach; ?>
      </ul>
      <p class="offer-fast"><?= icon('bolt') . e($offer['fast']) ?></p>
      <p class="offer-about"><?= e($offer['about']) ?></p>
      <div class="offer-cta">
        <p><?= e($offer['cta']) ?></p>
        <div class="btns">
          <?php if ($tel !== ''): ?><a class="btn btn-gold" href="tel:<?= e($tel) ?>"><?= icon('phone') ?>تماس: <span dir="ltr"><?= e(fa_digits($tel)) ?></span></a><?php endif; ?>
          <a class="btn offer-join" href="<?= e($offer['channel']) ?>" target="_blank" rel="noopener"><?= icon('bale') ?>عضویت در کانال بله</a>
        </div>
      </div>
      <ul class="offer-extras">
        <?php foreach ($offer['extras'] as [$ico, $label]): ?><li><?= icon($ico) . e($label) ?></li><?php endforeach; ?>
      </ul>
      <p class="offer-foot"><?= e($offer['footer']) ?></p>
    </div>
  </div>
</section>
<?php endif; ?>

<section>
  <div class="wrap">
    <h2 class="section-title">دربارهٔ مؤسسه</h2>
    <?php if ($C['about'] !== ''): ?>
      <p class="intro"><?= nl2br(e($C['about'])) ?></p>
    <?php else: ?>
      <p class="intro"><?= e($C['brand']) ?> با نام رسمی «<?= e($C['legal_name']) ?>» و مجوز شمارهٔ <?= e(fa_digits($C['licence'])) ?> در زمینهٔ کاریابی بین‌المللی و مهاجرت کاری فعالیت می‌کند. هدف ما این است که هر متقاضی، پیش از هر تصمیم و هزینه‌ای، تصویری درست و روشن از مسیر پیش رو داشته باشد.</p>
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
    <div class="card focus-card"><h3>مشاوره و مجری کاریابی بین‌المللی و مهاجرت کاری</h3><p>کار ما از مشاوره شروع می‌شود و تا گرفتن ویزای کاری و شروع کار شما در کشور مقصد ادامه دارد. همهٔ مراحل را یک تیم متخصص و دارای مجوز رسمی برایتان انجام می‌دهد.</p></div>
    <div class="grid g4 services">
      <div class="card"><h3>مشاورهٔ تخصصی</h3><p>در جلسهٔ مشاورهٔ حضوری، تلفنی یا آنلاین، سابقهٔ کار، مهارت، مدرک و سطح زبان شما را بررسی می‌کنیم و کشورها و مشاغلی را که با شرایط شما هم‌خوانی دارند معرفی می‌کنیم.</p></div>
      <div class="card"><h3>یافتن کار در خارج از کشور</h3><p>از طریق ارتباط با کارفرمایان و شرکت‌های خارجی، فرصت شغلی متناسب با تخصص شما را پیدا می‌کنیم و در مصاحبه و عقد قرارداد کاری همراهتان هستیم.</p></div>
      <div class="card"><h3>اخذ ویزای کاری</h3><p>پس از دریافت پیشنهاد کار، مدارک و پروندهٔ ویزای کاری شما را آماده می‌کنیم و درخواست را تا اعلام نتیجه پیگیری می‌کنیم. تصمیم نهایی صدور ویزا با سفارت یا مرجع دولتی کشور مقصد است.</p></div>
      <div class="card"><h3>غذا و محل اقامت</h3><p>غذا و محل سکونت رایگان است، با توافق کارفرما و بسته به شرایط کار. شرایط دقیق هر موقعیت شغلی پیش از امضای قرارداد به‌طور کتبی به شما اعلام می‌شود.</p></div>
    </div>
    <div class="notice key-notes">
      <strong>نکات مهم پیش از اقدام</strong>
      <ul>
        <li>داشتن گذرنامهٔ معتبر با دست‌کم ۶ ماه اعتبار الزامی است.</li>
        <li>استخدام افراد متخصص تا ۵۰ سالگی و افراد غیرمتخصص حداکثر تا ۴۵ سالگی امکان‌پذیر است؛ برای کسب اطلاعات بیشتر با مؤسسه تماس حاصل فرمایید.</li>
        <li>برای کسب اطلاعات دربارهٔ مشاغل، میزان حقوق، شرایط سنی، شرایط اسکان و غذا، ساعات کاری، شرایط پذیرش و شرایط دریافت ویزای کاری کشور مقصد، با کارشناسان مؤسسه تماس حاصل فرمایید.</li>
      </ul>
      <a class="btn btn-gold" href="team.php">تماس با کارشناسان</a>
    </div>
  </div>
</section>

<section>
  <div class="wrap">
    <h2 class="section-title">روند همکاری</h2>
    <div class="grid g4">
      <div class="card"><h3>۱. درخواست وقت</h3><p>فرم درخواست مشاوره را پر می‌کنید.</p></div>
      <div class="card"><h3>۲. جلسهٔ مشاوره</h3><p>شرایط و هدف شما را دقیق بررسی می‌کنیم.</p></div>
      <div class="card"><h3>۳. یافتن کار</h3><p>فرصت شغلی مناسب را پیدا می‌کنیم و در مصاحبه و قرارداد کنارتان هستیم.</p></div>
      <div class="card"><h3>۴. ویزای کاری</h3><p>پروندهٔ ویزای کاری را تشکیل می‌دهیم و تا اعلام نتیجه پیگیری می‌کنیم.</p></div>
    </div>
  </div>
</section>
<?php page_foot();
