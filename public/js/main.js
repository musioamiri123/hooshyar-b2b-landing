import { BRAND_NAME, SITE_CONFIG } from './config.js';
import { TRANSLATIONS, formatNumber } from './i18n.js';
import { SERVICE_ORDER, SERVICES_DETAIL } from './services-data.js';
import { mountSiteShell, renderDrawerServices } from './shell.js';
import { createRoiCalculator } from './roi-calculator.js';
import { createAudioPlayer } from './audio-player.js';
import { createHeroCarousel } from './carousel.js';
import { createScrollMascot } from './mascot.js';
import { initLiveRobotDemo } from './live-robot-3d.js';

const ROI_STORAGE_KEY = 'b2b_landing_roi_snapshot';

let activeLang = SITE_CONFIG.defaultLang;
let activeTheme = SITE_CONFIG.defaultTheme;
let activeScenarioId = 'support';
let activeTrackId = 'ops';
let openFaqIndex = 0;
let attachedRoi = loadSavedRoi();
let currentServiceId = getRequestedServiceId();

function getPageType() {
  return document.body?.dataset?.page || 'home';
}

function getRequestedServiceId() {
  try {
    const params = new URLSearchParams(window.location.search);
    const id = params.get('id');
    if (id && SERVICE_ORDER.includes(id)) return id;
  } catch {
    // Ignore URL errors
  }
  return SERVICE_ORDER[0];
}

function loadSavedRoi() {
  try {
    const raw = window.sessionStorage.getItem(ROI_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.staff === 'number') return parsed;
  } catch {
    // Ignore storage errors
  }
  return null;
}

function saveRoiSnapshot(snapshot) {
  attachedRoi = snapshot;
  try {
    window.sessionStorage.setItem(ROI_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage errors
  }
}

function getInitialLang() {
  try {
    const saved = window.localStorage.getItem(SITE_CONFIG.storageKey);
    if (saved === 'fa' || saved === 'en') return saved;
  } catch {
    // Ignore storage access restrictions
  }
  return SITE_CONFIG.defaultLang;
}

function getInitialTheme() {
  try {
    const saved = window.localStorage.getItem(SITE_CONFIG.themeStorageKey);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Ignore storage access restrictions
  }
  return SITE_CONFIG.defaultTheme;
}

function getByPath(obj, path) {
  return path.split('.').reduce((acc, part) => (acc ? acc[part] : undefined), obj);
}

const CHECK_SVG = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12" /></svg>`;

const ARROW_SVG = `<svg class="btn-arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" /></svg>`;

const SERVICE_ICONS = {
  media: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <rect x="3" y="5" width="22" height="15" rx="4" />
    <polygon class="anim-pulse" points="12 9.5 18 12.5 12 15.5 12 9.5" fill="currentColor" stroke="none" />
    <line x1="9" y1="24" x2="19" y2="24" />
    <circle class="anim-float" cx="22.5" cy="5.5" r="2.2" fill="#5ecba5" stroke="none" />
  </svg>`,
  camera: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M4 10a3 3 0 0 1 3-3h2.2l1.6-2.4h6.4L18.8 7H21a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V10z" />
    <circle class="anim-pulse" cx="14" cy="15" r="4.2" />
    <circle cx="20.2" cy="10.4" r="1.1" fill="currentColor" stroke="none" />
  </svg>`,
  spark: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path class="anim-float" d="M14 3l2.4 6.6L23 12l-6.6 2.4L14 21l-2.4-6.6L5 12l6.6-2.4L14 3z" />
    <circle class="anim-pulse" cx="22" cy="21" r="2" fill="#5ecba5" stroke="none" />
    <circle class="anim-pulse" cx="6" cy="6" r="1.4" fill="currentColor" stroke="none" />
  </svg>`,
  orbit: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <circle cx="14" cy="14" r="4" />
    <ellipse cx="14" cy="14" rx="11" ry="5.5" transform="rotate(-24 14 14)" />
    <g class="anim-spin-slow">
      <circle cx="23.5" cy="10" r="2.1" fill="#5ecba5" stroke="none" />
    </g>
  </svg>`,
  flow: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <rect x="3" y="4" width="8" height="7" rx="2.2" />
    <rect x="17" y="4" width="8" height="7" rx="2.2" />
    <rect x="10" y="17" width="8" height="7" rx="2.2" />
    <path class="anim-wave" stroke-dasharray="3 2" d="M7 11v2.5A2.5 2.5 0 0 0 9.5 16h9a2.5 2.5 0 0 0 2.5-2.5V11M14 16v1" />
  </svg>`,
  academy: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path class="anim-float" d="M14 4L3 9.5 14 15l11-5.5L14 4z" />
    <path d="M7 12.2v6.3c0 1.8 3.1 3.5 7 3.5s7-1.7 7-3.5v-6.3" />
    <line x1="25" y1="10" x2="25" y2="17.5" />
  </svg>`,
};

function prefillInterestAndScroll(interestTitle) {
  const challengeField = document.getElementById('field-challenge');
  const consultationEl = document.getElementById('consultation');
  if (challengeField && consultationEl) {
    if (interestTitle && !challengeField.value.trim()) {
      challengeField.value =
        activeLang === 'fa'
          ? `سلام! درباره «${interestTitle}» دوست دارم بیشتر صحبت کنیم: `
          : `Hi! I'd love to discuss "${interestTitle}": `;
    }
    consultationEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.setTimeout(() => {
      document.getElementById('field-managerName')?.focus({ preventScroll: true });
    }, 450);
    return;
  }

  // Navigate to dedicated contact page with pre-filled service query
  const q = interestTitle ? `?service=${encodeURIComponent(interestTitle)}` : '';
  window.location.href = `./contact.html${q}`;
}

function renderHeroMetrics(t) {
  const container = document.getElementById('hero-metrics');
  if (!container || !t.hero?.metrics) return;
  container.innerHTML = t.hero.metrics
    .map(
      (m) => `
      <div class="hero-metric">
        <span class="hero-metric-value">${m.value}</span>
        <span class="hero-metric-label">${m.label}</span>
      </div>`,
    )
    .join('');
}

/**
 * Minimalist homepage service cards: clean, scannable, each linking to its own dedicated page.
 */
function renderHomeServices(lang) {
  const grid = document.getElementById('home-services-grid');
  if (!grid) return;
  const detail = SERVICES_DETAIL[lang] || SERVICES_DETAIL.fa;

  grid.innerHTML = SERVICE_ORDER.map((id) => {
    const item = detail.items[id];
    return `
      <a href="./service.html?id=${id}" class="service-card service-card-minimal">
        <div class="service-card-top">
          <div class="service-icon-box" aria-hidden="true">
            ${SERVICE_ICONS[item.icon] || SERVICE_ICONS.spark}
          </div>
          <span class="service-tag">${item.badge}</span>
        </div>
        <h3>${item.shortTitle}</h3>
        <p>${item.shortDesc}</p>
        <span class="service-cta-link">
          <span>${detail.ui.viewService}</span>
          ${ARROW_SVG}
        </span>
      </a>`;
  }).join('');
}

function renderHomeShortcuts(t) {
  const grid = document.getElementById('home-shortcuts-grid');
  if (!grid || !t.homeShortcuts?.items) return;

  grid.innerHTML = t.homeShortcuts.items
    .map(
      (card) => `
      <a href="${card.href}" class="shortcut-card surface-panel">
        <span class="service-tag">${card.badge}</span>
        <h3>${card.title}</h3>
        <p>${card.desc}</p>
        <span class="service-cta-link">
          <span>${card.cta}</span>
          ${ARROW_SVG}
        </span>
      </a>`,
    )
    .join('');
}

/**
 * Renders the dedicated professional Service Page (./service.html?id=...).
 */
function renderServiceDetailPage(lang) {
  const heroEl = document.getElementById('service-hero-banner');
  if (!heroEl) return;

  const pack = SERVICES_DETAIL[lang] || SERVICES_DETAIL.fa;
  const ui = pack.ui;
  const activeId = pack.items[currentServiceId] ? currentServiceId : SERVICE_ORDER[0];
  const svc = pack.items[activeId];
  const brand = BRAND_NAME[lang] || BRAND_NAME.fa;

  document.title = `${svc.shortTitle} | ${brand}`;
  const canonicalHref = `https://hooshyar-ai.pages.dev/service?id=${encodeURIComponent(activeId)}`;
  const canonEl = document.querySelector('link[rel="canonical"]');
  if (canonEl) canonEl.setAttribute('href', canonicalHref);
  const ogUrlEl = document.querySelector('meta[property="og:url"]');
  if (ogUrlEl) ogUrlEl.setAttribute('content', canonicalHref);
  const ogTitleEl = document.querySelector('meta[property="og:title"]');
  if (ogTitleEl) ogTitleEl.setAttribute('content', `${svc.shortTitle} | ${brand}`);
  const descEl = document.querySelector('meta[name="description"]');
  if (descEl && svc.bannerSubtitle) descEl.setAttribute('content', svc.bannerSubtitle);

  const contactHref = `./contact.html?service=${encodeURIComponent(svc.shortTitle)}`;
  const tgHref = `https://t.me/${(SITE_CONFIG.telegram?.assistantUsername || 'hoshyar_helpbot').replace(/^@/, '')}`;

  // 1. Professional Hero Banner
  heroEl.innerHTML = `
    <div class="service-hero-card surface-panel">
      <div class="service-hero-media">
        <img src="./assets/images/${svc.image}.jpg" alt="${svc.alt}" width="1344" height="756" fetchpriority="high" decoding="async" />
        <div class="service-hero-scrim" aria-hidden="true"></div>
        <span class="service-hero-badge">${svc.badge}</span>
      </div>
      <div class="service-hero-body">
        <div class="service-hero-top-row">
          <a href="./" class="service-back-link">${ui.backHome}</a>
          <span class="section-kicker">${svc.bannerKicker}</span>
        </div>
        <h1>${svc.bannerTitle}</h1>
        <p class="service-hero-subtitle">${svc.bannerSubtitle}</p>

        <div class="service-hero-stats">
          ${svc.bannerStats
            .map(
              (st) => `
            <div class="service-hero-stat">
              <strong>${st.value}</strong>
              <span>${st.label}</span>
            </div>`,
            )
            .join('')}
        </div>

        <div class="hero-actions">
          <a href="${contactHref}" class="btn btn-primary btn-lg">
            <span>${ui.bookServiceCta}</span>
            ${ARROW_SVG}
          </a>
          <a href="${tgHref}" target="_blank" rel="noopener noreferrer" class="btn btn-ghost btn-lg">
            <span>${ui.askTelegramCta}</span>
          </a>
        </div>
      </div>
    </div>
  `;

  // 2. Service Switcher Bar
  const switcherEl = document.getElementById('service-switcher');
  if (switcherEl) {
    switcherEl.innerHTML = `
      <span class="service-switcher-label">${ui.allServicesLabel}</span>
      <div class="service-switcher-pills">
        ${SERVICE_ORDER.map((id) => {
          const item = pack.items[id];
          const active = id === svc.id;
          return `<a href="./service.html?id=${id}" class="service-pill ${active ? 'is-active' : ''}" data-switch-service="${id}">${item.navLabel}</a>`;
        }).join('')}
      </div>
    `;

    switcherEl.querySelectorAll('[data-switch-service]').forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const nextId = link.getAttribute('data-switch-service');
        if (!nextId || nextId === currentServiceId) return;
        currentServiceId = nextId;
        try {
          const url = new URL(window.location.href);
          url.searchParams.set('id', nextId);
          window.history.pushState({ id: nextId }, '', url.toString());
        } catch {
          // Ignore pushState restrictions
        }
        renderServiceDetailPage(activeLang);
        renderDrawerServices(activeLang, currentServiceId);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
  }

  // 3. Before / After Tailored Comparison
  const baEl = document.getElementById('service-before-after');
  if (baEl) {
    baEl.innerHTML = `
      <header class="section-header">
        <h2>${ui.problemTitle}</h2>
      </header>
      <div class="service-ba-grid">
        <article class="service-ba-card is-before surface-panel">
          <span class="ba-pill is-before">${ui.beforeLabel}</span>
          <p>${svc.beforeAfter.beforeText}</p>
        </article>
        <article class="service-ba-card is-after surface-panel">
          <span class="ba-pill is-after">${ui.afterLabel}</span>
          <p>${svc.beforeAfter.afterText}</p>
        </article>
      </div>
    `;
  }

  // 4. Deliverables Grid
  const delivEl = document.getElementById('service-deliverables');
  if (delivEl) {
    delivEl.innerHTML = `
      <header class="section-header">
        <p class="section-kicker">${ui.deliverablesKicker}</p>
        <h2>${ui.deliverablesTitle}</h2>
      </header>
      <div class="service-deliverables-grid">
        ${svc.deliverables
          .map(
            (d, i) => `
          <article class="deliverable-card surface-panel">
            <span class="deliverable-num">0${i + 1}</span>
            <h3>${d.title}</h3>
            <p>${d.desc}</p>
          </article>`,
          )
          .join('')}
      </div>
    `;
  }

  // 5. Best For + 3 Steps
  const bestForEl = document.getElementById('service-bestfor');
  if (bestForEl) {
    bestForEl.innerHTML = `
      <div class="service-bestfor-box surface-panel">
        <div>
          <p class="section-kicker">${ui.bestForKicker}</p>
          <h2>${ui.bestForTitle}</h2>
        </div>
        <div class="bestfor-chips">
          ${svc.bestFor
            .map(
              (b) => `<span class="bestfor-chip"><span class="service-check">${CHECK_SVG}</span>${b}</span>`,
            )
            .join('')}
        </div>
      </div>
    `;
  }

  const stepsEl = document.getElementById('service-steps');
  if (stepsEl) {
    stepsEl.innerHTML = `
      <header class="section-header">
        <p class="section-kicker">${ui.stepsKicker}</p>
        <h2>${ui.stepsTitle}</h2>
      </header>
      <div class="process-timeline">
        ${svc.steps
          .map(
            (st) => `
          <article class="process-card surface-panel">
            <div class="process-top">
              <span class="process-number">${st.num}</span>
              <span class="process-duration">${st.time}</span>
            </div>
            <h3>${st.title}</h3>
            <p>${st.desc}</p>
          </article>`,
          )
          .join('')}
      </div>
    `;
  }

  // 6. Service-specific Q&A + Bottom CTA + Other Services
  const faqEl = document.getElementById('service-faq');
  if (faqEl) {
    faqEl.innerHTML = `
      <header class="section-header">
        <p class="section-kicker">${ui.faqKicker}</p>
        <h2>${ui.faqTitle}</h2>
      </header>
      <div class="service-faq-grid">
        ${svc.faq
          .map(
            (item) => `
          <article class="service-faq-card surface-panel">
            <h3>${item.q}</h3>
            <p>${item.a}</p>
          </article>`,
          )
          .join('')}
      </div>

      <div class="service-cta-banner surface-panel">
        <div>
          <h3>${ui.bottomCtaTitle}</h3>
          <p>${ui.bottomCtaDesc}</p>
        </div>
        <a href="${contactHref}" class="btn btn-primary btn-lg">
          <span>${ui.bookServiceCta}</span>
          ${ARROW_SVG}
        </a>
      </div>
    `;
  }

  const othersEl = document.getElementById('service-others');
  if (othersEl) {
    const others = SERVICE_ORDER.filter((id) => id !== svc.id).slice(0, 3);
    othersEl.innerHTML = `
      <header class="section-header">
        <h2>${ui.otherServicesTitle}</h2>
      </header>
      <div class="services-grid">
        ${others
          .map((id) => {
            const item = pack.items[id];
            return `
            <a href="./service.html?id=${id}" class="service-card service-card-minimal">
              <div class="service-card-top">
                <div class="service-icon-box" aria-hidden="true">
                  ${SERVICE_ICONS[item.icon] || SERVICE_ICONS.spark}
                </div>
                <span class="service-tag">${item.badge}</span>
              </div>
              <h3>${item.shortTitle}</h3>
              <p>${item.shortDesc}</p>
              <span class="service-cta-link">
                <span>${ui.viewService}</span>
                ${ARROW_SVG}
              </span>
            </a>`;
          })
          .join('')}
      </div>
    `;
  }
}

function renderServices(t) {
  const grid = document.getElementById('services-grid');
  if (!grid || !t.services) return;
  renderHomeServices(activeLang);
}

function renderPortfolio(t) {
  const activeGrid = document.getElementById('active-case-grid');
  const grid = document.getElementById('portfolio-grid');
  if ((!grid && !activeGrid) || !t.portfolio) return;

  const renderCard = (item) => `
      <article class="case-card surface-panel ${item.featured ? 'case-card-featured' : ''}" data-case-id="${item.id}">
        <div class="case-media">
          <img
            src="./assets/images/${item.image}.jpg"
            alt="${item.alt}"
            width="1344"
            height="756"
            decoding="async"
          />
          <span class="case-industry-badge">${item.industry}</span>
          ${item.liveBadge ? `<span class="case-live-badge">${item.liveBadge}</span>` : ''}
        </div>

        <div class="case-body">
          <div class="case-head">
            <h3>${item.company}</h3>
            <p class="case-scope">${item.scope}</p>
          </div>

          ${
            Array.isArray(item.automations) && item.automations.length
              ? `
          <div class="case-automations">
            ${item.automationsTitle ? `<p class="case-automations-title">${item.automationsTitle}</p>` : ''}
            <ul class="case-automations-list">
              ${item.automations
                .map(
                  (bullet) => `
                <li>
                  <span class="service-check" aria-hidden="true">${CHECK_SVG}</span>
                  <span>${bullet}</span>
                </li>`,
                )
                .join('')}
            </ul>
          </div>`
              : ''
          }

          <div class="case-metrics">
            ${item.metrics
              .map(
                (m) => `
              <div class="case-metric">
                <strong>${m.value}</strong>
                <span>${m.label}</span>
              </div>`,
              )
              .join('')}
          </div>

          ${
            item.liveUrl
              ? `
          <div class="case-actions">
            <a href="${item.liveUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">
              <span>${item.liveCta || 'مشاهده پروژه زنده ↗'}</span>
            </a>
            ${
              item.advisorCta
                ? `<a href="./ai-advisor.html" class="btn btn-ghost btn-sm"><span>${item.advisorCta}</span></a>`
                : ''
            }
          </div>`
              : ''
          }

          <div class="case-quote">
            <blockquote>${item.quote}</blockquote>
            <div class="case-author">
              <span class="case-author-avatar" aria-hidden="true">${item.initials}</span>
              <div class="case-author-meta">
                <strong>${item.author}</strong>
                <span>${item.role}</span>
              </div>
            </div>
          </div>
        </div>
      </article>`;

  if (activeGrid) {
    const activeItems = t.portfolio.items.filter((it) => it.featured);
    const exampleItems = t.portfolio.items.filter((it) => !it.featured);
    activeGrid.innerHTML = activeItems.map(renderCard).join('');
    if (grid) grid.innerHTML = exampleItems.map(renderCard).join('');
  } else if (grid) {
    grid.innerHTML = t.portfolio.items.map(renderCard).join('');
  }
}

function renderComparison(t) {
  const tabsEl = document.getElementById('comparison-tabs');
  const stageEl = document.getElementById('comparison-cards');
  if (!tabsEl || !stageEl) return;

  tabsEl.innerHTML = '';
  t.comparison.scenarios.forEach((sc, index) => {
    const isActive = sc.id === activeScenarioId;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `scenario-tab ${isActive ? 'is-active' : ''}`;
    btn.id = `tab-scenario-${sc.id}`;
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', String(isActive));
    btn.setAttribute('aria-controls', `panel-scenario-${sc.id}`);
    btn.tabIndex = isActive ? 0 : -1;
    btn.textContent = sc.tab;

    btn.addEventListener('click', () => {
      if (activeScenarioId === sc.id) return;
      activeScenarioId = sc.id;
      renderComparison(TRANSLATIONS[activeLang]);
    });

    btn.addEventListener('keydown', (event) => {
      const scenarios = t.comparison.scenarios;
      const isRtl = activeLang === 'fa';
      let nextIdx = null;
      if (event.key === 'ArrowRight') {
        nextIdx = isRtl
          ? (index - 1 + scenarios.length) % scenarios.length
          : (index + 1) % scenarios.length;
      } else if (event.key === 'ArrowLeft') {
        nextIdx = isRtl
          ? (index + 1) % scenarios.length
          : (index - 1 + scenarios.length) % scenarios.length;
      }
      if (nextIdx !== null) {
        event.preventDefault();
        activeScenarioId = scenarios[nextIdx].id;
        renderComparison(TRANSLATIONS[activeLang]);
        document.getElementById(`tab-scenario-${activeScenarioId}`)?.focus();
      }
    });

    tabsEl.appendChild(btn);
  });

  const activeScenario =
    t.comparison.scenarios.find((sc) => sc.id === activeScenarioId) ||
    t.comparison.scenarios[0];

  stageEl.innerHTML = `
    <article
      class="comparison-spotlight surface-panel"
      id="panel-scenario-${activeScenario.id}"
      role="tabpanel"
      aria-labelledby="tab-scenario-${activeScenario.id}"
      data-scenario="${activeScenario.id}"
    >
      <header class="spotlight-header">
        <div class="spotlight-title-group">
          <span class="comparison-tag">${activeScenario.tab}</span>
          <h3>${activeScenario.title}</h3>
        </div>
        <div class="spotlight-impact-row" aria-label="${t.comparison.impactLabel}">
          ${activeScenario.metrics
            .map(
              (m) => `
            <div class="impact-stat">
              <strong>${m.value}</strong>
              <span>${m.label}</span>
            </div>`,
            )
            .join('')}
        </div>
      </header>

      <div class="spotlight-split">
        <div class="state-block state-before">
          <div class="state-head">
            <span class="state-indicator state-indicator-before" aria-hidden="true"></span>
            <span class="state-label">${t.comparison.beforeBadge}</span>
          </div>
          <p>${activeScenario.before}</p>
        </div>

        <div class="spotlight-divider" aria-hidden="true">
          <span class="spotlight-arrow">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
              <line x1="5" y1="12" x2="19" y2="12" />
              <polyline points="12 5 19 12 12 19" />
            </svg>
          </span>
        </div>

        <div class="state-block state-after">
          <div class="state-head">
            <span class="state-indicator state-indicator-after" aria-hidden="true"></span>
            <span class="state-label">${t.comparison.afterBadge}</span>
          </div>
          <p>${activeScenario.after}</p>
        </div>
      </div>
    </article>
  `;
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
          ${step.deliverables
            .map(
              (item) => `
            <li>
              <span class="deliverable-check">${CHECK_SVG}</span>
              <span>${item}</span>
            </li>`,
            )
            .join('')}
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
        (p, idx) => `
        <div class="academy-pillar">
          <span class="pillar-index">${formatNumber(idx + 1, activeLang).padStart(2, activeLang === 'fa' ? '۰' : '0')}</span>
          <div class="pillar-copy">
            <h3>${p.title}</h3>
            <p>${p.desc}</p>
          </div>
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
      if (activeTrackId === tr.id) return;
      activeTrackId = tr.id;
      renderAcademy(TRANSLATIONS[activeLang]);
    });
    trackTabsEl.appendChild(btn);
  });

  const activeTrack =
    t.academy.tracks.find((tr) => tr.id === activeTrackId) || t.academy.tracks[0];
  const pct = activeTrack.progressPct || 90;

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
    <div class="track-progress-bar" aria-hidden="true">
      <span style="width: ${pct}%"></span>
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

function renderPricing(t) {
  const grid = document.getElementById('pricing-grid');
  if (!grid || !t.pricing) return;

  grid.innerHTML = t.pricing.items
    .map(
      (tier) => `
      <article class="pricing-card ${tier.featured ? 'is-featured' : ''}">
        <div class="pricing-top">
          <span class="pricing-tier-badge">${tier.badge}</span>
        </div>
        <h3>${tier.title}</h3>
        <p class="pricing-desc">${tier.desc}</p>
        <div class="pricing-value">
          <strong>${tier.price}</strong>
          <span>${tier.priceNote}</span>
        </div>
        <ul class="pricing-features">
          ${tier.features
            .map(
              (f) => `
            <li>
              <span class="service-check">${CHECK_SVG}</span>
              <span>${f}</span>
            </li>`,
            )
            .join('')}
        </ul>
        <button
          type="button"
          class="btn ${tier.featured ? 'btn-primary' : 'btn-ghost'} btn-md btn-full"
          data-prefill-tier="${tier.title}"
        >
          <span>${tier.cta}</span>
          ${ARROW_SVG}
        </button>
        ${
          tier.id === 'starter' && document.documentElement.lang !== 'en'
            ? `<div style="display:flex;flex-direction:column;gap:0.45rem;margin-top:0.55rem">
                <a href="./shop.html?package=telegram_full" class="btn btn-ghost btn-md btn-full" style="justify-content:center;font-weight:800">
                  <span>💳 ثبت سفارش و پرداخت کارت‌به‌کارت (۱۸ میلیون)</span>
                </a>
                <a href="./shop.html?package=telegram_deposit" class="btn btn-ghost btn-md btn-full" style="justify-content:center;font-size:0.84rem;opacity:0.92">
                  <span>💳 پیش‌پرداخت شروع پروژه — فاز ۱ (۶ میلیون تومان)</span>
                </a>
              </div>`
            : ''
        }
      </article>`,
    )
    .join('');

  grid.querySelectorAll('[data-prefill-tier]').forEach((btn) => {
    btn.addEventListener('click', () => {
      prefillInterestAndScroll(btn.getAttribute('data-prefill-tier'));
    });
  });
}

function renderFaq(t) {
  const list = document.getElementById('faq-list');
  if (!list || !t.faq) return;

  list.innerHTML = t.faq.items
    .map((item, idx) => {
      const isOpen = idx === openFaqIndex;
      return `
        <article class="faq-item ${isOpen ? 'is-open' : ''}">
          <button
            type="button"
            class="faq-trigger"
            id="faq-trigger-${idx}"
            aria-expanded="${isOpen}"
            aria-controls="faq-panel-${idx}"
            data-faq-idx="${idx}"
          >
            <span>${item.q}</span>
            <span class="faq-chevron" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </span>
          </button>
          <div class="faq-answer" id="faq-panel-${idx}" role="region" aria-labelledby="faq-trigger-${idx}" ${isOpen ? '' : 'hidden'}>
            <p>${item.a}</p>
          </div>
        </article>`;
    })
    .join('');

  list.querySelectorAll('.faq-trigger').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.getAttribute('data-faq-idx'));
      openFaqIndex = openFaqIndex === idx ? -1 : idx;
      renderFaq(TRANSLATIONS[activeLang]);
    });
  });
}

function renderFormStatic(t) {
  const guaranteesEl = document.getElementById('form-guarantees');
  if (guaranteesEl) {
    guaranteesEl.innerHTML = t.form.guarantees
      .map(
        (g) => `
      <li>
        <span class="guarantee-icon">${CHECK_SVG}</span>
        <span>${g}</span>
      </li>`,
      )
      .join('');
  }

  const agendaItemsEl = document.getElementById('form-agenda-items');
  if (agendaItemsEl && Array.isArray(t.form.agendaItems)) {
    agendaItemsEl.innerHTML = t.form.agendaItems
      .map(
        (item) => `
      <div class="agenda-item">
        <span class="agenda-time">${item.time}</span>
        <span class="agenda-text">${item.text}</span>
      </div>`,
      )
      .join('');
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

function setupThemeToggle() {
  const btn = document.getElementById('theme-toggle-btn');

  function applyTheme(theme) {
    activeTheme = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', activeTheme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', activeTheme === 'dark' ? '#0b1416' : '#f0eee9');
    }
    if (btn) {
      btn.setAttribute('aria-pressed', String(activeTheme === 'dark'));
      const tNav = TRANSLATIONS[activeLang]?.nav;
      if (tNav) {
        btn.setAttribute(
          'aria-label',
          activeTheme === 'dark' ? tNav.themeToLight : tNav.themeToDark,
        );
      }
    }
    try {
      window.localStorage.setItem(SITE_CONFIG.themeStorageKey, activeTheme);
    } catch {
      // Ignore storage error
    }
  }

  btn?.addEventListener('click', () => {
    applyTheme(activeTheme === 'dark' ? 'light' : 'dark');
  });

  applyTheme(getInitialTheme());
  return { refreshLabel: () => applyTheme(activeTheme) };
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
    { threshold: 0.06, rootMargin: '0px 0px -28px 0px' },
  );

  items.forEach((el) => observer.observe(el));
}

function setupConsultationForm() {
  const form = document.getElementById('consultation-form');
  if (!form) return;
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

    const targetUrl =
      SITE_CONFIG.telegram?.webhookUrl ||
      SITE_CONFIG.form.directWebhookUrl ||
      SITE_CONFIG.form.endpoint;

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
  const header = document.getElementById('site-header');
  const menuBtn = document.getElementById('mobile-menu-btn');
  const navDrawer = document.getElementById('mobile-nav');
  const backdrop = document.getElementById('mobile-nav-backdrop');

  function syncScrollHeader() {
    if (!header) return;
    header.classList.toggle('is-scrolled', window.scrollY > 18);
  }
  window.addEventListener('scroll', syncScrollHeader, { passive: true });
  syncScrollHeader();

  const navLinks = Array.from(document.querySelectorAll('.main-nav a[data-nav-section]'));
  const sections = navLinks
    .map((link) => document.getElementById(link.dataset.navSection))
    .filter(Boolean);

  if (sections.length > 0 && 'IntersectionObserver' in window) {
    const spyObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = entry.target.id;
          navLinks.forEach((link) => {
            link.classList.toggle('is-active', link.dataset.navSection === id);
          });
        });
      },
      { rootMargin: '-32% 0px -56% 0px', threshold: 0 },
    );
    sections.forEach((sec) => spyObserver.observe(sec));
  }

  if (!menuBtn || !navDrawer) return;

  function setDrawerOpen(open) {
    menuBtn.setAttribute('aria-expanded', String(open));
    navDrawer.hidden = !open;
    if (backdrop) backdrop.hidden = !open;
    document.body.classList.toggle('nav-open', open);
  }

  menuBtn.addEventListener('click', () => {
    const expanded = menuBtn.getAttribute('aria-expanded') === 'true';
    setDrawerOpen(!expanded);
  });

  backdrop?.addEventListener('click', () => setDrawerOpen(false));

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && menuBtn.getAttribute('aria-expanded') === 'true') {
      setDrawerOpen(false);
      menuBtn.focus();
    }
  });

  navDrawer.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest('a')) {
      setDrawerOpen(false);
    }
  });
}

function applyContactPagePrefills() {
  const challengeField = document.getElementById('field-challenge');
  if (challengeField && !challengeField.value.trim()) {
    try {
      const params = new URLSearchParams(window.location.search);
      const serviceParam = params.get('service');
      if (serviceParam) {
        challengeField.value =
          activeLang === 'fa'
            ? `سلام! درباره «${serviceParam}» دوست دارم مشاوره رایگان بگیرم: `
            : `Hi! I'd like a free chat about "${serviceParam}": `;
      }
    } catch {
      // Ignore query errors
    }
  }

  const select = document.getElementById('field-teamSize');
  if (select && !select.value && attachedRoi) {
    const s = attachedRoi.staff;
    if (s <= 15) select.value = '1-15';
    else if (s <= 50) select.value = '16-50';
    else if (s <= 150) select.value = '51-150';
    else select.value = '151-500';
  }
}

function initApp() {
  const pageType = getPageType();
  mountSiteShell(pageType);

  const themeCtrl = setupThemeToggle();
  const heroCarousel = createHeroCarousel();
  const scrollMascot = createScrollMascot();
  const liveRobotDemo = pageType === 'live-demo' ? initLiveRobotDemo() : null;

  const roiCalc = createRoiCalculator({
    onApplyEstimate(snapshot) {
      saveRoiSnapshot(snapshot);
      renderAttachedRoiBanner();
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

  // Wire quick-chat pill to Telegram username
  const quickChatBtn = document.getElementById('quick-chat-btn');
  if (quickChatBtn && SITE_CONFIG.telegram?.assistantUsername) {
    quickChatBtn.href = `https://t.me/${SITE_CONFIG.telegram.assistantUsername.replace(/^@/, '')}`;
    quickChatBtn.target = '_blank';
    quickChatBtn.rel = 'noopener noreferrer';
  }

  function applyLanguage(lang) {
    activeLang = lang === 'en' ? 'en' : 'fa';
    const t = TRANSLATIONS[activeLang];
    const brand = BRAND_NAME[activeLang] || BRAND_NAME.fa;

    document.documentElement.lang = activeLang;
    document.documentElement.dir = activeLang === 'fa' ? 'rtl' : 'ltr';

    if (pageType === 'cases' && t.pages?.cases) {
      document.title = `${t.nav.cases} | ${brand}`;
    } else if (pageType === 'pricing' && t.pages?.pricing) {
      document.title = `${t.nav.pricing} | ${brand}`;
    } else if (pageType === 'contact' && t.pages?.contact) {
      document.title = `${t.nav.contact} | ${brand}`;
    } else if (pageType === 'live-demo' && t.liveDemo?.pageTitle) {
      document.title = `${t.liveDemo.pageTitle} | ${brand}`;
    } else if (pageType !== 'service') {
      document.title = t.meta.title;
    }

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

    const menuBtn = document.getElementById('mobile-menu-btn');
    if (menuBtn && t.nav.menuToggle) {
      menuBtn.setAttribute('aria-label', t.nav.menuToggle);
    }

    document.querySelectorAll('[data-lang-option]').forEach((btn) => {
      const isSelected = btn.getAttribute('data-lang-option') === activeLang;
      btn.classList.toggle('is-active', isSelected);
      btn.setAttribute('aria-pressed', String(isSelected));
    });

    renderDrawerServices(activeLang, pageType === 'service' ? currentServiceId : '');
    themeCtrl.refreshLabel();
    heroCarousel.setSlides(t.hero.carousel, t.hero.carouselControls);
    renderHeroMetrics(t);
    renderHomeServices(activeLang);
    renderHomeShortcuts(t);
    renderServices(t);
    renderServiceDetailPage(activeLang);
    renderPortfolio(t);
    roiCalc.setLanguage(activeLang, t.roi.presets);
    renderComparison(t);
    renderProcess(t);
    renderAcademy(t);
    renderPricing(t);
    renderFaq(t);
    renderFormStatic(t);
    applyContactPagePrefills();
    scrollMascot.setContent(t.mascot);
    audioPlayer.setLanguage(activeLang);
    liveRobotDemo?.setLanguage(activeLang);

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

  if (pageType === 'service') {
    window.addEventListener('popstate', () => {
      currentServiceId = getRequestedServiceId();
      renderServiceDetailPage(activeLang);
      renderDrawerServices(activeLang, currentServiceId);
    });
  }

  setupNavigation();
  setupConsultationForm();
  setupScrollReveal();
  applyLanguage(getInitialLang());
}

document.addEventListener('DOMContentLoaded', initApp);
