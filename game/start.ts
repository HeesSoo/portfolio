// Phaser 게임 만들기. 이 파일은 브라우저에서만, 캔버스 검사를 통과한 뒤 dynamic import로 불린다.
import * as Phaser from "phaser";
import { canMoveTo, motionSettings, DIR_DELTA, type Dir, type World } from "@/lib/world";
import {
  PLAYER,
  PLAYER_WALK_A,
  PLAYER_WALK_B,
  PLAYER_BACK,
  TREE,
  FLOWER,
  START_MARK,
  METRIC_STAR,
  objectArt,
  type PixelArt,
} from "@/lib/pixel-art";
import { tileColor } from "@/lib/map-colors";
import type { WorldStore } from "@/lib/store";
import type { InputState } from "@/lib/input";
import type { GameBus } from "@/lib/game-bus";

/** 원본 16px → 화면 32px(정수배 ×2) */
const SCALE = 2;
/** 한 칸 걷는 시간(ms) */
const STEP_MS = 110;

export type GameDeps = {
  world: World;
  store: WorldStore;
  input: InputState;
  bus: GameBus;
  projectKinds: Record<string, "work" | "side">;
  zoneFont: string;
  onReady: () => void;
};

const hex = (c: string) => Number.parseInt(c.slice(1), 16);

function drawArt(g: Phaser.GameObjects.Graphics, art: PixelArt, left: number, top: number, scale = SCALE) {
  for (const [x, y, w, h, color] of art.rects) {
    g.fillStyle(hex(color), 1);
    g.fillRect(left + x * scale, top + y * scale, w * scale, h * scale);
  }
}

function makeTexture(scene: Phaser.Scene, key: string, art: PixelArt) {
  const g = scene.make.graphics({}, false);
  drawArt(g, art, 0, 0);
  g.generateTexture(key, art.w * SCALE, art.h * SCALE);
  g.destroy();
}

class WorldScene extends Phaser.Scene {
  private deps: GameDeps;
  private player!: Phaser.GameObjects.Image;
  private tile = { x: 0, y: 0 };
  private from = { x: 0, y: 0 };
  private moving = false;
  private progress = 0;
  private facing: Dir = "down";
  private lastBump = "";
  private walkFrame = 0;

  constructor(deps: GameDeps) {
    super("world");
    this.deps = deps;
  }

  create() {
    const { world, store } = this.deps;
    const T = world.map.tileSize;
    const W = world.map.width * T;
    const H = world.map.height * T;

    // 맵(바닥·나무·꽃·소품)은 한 장의 텍스처로 그린다
    const g = this.make.graphics({}, false);
    for (let y = 0; y < world.map.height; y++)
      for (let x = 0; x < world.map.width; x++) {
        g.fillStyle(hex(tileColor(world, x, y)), 1);
        g.fillRect(x * T, y * T, T, T);
      }
    for (const [x, y] of world.layout?.flowers ?? []) drawArt(g, FLOWER, x * T, y * T);
    for (const [x, y] of world.layout?.trees ?? []) drawArt(g, TREE, x * T, y * T);
    drawArt(g, START_MARK, world.map.start.x * T, world.map.start.y * T);
    for (const o of world.objects) {
      const art = objectArt(o.kind, o.mark, o.projectId ? this.deps.projectKinds[o.projectId] : undefined);
      const left = o.x * T + Math.round((T - art.w * SCALE) / 2);
      drawArt(g, art, left, o.y * T + (T - art.h * SCALE));
      if (o.mark === "metric") drawArt(g, METRIC_STAR, o.x * T + 16, o.y * T - 16);
    }
    g.generateTexture("map", W, H);
    g.destroy();
    this.add.image(0, 0, "map").setOrigin(0, 0);

    makeTexture(this, "player", PLAYER);
    makeTexture(this, "player-a", PLAYER_WALK_A);
    makeTexture(this, "player-b", PLAYER_WALK_B);
    makeTexture(this, "player-back", PLAYER_BACK);

    // 구역 표지(맵 위 잔디, y = 4.5칸)
    for (const z of world.zones) {
      const t = this.add.text(z.xMin * T, 144, z.name, {
        fontFamily: this.deps.zoneFont,
        fontSize: "22px",
        color: "#FFF6E5",
        backgroundColor: "#1E2235",
        padding: { x: 12, y: 4 },
      });
      t.setResolution(1);
      const shadow = this.add.rectangle(t.x + 4, t.y + 4, t.width, t.height, 0x24481e).setOrigin(0, 0);
      shadow.setDepth(1);
      t.setDepth(2);
    }

    const s = store.getState().player;
    this.tile = { ...s };
    this.from = { ...s };
    this.player = this.add.image(0, 0, "player").setOrigin(0, 0).setDepth(5);
    this.placePlayer(s.x, s.y);

    const cam = this.cameras.main;
    cam.setBounds(0, 0, W, H);
    cam.setRoundPixels(true);
    const lerp = motionSettings(store.getState().reducedMotion).cameraLerp;
    cam.startFollow(this.player, true, lerp, lerp, -12, -16);
    cam.setBackgroundColor("#3B6E31");

    this.game.events.on(Phaser.Core.Events.POST_RENDER, this.publishCamera, this);
    this.deps.onReady();
  }

  private publishCamera() {
    const cam = this.cameras.main;
    this.deps.bus.emitCamera({ scrollX: Math.round(cam.scrollX), scrollY: Math.round(cam.scrollY), width: cam.width, height: cam.height });
  }

  private placePlayer(tx: number, ty: number) {
    const T = this.deps.world.map.tileSize;
    this.player.setPosition(Math.round(tx * T + 4), Math.round(ty * T));
  }

  private setFrame(walking: boolean) {
    const motion = motionSettings(this.deps.store.getState().reducedMotion);
    if (this.facing === "up") {
      this.player.setTexture("player-back");
      return;
    }
    this.player.setFlipX(this.facing === "left");
    if (!walking || !motion.walkAnimation) this.player.setTexture("player");
    else this.player.setTexture(this.walkFrame % 2 === 0 ? "player-a" : "player-b");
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
      this.setFrame(false);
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
    this.walkFrame++;
    // 걸음을 시작할 때 도착 칸을 알린다(테스트용 data-player-x/y, 말풍선, 구역)
    store.getState().setPlayer(nx, ny);
    return true;
  }

  update(_time: number, delta: number) {
    let budget = delta;
    if (!this.moving) {
      if (!this.tryStep()) return;
    }
    this.progress += budget / STEP_MS;
    budget = 0;
    while (this.progress >= 1) {
      const carry = this.progress - 1;
      this.moving = false;
      this.progress = 0;
      this.placePlayer(this.tile.x, this.tile.y);
      if (!this.tryStep()) {
        this.setFrame(false);
        return;
      }
      this.progress = carry;
    }
    const t = this.progress;
    this.placePlayer(this.from.x + (this.tile.x - this.from.x) * t, this.from.y + (this.tile.y - this.from.y) * t);
    this.setFrame(true);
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
