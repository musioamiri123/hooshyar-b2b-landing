import { SITE_CONFIG } from './config.js';
import { renderServiceIconHtml } from './shop-icons.js';

const WORKER_BASE = (SITE_CONFIG.telegram?.webhookUrl || '').replace(/\/api\/consultation$/, '');
const BOT_USERNAME = (SITE_CONFIG.telegram?.assistantUsername || 'hoshyar_helpbot').replace(/^@/, '');
const CRYPTO_MIN_USD = 10;

const state = {
  data: null,
  category: 'all',
  query: '',
  sort: 'featured',
  currency: 'toman', // 'toman' | 'usd'
  activeProduct: null,
  selectedPlanIndex: 0,
  paymentMethod: 'card', // 'card' | 'crypto'
  cryptoCoin: 'USDT', // 'USDT' | 'USDC'
  usdtNetwork: 'BEP20', // 'BEP20' | 'ERC20'
};

const els = {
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
  payCardBtn: document.getElementById('pay-card-btn'),
  payCryptoBtn: document.getElementById('pay-crypto-btn'),
  cryptoLimitBadge: document.getElementById('crypto-limit-badge'),
  cryptoBtnSub: document.getElementById('crypto-btn-sub'),
  cryptoSubbox: document.getElementById('crypto-subbox'),
  coinBtns: document.querySelectorAll('[data-coin]'),
  usdtNetWrap: document.getElementById('usdt-network-wrap'),
  netBtns: document.querySelectorAll('[data-network]'),
  payNote: document.getElementById('pay-note'),
  tgCheckoutBtn: document.getElementById('tg-checkout-btn'),
};

function fmtToman(n) {
  return `${Number(n || 0).toLocaleString('fa-IR')} تومان`;
}

function fmtUsd(n) {
  const num = Number(n || 0);
  return `$${Number.isInteger(num) ? num : num.toFixed(2)} USDT/USDC`;
}

function escapeHtml(str = '') {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function initTheme() {
  const saved = localStorage.getItem(SITE_CONFIG.themeStorageKey || 'b2b_landing_theme');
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
    els.count.textContent = `نمایش ${list.length.toLocaleString('fa-IR')} ابزار آماده سفارش`;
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
              خرید و پرداخت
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
            note: p.description,
          },
        ];
  return plans[state.selectedPlanIndex] || plans[0];
}

function buildTelegramDeepLink(plan) {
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

function updatePaymentUI() {
  const plan = getSelectedPlan();
  const planUsd = Number(plan?.priceUsd || 0);
  const cryptoAllowed = planUsd >= CRYPTO_MIN_USD;

  if (!cryptoAllowed && state.paymentMethod === 'crypto') {
    state.paymentMethod = 'card';
  }

  els.payCryptoBtn.disabled = !cryptoAllowed;
  els.payCryptoBtn.classList.toggle('is-disabled', !cryptoAllowed);
  if (els.cryptoLimitBadge) {
    els.cryptoLimitBadge.textContent = cryptoAllowed ? 'بالای ۱۰ دلار ✓' : 'فقط بالای ۱۰ دلار';
  }
  if (els.cryptoBtnSub) {
    els.cryptoBtnSub.textContent = cryptoAllowed
      ? 'USDT (فقط شبکه‌های ERC20 و BEP20) و USDC'
      : `این پلن $${Number.isInteger(planUsd) ? planUsd : planUsd.toFixed(2)} است؛ پرداخت کریپتو فقط بالای ۱۰ دلار فعال است.`;
  }

  const isCrypto = state.paymentMethod === 'crypto' && cryptoAllowed;
  els.payCardBtn.classList.toggle('is-selected', !isCrypto);
  els.payCryptoBtn.classList.toggle('is-selected', isCrypto);
  els.cryptoSubbox.hidden = !isCrypto;

  els.coinBtns.forEach((b) => {
    b.classList.toggle('is-selected', b.dataset.coin === state.cryptoCoin);
  });

  const isUsdt = state.cryptoCoin === 'USDT';
  els.usdtNetWrap.hidden = !isUsdt;

  els.netBtns.forEach((b) => {
    b.classList.toggle('is-selected', b.dataset.network === state.usdtNetwork);
  });

  if (!isCrypto) {
    els.payNote.innerHTML = `💳 <strong>کارت‌به‌کارت ریالی — روش پیشنهادی (${plan ? fmtToman(plan.priceToman) : ''}):</strong> با زدن دکمه زیر مستقیم وارد ربات تلگرام می‌شوید، شماره کارت ارسال می‌شود و با فرستادن اسکرین‌شات رسید، سفارش برای تایید و تحویل اکانت ثبت می‌گردد.`;
  } else if (isUsdt) {
    els.payNote.innerHTML = `💎 <strong>پرداخت کریپتو USDT (${plan ? fmtUsd(plan.priceUsd) : ''}) — شبکه ${state.usdtNetwork}:</strong> تتر فقط روی شبکه‌های <strong>ERC20</strong> و <strong>BEP20</strong> پذیرفته می‌شود. با زدن دکمه زیر، آدرس ولت در ربات برایتان ارسال می‌شود تا رسید انتقال را بفرستید.`;
  } else {
    els.payNote.innerHTML = `💎 <strong>پرداخت کریپتو USDC (${plan ? fmtUsd(plan.priceUsd) : ''}):</strong> با زدن دکمه زیر، آدرس کیف‌پول USDC در ربات تلگرام برایتان ارسال می‌شود تا رسید انتقال را بفرستید.`;
  }

  if (els.tgCheckoutBtn && plan) {
    els.tgCheckoutBtn.href = buildTelegramDeepLink(plan);
    if (!isCrypto) {
      els.tgCheckoutBtn.textContent = '✈️ پرداخت کارت‌به‌کارت در ربات تلگرام (پیشنهادی) ↗';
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
            note: '',
          },
        ];

  els.modalPlans.innerHTML = plans
    .map((pl, idx) => {
      const sel = idx === state.selectedPlanIndex ? 'is-selected' : '';
      return `
        <button type="button" class="plan-option ${sel}" data-plan-idx="${idx}">
          <div class="plan-info">
            <strong>${escapeHtml(pl.name)}</strong>
            <small>${escapeHtml(pl.note || pl.duration || '')}</small>
          </div>
          <div class="plan-price-col">
            <strong>${fmtToman(pl.priceToman)}</strong>
            <span>${fmtUsd(pl.priceUsd)}</span>
          </div>
        </button>
      `;
    })
    .join('');

  els.modalPlans.querySelectorAll('[data-plan-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.selectedPlanIndex = Number(btn.dataset.planIdx);
      renderModalPlans();
      updatePaymentUI();
    });
  });
}

function openProductModal(slug) {
  const product = state.data?.products?.find((p) => p.slug === slug);
  if (!product) return;
  state.activeProduct = product;
  state.selectedPlanIndex = 0;
  state.paymentMethod = 'card';
  if (els.modalIcon) els.modalIcon.innerHTML = renderServiceIconHtml(product.slug, product.accent, 'is-lg');
  els.modalBrand.textContent = `${product.brand} · ${product.categoryFa}`;
  els.modalTitle.textContent = product.title;
  els.modalDesc.textContent = product.description;
  renderModalPlans();
  updatePaymentUI();
  els.modal.hidden = false;
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  els.modal.hidden = true;
  document.body.style.overflow = '';
}

async function init() {
  initTheme();
  initHamburgerMenu();
  trackVisit();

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

  els.payCardBtn?.addEventListener('click', () => {
    state.paymentMethod = 'card';
    updatePaymentUI();
  });

  els.payCryptoBtn?.addEventListener('click', () => {
    const plan = getSelectedPlan();
    if (Number(plan?.priceUsd || 0) < CRYPTO_MIN_USD) return;
    state.paymentMethod = 'crypto';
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

  try {
    const res = await fetch('./data/shop.json', { cache: 'no-cache' });
    state.data = await res.json();
    if (els.usdRate && state.data.usdRateToman) {
      let syncLabel = '';
      if (state.data.updatedAt) {
        try {
          const d = new Date(`${state.data.updatedAt}T12:00:00Z`);
          const faDate = new Intl.DateTimeFormat('fa-IR', { day: 'numeric', month: 'long', year: 'numeric' }).format(d);
          syncLabel = ` · بروزرسانی خودکار: ${faDate}`;
        } catch {}
      }
      els.usdRate.textContent = `نرخ مبنای روز دلار: ${Number(state.data.usdRateToman).toLocaleString('fa-IR')} تومان${syncLabel}`;
    }
    renderCategories();
    renderProducts();

    const params = new URLSearchParams(window.location.search);
    const openSlug = params.get('product');
    if (openSlug) openProductModal(openSlug);
  } catch (err) {
    els.grid.innerHTML = '<div class="empty-state">خطا در بارگذاری لیست محصولات. لطفاً صفحه را رفرش کنید.</div>';
  }
}

init();
