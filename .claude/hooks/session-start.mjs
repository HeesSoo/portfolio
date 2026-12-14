// SessionStart: 클라우드 세션(Claude Duet, claude.ai/code, 루틴 등, CLAUDE_CODE_REMOTE=true)에서만 동작한다. PC에서는 아무것도 하지 않는다.
// 1) node_modules가 없으면 npm ci (클라우드 컨테이너는 매번 새로 받은 저장소라 의존성이 없다)
// 2) 클라우드에서 달라지는 점을 세션 맥락으로 알려 준다.
// 오류가 나도 세션을 막지 않는다(fail-open).
import { existsSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { currentBranch } from "./lib.mjs";

function main() {
  if (process.env.CLAUDE_CODE_REMOTE !== "true") return;
  const dir = process.env.CLAUDE_PROJECT_DIR || process.cwd();
  const notes = [];

  if (!existsSync(join(dir, "node_modules")) && existsSync(join(dir, "package-lock.json"))) {
    try {
      execFileSync("npm", ["ci", "--no-audit", "--no-fund"], { cwd: dir, stdio: "ignore", timeout: 480_000 });
      notes.push("의존성: 세션 시작 훅이 `npm ci`를 실행했다.");
    } catch (e) {
      notes.push(`의존성: 세션 시작 훅의 \`npm ci\`가 실패했다(${e?.message ?? e}). 직접 \`npm ci\`를 실행한다.`);
    }
  }

  const branch = (() => {
    try {
      return currentBranch(dir) || "(분리된 HEAD)";
    } catch {
      return "(알 수 없음)";
    }
  })();

  const context = [
    "[클라우드 세션] 이 세션은 PC가 아니라 클라우드 컨테이너에서 돈다.",
    "- GitHub: `gh pr`·`gh issue`·GraphQL은 막혀 있다. `.claude/rules/team.md` '클라우드 세션' 표대로 `gh api`(REST)나 GitHub 커넥터를 쓴다.",
    "- 컨테이너는 세션이 끝나면 사라진다. 결과는 이슈 브랜치에 push해야 남는다(`main`·`develop` 직접 push 금지).",
    `- 작업 브랜치는 \`origin/develop\`에서 딴다. 지금 브랜치: ${branch}`,
    "- `.env.local`이 없다. DB가 필요한 테스트는 건너뛰어지고, `npm run dev` 화면 확인은 못 할 수 있다(운영 DB 연결 금지). 배포된 사이트도 열리지 않을 수 있다 → \"확인 못 함\"으로 적는다.",
    "- 채팅·이슈·댓글에 비밀번호나 토큰을 적지 않는다. 받은 값도 다시 쓰지 않는다.",
    ...notes,
  ].join("\n");

  process.stdout.write(
    JSON.stringify({ hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: context } }),
  );
}

try {
  main();
} catch (err) {
  process.stderr.write(`세션 시작 훅 오류(통과시킴): ${err?.message ?? err}\n`);
}
process.exitCode = 0;
