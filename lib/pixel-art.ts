// 픽셀 그림(design/handoff/v0.2-art.md). 원본 32px 격자, 화면 배율 ×1.
// 값은 design/art/pixel-art-32.json(디자인 기준 데이터)을 그대로 읽는다. 손으로 옮겨 적지 않는다.
// 이 파일은 그림 JSON을 함께 불러오므로 첫 화면 코드에서 import하지 않는다(게임 청크·내 정보 팝업에서 지연으로만).
import artJson from "@/design/art/pixel-art-32.json";
import type { World } from "./world";
import { tileKind } from "./world";

export { PALETTE } from "./palette";

/** [x, y, w, h, 색(#RRGGBB), 불투명도(0~1)] — 배열 순서대로 칠한다(뒤가 위) */
export type PixelRect = readonly [number, number, number, number, string, number];
export type PixelArt = { w: number; h: number; rects: readonly PixelRect[] };

type RawArt = { w: number; h: number; rects: [number, number, number, number, string][] };
type ArtJson = { grid: number; palette: Record<string, string>; alpha: Record<string, number>; sprites: Record<string, RawArt>; tiles: Record<string, RawArt> };

const data = artJson as unknown as ArtJson;

/** 원본 격자(px) */
export const ART_GRID = data.grid;

function convert(a: RawArt): PixelArt {
  return {
    w: a.w,
    h: a.h,
    rects: a.rects.map(([x, y, w, h, name]) => {
      const color = data.palette[name];
      if (!color) throw new Error(`pixel-art: 팔레트에 없는 색 ${name}`);
      return [x, y, w, h, color, data.alpha[name] ?? 1] as const;
    }),
  };
}

const sprite = (key: string) => {
  const a = data.sprites[key];
  if (!a) throw new Error(`pixel-art: 스프라이트 ${key} 없음`);
  return convert(a);
};

export const PLAYER = sprite("PLAYER");
/** 걷기 두 동작(다리 번갈아) */
export const PLAYER_WALK_A = sprite("PLAYER_WALK_A");
export const PLAYER_WALK_B = sprite("PLAYER_WALK_B");
/** 뒤돌아 선 모습(위로 걸을 때) */
export const PLAYER_BACK = sprite("PLAYER_BACK");
export const PLAYER_BACK_A = sprite("PLAYER_BACK_A");
export const PLAYER_BACK_B = sprite("PLAYER_BACK_B");
export const NPC = sprite("NPC");
export const BOOTH_WORK = sprite("BOOTH_WORK");
export const BOOTH_METRIC = sprite("BOOTH_METRIC");
export const BOOTH_SIDE = sprite("BOOTH_SIDE");
export const METRIC_STAR = sprite("METRIC_STAR");
export const SIGN = sprite("SIGN");
export const FRAME = sprite("FRAME");
export const MAILBOX = sprite("MAILBOX");
export const BOARD = sprite("BOARD");
export const DOOR = sprite("DOOR");
export const START_MARK = sprite("START_MARK");
export const TREE = sprite("TREE");
export const FLOWER = sprite("FLOWER");

/** 타일 그림(이름 → 32×32). 이름 규칙은 tileName */
export const TILES: Readonly<Record<string, PixelArt>> = Object.fromEntries(Object.entries(data.tiles).map(([k, v]) => [k, convert(v)]));

export type ObjectArtKey = "NPC" | "SIGN" | "FRAME" | "MAILBOX" | "BOARD" | "DOOR" | "BOOTH_WORK" | "BOOTH_METRIC" | "BOOTH_SIDE";

const OBJECT_ART: Record<ObjectArtKey, PixelArt> = { NPC, SIGN, FRAME, MAILBOX, BOARD, DOOR, BOOTH_WORK, BOOTH_METRIC, BOOTH_SIDE };

/** 대상 종류 → 그림 키(인계 3장). 전시대: side → BOOTH_SIDE, metric → BOOTH_METRIC, 나머지 → BOOTH_WORK */
export function objectArtKey(kind: string, mark?: string, projectKind?: "work" | "side"): ObjectArtKey {
  switch (kind) {
    case "npc":
      return "NPC";
    case "sign":
      return "SIGN";
    case "frame":
      return "FRAME";
    case "mailbox":
      return "MAILBOX";
    case "board":
      return "BOARD";
    case "door":
      return "DOOR";
    default:
      return projectKind === "side" ? "BOOTH_SIDE" : mark === "metric" ? "BOOTH_METRIC" : "BOOTH_WORK";
  }
}

/** 대상 종류 → 그림 */
export function objectArt(kind: string, mark?: string, projectKind?: "work" | "side"): PixelArt {
  return OBJECT_ART[objectArtKey(kind, mark, projectKind)];
}

/**
 * 맵 칸 → 타일 이름(인계 4장). a·b는 (x + y) 홀수칸이 a.
 * 관 id는 lib/map-colors.ts hallAt와 같은 기준(layout.halls), exit는 entrance 타일, 관 밖은 entrance로 본다.
 */
export function tileName(world: World, x: number, y: number): string {
  const ab = (x + y) % 2 === 1 ? "a" : "b";
  const kind = tileKind(world, x, y);
  const hall = world.layout?.halls.find((h) => x >= h.x0 && x <= h.x1 && y >= h.y0 && y <= h.y1);
  const hid = !hall || hall.id === "exit" ? "entrance" : hall.id;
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
      return `floor_${hid}_${ab}`;
    case "carpet":
      return `carpet_${hid}_${y === world.layout?.path.yMin ? "top" : "bottom"}`;
    default:
      return `grass_${ab}`;
  }
}
