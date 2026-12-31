# پل اتصال امن درگاه زیبال نسخه ۲ روی دامنه `shop.jeeet.ir` (`hooshyar-zibal-bridge.php`)

این فایل مستقل PHP روی سرور **Ubuntu / Nginx (`91.217.119.123`)** در مسیر پایدار `/var/www/hooshyar-bridge/hooshyar-zibal-bridge.php` قرار می‌گیرد و با پروتکل **v2** (کاملاً هم‌تراز با `workers/telegram-bot/src/zibal-bridge.js`) کار می‌کند:

1. **احراز هویت امن (HMAC-SHA256 + Timestamp + Atomic Nonce):**
   - هدرهای الزامی: `X-Hooshyar-Ts`، `X-Hooshyar-Nonce`، `X-Hooshyar-Sig`
   - رشته امضا: `HMAC_SHA256(HOOSHYAR_BRIDGE_SECRET, "{ts}.{nonce}.{message}")`
   - پنجره زمانی مجاز: ±۳۰۰ ثانیه (`MAX_CLOCK_SKEW_SEC`) + ثبت اتمی هر Nonce در `/var/lib/hooshyar-bridge/nonces/` برای جلوگیری از Replay Attack.
2. **مسیرهای کامل نسخه ۲:**
   - `GET ?action=ping` (امضا: `ping`)
   - `POST ?action=request` (امضا: بدنه خام JSON؛ بررسی `returnUrl` با Allowlist؛ ذخیره اتمی سفارش)
   - `GET ?action=callback` (تأیید سرور-به-سرور `/v1/verify` از IP ثابت، قفل فایل `flock`، بررسی دقیق مبلغ، مدیریت تکراری/لغوشده/ناموفق/بررسی دستی، وب‌هوک امضاشده v2 به ورکر، ریدایرکت امن)
   - `GET ?action=status&orderId=...` (امضا: `status:{orderId}`؛ استعلام معتبر وضعیت پرداخت توسط ورکر)
3. **ذخیره کلیدها خارج از Webroot:**
   کلیدها هرگز داخل فایل PHP کپی نمی‌شوند و از `/etc/hooshyar-bridge/env.php` (دسترسی `0640`، مالک `root:www-data`) خوانده می‌شوند.

## نصب و پیکربندی روی سرور `91.217.119.123`

1. فایل `hooshyar-zibal-bridge.php` را در `/var/www/hooshyar-bridge/hooshyar-zibal-bridge.php` قرار دهید و مالکیت دایرکتوری وضعیت را تنظیم کنید:
   ```bash
   mkdir -p /var/www/hooshyar-bridge /var/lib/hooshyar-bridge /etc/hooshyar-bridge
   chown -R www-data:www-data /var/www/hooshyar-bridge /var/lib/hooshyar-bridge
   chmod 750 /var/lib/hooshyar-bridge /etc/hooshyar-bridge
   chown root:www-data /etc/hooshyar-bridge
   ```
2. فایل `/etc/hooshyar-bridge/env.php` را با دسترسی `0640` (`root:www-data`) ایجاد و مقادیر واقعی را ثبت کنید:
   ```php
   <?php
   putenv("HOOSHYAR_ZIBAL_MERCHANT=YOUR_SHOP_JEEET_ZIBAL_MERCHANT");
   putenv("HOOSHYAR_BRIDGE_SECRET=EXACT_VALUE_OF_CLOUDFLARE_KV_secret:zibal_bridge_secret");
   putenv("HOOSHYAR_CALLBACK_BASE=https://shop.jeeet.ir/hooshyar-zibal-bridge.php");
   putenv("HOOSHYAR_RETURN_ALLOWLIST=https://hooshyar-telegram-bot.mostafahz1392.workers.dev/api/pay/zibal/return,https://hooshyar-ai.pages.dev/,https://musioamiri123.github.io/hooshyar-b2b-landing/");
   ```
3. بلاک‌های Nginx زیر را در کانفیگ دامنه `shop.jeeet.ir` (`/etc/nginx/conf.d/vpnjet-jeeet-shop-https.conf`) تنظیم کنید تا هم `/hooshyar-zibal-bridge.php` و هم صفحه رسمی تسویه‌حساب `/checkout/` از ریدایرکت ۳۰۱ مستثنی شوند (تا هدر `Referer` مرورگر مطابق قوانین شاپرک دقیقاً `https://shop.jeeet.ir/` باشد):
   ```nginx
   if ($uri ~ ^/checkout(/|$)) { set $redirect_to_jetacc 0; }

   location = /checkout {
       return 301 /checkout/$is_args$args;
   }

   location ^~ /checkout/ {
       alias /var/www/hooshyar-bridge/checkout/;
       index index.html;
       try_files $uri $uri/ /checkout/index.html;
       add_header Referrer-Policy "strict-origin-when-cross-origin" always;
       add_header X-Content-Type-Options nosniff always;
       add_header Cache-Control "no-cache" always;
   }

   location = /hooshyar-zibal-bridge.php {
       include fastcgi_params;
       fastcgi_param SCRIPT_FILENAME /var/www/hooshyar-bridge/hooshyar-zibal-bridge.php;
       fastcgi_pass unix:/run/php/php8.3-fpm.sock;
       add_header X-Content-Type-Options nosniff always;
       add_header Cache-Control "no-store, no-cache, must-revalidate" always;
   }
   ```
4. فایل صفحه تسویه‌حساب `workers/zibal-bridge/checkout/index.html` را در `/var/www/hooshyar-bridge/checkout/index.html` کپی کنید (`chown -R www-data:www-data /var/www/hooshyar-bridge/checkout`).
5. اجرا: `php -l /var/www/hooshyar-bridge/hooshyar-zibal-bridge.php && nginx -t && systemctl reload nginx`
6. در گروه مدیریت تلگرام `@hoshyar_helpbot` دستور **`/paytest`** را اجرا کنید و سپس از [فروشگاه هوش‌یار](https://hooshyar-ai.pages.dev/shop) روی پرداخت زیبال کلیک کنید تا وارد `https://shop.jeeet.ir/checkout/` و سپس صفحه رسمی شاپرک زیبال شوید.
