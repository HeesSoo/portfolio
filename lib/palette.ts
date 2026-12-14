// UI·미니맵·큰 지도에서 쓰는 기본 12색(docs/design.md). 그림 데이터(design/art/pixel-art-32.json)의 앞 12색과 값이 같다.
// 첫 화면(미니맵)에서 불리므로 그림 데이터와 따로 둔다(그림 JSON이 첫 화면 JS에 들어가지 않게).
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
