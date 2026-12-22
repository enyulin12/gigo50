// The colours a visitor can pick, in three rows round the colour wheel (light, clear, deep), all clean: no
// greys and nothing muddy. The film's own gold is the one it starts with.
// (its name in Chinese, which is also what the sheet gets, and in English; the colour as it is seen; and the paint that
// looks like it on the front of the block in this light)
export const COLORS = [
  ['櫻花粉', 'Cherry blossom', '#ff9db0', '#ff95ab'], ['蜜桃橘', 'Peach', '#ffb27a', '#ffae67'], ['檸檬黃', 'Lemon', '#ffe04d', '#ffe31a'], ['嫩芽綠', 'Spring green', '#a9e05a', '#8bb849'], ['薄荷綠', 'Mint', '#7be0c3', '#65b89f'], ['天空藍', 'Sky blue', '#86cdfb', '#78ceff'], ['丁香紫', 'Lilac', '#c3a5f7', '#bc9bf2'],
  ['大紅', 'Bright red', '#e12e1e', '#b8200e'], ['橘子橘', 'Orange', '#f07c12', '#d36702'], ['金黃', 'Golden yellow', '#f1bb1c', '#d7a403'], ['草地綠', 'Grass green', '#32b25c', '#29924b'], ['湖水綠', 'Teal', '#00ad9f', '#018c80'], ['海洋藍', 'Ocean blue', '#20a0e1', '#1382b7'], ['葡萄紫', 'Grape', '#a84ccf', '#8a3ea9'],
  ['桃紅', 'Hot pink', '#e8589b', '#c1487f'], ['珊瑚紅', 'Coral', '#ff6b57', '#ff512e'], ['智高綠', 'Gigo green', '#d1e73e', '#adbf32'], ['森林綠', 'Forest green', '#16853f', '#076b2e'], ['孔雀藍', 'Peacock blue', '#0b7f95', '#036577'], ['智高藍', 'Gigo blue', '#2469bc', '#1b5599'], ['靛紫', 'Indigo', '#6f4bd9', '#5b3db2'],
].map(([name, en, hex, paint]) => ({ name, en, hex, paint }));
export const paintOf = hex => (COLORS.find(c => c.hex === hex) || { paint: hex }).paint;
export const START = 9;

// the blank part of the block's front, in parts of its width from the middle: from just under the hole down to the line
export const FACE = { top: 0.236, line: 0.437 };

// the ink that reads best on a colour: the film's dark blue, or white
const lin = v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const lum = h => { const n = parseInt(h.slice(1), 16); return 0.2126 * lin((n >> 16) / 255) + 0.7152 * lin((n >> 8 & 255) / 255) + 0.0722 * lin((n & 255) / 255); };
const DARK = '#10263f', LD = lum(DARK);
export const inkOn = hex => { const l = lum(hex); return (l + 0.05) / (LD + 0.05) >= 1.05 / (l + 0.05) ? DARK : '#ffffff'; };

// the same colour in the shade: k of its lightness, and a little richer instead of greyer (yellow goes toward amber, lime
// toward leaf green, sky toward blue). Worked out in OKLab, where equal steps look equal
const cube = x => x * x * x, srgb = v => Math.round(255 * Math.min(1, Math.max(0, v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)));
export function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16), [r, g, b] = [n >> 16, n >> 8 & 255, n & 255].map(v => lin(v / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, Z = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const near = (h, at, w) => Math.exp(-(((h - at) / w) ** 2)), h0 = (Math.atan2(Z, A) * 180 / Math.PI + 360) % 360, dark = 1 - k;
  const h = (h0 + dark * (-70 * near(h0, 90, 20) + 45 * near(h0, 126, 16) + 35 * near(h0, 235, 25) - 25 * near(h0, 60, 14))) * Math.PI / 180, L1 = L * k;
  for (let c = Math.hypot(A, Z) * (1 + 0.25 * dark); ; c *= 0.96) {      // (as rich as the screen can show it)
    const a = c * Math.cos(h), z = c * Math.sin(h), p = cube(L1 + 0.3963377774 * a + 0.2158037573 * z), q = cube(L1 - 0.1055613458 * a - 0.0638541728 * z), t = cube(L1 - 0.0894841775 * a - 1.291485548 * z);
    const o = [4.0767416621 * p - 3.3077115913 * q + 0.2309699292 * t, -1.2684380046 * p + 2.6097574011 * q - 0.3413193965 * t, -0.0041960863 * p - 0.7034186147 * q + 1.707614701 * t];
    if (c < 0.005 || o.every(v => v > -0.0005 && v < 1.0005)) return '#' + o.map(v => srgb(v).toString(16).padStart(2, '0')).join('');
  }
}
// the hole of the block, close up: its wall, and its floor from the darker to the lighter side. In a light colour it stays
// light enough for dark ink on it, in a full one it is deep enough for white
const pale = hex => lum(hex) > 0.4;
export const hollow = hex => (pale(hex) ? [0.7, 0.83, 0.95] : [0.6, 0.7, 0.86]).map(k => shade(hex, k)), inkIn = hex => (pale(hex) ? DARK : '#ffffff');
// the light that falls on its face there: this much white, at this many parts of its width from the middle
export const glowAt = (x, y) => 0.2 * Math.exp(-4 * ((x + 0.24) ** 2 + (y - 0.38) ** 2));