/**
 * HooshYar AI — Direct Zibal Online Rial Payment Module (via jetacc.ir Static-IP Bridge)
 * --------------------------------------------------------------------------------------
 * - Verifies exact live Toman prices & stock directly from https://jetacc.ir WooCommerce Store API
 *   at checkout time (exact 1:1 price parity with jetacc.ir, zero client-side price trust).
 * - Supports both AI Store accounts/plans (from shop.json) and HooshYar B2B fixed packages
 *   (telegram_deposit 6M Toman / telegram_full 18M Toman).
 * - Signs requests & verifies webhooks with HMAC-SHA256 + 5-minute replay protection.
 * - Integrates natively into HooshYar's existing `order:ORD-XXXXXX` KV store & Telegram owner group CRM.
 */

const JET_STORE_API_BASE = 'https://jetacc.ir/wp-json/wc/store/v1/products';
const DEFAULT_ZIBAL_BRIDGE_URL = 'https://jetacc.ir/hooshyar-zibal-bridge.php';
const ORDER_ID_RE = /^(?:ORD|HY-PAY)-[A-Z0-9]{6,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const B2B_PAY_PACKAGES = {
  telegram_deposit: {
    id: 'telegram_deposit',
    slug: 'b2b-telegram-deposit',
    title: 'پیش‌پرداخت شروع پروژه اتوماسیون و ربات تلگرام (فاز ۱)',
    planName: 'پیش‌پرداخت فاز ۱ (یک‌سوم مبلغ پایه ۱۸ میلیون تومان)',
    priceToman: 6000000,
    priceUsd: 0,
    note: 'مبلغ کامل از فاکتور پکیج ۱۸ میلیون تومانی کسر می‌شود.',
  },
  telegram_full: {
    id: 'telegram_full',
    slug: 'b2b-telegram-full',
    title: 'پکیج کامل اتوماسیون و پنل مدیریتی تلگرام',
    planName: 'تسویه کامل پکیج پایه اتوماسیون تلگرام',
    priceToman: 18000000,
    priceUsd: 0,
    note: 'پاسخ‌گویی ۲۴ ساعته صوتی/متنی + پنل مدیریت تلگرام + آموزش عملی تیم.',
  },
};

export function toAsciiDigits(str = '') {
  return String(str)
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

export function normalizeIranMobile(raw = '') {
  let s = toAsciiDigits(raw).replace(/[\s\-().]/g, '');
  if (s.startsWith('+98')) s = `0${s.slice(3)}`;
  else if (s.startsWith('0098')) s = `0${s.slice(4)}`;
  else if (s.startsWith('98') && s.length === 12) s = `0${s.slice(2)}`;
  else if (s.startsWith('9') && s.length === 10) s = `0${s}`;
  return s;
}

export async function computeHmacSha256Hex(secret, message) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sigBuf = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return Array.from(new Uint8Array(sigBuf), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function getZibalBridgeConfig(env, getSecretFromEnvOrKv) {
  const [url, secret] = await Promise.all([
    getSecretFromEnvOrKv(env, 'ZIBAL_BRIDGE_URL', 'secret:zibal_bridge_url'),
    getSecretFromEnvOrKv(env, 'ZIBAL_BRIDGE_SECRET', 'secret:zibal_bridge_secret'),
  ]);
  return {
    url: url || DEFAULT_ZIBAL_BRIDGE_URL,
    secret: secret || '',
  };
}

async function fetchLiveJetItemPrice(sourceId, logJson) {
  if (!sourceId || Number(sourceId) <= 0) return null;
  try {
    const res = await fetch(`${JET_STORE_API_BASE}/${Number(sourceId)}`, {
      headers: {
        'User-Agent': 'HooshYar-PriceVerify/1.0',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(9000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const liveToman = Number(data?.prices?.price || 0);
    if (!Number.isFinite(liveToman) || liveToman < 1000) return null;
    return {
      priceToman: Math.round(liveToman),
      inStock: Boolean(data?.is_in_stock),
      permalink: String(data?.permalink || ''),
    };
  } catch (err) {
    logJson('zibal_live_jet_price_warn', { sourceId, error: String(err?.message || err) });
    return null;
  }
}

export async function handleZibalCreateApi(request, env, ctx, corsHeaders, deps) {
  const {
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
  } = deps;

  let body;
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) return jsonResponse({ ok: false, error: 'payload_too_large' }, 413, corsHeaders);
    body = JSON.parse(raw);
  } catch {
    return jsonResponse({ ok: false, error: 'invalid_json' }, 400, corsHeaders);
  }

  const itemType = body?.itemType === 'b2b_package' ? 'b2b_package' : 'ai_account';
  const customerName = sanitizeText(body?.customer?.name, 120);
  const customerPhone = normalizeIranMobile(sanitizeText(body?.customer?.phone, 32));
  const customerEmail = sanitizeText(body?.customer?.email, 140).toLowerCase();
  const customerTelegram = sanitizeText(body?.customer?.telegram, 80);

  const errors = {};
  if (customerName.length < 2) errors.name = 'نام و نام خانوادگی معتبر وارد کنید.';
  if (!/^09\d{9}$/.test(customerPhone)) errors.phone = 'شماره موبایل باید ۱۱ رقم و با 09 شروع شود.';
  if (!EMAIL_RE.test(customerEmail)) errors.email = 'ایمیل یا جیمیل معتبر وارد کنید.';
  if (Object.keys(errors).length > 0) {
    return jsonResponse({ ok: false, error: 'validation_failed', errors }, 400, corsHeaders);
  }

  let productSlug = '';
  let productTitle = '';
  let planId = '';
  let planName = '';
  let priceToman = 0;
  let priceUsd = 0;
  let jetUrl = '';
  let jetSourceId = 0;

  if (itemType === 'b2b_package') {
    const pkgId = sanitizeText(body?.packageId, 64);
    const pkg = B2B_PAY_PACKAGES[pkgId];
    if (!pkg) return jsonResponse({ ok: false, error: 'package_not_found' }, 404, corsHeaders);
    productSlug = pkg.slug;
    productTitle = pkg.title;
    planId = pkg.id;
    planName = pkg.planName;
    priceToman = pkg.priceToman;
    priceUsd = pkg.priceUsd;
  } else {
    const reqSlug = sanitizeText(body?.productSlug, 80).toLowerCase();
    const reqPlanId = sanitizeText(body?.planId, 80).toLowerCase();
    const siteUrl = env.SITE_URL || DEFAULT_SITE_URL;
    const catalog = await getShopCatalog(siteUrl);
    const product = (catalog?.products || []).find((p) => String(p.slug || '').toLowerCase() === reqSlug);
    if (!product) {
      return jsonResponse({ ok: false, error: 'product_not_found' }, 404, corsHeaders);
    }

    const plans = Array.isArray(product.plans) && product.plans.length
      ? product.plans
      : [{ id: product.slug, name: product.title, priceToman: product.priceToman, priceUsd: product.priceUsd, inStock: product.inStock !== false }];
    const plan = plans.find((pl) => String(pl.id || '').toLowerCase() === reqPlanId) || plans[0];
    if (!plan) {
      return jsonResponse({ ok: false, error: 'plan_not_found' }, 404, corsHeaders);
    }

    productSlug = product.slug;
    productTitle = product.title;
    planId = plan.id || product.slug;
    planName = plan.name || product.title;
    priceToman = Number(plan.priceToman || product.priceToman || 0);
    priceUsd = Number(plan.priceUsd || product.priceUsd || 0);
    jetUrl = product.jetUrl || '';
    jetSourceId = Number(plan.jetVariationId || product.jetProductId || 0);

    // Re-verify live exact Toman price & stock directly from jetacc.ir server-side!
    if (jetSourceId > 0) {
      const liveJet = await fetchLiveJetItemPrice(jetSourceId, logJson);
      if (liveJet) {
        if (!liveJet.inStock) {
          return jsonResponse(
            {
              ok: false,
              error: 'out_of_stock',
              message: 'این پلن در لحظه فعلی در منبع جت ناموجود شده است؛ لطفاً پلن دیگری انتخاب کنید.',
            },
            409,
            corsHeaders,
          );
        }
        priceToman = liveJet.priceToman;
        if (liveJet.permalink && !jetUrl) jetUrl = liveJet.permalink;
      }
    } else if (plan.inStock === false) {
      return jsonResponse(
        {
          ok: false,
          error: 'out_of_stock',
          message: 'این پلن در حال حاضر ناموجود است؛ لطفاً پلن دیگری انتخاب کنید.',
        },
        409,
        corsHeaders,
      );
    }

    if (!Number.isFinite(priceToman) || priceToman < 1000) {
      return jsonResponse({ ok: false, error: 'invalid_price' }, 400, corsHeaders);
    }
  }

  const amountRial = Math.round(priceToman) * 10;
  const orderId = `ORD-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
  const order = {
    orderId,
    createdAt: new Date().toISOString(),
    status: 'zibal_pending',
    itemType,
    productSlug,
    productTitle,
    planId,
    planName,
    priceToman: Math.round(priceToman),
    priceUsd,
    amountRial,
    paymentMethod: 'zibal',
    cryptoCoin: '',
    cryptoNetwork: '',
    customerName,
    contact: customerPhone,
    customerEmail,
    customerTelegram,
    jetUrl,
    jetSourceId,
    zibalTrackId: '',
    zibalRefNumber: '',
    zibalCardNumber: '',
    paidAt: '',
    note: customerTelegram ? `تلگرام: ${customerTelegram}` : '',
    source: 'web_zibal',
    telegramChatId: '',
  };

  await saveShopOrderRecord(env, order);
  ctx.waitUntil(recordSiteStat(env, 'lead'));

  const bridgeCfg = await getZibalBridgeConfig(env, getSecretFromEnvOrKv);
  const ownerChatId = await getOwnerChatId(env);
  const botUsername = (env.BOT_USERNAME || 'hoshyar_helpbot').replace(/^@/, '');
  const fallbackTelegramUrl = `https://t.me/${botUsername}?start=${encodeURIComponent(`pay_${planId.replace(/[^a-zA-Z0-9_-]/g, '')}_card`)}`;

  if (!bridgeCfg.url || !bridgeCfg.secret) {
    order.status = 'zibal_bridge_pending';
    order.bridgeError = 'bridge_secret_missing';
    await saveShopOrderRecord(env, order);
    if (ownerChatId) {
      ctx.waitUntil(
        telegramApi(env, 'sendMessage', {
          chat_id: ownerChatId,
          parse_mode: 'HTML',
          text: buildShopOrderOwnerText(order),
          reply_markup: buildShopOrderOwnerKeyboard(orderId, order.status, order.jetUrl),
        }).catch(() => {}),
      );
    }
    return jsonResponse(
      { ok: true, mode: 'pending_gateway', orderId, amountToman: order.priceToman, fallbackTelegramUrl },
      200,
      corsHeaders,
    );
  }

  const bridgePayload = {
    orderId,
    amountRial,
    mobile: customerPhone,
    description: `هوش‌یار | ${planName || productTitle} | ${customerName}`.slice(0, 220),
  };
  const rawPayload = JSON.stringify(bridgePayload);
  const ts = String(Math.floor(Date.now() / 1000));
  const sig = await computeHmacSha256Hex(bridgeCfg.secret, `${ts}.${rawPayload}`);

  try {
    const bridgeRes = await fetch(`${bridgeCfg.url}?action=request`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'X-Hooshyar-Ts': ts,
        'X-Hooshyar-Sig': sig,
        'User-Agent': 'HooshYar-Worker/1.0',
      },
      body: rawPayload,
      signal: AbortSignal.timeout(16000),
    });
    const bridgeData = await bridgeRes.json().catch(() => null);

    if (bridgeRes.ok && bridgeData?.ok && bridgeData?.paymentUrl) {
      order.zibalTrackId = String(bridgeData.trackId || '');
      await saveShopOrderRecord(env, order);
      logJson('zibal_payment_created', { orderId, trackId: order.zibalTrackId, priceToman: order.priceToman });
      return jsonResponse(
        {
          ok: true,
          mode: 'zibal',
          orderId,
          trackId: order.zibalTrackId,
          amountToman: order.priceToman,
          amountRial,
          paymentUrl: bridgeData.paymentUrl,
        },
        200,
        corsHeaders,
      );
    }

    const diag =
      bridgeRes.status === 404
        ? 'bridge_file_not_uploaded_on_jetacc'
        : bridgeData?.zibalResult
          ? `zibal_code_${bridgeData.zibalResult}_${bridgeData.zibalMessage || ''}`
          : `bridge_http_${bridgeRes.status}`;

    order.status = 'zibal_bridge_pending';
    order.bridgeError = diag.slice(0, 160);
    await saveShopOrderRecord(env, order);
    logJson('zibal_bridge_fallback', { orderId, httpStatus: bridgeRes.status, diag });

    if (ownerChatId) {
      ctx.waitUntil(
        telegramApi(env, 'sendMessage', {
          chat_id: ownerChatId,
          parse_mode: 'HTML',
          text: buildShopOrderOwnerText(order),
          reply_markup: buildShopOrderOwnerKeyboard(orderId, order.status, order.jetUrl),
        }).catch(() => {}),
      );
    }

    return jsonResponse(
      {
        ok: true,
        mode: 'pending_gateway',
        orderId,
        amountToman: order.priceToman,
        productTitle,
        planName,
        diagnosticCode: diag,
        fallbackTelegramUrl,
      },
      200,
      corsHeaders,
    );
  } catch (err) {
    order.status = 'zibal_bridge_pending';
    order.bridgeError = String(err?.message || err).slice(0, 140);
    await saveShopOrderRecord(env, order);
    logJson('zibal_bridge_exception', { orderId, error: order.bridgeError });

    if (ownerChatId) {
      ctx.waitUntil(
        telegramApi(env, 'sendMessage', {
          chat_id: ownerChatId,
          parse_mode: 'HTML',
          text: buildShopOrderOwnerText(order),
          reply_markup: buildShopOrderOwnerKeyboard(orderId, order.status, order.jetUrl),
        }).catch(() => {}),
      );
    }

    return jsonResponse(
      {
        ok: true,
        mode: 'pending_gateway',
        orderId,
        amountToman: order.priceToman,
        productTitle,
        planName,
        diagnosticCode: 'bridge_unreachable',
        fallbackTelegramUrl,
      },
      200,
      corsHeaders,
    );
  }
}

export async function handleZibalWebhookApi(request, env, ctx, deps) {
  const {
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
  } = deps;

  const bridgeCfg = await getZibalBridgeConfig(env, getSecretFromEnvOrKv);
  if (!bridgeCfg.secret) return jsonResponse({ ok: false, error: 'not_configured' }, 503);

  const tsStr = (request.headers.get('X-Hooshyar-Ts') || '').trim();
  const sig = (request.headers.get('X-Hooshyar-Sig') || '').trim().toLowerCase();
  const rawBody = await request.text();

  if (!/^\d+$/.test(tsStr) || !sig) return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
  if (Math.abs(Math.floor(Date.now() / 1000) - Number(tsStr)) > 300) {
    return jsonResponse({ ok: false, error: 'expired_timestamp' }, 401);
  }

  const expectedSig = await computeHmacSha256Hex(bridgeCfg.secret, `${tsStr}.${rawBody}`);
  if (!(await timingSafeEqualStr(sig, expectedSig))) {
    return jsonResponse({ ok: false, error: 'invalid_signature' }, 401);
  }

  let event;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ ok: false, error: 'invalid_json' }, 400);
  }

  const orderId = sanitizeText(event?.orderId, 40);
  if (!ORDER_ID_RE.test(orderId) || !env.BOT_STATE) {
    return jsonResponse({ ok: false, error: 'invalid_order' }, 400);
  }

  const order = await env.BOT_STATE.get(`order:${orderId}`, 'json').catch(() => null);
  if (!order) return jsonResponse({ ok: false, error: 'order_not_found' }, 404);

  if (order.status === 'zibal_paid' || order.status === 'delivered') {
    return jsonResponse({ ok: true, alreadyProcessed: true }, 200);
  }

  const paidAmountRial = Number(event?.paidAmountRial || 0);
  const expectedRial = Number(order.amountRial || Number(order.priceToman || 0) * 10);
  const amountMatches = paidAmountRial === 0 || paidAmountRial === expectedRial;
  const verified = Boolean(event?.verified) && amountMatches;

  order.zibalTrackId = sanitizeText(event?.trackId || order.zibalTrackId, 60);
  order.zibalResult = Number(event?.zibalResult || 0);
  order.updatedAt = new Date().toISOString();

  if (verified) {
    order.status = 'zibal_paid';
    order.zibalRefNumber = sanitizeText(event?.refNumber, 60);
    order.zibalCardNumber = sanitizeText(event?.cardNumber, 40);
    order.paidAt = sanitizeText(event?.paidAt, 60) || order.updatedAt;
  } else if (event?.cancelled) {
    order.status = 'cancelled';
  } else {
    order.status = 'zibal_failed';
  }

  await saveShopOrderRecord(env, order);
  logJson('zibal_webhook_processed', { orderId, status: order.status, refNumber: order.zibalRefNumber });

  if (order.status === 'zibal_paid') {
    const ownerChatId = await getOwnerChatId(env);
    if (ownerChatId) {
      ctx.waitUntil(
        telegramApi(env, 'sendMessage', {
          chat_id: ownerChatId,
          parse_mode: 'HTML',
          text: buildShopOrderOwnerText(order),
          reply_markup: buildShopOrderOwnerKeyboard(orderId, 'payment_approved', order.jetUrl),
        }).catch(() => {}),
      );
    }
  }

  return jsonResponse({ ok: true, status: order.status }, 200);
}

export async function handleZibalStatusApi(request, env, corsHeaders, deps) {
  const { jsonResponse, sanitizeText } = deps;
  const url = new URL(request.url);
  const orderId = sanitizeText(url.searchParams.get('order'), 40);
  if (!ORDER_ID_RE.test(orderId)) {
    return jsonResponse({ ok: false, error: 'invalid_order_id' }, 400, corsHeaders);
  }
  const order = env.BOT_STATE ? await env.BOT_STATE.get(`order:${orderId}`, 'json').catch(() => null) : null;
  if (!order) return jsonResponse({ ok: false, error: 'not_found' }, 404, corsHeaders);

  // Public-safe receipt projection (zero PII exposed)
  return jsonResponse(
    {
      ok: true,
      order: {
        orderId: order.orderId,
        status: order.status,
        productTitle: order.productTitle,
        planName: order.planName,
        priceToman: order.priceToman,
        refNumber: order.zibalRefNumber || '',
        trackId: order.zibalTrackId || '',
        paidAt: order.paidAt || '',
        createdAt: order.createdAt || '',
      },
    },
    200,
    { ...corsHeaders, 'Cache-Control': 'no-store' },
  );
}

export async function handleOwnerZibalPing(env, chatId, deps) {
  const { getSecretFromEnvOrKv, telegramApi, escapeHtml } = deps;
  const bridgeCfg = await getZibalBridgeConfig(env, getSecretFromEnvOrKv);
  if (!bridgeCfg.url || !bridgeCfg.secret) {
    await telegramApi(env, 'sendMessage', {
      chat_id: chatId,
      parse_mode: 'HTML',
      text: '⚠️ تنظیمات کلید پل زیبال در کلودفلر کامل نیست.',
    });
    return;
  }

  const ts = String(Math.floor(Date.now() / 1000));
  const sig = await computeHmacSha256Hex(bridgeCfg.secret, `${ts}.ping`);
  try {
    const res = await fetch(`${bridgeCfg.url}?action=ping`, {
      method: 'GET',
      headers: {
        'X-Hooshyar-Ts': ts,
        'X-Hooshyar-Sig': sig,
        'User-Agent': 'HooshYar-BridgeCheck/1.0',
      },
      signal: AbortSignal.timeout(12000),
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data?.ok) {
      await telegramApi(env, 'sendMessage', {
        chat_id: chatId,
        parse_mode: 'HTML',
        text:
          `✅ <b>پل پرداخت زیبال روی <code>${escapeHtml(data.host || 'jetacc.ir')}</code> کاملاً فعال و آماده دریافت پرداخت است!</b>\n\n` +
          `🔐 امضای امن HMAC: <b>تأیید شد</b>\n` +
          `💳 کد مرچنت زیبال: <b>${data.merchantConfigured ? 'تنظیم‌شده' : 'ناقص'}</b>\n` +
          `⚙️ PHP سرور: <code>${escapeHtml(data.php || '')}</code>`,
      });
    } else if (res.status === 404) {
      await telegramApi(env, 'sendMessage', {
        chat_id: chatId,
        parse_mode: 'HTML',
        text:
          `🟡 <b>فایل پل زیبال هنوز روی سرور <code>jetacc.ir</code> قرار نگرفته است (HTTP 404).</b>\n\n` +
          `به محض اینکه دوستتان فایل <code>hooshyar-zibal-bridge.php</code> را در مسیر اصلی سایت (کنار <code>wp-config.php</code>) آپلود کند، دوباره <code>/paytest</code> را بزنید تا اتصال مستقیم زیبال تأیید شود.`,
      });
    } else {
      await telegramApi(env, 'sendMessage', {
        chat_id: chatId,
        parse_mode: 'HTML',
        text: `❌ پاسخ غیرمنتظره از پل زیبال (HTTP ${res.status}):\n<code>${escapeHtml(JSON.stringify(data || {}).slice(0, 220))}</code>`,
      });
    }
  } catch (err) {
    await telegramApi(env, 'sendMessage', {
      chat_id: chatId,
      parse_mode: 'HTML',
      text: `❌ خطای ارتباط با <code>${escapeHtml(bridgeCfg.url)}</code>:\n<code>${escapeHtml(String(err?.message || err).slice(0, 180))}</code>`,
    });
  }
}
