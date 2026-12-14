// 이동 입력: 누르고 있는 방향키(나중에 누른 것이 먼저)와 조이스틱 방향.
import type { Dir } from "./world";

export class InputState {
  private held: Dir[] = [];
  private stick: Dir | null = null;

  press(d: Dir) {
    this.held = [...this.held.filter((h) => h !== d), d];
  }
  release(d: Dir) {
    this.held = this.held.filter((h) => h !== d);
  }
  setStick(d: Dir | null) {
    this.stick = d;
  }
  clear() {
    this.held = [];
    this.stick = null;
  }
  /** 지금 가려는 방향 */
  current(): Dir | null {
    return this.stick ?? this.held[this.held.length - 1] ?? null;
  }
}
