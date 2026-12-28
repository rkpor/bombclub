import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { CHALK, INK, PAINT, angleTo, clamp, type Team } from "../game/config";
import { F_SAFE, F_SHIELD } from "../game/protocol";
import { plain, sx, sz, tint } from "./arena";

/** What the renderer needs to know about one player this frame. */
export interface ActorFrame {
  id: number;
  team: Team;
  mk: number;
  x: number;
  y: number;
  a: number;
  vx: number;
  vy: number;
  alive: boolean;
  hp: number;
  flags: number;
  me: boolean;
}

const SHADE = ["#d97a00", "#02857e"];
const LENS = "#0f0e1f";

type V3 = [number, number, number];
const UP = new THREE.Vector3(0, 1, 0);

function limb(from: V3, to: V3, r: number): THREE.BufferGeometry {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const g = new THREE.CapsuleGeometry(r, a.distanceTo(b), 3, 8);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize()));
  return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}

function ball(at: V3, r: number, scale: V3 = [1, 1, 1], seg = 14): THREE.BufferGeometry {
  return new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75)).scale(...scale).translate(...at);
}

function rod(from: V3, len: number, r: number): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(r, r, len, 8)
    .rotateZ(-Math.PI / 2)
    .translate(from[0] + len / 2, from[1], from[2]);
}

const bodies = new Map<string, THREE.BufferGeometry>();

const BARREL = [0.42, 0.24, 0.72];
const HOPPER = [0.13, 0.17, 0.1];

/** The marker differs per type: a drum for the rapid one, a pump grip for the long one. */
function markerParts(mk: number): THREE.BufferGeometry[] {
  const barrel = BARREL[mk];
  const hopper = HOPPER[mk];
  const parts = [
    tint(new THREE.BoxGeometry(0.42, 0.13, 0.08).translate(0.5, 0.9, 0.02), INK),
    tint(rod([0.68, 0.92, 0.02], barrel, 0.034), INK),
    tint(rod([0.66 + barrel, 0.92, 0.02], 0.05, 0.045), CHALK),
    tint(limb([0.2, 0.8, 0.02], [0.32, 0.86, 0.02], 0.058), CHALK),
    tint(ball([0.46, 1.03, 0.02], hopper, [1.2, 0.85, 0.9], 12), CHALK),
  ];
  if (mk === 1) {
    // Drum magazine under the receiver.
    parts.push(tint(new THREE.CylinderGeometry(0.11, 0.11, 0.09, 14).rotateX(Math.PI / 2).translate(0.44, 0.78, 0.02), CHALK));
  } else if (mk === 2) {
    // Pump grip under the barrel.
    parts.push(tint(new THREE.BoxGeometry(0.2, 0.07, 0.09).translate(0.78, 0.83, 0.02), CHALK));
    parts.push(tint(rod([0.68, 0.92, 0.02], barrel, 0.02), CHALK));
  }
  return parts;
}

/** A paintballer facing +x: jersey, harness, backpack, mask and a marker. */
function bodyGeometry(team: Team, mk: number): THREE.BufferGeometry {
  const key = `${team}${mk}`;
  const hit = bodies.get(key);
  if (hit) return hit;
  const main = PAINT[team];
  const dark = SHADE[team];
  const parts = [
    // Torso with a chest stripe, so the team reads from any angle.
    tint(new THREE.CapsuleGeometry(0.28, 0.24, 5, 14).scale(0.92, 1, 1.14).translate(0, 0.8, 0), dark, main),
    tint(new THREE.BoxGeometry(0.34, 0.07, 0.62).translate(0.01, 0.94, 0), CHALK),
    // Harness and pods.
    tint(new THREE.CylinderGeometry(0.29, 0.28, 0.14, 16).scale(0.95, 1, 1.16).translate(0, 0.63, 0), INK),
    ...[-0.16, 0, 0.16].map((z) => tint(limb([-0.3, 0.56, z], [-0.32, 0.86, z], 0.068), CHALK)),
    // Backpack with an air tank.
    tint(new THREE.BoxGeometry(0.32, 0.4, 0.38).translate(-0.27, 0.86, 0), dark, main),
    tint(new THREE.CylinderGeometry(0.07, 0.07, 0.3, 10).rotateZ(Math.PI / 2).translate(-0.46, 0.86, 0), CHALK),
    // Head: cap and mask in team paint with a dark lens.
    tint(ball([0, 1.29, 0], 0.28, [1.06, 0.98, 1]), main),
    tint(ball([0.11, 1.18, 0], 0.235, [1, 0.8, 0.94]), dark, main),
    tint(ball([0.17, 1.31, 0], 0.2, [0.9, 0.5, 1.08]), LENS),
    tint(new THREE.BoxGeometry(0.24, 0.035, 0.34).translate(0.28, 1.46, 0), main),
    // Arms and gloves.
    tint(limb([0.02, 1, 0.33], [0.34, 0.86, 0.14], 0.085), main),
    tint(limb([0.02, 1, -0.33], [0.56, 0.86, -0.07], 0.085), main),
    tint(ball([0.36, 0.86, 0.1], 0.09, [1, 1, 1], 10), INK),
    tint(ball([0.6, 0.86, -0.04], 0.09, [1, 1, 1], 10), INK),
    ...markerParts(mk),
  ];
  const g = mergeGeometries(parts.map(plain));
  bodies.set(key, g);
  return g;
}

let legGeo: THREE.BufferGeometry | null = null;
const legGeometry = () =>
  (legGeo ??= mergeGeometries(
    [
      tint(limb([0, -0.04, 0], [0, -0.32, 0], 0.115), INK),
      tint(ball([0.06, -0.44, 0], 0.13, [1.35, 0.7, 0.9], 10), CHALK),
    ].map(plain),
  ));

/** Three layers of enemy paint that build up as a player takes hits. */
const MARKS: V3[][] = [
  [
    [0.26, 0.86, 0.13],
    [0.06, 1.55, -0.1],
  ],
  [
    [-0.12, 1.02, -0.28],
    [0.02, 0.98, 0.33],
    [0.27, 1.2, -0.12],
  ],
  [
    [-0.16, 1.5, 0.1],
    [0.22, 0.72, -0.18],
    [-0.28, 0.98, 0.12],
  ],
];
let markGeo: THREE.BufferGeometry[] | null = null;
const markGeometry = () =>
  (markGeo ??= MARKS.map((spots, i) =>
    mergeGeometries(
      spots
        .flatMap(([x, y, z], j) => [
          ball([x, y, z], 0.12 + ((i + j) % 2) * 0.03, [1, 0.8, 1], 9),
          ball([x + 0.09, y - 0.07, z + 0.06], 0.055, [1, 1, 1], 7),
        ])
        .map((g) => {
          g.deleteAttribute("uv");
          return g.toNonIndexed();
        }),
    ),
  ));

/** A white sticker edge keeps players apart from a floor in their own colour. */
const outlineMaterial = new THREE.MeshBasicMaterial({ color: "#ffffff", side: THREE.BackSide });
outlineMaterial.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader.replace(
    "#include <begin_vertex>",
    "vec3 transformed = position + normal * 0.042;",
  );
};

const markMaterials = PAINT.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.2 }));
const bubbleGeometry = new THREE.SphereGeometry(0.92, 24, 16);
const bubbleMaterial = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  vertexShader: /* glsl */ `
    varying vec3 vN; varying vec3 vV;
    void main() {
      vec4 p = modelViewMatrix * vec4(position, 1.0);
      vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz);
      gl_Position = projectionMatrix * p;
    }`,
  fragmentShader: /* glsl */ `
    varying vec3 vN; varying vec3 vV;
    void main() {
      float rim = pow(1.0 - max(dot(normalize(vN), normalize(vV)), 0.0), 2.2);
      gl_FragColor = vec4(vec3(1.0), 0.1 + rim * 0.8);
    }`,
});
const ringMaterial = new THREE.MeshBasicMaterial({ color: INK, transparent: true, opacity: 0.85 });
const ringGeometry = new THREE.RingGeometry(0.58, 0.67, 40).rotateX(-Math.PI / 2);

class Actor {
  readonly root = new THREE.Group();
  private readonly lean = new THREE.Group();
  private readonly hips = new THREE.Group();
  private readonly body: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private readonly outline: THREE.Mesh;
  private readonly legs: THREE.Mesh[] = [];
  private readonly marks: THREE.Mesh[];
  private readonly bubble = new THREE.Mesh(bubbleGeometry, bubbleMaterial);
  private readonly ring = new THREE.Mesh(ringGeometry, ringMaterial);
  private stride = Math.random() * 6;
  private legYaw = 0;
  private size = 0;
  private mk = -1;
  flinch = 0;
  recoil = 0;
  flash = 0;
  private readonly muzzle = new THREE.Mesh(
    new THREE.PlaneGeometry(0.5, 0.5),
    new THREE.MeshBasicMaterial({
      color: "#ffd23e",
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );

  constructor(readonly team: Team) {
    const cloth = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.48,
      emissive: new THREE.Color("#ffffff"),
      emissiveIntensity: 0,
    });
    this.body = new THREE.Mesh(bodyGeometry(team, 0), cloth);
    this.body.castShadow = true;
    this.outline = new THREE.Mesh(this.body.geometry, outlineMaterial);
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(legGeometry(), cloth);
      leg.position.set(0, 0.53, side * 0.15);
      leg.castShadow = true;
      this.hips.add(leg);
      this.legs.push(leg);
    }
    this.marks = markGeometry().map((g) => new THREE.Mesh(g, markMaterials[team === 0 ? 1 : 0]));
    this.muzzle.rotation.y = Math.PI / 2;
    this.lean.add(this.body, this.outline, ...this.marks, this.muzzle);
    this.bubble.position.y = 0.75;
    this.ring.position.y = 0.03;
    this.root.add(this.lean, this.hips, this.bubble, this.ring);
  }

  update(f: ActorFrame, dt: number): void {
    this.size += ((f.alive ? 1 : 0) - this.size) * Math.min(1, dt * (f.alive ? 11 : 30));
    this.root.visible = f.alive || this.size > 0.05;
    if (!this.root.visible) return;
    if (this.mk !== f.mk) {
      this.mk = f.mk;
      this.body.geometry = this.outline.geometry = bodyGeometry(this.team, f.mk);
    }

    this.root.position.set(sx(f.x), 0, sz(f.y));
    this.root.scale.setScalar(Math.max(0.001, this.size));

    const speed = Math.hypot(f.vx, f.vy);
    const run = clamp(speed / 5, 0, 1);
    this.stride += dt * (4 + run * 9.5);
    const swing = Math.sin(this.stride) * 0.85 * run;

    // Legs follow the direction of travel, folded so nobody runs with crossed knees.
    let yaw = f.a;
    let back = 1;
    if (speed > 0.6) {
      const turn = angleTo(f.a, Math.atan2(f.vy, f.vx));
      if (Math.abs(turn) > Math.PI / 2) back = -1;
      yaw = f.a + (back < 0 ? turn - Math.sign(turn) * Math.PI : turn);
    }
    this.legYaw += angleTo(this.legYaw, yaw) * Math.min(1, dt * 14);
    this.hips.rotation.y = this.legYaw;
    this.legs[0].rotation.z = swing * back;
    this.legs[1].rotation.z = -swing * back;

    this.recoil *= Math.exp(-dt * 16);
    this.flash *= Math.exp(-dt * 9);
    this.flinch *= Math.exp(-dt * 11);
    this.lean.rotation.set(0, f.a, 0);
    this.lean.position.set(
      -Math.cos(f.a) * (this.recoil * 0.09 + this.flinch * 0.16),
      Math.abs(Math.cos(this.stride)) * 0.055 * run,
      Math.sin(f.a) * (this.recoil * 0.09 + this.flinch * 0.16),
    );
    this.body.material.emissiveIntensity = this.flash * 0.75;
    // Muzzle flash at the barrel tip, brighter for the first instant.
    const tip = 0.73 + BARREL[f.mk];
    this.muzzle.position.set(tip, 0.92, 0.02);
    this.muzzle.material.opacity = Math.max(0, this.recoil - 0.25) * 0.9;
    this.muzzle.scale.setScalar(0.6 + this.recoil * 0.9);
    this.muzzle.rotation.z = this.stride * 3;

    this.marks.forEach((m, i) => (m.visible = f.hp <= [4, 2, 1][i]));
    const covered = (f.flags & (F_SAFE | F_SHIELD)) !== 0;
    this.bubble.visible = covered;
    if (covered) this.bubble.scale.setScalar(1 + Math.sin(performance.now() / 130) * 0.025);
    this.ring.visible = f.me;
  }

  dispose(): void {
    this.root.removeFromParent();
    this.body.material.dispose();
  }
}

export class Actors {
  readonly group = new THREE.Group();
  private readonly all = new Map<number, Actor>();

  sync(frames: ActorFrame[], dt: number): void {
    const seen = new Set<number>();
    for (const f of frames) {
      seen.add(f.id);
      let actor = this.all.get(f.id);
      if (actor && actor.team !== f.team) {
        actor.dispose();
        actor = undefined;
      }
      if (!actor) {
        actor = new Actor(f.team);
        this.all.set(f.id, actor);
        this.group.add(actor.root);
      }
      actor.update(f, dt);
    }
    for (const [id, actor] of this.all) {
      if (seen.has(id)) continue;
      actor.dispose();
      this.all.delete(id);
    }
  }

  kick(id: number): void {
    const a = this.all.get(id);
    if (a) a.recoil = 1;
  }

  flash(id: number): void {
    const a = this.all.get(id);
    if (a) {
      a.flash = 1;
      a.flinch = 1;
    }
  }

  clear(): void {
    for (const a of this.all.values()) a.dispose();
    this.all.clear();
  }
}
