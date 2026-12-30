<?php require __DIR__ . '/inc/layout.php';
$destinations = require __DIR__ . '/inc/jobs.php';
$seo_keywords = implode('، ', array_merge($destinations['tr']['tags'] ?? [], ['ویزای کاری ترکیه', 'کار در ارمنستان', 'کار در عمان', 'کار در لهستان']));
page_head('استخدام و کار در ترکیه، ارمنستان، عمان، لهستان، رومانی و مجارستان', 'destinations.php', 'استخدام و کار در ترکیه برای ایرانیان: شرایط استخدام در ترکیه ۲۰۲۶، اجازه کار ترکیه و شرایط و مدارک لازم. فرصت‌های شغلی در ترکیه، ارمنستان، عمان، لهستان، رومانی و مجارستان با مجوز رسمی ۱۰۱۸۸۵.'); ?>
<div class="page-head"><div class="wrap">
  <h1>کشورها و مشاغل</h1>
  <p>کشورهایی که در آن‌ها برای شما کار پیدا می‌کنیم و مراحل ویزای کاری را انجام می‌دهیم. زیر هر کشور می‌توانید فرصت‌های شغلی فعلی را ببینید و شغل مورد نظرتان را انتخاب کنید.</p>
  <nav class="flag-nav" aria-label="کشورها">
    <?php foreach ($destinations as $code => $d): ?>
      <a href="#<?= e($code) ?>"><img src="assets/flags/<?= e($code) ?>.svg" alt="" width="28" height="21"><?= e($d['name']) ?></a>
    <?php endforeach; ?>
  </nav>
</div></div>
<section><div class="wrap">
  <?php foreach ($destinations as $code => $d): $iso = strtoupper($code); ?>
    <article class="card country" id="<?= e($code) ?>">
      <header class="country-head">
        <img class="flag" src="assets/flags/<?= e($code) ?>.svg" alt="پرچم <?= e($d['name']) ?>" width="64" height="48">
        <div><h2><?= e($d['title']) ?></h2><p class="sub"><?= e($d['subtitle']) ?></p></div>
      </header>
      <?php foreach ($d['paragraphs'] as $i => $p): ?>
        <p<?= $i === 0 ? ' class="q"' : '' ?>><?= e($p) ?></p>
      <?php endforeach; ?>
      <?php if (!empty($d['tags'])): ?><p class="tags"><?php foreach ($d['tags'] as $t): ?><span>#<?= e(str_replace(' ', '_', $t)) ?></span> <?php endforeach; ?></p><?php endif; ?>
      <p class="closing"><img src="assets/flags/<?= e($code) ?>.svg" alt="" width="24" height="18"><?= e($d['closing']) ?></p>
      <details class="vacancies">
        <summary>مشاهدهٔ فرصت‌های شغلی فعلی <?= e($d['name']) ?><?php if ($d['jobs']): ?> <span class="count">(<?= e(fa_digits((string) count($d['jobs']))) ?>)</span><?php endif; ?></summary>
        <?php if ($d['jobs']): ?>
          <ul class="jobs">
            <?php foreach ($d['jobs'] as $job): ?>
              <li>
                <div><strong><?= e($job['title']) ?></strong><?php if (!empty($job['details'])): ?><span><?= e($job['details']) ?></span><?php endif; ?></div>
                <a class="btn btn-gold" href="appointment.php?country=<?= e($iso) ?>&amp;job=<?= e(rawurlencode($job['title'])) ?>">انتخاب این شغل</a>
              </li>
            <?php endforeach; ?>
          </ul>
        <?php else: ?>
          <p class="muted">فهرست فرصت‌های شغلی فعلی <?= e($d['name']) ?> به‌زودی در این بخش قرار می‌گیرد. برای اطلاع از فرصت‌های موجود، درخواست مشاوره ثبت کنید یا با کارشناسان مؤسسه تماس بگیرید.</p>
          <a class="btn btn-gold" href="appointment.php?country=<?= e($iso) ?>">درخواست مشاوره برای <?= e($d['name']) ?></a>
        <?php endif; ?>
      </details>
    </article>
  <?php endforeach; ?>

  <div class="notice"><strong>مهم</strong>قوانین مهاجرت و اشتغال هر کشور ممکن است بدون اطلاع قبلی تغییر کند. شرایط دقیق هر شغل، از جمله حقوق، ساعت کار، اسکان و غذا، پیش از امضای قرارداد به‌طور کتبی به شما اعلام می‌شود.</div>
</div></section>
<?php page_foot();
