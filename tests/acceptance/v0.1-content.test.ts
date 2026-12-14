// v0.1 내용 JSON 인수 테스트 — docs/specs/v0.1-world.md "내용 JSON", AC-01 ~ AC-09
import { describe, it, expect } from "vitest";
import {
  readResume,
  readWorld,
  readText,
  RESUME_PATH,
  norm,
  sourceA,
  sourceBullets,
  startMonth,
  collectStrings,
  collectKeys,
  collectNulls,
  findPlaceholders,
  findPhone,
  PROJECTS,
  METRIC_08,
  REVIEWER_LINK,
  EMAIL,
} from "./helpers/content";

type Shape = { required: string[]; optional?: string[] };
const RESUME_SHAPE: Record<string, Shape> = {
  root: { required: ["profile", "careers", "skills", "education", "projects"] },
  profile: { required: ["name", "role", "email", "intro"] },
  career: { required: ["company", "title", "period", "summary"], optional: ["field"] },
  skill: { required: ["group", "items"] },
  education: { required: ["name", "period"] },
  project: {
    required: ["id", "kind", "title", "period", "tasks", "stack", "highlights", "zone"],
    optional: ["no", "client", "company", "companyRole", "summary", "metric", "learned", "link"],
  },
  highlight: { required: ["title", "body"] },
  metric: { required: ["label", "before", "after", "text"] },
  link: { required: ["label", "url"] },
};

function shapeErrors(obj: any, shape: Shape, at: string): string[] {
  const errs: string[] = [];
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return [`${at}: 객체가 아님`];
  const allowed = new Set([...shape.required, ...(shape.optional ?? [])]);
  for (const k of shape.required) if (!(k in obj)) errs.push(`${at}.${k}: 필수 필드 없음`);
  for (const k of Object.keys(obj)) if (!allowed.has(k)) errs.push(`${at}.${k}: 정의 밖 필드`);
  return errs;
}
const isStr = (v: unknown) => typeof v === "string" && v.length > 0;
const isStrArr = (v: unknown) => Array.isArray(v) && v.every(isStr);

const byId = (resume: any, id: string) => resume.projects.find((p: any) => p.id === id);

describe("v0.1 내용 JSON (content/resume.json)", () => {
  it("AC-01 resume.json이 스펙 타입을 만족한다(필수 필드 있음, 정의 밖 필드 없음) — REQ-16", () => {
    const r = readResume();
    const errs: string[] = [];
    errs.push(...shapeErrors(r, RESUME_SHAPE.root, "$"));
    errs.push(...shapeErrors(r.profile, RESUME_SHAPE.profile, "$.profile"));
    if (!isStr(r.profile?.name) || !isStr(r.profile?.role) || !isStr(r.profile?.email)) errs.push("$.profile: name·role·email은 문자열");
    if (!isStrArr(r.profile?.intro)) errs.push("$.profile.intro: 문자열 배열");
    for (const k of ["careers", "skills", "education", "projects"]) if (!Array.isArray(r[k])) errs.push(`$.${k}: 배열이 아님`);
    (r.careers ?? []).forEach((c: any, i: number) => {
      errs.push(...shapeErrors(c, RESUME_SHAPE.career, `$.careers[${i}]`));
      for (const k of ["company", "title", "period", "summary", "field"]) if (k in (c ?? {}) && !isStr(c[k])) errs.push(`$.careers[${i}].${k}: 문자열`);
    });
    (r.skills ?? []).forEach((s: any, i: number) => {
      errs.push(...shapeErrors(s, RESUME_SHAPE.skill, `$.skills[${i}]`));
      if (!isStr(s?.group) || !isStrArr(s?.items)) errs.push(`$.skills[${i}]: group 문자열, items 문자열 배열`);
    });
    (r.education ?? []).forEach((e: any, i: number) => {
      errs.push(...shapeErrors(e, RESUME_SHAPE.education, `$.education[${i}]`));
      if (!isStr(e?.name) || !isStr(e?.period)) errs.push(`$.education[${i}]: name·period 문자열`);
    });
    (r.projects ?? []).forEach((pr: any, i: number) => {
      const at = `$.projects[${i}]`;
      errs.push(...shapeErrors(pr, RESUME_SHAPE.project, at));
      for (const k of ["id", "no", "client", "title", "period", "company", "companyRole", "summary", "learned"])
        if (k in (pr ?? {}) && !isStr(pr[k])) errs.push(`${at}.${k}: 문자열`);
      if (!["work", "side"].includes(pr?.kind)) errs.push(`${at}.kind: "work" | "side"`);
      if (!["dkbmc", "investi", "megazone"].includes(pr?.zone)) errs.push(`${at}.zone: "dkbmc" | "investi" | "megazone"`);
      if (!isStrArr(pr?.tasks)) errs.push(`${at}.tasks: 문자열 배열`);
      if (!isStrArr(pr?.stack)) errs.push(`${at}.stack: 문자열 배열`);
      if (!Array.isArray(pr?.highlights)) errs.push(`${at}.highlights: 배열`);
      (pr?.highlights ?? []).forEach((h: any, j: number) => {
        errs.push(...shapeErrors(h, RESUME_SHAPE.highlight, `${at}.highlights[${j}]`));
        if (!isStr(h?.title) || !isStr(h?.body)) errs.push(`${at}.highlights[${j}]: title·body 문자열`);
      });
      if (pr && "metric" in pr) {
        errs.push(...shapeErrors(pr.metric, RESUME_SHAPE.metric, `${at}.metric`));
        for (const k of RESUME_SHAPE.metric.required) if (!isStr(pr.metric?.[k])) errs.push(`${at}.metric.${k}: 문자열`);
      }
      if (pr && "link" in pr) {
        errs.push(...shapeErrors(pr.link, RESUME_SHAPE.link, `${at}.link`));
        if (!isStr(pr.link?.label) || !isStr(pr.link?.url)) errs.push(`${at}.link: label·url 문자열`);
      }
    });
    expect(errs).toEqual([]);
  });

  it("AC-02 resume.json에 전화번호 필드가 없고 전화번호 정규식과 맞는 글자가 없다 — REQ-20", () => {
    const r = readResume();
    const phoneKeys = collectKeys(r).filter(({ key }) => /phone|tel|mobile|cell|전화|연락처|휴대/i.test(key));
    expect(phoneKeys).toEqual([]);
    expect(findPhone(readText(RESUME_PATH))).toBeNull();
    const hits = collectStrings(r).filter(({ value }) => findPhone(value) !== null || /tel:/i.test(value));
    expect(hits).toEqual([]);
  });

  it("AC-03 projects는 work 9개, side 1개, 모두 10개이고, 순서는 work(no 01→09) 다음 side다 — REQ-03, REQ-06", () => {
    const { projects } = readResume();
    expect(projects).toHaveLength(10);
    expect(projects.filter((p: any) => p.kind === "work")).toHaveLength(9);
    expect(projects.filter((p: any) => p.kind === "side")).toHaveLength(1);
    expect(projects.map((p: any) => p.kind)).toEqual([...Array(9).fill("work"), "side"]);
    expect(projects.slice(0, 9).map((p: any) => p.no)).toEqual(["01", "02", "03", "04", "05", "06", "07", "08", "09"]);
    expect(projects.map((p: any) => p.id)).toEqual(PROJECTS.map((p) => p.id));
  });

  it("AC-04 work 프로젝트의 시작일은 배열 순서대로 오름차순(같거나 커짐)이다 — REQ-03", () => {
    const starts = readResume()
      .projects.filter((p: any) => p.kind === "work")
      .map((p: any) => startMonth(p.period));
    expect(starts).toHaveLength(9);
    for (let i = 1; i < starts.length; i++) expect(starts[i] >= starts[i - 1], `${starts[i - 1]} → ${starts[i]}`).toBe(true);
  });

  describe("AC-05 프로젝트별 값이 스펙 표와 같다 — REQ-06, REQ-17, REQ-19", () => {
    for (const want of PROJECTS) {
      it(`AC-05 ${want.id}: client·zone·개수·유무·highlights 제목`, () => {
        const got = byId(readResume(), want.id);
        expect(got, `${want.id} 없음`).toBeTruthy();
        expect(got.kind).toBe(want.kind);
        expect(got.no).toBe(want.no);
        if (want.client === undefined) expect("client" in got, "client 필드가 없어야 함").toBe(false);
        else expect(got.client).toBe(want.client);
        expect(got.zone).toBe(want.zone);
        expect(got.tasks).toHaveLength(want.tasks);
        expect(got.stack).toHaveLength(want.stack);
        expect(got.highlights.map((h: any) => h.title)).toEqual([...want.highlights]);
        expect("metric" in got).toBe(want.metric);
        expect("learned" in got).toBe(want.learned);
        expect("link" in got).toBe(want.link);
        expect("summary" in got).toBe(want.summary);
        if (want.kind === "work") expect(got.company).toBe(want.company);
        else expect("company" in got, "side는 company 없음").toBe(false);
        expect(got.companyRole).toBe(want.companyRole);
      });
    }

    it("AC-05 기간은 원문 그대로(en dash), 09는 \"근무\" 없이 \"2026.03 – 2026.04\"", () => {
      const r = readResume();
      expect(r.projects.map((p: any) => p.period)).toEqual(PROJECTS.map((p) => p.period));
      expect(byId(r, "p09").period).toBe("2026.03 – 2026.04");
    });

    it("AC-05 08 metric은 스펙 값과 같고 \"개선 결과\"는 highlights에 없다", () => {
      const p08 = byId(readResume(), "p08");
      expect(p08.metric).toEqual(METRIC_08);
      expect(p08.highlights.map((h: any) => h.title)).not.toContain("개선 결과");
    });

    it("AC-05 성과 수치(metric)는 08에만 있다", () => {
      const withMetric = readResume().projects.filter((p: any) => "metric" in p).map((p: any) => p.id);
      expect(withMetric).toEqual(["p08"]);
    });

    it("AC-05 Reviewer link·summary는 원문 값이다", () => {
      const rv = byId(readResume(), "reviewer");
      expect(rv.link).toEqual(REVIEWER_LINK);
      expect(rv.title).toBe("현업 개발자 코드 리뷰 서비스");
      expect(rv.summary).toBe("현업 개발자에게 코드 리뷰를 요청할 수 있는 웹 서비스를 공동 개발했습니다.");
    });
  });

  it("AC-06 profile.intro 2개, careers 3개(순서·메가존클라우드 field 없음), skills 3그룹(7·4·7개), education 2개다 — REQ-05", () => {
    const r = readResume();
    expect(r.profile.name).toBe("문희수");
    expect(r.profile.role).toBe("Frontend Developer");
    expect(r.profile.email).toBe(EMAIL);
    expect(r.profile.intro).toHaveLength(2);
    expect(r.careers.map((c: any) => c.company)).toEqual(["디케이비엠시", "인베스티", "메가존클라우드"]);
    expect(r.careers[0].period).toBe("2022.02 입사");
    expect("field" in r.careers[0]).toBe(true);
    expect("field" in r.careers[1]).toBe(true);
    expect("field" in r.careers[2]).toBe(false);
    expect(r.skills.map((s: any) => s.group)).toEqual(["프론트엔드", "상태·통신", "서버·운영"]);
    expect(r.skills.map((s: any) => s.items.length)).toEqual([7, 4, 7]);
    expect(r.education).toHaveLength(2);
  });

  it("AC-07 모든 문자열 값(키 id·kind·zone 제외)이 원문(norm 후)에 글자 그대로 있다 — REQ-17", () => {
    const A = sourceA();
    const missing = collectStrings(readResume())
      .filter(({ key }) => !["id", "kind", "zone"].includes(key))
      .filter(({ value }) => !A.includes(norm(value)))
      .map(({ at, value }) => `${at}: ${value}`);
    expect(missing).toEqual([]);
  });

  it("AC-07 경계: 빈 문자열 값이 없다(빈 값은 원문 대조를 그냥 통과하므로)", () => {
    const empty = collectStrings(readResume()).filter(({ value }) => norm(value) === "").map(({ at }) => at);
    expect(empty).toEqual([]);
  });

  it("AC-08 원문의 \"•\" 줄 28개가 모두(norm 후, \"•\" 뺀 글) projects[].tasks에 있다 — REQ-17", () => {
    const bullets = sourceBullets();
    expect(bullets).toHaveLength(28);
    const tasks = readResume().projects.flatMap((p: any) => p.tasks.map((t: string) => norm(t)));
    const missing = bullets.filter((b) => !tasks.includes(b));
    expect(missing).toEqual([]);
    const workTasks = readResume()
      .projects.filter((p: any) => p.kind === "work")
      .flatMap((p: any) => p.tasks);
    expect(workTasks).toHaveLength(28);
  });

  it("AC-09 resume.json·world.json의 문자열 값에 자리표시자가 없고 null 값이 없다 — REQ-18", () => {
    for (const [name, json] of [
      ["resume.json", readResume()],
      ["world.json", readWorld()],
    ] as const) {
      const hits = collectStrings(json).flatMap(({ at, value }) => findPlaceholders(value).map((h) => `${name} ${at}: ${h}`));
      expect(hits).toEqual([]);
      expect(collectNulls(json).map((at) => `${name} ${at}`)).toEqual([]);
    }
  });
});
