import { SITE_CONFIG } from './config.js';
import { renderServiceIconHtml } from './shop-icons.js';

const WORKER_BASE = (SITE_CONFIG.telegram?.webhookUrl || '').replace(/\/api\/consultation$/, '');
const BOT_USERNAME = (SITE_CONFIG.telegram?.assistantUsername || 'hoshyar_helpbot').replace(/^@/, '');

const QUICK_JOBS = [
  { label: '🎬 تدوینگر و یوتیوبر', value: 'تدوینگر ویدیو و تولیدکننده محتوای یوتیوب' },
  { label: '🎨 طراح گرافیک', value: 'طراح گرافیک و هویت بصری' },
  { label: '💻 برنامه‌نویس', value: 'برنامه‌نویس و توسعه‌دهنده وب و اپلیکیشن' },
  { label: '🛍️ صاحب فروشگاه / آنلاین‌شاپ', value: 'صاحب فروشگاه اینترنتی و فروشنده آنلاین' },
  { label: '🏭 مدیر شرکت / کارخانه', value: 'مدیر کسب‌وکار و کارخانه تولیدی' },
  { label: '📱 ادمین اینستاگرام و بازاریاب', value: 'ادمین اینستاگرام و متخصص دیجیتال مارکتینگ' },
  { label: '📐 معمار و مهندس', value: 'معمار و مهندس طراح ساختمان' },
  { label: '⚖️ وکیل / مشاور / پزشک', value: 'مشاور تخصصی، وکیل یا پزشک مطب‌دار' },
  { label: '📚 معلم / مدرس / دانشجو', value: 'معلم، مدرس دوره یا پژوهشگر' },
  { label: '📊 حسابدار و مدیر مالی', value: 'حسابدار و تحلیل‌گر مالی' },
];

const LOADING_STEPS = [
  'در حال بررسی فرآیندهای روزمره و گلوگاه‌های شغل شما…',
  'در حال تطبیق با ۳۷ ابزار آماده فروشگاه هوش‌یار و ابزارهای رایگان…',
  'در حال چیدن نقشه راه اختصاصی و پیشنهاد اتوماسیون شما…',
];

const state = {
  budget: 'any',
  lastAnalysis: null,
  loadingTimer: null,
};

const els = {
  themeToggle: document.getElementById('theme-toggle'),
  quickChips: document.getElementById('quick-chips'),
  form: document.getElementById('advisor-form'),
  jobInput: document.getElementById('advisor-job'),
  goalInput: document.getElementById('advisor-goal'),
  budgetBtns: document.querySelectorAll('[data-budget]'),
  submitBtn: document.getElementById('advisor-submit'),
  errorBox: document.getElementById('advisor-error'),
  loadingBox: document.getElementById('advisor-loading'),
  loadingStep: document.getElementById('loading-step-text'),
  infoStrip: document.getElementById('advisor-info-strip'),
  resultsBox: document.getElementById('advisor-results'),
  resJobTitle: document.getElementById('res-job-title'),
  resTimeSaved: document.getElementById('res-time-saved'),
  resSummary: document.getElementById('res-summary'),
  resWins: document.getElementById('res-top-wins'),
  resProducts: document.getElementById('res-products-grid'),
  resProductsSub: document.getElementById('res-products-sub'),
  resFreeTools: document.getElementById('res-free-tools'),
  resAutoTitle: document.getElementById('res-auto-title'),
  resAutoDesc: document.getElementById('res-auto-desc'),
  resAutoConsultBtn: document.getElementById('res-auto-consult-btn'),
  btnReset: document.getElementById('btn-test-another'),
  btnCopy: document.getElementById('btn-copy-summary'),
};

function escapeHtml(str = '') {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function fmtToman(n) {
  return `${Number(n || 0).toLocaleString('fa-IR')} تومان`;
}

function fmtUsd(n) {
  const num = Number(n || 0);
  return `$${Number.isInteger(num) ? num : num.toFixed(2)} USDT/USDC`;
}

function initTheme() {
  const key = SITE_CONFIG.themeStorageKey || 'b2b_landing_theme';
  const saved = localStorage.getItem(key);
  document.documentElement.setAttribute('data-theme', saved === 'dark' ? 'dark' : 'light');
  els.themeToggle?.addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem(key, next);
  });
}

function trackVisit() {
  if (!WORKER_BASE || ['localhost', '127.0.0.1', ''].includes(window.location.hostname)) return;
  fetch(`${WORKER_BASE}/api/track`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ page: 'ai-advisor' }),
    keepalive: true,
  }).catch(() => {});
}

function renderQuickChips() {
  if (!els.quickChips) return;
  els.quickChips.innerHTML = QUICK_JOBS.map(
    (item, i) => `<button type="button" class="quick-chip" data-chip-idx="${i}">${escapeHtml(item.label)}</button>`,
  ).join('');

  els.quickChips.querySelectorAll('[data-chip-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.chipIdx);
      const picked = QUICK_JOBS[idx];
      if (!picked) return;
      els.jobInput.value = picked.value;
      els.quickChips.querySelectorAll('.quick-chip').forEach((c) => c.classList.toggle('is-selected', c === btn));
      els.jobInput.focus();
    });
  });
}

function setLoading(isLoading) {
  els.submitBtn.disabled = isLoading;
  els.submitBtn.textContent = isLoading ? 'در حال آنالیز هوشمند…' : '✨ آنالیز فوری با هوش مصنوعی';
  els.loadingBox.hidden = !isLoading;

  if (state.loadingTimer) {
    clearInterval(state.loadingTimer);
    state.loadingTimer = null;
  }

  if (isLoading) {
    let idx = 0;
    els.loadingStep.textContent = LOADING_STEPS[0];
    state.loadingTimer = setInterval(() => {
      idx = (idx + 1) % LOADING_STEPS.length;
      els.loadingStep.textContent = LOADING_STEPS[idx];
    }, 1700);
  }
}

function renderResults(analysis) {
  state.lastAnalysis = analysis;
  if (els.infoStrip) els.infoStrip.hidden = true;
  els.resultsBox.hidden = false;

  els.resJobTitle.textContent = `نقشه هوش مصنوعی برای: ${analysis.jobTitle}`;
  els.resTimeSaved.textContent = `⏱️ ${analysis.timeSavedEstimate}`;
  els.resSummary.textContent = analysis.summary;

  els.resWins.innerHTML = (analysis.topWins || [])
    .map(
      (win, i) => `
      <div class="win-item">
        <span class="win-num">${(i + 1).toLocaleString('fa-IR')}</span>
        <span>${escapeHtml(win)}</span>
      </div>`,
    )
    .join('');

  if (els.resProductsSub) {
    els.resProductsSub.textContent =
      analysis.budget === 'free'
        ? 'چون حالت رایگان را انتخاب کردید، ابزارهای زیر صرفاً جهت ارتقای اختیاری در آینده پیشنهاد شده‌اند:'
        : 'همه ابزارهای زیر هم‌اکنون در فروشگاه هوش‌یار موجود هستند و با کارت‌به‌کارت یا کریپتو (USDT/USDC) قابل سفارش‌اند:';
  }

  els.resProducts.innerHTML = (analysis.recommendedProducts || [])
    .map((prod) => {
      const iconHtml = renderServiceIconHtml(prod.slug, prod.accent || '#7b68c8');
      return `
      <article class="rec-prod-card">
        <div class="rec-prod-head">
          <div class="rec-prod-identity">
            ${iconHtml}
            <div class="rec-prod-titles">
              <span class="rec-prod-brand">${escapeHtml(prod.brand)}</span>
              <h4>${escapeHtml(prod.title)}</h4>
            </div>
          </div>
          <span class="priority-pill">${escapeHtml(prod.priority || 'پیشنهادی')}</span>
        </div>

        <p class="rec-prod-reason">${escapeHtml(prod.reason)}</p>

        <div class="rec-prod-price-row">
          <span class="rec-price-toman">شروع از ${fmtToman(prod.priceToman)}</span>
          <span class="rec-price-usd">${fmtUsd(prod.priceUsd)}</span>
        </div>

        <div class="rec-prod-actions">
          <a href="${escapeHtml(prod.shopUrl)}" class="rec-btn-primary">مشاهده و ثبت سفارش ↗</a>
          <a href="${escapeHtml(prod.tgUrl)}" target="_blank" rel="noopener noreferrer" class="rec-btn-ghost">خرید در تلگرام</a>
        </div>
      </article>`;
    })
    .join('');

  els.resFreeTools.innerHTML = (analysis.freeTools || [])
    .map(
      (ft) => `
      <div class="free-tool-card">
        <div class="free-tool-head">
          <strong>${escapeHtml(ft.name)}</strong>
          <span class="free-pill">رایگان</span>
        </div>
        <p>${escapeHtml(ft.why)}</p>
      </div>`,
    )
    .join('');

  if (analysis.automationIdea) {
    els.resAutoTitle.textContent = analysis.automationIdea.title;
    els.resAutoDesc.textContent = analysis.automationIdea.desc;
    if (els.resAutoConsultBtn) {
      els.resAutoConsultBtn.href = `./contact.html?service=${encodeURIComponent(`اتوماسیون اختصاصی برای ${analysis.jobTitle}`)}`;
    }
  }

  els.resultsBox.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function runAdvisor(e) {
  if (e) e.preventDefault();
  els.errorBox.hidden = true;

  const job = (els.jobInput.value || '').trim();
  const goal = (els.goalInput.value || '').trim();

  if (job.length < 2) {
    els.errorBox.hidden = false;
    els.errorBox.textContent = 'لطفاً عنوان شغل یا حوزه کاریتان را بنویسید (یا یکی از شغل‌های آماده بالا را لمس کنید).';
    els.jobInput.focus();
    return;
  }

  setLoading(true);
  els.resultsBox.hidden = true;

  try {
    const res = await fetch(`${WORKER_BASE}/api/job-advisor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        job,
        budget: state.budget,
        goal,
        lang: 'fa',
      }),
    });
    const data = await res.json();
    if (!res.ok || !data?.ok || !data?.analysis) {
      throw new Error(data?.error || 'خطا در دریافت تحلیل هوشمند');
    }
    renderResults(data.analysis);
  } catch (err) {
    els.errorBox.hidden = false;
    els.errorBox.innerHTML = `ارتباط با موتور تحلیل موقتاً دچار اختلال شد. لطفاً یک بار دیگر تلاش کنید یا مستقیم در ربات <a href="https://t.me/${BOT_USERNAME}" target="_blank" rel="noopener" style="text-decoration:underline">@${BOT_USERNAME}</a> شغلتان را بفرستید.`;
  } finally {
    setLoading(false);
  }
}

function copySummary() {
  const a = state.lastAnalysis;
  if (!a) return;
  const lines = [
    `✨ تحلیل هوشمند شغل: ${a.jobTitle}`,
    `⏱️ ${a.timeSavedEstimate}`,
    '',
    a.summary,
    '',
    '🧰 ابزارهای پیشنهادی فروشگاه هوش‌یار:',
    ...(a.recommendedProducts || []).map(
      (p) => `• ${p.title} (${fmtToman(p.priceToman)}): ${p.reason}`,
    ),
    '',
    '🆓 ابزارهای رایگان برای شروع:',
    ...(a.freeTools || []).map((f) => `• ${f.name}: ${f.why}`),
    '',
    `⚙️ ایده اتوماسیون: ${a.automationIdea?.title || ''}`,
    a.automationIdea?.desc || '',
    '',
    '🌐 https://musioamiri123.github.io/hooshyar-b2b-landing/ai-advisor.html',
  ];
  navigator.clipboard
    ?.writeText(lines.join('\n'))
    .then(() => {
      const orig = els.btnCopy.textContent;
      els.btnCopy.textContent = '✅ خلاصه تحلیل کپی شد!';
      setTimeout(() => {
        els.btnCopy.textContent = orig;
      }, 2200);
    })
    .catch(() => {});
}

function initHamburgerMenu() {
  const btn = document.getElementById('site-menu-btn');
  const drawer = document.getElementById('site-drawer');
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
    if (!drawer.hidden && !drawer.contains(e.target) && !btn.contains(e.target)) setOpen(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !drawer.hidden) setOpen(false);
  });
}

function init() {
  initTheme();
  initHamburgerMenu();
  trackVisit();
  renderQuickChips();

  els.budgetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.budget = btn.dataset.budget || 'any';
      els.budgetBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
    });
  });

  els.form?.addEventListener('submit', runAdvisor);

  els.btnReset?.addEventListener('click', () => {
    els.jobInput.value = '';
    els.goalInput.value = '';
    els.quickChips?.querySelectorAll('.quick-chip').forEach((c) => c.classList.remove('is-selected'));
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => els.jobInput.focus(), 350);
  });

  els.btnCopy?.addEventListener('click', copySummary);

  // Support shareable ?job=... query param
  const params = new URLSearchParams(window.location.search);
  const prefillJob = params.get('job');
  if (prefillJob && prefillJob.trim().length >= 2) {
    els.jobInput.value = prefillJob.trim();
    runAdvisor();
  }
}

init();
