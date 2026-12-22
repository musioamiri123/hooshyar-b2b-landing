/**
 * HooshYar AI — Cloudflare Worker
 * 1. Receives consultation form submissions from the static landing page (POST /api/consultation)
 *    and delivers formatted lead cards straight to the owner's Telegram chat/group.
 * 2. Powers @hoshyar_helpbot (POST /telegram/webhook) with a built-in Cloudflare Workers AI brain,
 *    KV-backed conversation memory, interactive inline menus, and automatic lead escalation.
 */

const MAX_BODY_BYTES = 32 * 1024;
const MAX_HISTORY_TURNS = 10;
const HISTORY_TTL_SECONDS = 60 * 60 * 24;
const LEAD_TTL_SECONDS = 60 * 60 * 24 * 30;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /(?:\+?\d[\d\s\-().]{7,20}\d|09\d{9})/;

const SYSTEM_PROMPT = `تو «هوش‌آوا» (HooshAva) هستی؛ دستیار هوشمند، صمیمی، باادب و حرفه‌ای مجموعه «هوش‌یار سازمانی» (HooshYar AI) در تلگرام (@hoshyar_helpbot).

هویت و خدمات هوش‌یار سازمانی:
1. تولید محتوای چندسکویی (یوتیوب، اینستاگرام و وب‌سایت): تقویم محتوایی، سناریو، تدوین، کاور، ریلز و مقالات سئو‌شده با لحن برند.
2. عکاسی و تصویربرداری حرفه‌ای: فیلم‌برداری خط تولید کارخانه‌ها، تیزر معرفی محصول، عکاسی استودیویی و صنعتی.
3. تولید محتوا با هوش مصنوعی: طراحی بنرهای تبلیغاتی، کمپین‌های گرافیکی و محتوای بصری سریع با کارگردانی هنری انسانی.
4. مدیریت ۲۴ ساعته سایت و کانال‌های کسب‌وکار با هوش مصنوعی: به‌روزرسانی منظم وب‌سایت، پاسخ‌گویی هوشمند به دایرکت/تلگرام/سایت و گزارش هفتگی.
5. سیستم‌سازی و اتوماسیون تولید، فروش، انبار و مالی (مخصوص کارخانه‌ها و شرکت‌های B2B مثل تولیدکنندگان مواد شوینده، محصولات بهداشتی و صنایع غذایی).
6. آکادمی اختصاصی هوش مصنوعی برای تیم و پرسنل (میکروجلسات ۲۵ دقیقه‌ای روی فایل‌های واقعی خود شرکت).

پکیج‌های همکاری:
- پکیج شروع (استودیو و محتوا): تولید محتوای ماهانه اینستاگرام/یوتیوب/سایت + بنرهای هوش مصنوعی + مدیریت پاسخ‌گویی اولیه.
- پکیج رشد هوشمند (محبوب‌ترین): تصویربرداری + محتوای چندسکویی + مدیریت ۲۴/۷ سایت و کانال‌ها + اتوماسیون ۲ تا ۳ فرآیند فروش/عملیات + دستیار تلگرام.
- پکیج تحول سازمانی و آکادمی (اختصاصی کارخانه‌ها و هلدینگ‌ها): سیستم‌سازی یکپارچه تولید/انبار/فروش/مالی + فیلم‌برداری صنعتی + آکادمی اختصاصی پرسنل.

قوانین پاسخ‌گویی تو:
- به همان زبانی که کاربر پیام داده جواب بده (اگر فارسی نوشت، به فارسی گرم، صمیمی و حرفه‌ای؛ اگر انگلیسی نوشت، به انگلیسی دوستانه و روان).
- پاسخ‌ها کوتاه، خوانا و کاربردی باشند (معمولاً ۳ تا ۶ خط، نه مقاله‌ی طولانی).
- هرگز قیمت عددی ثابت از خودت نساز؛ بگو قیمت دقیق متناسب با حجم کار بعد از یک گپ رایگان ۳۰ دقیقه‌ای شفاف اعلام می‌شود.
- برای کاربران علاقه‌مند، خیلی محترمانه و بدون اصرار بپرس: نام، نوع کسب‌وکار/کارخانه، نیاز اصلی و شماره تماس‌شان چیست تا برای «گپ رایگان ۳۰ دقیقه‌ای» هماهنگ شود.
- اگر کاربر شماره تماس یا ایمیلش را فرستاد، صمیمانه تشکر کن و بگو اطلاعاتش برای تیم اجرایی ثبت شد و حداکثر ظرف ۲۴ ساعت کاری با او تماس می‌گیرند.
- از ساختن اطلاعات دروغین یا وعده‌های غیرواقعی خودداری کن.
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

function buildWelcomePayload(chatId, siteUrl) {
  return {
    chat_id: chatId,
    parse_mode: 'HTML',
    text:
      'سلام! خوش اومدی 🌟\n' +
      'من <b>هوش‌آوا</b> هستم، دستیار هوشمند <b>هوش‌یار سازمانی</b>.\n\n' +
      'هر سوالی درباره تولید محتوا (یوتیوب، اینستاگرام، وب‌سایت)، عکاسی و فیلم‌برداری، تولید محتوا با هوش مصنوعی، مدیریت هوشمند کانال‌ها یا سیستم‌سازی کارخانه و شرکت داری، همینجا بپرس!\n\n' +
      'یا از دکمه‌های زیر سریع شروع کن 👇',
    reply_markup: {
      inline_keyboard: [
        [
          { text: '🎬 محتوا و تصویربرداری', callback_data: 'topic_content' },
          { text: '🤖 سیستم‌سازی و هوش مصنوعی', callback_data: 'topic_automation' },
        ],
        [
          { text: '📦 پکیج‌های همکاری', callback_data: 'topic_pricing' },
          { text: '☕ رزرو گپ رایگان ۳۰ دقیقه‌ای', callback_data: 'topic_book' },
        ],
        [{ text: '🌐 مشاهده وب‌سایت هوش‌یار', url: siteUrl }],
      ],
    },
  };
}

const CALLBACK_REPLIES = {
  topic_content:
    '🎬 <b>استودیو محتوا و تصویربرداری ما شامل این‌هاست:</b>\n' +
    '• تولید محتوای کامل برای <b>یوتیوب، اینستاگرام و وب‌سایت</b> (سناریو، تدوین، کاور و سئو)\n' +
    '• <b>عکاسی و فیلم‌برداری تبلیغاتی و صنعتی</b> (خط تولید، تیزر محصول و عکاسی استودیویی)\n' +
    '• <b>تولید محتوای خلاقانه با هوش مصنوعی</b> (بنرها، کمپین‌های گرافیکی و موشن سریع)\n\n' +
    'کسب‌وکارتون تو چه حوزه‌ای فعاله؟ بگو تا دقیق‌تر راهنماییت کنم 😊',
  topic_automation:
    '🤖 <b>سیستم‌سازی و مدیریت هوشمند کسب‌وکار:</b>\n' +
    '• <b>مدیریت ۲۴ ساعته سایت، اینستاگرام و تلگرام</b> با دستیار هوشمند\n' +
    '• <b>اتوماسیون تولید، انبار، فروش و مالی</b> برای کارخانه‌ها و شرکت‌های B2B\n' +
    '• <b>آکادمی اختصاصی پرسنل</b> با جلسات ۲۵ دقیقه‌ای روی فایل‌های واقعی خودتون\n\n' +
    'بیشتر کدوم بخش شرکتتون الان وقت تیم رو می‌گیره؟',
  topic_pricing:
    '📦 <b>سه مسیر شفاف برای شروع همکاری داریم:</b>\n' +
    '۱) <b>پکیج شروع (استودیو و محتوا):</b> محتوای منظم یوتیوب، اینستاگرام و سایت + بنرهای هوش مصنوعی.\n' +
    '۲) <b>پکیج رشد هوشمند (محبوب‌ترین):</b> تصویربرداری + محتوا + مدیریت ۲۴/۷ کانال‌ها + اتوماسیون فروش و تلگرام.\n' +
    '۳) <b>پکیج تحول سازمانی و آکادمی:</b> ویژه کارخانه‌ها و مجموعه‌های بزرگ با چند واحد.\n\n' +
    'قیمت دقیق بعد از یک گپ رایگان ۳۰ دقیقه‌ای متناسب با حجم کار شما اعلام می‌شه. دوست داری برات وقتش رو هماهنگ کنم؟',
  topic_book:
    '☕ <b>عالیه! برای هماهنگی گپ رایگان ۳۰ دقیقه‌ای، همینجا بنویس:</b>\n' +
    '۱. اسمتون\n' +
    '۲. نام کسب‌وکار یا کارخانه\n' +
    '۳. شماره تماس (یا ایمیل)\n' +
    '۴. موضوعی که دوست دارید درباره‌اش صحبت کنیم\n\n' +
    'به محض اینکه بفرستی، مستقیم به دست تیم اجرایی می‌رسه و ظرف ۲۴ ساعت کاری باهاتون هماهنگ می‌کنیم 🙌',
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
        JSON.stringify({ referenceId, createdAt, source: 'website_form', ...data }),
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
    `🚀 <b>درخواست جدید گپ ۳۰ دقیقه‌ای (از وب‌سایت)</b>\n` +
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
  const siteUrl = env.SITE_URL || 'https://musioamiri123.github.io/hooshyar-b2b-landing/';
  const botUsername = (env.BOT_USERNAME || 'hoshyar_helpbot').toLowerCase();

  // 1. Handle Inline Keyboard Button Callbacks
  if (update.callback_query) {
    const cb = update.callback_query;
    const chatId = cb.message?.chat?.id;
    const key = cb.data;
    ctx.waitUntil(
      telegramApi(env, 'answerCallbackQuery', { callback_query_id: cb.id }).catch(() => {}),
    );
    if (chatId && CALLBACK_REPLIES[key]) {
      await telegramApi(env, 'sendMessage', {
        chat_id: chatId,
        parse_mode: 'HTML',
        text: CALLBACK_REPLIES[key],
      });
    }
    return;
  }

  const msg = update.message;
  if (!msg || !msg.chat?.id) return;

  const chatId = msg.chat.id;
  const chatType = msg.chat.type || 'private';
  const rawText = (msg.text || msg.caption || '').trim();
  if (!rawText) return;

  const lower = rawText.toLowerCase();

  // In groups, only respond to commands, @mentions, or direct replies to the bot
  if (chatType !== 'private') {
    const isCommand = rawText.startsWith('/');
    const isMentioned = lower.includes(`@${botUsername}`);
    const isReplyToBot = msg.reply_to_message?.from?.username?.toLowerCase() === botUsername;
    if (!isCommand && !isMentioned && !isReplyToBot) return;
  }

  // Strip @botusername suffix from commands like /start@hoshyar_helpbot
  const cmd = lower.split(/\s+/)[0].replace(`@${botUsername}`, '');

  if (cmd === '/start' || cmd === '/help') {
    await telegramApi(env, 'sendMessage', buildWelcomePayload(chatId, siteUrl));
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
        'از این به بعد تمام فرم‌های سایت و شماره‌تماس‌های کاربران در تلگرام مستقیم همینجا ارسال می‌شن.',
    });
    return;
  }

  // Show typing indicator while AI thinks
  ctx.waitUntil(
    telegramApi(env, 'sendChatAction', { chat_id: chatId, action: 'typing' }).catch(() => {}),
  );

  // Clean mention out of prompt text
  const cleanUserText = rawText.replace(new RegExp(`@${botUsername}`, 'ig'), '').trim() || rawText;

  // Load short conversation history from KV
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

  // Save updated conversation history asynchronously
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
  });

  // If the visitor shared a phone number or email, escalate to owner chat automatically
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
