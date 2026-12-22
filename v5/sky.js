// What floats round the cake: small planets made like toys (the earth has its moon with it), blocks in many colours, and paper
// confetti cut in the shape of the mark's own two rounded triangles. All in the same lacquer and the same colours as the
// rest. What is drawn on the planets is painted here, on flat charts (longitude across, latitude up).
import * as THREE from 'three';
import { V3, Qt, UP, DEG, clamp, lerp, sm, qAx, rng } from './util.js';
import { plastic, open, ink } from './plastic.js';

const X = new V3(1, 0, 0), Z = new V3(0, 0, 1), W = 1024, H = 512, TAU = 2 * Math.PI;
let ROOM;
const px = lon => (lon + 180) / 360 * W, py = lat => (90 - lat) / 180 * H;
function chart(paint, shine) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.lineJoin = x.lineCap = 'round'; paint(x);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; const m = plastic({ color: '#ffffff', room: ROOM, ...shine }); m.map = t; return m;
}
const fill = (x, c) => { x.fillStyle = c; x.fillRect(0, 0, W, H); };
// a band round the planet from one latitude to another; its edges may be a little wavy
const band = (x, c, a, b, wave = 0, n = 3, off = 0) => { x.fillStyle = c; x.beginPath(); for (let i = 0; i <= 128; i++) { const u = i / 128; x.lineTo(u * W, py(b) + wave * Math.sin(TAU * n * u + off)); } for (let i = 128; i >= 0; i--) { const u = i / 128; x.lineTo(u * W, py(a) + wave * Math.sin(TAU * (n + 1) * u + off + 2)); } x.closePath(); x.fill(); };
// something round on the ball: on the chart it is as wide as its latitude asks for. It may lie across the edge of the chart
const spot = (x, c, lon, lat, r, tall = 1) => { x.fillStyle = c; const rx = r / 360 * W / Math.max(0.2, Math.cos(lat * DEG)), ry = r * tall / 180 * H; for (const s of [-W, 0, W]) { x.beginPath(); x.ellipse(px(lon) + s, py(lat), rx, ry, 0, 0, TAU); x.fill(); } };
const land = (x, c, P, w = 7) => { x.fillStyle = x.strokeStyle = c; x.lineWidth = w; x.beginPath(); P.forEach(([a, b]) => x.lineTo(px(a), py(b))); x.closePath(); x.fill(); x.stroke(); };

const LANDS = [
  [[-168, 66], [-156, 71], [-128, 70], [-110, 73], [-95, 72], [-82, 70], [-80, 63], [-92, 60], [-93, 57], [-82, 53], [-79, 55], [-78, 62], [-70, 61], [-64, 58], [-56, 52], [-66, 48], [-70, 43], [-75, 38], [-81, 31], [-80, 26], [-83, 29], [-90, 30], [-97, 27], [-97, 21], [-91, 18], [-87, 21], [-88, 16], [-83, 10], [-78, 8], [-85, 11], [-95, 16], [-105, 20], [-110, 26], [-114, 31], [-118, 34], [-124, 41], [-124, 48], [-133, 56], [-146, 60], [-155, 58], [-165, 61]],
  [[-78, 8], [-72, 12], [-60, 9], [-50, 1], [-35, -6], [-39, -15], [-48, -26], [-57, -37], [-65, -42], [-68, -52], [-74, -52], [-73, -38], [-70, -19], [-79, -7], [-81, -2]],
  [[-17, 15], [-16, 22], [-9, 32], [-5, 36], [10, 37], [20, 32], [32, 31], [36, 22], [43, 12], [51, 12], [42, -2], [40, -12], [35, -22], [28, -33], [18, -34], [12, -18], [13, -7], [9, 1], [8, 5], [-5, 5], [-12, 8]],
  [[44, -16], [50, -15], [47, -25], [44, -24]],
  [[-9, 37], [-9, 43], [-2, 44], [-1, 48], [4, 52], [8, 56], [6, 62], [14, 68], [26, 71], [40, 67], [44, 66], [60, 69], [73, 72], [80, 73], [104, 77], [114, 74], [140, 73], [160, 70], [178, 69], [179, 65], [170, 60], [162, 58], [156, 51], [155, 58], [142, 59], [136, 54], [141, 52], [140, 47], [131, 43], [128, 39], [129, 35], [126, 35], [125, 39], [121, 39], [122, 31], [120, 26], [112, 21], [108, 20], [109, 12], [105, 9], [102, 13], [100, 13], [103, 2], [100, 5], [98, 16], [94, 17], [88, 22], [80, 14], [77, 8], [73, 18], [68, 24], [57, 26], [51, 28], [56, 25], [59, 22], [54, 17], [44, 13], [39, 21], [35, 28], [35, 33], [36, 37], [27, 37], [24, 40], [19, 41], [13, 45], [18, 40], [16, 38], [9, 44], [3, 43], [0, 39], [-5, 36]],
  [[-5, 50], [1, 52], [-2, 58], [-6, 57]], [[130, 31], [136, 34], [141, 36], [142, 43], [139, 40], [133, 36]], [[96, 5], [105, -5], [103, -5], [95, 4]], [[106, -7], [114, -8], [113, -9]],
  [[114, -22], [122, -17], [130, -12], [136, -12], [137, -16], [142, -11], [146, -19], [153, -26], [150, -37], [143, -39], [136, -34], [129, -32], [116, -35]],
];
const earth = () => chart(x => {
  fill(x, '#3a7ce8'); const L = '#c6df41', all = (c, dx, dy) => { x.save(); x.translate(dx, dy); LANDS.forEach(P => land(x, c, P)); for (const [a, b, r, t] of [[114, 1, 5, 1], [141, -5, 8, 0.45], [123, 12, 2.4, 2.4], [173, -41, 2.6, 2.4], [121, 23.7, 1.7, 1.5]]) spot(x, c, a, b, r, t); x.restore(); };
  all('rgba(20, 62, 150, 0.45)', 2.5, 4); all(L, 0, 0);
  const G = '#ffffff'; land(x, G, [[-55, 61], [-42, 61], [-22, 70], [-20, 78], [-35, 83], [-60, 81], [-70, 77], [-55, 69]]); band(x, G, 79, 91, 3, 5); band(x, G, -91, -71, 5, 4);
});
const craters = (x, list, dark, light) => { for (const [a, b, r] of list) { spot(x, light, a + 0.22 * r, b - 0.26 * r, r); spot(x, dark, a, b, 0.92 * r); } };
const moon = () => chart(x => { fill(x, '#e4e8ed'); craters(x, [[-20, 22, 17], [18, -8, 13], [-38, -24, 11], [30, 34, 9], [2, -42, 9], [62, 8, 15], [-78, 6, 14], [105, -20, 17], [140, 25, 13], [-130, -12, 16], [-160, 30, 11], [80, 46, 9], [-104, 40, 12], [170, -30, 10]], '#c4ccd6', '#f6f8fa'); });
const mars = () => chart(x => { fill(x, '#f08a58'); for (const [a, b, r, t] of [[-30, -12, 34, 0.42], [12, -22, 26, 0.4], [70, 14, 30, 0.4], [-100, 20, 32, 0.38], [140, -18, 34, 0.42], [-160, 6, 24, 0.4]]) spot(x, '#e37444', a, b, r, t); craters(x, [[-8, 24, 11], [34, 6, 8], [-52, 10, 7], [20, -44, 9], [100, -34, 10], [-140, -30, 10], [160, 30, 9]], '#d2653a', '#f7a67c'); band(x, '#fff6ef', 74, 91, 3, 4); });
const jupiter = () => chart(x => { fill(x, '#f9e8cc'); band(x, '#efb57e', 34, 48, 3, 4); band(x, '#e59a60', 8, 23, 5, 5, 1); band(x, '#f6d6ab', -2, 5, 2, 6, 2); band(x, '#e8a067', -24, -9, 5, 4, 3); band(x, '#f0bd8a', -46, -35, 3, 5, 1); band(x, '#efb57e', 66, 91, 2, 3); band(x, '#efb57e', -91, -62, 2, 3); spot(x, '#fbeed8', 14, -24, 17, 0.66); spot(x, '#dd6f3e', 14, -24, 13, 0.62); });
const saturn = () => chart(x => { fill(x, '#f6c553'); band(x, '#fadd93', 26, 42); band(x, '#eeb03c', 10, 24, 1.5, 3); band(x, '#fbe0a0', -22, -9); band(x, '#eeb03c', -44, -26, 1.5, 3, 2); band(x, '#e9a63a', 62, 91); band(x, '#e9a63a', -91, -60); band(x, 'rgba(150, 92, 20, 0.22)', -4, 6); });
const rose = () => chart(x => { fill(x, '#f49ab8'); band(x, '#f9bfd2', 20, 38, 5, 3); band(x, '#ec7fa4', -6, 12, 6, 3, 1); band(x, '#f8b4ca', -34, -18, 5, 4, 2); band(x, '#ec7fa4', -91, -56, 4, 3); });
const ice = () => chart(x => { fill(x, '#8edeea'); band(x, '#b5eaf2', 16, 40, 2, 3); band(x, '#74d0e0', -30, -12, 2, 3); });

// a flat ring with round edges, from one distance to another
const hoop = (a, b, t = 0.035) => { const P = []; for (let i = 0; i <= 24; i++) { const u = i / 24 * TAU, c = Math.cos(u), s = Math.sin(u), r = t; P.push(new THREE.Vector2((c > 0 ? b - r : a + r) + r * c, r * s)); } const g = new THREE.LatheGeometry(P, 144); g.deleteAttribute('uv'); return open(g); };
// the paper: one of the mark's two rounded triangles, about 2 across, bent a little as paper is
const TL = 'M381 286C298.6 312.4 84.2 319.6 -146.3 275.9C-268.6 252.8 -560.7 176.3 -503.4 -1.9C-480.4 -73.2 -337.8 -203.6 -230.2 -270.2C-181.7 -300.3 -30.2 -403.4 126.3 -394C283.2 -384.6 358.7 -206.9 430.6 43.6C455.2 129.5 509.4 244.7 381 286Z';
const TB = 'M-104.5 392.1C-220.8 372.2 -317.4 222.3 -362.1 135.9C-414.3 34.9 -494.2 -150 -421.9 -238.1C-339.3 -338.6 -134.6 -306.5 -110.6 -304.4C73.6 -288.5 601.4 -181.7 499.5 22.8C473.7 74.6 371.1 190.2 222.1 286.8C95.4 368.9 -17.4 407 -104.5 392.1Z';
const paper = (d, bow) => {
  const s = new THREE.Shape(), n = d.match(/-?\d+(\.\d+)?/g).map(Number), p = i => [n[i] / 480, -n[i + 1] / 480]; s.moveTo(...p(0)); for (let i = 2; i < n.length; i += 6) s.bezierCurveTo(...p(i), ...p(i + 2), ...p(i + 4));
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelOffset: -0.05, bevelSegments: 2, curveSegments: 7 }); g.deleteAttribute('uv'); g.translate(0, 0, -0.04);
  const P = g.attributes.position, N = g.attributes.normal, v = new V3(); for (let i = 0; i < P.count; i++) { const x = P.getX(i); P.setZ(i, P.getZ(i) + bow * (x * x - 0.3)); v.set(N.getX(i) - 2 * bow * x * N.getZ(i), N.getY(i), N.getZ(i)).normalize(); N.setXYZ(i, v.x, v.y, v.z); } return open(g);
};

// where they float: [across, up, how far behind the middle] as seen in the picture, and how large. A square picture has them all
// round; a broad one at both sides; a tall one, on a phone, has them in the corners
const WHERE = {
  wide: {
    earth: [-3.52, 4.52, 1.2, 0.76], saturn: [3.74, 1.96, 0.6, 0.57], jupiter: [-4.02, -1.52, -1.4, 0.58], mars: [4.06, -1.78, -1.4, 0.42], rose: [3.66, 5.02, 2.4, 0.36], ice: [-0.55, 5.42, 2.6, 0.24],
    blocks: [[-4.36, 2.58, 0.5, 0.40, '#f2853f'], [4.42, 4.02, 1.2, 0.36, '#4cc4d4'], [0.34, 5.54, 2.4, 0.28, '#f1bb1c'], [-2.12, 5.38, 2.0, 0.27, '#ef7fa6'], [4.36, 0.18, -0.6, 0.30, '#ef7fa6'], [-4.42, -0.22, 0.2, 0.26, '#3a78e8'], [-3.06, -3.02, -2.6, 0.30, '#4cc4d4'], [3.10, -3.00, -2.6, 0.34, '#cfe744']],
  },
  broad: {
    earth: [-5.35, 3.45, 1.2, 0.84], saturn: [5.45, 1.75, 0.6, 0.74], jupiter: [-5.55, -1.55, -1.4, 0.66], mars: [5.35, -2.05, -1.4, 0.48], rose: [4.40, 4.42, 2.4, 0.40], ice: [-2.55, 4.72, 2.6, 0.26],
    blocks: [[-6.95, 1.20, 0.5, 0.42, '#f2853f'], [6.75, 3.85, 1.2, 0.40, '#4cc4d4'], [2.45, 5.02, 2.4, 0.30, '#f1bb1c'], [-0.90, 4.98, 2.0, 0.28, '#ef7fa6'], [4.30, 0.02, -0.6, 0.32, '#ef7fa6'], [-4.28, -0.32, 0.2, 0.28, '#3a78e8'], [-3.85, -2.92, -2.6, 0.32, '#4cc4d4'], [3.78, -2.92, -2.6, 0.36, '#cfe744']],
  },
  tall: {
    earth: [-2.42, 4.74, 1.2, 0.54], saturn: [2.76, 4.98, 2.4, 0.37], jupiter: [-2.95, -2.82, -1.4, 0.42], mars: [3.00, -2.78, -1.4, 0.33], rose: [3.06, 1.90, 1.2, 0.29], ice: [0.35, 5.42, 2.6, 0.19],
    blocks: [[-3.30, 0.95, 0.5, 0.28, '#f2853f'], [3.30, 3.42, 1.2, 0.26, '#4cc4d4'], [1.55, 5.30, 2.4, 0.22, '#f1bb1c'], [-1.05, 5.30, 2.0, 0.22, '#ef7fa6'], [3.35, 0.62, -0.6, 0.22, '#ef7fa6'], [-3.40, 3.35, 0.2, 0.20, '#3a78e8'], [-1.15, -3.32, -2.6, 0.24, '#4cc4d4'], [1.35, -3.34, -2.6, 0.26, '#cfe744']],
  },
};
const PAPER = ['#3a78e8', '#c6de35', '#f6bf2a', '#f0779c', '#45c0d2', '#f58b3e'];
// pic: a place in the picture; mid: how high its middle is; brick, paint: the block and its paint
export function makeSky({ pic, D = 24, mid = 1, brick, paint, lying = 7, seed = 5, round = 72, room }) { ROOM = room;
  const MOST = 72, g = new THREE.Group(), ball = open(new THREE.SphereGeometry(1, round, Math.round(round / 1.5))), all = {}, still = o => { o.castShadow = o.receiveShadow = false; return o; };
  const add = (name, mat, lean, bob) => { const o = new THREE.Group(), b = still(new THREE.Mesh(ball, mat)); o.add(b); g.add(o); all[name] = { o, b, lean, bob }; return all[name]; };
  add('saturn', saturn(), [16, -19], [0.075, 1, 0.3]); const blue = plastic({ color: '#5cc6da', room }), pale = plastic({ color: '#a9e4ee', room }); all.saturn.b.add(still(new THREE.Mesh(hoop(1.34, 1.64), blue)), still(new THREE.Mesh(hoop(1.70, 1.90), pale)));
  add('earth', earth(), [12, 16], [0.065, 1, 2.1]); all.earth.moon = still(new THREE.Mesh(ball, moon())); all.earth.o.add(all.earth.moon);
  add('jupiter', jupiter(), [8, -10], [0.055, 1, 4.0]); add('mars', mars(), [12, 14], [0.05, 2, 1.2]); add('rose', rose(), [8, 24], [0.05, 2, 3.4]); add('ice', ice(), [14, 22], [0.04, 2, 5.2]); all.ice.b.add(still(new THREE.Mesh(hoop(1.42, 1.66, 0.04), pale)));
  const _q = new Qt(), _p = new V3(), _s = new V3(), _m = new THREE.Matrix4(), rd = rng(seed), S = { g, all };

  // the blocks: they hang in the air and turn a little to and fro
  const nb = WHERE.wide.blocks.length, bm = still(new THREE.InstancedMesh(brick, paint({ room }), nb)), TURN = Array.from({ length: nb }, (_, i) => ({ q: new Qt().setFromEuler(new THREE.Euler(0.45 + 0.5 * rd(), 0.7 * (i % 2 ? 1 : -1) + 0.5 * rd(), -0.35 + 0.7 * rd())), a: new V3(rd() - 0.5, 1, rd() - 0.5).normalize(), o: 6.28 * rd(), n: 1 + i % 2 })); bm.frustumCulled = false; g.add(bm);
  // the confetti: it sinks slowly, turning, and there is always as much of it. It keeps off the planets and the blocks, and in front
  // of the number and its "st", of the bear and of the shooting star there is none
  const GEO = [paper(TL, 0.16), paper(TB, -0.14)], mat = plastic({ room }); let fall = 1.7;      // (how far each piece sinks before it begins anew)
  const LIGHT = [[-4.35, 1.15], [-2.95, 2.75], [-0.95, 4.0], [1.15, 4.42], [2.95, 3.98]], trail = x => { for (let i = 1; i < LIGHT.length; i++) if (x < LIGHT[i][0]) { const [a, b] = LIGHT[i - 1], [c, e] = LIGHT[i]; return x < a ? -99 : lerp(b, e, (x - a) / (c - a)); } return -99; };
  // (on the page the mark stands above it all and the words below: none comes that high, or that low)
  const strew = (P, w, h) => { const crown = far === D ? 0 : 1.4, near = fall < 1.5 ? 0.31 : 0.36, CON = [], rd = rng(seed), wide = Math.min(w, 9) - 0.2, low = mid - h, high = mid + h + 0.1, count = Math.round(clamp(26 * wide * h / 23, 12, MOST)), OFF = [...Object.values(P).filter(q => typeof q[0] === 'number').map(([x, y, , r], i) => [x, y, i ? 1.35 * r : 1.8 * r]), ...P.blocks.map(([x, y, , s]) => [x, y, 0.75 * s])]; for (let i = 0, k = 0; k < count && i < 9000; i++) {
    const x = lerp(-wide, wide, rd()), y = lerp(low, high, rd()), d = lerp(-0.5, 3.2, rd()), ph = rd(), y0 = y + fall * (0.5 - ph), y1 = y - fall / 2, y2 = y + fall / 2; if ((Math.abs(x) < (w < 4.5 ? 2.8 : 3.0) && y2 > -3.05 && y1 < 3.75) || (Math.abs(x) < 3.55 && y2 > -2.55 && y1 < 0.45) || (x > 1.45 && x < 3.60 && y2 > 3.4 && y1 < 5.35) || Math.hypot(x - 2.25, y0 - 3.9) < 0.8 || Math.abs(y0 - trail(x)) < 0.36 || (Math.abs(x) < crown && y2 > high - 0.2) || (crown && Math.abs(x) < 3.9 && y1 < low + 0.3)) continue;
    if (OFF.some(([a, b, r]) => Math.abs(x - a) < r + 0.20 && Math.abs(y - b) < r + 0.1 + fall / 2) || CON.some(c => Math.hypot(c.x - x, c.y - y) < near || Math.hypot(c.x - x, c.y0 - y0) < 1.44 * near)) continue; k++; CON.push({ y0, x, y, d, ph, j: +(rd() < 0.5), r: lerp(0.105, 0.165, rd()), hex: PAPER[k % PAPER.length], q: new Qt(rd() - 0.5, rd() - 0.5, rd() - 0.5, rd() - 0.5).normalize(), a: new V3(rd() - 0.5, rd() - 0.5, 0.3 * (rd() - 0.5)).normalize(), n: rd() < 0.5 ? 1 : -1, sway: 0.10 + 0.14 * rd(), o: 6.28 * rd() });
  } return CON; };
  const conf = [0, 1].map(j => { const m = still(new THREE.InstancedMesh(GEO[j], mat, MOST)); m.frustumCulled = false; g.add(m); return { m, list: [] }; });
  // and some of it lies on the cake
  const LIE = []; for (let i = 0; i < 900 && LIE.length < lying; i++) { const r = 2.86 * Math.sqrt(rd()), a = 6.28 * rd(), x = r * Math.cos(a), z = r * Math.sin(a); if (z < -0.35 || (x > -1.75 && x < 1.2 && z > 0.6) || (Math.abs(x) < 2.6 && z < 0) || LIE.some(c => Math.hypot(c.x - x, c.z - z) < 0.5)) continue; LIE.push({ x, z, j: +(rd() < 0.5), r: lerp(0.095, 0.135, rd()), t: 6.28 * rd(), hex: PAPER[LIE.length % PAPER.length], l: 0.10 * (rd() - 0.5) }); }
  S.lying = [0, 1].map(j => { const list = LIE.filter(c => c.j === j), m = new THREE.InstancedMesh(GEO[j], mat, Math.max(1, list.length)); m.count = list.length; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; list.forEach((c, i) => { m.setColorAt(i, ink(c.hex)); m.setMatrixAt(i, _m.compose(_p.set(c.x, 0.016 + 0.05 * c.r, c.z), _q.setFromAxisAngle(UP, c.t).multiply(qAx(X, -Math.PI / 2 + c.l)), _s.setScalar(c.r))); }); g.add(m); return m; });

  let far = D; const at = (x, y, d, out) => { const k = (far + d) / far; return out.copy(pic(x * k, mid + (y - mid) * k, d)); };
  // w, h: how much of the picture there is to be seen, from its middle to the side and to the top; from how far off
  S.place = (w = 4.9, h = 4.9, from = D) => { far = from;
    const how = w < 4.5 ? 'tall' : w < 6.2 ? 'wide' : 'broad', kx = how === 'tall' ? clamp(w / 3.8, 0.94, 1.12) : how === 'wide' ? clamp(w / 4.9, 0.86, 1.18) : clamp(w / 7.6, 0.84, 1.24), top = how === 'broad' ? 5.4 : how === 'tall' ? 5.64 : 5.94, low = how === 'broad' ? 3.3 : how === 'tall' ? 3.56 : 3.86, ky = clamp((mid + h - 4.2) / (top - 4.2), 0.35, 1.35), kl = clamp((h - mid - 2.2) / (low - 2.2), 0.35, 1.35);
    // (where there is little room above the number, what floats there is a little smaller, and stands further to the side)
    const fit = ([x, y, d, s, ...o]) => { const a = Math.abs(x), less = y > 3.9 ? Math.max(0, 1 - ky) : 0; return [a > 2.6 ? Math.sign(x) * (2.6 + (a - 2.6) * kx + (a < 4 ? 0.5 * less : 0)) : x, y > 3.9 ? 3.9 + (y - 3.9) * ky : y < -2.2 ? -2.2 + (y + 2.2) * kl : y, d, s * (1 - 0.4 * less), ...o]; }, P = Object.fromEntries(Object.entries(WHERE[how]).map(([n, v]) => [n, n === 'blocks' ? v.map(fit) : fit(v)])); S.how = how; fall = how === 'tall' ? 1.1 : 1.7; for (const n in all) { const [x, y, d, r] = P[n]; all[n].p = at(x, y, d, new V3()); all[n].r = r * (far + d) / far; } S.blocks = P.blocks.map(([x, y, d, s, hex], i) => { bm.setColorAt(i, ink(hex)); return { p: at(x, y, d, new V3()), s: s * (far + d) / far }; }); bm.instanceColor.needsUpdate = true; const CON = strew(P, w, h); conf.forEach((o, j) => { o.list = CON.filter(c => c.j === j); o.m.count = o.list.length; o.list.forEach((c, i) => o.m.setColorAt(i, ink(c.hex))); if (o.m.instanceColor) o.m.instanceColor.needsUpdate = true; }); S.paper = CON.length; };
  // t: seconds; it all comes round again after `round` seconds. when: a time of its own for each thing (kind, number), for films
  S.at = (t, round = 7.2, when = () => t) => {
    const turn = (k, i) => TAU * when(k, i) / round, wn = {}; let nth = 0; for (const n in all) { const w = wn[n] = turn(n === 'earth' ? 'earth' : 'planet', nth++), { o, b, lean, bob, p, r } = all[n]; o.position.copy(p); o.position.y += bob[0] * Math.sin(bob[1] * w + bob[2]); o.scale.setScalar(r); b.quaternion.copy(qAx(Z, lean[1] * DEG + 0.03 * Math.sin(w + bob[2]))).multiply(_q.setFromAxisAngle(X, lean[0] * DEG)); }
    // the earth turns once, and its moon goes round it once
    all.earth.b.quaternion.multiply(_q.setFromAxisAngle(UP, -(118 + 180 - 90) * DEG + wn.earth)); all.jupiter.b.quaternion.multiply(_q.setFromAxisAngle(UP, -90 * DEG - 0.42 * Math.sin(wn.jupiter) + 0.35)); all.mars.b.quaternion.multiply(_q.setFromAxisAngle(UP, -70 * DEG + 0.3 * Math.sin(wn.mars + 1)));
    const a = wn.earth + 0.9, m = all.earth.moon; m.position.set(1.62 * Math.cos(a), 0.36 * Math.cos(a) - 0.5 * Math.sin(a), 1.62 * Math.sin(a)); m.scale.setScalar(0.31); m.quaternion.setFromAxisAngle(UP, -a - 90 * DEG);
    TURN.forEach((T, i) => { const b = S.blocks[i], w = turn('block', i); _p.copy(b.p); _p.y += 0.06 * Math.sin(T.n * w + T.o); bm.setMatrixAt(i, _m.compose(_p, _q.setFromAxisAngle(T.a, 0.38 * Math.sin(w + T.o)).multiply(T.q), _s.setScalar(b.s))); }); bm.instanceMatrix.needsUpdate = true;
    for (const { m, list } of conf) { list.forEach((c, i) => { let u = when('paper', i) / round + c.ph; u -= Math.floor(u); at(c.x + c.sway * Math.sin(TAU * u + c.o), c.y + fall * (0.5 - u), c.d, _p); m.setMatrixAt(i, _m.compose(_p, _q.setFromAxisAngle(c.a, TAU * c.n * u).multiply(c.q), _s.setScalar(Math.max(1e-4, c.r * sm(u / 0.12) * sm((1 - u) / 0.12))))); }); m.instanceMatrix.needsUpdate = true; }
    g.updateMatrixWorld(true);
  };
  S.place(); S.at(0); return S;
}
