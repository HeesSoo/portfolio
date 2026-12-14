// v0.1 맵 파일 인수 테스트 — docs/specs/v0.1-world.md "맵 배치", AC-11 ~ AC-15
// world.json의 map·zones 키 이름(width, height, tileSize, start, minimap, xMin, xMax)은
// 스펙에 적히지 않아 QA가 제안한 이름이다([보고] 질문 1). 기획이 스펙에 정하면 그 이름으로 고친다.
import { describe, it, expect } from "vitest";
import { readWorld, readResume, ZONES, OBJECTS } from "./helpers/content";

const zoneOfX = (zones: any[], x: number) => zones.find((z) => x >= z.xMin && x <= z.xMax)?.id;

describe("v0.1 맵 파일 (content/world.json)", () => {
  it("AC-11 64×28 타일, 타일 32px, 시작 (4,13), 미니맵 256×112 — REQ-01 / S-01", () => {
    const { map } = readWorld();
    expect(map.width).toBe(64);
    expect(map.height).toBe(28);
    expect(map.tileSize).toBe(32);
    expect(map.start).toEqual({ x: 4, y: 13 });
    expect(map.minimap).toEqual({ width: 256, height: 112 });
  });

  it("AC-11 구역 5개의 id·이름·x 범위가 스펙 표와 같고 순서도 같다 — REQ-03", () => {
    const { zones } = readWorld();
    expect(zones.map((z: any) => ({ id: z.id, name: z.name, xMin: z.xMin, xMax: z.xMax }))).toEqual(ZONES.map((z) => ({ ...z })));
  });

  it("AC-12 대상 16개의 id·좌표·opens·label이 스펙 표와 같다 — REQ-03, REQ-04", () => {
    const { objects } = readWorld();
    expect(objects).toHaveLength(16);
    expect(
      objects.map((o: any) => ({ id: o.id, x: o.x, y: o.y, opens: o.opens, label: o.label, ...(o.projectId ? { projectId: o.projectId } : {}) })),
    ).toEqual(OBJECTS.map((o) => ({ ...o })));
    for (const o of objects) expect(typeof o.kind, `${o.id}.kind`).toBe("string");
  });

  it("AC-12 projects의 id마다 전시대가 정확히 하나, 없는 projectId를 가리키는 전시대는 없다 — REQ-03", () => {
    const ids = readResume().projects.map((p: any) => p.id);
    const booths = readWorld().objects.filter((o: any) => o.opens === "project");
    for (const id of ids) expect(booths.filter((b: any) => b.projectId === id), id).toHaveLength(1);
    for (const b of booths) expect(ids, `${b.id} → ${b.projectId}`).toContain(b.projectId);
    expect(booths).toHaveLength(ids.length);
  });

  it("AC-12 경계: 대상끼리 좌표가 겹치지 않고 모두 맵 안(테두리 제외)에 있다", () => {
    const { map, objects } = readWorld();
    const keys = objects.map((o: any) => `${o.x},${o.y}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const o of objects) {
      expect(o.x > 0 && o.x < map.width - 1, `${o.id} x=${o.x}`).toBe(true);
      expect(o.y > 0 && o.y < map.height - 1, `${o.id} y=${o.y}`).toBe(true);
    }
  });

  it("AC-13 입구 대상 x ≤ 10 < work 전시대 x < 52 ≤ 출구 대상 x — REQ-03", () => {
    const o = (id: string) => readWorld().objects.find((x: any) => x.id === id);
    const entrance = ["npc", "sign", "frame"].map(o);
    const exit = ["mailbox", "pdf-board", "text-door"].map(o);
    const work = ["p01", "p02", "p03", "p04", "p05", "p06", "p07", "p08", "p09"].map((id) => o(`booth-${id}`));
    for (const e of entrance) expect(e.x).toBeLessThanOrEqual(10);
    for (const w of work) {
      expect(w.x).toBeGreaterThan(10);
      expect(w.x).toBeLessThan(52);
    }
    for (const e of exit) expect(e.x).toBeGreaterThanOrEqual(52);
  });

  it("AC-13 work 전시대 x는 no 순서로 커지고 y는 10, 17을 번갈아 쓴다(01이 10). Reviewer는 x 44~49, y 18~23 — REQ-03", () => {
    const { projects } = readResume();
    const { objects } = readWorld();
    const boothOf = (pid: string) => objects.find((x: any) => x.projectId === pid);
    const work = projects.filter((p: any) => p.kind === "work").map((p: any) => boothOf(p.id));
    for (let i = 1; i < work.length; i++) expect(work[i].x).toBeGreaterThan(work[i - 1].x);
    expect(work.map((b: any) => b.y)).toEqual([10, 17, 10, 17, 10, 17, 10, 17, 10]);
    const rv = boothOf("reviewer");
    expect(rv.x >= 44 && rv.x <= 49).toBe(true);
    expect(rv.y >= 18 && rv.y <= 23).toBe(true);
  });

  it("AC-14 프로젝트의 zone은 그 전시대 x가 들어 있는 구역 id와 같다 — REQ-03", () => {
    const { zones, objects } = readWorld();
    for (const p of readResume().projects) {
      const booth = objects.find((o: any) => o.projectId === p.id);
      expect(zoneOfX(zones, booth.x), p.id).toBe(p.zone);
    }
  });

  it("AC-15 label에 \"GitHub\"가 들어간 대상이 없다 — REQ-07", () => {
    const labels = readWorld().objects.map((o: any) => o.label);
    expect(labels.filter((l: string) => /github/i.test(l))).toEqual([]);
  });
});
