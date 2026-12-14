"use client";
// S-09 모바일: 가상 조이스틱 128px + 살펴보기 버튼 84px(D12)
import { useRef } from "react";
import { useWorldContext } from "./context";
import { useWorld } from "@/lib/store";
import { joystickDir } from "@/lib/world";

const KNOB_MAX = 36;

export function TouchControls() {
  const { store, input, interact } = useWorldContext();
  const target = useWorld(store, (s) => s.target);
  const knob = useRef<HTMLDivElement>(null);
  const center = useRef<{ x: number; y: number; id: number } | null>(null);

  const move = (dx: number, dy: number) => {
    const len = Math.hypot(dx, dy) || 1;
    const k = Math.min(1, KNOB_MAX / len);
    if (knob.current) knob.current.style.transform = `translate(${Math.round(dx * k)}px, ${Math.round(dy * k)}px)`;
    input.setStick(joystickDir(dx, dy));
  };
  const end = () => {
    center.current = null;
    if (knob.current) knob.current.style.transform = "";
    input.setStick(null);
  };

  return (
    <div className="touch-ui only-touch">
      <div className="touch-scrim" aria-hidden="true" />
      <div
        data-testid="joystick"
        className="joystick"
        aria-hidden="true"
        onPointerDown={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          center.current = { x: r.left + r.width / 2, y: r.top + r.height / 2, id: e.pointerId };
          e.currentTarget.setPointerCapture?.(e.pointerId);
          move(e.clientX - center.current.x, e.clientY - center.current.y);
        }}
        onPointerMove={(e) => {
          const c = center.current;
          if (!c || c.id !== e.pointerId) return;
          move(e.clientX - c.x, e.clientY - c.y);
        }}
        onPointerUp={end}
        onPointerCancel={end}
        onLostPointerCapture={end}
      >
        <div ref={knob} className="joystick-knob" />
      </div>
      <span className="touch-label touch-label--stick">끌어서 이동</span>
      <button
        type="button"
        className="interact-btn"
        aria-label={target ? `살펴보기: ${target.label}` : "살펴보기"}
        aria-disabled={target ? undefined : "true"}
        onClick={() => interact()}
      >
        보기
      </button>
      <span className="touch-label touch-label--interact">살펴보기</span>
    </div>
  );
}
