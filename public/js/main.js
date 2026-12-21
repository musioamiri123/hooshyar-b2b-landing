import { BRAND_NAME, SITE_CONFIG } from './config.js';
import { TRANSLATIONS, formatNumber } from './i18n.js';
import { createRoiCalculator } from './roi-calculator.js';
import { createAudioPlayer } from './audio-player.js';

let activeLang = SITE_CONFIG.defaultLang;
let activeScenarioId = 'support';
let activeTrackId = 'ops';
let attachedRoi = null;

function getInitialLang() {
  try {
    const saved = window.localStorage.getItem(SITE_CONFIG.storageKey);
    if (saved === 'fa' || saved === 'en') return saved;
  } catch {
    // Ignore storage access restrictions
  }
  return SITE_CONFIG.defaultLang;
}

function getByPath(obj, path) {
  return path.split('.').reduce((acc, part) => (acc ? acc[part] : undefined), obj);
}

function renderHeroMetrics(t) {
  const container = document.getElementById('hero-metrics');
  if (!container) return;
  container.innerHTML = t.hero.metrics
    .map(
      (m) => `
      <div class="hero-metric">
        <span class="hero-metric-value">${m.value}</span>
        <span class="hero-metric-label">${m.label}</span>
      </div>`,
    )
    .join('');

  const rowsEl = document.getElementById('hero-board-rows');
  if (rowsEl) {
    rowsEl.innerHTML = t.hero.boardRows
      .map(
        (r) => `
        <div class="board-row">
          <div class="board-row-main">
            <span class="board-row-name">${r.name}</span>
            <span class="board-row-status">${r.status}</span>
          </div>
          <span class="board-row-delta">${r.delta}</span>
        </div>`,
      )
      .join('');
  }
}

function renderComparison(t) {
  const tabsEl = document.getElementById('comparison-tabs');
  const gridEl = document.getElementById('comparison-cards');
  if (!tabsEl || !gridEl) return;

  tabsEl.innerHTML = '';
  t.comparison.scenarios.forEach((sc) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `scenario-tab ${sc.id === activeScenarioId ? 'is-active' : ''}`;
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', String(sc.id === activeScenarioId));
    btn.textContent = sc.tab;
    btn.addEventListener('click', () => {
      activeScenarioId = sc.id;
      renderComparison(TRANSLATIONS[activeLang]);
    });
    tabsEl.appendChild(btn);
  });

  gridEl.innerHTML = t.comparison.scenarios
    .map(
      (sc) => `
      <article class="comparison-card ${sc.id === activeScenarioId ? 'is-featured' : ''}" data-scenario="${sc.id}">
        <header class="comparison-card-header">
          <span class="comparison-tag">${sc.tab}</span>
          <h3>${sc.title}</h3>
        </header>
        <div class="comparison-columns">
          <div class="state-block state-before">
            <span class="state-label">${t.comparison.beforeBadge}</span>
            <p>${sc.before}</p>
          </div>
          <div class="state-block state-after">
            <span class="state-label">${t.comparison.afterBadge}</span>
            <p>${sc.after}</p>
          </div>
        </div>
        <footer class="comparison-metrics">
          ${sc.metrics
            .map(
              (m) => `
            <div class="impact-stat">
              <strong>${m.value}</strong>
              <span>${m.label}</span>
            </div>`,
            )
            .join('')}
        </footer>
      </article>`,
    )
    .join('');
}

function renderProcess(t) {
  const listEl = document.getElementById('process-steps');
  if (!listEl) return;

  listEl.innerHTML = t.process.steps
    .map(
      (step) => `
      <article class="process-card">
        <div class="process-card-top">
          <span class="process-number">${step.number}</span>
          <span class="process-duration">${step.duration}</span>
        </div>
        <h3>${step.title}</h3>
        <p class="process-desc">${step.description}</p>
        <ul class="process-deliverables">
          ${step.deliverables.map((item) => `<li>${item}</li>`).join('')}
        </ul>
      </article>`,
    )
    .join('');
}

function renderAcademy(t) {
  const pillarsEl = document.getElementById('academy-pillars');
  if (pillarsEl) {
    pillarsEl.innerHTML = t.academy.pillars
      .map(
        (p) => `
        <div class="academy-pillar">
          <h3>${p.title}</h3>
          <p>${p.desc}</p>
        </div>`,
      )
      .join('');
  }

  const trackTabsEl = document.getElementById('academy-track-tabs');
  const previewEl = document.getElementById('academy-track-preview');
  if (!trackTabsEl || !previewEl) return;

  trackTabsEl.innerHTML = '';
  t.academy.tracks.forEach((tr) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `track-tab ${tr.id === activeTrackId ? 'is-active' : ''}`;
    btn.setAttribute('aria-pressed', String(tr.id === activeTrackId));
    btn.textContent = tr.label;
    btn.addEventListener('click', () => {
      activeTrackId = tr.id;
      renderAcademy(TRANSLATIONS[activeLang]);
    });
    trackTabsEl.appendChild(btn);
  });

  const activeTrack =
    t.academy.tracks.find((tr) => tr.id === activeTrackId) || t.academy.tracks[0];

  previewEl.innerHTML = `
    <div class="track-meta">
      <div>
        <h4 class="track-title">${activeTrack.label}</h4>
        <p class="track-role">${activeTrack.role}</p>
      </div>
      <div class="track-stats">
        <span class="track-chip">${activeTrack.timePerWeek}</span>
        <span class="track-chip track-chip-accent">${activeTrack.completion}</span>
      </div>
    </div>
    <div class="module-list">
      ${activeTrack.modules
        .map(
          (mod) => `
        <div class="module-item">
          <div class="module-head">
            <span class="module-step">${mod.step}</span>
            <span class="module-duration">${mod.duration}</span>
          </div>
          <h5>${mod.title}</h5>
          <p>${mod.output}</p>
        </div>`,
        )
        .join('')}
    </div>
  `;
}

function renderFormStatic(t) {
  const guaranteesEl = document.getElementById('form-guarantees');
  if (guaranteesEl) {
    guaranteesEl.innerHTML = t.form.guarantees.map((g) => `<li>${g}</li>`).join('');
  }

  const teamSelect = document.getElementById('field-teamSize');
  if (teamSelect) {
    const prevValue = teamSelect.value;
    teamSelect.innerHTML = `
      <option value="">${t.form.fields.teamSizePlaceholder}</option>
      ${t.form.fields.teamSizeOptions
        .map((opt) => `<option value="${opt.value}">${opt.label}</option>`)
        .join('')}
    `;
    if (prevValue) teamSelect.value = prevValue;
  }

  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    const key = el.getAttribute('data-i18n-placeholder');
    const val = getByPath(t, key);
    if (typeof val === 'string') el.setAttribute('placeholder', val);
  });

  renderAttachedRoiBanner();
}

function renderAttachedRoiBanner() {
  const banner = document.getElementById('form-roi-banner');
  const textEl = document.getElementById('form-roi-banner-text');
  if (!banner || !textEl) return;

  if (!attachedRoi) {
    banner.hidden = true;
    return;
  }

  const t = TRANSLATIONS[activeLang].form;
  const formatted = t.roiAttachedTemplate
    .replace('{staff}', formatNumber(attachedRoi.staff, activeLang))
    .replace('{hours}', formatNumber(attachedRoi.monthlySavedHours, activeLang));
  textEl.textContent = `${t.roiAttachedPrefix} ${formatted}`;
  banner.hidden = false;
}

function updateBrandText(lang) {
  const name = BRAND_NAME[lang] || BRAND_NAME.fa;
  document.querySelectorAll('[data-brand-name]').forEach((el) => {
    el.textContent = name;
  });
}

function setupScrollReveal() {
  const items = document.querySelectorAll('.reveal');
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    items.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
  );

  items.forEach((el) => observer.observe(el));
}

function setupConsultationForm() {
  const form = document.getElementById('consultation-form');
  const submitBtn = document.getElementById('form-submit-btn');
  const formErrorBanner = document.getElementById('form-global-error');
  const successCard = document.getElementById('form-success-card');
  const successBody = document.getElementById('form-success-body');
  const successRef = document.getElementById('form-success-ref');
  const resetBtn = document.getElementById('form-new-request-btn');

  const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const phoneRe = /^[+\d][\d\s\-().]{6,22}$/;

  function clearErrors() {
    form.querySelectorAll('.field-error').forEach((el) => {
      el.textContent = '';
    });
    form.querySelectorAll('.has-error').forEach((el) => {
      el.classList.remove('has-error');
    });
    if (formErrorBanner) {
      formErrorBanner.hidden = true;
      formErrorBanner.textContent = '';
    }
  }

  function showFieldError(fieldName, message) {
    const errEl = document.getElementById(`error-${fieldName}`);
    const inputEl = document.getElementById(`field-${fieldName}`);
    if (errEl) errEl.textContent = message;
    if (inputEl) inputEl.classList.add('has-error');
  }

  function validateClient(data) {
    const tErr = TRANSLATIONS[activeLang].form.errors;
    let valid = true;

    if (data.managerName.trim().length < 2) {
      showFieldError('managerName', tErr.managerName);
      valid = false;
    }
    if (data.companyName.trim().length < 2) {
      showFieldError('companyName', tErr.companyName);
      valid = false;
    }
    if (!data.teamSize) {
      showFieldError('teamSize', tErr.teamSize);
      valid = false;
    }
    const contactTrimmed = data.contact.trim();
    const contactCompact = contactTrimmed.replace(/\s+/g, '');
    if (!emailRe.test(contactCompact) && !phoneRe.test(contactTrimmed)) {
      showFieldError('contact', tErr.contact);
      valid = false;
    }
    if (data.challenge.trim().length < 10) {
      showFieldError('challenge', tErr.challenge);
      valid = false;
    }

    return valid;
  }

  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearErrors();

    const payload = {
      managerName: document.getElementById('field-managerName').value.trim(),
      companyName: document.getElementById('field-companyName').value.trim(),
      teamSize: document.getElementById('field-teamSize').value,
      contact: document.getElementById('field-contact').value.trim(),
      challenge: document.getElementById('field-challenge').value.trim(),
      lang: activeLang,
      roiSnapshot: attachedRoi
        ? {
            staff: attachedRoi.staff,
            weeklyHours: attachedRoi.weeklyHours,
            monthlySavedHours: attachedRoi.monthlySavedHours,
          }
        : null,
    };

    if (!validateClient(payload)) return;

    const tForm = TRANSLATIONS[activeLang].form;
    submitBtn.disabled = true;
    submitBtn.textContent = tForm.submitting;

    const targetUrl = SITE_CONFIG.form.directWebhookUrl || SITE_CONFIG.form.endpoint;

    try {
      const response = await fetch(targetUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const body = await response.json().catch(() => ({}));
      if (!response.ok || body.ok === false) {
        if (body.errors) {
          Object.keys(body.errors).forEach((field) => {
            if (tForm.errors[field]) showFieldError(field, tForm.errors[field]);
          });
        } else {
          throw new Error('Request rejected');
        }
        return;
      }

      form.hidden = true;
      successCard.hidden = false;
      successBody.textContent = tForm.success.body
        .replace('{name}', payload.managerName)
        .replace('{company}', payload.companyName);
      successRef.textContent = `${tForm.success.refLabel} ${body.referenceId || 'OK'}`;
    } catch {
      formErrorBanner.textContent = tForm.errors.network;
      formErrorBanner.hidden = false;
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = TRANSLATIONS[activeLang].form.submit;
    }
  });

  resetBtn?.addEventListener('click', () => {
    form.reset();
    clearErrors();
    successCard.hidden = true;
    form.hidden = false;
  });
}

function setupNavigation() {
  const menuBtn = document.getElementById('mobile-menu-btn');
  const navDrawer = document.getElementById('mobile-nav');
  if (!menuBtn || !navDrawer) return;

  menuBtn.addEventListener('click', () => {
    const expanded = menuBtn.getAttribute('aria-expanded') === 'true';
    menuBtn.setAttribute('aria-expanded', String(!expanded));
    navDrawer.hidden = expanded;
  });

  navDrawer.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      menuBtn.setAttribute('aria-expanded', 'false');
      navDrawer.hidden = true;
    });
  });
}

function initApp() {
  const roiCalc = createRoiCalculator({
    onApplyEstimate(snapshot) {
      attachedRoi = snapshot;
      renderAttachedRoiBanner();
      // Auto-select matching team size range in form if still blank
      const select = document.getElementById('field-teamSize');
      if (select && !select.value) {
        const s = snapshot.staff;
        if (s <= 15) select.value = '1-15';
        else if (s <= 50) select.value = '16-50';
        else if (s <= 150) select.value = '51-150';
        else select.value = '151-500';
      }
    },
  });

  const audioPlayer = createAudioPlayer();

  function applyLanguage(lang) {
    activeLang = lang === 'en' ? 'en' : 'fa';
    const t = TRANSLATIONS[activeLang];

    document.documentElement.lang = activeLang;
    document.documentElement.dir = activeLang === 'fa' ? 'rtl' : 'ltr';
    document.title = t.meta.title;

    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute('content', t.meta.description);

    try {
      window.localStorage.setItem(SITE_CONFIG.storageKey, activeLang);
    } catch {
      // Ignore storage error
    }

    updateBrandText(activeLang);

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      const val = getByPath(t, key);
      if (typeof val === 'string') el.textContent = val;
    });

    // Update language switchers (header & footer)
    document.querySelectorAll('[data-lang-option]').forEach((btn) => {
      const isSelected = btn.getAttribute('data-lang-option') === activeLang;
      btn.classList.toggle('is-active', isSelected);
      btn.setAttribute('aria-pressed', String(isSelected));
    });

    renderHeroMetrics(t);
    roiCalc.setLanguage(activeLang, t.roi.presets);
    renderComparison(t);
    renderProcess(t);
    renderAcademy(t);
    renderFormStatic(t);
    audioPlayer.setLanguage(activeLang);

    // Clear stale validation or global error text when switching language
    document.querySelectorAll('#consultation-form .field-error').forEach((el) => {
      el.textContent = '';
    });
    document.querySelectorAll('#consultation-form .has-error').forEach((el) => {
      el.classList.remove('has-error');
    });
    const globalErr = document.getElementById('form-global-error');
    if (globalErr) {
      globalErr.hidden = true;
      globalErr.textContent = '';
    }
  }

  document.querySelectorAll('[data-lang-option]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetLang = btn.getAttribute('data-lang-option');
      if (targetLang && targetLang !== activeLang) {
        applyLanguage(targetLang);
      }
    });
  });

  setupNavigation();
  setupConsultationForm();
  setupScrollReveal();
  applyLanguage(getInitialLang());
}

document.addEventListener('DOMContentLoaded', initApp);
