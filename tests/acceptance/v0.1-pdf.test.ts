// v0.1 PDF 인수 테스트 — AC-56, AC-57 (public/resume.pdf의 글을 뽑아 확인)
// 글 뽑기에 devDependency `pdfjs-dist`(Apache-2.0, 무료)가 필요하다 — [보고] 질문 2(PM 승인).
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import { p, readResume, findPlaceholders, findPhone, EMAIL } from "./helpers/content";

const strip = (s: string) => s.replace(/\s+/g, "");

async function loadPdf() {
  const pdfjs: any = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const data = new Uint8Array(fs.readFileSync(p("public/resume.pdf")));
  const doc = await pdfjs.getDocument({ data, useSystemFonts: false, isEvalSupported: false }).promise;
  const pages: { text: string; width: number; height: number }[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const [x0, y0, x1, y1] = page.view;
    const content = await page.getTextContent();
    const text = content.items.map((it: any) => ("str" in it ? it.str + (it.hasEOL ? "\n" : "") : "")).join("");
    pages.push({ text, width: x1 - x0, height: y1 - y0 });
  }
  return { pages, text: pages.map((pg) => pg.text).join("\n") };
}

describe("v0.1 PDF (public/resume.pdf)", () => {
  it("AC-56 PDF 글에 이름, 이메일, 프로젝트 제목 10개가 있다 — REQ-15, REQ-16", async () => {
    const { text } = await loadPdf();
    const all = strip(text);
    const r = readResume();
    expect(all).toContain(strip(r.profile.name));
    expect(all).toContain(strip(EMAIL));
    const titles: string[] = r.projects.map((pr: any) => pr.title);
    expect(titles).toHaveLength(10);
    for (const t of titles) expect(all, t).toContain(strip(t));
  });

  it("AC-56 모든 쪽 크기가 A4(595×842pt, ±2)다 — REQ-15", async () => {
    const { pages } = await loadPdf();
    expect(pages.length).toBeGreaterThan(0);
    for (const pg of pages) {
      expect(Math.abs(pg.width - 595.28)).toBeLessThanOrEqual(2);
      expect(Math.abs(pg.height - 841.89)).toBeLessThanOrEqual(2);
    }
  });

  it("AC-57 PDF 글에 전화번호와 자리표시자가 없다 — REQ-18, REQ-20", async () => {
    const { text } = await loadPdf();
    expect(findPhone(text)).toBeNull();
    expect(findPhone(strip(text))).toBeNull();
    expect(findPlaceholders(text)).toEqual([]);
    // 링크 주석(URI)에 tel: 이 없다
    expect(fs.readFileSync(p("public/resume.pdf")).toString("latin1")).not.toMatch(/\/URI\s*\(tel:/i);
  });
});
