# amitisazar.com: ۵ صفحهٔ فارسی (PHP)

برای هاست اشتراکی با PHP 7.4 یا بالاتر، بدون پایگاه داده.

- `index.php` دربارهٔ شرکت · `team.php` همکاران · `destinations.php` کشورها و شرایط · `appointment.php` درخواست وقت · `contact.php` تماس
- نام، اطلاعات تماس، ایمیل دریافت فرم‌ها و متن «دربارهٔ ما»: `inc/config.php`
- همکاران: `inc/team.php` · کشورها و مسیرها: `inc/countries.php`
- نصب: همهٔ فایل‌ها (از جمله `.htaccess`) را در `public_html` بارگذاری کنید. پس از فعال‌شدن SSL، سه خط انتهای `.htaccess` را فعال کنید.
- فرم‌ها چیزی روی سرور ذخیره نمی‌کنند و فقط با ایمیل (`mail()` هاست) ارسال می‌شوند؛ تا `mail_to` خالی است، فرم پیام را نمی‌پذیرد.
- فونت نستعلیق نام برند فقط حروف «آمیتیس آذر» را دارد. اگر نام عوض شد: `pyftsubset noto-nastaliq-urdu-arabic-700-normal.woff2 --text="نام جدید" --layout-features='*' --flavor=woff2 --output-file=assets/fonts/nastaliq-brand.woff2`
