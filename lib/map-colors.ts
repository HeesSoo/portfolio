// 타일 색(design/handoff/v0.1.md 3장). 게임 맵·미니맵·큰 지도가 같은 색을 쓴다.
import { tileKind, isTree, type World } from "./world";

const HALL_COLORS: Record<string, [string, string, string]> = {
  entrance: ["#D9A66B", "#D2A063", "#C99559"],
  exit: ["#D9A66B", "#D2A063", "#C99559"],
  dkbmc: ["#CFC8BA", "#C7C0B1", "#B8AE9C"],
  investi: ["#BFDCEB", "#B5D4E4", "#A6C8DB"],
  megazone: ["#E9D5C8", "#E2CCBE", "#D6BCAC"],
};

export const BUSH = "#3B6E31";
export const WALL = "#7A4E33";
export const TREE_LEAF = "#2E5A26";

function hallAt(world: World, x: number, y: number) {
  return world.layout?.halls.find((h) => x >= h.x0 && x <= h.x1 && y >= h.y0 && y <= h.y1);
}

/** 바닥 색(나무·소품 제외) */
export function tileColor(world: World, x: number, y: number): string {
  const odd = (x + y) % 2 === 1;
  switch (tileKind(world, x, y)) {
    case "out":
    case "border":
    case "bush":
      return BUSH;
    case "wall":
      return WALL;
    case "path":
      return odd ? "#E2C48A" : "#DDBD80";
    case "garden":
      return odd ? "#8CC46B" : "#84BC63";
    case "floor":
    case "carpet": {
      const h = hallAt(world, x, y);
      const c = HALL_COLORS[h?.id ?? "entrance"] ?? HALL_COLORS.entrance;
      return tileKind(world, x, y) === "carpet" ? c[2] : odd ? c[0] : c[1];
    }
    default:
      return odd ? "#6BAA4F" : "#66A34A";
  }
}

/** 미니맵·큰 지도용 색(나무는 잎 색) */
export function overviewColor(world: World, x: number, y: number): string {
  return isTree(world, x, y) ? TREE_LEAF : tileColor(world, x, y);
}

/** 2D 캔버스에 맵을 칸마다 색 사각형으로 그린다(미니맵 1칸 4px, 큰 지도 1칸 16px) */
export function drawOverview(ctx: CanvasRenderingContext2D, world: World, cell: number, objectColor: (kind: string, mark?: string, projectId?: string) => string) {
  const { width, height } = world.map;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      ctx.fillStyle = overviewColor(world, x, y);
      ctx.fillRect(x * cell, y * cell, cell, cell);
    }
  for (const o of world.objects) {
    ctx.fillStyle = objectColor(o.kind, o.mark, o.projectId);
    ctx.fillRect(o.x * cell, o.y * cell, cell, cell);
  }
}
