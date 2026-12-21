// The colours a visitor can pick, in three rows round the colour wheel (light, clear, deep), all clean: no
// greys and nothing muddy. The film's own gold is the one it starts with.
// (name, the colour as it is seen, and the paint that looks like it on the front of the block in this light)
export const COLORS = [
  ['櫻花粉', '#ff9db0', '#ff95ab'], ['蜜桃橘', '#ffb27a', '#ffae67'], ['檸檬黃', '#ffe04d', '#ffe31a'], ['嫩芽綠', '#a9e05a', '#8bb849'], ['薄荷綠', '#7be0c3', '#65b89f'], ['天空藍', '#86cdfb', '#78ceff'], ['丁香紫', '#c3a5f7', '#bc9bf2'],
  ['大紅', '#e12e1e', '#b8200e'], ['橘子橘', '#f07c12', '#d36702'], ['金黃', '#f1bb1c', '#d7a403'], ['草地綠', '#32b25c', '#29924b'], ['湖水綠', '#00ad9f', '#018c80'], ['海洋藍', '#20a0e1', '#1382b7'], ['葡萄紫', '#a84ccf', '#8a3ea9'],
  ['桃紅', '#e8589b', '#c1487f'], ['珊瑚紅', '#ff6b57', '#ff512e'], ['智高綠', '#d1e73e', '#adbf32'], ['森林綠', '#16853f', '#076b2e'], ['孔雀藍', '#0b7f95', '#036577'], ['智高藍', '#2469bc', '#1b5599'], ['靛紫', '#6f4bd9', '#5b3db2'],
].map(([name, hex, paint]) => ({ name, hex, paint }));
export const paintOf = hex => (COLORS.find(c => c.hex === hex) || { paint: hex }).paint;
export const START = 9;

// the blank part of the block's front, in parts of its width from the middle: from just under the hole down to the line
export const FACE = { top: 0.236, line: 0.437 };

// the ink that reads best on a colour: the film's dark blue, or white
const lin = v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const lum = h => { const n = parseInt(h.slice(1), 16); return 0.2126 * lin((n >> 16) / 255) + 0.7152 * lin((n >> 8 & 255) / 255) + 0.0722 * lin((n & 255) / 255); };
const DARK = '#10263f', LD = lum(DARK);
export const inkOn = hex => { const l = lum(hex); return (l + 0.05) / (LD + 0.05) >= 1.05 / (l + 0.05) ? DARK : '#ffffff'; };
