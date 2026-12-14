# 기술 스택

작성: 기획 담당(추천안), 확정: 팀장 결정 D1·D2·D3·D9(시안 1차 검토 2026-12-14, `docs/decisions.md`). 희수가 바꾸면 이 문서와 결정 로그를 고친다.

- 언어: TypeScript
- 프레임워크: Next.js 14(App Router) — 지금 14.2.3 → 14.2.x 최신 패치로 올린다(메이저·마이너 변경 아님). React 18.
- 스타일: Tailwind CSS 3
- 게임: Phaser 3.90. `next/dynamic(..., { ssr: false })`로 `/` 게임 화면에만 넣는다. `/resume`는 Phaser를 불러오지 않는다.
- 상태: zustand(게임 ↔ React HUD·팝업 연결: 열린 대화상자, 본 프로젝트, 현재 구역 등).
- 그래픽: 외부 에셋 없음. 픽셀 타일·캐릭터는 Phaser `generateTexture`로 코드에서 그린다(D2). Kenney PNG 교체는 나중.
- 글꼴(자체 호스팅, OFL-1.1): npm `galmuri`(Galmuri11, 11·22·33·44px만), npm `pretendard`(본문 16px/1.7, 날짜·메타 14px tabular-nums). Silkscreen은 쓰지 않는다. `next/font/google`(지금 `app/layout.tsx`의 Inter)처럼 빌드 때 외부에서 받는 글꼴은 쓰지 않는다.
- 내용: `content/resume.json`(사실), `content/world.json`(맵 배치·구역 이름). 스키마는 `docs/specs/v0.1-world.md`.
- DB: 없음. 서버 API 없음.
- 테스트: Vitest(단위·내용 검사). 화면·PDF 확인은 Playwright(devDependency).
- PDF: `npm run pdf` — Playwright로 `/resume`를 인쇄(A4, 여백 16mm)해 `public/resume.pdf`를 만들고 커밋한다. CI에서는 만들지 않는다.
- 패키지 매니저: npm (`package-lock.json` 커밋). 바꾸지 않는다.
- 배포: Vercel 예정(`main` merge 때). v0.1은 로컬 확인만.
- 명령: `npm run lint`, `npm test`, `npm run build`는 반드시 있어야 한다(CI가 쓴다). 추가: `npm run pdf`.

## 라우트 (D10)
- `/` — 게임 월드(클라이언트 컴포넌트, Phaser).
- `/resume` — 텍스트 버전(서버 컴포넌트, JS 없이도 다 보임).
- `/resume.pdf` — `public/resume.pdf` 정적 파일.
- 기존 매거진 북 컴포넌트는 지우지 않고 쓰지 않는다.

## 유료 서비스
- 없음. 새로 넣는 패키지(phaser, zustand, vitest, @playwright/test, galmuri, pretendard)는 모두 무료 오픈소스다.

## 보안 원칙
- 비밀 값은 환경 변수로만. `.env.example`에 이름만 적는다. v0.1은 환경 변수가 없다.
- 운영 DB에 테스트가 연결되지 않게 한다(`.claude/rules/team.md` "DB 테스트"). v0.1은 DB가 없다.
- 전화번호는 저장소의 내용 파일·화면·PDF에 넣지 않는다(PM 답 Q1 전까지).
