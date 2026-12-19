<?php require __DIR__ . '/inc/layout.php';
$regions = require __DIR__ . '/inc/countries.php';
page_head('شرایط مهاجرت به کانادا، آلمان، استرالیا و دیگر کشورها', 'destinations.php', 'شرایط کلی مهاجرت کاری، تحصیلی و خانوادگی به کانادا، آمریکا، آلمان، بریتانیا، استرالیا، امارات و ۱۹ کشور دیگر، بر پایهٔ منابع رسمی دولتی همان کشور.'); ?>
<div class="page-head"><div class="wrap">
  <h1>کشورها و شرایط</h1>
  <p>کشورهایی که در آن‌ها مشاوره ارائه می‌کنیم، همراه با خلاصهٔ کلی مسیرهای اصلی هر کشور. شرایط دقیق، هزینه‌ها و حد نصاب‌ها در وب‌سایت رسمی هر کشور آمده و در جلسهٔ مشاوره برای وضعیت شما بررسی می‌شود.</p>
</div></div>
<section><div class="wrap">
  <div class="grid g3">
    <?php foreach ($regions as $region => $list): ?>
      <div class="card region">
        <h3><?= e($region) ?></h3>
        <ul>
          <?php foreach ($list as $iso => $c): ?>
            <li><a href="#<?= e(strtolower($iso)) ?>"><?= e($c['name']) ?></a></li>
          <?php endforeach; ?>
        </ul>
      </div>
    <?php endforeach; ?>
  </div>

  <?php foreach ($regions as $region => $list): foreach ($list as $iso => $c): ?>
    <div class="card" id="<?= e(strtolower($iso)) ?>" style="margin-top:20px">
      <h3>مهاجرت به <?= e($c['name']) ?></h3>
      <ul style="margin:0;padding-inline-start:20px">
        <?php foreach ($c['routes'] as [$t, $d]): ?>
          <li style="margin-bottom:6px"><strong><?= e($t) ?></strong>: <?= e($d) ?></li>
        <?php endforeach; ?>
      </ul>
      <p class="hint" style="margin-top:10px">شرایط دقیق و به‌روز: <a href="<?= e($c['source']) ?>" rel="noopener" target="_blank">وب‌سایت رسمی مرجع مهاجرت <?= e($c['name']) ?></a><?php if ($c['checked'] !== ''): ?> · آخرین بررسی: <?= e(fa_digits($c['checked'])) ?><?php endif; ?></p>
      <p style="margin-top:8px"><a href="appointment.php?country=<?= e($iso) ?>">درخواست مشاوره برای <?= e($c['name']) ?></a></p>
    </div>
  <?php endforeach; endforeach; ?>

  <div class="notice"><strong>مهم</strong>قوانین مهاجرت هر کشور ممکن است بدون اطلاع قبلی تغییر کند. پیش از هر اقدام، شرایط روز را در جلسهٔ مشاوره و در وب‌سایت رسمی مرجع مربوط بررسی کنید.</div>
</div></section>
<?php page_foot();
