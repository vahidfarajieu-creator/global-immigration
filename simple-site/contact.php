<?php require __DIR__ . '/inc/layout.php'; require __DIR__ . '/inc/form.php';
form_start();
$result = null; $v = [];
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $v = ['name' => clean('name', 100), 'email' => clean('email', 200), 'phone' => clean('phone', 30), 'message' => clean('message', 3000, true)];
    $errors = [];
    if (mb_strlen($v['name']) < 2) $errors[] = 'نام خود را وارد کنید.';
    if ($v['email'] === '' && $v['phone'] === '') $errors[] = 'ایمیل یا شمارهٔ تماس را وارد کنید.';
    if ($v['email'] !== '' && !filter_var($v['email'], FILTER_VALIDATE_EMAIL)) $errors[] = 'ایمیل معتبر نیست.';
    if ($v['phone'] !== '' && !valid_phone($v['phone'])) $errors[] = 'شمارهٔ تماس معتبر نیست.';
    if (mb_strlen($v['message']) < 5) $errors[] = 'متن پیام را بنویسید.';
    $result = $errors ? ['ok' => false, 'errors' => $errors] : form_send('پیام از وب‌سایت: ' . $v['name'], ['نام' => $v['name'], 'ایمیل' => $v['email'], 'تلفن' => $v['phone'], 'پیام' => $v['message']], $v['email']);
    if ($result['ok']) $v = [];
}
page_head('تماس با ما و نشانی دفتر', 'contact.php', 'نشانی دفتر آمیتیس آذر: تهران، میرداماد، میدان مادر. تلفن‌های موسسه، ساعات کاری (شنبه تا چهارشنبه ۹ تا ۱۷، پنجشنبه ۹ تا ۱۳) و شمارهٔ کارشناسان مهاجرت.'); ?>
<div class="page-head"><div class="wrap">
  <h1>خوشحال می‌شویم صدایتان را بشنویم</h1>
  <p>هر پرسشی دربارهٔ مهاجرت دارید، کوچک یا بزرگ، با ما در میان بگذارید. می‌توانید مستقیم با کارشناس خودتان تماس بگیرید، به دفتر ما سر بزنید یا برایمان پیام بگذارید.</p>
</div></div>
<section><div class="wrap">
  <h2 class="section-title">با کارشناس خود صحبت کنید</h2>
  <p class="intro">در ساعات کاری، همکاران ما آمادهٔ پاسخ‌گویی هستند.</p>
  <div class="people">
    <?php foreach ((require __DIR__ . '/inc/team.php') as $i => $m) person_card($m, $i); ?>
  </div>
</div></section>
<section class="dark"><div class="wrap">
  <div class="tiles">
    <div class="tile"><div class="tile-ico"><?= icon('pin') ?></div><h3>دفتر ما</h3><p><?= e(fa_digits($C['address'])) ?></p>
      <div class="acts" style="justify-content:flex-start;margin-top:12px"><a class="act" href="https://neshan.org/maps/@35.758353,51.442838,17.0z,0.0p" target="_blank" rel="noopener"><?= icon('pin') ?>مسیریابی با نشان</a>
      <a class="act" href="https://balad.ir/location?latitude=35.758353&amp;longitude=51.442838&amp;zoom=17" target="_blank" rel="noopener"><?= icon('pin') ?>مسیریابی با بلد</a></div></div>
    <div class="tile"><div class="tile-ico"><?= icon('clock') ?></div><h3>ساعات کاری</h3>
      <p>شنبه تا چهارشنبه: ۹ صبح تا ۱۷</p><p>پنجشنبه: ۹ صبح تا ۱۳</p><p class="hint">جمعه‌ها و تعطیلات رسمی تعطیل هستیم.</p></div>
    <div class="tile"><div class="tile-ico"><?= icon('phone') ?></div><h3>تلفن موسسه</h3>
      <div class="chips"><?php foreach ($C['phones'] as $ph) echo '<a class="chip" href="tel:' . e($ph) . '" dir="ltr">' . e(fa_digits($ph)) . '</a>'; ?></div></div>
  </div>
  <h3 style="margin-top:36px">ما را در شبکه‌های اجتماعی دنبال کنید</h3>
  <div class="socials"><?php foreach ($C['socials'] as [$label, $url, $handle]) echo '<a class="social" href="' . e($url) . '" target="_blank" rel="noopener">' . social_icon($url) . '<span>' . e($label) . '<small dir="ltr">' . e($handle) . '</small></span></a>'; ?></div>
</div></section>
<section><div class="wrap two">
  <div>
    <h2 class="section-title">یا برایمان پیام بگذارید</h2>
    <p class="intro">پیام شما مستقیم به دست همکاران ما می‌رسد و در اولین فرصت پاسخ می‌دهیم.</p>
    <?php if ($result && $result['ok']): ?>
      <div class="ok" role="status">پیام شما ارسال شد. به‌زودی پاسخ می‌دهیم.</div>
    <?php elseif ($result): ?>
      <div class="err" role="alert"><?php foreach ($result['errors'] as $er) echo '<div>' . e($er) . '</div>'; ?></div>
    <?php endif; ?>
    <form method="post" action="contact.php" novalidate>
      <?= form_hidden() ?>
      <div class="field"><label for="name">نام *</label><input id="name" name="name" required maxlength="100" value="<?= e($v['name'] ?? '') ?>" autocomplete="name"></div>
      <div class="row">
        <div class="field"><label for="email">ایمیل</label><input id="email" name="email" type="email" maxlength="200" dir="ltr" value="<?= e($v['email'] ?? '') ?>" autocomplete="email"></div>
        <div class="field"><label for="phone">شمارهٔ تماس</label><input id="phone" name="phone" maxlength="30" dir="ltr" inputmode="tel" value="<?= e($v['phone'] ?? '') ?>" autocomplete="tel"></div>
      </div>
      <div class="field"><label for="message">پیام *</label><textarea id="message" name="message" required maxlength="3000"><?= e($v['message'] ?? '') ?></textarea></div>
      <button class="btn btn-gold" type="submit">ارسال پیام</button>
    </form>
  </div>
  <aside>
    <div class="card warm"><h3>برای وقت مشاوره</h3><p>اگر می‌خواهید شرایطتان دقیق بررسی شود، فرم درخواست وقت را پر کنید تا برای هماهنگی با شما تماس بگیریم.</p><a class="btn btn-gold" style="margin-top:16px" href="appointment.php">درخواست وقت مشاوره</a></div>
  </aside>
</div></section>
<?php page_foot();
