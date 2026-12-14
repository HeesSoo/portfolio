// @vitest-environment jsdom
// S-01 HUD 진행 표시(REQ-08): 본 것만 세고, 같은 것은 다시 세지 않는다. 총수는 JSON 개수
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import { Hud } from "@/components/world/hud";
import { WorldContext, type WorldContextValue } from "@/components/world/context";
import { createWorldStore } from "@/lib/store";
import { InputState } from "@/lib/input";
import { GameBus } from "@/lib/game-bus";
import { resume, world } from "@/lib/content";

afterEach(cleanup);

function setup() {
  const store = createWorldStore(
    world,
    resume.projects.map((p) => p.id),
  );
  const ctx: WorldContextValue = { store, input: new InputState(), bus: new GameBus(), world, resume, interact: () => {}, focusGame: () => {} };
  const utils = render(
    <WorldContext.Provider value={ctx}>
      <Hud />
    </WorldContext.Provider>,
  );
  const text = () => utils.container.textContent ?? "";
  return { store, text };
}

describe("Hud", () => {
  const total = resume.projects.length;

  it("처음에는 구역 '① 입구', 프로젝트 0/총수, 내 정보·Contact는 완료 아님", () => {
    const { text } = setup();
    expect(text()).toContain(world.zones[0].name);
    expect(text()).toContain(`프로젝트 0/${total}`);
    expect(text()).not.toContain("내 정보 ✓");
    expect(text()).not.toContain("Contact ✓");
  });

  it("본 프로젝트만 세고 같은 것은 다시 세지 않는다", () => {
    const { store, text } = setup();
    act(() => store.getState().openDialog("project", 4));
    expect(text()).toContain(`프로젝트 1/${total}`);
    act(() => store.getState().showProject(5));
    act(() => store.getState().showProject(4));
    expect(text()).toContain(`프로젝트 2/${total}`);
    act(() => store.getState().closeDialog());
    act(() => store.getState().openDialog("project", 4));
    expect(text()).toContain(`프로젝트 2/${total}`);
  });

  it("내 정보·Contact를 열면 ✓", () => {
    const { store, text } = setup();
    act(() => store.getState().openDialog("about"));
    act(() => store.getState().closeDialog());
    act(() => store.getState().openDialog("contact"));
    expect(text()).toContain("내 정보 ✓");
    expect(text()).toContain("Contact ✓");
  });

  it("텍스트 버전·PDF 링크와 도움말 버튼이 있다", () => {
    setup();
    expect(document.querySelector('a[href="/resume"]')?.textContent).toContain("텍스트 버전");
    const pdf = document.querySelector('a[href="/resume.pdf"]');
    expect(pdf?.hasAttribute("download")).toBe(true);
    expect(document.querySelector('button[aria-label="조작 도움말"]')).not.toBeNull();
  });
});
