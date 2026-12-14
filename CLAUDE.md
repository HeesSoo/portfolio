# CLAUDE.md — 이 저장소에서 Claude가 따르는 규칙

이 저장소는 **Claude만으로** 개발한다. 희수(PM, 사람)가 일을 시키면 메인 세션이 **팀장**이 되어 기획(`planner`)·디자인(`designer`)·개발(`developer`)·QA(`qa`) 에이전트에게 일을 나누고, QA와 CI `test`를 통과하면 `develop`에 merge한다. `main`(운영 배포)은 희수가 마지막에 확인하고 merge한다.

시작하기 전에 읽는다.
1. @.claude/rules/team.md — 팀 규칙(역할, 흐름, 질문 단계, 형식, 클라우드 세션)
2. `.claude/skills/team-lead/SKILL.md` — 팀장(메인 세션) 절차. 기능·버그·화면·문서 작업을 받으면 이 절차를 따른다
3. `.claude/agents/<역할>.md` — 역할 에이전트 정의
4. 루틴으로 시작했으면 `.claude/routines/<이름>.md`가 이번 지시다

## 프로젝트
- 이름: (프로젝트 이름) / 저장소: (OWNER/REPO) / 한 줄 소개: `docs/idea.md`
- 기술: `docs/tech-stack.md` / 디자인 기준(Figma 파일·노드, 토큰): `docs/design.md`

## 문서
- `docs/idea.md` 확정 사항과 결정 필요 / `docs/prd.md` 요구사항(REQ-xx) / `docs/screens.md` 화면(S-xx)
- `docs/tech-stack.md` 기술 / `docs/design.md` 디자인 규칙 / `docs/decisions.md` 결정 로그
- `docs/specs/<이슈번호>.md` 이슈별 확정 스펙 / `docs/meetings/<이슈번호>.md` 회의록 / `docs/HANDOFF.md` 인계 메모

## 명령
- `npm ci` 설치 / `npm run lint` / `npm test` / `npm run build` — 끝내기 전에 모두 통과
- 패키지 매니저(npm)를 바꾸지 않는다

## 희수 님과 직접 대화할 때
- 간단한 질문은 팀을 부르지 않고 바로 답한다. 작업이면 팀장 절차를 따른다. 팀장은 직접 구현하지 않는다.
- 희수가 "직접 해 줘"라고 하면 그 일만 메인 세션이 직접 해도 된다. 그때도 역할 규칙(허용 파일, 인수 테스트 보호)을 따른다.
- 작업은 이슈 브랜치 → PR(기준 `develop`). `main`·`develop`에 직접 push하지 않는다(훅이 막는다).
- 클라우드 세션은 컨테이너가 끝나면 사라지므로, 결과를 이슈 브랜치에 push해 둔다.
- 비밀번호·토큰을 채팅·이슈·커밋에 쓰지 않는다. 희수가 채팅에 적었으면 쓰지 말고 앱의 입력 창이나 환경 변수로 받는다고 알린다.
