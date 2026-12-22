/**
 * Floating Scroll Companion Robot ("HooshAva") with Neon Placard.
 * Glides smoothly in the outer margin on desktop scroll, pops a neon placard
 * for each section with auto-tuck so content is never permanently covered,
 * re-opens on hover/click, and docks cleanly opposite bottom controls on mobile.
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

  // Smooth vertical glide along viewport gutter on desktop (>900px)
  let currentY = Math.round(window.innerHeight * 0.2);
  let targetY = currentY;
  let rafId = null;

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const isDesktop = () => window.innerWidth > 900;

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

  function scheduleAutoTuck(delayMs = 4600) {
    clearAutoTuck();
    if (isHovered || !isPlacardOpen || isMinimized) return;
    autoTuckTimer = window.setTimeout(() => {
      if (!isHovered) {
        setPlacardOpen(false);
      }
    }, delayMs);
  }

  function computeTargetY() {
    const docHeight = Math.max(
      document.documentElement.scrollHeight - window.innerHeight,
      1,
    );
    const progress = Math.min(Math.max(window.scrollY / docHeight, 0), 1);
    const minY = Math.max(96, Math.round(window.innerHeight * 0.16));
    const maxY = Math.max(minY + 40, Math.round(window.innerHeight * 0.66));
    return minY + (maxY - minY) * progress;
  }

  function animateGlide() {
    if (!isDesktop() || isMinimized) {
      rafId = null;
      return;
    }

    const diff = targetY - currentY;
    if (Math.abs(diff) < 0.6 || reducedMotionQuery.matches) {
      currentY = targetY;
      root.style.transform = `translate3d(0, ${Math.round(currentY)}px, 0)`;
      rafId = null;
      return;
    }

    currentY += diff * 0.12;
    root.style.transform = `translate3d(0, ${Math.round(currentY)}px, 0)`;
    rafId = window.requestAnimationFrame(animateGlide);
  }

  function syncPosition() {
    if (!isDesktop() || isMinimized) {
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
      // On desktop, pop the neon placard on every section entry and auto-tuck after 4.6s
      // On mobile, only briefly peek if user is not focused in a form field
      const activeTag = document.activeElement?.tagName;
      const isTyping = activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT';
      if (!isTyping && isDesktop()) {
        setPlacardOpen(true);
        triggerReaction();
        scheduleAutoTuck(4600);
      } else if (!isTyping) {
        triggerReaction();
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
      { rootMargin: '-28% 0px -46% 0px', threshold: [0, 0.2, 0.5] },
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
    if (!isDesktop()) {
      setPlacardOpen(false);
    }
  });

  // Initial state: brief welcome peek on desktop (auto-tucks cleanly), tucked on mobile
  if (isDesktop()) {
    syncPosition();
    setPlacardOpen(true);
    scheduleAutoTuck(4200);
  } else {
    setPlacardOpen(false);
  }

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
