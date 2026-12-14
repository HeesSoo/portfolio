# 아이디어와 확정 사항

작성·관리: 기획 담당. 근거: PM(희수) 요청, `docs/decisions.md`(시안 1차 검토 2026-12-14), 원문 `docs/source/career.txt`.

## 한 줄 소개
문희수(Frontend Developer)의 포트폴리오·경력기술서를 ZEP처럼 2D 탑다운 월드를 걸어 다니며 시간순으로 보는 웹사이트. 같은 내용을 텍스트 버전과 PDF로도 제공한다.

## 사용자
- 채용 담당자·면접관. 서류 검토 때 한 번, 면접 전에 다시 한 번 연다.
- 주 기기: PC(키보드). 보조: 모바일(가상 조이스틱, 또는 텍스트 버전).
- 게임을 하지 않고 빨리 읽고 싶은 사람은 첫 Tab·HUD 버튼으로 텍스트 버전(`/resume`)이나 PDF로 바로 간다.

## v0.1에 꼭 들어갈 것
1. 게임 월드 `/`: 입구(내 정보) → 회사별 전시관(업무 프로젝트 9개, 시간순) → 사이드 정원(Reviewer) → 출구(Contact). 걷기, 살펴보기, 팝업 3종(내 정보·프로젝트·Contact), HUD 진행 표시, 미니맵, 큰 지도(M), 도움말(?).
2. 텍스트 버전 `/resume`: JS 없이도 모든 내용이 보이는 한 페이지.
3. PDF 다운로드: `/resume`를 인쇄용 CSS로 만든 `public/resume.pdf`.
4. 모든 내용은 `content/resume.json` 하나에서 나온다. 원문 사실을 글자 그대로 옮기고 지어내지 않는다.
5. 접근성(키보드만으로 사용, 대화상자 규칙, 대체 경로)과 모바일(<768px) 대응.
6. 로컬에서 `npm run dev`·`npm run build`·`npm test`로 확인할 수 있다.

## 하지 않을 것
- 전화번호 노출(PM 답 전까지 웹·PDF·JSON 모두).
- GitHub 프로필·블로그·LinkedIn 링크(GitHub 프로필은 PM 답 대기).
- 원문에 없는 문구: 총 경력, N년차, 현재 회사, 관심 분야, 핵심 역량, 성과 수치(08 외).
- 사진(픽셀 캐릭터로 대신), 회원·로그인, 방명록, 방문 통계, 다국어, 사운드.
- 외부 에셋 내려받기(kenney.nl은 이 환경에서 403) — 타일·캐릭터는 코드로 그린다.
- 유료 외부 서비스, DB, 서버 API.
- 배포(Vercel은 예정만. v0.1은 로컬 확인).

## 기존 소스
- 저장소 `/home/user/portfolio`: Next.js 14.2.3(App Router), Tailwind 3, TypeScript.
- 지금 `/`(`app/page.tsx`)는 매거진 북 실험 화면이다. `/`를 게임 월드로 바꾼다(D10).
- 매거진 북 파일(`components/magazine-book.tsx`, `book-page.tsx`, `page-*.tsx`, `card.tsx`, `header.tsx`, `main.tsx`, `hooks/useTouchNavigation.ts`)은 지우지 않고 쓰지 않는다.
- 다른 라우트·서버 규칙·데이터는 없다.

## 아직 정하지 않은 것 (결정 필요 — PM 답 대기)
| 번호 | 질문 | 선택지 | 현재 기본값(답 전까지) |
|---|---|---|---|
| Q1 | 전화번호를 웹·PDF에 보일까? | A) 보인다 B) 보이지 않는다 | B. `content/resume.json`에 필드도 두지 않는다 |
| Q2 | Contact에 GitHub 프로필(github.com/HeesSoo)을 넣을까? | A) 넣는다(출구에 이정표 추가) B) 넣지 않는다 | B. 출구에 GitHub 이정표 없음 |
| Q3 | 원문 표기 확인(`docs/content-review.md` "PM 확인 목록") | 항목별 | 원문 그대로 옮긴다 |
