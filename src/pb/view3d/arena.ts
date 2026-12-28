import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { tuneBool, tuneStr } from "@/lib/tune"; /* v82 */
import { CHALK, INK, TEAMS } from "../game/config";
import { FIELD_H, FIELD_W, type Bunker, type GameMap } from "../game/maps";
import { mulberry } from "../game/rng";
import { floorMaterial, type PaintLayer } from "./paint";

/** Field coordinates (x, y) to scene coordinates: +y on the field points away from the camera. */
export const sx = (x: number) => x - FIELD_W / 2;
export const sz = (y: number) => FIELD_H / 2 - y;

/** Doritos lean inwards; decals need the same slope to sit on them. */
export const DORITO_TAPER = 0.4;

const FLOOR = "#e3e8e6";
export const OUTSIDE = "#ccd5d4";

/** Gives a geometry one flat colour (optionally lighter towards the top) and drops its UVs. */
export function tint(g: THREE.BufferGeometry, hex: string, top?: string): THREE.BufferGeometry {
  g.deleteAttribute("uv");
  const low = new THREE.Color(hex);
  const high = new THREE.Color(top ?? hex);
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  const pos = g.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const t = (pos.getY(i) - min.y) / Math.max(1e-6, max.y - min.y);
    c.lerpColors(low, high, t * t).toArray(col, i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
}

function roundedShape(p: { x: number; y: number }[], r: number): THREE.Shape {
  const shape = new THREE.Shape();
  const n = p.length;
  for (let i = 0; i < n; i++) {
    const a = p[(i + n - 1) % n];
    const b = p[i];
    const c = p[(i + 1) % n];
    const ab = Math.hypot(a.x - b.x, a.y - b.y);
    const cb = Math.hypot(c.x - b.x, c.y - b.y);
    const k = Math.min(r, ab * 0.45, cb * 0.45);
    const from = { x: b.x + ((a.x - b.x) / ab) * k, y: b.y + ((a.y - b.y) / ab) * k };
    const to = { x: b.x + ((c.x - b.x) / cb) * k, y: b.y + ((c.y - b.y) / cb) * k };
    if (i === 0) shape.moveTo(from.x, from.y);
    else shape.lineTo(from.x, from.y);
    shape.quadraticCurveTo(b.x, b.y, to.x, to.y);
  }
  shape.closePath();
  return shape;
}

/** An inflatable block: a rounded outline pumped up with a fat bevel. */
function puff(b: Bunker): THREE.BufferGeometry {
  const local: { x: number; y: number }[] = [];
  for (let i = 0; i < b.pts!.length; i += 2) local.push({ x: b.pts![i] - b.x, y: b.pts![i + 1] - b.y });
  const bevel = Math.min(0.26, b.h * 0.3);
  const raw = new THREE.ExtrudeGeometry(roundedShape(local, 0.34), {
    depth: b.h - bevel,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 4,
    curveSegments: 5,
    steps: 1,
  });
  raw.deleteAttribute("uv");
  raw.deleteAttribute("normal");
  const g = mergeVertices(raw, 1e-3);
  if (b.kind === "dorito") {
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const k = 1 - DORITO_TAPER * Math.max(0, pos.getZ(i) / b.h);
      pos.setXY(i, pos.getX(i) * k, pos.getY(i) * k);
    }
  }
  g.rotateX(-Math.PI / 2);
  g.computeVertexNormals();
  return g;
}

function drum(b: Bunker): THREE.BufferGeometry {
  const e = Math.min(0.24, b.h * 0.3);
  const pts = [new THREE.Vector2(b.r - 0.03, -0.05), new THREE.Vector2(b.r, 0.08)];
  pts.push(new THREE.Vector2(b.r, (b.h - e) * 0.5));
  for (let i = 0; i <= 5; i++) {
    const a = (i / 5) * (Math.PI / 2);
    pts.push(new THREE.Vector2(b.r - e + Math.cos(a) * e, b.h - e + Math.sin(a) * e));
  }
  // A middle ring keeps the shading of the lid smooth.
  pts.push(new THREE.Vector2((b.r - e) * 0.55, b.h + 0.02), new THREE.Vector2(0.001, b.h + 0.03));
  const g = new THREE.LatheGeometry(pts, 26);
  g.deleteAttribute("uv");
  g.deleteAttribute("normal");
  const m = mergeVertices(g, 1e-3);
  m.computeVertexNormals();
  return m;
}

/** White tie-down strap across a brick, following its rounded top. */
function strap(b: Bunker, offset: number): THREE.BufferGeometry {
  const p = b.pts!;
  const ang = Math.atan2(p[3] - p[1], p[2] - p[0]);
  const deep = Math.hypot(p[4] - p[2], p[5] - p[3]) + 0.03;
  const h = b.h + 0.015;
  const r = Math.min(0.27, b.h * 0.3);
  const s = new THREE.Shape();
  s.moveTo(-deep / 2, 0);
  s.lineTo(-deep / 2, h - r);
  s.quadraticCurveTo(-deep / 2, h, -deep / 2 + r, h);
  s.lineTo(deep / 2 - r, h);
  s.quadraticCurveTo(deep / 2, h, deep / 2, h - r);
  s.lineTo(deep / 2, 0);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.13, bevelEnabled: false, curveSegments: 5 });
  g.translate(0, 0, -0.065 + offset);
  g.rotateY(Math.PI / 2 + ang);
  g.deleteAttribute("uv");
  g.deleteAttribute("normal");
  const m = mergeVertices(g, 1e-3).toNonIndexed();
  m.computeVertexNormals();
  return mergeVertices(m);
}

function bunkerParts(b: Bunker): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  if (b.kind === "pool") {
    parts.push(tint(b.pts ? puff(b) : drum(b), "#dfe5e6", "#ffffff"));
  } else if (b.pts) {
    parts.push(tint(puff(b), "#1b1930", b.kind === "dorito" ? "#4a4678" : "#3a3660"));
    if (b.kind === "brick") {
      const w = Math.hypot(b.pts[2] - b.pts[0], b.pts[3] - b.pts[1]);
      const lanes = w > 2 ? [-w * 0.27, w * 0.27] : [];
      for (const o of lanes) parts.push(tint(strap(b, o), CHALK));
    }
  } else {
    parts.push(tint(drum(b), "#1f1c38", "#413d6a"));
    const ring = new THREE.TorusGeometry(b.r + 0.005, 0.045, 6, 30);
    ring.rotateX(Math.PI / 2);
    ring.translate(0, b.h * 0.6, 0);
    parts.push(tint(ring, CHALK));
  }
  for (const g of parts) g.translate(sx(b.x), 0, sz(b.y));
  return parts;
}

/** Inflatable tube around the field, alternating ink and chalk like a race kerb. */
function kerb(): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const add = (x: number, y: number, along: boolean, i: number) => {
    const g = new THREE.CapsuleGeometry(0.27, 1.5, 4, 10);
    if (along) g.rotateX(Math.PI / 2);
    else g.rotateZ(Math.PI / 2);
    g.translate(sx(x), 0.24, sz(y));
    parts.push(tint(g, i % 2 ? CHALK : INK));
  };
  for (let i = 0; i < FIELD_W / 2; i++) {
    add(i * 2 + 1, -0.27, false, i);
    add(i * 2 + 1, FIELD_H + 0.27, false, i + 1);
  }
  for (let i = 0; i < FIELD_H / 2; i++) {
    add(-0.27, i * 2 + 1, true, i + 1);
    add(FIELD_W + 0.27, i * 2 + 1, true, i);
  }
  return parts;
}

/** Feather flags mark whose end is whose. */
function flags(): THREE.BufferGeometry[] {
  const cloth = new THREE.Shape();
  cloth.moveTo(0, 0);
  cloth.lineTo(0, 2);
  cloth.quadraticCurveTo(0.02, 2.5, 0.5, 2.55);
  cloth.quadraticCurveTo(0.82, 2.4, 0.74, 1.6);
  cloth.quadraticCurveTo(0.7, 0.7, 0.34, 0.12);
  cloth.closePath();
  const parts: THREE.BufferGeometry[] = [];
  const spots: [number, number, 0 | 1][] = [
    [-1, 2, 0],
    [FIELD_W + 1, 2, 0],
    [-1, FIELD_H - 2, 1],
    [FIELD_W + 1, FIELD_H - 2, 1],
  ];
  for (const [x, y, team] of spots) {
    const g = new THREE.ExtrudeGeometry(cloth, { depth: 0.04, bevelEnabled: false, curveSegments: 6 });
    if (x < 0) g.rotateY(Math.PI);
    g.translate(0, 0.45, 0);
    const pole = new THREE.CylinderGeometry(0.035, 0.05, 2.6, 6);
    pole.translate(0, 1.3, 0);
    for (const p of [tint(mergeVertices(g), TEAMS[team].color), tint(pole, INK)]) {
      p.translate(sx(x), 0, sz(y));
      parts.push(p);
    }
  }
  return parts;
}

/** The bare floor: rubber slabs, chalk lines and each team's name at its own end. */
function floorTexture(): THREE.CanvasTexture {
  const S = 44;
  const c = document.createElement("canvas");
  c.width = FIELD_W * S;
  c.height = FIELD_H * S;
  const g = c.getContext("2d")!;
  const rnd = mulberry(19);
  g.fillStyle = FLOOR;
  g.fillRect(0, 0, c.width, c.height);
  for (let y = 0; y < FIELD_H / 2; y++) {
    for (let x = 0; x < FIELD_W / 2; x++) {
      const v = rnd();
      g.fillStyle = v < 0.5 ? `rgba(28,26,51,${0.035 * (0.5 - v) * 2})` : `rgba(255,255,255,${0.3 * (v - 0.5)})`;
      g.fillRect(x * 2 * S, y * 2 * S, 2 * S, 2 * S);
    }
  }
  g.strokeStyle = "rgba(28,26,51,0.07)";
  g.lineWidth = 2;
  g.beginPath();
  for (let x = 2; x < FIELD_W; x += 2) {
    g.moveTo(x * S, 0);
    g.lineTo(x * S, c.height);
  }
  for (let y = 2; y < FIELD_H; y += 2) {
    g.moveTo(0, y * S);
    g.lineTo(c.width, y * S);
  }
  g.stroke();

  for (const team of [0, 1] as const) {
    /* v82: نام تیم‌ها روی زمین با کلید استودیو */
    if (!tuneBool("pbvTeamNames", true)) break;
    g.save();
    if (team === 0) {
      g.translate(c.width / 2, c.height - 2 * S);
    } else {
      g.translate(c.width / 2, 2 * S);
      g.rotate(Math.PI);
    }
    g.globalAlpha = 0.2;
    g.fillStyle = TEAMS[team].color;
    g.fillRect(-c.width / 2, -2 * S, c.width, 4 * S);
    g.globalAlpha = 0.55;
    g.direction = "rtl";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `${S * 2.7}px Lalezar`;
    g.fillText(TEAMS[team].name, 0, S * 0.25);
    g.restore();
  }

  g.strokeStyle = "#ffffff";
  g.lineWidth = S * 0.12;
  g.beginPath();
  for (const y of [4, FIELD_H / 2, FIELD_H - 4]) {
    g.moveTo(0, y * S);
    g.lineTo(c.width, y * S);
  }
  g.moveTo(c.width / 2 + 3.4 * S, c.height / 2);
  g.arc(c.width / 2, c.height / 2, 3.4 * S, 0, Math.PI * 2);
  g.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

let floorTex: THREE.CanvasTexture | null = null;

/** v82: بافت زمینِ اطراف میدان — فرش لاستیکی سالن با خط‌کشی محو و وینیت نرم.
 *  قبلاً این ناحیه یک صفحهٔ یک‌رنگ خاکستری بود و در قاب دوربین «فضای خالی» دیده می‌شد. */
function outsideTexture(): THREE.CanvasTexture {
  const S = 128;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const g = c.getContext("2d")!;
  const rnd = mulberry(7);
  g.fillStyle = OUTSIDE;
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 210; i++) {
    const v = rnd();
    g.fillStyle = v < 0.5 ? `rgba(28,26,51,${0.05 * (0.5 - v) * 2})` : `rgba(255,255,255,${0.26 * (v - 0.5)})`;
    g.fillRect(rnd() * S, rnd() * S, 2 + rnd() * 5, 2 + rnd() * 5);
  }
  g.strokeStyle = "rgba(28,26,51,0.10)";
  g.lineWidth = 3;
  g.strokeRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.anisotropy = 4;
  return tex;
}

/** v82: تُن زمین بیرونی از استودیو — استاندارد/سرد/گرم/تیره */
function outsideTone(): string {
  const tone = tuneStr("pbvOutsideTone", "standard");
  return tone === "cool" ? "#b9c9cc" : tone === "warm" ? "#c9c2b2" : tone === "dark" ? "#8f9a99" : "#b9c4c3";
}

let outsideTex: THREE.CanvasTexture | null = null;

export class Arena {
  readonly group = new THREE.Group();
  private readonly trash: { dispose(): void }[] = [];

  constructor(map: GameMap, paint: PaintLayer) {
    floorTex ??= floorTexture();
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(FIELD_W, FIELD_H).rotateX(-Math.PI / 2),
      floorMaterial(floorTex, paint),
    );
    floor.receiveShadow = true;

    /* v82: آپرون اطراف میدان — بافت واقعی به‌جای صفحهٔ خالی، با تُن از استودیو */
    outsideTex ??= outsideTexture();
    const outside = new THREE.Mesh(
      new THREE.PlaneGeometry(170, 170).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ map: outsideTex, roughness: 0.94, color: outsideTone() }),
    );
    outside.position.y = -0.04;
    outside.receiveShadow = true;

    const vinyl = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38 });
    /* v82: پرچم‌ها و دیوارک دور میدان با کلید استودیو */
    const kerbOn = tuneBool("pbvKerb", true);
    const flagsOn = tuneBool("pbvFlags", true);
    const solid = new THREE.Mesh(
      mergeGeometries(
        [
          ...map.bunkers.flatMap(bunkerParts),
          ...(kerbOn ? kerb() : []),
          ...(flagsOn ? flags() : []),
        ].map(plain),
      ),
      vinyl,
    );
    solid.castShadow = true;
    solid.receiveShadow = true;

    for (const m of [floor, outside, solid]) {
      this.group.add(m);
      this.trash.push(m.geometry, m.material);
    }
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const t of this.trash) t.dispose();
  }
}

/** Merging needs every part to carry the same attributes and be un-indexed alike. */
export function plain(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const flat = g.index ? g.toNonIndexed() : g;
  for (const name of Object.keys(flat.attributes)) {
    if (name !== "position" && name !== "normal" && name !== "color") flat.deleteAttribute(name);
  }
  return flat;
}
