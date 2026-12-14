// v0.1 파일·소스 검사 인수 테스트 — AC-10, AC-54, AC-69
// AC-70(npm ci·lint·test·build 통과)은 CI `test` job과 QA 판정 때 직접 실행해 확인한다(이 파일에서 npm을 다시 부르지 않는다).
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { ROOT, p, readResume, readText, norm } from "./helpers/content";

const SKIP_DIRS = new Set(["node_modules", ".next", ".git", ".claude", "content", "tests", "docs", "design", "public", "coverage", "test-results", "playwright-report"]);
const CODE_EXT = /\.(tsx?|jsx?|mjs|cjs|css|scss|html|json)$/;

function walk(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return SKIP_DIRS.has(e.name) ? [] : walk(full);
    return CODE_EXT.test(e.name) && e.name !== "package-lock.json" ? [full] : [];
  });
}

describe("v0.1 소스 검사", () => {
  it("AC-10 content/ 밖 소스에 profile.intro·tasks·highlights.body·learned 문장이 그대로 들어 있지 않다 — REQ-16", () => {
    const r = readResume();
    const sentences: string[] = [
      ...r.profile.intro,
      ...r.projects.flatMap((pr: any) => [...pr.tasks, ...pr.highlights.map((h: any) => h.body), ...(pr.learned ? [pr.learned] : [])]),
    ].map(norm);
    expect(sentences.length).toBeGreaterThan(40);
    const files = walk(ROOT);
    const hits: string[] = [];
    for (const f of files) {
      const text = norm(fs.readFileSync(f, "utf8"));
      for (const s of sentences) if (text.includes(s)) hits.push(`${path.relative(ROOT, f)}: ${s.slice(0, 30)}…`);
    }
    expect(hits).toEqual([]);
  });

  it("AC-54 package.json에 pdf 스크립트가 있고 public/resume.pdf가 커밋되어 있다 — REQ-15", () => {
    const pkg = JSON.parse(readText("package.json"));
    expect(typeof pkg.scripts?.pdf).toBe("string");
    expect(fs.existsSync(p("public/resume.pdf"))).toBe(true);
    if (fs.existsSync(p(".git"))) {
      // git이 추적하는 파일인지(.gitignore에 걸리지 않았는지)
      const out = execFileSync("git", ["ls-files", "--", "public/resume.pdf"], { cwd: ROOT, encoding: "utf8" });
      expect(out.trim()).toBe("public/resume.pdf");
    }
  });

  it("AC-69 매거진 북 파일이 남아 있고 app/에서 import하지 않는다 — D10", () => {
    const files = [
      "components/magazine-book.tsx",
      "components/book-page.tsx",
      "components/card.tsx",
      "components/header.tsx",
      "components/main.tsx",
      "components/page-content.tsx",
      "components/page-footer.tsx",
      "components/page-header.tsx",
      "components/page-indicator.tsx",
      "components/page-navigation.tsx",
      "hooks/useTouchNavigation.ts",
    ];
    for (const f of files) expect(fs.existsSync(p(f)), f).toBe(true);

    const names = files.map((f) => path.basename(f).replace(/\.tsx?$/, "")).join("|");
    const importRe = new RegExp(`(?:from\\s*|import\\s*\\(?\\s*|require\\s*\\(\\s*)["'][^"']*(?:components|hooks)/(?:${names})(?:\\.tsx?)?["']`);
    const hits = walk(p("app")).filter((f) => importRe.test(fs.readFileSync(f, "utf8"))).map((f) => path.relative(ROOT, f));
    expect(hits).toEqual([]);
  });
});
