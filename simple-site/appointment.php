<?php require __DIR__ . '/inc/layout.php'; require __DIR__ . '/inc/form.php'; require __DIR__ . '/inc/jalali.php';
form_start();
$countries = [];
foreach (require __DIR__ . '/inc/jobs.php' as $code => $d) $countries[strtoupper($code)] = $d['name'];
$purposes = ['work' => 'کار', 'other' => 'سایر / هنوز مطمئن نیستم'];
$times = ['morning' => 'صبح', 'afternoon' => 'بعدازظهر', 'any' => 'فرقی نمی‌کند'];
$modes = ['in_person' => 'حضوری', 'phone' => 'تلفنی', 'online' => 'آنلاین (تماس تصویری)'];
$result = null; $v = [];
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $v = ['name' => clean('name', 100), 'phone' => clean('phone', 30), 'email' => clean('email', 200), 'country' => clean('country', 2), 'purpose' => clean('purpose', 20), 'job' => clean('job', 150),
          'mode' => clean('mode', 20), 'date' => clean('date', 10), 'time' => clean('time', 20), 'message' => clean('message', 2000, true), 'consent' => isset($_POST['consent'])];
    $errors = [];
    if (mb_strlen($v['name']) < 2) $errors[] = 'نام و نام خانوادگی را وارد کنید.';
    if (!valid_phone($v['phone'])) $errors[] = 'شمارهٔ تماس معتبر وارد کنید.';
    if ($v['email'] !== '' && !filter_var($v['email'], FILTER_VALIDATE_EMAIL)) $errors[] = 'ایمیل معتبر نیست.';
    if ($v['country'] !== '' && !isset($countries[$v['country']])) $errors[] = 'کشور مقصد را از فهرست انتخاب کنید.';
    if (!isset($purposes[$v['purpose']])) $errors[] = 'هدف مهاجرت را انتخاب کنید.';
    if (!isset($modes[$v['mode']])) $errors[] = 'نوع جلسه را انتخاب کنید.';
    if ($v['date'] !== '' && (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $v['date']) || !checkdate((int) substr($v['date'], 5, 2), (int) substr($v['date'], 8, 2), (int) substr($v['date'], 0, 4)))) $errors[] = 'تاریخ معتبر نیست.';
    if (!$v['consent']) $errors[] = 'برای پیگیری درخواست، موافقت با تماس لازم است.';
    $result = $errors ? ['ok' => false, 'errors' => $errors] : form_send('درخواست وقت مشاوره: ' . $v['name'], [
        'نام' => $v['name'], 'تلفن' => $v['phone'], 'ایمیل' => $v['email'],
        'کشور مقصد' => $countries[$v['country']] ?? 'مشخص نشده', 'شغل انتخابی' => $v['job'] !== '' ? $v['job'] : '-', 'هدف' => $purposes[$v['purpose']], 'نوع جلسه' => $modes[$v['mode']],
        'تاریخ پیشنهادی' => $v['date'] !== '' ? jalali_label($v['date']) . ' (میلادی: ' . $v['date'] . ')' : '-', 'زمان' => $times[$v['time']] ?? '-', 'توضیحات' => $v['message'],
    ], $v['email']);
    if ($result['ok']) $v = [];
}
$pre = $v['country'] ?? strtoupper((string) ($_GET['country'] ?? ''));
$preJob = $v['job'] ?? mb_substr(trim((string) ($_GET['job'] ?? '')), 0, 150);
if (!$v && $preJob !== '') $v['purpose'] = 'work';
page_head('رزرو وقت مشاوره مهاجرت کاری', 'appointment.php', 'رزرو وقت مشاورهٔ کاریابی بین‌المللی و مهاجرت کاری، حضوری در دفتر میرداماد تهران، تلفنی یا آنلاین با کارشناسان آمیتیس آذرداد. فرم کوتاه را پر کنید تا با شما تماس بگیریم.'); ?>
<div class="page-head"><div class="wrap">
  <h1>درخواست وقت مشاوره</h1>
  <p>فرم زیر را پر کنید. همکاران ما برای هماهنگی زمان جلسه با شما تماس می‌گیرند. ثبت درخواست به‌معنای قطعی‌شدن وقت نیست.</p>
</div></div>
<section><div class="wrap two">
  <div>
    <?php if ($result && $result['ok']): ?>
      <div class="ok" role="status">درخواست شما ثبت شد. به‌زودی برای هماهنگی با شما تماس می‌گیریم.</div>
    <?php elseif ($result): ?>
      <div class="err" role="alert"><?php foreach ($result['errors'] as $er) echo '<div>' . e($er) . '</div>'; ?></div>
    <?php endif; ?>
    <form method="post" action="appointment.php" novalidate>
      <?= form_hidden() ?>
      <div class="row">
        <div class="field"><label for="name">نام و نام خانوادگی *</label><input id="name" name="name" required maxlength="100" value="<?= e($v['name'] ?? '') ?>" autocomplete="name"></div>
        <div class="field"><label for="phone">شمارهٔ تماس *</label><input id="phone" name="phone" required maxlength="30" dir="ltr" inputmode="tel" value="<?= e($v['phone'] ?? '') ?>" autocomplete="tel"></div>
      </div>
      <div class="row">
        <div class="field"><label for="email">ایمیل</label><input id="email" name="email" type="email" maxlength="200" dir="ltr" value="<?= e($v['email'] ?? '') ?>" autocomplete="email"></div>
        <div class="field"><label for="country">کشور مقصد</label>
          <select id="country" name="country"><option value="">هنوز مشخص نیست</option>
            <?php foreach ($countries as $iso => $n): ?><option value="<?= e($iso) ?>"<?= $pre === $iso ? ' selected' : '' ?>><?= e($n) ?></option><?php endforeach; ?>
          </select></div>
      </div>
      <div class="field"><label for="job">شغل مورد نظر</label><input id="job" name="job" maxlength="150" value="<?= e($preJob) ?>" placeholder="اگر شغل خاصی را در صفحهٔ کشورها و مشاغل انتخاب کرده‌اید"></div>
      <div class="row">
        <div class="field"><label for="purpose">هدف مهاجرت *</label>
          <select id="purpose" name="purpose" required><option value="">انتخاب کنید</option>
            <?php foreach ($purposes as $k => $n): ?><option value="<?= $k ?>"<?= ($v['purpose'] ?? '') === $k ? ' selected' : '' ?>><?= e($n) ?></option><?php endforeach; ?>
          </select></div>
        <div class="field"><label for="mode">نوع جلسه *</label>
          <select id="mode" name="mode" required><option value="">انتخاب کنید</option>
            <?php foreach ($modes as $k => $n): ?><option value="<?= $k ?>"<?= ($v['mode'] ?? '') === $k ? ' selected' : '' ?>><?= e($n) ?></option><?php endforeach; ?>
          </select></div>
      </div>
      <div class="row">
        <div class="field"><label for="date">تاریخ پیشنهادی</label><input id="date" name="date" type="date" min="<?= date('Y-m-d') ?>" value="<?= e($v['date'] ?? '') ?>"></div>
        <div class="field"><label for="time">زمان پیشنهادی</label>
          <select id="time" name="time"><?php foreach ($times as $k => $n): ?><option value="<?= $k ?>"<?= ($v['time'] ?? 'any') === $k ? ' selected' : '' ?>><?= e($n) ?></option><?php endforeach; ?></select></div>
      </div>
      <div class="field"><label for="message">توضیح کوتاه دربارهٔ شرایط شما</label><textarea id="message" name="message" maxlength="2000" placeholder="مثلاً رشته و مدرک تحصیلی، سابقهٔ کار، سطح زبان"><?= e($v['message'] ?? '') ?></textarea>
        <p class="hint">لطفاً شمارهٔ گذرنامه یا مدارک شناسایی را اینجا ننویسید.</p></div>
      <div class="field"><label style="font-weight:400"><input type="checkbox" name="consent" value="1" style="width:auto;margin-inline-end:8px"<?= !empty($v['consent']) ? ' checked' : '' ?>>موافقم که برای پیگیری این درخواست با من تماس گرفته شود.</label></div>
      <button class="btn btn-gold" type="submit">ثبت درخواست</button>
    </form>
  </div>
  <aside>
    <div class="card"><h3>پیش از جلسه</h3><p>اگر مدرک تحصیلی، سوابق کاری یا نتیجهٔ آزمون زبان دارید، آن‌ها را آماده کنید تا ارزیابی دقیق‌تری داشته باشیم.</p></div>
  </aside>
</div></section>
<script src="assets/jalali-picker.js?v=1" defer></script>
<?php page_foot();
