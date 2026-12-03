// The World in One Image — 3 December 2026
// Hand-rolled PNG: zlib deflate + CRC32 + 5x7 bitmap font, stdlib only.
// All news is baked in as constants. No clock, no random, no network:
// two runs must be byte-identical.

import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";

const W = 1024;
const H = 1024;

// ---------- palette ----------
const BG: [number, number, number] = [13, 20, 38]; // #0d1426
const PANEL: [number, number, number] = [21, 31, 55]; // #151f37
const RED: [number, number, number] = [212, 61, 42]; // #d43d2a
const GOLD: [number, number, number] = [212, 160, 23]; // #d4a017
const WHITE: [number, number, number] = [242, 244, 248];
const GREY: [number, number, number] = [199, 206, 222];
const SEPARATOR: [number, number, number] = [44, 58, 94];

// ---------- framebuffer ----------
const fb = new Uint8Array(W * H * 3);

function fillRect(
  x: number,
  y: number,
  w: number,
  h: number,
  c: [number, number, number],
): void {
  const x0 = Math.max(0, x);
  const y0 = Math.max(0, y);
  const x1 = Math.min(W, x + w);
  const y1 = Math.min(H, y + h);
  for (let yy = y0; yy < y1; yy++) {
    let off = (yy * W + x0) * 3;
    for (let xx = x0; xx < x1; xx++) {
      fb[off] = c[0];
      fb[off + 1] = c[1];
      fb[off + 2] = c[2];
      off += 3;
    }
  }
}

// ---------- 5x7 bitmap font ----------
// Each glyph: 7 rows of 5 cells, '#' = on, '.' = off.
// Uppercase A-Z, digits 0-9, space and .,:'-%/()!?&+
const FONT: Record<string, string[]> = {
  A: [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  B: ["####.", "#...#", "#...#", "####.", "#...#", "#...#", "####."],
  C: [".####", "#....", "#....", "#....", "#....", "#....", ".####"],
  D: ["####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."],
  E: ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
  F: ["#####", "#....", "#....", "####.", "#....", "#....", "#...."],
  G: [".####", "#....", "#....", "#.###", "#...#", "#...#", ".###."],
  H: ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  I: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "#####"],
  J: ["..###", "...#.", "...#.", "...#.", "...#.", "#..#.", ".##.."],
  K: ["#...#", "#..#.", "#.#..", "##...", "#.#..", "#..#.", "#...#"],
  L: ["#....", "#....", "#....", "#....", "#....", "#....", "#####"],
  M: ["#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"],
  N: ["#...#", "##..#", "##..#", "#.#.#", "#..##", "#..##", "#...#"],
  O: [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  P: ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
  Q: [".###.", "#...#", "#...#", "#...#", "#.#.#", "#..#.", ".##.#"],
  R: ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
  S: [".####", "#....", "#....", ".###.", "....#", "....#", "####."],
  T: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
  U: ["#...#", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  V: ["#...#", "#...#", "#...#", "#...#", "#...#", ".#.#.", "..#.."],
  W: ["#...#", "#...#", "#...#", "#.#.#", "#.#.#", "##.##", "#...#"],
  X: ["#...#", "#...#", ".#.#.", "..#..", ".#.#.", "#...#", "#...#"],
  Y: ["#...#", "#...#", ".#.#.", "..#..", "..#..", "..#..", "..#.."],
  Z: ["#####", "....#", "...#.", "..#..", ".#...", "#....", "#####"],
  "0": [".###.", "#...#", "#..##", "#.#.#", "##..#", "#...#", ".###."],
  "1": ["..#..", ".##..", "..#..", "..#..", "..#..", "..#..", ".###."],
  "2": [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
  "3": ["####.", "....#", "....#", ".###.", "....#", "....#", "####."],
  "4": ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
  "5": ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
  "6": [".###.", "#....", "#....", "####.", "#...#", "#...#", ".###."],
  "7": ["#####", "....#", "...#.", "...#.", "..#..", "..#..", "..#.."],
  "8": [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
  "9": [".###.", "#...#", "#...#", ".####", "....#", "....#", ".###."],
  " ": [".....", ".....", ".....", ".....", ".....", ".....", "....."],
  ".": [".....", ".....", ".....", ".....", ".....", ".##..", ".##.."],
  ",": [".....", ".....", ".....", ".....", ".##..", ".##..", ".#..."],
  ":": [".....", ".##..", ".##..", ".....", ".##..", ".##..", "....."],
  "'": ["..#..", "..#..", ".#...", ".....", ".....", ".....", "....."],
  "-": [".....", ".....", ".....", "#####", ".....", ".....", "....."],
  "%": ["##..#", "##.#.", "...#.", "..#..", ".#...", "#.##.", "#..##"],
  "/": ["....#", "...#.", "...#.", "..#..", ".#...", ".#...", "#...."],
  "(": ["...##", "..#..", ".#...", ".#...", ".#...", "..#..", "...##"],
  ")": ["##...", "..#..", "...#.", "...#.", "...#.", "..#..", "##..."],
  "!": ["..#..", "..#..", "..#..", "..#..", "..#..", ".....", "..#.."],
  "?": [".###.", "#...#", "....#", "...#.", "..#..", ".....", "..#.."],
  "&": [".##..", "#..#.", "#.#..", ".#...", "#.#.#", "#..#.", ".##.#"],
  "+": [".....", "..#..", "..#..", "#####", "..#..", "..#..", "....."],
};

function textWidth(s: string, scale: number): number {
  if (s.length === 0) return 0;
  return s.length * 6 * scale - scale;
}

function drawText(
  s: string,
  x: number,
  y: number,
  scale: number,
  c: [number, number, number],
): void {
  let cx = x;
  for (const ch of s) {
    const g = FONT[ch] ?? FONT[" "];
    for (let r = 0; r < 7; r++) {
      const row = g[r];
      for (let col = 0; col < 5; col++) {
        if (row[col] === "#") {
          fillRect(cx + col * scale, y + r * scale, scale, scale, c);
        }
      }
    }
    cx += 6 * scale;
  }
}

function drawTextCentered(
  s: string,
  y: number,
  scale: number,
  c: [number, number, number],
): void {
  drawText(s, Math.floor((W - textWidth(s, scale)) / 2), y, scale, c);
}

// Word-wrap a summary to lines of at most `maxChars` characters.
function wrap(text: string, maxChars: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if (cur === "") {
      cur = w;
    } else if (cur.length + 1 + w.length <= maxChars) {
      cur += " " + w;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur !== "") lines.push(cur);
  return lines;
}

// ---------- news (fixed constants) ----------
type Item = { cat: string; title: string; body: string };
const ITEMS: Item[] = [
  {
    cat: "WORLD",
    title: "KIM JONG UN IN BEIJING",
    body: "XI PLEDGES STEADFAST SUPPORT AS THE TWO LEADERS HOLD SUMMIT TALKS IN THE CAPITAL.",
  },
  {
    cat: "POLITICS",
    title: "INDIA EXPANDS PARLIAMENT",
    body: "SEATS RISE FROM 790 TO 850, WITH A THIRD OF ALL SEATS NOW RESERVED FOR WOMEN.",
  },
  {
    cat: "US",
    title: "EPSTEIN FILES BILL PASSES",
    body: "THE SENATE VOTES TO RELEASE THE FILES, SENDING THE MEASURE TO THE PRESIDENT.",
  },
  {
    cat: "MIDDLE EAST",
    title: "EISENKOT NEARS A DEAL",
    body: "TALKS TO FORM A NEW GOVERNMENT ENTER THEIR FINAL STRETCH AFTER WEEKS OF DEADLOCK.",
  },
  {
    cat: "WEATHER",
    title: "FLOODS SLAM CALIFORNIA",
    body: "A WINTER STORM TRIGGERS FLASH FLOODS AND MUDSLIDES ACROSS THE SOUTH OF THE STATE.",
  },
  {
    cat: "CULTURE",
    title: "WORD OF THE YEAR NAMED",
    body: "OXFORD PICKS 'SLOPAGANDA' AS ITS WORD OF THE YEAR FOR 2026.",
  },
  {
    cat: "SPORT",
    title: "TEST ENDS IN A DRAW",
    body: "RAIN HAS THE FINAL SAY AS INDIA AND NEW ZEALAND SHARE THE HONOURS IN THE TEST.",
  },
];

// ---------- CRC32 ----------
const CRC_TABLE: Uint32Array = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function encodePng(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // truecolour RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    raw.set(fb.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------- layout ----------
function draw(): void {
  // background + inner frame with red border
  fillRect(0, 0, W, H, BG);
  fillRect(24, 24, W - 48, H - 48, PANEL);
  fillRect(24, 24, W - 48, 3, RED);
  fillRect(24, H - 27, W - 48, 3, RED);
  fillRect(24, 24, 3, H - 48, RED);
  fillRect(W - 27, 24, 3, H - 48, RED);

  // header
  drawTextCentered("THE WORLD IN ONE IMAGE", 52, 2, GOLD);
  // gold side rules flanking the header line
  const hw = textWidth("THE WORLD IN ONE IMAGE", 2);
  const hx = Math.floor((W - hw) / 2);
  fillRect(hx - 51, 58, 40, 2, GOLD);
  fillRect(hx + hw + 11, 58, 40, 2, GOLD);
  // small gold corner ticks on the inner frame
  const ticks: [number, number, number, number][] = [
    [36, 36, 18, 3],
    [36, 36, 3, 18],
    [W - 54, 36, 18, 3],
    [W - 39, 36, 3, 18],
    [36, H - 39, 18, 3],
    [36, H - 54, 3, 18],
    [W - 54, H - 39, 18, 3],
    [W - 39, H - 54, 3, 18],
  ];
  for (const [tx, ty, tw, th] of ticks) fillRect(tx, ty, tw, th, GOLD);
  drawTextCentered("3 DECEMBER", 86, 6, WHITE);
  drawTextCentered("WEDNESDAY - SEVEN STORIES THAT MATTERED TODAY", 140, 2, GREY);
  fillRect(56, 172, 912, 2, RED);

  // news items
  const top0 = 196;
  const rowH = 100;
  ITEMS.forEach((item, i) => {
    const top = top0 + i * rowH;
    // number square: first red, rest gold
    const sq = i === 0 ? RED : GOLD;
    fillRect(56, top, 44, 44, sq);
    const num = String(i + 1);
    const numColor: [number, number, number] = i === 0 ? WHITE : BG;
    drawText(
      num,
      56 + Math.floor((44 - 5 * 3) / 2),
      top + Math.floor((44 - 7 * 3) / 2),
      3,
      numColor,
    );
    // category + title + summary
    drawText(item.cat, 116, top + 2, 2, GOLD);
    drawText(item.title, 116, top + 24, 3, WHITE);
    const lines = wrap(item.body, 62);
    lines.forEach((ln, li) => {
      drawText(ln, 116, top + 54 + li * 16, 2, GREY);
    });
    // thin separator between items
    if (i < ITEMS.length - 1) {
      fillRect(56, top + 92, 912, 1, SEPARATOR);
    }
  });

  // footer
  fillRect(56, 916, 912, 3, RED);
  drawTextCentered(
    "ONE DAY - ONE PAGE - DRAWN BY CODE, FROM THE DAY'S REPORTING",
    936,
    2,
    GOLD,
  );
}

function main(): void {
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "output";
  // Only mkdir; never delete the output directory itself.
  fs.mkdirSync(outDir, { recursive: true });
  draw();
  const png = encodePng();
  const outPath = path.join(outDir, "entry.png");
  fs.writeFileSync(outPath, png);
  console.log(`wrote ${outPath} (${png.length} bytes, ${W}x${H})`);
}

main();
