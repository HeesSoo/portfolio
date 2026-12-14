"use client";
// Phaser 캔버스. next/dynamic(ssr:false)으로만 불린다(D1). 캔버스·WebGL을 못 쓰면 오류 상태(REQ-24).
import { useEffect, useRef } from "react";
import { useWorldContext } from "./context";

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

export default function GameCanvas({ zoneFont, kinds }: { zoneFont: string; kinds: Record<string, "work" | "side"> }) {
  const ref = useRef<HTMLDivElement>(null);
  const { store, input, bus, world } = useWorldContext();

  useEffect(() => {
    const parent = ref.current;
    if (!parent) return;
    let cancelled = false;
    let handle: { destroy: () => void; canvas: HTMLCanvasElement | null } | null = null;
    const fail = () => {
      if (!cancelled) store.getState().setStatus("error");
    };
    const renderer = detectRenderer();
    if (!renderer) {
      fail();
      return;
    }
    const timer = setTimeout(() => {
      if (store.getState().status === "loading") fail();
    }, READY_TIMEOUT_MS);
    // 구역 표지를 Galmuri로 그리려고 글꼴을 먼저 불러 둔다(최대 3초, 못 불러도 계속)
    const fontReady = Promise.race([
      document.fonts?.load(`22px ${zoneFont}`).catch(() => undefined) ?? Promise.resolve(),
      new Promise((r) => setTimeout(r, 3000)),
    ]);
    Promise.all([import("@/game/start"), fontReady])
      .then(([{ startGame }]) => {
        if (cancelled) return;
        handle = startGame(
          parent,
          {
            world,
            store,
            input,
            bus,
            projectKinds: kinds,
            zoneFont,
            hudRects: () => {
              const root = parent.closest(".world");
              if (!root) return [];
              const base = parent.getBoundingClientRect();
              return Array.from(root.querySelectorAll<HTMLElement>("[data-hud-block]"))
                .map((el) => el.getBoundingClientRect())
                .filter((r) => r.width > 0 && r.height > 0)
                .map((r) => ({ x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height }));
            },
            onReady: () => {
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
      handle?.destroy();
    };
  }, [store, input, bus, world, kinds, zoneFont]);

  return <div ref={ref} className="game-canvas" />;
}
