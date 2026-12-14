// 32px 픽셀아트 원본을 만드는 스크립트(디자인 담당 작업 파일).
// 실행: node design/art/build-art.mjs  →  design/art/pixel-art-32.json
// 캐릭터는 ASCII 격자로, 소품·타일은 그리기 명령으로 그린 뒤 같은 색 가로줄·세로줄을 합쳐 [x,y,w,h,팔레트이름]으로 내보낸다.
// 외부 패키지 없음. 결과 JSON이 기준이고, 이 파일은 다시 그릴 때만 쓴다.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));

// ───────────────────────── 팔레트 ─────────────────────────
// 앞 12개는 docs/design.md·lib/pixel-art.ts PALETTE 값 그대로. 나머지는 명암 단계.
const PALETTE = {
  ink: "#1E2235",
  inkSoft: "#3A4060",
  inkLight: "#565E86",
  cream: "#FFF6E5",
  paperShade: "#E8DCC4",
  sky: "#2F6BC7",
  skyDark: "#22519C",
  skyLight: "#5E93E3",
  sunset: "#F08A3C",
  sunsetDark: "#C4682A",
  sunsetLight: "#F7B06F",
  grass: "#6BAA4F",
  grassDark: "#4E8A3A",
  grassLight: "#8CC46B",
  wood: "#7A4E33",
  woodLight: "#9C6A47",
  woodDark: "#5A3824",
  hair: "#3A2A20",
  hairLight: "#5E4535",
  hairDark: "#271B14",
  skin: "#F2C9A0",
  skinShade: "#DDA77E",
  cheek: "#F09E8C",
  mouth: "#A8503F",
  pants: "#3A4470",
  pantsDark: "#2A3156",
  sand: "#E2C48A",
  sandDark: "#C7A466",
  sandLight: "#F0DBAE",
  ice: "#BFDCEB",
  iceLight: "#E6F3FA",
  leaf: "#2E5A26",
  leafLight: "#4E8A3A",
  leafBright: "#6FA650",
  leafShade: "#24481E",
  bush: "#3B6E31",
  pink: "#F2B5C4",
  pinkDark: "#D9849A",
  shadow: "#1E2235",
};
/** 반투명으로 칠할 팔레트 이름 → 불투명도(0~1). 나머지는 1 */
const ALPHA = { shadow: 0.25 };

// 타일 기본색(lib/map-colors.ts 값 그대로)과 명암 단계
const HALL_COLORS = {
  entrance: ["#D9A66B", "#D2A063", "#C99559"],
  dkbmc: ["#CFC8BA", "#C7C0B1", "#B8AE9C"],
  investi: ["#BFDCEB", "#B5D4E4", "#A6C8DB"],
  megazone: ["#E9D5C8", "#E2CCBE", "#D6BCAC"],
};
const hexToRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const rgbToHex = (c) => "#" + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("").toUpperCase();
/** t>0 이면 크림 쪽으로 밝게, t<0 이면 잉크 쪽으로 어둡게 */
function shade(hex, t) {
  const c = hexToRgb(hex);
  const to = hexToRgb(t > 0 ? "#FFF6E5" : "#1E2235");
  const k = Math.abs(t);
  return rgbToHex(c.map((v, i) => v + (to[i] - v) * k));
}
function addColor(name, hex) {
  PALETTE[name] = hex;
  return name;
}
// 타일 색 이름 만들기: <이름>, <이름>Dark, <이름>Light ...
function tone(name, base, steps) {
  addColor(name, base);
  for (const [suffix, t] of Object.entries(steps)) addColor(name + suffix, shade(base, t));
}
tone("grassA", "#6BAA4F", { Dark: -0.14, Light: 0.16, Deep: -0.24 });
addColor("grassB", "#66A34A");
tone("path", "#E2C48A", { Dark: -0.14, Light: 0.35, Deep: -0.26 });
addColor("pathB", "#DDBD80");
tone("garden", "#8CC46B", { Dark: -0.12, Light: 0.25 });
addColor("gardenB", "#84BC63");
tone("wallBrick", "#7A4E33", { Dark: -0.22, Light: 0.12, Alt: -0.06 });
addColor("wallTop", "#9C6A47");
tone("bushLeaf", "#3B6E31", { Dark: -0.2, Light: 0.12, Shine: 0.26 });
for (const [hall, [a, b, c]] of Object.entries(HALL_COLORS)) {
  const H = hall[0].toUpperCase() + hall.slice(1);
  tone(`floor${H}`, a, { Dark: -0.1, Light: 0.25, Line: -0.16 });
  addColor(`floor${H}B`, b);
  tone(`carpet${H}`, c, { Dark: -0.18, Light: 0.3, Edge: -0.3 });
}

// ───────────────────────── 그리기 도구 ─────────────────────────
class Canvas {
  constructor(w, h, { wrap = false } = {}) {
    this.w = w;
    this.h = h;
    this.wrap = wrap;
    this.px = Array.from({ length: h }, () => Array(w).fill(null));
  }
  idx(x, y) {
    if (this.wrap) return [((x % this.w) + this.w) % this.w, ((y % this.h) + this.h) % this.h];
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
    return [x, y];
  }
  get(x, y) {
    const p = this.idx(x, y);
    return p ? this.px[p[1]][p[0]] : null;
  }
  set(x, y, c) {
    const p = this.idx(x, y);
    if (p) this.px[p[1]][p[0]] = c;
    return this;
  }
  fill(x, y, w, h, c) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c);
    return this;
  }
  /** 점 목록 [[x,y], ...] */
  dots(list, c) {
    for (const [x, y] of list) this.set(x, y, c);
    return this;
  }
  ellipse(cx, cy, rx, ry, c, only) {
    for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++)
      for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1 && (!only || only(this.get(x, y), x, y))) this.set(x, y, c);
      }
    return this;
  }
  /** 칠해진 칸 바깥쪽(상하좌우) 빈칸을 c로 칠한다. skip 색은 몸으로 보지 않는다 */
  outline(c, skip = ["shadow"]) {
    const solid = (x, y) => {
      const v = this.get(x, y);
      return v !== null && !skip.includes(v);
    };
    const add = [];
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        if (solid(x, y)) continue;
        if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) add.push([x, y]);
      }
    for (const [x, y] of add) this.set(x, y, c);
    return this;
  }
  /** 빈칸에만 바닥 그림자(타원) */
  groundShadow(cx, cy, rx, ry) {
    return this.ellipse(cx, cy, rx, ry, "shadow", (v) => v === null);
  }
  /** 조건에 맞는 칸을 바꾼다 */
  map(fn) {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) this.px[y][x] = fn(this.px[y][x], x, y);
    return this;
  }
}

function fromAscii(rows, legend) {
  const h = rows.length;
  const w = rows[0].length;
  const cv = new Canvas(w, h);
  rows.forEach((row, y) => {
    if (row.length !== w) throw new Error(`줄 ${y} 길이 ${row.length} ≠ ${w}: "${row}"`);
    [...row].forEach((ch, x) => {
      if (ch === ".") return;
      const c = legend[ch];
      if (!c) throw new Error(`모르는 글자 "${ch}" (줄 ${y})`);
      cv.set(x, y, c);
    });
  });
  return cv;
}

/** 칸 → 사각형. base가 있으면 그 색으로 전체를 먼저 깔고 나머지만 얹는다(타일용) */
function toRects(cv, base) {
  const rects = [];
  if (base) rects.push([0, 0, cv.w, cv.h, base]);
  // 가로 연속
  const runs = [];
  for (let y = 0; y < cv.h; y++) {
    let x = 0;
    while (x < cv.w) {
      const c = cv.px[y][x];
      if (c === null || c === base) {
        x++;
        continue;
      }
      let e = x;
      while (e + 1 < cv.w && cv.px[y][e + 1] === c) e++;
      runs.push({ x, y, w: e - x + 1, h: 1, c });
      x = e + 1;
    }
  }
  // 같은 x·w·색 가로줄을 아래로 합친다
  const open = new Map();
  const done = [];
  for (const r of runs) {
    const key = `${r.x},${r.w},${r.c}`;
    const prev = open.get(key);
    if (prev && prev.y + prev.h === r.y) prev.h++;
    else {
      if (prev) done.push(prev);
      open.set(key, r);
    }
  }
  done.push(...open.values());
  done.sort((a, b) => a.y - b.y || a.x - b.x);
  for (const r of done) rects.push([r.x, r.y, r.w, r.h, r.c]);
  return rects;
}

function sprite(cv) {
  return { w: cv.w, h: cv.h, rects: toRects(cv) };
}
function tile(cv, base) {
  return { w: cv.w, h: cv.h, rects: toRects(cv, base) };
}

// ───────────────────────── 캐릭터 (24×32) ─────────────────────────
// 글자: k 잉크 외곽선, h 머리 H 머리 하이라이트 d 머리 그늘, s 피부 S 피부 그늘, c 볼, m 입, w 크림(눈 반짝·옷깃),
//       b 옷 B 옷 그늘 L 옷 하이라이트, p 바지 P 바지 그늘, o 신발 O 신발 하이라이트, z 바닥 그림자
const HEAD_TOP = [
  "........kkkkkkkk........",
  "......kkhhhhhhhhkk......",
  ".....khhhHHHhhhhhhk.....",
  "....khhHHHhhhhhhhhhk....",
  "...khhHHhhhhhhhhhhhhk...",
  "...khHHhhhhhhhhhhhhhk...",
];
const wrapHead = (inner) => "..k" + inner + "k..";
const FACE = [
  ...HEAD_TOP,
  wrapHead("hhhhhhhhhhhhhhhhhh"),
  wrapHead("hhhhhhhhhhhhhhhhhh"),
  wrapHead("hhhhhhhhhhhhhhhhhh"),
  wrapHead("hhsshssshhsssshshh"),
  wrapHead("hhsskwsssssskwsshh"),
  wrapHead("hssskksssssskksssh"),
  wrapHead("hssskksssssskksssh"),
  wrapHead("hsccssssmmssssccsh"),
  wrapHead("hSssssssssssssssSh"),
  "....kkSSSSSSSSSSSSkk....",
  "......kkkkkkkkkkkk......",
];
const BACK_HEAD = [
  ...HEAD_TOP,
  wrapHead("hhhhhhhhhhhhhhhhhh"),
  wrapHead("hhhhhhhhhhhhhhhhhh"),
  wrapHead("hhhhhhhhhhhhhhhhhh"),
  wrapHead("hhhhhhhhhhhhhhhhhh"),
  wrapHead("hhhhdhhhhhhhhdhhhh"),
  wrapHead("hhhhdhhhhdhhhdhhhh"),
  wrapHead("hhhdhhhhhdhhhhdhhh"),
  wrapHead("hhhdhhhhdhhhhhdhhh"),
  wrapHead("dhhdhhhhdhhhhhdhhd"),
  "....kkdhhhhhhhhhhdkk....",
  "......kkkkkkkkkkkk......",
];
const wrapBody = (inner) => "..k" + inner + "k..";
const BODY_FRONT_TOP = ["....kBbbbbwwwwbbbbBk....", "...kBBbbbbbwwbbbbbBBk..."];
const BODY_BACK_TOP = ["....kBbbbbBBBBbbbbBk....", "...kBBbbbbbbbbbbbbBBk..."];
const BODY = [
  wrapBody("BBLLbbbbbbbbbbbbBB"),
  wrapBody("BBkLbbbbbbbbbbbkBB"),
  wrapBody("BBkbbbbbbbbbbbbkBB"),
  wrapBody("BBkbbbbbbbbbbbbkBB"),
];
// 서 있기: 팔 아래 손, 바지, 다리 둘, 신발
const LOWER_STAND = [
  wrapBody("sskBbbbbbbbbbbBkss"),
  wrapBody("sskBBBBBBBBBBBBkss"),
  "..kkkkppppppppppppkkkk..",
  ".....kpppppkkpppppk.....",
  ".....kpppPk..kPpppk.....",
  ".....kppppk..kppppk.....",
  ".....kooook..kooook.....",
  "....kOooook..kooooOk....",
  "...zzkkkkkkzzkkkkkkzz...",
];
// 걷기 A: 오른쪽 손이 위(뒤로), 왼쪽 손이 아래(앞으로), 오른쪽 다리를 든다
const LOWER_WALK_A = [
  wrapBody("BBkbbbbbbbbbbbbkss"),
  wrapBody("BBkBbbbbbbbbbbBkss"),
  "..ksskBBBBBBBBBBBBkkkk..",
  "..ksskppppppppppppk.....",
  "..kkkkpppppkkpppppk.....",
  ".....kpppPk..kPpppk.....",
  ".....kppppk..kooook.....",
  ".....kooook..kooooOk....",
  "....kOooook..kkkkkkk....",
  "...zzkkkkkkzzzzzzzzz....",
];
const mirror = (rows) => rows.map((r) => [...r].reverse().join(""));

function person(head, bodyTop, lower) {
  return [...head, ...bodyTop, ...BODY, ...lower];
}
// 걷기 A의 손 위치에 맞게 몸 마지막 줄(손 줄)을 바꾼다
function walkRows(head, bodyTop, lower) {
  const rows = person(head, bodyTop, LOWER_STAND);
  // 몸 위 4줄 중 마지막 줄(인덱스 22)을 걷기 동작으로
  const top = rows.slice(0, 22);
  return [...top, ...lower];
}

const CHAR_LEGEND = (clothes) => ({
  k: "ink",
  h: "hair",
  H: "hairLight",
  d: "hairDark",
  s: "skin",
  S: "skinShade",
  c: "cheek",
  m: "mouth",
  w: "cream",
  b: clothes[0],
  B: clothes[1],
  L: clothes[2],
  p: "pants",
  P: "pantsDark",
  o: "woodDark",
  O: "wood",
  z: "shadow",
});
const SKY = ["sky", "skyDark", "skyLight"];
const SUN = ["sunset", "sunsetDark", "sunsetLight"];

function check(rows, h = 32) {
  if (rows.length !== h) throw new Error(`줄 수 ${rows.length} ≠ ${h}`);
  return rows;
}
const playerFront = check(person(FACE, BODY_FRONT_TOP, LOWER_STAND));
const walkA = check(walkRows(FACE, BODY_FRONT_TOP, LOWER_WALK_A));
const mirrorLower = (rows) => [...rows.slice(0, 22), ...mirror(rows.slice(22))];
const walkB = mirrorLower(walkA);
const playerBack = check(person(BACK_HEAD, BODY_BACK_TOP, LOWER_STAND));
const backA = check(walkRows(BACK_HEAD, BODY_BACK_TOP, LOWER_WALK_A));
const backB = mirrorLower(backA);

// NPC: 주황 옷 + 어깨까지 내려오는 옆머리
function patch(rows, y, x, str) {
  const r = rows[y];
  rows[y] = r.slice(0, x) + str + r.slice(x + str.length);
}
const npc = [...playerFront];
patch(npc, 15, 2, "khk");
patch(npc, 15, 19, "khk");
patch(npc, 16, 2, "khhk");
patch(npc, 16, 18, "khhk");
patch(npc, 17, 2, "khh");
patch(npc, 17, 19, "hhk");
patch(npc, 18, 2, "khh");
patch(npc, 18, 19, "hhk");
patch(npc, 19, 2, "khd");
patch(npc, 19, 19, "dhk");
patch(npc, 20, 2, "kkk");
patch(npc, 20, 19, "kkk");
// 머리핀(크림·하늘)으로 플레이어와 구분
patch(npc, 6, 15, "ww");
patch(npc, 7, 14, "wLLw");
patch(npc, 8, 15, "ww");

const sprites = {};
sprites.PLAYER = sprite(fromAscii(playerFront, CHAR_LEGEND(SKY)));
sprites.PLAYER_WALK_A = sprite(fromAscii(walkA, CHAR_LEGEND(SKY)));
sprites.PLAYER_WALK_B = sprite(fromAscii(walkB, CHAR_LEGEND(SKY)));
sprites.PLAYER_BACK = sprite(fromAscii(playerBack, CHAR_LEGEND(SKY)));
sprites.PLAYER_BACK_A = sprite(fromAscii(backA, CHAR_LEGEND(SKY)));
sprites.PLAYER_BACK_B = sprite(fromAscii(backB, CHAR_LEGEND(SKY)));
sprites.NPC = sprite(fromAscii(npc, CHAR_LEGEND(SUN)));

// ───────────────────────── 소품 (32×32) ─────────────────────────
function booth(S, D, H) {
  const c = new Canvas(32, 32);
  // 모니터
  c.fill(3, 2, 26, 17, "inkSoft");
  c.fill(3, 2, 26, 1, "inkLight");
  c.fill(4, 3, 24, 15, "ink");
  c.fill(5, 4, 22, 13, S);
  c.fill(5, 4, 22, 2, D); // 제목 막대
  c.dots([[6, 4], [8, 4], [10, 4]], "cream");
  c.fill(6, 7, 10, 1, "cream"); // 제목 글줄
  c.fill(6, 9, 5, 1, H);
  c.fill(12, 9, 7, 1, H);
  c.fill(6, 11, 6, 4, H); // 사진 칸
  c.dots([[7, 12], [8, 13], [9, 12], [10, 13]], D);
  c.fill(13, 11, 9, 1, "cream");
  c.fill(13, 13, 7, 1, H);
  c.fill(5, 16, 22, 1, D);
  // 화면 반사(오른쪽 위 사선)
  c.dots([[24, 5], [23, 6], [25, 6], [22, 7], [24, 7], [21, 8], [23, 8], [22, 9]], H);
  // 기둥
  c.fill(14, 19, 4, 3, "inkSoft");
  c.fill(14, 19, 1, 3, "inkLight");
  // 받침(나무 카운터)
  c.fill(3, 22, 26, 7, "wood");
  c.fill(3, 22, 26, 2, "woodLight");
  c.fill(3, 24, 26, 1, "woodDark");
  c.fill(3, 28, 26, 1, "woodDark");
  c.fill(13, 25, 6, 3, "ink");
  c.fill(14, 26, 4, 1, "cream");
  c.dots([[5, 26], [26, 26]], "woodLight");
  c.outline("ink");
  c.groundShadow(16, 30.5, 14, 1.6);
  return c;
}
sprites.BOOTH_WORK = sprite(booth("sky", "skyDark", "skyLight"));
sprites.BOOTH_METRIC = sprite(booth("sunset", "sunsetDark", "sunsetLight"));
sprites.BOOTH_SIDE = sprite(booth("grass", "grassDark", "grassLight"));

// 성과 표식: 별(20×20)
{
  const c = new Canvas(20, 20);
  const cx = 10,
    cy = 10.6,
    R = 8.9,
    r = 3.9;
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r : R;
    pts.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]);
  }
  const inside = (x, y) => {
    let inn = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i];
      const [xj, yj] = pts[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inn = !inn;
    }
    return inn;
  };
  for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) if (inside(x + 0.5, y + 0.5)) c.set(x, y, "sunset");
  const solid = (x, y) => c.get(x, y) !== null;
  c.map((v, x, y) => {
    if (!v) return v;
    if (!solid(x, y + 1) || !solid(x + 1, y)) return "sunsetDark";
    if (!solid(x, y - 1) || !solid(x - 1, y)) return "sunsetLight";
    return v;
  });
  c.dots([[8, 7], [9, 7], [8, 8]], "cream");
  c.outline("ink");
  sprites.METRIC_STAR = sprite(c);
}

// 안내판
{
  const c = new Canvas(32, 32);
  c.fill(14, 18, 4, 10, "wood");
  c.fill(14, 18, 1, 10, "woodLight");
  c.fill(17, 18, 1, 10, "woodDark");
  c.fill(2, 3, 28, 15, "wood");
  c.fill(2, 3, 28, 1, "woodLight");
  c.fill(2, 3, 1, 15, "woodLight");
  c.fill(2, 17, 28, 1, "woodDark");
  c.fill(4, 5, 24, 11, "sand");
  c.fill(4, 5, 24, 1, "sandLight");
  c.fill(4, 15, 24, 1, "sandDark");
  c.dots([[5, 6], [26, 6], [5, 14], [26, 14]], "woodDark"); // 못
  c.fill(8, 8, 6, 1, "ink");
  c.fill(15, 8, 9, 1, "ink");
  c.fill(8, 11, 4, 1, "ink");
  c.fill(13, 11, 7, 1, "ink");
  c.fill(8, 13, 9, 1, "sandDark");
  c.dots([[21, 13], [22, 13], [24, 10], [25, 10]], "sandDark"); // 나뭇결
  c.outline("ink");
  c.groundShadow(16, 30, 8, 1.6);
  sprites.SIGN = sprite(c);
}

// 이력 액자(이젤 위)
{
  const c = new Canvas(32, 32);
  const leg = (pts) => {
    for (const [x, y] of pts) {
      c.set(x, y, "wood");
      c.set(x + 1, y, "woodDark");
    }
  };
  leg([[10, 23], [10, 24], [9, 25], [9, 26], [8, 27], [8, 28]]);
  leg([[21, 23], [21, 24], [22, 25], [22, 26], [23, 27], [23, 28]]);
  c.fill(15, 23, 2, 4, "woodDark");
  c.fill(4, 2, 24, 21, "wood");
  c.fill(4, 2, 24, 1, "woodLight");
  c.fill(4, 2, 1, 21, "woodLight");
  c.fill(4, 22, 24, 1, "woodDark");
  c.fill(27, 2, 1, 21, "woodDark");
  c.fill(6, 4, 20, 17, "cream");
  c.fill(6, 20, 20, 1, "paperShade");
  c.fill(25, 4, 1, 17, "paperShade");
  c.fill(8, 6, 9, 2, "sunset"); // 제목
  c.fill(8, 10, 15, 1, "inkSoft");
  c.fill(8, 12, 12, 1, "inkSoft");
  c.fill(8, 14, 14, 1, "inkSoft");
  c.fill(8, 16, 9, 1, "inkSoft");
  c.fill(8, 18, 11, 1, "paperShade");
  c.outline("ink");
  c.groundShadow(16, 30, 10, 1.5);
  sprites.FRAME = sprite(c);
}

// 우체통
{
  const c = new Canvas(32, 32);
  c.fill(14, 19, 4, 9, "wood");
  c.fill(14, 19, 1, 9, "woodLight");
  c.fill(17, 19, 1, 9, "woodDark");
  c.ellipse(15.5, 9, 11.5, 5.5, "sunset");
  c.fill(4, 9, 23, 9, "sunset");
  // 명암: 위 띠 밝게, 아래·오른쪽 어둡게
  c.map((v, x, y) => {
    if (v !== "sunset") return v;
    if (y <= 6 && x <= 22) return "sunsetLight";
    if (y >= 16 || x >= 25) return "sunsetDark";
    return v;
  });
  c.fill(6, 6, 1, 9, "sunsetLight");
  // 투입구와 편지
  c.fill(9, 11, 13, 2, "ink");
  c.fill(12, 7, 7, 5, "cream");
  c.dots([[12, 7], [18, 7], [13, 8], [17, 8], [14, 9], [16, 9], [15, 10]], "paperShade");
  c.fill(18, 8, 1, 4, "paperShade");
  // 깃발(오른쪽)
  c.fill(27, 5, 1, 9, "inkSoft");
  c.fill(28, 5, 3, 3, "sky");
  c.fill(28, 7, 3, 1, "skyDark");
  c.outline("ink");
  c.groundShadow(16, 30, 7, 1.5);
  sprites.MAILBOX = sprite(c);
}

// 3×5 글자(PDF)
const FONT = {
  P: ["111", "101", "111", "100", "100"],
  D: ["110", "101", "101", "101", "110"],
  F: ["111", "100", "110", "100", "100"],
};
function text(c, s, x, y, col) {
  [...s].forEach((ch, i) => FONT[ch].forEach((row, j) => [...row].forEach((b, k) => b === "1" && c.set(x + i * 4 + k, y + j, col))));
}

// PDF 게시판
{
  const c = new Canvas(32, 32);
  c.fill(6, 21, 3, 7, "wood");
  c.fill(23, 21, 3, 7, "wood");
  c.fill(8, 21, 1, 7, "woodDark");
  c.fill(25, 21, 1, 7, "woodDark");
  c.fill(2, 2, 28, 20, "wood");
  c.fill(2, 2, 28, 1, "woodLight");
  c.fill(2, 2, 1, 20, "woodLight");
  c.fill(2, 21, 28, 1, "woodDark");
  c.fill(29, 2, 1, 20, "woodDark");
  c.fill(4, 4, 24, 16, "woodLight"); // 판
  c.fill(4, 4, 24, 1, "wood");
  c.fill(4, 4, 1, 16, "wood");
  // 종이
  c.fill(9, 5, 14, 14, "cream");
  c.fill(9, 18, 14, 1, "paperShade");
  c.fill(22, 5, 1, 14, "paperShade");
  c.fill(20, 5, 3, 1, null).dots([[21, 6], [22, 6], [22, 7]], null);
  c.dots([[20, 6], [20, 7], [21, 7]], "paperShade");
  text(c, "PDF", 10, 8, "ink");
  c.fill(10, 14, 11, 1, "sunset");
  c.fill(10, 16, 8, 1, "inkSoft");
  c.fill(15, 4, 2, 2, "sunset"); // 압정
  c.set(15, 4, "sunsetLight");
  // 옆 메모지
  c.fill(24, 8, 3, 4, "ice");
  c.fill(5, 11, 3, 4, "sand");
  c.outline("ink");
  c.groundShadow(16, 30, 12, 1.5);
  sprites.BOARD = sprite(c);
}

// 텍스트 버전 문
{
  const c = new Canvas(32, 32);
  c.fill(6, 1, 20, 28, "wood");
  c.fill(6, 1, 20, 2, "woodLight");
  c.fill(6, 1, 1, 28, "woodLight");
  c.fill(25, 1, 1, 28, "woodDark");
  c.fill(8, 3, 16, 26, "sky");
  c.fill(23, 3, 1, 26, "skyDark");
  c.fill(8, 3, 16, 1, "skyLight");
  // 아래 판
  c.fill(10, 17, 12, 9, "skyDark");
  c.fill(11, 18, 10, 7, "sky");
  c.fill(11, 18, 10, 1, "skyLight");
  c.fill(11, 18, 1, 7, "skyLight");
  // 창
  c.fill(10, 5, 12, 10, "skyDark");
  c.fill(11, 6, 10, 8, "ice");
  c.fill(15, 6, 2, 8, "skyDark");
  c.fill(11, 9, 10, 1, "skyDark");
  c.dots([[12, 7], [13, 7], [12, 8], [17, 10], [18, 10], [17, 11]], "iceLight");
  // 손잡이
  c.fill(20, 19, 2, 3, "cream");
  c.set(21, 21, "paperShade");
  c.outline("ink");
  c.groundShadow(16, 30.5, 11, 1.4);
  sprites.DOOR = sprite(c);
}

// 시작 지점(바닥 표시, 그림자 없음)
{
  const c = new Canvas(32, 32);
  c.fill(5, 4, 22, 3, "cream");
  c.fill(5, 25, 22, 3, "cream");
  c.fill(4, 5, 3, 22, "cream");
  c.fill(25, 5, 3, 22, "cream");
  c.fill(5, 27, 22, 1, "paperShade");
  c.fill(27, 5, 1, 22, "paperShade");
  c.dots([[5, 5], [26, 5], [5, 26], [26, 26]], "cream");
  // 모서리 끊어 점선 느낌
  c.fill(14, 4, 4, 3, null).fill(14, 25, 4, 3, null).fill(4, 14, 3, 4, null).fill(25, 14, 3, 4, null);
  c.ellipse(16, 16, 5, 5, "sky");
  c.ellipse(16, 16, 5, 5, "skyDark", (v, x, y) => y >= 18 || x >= 19);
  c.ellipse(16, 16, 3, 3, "sky");
  c.dots([[14, 13], [15, 13], [13, 14]], "skyLight");
  sprites.START_MARK = sprite(c);
}

// 나무
{
  const c = new Canvas(32, 32);
  // 줄기
  c.fill(13, 19, 6, 9, "wood");
  c.fill(13, 19, 2, 9, "woodLight");
  c.fill(17, 19, 2, 9, "woodDark");
  c.fill(12, 27, 8, 1, "wood");
  // 잎(원 여러 개)
  const blobs = [
    [16, 9, 10, 8],
    [9, 13, 6.5, 6],
    [23, 13, 6.5, 6],
    [16, 15, 9, 5.5],
    [12, 5, 6, 4.5],
    [20, 5, 6, 4.5],
  ];
  for (const [x, y, rx, ry] of blobs) c.ellipse(x, y, rx, ry, "leaf");
  const isLeaf = (v) => v === "leaf" || v === "leafLight" || v === "leafBright" || v === "leafShade";
  // 밝은 쪽(왼쪽 위)
  c.ellipse(12.5, 7.5, 6.5, 5, "leafLight", (v) => isLeaf(v));
  c.ellipse(7.5, 12, 3, 2.6, "leafLight", (v) => isLeaf(v));
  c.ellipse(21, 8.5, 3.5, 2.6, "leafLight", (v) => isLeaf(v));
  c.dots([[10, 5], [11, 5], [9, 6], [12, 4], [13, 4], [7, 11], [20, 7], [21, 7]], "leafBright");
  // 그늘(아래쪽 띠)
  c.map((v, x, y) => (isLeaf(v) && !isLeaf(c.get(x, y + 2)) ? "leafShade" : v));
  // 잎 덩이 경계선
  c.dots([[15, 11], [16, 12], [17, 12], [18, 11], [8, 16], [9, 17], [22, 16], [23, 17], [24, 16], [12, 15], [13, 16], [19, 14], [20, 15]], "leafShade");
  c.outline("ink");
  c.groundShadow(16, 29.5, 11, 1.8);
  sprites.TREE = sprite(c);
}

// 꽃(바닥 장식, 외곽선 없음)
{
  const c = new Canvas(32, 32);
  const flower = (x, y, petal, dark, center, stemLen) => {
    c.fill(x + 1, y + 4, 1, stemLen, "bush");
    c.set(x + 2, y + 4 + Math.floor(stemLen / 2), "grassDark");
    c.set(x + 3, y + 3 + Math.floor(stemLen / 2), "grassDark");
    c.fill(x + 1, y, 2, 1, petal);
    c.fill(x, y + 1, 4, 2, petal);
    c.fill(x + 1, y + 3, 2, 1, dark);
    c.set(x, y + 2, dark);
    c.set(x + 3, y + 2, dark);
    c.fill(x + 1, y + 1, 2, 2, center);
  };
  flower(6, 7, "pink", "pinkDark", "sunset", 4);
  flower(19, 17, "cream", "paperShade", "sunset", 4);
  flower(11, 21, "sunset", "sunsetDark", "cream", 3);
  sprites.FLOWER = sprite(c);
}

// ───────────────────────── 타일 (32×32, 이어 붙이기) ─────────────────────────
const tiles = {};
const T = () => new Canvas(32, 32, { wrap: true });

// 잔디: 풀잎 모양 몇 개 + 점
function grassTile(base, tufts, dots) {
  const c = T().fill(0, 0, 32, 32, base);
  for (const [x, y, k] of tufts) {
    if (k === 0) {
      c.dots([[x, y], [x + 2, y], [x + 1, y + 1]], "grassALight");
      c.dots([[x, y + 1], [x + 2, y + 1], [x + 1, y + 2]], "grassADark");
    } else {
      c.dots([[x, y], [x + 1, y + 1], [x + 3, y], [x + 2, y + 1]], "grassALight");
      c.dots([[x + 1, y + 2], [x + 2, y + 2]], "grassADark");
    }
  }
  c.dots(dots, "grassADeep");
  return tile(c, base);
}
tiles.grass_a = grassTile("grassA", [[4, 5, 0], [20, 9, 1], [9, 22, 1], [25, 25, 0], [14, 14, 0], [27, 2, 1]], [[14, 19], [28, 7], [2, 29], [8, 12], [19, 28]]);
tiles.grass_b = grassTile("grassA", [[12, 3, 1], [26, 16, 0], [3, 14, 0], [17, 26, 1], [21, 8, 0], [6, 25, 1]], [[8, 9], [22, 13], [29, 28], [11, 30], [15, 19]]);

// 흙길(모래 자갈)
function pathTile(base, pebbles, specks) {
  const c = T().fill(0, 0, 32, 32, base);
  for (const [x, y, big] of pebbles) {
    if (big) {
      c.fill(x, y, 3, 2, "pathDark");
      c.fill(x, y, 2, 1, "pathLight");
      c.fill(x + 1, y + 2, 2, 1, "pathDeep");
    } else {
      c.set(x, y, "pathLight");
      c.set(x + 1, y, "pathDark");
      c.set(x + 1, y + 1, "pathDeep");
    }
  }
  c.dots(specks, "pathDark");
  return tile(c, base);
}
tiles.path_a = pathTile("path", [[5, 4, 1], [21, 7, 0], [12, 15, 0], [26, 20, 1], [7, 25, 0], [17, 27, 0]], [[15, 3], [29, 12], [3, 17], [20, 22], [10, 10]]);
tiles.path_b = pathTile("path", [[16, 2, 0], [3, 9, 0], [22, 13, 1], [9, 19, 1], [27, 27, 0], [18, 23, 0]], [[8, 3], [27, 6], [14, 11], [2, 26], [23, 30]]);

// 정원(밝은 잔디 + 클로버)
function gardenTile(base, clovers, dots) {
  const c = T().fill(0, 0, 32, 32, base);
  for (const [x, y] of clovers) {
    c.dots([[x + 1, y], [x, y + 1], [x + 2, y + 1]], "gardenLight");
    c.set(x + 1, y + 1, "gardenDark");
    c.set(x + 1, y + 2, "gardenDark");
  }
  c.dots(dots, "gardenDark");
  return tile(c, base);
}
tiles.garden_a = gardenTile("garden", [[5, 6], [22, 4], [14, 18], [27, 24], [4, 26]], [[12, 10], [29, 13], [20, 29]]);
tiles.garden_b = gardenTile("garden", [[11, 3], [26, 12], [3, 15], [18, 24]], [[6, 8], [22, 20], [13, 28], [29, 29]]);

// 덤불(맵 테두리·정원 울타리): 잎 덩이 네 개, 줄마다 반 칸 어긋남
{
  const c = T().fill(0, 0, 32, 32, "bushLeafDark");
  const clump = (cx, cy) => {
    c.ellipse(cx, cy, 7.4, 6.8, "bushLeaf");
    c.ellipse(cx - 2.2, cy - 2.4, 4.6, 3.6, "bushLeafLight");
    c.dots([[Math.floor(cx) - 4, Math.floor(cy) - 4], [Math.floor(cx) - 3, Math.floor(cy) - 5], [Math.floor(cx) - 2, Math.floor(cy) - 5]], "bushLeafShine");
    c.dots([[Math.floor(cx) + 3, Math.floor(cy) + 4], [Math.floor(cx) + 4, Math.floor(cy) + 3], [Math.floor(cx) - 1, Math.floor(cy) + 5]], "bushLeafDark");
  };
  clump(6, 7);
  clump(21, 3);
  clump(29, 15);
  clump(13, 19);
  clump(26, 28);
  clump(3, 29);
  tiles.bush = tile(c, "bushLeafDark");
}

// 벽(나무 벽돌 16×8, 줄마다 반 장 어긋남, 벽돌 윗줄 하이라이트)
{
  const c = T().fill(0, 0, 32, 32, "wallBrick");
  for (let row = 0; row < 4; row++) {
    const y = row * 8;
    const off = row % 2 ? 8 : 0;
    c.fill(0, y + 7, 32, 1, "wallBrickDark"); // 가로 줄눈
    for (let b = 0; b < 2; b++) {
      const x = off + b * 16;
      c.fill(x, y, 1, 7, "wallBrickDark"); // 세로 줄눈
      c.fill(x + 1, y, 15, 1, "wallBrickLight");
      c.fill(x + 1, y + 6, 15, 1, "wallBrickAlt");
    }
  }
  c.dots([[5, 3], [22, 11], [12, 19], [28, 27]], "wallBrickAlt");
  tiles.wall = tile(c, "wallBrick");
}

// 관 바닥
const cap = (s) => s[0].toUpperCase() + s.slice(1);
// 입구·출구: 가로 나무판(높이 8)
function plankFloor(name, base, ends, knots, alt) {
  const N = `floor${cap(name)}`;
  const c = T().fill(0, 0, 32, 32, base);
  for (let row = 0; row < 4; row++) {
    const y = row * 8;
    if (row % 2 === alt) c.fill(0, y, 32, 7, `${N}B`);
    c.fill(0, y + 7, 32, 1, `${N}Line`);
    c.fill(0, y, 32, 1, `${N}Light`);
    c.fill(ends[row], y, 1, 7, `${N}Line`);
    c.set(ends[row] + 1, y, base);
  }
  // 나뭇결
  for (const [x, y, w] of knots) c.fill(x, y, w, 1, `${N}Dark`);
  return tile(c, base);
}
// 디케이비엠시: 돌 타일 16×16
function stoneFloor(name, base, specks, alt) {
  const N = `floor${cap(name)}`;
  const c = T().fill(0, 0, 32, 32, base);
  c.fill(alt ? 16 : 0, 0, 16, 16, `${N}B`).fill(alt ? 0 : 16, 16, 16, 16, `${N}B`);
  for (let i = 0; i < 2; i++) {
    c.fill(0, i * 16, 32, 1, `${N}Line`);
    c.fill(i * 16, 0, 1, 32, `${N}Line`);
    c.fill(0, i * 16 + 1, 32, 1, `${N}Light`);
    c.fill(i * 16 + 1, 0, 1, 32, `${N}Light`);
    c.fill(0, i * 16 + 15, 32, 1, `${N}Dark`);
    c.fill(i * 16 + 15, 0, 1, 32, `${N}Dark`);
  }
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) c.set(i * 16, j * 16, `${N}Line`);
  c.dots(specks, `${N}Dark`);
  return tile(c, base);
}
// 인베스티: 반짝이는 타일 16×16(사선 광택)
function glossFloor(name, base, alt) {
  const N = `floor${cap(name)}`;
  const c = T().fill(0, 0, 32, 32, base);
  c.fill(alt ? 16 : 0, 0, 16, 16, `${N}B`).fill(alt ? 0 : 16, 16, 16, 16, `${N}B`);
  for (let i = 0; i < 2; i++) {
    c.fill(0, i * 16 + 15, 32, 1, `${N}Line`);
    c.fill(i * 16 + 15, 0, 1, 32, `${N}Line`);
    c.fill(0, i * 16, 32, 1, `${N}Light`);
    c.fill(i * 16, 0, 1, 32, `${N}Light`);
  }
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 2; j++) {
      const x = i * 16;
      const y = j * 16;
      c.dots([[x + 4, y + 3], [x + 3, y + 4], [x + 5, y + 3], [x + 3, y + 5], [x + 9, y + 3], [x + 8, y + 4], [x + 3, y + 9], [x + 4, y + 8]], `${N}Light`);
      c.fill(x + 1, y + 14, 14, 1, `${N}Dark`);
      c.fill(x + 14, y + 1, 1, 13, `${N}Dark`);
    }
  return tile(c, base);
}
// 메가존클라우드: 세로 마루(폭 8)
function parquetFloor(name, base, ends, alt) {
  const N = `floor${cap(name)}`;
  const c = T().fill(0, 0, 32, 32, base);
  for (let col = 0; col < 4; col++) {
    const x = col * 8;
    if (col % 2 === alt) c.fill(x, 0, 7, 32, `${N}B`);
    c.fill(x + 7, 0, 1, 32, `${N}Line`);
    c.fill(x, 0, 1, 32, `${N}Light`);
    c.fill(x, ends[col], 7, 1, `${N}Line`);
    c.fill(x + 3, (ends[col] + 13) % 32, 1, 4, `${N}Dark`);
  }
  return tile(c, base);
}
for (const [name, ab] of Object.entries({ a: 0, b: 1 })) {
  const sfx = `_${name}`;
  tiles[`floor_entrance${sfx}`] = plankFloor(
    "entrance",
    "floorEntrance",
    ab ? [21, 5, 27, 12] : [9, 24, 3, 17],
    ab ? [[3, 3, 6], [18, 12, 5], [6, 19, 4], [24, 27, 5]] : [[13, 4, 5], [4, 11, 4], [23, 20, 6], [10, 28, 4]],
    ab,
  );
  tiles[`floor_dkbmc${sfx}`] = stoneFloor("dkbmc", "floorDkbmc", ab ? [[7, 6], [24, 10], [10, 25], [27, 21]] : [[5, 9], [21, 5], [8, 22], [26, 27]], ab);
  tiles[`floor_investi${sfx}`] = glossFloor("investi", "floorInvesti", ab);
  tiles[`floor_megazone${sfx}`] = parquetFloor("megazone", "floorMegazone", ab ? [20, 6, 27, 13] : [4, 19, 10, 25], ab);
}

// 카펫(관 안 길, y=13 위 줄 / y=14 아래 줄). 바깥쪽 가장자리 띠 + 무늬
function carpet(name, top) {
  const N = `carpet${cap(name)}`;
  const c = T().fill(0, 0, 32, 32, N);
  const yy = (y) => (top ? y : 31 - y);
  c.fill(0, yy(0), 32, 1, `${N}Edge`);
  c.fill(0, yy(1), 32, 1, `${N}Dark`);
  c.fill(0, yy(2), 32, 1, `${N}Dark`);
  c.fill(0, yy(3), 32, 1, `${N}Light`);
  for (let x = 0; x < 32; x += 4) c.set(x + 1, yy(2), `${N}Light`);
  // 마름모 무늬(8px 간격, 이음매 없음)
  for (let x = 0; x < 32; x += 16) {
    const cy = top ? 20 : 11;
    c.dots([[x + 8, cy - 2], [x + 7, cy - 1], [x + 9, cy - 1], [x + 6, cy], [x + 10, cy], [x + 7, cy + 1], [x + 9, cy + 1], [x + 8, cy + 2]], `${N}Light`);
    c.set(x + 8, cy, `${N}Dark`);
    c.dots([[x, cy], [x + 1, cy], [x - 1, cy]], `${N}Dark`);
  }
  return tile(c, N);
}
for (const hall of Object.keys(HALL_COLORS)) {
  tiles[`carpet_${hall}_top`] = carpet(hall, true);
  tiles[`carpet_${hall}_bottom`] = carpet(hall, false);
}

// ───────────────────────── 내보내기 ─────────────────────────
// 쓰인 색만 남긴다
const used = new Set();
for (const g of [sprites, tiles]) for (const s of Object.values(g)) for (const r of s.rects) used.add(r[4]);
const palette = Object.fromEntries(Object.entries(PALETTE).filter(([k]) => used.has(k)));
const alpha = Object.fromEntries(Object.entries(ALPHA).filter(([k]) => used.has(k)));

const out = { grid: 32, palette, alpha, sprites, tiles };
// 한 줄에 사각형 하나씩 보이도록 보기 좋게
const json = JSON.stringify(out, null, 2).replace(/\[\s+(-?\d+),\s+(-?\d+),\s+(\d+),\s+(\d+),\s+("[^"]+")\s+\]/g, "[$1, $2, $3, $4, $5]");
writeFileSync(join(here, "pixel-art-32.json"), json + "\n");

const counts = [...Object.entries(sprites), ...Object.entries(tiles)].map(([k, s]) => `${k} ${s.w}×${s.h} ${s.rects.length}`);
console.log(counts.join("\n"));
console.log(`팔레트 ${Object.keys(palette).length}색`);
