"use client";
// S-05 큰 지도(M): 구역 이름 5개, 전시대 10개(본 곳 ✓ + 화면 낭독용 글자), 현재 위치. 순간 이동은 하지 않는다.
import { Dialog } from "./dialog";
import { OverviewCanvas } from "./overview-canvas";
import { progressLabel, zoneName, type World } from "@/lib/world";
import { projectLabel, type Project } from "@/lib/content";

type Props = {
  world: World;
  projects: Project[];
  seen: string[];
  aboutSeen: boolean;
  contactSeen: boolean;
  player: { x: number; y: number };
  zoneId: string;
  kinds: Record<string, "work" | "side">;
  onClose: () => void;
  returnFocus: () => void;
};

const pct = (v: number, of: number) => `${(v / of) * 100}%`;

export function MapDialog({ world, projects, seen, aboutSeen, contactSeen, player, zoneId, kinds, onClose, returnFocus }: Props) {
  const { width, height } = world.map;
  const booths = projects.map((p) => ({ p, o: world.objects.find((o) => o.projectId === p.id) })).filter((b) => b.o);
  const here = zoneName(world, zoneId);
  return (
    <Dialog
      kind="map"
      titleId="map-title"
      head="큰 지도"
      headIsTitle
      onClose={onClose}
      returnFocus={returnFocus}
      className="dlg--map"
      footer={
        <>
          <span className="dlg-hint">M 또는 ESC로 닫아요. 지도는 보기만 하고 순간 이동은 하지 않아요.</span>
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            닫기
          </button>
        </>
      }
    >
      <div className="dlg-body dlg-body--single map-body">
        <div className="map-top">
          <div className="map-frame" role="img" aria-label={`맵 전체: 구역 ${world.zones.length}곳과 전시대 ${booths.length}곳, 현재 위치 ${here}`}>
            <OverviewCanvas world={world} cell={16} kinds={kinds} className="map-canvas" />
            {world.zones.map((z) => (
              <span key={z.id} className="map-zone" style={{ left: pct(z.xMin, width), top: pct(4, height) }}>
                {z.name}
              </span>
            ))}
            {booths.map(({ p, o }) => (
              <span key={p.id} className="map-pin" style={{ left: pct(o!.x, width), top: pct(o!.y + 1, height) }}>
                <span className="map-pin-no">{p.no ?? "S"}</span>
                {seen.includes(p.id) ? <span className="map-pin-seen">✓</span> : null}
              </span>
            ))}
            <span className="map-me" style={{ left: pct(player.x, width), top: pct(player.y, height) }}>
              나
            </span>
          </div>
          <div className="map-legend">
            <div className="legend-row">
              <span className="tag tag--seen" aria-hidden="true">
                ✓
              </span>
              본 곳
            </div>
            <div className="legend-row">
              <span className="tag tag--me" aria-hidden="true">
                나
              </span>
              지금 위치 · {here}
            </div>
            <div className="legend-row meta">본 {progressLabel(projects, seen)}</div>
            <div className="legend-row meta">
              내 정보 {aboutSeen ? "✓" : "아직"} · Contact {contactSeen ? "✓" : "아직"}
            </div>
          </div>
        </div>
        <ul className="map-list" aria-label="전시대 목록">
          {booths.map(({ p }) => {
            const isSeen = seen.includes(p.id);
            return (
              <li key={p.id} className="map-item" data-seen={isSeen ? "true" : "false"}>
                <span className="map-item-no" aria-hidden="true">
                  {p.no ?? "사이드"}
                </span>
                <span className="map-item-name">{projectLabel(p)}</span>
                {isSeen ? (
                  <span className="map-item-seen">
                    <span aria-hidden="true">✓</span>
                    <span className="sr-only">본 곳</span>
                  </span>
                ) : (
                  <span className="sr-only">아직 안 본 곳</span>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </Dialog>
  );
}
