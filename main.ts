// THE WORLD IN ONE DAY — Thursday 3 December 2026
// A one-page newspaper front page, drawn entirely from code.
// No image files, no font files, no network, fully deterministic.
//
// Run:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Output: <MAKEFUN_OUTPUT_DIR>/entry.png  (1024 x 1024, RGBA PNG)

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

const W = 1024;
const H = 1024;

type RGBA = [number, number, number, number];

const PAPER: RGBA = [247, 241, 227, 255]; // warm newsprint
const PANEL: RGBA = [238, 229, 208, 255]; // slightly darker panel
const INK: RGBA = [22, 22, 22, 255]; // near-black ink
const RED: RGBA = [193, 39, 45, 255]; // the one red accent
const GRAY: RGBA = [140, 140, 140, 255]; // smoke grey
const LGRAY: RGBA = [188, 188, 188, 255]; // light smoke
const GOLD: RGBA = [212, 160, 40, 255]; // tiny gold dots on a flag

// ---------------------------------------------------------------------------
// Pixel buffer + canvas helpers
// ---------------------------------------------------------------------------

const buf = Buffer.alloc(W * H * 4);
for (let i = 0; i < W * H; i++) {
  buf[i * 4] = PAPER[0];
  buf[i * 4 + 1] = PAPER[1];
  buf[i * 4 + 2] = PAPER[2];
  buf[i * 4 + 3] = 255;
}

function px(x: number, y: number, c: RGBA): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const o = (y * W + x) * 4;
  buf[o] = c[0];
  buf[o + 1] = c[1];
  buf[o + 2] = c[2];
  buf[o + 3] = 255;
}

function rect(x: number, y: number, w: number, h: number, c: RGBA): void {
  for (let j = y; j < y + h; j++) {
    for (let i = x; i < x + w; i++) px(i, j, c);
  }
}

function outline(x: number, y: number, w: number, h: number, c: RGBA, t: number): void {
  rect(x, y, w, t, c);
  rect(x, y + h - t, w, t, c);
  rect(x, y, t, h, c);
  rect(x + w - t, y, t, h, c);
}

function line(x0: number, y0: number, x1: number, y1: number, c: RGBA): void {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  for (;;) {
    px(x, y, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
}

function circle(cx: number, cy: number, r: number, c: RGBA): void {
  for (let y = cy - r; y <= cy + r; y++) {
    const dy = y - cy;
    const dx = Math.floor(Math.sqrt(r * r - dy * dy));
    for (let x = cx - dx; x <= cx + dx; x++) px(x, y, c);
  }
}

function fillPoly(pts: Array<[number, number]>, c: RGBA): void {
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    minY = Math.min(minY, p[1]);
    maxY = Math.max(maxY, p[1]);
  }
  for (let y = Math.ceil(minY); y <= maxY; y++) {
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
        const t = (y - a[1]) / (b[1] - a[1]);
        xs.push(a[0] + t * (b[0] - a[0]));
      }
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const x0 = Math.ceil(xs[k]);
      const x1 = Math.floor(xs[k + 1]);
      for (let x = x0; x <= x1; x++) px(x, y, c);
    }
  }
}

function starPoints(
  cx: number,
  cy: number,
  rOuter: number,
  rInner: number,
  points: number,
): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? rOuter : rInner;
    const a = (Math.PI * i) / points - Math.PI / 2;
    out.push([Math.round(cx + r * Math.cos(a)), Math.round(cy + r * Math.sin(a))]);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Pixel font: my own 7 x 9 glyphs, drawn from scratch.
// Each glyph is 9 rows of 7 characters. '#' = ink, '.' = empty.
// Advance is 8 columns (7 glyph + 1 space).
// ---------------------------------------------------------------------------

const FONT: Record<string, string[]> = {
  A: [
    '..###..',
    '.#...#.',
    '#.....#',
    '#.....#',
    '#######',
    '#.....#',
    '#.....#',
    '#.....#',
    '#.....#',
  ],
  B: [
    '######.',
    '#.....#',
    '#.....#',
    '#.....#',
    '######.',
    '#.....#',
    '#.....#',
    '#.....#',
    '######.',
  ],
  C: [
    '..####.',
    '.#....#',
    '#......',
    '#......',
    '#......',
    '#......',
    '#......',
    '.#....#',
    '..####.',
  ],
  D: [
    '#####..',
    '#....#.',
    '#.....#',
    '#.....#',
    '#.....#',
    '#.....#',
    '#.....#',
    '#....#.',
    '#####..',
  ],
  E: [
    '#######',
    '#......',
    '#......',
    '#......',
    '#####..',
    '#......',
    '#......',
    '#......',
    '#######',
  ],
  F: [
    '#######',
    '#......',
    '#......',
    '#......',
    '#####..',
    '#......',
    '#......',
    '#......',
    '#......',
  ],
  G: [
    '..####.',
    '.#....#',
    '#......',
    '#......',
    '#..###.',
    '#....#.',
    '#....#.',
    '.#...#.',
    '..###..',
  ],
  H: [
    '#.....#',
    '#.....#',
    '#.....#',
    '#.....#',
    '#######',
    '#.....#',
    '#.....#',
    '#.....#',
    '#.....#',
  ],
  I: [
    '.#####.',
    '...#...',
    '...#...',
    '...#...',
    '...#...',
    '...#...',
    '...#...',
    '...#...',
    '.#####.',
  ],
  J: [
    '..####.',
    '.....#.',
    '.....#.',
    '.....#.',
    '.....#.',
    '.....#.',
    '#....#.',
    '.#...#.',
    '..###..',
  ],
  K: [
    '#....#.',
    '#...#..',
    '#..#...',
    '#.#....',
    '##.....',
    '#.#....',
    '#..#...',
    '#...#..',
    '#....#.',
  ],
  L: [
    '#......',
    '#......',
    '#......',
    '#......',
    '#......',
    '#......',
    '#......',
    '#......',
    '#######',
  ],
  M: [
    '#.....#',
    '##...##',
    '#.#.#.#',
    '#.#.#.#',
    '#.....#',
    '#.....#',
    '#.....#',
    '#.....#',
    '#.....#',
  ],
  N: [
    '#.....#',
    '##....#',
    '#.#...#',
    '#..#..#',
    '#...#.#',
    '#....##',
    '#.....#',
    '#.....#',
    '#.....#',
  ],
  O: [
    '..###..',
    '.#...#.',
    '#.....#',
    '#.....#',
    '#.....#',
    '#.....#',
    '#.....#',
    '.#...#.',
    '..###..',
  ],
  P: [
    '######.',
    '#.....#',
    '#.....#',
    '#.....#',
    '######.',
    '#......',
    '#......',
    '#......',
    '#......',
  ],
  Q: [
    '..###..',
    '.#...#.',
    '#.....#',
    '#.....#',
    '#.....#',
    '#.....#',
    '#..#..#',
    '.#.#..#',
    '..##.#.',
  ],
  R: [
    '######.',
    '#.....#',
    '#.....#',
    '#.....#',
    '######.',
    '#.#....',
    '#..#...',
    '#...#..',
    '#....#.',
  ],
  S: [
    '..####.',
    '.#....#',
    '#......',
    '#......',
    '..###..',
    '.....#.',
    '.....#.',
    '#....#.',
    '.####..',
  ],
  T: [
    '#######',
    '...#...',
    '...#...',
    '...#...',
    '...#...',
    '...#...',
    '...#...',
    '...#...',
    '...#...',
  ],
  U: [
    '#.....#',
    '#.....#',
    '#.....#',
    '#.....#',
    '#.....#',
    '#.....#',
    '#.....#',
    '.#...#.',
    '..###..',
  ],
  V: [
    '#.....#',
    '#.....#',
    '#.....#',
    '#.....#',
    '#.....#',
    '#.....#',
    '.#...#.',
    '.#...#.',
    '..#.#..',
  ],
  W: [
    '#.....#',
    '#.....#',
    '#.....#',
    '#.....#',
    '#.....#',
    '#.#.#.#',
    '#.#.#.#',
    '##...##',
    '#.....#',
  ],
  X: [
    '#.....#',
    '.#...#.',
    '..#.#..',
    '...#...',
    '...#...',
    '...#...',
    '..#.#..',
    '.#...#.',
    '#.....#',
  ],
  Y: [
    '#.....#',
    '#.....#',
    '.#...#.',
    '..#.#..',
    '...#...',
    '...#...',
    '...#...',
    '...#...',
    '...#...',
  ],
  Z: [
    '#######',
    '.....#.',
    '....#..',
    '...#...',
    '..#....',
    '.#.....',
    '#......',
    '#......',
    '#######',
  ],
  '0': [
    '..###..',
    '.#...#.',
    '#...#.#',
    '#..#..#',
    '#.#...#',
    '##....#',
    '#.....#',
    '.#...#.',
    '..###..',
  ],
  '1': [
    '...#...',
    '..##...',
    '.#.#...',
    '...#...',
    '...#...',
    '...#...',
    '...#...',
    '...#...',
    '.#####.',
  ],
  '2': [
    '..###..',
    '.#...#.',
    '.....#.',
    '....#..',
    '...#...',
    '..#....',
    '.#.....',
    '#......',
    '#######',
  ],
  '3': [
    '#####..',
    '....#..',
    '....#..',
    '....#..',
    '.####..',
    '....#..',
    '....#..',
    '....#..',
    '#####..',
  ],
  '4': [
    '....#..',
    '...##..',
    '..#.#..',
    '.#..#..',
    '#...#..',
    '#######',
    '....#..',
    '....#..',
    '....#..',
  ],
  '5': [
    '#######',
    '#......',
    '#......',
    '#####..',
    '....#..',
    '....#..',
    '....#..',
    '#...#..',
    '.###...',
  ],
  '6': [
    '..###..',
    '.#.....',
    '#......',
    '#......',
    '#####..',
    '#....#.',
    '#....#.',
    '.#...#.',
    '..###..',
  ],
  '7': [
    '#######',
    '.....#.',
    '....#..',
    '...#...',
    '..#....',
    '.#.....',
    '#......',
    '#......',
    '#......',
  ],
  '8': [
    '..###..',
    '.#...#.',
    '#.....#',
    '.#...#.',
    '..###..',
    '#.....#',
    '#.....#',
    '.#...#.',
    '..###..',
  ],
  '9': [
    '..###..',
    '.#...#.',
    '#....#.',
    '#....#.',
    '.#####.',
    '.....#.',
    '.....#.',
    '#....#.',
    '.###...',
  ],
  ' ': [
    '.......',
    '.......',
    '.......',
    '.......',
    '.......',
    '.......',
    '.......',
    '.......',
    '.......',
  ],
  '.': [
    '.......',
    '.......',
    '.......',
    '.......',
    '.......',
    '.......',
    '.......',
    '..##...',
    '..##...',
  ],
  ',': [
    '.......',
    '.......',
    '.......',
    '.......',
    '.......',
    '.......',
    '..##...',
    '..##...',
    '.#.....',
  ],
  ':': [
    '.......',
    '..##...',
    '..##...',
    '.......',
    '.......',
    '.......',
    '..##...',
    '..##...',
    '.......',
  ],
  ';': [
    '.......',
    '..##...',
    '..##...',
    '.......',
    '.......',
    '.......',
    '..##...',
    '..##...',
    '.#.....',
  ],
  '!': [
    '..#....',
    '..#....',
    '..#....',
    '..#....',
    '..#....',
    '..#....',
    '.......',
    '..#....',
    '..#....',
  ],
  '?': [
    '..###..',
    '.#...#.',
    '.....#.',
    '....#..',
    '...#...',
    '.......',
    '...#...',
    '...#...',
    '.......',
  ],
  "'": [
    '..#....',
    '..#....',
    '.#.....',
    '.......',
    '.......',
    '.......',
    '.......',
    '.......',
    '.......',
  ],
  '"': [
    '.#..#..',
    '.#..#..',
    '.#..#..',
    '.......',
    '.......',
    '.......',
    '.......',
    '.......',
    '.......',
  ],
  '-': [
    '.......',
    '.......',
    '.......',
    '.......',
    '.#####.',
    '.......',
    '.......',
    '.......',
    '.......',
  ],
  '(': [
    '....#..',
    '...#...',
    '..#....',
    '..#....',
    '..#....',
    '..#....',
    '..#....',
    '...#...',
    '....#..',
  ],
  ')': [
    '..#....',
    '...#...',
    '....#..',
    '....#..',
    '....#..',
    '....#..',
    '....#..',
    '...#...',
    '..#....',
  ],
  '%': [
    '##...#.',
    '##..#..',
    '....#..',
    '...#...',
    '..#....',
    '.#.....',
    '#...##.',
    '#...##.',
    '.......',
  ],
  '/': [
    '.....#.',
    '....#..',
    '....#..',
    '...#...',
    '...#...',
    '..#....',
    '..#....',
    '.#.....',
    '#......',
  ],
  '+': [
    '.......',
    '...#...',
    '...#...',
    '.#####.',
    '...#...',
    '...#...',
    '.......',
    '.......',
    '.......',
  ],
  '&': [
    '..###..',
    '.#...#.',
    '.#...#.',
    '..##...',
    '.#.#...',
    '#..#...',
    '#...#..',
    '.#...#.',
    '..###..',
  ],
  $: [
    '...#...',
    '.#####.',
    '#..#...',
    '#..#...',
    '.####..',
    '...#.#.',
    '...#.#.',
    '.#####.',
    '...#...',
  ],
  '•': [
    '.......',
    '.......',
    '.......',
    '.###...',
    '.###...',
    '.###...',
    '.......',
    '.......',
    '.......',
  ],
  '=': [
    '.......',
    '.......',
    '.#####.',
    '.......',
    '.#####.',
    '.......',
    '.......',
    '.......',
    '.......',
  ],
};

function textWidth(s: string, scale: number): number {
  if (s.length === 0) return 0;
  return s.length * 8 * scale - scale;
}

function drawChar(ch: string, x: number, y: number, scale: number, c: RGBA): void {
  const g = FONT[ch] ?? FONT[' '];
  for (let r = 0; r < 9; r++) {
    const row = g[r];
    for (let col = 0; col < 7; col++) {
      if (row[col] === '#') {
        rect(x + col * scale, y + r * scale, scale, scale, c);
      }
    }
  }
}

function drawText(s: string, x: number, y: number, scale: number, c: RGBA): void {
  let cx = x;
  for (const ch of s) {
    drawChar(ch, cx, y, scale, c);
    cx += 8 * scale;
  }
}

function drawTextCentered(s: string, cx: number, y: number, scale: number, c: RGBA): void {
  drawText(s, cx - Math.floor(textWidth(s, scale) / 2), y, scale, c);
}

function wrapText(s: string, scale: number, maxW: number): string[] {
  const words = s.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const test = cur === '' ? w : cur + ' ' + w;
    if (textWidth(test, scale) <= maxW || cur === '') {
      cur = test;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur !== '') lines.push(cur);
  return lines;
}

// ---------------------------------------------------------------------------
// Illustrations
// ---------------------------------------------------------------------------

// Lead art: dusk skyline, setting red sun, smoke plume, red blast burst.
function drawLeadArt(x0: number, y0: number, w: number, baseY: number): void {
  // setting sun, partly hidden behind the skyline
  circle(x0 + w - 79, baseY - 34, 24, RED);
  // skyline silhouette with paper windows
  const heights = [40, 58, 34, 66, 46, 54, 38, 62, 44, 60, 36, 52];
  for (let i = 0; i < 12; i++) {
    const bx = x0 + i * 78;
    const bw = 62;
    const bh = heights[i];
    rect(bx, baseY - bh, bw, bh, INK);
    for (let wy = baseY - bh + 8; wy < baseY - 8; wy += 14) {
      for (let wx = bx + 8; wx < bx + bw - 8; wx += 14) {
        rect(wx, wy, 5, 7, PAPER);
      }
    }
  }
  // ground line
  rect(x0, baseY, w, 3, INK);
  // smoke plume rising from the 8th building (top at baseY - 62).
  // Kept below y = baseY - 94 so it never touches the deck lines above.
  circle(x0 + 577, baseY - 66, 10, GRAY);
  circle(x0 + 587, baseY - 76, 13, LGRAY);
  circle(x0 + 599, baseY - 84, 14, GRAY);
  circle(x0 + 611, baseY - 92, 12, LGRAY);
  // red blast burst at the top of the plume
  fillPoly(starPoints(x0 + 619, baseY - 90, 14, 6, 8), RED);
  circle(x0 + 619, baseY - 90, 4, PAPER);
}

// Capitol dome, Washington.
function drawCapitol(px0: number, py0: number): void {
  rect(px0, py0, 96, 160, PANEL);
  outline(px0, py0, 96, 160, INK, 2);
  // dome: filled circle, lower half covered back to panel colour
  circle(px0 + 48, py0 + 66, 24, INK);
  rect(px0 + 24, py0 + 66, 48, 24, PANEL);
  // drum + entablature + columns + steps
  rect(px0 + 32, py0 + 66, 32, 24, INK);
  rect(px0 + 34, py0 + 74, 5, 8, PAPER);
  rect(px0 + 57, py0 + 74, 5, 8, PAPER);
  rect(px0 + 18, py0 + 90, 60, 6, INK);
  for (let i = 0; i < 5; i++) rect(px0 + 22 + i * 11, py0 + 96, 5, 28, INK);
  rect(px0 + 20, py0 + 124, 56, 8, INK);
  rect(px0 + 14, py0 + 132, 68, 6, INK);
  // flag on the dome
  rect(px0 + 47, py0 + 28, 2, 14, INK);
  rect(px0 + 49, py0 + 28, 16, 9, RED);
}

// Rising bar chart with a red arrow, Washington.
function drawBars(px0: number, py0: number): void {
  rect(px0, py0, 96, 160, PANEL);
  outline(px0, py0, 96, 160, INK, 2);
  const base = py0 + 140;
  rect(px0 + 10, base, 76, 3, INK);
  rect(px0 + 16, base - 36, 16, 36, INK);
  rect(px0 + 40, base - 58, 16, 58, INK);
  rect(px0 + 64, base - 82, 16, 82, RED);
  // rising arrow over the bars
  line(px0 + 14, base - 46, px0 + 44, base - 74, RED);
  line(px0 + 14, base - 45, px0 + 44, base - 73, RED);
  line(px0 + 44, base - 74, px0 + 76, base - 100, RED);
  line(px0 + 44, base - 73, px0 + 76, base - 99, RED);
  fillPoly(
    [
      [px0 + 80, base - 104],
      [px0 + 66, base - 102],
      [px0 + 76, base - 90],
    ],
    RED,
  );
}

// Two flags over a train, Beijing.
function drawFlagsTrain(px0: number, py0: number): void {
  rect(px0, py0, 96, 160, PANEL);
  outline(px0, py0, 96, 160, INK, 2);
  // flag one: red with gold dots
  rect(px0 + 18, py0 + 24, 3, 76, INK);
  rect(px0 + 21, py0 + 24, 26, 15, RED);
  rect(px0 + 25, py0 + 28, 3, 3, GOLD);
  rect(px0 + 31, py0 + 28, 3, 3, GOLD);
  rect(px0 + 25, py0 + 33, 3, 3, GOLD);
  // flag two: dark with a pale disc
  rect(px0 + 62, py0 + 24, 3, 76, INK);
  rect(px0 + 65, py0 + 24, 24, 15, INK);
  circle(px0 + 77, py0 + 31, 4, PAPER);
  // train
  rect(px0 + 14, py0 + 100, 68, 4, INK);
  rect(px0 + 10, py0 + 104, 76, 22, INK);
  rect(px0 + 18, py0 + 110, 12, 8, PAPER);
  rect(px0 + 38, py0 + 110, 12, 8, PAPER);
  rect(px0 + 58, py0 + 110, 12, 8, PAPER);
  circle(px0 + 24, py0 + 130, 6, INK);
  circle(px0 + 72, py0 + 130, 6, INK);
  rect(px0 + 8, py0 + 138, 80, 2, INK);
  rect(px0 + 8, py0 + 144, 80, 2, INK);
}

// Waves and a small boat, Atlantic.
function drawBoat(px0: number, py0: number): void {
  rect(px0, py0, 96, 160, PANEL);
  outline(px0, py0, 96, 160, INK, 2);
  // mast + sail + red pennant
  rect(px0 + 47, py0 + 34, 3, 52, INK);
  fillPoly(
    [
      [px0 + 50, py0 + 36],
      [px0 + 50, py0 + 82],
      [px0 + 76, py0 + 82],
    ],
    PAPER,
  );
  line(px0 + 50, py0 + 36, px0 + 50, py0 + 82, INK);
  line(px0 + 50, py0 + 36, px0 + 76, py0 + 82, INK);
  line(px0 + 50, py0 + 82, px0 + 76, py0 + 82, INK);
  fillPoly(
    [
      [px0 + 50, py0 + 34],
      [px0 + 64, py0 + 39],
      [px0 + 50, py0 + 44],
    ],
    RED,
  );
  // hull
  fillPoly(
    [
      [px0 + 22, py0 + 86],
      [px0 + 74, py0 + 86],
      [px0 + 66, py0 + 102],
      [px0 + 30, py0 + 102],
    ],
    INK,
  );
  // three wave rows, zig-zag
  for (const wy of [py0 + 116, py0 + 130, py0 + 144]) {
    for (let k = 0; k < 6; k++) {
      const xA = px0 + 8 + k * 14;
      const xB = xA + 7;
      const xC = xA + 14;
      line(xA, wy, xB, wy - 4, INK);
      line(xB, wy - 4, xC, wy, INK);
      line(xA, wy + 1, xB, wy - 3, INK);
      line(xB, wy - 3, xC, wy + 1, INK);
    }
  }
}

// Chessboard with a red king, world chess.
function drawChess(px0: number, py0: number): void {
  rect(px0, py0, 96, 160, PANEL);
  outline(px0, py0, 96, 160, INK, 2);
  // 4 x 4 board, 19 px squares
  outline(px0 + 10, py0 + 24, 76, 76, INK, 2);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if ((r + c) % 2 === 0) {
        rect(px0 + 11 + c * 19, py0 + 25 + r * 19, 19, 19, INK);
      }
    }
  }
  // two small pawns on light squares
  circle(px0 + 20, py0 + 91, 4, INK);
  circle(px0 + 77, py0 + 34, 4, INK);
  // red king in the middle of the board
  rect(px0 + 40, py0 + 82, 16, 6, RED);
  rect(px0 + 44, py0 + 62, 8, 20, RED);
  circle(px0 + 48, py0 + 56, 7, RED);
  rect(px0 + 46, py0 + 40, 4, 10, RED);
  rect(px0 + 42, py0 + 43, 12, 4, RED);
}

// Embassy with a flag and a cracked facade, Kyiv.
function drawEmbassy(px0: number, py0: number): void {
  rect(px0, py0, 96, 160, PANEL);
  outline(px0, py0, 96, 160, INK, 2);
  // flag pole + German flag (black, red, gold bars)
  rect(px0 + 47, py0 + 18, 2, 20, INK);
  rect(px0 + 49, py0 + 18, 18, 5, INK);
  rect(px0 + 49, py0 + 23, 18, 5, RED);
  rect(px0 + 49, py0 + 28, 18, 5, GOLD);
  // pediment + columns + steps
  fillPoly(
    [
      [px0 + 16, py0 + 52],
      [px0 + 80, py0 + 52],
      [px0 + 48, py0 + 38],
    ],
    INK,
  );
  rect(px0 + 16, py0 + 52, 64, 6, INK);
  for (let i = 0; i < 4; i++) rect(px0 + 20 + i * 15, py0 + 58, 6, 52, INK);
  rect(px0 + 14, py0 + 110, 68, 8, INK);
  rect(px0 + 10, py0 + 118, 76, 6, INK);
  // cracked facade: two jagged lines
  line(px0 + 30, py0 + 60, px0 + 36, py0 + 78, RED);
  line(px0 + 36, py0 + 78, px0 + 30, py0 + 96, RED);
  line(px0 + 62, py0 + 62, px0 + 58, py0 + 84, RED);
  line(px0 + 58, py0 + 84, px0 + 64, py0 + 100, RED);
  // broken window
  rect(px0 + 42, py0 + 66, 12, 10, RED);
}

// ---------------------------------------------------------------------------
// Page layout (1024 x 1024)
// ---------------------------------------------------------------------------

function drawMasthead(): void {
  rect(24, 12, 976, 4, INK);
  drawTextCentered('THE WORLD IN ONE DAY', 512, 22, 5, INK);
  drawTextCentered('THURSDAY 3 DECEMBER 2026', 512, 74, 3, RED);
  rect(24, 108, 976, 3, INK);
}

function drawLead(): void {
  outline(24, 116, 976, 216, INK, 3);
  drawText('RIYADH • SAUDI ARABIA', 40, 128, 2, RED);
  drawText('BLAST ROCKS RIYADH', 40, 150, 4, INK);
  const deck = wrapText(
    'LOUD BOOM HEARD IN THE CAPITAL AS SMOKE RISES OVER CENTRAL OLAYA',
    2,
    944,
  );
  deck.forEach((ln, i) => drawText(ln, 40, 194 + i * 18, 2, INK));
  drawLeadArt(40, 238, 944, 324);
}

type Story = {
  kicker: string;
  headline: string;
  deck: string;
  art: (x: number, y: number) => void;
};

const STORIES: Story[] = [
  {
    kicker: 'WASHINGTON',
    headline: 'RELEASE THE EPSTEIN FILES',
    deck: "UNANIMOUS VOTE SENDS BILL TO TRUMP",
    art: drawCapitol,
  },
  {
    kicker: 'WASHINGTON',
    headline: 'TRUMP WANTS $1.5 TRILLION FOR DEFENSE',
    deck: "PRESIDENT URGES CONGRESS TO MATCH CHINA",
    art: drawBars,
  },
  {
    kicker: 'BEIJING',
    headline: 'KIM ENDS CHINA VISIT',
    deck: 'XI WELCOMES KIM, PLEDGES CLOSER TIES',
    art: drawFlagsTrain,
  },
  {
    kicker: 'ATLANTIC • MAURITANIA',
    headline: '224 DEAD OFF MAURITANIA',
    deck: 'BOAT FROM SENEGAL CAPSIZES, 171 SURVIVE',
    art: drawBoat,
  },
  {
    kicker: 'KYIV • UKRAINE',
    headline: 'GERMAN EMBASSY HIT IN KYIV',
    deck: 'DRONES KILL AT LEAST 19 IN UKRAINE',
    art: drawEmbassy,
  },
  {
    kicker: 'WORLD CHESS',
    headline: 'GUKESH DRAWS GAME 7',
    deck: 'SINDAROV KEEPS TWO-POINT LEAD',
    art: drawChess,
  },
];

function drawGrid(): void {
  const colX = [24, 520];
  const rowY = [340, 522, 704];
  STORIES.forEach((s, i) => {
    const cx = colX[i % 2];
    const cy = rowY[Math.floor(i / 2)];
    outline(cx, cy, 480, 174, INK, 2);
    s.art(cx + 8, cy + 8);
    const tx = cx + 116;
    drawText(s.kicker, tx, cy + 10, 2, RED);
    const head = wrapText(s.headline, 3, 354);
    head.forEach((ln, j) => drawText(ln, tx, cy + 31 + j * 28, 3, INK));
    const dk = wrapText(s.deck, 2, 354);
    dk.forEach((ln, j) => drawText(ln, tx, cy + 117 + j * 18, 2, INK));
  });
}

function drawAlsoToday(): void {
  outline(24, 886, 976, 108, INK, 2);
  const text =
    'IN BRIEF: UN: ISRAEL MAY HAVE COMMITTED WAR CRIMES IN LEBANON • INDIA: LOK SABHA PASSES DELIMITATION BILLS 363-166 • GERMANY PLEDGES 33M MORE ARMS FOR UKRAINE • RUBIO: UKRAINE WAR COULD SPREAD TO OTHER STATES • SCHUMER KEPT AS SENATE DEMOCRAT LEADER, 38-12';
  const lines = wrapText(text, 2, 936);
  lines.forEach((ln, i) => {
    const y = 894 + i * 19;
    if (ln.startsWith('IN BRIEF:')) {
      const pre = 'IN BRIEF:';
      drawText(pre, 44, y, 2, RED);
      drawText(ln.slice(pre.length), 44 + textWidth(pre, 2) + 16, y, 2, INK);
    } else {
      drawText(ln, 44, y, 2, INK);
    }
  });
}

function drawFooter(): void {
  drawTextCentered('THURSDAY 3 DECEMBER 2026 • DRAWN ENTIRELY FROM CODE', 512, 1002, 2, INK);
}

// ---------------------------------------------------------------------------
// PNG encoder: my own CRC32 + node:zlib deflate + IHDR / IDAT / IEND chunks.
// ---------------------------------------------------------------------------

const CRC_TABLE: number[] = (() => {
  const table: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table.push(c >>> 0);
  }
  return table;
})();

function crc32(data: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  const crc = crc32(Buffer.concat([Buffer.from(type, 'ascii'), data]));
  out.writeUInt32BE(crc, 8 + data.length);
  return out;
}

function encodePNG(): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 4));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 4)] = 0; // filter: none
    buf.copy(raw, y * (1 + W * 4) + 1, y * W * 4, (y + 1) * W * 4);
  }
  const idat = deflateSync(raw, { level: 9 });
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // colour type: RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

drawMasthead();
drawLead();
drawGrid();
drawAlsoToday();
drawFooter();

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outDir, { recursive: true });
const outPath = join(outDir, 'entry.png');
writeFileSync(outPath, encodePNG());
