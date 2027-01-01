#!/usr/bin/env node
/**
 * Daily automated store price sync script for HooshYar AI Store.
 * Fetches live USD rate, live IRT prices, and stock status from https://jetacc.ir/
 * via its public WooCommerce Store API v1 + homepage rate block, and updates
 * public/data/shop.json deterministically by exact product/variation IDs.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const SHOP_JSON_PATH = path.join(REPO_ROOT, 'public', 'data', 'shop.json');
const SUMMARY_OUT_PATH = process.env.SYNC_SUMMARY_PATH || '/tmp/shop-price-sync.json';
const DRY_RUN = process.argv.includes('--dry-run');

const SOURCE_BASE = 'https://jetacc.ir';
const UA =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

/**
 * Exact 1-to-1 numeric WooCommerce mapping for all 37 HooshYar store products
 * and all 78 selectable plans.
 * - type: 'variable' -> plans map plan.id -> WooCommerce variation ID
 * - type: 'simple'   -> single product price maps directly from parent ID
 */
const SOURCE_MAP = {
  'chatgpt-plus': {
    parentId: 20,
    type: 'variable',
    plans: {
      'chatgpt-eco': 118,
      'chatgpt-k12': 199,
      'chatgpt-vip': 121,
      'chatgpt-biz-slot': 203,
      'chatgpt-biz-admin': 204,
    },
  },
  'gemini-pro': {
    parentId: 26,
    type: 'variable',
    plans: {
      'gemini-fam-12m': 174,
      'gemini-fam-6m': 173,
      'gemini-link-12m': 171,
    },
  },
  'claude-pro': {
    parentId: 28,
    type: 'variable',
    plans: {
      'claude-10m-1d': 243,
      'claude-100usd-30d': 122,
      'claude-50m-2d': 124,
      'claude-50m-1d': 123,
      'claude-500usd-30d': 126,
      'claude-100m-1d': 125,
      'claude-200m-7d': 127,
      'claude-kiro-200': 128,
      'claude-pro-web': 129,
    },
  },
  'cursor-pro': {
    parentId: 68,
    type: 'variable',
    plans: {
      'cursor-2600': 132,
      'cursor-6500': 133,
    },
  },
  'grok-plus': {
    parentId: 72,
    type: 'variable',
    plans: {
      'grok-plus-5d': 137,
      'grok-private': 238,
      'grok-api-50m': 138,
      'grok-api-100m': 139,
      'grok-api-200m': 140,
    },
  },
  'codex-api': {
    parentId: 80,
    type: 'variable',
    plans: {
      'codex-10m-1d': 141,
      'codex-50m-2d': 143,
      'codex-50m-1d': 142,
      'codex-100m-3d': 239,
      'codex-200m-5d': 144,
    },
  },
  'capcut-pro': {
    parentId: 39,
    type: 'variable',
    plans: {
      'capcut-1m-ind': 241,
    },
  },
  elevenlabs: {
    parentId: 77,
    type: 'variable',
    plans: {
      'eleven-reader-12m': 247,
      'eleven-131k': 145,
      'eleven-50k': 246,
      'eleven-300k': 146,
      'eleven-1m': 147,
      'eleven-creator-1y': 148,
    },
  },
  'adobe-cc': {
    parentId: 102,
    type: 'variable',
    plans: {
      'adobe-14d': 153,
      'adobe-12m': 244,
    },
  },
  'canva-pro': {
    parentId: 285,
    type: 'variable',
    plans: {
      'canva-1m': 457,
      'canva-3y': 287,
    },
  },
  'notion-plus': {
    parentId: 85,
    type: 'variable',
    plans: {
      'notion-biz-3m': 240,
      'notion-plus-2y': 150,
      'notion-biz-1y': 151,
    },
  },
  'codex-number': { parentId: 226, type: 'simple' },
  'gemini-card': { parentId: 227, type: 'simple' },
  'youtube-premium': { parentId: 42, type: 'simple' },
  'higgsfield-pro': { parentId: 248, type: 'simple' },
  'veo-3': { parentId: 254, type: 'simple' },
  'n8n-starter': { parentId: 249, type: 'simple' },
  'microsoft-365': {
    parentId: 295,
    type: 'variable',
    plans: {
      'ms-e3': 296,
      'ms-plus-1y': 297,
      'ms-fam-admin': 298,
      'ms-fam-5u': 300,
    },
  },
  'github-pro': { parentId: 260, type: 'simple' },
  'figma-pro': { parentId: 263, type: 'simple' },
  'windows-11-pro': { parentId: 265, type: 'simple' },
  'spotify-premium': {
    parentId: 275,
    type: 'variable',
    plans: {
      'spotify-3m': 277,
    },
  },
  'netflix-4k': { parentId: 255, type: 'simple' },
  'suno-pro': { parentId: 257, type: 'simple' },
  'amazon-prime': { parentId: 43, type: 'simple' },
  autodesk: {
    parentId: 278,
    type: 'variable',
    plans: {
      'autodesk-1y': 279,
      'autodesk-250': 280,
      'autodesk-3000': 281,
    },
  },
  'gamma-ai': {
    parentId: 269,
    type: 'variable',
    plans: {
      'gamma-plus-1m': 270,
      'gamma-pro-1y': 271,
    },
  },
  'linkedin-premium': {
    parentId: 291,
    type: 'variable',
    plans: {
      'linkedin-link-3m': 292,
      'linkedin-career-3m': 293,
    },
  },
  vidiq: {
    parentId: 282,
    type: 'variable',
    plans: {
      'vidiq-boost': 283,
      'vidiq-max': 284,
    },
  },
  'linear-business': { parentId: 250, type: 'simple' },
  'muse-ai': {
    parentId: 272,
    type: 'variable',
    plans: {
      'muse-30b': 274,
    },
  },
  'coursera-plus': { parentId: 259, type: 'simple' },
  'wispr-flow': { parentId: 256, type: 'simple' },
  'picsart-pro': { parentId: 258, type: 'simple' },
  'coreldraw-2026': {
    parentId: 288,
    type: 'variable',
    plans: {
      'corel-t': 289,
      'corel-g': 290,
    },
  },
  ilovepdf: { parentId: 253, type: 'simple' },
  'steam-account': { parentId: 264, type: 'simple' },
};

function toAsciiDigits(str = '') {
  return String(str)
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

function parseIntSafe(val) {
  const digits = toAsciiDigits(val).replace(/[^\d]/g, '');
  if (!digits) return 0;
  const n = Number.parseInt(digits, 10);
  return Number.isFinite(n) ? n : 0;
}

function tehranDateIso() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tehran',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value;
  const m = parts.find((p) => p.type === 'month')?.value;
  const d = parts.find((p) => p.type === 'day')?.value;
  return `${y}-${m}-${d}`;
}

function tehranPersianDate() {
  return new Intl.DateTimeFormat('fa-IR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Tehran',
  }).format(new Date());
}

async function fetchWithRetry(url, { retries = 3, timeoutMs = 20000, expectJson = false } = {}) {
  let lastErr;
  for (let attempt = 1; attempt <= retries; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        signal: ctrl.signal,
        headers: {
          'User-Agent': UA,
          Accept: expectJson ? 'application/json' : 'text/html,application/xhtml+xml,*/*',
          'Accept-Language': 'fa-IR,fa;q=0.9,en;q=0.8',
        },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return expectJson ? await res.json() : await res.text();
    } catch (err) {
      lastErr = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 1500 * attempt));
      }
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr;
}

async function fetchLiveUsdRate() {
  try {
    const html = await fetchWithRetry(`${SOURCE_BASE}/`, { expectJson: false });
    const patterns = [
      /نرخ\s+(?:روز|لحظه[‌\s]*ای)\s+دلار[\s:]*<strong[^>]*>([^<]+)<\/strong>/i,
      /نرخ\s+(?:روز|لحظه[‌\s]*ای)\s+دلار[\s:]*([۰-۹٠-٩0-9٬,.\s]+)\s*تومان/i,
    ];
    for (const re of patterns) {
      const m = html.match(re);
      if (m && m[1]) {
        const rate = parseIntSafe(m[1]);
        if (rate >= 50000 && rate <= 5000000) return rate;
      }
    }
  } catch (err) {
    console.warn(`[sync] Could not parse live USD rate from homepage: ${err.message}`);
  }
  return 0;
}

async function fetchAllStoreItems(extraQuery = '') {
  const items = [];
  for (let page = 1; page <= 10; page++) {
    const sep = extraQuery ? `${extraQuery}&` : '';
    const url = `${SOURCE_BASE}/wp-json/wc/store/v1/products?${sep}per_page=100&page=${page}`;
    const batch = await fetchWithRetry(url, { expectJson: true });
    if (!Array.isArray(batch) || batch.length === 0) break;
    items.push(...batch);
    if (batch.length < 100) break;
  }
  return items;
}

function computeSmartUsd(liveToman, oldUsd, usdRate) {
  if (!usdRate || usdRate <= 0) return oldUsd;
  const derived = liveToman / usdRate;
  if (typeof oldUsd === 'number' && oldUsd > 0 && Math.abs(derived - oldUsd) <= 0.06) {
    return oldUsd;
  }
  const nearestInt = Math.round(derived);
  if (nearestInt > 0 && Math.abs(derived - nearestInt) <= 0.025) {
    return nearestInt;
  }
  return Number(derived.toFixed(2));
}

// Accept only plain public product text. Never embed markup from the upstream store.
function plain(value, limit = 175) {
  const cleaned = String(value ?? '')
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&#(x[\da-f]+|\d+);/gi, (_, n) => {
      const code = /^x/i.test(n) ? parseInt(n.slice(1),16) : Number(n);
      return code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&(?:nbsp|amp|zwnj|quot|lt|gt|hellip|ndash|mdash);/gi, ' ')
    .replace(/[<>\u0000-\u001f\u202a-\u202e]/g, ' ').replace(/\s+/g,' ').trim();
  return cleaned.length > limit ? cleaned.slice(0,limit-1) + '…' : cleaned;
}

function readPlan(item, parent, variation) {
  const labels = (variation?.attributes || []).map(a => plain(a.value || a.option)).filter(Boolean);
  const title = plain(item.name).replace(plain(parent.name), '').replace(/^[\s–—\-:]+/, '');
  const name = labels.join(' · ') || title || plain(item.name);
  const note = plain(item.short_description || item.description, 360);
  // Do not mistake a warranty, replacement window or delivery time for subscription length.
  const term = /(?:[۰-۹٠-٩\d]+|دوازده|پانزده|یک|دو|سه|شش)[‌\s-]*(?:ماه|سال|هفته|روز)ه?/u;
  const duration = [name, note].map(s => s
    .replace(/(?:[۰-۹٠-٩\d]+|یک|دو|سه|شش)[‌\s-]*(?:ماه|سال|هفته|روز)ه?\s*(?:گارانتی|ضمانت|مهلت)/gu, '')
    .split(/گارانتی|ضمانت|تحویل|تعویض/)[0].match(term)?.[0]).find(Boolean) || '';
  return { name, note, duration };
}

function productLink(value) {
  try {
    const url = new URL(value);
    if (url.origin === SOURCE_BASE && !url.username && !url.password && url.pathname.startsWith('/product/')) {
      return url.origin + url.pathname;
    }
  } catch {}
  return '';
}

async function main() {
  console.log(`[sync] Starting daily HooshYar store price check against ${SOURCE_BASE}...`);
  const shopData = JSON.parse(fs.readFileSync(SHOP_JSON_PATH, 'utf8'));

  const [liveUsdRate, parentItems, variationItems] = await Promise.all([
    fetchLiveUsdRate(),
    fetchAllStoreItems(''),
    fetchAllStoreItems('type=variation'),
  ]);

  const byId = new Map();
  for (const item of [...parentItems, ...variationItems]) {
    if (item && typeof item.id === 'number') {
      byId.set(item.id, item);
    }
  }

  console.log(
    `[sync] Fetched ${parentItems.length} parent products, ${variationItems.length} variations, live USD rate: ${liveUsdRate || 'unchanged'}`,
  );

  // Sanity guard: ensure API actually returned the catalog
  let matchedProducts = 0;
  for (const prod of shopData.products) {
    const cfg = SOURCE_MAP[prod.slug];
    if (cfg && byId.has(cfg.parentId)) matchedProducts++;
  }
  if (matchedProducts < 25) {
    throw new Error(
      `Sanity guard triggered: only ${matchedProducts}/${shopData.products.length} products matched live source. Aborting without modifying shop.json.`,
    );
  }

  const usdRateOld = Number(shopData.usdRateToman) || 0;
  const usdRateNew = liveUsdRate || usdRateOld;
  const usdRateChanged = liveUsdRate > 0 && liveUsdRate !== usdRateOld;
  if (usdRateChanged) {
    shopData.usdRateToman = usdRateNew;
  }

  let checkedPlans = 0;
  let matchedPlans = 0;
  let changedPlansCount = 0;
  let stockChangedCount = 0;
  const changes = [];

  let detailsChanged = 0, added = 0, removed = 0;
  const before = JSON.stringify(shopData.products);
  const expected = shopData.products.flatMap(p => p.plans).filter(pl => !pl.retired);
  if (expected.filter(pl => byId.has(pl.jetVariationId)).length < expected.length * 0.75) {
    throw new Error('Incomplete Jet catalog; preserving previous data');
  }
  for (const prod of shopData.products) {
    const cfg = SOURCE_MAP[prod.slug];
    if (!cfg) continue;
    const parentLive = byId.get(cfg.parentId);
    const variants = new Map((parentLive?.variations || []).map(v => [Number(v.id ?? v), v]));
    for (const item of variationItems) {
      if (Number(item.parent || item.parent_id) === cfg.parentId && !variants.has(item.id)) variants.set(item.id, item);
    }
    const previous = JSON.stringify([prod.title, prod.description, prod.jetUrl, prod.duration]);
    if (parentLive) {
      prod.jetProductId = cfg.parentId;
      prod.jetUrl = productLink(parentLive.permalink) || productLink(prod.jetUrl);
      prod.title = plain(parentLive.name) || prod.title;
      prod.description = plain(parentLive.short_description || parentLive.description, 320) || prod.title;
      // Preserve indices and deep links of old Telegram keyboards. Append new options only.
      for (const [id, variant] of variants) {
        if (!Number.isSafeInteger(id) || id <= 0 || !byId.has(id) || prod.plans.some(pl => pl.jetVariationId === id || cfg.plans?.[pl.id] === id)) continue;
        const item = byId.get(id);
        const info = readPlan(item, parentLive, variant);
        if (!info.name || !item.prices?.price) continue;
        prod.plans.push({id: 'jet-' + id, jetVariationId: id, ...info, inStock: false});
        added++;
      }
    }

    for (const plan of prod.plans) {
      checkedPlans++;
      const sourceId = cfg.plans?.[plan.id] || plan.jetVariationId || cfg.parentId;
      const liveItem = parentLive && byId.get(sourceId);
      if (!liveItem || (liveItem.parent && Number(liveItem.parent) !== cfg.parentId)) {
        if (!plan.retired) removed++;
        if (plan.inStock) stockChangedCount++;
        plan.retired = true;
        plan.inStock = false;
        plan.note = 'از فهرست جت خارج شده است';
        continue;
      }
      delete plan.retired;
      plan.jetVariationId = sourceId;
      const info = readPlan(liveItem, parentLive, variants.get(sourceId));
      if (!info.name) info.name = plan.name;
      if (info.name !== plan.name || info.note !== plan.note || info.duration !== plan.duration) detailsChanged++;
      Object.assign(plan, info);
      delete plan.badge;
      matchedPlans++;
      const liveToman = parseIntSafe(liveItem?.prices?.price);
      const liveInStock = liveItem.is_in_stock === true && liveItem.is_purchasable !== false &&
        parentLive.is_in_stock !== false && liveToman > 0 && liveToman < 1_000_000_000;

      if (liveToman > 0 && liveToman < 1_000_000_000) {
        const oldToman = Number(plan.priceToman) || 0;
        const oldUsd = Number(plan.priceUsd) || 0;
        const newUsd = computeSmartUsd(liveToman, oldUsd, usdRateNew);

        if (liveToman !== oldToman || newUsd !== oldUsd) {
          changedPlansCount++;
          changes.push({
            slug: prod.slug,
            brand: prod.brand,
            planId: plan.id,
            planName: plan.name,
            oldToman,
            newToman: liveToman,
            oldUsd,
            newUsd,
          });
          plan.priceToman = liveToman;
          plan.priceUsd = newUsd;
        }
      }

      if (typeof plan.inStock === 'boolean' && plan.inStock !== liveInStock) {
        stockChangedCount++;
      }
      plan.inStock = liveInStock;
    }

    // Recompute product starting price from cheapest in-stock plan (fallback to cheapest overall)
    const plans = prod.plans || [];
    const inStockPlans = plans.filter((pl) => pl.inStock !== false);
    const pool = inStockPlans.length ? inStockPlans : plans;
    if (pool.length) {
      const cheapest = pool.reduce((min, cur) =>
        Number(cur.priceToman) < Number(min.priceToman) ? cur : min,
      );
      prod.priceToman = cheapest.priceToman;
      prod.priceUsd = cheapest.priceUsd;
    }
    prod.inStock = inStockPlans.length > 0;
    const durations = new Set(pool.map(pl => pl.duration).filter(Boolean));
    prod.duration = durations.size === 1 && pool.every(pl => pl.duration) ? [...durations][0] : 'مطابق پلن';
    if (previous !== JSON.stringify([prod.title, prod.description, prod.jetUrl, prod.duration])) detailsChanged++;
  }

  const priceOrRateChanged = usdRateChanged || changedPlansCount > 0;
  const anyChange = priceOrRateChanged || before !== JSON.stringify(shopData.products);
  // Provide crawlable, usable product links even without client-side rendering.
  const htmlPath = path.join(REPO_ROOT, 'public/shop.html');
  if (!DRY_RUN && fs.existsSync(htmlPath)) {
    const html = fs.readFileSync(htmlPath, 'utf8');
    const cards = shopData.products.map(p => {
      const title = plain(p.title).replaceAll('&', '&amp;');
      const status = p.inStock ? 'از ' + p.priceToman.toLocaleString('fa-IR') + ' تومان' : 'ناموجود';
      const href = productLink(p.jetUrl) || SOURCE_BASE + '/#shop';
      return '<article class="product-card"><h2>' + title + '</h2><p>' + status +
        '</p><a rel="noopener noreferrer" href="' + href + '">مشاهده محصول در جت</a></article>';
    });
    const output = html.replace(/<!-- catalog:start -->[\s\S]*?<!-- catalog:end -->/,
      () => '<!-- catalog:start -->\n' + cards.join('\n') + '\n<!-- catalog:end -->');
    if (output !== html) fs.writeFileSync(htmlPath, output);
  }

  if (anyChange) {
    shopData.updatedAt = tehranDateIso();
    shopData.lastSyncedAt = new Date().toISOString();
  }

  const summary = {
    ok: true,
    changed: anyChange,
    priceOrRateChanged,
    usdRateOld,
    usdRateNew,
    usdRateChanged,
    detailsChanged, added, removed,
    checkedProducts: shopData.products.length,
    matchedProducts,
    checkedPlans,
    matchedPlans,
    changedPlansCount,
    stockChangedCount,
    updatedAt: shopData.updatedAt,
    persianDate: tehranPersianDate(),
    topChanges: changes.slice(0, 8),
  };

  if (!DRY_RUN && anyChange) {
    fs.writeFileSync(SHOP_JSON_PATH, `${JSON.stringify(shopData, null, 2)}\n`, 'utf8');
    const sitemap = path.join(REPO_ROOT, 'public/sitemap.xml');
    if (fs.existsSync(sitemap)) {
      const xml = fs.readFileSync(sitemap, 'utf8');
      fs.writeFileSync(sitemap, xml.replace(/(<loc>https:\/\/hooshyar-ai\.pages\.dev\/shop<\/loc>\s*<lastmod>)[^<]+/, (_, prefix) => prefix + shopData.updatedAt));
    }
    console.log(`[sync] Updated ${SHOP_JSON_PATH}`);
  } else if (!anyChange) {
    console.log('[sync] All prices, USD rate, and stock statuses are already up to date. No file changes needed.');
  } else {
    console.log('[sync] Dry run complete — no files modified.');
  }

  try {
    fs.writeFileSync(SUMMARY_OUT_PATH, JSON.stringify(summary, null, 2), 'utf8');
  } catch (err) {
    console.warn(`[sync] Could not write summary to ${SUMMARY_OUT_PATH}: ${err.message}`);
  }

  console.log(JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error('[sync] FATAL:', err);
  process.exit(1);
});
