// @vitest-environment jsdom
// 말풍선 위치(REQ-04 + bubbleBottom): 플레이어가 대상 바로 위 칸이면 플레이어 위로 올린다.
// 대화상자를 닫고 다시 나타날 때도 같은 위치여야 한다(카메라가 멈춰 있어도).
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import { Bubble } from "@/components/world/bubble";
import { WorldContext, type WorldContextValue } from "@/components/world/context";
import { createWorldStore } from "@/lib/store";
import { InputState } from "@/lib/input";
import { GameBus } from "@/lib/game-bus";
import { resume, world } from "@/lib/content";

afterEach(cleanup);

const T = world.map.tileSize;

function setup() {
  const store = createWorldStore(
    world,
    resume.projects.map((p) => p.id),
  );
  const bus = new GameBus();
  bus.emitCamera({ scrollX: 0, scrollY: 0, width: 1280, height: 800 });
  const ctx: WorldContextValue = { store, input: new InputState(), bus, world, resume, interact: () => {}, focusGame: () => {} };
  const utils = render(
    <WorldContext.Provider value={ctx}>
      <Bubble />
    </WorldContext.Provider>,
  );
  const bubble = () => utils.container.querySelector<HTMLElement>(".bubble");
  return { store, bubble };
}

describe("말풍선 위치", () => {
  it("플레이어가 02 전시대(17,17) 바로 위 (17,16)이면 플레이어 위 6px", () => {
    const { store, bubble } = setup();
    act(() => store.getState().setPlayer(17, 16));
    expect(store.getState().target?.id).toBe("booth-p02");
    expect(bubble()?.style.top).toBe(`${16 * T - 6}px`);
  });

  it("대화상자를 닫고 말풍선이 다시 나타나도 플레이어 위 6px(카메라 그대로)", () => {
    const { store, bubble } = setup();
    act(() => store.getState().setPlayer(17, 16));
    act(() => store.getState().openDialog("project", 1));
    expect(bubble()).toBeNull();
    act(() => store.getState().closeDialog());
    expect(bubble()?.style.top).toBe(`${16 * T - 6}px`);
  });

  it("플레이어가 대상 아래 줄이면 대상 위 6px(REQ-04)", () => {
    const { store, bubble } = setup();
    act(() => store.getState().setPlayer(17, 18));
    expect(store.getState().target?.id).toBe("booth-p02");
    expect(bubble()?.style.top).toBe(`${17 * T - 6}px`);
  });
});
