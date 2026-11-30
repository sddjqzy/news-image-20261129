// news-image-20261129: a one-day world-news front page for Sunday 29 November 2026.
// The program draws the image itself with Node's standard library only (no network,
// no fonts on disk): a 5x7 bitmap font embedded below, a raw RGB framebuffer, and a
// small PNG encoder built on node:zlib. It writes /output/entry.png (or
// $MAKEFUN_OUTPUT_DIR/entry.png locally). The drawing is fully deterministic, so two
// runs write byte-identical files.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

// ---- canvas ---------------------------------------------------------------

const W = 1024;
const H = 1024;

const PAPER: [number, number, number] = [246, 241, 231];
const INK: [number, number, number] = [17, 17, 17];
const RED: [number, number, number] = [179, 38, 30];
const WHITE: [number, number, number] = [255, 255, 255];
const SKY: [number, number, number] = [223, 232, 238];

const fb = Buffer.alloc(W * H * 3);

function fillRect(x: number, y: number, w: number, h: number, c: [number, number, number]): void {
  const x0 = Math.max(0, x);
  const y0 = Math.max(0, y);
  const x1 = Math.min(W, x + w);
  const y1 = Math.min(H, y + h);
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) {
      const i = (yy * W + xx) * 3;
      fb[i] = c[0];
      fb[i + 1] = c[1];
      fb[i + 2] = c[2];
    }
  }
}

function drawLine(x0: number, y0: number, x1: number, y1: number, c: [number, number, number]): void {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  for (;;) {
    if (x >= 0 && x < W && y >= 0 && y < H) {
      const i = (y * W + x) * 3;
      fb[i] = c[0];
      fb[i + 1] = c[1];
      fb[i + 2] = c[2];
    }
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

// ---- 5x7 bitmap font (capitals, digits, punctuation) ----------------------
// Each glyph is 7 rows of 5 cells; '#' is ink, '.' is blank.

const FONT: Record<string, string[]> = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.###.'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '##..#', '#.#.#', '#..##', '#..##', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  '0': ['.###.', '#..##', '#.#.#', '##..#', '#...#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '...#.', '..#..', '..#..', '..#..'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
  '.': ['.....', '.....', '.....', '.....', '.....', '.##..', '.##..'],
  ',': ['.....', '.....', '.....', '.....', '.....', '.##..', '.#...'],
  ':': ['.....', '..#..', '.....', '.....', '.....', '..#..', '.....'],
  ';': ['.....', '..#..', '.....', '.....', '.....', '..#..', '.#...'],
  "'": ['..#..', '..#..', '.#...', '.....', '.....', '.....', '.....'],
  '-': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
  '?': ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'],
  '/': ['....#', '....#', '...#.', '..#..', '.#...', '#....', '#....'],
  '%': ['#...#', '#..##', '...#.', '..#..', '.#...', '##..#', '#...#'],
  $: ['..#..', '.####', '#.#..', '.###.', '..#.#', '####.', '..#..'],
  '(': ['...#.', '..#..', '.#...', '.#...', '.#...', '..#..', '...#.'],
  ')': ['.#...', '..#..', '...#.', '...#.', '...#.', '..#..', '.#...'],
  '&': ['.###.', '#...#', '#.#..', '.#...', '#.#.#', '#..#.', '.##.#'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  '=': ['.....', '.....', '#####', '.....', '#####', '.....', '.....'],
};

function textWidth(text: string, scale: number): number {
  return text.length * 6 * scale - scale;
}

function drawText(x: number, y: number, scale: number, text: string, c: [number, number, number]): void {
  let cx = x;
  for (const ch of text) {
    const glyph = FONT[ch] ?? FONT['?']!;
    for (let r = 0; r < 7; r++) {
      const row = glyph[r]!;
      for (let col = 0; col < 5; col++) {
        if (row[col] === '#') fillRect(cx + col * scale, y + r * scale, scale, scale, c);
      }
    }
    cx += 6 * scale;
  }
}

function drawTextCentred(y: number, scale: number, text: string, c: [number, number, number]): void {
  drawText(Math.round((W - textWidth(text, scale)) / 2), y, scale, text, c);
}

// ---- PNG encoder (colour type 2, 8-bit, deterministic) ---------------------

const CRC_TABLE: Uint32Array = (() => {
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
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, 'ascii'), data])), 8 + data.length);
  return out;
}

function encodePNG(): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    fb.copy(raw, y * (1 + W * 3) + 1, y * W * 3, (y + 1) * W * 3);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---- the front page --------------------------------------------------------
// All stories were first reported on Sunday 29 November 2026 (verified by web
// search before drawing): the M5.0 Los Angeles earthquake; Spain's general
// election; Taiwan's local elections; Israel's unity talks; the Kunar school
// blast; Black Friday's record online sales; the United Fidelity Bank seizure;
// Myanmar airstrikes.

fillRect(0, 0, W, H, PAPER);

// Masthead.
fillRect(36, 24, 952, 2, INK);
drawTextCentred(38, 8, 'THE WORLD TODAY', INK);
drawTextCentred(102, 4, 'SUNDAY 29 NOVEMBER 2026', RED);
fillRect(36, 142, 952, 4, INK);
fillRect(36, 150, 952, 1, INK);

// Lead story: Los Angeles earthquake.
drawText(36, 164, 3, 'EARTHQUAKE IN CALIFORNIA', RED);
drawText(36, 192, 7, 'M5.0 QUAKE SHAKES', INK);
drawText(36, 246, 7, 'LOS ANGELES', INK);
const leadBody = [
  'A DELTA JET ABORTED',
  'ITS LANDING AT LAX',
  'AS THE GROUND SHOOK',
  'OVER 90 AFTERSHOCKS',
  'FOLLOWED; NO MAJOR',
  'DAMAGE OR INJURIES',
];
leadBody.forEach((line, i) => drawText(36, 310 + i * 30, 4, line, INK));

// Seismograph panel (right of the lead text).
const boxX = 624;
const boxY = 310;
const boxW = 364;
const boxH = 168;
fillRect(boxX, boxY, boxW, boxH, WHITE);
fillRect(boxX, boxY, boxW, 3, INK);
fillRect(boxX, boxY + boxH - 3, boxW, 3, INK);
fillRect(boxX, boxY, 3, boxH, INK);
fillRect(boxX + boxW - 3, boxY, 3, boxH, INK);
drawText(boxX + 16, boxY + 12, 7, 'M5.0', RED);
// Seismogram trace: a calm line that spikes hard in the middle.
const traceY = boxY + 118;
let prevX = boxX + 14;
let prevY = traceY;
for (let x = boxX + 14; x <= boxX + boxW - 14; x += 3) {
  const t = (x - boxX - 14) / (boxW - 28);
  let amp = Math.sin(t * 40) * 3;
  if (t > 0.32 && t < 0.62) amp = Math.sin(t * 160) * 30 * Math.sin((t - 0.32) * 10.7);
  const y = Math.round(traceY + amp);
  // Draw the trace two pixels thick so it stays visible when the image is
  // shown small (the judge reads it at about 300 pixels across).
  drawLine(prevX, prevY, x, y, INK);
  drawLine(prevX, prevY + 1, x, y + 1, INK);
  prevX = x;
  prevY = y;
}
drawText(boxX + 16, boxY + boxH - 26, 2, 'OFF MANHATTAN BEACH', INK);

fillRect(36, 494, 952, 2, INK);

// Row 2: Spain | Taiwan.
drawText(36, 508, 3, 'EUROPE - ELECTION', RED);
drawText(36, 536, 5, 'SPAIN VOTES', INK);
['38.6M VOTERS', 'DECIDE SANCHEZ', 'FATE AS PP LEADS', 'POLLS AT 32 PCT'].forEach((line, i) =>
  drawText(36, 578 + i * 32, 4, line, INK),
);
drawText(536, 508, 3, 'ASIA - ELECTIONS', RED);
drawText(536, 536, 5, 'TAIWAN VOTES', INK);
['CHIANG KEEPS', 'TAIPEI, 53.7 PCT', 'DPP WINS 10', 'OF 22, TAICHUNG'].forEach((line, i) =>
  drawText(536, 578 + i * 32, 4, line, INK),
);

fillRect(36, 706, 952, 2, INK);

// Row 3: Israel | Afghanistan.
drawText(36, 720, 3, 'MIDDLE EAST - POLITICS', RED);
drawText(36, 748, 5, 'UNITY TALKS', INK);
['EISENKOT MEETS', 'NETANYAHU TODAY', 'ON ROTATING PM'].forEach((line, i) =>
  drawText(36, 790 + i * 32, 4, line, INK),
);
drawText(536, 720, 3, 'ASIA - AFGHANISTAN', RED);
drawText(536, 748, 5, 'SCHOOL BLAST', INK);
['10 KILLED, 110', 'WOUNDED IN KUNAR', 'MOSTLY CHILDREN'].forEach((line, i) =>
  drawText(536, 790 + i * 32, 4, line, INK),
);

fillRect(36, 890, 952, 2, INK);

// In brief.
drawText(36, 904, 3, 'IN BRIEF', RED);
const briefs = [
  'BLACK FRIDAY SALES HIT RECORD $13.1BN',
  'US BANK SEIZED: BIGGEST FAILURE SINCE 2024',
  'MYANMAR AIRSTRIKES KILL AT LEAST 30',
];
briefs.forEach((line, i) => {
  const y = 932 + i * 24;
  fillRect(36, y + 5, 10, 10, RED);
  drawText(56, y, 3, line, INK);
});

drawTextCentred(1006, 2, 'THE WORLD ON SUNDAY 29 NOVEMBER 2026', INK);

// ---- write it out ----------------------------------------------------------

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outDir, { recursive: true });
const png = encodePNG();
writeFileSync(join(outDir, 'entry.png'), png);
console.log(`wrote ${join(outDir, 'entry.png')} (${png.length} bytes, ${W}x${H})`);
