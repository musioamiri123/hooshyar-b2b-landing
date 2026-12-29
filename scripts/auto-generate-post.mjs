#!/usr/bin/env node
/**
 * HooshYar AI — Autonomous & On-Demand Daily Article & Cover Artwork Generator
 * Supports:
 * - Scheduled 10:00 AM (morning business) & 10:00 PM (evening creator/YouTube) Tehran runs
 * - On-demand custom topic / 1-line idea / URL source dispatched straight from Mostafa's Telegram group
 * Uses Gemini Interactions API for Persian text + Free Cloudflare Flux-1-Schnell for bespoke cover art.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DATA_FILE = path.join(ROOT, 'public', 'data', 'posts.json');
const META_OUT_FILE = path.join(os.tmpdir(), 'published-post-meta.json');
const SITE_BASE = 'https://musioamiri123.github.io/hooshyar-b2b-landing';

const FALLBACK_COVERS = [
  path.join(ROOT, 'public', 'assets', 'scenes', 'fl00-hq.webp'),
  path.join(ROOT, 'public', 'assets', 'scenes', 'fl01-agents.webp'),
  path.join(ROOT, 'public', 'assets', 'scenes', 'fl02-robotics.webp'),
  path.join(ROOT, 'public', 'assets', 'scenes', 'fl03-voice.webp'),
  path.join(ROOT, 'public', 'assets', 'scenes', 'fl04-studio.webp'),
  path.join(ROOT, 'public', 'assets', 'scenes', 'fl05-core.webp'),
];

const API_KEY = (process.env.GEMINI_API_KEY || '').trim();
if (!API_KEY) {
  console.error('Missing GEMINI_API_KEY environment variable. Add it in GitHub Repo Settings -> Secrets -> Actions.');
  process.exit(1);
}

const CF_COVER_URL = 'https://hooshyar-telegram-bot.mostafahz1392.workers.dev/api/generate-cover';
const BLOG_IMAGE_SECRET = (process.env.BLOG_IMAGE_SECRET || '').trim();
const INTERACTIONS_URL = 'https://generativelanguage.googleapis.com/v1beta/interactions';

function extractTextFromInteraction(payload) {
  const parts = [];
  for (const step of payload?.steps || []) {
    if (step.type !== 'model_output') continue;
    for (const item of step.content || []) {
      if (item.type === 'text' && item.text) parts.push(item.text);
    }
  }
  return parts.join('\n').trim();
}

function extractImageFromInteraction(payload) {
  for (const step of payload?.steps || []) {
    if (step.type !== 'model_output') continue;
    for (const item of step.content || []) {
      if (item.type === 'image' && item.data) {
        return { data: item.data, mimeType: item.mime_type || 'image/png' };
      }
    }
  }
  return null;
}

async function callGeminiInteraction(body) {
  const res = await fetch(INTERACTIONS_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': API_KEY,
      'Api-Revision': '2026-05-20',
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`Gemini HTTP ${res.status}: ${data?.error?.message || JSON.stringify(data).slice(0, 240)}`);
  }
  return data;
}

function getTehranNow() {
  const now = new Date();
  const tehranHour = Number(
    new Intl.DateTimeFormat('en-US', { hour: 'numeric', hour12: false, timeZone: 'Asia/Tehran' }).format(now)
  );
  const persianDate = new Intl.DateTimeFormat('fa-IR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Tehran',
  }).format(now);
  const tehranMs = now.getTime() + 3.5 * 60 * 60 * 1000;
  const iso = new Date(tehranMs).toISOString().replace('Z', '+03:30');
  return { tehranHour, persianDate, iso };
}

/**
 * If Mostafa pastes a reference URL inside his Telegram custom topic,
 * safely fetch a clean text excerpt from that URL to ground the article.
 */
async function fetchSourceContextIfPresent(customTopic) {
  const urlMatch = String(customTopic || '').match(/https?:\/\/[^\s<>"']+/i);
  if (!urlMatch) return '';
  const url = urlMatch[0];
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'HooshYarAI-EditorialBot/1.0' },
    });
    clearTimeout(timer);
    if (!res.ok) return '';
    const html = await res.text();
    const stripped = html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 4500);
    return stripped ? `\n\nمتن استخراج‌شده از لینک منبع (${url}):\n${stripped}` : '';
  } catch (err) {
    console.warn('Source URL fetch skipped:', err.message);
    return '';
  }
}

async function generateArticleJson(existingPosts, slot, customTopic) {
  const existingTitles = existingPosts.map((p) => `- ${p.slug}: ${p.title}`).join('\n');
  let slotGuidance = '';

  if (customTopic) {
    const sourceText = await fetchSourceContextIfPresent(customTopic);
    slotGuidance = `دستور مستقیم و اختصاصی مصطفی امیری از پنل تلگرام (اولویت ۱۰۰٪ با همین موضوع/منبع است):
«${customTopic}»${sourceText}

یک مقاله جذاب، خواندنی، دقیق و کاربردی دقیقاً بر اساس همین موضوع یا منبع بالا بنویس و در پایان به‌شکل طبیعی به خدمات هوش‌یار سازمانی، ربات تلگرام @hoshyar_helpbot یا یوتیوب @mostafa.amirii ارتباطش بده.`;
  } else if (slot === 'morning') {
    slotGuidance = `نوبت صبح (تمرکز روی کسب‌وکار و خدمات هوش‌یار سازمانی): یک موضوع کاملاً جدید و کاربردی درباره کاهش هزینه‌های کسب‌وکار با هوش مصنوعی، ساخت ربات و پنل مدیریتی تلگرام (شروع از ۱۸ میلیون تومان)، پاسخ‌گویی صوتی و متنی ۲۴ ساعته (هوش‌آوا ۳D)، خودکارسازی سفارش‌ها و انبار و گزارش روزانه، آموزش ۲۵ دقیقه‌ای پرسنل یا تولید محتوای صنعتی انتخاب کن.`;
  } else {
    slotGuidance = `نوبت شب (تمرکز روی محتوای یوتیوب @mostafa.amirii و اینستاگرام @musioamiri مصطفی امیری): یک موضوع کاملاً جدید و جذاب درباره ایجنت‌های خودمختار AI، اصول پرامپت‌نویسی ساده فارسی، ابزارهای Google AI Studio (پادکست، ویدیو، کدنویسی)، تحلیل بازار با TradingView AI، فیلم‌برداری و تدوین ویدیو با موبایل/آیفون، بررسی گجت‌های روز (عینک هوشمند Ray-Ban Meta، آیفون، جایگزین‌های رایگان ادوبی) یا روندهای جدید هوش مصنوعی انتخاب کن.`;
  }

  const prompt = `تو نویسنده ارشد محتوای فارسی وب‌سایت «هوش‌یار سازمانی» (بنیان‌گذار: مصطفی امیری | یوتیوب: @mostafa.amirii | اینستاگرام: @musioamiri | ربات تلگرام: @hoshyar_helpbot) هستی.

${slotGuidance}

مقاله‌های قبلاً منتشرشده (slug تکراری ننویس):
${existingTitles || '(هنوز مقاله‌ای نیست)'}

فقط و فقط یک آبجکت JSON معتبر (بدون هیچ متن اضافه یا کدبلاک مارک‌داون) با دقیقاً این فیلدها برگردان:
{
  "slug": "unique-lowercase-english-slug-with-hyphens",
  "title": "تیتر جذاب، طبیعی و خواندنی فارسی با املا و نیم‌فاصله دقیق",
  "excerpt": "خلاصه ۱ تا ۲ جمله‌ای سئوشده و گیرا برای کارت مقاله و متا دیسکریپشن",
  "category": "یکی از: اتوماسیون و کاهش هزینه | ربات و پنل تلگرام | ایجنت‌های AI | تولید محتوا و یوتیوب | گجت و تکنولوژی",
  "readMinutes": 4,
  "tags": ["تگ۱", "تگ۲", "تگ۳", "تگ۴", "مصطفی امیری"],
  "imagePrompt": "An ultra-futuristic 8k octane render editorial tech illustration in deep void obsidian (#03050c), electric cyan (#00f0ff), and quantum violet (#9b5cff) lighting visually depicting this exact topic, liquid chrome & holographic glass aesthetic, wide 16:9 composition, strictly zero text, no words, no letters, no logos",
  "sections": [
    { "heading": "تیتر بخش اول", "paragraphs": ["پاراگراف اول ساده و صمیمی", "پاراگراف دوم"] },
    { "heading": "تیتر بخش دوم", "paragraphs": ["توضیح کوتاه"], "bullets": ["نکته عملی ۱", "نکته عملی ۲", "نکته عملی ۳", "نکته عملی ۴"] },
    { "heading": "جمع‌بندی و قدم بعدی", "paragraphs": ["پاراگراف کاربردی با اشاره طبیعی به @hoshyar_helpbot یا یوتیوب @mostafa.amirii"] }
  ],
  "proTip": "یک نکته طلایی و کوتاه از زبان مصطفی امیری",
  "relatedLink": { "label": "عنوان دکمه مرتبط ↗", "url": "یکی از: ../pricing.html | ../live-demo.html | ../service.html?id=automation | https://www.youtube.com/@mostafa.amirii | https://www.instagram.com/musioamiri" }
}

قوانین مهم نگارش:
- فارسی روان، محترمانه، ساده برای مدیران غیرفنی و مخاطبان یوتیوب/اینستاگرام، با نیم‌فاصله دقیق (می‌شه، کسب‌وکار، پاسخ‌گویی).
- از هیچ ستاره مارک‌داون ** داخل متن استفاده نکن.`;

  const models = ['gemini-helium', 'gemini-3.5-flash-lite'];
  let lastErr = null;
  for (const model of models) {
    try {
      const res = await callGeminiInteraction({ model, input: prompt });
      const text = extractTextFromInteraction(res);
      const cleaned = text.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
      const firstBrace = cleaned.indexOf('{');
      const lastBrace = cleaned.lastIndexOf('}');
      if (firstBrace >= 0 && lastBrace > firstBrace) {
        return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
      }
      return JSON.parse(cleaned);
    } catch (err) {
      lastErr = err;
      console.warn(`Text model ${model} failed:`, err.message);
    }
  }
  throw lastErr || new Error('All Gemini text models failed');
}

async function generateCoverImage(imagePrompt, slug) {
  if (BLOG_IMAGE_SECRET) {
    try {
      const res = await fetch(CF_COVER_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Blog-Secret': BLOG_IMAGE_SECRET,
        },
        body: JSON.stringify({ prompt: imagePrompt }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.ok && data?.imageBase64) {
        const tmpImg = path.join(os.tmpdir(), `${slug}.jpg`);
        fs.writeFileSync(tmpImg, Buffer.from(data.imageBase64, 'base64'));
        console.log('Generated bespoke AI cover via Cloudflare Flux-1-Schnell');
        return tmpImg;
      }
      console.warn('Cloudflare Flux cover failed:', res.status, data?.error || '');
    } catch (err) {
      console.warn('Cloudflare Flux cover exception:', err.message);
    }
  }

  const models = ['gemini-nano-banana-2.1', 'gemini-3.1-flash-lite-image'];
  for (const model of models) {
    try {
      const res = await callGeminiInteraction({
        model,
        input: imagePrompt,
        response_format: { type: 'image', aspect_ratio: '16:9' },
      });
      const img = extractImageFromInteraction(res);
      if (img?.data) {
        const ext = img.mimeType.includes('jpeg') ? 'jpg' : 'png';
        const tmpImg = path.join(os.tmpdir(), `${slug}.${ext}`);
        fs.writeFileSync(tmpImg, Buffer.from(img.data, 'base64'));
        console.log(`Generated bespoke AI cover via ${model}`);
        return tmpImg;
      }
    } catch (err) {
      console.warn(`Image model ${model} failed:`, err.message);
    }
  }

  const fallback = FALLBACK_COVERS[Math.floor(Math.random() * FALLBACK_COVERS.length)];
  console.warn(`Falling back to futuristic cover: ${fallback}`);
  return fallback;
}

async function main() {
  let existing = [];
  if (fs.existsSync(DATA_FILE)) {
    try {
      existing = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    } catch {
      existing = [];
    }
  }

  const { tehranHour, persianDate, iso } = getTehranNow();
  const customTopic = (process.env.CUSTOM_TOPIC || '').trim();
  const forcedSlot = (process.env.POST_SLOT || '').toLowerCase();
  const slot = customTopic
    ? 'custom'
    : forcedSlot === 'morning' || forcedSlot === 'evening'
      ? forcedSlot
      : tehranHour < 16
        ? 'morning'
        : 'evening';

  console.log(`Generating ${slot} post for ${persianDate} (${iso})...`);
  const draft = await generateArticleJson(existing, slot, customTopic);

  let baseSlug = String(draft.slug || `hooshyar-post-${Date.now()}`)
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!baseSlug) baseSlug = `hooshyar-post-${Date.now()}`;
  const existingSlugs = new Set(existing.map((p) => p.slug));
  let slug = baseSlug;
  if (existingSlugs.has(slug)) {
    slug = `${baseSlug}-${Date.now().toString(36).slice(-4)}`;
  }

  const coverPath = await generateCoverImage(
    draft.imagePrompt ||
      'Ultra-futuristic 8k octane render editorial tech illustration in void obsidian, electric cyan, and quantum violet lighting, liquid chrome holographic AI architecture, 16:9, zero text, no logos',
    slug
  );

  const postPayload = {
    slug,
    title: draft.title,
    excerpt: draft.excerpt,
    category: draft.category,
    persianDate,
    publishedAt: iso,
    readMinutes: Number(draft.readMinutes) || 4,
    tags: Array.isArray(draft.tags) ? draft.tags : ['هوش مصنوعی', 'مصطفی امیری'],
    sourceImage: coverPath,
    sections: Array.isArray(draft.sections) ? draft.sections : [],
    proTip: draft.proTip || '',
    relatedLink: draft.relatedLink || { label: 'کانال یوتیوب @mostafa.amirii ↗', url: 'https://www.youtube.com/@mostafa.amirii' },
  };

  const tmpJson = path.join(os.tmpdir(), `post-${slug}.json`);
  fs.writeFileSync(tmpJson, JSON.stringify(postPayload, null, 2), 'utf8');

  execFileSync('node', [path.join(ROOT, 'scripts', 'publish-post.mjs'), tmpJson], { stdio: 'inherit' });

  // Export metadata for post-deploy Telegram owner notification
  fs.writeFileSync(
    META_OUT_FILE,
    JSON.stringify({
      slug,
      title: postPayload.title,
      category: postPayload.category,
      persianDate,
      slot,
      url: `${SITE_BASE}/posts/${encodeURIComponent(slug)}.html`,
      blogUrl: `${SITE_BASE}/blog.html`,
    }),
    'utf8'
  );
}

main().catch((err) => {
  console.error('Auto-publish failed:', err);
  process.exit(1);
});
