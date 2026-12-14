// v0.1 텍스트 버전·PDF 화면 인수 테스트 (S-07) — AC-46 ~ AC-53, AC-55
import { test, expect, type Page } from "@playwright/test";
import { readResume, findPlaceholders, findPhone, EMAIL } from "../helpers/content";

const H2_ORDER = ["소개", "경력", "업무 프로젝트", "사이드 프로젝트", "기술 스택", "학력", "Contact"];

/** 프로젝트 제목 title을 가진 항목: 제목에서 위로 올라가되, 다른 프로젝트 제목이나 섹션 h2를 품기 직전에서 멈춘다 */
const projectItem = (page: Page, title: string) => {
  const others = readResume()
    .projects.map((p: any) => p.title)
    .filter((t: string) => t !== title);
  return page.evaluateHandle(
    ([title, others]) => {
      const heading = [...document.querySelectorAll("h3,h4,h5,h6")].find((h) => (h.textContent ?? "").includes(title as string));
      if (!heading) return null;
      let el: Element = heading;
      const stop = (n: Element) => !!n.querySelector("h2") || (others as string[]).some((t) => (n.textContent ?? "").includes(t));
      while (el.parentElement && !stop(el.parentElement)) el = el.parentElement;
      return el;
    },
    [title, others] as const,
  );
};

test.describe("S-07 텍스트 버전 /resume", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("AC-46 h2는 차례대로 소개·경력·업무 프로젝트·사이드 프로젝트·기술 스택·학력·Contact", async ({ page }) => {
    await page.goto("/resume");
    const h2 = (await page.locator("h2").allInnerTexts()).map((t) => t.trim());
    expect(h2).toEqual(H2_ORDER);
  });

  test("AC-48 /resume는 phaser 파일을 내려받지 않는다", async ({ page }) => {
    const hits: string[] = [];
    page.on("response", async (res) => {
      const url = res.url();
      if (/phaser/i.test(url)) hits.push(url);
      if (res.request().resourceType() === "script") {
        const body = await res.text().catch(() => "");
        if (/Phaser v\d|phaser\.io/i.test(body)) hits.push(`${url} (내용에 Phaser)`);
      }
    });
    await page.goto("/resume", { waitUntil: "networkidle" });
    expect(hits).toEqual([]);
  });

  test("AC-49 \"게임으로 보기\" href /, \"PDF 다운로드\" href /resume.pdf에 download 속성", async ({ page }) => {
    await page.goto("/resume");
    await expect(page.getByRole("link", { name: "게임으로 보기" })).toHaveAttribute("href", "/");
    const pdf = page.getByRole("link", { name: "PDF 다운로드" });
    await expect(pdf).toHaveAttribute("href", "/resume.pdf");
    await expect(pdf).toHaveAttribute("download", /.*/);
  });

  test("AC-50 p01 항목에 \"배운 점\"이 없고, 인물 사진과 원문 쪽머리가 없다", async ({ page }) => {
    const r = readResume();
    await page.goto("/resume");
    const item = await projectItem(page, r.projects[0].title);
    const text = await item.evaluate((el: Element | null) => (el ? (el as HTMLElement).innerText : null));
    expect(text, "p01 항목을 찾지 못함").not.toBeNull();
    expect(text).toContain(r.projects[0].tasks[0]);
    expect(text).not.toContain("배운 점");
    const imgs = await page.locator("img").evaluateAll((els) => els.map((e) => `${e.getAttribute("alt") ?? ""} ${e.getAttribute("src") ?? ""}`));
    for (const v of imgs) expect(v, "인물 사진 img").not.toMatch(/사진|프로필|문희수|photo|profile|avatar/i);
    const body = await page.locator("body").innerText();
    expect(body).not.toMatch(/업무 프로젝트\s*문희수/);
    expect(body).not.toMatch(/문희수\s*\/\s*0\d/);
  });

  test("AC-51 인쇄 미디어: 메뉴 숨김, @page A4·여백 16mm, 프로젝트 항목 break-inside: avoid", async ({ page }) => {
    const r = readResume();
    await page.goto("/resume");
    await page.emulateMedia({ media: "print" });
    await expect(page.getByRole("link", { name: "게임으로 보기" })).toBeHidden();
    await expect(page.getByRole("link", { name: "PDF 다운로드" })).toBeHidden();
    const pageRules = await page.evaluate(() => {
      const out: string[] = [];
      const visit = (rules: CSSRuleList) => {
        for (const rule of Array.from(rules)) {
          if (rule.constructor.name === "CSSPageRule" || rule.cssText.startsWith("@page")) out.push(rule.cssText);
          if ("cssRules" in rule && (rule as CSSGroupingRule).cssRules) visit((rule as CSSGroupingRule).cssRules);
        }
      };
      for (const sheet of Array.from(document.styleSheets)) {
        try {
          visit(sheet.cssRules);
        } catch {}
      }
      return out.join("\n");
    });
    expect(pageRules).toMatch(/size:\s*A4/i);
    expect(pageRules).toMatch(/margin:\s*16mm/);
    for (let i = 0; i < r.projects.length; i++) {
      const item = await projectItem(page, r.projects[i].title);
      const bi = await item.evaluate((el: Element | null) => (el ? getComputedStyle(el).breakInside : null));
      expect(bi, r.projects[i].id).toBe("avoid");
    }
  });

  for (const vp of [
    { width: 320, height: 640 },
    { width: 844, height: 390 },
  ]) {
    test(`AC-52 ${vp.width}×${vp.height}에서 가로 스크롤이 없다`, async ({ page }) => {
      await page.setViewportSize(vp);
      await page.goto("/resume");
      const { sw, cw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
      expect(sw).toBeLessThanOrEqual(cw);
    });
  }

  test("AC-53 /resume 글자에 자리표시자·전화번호가 없고, HTML에 전화번호·tel:이 없다", async ({ page, request }) => {
    await page.goto("/resume");
    const text = await page.locator("body").innerText();
    expect(findPlaceholders(text)).toEqual([]);
    expect(findPhone(text)).toBeNull();
    const html = await (await request.get("/resume")).text();
    expect(findPhone(html)).toBeNull();
    expect(html).not.toMatch(/tel:/i);
  });
});

test.describe("S-07 JS 꺼짐", () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 1280, height: 800 } });

  test("AC-47 JS를 끈 /resume에 이름, 이메일, 프로젝트 제목 10개, 소개 2문단, 경력 3곳이 보인다", async ({ page }) => {
    const r = readResume();
    await page.goto("/resume");
    const body = page.locator("body");
    await expect(page.getByText(r.profile.name, { exact: true }).first()).toBeVisible();
    await expect(body).toContainText(EMAIL);
    expect(r.projects).toHaveLength(10);
    for (const p of r.projects) await expect(page.getByText(p.title).first(), p.id).toBeVisible();
    for (const para of r.profile.intro) await expect(page.getByText(para).first()).toBeVisible();
    for (const c of r.careers) {
      await expect(page.getByText(c.summary).first(), c.company).toBeVisible();
      await expect(body).toContainText(c.company);
    }
  });
});

test.describe("PDF", () => {
  test("AC-55 GET /resume.pdf는 200, application/pdf, %PDF로 시작", async ({ request }) => {
    const res = await request.get("/resume.pdf");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toMatch(/application\/pdf/);
    const buf = await res.body();
    expect(buf.subarray(0, 4).toString("latin1")).toBe("%PDF");
  });
});
