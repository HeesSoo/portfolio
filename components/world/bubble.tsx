"use client";
// 말풍선 "E {대상} 살펴보기": 대상 위 6px, 가운데(REQ-04). 위치는 카메라 알림으로 직접 옮긴다.
// 플레이어가 대상 위쪽에 서서 말풍선이 캐릭터를 덮게 되면 플레이어 위 6px로 올린다(bubbleBottom).
//
// 프레임마다 레이아웃을 일으키지 않게(tests/perf/baseline.md 3장 3번):
// - left·top에는 맵 기준 위치를 쓰고, 대상·플레이어가 바뀔 때만 다시 쓴다(카메라 scroll 0이면 화면 위치와 같다).
// - 카메라가 움직이면 transform만 바꾼다(합성만, 레이아웃 없음).
// - 말풍선 크기는 offsetWidth로 읽지 않고 ResizeObserver 값을 캐시해 쓴다(쓰기 뒤 읽기 = 강제 동기 레이아웃을 없앰).
// - 카메라·store 구독은 마운트할 때 한 번만 건다. 대상·플레이어는 store에서 읽는다(걸음마다 다시 걸지 않는다).
import { useCallback, useLayoutEffect, useRef } from "react";
import { useWorldContext } from "./context";
import { useWorld } from "@/lib/store";
import { bubbleBottom } from "@/lib/world";
import type { CameraInfo } from "@/lib/game-bus";

/** .bubble의 CSS transform(가운데·아래 맞춤)을 카메라 이동 뒤에 붙인다 */
const ANCHOR = "translate(-50%, -100%)";

export function Bubble() {
  const { store, bus, world } = useWorldContext();
  const target = useWorld(store, (s) => s.target);
  const dialog = useWorld(store, (s) => s.dialog);
  const ref = useRef<HTMLDivElement>(null);
  const T = world.map.tileSize;
  const visible = !!target && !dialog;
  // 말풍선 요소마다 마지막으로 쓴 값(같은 값이면 다시 쓰지 않는다)과 크기
  const live = useRef({ el: null as HTMLDivElement | null, pos: "", move: "", width: 0, height: 0 });

  /** 지금 요소. 요소가 새로 붙었으면 캐시를 비운다 */
  const current = useCallback(() => {
    const el = ref.current;
    const l = live.current;
    if (el !== l.el) {
      l.el = el;
      l.pos = "";
      l.move = "";
      l.width = 0;
      l.height = 0;
    }
    return el;
  }, []);

  /** 맵 기준 위치(left·top). 대상·플레이어·크기가 바뀔 때만 다시 쓴다 */
  const anchor = useCallback(() => {
    const el = current();
    const { target: t, player } = store.getState();
    if (!el || !t) return;
    const l = live.current;
    const left = `${t.x * T + T / 2}px`;
    const top = `${bubbleBottom(t, player, T, { width: l.width, height: l.height })}px`;
    if (left + top === l.pos) return;
    l.pos = left + top;
    el.style.left = left;
    el.style.top = top;
  }, [store, T, current]);

  /** 카메라: transform만 */
  const follow = useCallback(
    (c: CameraInfo | null) => {
      const el = current();
      if (!el || !c) return;
      const next = `translate(${-c.scrollX}px, ${-c.scrollY}px) ${ANCHOR}`;
      if (next === live.current.move) return;
      live.current.move = next;
      el.style.transform = next;
    },
    [current],
  );

  // 구독은 마운트할 때 한 번만(말풍선이 사라졌다 다시 나타나도 다시 걸지 않는다)
  useLayoutEffect(() => {
    const offCamera = bus.onCamera(follow);
    const offStore = store.subscribe((s, prev) => {
      if (s.player !== prev.player || s.target !== prev.target) anchor();
    });
    return () => {
      offCamera();
      offStore();
    };
  }, [bus, store, follow, anchor]);

  // 말풍선이 (다시) 나타나면 바로 제자리에 놓고, 크기는 ResizeObserver로 받는다(레이아웃이 끝난 뒤 알려 준다. 없으면 0으로 본다)
  useLayoutEffect(() => {
    if (!visible) return;
    anchor();
    follow(bus.camera);
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const e = entries[entries.length - 1];
      const box = e.borderBoxSize?.[0];
      const width = box ? box.inlineSize : e.contentRect.width;
      const height = box ? box.blockSize : e.contentRect.height;
      const l = live.current;
      if (current() !== el || (width === l.width && height === l.height)) return;
      l.width = width;
      l.height = height;
      anchor();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [visible, bus, anchor, follow, current]);

  if (!target || !visible) return null;
  return (
    <div ref={ref} className="bubble" aria-live="polite">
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
