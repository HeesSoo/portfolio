# Claude 전용 개발 팀 스타터 키트 (최종)

이 키트를 새 GitHub 저장소에 넣으면, Claude 세션 하나가 **팀장**이 되어 기획·디자인·개발·QA 에이전트(모두 Claude)에게 일을 나누고, QA와 CI 검사를 통과한 작업을 `develop`에 merge합니다. 운영 배포(`main`)는 희수 님이 마지막에 확인하고 merge합니다.

SW-Choice 저장소에서 실제로 쓰던 "팀 세션" 방식을 그대로 옮기고, GPT·Codex·GitHub Actions AI 파이프라인은 모두 뺐습니다.

## 1. 어떻게 돌아가나

| 단계 | 누가 | 하는 일 |
|---|---|---|
| 접수 | 팀장(메인 세션) | 요청을 GitHub 이슈로 만들고 순서를 알림 |
| 서비스 기획 (처음 한 번) | `planner` → `qa` 검토 | `docs/idea.md`·`prd.md`·`screens.md`·`tech-stack.md`, 기능 이슈 목록. QA가 테스트할 수 있는지 검토 |
| 확정 스펙 | `planner` | 기능마다 `docs/specs/<번호>.md`와 완료 조건 |
| 인수 테스트 | `qa` | 이슈 브랜치 + draft PR(기준 `develop`), `tests/acceptance/<번호>-*` |
| 디자인 | `designer` | Figma 또는 `design/screens/*.html`, `docs/design.md`, `design/handoff/<번호>.md` |
| 개발 | `developer` | 디자인 기준으로 구현, 인수 테스트 통과 |
| 판정 | `qa` | 실행 결과와 디자인 비교로 통과/반려. 반려면 개발이 고치고 다시 판정(최대 3차). 그 뒤는 팀장이 정리(아래) |
| 마무리 | 팀장 | 회의록(이슈 댓글 + `docs/meetings/<번호>.md`) → CI `test` 통과 확인 → **`develop`에 squash merge** |
| 릴리스 | 팀장 → 희수 | 희수 님이 "배포 준비해 줘"라고 하면 팀장이 `develop` → `main` PR을 열고, **희수 님이 merge** |

- 에이전트끼리 해결할 질문은 `[질문]`·`[보고]` 형식으로 팀장이 전달합니다. 희수 님에게는 돈·법·약관·개인정보·범위·승인 항목만 모아서 묻습니다.
- 규칙 파일: `CLAUDE.md`, `.claude/rules/team.md`(팀 규칙), `.claude/skills/team-lead/SKILL.md`(팀장 절차), `.claude/agents/*.md`(역할), `.claude/routines/*.md`(루틴 지시문), `.claude/hooks/`(차단 규칙).
- 훅이 막는 것: 역할 밖 파일 수정, `main`·`develop` 직접 push·강제 push, 기준이 `develop`이 아닌 PR merge, `harness` 라벨 없이 하네스 파일(`.claude/`·`.github/`·`CLAUDE.md`)이 바뀐 PR의 merge, 디자인 담당 밖의 Figma 쓰기. 에이전트 메모리(`.claude/agent-memory/`)는 팀장이 작업 PR에 함께 커밋하므로 하네스로 보지 않습니다.
- GitHub Actions에는 AI가 없습니다. `ci.yml`은 lint·test·build와 두 가지 보호 검사만 하고, API 키나 Claude 토큰이 필요 없습니다.

## 2. 처음 한 번: 저장소 만들기

1. GitHub에서 새 저장소를 만듭니다(비공개 권장). 이 zip의 내용을 저장소 맨 위에 그대로 넣습니다(`.claude/`, `.github/`, `.gitattributes`처럼 점으로 시작하는 폴더·파일도 함께).
2. `CLAUDE.md`의 "프로젝트" 줄을 채웁니다: `(프로젝트 이름)`, `(OWNER/REPO)`.
3. `main`에 커밋·push한 뒤 `develop`을 만듭니다.
   ```
   git switch -c develop
   git push -u origin develop
   ```
4. 기본 브랜치(Default branch)는 **`main`으로 둡니다.** 클라우드 세션은 보통 `main`에서 시작하므로, 팀 설정(`.claude/`)을 바꾼 뒤에는 릴리스로 `main`까지 올려야 세션에 반영됩니다. 급하면 세션을 열 때 "develop 브랜치에서 시작해"라고 말하세요.
5. Actions 탭 → **setup-labels** → Run workflow를 한 번 실행합니다(라벨: 서비스, 화면, 문서, 버그, 팀대기, 팀시작, 진행중, needs-pm, harness, 보류, escaped).
6. Settings → General → Pull Requests: **Allow squash merging**과 **Allow merge commits**를 켭니다(작업 PR은 squash, 릴리스 PR은 merge commit).

## 3. 브랜치 보호

Settings → Branches(또는 Rules)에서:

| 브랜치 | 규칙 |
|---|---|
| `main` | PR 필수, 승인 1명(희수), 필수 검사 `test` |
| `develop` | PR 필수, 필수 검사 `test`, 승인은 끔(팀장이 자동 merge하므로) |

혼자 쓰는 저장소에서는 내 PR을 내가 승인할 수 없어 `main`의 "승인 1명"이 merge를 막을 수 있습니다. 그때는 승인 규칙을 끄고 "PR 필수 + 필수 검사"만 두세요. `main` merge는 훅이 팀장에게서 막고 있습니다.

## 4. 일 시키는 법

**Claude Duet(휴대폰·웹)**
1. 이 저장소 **하나만** 붙인 채널이나 작업에서 말합니다. 저장소를 여러 개 붙이면 팀 훅이 꺼집니다.
2. GitHub 커넥터가 연결돼 있어야 합니다. Figma를 디자인 기준으로 쓰면 Figma 커넥터도 연결합니다.
3. 예시
   - `팀장으로 #1 [서비스] 이슈 진행해줘` (처음: 기획 문서와 기능 이슈 목록을 만듭니다)
   - `팀장으로 #4 진행해줘`
   - `팀장으로 팀대기 이슈 순서대로 하나 진행해줘`
   - `팀장으로 로그인 화면에서 버튼이 안 눌리는 버그 고쳐줘`
   - `배포 준비해 줘` (릴리스 PR)

**PC (Claude Code)**: 저장소 폴더를 열고 새 대화에서 같은 말을 하면 됩니다. `.claude/` 파일은 대화를 시작할 때 읽히므로, 바꾼 뒤에는 새 대화를 시작하세요.

**처음 서비스를 만들 때 순서**
1. GitHub에서 "서비스 만들기" 이슈 양식으로 이슈를 엽니다.
2. `팀장으로 #<번호> 진행해줘`. 팀장이 기획 문서를 만들고 결정할 것을 한 번에 묻습니다.
3. 답하면 기능 이슈들이 `순서`·`선행`과 함께 만들어집니다. 첫 이슈는 "프로젝트 뼈대", 마지막은 "인계 메모"입니다.
4. 이슈를 하나씩 `팀장으로 #N 진행해줘`로 시키거나, 아래 루틴으로 자동으로 돌립니다.

## 5. 루틴으로 자동 반복하기 (선택)

| 루틴 | 언제 | 지시문(그대로 붙여 넣기) |
|---|---|---|
| 다음 이슈 | 일정: 하루 1~2번 (1시간보다 자주는 안 됨, 정각은 피함) | `develop 브랜치로 바꾸고 .claude/routines/next-issue.md를 읽고 그대로 따라줘.` |
| 바로 시작 | GitHub 이벤트: 이슈 라벨 추가 (claude.ai/code 루틴에서) | `develop 브랜치로 바꾸고 .claude/routines/issue-labeled.md를 읽고 그대로 따라줘.` |

- 저장소는 이 저장소 하나, 커넥터는 GitHub(필요하면 Figma)를 고릅니다.
- 이슈에 `팀대기` 라벨과 본문 맨 위 `순서: N`을 적어 두면 "다음 이슈" 루틴이 선행 이슈가 끝난 것 중 순서가 가장 작은 것 하나를 합니다. 바로 시키려면 `팀시작` 라벨을 붙입니다.
- 루틴은 한 번에 이슈 하나만 하고, `진행중` 이슈가 있으면 그것을 이어 합니다.
- 루틴은 릴리스 PR을 열지 않습니다.

## 6. 멈춤과 재개

- 결정이 필요하면 이슈에 질문 댓글과 `needs-pm` 라벨이 붙고 그 이슈가 멈춥니다. 댓글로 답하고 `needs-pm`을 뗀 뒤, `팀장으로 #N 이어서 해줘`라고 하거나 `팀시작`을 붙입니다.
- 하네스 PR(`.claude/`·`.github/`·`CLAUDE.md`를 바꾸는 PR)도 팀장이 `harness` 라벨을 붙이고 QA·CI 통과 뒤 `develop`에 merge합니다. 단, `main` merge를 희수 님 몫으로 두는 장치(훅의 기준 브랜치 검사, 보호 브랜치 목록, CI `test` 이름)를 약하게 하는 PR만은 희수 님에게 묻습니다.
- QA가 3번 반려하면 묻지 않고 팀장이 정리합니다.
  1. 반려 항목이 문서에 근거가 없으면 통과로 정리합니다.
  2. 근거가 있는 반려가 남으면 통과한 부분만 merge하고, 남은 완료 조건은 새 이슈(`… (나머지)`)로 옮겨 이어 합니다(4차 판정이 마지막).
  3. 그래도 안 되면 그 이슈에 `보류` 라벨을 붙이고 다음 이슈로 넘어갑니다. 다시 해 보려면 `팀시작`을 붙이세요.
  4. 정리한 내용은 `docs/decisions.md`에 남고, 다음 보고에서 "팀장 결정"으로 알려 드립니다. lint·test·build가 실패한 채로 merge하는 일은 없습니다.
- 세션이 끊기면 다음 세션이 이슈의 회의록 댓글과 브랜치로 이어 받습니다.

## 7. 사용량

- 팀 세션과 루틴은 희수 님의 Claude 사용 한도를 씁니다. 에이전트 4개가 각자 일하므로 한 이슈에 드는 양이 큽니다.
- GitHub Actions에서 Claude를 돌리지 않으므로 API 키 비용은 없습니다.
- Claude Duet 크레딧이 어떤 순서로 차감되는지는 확인하지 못했습니다. Claude 설정의 사용량 화면에서 확인하세요.

## 8. 비밀 값

- 비밀번호·API 키·토큰을 채팅, 이슈, 커밋에 적지 않습니다. 저장소에는 `.env.example`에 이름만 둡니다.
- 클라우드 환경 변수에도 운영 값(운영 DB 주소, 관리자 비밀번호)을 넣지 않습니다. DB가 필요한 테스트는 로컬 테스트 DB로만 돌고, 기본 `npm test`에서는 건너뜁니다.

## 9. v3에서 바뀐 점

| v3 | 최종 |
|---|---|
| GPT(Codex)가 기획 초안·QA, Claude가 검토·디자인·개발로 나눠 맡음 | 모든 역할이 Claude. 기획 검토는 QA가 "테스트할 수 있는지"로 함 |
| GitHub Actions가 AI를 돌림(`_agent.yml`, `pipeline-*.yml`, OpenAI 키, Claude 토큰) | Actions에는 AI 없음. Claude 세션(Duet·PC·루틴)에서만 돎 |
| `.ai/`, `AGENTS.md`, `auto` 라벨, `scripts/*.sh` | 모두 삭제. `.claude/`(규칙·팀장 절차·역할·루틴·훅)로 대체 |
| 역할 파일 5개(plan-reviewer 포함) | 4개(planner, designer, developer, qa). plan-reviewer는 QA 기획 검토로 합침 |
| 사람이 PR마다 merge | 팀장이 `develop`에 자동 merge, `main`만 희수 님 |
| 차단은 CI에만 | 훅이 세션 안에서 먼저 막음(역할 범위, push, merge) |
| squash merge하면 인수 테스트 표시가 사라져 릴리스 PR 검사가 실패 | squash 커밋 메시지에 표시를 남기고, 릴리스 PR(기준 `main`)에서는 그 검사를 건너뜀 |
| HANDOFF는 GPT→Claude 인계 | 희수 님이 직접 확인할 것([DB]·[화면]·[배포])을 모은 인계 메모 |
| 설정 파일 PR·여러 번 반려는 사람이 처리 | 둘 다 팀장이 처리(`harness` 라벨, 3차 반려 뒤 팀장 판정·범위 줄이기·`보류`) |
| — | 회의록(`docs/meetings/`), 결정 로그, 에이전트 메모리, 클라우드 세션 규칙, 버그 양식 |

## 10. 확인한 것과 확인하지 못한 것

- 확인함: 훅 스크립트 문법과 대표 입력 34가지(역할 밖 파일, `main` push, 강제 push, 인수 테스트 표시 위조, 가짜 GitHub 응답으로 본 merge 검사: 기준 `main`·라벨 없는 하네스 PR은 막고 라벨 있는 하네스 PR은 허용), 워크플로 YAML 문법.
- 확인하지 못함: 실제 GitHub 저장소에서 CI·라벨 워크플로 실행, Claude Duet에서 루틴을 만드는 화면, Duet 크레딧 차감 순서.
