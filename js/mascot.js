/**
 * Floating Draggable Companion Robot ("HooshAva") with Cycling Neon Placards.
 * - Users can freely grab & drag the robot anywhere across the viewport (mouse & mobile touch).
 * - Automatically flips the neon placard side (left/right & vertical alignment) so it never clips off-screen.
 * - Remembers the user's dragged position across pages during the session.
 * - Before dragging, glides smoothly along the outer gutter on scroll; tapping cycles tips.
 */
export function createScrollMascot() {
  const root = document.getElementById('scroll-mascot');
  const avatarBtn = document.getElementById('mascot-avatar-btn');
  const placardEl = document.getElementById('mascot-placard');
  const tagEl = document.getElementById('mascot-placard-tag');
  const textEl = document.getElementById('mascot-placard-text');
  const nextBtn = document.getElementById('mascot-next-btn');
  const hideBtn = document.getElementById('mascot-hide-btn');

  if (!root || !avatarBtn || !placardEl || !tagEl || !textEl) {
    return { setContent() {} };
  }

  // Optional subtle action link inside the placard (created once if not present)
  let actionLink = document.getElementById('mascot-placard-link');
  if (!actionLink) {
    actionLink = document.createElement('a');
    actionLink.id = 'mascot-placard-link';
    actionLink.className = 'mascot-placard-link';
    actionLink.hidden = true;
    placardEl.appendChild(actionLink);
  }

  const POS_STORAGE_KEY = 'hooshyar_mascot_free_pos_v1';
  const DRAG_THRESHOLD_PX = 6;

  let copy = null;
  let deck = [];
  let deckIndex = 0;
  let currentSection = 'top';
  let isMinimized = false;
  let isPlacardOpen = true;
  let isHovered = false;
  let isTypingFocus = false;
  let phaseTimer = null;
  let flipTimer = null;

  // Free-drag & silky spring/inertia physics state
  let hasCustomPosition = false;
  let isDragging = false;
  let isGliding = false;
  let suppressNextClick = false;
  let dragPointerId = null;
  let dragStartClientX = 0;
  let dragStartClientY = 0;
  let dragOriginX = 0;
  let dragOriginY = 0;
  let lastPointerX = 0;
  let lastPointerY = 0;
  let lastPointerTs = 0;
  let velX = 0;
  let velY = 0;
  let currentTilt = 0;
  let lastFrameTs = 0;

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const isDesktop = () => window.innerWidth > 900;
  const isRtl = () => document.documentElement.dir !== 'ltr';

  // Rhythmic peek-and-rest timings: clearly readable, then fades out so main text is unobstructed, then returns with next tip
  const getShowDurationMs = () => (isDesktop() ? 5200 : 4500);
  const getRestDurationMs = () => (isDesktop() ? 2600 : 3800);

  let currentX = 12;
  let currentY = Math.round(window.innerHeight * (isDesktop() ? 0.58 : 0.62));
  let targetX = currentX;
  let targetY = currentY;
  let rafId = null;

  function getAvatarMetrics() {
    const rect = avatarBtn.getBoundingClientRect();
    return {
      w: rect.width || (isDesktop() ? 62 : 54),
      h: rect.height || (isDesktop() ? 70 : 62),
    };
  }

  function getBounds() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const { w, h } = getAvatarMetrics();
    const padX = isDesktop() ? 10 : 6;
    const padTop = isDesktop() ? 76 : 64;
    const padBottom = isDesktop() ? 16 : 14;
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

  function getDefaultX() {
    const b = getBounds();
    const gutter = isDesktop() ? 12 : 6;
    return isRtl() ? gutter : Math.max(b.minX, b.vw - b.w - gutter);
  }

  function clampPosition(x, y) {
    const b = getBounds();
    return {
      x: Math.min(Math.max(x, b.minX), b.maxX),
      y: Math.min(Math.max(y, b.minY), b.maxY),
    };
  }

  function updatePlacardOrientation() {
    const b = getBounds();
    const centerX = currentX + b.w / 2;
    const centerY = currentY + b.h / 2;

    // Place placard toward the wider side of the screen so it never clips off-edge
    root.dataset.placardSide = centerX > b.vw / 2 ? 'left' : 'right';

    if (centerY < 165) {
      root.dataset.placardValign = 'top';
    } else if (centerY > b.vh - 165) {
      root.dataset.placardValign = 'bottom';
    } else {
      root.dataset.placardValign = 'middle';
    }
  }

  function renderTransform() {
    root.style.transform = `translate3d(${currentX.toFixed(2)}px, ${currentY.toFixed(2)}px, 0)`;
    root.style.setProperty('--mascot-tilt', `${currentTilt.toFixed(2)}deg`);
    updatePlacardOrientation();
  }

  function saveCustomPosition() {
    try {
      const b = getBounds();
      const rx = b.maxX > b.minX ? (currentX - b.minX) / (b.maxX - b.minX) : 0;
      const ry = b.maxY > b.minY ? (currentY - b.minY) / (b.maxY - b.minY) : 0.5;
      window.sessionStorage.setItem(
        POS_STORAGE_KEY,
        JSON.stringify({
          rx: Number(rx.toFixed(4)),
          ry: Number(ry.toFixed(4)),
        }),
      );
    } catch {
      // Ignore storage access restrictions
    }
  }

  function loadSavedPosition() {
    try {
      const raw = window.sessionStorage.getItem(POS_STORAGE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (typeof parsed?.rx !== 'number' || typeof parsed?.ry !== 'number') return false;
      const b = getBounds();
      const clamped = clampPosition(
        b.minX + parsed.rx * (b.maxX - b.minX),
        b.minY + parsed.ry * (b.maxY - b.minY),
      );
      currentX = clamped.x;
      currentY = clamped.y;
      targetX = currentX;
      targetY = currentY;
      hasCustomPosition = true;
      return true;
    } catch {
      return false;
    }
  }

  function clearCycleTimer() {
    if (phaseTimer) {
      window.clearTimeout(phaseTimer);
      phaseTimer = null;
    }
  }

  function setPlacardOpen(open) {
    isPlacardOpen = open;
    root.classList.toggle('is-placard-open', open && !isMinimized && !isTypingFocus);
  }

  function buildDeck() {
    if (!copy) return [];
    const cards = [];

    if (Array.isArray(copy.placards) && copy.placards.length > 0) {
      copy.placards.forEach((item) => cards.push(item));
    } else {
      if (copy.sections) {
        Object.entries(copy.sections).forEach(([key, sec]) => {
          cards.push({
            key,
            badge: sec.badge || copy.name,
            text: sec.text,
            href: sec.href || '',
            cta: sec.cta || '',
          });
        });
      }
      if (Array.isArray(copy.bonusQuips)) {
        copy.bonusQuips.forEach((tip, idx) => {
          cards.push({
            key: `tip-${idx}`,
            badge: copy.name,
            text: tip,
            href: '',
            cta: '',
          });
        });
      }
    }
    return cards;
  }

  function applyCard(card, animateFlip = false) {
    if (!card) return;

    const applyContent = () => {
      tagEl.textContent = card.badge || copy?.name || 'هوش‌آوا';
      textEl.textContent = card.text || '';
      if (actionLink) {
        if (card.href && card.cta) {
          actionLink.href = card.href;
          actionLink.textContent = card.cta;
          actionLink.hidden = false;
        } else {
          actionLink.hidden = true;
        }
      }
    };

    if (!animateFlip || reducedMotionQuery.matches) {
      applyContent();
      return;
    }

    if (flipTimer) window.clearTimeout(flipTimer);
    root.classList.add('is-swapping');
    flipTimer = window.setTimeout(() => {
      applyContent();
      root.classList.remove('is-swapping');
      triggerReaction();
    }, 180);
  }

  function showNextPlacard() {
    if (!deck.length || isMinimized || isTypingFocus) return;
    deckIndex = (deckIndex + 1) % deck.length;
    const wasOpen = isPlacardOpen;
    if (!wasOpen) {
      applyCard(deck[deckIndex], false);
      setPlacardOpen(true);
      triggerReaction();
    } else {
      applyCard(deck[deckIndex], true);
    }
  }

  function scheduleRestThenReturn() {
    clearCycleTimer();
    if (isMinimized || document.hidden || isDragging) return;
    phaseTimer = window.setTimeout(() => {
      if (isHovered || isMinimized || isTypingFocus || document.hidden || isDragging) {
        scheduleHidePhase();
        return;
      }
      showNextPlacard();
      scheduleHidePhase();
    }, getRestDurationMs());
  }

  function scheduleHidePhase(customShowMs) {
    clearCycleTimer();
    if (isMinimized || document.hidden || isDragging) return;
    const waitMs = typeof customShowMs === 'number' ? customShowMs : getShowDurationMs();
    phaseTimer = window.setTimeout(() => {
      if (isHovered || isMinimized || isTypingFocus || document.hidden || isDragging) {
        scheduleHidePhase(2200);
        return;
      }
      setPlacardOpen(false);
      scheduleRestThenReturn();
    }, waitMs);
  }

  function startCycle(customShowMs) {
    scheduleHidePhase(customShowMs);
  }

  function computeTargetY() {
    const vh = window.innerHeight;
    const docHeight = Math.max(document.documentElement.scrollHeight - vh, 1);
    const progress = Math.min(Math.max(window.scrollY / docHeight, 0), 1);

    if (isDesktop()) {
      const startY = Math.min(Math.round(vh * 0.58), vh - 190);
      const endY = Math.max(120, Math.round(vh * 0.22));
      return startY + (endY - startY) * Math.sin(progress * Math.PI * 0.85);
    }

    const startY = Math.min(Math.round(vh * 0.62), vh - 195);
    const topSafeY = Math.max(118, Math.round(vh * 0.22));
    return startY + (topSafeY - startY) * Math.sin(progress * Math.PI * 0.85);
  }

  function ensurePhysicsLoop() {
    if (!rafId) {
      lastFrameTs = performance.now();
      rafId = window.requestAnimationFrame(stepPhysics);
    }
  }

  function stepPhysics(now) {
    const dt = Math.min(Math.max((now - lastFrameTs) / 1000, 0.001), 0.05);
    lastFrameTs = now;

    if (reducedMotionQuery.matches) {
      currentX = targetX;
      currentY = targetY;
      currentTilt = 0;
      isGliding = false;
      root.classList.remove('is-flying');
      renderTransform();
      rafId = null;
      return;
    }

    // 1. Active Drag: silky spring-follow toward pointer target with organic banking tilt
    if (isDragging) {
      const follow = 1 - Math.exp(-24 * dt);
      const prevX = currentX;
      currentX += (targetX - currentX) * follow;
      currentY += (targetY - currentY) * follow;

      const instantVx = (currentX - prevX) / dt;
      const desiredTilt = Math.max(-16, Math.min(16, instantVx * 0.016));
      currentTilt += (desiredTilt - currentTilt) * (1 - Math.exp(-16 * dt));

      renderTransform();
      rafId = window.requestAnimationFrame(stepPhysics);
      return;
    }

    // 2. Post-Release Inertia Glide: weightless float with smooth air friction & gentle edge cushion
    if (isGliding) {
      const friction = Math.exp(-6.2 * dt);
      velX *= friction;
      velY *= friction;

      let nextX = currentX + velX * dt;
      let nextY = currentY + velY * dt;
      const b = getBounds();

      if (nextX < b.minX) {
        nextX = b.minX;
        velX = Math.abs(velX) * 0.28;
      } else if (nextX > b.maxX) {
        nextX = b.maxX;
        velX = -Math.abs(velX) * 0.28;
      }

      if (nextY < b.minY) {
        nextY = b.minY;
        velY = Math.abs(velY) * 0.28;
      } else if (nextY > b.maxY) {
        nextY = b.maxY;
        velY = -Math.abs(velY) * 0.28;
      }

      currentX = nextX;
      currentY = nextY;
      targetX = currentX;
      targetY = currentY;

      const desiredTilt = Math.max(-14, Math.min(14, velX * 0.014));
      currentTilt += (desiredTilt - currentTilt) * (1 - Math.exp(-12 * dt));
      root.classList.add('is-flying');
      renderTransform();

      if (Math.hypot(velX, velY) < 12 && Math.abs(currentTilt) < 0.25) {
        velX = 0;
        velY = 0;
        currentTilt = 0;
        isGliding = false;
        root.classList.remove('is-flying');
        renderTransform();
        saveCustomPosition();
        rafId = null;
        return;
      }

      rafId = window.requestAnimationFrame(stepPhysics);
      return;
    }

    // 3. Default Scroll Companion Glide (when user hasn't manually positioned the robot yet)
    if (hasCustomPosition) {
      const ease = 1 - Math.exp(-14 * dt);
      currentX += (targetX - currentX) * ease;
      currentY += (targetY - currentY) * ease;
      currentTilt += (0 - currentTilt) * ease;
      renderTransform();

      if (Math.hypot(targetX - currentX, targetY - currentY) < 0.4 && Math.abs(currentTilt) < 0.2) {
        currentX = targetX;
        currentY = targetY;
        currentTilt = 0;
        root.classList.remove('is-flying');
        renderTransform();
        rafId = null;
        return;
      }
      rafId = window.requestAnimationFrame(stepPhysics);
      return;
    }

    const scrollEase = 1 - Math.exp(-9.5 * dt);
    const diffX = targetX - currentX;
    const diffY = targetY - currentY;

    if (Math.abs(diffX) < 0.4 && Math.abs(diffY) < 0.4 && Math.abs(currentTilt) < 0.2) {
      currentX = targetX;
      currentY = targetY;
      currentTilt = 0;
      root.classList.remove('is-flying');
      renderTransform();
      rafId = null;
      return;
    }

    currentX += diffX * scrollEase;
    currentY += diffY * scrollEase;
    const desiredTilt = Math.max(-9, Math.min(9, diffY * 0.12));
    currentTilt += (desiredTilt - currentTilt) * (1 - Math.exp(-10 * dt));
    root.classList.add('is-flying');
    renderTransform();
    rafId = window.requestAnimationFrame(stepPhysics);
  }

  function syncPosition() {
    if (isDragging) return;
    if (hasCustomPosition) {
      const clamped = clampPosition(targetX, targetY);
      targetX = clamped.x;
      targetY = clamped.y;
      ensurePhysicsLoop();
      return;
    }

    targetX = getDefaultX();
    targetY = computeTargetY();
    ensurePhysicsLoop();
  }

  function triggerReaction() {
    root.classList.remove('is-reacting');
    void root.offsetWidth;
    root.classList.add('is-reacting');
  }

  // =========================================================
  // Silky Free 2D Drag-and-Drop + Inertia Glide (Mouse & Touch)
  // =========================================================
  function beginDragTracking(event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (event.target instanceof Element && event.target.closest('.mascot-mini-btn, .mascot-placard-link')) {
      return;
    }

    dragPointerId = event.pointerId;
    dragStartClientX = event.clientX;
    dragStartClientY = event.clientY;
    lastPointerX = event.clientX;
    lastPointerY = event.clientY;
    lastPointerTs = performance.now();
    dragOriginX = currentX;
    dragOriginY = currentY;
    velX = 0;
    velY = 0;
    isDragging = false;
  }

  function handlePointerMove(event) {
    if (dragPointerId === null || event.pointerId !== dragPointerId) return;

    const now = performance.now();
    const dx = event.clientX - dragStartClientX;
    const dy = event.clientY - dragStartClientY;

    if (!isDragging) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
      isDragging = true;
      isGliding = false;
      hasCustomPosition = true;
      suppressNextClick = true;
      clearCycleTimer();
      root.classList.add('is-dragging');
      root.classList.remove('is-entering', 'is-flying');
      try {
        avatarBtn.setPointerCapture(event.pointerId);
      } catch {
        // Ignore if capture is unavailable on this element
      }
      ensurePhysicsLoop();
    }

    const dtMs = Math.max(now - lastPointerTs, 4);
    const sampleVx = ((event.clientX - lastPointerX) / dtMs) * 1000;
    const sampleVy = ((event.clientY - lastPointerY) / dtMs) * 1000;
    // Exponential moving average for ultra-smooth velocity estimation
    velX = velX * 0.55 + Math.max(-1400, Math.min(1400, sampleVx)) * 0.45;
    velY = velY * 0.55 + Math.max(-1400, Math.min(1400, sampleVy)) * 0.45;
    lastPointerX = event.clientX;
    lastPointerY = event.clientY;
    lastPointerTs = now;

    const clamped = clampPosition(dragOriginX + dx, dragOriginY + dy);
    targetX = clamped.x;
    targetY = clamped.y;
    ensurePhysicsLoop();
  }

  function finishDrag(event) {
    if (dragPointerId === null || event.pointerId !== dragPointerId) return;
    const wasDragging = isDragging;
    dragPointerId = null;
    isDragging = false;

    try {
      if (avatarBtn.hasPointerCapture(event.pointerId)) {
        avatarBtn.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore release errors
    }

    if (wasDragging) {
      root.classList.remove('is-dragging');

      // If pointer paused before release, bleed off stale velocity
      if (performance.now() - lastPointerTs > 90) {
        velX = 0;
        velY = 0;
      }

      if (!reducedMotionQuery.matches && Math.hypot(velX, velY) > 65) {
        // Gentle inertia glide in the direction of the user's throw
        velX *= 0.62;
        velY *= 0.62;
        isGliding = true;
        ensurePhysicsLoop();
      } else {
        velX = 0;
        velY = 0;
        isGliding = false;
        ensurePhysicsLoop();
        saveCustomPosition();
      }

      triggerReaction();
      if (!isMinimized && !isTypingFocus) {
        startCycle(4800);
      }
      window.setTimeout(() => {
        suppressNextClick = false;
      }, 60);
    }
  }

  avatarBtn.addEventListener('pointerdown', beginDragTracking);
  placardEl.addEventListener('pointerdown', (e) => {
    if (!isMinimized && !isTypingFocus) {
      startCycle(5800);
    }
    beginDragTracking(e);
  });
  // Prevent accidental mobile page scroll while dragging the robot
  root.addEventListener(
    'touchmove',
    (e) => {
      if (isDragging) e.preventDefault();
    },
    { passive: false },
  );
  window.addEventListener('pointermove', handlePointerMove, { passive: true });
  window.addEventListener('pointerup', finishDrag);
  window.addEventListener('pointercancel', finishDrag);

  function setSection(sectionId) {
    if (!sectionId || sectionId === currentSection) return;
    currentSection = sectionId;
    if (isMinimized || isTypingFocus || isDragging || !copy) return;

    const sectionCard = copy.sections?.[sectionId];
    if (sectionCard) {
      const idxInDeck = deck.findIndex((c) => c.key === sectionId);
      if (idxInDeck >= 0) deckIndex = idxInDeck;
      setPlacardOpen(true);
      applyCard(
        {
          key: sectionId,
          badge: sectionCard.badge || copy.name,
          text: sectionCard.text,
          href: sectionCard.href || '',
          cta: sectionCard.cta || '',
        },
        true,
      );
      startCycle();
    }
  }

  const trackedSections = Array.from(document.querySelectorAll('[data-mascot-section]'));
  if (trackedSections.length > 0 && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        let topVisible = null;
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            if (!topVisible || entry.intersectionRatio > topVisible.intersectionRatio) {
              topVisible = entry;
            }
          }
        });
        if (topVisible) {
          setSection(topVisible.target.getAttribute('data-mascot-section'));
        }
      },
      { rootMargin: '-22% 0px -42% 0px', threshold: [0, 0.15, 0.4] },
    );
    trackedSections.forEach((sec) => observer.observe(sec));
  }

  // Hover pauses auto-fade on desktop
  root.addEventListener('mouseenter', () => {
    if (!isDesktop() || isMinimized || isDragging) return;
    isHovered = true;
    setPlacardOpen(true);
  });

  root.addEventListener('mouseleave', () => {
    if (!isDesktop() || isMinimized || isDragging) return;
    isHovered = false;
    startCycle(2600);
  });

  avatarBtn.addEventListener('click', (e) => {
    if (suppressNextClick) {
      e.preventDefault();
      e.stopPropagation();
      suppressNextClick = false;
      return;
    }

    if (isMinimized) {
      isMinimized = false;
      root.classList.remove('is-minimized');
      setPlacardOpen(true);
      applyCard(deck[deckIndex], false);
      triggerReaction();
      syncPosition();
      startCycle();
      return;
    }

    showNextPlacard();
    startCycle();
  });

  nextBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    showNextPlacard();
    startCycle();
  });

  hideBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    isHovered = false;
    isMinimized = true;
    clearCycleTimer();
    setPlacardOpen(false);
    root.classList.add('is-minimized');
    const clamped = clampPosition(currentX, currentY);
    currentX = clamped.x;
    currentY = clamped.y;
    targetX = currentX;
    targetY = currentY;
    renderTransform();
  });

  // Pause placard only while user is actively typing in form inputs
  document.addEventListener('focusin', (e) => {
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      isTypingFocus = true;
      setPlacardOpen(false);
    }
  });

  document.addEventListener('focusout', (e) => {
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      isTypingFocus = false;
      window.setTimeout(() => {
        const activeTag = document.activeElement?.tagName;
        if (activeTag !== 'INPUT' && activeTag !== 'TEXTAREA' && activeTag !== 'SELECT') {
          if (!isMinimized) setPlacardOpen(true);
        }
      }, 250);
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearCycleTimer();
    else startCycle();
  });

  window.addEventListener('scroll', syncPosition, { passive: true });
  window.addEventListener('resize', syncPosition);

  // Restore user-dragged position if present; otherwise fly in at default outer gutter
  const restored = loadSavedPosition();
  if (!restored) {
    currentX = getDefaultX();
    currentY = computeTargetY();
    targetX = currentX;
    targetY = currentY;
  }
  renderTransform();

  if (!restored) {
    root.classList.add('is-entering');
    window.setTimeout(() => {
      root.classList.remove('is-entering');
    }, 950);
  }

  setPlacardOpen(true);
  triggerReaction();

  return {
    setContent(mascotCopy) {
      copy = mascotCopy;
      if (!copy) return;
      deck = buildDeck();
      if (deckIndex >= deck.length) deckIndex = 0;

      // Refresh default side when switching FA (RTL) <-> EN (LTR) if user hasn't dragged manually
      if (!hasCustomPosition) {
        currentX = getDefaultX();
        targetX = currentX;
        renderTransform();
      } else {
        updatePlacardOrientation();
      }

      avatarBtn.setAttribute('aria-label', copy.toggleLabel || copy.name);
      if (nextBtn && copy.nextTipLabel) {
        nextBtn.setAttribute('aria-label', copy.nextTipLabel);
        nextBtn.setAttribute('title', copy.nextTipLabel);
      }
      if (hideBtn && copy.hideLabel) {
        hideBtn.setAttribute('aria-label', copy.hideLabel);
        hideBtn.setAttribute('title', copy.hideLabel);
      }

      if (deck.length > 0) {
        applyCard(deck[deckIndex], false);
        if (!isMinimized && !isTypingFocus) {
          setPlacardOpen(true);
          startCycle();
        }
      }
    },
  };
}
