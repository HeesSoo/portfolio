// Phaser 게임 만들기. 이 파일은 브라우저에서만, 캔버스 검사를 통과한 뒤 dynamic import로 불린다.
import * as Phaser from "phaser";
import {
  canMoveTo,
  clampScroll,
  followFactor,
  motionSettings,
  rectsOverlap,
  walkPose,
  DIR_DELTA,
  type Dir,
  type Point,
  type World,
} from "@/lib/world";
import {
  PLAYER,
  PLAYER_WALK_A,
  PLAYER_WALK_B,
  PLAYER_BACK,
  PLAYER_BACK_A,
  PLAYER_BACK_B,
  TREE,
  FLOWER,
  START_MARK,
  METRIC_STAR,
  TILES,
  objectArt,
  objectArtKey,
  tileName,
  type PixelArt,
} from "@/lib/pixel-art";
import type { WorldStore } from "@/lib/store";
import type { InputState } from "@/lib/input";
import type { GameBus } from "@/lib/game-bus";
import { perfMark } from "@/lib/perf-marks";

/** 원본 32px → 화면 32px(정수배 ×1, design/handoff/v0.2-art.md) */
const SCALE = 1;
/** 한 칸 걷는 시간(ms) */
const STEP_MS = 110;
/** 한 프레임에서 셈할 최대 시간(ms). 탭을 오래 비웠다 돌아와도 여러 칸을 한꺼번에 뛰지 않게 */
const MAX_DELTA_MS = 100;
/** 플레이어 그림 왼쪽 여백(32px 칸 안 24px 그림을 가운데로) */
const PLAYER_LEFT = 4;
/** 구역 표지가 HUD와 겹치면 흐려지는 시간(ms) */
const LABEL_FADE_MS = 150;
/** HUD 위치를 다시 읽는 간격(ms) */
const HUD_REFRESH_MS = 250;

/** 화면(캔버스 기준 CSS px) 위 사각형 */
export type ScreenRect = { x: number; y: number; w: number; h: number };

export type GameDeps = {
  world: World;
  store: WorldStore;
  input: InputState;
  bus: GameBus;
  projectKinds: Record<string, "work" | "side">;
  zoneFont: string;
  /** 구역 표지가 피해야 할 HUD 상자들(캔버스 기준). 없으면 피하지 않는다 */
  hudRects?: () => ScreenRect[];
  onReady: () => void;
};

/** 앞뒤 순서: 아래 칸(y가 큰) 것이 앞. 같은 칸이면 소품 < 표지 < 플레이어 */
const depthOfRow = (row: number) => 10 + row * 10;

const hex = (c: string) => Number.parseInt(c.slice(1), 16);

/** 사각형을 배열 순서대로 칠한다. 반투명 색(바닥 그림자, JSON alpha)은 그 알파로 */
function drawArt(g: Phaser.GameObjects.Graphics, art: PixelArt, left: number, top: number, scale = SCALE) {
  for (const [x, y, w, h, color, alpha] of art.rects) {
    g.fillStyle(hex(color), alpha);
    g.fillRect(left + x * scale, top + y * scale, w * scale, h * scale);
  }
}

function makeTexture(scene: Phaser.Scene, key: string, art: PixelArt) {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics({}, false);
  drawArt(g, art, 0, 0);
  g.generateTexture(key, art.w * SCALE, art.h * SCALE);
  g.destroy();
}

type ZoneLabel = { parts: { setAlpha: (a: number) => unknown }[]; rect: ScreenRect; alpha: number };

class WorldScene extends Phaser.Scene {
  private deps: GameDeps;
  private player!: Phaser.GameObjects.Image;
  private tile: Point = { x: 0, y: 0 };
  private from: Point = { x: 0, y: 0 };
  /** 지금 그릴 위치(타일 단위, 걷는 중이면 소수) */
  private pos: Point = { x: 0, y: 0 };
  private moving = false;
  private progress = 0;
  private facing: Dir = "down";
  private lastBump = "";
  /** 걷기 시작부터 지난 시간(ms). 서 있으면 null */
  private walkMs: number | null = null;
  /** 카메라 scroll(소수). 화면에는 반올림해서 쓰고, 플레이어도 같은 기준으로 맞춘다 */
  private camX = 0;
  private camY = 0;
  private labels: ZoneLabel[] = [];
  private hud: ScreenRect[] = [];
  private hudAge = Infinity;
  /** 구역 표지는 바닥에 깔린 표지라 플레이어를 가리지 않는다(플레이어는 늘 이보다 앞) */
  private labelDepth = 0;

  constructor(deps: GameDeps) {
    super("world");
    this.deps = deps;
  }

  private get reduced() {
    return this.deps.store.getState().reducedMotion;
  }

  create() {
    perfMark("create-start");
    const { world, store } = this.deps;
    const T = world.map.tileSize;
    const W = world.map.width * T;
    const H = world.map.height * T;

    // 바닥: 타일 그림(design/art/pixel-art-32.json의 tiles)을 이름마다 32×32 텍스처로 한 번 만들고(24장), 칸마다 찍어 RenderTexture 한 장으로 굽는다.
    // 칸마다 사각형을 다시 칠하지 않는다(그리기 명령 17만 → 약 4천, tests/perf/map-bake.test.ts).
    // 꽃·시작 표시도 바닥에 함께 굽는다(통과 가능, 앞뒤 순서 없음).
    const cellTile: string[] = [];
    for (let y = 0; y < world.map.height; y++)
      for (let x = 0; x < world.map.width; x++) {
        const name = tileName(world, x, y);
        const art = TILES[name];
        if (!art) throw new Error(`tile ${name} 없음`);
        makeTexture(this, `tile-${name}`, art);
        cellTile.push(`tile-${name}`);
      }
    makeTexture(this, "flower", FLOWER);
    makeTexture(this, "start-mark", START_MARK);
    const floor = this.add.renderTexture(0, 0, W, H).setOrigin(0, 0).setDepth(0);
    floor.beginDraw();
    cellTile.forEach((key, i) => floor.batchDrawFrame(key, undefined, (i % world.map.width) * T, Math.floor(i / world.map.width) * T));
    for (const [x, y] of world.layout?.flowers ?? []) floor.batchDrawFrame("flower", undefined, x * T, y * T);
    floor.batchDrawFrame("start-mark", undefined, world.map.start.x * T, world.map.start.y * T);
    floor.endDraw();

    // 나무·소품은 따로 세워 y 순서로 앞뒤를 정한다(위 칸이면 뒤, 아래 칸이면 앞)
    makeTexture(this, "tree", TREE);
    for (const [x, y] of world.layout?.trees ?? []) this.add.image(x * T, y * T, "tree").setOrigin(0, 0).setDepth(depthOfRow(y));
    makeTexture(this, "metric-star", METRIC_STAR);
    for (const o of world.objects) {
      const projectKind = o.projectId ? this.deps.projectKinds[o.projectId] : undefined;
      const art = objectArt(o.kind, o.mark, projectKind);
      // 같은 그림(전시대 등)은 텍스처 하나를 같이 쓴다
      const key = `obj-${objectArtKey(o.kind, o.mark, projectKind)}`;
      makeTexture(this, key, art);
      const left = o.x * T + Math.round((T - art.w * SCALE) / 2);
      this.add.image(left, o.y * T + (T - art.h * SCALE), key).setOrigin(0, 0).setDepth(depthOfRow(o.y));
      if (o.mark === "metric") this.add.image(o.x * T + 16, o.y * T - 16, "metric-star").setOrigin(0, 0).setDepth(depthOfRow(o.y) + 1);
    }

    makeTexture(this, "player", PLAYER);
    makeTexture(this, "player-a", PLAYER_WALK_A);
    makeTexture(this, "player-b", PLAYER_WALK_B);
    makeTexture(this, "player-back", PLAYER_BACK);
    makeTexture(this, "player-back-a", PLAYER_BACK_A);
    makeTexture(this, "player-back-b", PLAYER_BACK_B);

    // 구역 표지(맵 위 잔디, y = 4.5칸). 걸친 칸(5)의 나무보다 앞, 플레이어보다 뒤
    const labelY = 144;
    const labelDepth = depthOfRow(Math.floor((labelY + 36) / T)) + 3;
    this.labelDepth = labelDepth;
    for (const z of world.zones) {
      const t = this.add.text(z.xMin * T, labelY, z.name, {
        fontFamily: this.deps.zoneFont,
        fontSize: "22px",
        color: "#FFF6E5",
        backgroundColor: "#1E2235",
        padding: { x: 12, y: 4 },
      });
      t.setResolution(1);
      const shadow = this.add.rectangle(t.x + 4, t.y + 4, t.width, t.height, 0x24481e).setOrigin(0, 0);
      shadow.setDepth(labelDepth);
      t.setDepth(labelDepth + 1);
      this.labels.push({ parts: [t, shadow], rect: { x: t.x, y: t.y, w: t.width + 4, h: t.height + 4 }, alpha: 1 });
    }

    const s = store.getState().player;
    this.tile = { ...s };
    this.from = { ...s };
    this.pos = { ...s };
    this.player = this.add.image(0, 0, "player").setOrigin(0, 0);

    const cam = this.cameras.main;
    cam.setBounds(0, 0, W, H);
    cam.setRoundPixels(true);
    cam.setBackgroundColor("#3B6E31");
    this.followCamera(0, true);
    this.drawPlayer();

    this.game.events.on(Phaser.Core.Events.POST_RENDER, this.publishCamera, this);
    perfMark("create-end");
    this.deps.onReady();
  }

  private publishCamera() {
    const cam = this.cameras.main;
    this.deps.bus.emitCamera({ scrollX: Math.round(cam.scrollX), scrollY: Math.round(cam.scrollY), width: cam.width, height: cam.height });
  }

  /** 카메라가 플레이어 가운데를 부드럽게 따라간다. 시간 기반 lerp, 소수 scroll을 따로 들고 화면에는 정수로 */
  private followCamera(delta: number, snap = false) {
    const { world } = this.deps;
    const T = world.map.tileSize;
    const cam = this.cameras.main;
    const W = world.map.width * T;
    const H = world.map.height * T;
    const cx = this.pos.x * T + PLAYER_LEFT + this.player.width / 2;
    const cy = this.pos.y * T + this.player.height / 2;
    const tx = clampScroll(cx - cam.width / 2, W, cam.width);
    const ty = clampScroll(cy - cam.height / 2, H, cam.height);
    const k = snap ? 1 : followFactor(motionSettings(this.reduced).cameraLerp, delta);
    this.camX += (tx - this.camX) * k;
    this.camY += (ty - this.camY) * k;
    if (Math.abs(tx - this.camX) < 0.05) this.camX = tx;
    if (Math.abs(ty - this.camY) < 0.05) this.camY = ty;
    cam.setScroll(Math.round(this.camX), Math.round(this.camY));
  }

  /** 플레이어를 카메라 기준으로 반올림해 그린다(카메라와 플레이어가 따로 반올림되어 1px씩 떨리지 않게) */
  private drawPlayer() {
    const T = this.deps.world.map.tileSize;
    const wx = this.pos.x * T + PLAYER_LEFT;
    const wy = this.pos.y * T;
    const sx = Math.round(this.camX);
    const sy = Math.round(this.camY);
    this.player.setPosition(sx + Math.round(wx - this.camX), sy + Math.round(wy - this.camY));
    this.player.setDepth(Math.max(depthOfRow(Math.round(this.pos.y)) + 5, this.labelDepth + 2));

    const pose = walkPose(this.walkMs, this.reduced);
    const base = this.facing === "up" ? "player-back" : "player";
    const key = pose === "stand" ? base : `${base}-${pose}`;
    if (this.player.texture.key !== key) this.player.setTexture(key);
    this.player.setFlipX(this.facing === "left");
  }

  /** 다음 칸으로 한 걸음. 갈 수 있으면 true */
  private tryStep(): boolean {
    const { store, input, world } = this.deps;
    const st = store.getState();
    if (st.dialog || st.status !== "ready") return false;
    const dir = input.current();
    if (!dir) return false;
    this.facing = dir;
    const d = DIR_DELTA[dir];
    const nx = this.tile.x + d.x;
    const ny = this.tile.y + d.y;
    if (!canMoveTo(world, nx, ny)) {
      // 막힌 칸에 처음 부딪힐 때만 살짝 흔든다(줄인 움직임이면 끔)
      const bump = `${nx},${ny}`;
      if (bump !== this.lastBump) {
        this.lastBump = bump;
        if (motionSettings(st.reducedMotion).screenShake) this.cameras.main.shake(90, 0.002);
      }
      return false;
    }
    this.lastBump = "";
    this.from = { ...this.tile };
    this.tile = { x: nx, y: ny };
    this.moving = true;
    // 걸음을 시작할 때 도착 칸을 알린다(테스트용 data-player-x/y, 말풍선, 구역)
    store.getState().setPlayer(nx, ny);
    return true;
  }

  /** 칸 단위 이동. 도착한 프레임에 남은 시간으로 바로 다음 칸을 이어 걸어 칸 경계에서 멈칫하지 않는다 */
  private stepMovement(delta: number) {
    if (!this.moving && !this.tryStep()) {
      this.pos = { ...this.tile };
      this.walkMs = null;
      return;
    }
    this.progress += delta / STEP_MS;
    while (this.progress >= 1) {
      const carry = this.progress - 1;
      this.moving = false;
      this.progress = 0;
      if (!this.tryStep()) break;
      this.progress = carry;
    }
    if (this.moving) {
      const t = this.progress;
      this.pos = { x: this.from.x + (this.tile.x - this.from.x) * t, y: this.from.y + (this.tile.y - this.from.y) * t };
      this.walkMs = this.walkMs === null ? 0 : this.walkMs + delta;
    } else {
      this.pos = { ...this.tile };
      this.walkMs = null;
    }
  }

  /** 구역 표지가 HUD(구역 이름·진행 칩·오른쪽 버튼) 밑으로 들어가면 흐리게 감춘다 */
  private updateLabels(delta: number) {
    const read = this.deps.hudRects;
    if (!read) return;
    this.hudAge += delta;
    if (this.hudAge >= HUD_REFRESH_MS) {
      this.hud = read();
      this.hudAge = 0;
    }
    const sx = Math.round(this.camX);
    const sy = Math.round(this.camY);
    const step = this.reduced ? 1 : delta / LABEL_FADE_MS;
    for (const l of this.labels) {
      const screen = { ...l.rect, x: l.rect.x - sx, y: l.rect.y - sy };
      const target = this.hud.some((h) => rectsOverlap(screen, h, 8)) ? 0 : 1;
      if (l.alpha === target) continue;
      l.alpha = target > l.alpha ? Math.min(target, l.alpha + step) : Math.max(target, l.alpha - step);
      for (const p of l.parts) p.setAlpha(l.alpha);
    }
  }

  update(_time: number, rawDelta: number) {
    const delta = Math.min(rawDelta, MAX_DELTA_MS);
    this.stepMovement(delta);
    this.followCamera(delta);
    this.drawPlayer();
    this.updateLabels(delta);
  }
}

export type GameHandle = { destroy: () => void; canvas: HTMLCanvasElement | null };

export function startGame(parent: HTMLElement, deps: GameDeps, renderer: "webgl" | "canvas"): GameHandle {
  const game = new Phaser.Game({
    type: renderer === "webgl" ? Phaser.WEBGL : Phaser.CANVAS,
    parent,
    backgroundColor: "#3B6E31",
    pixelArt: true,
    roundPixels: true,
    antialias: false,
    banner: false,
    audio: { noAudio: true },
    input: { keyboard: false, gamepad: false },
    scale: {
      mode: Phaser.Scale.RESIZE,
      width: Math.max(1, Math.floor(parent.clientWidth)),
      height: Math.max(1, Math.floor(parent.clientHeight)),
    },
    scene: [new WorldScene(deps)],
  });
  return {
    get canvas() {
      return game.canvas ?? null;
    },
    destroy: () => game.destroy(true),
  };
}
