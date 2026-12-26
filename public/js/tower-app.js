import { createHooshYar3DScene } from './tower-scene3d.js';

const WORKER_BASE_URL = 'https://hooshyar-telegram-bot.mostafahz1392.workers.dev';
const WORKER_API_URL = `${WORKER_BASE_URL}/api/consultation`;
const BG_MUSIC_SRC = './assets/lofi-background.mp3';
const PAUSE_KEY = 'b2b_landing_audio_user_paused';
const TIME_KEY = 'b2b_landing_audio_time';

const FLOOR_META = [
  { id: 'floor-0', code: '00', hud: 'FL 00 // HQ PENTHOUSE' },
  { id: 'floor-1', code: '-01', hud: 'FL -01 // AI AGENTS VAULT' },
  { id: 'floor-2', code: '-02', hud: 'FL -02 // ROBOTICS LINE' },
  { id: 'floor-3', code: '-03', hud: 'FL -03 // HOOSHAVA LAB' },
  { id: 'floor-4', code: '-04', hud: 'FL -04 // AI CINEMA STUDIO' },
  { id: 'floor-5', code: '-05', hud: 'FL -05 // QUANTUM CORE' },
];

const COPY = {
  fa: {
    brand: 'هوش‌یار سازمانی',
    chapters: {
      hq: 'دفتر فرماندهی',
      factory: 'کارخانه ربات‌ها',
      core: 'هسته کوانتومی',
      blog: 'مقاله‌ها',
    },
    sound: {
      off: 'موزیک: خاموش',
      on: 'موزیک: روشن',
    },
    cta: {
      book: 'مشاوره رایگان',
    },
    hero: {
      kicker: 'FLOOR 00 // EXECUTIVE COMMAND HQ',
      title: 'فرماندهی آینده؛ جایی که کارخانه هوش مصنوعی کسب‌وکارت را هدایت می‌کنیم',
      lead: 'از دفتر مرکزی با آسانسور شیشه‌ای به طبقات پایین برو و ببین چطور ایجنت‌ها، ربات‌های هوشمند و پنل تلگرام (شروع از ۱۸ میلیون تومان) کسب‌وکارت را ۲۴ ساعته خودکار می‌کنند.',
      exploreBtn: 'شروع فرود به طبقات کارخانه ↓',
      voiceBtn: '🎙️ گفت‌وگوی زنده با هوش‌آوا',
      scrollHint: 'SCROLL TO DESCEND // برای رفتن به طبقات رباتیک اسکرول کنید',
    },
    portal: {
      title: 'آماده‌ای خط تولید هوشمند کسب‌وکارت را روشن کنیم؟',
      desc: 'ساخت اتوماسیون و پنل مدیریتی تلگرام از ۱۸ میلیون تومان شروع می‌شه. فرم مشاوره رایگان را پر کن یا مستقیم با ربات هوشمند تلگرام گفت‌وگو کن.',
      m1Val: '۱۸ میلیون',
      m1Lbl: 'شروع اتوماسیون و پنل تلگرام',
      m2Val: 'تا ۶۰٪',
      m2Lbl: 'صرفه‌جویی در وقت و هزینه',
      m3Val: '۲۴/۷',
      m3Lbl: 'عملکرد بی‌وقفه ایجنت‌های AI',
      formCta: 'پر کردن فرم مشاوره رایگان',
      tgCta: 'ربات تلگرام @hoshyar_helpbot ↗',
      blogCta: 'مجله و مقاله‌های روزانه ↗',
      pricingCta: 'تعرفه‌ها و پکیج‌ها ↗',
      casesCta: 'نمونه‌کار و ماشین‌حساب ↗',
      classicCta: 'نسخه کلاسیک سایت ↗',
    },
    cardActions: {
      inspect: 'مشاهده جزئیات',
      consult: 'مشاوره این طبقه',
      voiceDemo: 'تست زنده هوش‌آوا ↗',
      fullPage: 'صفحه تخصصی ↗',
    },
    drawer: {
      cta: 'درخواست مشاوره این طبقه',
      pageCta: 'مشاهده صفحه تخصصی این خدمت ↗',
    },
    modal: {
      title: 'رزرو گپ رایگان ۳۰ دقیقه‌ای',
      sub: 'پیام شما مستقیم به پنل مدیریت تلگرام مصطفی امیری می‌رسد و زیر ۲۴ ساعت کاری تماس می‌گیریم.',
      name: 'نام شما',
      company: 'نام کسب‌وکار یا کارخانه',
      size: 'اندازه تیم',
      contact: 'شماره تماس یا ایمیل',
      challenge: 'کدام بخش یا چالش برایتان مهم‌تر است؟',
      submit: 'ارسال درخواست مشاوره رایگان',
      sending: 'در حال ارسال مستقیم به پنل تلگرام...',
      ok: 'درخواست شما با کد {ref} مستقیم در پنل مدیریت ثبت شد! به‌زودی تماس می‌گیریم.',
      errRequired: 'لطفاً نام، نام کسب‌وکار، شماره تماس معتبر و توضیح کوتاه (حداقل ۱۰ حرف) را کامل کنید.',
      errNet: 'خطا در اتصال؛ لطفاً مستقیم به ربات @hoshyar_helpbot پیام دهید.',
    },
    stations: {
      1: {
        floor: 'FL -01',
        code: 'FLOOR -01 // AI AGENTS & TELEGRAM CRM',
        title: 'طبقه ۱-: اتوماسیون و پنل مدیریتی تلگرام',
        price: 'شروع از ۱۸ میلیون تومان',
        desc: 'ایجنت‌های هوشمند این طبقه ۲۴ ساعته به پیام‌های مشتریان با صدای طبیعی فارسی و متن جواب می‌دهند و اطلاعات را مستقیم به پنل مدیریت می‌رسانند.',
        points: [
          'پاسخ‌گویی ترکیبی صوتی (فارسی طبیعی) و متنی بدون وقفه',
          'ذخیره خودکار سرنخ‌ها و گزارش لحظه‌ای برای مدیر',
          'امکان اتصال مینی‌اپلیکیشن اختصاصی داخل تلگرام',
        ],
        prefill: 'درخواست اطلاعات بیشتر درباره ساخت اتوماسیون و پنل مدیریتی تلگرام (شروع از ۱۸ میلیون تومان).',
        pageUrl: './service.html?id=ai-management',
      },
      2: {
        floor: 'FL -02',
        code: 'FLOOR -02 // AUTONOMOUS ROBOTICS LINE',
        title: 'طبقه ۲-: خط خودکارسازی و کاهش هزینه‌ها',
        price: 'تا ۶۰٪ صرفه‌جویی وقت و هزینه',
        desc: 'خط تولید هوشمند که کارهای تکراری فروش، پیگیری سفارش، گزارش‌های مالی و اتصال ابزارها را بدون خطای انسانی اجرا می‌کند.',
        points: [
          'ممیزی فرآیندهای هزینه‌بر و طراحی اتوماسیون اختصاصی',
          'گزارش‌دهی هوشمند مدیریتی بدون اکسل‌کاری دستی',
          'استقرار سریع و آموزش کامل برای پرسنل شما',
        ],
        prefill: 'درخواست ممیزی و خودکارسازی فرآیندهای کسب‌وکار برای کاهش هزینه‌ها.',
        pageUrl: './service.html?id=automation',
      },
      3: {
        floor: 'FL -03',
        code: 'FLOOR -03 // HOOSHAVA HOLOGRAPHIC VOICE LAB',
        title: 'طبقه ۳-: آزمایشگاه ربات صوتی سه‌بعدی (هوش‌آوا)',
        price: 'دستیار صوتی زنده برای وب‌سایت و VIP',
        desc: 'هولوگرام صوتی تعاملی که زنده روی سایت با مشتری فارسی و انگلیسی صحبت می‌کند، سؤالش را جواب می‌دهد و او را به تلگرام هدایت می‌کند.',
        points: [
          'مکالمه صوتی بلادرنگ (فارسی و انگلیسی) داخل مرورگر',
          'دعوت هوشمند مخاطب به ربات تلگرام و ثبت سرنخ',
          'شخصی‌سازی کامل با هویت بصری و دانش کسب‌وکار شما',
        ],
        prefill: 'علاقه‌مند به پیاده‌سازی ربات صوتی سه‌بعدی (مشابه هوش‌آوا) برای وب‌سایت کسب‌وکارم هستم.',
        hasVoiceDemo: true,
        pageUrl: './live-demo.html',
      },
      4: {
        floor: 'FL -04',
        code: 'FLOOR -04 // AI CINEMA STUDIO & ACADEMY',
        title: 'طبقه ۴-: استودیو محتوا، تصویربرداری و آکادمی AI',
        price: 'تولید محتوای آینده‌نگر + آموزش تیم',
        desc: 'ساخت ویدیوهای صنعتی، تیزرهای هوشمند AI و برگزاری کارگاه‌های عملی تا تیم فروش و بازاریابی شما هم‌تراز فناوری روز کار کند.',
        points: [
          'تصویربرداری، تدوین و تولید محتوای AI برای یوتیوب و اینستاگرام',
          'ساخت تیزر معرفی محصول با جلوه‌های سینمایی و هزینه بهینه',
          'آموزش کاربردی و پروژه‌محور هوش مصنوعی برای مدیران و پرسنل',
        ],
        prefill: 'درخواست مشاوره برای استودیو تولید محتوا، تصویربرداری یا آموزش هوش مصنوعی تیم.',
        pageUrl: './service.html?id=content-studio',
      },
    },
  },
  en: {
    brand: 'HooshYar AI',
    chapters: {
      hq: 'Command HQ',
      factory: 'Robot Floors',
      core: 'Quantum Core',
      blog: 'Articles',
    },
    sound: {
      off: 'Music: Off',
      on: 'Music: On',
    },
    cta: {
      book: 'Free Consult',
    },
    hero: {
      kicker: 'FLOOR 00 // EXECUTIVE COMMAND HQ',
      title: 'Command the Future — Directing Your Autonomous AI Factory',
      lead: 'Take the glass elevator down from our penthouse HQ to witness live AI agents, robotic workflows, and custom Telegram panels (from 18M Toman) automating your business 24/7.',
      exploreBtn: 'Descend Into Factory Floors ↓',
      voiceBtn: '🎙️ Live Talk with HooshAva',
      scrollHint: 'SCROLL TO DESCEND THROUGH ROBOTIC FLOORS',
    },
    portal: {
      title: 'Ready to Ignite Your Autonomous AI Production Line?',
      desc: 'Telegram automation & management panels start at 18M Toman. Book a free strategy session or talk directly with our live AI Telegram bot.',
      m1Val: '18M',
      m1Lbl: 'Telegram Panel Starting Tier',
      m2Val: 'Up to 60%',
      m2Lbl: 'Operational Cost & Time Saved',
      m3Val: '24/7',
      m3Lbl: 'Non-Stop Autonomous AI Agents',
      formCta: 'Book Free Consultation',
      tgCta: 'Telegram Bot @hoshyar_helpbot ↗',
      blogCta: 'Daily AI Articles ↗',
      pricingCta: 'Pricing & Packages ↗',
      casesCta: 'Cases & ROI Calculator ↗',
      classicCta: 'Classic Website ↗',
    },
    cardActions: {
      inspect: 'Inspect Specs',
      consult: 'Book This Floor',
      voiceDemo: 'Launch HooshAva ↗',
      fullPage: 'Full Page ↗',
    },
    drawer: {
      cta: 'Request Consultation for This Floor',
      pageCta: 'Open Full Service Page ↗',
    },
    modal: {
      title: 'Book a Free 30-Min Strategy Call',
      sub: 'Your request syncs directly to Mostafa Amiri’s Telegram CRM panel — we reply within 24 business hours.',
      name: 'Your Name',
      company: 'Business or Factory Name',
      size: 'Team Size',
      contact: 'Phone or Email',
      challenge: 'Which floor or challenge matters most?',
      submit: 'Send Free Consultation Request',
      sending: 'Syncing directly to Telegram CRM...',
      ok: 'Request logged with code {ref}! We will reach out shortly.',
      errRequired: 'Please complete your name, business, valid phone/email, and a short note (10+ chars).',
      errNet: 'Connection error; please message @hoshyar_helpbot on Telegram directly.',
    },
    stations: {
      1: {
        floor: 'FL -01',
        code: 'FLOOR -01 // AI AGENTS & TELEGRAM CRM',
        title: 'Floor -01: Telegram Automation & Admin Panel',
        price: 'Starting from 18M Toman',
        desc: 'Autonomous AI agents reply 24/7 in natural Persian/English voice & text, logging every lead directly to your private Telegram management hub.',
        points: [
          'Hybrid natural voice & text customer support 24/7',
          'Automatic lead capture with instant owner notifications',
          'Optional custom Telegram Mini App storefront',
        ],
        prefill: 'Interested in Telegram Automation & Management Panel (starting from 18M Toman).',
        pageUrl: './service.html?id=ai-management',
      },
      2: {
        floor: 'FL -02',
        code: 'FLOOR -02 // AUTONOMOUS ROBOTICS LINE',
        title: 'Floor -02: Workflow Automation & Cost Reduction',
        price: 'Up to 60% Time & Cost Savings',
        desc: 'High-precision automated workflows handling sales follow-ups, daily reports, and cross-tool syncing with zero repetitive busywork.',
        points: [
          'Deep workflow audit & high-ROI automation architecture',
          'Live executive reporting without manual spreadsheets',
          'Rapid deployment with hands-on staff onboarding',
        ],
        prefill: 'Interested in business process automation to cut costs and save team hours.',
        pageUrl: './service.html?id=automation',
      },
      3: {
        floor: 'FL -03',
        code: 'FLOOR -03 // HOOSHAVA HOLOGRAPHIC VOICE LAB',
        title: 'Floor -03: HooshAva 3D Holographic Voice Lab',
        price: 'Live Interactive Web & VIP Concierge',
        desc: 'Interactive 3D talking holographic assistant that speaks live with website visitors in Persian & English and guides leads to Telegram.',
        points: [
          'Real-time Persian & English voice conversation in-browser',
          'Seamless routing into your Telegram bot or CRM',
          'Tailored to your brand tone, voice, and catalog',
        ],
        prefill: 'Interested in a custom 3D talking voice AI assistant like HooshAva for our website.',
        hasVoiceDemo: true,
        pageUrl: './live-demo.html',
      },
      4: {
        floor: 'FL -04',
        code: 'FLOOR -04 // AI CINEMA STUDIO & ACADEMY',
        title: 'Floor -04: AI Content Studio & Corporate Academy',
        price: 'Futuristic Production + Team Training',
        desc: 'Cinematic industrial video production, AI-enhanced creative pipelines, and practical workshops upgrading your marketing & sales teams.',
        points: [
          'End-to-end filming, editing & AI visuals for YouTube/Instagram',
          'High-impact product teasers with optimized budgets',
          'Project-based corporate AI workshops for teams',
        ],
        prefill: 'Interested in Content Studio, videography, or corporate AI team training.',
        pageUrl: './service.html?id=content-studio',
      },
    },
  },
};

// Lightweight Privacy-Friendly Visit Tracking to Live Worker (/stats in Telegram)
(function trackVisit() {
  const host = window.location.hostname || '';
  if (host === 'localhost' || host === '127.0.0.1' || host === '') return;
  fetch(`${WORKER_BASE_URL}/api/track`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ page: 'home' }),
    keepalive: true,
  }).catch(() => {});
})();

let currentLang = 'fa';
let soundOn = false;
let activeDrawerFloor = -1;

const canvas = document.getElementById('webgl-canvas');
const hudFloor = document.getElementById('hud-floor');
const hudElevMeters = document.getElementById('hud-elev-meters');
const railBeam = document.getElementById('rail-beam');
const railButtonsWrap = document.getElementById('rail-buttons');
const scrollHint = document.getElementById('scroll-hint');
const chapterBtns = Array.from(document.querySelectorAll('button.hud-chapter-btn[data-floor-jump]'));

const soundToggle = document.getElementById('sound-toggle');
const soundLabel = document.getElementById('sound-label');
const langToggle = document.getElementById('lang-toggle');
const heroExploreBtn = document.getElementById('hero-explore-btn');

const drawer = document.getElementById('service-drawer');
const drawerCode = document.getElementById('drawer-code');
const drawerTitle = document.getElementById('drawer-title');
const drawerPrice = document.getElementById('drawer-price');
const drawerDesc = document.getElementById('drawer-desc');
const drawerPoints = document.getElementById('drawer-points');
const drawerClose = document.getElementById('drawer-close');
const drawerBookBtn = document.getElementById('drawer-book-btn');
const drawerPageLink = document.getElementById('drawer-page-link');

const consultModal = document.getElementById('consult-modal');
const openConsultBtn = document.getElementById('open-consult-btn');
const portalConsultBtn = document.getElementById('portal-consult-btn');
const modalClose = document.getElementById('modal-close');
const consultForm = document.getElementById('v2-consult-form');
const fName = document.getElementById('f-name');
const fCompany = document.getElementById('f-company');
const fSize = document.getElementById('f-size');
const fContact = document.getElementById('f-contact');
const fChallenge = document.getElementById('f-challenge');
const fSubmit = document.getElementById('f-submit');
const fStatus = document.getElementById('f-status');

function getNestedValue(obj, path) {
  return path.split('.').reduce((acc, key) => (acc && acc[key] !== undefined ? acc[key] : null), obj);
}

function jumpToFloor(floorIdx) {
  const meta = FLOOR_META[floorIdx];
  if (!meta) return;
  const el = document.getElementById(meta.id);
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

// Build Vertical Spatial Elevator Rail Buttons
const railButtons = [];
FLOOR_META.forEach((fl, idx) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `rail-btn${idx === 0 ? ' is-active' : ''}`;
  btn.textContent = fl.code;
  btn.title = fl.hud;
  btn.addEventListener('click', () => jumpToFloor(idx));
  railButtonsWrap.appendChild(btn);
  railButtons.push(btn);
});

// Initialize Futuristic 6-Floor 3D WebGL Engine
const sceneApi = createHooshYar3DScene(canvas, {
  onSelectFloor(floorIdx) {
    if (floorIdx >= 1 && floorIdx <= 4) {
      openFloorDrawer(floorIdx);
    }
  },
  onTelemetry({ scroll, floorIndex }) {
    const meta = FLOOR_META[floorIndex] || FLOOR_META[0];
    if (hudFloor) hudFloor.textContent = meta.hud;
    if (hudElevMeters) {
      const meters = (scroll * 50.0).toFixed(1).padStart(4, '0');
      hudElevMeters.textContent = scroll > 0.01 ? `-${meters}M` : '00.0M';
    }
    if (railBeam) {
      railBeam.style.height = `${Math.max(12, Math.round(scroll * 100))}%`;
    }
    if (scrollHint) {
      scrollHint.classList.toggle('is-hidden', scroll > 0.05);
    }

    railButtons.forEach((b, i) => b.classList.toggle('is-active', i === floorIndex));

    const chapterIdx = floorIndex === 0 ? 0 : floorIndex === 5 ? 2 : 1;
    chapterBtns.forEach((btn, i) => btn.classList.toggle('is-active', i === chapterIdx));
  },
});

function syncScrollToScene() {
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const progress = Math.max(0, Math.min(1, window.scrollY / maxScroll));
  sceneApi.setScrollProgress(progress);
}

window.addEventListener('scroll', syncScrollToScene, { passive: true });
window.addEventListener('resize', syncScrollToScene);
syncScrollToScene();

chapterBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const targetFloor = parseInt(btn.dataset.floorJump || '0', 10);
    jumpToFloor(targetFloor);
  });
});

if (heroExploreBtn) {
  heroExploreBtn.addEventListener('click', () => jumpToFloor(1));
}

// =========================================================
// Background Music Player (User's Uploaded lofi-background.mp3 + Auto-Unlock)
// =========================================================
const bgMusic = new Audio(BG_MUSIC_SRC);
bgMusic.loop = true;
bgMusic.preload = 'auto';
bgMusic.volume = 0.28;
let musicFailed = false;
let userPausedMusic = false;

try {
  userPausedMusic = window.sessionStorage.getItem(PAUSE_KEY) === '1';
  const savedTime = Number(window.sessionStorage.getItem(TIME_KEY));
  if (Number.isFinite(savedTime) && savedTime > 0) {
    bgMusic.addEventListener(
      'loadedmetadata',
      () => {
        if (bgMusic.duration && savedTime < bgMusic.duration - 1) {
          try {
            bgMusic.currentTime = savedTime;
          } catch {}
        }
      },
      { once: true }
    );
  }
} catch {}

bgMusic.addEventListener('error', () => {
  musicFailed = true;
});

let lastMusicSec = -1;
bgMusic.addEventListener('timeupdate', () => {
  if (!soundOn || musicFailed) return;
  const sec = Math.floor(bgMusic.currentTime);
  if (sec !== lastMusicSec) {
    lastMusicSec = sec;
    try {
      window.sessionStorage.setItem(TIME_KEY, bgMusic.currentTime.toFixed(1));
    } catch {}
  }
});

function updateSoundUI() {
  soundToggle.setAttribute('aria-pressed', String(soundOn));
  soundLabel.textContent = soundOn ? COPY[currentLang].sound.on : COPY[currentLang].sound.off;
}

function removeAudioUnlock() {
  window.removeEventListener('pointerdown', handleAudioUnlock, true);
  window.removeEventListener('touchstart', handleAudioUnlock, true);
  window.removeEventListener('wheel', handleAudioUnlock, true);
  window.removeEventListener('keydown', handleAudioUnlock, true);
}

function startAudioSync() {
  if (soundOn) return;
  if (!musicFailed) {
    const p = bgMusic.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        soundOn = true;
        removeAudioUnlock();
        updateSoundUI();
      }).catch(() => {});
      return;
    }
  }
  soundOn = true;
  sceneApi.setSoundEnabled(true);
  removeAudioUnlock();
  updateSoundUI();
}

function stopAudio() {
  bgMusic.pause();
  sceneApi.setSoundEnabled(false);
  soundOn = false;
  updateSoundUI();
}

function handleAudioUnlock(e) {
  if (userPausedMusic || soundOn) {
    removeAudioUnlock();
    return;
  }
  if (soundToggle && e?.target instanceof Node && soundToggle.contains(e.target)) return;
  startAudioSync();
}

if (!userPausedMusic) {
  window.addEventListener('pointerdown', handleAudioUnlock, { capture: true, passive: true });
  window.addEventListener('touchstart', handleAudioUnlock, { capture: true, passive: true });
  window.addEventListener('wheel', handleAudioUnlock, { capture: true, passive: true });
  window.addEventListener('keydown', handleAudioUnlock, { capture: true });
}

soundToggle.addEventListener('click', () => {
  if (soundOn) {
    userPausedMusic = true;
    try {
      window.sessionStorage.setItem(PAUSE_KEY, '1');
    } catch {}
    removeAudioUnlock();
    stopAudio();
  } else {
    userPausedMusic = false;
    try {
      window.sessionStorage.removeItem(PAUSE_KEY);
    } catch {}
    removeAudioUnlock();
    startAudioSync();
  }
});

// =========================================================
// Render Spatial Floor Cards inside Floors -01..-04
// =========================================================
function renderStationCards() {
  const dict = COPY[currentLang];
  document.querySelectorAll('[data-station-card]').forEach((card) => {
    const idx = parseInt(card.getAttribute('data-station-card'), 10);
    const st = dict.stations[idx];
    if (!st) return;

    card.innerHTML = '';

    const head = document.createElement('div');
    head.className = 'floor-card-head';

    const eyebrow = document.createElement('div');
    eyebrow.className = 'dock-eyebrow';
    eyebrow.style.marginBottom = '0';
    eyebrow.innerHTML = `<span class="live-dot"></span><span class="hud-mono">${st.code}</span>`;

    const pill = document.createElement('span');
    pill.className = 'floor-pill-badge';
    pill.textContent = st.floor;

    head.append(eyebrow, pill);

    const h2 = document.createElement('h2');
    h2.textContent = st.title;

    const price = document.createElement('p');
    price.className = 'floor-price-chip';
    price.textContent = st.price;

    const desc = document.createElement('p');
    desc.className = 'floor-desc';
    desc.textContent = st.desc;

    const ul = document.createElement('ul');
    ul.className = 'floor-specs';
    st.points.forEach((pt) => {
      const li = document.createElement('li');
      li.textContent = pt;
      ul.appendChild(li);
    });

    const actions = document.createElement('div');
    actions.className = 'floor-card-actions';

    const bookBtn = document.createElement('button');
    bookBtn.type = 'button';
    bookBtn.className = 'btn-neon';
    bookBtn.textContent = dict.cardActions.consult;
    bookBtn.addEventListener('click', () => openConsultModal(st.prefill));

    const inspectBtn = document.createElement('button');
    inspectBtn.type = 'button';
    inspectBtn.className = 'btn-spatial';
    inspectBtn.textContent = dict.cardActions.inspect;
    inspectBtn.addEventListener('click', () => openFloorDrawer(idx));

    actions.append(bookBtn, inspectBtn);

    if (st.hasVoiceDemo) {
      const voiceLink = document.createElement('a');
      voiceLink.href = './live-demo.html';
      voiceLink.className = 'btn-spatial';
      voiceLink.textContent = dict.cardActions.voiceDemo;
      actions.appendChild(voiceLink);
    } else if (st.pageUrl) {
      const pageLink = document.createElement('a');
      pageLink.href = st.pageUrl;
      pageLink.className = 'btn-spatial';
      pageLink.textContent = dict.cardActions.fullPage;
      actions.appendChild(pageLink);
    }

    card.append(head, h2, price, desc, ul, actions);
  });
}

function openFloorDrawer(idx) {
  const st = COPY[currentLang].stations[idx];
  if (!st) return;

  activeDrawerFloor = idx;
  sceneApi.focusFloor(idx);
  drawerCode.textContent = st.code;
  drawerTitle.textContent = st.title;
  drawerPrice.textContent = st.price;
  drawerDesc.textContent = st.desc;

  if (drawerPageLink && st.pageUrl) {
    drawerPageLink.href = st.pageUrl;
  }

  drawerPoints.innerHTML = '';
  st.points.forEach((pt) => {
    const li = document.createElement('li');
    li.textContent = pt;
    drawerPoints.appendChild(li);
  });

  drawer.hidden = false;
}

function closeFloorDrawer() {
  drawer.hidden = true;
  activeDrawerFloor = -1;
  sceneApi.focusFloor(-1);
}

drawerClose.addEventListener('click', closeFloorDrawer);

drawerBookBtn.addEventListener('click', () => {
  const st = COPY[currentLang].stations[activeDrawerFloor];
  openConsultModal(st ? st.prefill : '');
});

// Bilingual FA/EN Toggle
function applyLanguage(lang) {
  currentLang = lang;
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'fa' ? 'rtl' : 'ltr';
  langToggle.textContent = lang === 'fa' ? 'EN' : 'FA';

  const dict = COPY[lang];
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    const val = getNestedValue(dict, key);
    if (typeof val === 'string') {
      el.textContent = val;
    }
  });

  updateSoundUI();
  renderStationCards();

  if (activeDrawerFloor >= 1 && !drawer.hidden) {
    openFloorDrawer(activeDrawerFloor);
  }
}

langToggle.addEventListener('click', () => {
  applyLanguage(currentLang === 'fa' ? 'en' : 'fa');
});

// Consultation Modal
function openConsultModal(prefillText = '') {
  if (prefillText && fChallenge) {
    fChallenge.value = prefillText;
  }
  fStatus.hidden = true;
  consultModal.hidden = false;
  setTimeout(() => fName && fName.focus(), 40);
}

function closeConsultModal() {
  consultModal.hidden = true;
}

openConsultBtn.addEventListener('click', () => openConsultModal(''));
portalConsultBtn.addEventListener('click', () => openConsultModal(''));
modalClose.addEventListener('click', closeConsultModal);
consultModal.addEventListener('click', (e) => {
  if (e.target === consultModal) closeConsultModal();
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (!consultModal.hidden) closeConsultModal();
    else if (!drawer.hidden) closeFloorDrawer();
  }
});

// Form Submission matching exact Cloudflare Worker Mini-CRM schema
consultForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const dict = COPY[currentLang].modal;

  const payload = {
    managerName: fName.value.trim(),
    companyName: fCompany.value.trim(),
    teamSize: fSize.value,
    contact: fContact.value.trim(),
    challenge: fChallenge.value.trim(),
    lang: currentLang,
  };

  if (
    payload.managerName.length < 2 ||
    payload.companyName.length < 2 ||
    payload.contact.length < 6 ||
    payload.challenge.length < 10
  ) {
    fStatus.className = 'f-status is-err';
    fStatus.textContent = dict.errRequired;
    fStatus.hidden = false;
    return;
  }

  fSubmit.disabled = true;
  fStatus.className = 'f-status is-ok';
  fStatus.textContent = dict.sending;
  fStatus.hidden = false;

  try {
    const res = await fetch(WORKER_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const body = await res.json().catch(() => ({}));
    if (!res.ok || body.ok === false) throw new Error(`HTTP ${res.status}`);

    fStatus.className = 'f-status is-ok';
    fStatus.textContent = dict.ok.replace('{ref}', body.referenceId || 'OK');
    consultForm.reset();
  } catch (err) {
    console.error('Consultation submit failed:', err);
    fStatus.className = 'f-status is-err';
    fStatus.textContent = dict.errNet;
  } finally {
    fSubmit.disabled = false;
  }
});

applyLanguage('fa');
