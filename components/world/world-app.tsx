"use client";
// `/` 게임 월드(S-01~S-06, S-08, S-09). 상태는 [data-testid="world"]의 data 속성으로도 보인다(스펙 "테스트용 상태 읽기").
// 걸음마다 이 컴포넌트를 다시 그리지 않는다: player·zoneId는 구독하지 않고, data-player-x/y·data-zone은 store 구독으로 DOM에 직접 쓴다.
import dynamic from "next/dynamic";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { WorldContext, type WorldContextValue } from "./context";
import { Hud } from "./hud";
import { Minimap } from "./minimap";
import { Bubble } from "./bubble";
import { TouchControls } from "./touch-controls";
import { LoadingScreen, ErrorScreen } from "./status-screens";
import { AboutDialog } from "./about-dialog";
import { ProjectDialog } from "./project-dialog";
import { ContactDialog } from "./contact-dialog";
import { MapDialog } from "./map-dialog";
import { HelpDialog } from "./help-dialog";
import { createWorldStore, useWorld, type WorldStore } from "@/lib/store";
import { InputState, keyCommand, keyDir } from "@/lib/input";
import { GameBus } from "@/lib/game-bus";
import { zoneName, type World } from "@/lib/world";
import type { Resume } from "@/lib/content";
import { preloadGame } from "./game-preload";

// 캔버스 청크를 받기 시작할 때 게임 청크(game/start + Phaser)도 함께 받기 시작한다(폭포 3단 → 1단)
const GameCanvas = dynamic(
  () => {
    preloadGame().catch(() => undefined);
    return import("./game-canvas");
  },
  { ssr: false },
);

// useLayoutEffect는 서버에서 경고를 내므로 브라우저에서만
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** 큰 지도: 열려 있을 때만 플레이어 위치를 구독한다 */
function LiveMapDialog(props: Omit<Parameters<typeof MapDialog>[0], "player" | "zoneId"> & { store: WorldStore }) {
  const { store, ...rest } = props;
  const player = useWorld(store, (s) => s.player);
  const zoneId = useWorld(store, (s) => s.zoneId);
  return <MapDialog {...rest} player={player} zoneId={zoneId} />;
}

/** 글자를 치는 자리(입력란)나 누를 수 있는 요소(링크·버튼)에 포커스가 있으면 살펴보기 키를 가로채지 않는다 */
function isInteractiveTarget(t: EventTarget | null) {
  if (!(t instanceof HTMLElement)) return false;
  if (t.isContentEditable) return true;
  return !!t.closest("a[href], button, input, textarea, select, [role='button']");
}

export function downloadPdf() {
  const a = document.createElement("a");
  a.href = "/resume.pdf";
  a.download = "resume.pdf";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function WorldApp({ resume, world }: { resume: Resume; world: World }) {
  const projectIds = useMemo(() => resume.projects.map((p) => p.id), [resume]);
  const kinds = useMemo(() => Object.fromEntries(resume.projects.map((p) => [p.id, p.kind])) as Record<string, "work" | "side">, [resume]);
  const [store] = useState<WorldStore>(() => createWorldStore(world, projectIds));
  const [input] = useState(() => new InputState());
  const [bus] = useState(() => new GameBus());
  const worldRef = useRef<HTMLDivElement>(null);
  const [attempt, setAttempt] = useState(0);

  const status = useWorld(store, (s) => s.status);
  const dialog = useWorld(store, (s) => s.dialog);
  const projectIndex = useWorld(store, (s) => s.projectIndex);
  const seen = useWorld(store, (s) => s.seenProjects);
  const aboutSeen = useWorld(store, (s) => s.aboutSeen);
  const contactSeen = useWorld(store, (s) => s.contactSeen);
  const reducedMotion = useWorld(store, (s) => s.reducedMotion);

  const focusGame = useCallback(() => {
    const root = worldRef.current;
    if (!root) return;
    const canvas = root.querySelector<HTMLCanvasElement>(".game-canvas canvas");
    (canvas ?? root).focus({ preventScroll: true });
  }, []);

  const interact = useCallback(() => {
    const s = store.getState();
    if (s.dialog || s.status !== "ready" || !s.target) return;
    const o = s.target;
    switch (o.opens) {
      case "about":
      case "help":
      case "contact":
        s.openDialog(o.opens);
        break;
      case "project":
        s.openDialog("project", Math.max(0, projectIds.indexOf(o.projectId ?? "")));
        break;
      case "pdf":
        downloadPdf();
        break;
      case "resume":
        window.location.assign("/resume");
        break;
    }
  }, [store, projectIds]);

  // 줄인 움직임(REQ-23)
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => store.getState().setReducedMotion(mq.matches);
    apply();
    mq.addEventListener?.("change", apply);
    return () => mq.removeEventListener?.("change", apply);
  }, [store]);

  // 테스트용 상태 속성(data-player-x/y, data-zone): 걸음마다 React를 거치지 않고 바로 쓴다(값·시점은 store와 같다)
  useIsoLayoutEffect(() => {
    const write = (s: ReturnType<WorldStore["getState"]>) => {
      const el = worldRef.current;
      if (!el) return;
      el.setAttribute("data-player-x", String(s.player.x));
      el.setAttribute("data-player-y", String(s.player.y));
      el.setAttribute("data-zone", s.zoneId);
    };
    write(store.getState());
    return store.subscribe((s, prev) => {
      if (s.player !== prev.player || s.zoneId !== prev.zoneId) write(s);
    });
  }, [store]);

  // `?perf=1`이면 측정 오버레이를 띄운다(없으면 오버레이 코드는 받지도 않는다)
  useEffect(() => {
    if (!/[?&]perf=1(?:&|$)/.test(window.location.search)) return;
    let stop: (() => void) | undefined;
    let alive = true;
    import("./perf-overlay")
      .then((m) => {
        if (alive) stop = m.startPerfOverlay();
      })
      .catch(() => undefined);
    return () => {
      alive = false;
      stop?.();
    };
  }, []);

  // 대화상자가 열리면 이동 입력을 비운다(REQ-12)
  useEffect(() => {
    if (dialog) input.clear();
  }, [dialog, input]);

  // 키보드: 방향키·WASD 이동, E·Enter·Space 살펴보기, M 큰 지도, ? 도움말
  useEffect(() => {
    let swallowSpaceUp = false;
    const onDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const s = store.getState();
      // 한글 자판(e.key가 "ㄷ"·"ㅈ" 등)이어도 자판 위치(e.code)로 같은 명령이 된다
      const cmd = keyCommand(e);
      const typing = e.target instanceof HTMLElement && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName));
      if (typing) return;
      if (s.dialog) {
        // 열린 것과 같은 키는 닫기(큰 지도 M, 도움말 ?). 다른 대화상자는 열지 않는다(AC-44)
        if (cmd?.kind === "map" && s.dialog === "map") {
          e.preventDefault();
          s.closeDialog();
        } else if (cmd?.kind === "help" && s.dialog === "help") {
          e.preventDefault();
          s.closeDialog();
        }
        return;
      }
      if (s.status !== "ready" || !cmd) return;
      if (cmd.kind === "move") {
        e.preventDefault();
        input.press(cmd.dir);
        return;
      }
      if (e.repeat) return;
      if (cmd.kind === "examine") {
        // Enter·Space는 포커스된 링크·버튼의 기본 동작에 맡긴다. E는 그런 동작이 없으니
        // 포커스가 HUD·보기 버튼 등에 남아 있어도(좁은 화면 포함) 살펴보기로 쓴다
        if (cmd.via !== "e" && isInteractiveTarget(e.target)) return;
        e.preventDefault(); // Enter가 새로 포커스 받은 닫기 버튼을 누르지 않게
        if (cmd.via === "space") swallowSpaceUp = true;
        interact();
      } else if (cmd.kind === "map") {
        e.preventDefault();
        s.openDialog("map");
      } else if (cmd.kind === "help") {
        e.preventDefault();
        s.openDialog("help");
      }
    };
    const onUp = (e: KeyboardEvent) => {
      const dir = keyDir(e);
      if (dir) input.release(dir);
      // Space는 keyup에서 버튼을 누르므로, 살펴보기에 쓴 Space는 여기서 막는다
      if (e.key === " " && swallowSpaceUp) {
        swallowSpaceUp = false;
        e.preventDefault();
        e.stopPropagation();
      }
    };
    const onBlur = () => input.clear();
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp, true);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp, true);
      window.removeEventListener("blur", onBlur);
    };
  }, [store, input, interact]);

  const ctx: WorldContextValue = useMemo(() => ({ store, input, bus, world, resume, interact, focusGame }), [store, input, bus, world, resume, interact, focusGame]);
  const close = () => store.getState().closeDialog();
  const exitName = zoneName(world, world.zones[world.zones.length - 1]?.id ?? "");

  return (
    <WorldContext.Provider value={ctx}>
      <div className={`world-root${reducedMotion ? " reduced-motion" : ""}`}>
        <a className="skip-link" href="/resume">
          텍스트 버전으로 보기
        </a>
        <div
          ref={worldRef}
          className="world"
          data-testid="world"
          data-state={status}
          data-player-x={store.getState().player.x}
          data-player-y={store.getState().player.y}
          data-zone={store.getState().zoneId}
          data-dialog={dialog ?? "none"}
          data-reduced-motion={reducedMotion ? "true" : "false"}
          tabIndex={-1}
          aria-label="포트폴리오 월드"
          onPointerDown={(e) => {
            // Phaser가 마우스 누름의 기본 동작을 막아 포커스가 건너뛰기 링크 등에 남는다.
            // 게임 화면(버튼·링크가 아닌 곳)을 누르면 포커스를 게임으로 옮긴다
            if (isInteractiveTarget(e.target)) return;
            if (document.activeElement !== e.currentTarget && !e.currentTarget.querySelector("canvas:focus")) focusGame();
          }}
        >
          {status !== "error" ? <GameCanvas key={attempt} kinds={kinds} /> : null}
          {status === "ready" ? (
            <>
              <Bubble />
              <Hud />
              <Minimap kinds={kinds} />
              <TouchControls />
            </>
          ) : null}
          {status === "loading" ? <LoadingScreen /> : null}
          {status === "error" ? (
            <ErrorScreen
              onRetry={() => {
                store.getState().setStatus("loading");
                setAttempt((n) => n + 1);
              }}
            />
          ) : null}
        </div>
        {dialog === "about" ? <AboutDialog resume={resume} world={world} onClose={close} returnFocus={focusGame} /> : null}
        {dialog === "project" ? (
          <ProjectDialog
            projects={resume.projects}
            index={projectIndex}
            seen={seen}
            world={world}
            onShow={(i) => store.getState().showProject(i)}
            onClose={close}
            returnFocus={focusGame}
          />
        ) : null}
        {dialog === "contact" ? <ContactDialog email={resume.profile.email} place={exitName} onClose={close} returnFocus={focusGame} /> : null}
        {dialog === "map" ? (
          <LiveMapDialog
            store={store}
            world={world}
            projects={resume.projects}
            seen={seen}
            aboutSeen={aboutSeen}
            contactSeen={contactSeen}
            kinds={kinds}
            onClose={close}
            returnFocus={focusGame}
          />
        ) : null}
        {dialog === "help" ? <HelpDialog onClose={close} returnFocus={focusGame} /> : null}
      </div>
    </WorldContext.Provider>
  );
}
