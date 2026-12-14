// @vitest-environment jsdom
// 경량화 기준 측정 — "프레임마다 React가 다시 그려지는가"와 "걸음마다 무엇이 다시 그려지는가"를 센다.
// 실제 FPS는 브라우저에서만 잴 수 있다(tests/perf/baseline.md "실제 브라우저에서만 잴 수 있는 것").
//
// 무엇을 하나
// - `/` 화면(WorldApp)을 jsdom에 그린다. Phaser 캔버스(next/dynamic)는 "준비됨"만 알리는 가짜로 바꾼다.
// - 카메라 알림(Phaser POST_RENDER마다 오는 것) 60번 = 움직이는 동안 약 1초 → React 렌더 수, DOM 읽기·쓰기 순서
// - 걸음(setPlayer) 20번 → 컴포넌트별 렌더 수, 카메라 구독을 다시 거는 수
//
// 실행
//   npm test 또는 npx vitest run tests/perf          # 결과 표 출력 + 목표 기준(TARGET) 검사
// 경량화 개발(0f72282~5a41804)이 목표를 맞춰 STRICT를 켰다(QA, tests/perf/result.md). 기본 `npm test`에서 회귀를 막는다.
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { Profiler, useEffect, type ProfilerOnRenderCallback } from "react";
import { act, cleanup, render } from "@testing-library/react";
import type { WorldContextValue } from "@/components/world/context";

/** 목표 검사. 경량화 뒤 늘 켠다(PERF_STRICT 환경 변수는 더 이상 필요 없다) */
const STRICT = true;

/** 개발 단계 목표(baseline.md "개발 목표"와 같은 숫자) */
const TARGET = {
  /** 카메라 알림 60번 동안 React commit */
  cameraCommits: 0,
  /** 카메라 알림 60번 동안 "style 쓰기 뒤 레이아웃 읽기"(강제 동기 레이아웃) */
  cameraForcedLayouts: 0,
  /** 걸음 20번 동안 Hud 렌더: 구역이 바뀐 횟수 이하 */
  hudPerZoneChange: 1,
  /** 걸음 20번 동안 카메라 구독을 다시 거는 횟수 */
  resubscribes: 0,
  /** 걸음 20번 동안 TouchControls 렌더: 대상이 바뀐 횟수 이하 */
  touchPerTargetChange: 1,
};

// 컴포넌트별 렌더 횟수
const counts: Record<string, number> = {};
const bump = (k: string) => {
  counts[k] = (counts[k] ?? 0) + 1;
};
// 가짜 캔버스가 WorldApp 안의 store·bus를 여기에 남긴다
const captured: { ctx: WorldContextValue | null } = { ctx: null };

// 게임 캔버스 대신: 마운트되면 상태를 ready로 바꾼다(Phaser·WebGL 없이 HUD·말풍선·미니맵을 띄우려고)
vi.mock("next/dynamic", async () => {
  const { useWorldContext } = await import("@/components/world/context");
  return {
    default: () =>
      function FakeGameCanvas() {
        const ctx = useWorldContext();
        captured.ctx = ctx;
        useEffect(() => {
          ctx.store.getState().setStatus("ready");
        }, [ctx.store]);
        bump("GameCanvas");
        return <div className="game-canvas" />;
      },
  };
});

// 실제 컴포넌트를 그대로 쓰되 렌더 수만 센다(래퍼 안에서 원래 함수를 불러 훅도 그대로 돈다)
vi.mock("@/components/world/hud", async (orig) => {
  const m = await orig<typeof import("@/components/world/hud")>();
  return { ...m, Hud: () => (bump("Hud"), m.Hud()) };
});
vi.mock("@/components/world/minimap", async (orig) => {
  const m = await orig<typeof import("@/components/world/minimap")>();
  return { ...m, Minimap: (p: Parameters<typeof m.Minimap>[0]) => (bump("Minimap"), m.Minimap(p)) };
});
vi.mock("@/components/world/bubble", async (orig) => {
  const m = await orig<typeof import("@/components/world/bubble")>();
  return { ...m, Bubble: () => (bump("Bubble"), m.Bubble()) };
});
vi.mock("@/components/world/touch-controls", async (orig) => {
  const m = await orig<typeof import("@/components/world/touch-controls")>();
  return { ...m, TouchControls: () => (bump("TouchControls"), m.TouchControls()) };
});

import { WorldApp } from "@/components/world/world-app";
import { resume, world } from "@/lib/content";

beforeAll(() => {
  if (!window.matchMedia)
    window.matchMedia = ((q: string) => ({
      matches: false,
      media: q,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;
});
afterEach(() => {
  cleanup();
  captured.ctx = null;
});

/** 레이아웃을 강제하는 읽기(offset*·getBoundingClientRect)와 style 쓰기를 순서대로 기록한다 */
function traceLayout() {
  const log: ("read" | "write")[] = [];
  const restore: (() => void)[] = [];
  const hook = (owner: object, prop: string, kind: "get" | "set") => {
    const d = Object.getOwnPropertyDescriptor(owner, prop);
    if (!d || (kind === "get" ? !d.get : !d.set)) return;
    Object.defineProperty(owner, prop, {
      ...d,
      ...(kind === "get"
        ? {
            get() {
              log.push("read");
              return d.get!.call(this);
            },
          }
        : {
            set(v: unknown) {
              log.push("write");
              d.set!.call(this, v);
            },
          }),
    });
    restore.push(() => Object.defineProperty(owner, prop, d));
  };
  for (const p of ["offsetWidth", "offsetHeight", "offsetLeft", "offsetTop"]) hook(HTMLElement.prototype, p, "get");
  for (const p of ["clientWidth", "clientHeight"]) hook(Element.prototype, p, "get");
  // el.style.left = "…" 같은 대입(jsdom은 CSSStyleProperties 프로토타입에 속성마다 접근자를 둔다)
  const styleProto = Object.getPrototypeOf(document.createElement("div").style) as object;
  for (const p of ["left", "top", "width", "height", "transform"]) hook(styleProto, p, "set");
  const gbcr = Element.prototype.getBoundingClientRect;
  Element.prototype.getBoundingClientRect = function () {
    log.push("read");
    return gbcr.call(this);
  };
  restore.push(() => {
    Element.prototype.getBoundingClientRect = gbcr;
  });
  return {
    log,
    stop: () => restore.reverse().forEach((r) => r()),
    reads: () => log.filter((e) => e === "read").length,
    writes: () => log.filter((e) => e === "write").length,
    /** style 쓰기 뒤에 레이아웃 읽기가 온 횟수. 브라우저는 그때마다 스타일·레이아웃을 즉시 다시 계산한다(layout thrash) */
    forcedLayouts: () => {
      let dirty = false;
      let n = 0;
      for (const e of log) {
        if (e === "write") dirty = true;
        else if (dirty) {
          n++;
          dirty = false;
        }
      }
      return n;
    },
  };
}

function mount() {
  let commits = 0;
  let commitMs = 0;
  const onRender: ProfilerOnRenderCallback = (_id, _phase, actual) => {
    commits++;
    commitMs += actual;
  };
  render(
    <Profiler id="world" onRender={onRender}>
      <WorldApp resume={resume} world={world} />
    </Profiler>,
  );
  const root = document.querySelector<HTMLElement>('[data-testid="world"]')!;
  expect(root.dataset.state).toBe("ready");
  const ctx = captured.ctx!;
  expect(ctx).toBeTruthy();
  const onCamera = vi.spyOn(ctx.bus, "onCamera");
  return {
    ctx,
    onCamera,
    stats: () => ({ commits, commitMs }),
    reset: () => {
      commits = 0;
      commitMs = 0;
      onCamera.mockClear();
      for (const k of Object.keys(counts)) delete counts[k];
    },
  };
}

const COMPONENTS = ["GameCanvas", "Hud", "Minimap", "Bubble", "TouchControls"] as const;

/** 측정 결과를 출력(테스트 로그로 남겨 tests/perf/baseline.md와 비교한다) */
function report(title: string, rows: [string, string | number][]) {
  console.log([`\n[perf] ${title}`, ...rows.map(([k, v]) => `  ${k.padEnd(36)} ${v}`)].join("\n"));
}

/** 카메라 알림 n번(한 번 = 한 프레임). 실제 게임처럼 scroll이 조금씩 바뀐다 */
function emitFrames(ctx: WorldContextValue, n: number, from = 0) {
  for (let i = 0; i < n; i++) ctx.bus.emitCamera({ scrollX: from + i * 3, scrollY: 0, width: 1280, height: 800 });
}

describe("성능 기준: 카메라 알림(프레임마다)", () => {
  it("말풍선이 보이는 동안 카메라 알림 60번 → React 렌더, DOM 읽기·쓰기", () => {
    const m = mount();
    // 시작 칸(4,13)에서 오른쪽으로 한 칸씩 걸어 말풍선 대상이 있는 곳으로 간다(실제 플레이처럼 setPlayer가 걸음마다 불린다)
    act(() => emitFrames(m.ctx, 1));
    for (let x = 5; x <= 7; x++) act(() => m.ctx.store.getState().setPlayer(x, 13));
    const target = m.ctx.store.getState().target;
    m.reset();
    const trace = traceLayout();
    act(() => emitFrames(m.ctx, 60, 10));
    trace.stop();
    const s = m.stats();
    report("카메라 알림 60번(움직이는 약 1초, 말풍선 보임)", [
      ["말풍선 대상", target?.id ?? "(없음)"],
      ["React commit 수", s.commits],
      ...COMPONENTS.map((c) => [`${c} 렌더`, counts[c] ?? 0] as [string, number]),
      ["레이아웃 읽기(offset*·getBCR)", trace.reads()],
      ["style 쓰기", trace.writes()],
      ["쓰기 뒤 읽기(강제 동기 레이아웃)", trace.forcedLayouts()],
    ]);
    // 이미 지키는 기준(회귀 방지, 늘 검사): 카메라 알림은 React를 거치지 않는다
    expect(s.commits).toBe(TARGET.cameraCommits);
    if (STRICT) expect(trace.forcedLayouts()).toBeLessThanOrEqual(TARGET.cameraForcedLayouts);
  });
});

describe("성능 기준: 걸음(칸 이동)마다", () => {
  it("오른쪽으로 20칸(입구 → 디케이비엠시관) → 컴포넌트별 렌더 수", () => {
    const m = mount();
    act(() => emitFrames(m.ctx, 1));
    const store = m.ctx.store;
    let zoneChanges = 0;
    let targetChanges = 0;
    const unsub = store.subscribe((s, prev) => {
      if (s.zoneId !== prev.zoneId) zoneChanges++;
      if (s.target !== prev.target) targetChanges++;
    });
    m.reset();
    const trace = traceLayout();
    const t0 = performance.now();
    // 걸음 사이에 카메라 알림 6번(한 걸음 110ms ≈ 6~7프레임)
    const root = document.querySelector<HTMLElement>('[data-testid="world"]')!;
    const dot = document.querySelector<HTMLElement>('[data-testid="minimap-player"]')!;
    const cell = world.map.minimap.width / world.map.width;
    const sync: string[] = [];
    for (let i = 1; i <= 20; i++) {
      act(() => store.getState().setPlayer(4 + i, 13));
      // e2e가 읽는 상태 속성(data-player-x/y·data-zone)과 미니맵 점은 setPlayer와 같은 시점에 store 값이어야 한다
      const st = store.getState();
      const want = `${st.player.x},${st.player.y},${st.zoneId}`;
      const got = `${root.dataset.playerX},${root.dataset.playerY},${root.dataset.zone}`;
      if (got !== want) sync.push(`걸음 ${i}: DOM ${got} / store ${want}`);
      const dotWant = `translate(${st.player.x * cell + cell / 2 - 4}px, ${st.player.y * cell + cell / 2 - 4}px)`;
      if (dot.style.transform !== dotWant) sync.push(`걸음 ${i}: 미니맵 점 ${dot.style.transform} / ${dotWant}`);
      act(() => emitFrames(m.ctx, 6, i * 32));
    }
    const ms = performance.now() - t0;
    trace.stop();
    unsub();
    const s = m.stats();
    report("걸음 20번(+ 카메라 알림 120번)", [
      ["구역이 바뀐 횟수", zoneChanges],
      ["말풍선 대상이 바뀐 횟수", targetChanges],
      ["React commit 수", s.commits],
      ["React 렌더 시간 합(jsdom, ms)", s.commitMs.toFixed(1)],
      ...COMPONENTS.map((c) => [`${c} 렌더`, counts[c] ?? 0] as [string, number]),
      ["카메라 구독 다시 걸기(onCamera)", m.onCamera.mock.calls.length],
      ["쓰기 뒤 읽기(강제 동기 레이아웃)", trace.forcedLayouts()],
      ["전체 시간(jsdom, ms)", ms.toFixed(1)],
    ]);
    expect(store.getState().player).toEqual({ x: 24, y: 13 });
    expect(sync, "상태 속성·미니맵 점이 store와 다르다").toEqual([]);
    if (STRICT) {
      expect(counts.Minimap ?? 0).toBe(0);
      expect(counts.Bubble ?? 0).toBeLessThanOrEqual(targetChanges);
      expect(counts.Hud ?? 0).toBeLessThanOrEqual(zoneChanges * TARGET.hudPerZoneChange);
      expect(counts.TouchControls ?? 0).toBeLessThanOrEqual(targetChanges * TARGET.touchPerTargetChange);
      expect(m.onCamera.mock.calls.length).toBeLessThanOrEqual(TARGET.resubscribes);
      expect(counts.GameCanvas ?? 0).toBe(0);
      expect(trace.forcedLayouts()).toBeLessThanOrEqual(TARGET.cameraForcedLayouts);
    }
  });
});
