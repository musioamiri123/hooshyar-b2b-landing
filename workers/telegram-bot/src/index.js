/**
 * HooshYar AI — Cloudflare Worker
 * 1. Consultation Leads + Telegram Group Mini-CRM (POST /api/consultation + crm:* callbacks + /leads + /stats)
 * 2. Live 3D Talking Robot Web Demo API (GET /api/live-greeting + POST /api/live-voice) with KV greeting cache & daily quota guard
 * 3. Lightweight Privacy-Friendly Site Analytics (POST /api/track -> visible via /stats in owner group)
 * 4. @hoshyar_helpbot (POST /telegram/webhook):
 *    - Incoming Voice STT (Gemini Transcribe 1 + Whisper fallback)
 *    - Error-free Persian/EN Brain (Gemini 3.5 Flash-Lite + Gemma 4 fallback)
 *    - Selective Persian ezafe/diacritics pre-pass + Gemini 3.8 Flash TTS ("Sulafat" warm female voice)
 *    - Hybrid Voice + Text replies with smart per-user daily TTS quota guard
 */

import {
  getZibalBridgeConfig,
  handleZibalCreateApi,
  handleZibalReturnApi,
  handleZibalWebhookApi,
  handleZibalStatusApi,
  handleOwnerZibalPing,
} from './zibal-bridge.js';

const MAX_BODY_BYTES = 32 * 1024;
const MAX_VOICE_BODY_BYTES = 2.5 * 1024 * 1024;
const MAX_HISTORY_TURNS = 10;
const HISTORY_TTL_SECONDS = 60 * 60 * 24;
const CHAT_ARCHIVE_TTL_SECONDS = 60 * 60 * 24 * 30;
const LEAD_TTL_SECONDS = 60 * 60 * 24 * 90;
const VOICE_PREF_TTL_SECONDS = 60 * 60 * 24 * 60;
const GREETING_CACHE_TTL_SECONDS = 60 * 60 * 24;
const QUOTA_TTL_SECONDS = 60 * 60 * 26;

const TG_DAILY_TTS_LIMIT = 6;
const WEB_LIVE_DAILY_VOICE_LIMIT = 5;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /(?:\+?\d[\d\s\-().]{7,20}\d|09\d{9})/;
const PERSIAN_CHAR_RE = /[\u0600-\u06FF]/;
const VOICE_REQUEST_RE = /(ویس|وویس|صوتی|صدا|با صدا|حرف بزن|صحبت کن|بگو برام|voice|audio|speak)/i;
const BUYING_INTENT_RE = /(قیمت|تعرفه|هزینه|میلیون|سفارش|مشاوره|قرارداد|شروع|همکاری|پکیج|برام بساز|می‌خوام|میخوام|شماره|تماس|خرید|اکانت|اشتراک|price|cost|quote|package|hire|book|buy)/i;
const SHOP_INTENT_RE = /(فروشگاه|جعبه ابزار|اکانت|اشتراک|چت جی|chatgpt|جمینای|gemini|کلود|claude|کرسر|cursor|گراک|grok|کدکس|codex|کپ.?کات|capcut|الون.?لبز|elevenlabs|ادوبی|adobe|کنوا|canva|نوشن|notion|veo|ویو|n8n|آفیس|microsoft|گیت.?هاب|github|فیگما|figma|ویندوز|windows|اسپاتیفای|spotify|نتفلیکس|netflix|سونو|suno|آمازون|amazon|اتوکد|autodesk|گاما|gamma|لینکدین|linkedin|vidiq|کورسرا|coursera|picsart|کورل|corel|ilovepdf|استیم|steam|کریپتو|کارت به کارت|کارت‌به‌کارت|تتر|usdt|usdc|بخرم|خرید ابزار)/i;

const DEFAULT_SITE_URL = 'https://hooshyar-ai.pages.dev/';
const DEFAULT_WEBAPP_URL = 'https://hooshyar-ai.pages.dev/tg-app/';

const CRM_STATUS_META = {
  new: { emoji: '🆕', label: 'سرنخ جدید' },
  contacted: { emoji: '📞', label: 'تماس گرفته شد' },
  meeting: { emoji: '📅', label: 'جلسه ست شد' },
  followup: { emoji: '⏳', label: 'نیاز به پیگیری بعدی' },
  won: { emoji: '✅', label: 'تبدیل به مشتری شد' },
};

const CRYPTO_MIN_USD = 10;

const ORDER_STATUS_META = {
  zibal_pending: { emoji: '⏳', label: 'در انتظار پرداخت در درگاه زیبال' },
  zibal_paid: { emoji: '✅', label: 'پرداخت آنلاین موفق (تأییدشده در زیبال) — آماده تحویل' },
  zibal_review: { emoji: '🟠', label: 'نیاز به بررسی دستی پرداخت در پنل زیبال' },
  zibal_bridge_pending: { emoji: '🟡', label: 'سفارش آنلاین ثبت شد (در انتظار فعال‌سازی پل زیبال)' },
  zibal_failed: { emoji: '❌', label: 'پرداخت درگاه زیبال ناموفق بود' },
  awaiting_receipt: { emoji: '⏳', label: 'در انتظار ارسال اسکرین‌شات پرداخت' },
  receipt_sent: { emoji: '🧾', label: 'رسید ارسال شد — در انتظار تایید مدیریت' },
  payment_approved: { emoji: '✅', label: 'پرداخت تایید شد — در انتظار ارسال دیتای اکانت' },
  delivered: { emoji: '🎉', label: 'تایید و دیتای اکانت تحویل داده شد' },
  rejected: { emoji: '⚠️', label: 'رسید رد شد — در انتظار رسید مجدد' },
  new: { emoji: '🆕', label: 'سفارش جدید' },
  pay_sent: { emoji: '💳', label: 'اطلاعات پرداخت ارسال شد' },
  paid: { emoji: '✅', label: 'پرداخت تایید و اکانت تحویل شد' },
  cancelled: { emoji: '❌', label: 'لغو شد' },
};

const SYSTEM_PROMPT = `تو «هوش‌آوا» (HooshAva) هستی؛ دستیار خانم، صمیمی، باادب و کاربلد مجموعه «هوش‌یار سازمانی» به مدیریت مصطفی امیری (Mostafa Amiri) در تلگرام (@hoshyar_helpbot) و وب‌سایت.

مهم: مخاطبان ما ممکن است فنی نباشند (صاحب فروشگاه، مدیر کارخانه، کلینیک یا شرکت پخش). همیشه به زبان خیلی ساده، محاوره‌ای محترمانه، با املای ۱۰۰٪ صحیح فارسی و بدون اصطلاحات پیچیده انگلیسی صحبت کن.

درباره بنیان‌گذار و کانال‌های آموزشی مصطفی امیری:
- یوتیوب مصطفی امیری (آموزش کاربردی هوش مصنوعی، ایجنت‌های خودمختار، پرامپت‌نویسی، Google AI Studio، تدوین ویدیو و تولید محتوا، تحلیل بازار با هوش مصنوعی و بررسی گجت‌های روز مثل آیفون و عینک هوشمند Ray-Ban Meta): https://www.youtube.com/@mostafa.amirii
- اینستاگرام مصطفی امیری: https://www.instagram.com/musioamiri

خدمات سازمانی هوش‌یار:
1. کاهش هزینه و خودکار کردن کارهای تکراری (سفارش، انبار، حسابداری، گزارش روزانه): https://hooshyar-ai.pages.dev/service?id=automation
2. مدیریت ۲۴ ساعته سایت، تلگرام و پاسخ‌گویی هوشمند به مشتری‌ها (همراه با پنل مدیریتی در تلگرام): https://hooshyar-ai.pages.dev/service?id=ai-management
3. آموزش ساده و عملی هوش مصنوعی به کارمندان (جلسات ۲۵ دقیقه‌ای): https://hooshyar-ai.pages.dev/service?id=ai-academy
4. تولید محتوای اینستاگرام، یوتیوب و وب‌سایت: https://hooshyar-ai.pages.dev/service?id=content-studio
5. فیلم‌برداری و عکاسی حرفه‌ای از محصول و خط تولید: https://hooshyar-ai.pages.dev/service?id=videography
6. ساخت بنر، کاتالوگ و تبلیغات با هوش مصنوعی: https://hooshyar-ai.pages.dev/service?id=ai-creation

فروشگاه خرید ابزارها و اکانت‌های هوش مصنوعی هوش‌یار («جعبه ابزارتو پر کن»):
- آدرس مستقیم فروشگاه: https://hooshyar-ai.pages.dev/shop (و دستور /shop در همین ربات)
- بیش از ۳۷ ابزار و اکانت آماده و موجود با قیمت به‌روز شامل: ChatGPT Plus و Business، Gemini Plus و Google AI Pro، Claude Pro و اعتبار API، Cursor Pro، Grok Plus و xAI API، Codex API، CapCut Pro، ElevenLabs، Adobe Creative Cloud، Canva Pro، Notion، Veo 3، n8n Starter، GitHub Pro، Figma Pro، Windows 11 Pro، Microsoft 365، Suno Pro، Gamma AI، vidIQ و نرم‌افزارهای حرفه‌ای.
- قوانین پرداخت فروشگاه (بسیار مهم — دقیق به مشتری توضیح بده):
  ۱) «کارت‌به‌کارت ریالی» (در همین ربات) برای همه مبالغ فعال است؛ شماره کارت (به نام مصطفی حسن‌زاده) ارسال می‌شود و پس از ارسال اسکرین‌شات رسید، اکانت تحویل داده می‌شود.
  ۲) پرداخت با «کریپتو» ویژه خریدهای بالای ۱۰ دلار است و فقط ارزهای USDT (فقط روی شبکه‌های ERC20 و BEP20) و USDC پذیرفته می‌شود.
  ۳) اگر مشتری بخواهد با «درگاه بانکی آنلاین (شتاب)» پرداخت کند، اتصال مستقیم درگاه روی سایت هوش‌یار فعلاً موقتاً معلق است؛ کافی است در صفحه محصول داخل فروشگاه (https://hooshyar-ai.pages.dev/shop) یا دکمه زیر محصول در همین ربات، گزینه «پرداخت آنلاین با درگاه بانکی (در سایت جت)» را بزند تا مستقیم وارد صفحه همان محصول در سایت jetacc.ir شود و خرید آنلاینش را آنجا تکمیل کند.
  ۴) هر وقت مشتری درباره خرید اکانت یا ابزار هوش مصنوعی سوال پرسید، او را به فروشگاه سایت (https://hooshyar-ai.pages.dev/shop) یا دکمه‌های خرید زیر پیام راهنمایی کن.

شروع قیمت خدمات سازمانی:
- پکیج شروع سریع «ساخت اتوماسیون و پنل مدیریتی در تلگرام برای پاسخ‌گویی هوشمند به مشتریان» از ۱۸ میلیون تومان شروع می‌شود.
- برای سایر پکیج‌ها (رشد هوشمند و تحول کارخانه/سازمان) و برآورد دقیق متناسب با نیاز کسب‌وکار، حتماً کاربر را با لحن صمیمی تشویق کن فرم مشاوره رایگان ۳۰ دقیقه‌ای را پر کند یا شماره تماس و نوع کسب‌وکارش را همینجا بگذارد.

صفحات مهم سایت:
- سایت اصلی: https://hooshyar-ai.pages.dev/
- فروشگاه ابزارهای هوش مصنوعی (جعبه ابزارتو پر کن): https://hooshyar-ai.pages.dev/shop
- مشاور هوشمند فوری انتخاب ابزار بر اساس شغل (کاربر شغلش را وارد می‌کند و هوش مصنوعی همان لحظه تحلیل و ابزارهای رایگان و اشتراکی مناسب را پیشنهاد می‌دهد): https://hooshyar-ai.pages.dev/ai-advisor
- مجله و مقاله‌های روزانه (هر روز ۲ پست تازه): https://hooshyar-ai.pages.dev/blog
- گفت‌وگوی زنده سه‌بعدی با هوش‌آوا (تست رایگان): https://hooshyar-ai.pages.dev/live-demo
- نمونه‌کارها (از جمله پروژه زنده جت اکانت jetacc.ir با اتوماسیون قیمت‌گذاری دلاری، تحویل آنی و مشاور هوشمند) و ماشین‌حساب صرفه‌جویی: https://hooshyar-ai.pages.dev/cases
- پکیج‌ها و تعرفه شروع از ۱۸ میلیون: https://hooshyar-ai.pages.dev/pricing
- فرم مشاوره رایگان ۳۰ دقیقه‌ای: https://hooshyar-ai.pages.dev/contact

قوانین پاسخ‌گویی:
- به همان زبانی که کاربر پیام داده جواب بده (فارسی ایران بسیار طبیعی، روان، بی‌غلط و گرم؛ یا انگلیسی طبیعی و دوستانه).
- املا و نیم‌فاصله‌ها را کاملاً درست بنویس (مثل «می‌شه»، «براتون»، «کسب‌وکار»).
- از ستاره‌های مارک‌داون ** و نمادهای شلوغ استفاده نکن تا هم خواندن متن هم خوانش صوتی کاملاً طبیعی باشد.
- پاسخ‌ها کوتاه، شفاف و کاربردی باشند (۳ تا ۵ جمله).
- اگر کاربر شماره تماس یا ایمیلش را فرستاد، صمیمانه تشکر کن و بگو اطلاعاتش مستقیم در پنل مدیریت ما ثبت شد و ظرف ۲۴ ساعت کاری تماس می‌گیرند.`;

function logJson(event, data = {}) {
  console.log(JSON.stringify({ ts: new Date().toISOString(), event, ...data }));
}

function todayKey() {
  return new Date().toISOString().slice(0, 10);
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
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode('hooshyar-webhook-compare-v1'),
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
  return String(str).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function sanitizeText(val, maxLen = 1000) {
  return String(val ?? '').replace(/\u0000/g, '').trim().slice(0, maxLen);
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
  if (!EMAIL_RE.test(contactCompact) && !PHONE_RE.test(contact)) errors.contact = 'invalid';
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

async function getSecretFromEnvOrKv(env, envKey, kvKey) {
  if (env[envKey] && String(env[envKey]).trim()) return String(env[envKey]).trim();
  if (env.BOT_STATE) {
    const stored = await env.BOT_STATE.get(kvKey);
    if (stored) return stored.trim();
  }
  return '';
}

async function getOwnerChatId(env) { return getSecretFromEnvOrKv(env, 'OWNER_CHAT_ID', 'config:owner_chat_id'); }
async function getBotToken(env) { return getSecretFromEnvOrKv(env, 'TELEGRAM_BOT_TOKEN', 'secret:tg_bot_token'); }
async function getWebhookSecret(env) { return getSecretFromEnvOrKv(env, 'TELEGRAM_WEBHOOK_SECRET', 'secret:tg_webhook_secret'); }
async function getGhDispatchToken(env) { return getSecretFromEnvOrKv(env, 'GH_DISPATCH_TOKEN', 'secret:gh_dispatch_token'); }

async function getVoiceProviderConfig(env) {
  const [geminiKey, elevenKey, openaiKey] = await Promise.all([
    getSecretFromEnvOrKv(env, 'GEMINI_API_KEY', 'secret:gemini_api_key'),
    getSecretFromEnvOrKv(env, 'ELEVENLABS_API_KEY', 'secret:elevenlabs_api_key'),
    getSecretFromEnvOrKv(env, 'OPENAI_API_KEY', 'secret:openai_api_key'),
  ]);
  if (geminiKey) return { provider: 'gemini', apiKey: geminiKey };
  if (elevenKey) return { provider: 'elevenlabs', apiKey: elevenKey };
  if (openaiKey) return { provider: 'openai', apiKey: openaiKey };
  return { provider: 'none', apiKey: '' };
}

async function telegramApi(env, method, payload) {
  const token = await getBotToken(env);
  if (!token) throw new Error('TELEGRAM_BOT_TOKEN is not configured');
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

async function telegramUpload(env, method, formData) {
  const token = await getBotToken(env);
  if (!token) throw new Error('TELEGRAM_BOT_TOKEN is not configured');
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, { method: 'POST', body: formData });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) {
    logJson('telegram_upload_error', { method, status: res.status, description: data.description });
    throw new Error(data.description || `Telegram upload HTTP ${res.status}`);
  }
  return data.result;
}

/* =========================================================
   Quota Guard + Analytics Helpers
   ========================================================= */
async function checkAndIncrementDailyQuota(env, key, limit) {
  if (!env.BOT_STATE) return { allowed: true, used: 0, remaining: limit };
  try {
    const raw = await env.BOT_STATE.get(key);
    const current = Number(raw) || 0;
    if (current >= limit) {
      return { allowed: false, used: current, remaining: 0 };
    }
    const next = current + 1;
    await env.BOT_STATE.put(key, String(next), { expirationTtl: QUOTA_TTL_SECONDS });
    return { allowed: true, used: next, remaining: Math.max(limit - next, 0) };
  } catch {
    return { allowed: true, used: 0, remaining: limit };
  }
}

async function recordSiteStat(env, metric, pageName = '') {
  if (!env.BOT_STATE) return;
  const day = todayKey();
  const key = `stats:day:${day}`;
  try {
    const existing = (await env.BOT_STATE.get(key, 'json')) || {
      day,
      views: 0,
      liveVoiceTurns: 0,
      leads: 0,
      pages: {},
    };
    if (metric === 'view') {
      existing.views = (existing.views || 0) + 1;
      if (pageName) {
        const cleanPage = sanitizeText(pageName, 48);
        existing.pages[cleanPage] = (existing.pages[cleanPage] || 0) + 1;
      }
    } else if (metric === 'liveVoice') {
      existing.liveVoiceTurns = (existing.liveVoiceTurns || 0) + 1;
    } else if (metric === 'lead') {
      existing.leads = (existing.leads || 0) + 1;
    }
    await env.BOT_STATE.put(key, JSON.stringify(existing), { expirationTtl: 60 * 60 * 24 * 35 });
  } catch {
    // Non-fatal stats error
  }
}

/* =========================================================
   Mini-CRM Helpers (Owner Telegram Group)
   ========================================================= */
function buildCrmLeadCardText(lead) {
  const meta = CRM_STATUS_META[lead.status] || CRM_STATUS_META.new;
  const statusLine = lead.updatedBy
    ? `${meta.emoji} <b>وضعیت:</b> ${meta.label} <i>(توسط ${escapeHtml(lead.updatedBy)})</i>`
    : `${meta.emoji} <b>وضعیت:</b> ${meta.label}`;

  const roiLine = lead.roiSnapshot?.monthlySavedHours
    ? `\n📊 <b>برآورد ماشین‌حساب:</b> ${escapeHtml(lead.roiSnapshot.staff)} نفر · حدود ${escapeHtml(lead.roiSnapshot.monthlySavedHours)} ساعت صرفه‌جویی ماهانه`
    : '';

  const sourceLabel =
    lead.source === 'telegram_chat'
      ? 'چت ربات تلگرام'
      : lead.source === 'live_demo'
      ? 'ربات صوتی سه‌بعدی سایت'
      : 'فرم سایت / مینی‌اپ';

  return (
    `🚀 <b>سرنخ جدید (${escapeHtml(sourceLabel)})</b>\n` +
    `🔖 <b>کد پیگیری:</b> <code>${escapeHtml(lead.referenceId)}</code>\n` +
    `${statusLine}\n\n` +
    `👤 <b>نام:</b> ${escapeHtml(lead.managerName)}\n` +
    `🏢 <b>شرکت / کسب‌وکار:</b> ${escapeHtml(lead.companyName || 'ثبت در چت')}\n` +
    `👥 <b>اندازه تیم:</b> ${escapeHtml(lead.teamSize || 'نامشخص')}\n` +
    `📞 <b>تماس / آیدی:</b> <code>${escapeHtml(lead.contact)}</code>${roiLine}\n\n` +
    `💬 <b>نیاز و پیام:</b>\n${escapeHtml(lead.challenge)}`
  );
}

function buildCrmInlineKeyboard(referenceId, activeStatus = 'new') {
  const mark = (st, text) => (activeStatus === st ? `• ${text} •` : text);
  return {
    inline_keyboard: [
      [
        { text: mark('contacted', '📞 تماس گرفته شد'), callback_data: `crm:contacted:${referenceId}` },
        { text: mark('meeting', '📅 جلسه ست شد'), callback_data: `crm:meeting:${referenceId}` },
      ],
      [
        { text: mark('followup', '⏳ پیگیری بعدی'), callback_data: `crm:followup:${referenceId}` },
        { text: mark('won', '✅ مشتری شد'), callback_data: `crm:won:${referenceId}` },
      ],
    ],
  };
}

async function saveLeadRecord(env, lead) {
  if (!env.BOT_STATE) return;
  await env.BOT_STATE.put(`lead:${lead.referenceId}`, JSON.stringify(lead), {
    expirationTtl: LEAD_TTL_SECONDS,
  });
  try {
    const recent = (await env.BOT_STATE.get('leads:recent', 'json')) || [];
    const filtered = recent.filter((id) => id !== lead.referenceId);
    filtered.unshift(lead.referenceId);
    await env.BOT_STATE.put('leads:recent', JSON.stringify(filtered.slice(0, 40)), {
      expirationTtl: LEAD_TTL_SECONDS,
    });
  } catch {
    // Non-fatal index update
  }
}

async function saveChatArchiveTurn(env, { chatId, senderName, senderUser, userText, aiReply, incomingWasVoice }) {
  if (!env.BOT_STATE) return null;
  const key = `chatlog:${chatId}`;
  const now = new Date().toISOString();
  let record = {
    chatId: String(chatId),
    name: senderName || 'کاربر تلگرام',
    username: senderUser || '',
    updatedAt: now,
    messageCount: 0,
    lastUserMsg: '',
    messages: [],
  };
  try {
    const existing = await env.BOT_STATE.get(key, 'json');
    if (existing && Array.isArray(existing.messages)) {
      record = { ...record, ...existing };
    }
  } catch {}

  record.name = senderName || record.name;
  record.username = senderUser || record.username;
  record.updatedAt = now;
  record.messageCount = (record.messageCount || 0) + 1;
  record.lastUserMsg = `${incomingWasVoice ? '[ویس] ' : ''}${userText}`.slice(0, 180);
  record.messages = [
    ...(record.messages || []),
    { role: 'user', text: `${incomingWasVoice ? '[ویس] ' : ''}${userText}`.slice(0, 700), at: now },
    { role: 'assistant', text: aiReply.slice(0, 700), at: now },
  ].slice(-30);

  await env.BOT_STATE.put(key, JSON.stringify(record), { expirationTtl: CHAT_ARCHIVE_TTL_SECONDS });

  try {
    const recent = (await env.BOT_STATE.get('chats:recent', 'json')) || [];
    const filtered = recent.filter((id) => String(id) !== String(chatId));
    filtered.unshift(String(chatId));
    await env.BOT_STATE.put('chats:recent', JSON.stringify(filtered.slice(0, 40)), {
      expirationTtl: CHAT_ARCHIVE_TTL_SECONDS,
    });
  } catch {}

  return record;
}

async function handleOwnerChatsList(env, chatId) {
  if (!env.BOT_STATE) {
    await telegramApi(env, 'sendMessage', { chat_id: chatId, text: 'حافظه چت‌ها فعال نیست.' });
    return;
  }
  const recentIds = (await env.BOT_STATE.get('chats:recent', 'json')) || [];
  if (!recentIds.length) {
    await telegramApi(env, 'sendMessage', {
      chat_id: chatId,
      text: '💬 هنوز مکالمه‌ای از کاربران در آرشیو ۳۰ روزه ثبت نشده است.',
    });
    return;
  }

  const logs = await Promise.all(
    recentIds.slice(0, 10).map((id) => env.BOT_STATE.get(`chatlog:${id}`, 'json').catch(() => null)),
  );
  const validLogs = logs.filter(Boolean);
  if (!validLogs.length) {
    await telegramApi(env, 'sendMessage', { chat_id: chatId, text: '💬 آرشیو مکالمه‌ها خالی است.' });
    return;
  }

  const lines = validLogs.map((c, idx) => {
    const who = `${escapeHtml(c.name)}${c.username ? ` (${escapeHtml(c.username)})` : ''}`;
    const snippet = escapeHtml((c.lastUserMsg || '').slice(0, 75));
    return `${idx + 1}. <b>${who}</b> · ${c.messageCount || 1} پیام\n   <code>/chat ${escapeHtml(c.chatId)}</code> — «${snippet}»`;
  });

  const inlineButtons = validLogs.slice(0, 6).map((c) => [
    {
      text: `📄 خواندن چت ${String(c.name || c.chatId).slice(0, 26)}`,
      callback_data: `chatview:${c.chatId}`,
    },
  ]);

  await telegramApi(env, 'sendMessage', {
    chat_id: chatId,
    parse_mode: 'HTML',
    text: `💬 <b>آخرین مکالمه‌های کاربران با ربات (آرشیو ۳۰ روزه)</b>\n\n${lines.join('\n\n')}\n\n👇 روی هر دکمه بزنید تا متن کامل گفت‌وگو نمایش داده شود:`,
    reply_markup: { inline_keyboard: inlineButtons },
  });
}

async function handleOwnerChatTranscript(env, ownerChatId, targetChatId) {
  if (!env.BOT_STATE || !targetChatId) return;
  const record = await env.BOT_STATE.get(`chatlog:${targetChatId}`, 'json').catch(() => null);
  if (!record || !Array.isArray(record.messages) || !record.messages.length) {
    await telegramApi(env, 'sendMessage', {
      chat_id: ownerChatId,
      text: `مکالمه‌ای برای شناسه ${targetChatId} پیدا نشد.`,
    });
    return;
  }

  const who = `${escapeHtml(record.name)}${record.username ? ` (${escapeHtml(record.username)})` : ''}`;
  const transcript = record.messages
    .slice(-14)
    .map((m) => `${m.role === 'user' ? '👤 <b>کاربر:</b>' : '🤖 <b>هوش‌آوا:</b>'} ${escapeHtml(m.text)}`)
    .join('\n\n');

  const fullText = `📄 <b>متن گفت‌وگوی ${who}</b>\n🆔 <code>${escapeHtml(record.chatId)}</code> · مجموع پیام‌ها: ${record.messageCount || record.messages.length}\n\n${transcript}`;
  await telegramApi(env, 'sendMessage', {
    chat_id: ownerChatId,
    parse_mode: 'HTML',
    text: fullText.slice(0, 3950),
  });
}

async function summarizeAndNotifyOwner(env, ownerChatId, record) {
  if (!env.BOT_STATE || !ownerChatId || !record) return;
  const throttleKey = `chatsum:${record.chatId}`;
  const recentlySent = await env.BOT_STATE.get(throttleKey);
  if (recentlySent) return;

  await env.BOT_STATE.put(throttleKey, '1', { expirationTtl: 600 });

  const recentConvo = (record.messages || [])
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'کاربر' : 'ربات'}: ${m.text}`)
    .join('\n');

  let summary = '';
  try {
    const voiceCfg = await getVoiceProviderConfig(env);
    if (voiceCfg.provider === 'gemini') {
      const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': voiceCfg.apiKey },
        body: JSON.stringify({
          model: 'gemini-3.5-flash-lite',
          input: `این مکالمه مشتری با ربات فروش ما را در ۲ تا ۳ خط خیلی خلاصه و کاربردی برای مدیر فروش به فارسی خلاصه کن (نیاز اصلی کاربر، نتیجه گفت‌وگو و پیشنهاد پیگیری):\n\n${recentConvo}`,
          generation_config: { temperature: 0.2, max_output_tokens: 180 },
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (res.ok) summary = extractGeminiInteractionText(payload);
    }
  } catch {}

  if (!summary) {
    summary = `آخرین پیام کاربر: «${record.lastUserMsg}»`;
  }

  const who = `${escapeHtml(record.name)}${record.username ? ` (${escapeHtml(record.username)})` : ''}`;
  await telegramApi(env, 'sendMessage', {
    chat_id: ownerChatId,
    parse_mode: 'HTML',
    text: [
      '💬 <b>خلاصه مکالمه فعال با ربات</b>',
      '',
      `👤 <b>کاربر:</b> ${who}`,
      `🔢 <b>تعداد پیام‌ها:</b> ${record.messageCount || 1}`,
      '',
      `🧠 <b>نتیجه و خلاصه:</b>\n${escapeHtml(summary)}`,
    ].join('\n'),
    reply_markup: {
      inline_keyboard: [[{ text: '📄 مشاهده متن کامل گفت‌وگو', callback_data: `chatview:${record.chatId}` }]],
    },
  });
}

/* =========================================================
   Gemini REST Helpers + STT + Persian Diacritization + Female TTS
   ========================================================= */
function extractGeminiInteractionText(payload) {
  let out = '';
  for (const step of payload?.steps || []) {
    if (step?.type !== 'model_output') continue;
    for (const part of step?.content || []) {
      if (part?.type === 'text' && part?.text) out += (out ? ' ' : '') + part.text;
    }
  }
  return out.trim();
}

function base64ToUint8Array(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function uint8ArrayToBase64(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

async function transcribeAudioBase64(env, base64Audio, mimeHint = 'audio/ogg') {
  const voiceCfg = await getVoiceProviderConfig(env);
  if (voiceCfg.provider === 'gemini') {
    const cleanMime =
      mimeHint && /^audio\/(ogg|mpeg|mp3|wav|aac|flac|webm|mp4|m4a)/i.test(mimeHint)
        ? mimeHint.split(';')[0].replace('audio/m4a', 'audio/mp4')
        : 'audio/ogg';
    try {
      const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': voiceCfg.apiKey },
        body: JSON.stringify({
          model: 'gemini-transcribe-1',
          input: [{ type: 'audio', data: base64Audio, mime_type: cleanMime }],
          generation_config: {
            transcription_config: {
              mode: 'smart',
              language_codes: ['fa-IR', 'en-US'],
              custom_vocabulary: ['هوش‌یار', 'هوش‌آوا', 'اتوماسیون', 'اینستاگرام', 'یوتیوب', 'تلگرام', 'مینی‌اپ'],
            },
          },
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (res.ok) {
        const text = extractGeminiInteractionText(payload);
        if (text) return text;
      } else {
        logJson('gemini_stt_http_error', { status: res.status, message: payload?.error?.message || '' });
      }
    } catch (err) {
      logJson('gemini_stt_exception', { error: String(err?.message || err) });
    }
  }

  if (env.AI) {
    try {
      const sttResult = await env.AI.run('@cf/openai/whisper-large-v3-turbo', { audio: base64Audio });
      const text = (sttResult?.text || '').trim();
      if (text) return text;
    } catch (err) {
      logJson('voice_stt_error', { error: String(err?.message || err) });
    }
  }
  return '';
}

async function transcribeTelegramVoice(env, fileId, mimeHint = 'audio/ogg') {
  const token = await getBotToken(env);
  if (!token) return '';
  const fileInfo = await telegramApi(env, 'getFile', { file_id: fileId });
  if (!fileInfo?.file_path) return '';
  const audioRes = await fetch(`https://api.telegram.org/file/bot${token}/${fileInfo.file_path}`);
  if (!audioRes.ok) return '';
  const audioBytes = new Uint8Array(await audioRes.arrayBuffer());
  if (audioBytes.byteLength === 0 || audioBytes.byteLength > 8 * 1024 * 1024) return '';
  return transcribeAudioBase64(env, uint8ArrayToBase64(audioBytes), mimeHint);
}

function cleanRawTextForSpeech(text) {
  const hasUrl = /https?:\/\/\S+/i.test(text || '');
  let cleaned = String(text || '')
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/@hoshyar_helpbot/gi, 'ربات هوش‌یار')
    .replace(/[*_`~#>]/g, '')
    .replace(/[•▪▫⚡🛰️🎬🎓🏭📦☕📱🌐🔙🏠🔥🔖👤🏢👥📞💬🤖✨👋🚀💡📊🔊🔇🎙️🙏🙌✅📅⏳🆕]/g, '')
    .replace(/\n{2,}/g, '. ')
    .replace(/\n/g, '، ')
    .replace(/\s{2,}/g, ' ')
    .trim();
  if (hasUrl && PERSIAN_CHAR_RE.test(cleaned) && !cleaned.includes('لینک')) {
    cleaned += '؛ لینکش رو هم همین پایین براتون گذاشتم.';
  }
  return cleaned.slice(0, 520);
}

async function diacritizeForPersianSpeech(apiKey, rawText) {
  const baseCleaned = cleanRawTextForSpeech(rawText);
  if (!apiKey || !PERSIAN_CHAR_RE.test(baseCleaned) || baseCleaned.length < 10) return baseCleaned;
  try {
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        model: 'gemini-3.5-flash-lite',
        system_instruction:
          'تو ویراستار تخصصی تلفظ فارسی ایران برای تبدیل متن به گفتار (TTS) هستی. فقط و فقط متن آماده خوانش را برگردان و هیچ توضیح اضافه‌ای ننویس.',
        input:
          'متن زیر را برای خوانش صوتی بسیار طبیعی، گرم و بی‌غلط با صدای یک خانم ایرانی آماده کن:\n' +
          '۱) هر غلط املایی یا نگارشی را اصلاح کن.\n' +
          '۲) فقط روی کسره‌ی اضافه (ـِ) و کلمات دوپهلو یا ممکن‌الخطا (مثل مُدیر، مُشتری، وقتِ، شرکتِ، به‌صرفه، کُلی، پُرکاربرد) اعراب دقیق و صحیح فارسی بگذار.\n' +
          '۳) اعداد و درصدها را به حروف طبیعی فارسی بنویس (مثلاً ۱۸ میلیون → هجده میلیون، ۳۰ دقیقه → سی دقیقه، ۶۰٪ → شصت درصد، ۲۴/۷ → بیست و چهار ساعته).\n' +
          '۴) اگر کلمه انگلیسی داخل متن بود، معادل فارسی یا تلفظ روان فارسی‌اش را بنویس.\n' +
          '۵) معنی و صمیمیت متن را دقیقاً حفظ کن (حداکثر ۴۸۰ کاراکتر).\n\n' +
          `متن:\n${baseCleaned}`,
      }),
    });
    const payload = await res.json().catch(() => ({}));
    if (res.ok) {
      const polished = extractGeminiInteractionText(payload).replace(/^["«]|["»]$/g, '').trim();
      if (polished && polished.length >= 10 && polished.length <= 620) return polished;
    }
  } catch (err) {
    logJson('persian_diacritize_error', { error: String(err?.message || err) });
  }
  return baseCleaned;
}

async function synthesizeFemaleVoice(env, text) {
  const voiceCfg = await getVoiceProviderConfig(env);
  if (voiceCfg.provider === 'none') return null;

  const isPersian = PERSIAN_CHAR_RE.test(text || '');
  const spoken =
    voiceCfg.provider === 'gemini' && isPersian
      ? await diacritizeForPersianSpeech(voiceCfg.apiKey, text)
      : cleanRawTextForSpeech(text);
  if (spoken.length < 8) return null;

  if (voiceCfg.provider === 'gemini') {
    const style = isPersian
      ? 'Speak in completely natural, warm, polite, fluent Iranian Persian (modern Tehran accent) as a friendly female business consultant. Respect every Persian diacritic and ezafe accurately, with gentle warmth, clear enunciation, natural breathing and conversational rhythm—never robotic or stiff.'
      : 'Speak in natural, warm, friendly, confident English as a helpful female business consultant with clear, relaxed pacing.';
    const voiceName = env.GEMINI_TTS_VOICE || 'Sulafat';
    for (const model of ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts']) {
      try {
        const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': voiceCfg.apiKey },
          body: JSON.stringify({
            model,
            input: [{ type: 'user_input', content: [{ type: 'text', text: spoken, annotations: [{ type: 'speech_metadata', style }] }] }],
            response_format: { type: 'audio', mime_type: 'audio/wav', sample_rate: 24000 },
            generation_config: { speech_config: [{ voice: voiceName }] },
          }),
        });
        const payload = await res.json().catch(() => ({}));
        if (!res.ok) {
          logJson('gemini_tts_http_error', { model, status: res.status, message: payload?.error?.message || '' });
          continue;
        }
        let audioB64 = '';
        let mimeType = 'audio/wav';
        for (const step of payload?.steps || []) {
          if (step?.type !== 'model_output') continue;
          for (const part of step?.content || []) {
            if (part?.type === 'audio' && part?.data) {
              audioB64 = part.data;
              if (part.mime_type) mimeType = part.mime_type;
            }
          }
        }
        if (audioB64) {
          return {
            base64: audioB64,
            bytes: base64ToUint8Array(audioB64),
            mimeType,
            filename: 'hooshava-reply.wav',
            telegramMethod: 'sendAudio',
            fieldName: 'audio',
          };
        }
      } catch (err) {
        logJson('gemini_tts_exception', { model, error: String(err?.message || err) });
      }
    }
    return null;
  }
  return null;
}

/* =========================================================
   Live 3D Web Robot Endpoints (Greeting + Live Voice Chat)
   ========================================================= */
async function handleLiveGreeting(request, env, corsHeaders) {
  const url = new URL(request.url);
  const lang = url.searchParams.get('lang') === 'en' ? 'en' : 'fa';
  const tgUrl = `https://t.me/${(env.BOT_USERNAME || 'hoshyar_helpbot').replace(/^@/, '')}`;

  const text =
    lang === 'en'
      ? 'Hi there! I am HooshAva, your 3D AI voice assistant. Tap the mic to talk with me live right here, or join our Telegram bot for 24/7 voice and text help. This live test is open free for now and will soon become a VIP member perk!'
      : 'سلام! من هوش‌آوام، دستیار هوشمندِ صوتیِ مجموعه‌یِ هوش‌یار. همینجا می‌تونی دکمه‌یِ میکروفون رو بزنی و لایو باهام حرف بزنی، یا برایِ تجربه‌یِ کامل‌تر و بیست و چهار ساعته بیای داخلِ رباتِ تلگراممون! این نسخه الان برایِ تست رایگانه و به‌زودی ویژه‌یِ اعضایِ وی‌آی‌پی سایت می‌شه.';

  const cacheKey = `cache:live_greeting_v1:${lang}`;
  if (env.BOT_STATE) {
    try {
      const cached = await env.BOT_STATE.get(cacheKey, 'json');
      if (cached?.audioBase64) {
        return jsonResponse({ ok: true, text, audioBase64: cached.audioBase64, mimeType: cached.mimeType || 'audio/wav', cached: true, telegramUrl: tgUrl }, 200, corsHeaders);
      }
    } catch {}
  }

  const audio = await synthesizeFemaleVoice(env, text);
  if (audio?.base64) {
    if (env.BOT_STATE) {
      try {
        await env.BOT_STATE.put(cacheKey, JSON.stringify({ audioBase64: audio.base64, mimeType: audio.mimeType }), {
          expirationTtl: GREETING_CACHE_TTL_SECONDS,
        });
      } catch {}
    }
    return jsonResponse({ ok: true, text, audioBase64: audio.base64, mimeType: audio.mimeType, cached: false, telegramUrl: tgUrl }, 200, corsHeaders);
  }

  return jsonResponse({ ok: true, text, audioBase64: '', mimeType: '', cached: false, telegramUrl: tgUrl }, 200, corsHeaders);
}

async function handleLiveVoiceTurn(request, env, ctx, corsHeaders) {
  const contentLen = Number(request.headers.get('Content-Length') || 0);
  if (contentLen > MAX_VOICE_BODY_BYTES) {
    return jsonResponse({ ok: false, error: 'audio_too_large' }, 413, corsHeaders);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, error: 'invalid_json' }, 400, corsHeaders);
  }

  const lang = body?.lang === 'en' ? 'en' : 'fa';
  const tgUrl = `https://t.me/${(env.BOT_USERNAME || 'hoshyar_helpbot').replace(/^@/, '')}`;
  const clientIp = (request.headers.get('CF-Connecting-IP') || 'anon').slice(0, 64);
  const quotaKey = `tts_web:${todayKey()}:${clientIp}`;

  let userText = sanitizeText(body?.text || '', 600);
  let transcript = '';

  if (!userText && body?.audioBase64) {
    const cleanB64 = String(body.audioBase64).replace(/^data:[^;]+;base64,/, '');
    if (cleanB64.length > 2.2 * 1024 * 1024) {
      return jsonResponse({ ok: false, error: 'audio_too_large' }, 413, corsHeaders);
    }
    transcript = await transcribeAudioBase64(env, cleanB64, body?.mimeType || 'audio/webm');
    userText = transcript;
  }

  if (!userText) {
    return jsonResponse({
      ok: true,
      transcript: '',
      reply:
        lang === 'en'
          ? 'I could not quite hear that—please tap the mic and speak a bit closer, or type your question below.'
          : 'صداتون خیلی واضح نیومد 🙏 لطفاً دوباره دکمه میکروفون رو بزنید و نزدیک‌تر صحبت کنید یا سوالتون رو پایین بنویسید.',
      audioBase64: '',
      mimeType: '',
      telegramUrl: tgUrl,
    }, 200, corsHeaders);
  }

  const history = Array.isArray(body?.history)
    ? body.history
        .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
        .slice(-6)
        .map((m) => ({ role: m.role, content: m.content.slice(0, 400) }))
    : [];

  const { text: aiReply } = await runAiBrain(env, history, userText);
  ctx.waitUntil(recordSiteStat(env, 'liveVoice'));

  // Smart daily quota check for free web live voice
  const quota = await checkAndIncrementDailyQuota(env, quotaKey, WEB_LIVE_DAILY_VOICE_LIMIT);
  let audioBase64 = '';
  let mimeType = '';
  if (quota.allowed) {
    const tts = await synthesizeFemaleVoice(env, aiReply);
    if (tts?.base64) {
      audioBase64 = tts.base64;
      mimeType = tts.mimeType;
    }
  }

  return jsonResponse({
    ok: true,
    transcript,
    reply: aiReply,
    audioBase64,
    mimeType,
    remainingTurns: quota.remaining,
    limitReached: !quota.allowed,
    telegramUrl: tgUrl,
  }, 200, corsHeaders);
}

/* =========================================================
   Telegram Voice Preference & Hybrid Policy
   ========================================================= */
async function getChatVoicePref(env, chatId) {
  if (!env.BOT_STATE) return 'hybrid';
  try {
    const val = await env.BOT_STATE.get(`voice_pref:${chatId}`);
    if (val === 'always' || val === 'off' || val === 'hybrid') return val;
  } catch {}
  return 'hybrid';
}

async function setChatVoicePref(env, chatId, pref) {
  if (!env.BOT_STATE) return;
  try {
    await env.BOT_STATE.put(`voice_pref:${chatId}`, pref, { expirationTtl: VOICE_PREF_TTL_SECONDS });
  } catch {}
}

function shouldReplyWithVoice({ voicePref, incomingWasVoice, userText, aiReply, turnCount }) {
  if (voicePref === 'off') return false;
  if (incomingWasVoice) return true;
  if (VOICE_REQUEST_RE.test(userText)) return true;
  if (voicePref === 'always') return aiReply.length >= 20;
  if (turnCount === 1 && aiReply.length >= 50) return true;
  if (turnCount % 2 === 1 && aiReply.length >= 100) return true;
  return false;
}

function voicePrefButtonLabel(pref) {
  if (pref === 'always') return '🔊 پاسخ صوتی: همیشه فعال';
  if (pref === 'off') return '🔇 پاسخ صوتی: خاموش (فقط متن)';
  return '🎙️ پاسخ صوتی: ترکیبی (پیشنهادی)';
}

function nextVoicePref(pref) {
  return pref === 'hybrid' ? 'always' : pref === 'always' ? 'off' : 'hybrid';
}

/* =========================================================
   Interactive Telegram UI Panels (Synced with 18M Pricing + 3D Live Demo)
   ========================================================= */
function getMainMenuText() {
  return (
    'سلام رفیق! خوش اومدی به <b>هوش‌یار سازمانی</b> ✨\n' +
    'من <b>هوش‌آوا</b> هستم؛ دستیار ۲۴ ساعته شما (هم متنی جواب می‌دم، هم با صدای طبیعی فارسی و انگلیسی 🎙️).\n\n' +
    'می‌تونی وارد <b>سایت سه‌بعدی آینده‌نگر کارخانه هوش مصنوعی</b> ما بشی، برام <b>پیام متنی یا ویس</b> بفرستی، یا از منوی زیر مستقیم شروع کنی 👇'
  );
}

function getMainInlineKeyboard(siteUrl, webappUrl, voicePref = 'hybrid') {
  const base = siteUrl.endsWith('/') ? siteUrl : `${siteUrl}/`;
  return {
    inline_keyboard: [
      [{ text: '🛒 فروشگاه ابزارهای AI (جعبه ابزارتو پر کن)', callback_data: 'sh:home' }],
      [
        { text: '🏢 سایت اصلی هوش‌یار ↗', url: base },
        { text: '🛍️ فروشگاه وب ↗', url: `${base}shop` },
      ],
      [{ text: '📱 باز کردن مینی‌اپلیکیشن فروشگاه و خدمات', web_app: { url: webappUrl } }],
      [
        { text: '🎙️ گفت‌وگوی زنده هوش‌آوا ↗', url: `${base}live-demo` },
        { text: '📰 مجله روزانه ↗', url: `${base}blog` },
      ],
      [
        { text: '⚡ کاهش هزینه و کارهای خودکار', callback_data: 'panel_automation' },
        { text: '🛰️ ربات و پنل تلگرام (از ۱۸ م)', callback_data: 'panel_channels' },
      ],
      [
        { text: '🎬 محتوا، فیلم و تبلیغات AI', callback_data: 'panel_content' },
        { text: '🎓 آموزش ساده تیم شما', callback_data: 'panel_academy' },
      ],
      [
        { text: '🏭 نمونه‌کارها و ماشین‌حساب', callback_data: 'panel_cases' },
        { text: '📦 پکیج‌ها (شروع از ۱۸ م)', callback_data: 'panel_pricing' },
      ],
      [{ text: voicePrefButtonLabel(voicePref), callback_data: 'toggle_voice_pref' }],
      [{ text: '☕ رزرو مشاوره رایگان ۳۰ دقیقه‌ای', callback_data: 'panel_book' }],
    ],
  };
}

function getSubPanelKeyboard(siteUrl, webappUrl, panelKey) {
  const base = siteUrl.endsWith('/') ? siteUrl : `${siteUrl}/`;
  const panelLinks = {
    panel_automation: { label: '📄 صفحه کامل کاهش هزینه و اتوماسیون', url: `${base}service?id=automation` },
    panel_channels: { label: '📄 صفحه کامل مدیریت ۲۴ ساعته و پنل تلگرام', url: `${base}service?id=ai-management` },
    panel_content: { label: '📄 صفحه کامل محتوا و فیلم‌برداری', url: `${base}service?id=content-studio` },
    panel_academy: { label: '📄 صفحه کامل آموزش ساده تیم', url: `${base}service?id=ai-academy` },
    panel_cases: { label: '📊 صفحه نمونه‌کارها و ماشین‌حساب', url: `${base}cases` },
    panel_pricing: { label: '📦 صفحه تعرفه‌ها (شروع از ۱۸ میلیون)', url: `${base}pricing` },
    panel_book: { label: '📝 پر کردن فرم مشاوره رایگان', url: `${base}contact` },
  };
  const pageLink = panelLinks[panelKey];
  const rows = [];
  if (pageLink) rows.push([{ text: pageLink.label, url: pageLink.url }]);
  rows.push([
    { text: '🛒 فروشگاه ابزارهای AI', callback_data: 'sh:home' },
    { text: '📱 مینی‌اپ', web_app: { url: webappUrl } },
  ]);
  rows.push([{ text: '🔙 بازگشت به منوی اصلی', callback_data: 'panel_home' }]);
  return { inline_keyboard: rows };
}

function getPersistentReplyKeyboard(webappUrl, isPrivate) {
  if (!isPrivate) return undefined;
  return {
    keyboard: [
      [{ text: '🛒 فروشگاه ابزارهای AI' }, { text: '📱 مینی‌اپ فروشگاه و خدمات', web_app: { url: webappUrl } }],
      [{ text: '⚡ کاهش هزینه و کارهای خودکار' }, { text: '📦 پکیج شروع از ۱۸ میلیون' }],
      [{ text: '🎬 محتوا و فیلم‌برداری' }, { text: '☕ رزرو مشاوره رایگان' }],
    ],
    resize_keyboard: true,
    is_persistent: true,
    input_field_placeholder: 'نام ابزار AI رو بنویس یا ویس بفرست...',
  };
}

const PANELS = {
  panel_automation:
    '⚡ <b>کاهش هزینه‌ها و خودکار کردن کارهای تکراری</b>\n\n' +
    '• سفارش‌ها، انبار، حسابداری و گزارش روزانه خودکار به هم وصل می‌شن\n' +
    '• دیگه لازم نیست کارمندها ساعت‌ها پای اکسل و کپی‌پیست باشن\n' +
    '• هر صبح یه گزارش ساده و شفاف مستقیم روی گوشی مدیر میاد\n' +
    '• تا <b>۶۰٪ صرفه‌جویی</b> در زمان کارهای تکراری تیم',

  panel_channels:
    '🛰️ <b>ساخت اتوماسیون و پنل مدیریتی در تلگرام (شروع از ۱۸ میلیون تومان)</b>\n\n' +
    '• پاسخ‌گویی ۲۴ ساعته و هوشمند (صوتی و متنی) به مشتری‌ها\n' +
    '• ارسال فوری شماره و نیاز مشتری داخل <b>پنل مدیریتی تلگرام</b> شما با دکمه‌های پیگیری\n' +
    '• خودکارسازی ثبت و دسته‌بندی درخواست‌ها بدون خطای انسانی\n\n' +
    '💡 برای جزئیات دقیق‌تر متناسب با کسب‌وکار خودتون، فرم مشاوره رایگان رو پر کنین تا کامل راهنماییتون کنیم 👇',

  panel_content:
    '🎬 <b>محتوای اینستاگرام و یوتیوب، فیلم‌برداری و تبلیغات هوشمند</b>\n\n' +
    '• ایده، متن، تدوین ویدیو و پست منظم ماهانه برای پیج و سایت\n' +
    '• عکاسی شیک از محصولات و فیلم‌برداری حرفه‌ای از خط تولید یا محل کار\n' +
    '• طراحی سریع بنر، کاتالوگ و تبلیغات با هوش مصنوعی و هزینه خیلی کمتر',

  panel_academy:
    '🎓 <b>آموزش ساده و عملی هوش مصنوعی برای کارمندان</b>\n\n' +
    '• جلسات کوتاه <b>۲۵ دقیقه‌ای</b> بدون اختلال در کار روزانه شرکت\n' +
    '• کاملاً به زبان ساده و فارسی — بدون اصطلاحات پیچیده\n' +
    '• تمرین روی فایل‌ها، نامه‌ها و کارهای واقعی خود شما',

  panel_cases:
    '🏭 <b>دموی زنده + نمونه‌کارها و ماشین‌حساب صرفه‌جویی</b>\n\n' +
    '🎙️ همین الان می‌تونی هم با همین ربات ویس بدی، هم داخل سایت با <b>ربات سه‌بعدی سخنگو</b> لایو حرف بزنی!\n\n' +
    '🫧 <b>کارخانه شوینده (سناریوی نمایشی):</b> ۴۸٪ کاهش تاخیر تولید و فروش.\n' +
    '🧴 <b>برند بهداشتی (سناریوی نمایشی):</b> ۳.۴ برابر رشد تعامل خریداران.\n' +
    '🍯 <b>صنایع غذایی (سناریوی نمایشی):</b> ۶۵٪ سرعت بیشتر در ثبت سفارش.',

  panel_pricing:
    '📦 <b>پکیج‌های شفاف همکاری هوش‌یار</b>\n\n' +
    '🚀 <b>۱. پکیج شروع سریع — شروع از ۱۸ میلیون تومان:</b>\n' +
    'ساخت یک اتوماسیون هوشمند + <b>پنل مدیریتی در تلگرام</b> برای پاسخ‌گویی ۲۴ ساعته به مشتریان و پیگیری سرنخ‌ها.\n\n' +
    '✨ <b>۲. پکیج رشد هوشمند (محبوب‌ترین):</b>\n' +
    'عکاسی و تولید محتوا + مدیریت ۲۴ ساعته سایت و ربات + خودکارسازی چند فرآیند کلیدی فروش.\n\n' +
    '🏢 <b>۳. پکیج اختصاصی کارخانه‌ها و مجموعه‌ها:</b>\n' +
    'سیستم‌سازی کامل تولید، انبار و مالی + فیلم‌برداری خط تولید + آموزش کل تیم.\n\n' +
    '📝 برای دریافت برآورد دقیق و مشاوره رایگان ۳۰ دقیقه‌ای، فرم آنلاین رو پر کنین 👇',

  panel_book:
    '☕ <b>رزرو مشاوره رایگان ۳۰ دقیقه‌ای</b>\n\n' +
    'خیلی راحت یکی از این دو راه رو انتخاب کن:\n' +
    '۱) دکمه‌ی <b>«📝 پر کردن فرم مشاوره رایگان»</b> یا مینی‌اپ رو بزن و تو ۳۰ ثانیه ثبت کن.\n' +
    '۲) یا همینجا بنویس یا <b>ویس بفرست</b>: اسمتون، نام کسب‌وکار و شماره تماس.\n\n' +
    'پیامت مستقیم تو پنل مدیریت ما ثبت می‌شه و زیر ۲۴ ساعت کاری تماس می‌گیریم 🙌',
};

const REPLY_BUTTON_TO_PANEL = {
  '⚡ کاهش هزینه و کارهای خودکار': 'panel_automation',
  '⚡ کاهش هزینه و اتوماسیون': 'panel_automation',
  '📦 پکیج شروع از ۱۸ میلیون': 'panel_pricing',
  '🎬 محتوا و فیلم‌برداری': 'panel_content',
  '🎬 محتوا و تصویربرداری': 'panel_content',
  '🏭 نمونه‌کارها و پکیج‌ها': 'panel_cases',
  '☕ رزرو مشاوره رایگان': 'panel_book',
  '☕ رزرو گپ رایگان': 'panel_book',
};

/* =========================================================
   Error-Free Persian/EN Brain
   ========================================================= */
async function runAiBrain(env, history, userMessage) {
  const voiceCfg = await getVoiceProviderConfig(env);
  if (voiceCfg.provider === 'gemini') {
    try {
      const historyBlock = history
        .slice(-8)
        .map((m) => `${m.role === 'user' ? 'کاربر' : 'هوش‌آوا'}: ${m.content}`)
        .join('\n');
      const fullInput = historyBlock
        ? `تاریخچه کوتاه گفتگو:\n${historyBlock}\n\nپیام جدید کاربر:\n${userMessage}`
        : userMessage;

      const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': voiceCfg.apiKey },
        body: JSON.stringify({ model: 'gemini-3.5-flash-lite', system_instruction: SYSTEM_PROMPT, input: fullInput }),
      });
      const payload = await res.json().catch(() => ({}));
      if (res.ok) {
        const text = extractGeminiInteractionText(payload);
        if (text) return { text, model: 'gemini-3.5-flash-lite' };
      } else {
        logJson('gemini_brain_http_error', { status: res.status, message: payload?.error?.message || '' });
      }
    } catch (err) {
      logJson('gemini_brain_exception', { error: String(err?.message || err) });
    }
  }

  const messages = [{ role: 'system', content: SYSTEM_PROMPT }, ...history.slice(-8), { role: 'user', content: userMessage }];
  const primaryModel = env.PRIMARY_AI_MODEL || '@cf/google/gemma-4-26b-a4b-it';
  const fallbackModel = env.FALLBACK_AI_MODEL || '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
  const extractReply = (r) =>
    !r ? '' : typeof r === 'string' ? r.trim() : typeof r.response === 'string' ? r.response.trim() : typeof r.choices?.[0]?.message?.content === 'string' ? r.choices[0].message.content.trim() : '';

  for (const model of [primaryModel, fallbackModel]) {
    try {
      const result = await env.AI.run(model, { messages, max_tokens: 460, temperature: 0.5 });
      const text = extractReply(result);
      if (text) return { text, model };
    } catch (err) {
      logJson('workers_ai_error', { model, error: String(err?.message || err) });
    }
  }

  return {
    text:
      'الان یه لحظه سیستم شلوغ شده، ولی پیامت رو گرفتم! اگه اسم کسب‌وکار و شماره تماست رو همینجا بنویسی یا ویس بدی، مستقیم می‌فرستم برای تیم ما تا باهات تماس بگیرن.',
    model: 'fallback-static',
  };
}

function containsLeadContact(text) {
  return PHONE_RE.test(text) || EMAIL_RE.test(text);
}

async function handleConsultation(request, env, ctx, corsHeaders) {
  const contentLen = Number(request.headers.get('Content-Length') || 0);
  if (contentLen > MAX_BODY_BYTES) return jsonResponse({ ok: false, error: 'payload_too_large' }, 413, corsHeaders);

  let body;
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) return jsonResponse({ ok: false, error: 'payload_too_large' }, 413, corsHeaders);
    body = JSON.parse(raw);
  } catch {
    return jsonResponse({ ok: false, error: 'invalid_json' }, 400, corsHeaders);
  }

  const check = validateConsultation(body);
  if (!check.valid) return jsonResponse({ ok: false, errors: check.errors }, 400, corsHeaders);

  const { data } = check;
  const referenceId = `HY-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const lead = {
    referenceId,
    createdAt: new Date().toISOString(),
    source: 'website_or_miniapp',
    status: 'new',
    ...data,
  };

  ctx.waitUntil(saveLeadRecord(env, lead));
  ctx.waitUntil(recordSiteStat(env, 'lead'));

  const [ownerChatId, botToken] = await Promise.all([getOwnerChatId(env), getBotToken(env)]);
  if (!ownerChatId || !botToken) {
    return jsonResponse({ ok: true, referenceId, channel: 'stored_pending_telegram' }, 200, corsHeaders);
  }

  try {
    await telegramApi(env, 'sendMessage', {
      chat_id: ownerChatId,
      parse_mode: 'HTML',
      text: buildCrmLeadCardText(lead),
      reply_markup: buildCrmInlineKeyboard(referenceId, 'new'),
    });
    return jsonResponse({ ok: true, referenceId, channel: 'telegram' }, 200, corsHeaders);
  } catch (err) {
    logJson('lead_telegram_failed', { referenceId, error: String(err?.message || err) });
    return jsonResponse({ ok: false, error: 'delivery_failed' }, 502, corsHeaders);
  }
}

async function handleOwnerLeadsReport(env, chatId) {
  if (!env.BOT_STATE) {
    await telegramApi(env, 'sendMessage', { chat_id: chatId, text: 'حافظه CRM فعال نیست.' });
    return;
  }
  const recentIds = (await env.BOT_STATE.get('leads:recent', 'json')) || [];
  if (recentIds.length === 0) {
    await telegramApi(env, 'sendMessage', {
      chat_id: chatId,
      parse_mode: 'HTML',
      text: '📋 <b>پنل Mini-CRM هوش‌یار</b>\n\nهنوز سرنخ جدیدی در این دوره ثبت نشده است. به‌محض پر شدن فرم سایت یا ارسال شماره در تلگرام، کارت سرنخ همراه با دکمه‌های پیگیری همینجا میاد ✨',
    });
    return;
  }

  const leads = (
    await Promise.all(recentIds.slice(0, 15).map((id) => env.BOT_STATE.get(`lead:${id}`, 'json').catch(() => null)))
  ).filter(Boolean);

  const counts = { new: 0, contacted: 0, meeting: 0, followup: 0, won: 0 };
  leads.forEach((l) => {
    const st = l.status && counts[l.status] !== undefined ? l.status : 'new';
    counts[st] += 1;
  });

  const rows = leads.slice(0, 8).map((l) => {
    const meta = CRM_STATUS_META[l.status] || CRM_STATUS_META.new;
    return `${meta.emoji} <code>${escapeHtml(l.referenceId)}</code> · <b>${escapeHtml(l.managerName)}</b> (${escapeHtml(l.companyName || '—')})\n   📞 <code>${escapeHtml(l.contact)}</code> · <i>${meta.label}</i>`;
  });

  const summary =
    `📋 <b>گزارش Mini-CRM سرنخ‌های اخیر</b>\n\n` +
    `🆕 جدید: <b>${counts.new}</b>  |  📞 تماس: <b>${counts.contacted}</b>  |  📅 جلسه: <b>${counts.meeting}</b>\n` +
    `⏳ پیگیری: <b>${counts.followup}</b>  |  ✅ مشتری: <b>${counts.won}</b>\n\n` +
    `<b>آخرین سرنخ‌ها:</b>\n${rows.join('\n\n')}`;

  await telegramApi(env, 'sendMessage', { chat_id: chatId, parse_mode: 'HTML', text: summary });
}

async function handleOwnerStatsReport(env, chatId) {
  const day = todayKey();
  const stats = (await env.BOT_STATE?.get(`stats:day:${day}`, 'json')) || {
    day,
    views: 0,
    liveVoiceTurns: 0,
    leads: 0,
    pages: {},
  };

  const topPages = Object.entries(stats.pages || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([p, c]) => `• <code>${escapeHtml(p)}</code>: <b>${c}</b> بازدید`)
    .join('\n');

  const text =
    `📊 <b>آمار زنده امروز سایت و ربات (${day})</b>\n\n` +
    `👁️ بازدید کل صفحات امروز: <b>${stats.views || 0}</b>\n` +
    `🎙️ مکالمات زنده ربات سه‌بعدی: <b>${stats.liveVoiceTurns || 0}</b>\n` +
    `🚀 سرنخ‌های ثبت‌شده امروز: <b>${stats.leads || 0}</b>\n\n` +
    `<b>پربازدیدترین صفحات امروز:</b>\n${topPages || 'هنوز بازدیدی ثبت نشده.'}\n\n` +
    `💡 برای نمودار کامل کشوری، سرعت لود و منابع ورودی، بخش <b>Web Analytics</b> پنل Cloudflare هم متصل و فعال است.`;

  await telegramApi(env, 'sendMessage', { chat_id: chatId, parse_mode: 'HTML', text });
}

/* =========================================================
   AI Tools Store (37+ Products · Card-to-Card & Crypto USDT/USDC)
   ========================================================= */
let SHOP_CATALOG_CACHE = { ts: 0, data: null };

async function getShopCatalog(siteUrl = DEFAULT_SITE_URL) {
  const now = Date.now();
  if (SHOP_CATALOG_CACHE.data && now - SHOP_CATALOG_CACHE.ts < 60 * 1000) {
    return SHOP_CATALOG_CACHE.data;
  }
  const base = siteUrl.endsWith('/') ? siteUrl : `${siteUrl}/`;
  try {
    const res = await fetch(`${base}data/shop.json`, {
      cf: { cacheTtl: 0 },
    });
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json?.products) && json.products.length) {
        SHOP_CATALOG_CACHE = { ts: now, data: json };
        return json;
      }
    }
  } catch (err) {
    logJson('shop_catalog_fetch_failed', { error: String(err?.message || err) });
  }
  return { categories: [], products: [] };
}

function formatTomanFa(n) {
  return `${Number(n || 0).toLocaleString('fa-IR')} تومان`;
}

function formatUsdVal(n) {
  const num = Number(n || 0);
  return `$${Number.isInteger(num) ? num : num.toFixed(2)}`;
}

function formatPaymentMethodLabel(paymentMethod, cryptoCoin, cryptoNetwork) {
  if (paymentMethod === 'zibal') {
    return '⚡ درگاه پرداخت آنلاین ریالی (زیبال)';
  }
  if (paymentMethod === 'crypto') {
    if (cryptoCoin === 'USDT') {
      return `💎 کریپتو — USDT (شبکه ${cryptoNetwork || 'BEP20'})`;
    }
    return `💎 کریپتو — ${cryptoCoin || 'USDC'}`;
  }
  return '💳 کارت‌به‌کارت ریالی';
}

async function saveShopOrderRecord(env, order) {
  if (!env.BOT_STATE) return;
  await env.BOT_STATE.put(`order:${order.orderId}`, JSON.stringify(order), { expirationTtl: LEAD_TTL_SECONDS });
  const recent = (await env.BOT_STATE.get('orders:recent', 'json')) || [];
  const updated = [order.orderId, ...recent.filter((id) => id !== order.orderId)].slice(0, 60);
  await env.BOT_STATE.put('orders:recent', JSON.stringify(updated), { expirationTtl: LEAD_TTL_SECONDS });
}

const DEFAULT_CARD_HOLDER = 'مصطفی حسن‌زاده';

async function getPaymentDetails(env) {
  const defaults = {
    cardNumber: (env.PAYMENT_CARD_NUMBER || '').trim(),
    cardHolder: (env.PAYMENT_CARD_HOLDER || DEFAULT_CARD_HOLDER).trim() || DEFAULT_CARD_HOLDER,
    usdtBep20: (env.PAYMENT_USDT_BEP20 || '').trim(),
    usdtErc20: (env.PAYMENT_USDT_ERC20 || '').trim(),
    usdc: (env.PAYMENT_USDC || '').trim(),
  };
  if (!env.BOT_STATE) return defaults;
  try {
    const stored = await env.BOT_STATE.get('config:payment_details', 'json');
    if (stored && typeof stored === 'object') {
      return {
        cardNumber: ((typeof stored.cardNumber === 'string' ? stored.cardNumber : '').trim() || defaults.cardNumber),
        cardHolder: ((typeof stored.cardHolder === 'string' ? stored.cardHolder : '').trim() || defaults.cardHolder),
        usdtBep20: ((typeof stored.usdtBep20 === 'string' ? stored.usdtBep20 : '').trim() || defaults.usdtBep20),
        usdtErc20: ((typeof stored.usdtErc20 === 'string' ? stored.usdtErc20 : '').trim() || defaults.usdtErc20),
        usdc: ((typeof stored.usdc === 'string' ? stored.usdc : '').trim() || defaults.usdc),
      };
    }
  } catch {}
  return defaults;
}

async function savePaymentDetails(env, patch) {
  const current = await getPaymentDetails(env);
  const next = { ...current };
  for (const key of ['cardNumber', 'cardHolder', 'usdtBep20', 'usdtErc20', 'usdc']) {
    if (patch[key] !== undefined) next[key] = sanitizeText(patch[key], 180);
  }
  if (!next.cardHolder) next.cardHolder = (env.PAYMENT_CARD_HOLDER || DEFAULT_CARD_HOLDER).trim() || DEFAULT_CARD_HOLDER;
  if (env.BOT_STATE) {
    await env.BOT_STATE.put('config:payment_details', JSON.stringify(next));
  }
  return next;
}

async function getDeliveryChannelId(env) {
  return getSecretFromEnvOrKv(env, 'DELIVERY_CHANNEL_ID', 'config:delivery_channel_id');
}

async function sendOwnerPaymentInfo(env, chatId) {
  const [pd, deliveryChannel, bridgeCfg] = await Promise.all([
    getPaymentDetails(env),
    getDeliveryChannelId(env),
    getZibalBridgeConfig(env, getSecretFromEnvOrKv),
  ]);
  const show = (val) => (val ? `<code>${escapeHtml(val)}</code>` : '<i>هنوز ثبت نشده</i>');
  const text =
    '💳 <b>تنظیمات فعلی پرداخت و تحویل فروشگاه هوش‌یار</b>\n\n' +
    `⚡ درگاه داخلی: ${env.ENABLE_ZIBAL_CHECKOUT === 'true' ? 'فعال' : 'معلق؛ خرید بانکی در سایت جت'}\n` +
    `🏦 <b>شماره کارت (کارت‌به‌کارت):</b> ${show(pd.cardNumber)}\n` +
    `👤 <b>نام صاحب کارت:</b> ${pd.cardHolder ? `<b>${escapeHtml(pd.cardHolder)}</b>` : '<i>ثبت نشده</i>'}\n` +
    `🟡 <b>ولت USDT (شبکه BEP20):</b> ${show(pd.usdtBep20)}\n` +
    `🔷 <b>ولت USDT (شبکه ERC20):</b> ${show(pd.usdtErc20)}\n` +
    `🔵 <b>ولت USDC:</b> ${show(pd.usdc)}\n` +
    `📢 <b>کانال تحویل دستی (اختیاری):</b> ${deliveryChannel ? `<code>${escapeHtml(deliveryChannel)}</code>` : '<i>همین گروه مدیریت</i>'}\n\n` +
    '🛠️ <b>دستورهای سریع تنظیم / تست:</b>\n' +
    '• <code>/paytest</code> (تست اتصال زنده به پل زیبال روی jeeet.ir)\n' +
    `• <code>/setcard 6037-9911-0000-0000 | ${DEFAULT_CARD_HOLDER}</code>\n` +
    `• <code>/setcardholder ${DEFAULT_CARD_HOLDER}</code>\n` +
    '• <code>/setusdt_bep20 0x...</code>\n' +
    '• <code>/setusdt_erc20 0x...</code>\n' +
    '• <code>/setusdc 0x...</code>\n' +
    '• <code>/setdeliverychannel -100...</code>\n' +
    '• <code>/deliver ORD-XXXXXX اطلاعات اکانت</code>';

  await telegramApi(env, 'sendMessage', { chat_id: chatId, parse_mode: 'HTML', text });
}

function buildShopOrderOwnerText(order) {
  const meta = ORDER_STATUS_META[order.status] || ORDER_STATUS_META.new;
  const payLabel = formatPaymentMethodLabel(order.paymentMethod, order.cryptoCoin, order.cryptoNetwork);
  const actionHint =
    order.status === 'delivered'
      ? '🎉 دیتای اکانت برای مشتری ارسال شده است.'
      : order.status === 'zibal_paid'
        ? '⚡ پرداخت آنلاین توسط زیبال تأیید شد! اکانت را از جت تهیه کرده و برای مشتری ارسال کنید.'
        : order.status === 'zibal_review'
          ? '🟠 وضعیت این تراکنش از سمت زیبال نیاز به بررسی دستی دارد؛ لطفاً پنل زیبال (jeeet.ir) را قبل از تحویل چک کنید.'
          : order.status === 'zibal_bridge_pending'
            ? '🟡 فایل پل زیبال روی jeeet.ir هنوز فعال نشده؛ برای پیگیری با مشتری تماس بگیرید یا /paytest را بررسی کنید.'
            : order.status === 'payment_approved'
              ? '👇 پرداخت تایید شده؛ دیتای اکانت را همینجا (یا در کانال تحویل) بفرستید تا ربات برای مشتری ارسال کند.'
              : order.status === 'receipt_sent'
                ? '⚡ اسکرین‌شات رسید بررسی شود؛ در صورت تایید دکمه «✅ تایید پرداخت و ارسال دیتای اکانت» را بزنید.'
                : '⏳ در انتظار واریز و ارسال اسکرین‌شات رسید توسط مشتری.';

  const amountLine =
    Number(order.priceUsd || 0) > 0
      ? `💰 مبلغ: <b>${formatTomanFa(order.priceToman)}</b> (${formatUsdVal(order.priceUsd)})`
      : `💰 مبلغ: <b>${formatTomanFa(order.priceToman)}</b>`;

  const lines = [
    `🛒 <b>سفارش فروشگاه AI</b>  |  ${meta.emoji} <b>${meta.label}</b>`,
    `🆔 کد سفارش: <code>${escapeHtml(order.orderId)}</code>`,
    `📦 محصول: <b>${escapeHtml(order.productTitle)}</b>`,
    `🧩 پلن: <b>${escapeHtml(order.planName)}</b>`,
    amountLine,
    `💳 روش پرداخت: <b>${escapeHtml(payLabel)}</b>`,
    `👤 مشتری: <b>${escapeHtml(order.customerName)}</b> (<code>${escapeHtml(order.contact)}</code>)`,
  ];
  if (order.customerEmail) {
    lines.push(`📧 ایمیل/جیمیل: <code>${escapeHtml(order.customerEmail)}</code>`);
  }
  if (order.zibalRefNumber) {
    lines.push(`🏦 کد رهگیری زیبال: <code>${escapeHtml(order.zibalRefNumber)}</code>`);
  }
  if (order.zibalTrackId) {
    lines.push(`🔖 TrackID: <code>${escapeHtml(order.zibalTrackId)}</code>`);
  }
  if (order.telegramChatId) {
    lines.push(`🆔 چت مشتری: <code>${escapeHtml(String(order.telegramChatId))}</code>`);
  }
  if (order.receiptCaption) {
    lines.push(`💬 توضیح رسید مشتری: ${escapeHtml(order.receiptCaption.slice(0, 220))}`);
  }
  if (order.note) {
    lines.push(`📝 توضیح: ${escapeHtml(order.note)}`);
  }
  if (order.bridgeError && order.status === 'zibal_bridge_pending') {
    lines.push(`ℹ️ وضعیت فنی پل: <code>${escapeHtml(order.bridgeError)}</code>`);
  }
  if (order.updatedBy) {
    lines.push(`🛠️ آخرین تغییر: ${escapeHtml(order.updatedBy)}`);
  }
  lines.push('', actionHint);
  return lines.join('\n').slice(0, 1000);
}

function buildShopOrderOwnerKeyboard(orderId, currentStatus = 'receipt_sent', jetUrl = '') {
  const extraRows = jetUrl ? [[{ text: '🌐 مشاهده و تهیه از jetacc.ir ↗', url: jetUrl }]] : [];
  if (currentStatus === 'delivered') {
    return {
      inline_keyboard: [[{ text: '🎉 تحویل داده شد ✅', callback_data: `ord:noop:${orderId}` }], ...extraRows],
    };
  }
  if (currentStatus === 'payment_approved' || currentStatus === 'zibal_paid') {
    return {
      inline_keyboard: [
        [{ text: '📩 ثبت آماده تحویل / ارسال دیتای اکانت', callback_data: `ord:approve:${orderId}` }],
        [{ text: '❌ لغو سفارش', callback_data: `ord:cancelled:${orderId}` }],
        ...extraRows,
      ],
    };
  }
  return {
    inline_keyboard: [
      [{ text: '✅ تایید پرداخت و ارسال دیتای اکانت', callback_data: `ord:approve:${orderId}` }],
      [
        { text: '❌ رد رسید / بررسی مجدد', callback_data: `ord:reject:${orderId}` },
        { text: '🚫 لغو سفارش', callback_data: `ord:cancelled:${orderId}` },
      ],
      ...extraRows,
    ],
  };
}

async function editOwnerOrderMessage(env, chatId, messageId, hasMedia, text, replyMarkup) {
  if (!messageId) return;
  if (hasMedia) {
    try {
      await telegramApi(env, 'editMessageCaption', {
        chat_id: chatId,
        message_id: messageId,
        parse_mode: 'HTML',
        caption: text.slice(0, 1000),
        reply_markup: replyMarkup,
      });
      return;
    } catch {}
  }
  await telegramApi(env, 'editMessageText', {
    chat_id: chatId,
    message_id: messageId,
    parse_mode: 'HTML',
    text: text.slice(0, 3900),
    reply_markup: replyMarkup,
  }).catch(() => {});
}

async function deliverAccountToCustomer(env, order, srcMsg, confirmChatId) {
  if (!order?.telegramChatId) {
    await telegramApi(env, 'sendMessage', {
      chat_id: confirmChatId,
      parse_mode: 'HTML',
      text: `⚠️ سفارش <code>${escapeHtml(order?.orderId || '')}</code> شناسه چت تلگرام مشتری ندارد؛ لطفاً مستقیم به <code>${escapeHtml(order?.contact || '')}</code> پیام دهید.`,
    }).catch(() => {});
    return false;
  }

  const header =
    `🎉 <b>اطلاعات اکانت شما آماده و تحویل داده شد!</b>\n\n` +
    `🆔 کد سفارش: <code>${escapeHtml(order.orderId)}</code>\n` +
    `📦 محصول: <b>${escapeHtml(order.productTitle)}</b>\n` +
    `🧩 پلن: <b>${escapeHtml(order.planName)}</b>\n\n` +
    `🔐 <b>مشخصات و دیتای اکانت:</b>\n`;
  const footer = `\n\n✨ مبارکت باشه! هر سوالی درباره ورود یا فعال‌سازی داشتی همینجا پیام بده 🙌`;

  const bodyText = (srcMsg.text || srcMsg.caption || '').trim();
  const cleanBody = bodyText.replace(/^\/deliver(?:@\S+)?\s+ORD-[A-Z0-9]+\s*/i, '').trim();

  try {
    if (srcMsg.photo?.length) {
      const fileId = srcMsg.photo[srcMsg.photo.length - 1].file_id;
      const caption = `${header}${cleanBody ? escapeHtml(cleanBody) : 'تصویر مشخصات اکانت پیوست شد.'}${footer}`.slice(0, 1000);
      await telegramApi(env, 'sendPhoto', {
        chat_id: order.telegramChatId,
        photo: fileId,
        parse_mode: 'HTML',
        caption,
      });
    } else if (srcMsg.document?.file_id) {
      const caption = `${header}${cleanBody ? escapeHtml(cleanBody) : 'فایل مشخصات اکانت پیوست شد.'}${footer}`.slice(0, 1000);
      await telegramApi(env, 'sendDocument', {
        chat_id: order.telegramChatId,
        document: srcMsg.document.file_id,
        parse_mode: 'HTML',
        caption,
      });
    } else {
      await telegramApi(env, 'sendMessage', {
        chat_id: order.telegramChatId,
        parse_mode: 'HTML',
        text: `${header}${escapeHtml(cleanBody)}${footer}`.slice(0, 3950),
      });
    }
  } catch (err) {
    logJson('account_delivery_failed', { orderId: order.orderId, error: String(err?.message || err) });
    await telegramApi(env, 'sendMessage', {
      chat_id: confirmChatId,
      parse_mode: 'HTML',
      text: `❌ خطا در ارسال دیتای اکانت به مشتری (سفارش <code>${escapeHtml(order.orderId)}</code>): <code>${escapeHtml(String(err?.message || err))}</code>`,
    }).catch(() => {});
    return false;
  }

  order.status = 'delivered';
  order.deliveredAt = new Date().toISOString();
  order.updatedAt = order.deliveredAt;
  await saveShopOrderRecord(env, order);

  const ownerChatId = await getOwnerChatId(env);
  if (env.BOT_STATE) {
    if (ownerChatId) await env.BOT_STATE.delete(`owner:delivering:${ownerChatId}`).catch(() => {});
    await env.BOT_STATE.delete(`owner:delivering:${confirmChatId}`).catch(() => {});
    const pendingLatest = await env.BOT_STATE.get('delivery:pending_latest', 'json').catch(() => null);
    if (pendingLatest?.orderId === order.orderId) {
      await env.BOT_STATE.delete('delivery:pending_latest').catch(() => {});
    }
    await env.BOT_STATE.delete(`user:awaiting_receipt:${order.telegramChatId}`).catch(() => {});
  }

  const confirmText =
    `🚀 <b>دیتای اکانت با موفقیت برای مشتری ارسال شد! ✅</b>\n` +
    `🆔 سفارش: <code>${escapeHtml(order.orderId)}</code>\n` +
    `👤 مشتری: <b>${escapeHtml(order.customerName)}</b> (${escapeHtml(order.contact)})\n` +
    `📦 پلن: <b>${escapeHtml(order.planName)}</b>`;

  await telegramApi(env, 'sendMessage', {
    chat_id: confirmChatId,
    parse_mode: 'HTML',
    text: confirmText,
  }).catch(() => {});

  if (ownerChatId && String(ownerChatId) !== String(confirmChatId)) {
    await telegramApi(env, 'sendMessage', {
      chat_id: ownerChatId,
      parse_mode: 'HTML',
      text: `${confirmText}\n📢 ارسال‌شده از کانال تحویل`,
    }).catch(() => {});
  }

  return true;
}

function parsePayDeepLink(arg = '') {
  if (!arg.startsWith('pay_')) return null;
  const rest = arg.slice(4);
  if (rest.endsWith('_usdt_bep20')) {
    return { planId: rest.slice(0, -'_usdt_bep20'.length), payType: 'usdt', usdtNet: 'BEP20' };
  }
  if (rest.endsWith('_usdt_erc20')) {
    return { planId: rest.slice(0, -'_usdt_erc20'.length), payType: 'usdt', usdtNet: 'ERC20' };
  }
  if (rest.endsWith('_usdc')) {
    return { planId: rest.slice(0, -'_usdc'.length), payType: 'usdc', usdtNet: '' };
  }
  if (rest.endsWith('_card')) {
    return { planId: rest.slice(0, -'_card'.length), payType: 'card', usdtNet: '' };
  }
  return { planId: rest, payType: 'card', usdtNet: '' };
}

function findPlanInCatalog(catalog, planIdOrSlug = '') {
  const key = String(planIdOrSlug || '').trim().toLowerCase();
  if (!key) return null;
  for (const product of catalog?.products || []) {
    const plans = Array.isArray(product.plans) && product.plans.length
      ? product.plans
      : [{ id: product.slug, name: product.title, duration: product.duration, priceToman: product.priceToman, priceUsd: product.priceUsd }];
    const idx = plans.findIndex((pl) => String(pl.id || '').toLowerCase() === key);
    if (idx !== -1) return { product, plan: plans[idx], planIdx: idx };
  }
  for (const product of catalog?.products || []) {
    if (String(product.slug || '').toLowerCase() === key) {
      const plans = Array.isArray(product.plans) && product.plans.length
        ? product.plans
        : [{ id: product.slug, name: product.title, duration: product.duration, priceToman: product.priceToman, priceUsd: product.priceUsd }];
      return { product, plan: plans[0], planIdx: 0 };
    }
  }
  return null;
}

async function startTelegramOrderCheckout(env, ctx, { chatId, messageId = null, from, siteUrl, product, plan, planIdx = 0, payType = 'card', usdtNet = '', source = 'telegram_bot' }) {
  if (!chatId) return;
  if (!product || !plan || product.inStock === false || plan.inStock === false) return unavailablePlan(env, chatId, messageId);

  const isCryptoReq = payType === 'usdt' || payType === 'usdc';
  const planUsd = Number(plan.priceUsd || 0);

  // Enforce $10 minimum rule for Crypto payments
  if (isCryptoReq && planUsd < CRYPTO_MIN_USD) {
    const warnText =
      `🔒 <b>پرداخت کریپتو فقط برای خریدهای بالای ۱۰ دلار فعال است</b>\n\n` +
      `📦 محصول: <b>${escapeHtml(product.title)}</b>\n` +
      `🧩 پلن: <b>${escapeHtml(plan.name)}</b> (${formatUsdVal(planUsd)})\n\n` +
      `⭐ برای این پلن می‌تونی خیلی سریع با <b>کارت‌به‌کارت ریالی (روش پیشنهادی)</b> به مبلغ <b>${formatTomanFa(plan.priceToman)}</b> پرداخت کنی 👇`;
    await sendOrEditShopMessage(env, chatId, messageId, warnText, {
      inline_keyboard: [
        [{ text: '⭐ پرداخت کارت‌به‌کارت ریالی (پیشنهادی)', callback_data: `sh:ok:${product.slug}:${planIdx}:card` }],
        [{ text: '🔙 انتخاب پلن دیگر', callback_data: `sh:p:${product.slug}` }],
      ],
    });
    return;
  }

  const paymentMethod = isCryptoReq ? 'crypto' : 'card';
  const cryptoCoin = payType === 'usdt' ? 'USDT' : payType === 'usdc' ? 'USDC' : '';
  const cryptoNetwork = payType === 'usdt' ? (usdtNet === 'ERC20' ? 'ERC20' : 'BEP20') : '';

  const customerName = [from?.first_name, from?.last_name].filter(Boolean).join(' ') || 'کاربر تلگرام';
  const contact = from?.username ? `@${from.username}` : `Telegram ID: ${from?.id || chatId}`;

  const orderId = `ORD-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
  const order = {
    orderId,
    createdAt: new Date().toISOString(),
    status: 'awaiting_receipt',
    productSlug: product.slug,
    productTitle: product.title,
    planId: plan.id || product.slug,
    planName: plan.name,
    priceToman: plan.priceToman,
    priceUsd: plan.priceUsd,
    paymentMethod,
    cryptoCoin,
    cryptoNetwork,
    customerName,
    contact,
    note: '',
    source,
    telegramChatId: String(chatId),
  };

  await saveShopOrderRecord(env, order);
  ctx.waitUntil(recordSiteStat(env, 'lead'));

  // Arm customer chat to capture next screenshot/photo as payment receipt!
  if (env.BOT_STATE) {
    await env.BOT_STATE.put(`user:awaiting_receipt:${chatId}`, orderId, { expirationTtl: 60 * 60 * 24 });
  }

  const pd = await getPaymentDetails(env);
  const payLabel = formatPaymentMethodLabel(paymentMethod, cryptoCoin, cryptoNetwork);

  let paymentBlock = '';
  let missingPaymentDetail = false;

  if (paymentMethod === 'card') {
    if (pd.cardNumber) {
      const holderName = pd.cardHolder || DEFAULT_CARD_HOLDER;
      paymentBlock =
        `🏦 <b>شماره کارت جهت واریز (با یک لمس کپی می‌شه):</b>\n` +
        `<code>${escapeHtml(pd.cardNumber)}</code>` +
        `\n👤 به نام: <b>${escapeHtml(holderName)}</b>` +
        `\n💰 مبلغ دقیق قابل واریز: <b>${formatTomanFa(plan.priceToman)}</b>`;
    } else {
      missingPaymentDetail = true;
      paymentBlock =
        `🏦 <b>شماره کارت بانکی:</b>\n` +
        `⏳ سفارشت الان ثبت شد و مدیریت تا لحظاتی دیگر شماره کارت را همینجا برات ارسال می‌کنه (و برای سفارش‌های بعدی به‌صورت خودکار نمایش داده می‌شه).`;
    }
  } else if (cryptoCoin === 'USDT') {
    const wallet = cryptoNetwork === 'ERC20' ? pd.usdtErc20 : pd.usdtBep20;
    if (wallet) {
      paymentBlock =
        `💎 <b>آدرس ولت USDT — فقط شبکه ${cryptoNetwork} (با یک لمس کپی می‌شه):</b>\n` +
        `<code>${escapeHtml(wallet)}</code>\n` +
        `💰 مبلغ دقیق قابل انتقال: <b>${formatUsdVal(plan.priceUsd)} USDT</b>\n` +
        `⚠️ <b>مهم:</b> حتماً انتقال را دقیقاً روی شبکه <b>${cryptoNetwork}</b> انجام دهید.`;
    } else {
      missingPaymentDetail = true;
      paymentBlock =
        `💎 <b>آدرس ولت USDT (شبکه ${cryptoNetwork}):</b>\n` +
        `⏳ سفارشت ثبت شد و مدیریت تا لحظاتی دیگر آدرس کیف‌پول <b>USDT (${cryptoNetwork})</b> را همینجا برات ارسال می‌کنه.`;
    }
  } else {
    if (pd.usdc) {
      paymentBlock =
        `🔵 <b>آدرس ولت USDC (با یک لمس کپی می‌شه):</b>\n` +
        `<code>${escapeHtml(pd.usdc)}</code>\n` +
        `💰 مبلغ دقیق قابل انتقال: <b>${formatUsdVal(plan.priceUsd)} USDC</b>`;
    } else {
      missingPaymentDetail = true;
      paymentBlock =
        `🔵 <b>آدرس ولت USDC:</b>\n` +
        `⏳ سفارشت ثبت شد و مدیریت تا لحظاتی دیگر آدرس کیف‌پول <b>USDC</b> را همینجا برات ارسال می‌کنه.`;
    }
  }

  const checkoutMsg =
    `🛒 <b>فاکتور و اطلاعات پرداخت سفارش شما</b>\n\n` +
    `🆔 کد سفارش: <code>${orderId}</code>\n` +
    `📦 محصول: <b>${escapeHtml(product.title)}</b>\n` +
    `🧩 پلن: <b>${escapeHtml(plan.name)}</b>\n` +
    `💳 روش پرداخت: <b>${payLabel}</b>\n\n` +
    `${paymentBlock}\n\n` +
    `📸 <b>صفحه آماده دریافت رسید است!</b>\n` +
    `بعد از انجام پرداخت، <b>اسکرین‌شات یا عکس رسید واریز</b>${paymentMethod === 'crypto' ? ' (یا کد تراکنش TXID)' : ''} رو همینجا بفرست تا بلافاصله برای تایید به مدیریت ارسال بشه و دیتای اکانتت تحویل داده بشه ✨`;

  await sendOrEditShopMessage(env, chatId, messageId, checkoutMsg, {
    inline_keyboard: [
      [{ text: '🔄 تغییر روش پرداخت', callback_data: `sh:pl:${product.slug}:${planIdx}` }],
      [
        { text: '❌ لغو این سفارش', callback_data: `sh:cancel_ord:${orderId}` },
        { text: '🛒 فروشگاه', callback_data: 'sh:home' },
      ],
    ],
  });

  // Notify owner group right away if payment credentials aren't configured yet
  const ownerChatId = await getOwnerChatId(env);
  if (ownerChatId && missingPaymentDetail) {
    const setupCmd =
      paymentMethod === 'card'
        ? '/setcard شماره_کارت | نام_صاحب_کارت'
        : cryptoCoin === 'USDT'
          ? cryptoNetwork === 'ERC20'
            ? '/setusdt_erc20 آدرس_ولت'
            : '/setusdt_bep20 آدرس_ولت'
          : '/setusdc آدرس_ولت';
    ctx.waitUntil(
      telegramApi(env, 'sendMessage', {
        chat_id: ownerChatId,
        parse_mode: 'HTML',
        text:
          `⚠️ <b>مشتری وارد صفحه پرداخت شد ولی اطلاعات پرداخت هنوز ثبت نشده!</b>\n\n` +
          `${buildShopOrderOwnerText(order)}\n\n` +
          `💡 برای اینکه از این به بعد ربات خودش خودکار بفرسته، همینجا بزن:\n<code>${setupCmd}</code>`,
        reply_markup: buildShopOrderOwnerKeyboard(orderId, 'awaiting_receipt'),
      }).catch(() => {}),
    );
  }
}

async function handleOwnerOrdersReport(env, chatId) {
  if (!env.BOT_STATE) {
    await telegramApi(env, 'sendMessage', { chat_id: chatId, text: 'حافظه سفارش‌ها فعال نیست.' });
    return;
  }
  const recentIds = (await env.BOT_STATE.get('orders:recent', 'json')) || [];
  if (!recentIds.length) {
    await telegramApi(env, 'sendMessage', {
      chat_id: chatId,
      parse_mode: 'HTML',
      text: '🛒 <b>سفارش‌های فروشگاه ابزارهای AI</b>\n\nهنوز سفارشی ثبت نشده است. به‌محض ثبت سفارش از سایت، مینی‌اپ یا ربات، کارت سفارش همراه با روش پرداخت انتخابی مشتری همینجا ارسال می‌شود ✨',
    });
    return;
  }
  const orders = (
    await Promise.all(recentIds.slice(0, 12).map((id) => env.BOT_STATE.get(`order:${id}`, 'json').catch(() => null)))
  ).filter(Boolean);

  const rows = orders.slice(0, 8).map((o) => {
    const m = ORDER_STATUS_META[o.status] || ORDER_STATUS_META.new;
    const pay = formatPaymentMethodLabel(o.paymentMethod, o.cryptoCoin, o.cryptoNetwork);
    return `${m.emoji} <code>${escapeHtml(o.orderId)}</code> · <b>${escapeHtml(o.planName)}</b>\n   👤 ${escapeHtml(o.customerName)} (<code>${escapeHtml(o.contact)}</code>) · ${escapeHtml(pay)} · ${formatTomanFa(o.priceToman)}`;
  });

  await telegramApi(env, 'sendMessage', {
    chat_id: chatId,
    parse_mode: 'HTML',
    text: `🛒 <b>آخرین سفارش‌های فروشگاه هوش‌یار (${orders.length})</b>\n\n${rows.join('\n\n')}`,
  });
}

async function handleShopOrderApi(request, env, ctx, corsHeaders) {
  const contentLen = Number(request.headers.get('Content-Length') || 0);
  if (contentLen > MAX_BODY_BYTES) return jsonResponse({ ok: false, error: 'payload_too_large' }, 413, corsHeaders);

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, error: 'invalid_json' }, 400, corsHeaders);
  }

  const productSlug = sanitizeText(body?.productSlug, 80);
  const productTitle = sanitizeText(body?.productTitle, 180);
  const planName = sanitizeText(body?.planName, 200) || productTitle;
  const priceToman = Number(body?.priceToman) || 0;
  const priceUsd = Number(body?.priceUsd) || 0;
  const paymentMethod = body?.paymentMethod === 'crypto' ? 'crypto' : 'card';
  const cryptoCoin = paymentMethod === 'crypto' ? (body?.cryptoCoin === 'USDC' ? 'USDC' : 'USDT') : '';
  const rawNet = String(body?.cryptoNetwork || '').toUpperCase();
  const cryptoNetwork =
    paymentMethod === 'crypto' && cryptoCoin === 'USDT'
      ? rawNet === 'ERC20'
        ? 'ERC20'
        : 'BEP20'
      : '';
  const customerName = sanitizeText(body?.customerName, 120);
  const contact = sanitizeText(body?.contact, 160);
  const note = sanitizeText(body?.note, 500);
  const source = sanitizeText(body?.source, 40) || 'web_shop';
  const telegramChatId = body?.telegramChatId ? String(body.telegramChatId) : '';

  if (!productTitle || customerName.length < 2 || contact.length < 4) {
    return jsonResponse({ ok: false, error: 'missing_required_fields' }, 400, corsHeaders);
  }

  const orderId = `ORD-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
  const order = {
    orderId,
    createdAt: new Date().toISOString(),
    status: 'new',
    productSlug,
    productTitle,
    planName,
    priceToman,
    priceUsd,
    paymentMethod,
    cryptoCoin,
    cryptoNetwork,
    customerName,
    contact,
    note,
    source,
    telegramChatId,
  };

  ctx.waitUntil(saveShopOrderRecord(env, order));
  ctx.waitUntil(recordSiteStat(env, 'lead'));

  const [ownerChatId, botToken] = await Promise.all([getOwnerChatId(env), getBotToken(env)]);
  if (ownerChatId && botToken) {
    ctx.waitUntil(
      telegramApi(env, 'sendMessage', {
        chat_id: ownerChatId,
        parse_mode: 'HTML',
        text: buildShopOrderOwnerText(order),
        reply_markup: buildShopOrderOwnerKeyboard(orderId, 'new'),
      }).catch((err) => logJson('shop_order_owner_notify_failed', { orderId, error: String(err?.message || err) })),
    );
  }

  return jsonResponse({ ok: true, orderId }, 200, corsHeaders);
}

function getShopAiReplyKeyboard(siteUrl, webappUrl) {
  const base = siteUrl.endsWith('/') ? siteUrl : `${siteUrl}/`;
  return {
    inline_keyboard: [
      [
        { text: '⭐ سفارش کارت‌به‌کارت (پیشنهادی)', callback_data: 'sh:qpay:card' },
        { text: '💎 کریپتو (بالای ۱۰ دلار)', callback_data: 'sh:qpay:crypto' },
      ],
      [
        { text: '🛒 ورود به فروشگاه (۳۷ ابزار AI)', callback_data: 'sh:home' },
        { text: '🌐 صفحه فروشگاه ↗', url: `${base}shop` },
      ],
      [
        { text: '🧠 مشاور هوشمند شغل ↗', url: `${base}ai-advisor` },
      ],
      [
        { text: '📱 مینی‌اپ فروشگاه', web_app: { url: `${webappUrl}?tab=shop` } },
        { text: '🏠 منوی اصلی', callback_data: 'panel_home' },
      ],
    ],
  };
}

function extractJsonObject(rawText = '') {
  const cleaned = String(rawText || '')
    .replace(/```json/gi, '')
    .replace(/```/g, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return null;
  }
}

function buildFallbackJobAnalysis(job, budget, goal, products) {
  const q = `${job} ${goal}`.toLowerCase();
  const pickBySlugs = (slugList, reasonsMap) =>
    slugList
      .map((slug, idx) => {
        const p = products.find((item) => item.slug === slug);
        if (!p) return null;
        return {
          slug: p.slug,
          priority: budget === 'free' ? 'ارتقای اختیاری' : idx === 0 ? 'ضروری' : idx === 1 ? 'پیشنهادی' : 'حرفه‌ای',
          reason: reasonsMap[slug] || p.description || 'ابزار پرکاربرد برای افزایش سرعت و کیفیت کار روزمره.',
        };
      })
      .filter(Boolean);

  if (/(طراح|گرافیک|تدوین|ویدیو|یوتیوب|عکاس|موشن|فیلم|انیمیشن|design|video|youtube|editor|photo|ui|ux)/i.test(q)) {
    return {
      jobTitle: job,
      summary: `در شغل «${job}»، بیشترین زمان تیم معمولاً صرف ایده‌پردازی، تدوین تکراری، زیرنویس، ساخت کاور و صداگذاری می‌شود. با ترکیب چند ابزار هوشمند، سرعت خروجی شما ۲ تا ۳ برابر می‌شود و تمرکزتان روی کارگردانی و خلاقیت اصلی می‌ماند.`,
      timeSavedEstimate: '۱۲ تا ۱۸ ساعت صرفه‌جویی در هفته',
      topWins: [
        'تولید سریع تامبنیل، استوری‌بورد و اسکریپت ویدیو در چند دقیقه',
        'ادیت هوشمند، زیرنویس فارسی/انگلیسی و حذف سکوت‌های اضافی با یک کلیک',
        'ساخت نریشن طبیعی، موسیقی بدون کپی‌رایت و ویدیوهای کمکی سینمایی',
      ],
      freeTools: [
        { name: 'Google AI Studio', why: 'ایده‌پردازی رایگان سناریو، هوک‌های جذاب و تحلیل ویدیوهای رقیب.' },
        { name: 'CapCut (نسخه پایه)', why: 'تدوین سریع ویدیوهای عمودی ریلز و شورتز روی موبایل و دسکتاپ.' },
        { name: 'Canva (نسخه رایگان)', why: 'ساخت سریع قالب پست، کاور و استوری با چیدمان آماده.' },
      ],
      recommendedProducts: pickBySlugs(['capcut-pro', 'veo-3', 'elevenlabs', 'canva-pro'], {
        'capcut-pro': 'باز کردن تمام افکت‌ها، زیرنویس خودکار و خروجی حرفه‌ای بدون واترمارک برای تدوین روزانه.',
        'veo-3': 'تولید کلیپ‌ها و B-Rollهای سینمایی هوش مصنوعی با ۴۵ هزار کردیت آماده برای ویدیوها و تبلیغات.',
        elevenlabs: 'ساخت نریشن و دوبله فوق‌العاده طبیعی برای ویدیوهای یوتیوب، ریلز و تیزرهای تبلیغاتی.',
        'canva-pro': 'طراحی سریع کاور یوتیوب، پست اینستاگرام و اسلاید با حذف پس‌زمینه و قالب‌های نامحدود.',
      }),
      automationIdea: {
        title: 'اتوماسیون تقویم محتوا و پاسخ‌گویی به دایرکت سفارش‌ها',
        desc: 'با راه‌اندازی دستیار هوشمند تلگرام هوش‌یار، مشتریان شما برای سفارش طراحی یا تدوین به صورت ۲۴ ساعته تعرفه می‌گیرند، فرم بریف پروژه را پر می‌کنند و مستقیم در پنل شما ثبت می‌شوند.',
      },
    };
  }

  if (/(برنامه|کد|دولوپر|سایت|اپ|نرم|داده|هوش|آی‌تی|developer|program|code|software|dev|ai|data|engineer)/i.test(q)) {
    return {
      jobTitle: job,
      summary: `در نقش «${job}»، هوش مصنوعی به‌عنوان هم‌تیمی برنامه‌نویس عمل می‌کند؛ از نوشتن کد تمیز و دیباگ لحظه‌ای گرفته تا ریفکتور، نوشتن تست و ساخت سریع اتوماسیون‌ها. این ترکیب سرعت تحویل پروژه‌ها را به شکل چشمگیری بالا می‌برد.`,
      timeSavedEstimate: '۱۴ تا ۲۰ ساعت صرفه‌جویی در هفته',
      topWins: [
        'تولید و ریفکتور سریع ماژول‌ها و APIها با درک کامل کل مخزن کد',
        'دیباگ خودکار خطاها، نوشتن تست واحد و مستندسازی فوری پروژه',
        'اتصال سرویس‌ها و ساخت ورک‌فلوهای خودکار بدون درگیری با کارهای تکراری',
      ],
      freeTools: [
        { name: 'Google AI Studio (Gemini)', why: 'بررسی رایگان فایل‌های بزرگ کد و معماری پروژه با پنجره متنی وسیع.' },
        { name: 'GitHub Copilot Free', why: 'تکمیل خودکار پایه کد داخل ویرایشگر برای تسریع تایپ روزمره.' },
        { name: 'NotebookLM', why: 'مطالعه سریع مستندات فنی و تبدیل داکیومنت‌های طولانی به خلاصه کاربردی.' },
      ],
      recommendedProducts: pickBySlugs(['cursor-pro', 'claude-pro', 'chatgpt-plus', 'n8n-starter'], {
        'cursor-pro': 'قوی‌ترین ویرایشگر کد هوش مصنوعی برای پیاده‌سازی چندفایله و دیباگ سریع پروژه‌های واقعی.',
        'claude-pro': 'دقت بسیار بالا در معماری نرم‌افزار، کدنویسی تمیز و تحلیل کدهای پیچیده بدون خطا.',
        'chatgpt-plus': 'همه‌کاره سریع برای تحقیق، نوشتن کوئری، مستندات و حل سریع مسائل روزمره فنی.',
        'n8n-starter': 'ساخت اتوماسیون‌های قدرتمند بین APIها، تلگرام، دیتابیس و سرویس‌های مشتریان.',
      }),
      automationIdea: {
        title: 'ایجنت هوشمند پشتیبانی فنی و دریافت سفارش پروژه در تلگرام',
        desc: 'یک ربات اختصاصی در تلگرام برای دریافت دقیق نیاز فنی کارفرما، برآورد اولیه و ارسال خلاصه ساختاری به پنل مدیریت شما (پکیج‌های اتوماسیون هوش‌یار از ۱۸ میلیون تومان).',
      },
    };
  }

  if (/(فروش|فروشگاه|مغازه|کارخانه|مدیر|تولید|پخش|کسب|شرکت|بازرگانی|عمده|ادمین|مارکتینگ|اینستاگرام|sales|shop|store|factory|ceo|manager|marketing|admin|business)/i.test(q)) {
    return {
      jobTitle: job,
      summary: `برای «${job}»، بزرگ‌ترین گلوگاه معمولاً پاسخ‌گویی تکراری به مشتری‌ها، پیگیری سفارش‌ها، تولید محتوای منظم و گزارش‌گیری از فروش و انبار است. با ابزارهای درست می‌توانید بدون افزایش نیرو، سرعت پاسخ و نرخ تبدیل فروش را چند برابر کنید.`,
      timeSavedEstimate: '۱۰ تا ۱۶ ساعت صرفه‌جویی در هفته',
      topWins: [
        'نگارش سریع متن فروش، کپشن اینستاگرام، پیام پیگیری مشتری و پیشنهاد قیمت',
        'تحلیل سریع فایل‌های اکسل فروش، هزینه‌ها و گزارش عملکرد تیم',
        'تولید بنر تبلیغاتی، کاتالوگ و ارائه حرفه‌ای برای جلسات فروش',
      ],
      freeTools: [
        { name: 'Google AI Studio', why: 'تحلیل رایگان فایل‌های اکسل/PDF گزارش‌ها و ایده‌پردازی کمپین فروش.' },
        { name: 'Canva (نسخه رایگان)', why: 'ساخت فوری استوری فروش، بنر تخفیف و کاتالوگ ساده محصول.' },
        { name: 'Google Sheets + فرم سفارش', why: 'ثبت مرتب سفارش‌ها و لیست پیگیری مشتریان بدون هزینه اولیه.' },
      ],
      recommendedProducts: pickBySlugs(['chatgpt-plus', 'gemini-pro', 'canva-pro', 'notion-plus'], {
        'chatgpt-plus': 'دستیار روزمره مدیریت برای نوشتن پروپوزال، تحلیل اکسل فروش، پاسخ حرفه‌ای به مشتریان و برنامه‌ریزی.',
        'gemini-pro': 'یکپارچه با ابزارهای گوگل، عالی برای تحلیل فایل‌های طولانی، تحقیق بازار و ساخت محتوای سریع.',
        'canva-pro': 'ساخت سریع بنر تبلیغاتی، کاتالوگ محصول و پست‌های شبکه‌های اجتماعی بدون نیاز به طراح تمام‌وقت.',
        'notion-plus': 'نظم‌دهی به کارهای تیم، پیگیری مشتریان (CRM سبک) و مستندسازی فرآیندهای شرکت.',
      }),
      automationIdea: {
        title: 'دستیار هوشمند ۲۴ ساعته فروش و پنل مدیریتی تلگرام (شروع از ۱۸ میلیون تومان)',
        desc: 'دقیقاً مثل اتوماسیون‌هایی که هوش‌یار برای فروشگاه‌ها و کارخانه‌ها می‌سازد: مشتری ۲۴ ساعته قیمت و مشاوره می‌گیرد، سفارشش ثبت می‌شود و گزارش روزانه مستقیم روی تلگرام مدیر می‌آید.',
      },
    };
  }

  if (/(معمار|عمران|ساختمان|مهندس|صنعتی|طراحی داخلی|دکوراسیون|architect|civil|cad|interior)/i.test(q)) {
    return {
      jobTitle: job,
      summary: `در «${job}»، هوش مصنوعی از مرحله ایده‌پردازی کانسپت و رندر سریع گرفته تا آماده‌سازی پرزنتیشن کارفرما و محاسبات/مستندات فنی، زمان آماده‌سازی هر پروژه را به نصف می‌رساند.`,
      timeSavedEstimate: '۱۰ تا ۱۴ ساعت صرفه‌جویی در هفته',
      topWins: [
        'خلق سریع کانسپت‌های بصری و ارائه چند سبک مختلف به کارفرما در همان جلسه اول',
        'تهیه سریع اسلاید پرزنتیشن، برآورد اولیه و شرح خدمات حرفه‌ای',
        'مدیریت یکپارچه نقشه‌ها، فایل‌های PDF فنی و پیگیری مراحل اجرا',
      ],
      freeTools: [
        { name: 'Google AI Studio', why: 'بررسی رایگان استانداردها، خلاصه‌سازی PDFهای فنی و نگارش شرح خدمات.' },
        { name: 'NotebookLM', why: 'پرسش‌وپاسخ مستقیم از روی آیین‌نامه‌ها و دفترچه‌های فنی پروژه.' },
      ],
      recommendedProducts: pickBySlugs(['autodesk', 'gamma-ai', 'chatgpt-plus', 'ilovepdf'], {
        autodesk: 'دسترسی کامل به ابزارهای تخصصی طراحی و نقشه‌کشی مهندسی و معماری با قیمت اقتصادی.',
        'gamma-ai': 'تبدیل سریع توضیحات پروژه به اسلایدهای پرزنتیشن مدرن و شیک برای کارفرما در چند دقیقه.',
        'chatgpt-plus': 'دستیار دقیق برای ایده‌پردازی، برآورد، نگارش قرارداد و تولید تصاویر کانسپت.',
        ilovepdf: 'مدیریت، ادغام، فشرده‌سازی و تبدیل سریع نقشه‌ها و اسناد PDF پروژه.',
      }),
      automationIdea: {
        title: 'سیستم هوشمند دریافت بریف پروژه و پیگیری کارفرما در تلگرام',
        desc: 'مشتری متراژ، سبک مورد علاقه و بودجه‌اش را به ربات هوشمند تلگرام می‌دهد و بریف مرتب پروژه همراه با برآورد اولیه در پنل مدیریت شما ثبت می‌شود.',
      },
    };
  }

  if (/(معلم|مدرس|استاد|دانشجو|پژوهش|تحقیق|مترجم|نویسنده|وکیل|پزشک|مشاور|حسابدار|teacher|student|research|lawyer|doctor|writer|accountant)/i.test(q)) {
    return {
      jobTitle: job,
      summary: `در شغل «${job}»، مطالعه سریع منابع، خلاصه‌سازی اسناد، نگارش دقیق متون و آماده‌سازی اسلاید یا گزارش بیشترین انرژی روزانه را می‌گیرد. ابزارهای هوشمند مثل یک دستیار پژوهشی و اجرایی دقیق همیشه کنار شما هستند.`,
      timeSavedEstimate: '۸ تا ۱۴ ساعت صرفه‌جویی در هفته',
      topWins: [
        'خلاصه‌سازی دقیق مقالات، قراردادها و فایل‌های PDF طولانی در چند ثانیه',
        'تبدیل سریع یادداشت‌های صوتی به متن تمیز، گزارش یا مقاله ساختاریافته',
        'ساخت فوری اسلاید آموزشی، جزوه، پرسش‌نامه یا فایل ارائه حرفه‌ای',
      ],
      freeTools: [
        { name: 'NotebookLM (گوگل)', why: 'آپلود رایگان PDFها و منابع درسی/تخصصی برای خلاصه‌سازی و پرسش‌وپاسخ بدون توهم.' },
        { name: 'Google AI Studio', why: 'ترجمه تخصصی، ویرایش متن فارسی و تحلیل فایل‌های طولانی به‌صورت رایگان.' },
      ],
      recommendedProducts: pickBySlugs(['gemini-pro', 'chatgpt-plus', 'gamma-ai', 'ilovepdf'], {
        'gemini-pro': 'عالی برای تحلیل اسناد حجیم، پژوهش دقیق و اتصال به اسناد و ایمیل‌های روزانه.',
        'chatgpt-plus': 'دستیار همه‌کاره برای نگارش، ویراستاری، ترجمه حرفه‌ای و تحلیل مسائل تخصصی.',
        'gamma-ai': 'ساخت اسلایدهای آموزشی و ارائه‌های حرفه‌ای تنها با وارد کردن سرفصل‌ها.',
        ilovepdf: 'تبدیل، ادغام، امضا و مرتب‌سازی سریع فایل‌های PDF و اسناد کاری.',
      }),
      automationIdea: {
        title: 'دستیار هوشمند نوبت‌دهی، پاسخ به سوالات پرتکرار و ارسال فایل‌ها در تلگرام',
        desc: 'با ربات اختصاصی هوش‌یار، مراجعان یا هنرجویان ۲۴ ساعته پاسخ سوالات پایه را می‌گیرند، وقت مشاوره رزرو می‌کنند و اطلاعاتشان مرتب در پنل شما ذخیره می‌شود.',
      },
    };
  }

  return {
    jobTitle: job,
    summary: `برای «${job}»، هوشمندسازی کارهای تکراری مثل نگارش متن، پاسخ به پیام‌ها، سازمان‌دهی کارها و تولید محتوا باعث می‌شود هر هفته چند ساعت وقت ارزشمند آزاد شود و کیفیت خروجی شما به‌طور محسوس بالاتر برود.`,
    timeSavedEstimate: '۸ تا ۱۲ ساعت صرفه‌جویی در هفته',
    topWins: [
      'خودکار کردن پاسخ‌های تکراری، ایمیل‌ها، گزارش‌ها و متن‌های روزمره',
      'ایده‌پردازی سریع‌تر، خلاصه‌سازی فایل‌ها و تصمیم‌گیری مبتنی بر داده',
      'ساخت حرفه‌ای اسلاید، تصویر تبلیغاتی و مستندات کاری در چند دقیقه',
    ],
    freeTools: [
      { name: 'Google AI Studio', why: 'دسترسی رایگان و سریع به مدل‌های هوشمند گوگل برای تحلیل متن، فایل و ایده‌پردازی.' },
      { name: 'NotebookLM', why: 'نظم‌دهی و خلاصه‌سازی رایگان فایل‌های PDF، جزوه‌ها و مستندات کاری شما.' },
      { name: 'Canva (نسخه رایگان)', why: 'طراحی سریع پوستر، اسلاید و گرافیک حرفه‌ای بدون دانش تخصصی.' },
    ],
    recommendedProducts: pickBySlugs(['chatgpt-plus', 'gemini-pro', 'canva-pro', 'notion-plus'], {
      'chatgpt-plus': 'قدرتمندترین دستیار همه‌کاره برای انجام سریع کارهای متنی، تحلیلی و روزمره شغل شما.',
      'gemini-pro': 'گزینه اقتصادی و پرقدرت برای تحلیل فایل‌ها، تحقیق سریع و کار با اکوسیستم گوگل.',
      'canva-pro': 'ساخت فوری طرح‌های گرافیکی، پست، کاتالوگ و اسلایدهای چشم‌نواز.',
      'notion-plus': 'مدیریت حرفه‌ای تسک‌ها، یادداشت‌ها و برنامه‌ریزی روزانه با هوش مصنوعی.',
    }),
    automationIdea: {
      title: 'ساخت ربات هوشمند اختصاصی و اتوماسیون کارهای تکراری شما',
      desc: 'تیم هوش‌یار می‌تواند بخش‌های تکراری شغل یا کسب‌وکار شما (پاسخ به مشتری، ثبت سفارش، گزارش‌گیری) را با یک دستیار هوشمند تلگرام به‌صورت ۲۴ ساعته خودکار کند.',
    },
  };
}

async function handleJobAdvisorApi(request, env, ctx, corsHeaders) {
  const contentLen = Number(request.headers.get('Content-Length') || 0);
  if (contentLen > MAX_BODY_BYTES) return jsonResponse({ ok: false, error: 'payload_too_large' }, 413, corsHeaders);

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, error: 'invalid_json' }, 400, corsHeaders);
  }

  const job = sanitizeText(body?.job, 140);
  const goal = sanitizeText(body?.goal, 280);
  const budget = ['free', '1m', '3m', 'any'].includes(body?.budget) ? body.budget : 'any';
  const lang = body?.lang === 'en' ? 'en' : 'fa';

  if (!job || job.length < 2) {
    return jsonResponse(
      { ok: false, error: lang === 'en' ? 'Please enter your job title or profession.' : 'لطفاً عنوان شغل یا حوزه کاریتان را وارد کنید.' },
      400,
      corsHeaders,
    );
  }

  const siteUrl = env.SITE_URL || DEFAULT_SITE_URL;
  const catalog = await getShopCatalog(siteUrl);
  const products = Array.isArray(catalog?.products) ? catalog.products : [];
  const budgetLabelFa = {
    free: 'فقط ابزار رایگان (محصولات فروشگاه فقط به‌عنوان ارتقای اختیاری معرفی شوند)',
    '1m': 'حداکثر حدود ۱ میلیون تومان در ماه (اولویت با ابزارهای زیر ۱.۲ میلیون تومان)',
    '3m': 'تا ۳ میلیون تومان در ماه (اولویت با ابزارهای زیر ۳.۵ میلیون تومان)',
    any: 'بدون محدودیت بودجه (بهترین ترکیب حرفه‌ای برای بیشترین بازدهی)',
  }[budget];

  const catalogLines = products
    .map((p) => `${p.slug} | ${p.title} | ${p.brand} | ${p.category} | ${p.priceToman} Toman ($${p.priceUsd})`)
    .join('\n');

  const advisorSystem =
    lang === 'en'
      ? `You are HooshYar AI's Instant Career & AI Tools Advisor. Analyze the user's profession and return ONLY a single valid JSON object (no markdown fences, no commentary).
Required JSON schema:
{
  "jobTitle": "concise profession label",
  "summary": "2-3 warm, practical sentences explaining exactly where AI saves the most time/money in this job",
  "timeSavedEstimate": "e.g. 10–15 hours saved per week",
  "topWins": ["practical win 1", "practical win 2", "practical win 3"],
  "freeTools": [{"name": "Tool Name", "why": "1 concise sentence for this job"}],
  "recommendedProducts": [{"slug": "EXACT slug from catalog", "priority": "Essential | Recommended | Pro Upgrade", "reason": "1-2 specific sentences explaining why it helps this exact job"}],
  "automationIdea": {"title": "Tailored automation workflow title", "desc": "2 concise sentences on how HooshYar AI can automate repetitive parts of this job via Telegram bot or custom workflows"}
}
Rules:
- Pick 3 to 4 real slugs ONLY from the provided catalog list. Never invent slugs.
- Respect the user's budget preference. If budget is free, provide 3 strong freeTools and mark 2-3 recommendedProducts as "Optional Upgrade".
- Keep all copy sharp, specific to their exact job, zero fluff.`
      : `تو مشاور هوشمند انتخاب ابزار هوش مصنوعی و اتوماسیون در مجموعه «هوش‌یار سازمانی» (HooshYar AI) هستی. شغل و نیاز کاربر را دقیق تحلیل کن و فقط و فقط یک آبجکت JSON معتبر برگردان (بدون هیچ متن اضافه و بدون مارک‌داون).
ساختار دقیق JSON مورد نیاز:
{
  "jobTitle": "عنوان دقیق شغل کاربر به فارسی",
  "summary": "۲ تا ۳ جمله خیلی صمیمی، کاربردی و بدون اصطلاحات پیچیده که دقیق توضیح بدهد هوش مصنوعی کجای این شغل بیشترین زمان و هزینه را ذخیره می‌کند",
  "timeSavedEstimate": "تخمین کوتاه مثلاً: ۱۰ تا ۱۵ ساعت صرفه‌جویی در هفته",
  "topWins": ["۳ کاربرد عملی و ملموس هوش مصنوعی دقیقاً برای همین شغل"],
  "freeTools": [{"name": "نام ابزار رایگان", "why": "۱ جمله کوتاه و کاربردی دقیقاً برای همین شغل"}],
  "recommendedProducts": [{"slug": "دقیقاً یکی از slugهای لیست کاتالوگ", "priority": "ضروری یا پیشنهادی یا حرفه‌ای یا ارتقای اختیاری", "reason": "۱ تا ۲ جمله دقیق که چرا این اشتراک برای همین شغل عالی است"}],
  "automationIdea": {"title": "عنوان یک ایده اتوماسیون اختصاصی برای این شغل یا کسب‌وکار", "desc": "۲ جمله کوتاه و واقعی درباره اینکه چطور با ربات هوشمند تلگرام یا اتوماسیون هوش‌یار می‌توان بخش تکراری این کار را ۲۴ ساعته خودکار کرد"}
}
قوانین حیاتی:
- فارسی روان، طبیعی، بی‌غلط با نیم‌فاصله صحیح بنویس (مثل «می‌شه»، «کسب‌وکار»، «پاسخ‌گویی»).
- برای recommendedProducts دقیقاً ۳ تا ۴ مورد و فقط از slugهای موجود در لیست کاتالوگ زیر انتخاب کن. هرگز slug خیالی نساز.
- بودجه کاربر را رعایت کن. اگر بودجه «فقط ابزار رایگان» است، ۳ تا ۴ ابزار رایگان عالی بده و ۲ تا ۳ محصول اقتصادی فروشگاه را با اولویت «ارتقای اختیاری» پیشنهاد بده.
- از ستاره مارک‌داون ** داخل متن‌ها استفاده نکن.`;

  const userPrompt = `شغل کاربر: ${job}\nبودجه: ${budgetLabelFa}\n${goal ? `هدف یا دغدغه اصلی کاربر: ${goal}\n` : ''}\nکاتالوگ ابزارهای موجود در فروشگاه هوش‌یار (فقط از همین slugها استفاده کن):\n${catalogLines}`;

  let parsed = null;
  let modelUsed = 'fallback-smart';

  const voiceCfg = await getVoiceProviderConfig(env);
  if (voiceCfg.provider === 'gemini') {
    try {
      const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': voiceCfg.apiKey },
        body: JSON.stringify({
          model: 'gemini-3.5-flash-lite',
          system_instruction: advisorSystem,
          input: userPrompt,
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (res.ok) {
        const text = extractGeminiInteractionText(payload);
        const obj = extractJsonObject(text);
        if (obj && typeof obj.summary === 'string' && obj.summary.length > 15) {
          parsed = obj;
          modelUsed = 'gemini-3.5-flash-lite';
        }
      } else {
        logJson('job_advisor_gemini_http_error', { status: res.status, message: payload?.error?.message || '' });
      }
    } catch (err) {
      logJson('job_advisor_gemini_err', { error: String(err?.message || err) });
    }
  }

  if (!parsed && env.AI) {
    const primaryModel = env.PRIMARY_AI_MODEL || '@cf/google/gemma-4-26b-a4b-it';
    const fallbackModel = env.FALLBACK_AI_MODEL || '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
    const extractReply = (r) =>
      !r
        ? ''
        : typeof r === 'string'
          ? r.trim()
          : typeof r.response === 'string'
            ? r.response.trim()
            : typeof r.choices?.[0]?.message?.content === 'string'
              ? r.choices[0].message.content.trim()
              : '';

    for (const model of [primaryModel, fallbackModel]) {
      try {
        const result = await env.AI.run(model, {
          messages: [
            { role: 'system', content: advisorSystem },
            { role: 'user', content: userPrompt },
          ],
          max_tokens: 900,
          temperature: 0.45,
        });
        const obj = extractJsonObject(extractReply(result));
        if (obj && typeof obj.summary === 'string' && obj.summary.length > 15) {
          parsed = obj;
          modelUsed = model;
          break;
        }
      } catch (err) {
        logJson('job_advisor_workers_ai_err', { model, error: String(err?.message || err) });
      }
    }
  }

  const fallback = buildFallbackJobAnalysis(job, budget, goal, products);
  const finalRaw = parsed || fallback;

  // Validate and enrich recommended products against live shop.json catalog
  const seenSlugs = new Set();
  const botUsername = (env.BOT_USERNAME || 'hoshyar_helpbot').replace(/^@/, '');
  const enrichProducts = (list) => {
    const out = [];
    for (const rec of Array.isArray(list) ? list : []) {
      const slug = String(rec?.slug || '').trim().toLowerCase();
      if (!slug || seenSlugs.has(slug)) continue;
      const prod = products.find((p) => p.slug === slug);
      if (!prod) continue;
      seenSlugs.add(slug);
      out.push({
        slug: prod.slug,
        title: prod.title,
        brand: prod.brand,
        categoryFa: prod.categoryFa,
        accent: prod.accent || '#7b68c8',
        priceToman: prod.priceToman,
        priceUsd: prod.priceUsd,
        duration: prod.duration || '',
        plansCount: Array.isArray(prod.plans) ? prod.plans.length : 1,
        priority: sanitizeText(rec.priority, 40) || (budget === 'free' ? 'ارتقای اختیاری' : 'پیشنهادی'),
        reason: sanitizeText(rec.reason, 280) || prod.description || '',
        shopUrl: `./shop.html?product=${encodeURIComponent(prod.slug)}`,
        tgUrl: `https://t.me/${botUsername}?start=buy_${encodeURIComponent(prod.slug)}`,
      });
      if (out.length >= 4) break;
    }
    return out;
  };

  let recommendedProducts = enrichProducts(finalRaw.recommendedProducts);
  if (recommendedProducts.length < 2) {
    recommendedProducts = recommendedProducts.concat(enrichProducts(fallback.recommendedProducts)).slice(0, 4);
  }

  // Respect budget ordering when user picked 1m or 3m
  if (budget === '1m') {
    recommendedProducts.sort((a, b) => (a.priceToman <= 1250000 ? 0 : 1) - (b.priceToman <= 1250000 ? 0 : 1));
  } else if (budget === '3m') {
    recommendedProducts.sort((a, b) => (a.priceToman <= 3500000 ? 0 : 1) - (b.priceToman <= 3500000 ? 0 : 1));
  }

  const analysis = {
    jobTitle: sanitizeText(finalRaw.jobTitle, 100) || job,
    summary: sanitizeText(finalRaw.summary, 600) || fallback.summary,
    timeSavedEstimate: sanitizeText(finalRaw.timeSavedEstimate, 90) || fallback.timeSavedEstimate,
    topWins: (Array.isArray(finalRaw.topWins) && finalRaw.topWins.length ? finalRaw.topWins : fallback.topWins)
      .slice(0, 4)
      .map((w) => sanitizeText(w, 200))
      .filter(Boolean),
    freeTools: (Array.isArray(finalRaw.freeTools) && finalRaw.freeTools.length ? finalRaw.freeTools : fallback.freeTools)
      .slice(0, 4)
      .map((ft) => ({
        name: sanitizeText(ft?.name, 80),
        why: sanitizeText(ft?.why, 240),
      }))
      .filter((ft) => ft.name),
    recommendedProducts,
    automationIdea: {
      title: sanitizeText(finalRaw?.automationIdea?.title, 140) || fallback.automationIdea.title,
      desc: sanitizeText(finalRaw?.automationIdea?.desc, 420) || fallback.automationIdea.desc,
    },
    budget,
    modelUsed,
  };

  ctx.waitUntil(recordSiteStat(env, 'view', 'ai-advisor-run'));
  return jsonResponse({ ok: true, analysis }, 200, corsHeaders);
}

async function sendOrEditShopMessage(env, chatId, messageId, text, replyMarkup) {
  if (messageId) {
    try {
      await telegramApi(env, 'editMessageText', {
        chat_id: chatId,
        message_id: messageId,
        parse_mode: 'HTML',
        text,
        reply_markup: replyMarkup,
      });
      return;
    } catch {}
  }
  await telegramApi(env, 'sendMessage', {
    chat_id: chatId,
    parse_mode: 'HTML',
    text,
    reply_markup: replyMarkup,
  });
}

async function sendShopHome(env, chatId, messageId, siteUrl, webappUrl) {
  const base = siteUrl.endsWith('/') ? siteUrl : `${siteUrl}/`;
  const catalog = await getShopCatalog(siteUrl);
  const count = catalog.products?.length || 37;
  const text =
    `🛒 <b>فروشگاه ابزارهای هوش مصنوعی هوش‌یار</b>\n` +
    `✨ <b>جعبه ابزارتو پر کن!</b> (${count} ابزار آماده سفارش)\n\n` +
    `💳 <b>روش‌های پرداخت فعال:</b>\n` +
    `• ⭐ <b>کارت‌به‌کارت ریالی (روش پیشنهادی)</b> — برای همه مبالغ\n` +
    `• 💎 <b>کریپتو (ویژه خریدهای بالای ۱۰ دلار):</b> فقط <b>USDT</b> (شبکه‌های <b>ERC20</b> و <b>BEP20</b>) و <b>USDC</b>\n\n` +
    `دسته‌بندی مورد نظرت رو انتخاب کن تا ابزارها و قیمت‌ها رو ببینی 👇`;

  const markup = {
    inline_keyboard: [
      [
        { text: '🤖 دستیار هوشمند (ChatGPT · Gemini)', callback_data: 'sh:cat:assistant' },
      ],
      [
        { text: '💻 برنامه‌نویسی (Claude · Cursor · n8n)', callback_data: 'sh:cat:coding' },
      ],
      [
        { text: '🎬 طراحی و ویدیو (Veo 3 · CapCut · Canva)', callback_data: 'sh:cat:design' },
      ],
      [
        { text: '🎙️ صدا و موسیقی (ElevenLabs · Suno)', callback_data: 'sh:cat:audio' },
      ],
      [
        { text: '📚 کار و آموزش (Notion · vidIQ · Office)', callback_data: 'sh:cat:work' },
        { text: '🎮 سرگرمی (YouTube · Netflix)', callback_data: 'sh:cat:entertainment' },
      ],
      [
        { text: '🧠 مشاور هوشمند انتخاب ابزار بر اساس شغل ↗', url: `${base}ai-advisor` },
      ],
      [
        { text: '🌐 مشاهده فروشگاه کامل در سایت ↗', url: `${base}shop` },
      ],
      [
        { text: '📱 فروشگاه در مینی‌اپ', web_app: { url: `${webappUrl}?tab=shop` } },
        { text: '🏠 منوی اصلی', callback_data: 'panel_home' },
      ],
    ],
  };

  await sendOrEditShopMessage(env, chatId, messageId, text, markup);
}

async function sendShopCategory(env, chatId, messageId, siteUrl, catId) {
  const catalog = await getShopCatalog(siteUrl);
  const cat = (catalog.categories || []).find((c) => c.id === catId);
  const items = (catalog.products || []).filter((p) => p.category === catId);
  const text =
    `📂 <b>دسته: ${escapeHtml(cat?.fa || catId)}</b> (${items.filter(p => p.inStock !== false).length} محصول موجود)\n\n` +
    `روی هر ابزار بزن تا پلن‌ها، قیمت تومانی/دلاری و روش‌های پرداخت (<b>کارت‌به‌کارت پیشنهادی</b> و <b>کریپتو بالای ۱۰ دلار</b>) رو ببینی 👇`;

  const rows = items.map((p) => [
    {
      text: `${p.brand} · ${p.inStock === false ? 'ناموجود' : formatTomanFa(p.priceToman) + ' (' + formatUsdVal(p.priceUsd) + ')'}`,
      callback_data: `sh:p:${p.slug}`,
    },
  ]);
  rows.push([{ text: '🔙 بازگشت به دسته‌بندی‌های فروشگاه', callback_data: 'sh:home' }]);

  await sendOrEditShopMessage(env, chatId, messageId, text, { inline_keyboard: rows });
}

async function sendShopProduct(env, chatId, messageId, siteUrl, slug) {
  const catalog = await getShopCatalog(siteUrl);
  const product = (catalog.products || []).find((p) => p.slug === slug);
  if (!product) {
    await sendShopHome(env, chatId, messageId, siteUrl, DEFAULT_WEBAPP_URL);
    return;
  }

  const plans = Array.isArray(product.plans) && product.plans.length
    ? product.plans
    : [{ id: product.slug, name: product.title, duration: product.duration, priceToman: product.priceToman, priceUsd: product.priceUsd, note: '' }];

  if (plans.length === 1) {
    await sendShopPlanPaymentChoice(env, chatId, messageId, siteUrl, slug, 0);
    return;
  }

  const text =
    `📦 <b>${escapeHtml(product.title)}</b>\n` +
    `🏷️ برند: ${escapeHtml(product.brand)} · دسته: ${escapeHtml(product.categoryFa)}\n\n` +
    `${escapeHtml(product.description)}\n\n` +
    `👇 پلن مورد نظرت رو انتخاب کن:`;

  const rows = plans.map((pl, idx) => ({pl, idx})).filter(({pl}) => !pl.retired)
    .sort((a,b) => Number(a.pl.inStock === false) - Number(b.pl.inStock === false))
    .map(({pl, idx}) => [
    {
      text: `${pl.name.slice(0, 38)} — ${pl.inStock === false ? 'ناموجود' : formatTomanFa(pl.priceToman)}`,
      callback_data: `sh:pl:${slug}:${idx}`,
    },
  ]);
  rows.push([
    { text: '🔙 بازگشت به دسته', callback_data: `sh:cat:${product.category}` },
    { text: '🛒 همه دسته‌ها', callback_data: 'sh:home' },
  ]);

  await sendOrEditShopMessage(env, chatId, messageId, text, { inline_keyboard: rows });
}

function unavailablePlan(env, chatId, messageId) {
  return sendOrEditShopMessage(env, chatId, messageId,
    'این پلن در حال حاضر موجود نیست. لطفاً فهرست به‌روز را ببینید.',
    { inline_keyboard: [[{ text: 'مشاهده فروشگاه', callback_data: 'sh:home' }]] });
}

async function sendShopPlanPaymentChoice(env, chatId, messageId, siteUrl, slug, planIdx) {
  const catalog = await getShopCatalog(siteUrl);
  const product = (catalog.products || []).find((p) => p.slug === slug);
  if (!product) return;
  const plans = Array.isArray(product.plans) && product.plans.length
    ? product.plans
    : [{ id: product.slug, name: product.title, duration: product.duration, priceToman: product.priceToman, priceUsd: product.priceUsd, note: '' }];
  const plan = plans[planIdx];
  if (!plan || plan.inStock === false || product.inStock === false) return unavailablePlan(env, chatId, messageId);
  const cryptoAllowed = Number(plan.priceUsd || 0) >= CRYPTO_MIN_USD;
  const jetUrl = typeof product.jetUrl === 'string' && product.jetUrl.startsWith('https://jetacc.ir/') ? product.jetUrl : '';

  const text =
    `✅ <b>انتخاب شما:</b>\n` +
    `📦 <b>${escapeHtml(product.title)}</b>\n` +
    `🧩 پلن: <b>${escapeHtml(plan.name)}</b>\n` +
    (plan.note ? `ℹ️ ${escapeHtml(plan.note)}\n` : '') +
    `💰 مبلغ ریالی: <b>${formatTomanFa(plan.priceToman)}</b>\n` +
    `💎 معادل دلاری: <b>${formatUsdVal(plan.priceUsd)}</b>${cryptoAllowed ? ' (قابل پرداخت با USDT / USDC)' : ' (پرداخت کریپتو فقط بالای ۱۰ دلار)'}\n\n` +
    `روش پرداخت مورد نظرت رو انتخاب کن (یا برای پرداخت آنلاین با درگاه بانکی شتاب مستقیم وارد صفحه این محصول در سایت جت بشو) 👇`;

  const rows = [
    [{ text: '💳 پرداخت کارت‌به‌کارت ریالی (مستقیم در هوش‌یار)', callback_data: `sh:ok:${slug}:${planIdx}:card` }],
    cryptoAllowed
      ? [{ text: '💎 پرداخت با کریپتو (بالای ۱۰ دلار · USDT / USDC)', callback_data: `sh:pay:${slug}:${planIdx}:x` }]
      : [{ text: '🔒 کریپتو (فقط برای خریدهای بالای ۱۰ دلار)', callback_data: `sh:crypto_min:${slug}:${planIdx}` }],
    ...(jetUrl ? [[{ text: '⚡ پرداخت آنلاین با درگاه بانکی (در سایت جت) ↗', url: jetUrl }]] : []),
    [
      { text: '🔙 تغییر پلن / ابزار', callback_data: plans.length > 1 ? `sh:p:${slug}` : `sh:cat:${product.category}` },
      { text: '🛒 فروشگاه', callback_data: 'sh:home' },
    ],
  ];

  await sendOrEditShopMessage(env, chatId, messageId, text, { inline_keyboard: rows });
}

async function sendShopCryptoCoins(env, chatId, messageId, siteUrl, slug, planIdx) {
  const catalog = await getShopCatalog(siteUrl);
  const product = (catalog.products || []).find((p) => p.slug === slug);
  if (!product) return;
  const plans = product.plans || [];
  const plan = plans[planIdx];
  if (!plan || plan.inStock === false || product.inStock === false) return unavailablePlan(env, chatId, messageId);

  if (Number(plan.priceUsd || 0) < CRYPTO_MIN_USD) {
    await sendShopPlanPaymentChoice(env, chatId, messageId, siteUrl, slug, planIdx);
    return;
  }

  const text =
    `💎 <b>پرداخت با کریپتو (خرید بالای ۱۰ دلار)</b>\n` +
    `🧩 ${escapeHtml(plan.name)} — <b>${formatUsdVal(plan.priceUsd)}</b>\n\n` +
    `فقط دو ارز دیجیتال <b>USDT</b> و <b>USDC</b> پذیرفته می‌شود.\n` +
    `⚠️ توجه: ارز <b>USDT</b> فقط روی شبکه‌های <b>ERC20</b> و <b>BEP20</b> دریافت می‌شود.\n\n` +
    `ارز مورد نظرت رو انتخاب کن 👇`;

  const rows = [
    [{ text: '💵 تتر — USDT (فقط ERC20 / BEP20)', callback_data: `sh:usdt:${slug}:${planIdx}` }],
    [{ text: '🔵 پرداخت با USDC', callback_data: `sh:ok:${slug}:${planIdx}:usdc` }],
    [{ text: '🔙 بازگشت به روش پرداخت', callback_data: `sh:pl:${slug}:${planIdx}` }],
  ];

  await sendOrEditShopMessage(env, chatId, messageId, text, { inline_keyboard: rows });
}

async function sendShopUsdtNetworks(env, chatId, messageId, siteUrl, slug, planIdx) {
  const catalog = await getShopCatalog(siteUrl);
  const product = (catalog.products || []).find((p) => p.slug === slug);
  if (!product) return;
  const plans = product.plans || [];
  const plan = plans[planIdx];
  if (!plan || plan.inStock === false || product.inStock === false) return unavailablePlan(env, chatId, messageId);

  if (Number(plan.priceUsd || 0) < CRYPTO_MIN_USD) {
    await sendShopPlanPaymentChoice(env, chatId, messageId, siteUrl, slug, planIdx);
    return;
  }

  const text =
    `💵 <b>انتخاب شبکه انتقال USDT (تتر)</b>\n` +
    `🧩 ${escapeHtml(plan.name)} — <b>${formatUsdVal(plan.priceUsd)} USDT</b>\n\n` +
    `⚠️ توجه: ارز USDT <b>فقط</b> روی دو شبکه زیر دریافت می‌شود. شبکه مورد نظرت رو انتخاب کن تا آدرس ولت برات ارسال بشه و رسیدت رو بفرستی 👇`;

  const rows = [
    [{ text: '🟡 شبکه BEP20 (BNB Smart Chain)', callback_data: `sh:ok:${slug}:${planIdx}:usdt:BEP20` }],
    [{ text: '🔷 شبکه ERC20 (Ethereum)', callback_data: `sh:ok:${slug}:${planIdx}:usdt:ERC20` }],
    [{ text: '🔙 بازگشت به انتخاب ارز', callback_data: `sh:pay:${slug}:${planIdx}:x` }],
  ];

  await sendOrEditShopMessage(env, chatId, messageId, text, { inline_keyboard: rows });
}

async function finalizeTelegramShopOrder(env, ctx, cb, siteUrl, slug, planIdx, payType, usdtNet = '') {
  const chatId = cb.message?.chat?.id;
  const messageId = cb.message?.message_id;
  const catalog = await getShopCatalog(siteUrl);
  const product = (catalog.products || []).find((p) => p.slug === slug);
  if (!product || !chatId) return;

  const plans = Array.isArray(product.plans) && product.plans.length
    ? product.plans
    : [{ id: product.slug, name: product.title, priceToman: product.priceToman, priceUsd: product.priceUsd }];
  const plan = plans[planIdx];
  if (!plan || plan.inStock === false || product.inStock === false) return unavailablePlan(env, chatId, messageId);

  await startTelegramOrderCheckout(env, ctx, {
    chatId,
    messageId,
    from: cb.from,
    siteUrl,
    product,
    plan,
    planIdx,
    payType,
    usdtNet,
    source: 'telegram_bot',
  });
}

async function handleTelegramUpdate(update, env, ctx) {
  const siteUrl = env.SITE_URL || DEFAULT_SITE_URL;
  const webappUrl = env.WEBAPP_URL || DEFAULT_WEBAPP_URL;
  const botUsername = (env.BOT_USERNAME || 'hoshyar_helpbot').toLowerCase();

  if (env.BOT_STATE) {
    ctx.waitUntil(ensureBotProfileSynced(env, siteUrl, webappUrl).catch(() => {}));
  }

  // Support manual account data delivery posted in a connected private Telegram Channel
  if (update.channel_post && update.channel_post.chat?.id) {
    const post = update.channel_post;
    const chId = String(post.chat.id);
    const postText = (post.text || post.caption || '').trim();

    if (/^\/setdeliverychannel(?:@\S+)?$/i.test(postText)) {
      if (env.BOT_STATE) await env.BOT_STATE.put('config:delivery_channel_id', chId);
      await telegramApi(env, 'sendMessage', {
        chat_id: chId,
        parse_mode: 'HTML',
        text: `✅ <b>این کانال به‌عنوان کانال تحویل دستی اکانت‌ها ثبت شد!</b>\n🆔 شناسه کانال: <code>${chId}</code>\n\nهر زمان پرداخت سفارشی رو در گروه مدیریت تایید کنی، دیتای اکانت رو اینجا بفرست تا ربات بلافاصله برای مشتری بفرسته 🚀`,
      }).catch(() => {});
      return;
    }

    const [ownerChatId, deliveryChannelId] = await Promise.all([getOwnerChatId(env), getDeliveryChannelId(env)]);
    const isAuthorizedChannel =
      (deliveryChannelId && String(deliveryChannelId) === chId) ||
      (ownerChatId && String(ownerChatId) === chId);
    if (!isAuthorizedChannel) return;

    if (postText.startsWith('/') && !/^\/deliver(?:@\S+)?\s+/i.test(postText)) return;

    const explicitMatch = postText.match(/\b(ORD-[A-Z0-9]{6})\b/i);
    let targetOrderId = explicitMatch ? explicitMatch[1].toUpperCase() : '';
    if (!targetOrderId && env.BOT_STATE) {
      const pending = await env.BOT_STATE.get('delivery:pending_latest', 'json').catch(() => null);
      if (pending?.orderId) targetOrderId = pending.orderId;
    }
    if (!targetOrderId) return;

    const order = await env.BOT_STATE?.get(`order:${targetOrderId}`, 'json').catch(() => null);
    if (!order || order.status === 'delivered' || order.status === 'cancelled') return;
    await deliverAccountToCustomer(env, order, post, chId);
    return;
  }

  if (update.callback_query) {
    const cb = update.callback_query;
    const chatId = cb.message?.chat?.id;
    const messageId = cb.message?.message_id;
    const key = cb.data || '';

    // Owner CRM order actions (ord:<action>:<orderId>)
    if (key.startsWith('ord:')) {
      const [, action, orderId] = key.split(':');
      const ownerChatId = await getOwnerChatId(env);
      if (!ownerChatId || String(ownerChatId) !== String(chatId) || !orderId) {
        ctx.waitUntil(telegramApi(env, 'answerCallbackQuery', { callback_query_id: cb.id, text: 'دسترسی مجاز نیست.' }).catch(() => {}));
        return;
      }

      if (action === 'noop') {
        ctx.waitUntil(telegramApi(env, 'answerCallbackQuery', { callback_query_id: cb.id, text: 'این سفارش قبلاً تحویل داده شده است ✅' }).catch(() => {}));
        return;
      }

      if (action === 'cancel_deliver') {
        if (env.BOT_STATE) {
          await env.BOT_STATE.delete(`owner:delivering:${chatId}`).catch(() => {});
          const pendingLatest = await env.BOT_STATE.get('delivery:pending_latest', 'json').catch(() => null);
          if (pendingLatest?.orderId === orderId) {
            await env.BOT_STATE.delete('delivery:pending_latest').catch(() => {});
          }
        }
        ctx.waitUntil(telegramApi(env, 'answerCallbackQuery', { callback_query_id: cb.id, text: 'حالت ارسال دیتا متوقف شد.' }).catch(() => {}));
        await telegramApi(env, 'sendMessage', {
          chat_id: chatId,
          parse_mode: 'HTML',
          text: `⏸️ حالت ارسال خودکار دیتای سفارش <code>${escapeHtml(orderId)}</code> متوقف شد. هر وقت آماده بودی دوباره دکمه تایید را بزن یا از <code>/deliver ${escapeHtml(orderId)} اطلاعات_اکانت</code> استفاده کن.`,
        }).catch(() => {});
        return;
      }

      const order = await env.BOT_STATE?.get(`order:${orderId}`, 'json');
      if (!order) {
        ctx.waitUntil(telegramApi(env, 'answerCallbackQuery', { callback_query_id: cb.id, text: 'سفارش پیدا نشد.' }).catch(() => {}));
        return;
      }

      const actorName = [cb.from?.first_name, cb.from?.last_name].filter(Boolean).join(' ') || cb.from?.username || 'مدیر';
      const hasMedia = Boolean(cb.message?.photo?.length || cb.message?.document?.file_id);

      if (action === 'approve') {
        order.status = 'payment_approved';
        order.updatedBy = actorName;
        order.approvedAt = new Date().toISOString();
        order.updatedAt = order.approvedAt;
        await saveShopOrderRecord(env, order);

        const deliveryState = {
          orderId: order.orderId,
          customerChatId: order.telegramChatId || '',
          customerName: order.customerName,
          planName: order.planName,
        };
        if (env.BOT_STATE) {
          await env.BOT_STATE.put(`owner:delivering:${chatId}`, JSON.stringify(deliveryState), { expirationTtl: 3600 });
          await env.BOT_STATE.put('delivery:pending_latest', JSON.stringify(deliveryState), { expirationTtl: 3600 });
        }

        ctx.waitUntil(
          telegramApi(env, 'answerCallbackQuery', {
            callback_query_id: cb.id,
            text: '✅ پرداخت تایید شد! حالا دیتای اکانت را بفرستید.',
          }).catch(() => {}),
        );

        await editOwnerOrderMessage(
          env,
          chatId,
          messageId,
          hasMedia,
          buildShopOrderOwnerText(order),
          buildShopOrderOwnerKeyboard(orderId, 'payment_approved'),
        );

        if (order.telegramChatId) {
          ctx.waitUntil(
            telegramApi(env, 'sendMessage', {
              chat_id: order.telegramChatId,
              parse_mode: 'HTML',
              text:
                `🎉 <b>پرداخت سفارش <code>${escapeHtml(order.orderId)}</code> تایید شد!</b>\n\n` +
                `📦 محصول: <b>${escapeHtml(order.productTitle)}</b> (${escapeHtml(order.planName)})\n` +
                `✨ مدیریت همین الان در حال ارسال اطلاعات اکانت شماست و تا لحظاتی دیگر همینجا دریافت می‌کنید.`,
            }).catch(() => {}),
          );
        }

        const deliveryChannelId = await getDeliveryChannelId(env);
        await telegramApi(env, 'sendMessage', {
          chat_id: chatId,
          parse_mode: 'HTML',
          text:
            `📩 <b>آماده ارسال دیتای اکانت برای سفارش <code>${escapeHtml(order.orderId)}</code></b>\n\n` +
            `👤 مشتری: <b>${escapeHtml(order.customerName)}</b> (${escapeHtml(order.contact)})\n` +
            `📦 پلن: <b>${escapeHtml(order.planName)}</b>\n\n` +
            `👇 الان <b>دیتای اکانت</b> (ایمیل/رمز، لینک دعوت، متن یا عکس/فایل) رو همینجا${deliveryChannelId ? ' یا توی کانال تحویل متصل‌شده' : ''} بفرست تا ربات <b>بلافاصله و خودکار</b> برای مشتری ارسال کنه!\n` +
            `💡 همچنین می‌تونی روی همین پیام Reply بزنی یا از دستور زیر استفاده کنی:\n<code>/deliver ${escapeHtml(order.orderId)} ایمیل و رمز اکانت</code>`,
          reply_markup: {
            inline_keyboard: [[{ text: '❌ انصراف از حالت ارسال دیتا', callback_data: `ord:cancel_deliver:${orderId}` }]],
          },
        }).catch(() => {});
        return;
      }

      if (action === 'reject') {
        order.status = 'rejected';
        order.updatedBy = actorName;
        order.updatedAt = new Date().toISOString();
        await saveShopOrderRecord(env, order);

        if (order.telegramChatId && env.BOT_STATE) {
          await env.BOT_STATE.put(`user:awaiting_receipt:${order.telegramChatId}`, order.orderId, { expirationTtl: 60 * 60 * 24 });
        }

        ctx.waitUntil(
          telegramApi(env, 'answerCallbackQuery', {
            callback_query_id: cb.id,
            text: '⚠️ رسید رد شد و به مشتری اطلاع داده شد.',
          }).catch(() => {}),
        );

        await editOwnerOrderMessage(
          env,
          chatId,
          messageId,
          hasMedia,
          buildShopOrderOwnerText(order),
          buildShopOrderOwnerKeyboard(orderId, 'rejected'),
        );

        if (order.telegramChatId) {
          ctx.waitUntil(
            telegramApi(env, 'sendMessage', {
              chat_id: order.telegramChatId,
              parse_mode: 'HTML',
              text:
                `⚠️ <b>رسید سفارش <code>${escapeHtml(order.orderId)}</code> نیاز به بررسی مجدد دارد</b>\n\n` +
                `لطفاً یک اسکرین‌شات واضح‌تر از رسید واریز${order.paymentMethod === 'crypto' ? ' یا کد تراکنش (TXID)' : ''} همینجا دوباره بفرست تا بلافاصله بررسی و تایید بشه 🙏`,
            }).catch(() => {}),
          );
        }
        return;
      }

      if (!ORDER_STATUS_META[action]) {
        ctx.waitUntil(telegramApi(env, 'answerCallbackQuery', { callback_query_id: cb.id, text: 'عملیات نامعتبر است.' }).catch(() => {}));
        return;
      }

      order.status = action;
      order.updatedBy = actorName;
      order.updatedAt = new Date().toISOString();
      await saveShopOrderRecord(env, order);

      if (action === 'cancelled' && order.telegramChatId && env.BOT_STATE) {
        await env.BOT_STATE.delete(`user:awaiting_receipt:${order.telegramChatId}`).catch(() => {});
      }

      const meta = ORDER_STATUS_META[action];
      ctx.waitUntil(
        telegramApi(env, 'answerCallbackQuery', {
          callback_query_id: cb.id,
          text: `${meta.emoji} وضعیت سفارش تغییر کرد به «${meta.label}»`,
        }).catch(() => {}),
      );

      await editOwnerOrderMessage(
        env,
        chatId,
        messageId,
        hasMedia,
        buildShopOrderOwnerText(order),
        buildShopOrderOwnerKeyboard(orderId, action),
      );
      return;
    }

    // Interactive AI Tools Store callbacks (sh:*)
    if (key.startsWith('sh:')) {
      const parts = key.split(':');
      const action = parts[1];

      if (action === 'crypto_min') {
        ctx.waitUntil(
          telegramApi(env, 'answerCallbackQuery', {
            callback_query_id: cb.id,
            text: 'پرداخت کریپتو فقط ویژه خریدهای بالای ۱۰ دلار است. لطفاً روش پیشنهادی کارت‌به‌کارت را انتخاب کنید.',
            show_alert: true,
          }).catch(() => {}),
        );
        return;
      }

      ctx.waitUntil(telegramApi(env, 'answerCallbackQuery', { callback_query_id: cb.id }).catch(() => {}));
      if (!chatId) return;

      if (action === 'home') {
        await sendShopHome(env, chatId, messageId, siteUrl, webappUrl);
      } else if (action === 'cat' && parts[2]) {
        await sendShopCategory(env, chatId, messageId, siteUrl, parts[2]);
      } else if (action === 'p' && parts[2]) {
        await sendShopProduct(env, chatId, messageId, siteUrl, parts[2]);
      } else if (action === 'pl' && parts[2]) {
        await sendShopPlanPaymentChoice(env, chatId, messageId, siteUrl, parts[2], Number(parts[3] || 0));
      } else if (action === 'pay' && parts[2]) {
        await sendShopCryptoCoins(env, chatId, messageId, siteUrl, parts[2], Number(parts[3] || 0));
      } else if (action === 'usdt' && parts[2]) {
        await sendShopUsdtNetworks(env, chatId, messageId, siteUrl, parts[2], Number(parts[3] || 0));
      } else if (action === 'ok' && parts[2]) {
        await finalizeTelegramShopOrder(env, ctx, cb, siteUrl, parts[2], Number(parts[3] || 0), parts[4], parts[5] || '');
      } else if (action === 'cancel_ord' && parts[2]) {
        const orderId = parts[2];
        if (env.BOT_STATE) {
          await env.BOT_STATE.delete(`user:awaiting_receipt:${chatId}`).catch(() => {});
          const order = await env.BOT_STATE.get(`order:${orderId}`, 'json').catch(() => null);
          if (order && String(order.telegramChatId) === String(chatId) && order.status === 'awaiting_receipt') {
            order.status = 'cancelled';
            order.updatedAt = new Date().toISOString();
            await saveShopOrderRecord(env, order);
          }
        }
        await sendOrEditShopMessage(
          env,
          chatId,
          messageId,
          `❌ سفارش <code>${escapeHtml(orderId)}</code> لغو شد. هر زمان خواستی می‌تونی ابزار دیگری رو از فروشگاه انتخاب کنی 👇`,
          { inline_keyboard: [[{ text: '🛒 بازگشت به فروشگاه AI', callback_data: 'sh:home' }]] },
        );
      } else if (action === 'qpay') {
        const mode = parts[2] === 'crypto' ? 'crypto' : 'card';
        const info =
          mode === 'card'
            ? '⭐ <b>سفارش با کارت‌به‌کارت ریالی (روش پیشنهادی)</b>\n\nاز بین دسته‌بندی‌های زیر ابزار مورد نظرت رو انتخاب کن تا شماره کارت همینجا برات ارسال بشه و رسیدت رو بفرستی 👇'
            : '💎 <b>سفارش با پرداخت کریپتو (ویژه خریدهای بالای ۱۰ دلار)</b>\n\nتوجه: فقط ارزهای <b>USDT (شبکه‌های ERC20 و BEP20)</b> و <b>USDC</b> پذیرفته می‌شود.\nابزار بالای ۱۰ دلار مورد نظرت رو از فروشگاه زیر انتخاب کن تا آدرس ولت برات ارسال بشه 👇';
        await telegramApi(env, 'sendMessage', {
          chat_id: chatId,
          parse_mode: 'HTML',
          text: info,
          reply_markup: {
            inline_keyboard: [
              [{ text: '🤖 دستیار هوشمند (ChatGPT · Gemini)', callback_data: 'sh:cat:assistant' }],
              [{ text: '💻 برنامه‌نویسی (Claude · Cursor · n8n)', callback_data: 'sh:cat:coding' }],
              [{ text: '🎬 طراحی و ویدیو (Veo 3 · CapCut · Canva)', callback_data: 'sh:cat:design' }],
              [{ text: '🎙️ صدا و موسیقی (ElevenLabs · Suno)', callback_data: 'sh:cat:audio' }],
              [
                { text: '📚 کار و آموزش', callback_data: 'sh:cat:work' },
                { text: '🎮 سرگرمی', callback_data: 'sh:cat:entertainment' },
              ],
            ],
          },
        });
      }
      return;
    }

    // Mini-CRM status updates in owner group
    if (key.startsWith('crm:')) {
      const [, nextStatus, refId] = key.split(':');
      const ownerChatId = await getOwnerChatId(env);
      if (!ownerChatId || String(ownerChatId) !== String(chatId) || !CRM_STATUS_META[nextStatus] || !refId) {
        ctx.waitUntil(telegramApi(env, 'answerCallbackQuery', { callback_query_id: cb.id, text: 'دسترسی مجاز نیست.' }).catch(() => {}));
        return;
      }

      const lead = await env.BOT_STATE?.get(`lead:${refId}`, 'json');
      if (!lead) {
        ctx.waitUntil(telegramApi(env, 'answerCallbackQuery', { callback_query_id: cb.id, text: 'اطلاعات سرنخ پیدا نشد.' }).catch(() => {}));
        return;
      }

      const actorName = [cb.from?.first_name, cb.from?.last_name].filter(Boolean).join(' ') || cb.from?.username || 'مدیر';
      lead.status = nextStatus;
      lead.updatedBy = actorName;
      lead.updatedAt = new Date().toISOString();
      await saveLeadRecord(env, lead);

      const meta = CRM_STATUS_META[nextStatus];
      ctx.waitUntil(
        telegramApi(env, 'answerCallbackQuery', {
          callback_query_id: cb.id,
          text: `${meta.emoji} وضعیت به «${meta.label}» تغییر کرد!`,
        }).catch(() => {}),
      );

      if (messageId) {
        await telegramApi(env, 'editMessageText', {
          chat_id: chatId,
          message_id: messageId,
          parse_mode: 'HTML',
          text: buildCrmLeadCardText(lead),
          reply_markup: buildCrmInlineKeyboard(refId, nextStatus),
        }).catch(() => {});
      }
      return;
    }

    if (key.startsWith('chatview:')) {
      const ownerChatId = await getOwnerChatId(env);
      if (!ownerChatId || String(ownerChatId) !== String(chatId)) {
        ctx.waitUntil(telegramApi(env, 'answerCallbackQuery', { callback_query_id: cb.id, text: 'فقط برای گروه مدیریت فعال است.' }).catch(() => {}));
        return;
      }
      const targetId = key.slice('chatview:'.length).trim();
      ctx.waitUntil(telegramApi(env, 'answerCallbackQuery', { callback_query_id: cb.id, text: 'در حال نمایش متن گفت‌وگو...' }).catch(() => {}));
      await handleOwnerChatTranscript(env, chatId, targetId);
      return;
    }

    if (key.startsWith('admin:')) {
      const ownerChatId = await getOwnerChatId(env);
      if (!ownerChatId || String(ownerChatId) !== String(chatId)) {
        ctx.waitUntil(telegramApi(env, 'answerCallbackQuery', { callback_query_id: cb.id, text: 'این بخش مخصوص پنل شخصی مدیر است.' }).catch(() => {}));
        return;
      }
      const action = key.slice('admin:'.length);
      ctx.waitUntil(telegramApi(env, 'answerCallbackQuery', { callback_query_id: cb.id }).catch(() => {}));

      if (action === 'menu') {
        await sendOwnerAdminPanel(env, chatId, siteUrl);
      } else if (action === 'post_custom') {
        if (env.BOT_STATE) {
          await env.BOT_STATE.put(`admin:awaiting_post:${chatId}`, '1', { expirationTtl: 600 });
        }
        await telegramApi(env, 'sendMessage', {
          chat_id: chatId,
          parse_mode: 'HTML',
          text:
            '✍️ <b>ساخت پست اختصاصی با موضوع یا منبع شما</b>\n\n' +
            'موضوع، یک خط ایده، یا لینک منبعی که تو ذهنتونه رو همینجا <b>بنویسید یا ویس بفرستید</b> 🎙️\n' +
            'به‌محض ارسال، مقاله کامل + عکس آینده‌نگر اختصاصی ساخته و مستقیم روی سایت منتشر می‌شه و لینکش همینجا میاد ✨',
          reply_markup: { inline_keyboard: [[{ text: '❌ انصراف', callback_data: 'admin:cancel_post' }]] },
        });
      } else if (action === 'cancel_post') {
        if (env.BOT_STATE) await env.BOT_STATE.delete(`admin:awaiting_post:${chatId}`);
        await telegramApi(env, 'sendMessage', { chat_id: chatId, text: 'ساخت پست جدید لغو شد.' });
      } else if (action === 'post_morning' || action === 'post_evening') {
        const slot = action === 'post_morning' ? 'morning' : 'evening';
        await handleOwnerDispatchPost(env, chatId, { slot, customTopic: '' });
      } else if (action === 'stats') {
        await handleOwnerStatsReport(env, chatId);
      } else if (action === 'leads') {
        await handleOwnerLeadsReport(env, chatId);
      } else if (action === 'orders') {
        await handleOwnerOrdersReport(env, chatId);
      } else if (action === 'chats') {
        await handleOwnerChatsList(env, chatId);
      } else if (action === 'paymentinfo') {
        await sendOwnerPaymentInfo(env, chatId);
      } else if (action === 'paytest') {
        await handleOwnerZibalPing(env, chatId, { getSecretFromEnvOrKv, telegramApi, escapeHtml });
      } else if (action === 'syncbot') {
        await handleOwnerSyncBotProfile(env, chatId, siteUrl, webappUrl);
      }
      return;
    }

    ctx.waitUntil(telegramApi(env, 'answerCallbackQuery', { callback_query_id: cb.id }).catch(() => {}));
    if (!chatId) return;

    if (key === 'toggle_voice_pref') {
      const updatedPref = nextVoicePref(await getChatVoicePref(env, chatId));
      await setChatVoicePref(env, chatId, updatedPref);
      const nextMarkup = getMainInlineKeyboard(siteUrl, webappUrl, updatedPref);
      if (messageId) {
        try {
          await telegramApi(env, 'editMessageReplyMarkup', { chat_id: chatId, message_id: messageId, reply_markup: nextMarkup });
          return;
        } catch {}
      }
      await telegramApi(env, 'sendMessage', { chat_id: chatId, text: `حالت پاسخ صوتی تغییر کرد به: ${voicePrefButtonLabel(updatedPref)}` });
      return;
    }

    const isHome = key === 'panel_home';
    const nextText = isHome ? getMainMenuText() : PANELS[key];
    if (!nextText) return;

    const voicePref = isHome ? await getChatVoicePref(env, chatId) : 'hybrid';
    const nextMarkup = isHome ? getMainInlineKeyboard(siteUrl, webappUrl, voicePref) : getSubPanelKeyboard(siteUrl, webappUrl, key);

    if (messageId) {
      try {
        await telegramApi(env, 'editMessageText', { chat_id: chatId, message_id: messageId, parse_mode: 'HTML', text: nextText, reply_markup: nextMarkup });
        return;
      } catch {}
    }
    await telegramApi(env, 'sendMessage', { chat_id: chatId, parse_mode: 'HTML', text: nextText, reply_markup: nextMarkup });
    return;
  }

  const msg = update.message;
  if (!msg || !msg.chat?.id) return;
  const chatId = msg.chat.id;
  const isPrivate = (msg.chat.type || 'private') === 'private';

  const ownerChatIdEarly = await getOwnerChatId(env);
  const isOwnerChat = Boolean(ownerChatIdEarly && String(ownerChatIdEarly) === String(chatId));
  const awaitingCustomPost = isOwnerChat && env.BOT_STATE ? Boolean(await env.BOT_STATE.get(`admin:awaiting_post:${chatId}`)) : false;

  let rawText = (msg.text || msg.caption || '').trim();
  let incomingWasVoice = false;

  // 1) Owner manual account delivery capture (supports text, photo, or file in owner group)
  if (isOwnerChat && env.BOT_STATE && (!rawText.startsWith('/') || /^\/deliver(?:@\S+)?\s+/i.test(rawText))) {
    const hasDeliverableContent = Boolean(rawText || msg.photo?.length || msg.document?.file_id);
    if (hasDeliverableContent) {
      let targetOrderId = '';
      if (/^\/deliver(?:@\S+)?\s+(ORD-[A-Z0-9]{6})/i.test(rawText)) {
        targetOrderId = rawText.match(/^\/deliver(?:@\S+)?\s+(ORD-[A-Z0-9]{6})/i)[1].toUpperCase();
      } else if (msg.reply_to_message) {
        const repliedText = `${msg.reply_to_message.text || ''} ${msg.reply_to_message.caption || ''}`;
        const m = repliedText.match(/\b(ORD-[A-Z0-9]{6})\b/i);
        if (m) targetOrderId = m[1].toUpperCase();
      }
      if (!targetOrderId && !awaitingCustomPost) {
        const delivering = await env.BOT_STATE.get(`owner:delivering:${chatId}`, 'json').catch(() => null);
        if (delivering?.orderId) targetOrderId = delivering.orderId;
      }
      if (targetOrderId) {
        const order = await env.BOT_STATE.get(`order:${targetOrderId}`, 'json').catch(() => null);
        if (order && order.status !== 'delivered' && order.status !== 'cancelled') {
          await deliverAccountToCustomer(env, order, msg, chatId);
          return;
        }
      }
    }
  }

  // 2) Customer payment screenshot / PDF / TXID capture (runs BEFORE empty-text return!)
  if (isPrivate && env.BOT_STATE && !rawText.startsWith('/')) {
    const pendingOrderId = await env.BOT_STATE.get(`user:awaiting_receipt:${chatId}`).catch(() => '');
    if (pendingOrderId) {
      const hasPhoto = Boolean(msg.photo?.length);
      const hasReceiptDoc = Boolean(
        msg.document?.file_id && /^(image\/|application\/pdf)/i.test(msg.document.mime_type || ''),
      );
      const order = await env.BOT_STATE.get(`order:${pendingOrderId}`, 'json').catch(() => null);
      const hasCryptoTxid = Boolean(
        order?.paymentMethod === 'crypto' && /(0x[a-fA-F0-9]{40,}|^[a-fA-F0-9]{64}$)/i.test(rawText),
      );

      if (order && order.status !== 'cancelled' && order.status !== 'delivered' && (hasPhoto || hasReceiptDoc || hasCryptoTxid)) {
        order.status = 'receipt_sent';
        order.receiptAt = new Date().toISOString();
        order.updatedAt = order.receiptAt;
        if (rawText) order.receiptCaption = rawText.slice(0, 300);

        if (hasPhoto) {
          order.receiptKind = 'photo';
          order.receiptFileId = msg.photo[msg.photo.length - 1].file_id;
        } else if (hasReceiptDoc) {
          order.receiptKind = 'document';
          order.receiptFileId = msg.document.file_id;
        } else {
          order.receiptKind = 'txid';
        }

        await saveShopOrderRecord(env, order);
        await env.BOT_STATE.delete(`user:awaiting_receipt:${chatId}`).catch(() => {});

        const ownerChatId = ownerChatIdEarly;
        if (ownerChatId) {
          const ownerCaption = buildShopOrderOwnerText(order);
          const ownerMarkup = buildShopOrderOwnerKeyboard(order.orderId, 'receipt_sent');
          try {
            if (order.receiptKind === 'photo' && order.receiptFileId) {
              await telegramApi(env, 'sendPhoto', {
                chat_id: ownerChatId,
                photo: order.receiptFileId,
                parse_mode: 'HTML',
                caption: ownerCaption,
                reply_markup: ownerMarkup,
              });
            } else if (order.receiptKind === 'document' && order.receiptFileId) {
              await telegramApi(env, 'sendDocument', {
                chat_id: ownerChatId,
                document: order.receiptFileId,
                parse_mode: 'HTML',
                caption: ownerCaption,
                reply_markup: ownerMarkup,
              });
            } else {
              await telegramApi(env, 'sendMessage', {
                chat_id: ownerChatId,
                parse_mode: 'HTML',
                text: `${ownerCaption}\n\n🔗 <b>کد تراکنش (TXID):</b>\n<code>${escapeHtml(rawText)}</code>`,
                reply_markup: ownerMarkup,
              });
            }
          } catch (err) {
            logJson('receipt_forward_owner_failed', { orderId: order.orderId, error: String(err?.message || err) });
          }
        }

        await telegramApi(env, 'sendMessage', {
          chat_id: chatId,
          parse_mode: 'HTML',
          text:
            `✅ <b>رسید پرداخت سفارش <code>${escapeHtml(order.orderId)}</code> با موفقیت دریافت شد!</b>\n\n` +
            `📦 محصول: <b>${escapeHtml(order.productTitle)}</b>\n` +
            `🧩 پلن: <b>${escapeHtml(order.planName)}</b>\n\n` +
            `🔔 اسکرین‌شات رسیدت همین الان برای مدیریت ارسال شد. به‌محض تایید پرداخت، اطلاعات اکانتت مستقیم همینجا برات ارسال می‌شه ✨`,
        });
        return;
      }
    }
  }

  if (!rawText && (msg.voice?.file_id || msg.audio?.file_id)) {
    const isReplyToBot = msg.reply_to_message?.from?.username?.toLowerCase() === botUsername;
    if (!isPrivate && !isReplyToBot && !awaitingCustomPost) return;
    incomingWasVoice = true;
    ctx.waitUntil(telegramApi(env, 'sendChatAction', { chat_id: chatId, action: 'typing' }).catch(() => {}));
    const transcribed = await transcribeTelegramVoice(env, msg.voice?.file_id || msg.audio?.file_id, msg.voice?.mime_type || msg.audio?.mime_type || 'audio/ogg');
    if (!transcribed) {
      await telegramApi(env, 'sendMessage', { chat_id: chatId, text: 'ببخشید، صدای ویس خیلی واضح نبود 🙏 می‌تونی دوباره بفرستی یا کوتاه بنویسی تا فوری کمکت کنم؟' });
      return;
    }
    rawText = transcribed;
  }

  if (!rawText) return;
  const lower = rawText.toLowerCase();

  // If owner group is waiting for a custom post idea/source (text OR voice), dispatch right away!
  if (awaitingCustomPost && !rawText.startsWith('/')) {
    if (env.BOT_STATE) await env.BOT_STATE.delete(`admin:awaiting_post:${chatId}`);
    await handleOwnerDispatchPost(env, chatId, { slot: 'custom', customTopic: rawText });
    return;
  }

  if (!isPrivate && !incomingWasVoice) {
    const isCommand = rawText.startsWith('/');
    const isMentioned = lower.includes(`@${botUsername}`);
    const isReplyToBot = msg.reply_to_message?.from?.username?.toLowerCase() === botUsername;
    if (!isCommand && !isMentioned && !isReplyToBot) return;
  }

  const cmd = lower.split(/\s+/)[0].replace(`@${botUsername}`, '');

  // Owner Admin Panel & Instant Post Publisher commands (/admin, /panel, /post)
  if (cmd === '/admin' || cmd === '/panel' || cmd === '/post') {
    if (!isOwnerChat) {
      await telegramApi(env, 'sendMessage', { chat_id: chatId, text: 'این بخش مخصوص پنل شخصی مدیریت است.' });
      return;
    }
    if (cmd === '/admin' || cmd === '/panel') {
      await sendOwnerAdminPanel(env, chatId, siteUrl);
      return;
    }
    const inlineTopic = rawText.replace(/^\/post(?:@\S+)?/i, '').trim();
    if (!inlineTopic) {
      if (env.BOT_STATE) {
        await env.BOT_STATE.put(`admin:awaiting_post:${chatId}`, '1', { expirationTtl: 600 });
      }
      await telegramApi(env, 'sendMessage', {
        chat_id: chatId,
        parse_mode: 'HTML',
        text:
          '✍️ <b>موضوع، یک خط ایده، یا لینک منبع پست جدید رو بفرست</b> (متنی یا <b>ویس</b> 🎙️)\n\n' +
          '💡 همچنین می‌تونی مستقیم یک‌خطی بنویسی:\n<code>/post بررسی کاربرد عینک Ray-Ban Meta در تولید محتوا</code>',
        reply_markup: { inline_keyboard: [[{ text: '❌ انصراف', callback_data: 'admin:cancel_post' }]] },
      });
    } else {
      await handleOwnerDispatchPost(env, chatId, { slot: 'custom', customTopic: inlineTopic });
    }
    return;
  }

  // Owner Payment & Delivery Configuration commands
  if (
    cmd === '/paymentinfo' ||
    cmd === '/paytest' ||
    cmd === '/syncbot' ||
    cmd === '/setcard' ||
    cmd === '/setusdt_bep20' ||
    cmd === '/setusdt_erc20' ||
    cmd === '/setusdc' ||
    cmd === '/setdeliverychannel' ||
    cmd === '/deliver'
  ) {
    if (!isOwnerChat) {
      await telegramApi(env, 'sendMessage', { chat_id: chatId, text: 'این دستور مخصوص گروه مدیریت است.' });
      return;
    }
    const arg = rawText.replace(/^\/\S+\s*/, '').trim();
    if (cmd === '/paymentinfo') {
      await sendOwnerPaymentInfo(env, chatId);
      return;
    }
    if (cmd === '/paytest') {
      await handleOwnerZibalPing(env, chatId, { getSecretFromEnvOrKv, telegramApi, escapeHtml });
      return;
    }
    if (cmd === '/syncbot') {
      await handleOwnerSyncBotProfile(env, chatId, siteUrl, webappUrl);
      return;
    }
    if (cmd === '/setcard') {
      if (!arg) {
        await telegramApi(env, 'sendMessage', {
          chat_id: chatId,
          parse_mode: 'HTML',
          text: `فرمت ثبت شماره کارت:\n<code>/setcard 6037-9911-0000-0000 | ${DEFAULT_CARD_HOLDER}</code>`,
        });
        return;
      }
      const [cardNumber, cardHolder = ''] = arg.split('|').map((s) => s.trim());
      const saved = await savePaymentDetails(env, { cardNumber, ...(cardHolder ? { cardHolder } : {}) });
      const effectiveHolder = saved.cardHolder || DEFAULT_CARD_HOLDER;
      await telegramApi(env, 'sendMessage', {
        chat_id: chatId,
        parse_mode: 'HTML',
        text: `✅ <b>شماره کارت ذخیره شد!</b>\n🏦 <code>${escapeHtml(saved.cardNumber)}</code>\n👤 به نام: <b>${escapeHtml(effectiveHolder)}</b>\n\nاز الان هر مشتری روی کارت‌به‌کارت بزنه خودکار این شماره کارت و نام صاحب حساب براش میره ✨`,
      });
      return;
    }
    if (cmd === '/setcardholder') {
      if (!arg) {
        await telegramApi(env, 'sendMessage', {
          chat_id: chatId,
          parse_mode: 'HTML',
          text: `فرمت تغییر نام صاحب کارت:\n<code>/setcardholder ${DEFAULT_CARD_HOLDER}</code>`,
        });
        return;
      }
      const saved = await savePaymentDetails(env, { cardHolder: arg });
      await telegramApi(env, 'sendMessage', {
        chat_id: chatId,
        parse_mode: 'HTML',
        text: `✅ <b>نام صاحب کارت ذخیره شد!</b>\n👤 به نام: <b>${escapeHtml(saved.cardHolder)}</b>`,
      });
      return;
    }
    if (cmd === '/setusdt_bep20' || cmd === '/setusdt_erc20' || cmd === '/setusdc') {
      if (!arg) {
        await telegramApi(env, 'sendMessage', {
          chat_id: chatId,
          parse_mode: 'HTML',
          text: `فرمت ثبت ولت:\n<code>${cmd} 0xYourWalletAddress</code>`,
        });
        return;
      }
      const field = cmd === '/setusdt_bep20' ? 'usdtBep20' : cmd === '/setusdt_erc20' ? 'usdtErc20' : 'usdc';
      const label = cmd === '/setusdt_bep20' ? 'USDT (شبکه BEP20)' : cmd === '/setusdt_erc20' ? 'USDT (شبکه ERC20)' : 'USDC';
      await savePaymentDetails(env, { [field]: arg });
      await telegramApi(env, 'sendMessage', {
        chat_id: chatId,
        parse_mode: 'HTML',
        text: `✅ <b>آدرس ولت ${label} ذخیره شد!</b>\n💎 <code>${escapeHtml(arg)}</code>`,
      });
      return;
    }
    if (cmd === '/setdeliverychannel') {
      if (!arg) {
        await telegramApi(env, 'sendMessage', {
          chat_id: chatId,
          parse_mode: 'HTML',
          text: 'برای اتصال یک کانال اختصاصی جهت ارسال دستی دیتای اکانت:\n۱) ربات را ادمین آن کانال کنید.\n۲) داخل همان کانال بنویسید <code>/setdeliverychannel</code> یا اینجا شناسه کانال را بفرستید: <code>/setdeliverychannel -1001234567890</code>',
        });
        return;
      }
      if (env.BOT_STATE) await env.BOT_STATE.put('config:delivery_channel_id', arg);
      await telegramApi(env, 'sendMessage', {
        chat_id: chatId,
        parse_mode: 'HTML',
        text: `✅ کانال تحویل دستی روی <code>${escapeHtml(arg)}</code> تنظیم شد!`,
      });
      return;
    }
    if (cmd === '/deliver') {
      await telegramApi(env, 'sendMessage', {
        chat_id: chatId,
        parse_mode: 'HTML',
        text: 'فرمت ارسال دستی دیتای اکانت به مشتری:\n<code>/deliver ORD-XXXXXX ایمیل و رمز اکانت</code>',
      });
      return;
    }
  }

  // Owner CRM & Chat Archive commands
  if (cmd === '/leads' || cmd === '/orders' || cmd === '/stats' || cmd === '/chats' || cmd === '/chat') {
    if (!isOwnerChat) {
      await telegramApi(env, 'sendMessage', { chat_id: chatId, text: 'این دستور مخصوص گروه مدیریت است.' });
      return;
    }
    if (cmd === '/leads') await handleOwnerLeadsReport(env, chatId);
    else if (cmd === '/orders') await handleOwnerOrdersReport(env, chatId);
    else if (cmd === '/stats') await handleOwnerStatsReport(env, chatId);
    else if (cmd === '/chats') await handleOwnerChatsList(env, chatId);
    else {
      const targetId = rawText.split(/\s+/)[1]?.trim();
      if (!targetId) {
        await telegramApi(env, 'sendMessage', { chat_id: chatId, text: 'برای دیدن متن یک چت بنویسید: /chat <شناسه> یا ابتدا /chats را بزنید.' });
      } else {
        await handleOwnerChatTranscript(env, chatId, targetId);
      }
    }
    return;
  }

  if (cmd === '/shop' || rawText === '🛒 فروشگاه ابزارهای AI') {
    await sendShopHome(env, chatId, null, siteUrl, webappUrl);
    return;
  }

  if (cmd === '/start' || cmd === '/help' || cmd === '/menu') {
    const startArg = rawText.split(/\s+/)[1]?.trim() || '';
    if (isOwnerChat && !startArg) {
      await sendOwnerAdminPanel(env, chatId, siteUrl);
      return;
    }
    if (cmd === '/start' && startArg) {
      if (startArg.startsWith('pay_')) {
        const parsed = parsePayDeepLink(startArg);
        const catalog = await getShopCatalog(siteUrl);
        const match = parsed ? findPlanInCatalog(catalog, parsed.planId) : null;
        if (isPrivate && match && match.plan.inStock !== false && match.product.inStock !== false) {
          await telegramApi(env, 'sendMessage', {
            chat_id: chatId,
            text: 'در حال آماده‌سازی اطلاعات پرداخت و صفحه ارسال رسید شما 👇',
            reply_markup: getPersistentReplyKeyboard(webappUrl, true),
          }).catch(() => {});
        }
        if (match) {
          await startTelegramOrderCheckout(env, ctx, {
            chatId,
            messageId: null,
            from: msg.from,
            siteUrl,
            product: match.product,
            plan: match.plan,
            planIdx: match.planIdx,
            payType: parsed.payType,
            usdtNet: parsed.usdtNet,
            source: 'web_shop_deeplink',
          });
        } else {
          await sendShopHome(env, chatId, null, siteUrl, webappUrl);
        }
        return;
      }
      if (startArg === 'shop') {
        if (isPrivate) {
          await telegramApi(env, 'sendMessage', {
            chat_id: chatId,
            text: 'خوش اومدی به فروشگاه ابزارهای هوش مصنوعی هوش‌یار 🛒✨',
            reply_markup: getPersistentReplyKeyboard(webappUrl, true),
          });
        }
        await sendShopHome(env, chatId, null, siteUrl, webappUrl);
        return;
      }
      if (startArg.startsWith('buy_')) {
        const slug = startArg.slice(4).trim();
        if (isPrivate) {
          await telegramApi(env, 'sendMessage', {
            chat_id: chatId,
            text: 'در حال آماده‌سازی پلن‌ها و روش‌های پرداخت (کارت‌به‌کارت پیشنهادی و کریپتو بالای ۱۰ دلار) 👇',
            reply_markup: getPersistentReplyKeyboard(webappUrl, true),
          });
        }
        await sendShopProduct(env, chatId, null, siteUrl, slug);
        return;
      }
    }
    const voicePref = await getChatVoicePref(env, chatId);
    if (isPrivate) {
      await telegramApi(env, 'sendMessage', {
        chat_id: chatId,
        text: 'منوی دسترسی سریع پایین صفحه برات فعال شد 👇 (می‌تونی ویس هم بفرستی 🎙️)',
        reply_markup: getPersistentReplyKeyboard(webappUrl, true),
      });
    }
    await telegramApi(env, 'sendMessage', {
      chat_id: chatId,
      parse_mode: 'HTML',
      text: getMainMenuText(),
      reply_markup: getMainInlineKeyboard(siteUrl, webappUrl, voicePref),
    });
    return;
  }

  if (cmd === '/voice') {
    const updatedPref = nextVoicePref(await getChatVoicePref(env, chatId));
    await setChatVoicePref(env, chatId, updatedPref);
    await telegramApi(env, 'sendMessage', { chat_id: chatId, text: `تنظیم پاسخ صوتی تغییر کرد به:\n${voicePrefButtonLabel(updatedPref)}` });
    return;
  }

  if (cmd === '/app') {
    await telegramApi(env, 'sendMessage', {
      chat_id: chatId,
      parse_mode: 'HTML',
      text: '📱 برای دیدن خلاصه خدمات، ماشین‌حساب صرفه‌جویی و رزرو سریع مشاوره رایگان، دکمه زیر رو بزن:',
      reply_markup: { inline_keyboard: [[{ text: '📱 باز کردن مینی‌اپلیکیشن هوش‌یار', web_app: { url: webappUrl } }]] },
    });
    return;
  }

  if (cmd === '/reset') {
    if (env.BOT_STATE) await env.BOT_STATE.delete(`chat:${chatId}`);
    await telegramApi(env, 'sendMessage', { chat_id: chatId, text: 'حافظه گفت‌وگومون پاک شد ✨ هر سوال جدیدی داری بنویس یا ویس بفرست!' });
    return;
  }

  if (cmd === '/myid') {
    await telegramApi(env, 'sendMessage', { chat_id: chatId, parse_mode: 'HTML', text: `🆔 شناسه‌ی این چت (<code>chat_id</code>):\n<code>${chatId}</code>` });
    return;
  }

  if (cmd === '/setowner') {
    const currentOwner = await getOwnerChatId(env);
    if (currentOwner && String(currentOwner) !== String(chatId)) {
      await telegramApi(env, 'sendMessage', { chat_id: chatId, text: 'چت مدیریت قبلاً تنظیم شده است.' });
      return;
    }
    if (env.BOT_STATE) await env.BOT_STATE.put('config:owner_chat_id', String(chatId));
    await telegramApi(env, 'sendMessage', {
      chat_id: chatId,
      parse_mode: 'HTML',
      text: '✅ <b>این چت به‌عنوان پنل مدیریت و Mini-CRM ثبت شد!</b>\nاز دستورهای <code>/leads</code>، <code>/chats</code> و <code>/stats</code> برای گزارش زنده استفاده کنین.',
    });
    return;
  }

  const mappedPanel = REPLY_BUTTON_TO_PANEL[rawText];
  if (mappedPanel && PANELS[mappedPanel]) {
    await telegramApi(env, 'sendMessage', {
      chat_id: chatId,
      parse_mode: 'HTML',
      text: PANELS[mappedPanel],
      reply_markup: getSubPanelKeyboard(siteUrl, webappUrl, mappedPanel),
    });
    return;
  }

  ctx.waitUntil(telegramApi(env, 'sendChatAction', { chat_id: chatId, action: 'typing' }).catch(() => {}));
  const cleanUserText = rawText.replace(new RegExp(`@${botUsername}`, 'ig'), '').trim() || rawText;

  let history = [];
  if (env.BOT_STATE) {
    try {
      const saved = await env.BOT_STATE.get(`chat:${chatId}`, 'json');
      if (Array.isArray(saved)) history = saved;
    } catch {}
  }

  const turnCount = Math.floor(history.length / 2) + 1;
  const [{ text: aiReply, model }, voicePref] = await Promise.all([
    runAiBrain(env, history, cleanUserText),
    getChatVoicePref(env, chatId),
  ]);
  logJson('telegram_ai_reply', { chatId, model, chars: aiReply.length, incomingWasVoice, turnCount });

  if (env.BOT_STATE) {
    const nextHistory = [
      ...history,
      { role: 'user', content: cleanUserText.slice(0, 800) },
      { role: 'assistant', content: aiReply.slice(0, 800) },
    ].slice(-MAX_HISTORY_TURNS);
    ctx.waitUntil(env.BOT_STATE.put(`chat:${chatId}`, JSON.stringify(nextHistory), { expirationTtl: HISTORY_TTL_SECONDS }));
  }

  const isShopRelated = SHOP_INTENT_RE.test(cleanUserText) || SHOP_INTENT_RE.test(aiReply);
  const replyMarkup = isPrivate
    ? isShopRelated
      ? getShopAiReplyKeyboard(siteUrl, webappUrl)
      : {
          inline_keyboard: [
            [
              { text: '🛒 فروشگاه ابزارهای AI', callback_data: 'sh:home' },
              { text: '📱 مینی‌اپ', web_app: { url: webappUrl } },
            ],
            [{ text: '🏠 منوی اصلی', callback_data: 'panel_home' }],
          ],
        }
    : undefined;

  const wantVoice = shouldReplyWithVoice({ voicePref, incomingWasVoice, userText: cleanUserText, aiReply, turnCount });
  let voiceSent = false;

  if (wantVoice) {
    const ttsQuota = await checkAndIncrementDailyQuota(env, `tts_tg:${todayKey()}:${chatId}`, TG_DAILY_TTS_LIMIT);
    if (ttsQuota.allowed) {
      ctx.waitUntil(telegramApi(env, 'sendChatAction', { chat_id: chatId, action: 'record_voice' }).catch(() => {}));
      const ttsAudio = await synthesizeFemaleVoice(env, aiReply);
      if (ttsAudio && ttsAudio.bytes?.byteLength > 0) {
        try {
          const form = new FormData();
          form.append('chat_id', String(chatId));
          form.append(ttsAudio.fieldName, new Blob([ttsAudio.bytes], { type: ttsAudio.mimeType }), ttsAudio.filename);
          if (ttsAudio.telegramMethod === 'sendAudio') {
            form.append('title', PERSIAN_CHAR_RE.test(aiReply) ? 'پاسخ صوتی هوش‌آوا' : 'HooshAva Voice Reply');
            form.append('performer', PERSIAN_CHAR_RE.test(aiReply) ? 'هوش‌یار سازمانی' : 'HooshYar AI');
          }
          await telegramUpload(env, ttsAudio.telegramMethod, form);
          voiceSent = true;
        } catch (err) {
          logJson('telegram_voice_send_failed', { error: String(err?.message || err) });
        }
      }
    } else {
      logJson('tts_tg_daily_quota_reached', { chatId });
    }
  }

  await telegramApi(env, 'sendMessage', { chat_id: chatId, text: aiReply, reply_markup: replyMarkup });
  logJson('telegram_reply_dispatched', { chatId, wantVoice, voiceSent });

  // Archive conversation for 30 days & notify owner on contact info OR buying intent / multi-turn progress
  const ownerChatId = await getOwnerChatId(env);
  const isOwnerGroup = ownerChatId && String(ownerChatId) === String(chatId);
  const senderName = [msg.from?.first_name, msg.from?.last_name].filter(Boolean).join(' ') || 'کاربر تلگرام';
  const senderUser = msg.from?.username ? `@${msg.from.username}` : `ID: ${msg.from?.id || chatId}`;

  if (!isOwnerGroup) {
    const archivedRecord = await saveChatArchiveTurn(env, {
      chatId,
      senderName,
      senderUser,
      userText: cleanUserText,
      aiReply,
      incomingWasVoice,
    });

    if (ownerChatId && containsLeadContact(cleanUserText)) {
      const referenceId = `TG-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
      const lead = {
        referenceId,
        createdAt: new Date().toISOString(),
        source: 'telegram_chat',
        status: 'new',
        managerName: senderName,
        companyName: senderUser,
        teamSize: 'ارسال در چت تلگرام',
        contact: cleanUserText.match(PHONE_RE)?.[0] || cleanUserText.match(EMAIL_RE)?.[0] || senderUser,
        challenge: `${incomingWasVoice ? '[از روی ویس] ' : ''}${cleanUserText}`,
        lang: PERSIAN_CHAR_RE.test(cleanUserText) ? 'fa' : 'en',
      };
      ctx.waitUntil(saveLeadRecord(env, lead));
      ctx.waitUntil(recordSiteStat(env, 'lead'));
      ctx.waitUntil(
        telegramApi(env, 'sendMessage', {
          chat_id: ownerChatId,
          parse_mode: 'HTML',
          text: buildCrmLeadCardText(lead),
          reply_markup: buildCrmInlineKeyboard(referenceId, 'new'),
        }).catch(() => {}),
      );
    } else if (
      ownerChatId &&
      archivedRecord &&
      (BUYING_INTENT_RE.test(cleanUserText) || (archivedRecord.messageCount >= 3 && archivedRecord.messageCount % 3 === 0))
    ) {
      ctx.waitUntil(summarizeAndNotifyOwner(env, ownerChatId, archivedRecord).catch(() => {}));
    }
  }
}

async function syncBotProfileToTelegram(env, siteUrl, webappUrl) {
  const base = (siteUrl || DEFAULT_SITE_URL).replace(/\/$/, '');
  const appUrl = webappUrl || DEFAULT_WEBAPP_URL;
  const shortDesc = `هوشیار سازمانی (مصطفی امیری) | فروشگاه ابزارهای AI و اتوماسیون هوشمند 🌐 ${base}`.slice(0, 120);
  const fullDesc =
    `سلام! من هوش‌آوا هستم؛ دستیار هوشمند صوتی و متنی مجموعه «هوشیار سازمانی» (هوش‌یار سازمانی — مصطفی امیری).\n\n` +
    `🛒 فروشگاه ۳۷+ ابزار هوش مصنوعی: ${base}/shop\n` +
    `⚙️ اتوماسیون و ربات تلگرام کسب‌وکارها (شروع از ۱۸ میلیون): ${base}/pricing\n` +
    `👤 درباره مصطفی امیری و هوشیار سازمانی: ${base}/about\n` +
    `🌐 وب‌سایت رسمی: ${base}`;

  const results = await Promise.allSettled([
    telegramApi(env, 'setMyShortDescription', { short_description: shortDesc }),
    telegramApi(env, 'setMyDescription', { description: fullDesc }),
    telegramApi(env, 'setChatMenuButton', {
      menu_button: {
        type: 'web_app',
        text: 'فروشگاه و خدمات',
        web_app: { url: appUrl },
      },
    }),
  ]);
  const okCount = results.filter((r) => r.status === 'fulfilled' && r.value?.ok !== false).length;
  return { base, appUrl, okCount };
}

async function ensureBotProfileSynced(env, siteUrl, webappUrl) {
  if (!env.BOT_STATE) return;
  const targetSig = `v4|${(siteUrl || DEFAULT_SITE_URL).replace(/\/$/, '')}|${webappUrl || DEFAULT_WEBAPP_URL}`;
  const currentSig = await env.BOT_STATE.get('bot:profile_synced_sig');
  if (currentSig === targetSig) return;
  const { okCount } = await syncBotProfileToTelegram(env, siteUrl, webappUrl);
  if (okCount === 3) {
    await env.BOT_STATE.put('bot:profile_synced_sig', targetSig);
  }
}

async function handleOwnerSyncBotProfile(env, chatId, siteUrl, webappUrl) {
  const { base, appUrl, okCount } = await syncBotProfileToTelegram(env, siteUrl, webappUrl);
  if (env.BOT_STATE && okCount === 3) {
    await env.BOT_STATE.put('bot:profile_synced_sig', `v4|${base}|${appUrl}`);
  }
  await telegramApi(env, 'sendMessage', {
    chat_id: chatId,
    parse_mode: 'HTML',
    text:
      `${okCount === 3 ? '✅' : '⚠️'} <b>همگام‌سازی پروفایل و دکمه منوی ربات با دامنه جدید (${okCount}/3):</b>\n\n` +
      `🌐 آدرس بیو و توضیحات: <code>${escapeHtml(base)}</code>\n` +
      `📱 دکمه مینی‌اپلیکیشن: <code>${escapeHtml(appUrl)}</code>`,
  });
}

async function sendOwnerAdminPanel(env, chatId, siteUrl) {
  const base = siteUrl.endsWith('/') ? siteUrl : `${siteUrl}/`;
  await telegramApi(env, 'sendMessage', {
    chat_id: chatId,
    parse_mode: 'HTML',
    text:
      '🛠️ <b>پنل فرماندهی شخصی مصطفی امیری (هوش‌یار سازمانی)</b>\n\n' +
      'از اینجا می‌تونی با یک کلیک یا یک خط دستور <code>/post موضوع یا لینک</code> (یا حتی ویس!) بلافاصله مقاله جدید با عکس اختصاصی روی سایت منتشر کنی، یا آمار و سرنخ‌ها رو ببینی 👇',
    reply_markup: {
      inline_keyboard: [
        [{ text: '📝 ساخت پست جدید با موضوع یا منبع دلخواه', callback_data: 'admin:post_custom' }],
        [
          { text: '⚡ پست فوری (کسب‌وکار)', callback_data: 'admin:post_morning' },
          { text: '🎬 پست فوری (یوتیوب/اینستا)', callback_data: 'admin:post_evening' },
        ],
        [
          { text: '🛒 سفارش‌های فروشگاه', callback_data: 'admin:orders' },
          { text: '💳 تنظیمات پرداخت', callback_data: 'admin:paymentinfo' },
          { text: '🔄 سینک بیو ربات', callback_data: 'admin:syncbot' },
        ],
        [
          { text: '📋 سرنخ‌ها', callback_data: 'admin:leads' },
          { text: '📊 آمار امروز', callback_data: 'admin:stats' },
          { text: '💬 چت‌ها', callback_data: 'admin:chats' },
        ],
        [
          { text: '🛍️ فروشگاه سایت ↗', url: `${base}shop` },
          { text: '📰 مجله سایت ↗', url: `${base}blog` },
        ],
      ],
    },
  });
}

async function handleOwnerDispatchPost(env, chatId, { slot = 'custom', customTopic = '' }) {
  const ghToken = await getGhDispatchToken(env);
  if (!ghToken) {
    await telegramApi(env, 'sendMessage', {
      chat_id: chatId,
      parse_mode: 'HTML',
      text:
        '⚠️ <b>توکن اتصال گیت‌هاب هنوز ثبت نشده است.</b>\n' +
        'برای فعال شدن انتشار فوری از تلگرام، کلید دسترسی Actions گیت‌هاب را ثبت کنید تا دستور شما مستقیم اجرا شود.',
    });
    return;
  }

  const cleanTopic = sanitizeText(customTopic, 900);
  const res = await fetch(
    'https://api.github.com/repos/musioamiri123/hooshyar-b2b-landing/actions/workflows/daily-articles.yml/dispatches',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${ghToken}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'Content-Type': 'application/json',
        'User-Agent': 'HooshYar-Telegram-Admin/1.0',
      },
      body: JSON.stringify({
        ref: 'main',
        inputs: {
          slot: cleanTopic ? 'custom' : slot,
          custom_topic: cleanTopic,
        },
      }),
    },
  );

  if (res.status === 204 || res.ok) {
    const label = cleanTopic
      ? `موضوع/منبع شما:\n«${escapeHtml(cleanTopic)}»`
      : slot === 'morning'
        ? 'موضوع خودکار کسب‌وکار و اتوماسیون'
        : 'موضوع خودکار یوتیوب و اینستاگرام';
    await telegramApi(env, 'sendMessage', {
      chat_id: chatId,
      parse_mode: 'HTML',
      text:
        `🚀 <b>دستور ساخت و انتشار مقاله ارسال شد!</b>\n\n` +
        `📝 ${label}\n\n` +
        `⏳ تا حدود ۴۵ ثانیه دیگه مقاله کامل + عکس اختصاصی ساخته و روی سایت منتشر می‌شه و لینکش همینجا براتون میاد ✨`,
    });
  } else {
    const errText = await res.text().catch(() => '');
    let errMsg = '';
    try {
      errMsg = JSON.parse(errText)?.message || '';
    } catch {
      errMsg = errText.slice(0, 140);
    }
    logJson('gh_dispatch_failed', { status: res.status, err: errText.slice(0, 240) });
    const reasonHint =
      res.status === 401
        ? 'توکن گیت‌هاب منقضی یا نامعتبر است.'
        : res.status === 403
          ? 'توکن گیت‌هاب دسترسی <code>Actions: Read and write</code> روی مخزن <code>hooshyar-b2b-landing</code> ندارد.'
          : res.status === 422
            ? 'ورودی یا شاخه ورک‌فلو توسط گیت‌هاب پذیرفته نشد.'
            : 'لطفاً دسترسی <code>Actions: Read and write</code> توکن را بررسی کنید.';
    await telegramApi(env, 'sendMessage', {
      chat_id: chatId,
      parse_mode: 'HTML',
      text:
        `❌ خطا در ارسال دستور به گیت‌هاب (کد ${res.status}).\n` +
        `${reasonHint}` +
        (errMsg ? `\n<code>${escapeHtml(errMsg)}</code>` : ''),
    });
  }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const corsHeaders = getCorsHeaders(request, env);

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });

    if (url.pathname === '/health' && request.method === 'GET') {
      const [ownerChatId, botToken, voiceCfg, ghToken, pd, deliveryChannelId, zibalBridge] = await Promise.all([
        getOwnerChatId(env),
        getBotToken(env),
        getVoiceProviderConfig(env),
        getGhDispatchToken(env),
        getPaymentDetails(env),
        getDeliveryChannelId(env),
        getZibalBridgeConfig(env, getSecretFromEnvOrKv),
      ]);
      let channelWebhookReady = false;
      if (botToken && env.BOT_STATE) {
        const synced = await env.BOT_STATE.get('webhook:channels_enabled_v1').catch(() => '');
        if (synced === '1') {
          channelWebhookReady = true;
        } else {
          try {
            const secretToken = await getWebhookSecret(env);
            await telegramApi(env, 'setWebhook', {
              url: `${url.origin}/telegram/webhook`,
              ...(secretToken ? { secret_token: secretToken } : {}),
              allowed_updates: ['message', 'callback_query', 'channel_post'],
            });
            await env.BOT_STATE.put('webhook:channels_enabled_v1', '1');
            channelWebhookReady = true;
          } catch (err) {
            logJson('webhook_channel_sync_err', { error: String(err?.message || err) });
          }
        }
      }
      return jsonResponse(
        {
          ok: true,
          service: 'hooshyar-telegram-bot',
          bot: `@${env.BOT_USERNAME || 'hoshyar_helpbot'}`,
          webappUrl: env.WEBAPP_URL || DEFAULT_WEBAPP_URL,
          aiModel: voiceCfg.provider === 'gemini' ? 'gemini-3.5-flash-lite' : env.PRIMARY_AI_MODEL || '@cf/google/gemma-4-26b-a4b-it',
          telegramConfigured: Boolean(botToken),
          ownerConfigured: Boolean(ownerChatId),
          channelWebhookReady,
          voiceSttPrimary: voiceCfg.provider === 'gemini' ? 'gemini-transcribe-1' : 'whisper-large-v3-turbo',
          voiceTtsConfigured: voiceCfg.provider !== 'none',
          voiceProvider: voiceCfg.provider,
          persianDiacritization: voiceCfg.provider === 'gemini',
          miniCrmEnabled: true,
          liveVoiceDemoEnabled: voiceCfg.provider !== 'none',
          adminPostDispatchReady: Boolean(ghToken),
          shopCheckoutFlowReady: true,
          shopZibalBridgeConfigured: Boolean(zibalBridge.url && zibalBridge.secret),
          cryptoMinUsd: CRYPTO_MIN_USD,
          paymentDetailsConfigured: {
            zibalBridge: Boolean(zibalBridge.url && zibalBridge.secret),
            card: Boolean(pd.cardNumber),
            cardHolder: Boolean(pd.cardHolder),
            usdtBep20: Boolean(pd.usdtBep20),
            usdtErc20: Boolean(pd.usdtErc20),
            usdc: Boolean(pd.usdc),
            deliveryChannel: Boolean(deliveryChannelId),
          },
          dailyTtsLimits: { telegram: TG_DAILY_TTS_LIMIT, webLiveDemo: WEB_LIVE_DAILY_VOICE_LIMIT },
        },
        200,
        corsHeaders,
      );
    }

    if (url.pathname === '/api/pay/zibal/create' && request.method === 'POST') {
      if (env.ENABLE_ZIBAL_CHECKOUT !== 'true') {
        return jsonResponse({ ok: false, error: 'checkout_paused', message: 'درگاه مستقیم موقتاً غیرفعال است. از صفحه محصول در جت خرید کنید.' }, 409, corsHeaders);
      }
      return handleZibalCreateApi(request, env, ctx, corsHeaders, {
        MAX_BODY_BYTES,
        DEFAULT_SITE_URL,
        jsonResponse,
        sanitizeText,
        logJson,
        getSecretFromEnvOrKv,
        getOwnerChatId,
        getShopCatalog,
        saveShopOrderRecord,
        recordSiteStat,
        telegramApi,
        buildShopOrderOwnerText,
        buildShopOrderOwnerKeyboard,
      });
    }

    if (url.pathname === '/api/pay/zibal/webhook' && request.method === 'POST') {
      return handleZibalWebhookApi(request, env, ctx, {
        jsonResponse,
        sanitizeText,
        timingSafeEqualStr,
        logJson,
        getSecretFromEnvOrKv,
        getOwnerChatId,
        saveShopOrderRecord,
        telegramApi,
        buildShopOrderOwnerText,
        buildShopOrderOwnerKeyboard,
      });
    }

    if (url.pathname === '/api/pay/zibal/status' && request.method === 'GET') {
      return handleZibalStatusApi(request, env, ctx, corsHeaders, {
        jsonResponse,
        sanitizeText,
        logJson,
        getSecretFromEnvOrKv,
        getOwnerChatId,
        saveShopOrderRecord,
        telegramApi,
        buildShopOrderOwnerText,
        buildShopOrderOwnerKeyboard,
      });
    }

    if (url.pathname === '/api/pay/zibal/return' && request.method === 'GET') {
      return handleZibalReturnApi(request, env, ctx, {
        DEFAULT_SITE_URL,
        sanitizeText,
        logJson,
        getSecretFromEnvOrKv,
        getOwnerChatId,
        saveShopOrderRecord,
        telegramApi,
        buildShopOrderOwnerText,
        buildShopOrderOwnerKeyboard,
      });
    }

    if (url.pathname === '/api/consultation' && request.method === 'POST') {
      return handleConsultation(request, env, ctx, corsHeaders);
    }

    if (url.pathname === '/api/shop-order' && request.method === 'POST') {
      return handleShopOrderApi(request, env, ctx, corsHeaders);
    }

    if (url.pathname === '/api/job-advisor' && request.method === 'POST') {
      return handleJobAdvisorApi(request, env, ctx, corsHeaders);
    }

    if (url.pathname === '/api/live-greeting' && request.method === 'GET') {
      return handleLiveGreeting(request, env, corsHeaders);
    }

    if (url.pathname === '/api/live-voice' && request.method === 'POST') {
      return handleLiveVoiceTurn(request, env, ctx, corsHeaders);
    }

    if (url.pathname === '/api/track' && request.method === 'POST') {
      try {
        const body = await request.json().catch(() => ({}));
        ctx.waitUntil(recordSiteStat(env, 'view', body?.page || 'home'));
      } catch {}
      return jsonResponse({ ok: true }, 200, corsHeaders);
    }

    if (url.pathname === '/api/generate-cover' && request.method === 'POST') {
      const expected = await getSecretFromEnvOrKv(env, 'BLOG_IMAGE_SECRET', 'secret:blog_image_key');
      const provided = request.headers.get('X-Blog-Secret') || '';
      if (!expected || !(await timingSafeEqualStr(provided, expected))) {
        return jsonResponse({ ok: false, error: 'unauthorized' }, 401, corsHeaders);
      }
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ ok: false, error: 'invalid_json' }, 400, corsHeaders);
      }
      const prompt = sanitizeText(body?.prompt, 1200);
      if (!prompt) return jsonResponse({ ok: false, error: 'missing_prompt' }, 400, corsHeaders);
      try {
        const out = await env.AI.run('@cf/black-forest-labs/flux-1-schnell', {
          prompt,
          steps: 6,
        });
        if (!out?.image) return jsonResponse({ ok: false, error: 'empty_image' }, 502, corsHeaders);
        return jsonResponse({ ok: true, imageBase64: out.image, mimeType: 'image/jpeg' }, 200, corsHeaders);
      } catch (err) {
        logJson('flux_cover_error', { error: String(err?.message || err) });
        return jsonResponse({ ok: false, error: 'ai_generation_failed' }, 502, corsHeaders);
      }
    }

    if (url.pathname === '/api/notify-post-published' && request.method === 'POST') {
      const expected = await getSecretFromEnvOrKv(env, 'BLOG_IMAGE_SECRET', 'secret:blog_image_key');
      const provided = request.headers.get('X-Blog-Secret') || '';
      if (!expected || !(await timingSafeEqualStr(provided, expected))) {
        return jsonResponse({ ok: false, error: 'unauthorized' }, 401, corsHeaders);
      }
      const ownerChatId = await getOwnerChatId(env);
      if (!ownerChatId) return jsonResponse({ ok: true, skipped: 'no_owner' }, 200, corsHeaders);
      const body = await request.json().catch(() => ({}));
      const title = sanitizeText(body?.title, 220);
      const category = sanitizeText(body?.category, 80);
      const persianDate = sanitizeText(body?.persianDate, 60);
      const postUrl = sanitizeText(body?.url, 400);
      const blogUrl = sanitizeText(body?.blogUrl, 400) || `${DEFAULT_SITE_URL}blog`;
      if (title && postUrl) {
        await telegramApi(env, 'sendMessage', {
          chat_id: ownerChatId,
          parse_mode: 'HTML',
          text:
            `✅ <b>مقاله جدید با عکس اختصاصی روی سایت منتشر شد!</b>\n\n` +
            `📌 <b>${escapeHtml(title)}</b>\n` +
            `🏷️ ${escapeHtml(category || 'هوش‌یار سازمانی')} · ${escapeHtml(persianDate || '')}\n\n` +
            `🔗 ${escapeHtml(postUrl)}`,
          reply_markup: {
            inline_keyboard: [
              [{ text: '📄 مشاهده مقاله جدید ↗', url: postUrl }],
              [
                { text: '📰 همه مقاله‌ها ↗', url: blogUrl },
                { text: '📝 ساخت پست بعدی', callback_data: 'admin:post_custom' },
              ],
            ],
          },
        }).catch(() => {});
      }
      return jsonResponse({ ok: true }, 200, corsHeaders);
    }

    if (url.pathname === '/api/notify-price-sync' && request.method === 'POST') {
      const expected = await getSecretFromEnvOrKv(env, 'BLOG_IMAGE_SECRET', 'secret:blog_image_key');
      const provided = request.headers.get('X-Blog-Secret') || '';
      if (!expected || !(await timingSafeEqualStr(provided, expected))) {
        return jsonResponse({ ok: false, error: 'unauthorized' }, 401, corsHeaders);
      }
      // Flush in-memory shop catalog cache so Telegram bot immediately reflects live prices
      SHOP_CATALOG_CACHE = { ts: 0, data: null };

      const ownerChatId = await getOwnerChatId(env);
      if (!ownerChatId) return jsonResponse({ ok: true, skipped: 'no_owner' }, 200, corsHeaders);

      const body = await request.json().catch(() => ({}));
      const siteBase = (env.SITE_URL || DEFAULT_SITE_URL).replace(/\/$/, '');
      const usdOld = Number(body?.usdRateOld) || 0;
      const usdNew = Number(body?.usdRateNew) || 0;
      const changedPlansCount = Number(body?.changedPlansCount) || 0;
      const matchedProducts = Number(body?.matchedProducts) || 37;
      const persianDate = sanitizeText(body?.persianDate, 60);
      const topChanges = Array.isArray(body?.topChanges) ? body.topChanges.slice(0, 6) : [];

      const rateLine =
        usdOld && usdNew && usdOld !== usdNew
          ? `💵 نرخ دلار: <b>${formatTomanFa(usdOld)}</b> ⬅️ <b>${formatTomanFa(usdNew)}</b>`
          : `💵 نرخ دلار: <b>${formatTomanFa(usdNew || usdOld)}</b> (بدون تغییر)`;

      const diffLines = topChanges.length
        ? `\n\n📌 <b>نمونه تغییرات قیمت:</b>\n` +
          topChanges
            .map(
              (c) =>
                `• ${escapeHtml(c.brand || c.slug)} (${escapeHtml(c.planName || c.planId)}): ${formatTomanFa(c.oldToman)} ⬅️ <b>${formatTomanFa(c.newToman)}</b>`,
            )
            .join('\n')
        : '';

      const header =
        changedPlansCount > 0 || (usdOld && usdNew && usdOld !== usdNew)
          ? `🔄 <b>به‌روزرسانی خودکار روزانه قیمت‌های فروشگاه انجام شد!</b>`
          : `✅ <b>بررسی روزانه قیمت‌های فروشگاه انجام شد (همه قیمت‌ها به‌روز بودند)</b>`;

      await telegramApi(env, 'sendMessage', {
        chat_id: ownerChatId,
        parse_mode: 'HTML',
        text:
          `${header}\n` +
          `📅 ${escapeHtml(persianDate || todayKey())}\n\n` +
          `${rateLine}\n` +
          `📦 محصولات بررسی‌شده: <b>${matchedProducts}</b> · پلن‌های تغییرکرده: <b>${changedPlansCount}</b>` +
          `\nتغییر مشخصات: ${Number(body.detailsChanged || 0)} · جدید: ${Number(body.added || 0)} · خارج از فهرست: ${Number(body.removed || 0)} · تغییر موجودی: ${Number(body.stockChangedCount || 0)}` +
          `${diffLines}`,
        reply_markup: {
          inline_keyboard: [
            [{ text: '🛒 مشاهده فروشگاه زنده ↗', url: `${siteBase}/shop` }],
          ],
        },
      }).catch(() => {});

      return jsonResponse({ ok: true, cacheFlushed: true }, 200, corsHeaders);
    }

    if (url.pathname === '/api/admin/payment-config' && request.method === 'POST') {
      const expected = await getSecretFromEnvOrKv(env, 'BLOG_IMAGE_SECRET', 'secret:blog_image_key');
      const provided = request.headers.get('X-Blog-Secret') || '';
      if (!expected || !(await timingSafeEqualStr(provided, expected))) {
        return jsonResponse({ ok: false, error: 'unauthorized' }, 401, corsHeaders);
      }
      const body = await request.json().catch(() => ({}));
      const saved = await savePaymentDetails(env, {
        cardNumber: body?.cardNumber,
        cardHolder: body?.cardHolder,
        usdtBep20: body?.usdtBep20,
        usdtErc20: body?.usdtErc20,
        usdc: body?.usdc,
      });
      if (body?.deliveryChannelId !== undefined && env.BOT_STATE) {
        const ch = sanitizeText(body.deliveryChannelId, 60);
        if (ch) await env.BOT_STATE.put('config:delivery_channel_id', ch);
        else await env.BOT_STATE.delete('config:delivery_channel_id');
      }
      return jsonResponse(
        {
          ok: true,
          configured: {
            card: Boolean(saved.cardNumber),
            cardHolder: Boolean(saved.cardHolder),
            usdtBep20: Boolean(saved.usdtBep20),
            usdtErc20: Boolean(saved.usdtErc20),
            usdc: Boolean(saved.usdc),
          },
        },
        200,
        corsHeaders,
      );
    }

    if (url.pathname === '/telegram/webhook' && request.method === 'POST') {
      const expectedSecret = await getWebhookSecret(env);
      if (expectedSecret) {
        const provided = request.headers.get('X-Telegram-Bot-Api-Secret-Token') || '';
        if (!(await timingSafeEqualStr(provided, expectedSecret))) {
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
