// 픽셀아트 미리보기 PNG 만들기(외부 패키지 없음, Node 내장 zlib만).
// 실행(Node 22.18 이상, lib/*.ts를 읽기 위해 타입 지우기 기능을 쓴다):
//   node design/art/render-preview.mjs            → design/art/preview.png        (새 32px 그림, pixel-art-32.json)
//   node design/art/render-preview.mjs --before   → design/art/preview-before.png (지금 16px 그림 ×2, lib/pixel-art.ts·map-colors 색)
//   node design/art/render-preview.mjs --zoom 6 --only scene --out /tmp/x.png  (확인용: 배율·구역만 바꿔 그리기)
// 미리보기 배율은 ×2(화면에서 보이는 크기의 두 배).
import { readFileSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");
const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : def;
};
const BEFORE = args.includes("--before");
const Z = Number(opt("--zoom", 2));
const ONLY = opt("--only", "all");
const OUT = opt("--out", join(here, BEFORE ? "preview-before.png" : "preview.png"));

// ───────── PNG ─────────
const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function encodePng(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

// ───────── 캔버스 ─────────
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
class Img {
  constructor(w, h, bg = "#FFFFFF") {
    this.w = w;
    this.h = h;
    this.d = Buffer.alloc(w * h * 4);
    this.rect(0, 0, w, h, bg);
  }
  rect(x, y, w, h, hex, a = 1) {
    const [r, g, b] = rgb(hex);
    for (let j = Math.max(0, y); j < Math.min(this.h, y + h); j++)
      for (let i = Math.max(0, x); i < Math.min(this.w, x + w); i++) {
        const o = (j * this.w + i) * 4;
        this.d[o] = Math.round(this.d[o] * (1 - a) + r * a);
        this.d[o + 1] = Math.round(this.d[o + 1] * (1 - a) + g * a);
        this.d[o + 2] = Math.round(this.d[o + 2] * (1 - a) + b * a);
        this.d[o + 3] = 255;
      }
  }
  save(path) {
    writeFileSync(path, encodePng(this.w, this.h, this.d));
  }
}

// 3×5 글자(이름표용)
const G = {
  A: "010101111101101", B: "110101110101110", C: "011100100100011", D: "110101101101110", E: "111100110100111",
  F: "111100110100100", G: "011100101101011", H: "101101111101101", I: "111010010010111", J: "001001001101010",
  K: "101101110101101", L: "100100100100111", M: "101111111101101", N: "110101101101101", O: "010101101101010",
  P: "110101110100100", Q: "010101101110011", R: "110101110101101", S: "011100010001110", T: "111010010010010",
  U: "101101101101111", V: "101101101101010", W: "101101111111101", X: "101101010101101", Y: "101101010010010",
  Z: "111001010100111", 0: "111101101101111", 1: "010110010010111", 2: "110001010100111", 3: "110001010001110",
  4: "101101111001001", 5: "111100110001110", 6: "011100111101111", 7: "111001010010010", 8: "111101111101111",
  9: "111101111001110", _: "000000000000111", "-": "000000111000000", ".": "000000000000010", " ": "000000000000000",
  ":": "000010000010000", "/": "001001010100100", "(": "010100100100010", ")": "010001001001010", ",": "000000000010100",
};
function label(img, s, x, y, col = "#1E2235", k = 2) {
  [...s.toUpperCase()].forEach((ch, i) => {
    const g = G[ch] ?? G[" "];
    for (let j = 0; j < 15; j++) if (g[j] === "1") img.rect(x + (i * 4 + (j % 3)) * k, y + Math.floor(j / 3) * k, k, k, col);
  });
}

// ───────── 그림 묶음 불러오기 ─────────
// art = { w, h, scale, rects: [x,y,w,h,hex,alpha] }  (w·h는 화면 px)
const world = JSON.parse(readFileSync(join(root, "content/world.json"), "utf8"));
const W = await import(pathToFileURL(join(root, "lib/world.ts")).href);

const HALL_COLORS = {
  entrance: ["#D9A66B", "#D2A063", "#C99559"],
  dkbmc: ["#CFC8BA", "#C7C0B1", "#B8AE9C"],
  investi: ["#BFDCEB", "#B5D4E4", "#A6C8DB"],
  megazone: ["#E9D5C8", "#E2CCBE", "#D6BCAC"],
};
const HALLS = Object.keys(HALL_COLORS);
const TILE_NAMES = [
  "grass_a", "grass_b", "path_a", "path_b", "garden_a", "garden_b", "bush", "wall",
  ...HALLS.flatMap((h) => [`floor_${h}_a`, `floor_${h}_b`]),
  ...HALLS.flatMap((h) => [`carpet_${h}_top`, `carpet_${h}_bottom`]),
];
const ALL_SPRITES = [
  "PLAYER", "PLAYER_WALK_A", "PLAYER_WALK_B", "PLAYER_BACK", "PLAYER_BACK_A", "PLAYER_BACK_B", "NPC",
  "BOOTH_WORK", "BOOTH_METRIC", "BOOTH_SIDE", "METRIC_STAR", "SIGN", "FRAME", "MAILBOX", "BOARD", "DOOR", "START_MARK", "TREE", "FLOWER",
];
const SPRITE_NAMES = opt("--names", "") ? opt("--names").split(",") : ALL_SPRITES;

async function loadNew() {
  const j = JSON.parse(readFileSync(join(here, "pixel-art-32.json"), "utf8"));
  const conv = (a) => ({ w: a.w, h: a.h, scale: 1, rects: a.rects.map(([x, y, w, h, c]) => [x, y, w, h, j.palette[c], j.alpha?.[c] ?? 1]) });
  const sprites = Object.fromEntries(Object.entries(j.sprites).map(([k, v]) => [k, conv(v)]));
  const tiles = Object.fromEntries(Object.entries(j.tiles).map(([k, v]) => [k, conv(v)]));
  return { sprites, tiles, title: "NEW 32PX ART (X1 IN GAME) - PREVIEW X2" };
}
async function loadOld() {
  const P = await import(pathToFileURL(join(root, "lib/pixel-art.ts")).href);
  const conv = (a) => ({ w: a.w * 2, h: a.h * 2, scale: 2, rects: a.rects.map(([x, y, w, h, c]) => [x, y, w, h, c, 1]) });
  const sprites = {};
  for (const n of ALL_SPRITES) {
    if (n === "BOOTH_WORK") sprites[n] = conv(P.boothArt(P.PALETTE.sky));
    else if (n === "BOOTH_METRIC") sprites[n] = conv(P.boothArt(P.PALETTE.sunset));
    else if (n === "BOOTH_SIDE") sprites[n] = conv(P.boothArt(P.PALETTE.grass));
    else sprites[n] = conv(P[n]);
  }
  const flat = { grass_a: "#6BAA4F", grass_b: "#66A34A", path_a: "#E2C48A", path_b: "#DDBD80", garden_a: "#8CC46B", garden_b: "#84BC63", bush: "#3B6E31", wall: "#7A4E33" };
  for (const h of HALLS) {
    flat[`floor_${h}_a`] = HALL_COLORS[h][0];
    flat[`floor_${h}_b`] = HALL_COLORS[h][1];
    flat[`carpet_${h}_top`] = flat[`carpet_${h}_bottom`] = HALL_COLORS[h][2];
  }
  const tiles = Object.fromEntries(Object.entries(flat).map(([k, c]) => [k, { w: 32, h: 32, scale: 1, rects: [[0, 0, 32, 32, c, 1]] }]));
  return { sprites, tiles, title: "BEFORE: 16PX ART X2 (V0.1) - PREVIEW X2" };
}
const ART = BEFORE ? await loadOld() : await loadNew();

function draw(img, art, x, y, z = Z, flip = false) {
  const s = art.scale * z;
  for (const [rx, ry, rw, rh, c, a] of art.rects) {
    const px = flip ? art.w / art.scale - rx - rw : rx;
    img.rect(x + px * s, y + ry * s, rw * s, rh * s, c, a);
  }
}

// ───────── 맵 칸 → 타일 이름(개발 매핑과 같은 규칙: design/handoff/v0.2-art.md 4장) ─────────
const hallAt = (x, y) => world.layout.halls.find((h) => x >= h.x0 && x <= h.x1 && y >= h.y0 && y <= h.y1);
function tileName(x, y) {
  const ab = (x + y) % 2 === 1 ? "a" : "b";
  const kind = W.tileKind(world, x, y);
  const hid = hallAt(x, y)?.id ?? "entrance";
  const hall = hid === "exit" ? "entrance" : hid;
  switch (kind) {
    case "out":
    case "border":
    case "bush":
      return "bush";
    case "wall":
      return "wall";
    case "path":
      return `path_${ab}`;
    case "garden":
      return `garden_${ab}`;
    case "floor":
      return `floor_${hall}_${ab}`;
    case "carpet":
      return `carpet_${hall}_${y === world.layout.path.yMin ? "top" : "bottom"}`;
    default:
      return `grass_${ab}`;
  }
}

function boothName(o) {
  if (o.projectId === "reviewer") return "BOOTH_SIDE";
  return o.mark === "metric" ? "BOOTH_METRIC" : "BOOTH_WORK";
}
const OBJ = { npc: "NPC", sign: "SIGN", frame: "FRAME", mailbox: "MAILBOX", board: "BOARD", door: "DOOR" };

/** 맵 일부(x0..x1, y0..y1)를 그린다. 소품은 아래 칸이 앞 */
function drawScene(img, ox, oy, x0, y0, x1, y1, extras = []) {
  const T = 32 * Z;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) draw(img, ART.tiles[tileName(x, y)], ox + (x - x0) * T, oy + (y - y0) * T);
  const inView = (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
  for (const [x, y] of world.layout.flowers) if (inView(x, y)) draw(img, ART.sprites.FLOWER, ox + (x - x0) * T, oy + (y - y0) * T);
  const st = world.map.start;
  if (inView(st.x, st.y)) draw(img, ART.sprites.START_MARK, ox + (st.x - x0) * T, oy + (st.y - y0) * T);
  const items = [];
  for (const [x, y] of world.layout.trees) items.push({ x, y, art: ART.sprites.TREE, d: 0 });
  for (const o of world.objects) {
    items.push({ x: o.x, y: o.y, art: ART.sprites[OBJ[o.kind] ?? boothName(o)], d: 1 });
    if (o.mark === "metric") items.push({ x: o.x, y: o.y, art: ART.sprites.METRIC_STAR, d: 2, star: true });
  }
  items.push(...extras);
  items.sort((a, b) => a.y - b.y || a.d - b.d);
  for (const it of items) {
    if (!inView(it.x, it.y) && !(it.star && inView(it.x, it.y))) continue;
    const bx = ox + (it.x - x0) * T;
    const by = oy + (it.y - y0) * T;
    const a = it.art;
    if (it.star) draw(img, a, bx + 16 * Z, by - 16 * Z);
    else if (it.player) draw(img, a, bx + 4 * Z, by, Z, it.flip);
    else if (a === ART.sprites.TREE) draw(img, a, bx, by);
    else draw(img, a, bx + Math.round((32 - a.w) / 2) * Z, by + (32 - a.h) * Z);
  }
}

// ───────── 배치 ─────────
const C = 32 * Z; // 한 칸
const PAD = 16;
const CELL = C + 20;
const LABEL = 16;
const sections = [];
const WIDTH = ONLY === "all" || ONLY === "scene" || ONLY === "tiling" ? Math.max(10 * CELL + PAD * 2, 20 * C + PAD * 2) : Math.min(10, SPRITE_NAMES.length) * CELL + PAD * 2;

if (ONLY === "all" || ONLY === "sprites") sections.push({ h: 24 + Math.ceil(SPRITE_NAMES.length / 10) * (CELL + LABEL), fn: drawSprites });
if (ONLY === "all" || ONLY === "tiles") sections.push({ h: 24 + Math.ceil(TILE_NAMES.length / 10) * (CELL + LABEL), fn: drawTiles });
if (ONLY === "all" || ONLY === "tiling") sections.push({ h: 24 + 2 * (4 * C + 40), fn: drawTiling });
if (ONLY === "all" || ONLY === "scene") sections.push({ h: 24 + 15 * C + 8, fn: drawSceneSection });

const HEADER = 40;
const height = HEADER + sections.reduce((s, x) => s + x.h + 16, 0);
const img = new Img(WIDTH, height, "#F4EEE2");
label(img, ART.title, PAD, 12, "#1E2235", 3);
let cy = HEADER;
for (const s of sections) {
  s.fn(cy);
  cy += s.h + 16;
}
img.save(OUT);
console.log(`${OUT} ${WIDTH}×${height}`);

function drawSprites(y0) {
  label(img, "SPRITES (ON DKBMC FLOOR)", PAD, y0);
  SPRITE_NAMES.forEach((n, i) => {
    const x = PAD + (i % 10) * CELL;
    const y = y0 + 20 + Math.floor(i / 10) * (CELL + LABEL);
    draw(img, ART.tiles.floor_dkbmc_a, x, y);
    const a = ART.sprites[n];
    if (n === "METRIC_STAR") draw(img, a, x + 6 * Z, y + 6 * Z);
    else if (a.w < 32) draw(img, a, x + 4 * Z, y + (32 - a.h) * Z);
    else draw(img, a, x, y + (32 - a.h) * Z);
    label(img, n.replace("PLAYER_", "P_"), x, y + C + 4, "#1E2235", 1);
    label(img, `${a.w}X${a.h}`, x, y + C + 11, "#5C6070", 1);
  });
}
function drawTiles(y0) {
  label(img, "TILES", PAD, y0);
  TILE_NAMES.forEach((n, i) => {
    const x = PAD + (i % 10) * CELL;
    const y = y0 + 20 + Math.floor(i / 10) * (CELL + LABEL);
    draw(img, ART.tiles[n], x, y);
    label(img, n.replace("carpet_", "c_").replace("floor_", "f_"), x, y + C + 4, "#1E2235", 1);
  });
}
function drawTiling(y0) {
  label(img, "TILING 3X3 (A/B CHECKER) + CARPET IN HALL", PAD, y0);
  const fams = [
    ["GRASS", (x, y) => `grass_${(x + y) % 2 ? "a" : "b"}`],
    ["PATH", (x, y) => `path_${(x + y) % 2 ? "a" : "b"}`],
    ["GARDEN", (x, y) => `garden_${(x + y) % 2 ? "a" : "b"}`],
    ["BUSH", () => "bush"],
    ["WALL", () => "wall"],
    ...HALLS.map((h) => [h.toUpperCase(), (x, y) => (y === 1 ? `carpet_${h}_top` : y === 2 ? `carpet_${h}_bottom` : `floor_${h}_${(x + y) % 2 ? "a" : "b"}`), 4]),
  ];
  const bw = 3 * C + 16;
  const perRow = Math.floor((WIDTH - PAD) / bw);
  fams.forEach(([name, fn, rows = 3], i) => {
    const bx = PAD + (i % perRow) * bw;
    const by = y0 + 20 + Math.floor(i / perRow) * (4 * C + 40);
    label(img, name, bx, by, "#1E2235", 1);
    for (let y = 0; y < rows; y++) for (let x = 0; x < 3; x++) draw(img, ART.tiles[fn(x, y)], bx + x * C, by + 8 + y * C);
  });
}
function drawSceneSection(y0) {
  label(img, "SCENE: MAP X2-21 Y2-16 (ENTRANCE + DKBMC HALL)", PAD, y0);
  const extras = [
    { x: 17, y: 12, art: ART.sprites.PLAYER, d: 3, player: true },
    { x: 9, y: 14, art: ART.sprites.PLAYER_WALK_A, d: 3, player: true, flip: true },
    { x: 15, y: 15, art: ART.sprites.PLAYER_BACK_B, d: 3, player: true },
  ];
  drawScene(img, PAD, y0 + 20, 2, 2, 21, 16, extras);
}
