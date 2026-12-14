// PreToolUse(Edit|Write|MultiEdit|NotebookEdit): 역할 에이전트가 담당 밖 파일을 고치지 못하게 막는다.
// 메인 세션(팀장·희수와 직접 대화)은 막지 않는다.
import { readInput, deny, run, roleOf, toRepoPath, checkRolePath } from "./lib.mjs";

await run(async () => {
  const input = readInput();
  if (!input) return;
  const role = roleOf(input.agent_type);
  if (!role) return;
  const t = input.tool_input ?? {};
  const file = String(t.file_path ?? t.notebook_path ?? "");
  if (!file) return;
  const cwd = String(input.cwd ?? process.env.CLAUDE_PROJECT_DIR ?? process.cwd());
  const repoPath = toRepoPath(file, cwd);
  if (!repoPath) return; // 저장소 밖(스크래치·/tmp)
  const why = checkRolePath(role, repoPath);
  if (why) deny(why);
});
