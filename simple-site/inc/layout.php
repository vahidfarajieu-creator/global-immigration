<?php
declare(strict_types=1);
require_once __DIR__ . '/jalali.php';
$C = require __DIR__ . '/config.php';
function e(string $s): string { return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }
function fa_digits(string $s): string { return strtr($s, ['0'=>'۰','1'=>'۱','2'=>'۲','3'=>'۳','4'=>'۴','5'=>'۵','6'=>'۶','7'=>'۷','8'=>'۸','9'=>'۹']); }

// Current Jalali year in Tehran, so the footer moves on by itself at Nowruz.
function jalali_year(string $when = 'now'): int {
    $d = new DateTime($when, new DateTimeZone('Asia/Tehran'));
    return jalali_from_gregorian((int) $d->format('Y'), (int) $d->format('n'), (int) $d->format('j'))[0];
}

// $path: canonical address when it differs from the menu item; $index = false keeps the page out of Google; $image: picture shown when the page is shared.
function page_head(string $title, string $active, string $description, string $path = '', bool $index = true, string $image = ''): void {
    global $C;
    $nav = ['index.php' => 'دربارهٔ مؤسسه', 'destinations.php' => 'کشورها و مشاغل', 'appointment.php' => 'درخواست وقت مشاوره', 'team.php' => 'همکاران ما', 'articles.php' => 'مقالات', 'contact.php' => 'تماس با ما'];
    $full = $title === '' ? $C['brand'] . ' | ' . ($C['seo_home_title'] ?? $C['tagline']) : $title . ' | ' . $C['brand'];
    $site = rtrim($C['site_url'] ?? 'https://amitisazar.com', '/');
    $canonical = $site . '/' . ($path !== '' ? $path : ($active === 'index.php' ? '' : $active));
    ?><!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title><?= e($full) ?></title>
<meta name="description" content="<?= e($description) ?>">
<?php if (!empty($GLOBALS['seo_keywords'])): ?><meta name="keywords" content="<?= e($GLOBALS['seo_keywords']) ?>">
<?php endif; ?>
<link rel="canonical" href="<?= e($canonical) ?>">
<meta name="robots" content="<?= $index ? 'index, follow, max-image-preview:large' : 'noindex, follow' ?>">
<meta property="og:type" content="website">
<meta property="og:site_name" content="<?= e($C['brand']) ?>">
<meta property="og:url" content="<?= e($canonical) ?>">
<meta property="og:title" content="<?= e($full) ?>">
<meta property="og:description" content="<?= e($description) ?>">
<meta property="og:locale" content="fa_IR">
<meta name="theme-color" content="#0F2A5A">
<link rel="preload" href="assets/fonts/Vazirmatn-FD-Regular.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="assets/fonts/amiri-brand-v2.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="assets/style.css?v=42">
<link rel="icon" href="assets/favicon-64.png" type="image/png">
<link rel="apple-touch-icon" href="assets/apple-touch-icon.png">
<meta property="og:image" content="<?= e($site) ?>/<?= e($image !== '' ? $image : 'assets/poster-600.jpg') ?>">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json"><?= business_jsonld($site) ?></script>
</head>
<body>
<a class="skip" href="#main">رفتن به محتوای اصلی</a>
<?php if (($C['legal_name'] ?? '') !== ''): ?>
<div class="legal-bar"><div class="wrap"><?= e($C['legal_name']) ?><?php if ($C['licence'] !== ''): ?> به شمارهٔ مجوز <?= e(fa_digits($C['licence'])) ?><?php endif; ?><?php if (($C['reg_no'] ?? '') !== ''): ?> و شمارهٔ ثبت <?= e(fa_digits($C['reg_no'])) ?><?php endif; ?><?php if (($C['agency_name'] ?? '') !== ''): ?> <span class="agency">(نام کاریابی: <?= e($C['agency_name']) ?>)</span><?php endif; ?></div></div>
<?php endif; ?>
<header class="site-header">
  <div class="wrap header-row">
    <button class="menu-btn" aria-expanded="false" aria-controls="nav" onclick="var n=document.getElementById('nav');var o=n.classList.toggle('open');this.setAttribute('aria-expanded',o)">منو</button>
    <a class="brand" href="index.php"><span class="brand-col"><span><?= e($C['brand']) ?></span><?php if ($C['licence'] !== ''): ?><small class="lic">شمارهٔ مجوز: <?= e(fa_digits($C['licence'])) ?> <span class="lic-org">از وزارت تعاون، کار و رفاه اجتماعی</span></small><?php endif; ?></span></a>
    <nav id="nav" aria-label="منوی اصلی">
      <?php foreach ($nav as $href => $label): ?>
        <a href="<?= $href ?>"<?= $href === $active ? ' aria-current="page"' : '' ?>><?= e($label) ?></a>
      <?php endforeach; ?>
    </nav>
    <a class="brand brand-logo" href="index.php" tabindex="-1" aria-hidden="true"><span class="spin-wrap"><img class="spin" src="assets/logo-header-blue.png" alt="" width="67" height="98"></span></a>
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
      <p class="brand"><span class="spin-wrap"><img class="spin" src="assets/logo-header.jpg" alt="" width="56" height="84"></span><span><?= e($C['brand']) ?></span></p>
      <p class="muted"><?= e($C['tagline']) ?></p>
      <?php if ($C['licence'] !== ''): ?><p class="muted small">شمارهٔ مجوز: <?= e(fa_digits($C['licence'])) ?></p><?php endif; ?>
    </div>
    <div>
      <p class="label">ما را در شبکه‌های اجتماعی دنبال کنید</p>
      <div class="socials foot-socials"><?php foreach ($C['socials'] as [$label, $url, $handle]) echo '<a class="social" href="' . e($url) . '" target="_blank" rel="noopener">' . social_icon($url) . '<span>' . e($label) . '<small dir="ltr">' . e($handle) . '</small></span></a>'; ?></div>
    </div>
    <div>
      <p class="label">مهم</p>
      <p class="muted small">اطلاعات این وب‌سایت عمومی است و مشاورهٔ حقوقی محسوب نمی‌شود. تصمیم دربارهٔ هر درخواست مهاجرت فقط با مرجع دولتی مربوط است و ما هیچ نتیجه‌ای را تضمین نمی‌کنیم.</p>
    </div>
  </div>
  <div class="wrap copyright">© ۱۴۰۱ - <?= fa_digits((string) jalali_year()) ?> <?= e($C['brand']) ?>. تمامی حقوق محفوظ است.</div>
</footer>
<script>
/* Cabin welcome chime, once per visit. We try to play it as soon as the
   page loads; where the browser blocks sound until the visitor interacts,
   it plays on the first tap, click or key press instead.
   Phones only allow sound from touchend/pointerup/click, not touchstart,
   so we listen to those and only mark it played once it really played. */
(function () {
  try { if (sessionStorage.getItem('chimed')) return; } catch (e) {}
  var evs = ['pointerup', 'touchend', 'click', 'keydown'];
  var a = new Audio('assets/welcome-chime.mp3');
  a.preload = 'auto';
  a.volume = 0.8;
  var busy = false;
  function stop() { evs.forEach(function (t) { document.removeEventListener(t, play, true); }); }
  function play() {
    if (busy) return;
    busy = true;
    var p = a.play();
    if (p && p.then) {
      p.then(function () {
        stop();
        try { sessionStorage.setItem('chimed', '1'); } catch (e) {}
      }).catch(function () { busy = false; });
    } else { stop(); }
  }
  evs.forEach(function (t) { document.addEventListener(t, play, { capture: true, passive: true }); });
  play();
})();
</script>
</body>
</html>
<?php
}

function tel_link(string $n): string {
    return '<a href="tel:' . e(preg_replace('/[^0-9+]/', '', $n)) . '" dir="ltr">' . e(fa_digits($n)) . '</a>';
}

// $full = true on the contact pages shows every number and channel; the footer shows a short version.
function contact_lines(bool $full = false): void {
    global $C;
    $phones = $C['phones'] ?? [];
    $mobiles = $C['mobiles'] ?? [];
    $socials = $C['socials'] ?? [];
    if ($C['address'] !== '') echo '<p>' . e(fa_digits($C['address'])) . '</p>';
    if ($phones) {
        $show = $full ? $phones : array_slice($phones, 0, 2);
        echo '<p><span class="muted">تلفن موسسه:</span> ' . implode(' ، ', array_map('tel_link', $show)) . '</p>';
    }
    if ($full) {
        foreach ($mobiles as [$label, $num]) echo '<p><span class="muted">' . e($label) . ':</span> ' . tel_link($num) . '</p>';
    }
    if ($C['email'] !== '') echo '<p><a href="mailto:' . e($C['email']) . '" dir="ltr">' . e($C['email']) . '</a></p>';
    if ($C['hours'] !== '') echo '<p class="muted">' . e(fa_digits($C['hours'])) . '</p>';
    $show = $full ? $socials : [];
    foreach ($show as [$label, $url, $handle]) echo '<p><a href="' . e($url) . '" rel="noopener" target="_blank">' . e($label) . ' <span dir="ltr">' . e($handle) . '</span></a></p>';
}

// Links that open the office location in Neshan, Balad, Snapp and Tapsi.
// Neshan and Balad take the point in a normal web address, which their apps also open.
// Snapp and Tapsi have no such address: on Android a geo: intent hands the point to the app as the destination
// (web app if it is not installed); elsewhere only their web app can be opened (see map_buttons).
function map_links(): array {
    global $C;
    [$lat, $lng] = $C['geo'];
    $geo = fn(string $package, string $web) => 'intent:' . $lat . ',' . $lng . '?q=' . rawurlencode($lat . ',' . $lng . '(' . $C['brand'] . ')')
        . '#Intent;scheme=geo;package=' . $package . ';S.browser_fallback_url=' . rawurlencode($web) . ';end';
    return [
        'neshan' => 'https://nshn.ir/?lat=' . $lat . '&lng=' . $lng,
        'balad' => 'https://balad.ir/location?latitude=' . $lat . '&longitude=' . $lng . '&zoom=17',
        'snapp' => 'https://app.snapp.taxi/',
        'snapp_android' => $geo('cab.snapp.passenger', 'https://app.snapp.taxi/'),
        'tapsi' => 'https://app.tapsi.cab/',
        'tapsi_android' => $geo('taxi.tap30.passenger', 'https://app.tapsi.cab/'),
    ];
}

function map_buttons(): void {
    global $C;
    $l = map_links();
    echo '<div class="map-btns">';
    foreach (['neshan' => 'نشان', 'balad' => 'بلد'] as $k => $name) echo '<a class="act" href="' . e($l[$k]) . '" target="_blank" rel="noopener">' . icon('pin') . 'مسیریابی با ' . $name . '</a>';
    foreach (['snapp' => 'اسنپ', 'tapsi' => 'تپسی'] as $k => $name) echo '<a class="act ride" href="' . e($l[$k]) . '" data-android="' . e($l[$k . '_android']) . '" target="_blank" rel="noopener">' . icon('car') . 'رفتن با ' . $name . '</a>';
    echo '</div><p class="hint map-msg" role="status" hidden>نشانی کپی شد. آن را در قسمت مقصد بچسبانید.</p>'; ?>
<script>
(function () {
  var android = /Android/i.test(navigator.userAgent), msg = document.querySelector('.map-msg');
  document.querySelectorAll('.ride').forEach(function (a) {
    if (android) { a.href = a.dataset.android; a.removeAttribute('target'); return; }
    /* iPhone and desktop: Snapp and Tapsi can't be given a destination, so copy the address for pasting. */
    a.addEventListener('click', function () {
      if (navigator.clipboard) navigator.clipboard.writeText(<?= json_encode(fa_digits(preg_replace('/\s*\(.*\)$/u', '', $C['address'])), JSON_UNESCAPED_UNICODE | JSON_HEX_TAG) ?>).then(function () { msg.hidden = false; }, function () {});
    });
  });
})();
</script>
<?php
}

// Small inline icons (stroke = currentColor).
function icon(string $n): string {
    $p = [
        'phone'  => '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
        'sms'    => '<path d="M4 5h16v11H8l-4 4z"/><path d="M8 10h8M8 13h5"/>',
        'pin'    => '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
        'car'    => '<path d="M4 16v-4l2-5.5h12L20 12v4z"/><path d="M4 12h16M6 16v2.5M18 16v2.5"/>',
        'clock'  => '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
        'insta'  => '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17" cy="7" r="1"/>',
        'chat'   => '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
        'office' => '<path d="M4 21V5l8-2 8 2v16"/><path d="M9 21v-4h6v4M8 8h2M14 8h2M8 12h2M14 12h2"/>',
        'lead'   => '<path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z"/>',
        'tg'     => '<path d="M21 4L3 11l6 2 2 6 3-4 5 4z"/><path d="M9 13l8-6"/>',
        'bale'   => '<path d="M12 3a9 9 0 1 0 4.5 16.8L21 21l-1.2-4.5A9 9 0 0 0 12 3z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
        'rubika' => '<path d="M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9z"/><path d="M12 8l3.5 2v4L12 16l-3.5-2v-4z"/>',
        'home'   => '<path d="M3 11l9-7 9 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5h4v5"/>',
        'food'   => '<path d="M7 3v18M4 3v5a3 3 0 0 0 6 0V3"/><path d="M17 21v-7M17 14c-2 0-3-2-3-5.5S15.5 3 17 3z"/>',
        'ticket' => '<path d="M3 7h18v3.5a1.5 1.5 0 0 0 0 3V17H3v-3.5a1.5 1.5 0 0 0 0-3z"/><path d="M14 7v2M14 11v2M14 15v2"/>',
        'check'  => '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
        'bolt'   => '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>',
        'call'   => '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
    ];
    return '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' . ($p[$n] ?? '') . '</svg>';
}

function person_card(array $m, int $i = 0): void {
    $num = preg_replace('/\D/', '', $m['phone'] ?? '');
    echo '<div class="person tone' . ($i % 3) . '">';
    if (!empty($m['photo'])) echo '<img class="avatar" src="' . e($m['photo']) . '" alt="' . e($m['name']) . '" loading="lazy">';
    else echo '<div class="avatar" aria-hidden="true">' . (!empty($m['icon']) ? icon($m['icon']) : e($m['initial'] ?? mb_substr($m['name'], 0, 1))) . '</div>';
    echo '<h3>' . e($m['name']) . '</h3><p class="role">' . e($m['role'] ?? '') . '</p>';
    if (!empty($m['note'])) echo '<p class="note">' . e($m['note']) . '</p>';
    if ($num !== '') {
        echo '<p class="num" dir="ltr">' . e(fa_digits($m['phone'])) . '</p><div class="acts">';
        echo '<a class="act call" href="tel:' . e($num) . '">' . icon('phone') . 'تماس</a>';
        echo '<a class="act" href="sms:' . e($num) . '">' . icon('sms') . 'پیامک</a>';
        if (!empty($m['bale'])) echo '<a class="act bale" href="https://ble.ir/' . e(ltrim($m['bale'], '@')) . '" target="_blank" rel="noopener" title="گفتگو در بله" aria-label="گفتگو در بله با ' . e($m['name']) . '">' . icon('chat') . '<span>بله</span></a>';
        echo '</div>';
    }
    echo '</div>';
}

// Structured data (schema.org) so Google and maps apps know the business: name, address, phones, hours, licence.
function business_jsonld(string $site): string {
    global $C;
    $intl = fn(string $n) => '+98' . substr(preg_replace('/\D/', '', $n), 1);
    $phones = array_map($intl, $C['phones'] ?? []);
    $data = [
        '@context' => 'https://schema.org',
        '@type' => ['ProfessionalService', 'LocalBusiness'],
        '@id' => $site . '/#business',
        'name' => $C['brand'],
        'alternateName' => $C['alt_names'] ?? [],
        'description' => 'مشاوره و مجری کاریابی بین‌المللی و مهاجرت کاری با مجوز رسمی، دفتر تهران.',
        'url' => $site . '/',
        'logo' => $site . '/assets/apple-touch-icon.png',
        'image' => $site . '/assets/poster-600.jpg',
        'telephone' => $phones[0] ?? null,
        'contactPoint' => array_map(fn($p) => ['@type' => 'ContactPoint', 'telephone' => $p, 'contactType' => 'customer service', 'areaServed' => 'IR', 'availableLanguage' => ['fa']], $phones),
        'address' => ['@type' => 'PostalAddress', 'streetAddress' => $C['street'] ?? 'میدان مادر، میرداماد', 'addressLocality' => 'تهران', 'addressRegion' => 'تهران', 'addressCountry' => 'IR'],
        'geo' => ['@type' => 'GeoCoordinates', 'latitude' => (float) $C['geo'][0], 'longitude' => (float) $C['geo'][1]],
        'hasMap' => map_links()['neshan'],
        'areaServed' => ['@type' => 'Country', 'name' => 'Iran'],
        'openingHoursSpecification' => [
            ['@type' => 'OpeningHoursSpecification', 'dayOfWeek' => ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday'], 'opens' => '09:00', 'closes' => '17:00'],
            ['@type' => 'OpeningHoursSpecification', 'dayOfWeek' => 'Thursday', 'opens' => '09:00', 'closes' => '13:00'],
        ],
        'sameAs' => array_values(array_filter(array_map(fn($s) => $s[1], $C['socials'] ?? []), fn($u) => str_contains($u, 'amitis'))),
        'knowsLanguage' => 'fa',
    ];
    if (($C['licence'] ?? '') !== '') $data['hasCredential'] = ['@type' => 'EducationalOccupationalCredential', 'credentialCategory' => 'license', 'name' => 'مجوز فعالیت شمارهٔ ' . $C['licence'], 'identifier' => $C['licence']];
    if (($C['legal_name'] ?? '') !== '') $data['legalName'] = $C['legal_name'];
    $data = array_filter($data, fn($v) => $v !== null && $v !== []);
    return json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG);
}

function social_icon(string $url): string {
    if (str_contains($url, 'instagram')) return icon('insta');
    if (str_contains($url, 't.me')) return icon('tg');
    if (str_contains($url, 'ble.ir')) return icon('bale');
    if (str_contains($url, 'rubika')) return icon('rubika');
    return icon('chat');
}
