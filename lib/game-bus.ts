// 게임 카메라 위치를 화면(말풍선·미니맵)에 알린다. 매 프레임 React를 다시 그리지 않으려고 따로 둔다.
export type CameraInfo = { scrollX: number; scrollY: number; width: number; height: number };
type Listener = (c: CameraInfo) => void;

export class GameBus {
  camera: CameraInfo | null = null;
  private listeners = new Set<Listener>();

  emitCamera(c: CameraInfo) {
    const prev = this.camera;
    if (prev && prev.scrollX === c.scrollX && prev.scrollY === c.scrollY && prev.width === c.width && prev.height === c.height) return;
    this.camera = c;
    this.listeners.forEach((l) => l(c));
  }
  onCamera(l: Listener) {
    this.listeners.add(l);
    if (this.camera) l(this.camera);
    return () => {
      this.listeners.delete(l);
    };
  }
}
