// 게임(Phaser) ↔ 화면(React HUD·대화상자) 상태. zustand(D1).
import { createStore } from "zustand/vanilla";
import { useStore } from "zustand";
import { pickTarget, zoneAt, type World, type WorldObject } from "./world";

export type DialogKind = "about" | "project" | "contact" | "map" | "help";
export type GameStatus = "loading" | "ready" | "error";

export type WorldState = {
  status: GameStatus;
  player: { x: number; y: number };
  zoneId: string;
  target: WorldObject | null;
  dialog: DialogKind | null;
  projectIndex: number;
  seenProjects: string[];
  aboutSeen: boolean;
  contactSeen: boolean;
  reducedMotion: boolean;
};

export type WorldActions = {
  setStatus: (s: GameStatus) => void;
  setPlayer: (x: number, y: number) => void;
  setReducedMotion: (v: boolean) => void;
  openDialog: (kind: DialogKind, projectIndex?: number) => void;
  closeDialog: () => void;
  showProject: (index: number) => void;
};

export type WorldStore = ReturnType<typeof createWorldStore>;

/** 새로 고침하면 처음부터(진행 표시 저장 안 함) */
export function createWorldStore(world: World, projectIds: string[]) {
  const start = world.map.start;
  return createStore<WorldState & WorldActions>()((set, get) => {
    const markProject = (index: number) => {
      const id = projectIds[index];
      const seen = get().seenProjects;
      return id && !seen.includes(id) ? [...seen, id] : seen;
    };
    return {
      status: "loading",
      player: { ...start },
      zoneId: zoneAt(world, start.x, null),
      target: pickTarget(world, start),
      dialog: null,
      projectIndex: 0,
      seenProjects: [],
      aboutSeen: false,
      contactSeen: false,
      reducedMotion: false,
      setStatus: (status) => set({ status }),
      setReducedMotion: (reducedMotion) => set({ reducedMotion }),
      setPlayer: (x, y) => {
        const s = get();
        if (s.player.x === x && s.player.y === y) return;
        set({ player: { x, y }, zoneId: zoneAt(world, x, s.zoneId), target: pickTarget(world, { x, y }) });
      },
      openDialog: (kind, projectIndex) => {
        if (get().dialog) return; // 열린 동안 다른 대화상자를 열지 않는다(AC-44)
        if (kind === "project") {
          const index = Math.max(0, Math.min(projectIds.length - 1, projectIndex ?? 0));
          set({ dialog: kind, projectIndex: index, seenProjects: markProject(index) });
        } else if (kind === "about") set({ dialog: kind, aboutSeen: true });
        else if (kind === "contact") set({ dialog: kind, contactSeen: true });
        else set({ dialog: kind });
      },
      closeDialog: () => set({ dialog: null }),
      showProject: (index) => {
        if (index < 0 || index >= projectIds.length) return;
        set({ projectIndex: index, seenProjects: markProject(index) });
      },
    };
  });
}

export function useWorld<T>(store: WorldStore, selector: (s: WorldState & WorldActions) => T): T {
  return useStore(store, selector);
}
