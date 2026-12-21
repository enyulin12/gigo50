// The page speaks Chinese and English. What stands on it is written in index.html: the Chinese as it is, and the
// English beside it, in data-en (in data-en-label what only a screen reader says). The few words app.js needs of its
// own are given there in both, t('中文', 'English'). Only the owner's table stays Chinese.
// Which of the two it is was decided in the head of index.html, before anything was drawn, and stands in <html lang>.
const root = document.documentElement, SITE = new URL('../', import.meta.url), LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const words = [...document.querySelectorAll('[data-en]')].map(e => [e, e.innerHTML, e.dataset.en]);
const labels = [...document.querySelectorAll('[data-en-label]')].map(e => [e, e.getAttribute('aria-label'), e.dataset.enLabel]);
const other = document.querySelector('#lang');

export const isEn = () => root.lang === 'en';
export const t = (zh, en) => (isEn() ? en : zh);

export function speak(en, asked) {
  root.lang = en ? 'en' : 'zh-Hant'; document.title = t('智高意見箱', 'Gigo idea box');
  for (const [e, zh, x] of words) e.innerHTML = en ? x : zh;
  for (const [e, zh, x] of labels) e.setAttribute('aria-label', en ? x : zh);
  other.textContent = en ? '中文' : 'English'; other.lang = en ? 'zh-Hant' : 'en'; other.href = new URL(en ? '?lang=zh' : 'en/', SITE);
  // The address says the language too, so the page can be sent on, or opened again, just as it is. The English one has
  // an address of its own, …/en/: a small page that only leads here, but whose card (in LINE, on Facebook) is English
  if (window.claude || !(en || asked)) return;
  const q = new URLSearchParams(location.search); q.delete('lang'); if (LOCAL && q.toString()) return;      // (a test keeps its own words)
  try { history.replaceState(history.state, '', new URL((en ? 'en/' : '?lang=zh') + location.hash, SITE)); } catch (e) { /* fine without */ }
}
