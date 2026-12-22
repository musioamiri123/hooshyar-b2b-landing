/**
 * Floating Scroll Companion Robot ("HooshAva") with Neon Placard.
 * Flies in dynamically on load, glides smoothly along the viewport edge as you scroll
 * on BOTH desktop and mobile, tilts gently with flight motion, pops a neon placard
 * for every section with auto-tuck so content is never permanently covered,
 * and re-opens on tap/hover.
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

  let copy = null;
  let currentSection = 'top';
  let quipIndex = 0;
  let isMinimized = false;
  let isPlacardOpen = false;
  let isHovered = false;
  let autoTuckTimer = null;

  // Smooth vertical glide along viewport edge on both desktop and mobile
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const isDesktop = () => window.innerWidth > 900;

  let currentY = Math.round(window.innerHeight * (isDesktop() ? 0.2 : 0.18));
  let targetY = currentY;
  let rafId = null;

  function clearAutoTuck() {
    if (autoTuckTimer) {
      window.clearTimeout(autoTuckTimer);
      autoTuckTimer = null;
    }
  }

  function setPlacardOpen(open) {
    isPlacardOpen = open;
    root.classList.toggle('is-placard-open', open && !isMinimized);
  }

  function scheduleAutoTuck(delayMs = 4400) {
    clearAutoTuck();
    if (isHovered || !isPlacardOpen || isMinimized) return;
    autoTuckTimer = window.setTimeout(() => {
      if (!isHovered) {
        setPlacardOpen(false);
      }
    }, delayMs);
  }

  function computeTargetY() {
    const vh = window.innerHeight;
    const docHeight = Math.max(document.documentElement.scrollHeight - vh, 1);
    const progress = Math.min(Math.max(window.scrollY / docHeight, 0), 1);

    if (isDesktop()) {
      const minY = Math.max(96, Math.round(vh * 0.16));
      const maxY = Math.max(minY + 40, Math.round(vh * 0.66));
      return minY + (maxY - minY) * progress;
    }

    // Mobile: glide smoothly in the safe vertical band well above the bottom play/chat dock
    const minY = Math.max(82, Math.round(vh * 0.13));
    const maxY = Math.max(minY + 48, Math.min(Math.round(vh * 0.62), vh - 175));
    return minY + (maxY - minY) * progress;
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

  function renderMessage(useBonusQuip = false) {
    if (!copy) return;
    const sectionData = copy.sections[currentSection] || copy.sections.top;
    if (!sectionData) return;

    tagEl.textContent = sectionData.badge || copy.name;

    if (useBonusQuip && Array.isArray(copy.bonusQuips) && copy.bonusQuips.length > 0) {
      const tip = copy.bonusQuips[quipIndex % copy.bonusQuips.length];
      quipIndex += 1;
      textEl.textContent = tip;
    } else {
      textEl.textContent = sectionData.text;
    }
  }

  function setSection(sectionId) {
    if (!sectionId || sectionId === currentSection) return;
    currentSection = sectionId;
    renderMessage(false);
    if (!isMinimized) {
      const activeTag = document.activeElement?.tagName;
      const isTyping = activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT';
      if (!isTyping) {
        setPlacardOpen(true);
        triggerReaction();
        scheduleAutoTuck(isDesktop() ? 4600 : 4200);
      }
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

  // Hover opens placard on desktop and pauses auto-tuck
  root.addEventListener('mouseenter', () => {
    if (!isDesktop() || isMinimized) return;
    isHovered = true;
    clearAutoTuck();
    setPlacardOpen(true);
  });

  root.addEventListener('mouseleave', () => {
    if (!isDesktop() || isMinimized) return;
    isHovered = false;
    scheduleAutoTuck(1800);
  });

  avatarBtn.addEventListener('click', () => {
    if (isMinimized) {
      isMinimized = false;
      root.classList.remove('is-minimized');
      setPlacardOpen(true);
      renderMessage(false);
      triggerReaction();
      syncPosition();
      scheduleAutoTuck(5500);
      return;
    }

    if (!isPlacardOpen) {
      setPlacardOpen(true);
      renderMessage(false);
      triggerReaction();
      scheduleAutoTuck(5500);
    } else {
      renderMessage(true);
      triggerReaction();
      scheduleAutoTuck(5500);
    }
  });

  nextBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    renderMessage(true);
    triggerReaction();
    scheduleAutoTuck(5500);
  });

  hideBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    isHovered = false;
    clearAutoTuck();
    if (!isDesktop()) {
      setPlacardOpen(false);
      return;
    }
    isMinimized = true;
    setPlacardOpen(false);
    root.classList.add('is-minimized');
    root.style.transform = '';
  });

  // Immediately tuck placard whenever user interacts with form fields
  document.addEventListener('focusin', (e) => {
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      clearAutoTuck();
      setPlacardOpen(false);
    }
  });

  window.addEventListener('scroll', syncPosition, { passive: true });
  window.addEventListener('resize', () => {
    syncPosition();
  });

  // Dynamic entrance on BOTH desktop and mobile: fly in + show welcome neon placard
  currentY = computeTargetY();
  root.style.transform = `translate3d(0, ${Math.round(currentY)}px, 0)`;
  root.classList.add('is-entering');
  window.setTimeout(() => {
    root.classList.remove('is-entering');
  }, 950);

  setPlacardOpen(true);
  triggerReaction();
  scheduleAutoTuck(4800);

  return {
    setContent(mascotCopy) {
      copy = mascotCopy;
      if (!copy) return;
      avatarBtn.setAttribute('aria-label', copy.toggleLabel || copy.name);
      if (nextBtn && copy.nextTipLabel) {
        nextBtn.setAttribute('aria-label', copy.nextTipLabel);
        nextBtn.setAttribute('title', copy.nextTipLabel);
      }
      if (hideBtn && copy.hideLabel) {
        hideBtn.setAttribute('aria-label', copy.hideLabel);
        hideBtn.setAttribute('title', copy.hideLabel);
      }
      renderMessage(false);
    },
  };
}
