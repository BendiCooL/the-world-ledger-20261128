// The World Ledger — front page of Saturday 28 November 2026.
// make.fun news-image-20261128. Node 22, stdlib only, no network.
// Draws a 1024x1024 broadsheet front page programmatically and writes
// /output/entry.png. Fully deterministic: two runs write identical bytes.
import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";

const W = 1024;
const H = 1024;

// ---- colours ----
const PAPER: RGB = [246, 241, 230];
const INK: RGB = [25, 25, 25];
const RED: RGB = [163, 18, 18];
const NAVY: RGB = [31, 58, 95];
const GREY: RGB = [90, 90, 88];
const LIGHT: RGB = [232, 226, 212];
const SKY: RGB = [207, 224, 232];
const SKY2: RGB = [176, 198, 214];
const MOUNT: RGB = [107, 122, 140];
const MOUNT2: RGB = [74, 90, 110];
const GROUND: RGB = [138, 122, 95];
const ORANGE: RGB = [224, 110, 30];
const FIRE: RGB = [200, 40, 20];
const SMOKE: RGB = [150, 150, 148];
const SEA: RGB = [64, 110, 150];
const SEA2: RGB = [38, 78, 116];
const GREEN: RGB = [34, 120, 60];
const WHITE: RGB = [250, 250, 248];
const CREAM: RGB = [238, 230, 205];

type RGB = [number, number, number];

// ---- pixel buffer ----
const buf = Buffer.alloc(W * H * 3);
function px(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  buf[i] = c[0];
  buf[i + 1] = c[1];
  buf[i + 2] = c[2];
}
function fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) px(xx, yy, c);
  }
}
function hline(x: number, y: number, w: number, c: RGB, t = 1): void {
  fillRect(x, y, w, t, c);
}
function vline(x: number, y: number, h: number, c: RGB, t = 1): void {
  fillRect(x, y, t, h, c);
}
function strokeRect(x: number, y: number, w: number, h: number, c: RGB, t = 1): void {
  hline(x, y, w, c, t);
  hline(x, y + h - t, w, c, t);
  vline(x, y, h, c, t);
  vline(x + w - t, y, h, c, t);
}
function line(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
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
function fillCircle(cx: number, cy: number, r: number, c: RGB): void {
  for (let y = -r; y <= r; y++) {
    const w = Math.floor(Math.sqrt(r * r - y * y));
    for (let x = -w; x <= w; x++) px(cx + x, cy + y, c);
  }
}
function fillTriangle(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: RGB): void {
  const minY = Math.min(y0, y1, y2);
  const maxY = Math.max(y0, y1, y2);
  for (let y = minY; y <= maxY; y++) {
    const xs: number[] = [];
    const edges: Array<[number, number, number, number]> = [
      [x0, y0, x1, y1],
      [x1, y1, x2, y2],
      [x2, y2, x0, y0],
    ];
    for (const [ax, ay, bx, by] of edges) {
      if ((ay <= y && by > y) || (by <= y && ay > y)) {
        xs.push(ax + ((y - ay) * (bx - ax)) / (by - ay));
      }
    }
    if (xs.length >= 2) {
      const a = Math.ceil(Math.min(xs[0], xs[1]));
      const b = Math.floor(Math.max(xs[0], xs[1]));
      for (let x = a; x <= b; x++) px(x, y, c);
    }
  }
}

// ---- 5x7 bitmap font (my own rendering of the classic 5x7 face) ----
// Each glyph: 7 rows, each row a 5-bit mask (bit 4 = leftmost pixel).
const FONT: Record<string, number[]> = {
  A: [0x0e, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  B: [0x1e, 0x11, 0x11, 0x1e, 0x11, 0x11, 0x1e],
  C: [0x0e, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0e],
  D: [0x1e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x1e],
  E: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x1f],
  F: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x10],
  G: [0x0e, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0f],
  H: [0x11, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  I: [0x0e, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0e],
  J: [0x07, 0x02, 0x02, 0x02, 0x02, 0x12, 0x0c],
  K: [0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11],
  L: [0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1f],
  M: [0x11, 0x1b, 0x15, 0x15, 0x11, 0x11, 0x11],
  N: [0x11, 0x19, 0x15, 0x13, 0x11, 0x11, 0x11],
  O: [0x0e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  P: [0x1e, 0x11, 0x11, 0x1e, 0x10, 0x10, 0x10],
  Q: [0x0e, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0d],
  R: [0x1e, 0x11, 0x11, 0x1e, 0x14, 0x12, 0x11],
  S: [0x0f, 0x10, 0x10, 0x0e, 0x01, 0x01, 0x1e],
  T: [0x1f, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
  U: [0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  V: [0x11, 0x11, 0x11, 0x11, 0x11, 0x0a, 0x04],
  W: [0x11, 0x11, 0x11, 0x15, 0x15, 0x1b, 0x11],
  X: [0x11, 0x11, 0x0a, 0x04, 0x0a, 0x11, 0x11],
  Y: [0x11, 0x11, 0x0a, 0x04, 0x04, 0x04, 0x04],
  Z: [0x1f, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1f],
  "0": [0x0e, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0e],
  "1": [0x04, 0x0c, 0x04, 0x04, 0x04, 0x04, 0x0e],
  "2": [0x0e, 0x11, 0x01, 0x06, 0x08, 0x10, 0x1f],
  "3": [0x1f, 0x02, 0x04, 0x02, 0x01, 0x11, 0x0e],
  "4": [0x02, 0x06, 0x0a, 0x12, 0x1f, 0x02, 0x02],
  "5": [0x1f, 0x10, 0x1e, 0x01, 0x01, 0x11, 0x0e],
  "6": [0x0e, 0x10, 0x10, 0x1e, 0x11, 0x11, 0x0e],
  "7": [0x1f, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08],
  "8": [0x0e, 0x11, 0x11, 0x0e, 0x11, 0x11, 0x0e],
  "9": [0x0e, 0x11, 0x11, 0x0f, 0x01, 0x01, 0x0e],
  " ": [0, 0, 0, 0, 0, 0, 0],
  ".": [0, 0, 0, 0, 0, 0x0c, 0x0c],
  ",": [0, 0, 0, 0, 0x0c, 0x04, 0x08],
  ":": [0, 0x0c, 0x0c, 0, 0x0c, 0x0c, 0],
  ";": [0, 0x0c, 0x0c, 0, 0x0c, 0x04, 0x08],
  "'": [0x04, 0x04, 0x08, 0, 0, 0, 0],
  "-": [0, 0, 0, 0x0e, 0, 0, 0],
  "(": [0x02, 0x04, 0x08, 0x08, 0x08, 0x04, 0x02],
  ")": [0x08, 0x04, 0x02, 0x02, 0x02, 0x04, 0x08],
  "/": [0x01, 0x02, 0x02, 0x04, 0x08, 0x08, 0x10],
  "&": [0x0c, 0x12, 0x14, 0x08, 0x15, 0x12, 0x0d],
  "?": [0x0e, 0x11, 0x01, 0x06, 0x04, 0, 0x04],
  "!": [0x04, 0x04, 0x04, 0x04, 0x04, 0, 0x04],
  "$": [0x04, 0x0f, 0x14, 0x0e, 0x05, 0x1e, 0x04],
  "%": [0x19, 0x1a, 0x02, 0x04, 0x08, 0x0b, 0x13],
  "+": [0, 0x04, 0x04, 0x1f, 0x04, 0x04, 0],
  "=": [0, 0, 0x1f, 0, 0x1f, 0, 0],
  '"': [0x0a, 0x0a, 0, 0, 0, 0, 0],
  "•": [0, 0, 0x0c, 0x0c, 0x0c, 0, 0],
};
function charWidth(scale: number): number {
  return 6 * scale;
}
function textWidth(s: string, scale: number): number {
  if (s.length === 0) return 0;
  return s.length * charWidth(scale) - scale;
}
function drawChar(ch: string, x: number, y: number, scale: number, c: RGB): void {
  const g = FONT[ch] ?? FONT[" "];
  for (let r = 0; r < 7; r++) {
    const row = g[r];
    for (let col = 0; col < 5; col++) {
      if (row & (1 << (4 - col))) {
        fillRect(x + col * scale, y + r * scale, scale, scale, c);
      }
    }
  }
}
function drawText(s: string, x: number, y: number, scale: number, c: RGB): number {
  let cx = x;
  for (const ch of s) {
    drawChar(ch, cx, y, scale, c);
    cx += charWidth(scale);
  }
  return cx;
}
function drawTextCentered(s: string, cx: number, y: number, scale: number, c: RGB): void {
  drawText(s, cx - Math.floor(textWidth(s, scale) / 2), y, scale, c);
}
function wrapText(s: string, maxW: number, scale: number): string[] {
  const words = s.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const test = cur === "" ? w : cur + " " + w;
    if (textWidth(test, scale) <= maxW) {
      cur = test;
    } else {
      if (cur !== "") lines.push(cur);
      cur = w;
    }
  }
  if (cur !== "") lines.push(cur);
  return lines;
}
function drawBlock(s: string, x: number, y: number, maxW: number, scale: number, c: RGB, leading: number): number {
  const lines = wrapText(s, maxW, scale);
  let yy = y;
  for (const ln of lines) {
    drawText(ln, x, yy, scale, c);
    yy += leading;
  }
  return yy;
}

// ---- illustrations (flat vector-style scenes, drawn from shapes) ----
function drawBlastScene(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, SKY);
  fillRect(x, y + Math.floor(h * 0.55), w, h - Math.floor(h * 0.55), SKY2);
  // mountains
  fillTriangle(x, y + h, x + Math.floor(w * 0.28), y + Math.floor(h * 0.18), x + Math.floor(w * 0.55), y + h, MOUNT);
  fillTriangle(x + Math.floor(w * 0.45), y + h, x + Math.floor(w * 0.72), y + Math.floor(h * 0.08), x + w, y + h, MOUNT2);
  // snow caps
  fillTriangle(x + Math.floor(w * 0.66), y + Math.floor(h * 0.24), x + Math.floor(w * 0.72), y + Math.floor(h * 0.08), x + Math.floor(w * 0.78), y + Math.floor(h * 0.24), WHITE);
  // ground
  fillRect(x, y + Math.floor(h * 0.82), w, h - Math.floor(h * 0.82), GROUND);
  // school building
  const sx = x + Math.floor(w * 0.10);
  const sy = y + Math.floor(h * 0.58);
  const sw = Math.floor(w * 0.34);
  const sh = Math.floor(h * 0.24);
  fillRect(sx, sy, sw, sh, WHITE);
  strokeRect(sx, sy, sw, sh, INK, 2);
  fillTriangle(sx - 6, sy, sx + Math.floor(sw / 2), sy - Math.floor(h * 0.09), sx + sw + 6, sy, FIRE);
  fillRect(sx + 8, sy + Math.floor(sh * 0.45), Math.floor(sw * 0.22), Math.floor(sh * 0.55), INK);
  for (let i = 0; i < 3; i++) {
    fillRect(sx + Math.floor(sw * 0.36) + i * Math.floor(sw * 0.2), sy + 8, Math.floor(sw * 0.12), Math.floor(sh * 0.3), NAVY);
  }
  // flag pole + flag
  vline(sx + Math.floor(sw / 2), sy - Math.floor(h * 0.2), Math.floor(h * 0.2), INK, 2);
  fillTriangle(sx + Math.floor(sw / 2), sy - Math.floor(h * 0.2), sx + Math.floor(sw / 2) + 26, sy - Math.floor(h * 0.17), sx + Math.floor(sw / 2), sy - Math.floor(h * 0.14), RED);
  // blast burst on the right
  const bx = x + Math.floor(w * 0.74);
  const by = y + Math.floor(h * 0.52);
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5;
    const r1 = Math.floor(h * 0.30);
    const r2 = Math.floor(h * 0.10);
    const x1 = bx + Math.round(Math.cos(a) * r1);
    const y1 = by + Math.round(Math.sin(a) * r1);
    const x2 = bx + Math.round(Math.cos(a + 0.31) * r2);
    const y2 = by + Math.round(Math.sin(a + 0.31) * r2);
    fillTriangle(bx, by, x1, y1, x2, y2, i % 2 === 0 ? ORANGE : FIRE);
  }
  fillCircle(bx, by, Math.floor(h * 0.13), FIRE);
  fillCircle(bx, by, Math.floor(h * 0.07), ORANGE);
  // smoke
  fillCircle(bx - 34, by - 34, 12, SMOKE);
  fillCircle(bx - 14, by - 46, 16, SMOKE);
  fillCircle(bx + 12, by - 44, 13, SMOKE);
  fillCircle(bx + 34, by - 30, 10, SMOKE);
  // caption bar
  fillRect(x, y + h - 22, w, 22, INK);
  drawText("ASADABAD, KUNAR PROVINCE, AFGHANISTAN", x + 10, y + h - 17, 1, WHITE);
}
function drawBallotScene(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, CREAM);
  // ballot box, centred and narrower so the paper reads
  const bw = Math.floor(w * 0.42);
  const bx = x + Math.floor((w - bw) / 2);
  const by = y + Math.floor(h * 0.5);
  const bh = Math.floor(h * 0.38);
  fillRect(bx, by, bw, bh, NAVY);
  strokeRect(bx, by, bw, bh, INK, 2);
  // slot on the lid
  fillRect(bx + Math.floor(bw * 0.22), by - 6, Math.floor(bw * 0.56), 6, INK);
  // paper slip sliding into the slot, tilted
  const px0 = bx + Math.floor(bw * 0.3);
  const py0 = by - Math.floor(h * 0.42);
  fillRect(px0, py0, 30, Math.floor(h * 0.42), WHITE);
  strokeRect(px0, py0, 30, Math.floor(h * 0.42), INK, 1);
  line(px0 + 6, py0 + 12, px0 + 12, py0 + 20, GREEN);
  line(px0 + 12, py0 + 20, px0 + 24, py0 + 6, GREEN);
  // big green check on the box front
  line(bx + 14, by + Math.floor(bh * 0.55), bx + 28, by + Math.floor(bh * 0.8), GREEN);
  line(bx + 28, by + Math.floor(bh * 0.8), bx + 52, by + Math.floor(bh * 0.28), GREEN);
  // small sun dots for balance
  fillCircle(x + 16, y + 16, 5, ORANGE);
  fillCircle(x + w - 16, y + 20, 5, ORANGE);
}
function drawDroneScene(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, NAVY);
  // stars
  const stars: Array<[number, number]> = [
    [0.08, 0.15], [0.2, 0.3], [0.35, 0.12], [0.5, 0.25], [0.66, 0.1], [0.8, 0.3], [0.92, 0.15], [0.45, 0.4], [0.12, 0.45],
  ];
  for (const [fx, fy] of stars) fillRect(x + Math.floor(w * fx), y + Math.floor(h * fy), 3, 3, WHITE);
  // city skyline
  fillRect(x, y + Math.floor(h * 0.78), w, h - Math.floor(h * 0.78), INK);
  const bld: Array<[number, number, number]> = [
    [0.02, 0.2, 0.5], [0.16, 0.32, 0.42], [0.34, 0.24, 0.55], [0.5, 0.4, 0.35], [0.68, 0.26, 0.5], [0.84, 0.3, 0.42],
  ];
  for (const [fx, fw, fh] of bld) {
    fillRect(x + Math.floor(w * fx), y + Math.floor(h * (0.78 - fh * 0.5)), Math.floor(w * fw * 0.5), Math.floor(h * fh * 0.5) + Math.floor(h * 0.22), [40, 40, 44]);
  }
  // drones
  const drones: Array<[number, number, number]> = [
    [0.22, 0.3, 1], [0.55, 0.2, 1], [0.8, 0.42, 1],
  ];
  for (const [fx, fy] of drones) {
    const dx = x + Math.floor(w * fx);
    const dy = y + Math.floor(h * fy);
    fillRect(dx - 10, dy - 4, 20, 8, WHITE);
    fillRect(dx - 14, dy - 8, 28, 2, WHITE);
    fillRect(dx - 14, dy + 6, 28, 2, WHITE);
    fillCircle(dx - 14, dy - 8, 3, ORANGE);
    fillCircle(dx + 14, dy - 8, 3, ORANGE);
    fillCircle(dx - 14, dy + 8, 3, ORANGE);
    fillCircle(dx + 14, dy + 8, 3, ORANGE);
  }
  // red trail
  line(x + Math.floor(w * 0.1), y + Math.floor(h * 0.62), x + Math.floor(w * 0.9), y + Math.floor(h * 0.5), FIRE);
}
function drawParliamentScene(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, CREAM);
  // building
  const bx = x + Math.floor(w * 0.16);
  const by = y + Math.floor(h * 0.34);
  const bw = Math.floor(w * 0.68);
  const bh = Math.floor(h * 0.5);
  fillTriangle(bx, by, bx + Math.floor(bw / 2), by - Math.floor(h * 0.2), bx + bw, by, WHITE);
  strokeRect(bx, by, bw, bh, INK, 2);
  for (let i = 0; i < 5; i++) {
    fillRect(bx + 10 + i * Math.floor((bw - 20) / 5), by + 6, 8, bh - 12, NAVY);
  }
  fillRect(bx, by + bh, bw, 6, INK);
  // green check badge
  fillCircle(x + Math.floor(w * 0.78), y + Math.floor(h * 0.22), 16, GREEN);
  line(x + Math.floor(w * 0.78) - 8, y + Math.floor(h * 0.22), x + Math.floor(w * 0.78) - 2, y + Math.floor(h * 0.22) + 7, WHITE);
  line(x + Math.floor(w * 0.78) - 2, y + Math.floor(h * 0.22) + 7, x + Math.floor(w * 0.78) + 9, y + Math.floor(h * 0.22) - 7, WHITE);
}
function drawWeddingScene(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, [226, 214, 196]);
  // venue with dome
  const bx = x + Math.floor(w * 0.2);
  const by = y + Math.floor(h * 0.4);
  const bw = Math.floor(w * 0.6);
  const bh = Math.floor(h * 0.44);
  fillRect(bx, by, bw, bh, WHITE);
  strokeRect(bx, by, bw, bh, INK, 2);
  fillCircle(bx + Math.floor(bw / 2), by, Math.floor(bw * 0.22), WHITE);
  // broken roof line
  line(bx, by, bx + Math.floor(bw * 0.3), by - 12, INK);
  line(bx + Math.floor(bw * 0.3), by - 12, bx + Math.floor(bw * 0.55), by + 4, INK);
  line(bx + Math.floor(bw * 0.55), by + 4, bx + bw, by - 6, INK);
  // arched door
  fillRect(bx + Math.floor(bw * 0.4), by + Math.floor(bh * 0.45), Math.floor(bw * 0.2), Math.floor(bh * 0.55), NAVY);
  // smoke
  fillCircle(bx + Math.floor(bw * 0.7), by - 26, 10, SMOKE);
  fillCircle(bx + Math.floor(bw * 0.85), by - 40, 13, SMOKE);
  fillCircle(bx + Math.floor(bw * 0.55), by - 44, 9, SMOKE);
}
function drawRigScene(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, SKY);
  fillCircle(x + Math.floor(w * 0.82), y + Math.floor(h * 0.18), 14, ORANGE);
  // sea
  fillRect(x, y + Math.floor(h * 0.62), w, h - Math.floor(h * 0.62), SEA);
  for (let i = 0; i < 4; i++) {
    const wy = y + Math.floor(h * 0.68) + i * 12;
    for (let wx = x + 6; wx < x + w - 20; wx += 34) {
      line(wx, wy, wx + 12, wy - 4, SEA2);
      line(wx + 12, wy - 4, wx + 24, wy, SEA2);
    }
  }
  // platform
  const px0 = x + Math.floor(w * 0.3);
  const py0 = y + Math.floor(h * 0.42);
  const pw = Math.floor(w * 0.4);
  fillRect(px0, py0, pw, 12, INK);
  vline(px0 + 8, py0 + 12, Math.floor(h * 0.22), INK, 4);
  vline(px0 + pw - 12, py0 + 12, Math.floor(h * 0.22), INK, 4);
  // derrick
  line(px0 + Math.floor(pw * 0.6), py0, px0 + Math.floor(pw * 0.6) + 26, py0 - Math.floor(h * 0.3), INK);
  line(px0 + Math.floor(pw * 0.6) + 26, py0 - Math.floor(h * 0.3), px0 + Math.floor(pw * 0.6) + 52, py0, INK);
  line(px0 + Math.floor(pw * 0.6), py0, px0 + Math.floor(pw * 0.6) + 52, py0, INK);
  fillRect(px0 + Math.floor(pw * 0.6) + 20, py0 - Math.floor(h * 0.3) - 6, 12, 6, FIRE);
}

// ---- PNG encoder (CRC32 table built at runtime, zlib deflate) ----
const CRC_TABLE: number[] = (() => {
  const t: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t.push(c >>> 0);
  }
  return t;
})();
function crc32(b: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
  return out;
}
function encodePNG(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    buf.copy(raw, y * (1 + W * 3) + 1, y * W * 3, (y + 1) * W * 3);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---- page layout (flow: each section returns the next y) ----
const M = 32; // margin
const RX = W - M; // right edge
const CW = RX - M; // content width

function drawMasthead(): number {
  // top border
  strokeRect(22, 22, W - 44, H - 44, INK, 3);
  strokeRect(28, 28, W - 56, H - 56, INK, 1);
  const title = "THE WORLD LEDGER";
  drawTextCentered(title, Math.floor(W / 2), 46, 7, INK);
  hline(M, 116, CW, INK, 2);
  hline(M, 120, CW, INK, 1);
  drawText("SATURDAY", M, 132, 3, INK);
  drawTextCentered("28 NOVEMBER 2026", Math.floor(W / 2), 132, 3, RED);
  const right = "ONE PAGE • ONE DAY";
  drawText(right, RX - textWidth(right, 3), 132, 3, INK);
  hline(M, 160, CW, INK, 3);
  return 176;
}

function drawLead(y: number): number {
  const lw = 600;
  drawBlastScene(M, y, lw, 140);
  let yy = y + 150;
  drawText("AFGHANISTAN", M, yy, 2, RED);
  yy += 18;
  const head = ["BLAST BESIDE AFGHAN", "SCHOOL KILLS 10"];
  for (const ln of head) {
    drawText(ln, M, yy, 4, INK);
    yy += 32;
  }
  yy += 4;
  yy = drawBlock(
    "AN EXPLOSION AT A DEPOT STORING MINING EXPLOSIVES BESIDE A MIDDLE SCHOOL IN ASADABAD, KUNAR PROVINCE, KILLED TEN PEOPLE - MOST OF THEM STUDENTS - AND WOUNDED ABOUT 110 ON SATURDAY MORNING. OFFICIALS BLAMED NEGLIGENCE AT THE DEPOT; THE TOLL MAY RISE.",
    M,
    yy,
    lw,
    2,
    INK,
    16,
  );
  return yy;
}

function drawSide(y: number): number {
  const x = M + 600 + 24;
  const w = RX - x;
  drawBallotScene(x, y, w, 110);
  let yy = y + 120;
  drawText("TAIWAN", x, yy, 2, RED);
  yy += 18;
  const head = ["TAIWAN VOTES AS", "CHINA WATCHES"];
  for (const ln of head) {
    drawText(ln, x, yy, 3, INK);
    yy += 24;
  }
  yy += 2;
  yy = drawBlock(
    "TAIWAN'S OPPOSITION KUOMINTANG HELD TAIPEI AND NEW TAIPEI IN LOCAL ELECTIONS ON SATURDAY, WHILE VOTERS BACKED SCRAPPING THE NUCLEAR-FREE ENERGY POLICY. CHINA SENT 33 WARPLANES AND EIGHT WARSHIPS AROUND THE ISLAND.",
    x,
    yy,
    w,
    2,
    INK,
    16,
  );
  return yy;
}

function drawSecond(y: number): number {
  hline(M, y, CW, INK, 2);
  const yy0 = y + 12;
  const lw = 600;
  drawDroneScene(M, yy0, lw, 80);
  let yy = yy0 + 88;
  drawText("UKRAINE", M, yy, 2, RED);
  yy += 18;
  const head = ["RECORD DRONE NIGHT", "OVER UKRAINE, RUSSIA"];
  for (const ln of head) {
    drawText(ln, M, yy, 3, INK);
    yy += 24;
  }
  yy += 2;
  const leftEnd = drawBlock(
    "RUSSIA SAID ITS AIR DEFENCES SHOT DOWN 1,246 UKRAINIAN DRONES OVERNIGHT, A RECORD CLAIM THAT COULD NOT BE VERIFIED. KYIV PROPOSED A BLACK SEA CEASEFIRE TO LET FOOD EXPORTS FLOW; MOSCOW HAS NOT REPLIED.",
    M,
    yy,
    lw,
    2,
    INK,
    16,
  );
  // right column: Victoria
  const x = M + 600 + 24;
  const w = RX - x;
  drawParliamentScene(x, yy0, w, 80);
  let ry = yy0 + 88;
  drawText("AUSTRALIA", x, ry, 2, RED);
  ry += 18;
  const rhead = ["LABOR LOSES", "VICTORIA"];
  for (const ln of rhead) {
    drawText(ln, x, ry, 3, INK);
    ry += 24;
  }
  ry += 2;
  const rightEnd = drawBlock(
    "CONSERVATIVES WON A LANDSLIDE IN VICTORIA, ENDING 12 YEARS OF LABOR RULE. JESS WILSON IS SET TO BECOME PREMIER.",
    x,
    ry,
    w,
    2,
    INK,
    16,
  );
  return Math.max(leftEnd, rightEnd);
}

function drawBottom(y: number): number {
  hline(M, y, CW, INK, 2);
  const yy0 = y + 12;
  const colW = Math.floor((CW - 48) / 3);
  const cols: Array<{ x: number; kicker: string; head: string[]; body: string }> = [
    {
      x: M,
      kicker: "MYANMAR",
      head: ["STRIKE ON MYANMAR", "WEDDING KILLS 20"],
      body: "AN AIRSTRIKE HIT A WEDDING VENUE IN A CONFLICT AREA. WITNESSES SAID ABOUT 20 DIED, INCLUDING CHILDREN.",
    },
    {
      x: M + colW + 24,
      kicker: "FALKLAND ISLANDS",
      head: ["TRIBUNAL REJECTS", "FALKLANDS OIL BID"],
      body: "THE SEA TRIBUNAL REJECTED ARGENTINA'S REQUEST TO HALT OIL DRILLING, VOTING 18 TO 3 THAT IT LACKED JURISDICTION.",
    },
    {
      x: M + 2 * (colW + 24),
      kicker: "ALSO TODAY",
      head: ["IN BRIEF"],
      body: "",
    },
  ];
  let end = yy0;
  for (const c of cols) {
    let yy = yy0;
    drawText(c.kicker, c.x, yy, 2, RED);
    yy += 18;
    for (const ln of c.head) {
      drawText(ln, c.x, yy, 2, INK);
      yy += 16;
    }
    yy += 2;
    if (c.body !== "") {
      yy = drawBlock(c.body, c.x, yy, colW, 2, INK, 15);
    } else {
      const items = [
        "KENYA: CULT LEADER GUILTY OF 123 DEATHS.",
        "PERU: HELICOPTER CRASH KILLS EIGHT.",
        "GERMANY: RECORD 556BN-EURO BUDGET.",
        "NETANYAHU OFFERS ROTATION TO EISENKOT.",
        "MARKETS: S AND P 500 +1.6%, GOLD $3,668.",
      ];
      for (const it of items) {
        yy = drawBlock("• " + it, c.x, yy, colW, 2, INK, 14);
        yy += 4;
      }
    }
    end = Math.max(end, yy);
  }
  return end;
}

function drawFooter(y: number): void {
  hline(M, y, CW, INK, 2);
  drawTextCentered("THE WORLD LEDGER  •  SATURDAY 28 NOVEMBER 2026  •  THE DAY IN ONE PAGE", Math.floor(W / 2), y + 12, 2, INK);
}

function main(): void {
  fillRect(0, 0, W, H, PAPER);
  let y = drawMasthead();
  const leadEnd = drawLead(y);
  const sideEnd = drawSide(y);
  y = Math.max(leadEnd, sideEnd) + 10;
  y = drawSecond(y);
  y = drawBottom(y + 10);
  drawFooter(y + 8);
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  fs.mkdirSync(outDir, { recursive: true });
  const png = encodePNG();
  fs.writeFileSync(path.join(outDir, "entry.png"), png);
}

main();
