"use client";
// S-01 HUD: 구역 이름, 진행 표시, 텍스트 버전·PDF·도움말, 조작 안내(D5, REQ-08)
// data-hud-block: 맵 위 구역 표지가 피해 가는 상자(game/start.ts)
import { useWorldContext } from "./context";
import { DocIcon, DownloadIcon, MapIcon } from "./icons";
import { useWorld } from "@/lib/store";
import { progressLabel, zoneName } from "@/lib/world";

function Keycap({ children }: { children: string }) {
  return <kbd className="keycap keycap--dark">{children}</kbd>;
}

export function Hud() {
  const { store, world, resume } = useWorldContext();
  const zoneId = useWorld(store, (s) => s.zoneId);
  const seen = useWorld(store, (s) => s.seenProjects);
  const aboutSeen = useWorld(store, (s) => s.aboutSeen);
  const contactSeen = useWorld(store, (s) => s.contactSeen);
  const openDialog = useWorld(store, (s) => s.openDialog);

  return (
    <>
      <div className="hud-left">
        <div className="hud-zone" data-hud-block="">{zoneName(world, zoneId)}</div>
        <ul className="hud-progress" aria-label="진행" data-hud-block="">
          <li className={`hud-chip only-desk ${aboutSeen ? "hud-chip--done" : "hud-chip--todo"}`}>{aboutSeen ? "내 정보 ✓" : "내 정보"}</li>
          <li className="hud-chip">{progressLabel(resume.projects, seen)}</li>
          <li className={`hud-chip only-desk ${contactSeen ? "hud-chip--done" : "hud-chip--todo"}`}>{contactSeen ? "Contact ✓" : "Contact"}</li>
        </ul>
      </div>
      <div className="hud-right" data-hud-block="">
        <a className="btn btn--secondary hud-btn" href="/resume">
          <DocIcon />
          <span className="hud-btn-text">텍스트 버전</span>
        </a>
        <a className="btn btn--primary hud-btn" href="/resume.pdf" download>
          <DownloadIcon />
          <span className="hud-btn-text">PDF 다운로드</span>
        </a>
        <button type="button" className="btn btn--secondary btn--icon hud-help only-desk" aria-label="조작 도움말" onClick={() => openDialog("help")}>
          ?
        </button>
        <button type="button" className="btn btn--secondary btn--icon only-touch" aria-label="큰 지도" onClick={() => openDialog("map")}>
          <MapIcon />
        </button>
      </div>
      <div className="hud-controls only-desk">
        <span className="hud-control">
          <Keycap>←↑↓→</Keycap> <Keycap>WASD</Keycap> 이동
        </span>{" "}
        <span className="hud-control">
          <Keycap>E</Keycap> <Keycap>Enter</Keycap> <Keycap>Space</Keycap> 살펴보기
        </span>{" "}
        <span className="hud-control">
          <Keycap>M</Keycap> 큰 지도
        </span>{" "}
        <span className="hud-control">
          <Keycap>?</Keycap> 도움말
        </span>{" "}
        <span className="hud-control">
          <Keycap>ESC</Keycap> 닫기
        </span>
      </div>
    </>
  );
}
