"use client";
// S-01 미니맵(PC 256×112, 1칸 4px). 누르면 큰 지도(REQ-09, REQ-10)
import { useEffect, useRef } from "react";
import { useWorldContext } from "./context";
import { OverviewCanvas } from "./overview-canvas";
import { useWorld } from "@/lib/store";

export function Minimap({ kinds }: { kinds: Record<string, "work" | "side"> }) {
  const { store, world, bus } = useWorldContext();
  const player = useWorld(store, (s) => s.player);
  const openDialog = useWorld(store, (s) => s.openDialog);
  const viewRef = useRef<HTMLDivElement>(null);
  const cell = world.map.minimap.width / world.map.width; // 4
  const ratio = cell / world.map.tileSize; // 1/8

  useEffect(
    () =>
      bus.onCamera((c) => {
        const el = viewRef.current;
        if (!el) return;
        const w = Math.min(world.map.minimap.width, Math.round(c.width * ratio));
        const h = Math.min(world.map.minimap.height, Math.round(c.height * ratio));
        el.style.width = `${w}px`;
        el.style.height = `${h}px`;
        el.style.transform = `translate(${Math.round(c.scrollX * ratio)}px, ${Math.round(c.scrollY * ratio)}px)`;
      }),
    [bus, ratio, world],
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
          data-testid="minimap-player"
          className="minimap-player"
          aria-hidden="true"
          style={{ left: player.x * cell + cell / 2 - 4, top: player.y * cell + cell / 2 - 4 }}
        />
      </button>
    </div>
  );
}
