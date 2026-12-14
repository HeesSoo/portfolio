// 상태 저장소: 위치에 따른 구역·대상, 대화상자 열기 규칙(AC-44), 새로 고침하면 처음부터
import { describe, expect, it } from "vitest";
import { createWorldStore } from "@/lib/store";
import { resume, world } from "@/lib/content";

const ids = resume.projects.map((p) => p.id);

describe("createWorldStore", () => {
  it("처음 위치는 맵 시작점, 구역은 입구, 대상은 NPC", () => {
    const s = createWorldStore(world, ids).getState();
    expect(s.player).toEqual(world.map.start);
    expect(s.zoneId).toBe("entrance");
    expect(s.target?.id).toBe("npc");
    expect(s.status).toBe("loading");
    expect(s.dialog).toBeNull();
  });

  it("대화상자가 열린 동안 다른 대화상자를 열지 않는다", () => {
    const store = createWorldStore(world, ids);
    store.getState().openDialog("map");
    store.getState().openDialog("help");
    store.getState().openDialog("about");
    expect(store.getState().dialog).toBe("map");
    expect(store.getState().aboutSeen).toBe(false);
    store.getState().closeDialog();
    store.getState().openDialog("help");
    expect(store.getState().dialog).toBe("help");
  });

  it("위치가 바뀌면 구역과 대상이 따라 바뀌고, 빈칸에서는 앞 구역을 유지한다", () => {
    const store = createWorldStore(world, ids);
    store.getState().setPlayer(26, 13);
    expect(store.getState().zoneId).toBe("dkbmc");
    expect(store.getState().target?.projectId).toBe("p05");
    store.getState().setPlayer(33, 13);
    expect(store.getState().zoneId).toBe("dkbmc");
    store.getState().setPlayer(10, 13);
    expect(store.getState().target).toBeNull();
  });

  it("이전·다음은 범위 밖으로 가지 않는다", () => {
    const store = createWorldStore(world, ids);
    store.getState().openDialog("project", 0);
    store.getState().showProject(-1);
    expect(store.getState().projectIndex).toBe(0);
    store.getState().showProject(ids.length);
    expect(store.getState().projectIndex).toBe(0);
    store.getState().showProject(ids.length - 1);
    expect(store.getState().projectIndex).toBe(ids.length - 1);
  });

  it("새 저장소(새로 고침)는 진행 표시가 처음부터", () => {
    const a = createWorldStore(world, ids);
    a.getState().openDialog("project", 3);
    const b = createWorldStore(world, ids);
    expect(b.getState().seenProjects).toEqual([]);
  });
});
