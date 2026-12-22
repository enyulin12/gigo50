// 春麗熊, exactly the real one: shape and colours come from 智高's own drawing in SOLIDWORKS, 春麗熊(坐下): the legs turned forward
// at the hip, the soles towards you. Every part is stiff, as it is on the toy, and moves only where the toy moves: the head
// on its stud, the arms about the studs in the sides of the body, the legs about the pin through the hip. Its hands are
// clips, just wide enough for the stud of a block.
// 1 is one block (2 cm). y is up, it looks towards +z; its own middle is the middle of its seat.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { sm } from './util.js';
import { plastic, open, ink } from './plastic.js';

export const mesh = (g, m, to, at) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; if (at) o.position.set(...at); if (to) to.add(o); return o; };
export function plate(shape, depth, b, seg = 48, thin = 0) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: depth - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b - thin, bevelSegments: 4, curveSegments: seg }); g.translate(0, 0, b); g.deleteAttribute('uv');
  // (the rim is rounded, the face quite flat)
  const o = toCreasedNormals(g, 0.6), p = o.attributes.position, n = o.attributes.normal; for (let i = 0; i < p.count; i += 3) if (Math.max(p.getZ(i), p.getZ(i + 1), p.getZ(i + 2)) - Math.min(p.getZ(i), p.getZ(i + 1), p.getZ(i + 2)) < 1e-6) for (let k = i; k < i + 3; k++) n.setXYZ(k, 0, 0, p.getZ(k) > depth / 2 ? 1 : -1); return open(o); }
const turned = (P, n) => { const g = new THREE.LatheGeometry(P.map(p => new THREE.Vector2(p[0], p[1])), n); g.deleteAttribute('uv'); return open(g); };

// ---- its colours: [as the drawing says, as they are used here: so that in this light they come out as in 智高's own pictures of it]
const PAINT = [[[1, 0.4, 0.13], '#ee7818'], [[0.5, 0, 0], '#7a1c12'], [[0.49, 0.235, 0.016], '#7c2c14'], [[0, 0, 0], '#0c0c0e'], [[0.46, 0.745, 0.855], '#3fb2d6'], [[0, 0.39, 1], '#0f52ea'], [[0.15, 0.15, 0.15], '#262628'], [[1, 1, 1], '#e8e8e4']];
// (the lock on its forehead is drawn by itself, further down)
const paintOf = c => { const i = PAINT.map(([k], i) => [Math.hypot(k[0] - c[0], k[1] - c[1], k[2] - c[2]), i]).sort((a, b) => a[0] - b[0])[0][1]; return ink(PAINT[i === 1 ? 0 : i][1]); };
const C3 = h => { const c = ink(h); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };
export function shapes(K) {
  const out = {}, inks = K.colors.map(paintOf);
  for (const [name, o] of Object.entries(K.parts)) {
    const n = o.pos.length / 3, g = new THREE.BufferGeometry(), c = new Float32Array(3 * n); let i = 0, was = 0;
    for (const [k, m] of o.col) for (let e = i + m; i < e; i++) inks[k].toArray(c, 3 * i);
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(o.pos, v => v / 2000), 3)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(o.nrm, v => v / K.n), 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(o.idx.map(d => (was += d)));
    out[name] = open(g, i => o.ao[i] / 100);
  }
  return out;
}

export const SEAT = 0.508, HIP = 0.725, NECK = 2.025, SHOULDER = 1.525;
// the hand: where the middle of the clip is, seen from the shoulder when the arm points straight ahead (one block out from the
// middle of the body, one block forward), and how high its upper side is
export const CLIP = { x: 1, z: 1, top: 0.264 };
export function makeBear(K, room) {
  const S = shapes(K), g = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(); g.add(body); body.position.y = -SEAT; body.add(head); head.position.y = NECK;
  // (its plastic is satin, not as shiny as the lacquer of the number)
  const satin = { rough: 0.44, coat: 0.30, coatRough: 0.34, room }, skin = o => plastic({ vertex: true, ...satin, ...o });
  mesh(S.body, skin({ bevel: [[0, 1.525, 0], [0.5, 0.5, 0.5], 0.016] }), body); mesh(S.hip, skin({}), body);
  // (what one sees under the head when it looks up: the hollow round its stud has a floor)
  { const g = new THREE.PlaneGeometry(0.89, 0.89, 12, 12), a = g.attributes.position; open(g, i => 0.36 + 0.24 * sm((0.445 - Math.max(Math.abs(a.getX(i)), Math.abs(a.getY(i)))) / 0.16)); g.rotateX(-Math.PI / 2); mesh(g, plastic({ color: PAINT[5][1], ...satin }), body, [0, 1.94, 0]); }
  // the legs turn about the pin through the hip
  const legs = [S.legL_view, S.legR_view].map(s => { const p = new THREE.Group(); p.position.y = HIP; body.add(p); mesh(s, skin({}), p).position.y = -HIP; return p; });
  // (the lock lies between two circles: measured on the drawing, to a hundredth of a millimetre)
  mesh(S.head, skin({ bevel: [[0, 2.525, 0], [0.5, 0.5, 0.5], 0.016], draw: { main: `float lock = cover(length(q.xy - vec2(-0.10589, 2.97018)) - 0.19519) * cover(0.17472 - length(q.xy - vec2(-0.22486, 2.87899))); col = mix(col, ${C3(PAINT[1][1])}, lock * step(0.45, q.z) * step(0.5, nq.z));` } }), head).position.y = -NECK;
  mesh(S.muzzle, skin({}), head).position.y = -NECK;
  mesh(S.nose, skin({ rough: 0.3 }), head).position.y = -NECK;
  // (the drawing gives the rings on its head and its eyes as many-sided shapes: here they are really round, of the same size)
  const EAR = [0.25, 3.325], ring = (() => { const P = [], e = 0.014, h = 0.0645; for (const [r, z, a] of [[0.175 - e, h - e, 0], [0.125 + e, h - e, 1], [0.125 + e, e - h, 2], [0.175 - e, e - h, 3]]) for (let i = 0; i <= 5; i++) { const q = (a + i / 5) * Math.PI / 2; P.push([r + e * Math.cos(q), z + e * Math.sin(q)]); } P.push(P[0]); const g = turned(P, 96); g.rotateX(Math.PI / 2); return g; })();
  { const g = S.ears, p = g.attributes.position, on = v => { const d = Math.hypot(Math.abs(p.getX(v)) - EAR[0], p.getY(v) - EAR[1]); return d > 0.115 && d < 0.185; }, idx = [], a = g.index.array; for (let i = 0; i < a.length; i += 3) if (!(on(a[i]) && on(a[i + 1]) && on(a[i + 2]) && Math.max(p.getY(a[i]), p.getY(a[i + 1]), p.getY(a[i + 2])) > 3.205)) idx.push(a[i], a[i + 1], a[i + 2]); g.setIndex(idx); }
  const black = plastic({ color: PAINT[6][1], ...satin }); for (const s of [-1, 1]) mesh(ring, black, head, [s * EAR[0], EAR[1] - NECK, 0]);
  mesh(S.ears, skin({ side: THREE.DoubleSide }), head).position.y = -NECK;
  // the eyes: half open, as they are; they can close (uShut): the lid comes down to the lower rim, takes the colour of the head, and a
  // dark line stays; and they can look to the side, and up (uLook)
  const shut = { value: 0 }, gaze = { value: new THREE.Vector2() };
  const look = plastic({ color: PAINT[0][1], ...satin, uniforms: { uShut: shut, uLook: gaze }, draw: { head: 'uniform float uShut; uniform vec2 uLook;', main: `float r = length(q.xy), lid = q.y + uShut * 0.74 * sqrt(max(0.0, 0.015625 - q.x * q.x)); vec3 low = mix(${C3(PAINT[7][1])}, ${C3(PAINT[3][1])}, max(cover(length(q.xy - uLook) - 0.083), smoothstep(0.55, 0.85, uShut))); vec3 e = mix(mix(${C3(PAINT[2][1])}, col * 0.94, smoothstep(0.40, 0.95, uShut)), low, cover(lid)); col = mix(col, e, cover(r - 0.125));` } });
  for (const s of [-1, 1]) { const e = mesh(open(new THREE.CircleGeometry(0.133, 72)), look, head, [s * 0.325, 2.835 - NECK, 0.5008]); e.castShadow = false; }
  // the arms, each on its own stud; at rest they point straight ahead
  const arms = [-1, 1].map((d, i) => {
    const q = i ? S.armB : S.armA, p = q.attributes.position; q.translate(-0.5 * d, -SHOULDER, 0);
    { const t = q.index.array, k = []; for (let v = 0; v < t.length; v += 3) if (Math.min(d * p.getX(t[v]), d * p.getX(t[v + 1]), d * p.getX(t[v + 2])) > -0.02) k.push(t[v], t[v + 1], t[v + 2]); q.setIndex(k); }   // (without the peg that sits inside the block)
    const g = new THREE.Group(); g.position.set(0.5 * d, SHOULDER, 0); body.add(g); mesh(q, skin({ side: THREE.DoubleSide }), g); return g;
  });
  return { g, body, head, arms, legs, shut, gaze, S };
}
