// The magic. The bear closes its eyes over your block for a moment and sends it up; there it turns into a shooting star, which goes
// round and round, and out of its light come the blocks of the "51", still pale. Then the star flies across the number, from the lower
// left to the upper right, and lights it: behind it come the colours. All this while the bear simply looks up. Now it looks at you,
// and nods: thank you. The star goes on circling, until it comes back into the bear's hand as a block, and everything begins again.
// All of it depends on the time alone, so every moment can be looked at by itself (and filmed).
import * as THREE from 'three';
import { V3, Qt, UP, DEG, clamp, lerp, sm, ramp, sr, fade, eBack, pchip, qAx, rng } from './util.js';
import { ink, world } from './plastic.js';

const TAU = 2 * Math.PI, X = new V3(1, 0, 0), Z = new V3(0, 0, 1);
// ---- when what happens, in seconds after the block has clicked into the bear's hand
//   close, wide: it closes its eyes, and opens them; go: it lets go; star: the block turns into the star; on: that begins to circle;
//   lit: it begins to light the number; full: all of it is lit; look: the bear looks at you; bow: it nods; word: time for words;
//   calm: from here on the star circles slowly; back: it comes home; C: and so on
export const PAGE = { close: 0.34, wide: 0.98, go: 1.24, star: 1.88, on: 2.24, lit: 4.70, full: 5.42, look: 5.50, bow: 6.10, word: 7.0, calm: 7.1, back: 20.6, C: 22.0, turns: 2 };
export const FILM = { close: 0.28, wide: 0.94, go: 1.20, star: 1.80, on: 2.12, lit: 4.24, full: 4.80, look: 4.88, bow: 5.42, word: 6.2, calm: 5.5, back: 6.5, C: 8.0, turns: 0, gone: [0.30, 1.06] };

// a star cut like a jewel (every facet knows how far each of its points is from its three edges)
const jewel = (inner, h) => { const P = [], N = [], B = [], at = i => { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? inner : 1; return new V3(r * Math.cos(a), r * Math.sin(a), 0); }, n = new V3(), u = new V3(), v = new V3(); for (let i = 0; i < 10; i++) for (const s of [1, -1]) { const a = at(i), b = at(i + 1), c = new V3(0, 0, h * s), T = s > 0 ? [a, b, c] : [b, a, c]; n.crossVectors(u.subVectors(T[1], T[0]), v.subVectors(T[2], T[0])).normalize(); for (const p of T) { P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); } B.push(1, 0, 0, 0, 1, 0, 0, 0, 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('edge', new THREE.Float32BufferAttribute(B, 3)); return g; };

// ---- how the bear moves: now and then it means to do something else, and its body follows: it starts softly, comes to rest slowly, and
// one movement runs over into the next. [when, to what, how many seconds until it is there]; after C seconds the same again
const near = x => (x <= 0 ? 0 : 1 - Math.exp(-x) * (1 + x + x * x / 2));
const flow = (C, list) => { const end = list[list.length - 1][1]; return t => { let v = end, was = end; for (const [a, b, d] of list) { v += (b - was) * (near((t - a) * 6.3 / d) + near((t + C - a) * 6.3 / d) - 1); was = b; } return v; }; };

// ---- the way of the star (written down for the hand on the right of the picture; for the other hand it is mirrored). It rises straight
// up from the bear's hand, and flies off to the right
const RISE = [[1.05, 2.80, 2.74], [1.16, 3.80, 2.26], [1.28, 4.58, 1.80]], OVER = [[1.80, 4.84, 1.02], [2.62, 4.36, 0.06]];
// each round: right, behind, left, in front (and the places between them); behind it is higher than in front
const ringOf = (y0, y1, tilt, a = 3.06, b = 1.82, z0 = -1.32) => Array.from({ length: 8 }, (_, i) => { const w = (90 + 45 * i) * DEG, u = i / 8; return [a * Math.sin(w), lerp(y0, y1, u) - tilt * Math.cos(w), z0 + b * Math.cos(w)]; });
// the stroke that lights the number: from the lower left, close above the bear's head, to the upper right, round the outside of the
// "st" (so that nothing lies over it); and away behind it
const STROKE = [[-2.86, 1.06, -0.30], [-1.78, 1.04, 0.28], [-0.36, 1.84, 0.42], [1.02, 2.72, 0.30], [2.60, 3.24, -0.16], [3.22, 3.95, -1.28]], OFF = [[2.22, 4.28, -2.35], [0.10, 3.98, -3.10], [-2.20, 3.66, -2.60]];
const HOME = [[-3.10, 3.84, -1.00], [-2.62, 3.98, 0.70], [-1.36, 4.22, 2.14], [0.00, 4.04, 3.14], [0.82, 3.34, 3.62], [1.00, 2.44, 3.72]];

export function makeMagic({ N, K, seed = 51 }) {
  const { scene, camera, LIST, BS, ROWS, sign, pic, eye, holds } = N, W = holds ? 1 : -1, arms = (a, b) => (holds ? [b, a] : [a, b]), rd = rng(seed), S = { K }, C = K.C, keys = a => pchip(a.map(k => k[0]), a.map(k => k[1]));
  // how high its arms are: the one that has the block, and the other; and how far it leans back. So also from where the block flies, and to where it comes back
  const LIFT = flow(C, [[0, -14, 0.24], [0.13, 1, 0.60], [K.close + 0.10, -13, 0.60], [K.go - 0.22, 84, 0.70], [K.star + 0.50, 10, 2.5], [K.bow, 5, 0.70], [K.bow + 0.50, 9, 1.0], [K.back + 0.15, 46, 1.0], [C - 0.50, -6, 0.85]]);
  const FREE = flow(C, [[0, 6, 0.50], [K.close + 0.10, 2, 0.60], [K.go - 0.14, 30, 0.90], [K.star + 0.35, 9, 2.2], [K.bow, 5, 0.70], [K.bow + 0.50, 9, 1.0], [K.back + 0.25, 24, 1.0], [C - 0.45, 8, 0.90]]);
  const LEAN = flow(C, [[K.close, -3.5, 0.60], [K.go - 0.30, 6.5, 1.0], [K.look, 0, 1.1], [K.bow + 0.02, -5, 0.60], [K.bow + 0.48, 0, 1.1], [K.back + 0.10, 3, 1.0], [C - 0.40, 0, 0.80]]);
  const grab = t => { N.held = true; N.pose({ lift: arms(LIFT(t), FREE(t)), lean: LEAN(t) }); return N.bear.body.localToWorld(N.grip.clone()); }, turned = () => N.bear.body.getWorldQuaternion(new Qt()).multiply(N.gripQ);
  const HAND = grab(K.go), QGO = turned(), LAST = grab(C), QEND = turned(), quick = grab(K.go + 0.01).distanceTo(grab(K.go - 0.01)) / 0.02;
  const R1 = ringOf(3.30, 2.72, 0.42), R2 = ringOf(2.60, 1.30, 0.46).slice(0, 5), calm = K.turns ? [[-3.16, 2.95, -1.32], [-2.24, 2.22, 0.02], [0, 1.98, 0.58], [2.24, 2.20, 0.02], ...Array.from({ length: K.turns }, () => ringOf(2.72, 2.72, 0.74, 3.16, 1.9)).flat(), [3.16, 2.72, -1.32], [2.24, 3.25, -2.66], [0, 3.60, -3.2], [-2.30, 3.76, -2.5]] : [];
  const P = [HAND, ...[...RISE, ...OVER, ...R1, ...R2, ...STROKE, ...OFF, ...calm, ...HOME].map(([x, y, z]) => new V3(W * x, y, z)), LAST];
  const mark = { apex: 3, on: 6, lit: 6 + 13, full: 6 + 13 + 5, calm: 6 + 13 + 5 + 2, back: P.length - 1 - HOME.length, end: P.length - 1 };
  const way = new THREE.CatmullRomCurve3(P, false, 'centripetal'), SUB = 40, M = (P.length - 1) * SUB, at = new Float32Array(3 * (M + 1)), far = new Float32Array(M + 1), _p = new V3(), _o = new V3();
  for (let i = 0; i <= M; i++) { way.getPoint(i / M, _p); _p.toArray(at, 3 * i); far[i] = i ? far[i - 1] + _p.distanceTo(_o) : 0; _o.copy(_p); }
  // (it leaves the hand just as fast as the hand moves)
  const L = i => far[i * SUB], when = pchip(...(() => { const a = [[K.go, 0], [K.star + 0.04, L(mark.apex)], [K.on, L(mark.on)], [K.lit, L(mark.lit)], [K.full, L(mark.full)], [K.calm, L(mark.calm)], [K.back, L(mark.back)], [C, L(mark.end)]]; return [a.map(q => q[0]), a.map(q => q[1]), quick]; })());
  const on = (s, o) => { let lo = 0, hi = M; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (far[m] <= s) lo = m; else hi = m; } const u = clamp((s - far[lo]) / Math.max(1e-6, far[hi] - far[lo])), a = 3 * lo, b = 3 * hi; return o.set(lerp(at[a], at[b], u), lerp(at[a + 1], at[b + 1], u), lerp(at[a + 2], at[b + 2], u)); };
  const star = S.star = (t, o) => on(when(t), o); S.length = far[M]; S.when = when; S.mark = mark; S.P = P;

  // ---- the star itself, with a soft light round it
  // (it is light itself: each facet has its own gold, by the way it looks, its heart is almost white, and its ridges are fine bright lines)
  const lin = h => { const c = ink(h); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; }, starM = new THREE.ShaderMaterial({ vertexShader: 'attribute vec3 edge; varying vec3 vN, vB; varying vec2 vP; void main() { vN = mat3(modelMatrix) * normal; vB = edge; vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: `
    varying vec3 vN, vB; varying vec2 vP;
    void main() { vec3 n = normalize(vN); float d = dot(n, normalize(vec3(-0.50, 0.78, 0.50))); vec3 c = mix(${lin('#f08f00')}, ${lin('#ffb414')}, smoothstep(-0.05, 0.50, d)); c = mix(c, ${lin('#ffe58a')}, smoothstep(0.50, 0.95, d));
      vec3 w = fwidth(vB) * 1.1; float ridge = 1.0 - min(smoothstep(0.0, w.x, vB.x), smoothstep(0.0, w.y, vB.y)); c = mix(c, ${lin('#fff6d2')}, max(0.62 * exp(-7.0 * dot(vP, vP)), 0.55 * ridge)); gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }` }), gem = new THREE.Mesh(jewel(0.43, 0.32), starM); gem.castShadow = gem.receiveShadow = false; scene.add(gem);
  const HAZE = { uK: { value: 1 }, uTurn: { value: 0 } }, haze = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: HAZE, vertexShader: 'varying vec2 v; void main() { v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: `
    uniform float uK, uTurn; varying vec2 v;
    void main() { float r = length(v), c = cos(uTurn), s = sin(uTurn); vec2 q = abs(mat2(c, -s, s, c) * v); float ray = max(exp(-q.x * 46.0) * (1.0 - q.y), exp(-q.y * 46.0) * (1.0 - q.x)) * (1.0 - smoothstep(0.55, 1.0, r)); float a = uK * clamp(0.62 * exp(-7.5 * r * r) * (1.0 - smoothstep(0.75, 1.0, r)) + 0.8 * ray, 0.0, 1.0); gl_FragColor = vec4(mix(vec3(1.0, 0.72, 0.12), vec3(1.0, 0.86, 0.42), exp(-9.0 * r * r)), a);
      #include <colorspace_fragment>
    }` })); haze.renderOrder = 3; scene.add(haze);

  // ---- the light it draws behind it: a soft wide one, the band in the middle, and three fine threads that wind round it. One of
  // them has the colour of your block. [how far beside, how long a wave, where it begins, how wide, how long, how strong, how soft, whose colour]
  const STR = [[0, 1, 0, 0.44, 0.75, 0.34, 1, 0], [0, 1, 0, 0.125, 1, 1, 0, 0], [0.20, 3.4, 0, 0.030, 0.92, 0.95, 0, 0], [0.20, 3.4, 2.2, 0.030, 0.84, 0.95, 0, 1], [0.27, 5.1, 4.1, 0.022, 0.66, 0.85, 0, 0]], SEG = 150, LIFE = K.turns ? 1.9 : 2.3;
  const LIGHT = { uA: { value: ink('#ffbf14') }, uB: { value: ink('#ffdf66') }, uC: { value: ink('#fffbe6') }, uOwn: { value: ink('#f1bb1c') } };
  const tailM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: LIGHT, vertexShader: 'attribute vec4 at; attribute float own; varying vec4 v; varying float o; void main() { v = at; o = own; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: `
    uniform vec3 uA, uB, uC, uOwn; varying vec4 v; varying float o;
    void main() { float e = abs(v.y), u = v.x, a = (1.0 - smoothstep(mix(0.58, 0.0, v.w), 1.0, e)) * v.z; vec3 c = mix(uA, uB, smoothstep(0.0, 0.85, u)); c = mix(c, uC, 0.75 * (1.0 - v.w) * (1.0 - smoothstep(0.05, 0.6, e)) * (1.0 - 0.7 * u)); c = mix(c, uOwn, o); gl_FragColor = vec4(c, a);
      #include <colorspace_fragment>
    }` });
  const tail = (() => { const n = STR.length * (SEG + 1) * 2, g = new THREE.BufferGeometry(), a = new Float32Array(4 * n), w = new Float32Array(n), idx = []; let o = 0; STR.forEach(([, , , , , , soft, own]) => { for (let i = 0; i <= SEG; i++) for (const s of [-1, 1]) { a.set([i / SEG, s, 0, soft], 4 * o); w[o] = own; if (i < SEG && s < 0) idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); o++; } }); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * n), 3)); g.setAttribute('at', new THREE.BufferAttribute(a, 4)); g.setAttribute('own', new THREE.BufferAttribute(w, 1)); g.setIndex(idx); const m = new THREE.Mesh(g, tailM); m.frustumCulled = false; m.renderOrder = 2; scene.add(m); return m; })();
  // (from the star back in time: where it was, and which way is across, as seen from the front)
  const Q = Array.from({ length: SEG + 1 }, () => ({ p: new V3(), n: new V3(), s: 0, a: 0 })), face = eye.f.clone().negate(), _t = new V3(), _n = new V3();
  function trail(t, strong) {
    tail.visible = strong > 0.004; if (!tail.visible) return; const T0 = K.go + 0.16;
    for (let i = 0; i <= SEG; i++) { const q = Q[i], u = i / SEG, b = t - LIFE * u ** 1.15; q.s = when(Math.max(b, T0)); on(q.s, q.p); q.a = b < T0 ? 0 : (1 - u) ** 1.25; }
    for (let i = 0; i <= SEG; i++) { const a = Q[Math.max(0, i - 1)].p, b = Q[Math.min(SEG, i + 1)].p; _t.subVectors(a, b); if (_t.lengthSq() < 1e-10) { if (i) Q[i].n.copy(Q[i - 1].n); continue; } _t.normalize(); _n.crossVectors(_t, face); const l = _n.length(); Q[i].n.copy(_n.divideScalar(Math.max(l, 0.12))); }
    const p = tail.geometry.attributes.position.array, a = tail.geometry.attributes.at.array; let o = 0;
    for (const [off, wave, ph, wd, ln, st] of STR) for (let i = 0; i <= SEG; i++) { const q = Q[i], u = i / SEG, k = ln < 1 ? 1 - sr(0.55 * ln, ln, u) : 1, y = off ? off * Math.sin(TAU * q.s / wave + ph) * sm(u / 0.10) : 0, w = wd * (off ? 1 : 0.35 + 0.65 * (1 - u) ** 0.8) * (off ? 1 : sm((u + 0.02) / 0.05)); for (const e of [-1, 1]) { const d = y + e * w; p[3 * o] = q.p.x + q.n.x * d; p[3 * o + 1] = q.p.y + q.n.y * d; p[3 * o + 2] = q.p.z + q.n.z * d; a[4 * o + 2] = st * q.a * k * strong; o++; } }
    tail.geometry.attributes.position.needsUpdate = tail.geometry.attributes.at.needsUpdate = true;
  }

  // ---- the dust: small stars it leaves behind, that twinkle, sink, and go out. Each knows when and where it was born, and which way
  // it goes; the rest is done by the graphics card, however many there are
  const GOLD = ['#ffb80f', '#ffb80f', '#f7a400', '#ffcf3d'], GAY = ['#3a78e8', '#b9d62a', '#f0779c', '#45c0d2', '#f58b3e'], D = [], any = a => a[Math.floor(rd() * a.length)];
  const born = (t, p, v, life, size, hex, own = 0) => D.push({ t, p: p.clone(), v, life, size, hex, own }), ball = k => new V3(rd() - 0.5, rd() - 0.5, rd() - 0.5).multiplyScalar(2 * k);
  const tiny = (a, b) => lerp(a, b, rd() ** 2.6), speck = (t, p, v, life, size) => { const r = rd(); born(t, p, v, life, size, r < 0.62 ? any(GOLD) : any(GAY), r > 0.62 && r < 0.86 ? 1 : 0); };
  // (when it is born, when it passes the hands: a small burst)
  star(K.star, _p); for (let i = 0; i < 46; i++) { const a = TAU * rd(), r = 1.2 + 2.6 * rd(); speck(K.star + 0.02 * rd(), _p, new V3(r * Math.cos(a), r * Math.sin(a), 0.8 * (rd() - 0.5)), 0.6 + 0.7 * rd(), tiny(0.05, 0.15)); }
  { const dt = 1 / 600, a = new V3(), b = new V3(); let n = 0, s0 = when(K.star); for (let t = K.star; t < K.C - 0.12; t += dt) { const s = when(t + dt), slow = t > K.calm; n += (s - s0) * (slow ? 17 : 34); if (n >= 1) { on(s0, a); on(s, b); b.sub(a).divideScalar(dt); } while (n >= 1) { n--; _p.copy(a).add(ball(0.13)); speck(t + dt * rd(), _p, ball(0.34).addScaledVector(b, 0.035), lerp(0.7, slow ? 1.7 : 2.3, rd()), tiny(0.034, 0.115)); } s0 = s; } }

  // ---- the blocks of the number: each comes out of the light when the star has reached its height, flies in a bow and clicks into place
  sign.updateMatrixWorld(true); const back = sign.matrixWorld.clone().invert(), order = LIST.map((b, i) => ({ b, i, r: ROWS - 1 - b.r, j: rd() })).sort((p, q) => p.r + 0.9 * p.j - q.r - 0.9 * q.j); S.cues = [];
  // (from the bottom to the top, one after the other at an even pace: each is heard and seen by itself)
  for (const [n, { b, r }] of order.entries()) { b.t0 = lerp(K.on + 0.22, K.lit - 0.64, n / (order.length - 1)); b.d = 0.54; b.t1 = b.t0 + b.d; star(b.t0, _p); b.from = _p.clone().applyMatrix4(back); b.by = b.from.clone().lerp(b.p, 0.5).add(new V3(0.25 * Math.sign(b.from.x), 0.75 + 0.5 * rd(), 0.9 + 0.6 * rd())); b.ax = ball(1).normalize(); b.turn = (0.9 + 1.1 * rd()) * TAU * (rd() < 0.5 ? -1 : 1) * 0.6; b.tone = ink(b.hex); if (K.gone) b.tv = lerp(K.gone[0], K.gone[1] - 0.34, clamp((ROWS - 1 - r + 0.9 * rd()) / ROWS)); S.cues.push([b.t1, 'block', b]); }
  // (each click: a few small stars round it. Where the number goes up in dust, more of them, and they rise)
  for (const { b } of order) { _p.copy(b.p).applyMatrix4(sign.matrixWorld); for (let i = 0; i < 10; i++) { const a = TAU * (i + rd()) / 10; _o.set(_p.x + 0.40 * BS * Math.cos(a), _p.y + 0.40 * BS * Math.sin(a), _p.z + 0.54 * BS); speck(b.t1 + 0.03 * rd(), _o, new V3(1.1 * Math.cos(a), 1.1 * Math.sin(a), 0.5), 0.45 + 0.4 * rd(), tiny(0.035, 0.085)); } if (b.tv) for (let i = 0; i < 20; i++) { _o.copy(_p).add(ball(0.46 * BS)); const g = rd() < 0.5; born(b.tv + 0.10 + 0.16 * rd(), _o, new V3(0.5 * (rd() - 0.5), 0.9 + 1.2 * rd(), 0.3 * rd()), 0.6 + 0.8 * rd(), tiny(0.035, 0.09), g ? any(GOLD) : b.hex); } }
  // (and when it is complete: stars spring from its outline, and above it three fireworks open like flowers, ray by ray)
  for (const { b } of order) for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (y >= 0 && !LIST.some(o => Math.abs(o.p.x - b.p.x - x * BS) < 0.1 && Math.abs(o.p.y - b.p.y - y * BS) < 0.1)) for (let i = 0; i < 9; i++) { const k = (rd() - 0.5) * BS; _p.set(b.p.x + 0.5 * x * BS + Math.abs(y) * k, b.p.y + 0.5 * y * BS + Math.abs(x) * k, 0.55 * BS * (2 * rd() - 1)).applyMatrix4(sign.matrixWorld); const g = 1.2 + 2.2 * rd(); speck(K.full + 0.03 + 0.10 * rd(), _p, new V3(g * x + 0.9 * (rd() - 0.5), g * y + 0.9 * (rd() - 0.2), 0.9 * (rd() - 0.2)), 0.7 + 0.9 * rd(), tiny(0.036, 0.12)); }
  // (none of them behind the "st" or a planet)
  [[-2.30, 4.55, 2.6, 0.06, '#3a78e8', 14, 2.4], [1.10, 5.02, 2.6, 0.24, '#f0779c', 14, 2.3], [-1.35, 4.86, 3.0, 0.44, '#a9c91e', 16, 2.4]].forEach(([x, y, d, w, hex, n, far]) => { const c = pic(x, y, d); for (let i = 0; i < n; i++) for (let k = 0; k < 5; k++) { const a = TAU * (i + 0.12 * (rd() - 0.5)) / n, long = i % 2 === 0, r = far * (long ? 1 : 0.62) * (1 - 0.15 * k), v = new V3().addScaledVector(eye.r, r * Math.cos(a)).addScaledVector(eye.u, r * Math.sin(a)); born(K.full + w + 0.012 * k, c, v, 1.15 - 0.13 * k + 0.12 * rd(), 0.095 * (1 - 0.15 * k), k === 0 ? '#ffb80f' : long ? hex : '#ffc93a'); } });
  // (and as long as it stands there, now here, now there, a glitter about it)
  { const from = K.full + 0.7, to = (K.gone ? K.C + K.gone[0] : K.C + K.on) - 0.3; for (let t = from; t < to; t += K.turns ? 0.085 : 0.06) { const b = LIST[Math.floor(rd() * LIST.length)].p; _p.set(b.x + (rd() - 0.5) * 1.5, b.y + (rd() - 0.35) * 1.4, 0.54 * BS + 0.3 * rd()).applyMatrix4(sign.matrixWorld); born(t + 0.05 * rd(), _p, new V3(0, 0.05 + 0.10 * rd(), 0), 0.8 + 0.6 * rd(), tiny(0.05, 0.13), rd() < 0.7 ? any(GOLD) : '#ffffff'); } }
  const dustM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uC: { value: K.C }, uFrom: { value: -1e6 }, uH: { value: 800 }, uOwn: LIGHT.uOwn }, vertexShader: `
    attribute vec3 vel, tint; attribute vec4 more; uniform float uT, uC, uFrom, uH; uniform vec3 uOwn; varying vec3 vC; varying float vA, vS;
    void main() { float age = mod(uT - more.x, uC), u = age / more.y; vC = mix(tint, uOwn, step(0.5, more.w)); vA = 0.0; vS = 0.0;
      if (u > 1.0 || uT - age < uFrom) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
      float k = (1.0 - exp(-2.6 * age)) / 2.6; vec4 q = modelViewMatrix * vec4(position + vel * k - vec3(0.0, 0.11 * age * age, 0.0), 1.0); gl_Position = projectionMatrix * q;
      float id = fract(more.x * 91.7 + more.z * 713.0), s = more.z * smoothstep(0.0, 0.05, age) * (1.0 - smoothstep(0.45, 1.0, u)) * (0.68 + 0.32 * sin(age * (7.0 + 5.0 * id) + 6.28 * id)); vA = min(1.0, 1.15 - 0.3 * u); vS = 0.5 * id;
      gl_PointSize = max(1.0, s * uH * projectionMatrix[1][1] / gl_Position.w); if (s * uH * projectionMatrix[1][1] / gl_Position.w < 1.0) vA *= s * uH * projectionMatrix[1][1] / gl_Position.w; }`, fragmentShader: `
    varying vec3 vC; varying float vA, vS;
    void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float c = cos(vS), s = sin(vS); p = abs(mat2(c, -s, s, c) * p) + 1e-4; float d = min(pow(p.x, 0.62) + pow(p.y, 0.62), length(p) / 0.42), w = max(fwidth(d), 0.02), a = (1.0 - smoothstep(1.0 - w, 1.0 + 0.3 * w, d)) * vA; if (a < 0.01) discard; gl_FragColor = vec4(vC, a);
      #include <colorspace_fragment>
    }` });
  const dust = (() => { const g = new THREE.BufferGeometry(), n = D.length, f = (k, s, fn) => { const a = new Float32Array(n * s); D.forEach((d, i) => fn(d, a, s * i)); g.setAttribute(k, new THREE.BufferAttribute(a, s)); }; f('position', 3, (d, a, i) => d.p.toArray(a, i)); f('vel', 3, (d, a, i) => d.v.toArray(a, i)); f('tint', 3, (d, a, i) => ink(d.hex).toArray(a, i)); f('more', 4, (d, a, i) => a.set([d.t, d.life, d.size, d.own], i)); const m = new THREE.Points(g, dustM), v = new THREE.Vector4(); m.frustumCulled = false; m.renderOrder = 4; m.onBeforeRender = r => { r.getCurrentViewport(v); dustM.uniforms.uH.value = v.w; dustM.uniformsNeedUpdate = true; }; scene.add(m); return m; })(); S.specks = D.length;
  S.parts = { gem, haze, tail, dust };

  // ---- the number, block by block. fresh: it is only now being made (later it stands there, and every block says hello as the star comes by).
  // Until the star lights it, it is pale; the light keeps pace with the star, from the lower left to the upper right
  const _q = new Qt(), _s = new V3(), _m = new THREE.Matrix4(), _c = new THREE.Color(), _w = new V3(), pale = ink('#fff3c4');
  const ahead = t => { star(Math.min(t, K.full), _w); return 0.8 * W * _w.x + 0.6 * _w.y - 0.30 + 1.5 * ramp(K.full - 0.12, K.full + 0.22, t); };
  for (const b of LIST) { _p.copy(b.p).applyMatrix4(sign.matrixWorld); const l = 0.8 * W * _p.x + 0.6 * _p.y; b.tl = K.lit; while (b.tl < K.full + 0.3 && ahead(b.tl) < l) b.tl += 1 / 120; }
  const number = (t, fresh) => {
    const own = LIGHT.uOwn.value, run = t > K.lit && t < K.full + 0.3, f = run ? ahead(t) : 0, dim = fresh && t < K.full + 0.3 && !(K.gone && t < K.gone[1] + 0.3); N.lit.value.set(run ? f : -99, 0.46, run ? fade(t, K.lit, K.lit + 0.10, K.full + 0.06, K.full + 0.30) : 0, dim ? (run ? f : -99) : 99);
    N.blocks((m, i, b) => {
      const gone = K.gone && t < K.full - 1 ? ramp(b.tv, b.tv + 0.34, t) : 0, u = fresh && !(K.gone && t < b.tv + 0.35) ? ramp(b.t0, b.t1, t) : 1; let k = 1, y = 0, tint = 0; _q.copy(b.q); _p.copy(b.p);
      if (gone > 0 && u === 1) { k = gone < 0.25 ? 1 + 0.10 * sm(gone / 0.25) : 1.10 * (1 - sm((gone - 0.25) / 0.75)); y = 0.42 * gone * gone; _q.premultiply(qAx(b.ax, 0.9 * gone * gone * Math.sign(b.turn))); tint = 0.8 * sm(gone / 0.5); }
      else if (u < 1) { const e = 1 - (1 - u) ** 2.2, v = 1 - e; _p.set(0, 0, 0).addScaledVector(b.from, v * v).addScaledVector(b.by, 2 * v * e).addScaledVector(b.p, e * e); _q.premultiply(qAx(b.ax, b.turn * v)); k = u <= 0 ? 0 : lerp(0.16, 1, sm(u / 0.72)); tint = 1 - sm((u - 0.35) / 0.65); }
      else { const c = t - b.t1; if (c > 0 && c < 0.5) { k += 0.07 * Math.exp(-9 * c) * Math.cos(TAU * 4.2 * c); if (!fresh) y += 0.07 * Math.sin(Math.PI * clamp(c / 0.3)); } }
      const h = (t - b.tl) / 0.42; if (h > 0 && h < 1) y += 0.09 * Math.sin(Math.PI * h);      // (where the light passes, the blocks rise a little)
      b.there = sm((u - 0.6) / 0.4) * (1 - gone); _p.y += y; m.setMatrixAt(i, _m.compose(_p, _q, _s.setScalar(Math.max(1e-4, BS * k)))); m.setColorAt(i, tint > 0.5 ? _c.copy(pale).lerp(own, 2 * tint - 1) : _c.copy(b.tone).lerp(pale, 2 * tint));
    }); for (const { m } of N.sets) m.instanceColor.needsUpdate = true;
    N.foot(b => b.there); { const u = K.gone && t < K.full - 1 ? 1 - ramp(K.gone[0], K.gone[0] + 0.25, t) : fresh ? clamp((t - K.full + 0.16) / 0.42) : 1; N.stG.visible = u > 0; N.stG.scale.setScalar(u < 1 ? Math.max(1e-3, K.gone && t < K.full - 1 ? sm(u) : eBack(u, 1.4)) : 1); }
    const g = K.turns ? ramp(K.word + 1.2, K.word + 2.3, t) : 0; world.uGlint.value.set(lerp(-4.4, 5.6, g), 0.42, 0.55 * Math.sin(Math.PI * g));
  };

  // ---- the bear. It does few things, one after the other: it takes the block, bows its head over it with its eyes closed, sends it up,
  // and simply looks up, quite still, while the star goes round; then it looks at you, and nods. Its eyes go first, its head comes after
  // them, and its body last. nod: up (-) or down; look: where its eyes look, to the right and up
  const NOD = flow(C, [[0, 4, 0.55], [K.close, 13, 0.60], [K.go - 0.30, -44, 1.05], [K.on + 0.8, -40, 2.4], [K.lit - 0.30, -46, 1.2], [K.look, -9, 1.1], [K.bow, 18, 0.60], [K.bow + 0.48, -9, 1.05], [K.back, -30, 1.0], [C - 0.55, -5, 0.85]]);
  const TURN = flow(C, [[0, 9, 0.60], [K.go - 0.30, 4, 0.9], [K.on + 0.2, -8, 2.4], [K.lit - 0.10, 3, 1.2], [K.look, -2.5, 1.0], [K.back - 0.20, -11, 1.0], [K.back + 0.55, 6, 1.0]]);      // (-2.5: straight at you, for it sits turned by as much)
  const TILT = flow(C, [[K.close, 3.5, 0.60], [K.go - 0.30, 0, 0.9]]);
  const SIDE = flow(C, [[0, 0.016, 0.30], [K.close + 0.3, 0.006, 0.4], [K.look - 0.06, 0, 0.35], [K.back - 0.25, -0.022, 0.5], [K.back + 0.50, 0.022, 0.5]]), HIGH = flow(C, [[0, -0.022, 0.30], [K.wide - 0.06, 0.034, 0.34], [K.look - 0.06, 0.010, 0.40], [K.back - 0.06, 0.030, 0.40], [C - 0.50, -0.014, 0.40]]);
  const OPEN = -0.92, blink = (t, a = 1) => [[t, -0.88 * a], [t + 0.09, 1], [t + 0.21, OPEN]];
  const SHUT = keys([[0, OPEN], [K.close, OPEN], [K.close + 0.24, 1], [K.wide, 1], [K.wide + 0.20, -0.92], ...blink(K.on + 1.05), [K.on + 1.6, -0.88], ...blink(K.look + 0.12), [K.bow + 0.05, OPEN], [K.bow + 0.24, 1], [K.bow + 0.70, 1], [K.bow + 0.87, OPEN], ...(K.turns ? [] : blink(K.back - 0.1)), [C, OPEN]]), breaths = C / Math.round(C / 3.5);
  S.bear = t => {
    star(Math.max(K.go, t - 0.10), _p); const x = clamp(_p.x / 3.1, -1, 1), up = sr(K.star, K.on, t) * (1 - sr(K.look - 0.20, K.look + 0.05, t)), rest = K.turns ? sr(K.calm + 0.6, K.calm + 2.4, t) * (1 - sr(K.back - 1.2, K.back - 0.2, t)) : 0, v = ((t - K.calm) % 3.7) - 2.4, wink = rest > 0.5 && v > 0 && v < 0.21 ? 1.92 * Math.sin(Math.PI * v / 0.21) : 0, air = Math.sin(TAU * t / breaths);
    return { nod: NOD(t) + 0.5 * air, lean: LEAN(t) + 0.35 * air, turn: W * TURN(t) + 6 * x * rest, tilt: W * TILT(t), shut: SHUT(t) + wink, look: [W * SIDE(t) + x * (0.022 * up + 0.020 * rest), HIGH(t)], lift: arms(LIFT(t), FREE(t)) };
  };

  // ---- everything, t seconds after the block came into the bear's hands. fresh: the number is only now being made. since: no dust that
  // is older than that. change: something that alters the bear's movements
  const qf = new Qt(), STUD = qAx(Z, -Math.PI / 2);      // (its stud down)
  S.at = (t, fresh = true, since = -1e6, change) => {
    t = ((t % C) + C) % C; N.held = t < K.go; const B = S.bear(t); N.pose(change ? change(B) : B);
    // the block in the air: it rises upright, turns about itself, slowly at first, and gets brighter and brighter, until it is a star; and on the way home the other way round
    const up = ramp(K.go, K.star, t), down = ramp(C - 0.22, C, t), fly = t >= K.go && (up < 1 || down > 0); N.yours.visible = N.held || fly;
    if (fly) { star(t, _p); const k = up < 1 ? 1 - sm((up - 0.80) / 0.20) : sm(down / 0.6); if (up < 1) _q.slerpQuaternions(QGO, STUD, sm(up / 0.55)).premultiply(qAx(UP, 0.8 * TAU * up * up)); else _q.slerpQuaternions(STUD, QEND, sm(down)).premultiply(qAx(UP, -0.5 * TAU * (1 - down) ** 2)); N.yours.position.copy(_p); N.bear.body.worldToLocal(N.yours.position); N.bear.body.getWorldQuaternion(qf).invert(); N.yours.quaternion.copy(qf).multiply(_q); N.yours.scale.setScalar(Math.max(1e-3, k)); N.yours.updateMatrixWorld(true); }
    N.uGlow.value = up > 0 && up < 1 ? 0.12 + 0.75 * up * up : down > 0 ? 0.7 * (1 - down) : Math.max(0.34 * Math.exp(-3.4 * t) * (t < K.go ? 1 : 0), 0.12 * fade(t, K.close, K.close + 0.4, K.go, K.go + 0.1));
    // the star
    const k = t < K.star - 0.05 ? 0 : eBack(clamp((t - K.star + 0.05) / 0.26), 2.4) * (1 - sm(ramp(C - 0.22, C - 0.08, t))), hot = k * (1 + 0.9 * Math.exp(-5 * Math.max(0, t - K.star))); gem.visible = haze.visible = k > 0.01; star(t, _p);
    if (gem.visible) { const size = t > K.calm && K.turns ? 0.40 : 0.44; gem.position.copy(_p); gem.quaternion.copy(camera.quaternion).multiply(_q.setFromAxisAngle(Z, -1.7 * (t - K.full) - 0.3)).multiply(qAx(UP, 0.42 * Math.sin(1.9 * t))).multiply(qAx(X, -0.2)); gem.scale.setScalar(Math.max(1e-3, size * k)); haze.position.copy(_p).addScaledVector(eye.f, 0.12); haze.quaternion.copy(camera.quaternion); haze.scale.setScalar(1.25 * (0.9 + 0.1 * Math.sin(9 * t)) * Math.max(1e-3, Math.min(1.7, hot))); HAZE.uK.value = 0.9; HAZE.uTurn.value = 0.35 * Math.sin(0.9 * t); }
    world.uStar.value.set(_p.x, _p.y, _p.z, 0.95 * hot); trail(t, k * (1 - sm(ramp(C - 0.5, C - 0.1, t)))); dustM.uniforms.uT.value = t; dustM.uniforms.uFrom.value = since; number(t, fresh);
  };
  S.before = t => { gem.visible = haze.visible = tail.visible = false; world.uStar.value.w = 0; world.uGlint.value.z = 0; N.uGlow.value = 0; dustM.uniforms.uT.value = t; dustM.uniforms.uFrom.value = 0; number(t, true); };
  S.color = hex => { const c = ink(hex), h = {}; c.getHSL(h); if (h.l > 0.62) c.setHSL(h.h, Math.min(1, h.s * 1.15), 0.62); LIGHT.uOwn.value.copy(c); };
  return S;
}
