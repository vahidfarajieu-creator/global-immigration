<?php require __DIR__ . '/inc/layout.php';
$team = require __DIR__ . '/inc/team.php';
page_head('همکاران ما', 'team.php', 'آشنایی با همکاران و مشاوران ' . $C['brand'] . '.'); ?>
<div class="page-head"><div class="wrap">
  <h1>همکاران ما</h1>
  <p>تیمی که در مسیر مهاجرت کنار شماست.</p>
</div></div>
<section><div class="wrap">
  <?php if (!$team): ?>
    <p class="placeholder">معرفی همکاران به‌زودی در این بخش قرار می‌گیرد.</p>
  <?php else: ?>
    <div class="grid g3">
      <?php foreach ($team as $m): ?>
        <div class="card">
          <?php if (!empty($m['photo'])): ?><img src="<?= e($m['photo']) ?>" alt="<?= e($m['name']) ?>" style="width:100%;aspect-ratio:1;object-fit:cover;margin-bottom:14px" loading="lazy"><?php endif; ?>
          <h3><?= e($m['name']) ?></h3>
          <p style="color:var(--green);margin-bottom:8px"><?= e($m['role'] ?? '') ?></p>
          <?php if (!empty($m['phone'])): ?><p><?= tel_link($m['phone']) ?></p><?php endif; ?>
          <?php if (!empty($m['bio'])): ?><p><?= e(fa_digits($m['bio'])) ?></p><?php endif; ?>
          <?php if (!empty($m['licence'])): ?><p class="hint" style="margin-top:8px">مجوز: <?= e(fa_digits($m['licence'])) ?></p><?php endif; ?>
        </div>
      <?php endforeach; ?>
    </div>
  <?php endif; ?>
</div></section>
<?php page_foot();
