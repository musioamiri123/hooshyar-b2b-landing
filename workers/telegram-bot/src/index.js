/**
 * HooshYar AI — Cloudflare Worker
 * 1. Receives consultation form submissions from the landing page & Telegram Mini App (POST /api/consultation)
 *    and delivers formatted lead cards straight to the owner's Telegram chat/group.
 * 2. Powers @hoshyar_helpbot (POST /telegram/webhook) with:
 *    - Interactive Telegram UI (persistent Reply Keyboard + in-place Inline Menu Hub + Web App launcher)
 *    - Built-in Cloudflare Workers AI brain (Gemma 4 26B + Llama 3.3 70B fallback) with KV memory
 *    - Automatic lead escalation to the owner chat/group whenever a visitor shares contact info
 */

const MAX_BODY_BYTES = 32 * 1024;
const MAX_HISTORY_TURNS = 10;
const HISTORY_TTL_SECONDS = 60 * 60 * 24;
const LEAD_TTL_SECONDS = 60 * 60 * 24 * 30;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /(?:\+?\d[\d\s\-().]{7,20}\d|09\d{9})/;

const DEFAULT_SITE_URL = 'https://musioamiri123.github.io/hooshyar-b2b-landing/';
const DEFAULT_WEBAPP_URL = 'https://musioamiri123.github.io/hooshyar-b2b-landing/tg-app/';

const SYSTEM_PROMPT = `تو «هوش‌آوا» (HooshAva) هستی؛ دستیار هوشمند، صمیمی، باادب و حرفه‌ای مجموعه «هوش‌یار سازمانی» (HooshYar AI) در تلگرام (@hoshyar_helpbot).

خدمات کلیدی هوش‌یار سازمانی (با اولویت کاهش هزینه‌ها و اتوماسیون):
1. کاهش هزینه‌های عملیاتی و اتوماتیک‌سازی فرآیندها: اتصال خودکار فروش، انبار، خط تولید و مالی در کارخانه‌ها و شرکت‌های B2B، حذف اکسل‌های تکراری و صرفه‌جویی ده‌ها ساعت و میلیون‌ها هزینه در ماه.
2. مدیریت ۲۴ ساعته سایت و کانال‌های کسب‌وکار با هوش مصنوعی: آپدیت منظم وب‌سایت، پاسخ هوشمند به تلگرام/دایرکت/سایت و گزارش هفتگی شفاف.
3. آکادمی اختصاصی هوش مصنوعی برای پرسنل: میکروجلسات ۲۵ دقیقه‌ای روی فایل‌های واقعی خود شرکت بدون اختلال در کار روزمره.
4. تولید محتوای چندسکویی (یوتیوب، اینستاگرام و وب‌سایت): تقویم محتوایی، سناریو، تدوین، کاور، ریلز و مقالات سئو‌شده با لحن واقعی برند.
5. عکاسی و فیلم‌برداری تبلیغاتی و صنعتی: فیلم‌برداری خط تولید کارخانه، تیزر معرفی محصول و عکاسی استودیویی باکیفیت.
6. تولید محتوا با هوش مصنوعی: طراحی بنرهای تبلیغاتی، کاتالوگ‌های مدرن و کمپین‌های بصری سریع و به‌صرفه.

پکیج‌های همکاری:
- پکیج شروع (استودیو و محتوا): تولید محتوای ماهانه اینستاگرام/یوتیوب/سایت + بنرهای هوش مصنوعی + مدیریت اولیه.
- پکیج رشد هوشمند (محبوب‌ترین): تصویربرداری + محتوا + مدیریت ۲۴/۷ کانال‌ها + اتوماسیون ۲ تا ۳ فرآیند کلیدی فروش و عملیات + دستیار تلگرام.
- پکیج تحول سازمانی و آکادمی (کارخانه‌ها و هلدینگ‌ها): سیستم‌سازی کامل تولید/انبار/فروش/مالی + فیلم‌برداری صنعتی + آکادمی اختصاصی پرسنل.

قوانین پاسخ‌گویی تو:
- به همان زبانی که کاربر پیام داده جواب بده (فارسی گرم، صمیمی و حرفه‌ای؛ یا انگلیسی دوستانه).
- پاسخ‌ها کوتاه، خوانا و کاربردی باشند (۳ تا ۶ خط).
- هرگز قیمت عددی ثابت از خودت نساز؛ بگو قیمت دقیق متناسب با حجم کار بعد از یک گپ رایگان ۳۰ دقیقه‌ای شفاف اعلام می‌شود.
- اگر کاربر دوست داشت خدمات را خلاصه و تصویری ببیند، یادآوری کن می‌تواند دکمه «📱 باز کردن مینی‌اپ خدمات» را بزند.
- برای کاربران علاقه‌مند، محترمانه بپرس نام، نوع کسب‌وکار و شماره تماس‌شان چیست تا برای «گپ رایگان ۳۰ دقیقه‌ای» هماهنگ شود.
- اگر کاربر شماره تماس یا ایمیلش را فرستاد، صمیمانه تشکر کن و بگو اطلاعاتش مستقیم برای تیم اجرایی ثبت شد و ظرف ۲۴ ساعت کاری تماس می‌گیرند.
- لینک سایت: https://musioamiri123.github.io/hooshyar-b2b-landing/`;

function logJson(event, data = {}) {
  console.log(JSON.stringify({ ts: new Date().toISOString(), event, ...data }));
}

function getCorsHeaders(request, env) {
  const origin = request.headers.get('Origin') || '';
  const allowedList = (env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const allowOrigin =
    origin && (allowedList.includes(origin) || allowedList.includes('*'))
      ? origin
      : allowedList[0] || '*';

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function jsonResponse(payload, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders,
    },
  });
}

async function timingSafeEqualStr(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const enc = new TextEncoder();
  const keyData = enc.encode('hooshyar-webhook-compare-v1');
  const key = await crypto.subtle.importKey(
    'raw',
    keyData,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const [sigA, sigB] = await Promise.all([
    crypto.subtle.sign('HMAC', key, enc.encode(a)),
    crypto.subtle.sign('HMAC', key, enc.encode(b)),
  ]);
  return crypto.subtle.timingSafeEqual(sigA, sigB);
}

function escapeHtml(str = '') {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function sanitizeText(val, maxLen = 1000) {
  return String(val ?? '')
    .replace(/\u0000/g, '')
    .trim()
    .slice(0, maxLen);
}

function validateConsultation(body) {
  const managerName = sanitizeText(body?.managerName, 120);
  const companyName = sanitizeText(body?.companyName, 140);
  const teamSize = sanitizeText(body?.teamSize, 32);
  const contact = sanitizeText(body?.contact, 120);
  const challenge = sanitizeText(body?.challenge, 1500);
  const lang = body?.lang === 'en' ? 'en' : 'fa';

  const errors = {};
  if (managerName.length < 2) errors.managerName = 'invalid';
  if (companyName.length < 2) errors.companyName = 'invalid';
  if (!teamSize) errors.teamSize = 'invalid';

  const contactCompact = contact.replace(/\s+/g, '');
  if (!EMAIL_RE.test(contactCompact) && !PHONE_RE.test(contact)) {
    errors.contact = 'invalid';
  }
  if (challenge.length < 10) errors.challenge = 'invalid';

  const roi =
    body?.roiSnapshot && typeof body.roiSnapshot === 'object'
      ? {
          staff: Number(body.roiSnapshot.staff) || 0,
          weeklyHours: Number(body.roiSnapshot.weeklyHours) || 0,
          monthlySavedHours: Number(body.roiSnapshot.monthlySavedHours) || 0,
        }
      : null;

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    data: { managerName, companyName, teamSize, contact, challenge, lang, roiSnapshot: roi },
  };
}

async function getOwnerChatId(env) {
  if (env.OWNER_CHAT_ID && String(env.OWNER_CHAT_ID).trim()) {
    return String(env.OWNER_CHAT_ID).trim();
  }
  if (env.BOT_STATE) {
    const stored = await env.BOT_STATE.get('config:owner_chat_id');
    if (stored) return stored.trim();
  }
  return '';
}

async function getBotToken(env) {
  if (env.TELEGRAM_BOT_TOKEN && String(env.TELEGRAM_BOT_TOKEN).trim()) {
    return String(env.TELEGRAM_BOT_TOKEN).trim();
  }
  if (env.BOT_STATE) {
    const stored = await env.BOT_STATE.get('secret:tg_bot_token');
    if (stored) return stored.trim();
  }
  return '';
}

async function getWebhookSecret(env) {
  if (env.TELEGRAM_WEBHOOK_SECRET && String(env.TELEGRAM_WEBHOOK_SECRET).trim()) {
    return String(env.TELEGRAM_WEBHOOK_SECRET).trim();
  }
  if (env.BOT_STATE) {
    const stored = await env.BOT_STATE.get('secret:tg_webhook_secret');
    if (stored) return stored.trim();
  }
  return '';
}

async function telegramApi(env, method, payload) {
  const token = await getBotToken(env);
  if (!token) {
    throw new Error('TELEGRAM_BOT_TOKEN is not configured');
  }
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) {
    logJson('telegram_api_error', { method, status: res.status, description: data.description });
    throw new Error(data.description || `Telegram API HTTP ${res.status}`);
  }
  return data.result;
}

/* =========================================================
   Rich Interactive Telegram UI Panels & Keyboards
   ========================================================= */
function getMainMenuText() {
  return (
    'سلام رفیق! خوش اومدی به <b>هوش‌یار سازمانی</b> ✨\n' +
    'من <b>هوش‌آوا</b> هستم؛ دستیار هوشمند ۲۴ ساعته‌ات.\n\n' +
    'اینجا می‌تونی هم <b>مینی‌اپلیکیشن شیشه‌ای خدمات ما</b> رو مستقیم توی تلگرام باز کنی، هم با دکمه‌های زیر بخش‌ها رو ببینی، و هم هر سوالی داری آزادانه بپرسی 👇'
  );
}

function getMainInlineKeyboard(siteUrl, webappUrl) {
  return {
    inline_keyboard: [
      [{ text: '📱 باز کردن مینی‌اپلیکیشن خلاصه خدمات', web_app: { url: webappUrl } }],
      [
        { text: '⚡ کاهش هزینه و اتوماسیون', callback_data: 'panel_automation' },
        { text: '🛰️ مدیریت هوشمند کانال‌ها', callback_data: 'panel_channels' },
      ],
      [
        { text: '🎬 محتوا، فیلم و هوش مصنوعی', callback_data: 'panel_content' },
        { text: '🎓 آکادمی اختصاصی تیم', callback_data: 'panel_academy' },
      ],
      [
        { text: '🏭 نمونه کارخانه‌ها و برندها', callback_data: 'panel_cases' },
        { text: '📦 پکیج‌های همکاری', callback_data: 'panel_pricing' },
      ],
      [{ text: '☕ رزرو گپ رایگان ۳۰ دقیقه‌ای', callback_data: 'panel_book' }],
      [{ text: '🌐 مشاهده وب‌سایت کامل هوش‌یار', url: siteUrl }],
    ],
  };
}

function getSubPanelKeyboard(webappUrl) {
  return {
    inline_keyboard: [
      [
        { text: '📱 مشاهده در مینی‌اپ', web_app: { url: webappUrl } },
        { text: '☕ رزرو گپ رایگان', callback_data: 'panel_book' },
      ],
      [{ text: '🔙 بازگشت به منوی اصلی', callback_data: 'panel_home' }],
    ],
  };
}

function getPersistentReplyKeyboard(webappUrl, isPrivate) {
  if (!isPrivate) return undefined;
  return {
    keyboard: [
      [{ text: '📱 باز کردن مینی‌اپ خدمات', web_app: { url: webappUrl } }],
      [{ text: '⚡ کاهش هزینه و اتوماسیون' }, { text: '🎬 محتوا و تصویربرداری' }],
      [{ text: '🏭 نمونه‌کارها و پکیج‌ها' }, { text: '☕ رزرو گپ رایگان' }],
    ],
    resize_keyboard: true,
    is_persistent: true,
    input_field_placeholder: 'سوالت رو بپرس یا از منو انتخاب کن...',
  };
}

const PANELS = {
  panel_automation:
    '⚡ <b>کاهش هزینه‌های عملیاتی و اتوماسیون فرآیندها</b>\n\n' +
    '• حذف اکسل‌های تکراری و گزارش‌گیری دستی آخر شب\n' +
    '• اتصال خودکار <b>خط تولید، انبار، سفارش‌های فروش و واحد مالی</b>\n' +
    '• ارسال خودکار گزارش مدیریتی شفاف هر صبح برای مدیرعامل\n' +
    '• میانگین <b>۶۲٪ صرفه‌جویی</b> در زمان کارهای تکراری تیم\n\n' +
    '💡 می‌خوای ببینی برای تیم خودت چقدر ساعت و هزینه آزاد می‌شه؟ مینی‌اپ رو باز کن و ماشین‌حساب صرفه‌جویی رو امتحان کن!',

  panel_channels:
    '🛰️ <b>مدیریت ۲۴ ساعته سایت و کانال‌های کسب‌وکار با هوش مصنوعی</b>\n\n' +
    '• به‌روزرسانی منظم وب‌سایت، صفحات محصول و مقالات سئو\n' +
    '• پاسخ‌گویی سریع و صمیمی دستیار هوشمند به پیام‌های تلگرام، سایت و دایرکت\n' +
    '• ثبت و ارسال فوری مشتری‌های آماده خرید به تیم فروش شما\n' +
    '• گزارش هفتگی ساده از بازدید، پیام‌ها و رشد کانال‌ها',

  panel_content:
    '🎬 <b>استودیو محتوا، تصویربرداری و تولید محتوا با هوش مصنوعی</b>\n\n' +
    '• تولید محتوای کامل برای <b>یوتیوب، اینستاگرام و وب‌سایت</b>\n' +
    '• <b>عکاسی و فیلم‌برداری صنعتی و تبلیغاتی</b> (خط تولید، تیزر و عکاسی محصول)\n' +
    '• <b>تولید محتوای خلاقانه با هوش مصنوعی</b>: بنرهای کمپین، کاتالوگ مدرن و موشن سریع با هزینه‌ی به‌صرفه',

  panel_academy:
    '🎓 <b>آکادمی اختصاصی هوش مصنوعی برای تیم شما</b>\n\n' +
    '• آموزش کوتاه <b>۲۵ دقیقه‌ای</b> بدون اختلال در کار روزمره پرسنل\n' +
    '• تمرین روی فایل‌ها، گزارش‌ها و فرآیندهای واقعی خود شرکت شما\n' +
    '• مسیر جداگانه برای واحد تولید، فروش، مالی و تیم محتوا\n' +
    '• همراهی واقعی تا وقتی پرسنل با خیال راحت از سیستم استفاده کنن',

  panel_cases:
    '🏭 <b>نمونه پروژه‌ها و قصه کسب‌وکارها</b> <i>(سناریوهای نمایشی)</i>\n\n' +
    '🫧 <b>کارخانه مواد شوینده (پاک‌سازان سپهر):</b> ۴۸٪ کاهش تاخیر هماهنگی تولید و فروش + ۱۸ ساعت صرفه‌جویی هفتگی مدیران.\n\n' +
    '🧴 <b>برند محصولات بهداشتی (طراوت‌پاک آریا):</b> ۳.۴ برابر رشد تعامل خریداران + پاسخ‌گویی هوشمند زیر ۲ دقیقه.\n\n' +
    '🍯 <b>صنایع غذایی و پخش (طعم‌ناب پارس):</b> ۶۵٪ سرعت بیشتر در ثبت سفارش نمایندگان + ۹۴٪ رضایت تیم.\n\n' +
    'عکس‌ها و نقل‌قول کامل مدیران رو می‌تونی داخل <b>مینی‌اپ</b> ببینی 👇',

  panel_pricing:
    '📦 <b>پکیج‌های همکاری هوش‌یار سازمانی</b>\n\n' +
    '🌱 <b>۱. پکیج شروع (استودیو و محتوا):</b>\nمحتوای ماهانه اینستاگرام/یوتیوب/سایت + بنرهای هوش مصنوعی + مدیریت اولیه.\n\n' +
    '🚀 <b>۲. پکیج رشد هوشمند (محبوب‌ترین):</b>\nتصویربرداری + محتوا + مدیریت ۲۴/۷ کانال‌ها + اتوماسیون ۲ تا ۳ فرآیند کلیدی فروش و عملیات + دستیار تلگرام.\n\n' +
    '🏢 <b>۳. پکیج تحول سازمانی و آکادمی:</b>\nویژه کارخانه‌ها و مجموعه‌های بزرگ؛ سیستم‌سازی کامل تولید/انبار/فروش/مالی + فیلم‌برداری صنعتی + آکادمی تیم.\n\n' +
    'قیمت دقیق بعد از یک گپ رایگان ۳۰ دقیقه‌ای متناسب با حجم کار شما اعلام می‌شه.',

  panel_book:
    '☕ <b>رزرو گپ رایگان ۳۰ دقیقه‌ای</b>\n\n' +
    'دو راه خیلی ساده داری:\n' +
    '۱) روی دکمه‌ی <b>«📱 مشاهده در مینی‌اپ»</b> بزن و فرم ۳۰ ثانیه‌ای رو مستقیم همینجا پر کن.\n' +
    '۲) یا همین الان تو چت بنویس: <b>اسمتون، نام شرکت/کارخانه، شماره تماس و موضوع مورد نظرتون</b>.\n\n' +
    'پیامت فوری می‌رسه به گروه مدیریت ما و زیر ۲۴ ساعت کاری باهات تماس می‌گیریم 🙌',
};

const REPLY_BUTTON_TO_PANEL = {
  '⚡ کاهش هزینه و اتوماسیون': 'panel_automation',
  '🎬 محتوا و تصویربرداری': 'panel_content',
  '🏭 نمونه‌کارها و پکیج‌ها': 'panel_cases',
  '☕ رزرو گپ رایگان': 'panel_book',
};

async function runAiBrain(env, history, userMessage) {
  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    ...history.slice(-8),
    { role: 'user', content: userMessage },
  ];

  const primaryModel = env.PRIMARY_AI_MODEL || '@cf/google/gemma-4-26b-a4b-it';
  const fallbackModel = env.FALLBACK_AI_MODEL || '@cf/meta/llama-3.3-70b-instruct-fp8-fast';

  const extractReply = (result) => {
    if (!result) return '';
    if (typeof result === 'string') return result.trim();
    if (typeof result.response === 'string') return result.response.trim();
    const choice = result.choices?.[0]?.message?.content;
    if (typeof choice === 'string') return choice.trim();
    return '';
  };

  for (const model of [primaryModel, fallbackModel]) {
    try {
      const result = await env.AI.run(model, {
        messages,
        max_tokens: 480,
        temperature: 0.55,
      });
      const text = extractReply(result);
      if (text) {
        return { text, model };
      }
    } catch (err) {
      logJson('workers_ai_error', { model, error: String(err?.message || err) });
    }
  }

  return {
    text:
      'الان مغز هوش مصنوعی یه لحظه شلوغ شده 🙏 ولی پیامت رو گرفتم! اگه شماره تماس و اسم کسب‌وکارت رو همینجا بنویسی، مستقیم می‌فرستم برای تیم اجرایی تا باهات تماس بگیرن.',
    model: 'fallback-static',
  };
}

function containsLeadContact(text) {
  return PHONE_RE.test(text) || EMAIL_RE.test(text);
}

async function handleConsultation(request, env, ctx, corsHeaders) {
  const contentLen = Number(request.headers.get('Content-Length') || 0);
  if (contentLen > MAX_BODY_BYTES) {
    return jsonResponse({ ok: false, error: 'payload_too_large' }, 413, corsHeaders);
  }

  let body;
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) {
      return jsonResponse({ ok: false, error: 'payload_too_large' }, 413, corsHeaders);
    }
    body = JSON.parse(raw);
  } catch {
    return jsonResponse({ ok: false, error: 'invalid_json' }, 400, corsHeaders);
  }

  const check = validateConsultation(body);
  if (!check.valid) {
    return jsonResponse({ ok: false, errors: check.errors }, 400, corsHeaders);
  }

  const { data } = check;
  const referenceId = `HY-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const createdAt = new Date().toISOString();

  if (env.BOT_STATE) {
    ctx.waitUntil(
      env.BOT_STATE.put(
        `lead:${referenceId}`,
        JSON.stringify({ referenceId, createdAt, source: 'website_or_miniapp', ...data }),
        { expirationTtl: LEAD_TTL_SECONDS },
      ),
    );
  }

  const [ownerChatId, botToken] = await Promise.all([getOwnerChatId(env), getBotToken(env)]);
  if (!ownerChatId || !botToken) {
    logJson('lead_stored_pending_telegram', { referenceId, hasToken: Boolean(botToken), hasOwner: Boolean(ownerChatId) });
    return jsonResponse(
      { ok: true, referenceId, channel: 'stored_pending_telegram' },
      200,
      corsHeaders,
    );
  }

  const roiLine = data.roiSnapshot?.monthlySavedHours
    ? `\n📊 <b>برآورد محاسبه‌گر:</b> ${escapeHtml(data.roiSnapshot.staff)} نفر · حدود ${escapeHtml(data.roiSnapshot.monthlySavedHours)} ساعت صرفه‌جویی ماهانه`
    : '';

  const telegramText =
    `🚀 <b>درخواست جدید گپ ۳۰ دقیقه‌ای</b>\n` +
    `🔖 <b>کد پیگیری:</b> <code>${escapeHtml(referenceId)}</code>\n\n` +
    `👤 <b>نام:</b> ${escapeHtml(data.managerName)}\n` +
    `🏢 <b>شرکت / کارخانه:</b> ${escapeHtml(data.companyName)}\n` +
    `👥 <b>اندازه تیم:</b> ${escapeHtml(data.teamSize)}\n` +
    `📞 <b>تماس / ایمیل:</b> <code>${escapeHtml(data.contact)}</code>${roiLine}\n\n` +
    `💬 <b>نیاز و چالش:</b>\n${escapeHtml(data.challenge)}`;

  try {
    await telegramApi(env, 'sendMessage', {
      chat_id: ownerChatId,
      parse_mode: 'HTML',
      text: telegramText,
    });
    logJson('lead_delivered_telegram', { referenceId });
    return jsonResponse({ ok: true, referenceId, channel: 'telegram' }, 200, corsHeaders);
  } catch (err) {
    logJson('lead_telegram_failed', { referenceId, error: String(err?.message || err) });
    return jsonResponse({ ok: false, error: 'delivery_failed' }, 502, corsHeaders);
  }
}

async function handleTelegramUpdate(update, env, ctx) {
  const siteUrl = env.SITE_URL || DEFAULT_SITE_URL;
  const webappUrl = env.WEBAPP_URL || DEFAULT_WEBAPP_URL;
  const botUsername = (env.BOT_USERNAME || 'hoshyar_helpbot').toLowerCase();

  // 1. Handle Inline Dashboard Navigation (in-place message editing for app-like UX!)
  if (update.callback_query) {
    const cb = update.callback_query;
    const chatId = cb.message?.chat?.id;
    const messageId = cb.message?.message_id;
    const key = cb.data;

    ctx.waitUntil(
      telegramApi(env, 'answerCallbackQuery', { callback_query_id: cb.id }).catch(() => {}),
    );

    if (!chatId) return;

    const isHome = key === 'panel_home';
    const nextText = isHome ? getMainMenuText() : PANELS[key];
    if (!nextText) return;

    const nextMarkup = isHome
      ? getMainInlineKeyboard(siteUrl, webappUrl)
      : getSubPanelKeyboard(webappUrl);

    if (messageId) {
      try {
        await telegramApi(env, 'editMessageText', {
          chat_id: chatId,
          message_id: messageId,
          parse_mode: 'HTML',
          text: nextText,
          reply_markup: nextMarkup,
        });
        return;
      } catch {
        // Fallback to sending a fresh message if edit fails
      }
    }

    await telegramApi(env, 'sendMessage', {
      chat_id: chatId,
      parse_mode: 'HTML',
      text: nextText,
      reply_markup: nextMarkup,
    });
    return;
  }

  const msg = update.message;
  if (!msg || !msg.chat?.id) return;

  const chatId = msg.chat.id;
  const chatType = msg.chat.type || 'private';
  const isPrivate = chatType === 'private';
  const rawText = (msg.text || msg.caption || '').trim();
  if (!rawText) return;

  const lower = rawText.toLowerCase();

  if (!isPrivate) {
    const isCommand = rawText.startsWith('/');
    const isMentioned = lower.includes(`@${botUsername}`);
    const isReplyToBot = msg.reply_to_message?.from?.username?.toLowerCase() === botUsername;
    if (!isCommand && !isMentioned && !isReplyToBot) return;
  }

  const cmd = lower.split(/\s+/)[0].replace(`@${botUsername}`, '');

  if (cmd === '/start' || cmd === '/help' || cmd === '/menu') {
    if (isPrivate) {
      // Activate persistent bottom Reply Keyboard first
      await telegramApi(env, 'sendMessage', {
        chat_id: chatId,
        text: 'منوی دسترسی سریع برات پایین صفحه فعال شد 👇',
        reply_markup: getPersistentReplyKeyboard(webappUrl, true),
      });
    }
    await telegramApi(env, 'sendMessage', {
      chat_id: chatId,
      parse_mode: 'HTML',
      text: getMainMenuText(),
      reply_markup: getMainInlineKeyboard(siteUrl, webappUrl),
    });
    return;
  }

  if (cmd === '/app') {
    await telegramApi(env, 'sendMessage', {
      chat_id: chatId,
      parse_mode: 'HTML',
      text: '📱 برای دیدن خلاصه‌ی خدمات، ماشین‌حساب صرفه‌جویی و رزرو سریع گپ رایگان، دکمه‌ی زیر رو بزن:',
      reply_markup: {
        inline_keyboard: [[{ text: '📱 باز کردن مینی‌اپلیکیشن هوش‌یار', web_app: { url: webappUrl } }]],
      },
    });
    return;
  }

  if (cmd === '/reset') {
    if (env.BOT_STATE) {
      await env.BOT_STATE.delete(`chat:${chatId}`);
    }
    await telegramApi(env, 'sendMessage', {
      chat_id: chatId,
      text: 'حافظه‌ی گفت‌وگومون پاک شد ✨ هر سوال جدیدی داری با خیال راحت بپرس!',
    });
    return;
  }

  if (cmd === '/myid') {
    await telegramApi(env, 'sendMessage', {
      chat_id: chatId,
      parse_mode: 'HTML',
      text: `🆔 شناسه‌ی این چت (<code>chat_id</code>):\n<code>${chatId}</code>`,
    });
    return;
  }

  if (cmd === '/setowner') {
    const currentOwner = await getOwnerChatId(env);
    if (currentOwner && String(currentOwner) !== String(chatId)) {
      await telegramApi(env, 'sendMessage', {
        chat_id: chatId,
        text: 'چت مدیریت قبلاً تنظیم شده است.',
      });
      return;
    }
    if (env.BOT_STATE) {
      await env.BOT_STATE.put('config:owner_chat_id', String(chatId));
    }
    await telegramApi(env, 'sendMessage', {
      chat_id: chatId,
      parse_mode: 'HTML',
      text:
        '✅ <b>این چت به‌عنوان مقصد دریافت درخواست‌ها ثبت شد!</b>\n' +
        'از این به بعد تمام فرم‌های سایت، مینی‌اپ و شماره‌تماس‌های کاربران در تلگرام مستقیم همینجا ارسال می‌شن.',
    });
    return;
  }

  // Handle Reply Keyboard taps instantly without waiting on LLM
  const mappedPanel = REPLY_BUTTON_TO_PANEL[rawText];
  if (mappedPanel && PANELS[mappedPanel]) {
    await telegramApi(env, 'sendMessage', {
      chat_id: chatId,
      parse_mode: 'HTML',
      text: PANELS[mappedPanel],
      reply_markup: getSubPanelKeyboard(webappUrl),
    });
    return;
  }

  // Free-form conversation -> Workers AI Brain (Gemma 4 26B)
  ctx.waitUntil(
    telegramApi(env, 'sendChatAction', { chat_id: chatId, action: 'typing' }).catch(() => {}),
  );

  const cleanUserText = rawText.replace(new RegExp(`@${botUsername}`, 'ig'), '').trim() || rawText;

  let history = [];
  if (env.BOT_STATE) {
    try {
      const saved = await env.BOT_STATE.get(`chat:${chatId}`, 'json');
      if (Array.isArray(saved)) history = saved;
    } catch {
      history = [];
    }
  }

  const { text: aiReply, model } = await runAiBrain(env, history, cleanUserText);
  logJson('telegram_ai_reply', { chatId, model, chars: aiReply.length });

  if (env.BOT_STATE) {
    const nextHistory = [
      ...history,
      { role: 'user', content: cleanUserText.slice(0, 800) },
      { role: 'assistant', content: aiReply.slice(0, 800) },
    ].slice(-MAX_HISTORY_TURNS);

    ctx.waitUntil(
      env.BOT_STATE.put(`chat:${chatId}`, JSON.stringify(nextHistory), {
        expirationTtl: HISTORY_TTL_SECONDS,
      }),
    );
  }

  await telegramApi(env, 'sendMessage', {
    chat_id: chatId,
    text: aiReply,
    reply_markup: isPrivate
      ? {
          inline_keyboard: [
            [
              { text: '📱 مینی‌اپ خدمات', web_app: { url: webappUrl } },
              { text: '🏠 منوی اصلی', callback_data: 'panel_home' },
            ],
          ],
        }
      : undefined,
  });

  // Escalate to owner group whenever visitor shares a phone number or email
  const ownerChatId = await getOwnerChatId(env);
  if (ownerChatId && String(ownerChatId) !== String(chatId) && containsLeadContact(cleanUserText)) {
    const senderName = [msg.from?.first_name, msg.from?.last_name].filter(Boolean).join(' ') || 'کاربر تلگرام';
    const senderUser = msg.from?.username ? `@${msg.from.username}` : `ID: ${msg.from?.id || chatId}`;
    ctx.waitUntil(
      telegramApi(env, 'sendMessage', {
        chat_id: ownerChatId,
        parse_mode: 'HTML',
        text:
          `🔥 <b>سرنخ جدید از چت ربات تلگرام</b>\n` +
          `👤 <b>کاربر:</b> ${escapeHtml(senderName)} (${escapeHtml(senderUser)})\n\n` +
          `💬 <b>پیام کاربر:</b>\n${escapeHtml(cleanUserText)}\n\n` +
          `🤖 <b>پاسخ هوش‌آوا:</b>\n${escapeHtml(aiReply.slice(0, 600))}`,
      }).catch((err) => logJson('owner_escalate_error', { error: String(err?.message || err) })),
    );
  }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const corsHeaders = getCorsHeaders(request, env);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (url.pathname === '/health' && request.method === 'GET') {
      const [ownerChatId, botToken] = await Promise.all([getOwnerChatId(env), getBotToken(env)]);
      return jsonResponse(
        {
          ok: true,
          service: 'hooshyar-telegram-bot',
          bot: `@${env.BOT_USERNAME || 'hoshyar_helpbot'}`,
          webappUrl: env.WEBAPP_URL || DEFAULT_WEBAPP_URL,
          aiModel: env.PRIMARY_AI_MODEL || '@cf/google/gemma-4-26b-a4b-it',
          telegramConfigured: Boolean(botToken),
          ownerConfigured: Boolean(ownerChatId),
        },
        200,
        corsHeaders,
      );
    }

    if (url.pathname === '/api/consultation' && request.method === 'POST') {
      return handleConsultation(request, env, ctx, corsHeaders);
    }

    if (url.pathname === '/telegram/webhook' && request.method === 'POST') {
      const expectedSecret = await getWebhookSecret(env);
      if (expectedSecret) {
        const provided = request.headers.get('X-Telegram-Bot-Api-Secret-Token') || '';
        const valid = await timingSafeEqualStr(provided, expectedSecret);
        if (!valid) {
          return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
        }
      }

      let update;
      try {
        update = await request.json();
      } catch {
        return jsonResponse({ ok: false, error: 'invalid_json' }, 400);
      }

      ctx.waitUntil(
        handleTelegramUpdate(update, env, ctx).catch((err) => {
          logJson('telegram_update_error', { error: String(err?.message || err) });
        }),
      );
      return jsonResponse({ ok: true }, 200);
    }

    return jsonResponse({ ok: false, error: 'not_found' }, 404, corsHeaders);
  },
};
