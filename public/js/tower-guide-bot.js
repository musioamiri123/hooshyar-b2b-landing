/**
 * HooshYar AI — Draggable Futuristic Concierge Robot ("HooshAva Guide")
 * - Silky 60fps spring-damped physics for free dragging anywhere on desktop & mobile.
 * - Dynamic velocity tilt, hovering float motion, and automatic placard edge-flipping.
 * - Floor-aware creative short slogans (4-7 words) with rhythmic peek-and-rest cadence
 *   so it guides visitors cleanly without obstructing content.
 */

const POS_STORAGE_KEY = 'hooshyar_tower_bot_pos_v2';
const DRAG_THRESHOLD_PX = 6;

export const BOT_DECKS = {
  fa: {
    botName: 'هوش‌آوا',
    dragCue: 'کجا بریم؟ هرجا بذاری می‌مونم!',
    floors: {
      0: [
        { tag: 'خوش اومدی!', text: 'بیا پایین‌تر، ببین چه کارهایی برات انجام می‌دیم ↓', action: { type: 'floor', floor: 1 } },
        { tag: 'فروشگاه AI', text: 'کارمند هوشمندتو انتخاب کن! ۳۷+ اکانت آماده اینجاست', action: { type: 'link', href: './shop.html' } },
        { tag: 'مشاور شغل', text: 'شغلتو بگو، هوش مصنوعی ابزارشو بهت می‌گه!', action: { type: 'link', href: './ai-advisor.html' } },
      ],
      1: [
        { tag: 'ربات تلگرام', text: 'پاسخ‌گوی ۲۴ ساعته تلگرام، شروع از ۱۸ میلیون', action: { type: 'detail', floor: 1 } },
        { tag: 'بزن روش', text: 'روی کارت بزن تا ببینی دقیقاً چطور کار می‌کنه', action: { type: 'detail', floor: 1 } },
      ],
      2: [
        { tag: 'اتوماسیون', text: 'از اکسل‌کاری و کارهای تکراری راحت شو', action: { type: 'detail', floor: 2 } },
        { tag: 'گزارش خودکار', text: 'گزارش‌ها خودشون میان رو گوشی مدیر', action: { type: 'detail', floor: 2 } },
      ],
      3: [
        { tag: 'هوش‌آوا', text: 'اینجا منم! بیا زنده باهام حرف بزن', action: { type: 'link', href: './live-demo.html' } },
        { tag: 'تست رایگان', text: 'بدون نصب، مستقیم تو مرورگر تستش کن', action: { type: 'link', href: './live-demo.html' } },
      ],
      4: [
        { tag: 'ویدیو و آموزش', text: 'هم تیزر خفن می‌سازیم هم تیمتو آموزش می‌دیم', action: { type: 'detail', floor: 4 } },
        { tag: 'جزئیات', text: 'روی کارت بزن تا جزئیاتش رو ببینی', action: { type: 'detail', floor: 4 } },
      ],
      5: [
        { tag: 'شروع کن', text: 'یه گپ رایگان ۳۰ دقیقه‌ای بزنیم!', action: { type: 'consult' } },
        { tag: 'تلگرام', text: 'یا همین الان تو تلگرام باهام چت کن', action: { type: 'link', href: 'https://t.me/hoshyar_helpbot', external: true } },
      ],
    },
  },
  en: {
    botName: 'HooshAva',
    dragCue: 'Where to next? Drop me anywhere!',
    floors: {
      0: [
        { tag: 'AI Store', text: 'Choose your AI employee — 37+ tools ready', action: { type: 'link', href: './shop.html' } },
        { tag: 'Tower Guide', text: 'Scroll down into our AI factory ↓', action: { type: 'floor', floor: 1 } },
        { tag: 'Interactive', text: 'Grab and drag me anywhere!', action: null },
      ],
      1: [
        { tag: 'Floor 01', text: '24/7 Telegram AI & order hub', action: { type: 'detail', floor: 1 } },
        { tag: 'Live Proof', text: 'Tap the cover to preview live', action: { type: 'detail', floor: 1 } },
      ],
      2: [
        { tag: 'Floor 02', text: 'Zero copy-paste. Clean daily flow.', action: { type: 'detail', floor: 2 } },
        { tag: 'Automation', text: 'Automated summaries for leadership', action: { type: 'detail', floor: 2 } },
      ],
      3: [
        { tag: 'Floor 03', text: 'That is me! Talk to me live.', action: { type: 'link', href: './live-demo.html' } },
        { tag: 'Voice AI', text: 'Free browser voice demo right here', action: { type: 'link', href: './live-demo.html' } },
      ],
      4: [
        { tag: 'Floor 04', text: 'Brand videos & hands-on workshops', action: { type: 'detail', floor: 4 } },
        { tag: 'AI Studio', text: 'Tap the cover for scope & samples', action: { type: 'detail', floor: 4 } },
      ],
      5: [
        { tag: 'Floor 05', text: 'Book your free strategy call here!', action: { type: 'consult' } },
        { tag: 'Direct Chat', text: 'Or message @hoshyar_helpbot live', action: { type: 'link', href: 'https://t.me/hoshyar_helpbot', external: true } },
      ],
    },
  },
};

export function createTowerGuideBot(callbacks = {}) {
  const { onJumpFloor = () => {}, onOpenDetail = () => {}, onOpenConsult = () => {} } = callbacks;

  const root = document.getElementById('guide-bot');
  const avatarBtn = document.getElementById('guide-bot-handle');
  const placardBtn = document.getElementById('guide-bot-placard');
  const tagEl = document.getElementById('guide-bot-tag');
  const textEl = document.getElementById('guide-bot-text');
  const closeBtn = document.getElementById('guide-bot-close');

  if (!root || !avatarBtn || !placardBtn || !tagEl || !textEl) {
    return {
      setFloor() {},
      setLanguage() {},
      setModalOpen() {},
    };
  }

  let lang = document.documentElement.lang === 'en' ? 'en' : 'fa';
  let floor = 0;
  let tipIndex = 0;
  let modalOpen = false;
  let userDismissedPlacard = false;
  let isPlacardVisible = true;
  let isHovered = false;
  let phaseTimer = null;
  let dragCueTimer = null;

  // Physics & Free-Drag State
  let hasCustomPosition = false;
  let isDragging = false;
  let isGliding = false;
  let suppressNextClick = false;
  let pointerId = null;
  let startClientX = 0;
  let startClientY = 0;
  let originX = 0;
  let originY = 0;
  let lastClientX = 0;
  let lastClientY = 0;
  let lastPointerTs = 0;
  let velX = 0;
  let velY = 0;
  let currentTilt = 0;
  let lastFrameTs = 0;
  let hoverPhase = 0;

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const isDesktop = () => window.innerWidth > 900;
  const isRtl = () => document.documentElement.dir !== 'ltr';

  const getShowDurationMs = () => (isDesktop() ? 6400 : 5600);
  const getRestDurationMs = () => (isDesktop() ? 1600 : 2200);

  let currentX = 24;
  let currentY = 140;
  let targetX = currentX;
  let targetY = currentY;
  let rafId = null;

  function getMetrics() {
    const rect = avatarBtn.getBoundingClientRect();
    return {
      w: rect.width || (isDesktop() ? 66 : 56),
      h: rect.height || (isDesktop() ? 76 : 64),
    };
  }

  function getBounds() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const { w, h } = getMetrics();
    const padX = isDesktop() ? 18 : 10;
    const padTop = isDesktop() ? 84 : 70;
    const padBottom = isDesktop() ? 24 : 18;
    return {
      minX: padX,
      maxX: Math.max(padX, vw - w - padX),
      minY: padTop,
      maxY: Math.max(padTop, vh - h - padBottom),
      w,
      h,
      vw,
      vh,
    };
  }

  function getDefaultRestingPos() {
    const b = getBounds();
    if (isDesktop()) {
      // Park cleanly in the lower outer corner opposite the elevator rail
      // so the NEXORA split display, lavender hero stage, and cover grid remain unobstructed.
      const x = isRtl() ? b.maxX - 8 : b.minX + 8;
      const y = b.maxY - 6;
      return clampPosition(x, y);
    }
    // On mobile, dock neatly in the bottom outer corner so hero typography and 3D centerpiece stay 100% clear.
    const x = isRtl() ? b.minX + 4 : b.maxX - 4;
    const y = b.maxY - 4;
    return clampPosition(x, y);
  }

  function clampPosition(x, y) {
    const b = getBounds();
    return {
      x: Math.min(Math.max(x, b.minX), b.maxX),
      y: Math.min(Math.max(y, b.minY), b.maxY),
    };
  }

  function updateOrientation() {
    const b = getBounds();
    const centerX = currentX + b.w / 2;
    const centerY = currentY + b.h / 2;
    root.dataset.placardSide = centerX > b.vw / 2 ? 'left' : 'right';
    root.dataset.placardValign = centerY < 145 ? 'top' : centerY > b.vh - 145 ? 'bottom' : 'middle';
  }

  function renderTransform() {
    const floatY = isDragging || reducedMotionQuery.matches ? 0 : Math.sin(hoverPhase * 1.9) * 5.5;
    const floatX = isDragging || reducedMotionQuery.matches ? 0 : Math.cos(hoverPhase * 1.15) * 3.0;
    root.style.transform = `translate3d(${(currentX + floatX).toFixed(2)}px, ${(currentY + floatY).toFixed(2)}px, 0)`;
    root.style.setProperty('--bot-tilt', `${currentTilt.toFixed(2)}deg`);
    updateOrientation();
  }

  function saveCustomPos() {
    try {
      const b = getBounds();
      const rx = b.maxX > b.minX ? (currentX - b.minX) / (b.maxX - b.minX) : 0.2;
      const ry = b.maxY > b.minY ? (currentY - b.minY) / (b.maxY - b.minY) : 0.3;
      window.sessionStorage.setItem(POS_STORAGE_KEY, JSON.stringify({ rx, ry }));
    } catch {}
  }

  function loadSavedPos() {
    try {
      const raw = window.sessionStorage.getItem(POS_STORAGE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (typeof parsed?.rx !== 'number' || typeof parsed?.ry !== 'number') return false;
      const b = getBounds();
      const p = clampPosition(b.minX + parsed.rx * (b.maxX - b.minX), b.minY + parsed.ry * (b.maxY - b.minY));
      currentX = p.x;
      currentY = p.y;
      targetX = p.x;
      targetY = p.y;
      hasCustomPosition = true;
      return true;
    } catch {
      return false;
    }
  }

  function getCurrentTip() {
    const deck = BOT_DECKS[lang]?.floors?.[floor] || BOT_DECKS.fa.floors[0];
    return deck[tipIndex % deck.length] || deck[0];
  }

  function renderTip() {
    const tip = getCurrentTip();
    if (!tip) return;
    tagEl.textContent = tip.tag;
    textEl.textContent = tip.text;
    placardBtn.classList.toggle('has-action', Boolean(tip.action));
  }

  function syncPlacardVisibility() {
    const shouldShow = isPlacardVisible && !userDismissedPlacard && !modalOpen;
    root.classList.toggle('is-placard-open', shouldShow);
    root.classList.toggle('is-muted', modalOpen);
  }

  function clearPhaseTimer() {
    if (phaseTimer) {
      window.clearTimeout(phaseTimer);
      phaseTimer = null;
    }
  }

  function scheduleCycle() {
    clearPhaseTimer();
    if (userDismissedPlacard || modalOpen || isDragging) return;
    if (isPlacardVisible) {
      phaseTimer = window.setTimeout(() => {
        if (isHovered || isDragging) {
          scheduleCycle();
          return;
        }
        isPlacardVisible = false;
        syncPlacardVisibility();
        scheduleCycle();
      }, getShowDurationMs());
    } else {
      phaseTimer = window.setTimeout(() => {
        const deck = BOT_DECKS[lang]?.floors?.[floor] || BOT_DECKS.fa.floors[0];
        tipIndex = (tipIndex + 1) % deck.length;
        renderTip();
        isPlacardVisible = true;
        syncPlacardVisibility();
        scheduleCycle();
      }, getRestDurationMs());
    }
  }

  function showTipNow(resetToFirst = false) {
    if (resetToFirst) tipIndex = 0;
    renderTip();
    isPlacardVisible = true;
    syncPlacardVisibility();
    scheduleCycle();
  }

  function startPhysicsLoop() {
    if (rafId !== null) return;
    lastFrameTs = performance.now();
    const tick = (now) => {
      const dt = Math.min(Math.max((now - lastFrameTs) / 1000, 0.001), 0.05);
      lastFrameTs = now;
      if (!reducedMotionQuery.matches) {
        hoverPhase += dt;
      }

      if (isDragging) {
        const ease = 1 - Math.exp(-26 * dt);
        currentX += (targetX - currentX) * ease;
        currentY += (targetY - currentY) * ease;
        const desiredTilt = Math.max(-15, Math.min(15, velX * 0.015));
        currentTilt += (desiredTilt - currentTilt) * (1 - Math.exp(-18 * dt));
      } else if (isGliding) {
        const decay = Math.exp(-6.5 * dt);
        velX *= decay;
        velY *= decay;
        let nextX = currentX + velX * dt;
        let nextY = currentY + velY * dt;
        const b = getBounds();

        if (nextX < b.minX) {
          nextX = b.minX;
          velX *= -0.3;
        } else if (nextX > b.maxX) {
          nextX = b.maxX;
          velX *= -0.3;
        }
        if (nextY < b.minY) {
          nextY = b.minY;
          velY *= -0.3;
        } else if (nextY > b.maxY) {
          nextY = b.maxY;
          velY *= -0.3;
        }

        currentX = nextX;
        currentY = nextY;
        targetX = nextX;
        targetY = nextY;

        const desiredTilt = Math.max(-12, Math.min(12, velX * 0.012));
        currentTilt += (desiredTilt - currentTilt) * (1 - Math.exp(-12 * dt));

        if (Math.hypot(velX, velY) < 12 && Math.abs(currentTilt) < 0.2) {
          velX = 0;
          velY = 0;
          currentTilt = 0;
          isGliding = false;
          saveCustomPos();
        }
      } else {
        const ease = 1 - Math.exp(-6 * dt);
        currentX += (targetX - currentX) * ease;
        currentY += (targetY - currentY) * ease;
        currentTilt += (0 - currentTilt) * (1 - Math.exp(-10 * dt));
      }

      renderTransform();
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
  }

  // Pointer-based smooth free drag (mouse & touch)
  avatarBtn.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    pointerId = e.pointerId;
    startClientX = e.clientX;
    startClientY = e.clientY;
    lastClientX = e.clientX;
    lastClientY = e.clientY;
    lastPointerTs = performance.now();
    originX = currentX;
    originY = currentY;
    velX = 0;
    velY = 0;
    isGliding = false;
    suppressNextClick = false;
    try {
      avatarBtn.setPointerCapture(pointerId);
    } catch {}
  });

  avatarBtn.addEventListener('pointermove', (e) => {
    if (pointerId === null || e.pointerId !== pointerId) return;
    const dxTotal = e.clientX - startClientX;
    const dyTotal = e.clientY - startClientY;

    if (!isDragging && Math.hypot(dxTotal, dyTotal) > DRAG_THRESHOLD_PX) {
      isDragging = true;
      hasCustomPosition = true;
      suppressNextClick = true;
      root.classList.add('is-dragging');
      clearPhaseTimer();

      // Playful drag placard reaction
      if (!userDismissedPlacard) {
        tagEl.textContent = BOT_DECKS[lang].botName;
        textEl.textContent = BOT_DECKS[lang].dragCue;
        isPlacardVisible = true;
        syncPlacardVisibility();
      }
    }

    if (!isDragging) return;
    e.preventDefault();

    const now = performance.now();
    const dt = Math.max((now - lastPointerTs) / 1000, 0.004);
    const instVx = (e.clientX - lastClientX) / dt;
    const instVy = (e.clientY - lastClientY) / dt;
    velX = velX * 0.55 + Math.max(-1600, Math.min(1600, instVx)) * 0.45;
    velY = velY * 0.55 + Math.max(-1600, Math.min(1600, instVy)) * 0.45;
    lastClientX = e.clientX;
    lastClientY = e.clientY;
    lastPointerTs = now;

    const clamped = clampPosition(originX + dxTotal, originY + dyTotal);
    targetX = clamped.x;
    targetY = clamped.y;
  });

  function finishDrag(e) {
    if (pointerId === null || (e && e.pointerId !== pointerId)) return;
    try {
      avatarBtn.releasePointerCapture(pointerId);
    } catch {}
    pointerId = null;

    if (isDragging) {
      isDragging = false;
      root.classList.remove('is-dragging');
      if (Math.hypot(velX, velY) > 40) {
        isGliding = true;
      } else {
        saveCustomPos();
      }
      if (dragCueTimer) window.clearTimeout(dragCueTimer);
      dragCueTimer = window.setTimeout(() => {
        if (!isDragging) showTipNow(false);
      }, 1500);
    }
  }

  avatarBtn.addEventListener('pointerup', finishDrag);
  avatarBtn.addEventListener('pointercancel', finishDrag);

  // Tap robot (without dragging) to wake placard or cycle to next creative tip
  avatarBtn.addEventListener('click', () => {
    if (suppressNextClick) {
      suppressNextClick = false;
      return;
    }
    if (userDismissedPlacard || !isPlacardVisible) {
      userDismissedPlacard = false;
      showTipNow(false);
    } else {
      const deck = BOT_DECKS[lang]?.floors?.[floor] || BOT_DECKS.fa.floors[0];
      tipIndex = (tipIndex + 1) % deck.length;
      showTipNow(false);
    }
  });

  // Tap placard itself to perform its helpful contextual shortcut
  placardBtn.addEventListener('click', (e) => {
    if (closeBtn && e.target instanceof Node && closeBtn.contains(e.target)) return;
    const tip = getCurrentTip();
    if (!tip || !tip.action) {
      const deck = BOT_DECKS[lang]?.floors?.[floor] || BOT_DECKS.fa.floors[0];
      tipIndex = (tipIndex + 1) % deck.length;
      showTipNow(false);
      return;
    }
    if (tip.action.type === 'floor') {
      onJumpFloor(tip.action.floor);
    } else if (tip.action.type === 'detail') {
      onOpenDetail(tip.action.floor);
    } else if (tip.action.type === 'consult') {
      onOpenConsult();
    } else if (tip.action.type === 'link') {
      if (tip.action.external) {
        window.open(tip.action.href, '_blank', 'noopener,noreferrer');
      } else {
        window.location.href = tip.action.href;
      }
    }
  });

  if (closeBtn) {
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      userDismissedPlacard = true;
      isPlacardVisible = false;
      clearPhaseTimer();
      syncPlacardVisibility();
    });
  }

  root.addEventListener('pointerenter', () => {
    isHovered = true;
  });
  root.addEventListener('pointerleave', () => {
    isHovered = false;
  });

  window.addEventListener('resize', () => {
    if (!hasCustomPosition) {
      const p = getDefaultRestingPos();
      targetX = p.x;
      targetY = p.y;
    } else {
      const p = clampPosition(currentX, currentY);
      currentX = p.x;
      currentY = p.y;
      targetX = p.x;
      targetY = p.y;
    }
    renderTransform();
  });

  // Initialize position & start smooth physics loop
  if (!loadSavedPos()) {
    const p = getDefaultRestingPos();
    currentX = p.x;
    currentY = p.y;
    targetX = p.x;
    targetY = p.y;
  }
  renderTip();
  syncPlacardVisibility();
  renderTransform();
  startPhysicsLoop();
  scheduleCycle();

  return {
    setFloor(nextFloor) {
      if (nextFloor === floor) return;
      floor = nextFloor;
      tipIndex = 0;

      // Gently shift vertically along the lower outer corner when not manually dragged
      if (!hasCustomPosition && isDesktop()) {
        const b = getBounds();
        const x = isRtl() ? b.maxX - 8 : b.minX + 8;
        const subtleLift = Math.round((floor % 2) * 14);
        const p = clampPosition(x, b.maxY - 6 - subtleLift);
        targetX = p.x;
        targetY = p.y;
      }

      if (!userDismissedPlacard && !isDragging) {
        showTipNow(true);
      } else {
        renderTip();
      }
    },
    setLanguage(nextLang) {
      lang = nextLang === 'en' ? 'en' : 'fa';
      if (!hasCustomPosition) {
        const p = getDefaultRestingPos();
        targetX = p.x;
        targetY = p.y;
      }
      renderTip();
      updateOrientation();
    },
    setModalOpen(open) {
      modalOpen = Boolean(open);
      syncPlacardVisibility();
      if (!modalOpen && !userDismissedPlacard) {
        scheduleCycle();
      }
    },
  };
}
