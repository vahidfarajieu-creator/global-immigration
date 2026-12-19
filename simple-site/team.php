<?php require __DIR__ . '/inc/layout.php';
$team = require __DIR__ . '/inc/team.php';
page_head('همکاران و مشاوران مهاجرت', 'team.php', 'آشنایی با کارشناسان و مشاوران مهاجرت آمیتیس آذر در تهران، با شمارهٔ تماس مستقیم هر کارشناس برای پرسش دربارهٔ مهاجرت کاری، تحصیلی و خانوادگی.'); ?>
<div class="page-head"><div class="wrap">
  <h1>همکاران ما</h1>
  <p>پشت هر پرونده، آدم‌هایی هستند که با دقت و حوصله کنار شما می‌مانند. هر وقت پرسشی داشتید، مستقیم با کارشناس خودتان تماس بگیرید.</p>
</div></div>
<section><div class="wrap">
  <?php if (!$team): ?>
    <p class="placeholder">معرفی همکاران به‌زودی در این بخش قرار می‌گیرد.</p>
  <?php else: ?>
    <div class="people">
      <?php foreach ($team as $i => $m) person_card($m, $i); ?>
    </div>
  <?php endif; ?>
  <div class="cta-band">
    <div><h3>نمی‌دانید با چه کسی صحبت کنید؟</h3><p>فرم درخواست وقت را پر کنید؛ همکاران ما خودشان با شما تماس می‌گیرند.</p></div>
    <a class="btn btn-gold" href="appointment.php">درخواست وقت مشاوره</a>
  </div>
</div></section>
<?php page_foot();
