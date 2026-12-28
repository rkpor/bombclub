/** Collects keyboard, mouse and touch-stick state. Vectors are in screen space with y pointing up.
 *  v81: میان‌برهای صفحه‌کلید از استودیو به‌روزرسانی پنل مدیریت قابل خاموش‌شدن است. */
import { tuneBool } from "@/lib/tune";

export class Input {
  /** Only true during a round; keys are left alone everywhere else. */
  enabled = false;
  touch = false;
  readonly mouse = { x: 0, y: 0, down: false };
  readonly move = { on: false, x: 0, y: 0 };
  readonly aim = { on: false, x: 0, y: 0, mag: 0 };
  onDevice: ((touch: boolean) => void) | null = null;

  private readonly keys = new Set<string>();
  private readonly presses = new Set<"nade" | "reload">();

  attach(): () => void {
    this.touch = matchMedia("(pointer: coarse)").matches;
    const typing = (e: Event) =>
      e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;

    const onKeyDown = (e: KeyboardEvent) => {
      if (!this.enabled || typing(e) || e.ctrlKey || e.metaKey) return;
      if (!tuneBool("proShortcuts", true)) return; /* v81: میان‌برها خاموش */
      // Physical key codes, so a Persian keyboard layout works the same.
      if (e.code === "KeyE" || e.code === "KeyG") this.press("nade");
      else if (e.code === "KeyR") this.press("reload");
      this.keys.add(e.code);
      if (e.code.startsWith("Arrow") || e.code === "Space") e.preventDefault();
      this.setTouch(false);
    };
    const onKeyUp = (e: KeyboardEvent) => this.keys.delete(e.code);
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      this.mouse.x = e.clientX;
      this.mouse.y = e.clientY;
      if (e.movementX || e.movementY) this.setTouch(false);
    };
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "touch") {
        this.setTouch(true);
        return;
      }
      if (!this.enabled || (e.target as Element | null)?.closest?.("button")) return;
      this.setTouch(false);
      if (e.button === 0) this.mouse.down = true;
      if (e.button === 2) this.press("nade");
    };
    const onUp = (e: PointerEvent) => {
      if (e.pointerType === "mouse") this.mouse.down = false;
    };
    const onMenu = (e: Event) => {
      if (this.enabled) e.preventDefault();
    };
    const onBlur = () => this.reset();

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("contextmenu", onMenu);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("contextmenu", onMenu);
      window.removeEventListener("blur", onBlur);
    };
  }

  press(what: "nade" | "reload"): void {
    if (this.enabled) this.presses.add(what);
  }

  /** Reads a button once. */
  take(what: "nade" | "reload"): boolean {
    return this.presses.delete(what);
  }

  /** Left thumb. A small dead zone, then full speed a little before the rim. */
  setMove(on: boolean, x: number, y: number): void {
    const len = Math.hypot(x, y);
    const k = len > 0.14 ? Math.min(1, len * 1.25) / len : 0;
    Object.assign(this.move, { on: on && len > 0.14, x: x * k, y: y * k });
  }

  /** Right thumb. Resting without dragging means "shoot whoever is closest". */
  setAim(on: boolean, x: number, y: number): void {
    Object.assign(this.aim, { on, x, y, mag: Math.hypot(x, y) });
  }

  get firing(): boolean {
    return this.touch ? this.aim.on : this.mouse.down || this.keys.has("Space");
  }

  walk(): { x: number; y: number } {
    if (this.move.on) return this.move;
    const k = this.keys;
    return {
      x: (k.has("KeyD") || k.has("ArrowRight") ? 1 : 0) - (k.has("KeyA") || k.has("ArrowLeft") ? 1 : 0),
      y: (k.has("KeyW") || k.has("ArrowUp") ? 1 : 0) - (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0),
    };
  }

  reset(): void {
    this.keys.clear();
    this.presses.clear();
    this.mouse.down = false;
    this.move.on = false;
    this.aim.on = false;
  }

  private setTouch(touch: boolean): void {
    if (this.touch === touch) return;
    this.touch = touch;
    this.onDevice?.(touch);
  }
}
