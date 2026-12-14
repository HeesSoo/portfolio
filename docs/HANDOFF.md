# 인계 메모

v0.1의 마지막 이슈에서 기획 담당이 채우고, 개발 담당이 실행 방법을 보탠다(개발이 고칠 수 있는 유일한 docs 파일). 이후 큰 묶음이 끝날 때마다 고친다.

## 실행 방법
- 설치: `npm ci` (Node 20 이상, 패키지 매니저는 npm)
- 개발 서버: `npm run dev` → http://localhost:3000 (`/` 게임 월드, `/resume` 텍스트 버전, `/resume.pdf` PDF)
- 검사: `npm run lint` / `npm test`(Vitest: `tests/acceptance/*.test.ts`·`tests/unit/`) / `npm run build`
- 운영처럼 띄우기: `npm run build && npm run start`
- 화면 인수 테스트: `npx playwright install chromium` 한 번 → `npm run test:e2e` (설정 `playwright.config.ts`가 빌드·서버를 직접 띄운다. 기본 `npm test`에는 들어 있지 않다)
- PDF 다시 만들기: `content/resume.json`을 고친 뒤 `npm run pdf` → `public/resume.pdf`를 함께 커밋한다(pdfkit, 브라우저 필요 없음, Pretendard 내장)
- 환경 변수: 없음(v0.1은 외부 서비스·DB를 쓰지 않는다)

## 폴더 구조와 주요 파일
- `content/resume.json` — 화면·PDF에 나오는 모든 글(원문 `docs/source/career.txt`에서 옮김). 글을 고칠 곳은 여기 하나
- `content/world.json` — 맵 크기·시작점·구역 x 범위·대상(전시대·NPC·우체통 등) 위치와 이름, 맵 장식 배치
- `app/layout.tsx` 글꼴(next/font/local: Galmuri11·Pretendard)·메타 / `app/page.tsx` `/` 게임 + noscript / `app/resume/` 텍스트 버전과 인쇄 CSS / `app/globals.css` 토큰·HUD·팝업·모바일 스타일
- `components/world/` — 게임 화면 React 부분: `world-app.tsx`(상태·키보드·살펴보기), `game-canvas.tsx`(Phaser를 dynamic import, WebGL→캔버스→오류), `hud.tsx`·`minimap.tsx`·`bubble.tsx`·`touch-controls.tsx`, 팝업 `dialog.tsx`(공통: 포커스 가두기·ESC·포커스 복원)와 `about-`·`project-`·`contact-`·`map-`·`help-dialog.tsx`, `status-screens.tsx`(로딩·오류)
- `game/start.ts` — Phaser 장면(맵 그리기, 타일 단위 이동, 카메라). 화면 상태는 저장소로만 알린다
- `lib/world.ts` — 게임 규칙 순수 함수(`canMoveTo`·`pickTarget`·`progressLabel`·`motionSettings`·구역 계산) / `lib/store.ts` 상태(zustand) / `lib/content.ts` JSON 타입 / `lib/pixel-art.ts`·`lib/map-colors.ts` 픽셀 그림과 타일 색 / `lib/input.ts`·`lib/game-bus.ts`·`lib/clipboard.ts`
- `scripts/make-pdf.mjs` — `npm run pdf`
- `tests/acceptance/` 인수 테스트(QA 담당) / `tests/unit/` 화면 부품 단위 테스트(jsdom)
- 예전 매거진 북 파일(`components/magazine-book.tsx` 등)은 남겨 두었고 `app/`에서 쓰지 않는다(D10)

## 완성된 요구사항 (REQ ID)

## 희수 님이 직접 확인할 것
- [DB] (예) 운영 DB에 새 필드가 필요한지, 백업 뒤 적용
- [화면] (예) 실제 휴대폰에서 S-03 글자 크기
- [배포] (예) 배포 사이트에 새 환경 변수 추가

## 미완성·알려진 문제

## 문서와 달라진 점과 이유
- PDF: `docs/tech-stack.md`는 Playwright 인쇄로 만든다고 적었지만, 작업 환경에 브라우저가 없어 팀장 결정으로 pdfkit(`scripts/make-pdf.mjs`)으로 `content/resume.json`에서 바로 만든다. `/resume`의 인쇄 CSS(A4·16mm)는 그대로 둔다

## 다음에 하면 좋을 일
