/**
 * Floating Scroll Companion Robot ("HooshAva") with Always-Active Cycling Neon Placards.
 * - Flies in dynamically on load and holds up a neon placard immediately.
 * - Automatically cycles through helpful, plain-language placards every 5.2 seconds
 *   regardless of scrolling (never sitting empty for long!).
 * - Still glides along with page scroll on both mobile and desktop and reacts
 *   immediately when entering a new section.
 * - Temporarily tucks only when the user is typing in a form field or manually hides it.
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

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const isDesktop = () => window.innerWidth > 900;

  // Rhythmic peek-and-rest timings: clearly readable, then fades out so main text is unobstructed, then returns with next tip
  const getShowDurationMs = () => (isDesktop() ? 5200 : 4500);
  const getRestDurationMs = () => (isDesktop() ? 2600 : 3800);

  let currentY = Math.round(window.innerHeight * (isDesktop() ? 0.58 : 0.62));
  let targetY = currentY;
  let rafId = null;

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
    if (isMinimized || document.hidden) return;
    phaseTimer = window.setTimeout(() => {
      if (isHovered || isMinimized || isTypingFocus || document.hidden) {
        scheduleHidePhase();
        return;
      }
      showNextPlacard();
      scheduleHidePhase();
    }, getRestDurationMs());
  }

  function scheduleHidePhase(customShowMs) {
    clearCycleTimer();
    if (isMinimized || document.hidden) return;
    const waitMs = typeof customShowMs === 'number' ? customShowMs : getShowDurationMs();
    phaseTimer = window.setTimeout(() => {
      if (isHovered || isMinimized || isTypingFocus || document.hidden) {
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
      // Start comfortably below hero H1 (~58% vh) and glide smoothly across mid viewport on scroll
      const startY = Math.min(Math.round(vh * 0.58), vh - 190);
      const endY = Math.max(120, Math.round(vh * 0.22));
      return startY + (endY - startY) * Math.sin(progress * Math.PI * 0.85);
    }

    // Mobile: start cleanly below hero H1 & above bottom dock, glide gently with scroll
    const startY = Math.min(Math.round(vh * 0.62), vh - 195);
    const topSafeY = Math.max(118, Math.round(vh * 0.22));
    return startY + (topSafeY - startY) * Math.sin(progress * Math.PI * 0.85);
  }

  function animateGlide() {
    if (isMinimized) {
      rafId = null;
      root.classList.remove('is-flying');
      root.style.setProperty('--mascot-tilt', '0deg');
      return;
    }

    const diff = targetY - currentY;
    if (Math.abs(diff) < 0.6 || reducedMotionQuery.matches) {
      currentY = targetY;
      root.style.transform = `translate3d(0, ${Math.round(currentY)}px, 0)`;
      root.style.setProperty('--mascot-tilt', '0deg');
      root.classList.remove('is-flying');
      rafId = null;
      return;
    }

    currentY += diff * 0.13;
    const tilt = Math.max(-9, Math.min(9, diff * 0.14));
    root.classList.add('is-flying');
    root.style.setProperty('--mascot-tilt', `${tilt.toFixed(2)}deg`);
    root.style.transform = `translate3d(0, ${Math.round(currentY)}px, 0)`;
    rafId = window.requestAnimationFrame(animateGlide);
  }

  function syncPosition() {
    if (isMinimized) {
      root.style.transform = '';
      return;
    }
    targetY = computeTargetY();
    if (!rafId) {
      rafId = window.requestAnimationFrame(animateGlide);
    }
  }

  function triggerReaction() {
    root.classList.remove('is-reacting');
    void root.offsetWidth;
    root.classList.add('is-reacting');
  }

  function setSection(sectionId) {
    if (!sectionId || sectionId === currentSection) return;
    currentSection = sectionId;
    if (isMinimized || isTypingFocus || !copy) return;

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
      // Restart interval so the user gets full reading time before next auto-switch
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

  // Hover pauses auto-fade on desktop; touching placard on mobile gives extra reading time
  root.addEventListener('mouseenter', () => {
    if (!isDesktop() || isMinimized) return;
    isHovered = true;
    setPlacardOpen(true);
  });

  root.addEventListener('mouseleave', () => {
    if (!isDesktop() || isMinimized) return;
    isHovered = false;
    startCycle(2600);
  });

  placardEl.addEventListener('pointerdown', () => {
    if (isMinimized || isTypingFocus) return;
    startCycle(5800);
  });

  avatarBtn.addEventListener('click', () => {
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

    if (!isPlacardOpen) {
      showNextPlacard();
      startCycle();
    } else {
      showNextPlacard();
      startCycle();
    }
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
    root.style.transform = '';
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

  // Dynamic fly-in entrance on load + immediate placard
  currentY = computeTargetY();
  root.style.transform = `translate3d(0, ${Math.round(currentY)}px, 0)`;
  root.classList.add('is-entering');
  window.setTimeout(() => {
    root.classList.remove('is-entering');
  }, 950);

  setPlacardOpen(true);
  triggerReaction();

  return {
    setContent(mascotCopy) {
      copy = mascotCopy;
      if (!copy) return;
      deck = buildDeck();
      if (deckIndex >= deck.length) deckIndex = 0;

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
