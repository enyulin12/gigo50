// What the side of the cake wears: a rope of white icing hung in bows, a string of golden pearls under each of them, and where
// two bows meet, a small block set like a jewel, its stud towards you. Round the foot, a border of white icing.
// (Only what can be seen from the front: nobody ever walks round this cake.)
import * as THREE from 'three';
import { V3, Qt, UP, lerp, sm, qAx } from './util.js';
import { plastic, open, ink } from './plastic.js';

const TAU = 2 * Math.PI, X = new V3(1, 0, 0), BOWS = 14, A = Math.PI / BOWS, DROP = 0.35, LOW = 0.60, HANG = 0.20;      // half a bow; how far the icing hangs, how far the pearls; and from where
const SUGAR = ['#f3bd45', '#f58fb0', '#f3bd45', '#5cc6da'], JEWELS = ['#f1bb1c', '#3a78e8', '#f0779c', '#cfe744', '#f2853f'];
// the light that all this takes from the turquoise behind it: for the paint of the side
export const sideShade = (R, TOP, FLOOR) => { const f = v => v.toFixed(5); return `{ float a = atan(q.x, q.z) / ${f(2 * A)}, u = 2.0 * (fract(a + 0.5) - 0.5), y1 = ${f(-TOP - HANG)} - ${f(DROP)} * (1.0 - u * u), e = 1.0 / sqrt(1.0 + ${f((2 * DROP / (A * R)) ** 2)} * u * u), d = (q.y - y1 + 0.03) * e;
  shade *= 1.0 - 0.34 * exp(-d * d / 0.0095); d = q.y - ${f(FLOOR + 0.16)}; shade *= 1.0 - 0.38 * exp(-max(0.0, d) / 0.075); d = ${f(-TOP)} - q.y; shade *= 1.0 - 0.34 * exp(-max(0.0, d) / 0.085); }`; };

// page: with fewer points, and without a shadow of its own (what it takes from the light is in the paint of the side)
export function makeDress({ scene, brick, paint, R, TOP, FLOOR, gold, page, room }) {
  const Y = -TOP - HANG, hang = (u, d) => Y - d * (1 - u * u), at = (a, y, out, o) => o.set(Math.sin(a) * (R + out), y, Math.cos(a) * (R + out)), g = new THREE.Group(), S = { g }; scene.add(g);
  const _m = new THREE.Matrix4(), _p = new V3(), _q = new Qt(), _s = new V3(), icing = plastic({ color: '#ecebe6', rough: 0.5, coat: 0.3, coatRough: 0.35, room });
  const many = (geo, mat, list) => { const m = new THREE.InstancedMesh(geo, mat, list.length); m.castShadow = !page; m.receiveShadow = true; m.frustumCulled = false; list.forEach((o, i) => { m.setMatrixAt(i, _m.compose(o.p || _p.set(0, 0, 0), o.q || _q.identity(), _s.setScalar(o.s || 1))); if (o.hex) m.setColorAt(i, ink(o.hex)); }); g.add(m); return m; };
  // the icing: three strands turned round each other, thicker in the middle of the bow
  const rope = (() => {
    const n = page ? 56 : 84, m = page ? 15 : 24, P = [], D = [], idx = [], p = new V3(), a = new V3(), b = new V3(), t = new V3(), o = new V3(), s = new V3(), on = (u, q) => at(u * A, hang(u, DROP), 0.028, q);
    for (let i = 0; i <= n; i++) {
      const u = -1 + 2 * i / n, r = lerp(0.036, 0.074, (1 - u * u) ** 0.8); on(u, p); on(u - 1e-3, a); on(u + 1e-3, b); t.subVectors(b, a).normalize(); o.set(Math.sin(u * A), 0, Math.cos(u * A)); s.crossVectors(t, o).normalize(); o.crossVectors(s, t);
      for (let j = 0; j < m; j++) { const w = TAU * j / m, k = Math.cos(3 * w + 30 * u), f = r * (1 + 0.20 * (k > 0 ? k : 0.75 * k)); P.push(...['x', 'y', 'z'].map(c => p[c] + f * (Math.cos(w) * o[c] + Math.sin(w) * s[c]))); D.push(lerp(0.42, 1, sm(0.55 + 0.6 * Math.cos(w))) * lerp(0.50, 1, sm(0.5 + 0.5 * k))); if (i < n) { const c = i * m + j, d = i * m + (j + 1) % m; idx.push(c, d, c + m, d, d + m, c + m); } }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(idx); g.computeVertexNormals(); return open(g, i => D[i]);
  })(), bows = Array.from({ length: 9 }, (_, i) => 2 * A * (i - 4));
  many(rope, icing, bows.map(a => ({ q: qAx(UP, a) })));
  // the pearls
  const ball = open(page ? new THREE.SphereGeometry(1, 14, 10) : new THREE.SphereGeometry(1, 24, 16)), N = 13, pearls = []; for (const a of bows) for (let k = 0; k < N; k++) { const u = 2 * (k + 0.5) / N - 1; pearls.push({ p: at(a + u * A, hang(u, LOW), 0.02, new V3()), s: lerp(0.027, 0.052, 1 - Math.abs(u)) }); } many(ball, gold, pearls);
  // a fine golden line where the white top ends
  { const n = 96, step = 0.062 / R; many(open(page ? new THREE.SphereGeometry(1, 8, 6) : new THREE.SphereGeometry(1, 12, 8)), gold, Array.from({ length: 2 * n + 1 }, (_, i) => ({ p: at((i - n) * step, -TOP - 0.028, 0.012, new V3()), s: 0.027 }))); }
  // the jewels (on the page of few points: there they are a dozen dots of the screen wide)
  const small = () => {
    const P = [], M = [], O = [], put = (g, o) => { g = g.toNonIndexed(); P.push(...g.attributes.position.array); M.push(...g.attributes.normal.array); O.push(...Array(g.attributes.position.count).fill(o)); }, h = 0.5; put(new THREE.BoxGeometry(1, 1, 1), 1);
    { const s = new THREE.CylinderGeometry(0.17, 0.19, 0.34, 14); s.rotateZ(-Math.PI / 2); s.translate(h + 0.17, 0, 0); put(s, 0.94); const c = new THREE.RingGeometry(0.20, 0.37, 4, 1, Math.PI / 4); c.rotateY(Math.PI / 2); c.translate(h + 0.003, 0, 0); put(c, 0.55); }
    for (let i = 0; i < 4; i++) { const c = new THREE.CircleGeometry(0.22, 16); c.translate(0, 0, h + 0.003); c.rotateX(i * Math.PI / 2); put(c, 0.34); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(M, 3)); return open(g, i => O[i]);
  };
  many(brick, paint({ room }), Array.from({ length: 10 }, (_, i) => { const a = 2 * A * (i - 4.5); return { p: at(a, Y + 0.005, 0.085, new V3()), q: qAx(UP, a - Math.PI / 2).multiply(qAx(X, Math.PI / 4)), s: 0.215, hex: JEWELS[(i + 2) % JEWELS.length] }; }));
  // the border at the foot
  const n = 33, step = 0.186 / (R + 0.06); many(ball, icing, Array.from({ length: 2 * n + 1 }, (_, i) => ({ p: at((i - n) * step, FLOOR + 0.092, 0.05, new V3()), s: 0.104 })));
  return S;
}
