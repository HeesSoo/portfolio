// PreToolUse(Bash): 모든 세션 — main·develop 직접 push·강제 push 금지, develop 밖 merge 금지.
// 역할 에이전트 — 담당 밖 파일 쓰기(리다이렉트·tee·sed -i·cp·mv·rm 등), 담당 밖 파일 git add·commit,
// QA가 아닌데 인수 테스트 트레일러 쓰기 금지.
import { resolve, isAbsolute } from "node:path";
import { existsSync } from "node:fs";
import {
  readInput, deny, run, roleOf, toRepoPath, checkRolePath, checkMerge,
  currentBranch, originRepo, git, PROTECTED_BRANCHES,
} from "./lib.mjs";

// 따옴표를 존중하는 간단한 토큰 나누기
function tokenize(s) {
  const out = [];
  const re = /"((?:\\.|[^"\\])*)"|'([^']*)'|(\S+)/g;
  let m;
  while ((m = re.exec(s))) out.push(m[1] ?? m[2] ?? m[3]);
  return out;
}

// heredoc 본문을 빼고 명령 부분만 남긴다(커밋 메시지 안의 글자를 명령으로 읽지 않게).
function stripHeredocs(cmd) {
  const lines = cmd.split(/\r?\n/);
  const out = [];
  let end = null;
  for (const line of lines) {
    if (end !== null) {
      if (line.trim() === end) end = null;
      continue;
    }
    out.push(line);
    const m = line.match(/<<-?\s*['"]?([A-Za-z_][A-Za-z0-9_]*)['"]?/);
    if (m) end = m[1];
  }
  return out.join("\n");
}

function segments(cmd) {
  return stripHeredocs(cmd)
    .split(/&&|\|\||;|\||\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

// "git -C dir sub ..." → { dir, sub, args }
function parseGit(toks, cwd) {
  if (toks[0] !== "git") return null;
  let i = 1;
  let dir = cwd;
  while (i < toks.length && toks[i].startsWith("-")) {
    if (toks[i] === "-C") {
      dir = resolve(dir, toks[i + 1] ?? ".");
      i += 2;
    } else if (toks[i] === "-c") i += 2;
    else i += 1;
  }
  return { dir, sub: toks[i], args: toks.slice(i + 1) };
}

function checkPush(dir, args) {
  for (const a of args) {
    if (a === "--force" || (/^-[a-zA-Z]+$/.test(a) && a.includes("f")))
      deny("강제 push(--force, -f)는 하지 않는다. 필요하면 --force-with-lease를 이슈 브랜치에만 쓴다.");
    if (a === "--all" || a === "--mirror") deny("--all·--mirror push는 하지 않는다. 이슈 브랜치 하나만 push한다.");
  }
  const pos = args.filter((a) => !a.startsWith("-"));
  const here = currentBranch(dir);
  const specs = pos.length <= 1 ? [here] : pos.slice(1);
  for (let spec of specs) {
    if (!spec) continue;
    if (spec.startsWith("+")) deny("강제 push(+refspec)는 하지 않는다.");
    let dst = spec.includes(":") ? spec.split(":").pop() : spec;
    dst = dst.replace(/^refs\/heads\//, "");
    if (dst === "HEAD") dst = here;
    if (PROTECTED_BRANCHES.includes(dst))
      deny(`${dst}에 직접 push하지 않는다. 이슈 브랜치(feat/…, fix/…)에 push하고 develop으로 PR을 연다. merge는 팀장이 QA 통과 뒤 한다.`);
  }
}

// "gh api ..." → { endpoint, method, fields }. 클라우드 세션은 gh pr·gh issue가 막혀 gh api(REST)로 같은 일을 하므로
// gh pr merge·git push와 같은 기준으로 검사한다.
const GH_VALUE_FLAGS = new Set([
  "-X", "--method", "-f", "--raw-field", "-F", "--field", "-H", "--header", "-q", "--jq",
  "-t", "--template", "--input", "--hostname", "--cache", "-p", "--preview",
]);
function parseGhApi(toks) {
  if (toks[0] !== "gh" || toks[1] !== "api") return null;
  let endpoint = null;
  let method = null;
  const fields = {};
  let hasFields = false;
  for (let i = 2; i < toks.length; i++) {
    const t = toks[i];
    let flag;
    let val;
    const eq = t.match(/^(--[a-z-]+)=(.*)$/);
    if (eq) [flag, val] = [eq[1], eq[2]];
    else if (/^-X./.test(t)) [flag, val] = ["-X", t.slice(2)];
    else if (GH_VALUE_FLAGS.has(t)) [flag, val] = [t, toks[++i]];
    else if (t.startsWith("-")) continue; // 값 없는 옵션(--paginate, -i 등)
    else {
      if (endpoint === null) endpoint = t.replace(/^\/+/, "").split("?")[0];
      continue;
    }
    if (flag === "-X" || flag === "--method") method = String(val ?? "").toUpperCase();
    if (["-f", "--raw-field", "-F", "--field"].includes(flag)) {
      hasFields = true;
      const kv = String(val ?? "");
      const k = kv.split("=")[0];
      fields[k] = kv.slice(k.length + 1);
    }
  }
  if (!method) method = hasFields ? "POST" : "GET";
  return { endpoint: endpoint ?? "", method, fields };
}

async function checkGhApi(api, role, cwd) {
  const { endpoint, method, fields } = api;
  if (method === "GET") return;
  const m = endpoint.match(/^repos\/([^/]+)\/([^/]+)\/(.+)$/);
  if (!m) return;
  let [, owner, repo, rest] = m;
  if (owner === "{owner}" || repo === "{repo}") ({ owner, repo } = originRepo(cwd) ?? {});
  const branchOf = (ref) => String(ref ?? "").replace(/^refs\/heads\//, "");

  // PR merge: gh pr merge와 같이 팀장만, 기준 develop·하네스 라벨을 확인한 뒤에만
  const merge = rest.match(/^pulls\/(\d+)\/merge$/);
  if (merge) {
    if (role) deny("PR merge는 팀장(메인 세션)만 한다. 끝났으면 [보고]로 알린다.");
    const why = await checkMerge({ owner, repo, number: merge[1] });
    if (why) deny(why);
    return;
  }
  // 보호 브랜치를 API로 바꾸기(ref 수정·삭제, 브랜치 merge API, 파일 직접 커밋) 금지
  const ref = rest.match(/^git\/refs\/heads\/(.+)$/);
  if (ref && PROTECTED_BRANCHES.includes(ref[1]))
    deny(`${ref[1]} 브랜치를 API로 바꾸지 않는다. 이슈 브랜치에 push하고 develop으로 PR을 연다.`);
  if (rest === "git/refs" && PROTECTED_BRANCHES.includes(branchOf(fields.ref)))
    deny(`${branchOf(fields.ref)} 브랜치를 API로 만들거나 바꾸지 않는다.`);
  if (rest === "merges" && PROTECTED_BRANCHES.includes(branchOf(fields.base)))
    deny(`${fields.base}에 API로 직접 merge하지 않는다. PR로 올린다.`);
  if (/^contents\//.test(rest)) {
    const b = branchOf(fields.branch);
    if (!b || PROTECTED_BRANCHES.includes(b))
      deny(`${b || "(브랜치 없음 = 기본 브랜치)"}에 API로 바로 커밋하지 않는다. 이슈 브랜치에 커밋하고 PR로 올린다.`);
    if (role) {
      const why = checkRolePath(role, decodeURIComponent(rest.slice("contents/".length)));
      if (why) deny(why);
    }
  }
  // PR 만들기·기준 바꾸기: 작업 PR의 기준은 develop
  if (rest === "pulls" && method === "POST") {
    if (!fields.base) deny("PR의 base를 적는다(-f base=develop). 작업 PR의 기준 브랜치는 develop이다.");
    if (role && fields.base !== "develop")
      deny(`작업 PR의 기준 브랜치는 develop이다(${fields.base} 아님). main으로 가는 PR(운영 배포)은 희수가 정한다.`);
  }
  if (/^pulls\/\d+$/.test(rest) && fields.base && fields.base !== "develop")
    deny(`PR 기준 브랜치를 ${fields.base}로 바꾸지 않는다. 작업 PR의 기준은 develop이다.`);
}

function changedFiles(dir, { staged = false, tracked = false } = {}) {
  try {
    if (staged) return git(dir, ["diff", "--cached", "--name-only"]).split("\n").filter(Boolean);
    if (tracked) return git(dir, ["diff", "--name-only"]).split("\n").filter(Boolean);
    return git(dir, ["status", "--porcelain=v1", "-uall"])
      .split("\n")
      .filter(Boolean)
      .map((l) => l.slice(3).split(" -> ").pop().replace(/^"|"$/g, ""));
  } catch {
    return [];
  }
}

function checkPaths(role, dir, repoPaths) {
  for (const p of repoPaths) {
    const why = checkRolePath(role, p);
    if (why) deny(`${why} (git으로 커밋하려는 파일)`);
  }
}

function checkAdd(role, dir, args) {
  const pos = args.filter((a) => !a.startsWith("-") || a === "-A");
  const all = args.some((a) => a === "-A" || a === "--all" || a === "-u" || a === "--update") || pos.some((a) => a === "." || a === ":/");
  const changed = changedFiles(dir);
  if (all) return checkPaths(role, dir, changed);
  for (const a of pos) {
    const rp = toRepoPath(a, dir);
    if (rp === null) continue;
    const hits = changed.filter((c) => c === rp || c.startsWith(rp.replace(/\/?$/, "/")));
    checkPaths(role, dir, hits.length ? hits : [rp]);
  }
}

function checkCommit(role, dir, args) {
  checkPaths(role, dir, changedFiles(dir, { staged: true }));
  if (args.some((a) => a === "-a" || a === "--all" || /^-[a-zA-Z]*a[a-zA-Z]*$/.test(a)))
    checkPaths(role, dir, changedFiles(dir, { tracked: true }));
}

function writeTargets(toks, seg, cwd) {
  const targets = [];
  const redir = /(?<![<0-9&>])>{1,2}\s*([^\s;&|<>]+)/g;
  let m;
  while ((m = redir.exec(seg))) if (!/^(\/dev\/null|&\d)$/.test(m[1])) targets.push(m[1].replace(/^['"]|['"]$/g, ""));
  const cmd = toks[0];
  const pos = toks.slice(1).filter((a) => !a.startsWith("-"));
  if (cmd === "tee") targets.push(...pos);
  if (["rm", "touch", "mkdir", "truncate", "rmdir"].includes(cmd)) targets.push(...pos);
  if (["cp", "mv", "install", "ln"].includes(cmd) && pos.length) targets.push(pos[pos.length - 1]);
  if ((cmd === "sed" || cmd === "perl") && toks.some((a) => /^-[a-zA-Z]*i/.test(a)))
    targets.push(...pos.filter((p) => existsSync(isAbsolute(p) ? p : resolve(cwd, p))));
  return targets;
}

await run(async () => {
  const input = readInput();
  if (!input) return;
  const command = String(input.tool_input?.command ?? "");
  if (!command) return;
  const role = roleOf(input.agent_type);
  let cwd = String(input.cwd ?? process.env.CLAUDE_PROJECT_DIR ?? process.cwd());

  if (role && role !== "qa" && /Acceptance:\s*qa/i.test(command))
    deny("인수 테스트 트레일러(QA 표시)는 QA만 단다. 커밋 메시지에는 \"QA 트레일러\"라고 쓴다.");

  for (const seg of segments(command)) {
    const toks = tokenize(seg);
    if (!toks.length) continue;

    if (toks[0] === "cd" && toks[1]) {
      cwd = resolve(cwd, toks[1]);
      continue;
    }

    const g = parseGit(toks, cwd);
    if (g?.sub === "push") checkPush(g.dir, g.args);

    const api = parseGhApi(toks);
    if (api) await checkGhApi(api, role, cwd);

    if (toks[0] === "gh" && toks[1] === "pr" && toks[2] === "merge") {
      if (role) deny("PR merge는 팀장(메인 세션)만 한다. 끝났으면 [보고]로 알린다.");
      const rest = toks.slice(3);
      const numTok = rest.find((a) => /^\d+$/.test(a) || /\/pull\/\d+/.test(a));
      if (!numTok) deny("gh pr merge에는 PR 번호를 적는다(기준 브랜치를 확인한다).");
      const number = numTok.match(/(\d+)$/)?.[1] ?? numTok.match(/\/pull\/(\d+)/)?.[1];
      const ri = rest.findIndex((a) => a === "-R" || a === "--repo");
      let repo = ri >= 0 ? rest[ri + 1] : null;
      let owner;
      if (repo?.includes("/")) [owner, repo] = repo.split("/").slice(-2);
      else ({ owner, repo } = originRepo(cwd) ?? {});
      const why = await checkMerge({ owner, repo, number });
      if (why) deny(why);
    }

    if (!role) continue;

    if (g?.sub === "add") checkAdd(role, g.dir, g.args);
    if (g?.sub === "commit") checkCommit(role, g.dir, g.args);
    if (g && (g.sub === "restore" || g.sub === "rm" || g.sub === "mv")) {
      for (const p of g.args.filter((a) => !a.startsWith("-"))) {
        const rp = toRepoPath(p, g.dir);
        if (rp) {
          const why = checkRolePath(role, rp);
          if (why) deny(why);
        }
      }
    }

    for (const t of writeTargets(toks, seg, cwd)) {
      const rp = toRepoPath(t, cwd);
      if (!rp) continue;
      const why = checkRolePath(role, rp);
      if (why) deny(`${why} (명령으로 파일을 쓰려 함)`);
    }
  }
});
