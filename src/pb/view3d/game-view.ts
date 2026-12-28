import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { tuneBool, tuneNum, tuneStr } from "@/lib/tune";
import { clamp, type Team } from "../game/config";
import { FIELD_H, FIELD_W, type GameMap } from "../game/maps";
import { Actors } from "./actors";
import { Arena, OUTSIDE, sx, sz } from "./arena";
import { Fx } from "./fx";
import { PaintLayer, makeLetterPour } from "./paint";

export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/**
 * home: slow look at the painted logo. follow: behind the player, always attacking up the
 * screen. top: the whole field from above, for the result.
 */
export type Rig = "home" | "follow" | "top";

const FOV = 40;
const HALF_TAN = Math.tan((FOV * Math.PI) / 360);
const SUN = new THREE.Vector3(-0.42, 1, 0.5).normalize();
const V = new THREE.Vector3();
const PLANE = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.6);

export class GameView {
  readonly renderer: THREE.WebGLRenderer;
  readonly paint: PaintLayer;
  readonly actors = new Actors();
  readonly fx: Fx;
  readonly camera = new THREE.PerspectiveCamera(FOV, 1, 2, 160);

  private readonly scene = new THREE.Scene();
  private readonly sun = new THREE.DirectionalLight("#fffaf2", 2.4);
  private readonly caster = new THREE.Raycaster();
  private arena: Arena | null = null;
  private logo: ReturnType<typeof makeLetterPour> | null = null;

  /** Called when the graphics context returns and the floor has to be painted again. */
  onRestore: (() => void) | null = null;

  private onStage = false;
  private rig: Rig = "home";
  private side: Team = 0;
  private width = 1;
  private height = 1;
  private insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
  private readonly focus = new THREE.Vector2(FIELD_W / 2, FIELD_H / 2);
  private readonly wanted = new THREE.Vector2(FIELD_W / 2, FIELD_H / 2);
  private readonly pos = new THREE.Vector3();
  private readonly rot = new THREE.Quaternion();
  private readonly fromPos = new THREE.Vector3();
  private readonly fromRot = new THREE.Quaternion();
  private blend = 1;
  private shake = 0;
  private time = 0;

  /** Field lying on its side in the top view, when the free space is wider than tall. */
  private lying = false;

  private ratio: number;
  private slow = 0;
  private frames = 0;
  /** Set once lowering the quality stops helping. */
  private settled = false;
  private lastStep: { ratio: number; average: number } | null = null;

  constructor(canvas: HTMLCanvasElement) {
    /* v82: آنتی‌الیاس و سایه از استودیو — پیش‌فرض همان رفتار فعلی */
    const aa = tuneBool("perfAntialias", true);
    const shadows = tuneBool("pbvShadows", true);
    const shadowQ = tuneStr("perfShadowQ", "high");
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: aa,
      powerPreference: "high-performance",
    });
    // No tone mapping: the lights below add up to one, so paint on the floor is exactly the
    // colour used in the interface.
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.shadowMap.enabled = shadows;
    this.ratio = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(this.ratio);

    this.paint = new PaintLayer(this.renderer);
    this.fx = new Fx(this.paint);

    /* v82: روشنایی پس‌زمینه از استودیو */
    const dim = Math.max(0.7, Math.min(1.2, tuneNum("pbvSkyDim", 100) / 100));
    const sky = new THREE.Color(OUTSIDE).multiplyScalar(dim);
    this.scene.background = sky;
    if (tuneBool("perfFog", true)) {
      this.scene.fog = new THREE.Fog(sky, 48, 95);
    }
    this.scene.environmentIntensity = 0.18;
    this.reflect();
    canvas.addEventListener("webglcontextrestored", () => {
      // Everything drawn into textures on the GPU is gone: reflections and paint.
      this.reflect();
      this.paint.clear();
      this.onRestore?.();
    });

    this.scene.add(new THREE.HemisphereLight("#ffffff", "#b7c3c6", 0.38));
    this.sun.castShadow = shadows;
    this.sun.shadow.mapSize.setScalar(shadowQ === "low" ? 1024 : shadowQ === "med" ? 1536 : 2048);
    this.sun.shadow.bias = -0.00006;
    this.sun.shadow.normalBias = 0.014;
    this.scene.add(this.sun, this.sun.target, this.actors.group, this.fx.group);
  }

  /** Soft studio reflections for the vinyl and the wet paint. */
  private reflect(): void {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
  }

  /** Lettering needs the display font, so this waits for it. */
  async prepare(): Promise<void> {
    const font = document.fonts.load("80px Lalezar", "رنگ‌جنگ").catch(() => []);
    const late = await Promise.race([
      font.then(() => false),
      new Promise<boolean>((r) => setTimeout(r, 3000, true)),
    ]);
    this.logo = makeLetterPour("رنگ‌جنگ");
    // On a very slow connection start with a stand-in font and pour the logo again later.
    if (late) {
      void font.then(() => {
        this.logo = makeLetterPour("رنگ‌جنگ");
        if (this.onStage) this.pourLogo();
      });
    }
  }

  private pourLogo(): void {
    /* v82: لوگوی رنگ‌جنگ منو با کلید استودیو */
    if (!tuneBool("pbvAttractLogo", true)) return;
    if (this.logo) this.paint.setLogo(this.logo, FIELD_W / 2, FIELD_H / 2, 10.6);
  }

  loadMap(map: GameMap): void {
    this.arena?.dispose();
    // Building a field takes a moment; do not mistake it for a slow device.
    this.frames = -40;
    this.slow = 0;
    this.arena = new Arena(map, this.paint);
    this.scene.add(this.arena.group);
    this.actors.clear();
    this.fx.reset(map);
    this.paint.clear();
    this.onStage = map.id === "stage";
    this.paint.setLogo(null);
    if (this.onStage) this.pourLogo();
  }

  setRig(rig: Rig, side: Team = 0, instant = false): void {
    if (rig === this.rig && side === this.side && !instant) return;
    this.lying = false;
    this.rig = rig;
    this.side = side;
    this.fx.side = side;
    this.fromPos.copy(this.camera.position);
    this.fromRot.copy(this.camera.quaternion);
    this.blend = instant ? 1 : 0;
    if (instant) this.focus.copy(this.wanted);
  }

  /** Part of the canvas covered by interface; the camera centres on what is left. */
  setInsets(insets: Insets): void {
    this.insets = insets;
  }

  resize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
  }

  /** Where the followed player stands and looks. `jump` skips the smoothing after a respawn. */
  follow(x: number, y: number, a: number, jump = false): void {
    const up = this.side === 1 ? -1 : 1;
    const ahead = this.height > this.width ? 1.9 : 0.8;
    this.wanted.set(x + Math.cos(a) * 1.1, y + up * ahead + Math.sin(a) * 1.1);
    if (jump) this.focus.copy(this.wanted);
  }

  bump(force: number): void {
    this.shake = Math.min(1, this.shake + force);
  }

  /** Field point under a screen position, at chest height. */
  groundAt(px: number, py: number): { x: number; y: number } | null {
    this.caster.setFromCamera(
      new THREE.Vector2((px / this.width) * 2 - 1, 1 - (py / this.height) * 2),
      this.camera,
    );
    const hit = this.caster.ray.intersectPlane(PLANE, V);
    return hit ? { x: hit.x + FIELD_W / 2, y: FIELD_H / 2 - hit.z } : null;
  }

  /** Screen position of a field point at a given height. */
  project(x: number, y: number, h: number): { x: number; y: number } {
    V.set(sx(x), h, sz(y)).project(this.camera);
    return { x: ((V.x + 1) / 2) * this.width, y: ((1 - V.y) / 2) * this.height };
  }

  render(dt: number): void {
    this.time += dt;
    this.fx.update(dt);
    this.paint.flush();
    this.moveCamera(dt);
    this.moveSun();
    this.renderer.render(this.scene, this.camera);
    this.adapt(dt);
  }

  dispose(): void {
    this.arena?.dispose();
    this.actors.clear();
    this.paint.dispose();
    this.renderer.dispose();
  }

  /** The part of the canvas that no panel covers. */
  private free(): { w: number; h: number } {
    return {
      w: Math.max(80, this.width - this.insets.left - this.insets.right),
      h: Math.max(80, this.height - this.insets.top - this.insets.bottom),
    };
  }

  /** Distance at which `w` × `h` metres fit the uncovered part of the canvas. */
  private fit(w: number, h: number): number {
    const free = this.free();
    const perPx = Math.max(w / free.w, h / free.h);
    return (perPx * this.height) / (2 * HALF_TAN);
  }

  private moveCamera(dt: number): void {
    const { insets, pos, rot } = this;
    this.camera.setViewOffset(
      this.width,
      this.height,
      (insets.right - insets.left) / 2,
      (insets.bottom - insets.top) / 2,
      this.width,
      this.height,
    );

    const dir = this.side === 1 ? -1 : 1;
    let pitch = 57;
    let dist: number;
    if (this.rig === "top") {
      const free = this.free();
      const lying = free.w > free.h * 1.1;
      if (lying !== this.lying) {
        this.lying = lying;
        this.fromPos.copy(this.camera.position);
        this.fromRot.copy(this.camera.quaternion);
        this.blend = 0;
      }
      dist = lying ? this.fit(FIELD_H + 2, FIELD_W + 2) : this.fit(FIELD_W + 2, FIELD_H + 2);
      pitch = 89.9;
      this.wanted.set(FIELD_W / 2, FIELD_H / 2);
    } else if (this.rig === "home") {
      // A tall panel may crop the logo, but the field should never shrink into the distance.
      dist = Math.min(this.fit(12, 10.5), 44);
      /* v82: تکون‌خوردن دوربین منو — با کلید استودیو خاموش می‌شود */
      const sway = tuneBool("pbvIdleSway", true);
      pitch = 58 + (sway ? Math.sin(this.time * 0.17) * 2 : 0);
      this.wanted.set(FIELD_W / 2 + (sway ? Math.sin(this.time * 0.13) * 0.4 : 0), FIELD_H / 2 - 0.2);
    } else {
      /* v82 فیکس «فضای خالی بالا»: قاب دوربین محکم‌تر شد تا به‌جای زمینِ بیرونی،
         بیشترِ میدان در قاب باشد و نوار خاکستریِ خالی از صحنه حذف شود. */
      dist = this.fit(11.2, 13.4);
      // Do not show more of the outside than needed.
      const halfW = ((dist * HALF_TAN * this.width) / this.height) * 0.86;
      if (halfW < FIELD_W / 2) this.wanted.x = clamp(this.wanted.x, halfW - 1.2, FIELD_W - halfW + 1.2);
      else this.wanted.x = FIELD_W / 2;
      this.wanted.y = clamp(this.wanted.y, 5.2, FIELD_H - 5.2);
    }
    this.focus.lerp(this.wanted, 1 - Math.exp(-dt * (this.rig === "follow" ? 9 : 4)));

    const p = (pitch * Math.PI) / 180;
    const tx = sx(this.focus.x);
    const tz = sz(this.focus.y);
    pos.set(tx, Math.sin(p) * dist, tz + dir * Math.cos(p) * dist);
    // Straight down has no natural "up", so the field's own direction is used throughout.
    if (this.lying) V.set(dir, 0, 0);
    else V.set(0, Math.cos(p), -dir * Math.sin(p));
    rot.setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, new THREE.Vector3(tx, 0, tz), V));

    if (this.blend < 1) {
      this.blend = Math.min(1, this.blend + dt / 0.95);
      const k = this.blend * this.blend * (3 - 2 * this.blend);
      pos.lerpVectors(this.fromPos, pos.clone(), k);
      rot.slerpQuaternions(this.fromRot, rot.clone(), k);
    }
    if (this.shake > 0.01) {
      this.shake *= Math.exp(-dt * 6);
      const t = this.time * 47;
      pos.x += Math.sin(t) * this.shake * 0.35;
      pos.z += Math.cos(t * 1.3) * this.shake * 0.3;
    }
    const fog = this.scene.fog as THREE.Fog;
    fog.near = pos.y + 26;
    fog.far = pos.y + 75;
    this.camera.far = pos.y + 90;
    this.camera.position.copy(pos);
    this.camera.quaternion.copy(rot);
    this.camera.updateMatrixWorld();
  }

  /** Keeps the shadow map on what the camera sees, moving in whole texels so edges stay still. */
  private moveSun(): void {
    const reach = this.rig === "top" || this.blend < 1 ? 24 : 18;
    const cam = this.sun.shadow.camera;
    if (cam.right !== reach) {
      cam.left = cam.bottom = -reach;
      cam.right = cam.top = reach;
      cam.near = 1;
      cam.far = 90;
      cam.updateProjectionMatrix();
    }
    const texel = (reach * 2) / this.sun.shadow.mapSize.x;
    const x = Math.round(sx(this.focus.x) / texel) * texel;
    const z = Math.round(sz(this.focus.y) / texel) * texel;
    this.sun.target.position.set(x, 0, z);
    // Lit from behind the viewer for both teams, so nobody plays against the light.
    const s = this.side === 1 ? -1 : 1;
    this.sun.position.set(x + SUN.x * 40 * s, SUN.y * 40, z + SUN.z * 40 * s);
  }

  private setRatio(ratio: number): void {
    this.ratio = ratio;
    this.renderer.setPixelRatio(ratio);
    this.resize(this.width, this.height);
  }

  /** v81: سقف تراکم پیکسل از استودیو به‌روزرسانی پنل مدیریت (ذخیرهٔ باتری/دستگاه ضعیف) */
  setRatioCap(cap: number): void {
    const r = Math.min(window.devicePixelRatio || 1, Math.max(0.5, cap));
    this.setRatio(r);
  }

  /** Trades resolution, then shadow detail, for a steady frame rate on weak phones. */
  private adapt(dt: number): void {
    if (this.settled || ++this.frames <= 0) return;
    this.slow += dt;
    if (this.frames < 60) return;
    const average = this.slow / this.frames;
    this.frames = 0;
    this.slow = 0;
    if (average < 0.024) return;

    if (this.lastStep && average > this.lastStep.average * 0.93) {
      // The last step bought nothing: the screen itself is capped, as in iOS low-power mode.
      this.setRatio(this.lastStep.ratio);
      this.settled = true;
      return;
    }
    if (this.ratio > 0.75) {
      this.lastStep = { ratio: this.ratio, average };
      this.setRatio(this.ratio > 1 ? Math.max(1, this.ratio - 0.35) : 0.75);
    } else {
      this.sun.shadow.mapSize.setScalar(1024);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
      this.settled = true;
    }
  }
}
