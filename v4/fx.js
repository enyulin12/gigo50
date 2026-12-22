// The light layer over the picture, in one flat canvas: the tiny stars of every click, the thin lights that
// run from piece to piece like thoughts, and the quiet twinkle round the "50" (all as in the film); then the light that
// runs along the seam of the door and pours out of it. There are two worlds: what belongs to the one behind the door has a w.
import { V3, clamp, lerp, sm, eOut, eIn, eBack } from './util.js';
import { B, LAND } from './fifty.js';

// the mark's own two rounded triangles, about 2 across: a few of them fly among the stars
const TL = 'M381 286C298.6 312.4 84.2 319.6 -146.3 275.9C-268.6 252.8 -560.7 176.3 -503.4 -1.9C-480.4 -73.2 -337.8 -203.6 -230.2 -270.2C-181.7 -300.3 -30.2 -403.4 126.3 -394C283.2 -384.6 358.7 -206.9 430.6 43.6C455.2 129.5 509.4 244.7 381 286Z';
const TB = 'M-104.5 392.1C-220.8 372.2 -317.4 222.3 -362.1 135.9C-414.3 34.9 -494.2 -150 -421.9 -238.1C-339.3 -338.6 -134.6 -306.5 -110.6 -304.4C73.6 -288.5 601.4 -181.7 499.5 22.8C473.7 74.6 371.1 190.2 222.1 286.8C95.4 368.9 -17.4 407 -104.5 392.1Z';
const tiny = (d, cx, cy) => { const p = new Path2D(); p.addPath(new Path2D(d), new DOMMatrix([1 / 480, 0, 0, 1 / 480, -cx / 480, -cy / 480])); return p; };
const rnd = Math.random, any = a => a[Math.floor(rnd() * a.length)];
const BLUE = '#095ea1', LIME = '#d8eb46', REST = ['#3b86e0', '#c9df2e', '#7fb2f0', '#f1bb1c', '#f1bb1c'];

export function makeFx(cv, proj, still) {
  const x = cv.getContext('2d'), TINY = [tiny(TL, 5.4, -10), tiny(TB, -1.7, 14.3)];
  let bursts = [], sigs = [], twk = [], seams = [], halos = [], next = 0, since = 0, resting = false, blank = true;

  const star = (px, py, r, rot) => {
    const k = r * 0.16; x.save(); x.translate(px, py); x.rotate(rot); x.beginPath();
    x.moveTo(0, -r); x.quadraticCurveTo(k, -k, r, 0); x.quadraticCurveTo(k, k, 0, r); x.quadraticCurveTo(-k, k, -r, 0); x.quadraticCurveTo(-k, -k, 0, -r); x.fill(); x.restore();
  };
  const chip = (px, py, r, rot, col, j) => { x.save(); x.translate(px, py); x.rotate(rot); x.scale(r, r); x.fillStyle = col; x.fill(TINY[j]); x.restore(); };

  const _p = new V3();
  function burst(b, T, k) {
    if (b.t === null) b.t = T;
    const tau = T - b.t; if (tau > b.life) return false;
    const c = proj(b.p, b.w); if (!c.on) return true;
    // they start at the edge of the thing they come from (r0, in blocks), not on top of it
    const e = b.r0 ? proj(_p.copy(b.p).setX(b.p.x + 1), b.w) : c, r0 = b.r0 * Math.hypot(e.x - c.x, e.y - c.y);
    for (const s of b.bits) {
      const u = tau / (b.life * s.life); if (u >= 1) continue;
      const d = r0 + s.sp * b.size * k * eOut(u, 2.6), z = s.sz * b.size * k * (u < 0.15 ? eBack(u / 0.15) : 1 - eIn((u - 0.15) / 0.85, 1.6)); if (z <= 0.2) continue;
      const px = c.x + Math.cos(s.a) * d, py = c.y + Math.sin(s.a) * d * (b.r0 ? 1 : 0.85) + b.size * k * u * u;
      x.globalAlpha = 0.85;                       // a fine white edge keeps a small star readable on any colour
      if (s.j >= 0) { chip(px, py, z * 0.74 + 0.8, s.rot + u * 1.6, '#ffffff', s.j); x.globalAlpha = 1; chip(px, py, z * 0.74, s.rot + u * 1.6, s.c, s.j); } else { x.fillStyle = '#ffffff'; star(px, py, z + 1, s.rot + u * 2.2); x.globalAlpha = 1; x.fillStyle = s.c; star(px, py, z, s.rot + u * 2.2); }
    }
    return true;
  }

  // a thin light runs from one piece to the next, and fades as soon as it arrives
  const _a = new V3(), _b = new V3();
  function signals(T, k, lid) {
    sigs = sigs.filter(s => T < s.t1 + 0.18); if (!sigs.length) return;
    x.save();
    // the new block stands in the middle, level with the rest: the lights keep off it
    if (lid) { x.beginPath(); x.rect(-9, -9, cv.width + 18, cv.height + 18); [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].forEach(([i, j], n) => { const p = proj(_a.set(LAND.x + i, lid, LAND.z + j)); if (n) x.lineTo(p.x, p.y); else x.moveTo(p.x, p.y); }); x.closePath(); x.clip('evenodd'); }
    x.lineCap = 'round'; x.strokeStyle = x.fillStyle = '#ffffff'; x.lineWidth = 1.3 * Math.max(0.9, k);
    for (const s of sigs) {
      if (T < s.t0) continue;
      const A = proj(_a.set(s.a.cx, 1, s.a.cz)), Z = proj(_b.set(s.b.cx, 1, s.b.cz)), span = Math.max(0.02, s.t1 - s.t0);
      const head = eOut((T - s.t0) / span, 1.8), tail = clamp((T - s.t0 - 0.04) / (span + 0.1)), out = 1 - clamp((T - s.t1) / 0.18), hx = lerp(A.x, Z.x, head), hy = lerp(A.y, Z.y, head);
      x.globalAlpha = 0.7 * out; x.beginPath(); x.moveTo(lerp(A.x, Z.x, tail), lerp(A.y, Z.y, tail)); x.lineTo(hx, hy); x.stroke();
      x.globalAlpha = 0.95 * out; x.beginPath(); x.arc(hx, hy, 1.5 * Math.max(0.9, k), 0, Math.PI * 2); x.fill();
    }
    x.restore();
  }

  // at rest: small stars and rounded triangles light up on the white round the "50", here and there. Right
  // after a wish has gone in there are more of them, then fewer, until it is quiet
  const spark = (p, T, k, w) => { const j = rnd() < 0.26 ? +(rnd() < 0.5) : -1; twk.push({ p, w, t: T, r: (2.6 + 3.2 * rnd() ** 1.6) * k, life: 0.8 + 0.6 * rnd(), rot: rnd() * Math.PI, c: j < 0 ? any(REST) : j ? BLUE : LIME, j }); };
  function sow(T, L, room, k, air) {
    // (in the other world: where it says)
    if (air) { for (let g = 0; g < 8; g++) { const p = air(), c = proj(p, 1); if (c.x < 10 || c.x > L.W - 10 || c.y < room.top - 14 || c.y > L.H - room.bottom - 8 || twk.some(q => q.w && q.p.distanceTo(p) < 0.7)) continue; spark(p, T, k, 1); return; } return; }
    const wide = clamp((L.W / L.H - 0.7) / 0.9) * 4.5;
    for (let g = 0; g < 14; g++) {
      const X = lerp(-1.8 - wide, 13.8 + wide, rnd()), Z = lerp(-3.6, 11, rnd()); let m = 99; for (const b of B) m = Math.min(m, Math.max(Math.abs(b.p.x - X), Math.abs(b.p.z - Z)));
      if (m < 0.95 || m > 3.2 + wide || (X > 7 && X < 12 && Z > 0 && Z < 8) || twk.some(q => Math.hypot(q.p.x - X, q.p.z - Z) < 1.6)) continue;
      const p = new V3(X, 0.02, Z), c = proj(p); if (c.x < 10 || c.x > L.W - 10 || c.y < room.top + 8 || c.y > L.H - room.bottom - 8) continue;
      spark(p, T, k); return;
    }
  }
  // the seam of the door: a light runs both ways from the key, stays while the leaves draw back, and goes out
  function seam(s, T, k) {
    const t = T - s.t; if (t >= s.until) return false;
    const a = clamp(t / 0.05) * (1 - sm((t - s.until + 0.34) / 0.34)), u = sm(t / s.grow), y = s.high(); x.save(); x.lineCap = x.lineJoin = 'round';
    for (const way of s.way) {
      const P = way.map(([X, Z]) => { const c = proj(_a.set(X, y, Z)); return [c.x, c.y]; }), D = P.map((p, i) => (i ? Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0)); let left = u * D.reduce((n, d) => n + d, 0), head = P[0];
      x.beginPath(); x.moveTo(...head); for (let i = 1; i < P.length && left > 0; i++) { if (D[i] < 1e-3) continue; const f = Math.min(1, left / D[i]); head = [lerp(P[i - 1][0], P[i][0], f), lerp(P[i - 1][1], P[i][1], f)]; x.lineTo(...head); left -= D[i]; }
      for (const [c, w, o] of [[s.hex, 11, 0.28], ['#ffffff', 6, 0.42], ['#ffffff', 2, 1]]) { x.strokeStyle = c; x.lineWidth = w * k; x.globalAlpha = o * a; x.stroke(); }
      if (u < 1) { x.globalAlpha = a; x.fillStyle = '#ffffff'; star(...head, 9 * k, 5 * t); }
    }
    x.restore(); return true;
  }
  // the light that pours out as it opens, first as a slit between the leaves: soft and white, and gone before one goes through
  function halo(h, T) {
    const u = (T - h.t) / h.d; if (u >= 1) return false; if (u <= 0) return true;
    const [A, Z] = h.box.map(([X, z]) => proj(_a.set(X, 0, z))), a = Math.sin(Math.PI * u ** 0.75) ** 1.1; x.save(); x.globalAlpha = 1; x.translate((A.x + Z.x) / 2, (A.y + Z.y) / 2); const o = h.open(); x.scale(Math.abs(Z.x - A.x) / 2 * lerp(0.07, 1, o), Math.abs(Z.y - A.y) / 2 * lerp(0.62, 1, o));
    const g = x.createRadialGradient(0, 0, 0, 0, 0, 2); for (const [r, o] of [[0, 0.95], [0.4, 0.8], [0.62, 0.42], [1, 0]]) g.addColorStop(r, `rgba(255,255,255,${o * a})`); x.fillStyle = g; x.fillRect(-2, -2, 4, 4); x.restore(); return true;
  }
  function twinkles(T) {
    twk = twk.filter(w => T - w.t < w.life);
    for (const w of twk) {
      const u = (T - w.t) / w.life, s = Math.sin(Math.PI * u ** 0.7), P = proj(w.p, w.w); if (!P.on) continue; x.globalAlpha = Math.min(1, 1.6 * s);
      if (w.j >= 0) chip(P.x, P.y, w.r * s, w.rot + 0.9 * u, w.c, w.j); else { x.fillStyle = w.c; star(P.x, P.y, 1.25 * w.r * s, 0.5 * u); }
    }
    x.globalAlpha = 1;
  }

  return {
    // o: n stars, their size, how long they live, the colours, and how far from the middle they start
    burst(p, o) {
      if (still) return;
      const b = { p: p.clone(), t: null, n: 6, size: 6.5, life: 0.6, r0: 0, pal: ['#ffffff'], ...o }, off = rnd() * 7;
      b.bits = Array.from({ length: b.n }, (_, i) => ({ a: b.r0 ? off + (i + 0.7 * rnd()) / b.n * Math.PI * 2 : rnd() * Math.PI * 2, sp: (0.7 + 0.8 * rnd()) * 3.7, sz: (0.5 + 0.7 * rnd()) * 0.62, rot: rnd() * Math.PI, life: 0.6 + 0.4 * rnd(), c: any(b.pal), j: i % 3 === 1 ? +(rnd() < 0.5) : -1 })); bursts.push(b);
    },
    signal(a, b, t0, t1) { if (!still) sigs.push({ a, b, t0, t1 }); },
    seam(o) { if (!still) seams.push(o); },
    glow(o) { if (!still) halos.push(o); },
    // one has gone through the door: what belongs to this side goes out (all: on the way back, everything does)
    leave(all) { const f = o => !all && o.w; bursts = bursts.filter(f); twk = twk.filter(f); sigs = []; seams = []; halos = []; },
    // rest: the picture is at rest (then it twinkles); lid: how high the top of the new block is, when it is in its place;
    // air: gives a place in the other world where there is room for a small star
    draw(T, L, { rest, lid, room, air }) {
      const k = clamp(Math.min(L.W, L.H * 0.62) / 540, 0.74, 1.15);
      if (rest && !still) { if (!resting) { resting = true; since = next = T; } if (T >= next) { sow(T, L, room, k, air); next = T + lerp(0.2, 0.75, sm((T - since) / 6)) * (0.6 + 0.8 * rnd()); } } else resting = false;
      if (!bursts.length && !sigs.length && !twk.length && !seams.length && !halos.length) { if (!blank) { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height); blank = true; } return; }
      const q = cv.width / L.W; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height); x.setTransform(q, 0, 0, q, 0, 0); blank = false;
      signals(T, k, lid); seams = seams.filter(s => seam(s, T, k)); halos = halos.filter(h => halo(h, T)); bursts = bursts.filter(b => burst(b, T, k)); x.globalAlpha = 1; twinkles(T);
    },
  };
}
