// @vitest-environment jsdom
// S-03 이전/다음(REQ-06, REQ-21, AC-35·42): 끝에서 비활성 버튼은 Tab 순서에서 빠지고,
// 누르던 버튼이 비활성이 되면 포커스가 반대쪽 버튼으로 옮겨 간다.
import { afterEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ProjectDialog } from "@/components/world/project-dialog";
import { focusableIn } from "@/components/world/dialog";
import { resume, world } from "@/lib/content";

afterEach(cleanup);

function Harness({ start }: { start: number }) {
  const [index, setIndex] = useState(start);
  return <ProjectDialog projects={resume.projects} index={index} seen={[]} world={world} onShow={setIndex} onClose={vi.fn()} returnFocus={vi.fn()} />;
}

const prevBtn = () => screen.getByRole("button", { name: /^이전 프로젝트/ });
const nextBtn = () => screen.getByRole("button", { name: /^다음 프로젝트/ });

describe("프로젝트 팝업 이전/다음 포커스", () => {
  it("01에서 이전은 aria-disabled이고 Tab 가두기 목록에 없다", () => {
    render(<Harness start={0} />);
    expect(prevBtn().getAttribute("aria-disabled")).toBe("true");
    expect(focusableIn(screen.getByRole("dialog"))).not.toContain(prevBtn());
    expect(focusableIn(screen.getByRole("dialog"))).toContain(nextBtn());
  });

  it("02에서 이전을 눌러 01이 되면 포커스가 다음 버튼으로 옮겨 간다", () => {
    render(<Harness start={1} />);
    prevBtn().focus();
    fireEvent.click(prevBtn());
    expect(prevBtn().getAttribute("aria-disabled")).toBe("true");
    expect(document.activeElement).toBe(nextBtn());
  });

  it("마지막 앞에서 다음을 눌러 마지막(Reviewer)이 되면 포커스가 이전 버튼으로 옮겨 간다", () => {
    const last = resume.projects.length - 1;
    render(<Harness start={last - 1} />);
    nextBtn().focus();
    fireEvent.click(nextBtn());
    expect(nextBtn().getAttribute("aria-disabled")).toBe("true");
    expect(document.activeElement).toBe(prevBtn());
  });

  it("처음 열면 포커스는 닫기 버튼(AC-41)", () => {
    render(<Harness start={0} />);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "닫기" }));
  });
});
