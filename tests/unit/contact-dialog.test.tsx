// @vitest-environment jsdom
// S-04 주소 복사 알림(REQ-14): 성공·실패 글자가 같은 aria-live 영역에 나온다
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { COPY_DONE, COPY_FAIL, ContactDialog } from "@/components/world/contact-dialog";

afterEach(cleanup);

const EMAIL = "someone@example.com";

async function clickCopy() {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: /주소 복사/ }));
  });
}

describe("ContactDialog", () => {
  it("복사에 성공하면 복사한 주소를 넘기고 성공 알림과 '복사됨 ✓'을 보인다", async () => {
    const copy = vi.fn(async () => true);
    render(<ContactDialog email={EMAIL} place="출구" onClose={() => {}} returnFocus={() => {}} copy={copy} />);
    const live = document.querySelectorAll('[aria-live="polite"]');
    expect(live).toHaveLength(1);
    expect(live[0].textContent).toBe("");
    await clickCopy();
    expect(copy).toHaveBeenCalledWith(EMAIL);
    expect(live[0].textContent).toBe(COPY_DONE);
    expect(screen.getByRole("button", { name: "복사됨 ✓" })).toBeTruthy();
  });

  it("복사에 실패하면 직접 복사 안내를 보인다", async () => {
    render(<ContactDialog email={EMAIL} place="출구" onClose={() => {}} returnFocus={() => {}} copy={async () => false} />);
    await clickCopy();
    expect(document.querySelector('[aria-live="polite"]')!.textContent).toBe(COPY_FAIL);
    expect(screen.getByRole("button", { name: /주소 복사/ })).toBeTruthy();
  });

  it("메일 쓰기는 mailto 링크이고 전화 링크는 없다", () => {
    render(<ContactDialog email={EMAIL} place="출구" onClose={() => {}} returnFocus={() => {}} />);
    expect(screen.getByRole("link", { name: "메일 쓰기" }).getAttribute("href")).toBe(`mailto:${EMAIL}`);
    expect(document.querySelector('a[href^="tel:"]')).toBeNull();
  });
});
