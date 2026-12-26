<?php require __DIR__ . '/inc/layout.php';
$articles = array_filter(require __DIR__ . '/inc/articles.php', fn($a) => $a['show']);
$slug = isset($_GET['a']) && is_string($_GET['a']) ? $_GET['a'] : '';
$art = $articles[$slug] ?? null;
if ($slug !== '' && !$art) http_response_code(404);

if ($art):
    page_head($art['title'], 'articles.php', $art['summary'], 'articles.php?a=' . rawurlencode($slug)); ?>
<div class="page-head"><div class="wrap">
  <p class="crumb"><a href="articles.php">همهٔ مقالات</a></p>
  <h1><?= e($art['title']) ?></h1>
  <p><?= e($art['summary']) ?></p>
</div></div>
<section><div class="wrap">
  <article class="card article">
    <?php foreach ($art['body'] as $s): ?>
      <?php if ($s[0] !== ''): ?><h2><?= e($s[0]) ?></h2><?php endif; ?>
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
