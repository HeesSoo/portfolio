// 코드로 그리는 픽셀 그림(design/handoff/v0.1.md 4장). [x, y, w, h, 색] — 원본 16px 격자.
export type PixelRect = readonly [number, number, number, number, string];
export type PixelArt = { w: number; h: number; rects: readonly PixelRect[] };

export const PALETTE = {
  ink: "#1E2235",
  cream: "#FFF6E5",
  sky: "#2F6BC7",
  sunset: "#F08A3C",
  grass: "#6BAA4F",
  wood: "#7A4E33",
  woodLight: "#9C6A47",
  hair: "#3A2A20",
  skin: "#F2C9A0",
  sand: "#E2C48A",
  ice: "#BFDCEB",
} as const;

const P = PALETTE;

function person(clothes: string, extra: PixelRect[] = [], legs: PixelRect[] = [
  [3, 13, 2, 3, P.ink],
  [7, 13, 2, 3, P.ink],
]): PixelArt {
  return {
    w: 12,
    h: 16,
    rects: [
      [3, 0, 6, 2, P.hair],
      ...extra,
      [3, 2, 6, 5, P.skin],
      [4, 4, 1, 1, P.ink],
      [7, 4, 1, 1, P.ink],
      [2, 7, 8, 6, clothes],
      ...legs,
    ],
  };
}

export const PLAYER = person(P.sky);
/** 걷기 두 동작(다리 번갈아) */
export const PLAYER_WALK_A = person(P.sky, [], [
  [3, 13, 2, 3, P.ink],
  [7, 13, 2, 2, P.ink],
]);
export const PLAYER_WALK_B = person(P.sky, [], [
  [3, 13, 2, 2, P.ink],
  [7, 13, 2, 3, P.ink],
]);
/** 뒤돌아 선 모습(위로 걸을 때): 얼굴 대신 머리카락 */
function back(legs: PixelRect[] = [
  [3, 13, 2, 3, P.ink],
  [7, 13, 2, 3, P.ink],
]): PixelArt {
  return {
    w: 12,
    h: 16,
    rects: [[3, 0, 6, 7, P.hair], [2, 7, 8, 6, P.sky], ...legs],
  };
}
export const PLAYER_BACK = back();
/** 뒷모습 걷기 두 동작(다리 번갈아) */
export const PLAYER_BACK_A = back([
  [3, 13, 2, 3, P.ink],
  [7, 13, 2, 2, P.ink],
]);
export const PLAYER_BACK_B = back([
  [3, 13, 2, 2, P.ink],
  [7, 13, 2, 3, P.ink],
]);

export const NPC = person(P.sunset, [
  [2, 1, 1, 5, P.hair],
  [9, 1, 1, 5, P.hair],
]);

export function boothArt(screen: string): PixelArt {
  return {
    w: 16,
    h: 16,
    rects: [
      [2, 1, 12, 9, P.ink],
      [3, 2, 10, 7, screen],
      [4, 3, 4, 1, P.cream],
      [7, 10, 2, 2, P.ink],
      [2, 12, 12, 4, P.wood],
      [2, 12, 12, 1, P.woodLight],
    ],
  };
}

export const METRIC_STAR: PixelArt = {
  w: 10,
  h: 10,
  rects: [
    [3, 0, 4, 10, P.ink],
    [0, 3, 10, 4, P.ink],
    [1, 1, 8, 8, P.ink],
    [4, 1, 2, 8, P.sunset],
    [1, 4, 8, 2, P.sunset],
    [2, 2, 6, 6, P.sunset],
  ],
};

export const SIGN: PixelArt = {
  w: 16,
  h: 16,
  rects: [
    [1, 1, 14, 9, P.ink],
    [2, 2, 12, 7, P.sand],
    [4, 4, 8, 1, P.ink],
    [4, 6, 6, 1, P.ink],
    [7, 10, 2, 6, P.wood],
  ],
};

export const FRAME: PixelArt = {
  w: 16,
  h: 16,
  rects: [
    [2, 1, 12, 12, P.ink],
    [3, 2, 10, 10, P.cream],
    [5, 4, 6, 1, P.ink],
    [5, 6, 6, 1, P.ink],
    [5, 8, 4, 1, P.ink],
    [6, 13, 4, 3, P.wood],
  ],
};

export const MAILBOX: PixelArt = {
  w: 16,
  h: 16,
  rects: [
    [2, 2, 12, 8, P.ink],
    [3, 3, 10, 6, P.sunset],
    [5, 5, 6, 1, P.ink],
    [7, 10, 2, 6, P.wood],
  ],
};

export const BOARD: PixelArt = {
  w: 16,
  h: 16,
  rects: [
    [1, 1, 14, 11, P.ink],
    [2, 2, 12, 9, P.cream],
    [4, 4, 5, 1, P.ink],
    [4, 6, 8, 1, P.ink],
    [4, 8, 8, 1, P.ink],
    [3, 12, 2, 4, P.wood],
    [11, 12, 2, 4, P.wood],
  ],
};

export const DOOR: PixelArt = {
  w: 16,
  h: 16,
  rects: [
    [3, 0, 10, 16, P.wood],
    [4, 1, 8, 15, P.sky],
    [5, 2, 6, 5, P.ice],
    [10, 9, 1, 2, P.cream],
  ],
};

export const START_MARK: PixelArt = {
  w: 16,
  h: 16,
  rects: [
    [2, 2, 12, 2, P.cream],
    [2, 12, 12, 2, P.cream],
    [2, 4, 2, 8, P.cream],
    [12, 4, 2, 8, P.cream],
    [6, 6, 4, 4, P.sky],
  ],
};

export const TREE: PixelArt = {
  w: 16,
  h: 16,
  rects: [
    [4, 1, 8, 2, "#2E5A26"],
    [2, 3, 12, 7, "#2E5A26"],
    [4, 3, 5, 3, "#4E8A3A"],
    [3, 10, 10, 1, "#24481E"],
    [7, 11, 2, 5, P.wood],
  ],
};

export const FLOWER: PixelArt = {
  w: 16,
  h: 16,
  rects: [
    [3, 4, 2, 2, "#F2B5C4"],
    [10, 9, 2, 2, P.cream],
    [6, 11, 2, 2, P.sunset],
    [4, 6, 1, 2, "#3B6E31"],
    [10, 11, 1, 2, "#3B6E31"],
  ],
};

/** 대상 종류 → 그림 */
export function objectArt(kind: string, mark?: string, projectKind?: "work" | "side"): PixelArt {
  switch (kind) {
    case "npc":
      return NPC;
    case "sign":
      return SIGN;
    case "frame":
      return FRAME;
    case "mailbox":
      return MAILBOX;
    case "board":
      return BOARD;
    case "door":
      return DOOR;
    default:
      return boothArt(projectKind === "side" ? P.grass : mark === "metric" ? P.sunset : P.sky);
  }
}
