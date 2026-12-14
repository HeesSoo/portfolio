// v0.1 화면 인수 테스트 공용 도우미 (Playwright)
// 상태는 스펙 "테스트용 상태 읽기"의 data 속성으로 읽는다:
//   [data-testid="world"] data-state / data-player-x / data-player-y / data-zone / data-dialog / data-reduced-motion
import { expect, type Page, type Locator } from "@playwright/test";
import { OBJECTS, ZONES } from "../helpers/content";

export const world = (page: Page) => page.locator('[data-testid="world"]');
export const dialog = (page: Page) => page.getByRole("dialog");

export async function gotoReady(page: Page, path = "/") {
  await page.goto(path);
  await expect(world(page)).toHaveAttribute("data-state", "ready", { timeout: 30_000 });
}

export async function pos(page: Page) {
  const w = world(page);
  const x = Number(await w.getAttribute("data-player-x"));
  const y = Number(await w.getAttribute("data-player-y"));
  return { x, y };
}

export const dialogState = (page: Page) => world(page).getAttribute("data-dialog");

/** 키를 누르고 있다가 조건이 맞으면 뗀다(고정 sleep 없이 data 속성을 기다린다) */
export async function holdUntil(page: Page, key: string, done: (p: { x: number; y: number }) => boolean, timeout = 30_000) {
  await page.keyboard.down(key);
  try {
    await expect.poll(async () => done(await pos(page)), { timeout, intervals: [16, 16, 32] }).toBe(true);
  } finally {
    await page.keyboard.up(key);
  }
}

/** 키를 떼고 움직임이 멈출 때까지(두 번 연속 같은 값) 기다린다 */
export async function settle(page: Page) {
  let last = "";
  await expect
    .poll(
      async () => {
        const now = JSON.stringify(await pos(page));
        const same = now === last;
        last = now;
        return same;
      },
      { timeout: 5_000, intervals: [120] },
    )
    .toBe(true);
}

async function walkAxis(page: Page, axis: "x" | "y", min: number, max: number) {
  const [neg, posKey] = axis === "x" ? ["ArrowLeft", "ArrowRight"] : ["ArrowUp", "ArrowDown"];
  for (let i = 0; i < 8; i++) {
    await settle(page);
    const v = (await pos(page))[axis];
    if (v >= min && v <= max) return;
    if (v < min) await holdUntil(page, posKey, (p) => p[axis] >= min);
    else await holdUntil(page, neg, (p) => p[axis] <= max);
  }
  await settle(page);
  const v = (await pos(page))[axis];
  expect(v >= min && v <= max, `${axis}=${v}, 목표 ${min}~${max}`).toBe(true);
}

/** 플레이어 x를 [min, max] 안으로 옮긴다 */
export const walkToX = (page: Page, min: number, max = min) => walkAxis(page, "x", min, max);
/** 플레이어 y를 [min, max] 안으로 옮긴다 */
export const walkToY = (page: Page, min: number, max = min) => walkAxis(page, "y", min, max);

/** 말풍선 "E {label} 살펴보기" */
export const bubble = (page: Page, label: string) =>
  page.getByText(new RegExp(`E\\s*${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*살펴보기`)).first();

/** 어떤 대상의 말풍선도 보이지 않는다 */
export async function expectNoBubble(page: Page) {
  for (const o of OBJECTS) await expect(bubble(page, o.label), o.label).toBeHidden();
}

export async function interact(page: Page, key = "e") {
  await page.keyboard.press(key);
}

export async function expectDialog(page: Page, kind: string) {
  await expect(world(page)).toHaveAttribute("data-dialog", kind);
  await expect(dialog(page)).toBeVisible();
}

export async function closeWithEsc(page: Page) {
  await page.keyboard.press("Escape");
  await expect(world(page)).toHaveAttribute("data-dialog", "none");
}

/** 05 전시대 앞 (25~27, 13)으로 걸어가 프로젝트 팝업을 연다 */
export async function openProject05(page: Page) {
  await walkToX(page, 25, 27);
  await expect(bubble(page, "넥센타이어")).toBeVisible();
  await interact(page);
  await expectDialog(page, "project");
  await expect(dialog(page)).toContainText(/05\s*\/\s*10/);
}

/** 열린 프로젝트 팝업이 몇 번째(0부터)인지 읽는다. Reviewer = 9 */
export async function currentProjectIndex(page: Page) {
  const t = await dialog(page).innerText();
  if (/사이드 프로젝트/.test(t) && !/\b\d{2}\s*\/\s*10\b/.test(t)) return 9;
  const m = t.match(/\b(\d{2})\s*\/\s*10\b/);
  if (!m) throw new Error(`프로젝트 번호를 못 읽음: ${t.slice(0, 80)}`);
  return Number(m[1]) - 1;
}

export const prevButton = (page: Page) => dialog(page).getByRole("button", { name: /이전/ });
export const nextButton = (page: Page) => dialog(page).getByRole("button", { name: /다음/ });

/** 열린 프로젝트 팝업에서 이전/다음으로 idx(0~9)번째로 간다 */
export async function goToProject(page: Page, idx: number) {
  for (let i = 0; i < 12; i++) {
    const cur = await currentProjectIndex(page);
    if (cur === idx) return;
    await (cur < idx ? nextButton(page) : prevButton(page)).click();
    await expect.poll(() => currentProjectIndex(page)).not.toBe(cur);
  }
  expect(await currentProjectIndex(page)).toBe(idx);
}

export async function isDisabled(btn: Locator) {
  return btn.evaluate((el) => (el as HTMLButtonElement).disabled === true || el.getAttribute("aria-disabled") === "true");
}

/** 출구 쪽 대상 앞으로 간다 */
export async function walkToMailbox(page: Page) {
  await walkToX(page, 54, 56); // (54~56,13) → 우체통(55,10) 거리 3~3.16
  await expect(bubble(page, "Contact")).toBeVisible();
}
export async function walkToPdfBoard(page: Page) {
  await walkToX(page, 54, 56);
  await walkToY(page, 14, 15); // (55,14) → PDF 게시판(55,17) 거리 3
  await expect(bubble(page, "PDF 다운로드")).toBeVisible();
}
export async function walkToTextDoor(page: Page) {
  await walkToX(page, 57, 59);
  await walkToY(page, 14, 15); // (58,14) → 텍스트 버전 문(58,17) 거리 3
  await expect(bubble(page, "텍스트 버전")).toBeVisible();
}

/** 보이는 글자(innerText) 전체 */
export const bodyText = (page: Page) => page.locator("body").innerText();

/** 활성 요소가 게임 캔버스 또는 게임 컨테이너인가 */
export const focusIsOnGame = (page: Page) =>
  page.evaluate(() => {
    const w = document.querySelector('[data-testid="world"]');
    const a = document.activeElement;
    return !!w && !!a && (a === w || (w.contains(a) && a.tagName === "CANVAS"));
  });

/** 활성 요소가 열린 대화상자 안에 있는가 */
export const focusInDialog = (page: Page) =>
  page.evaluate(() => {
    const d = document.querySelector('[role="dialog"]');
    return !!d && d.contains(document.activeElement);
  });

/** 화면 안(viewport)에 보이는 a[href="/resume"] 개수 */
export const visibleResumeLinks = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('a[href="/resume"]')].filter((a) => {
      const r = a.getBoundingClientRect();
      const s = getComputedStyle(a);
      return r.width > 0 && r.height > 0 && r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight && s.visibility !== "hidden";
    }).length,
  );

/** 플레이어가 지나간 x를 기록하기 시작한다(AC-23: 빈칸에서는 직전 구역 유지 판단용) */
export async function startTrail(page: Page) {
  await page.evaluate(() => {
    const w = document.querySelector('[data-testid="world"]')!;
    const trail: number[] = [Number(w.getAttribute("data-player-x"))];
    (window as any).__trail = trail;
    new MutationObserver(() => {
      const x = Number(w.getAttribute("data-player-x"));
      if (trail[trail.length - 1] !== x) trail.push(x);
    }).observe(w, { attributes: true, attributeFilter: ["data-player-x"] });
  });
}

/** 기록된 x 흐름에서 지금 있어야 할 구역 id(마지막으로 구역 범위 안에 있던 곳) */
export async function expectedZone(page: Page) {
  const trail: number[] = await page.evaluate(() => (window as any).__trail);
  for (let i = trail.length - 1; i >= 0; i--) {
    const z = ZONES.find((z) => trail[i] >= z.xMin && trail[i] <= z.xMax);
    if (z) return z;
  }
  return ZONES[0];
}
