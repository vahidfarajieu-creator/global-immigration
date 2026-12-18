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
page_head('تماس با ما', 'contact.php', 'راه‌های تماس با ' . $C['brand'] . '.'); ?>
<div class="page-head"><div class="wrap">
  <h1>تماس با ما</h1>
  <p>پرسش یا پیامی دارید؟ از فرم زیر یا راه‌های تماس استفاده کنید. برای گرفتن وقت مشاوره، <a href="appointment.php" style="color:var(--gold-light)">فرم درخواست وقت</a> را پر کنید.</p>
</div></div>
<section><div class="wrap two">
  <div>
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
    <div class="card"><h3>اطلاعات تماس</h3><?php contact_lines(); ?></div>
  </aside>
</div></section>
<?php page_foot();
