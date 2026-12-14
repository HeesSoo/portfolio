// v0.1 게임 월드 화면 인수 테스트 (S-01, S-08) — AC-16, 17, 20~25, 27~29, 58~63
import { test, expect } from "@playwright/test";
import {
  world,
  dialog,
  gotoReady,
  pos,
  holdUntil,
  walkToX,
  bubble,
  expectNoBubble,
  interact,
  expectDialog,
  closeWithEsc,
  openProject05,
  nextButton,
  prevButton,
  walkToMailbox,
  walkToPdfBoard,
  walkToTextDoor,
  bodyText,
  visibleResumeLinks,
  startTrail,
  expectedZone,
} from "./helpers";
import { ZONES } from "../helpers/content";

test.use({ viewport: { width: 1280, height: 800 } });

test.describe("S-01 이동·살펴보기", () => {
  test("AC-16 처음 위치는 (4,13)이고 HUD 구역 이름은 \"① 입구\"다", async ({ page }) => {
    await gotoReady(page);
    await expect(world(page)).toHaveAttribute("data-player-x", "4");
    await expect(world(page)).toHaveAttribute("data-player-y", "13");
    await expect(world(page)).toHaveAttribute("data-zone", "entrance");
    await expect(page.getByText("① 입구", { exact: true })).toBeVisible();
  });

  for (const [label, right, left, down, up] of [
    ["방향키", "ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp"],
    ["WASD", "d", "a", "s", "w"],
  ] as const) {
    test(`AC-17 ${label}: →는 x 증가, ←는 감소, ↓는 y 증가, ↑는 감소`, async ({ page }) => {
      await gotoReady(page);
      const s = await pos(page);
      await holdUntil(page, right, (p) => p.x > s.x);
      const a = await pos(page);
      await holdUntil(page, left, (p) => p.x < a.x);
      const b = await pos(page);
      await holdUntil(page, down, (p) => p.y > b.y);
      const c = await pos(page);
      await holdUntil(page, up, (p) => p.y < c.y);
    });
  }

  test("AC-20 시작 위치에서 \"E 내 정보 살펴보기\", (26,13)에서 \"E 넥센타이어 살펴보기\"", async ({ page }) => {
    await gotoReady(page);
    await expect(bubble(page, "내 정보")).toBeVisible();
    await walkToX(page, 26);
    await expect(world(page)).toHaveAttribute("data-player-y", "13");
    await expect(bubble(page, "넥센타이어")).toBeVisible();
    await expect(bubble(page, "내 정보")).toBeHidden();
  });

  for (const key of ["e", "Enter", "Space"]) {
    test(`AC-21 말풍선이 있을 때 ${key}로 그 대상을 연다`, async ({ page }) => {
      await gotoReady(page);
      await expect(bubble(page, "내 정보")).toBeVisible();
      await interact(page, key);
      await expectDialog(page, "about");
    });
  }

  test("AC-21 말풍선이 없으면 E·Enter·Space로 아무것도 열리지 않는다", async ({ page }) => {
    await gotoReady(page);
    await walkToX(page, 9, 11); // (9~11,13)은 어느 대상과도 3.5타일보다 멀다
    await expectNoBubble(page);
    for (const key of ["e", "Enter", "Space"]) {
      await interact(page, key);
      await expect(world(page)).toHaveAttribute("data-dialog", "none");
      await expect(dialog(page)).toHaveCount(0);
    }
  });

  test("AC-22 대화상자가 열린 동안 방향키·WASD를 1초 눌러도 위치가 그대로다", async ({ page }) => {
    await gotoReady(page);
    await interact(page);
    await expectDialog(page, "about");
    const before = await pos(page);
    for (const key of ["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp", "d", "a", "s", "w"]) {
      await page.keyboard.down(key);
      await page.waitForTimeout(1_000); // AC 자체가 "1초 눌러도"라서 시간을 둔다
      await page.keyboard.up(key);
      expect(await pos(page), key).toEqual(before);
    }
    await expect(world(page)).toHaveAttribute("data-dialog", "about");
  });

  test("AC-23 구역 x 범위에 들어가면 HUD 구역 이름이 바뀌고, 사이 빈칸(x=11)에서는 앞 이름을 유지한다", async ({ page }) => {
    await gotoReady(page);
    await startTrail(page);
    // 빈칸에 섰을 때 기대값은 지나온 길로 정한다(걷다 12까지 갔다 돌아왔으면 디케이비엠시관)
    for (const [min, max] of [[11, 11], [12, 14], [11, 11], [9, 10], [11, 11]] as const) {
      await walkToX(page, min, max);
      const z = await expectedZone(page);
      await expect(world(page), `x=${(await pos(page)).x}`).toHaveAttribute("data-zone", z.id);
      await expect(page.getByText(z.name, { exact: true })).toBeVisible();
      for (const other of ZONES.filter((o) => o.id !== z.id)) await expect(page.getByText(other.name, { exact: true })).toBeHidden();
    }
  });

  test("AC-23 다섯 구역을 지나면 data-zone과 HUD 이름이 차례로 바뀐다", async ({ page }) => {
    test.setTimeout(120_000);
    await gotoReady(page);
    await startTrail(page);
    for (const x of [20, 33, 38, 43, 46, 50, 51, 56]) {
      await walkToX(page, x);
      const z = await expectedZone(page);
      await expect(world(page), `x=${x}`).toHaveAttribute("data-zone", z.id);
      await expect(page.getByText(z.name, { exact: true })).toBeVisible();
    }
    expect((await expectedZone(page)).id).toBe("exit");
  });

  test("AC-24 PDF 게시판 살펴보기는 /resume.pdf 내려받기를 시작한다", async ({ page }) => {
    test.setTimeout(120_000);
    await gotoReady(page);
    await walkToPdfBoard(page);
    const download = page.waitForEvent("download");
    await interact(page);
    expect(new URL((await download).url()).pathname).toBe("/resume.pdf");
  });

  test("AC-24 텍스트 버전 문 살펴보기는 /resume로 이동한다", async ({ page }) => {
    test.setTimeout(120_000);
    await gotoReady(page);
    await walkToTextDoor(page);
    await interact(page);
    await expect(page).toHaveURL(/\/resume$/);
  });
});

test.describe("S-01 HUD·미니맵", () => {
  test("AC-25 처음 진행 표시는 내 정보(완료 아님), \"프로젝트 0/10\", Contact(완료 아님)", async ({ page }) => {
    await gotoReady(page);
    const t = await bodyText(page);
    expect(t).toMatch(/프로젝트\s*0\s*\/\s*10/);
    expect(t).toMatch(/내 정보/);
    expect(t).toMatch(/Contact/);
    expect(t).not.toMatch(/내 정보\s*✓/);
    expect(t).not.toMatch(/Contact\s*✓/);
  });

  test("AC-27 내 정보를 열면 내 정보 ✓, 본 프로젝트마다 n+1(같은 것은 다시 안 셈), 새로 고침하면 처음으로", async ({ page }) => {
    test.setTimeout(90_000);
    await gotoReady(page);
    await interact(page);
    await expectDialog(page, "about");
    await closeWithEsc(page);
    expect(await bodyText(page)).toMatch(/내 정보\s*✓/);

    await openProject05(page);
    await expect(page.locator("body")).toContainText(/프로젝트\s*1\s*\/\s*10/, { useInnerText: true });
    await nextButton(page).click(); // 06
    await expect(page.locator("body")).toContainText(/프로젝트\s*2\s*\/\s*10/, { useInnerText: true });
    await prevButton(page).click(); // 05 다시
    await expect(dialog(page)).toContainText(/05\s*\/\s*10/);
    await closeWithEsc(page);
    await interact(page); // 05 다시 열기
    await expectDialog(page, "project");
    await closeWithEsc(page);
    expect(await bodyText(page)).toMatch(/프로젝트\s*2\s*\/\s*10/);

    await page.reload();
    await expect(world(page)).toHaveAttribute("data-state", "ready", { timeout: 30_000 });
    const t = await bodyText(page);
    expect(t).toMatch(/프로젝트\s*0\s*\/\s*10/);
    expect(t).not.toMatch(/내 정보\s*✓/);
    await expect(world(page)).toHaveAttribute("data-player-x", "4");
  });

  test("AC-27 Contact를 열면 Contact ✓", async ({ page }) => {
    test.setTimeout(120_000);
    await gotoReady(page);
    await walkToMailbox(page);
    await interact(page);
    await expectDialog(page, "contact");
    await closeWithEsc(page);
    expect(await bodyText(page)).toMatch(/Contact\s*✓/);
  });

  test("AC-28 HUD 텍스트 버전·PDF 다운로드 링크, ? 버튼, 조작 안내", async ({ page }) => {
    await gotoReady(page);
    const text = page.getByRole("link", { name: "텍스트 버전", exact: true });
    await expect(text).toBeVisible();
    await expect(text).toHaveAttribute("href", "/resume");
    const pdf = page.getByRole("link", { name: "PDF 다운로드", exact: true });
    await expect(pdf).toBeVisible();
    await expect(pdf).toHaveAttribute("href", "/resume.pdf");
    await expect(pdf).toHaveAttribute("download", /.*/);
    const t = await bodyText(page);
    for (const w of ["이동", "살펴보기", "ESC"]) expect(t, w).toContain(w);
    expect(t).toMatch(/(^|[^A-Za-z])M([^A-Za-z]|$)/);
    await page.getByRole("button", { name: /도움말|\?/ }).first().click();
    await expectDialog(page, "help");
  });

  for (const width of [1280, 768]) {
    test(`AC-29 폭 ${width}px에서 미니맵은 256×112px이고 플레이어 표식이 있다`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await gotoReady(page);
      const mini = page.getByRole("button", { name: /큰 지도/ });
      await expect(mini).toBeVisible();
      const inner = await mini.evaluate((el) => ({ w: el.clientWidth, h: el.clientHeight }));
      expect(inner).toEqual({ w: 256, h: 112 });
      await expect(mini.locator('[data-testid="minimap-player"]')).toBeVisible();
    });
  }
});

test.describe("접근성·상태 (S-01, S-08)", () => {
  test("AC-58 첫 Tab은 \"텍스트 버전으로 보기\"(href /resume)에 간다", async ({ page }) => {
    await gotoReady(page);
    await page.keyboard.press("Tab");
    const focused = page.locator(":focus");
    await expect(focused).toHaveAccessibleName("텍스트 버전으로 보기");
    await expect(focused).toHaveAttribute("href", "/resume");
    await expect(focused).toBeInViewport();
  });

  test("AC-59 건너뛰기 링크·HUD 버튼의 포커스 표시는 outline 3px rgb(47, 107, 199) offset 2px", async ({ page }) => {
    await gotoReady(page);
    const ring = () =>
      page.evaluate(() => {
        const s = getComputedStyle(document.activeElement as Element);
        return { w: s.outlineWidth, c: s.outlineColor, o: s.outlineOffset, st: s.outlineStyle };
      });
    const want = { w: "3px", c: "rgb(47, 107, 199)", o: "2px", st: "solid" };
    await page.keyboard.press("Tab"); // 건너뛰기 링크
    expect(await ring()).toEqual(want);
    // HUD 텍스트 버전·PDF·? 버튼까지 Tab으로 가며 확인
    const seen = new Set<string>();
    for (let i = 0; i < 15 && seen.size < 3; i++) {
      await page.keyboard.press("Tab");
      const name = await page.evaluate(() => {
        const a = document.activeElement as HTMLElement;
        return (a.getAttribute("aria-label") || a.textContent || "").trim();
      });
      if (/^(텍스트 버전|PDF 다운로드)$|도움말/.test(name)) {
        expect(await ring(), name).toEqual(want);
        seen.add(name);
      }
    }
    expect(seen.size, "HUD 버튼 3개에 Tab으로 가지 못함").toBe(3);
  });

  test("AC-60 reduced-motion을 켜면 data-reduced-motion=\"true\"", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await gotoReady(page);
    await expect(world(page)).toHaveAttribute("data-reduced-motion", "true");
  });

  test("AC-60 reduced-motion이 아니면 data-reduced-motion=\"false\"", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await gotoReady(page);
    await expect(world(page)).toHaveAttribute("data-reduced-motion", "false");
  });

  test("AC-61 준비 전 data-state=\"loading\"이고 \"불러오는 중\"과 텍스트 버전 링크가 보이며, 준비 뒤 ready가 되고 로딩 화면이 사라진다", async ({ page }) => {
    // 상태가 바뀔 때마다 그 순간의 화면을 기록한다(고정 sleep 없이)
    await page.addInitScript(() => {
      const log: { state: string | null; loadingText: boolean; resumeLinks: number }[] = [];
      (window as any).__worldStates = log;
      const snap = () => {
        const w = document.querySelector('[data-testid="world"]');
        if (!w) return;
        const state = w.getAttribute("data-state");
        if (log.length && log[log.length - 1].state === state) return;
        const links = [...document.querySelectorAll('a[href="/resume"]')].filter((a) => {
          const r = a.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight;
        }).length;
        log.push({ state, loadingText: (document.body?.innerText ?? "").includes("불러오는 중"), resumeLinks: links });
      };
      new MutationObserver(snap).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-state"] });
      document.addEventListener("DOMContentLoaded", snap);
    });
    await gotoReady(page);
    const log = await page.evaluate(() => (window as any).__worldStates);
    const states = log.map((l: any) => l.state);
    expect(states[0]).toBe("loading");
    expect(states[states.length - 1]).toBe("ready");
    const loading = log.find((l: any) => l.state === "loading");
    expect(loading.loadingText).toBe(true);
    expect(loading.resumeLinks).toBeGreaterThan(0);
    await expect(page.getByText(/불러오는 중/)).toBeHidden();
  });

  test("AC-62 getContext가 null이면 data-state=\"error\"이고 오류 안내와 /resume 링크가 보인다", async ({ page }) => {
    await page.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = function () {
        return null;
      } as any;
    });
    await page.goto("/");
    await expect(world(page)).toHaveAttribute("data-state", "error", { timeout: 30_000 });
    await expect(page.getByText(/열 수 없/).first()).toBeVisible();
    await expect.poll(() => visibleResumeLinks(page)).toBeGreaterThan(0);
  });
});

test.describe("JS 꺼짐 (S-08)", () => {
  test.use({ javaScriptEnabled: false });

  test("AC-63 JS를 끈 /에 noscript 안내와 /resume 링크가 보인다", async ({ page, request }) => {
    const html = await (await request.get("/")).text();
    const nos = [...html.matchAll(/<noscript>([\s\S]*?)<\/noscript>/g)].map((m) => m[1]).join("\n");
    expect(nos).toMatch(/href="\/resume"/);
    await page.goto("/");
    await expect(page.getByText(/JavaScript/).first()).toBeVisible();
    // 화면 밖에 숨은 건너뛰기 링크가 아니라, 화면 안에 보이는 /resume 링크가 있어야 한다
    const links = page.locator('a[href="/resume"]');
    const vp = page.viewportSize()!;
    let shown = 0;
    for (let i = 0; i < (await links.count()); i++) {
      const b = await links.nth(i).boundingBox();
      if (b && b.width > 0 && b.height > 0 && b.x >= 0 && b.y >= 0 && b.x < vp.width && b.y < vp.height) shown++;
    }
    expect(shown).toBeGreaterThan(0);
  });
});
