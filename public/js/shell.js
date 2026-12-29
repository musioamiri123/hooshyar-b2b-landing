import { BRAND_NAME, SITE_CONFIG } from './config.js';
import { SERVICE_ORDER, SERVICES_DETAIL } from './services-data.js';

const CF_ANALYTICS_TOKEN = 'd7f28c5b3fc64f3d9cc4ddb882f5e691';

function initSiteAnalytics(activePage) {
  const host = window.location.hostname || '';
  const isLocal = host === 'localhost' || host === '127.0.0.1' || host === '';
  if (isLocal) return;

  if (!document.querySelector('script[data-cf-beacon]')) {
    const script = document.createElement('script');
    script.defer = true;
    script.src = 'https://static.cloudflareinsights.com/beacon.min.js';
    script.setAttribute('data-cf-beacon', JSON.stringify({ token: CF_ANALYTICS_TOKEN }));
    document.head.appendChild(script);
  }

  const workerBase = (SITE_CONFIG.telegram?.webhookUrl || '').replace(/\/api\/consultation$/, '');
  if (workerBase) {
    const pageKey =
      activePage === 'service'
        ? `service:${new URLSearchParams(window.location.search).get('id') || 'automation'}`
        : activePage || 'home';
    fetch(`${workerBase}/api/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ page: pageKey }),
      keepalive: true,
    }).catch(() => {});
  }
}

const BRAND_LOGO_SVG = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none">
  <rect x="3" y="3" width="7.5" height="7.5" rx="2.4" fill="currentColor" />
  <rect x="13.5" y="3" width="7.5" height="7.5" rx="2.4" stroke="currentColor" stroke-width="1.8" />
  <rect x="3" y="13.5" width="7.5" height="7.5" rx="2.4" stroke="currentColor" stroke-width="1.8" />
  <circle cx="17.25" cy="17.25" r="3.75" fill="#5ecba5" />
</svg>`;

/**
 * Injects the shared Header, Categorized Hamburger Menu Drawer, Footer,
 * Flying Robot Mascot, and Floating Audio/Telegram Controls across all pages.
 */
export function mountSiteShell(activePage = 'home') {
  initSiteAnalytics(activePage);
  const topSlot = document.getElementById('site-shell-top');
  const bottomSlot = document.getElementById('site-shell-bottom');

  if (topSlot && !document.getElementById('site-header')) {
    topSlot.innerHTML = `
      <div class="ambient-backdrop" aria-hidden="true">
        <div class="ambient-orb ambient-orb-1"></div>
        <div class="ambient-orb ambient-orb-2"></div>
        <div class="ambient-orb ambient-orb-3"></div>
      </div>
      <div class="surface-grain" aria-hidden="true"></div>

      <header class="site-header" id="site-header">
        <div class="container header-inner">
          <a href="./" class="brand" aria-label="Home">
            <span class="brand-mark" aria-hidden="true">${BRAND_LOGO_SVG}</span>
            <span class="brand-name" data-brand-name>${BRAND_NAME.fa}</span>
          </a>

          <nav class="main-nav" aria-label="Main navigation">
            <a href="./" class="${activePage === 'home' ? 'is-active' : ''}" data-i18n="nav.home">خانه</a>
            <a href="./shop.html" class="${activePage === 'shop' ? 'is-active' : ''}" data-i18n="nav.shop">فروشگاه AI</a>
            <a href="./service.html?id=automation" class="${activePage === 'service' ? 'is-active' : ''}" data-i18n="nav.services">خدمات</a>
            <a href="./cases.html" class="${activePage === 'cases' ? 'is-active' : ''}" data-i18n="nav.cases">نمونه‌کارها</a>
            <a href="./pricing.html" class="${activePage === 'pricing' ? 'is-active' : ''}" data-i18n="nav.pricing">تعرفه‌ها</a>
            <a href="./blog.html" class="${activePage === 'blog' ? 'is-active' : ''}" data-i18n="nav.journal">مجله</a>
            <a href="./live-demo.html" class="nav-live-pill ${activePage === 'live-demo' ? 'is-active' : ''}" data-i18n="nav.liveDemo">تست زنده هوش‌آوا</a>
          </nav>

          <div class="header-actions">
            <button
              type="button"
              class="theme-toggle-btn"
              id="theme-toggle-btn"
              aria-label="Toggle color theme"
              aria-pressed="false"
            >
              <svg class="icon-moon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
              </svg>
              <svg class="icon-sun" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
              </svg>
            </button>

            <div class="lang-switch" role="group" aria-label="Language switcher">
              <button type="button" class="lang-btn is-active" data-lang-option="fa" aria-pressed="true">FA</button>
              <button type="button" class="lang-btn" data-lang-option="en" aria-pressed="false">EN</button>
            </div>

            <a href="./contact.html" class="btn btn-primary btn-sm header-cta" data-i18n="nav.cta">مشاوره رایگان</a>

            <button
              type="button"
              class="mobile-menu-btn"
              id="mobile-menu-btn"
              aria-expanded="false"
              aria-controls="mobile-nav"
              aria-label="باز کردن منو"
            >
              <svg class="icon-menu" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" aria-hidden="true">
                <line x1="4" y1="7" x2="20" y2="7" />
                <line x1="4" y1="12" x2="20" y2="12" />
                <line x1="4" y1="17" x2="20" y2="17" />
              </svg>
              <svg class="icon-close" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" aria-hidden="true">
                <line x1="6" y1="6" x2="18" y2="18" />
                <line x1="18" y1="6" x2="6" y2="18" />
              </svg>
            </button>
          </div>
        </div>

        <nav class="mobile-nav" id="mobile-nav" hidden aria-label="Categorized site menu">
          <div class="container mobile-nav-inner">
            <div class="drawer-grid">
              <div class="drawer-group">
                <p class="drawer-group-title" data-i18n="nav.drawerServicesGroup">خدمات تخصصی ما</p>
                <div class="drawer-links" id="drawer-services-links"></div>
              </div>
              <div class="drawer-group">
                <p class="drawer-group-title" data-i18n="nav.drawerMoreGroup">بخش‌های سایت</p>
                <div class="drawer-links">
                  <a href="./" class="${activePage === 'home' ? 'is-active' : ''}" data-i18n="nav.home">خانه</a>
                  <a href="./shop.html" class="${activePage === 'shop' ? 'is-active' : ''}" data-i18n="nav.shop">فروشگاه AI</a>
                  <a href="./ai-advisor.html" class="${activePage === 'advisor' ? 'is-active' : ''}" data-i18n="nav.advisor">مشاور هوشمند شغل</a>
                  <a href="./cases.html" class="${activePage === 'cases' ? 'is-active' : ''}" data-i18n="nav.cases">نمونه‌کارها</a>
                  <a href="./pricing.html" class="${activePage === 'pricing' ? 'is-active' : ''}" data-i18n="nav.pricing">تعرفه‌ها</a>
                  <a href="./blog.html" data-i18n="nav.journal">مجله</a>
                  <a href="./live-demo.html" class="${activePage === 'live-demo' ? 'is-active' : ''}" data-i18n="nav.liveDemo">تست زنده هوش‌آوا</a>
                  <a href="./contact.html" class="${activePage === 'contact' ? 'is-active' : ''}" data-i18n="nav.contact">مشاوره</a>
                  <a href="./classic.html" data-i18n="nav.classic">نمای کلاسیک</a>
                </div>
                <div class="mobile-nav-cta-wrap">
                  <a href="./contact.html" class="btn btn-primary btn-md btn-full" data-i18n="nav.cta">مشاوره</a>
                </div>
              </div>
            </div>
          </div>
        </nav>
      </header>
      <div class="mobile-nav-backdrop" id="mobile-nav-backdrop" hidden aria-hidden="true"></div>
    `;
  }

  if (bottomSlot && !document.getElementById('scroll-mascot')) {
    bottomSlot.innerHTML = `
      <footer class="site-footer">
        <div class="container">
          <div class="footer-top">
            <div class="footer-brand">
              <a href="./" class="brand" aria-label="Home">
                <span class="brand-mark brand-mark-sm" aria-hidden="true">${BRAND_LOGO_SVG}</span>
                <span class="brand-name" data-brand-name>${BRAND_NAME.fa}</span>
              </a>
              <p data-i18n="footer.tagline"></p>
            </div>

            <nav class="footer-nav" aria-label="Footer navigation">
              <a href="./" data-i18n="nav.home">خانه</a>
              <a href="./shop.html" data-i18n="nav.shop">فروشگاه AI</a>
              <a href="./ai-advisor.html" data-i18n="nav.advisor">مشاور هوشمند شغل</a>
              <a href="./service.html?id=automation" data-i18n="nav.services">خدمات</a>
              <a href="./cases.html" data-i18n="nav.cases">نمونه‌کارها</a>
              <a href="./pricing.html" data-i18n="nav.pricing">تعرفه‌ها</a>
              <a href="./blog.html" data-i18n="nav.journal">مجله</a>
              <a href="./live-demo.html" data-i18n="nav.liveDemo">تست زنده هوش‌آوا</a>
              <a href="./contact.html" data-i18n="nav.contact">مشاوره</a>
              <a href="./classic.html" data-i18n="nav.classic">نمای کلاسیک</a>
              <a href="https://www.youtube.com/@mostafa.amirii" target="_blank" rel="noopener noreferrer me">YouTube</a>
              <a href="https://www.instagram.com/musioamiri" target="_blank" rel="noopener noreferrer me">Instagram</a>
              <a href="https://t.me/hoshyar_helpbot" target="_blank" rel="noopener noreferrer me">Telegram AI</a>
            </nav>
          </div>

          <div class="footer-bottom">
            <p class="footer-rights" data-i18n="footer.rights"></p>
            <div class="lang-switch lang-switch-sm" role="group" aria-label="Footer language switcher">
              <button type="button" class="lang-btn is-active" data-lang-option="fa" aria-pressed="true">FA</button>
              <button type="button" class="lang-btn" data-lang-option="en" aria-pressed="false">EN</button>
            </div>
          </div>
        </div>
      </footer>

      <aside class="scroll-mascot is-placard-open" id="scroll-mascot" aria-label="Interactive AI guide robot">
        <button type="button" class="mascot-avatar-btn" id="mascot-avatar-btn" aria-label="Toggle AI guide tip">
          <svg class="mascot-svg" viewBox="0 0 88 98" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <defs>
              <linearGradient id="botShell" x1="18" y1="16" x2="70" y2="86" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stop-color="#FFFFFF" />
                <stop offset="55%" stop-color="#E5F7F0" />
                <stop offset="100%" stop-color="#BDECD9" />
              </linearGradient>
              <linearGradient id="botVisor" x1="22" y1="30" x2="66" y2="54" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stop-color="#0E2A2B" />
                <stop offset="100%" stop-color="#194C4B" />
              </linearGradient>
              <linearGradient id="botMint" x1="34" y1="62" x2="54" y2="86" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stop-color="#38F2C8" />
                <stop offset="100%" stop-color="#1E6F6B" />
              </linearGradient>
            </defs>
            <line x1="44" y1="11" x2="44" y2="20" stroke="#1E6F6B" stroke-width="2.6" stroke-linecap="round" />
            <circle class="mascot-antenna-glow" cx="44" cy="8.5" r="5" fill="#38F2C8" />
            <circle cx="44" cy="8.5" r="2.2" fill="#FFFFFF" />
            <rect x="11" y="34" width="7" height="16" rx="3.5" fill="#A8E6CF" stroke="#1E6F6B" stroke-width="1.5" />
            <rect x="70" y="34" width="7" height="16" rx="3.5" fill="#A8E6CF" stroke="#1E6F6B" stroke-width="1.5" />
            <rect x="17" y="20" width="54" height="40" rx="20" fill="url(#botShell)" stroke="#1E6F6B" stroke-width="2" />
            <path d="M27 25.5C33 23 55 23 61 25.5" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round" opacity="0.9" />
            <rect x="24" y="29" width="40" height="23" rx="11.5" fill="url(#botVisor)" />
            <ellipse class="mascot-eye" cx="35.5" cy="39.5" rx="3.6" ry="4.4" fill="#38F2C8" />
            <ellipse class="mascot-eye" cx="52.5" cy="39.5" rx="3.6" ry="4.4" fill="#38F2C8" />
            <circle cx="34.5" cy="38" r="1.2" fill="#FFFFFF" />
            <circle cx="51.5" cy="38" r="1.2" fill="#FFFFFF" />
            <path d="M39.5 46.2C41.5 48.2 46.5 48.2 48.5 46.2" stroke="#5CE6FF" stroke-width="1.8" stroke-linecap="round" />
            <path d="M29 63C29 60.5 31 59 33.5 59H54.5C57 59 59 60.5 59 63L56 80C55.3 84 51.8 87 47.7 87H40.3C36.2 87 32.7 84 32 80L29 63Z" fill="url(#botShell)" stroke="#1E6F6B" stroke-width="2" />
            <circle cx="44" cy="72" r="6" fill="url(#botMint)" />
            <circle cx="44" cy="72" r="2.4" fill="#EFFFFA" />
            <path d="M22 65C18 68 18 74 22 76" stroke="#1E6F6B" stroke-width="3.2" stroke-linecap="round" />
            <path d="M66 65C71 61 73 57 74 54" stroke="#1E6F6B" stroke-width="3.2" stroke-linecap="round" />
            <ellipse cx="44" cy="93.5" rx="15" ry="2.8" fill="#1E6F6B" opacity="0.24" />
          </svg>
        </button>

        <div class="mascot-placard" id="mascot-placard" role="status" aria-live="polite">
          <div class="mascot-placard-head">
            <span class="mascot-placard-tag" id="mascot-placard-tag">هوش‌آوا</span>
            <div class="mascot-placard-actions">
              <button type="button" class="mascot-mini-btn" id="mascot-next-btn" aria-label="Next tip" title="پلاکارت بعدی">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <polyline points="23 4 23 10 17 10" />
                  <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
                </svg>
              </button>
              <button type="button" class="mascot-mini-btn" id="mascot-hide-btn" aria-label="Minimize guide robot" title="بستن">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
          </div>
          <p class="mascot-placard-text" id="mascot-placard-text"></p>
        </div>
      </aside>

      <div class="floating-dock-end">
        <a href="./contact.html" class="quick-chat-btn" id="quick-chat-btn">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
          </svg>
          <span data-i18n="quickContact.label">دستیار تلگرام</span>
        </a>

        <aside class="lofi-player" id="lofi-player" aria-label="Background music player">
          <button type="button" class="lofi-toggle-btn" id="lofi-toggle-btn" aria-pressed="false" aria-label="Play music">
            <svg class="icon-play" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <polygon points="7 4 20 12 7 20 7 4" />
            </svg>
            <svg class="icon-pause" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <rect x="6" y="4" width="4.5" height="16" rx="1" />
              <rect x="13.5" y="4" width="4.5" height="16" rx="1" />
            </svg>
          </button>

          <div class="lofi-info">
            <div class="lofi-top-line">
              <span class="lofi-title" id="lofi-title">موزیک سایت</span>
              <div class="lofi-eq" aria-hidden="true">
                <span></span><span></span><span></span><span></span><span></span>
              </div>
            </div>
            <span class="lofi-status" id="lofi-status">با اولین لمس پخش می‌شود</span>
          </div>

          <div class="lofi-volume-wrap">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
            </svg>
            <input type="range" id="lofi-volume" class="lofi-volume-slider" min="0" max="100" value="36" aria-label="Volume" />
          </div>
        </aside>
      </div>
    `;
  }
}

export function renderDrawerServices(lang, currentServiceId = '') {
  const container = document.getElementById('drawer-services-links');
  if (!container) return;
  const data = SERVICES_DETAIL[lang] || SERVICES_DETAIL.fa;
  container.innerHTML = SERVICE_ORDER.map((id) => {
    const svc = data.items[id];
    const isActive = currentServiceId === id;
    return `
      <a href="./service.html?id=${id}" class="drawer-service-link ${isActive ? 'is-active' : ''}">
        <span class="drawer-service-title">${svc.navLabel}</span>
        <span class="drawer-service-badge">${svc.badge}</span>
      </a>
    `;
  }).join('');
}
