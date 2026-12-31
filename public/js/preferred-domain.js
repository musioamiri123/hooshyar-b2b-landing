// Keep the GitHub Pages copy usable when Cloudflare Pages is unreachable.
(() => {
  if (!location.hostname.endsWith('.github.io') || window.top !== window) return;
  const canonicalEl = document.querySelector('link[rel="canonical"]');
  if (!canonicalEl || !canonicalEl.href) return;
  let target;
  try {
    target = new URL(canonicalEl.href);
  } catch {
    return;
  }
  if (target.origin !== 'https://hooshyar-ai.pages.dev') return;
  const original = location.href;
  const controller = new AbortController();
  const cancel = () => controller.abort();
  const timer = setTimeout(cancel, 2500);
  // Avoid interrupting someone who has already started using the backup.
  const events = ['pointerdown', 'keydown', 'pagehide', 'scroll'];
  for (const event of events) window.addEventListener(event, cancel);
  fetch(target, { method: 'HEAD', signal: controller.signal, referrerPolicy: 'no-referrer' })
    .then((response) => {
      if (!response.ok || controller.signal.aborted || location.href !== original) return;
      target.search = location.search;
      target.hash = location.hash;
      location.replace(target.href);
    })
    .catch(() => {}) // Stay on the backup on timeout or network failure.
    .finally(() => {
      clearTimeout(timer);
      for (const event of events) window.removeEventListener(event, cancel);
    });
})();
