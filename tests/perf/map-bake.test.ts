// 경량화 기준 측정 — 시작할 때 동기로 하는 일(맵 바닥 굽기)과 장면의 오브젝트 수.
// Phaser 없이 game/start.ts create()의 순수 계산 부분만 재고, 그리기 명령 수를 센다.
// GPU·캔버스 래스터 시간은 브라우저에서만 잴 수 있다(tests/perf/baseline.md).
//
// 실행: npm test 또는 npx vitest run tests/perf(결과 표 출력 + 목표 검사)
// 경량화 개발(0f72282)이 목표를 맞춰 STRICT를 켰다(QA, tests/perf/result.md). 기본 `npm test`에서 회귀를 막는다.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { world } from "@/lib/content";
import { tileColor } from "@/lib/map-colors";
import { tileKind } from "@/lib/world";
import { FLOWER, START_MARK, TREE, objectArt, PLAYER, METRIC_STAR } from "@/lib/pixel-art";

/** 목표 검사. 경량화 뒤 늘 켠다 */
const STRICT = true;

/** 개발 목표: 맵 바닥 굽기 그리기 명령 수(타일 텍스처 24장 + 칸마다 1번 찍기 + 꽃·시작 표시) */
const TARGET_BAKE_COMMANDS = 6_000;

const { width, height, tileSize: T } = world.map;
const cells = width * height;

function report(title: string, rows: [string, string | number][]) {
  console.log([`\n[perf] ${title}`, ...rows.map(([k, v]) => `  ${k.padEnd(44)} ${v}`)].join("\n"));
}

/** v0.2 그림(design/art/pixel-art-32.json)의 타일 이름 — design/handoff/v0.2-art.md 4장 규칙 */
function tileNameV2(x: number, y: number): string {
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

describe("성능 기준: 시작할 때 맵 굽기(동기)", () => {
  it("v0.1(지금) 바닥 굽기 계산 시간과 그리기 명령 수, v0.2 그림을 칸마다 칠할 때의 예상", () => {
    // 1) 지금 코드(game/start.ts create): 칸마다 tileColor → fillStyle + fillRect
    const runs = 20;
    let commandsV1 = 0;
    const t0 = performance.now();
    for (let r = 0; r < runs; r++) {
      commandsV1 = 0;
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
          tileColor(world, x, y);
          commandsV1 += 2; // fillStyle + fillRect
        }
    }
    const tileColorMs = (performance.now() - t0) / runs;
    commandsV1 += (world.layout?.flowers.length ?? 0) * FLOWER.rects.length * 2 + START_MARK.rects.length * 2;

    // 2) v0.2 그림(32px)을 지금 방식대로 칸마다 사각형으로 칠하면
    const art = JSON.parse(readFileSync(new URL("../../design/art/pixel-art-32.json", import.meta.url), "utf8")) as {
      tiles: Record<string, { rects: unknown[] }>;
      sprites: Record<string, { w: number; h: number; rects: unknown[] }>;
    };
    let rectsNaive = 0;
    const missing = new Set<string>();
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const name = tileNameV2(x, y);
        const t = art.tiles[name];
        if (!t) missing.add(name);
        rectsNaive += t?.rects.length ?? 0;
      }
    const flowersV2 = (world.layout?.flowers.length ?? 0) * (art.sprites.FLOWER?.rects.length ?? 0);
    const startV2 = art.sprites.START_MARK?.rects.length ?? 0;
    const commandsV2Naive = (rectsNaive + flowersV2 + startV2) * 2;
    // 3) 권장 방식: 타일 이름마다 32×32 텍스처 1번(24장) + 칸마다 1번 찍기
    const tileRects = Object.values(art.tiles).reduce((a, t) => a + t.rects.length, 0);
    const commandsV2Stamp = tileRects * 2 + cells + (flowersV2 + startV2) * 2;

    // 4) 순수 JS 비용 가늠: 명령을 배열에 쌓기만 하는 데 드는 시간(Phaser Graphics도 명령을 배열에 쌓은 뒤 한 번에 그린다)
    const t1 = performance.now();
    const buf: number[] = [];
    for (let i = 0; i < commandsV2Naive; i++) buf.push(i, i, 1, 1, 0xffffff);
    const pushMs = performance.now() - t1;

    report("맵 바닥 굽기(64×28칸, 텍스처 2048×896)", [
      ["칸 수", cells],
      ["지금 tileColor 전체 1회(ms, node)", tileColorMs.toFixed(2)],
      ["지금 그리기 명령 수(fillStyle+fillRect)", commandsV1],
      ["v0.2 칸마다 칠하기 사각형 수", rectsNaive + flowersV2 + startV2],
      ["v0.2 칸마다 칠하기 그리기 명령 수", commandsV2Naive],
      ["v0.2 명령 쌓기만(ms, node)", pushMs.toFixed(1)],
      ["v0.2 타일 텍스처+찍기 방식 명령 수", commandsV2Stamp],
      ["v0.2 타일 이름 못 찾음", missing.size ? [...missing].join(", ") : "없음"],
      ["바닥 텍스처 메모리(RGBA, MB)", ((width * T * height * T * 4) / 1e6).toFixed(1)],
      ["WebGL 최대 텍스처 4096 넘음", width * T > 4096 || height * T > 4096 ? "예" : "아니오"],
    ]);
    expect(missing.size).toBe(0);
    expect(width * T).toBeLessThanOrEqual(4096);
    expect(height * T).toBeLessThanOrEqual(4096);
    // 개발 뒤: game/start.ts가 v0.2 그림(32px 타일)을 쓰면 칸마다 사각형을 칠하지 않고 타일 텍스처를 찍어 굽는다.
    // 아직 v0.1 그림이면(타일 데이터를 안 읽으면) 이 검사는 건너뛴다.
    const src = readFileSync(new URL("../../game/start.ts", import.meta.url), "utf8");
    const usesV2Tiles = /pixel-art-32|\btiles\b/.test(src);
    console.log(`  game/start.ts가 v0.2 타일을 씀: ${usesV2Tiles ? "예" : "아니오(굽기 방식 검사 건너뜀)"}`);
    // 32px 그림(도트 촘촘히)이 들어온 뒤로는 v0.2 타일을 써야 한다(옛 칸마다 칠하기로 돌아가면 실패)
    if (STRICT) expect(usesV2Tiles).toBe(true);
    if (STRICT && usesV2Tiles) {
      expect(src, "바닥은 타일 텍스처를 칸마다 찍어 굽는다(RenderTexture draw·stamp 등)").toMatch(/RenderTexture|renderTexture|\.stamp\(|\.draw\(/);
      expect(commandsV2Stamp).toBeLessThanOrEqual(TARGET_BAKE_COMMANDS);
    }
  });

  it("장면 오브젝트 수와 텍스처 수(그리기 호출 가늠)", () => {
    const trees = world.layout?.trees.length ?? 0;
    const objects = world.objects.length;
    const stars = world.objects.filter((o) => o.mark === "metric").length;
    const labels = world.zones.length;
    // 이미지: 바닥 1 + 나무 + 소품 + 별 + 플레이어 1 / 표지: 글자 + 그림자 사각형
    const images = 1 + trees + objects + stars + 1;
    const gameObjects = images + labels * 2;
    // 텍스처: map, tree, metric-star, obj-<id>(소품마다), player 6장, 표지 글자마다 캔버스 텍스처
    const textures = 3 + objects + 6 + labels;
    const rectsPerFrame = 0; // 바닥·소품은 텍스처라 프레임마다 다시 칠하지 않는다
    report("장면 구성(game/start.ts create)", [
      ["게임 오브젝트(이미지+표지)", gameObjects],
      ["이미지", images],
      ["구역 표지(Text + Rectangle)", `${labels} + ${labels}`],
      ["텍스처 수", textures],
      ["프레임마다 다시 칠하는 사각형", rectsPerFrame],
      ["v0.1 스프라이트 사각형(플레이어·나무·별)", `${PLAYER.rects.length}·${TREE.rects.length}·${METRIC_STAR.rects.length}`],
      ["소품 텍스처 크기 예(전시대)", `${objectArt("booth").w}×${objectArt("booth").h}`],
    ]);
    // 장면이 작다는 기준(회귀 방지): 오브젝트 100개 이하
    expect(gameObjects).toBeLessThanOrEqual(100);
  });
});
