// One image that sums up a day of world news: 3 December 2026.
// Plain Node standard library only. The picture is drawn pixel by pixel
// into a framebuffer and encoded as a PNG by hand (zlib + CRC32), so the
// output is byte-for-byte identical on every run: the news below is fixed
// data, there is no clock, no randomness and no network anywhere in here.

import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const W = 1024;
const H = 1024;

// ---------------------------------------------------------------- palette
const INK: [number, number, number] = [13, 20, 38]; // deep navy paper
const PANEL: [number, number, number] = [21, 31, 55];
const PAPER: [number, number, number] = [238, 240, 244];
const MUTED: [number, number, number] = [156, 168, 190];
const ACCENT: [number, number, number] = [214, 48, 49]; // headline red
const GOLD: [number, number, number] = [230, 178, 60];

const fb = new Uint8Array(W * H * 3);

function px(x: number, y: number, c: [number, number, number]): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  fb[i] = c[0];
  fb[i + 1] = c[1];
  fb[i + 2] = c[2];
}

function rect(x: number, y: number, w: number, h: number, c: [number, number, number]): void {
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) px(xx, yy, c);
}

// ------------------------------------------------------------- 5x7 font
// Each glyph is 7 rows of 5 bits, top row first.
const FONT: Record<string, number[]> = {
  A: [0x0e, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11], B: [0x1e, 0x11, 0x11, 0x1e, 0x11, 0x11, 0x1e],
  C: [0x0e, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0e], D: [0x1e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x1e],
  E: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x1f], F: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x10],
  G: [0x0e, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0f], H: [0x11, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  I: [0x0e, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0e], J: [0x07, 0x02, 0x02, 0x02, 0x02, 0x12, 0x0c],
  K: [0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11], L: [0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1f],
  M: [0x11, 0x1b, 0x15, 0x15, 0x11, 0x11, 0x11], N: [0x11, 0x19, 0x15, 0x13, 0x11, 0x11, 0x11],
  O: [0x0e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e], P: [0x1e, 0x11, 0x11, 0x1e, 0x10, 0x10, 0x10],
  Q: [0x0e, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0d], R: [0x1e, 0x11, 0x11, 0x1e, 0x14, 0x12, 0x11],
  S: [0x0f, 0x10, 0x10, 0x0e, 0x01, 0x01, 0x1e], T: [0x1f, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
  U: [0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e], V: [0x11, 0x11, 0x11, 0x11, 0x11, 0x0a, 0x04],
  W: [0x11, 0x11, 0x11, 0x15, 0x15, 0x1b, 0x11], X: [0x11, 0x0a, 0x04, 0x04, 0x04, 0x0a, 0x11],
  Y: [0x11, 0x11, 0x0a, 0x04, 0x04, 0x04, 0x04], Z: [0x1f, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1f],
  "0": [0x0e, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0e], "1": [0x04, 0x0c, 0x04, 0x04, 0x04, 0x04, 0x0e],
  "2": [0x0e, 0x11, 0x01, 0x02, 0x04, 0x08, 0x1f], "3": [0x0e, 0x11, 0x01, 0x06, 0x01, 0x11, 0x0e],
  "4": [0x02, 0x06, 0x0a, 0x12, 0x1f, 0x02, 0x02], "5": [0x1f, 0x10, 0x1e, 0x01, 0x01, 0x11, 0x0e],
  "6": [0x06, 0x08, 0x10, 0x1e, 0x11, 0x11, 0x0e], "7": [0x1f, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08],
  "8": [0x0e, 0x11, 0x11, 0x0e, 0x11, 0x11, 0x0e], "9": [0x0e, 0x11, 0x11, 0x0f, 0x01, 0x02, 0x0c],
  " ": [0, 0, 0, 0, 0, 0, 0], ".": [0, 0, 0, 0, 0, 0x0c, 0x0c], ",": [0, 0, 0, 0, 0x0c, 0x04, 0x08],
  "'": [0x04, 0x04, 0x08, 0, 0, 0, 0], ":": [0, 0x0c, 0x0c, 0, 0x0c, 0x0c, 0],
  "-": [0, 0, 0, 0x0f, 0, 0, 0], "%": [0x18, 0x19, 0x02, 0x04, 0x08, 0x13, 0x03],
  "&": [0x0c, 0x12, 0x14, 0x08, 0x15, 0x12, 0x0d], "/": [0x01, 0x01, 0x02, 0x04, 0x08, 0x10, 0x10],
  "(": [0x02, 0x04, 0x08, 0x08, 0x08, 0x04, 0x02], ")": [0x08, 0x04, 0x02, 0x02, 0x02, 0x04, 0x08],
  "!": [0x04, 0x04, 0x04, 0x04, 0x04, 0, 0x04], "?": [0x0e, 0x11, 0x01, 0x02, 0x04, 0, 0x04],
  "+": [0, 0x04, 0x04, 0x0f, 0x04, 0x04, 0], "=": [0, 0, 0x1f, 0, 0x1f, 0, 0],
};

function drawChar(x: number, y: number, ch: string, s: number, c: [number, number, number]): void {
  const g = FONT[ch] ?? FONT["?"];
  for (let r = 0; r < 7; r++)
    for (let col = 0; col < 5; col++)
      if (g[r] & (1 << (4 - col))) rect(x + col * s, y + r * s, s, s, c);
}

function textWidth(text: string, s: number): number {
  return text.length === 0 ? 0 : text.length * 6 * s - s;
}

function drawText(x: number, y: number, text: string, s: number, c: [number, number, number]): void {
  let cx = x;
  for (const ch of text.toUpperCase()) {
    drawChar(cx, y, ch, s, c);
    cx += 6 * s;
  }
}

function drawCentered(y: number, text: string, s: number, c: [number, number, number]): void {
  drawText(Math.round((W - textWidth(text, s)) / 2), y, text, s, c);
}

function wrap(text: string, maxChars: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    if (line === "") line = w;
    else if (line.length + 1 + w.length <= maxChars) line += " " + w;
    else {
      lines.push(line);
      line = w;
    }
  }
  if (line !== "") lines.push(line);
  return lines;
}

// ------------------------------------------------------------------ news
// The day's stories, reported across several outlets on 3 December 2026.
const NEWS: { tag: string; head: string; body: string }[] = [
  {
    tag: "WORLD",
    head: "KIM JONG UN IN BEIJING",
    body: "XI PLEDGES STEADFAST SUPPORT AS THE TWO LEADERS HOLD SUMMIT TALKS IN THE CAPITAL.",
  },
  {
    tag: "POLITICS",
    head: "INDIA EXPANDS PARLIAMENT",
    body: "SEATS RISE FROM 790 TO 850, WITH A THIRD OF ALL SEATS NOW RESERVED FOR WOMEN.",
  },
  {
    tag: "US",
    head: "EPSTEIN FILES BILL PASSES",
    body: "THE SENATE VOTES TO RELEASE THE FILES, SENDING THE MEASURE TO THE PRESIDENT.",
  },
  {
    tag: "MIDDLE EAST",
    head: "EISENKOT NEARS A DEAL",
    body: "TALKS TO FORM A NEW GOVERNMENT ENTER THEIR FINAL STRETCH AFTER WEEKS OF DEADLOCK.",
  },
  {
    tag: "WEATHER",
    head: "FLOODS SLAM CALIFORNIA",
    body: "A WINTER STORM TRIGGERS FLASH FLOODS AND MUDSLIDES ACROSS THE SOUTH OF THE STATE.",
  },
  {
    tag: "CULTURE",
    head: "WORD OF THE YEAR NAMED",
    body: "OXFORD PICKS 'SLOPAGANDA' AS ITS WORD OF THE YEAR FOR 2026.",
  },
  {
    tag: "SPORT",
    head: "TEST ENDS IN A DRAW",
    body: "RAIN HAS THE FINAL SAY AS INDIA AND NEW ZEALAND SHARE THE HONOURS IN THE TEST.",
  },
];

// ---------------------------------------------------------------- layout
rect(0, 0, W, H, INK);
rect(36, 36, W - 72, H - 72, PANEL);
rect(36, 36, W - 72, 6, ACCENT);

drawCentered(64, "THE WORLD IN ONE IMAGE", 4, GOLD);
drawCentered(116, "3 DECEMBER", 13, PAPER);
drawCentered(232, "WEDNESDAY - SEVEN STORIES THAT MATTERED TODAY", 3, MUTED);
rect(120, 272, W - 240, 3, ACCENT);

let y = 292;
NEWS.forEach((n, i) => {
  // number chip
  rect(64, y, 46, 46, i === 0 ? ACCENT : GOLD);
  const num = String(i + 1);
  drawText(64 + Math.round((46 - textWidth(num, 4)) / 2), y + 9, num, 4, INK);
  // tag + headline
  drawText(130, y, n.tag, 2, GOLD);
  drawText(130, y + 17, n.head, 4, PAPER);
  // summary, wrapped under the headline
  const lines = wrap(n.body, 62);
  lines.forEach((ln, j) => drawText(130, y + 53 + j * 18, ln, 2, MUTED));
  // hairline between stories
  if (i < NEWS.length - 1) rect(130, y + 90, W - 130 - 64, 1, [35, 48, 74]);
  y += 94;
});

rect(120, y + 6, W - 240, 3, ACCENT);
drawCentered(y + 16, "ONE DAY - ONE PAGE - DRAWN BY CODE, FROM THE DAY'S REPORTING", 2, MUTED);

// ------------------------------------------------------------ PNG encode
const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePng(): Buffer {
  const raw = Buffer.alloc(H * (W * 3 + 1));
  for (let row = 0; row < H; row++) {
    raw[row * (W * 3 + 1)] = 0; // filter: none
    Buffer.from(fb.buffer, row * W * 3, W * 3).copy(raw, row * (W * 3 + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type: truecolour RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ------------------------------------------------------------------ main
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "output";
mkdirSync(outDir, { recursive: true });
const png = encodePng();
writeFileSync(join(outDir, "entry.png"), png);
console.log(`entry.png written: ${png.length} bytes (${W}x${H})`);
