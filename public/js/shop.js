import { SITE_CONFIG } from './config.js';
import { renderServiceIconHtml } from './shop-icons.js';

const WORKER_BASE = (SITE_CONFIG.telegram?.webhookUrl || '').replace(/\/api\/consultation$/, '');
const BOT_USERNAME = (SITE_CONFIG.telegram?.assistantUsername || 'hoshyar_helpbot').replace(/^@/, '');
// Direct gateway bridge between HooshYar and JetAcc is temporarily paused (bridge files preserved for later resumption).
// While paused: HooshYar handles Card-to-Card & Crypto (via Telegram), and online bank gateway buyers go directly to the product page on jetacc.ir.
const ZIBAL_BRIDGE_PAUSED = true;
const JETACC_FALLBACK_URL = 'https://jetacc.ir/#shop';
const AUTHORIZED_ZIBAL_HOST = 'shop.jeeet.ir';
const AUTHORIZED_ZIBAL_CHECKOUT_URL = 'https://shop.jeeet.ir/checkout/';
const CRYPTO_MIN_USD = 10;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function isExternalZibalOrigin() {
  const host = (window.location.hostname || '').toLowerCase();
  return host !== AUTHORIZED_ZIBAL_HOST && host !== 'localhost' && host !== '127.0.0.1';
}

function buildAuthorizedCheckoutUrl(product, plan) {
  const url = new URL(AUTHORIZED_ZIBAL_CHECKOUT_URL);
  if (product?.isB2bPackage) {
    url.searchParams.set('package', plan?.id || 'telegram_full');
  } else {
    url.searchParams.set('product', product?.slug || '');
    if (plan?.id) url.searchParams.set('plan', plan.id);
  }
  return url.toString();
}

const B2B_PACKAGE_MODAL_PRODUCT = {
  slug: 'b2b-telegram-automation',
  isB2bPackage: true,
  title: 'پکیج اتوماسیون و پنل مدیریتی تلگرام هوش‌یار',
  brand: 'HooshYar B2B',
  categoryFa: 'اتوماسیون سازمانی',
  accent: '#7b68c8',
  description:
    'راه‌اندازی دستیار هوشمند ۲۴ ساعته مشتریان در تلگرام، ثبت خودکار سفارش و سرنخ، پنل مدیریت اختصاصی و آموزش عملی تیم. می‌توانید کل پکیج پایه یا پیش‌پرداخت فاز اول را از طریق کارت‌به‌کارت و هماهنگی مستقیم در تلگرام ثبت کنید.',
  plans: [
    {
      id: 'telegram_deposit',
      name: 'پیش‌پرداخت شروع پروژه — فاز ۱ (یک‌سوم مبلغ پایه)',
      duration: 'فاز ۱ · قابل کسر از فاکتور کل',
      priceToman: 6000000,
      priceUsd: 0,
      inStock: true,
      note: 'جلسه معماری اختصاصی + راه‌اندازی نسخه اولیه ربات و اتصال پنل مدیریت',
    },
    {
      id: 'telegram_full',
      name: 'پکیج کامل اتوماسیون و پنل مدیریتی تلگرام',
      duration: 'پکیج کامل پایه',
      priceToman: 18000000,
      priceUsd: 0,
      inStock: true,
      note: 'پاسخ‌گویی ۲۴ ساعته صوتی و متنی + ثبت سفارش + پنل مدیریت + آموزش تیم',
    },
  ],
};

const state = {
  data: null,
  category: 'all',
  query: '',
  sort: 'featured',
  currency: 'toman', // 'toman' | 'usd'
  activeProduct: null,
  selectedPlanIndex: 0,
  paymentMethod: ZIBAL_BRIDGE_PAUSED ? 'card' : 'zibal', // 'card' | 'crypto' | 'zibal'
  cryptoCoin: 'USDT', // 'USDT' | 'USDC'
  usdtNetwork: 'BEP20', // 'BEP20' | 'ERC20'
  submittingZibal: false,
};

const els = {
  resultBanner: document.getElementById('payment-result-banner'),
  grid: document.getElementById('products-grid'),
  cats: document.getElementById('cat-pills'),
  search: document.getElementById('shop-search'),
  sort: document.getElementById('shop-sort'),
  count: document.getElementById('catalog-count'),
  usdRate: document.getElementById('usd-rate-badge'),
  currencyBtns: document.querySelectorAll('[data-currency]'),
  themeToggle: document.getElementById('theme-toggle'),
  menuBtn: document.getElementById('site-menu-btn'),
  drawer: document.getElementById('site-drawer'),
  modal: document.getElementById('order-modal'),
  modalClose: document.getElementById('modal-close'),
  modalIcon: document.getElementById('modal-icon'),
  modalBrand: document.getElementById('modal-brand'),
  modalTitle: document.getElementById('modal-title'),
  modalDesc: document.getElementById('modal-desc'),
  modalPlans: document.getElementById('modal-plans'),
  payZibalBtn: document.getElementById('pay-zibal-btn'),
  payCardBtn: document.getElementById('pay-card-btn'),
  payCryptoBtn: document.getElementById('pay-crypto-btn'),
  cryptoLimitBadge: document.getElementById('crypto-limit-badge'),
  cryptoBtnSub: document.getElementById('crypto-btn-sub'),
  cryptoSubbox: document.getElementById('crypto-subbox'),
  coinBtns: document.querySelectorAll('[data-coin]'),
  usdtNetWrap: document.getElementById('usdt-network-wrap'),
  netBtns: document.querySelectorAll('[data-network]'),
  payNote: document.getElementById('pay-note'),
  jetCheckoutWrap: document.getElementById('jet-checkout-wrap'),
  jetCheckoutBtn: document.getElementById('jet-checkout-btn'),
  zibalForm: document.getElementById('zibal-checkout-form'),
  zibalName: document.getElementById('zibal-name'),
  zibalPhone: document.getElementById('zibal-phone'),
  zibalEmail: document.getElementById('zibal-email'),
  zibalTelegram: document.getElementById('zibal-telegram'),
  zibalSubmitBtn: document.getElementById('zibal-submit-btn'),
  zibalFeedback: document.getElementById('zibal-feedback'),
  tgCheckoutWrap: document.getElementById('tg-checkout-wrap'),
  tgCheckoutBtn: document.getElementById('tg-checkout-btn'),
};

function fmtToman(n) {
  return `${Number(n || 0).toLocaleString('fa-IR')} تومان`;
}

function fmtUsd(n) {
  const num = Number(n || 0);
  return `$${Number.isInteger(num) ? num : num.toFixed(2)} USDT/USDC`;
}

function toAsciiDigits(str = '') {
  return String(str)
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

function normalizeIranMobile(raw = '') {
  let s = toAsciiDigits(raw).replace(/[\s\-().]/g, '');
  if (s.startsWith('+98')) s = `0${s.slice(3)}`;
  else if (s.startsWith('0098')) s = `0${s.slice(4)}`;
  else if (s.startsWith('98') && s.length === 12) s = `0${s.slice(2)}`;
  else if (s.startsWith('9') && s.length === 10) s = `0${s}`;
  return s;
}

function escapeHtml(str = '') {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function initTheme() {
  const urlTheme = new URLSearchParams(window.location.search).get('theme');
  const saved = urlTheme || localStorage.getItem(SITE_CONFIG.themeStorageKey || 'b2b_landing_theme');
  const theme = saved === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', theme);
  els.themeToggle?.addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem(SITE_CONFIG.themeStorageKey || 'b2b_landing_theme', next);
  });
}

function initHamburgerMenu() {
  const btn = els.menuBtn;
  const drawer = els.drawer;
  if (!btn || !drawer) return;
  const setOpen = (open) => {
    btn.setAttribute('aria-expanded', String(open));
    drawer.hidden = !open;
  };
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    setOpen(drawer.hidden);
  });
  document.addEventListener('click', (e) => {
    if (!drawer.hidden && !drawer.contains(e.target) && !btn.contains(e.target)) {
      setOpen(false);
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !drawer.hidden) setOpen(false);
  });
}

function trackVisit() {
  if (!WORKER_BASE || ['localhost', '127.0.0.1', ''].includes(window.location.hostname)) return;
  fetch(`${WORKER_BASE}/api/track`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ page: 'shop' }),
    keepalive: true,
  }).catch(() => {});
}

function renderCategories() {
  if (!state.data || !els.cats) return;
  els.cats.innerHTML = state.data.categories
    .map((cat) => {
      const count =
        cat.id === 'all'
          ? state.data.products.length
          : state.data.products.filter((p) => p.category === cat.id).length;
      const active = state.category === cat.id ? 'is-active' : '';
      return `<button type="button" class="cat-pill ${active}" data-cat="${cat.id}">${escapeHtml(cat.fa)} (${count.toLocaleString('fa-IR')})</button>`;
    })
    .join('');

  els.cats.querySelectorAll('[data-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.category = btn.dataset.cat;
      renderCategories();
      renderProducts();
    });
  });
}

function getFilteredProducts() {
  if (!state.data) return [];
  const q = state.query.trim().toLowerCase();
  let list = state.data.products.filter((p) => {
    if (state.category !== 'all' && p.category !== state.category) return false;
    if (!q) return true;
    const hay = `${p.title} ${p.titleEn || ''} ${p.brand} ${p.categoryFa} ${p.description} ${(p.plans || []).map((pl) => pl.name).join(' ')}`.toLowerCase();
    return hay.includes(q);
  });

  if (state.sort === 'cheapest') {
    list.sort((a, b) => a.priceToman - b.priceToman);
  } else if (state.sort === 'expensive') {
    list.sort((a, b) => b.priceToman - a.priceToman);
  } else if (state.sort === 'brand') {
    list.sort((a, b) => a.brand.localeCompare(b.brand));
  }
  return list;
}

function renderProducts() {
  const list = getFilteredProducts();
  if (els.count) {
    els.count.textContent = `نمایش ${list.length.toLocaleString('fa-IR')} ابزار`;
  }

  if (!list.length) {
    els.grid.innerHTML = `<div class="empty-state">هیچ ابزاری با عبارت «${escapeHtml(state.query)}» پیدا نشد. عبارت دیگری جستجو کنید یا روی «همه ابزارها» بزنید.</div>`;
    return;
  }

  els.grid.innerHTML = list
    .map((p) => {
      const plansCount = Array.isArray(p.plans) ? p.plans.length : 1;
      const mainPrice = state.currency === 'usd' ? fmtUsd(p.priceUsd) : fmtToman(p.priceToman);
      const subPrice = state.currency === 'usd' ? `معادل ${fmtToman(p.priceToman)}` : `معادل ${fmtUsd(p.priceUsd)}`;
      const badgeHtml = p.badge ? `<span class="featured-badge">${escapeHtml(p.badge)}</span>` : '';
      const plansChip = plansCount > 1 ? `<span>${plansCount.toLocaleString('fa-IR')} پلن</span>` : '';

      return `
        <article class="product-card">
          <div class="product-card-top">
            <div class="product-brand-row">
              ${renderServiceIconHtml(p.slug, p.accent)}
              <span class="brand-chip">
                <span class="brand-dot-sm" style="background:${escapeHtml(p.accent || '#7b68c8')}"></span>
                <span>${escapeHtml(p.brand)}</span>
              </span>
            </div>
            ${badgeHtml}
          </div>

          <h3>${escapeHtml(p.title)}</h3>
          <p class="product-desc">${escapeHtml(p.description)}</p>

          <div class="product-meta-row">
            <span>مدت: ${escapeHtml(p.duration || 'متنوع')}</span>
            <span>${escapeHtml(p.categoryFa)}</span>
            ${plansChip}
          </div>

          <div class="product-price-box">
            <div class="price-main">
              <span class="price-label">${plansCount > 1 ? 'شروع قیمت از' : 'قیمت اشتراک'}</span>
              <strong class="price-value">${mainPrice}</strong>
              <span class="price-sub">${subPrice}</span>
            </div>

            <button type="button" class="btn-buy" data-open-product="${escapeHtml(p.slug)}">
              ${p.inStock === false ? 'ناموجود · جزئیات' : 'خرید و پرداخت'}
            </button>
          </div>
        </article>
      `;
    })
    .join('');

  els.grid.querySelectorAll('[data-open-product]').forEach((btn) => {
    btn.addEventListener('click', () => openProductModal(btn.dataset.openProduct));
  });
}

function getSelectedPlan() {
  const p = state.activeProduct;
  if (!p) return null;
  const plans =
    Array.isArray(p.plans) && p.plans.length
      ? p.plans
      : [
          {
            id: p.slug,
            name: p.title,
            duration: p.duration,
            priceToman: p.priceToman,
            priceUsd: p.priceUsd,
            inStock: p.inStock !== false,
            note: p.description,
          },
        ];
  return plans[state.selectedPlanIndex] || plans[0];
}

function buildTelegramDeepLink(plan) {
  if (state.activeProduct?.isB2bPackage) {
    return `https://t.me/${BOT_USERNAME}?start=consult`;
  }
  const safePlanId = String(plan?.id || state.activeProduct?.slug || 'shop').replace(/[^a-zA-Z0-9_-]/g, '');
  let suffix = 'card';
  if (state.paymentMethod === 'crypto' && Number(plan?.priceUsd || 0) >= CRYPTO_MIN_USD) {
    if (state.cryptoCoin === 'USDC') {
      suffix = 'usdc';
    } else {
      suffix = state.usdtNetwork === 'ERC20' ? 'usdt_erc20' : 'usdt_bep20';
    }
  }
  return `https://t.me/${BOT_USERNAME}?start=${encodeURIComponent(`pay_${safePlanId}_${suffix}`)}`;
}

function setZibalFeedback(kind, html) {
  if (!els.zibalFeedback) return;
  if (!html) {
    els.zibalFeedback.hidden = true;
    els.zibalFeedback.innerHTML = '';
    els.zibalFeedback.className = 'order-feedback';
    return;
  }
  els.zibalFeedback.hidden = false;
  els.zibalFeedback.className = `order-feedback is-${kind}`;
  els.zibalFeedback.innerHTML = html;
}

function updatePaymentUI() {
  const plan = getSelectedPlan();
  const product = state.activeProduct;
  const isB2b = Boolean(product?.isB2bPackage);
  const planUsd = Number(plan?.priceUsd || 0);
  const planInStock = plan?.inStock !== false;
  const cryptoAllowed = !isB2b && planUsd >= CRYPTO_MIN_USD;
  const gatewayAvailable = ZIBAL_BRIDGE_PAUSED ? !isB2b : true;

  if (!cryptoAllowed && state.paymentMethod === 'crypto') {
    state.paymentMethod = ZIBAL_BRIDGE_PAUSED ? 'card' : 'zibal';
  }
  if (!gatewayAvailable && state.paymentMethod === 'zibal') {
    state.paymentMethod = 'card';
  }

  if (els.payZibalBtn) {
    els.payZibalBtn.hidden = !gatewayAvailable;
  }
  if (els.payCryptoBtn) {
    els.payCryptoBtn.hidden = isB2b;
    els.payCryptoBtn.disabled = !cryptoAllowed;
    els.payCryptoBtn.classList.toggle('is-disabled', !cryptoAllowed);
  }
  els.payCardBtn?.classList.toggle('pay-btn-wide', isB2b);

  if (!ZIBAL_BRIDGE_PAUSED) {
    const zibalSubEl = els.payZibalBtn?.querySelector('small');
    if (zibalSubEl) {
      zibalSubEl.textContent = isB2b
        ? 'پرداخت آنی با کارت‌های بانکی شتاب · کد رهگیری رسمی فوری و هماهنگی شروع پروژه'
        : 'پرداخت آنی با کارت‌های بانکی شتاب · کد رهگیری رسمی فوری';
    }
  }
  if (els.cryptoLimitBadge) {
    els.cryptoLimitBadge.textContent = cryptoAllowed ? 'بالای ۱۰ دلار ✓' : 'فقط بالای ۱۰ دلار';
  }
  if (els.cryptoBtnSub) {
    els.cryptoBtnSub.textContent = cryptoAllowed
      ? 'USDT (فقط شبکه‌های ERC20 و BEP20) و USDC'
      : `این پلن $${Number.isInteger(planUsd) ? planUsd : planUsd.toFixed(2)} است؛ پرداخت کریپتو فقط بالای ۱۰ دلار فعال است.`;
  }

  const isZibal = state.paymentMethod === 'zibal' && gatewayAvailable;
  const isJetRedirect = isZibal && ZIBAL_BRIDGE_PAUSED;
  const isCard = state.paymentMethod === 'card';
  const isCrypto = state.paymentMethod === 'crypto' && cryptoAllowed;

  els.payZibalBtn?.classList.toggle('is-selected', isZibal);
  els.payCardBtn?.classList.toggle('is-selected', isCard);
  els.payCryptoBtn?.classList.toggle('is-selected', isCrypto);

  if (els.cryptoSubbox) els.cryptoSubbox.hidden = !isCrypto;
  if (els.jetCheckoutWrap) els.jetCheckoutWrap.hidden = !isJetRedirect;

  const externalZibal = isExternalZibalOrigin();
  if (els.zibalForm) {
    els.zibalForm.hidden = !isZibal || ZIBAL_BRIDGE_PAUSED;
    const gridEl = els.zibalForm.querySelector('.order-form-grid');
    const lblEl = els.zibalForm.querySelector('.modal-section-label');
    if (gridEl) gridEl.hidden = externalZibal;
    if (lblEl) lblEl.hidden = externalZibal;
  }
  if (els.tgCheckoutWrap) els.tgCheckoutWrap.hidden = isZibal;

  els.coinBtns.forEach((b) => {
    b.classList.toggle('is-selected', b.dataset.coin === state.cryptoCoin);
  });

  const isUsdt = state.cryptoCoin === 'USDT';
  if (els.usdtNetWrap) els.usdtNetWrap.hidden = !isUsdt;

  els.netBtns.forEach((b) => {
    b.classList.toggle('is-selected', b.dataset.network === state.usdtNetwork);
  });

  if (!planInStock) {
    if (els.tgCheckoutWrap) els.tgCheckoutWrap.hidden = true;
    if (els.jetCheckoutWrap) els.jetCheckoutWrap.hidden = true;
    els.payNote.textContent = 'این پلن ناموجود است. لطفاً یکی از پلن‌های موجود را انتخاب کنید.';
    return;
  }
  if (isJetRedirect) {
    const priceStr = plan ? fmtToman(plan.priceToman) : '';
    const jetTargetUrl = product?.jetUrl || JETACC_FALLBACK_URL;
    els.payNote.innerHTML = `⚡ <strong>خرید آنلاین با درگاه بانکی (${priceStr}):</strong> برای پرداخت مستقیم با کارت شتاب، از طریق دکمه زیر وارد صفحه <strong>${escapeHtml(product?.title || 'این محصول')}</strong> در سایت <bdi dir="ltr">jetacc.ir</bdi> شوید و همان پلن را با بررسی قیمت نهایی آنجا انتخاب کنید.`;
    if (els.jetCheckoutBtn) {
      els.jetCheckoutBtn.href = jetTargetUrl;
      els.jetCheckoutBtn.textContent = `⚡ ورود به صفحه ${product?.title || 'محصول'} در سایت جت (jetacc.ir) ↗`;
    }
  } else if (isZibal) {
    const priceStr = plan ? fmtToman(plan.priceToman) : '';
    if (!planInStock) {
      els.payNote.innerHTML =
        '⚠️ <strong>این پلن در لحظه فعلی ناموجود است.</strong> لطفاً یکی از پلن‌های موجود بالا را انتخاب کنید یا در تلگرام با ما هماهنگ کنید.';
    } else if (externalZibal) {
      els.payNote.innerHTML = isB2b
        ? `⚡ <strong>درگاه پرداخت رسمی زیبال (${priceStr}):</strong> برای پرداخت امن با کارت‌های عضو شتاب مطابق قوانین شاپرک، به صفحه رسمی تسویه‌حساب درگاه (<bdi dir="ltr">shop.jeeet.ir</bdi>) هدایت می‌شوید، مشخصاتتان را وارد می‌کنید و مستقیم وارد صفحه بانک می‌شوید.`
        : `⚡ <strong>پرداخت آنلاین رسمی زیبال (${priceStr}):</strong> برای پرداخت امن با تمام کارت‌های عضو شتاب مطابق قوانین شاپرک، به صفحه رسمی تسویه‌حساب (<bdi dir="ltr">shop.jeeet.ir</bdi>) هدایت می‌شوید، مشخصاتتان را وارد می‌کنید و کد رهگیری رسمی دریافت خواهید کرد.`;
    } else {
      els.payNote.innerHTML = isB2b
        ? `⚡ <strong>درگاه پرداخت مستقیم زیبال (${priceStr}):</strong> پس از وارد کردن مشخصات، مستقیم به صفحه رسمی شاپرک/زیبال منتقل می‌شوید و بلافاصله کد رهگیری بانکی و هماهنگی شروع پروژه برایتان ثبت می‌شود.`
        : `⚡ <strong>پرداخت آنلاین مستقیم زیبال (${priceStr}):</strong> با تمام کارت‌های عضو شتاب پرداخت کنید. پس از پرداخت، کد رهگیری رسمی بانکی همان لحظه نمایش داده می‌شود و سفارش برای تحویل فوری ثبت می‌گردد.`;
    }
    if (els.zibalSubmitBtn) {
      els.zibalSubmitBtn.disabled = state.submittingZibal || !planInStock;
      els.zibalSubmitBtn.textContent = !planInStock
        ? 'این پلن فعلاً ناموجود است'
        : externalZibal
          ? `⚡ ادامه و ورود به صفحه پرداخت زیبال — ${priceStr} ←`
          : state.submittingZibal
            ? 'در حال اتصال امن به درگاه زیبال…'
            : `⚡ پرداخت آنلاین ریالی با زیبال — ${priceStr} ←`;
    }
  } else if (isCard) {
    els.payNote.innerHTML = `💳 <strong>کارت‌به‌کارت ریالی (${plan ? fmtToman(plan.priceToman) : ''}):</strong> با زدن دکمه زیر مستقیم وارد ربات تلگرام می‌شوید، شماره کارت ارسال می‌شود و با فرستادن اسکرین‌شات رسید، سفارش برای تایید و تحویل اکانت ثبت می‌گردد.`;
  } else if (isUsdt) {
    els.payNote.innerHTML = `💎 <strong>پرداخت کریپتو USDT (${plan ? fmtUsd(plan.priceUsd) : ''}) — شبکه ${state.usdtNetwork}:</strong> تتر فقط روی شبکه‌های <strong>ERC20</strong> و <strong>BEP20</strong> پذیرفته می‌شود. با زدن دکمه زیر، آدرس ولت در ربات برایتان ارسال می‌شود تا رسید انتقال را بفرستید.`;
  } else {
    els.payNote.innerHTML = `💎 <strong>پرداخت کریپتو USDC (${plan ? fmtUsd(plan.priceUsd) : ''}):</strong> با زدن دکمه زیر، آدرس کیف‌پول USDC در ربات تلگرام برایتان ارسال می‌شود تا رسید انتقال را بفرستید.`;
  }

  if (els.tgCheckoutBtn && plan) {
    els.tgCheckoutBtn.href = buildTelegramDeepLink(plan);
    if (isCard) {
      els.tgCheckoutBtn.textContent = '✈️ پرداخت کارت‌به‌کارت در ربات تلگرام ↗';
    } else if (isUsdt) {
      els.tgCheckoutBtn.textContent = `✈️ پرداخت با USDT (${state.usdtNetwork}) در ربات تلگرام ↗`;
    } else {
      els.tgCheckoutBtn.textContent = '✈️ پرداخت با USDC در ربات تلگرام ↗';
    }
  }
}

function renderModalPlans() {
  const p = state.activeProduct;
  if (!p) return;
  const plans =
    Array.isArray(p.plans) && p.plans.length
      ? p.plans
      : [
          {
            id: p.slug,
            name: p.title,
            duration: p.duration,
            priceToman: p.priceToman,
            priceUsd: p.priceUsd,
            inStock: p.inStock !== false,
            note: '',
          },
        ];

  els.modalPlans.innerHTML = plans
    .map((pl, idx) => ({ pl, idx }))
    .filter(({ pl }) => !pl.retired)
    .sort((a,b) => Number(a.pl.inStock === false) - Number(b.pl.inStock === false))
    .map(({pl, idx}) => {
      const sel = idx === state.selectedPlanIndex ? 'is-selected' : '';
      const out = pl.inStock === false ? 'is-out' : '';
      const stockTag = pl.inStock === false ? '<span class="plan-stock-pill">ناموجود</span>' : '';
      const usdPart = Number(pl.priceUsd || 0) > 0 ? `<span>${fmtUsd(pl.priceUsd)}</span>` : '<span>پرداخت ریالی</span>';
      return `
        <button type="button" class="plan-option ${sel} ${out}" data-plan-idx="${idx}">
          <div class="plan-info">
            <strong>${escapeHtml(pl.name)}${stockTag}</strong>
            <small>${escapeHtml(sel ? (pl.note || pl.duration || '') : (pl.duration || ''))}</small>
          </div>
          <div class="plan-price-col">
            <strong>${fmtToman(pl.priceToman)}</strong>
            ${usdPart}
          </div>
        </button>
      `;
    })
    .join('');

  els.modalPlans.querySelectorAll('[data-plan-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.selectedPlanIndex = Number(btn.dataset.planIdx);
      setZibalFeedback('', '');
      renderModalPlans();
      updatePaymentUI();
    });
  });
}

function openModalWithProduct(product, initialPlanIdx = null) {
  if (!product) return;
  state.activeProduct = product;
  const plans = Array.isArray(product.plans) ? product.plans : [];
  const firstInStockIdx = plans.findIndex((pl) => pl.inStock !== false);
  state.selectedPlanIndex =
    typeof initialPlanIdx === 'number' && initialPlanIdx >= 0 && initialPlanIdx < plans.length
      ? initialPlanIdx
      : firstInStockIdx >= 0
        ? firstInStockIdx
        : 0;
  state.paymentMethod = ZIBAL_BRIDGE_PAUSED ? 'card' : 'zibal';
  state.submittingZibal = false;
  setZibalFeedback('', '');

  if (els.modalIcon) {
    els.modalIcon.innerHTML = product.isB2bPackage
      ? renderServiceIconHtml('b2b-telegram', '#7b68c8', 'is-lg')
      : renderServiceIconHtml(product.slug, product.accent, 'is-lg');
  }
  els.modalBrand.textContent = `${product.brand} · ${product.categoryFa}`;
  els.modalTitle.textContent = product.title;
  els.modalDesc.textContent = product.description;
  renderModalPlans();
  updatePaymentUI();
  els.modal.hidden = false;
  document.body.style.overflow = 'hidden';
}

function openProductModal(slug) {
  const product = state.data?.products?.find((p) => p.slug === slug);
  if (product) openModalWithProduct(product);
}

function openB2bPackageModal(pkgId) {
  const idx = B2B_PACKAGE_MODAL_PRODUCT.plans.findIndex((pl) => pl.id === pkgId);
  openModalWithProduct(B2B_PACKAGE_MODAL_PRODUCT, idx >= 0 ? idx : 1);
}

function closeModal() {
  els.modal.hidden = true;
  document.body.style.overflow = '';
}

async function handleZibalCheckoutSubmit(e) {
  e.preventDefault();
  if (state.submittingZibal) return;

  const product = state.activeProduct;
  const plan = getSelectedPlan();
  if (!product || !plan) return;

  if (ZIBAL_BRIDGE_PAUSED) {
    if (!product.isB2bPackage) {
      window.open(product.jetUrl || JETACC_FALLBACK_URL, '_blank', 'noopener,noreferrer');
    }
    return;
  }

  if (plan.inStock === false) {
    setZibalFeedback('err', 'این پلن در حال حاضر ناموجود است؛ لطفاً یکی از پلن‌های موجود را انتخاب کنید.');
    return;
  }

  if (isExternalZibalOrigin()) {
    window.location.assign(buildAuthorizedCheckoutUrl(product, plan));
    return;
  }

  const name = (els.zibalName?.value || '').trim();
  const phone = normalizeIranMobile(els.zibalPhone?.value || '');
  const email = (els.zibalEmail?.value || '').trim().toLowerCase();
  const telegram = (els.zibalTelegram?.value || '').trim();

  if (name.length < 2) {
    setZibalFeedback('err', 'لطفاً نام و نام خانوادگی خود را وارد کنید.');
    els.zibalName?.focus();
    return;
  }
  if (!/^09\d{9}$/.test(phone)) {
    setZibalFeedback('err', 'لطفاً شماره موبایل معتبر ۱۱ رقمی (شروع با 09) وارد کنید.');
    els.zibalPhone?.focus();
    return;
  }
  if (!EMAIL_RE.test(email)) {
    setZibalFeedback('err', 'لطفاً آدرس ایمیل یا جیمیل معتبر وارد کنید (برای تحویل اکانت و رسید).');
    els.zibalEmail?.focus();
    return;
  }

  state.submittingZibal = true;
  updatePaymentUI();
  setZibalFeedback('ok', '⏳ در حال اتصال امن به درگاه پرداخت زیبال…');

  try {
    const expectedPriceToman = Math.round(Number(plan.priceToman || 0));
    const payload = product.isB2bPackage
      ? {
          itemType: 'b2b_package',
          packageId: plan.id,
          expectedPriceToman,
          customer: { name, phone, email, telegram },
        }
      : {
          itemType: 'ai_account',
          productSlug: product.slug,
          planId: plan.id,
          expectedPriceToman,
          customer: { name, phone, email, telegram },
        };

    const res = await fetch(`${WORKER_BASE}/api/pay/zibal/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));

    if (!res.ok || !data?.ok) {
      if (data?.error === 'price_changed' && Number(data?.newPriceToman) > 0) {
        const oldToman = Math.round(Number(data.oldPriceToman || expectedPriceToman));
        const newToman = Math.round(Number(data.newPriceToman));
        plan.priceToman = newToman;
        if (Array.isArray(product.plans) && product.plans.length) {
          const inStockPlans = product.plans.filter((pl) => pl.inStock !== false);
          const pool = inStockPlans.length ? inStockPlans : product.plans;
          product.priceToman = Math.min(...pool.map((pl) => Number(pl.priceToman || newToman)));
        } else {
          product.priceToman = newToman;
        }
        renderModalPlans();
        renderProducts();
        state.submittingZibal = false;
        updatePaymentUI();
        setZibalFeedback(
          'warn',
          `⚠️ <strong>قیمت این پلن هم‌اکنون به‌روزرسانی شد:</strong> از <s>${escapeHtml(fmtToman(oldToman))}</s> به <strong>${escapeHtml(fmtToman(newToman))}</strong>.<br/>در صورت تأیید مبلغ جدید، دوباره روی دکمه پرداخت کلیک کنید تا به درگاه منتقل شوید.`,
        );
        return;
      }

      if (data?.error === 'out_of_stock') {
        plan.inStock = false;
        renderModalPlans();
        renderProducts();
      }

      const msg =
        data?.message ||
        (data?.error === 'out_of_stock'
          ? 'این پلن در حال حاضر ناموجود شده است؛ لطفاً پلن دیگری انتخاب کنید.'
          : data?.error === 'live_price_unavailable'
            ? 'امکان استعلام لحظه‌ای قیمت و موجودی در حال حاضر فراهم نیست. لطفاً چند دقیقه دیگر دوباره تلاش کنید یا از طریق ربات تلگرام اقدام کنید.'
            : 'در ارتباط با سرور پرداخت خطایی رخ داد. لطفاً دوباره تلاش کنید یا از کارت‌به‌کارت تلگرام استفاده کنید.');
      setZibalFeedback('err', escapeHtml(msg));
      state.submittingZibal = false;
      updatePaymentUI();
      return;
    }

    if (data.mode === 'zibal' && data.paymentUrl) {
      setZibalFeedback(
        'ok',
        `✅ سفارش <code>${escapeHtml(data.orderId)}</code> به مبلغ <strong>${fmtToman(data.amountToman)}</strong> ثبت شد. در حال انتقال به صفحه پرداخت زیبال…`,
      );
      window.location.assign(data.paymentUrl);
      return;
    }

    // Graceful fallback when online gateway bridge is temporarily unavailable
    const tgUrl = data.fallbackTelegramUrl || buildTelegramDeepLink(plan);
    setZibalFeedback(
      'warn',
      `🟡 <strong>سفارش شما با کد <code>${escapeHtml(data.orderId)}</code> (${fmtToman(data.amountToman)}) در پنل مدیریت ثبت شد.</strong><br/>` +
        `اتصال مستقیم درگاه پرداخت آنلاین در حال حاضر موقتاً در دسترس نیست؛ برای پرداخت فوری و دریافت آنی اکانت همین الان روی ` +
        `<a href="${escapeHtml(tgUrl)}" target="_blank" rel="noopener noreferrer">تکمیل سریع در ربات <bdi dir="ltr">@${escapeHtml(BOT_USERNAME)}</bdi> ↗</a> کلیک کنید.`,
    );
  } catch {
    setZibalFeedback(
      'err',
      `خطای شبکه هنگام اتصال به درگاه پرداخت. لطفاً اینترنت خود را بررسی کنید یا مستقیم از طریق <a href="${escapeHtml(buildTelegramDeepLink(plan))}" target="_blank" rel="noopener noreferrer">ربات تلگرام ↗</a> خرید را تکمیل کنید.`,
    );
  } finally {
    state.submittingZibal = false;
    updatePaymentUI();
  }
}

async function handlePaymentReturnBanner() {
  if (!els.resultBanner) return;
  const params = new URLSearchParams(window.location.search);
  const rawStatus = (params.get('payment') || params.get('status') || '').toLowerCase();
  const orderId = params.get('order') || params.get('orderId') || '';
  if (!rawStatus && !orderId) return;
  if (!rawStatus && !/^(?:ORD|HY-PAY)-[A-Z0-9]{6,24}$/.test(orderId)) return;

  const refParam = params.get('ref') || '';
  const trackParam = params.get('track') || '';

  let verifiedOrder = null;
  if (orderId && WORKER_BASE) {
    try {
      const res = await fetch(`${WORKER_BASE}/api/pay/zibal/status?order=${encodeURIComponent(orderId)}`, {
        cache: 'no-store',
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok && data.order) {
        verifiedOrder = data.order;
      }
    } catch {}
  }

  // Strictly require server-verified paid/delivered status for green success (never trust raw URL params alone)
  const isSuccess =
    verifiedOrder?.status === 'zibal_paid' || verifiedOrder?.status === 'delivered';
  const isReview =
    !isSuccess &&
    (verifiedOrder?.status === 'zibal_review' ||
      rawStatus === 'review' ||
      ((rawStatus === 'success' || rawStatus === 'paid') && !verifiedOrder));
  const isCancelled =
    !isSuccess &&
    !isReview &&
    (rawStatus === 'cancelled' || verifiedOrder?.status === 'cancelled');

  const displayOrder = verifiedOrder?.orderId || orderId;
  const displayRef = isSuccess ? verifiedOrder?.refNumber || refParam : '';
  const displayTrack = verifiedOrder?.trackId || trackParam;
  const displayTitle = verifiedOrder ? `${verifiedOrder.productTitle} — ${verifiedOrder.planName}` : '';
  const displayPrice = verifiedOrder?.priceToman ? fmtToman(verifiedOrder.priceToman) : '';

  els.resultBanner.hidden = false;
  els.resultBanner.className = `payment-result-banner ${isSuccess ? 'is-success' : 'is-failed'}`;

  const heading = isSuccess
    ? '✅ پرداخت شما با موفقیت در درگاه زیبال تأیید شد!'
    : isReview
      ? '🟠 وضعیت پرداخت در حال بررسی است'
      : isCancelled
        ? '⚪ پرداخت در درگاه زیبال لغو شد'
        : '❌ پرداخت تکمیل یا تأیید نشد';

  const subCopy = isSuccess
    ? 'سفارش شما بلافاصله برای تیم پشتیبانی هوش‌یار ارسال شد و اطلاعات اکانت روی ایمیل/تلگرام شما تحویل داده می‌شود. برای تسریع در تحویل می‌توانید کد سفارش را در ربات هم بفرستید:'
    : isReview
      ? 'نتیجه نهایی تراکنش هنوز به‌صورت قطعی از سرور پرداخت تأیید نشده است. لطفاً کد سفارش خود را در ربات تلگرام بفرستید تا پشتیبانی بلافاصله بررسی کند:'
      : 'اگر مبلغی از حساب شما کسر شده باشد، طبق قوانین شاپرک ظرف حداکثر ۷۲ ساعت به‌صورت خودکار به حسابتان برمی‌گردد. می‌توانید دوباره تلاش کنید یا در تلگرام با ما در ارتباط باشید.';

  els.resultBanner.innerHTML = `
    <div class="payment-result-head">
      <h2>${heading}</h2>
      <button type="button" class="modal-close" id="close-receipt-banner" aria-label="بستن رسید">×</button>
    </div>
    <p style="margin:0;font-size:0.9rem">${subCopy}</p>
    <div class="payment-result-meta">
      ${displayOrder ? `<span>کد سفارش: <code>${escapeHtml(displayOrder)}</code></span>` : ''}
      ${displayRef ? `<span>کد رهگیری بانکی زیبال: <code>${escapeHtml(displayRef)}</code></span>` : ''}
      ${displayTrack ? `<span>شناسه تراکنش (TrackID): <code>${escapeHtml(displayTrack)}</code></span>` : ''}
      ${displayPrice ? `<span>مبلغ سفارش: <strong>${escapeHtml(displayPrice)}</strong></span>` : ''}
      ${displayTitle ? `<span>محصول: <strong>${escapeHtml(displayTitle)}</strong></span>` : ''}
    </div>
    <div class="payment-result-actions">
      <a href="https://t.me/${escapeHtml(BOT_USERNAME)}?start=shop" target="_blank" rel="noopener noreferrer" class="tg-pill">
        ✈️ پیگیری و تحویل فوری در <bdi dir="ltr">@${escapeHtml(BOT_USERNAME)}</bdi> ↗
      </a>
    </div>
  `;

  document.getElementById('close-receipt-banner')?.addEventListener('click', () => {
    els.resultBanner.hidden = true;
    const cleanUrl = new URL(window.location.href);
    ['payment', 'order', 'orderId', 'ref', 'track', 'status', 'code', 'reason'].forEach((k) =>
      cleanUrl.searchParams.delete(k),
    );
    window.history.replaceState({}, '', cleanUrl.toString());
  });
}

async function init() {
  initTheme();
  initHamburgerMenu();
  trackVisit();
  handlePaymentReturnBanner();

  els.search?.addEventListener('input', (e) => {
    state.query = e.target.value;
    renderProducts();
  });

  els.sort?.addEventListener('change', (e) => {
    state.sort = e.target.value;
    renderProducts();
  });

  els.currencyBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.currency = btn.dataset.currency;
      els.currencyBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.currency === state.currency));
      renderProducts();
    });
  });

  els.modalClose?.addEventListener('click', closeModal);
  els.modal?.addEventListener('click', (e) => {
    if (e.target === els.modal) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !els.modal.hidden) closeModal();
  });

  els.payZibalBtn?.addEventListener('click', () => {
    state.paymentMethod = 'zibal';
    setZibalFeedback('', '');
    updatePaymentUI();
  });

  els.payCardBtn?.addEventListener('click', () => {
    state.paymentMethod = 'card';
    setZibalFeedback('', '');
    updatePaymentUI();
  });

  els.payCryptoBtn?.addEventListener('click', () => {
    const plan = getSelectedPlan();
    if (state.activeProduct?.isB2bPackage || Number(plan?.priceUsd || 0) < CRYPTO_MIN_USD) return;
    state.paymentMethod = 'crypto';
    setZibalFeedback('', '');
    updatePaymentUI();
  });

  els.coinBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.cryptoCoin = btn.dataset.coin;
      updatePaymentUI();
    });
  });

  els.netBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.usdtNetwork = btn.dataset.network;
      updatePaymentUI();
    });
  });

  els.zibalForm?.addEventListener('submit', handleZibalCheckoutSubmit);

  try {
    const res = await fetch('./data/shop.json', { cache: 'no-cache' });
    state.data = await res.json();
    if (els.usdRate && state.data.usdRateToman) {
      let syncLabel = '';
      if (state.data.updatedAt) {
        try {
          const d = new Date(`${state.data.updatedAt}T12:00:00Z`);
          const faDate = new Intl.DateTimeFormat('fa-IR', { day: 'numeric', month: 'long', year: 'numeric' }).format(d);
          syncLabel = ` · آخرین به‌روزرسانی قیمت: ${faDate}`;
        } catch {}
      }
      els.usdRate.textContent = `نرخ مبنای روز دلار: ${Number(state.data.usdRateToman).toLocaleString('fa-IR')} تومان${syncLabel}`;
    }
    renderCategories();
    renderProducts();

    const params = new URLSearchParams(window.location.search);
    const openPkg = params.get('package');
    const openSlug = params.get('product');
    if (openPkg === 'telegram_full' || openPkg === 'telegram_deposit') {
      openB2bPackageModal(openPkg);
    } else if (openSlug) {
      openProductModal(openSlug);
    }
  } catch {
    if (!els.grid.querySelector('article')) els.grid.innerHTML = '<div class="empty-state">خطا در بارگذاری لیست محصولات. لطفاً صفحه را رفرش کنید.</div>';
  }
}

init();
