# 경량화 판정 (QA, 개발 뒤)

- 판정: QA, 2026-12-14
- 비교: 고치기 전 `b99a186`(코드는 `9d0c083`과 같음) ↔ 고친 뒤 `5a41804`(개발 커밋 `0f72282` 그림 32px, `9b409ba` 글꼴 서브셋, `ba17efd` 렌더 줄이기·게임 청크 앞당기기, `5a41804` `?perf=1` 오버레이)
- 방법: 개발 보고 숫자를 쓰지 않고 QA가 직접 다시 쟀다. 고치기 전 숫자는 `git worktree`로 `b99a186`을 따로 빌드해 같은 스크립트로 쟀다(`tests/perf/baseline.md`와 0.1 kB 안에서 같다).
- 한계: 컨테이너에 브라우저가 없다. FPS·long task·준비까지 시간(G14)은 재지 못했다. 배포 뒤 팀장이 4장대로 잰다.

```bash
node tests/perf/measure-bundle.mjs --build      # 내려받는 양
npx vitest run tests/perf                       # 렌더 수·맵 굽기(이제 목표까지 늘 검사)
npm run lint && npx tsc --noEmit && npm test && npm run build
git diff b99a186 -- tests/acceptance            # 인수 테스트가 바뀌지 않았는지
```

## 1. 전후 표 (직접 잰 숫자)

### 내려받는 양 (`/`, kB = 1000바이트, JS·HTML·CSS는 gzip, woff2는 파일 크기)

| 항목 | 고치기 전 | 고친 뒤 | 변화 |
| --- | --- | --- | --- |
| preload 글꼴 합계 | 1,310.9 | **93.7** | -92.9% |
| └ Galmuri11 | 504.7 (한글 11,172자) | **13.1** (한글 380자) | |
| └ Pretendard 400 / 500 / 700 | 267.1 / 268.3 / 270.8 | **40.2** / 없음 / **40.4** | 500은 400으로 합침(3장 1번) |
| HTML | 8.1 | 8.1 | |
| CSS | 4.4 | 4.4 | |
| First Load JS (`next build` 표) | 101 | 101 | |
| First Load JS (스크립트 계산) | 100.9 | 101.4 | +0.5 |
| **첫 화면 합계** | **1,424.3** | **207.5** | -85.4% |
| Phaser 청크 | 315.5 (raw 1,192.7) | 315.5 (raw 1,192.7) | 그대로(커스텀 빌드 안 함) |
| 게임용 지연 청크 합계 | 319.8 (raw 1,202.6) | 333.5 (raw 1,277.6) | +13.7. 그림 JSON 청크 `732` 11.1(raw 69.2)이 늘었다. `?perf=1`에서만 받는 오버레이 청크 2.3도 여기 들어 있다(실제로는 331.2) |
| **게임 준비까지 합계** | **1,744.2** | **541.1** | -69.0% |
| `/resume` First Load JS | 87.6 | 87.7 | Phaser·게임 청크 안 받음 |

### 프레임·걸음마다 하는 일 (`npx vitest run tests/perf`, jsdom)

| 항목 | 고치기 전 | 고친 뒤 |
| --- | --- | --- |
| 카메라 알림 60번: React commit | 0 | 0 |
| 카메라 알림 60번: 레이아웃 읽기 | 120 | 0 |
| 카메라 알림 60번: style 쓰기 | 300 | 83 (바뀐 값만) |
| 카메라 알림 60번: **강제 동기 레이아웃** | **60** | **0** |
| 걸음 20번: React commit | 20 | 6 |
| 걸음 20번: GameCanvas / Hud / Minimap / Bubble / TouchControls 렌더 | 20 / 20 / 20 / 20 / 20 | **0 / 1 / 0 / 5 / 5** (구역 바뀜 1, 대상 바뀜 5) |
| 걸음 20번: 카메라 구독 다시 걸기 | 10 | 0 |
| 걸음 20번: 강제 동기 레이아웃 | 80 | 0 |
| 맵 바닥 굽기 그리기 명령 | 3,664(v0.1) / v0.2를 칸마다 칠하면 170,012 | 타일 24장 + 찍기, 약 **4,360** (`RenderTexture.batchDrawFrame`) |
| 장면 오브젝트 / 텍스처 | 54 / 30 | 54 / 30 이하(같은 그림 소품은 텍스처를 같이 쓴다) |

jsdom에는 ResizeObserver가 없어 말풍선 크기 읽기 경로는 따로 가짜 ResizeObserver로 검사했다(`tests/unit/bubble-camera.test.tsx`).

### 동작 확인

| 명령 | 결과 |
| --- | --- |
| `npm run lint` | 통과(경고 1: `components/header.tsx:61`, 쓰지 않는 옛 파일, 이번 변경과 무관) |
| `npx tsc --noEmit` | 통과 |
| `npm test` | 18개 파일, **124개 통과**(개발 보고 120 + QA가 더한 4) |
| `npm run build` | 통과(`measure-bundle.mjs --build`) |
| `PERF_STRICT=1 npx vitest run tests/perf` | 4개 통과(이제 STRICT가 기본이라 같은 결과) |
| `git diff b99a186 -- tests/acceptance` | 바뀐 것 없음 |
| 새 STRICT 테스트를 고치기 전 코드(`b99a186`)에서 돌림 | 7개 실패 → 회귀를 잡는다는 것을 확인 |

## 2. 목표별 판정 (`tests/perf/baseline.md` 5장)

| # | 목표 | 고친 뒤 | 판정 | 근거 |
| --- | --- | --- | --- | --- |
| G1 | preload 글꼴 ≤ 150 kB | 93.7 kB | 통과 | measure-bundle 4장·6장 |
| G2 | Galmuri ≤ 60 kB | 13.1 kB | 통과 | measure-bundle 4장 |
| G3 | 첫 화면 합계 ≤ 300 kB | 207.5 kB | 통과 | measure-bundle 6장 |
| G4 | First Load JS ≤ 105 kB | 101 kB(계산 101.4) | 통과 | next build 표 |
| G5 | Phaser 지연 유지, `/resume`에서 안 받음 | 지연, 첫 화면 script에 없음, `/resume` 87.7 kB | 통과(커스텀 빌드는 안 해서 gzip 315.5 그대로. 커스텀 빌드는 조건부 목표라 미달 아님) | measure-bundle 3장 |
| G6 | Phaser 요청을 하이드레이트 직후 1단으로 | `world-app.tsx:25-31` next/dynamic 로더에서 `preloadGame()`을 함께 부른다 → `game-canvas` 청크와 같은 때 시작 | 통과(코드 검토). 실제 시점은 확인 못 함 → 4장 `phaser-start` | 코드 |
| G7 | 카메라 알림 React commit 0 | 0 | 통과 | render-count(늘 검사) |
| G8 | 카메라 알림 강제 동기 레이아웃 0 | 0 | 통과 | render-count(STRICT) |
| G9 | 걸음 20번 Hud ≤ 구역 바뀐 횟수 | 1 ≤ 1 | 통과 | render-count(STRICT) |
| G10 | GameCanvas 렌더 / 구독 다시 걸기 0 / 0 | 0 / 0 | 통과 | render-count(STRICT) |
| G11 | TouchControls ≤ 대상 바뀐 횟수 | 5 ≤ 5 | 통과 | render-count(STRICT) |
| G12 | 캔버스 해상도 그대로(DPR 반영 안 함) | `game/start.ts` 설정 안 바뀜(RESIZE, pixelArt, roundPixels) | 통과 | 코드 검토 |
| G13 | 바닥 굽기 ≤ 6,000 명령, 타일 텍스처 + 찍기 | 약 4,360, `RenderTexture` + `batchDrawFrame` | 통과 | map-bake(STRICT) |
| G14 | 실제 브라우저: 걷는 동안 평균 ≥ 55 FPS, 50 ms 넘는 프레임 0개/10초, ready ≤ 2.5 s | 못 잼 | **확인 못 함** | 4장 |

G1~G13 통과 13개, G14 확인 못 함 1개.

## 3. 코드 검토에서 본 것

### 머지 전에 정할 것

1. **기술 칩 굵기 500 → 400이 디자인 기준과 다르다.** `app/globals.css:198-199`(`.chip` `font-weight: 400`), `app/layout.tsx:18-27`(Pretendard 500 파일 뺌). `docs/design.md:52`(굵기 "500(칩)")와 `:78`(Chip "14/500")은 그대로다. 글꼴은 디자인 담당이 정하는 일이라 개발이 혼자 바꿀 수 없다. 성능 목표와는 무관하다.
   - `[질문] 받는 역할: 디자인` — A) 400으로 합치는 것을 받아들이고 `docs/design.md` 52·78줄을 400으로 고친다(추가 내려받기 0). B) 500을 되살린다: 개발이 `scripts/subset-fonts.mjs` FONTS에 Medium을 더하고 `preload: false`로 둔다(약 40 kB, 첫 화면 preload에는 안 들어감). 추천 A — 14px에서 차이가 작고, 첫 화면 목표에 여유가 남는다.

### 확인한 것 (문제 없음)

- **글꼴 서브셋 빠진 글자**: `scripts/subset-fonts.mjs`가 content/*.json 문자열 전부, components·app·game·lib의 문자열·템플릿·JSX 글자(주석 제외), CSS, ASCII 0x20~0x7E, 자주 쓰는 기호를 모은다(516자, 한글 380자). QA가 따로 모든 소스 파일 전체 글자(주석 포함)와 비교했더니 서브셋에 없는 129자는 모두 주석 안 글자였다(`world-app.tsx:183`, `lib/world.ts:53-61`의 줄 끝 주석 등). 오류·빈 화면 문구(`status-screens.tsx`), `/resume`(`app/resume/page.tsx` + resume.json), 메타데이터(`app/layout.tsx`), 숫자·기호·영문 모두 들어 있다. 입력란이 없어 사용자가 새 글자를 칠 일도 없고, `toLocale*`·`Intl` 같은 실행 중 만들어지는 글자도 없다.
  - `tests/unit/font-subset.test.ts`는 content 글자와 소스 문구(같은 수집 함수)가 세 서브셋에 모두 있는지 검사한다. 내용을 바꾸고 서브셋을 다시 만들지 않으면 실패하므로 회귀를 막는다. 다만 수집 함수와 같은 규칙으로 검사하므로, 수집 규칙 밖(예: 앞으로 생길 `.md` 내용 파일)은 잡지 못한다.
  - `measure-bundle.mjs`의 "실제로 쓰는 한글 음절 489자"는 주석까지 센 숫자다(QA 스크립트 한계). 빠진 글자가 있다는 뜻이 아니다.
- **말풍선**(`components/world/bubble.tsx`): left·top은 맵 기준으로 대상·플레이어가 바뀔 때만 쓰고, 카메라는 `transform`만 바꾼다. 크기는 ResizeObserver 값. 구독은 마운트 때 한 번. 기존 `bubble.test.tsx` 3개(대화상자를 닫은 뒤 다시 플레이어 위 포함) 통과. QA가 `bubble-camera.test.tsx` 4개를 더했다: 카메라 이동 때 left·top 그대로·transform만, 대각선 위 플레이어(크기 0이면 실패하는 경우), 대화상자 닫은 뒤 지금 카메라로 바로 놓임, 말풍선이 사라지면 ResizeObserver를 끊음. 등장 애니메이션(`bubble-pop`)은 자식 `.bubble-box`에 있어 `.bubble`의 transform과 겹치지 않는다.
- **`data-player-x/y`·`data-zone`**(`world-app.tsx:116-128`): store 구독 한 곳에서 같은 시점에 함께 쓴다. render-count 걸음 테스트에 "setPlayer 직후 DOM 속성 = store 값"을 더해 20걸음 모두 맞았다. e2e `startTrail`은 같은 값 중복을 걸러 내므로 영향 없음.
- **미니맵 플레이어 점**: store 구독으로 `transform`을 쓴다. 같은 테스트에서 20걸음 모두 store 위치와 맞았다. **큰 지도**: `LiveMapDialog`가 열려 있을 때만 `player`·`zoneId`를 구독한다(`world-app.tsx:37-42`).
- **RenderTexture 굽기**(`game/start.ts:120-145`): 바닥 2048×896(64×28칸 × 32px, WebGL 4096 이하). 타일 키 `tile-<이름>`은 `makeTexture`가 `textures.exists`로 한 번만 만든다(같은 키 두 번 add 없음). 타일 24장은 모두 불투명이라 바닥에 구멍이 없다(QA가 JSON으로 확인). 그림자(alpha 0.25)는 스프라이트에만 있고 `fillStyle(color, alpha)`로 칠한다. 소품 앞뒤는 `depthOfRow(y)` 그대로. 다시 시도(`attempt` 키 변경)는 `game.destroy(true)` 뒤 새 Phaser.Game이라 텍스처 관리자가 따로라 키가 겹치지 않는다. `preloadGame()`은 실패하면 Promise를 비워 다시 시도할 수 있다.
- **`?perf=1` 오버레이**(`components/world/perf-overlay.ts`): 주소에 `perf=1`이 있을 때만 dynamic import(빌드에서 별도 청크 `610`, 2.3 kB). 키 이벤트를 받지 않는다. `document.body`에 붙어 `.world` 포인터 처리와 떨어져 있다. "다시 재기" 버튼과 `window.__perf.reset()`이 있다. React state를 쓰지 않고 0.5초마다 `textContent`·`data-perf-*`에 쓴다.
- **`/resume`과 PDF**: `app/resume/`, `public/resume.pdf`, `content/`, `scripts/make-pdf.mjs`는 바뀌지 않았다. `v0.1-pdf.test.ts` 통과. `/resume`의 굵기는 400·700만 쓴다.

### 작은 위험 (반려 아님, 기록만)

1. `components/world/game-preload.ts:12` 글꼴 대기 3초 → 1초. 느린 모바일에서 1초 안에 Galmuri(13.1 kB)를 못 받으면 맵 구역 표지가 대체 글꼴로 한 번 그려지고 바뀌지 않는다. 파일이 작고 preload라 가능성은 낮다.
2. 바닥이 RenderTexture(GPU 프레임버퍼)가 되었다. WebGL 컨텍스트를 잃었다 되찾으면(모바일 백그라운드 등) 바닥 내용이 지워질 수 있다. 예전 바닥은 캔버스 텍스처라 다시 올라갔다. 브라우저에서만 확인할 수 있다.
3. `?perf=1`일 때 오버레이가 왼쪽 아래에 있어 모바일 화면에서 "다시 재기" 버튼이 터치 방향키 일부를 가릴 수 있다. 측정 모드에서만 생긴다.
4. 오버레이의 long task 수(`buffered: true`)는 브라우저에 따라 오버레이를 켜기 전(Phaser 파싱 때) 것이 빠질 수 있다. 시작 비용은 "준비"·"Phaser"·"create" 시점으로 본다.
5. 게임용 지연 청크가 13.7 kB(gzip) 늘었다(그림 JSON). 첫 화면에는 없다.

## 4. 배포 뒤 팀장이 원격 브라우저로 확인할 것 (G14)

`https://<배포 주소>/?perf=1`을 연다. 값은 오버레이 글자, 오버레이 요소의 `data-perf-*` 속성, `window.__perf`로 읽는다.

| # | 확인 | 방법 | 통과 기준 |
| --- | --- | --- | --- |
| B1 | 준비까지 시간 | 캐시 없이 새로 열고 `data-perf-ready` | 데스크톱 **≤ 2,500 ms** |
| B2 | Phaser 요청 시작(G6) | `data-perf-phaser-start`, 네트워크 탭이나 `performance.getEntriesByType("resource")`에서 `game-canvas` 청크와 Phaser 청크 시작 시각 | Phaser 요청이 `game-canvas` 청크와 거의 같은 때(차이 ≤ 50 ms). 예전처럼 `game-canvas` 청크가 끝난 뒤가 아님 |
| B3 | 글꼴 | `data-perf-fonts-ready`, resource 목록의 woff2 | woff2 3개, 합계 ≤ 150 kB, 구역 표지가 Galmuri로 보임 |
| B4 | 걷는 동안 FPS | 준비 뒤 "다시 재기" → 오른쪽 방향키를 10초 누름 → `data-perf-fps-avg`, `data-perf-over50`, `data-perf-frame-p95` | 평균 **≥ 55 FPS**, 50 ms 넘는 프레임 **0개/10초**, p95 ≤ 20 ms |
| B5 | 서 있을 때 | "다시 재기" → 5초 가만히 | 평균 ≥ 58 FPS, 50 ms 넘는 프레임 0개 |
| B6 | 시작할 때 long task | `data-perf-longtasks`, `data-perf-longtask-ms`, `data-perf-create` | `create` ≤ 100 ms. long task 합계는 기록만(고치기 전과 비교) |
| B7 | 캔버스 | `data-perf-canvas-css`, `data-perf-canvas-px`, `data-perf-dpr`, `data-perf-renderer` | css 크기 = px 크기(G12), renderer `webgl` |
| B8 | 화면 확인 | 스크린숏 | 도트가 촘촘해졌고(32px 원본) 보이는 크기는 예전과 같음. 말풍선이 대상 위에 붙어 카메라와 함께 움직임. 미니맵 점·큰 지도(M) 위치가 플레이어와 맞음. 기술 칩 글자 굵기는 3장 결정대로 |
| B9 | 크기별 | 1920×1080, 390×844(모바일) | B4 기준을 데스크톱에서 만족. 모바일은 기록만 |
| B10 | `/resume` | `/resume` 열기, PDF 받기 | 화면·PDF가 예전과 같음. 네트워크에 Phaser 청크 없음 |
| B11 | `?perf=1` 없을 때 | 그냥 `/` | 오버레이 없음, 오버레이 청크(`perf-overlay`) 요청 없음 |

### 원격 브라우저 측정의 한계

- 원격 브라우저는 GPU 없이 소프트웨어 GL(SwiftShader 등)로 그릴 수 있다. 그러면 FPS 절대값이 실제 PC보다 낮게 나온다. B4·B5가 미달이면 같은 원격 브라우저에서 고치기 전 배포(또는 `b99a186` 미리보기)와 나란히 재서 **개선 폭**으로 판단하고, 절대값 판정은 희수 님 PC 확인으로 넘긴다.
- 원격 브라우저의 네트워크·CPU가 실제 사용자와 다르다. 준비까지 시간(B1)은 캐시 없이 3번 재서 가운데 값을 쓴다.
- 창이 보이지 않거나 탭이 백그라운드면 rAF가 멈추거나 느려져 FPS가 틀린다. 오버레이 `elapsed`와 `frames`로 프레임이 실제로 돌았는지 확인한다(10초에 500프레임 이상).
- 원격 브라우저에서 키를 "누르고 있기"가 안 되면 방향키를 짧게 여러 번 누른다. 이때 FPS는 걷기와 서 있기가 섞인 값이라고 적는다.
- 실제 체감(끊김이 없어졌는지)은 마지막에 PM(희수 님)이 자기 PC와 휴대폰에서 확인한다.

## 5. QA가 바꾼 것

- `tests/perf/render-count.test.tsx`, `tests/perf/map-bake.test.ts`: `STRICT = true`(기본 `npm test`에서 목표 강제). 걸음 테스트에 "상태 속성·미니맵 점 = store", "Minimap 렌더 0", "Bubble 렌더 ≤ 대상 바뀐 횟수"를 더했다. 맵 굽기에 "v0.2 타일을 써야 함"을 더했다.
- `tests/unit/bubble-camera.test.tsx`(새 파일, 4개): 말풍선 transform·ResizeObserver 회귀.
- 이 문서.
