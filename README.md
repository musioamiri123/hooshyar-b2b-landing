# لندینگ‌پیج دوزبانه B2B (فارسی / انگلیسی) — اتوماتیک‌سازی فرآیندها و آکادمی هوش مصنوعی

وب‌سایت لندینگ‌پیج ریسپانسیو، مدرن و دوزبانه (`FA` راست‌به‌چپ با ترکیب **Aviny** برای تیترها و **Estedad-FD** برای خوانایی متن / `EN` چپ‌به‌راست با **Plus Jakarta Sans** و **Inter**) ویژه مدیران عامل و مدیران عملیات، آماده اجرا روی **Google Cloud Run** و سازگار با **Firebase Hosting** یا اتصال به **Firestore / Webhook / Google Sheets**.

---

## ۱. تغییر نام برند (`BRAND_NAME`)

برای تغییر نام برند در کل سایت (هدر، فوتر، تایتل صفحه و هر دو زبان فارسی و انگلیسی)، فایل زیر را باز کنید:

- `public/js/config.js`

```js
export const BRAND_NAME = Object.freeze({
  fa: 'نام برند فارسی شما',
  en: 'Your Brand Name',
});
```

---

## ۲. قرار دادن فایل موزیک پس‌زمینه (`lofi-background.mp3`)

پخش‌کننده شناور به‌صورت پیش‌فرض در حالت **Pause** بارگذاری می‌شود و ابتدا به دنبال فایل زیر می‌گردد:

- مسیر فایل: `public/assets/lofi-background.mp3` (از دید مرورگر: `./assets/lofi-background.mp3`)

کافی است فایل MP3 بی‌کلام Lo-Fi خود را با همین نام در پوشه `public/assets/` قرار دهید. در صورتی که این فایل هنوز قرار داده نشده باشد، پخش‌کننده به‌صورت خودکار یک موزیک Lo-Fi بیس‌دار و ملایم با **Web Audio API** پخش می‌کند.

---

## ۳. اتصال فرم درخواست جلسه عارضه‌یابی

فرم سایت به‌صورت پیش‌فرض به مسیر `POST /api/consultation` در `server.js` ارسال می‌شود (با اعتبارسنجی سمت کلاینت و سرور). برای ذخیره واقعی درخواست‌ها یکی از سه روش زیر را انتخاب کنید:

### روش الف — اتصال به Google Sheets (بدون نیاز به سرور اضافه)
1. در Google Sheets یک فایل جدید بسازید و از منوی **Extensions → Apps Script** کد زیر را قرار دهید:

```javascript
function doPost(e) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  const data = JSON.parse(e.postData.contents);
  sheet.appendRow([
    data.submittedAt || new Date().toISOString(),
    data.managerName,
    data.companyName,
    data.teamSize,
    data.contact,
    data.challenge,
    data.lang,
    data.roiSnapshot ? `${data.roiSnapshot.staff} staff / ${data.roiSnapshot.monthlySavedHours} hrs/mo` : ''
  ]);
  return ContentService
    .createTextOutput(JSON.stringify({ ok: true }))
    .setMimeType(ContentService.MimeType.JSON);
}
```

2. روی **Deploy → New deployment → Web app** کلیک کنید و دسترسی را روی *Anyone* بگذارید.
3. آدرس Web App را در متغیر محیطی `FORM_WEBHOOK_URL` قرار دهید (برای اجرا روی Cloud Run یا لوکال):

```bash
FORM_WEBHOOK_URL="https://script.google.com/macros/s/YOUR_DEPLOY_ID/exec"
```

*(اگر سایت را به‌صورت کاملاً استاتیک روی Firebase Hosting بدون Node.js منتشر می‌کنید، می‌توانید همین URL را مستقیماً در `SITE_CONFIG.form.directWebhookUrl` داخل `public/js/config.js` بگذارید.)*

### روش ب — اتصال به Webhook (Make / Zapier / n8n / CRM)
آدرس Webhook خود را در `FORM_WEBHOOK_URL` تنظیم کنید (و در صورت نیاز کلید امنیتی را در `FORM_WEBHOOK_SECRET` که با هدر `X-Webhook-Token` ارسال می‌شود).

### روش ج — اتصال به Firestore در Google Cloud
پس از انتخاب یا ساخت پروژه Google Cloud و فعال‌سازی پایگاه داده Firestore، می‌توان ماژول `lib/leadStorage.js` را به `firebase-admin/firestore` متصل کرد و قوانین امنیتی `firestore.rules` را منتشر نمود.

---

## ۴. اجرا در محیط لوکال و دیپلوی

```bash
# نصب وابستگی‌ها
bun install   # یا npm install

# اجرای سرور لوکال (پیش‌فرض پورت 8080)
npm start
```

### دیپلوی روی Google Cloud Run
پروژه بدون نیاز به `Dockerfile` و مطابق ساختار استاندارد Node.js برای Cloud Run آماده شده است (`PORT` پیش‌فرض `8080` و بایند خودکار روی `0.0.0.0` در Cloud Run):

```bash
gcloud run deploy hooshyar-b2b-landing --source=. --region=us-east1 --allow-unauthenticated
```
