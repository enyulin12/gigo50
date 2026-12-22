// The picture in three dimensions: the finished "50" with its full "0", as the film leaves it, and the one
// block that is yours. It rises out of the middle of the "0", floats, takes the colour you give it, turns
// its blank side to you to be written on, becomes a key, and goes straight down into the hollow again; and a
// ripple in your colour runs out from there over everything. Then the "0" is a door, your block its key: it opens, and
// behind it is the next year (next.js).
// The page is not known here: app.js says where on the screen there is room (layout) and what happens next
// (rise, face, key, push), and hears a cue for every sound.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { V3, Qt, UP, DEG, clamp, lerp, sm, sm5, ramp, sr, eOut, eBack, qAx, pchip } from './util.js';
import { B, PIECES, TOP, WHEEL, LAND } from './fifty.js';
import { FACE, inkOn, paintOf, hollow } from './colors.js';
import { makeFx } from './fx.js';

const FLOAT = 6.1, NEAR = 1.75;                    // how high it floats, and how far above the hollow it waits
const DOOR = { x0: 7.5, x1: 11.5, z0: 0.5, z1: 7.5 }, Z = new V3(0, 0, 1);      // the inside of the "0"
const FONT_NUM = 'Jost, "Noto Sans TC", sans-serif';
const rnd = Math.random, any = a => a[Math.floor(rnd() * a.length)];
const color = h => new THREE.Color(h), WHITE = color('#ffffff');

// ---- the ripple (as in the film): two rings of wave, and then everything is still. The first runs out over
// the whole "50", the second is softer and dies away at the edge of the "0"
const WAVE = { N: 2, T: 0.8, L: 6.4, A0: 0.38, A: 0.2, near: 2.3, still: 0.1, lean: 0.75, out: [4.4, 7.8] };
const RUN = WAVE.T * (WAVE.N + 11 / WAVE.L);       // when the last of it has passed the far end of the "5"
function swell(x, z, tau, o) {
  const dx = x - LAND.x, dz = z - LAND.z, d = Math.hypot(dx, dz), ph = tau / WAVE.T - d / WAVE.L;
  o.h = o.gx = o.gz = o.c = 0; o.n = -1;
  if (ph <= 0 || ph >= WAVE.N) return o;
  const n = Math.floor(ph), u = 2 * Math.PI * (ph - n), v = Math.min(1, d / WAVE.near), up = 1 - WAVE.still, far = n ? 1 - sm(ramp(WAVE.out[0], WAVE.out[1], d)) : 1;
  const A0 = n ? WAVE.A : WAVE.A0, A = A0 * (WAVE.still + up * sm(v)), dA = v < 1 ? A0 * up * 6 * v * (1 - v) / WAVE.near : 0;
  o.n = n; o.c = far * (0.5 - 0.5 * Math.cos(u)); o.h = A * o.c;
  if (d > 1e-3) { const g = (dA * o.c - far * A * Math.PI * Math.sin(u) / WAVE.L) / d; o.gx = g * dx; o.gz = g * dz; }
  return o;
}
const _s = {}, _u = new V3();
function ride(x, z, y, tau, p, q) {                // where a thing standing at (x, z), its middle y up, goes as the wave passes under it
  const s = swell(x, z, tau, _s); _u.set(-s.gx * WAVE.lean, 1, -s.gz * WAVE.lean).normalize();
  q.setFromUnitVectors(UP, _u); p.set(x, s.h, z).addScaledVector(_u, y); return s;
}
// tint one colour with another by way of light, the way a lit thing does, so no two of them ever meet in mud
function tint(k, to, a) {
  if (a <= 0.002) return k;
  const m = 0.42 * Math.sin(Math.PI * Math.min(1, a)); k.lerp(to, sr(0.15, 0.85, a));
  k.r += (1 - k.r) * m; k.g += (1 - k.g) * m; k.b += (1 - k.b) * m; return k;
}

// ---- shapes
async function getJSON(url, got) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
  if (!r.body || !r.body.getReader) { const t = await r.text(); got(t.length); return JSON.parse(t); }
  const rd = r.body.getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; got(value.length); }
  const all = new Uint8Array(n); let o = 0; for (const p of parts) { all.set(p, o); o += p.length; }
  return JSON.parse(new TextDecoder().decode(all));
}
// a block's shape from its drawing, darker where it is hollow, like the real thing
export function blockGeo(j, arc) {
  const g = new THREE.BufferGeometry(), n = j.pos.length / 3, c = new Float32Array(n * 3);
  g.setAttribute('position', new THREE.Float32BufferAttribute(j.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(j.nrm, 3)); g.setIndex(j.idx);
  for (let i = 0; i < n; i++) {
    const x = j.pos[3 * i], y = j.pos[3 * i + 1], z = j.pos[3 * i + 2];
    const deep = arc ? Math.min(0.5 - x, 0.5 - z, 0.5 - Math.abs(y), 1 - Math.hypot(x - 0.5, z - 0.5)) : 0.5 - Math.max(Math.abs(x), Math.abs(y), Math.abs(z));
    c[3 * i] = c[3 * i + 1] = c[3 * i + 2] = 1 - 0.58 * sm(deep / 0.075);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeBoundingSphere(); return g;
}
// The hole in the front of your block fills the screen while you write, so it gets edges that are really round:
// the same steps as in the drawing (a shallow rim, then the hole), turned in one go and laid just over the original
function roundHole() {
  const N = 96, z0 = 0.5008, z1 = 0.4908, z2 = 0.2012, R1 = 0.218, R2 = 0.1968, f = 0.0035, P = [], add = (r, z, nr, nz, cut) => P.push([r, z, nr, nz, cut]);
  const lip = (R, z) => { for (let i = 0; i <= 4; i++) { const t = i / 4 * Math.PI / 2; add(R + f - f * Math.sin(t), z - f + f * Math.cos(t), -Math.sin(t), Math.cos(t)); } };
  add(0.2232, z0, 0, 1); lip(R1, z0); add(R1, z1, -1, 0); add(R1, z1, 0, 1, true); lip(R2, z1); const cut = P.length; for (let i = 1; i <= 6; i++) add(R2, lerp(z1 - f, z2, i / 6), -1, 0); add(R2, z2, 0, 1, true); add(0, z2, 0, 1);
  const pos = [], nor = [], col = [], idx = [], W = N + 1; let half = 0;
  P.forEach(([r, z, nr, nz], k) => { if (k === cut) half = idx.length; const c = 1 - 0.58 * sm((0.5 - z) / 0.075); for (let i = 0; i <= N; i++) { const a = i / N * 2 * Math.PI, u = Math.cos(a), v = Math.sin(a); pos.push(r * u, r * v, z); nor.push(nr * u, nr * v, nz); col.push(c, c, c); if (k && i < N && !P[k][4]) { const p = (k - 1) * W + i, q = k * W + i; idx.push(p, p + 1, q, q, p + 1, q + 1); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.addGroup(0, half, 0); g.addGroup(half, idx.length - half, 1); return g;      // (0: the shallow rim, 1: the hole itself)
}
// one piece in the "0": its cells as a single soft shape, a hairline apart from its neighbours
const LOOK = { gap: 0.035, bev: 0.045, rad: 0.03 };
function pieceGeo(P, fine) {
  const S = new Set(P.cells.map(c => c.join())), has = (i, j) => S.has(i + ',' + j), ed = [];
  for (const [i, j] of P.cells) {
    if (!has(i, j - 1)) ed.push([i, j, i + 1, j]);
    if (!has(i + 1, j)) ed.push([i + 1, j, i + 1, j + 1]);
    if (!has(i, j + 1)) ed.push([i + 1, j + 1, i, j + 1]);
    if (!has(i - 1, j)) ed.push([i, j + 1, i, j]);
  }
  const from = new Map(ed.map(e => [e[0] + ',' + e[1], e])), loop = []; let e = ed[0], guard = 0;
  do { loop.push([e[0], e[1]]); e = from.get(e[2] + ',' + e[3]); } while (e && e !== ed[0] && ++guard < 64);
  const n = loop.length, d = LOOK.gap / 2 + LOOK.bev, r = LOOK.rad, sh = new THREE.Shape(); let first = true;
  for (let k = 0; k < n; k++) {
    const a = loop[(k + n - 1) % n], p = loop[k], b = loop[(k + 1) % n];
    const ax = Math.sign(p[0] - a[0]), ay = Math.sign(p[1] - a[1]), bx = Math.sign(b[0] - p[0]), by = Math.sign(b[1] - p[1]), cr = ax * by - ay * bx;
    if (cr === 0) continue;
    const vx = 7.5 + 0.5 * p[0] - P.cx + d * (-ay - by), vz = 0.5 + 0.5 * p[1] - P.cz + d * (ax + bx);
    if (cr > 0) { sh[first ? 'moveTo' : 'lineTo'](vx - ax * r, -(vz - ay * r)); sh.quadraticCurveTo(vx, -vz, vx + bx * r, -(vz + by * r)); } else sh[first ? 'moveTo' : 'lineTo'](vx, -vz);
    first = false;
  }
  sh.closePath();
  const h = 0.5 - LOOK.gap, b = LOOK.bev;
  let g = new THREE.ExtrudeGeometry(sh, { depth: h - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: fine ? 3 : 1, curveSegments: fine ? 4 : 2 });
  g.rotateX(-Math.PI / 2); g.computeBoundingBox(); g.translate(0, -(g.boundingBox.min.y + g.boundingBox.max.y) / 2, 0); g.deleteAttribute('uv');
  g = toCreasedNormals(g, 50 * DEG); g.computeBoundingSphere(); return g;
}
const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; if (f) f(c.getContext('2d'), w, h); return c; };

export async function makeStage({ gl, fxc, cue, still, onLoad }) {
  const renderer = new THREE.WebGLRenderer({ canvas: gl, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  const ANI = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANI; return t; };
  let got = 0; const load = n => { got += n; onLoad(Math.min(1, got / 391538)); };
  // (found from where this program stands, not from the address of the page, which may be the English one by then)
  const part = n => getJSON(new URL(`../models/${n}.json`, import.meta.url), load), [cj, aj] = await Promise.all([part('cube'), part('arc')]);
  const cube = blockGeo(cj, false), arc = blockGeo(aj, true);

  // ---- the white room and its light
  const scene = new THREE.Scene(), PAPER = scene.background = color('#ffffff'); scene.fog = new THREE.Fog(0xffffff, 20, 60);
  const room = () => { const p = new THREE.PMREMGenerator(renderer); scene.environment = p.fromScene(new RoomEnvironment(), 0.04).texture; p.dispose(); }; room(); scene.environmentIntensity = 0.75;
  gl.addEventListener('webglcontextrestored', () => { room(); if (N) N.scene.environment = scene.environment; renderer.shadowMap.needsUpdate = dirty = true; });
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 400);
  const sun = new THREE.DirectionalLight(0xffffff, 2.4), fill = new THREE.DirectionalLight(0xeef4ff, 0.5);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; sun.shadow.camera.near = 1; sun.shadow.camera.far = 60;
  scene.add(new THREE.HemisphereLight(0xffffff, 0xdde3ec, 0.6), sun, sun.target, fill, fill.target);
  const flat = (w, h, m, order) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.rotation.x = -Math.PI / 2; o.renderOrder = order; scene.add(o); return o; };
  const OVER = { depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -8 };
  const ground = flat(600, 600, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), -10);
  const shade = flat(600, 600, new THREE.ShadowMaterial({ opacity: 0.12, ...OVER }), 0); shade.position.y = 0.001; shade.receiveShadow = true;
  // (and the same floor with an opening in it, for the moment when the "0" is a door)
  const v2 = p => new THREE.Vector2(...p), sheetOf = new THREE.Shape([[-300, -300], [300, -300], [300, 300], [-300, 300]].map(v2)); sheetOf.holes.push(new THREE.Path([[DOOR.x0, -DOOR.z0], [DOOR.x0, -DOOR.z1], [DOOR.x1, -DOOR.z1], [DOOR.x1, -DOOR.z0]].map(v2)));
  const whole = ground.geometry, holed = new THREE.ShapeGeometry(sheetOf), gap = { value: 0 }, hole = on => { if (gap.value === +on) return; gap.value = +on; ground.geometry = shade.geometry = on ? holed : whole; }; shade.geometry = whole;

  // ---- the fifty years: all the straight blocks in one go, the round corners in another
  const lacquer = new THREE.MeshPhysicalMaterial({ roughness: 0.36, clearcoat: 0.6, clearcoatRoughness: 0.22, vertexColors: true });
  const sets = [[cube, B.filter(b => !b.corner)], [arc, B.filter(b => b.corner)]].map(([geo, list]) => {
    const m = new THREE.InstancedMesh(geo, lacquer, list.length); m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
    list.forEach((b, i) => { b.col = color(b.hex); m.setColorAt(i, b.col); }); scene.add(m); return { m, list };
  });
  // a soft shadow under each of them
  {
    const c = tex(canvas(128, 128, x => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(22,38,64,.55)'); g.addColorStop(0.45, 'rgba(22,38,64,.24)'); g.addColorStop(1, 'rgba(22,38,64,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }));
    const geo = mergeGeometries(B.map(b => new THREE.PlaneGeometry(1.75, 1.75).rotateX(-Math.PI / 2).translate(b.p.x, 0.003, b.p.z)));
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: c, transparent: true, toneMapped: false, opacity: 0.36, ...OVER, polygonOffsetUnits: -12 })); m.renderOrder = 1; scene.add(m);
    m.material.onBeforeCompile = s => {                  // (no shadow hangs in the open door)
      s.uniforms.uGap = gap; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vOn;').replace('#include <project_vertex>', '#include <project_vertex>\nvOn = (modelMatrix * vec4(transformed, 1.0)).xz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vOn; uniform float uGap;').replace('#include <clipping_planes_fragment>', `if (uGap > 0.5 && vOn.x > ${DOOR.x0.toFixed(1)} && vOn.x < ${DOOR.x1.toFixed(1)} && vOn.y > ${DOOR.z0.toFixed(1)} && vOn.y < ${DOOR.z1.toFixed(1)}) discard;`);
    };
  }
  // and its year, printed on top along the lower edge: all of them on one sheet
  const years = (() => {
    const PX = 80, CW = 252, CH = 96, N = 7, H = 0.15, HOLE = 0.25, M = 0.455, R = 0.87, cv = canvas(CW * N, CH * Math.ceil(B.length / N)), x = cv.getContext('2d');
    const pos = new Float32Array(B.length * 12), nor = new Float32Array(B.length * 12), col = new Float32Array(B.length * 12), uv = new Float32Array(B.length * 8), idx = [], map = tex(cv);
    B.forEach((b, n) => { const c = color(b.ink), a = 4 * n; for (let i = 0; i < 4; i++) { col.set([c.r, c.g, c.b], 12 * n + 3 * i); nor[12 * n + 3 * i + 1] = 1; } idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, vertexColors: true, transparent: true, depthWrite: false, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.renderOrder = 2; m.receiveShadow = true; m.frustumCulled = false; scene.add(m);
    // on a round corner there is no hole: the best free spot on the quarter disc
    const spot = (b, w, h) => {
      for (const s of [1, 0.92, 0.84, 0.76, 0.68]) {
        let bo = -1, bu = 0, bv = 0;
        for (let v = -0.45; v <= 0.45; v += 0.01) for (let u = -0.45; u <= 0.45; u += 0.01) {
          let sl = 9;
          for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const X0 = u + i * w * s / 2, Z0 = v + j * h * s / 2, X = X0 * b.s.x + Z0 * b.s.z, Z = X0 * b.dout.x + Z0 * b.dout.z; sl = Math.min(sl, M - X, M - Z, R - Math.hypot(X - 0.5, Z - 0.5)); }
          if (sl < 0) continue;
          const o = Math.min(sl, 0.05) + 0.25 * v - 0.05 * Math.abs(u); if (o > bo) { bo = o; bu = u; bv = v; }
        }
        if (bo > -1) return { u: bu, v: bv, s };
      }
      return { u: 0, v: 0, s: 0.6 };
    };
    const draw = () => {
      x.clearRect(0, 0, cv.width, cv.height); x.font = `500 ${PX}px ${FONT_NUM}`; x.fillStyle = '#ffffff'; x.textBaseline = 'alphabetic';
      const all = []; let widest = 0;
      B.forEach((b, n) => {
        const s = String(b.year), ms = [...s].map(c => x.measureText(c)), m0 = x.measureText(s), pad = 11, pen = []; let p = 0;
        for (const q of ms) { pen.push(p); p += q.width + 0.06 * PX; }
        const l = ms[0].actualBoundingBoxLeft, iw = l + pen[3] + ms[3].actualBoundingBoxRight, ih = m0.actualBoundingBoxAscent + m0.actualBoundingBoxDescent, X = (n % N) * CW, Y = Math.floor(n / N) * CH;
        [...s].forEach((c, i) => x.fillText(c, X + pad + l + pen[i], Y + pad + m0.actualBoundingBoxAscent));
        const w = iw + 2 * pad, h = ih + 2 * pad, k = H / ih, u0 = X / cv.width, u1 = (X + w) / cv.width, v1 = 1 - Y / cv.height, v0 = 1 - (Y + h) / cv.height;
        uv.set([u0, v0, u1, v0, u0, v1, u1, v1], 8 * n); all.push({ w: w * k / 2, h: h * k / 2 }); widest = Math.max(widest, iw * k);
      });
      B.forEach((b, n) => { b.lab = { ...all[n], ...(b.corner ? spot(b, widest, H) : { u: 0, v: (HOLE + M) / 2, s: 1 }) }; });
      map.needsUpdate = true; g.attributes.uv.needsUpdate = true;
    };
    draw();
    return { draw, m, set(n, b, p, q) { const L = b.lab, w = L.w * L.s, h = L.h * L.s; [[-w, h], [w, h], [-w, -h], [w, -h]].forEach(([i, j], c) => { _u.set(L.u + i, 0.5035, L.v + j).applyQuaternion(q).add(p); _u.toArray(pos, 12 * n + 3 * c); }); }, done() { g.attributes.position.needsUpdate = true; } };
  })();

  // ---- the pieces. They lie on two leaves, left and right of a seam that runs between them from top to bottom. The lower
  // layer never moves on its leaf (it shows only in the hollow and between the others): one mesh.
  const leaves = [new THREE.Group(), new THREE.Group()], leafOf = P => (P.cx < LAND.x - 1e-6 ? 0 : 1); scene.add(...leaves);
  const satin = (c, o) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.58, sheen: 0.18, sheenRoughness: 0.5, sheenColor: WHITE, emissive: c.clone().lerp(WHITE, 0.45), emissiveIntensity: 0, ...o });
  const under = satin(WHITE, { vertexColors: true, emissive: 0x000000 }); leaves.forEach((leaf, k) => {
    const m = new THREE.Mesh(mergeGeometries(PIECES.filter(p => !p.l && leafOf(p) === k).map(P => {
      const g = pieceGeo(P, false).translate(P.cx, 0.25, P.cz), n = g.attributes.position.count, k = color(WHEEL[P.ci]), a = new Float32Array(3 * n); for (let i = 0; i < n; i++) k.toArray(a, 3 * i);
      g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
    })), under); m.castShadow = m.receiveShadow = true; leaf.add(m);
  });
  for (const P of TOP) {
    P.col = color(WHEEL[P.ci]); P.from = P.col.clone(); P.to = P.col.clone(); P.tc = -9; P.dc = 0.1; P.tl = -9;
    P.mat = satin(P.col); P.mesh = new THREE.Mesh(pieceGeo(P, true), P.mat); P.mesh.castShadow = P.mesh.receiveShadow = true; P.mesh.position.set(P.cx, 0.75, P.cz); leaves[leafOf(P)].add(P.mesh);
  }

  // ---- the hollow in the middle, with a light in it in the colour of the block that belongs there
  const well = (() => {
    const w = 0.496, h = 0.955, Q = [[-w, w], [w, w], [w, -w], [-w, -w]], P = [], U = [], I = [];
    Q.forEach(([x, z], i) => { const [x2, z2] = Q[(i + 1) % 4], a = 4 * i, u = (i + 0.5) / 4; P.push(x, 0, z, x, h, z, x2, 0, z2, x2, h, z2); U.push(u, 0, u, 1, u, 0, u, 1); I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); });
    P.push(-w, 0, w, w, 0, w, -w, 0, -w, w, 0, -w); U.push(0.1, 0, 0.1, 0, 0.1, 0, 0.1, 0); I.push(16, 17, 18, 18, 17, 19);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
    const c1 = canvas(128, 256), c2 = canvas(128, 128), t1 = tex(c1), t2 = tex(c2), o = { transparent: true, depthWrite: false, toneMapped: false, fog: false, opacity: 0 };
    const beam = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t1, side: THREE.DoubleSide, ...o })), haze = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 2.9), new THREE.MeshBasicMaterial({ map: t2, ...o }));
    beam.position.set(LAND.x, 0.004, LAND.z); haze.position.set(LAND.x, 1.012, LAND.z); haze.rotation.x = -Math.PI / 2; beam.renderOrder = haze.renderOrder = 3; scene.add(beam, haze);
    return {
      paint(hex) {
        const n = parseInt(hex.slice(1), 16), k = [n >> 16, n >> 8 & 255, n & 255], mix = (to, a, m = 1) => `rgb(${k.map(v => Math.round((v + (to - v) * a) * m)).join()})`;
        const x = c1.getContext('2d'); for (let i = 0; i < 4; i++) { const s = x.createLinearGradient(0, 256, 0, 0), m = i % 2 ? 0.86 : 1; s.addColorStop(0, mix(255, 0.66, m)); s.addColorStop(0.45, mix(255, 0.26, m)); s.addColorStop(0.85, mix(0, 0.02, m)); s.addColorStop(1, mix(0, 0.13, m)); x.fillStyle = s; x.fillRect(32 * i, 0, 32, 256); }
        const y = c2.getContext('2d'), s = y.createRadialGradient(64, 64, 0, 64, 64, 64), a = v => `rgba(${k.join()},${v})`; s.addColorStop(0, a(0.42)); s.addColorStop(0.42, a(0.17)); s.addColorStop(1, a(0)); y.clearRect(0, 0, 128, 128); y.fillStyle = s; y.fillRect(0, 0, 128, 128);
        t1.needsUpdate = t2.needsUpdate = true;
      },
      show(on, t) { beam.visible = haze.visible = on > 0.004; beam.material.opacity = Math.min(1, 1.4 * on); haze.material.opacity = on * (still ? 0.8 : lerp(0.6, 1, 0.5 + 0.5 * Math.sin(t * 2 * Math.PI / 1.4))); },
    };
  })();
  // the rings go on over the white floor, very pale, and are gone before they reach the words
  const pond = flat(60, 60, new THREE.ShaderMaterial({
    uniforms: { ph: { value: 0 }, L: { value: WAVE.L }, k: { value: 0.5 }, ink: { value: color('#ffd43a') } }, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec2 p; void main() { p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float ph, L, k; uniform vec3 ink; varying vec2 p;
      void main() {
        float d = length(p), f = ph - d / L, a = 0.0;
        if (f > 0.0 && f < 2.0) { float s = 0.5 - 0.5 * cos(6.2831853 * f); a = k * (0.75 * pow(s, 26.0) + 0.25 * s * s * s) * (1.0 - smoothstep(6.0, 10.4, d)) * smoothstep(-8.6, -5.6, p.y); if (f > 1.0) a *= 0.5 * (1.0 - smoothstep(4.4, 7.8, d)); }
        gl_FragColor = vec4(mix(vec3(1.0), ink, a), 1.0);
        #include <colorspace_fragment>
      }`,
  }), -8); pond.position.set(LAND.x, 0, LAND.z); pond.frustumCulled = false; pond.visible = false;

  // ---- your block. Its stud points down, and can be drawn in (then it is a plain block) and put out (then
  // it is a key). On its front, under the hole: the line, a cursor, and what you wrote.
  const you = new THREE.Group(), yg = cube.clone(), y0 = Float32Array.from(yg.attributes.position.array); scene.add(you);
  const ym = satin(color('#f1bb1c'), { vertexColors: true, roughness: 0.56 }), body = new THREE.Mesh(yg, ym); body.castShadow = body.receiveShadow = true;
  body.quaternion.setFromAxisAngle(new V3(0, 0, 1), 90 * DEG).multiply(qAx(UP, Math.PI)); you.add(body);
  const rm = satin(WHITE, { vertexColors: true, roughness: 0.72, specularIntensity: 0.2, sheen: 0 }); rm.color = ym.color; rm.emissive = ym.emissive;      // (its own surface: seen along its wall, a glossy one would only mirror the white room)
  const rim = new THREE.Mesh(roundHole(), [ym, rm]); rim.receiveShadow = true; you.add(rim);
  // Close up, while you write, it is lit like a photograph taken with care: a pool of soft light on the upper left of
  // the face, and the hole shaded the way a hollow is, in its own colour, only deeper. Worked out in the colours of the
  // screen, after everything else, with a trace of noise so that no steps show in the soft parts
  const soft = { uOn: { value: 0 }, uAt: { value: you.position }, uC: { value: new V3() }, uM: { value: new V3() }, uD: { value: new V3() }, uW: { value: new V3() } };
  for (const m of [ym, rm]) m.onBeforeCompile = s => {
    Object.assign(s.uniforms, soft);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <project_vertex>', '#include <project_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; uniform float uOn; uniform vec3 uAt, uC, uM, uD, uW;').replace('#include <dithering_fragment>', `#include <dithering_fragment>
      if (uOn > 0.001) {
        vec3 q = vAt - uAt, c = gl_FragColor.rgb; const vec2 away = vec2(0.5547, -0.8321); float r = length(q.xy), g = dot(q.xy, away);
        if (r > 0.2185 || q.z > 0.4915) {
          vec2 l = q.xy - vec2(-0.24, 0.38); c = mix(c, vec3(1.0), 0.2 * exp(-4.0 * dot(l, l))) * (1.0 - 0.085 * smoothstep(-0.05, 0.7, g));
        } else if (q.z < 0.205) {
          g /= 0.1968; c = mix(uD, uM, smoothstep(-1.2, 1.15, g)) * (1.0 - 0.14 * smoothstep(0.6, 1.0, r / 0.1968) * (0.62 - 0.38 * g));
        } else {
          g /= max(r, 1e-4); float up = smoothstep(0.36, 0.49, q.z); c = mix(mix(uW, uM, smoothstep(-0.9, 0.6, g)), uC, smoothstep(0.1, 1.0, g) * (0.45 + 0.4 * up));
        }
        c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0; gl_FragColor.rgb = mix(gl_FragColor.rgb, c, uOn);
      }`);
  };
  const lit = hex => { const [w, d, m] = hollow(hex); for (const [u, h] of [[soft.uC, hex], [soft.uM, m], [soft.uD, d], [soft.uW, w]]) { const n = parseInt(h.slice(1), 16); u.value.set((n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); } };
  let stud = 1; const setStud = g => { if (Math.abs(g - stud) < 1e-4) return; stud = g; const a = yg.attributes.position; for (let i = 0; i < a.count; i++) { const v = y0[3 * i]; if (v > 0.5) a.array[3 * i] = 0.5 + (v - 0.5) * g; } a.needsUpdate = true; };
  const onFace = (w, h, y, o) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ roughness: 0.5, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...o })); m.position.set(0, y, 0.5035); m.renderOrder = 2; m.receiveShadow = true; m.visible = false; you.add(m); return m; };
  const PW = 0.92, PV = [0.24, 0.462], RES = 1500, sheet = canvas(Math.round(PW * RES), Math.round((PV[1] - PV[0]) * RES)), paper = tex(sheet);
  const line = onFace(1, 1, -FACE.line), caret = onFace(1, 1, -FACE.line), print = onFace(PW, PV[1] - PV[0], -(PV[0] + PV[1]) / 2, { map: paper });

  // ---- time. Everything runs on one clock, T, in seconds; a hidden page stops it, and it goes on where it was
  let T = 0, L = null, mode = 'home', dirty = true, tick = 0, dpr = 1, onFrame = () => {};
  let todo = []; const after = (s, f) => { todo.push({ t: T + s, f }); };
  const tween = v => ({ v, a: v, b: v, t: 0, d: 0, e: sm5, to(b, d = 0.4, e = sm5, wait = 0) { this.a = this.now(); this.b = b; this.t = T + wait; this.d = still ? 0.001 : d; this.e = e; }, now() { return this.d ? lerp(this.a, this.b, this.e(clamp((T - this.t) / this.d))) : this.v; } });

  // ---- the camera: where it looks, from which side, how far off, and where on the screen that point stands.
  // A shot works these out for the room the page leaves free, so it fits any screen
  const LENS = Math.tan(20 * DEG), CH = ['x', 'y', 'z', 'yaw', 'el', 'ld', 'sx', 'sy'];
  const fit = (x, y, z, yaw, el, hw, hh, r) => { const fw = Math.max(120, L.W - r.left - r.right), fh = Math.max(90, L.H - r.top - r.bottom), p = Math.min(fw * 0.97 / (2 * hw), fh / (2 * hh)); return { x, y, z, yaw, el, ld: Math.log(L.H / (2 * p * LENS)), sx: (r.left + fw / 2) / L.W - 0.5, sy: (r.top + fh / 2) / L.H - 0.5 }; };
  const SHOT = {
    home: () => fit(6.02, 0.6, 4, 0, 60, 7.9, 4.75, L.home), sent: () => fit(6.02, 0.6, 4, 0, 60, 7.9, 4.75, L.sent),
    pick: () => fit(LAND.x, FLOAT, LAND.z, -15, 23, 1.32, 1.0, L.pick),
    face: () => ({ x: LAND.x, y: FLOAT, z: LAND.z + 0.5, yaw: 0, el: 0, ld: Math.log(L.H / (2 * L.write.F * LENS)), sx: 0, sy: lift.y / L.H - 0.5 }),
    key: () => fit(LAND.x, 1.72, LAND.z, -11, 20, 1.55, 1.78, L.ready),
    // straight above the "0", so that it stands upright on the screen like a door; and through it, to what is behind
    door: () => fit(LAND.x, 0.5, LAND.z, 0, 89.9, 3.3, 4.8, { ...L.sent, top: L.H * 0.06, bottom: L.H * 0.15 }),
    next: () => { const r = { ...L.sent, top: L.sent.top + Math.min(14, L.H * 0.014), bottom: L.sent.bottom + (L.sent.right ? 0 : Math.min(16, L.H * 0.018)) }, f = fit(LAND.x, 0, LAND.z, 0, 89.9, 3.62, 4.22, r), p = 2 * L.H / (2 * Math.exp(f.ld) * LENS); deep = Math.exp(f.ld) + 5; f.y = -deep; if (N) N.place((L.W - r.left - r.right) / p, (L.H - r.top - r.bottom) / p, Math.exp(f.ld)); return f; },
  };
  let deep = 24;                                     // how far behind the door the middle of the next picture stands
  // While you write, a keyboard may come up: the block goes up to make room for it, and down again when it is gone. It moves
  // like something on a spring that never swings past, from wherever it is and as fast as it is going
  const lift = { y: 0, v: 0 };
  function glide(dt) {
    const to = L.write.y; if (still || mode !== 'write') { lift.y = to; lift.v = 0; return; }
    const w = 15, a = lift.y - to, b = lift.v + w * a, e = Math.exp(-w * dt); lift.y = to + (a + b * dt) * e; lift.v = (lift.v - w * b * dt) * e;
  }
  let C = null, G = null, fl = null, hold = SHOT.home; const drift = tween(1);
  const fly = (...keys) => { if (still) { hold = keys[keys.length - 1][1]; fl = null; C = null; gl.animate?.([{ opacity: 0 }, { opacity: 1 }], 320); } else fl = { t: T, from: { ...G }, keys }; };
  function goal() {
    let g;
    if (fl) {
      const ts = [0, ...fl.keys.map(k => k[0])], ps = [fl.from, ...fl.keys.map(k => k[1]())], tau = T - fl.t; g = {};
      for (const c of CH) g[c] = pchip(ts, ps.map(p => p[c]))(tau);
      if (tau >= ts[ts.length - 1]) { hold = fl.keys[fl.keys.length - 1][1]; fl = null; }
    } else g = hold();
    return g;
  }
  const _v = new V3();
  function look(dt) {
    G = goal(); if (!C) C = { ...G };
    const k = 1 - Math.exp(-dt / 0.06), w = still ? 0 : drift.now(); for (const c of CH) C[c] += (G[c] - C[c]) * k;
    const yaw = (C.yaw + 1.3 * w * Math.sin(T * 0.17)) * DEG, el = Math.min(89.9, C.el + 0.6 * w * Math.sin(T * 0.11 + 1)) * DEG, D = Math.exp(C.ld);
    camera.aspect = L.W / L.H; camera.position.set(C.x + D * Math.cos(el) * Math.sin(yaw), C.y + D * Math.sin(el), C.z + D * Math.cos(el) * Math.cos(yaw));
    camera.lookAt(C.x, C.y, C.z); camera.setViewOffset(L.W, L.H, -C.sx * L.W, -C.sy * L.H, L.W, L.H); camera.updateMatrixWorld();
    _v.set(-0.55, 1, 0.45).normalize().applyAxisAngle(UP, C.yaw * DEG); const up = Math.max(0, C.y * 0.5); sun.target.position.set(C.x, up, C.z); sun.position.set(C.x + _v.x * 25, up + _v.y * 25, C.z + _v.z * 25);
    const S = clamp(D * 0.55, 5.2, 20), sc = sun.shadow.camera; if (Math.abs(sc.right - S) > 0.05) { sc.left = sc.bottom = -S; sc.right = sc.top = S; sc.updateProjectionMatrix(); }
    _v.set(0.8, 0.35, 0.6).normalize().applyAxisAngle(UP, C.yaw * DEG); fill.target.position.set(C.x, up, C.z); fill.position.set(C.x + _v.x * 20, up + _v.y * 20, C.z + _v.z * 20);
    scene.fog.near = D * 0.9 + 4; scene.fog.far = D * 3.2 + 10;
  }
  const _w = new V3(), proj = (p, w) => { _w.copy(p).project(w ? N.camera : camera); return { x: (_w.x + 1) * L.W / 2, y: (1 - _w.y) * L.H / 2, on: _w.z < 1 }; };
  const fx = makeFx(fxc, proj, still);

  // ---- your block, frame by frame
  const Y = { y: 0.5, yaw: 0, hex: '#f1bb1c', col: color('#f1bb1c'), was: color('#f1bb1c'), pt: color(paintOf('#f1bb1c')), wpt: color(paintOf('#f1bb1c')), tc: -9, tg: -9, run: null, t0: 0, dock: -9, turn: 0, tip: 0, vx: 0, held: false };
  const calm = tween(0), studs = tween(1), lines = tween(0), ink = tween(0), near = tween(0), close = tween(0), blink = { on: false, t: 0 };
  const crest = color('#f1bb1c'), _k = color('#fff');
  const run = (d, f, done) => { Y.run = { t: T, d: still ? 0.02 : d, k: still ? 0.02 / d : 1, f, done }; };
  function block(dt) {
    if (Y.run) { const r = Y.run, tau = (T - r.t) / r.k; r.f(Math.min(tau, r.d / r.k)); if (T - r.t >= r.d) { Y.run = null; if (r.done) r.done(); } }
    // turned by hand: it follows the finger, goes on a little when let go, and comes back to face you
    if (!Y.held) { Y.turn += Y.vx * dt; Y.vx *= Math.exp(-dt / 0.35); const near = 360 * Math.round(Y.turn / 360), k = Math.exp(-dt / (mode !== 'pick' ? 0.13 : Math.abs(Y.vx) > 40 ? 9 : 0.42)); Y.turn = near + (Y.turn - near) * k; Y.tip *= Math.exp(-dt / 0.3); }
    const c = still ? 0 : calm.now(), t1 = T - Y.t0, docked = Y.dock > 0, tau = T - Y.dock;
    let y = Y.y + 0.055 * c * Math.sin(2.7 * t1), sy = 1, sc = 1;
    if (docked) { const p = tau < 0.6 ? -0.1 * Math.exp(-tau / 0.1) * Math.sin(2 * Math.PI * tau / 0.26) : 0; y = 0.5 + 0.5 * p + swell(LAND.x, LAND.z, T - rip, _s).h; sy = 1 + p; }
    const tk = T - Y.tc; if (tk < 0.9) sc = 1 + 0.075 * Math.exp(-7 * tk) * Math.cos(2 * Math.PI * 2.8 * tk) * sm(tk / 0.03);
    // (as the key of the door it turns a quarter, and comes a little towards you; then it flies on in the other world)
    const at = gate < 0 ? -1 : T - gate, key = 90 * sm5(ramp(OPEN.turn[0], OPEN.turn[1], at)); y += out(at); you.visible = at < 0 || (world < 2 && at < N.AT.key);
    you.position.set(LAND.x, y, LAND.z); you.quaternion.setFromAxisAngle(UP, (Y.yaw + Y.turn + key + 6 * c * Math.sin(1.1 * t1)) * DEG); if (Y.tip) you.quaternion.premultiply(_q.setFromAxisAngle(_v.set(1, 0, 0), Y.tip * DEG)); you.scale.set(sc, sc * sy, sc);
    // (among the others it has the same paint as they; close up, the paint that shows just the colour you picked)
    const cu = sm(tk / 0.12); ym.color.lerpColors(Y.was, Y.col, cu).lerp(_k.lerpColors(Y.wpt, Y.pt, cu), near.now()); ym.emissive.copy(ym.color).lerp(WHITE, 0.2);
    // it lights up when it gets a colour, and once it is in, with every ring that leaves it; at rest it breathes
    let g = 0.3 * sm(tk / 0.07) * Math.exp(-4 * Math.max(0, tk)); g = Math.max(g, 0.34 * Math.exp(-6 * (T - Y.tg)));
    if (docked) { g = Math.max(g, 0.45 * sm(tau / 0.09) * Math.exp(-3.4 * tau)); const w = T - rip; if (w < WAVE.N * WAVE.T) g = Math.max(g, (w < WAVE.T ? 0.3 : 0.18) * (0.5 - 0.5 * Math.cos(2 * Math.PI * w / WAVE.T))); if (!still) g = Math.max(g, 0.085 * (1 + Math.sin(T * 2.1)) * sm((tau - 2.6) / 1.5)); }
    ym.emissiveIntensity = rm.emissiveIntensity = g; soft.uOn.value = close.now();
    setStud(studs.now());
    const ln = lines.now(), pr = ink.now(), i = inkOn(Y.hex);
    // (the line and the cursor stay fine ones on the screen, however near they are)
    const w = L.write, px = L.H / (2 * Math.exp((C || G).ld) * LENS); line.visible = ln > 0.01; line.scale.set(Math.max(0.02, ln) * (w.tw / w.F), clamp(px * 0.01, 1, 1.5) / px, 1);
    caret.scale.set(2 / px, 1.3 * w.fs / w.F, 1); caret.position.y = -FACE.line + (w.gap + 0.7 * w.fs) / w.F;
    print.visible = pr > 0.01; print.material.opacity = pr;
    line.material.color.set(i); caret.material.color.set(i);
    { const p = (T - blink.t) % 1, a = !blink.on ? 0 : still ? 1 : p < 0.6 ? sm(p / 0.05) : 1 - sm((p - 0.6) / 0.05); caret.visible = a > 0.01; caret.material.opacity = a; }
    well.show(y > 0.56 && at < 0 ? sm((y - 0.56) / 0.6) : 0, T);
  }

  // ---- the "50" and the pieces, frame by frame
  let rip = -99, laid = false; const _p = new V3(), _q = new Qt(), _q2 = new Qt(), _m = new THREE.Matrix4(), ONE = new V3(1, 1, 1), _c = color('#fff');
  function floor() {
    const tau = T - rip, on = tau < RUN; if (!on && laid) return; laid = !on;
    for (const { m, list } of sets) {
      list.forEach((b, i) => { const s = ride(b.p.x, b.p.z, 0.5, tau, _p, _q); _m.compose(_p, _q2.multiplyQuaternions(_q, b.q), ONE); m.setMatrixAt(i, _m); m.setColorAt(i, tint(_c.copy(b.col), crest, s.n < 0 ? 0 : s.c ** (s.n ? 10 : 7))); years.set(b.k, b, _p, _q); });
      m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
    }
    years.done(); pond.visible = on && !world; pond.material.uniforms.ph.value = tau / WAVE.T; dirty = true;
  }
  // ---- the door. A light runs from your block, the key, along the seam between the pieces; the two leaves draw back, the
  // key turns, and they swing open to the other side. Behind them is another small world, seen by the same eye: what is
  // straight down here is straight ahead there, and so one goes through in a single move
  let N = null, gate = -1, world = 0;      // gate: when it began to open. world: 0 here, 1 both (one through the other), 2 there
  const OPEN = { light: 0.44, sink: [0.4, 0.62], turn: [0.6, 0.93], swing: [0.95, 1.95], out: [1.0, 1.5] }, out = at => 0.4 * sm(ramp(OPEN.out[0], OPEN.out[1], at));
  const SEAM = (() => {                                 // from the key up and from the key down, always between a piece of the left leaf and one of the right
    const c = Array(14).fill(9); for (const P of TOP) if (leafOf(P)) for (const [i, j] of P.cells) c[j] = Math.min(c[j], i);
    const x = j => DOOR.x0 + 0.5 * c[j], z = j => DOOR.z0 + 0.5 * j, up = [], down = [];
    for (let j = 5; j >= 0; j--) up.push([x(j), z(j + 1)], [x(j), z(j)]);
    for (let j = 8; j <= 13; j++) down.push([x(j), z(j)], [x(j), z(j + 1)]);
    return [up, down];
  })();
  const TILT = 27 * DEG, AHEAD = new V3(0, Math.sin(TILT), Math.cos(TILT)), MID = new V3(0, 0.941, -0.454), FRONT = new V3(LAND.x, 0, LAND.z);
  const QT = new Qt().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V3(1, 0, 0), AHEAD, new V3(0, -Math.cos(TILT), Math.sin(TILT))));
  const beyond = (p, o) => o.copy(p).sub(FRONT).applyQuaternion(QT).add(MID).addScaledVector(AHEAD, deep), P0 = new V3(), Q0 = new Qt(), _r = new Qt(), _o = new V3();
  function door() {
    const at = gate < 0 ? -1 : T - gate, back = sm(ramp(OPEN.sink[0], OPEN.sink[1], at));
    leaves.forEach((g, i) => { const a = (i ? 1 : -1) * 97 * DEG * sm5(ramp(OPEN.swing[0] + 0.06 * i, OPEN.swing[1] + 0.06 * i, at)), hx = i ? DOOR.x1 : DOOR.x0; g.rotation.z = a; g.position.set(-hx, -back, 0).applyAxisAngle(Z, a); g.position.x += hx; });
    const was = world; world = gate < 0 ? 0 : still || (at > 1.5 && camera.position.y < -2.05) ? 2 : at > OPEN.sink[0] - 0.03 ? 1 : 0;
    if (world !== was) { hole(world > 0); if (world === 2) fx.leave(); laid = false; dirty = true; }
    if (!world) return;
    const c = N.camera, end = N.AT.end; c.projectionMatrix.copy(camera.projectionMatrix); c.projectionMatrixInverse.copy(camera.projectionMatrixInverse); beyond(camera.position, c.position); c.quaternion.multiplyQuaternions(QT, camera.quaternion);
    // (once there, the eye moves a little from side to side, so that one sees how round everything is)
    if (at > end && !still) { _r.setFromAxisAngle(UP, 4 * DEG * sm((at - end) / 5) * Math.sin((at - end) * 2 * Math.PI / 15)); c.position.sub(MID).applyQuaternion(_r).add(MID); c.quaternion.premultiply(_r); }
    c.updateMatrixWorld(); beyond(_o.set(LAND.x, 0.5 + out(9), LAND.z), P0); Q0.copy(QT).multiply(qAx(UP, Math.PI / 2)).multiply(body.quaternion); N.at(still ? 1e4 : at, P0, Q0, 1);
  }
  function render() {
    const shadows = renderer.shadowMap.needsUpdate;
    if (world) renderer.render(N.scene, N.camera);
    if (world === 2) return;
    if (world) { renderer.autoClear = false; renderer.clearDepth(); scene.background = null; renderer.shadowMap.needsUpdate = shadows; }
    renderer.render(scene, camera); if (world) { renderer.autoClear = true; scene.background = PAPER; }
  }
  // both canvases go white, or come out of it
  const veil = (a, b, s, stay) => { for (const e of [gl, fxc]) e.animate?.([{ opacity: a }, { opacity: b }], { duration: 1000 * s, fill: stay ? 'forwards' : 'none' }); };
  let live = false;
  function pieces() {
    const tau = T - rip, on = tau < RUN; live = on;
    for (const P of TOP) {
      const te = T - P.tl, tc = (T - P.tc) / P.dc; let g = 0, y = 0.75;
      if (te < 0.9) { g = 0.58 * Math.min(1, te / 0.025) * Math.exp(-te / 0.15); live = true; if (te < 0.2) y += 0.03 * Math.sin(Math.PI * te / 0.2); }
      P.mat.color.lerpColors(P.from, P.to, sm(tc)); if (tc < 1) live = true;
      if (on) { const s = ride(P.cx, P.cz, y, tau, P.mesh.position, P.mesh.quaternion); if (s.n >= 0) { tint(P.mat.color, crest, s.c ** (s.n ? 9 : 5)); g = Math.max(g, 0.1 * s.c ** 5); } } else { P.mesh.position.set(P.cx, y, P.cz); P.mesh.quaternion.identity(); }
      P.mat.emissive.copy(P.mat.color).lerp(WHITE, 0.3); P.mat.emissiveIntensity = g > 1e-3 ? g : 0;
    }
  }
  const paint = (P, c, d = 0.1) => { P.from.copy(P.mat.color); P.to.copy(c); P.tc = T; P.dc = d; };
  // another colour than its own and than those beside it
  const fresh = P => { const ban = [P, ...P.near.map(n => TOP[n])].map(o => o.to.getHex()), ok = WHEEL.filter(h => !ban.includes(color(h).getHex())); return color(any(ok.length ? ok : WHEEL)); };
  // a thought: a light that runs from piece to piece like a signal along a nerve, and sometimes leaves one a new colour
  function think() {
    let P = any(TOP), pa = null, t = 0.02, n = 3 + Math.floor(rnd() * 4);
    while (n--) {
      const p = P, a = pa, t1 = t; after(t1, () => { p.tl = T; if (rnd() < 0.42) paint(p, fresh(p)); });
      if (a) fx.signal(a, p, T + t1 - 0.1, T + t1); else after(t1, () => fx.burst(_v.set(p.cx, 1.02, p.cz), { n: 3, size: 5, life: 0.45, pal: ['#ffffff', '#fff6c8'] }));
      const next = p.near.map(i => TOP[i]).filter(o => o !== a); if (!next.length) break; pa = p; P = any(next); t += 0.09 + 0.05 * rnd();
    }
  }
  let nextThought = 1.2;
  // while you write and nothing moves, there is nothing to draw but the cursor: the phone keeps its strength for the typing
  let wake = 0; const stir = (s = 0) => { wake = Math.max(wake, T + s + 1.6); };

  // ---- one frame, dt seconds after the last
  function frame(dt) {
    if (!L) return; T += dt; tick++;
    for (let i = 0; i < todo.length;) { if (todo[i].t <= T) { const f = todo.splice(i, 1)[0].f; f(); i = 0; } else i++; }
    const quiet = (mode === 'home' || mode === 'sent') && !fl && !Y.run && Y.dock > 0 && gate < 0;
    if (quiet && !still && T > nextThought && T - rip > RUN) { think(); nextThought = T + 0.9 + 0.9 * rnd(); }
    glide(dt); look(dt); door(); if (world < 2) { block(dt); floor(); pieces(); }
    const asleep = mode === 'write' && T > wake && !dirty, moving = world === 2 ? !still || dirty : !asleep && (!quiet || T - Y.dock < RUN + 0.3 || dirty), there = world === 2 && T - gate > N.AT.end;
    if (moving) renderer.shadowMap.needsUpdate = true;
    if (asleep ? blink.on && tick % 3 === 0 : world === 2 ? moving : moving || live || tick % 2 === 0) render();      // (at rest only soft lights change: every other frame will do)
    fx.draw(T, L, { rest: there || (quiet && T - Y.dock > 1.4), lid: Y.dock > 0 ? you.position.y + 0.5 : 0, room: mode === 'sent' ? L.sent : L.home, air: world === 2 ? N.air : null }); dirty = false; onFrame();
  }
  // a phone that can't keep up gets a slightly coarser picture instead of a jerky one. If that changes nothing (one
  // that saves its battery draws only 30 times a second, whatever it draws), it gets the fine picture back
  const pace = { sum: 0, n: 0, was: 0, back: 1, over: false };
  function keepUp(dt) {
    if (pace.over || dt > 0.25) return; pace.sum += dt; if (++pace.n < 45) return;
    const a = pace.sum / pace.n; pace.sum = pace.n = 0;
    if (pace.was && a > pace.was * 0.88) { dpr = pace.back; pace.over = true; size(); return; }
    pace.was = 0; if (a > 0.026 && dpr > 1) { pace.was = a; pace.back = dpr; dpr = Math.max(1, dpr - 0.35); size(); }
  }
  let last = 0, going = false;
  function loop(now) {
    if (!going) return; requestAnimationFrame(loop);
    const dt = (now - last) / 1000; last = now; if (document.hidden) return;
    if ((mode !== 'home' && mode !== 'sent') || world === 2) keepUp(dt); frame(Math.min(dt, 0.05));
  }
  function size() { renderer.setPixelRatio(dpr); renderer.setSize(L.W, L.H, false); const k = Math.min(2, window.devicePixelRatio || 1); if (fxc.width !== Math.round(L.W * k) || fxc.height !== Math.round(L.H * k)) { fxc.width = Math.round(L.W * k); fxc.height = Math.round(L.H * k); } dirty = true; }
  dpr = Math.min(2, window.devicePixelRatio || 1);
  well.paint(Y.hex); lit(Y.hex); Y.dock = 0.001 - 20; T = 20; Y.dock = 0.001;      // (it starts as the film ends: in its place, and everything at rest)

  // (where nothing should move, nothing takes time either)
  const D = d => (still ? 0.4 : d);
  const api = {
    flat: false, after, get show() { return N && !still ? N.AT.end - 4.3 : 0; },      // (how long the bear's magic goes on once the picture stands still)
    set onFrame(f) { onFrame = f; },
    layout(l) { const s = !L || l.W !== L.W || l.H !== L.H; L = l; if (s) { size(); lift.y = l.write.y; lift.v = 0; if (!fl) C = null; } dirty = true; stir(); },
    start() { if (!going) { going = true; last = performance.now(); requestAnimationFrame(loop); } }, frame,
    redraw() { years.draw(); laid = false; dirty = true; },
    // a new colour: with a small bounce, a light and a few stars, unless it is only being set
    color(hex, quietly) {
      if (hex === Y.hex && quietly) return;
      Y.was.copy(quietly ? color(hex) : Y.col); Y.wpt.copy(quietly ? color(paintOf(hex)) : Y.pt); Y.col.set(hex); Y.pt.set(paintOf(hex)); Y.hex = hex; Y.tc = quietly ? -9 : T; crest.set(hex).lerp(WHITE, 0.1); pond.material.uniforms.ink.value.set(hex); well.paint(hex); lit(hex); if (N) N.color(hex);
      if (!quietly) fx.burst(you.position, { n: 11, size: 8.5, life: 0.8, r0: 0.72, pal: [hex, hex, hex, '#c9df2e', '#7fb2f0'] });
    },
    // ---- the next year. It is fetched and built while the visitor still reads the question, and drawn once where nobody
    // sees it (one dot of the screen, under the next picture), so that the door opens without a stop
    async prepare() {
      const { makeNext } = await import('./next.js'), n = await makeNext({ env: scene.environment, cube, arc, still, get: name => getJSON(new URL(`../models/${name}.json`, import.meta.url), () => {}) });
      n.color(Y.hex); n.camera.position.set(0, 4, 20); n.camera.updateMatrixWorld(); if (renderer.compileAsync) await renderer.compileAsync(n.scene, n.camera);
      renderer.setScissorTest(true); renderer.setScissor(0, 0, 1, 1); renderer.shadowMap.needsUpdate = true; renderer.render(n.scene, n.camera); renderer.setScissorTest(false); n.color(Y.hex); N = n; dirty = true;
    },
    // your opinion is kept: the door opens. Returns how long it takes until there is time for words (0: there is no door yet)
    enter() {
      if (!N || gate >= 0) return 0;
      if (still) { gate = T; hold = SHOT.next; fl = null; C = null; veil(0, 1, 0.42); return 0.5; }
      const end = fl && fl.keys[fl.keys.length - 1], wait = end ? (end[1] === SHOT.door ? Math.max(0, fl.t + end[0] - T - 0.2) : 1.3) : hold === SHOT.door ? 0 : 1.3; if (wait === 1.3) fly([1.3, SHOT.door]);
      after(wait, () => {
        gate = T; drift.to(0, 0.4); SHOT.next(); const way = u => () => { const a = SHOT.door(), b = SHOT.next(), o = {}; for (const c of CH) o[c] = lerp(a[c], b[c], c === 'sx' || c === 'sy' ? sm(ramp(0.45, 1, u)) : u); return o; };
        fly([0.55, way(0.012)], [1.1, way(0.07)], [2.0, way(0.47)], [2.75, way(0.86)], [3.5, way(0.985)], [4.2, SHOT.next]);
        fx.seam({ way: SEAM, t: T, grow: OPEN.light, until: OPEN.swing[0] + 0.3, hex: Y.hex, high: () => 1.012 - sm(ramp(OPEN.sink[0], OPEN.sink[1], T - gate)) }); fx.glow({ t: T + OPEN.swing[0] - 0.05, d: 1.3, box: [[DOOR.x0, DOOR.z0], [DOOR.x1, DOOR.z1]], open: () => sm(1 - Math.cos(97 * DEG * sm5(ramp(OPEN.swing[0], OPEN.swing[1], T - gate)))) });
        cue('unlock'); after(OPEN.sink[0] + 0.02, () => cue('bolt')); after(OPEN.turn[0], () => cue('turnkey')); after(OPEN.swing[0], () => cue('open'));
        after(OPEN.turn[1] - 0.03, () => { cue('click', 1, 0.9); Y.tg = T; fx.burst(_v.set(LAND.x, 1.02, LAND.z), { n: 10, size: 8, life: 0.7, r0: 0.6, pal: [Y.hex, '#ffffff', '#c9df2e', '#7fb2f0'] }); });
        // (the block clicks into the bear's hand, a wish, and it is sent up; the star; the blocks of the "51" sound one after the other, each note higher than the last; the light, and the nod)
        for (const [when, what, i, n] of N.cues) after(when, () => {
          if (what === 'block') return cue('note', i, n); if (what !== 'yours') return cue(what);
          cue('chime', 0.9); cue('click', 0.8, 0.9); fx.burst(N.hands(), { w: 1, n: 16, size: 9, life: 0.9, r0: 0.4, pal: [Y.hex, ...WHEEL, Y.hex] });
        });
      });
      return wait + N.AT.end;
    },
    // (there, a tap on the bear makes it jump for joy)
    poke(x, y, only) {
      if (world !== 2 || still || mode !== 'sent' || T - gate < N.AT.end) return false;
      const q = [[-1.75, -0.2], [1.25, -0.2], [1.25, 3.5], [-1.75, 3.5]].map(([a, b]) => proj(_v.set(a, b, 2.6), 1)), xs = q.map(p => p.x), ys = q.map(p => p.y), on = x > Math.min(...xs) && x < Math.max(...xs) && y > Math.min(...ys) && y < Math.max(...ys);
      if (on && !only && N.jump(T - gate)) after(0.3, () => { cue('hop'); fx.burst(N.bear.head.getWorldPosition(_v), { w: 1, n: 14, size: 10, life: 0.9, r0: 1.1, pal: [Y.hex, ...WHEEL] }); }); return on;
    },
    // it comes up out of the "0": a small press, straight up until it is clear, then once round as it rises to you
    rise(d = D(1.7)) {
      // (from the next year one comes back through the white of the page)
      if (gate >= 0) {
        const w = still ? 0.02 : 0.3; mode = 'back'; veil(1, 0, w, true);
        after(w, () => {
          gate = -1; door(); fx.leave(true); fl = null; hold = SHOT.home; G = SHOT.home(); C = null; Y.dock = 0.001; Y.y = 0.5; laid = false; dirty = true;
          for (const e of [gl, fxc]) for (const a of e.getAnimations?.() || []) if (a.effect && a.effect.getTiming().fill === 'forwards') a.cancel(); veil(0, 1, 0.42); api.rise(d);
        });
        return w + d + 0.1;
      }
      mode = 'pick'; drift.to(0, 0.6); Y.dock = -9; Y.y = 0.5; Y.t0 = T + d; ink.to(0, 0.01); lines.to(0, 0.01); blink.on = false; studs.to(0, 0.01); near.to(1, d * 0.6, sm, d * 0.3);
      run(d, tau => { Y.y = tau < 0.16 ? 0.5 - 0.05 * Math.sin(Math.PI * tau / 0.16) : lerp(0.5, FLOAT, sm5(ramp(0.16, d, tau))); Y.yaw = 360 * sm5(ramp(0.5, d, tau)); }, () => { Y.yaw = 0; });
      calm.to(1, 0.9, sm, d - 0.3); after(0.12, () => { cue('hop'); fx.burst(_v.set(LAND.x, 1.05, LAND.z), { n: 10, size: 7.5, life: 0.8, pal: [Y.hex, '#ffffff', '#c9df2e', '#7fb2f0'] }); }); after(0.3, () => cue('glide', Math.max(0.2, d - 0.5)));
      fly([d + 0.15, SHOT.pick]); return d + 0.1;
    },
    // it turns its front to you and comes close, until the blank line is right there to write on
    face(d = D(1.15)) {
      mode = 'write'; stir(d); close.to(1, d * 0.6, sm, d * 0.3); calm.to(0, 0.5); Y.vx = 0; lines.to(1, 0.42, eOut, d - 0.35); blink.t = T + d - 0.05; after(d - 0.05, () => { blink.on = true; }); after(0.05, () => cue('whoosh', 0.7)); after(d - 0.3, () => cue('key', 1));
      fly([d, SHOT.face]); return d + 0.12;
    },
    caret(on) { blink.on = on; blink.t = T; stir(); },
    // what was written is printed on it, just where it stood on the screen
    print(o) {
      const x = sheet.getContext('2d'), k = RES / o.F, room = (FACE.line - FACE.top) * RES - o.gap * k, full = o.lines.length * o.lh * k, z = clamp(room / full, 0.56, 1), n = Math.min(o.lines.length, Math.floor(room / (o.lh * k * z) + 1e-6)); x.clearRect(0, 0, sheet.width, sheet.height);
      x.fillStyle = inkOn(Y.hex); x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.font = `${o.weight} ${o.fs * k * z}px ${o.font}`;
      const m = x.measureText('智高Gg'), a = m.fontBoundingBoxAscent, b = m.fontBoundingBoxDescent, lh = o.lh * k * z, foot = (FACE.line - PV[0]) * RES - o.gap * k;
      for (let i = 0; i < n; i++) x.fillText(i === n - 1 && n < o.lines.length ? o.lines[i].slice(0, -1) + '…' : o.lines[i], sheet.width / 2, foot - (n - i) * lh + (lh - a - b) / 2 + a); paper.needsUpdate = true;
    },
    // it becomes a key: away from you, down over the hollow, its stud comes out, and it turns square to its lock
    key(d = D(1.75)) {
      mode = 'ready'; close.to(0, 0.5, sm, 0.1); blink.on = false; ink.to(1, 0.01); calm.to(0, 0.1); const y1 = 0.5 + NEAR, from = Y.y; Y.t0 = T;
      run(d, tau => { Y.y = lerp(from, y1, sm5(ramp(0.05, d - 0.45, tau))); Y.yaw = 360 * sm5(ramp(0.25, d - 0.5, tau)) + 45 * (sm5(ramp(d - 1.1, d - 0.5, tau)) - sm5(ramp(d - 0.42, d, tau))); }, () => { Y.yaw = 0; calm.to(0.32, 0.8, sm); Y.t0 = T; });
      studs.to(1, 0.42, u => eBack(u, 2.2), d - 0.95); after(0.02, () => cue('whoosh', 0.8)); after(d - 0.95, () => { cue('rise'); cue('click', 0.7, 1.15); Y.tg = T; }); after(d - 0.42, () => cue('turnkey')); after(d - 0.02, () => cue('chime', 0.8));
      after(d - 0.72, () => fx.burst(_v.set(LAND.x, you.position.y - 0.7, LAND.z), { n: 9, size: 7.5, life: 0.7, pal: [Y.hex, '#ffffff', '#c9df2e', '#7fb2f0'] }));
      fly([d - 0.25, SHOT.key]); return d + 0.05;
    },
    // back up, to change a word
    unkey(d = D(1.35)) {
      mode = 'write'; stir(d); close.to(1, d * 0.5, sm, d * 0.4); calm.to(0, 0.2); const from = Y.y; studs.to(0, 0.3); run(d - 0.1, tau => { Y.y = lerp(from, FLOAT, sm5(tau / (d - 0.1))); }); after(0.05, () => cue('whoosh', 0.7));
      fly([d, SHOT.face]); after(d, () => { ink.to(0, 0.01); blink.on = true; blink.t = T; }); return d + 0.12;
    },
    // back from the line to the colours
    unface(d = D(1)) { mode = 'pick'; close.to(0, 0.5); blink.on = false; lines.to(0, 0.25); Y.t0 = T; calm.to(1, 0.9, sm, 0.4); fly([d, SHOT.pick]); after(0.05, () => cue('whoosh', 0.5)); return d; },
    // one press, and it goes straight down into the "0"
    push() {
      mode = 'sent'; calm.to(0, 0.12); const from = Y.y, a = 0.17, d = 0.6; run(d, tau => { Y.y = tau < a ? from + 0.09 * Math.sin(Math.PI * 0.5 * tau / a) : 0.5 + (from + 0.09 - 0.5) * (1 - ramp(a, d, tau) ** 1.9); }, land); after(a + 0.08, () => cue('insert')); return d;
    },
    // changed their mind: it goes back into its place, quietly
    home(d = D(1.6)) {
      mode = 'home'; near.to(0, d * 0.6, sm, d * 0.2); Y.held = false; Y.vx = 0; calm.to(0, 0.3); drift.to(1, 2, sm, d); studs.to(1, 0.3, sm, 0.2); const from = Y.y, e = d - 0.35;
      run(e, tau => { Y.y = lerp(from, 0.5, sm5(tau / e)); }, () => { Y.dock = T; rip = -99; Y.y = 0.5; cue('click', 0.8); fx.burst(_v.set(LAND.x, 1.02, LAND.z), { n: 7, size: 7, life: 0.7, pal: [Y.hex, '#ffffff', '#c9df2e', '#7fb2f0'] }); });
      after(0.05, () => cue('whoosh', 0.6)); fly([d, SHOT.home]); return d;
    },
    // it could not be sent: it comes back up, with everything still on it
    unpush(d = D(1.3)) {
      mode = 'ready'; Y.dock = -9; Y.y = 0.5; near.to(1, d * 0.6); drift.to(0, 0.6); lines.to(1, 0.3, sm, 0.15); ink.to(1, 0.3, sm, 0.15); run(d - 0.2, tau => { Y.y = lerp(0.5, 0.5 + NEAR, sm5(tau / (d - 0.2))); }, () => { calm.to(0.32, 0.8, sm); Y.t0 = T; });
      after(0.05, () => cue('hop')); fly([d, SHOT.key]); return d + 0.1;
    },
    // is this point of the screen on the "0"? (there the block is waiting to be tapped)
    hit(x, y) { if ((mode !== 'home' && mode !== 'sent') || gate >= 0) return false; const q = [[6.5, 1, -0.5], [12.5, 1, -0.5], [12.5, 0, 8.5], [6.5, 0, 8.5]].map(p => proj(_v.set(...p))); return x > Math.min(...q.map(p => p.x)) && x < Math.max(...q.map(p => p.x)) && y > Math.min(...q.map(p => p.y)) && y < Math.max(...q.map(p => p.y)); },
    drag(kind, dx = 0, dy = 0, dt = 0.016) { if (mode !== 'pick') return; if (kind === 'down') { Y.held = true; Y.vx = 0; } else if (kind === 'move') { Y.turn += dx * 0.55; Y.tip = clamp(Y.tip + dy * 0.3, -32, 32); Y.vx = lerp(Y.vx, clamp(dx * 0.55 / Math.max(0.008, dt), -900, 900), 0.5); } else Y.held = false; },
    // where the middle of its front stands on the screen now, and how many pixels one block is
    facePx() { const a = proj(_v.set(LAND.x, you.position.y, LAND.z + 0.5)), b = proj(_v.set(LAND.x, you.position.y - 0.4, LAND.z + 0.5)); return { x: a.x, y: a.y, F: (b.y - a.y) / 0.4 }; },
    // straight to a step, with no way there (after a reload)
    jump(step) {
      gate = -1; Y.run = null; fl = null; C = null; const up = step !== 'home' && step !== 'sent'; mode = step; Y.dock = up ? -9 : 0.001; Y.yaw = 0; Y.y = !up ? 0.5 : step === 'ready' ? 0.5 + NEAR : FLOAT; Y.t0 = T;
      for (const [t, v] of [[calm, step === 'pick' ? 1 : step === 'ready' ? 0.32 : 0], [studs, up && step !== 'ready' ? 0 : 1], [lines, step === 'write' || step === 'ready' ? 1 : 0], [ink, step === 'ready' ? 1 : 0], [near, up ? 1 : 0], [close, step === 'write' ? 1 : 0], [drift, up ? 0 : 1]]) { t.v = t.a = t.b = v; t.d = 0; } stir();
      blink.on = step === 'write'; hold = SHOT[{ write: 'face', ready: 'key' }[step] || step]; dirty = true;
    },
    state: () => ({ T, mode, C, Y, dpr, gate, world, N, camera, renderer }),
  };

  // it is in: a click, a press, stars; the ripple runs out in its colour, and the camera goes back with it until the
  // whole "50" is in view and still. Some of the pieces the ring passes get a new colour, and a few keep yours
  function land() {
    Y.dock = T; rip = still ? -99 : T; Y.y = 0.5; laid = false; lines.to(0, 0.05); ink.to(0, 0.05); near.to(0, 0.9, sm, 0.2); if (!N) drift.to(1, 2.5, sm, 3);
    cue('wish'); cue('shine'); after(0.02, () => cue('ripple', 0)); after(WAVE.T + 0.02, () => cue('ripple', 1)); after(0.45, () => cue('magic')); if (!N) after(2.3, () => cue('end'));
    fx.burst(_v.set(LAND.x, 1.02, LAND.z), { n: 18, size: 9.5, life: 1, r0: 0.34, pal: [Y.hex, ...WHEEL, Y.hex] });
    const mine = new Set(); for (const P of [...TOP].sort(() => rnd() - 0.5)) if (mine.size < 4 && P.d > 1.2 && !P.near.some(n => mine.has(n))) mine.add(P.n);
    for (const P of TOP) after(WAVE.T * (0.5 + P.d / WAVE.L) - 0.13, () => { if (mine.has(P.n)) paint(P, Y.col, 0.26); else if (rnd() < 0.4) paint(P, fresh(P), 0.26); });
    B.forEach((b, k) => { if (k % 7 === 0) after(WAVE.T * (0.5 + Math.hypot(b.p.x - LAND.x, b.p.z - LAND.z) / WAVE.L), () => fx.burst(_v.set(b.p.x, 1.25, b.p.z), { n: 3, size: 5.5, life: 0.65, pal: [Y.hex, '#ffffff', b.k < 25 ? '#8dbaf2' : '#c9df2e'] })); });
    const k = { ...G }, mix = (u, el, yaw, x, y) => () => { const e = SHOT.sent(); return { x: lerp(LAND.x, e.x, x), y: lerp(1.15, e.y, y), z: LAND.z, yaw, el, ld: lerp(k.ld, e.ld, u), sx: lerp(k.sx, e.sx, clamp(u * 1.1)), sy: lerp(k.sy, e.sy, clamp(u * 1.1)) }; };
    // (behind the "0" is the next year: the camera goes back to see the ripple run, and on until it looks at the "0" as at a door)
    if (N) return fly([0.1, mix(-0.02, 25, -4, 0, 0)], [0.7, mix(0.15, 37, -2.8, 0, 0.16)], [1.35, mix(0.5, 55, -1.6, 0.14, 0.5)], [1.9, mix(0.62, 71, -0.6, 0.12, 0.6)], [2.65, SHOT.door]);
    fly([0.1, mix(-0.02, 25, -4, 0, 0)], [0.75, mix(0.13, 33, -2.8, 0, 0.16)], [1.5, mix(0.53, 45, -2.3, 0.1, 0.5)], [2.2, mix(0.83, 53, -1.6, 0.57, 0.8)], [3.1, mix(0.985, 58.5, -0.6, 1, 1)], [4.6, SHOT.sent]);
  }
  return api;
}
