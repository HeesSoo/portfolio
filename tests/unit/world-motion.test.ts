// 움직임·말풍선·맵 벽 순수 함수(REQ-02, REQ-04, REQ-23)
import { describe, expect, it } from "vitest";
import { bubbleBottom, canMoveTo, clampScroll, followFactor, rectsOverlap, tileKind, walkPose, WALK_FRAME_MS } from "@/lib/world";
import { world } from "@/lib/content";

const T = world.map.tileSize;
const size = { width: 220, height: 48 };

describe("REQ-04 말풍선 위치(bubbleBottom)", () => {
  it("기본은 대상 위 6px", () => {
    expect(bubbleBottom({ x: 14, y: 10 }, { x: 14, y: 13 }, T, size)).toBe(10 * T - 6);
  });
  it("플레이어가 대상과 같은 줄·아래 줄이면 그대로", () => {
    expect(bubbleBottom({ x: 14, y: 10 }, { x: 15, y: 10 }, T, size)).toBe(10 * T - 6);
    expect(bubbleBottom({ x: 55, y: 17 }, { x: 55, y: 18 }, T, size)).toBe(17 * T - 6);
  });
  it("플레이어가 대상 바로 위 칸이면 플레이어 위 6px로 올린다", () => {
    expect(bubbleBottom({ x: 55, y: 17 }, { x: 55, y: 16 }, T, size)).toBe(16 * T - 6);
    expect(bubbleBottom({ x: 14, y: 10 }, { x: 15, y: 9 }, T, size)).toBe(9 * T - 6);
  });
  it("플레이어가 대상 위쪽이어도 말풍선과 겹치지 않으면 그대로", () => {
    // 가로로 멀다
    expect(bubbleBottom({ x: 14, y: 10 }, { x: 20, y: 9 }, T, size)).toBe(10 * T - 6);
    // 세로로 멀다(말풍선 높이 48px보다 위)
    expect(bubbleBottom({ x: 14, y: 10 }, { x: 14, y: 7 }, T, size)).toBe(10 * T - 6);
  });
});

describe("REQ-23 걷기 그림(walkPose)", () => {
  it("멈추면 서 있는 그림", () => {
    expect(walkPose(null, false)).toBe("stand");
  });
  it("시간에 따라 A·B를 번갈아 보인다", () => {
    expect(walkPose(0, false)).toBe("a");
    expect(walkPose(WALK_FRAME_MS - 1, false)).toBe("a");
    expect(walkPose(WALK_FRAME_MS, false)).toBe("b");
    expect(walkPose(WALK_FRAME_MS * 2, false)).toBe("a");
  });
  it("줄인 움직임이면 걷는 중에도 서 있는 그림", () => {
    expect(walkPose(WALK_FRAME_MS, true)).toBe("stand");
  });
});

describe("카메라 따라가기", () => {
  it("lerp 1(줄인 움직임)이면 바로 붙는다", () => {
    expect(followFactor(1, 16)).toBe(1);
  });
  it("60fps 한 프레임이면 lerp 그대로, 프레임이 길면 더 많이 따라간다", () => {
    expect(followFactor(0.2, 1000 / 60)).toBeCloseTo(0.2, 6);
    expect(followFactor(0.2, 2000 / 60)).toBeCloseTo(0.36, 6);
    expect(followFactor(0.2, 0)).toBe(0);
  });
  it("scroll은 맵 안으로, 맵이 화면보다 작으면 0", () => {
    expect(clampScroll(-5, 2048, 1280)).toBe(0);
    expect(clampScroll(900, 2048, 1280)).toBe(768);
    expect(clampScroll(30, 896, 1000)).toBe(0);
  });
  it("사각형 겹침(여백 포함)", () => {
    const a = { x: 0, y: 0, w: 10, h: 10 };
    expect(rectsOverlap(a, { x: 9, y: 9, w: 5, h: 5 })).toBe(true);
    expect(rectsOverlap(a, { x: 14, y: 0, w: 5, h: 5 })).toBe(false);
    expect(rectsOverlap(a, { x: 14, y: 0, w: 5, h: 5 }, 8)).toBe(true);
  });
});

describe("REQ-02 맵 양 끝 관의 벽", () => {
  it("출구관 오른쪽 벽이 닫혀 있다(가운데 길이 맵 끝까지 뚫리지 않는다)", () => {
    const right = world.map.width - 1;
    for (let y = 7; y <= 20; y++) expect(tileKind(world, right, y), `(${right},${y})`).toBe("wall");
    expect(canMoveTo(world, right, 13)).toBe(false);
    expect(canMoveTo(world, right - 1, 13)).toBe(true);
  });
  it("입구관 왼쪽 벽도 닫혀 있다", () => {
    for (let y = 7; y <= 20; y++) expect(tileKind(world, 0, y), `(0,${y})`).toBe("wall");
    expect(canMoveTo(world, 1, 13)).toBe(true);
  });
  it("관 밖의 맵 테두리는 그대로 테두리", () => {
    expect(tileKind(world, 0, 3)).toBe("border");
    expect(tileKind(world, world.map.width - 1, 24)).toBe("border");
  });
});
