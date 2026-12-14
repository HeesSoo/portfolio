// `?perf=1` 측정 오버레이(tests/perf/baseline.md 5장 "요구사항: ?perf=1 측정 오버레이").
// WorldApp이 주소에 perf=1이 있을 때만 dynamic import로 불러온다. 없으면 이 파일은 내려받지도 않는다.
// 측정을 흐리지 않게 React state를 쓰지 않고, 0.5초마다 textContent와 data-perf-* 속성에 직접 쓴다.
// 같은 값을 window.__perf에도 둔다. 리셋은 오버레이 안 "다시 재기" 버튼(게임 키와 겹치지 않게 키보드 단축키는 두지 않는다).
import { perfInfo } from "@/lib/perf-marks";

export type PerfSnapshot = {
  /** 최근 1초 FPS */
  fps: number;
  /** 켠(또는 리셋한) 뒤 평균 FPS */
  fpsAvg: number;
  /** 최근 1초 프레임 시간(ms) */
  frameAvgMs: number;
  frameP95Ms: number;
  frameMaxMs: number;
  /** 켠 뒤 누적 긴 프레임 수 */
  framesOver33: number;
  framesOver50: number;
  frames: number;
  /** long task(지원할 때만, 아니면 null) */
  longTasks: number | null;
  longTaskMs: number | null;
  /** 내비게이션 시작 → 준비(Phaser create() 끝, status ready)까지(ms) */
  readyMs: number | null;
  phaserLoadStartMs: number | null;
  phaserLoadEndMs: number | null;
  fontsReadyMs: number | null;
  createStartMs: number | null;
  createEndMs: number | null;
  createMs: number | null;
  canvasCss: string;
  canvasPx: string;
  dpr: number;
  renderer: string;
  /** 켠(또는 리셋한) 뒤 지난 시간(s) */
  elapsedS: number;
};

type PerfApi = PerfSnapshot & { reset: () => void; snapshot: () => PerfSnapshot };

declare global {
  interface Window {
    __perf?: PerfApi;
  }
}

const UPDATE_MS = 500;
const WINDOW_MS = 1000;

const round = (n: number, d = 1) => Math.round(n * 10 ** d) / 10 ** d;
const ms = (n: number | null) => (n === null ? "-" : `${Math.round(n)}`);

export function startPerfOverlay(): () => void {
  // 최근 1초 프레임(끝 시각, 길이)
  const recent: { t: number; d: number }[] = [];
  let frames = 0;
  let over33 = 0;
  let over50 = 0;
  let since = performance.now();
  let last = 0;
  let longTasks: number | null = null;
  let longTaskMs: number | null = null;
  let raf = 0;
  let timer: ReturnType<typeof setInterval> | null = null;
  let observer: PerformanceObserver | null = null;

  const reset = () => {
    recent.length = 0;
    frames = 0;
    over33 = 0;
    over50 = 0;
    since = performance.now();
    last = 0;
    if (longTasks !== null) {
      longTasks = 0;
      longTaskMs = 0;
    }
    update();
  };

  // ── 화면 요소 ──
  const box = document.createElement("div");
  box.className = "perf-overlay";
  box.setAttribute("data-testid", "perf-overlay");
  box.setAttribute("role", "status");
  box.setAttribute("aria-label", "성능 측정");
  Object.assign(box.style, {
    position: "fixed",
    left: "8px",
    bottom: "8px",
    zIndex: "2147483000",
    padding: "8px 10px",
    background: "rgba(0, 0, 0, 0.85)",
    color: "#FFFFFF",
    font: "bold 16px/1.35 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
    whiteSpace: "pre",
    pointerEvents: "none",
    border: "2px solid #FFFF00",
    minWidth: "260px",
  } satisfies Partial<CSSStyleDeclaration>);
  const text = document.createElement("div");
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "다시 재기";
  button.tabIndex = -1;
  Object.assign(button.style, {
    pointerEvents: "auto",
    marginTop: "6px",
    padding: "4px 10px",
    font: "bold 16px ui-monospace, monospace",
    background: "#FFFF00",
    color: "#000000",
    border: "0",
    cursor: "pointer",
  } satisfies Partial<CSSStyleDeclaration>);
  // 버튼을 눌러도 게임 쪽 포인터 처리(포커스 옮기기)가 돌지 않게, 포커스도 버튼에 남기지 않는다
  button.addEventListener("pointerdown", (e) => {
    e.stopPropagation();
    e.preventDefault();
  });
  button.addEventListener("click", (e) => {
    e.stopPropagation();
    reset();
  });
  box.append(text, button);
  document.body.appendChild(box);

  // ── 프레임 ──
  const tick = (now: number) => {
    if (last) {
      const d = now - last;
      frames++;
      if (d > 33) over33++;
      if (d > 50) over50++;
      recent.push({ t: now, d });
      while (recent.length && recent[0].t < now - WINDOW_MS) recent.shift();
    }
    last = now;
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);

  // ── long task ──
  try {
    if (typeof PerformanceObserver !== "undefined" && PerformanceObserver.supportedEntryTypes?.includes("longtask")) {
      longTasks = 0;
      longTaskMs = 0;
      observer = new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          longTasks = (longTasks ?? 0) + 1;
          longTaskMs = (longTaskMs ?? 0) + e.duration;
        }
      });
      // 켜기 전(시작할 때 Phaser 파싱 등)의 long task도 센다
      observer.observe({ type: "longtask", buffered: true });
    }
  } catch {
    observer = null;
    longTasks = null;
    longTaskMs = null;
  }

  const snapshot = (): PerfSnapshot => {
    const now = performance.now();
    const ds = recent.map((r) => r.d).sort((a, b) => a - b);
    const sum = ds.reduce((a, b) => a + b, 0);
    const span = recent.length ? Math.min(WINDOW_MS, now - (recent[0].t - recent[0].d)) : 0;
    const m = perfInfo.marks;
    const canvas = document.querySelector<HTMLCanvasElement>(".game-canvas canvas");
    const elapsed = (now - since) / 1000;
    return {
      fps: span > 0 ? round((recent.length * 1000) / span) : 0,
      fpsAvg: elapsed > 0 ? round(frames / elapsed) : 0,
      frameAvgMs: ds.length ? round(sum / ds.length) : 0,
      frameP95Ms: ds.length ? round(ds[Math.min(ds.length - 1, Math.floor(ds.length * 0.95))]) : 0,
      frameMaxMs: ds.length ? round(ds[ds.length - 1]) : 0,
      framesOver33: over33,
      framesOver50: over50,
      frames,
      longTasks,
      longTaskMs: longTaskMs === null ? null : Math.round(longTaskMs),
      readyMs: m.ready ?? null,
      phaserLoadStartMs: m["phaser-load-start"] ?? null,
      phaserLoadEndMs: m["phaser-load-end"] ?? null,
      fontsReadyMs: m["fonts-ready"] ?? null,
      createStartMs: m["create-start"] ?? null,
      createEndMs: m["create-end"] ?? null,
      createMs: m["create-start"] !== undefined && m["create-end"] !== undefined ? m["create-end"] - m["create-start"] : null,
      // Phaser가 캔버스 style에 CSS 크기를 적어 둔다(없을 때만 레이아웃을 읽는다)
      canvasCss: canvas ? `${parseInt(canvas.style.width) || canvas.clientWidth}×${parseInt(canvas.style.height) || canvas.clientHeight}` : "-",
      canvasPx: canvas ? `${canvas.width}×${canvas.height}` : "-",
      dpr: window.devicePixelRatio || 1,
      renderer: perfInfo.renderer || "-",
      elapsedS: round(elapsed),
    };
  };

  const ATTR: [keyof PerfSnapshot, string][] = [
    ["fps", "fps"],
    ["fpsAvg", "fps-avg"],
    ["frameAvgMs", "frame-avg"],
    ["frameP95Ms", "frame-p95"],
    ["frameMaxMs", "frame-max"],
    ["framesOver33", "over33"],
    ["framesOver50", "over50"],
    ["frames", "frames"],
    ["longTasks", "longtasks"],
    ["longTaskMs", "longtask-ms"],
    ["readyMs", "ready"],
    ["phaserLoadStartMs", "phaser-start"],
    ["phaserLoadEndMs", "phaser-end"],
    ["fontsReadyMs", "fonts-ready"],
    ["createStartMs", "create-start"],
    ["createEndMs", "create-end"],
    ["createMs", "create"],
    ["canvasCss", "canvas-css"],
    ["canvasPx", "canvas-px"],
    ["dpr", "dpr"],
    ["renderer", "renderer"],
    ["elapsedS", "elapsed"],
  ];

  function update() {
    const s = snapshot();
    window.__perf = { ...s, reset, snapshot };
    for (const [k, a] of ATTR) {
      const v = s[k];
      box.setAttribute(`data-perf-${a}`, v === null ? "" : typeof v === "number" ? String(Math.round(v * 10) / 10) : v);
    }
    text.textContent = [
      `FPS ${s.fps}  (평균 ${s.fpsAvg})`,
      `프레임 ms 평균 ${s.frameAvgMs} p95 ${s.frameP95Ms} 최대 ${s.frameMaxMs}`,
      `>33ms ${s.framesOver33}  >50ms ${s.framesOver50}  / ${s.frames}`,
      `long task ${s.longTasks ?? "미지원"}${s.longTaskMs !== null ? ` (${s.longTaskMs}ms)` : ""}`,
      `준비 ${ms(s.readyMs)}ms`,
      `Phaser ${ms(s.phaserLoadStartMs)}→${ms(s.phaserLoadEndMs)}ms`,
      `글꼴 ${ms(s.fontsReadyMs)}ms  create ${ms(s.createStartMs)}ms (${ms(s.createMs)}ms)`,
      `캔버스 ${s.canvasCss} css / ${s.canvasPx} px`,
      `DPR ${s.dpr}  ${s.renderer}  ${s.elapsedS}s`,
    ].join("\n");
  }

  update();
  timer = setInterval(update, UPDATE_MS);

  return () => {
    cancelAnimationFrame(raf);
    if (timer) clearInterval(timer);
    observer?.disconnect();
    box.remove();
    if (window.__perf?.reset === reset) delete window.__perf;
  };
}
