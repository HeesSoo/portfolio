// v0.1 게임 규칙 순수 함수 인수 테스트 — AC-18, AC-19, AC-26, AC-60(설정 함수)
// 스펙 "테스트용 상태 읽기": 이동 판정, 대상 고르기, 진행 계산은 순수 함수로 두어 Vitest로 확인한다.
// 모듈 경로 `lib/world`와 함수 이름·인자는 스펙에 없어 QA가 제안한 것이다([보고] 질문 1).
//   canMoveTo(world, x, y): boolean          — 그 타일로 들어갈 수 있는가
//   pickTarget(world, { x, y }): object|null — 살펴볼 대상(world.objects의 원소) 또는 null
//   progressLabel(projects, seenIds): string — "프로젝트 n/총수"
//   motionSettings(reducedMotion): { walkAnimation: boolean; screenShake: boolean }
import { describe, it, expect } from "vitest";
import { canMoveTo, pickTarget, progressLabel, motionSettings } from "../../lib/world";
import { readWorld, readResume } from "./helpers/content";

describe("AC-18 이동 판정 — REQ-02", () => {
  it("AC-18 맵 테두리와 맵 밖으로는 들어가지 않는다", () => {
    const w = readWorld();
    const { width, height } = w.map;
    for (let x = -1; x <= width; x++) {
      expect(canMoveTo(w, x, 0), `(${x},0)`).toBe(false);
      expect(canMoveTo(w, x, height - 1), `(${x},${height - 1})`).toBe(false);
      expect(canMoveTo(w, x, -1), `(${x},-1)`).toBe(false);
      expect(canMoveTo(w, x, height), `(${x},${height})`).toBe(false);
    }
    for (let y = -1; y <= height; y++) {
      expect(canMoveTo(w, 0, y), `(0,${y})`).toBe(false);
      expect(canMoveTo(w, width - 1, y), `(${width - 1},${y})`).toBe(false);
      expect(canMoveTo(w, -1, y), `(-1,${y})`).toBe(false);
      expect(canMoveTo(w, width, y), `(${width},${y})`).toBe(false);
    }
  });

  it("AC-18 대상 16개가 놓인 칸으로는 들어가지 않는다", () => {
    const w = readWorld();
    for (const o of w.objects) expect(canMoveTo(w, o.x, o.y), o.id).toBe(false);
  });

  it("AC-18 시작 칸과 가운데 길(y=13~14, x=1~62)은 걸을 수 있다", () => {
    const w = readWorld();
    expect(canMoveTo(w, 4, 13)).toBe(true);
    for (let x = 1; x <= 62; x++) {
      expect(canMoveTo(w, x, 13), `(${x},13)`).toBe(true);
      expect(canMoveTo(w, x, 14), `(${x},14)`).toBe(true);
    }
  });
});

describe("AC-19 대상 고르기 — REQ-04", () => {
  const at = (x: number, y: number) => ({ x, y });

  it("AC-19 시작 (4,13)에서는 NPC(내 정보), (26,13)에서는 05 전시대", () => {
    const w = readWorld();
    expect(pickTarget(w, at(4, 13))?.id).toBe("npc");
    expect(pickTarget(w, at(26, 13))?.id).toBe("booth-p05");
  });

  it("AC-19 거리 3.5타일 안에 대상이 없으면 없음(null)", () => {
    const w = readWorld();
    expect(pickTarget(w, at(10, 13))).toBeNull();
    expect(pickTarget(w, at(40, 13))).toBeNull(); // 07(36,10)=5, 08(39,17)=4.12
  });

  it("AC-19 경계: 거리 3(0,3)·3.16(1,3)은 안, 3.61(2,3)·4(0,4)는 밖", () => {
    const base = readWorld();
    const obj = { id: "t", kind: "test", x: 30, y: 10, label: "t", opens: "help" };
    const w = { ...base, objects: [obj] };
    expect(pickTarget(w, at(30, 13))?.id).toBe("t");
    expect(pickTarget(w, at(31, 13))?.id).toBe("t");
    expect(pickTarget(w, at(32, 13))).toBeNull();
    expect(pickTarget(w, at(30, 14))).toBeNull();
  });

  it("AC-19 여럿이면 가장 가까운 하나", () => {
    const base = readWorld();
    const far = { id: "far", kind: "test", x: 30, y: 10, label: "far", opens: "help" };
    const near = { id: "near", kind: "test", x: 31, y: 12, label: "near", opens: "help" };
    const w = { ...base, objects: [far, near] };
    expect(pickTarget(w, at(31, 13))?.id).toBe("near");
  });

  it("AC-19 같은 거리면 objects 앞쪽", () => {
    const base = readWorld();
    const a = { id: "a", kind: "test", x: 30, y: 11, label: "a", opens: "help" };
    const b = { id: "b", kind: "test", x: 30, y: 15, label: "b", opens: "help" };
    expect(pickTarget({ ...base, objects: [a, b] }, at(30, 13))?.id).toBe("a");
    expect(pickTarget({ ...base, objects: [b, a] }, at(30, 13))?.id).toBe("b");
  });

  it("AC-19 경계: 대상이 하나도 없으면 없음", () => {
    expect(pickTarget({ ...readWorld(), objects: [] }, at(4, 13))).toBeNull();
  });
});

describe("AC-26 진행 표시 총수 — REQ-08", () => {
  it("AC-26 총수는 projects.length다(3개짜리 가짜 내용으로 \"0/3\")", () => {
    const fake = [{ id: "a" }, { id: "b" }, { id: "c" }];
    expect(progressLabel(fake, [])).toBe("프로젝트 0/3");
    expect(progressLabel(fake, ["b"])).toBe("프로젝트 1/3");
  });

  it("AC-26 같은 프로젝트를 다시 봐도 한 번만 센다", () => {
    const fake = [{ id: "a" }, { id: "b" }, { id: "c" }];
    expect(progressLabel(fake, ["a", "a", "a"])).toBe("프로젝트 1/3");
  });

  it("AC-26 경계: 없는 id는 세지 않고, 전부 보면 n = 총수", () => {
    const fake = [{ id: "a" }, { id: "b" }, { id: "c" }];
    expect(progressLabel(fake, ["zzz"])).toBe("프로젝트 0/3");
    expect(progressLabel(fake, ["c", "b", "a"])).toBe("프로젝트 3/3");
    expect(progressLabel([], [])).toBe("프로젝트 0/0");
  });

  it("AC-26 실제 내용으로는 \"프로젝트 0/10\"", () => {
    expect(progressLabel(readResume().projects, [])).toBe("프로젝트 0/10");
  });
});

describe("AC-60 줄인 움직임 설정 — REQ-23", () => {
  it("AC-60 reduced-motion이면 걷기 애니메이션·화면 흔들림이 꺼진다", () => {
    expect(motionSettings(true)).toMatchObject({ walkAnimation: false, screenShake: false });
  });
  it("AC-60 reduced-motion이 아니면 켜져 있다", () => {
    expect(motionSettings(false)).toMatchObject({ walkAnimation: true, screenShake: true });
  });
});
