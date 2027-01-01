#!/usr/bin/env node
/**
 * HooshYar AI — Automated Daily Article Publisher
 * Usage: node scripts/publish-post.mjs <path-to-post.json>
 *
 * Automatically:
 * 1. Optimizes sourceImage into public/assets/blog/<slug>.webp & .jpg (OG)
 * 2. Generates SEO/GEO-optimized static HTML article at public/posts/<slug>.html
 * 3. Updates public/data/posts.json (newest first)
 * 4. Syncs public/sitemap.xml with blog.html and all published posts
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const BLOG_IMG_DIR = path.join(PUBLIC_DIR, 'assets', 'blog');
const POSTS_DIR = path.join(PUBLIC_DIR, 'posts');
const DATA_FILE = path.join(PUBLIC_DIR, 'data', 'posts.json');
const SITEMAP_FILE = path.join(PUBLIC_DIR, 'sitemap.xml');

const SITE_BASE = 'https://hooshyar-ai.pages.dev';

function escapeHtml(str = '') {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function optimizeCoverImage(sourcePath, slug) {
  fs.mkdirSync(BLOG_IMG_DIR, { recursive: true });
  const webpOut = path.join(BLOG_IMG_DIR, `${slug}.webp`);
  const jpgOut = path.join(BLOG_IMG_DIR, `${slug}.jpg`);

  const pyScript = `
from PIL import Image, ImageOps
import sys
src, webp_out, jpg_out = sys.argv[1], sys.argv[2], sys.argv[3]
im = Image.open(src).convert('RGB')
im_web = ImageOps.fit(im, (1400, 788), Image.Resampling.LANCZOS)
im_web.save(webp_out, 'WEBP', quality=84, method=6)
im_og = ImageOps.fit(im, (1200, 675), Image.Resampling.LANCZOS)
im_og.save(jpg_out, 'JPEG', quality=84, optimize=True)
`;
  execFileSync('python3', ['-c', pyScript, sourcePath, webpOut, jpgOut], { stdio: 'inherit' });
  return {
    image: `assets/blog/${slug}.webp`,
    ogImage: `assets/blog/${slug}.jpg`,
  };
}

function buildArticleHtml(post) {
  const canonical = `${SITE_BASE}/posts/${encodeURIComponent(post.slug)}`;
  const ogImgAbs = `${SITE_BASE}/${post.ogImage}`;

  const sectionsHtml = (post.sections || [])
    .map((sec) => {
      const heading = sec.heading ? `<h2>${escapeHtml(sec.heading)}</h2>` : '';
      const paras = (sec.paragraphs || []).map((p) => `<p>${escapeHtml(p)}</p>`).join('\n        ');
      const bullets =
        Array.isArray(sec.bullets) && sec.bullets.length
          ? `<ul>\n          ${sec.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('\n          ')}\n        </ul>`
          : '';
      return `${heading}\n        ${paras}\n        ${bullets}`.trim();
    })
    .join('\n\n        ');

  const tipHtml = post.proTip
    ? `<div class="article-tip"><strong>💡 نکته کاربردی مصطفی امیری:</strong> ${escapeHtml(post.proTip)}</div>`
    : '';

  const tagsHtml = (post.tags || [])
    .map((t) => `<span class="tag-chip">#${escapeHtml(t)}</span>`)
    .join('\n          ');

  const relatedBtn = post.relatedLink?.url
    ? `<a href="${escapeHtml(post.relatedLink.url)}" ${post.relatedLink.url.startsWith('http') ? 'target="_blank" rel="noopener noreferrer"' : ''} class="btn-spatial">${escapeHtml(post.relatedLink.label)}</a>`
    : '';

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BlogPosting',
        headline: post.title,
        description: post.excerpt,
        image: ogImgAbs,
        datePublished: post.publishedAt,
        dateModified: post.publishedAt,
        inLanguage: 'fa-IR',
        mainEntityOfPage: { '@type': 'WebPage', '@id': canonical },
        author: {
          '@type': 'Person',
          name: 'مصطفی امیری',
          alternateName: ['Mostafa Amiri', 'مصطفی امیری هوش مصنوعی', 'musioamiri', 'musioamirii', 'mostafa.amirii'],
          url: `${SITE_BASE}/about`,
          sameAs: [
            'https://www.youtube.com/@mostafa.amirii',
            'https://www.aparat.com/musioamirii',
            'https://www.instagram.com/musioamiri',
            'https://t.me/hoshyar_helpbot',
          ],
        },
        publisher: {
          '@type': 'Organization',
          name: 'هوشیار سازمانی',
          alternateName: ['هوش‌یار سازمانی', 'HooshYar AI'],
          logo: {
            '@type': 'ImageObject',
            url: `${SITE_BASE}/assets/images/bot-avatar.jpg`,
          },
        },
        keywords: (post.tags || []).join(', '),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'خانه', item: `${SITE_BASE}/` },
          { '@type': 'ListItem', position: 2, name: 'مجله و مقاله‌ها', item: `${SITE_BASE}/blog` },
          { '@type': 'ListItem', position: 3, name: post.title, item: canonical },
        ],
      },
    ],
  };

  return `<!DOCTYPE html>
<html lang="fa" dir="rtl" data-theme="light">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(post.title)} | مجله هوش‌یار سازمانی</title>
    <meta name="description" content="${escapeHtml(post.excerpt)}" />
    <meta name="author" content="مصطفی امیری | Mostafa Amiri" />
    <meta name="google-site-verification" content="frhyw5ysXvqKkqQG8YpzVVJHGsi8UUFx4MWMg0me3Y8" />
    <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />
    <link rel="canonical" href="${canonical}" />
    <script src="../js/preferred-domain.js" async></script>
    <meta property="og:type" content="article" />
    <meta property="og:locale" content="fa_IR" />
    <meta property="og:site_name" content="هوش‌یار سازمانی | HooshYar AI" />
    <meta property="og:title" content="${escapeHtml(post.title)}" />
    <meta property="og:description" content="${escapeHtml(post.excerpt)}" />
    <meta property="og:url" content="${canonical}" />
    <meta property="og:image" content="${ogImgAbs}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(post.title)}" />
    <meta name="twitter:description" content="${escapeHtml(post.excerpt)}" />
    <meta name="twitter:image" content="${ogImgAbs}" />
    <meta name="theme-color" content="#F6F5FA" />
    <link rel="icon" type="image/svg+xml" href="../assets/favicon.svg" />
    <link rel="preload" href="../assets/fonts/Estedad-FD-VF.woff2" as="font" type="font/woff2" crossorigin />
    <link rel="stylesheet" href="../assets/blog.css" />
    <script
      defer
      src="https://static.cloudflareinsights.com/beacon.min.js"
      data-cf-beacon='{"token": "d7f28c5b3fc64f3d9cc4ddb882f5e691"}'
    ></script>
    <script type="application/ld+json">
      ${JSON.stringify(jsonLd, null, 2)}
    </script>
  </head>
  <body>
    <header class="blog-header">
      <div class="container header-inner">
        <a href="../" class="brand-link">
          <span class="brand-orb" aria-hidden="true"></span>
          <span class="brand-title">هوش‌یار سازمانی</span>
        </a>

        <nav class="top-nav" aria-label="ناوبری اصلی">
          <a href="../">خانه</a>
          <a href="../shop.html">فروشگاه AI</a>
          <a href="../ai-advisor.html">مشاور هوشمند شغل</a>
          <a href="../cases.html">نمونه‌کارها</a>
          <a href="../pricing.html">تعرفه‌ها</a>
          <a href="../blog.html" class="is-active">مجله</a>
        </nav>

        <div class="header-actions">
          <button type="button" class="icon-btn" id="theme-toggle" aria-label="تغییر حالت روشن و تاریک" title="حالت روز / شب">
            <svg class="icon-moon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
            <svg class="icon-sun" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
            </svg>
          </button>
          <a href="../contact.html" class="btn-neon">مشاوره رایگان</a>
          <button type="button" class="icon-btn studio-menu-btn" id="site-menu-btn" aria-expanded="false" aria-controls="site-drawer" aria-label="باز کردن منو">
            <svg class="menu-bars" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" aria-hidden="true">
              <line x1="4" y1="7" x2="20" y2="7" />
              <line x1="4" y1="12" x2="20" y2="12" />
              <line x1="4" y1="17" x2="20" y2="17" />
            </svg>
            <svg class="menu-x" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" aria-hidden="true">
              <line x1="6" y1="6" x2="18" y2="18" />
              <line x1="18" y1="6" x2="6" y2="18" />
            </svg>
          </button>
        </div>
      </div>
      <nav class="studio-drawer" id="site-drawer" hidden aria-label="منوی کامل صفحات سایت">
        <div class="container studio-drawer-inner">
          <div class="studio-drawer-grid">
            <a href="../">🏠 خانه</a>
            <a href="../shop.html">🛒 فروشگاه ابزارهای AI</a>
            <a href="../ai-advisor.html">✨ مشاور هوشمند شغل</a>
            <a href="../cases.html">📁 نمونه‌کارها (جت اکانت)</a>
            <a href="../service.html?id=automation">⚙️ خدمات اتوماسیون</a>
            <a href="../pricing.html">💎 تعرفه‌ها</a>
            <a href="../blog.html" class="is-active">📰 مجله و مقاله‌ها</a>
            <a href="../live-demo.html">🎙️ تست زنده هوش‌آوا</a>
            <a href="../contact.html">💬 مشاوره رایگان</a>
            <a href="https://t.me/hoshyar_helpbot" target="_blank" rel="noopener noreferrer">✈️ ربات تلگرام @hoshyar_helpbot</a>
          </div>
        </div>
      </nav>
    </header>

    <main class="article-wrap">
      <a href="../blog.html" class="back-link">→ بازگشت به همه مقاله‌ها و پست‌ها</a>

      <header class="article-header">
        <div class="post-meta-row">
          <span class="cat-badge">${escapeHtml(post.category)}</span>
          <span>${escapeHtml(post.persianDate)}</span>
          <span>· ${escapeHtml(String(post.readMinutes || 4))} دقیقه مطالعه</span>
          <span>· مصطفی امیری</span>
        </div>
        <h1>${escapeHtml(post.title)}</h1>
      </header>

      <img class="article-cover" src="../${escapeHtml(post.image)}" alt="${escapeHtml(post.title)}" />

      <article class="article-body">
        ${sectionsHtml}

        ${tipHtml}

        <div class="article-tags">
          ${tagsHtml}
        </div>
      </article>

      <section class="cta-band">
        <div>
          <h3>این راهکار رو برای کسب‌وکار خودت اجرا کنیم؟</h3>
          <p>
            ساخت اتوماسیون و پنل مدیریتی تلگرام در هوش‌یار سازمانی از ۱۸ میلیون تومان شروع می‌شه. یه گپ رایگان بزنیم یا مستقیم تو ربات تلگرام پیام بده.
          </p>
        </div>
        <div class="cta-actions">
          <a href="../contact.html" class="btn-neon">رزرو مشاوره رایگان</a>
          <a href="https://t.me/hoshyar_helpbot" target="_blank" rel="noopener noreferrer" class="btn-spatial">
            ربات تلگرام @hoshyar_helpbot ↗
          </a>
          ${relatedBtn}
        </div>
      </section>
    </main>

    <footer class="blog-footer">
      <div class="container footer-inner">
        <span>© ۱۴۰۵ هوش‌یار سازمانی — مصطفی امیری</span>
        <div class="footer-links">
          <a href="../">خانه</a>
          <a href="../shop.html">فروشگاه AI</a>
          <a href="../ai-advisor.html">مشاور هوشمند شغل</a>
          <a href="../blog.html">مقاله‌ها</a>
          <a href="https://www.youtube.com/@mostafa.amirii" target="_blank" rel="noopener noreferrer me">YouTube</a>
          <a href="https://www.instagram.com/musioamiri" target="_blank" rel="noopener noreferrer me">Instagram</a>
          <a href="https://t.me/hoshyar_helpbot" target="_blank" rel="noopener noreferrer me">Telegram</a>
        </div>
      </div>
    </footer>

    <script>
      (function () {
        var key = 'b2b_landing_theme';
        var saved = localStorage.getItem(key);
        document.documentElement.setAttribute('data-theme', saved === 'dark' ? 'dark' : 'light');
        var btn = document.getElementById('theme-toggle');
        if (btn) {
          btn.addEventListener('click', function () {
            var next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
            document.documentElement.setAttribute('data-theme', next);
            localStorage.setItem(key, next);
          });
        }
        var mBtn = document.getElementById('site-menu-btn');
        var mDrawer = document.getElementById('site-drawer');
        if (mBtn && mDrawer) {
          var setOpen = function (open) {
            mBtn.setAttribute('aria-expanded', String(open));
            mDrawer.hidden = !open;
          };
          mBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            setOpen(mDrawer.hidden);
          });
          document.addEventListener('click', function (e) {
            if (!mDrawer.hidden && !mDrawer.contains(e.target) && !mBtn.contains(e.target)) setOpen(false);
          });
          document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && !mDrawer.hidden) setOpen(false);
          });
        }
        var host = window.location.hostname || '';
        if (host === 'localhost' || host === '127.0.0.1' || host === '') return;
        fetch('https://hooshyar-telegram-bot.mostafahz1392.workers.dev/api/track', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ page: 'post:${escapeHtml(post.slug)}' }),
          keepalive: true,
        }).catch(function () {});
      })();
    </script>
  </body>
</html>
`;
}

function updateSitemap(posts) {
  const today = new Date().toISOString().slice(0, 10);
  const existing = fs.existsSync(SITEMAP_FILE) ? fs.readFileSync(SITEMAP_FILE, 'utf8') : '';
  const dates = new Map([...existing.matchAll(/<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>/g)].map(m => [m[1], m[2]]));
  const staticUrls = [
    { loc: `${SITE_BASE}/`, freq: 'weekly', prio: '1.0' },
    { loc: `${SITE_BASE}/about`, freq: 'monthly', prio: '0.98' },
    { loc: `${SITE_BASE}/shop`, freq: 'daily', prio: '0.98' },
    { loc: `${SITE_BASE}/ai-advisor`, freq: 'weekly', prio: '0.96' },
    { loc: `${SITE_BASE}/blog`, freq: 'daily', prio: '0.95' },
    { loc: `${SITE_BASE}/live-demo`, freq: 'weekly', prio: '0.95' },
    { loc: `${SITE_BASE}/pricing`, freq: 'weekly', prio: '0.90' },
    { loc: `${SITE_BASE}/cases`, freq: 'weekly', prio: '0.85' },
    { loc: `${SITE_BASE}/contact`, freq: 'monthly', prio: '0.85' },
    { loc: `${SITE_BASE}/service?id=automation`, freq: 'monthly', prio: '0.85' },
    { loc: `${SITE_BASE}/service?id=ai-management`, freq: 'monthly', prio: '0.85' },
    { loc: `${SITE_BASE}/service?id=ai-academy`, freq: 'monthly', prio: '0.80' },
    { loc: `${SITE_BASE}/service?id=content-studio`, freq: 'monthly', prio: '0.80' },
    { loc: `${SITE_BASE}/service?id=videography`, freq: 'monthly', prio: '0.80' },
    { loc: `${SITE_BASE}/service?id=ai-creation`, freq: 'monthly', prio: '0.80' },
  ];

  const postUrls = posts.map((p) => ({
    loc: `${SITE_BASE}/posts/${encodeURIComponent(p.slug)}`,
    lastmod: (p.publishedAt || today).slice(0, 10),
    freq: 'monthly',
    prio: '0.85',
  }));

  const entries = [
    ...staticUrls.map(
      (u) => `  <url>\n    <loc>${u.loc}</loc>\n    <lastmod>${u.loc === SITE_BASE + "/blog" ? today : dates.get(u.loc) || today}</lastmod>\n    <changefreq>${u.freq}</changefreq>\n    <priority>${u.prio}</priority>\n  </url>`
    ),
    ...postUrls.map(
      (u) => `  <url>\n    <loc>${u.loc}</loc>\n    <lastmod>${u.lastmod}</lastmod>\n    <changefreq>${u.freq}</changefreq>\n    <priority>${u.prio}</priority>\n  </url>`
    ),
  ].join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
  fs.writeFileSync(SITEMAP_FILE, xml, 'utf8');
}

function main() {
  const inputPath = process.argv[2];
  if (!inputPath) {
    console.error('Usage: node scripts/publish-post.mjs <post-json-path>');
    process.exit(1);
  }

  const raw = JSON.parse(fs.readFileSync(inputPath, 'utf8'));
  const slug = String(raw.slug || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');

  if (!slug || !raw.title || !raw.excerpt) {
    throw new Error('Post JSON must include valid slug, title, and excerpt.');
  }

  let image = raw.image || '';
  let ogImage = raw.ogImage || '';

  if (raw.sourceImage) {
    const out = optimizeCoverImage(raw.sourceImage, slug);
    image = out.image;
    ogImage = out.ogImage;
  }

  if (!image) {
    throw new Error('Post JSON must include sourceImage (or existing image path).');
  }
  if (!ogImage) ogImage = image.replace(/\.webp$/i, '.jpg');

  const post = {
    slug,
    title: raw.title.trim(),
    excerpt: raw.excerpt.trim(),
    category: (raw.category || 'هوش مصنوعی و اتوماسیون').trim(),
    persianDate: (raw.persianDate || 'دی ۱۴۰۵').trim(),
    publishedAt: raw.publishedAt || new Date().toISOString(),
    readMinutes: Number(raw.readMinutes) || 4,
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    image,
    ogImage,
    relatedLink: raw.relatedLink || null,
    sections: Array.isArray(raw.sections) ? raw.sections : [],
    proTip: raw.proTip || '',
  };

  fs.mkdirSync(POSTS_DIR, { recursive: true });
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });

  // Write standalone SEO article HTML
  const articlePath = path.join(POSTS_DIR, `${slug}.html`);
  fs.writeFileSync(articlePath, buildArticleHtml(post), 'utf8');

  // Update public/data/posts.json index (summary metadata only, newest first)
  let existing = [];
  if (fs.existsSync(DATA_FILE)) {
    try {
      existing = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    } catch {
      existing = [];
    }
  }

  const indexEntry = {
    slug: post.slug,
    title: post.title,
    excerpt: post.excerpt,
    category: post.category,
    persianDate: post.persianDate,
    publishedAt: post.publishedAt,
    readMinutes: post.readMinutes,
    tags: post.tags,
    image: post.image,
    ogImage: post.ogImage,
  };

  const merged = [indexEntry, ...existing.filter((p) => p.slug !== post.slug)].sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );

  fs.writeFileSync(DATA_FILE, JSON.stringify(merged, null, 2) + '\n', 'utf8');
  updateSitemap(merged);

  console.log(`PUBLISHED_OK ${SITE_BASE}/posts/${slug}`);
}

main();
