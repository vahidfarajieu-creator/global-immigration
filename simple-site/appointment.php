<?php require __DIR__ . '/inc/layout.php'; require __DIR__ . '/inc/form.php'; require __DIR__ . '/inc/jalali.php';
form_start();
$countries = [];
foreach (require __DIR__ . '/inc/jobs.php' as $code => $d) $countries[strtoupper($code)] = $d['name'];
$countries['ZZ'] = 'هنوز مشخص نیست'; // an answer of its own, so nobody is stuck on this mandatory field
$purposes = ['work' => 'کار', 'other' => 'سایر / هنوز مطمئن نیستم'];
$times = ['morning' => 'صبح', 'afternoon' => 'بعدازظهر', 'any' => 'فرقی نمی‌کند'];
$modes = ['in_person' => 'حضوری', 'phone' => 'تلفنی', 'online' => 'آنلاین (تماس تصویری)'];
// Every field is mandatory. The same messages are used here and by assets/appointment-form.js.
$messages = [
    'name' => 'نام و نام خانوادگی را وارد کنید.',
    'age' => 'سن خود را به عدد وارد کنید (۱۵ تا ۹۹).',
    'phone' => 'شمارهٔ تماس معتبر وارد کنید.',
    'email' => 'ایمیل معتبر وارد کنید.',
    'country' => 'کشور مقصد را از فهرست انتخاب کنید.',
    'job' => 'شغل مورد نظر را بنویسید.',
    'purpose' => 'هدف مهاجرت را انتخاب کنید.',
    'mode' => 'نوع جلسه را انتخاب کنید.',
    'date' => 'تاریخ پیشنهادی را انتخاب کنید.',
    'time' => 'زمان پیشنهادی را انتخاب کنید.',
    'message' => 'توضیح کوتاهی دربارهٔ شرایط خود بنویسید.',
    'consent' => 'برای پیگیری درخواست، موافقت با تماس لازم است.',
];
$result = null; $v = [];
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $v = ['name' => clean('name', 100), 'age' => latin_digits(clean('age', 3)), 'phone' => clean('phone', 30), 'email' => clean('email', 200), 'country' => clean('country', 2), 'purpose' => clean('purpose', 20), 'job' => clean('job', 150),
          'mode' => clean('mode', 20), 'date' => clean('date', 10), 'time' => clean('time', 20), 'message' => clean('message', 2000, true), 'consent' => isset($_POST['consent'])];
    $bad = [
        'name' => mb_strlen($v['name']) < 2,
        'age' => !preg_match('/^\d{2}$/', $v['age']) || (int) $v['age'] < 15,
        'phone' => !valid_phone($v['phone']),
        'email' => !filter_var($v['email'], FILTER_VALIDATE_EMAIL),
        'country' => !isset($countries[$v['country']]),
        'job' => mb_strlen($v['job']) < 2,
        'purpose' => !isset($purposes[$v['purpose']]),
        'mode' => !isset($modes[$v['mode']]),
        'date' => !preg_match('/^\d{4}-\d{2}-\d{2}$/', $v['date']) || !checkdate((int) substr($v['date'], 5, 2), (int) substr($v['date'], 8, 2), (int) substr($v['date'], 0, 4)),
        'time' => !isset($times[$v['time']]),
        'message' => mb_strlen($v['message']) < 2,
        'consent' => !$v['consent'],
    ];
    $errors = array_intersect_key($messages, array_filter($bad));
    $result = $errors ? ['ok' => false, 'errors' => $errors] : form_send('درخواست وقت مشاوره: ' . $v['name'], [
        'نام' => $v['name'], 'سن' => $v['age'], 'تلفن' => $v['phone'], 'ایمیل' => $v['email'],
        'کشور مقصد' => $countries[$v['country']], 'شغل انتخابی' => $v['job'], 'هدف' => $purposes[$v['purpose']], 'نوع جلسه' => $modes[$v['mode']],
        'تاریخ پیشنهادی' => jalali_label($v['date']) . ' (میلادی: ' . $v['date'] . ')', 'زمان' => $times[$v['time']], 'توضیحات' => $v['message'],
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
    <p class="req-note"><span class="req" aria-hidden="true">*</span> پر کردن همهٔ بخش‌ها الزامی است. تا کامل نشوند، فرم ارسال نمی‌شود.</p>
    <form id="appointment-form" method="post" action="appointment.php" novalidate>
      <?= form_hidden() ?>
      <div class="row">
        <div class="<?= $cls('name') ?>"><label for="name">نام و نام خانوادگی <?= $star ?></label><input id="name" name="name" required aria-describedby="err-name" maxlength="100" value="<?= e($v['name'] ?? '') ?>" autocomplete="name"><?= $err('name') ?></div>
        <div class="<?= $cls('phone') ?>"><label for="phone">شمارهٔ تماس <?= $star ?></label><input id="phone" name="phone" required aria-describedby="err-phone" maxlength="30" dir="ltr" inputmode="tel" value="<?= e($v['phone'] ?? '') ?>" autocomplete="tel"><?= $err('phone') ?></div>
      </div>
      <div class="row">
        <div class="<?= $cls('email') ?>"><label for="email">ایمیل <?= $star ?></label><input id="email" name="email" required aria-describedby="err-email" type="email" maxlength="200" dir="ltr" value="<?= e($v['email'] ?? '') ?>" autocomplete="email"><?= $err('email') ?></div>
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
        <div class="<?= $cls('purpose') ?>"><label for="purpose">هدف مهاجرت <?= $star ?></label>
          <select id="purpose" name="purpose" required aria-describedby="err-purpose"><option value="">انتخاب کنید</option>
            <?php foreach ($purposes as $k => $n): ?><option value="<?= $k ?>"<?= ($v['purpose'] ?? '') === $k ? ' selected' : '' ?>><?= e($n) ?></option><?php endforeach; ?>
          </select><?= $err('purpose') ?></div>
        <div class="<?= $cls('mode') ?>"><label for="mode">نوع جلسه <?= $star ?></label>
          <select id="mode" name="mode" required aria-describedby="err-mode"><option value="">انتخاب کنید</option>
            <?php foreach ($modes as $k => $n): ?><option value="<?= $k ?>"<?= ($v['mode'] ?? '') === $k ? ' selected' : '' ?>><?= e($n) ?></option><?php endforeach; ?>
          </select><?= $err('mode') ?></div>
      </div>
      <div class="row">
        <div class="<?= $cls('date') ?>"><label for="date">تاریخ پیشنهادی <?= $star ?></label><input id="date" name="date" required aria-describedby="err-date" type="date" min="<?= date('Y-m-d') ?>" value="<?= e($v['date'] ?? '') ?>"><?= $err('date') ?></div>
        <div class="<?= $cls('time') ?>"><label for="time">زمان پیشنهادی <?= $star ?></label>
          <select id="time" name="time" required aria-describedby="err-time"><option value="">انتخاب کنید</option><?php foreach ($times as $k => $n): ?><option value="<?= $k ?>"<?= ($v['time'] ?? '') === $k ? ' selected' : '' ?>><?= e($n) ?></option><?php endforeach; ?></select><?= $err('time') ?></div>
      </div>
      <div class="<?= $cls('message') ?>"><label for="message">توضیح کوتاه دربارهٔ شرایط شما <?= $star ?></label><textarea id="message" name="message" required aria-describedby="err-message" maxlength="2000" placeholder="مثلاً رشته و مدرک تحصیلی، سابقهٔ کار، سطح زبان"><?= e($v['message'] ?? '') ?></textarea><?= $err('message') ?>
        <p class="hint">لطفاً شمارهٔ گذرنامه یا مدارک شناسایی را اینجا ننویسید.</p></div>
      <div class="<?= $cls('consent') ?>"><label style="font-weight:400"><input type="checkbox" id="consent" name="consent" value="1" required aria-describedby="err-consent" style="width:auto;margin-inline-end:8px"<?= !empty($v['consent']) ? ' checked' : '' ?>>موافقم که برای پیگیری این درخواست با من تماس گرفته شود. <?= $star ?></label><?= $err('consent') ?></div>
      <button class="btn btn-gold" type="submit">ثبت درخواست</button>
    </form>
  </div>
  <aside>
    <div class="card"><h3>پیش از جلسه</h3><p>اگر مدرک تحصیلی، سوابق کاری یا نتیجهٔ آزمون زبان دارید، آن‌ها را آماده کنید تا ارزیابی دقیق‌تری داشته باشیم.</p></div>
  </aside>
</div></section>
<script src="assets/jalali-picker.js?v=2" defer></script>
<script src="assets/appointment-form.js?v=2" defer></script>
<?php page_foot();
