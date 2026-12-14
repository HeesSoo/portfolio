// 게임 청크(game/start + Phaser)와 구역 표지 글꼴을 하이드레이트 직후 바로 받기 시작한다(tests/perf/baseline.md G6).
// 예전에는 WorldApp 렌더 → game-canvas 청크 → effect에서 import로 3단 폭포였다. 지금은 WorldApp 마운트 때 한 번에 시작하고,
// GameCanvas는 같은 Promise를 기다린다(이미 받았으면 바로 시작).
import { perfMark } from "@/lib/perf-marks";

type GameModule = typeof import("@/game/start");

let game: Promise<GameModule> | null = null;
const fonts = new Map<string, Promise<void>>();

/** 구역 표지 글꼴을 기다리는 최대 시간(ms). 서브셋 글꼴이 작고 preload되어 있어 대개 바로 끝난다. 못 불러도 계속 */
export const FONT_WAIT_MS = 1000;

export function preloadGame(): Promise<GameModule> {
  if (!game) {
    perfMark("phaser-load-start");
    game = import("@/game/start").then((m) => {
      perfMark("phaser-load-end");
      return m;
    });
    // 실패하면 다시 시도할 수 있게 비운다(오류 화면의 다시 시도)
    game.catch(() => {
      game = null;
    });
  }
  return game;
}

export function preloadFont(family: string): Promise<void> {
  let p = fonts.get(family);
  if (!p) {
    const load = typeof document !== "undefined" && document.fonts ? document.fonts.load(`22px ${family}`).then(() => undefined, () => undefined) : Promise.resolve();
    p = Promise.race([load, new Promise<void>((r) => setTimeout(r, FONT_WAIT_MS))]).then(() => perfMark("fonts-ready"));
    fonts.set(family, p);
  }
  return p;
}

/** 맵 위 구역 표지 글꼴(next/font가 만든 이름) */
export function zoneFontFamily(): string {
  return getComputedStyle(document.documentElement).getPropertyValue("--font-galmuri").trim() || "monospace";
}
