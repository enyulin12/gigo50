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
  // the door: a light runs along its seam, the bolt draws back, it swings open; and the last block is in its place
  unlock(t) { nz(t, 'bandpass', 1700, 5, 0.09, 0.12, 0.42, 7200); [1046.5, 1318.5, 1568, 2093].forEach((f, i) => tn(t + i * 0.085, 'sine', f, f, 0.034, 0.004, 0.5)); },
  bolt(t) { nz(t, 'lowpass', 950, 0.9, 0.3, 0.002, 0.07); tn(t, 'sine', 132, 74, 0.3, 0.003, 0.17); nz(t + 0.11, 'bandpass', 1900, 1.6, 0.16, 0.001, 0.03); },
  open(t) { nz(t, 'lowpass', 240, 0.8, 0.2, 0.55, 1.35, 3600); [130.8, 196, 261.6, 329.6, 392, 523.3].forEach((f, i) => tn(t + 0.1 + i * 0.11, 'sine', f, f, [0.09, 0.05, 0.055, 0.045, 0.045, 0.035][i], 0.3, 1.5)); },
  // the wish: a breath; it is sent up; the block turns into the star; the star goes round, glittering; block after block, a scale that
  // climbs; the light runs over the number, and all of it is lit; and the nod
  hush(t) { [523.3, 659.3, 784].forEach((f, i) => tn(t + 0.09 * i, 'sine', f, f, 0.03, 0.12, 0.75)); nz(t, 'bandpass', 2400, 3, 0.02, 0.25, 0.5, 5200); },
  send(t) { nz(t, 'lowpass', 420, 0.8, 0.13, 0.16, 0.50, 2800); tn(t, 'sine', 392, 784, 0.075, 0.06, 0.55); tn(t + 0.04, 'sine', 784, 1568, 0.022, 0.06, 0.50); },
  star(t) { SND.shine(t); [1568, 2093, 2637, 3136].forEach((f, i) => tn(t + 0.03 * i, 'sine', f, f, 0.04, 0.003, 0.9)); },
  round(t) { nz(t, 'bandpass', 900, 2.4, 0.07, 1.1, 1.1, 5600); for (let i = 0; i < 26; i++) { const f = 2093 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][(i * 5) % 8] / 12); tn(t + i * 0.082 + 0.02 * ((i * 7) % 3), 'sine', f, f, 0.010 + 0.006 * ((i * 3) % 4) / 3, 0.002, 0.32); } },
  note(t, i = 0, n = 19) { const s = Math.round(i / Math.max(1, n - 1) * 15), f = 392 * 2 ** (([0, 2, 4, 7, 9][s % 5] + 12 * Math.floor(s / 5)) / 12); SND.click(t, 0.34, 0.95 + 0.02 * i); tn(t + 0.02, 'sine', f, f, 0.06, 0.003, 0.7); tn(t + 0.02, 'sine', 2 * f, 2 * f, 0.018, 0.002, 0.35); },
  light(t) { nz(t, 'bandpass', 1300, 2.6, 0.07, 0.40, 0.45, 7200); [784, 880, 987.8, 1174.7, 1318.5, 1568, 1760, 1975.5, 2349.3].forEach((f, i) => tn(t + 0.062 * i, 'sine', f, f, 0.030, 0.004, 0.60)); },
  thank(t) { tn(t, 'sine', 523.3, 523.3, 0.05, 0.02, 0.9); tn(t + 0.17, 'sine', 659.3, 659.3, 0.045, 0.02, 1.1); tn(t + 0.17, 'sine', 1318.5, 1318.5, 0.012, 0.01, 0.7); },
  full(t) { SND.click(t, 0.9, 0.95); SND.shine(t); SND.end(t + 0.02); [784, 987.8, 1174.7, 1568, 2093].forEach((f, i) => tn(t + 0.06 + i * 0.06, 'sine', f, f, 0.05, 0.006, 1.7)); },
  end(t) { [130.8, 196, 261.6, 392, 523.3, 659.3, 784].forEach((f, i) => tn(t + i * 0.04, 'sine', f, f, [0.1, 0.055, 0.07, 0.055, 0.055, 0.04, 0.026][i], 0.09, 2.05)); },
};
export function cue(name, ...a) { if (!on || !AC || AC.state !== 'running' || document.hidden) return; try { SND[name](AC.currentTime + 0.01, ...a); } catch (e) { /* silent, then */ } }
