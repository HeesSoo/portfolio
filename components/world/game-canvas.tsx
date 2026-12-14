"use client";
// Phaser 캔버스. next/dynamic(ssr:false)으로만 불린다(D1). 캔버스·WebGL을 못 쓰면 오류 상태(REQ-24).
import { useEffect, useRef } from "react";
import { useWorldContext } from "./context";
import { preloadFont, preloadGame, zoneFontFamily } from "./game-preload";
import { perfInfo, perfMark } from "@/lib/perf-marks";
import type { ScreenRect } from "@/game/start";

/** 쓸 수 있는 그리기 방식. 둘 다 안 되면 null */
export function detectRenderer(): "webgl" | "canvas" | null {
  try {
    const a = document.createElement("canvas");
    if (a.getContext("webgl2") || a.getContext("webgl")) return "webgl";
  } catch {
    // 2D로 한 번 더
  }
  try {
    const b = document.createElement("canvas");
    if (b.getContext("2d")) return "canvas";
  } catch {
    // 아래에서 null
  }
  return null;
}

const READY_TIMEOUT_MS = 20_000;

/**
 * 구역 표지가 피할 HUD 상자(캔버스 기준). 매번 getBoundingClientRect를 부르지 않고 캐시해 두었다가
 * HUD 크기·창 크기가 바뀌거나 HUD 요소가 생기고 없어질 때만 다시 잰다(tests/perf/baseline.md 3장 6번).
 */
function hudRectsReader(parent: HTMLElement) {
  const root = parent.closest<HTMLElement>(".world");
  let cache: ScreenRect[] | null = null;
  const dirty = () => {
    cache = null;
  };
  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(dirty) : null;
  const observeBlocks = () => {
    if (!root || !ro) return;
    ro.disconnect();
    ro.observe(parent);
    root.querySelectorAll<HTMLElement>("[data-hud-block]").forEach((el) => ro.observe(el));
  };
  const mo =
    root && typeof MutationObserver !== "undefined"
      ? new MutationObserver(() => {
          dirty();
          observeBlocks();
        })
      : null;
  mo?.observe(root!, { childList: true, subtree: true });
  observeBlocks();
  window.addEventListener("resize", dirty);
  return {
    read: (): ScreenRect[] => {
      if (!root) return [];
      // ResizeObserver가 없는 환경이면 예전처럼 매번 잰다
      if (cache && ro) return cache;
      const base = parent.getBoundingClientRect();
      cache = Array.from(root.querySelectorAll<HTMLElement>("[data-hud-block]"))
        .map((el) => el.getBoundingClientRect())
        .filter((r) => r.width > 0 && r.height > 0)
        .map((r) => ({ x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height }));
      return cache;
    },
    stop: () => {
      ro?.disconnect();
      mo?.disconnect();
      window.removeEventListener("resize", dirty);
    },
  };
}

export default function GameCanvas({ kinds }: { kinds: Record<string, "work" | "side"> }) {
  const ref = useRef<HTMLDivElement>(null);
  const { store, input, bus, world } = useWorldContext();

  useEffect(() => {
    const parent = ref.current;
    if (!parent) return;
    let cancelled = false;
    let handle: { destroy: () => void; canvas: HTMLCanvasElement | null } | null = null;
    let hud: ReturnType<typeof hudRectsReader> | null = null;
    const fail = () => {
      if (!cancelled) store.getState().setStatus("error");
    };
    const renderer = detectRenderer();
    perfInfo.renderer = renderer ?? "none";
    if (!renderer) {
      fail();
      return;
    }
    const timer = setTimeout(() => {
      if (store.getState().status === "loading") fail();
    }, READY_TIMEOUT_MS);
    // 구역 표지를 Galmuri로 그리려고 글꼴을 기다린다(서브셋·preload라 대개 바로, 최대 FONT_WAIT_MS, 못 불러도 계속).
    // 게임 청크는 이미 받기 시작했다(preloadGame). 둘을 함께 기다린다
    const zoneFont = zoneFontFamily();
    Promise.all([preloadGame(), preloadFont(zoneFont)])
      .then(([{ startGame }]) => {
        if (cancelled) return;
        hud = hudRectsReader(parent);
        handle = startGame(
          parent,
          {
            world,
            store,
            input,
            bus,
            projectKinds: kinds,
            zoneFont,
            hudRects: () => hud?.read() ?? [],
            onReady: () => {
              perfMark("ready");
              const canvas = handle?.canvas ?? parent.querySelector("canvas");
              if (canvas) {
                canvas.setAttribute("tabindex", "-1");
                canvas.setAttribute("aria-label", "포트폴리오 월드 게임 화면");
              }
              if (!cancelled) store.getState().setStatus("ready");
            },
          },
          renderer,
        );
      })
      .catch(fail);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      hud?.stop();
      handle?.destroy();
    };
  }, [store, input, bus, world, kinds]);

  return <div ref={ref} className="game-canvas" />;
}
