"use client";
// 말풍선 "E {대상} 살펴보기": 대상 위 6px, 가운데(REQ-04). 위치는 카메라 알림으로 직접 옮긴다.
// 플레이어가 대상 위쪽에 서서 말풍선이 캐릭터를 덮게 되면 플레이어 위 6px로 올린다(bubbleBottom).
import { useLayoutEffect, useRef } from "react";
import { useWorldContext } from "./context";
import { useWorld } from "@/lib/store";
import { bubbleBottom } from "@/lib/world";
import type { CameraInfo } from "@/lib/game-bus";

export function Bubble() {
  const { store, bus, world } = useWorldContext();
  const target = useWorld(store, (s) => s.target);
  const dialog = useWorld(store, (s) => s.dialog);
  const player = useWorld(store, (s) => s.player);
  const ref = useRef<HTMLDivElement>(null);
  const T = world.map.tileSize;

  useLayoutEffect(() => {
    if (!target) return;
    const place = (c: CameraInfo | null) => {
      const el = ref.current;
      if (!el || !c) return;
      const bottom = bubbleBottom(target, player, T, { width: el.offsetWidth, height: el.offsetHeight });
      el.style.left = `${target.x * T + T / 2 - c.scrollX}px`;
      el.style.top = `${bottom - c.scrollY}px`;
    };
    place(bus.camera);
    return bus.onCamera(place);
  }, [bus, target, player, T]);

  if (!target || dialog) return null;
  const cam = bus.camera;
  const style = cam ? { left: target.x * T + T / 2 - cam.scrollX, top: target.y * T - 6 - cam.scrollY } : undefined;
  return (
    <div ref={ref} className="bubble" style={style} aria-live="polite">
      <div className="bubble-box" key={target.id}>
        <span className="only-desk bubble-desk">
          <kbd className="keycap keycap--light">E</kbd> {target.label} 살펴보기
        </span>
        <span className="only-touch">{target.label} · 보기 버튼으로 열기</span>
      </div>
      <div className="bubble-tail" aria-hidden="true" />
    </div>
  );
}
