import * as THREE from 'three';
import { CameraMode } from './types';

export interface CameraPose {
  posX: number;
  posY: number;
  posZ: number;
  lookX: number;
  lookY: number;
  lookZ: number;
  fov: number;
}

/**
 * Computes the exact Clash Royale gameplay camera framing shown in the reference screenshot:
 * - Steep ~50-degree overhead perspective.
 * - Enemy King HP bar at ~17% screen height (cleanly below top HUD bar).
 * - Player King HP bar at ~73% screen height (cleanly above bottom card hand).
 * - On narrower portrait phones, keeps arena lanes inside ~94% screen width while keeping Player King at 73%.
 */
export function computeGameplayCameraPose(aspect: number, mode: CameraMode): CameraPose {
  const safeAspect = Math.max(0.36, Math.min(2.8, aspect || 1.4));
  const fov = mode === 'classic' ? 48 : 50;
  const pitchDeg = mode === 'classic' ? 66 : mode === 'cinematic' ? 58 : 51;
  const st = Math.sin((pitchDeg * Math.PI) / 180);
  const ct = Math.cos((pitchDeg * Math.PI) / 180);

  const cam = new THREE.PerspectiveCamera(fov, safeAspect, 0.5, 280);
  const project = (x: number, y: number, z: number, D: number, lz: number): THREE.Vector3 => {
    cam.position.set(0, D * st, lz + D * ct);
    cam.lookAt(0, 0, lz);
    cam.updateMatrixWorld(true);
    return new THREE.Vector3(x, y, z).project(cam);
  };

  let D = 38;
  let lz = 1.0;

  if (safeAspect >= 0.62 || mode === 'classic') {
    const topNy = 0.66; // Enemy King HP y = 17%
    const botNy = -0.46; // Player King HP y = 73%
    for (let it = 0; it < 20; it++) {
      const r0 = project(0, 3.4, -12.2, D, lz).y - topNy;
      const r1 = project(0, 3.4, 12.2, D, lz).y - botNy;
      const e = 0.05;
      const a0 = project(0, 3.4, -12.2, D + e, lz).y - topNy;
      const b0 = project(0, 3.4, 12.2, D + e, lz).y - botNy;
      const c0 = project(0, 3.4, -12.2, D, lz + e).y - topNy;
      const d0 = project(0, 3.4, 12.2, D, lz + e).y - botNy;
      const j11 = (a0 - r0) / e;
      const j21 = (b0 - r1) / e;
      const j12 = (c0 - r0) / e;
      const j22 = (d0 - r1) / e;
      const det = j11 * j22 - j12 * j21 || 1e-6;
      D = Math.max(18, Math.min(115, D - (j22 * r0 - j12 * r1) / det));
      lz = Math.max(-2, Math.min(8, lz + (j21 * r0 - j11 * r1) / det));
    }
  } else {
    // Tall narrow mobile phone: fit arena outer fence line x = ±8.8 inside 92% width, player King at 73% height
    let lo = 12;
    let hi = 130;
    for (let b = 0; b < 24; b++) {
      const m = (lo + hi) / 2;
      const nx = Math.abs(project(8.8, 0, 0, m, 0).x);
      if (nx <= 0.92) hi = m;
      else lo = m;
    }
    D = hi;
    let llo = -25;
    let lhi = 25;
    const inc = project(0, 3.4, 12.2, D, lhi).y > project(0, 3.4, 12.2, D, llo).y;
    for (let j = 0; j < 24; j++) {
      const lm = (llo + lhi) / 2;
      if ((project(0, 3.4, 12.2, D, lm).y < -0.45) === inc) llo = lm;
      else lhi = lm;
    }
    lz = (llo + lhi) / 2;
  }

  if (mode === 'cinematic') {
    // Cinematic slightly pulled back so whole battlefield stays visible at lower angle
    D *= 1.14;
  }

  return {
    posX: 0,
    posY: D * st,
    posZ: lz + D * ct,
    lookX: 0,
    lookY: 0,
    lookZ: lz,
    fov,
  };
}

/**
 * Title screen showcase framing: slightly pulled back to show the full floating island,
 * golden colonnades, side trees & waterfalls (like reference arena artwork).
 */
export function computeTitleCameraPose(aspect: number): CameraPose {
  const safeAspect = Math.max(0.36, Math.min(2.8, aspect || 1.4));
  const fov = 48;
  const pitchDeg = 50;
  const st = Math.sin((pitchDeg * Math.PI) / 180);
  const ct = Math.cos((pitchDeg * Math.PI) / 180);
  // Fit whole arena + outer border (halfWidth ~ 10.5) into 96% width, or island length into 94% height
  const cam = new THREE.PerspectiveCamera(fov, safeAspect, 0.5, 300);
  const project = (x: number, y: number, z: number, D: number, lz: number) => {
    cam.position.set(0, D * st, lz + D * ct);
    cam.lookAt(0, 0, lz);
    cam.updateMatrixWorld(true);
    return new THREE.Vector3(x, y, z).project(cam);
  };

  const halfWidth = safeAspect >= 1 ? 15.5 : 11.4;
  let lo = 18;
  let hi = 170;
  for (let b = 0; b < 26; b++) {
    const m = (lo + hi) / 2;
    const nx = Math.abs(project(halfWidth, 0, 0, m, 0).x);
    if (nx <= 0.94) hi = m;
    else lo = m;
  }
  const D = hi;
  const lookZ = safeAspect < 1 ? 0.5 : 0;
  return {
    posX: 0,
    posY: D * st,
    posZ: lookZ + D * ct,
    lookX: 0,
    lookY: 0,
    lookZ,
    fov,
  };
}
