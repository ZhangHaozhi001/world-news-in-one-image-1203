// The World in One Picture — Thursday 3 December 2026
//
// A small program that draws a one-page news poster for a single day:
// Thursday, 3 December 2026. The day's stories are written into the code
// as data (the program runs offline), and the poster is rendered with a
// hand-rolled 5x7 bitmap font and a hand-rolled PNG encoder, using only
// the Node standard library. No clock, no randomness: every run writes
// exactly the same bytes to entry.png.

import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// ---------------------------------------------------------------- font
// A plain 5x7 bitmap font. Each glyph is seven rows of five pixels,
// "#" for ink and "." for blank. Only the characters the poster needs.

const GLYPHS: Record<string, string[]> = {
  A: [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  B: ["####.", "#...#", "#...#", "####.", "#...#", "#...#", "####."],
  C: [".####", "#....", "#....", "#....", "#....", "#....", ".####"],
  D: ["####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."],
  E: ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
  F: ["#####", "#....", "#....", "####.", "#....", "#....", "#...."],
  G: [".####", "#....", "#....", "#.###", "#...#", "#...#", ".###."],
  H: ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  I: [".###.", "..#..", "..#..", "..#..", "..#..", "..#..", ".###."],
  J: ["..###", "...#.", "...#.", "...#.", "...#.", "#..#.", ".##.."],
  K: ["#...#", "#..#.", "#.#..", "##...", "#.#..", "#..#.", "#...#"],
  L: ["#....", "#....", "#....", "#....", "#....", "#....", "#####"],
  M: ["#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"],
  N: ["#...#", "##..#", "#.#.#", "#..##", "#...#", "#...#", "#...#"],
  O: [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  P: ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
  Q: [".###.", "#...#", "#...#", "#...#", "#.#.#", "#..#.", ".##.#"],
  R: ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
  S: [".####", "#....", "#....", ".###.", "....#", "....#", "####."],
  T: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
  U: ["#...#", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  V: ["#...#", "#...#", "#...#", "#...#", "#...#", ".#.#.", "..#.."],
  W: ["#...#", "#...#", "#...#", "#.#.#", "#.#.#", "#.#.#", ".#.#."],
  X: ["#...#", ".#.#.", "..#..", "..#..", "..#..", ".#.#.", "#...#"],
  Y: ["#...#", "#...#", ".#.#.", "..#..", "..#..", "..#..", "..#.."],
  Z: ["#####", "....#", "...#.", "..#..", ".#...", "#....", "#####"],
  "0": [".###.", "#...#", "#..##", "#.#.#", "##..#", "#...#", ".###."],
  "1": ["..#..", ".##..", "..#..", "..#..", "..#..", "..#..", ".###."],
  "2": [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
  "3": [".###.", "#...#", "....#", "..##.", "....#", "#...#", ".###."],
  "4": ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
  "5": ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
  "6": [".###.", "#....", "#....", "####.", "#...#", "#...#", ".###."],
  "7": ["#####", "....#", "...#.", "..#..", "..#..", "..#..", "..#.."],
  "8": [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
  "9": [".###.", "#...#", "#...#", ".####", "....#", "....#", ".###."],
  ".": [".....", ".....", ".....", ".....", ".....", ".....", ".#..."],
  ",": [".....", ".....", ".....", ".....", ".....", ".#...", ".#..."],
  "'": ["..#..", "..#..", "..#..", ".....", ".....", ".....", "....."],
  ":": [".....", "..#..", "..#..", ".....", "..#..", "..#..", "....."],
  ";": [".....", "..#..", "..#..", ".....", "..#..", "..#..", ".#..."],
  "!": ["..#..", "..#..", "..#..", "..#..", "..#..", ".....", "..#.."],
  "?": [".###.", "#...#", "....#", "..##.", "..#..", ".....", "..#.."],
  "-": [".....", ".....", ".....", "#####", ".....", ".....", "....."],
  "/": ["....#", "....#", "...#.", "..#..", ".#...", "#....", "#...."],
  "(": ["...##", "..#..", ".#...", ".#...", ".#...", "..#..", "...##"],
  ")": [".##..", "..#..", "...#.", "...#.", "...#.", "..#..", ".##.."],
  "&": [".##..", "#..#.", "#.#..", ".#...", "#.#.#", "#..#.", ".##.#"],
  "%": ["##..#", "##.#.", "....#", "...#.", "..#..", ".#...", "#..##"],
  "$": ["..#..", ".####", "#.#..", ".###.", "..#.#", "####.", "..#.."],
  "+": [".....", "..#..", "..#..", ".###.", "..#..", "..#..", "....."],
  '"': [".#.#.", ".#.#.", ".....", ".....", ".....", ".....", "....."],
  " ": [".....", ".....", ".....", ".....", ".....", ".....", "....."],
};

// ------------------------------------------------------------- canvas

type RGB = [number, number, number];

const W = 1024;
const H = 1024;
const px = new Uint8Array(W * H * 3);

function setPx(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0];
  px[i + 1] = c[1];
  px[i + 2] = c[2];
}

function fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
  for (let yy = y; yy < y + h; yy++)
    for (let xx = x; xx < x + w; xx++) setPx(xx, yy, c);
}

function fillCircle(cx: number, cy: number, r: number, c: RGB): void {
  for (let yy = cy - r; yy <= cy + r; yy++)
    for (let xx = cx - r; xx <= cx + r; xx++) {
      const dx = xx - cx;
      const dy = yy - cy;
      if (dx * dx + dy * dy <= r * r) setPx(xx, yy, c);
    }
}

function ringCircle(cx: number, cy: number, r: number, t: number, c: RGB): void {
  for (let yy = cy - r - t; yy <= cy + r + t; yy++)
    for (let xx = cx - r - t; xx <= cx + r + t; xx++) {
      const d = Math.sqrt((xx - cx) ** 2 + (yy - cy) ** 2);
      if (Math.abs(d - r) <= t / 2) setPx(xx, yy, c);
    }
}

// A thick straight line: stamp small filled circles along the way.
function thickLine(x0: number, y0: number, x1: number, y1: number, t: number, c: RGB): void {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  const r = Math.max(1, Math.floor(t / 2));
  for (let s = 0; s <= steps; s++) {
    const x = Math.round(x0 + ((x1 - x0) * s) / steps);
    const y = Math.round(y0 + ((y1 - y0) * s) / steps);
    fillCircle(x, y, r, c);
  }
}

function fillTriangle(
  x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: RGB,
): void {
  const minX = Math.min(x0, x1, x2);
  const maxX = Math.max(x0, x1, x2);
  const minY = Math.min(y0, y1, y2);
  const maxY = Math.max(y0, y1, y2);
  const edge = (ax: number, ay: number, bx: number, by: number, x: number, y: number) =>
    (x - ax) * (by - ay) - (y - ay) * (bx - ax);
  for (let y = minY; y <= maxY; y++)
    for (let x = minX; x <= maxX; x++) {
      const d0 = edge(x0, y0, x1, y1, x, y);
      const d1 = edge(x1, y1, x2, y2, x, y);
      const d2 = edge(x2, y2, x0, y0, x, y);
      if ((d0 >= 0 && d1 >= 0 && d2 >= 0) || (d0 <= 0 && d1 <= 0 && d2 <= 0))
        setPx(x, y, c);
    }
}

// --------------------------------------------------------------- text

function glyphOf(ch: string): string[] {
  return GLYPHS[ch.toUpperCase()] ?? GLYPHS[" "];
}

// Width of one character cell (5 px glyph + 1 px gap) at a given scale.
function cellW(scale: number): number {
  return 6 * scale;
}

function textWidth(text: string, scale: number): number {
  return text.length === 0 ? 0 : text.length * cellW(scale) - scale;
}

function drawText(x: number, y: number, text: string, scale: number, c: RGB, bold = false): void {
  let cx = x;
  for (const ch of text) {
    const g = glyphOf(ch);
    for (let row = 0; row < 7; row++)
      for (let col = 0; col < 5; col++)
        if (g[row][col] === "#") {
          fillRect(cx + col * scale, y + row * scale, scale, scale, c);
          if (bold) fillRect(cx + col * scale + 1, y + row * scale, scale, scale, c);
        }
    cx += cellW(scale);
  }
}

function drawCentered(y: number, text: string, scale: number, c: RGB, bold = false): void {
  drawText(Math.round((W - textWidth(text, scale)) / 2), y, text, scale, c, bold);
}

// Greedy word wrap for the fixed-width font: at most maxChars per line.
function wrap(text: string, maxChars: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line === "" ? word : line + " " + word;
    if (next.length <= maxChars) {
      line = next;
    } else {
      if (line !== "") lines.push(line);
      line = word;
    }
  }
  if (line !== "") lines.push(line);
  return lines;
}

// --------------------------------------------------------- PNG output

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

function encodePng(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type: truecolour RGB
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    Buffer.from(px.buffer, y * W * 3, W * 3).copy(raw, y * (1 + W * 3) + 1);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ------------------------------------------------------------ content
// The day's stories, as reported on Thursday 3 December 2026. Written
// here as plain data because the program runs with no network.

const PAPER: RGB = [246, 241, 231];
const INK: RGB = [26, 25, 22];
const RED: RGB = [178, 34, 28];
const PANEL: RGB = [255, 253, 247];
const BORDER: RGB = [214, 205, 184];
const MUTED: RGB = [112, 103, 88];

interface Story {
  tag: string;
  color: RGB;
  headline: string;
  summary: string;
  icon: string;
}

const LEAD = {
  tag: "TOP STORY - POLITICS - EAST ASIA",
  headline: "KIM JONG UN IN BEIJING: XI PLEDGES STEADFAST SUPPORT",
  summary:
    "North Korea's leader pays his first state visit to China in fifteen years. " +
    "In Beijing the two leaders agree to tighten ties, and Xi promises Pyongyang " +
    "China's steadfast support.",
};

const STORIES: Story[] = [
  {
    tag: "POLITICS - INDIA",
    color: [198, 110, 20],
    headline: "INDIA EXPANDS ITS PARLIAMENT",
    summary:
      "MPs vote to expand parliament from 790 to 850 seats and reserve a third of them for women.",
    icon: "columns",
  },
  {
    tag: "UNITED STATES",
    color: [30, 70, 140],
    headline: "SENATE PASSES EPSTEIN FILES BILL",
    summary:
      "Senators vote to let states and victims sue over the Epstein files; the bill heads to Trump's desk.",
    icon: "document",
  },
  {
    tag: "MIDDLE EAST - ISRAEL",
    color: [0, 110, 110],
    headline: "EISENKOT NEARS DEAL TO FORM A GOVERNMENT",
    summary:
      "Former army chief Gadi Eisenkot says coalition deals put him close to forming a new government.",
    icon: "star",
  },
  {
    tag: "WEATHER - AMERICAS",
    color: [70, 90, 130],
    headline: "FLASH FLOODS SLAM SOUTHERN CALIFORNIA",
    summary:
      "Extreme rain brings floods and mudslides; Los Angeles warns of life-threatening flash floods.",
    icon: "storm",
  },
  {
    tag: "CULTURE - WORD OF THE YEAR",
    color: [120, 50, 140],
    headline: "'SLOPAGANDA' IS WORD OF THE YEAR",
    summary:
      "Oxford names 'slopaganda' its word of the year as AI-made propaganda floods the internet.",
    icon: "bubble",
  },
  {
    tag: "SPORT - CRICKET",
    color: [30, 120, 60],
    headline: "INDIA-NEW ZEALAND TEST ENDS IN DRAW",
    summary:
      "Rain forces a draw in the second Test; the series ends 0-0 and KL Rahul is player of the series.",
    icon: "cricket",
  },
];

// -------------------------------------------------------------- icons
// Small pictograms, one per story, drawn in a 48x48 box at (x, y).

function drawIcon(kind: string, x: number, y: number, c: RGB): void {
  if (kind === "columns") {
    // A parliament building: roof, three columns, steps.
    fillTriangle(x + 24, y + 2, x + 4, y + 14, x + 44, y + 14, c);
    for (const cx of [10, 21, 32]) fillRect(x + cx, y + 18, 5, 18, c);
    fillRect(x + 4, y + 38, 40, 4, c);
    fillRect(x + 2, y + 44, 44, 3, c);
  } else if (kind === "document") {
    // A bill on paper: sheet, folded corner, ruled lines.
    fillRect(x + 10, y + 3, 28, 42, c);
    fillRect(x + 13, y + 6, 22, 36, PANEL);
    for (const ly of [13, 20, 27]) fillRect(x + 17, y + ly, 14, 3, c);
    fillCircle(x + 24, y + 38, 3, c);
  } else if (kind === "star") {
    // Two overlapping triangles.
    thickLine(x + 24, y + 6, x + 8, y + 34, 3, c);
    thickLine(x + 8, y + 34, x + 40, y + 34, 3, c);
    thickLine(x + 40, y + 34, x + 24, y + 6, 3, c);
    thickLine(x + 24, y + 42, x + 8, y + 14, 3, c);
    thickLine(x + 8, y + 14, x + 40, y + 14, 3, c);
    thickLine(x + 40, y + 14, x + 24, y + 42, 3, c);
  } else if (kind === "storm") {
    // A rain cloud with three slanting drops.
    fillCircle(x + 16, y + 16, 9, c);
    fillCircle(x + 27, y + 12, 11, c);
    fillCircle(x + 36, y + 17, 8, c);
    fillRect(x + 8, y + 16, 36, 9, c);
    for (const rx of [13, 24, 35]) thickLine(x + rx, y + 32, x + rx - 4, y + 44, 3, c);
  } else if (kind === "bubble") {
    // A speech bubble carrying the letters AI.
    fillRect(x + 4, y + 6, 40, 28, c);
    fillTriangle(x + 12, y + 34, x + 24, y + 34, x + 14, y + 45, c);
    drawText(x + 13, y + 14, "AI", 2, PANEL, true);
  } else if (kind === "cricket") {
    // A bat struck diagonally and a ball.
    thickLine(x + 10, y + 38, x + 27, y + 13, 7, c);
    thickLine(x + 27, y + 13, x + 34, y + 5, 4, c);
    fillCircle(x + 37, y + 35, 6, c);
  }
}

function drawGlobe(cx: number, cy: number, r: number, c: RGB): void {
  ringCircle(cx, cy, r, 3, c);
  // Meridians: two ellipses, drawn as short segments.
  for (const f of [0.45, 0.85]) {
    let prev: [number, number] | null = null;
    for (let a = 0; a <= 32; a++) {
      const t = (a / 32) * Math.PI * 2;
      const p: [number, number] = [
        Math.round(cx + Math.cos(t) * r * f),
        Math.round(cy + Math.sin(t) * r),
      ];
      if (prev) thickLine(prev[0], prev[1], p[0], p[1], 2, c);
      prev = p;
    }
  }
  thickLine(cx - r, cy, cx + r, cy, 2, c);
  thickLine(cx - Math.round(r * 0.87), cy - Math.round(r * 0.5), cx + Math.round(r * 0.87), cy - Math.round(r * 0.5), 2, c);
  thickLine(cx - Math.round(r * 0.87), cy + Math.round(r * 0.5), cx + Math.round(r * 0.87), cy + Math.round(r * 0.5), 2, c);
}

// -------------------------------------------------------------- layout

function panelFrame(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, PANEL);
  fillRect(x, y, w, 2, BORDER);
  fillRect(x, y + h - 2, w, 2, BORDER);
  fillRect(x, y, 2, h, BORDER);
  fillRect(x + w - 2, y, 2, h, BORDER);
}

function drawPoster(): void {
  fillRect(0, 0, W, H, PAPER);

  // Masthead.
  drawCentered(24, "THE WORLD IN ONE PICTURE", 2, MUTED, true);
  drawCentered(54, "THURSDAY", 6, RED, true);
  drawCentered(106, "3 DECEMBER 2026", 8, INK, true);
  fillRect(28, 172, 968, 4, INK);
  fillRect(28, 181, 968, 2, INK);

  // Lead story.
  const leadY = 196;
  panelFrame(28, leadY, 968, 202);
  drawText(46, leadY + 16, LEAD.tag, 2, RED, true);
  const leadHead = wrap(LEAD.headline, 32);
  leadHead.forEach((line, i) => drawText(46, leadY + 44 + i * 40, line, 4, INK, true));
  const leadBody = wrap(LEAD.summary, 62);
  leadBody.forEach((line, i) => drawText(46, leadY + 132 + i * 22, line, 2, INK));
  drawGlobe(896, leadY + 104, 52, RED);

  // Six story panels, two columns by three rows.
  const gridY = 412;
  const panelW = 476;
  const panelH = 178;
  STORIES.forEach((story, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 28 + col * (panelW + 16);
    const y = gridY + row * (panelH + 12);
    panelFrame(x, y, panelW, panelH);
    drawIcon(story.icon, x + panelW - 62, y + 10, story.color);
    drawText(x + 14, y + 14, story.tag, 2, story.color, true);
    const head = wrap(story.headline, 22);
    head.forEach((line, j) => drawText(x + 14, y + 40 + j * 30, line, 3, INK, true));
    const body = wrap(story.summary, 37);
    body.forEach((line, j) => drawText(x + 14, y + 108 + j * 22, line, 2, INK));
  });

  // Footer.
  fillRect(28, 968, 968, 2, BORDER);
  drawCentered(980, "SEVEN STORIES - ONE DAY - AS REPORTED ON 3 DECEMBER 2026", 2, MUTED, true);
}

// ---------------------------------------------------------------- main

drawPoster();
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "entry.png"), encodePng());
