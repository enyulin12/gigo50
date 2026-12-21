// The film's small sounds, made on the spot (Web Audio, nothing sampled). They only ever answer something the
// visitor does, and start with the first tap; the button at the top turns them off, and that is remembered.
let AC = null, OUT = null, NZ = null, on = true;
try { on = localStorage.getItem('gigo50wish.sound') !== 'off'; } catch (e) { /* no memory here: on */ }

export const isOn = () => on;
export function setOn(v) { on = v; try { localStorage.setItem('gigo50wish.sound', v ? 'on' : 'off'); } catch (e) { /* only for this visit, then */ } if (v) wake(); }
// must be called from inside a tap or a key press
export function wake() {
  if (!on) return;
  if (AC) { if (AC.state !== 'running') AC.resume().catch(() => {}); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    const c = AC.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 4; c.connect(AC.destination);
    OUT = AC.createGain(); OUT.gain.value = 0.7; OUT.connect(c);
    NZ = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const d = NZ.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch (e) { AC = null; }
}

function env(t, a, pk, dec) { const g = AC.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(pk, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); g.connect(OUT); return g; }
function nz(t, type, f, q, pk, a, dec, f1) {
  const s = AC.createBufferSource(), l = AC.createBiquadFilter(); s.buffer = NZ; l.type = type; l.Q.value = q; l.frequency.setValueAtTime(f, t); if (f1) l.frequency.exponentialRampToValueAtTime(f1, t + a + dec);
  s.connect(l).connect(env(t, a, pk, dec)); s.start(t, Math.random() * 0.5); s.stop(t + a + dec + 0.05);
}
function tn(t, type, f0, f1, pk, a, dec) { const o = AC.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + a + dec * 0.6); o.connect(env(t, a, pk, dec)); o.start(t); o.stop(t + a + dec + 0.05); }

const SND = {
  click(t, v = 1, p = 1) { nz(t, 'bandpass', 3600 * p, 1.3, 0.5 * v, 0.0008, 0.016); tn(t, 'triangle', 2900 * p, 1700 * p, 0.16 * v, 0.001, 0.028); nz(t + 0.026, 'bandpass', 2500 * p, 1.6, 0.42 * v, 0.0008, 0.02); tn(t + 0.026, 'sine', 300 * p, 160 * p, 0.3 * v, 0.002, 0.075); },
  tap(t, p = 1) { tn(t, 'sine', 1250 * p, 1750 * p, 0.1, 0.002, 0.07); nz(t, 'highpass', 5200, 0.7, 0.05, 0.001, 0.012); },
  hop(t) { tn(t, 'sine', 380, 760, 0.18, 0.005, 0.16); tn(t + 0.16, 'sine', 520, 1040, 0.11, 0.005, 0.14); },
  rise(t) { tn(t, 'sine', 300, 980, 0.2, 0.01, 0.22); tn(t, 'triangle', 600, 1960, 0.05, 0.01, 0.2); },
  chime(t, v = 1) { tn(t + 0.04, 'sine', 1046.5, 1046.5, 0.085 * v, 0.003, 1.2); tn(t + 0.04, 'sine', 1568, 1568, 0.065 * v, 0.003, 0.9); tn(t + 0.04, 'sine', 2093, 2093, 0.03 * v, 0.003, 0.5); },
  whoosh(t, v = 1) { nz(t, 'lowpass', 300, 0.9, 0.16 * v, 0.35, 0.9, 2600); },
  glide(t, d = 0.8) { nz(t, 'lowpass', 650, 0.8, 0.3, d * 0.55, d * 0.55, 1300); tn(t, 'sine', 131, 165, 0.08, d * 0.5, d * 0.55); },
  key(t, i = 0) { nz(t, 'bandpass', 3900 + 260 * (i % 3), 2.2, 0.2, 0.001, 0.016); tn(t, 'triangle', 1500 + 90 * i, 1200, 0.03, 0.001, 0.02); },
  turnkey(t) { for (let i = 0; i < 4; i++) { nz(t + i * 0.06, 'bandpass', 3400 + 260 * i, 2.4, 0.13, 0.0008, 0.011); tn(t + i * 0.06, 'triangle', 1250 + 110 * i, 1000 + 90 * i, 0.045, 0.001, 0.02); } },
  insert(t) { nz(t, 'bandpass', 1500, 1.4, 0.16, 0.05, 0.16, 3000); tn(t + 0.1, 'sine', 240, 150, 0.2, 0.004, 0.09); },
  wish(t) { SND.click(t, 1.1, 0.95); [784, 987.8, 1174.7, 1568].forEach((f, i) => tn(t + 0.05 + i * 0.05, 'sine', f, f, 0.07, 0.008, 1.5)); },
  shine(t) { nz(t, 'bandpass', 2600, 4, 0.11, 0.004, 0.4, 9000); tn(t, 'sine', 1975.5, 1975.5, 0.05, 0.002, 0.7); tn(t + 0.06, 'sine', 2637, 2637, 0.04, 0.002, 0.6); tn(t + 0.12, 'sine', 3951, 3951, 0.025, 0.002, 0.45); },
  ripple(t, i = 0) { const v = i ? 0.9 : 1, f = [523.3, 659.3][i % 2]; tn(t, 'sine', 430, 980, 0.1 * v, 0.004, 0.13); tn(t + 0.02, 'sine', 98, 76, 0.13 * v, 0.03, 0.5); nz(t, 'lowpass', 420, 0.8, 0.09 * v, 0.28, 0.6, 1100); tn(t + 0.1, 'sine', f * 2, f * 2, 0.03 * v, 0.01, 0.9); tn(t + 0.16, 'sine', f * 3, f * 3, 0.012 * v, 0.01, 0.6); },
  magic(t) { nz(t, 'bandpass', 1200, 3, 0.09, 0.6, 1.0, 5200); [659.3, 987.8, 1318.5].forEach((f, i) => tn(t + 0.1 + i * 0.12, 'sine', f, f, 0.055, 0.05, 1.4)); },
  end(t) { [130.8, 196, 261.6, 392, 523.3, 659.3, 784].forEach((f, i) => tn(t + i * 0.04, 'sine', f, f, [0.1, 0.055, 0.07, 0.055, 0.055, 0.04, 0.026][i], 0.09, 2.05)); },
};
export function cue(name, ...a) { if (!on || !AC || AC.state !== 'running' || document.hidden) return; try { SND[name](AC.currentTime + 0.01, ...a); } catch (e) { /* silent, then */ } }
