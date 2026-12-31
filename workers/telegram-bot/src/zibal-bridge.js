/**
 * HooshYar AI — Direct Zibal Online Rial Payment Module (via jeeet.ir Static-IP Bridge v2)
 * -----------------------------------------------------------------------------------------
 * - Verifies exact live Toman prices & stock directly from https://jetacc.ir WooCommerce Store API
 *   at checkout time (exact 1:1 price parity with jetacc.ir, zero client-side price trust).
 * - Supports both AI Store accounts/plans (from shop.json) and HooshYar B2B fixed packages
 *   (telegram_deposit 6M Toman / telegram_full 18M Toman).
 * - Signs outbound bridge calls with HMAC-SHA256 + timestamp + atomic nonce (v2 protocol):
 *     X-Hooshyar-Ts, X-Hooshyar-Nonce, X-Hooshyar-Sig = HMAC(secret, `${ts}.${nonce}.${message}`).
 * - Reconciles payment verification authoritatively server-to-server via jeeet.ir `?action=status`
 *   (never trusting browser query parameters) and never stores card numbers.
 * - Integrates natively into HooshYar's existing `order:ORD-XXXXXX` KV store & Telegram owner group CRM.
 */

const JET_STORE_API_BASE = 'https://jetacc.ir/wp-json/wc/store/v1/products';
const DEFAULT_ZIBAL_BRIDGE_URL = 'https://shop.jeeet.ir/hooshyar-zibal-bridge.php';
const DEFAULT_WORKER_ORIGIN = 'https://hooshyar-telegram-bot.mostafahz1392.workers.dev';
const ORDER_ID_RE = /^(?:ORD|HY-PAY)-[A-Z0-9]{6,24}$/;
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

export function generateBridgeNonce() {
  return crypto.randomUUID().replace(/-/g, '');
}

export async function buildBridgeHmacHeaders(secret, message) {
  const ts = String(Math.floor(Date.now() / 1000));
  const nonce = generateBridgeNonce();
  const sig = await computeHmacSha256Hex(secret, `${ts}.${nonce}.${message}`);
  return {
    'X-Hooshyar-Ts': ts,
    'X-Hooshyar-Nonce': nonce,
    'X-Hooshyar-Sig': sig,
  };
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

function resolveWorkerReturnUrl(request) {
  try {
    const u = new URL(request.url);
    if (u.protocol === 'https:' && u.host) {
      return `${u.origin}/api/pay/zibal/return`;
    }
  } catch {}
  return `${DEFAULT_WORKER_ORIGIN}/api/pay/zibal/return`;
}

async function fetchLiveJetItemPrice(sourceId, logJson) {
  if (!sourceId || Number(sourceId) <= 0) return null;
  const maxAttempts = 2;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetch(`${JET_STORE_API_BASE}/${Number(sourceId)}`, {
        headers: {
          'User-Agent': 'HooshYar-PriceVerify/1.0',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(7500),
      });
      if (!res.ok) {
        logJson('zibal_live_jet_price_http_warn', { sourceId, status: res.status, attempt });
        if (res.status >= 500 && attempt < maxAttempts) continue;
        return null;
      }
      const data = await res.json();
      const liveToman = Number(data?.prices?.price || 0);
      if (!Number.isFinite(liveToman) || liveToman < 1000) return null;
      return {
        priceToman: Math.round(liveToman),
        inStock: Boolean(data?.is_in_stock) && data?.is_purchasable !== false,
        permalink: String(data?.permalink || ''),
      };
    } catch (err) {
      logJson('zibal_live_jet_price_warn', { sourceId, attempt, error: String(err?.message || err) });
      if (attempt >= maxAttempts) return null;
    }
  }
  return null;
}

async function notifyOwnerOnce(env, ctx, order, statusForKeyboard, flagField, deps) {
  if (!order || order[flagField]) return;
  const { getOwnerChatId, saveShopOrderRecord, telegramApi, buildShopOrderOwnerText, buildShopOrderOwnerKeyboard } = deps;
  order[flagField] = new Date().toISOString();
  await saveShopOrderRecord(env, order);
  const ownerChatId = await getOwnerChatId(env);
  if (!ownerChatId) return;
  const sendPromise = telegramApi(env, 'sendMessage', {
    chat_id: ownerChatId,
    parse_mode: 'HTML',
    text: buildShopOrderOwnerText(order),
    reply_markup: buildShopOrderOwnerKeyboard(order.orderId, statusForKeyboard, order.jetUrl),
  }).catch(() => {});
  if (ctx?.waitUntil) ctx.waitUntil(sendPromise);
  else await sendPromise;
}

/**
 * Authoritatively reconciles an order's payment state directly against jeeet.ir `?action=status`
 * over HTTPS (never trusting browser redirect query parameters).
 */
export async function reconcileOrderWithBridge(order, env, ctx, deps, statusHint = '') {
  if (!order || !ORDER_ID_RE.test(String(order.orderId || ''))) {
    return { order, reconciled: false, bridgeStatus: '' };
  }
  if (order.status === 'zibal_paid' || order.status === 'delivered') {
    return { order, reconciled: false, bridgeStatus: 'verified' };
  }

  const { sanitizeText, logJson, getSecretFromEnvOrKv, saveShopOrderRecord } = deps;
  const bridgeCfg = await getZibalBridgeConfig(env, getSecretFromEnvOrKv);
  if (!bridgeCfg.url || !bridgeCfg.secret) {
    return { order, reconciled: false, bridgeStatus: '' };
  }

  try {
    const statusUrl = `${bridgeCfg.url}?action=status&orderId=${encodeURIComponent(order.orderId)}`;
    const extraHeaders = await buildBridgeHmacHeaders(bridgeCfg.secret, `status:${order.orderId}`);
    const res = await fetch(statusUrl, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'HooshYar-Worker/2.0',
        ...extraHeaders,
      },
      signal: AbortSignal.timeout(10000),
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data?.ok && String(data.orderId || '') === order.orderId) {
      const bStatus = String(data.status || '').toLowerCase();
      const expectedRial = Number(order.amountRial || Number(order.priceToman || 0) * 10);
      const bridgeAmountRial = Number(data.amountRial || 0);
      const amountMismatch = bridgeAmountRial > 0 && expectedRial > 0 && bridgeAmountRial !== expectedRial;
      const trackMismatch =
        Boolean(order.zibalTrackId) &&
        Boolean(data.trackId) &&
        String(data.trackId) !== String(order.zibalTrackId);

      if (bStatus === 'verified') {
        if (amountMismatch || trackMismatch) {
          order.status = 'zibal_review';
          order.bridgeError = amountMismatch ? 'reconcile_amount_mismatch' : 'reconcile_track_mismatch';
          order.updatedAt = new Date().toISOString();
          delete order.zibalCardNumber;
          await saveShopOrderRecord(env, order);
          logJson('zibal_reconcile_mismatch_review', {
            orderId: order.orderId,
            expectedRial,
            bridgeAmountRial,
            trackMismatch,
          });
          await notifyOwnerOnce(env, ctx, order, 'zibal_review', 'ownerReviewNotifiedAt', deps);
          return { order, reconciled: true, bridgeStatus: 'review' };
        }

        order.status = 'zibal_paid';
        order.zibalRefNumber = sanitizeText(data.refNumber || order.zibalRefNumber, 60);
        if (data.trackId && !order.zibalTrackId) {
          order.zibalTrackId = sanitizeText(data.trackId, 60);
        }
        order.paidAt = sanitizeText(data.paidAt, 60) || order.paidAt || new Date().toISOString();
        order.updatedAt = new Date().toISOString();
        delete order.zibalCardNumber;
        await saveShopOrderRecord(env, order);
        logJson('zibal_reconciled_paid', {
          orderId: order.orderId,
          refNumber: order.zibalRefNumber,
          priceToman: order.priceToman,
        });
        await notifyOwnerOnce(env, ctx, order, 'payment_approved', 'ownerPaidNotifiedAt', deps);
        return { order, reconciled: true, bridgeStatus: 'verified' };
      }

      if ((bStatus === 'review' || statusHint === 'review') && order.status === 'zibal_pending') {
        order.status = 'zibal_review';
        order.updatedAt = new Date().toISOString();
        await saveShopOrderRecord(env, order);
        logJson('zibal_marked_review', { orderId: order.orderId, bridgeStatus: bStatus });
        await notifyOwnerOnce(env, ctx, order, 'zibal_review', 'ownerReviewNotifiedAt', deps);
        return { order, reconciled: true, bridgeStatus: 'review' };
      }

      if (
        (bStatus === 'cancelled' || bStatus === 'failed' || statusHint === 'failed' || statusHint === 'cancelled') &&
        order.status === 'zibal_pending'
      ) {
        order.status = bStatus === 'cancelled' || statusHint === 'cancelled' ? 'cancelled' : 'zibal_failed';
        order.updatedAt = new Date().toISOString();
        await saveShopOrderRecord(env, order);
        logJson('zibal_marked_unpaid', { orderId: order.orderId, status: order.status, bridgeStatus: bStatus });
        return { order, reconciled: true, bridgeStatus: bStatus || statusHint };
      }

      return { order, reconciled: false, bridgeStatus: bStatus };
    }
  } catch (err) {
    logJson('zibal_reconcile_warn', {
      orderId: order.orderId,
      error: String(err?.message || err).slice(0, 140),
    });
  }

  return { order, reconciled: false, bridgeStatus: '' };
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

  const expectedPriceToman = Math.round(Number(body?.expectedPriceToman || 0));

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
    if (expectedPriceToman > 0 && expectedPriceToman !== priceToman) {
      return jsonResponse(
        {
          ok: false,
          error: 'price_changed',
          oldPriceToman: expectedPriceToman,
          newPriceToman: priceToman,
          productTitle,
          planName,
          message: 'مبلغ پکیج به‌روزرسانی شده است. لطفاً مبلغ جدید را بررسی و دوباره تأیید کنید.',
        },
        409,
        corsHeaders,
      );
    }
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
    const catalogPriceToman = Math.round(Number(plan.priceToman || product.priceToman || 0));
    priceUsd = Number(plan.priceUsd || product.priceUsd || 0);
    jetUrl = product.jetUrl || '';
    jetSourceId = Number(plan.jetVariationId || product.jetProductId || 0);

    // Strictly verify live price & stock from jetacc.ir — fail closed on API outage (never charge stale price)
    if (!jetSourceId || jetSourceId <= 0) {
      logJson('zibal_missing_jet_source_id', { productSlug, planId });
      return jsonResponse(
        {
          ok: false,
          error: 'live_price_unavailable',
          message: 'امکان استعلام لحظه‌ای قیمت و موجودی این پلن فراهم نیست. لطفاً از طریق ربات تلگرام اقدام کنید.',
        },
        503,
        corsHeaders,
      );
    }

    const liveJet = await fetchLiveJetItemPrice(jetSourceId, logJson);
    if (!liveJet) {
      logJson('zibal_live_price_fail_closed', { productSlug, planId, jetSourceId });
      return jsonResponse(
        {
          ok: false,
          error: 'live_price_unavailable',
          message: 'امکان بررسی لحظه‌ای قیمت و موجودی در حال حاضر فراهم نیست. برای جلوگیری از پرداخت با قیمت قدیمی یا موجودی نامعتبر، لطفاً چند دقیقه دیگر دوباره تلاش کنید یا از طریق ربات تلگرام اقدام کنید.',
        },
        503,
        corsHeaders,
      );
    }

    if (!liveJet.inStock) {
      return jsonResponse(
        {
          ok: false,
          error: 'out_of_stock',
          message: 'این پلن در لحظه فعلی ناموجود شده است؛ لطفاً پلن دیگری انتخاب کنید.',
        },
        409,
        corsHeaders,
      );
    }

    const clientShownToman = expectedPriceToman > 0 ? expectedPriceToman : catalogPriceToman;
    if (clientShownToman > 0 && liveJet.priceToman !== clientShownToman) {
      logJson('zibal_price_changed_reconfirm', {
        productSlug,
        planId,
        oldPriceToman: clientShownToman,
        newPriceToman: liveJet.priceToman,
      });
      return jsonResponse(
        {
          ok: false,
          error: 'price_changed',
          oldPriceToman: clientShownToman,
          newPriceToman: liveJet.priceToman,
          productTitle,
          planName,
          message: 'قیمت این پلن هم‌اکنون به‌روزرسانی شده است. لطفاً مبلغ جدید را بررسی و برای انتقال به درگاه دوباره تأیید کنید.',
        },
        409,
        corsHeaders,
      );
    }

    priceToman = liveJet.priceToman;
    if (liveJet.permalink && !jetUrl) jetUrl = liveJet.permalink;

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

  const returnUrl = resolveWorkerReturnUrl(request);
  const bridgePayload = {
    orderId,
    amountRial,
    returnUrl,
    mobile: customerPhone,
    description: `هوش‌یار | ${planName || productTitle} | ${customerName}`.slice(0, 200),
  };
  const rawPayload = JSON.stringify(bridgePayload);
  const hmacHeaders = await buildBridgeHmacHeaders(bridgeCfg.secret, rawPayload);

  try {
    const bridgeRes = await fetch(`${bridgeCfg.url}?action=request`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        ...hmacHeaders,
        'User-Agent': 'HooshYar-Worker/2.0',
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
        ? 'bridge_file_not_uploaded_on_jeeet'
        : bridgeData?.zibalResult
          ? `zibal_code_${bridgeData.zibalResult}_${bridgeData.zibalMessage || ''}`
          : bridgeData?.error
            ? `bridge_${bridgeData.error}_http_${bridgeRes.status}`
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

export async function handleZibalReturnApi(request, env, ctx, deps) {
  const { DEFAULT_SITE_URL, sanitizeText } = deps;
  const url = new URL(request.url);
  const siteBase = (env.SITE_URL || DEFAULT_SITE_URL).replace(/\/$/, '');
  const shopPath = siteBase.includes('.github.io') ? '/shop.html' : '/shop';
  const target = new URL(`${siteBase}${shopPath}`);

  const orderId = sanitizeText(url.searchParams.get('orderId') || url.searchParams.get('order') || '', 40);
  const rawHint = sanitizeText(url.searchParams.get('status') || url.searchParams.get('payment') || '', 32).toLowerCase();
  const statusHint = rawHint === 'paid' || rawHint === 'success'
    ? 'paid'
    : rawHint === 'review'
      ? 'review'
      : rawHint === 'cancelled'
        ? 'cancelled'
        : 'failed';

  if (ORDER_ID_RE.test(orderId) && env.BOT_STATE) {
    const order = await env.BOT_STATE.get(`order:${orderId}`, 'json').catch(() => null);
    if (order) {
      await reconcileOrderWithBridge(order, env, ctx, deps, statusHint);
      target.searchParams.set('order', orderId);
      if (order.status === 'zibal_paid' || order.status === 'delivered') {
        target.searchParams.set('payment', 'success');
        if (order.zibalRefNumber) target.searchParams.set('ref', order.zibalRefNumber);
        if (order.zibalTrackId) target.searchParams.set('track', order.zibalTrackId);
      } else if (order.status === 'zibal_review' || statusHint === 'review') {
        target.searchParams.set('payment', 'review');
      } else if (order.status === 'cancelled' || statusHint === 'cancelled') {
        target.searchParams.set('payment', 'cancelled');
      } else {
        target.searchParams.set('payment', 'failed');
      }
      return new Response(null, {
        status: 302,
        headers: {
          Location: target.toString(),
          'Cache-Control': 'no-store, no-cache, must-revalidate',
        },
      });
    }
  }

  // Fallback when no matching KV order exists — never assert payment=success without server verification
  if (orderId && ORDER_ID_RE.test(orderId)) target.searchParams.set('order', orderId);
  target.searchParams.set('payment', statusHint === 'review' ? 'review' : statusHint === 'cancelled' ? 'cancelled' : 'failed');
  return new Response(null, {
    status: 302,
    headers: {
      Location: target.toString(),
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    },
  });
}

export async function handleZibalWebhookApi(request, env, ctx, deps) {
  const {
    jsonResponse,
    sanitizeText,
    timingSafeEqualStr,
    logJson,
    getSecretFromEnvOrKv,
    saveShopOrderRecord,
  } = deps;

  const bridgeCfg = await getZibalBridgeConfig(env, getSecretFromEnvOrKv);
  if (!bridgeCfg.secret) return jsonResponse({ ok: false, error: 'not_configured' }, 503);

  const tsStr = (request.headers.get('X-Hooshyar-Ts') || '').trim();
  const nonce = (request.headers.get('X-Hooshyar-Nonce') || '').trim();
  const sig = (request.headers.get('X-Hooshyar-Sig') || '').trim().toLowerCase();
  const rawBody = await request.text();

  if (!/^\d+$/.test(tsStr) || !/^[a-zA-Z0-9_-]{16,64}$/.test(nonce) || !sig) {
    return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
  }
  if (Math.abs(Math.floor(Date.now() / 1000) - Number(tsStr)) > 300) {
    return jsonResponse({ ok: false, error: 'expired_timestamp' }, 401);
  }

  const signedMsg = `${tsStr}.${nonce}.${rawBody}`;
  const expectedSig = await computeHmacSha256Hex(bridgeCfg.secret, signedMsg);
  if (!(await timingSafeEqualStr(sig, expectedSig))) {
    return jsonResponse({ ok: false, error: 'invalid_signature' }, 401);
  }

  // Reject replayed webhook nonces within the replay window
  if (env.BOT_STATE) {
    const nonceKey = `nonce:zibal_wh:${nonce}`;
    const alreadySeen = await env.BOT_STATE.get(nonceKey).catch(() => null);
    if (alreadySeen) {
      return jsonResponse({ ok: false, error: 'replay_detected' }, 401);
    }
    await env.BOT_STATE.put(nonceKey, tsStr, { expirationTtl: 600 }).catch(() => {});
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
  const amountMatches = paidAmountRial > 0 && paidAmountRial === expectedRial;
  const trackMismatch =
    Boolean(order.zibalTrackId) &&
    Boolean(event?.trackId) &&
    String(event.trackId) !== String(order.zibalTrackId);
  const verified = Boolean(event?.verified) && amountMatches && !trackMismatch;

  if (!trackMismatch) {
    order.zibalTrackId = sanitizeText(event?.trackId || order.zibalTrackId, 60);
  }
  order.zibalResult = Number(event?.zibalResult || 0);
  order.updatedAt = new Date().toISOString();
  delete order.zibalCardNumber;

  if (verified) {
    order.status = 'zibal_paid';
    order.zibalRefNumber = sanitizeText(event?.refNumber, 60);
    order.paidAt = sanitizeText(event?.paidAt, 60) || order.updatedAt;
  } else if (event?.review || (Boolean(event?.verified) && (!amountMatches || trackMismatch))) {
    order.status = 'zibal_review';
    order.bridgeError = trackMismatch ? 'webhook_track_mismatch' : !amountMatches ? 'webhook_amount_mismatch' : 'webhook_review';
  } else if (event?.cancelled) {
    order.status = 'cancelled';
  } else {
    order.status = 'zibal_failed';
  }

  await saveShopOrderRecord(env, order);
  logJson('zibal_webhook_processed', { orderId, status: order.status, refNumber: order.zibalRefNumber });

  if (order.status === 'zibal_paid') {
    await notifyOwnerOnce(env, ctx, order, 'payment_approved', 'ownerPaidNotifiedAt', deps);
  } else if (order.status === 'zibal_review') {
    await notifyOwnerOnce(env, ctx, order, 'zibal_review', 'ownerReviewNotifiedAt', deps);
  }

  return jsonResponse({ ok: true, status: order.status }, 200);
}

export async function handleZibalStatusApi(request, env, ctx, corsHeaders, deps) {
  const { jsonResponse, sanitizeText } = deps;
  const url = new URL(request.url);
  const orderId = sanitizeText(url.searchParams.get('order') || url.searchParams.get('orderId') || '', 40);
  if (!ORDER_ID_RE.test(orderId)) {
    return jsonResponse({ ok: false, error: 'invalid_order_id' }, 400, corsHeaders);
  }
  const order = env.BOT_STATE ? await env.BOT_STATE.get(`order:${orderId}`, 'json').catch(() => null) : null;
  if (!order) return jsonResponse({ ok: false, error: 'not_found' }, 404, corsHeaders);

  // If still pending/review, reconcile once directly with jeeet.ir bridge over HTTPS
  if (order.status === 'zibal_pending' || order.status === 'zibal_review') {
    await reconcileOrderWithBridge(order, env, ctx, deps);
  }

  // Public-safe receipt projection (zero PII / zero cardNumber exposed)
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

  const hmacHeaders = await buildBridgeHmacHeaders(bridgeCfg.secret, 'ping');
  try {
    const res = await fetch(`${bridgeCfg.url}?action=ping`, {
      method: 'GET',
      headers: {
        ...hmacHeaders,
        'User-Agent': 'HooshYar-BridgeCheck/2.0',
      },
      signal: AbortSignal.timeout(12000),
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data?.ok) {
      const hostLabel = data.host || new URL(bridgeCfg.url).host;
      const verLabel = data.version ? `<code>${escapeHtml(data.version)}</code>` : 'فعال';
      const modeLabel = data.sandboxMode ? '🧪 آزمایشی (Sandbox)' : '🟢 عملیاتی (Production)';
      await telegramApi(env, 'sendMessage', {
        chat_id: chatId,
        parse_mode: 'HTML',
        text:
          `✅ <b>پل پرداخت زیبال روی <code>${escapeHtml(hostLabel)}</code> کاملاً فعال و آماده دریافت پرداخت است!</b>\n\n` +
          `🔐 احراز هویت HMAC + Nonce: <b>تأیید شد</b>\n` +
          `💳 حالت درگاه: <b>${modeLabel}</b>\n` +
          `🧩 نسخه پل: ${verLabel}\n` +
          `⚙️ PHP سرور: <code>${escapeHtml(data.php || '')}</code>`,
      });
    } else if (res.status === 401) {
      await telegramApi(env, 'sendMessage', {
        chat_id: chatId,
        parse_mode: 'HTML',
        text:
          `❌ <b>خطای احراز هویت پل زیبال (HTTP 401 — unauthorized)</b>\n\n` +
          `• ارتباط با <code>${escapeHtml(bridgeCfg.url)}</code> برقرار است، اما امضای HMAC + Nonce رد شد.\n` +
          `• بررسی کنید فایل <code>/etc/hooshyar-bridge/env.php</code> روی سرور <code>jeeet.ir</code> مقدار دقیق <code>HOOSHYAR_BRIDGE_SECRET</code> (همسان با کلید <code>secret:zibal_bridge_secret</code> در کلودفلر) را داشته باشد، بدون کامنت باشد، دسترسی <code>0640 root:www-data</code> داشته باشد و نسخه PHP نصب‌شده روی سرور با پروتکل v2 همسان باشد.`,
      });
    } else if (res.status === 503) {
      await telegramApi(env, 'sendMessage', {
        chat_id: chatId,
        parse_mode: 'HTML',
        text:
          `🟡 <b>پل زیبال روی <code>jeeet.ir</code> هنوز پیکربندی نشده است (HTTP 503).</b>\n\n` +
          `مقادیر <code>HOOSHYAR_ZIBAL_MERCHANT</code> و <code>HOOSHYAR_BRIDGE_SECRET</code> را در <code>/etc/hooshyar-bridge/env.php</code> تنظیم و دوباره <code>/paytest</code> بزنید.`,
      });
    } else if (res.status === 404) {
      await telegramApi(env, 'sendMessage', {
        chat_id: chatId,
        parse_mode: 'HTML',
        text:
          `🟡 <b>فایل پل زیبال هنوز روی دامنه <code>jeeet.ir</code> فعال نشده است (HTTP 404).</b>\n\n` +
          `پس از نصب فایل <code>hooshyar-zibal-bridge.php</code> در <code>/var/www/hooshyar-bridge</code> و ری‌لود Nginx، دوباره <code>/paytest</code> را بزنید.`,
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
