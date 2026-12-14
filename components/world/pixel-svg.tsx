// 픽셀 그림(lib/pixel-art)을 SVG로 그린다. 정수배로만 키운다. 반투명 색(바닥 그림자)은 fill-opacity로.
import type { PixelArt } from "@/lib/pixel-art";

export function PixelSvg({ art, scale, label }: { art: PixelArt; scale: number; label?: string }) {
  const a11y = label ? { role: "img", "aria-label": label } : { "aria-hidden": true as const };
  return (
    <svg width={art.w * scale} height={art.h * scale} viewBox={`0 0 ${art.w} ${art.h}`} shapeRendering="crispEdges" focusable="false" {...a11y}>
      {art.rects.map(([x, y, w, h, c, a], i) => (
        <rect key={i} x={x} y={y} width={w} height={h} fill={c} fillOpacity={a < 1 ? a : undefined} />
      ))}
    </svg>
  );
}
