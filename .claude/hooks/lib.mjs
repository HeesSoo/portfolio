// 팀 하네스 공통: 입력 읽기, 차단 응답, 역할별 파일 범위, Git·GitHub 확인.
// 규칙 설명은 .claude/rules/team.md. 훅이 스스로 오류를 내면 막지 않고 통과시킨다(fail-open).
// 단, merge 확인처럼 되돌리기 어려운 일은 확인하지 못하면 막는다(fail-closed).
import { readFileSync, existsSync, statSync } from "node:fs";
import { dirname, relative, resolve, isAbsolute } from "node:path";
import { execFileSync } from "node:child_process";

export const PROTECTED_BRANCHES = ["main", "master", "develop"];
export const MERGE_BASE = "develop";
// 에이전트 메모리(.claude/agent-memory/)는 팀장이 작업 PR에 함께 커밋하므로 하네스로 보지 않는다.
// 역할 에이전트가 .claude/ 아래를 고치는 것은 checkRolePath가 따로 막는다.
export const HARNESS = /^(\.claude\/(?!agent-memory\/)|\.github\/|CLAUDE\.md$)/;

export function readInput() {
  try {
    const raw = readFileSync(0, "utf8");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

class Deny {
  constructor(reason) {
    this.reason = reason;
  }
}

// 막을 때는 예외로 빠져나간다. process.exit는 쓰지 않는다(Windows에서 열린 네트워크 요청과 겹치면 node가 죽는다).
export function deny(reason) {
  throw new Deny(reason);
}

export async function run(fn) {
  try {
    await fn();
  } catch (err) {
    if (err instanceof Deny) {
      process.stdout.write(
        JSON.stringify({
          hookSpecificOutput: {
            hookEventName: "PreToolUse",
            permissionDecision: "deny",
            permissionDecisionReason: `[팀 하네스] ${err.reason}`,
          },
        }),
      );
    } else {
      // 훅 자체의 오류로 일을 멈추지 않는다.
      process.stderr.write(`팀 하네스 훅 오류(통과시킴): ${err?.message ?? err}\n`);
    }
  }
  process.exitCode = 0;
}

// agent_type: "developer" 또는 플러그인이면 "plugin:developer". 메인 세션(팀장)은 없음 → null.
export function roleOf(agentType) {
  if (!agentType) return null;
  const name = String(agentType).split(":").pop().toLowerCase();
  return ROLES[name] ? name : null;
}

const isEnv = (p) => /(^|\/)\.env(\.|$)/.test(p) && !/(^|\/)\.env\.example$/.test(p);
const isTestFile = (p) => /\.(test|spec)\.[cm]?[jt]sx?$/.test(p);

export const ROLES = {
  planner: {
    label: "기획",
    can: (p) => p.startsWith("docs/") && p !== "docs/design.md",
    instead: "기획은 docs/(design.md 제외)만 고친다. 코드·디자인 변경은 스펙의 완료 조건에 적고 [보고]로 개발·디자인에 넘긴다.",
  },
  designer: {
    label: "디자인",
    can: (p) => p === "docs/design.md" || p.startsWith("design/"),
    instead: "디자인은 docs/design.md, design/, Figma만 고친다. 코드가 필요하면 design/handoff/<번호>.md에 적고 [보고]로 개발에 넘긴다.",
  },
  developer: {
    label: "개발",
    can: (p) =>
      !(
        (p.startsWith("docs/") && p !== "docs/HANDOFF.md") ||
        p.startsWith("tests/acceptance/") ||
        HARNESS.test(p)
      ),
    instead:
      "개발은 docs/(HANDOFF.md 제외)·tests/acceptance/·.github/·.claude/·CLAUDE.md를 고치지 않는다. 인수 테스트가 틀렸으면 [질문] 받는 역할: QA, 문서는 [질문] 받는 역할: 기획.",
  },
  qa: {
    label: "QA",
    can: (p) => p.startsWith("tests/") || isTestFile(p),
    instead: "QA는 tests/와 *.test.*·*.spec.* 파일만 고친다. 실행 결과는 저장소 밖(/tmp, 스크래치 폴더)에 저장하고, 기능 코드가 필요하면 [질문] 받는 역할: 개발.",
  },
};

// 역할 에이전트 공통 금지: .claude/(팀장이 넣는다), .env*, .git/
export function checkRolePath(role, repoPath) {
  const r = ROLES[role];
  if (!r) return null;
  if (repoPath.startsWith(".git/")) return `${r.label}: .git/ 안의 파일은 고치지 않는다.`;
  if (isEnv(repoPath)) return `${r.label}: .env 파일은 고치지 않는다(비밀 값). 새 변수는 .env.example에 이름만 적는다.`;
  if (repoPath.startsWith(".claude/"))
    return `${r.label}: .claude/ 아래 파일(메모리·설정)은 고치지 않는다. 넣을 줄은 [보고]의 메모리 칸에 적으면 팀장이 넣는다.`;
  if (!r.can(repoPath)) return `${r.label} 담당 밖의 파일: ${repoPath}. 대신 할 일: ${r.instead}`;
  return null;
}

export function git(cwd, args) {
  return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).replace(/\s+$/, "");
}

export function repoRoot(cwd) {
  try {
    return git(cwd, ["rev-parse", "--show-toplevel"]);
  } catch {
    return null;
  }
}

// 절대·상대 경로 → 저장소 기준 경로(슬래시). 저장소 밖이면 null.
export function toRepoPath(file, cwd) {
  const abs = isAbsolute(file) ? file : resolve(cwd, file);
  let dir = abs;
  while (dir && !existsSync(dir)) {
    const up = dirname(dir);
    if (up === dir) break;
    dir = up;
  }
  if (existsSync(dir) && !statSync(dir).isDirectory()) dir = dirname(dir);
  const root = repoRoot(dir)?.trim();
  if (!root) return null;
  const norm = (s) => resolve(s).replace(/\\/g, "/");
  const a = norm(abs);
  const b = norm(root);
  const rel = relative(process.platform === "win32" ? b.toLowerCase() : b, process.platform === "win32" ? a.toLowerCase() : a).replace(/\\/g, "/");
  if (!rel || rel.startsWith("..") || isAbsolute(rel)) return null;
  // 소문자로 비교했으면 원래 대소문자를 되살린다.
  return process.platform === "win32" ? a.slice(a.length - rel.length) : rel;
}

export function currentBranch(cwd) {
  try {
    return git(cwd, ["branch", "--show-current"]);
  } catch {
    return "";
  }
}

// origin 주소에서 owner/repo
export function originRepo(cwd) {
  try {
    const url = git(cwd, ["remote", "get-url", "origin"]);
    const m = url.match(/github\.com[:/]+([^/]+)\/([^/.]+?)(\.git)?\/?$/);
    return m ? { owner: m[1], repo: m[2] } : null;
  } catch {
    return null;
  }
}

// 클라우드 세션(Claude Duet·claude.ai/code·루틴)은 gh가 GitHub 프록시로 인증돼 있고 토큰 환경 변수가 없을 수 있다.
// 그래서 gh api(REST)를 먼저 쓰고, gh가 없거나 실패하면(PC 등) api.github.com에 직접 묻는다.
function ghApiJson(path) {
  const out = execFileSync("gh", ["api", path.replace(/^\//, "")], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
    timeout: 15000,
  });
  return JSON.parse(out);
}

async function githubJson(path) {
  try {
    return ghApiJson(path);
  } catch {
    // 아래 직접 요청으로 넘어간다.
  }
  const headers = { Accept: "application/vnd.github+json", "User-Agent": "team-harness-hook" };
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`https://api.github.com${path}`, { headers, signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`GitHub API ${res.status}`);
  return res.json();
}

// PR 변경 파일 전체(100개가 넘어도 빠뜨리지 않게 페이지를 넘긴다).
async function prFiles(owner, repo, number) {
  const all = [];
  for (let page = 1; page <= 30; page++) {
    const files = await githubJson(`/repos/${owner}/${repo}/pulls/${number}/files?per_page=100&page=${page}`);
    if (!Array.isArray(files)) throw new Error("변경 파일 응답 형식이 다름");
    all.push(...files.map((f) => f.filename));
    if (files.length < 100) return all;
  }
  throw new Error("변경 파일이 너무 많아 끝까지 확인하지 못함");
}

// merge 전에 기준 브랜치와 하네스 라벨을 확인한다. 문제가 있으면 이유 문자열, 괜찮으면 null.
export async function checkMerge({ owner, repo, number }) {
  if (!owner || !repo || !number) return "merge할 PR을 확인하지 못했다(저장소·번호 없음).";
  let pr;
  try {
    pr = await githubJson(`/repos/${owner}/${repo}/pulls/${number}`);
  } catch (e) {
    return `PR #${number}의 기준 브랜치를 확인하지 못해 merge를 막았다(${e.message}). 잠시 뒤 다시 하거나 희수에게 알린다.`;
  }
  const base = pr?.base?.ref;
  if (base !== MERGE_BASE)
    return `PR #${number}의 기준 브랜치: ${base}. 팀장은 기준이 ${MERGE_BASE}인 PR만 merge한다. 그 밖(main 등, 운영 배포)은 희수가 merge한다.`;
  try {
    const harness = (await prFiles(owner, repo, number)).filter((f) => HARNESS.test(f));
    // 하네스 PR도 팀장이 develop에 merge한다. 다만 표시로 harness 라벨이 있어야 한다(CI 자동화 설정 보호 검사와 같은 기준).
    const labeled = (pr?.labels ?? []).some((l) => l?.name === "harness");
    if (harness.length && !labeled)
      return `PR #${number}은 하네스 파일(${harness.slice(0, 5).join(", ")}${harness.length > 5 ? " …" : ""})을 바꾼다. PR에 harness 라벨을 붙이고, 라벨을 붙인 뒤 다시 돈 CI test가 통과한 것을 확인하고 merge한다.`;
  } catch (e) {
    return `PR #${number}의 변경 파일을 확인하지 못해 merge를 막았다(${e.message}).`;
  }
  return null;
}
