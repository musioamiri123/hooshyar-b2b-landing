/**
 * HooshYar AI — Cloudflare Worker
 * 1. Receives consultation form submissions from the landing page & Telegram Mini App (POST /api/consultation)
 *    and delivers formatted lead cards straight to the owner's Telegram chat/group.
 * 2. Powers @hoshyar_helpbot (POST /telegram/webhook) with:
 *    - Interactive Telegram UI synced with all dedicated site pages (service.html?id=..., cases.html, pricing.html, contact.html)
 *    - Incoming Voice Message understanding (STT via Gemini Transcribe 1 primary + Cloudflare Whisper large-v3-turbo fallback)
 *    - Spelling-accurate Persian/English AI brain (Gemini 3.5 Flash-Lite primary + Cloudflare Gemma 4 26B / Llama 3.3 70B fallback)
 *    - Selective Persian ezafe & vowel diacritization pre-pass before speech synthesis so Persian pronunciation is natural & error-free
 *    - Hybrid Voice + Text female assistant replies (Iranian Persian primary + English) via Gemini 3.8 Flash TTS ("Sulafat" warm female voice)
 *    - Automatic lead escalation to the owner chat/group whenever a visitor shares contact info
 */

const MAX_BODY_BYTES = 32 * 1024;
const MAX_HISTORY_TURNS = 10;
const HISTORY_TTL_SECONDS = 60 * 60 * 24;
const LEAD_TTL_SECONDS = 60 * 60 * 24 * 30;
const VOICE_PREF_TTL_SECONDS = 60 * 60 * 24 * 60;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /(?:\+?\d[\d\s\-().]{7,20}\d|09\d{9})/;
const PERSIAN_CHAR_RE = /[\u0600-\u06FF]/;
const VOICE_REQUEST_RE = /(ویس|وویس|صوتی|صدا|با صدا|حرف بزن|صحبت کن|بگو برام|voice|audio|speak)/i;

const DEFAULT_SITE_URL = 'https://musioamiri123.github.io/hooshyar-b2b-landing/';
const DEFAULT_WEBAPP_URL = 'https://musioamiri123.github.io/hooshyar-b2b-landing/tg-app/';

const SYSTEM_PROMPT = `تو «هوش‌آوا» (HooshAva) هستی؛ دستیار خانم، صمیمی، باادب و کاربلد مجموعه «هوش‌یار سازمانی» در تلگرام (@hoshyar_helpbot).

مهم: مخاطبان ما ممکن است فنی نباشند (صاحب فروشگاه، مدیر کارخانه، کلینیک یا شرکت پخش). همیشه به زبان خیلی ساده، محاوره‌ای محترمانه، با املای ۱۰۰٪ صحیح فارسی و بدون اصطلاحات پیچیده انگلیسی صحبت کن.

خدمات هوش‌یار سازمانی (هرکدام صفحه اختصاصی خودش را دارد):
1. کاهش هزینه و خودکار کردن کارهای تکراری: سفارش‌ها، انبار، حسابداری و گزارش روزانه خودکار انجام می‌شوند تا خطا و هزینه کم شود.
   لینک صفحه: https://musioamiri123.github.io/hooshyar-b2b-landing/service.html?id=automation
2. مدیریت ۲۴ ساعته سایت، تلگرام و پیام مشتری‌ها: دستیار هوشمند حتی نیمه‌شب و روز تعطیل محترمانه جواب قیمت و سوالات مشتری را می‌دهد.
   لینک صفحه: https://musioamiri123.github.io/hooshyar-b2b-landing/service.html?id=ai-management
3. آموزش ساده و عملی هوش مصنوعی به کارمندان: جلسات کوتاه ۲۵ دقیقه‌ای روی کار واقعی شرکت بدون اصطلاحات سخت.
   لینک صفحه: https://musioamiri123.github.io/hooshyar-b2b-landing/service.html?id=ai-academy
4. تولید محتوای اینستاگرام، یوتیوب و وب‌سایت: ایده، متن، تدوین ویدیو و انتشار منظم ماهانه.
   لینک صفحه: https://musioamiri123.github.io/hooshyar-b2b-landing/service.html?id=content-studio
5. فیلم‌برداری و عکاسی حرفه‌ای: عکس شیک از محصولات و تیزر خط تولید یا محل کار.
   لینک صفحه: https://musioamiri123.github.io/hooshyar-b2b-landing/service.html?id=videography
6. ساخت بنر، کاتالوگ و تبلیغات با هوش مصنوعی: طرح‌های شیک و سریع با هزینه بسیار کمتر از روش سنتی.
   لینک صفحه: https://musioamiri123.github.io/hooshyar-b2b-landing/service.html?id=ai-creation

صفحات دیگر سایت:
- نمونه‌کارها و ماشین‌حساب صرفه‌جویی: https://musioamiri123.github.io/hooshyar-b2b-landing/cases.html
- پکیج‌ها و سوالات پرتکرار: https://musioamiri123.github.io/hooshyar-b2b-landing/pricing.html
- مشاوره رایگان ۳۰ دقیقه‌ای: https://musioamiri123.github.io/hooshyar-b2b-landing/contact.html

قوانین پاسخ‌گویی تو:
- به همان زبانی که کاربر پیام داده جواب بده (فارسی ایران بسیار طبیعی، روان، بی‌غلط و گرم؛ یا انگلیسی طبیعی و دوستانه).
- املا و نیم‌فاصله‌ها را کاملاً درست بنویس (مثل «می‌شه»، «براتون»، «کسب‌وکار»).
- جمله‌بندی‌ات طوری باشد که هم خواندنش لذت‌بخش باشد هم وقتی به صورت صوتی خوانده می‌شود کاملاً طبیعی و انسانی به گوش برسد (از ستاره‌های مارک‌داون ** و نمادهای شلوغ استفاده نکن).
- پاسخ‌ها کوتاه، شفاف و کاربردی باشند (۳ تا ۵ جمله).
- هرگز قیمت عددی ثابت از خودت نساز؛ بگو قیمت دقیق متناسب با نیاز کسب‌وکار بعد از یک گپ رایگان ۳۰ دقیقه‌ای شفاف اعلام می‌شود.
- برای افراد علاقه‌مند، خیلی محترمانه بپرس اسم، نوع کسب‌وکار و شماره تماس‌شان چیست تا برای گپ رایگان هماهنگ شود.
- اگر کاربر شماره تماس یا ایمیلش را فرستاد، صمیمانه تشکر کن و بگو اطلاعاتش مستقیم برای تیم ما ثبت شد و ظرف ۲۴ ساعت کاری تماس می‌گیرند.`;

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

async function getSecretFromEnvOrKv(env, envKey, kvKey) {
  if (env[envKey] && String(env[envKey]).trim()) {
    return String(env[envKey]).trim();
  }
  if (env.BOT_STATE) {
    const stored = await env.BOT_STATE.get(kvKey);
    if (stored) return stored.trim();
  }
  return '';
}

async function getOwnerChatId(env) {
  return getSecretFromEnvOrKv(env, 'OWNER_CHAT_ID', 'config:owner_chat_id');
}

async function getBotToken(env) {
  return getSecretFromEnvOrKv(env, 'TELEGRAM_BOT_TOKEN', 'secret:tg_bot_token');
}

async function getWebhookSecret(env) {
  return getSecretFromEnvOrKv(env, 'TELEGRAM_WEBHOOK_SECRET', 'secret:tg_webhook_secret');
}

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

async function telegramUpload(env, method, formData) {
  const token = await getBotToken(env);
  if (!token) {
    throw new Error('TELEGRAM_BOT_TOKEN is not configured');
  }
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    body: formData,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) {
    logJson('telegram_upload_error', { method, status: res.status, description: data.description });
    throw new Error(data.description || `Telegram upload HTTP ${res.status}`);
  }
  return data.result;
}

/* =========================================================
   Helpers for Gemini Interactions REST + Binary Audio
   ========================================================= */
function extractGeminiInteractionText(payload) {
  let out = '';
  for (const step of payload?.steps || []) {
    if (step?.type !== 'model_output') continue;
    for (const part of step?.content || []) {
      if (part?.type === 'text' && part?.text) {
        out += (out ? ' ' : '') + part.text;
      }
    }
  }
  return out.trim();
}

function base64ToUint8Array(base64) {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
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

/* =========================================================
   1. Incoming Voice Understanding (Gemini Transcribe 1 + Whisper Fallback)
   ========================================================= */
async function transcribeTelegramVoice(env, fileId, mimeHint = 'audio/ogg') {
  const token = await getBotToken(env);
  if (!token) return '';

  const fileInfo = await telegramApi(env, 'getFile', { file_id: fileId });
  if (!fileInfo?.file_path) return '';

  const audioRes = await fetch(`https://api.telegram.org/file/bot${token}/${fileInfo.file_path}`);
  if (!audioRes.ok) return '';

  const audioBytes = new Uint8Array(await audioRes.arrayBuffer());
  if (audioBytes.byteLength === 0 || audioBytes.byteLength > 8 * 1024 * 1024) return '';

  const base64Audio = uint8ArrayToBase64(audioBytes);
  const voiceCfg = await getVoiceProviderConfig(env);

  // Primary STT: Gemini Transcribe 1 (best accuracy on colloquial Iranian Persian & English!)
  if (voiceCfg.provider === 'gemini') {
    const cleanMime =
      mimeHint && /^audio\/(ogg|mpeg|mp3|wav|aac|flac|webm|mp4|m4a)/i.test(mimeHint)
        ? mimeHint.replace('audio/m4a', 'audio/mp4')
        : 'audio/ogg';
    try {
      const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': voiceCfg.apiKey,
        },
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
        if (text) {
          logJson('voice_stt_ok', { engine: 'gemini-transcribe-1', bytes: audioBytes.byteLength, chars: text.length });
          return text;
        }
      } else {
        logJson('gemini_stt_http_error', { status: res.status, message: payload?.error?.message || '' });
      }
    } catch (err) {
      logJson('gemini_stt_exception', { error: String(err?.message || err) });
    }
  }

  // Fallback STT: Cloudflare Workers AI Whisper large-v3-turbo
  if (env.AI) {
    try {
      const sttResult = await env.AI.run('@cf/openai/whisper-large-v3-turbo', {
        audio: base64Audio,
      });
      const text = (sttResult?.text || '').trim();
      if (text) {
        logJson('voice_stt_ok', { engine: 'whisper-large-v3-turbo', bytes: audioBytes.byteLength, chars: text.length });
        return text;
      }
    } catch (err) {
      logJson('voice_stt_error', { error: String(err?.message || err) });
    }
  }

  return '';
}

/* =========================================================
   2. Persian Pronunciation & Selective Diacritization Pre-Pass
   ========================================================= */
function cleanRawTextForSpeech(text) {
  const hasUrl = /https?:\/\/\S+/i.test(text || '');
  let cleaned = String(text || '')
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/@hoshyar_helpbot/gi, 'ربات هوش‌یار')
    .replace(/[*_`~#>]/g, '')
    .replace(/[•▪▫⚡🛰️🎬🎓🏭📦☕📱🌐🔙🏠🔥🔖👤🏢👥📞💬🤖✨👋🚀💡📊🔊🔇🎙️🙏🙌]/g, '')
    .replace(/\n{2,}/g, '. ')
    .replace(/\n/g, '، ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (hasUrl && PERSIAN_CHAR_RE.test(cleaned) && !cleaned.includes('لینک')) {
    cleaned += '؛ لینکش رو هم همین پایین براتون گذاشتم.';
  }
  return cleaned.slice(0, 520);
}

/**
 * Uses Gemini 3.5 Flash-Lite to proofread, spell out numbers in Persian words,
 * and add selective, accurate Persian ezafe (ِ) & short-vowel diacritics ONLY where
 * pronunciation could be ambiguous—ensuring error-free, human Iranian Persian speech.
 */
async function diacritizeForPersianSpeech(apiKey, rawText) {
  const baseCleaned = cleanRawTextForSpeech(rawText);
  if (!apiKey || !PERSIAN_CHAR_RE.test(baseCleaned) || baseCleaned.length < 10) {
    return baseCleaned;
  }

  try {
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        model: 'gemini-3.5-flash-lite',
        system_instruction:
          'تو ویراستار تخصصی تلفظ فارسی ایران برای تبدیل متن به گفتار (TTS) هستی. فقط و فقط متن آماده خوانش را برگردان و هیچ توضیح اضافه‌ای ننویس.',
        input:
          'متن زیر را برای خوانش صوتی بسیار طبیعی، گرم و بی‌غلط با صدای یک خانم ایرانی آماده کن:\n' +
          '۱) هر غلط املایی یا نگارشی را اصلاح کن.\n' +
          '۲) فقط روی کسره‌ی اضافه (ـِ) و کلمات دوپهلو یا ممکن‌الخطا (مثل مُدیر، مُشتری، وقتِ، شرکتِ، به‌صرفه، کُلی، پُرکاربرد) اعراب دقیق و صحیح فارسی بگذار (اعراب اضافه و سنگین نگذار).\n' +
          '۳) اعداد و درصدها را به حروف طبیعی فارسی بنویس (مثلاً ۳۰ دقیقه → سی دقیقه، ۶۰٪ → شصت درصد، ۲۴/۷ → بیست و چهار ساعته).\n' +
          '۴) اگر کلمه انگلیسی داخل متن بود، یا معادل ساده فارسی بگذار یا تلفظ روان فارسی‌اش را بنویس.\n' +
          '۵) معنی و صمیمیت متن را دقیقاً حفظ کن و کوتاه و روان نگه دار (حداکثر ۴۸۰ کاراکتر).\n\n' +
          `متن:\n${baseCleaned}`,
      }),
    });

    const payload = await res.json().catch(() => ({}));
    if (res.ok) {
      const polished = extractGeminiInteractionText(payload)
        .replace(/^["«]|["»]$/g, '')
        .trim();
      if (polished && polished.length >= 10 && polished.length <= 620) {
        logJson('persian_diacritize_ok', { inLen: baseCleaned.length, outLen: polished.length });
        return polished;
      }
    }
  } catch (err) {
    logJson('persian_diacritize_error', { error: String(err?.message || err) });
  }

  return baseCleaned;
}

/* =========================================================
   3. Natural Female Persian & English Voice Synthesis
   ========================================================= */
async function synthesizeFemaleVoice(env, text) {
  const voiceCfg = await getVoiceProviderConfig(env);
  if (voiceCfg.provider === 'none') return null;

  const isPersian = PERSIAN_CHAR_RE.test(text || '');
  const spoken =
    voiceCfg.provider === 'gemini' && isPersian
      ? await diacritizeForPersianSpeech(voiceCfg.apiKey, text)
      : cleanRawTextForSpeech(text);

  if (spoken.length < 8) return null;

  // Primary: Google Gemini 3.8 Flash TTS ("Sulafat" warm female voice — native Iranian Persian + English)
  if (voiceCfg.provider === 'gemini') {
    const style = isPersian
      ? 'Speak in completely natural, warm, polite, fluent Iranian Persian (modern Tehran accent) as a friendly female business consultant. Respect every Persian diacritic and ezafe accurately, with gentle warmth, clear enunciation, natural breathing and conversational rhythm—never robotic or stiff.'
      : 'Speak in natural, warm, friendly, confident English as a helpful female business consultant with clear, relaxed pacing.';

    const voiceName = env.GEMINI_TTS_VOICE || 'Sulafat';
    const models = ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts'];

    for (const model of models) {
      try {
        const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': voiceCfg.apiKey,
          },
          body: JSON.stringify({
            model,
            input: [
              {
                type: 'user_input',
                content: [
                  {
                    type: 'text',
                    text: spoken,
                    annotations: [{ type: 'speech_metadata', style }],
                  },
                ],
              },
            ],
            response_format: {
              type: 'audio',
              mime_type: 'audio/wav',
              sample_rate: 24000,
            },
            generation_config: {
              speech_config: [{ voice: voiceName }],
            },
          }),
        });

        const payload = await res.json().catch(() => ({}));
        if (!res.ok) {
          logJson('gemini_tts_http_error', {
            model,
            status: res.status,
            message: payload?.error?.message || '',
          });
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
          const bytes = base64ToUint8Array(audioB64);
          logJson('tts_ok', { provider: 'gemini', model, voice: voiceName, bytes: bytes.byteLength, isPersian });
          return {
            bytes,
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

  // Optional ElevenLabs fallback
  if (voiceCfg.provider === 'elevenlabs') {
    const voiceId = env.ELEVENLABS_VOICE_ID || 'EXAVITQu4vr4xnSDxMaL';
    try {
      const res = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'xi-api-key': voiceCfg.apiKey },
          body: JSON.stringify({
            text: spoken,
            model_id: 'eleven_multilingual_v2',
            voice_settings: { stability: 0.48, similarity_boost: 0.78, style: 0.35 },
          }),
        },
      );
      if (res.ok) {
        const bytes = new Uint8Array(await res.arrayBuffer());
        return { bytes, mimeType: 'audio/mpeg', filename: 'hooshava-reply.mp3', telegramMethod: 'sendVoice', fieldName: 'voice' };
      }
    } catch (err) {
      logJson('elevenlabs_tts_error', { error: String(err?.message || err) });
    }
    return null;
  }

  // Optional OpenAI TTS fallback
  if (voiceCfg.provider === 'openai') {
    try {
      const res = await fetch('https://api.openai.com/v1/audio/speech', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${voiceCfg.apiKey}` },
        body: JSON.stringify({
          model: 'gpt-4o-mini-tts',
          voice: env.OPENAI_TTS_VOICE || 'coral',
          input: spoken,
          response_format: 'opus',
          instructions: isPersian
            ? 'Speak natural, warm, polite Iranian Persian as a friendly female consultant.'
            : 'Speak natural, warm, friendly English as a helpful female consultant.',
        }),
      });
      if (res.ok) {
        const bytes = new Uint8Array(await res.arrayBuffer());
        return { bytes, mimeType: 'audio/ogg', filename: 'hooshava-reply.ogg', telegramMethod: 'sendVoice', fieldName: 'voice' };
      }
    } catch (err) {
      logJson('openai_tts_error', { error: String(err?.message || err) });
    }
    return null;
  }

  return null;
}

async function getChatVoicePref(env, chatId) {
  if (!env.BOT_STATE) return 'hybrid';
  try {
    const val = await env.BOT_STATE.get(`voice_pref:${chatId}`);
    if (val === 'always' || val === 'off' || val === 'hybrid') return val;
  } catch {
    // Ignore KV errors
  }
  return 'hybrid';
}

async function setChatVoicePref(env, chatId, pref) {
  if (!env.BOT_STATE) return;
  try {
    await env.BOT_STATE.put(`voice_pref:${chatId}`, pref, { expirationTtl: VOICE_PREF_TTL_SECONDS });
  } catch {
    // Ignore KV errors
  }
}

function shouldReplyWithVoice({ voicePref, incomingWasVoice, userText, aiReply, turnCount }) {
  if (voicePref === 'off') return false;
  if (incomingWasVoice) return true;
  if (VOICE_REQUEST_RE.test(userText)) return true;
  if (voicePref === 'always') return aiReply.length >= 20;

  // Default Hybrid mode: warm voice on first AI turn & every 2nd substantive explanation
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
  if (pref === 'hybrid') return 'always';
  if (pref === 'always') return 'off';
  return 'hybrid';
}

/* =========================================================
   Rich Interactive Telegram UI Panels (Synced with New Multi-Page Site)
   ========================================================= */
function getMainMenuText() {
  return (
    'سلام رفیق! خوش اومدی به <b>هوش‌یار سازمانی</b> ✨\n' +
    'من <b>هوش‌آوا</b> هستم؛ دستیار ۲۴ ساعته شما (هم متنی جواب می‌دم، هم با صدای طبیعی فارسی و انگلیسی 🎙️).\n\n' +
    'می‌تونی برام <b>پیام متنی یا ویس</b> بفرستی، مینی‌اپ خدمات رو باز کنی، یا مستقیم یکی از بخش‌های زیر رو انتخاب کنی 👇'
  );
}

function getMainInlineKeyboard(siteUrl, webappUrl, voicePref = 'hybrid') {
  return {
    inline_keyboard: [
      [{ text: '📱 باز کردن مینی‌اپلیکیشن خلاصه خدمات', web_app: { url: webappUrl } }],
      [
        { text: '⚡ کاهش هزینه و کارهای خودکار', callback_data: 'panel_automation' },
        { text: '🛰️ مدیریت ۲۴ ساعته سایت و ربات', callback_data: 'panel_channels' },
      ],
      [
        { text: '🎬 محتوا، فیلم و تبلیغات AI', callback_data: 'panel_content' },
        { text: '🎓 آموزش ساده تیم شما', callback_data: 'panel_academy' },
      ],
      [
        { text: '🏭 نمونه‌کارها و ماشین‌حساب', callback_data: 'panel_cases' },
        { text: '📦 پکیج‌ها و سوالات', callback_data: 'panel_pricing' },
      ],
      [{ text: voicePrefButtonLabel(voicePref), callback_data: 'toggle_voice_pref' }],
      [{ text: '☕ رزرو مشاوره رایگان ۳۰ دقیقه‌ای', callback_data: 'panel_book' }],
      [{ text: '🌐 باز کردن سایت اصلی هوش‌یار', url: siteUrl }],
    ],
  };
}

function getSubPanelKeyboard(siteUrl, webappUrl, panelKey) {
  const base = siteUrl.endsWith('/') ? siteUrl : `${siteUrl}/`;
  const panelLinks = {
    panel_automation: { label: '📄 صفحه کامل کاهش هزینه و اتوماسیون', url: `${base}service.html?id=automation` },
    panel_channels: { label: '📄 صفحه کامل مدیریت ۲۴ ساعته سایت و ربات', url: `${base}service.html?id=ai-management` },
    panel_content: { label: '📄 صفحه کامل محتوا و فیلم‌برداری', url: `${base}service.html?id=content-studio` },
    panel_academy: { label: '📄 صفحه کامل آموزش ساده تیم', url: `${base}service.html?id=ai-academy` },
    panel_cases: { label: '📊 صفحه نمونه‌کارها و ماشین‌حساب', url: `${base}cases.html` },
    panel_pricing: { label: '📦 صفحه پکیج‌ها و سوالات پرتکرار', url: `${base}pricing.html` },
    panel_book: { label: '📝 فرم آنلاین مشاوره رایگان', url: `${base}contact.html` },
  };
  const pageLink = panelLinks[panelKey];
  const rows = [];
  if (pageLink) rows.push([{ text: pageLink.label, url: pageLink.url }]);
  rows.push([
    { text: '📱 مشاهده در مینی‌اپ', web_app: { url: webappUrl } },
    { text: '☕ رزرو مشاوره رایگان', callback_data: 'panel_book' },
  ]);
  rows.push([{ text: '🔙 بازگشت به منوی اصلی', callback_data: 'panel_home' }]);
  return { inline_keyboard: rows };
}

function getPersistentReplyKeyboard(webappUrl, isPrivate) {
  if (!isPrivate) return undefined;
  return {
    keyboard: [
      [{ text: '📱 باز کردن مینی‌اپ خدمات', web_app: { url: webappUrl } }],
      [{ text: '⚡ کاهش هزینه و کارهای خودکار' }, { text: '🎬 محتوا و فیلم‌برداری' }],
      [{ text: '🏭 نمونه‌کارها و پکیج‌ها' }, { text: '☕ رزرو مشاوره رایگان' }],
    ],
    resize_keyboard: true,
    is_persistent: true,
    input_field_placeholder: 'بنویس یا ویس بفرست تا راهنماییت کنم...',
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
    '🛰️ <b>مدیریت ۲۴ ساعته سایت، تلگرام و پیام مشتری‌ها</b>\n\n' +
    '• جواب‌گویی فوری و محترمانه به مشتری حتی نیمه‌شب و روزهای تعطیل\n' +
    '• آپدیت منظم قیمت‌ها، محصولات و صفحات وب‌سایت\n' +
    '• ارسال فوری شماره مشتری‌های آماده خرید به تلگرام شما\n' +
    '• گزارش ساده هفتگی از پیام‌ها و سفارش‌ها',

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
    '🏭 <b>نمونه‌کارها و ماشین‌حساب صرفه‌جویی</b> <i>(سناریوهای نمایشی)</i>\n\n' +
    '🫧 <b>کارخانه شوینده (پاک‌سازان سپهر):</b> ۴۸٪ کاهش خطای هماهنگی تولید و فروش + ۱۸ ساعت صرفه‌جویی هفتگی.\n\n' +
    '🧴 <b>برند بهداشتی (طراوت‌پاک آریا):</b> ۳.۴ برابر رشد پیام خریداران + پاسخ‌گویی زیر ۲ دقیقه.\n\n' +
    '🍯 <b>صنایع غذایی (طعم‌ناب پارس):</b> ۶۵٪ سرعت بیشتر در ثبت سفارش نمایندگان.\n\n' +
    'می‌تونی روی دکمه زیر بزنی و تو ۱۰ ثانیه صرفه‌جویی تیم خودت رو حساب کنی 👇',

  panel_pricing:
    '📦 <b>پکیج‌های ساده و شفاف همکاری</b>\n\n' +
    '🌱 <b>۱. پکیج استودیو و محتوا:</b> محتوای ماهانه اینستاگرام، یوتیوب و سایت + بنرهای هوشمند.\n\n' +
    '🚀 <b>۲. پکیج رشد هوشمند (محبوب‌ترین):</b> عکاسی و محتوا + مدیریت ۲۴ ساعته سایت و ربات + خودکار کردن کارهای کلیدی فروش.\n\n' +
    '🏢 <b>۳. پکیج اختصاصی کارخانه‌ها:</b> سیستم‌سازی کامل تولید، انبار و فروش + فیلم‌برداری خط تولید + آموزش کل تیم.\n\n' +
    'قیمت دقیق بعد از یک گپ رایگان ۳۰ دقیقه‌ای متناسب با نیاز شما اعلام می‌شه.',

  panel_book:
    '☕ <b>رزرو مشاوره رایگان ۳۰ دقیقه‌ای</b>\n\n' +
    'خیلی راحت یکی از این دو راه رو انتخاب کن:\n' +
    '۱) دکمه‌ی <b>«📱 مشاهده در مینی‌اپ»</b> یا فرم سایت رو بزن و تو ۳۰ ثانیه ثبت کن.\n' +
    '۲) یا همینجا بنویس یا <b>ویس بفرست</b>: اسمتون، نام کسب‌وکار و شماره تماس.\n\n' +
    'پیامت مستقیم به تیم ما می‌رسه و زیر ۲۴ ساعت کاری تماس می‌گیریم 🙌',
};

const REPLY_BUTTON_TO_PANEL = {
  '⚡ کاهش هزینه و کارهای خودکار': 'panel_automation',
  '⚡ کاهش هزینه و اتوماسیون': 'panel_automation',
  '🎬 محتوا و فیلم‌برداری': 'panel_content',
  '🎬 محتوا و تصویربرداری': 'panel_content',
  '🏭 نمونه‌کارها و پکیج‌ها': 'panel_cases',
  '☕ رزرو مشاوره رایگان': 'panel_book',
  '☕ رزرو گپ رایگان': 'panel_book',
};

/* =========================================================
   4. Error-Free Persian/EN Brain (Gemini 3.5 Flash-Lite Primary + Workers AI Fallback)
   ========================================================= */
async function runAiBrain(env, history, userMessage) {
  const voiceCfg = await getVoiceProviderConfig(env);

  // Primary Brain: Gemini 3.5 Flash-Lite (ultra-clean, zero-typo Iranian Persian & English)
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
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': voiceCfg.apiKey,
        },
        body: JSON.stringify({
          model: 'gemini-3.5-flash-lite',
          system_instruction: SYSTEM_PROMPT,
          input: fullInput,
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (res.ok) {
        const text = extractGeminiInteractionText(payload);
        if (text) {
          return { text, model: 'gemini-3.5-flash-lite' };
        }
      } else {
        logJson('gemini_brain_http_error', { status: res.status, message: payload?.error?.message || '' });
      }
    } catch (err) {
      logJson('gemini_brain_exception', { error: String(err?.message || err) });
    }
  }

  // Fallback Brain: Cloudflare Workers AI (Gemma 4 26B -> Llama 3.3 70B)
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
        max_tokens: 460,
        temperature: 0.5,
      });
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
    return jsonResponse({ ok: true, referenceId, channel: 'stored_pending_telegram' }, 200, corsHeaders);
  }

  const roiLine = data.roiSnapshot?.monthlySavedHours
    ? `\n📊 <b>برآورد محاسبه‌گر:</b> ${escapeHtml(data.roiSnapshot.staff)} نفر · حدود ${escapeHtml(data.roiSnapshot.monthlySavedHours)} ساعت صرفه‌جویی ماهانه`
    : '';

  const telegramText =
    `🚀 <b>درخواست جدید مشاوره رایگان ۳۰ دقیقه‌ای</b>\n` +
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

  if (update.callback_query) {
    const cb = update.callback_query;
    const chatId = cb.message?.chat?.id;
    const messageId = cb.message?.message_id;
    const key = cb.data;

    ctx.waitUntil(
      telegramApi(env, 'answerCallbackQuery', { callback_query_id: cb.id }).catch(() => {}),
    );

    if (!chatId) return;

    if (key === 'toggle_voice_pref') {
      const updatedPref = nextVoicePref(await getChatVoicePref(env, chatId));
      await setChatVoicePref(env, chatId, updatedPref);
      const nextMarkup = getMainInlineKeyboard(siteUrl, webappUrl, updatedPref);
      if (messageId) {
        try {
          await telegramApi(env, 'editMessageReplyMarkup', {
            chat_id: chatId,
            message_id: messageId,
            reply_markup: nextMarkup,
          });
          return;
        } catch {
          // Fallback below
        }
      }
      await telegramApi(env, 'sendMessage', {
        chat_id: chatId,
        text: `حالت پاسخ صوتی تغییر کرد به: ${voicePrefButtonLabel(updatedPref)}`,
      });
      return;
    }

    const isHome = key === 'panel_home';
    const nextText = isHome ? getMainMenuText() : PANELS[key];
    if (!nextText) return;

    const voicePref = isHome ? await getChatVoicePref(env, chatId) : 'hybrid';
    const nextMarkup = isHome
      ? getMainInlineKeyboard(siteUrl, webappUrl, voicePref)
      : getSubPanelKeyboard(siteUrl, webappUrl, key);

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
        // Fallback below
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
  const isPrivate = (msg.chat.type || 'private') === 'private';

  // Handle BOTH text messages AND incoming Telegram voice/audio notes!
  let rawText = (msg.text || msg.caption || '').trim();
  let incomingWasVoice = false;

  if (!rawText && (msg.voice?.file_id || msg.audio?.file_id)) {
    const isReplyToBot = msg.reply_to_message?.from?.username?.toLowerCase() === botUsername;
    if (!isPrivate && !isReplyToBot) return;

    incomingWasVoice = true;
    ctx.waitUntil(
      telegramApi(env, 'sendChatAction', { chat_id: chatId, action: 'typing' }).catch(() => {}),
    );
    const fileId = msg.voice?.file_id || msg.audio?.file_id;
    const mimeHint = msg.voice?.mime_type || msg.audio?.mime_type || 'audio/ogg';
    const transcribed = await transcribeTelegramVoice(env, fileId, mimeHint);
    if (!transcribed) {
      await telegramApi(env, 'sendMessage', {
        chat_id: chatId,
        text: 'ببخشید، صدای ویس خیلی واضح نبود 🙏 می‌تونی دوباره بفرستی یا کوتاه بنویسی تا فوری کمکت کنم؟',
      });
      return;
    }
    rawText = transcribed;
  }

  if (!rawText) return;

  const lower = rawText.toLowerCase();

  if (!isPrivate && !incomingWasVoice) {
    const isCommand = rawText.startsWith('/');
    const isMentioned = lower.includes(`@${botUsername}`);
    const isReplyToBot = msg.reply_to_message?.from?.username?.toLowerCase() === botUsername;
    if (!isCommand && !isMentioned && !isReplyToBot) return;
  }

  const cmd = lower.split(/\s+/)[0].replace(`@${botUsername}`, '');

  if (cmd === '/start' || cmd === '/help' || cmd === '/menu') {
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
    await telegramApi(env, 'sendMessage', {
      chat_id: chatId,
      text: `تنظیم پاسخ صوتی تغییر کرد به:\n${voicePrefButtonLabel(updatedPref)}`,
    });
    return;
  }

  if (cmd === '/app') {
    await telegramApi(env, 'sendMessage', {
      chat_id: chatId,
      parse_mode: 'HTML',
      text: '📱 برای دیدن خلاصه خدمات، ماشین‌حساب صرفه‌جویی و رزرو سریع مشاوره رایگان، دکمه زیر رو بزن:',
      reply_markup: {
        inline_keyboard: [[{ text: '📱 باز کردن مینی‌اپلیکیشن هوش‌یار', web_app: { url: webappUrl } }]],
      },
    });
    return;
  }

  if (cmd === '/reset') {
    if (env.BOT_STATE) await env.BOT_STATE.delete(`chat:${chatId}`);
    await telegramApi(env, 'sendMessage', {
      chat_id: chatId,
      text: 'حافظه گفت‌وگومون پاک شد ✨ هر سوال جدیدی داری بنویس یا ویس بفرست!',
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
      await telegramApi(env, 'sendMessage', { chat_id: chatId, text: 'چت مدیریت قبلاً تنظیم شده است.' });
      return;
    }
    if (env.BOT_STATE) await env.BOT_STATE.put('config:owner_chat_id', String(chatId));
    await telegramApi(env, 'sendMessage', {
      chat_id: chatId,
      parse_mode: 'HTML',
      text:
        '✅ <b>این چت به‌عنوان مقصد دریافت درخواست‌ها ثبت شد!</b>\n' +
        'از این به بعد تمام فرم‌های سایت، مینی‌اپ و شماره‌تماس‌های کاربران در تلگرام مستقیم همینجا ارسال می‌شن.',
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

    ctx.waitUntil(
      env.BOT_STATE.put(`chat:${chatId}`, JSON.stringify(nextHistory), {
        expirationTtl: HISTORY_TTL_SECONDS,
      }),
    );
  }

  const replyMarkup = isPrivate
    ? {
        inline_keyboard: [
          [
            { text: '📱 مینی‌اپ خدمات', web_app: { url: webappUrl } },
            { text: '🏠 منوی اصلی', callback_data: 'panel_home' },
          ],
        ],
      }
    : undefined;

  const wantVoice = shouldReplyWithVoice({
    voicePref,
    incomingWasVoice,
    userText: cleanUserText,
    aiReply,
    turnCount,
  });

  let voiceSent = false;
  if (wantVoice) {
    ctx.waitUntil(
      telegramApi(env, 'sendChatAction', { chat_id: chatId, action: 'record_voice' }).catch(() => {}),
    );
    const ttsAudio = await synthesizeFemaleVoice(env, aiReply);
    if (ttsAudio && ttsAudio.bytes?.byteLength > 0) {
      try {
        const form = new FormData();
        form.append('chat_id', String(chatId));
        form.append(
          ttsAudio.fieldName,
          new Blob([ttsAudio.bytes], { type: ttsAudio.mimeType }),
          ttsAudio.filename,
        );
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
  }

  await telegramApi(env, 'sendMessage', {
    chat_id: chatId,
    text: aiReply,
    reply_markup: replyMarkup,
  });

  logJson('telegram_reply_dispatched', { chatId, wantVoice, voiceSent });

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
          `💬 <b>پیام کاربر${incomingWasVoice ? ' (از روی ویس)' : ''}:</b>\n${escapeHtml(cleanUserText)}\n\n` +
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
      const [ownerChatId, botToken, voiceCfg] = await Promise.all([
        getOwnerChatId(env),
        getBotToken(env),
        getVoiceProviderConfig(env),
      ]);
      return jsonResponse(
        {
          ok: true,
          service: 'hooshyar-telegram-bot',
          bot: `@${env.BOT_USERNAME || 'hoshyar_helpbot'}`,
          webappUrl: env.WEBAPP_URL || DEFAULT_WEBAPP_URL,
          aiModel: voiceCfg.provider === 'gemini' ? 'gemini-3.5-flash-lite' : env.PRIMARY_AI_MODEL || '@cf/google/gemma-4-26b-a4b-it',
          telegramConfigured: Boolean(botToken),
          ownerConfigured: Boolean(ownerChatId),
          voiceSttEnabled: Boolean(env.AI || voiceCfg.provider === 'gemini'),
          voiceSttPrimary: voiceCfg.provider === 'gemini' ? 'gemini-transcribe-1' : 'whisper-large-v3-turbo',
          voiceTtsConfigured: voiceCfg.provider !== 'none',
          voiceProvider: voiceCfg.provider,
          persianDiacritization: voiceCfg.provider === 'gemini',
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
