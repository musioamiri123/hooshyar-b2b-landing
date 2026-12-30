# پل اتصال امن درگاه زیبال روی دامنه `jeeet.ir` (`hooshyar-zibal-bridge.php`)

این فایل مستقل PHP روی سرور **Ubuntu / Nginx (`91.217.119.123`)** که هر دو دامنه **`jeeet.ir`** و **`jetacc.ir`** روی آن میزبانی می‌شوند قرار می‌گیرد تا:
1. درخواست‌های زیبال از **IP ثابت مجاز (`91.217.119.123`)** ارسال شوند.
2. آدرس بازگشت (`callbackUrl`) دقیقاً روی دامنه ثبت‌شده در درگاه زیبال یعنی **`https://jeeet.ir/hooshyar-zibal-bridge.php`** باشد.
3. تمام ارتباط با Cloudflare Worker هوش‌یار با امضای امن `HMAC-SHA256` و پنجره زمانی ۵ دقیقه‌ای محافظت شود.

## مراحل نصب روی سرور `91.217.119.123` (دامنه `jeeet.ir`)

1. فایل تنظیم‌شده `hooshyar-zibal-bridge.php` را در مسیر ریشه سایت `jeeet.ir` (کنار فایل `index.html` دامنه‌ی `jeeet.ir`) قرار دهید.
2. از آنجا که `jeeet.ir` یک صفحه استاتیک HTML روی Nginx است (ولی PHP-FPM همین الان برای `jetacc.ir` روی همان سرور فعال است)، کافی است فقط همین بلاک ۶ خطی را داخل `server {}` مربوط به `jeeet.ir` در تنظیمات Nginx اضافه کنید (بقیه فایل‌های `jeeet.ir` همچنان کاملاً استاتیک می‌مانند):
   ```nginx
   location = /hooshyar-zibal-bridge.php {
       include snippets/fastcgi-php.conf;
       fastcgi_pass unix:/run/php/php-fpm.sock; # دقیقاً همان سوکت PHP-FPM فعال روی کانفیگ jetacc.ir
   }
   ```
3. اجرای `sudo nginx -t && sudo systemctl reload nginx`.
4. در گروه مدیریتی تلگرام `@hoshyar_helpbot` دستور **`/paytest`** را ارسال کنید تا اتصال امن و آماده بودن درگاه زیبال تأیید شود.
