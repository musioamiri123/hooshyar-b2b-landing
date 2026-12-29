import { SITE_CONFIG } from './config.js';
import { renderServiceIconHtml } from './shop-icons.js';

const WORKER_BASE = (SITE_CONFIG.telegram?.webhookUrl || '').replace(/\/api\/consultation$/, '');
const BOT_USERNAME = SITE_CONFIG.telegram?.assistantUsername || 'hoshyar_helpbot';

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
  modal: document.getElementById('order-modal'),
  modalClose: document.getElementById('modal-close'),
  modalIcon: document.getElementById('modal-icon'),
  modalBrand: document.getElementById('modal-brand'),
  modalTitle: document.getElementById('modal-title'),
  modalDesc: document.getElementById('modal-desc'),
  modalPlans: document.getElementById('modal-plans'),
  payCardBtn: document.getElementById('pay-card-btn'),
  payCryptoBtn: document.getElementById('pay-crypto-btn'),
  cryptoSubbox: document.getElementById('crypto-subbox'),
  coinBtns: document.querySelectorAll('[data-coin]'),
  usdtNetWrap: document.getElementById('usdt-network-wrap'),
  netBtns: document.querySelectorAll('[data-network]'),
  payNote: document.getElementById('pay-note'),
  orderForm: document.getElementById('order-form'),
  custName: document.getElementById('cust-name'),
  custContact: document.getElementById('cust-contact'),
  custNote: document.getElementById('cust-note'),
  submitBtn: document.getElementById('submit-order-btn'),
  tgDirectBtn: document.getElementById('tg-direct-btn'),
  feedback: document.getElementById('order-feedback'),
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
    list = [...list].sort((a, b) => a.priceToman - b.priceToman);
  } else if (state.sort === 'expensive') {
    list = [...list].sort((a, b) => b.priceToman - a.priceToman);
  } else if (state.sort === 'brand') {
    list = [...list].sort((a, b) => a.brand.localeCompare(b.brand));
  } else {
    list = [...list].sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
  }
  return list;
}

function renderProducts() {
  const list = getFilteredProducts();
  if (els.count) {
    els.count.innerHTML = `نمایش <strong>${list.length.toLocaleString('fa-IR')}</strong> ابزار موجود آماده سفارش`;
  }
  if (!list.length) {
    els.grid.innerHTML = `<div class="empty-state"><h3>ابزاری با این جستجو پیدا نشد</h3><p>نام ابزار دیگری را امتحان کنید یا مستقیماً از ربات تلگرام @${BOT_USERNAME} بخواهید برایتان تهیه کند.</p></div>`;
    return;
  }

  els.grid.innerHTML = list
    .map((p) => {
      const planCount = Array.isArray(p.plans) ? p.plans.length : 1;
      const primaryPrice = state.currency === 'usd' ? fmtUsd(p.priceUsd) : fmtToman(p.priceToman);
      const secondaryPrice = state.currency === 'usd' ? fmtToman(p.priceToman) : fmtUsd(p.priceUsd);
      return `
        <article class="product-card" data-slug="${escapeHtml(p.slug)}">
          <div class="card-head">
            <div class="card-identity">
              ${renderServiceIconHtml(p.slug, p.accent)}
              <span class="brand-chip">
                ${escapeHtml(p.brand)}
              </span>
            </div>
            <span class="status-badge">موجود · ${escapeHtml(p.duration)}</span>
          </div>
          <h3 class="card-title">${escapeHtml(p.title)}</h3>
          <p class="card-desc">${escapeHtml(p.description)}</p>
          <div class="card-tags">
            <span class="meta-chip">${escapeHtml(p.categoryFa)}</span>
            ${p.badge ? `<span class="meta-chip">✦ ${escapeHtml(p.badge)}</span>` : ''}
            ${planCount > 1 ? `<span class="meta-chip">${planCount.toLocaleString('fa-IR')} پلن قابل انتخاب</span>` : ''}
          </div>
          <div class="card-foot">
            <div class="price-wrap">
              ${planCount > 1 ? '<span class="price-from">شروع از</span>' : ''}
              <span class="price-main">${primaryPrice}</span>
              <span class="price-sub">${secondaryPrice}</span>
            </div>
            <button type="button" class="btn-buy" data-open-product="${escapeHtml(p.slug)}">
              ${planCount > 1 ? 'انتخاب پلن و خرید' : 'ثبت سفارش'}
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
  const plans = Array.isArray(p.plans) && p.plans.length ? p.plans : [{
    id: p.slug,
    name: p.title,
    duration: p.duration,
    priceToman: p.priceToman,
    priceUsd: p.priceUsd,
    note: p.description,
  }];
  return plans[state.selectedPlanIndex] || plans[0];
}

function updatePaymentUI() {
  const isCrypto = state.paymentMethod === 'crypto';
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

  const plan = getSelectedPlan();
  if (!isCrypto) {
    els.payNote.innerHTML = `💳 <strong>پرداخت کارت‌به‌کارت (${plan ? fmtToman(plan.priceToman) : ''}):</strong> پس از ثبت سفارش، شماره کارت اختصاصی توسط ادمین هوش‌یار برای شما ارسال می‌شود.`;
  } else if (isUsdt) {
    els.payNote.innerHTML = `💎 <strong>پرداخت تتر USDT (${plan ? fmtUsd(plan.priceUsd) : ''}) — شبکه ${state.usdtNetwork}:</strong> توجه کنید تتر (USDT) <strong>فقط روی شبکه‌های ERC20 و BEP20</strong> دریافت می‌شود. پس از ثبت سفارش، آدرس ولت توسط ادمین برایتان ارسال می‌شود.`;
  } else {
    els.payNote.innerHTML = `💎 <strong>پرداخت USDC (${plan ? fmtUsd(plan.priceUsd) : ''}):</strong> پس از ثبت سفارش، آدرس کیف‌پول USDC توسط ادمین هوش‌یار برای شما ارسال می‌شود.`;
  }

  if (state.activeProduct && els.tgDirectBtn) {
    const startParam = `buy_${state.activeProduct.slug}`;
    els.tgDirectBtn.href = `https://t.me/${BOT_USERNAME}?start=${encodeURIComponent(startParam)}`;
  }
}

function renderModalPlans() {
  const p = state.activeProduct;
  if (!p) return;
  const plans = Array.isArray(p.plans) && p.plans.length ? p.plans : [{
    id: p.slug,
    name: p.title,
    duration: p.duration,
    priceToman: p.priceToman,
    priceUsd: p.priceUsd,
    note: '',
  }];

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
  if (els.modalIcon) els.modalIcon.innerHTML = renderServiceIconHtml(product.slug, product.accent, 'is-lg');
  els.modalBrand.textContent = `${product.brand} · ${product.categoryFa}`;
  els.modalTitle.textContent = product.title;
  els.modalDesc.textContent = product.description;
  els.feedback.hidden = true;
  els.feedback.className = 'order-feedback';
  renderModalPlans();
  updatePaymentUI();
  els.modal.hidden = false;
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  els.modal.hidden = true;
  document.body.style.overflow = '';
}

async function handleOrderSubmit(e) {
  e.preventDefault();
  const product = state.activeProduct;
  const plan = getSelectedPlan();
  if (!product || !plan) return;

  const customerName = els.custName.value.trim();
  const contact = els.custContact.value.trim();
  const note = els.custNote.value.trim();

  if (customerName.length < 2 || contact.length < 4) {
    els.feedback.hidden = false;
    els.feedback.className = 'order-feedback is-err';
    els.feedback.textContent = 'لطفاً نام و آیدی تلگرام یا شماره تماس خود را کامل وارد کنید تا ادمین بتواند شماره کارت یا آدرس ولت را برایتان بفرستد.';
    return;
  }

  els.submitBtn.disabled = true;
  els.submitBtn.textContent = 'در حال ثبت سفارش…';
  els.feedback.hidden = true;

  const payload = {
    productSlug: product.slug,
    productTitle: product.title,
    planId: plan.id || product.slug,
    planName: plan.name,
    priceToman: plan.priceToman,
    priceUsd: plan.priceUsd,
    paymentMethod: state.paymentMethod, // 'card' | 'crypto'
    cryptoCoin: state.paymentMethod === 'crypto' ? state.cryptoCoin : '',
    cryptoNetwork: state.paymentMethod === 'crypto' && state.cryptoCoin === 'USDT' ? state.usdtNetwork : '',
    customerName,
    contact,
    note,
    source: 'web_shop',
  };

  try {
    const res = await fetch(`${WORKER_BASE}/api/shop-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok || !json.ok) {
      throw new Error(json.error || 'خطا در ثبت سفارش');
    }

    const paySummary =
      state.paymentMethod === 'card'
        ? '💳 کارت‌به‌کارت ریالی'
        : state.cryptoCoin === 'USDT'
          ? `💎 کریپتو — USDT (شبکه ${state.usdtNetwork})`
          : '💎 کریپتو — USDC';

    els.feedback.hidden = false;
    els.feedback.className = 'order-feedback is-ok';
    els.feedback.innerHTML = `
      <strong>✅ سفارش شما با کد پیگیری <code>${escapeHtml(json.orderId)}</code> ثبت شد!</strong><br />
      محصول: ${escapeHtml(plan.name)}<br />
      روش پرداخت انتخابی: ${paySummary}<br />
      سفارش همین الان به ادمین هوش‌یار ارسال شد تا شماره کارت یا آدرس ولت را برایتان بفرستد. برای دریافت فوری‌تر می‌توانید روی دکمه <strong>«تکمیل در تلگرام»</strong> بزنید.
    `;
    els.orderForm.reset();
  } catch (err) {
    els.feedback.hidden = false;
    els.feedback.className = 'order-feedback is-err';
    els.feedback.innerHTML = `خطا در ارسال مستقیم سفارش. لطفاً با یک کلیک روی دکمه <strong>«خرید مستقیم در تلگرام»</strong> سفارش را در <a href="https://t.me/${BOT_USERNAME}?start=buy_${encodeURIComponent(product.slug)}" target="_blank" rel="noopener">@${BOT_USERNAME}</a> ثبت کنید.`;
  } finally {
    els.submitBtn.disabled = false;
    els.submitBtn.textContent = 'ثبت سفارش و دریافت اطلاعات پرداخت';
  }
}

async function init() {
  initTheme();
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

  els.orderForm?.addEventListener('submit', handleOrderSubmit);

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
