# 경량화 기준 측정 (고치기 전)

- 측정: QA, 2026-12-14
- 코드: 브랜치 `claude/project-thread-qi2onc` HEAD `bd93d8e`. 코드는 `origin/main` `9d0c083`과 같다(HEAD는 디자인 파일만 바꿨다).
- PM 요청(희수): "경량화가 필요해. 지금 너무 무거워서 웹사이트를 틀면 끊겨."
- 원래 `docs/perf/baseline.md`에 둘 문서다. QA는 `docs/`에 쓸 수 없어 여기에 둔다. 기획이 옮겨도 된다.
- 한계: 컨테이너에 Chromium이 없어 실제 FPS, long task, 첫 화면까지 걸린 시간은 재지 못했다. 아래 표는 빌드 결과물과 코드, jsdom 측정으로 얻은 숫자다. 실제 브라우저에서 잴 항목은 6장에 있다.

## 0. 다시 재는 방법 (개발 뒤에도 같은 명령)

```bash
npm run build && node tests/perf/measure-bundle.mjs       # 내려받는 양 표 (--build: 빌드까지, --json: 비교용 JSON)
npx vitest run tests/perf                                 # 프레임·걸음마다 렌더 수, 맵 굽기 (결과를 출력만)
PERF_STRICT=1 npx vitest run tests/perf                   # 5장 목표까지 검사. 지금 코드에서는 실패하는 것이 정상
```

- `tests/perf/render-count.test.tsx`: `/`(WorldApp)를 jsdom에 그린다. Phaser 캔버스는 "준비됨"만 알리는 가짜로 바꾼다. 카메라 알림과 걸음마다 컴포넌트 렌더 수, DOM 읽기·쓰기 순서를 센다.
- `tests/perf/map-bake.test.ts`: 맵 바닥 굽기의 순수 계산 시간과 그리기 명령 수, 장면 오브젝트 수를 센다.
- 두 테스트 모두 기본 `npm test`에 들어간다(합쳐 약 0.3초). 지금 지키고 있는 기준만 늘 검사한다. 하나는 카메라 알림에 React commit 0번이고, 다른 하나는 맵 텍스처 4096px 이하, 오브젝트 100개 이하다. 개발 목표는 `PERF_STRICT=1`일 때만 검사한다. 경량화 PR이 목표를 맞추면 두 파일의 `STRICT`를 `true`로 바꿔 회귀를 막는다(파일 안 TODO).

## 1. 내려받는 양 (`node tests/perf/measure-bundle.mjs`)

kB = 1000바이트로, Next 빌드 출력과 단위가 같다. gzip은 zlib 레벨 9로 쟀고, woff2는 이미 압축된 파일이라 원본 크기를 적었다.

### 라우트별 First Load JS (`next build` 출력)

| 라우트 | First Load JS | 페이지 JS |
| --- | --- | --- |
| `/` | **101 kB** | 13.2 kB |
| `/resume` | 87.6 kB | 0.18 kB |
| `/_not-found` | 88.3 kB | 0.87 kB |
| 공통 | 87.4 kB | `117-…` 31.7 kB, `fd9d1056-…` 53.6 kB |

스크립트로 계산한 값도 `/` 100.9 kB로 같다. First Load JS 자체는 크지 않다.

### 큰 청크 (raw / gzip / brotli)

| 파일 | raw | gzip | br | 불리는 때 |
| --- | --- | --- | --- | --- |
| `8f005c66.…js` (**Phaser 3.90 전체**) | **1192.7 kB** | **315.5 kB** | 252.1 kB | 지연: `game-canvas.tsx → @/game/start` dynamic import |
| `fd9d1056-…js` (React DOM) | 172.8 kB | 53.6 kB | 46.3 kB | 첫 화면 |
| `117-…js` (Next 런타임) | 124.4 kB | 31.7 kB | 27.4 kB | 첫 화면 |
| `app/page-…js` (`/` 화면 코드) | 42.3 kB | 13.2 kB | 11.5 kB | 첫 화면 |
| `53.…js` (`game/start.ts`) | 8.1 kB | 3.3 kB | 3.0 kB | 지연(Phaser와 함께) |
| `176.…js` (`game-canvas.tsx`) | 1.8 kB | 1.0 kB | 0.9 kB | 지연: `world-app.tsx → ./game-canvas` |

`framework-…`, `main-…`, `polyfills-…`는 pages 라우터용이거나 nomodule이라 앱 라우트 첫 화면에는 불리지 않는다.

### Phaser를 불러오는 순서

1. `/` HTML과 첫 화면 JS를 받아 하이드레이트한다.
2. `world-app.tsx:98-102` effect에서 `zoneFont`를 state로 넣고 다시 렌더한다.
3. `world-app.tsx:202`에서 `GameCanvas`(next/dynamic, ssr:false)를 그린다. 이때 `176.js`를 받는다.
4. `game-canvas.tsx:46-50` effect에서 Galmuri 글꼴 로드(최대 3초)와 `import("@/game/start")`(`53.js` + Phaser 1.19 MB)를 함께 기다린다.
5. `startGame`에서 Phaser를 만들고 `create()`에서 텍스처를 굽는다. 그 뒤 `onReady`로 `status: ready`가 된다.

Phaser는 첫 화면 script에 없다(지연 로딩은 맞음). 다만 요청이 3단 폭포(페이지 JS → 176.js → 53.js+Phaser)라서 하이드레이트가 끝나야 시작한다. 1.19 MB(raw)는 받은 뒤 메인 스레드에서 파싱하고 실행한다. 모바일에서는 긴 작업(long task)일 가능성이 크다(브라우저에서 확인 필요).

### 글꼴 (`app/layout.tsx:7-24`, next/font/local)

| 파일 | 원본 | 크기 | `/`에서 preload | 글리프 | 그중 한글 음절 |
| --- | --- | --- | --- | --- | --- |
| Galmuri11 | `galmuri/dist/Galmuri11.woff2` | **504.7 kB** | 예 | 20,968 | 11,172 (전체) |
| Pretendard Bold | `woff2-subset/…Bold.subset` | 270.8 kB | 예 | 4,381 | 2,780 |
| Pretendard Medium | `woff2-subset/…Medium.subset` | 268.3 kB | 예 | 4,381 | 2,780 |
| Pretendard Regular | `woff2-subset/…Regular.subset` | 267.1 kB | 예 | 4,381 | 2,780 |

- 화면과 내용에서 실제로 쓰는 한글 음절은 **465자**다(content/, components/, app/, lib/ 문자열 기준). Galmuri11에는 한글 11,172자와 일본어·한자 등이 들어 있어 99% 이상을 쓰지 않는다.
- 4개 모두 `/`와 `/resume` 두 곳에서 preload한다(layout 수준). 합계는 **1,310.9 kB**다.
- Pretendard Medium(500)은 `.chip`(`app/globals.css:198`, 대화상자 기술 칩) 한 곳에서만 쓰고 첫 화면에는 없다.
- Galmuri는 게임 시작을 막는다. `game-canvas.tsx:46-50`이 글꼴 로드를 최대 3초까지 기다린 뒤 Phaser를 시작한다.

### public/

| 파일 | 크기 | 첫 화면에 같이 불림 |
| --- | --- | --- |
| `/resume.pdf` | 140.6 kB | 아니오. `<a href download>`라서 누를 때만 받는다 |
| `/next.svg`, `/vercel.svg` | 1.4 kB, 0.6 kB | 아니오(쓰지 않는 기본 파일) |

### 합계 (`/`)

| 항목 | 크기 |
| --- | --- |
| HTML (gzip) | 8.1 kB |
| CSS (gzip) | 4.4 kB |
| First Load JS (gzip) | 100.9 kB |
| preload 글꼴 | **1,310.9 kB** |
| **첫 화면 합계** | **1,424.4 kB** (그중 92%가 글꼴) |
| 게임용 지연 청크 (gzip) | 319.8 kB (raw 1,202.5 kB) |
| **게임 준비까지 합계** | **1,744.2 kB** |

## 2. 프레임·걸음마다 하는 일 (`npx vitest run tests/perf`)

### 카메라 알림 60번 (움직이는 약 1초, 말풍선이 보일 때)

| 항목 | 값 |
| --- | --- |
| React commit | 0 |
| Hud / Minimap / Bubble / TouchControls 렌더 | 0 / 0 / 0 / 0 |
| 레이아웃 읽기(`offsetWidth`·`offsetHeight`) | 120 (프레임마다 2) |
| style 쓰기 | 300 (프레임마다 5: 미니맵 width·height·transform, 말풍선 left·top) |
| **쓰기 뒤 읽기(강제 동기 레이아웃)** | **60 (프레임마다 1)** |

### 걸음 20번 (입구 → 디케이비엠시관, 걸음 사이 카메라 알림 6번)

| 항목 | 값 |
| --- | --- |
| 구역이 바뀐 횟수 / 말풍선 대상이 바뀐 횟수 | 1 / 5 |
| React commit | 20 (걸음마다 1) |
| GameCanvas / Hud / Minimap / Bubble / TouchControls 렌더 | **20 / 20 / 20 / 20 / 20** |
| 카메라 구독 다시 걸기(`bus.onCamera`) | 10 |
| 쓰기 뒤 읽기(강제 동기 레이아웃) | 80 |

실제 걸음 속도는 `STEP_MS` 110 ms(`game/start.ts:37`)라 초당 약 9걸음이다. 그래서 움직이는 동안 React는 **초당 약 9번 화면 전체(WorldApp 아래 5개 컴포넌트)를 다시 그리고**, **초당 약 60번 강제 동기 레이아웃**이 생긴다.

### 시작할 때 맵 굽기 (`map-bake.test.ts`)

| 항목 | 값 |
| --- | --- |
| 맵 | 64×28칸, 바닥 텍스처 2048×896(4096 이하), RGBA 7.3 MB |
| 지금 `tileColor` 전체 1회 | 0.9 ms (node) |
| 지금 그리기 명령 | 3,664 |
| v0.2 그림(32px, `design/art/pixel-art-32.json`)을 지금처럼 칸마다 사각형으로 칠할 때 | 사각형 85,006개, 명령 **170,012** |
| v0.2를 타일 텍스처 24장 + 칸마다 찍기로 할 때 | 명령 4,360 |
| 장면 오브젝트 | 54 (이미지 44, 구역 표지 Text 5 + Rectangle 5), 텍스처 30, 프레임마다 다시 칠하는 사각형 0 |

장면은 작다. 그리기 호출 수는 지금 끊김의 원인이 아니다. 다만 v0.2 그림을 지금 방식으로 넣으면 시작할 때 명령이 46배로 늘어난다(디자인 인계 `design/handoff/v0.2-art.md` 5장에도 같은 경고가 있다).

## 3. 원인 후보 순위

### 영향 큼

1. **글꼴 1.31 MB를 첫 화면에 preload하고, 게임 시작이 Galmuri(504.7 kB)를 기다린다.**
   - 근거: `app/layout.tsx:7-13`(Galmuri11 전체, `preload: true`), `app/layout.tsx:15-24`(Pretendard 3굵기, preload 기본값 true), `components/world/game-canvas.tsx:46-50`(글꼴 최대 3초 대기 뒤 Phaser 시작). 쓰는 한글은 465자인데 Galmuri11에는 11,172자가 있다.
   - 고칠 방향: Galmuri를 쓰는 글자(내용과 UI 문자열 + ASCII + 기호)로 서브셋한다. 이미 받은 `.woff2`를 빌드 전에 줄이는 스크립트를 쓰거나 손으로 줄인 파일을 저장소에 둔다. Pretendard는 첫 화면에 쓰는 굵기만 preload하고(Medium은 `preload: false` 또는 400·700으로 합치기) `woff2-dynamic-subset`(unicode-range로 나뉜 파일)을 검토한다.
2. **Phaser 전체 빌드 1.19 MB(gzip 315.5 kB)를 3단 폭포로 늦게 받아 메인 스레드에서 한 번에 파싱·실행한다.**
   - 근거: `game/start.ts:2`(`import * as Phaser from "phaser"` 전체 빌드: 물리·사운드·타일맵 등 안 쓰는 모듈 포함), `components/world/world-app.tsx:22`·`:98-102`·`:202`(dynamic → zoneFont state → 렌더), `components/world/game-canvas.tsx:50`(effect에서 다시 import).
   - 고칠 방향: (a) Phaser 요청을 하이드레이트 직후 바로 시작한다(`WorldApp` 마운트 때 `import("@/game/start")`를 먼저 부르기, 또는 `<link rel="prefetch">`). 폭포를 1단으로 줄인다. (b) D1(Phaser 유지)을 지키며 줄이려면 Phaser 커스텀 빌드(`phaser/src/phaser-core` + webpack DefinePlugin 플래그)를 쓴다. (c) Phaser를 Canvas 2D 직접 구현으로 바꾸는 것은 D1 변경이라 팀장이 결정할 일이다.
3. **움직이는 동안 프레임마다 강제 동기 레이아웃 1번(초당 60번).**
   - 근거: `game/start.ts:186`·`:190-193`(POST_RENDER마다 카메라 알림), `components/world/minimap.tsx:18-25`(알림마다 `width`·`height`·`transform` 쓰기), `components/world/bubble.tsx:26`(알림마다 `offsetWidth`·`offsetHeight` 읽기), `bubble.tsx:27-28`(`left`·`top` 쓰기 → 레이아웃·페인트). `bubble.tsx:32`의 effect 의존성에 `player`가 있어 걸음마다 구독을 다시 건다. 그러면 말풍선 리스너가 Set 맨 뒤로 가서 "미니맵 쓰기 → 말풍선 읽기" 순서가 된다. 측정에서 쓰기 뒤 읽기가 60/60이었다.
   - 고칠 방향: 말풍선 크기는 대상이 바뀔 때 한 번만 재서 캐시한다. 위치는 `transform: translate(...)`로 옮긴다(레이아웃 없이 합성만). 미니맵 `width`·`height`는 카메라 크기가 바뀔 때만 쓰고 프레임마다 `transform`만 쓴다. 카메라 구독은 마운트할 때 한 번만 걸고, `player`·`target`은 `store.getState()`로 읽는다.

### 영향 중간

4. **걸음마다(초당 약 9번) 화면 전체가 다시 그려진다.**
   - 근거: `components/world/world-app.tsx:51`(`player`를 구독하는 것은 `data-player-x/y` 속성 `:188-189`와 큰 지도 props `:241` 때문), `:203-209`(자식 `<Hud/> <Minimap/> <Bubble/> <TouchControls/>`이 memo 없이 매번 다시 그려짐), `:202`(GameCanvas 래퍼도 다시 그려짐), `game/start.ts:256`(걸음 시작마다 `setPlayer`). 측정: 걸음 20번에 Hud 20번 렌더(구역이 바뀐 것은 1번), TouchControls 20번(대상이 바뀐 것은 5번).
   - 고칠 방향: WorldApp은 `player`를 구독하지 않는다. `data-player-x/y`는 `store.subscribe`로 DOM 속성에 직접 쓴다. e2e(`tests/acceptance/e2e/helpers.ts:17-18`)가 이 속성을 읽으니 값과 시점은 그대로 둔다. 큰 지도는 열렸을 때만 `player`를 구독한다. 자식은 `React.memo`이거나 구독 범위를 줄인다. 미니맵 플레이어 점은 ref로 옮긴다(선택).
5. **v0.2 32px 그림을 넣으면 시작할 때 맵 굽기가 커진다(지금은 아님, 다음 개발 위험).**
   - 근거: `game/start.ts:122-131`(칸마다 Graphics `fillRect`, 한 장으로 `generateTexture`). v0.2 데이터로 계산하면 명령이 3,664에서 170,012로 늘어난다.
   - 고칠 방향: 타일 이름마다 32×32 텍스처를 한 번 만들고(24장) 칸마다 찍어 한 장으로 굽는다(RenderTexture `draw`·`stamp`). 명령은 약 4,360이다.

### 영향 작음

6. **구역 표지 HUD 겹침 검사가 250 ms마다 DOM을 잰다.** `game/start.ts:286-293`, `components/world/game-canvas.tsx:62-70`(`querySelectorAll` + `getBoundingClientRect` 4번). 프레임 시작(rAF 앞)이라 대개 DOM이 깨끗해 강제 레이아웃은 아니다. HUD 상자는 창 크기·구역 이름이 바뀔 때만 바뀌므로 ResizeObserver 값으로 바꿀 수 있다.
7. **캔버스 해상도.** `game/start.ts:328-332` RESIZE 모드라서 캔버스 = 부모의 CSS 크기다. devicePixelRatio는 반영하지 않는다(Phaser 3.90에는 resolution 설정이 없다). 그래서 레티나에서도 픽셀 수가 CSS 크기와 같다(1920×1080 창 = 2.07 MP). 성능에는 유리하다. 높일 일이 생기면 DPR 상한을 2로 둔다. 4K 모니터를 100% 배율로 쓰면 8.3 MP를 매 프레임 그리므로 브라우저 확인 항목에 넣었다.
8. **Phaser가 멈춰 있어도 매 프레임 그린다.** `game/start.ts:306-312`, POST_RENDER 알림 `:186`. 알림은 `lib/game-bus.ts:9-13`에서 같은 값이면 건너뛴다. 그래도 객체를 하나 만들고(GC) GPU는 계속 그린다. Phaser ScaleManager도 500 ms마다 부모 `getBoundingClientRect`를 부른다. 탭이 숨으면 rAF가 멈추므로 영향은 작다.
9. zustand 구독은 모두 셀렉터를 쓴다(`lib/store.ts:78-80` `useWorld(store, selector)`). 전체 상태를 구독하는 곳은 없다. 문제는 4번처럼 상위(WorldApp)가 `player`를 구독해서 아래가 함께 그려지는 것이다.
10. 오브젝트·그리기 호출: 오브젝트 54개, 텍스처 30장으로 작다. 원인이 아니다.

## 4. 원인이 아닌 것으로 본 것

- 첫 화면 JS(101 kB)와 CSS(4.4 kB): 크지 않다.
- `/resume.pdf`(140.6 kB): 링크로만 있어 누를 때 받는다.
- 맵 텍스처 크기: 2048×896으로 WebGL 최대 4096 이하다.
- CSS 애니메이션·filter·backdrop-filter: 말풍선 등장(160 ms)과 로딩 바뿐이다. 무거운 효과는 없다.

## 5. 개발 목표 (경량화 이슈 완료 조건 후보)

| # | 항목 | 지금 | 목표 | 확인 |
| --- | --- | --- | --- | --- |
| G1 | `/` preload 글꼴 합계 | 1,310.9 kB | **≤ 150 kB** | measure-bundle 4장·6장 |
| G2 | Galmuri 파일 크기 | 504.7 kB | **≤ 60 kB** (쓰는 글자만) | measure-bundle 4장 |
| G3 | `/` 첫 화면 합계(HTML+CSS+JS+preload 글꼴) | 1,424.4 kB | **≤ 300 kB** | measure-bundle 6장 |
| G4 | `/` First Load JS | 101 kB | **≤ 105 kB**(늘리지 않기) | next build 표 |
| G5 | Phaser 청크 | 지연, gzip 315.5 kB | 지연 유지(첫 화면 script에 없음, `/resume`에서 안 받음 AC-48). 커스텀 빌드를 하면 **gzip ≤ 200 kB** | measure-bundle 3장 |
| G6 | Phaser 요청 시작 | 3단 폭포(하이드레이트 → 176.js → 53.js+Phaser) | 하이드레이트 직후 바로 시작(1단) | 브라우저 네트워크 탭, `?perf=1` |
| G7 | 카메라 알림 60번 동안 React commit | 0 | **0 유지** | render-count(늘 검사) |
| G8 | 카메라 알림 60번 동안 강제 동기 레이아웃 | 60 | **0** | render-count(STRICT) |
| G9 | 걸음 20번 동안 Hud 렌더 | 20 | **≤ 구역 바뀐 횟수(1)** | render-count(STRICT) |
| G10 | 걸음 20번 동안 GameCanvas 렌더 / 카메라 구독 다시 걸기 | 20 / 10 | **0 / 0** | render-count(STRICT) |
| G11 | 걸음 20번 동안 TouchControls 렌더 | 20 | **≤ 대상 바뀐 횟수(5)** | render-count(STRICT) |
| G12 | 캔버스 해상도 | CSS px(DPR 1) | 그대로. 올린다면 DPR **상한 2** | 코드 검토 |
| G13 | 맵 바닥 굽기(v0.2 그림을 넣을 때) | 칸마다 칠하면 170,012 명령 | 타일 텍스처 + 찍기, **≤ 6,000 명령** | map-bake(STRICT, `game/start.ts`가 v0.2 타일을 읽을 때만) |
| G14 | 실제 브라우저(배포 사이트, `?perf=1`) | 못 잼 | 데스크톱에서 걷는 동안 평균 **≥ 55 FPS**, 50 ms 넘는 프레임 **0개/10초**, `ready`까지 **≤ 2.5 s**(데스크톱, 캐시 없음) | 6장 |

- 기존 기능은 바꾸지 않는다. `data-player-x/y`·`data-zone` 등 테스트용 상태 속성, 말풍선 위치(`bubble.test.tsx`), 구역 표지 흐림, 줄인 움직임이 그대로여야 한다. 기존 `npm test`와 인수 테스트도 통과해야 한다.
- Phaser를 다른 방식으로 바꾸는 것(G5의 (c))은 D1 변경이다. 개발 담당이 혼자 정하지 않는다.

### 요구사항: `?perf=1` 측정 오버레이

배포된 사이트에서 팀장이 원격 브라우저로 숫자를 읽을 수 있게, 개발 담당이 `/`에 작은 오버레이를 넣는다.

- 주소에 `?perf=1`이 있을 때만 켠다. 없으면 코드도 측정도 돌지 않는다(지연 import 권장).
- 보여줄 값(0.5초마다 갱신):
  - FPS(최근 1초 평균)
  - 프레임 시간(최근 1초 평균, p95, 최대 ms)
  - 긴 프레임 수(켠 뒤 누적: 33 ms 초과, 50 ms 초과)
  - long task 수와 합계 ms(`PerformanceObserver` `longtask`, 지원할 때)
  - 준비까지 걸린 시간: 내비게이션 시작 → `status: ready` (ms)
  - 그 사이 시점: Phaser 청크 요청 시작·끝, 글꼴 준비(`document.fonts.ready`), `create()` 걸린 시간(ms)
  - 캔버스 크기(CSS px × 실제 px), `devicePixelRatio`, 렌더러(WebGL/Canvas)
- 같은 값을 `window.__perf`(JSON)와 오버레이 요소의 `data-perf-*` 속성에도 둔다. 팀장이 스냅샷으로 읽을 수 있게 한다.
- 오버레이 자신이 측정을 흐리지 않게 한다. React state를 쓰지 않고 `textContent`로 직접 쓰고, 0.5초에 한 번만 갱신하고, `pointer-events: none`으로 둔다.
- 숫자를 리셋하는 방법을 둔다(예: 오버레이 안 "다시 재기" 버튼 또는 `window.__perf.reset()`). 걷기 측정을 따로 잴 수 있게 한다.

## 6. 실제 브라우저에서만 잴 수 있는 것 (팀장이 배포 사이트에서)

| 항목 | 방법 |
| --- | --- |
| FPS, 프레임 시간, 긴 프레임 | `https://<배포 주소>/?perf=1` → 준비 뒤 오른쪽 방향키를 5초 누르고 오버레이를 읽는다. 서 있을 때 5초도 따로 읽는다 |
| long task(시작할 때 Phaser 파싱·`create()`) | 오버레이 long task 수·합계. 브라우저 성능 패널이 있으면 Phaser 청크 "Evaluate Script" 시간 |
| 첫 화면까지 시간(FCP·LCP), `ready`까지 시간 | 오버레이 "준비까지", 또는 `performance.getEntriesByType("paint")` |
| 네트워크 폭포(글꼴·Phaser 요청 시작 시점) | 네트워크 탭 또는 `performance.getEntriesByType("resource")` |
| 큰 화면·모바일 | 1920×1080, 4K(가능하면), 모바일 크기(390×844)에서 같은 절차 |
| GPU 시간, 메모리, 멈춰 있을 때 CPU | 성능 패널(가능할 때만) |

- 원격 브라우저는 소프트웨어 GL일 수 있어 절대값이 실제 PC와 다르다. 고치기 전과 뒤를 **같은 환경**에서 재서 비교한다. 고치기 전 숫자는 오버레이가 들어간 PR의 첫 배포에서 먼저 잰다(오버레이만 먼저 넣고 재는 순서를 권장한다).
- 실제 PC 체감(희수 님 PC)은 마지막에 PM이 확인한다.
