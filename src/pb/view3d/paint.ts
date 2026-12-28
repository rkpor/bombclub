import * as THREE from "three";
import { PAINT, clamp } from "../game/config";
import { FIELD_H, FIELD_W } from "../game/maps";
import { mulberry } from "../game/rng";

/**
 * The paint on the floor. Splats are drawn by the GPU into a texture whose red, green and blue
 * channels hold the thickness of the three paints; the floor shader turns that into colour,
 * a crisp liquid edge and a wet highlight.
 */

const CELL_PX = 128;
const COLS = 4;
const ROWS = 2;
const SHAPES = COLS * ROWS;
const PX_PER_M = 36;
const BATCH = 256;
/** Half-size of the quad for a splat of radius 1: a blob fills about 0.6 of its atlas cell. */
const QUAD = 1.62;

export const PAINT_COLORS = PAINT.map((c) => new THREE.Color(c));

const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Eight splat shapes grown from metaballs: a core, some lobes, and rays that end in a drop. */
export function makeSplatAtlas(): THREE.DataTexture {
  const w = CELL_PX * COLS;
  const h = CELL_PX * ROWS;
  const data = new Uint8Array(w * h * 4);
  const rnd = mulberry(7411);

  for (let k = 0; k < SHAPES; k++) {
    const blobs: [number, number, number][] = [[0, 0, 0.44]];
    const lobes = 6 + ((rnd() * 4) | 0);
    for (let i = 0; i < lobes; i++) {
      const a = ((i + rnd() * 0.7) / lobes) * Math.PI * 2;
      const d = 0.24 + rnd() * 0.18;
      blobs.push([Math.cos(a) * d, Math.sin(a) * d, 0.18 + rnd() * 0.13]);
    }
    const rays = 5 + ((rnd() * 4) | 0);
    for (let i = 0; i < rays; i++) {
      const a = rnd() * Math.PI * 2;
      const reach = 0.64 + rnd() * 0.26;
      for (let s = 0; s < 4; s++) {
        const d = 0.42 + (reach - 0.42) * (s / 4);
        blobs.push([Math.cos(a) * d, Math.sin(a) * d, 0.075 - s * 0.012]);
      }
      blobs.push([Math.cos(a) * reach, Math.sin(a) * reach, 0.045 + rnd() * 0.05]);
    }

    const ox = (k % COLS) * CELL_PX;
    const oy = ((k / COLS) | 0) * CELL_PX;
    for (let py = 0; py < CELL_PX; py++) {
      const y = ((py + 0.5) / CELL_PX) * 2 - 1;
      for (let px = 0; px < CELL_PX; px++) {
        const x = ((px + 0.5) / CELL_PX) * 2 - 1;
        let f = 0;
        for (const b of blobs) {
          const dx = x - b[0];
          const dy = y - b[1];
          const q = (b[2] * b[2]) / (dx * dx + dy * dy + 1e-5);
          f += q * q;
        }
        const i = ((oy + py) * w + ox + px) * 4;
        // Mostly level inside: too much relief turns a well-painted floor into visual noise.
        const ripple = Math.sin(x * 7 + k) * Math.cos(y * 6 - k) * 0.018;
        data[i] = 255 * clamp(0.8 + 0.14 * smooth(1, 9, f) + ripple, 0, 1);
        data[i + 3] = 255 * smooth(0.55, 1.7, f);
      }
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function blur(src: Float32Array, w: number, h: number, r: number): Float32Array {
  const pass = (from: Float32Array, across: number, along: number, step: number, stride: number) => {
    const to = new Float32Array(from.length);
    for (let j = 0; j < across; j++) {
      const base = j * stride;
      let sum = 0;
      for (let i = -r; i <= r; i++) sum += from[base + clamp(i, 0, along - 1) * step];
      for (let i = 0; i < along; i++) {
        to[base + i * step] = sum / (2 * r + 1);
        sum +=
          from[base + Math.min(along - 1, i + r + 1) * step] - from[base + Math.max(0, i - r) * step];
      }
    }
    return to;
  };
  let out = src;
  for (let n = 0; n < 2; n++) {
    out = pass(out, h, w, 1, w);
    out = pass(out, w, h, w, 1);
  }
  return out;
}

/** Turns lettering into a thick pour of paint, in the same format as a splat. */
export function makeLetterPour(text: string): { tex: THREE.DataTexture; aspect: number } {
  const w = 1024;
  const h = 400;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.direction = "rtl";
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  let size = 330;
  ctx.font = `${size}px Lalezar`;
  size *= Math.min(1, (w * 0.93) / ctx.measureText(text).width);
  ctx.font = `${size}px Lalezar`;
  const box = ctx.measureText(text);
  const y = h / 2 + (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2;
  ctx.fillText(text, w / 2, y);

  const pixels = ctx.getImageData(0, 0, w, h).data;
  const ink = new Float32Array(w * h);
  for (let i = 0; i < ink.length; i++) ink[i] = pixels[i * 4 + 3] / 255;
  const edge = blur(ink, w, h, 3);
  const dome = blur(ink, w, h, 9);

  const data = new Uint8Array(w * h * 4);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const s = j * w + i;
      const d = ((h - 1 - j) * w + i) * 4;
      data[d] = 255 * (0.62 + 0.38 * smooth(0.4, 1, dome[s]));
      data[d + 3] = 255 * smooth(0.12, 0.72, edge[s]);
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return { tex, aspect: w / h };
}

const POUR = {
  transparent: true,
  depthTest: false,
  depthWrite: false,
} as const;

export class PaintLayer {
  readonly target: THREE.WebGLRenderTarget;
  readonly atlas = makeSplatAtlas();
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.Camera();
  private readonly where = new THREE.InstancedBufferAttribute(new Float32Array(BATCH * 3), 3);
  private readonly what = new THREE.InstancedBufferAttribute(new Float32Array(BATCH * 3), 3);
  private readonly geometry = new THREE.InstancedBufferGeometry();
  private readonly splats: THREE.Mesh;
  private readonly veil: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private logo: THREE.Mesh | null = null;
  private count = 0;
  private wiped = true;
  private touched = false;

  constructor(private readonly renderer: THREE.WebGLRenderer) {
    this.target = new THREE.WebGLRenderTarget(FIELD_W * PX_PER_M, FIELD_H * PX_PER_M, {
      depthBuffer: false,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
    });
    const size = { value: new THREE.Vector2(FIELD_W, FIELD_H) };
    const quad = new THREE.PlaneGeometry(2, 2);

    this.geometry.index = quad.index;
    this.geometry.setAttribute("position", quad.attributes.position);
    this.geometry.setAttribute("where", this.where);
    this.geometry.setAttribute("what", this.what);
    this.splats = new THREE.Mesh(
      this.geometry,
      new THREE.ShaderMaterial({
        ...POUR,
        uniforms: { size, atlas: { value: this.atlas } },
        vertexShader: /* glsl */ `
          attribute vec3 where; // x, y, half-size
          attribute vec3 what;  // rotation, shape, paint
          uniform vec2 size;
          varying vec2 vUv;
          varying vec3 vPaint;
          void main() {
            float c = cos(what.x), s = sin(what.x);
            vec2 p = position.xy;
            vec2 q = vec2(p.x * c - p.y * s, p.x * s + p.y * c) * where.z + where.xy;
            vec2 cell = vec2(mod(what.y, ${COLS}.0), floor(what.y / ${COLS}.0));
            vUv = (cell + p * 0.49 + 0.5) / vec2(${COLS}.0, ${ROWS}.0);
            vPaint = vec3(what.z < 0.5, what.z > 0.5 && what.z < 1.5, what.z > 1.5);
            gl_Position = vec4(q / size * 2.0 - 1.0, 0.0, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D atlas;
          varying vec2 vUv;
          varying vec3 vPaint;
          void main() {
            vec4 t = texture2D(atlas, vUv);
            gl_FragColor = vec4(vPaint * t.r, t.a);
          }`,
      }),
    );
    this.splats.renderOrder = 1;

    this.veil = new THREE.Mesh(
      quad,
      new THREE.ShaderMaterial({
        ...POUR,
        uniforms: { amount: { value: 0 } },
        vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }",
        fragmentShader:
          "uniform float amount; void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, amount); }",
      }),
    );
    this.veil.visible = false;

    for (const m of [this.splats, this.veil]) {
      m.frustumCulled = false;
      this.scene.add(m);
    }
  }

  /** Lettering that stays on top of whatever else is painted. Null removes it. */
  setLogo(pour: { tex: THREE.Texture; aspect: number } | null, x = 0, y = 0, width = 0): void {
    if (this.logo) {
      this.scene.remove(this.logo);
      (this.logo.material as THREE.Material).dispose();
      this.logo = null;
    }
    if (!pour) return;
    const hw = width / 2;
    const hh = hw / pour.aspect;
    this.logo = new THREE.Mesh(
      this.veil.geometry,
      new THREE.ShaderMaterial({
        ...POUR,
        uniforms: {
          map: { value: pour.tex },
          mid: { value: new THREE.Vector2((x / FIELD_W) * 2 - 1, (y / FIELD_H) * 2 - 1) },
          span: { value: new THREE.Vector2((hw / FIELD_W) * 2, (hh / FIELD_H) * 2) },
        },
        vertexShader: /* glsl */ `
          uniform vec2 mid, span;
          varying vec2 vUv;
          void main() {
            vUv = position.xy * 0.5 + 0.5;
            gl_Position = vec4(mid + position.xy * span, 0.0, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D map;
          varying vec2 vUv;
          void main() {
            vec4 t = texture2D(map, vUv);
            gl_FragColor = vec4(0.0, 0.0, t.r, t.a);
          }`,
      }),
    );
    this.logo.frustumCulled = false;
    this.logo.renderOrder = 2;
    this.scene.add(this.logo);
    this.touched = true;
  }

  add(x: number, y: number, r: number, paint: number, seed: number): void {
    if (this.count === BATCH) this.flush();
    const i = this.count++;
    this.where.setXYZ(i, x, y, r * QUAD);
    this.what.setXYZ(i, (seed / 256) * Math.PI * 2, seed % SHAPES, paint);
  }

  /** Rebuilds the floor from the server's ownership grid, for people who join late. */
  addGrid(grid: Uint8Array, cols: number, cell: number): void {
    for (let i = 0; i < grid.length; i++) {
      if (!grid[i]) continue;
      const x = ((i % cols) + 0.5) * cell;
      const y = (((i / cols) | 0) + 0.5) * cell;
      this.add(x, y, 0.46, grid[i] - 1, (i * 37) & 255);
    }
  }

  /** Lets all paint dry up a little. */
  fade(amount: number): void {
    this.veil.material.uniforms.amount.value = amount;
    this.veil.visible = true;
  }

  clear(): void {
    this.count = 0;
    this.wiped = true;
    this.touched = true;
  }

  /** Call once per frame, before drawing the arena. */
  flush(): void {
    if (!this.count && !this.wiped && !this.veil.visible && !this.touched) return;
    const r = this.renderer;
    const before = r.getRenderTarget();
    const auto = r.autoClear;
    r.autoClear = false;
    r.setRenderTarget(this.target);
    if (this.wiped) {
      // Drawing the main scene leaves its background as the clear colour; bare floor is zero.
      r.setClearColor(0x000000, 0);
      r.clear();
    }
    this.where.needsUpdate = true;
    this.what.needsUpdate = true;
    this.geometry.instanceCount = this.count;
    this.splats.visible = this.count > 0;
    r.render(this.scene, this.camera);
    r.setRenderTarget(before);
    r.autoClear = auto;
    this.count = 0;
    this.wiped = false;
    this.touched = false;
    this.veil.visible = false;
  }

  dispose(): void {
    this.target.dispose();
    this.atlas.dispose();
    this.geometry.dispose();
  }
}

/** Standard material plus the paint: colour by the thickest paint, wet normals, low roughness. */
export function floorMaterial(map: THREE.Texture, paint: PaintLayer): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.96, metalness: 0 });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uPaint = { value: paint.target.texture };
    s.uniforms.uTexel = {
      value: new THREE.Vector2(1.4 / paint.target.width, 1.4 / paint.target.height),
    };
    s.uniforms.uPaintColor = { value: PAINT_COLORS };
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
        uniform sampler2D uPaint;
        uniform vec2 uTexel;
        uniform vec3 uPaintColor[3];
        float paintHeight(vec2 uv) {
          vec3 p = texture2D(uPaint, uv).rgb;
          return max(p.r, max(p.g, p.b));
        }`,
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `#include <color_fragment>
        vec3 pm = texture2D(uPaint, vMapUv).rgb;
        float pSum = pm.r + pm.g + pm.b;
        float pSoft = fwidth(pSum) * 0.7 + 0.01;
        float pMask = smoothstep(0.36 - pSoft, 0.36 + pSoft, pSum);
        vec3 pWin = pm * pm * pm;
        pWin *= pWin;
        vec3 pColor = (uPaintColor[0] * pWin.r + uPaintColor[1] * pWin.g + uPaintColor[2] * pWin.b)
          / max(pWin.r + pWin.g + pWin.b, 1e-6);
        diffuseColor.rgb = mix(diffuseColor.rgb, pColor, pMask);`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        /* glsl */ `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.2, pMask);`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        /* glsl */ `#include <normal_fragment_maps>
        {
          float hL = paintHeight(vMapUv - vec2(uTexel.x, 0.0));
          float hR = paintHeight(vMapUv + vec2(uTexel.x, 0.0));
          float hD = paintHeight(vMapUv - vec2(0.0, uTexel.y));
          float hU = paintHeight(vMapUv + vec2(0.0, uTexel.y));
          vec3 wet = normalize(vec3((hL - hR) * 1.15, 1.0, (hU - hD) * 1.15));
          normal = normalize(mix(normal, (viewMatrix * vec4(wet, 0.0)).xyz, pMask));
        }`,
      );
  };
  return mat;
}
