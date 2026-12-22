// The 51st year: the picture behind the door. The cake of the 50th year once more, dressed for a feast; in front 春麗熊, with your
// block in its hand: the stud stands in the clip, as it does with the toy. It closes its eyes over it and sends it up, and there it
// becomes a shooting star that brings the "51", block by block, and lights it; then the bear looks at you and nods (see magic.js). All round it, planets.
// The number is built like the one on the cake of the 50th year, of few large blocks, in the blues and limes, the lacquer and the
// light of the "50" of the page.
// Its own small world: y is up, the top of the cake is y = 0, one of the bear's blocks is 1.
import * as THREE from 'three';
import { V3, Qt, UP, DEG, clamp, lerp, qAx, qBasis } from './util.js';
import { BLUES, LIMES } from './fifty.js';
import { paintOf } from './colors.js';
import { plastic, paper, daylight, open, ink, world } from './plastic.js';
import { makeBear, mesh, plate, CLIP, SEAT, SHOULDER, NECK } from './bear.js';
import { word } from './letters.js';
import { makeSky } from './sky.js';
import { makeDress, sideShade } from './dress.js';
import { makeMagic, FILM } from './magic.js';

const X = new V3(1, 0, 0), Z = new V3(0, 0, 1);
export const LOOP = FILM.C, BS = 0.78, ROWS = 5, GAP = 0.32, R = 3.2, TOP = 0.32, SIDE = 1.2, FLOOR = -(TOP + SIDE), EL = 27, MID = 1.04;
export const INK = { yours: '#f1bb1c', teal: '#2b9aa2', gold: '#f3b23c' };
export const HOLDS = 1;                                // which hand has the block: the one on the right of the picture (the sun comes from the left, so its face stays in the light)

// (between its parts it lets the page draw, so that nothing stands still while it is being built)
const rest = () => new Promise(r => setTimeout(r));
export async function makeWish({ cube, still, get, env, fine = 72, time = FILM, page }) {
  const scene = new THREE.Scene(); scene.background = ink('#ffffff'); scene.environment = env; scene.environmentIntensity = 0.75;
  // (the room is turned so that the fronts of the blocks here mirror what the tops of the blocks of the "50" do: measured, the
  // colours come out the same. What is round, and the bear, mirror it the other way: they keep their deep colours)
  scene.environmentRotation.set(90 * DEG, 180 * DEG, 0, 'YXZ'); const room = { map: env, power: 0.75, turn: [-72 * DEG, 0, 0] };
  const camera = new THREE.PerspectiveCamera(22, 1, 0.1, 200), light = daylight(scene);
  // (the small blocks in the air and on the cake; and the large ones of the number, and yours, with every fine rounding of the drawing)
  const [square, bend] = (await Promise.all([get('block'), get('bend')])).map(j => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(j.pos.map(v => v / 1e4), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(j.nrm.map(v => v / 1e3), 3)); g.setIndex(j.idx); g.computeBoundingSphere(); return open(g); });
  const DARK = ['0.5 - max(abs(q.x), max(abs(q.y), abs(q.z)))', 'min(min(0.5 - q.x, 0.5 - q.z), min(0.5 - abs(q.y), 1.3 - length(q.xz - 0.771)))'].map(d => `col *= 1.0 - 0.58 * smoothstep(0.012, 0.30, ${d});`);
  const hollows = g => { const o = g.clone(), c = o.attributes.color; open(o, i => c.getX(i)); o.deleteAttribute('color'); return o; }, brick = hollows(cube), paint = o => plastic({ hollow: true, ...o }), gold = plastic({ color: INK.gold, metal: 1, rough: 0.24, coat: 0, room: { ...room, power: 1.5 } });

  // ---- the floor: white, with the light shadow of the cake on it; and the soft dark where something stands on something
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ color: 0x14233c, opacity: 0.13 })); floor.rotation.x = -Math.PI / 2; floor.position.y = FLOOR; floor.receiveShadow = true; scene.add(floor);
  const blur = stops => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 0, 128, 128, 128); for (const [u, a] of stops) g.addColorStop(u, `rgba(22,38,64,${a})`); x.fillStyle = g; x.fillRect(0, 0, 256, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const SPOT = blur([[0, 0.55], [0.45, 0.24], [1, 0]]), dark = (map, opacity, order = 1) => new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -8 }), lie = (w, h) => new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2);
  { const o = new THREE.Mesh(lie(2, 2), dark(blur([[0, 0.5], [R / 4.7, 0.5], [(R + 0.18) / 4.7, 0.30], [(R + 0.55) / 4.7, 0.11], [1, 0]]), 0.62)); o.scale.setScalar(4.7); o.position.y = FLOOR + 0.004; o.renderOrder = -1; scene.add(o); }

  // ---- the cake: a white top on a turquoise side, with icing, pearls and small blocks
  const turn = (P, n = 200) => { const g = new THREE.LatheGeometry(P.map(p => new THREE.Vector2(p[0], p[1])), n); g.deleteAttribute('uv'); return open(g); };
  const arcs = (cx, cy, r, a0, a1, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n) * Math.PI / 2; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
  const RT = R + 0.07, B = 0.13, sugar = paper(`float up = clamp(n.y, 0.0, 1.0), a = 0.5 - 0.5 * n.x, l = length(w.xz) / ${RT.toFixed(3)}; c = mix(mix(vec3(0.775, 0.825, 0.865), vec3(0.905, 0.935, 0.955), a), vec3(0.972, 0.980, 0.988), smoothstep(0.05, 0.92, up)); c = mix(c, vec3(0.945, 0.960, 0.975), up * smoothstep(0.35, -1.0, w.z / ${RT.toFixed(3)}) * 0.8); c += 0.022 * smoothstep(0.55, 0.80, up) * (1.0 - smoothstep(0.90, 0.995, up)) * (0.4 + a);`, { shade: 0.105 });
  const top = mesh(turn([[0, -TOP], [RT - B - 0.02, -TOP], ...arcs(RT - B, -TOP + B, B, -1, 0), ...arcs(RT - B, -B, B, 0, 1), [RT - B - 0.02, 0], [0, 0]]), sugar, scene);
  mesh(turn([[0, FLOOR], [R - 0.05, FLOOR], ...arcs(R - 0.05, FLOOR + 0.05, 0.05, -1, 0, 5), [R, -TOP - 0.001], [0, -TOP - 0.001]]), plastic({ color: INK.teal, rough: 0.5, coat: 0.35, coatRough: 0.4, room, draw: { main: sideShade(R, TOP, FLOOR) } }), scene);
  await rest(); const dress = makeDress({ scene, brick, paint, R, TOP, FLOOR, gold, page, room }); await rest();

  // ---- the "51", built the way the "50" on the cake of the 50th year is: of few large blocks, three wide and five high. The "5" is
  // that very "5" (square on the left, round on the right); the "1" has three at the bottom and goes up from the one in the middle.
  // Every block has its stud in the one before it; the first of each numeral has it in the cake
  const GLINT = 'float gl = 1.0 - smoothstep(0.0, uGlint.y, abs(0.86 * vAtW.x + 0.51 * vAtW.y - uGlint.x)); glow = mix(col, vec3(1.0), 0.6) * gl * gl * uGlint.z;';
  // (before the star has lit it, it is pale. uLit: where the light is just now, how wide it is, how bright; and how far the colours have come)
  const lit = { value: new THREE.Vector4(-99, 0.46, 0, 99) }, LIT = { head: 'uniform vec4 uLit;', main: 'float li = 0.80 * vAtW.x + 0.60 * vAtW.y, cr = (li - uLit.x) / uLit.y; col = mix(mix(vec3(0.79, 0.815, 0.85), col, 0.19), col, 1.0 - smoothstep(uLit.w - uLit.y, uLit.w + uLit.y, li)); glow += (0.30 + 0.70 * col) * vec3(1.0, 0.84, 0.46) * uLit.z * exp(-cr * cr);' };
  const sign = new THREE.Group(), LIST = [], WAY = { d: new V3(0, -1, 0), u: new V3(0, 1, 0), l: new V3(-1, 0, 0), r: new V3(1, 0, 0) }; scene.add(sign);
  // [column, row from the top, where its stud points to, for a round one: where its other end is]
  const lay = (x0, tones, list) => list.forEach(([c, r, s, to], i) => { const a = WAY[s], b = to && WAY[to]; LIST.push({ p: new V3((x0 + c + 0.5) * BS, (ROWS - r - 0.5) * BS, 0), r, kind: b ? 'arc' : 'cube', q: b ? qBasis(a, new V3().crossVectors(b, a), b) : qAx(Z, Math.atan2(a.y, a.x)), hex: tones[i % 2 ? 2 : 0] }); });      // (two shades that lie close together: one sees that they are single blocks, and it stays calm)
  lay(0, BLUES, [[0, 4, 'd'], [1, 4, 'l'], [2, 4, 'l', 'u'], [2, 3, 'd'], [2, 2, 'd', 'l'], [1, 2, 'r'], [0, 2, 'r'], [0, 1, 'd'], [0, 0, 'd'], [1, 0, 'l'], [2, 0, 'l']]);
  lay(3 + GAP, LIMES, [[1, 4, 'd'], [0, 4, 'r'], [2, 4, 'l'], [1, 3, 'd'], [1, 2, 'd'], [1, 1, 'd'], [1, 0, 'd'], [0, 0, 'r', 'd']]);
  const sets = [['cube', square, DARK[0]], ['arc', bend, DARK[1]]].map(([kind, geo, dark]) => { const list = LIST.filter(b => b.kind === kind), m = new THREE.InstancedMesh(geo, paint({ uniforms: { uLit: lit }, draw: { head: LIT.head, main: dark + GLINT + LIT.main } }), list.length); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; list.forEach((b, i) => m.setColorAt(i, ink(b.hex))); sign.add(m); return { m, list }; });
  // "st", small and plain, raised the way one writes it: at the upper right of the "1", as high as its uppermost block, level with its front.
  // (its two letters reach from 66 to 1198, and from the line up to 919, in 1/714 of the height of a capital; it grows from its middle. It casts no shadow: that would lie far off on the floor, a small spot by itself)
  const wide = (6 + GAP) * BS, blue = plastic({ color: '#2469bc', draw: { main: GLINT } }), SMALL = 0.607, u1 = SMALL / 714, stG = new THREE.Group(); sign.add(stG); for (const l of word('st', SMALL).list) { await rest(); mesh(plate(l.shapes, 0.17, 0.014, 10, 0.009), blue, stG, [l.x - 632 * u1, -460 * u1, 0]); } for (const m of stG.children) m.castShadow = false;
  stG.position.set((5 + GAP) * BS + 0.18 + 566 * u1, ROWS * BS - 459 * u1, BS / 2 - 0.085); { const a = 9 * DEG; sign.rotation.y = a; sign.position.set(-wide / 2 * Math.cos(a), 0, -1.6 + wide / 2 * Math.sin(a)); }
  // (the soft dark at its foot comes with the blocks that stand there)
  const FOOT = LIST.filter(b => b.r === ROWS - 1), foot = new THREE.InstancedMesh(lie(2.1 * BS, 2.1 * BS), dark(SPOT, 0.5), FOOT.length); foot.frustumCulled = false; foot.renderOrder = 1; sign.add(foot);

  // ---- the bear, and the block it holds: that one is yours
  const shape = await get('bear'); await rest(); const bear = makeBear(shape, room); await rest(); scene.add(bear.g); const uGlow = { value: 0 }, ym = paint({ color: INK.yours, rough: 0.56, spec: 0.5, coat: 0, room, uniforms: { uGlow }, draw: { head: 'uniform float uGlow;', main: DARK[0] + ' glow = mix(col, vec3(1.0), 0.25 * uGlow) * uGlow;' } }), yours = mesh(square, ym, bear.body);
  const seat = [[0, 0, 1.75, 1.75], [-0.27, 0.92, 0.95, 1.5], [0.27, 0.92, 0.95, 1.5]].map(([x, z, w, h]) => { const o = new THREE.Mesh(lie(w, h), dark(SPOT, 0.5)); o.renderOrder = 1; scene.add(o); return { o, x, z }; });

  // ---- what floats round it all: planets, blocks and confetti
  const eye = { r: X.clone(), u: new V3(0, Math.cos(EL * DEG), -Math.sin(EL * DEG)), f: new V3(0, -Math.sin(EL * DEG), -Math.cos(EL * DEG)) }, pic = (x, y, d) => new V3().addScaledVector(eye.r, x).addScaledVector(eye.u, y).addScaledVector(eye.f, d);
  await rest(); const sky = makeSky({ pic, brick, paint, mid: MID, round: fine, room }); scene.add(sky.g);
  const N = { round: sky, brick, room, gold, holds: HOLDS, scene, camera, sign, bear, light, sets, yours, floor, LIST, lit, still, BS, ROWS, FLOOR, world, top, dress, uGlow, grip: new V3(), gripQ: new Qt(), stG, eye, pic, held: true, P: { x: -0.05, z: 2.5, yaw: HOLDS ? 2.5 : -2.5, size: 1 } };
  const _m = new THREE.Matrix4(), _s = new V3(), _p = new V3(), _v = new V3(), _q = new Qt(), DOWN = qAx(Z, -Math.PI / 2), UPON = CLIP.top + 0.5;
  // the blocks of the "51", all in their places (or, while they come together, where `put` says)
  N.blocks = put => { for (const { m, list } of sets) { list.forEach((o, i) => { if (put) put(m, i, o); else m.setMatrixAt(i, _m.compose(o.p, o.q, _s.setScalar(BS))); }); m.instanceMatrix.needsUpdate = true; } }; N.blocks();
  N.foot = there => { FOOT.forEach((b, i) => foot.setMatrixAt(i, _m.compose(_p.set(b.p.x, 0.004, 0), _q.identity(), _s.setScalar(Math.max(1e-3, there(b)))))); foot.instanceMatrix.needsUpdate = true; }; N.foot(() => 1);
  // the bear. lift: how high each arm is raised (0: straight ahead, 90: straight up); shut: its eyes, 0 as they are, 1 closed, below
  // 0 wide open; look: where its eyes look, to the right and up; nod: up (-) or down; turn: to the right of the picture (+) or to the
  // left; lean: its body leans back; kick: its two feet
  N.pose = ({ yaw = 0, sway = 0, lean = 0, turn = 0, tilt = 0, nod = -9, lift = [8, 8], shut = -0.92, look = [0, 0.01], kick = [0, 0], hop = 0 } = {}) => {
    const P = N.P, a = sway * DEG, y = hop + 0.5 * Math.abs(Math.sin(a)); bear.g.position.set(P.x + Math.sign(a) * (0.5 - 0.5 * Math.cos(a)), y, P.z); bear.g.scale.setScalar(P.size); bear.g.rotation.set(0, (P.yaw + yaw) * DEG, -a, 'ZYX');
    // (the head turns about the edge under its chin: so no gap opens there. The body leans about its seat, and its feet stay where they are)
    const n = nod * DEG, w = turn * DEG, b = lean * DEG, z = 0.5 * (1 - Math.cos(n)); bear.head.rotation.set(n, w, -tilt * DEG, 'YXZ'); bear.head.position.set(z * Math.sin(w), NECK + 0.5 * Math.sin(n) + 0.12 * Math.abs(Math.sin(tilt * DEG)), z * Math.cos(w)); bear.shut.value = shut; bear.gaze.value.set(look[0], look[1]);
    bear.body.rotation.x = -b; bear.body.position.set(0, -SEAT * Math.cos(b), SEAT * Math.sin(b));
    bear.legs.forEach((l, i) => { l.rotation.x = b - kick[i] * DEG; }); bear.arms.forEach((g, i) => { g.rotation.x = -lift[i] * DEG; });
    // (your block stands on the hand, its stud in the clip)
    { const l = lift[HOLDS] * DEG, c = Math.cos(l), s = Math.sin(l); N.grip.set((HOLDS ? 1 : -1) * CLIP.x, SHOULDER + UPON * c + CLIP.z * s, CLIP.z * c - UPON * s); N.gripQ.setFromAxisAngle(X, -l).multiply(DOWN); if (N.held) { yours.position.copy(N.grip); yours.quaternion.copy(N.gripQ); yours.scale.setScalar(1); } }
    // (in the air it leaves less and less of a shadow)
    { const k = Math.exp(-2.4 * hop), b = (P.yaw + yaw) * DEG; for (const { o, x, z } of seat) { o.position.set(P.x + P.size * (x * Math.cos(b) + z * Math.sin(b)), 0.004, P.z + P.size * (z * Math.cos(b) - x * Math.sin(b))); o.rotation.y = b; o.scale.setScalar(P.size * (1 + 0.5 * hop)); o.material.opacity = 0.5 * k; } }
    scene.updateMatrixWorld(true);
  };
  N.view = (yaw = 0, el = EL, D = 24, t = [0, 0.05, 0], half = 4.9, up = 1.0) => { const y = yaw * DEG, e = el * DEG; camera.fov = 2 * Math.atan(half / D) / DEG; const T = _p.set(...t).add(_v.set(-Math.sin(y) * Math.sin(e), Math.cos(e), -Math.cos(y) * Math.sin(e)).multiplyScalar(up)); camera.position.set(T.x + D * Math.cos(e) * Math.sin(y), T.y + D * Math.sin(e), T.z + D * Math.cos(e) * Math.cos(y)); camera.up.copy(UP); camera.lookAt(T); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); };
  N.view(); await rest(); const magic = N.magic = makeMagic({ N, K: time });
  // (satin like the block one writes on: so it has the very colour that was chosen)
  N.color = hex => { ym.color.set(paintOf(hex)); magic.color(hex); }; N.color(INK.yours);
  // everything at the time t of the round that comes again and again. when: a time of its own for each thing that floats (for films)
  N.loop = (t, when) => { sky.at(t, time.C, when); magic.at(t); };
  N.loop(0); return N;
}
