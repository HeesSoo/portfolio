// v0.1 대화상자 화면 인수 테스트 (S-02 ~ S-06) — AC-30 ~ AC-45
import { test, expect, type Page } from "@playwright/test";
import {
  world,
  dialog,
  gotoReady,
  interact,
  expectDialog,
  closeWithEsc,
  openProject05,
  goToProject,
  currentProjectIndex,
  prevButton,
  nextButton,
  isDisabled,
  walkToMailbox,
  focusIsOnGame,
  focusInDialog,
  dialogState,
} from "./helpers";
import { readResume, findPlaceholders, findPhone, PROJECTS, METRIC_08, REVIEWER_LINK, EMAIL } from "../helpers/content";

test.use({ viewport: { width: 1280, height: 800 } });

const resume = () => readResume();

/** 대화상자 안 h3 등 제목 다음에 내용이 비어 있는 칸이 있으면 그 제목들을 돌려준다 */
const emptyHeadings = (page: Page) =>
  dialog(page).evaluate((d) =>
    [...d.querySelectorAll("h2, h3, h4")]
      .filter((h) => {
        const box = h.closest("section") ?? h.parentElement!;
        const rest = (box.textContent ?? "").replace(h.textContent ?? "", "").trim();
        return rest === "";
      })
      .map((h) => (h.textContent ?? "").trim()),
  );

test.describe("S-02 내 정보", () => {
  test("AC-30 이름·직무·소개 2문단·경력 3곳·기술 3그룹·학력 2줄, 원문에 없는 문구 없음", async ({ page }) => {
    const r = resume();
    await gotoReady(page);
    await interact(page);
    await expectDialog(page, "about");
    const d = dialog(page);
    await expect(d).toContainText("문희수");
    await expect(d).toContainText("Frontend Developer");
    for (const para of r.profile.intro) await expect(d).toContainText(para);
    for (const c of r.careers) {
      for (const v of [c.company, c.title, c.period, c.summary, ...(c.field ? [c.field] : [])]) await expect(d, `${c.company} ${v}`).toContainText(v);
    }
    await expect(d).toContainText("2022.02 입사");
    for (const g of r.skills) {
      await expect(d).toContainText(g.group);
      for (const it of g.items) await expect(d.getByText(it, { exact: true }).first()).toBeVisible();
    }
    for (const e of r.education) {
      await expect(d).toContainText(e.name);
      await expect(d).toContainText(e.period);
    }
    const t = await d.innerText();
    for (const banned of ["년차", "총 경력", "핵심 역량", "관심 분야"]) expect(t, banned).not.toContain(banned);
  });
});

test.describe("S-03 프로젝트", () => {
  test("AC-31 05 넥센타이어: 번호·기간·회사·직함·기술 칩 4·담당 업무 4·문제 해결 4·배운 점, 성과 카드·링크 없음", async ({ page }) => {
    const p05 = resume().projects.find((p: any) => p.id === "p05");
    await gotoReady(page);
    await openProject05(page);
    const d = dialog(page);
    await expect(d).toContainText(/05\s*\/\s*10/);
    await expect(d).toContainText("2023.11 – 2024.03");
    await expect(d).toContainText("디케이비엠시");
    await expect(d).toContainText("UI/UX팀 프론트엔드");
    expect(p05.stack).toHaveLength(4);
    for (const s of p05.stack) await expect(d.getByText(s, { exact: true }).first(), s).toBeVisible();
    expect(p05.tasks).toHaveLength(4);
    for (const task of p05.tasks) await expect(d.getByText(task, { exact: true }), task).toHaveCount(1);
    for (const title of ["실시간 알림", "공통 클래스", "상태 관리", "인터랙션"]) await expect(d.getByText(title, { exact: true }), title).toHaveCount(1);
    for (const h of p05.highlights) await expect(d).toContainText(h.body);
    await expect(d.getByText("배운 점", { exact: true })).toBeVisible();
    await expect(d).toContainText(p05.learned);
    await expect(d).not.toContainText(/성과/);
    await expect(d.getByRole("link")).toHaveCount(0);
  });

  test("AC-32 01·04·06·07에는 \"배운 점\"·문제 해결 블록 제목·빈 칸 제목이 없다", async ({ page }) => {
    await gotoReady(page);
    await openProject05(page);
    const allTitles = PROJECTS.flatMap((p) => p.highlights as readonly string[]);
    for (const idx of [0, 3, 5, 6]) {
      await goToProject(page, idx);
      const d = dialog(page);
      await expect(d.getByText("배운 점", { exact: true })).toHaveCount(0);
      await expect(d.getByText("문제 해결", { exact: true })).toHaveCount(0);
      for (const t of allTitles) await expect(d.getByText(t, { exact: true }), `${idx + 1} ${t}`).toHaveCount(0);
      expect(await emptyHeadings(page), `${idx + 1}`).toEqual([]);
    }
  });

  test("AC-33 성과 카드는 08에만 있고 \"약 12초\"와 \"3~5초\"가 보인다", async ({ page }) => {
    test.setTimeout(90_000);
    await gotoReady(page);
    await openProject05(page);
    for (let idx = 0; idx < 10; idx++) {
      await goToProject(page, idx);
      const d = dialog(page);
      if (idx === 7) {
        await expect(d.getByText(METRIC_08.before).first()).toBeVisible();
        await expect(d.getByText(METRIC_08.after).first()).toBeVisible();
        await expect(d).toContainText(METRIC_08.label);
      } else {
        await expect(d, `${idx + 1}`).not.toContainText("약 12초");
        await expect(d, `${idx + 1}`).not.toContainText(METRIC_08.label);
      }
    }
  });

  test("AC-34 Reviewer: \"사이드 프로젝트\", 요약 문장, 링크(새 탭, noopener). 링크는 Reviewer에만", async ({ page }) => {
    test.setTimeout(90_000);
    const rv = resume().projects.find((p: any) => p.id === "reviewer");
    await gotoReady(page);
    await openProject05(page);
    await goToProject(page, 9);
    const d = dialog(page);
    await expect(d).toContainText("사이드 프로젝트");
    await expect(d).not.toContainText(/\b\d{2}\s*\/\s*10\b/);
    await expect(d).toContainText(rv.summary);
    const link = d.getByRole("link", { name: new RegExp(REVIEWER_LINK.label.replace(/[./]/g, "\\$&")) });
    await expect(link).toHaveAttribute("href", REVIEWER_LINK.url);
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", /noopener/);
    for (let idx = 8; idx >= 0; idx--) {
      await goToProject(page, idx);
      await expect(dialog(page).locator('a[href*="github.com"]'), `${idx + 1}`).toHaveCount(0);
    }
  });

  test("AC-35 이전/다음은 projects 순서를 따르고, 01에서 이전·Reviewer에서 다음은 비활성", async ({ page }) => {
    test.setTimeout(90_000);
    await gotoReady(page);
    await openProject05(page);
    await nextButton(page).click();
    await expect(dialog(page)).toContainText(/06\s*\/\s*10/);
    await prevButton(page).click();
    await expect(dialog(page)).toContainText(/05\s*\/\s*10/);
    // 차례대로 다음을 누르면 projects 순서(title)대로 보인다
    const titles = resume().projects.map((p: any) => p.title);
    await goToProject(page, 0);
    expect(await isDisabled(prevButton(page))).toBe(true);
    for (let idx = 0; idx < 10; idx++) {
      expect(await currentProjectIndex(page)).toBe(idx);
      await expect(dialog(page)).toContainText(titles[idx]);
      if (idx < 9) {
        expect(await isDisabled(nextButton(page)), `${idx + 1} 다음`).toBe(false);
        await nextButton(page).click();
      }
    }
    expect(await isDisabled(nextButton(page))).toBe(true);
    expect(await isDisabled(prevButton(page))).toBe(false);
  });

  test("AC-36 PC에서 폭 880px, 08 본문을 끝까지 스크롤해도 머리(닫기)와 바닥(이전/다음)이 보인다", async ({ page }) => {
    await gotoReady(page);
    await openProject05(page);
    await goToProject(page, 7);
    const d = dialog(page);
    const box = (await d.boundingBox())!;
    expect(Math.round(box.width)).toBe(880);
    const close = d.getByRole("button", { name: "닫기" }).first();
    const before = { close: (await close.boundingBox())!, prev: (await prevButton(page).boundingBox())!, next: (await nextButton(page).boundingBox())! };
    const scrolled = await d.evaluate((el) => {
      const scrollers = [...el.querySelectorAll<HTMLElement>("*")].filter((n) => {
        const s = getComputedStyle(n);
        return /(auto|scroll)/.test(s.overflowY) && n.scrollHeight > n.clientHeight + 1;
      });
      scrollers.forEach((n) => (n.scrollTop = n.scrollHeight));
      return scrollers.length;
    });
    expect(scrolled, "08 본문이 스크롤 영역 안에 있어야 한다").toBeGreaterThan(0);
    for (const [name, loc, b] of [
      ["닫기", close, before.close],
      ["이전", prevButton(page), before.prev],
      ["다음", nextButton(page), before.next],
    ] as const) {
      await expect(loc, name).toBeInViewport();
      const now = (await loc.boundingBox())!;
      expect(Math.round(now.y), `${name} 위치가 그대로`).toBe(Math.round(b.y));
    }
    await expect(d).toBeInViewport();
  });
});

test.describe("S-04 Contact", () => {
  test("AC-37 이메일·메일 쓰기·주소 복사(클립보드·aria-live), 블로그·LinkedIn·GitHub·전화 줄 없음", async ({ page, context }) => {
    test.setTimeout(120_000);
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await gotoReady(page);
    await walkToMailbox(page);
    await interact(page);
    await expectDialog(page, "contact");
    const d = dialog(page);
    await expect(d).toContainText(EMAIL);
    await expect(d.getByRole("link", { name: "메일 쓰기" })).toHaveAttribute("href", `mailto:${EMAIL}`);
    const live = d.locator('[aria-live="polite"]');
    await expect(live).toHaveCount(1);
    await d.getByRole("button", { name: /주소 복사/ }).click();
    await expect(live).toContainText(/복사/);
    await expect(live).not.toContainText(/못/);
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(EMAIL);
    const t = await d.innerText();
    for (const w of [/블로그/, /linkedin/i, /github/i, /전화/, /휴대/]) expect(t, String(w)).not.toMatch(w);
    expect(findPhone(t)).toBeNull();
    await expect(d.locator('a[href^="tel:"]')).toHaveCount(0);
  });

  test("AC-37 클립보드를 쓸 수 없으면 같은 aria-live 영역에 직접 복사 안내가 나온다", async ({ page }) => {
    test.setTimeout(120_000);
    await page.addInitScript(() => {
      const deny = () => Promise.reject(new DOMException("denied", "NotAllowedError"));
      try {
        Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: deny, write: deny, readText: deny, read: deny } });
      } catch {}
      document.execCommand = () => false;
    });
    await gotoReady(page);
    await walkToMailbox(page);
    await interact(page);
    await expectDialog(page, "contact");
    const d = dialog(page);
    await d.getByRole("button", { name: /주소 복사/ }).click();
    await expect(d.locator('[aria-live="polite"]')).toContainText(/직접/);
  });
});

test.describe("S-05 큰 지도, S-06 도움말", () => {
  test("AC-38 M 또는 미니맵 누르기로 열리고 M·ESC로 닫힌다", async ({ page }) => {
    await gotoReady(page);
    await page.keyboard.press("m");
    await expectDialog(page, "map");
    await page.keyboard.press("m");
    await expect(world(page)).toHaveAttribute("data-dialog", "none");
    await page.getByRole("button", { name: /큰 지도/ }).click();
    await expectDialog(page, "map");
    await closeWithEsc(page);
  });

  test("AC-38 구역 이름 5개, 전시대 10개, 본 것과 안 본 것 구분, 플레이어 위치", async ({ page }) => {
    await gotoReady(page);
    await openProject05(page); // 05를 본 것으로 만든다
    await closeWithEsc(page);
    await page.keyboard.press("m");
    await expectDialog(page, "map");
    const d = dialog(page);
    for (const z of ["① 입구", "② 디케이비엠시관", "③ 인베스티관", "④ 메가존클라우드관", "⑤ 출구"]) await expect(d.getByText(z, { exact: true }).first(), z).toBeVisible();
    for (const p of PROJECTS) await expect(d.getByText(p.client ?? "Salesforce 내부 패키지 및 공통 프레임워크 개발", { exact: true }).first(), p.id).toBeVisible();
    // 전시대 항목의 글자 + aria 값(이름 글자는 빼고)을 비교: 본 05 ≠ 안 본 01, 안 본 01 = 안 본 02
    const marker = (label: string) =>
      d.evaluate((el, label) => {
        const own = [...el.querySelectorAll("*")].find((n) => (n.textContent ?? "").trim() === label);
        const item = own?.parentElement;
        if (!item) return null;
        const aria = [item, ...item.querySelectorAll("*")].map((n) => [n.getAttribute("aria-label"), n.getAttribute("title"), n.getAttribute("data-seen")].join("|")).join(";");
        return ((item.textContent ?? "") + aria).replaceAll(label, "").replace(/\d+/g, "#");
      }, label);
    const [m05, m01, m02] = [await marker("넥센타이어"), await marker("대한항공"), await marker("더 스타트")];
    expect(m05).not.toBeNull();
    expect(m05, "본 것(05)과 안 본 것(01)이 같은 모양").not.toBe(m01);
    expect(m01).toBe(m02);
    const all = await d.evaluate((el) => el.textContent + [...el.querySelectorAll("[aria-label]")].map((n) => n.getAttribute("aria-label")).join(" "));
    expect(all).toMatch(/현재 위치|지금 위치/);
  });

  test("AC-39 ?(Shift+/) 또는 HUD ? 버튼으로 열리고 방향키·WASD, E·Enter·Space, M, ESC 안내가 있다", async ({ page }) => {
    await gotoReady(page);
    await page.keyboard.press("Shift+Slash");
    await expectDialog(page, "help");
    const t = await dialog(page).innerText();
    for (const w of ["WASD", "Enter", "Space", "ESC"]) expect(t, w).toContain(w);
    expect(t).toMatch(/방향키|←|↑|→|↓/);
    expect(t).toMatch(/(^|[^A-Za-z])E([^A-Za-z]|$)/);
    expect(t).toMatch(/(^|[^A-Za-z])M([^A-Za-z]|$)/);
    await closeWithEsc(page);
    await page.getByRole("button", { name: /도움말|\?/ }).first().click();
    await expectDialog(page, "help");
  });
});

// ---- 대화상자 공통 (S-02 ~ S-06) ----
const OPENERS: { name: string; kind: string; open: (page: Page) => Promise<void>; timeout?: number }[] = [
  { name: "S-02 내 정보", kind: "about", open: async (page) => interact(page) },
  { name: "S-03 프로젝트", kind: "project", open: openProject05, timeout: 90_000 },
  { name: "S-04 Contact", kind: "contact", open: async (page) => (await walkToMailbox(page), interact(page)), timeout: 120_000 },
  { name: "S-05 큰 지도", kind: "map", open: async (page) => page.keyboard.press("m") },
  { name: "S-06 도움말", kind: "help", open: async (page) => page.keyboard.press("Shift+Slash") },
];

test.describe("대화상자 공통 (S-02 ~ S-06)", () => {
  for (const o of OPENERS) {
    test(`AC-40~43 ${o.name}: role·aria, 첫 포커스, Tab 가두기, ESC 뒤 포커스 복원`, async ({ page }) => {
      if (o.timeout) test.setTimeout(o.timeout);
      await gotoReady(page);
      await o.open(page);
      await expectDialog(page, o.kind);
      const d = dialog(page);
      // AC-40
      await expect(d).toHaveAttribute("aria-modal", "true");
      const labelledby = await d.getAttribute("aria-labelledby");
      expect(labelledby).toBeTruthy();
      const title = page.locator(`[id="${labelledby}"]`);
      await expect(title).toHaveCount(1);
      expect((await title.innerText()).trim().length).toBeGreaterThan(0);
      expect(await d.evaluate((el, id) => el.contains(document.getElementById(id!)), labelledby)).toBe(true);
      // AC-41
      const first = await page.evaluate((id) => {
        const a = document.activeElement as HTMLElement | null;
        if (!a) return "none";
        if (a.id === id) return "title";
        const name = (a.getAttribute("aria-label") || a.textContent || "").trim();
        return a.tagName === "BUTTON" && /닫기/.test(name) ? "close" : `other:${a.tagName}:${name}`;
      }, labelledby);
      expect(["title", "close"]).toContain(first);
      // AC-42
      for (let i = 0; i < 20; i++) {
        await page.keyboard.press("Tab");
        expect(await focusInDialog(page), `Tab ${i + 1}`).toBe(true);
      }
      for (let i = 0; i < 20; i++) {
        await page.keyboard.press("Shift+Tab");
        expect(await focusInDialog(page), `Shift+Tab ${i + 1}`).toBe(true);
      }
      // AC-43
      await closeWithEsc(page);
      await expect(dialog(page)).toHaveCount(0);
      expect(await focusIsOnGame(page)).toBe(true);
    });

    test(`AC-44 ${o.name}이 열린 동안 E·M·?는 다른 대화상자를 열지 않는다`, async ({ page }) => {
      if (o.timeout) test.setTimeout(o.timeout);
      await gotoReady(page);
      await o.open(page);
      await expectDialog(page, o.kind);
      for (const key of ["e", "m", "Shift+Slash"]) {
        await page.keyboard.press(key);
        const s = await dialogState(page);
        // 같은 대화상자를 닫는 것(큰 지도의 M 등)은 허용, 다른 것이 열리면 실패
        expect([o.kind, "none"], `${key} 뒤 ${s}`).toContain(s);
        if (s === "none") {
          await o.open(page);
          await expectDialog(page, o.kind);
        }
      }
    });

    test(`AC-45 ${o.name} 글자에 자리표시자와 전화번호가 없다`, async ({ page }) => {
      if (o.timeout) test.setTimeout(o.timeout);
      await gotoReady(page);
      await o.open(page);
      await expectDialog(page, o.kind);
      const texts: string[] = [];
      if (o.kind === "project") {
        for (let idx = 0; idx < 10; idx++) {
          await goToProject(page, idx);
          texts.push(await dialog(page).innerText());
        }
      } else texts.push(await dialog(page).innerText());
      const html = await dialog(page).innerHTML();
      for (const t of texts) {
        expect(findPlaceholders(t)).toEqual([]);
        expect(findPhone(t)).toBeNull();
      }
      expect(html).not.toMatch(/tel:/i);
    });
  }
});
