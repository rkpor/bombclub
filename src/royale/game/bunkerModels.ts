import * as THREE from 'three';
import { BunkerRig } from './soldierModels';
import { MapId, Team } from './types';

function enableShadows(obj: THREE.Object3D) {
  obj.traverse((child) => {
    const m = child as THREE.Mesh;
    if (m.isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });
}

/**
 * Authentic Clash Royale style Castle Towers (Matches reference image 2 & palace towers):
 * Cream-white crenellated battlements, stone keep, team banners with gold crowns,
 * chunky Royal Cannon on Guard Towers, and the King on his golden throne on King Citadel!
 */
export function buildCastleBunkerRig(
  team: Team,
  isCitadel: boolean,
  _concreteTexture: THREE.Texture,
  mapId: MapId = 'normal'
): BunkerRig {
  const c =
    team === 'player'
      ? { primary: 0x2563eb, ring: 0x3b82f6, visor: 0x38bdf8 }
      : { primary: 0xdc2626, ring: 0xef4444, visor: 0xf87171 };

  const root = new THREE.Group();
  const intactGroup = new THREE.Group();
  const ruinGroup = new THREE.Group();
  ruinGroup.visible = false;
  root.add(intactGroup, ruinGroup);

  const hitFlashMaterials: THREE.MeshStandardMaterial[] = [];
  const trackMat = (m: THREE.MeshStandardMaterial) => {
    hitFlashMaterials.push(m);
    return m;
  };

  const isSnowy = mapId === 'winter' || mapId === 'christmas';
  const isDragonSky = mapId === 'dragon';

  const teamClothHex = team === 'player' ? 0x2563eb : 0xdc2626;
  const teamDarkHex = team === 'player' ? 0x1e40af : 0x991b1b;

  const stoneKeepMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: isDragonSky ? 0xbba27a : isSnowy ? 0x5b6b84 : 0x3f506d,
      roughness: 0.64,
      metalness: 0.1,
    })
  );
  const stoneDarkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: isDragonSky ? 0x937b56 : isSnowy ? 0x415168 : 0x2b394f,
      roughness: 0.7,
      metalness: 0.1,
    })
  );
  const creamMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: isDragonSky ? 0xf0dcbc : 0xf6f2e8,
      roughness: 0.62,
      metalness: 0.06,
    })
  );
  const snowCapMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86 }));
  const clothMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: teamClothHex,
      roughness: 0.52,
      metalness: 0.1,
      emissive: teamClothHex,
      emissiveIntensity: 0.12,
    })
  );
  const clothDarkMat = trackMat(new THREE.MeshStandardMaterial({ color: teamDarkHex, roughness: 0.6 }));
  const armorMat = trackMat(new THREE.MeshStandardMaterial({ color: c.primary, roughness: 0.4, metalness: 0.3 }));
  const goldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf6bd2e,
      roughness: 0.26,
      metalness: 0.76,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.16,
    })
  );
  const ironMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1f2835, roughness: 0.32, metalness: 0.82 }));
  const doorMat = trackMat(new THREE.MeshStandardMaterial({ color: teamClothHex, roughness: 0.5, metalness: 0.25 }));
  const sandbagMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: isSnowy ? 0xe9f1fa : isDragonSky ? 0xe4cfa1 : 0xcdb17f,
      roughness: 0.85,
    })
  );

  const baseW = isCitadel ? 3.2 : 2.25;
  const keepH = isCitadel ? 1.95 : 1.5;
  const roofY = keepH + 0.36;

  // Square stepped stone foundation plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(baseW + 0.34, 0.34, baseW + 0.34), stoneDarkMat);
  plinth.position.y = 0.17;
  const plinthTop = new THREE.Mesh(new THREE.BoxGeometry(baseW + 0.12, 0.22, baseW + 0.12), stoneKeepMat);
  plinthTop.position.y = 0.44;
  intactGroup.add(plinth, plinthTop);

  // Main square Stone Keep body
  const keep = new THREE.Mesh(new THREE.BoxGeometry(baseW, keepH - 0.38, baseW), stoneKeepMat);
  keep.position.y = 0.55 + (keepH - 0.38) * 0.5;
  intactGroup.add(keep);

  // Stone course rings around keep
  for (let row = 0; row < 3; row++) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(baseW + 0.035, 0.055, baseW + 0.035), stoneDarkMat);
    band.position.y = 0.88 + row * ((keepH - 0.8) / 3);
    intactGroup.add(band);
  }

  // Team banner collar + Cream-white upper parapet
  const bannerRing = new THREE.Mesh(new THREE.BoxGeometry(baseW + 0.07, 0.34, baseW + 0.07), clothMat);
  bannerRing.position.y = keepH - 0.06;
  const creamParapet = new THREE.Mesh(new THREE.BoxGeometry(baseW + 0.24, 0.24, baseW + 0.24), creamMat);
  creamParapet.position.y = keepH + 0.21;
  intactGroup.add(bannerRing, creamParapet);

  // Cream-white square crenellation merlons on all 4 roof edges!
  const merlonSize = isCitadel ? 0.38 : 0.3;
  const merlonH = isCitadel ? 0.34 : 0.3;
  const edgeOffset = baseW * 0.5 + 0.03;
  for (let side = 0; side < 4; side++) {
    const angle = (side * Math.PI) / 2;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    for (let m = -1; m <= 1; m++) {
      const along = m * (baseW * 0.36);
      const localX = side % 2 === 0 ? along : cosA * edgeOffset;
      const localZ = side % 2 === 0 ? sinA * edgeOffset : along;
      const merlon = new THREE.Mesh(new THREE.BoxGeometry(merlonSize, merlonH, merlonSize), creamMat);
      merlon.position.set(localX, roofY + merlonH * 0.5 - 0.06, localZ);
      intactGroup.add(merlon);
      if (isSnowy) {
        const snowCap = new THREE.Mesh(
          new THREE.BoxGeometry(merlonSize + 0.05, 0.11, merlonSize + 0.05),
          snowCapMat
        );
        snowCap.position.set(localX, roofY + merlonH - 0.03, localZ);
        intactGroup.add(snowCap);
      }
    }
  }

  if (isSnowy) {
    // Snow rim cushion on rooftop
    const snowRim = new THREE.Mesh(new THREE.BoxGeometry(baseW + 0.28, 0.09, baseW + 0.28), snowCapMat);
    snowRim.position.y = keepH + 0.37;
    intactGroup.add(snowRim);
  }

  // Hanging Team Carpets with Gold Trim & Crown Emblem on all 4 faces!
  for (let side = 0; side < 4; side++) {
    const holder = new THREE.Group();
    holder.rotation.y = (side * Math.PI) / 2;
    const faceZ = baseW * 0.5 + 0.04;
    const carpetW = isCitadel ? 0.92 : 0.72;
    const carpet = new THREE.Mesh(new THREE.BoxGeometry(carpetW, keepH * 0.7, 0.06), clothMat);
    carpet.position.set(0, keepH * 0.5, faceZ);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.08, keepH * 0.68, 0.075), goldMat);
    trim.position.set(0, keepH * 0.5, faceZ + 0.005);
    holder.add(carpet, trim);

    if (side === 0 || side === 2) {
      const crown = new THREE.Group();
      crown.position.set(0, keepH * 0.6, faceZ + 0.07);
      crown.add(new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.1, 0.05), goldMat));
      [-0.14, 0, 0.14].forEach((px, idx) => {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.055, idx === 1 ? 0.2 : 0.15, 4), goldMat);
        spike.position.set(px, 0.12, 0);
        crown.add(spike);
      });
      holder.add(crown);
    }
    intactGroup.add(holder);
  }

  // Chunky Royal Door facing the river
  const frontDirZ = team === 'player' ? -1 : 1;
  const doorH = isCitadel ? 0.8 : 0.64;
  const doorBox = new THREE.Mesh(
    new THREE.BoxGeometry(isCitadel ? 0.82 : 0.64, doorH, 0.14),
    doorMat
  );
  doorBox.position.set(0, 0.56 + doorH * 0.25, frontDirZ * (baseW * 0.5 + 0.03));
  const doorFrame = new THREE.Mesh(
    new THREE.BoxGeometry(isCitadel ? 1.0 : 0.82, 0.15, 0.2),
    creamMat
  );
  doorFrame.position.set(0, doorBox.position.y + doorH * 0.52, frontDirZ * (baseW * 0.5 + 0.03));
  intactGroup.add(doorBox, doorFrame);

  // Corner bollards
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const bollard = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.3, 0.26), sandbagMat);
    bollard.position.set(Math.cos(a) * (baseW * 0.64), 0.15, Math.sin(a) * (baseW * 0.64));
    intactGroup.add(bollard);
  }

  // Rooftop Turret / Throne Assembly
  const turretHead = new THREE.Group();
  turretHead.position.y = keepH + 0.38;
  intactGroup.add(turretHead);

  let radarDish: THREE.Group | undefined;
  const flags: THREE.Object3D[] = [];
  let muzzleL = new THREE.Vector3(-0.2, keepH + 0.88, 1.25);
  let muzzleR = new THREE.Vector3(0.2, keepH + 0.88, 1.25);

  if (isCitadel) {
    // KING ON THRONE + 4 mini turrets (Image 2 King Tower!)
    const throneBackZ = team === 'player' ? 0.38 : -0.38;
    const throne = new THREE.Mesh(new THREE.BoxGeometry(1.08, 1.0, 0.28), goldMat);
    throne.position.set(0, 0.56, throneBackZ);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.28, 0.85), clothDarkMat);
    seat.position.set(0, 0.2, throneBackZ * 0.45);
    turretHead.add(throne, seat);

    const king = new THREE.Group();
    king.rotation.y = team === 'player' ? Math.PI : 0;
    const kBody = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.36, 0.6, 10), clothMat);
    kBody.position.y = 0.48;
    const kHead = new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 10), trackMat(new THREE.MeshStandardMaterial({ color: 0xf3c39e, roughness: 0.6 })));
    kHead.position.y = 1.0;
    const kBeard = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.22, 0.2),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 }))
    );
    kBeard.position.set(0, 0.89, 0.14);
    const crown = new THREE.Group();
    crown.position.y = 1.2;
    crown.add(new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.21, 0.13, 10), goldMat));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const pt = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.18, 4), goldMat);
      pt.position.set(Math.cos(a) * 0.19, 0.14, Math.sin(a) * 0.19);
      crown.add(pt);
    }
    king.add(kBody, kHead, kBeard, crown);
    king.position.set(0, 0.16, 0);
    turretHead.add(king);

    // 4 Corner mini-turrets with Team conical roofs
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      const cornerT = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.68, 8), creamMat);
      cornerT.position.set(Math.cos(a) * (baseW * 0.36), 0.26, Math.sin(a) * (baseW * 0.36));
      const roofCone = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.5, 8), armorMat);
      roofCone.position.set(cornerT.position.x, 0.84, cornerT.position.z);
      turretHead.add(cornerT, roofCone);
    }

    muzzleL = new THREE.Vector3(-0.16, keepH + 0.88, 1.1);
    muzzleR = new THREE.Vector3(0.16, keepH + 0.88, 1.1);

    // Slowly rotating golden crown crest mast behind throne
    radarDish = new THREE.Group();
    radarDish.position.set(0, 2.3, throneBackZ);
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), goldMat);
    radarDish.add(star);
    turretHead.add(radarDish);
  } else {
    // GUARD TOWER: Chunky Classic Royal Cannon (Image 2 exact!)
    const platform = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.2, 1.06), stoneDarkMat);
    platform.position.y = 0.1;
    const carriage = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.3, 0.72), goldMat);
    carriage.position.set(0, 0.32, -0.06);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 1.26, 12), ironMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.5, 0.36);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.14, 12), goldMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0.5, 0.98);

    const wheelGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.11, 10);
    const wL = new THREE.Mesh(wheelGeo, goldMat);
    wL.rotation.z = Math.PI / 2;
    wL.position.set(-0.37, 0.22, -0.04);
    const wR = wL.clone();
    wR.position.x = 0.37;

    turretHead.add(platform, carriage, barrel, ring, wL, wR);
    muzzleL = new THREE.Vector3(-0.08, keepH + 0.88, 1.35);
    muzzleR = new THREE.Vector3(0.08, keepH + 0.88, 1.35);
  }

  turretHead.rotation.y = team === 'player' ? Math.PI : 0;

  // Soft ground halo ring (subtle)
  const shieldRing = new THREE.Mesh(
    new THREE.RingGeometry(baseW * 0.64, baseW * 0.72, 32),
    new THREE.MeshBasicMaterial({
      color: c.ring,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  shieldRing.rotation.x = -Math.PI / 2;
  shieldRing.position.y = 0.04;
  intactGroup.add(shieldRing);

  // Ruins when tower explodes
  const charMat = new THREE.MeshStandardMaterial({ color: 0x35322e, roughness: 0.9 });
  const rubbleBase = new THREE.Mesh(new THREE.BoxGeometry(baseW * 0.85, 0.34, baseW * 0.85), charMat);
  rubbleBase.position.y = 0.17;
  ruinGroup.add(rubbleBase);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.3;
    const chunk = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.3 + (i % 3) * 0.09, 0),
      i % 3 === 0 ? creamMat : i % 2 === 0 ? stoneKeepMat : charMat
    );
    chunk.position.set(Math.cos(a) * (baseW * 0.28), 0.32, Math.sin(a) * (baseW * 0.28));
    chunk.rotation.set(i, i * 0.7, i * 1.1);
    ruinGroup.add(chunk);
  }

  enableShadows(intactGroup);
  enableShadows(ruinGroup);
  shieldRing.castShadow = false;

  return {
    root,
    turretHead,
    radarDish,
    flags,
    muzzleL,
    muzzleR,
    intactGroup,
    ruinGroup,
    shieldRing,
    hitFlashMaterials,
  };
}
