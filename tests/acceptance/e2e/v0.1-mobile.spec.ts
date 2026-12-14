// v0.1 모바일 화면 인수 테스트 (S-09) — AC-64 ~ AC-67
// 조이스틱 끌기는 Chromium CDP 터치 이벤트로 보낸다(chromium 프로젝트에서만 돈다).
// 조이스틱 선택자 [data-testid="joystick"]는 스펙에 없어 QA가 제안한 이름이다([보고] 질문 1).
import { test, expect, type Page } from "@playwright/test";
import { world, dialog, gotoReady, pos, settle, expectDialog, prevButton, nextButton } from "./helpers";

const joystick = (page: Page) => page.locator('[data-testid="joystick"]');
const interactButton = (page: Page) => page.getByRole("button", { name: /^살펴보기/ });

/** 조이스틱 가운데를 누르고 dx만큼 끈 채로 조건이 맞을 때까지 있다가 뗀다 */
async function dragJoystickUntil(page: Page, dx: number, done: (p: { x: number; y: number }) => boolean, timeout = 30_000) {
  const box = (await joystick(page).boundingBox())!;
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: string, x: number, y: number) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y, id: 1 }] } as any);
  await touch("touchStart", cx, cy);
  for (let i = 1; i <= 5; i++) await touch("touchMove", cx + (dx * i) / 5, cy);
  try {
    await expect.poll(async () => done(await pos(page)), { timeout, intervals: [16, 16, 32] }).toBe(true);
  } finally {
    await touch("touchEnd", cx + dx, cy);
    await cdp.detach();
  }
}

async function walkToXByTouch(page: Page, min: number, max = min) {
  for (let i = 0; i < 8; i++) {
    await settle(page);
    const { x } = await pos(page);
    if (x >= min && x <= max) return;
    if (x < min) await dragJoystickUntil(page, 50, (p) => p.x >= min);
    else await dragJoystickUntil(page, -50, (p) => p.x <= max);
    await settle(page);
  }
  const { x } = await pos(page);
  expect(x >= min && x <= max, `x=${x}, 목표 ${min}~${max}`).toBe(true);
}

test.describe("S-09 모바일 세로 390×844", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test("AC-64 조이스틱 128×128px, 살펴보기 버튼 84×84px이 보인다", async ({ page }) => {
    await gotoReady(page);
    await expect(joystick(page)).toBeVisible();
    const j = (await joystick(page).boundingBox())!;
    expect([Math.round(j.width), Math.round(j.height)]).toEqual([128, 128]);
    await expect(interactButton(page)).toBeVisible();
    const b = (await interactButton(page).boundingBox())!;
    expect([Math.round(b.width), Math.round(b.height)]).toEqual([84, 84]);
  });

  test("AC-65 말풍선이 있을 때 살펴보기 버튼을 누르면 그 대상이 열린다", async ({ page }) => {
    await gotoReady(page);
    // 시작 위치 (4,13)의 대상은 NPC(내 정보)
    await interactButton(page).tap();
    await expectDialog(page, "about");
  });

  test("AC-65 조이스틱을 오른쪽으로 끌면 x가 커진다", async ({ page }) => {
    await gotoReady(page);
    const s = await pos(page);
    await dragJoystickUntil(page, 50, (p) => p.x > s.x);
  });

  test("AC-66 S-03은 높이가 화면 높이와 같고, 머리 56px, 아래 버튼 44px 이상, 본문만 스크롤된다", async ({ page }) => {
    test.setTimeout(120_000);
    await gotoReady(page);
    await walkToXByTouch(page, 25, 27); // 05 넥센타이어 앞
    await interactButton(page).tap();
    await expectDialog(page, "project");
    // 긴 08로 간다(이전/다음)
    for (let i = 0; i < 3; i++) await nextButton(page).tap();
    await expect(dialog(page)).toContainText(/08\s*\/\s*10/);
    const d = dialog(page);
    const box = (await d.boundingBox())!;
    expect(Math.round(box.height)).toBe(844);
    const info = await d.evaluate((el) => {
      const top = el.getBoundingClientRect().top;
      const scrollers = [...el.querySelectorAll<HTMLElement>("*")].filter((n) => /(auto|scroll)/.test(getComputedStyle(n).overflowY) && n.scrollHeight > n.clientHeight + 1);
      return { count: scrollers.length, headH: scrollers.length ? Math.round(scrollers[0].getBoundingClientRect().top - top) : -1 };
    });
    expect(info.count, "본문 스크롤 영역").toBeGreaterThan(0);
    expect(info.headH, "머리 높이").toBe(56);
    for (const btn of [prevButton(page), nextButton(page)]) {
      const bb = (await btn.boundingBox())!;
      expect(bb.height).toBeGreaterThanOrEqual(44);
    }
    const before = (await nextButton(page).boundingBox())!.y;
    await d.evaluate((el) => {
      [...el.querySelectorAll<HTMLElement>("*")]
        .filter((n) => /(auto|scroll)/.test(getComputedStyle(n).overflowY) && n.scrollHeight > n.clientHeight + 1)
        .forEach((n) => (n.scrollTop = n.scrollHeight));
    });
    expect(Math.round((await nextButton(page).boundingBox())!.y)).toBe(Math.round(before));
    await expect(nextButton(page)).toBeInViewport();
    expect(await page.evaluate(() => [window.scrollY, document.documentElement.scrollTop])).toEqual([0, 0]);
  });
});

test.describe("S-09 PC에는 없음", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("AC-64 1280×800에서는 조이스틱과 살펴보기 버튼이 없다", async ({ page }) => {
    await gotoReady(page);
    await expect(joystick(page)).toBeHidden();
    await expect(interactButton(page)).toBeHidden();
  });
});

test.describe("S-09 모바일 가로 844×390", () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true });

  test("AC-67 게임과 HUD가 보이고 페이지 가로 스크롤이 없다", async ({ page }) => {
    await gotoReady(page);
    await expect(world(page)).toBeVisible();
    await expect(page.locator('[data-testid="world"] canvas').first()).toBeVisible();
    await expect(page.getByRole("link", { name: "텍스트 버전", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "PDF 다운로드", exact: true })).toBeVisible();
    const { sw, cw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    expect(sw).toBeLessThanOrEqual(cw);
  });
});
