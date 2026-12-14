"use client";
// 게임 화면 공용 의존성(상태 저장소, 입력, 카메라 알림, 내용)
import { createContext, useContext } from "react";
import type { WorldStore } from "@/lib/store";
import type { InputState } from "@/lib/input";
import type { GameBus } from "@/lib/game-bus";
import type { World } from "@/lib/world";
import type { Resume } from "@/lib/content";

export type WorldContextValue = {
  store: WorldStore;
  input: InputState;
  bus: GameBus;
  world: World;
  resume: Resume;
  /** 살펴보기(E·Enter·Space·보기 버튼) */
  interact: () => void;
  /** 대화상자를 닫은 뒤 게임 캔버스로 포커스를 돌려준다 */
  focusGame: () => void;
};

export const WorldContext = createContext<WorldContextValue | null>(null);

export function useWorldContext() {
  const v = useContext(WorldContext);
  if (!v) throw new Error("WorldContext가 없습니다");
  return v;
}
