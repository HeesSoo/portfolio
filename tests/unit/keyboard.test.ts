// 키보드 명령(keyCommand): 영문 자판은 e.key, 한글 자판처럼 영문이 아닌 글자는 자판 위치 e.code로 본다.
// 이동(WASD·화살표), 살펴보기(E·Enter·Space), 큰 지도(M), 도움말(?) — REQ-12 키보드 조작.
import { describe, expect, it } from "vitest";
import { keyCommand, keyDir } from "@/lib/input";

describe("keyCommand — 영문 자판(e.key)", () => {
  it("WASD와 화살표는 이동", () => {
    expect(keyCommand({ key: "w", code: "KeyW" })).toEqual({ kind: "move", dir: "up" });
    expect(keyCommand({ key: "A", code: "KeyA", shiftKey: true })).toEqual({ kind: "move", dir: "left" });
    expect(keyCommand({ key: "s", code: "KeyS" })).toEqual({ kind: "move", dir: "down" });
    expect(keyCommand({ key: "d", code: "KeyD" })).toEqual({ kind: "move", dir: "right" });
    expect(keyCommand({ key: "ArrowUp", code: "ArrowUp" })).toEqual({ kind: "move", dir: "up" });
    expect(keyCommand({ key: "ArrowRight", code: "ArrowRight" })).toEqual({ kind: "move", dir: "right" });
  });

  it("E·Enter·Space는 살펴보기, 어느 키인지 구분한다", () => {
    expect(keyCommand({ key: "e", code: "KeyE" })).toEqual({ kind: "examine", via: "e" });
    expect(keyCommand({ key: "E", code: "KeyE", shiftKey: true })).toEqual({ kind: "examine", via: "e" });
    expect(keyCommand({ key: "Enter", code: "Enter" })).toEqual({ kind: "examine", via: "enter" });
    expect(keyCommand({ key: " ", code: "Space" })).toEqual({ kind: "examine", via: "space" });
  });

  it("M은 큰 지도, ?(Shift+/)는 도움말", () => {
    expect(keyCommand({ key: "m", code: "KeyM" })).toEqual({ kind: "map" });
    expect(keyCommand({ key: "M", code: "KeyM", shiftKey: true })).toEqual({ kind: "map" });
    expect(keyCommand({ key: "?", code: "Slash", shiftKey: true })).toEqual({ kind: "help" });
  });

  it("다른 키·Escape·Tab은 명령이 없다", () => {
    expect(keyCommand({ key: "q", code: "KeyQ" })).toBeNull();
    expect(keyCommand({ key: "/", code: "Slash" })).toBeNull();
    expect(keyCommand({ key: "Escape", code: "Escape" })).toBeNull();
    expect(keyCommand({ key: "Tab", code: "Tab" })).toBeNull();
  });

  it("영문 다른 배열은 글자 기준(Dvorak에서 KeyD 위치의 e는 살펴보기)", () => {
    expect(keyCommand({ key: "e", code: "KeyD" })).toEqual({ kind: "examine", via: "e" });
    expect(keyCommand({ key: ".", code: "KeyE" })).toBeNull();
  });
});

describe("keyCommand — 한글 자판(e.key가 한글)", () => {
  it("ㅈㅁㄴㅇ(W·A·S·D 위치)는 이동", () => {
    expect(keyCommand({ key: "ㅈ", code: "KeyW" })).toEqual({ kind: "move", dir: "up" });
    expect(keyCommand({ key: "ㅁ", code: "KeyA" })).toEqual({ kind: "move", dir: "left" });
    expect(keyCommand({ key: "ㄴ", code: "KeyS" })).toEqual({ kind: "move", dir: "down" });
    expect(keyCommand({ key: "ㅇ", code: "KeyD" })).toEqual({ kind: "move", dir: "right" });
    expect(keyCommand({ key: "ㅉ", code: "KeyW", shiftKey: true })).toEqual({ kind: "move", dir: "up" });
  });

  it("ㄷ(E 위치)는 살펴보기, ㅡ(M 위치)는 큰 지도", () => {
    expect(keyCommand({ key: "ㄷ", code: "KeyE" })).toEqual({ kind: "examine", via: "e" });
    expect(keyCommand({ key: "ㄸ", code: "KeyE", shiftKey: true })).toEqual({ kind: "examine", via: "e" });
    expect(keyCommand({ key: "ㅡ", code: "KeyM" })).toEqual({ kind: "map" });
  });

  it("IME가 Process·Unidentified로 알려도 자판 위치로 본다", () => {
    expect(keyCommand({ key: "Process", code: "KeyE" })).toEqual({ kind: "examine", via: "e" });
    expect(keyCommand({ key: "Unidentified", code: "KeyW" })).toEqual({ kind: "move", dir: "up" });
    expect(keyCommand({ key: "Process", code: "Slash", shiftKey: true })).toEqual({ kind: "help" });
    expect(keyCommand({ key: "Process", code: "Slash" })).toBeNull();
  });

  it("그 밖의 한글 자리는 명령이 없다", () => {
    expect(keyCommand({ key: "ㅂ", code: "KeyQ" })).toBeNull();
    expect(keyCommand({ key: "ㅎ", code: "KeyG" })).toBeNull();
    expect(keyCommand({ key: "ㅎ" })).toBeNull();
  });
});

describe("keyDir — 놓기(keyup)", () => {
  it("누를 때와 같은 방향을 돌려준다(누르는 중 한/영을 바꿔도)", () => {
    expect(keyDir({ key: "w", code: "KeyW" })).toBe("up");
    expect(keyDir({ key: "ㅈ", code: "KeyW" })).toBe("up");
    expect(keyDir({ key: "ArrowLeft", code: "ArrowLeft" })).toBe("left");
  });
  it("이동이 아닌 키는 null", () => {
    expect(keyDir({ key: "ㄷ", code: "KeyE" })).toBeNull();
    expect(keyDir({ key: " ", code: "Space" })).toBeNull();
  });
});
