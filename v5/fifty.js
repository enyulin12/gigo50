// The "50" the way the film leaves it: which year stands where and in what colour, and the pieces that
// fill the "0" (everyone's opinions). Grid (gx, gy) maps to world x = gx, z = gy; y is up, a block is 1 unit.
import { V3, UP, rng, qAx, qBasis } from './util.js';

const CELLS = [[0, 7]];                                                   // 1976, then 1977 to 2026
for (let x = 0; x <= 5; x++) CELLS.push([x, 8]);
for (let y = 7; y >= 5; y--) CELLS.push([5, y]);
for (let x = 5; x >= 0; x--) CELLS.push([x, 4]);
for (let y = 3; y >= 1; y--) CELLS.push([0, y]);
for (let x = 0; x <= 5; x++) CELLS.push([x, 0]);
for (let x = 9; x >= 7; x--) CELLS.push([x, 0]);                          // the "0": its left half, then its right half
for (let y = 1; y <= 8; y++) CELLS.push([7, y]);
for (let x = 8; x <= 12; x++) CELLS.push([x, 8]);
for (let y = 7; y >= 0; y--) CELLS.push([12, y]);
for (let x = 11; x >= 10; x--) CELLS.push([x, 0]);
const LAST = CELLS.length - 1, HALF = 25;

export const BLUES = ['#2469bc', '#1e5daa', '#2b74c8', '#1b5498', '#2f7ed3'];
export const LIMES = ['#d1e73e', '#c4db31', '#d9ed52', '#bcd42b', '#cbe338'];
const dir = (a, b) => new V3(b[0] - a[0], 0, b[1] - a[1]).normalize();

export const B = CELLS.map((cell, k) => {
  const p = new V3(cell[0], 0.5, cell[1]);
  const din = k === 0 ? new V3(0, 0, 1) : k === HALF ? new V3(-1, 0, 0) : dir(CELLS[k - 1], cell);
  const dout = k === 24 ? din.clone() : k === LAST ? new V3(-1, 0, 0) : dir(cell, CELLS[k + 1]);
  const s = din.clone().negate(), corner = k > 0 && k < LAST && din.dot(dout) < 0.5;
  const mile = k === LAST || (1976 + k) % 5 === 0, r = rng(k * 7 + 3);
  return {
    k, year: 1976 + k, p, s, dout, corner,
    q: corner ? qBasis(s, new V3().crossVectors(dout, s), dout) : qAx(UP, Math.atan2(-s.z, s.x)),
    hex: k === 0 ? '#2469bc' : mile ? '#f2f3ee' : (k <= 24 ? BLUES : LIMES)[Math.floor(r() * 5)],
    ink: mile && k > 0 ? '#2469bc' : k <= 24 ? '#ffffff' : '#1f3b63',
  };
});

// ---- the pieces: [layer (1 is the top one), colour, the half-size cells it covers ("73" is column 7, row 3)]
export const WHEEL = ['#e12e1e', '#f07c12', '#f1bb1c', '#32b25c', '#00ad9f', '#20a0e1', '#0b61cc', '#6f4bd9', '#a84ccf', '#e8589b'];
const RAW = [
  [0, 4, '09 19'], [0, 6, '411 511 510 610'], [0, 8, '73 63 72'], [0, 8, '111 011 010'], [0, 6, '52 51 42 53'], [0, 9, '03 04 14 13'], [0, 9, '712 711 710 611'],
  [0, 0, '110 210 29'], [0, 4, '211 311 212'], [0, 0, '60 61 62'], [0, 5, '20 10'], [0, 1, '43 44 34 24'], [0, 1, '612 512 513 413'], [0, 3, '41 31'], [0, 5, '66 56'],
  [0, 9, '48 49 59 69'], [0, 2, '71 70'], [0, 7, '28 27 18 17'], [0, 9, '35 25 26'], [0, 7, '33 32 22 23'], [0, 7, '58 57 68'], [0, 2, '15 16 06 07'],
  [0, 6, '213 113 313 013'], [0, 1, '11 01 00'], [0, 0, '30 40'], [0, 2, '65 55 75 74'], [0, 5, '38 39 310 410'], [0, 3, '713 613'], [0, 5, '45'], [0, 9, '21'],
  [0, 8, '312 412'], [0, 4, '78 77 76 79'], [0, 0, '112 012'], [0, 4, '12 02'], [0, 8, '50'], [0, 4, '54 64'], [0, 0, '08'], [0, 7, '05'], [0, 2, '67'],
  [1, 3, '73 72 74 63'], [1, 6, '512 513 612'], [1, 3, '11 21 22'], [1, 4, '02 12 03 13'], [1, 6, '111 110 010'], [1, 8, '57 58 68 78'], [1, 4, '19 18 08 29'],
  [1, 1, '15 14 04 05'], [1, 3, '611 711 710'], [1, 0, '09'], [1, 5, '510 610 59'], [1, 0, '17 27 28 16'], [1, 7, '39 38 310 210'], [1, 9, '49 410 48'],
  [1, 4, '53 43 33 44'], [1, 6, '70 60 61 62'], [1, 0, '211 212'], [1, 1, '64 65 54'], [1, 9, '52 42 41 31'], [1, 6, '79 69'], [1, 6, '56 55 45 35'],
  [1, 0, '24 25 34 23'], [1, 3, '112 113 213 012'], [1, 2, '07 06'], [1, 7, '013'], [1, 5, '313 413 412 312'], [1, 5, '77 67 76 66'], [1, 1, '411 511 311'],
  [1, 5, '51 50 40'], [1, 0, '01 00 10 20'], [1, 7, '32'], [1, 9, '713 613 712'], [1, 6, '26'], [1, 2, '75'], [1, 4, '011'], [1, 7, '30'], [1, 9, '71'],
];
export const LAND = new V3(9.5, 0.5, 4);                                   // the hollow in the middle of the "0": where your block goes
export const PIECES = RAW.map(([l, ci, s]) => {
  const cells = s.split(' ').map(c => [+c[0], +c.slice(1)]);
  let cx = 0, cz = 0; for (const [i, j] of cells) { cx += 7.75 + 0.5 * i; cz += 0.75 + 0.5 * j; }
  cx /= cells.length; cz /= cells.length;
  return { l, ci, cells, cx, cz, d: Math.hypot(cx - LAND.x, cz - LAND.z) };
});
// which pieces of the top layer lie side by side: a thought runs from one to the next
export const TOP = PIECES.filter(p => p.l === 1);
{
  const own = new Map(); TOP.forEach((p, n) => { p.n = n; for (const [i, j] of p.cells) own.set(i + ',' + j, n); });
  for (const p of TOP) { const s = new Set(); for (const [i, j] of p.cells) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const o = own.get((i + a) + ',' + (j + b)); if (o !== undefined && o !== p.n) s.add(o); } p.near = [...s]; }
}
