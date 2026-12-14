// 게임 규칙 순수 함수 (docs/specs/v0.1-world.md "맵 배치", "테스트용 상태 읽기")
// Phaser·React 없이 돌아가서 Vitest로 확인한다.

export type Point = { x: number; y: number };

export type Opens = "about" | "help" | "project" | "contact" | "pdf" | "resume";

export type WorldObject = {
  id: string;
  kind: string;
  x: number;
  y: number;
  label: string;
  opens: Opens | string;
  projectId?: string;
  mark?: string;
};

export type Zone = { id: string; name: string; xMin: number; xMax: number };

export type Rect = { x0: number; y0: number; x1: number; y1: number };
export type Span = { xMin: number; xMax: number };

export type Hall = Rect & { id: string; bottomDoor?: Span };

export type WorldLayout = {
  path: { xMin: number; xMax: number; yMin: number; yMax: number };
  gardenPath: Rect;
  halls: Hall[];
  garden: Rect & { topDoor?: Span };
  trees: [number, number][];
  flowers: [number, number][];
};

export type World = {
  map: {
    width: number;
    height: number;
    tileSize: number;
    start: Point;
    minimap: { width: number; height: number };
  };
  zones: Zone[];
  areas?: (Rect & { id: string; name: string; zone: string })[];
  objects: WorldObject[];
  layout?: WorldLayout;
};

/** 살펴보기 거리(타일). 스펙 "살펴보기 거리": 3.5타일 이하 */
export const INTERACT_RANGE = 3.5;

export type TileKind =
  | "out" // 맵 밖
  | "border" // 맵 테두리 덤불
  | "grass"
  | "path"
  | "garden"
  | "bush" // 정원 울타리
  | "floor" // 관 바닥
  | "carpet" // 관 안 길
  | "wall"; // 관 벽

const inRect = (x: number, y: number, r: Rect) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1;
const inSpan = (x: number, s?: Span) => !!s && x >= s.xMin && x <= s.xMax;

export function isOnPath(world: World, x: number, y: number) {
  const p = world.layout?.path;
  if (!p) return false;
  return y >= p.yMin && y <= p.yMax && x >= p.xMin && x <= p.xMax;
}

/** 바닥 종류. 칠하는 순서(잔디 → 길 → 정원 → 관 → 테두리)를 그대로 따른다(design/handoff/v0.1.md 3장). */
export function tileKind(world: World, x: number, y: number): TileKind {
  const { width, height } = world.map;
  if (x < 0 || y < 0 || x >= width || y >= height) return "out";
  const layout = world.layout;
  if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
    // 맵 끝에 붙은 관은 테두리 칸이 그 관의 벽이다(길이 맵 밖으로 뚫려 보이지 않게)
    return layout?.halls.some((h) => inRect(x, y, h)) ? "wall" : "border";
  }
  if (!layout) return "grass";
  let kind: TileKind = "grass";
  const onPath = isOnPath(world, x, y);
  if (onPath) kind = "path";
  if (inRect(x, y, layout.gardenPath)) kind = "path";
  const g = layout.garden;
  if (inRect(x, y, g)) {
    const edge = x === g.x0 || x === g.x1 || y === g.y1 || (y === g.y0 && !inSpan(x, g.topDoor));
    kind = edge ? "bush" : "garden";
  }
  for (const h of layout.halls) {
    if (!inRect(x, y, h)) continue;
    const edge = x === h.x0 || x === h.x1 || y === h.y0 || y === h.y1;
    kind = onPath ? "carpet" : "floor";
    const door = onPath || (y === h.y1 && inSpan(x, h.bottomDoor));
    if (edge && !door) kind = "wall";
  }
  return kind;
}

export function isTree(world: World, x: number, y: number) {
  return !!world.layout?.trees.some(([tx, ty]) => tx === x && ty === y);
}

export function objectAt(world: World, x: number, y: number) {
  return world.objects.find((o) => o.x === x && o.y === y) ?? null;
}

/** 그 타일로 들어갈 수 있는가. 막힌 칸: 맵 밖·테두리, 대상이 놓인 칸, 벽·나무·덤불 */
export function canMoveTo(world: World, x: number, y: number): boolean {
  if (!Number.isInteger(x) || !Number.isInteger(y)) return false;
  const kind = tileKind(world, x, y);
  if (kind === "out" || kind === "border" || kind === "wall" || kind === "bush") return false;
  if (objectAt(world, x, y)) return false;
  if (isTree(world, x, y)) return false;
  return true;
}

/** 살펴볼 대상: 타일 중심 사이 거리 3.5 이하 중 가장 가까운 하나. 같으면 objects 앞쪽. 없으면 null */
export function pickTarget(world: World, at: Point): WorldObject | null {
  let best: WorldObject | null = null;
  let bestD = Infinity;
  const max = INTERACT_RANGE * INTERACT_RANGE;
  for (const o of world.objects) {
    const dx = o.x - at.x;
    const dy = o.y - at.y;
    const d = dx * dx + dy * dy;
    if (d <= max && d < bestD) {
      best = o;
      bestD = d;
    }
  }
  return best;
}

/** 진행 표시 "프로젝트 n/총수". 총수는 projects.length, 같은 id·없는 id는 세지 않는다 */
export function progressLabel(projects: readonly { id: string }[], seenIds: readonly string[]): string {
  return `프로젝트 ${seenCount(projects, seenIds)}/${projects.length}`;
}

export function seenCount(projects: readonly { id: string }[], seenIds: readonly string[]) {
  const seen = new Set(seenIds);
  return projects.filter((p) => seen.has(p.id)).length;
}

/** 말풍선 아래 끝의 맵 y(px). 기본은 대상 위 6px(REQ-04).
 *  말풍선(가로 width, 세로 height)이 플레이어 칸을 덮으면 플레이어 위 6px로 올려 캐릭터를 가리지 않는다. */
export function bubbleBottom(target: Point, player: Point, tileSize: number, size: { width: number; height: number }): number {
  const T = tileSize;
  const gap = 6;
  const base = target.y * T - gap;
  if (player.y >= target.y) return base;
  const cx = target.x * T + T / 2;
  const left = cx - size.width / 2;
  const right = cx + size.width / 2;
  const top = base - size.height;
  const pl = player.x * T;
  const pr = pl + T;
  const pt = player.y * T;
  const pb = pt + T;
  const overlaps = pl < right && pr > left && pt < base && pb > top;
  return overlaps ? Math.min(base, pt - gap) : base;
}

/** 걷기 그림 한 장의 시간(ms). 칸 수가 아니라 시간으로 A·B를 번갈아 보인다 */
export const WALK_FRAME_MS = 130;

/** 걷기 그림: 걷는 중 지난 시간(ms) → "a" | "b", 멈춤이거나 줄인 움직임이면 "stand" */
export function walkPose(walkingMs: number | null, reducedMotion: boolean): "stand" | "a" | "b" {
  if (walkingMs === null || !motionSettings(reducedMotion).walkAnimation) return "stand";
  return Math.floor(Math.max(0, walkingMs) / WALK_FRAME_MS) % 2 === 0 ? "a" : "b";
}

/** 카메라 따라가기 비율을 프레임 시간에 맞춘다(60fps 기준 lerp). lerp가 1이면 바로 붙는다 */
export function followFactor(lerp: number, deltaMs: number): number {
  if (lerp >= 1) return 1;
  if (lerp <= 0) return 0;
  const frames = Math.max(0, deltaMs) / (1000 / 60);
  return 1 - Math.pow(1 - lerp, frames);
}

/** 카메라 scroll을 맵 안으로(맵이 화면보다 작으면 0) */
export function clampScroll(scroll: number, mapSize: number, viewSize: number): number {
  return Math.min(Math.max(scroll, 0), Math.max(0, mapSize - viewSize));
}

/** 두 사각형(x, y, w, h)이 겹치는가 */
export function rectsOverlap(a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }, margin = 0) {
  return a.x < b.x + b.w + margin && a.x + a.w + margin > b.x && a.y < b.y + b.h + margin && a.y + a.h + margin > b.y;
}

/** 줄인 움직임 설정(REQ-23) */
export function motionSettings(reducedMotion: boolean) {
  return {
    walkAnimation: !reducedMotion,
    screenShake: !reducedMotion,
    bubblePop: !reducedMotion,
    cameraLerp: reducedMotion ? 1 : 0.2,
  };
}

/** 지금 구역: x가 구역 범위 안이면 그 구역, 사이 빈칸이면 앞 구역을 유지한다 */
export function zoneAt(world: World, x: number, prevId: string | null): string {
  const z = world.zones.find((zone) => x >= zone.xMin && x <= zone.xMax);
  if (z) return z.id;
  return prevId ?? world.zones[0]?.id ?? "";
}

export function zoneName(world: World, id: string) {
  return world.zones.find((z) => z.id === id)?.name ?? "";
}

export type Dir = "up" | "down" | "left" | "right";
export const DIR_DELTA: Record<Dir, Point> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

/** 키 이름 → 방향(방향키·WASD) */
export function keyToDir(key: string): Dir | null {
  switch (key) {
    case "ArrowUp":
    case "w":
    case "W":
      return "up";
    case "ArrowDown":
    case "s":
    case "S":
      return "down";
    case "ArrowLeft":
    case "a":
    case "A":
      return "left";
    case "ArrowRight":
    case "d":
    case "D":
      return "right";
    default:
      return null;
  }
}

/** 조이스틱 끈 거리(px) → 방향. 가운데 dead 반경 안이면 없음 */
export function joystickDir(dx: number, dy: number, dead = 12): Dir | null {
  if (Math.hypot(dx, dy) < dead) return null;
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? "right" : "left";
  return dy > 0 ? "down" : "up";
}

/** 시작일 = period에서 처음 나오는 YYYY.MM */
export function startMonth(period: string): string | null {
  return period.match(/\d{4}\.\d{2}/)?.[0] ?? null;
}
