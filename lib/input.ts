// 키 입력 해석과 이동 입력.
// 이동 입력: 누르고 있는 방향키(나중에 누른 것이 먼저)와 조이스틱 방향.
import { keyToDir, type Dir } from "./world";

/** 키보드 명령: 이동, 살펴보기(E·Enter·Space), 큰 지도(M), 도움말(?) */
export type KeyCommand =
  | { kind: "move"; dir: Dir }
  | { kind: "examine"; via: "e" | "enter" | "space" }
  | { kind: "map" }
  | { kind: "help" };

export type KeyLike = { key: string; code?: string; shiftKey?: boolean };

function fromKey(key: string): KeyCommand | null {
  const dir = keyToDir(key);
  if (dir) return { kind: "move", dir };
  switch (key) {
    case "e":
    case "E":
      return { kind: "examine", via: "e" };
    case "Enter":
      return { kind: "examine", via: "enter" };
    case " ":
      return { kind: "examine", via: "space" };
    case "m":
    case "M":
      return { kind: "map" };
    case "?":
      return { kind: "help" };
    default:
      return null;
  }
}

/** 자판 위치(KeyboardEvent.code) → 명령. 한글 자판처럼 글자가 영문이 아닐 때 쓴다 */
function fromCode(code: string, shiftKey: boolean): KeyCommand | null {
  switch (code) {
    case "KeyW":
      return { kind: "move", dir: "up" };
    case "KeyS":
      return { kind: "move", dir: "down" };
    case "KeyA":
      return { kind: "move", dir: "left" };
    case "KeyD":
      return { kind: "move", dir: "right" };
    case "KeyE":
      return { kind: "examine", via: "e" };
    case "KeyM":
      return { kind: "map" };
    case "Slash":
      return shiftKey ? { kind: "help" } : null;
    default:
      return null;
  }
}

/**
 * 키 이벤트 → 명령. 먼저 e.key(화살표·WASD·E·Enter·Space·M·?)로 보고,
 * 글자가 영문·기호(ASCII 한 글자)가 아니면(한글 자판의 "ㄷ"·"ㅈ", IME의 "Process" 등)
 * 자판 위치 e.code(KeyE·KeyW·KeyA·KeyS·KeyD·KeyM·Shift+Slash)로 본다.
 * 영문 자판에서는 지금처럼 글자 기준이라 다른 영문 배열(Dvorak 등)도 바뀌지 않는다.
 */
export function keyCommand(e: KeyLike): KeyCommand | null {
  const byKey = fromKey(e.key);
  if (byKey) return byKey;
  if (/^[\x20-\x7e]$/.test(e.key)) return null;
  return e.code ? fromCode(e.code, !!e.shiftKey) : null;
}

/** 이동 방향만(keyup에서 놓기용) */
export function keyDir(e: KeyLike): Dir | null {
  const c = keyCommand(e);
  return c?.kind === "move" ? c.dir : null;
}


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
