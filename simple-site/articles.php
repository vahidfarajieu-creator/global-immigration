<?php require __DIR__ . '/inc/layout.php';
$articles = array_filter(require __DIR__ . '/inc/articles.php', fn($a) => $a['show']);
$slug = isset($_GET['a']) && is_string($_GET['a']) ? $_GET['a'] : '';
$art = $articles[$slug] ?? null;
if ($slug !== '' && !$art) http_response_code(404);

if ($art):
    page_head($art['seo_title'] ?? $art['title'], 'articles.php', $art['summary'], 'articles.php?a=' . rawurlencode($slug), true, isset($art['cover']) ? 'assets/articles/' . $art['cover'] . '.jpg' : ''); ?>
<script type="application/ld+json"><?= json_encode(array_filter([
    '@context' => 'https://schema.org', '@type' => 'Article', 'headline' => $art['title'], 'description' => $art['summary'], 'inLanguage' => 'fa',
    'mainEntityOfPage' => rtrim($C['site_url'], '/') . '/articles.php?a=' . rawurlencode($slug),
    'image' => isset($art['cover']) ? rtrim($C['site_url'], '/') . '/assets/articles/' . $art['cover'] . '.jpg' : null,
    'datePublished' => $art['date'] ?? null,
    'author' => ['@type' => 'Organization', 'name' => $C['brand'], 'url' => rtrim($C['site_url'], '/') . '/'],
    'publisher' => ['@id' => rtrim($C['site_url'], '/') . '/#business'],
], fn($v) => $v !== null), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG) ?></script>
<div class="page-head"><div class="wrap">
  <p class="crumb"><a href="articles.php">همهٔ مقالات</a></p>
  <h1><?= e($art['title']) ?></h1>
  <p><?= e($art['summary']) ?></p>
</div></div>
<section><div class="wrap">
  <article class="card article">
    <?php if (isset($art['cover'])): $src = 'assets/articles/' . $art['cover']; ?>
      <img class="article-cover" src="<?= e($src) ?>.jpg" srcset="<?= e($src) ?>-768.jpg 768w, <?= e($src) ?>.jpg 1536w" sizes="(max-width: 860px) 100vw, 820px" alt="<?= e($art['cover_alt'] ?? '') ?>" width="1536" height="1024">
    <?php endif; ?>
    <?php foreach ($art['body'] as $s): ?>
      <?php if ($s[0] !== ''): $h = empty($s['sub']) ? 'h2' : 'h3'; ?><<?= $h ?>><?= e($s[0]) ?></<?= $h ?>><?php endif; ?>
      <?php foreach ($s[1] as $p): ?><p><?= e($p) ?></p><?php endforeach; ?>
      <?php if (!empty($s[2])): $tag = ($s[3] ?? '') === 'ol' ? 'ol' : 'ul'; ?><<?= $tag ?>><?php foreach ($s[2] as $li): ?><li><?= e($li) ?></li><?php endforeach; ?></<?= $tag ?>><?php endif; ?>
    <?php endforeach; ?>
  </article>
<?php else:
    // تا وقتی مقاله‌ای منتشر نشده، گوگل صفحهٔ خالی را فهرست نمی‌کند.
    page_head('مقالات', 'articles.php', 'مقالات و راهنماهای ' . $C['brand'] . ' دربارهٔ کاریابی بین‌المللی و مهاجرت کاری.', 'articles.php', $articles && $slug === ''); ?>
<div class="page-head"><div class="wrap">
  <h1>مقالات</h1>
  <p>راهنماهای ساده و کاربردی دربارهٔ کاریابی بین‌المللی و مهاجرت کاری.</p>
</div></div>
<section><div class="wrap">
  <?php if ($slug !== ''): ?><p class="placeholder">این مقاله پیدا نشد.</p><?php endif; ?>
  <?php if ($articles): ?>
    <div class="grid g3">
      <?php foreach ($articles as $key => $a): ?>
        <a class="card article-card" href="articles.php?a=<?= e(rawurlencode($key)) ?>">
          <?php if (isset($a['cover'])): ?><img src="assets/articles/<?= e($a['cover']) ?>-768.jpg" alt="" width="768" height="512" loading="lazy"><?php else: ?><span class="no-cover"><img src="assets/logo-header-blue.png" alt="" loading="lazy"></span><?php endif; ?>
          <h2><?= e($a['title']) ?></h2>
          <p><?= e($a['summary']) ?></p>
          <span class="more">ادامهٔ مطلب</span>
        </a>
      <?php endforeach; ?>
    </div>
  <?php elseif ($slug === ''): ?>
    <p class="placeholder">نخستین مقاله‌ها به‌زودی در این بخش منتشر می‌شوند.</p>
  <?php endif; ?>
<?php endif; ?>
  <div class="cta-band">
    <div><h3>پرسشی دربارهٔ شرایط خودتان دارید؟</h3><p>فرم درخواست وقت را پر کنید؛ همکاران ما با شما تماس می‌گیرند.</p></div>
    <a class="btn btn-gold" href="appointment.php">درخواست وقت مشاوره</a>
  </div>
</div></section>
<?php page_foot();
