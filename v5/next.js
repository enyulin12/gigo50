// What happens behind the door. While one flies through it, your block flies ahead and clicks into the bear's hand, its stud down.
// The bear closes its eyes over it for a moment and sends it up; there it becomes a shooting star, goes round and round, and lights the
// "51" (see magic.js), while the bear simply looks up. Then it looks at you and nods, and there is time for the words of thanks. The
// star goes on circling, slowly, until it comes home, and the bear sends it up again.
import * as THREE from 'three';
import { V3, Qt, clamp, lerp, sm, ramp, sr, fade } from './util.js';
import { makeWish, LOOP, MID } from './wish.js';
import { PAGE as K } from './magic.js';

// SEE: the one moment for a picture that does not move: all is lit, the light still hangs in the air, and the bear looks at you
const TAU = 2 * Math.PI, SEE = K.bow - 0.03;

export async function makeNext(o) {
  const N = await makeWish({ ...o, fine: 48, time: K, page: true });
  // key: your block leaves the door; click: the bear has it; end: it has nodded, and there is time for words
  const AT = N.AT = { key: 1.5, click: 3.2 }, M = N.magic, still = o.still, _m = new THREE.Matrix4(), _r = new THREE.Matrix4(), _a = new V3(), _b = new V3(), _q = new Qt(), _q2 = new Qt(), _s = new V3(); AT.end = AT.click + K.word;

  // ---- the bear before it has the block: it looks up to it, quite still, and holds out its hand
  const B0 = M.bear(0), waits = t => { const k = sr(-0.62, 0, t), h = sr(-1.7, -0.9, t), mix = (a, b) => lerp(a, b, k); return { ...B0, nod: mix(-21 + 0.5 * Math.sin(TAU * t / 3.5), B0.nod), lean: mix(2.5, B0.lean), turn: mix((N.holds ? 4 : -4) * h, B0.turn), shut: mix(-0.95, B0.shut), look: [mix(0.01, B0.look[0]), mix(0.026, B0.look[1])], lift: B0.lift.map((v, i) => mix(8 + (i === N.holds ? 16 : 5) * h, v)) }; };
  // (and when it is tapped: one small jump for joy)
  let leap = -9; N.jump = tau => { if (tau < leap + 1.6) return false; leap = tau + 0.05; return true; };
  const glad = (S, c) => { const k = fade(c, 0, 0.14, 0.40, 1.1); return { ...S, nod: S.nod - 8 * k, turn: lerp(S.turn, 0, k), hop: c < 0.46 ? 0.30 * Math.sin(Math.PI * c / 0.46) : 0, lift: S.lift.map(v => lerp(v, 62, k)), shut: lerp(S.shut, 1, fade(c, 0.02, 0.10, 0.36, 0.52)) }; };

  // ---- everything, tau seconds after the door began to open. P0, Q0: where your block left
  const way = new THREE.CubicBezierCurve3(new V3(), new V3(), new V3(), new V3()); N.free = [4.9, 4.9, 24];
  N.at = (tau, P0, Q0) => {
    if (still) { M.at(SEE, true); return; }
    N.round.at(tau, LOOP, k => (k === 'paper' ? tau : 0.62 * tau)); const t = tau - AT.click, c = tau - leap;
    if (t >= 0) {
      M.at(t, t < K.C, t < K.C ? 0 : undefined, c > 0 && c < 2 ? S => glad(S, c) : null);
      if (t < 0.6) { const k = 1 + 0.10 * Math.exp(-9 * t) * Math.cos(TAU * 3.6 * t); N.yours.scale.set(2 - k, k, k); N.yours.updateMatrixWorld(true); } return;
    }
    N.held = false; N.yours.visible = tau > AT.key; N.pose(waits(t)); M.before(t); if (!P0) return;
    const u = clamp((tau - AT.key) / (AT.click - AT.key)), B = N.bear.body; B.localToWorld(way.v3.copy(N.home)); way.v0.copy(P0); way.v2.copy(way.v3).add(_b.set(0, 2.1, 0.5)); way.v1.copy(P0).lerp(way.v3, 0.42).add(_b.set(0, 0.8, 0)); way.getPoint(sm(u), _a);
    _q.slerpQuaternions(Q0, B.getWorldQuaternion(_q2).multiply(N.homeQ), sm(ramp(0.12, 0.86, u))); _m.compose(_a, _q, _s.setScalar(lerp(1, N.P.size, sm(ramp(0.05, 0.8, u))))); _r.copy(B.matrixWorld).invert().multiply(_m).decompose(N.yours.position, N.yours.quaternion, N.yours.scale); N.yours.updateMatrixWorld(true);
  };
  N.held = true; N.pose(waits(0)); N.home = N.grip.clone(); N.homeQ = N.gripQ.clone();      // (where its hand holds it, and how)

  // ---- what is heard and seen while it comes about: [when, what, which of them, how many there are]
  // (every block has its note)
  const own = M.cues.sort((a, b) => a[0] - b[0]), n = own.length, cues = N.cues = [[0, 'yours'], [K.close, 'hush'], [K.go - 0.12, 'send'], [K.star - 0.03, 'star'], [K.on - 0.1, 'round'], [K.lit, 'light'], [K.full, 'full'], [K.bow + 0.12, 'thank'], ...own.map(([t], i) => [t, 'block', i, n])].map(([t, ...x]) => [AT.click + t, ...x]).sort((a, b) => a[0] - b[0]);
  N.hands = () => N.bear.body.localToWorld(new V3().copy(N.grip));
  // how much of the picture there is to be seen (from its middle to the side, to the top), and from how far off: the planets find their places in it
  N.place = (w, h, far) => { if (Math.abs(w - N.free[0]) + Math.abs(h - N.free[1]) + Math.abs(far - N.free[2]) < 0.03) return; N.free = [w, h, far]; N.round.place(w, h, far); };
  // where a small star may light up: in the white round it all
  N.air = () => { const [w, h] = N.free, r = Math.random; for (let i = 0; i < 24; i++) { const x = lerp(-1, 1, r()) * Math.min(w, 9), y = MID + lerp(-h, h, r()); if (Math.abs(x) > 3.5 || y > 4.85) return N.pic(x, y, 2.6); } return N.pic(w, MID + h, 2.6); };
  // (drawn once as a whole, so that everything is ready)
  M.at(SEE, true); return N;
}
