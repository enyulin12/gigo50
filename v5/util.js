// Small math helpers shared by the film modules.
import * as THREE from 'three';

export const V3 = THREE.Vector3, Qt = THREE.Quaternion;
export const DEG = Math.PI / 180, UP = new THREE.Vector3(0, 1, 0);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, u) => a + (b - a) * u;
export const sm = u => { u = clamp(u); return u * u * (3 - 2 * u); };
export const sm5 = u => { u = clamp(u); return u * u * u * (u * (6 * u - 15) + 10); };   // softer still: at rest at both ends
export const ramp = (a, b, x) => clamp((x - a) / (b - a));
export const sr = (a, b, x) => sm((x - a) / (b - a));
export const fade = (t, a, b, c, d) => Math.min(sr(a, b, t), 1 - sr(c, d, t));
export const eOut = (u, p = 3) => 1 - (1 - clamp(u)) ** p;
export const eIn = (u, p = 2) => clamp(u) ** p;
export const eIO = u => { u = clamp(u); return u < .5 ? 4 * u * u * u : 1 - ((-2 * u + 2) ** 3) / 2; };
export const eBack = (u, s = 1.7) => { u = clamp(u) - 1; return 1 + u * u * ((s + 1) * u + s); };

// Deterministic random numbers, so a scrubbed frame always looks the same.
export function rng(seed) {
  let s = (Math.imul(seed | 0, 2654435761) ^ 0x5bd1e995) >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
}

// Monotone cubic interpolation (no overshoot at plateaus) for camera channels.
export function pchip(ts, ys, first = 0) {      // (first: how steeply it begins)
  const n = ts.length, h = [], d = [], m = new Array(n).fill(0); m[0] = first;
  for (let i = 0; i < n - 1; i++) { h[i] = ts[i + 1] - ts[i]; d[i] = (ys[i + 1] - ys[i]) / h[i]; }
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) m[i] = 0;
    else { const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1]; m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); }
  }
  return t => {
    if (t <= ts[0]) return ys[0];
    if (t >= ts[n - 1]) return ys[n - 1];
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (ts[mid] <= t) lo = mid; else hi = mid; }
    const H = h[lo], u = (t - ts[lo]) / H, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * ys[lo] + (u3 - 2 * u2 + u) * H * m[lo] + (-2 * u3 + 3 * u2) * ys[lo + 1] + (u3 - u2) * H * m[lo + 1];
  };
}

// tint colour k toward another by a. Straight across, blue and gold meet in a muddy grey; so a cold colour goes
// by way of light instead, the way a lit thing does, and stays clean all the way.
export function tintTo(k, to, a) {
  if (a <= 0) return k;
  const cold = clamp((k.b - k.r) * 2 + 0.2), m = 0.55 * cold * Math.sin(Math.PI * Math.min(1, a));
  k.lerp(to, lerp(a, sr(0.15, 0.85, a), cold)); k.r += (1 - k.r) * m; k.g += (1 - k.g) * m; k.b += (1 - k.b) * m; return k;
}

export const qAx = (ax, a) => new Qt().setFromAxisAngle(ax, a);
const M4 = new THREE.Matrix4();
export const qBasis = (x, y, z) => new Qt().setFromRotationMatrix(M4.makeBasis(x, y, z));
export function bez(a, b, c, d, u, o) {
  const v = 1 - u;
  return o.set(0, 0, 0).addScaledVector(a, v * v * v).addScaledVector(b, 3 * v * v * u).addScaledVector(c, 3 * v * u * u).addScaledVector(d, u * u * u);
}

// Damped wobble used after every click.
export function wob(tau, amp, damp = 6) {
  if (tau < 0 || tau > 1.4) return 0;
  return amp * Math.exp(-damp * tau) * Math.sin(2 * Math.PI * 6.5 * tau);
}
