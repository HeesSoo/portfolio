// 시작 단계 시점 기록(`?perf=1` 오버레이가 읽는다). 오버레이가 없어도 performance.mark 몇 번뿐이라 비용이 거의 없다.
// 시점은 performance.now() 기준(내비게이션 시작 = 0).
export type PerfMarkName = "phaser-load-start" | "phaser-load-end" | "fonts-ready" | "create-start" | "create-end" | "ready";

export const perfInfo: { marks: Partial<Record<PerfMarkName, number>>; renderer: string } = { marks: {}, renderer: "" };

/** 다시 시도하면 새 값으로 바꾸는 시점(나머지는 처음 값) */
const REPEAT = new Set<PerfMarkName>(["create-start", "create-end", "ready"]);

export function perfMark(name: PerfMarkName) {
  if (typeof performance === "undefined") return;
  // 처음 한 번만 기록(다시 시도해도 첫 시작 시점을 남긴다. ready는 마지막 값)
  if (perfInfo.marks[name] !== undefined && !REPEAT.has(name)) return;
  perfInfo.marks[name] = performance.now();
  try {
    performance.mark(`perf:${name}`);
  } catch {
    // mark를 못 써도 값은 남았다
  }
}
