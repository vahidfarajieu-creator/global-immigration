<?php require __DIR__ . '/inc/layout.php'; require __DIR__ . '/inc/form.php'; require_once __DIR__ . '/inc/jalali.php';
form_start();
$countries = [];
foreach (require __DIR__ . '/inc/jobs.php' as $code => $d) $countries[strtoupper($code)] = $d['name'];
$countries['ZZ'] = 'هنوز مشخص نیست'; // an answer of its own, so nobody is stuck on this mandatory field
$purposes = ['work' => 'کار', 'other' => 'سایر / هنوز مطمئن نیستم'];
$times = ['morning' => 'صبح', 'afternoon' => 'بعدازظهر', 'any' => 'فرقی نمی‌کند'];
$modes = ['in_person' => 'حضوری', 'phone' => 'تلفنی', 'online' => 'آنلاین (تماس تصویری)'];
// Mandatory: name, age, phone, country, job. Email and date are optional but must be valid if given.
// The same messages are used here and by assets/appointment-form.js.
$messages = [
    'name' => 'نام و نام خانوادگی را وارد کنید.',
    'age' => 'سن خود را به عدد وارد کنید (۱۵ تا ۹۹).',
    'phone' => 'شمارهٔ تماس معتبر وارد کنید.',
    'email' => 'ایمیل معتبر وارد کنید.',
    'country' => 'کشور مقصد را از فهرست انتخاب کنید.',
    'job' => 'شغل مورد نظر را بنویسید.',
    'date' => 'تاریخ معتبر نیست.',
];
$result = null; $v = [];
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $v = ['name' => clean('name', 100), 'age' => latin_digits(clean('age', 3)), 'phone' => clean('phone', 30), 'email' => clean('email', 200), 'country' => clean('country', 2), 'purpose' => clean('purpose', 20), 'job' => clean('job', 150),
          'mode' => clean('mode', 20), 'date' => clean('date', 10), 'time' => clean('time', 20), 'message' => clean('message', 2000, true), 'consent' => isset($_POST['consent'])];
    $bad = [
        'name' => mb_strlen($v['name']) < 2,
        'age' => !preg_match('/^\d{2}$/', $v['age']) || (int) $v['age'] < 15,
        'phone' => !valid_phone($v['phone']),
        'email' => $v['email'] !== '' && !filter_var($v['email'], FILTER_VALIDATE_EMAIL),
        'country' => !isset($countries[$v['country']]),
        'job' => mb_strlen($v['job']) < 2,
        'date' => $v['date'] !== '' && (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $v['date']) || !checkdate((int) substr($v['date'], 5, 2), (int) substr($v['date'], 8, 2), (int) substr($v['date'], 0, 4))),
    ];
    $errors = array_intersect_key($messages, array_filter($bad));
    $result = $errors ? ['ok' => false, 'errors' => $errors] : form_send('درخواست وقت مشاوره: ' . $v['name'], [
        'نام' => $v['name'], 'سن' => $v['age'], 'تلفن' => $v['phone'], 'ایمیل' => $v['email'],
        'کشور مقصد' => $countries[$v['country']], 'شغل انتخابی' => $v['job'], 'هدف' => $purposes[$v['purpose']] ?? '-', 'نوع جلسه' => $modes[$v['mode']] ?? '-',
        'تاریخ پیشنهادی' => $v['date'] !== '' ? jalali_label($v['date']) . ' (میلادی: ' . $v['date'] . ')' : '-', 'زمان' => $times[$v['time']] ?? '-', 'توضیحات' => $v['message'], 'موافقت با تماس' => $v['consent'] ? 'بله' : 'علامت نزده است',
    ], $v['email']);
    if ($result['ok']) $v = [];
}
$pre = $v['country'] ?? strtoupper((string) ($_GET['country'] ?? ''));
$preJob = $v['job'] ?? mb_substr(trim((string) ($_GET['job'] ?? '')), 0, 150);
if (!$v && $preJob !== '') $v['purpose'] = 'work';
$star = '<span class="req" aria-hidden="true">*</span>';
$err = function (string $k) use (&$result, $messages): string {
    $on = isset($result['errors'][$k]);
    return '<p class="field-err" id="err-' . $k . '"' . ($on ? '' : ' hidden') . '>' . e($messages[$k]) . '</p>';
};
$cls = function (string $k) use (&$result): string { return isset($result['errors'][$k]) ? 'field bad' : 'field'; };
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
      <div class="err" role="alert"><?php if (array_intersect_key($result['errors'], $messages)) echo '<div>لطفاً موارد مشخص‌شده با رنگ قرمز را کامل کنید.</div>'; else foreach ($result['errors'] as $er) echo '<div>' . e($er) . '</div>'; ?></div>
    <?php endif; ?>
    <p class="req-note"><span class="req" aria-hidden="true">*</span> پر کردن بخش‌های ستاره‌دار الزامی است. تا کامل نشوند، فرم ارسال نمی‌شود.</p>
    <form id="appointment-form" method="post" action="appointment.php" novalidate>
      <?= form_hidden() ?>
      <div class="row">
        <div class="<?= $cls('name') ?>"><label for="name">نام و نام خانوادگی <?= $star ?></label><input id="name" name="name" required aria-describedby="err-name" maxlength="100" value="<?= e($v['name'] ?? '') ?>" autocomplete="name"><?= $err('name') ?></div>
        <div class="<?= $cls('phone') ?>"><label for="phone">شمارهٔ تماس <?= $star ?></label><input id="phone" name="phone" required aria-describedby="err-phone" maxlength="30" dir="ltr" inputmode="tel" value="<?= e($v['phone'] ?? '') ?>" autocomplete="tel"><?= $err('phone') ?></div>
      </div>
      <div class="row">
        <div class="<?= $cls('email') ?>"><label for="email">ایمیل</label><input id="email" name="email" aria-describedby="err-email" type="email" maxlength="200" dir="ltr" value="<?= e($v['email'] ?? '') ?>" autocomplete="email"><?= $err('email') ?></div>
        <div class="<?= $cls('country') ?>"><label for="country">کشور مقصد <?= $star ?></label>
          <select id="country" name="country" required aria-describedby="err-country"><option value="">انتخاب کنید</option>
            <?php foreach ($countries as $iso => $n): ?><option value="<?= e($iso) ?>"<?= $pre === $iso ? ' selected' : '' ?>><?= e($n) ?></option><?php endforeach; ?>
          </select><?= $err('country') ?></div>
      </div>
      <div class="row">
        <div class="<?= $cls('age') ?>"><label for="age">سن <?= $star ?></label><input id="age" name="age" required aria-describedby="err-age" maxlength="3" inputmode="numeric" value="<?= e(fa_digits($v['age'] ?? '')) ?>" placeholder="مثلاً ۳۲"><?= $err('age') ?></div>
        <div class="<?= $cls('job') ?>"><label for="job">شغل مورد نظر <?= $star ?></label><input id="job" name="job" required aria-describedby="err-job" maxlength="150" value="<?= e($preJob) ?>" placeholder="اگر نمی‌دانید بنویسید «مشخص نیست»"><?= $err('job') ?></div>
      </div>
      <div class="row">
        <div class="field"><label for="purpose">هدف مهاجرت</label>
          <select id="purpose" name="purpose"><option value="">انتخاب کنید</option>
            <?php foreach ($purposes as $k => $n): ?><option value="<?= $k ?>"<?= ($v['purpose'] ?? '') === $k ? ' selected' : '' ?>><?= e($n) ?></option><?php endforeach; ?>
          </select></div>
        <div class="field"><label for="mode">نوع جلسه</label>
          <select id="mode" name="mode"><option value="">انتخاب کنید</option>
            <?php foreach ($modes as $k => $n): ?><option value="<?= $k ?>"<?= ($v['mode'] ?? '') === $k ? ' selected' : '' ?>><?= e($n) ?></option><?php endforeach; ?>
          </select></div>
      </div>
      <div class="row">
        <div class="<?= $cls('date') ?>"><label for="date">تاریخ پیشنهادی</label><input id="date" name="date" aria-describedby="err-date" type="date" min="<?= date('Y-m-d') ?>" value="<?= e($v['date'] ?? '') ?>"><?= $err('date') ?></div>
        <div class="field"><label for="time">زمان پیشنهادی</label>
          <select id="time" name="time"><option value="">انتخاب کنید</option><?php foreach ($times as $k => $n): ?><option value="<?= $k ?>"<?= ($v['time'] ?? '') === $k ? ' selected' : '' ?>><?= e($n) ?></option><?php endforeach; ?></select></div>
      </div>
      <div class="field"><label for="message">توضیح کوتاه دربارهٔ شرایط شما</label><textarea id="message" name="message" maxlength="2000" placeholder="مثلاً رشته و مدرک تحصیلی، سابقهٔ کار، سطح زبان"><?= e($v['message'] ?? '') ?></textarea>
        <p class="hint">لطفاً شمارهٔ گذرنامه یا مدارک شناسایی را اینجا ننویسید.</p></div>
      <div class="field"><label style="font-weight:400"><input type="checkbox" id="consent" name="consent" value="1" style="width:auto;margin-inline-end:8px"<?= !empty($v['consent']) ? ' checked' : '' ?>>موافقم که برای پیگیری این درخواست با من تماس گرفته شود.</label></div>
      <button class="btn btn-gold" type="submit">ثبت درخواست</button>
    </form>
  </div>
  <aside>
    <div class="card"><h3>پیش از جلسه</h3><p>اگر مدرک تحصیلی، سوابق کاری یا نتیجهٔ آزمون زبان دارید، آن‌ها را آماده کنید تا ارزیابی دقیق‌تری داشته باشیم.</p></div>
  </aside>
</div></section>
<script src="assets/jalali-picker.js?v=2" defer></script>
<script src="assets/appointment-form.js?v=3" defer></script>
<?php page_foot();
