/**
 * Interactive Hero Banner Carousel
 * Supports autoplay with progress bar, hover/focus pause, RTL-aware mobile swipe, and reduced motion.
 */
export function createHeroCarousel() {
  const root = document.getElementById('hero-carousel');
  const viewport = document.getElementById('hero-carousel-viewport');
  const dotsEl = document.getElementById('hero-carousel-dots');
  const prevBtn = document.getElementById('carousel-prev');
  const nextBtn = document.getElementById('carousel-next');

  if (!root || !viewport || !dotsEl) {
    return { setSlides() {} };
  }

  let slides = [];
  let activeIndex = 0;
  let timerId = null;
  let isPaused = false;
  let touchStartX = null;
  let touchStartY = null;

  const INTERVAL_MS = 5800;
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  function clearTimer() {
    if (timerId) {
      window.clearInterval(timerId);
      timerId = null;
    }
  }

  function startTimer() {
    clearTimer();
    if (reducedMotionQuery.matches || slides.length <= 1 || isPaused || document.hidden) return;
    timerId = window.setInterval(() => {
      goTo((activeIndex + 1) % slides.length);
    }, INTERVAL_MS);
  }

  function setPaused(paused) {
    isPaused = paused;
    root.classList.toggle('is-paused', paused);
    if (paused) clearTimer();
    else startTimer();
  }

  function goTo(index) {
    if (!slides.length) return;
    activeIndex = (index + slides.length) % slides.length;

    const slideEls = viewport.querySelectorAll('.carousel-slide');
    slideEls.forEach((el, idx) => {
      const active = idx === activeIndex;
      el.classList.toggle('is-active', active);
      el.setAttribute('aria-hidden', String(!active));
    });

    const dotBtns = dotsEl.querySelectorAll('.carousel-dot');
    dotBtns.forEach((btn, idx) => {
      const active = idx === activeIndex;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
      // Restart progress animation cleanly on active dot
      const fill = btn.querySelector('.carousel-dot-fill');
      if (fill && active) {
        fill.style.animation = 'none';
        void fill.offsetWidth;
        fill.style.animation = '';
      }
    });
  }

  function render() {
    viewport.innerHTML = slides
      .map((slide, idx) => {
        const isFirst = idx === 0;
        const isActive = idx === activeIndex;
        return `
          <article class="carousel-slide ${isActive ? 'is-active' : ''}" aria-hidden="${!isActive}">
            <img
              src="./assets/images/${slide.image}.jpg"
              alt="${slide.alt}"
              width="1344"
              height="756"
              ${isFirst ? 'fetchpriority="high"' : ''}
              decoding="async"
            />
            <div class="carousel-slide-scrim" aria-hidden="true"></div>
            <div class="carousel-slide-caption">
              <div class="carousel-caption-copy">
                <span class="carousel-badge">${slide.badge}</span>
                <h3>${slide.title}</h3>
                <p>${slide.desc}</p>
              </div>
              <a href="${slide.href || '#services'}" class="btn btn-primary carousel-slide-cta">
                ${slide.cta}
              </a>
            </div>
          </article>
        `;
      })
      .join('');

    dotsEl.innerHTML = slides
      .map(
        (slide, idx) => `
          <button
            type="button"
            class="carousel-dot ${idx === activeIndex ? 'is-active' : ''}"
            role="tab"
            aria-selected="${idx === activeIndex}"
            aria-label="${slide.badge}"
            data-slide-idx="${idx}"
          >
            <span class="carousel-dot-fill"></span>
          </button>
        `,
      )
      .join('');

    dotsEl.querySelectorAll('.carousel-dot').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-slide-idx'));
        goTo(idx);
        startTimer();
      });
    });

    startTimer();
  }

  prevBtn?.addEventListener('click', () => {
    const isRtl = document.documentElement.dir === 'rtl';
    goTo(isRtl ? activeIndex + 1 : activeIndex - 1);
    startTimer();
  });

  nextBtn?.addEventListener('click', () => {
    const isRtl = document.documentElement.dir === 'rtl';
    goTo(isRtl ? activeIndex - 1 : activeIndex + 1);
    startTimer();
  });

  root.addEventListener('mouseenter', () => setPaused(true));
  root.addEventListener('mouseleave', () => setPaused(false));
  root.addEventListener('focusin', () => setPaused(true));
  root.addEventListener('focusout', () => setPaused(false));

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearTimer();
    else startTimer();
  });

  // Touch swipe on mobile
  viewport.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length !== 1) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    },
    { passive: true },
  );

  viewport.addEventListener(
    'touchend',
    (e) => {
      if (touchStartX === null || !e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      touchStartX = null;
      touchStartY = null;

      if (Math.abs(dx) < 38 || Math.abs(dx) < Math.abs(dy)) return;
      const isRtl = document.documentElement.dir === 'rtl';
      if (dx < 0) {
        goTo(isRtl ? activeIndex - 1 : activeIndex + 1);
      } else {
        goTo(isRtl ? activeIndex + 1 : activeIndex - 1);
      }
      startTimer();
    },
    { passive: true },
  );

  return {
    setSlides(nextSlides, labels = {}) {
      slides = Array.isArray(nextSlides) ? nextSlides : [];
      if (activeIndex >= slides.length) activeIndex = 0;
      if (prevBtn && labels.prev) prevBtn.setAttribute('aria-label', labels.prev);
      if (nextBtn && labels.next) nextBtn.setAttribute('aria-label', labels.next);
      render();
    },
  };
}
