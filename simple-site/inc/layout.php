<?php
declare(strict_types=1);
$C = require __DIR__ . '/config.php';
function e(string $s): string { return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }
function fa_digits(string $s): string { return strtr($s, ['0'=>'۰','1'=>'۱','2'=>'۲','3'=>'۳','4'=>'۴','5'=>'۵','6'=>'۶','7'=>'۷','8'=>'۸','9'=>'۹']); }

function page_head(string $title, string $active, string $description): void {
    global $C;
    $nav = ['index.php' => 'دربارهٔ شرکت', 'team.php' => 'همکاران ما', 'destinations.php' => 'کشورها و شرایط', 'appointment.php' => 'درخواست وقت مشاوره', 'contact.php' => 'تماس با ما'];
    $full = $title === '' ? $C['brand'] . ' | ' . $C['tagline'] : $title . ' | ' . $C['brand'];
    ?><!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title><?= e($full) ?></title>
<meta name="description" content="<?= e($description) ?>">
<meta property="og:title" content="<?= e($full) ?>">
<meta property="og:description" content="<?= e($description) ?>">
<meta property="og:locale" content="fa_IR">
<meta name="theme-color" content="#4E7D32">
<link rel="preload" href="assets/fonts/Vazirmatn-FD-Regular.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="assets/fonts/nastaliq-brand.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="assets/style.css?v=5">
<link rel="icon" href="assets/favicon-64.png" type="image/png">
<link rel="apple-touch-icon" href="assets/apple-touch-icon.png">
<meta property="og:image" content="https://amitisazar.com/assets/poster-600.jpg">
</head>
<body>
<a class="skip" href="#main">رفتن به محتوای اصلی</a>
<header class="site-header">
  <div class="wrap header-row">
    <a class="brand" href="index.php"><img src="assets/emblem-200.jpg" alt="" width="60" height="60"><span><?= e($C['brand']) ?></span></a>
    <button class="menu-btn" aria-expanded="false" aria-controls="nav" onclick="var n=document.getElementById('nav');var o=n.classList.toggle('open');this.setAttribute('aria-expanded',o)">منو</button>
    <nav id="nav" aria-label="منوی اصلی">
      <?php foreach ($nav as $href => $label): ?>
        <a href="<?= $href ?>"<?= $href === $active ? ' aria-current="page"' : '' ?>><?= e($label) ?></a>
      <?php endforeach; ?>
    </nav>
  </div>
</header>
<main id="main">
<?php
}

function page_foot(): void {
    global $C; ?>
</main>
<footer class="site-footer">
  <div class="wrap footer-grid">
    <div>
      <p class="brand"><img src="assets/emblem-200.jpg" alt="" width="56" height="56"><span><?= e($C['brand']) ?></span></p>
      <p class="muted"><?= e($C['tagline']) ?></p>
      <?php if ($C['licence'] !== ''): ?><p class="muted small">شمارهٔ مجوز: <?= e(fa_digits($C['licence'])) ?></p><?php endif; ?>
    </div>
    <div>
      <p class="label">تماس</p>
      <?php contact_lines(); ?>
    </div>
    <div>
      <p class="label">مهم</p>
      <p class="muted small">اطلاعات این وب‌سایت عمومی است و مشاورهٔ حقوقی محسوب نمی‌شود. تصمیم دربارهٔ هر درخواست مهاجرت فقط با مرجع دولتی مربوط است و ما هیچ نتیجه‌ای را تضمین نمی‌کنیم.</p>
    </div>
  </div>
  <div class="wrap copyright">© <?= fa_digits((string) (int) date('Y')) ?> <?= e($C['brand']) ?>. تمامی حقوق محفوظ است.</div>
</footer>
</body>
</html>
<?php
}

function contact_lines(): void {
    global $C;
    $any = false;
    if ($C['phone'] !== '') { $any = true; echo '<p><a href="tel:' . e(preg_replace('/[^0-9+]/', '', $C['phone'])) . '" dir="ltr">' . e(fa_digits($C['phone'])) . '</a></p>'; }
    if ($C['email'] !== '') { $any = true; echo '<p><a href="mailto:' . e($C['email']) . '" dir="ltr">' . e($C['email']) . '</a></p>'; }
    if ($C['whatsapp'] !== '') { $any = true; echo '<p><a href="https://wa.me/' . e(preg_replace('/\D/', '', $C['whatsapp'])) . '" rel="noopener">واتس‌اپ</a></p>'; }
    if ($C['instagram'] !== '') { $any = true; echo '<p><a href="https://instagram.com/' . e(ltrim($C['instagram'], '@')) . '" rel="noopener">اینستاگرام</a></p>'; }
    if ($C['address'] !== '') { $any = true; echo '<p class="muted">' . e(fa_digits($C['address'])) . '</p>'; }
    if ($C['hours'] !== '') { $any = true; echo '<p class="muted">' . e(fa_digits($C['hours'])) . '</p>'; }
    if (!$any) echo '<p class="muted"><a href="contact.php">فرم تماس</a></p>';
}
