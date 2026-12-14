// v0.2 픽셀아트(design/handoff/v0.2-art.md): 게임·SVG가 쓰는 그림이 design/art/pixel-art-32.json과 같은 값인지,
// 타일 이름·소품 그림 매핑이 인계 3·4장 규칙과 같은지.
// 미리보기(design/art/render-preview.mjs)도 같은 JSON을 읽으므로, 여기서 JSON과 같으면 미리보기와 같은 그림이다.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as Art from "@/lib/pixel-art";
import { PALETTE } from "@/lib/palette";
import { resume, world } from "@/lib/content";

type Raw = { w: number; h: number; rects: [number, number, number, number, string][] };
const json = JSON.parse(readFileSync(new URL("../../design/art/pixel-art-32.json", import.meta.url), "utf8")) as {
  grid: number;
  palette: Record<string, string>;
  alpha: Record<string, number>;
  sprites: Record<string, Raw>;
  tiles: Record<string, Raw>;
};
const expected = (a: Raw) => ({ w: a.w, h: a.h, rects: a.rects.map(([x, y, w, h, c]) => [x, y, w, h, json.palette[c], json.alpha[c] ?? 1]) });
const kinds = Object.fromEntries(resume.projects.map((p) => [p.id, p.kind])) as Record<string, "work" | "side">;

describe("v0.2 픽셀아트 데이터", () => {
  it("격자는 32px", () => {
    expect(Art.ART_GRID).toBe(32);
  });

  it("스프라이트 19개가 JSON 값 그대로(색 이름 → 팔레트, 그림자만 알파 0.25)", () => {
    const names = Object.keys(json.sprites);
    expect(names).toHaveLength(19);
    for (const n of names) expect((Art as unknown as Record<string, Art.PixelArt>)[n], n).toEqual(expected(json.sprites[n]));
    const alphas = new Set(Object.values(Art.NPC.rects).map((r) => r[5]));
    expect([...alphas].sort()).toEqual([0.25, 1]);
  });

  it("타일 24개가 JSON 값 그대로, 모두 32×32", () => {
    expect(Object.keys(Art.TILES)).toHaveLength(24);
    for (const [n, t] of Object.entries(json.tiles)) {
      expect(Art.TILES[n], n).toEqual(expected(t));
      expect([t.w, t.h]).toEqual([32, 32]);
    }
  });

  it("크기: 플레이어·NPC 24×32, 소품 32×32, 성과 표식 20×20", () => {
    for (const a of [Art.PLAYER, Art.PLAYER_WALK_A, Art.PLAYER_WALK_B, Art.PLAYER_BACK, Art.PLAYER_BACK_A, Art.PLAYER_BACK_B, Art.NPC]) expect([a.w, a.h]).toEqual([24, 32]);
    for (const a of [Art.BOOTH_WORK, Art.BOOTH_METRIC, Art.BOOTH_SIDE, Art.SIGN, Art.FRAME, Art.MAILBOX, Art.BOARD, Art.DOOR, Art.START_MARK, Art.TREE, Art.FLOWER])
      expect([a.w, a.h]).toEqual([32, 32]);
    expect([Art.METRIC_STAR.w, Art.METRIC_STAR.h]).toEqual([20, 20]);
  });

  it("UI 팔레트(미니맵·큰 지도) 12색은 그림 팔레트와 같은 값", () => {
    for (const [k, v] of Object.entries(PALETTE)) expect(json.palette[k], k).toBe(v);
  });
});

describe("소품 그림 매핑(인계 3장)", () => {
  it("전시대: side → BOOTH_SIDE, metric → BOOTH_METRIC, 나머지 → BOOTH_WORK", () => {
    const keyOf = (id: string) => {
      const o = world.objects.find((x) => x.id === id)!;
      return Art.objectArtKey(o.kind, o.mark, o.projectId ? kinds[o.projectId] : undefined);
    };
    expect(keyOf("booth-reviewer")).toBe("BOOTH_SIDE");
    expect(keyOf("booth-p08")).toBe("BOOTH_METRIC");
    expect(keyOf("booth-p01")).toBe("BOOTH_WORK");
    expect(keyOf("npc")).toBe("NPC");
    expect(keyOf("sign")).toBe("SIGN");
    expect(keyOf("frame")).toBe("FRAME");
    expect(keyOf("mailbox")).toBe("MAILBOX");
    expect(keyOf("pdf-board")).toBe("BOARD");
    expect(keyOf("text-door")).toBe("DOOR");
    expect(Art.objectArt("booth", "metric")).toBe(Art.BOOTH_METRIC);
  });
});

describe("타일 매핑(인계 4장)", () => {
  it("맵 모든 칸이 있는 타일 이름으로 이어진다", () => {
    const used = new Set<string>();
    for (let y = 0; y < world.map.height; y++)
      for (let x = 0; x < world.map.width; x++) {
        const n = Art.tileName(world, x, y);
        expect(Art.TILES[n], `${x},${y} → ${n}`).toBeTruthy();
        used.add(n);
      }
    expect(used.size).toBeGreaterThanOrEqual(20);
  });

  it("a·b는 (x+y) 홀수칸이 a, 카펫은 길 위 줄(13) top·아래 줄(14) bottom, exit는 entrance 타일, 맵 끝 관 칸은 벽", () => {
    expect(Art.tileName(world, 3, 4)).toBe("grass_a");
    expect(Art.tileName(world, 4, 4)).toBe("grass_b");
    expect(Art.tileName(world, 20, 13)).toBe("carpet_dkbmc_top");
    expect(Art.tileName(world, 20, 14)).toBe("carpet_dkbmc_bottom");
    expect(Art.tileName(world, 38, 13)).toBe("carpet_investi_top");
    expect(Art.tileName(world, 46, 14)).toBe("carpet_megazone_bottom");
    expect(Art.tileName(world, 56, 13)).toBe("carpet_entrance_top");
    expect(Art.tileName(world, 56, 11)).toMatch(/^floor_entrance_[ab]$/);
    expect(Art.tileName(world, 20, 11)).toBe("floor_dkbmc_a");
    expect(Art.tileName(world, 20, 7)).toBe("wall");
    expect(Art.tileName(world, 0, 13)).toBe("wall");
    expect(Art.tileName(world, 0, 2)).toBe("bush");
  });
});
