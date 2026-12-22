// The 智高 opinion box. It begins where the film ends (the finished "50"), and goes in five steps:
//   home: 你有什麼想對智高說的？   pick: a colour for your block   write: on the blank side of it
//   ready: it is a key now         sent: it went into the "50" and opened a door: behind it is the 51st year, and
//                                        there 智高 says thank you
// It speaks Chinese or English (lang.js): t('…', '…') is the one or the other.
// stage.js draws the picture and tells how long each move takes; this file is everything around it.
import { COLORS, START, FACE, inkOn, inkIn, hollow, glowAt } from './colors.js';
import { openStore, settled } from './store.js';
import { t, isEn, speak } from './lang.js';
import * as sound from './sound.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const app = $('#app'), body = document.body, ta = $('#ta'), ask = $('#ask'), face = $('#face'), below = $('#below'), foot = $('#foot'), mark = $('#mark'), mirror = $('#mirror');
const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), TEST = new URLSearchParams(LOCAL ? location.search : ''), MAX = 200, KEY = 'gigo50wish.draft';
const still = matchMedia('(prefers-reduced-motion: reduce)').matches || TEST.has('still'), coarse = TEST.has('touch') || TEST.has('mouse') ? { matches: TEST.has('touch') } : matchMedia('(pointer: coarse)');
// (a text may be 200 Chinese signs long. A Latin letter is about half as wide, and counts half)
const chars = s => [...s], wide = c => (c < '\u2e80' ? 0.5 : 1), size = s => chars(s).reduce((n, c) => n + wide(c), 0), cut = s => { let n = 0; return chars(s).filter(c => (n += wide(c)) <= MAX).join(''); };
const newId = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

let stage = null, step = 'load', busy = true, text = '', ci = START, wid = newId(), typing = false, G = null;
const S = openStore();

// ---- what is on the screen
const panels = $$('.panel');
const open = (name, how = 'on') => { for (const p of panels) { p.classList.remove('on', 'near'); if (p.id === 'p-' + name) p.classList.add(how); } };
function enter(name) {
  step = name; body.dataset.step = name; $('#back').hidden = !['pick', 'write', 'ready'].includes(name); app.scrollTop = 0; window.scrollTo(0, 0); if (name !== 'write') brow();
}
const say = s => { $('#say').textContent = s; };
const done = name => { busy = false; const f = early; early = null; if (f) return f(); const h = $(`#p-${name} h1, #p-${name} h2`); if (h && !coarse.matches) h.focus({ preventScroll: true }); };
// the buttons can be seen a moment before the block has come to rest: a press in that moment is kept, and done right after
let early = null; const press = f => () => { if (busy && $('.panel.on')) early = f; else f(); };
// what is being written is kept on this device until it is sent, so a closed page or a lost line costs nothing
let kt = 0; const keep = () => { clearTimeout(kt); kt = setTimeout(() => { try { if (text.trim()) localStorage.setItem(KEY, JSON.stringify({ text, ci })); else localStorage.removeItem(KEY); } catch (e) { /* no memory here */ } }, 300); };

// ---- the keyboard of a phone. Until you tap to write, nothing makes room for it: the block fills the screen and the
// button stands at its foot. With the tap the whole picture goes up, at first as far as the keyboard reached last time
// (a phone tells its height only when it is already there), and then to the exact place
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), KEYS = 'gigo50wish.keys', keys = { seen: false, none: false, part: 0.56 };
try { keys.part = clamp(+localStorage.getItem(KEYS) || 0.56, 0.35, 0.75); } catch (e) { /* no memory here */ }
const writing = () => step === 'write' && document.activeElement === ta;
// some phones make the page itself shorter while the keyboard is open: the picture keeps the size it had
let base = null, held = 0;
function whole() {
  const W = app.clientWidth, keep = base && W === base.W && coarse.matches && (writing() || Date.now() < held);
  app.style.height = keep ? base.H + 'px' : ''; return keep ? base : (base = { W, H: app.clientHeight });
}
// from where to where the page can be seen above the keyboard, or null when nothing covers it
function seen(H) {
  if (!writing()) { keys.seen = keys.none = false; return null; }
  const vv = window.visualViewport, page = document.documentElement.clientHeight, ok = vv && vv.scale < 1.05, h = ok ? Math.min(vv.height, page) : page, t = ok ? vv.offsetTop : 0, up = H > base.W;
  if (h < H * 0.85) { keys.seen = true; if (up && coarse.matches && Math.abs(h / H - keys.part) > 0.005) { keys.part = h / H; try { localStorage.setItem(KEYS, keys.part.toFixed(3)); } catch (e) { /* fine without */ } } return { top: t, bottom: t + h }; }
  return keys.seen || keys.none || !coarse.matches ? null : { top: 0, bottom: H * (up ? keys.part : 0.45) };
}

// ---- the room each step leaves for the picture, and where the writing stands on the block
function layout() {
  const { W, H } = whole(); if (!W || !H) return;
  const top = mark.offsetTop + mark.offsetHeight, free = (p, t) => (p.offsetLeft > W * 0.3 ? { top: Math.min(t, 48), bottom: 12, left: 0, right: W - p.offsetLeft } : { top: t, bottom: H - p.offsetTop + Math.min(18, H * 0.02), left: 0, right: 0 });
  // writing: from the top of the screen the block reaches down to the button, with its hole whole; the button stands
  // where it stands in the other steps
  const low0 = H < 480, g = low0 ? 9 : Math.round(clamp(H * 0.027, 12, 24)), pill = $('#write-ok').offsetHeight, low = H - (parseFloat(getComputedStyle($('#p-pick')).paddingBottom) || 22) - below.offsetHeight - g;
  const F = Math.max(400, Math.min(W * 1.62, (low - Math.max(36, H * 0.11)) / 0.7232)), fs = Math.round(clamp(F * 0.031, 18, 24) * 2) / 2, gap = Math.round(F * 0.012), tw = Math.round(Math.min(F * 0.7, W - 60)); app.style.setProperty('--F', F + 'px');
  const see = seen(H), top0 = see ? see.top : 0, edge = see ? Math.min(low, Math.max(see.bottom - (low0 ? 6 : 12) - pill - g, top0 + (0.5 - FACE.line) * F + gap + fs * 2.8 + (low0 ? 3 : 10))) : low, y = edge - F / 2;
  G = { W, H, F, y, tw, fs, gap, up: !!see, top: top0, room: Math.floor(Math.min((FACE.line - FACE.top) * F, y + FACE.line * F - top0 - (low0 ? 2 : 10)) - gap), ask: ask.offsetHeight };
  ta.style.width = tw + 'px'; ta.style.bottom = H - (y + FACE.line * F - gap) + 'px'; $('#left').style.top = y + FACE.line * F + 'px'; $('#left').style.height = (0.5 - FACE.line) * F + 'px'; below.style.top = edge + g + 'px'; face.style.transformOrigin = `50% ${y}px`; const dip = 0.364 * F / H; app.style.setProperty('--foot', edge - 0.5 - F * 0.015 * (1 + dip - Math.hypot(1, dip)) + 'px');
  body.classList.toggle('touch', coarse.matches); body.classList.toggle('over', F > W - 110);         // (then the buttons at the top stand on the block, not on white)
  const L = { W, H, home: free($('#p-home'), top), sent: free($('#p-sent'), top), pick: free($('#p-pick'), 44), ready: free($('#p-ready'), 44), write: { F, y, tw, fs, gap } };
  fit(); if (stage) { stage.layout(L); if (stage.flat) ride({ x: W / 2, y, F }); } return L;
}
// the words stand on the block, so they go where it goes, with every frame. The question stands in the hole, and stays in
// the part of it that can be seen
let there = '';
function ride(p) {
  if (step !== 'write' || !G) return; const s = p.F / G.F, dx = p.x - G.W / 2, dy = p.y - G.y, at = Math.abs(dx) + Math.abs(dy) < 0.4 && Math.abs(s - 1) < 0.002, now = at ? `${G.y},${G.F},${G.top},${G.ask}` : ''; if (at && now === there) return; there = now;
  const b = dy + (p.F - G.F) / 2, r = 0.16 * p.F, h = G.ask * s, t0 = G.top + 14, low = p.y + 0.72 * r; let k = Math.min(1, s), c = p.y;
  if (c - h / 2 < t0) { k *= clamp((low - t0) / h, 0.3, 1); c = t0 + G.ask * k / 2; }
  face.style.transform = at ? '' : `translate(${dx}px,${dy}px) scale(${s})`; below.style.transform = foot.style.transform = at ? '' : `translateY(${b}px)`;
  ask.style.transform = `translate(${dx}px,${c}px) translateY(-50%) scale(${k})`; ask.style.opacity = clamp((k / Math.min(1, s) - 0.52) / 0.14, 0, 1);
}
// the field grows upward from the line; long texts get a slightly smaller type, and then it scrolls
function fit() {
  if (!G) return; const set = fs => { G.now = fs; G.lh = Math.round(fs * 1.4); ta.style.fontSize = fs + 'px'; ta.style.lineHeight = G.lh + 'px'; ta.style.height = '0px'; return ta.scrollHeight; };
  let h = set(G.fs); if (h > G.lh * 3 + 2 && G.fs > 16.5) h = set(Math.max(16.5, G.fs * 0.86));
  const max = Math.floor(G.room / G.lh) * G.lh; ta.style.height = Math.min(h, max) + 'px'; ta.style.overflowY = h > max ? 'auto' : 'hidden';
}
// the text broken into lines just where the field breaks it, for printing it on the block
function lines() {
  mirror.style.width = ta.clientWidth + 'px'; mirror.style.fontSize = ta.style.fontSize; mirror.style.lineHeight = ta.style.lineHeight; mirror.textContent = text;
  const node = mirror.firstChild, r = document.createRange(), out = []; if (!node) return out;
  const seg = window.Intl && Intl.Segmenter ? [...new Intl.Segmenter('zh', { granularity: 'grapheme' }).segment(text)].map(s => s.segment) : chars(text); let i = 0, cur = '', at = null;
  for (const s of seg) {
    r.setStart(node, i); r.setEnd(node, i += s.length); if (s.includes('\n')) { out.push(cur); cur = ''; at = null; continue; }
    const b = r.getClientRects()[0]; if (b && at !== null && b.top > at + G.lh * 0.5) { out.push(cur); cur = ''; } if (b) at = b.top; cur += s;
  }
  out.push(cur); while (out.length && !out[out.length - 1].trim()) out.pop(); return out.map(s => s.trim());
}

// ---- the colours: each one a small block, seen from the front
const sw = $('#sw'), dots = [];
COLORS.forEach((c, i) => {
  const l = document.createElement('label'), n = document.createElement('input'), b = document.createElement('i');
  n.type = 'radio'; n.name = 'c'; n.value = i; l.style.setProperty('--c', c.hex); l.append(n, b); sw.append(l); dots.push(n);
  n.addEventListener('change', () => { if (n.checked) choose(i); });
});
const named = c => t(c.name, c.en), tell = () => dots.forEach((n, i) => { const s = named(COLORS[i]); n.setAttribute('aria-label', s); n.parentNode.title = s; });
function choose(i, quietly) {
  ci = i; const c = COLORS[i], ink = inkOn(c.hex); dots[i].checked = true; $('#cname').textContent = named(c);
  body.style.setProperty('--pick', c.hex); body.style.setProperty('--ink-on', ink); body.style.setProperty('--ink-in', inkIn(c.hex)); body.style.setProperty('--deep', hollow(c.hex)[0]); body.classList.toggle('light-ink', ink === '#ffffff');
  if (stage) stage.color(c.hex, quietly); if (!quietly) { sound.wake(); sound.cue('tap', 0.86 + 0.045 * (i % 7) + 0.06 * Math.floor(i / 7)); keep(); }
}

// ---- the steps
function toPick() {
  if (busy || !stage) return; const from = step; busy = true; sound.wake(); mark.classList.remove('on'); enter('pick'); open(null); say('');
  if (body.classList.contains('next')) setTimeout(() => { body.classList.remove('next'); layout(); }, 600);      // (when the mark has faded out)
  const d = from === 'write' ? stage.unface() : stage.rise(); stage.after(d * 0.7, () => open('pick')); stage.after(d, () => done('pick'));
}
function toWrite() {
  if (busy) return; const from = step; busy = true; sound.wake(); enter('write'); open('write', 'near'); layout();
  if (!coarse.matches) ta.focus({ preventScroll: true });      // (on a phone the picture comes first: the keyboard waits for your tap)
  const d = from === 'ready' ? stage.unkey() : stage.face(); left();
  stage.after(d * 0.72, () => open('write')); stage.after(d, () => { done('write'); if (step === 'write') { stage.caret(!writing() && !text); brow(); } });
}
// the tap on the block: here and now, inside it, or a phone does not open its keyboard (nor open it again, when it was
// put away and the field kept the focus)
function begin() { const n = ta.value.length; if (coarse.matches && writing() && !G.up) ta.blur(); ta.focus({ preventScroll: true }); ta.setSelectionRange(n, n); }
// While the block fills the screen, the edge of the browser above it takes its colour too: some take it from the page's
// theme colour, some from what lies at the edge. The page itself has the colour then, unseen behind the picture, and a
// white hem at its foot
function brow() {
  const on = step === 'write' && G && G.F >= G.W && !stage.flat, n = parseInt(COLORS[ci].hex.slice(1), 16), a = 0.09 + (G ? glowAt(0, G.y / G.F) : 0), c = on ? `rgb(${[n >> 16, n >> 8 & 255, n & 255].map(v => Math.round(v + (255 - v) * a)).join()})` : '#ffffff';
  $('meta[name=theme-color]').content = c; app.style.backgroundColor = c; $('#hem').hidden = !on;
}
async function toReady() {
  if (busy) return; if (typing) ta.blur();             // (a word still being put together is finished first)
  read(); if (!text.trim()) { begin(); ta.classList.remove('nudge'); void ta.offsetWidth; ta.classList.add('nudge'); hint(t('先寫下一點點想法吧', 'Write a few words first')); return; }
  busy = true; sound.wake(); const o = { lines: lines(), fs: G.now, lh: G.lh, gap: G.gap, F: G.F, weight: 500, font: getComputedStyle(ta).fontFamily };
  try { await Promise.race([document.fonts.load(`500 20px ${o.font}`, text), new Promise(r => setTimeout(r, 700))]); } catch (e) { /* with the fonts there are */ }
  stage.print(o); ta.blur(); enter('ready'); open(null); trouble(''); const d = stage.key();
  stage.after(d * 0.8, () => open('ready')); stage.after(d, () => done('ready'));
}
// one press: it goes down into the "0", and at the same moment the opinion is sent. The thanks are only said
// once it is really kept; if that fails, the block comes back up and nothing is lost
async function send() {
  if (busy) return; busy = true; sound.wake(); enter('sent'); open(null); trouble(''); say(t('正在送出', 'Sending'));
  const c = COLORS[ci], w = { n: wid, t: Date.now(), text: text.trim(), color: c.name, hex: c.hex };
  const kept = (async () => { if (!await settled(S, 12)) return false; if (S.how === 'none' || (S.how === 'db' && !S.canSave)) return null; try { await S.save(w); return true; } catch (e) { console.warn('not saved', e && (e.code || e.message)); return false; } })();
  const d = stage.push(); await new Promise(r => stage.after(d + (still ? 0.5 : 2.5), r));
  const slow = setTimeout(() => $('#wait').classList.add('on'), 500), ok = await kept; clearTimeout(slow); $('#wait').classList.remove('on');
  if (ok === false) {
    enter('ready'); const b = stage.unpush(); stage.after(b * 0.8, () => { trouble(t('沒有送出成功，你寫的還在。\n請再按一次「送出」。', 'It was not sent, but your words are still here.\nPlease press Send again.')); open('ready'); }); stage.after(b, () => done('ready')); return;
  }
  $('#kept').hidden = ok !== null; if (ok === null) layout(); text = ta.value = ''; wid = newId(); keep(); fit(); left();
  // it is kept: the "0" opens like a door, and behind it is the next year. The words come when the picture is complete
  body.classList.add('next'); layout(); const wait = stage.enter(); if (!wait) { body.classList.remove('next'); layout(); }
  if (wait) { say(t('門打開了，後面是智高的第 51 年：春麗熊坐在蛋糕上，接住你的積木，閉上眼睛許了一個願望，把它往上送。積木變成一顆流星，繞了一圈又一圈，點亮了「51」。春麗熊抬頭看著，再看向你，點頭道謝。', 'The door opens on the 51st year of Gigo: its bear sits on a cake among the planets, catches your block, closes its eyes, makes a wish and sends it up. The block becomes a shooting star that goes round and round, and lights a big 51. The bear looks up at it; then it looks at you, and nods: thank you.')); await new Promise(r => { stage.after(wait, r); stage.after(wait - (stage.show || 0), () => { showNow = r; }); }); showNow = null; } else say('');
  open('sent'); mark.classList.add('on'); stage.after(1, () => done('sent'));
}
// (who has seen it before, or is in a hurry, taps or presses a key: then the words come at once)
let showNow = null; const hurry = () => { if (!showNow) return false; showNow(); showNow = null; return true; };
const trouble = s => { const e = $('#trouble'); e.textContent = s; e.hidden = !s; if (s) say(s); layout(); };
function goBack() { if (busy) return; if (step === 'write') toPickFromWrite(); else if (step === 'ready') toWrite(); else if (step === 'pick') toHome(); }
function toPickFromWrite() { ta.blur(); toPick(); }
function toHome() { busy = true; enter('home'); open(null); const d = stage.home(); stage.after(d * 0.75, () => open('home')); stage.after(d, () => done('home')); }

// ---- writing
function read() {
  let v = ta.value; if (!typing) { if (size(v) > MAX) { v = cut(v); const at = Math.min(ta.selectionStart, v.length); ta.value = v; ta.setSelectionRange(at, at); } } text = v;
}
function left() {
  const n = MAX - size(ta.value), k = isEn() ? 2 * n : Math.floor(n);
  $('#left').textContent = coarse.matches && !ta.value && !writing() ? t('點一下開始寫', 'Tap to write') : n > 40 ? '' : k > 0 ? t(`還可以寫 ${k} 個字`, `${k} character${k > 1 ? 's' : ''} left`) : t('寫滿了', 'No room left');
}
let ht = 0; const hint = s => { const e = $('#left'); e.textContent = s; clearTimeout(ht); ht = setTimeout(left, 2600); };
ta.addEventListener('compositionstart', () => { typing = true; });
ta.addEventListener('compositionend', () => { typing = false; read(); fit(); left(); keep(); });
ta.addEventListener('input', () => { read(); fit(); left(); keep(); });
let kn = 0;
ta.addEventListener('focus', () => {
  if (stage && step === 'write') stage.caret(false); layout(); left();
  // (a tablet with a real keyboard: nothing comes up, so the picture goes back to where it was)
  clearTimeout(kn); if (coarse.matches && Math.min(innerWidth, innerHeight) >= 600) kn = setTimeout(() => { if (writing() && !keys.seen) { keys.none = true; layout(); } }, 1600);
});
ta.addEventListener('blur', () => { if (coarse.matches) { held = Date.now() + 700; setTimeout(layout, 720); } if (stage && step === 'write' && !busy && !text) stage.caret(true); window.scrollTo(0, 0); layout(); left(); });
ta.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); toReady(); } });

// ---- every control
const pWrite = press(toWrite), pPick = press(toPick);
$('#p-home .ask').addEventListener('click', pPick);
$('#p-pick form').addEventListener('submit', e => { e.preventDefault(); pWrite(); });
$('#write-ok').addEventListener('click', press(toReady)); $('#send').addEventListener('click', press(send)); $('#edit').addEventListener('click', pWrite); $('#again').addEventListener('click', pPick); $('#back').addEventListener('click', press(goBack));
// (pressing these, or the block, does not close the keyboard by itself)
for (const b of [$('#write-ok'), $('#back'), $('#snd')]) b.addEventListener('mousedown', e => e.preventDefault());
addEventListener('keydown', e => { if (showNow && ['Enter', ' ', 'Escape'].includes(e.key) && hurry()) { e.preventDefault(); return; } if (e.key === 'Escape' && !typing && body.dataset.list !== '1') goBack(); });
const snd = $('#snd'), snds = () => { snd.setAttribute('aria-pressed', sound.isOn()); snd.setAttribute('aria-label', sound.isOn() ? t('關掉聲音', 'Turn the sound off') : t('打開聲音', 'Turn the sound on')); snd.title = snd.getAttribute('aria-label'); };
snd.addEventListener('click', () => { sound.setOn(!sound.isOn()); snds(); sound.cue('tap', 1); });
// the other language, on the first screen: here and now, and everything stays where it is
function talk(en, asked) { speak(en, asked); tell(); $('#cname').textContent = named(COLORS[ci]); snds(); left(); }
$('#lang').addEventListener('click', e => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); talk(!isEn(), true); layout(); document.fonts.ready.then(layout); });

// the picture itself: tap the "0" to begin, turn the block with a finger while you choose
const gl = $('#gl'); let grab = null;
gl.addEventListener('pointerdown', e => { if (step === 'pick' && !busy && stage) { grab = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp }; try { gl.setPointerCapture(e.pointerId); } catch (x) { /* fine without */ } stage.drag('down'); } });
gl.addEventListener('pointermove', e => {
  if (grab && e.pointerId === grab.id) { stage.drag('move', e.clientX - grab.x, e.clientY - grab.y, (e.timeStamp - grab.t) / 1000); grab = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp }; } else if (stage && e.pointerType === 'mouse') gl.style.cursor = step === 'pick' ? 'grab' : !busy && (step === 'home' || step === 'sent') && (stage.hit(e.clientX, e.clientY) || stage.poke(e.clientX, e.clientY, true)) ? 'pointer' : '';
});
const drop = e => { if (grab && e.pointerId === grab.id) { grab = null; stage.drag('up'); } }; gl.addEventListener('pointerup', drop); gl.addEventListener('pointercancel', drop);
for (const el of [gl, $('#flat')]) el.addEventListener('mousedown', e => { if (step === 'write') e.preventDefault(); }), el.addEventListener('click', e => {
  if (hurry()) return;
  if (step === 'write') { if (!$('#p-write').classList.contains('on') || e.clientY > G.y + G.F / 2) return; if (coarse.matches && writing() && e.clientY < G.y + FACE.top * G.F) ta.blur(); else begin(); return; }
  if (!busy && stage && (step === 'home' || step === 'sent')) { if (stage.hit(e.clientX, e.clientY)) toPick(); else if (stage.poke(e.clientX, e.clientY)) sound.wake(); }
});

// ---- the owner's table: when it came in, what it says, which colour
const two = n => String(n).padStart(2, '0'), day = t => { const d = new Date(t); return `${d.getFullYear()}/${two(d.getMonth() + 1)}/${two(d.getDate())}`; }, hour = t => { const d = new Date(t); return `${two(d.getHours())}:${two(d.getMinutes())}`; };
let rows = null, watching = false, dl = null;
function draw(cached) {
  $('#l-count').textContent = rows ? `共 ${rows.length} 則` : ''; const tb = $('#rows'); tb.textContent = '';
  for (const w of rows || []) {
    const tr = document.createElement('tr'), a = document.createElement('td'), b = document.createElement('td'), c = document.createElement('td'), tm = document.createElement('time'), hr = document.createElement('span'), dot = document.createElement('i');
    tm.dateTime = new Date(w.t || 0).toISOString(); tm.textContent = day(w.t || 0); hr.textContent = hour(w.t || 0); a.append(tm, hr); b.textContent = w.text; dot.style.background = /^#[0-9a-f]{6}$/i.test(w.hex) ? w.hex : '#cccccc'; c.append(dot, String(w.color || '')); tr.append(a, b, c); tb.append(tr);
  }
  $('#l-none').textContent = !rows ? '正在讀取…' : rows.length ? '' : cached ? '正在讀取…' : '還沒有人寫下意見。送出的第一則會出現在這裡。'; $('#l-tools').hidden = !rows || !rows.length; $('#l-table').hidden = !rows || !rows.length;
}
async function list() {
  const on = location.hash === '#list'; body.dataset.list = on ? '1' : ''; $('#list').hidden = !on; app.inert = on; if (!on) return;
  draw(true); const known = await settled(S, 12); if (!known || !S.watch) { $('#l-none').textContent = known ? '這一頁只有智高的管理者看得到。' : '現在讀不到資料，請稍後再打開一次。'; return; }
  if (!watching) { watching = true; const late = setTimeout(() => { if (!rows) $('#l-none').textContent = '現在讀不到資料，連上之後會自動出現。'; }, 10000); S.watch((r, cached) => { clearTimeout(late); rows = r; draw(cached); }, () => { clearTimeout(late); watching = false; $('#l-none').textContent = '讀取中斷了，請重新打開這一頁。'; }); }
}
const HEAD = ['時間', '意見', '顏色'], cells = w => [`${day(w.t || 0)} ${hour(w.t || 0)}`, w.text, w.color || ''];
// (a text that begins like a formula is kept a text when a spreadsheet opens the file)
const safe = s => (/^[=+\-@\t\r]/.test(s) ? "'" + s : s), csv = () => '\ufeff' + [HEAD, ...rows.map(cells)].map(r => r.map(v => `"${safe(String(v)).replace(/"/g, '""')}"`).join(',')).join('\r\n') + '\r\n';
const note = s => { const e = $('#l-note'); e.textContent = s; clearTimeout(note.t); note.t = setTimeout(() => { e.textContent = ''; }, 3200); };
$('#l-csv').addEventListener('click', async () => { if (!dl) return; try { await dl.save({ filename: `智高意見箱-${day(Date.now()).replace(/\//g, '')}.csv`, data: csv() }); note('已下載'); } catch (e) { if (!e || e.code !== 'declined') note('這裡沒辦法下載，可以改用「複製」'); } });
$('#l-copy').addEventListener('click', async () => { try { await navigator.clipboard.writeText([HEAD, ...rows.map(cells)].map(r => r.map(v => safe(String(v)).replace(/[\t\r\n]+/g, ' ')).join('\t')).join('\n')); note('已複製，可以直接貼到試算表'); } catch (e) { note('這裡沒辦法複製'); } });
addEventListener('hashchange', list);

// ---- without 3D (a very old device, or the drawing part did not load): a flat block, and the same steps; the next year
// is a photograph of the picture then
function flatStage() {
  const el = $('#flat'), pic = $('#pic'); el.hidden = false; body.classList.add('flat'); let L = null, m = 'home', hex = COLORS[ci].hex; const T = still ? 0.05 : 0.45;
  const show = on => { pic.classList.toggle('on', on); el.style.opacity = on ? 0 : ''; };
  const put = () => { if (!L) return; const s = L.sent; pic.style.cssText = `left:${s.left}px;top:${s.top}px;width:${L.W - s.left - s.right}px;height:${L.H - s.top - s.bottom}px`; const r = L[m] || L.home, w = m === 'write' ? L.write.F : Math.min(150, (L.H - r.top - r.bottom) * 0.62), y = m === 'write' ? L.write.y : (r.top + L.H - r.bottom) / 2; el.style.cssText = `width:${w}px;height:${w}px;left:${(L.W - r.right - (m === 'write' ? 0 : 0)) / 2 - w / 2}px;top:${y - w / 2}px;background:${hex}`; if (m === 'write') el.style.left = (L.W - w) / 2 + 'px'; };
  const to = n => () => { m = n; put(); show(false); return T; };
  return { flat: true, after: (s, f) => setTimeout(f, s * 1000), layout(l) { L = { ...l }; put(); }, start() {}, redraw() {}, color(h) { hex = h; put(); }, rise: to('pick'), face: to('write'), unface: to('pick'), key: to('ready'), unkey: to('write'), push: to('sent'), unpush: to('ready'), home: to('home'), caret() {}, print() {}, hit: () => false, poke: () => false, drag() {}, async prepare() { pic.src = new URL('next.jpg', import.meta.url).href; await pic.decode(); pic.hidden = false; }, enter() { if (pic.hidden) return 0; put(); show(true); return 2 * T; }, jump(n) { m = n; put(); }, state: () => ({ mode: m }) };
}

// ---- begin
async function main(old) {
  let d = old && old.step ? old : null; if (!d) try { d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { /* nothing kept */ }
  if (d && typeof d.text === 'string') { text = ta.value = cut(d.text); if (COLORS[d.ci]) ci = d.ci; if (d.wid) wid = d.wid; }
  choose(ci, true); talk(isEn()); const bar = $('#load i');
  try {
    if (TEST.has('flat')) throw new Error('flat, for a test');
    const { makeStage } = await import('./stage.js'); stage = await makeStage({ gl, fxc: $('#fx'), cue: sound.cue, still, onLoad: p => { bar.style.transform = `scaleX(${p})`; } });
  } catch (e) { console.warn('no 3D here', e); gl.hidden = $('#fx').hidden = true; stage = flatStage(); }
  layout(); stage.color(COLORS[ci].hex, true); if (!stage.flat) stage.onFrame = () => ride(stage.facePx());
  // (the years on the blocks and the words are only shown in their own letters)
  await Promise.race([Promise.all([document.fonts.load('500 40px Jost', '0123456789'), document.fonts.load(t('500 20px "Noto Sans TC"', '500 20px Jost'), t('你有什麼想對智高說的', 'What would you like to tell Gigo?'))]).catch(() => {}), new Promise(r => setTimeout(r, 2500))]);
  stage.redraw(); layout();
  const go = d && ['pick', 'write', 'ready'].includes(d.step) && (d.step !== 'ready' || text.trim()) ? d.step : 'home';
  if (go === 'ready') { await new Promise(r => setTimeout(r, 60)); stage.print({ lines: lines(), fs: G.now, lh: G.lh, gap: G.gap, F: G.F, weight: 500, font: getComputedStyle(ta).fontFamily }); }
  enter(go); if (go !== 'home') stage.jump(go); if (stage.frame) stage.frame(1 / 60); stage.start(); body.classList.add('ready'); setTimeout(() => { open(go); busy = false; }, still ? 0 : 500);
  // the next year is made ready while the visitor still reads and writes. If it can't be had, everything ends at the "50", as before
  setTimeout(() => stage.prepare().catch(e => console.warn('no next year', e)), 700);
  document.fonts.ready.then(() => { stage.redraw(); layout(); });
  addEventListener('resize', layout); if (window.visualViewport) { window.visualViewport.addEventListener('resize', layout); window.visualViewport.addEventListener('scroll', () => { if (writing()) layout(); }); } if (window.ResizeObserver) new ResizeObserver(layout).observe(app);
  try { window.claude && window.claude.hot && window.claude.hot.snapshot(() => ({ step: step === 'sent' ? 'home' : step, text, ci, wid })); } catch (e) { /* not there */ }
  list();
  if (await settled(S, 90)) {
    const no = S.how === 'none' || (S.how === 'db' && !S.canSave); $('#offline').hidden = !no; $('#own').hidden = !S.canRead; layout();
    if (S.canRead && window.claude) { dl = await window.claude.use('downloads'); $('#l-csv').hidden = !dl; }
  }
}
// (only while it is being made: a test can turn the clock by hand, also in a page that is not on the screen)
if (LOCAL) window.__box = { get stage() { return stage; }, get step() { return step; }, get busy() { return busy; }, get text() { return text; }, get G() { return G; }, S, choose, layout, lines, tick(s) { for (let i = 0; i < Math.round(s * 60); i++) stage.frame(1 / 60); }, toPick, toWrite, toReady, send, goBack };
const hot = window.claude && window.claude.hot; if (hot && hot.ready) hot.ready(main); else main((hot && hot.data) || {});
