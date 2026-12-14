// @vitest-environment jsdom
// 대화상자 공통 동작(REQ-21): 첫 포커스, Tab 가두기, ESC 닫기, 닫은 뒤 포커스 복원
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Dialog } from "@/components/world/dialog";

afterEach(cleanup);

function renderDialog(onClose = vi.fn(), returnFocus = vi.fn()) {
  const utils = render(
    <Dialog kind="test" titleId="t-title" head="머리" onClose={onClose} returnFocus={returnFocus} footer={<button type="button">바닥 버튼</button>}>
      <div>
        <h2 id="t-title">제목</h2>
        <a href="/a">링크</a>
        <button type="button" style={{ display: "none" }}>
          숨은 버튼
        </button>
      </div>
    </Dialog>,
  );
  return { ...utils, onClose, returnFocus };
}

describe("Dialog", () => {
  it("role=dialog, aria-modal, aria-labelledby가 있고 처음 포커스는 닫기 버튼", () => {
    renderDialog();
    const d = screen.getByRole("dialog");
    expect(d.getAttribute("aria-modal")).toBe("true");
    expect(d.getAttribute("aria-labelledby")).toBe("t-title");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "닫기" }));
  });

  it("Tab·Shift+Tab은 대화상자 안에서 돈다(숨은 버튼은 건너뛴다)", () => {
    renderDialog();
    const close = screen.getByRole("button", { name: "닫기" });
    const link = screen.getByRole("link", { name: "링크" });
    const foot = screen.getByRole("button", { name: "바닥 버튼" });
    fireEvent.keyDown(document.activeElement!, { key: "Tab" });
    expect(document.activeElement).toBe(link);
    fireEvent.keyDown(document.activeElement!, { key: "Tab" });
    expect(document.activeElement).toBe(foot);
    fireEvent.keyDown(document.activeElement!, { key: "Tab" });
    expect(document.activeElement).toBe(close);
    fireEvent.keyDown(document.activeElement!, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(foot);
  });

  it("ESC는 onClose를 부르고, 닫히면(unmount) returnFocus를 부른다", () => {
    const { unmount, onClose, returnFocus } = renderDialog();
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(returnFocus).not.toHaveBeenCalled();
    unmount();
    expect(returnFocus).toHaveBeenCalledTimes(1);
  });

  it("닫기 버튼과 덮개를 누르면 onClose", () => {
    const { onClose, container } = renderDialog();
    fireEvent.click(screen.getByRole("button", { name: "닫기" }));
    fireEvent.click(container.ownerDocument.querySelector(".dlg-scrim")!);
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
