"use client";
// S-01 미니맵(PC 256×112, 1칸 4px). 누르면 큰 지도(REQ-09, REQ-10)
// 프레임·걸음마다 React를 다시 그리지 않는다: 카메라 상자는 transform만(크기는 바뀔 때만), 플레이어 점은 store 구독으로 직접 옮긴다.
import { useEffect, useRef } from "react";
import { useWorldContext } from "./context";
import { OverviewCanvas } from "./overview-canvas";
import { useWorld } from "@/lib/store";

/** 플레이어 점(8px) 위치: 칸 가운데 */
const dotTransform = (p: { x: number; y: number }, cell: number) => `translate(${p.x * cell + cell / 2 - 4}px, ${p.y * cell + cell / 2 - 4}px)`;

export function Minimap({ kinds }: { kinds: Record<string, "work" | "side"> }) {
  const { store, world, bus } = useWorldContext();
  const openDialog = useWorld(store, (s) => s.openDialog);
  const viewRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);
  const cell = world.map.minimap.width / world.map.width; // 4
  const ratio = cell / world.map.tileSize; // 1/8

  useEffect(() => {
    let size = "";
    let move = "";
    return bus.onCamera((c) => {
      const el = viewRef.current;
      if (!el) return;
      const w = Math.min(world.map.minimap.width, Math.round(c.width * ratio));
      const h = Math.min(world.map.minimap.height, Math.round(c.height * ratio));
      const nextSize = `${w}x${h}`;
      if (nextSize !== size) {
        size = nextSize;
        el.style.width = `${w}px`;
        el.style.height = `${h}px`;
      }
      const nextMove = `translate(${Math.round(c.scrollX * ratio)}px, ${Math.round(c.scrollY * ratio)}px)`;
      if (nextMove !== move) {
        move = nextMove;
        el.style.transform = nextMove;
      }
    });
  }, [bus, ratio, world]);

  // 플레이어 점: 걸음마다 Minimap을 다시 그리지 않고 transform만 바꾼다
  useEffect(
    () =>
      store.subscribe((s, prev) => {
        if (s.player === prev.player || !dotRef.current) return;
        dotRef.current.style.transform = dotTransform(s.player, cell);
      }),
    [store, cell],
  );

  return (
    <div className="minimap only-desk">
      <div className="minimap-tag" aria-hidden="true">
        MAP · M
      </div>
      <button
        type="button"
        className="minimap-btn"
        aria-label="큰 지도 열기"
        onClick={() => openDialog("map")}
        style={{ width: world.map.minimap.width + 6, height: world.map.minimap.height + 6 }}
      >
        <OverviewCanvas world={world} cell={cell} kinds={kinds} className="minimap-canvas" />
        <div ref={viewRef} className="minimap-view" aria-hidden="true" />
        <div
          ref={dotRef}
          data-testid="minimap-player"
          className="minimap-player"
          aria-hidden="true"
          style={{ left: 0, top: 0, transform: dotTransform(store.getState().player, cell) }}
        />
      </button>
    </div>
  );
}
