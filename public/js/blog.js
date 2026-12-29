const WORKER_BASE_URL = 'https://hooshyar-telegram-bot.mostafahz1392.workers.dev';

// Sync Light/Dark theme with rest of HooshYar Studio
(function initTheme() {
  const key = 'b2b_landing_theme';
  const saved = localStorage.getItem(key);
  document.documentElement.setAttribute('data-theme', saved === 'dark' ? 'dark' : 'light');
  document.getElementById('theme-toggle')?.addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem(key, next);
  });
  const mBtn = document.getElementById('site-menu-btn');
  const mDrawer = document.getElementById('site-drawer');
  if (mBtn && mDrawer) {
    const setOpen = (open) => {
      mBtn.setAttribute('aria-expanded', String(open));
      mDrawer.hidden = !open;
    };
    mBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      setOpen(mDrawer.hidden);
    });
    document.addEventListener('click', (e) => {
      if (!mDrawer.hidden && !mDrawer.contains(e.target) && !mBtn.contains(e.target)) setOpen(false);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !mDrawer.hidden) setOpen(false);
    });
  }
})();

// Track blog page visit in Telegram /stats
(function trackBlogView() {
  const host = window.location.hostname || '';
  if (host === 'localhost' || host === '127.0.0.1' || host === '') return;
  fetch(`${WORKER_BASE_URL}/api/track`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ page: 'blog' }),
    keepalive: true,
  }).catch(() => {});
})();

const featuredSlot = document.getElementById('featured-slot');
const postsGrid = document.getElementById('posts-grid');
const categoryPills = document.getElementById('category-pills');
const searchInput = document.getElementById('blog-search');
const emptyState = document.getElementById('empty-state');

let allPosts = [];
let activeCategory = 'همه مطالب';
let searchTerm = '';

function escapeHtml(str = '') {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function renderCategories() {
  const cats = ['همه مطالب', ...new Set(allPosts.map((p) => p.category).filter(Boolean))];
  categoryPills.innerHTML = '';
  cats.forEach((cat) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `cat-pill${cat === activeCategory ? ' is-active' : ''}`;
    btn.textContent = cat;
    btn.addEventListener('click', () => {
      activeCategory = cat;
      renderCategories();
      renderPosts();
    });
    categoryPills.appendChild(btn);
  });
}

function renderPosts() {
  const q = searchTerm.trim().toLowerCase();
  const filtered = allPosts.filter((p) => {
    const catOk = activeCategory === 'همه مطالب' || p.category === activeCategory;
    if (!catOk) return false;
    if (!q) return true;
    const haystack = [p.title, p.excerpt, p.category, ...(p.tags || [])].join(' ').toLowerCase();
    return haystack.includes(q);
  });

  featuredSlot.innerHTML = '';
  postsGrid.innerHTML = '';

  if (filtered.length === 0) {
    emptyState.hidden = false;
    return;
  }
  emptyState.hidden = true;

  // Show first matching post as Featured Spotlight when viewing unfiltered or multiple results
  const [heroPost, ...restPosts] = filtered;
  const heroHref = `./posts/${encodeURIComponent(heroPost.slug)}.html`;

  featuredSlot.innerHTML = `
    <article class="featured-card">
      <a href="${heroHref}" class="featured-media">
        <img src="./${escapeHtml(heroPost.image)}" alt="${escapeHtml(heroPost.title)}" loading="eager" />
      </a>
      <div class="featured-body">
        <div class="post-meta-row">
          <span class="cat-badge">${escapeHtml(heroPost.category)}</span>
          <span>${escapeHtml(heroPost.persianDate)}</span>
          <span>· ${escapeHtml(String(heroPost.readMinutes || 4))} دقیقه مطالعه</span>
        </div>
        <h2>${escapeHtml(heroPost.title)}</h2>
        <p>${escapeHtml(heroPost.excerpt)}</p>
        <div style="margin-top:0.35rem;display:flex;gap:0.6rem;flex-wrap:wrap;">
          <a href="${heroHref}" class="btn-neon">مطالعه کامل مقاله ←</a>
        </div>
      </div>
    </article>
  `;

  restPosts.forEach((post) => {
    const href = `./posts/${encodeURIComponent(post.slug)}.html`;
    const card = document.createElement('a');
    card.href = href;
    card.className = 'post-card';
    card.innerHTML = `
      <img class="post-card-img" src="./${escapeHtml(post.image)}" alt="${escapeHtml(post.title)}" loading="lazy" />
      <div class="post-card-body">
        <div class="post-meta-row">
          <span class="cat-badge">${escapeHtml(post.category)}</span>
          <span>${escapeHtml(post.persianDate)}</span>
        </div>
        <h3>${escapeHtml(post.title)}</h3>
        <p>${escapeHtml(post.excerpt)}</p>
        <div class="post-card-foot">
          <span>مطالعه مقاله ←</span>
          <span>${escapeHtml(String(post.readMinutes || 4))} دقیقه</span>
        </div>
      </div>
    `;
    postsGrid.appendChild(card);
  });
}

async function init() {
  try {
    const res = await fetch('./data/posts.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    allPosts = Array.isArray(data) ? data : [];
    renderCategories();
    renderPosts();
  } catch (err) {
    console.error('Failed to load blog posts:', err);
    emptyState.textContent = 'در حال بارگذاری مقاله‌ها... لطفاً صفحه را رفرش کنید.';
    emptyState.hidden = false;
  }
}

searchInput?.addEventListener('input', (e) => {
  searchTerm = e.target.value || '';
  renderPosts();
});

init();
