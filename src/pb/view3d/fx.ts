import * as THREE from "three";
import {
  BUFF_RAPID,
  BUFF_SHIELD,
  BUFF_TRIPLE,
  CHALK,
  INK,
  MARKER_LIST,
  NADE_FLIGHT,
  PAINT,
  TICK_HZ,
  type Team,
} from "../game/config";
import type { GameMap } from "../game/maps";
import { rayMap } from "../game/physics";
import { IMPACT_GROUND, IMPACT_PLAYER, IMPACT_WALL } from "../game/protocol";
import { DORITO_TAPER, sx, sz } from "./arena";
import { PAINT_COLORS, type PaintLayer } from "./paint";

const MAX_BALLS = 160;
const MAX_DROPS = 340;
const MAX_DECALS = 220;
const GRAVITY = 13;
const MUZZLE = 0.95;

interface Ball {
  key: number | string;
  x: number;
  y: number;
  a: number;
  dx: number;
  dy: number;
  speed: number;
  range: number;
  /** Where it will meet a wall or the ground. */
  stop: number;
  d: number;
  team: Team;
  /** Fired by our own prediction, so we also draw its impact without waiting. */
  mine: boolean;
  splat: number;
  seed: number;
  wall: { nx: number; ny: number } | null;
}

interface Drop {
  x: number;
  y: number;
  h: number;
  vx: number;
  vy: number;
  vh: number;
  size: number;
  paint: number;
}

interface Nade {
  id: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  t: number;
  mesh: THREE.Mesh;
  shade: THREE.Mesh;
}

const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const P = new THREE.Vector3();
const S = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const FLAT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);

/** Balls, droplets, paint on bunkers, grenades and pickups. */
export class Fx {
  readonly group = new THREE.Group();
  /** Which end the viewer looks from; pickups turn to face them. */
  side: Team = 0;
  private map: GameMap | null = null;
  private balls: Ball[] = [];
  private drops: Drop[] = [];
  private spent = new Set<number | string>();
  private nades: Nade[] = [];
  private rings: { mesh: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>; t: number }[] = [];
  private pickups: THREE.Group[] = [];
  private time = 0;

  private readonly ballMesh: THREE.InstancedMesh;
  private readonly shadeMesh: THREE.InstancedMesh;
  private readonly dropMesh: THREE.InstancedMesh;
  private readonly nadeMaterials = PAINT.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.25 }));
  private readonly shadeMaterial = new THREE.MeshBasicMaterial({
    color: INK,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });

  private readonly decalAt = new THREE.InstancedBufferAttribute(new Float32Array(MAX_DECALS * 4), 4);
  private readonly decalTo = new THREE.InstancedBufferAttribute(new Float32Array(MAX_DECALS * 4), 4);
  private readonly decalClip = new THREE.InstancedBufferAttribute(new Float32Array(MAX_DECALS * 4), 4);
  private readonly decalLook = new THREE.InstancedBufferAttribute(new Float32Array(MAX_DECALS * 4), 4);
  private readonly decalGeometry = new THREE.InstancedBufferGeometry();
  private readonly decalTime = { value: 0 };
  private readonly facing = { value: 1 };
  private decalNext = 0;

  readonly guide: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;

  constructor(private readonly paint: PaintLayer) {
    const glow = new THREE.MeshStandardMaterial({ roughness: 0.3 });
    this.ballMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.135, 10, 8), glow, MAX_BALLS);
    this.dropMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5), glow, MAX_DROPS);
    this.shadeMesh = new THREE.InstancedMesh(new THREE.CircleGeometry(0.15, 12), this.shadeMaterial, MAX_BALLS);
    for (const m of [this.ballMesh, this.dropMesh, this.shadeMesh]) {
      m.frustumCulled = false;
      m.count = 0;
      this.group.add(m);
    }
    for (const m of [this.ballMesh, this.dropMesh]) {
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(m.instanceMatrix.count * 3), 3);
    }

    this.group.add(this.makeDecals());
    this.guide = this.makeGuide();
    this.group.add(this.guide);
  }

  reset(map: GameMap): void {
    this.map = map;
    this.balls = [];
    this.drops = [];
    this.spent.clear();
    for (const n of this.nades) this.group.remove(n.mesh, n.shade);
    this.nades = [];
    for (const r of this.rings) this.group.remove(r.mesh);
    this.rings = [];
    this.decalNext = 0;
    this.decalGeometry.instanceCount = 0;
    this.guide.visible = false;
    for (const p of this.pickups) this.group.remove(p);
    this.pickups = map.pickups.map((at) => {
      const g = new THREE.Group();
      g.position.set(sx(at.x), 0, sz(at.y));
      g.visible = false;
      this.group.add(g);
      return g;
    });
  }

  fire(o: {
    key: number | string;
    x: number;
    y: number;
    a: number;
    mk: number;
    team: Team;
    seed: number;
    mine?: boolean;
    /** Seconds it has already been flying. */
    age?: number;
  }): void {
    if (!this.map || this.balls.length >= MAX_BALLS) return;
    const m = MARKER_LIST[o.mk];
    const dx = Math.cos(o.a);
    const dy = Math.sin(o.a);
    const hit = rayMap(o.x, o.y, o.x + dx * m.range, o.y + dy * m.range, this.map);
    this.balls.push({
      key: o.key,
      x: o.x,
      y: o.y,
      a: o.a,
      dx,
      dy,
      speed: m.speed,
      range: m.range,
      stop: hit ? hit.t * m.range : m.range,
      d: (o.age ?? 0) * m.speed,
      team: o.team,
      mine: o.mine ?? false,
      splat: m.splat,
      seed: o.seed,
      wall: hit,
    });
  }

  /** Lets our own ball stop on a player we can see it hit, before the server confirms. */
  touch(test: (x0: number, y0: number, x1: number, y1: number) => boolean, dt: number): void {
    for (const b of this.balls) {
      if (!b.mine || b.d < 0.2) continue;
      const next = b.d + b.speed * dt;
      if (test(b.x + b.dx * b.d, b.y + b.dy * b.d, b.x + b.dx * next, b.y + b.dy * next)) {
        b.stop = -1;
        this.spray(b.x + b.dx * next, b.y + b.dy * next, 0.85, b.team, 6, 2.6);
      }
    }
  }

  /** The server says where a ball ended. */
  end(key: number | string, x: number, y: number, kind: number, normal: number, team: Team): void {
    const i = this.balls.findIndex((b) => b.key === key);
    if (i >= 0) this.balls.splice(i, 1);
    const shown = this.spent.delete(key);
    if (shown && kind !== IMPACT_PLAYER) return;
    this.impact(x, y, kind, normal, team);
  }

  impact(x: number, y: number, kind: number, normal: number, team: Team): void {
    if (kind === IMPACT_WALL) {
      const nx = Math.cos(normal);
      const ny = Math.sin(normal);
      this.decal(x, y, nx, ny, team);
      this.spray(x + nx * 0.1, y + ny * 0.1, 0.75, team, 6, 2.2, nx, ny);
    } else if (kind === IMPACT_PLAYER) {
      this.spray(x, y, 0.9, team, 11, 3);
    } else {
      this.spray(x, y, 0.08, team, 5, 2);
    }
  }

  spray(x: number, y: number, h: number, paint: number, n: number, force: number, nx = 0, ny = 0): void {
    for (let i = 0; i < n && this.drops.length < MAX_DROPS; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = force * (0.35 + Math.random() * 0.8);
      this.drops.push({
        x,
        y,
        h,
        vx: Math.cos(a) * v + nx * force * 0.7,
        vy: Math.sin(a) * v + ny * force * 0.7,
        vh: force * (0.6 + Math.random() * 1.1),
        size: 0.035 + Math.random() * 0.06,
        paint,
      });
    }
  }

  throwNade(id: number, x0: number, y0: number, x1: number, y1: number, team: Team): void {
    const mesh = new THREE.Mesh(this.ballMesh.geometry, this.nadeMaterials[team]);
    mesh.scale.setScalar(1.9);
    mesh.castShadow = true;
    const shade = new THREE.Mesh(this.shadeMesh.geometry, this.shadeMaterial);
    shade.quaternion.copy(FLAT);
    shade.scale.setScalar(2.4);
    this.group.add(mesh, shade);
    this.nades.push({ id, x0, y0, x1, y1, t: 0, mesh, shade });
  }

  burstNade(id: number, x: number, y: number, team: Team): void {
    const i = this.nades.findIndex((n) => n.id === id);
    if (i >= 0) {
      this.group.remove(this.nades[i].mesh, this.nades[i].shade);
      this.nades.splice(i, 1);
    }
    this.spray(x, y, 0.3, team, 34, 5.2);
    this.ring(x, y, team);
  }

  ring(x: number, y: number, paint: number): void {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.8, 1, 40),
      new THREE.MeshBasicMaterial({ color: PAINT[paint], transparent: true, depthWrite: false }),
    );
    mesh.quaternion.copy(FLAT);
    mesh.position.set(sx(x), 0.06, sz(y));
    this.group.add(mesh);
    this.rings.push({ mesh, t: 0 });
  }

  setPickup(slot: number, kind: number): void {
    const g = this.pickups[slot];
    if (!g) return;
    g.clear();
    g.visible = kind > 0;
    if (kind) g.add(...pickupMeshes(kind));
  }

  /** Dashed line on the floor showing where the local player's paint will land. */
  aim(on: boolean, x = 0, y = 0, a = 0, mk = 0): void {
    this.guide.visible = on;
    if (!on || !this.map) return;
    const range = MARKER_LIST[mk].range;
    const hit = rayMap(x, y, x + Math.cos(a) * range, y + Math.sin(a) * range, this.map);
    const len = Math.max(0.2, (hit ? hit.t * range : range) - 1.1);
    this.guide.position.set(sx(x + Math.cos(a) * (1.1 + len / 2)), 0.045, sz(y + Math.sin(a) * (1.1 + len / 2)));
    this.guide.rotation.set(0, a, 0);
    this.guide.scale.set(len, 1, 1);
    this.guide.material.uniforms.len.value = len;
  }

  update(dt: number): void {
    this.time += dt;
    this.decalTime.value = this.time;
    this.facing.value = this.side === 1 ? -1 : 1;
    this.updateBalls(dt);
    this.updateDrops(dt);

    for (const n of this.nades) {
      n.t = Math.min(1, n.t + (dt * TICK_HZ) / NADE_FLIGHT);
      const x = n.x0 + (n.x1 - n.x0) * n.t;
      const y = n.y0 + (n.y1 - n.y0) * n.t;
      n.mesh.position.set(sx(x), 1 - n.t * 0.8 + 9 * n.t * (1 - n.t), sz(y));
      n.shade.position.set(sx(x), 0.05, sz(y));
    }
    this.rings = this.rings.filter((r) => {
      r.t += dt * 2.6;
      r.mesh.scale.setScalar(0.5 + r.t * 2.7);
      r.mesh.material.opacity = Math.max(0, 0.8 * (1 - r.t));
      if (r.t < 1) return true;
      this.group.remove(r.mesh);
      r.mesh.geometry.dispose();
      r.mesh.material.dispose();
      return false;
    });
    this.pickups.forEach((p, i) => {
      if (!p.visible) return;
      p.children[0].rotation.y = (this.side === 1 ? Math.PI : 0) + Math.sin(this.time * 1.7 + i) * 0.55;
      p.children[0].position.y = 0.72 + Math.sin(this.time * 2.4 + i) * 0.08;
    });
  }

  private updateBalls(dt: number): void {
    let n = 0;
    this.balls = this.balls.filter((b) => {
      b.d += b.speed * dt;
      if (b.d >= b.stop) {
        if (b.mine) {
          this.spent.add(b.key);
          if (this.spent.size > 200) this.spent.delete(this.spent.values().next().value!);
          if (b.stop > 0) this.predictImpact(b);
        }
        return false;
      }
      if (b.d < MUZZLE) return true;
      const x = sx(b.x + b.dx * b.d);
      const z = sz(b.y + b.dy * b.d);
      const p = b.d / b.range;
      P.set(x, 0.92 - 0.8 * p * p * p, z);
      Q.setFromAxisAngle(UP, b.a);
      S.set(1.9, 1, 1);
      this.ballMesh.setMatrixAt(n, M.compose(P, Q, S));
      this.ballMesh.instanceColor!.setXYZ(n, ...rgb(b.team));
      P.set(x, 0.04, z);
      this.shadeMesh.setMatrixAt(n, M.compose(P, FLAT, S.set(1, 1, 1)));
      n++;
      return true;
    });
    this.ballMesh.count = this.shadeMesh.count = n;
    this.ballMesh.instanceMatrix.needsUpdate = true;
    this.ballMesh.instanceColor!.needsUpdate = true;
    this.shadeMesh.instanceMatrix.needsUpdate = true;
  }

  private predictImpact(b: Ball): void {
    const x = b.x + b.dx * b.stop;
    const y = b.y + b.dy * b.stop;
    if (b.wall) {
      this.impact(x, y, IMPACT_WALL, Math.atan2(b.wall.ny, b.wall.nx), b.team);
      this.paint.add(x + b.wall.nx * 0.35, y + b.wall.ny * 0.35, b.splat * 0.75, b.team, b.seed);
    } else {
      this.impact(x, y, IMPACT_GROUND, 0, b.team);
      this.paint.add(x, y, b.splat, b.team, b.seed);
    }
  }

  private updateDrops(dt: number): void {
    let n = 0;
    this.drops = this.drops.filter((d) => {
      d.vh -= GRAVITY * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.h += d.vh * dt;
      if (d.h <= 0) {
        if (d.size > 0.06) this.paint.add(d.x, d.y, d.size * 2.1, d.paint, (d.x * 97 + d.y * 53) & 255);
        return false;
      }
      this.dropMesh.setMatrixAt(n, M.compose(P.set(sx(d.x), d.h, sz(d.y)), FLAT, S.setScalar(d.size)));
      this.dropMesh.instanceColor!.setXYZ(n, ...rgb(d.paint));
      n++;
      return true;
    });
    this.dropMesh.count = n;
    this.dropMesh.instanceMatrix.needsUpdate = true;
    this.dropMesh.instanceColor!.needsUpdate = true;
  }

  /** Paint on the side of a bunker: bent around round ones, cut off at the edges of flat ones. */
  private decal(x: number, y: number, nx: number, ny: number, team: Team): void {
    if (!this.map) return;
    let left = 0;
    let right = 0;
    let top = 0;
    let curve = 0;
    let slope = 0;
    for (const b of this.map.bunkers) {
      const d = Math.hypot(x - b.x, y - b.y);
      if (!b.pts) {
        if (Math.abs(d - b.r) > 0.15) continue;
        left = right = b.r * 1.2;
        curve = 1 / b.r;
        top = b.h - 0.16;
        break;
      }
      if (d > b.r + 0.15) continue;
      for (let i = 0; i < b.pts.length; i += 2) {
        const ax = b.pts[i];
        const ay = b.pts[i + 1];
        const ex = b.pts[(i + 2) % b.pts.length] - ax;
        const ey = b.pts[(i + 3) % b.pts.length] - ay;
        const len = Math.hypot(ex, ey);
        if ((ey * nx - ex * ny) / len < 0.95) continue;
        if (Math.abs(((x - ax) * ey - (y - ay) * ex) / len) > 0.15) continue;
        // Same tangent the shader uses, expressed in field coordinates.
        const u0 = (ax - x) * ny - (ay - y) * nx;
        const u1 = (ax + ex - x) * ny - (ay + ey - y) * nx;
        left = -Math.min(u0, u1) - 0.1;
        right = Math.max(u0, u1) - 0.1;
        top = b.h - 0.16;
        if (b.kind === "dorito") slope = (DORITO_TAPER * b.r * 0.5) / b.h;
        break;
      }
      if (top) break;
    }
    if (!top) return;

    const i = this.decalNext++ % MAX_DECALS;
    const seed = Math.random();
    this.decalAt.setXYZW(i, sx(x), Math.min(0.8, top * 0.72), sz(y), 0.5 + seed * 0.25);
    this.decalTo.setXYZW(i, nx, -ny, curve, slope);
    this.decalClip.setXYZW(i, left, right, top, this.time);
    this.decalLook.setXYZW(i, seed * 6.283, (seed * 8) | 0, team, 0);
    for (const a of [this.decalAt, this.decalTo, this.decalClip, this.decalLook]) a.needsUpdate = true;
    this.decalGeometry.instanceCount = Math.min(this.decalNext, MAX_DECALS);
  }

  private makeDecals(): THREE.Mesh {
    const quad = new THREE.PlaneGeometry(2, 2, 8, 1);
    const g = this.decalGeometry;
    g.index = quad.index;
    g.setAttribute("position", quad.attributes.position);
    g.setAttribute("iAt", this.decalAt);
    g.setAttribute("iTo", this.decalTo);
    g.setAttribute("iClip", this.decalClip);
    g.setAttribute("iLook", this.decalLook);
    g.instanceCount = 0;
    const mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
        uniforms: {
          uTime: this.decalTime,
          uFacing: this.facing,
          uAtlas: { value: this.paint.atlas },
          uPaintColor: { value: PAINT_COLORS },
        },
        vertexShader: /* glsl */ `
          attribute vec4 iAt;   // position, half-size
          attribute vec4 iTo;   // normal x, normal z, curvature, slope
          attribute vec4 iClip; // left, right, top, birth
          attribute vec4 iLook; // rotation, shape, paint
          uniform float uTime, uFacing;
          uniform vec3 uPaintColor[3];
          varying vec2 vQ, vCell, vAt;
          varying vec3 vClip, vColor;
          void main() {
            vec3 n = vec3(iTo.x, 0.0, iTo.y);
            vec3 t = vec3(-iTo.y, 0.0, iTo.x);
            // Wet paint sags for a moment after it lands.
            float sag = position.y < 0.0 ? 1.0 + 0.95 * smoothstep(0.0, 1.5, uTime - iClip.w) : 1.0;
            float grow = 0.55 + 0.45 * smoothstep(0.0, 0.07, uTime - iClip.w);
            float u = position.x * iAt.w * grow;
            float v = position.y * iAt.w * grow * sag;
            vec3 p = iAt.xyz + t * u + vec3(0.0, v, 0.0);
            p += n * (0.03 - 0.5 * iTo.z * u * u - iTo.w * p.y);
            float c = cos(iLook.x), s = sin(iLook.x);
            vQ = vec2(position.x * c - position.y * s, position.x * s + position.y * c);
            vCell = vec2(mod(iLook.y, 4.0), floor(iLook.y / 4.0));
            vAt = vec2(u, p.y);
            vClip = iClip.xyz;
            float light = 0.72 + 0.36 * max(dot(n, normalize(vec3(-0.4, 0.0, 0.55)) * uFacing), 0.0);
            vColor = uPaintColor[int(iLook.z + 0.5)] * light;
            gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D uAtlas;
          varying vec2 vQ, vCell, vAt;
          varying vec3 vClip, vColor;
          void main() {
            if (vAt.x < -vClip.x || vAt.x > vClip.y || vAt.y > vClip.z || vAt.y < 0.02) discard;
            if (max(abs(vQ.x), abs(vQ.y)) > 1.0) discard;
            vec4 t = texture2D(uAtlas, (vCell + vQ * 0.49 + 0.5) / vec2(4.0, 2.0));
            float w = fwidth(t.a) * 0.7 + 0.02;
            float a = smoothstep(0.5 - w, 0.5 + w, t.a);
            if (a < 0.01) discard;
            // A bright rim where the paint is thin and rounds off towards its edge.
            float rim = smoothstep(0.95, 0.75, t.a) * 0.14;
            gl_FragColor = vec4(vColor + rim, a);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    );
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    return mesh;
  }

  private makeGuide(): THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 0.11).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { len: { value: 1 }, ink: { value: new THREE.Color(INK) } },
        vertexShader: /* glsl */ `
          varying float vAlong;
          void main() {
            vAlong = position.x + 0.5;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform float len; uniform vec3 ink;
          varying float vAlong;
          void main() {
            float dash = step(fract(vAlong * len / 0.62), 0.52);
            gl_FragColor = vec4(ink, dash * mix(0.55, 0.12, vAlong));
            #include <colorspace_fragment>
          }`,
      }),
    );
    mesh.visible = false;
    mesh.renderOrder = 2;
    return mesh;
  }
}

function rgb(paint: number): [number, number, number] {
  const c = PAINT_COLORS[paint];
  return [c.r, c.g, c.b];
}

const pickupMaterial = new THREE.MeshStandardMaterial({ color: PAINT[2], roughness: 0.25 });
const plateMaterial = new THREE.MeshStandardMaterial({ color: CHALK, roughness: 0.5 });
const plateGeometry = new THREE.CylinderGeometry(0.62, 0.68, 0.09, 28).translate(0, 0.045, 0);

function outline(points: [number, number][]): THREE.BufferGeometry {
  const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 0.12,
    bevelEnabled: true,
    bevelSize: 0.03,
    bevelThickness: 0.04,
    bevelSegments: 2,
  });
  return g.translate(0, 0, -0.06);
}

const pickupShapes = new Map<number, THREE.BufferGeometry>();
function pickupShape(kind: number): THREE.BufferGeometry {
  let g = pickupShapes.get(kind);
  if (g) return g;
  if (kind === BUFF_RAPID) {
    g = outline([
      [0.06, 0.42], [-0.24, -0.06], [-0.03, -0.06], [-0.1, -0.42], [0.24, 0.09], [0.02, 0.09],
    ]);
  } else if (kind === BUFF_SHIELD) {
    g = outline([
      [0, 0.4], [0.32, 0.28], [0.3, -0.04], [0.18, -0.26], [0, -0.4], [-0.18, -0.26], [-0.3, -0.04], [-0.32, 0.28],
    ]);
  } else {
    g = new THREE.SphereGeometry(0.17, 14, 10);
  }
  pickupShapes.set(kind, g);
  return g;
}

function pickupMeshes(kind: number): THREE.Object3D[] {
  // Leaning back towards the camera, which looks down at a steep angle.
  const icon = new THREE.Group();
  icon.rotation.x = -0.8;
  icon.scale.setScalar(1.4);
  if (kind === BUFF_TRIPLE) {
    for (const [x, y] of [[0, 0.17], [-0.2, -0.14], [0.2, -0.14]]) {
      const m = new THREE.Mesh(pickupShape(kind), pickupMaterial);
      m.position.set(x, y, 0);
      icon.add(m);
    }
  } else {
    icon.add(new THREE.Mesh(pickupShape(kind), pickupMaterial));
  }
  icon.traverse((o) => (o.castShadow = true));
  const sway = new THREE.Group().add(icon);
  const plate = new THREE.Mesh(plateGeometry, plateMaterial);
  plate.receiveShadow = true;
  return [sway, plate];
}
