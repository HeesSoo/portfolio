"use client";
// 미니맵·큰 지도 바닥: 칸마다 색 사각형을 직접 그린다(design/handoff/v0.1.md 2장).
import { useEffect, useRef } from "react";
import { drawOverview } from "@/lib/map-colors";
import { PALETTE } from "@/lib/pixel-art";
import type { World } from "@/lib/world";

export function objectColor(kinds: Record<string, "work" | "side">) {
  return (kind: string, mark?: string, projectId?: string) => {
    if (kind === "booth") return projectId && kinds[projectId] === "side" ? PALETTE.grass : mark === "metric" ? PALETTE.sunset : PALETTE.sky;
    if (kind === "mailbox") return PALETTE.sunset;
    if (kind === "npc") return PALETTE.sunset;
    if (kind === "door") return PALETTE.sky;
    return PALETTE.cream;
  };
}

export function OverviewCanvas({ world, cell, kinds, className }: { world: World; cell: number; kinds: Record<string, "work" | "side">; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    drawOverview(ctx, world, cell, objectColor(kinds));
  }, [world, cell, kinds]);
  return <canvas ref={ref} className={className} width={world.map.width * cell} height={world.map.height * cell} aria-hidden="true" />;
}
