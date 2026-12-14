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
  if (x === 0 || y === 0 || x === width - 1 || y === height - 1) return "border";
  const layout = world.layout;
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
