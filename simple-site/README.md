# amitisazar.com: ۶ صفحهٔ فارسی (PHP)

برای هاست اشتراکی با PHP 7.4 یا بالاتر، بدون پایگاه داده.

- `index.php` دربارهٔ شرکت · `team.php` همکاران · `destinations.php` کشورها و شرایط · `appointment.php` درخواست وقت · `articles.php` مقالات · `contact.php` تماس
- نام، اطلاعات تماس، ایمیل دریافت فرم‌ها و متن «دربارهٔ ما»: `inc/config.php`
- همکاران: `inc/team.php` · کشورها و فرصت‌های شغلی: `inc/jobs.php` · مقالات: `inc/articles.php` (با `'show' => true` منتشر می‌شود؛ پس از انتشار، نشانی آن را به `sitemap.xml` هم اضافه کنید)
- نصب: همهٔ فایل‌ها (از جمله `.htaccess`) را در `public_html` بارگذاری کنید. پس از فعال‌شدن SSL، سه خط انتهای `.htaccess` را فعال کنید.
- فرم‌ها چیزی روی سرور ذخیره نمی‌کنند و فقط با ایمیل (`mail()` هاست) ارسال می‌شوند؛ تا `mail_to` خالی است، فرم پیام را نمی‌پذیرد.
- فونت نام برند (امیری، ضخیم) فقط حروف «آمیتیس آذر» را دارد. اگر نام عوض شد: `pyftsubset amiri-arabic-700-normal.woff2 --text="نام جدید" --layout-features='*' --flavor=woff2 --output-file=assets/fonts/amiri-brand.woff2`
