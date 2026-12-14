// @vitest-environment jsdom
// 말풍선 경량화 회귀(QA, tests/perf/result.md): 위치를 transform·ResizeObserver로 바꾼 뒤에도
// - 카메라가 움직이면 transform만 바뀌고 left·top(맵 기준)은 그대로다
// - 말풍선 크기(ResizeObserver 값)로 대각선 위에 선 플레이어도 가리지 않는다(bubbleBottom)
// - 대화상자를 닫고 다시 나타나면 지금 카메라 위치로 바로 놓인다
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import { Bubble } from "@/components/world/bubble";
import { WorldContext, type WorldContextValue } from "@/components/world/context";
import { createWorldStore } from "@/lib/store";
import { InputState } from "@/lib/input";
import { GameBus } from "@/lib/game-bus";
import { resume, world } from "@/lib/content";

const T = world.map.tileSize;
/** 말풍선 크기(가짜 ResizeObserver가 알려 줄 값). 실제 "E … 살펴보기" 말풍선 정도 */
const SIZE = { width: 180, height: 48 };

// jsdom에는 ResizeObserver가 없다. observe하면 바로 크기를 알려 주는 가짜를 둔다(브라우저도 처음 observe하면 한 번 알린다)
class FakeResizeObserver {
  static live = new Set<FakeResizeObserver>();
  constructor(private cb: ResizeObserverCallback) {}
  observe(el: Element) {
    FakeResizeObserver.live.add(this);
    const entry = {
      target: el,
      contentRect: { width: SIZE.width, height: SIZE.height } as DOMRectReadOnly,
      borderBoxSize: [{ inlineSize: SIZE.width, blockSize: SIZE.height }],
    } as unknown as ResizeObserverEntry;
    this.cb([entry], this as unknown as ResizeObserver);
  }
  unobserve() {}
  disconnect() {
    FakeResizeObserver.live.delete(this);
  }
}

const original = globalThis.ResizeObserver;
beforeEach(() => {
  globalThis.ResizeObserver = FakeResizeObserver as unknown as typeof ResizeObserver;
});
afterEach(() => {
  cleanup();
  globalThis.ResizeObserver = original;
  FakeResizeObserver.live.clear();
});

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
  return { store, bus, bubble };
}

describe("말풍선 경량화 회귀", () => {
  it("카메라가 움직이면 transform만 바뀌고 left·top은 맵 기준 그대로", () => {
    const { store, bus, bubble } = setup();
    act(() => store.getState().setPlayer(17, 18));
    expect(store.getState().target?.id).toBe("booth-p02");
    const left = bubble()!.style.left;
    const top = bubble()!.style.top;
    expect(left).toBe(`${17 * T + T / 2}px`);
    expect(top).toBe(`${17 * T - 6}px`);
    for (let i = 1; i <= 30; i++) act(() => bus.emitCamera({ scrollX: 100 + i * 3, scrollY: 40, width: 1280, height: 800 }));
    expect(bubble()!.style.left).toBe(left);
    expect(bubble()!.style.top).toBe(top);
    // 화면 위치 = 맵 위치 - 카메라 scroll, 가운데·아래 맞춤(.bubble의 CSS transform)은 유지
    expect(bubble()!.style.transform).toBe("translate(-190px, -40px) translate(-50%, -100%)");
  });

  it("플레이어가 대상 대각선 위 칸(16,16)이면 말풍선 폭(ResizeObserver 값)으로 겹침을 보고 플레이어 위 6px", () => {
    const { store, bubble } = setup();
    // 02 전시대(17,17). 플레이어가 왼쪽 위 칸에서 대상을 바라보면 폭 180px 말풍선이 플레이어 칸을 덮는다
    act(() => store.getState().setPlayer(17, 18));
    act(() => store.getState().setPlayer(16, 17));
    act(() => store.getState().setPlayer(16, 16));
    expect(store.getState().target?.id).toBe("booth-p02");
    expect(bubble()!.style.top).toBe(`${16 * T - 6}px`);
  });

  it("대화상자를 닫고 다시 나타나면 지금 카메라 위치(transform)와 크기 감시가 바로 붙는다", () => {
    const { store, bus, bubble } = setup();
    act(() => store.getState().setPlayer(17, 16));
    act(() => store.getState().openDialog("project", 1));
    expect(bubble()).toBeNull();
    // 대화상자가 열린 동안 카메라가 옮겨졌다(창 크기 변경 등)
    act(() => bus.emitCamera({ scrollX: 64, scrollY: 32, width: 1280, height: 800 }));
    act(() => store.getState().closeDialog());
    expect(bubble()!.style.top).toBe(`${16 * T - 6}px`);
    expect(bubble()!.style.transform).toBe("translate(-64px, -32px) translate(-50%, -100%)");
    expect(FakeResizeObserver.live.size).toBe(1);
  });

  it("말풍선이 사라지면 크기 감시도 끊는다(누수 없음)", () => {
    const { store } = setup();
    act(() => store.getState().setPlayer(17, 18));
    expect(FakeResizeObserver.live.size).toBe(1);
    act(() => store.getState().setPlayer(10, 13));
    expect(store.getState().target).toBeNull();
    expect(FakeResizeObserver.live.size).toBe(0);
  });
});
