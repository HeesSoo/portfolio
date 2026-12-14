// PreToolUse(mcp__*): GitHub merge·보호 브랜치 쓰기, 디자인 담당 밖의 Figma 쓰기를 막는다.
import { readInput, deny, run, roleOf, checkRolePath, checkMerge, PROTECTED_BRANCHES } from "./lib.mjs";

const FIGMA_WRITE =
  /__(use_figma|send_code_to_figma|generate_figma_design|upload_assets|create_new_file|create_branch|save_file_version|add_code_connect_map|send_code_connect_mappings|set_comment_resolved_state|create_custom_skill|edit_custom_skill)$/;

await run(async () => {
  const input = readInput();
  if (!input) return;
  const tool = String(input.tool_name ?? "");
  const t = input.tool_input ?? {};
  const roleName = roleOf(input.agent_type);
  const isGithub = /^mcp__.*github.*__/i.test(tool);
  const isFigma = /^mcp__.*figma.*__/i.test(tool);

  if (isFigma && FIGMA_WRITE.test(tool)) {
    if (roleName && roleName !== "designer")
      deny("Figma 쓰기는 디자인 담당만 한다. 읽기(get_design_context·get_screenshot·get_metadata)만 쓰고, 고칠 점은 [질문] 받는 역할: 디자인.");
    return;
  }

  if (!isGithub) return;

  if (/__merge_pull_request$/.test(tool)) {
    if (roleName) deny("PR merge는 팀장(메인 세션)만 한다. 끝났으면 [보고]로 알린다.");
    const why = await checkMerge({ owner: t.owner, repo: t.repo, number: t.pullNumber ?? t.pull_number });
    if (why) deny(why);
    return;
  }

  if (/__(delete_repository|fork_repository|create_repository)$/.test(tool)) {
    deny("저장소 만들기·지우기·포크는 하지 않는다. 필요하면 희수에게 묻는다.");
  }

  // 파일을 바로 커밋하는 도구: 보호 브랜치 금지, 역할 범위 확인
  if (/__(push_files|create_or_update_file|delete_file)$/.test(tool)) {
    const branch = String(t.branch ?? "");
    if (!branch || PROTECTED_BRANCHES.includes(branch))
      deny(`${branch || "(브랜치 없음)"}에 바로 커밋하지 않는다. 이슈 브랜치(feat/…, fix/…)에 커밋하고 PR로 올린다.`);
    if (roleName) {
      const paths = Array.isArray(t.files) ? t.files.map((f) => f.path) : [t.path];
      for (const p of paths.filter(Boolean)) {
        const why = checkRolePath(roleName, String(p).replace(/^\/+/, ""));
        if (why) deny(why);
      }
    }
  }

  if (/__update_pull_request$/.test(tool) && t.base && t.base !== "develop") {
    deny(`PR 기준 브랜치를 ${t.base}로 바꾸지 않는다. 작업 PR의 기준은 develop이다.`);
  }

  if (/__create_pull_request$/.test(tool)) {
    // 기준을 비우면 저장소 기본 브랜치(지금은 main)로 간다. 항상 적게 한다.
    if (!t.base) deny("PR의 base를 적는다. 작업 PR의 기준 브랜치는 develop이다.");
    if (roleName && t.base !== "develop")
      deny(`작업 PR의 기준 브랜치는 develop이다(${t.base} 아님). main으로 가는 PR(운영 배포)은 희수가 정한다.`);
  }
});
