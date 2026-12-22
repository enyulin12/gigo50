// Where the opinions go. Two ways, chosen by where the page is opened:
//  - inside claude.ai (the preview): the page's own store. Everyone keeps one record of their own,
//    wishes/<their id>, with a list of what they sent; only the owner and editors can read the others'.
//  - on a public site: BOX.endpoint, the address of a small Google Apps Script that adds one row to a Google
//    Sheet (see the script file that comes with the page). Leave it empty until there is one.
// What is kept of an opinion is only this: when it was sent, what it says, and the colour that was chosen.
export const BOX = { endpoint: 'https://script.google.com/macros/s/AKfycby7MZox34TdsRr8E3JYwqqC-q93xaJLGZlpFNG_o9ywLqqR-UFghqngCC4aNverI7uI/exec' };

const wait = s => new Promise(r => setTimeout(r, s * 1000));
const within = (p, s, v) => Promise.race([p, wait(s).then(() => v)]);
const LATE = Symbol('late');

// how: 'db', 'web' or 'none' (then nothing can be kept, and the page says so before anyone starts to write)
export function openStore() {
  const S = { how: 'none', ready: null, canSave: false, canRead: false, save: async () => { throw new Error('none'); }, watch: null };
  S.ready = (async () => {
    // (a copy on one's own computer, for a test, never writes into the real sheet)
    const web = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? new URLSearchParams(location.search).get('box') || '' : BOX.endpoint;
    if (web) {
      S.how = 'web'; S.canSave = true;
      // (sent as plain text, so the browser needs no extra permission from Google first)
      S.save = async w => {
        const c = new AbortController(), stop = setTimeout(() => c.abort(), 20000);
        try {
          const r = await fetch(web, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(w), signal: c.signal });
          const a = await r.json(); if (!a || a.ok !== true) throw new Error((a && a.error) || 'refused');
        } finally { clearTimeout(stop); }
      };
      return S;
    }
    if (!window.claude || !window.claude.use) return S;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]); if (!db || !user) return S;
    const [id, may, edit] = await Promise.all([user.id(), user.can('data.write'), user.canEdit()]); if (!id) return S;
    S.how = 'db'; S.canRead = !!edit; S.canSave = edit || may !== false;        // (null: not told; then the store itself decides)
    const mine = db.doc('wishes/' + id); let line = Promise.resolve();
    // one at a time: read what this person has sent so far, add the new one, and write it back
    const put = async w => {
      const go = async () => {
        const s = await mine.get(); if (s.metadata && s.metadata.fromCache && !s.exists) throw Object.assign(new Error('not confirmed'), { code: 'unavailable' });
        const items = s.exists && Array.isArray(s.data().items) ? s.data().items : [];
        if (items.some(i => i.n === w.n)) return;                                 // (this very one is in already: a retry after a lost answer)
        await mine.set({ items: [...items, w] });
      };
      try { await go(); } catch (e) { if (!e || (e.code !== 'unavailable' && e.code !== 'resource_exhausted')) throw e; await wait(0.6 + Math.random()); await go(); }
    };
    S.save = w => { const p = line.then(() => put(w)); line = p.catch(() => {}); return p.catch(e => { if (e && e.code === 'invalid_argument') S.canSave = false; throw e; }); };
    // for the owner: every opinion there is, newest first, and again whenever one comes in
    if (S.canRead) S.watch = (next, bad) => db.collection('wishes').limit(1000).onSnapshot(s => next(s.docs.flatMap(d => ((d.data() || {}).items || []).filter(i => i && typeof i.text === 'string')).sort((a, b) => (b.t || 0) - (a.t || 0)), !!s.metadata.fromCache), bad);
    return S;
  })().catch(() => S);
  return S;
}
// waits for the store, but no longer than s seconds
export const settled = async (S, s) => (await within(S.ready, s, LATE)) !== LATE;
