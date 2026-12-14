// v0.1 인수 테스트 공용 도우미 (Vitest·Playwright 양쪽에서 쓴다).
// 저장소 루트에서 실행한다고 본다(process.cwd()).
// 기준: docs/specs/v0.1-world.md "원문 대조 규칙", "자리표시자 금지", "전화번호 금지".
import fs from "node:fs";
import path from "node:path";

export const ROOT = process.cwd();
export const p = (...parts: string[]) => path.join(ROOT, ...parts);

export const readText = (rel: string) => fs.readFileSync(p(rel), "utf8");
export const readJson = <T = any>(rel: string): T => JSON.parse(readText(rel)) as T;

export const RESUME_PATH = "content/resume.json";
export const WORLD_PATH = "content/world.json";
export const SOURCE_PATH = "docs/source/career.txt";

export const readResume = () => readJson<any>(RESUME_PATH);
export const readWorld = () => readJson<any>(WORLD_PATH);

/** 스펙의 norm: 굵게 표시 `**`를 지우고 공백·탭·줄바꿈을 한 칸으로 */
export const norm = (s: string) => s.replace(/\*\*/g, "").replace(/\s+/g, " ").trim();

/** 원문 전체에 norm을 한 글 A */
export const sourceA = () => norm(readText(SOURCE_PATH));

/** 원문의 "•" 줄(norm 후, "•" 뺀 글) */
export const sourceBullets = () =>
  readText(SOURCE_PATH)
    .split(/\r?\n/)
    .filter((l) => l.trim().startsWith("•"))
    .map((l) => norm(l.trim().replace(/^•/, "")));

/** 시작일 = period에서 처음 나오는 YYYY.MM */
export const startMonth = (period: string) => {
  const m = period.match(/\d{4}\.\d{2}/);
  if (!m) throw new Error(`period에 YYYY.MM이 없음: ${period}`);
  return m[0];
};

/** JSON 안 모든 문자열 값을 [경로, 키, 값]으로 모은다 */
export function collectStrings(v: unknown, at = "$", key = ""): { at: string; key: string; value: string }[] {
  if (typeof v === "string") return [{ at, key, value: v }];
  if (Array.isArray(v)) return v.flatMap((x, i) => collectStrings(x, `${at}[${i}]`, key));
  if (v && typeof v === "object")
    return Object.entries(v as Record<string, unknown>).flatMap(([k, x]) => collectStrings(x, `${at}.${k}`, k));
  return [];
}

/** JSON 안 모든 키 */
export function collectKeys(v: unknown, at = "$"): { at: string; key: string }[] {
  if (Array.isArray(v)) return v.flatMap((x, i) => collectKeys(x, `${at}[${i}]`));
  if (v && typeof v === "object")
    return Object.entries(v as Record<string, unknown>).flatMap(([k, x]) => [{ at: `${at}.${k}`, key: k }, ...collectKeys(x, `${at}.${k}`)]);
  return [];
}

/** JSON 안 null 값 위치 */
export function collectNulls(v: unknown, at = "$"): string[] {
  if (v === null) return [at];
  if (Array.isArray(v)) return v.flatMap((x, i) => collectNulls(x, `${at}[${i}]`));
  if (v && typeof v === "object") return Object.entries(v as Record<string, unknown>).flatMap(([k, x]) => collectNulls(x, `${at}.${k}`));
  return [];
}

/** REQ-18 자리표시자 */
export const PLACEHOLDER_PATTERNS: RegExp[] = [
  /\[[^\]\n]{1,12}\]/,
  /\{\{/,
  /\}\}/,
  /TODO/,
  /lorem/i,
  /undefined/,
  /null/,
  /NaN/,
];
export const findPlaceholders = (text: string) =>
  PLACEHOLDER_PATTERNS.flatMap((re) => {
    const m = text.match(re);
    return m ? [`${re} → "${m[0]}"`] : [];
  });

/** REQ-20 전화번호 */
export const PHONE_RE = /01[016789][-.\s]?\d{3,4}[-.\s]?\d{4}/;
export const findPhone = (text: string) => {
  const m = text.match(PHONE_RE);
  return m ? m[0] : null;
};

/** 스펙 "맵 배치" 구역 표 */
export const ZONES = [
  { id: "entrance", name: "① 입구", xMin: 1, xMax: 10 },
  { id: "dkbmc", name: "② 디케이비엠시관", xMin: 12, xMax: 32 },
  { id: "investi", name: "③ 인베스티관", xMin: 34, xMax: 42 },
  { id: "megazone", name: "④ 메가존클라우드관", xMin: 44, xMax: 49 },
  { id: "exit", name: "⑤ 출구", xMin: 52, xMax: 62 },
] as const;

/** 스펙 "맵 배치" 대상 표 */
export const OBJECTS = [
  { id: "npc", x: 6, y: 11, opens: "about", label: "내 정보" },
  { id: "sign", x: 3, y: 10, opens: "help", label: "안내판" },
  { id: "frame", x: 3, y: 17, opens: "about", label: "이력 액자" },
  { id: "booth-p01", x: 14, y: 10, opens: "project", label: "대한항공", projectId: "p01" },
  { id: "booth-p02", x: 17, y: 17, opens: "project", label: "더 스타트", projectId: "p02" },
  { id: "booth-p03", x: 20, y: 10, opens: "project", label: "대상", projectId: "p03" },
  { id: "booth-p04", x: 23, y: 17, opens: "project", label: "삼성전기", projectId: "p04" },
  { id: "booth-p05", x: 26, y: 10, opens: "project", label: "넥센타이어", projectId: "p05" },
  { id: "booth-p06", x: 29, y: 17, opens: "project", label: "Salesforce 내부 패키지 및 공통 프레임워크 개발", projectId: "p06" },
  { id: "booth-p07", x: 36, y: 10, opens: "project", label: "오늘의집", projectId: "p07" },
  { id: "booth-p08", x: 39, y: 17, opens: "project", label: "한화비전", projectId: "p08" },
  { id: "booth-p09", x: 46, y: 10, opens: "project", label: "필립모리스", projectId: "p09" },
  { id: "booth-reviewer", x: 46, y: 20, opens: "project", label: "Reviewer", projectId: "reviewer" },
  { id: "mailbox", x: 55, y: 10, opens: "contact", label: "Contact" },
  { id: "pdf-board", x: 55, y: 17, opens: "pdf", label: "PDF 다운로드" },
  { id: "text-door", x: 58, y: 17, opens: "resume", label: "텍스트 버전" },
] as const;

/** 스펙 "프로젝트별 값" 표 + docs/content-review.md 프로젝트 10개 표 */
export const PROJECTS = [
  { id: "p01", no: "01", kind: "work", client: "대한항공", zone: "dkbmc", tasks: 1, stack: 2, highlights: [], metric: false, learned: false, link: false, summary: false, period: "2022.05 – 2022.06", company: "디케이비엠시", companyRole: "UI/UX팀 프론트엔드" },
  { id: "p02", no: "02", kind: "work", client: "더 스타트", zone: "dkbmc", tasks: 3, stack: 5, highlights: ["이미지 처리"], metric: false, learned: true, link: false, summary: false, period: "2022.06 – 2022.08", company: "디케이비엠시", companyRole: "UI/UX팀 프론트엔드" },
  { id: "p03", no: "03", kind: "work", client: "대상", zone: "dkbmc", tasks: 4, stack: 4, highlights: ["클릭 추적", "운영 로그"], metric: false, learned: true, link: false, summary: false, period: "2022.09 – 2023.04", company: "디케이비엠시", companyRole: "UI/UX팀 프론트엔드" },
  { id: "p04", no: "04", kind: "work", client: "삼성전기", zone: "dkbmc", tasks: 3, stack: 3, highlights: [], metric: false, learned: false, link: false, summary: false, period: "2023.06 – 2023.10", company: "디케이비엠시", companyRole: "UI/UX팀 프론트엔드" },
  { id: "p05", no: "05", kind: "work", client: "넥센타이어", zone: "dkbmc", tasks: 4, stack: 4, highlights: ["실시간 알림", "공통 클래스", "상태 관리", "인터랙션"], metric: false, learned: true, link: false, summary: false, period: "2023.11 – 2024.03", company: "디케이비엠시", companyRole: "UI/UX팀 프론트엔드" },
  { id: "p06", no: "06", kind: "work", client: undefined, zone: "dkbmc", tasks: 3, stack: 2, highlights: [], metric: false, learned: false, link: false, summary: false, period: "2024.06 – 2024.10", company: "디케이비엠시", companyRole: "UI/UX팀 프론트엔드" },
  { id: "p07", no: "07", kind: "work", client: "오늘의집", zone: "investi", tasks: 2, stack: 2, highlights: [], metric: false, learned: false, link: false, summary: false, period: "2024.11 – 2024.12", company: "인베스티", companyRole: "풀스택 개발자" },
  { id: "p08", no: "08", kind: "work", client: "한화비전", zone: "investi", tasks: 5, stack: 11, highlights: ["데이터 조회", "무중단 배포", "메일 발송"], metric: true, learned: true, link: false, summary: false, period: "2024.12 – 2025.10", company: "인베스티", companyRole: "풀스택 개발자" },
  { id: "p09", no: "09", kind: "work", client: "필립모리스", zone: "megazone", tasks: 3, stack: 5, highlights: ["화면 로딩", "코드 재사용"], metric: false, learned: true, link: false, summary: false, period: "2026.03 – 2026.04", company: "메가존클라우드", companyRole: "프론트엔드 프리랜서" },
  { id: "reviewer", no: undefined, kind: "side", client: "Reviewer", zone: "megazone", tasks: 1, stack: 5, highlights: [], metric: false, learned: true, link: true, summary: true, period: "2023.06 – 2024.10", company: undefined, companyRole: "2인 개발" },
] as const;

export const METRIC_08 = {
  label: "데이터 로딩 시간",
  before: "약 12초",
  after: "3~5초",
  text: "데이터 로딩 시간을 약 12초에서 3~5초로 단축했습니다. 기존 서버 사양에서 데이터 이관과 API 운영을 병행했습니다.",
};

export const REVIEWER_LINK = { label: "github.com/Yun-Jehyeok/reviewer", url: "https://github.com/Yun-Jehyeok/reviewer" };

export const EMAIL = "halonahaley@naver.com";
