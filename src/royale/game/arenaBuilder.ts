import * as THREE from 'three';
import { ARENA, MapId } from './types';
import { MAPS } from './maps';

export interface ArenaVisualHandles {
  animatedFlags: THREE.Object3D[];
  animatedTorchFlames: THREE.Mesh[];
  animatedClouds: Array<{ mesh: THREE.Object3D; speed: number }>;
  breathingDragons: THREE.Object3D[];
}

const stdMat = (
  color: THREE.ColorRepresentation,
  roughness = 0.7,
  metalness = 0.05,
  emissive: THREE.ColorRepresentation = 0x000000,
  ei = 0
) =>
  new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    emissive,
    emissiveIntensity: ei,
  });

const glowMat = (color: number, opacity = 1) =>
  new THREE.MeshBasicMaterial({
    color,
    transparent: opacity < 1,
    opacity,
    depthWrite: opacity >= 1,
  });

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function enableShadows(obj: THREE.Object3D) {
  obj.traverse((c) => {
    const m = c as THREE.Mesh;
    if (m.isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });
}

/** Chunky 3-puff stylized tree (Image 2 lush rounded forest look!) */
function makeChunkyTree(
  canopyHex: number,
  darkHex: number,
  scale = 1,
  conical = false
): THREE.Group {
  const g = new THREE.Group();
  const trunk = mesh(
    new THREE.CylinderGeometry(0.16, 0.24, 0.95, 6),
    stdMat(0x6e482b, 0.85),
    0,
    0.45,
    0
  );
  g.add(trunk);

  const mat1 = stdMat(canopyHex, 0.78);
  const mat2 = stdMat(darkHex, 0.8);
  if (conical) {
    // Frosty teal pine tiers (Image 1 exact tree look!)
    const c1 = mesh(new THREE.ConeGeometry(0.86, 1.65, 7), mat2, 0, 1.35, 0);
    const c2 = mesh(new THREE.ConeGeometry(0.64, 1.35, 7), mat1, 0, 2.15, 0);
    g.add(c1, c2);
  } else {
    // Rounded toy-like foliage spheres clustered organically
    const c1 = mesh(new THREE.DodecahedronGeometry(0.92, 1), mat1, 0, 1.65, 0);
    const c2 = mesh(new THREE.DodecahedronGeometry(0.68, 1), mat2, -0.45, 1.35, 0.25);
    const c3 = mesh(new THREE.DodecahedronGeometry(0.62, 1), mat1, 0.46, 1.55, -0.22);
    g.add(c1, c2, c3);
  }
  g.scale.setScalar(scale);
  enableShadows(g);
  return g;
}

function makeRock(hex: number, size = 0.75): THREE.Mesh {
  const r = mesh(new THREE.DodecahedronGeometry(size, 0), stdMat(hex, 0.85), 0, size * 0.35, 0);
  r.scale.set(1.2, 0.78, 1.0);
  r.rotation.set(Math.random(), Math.random() * 3, Math.random());
  r.castShadow = true;
  r.receiveShadow = true;
  return r;
}

function makeWoodenFence(lengthUnits: number): THREE.Group {
  const g = new THREE.Group();
  const wood = stdMat(0x8b5a2e, 0.78);
  const darkWood = stdMat(0x53331b, 0.8);
  const capStone = stdMat(0x8f9aa6, 0.7);

  // Two horizontal rails
  const rail1 = mesh(new THREE.BoxGeometry(lengthUnits, 0.16, 0.14), wood, 0, 0.55, 0);
  const rail2 = mesh(new THREE.BoxGeometry(lengthUnits, 0.15, 0.14), wood, 0, 0.28, 0);
  g.add(rail1, rail2);

  // Posts along length with dark caps
  const posts = Math.max(2, Math.round(lengthUnits / 1.6) + 1);
  for (let i = 0; i < posts; i++) {
    const px = -lengthUnits * 0.5 + (i / (posts - 1)) * lengthUnits;
    const post = mesh(new THREE.BoxGeometry(0.24, 0.95, 0.24), wood, px, 0.45, 0);
    const cap = mesh(new THREE.BoxGeometry(0.32, 0.18, 0.32), capStone, px, 0.95, 0);
    g.add(post, cap);
  }
  void darkWood;
  enableShadows(g);
  return g;
}

/** Grand Snow-Covered Royal Archway Colonnade with Golden Pillars & Giant Golden Star (Image 1 exact!) */
function makeRoyalSnowColonnade(width: number, isXmas: boolean, flip: boolean): THREE.Group {
  const g = new THREE.Group();
  const goldPillar = stdMat(0xe3aa52, 0.38, 0.62);
  const goldTrim = stdMat(0xf6c662, 0.3, 0.78, 0xf59e0b, 0.22);
  const archStone = stdMat(0xb68d4e, 0.65, 0.2);
  const darkRecess = stdMat(0x3c2f26, 0.9);
  const snowWhite = stdMat(0xf8fcff, 0.85, 0.02);
  const starGold = stdMat(0xffcf3e, 0.25, 0.82, 0xf59e0b, 0.35);

  // Base podium steps
  const podium = mesh(new THREE.BoxGeometry(width + 1.2, 0.65, 2.8), archStone, 0, 0.3, 0);
  const snowStep = mesh(new THREE.BoxGeometry(width + 1.3, 0.16, 2.9), snowWhite, 0, 0.68, 0);
  g.add(podium, snowStep);

  // Two solid side wings + central gateway opening
  const spanCount = 7;
  const spacing = width / spanCount;
  for (let i = 0; i <= spanCount; i++) {
    const x = -width * 0.5 + i * spacing;
    // Skip center pillars slightly? Keep full colonnade rhythm behind central arch!
    const col = mesh(new THREE.CylinderGeometry(0.3, 0.36, 3.3, 12), goldPillar, x, 2.35, 0);
    const baseRing = mesh(new THREE.CylinderGeometry(0.44, 0.46, 0.24, 10), goldTrim, x, 0.88, 0);
    const capRing = mesh(new THREE.CylinderGeometry(0.46, 0.36, 0.26, 10), goldTrim, x, 3.95, 0);
    g.add(col, baseRing, capRing);

    // Arched dark niche between columns (Image 1's golden arches!)
    if (i < spanCount) {
      const niche = mesh(
        new THREE.BoxGeometry(spacing * 0.66, 2.4, 0.45),
        darkRecess,
        x + spacing * 0.5,
        2.3,
        -0.55
      );
      const archLintel = mesh(
        new THREE.BoxGeometry(spacing * 0.86, 0.55, 0.65),
        goldTrim,
        x + spacing * 0.5,
        3.6,
        -0.45
      );
      const lantern = mesh(new THREE.OctahedronGeometry(0.22, 0), glowMat(0xffe066), x + spacing * 0.5, 3.35, 0.35);
      lantern.userData.noShadow = true;
      g.add(niche, archLintel, lantern);
    }
  }

  // Long top cornice beam + thick white snow blanket on top!
  const cornice = mesh(new THREE.BoxGeometry(width + 1.6, 0.5, 2.7), goldTrim, 0, 4.28, 0);
  const snowBeam = mesh(new THREE.BoxGeometry(width + 1.9, 0.46, 2.95), snowWhite, 0, 4.72, 0);
  g.add(cornice, snowBeam);

  // Central monumental gateway pediment with pitched snow roof & giant 3D Golden Star!
  const centerBox = mesh(new THREE.BoxGeometry(4.4, 2.1, 3.3), archStone, 0, 5.5, 0);
  g.add(centerBox);
  // Triangular prism roof (extruded triangle shape!)
  const triShape = new THREE.Shape();
  triShape.moveTo(-2.65, 0);
  triShape.lineTo(2.65, 0);
  triShape.lineTo(0, 1.95);
  triShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(triShape, { depth: 3.5, bevelEnabled: false });
  const roofMesh = mesh(roofGeo, archStone, 0, 6.52, -1.75);
  const snowRoofGeo = new THREE.ExtrudeGeometry(triShape, { depth: 3.62, bevelEnabled: false });
  const snowRoof = mesh(snowRoofGeo, snowWhite, 0, 6.88, -1.81);
  snowRoof.scale.set(1.04, 0.92, 1);
  // Larger clean snow cap on peak
  g.add(centerBox, roofMesh, snowRoof);

  // Giant Golden Star on peak front (matching Image 1's iconic star!)
  const starGroup = new THREE.Group();
  starGroup.position.set(0, 8.6, 1.85);
  const starCore = mesh(new THREE.OctahedronGeometry(0.95, 0), starGold);
  starCore.scale.set(1, 1.4, 0.45);
  const starCross = mesh(new THREE.OctahedronGeometry(0.75, 0), starGold);
  starCross.scale.set(1.4, 0.85, 0.45);
  starCross.rotation.z = Math.PI / 4;
  starGroup.add(starCore, starCross);

  if (isXmas) {
    // Festive garland lights across front of colonnade
    for (let i = -6; i <= 6; i++) {
      const bulbColor = i % 3 === 0 ? 0xef4444 : i % 3 === 1 ? 0xfbbf24 : 0x22c55e;
      const bulb = mesh(new THREE.SphereGeometry(0.13, 8, 8), glowMat(bulbColor), i * 1.15, 4.05, 1.42);
      bulb.userData.noShadow = true;
      g.add(bulb);
    }
  }

  g.add(starGroup);
  if (flip) g.rotation.y = Math.PI;
  enableShadows(g);
  return g;
}

/** Royal Side Watch-Turret Pavilion with Gold Columns & Snow-Domed Roof + Golden Star (Image 1 left/right towers!) */
function makeSnowPavilion(tall: boolean, isXmas: boolean): THREE.Group {
  const g = new THREE.Group();
  const goldMat = stdMat(0xe0a54c, 0.36, 0.62);
  const creamMat = stdMat(0xd8ba86, 0.65);
  const darkNiche = stdMat(0x2d2420, 0.9);
  const snowMat = stdMat(0xf7fbff, 0.85);
  const starMat = stdMat(0xffce3d, 0.25, 0.8, 0xf59e0b, 0.35);

  const w = tall ? 2.6 : 2.1;
  const baseH = tall ? 1.2 : 0.9;
  g.add(mesh(new THREE.BoxGeometry(w + 0.5, baseH, w + 0.5), creamMat, 0, baseH * 0.5, 0));

  // Corner columns & dark arched interior
  g.add(mesh(new THREE.BoxGeometry(w - 0.5, 1.5, w - 0.5), darkNiche, 0, baseH + 0.75, 0));
  const cPos = w * 0.42;
  [
    [-cPos, -cPos],
    [cPos, -cPos],
    [-cPos, cPos],
    [cPos, cPos],
  ].forEach(([cx, cz]) => {
    g.add(mesh(new THREE.CylinderGeometry(0.2, 0.24, 1.6, 10), goldMat, cx, baseH + 0.8, cz));
  });

  const roofBaseY = baseH + 1.6;
  g.add(mesh(new THREE.BoxGeometry(w + 0.35, 0.28, w + 0.35), goldMat, 0, roofBaseY + 0.14, 0));

  // Snow-covered onion-cone dome roof (Image 1 signature snow dome!)
  const dome = mesh(new THREE.ConeGeometry(w * 0.68, 1.65, 8), snowMat, 0, roofBaseY + 1.05, 0);
  const snowDrop1 = mesh(new THREE.SphereGeometry(0.55, 8, 8), snowMat, cPos * 0.6, roofBaseY + 0.45, cPos * 0.6);
  const snowDrop2 = mesh(new THREE.SphereGeometry(0.48, 8, 8), snowMat, -cPos * 0.6, roofBaseY + 0.42, -cPos * 0.6);
  g.add(dome, snowDrop1, snowDrop2);

  // Gold finial star on dome tip
  const tipStar = mesh(new THREE.OctahedronGeometry(0.36, 0), starMat, 0, roofBaseY + 2.05, 0);
  tipStar.scale.set(1, 1.35, 0.7);
  g.add(tipStar);

  if (isXmas) {
    const ribbon = mesh(new THREE.TorusGeometry(w * 0.52, 0.08, 6, 16), glowMat(0xef4444), 0, roofBaseY + 0.3, 0);
    ribbon.rotation.x = Math.PI / 2;
    g.add(ribbon);
  }

  enableShadows(g);
  return g;
}

/** Giant Sleeping Curled Red Dragon on the Sky Island Cliff (Image 3 signature sculpture!) */
function makeSleepingRedDragon(): THREE.Group {
  const dragon = new THREE.Group();
  const redScale = stdMat(0xd65026, 0.62, 0.12);
  const deepRed = stdMat(0xa93818, 0.68, 0.12);
  const bellyCream = stdMat(0xf3c58c, 0.72, 0.05);
  const hornCream = stdMat(0xf5e6c8, 0.5, 0.1);
  const eyeDark = stdMat(0x1f120e, 0.8);

  // Curled body (big thick arc lying horizontally!)
  const bodyCurve = mesh(new THREE.TorusGeometry(2.5, 1.15, 12, 24, Math.PI * 1.45), redScale, 0, 1.1, 0);
  bodyCurve.rotation.x = Math.PI / 2;
  dragon.add(bodyCurve);

  // Rounded shoulder/back mass for cozy sleeping posture
  const shoulder = mesh(new THREE.SphereGeometry(1.55, 14, 12), redScale, 1.5, 1.35, -1.4);
  shoulder.scale.set(1.2, 0.95, 1.1);
  dragon.add(shoulder);

  // Big dragon head resting peacefully toward arena
  const head = mesh(new THREE.SphereGeometry(1.45, 14, 12), redScale, -2.0, 1.45, 1.1);
  head.scale.set(1.15, 0.95, 1.25);
  const snout = mesh(new THREE.BoxGeometry(1.65, 0.85, 1.5), redScale, -2.0, 1.05, 2.35);
  snout.rotation.x = 0.08;
  const jaw = mesh(new THREE.BoxGeometry(1.45, 0.4, 1.3), bellyCream, -2.0, 0.65, 2.25);
  dragon.add(head, snout, jaw);

  // Sleepy closed eyes
  [-0.62, 0.62].forEach((ex) => {
    const eye = mesh(new THREE.BoxGeometry(0.45, 0.08, 0.12), eyeDark, -2.0 + ex, 1.45, 2.15);
    eye.rotation.z = ex > 0 ? -0.18 : 0.18;
    dragon.add(eye);
  });

  // Iconic Huge Curved Horns sweeping up & back (Image 3 exact!)
  const hornGeo = new THREE.ConeGeometry(0.42, 2.9, 10);
  [-0.78, 0.78].forEach((hx) => {
    const horn = mesh(hornGeo, hornCream, -2.0 + hx, 2.85, 0.35);
    horn.rotation.set(-0.95, 0, hx > 0 ? -0.24 : 0.24);
    dragon.add(horn);
  });
  // Snout nose horns (smaller pair)
  [-0.45, 0.45].forEach((hx) => {
    const smallHorn = mesh(new THREE.ConeGeometry(0.2, 0.9, 8), hornCream, -2.0 + hx, 1.85, 2.5);
    smallHorn.rotation.x = 0.3;
    dragon.add(smallHorn);
  });

  // Folded tall wings with terracotta membranes (Image 3's big upright dragon wings!)
  [-1, 1].forEach((side) => {
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.lineTo(side * 1.2, 3.9);
    wingShape.lineTo(side * 2.3, 3.1);
    wingShape.lineTo(side * 2.1, 1.2);
    wingShape.closePath();
    const wGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.28, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 1 });
    const wing = mesh(wGeo, deepRed, 0.8 + side * 0.6, 1.2, -1.2);
    wing.rotation.set(-0.25, side * 0.45, side * -0.18);
    dragon.add(wing);
  });

  // Golden Dragon Egg Nest tucked inside curl!
  const nest = mesh(new THREE.CylinderGeometry(1.05, 1.2, 0.35, 12), stdMat(0x6c4b2c, 0.95), -0.2, 0.2, 0.25);
  dragon.add(nest);
  const eggMat = stdMat(0xffc93c, 0.28, 0.5, 0xf59e0b, 0.3);
  [
    [-0.45, 0.62, 0.2],
    [0.35, 0.66, 0.4],
    [0.05, 0.72, -0.25],
  ].forEach(([ex, ey, ez]) => {
    const egg = mesh(new THREE.SphereGeometry(0.42, 12, 10), eggMat, ex, ey, ez);
    egg.scale.set(1, 1.32, 1);
    dragon.add(egg);
  });

  enableShadows(dragon);
  return dragon;
}

function makeMossyRockColumn(radius: number, height: number): THREE.Group {
  const g = new THREE.Group();
  const rockMat = stdMat(0x847397, 0.82, 0.05);
  const rockDarkMat = stdMat(0x6d5d82, 0.85);
  const mossMat = stdMat(0xa4d447, 0.78, 0.02);
  const vineMat = stdMat(0x55992e, 0.85);

  const body = mesh(new THREE.CylinderGeometry(radius, radius * 0.82, height, 6), rockMat, 0, -height * 0.5, 0);
  const midBand = mesh(new THREE.CylinderGeometry(radius * 0.96, radius * 0.95, height * 0.3, 6), rockDarkMat, 0, -height * 0.42, 0);
  const cap = mesh(new THREE.CylinderGeometry(radius * 1.08, radius * 1.02, 0.42, 6), mossMat, 0, 0.12, 0);
  g.add(body, midBand, cap);

  // Hanging vines trailing down from moss cap
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.random();
    const len = 1.4 + Math.random() * 2.5;
    const vine = mesh(new THREE.BoxGeometry(0.12, len, 0.12), vineMat, Math.cos(a) * radius * 0.98, -len * 0.5, Math.sin(a) * radius * 0.98);
    vine.userData.noShadow = true;
    g.add(vine);
  }
  enableShadows(g);
  return g;
}

function makeFluffyCloud(scale: number): THREE.Group {
  const g = new THREE.Group();
  const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, depthWrite: false });
  const parts = [
    [0, 0, 0, 1.5],
    [-1.2, -0.2, 0.2, 1.05],
    [1.3, -0.1, -0.1, 1.2],
    [0.4, 0.6, 0.1, 1.1],
  ];
  parts.forEach(([x, y, z, r]) => {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), m);
    puff.position.set(x, y, z);
    puff.userData.noShadow = true;
    g.add(puff);
  });
  g.scale.setScalar(scale);
  return g;
}

/**
 * Builds the complete 3D arena surround matching the exact reference art styles:
 * - normal: Image 2 Classic Clash Royale grass arena (wooden fences, grey rocks, rounded lush trees, wooden bridges)
 * - winter: Image 1 Royal Snow Palace (puffy snow walls, gold star colonnades, snow pavilions, mint ice crystals, teal frosty pines)
 * - christmas: Image 1 Royal Snow Palace + festive Christmas trees, lights, ornaments & gifts
 * - dragon: Image 3 Dragon Sky Island (mossy lavender columns, hanging vines, 4 sky waterfalls, sleeping red dragon, floating clouds)
 */
export function buildArenaEnvironment(
  mapGroup: THREE.Group,
  mapId: MapId,
  floorTex: THREE.Texture,
  liquidTex: THREE.Texture,
  bridgeTex: THREE.Texture
): ArenaVisualHandles {
  const def = MAPS[mapId];
  const handles: ArenaVisualHandles = {
    animatedFlags: [],
    animatedTorchFlames: [],
    animatedClouds: [],
    breathingDragons: [],
  };

  const isSnowPalace = def.style === 'snow_palace' || def.style === 'xmas_palace';
  const isDragonSky = def.style === 'dragon_island';
  const isClassic = def.style === 'classic_green';
  const isXmas = mapId === 'christmas';

  // 1. Ground / Surround Backdrop (what steep camera sees outside arena bounds!)
  const surroundColor =
    def.style === 'classic_green'
      ? 0x86cc46
      : def.style === 'blossom'
      ? 0x86cf52
      : isSnowPalace
      ? 0xeef5fc
      : isDragonSky
      ? 0x56c2ff
      : def.style === 'summer_beach'
      ? 0xecd086
      : def.style === 'desert_dirt'
      ? 0xc3935b
      : def.style === 'nowruz_fest'
      ? 0x4ea857
      : def.style === 'volcano'
      ? 0x23181f
      : 0x0c1735;

  const surroundY = isDragonSky ? -18 : -0.22;
  const groundPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(160, 190),
    stdMat(surroundColor, 0.92, 0.02)
  );
  groundPlane.rotation.x = -Math.PI / 2;
  groundPlane.position.y = surroundY;
  groundPlane.receiveShadow = !isDragonSky;
  groundPlane.userData.noShadow = true;
  mapGroup.add(groundPlane);

  // Island Body Underneath Arena Floor
  const islandCore = mesh(
    new THREE.BoxGeometry(ARENA.WIDTH + 0.4, isDragonSky ? 4.5 : 3.6, ARENA.LENGTH + 0.4),
    stdMat(def.cliffHex, 0.88, 0.04),
    0,
    isDragonSky ? -2.3 : -1.85,
    0
  );
  mapGroup.add(islandCore);

  // Main Arena Floor (custom crisp tiled texture per map!)
  const floorMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(ARENA.WIDTH, ARENA.LENGTH),
    new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: def.style === 'volcano' ? 0.65 : def.style === 'neon_night' ? 0.48 : 0.84,
      metalness: def.style === 'neon_night' ? 0.3 : 0.04,
    })
  );
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = 0.01;
  floorMesh.receiveShadow = true;
  floorMesh.userData.noShadow = true;
  mapGroup.add(floorMesh);

  // Liquid River / Ice Stream / Lava Strip
  const liquidColorEmissive =
    mapId === 'pro'
      ? 0xff4500
      : mapId === 'cyber'
      ? 0x0891b2
      : mapId === 'winter' || mapId === 'christmas'
      ? 0x2dd4bf
      : mapId === 'dragon'
      ? 0x06b6d4
      : 0x0ea5e9;
  const liquidMat = new THREE.MeshStandardMaterial({
    map: liquidTex,
    roughness: 0.18,
    metalness: 0.18,
    emissive: liquidColorEmissive,
    emissiveIntensity: mapId === 'pro' || mapId === 'cyber' ? 1.0 : 0.34,
  });
  const riverSpanZ = mapId === 'normal' ? ARENA.RIVER_HALF_W * 1.92 : ARENA.RIVER_HALF_W * 1.96;
  const liquidMesh = new THREE.Mesh(new THREE.PlaneGeometry(ARENA.WIDTH, riverSpanZ), liquidMat);
  liquidMesh.rotation.x = -Math.PI / 2;
  liquidMesh.position.y = 0.045;
  liquidMesh.receiveShadow = true;
  liquidMesh.userData.noShadow = true;
  mapGroup.add(liquidMesh);

  // 2. Perimeter Walls / Snow Parapets / Fences!
  if (isSnowPalace) {
    // Image 1 exact thick PUFFY WHITE SNOW parapet walls (bright pure snow!)
    const snowWallMat = stdMat(0xffffff, 0.72, 0.0, 0xeaf3ff, 0.32);
    const snowWallUnder = stdMat(0xf1f7ff, 0.8, 0.0, 0xdbeafe, 0.2);

    const makeSnowWallSeg = (w: number, d: number, x: number, z: number) => {
      const grp = new THREE.Group();
      grp.position.set(x, 0, z);
      grp.add(mesh(new THREE.BoxGeometry(w, 0.85, d), snowWallUnder, 0, 0.42, 0));
      const cap = mesh(new THREE.BoxGeometry(w + 0.18, 0.42, d + 0.18), snowWallMat, 0, 1.02, 0);
      grp.add(cap);
      mapGroup.add(grp);
    };

    makeSnowWallSeg(1.15, ARENA.LENGTH + 1.6, -ARENA.HALF_W - 0.45, 0);
    makeSnowWallSeg(1.15, ARENA.LENGTH + 1.6, ARENA.HALF_W + 0.45, 0);
    makeSnowWallSeg(ARENA.WIDTH + 2.1, 1.2, 0, -ARENA.HALF_L - 0.45);
    makeSnowWallSeg(ARENA.WIDTH + 2.1, 1.2, 0, ARENA.HALF_L + 0.45);

    // Big soft rounded white snow corner pillows!
    const corners = [
      [-ARENA.HALF_W - 0.45, -ARENA.HALF_L - 0.45],
      [ARENA.HALF_W + 0.45, -ARENA.HALF_L - 0.45],
      [-ARENA.HALF_W - 0.45, ARENA.HALF_L + 0.45],
      [ARENA.HALF_W + 0.45, ARENA.HALF_L + 0.45],
    ];
    corners.forEach(([cx, cz]) => {
      const puff = mesh(new THREE.SphereGeometry(1.12, 14, 10), snowWallMat, cx, 0.85, cz);
      puff.scale.set(1.15, 0.85, 1.15);
      mapGroup.add(puff);
    });
  } else if (isClassic) {
    // Image 2 exact low wooden rail fences at top & bottom + grey stone blocks on side edges!
    const topFenceL = makeWoodenFence(6.0);
    topFenceL.position.set(-5.8, 0, -ARENA.HALF_L + 0.3);
    const topFenceR = makeWoodenFence(6.0);
    topFenceR.position.set(5.8, 0, -ARENA.HALF_L + 0.3);
    const botFenceL = makeWoodenFence(6.0);
    botFenceL.position.set(-5.8, 0, ARENA.HALF_L - 0.3);
    const botFenceR = makeWoodenFence(6.0);
    botFenceR.position.set(5.8, 0, ARENA.HALF_L - 0.3);
    mapGroup.add(topFenceL, topFenceR, botFenceL, botFenceR);

    // Grey low stone blocks bordering left & right perimeter (Image 2 exact look!)
    for (const side of [-1, 1]) {
      for (let z = -13.2; z <= 13.2; z += 2.65) {
        if (Math.abs(z) < ARENA.RIVER_HALF_W + 1.1) continue;
        const block = mesh(
          new THREE.BoxGeometry(0.78, 0.85, 1.35),
          stdMat(0x9aa5b1, 0.76),
          side * (ARENA.HALF_W + 0.22),
          0.42,
          z
        );
        mapGroup.add(block);
      }
    }
  } else if (isDragonSky) {
    // Cream sandstone low rim (Image 3)
    const rimMat = stdMat(0xecd4ab, 0.72);
    mapGroup.add(mesh(new THREE.BoxGeometry(0.6, 0.52, ARENA.LENGTH), rimMat, -ARENA.HALF_W - 0.15, 0.26, 0));
    mapGroup.add(mesh(new THREE.BoxGeometry(0.6, 0.52, ARENA.LENGTH), rimMat, ARENA.HALF_W + 0.15, 0.26, 0));
    mapGroup.add(mesh(new THREE.BoxGeometry(ARENA.WIDTH, 0.52, 0.6), rimMat, 0, 0.26, -ARENA.HALF_L - 0.15));
    mapGroup.add(mesh(new THREE.BoxGeometry(ARENA.WIDTH, 0.52, 0.6), rimMat, 0, 0.26, ARENA.HALF_L + 0.15));
  } else {
    const wallMat = new THREE.MeshStandardMaterial({ color: def.wallHex, roughness: 0.7, metalness: 0.15 });
    mapGroup.add(mesh(new THREE.BoxGeometry(0.85, 0.95, ARENA.LENGTH + 1.5), wallMat, -ARENA.HALF_W - 0.4, 0.42, 0));
    mapGroup.add(mesh(new THREE.BoxGeometry(0.85, 0.95, ARENA.LENGTH + 1.5), wallMat, ARENA.HALF_W + 0.4, 0.42, 0));
    mapGroup.add(mesh(new THREE.BoxGeometry(ARENA.WIDTH + 1.6, 0.95, 0.85), wallMat, 0, 0.42, -ARENA.HALF_L - 0.4));
    mapGroup.add(mesh(new THREE.BoxGeometry(ARENA.WIDTH + 1.6, 0.95, 0.85), wallMat, 0, 0.42, ARENA.HALF_L + 0.4));
  }

  // 3. Bridges (2 or 3 depending on map definition!)
  const bridgeSpecs = def.threeBridges
    ? [
        { x: ARENA.BRIDGE_LEFT_X, w: ARENA.BRIDGE_WIDTH },
        { x: ARENA.BRIDGE_CENTER_X, w: ARENA.CENTER_BRIDGE_WIDTH },
        { x: ARENA.BRIDGE_RIGHT_X, w: ARENA.BRIDGE_WIDTH },
      ]
    : [
        { x: ARENA.BRIDGE_LEFT_X, w: ARENA.BRIDGE_WIDTH },
        { x: ARENA.BRIDGE_RIGHT_X, w: ARENA.BRIDGE_WIDTH },
      ];

  const isStoneBridge = isSnowPalace || isDragonSky;
  const bridgeMat = new THREE.MeshStandardMaterial({
    map: bridgeTex,
    roughness: 0.75,
    metalness: mapId === 'pro' || mapId === 'cyber' ? 0.45 : 0.04,
  });

  bridgeSpecs.forEach(({ x: bx, w: bw }) => {
    const bwActual = isStoneBridge || isClassic ? 2.6 : bw + 0.15;
    const bridgeLen = ARENA.RIVER_HALF_W * 2.95;

    const deck = mesh(new THREE.BoxGeometry(bwActual, 0.28, bridgeLen), bridgeMat, bx, 0.14, 0);
    mapGroup.add(deck);

    if (isStoneBridge) {
      // Image 1 exact chunky square stone block piers flanking each bridge end!
      const stoneBlockMat = stdMat(mapId === 'dragon' ? 0xe3cba0 : 0x9a8c7e, 0.78);
      for (const end of [-1, 1]) {
        for (const side of [-1, 1]) {
          const pier = mesh(
            new THREE.BoxGeometry(0.62, 1.05, 0.95),
            stoneBlockMat,
            bx + side * (bwActual * 0.5 + 0.2),
            0.52,
            end * (bridgeLen * 0.5 - 0.45)
          );
          const pierCap = mesh(
            new THREE.BoxGeometry(0.72, 0.2, 1.05),
            isSnowPalace ? stdMat(0xf6faff, 0.85) : stoneBlockMat,
            pier.position.x,
            1.12,
            pier.position.z
          );
          mapGroup.add(pier, pierCap);
        }
      }
    } else if (isClassic) {
      // Thin wooden side rails (low & clean like Image 2!)
      const railWood = stdMat(0x8f5d2e, 0.8);
      for (const side of [-1, 1]) {
        const rail = mesh(
          new THREE.BoxGeometry(0.14, 0.16, bridgeLen * 0.96),
          railWood,
          bx + side * (bwActual * 0.5 - 0.08),
          0.44,
          0
        );
        mapGroup.add(rail);
      }
    } else {
      // Subtle colored rails for other maps
      const railMat = stdMat(def.badgeColor, 0.45, 0.4, def.badgeColor, 0.3);
      for (const side of [-1, 1]) {
        mapGroup.add(
          mesh(
            new THREE.BoxGeometry(0.16, 0.38, bridgeLen * 0.95),
            railMat,
            bx + side * (bwActual * 0.5 - 0.1),
            0.46,
            0
          )
        );
      }
    }
  });

  // 4. Outer Scenery & Iconic Landmark Architecture per Reference Map!
  if (isSnowPalace) {
    // --- Image 1 Royal Snow Palace Surroundings ---
    const isX = isXmas;
    // Grand Royal Golden Colonnades at North & South ends (positioned cleanly outside HP bars & deck!)
    const northArch = makeRoyalSnowColonnade(16.2, isX, true);
    northArch.scale.set(1, 0.86, 1);
    northArch.position.set(0, -0.3, -17.6);
    const southArch = makeRoyalSnowColonnade(16.2, isX, false);
    southArch.scale.set(1, 0.86, 1);
    southArch.position.set(0, -0.3, 22.6);
    mapGroup.add(northArch, southArch);

    // 4 Royal Side Watch Pavilions (2 tall high on sides + 2 medium lower down — Image 1 exact!)
    const pavPos: Array<[number, number, boolean]> = [
      [-10.6, -7.4, false],
      [10.6, -7.4, true],
      [-10.6, 8.6, true],
      [10.6, 8.6, false],
    ];
    pavPos.forEach(([px, pz, tall]) => {
      const pav = makeSnowPavilion(tall, isX);
      pav.position.set(px, 0, pz);
      mapGroup.add(pav);
    });

    // Teal-slate frosty conical trees around outer edges + grey rocks with snow caps!
    const rockSnowMat = stdMat(0xf6fbff, 0.85);
    const treeSpots: Array<[number, number, number]> = [
      [-12.8, -13.5, 1.0], [-13.4, -4.2, 1.15], [-12.9, 1.8, 0.95], [-13.2, 13.8, 1.1],
      [12.8, -13.5, 1.1], [13.3, -3.4, 1.0], [12.9, 3.0, 1.15], [13.2, 14.0, 1.05],
      [-14.2, -10.2, 1.25], [14.2, -10.8, 1.2], [-14.4, 5.6, 1.15], [14.3, 12.0, 1.2],
      [-6.5, -21.2, 1.2], [6.5, -21.2, 1.2], [-6.8, 21.4, 1.15], [6.8, 21.4, 1.25],
    ];
    treeSpots.forEach(([tx, tz, s], i) => {
      const t = makeChunkyTree(i % 2 === 0 ? 0x4d757c : 0x638f96, i % 2 === 0 ? 0x3d6068 : 0x517b82, s, true);
      t.position.set(tx, 0.15, tz);
      mapGroup.add(t);
    });

    const rockSpots = [
      [-11.8, -12.5, 1.2], [11.9, -12.2, 1.1], [-12.2, 11.8, 1.3], [12.1, 11.5, 1.25],
      [-13.8, -1.5, 1.1], [13.8, 0.8, 1.15], [-10.8, -14.5, 1.0], [10.8, 14.5, 1.0],
    ];
    rockSpots.forEach(([rx, rz, rs]) => {
      const r = makeRock(0x79889e, rs);
      r.position.set(rx, 0, rz);
      const cap = mesh(new THREE.SphereGeometry(rs * 0.78, 10, 8), rockSnowMat, rx, rs * 0.52, rz);
      cap.scale.set(1.18, 0.5, 1.05);
      mapGroup.add(r, cap);
    });

    // Mint-crystal ice spikes along river edges (Image 1 signature mint crystal banks!)
    const mintIce = new THREE.MeshStandardMaterial({
      color: 0x6ff2df,
      roughness: 0.22,
      metalness: 0.18,
      emissive: 0x2dd4bf,
      emissiveIntensity: 0.45,
    });
    for (let x = -8.2; x <= 8.2; x += 1.05) {
      if (Math.abs(x - ARENA.BRIDGE_LEFT_X) < 1.6 || Math.abs(x - ARENA.BRIDGE_RIGHT_X) < 1.6) continue;
      for (const side of [-1, 1]) {
        const iceShard = mesh(
          new THREE.ConeGeometry(0.32, 1.35 + Math.random() * 0.45, 4),
          mintIce,
          x,
          0.28,
          side * 1.72
        );
        iceShard.rotation.z = side * -1.15;
        iceShard.rotation.y = x;
        mapGroup.add(iceShard);
      }
    }

    if (isX) {
      // Christmas trees with ornaments & gifts around Snow Palace!
      const pineMat = stdMat(0x15803d, 0.75);
      const starMat = stdMat(0xfacc15, 0.3, 0.6, 0xf59e0b, 0.5);
      const ornamentColors = [0xef4444, 0xfbbf24, 0x3b82f6, 0xf472b6];
      const xTrees: Array<[number, number]> = [
        [-12.3, -10.6], [12.3, -9.4], [-12.4, 12.8], [12.4, 12.4], [-8.5, 17.2], [8.5, 17.2],
      ];
      xTrees.forEach(([tx, tz], ti) => {
        const tr = new THREE.Group();
        tr.position.set(tx, 0.1, tz);
        tr.add(mesh(new THREE.CylinderGeometry(0.2, 0.26, 1.0, 7), stdMat(0x5c3a21), 0, 0.5, 0));
        tr.add(mesh(new THREE.ConeGeometry(1.25, 2.0, 8), pineMat, 0, 1.75, 0));
        tr.add(mesh(new THREE.ConeGeometry(0.92, 1.6, 8), pineMat, 0, 2.85, 0));
        const st = mesh(new THREE.OctahedronGeometry(0.3, 0), starMat, 0, 3.95, 0);
        st.userData.noShadow = true;
        tr.add(st);
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2 + ti;
          const orn = mesh(
            new THREE.SphereGeometry(0.16, 8, 8),
            glowMat(ornamentColors[(k + ti) % ornamentColors.length])
          );
          orn.position.set(Math.cos(a) * 0.78, 1.5 + (k % 2) * 0.85, Math.sin(a) * 0.78);
          orn.userData.noShadow = true;
          tr.add(orn);
        }
        enableShadows(tr);
        mapGroup.add(tr);
      });
      // Gift boxes near corners
      [
        [-10.9, -12.0, 0xdc2626],
        [-11.7, -11.2, 0x16a34a],
        [10.9, 12.0, 0x16a34a],
        [11.8, 11.1, 0xdc2626],
        [-10.8, 13.6, 0x2563eb],
        [10.8, -13.6, 0xdc2626],
      ].forEach(([gx, gz, gc]) => {
        const gift = mesh(new THREE.BoxGeometry(0.9, 0.8, 0.9), stdMat(gc as number, 0.5), gx as number, 0.4, gz as number);
        const rib = mesh(new THREE.BoxGeometry(0.96, 0.85, 0.18), stdMat(0xfacc15, 0.4, 0.4), gx as number, 0.4, gz as number);
        mapGroup.add(gift, rib);
      });
    }
  } else if (isDragonSky) {
    // --- Image 3 Floating Dragon Sky Island! ---
    // Mossy purple-grey rock columns hanging down around the entire perimeter!
    const colPositions: Array<[number, number, number, number]> = [];
    for (let z = -15; z <= 15; z += 2.6) {
      colPositions.push([-9.8, z, 1.45 + (Math.abs(z) % 3) * 0.25, 7 + (Math.abs(z * 7) % 6)]);
      colPositions.push([9.8, z, 1.45 + (Math.abs(z + 1) % 3) * 0.25, 7 + (Math.abs(z * 5) % 6)]);
    }
    for (let x = -8.5; x <= 8.5; x += 2.5) {
      colPositions.push([x, -16.0, 1.5, 8 + (Math.abs(x * 3) % 5)]);
      colPositions.push([x, 16.0, 1.5, 7 + (Math.abs(x * 2) % 6)]);
    }
    // Extra wide outer flanking columns & tall mossy pillars rising up like Image 3!
    const tallOuterPillars: Array<[number, number, number, number, number]> = [
      // [x, z, radius, heightAboveGround, columnTotalDepth]
      [-12.2, -13.2, 1.8, 6.5, 16],
      [-12.6, -4.0, 1.5, 4.2, 15],
      [-12.4, 5.6, 1.6, 5.2, 14],
      [-12.0, 13.8, 1.7, 3.5, 15],
      [12.3, -12.5, 1.7, 4.0, 15],
      [12.5, 3.2, 1.6, 3.2, 14],
      [-5.5, -19.4, 1.8, 8.2, 18],
      [0.8, -20.6, 1.5, 6.4, 17],
      [-5.5, 19.6, 1.9, 3.6, 16],
      [4.8, 20.4, 1.6, 4.5, 16],
    ];

    colPositions.forEach(([cx, cz, cr, ch]) => {
      const col = makeMossyRockColumn(cr, ch);
      col.position.set(cx, -0.05, cz);
      mapGroup.add(col);
    });
    tallOuterPillars.forEach(([px, pz, pr, topH, depth]) => {
      const col = makeMossyRockColumn(pr, depth);
      col.position.set(px, topH, pz);
      mapGroup.add(col);
    });

    // 4 Waterfalls pouring off the floating island edges into the open sky!
    const waterfallMat = new THREE.MeshBasicMaterial({
      color: 0x4ce0ff,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const foamMat = new THREE.MeshBasicMaterial({ color: 0xe0fbff, transparent: true, opacity: 0.85, depthWrite: false });

    const falls: Array<{ x: number; z: number; rotY: number; w: number; yTop: number }> = [
      { x: 0, z: 16.35, rotY: 0, w: 2.4, yTop: 0.3 },
      { x: 0, z: -16.35, rotY: Math.PI, w: 2.4, yTop: 0.3 },
      { x: -9.85, z: 0, rotY: -Math.PI / 2, w: 2.2, yTop: 0.2 },
      { x: 9.85, z: 0, rotY: Math.PI / 2, w: 2.2, yTop: 0.2 },
      { x: -10.9, z: -8.5, rotY: -Math.PI / 2, w: 1.8, yTop: 6.2 },
    ];
    falls.forEach((f) => {
      const dropH = f.yTop + 15.5;
      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(f.w, dropH), waterfallMat);
      sheet.position.set(f.x, f.yTop - dropH * 0.5, f.z);
      sheet.rotation.y = f.rotY;
      sheet.userData.noShadow = true;
      const crest = new THREE.Mesh(new THREE.BoxGeometry(f.w, 0.28, 0.5), foamMat);
      crest.position.set(f.x, f.yTop - 0.05, f.z);
      crest.rotation.y = f.rotY;
      crest.userData.noShadow = true;
      mapGroup.add(sheet, crest);
    });

    // GIANT SLEEPING RED DRAGON curled on the North-East Cliff (Image 3 centerpiece!)
    const dragon = makeSleepingRedDragon();
    dragon.position.set(7.8, 0.5, -17.6);
    dragon.rotation.y = 0.38;
    dragon.scale.setScalar(1.08);
    dragon.userData.baseScaleY = dragon.scale.y;
    mapGroup.add(dragon);
    handles.breathingDragons.push(dragon);

    // Small golden sleeping dragon statue on west floating pillar (Image 3 gold dragon detail!)
    const goldStatue = mesh(
      new THREE.DodecahedronGeometry(1.15, 1),
      stdMat(0xe3ad38, 0.35, 0.75, 0xf59e0b, 0.2),
      -12.3,
      7.2,
      -14.2
    );
    goldStatue.scale.set(1.15, 0.95, 1.1);
    mapGroup.add(goldStatue);

    // Royal Team Banners & Golden Trumpets on side mossy ledges (Image 3 banners & trumpets!)
    for (const side of [-1, 1]) {
      for (const zz of [-4.5, 3.5]) {
        const bannerGroup = new THREE.Group();
        bannerGroup.position.set(side * 11.3, 0.5, zz);
        const pole = mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.6, 7), stdMat(0xe6c77a, 0.5, 0.4), 0, 1.8, 0);
        const cloth = mesh(
          new THREE.BoxGeometry(0.08, 1.9, 1.05),
          stdMat(side > 0 ? 0xdc2626 : 0x2563eb, 0.55),
          0,
          2.2,
          side * 0.52
        );
        bannerGroup.add(pole, cloth);

        // Big Golden Trumpet horn projecting sideways!
        const horn = mesh(new THREE.ConeGeometry(0.48, 1.6, 10), stdMat(0xf5bd2f, 0.25, 0.85), side * 0.4, 1.15, 0);
        horn.rotation.z = side * -Math.PI * 0.38;
        bannerGroup.add(horn);
        mapGroup.add(bannerGroup);
      }
    }

    // Sky Egg Shrine on South Cliff (Image 3 bottom stone fountain with golden egg!)
    const shrine = new THREE.Group();
    shrine.position.set(0, 1.2, 19.5);
    const basin = mesh(new THREE.CylinderGeometry(1.55, 1.8, 0.55, 10), stdMat(0xecd3a7, 0.65), 0, 0, 0);
    const waterTop = mesh(new THREE.CylinderGeometry(1.28, 1.28, 0.08, 12), glowMat(0x38e2ff, 0.9), 0, 0.3, 0);
    const bigEgg = mesh(new THREE.SphereGeometry(0.56, 12, 10), stdMat(0xf5b82e, 0.3, 0.55), 0, 0.95, 0);
    bigEgg.scale.set(1, 1.3, 1);
    shrine.add(basin, waterTop, bigEgg);
    mapGroup.add(shrine);

    // Fluffy Sky Clouds below & around the floating island (Image 3 bright sky & clouds!)
    const cloudCoords: Array<[number, number, number, number]> = [
      [-18, -7, -14, 2.2], [19, -8, -10, 2.5], [-20, -9, 8, 2.4], [20, -8, 12, 2.1],
      [-6, -11, -24, 2.8], [11, -12, 24, 2.6], [-14, -13, 22, 2.4], [22, -6, -22, 2.3],
      [-24, -5, -2, 2.0], [25, -10, 1, 2.2], [0, -14, -28, 3.0], [-3, -14, 29, 2.8],
    ];
    cloudCoords.forEach(([cx, cy, cz, sc], i) => {
      const cl = makeFluffyCloud(sc);
      cl.position.set(cx, cy, cz);
      mapGroup.add(cl);
      handles.animatedClouds.push({ mesh: cl, speed: 0.35 + (i % 3) * 0.2 });
    });
  } else {
    // --- Other Maps (Classic Green Image 2 / Summer / Desert / Spring / Nowruz / Volcano / Neon) ---
    const treePalette: Record<string, [number, number, number]> = {
      classic_green: [0x75c83e, 0x58ab2c, 0x8ed655],
      blossom: [0xf48fb1, 0xf7b5ca, 0xec689c],
      summer_beach: [0x2ec25a, 0x22a348, 0x43d670],
      desert_dirt: [0x4f9c40, 0x3b7c2f, 0x66b553],
      nowruz_fest: [0x38b24e, 0x28a03f, 0x54cb68],
      volcano: [0x33222a, 0x24161e, 0x462b35],
      neon_night: [0x14305c, 0x1c417c, 0x1f265a],
    };
    const pal = treePalette[mapId] ?? treePalette.classic_green;
    const isPalm = mapId === 'summer';

    const sideSpots: Array<[number, number, number]> = [];
    for (let z = -13.5; z <= 13.5; z += 2.85) {
      sideSpots.push([-10.7 - (Math.abs(z) % 2) * 0.8, z, 0.95 + (Math.abs(z) % 3) * 0.15]);
      sideSpots.push([10.7 + (Math.abs(z) % 2) * 0.8, z + 0.6, 0.95 + (Math.abs(z + 1) % 3) * 0.15]);
      sideSpots.push([-13.2, z * 1.1, 1.15]);
      sideSpots.push([13.2, z * 1.08, 1.15]);
    }
    for (let x = -12; x <= 12; x += 2.6) {
      if (Math.abs(x) < 3.2) continue;
      sideSpots.push([x, -16.6 - (Math.abs(x) % 2) * 0.8, 1.05]);
      sideSpots.push([x + 0.7, 16.6 + (Math.abs(x) % 2) * 0.8, 1.05]);
    }

    sideSpots.forEach(([tx, tz, s]) => {
      if (isPalm) {
        // Curved Palm Tree
        const palm = new THREE.Group();
        palm.position.set(tx, 0, tz);
        palm.scale.setScalar(s * 1.1);
        const trunk = mesh(new THREE.CylinderGeometry(0.15, 0.26, 2.8, 7), stdMat(0x8e5c33, 0.85), 0, 1.4, 0);
        trunk.rotation.z = tx > 0 ? 0.14 : -0.14;
        palm.add(trunk);
        for (let f = 0; f < 5; f++) {
          const a = (f / 5) * Math.PI * 2;
          const leaf = mesh(new THREE.BoxGeometry(0.45, 0.09, 1.65), stdMat(0x2ec25a, 0.75), Math.sin(a) * 0.75, 2.85, Math.cos(a) * 0.75);
          leaf.rotation.y = a;
          leaf.rotation.x = 0.38;
          palm.add(leaf);
        }
        enableShadows(palm);
        mapGroup.add(palm);
      } else if (mapId === 'desert' && Math.random() > 0.5) {
        // Desert cactus
        const cactusMat = stdMat(0x4d9e3f, 0.8);
        const c = new THREE.Group();
        c.position.set(tx, 0, tz);
        c.scale.setScalar(s);
        c.add(mesh(new THREE.CylinderGeometry(0.28, 0.3, 2.4, 8), cactusMat, 0, 1.2, 0));
        c.add(mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.95, 8), cactusMat, 0.42, 1.45, 0));
        mapGroup.add(c);
      } else {
        const t = makeChunkyTree(pal[0], pal[1], s, false);
        t.position.set(tx, 0, tz);
        mapGroup.add(t);
      }
    });

    // River-end rock boulders cleanly OUTSIDE perimeter blocks (Image 2 tidy placement!)
    for (const side of [-1, 1]) {
      const rock = makeRock(0xa8b2bd, 0.68);
      rock.position.set(side * (ARENA.HALF_W + 1.95), 0, -2.6);
      const rock2 = makeRock(0xa8b2bd, 0.68);
      rock2.position.set(side * (ARENA.HALF_W + 1.95), 0, 2.6);
      mapGroup.add(rock, rock2);
    }

    if (mapId === 'nowruz') {
      // Golden Nowruz Lantern Pillars & Sabzeh Planters outside!
      const goldM = stdMat(0xf5b82e, 0.3, 0.8);
      const glowLamp = glowMat(0xfef08a);
      [
        [-11.4, -10.5], [11.4, -10.5], [-11.4, 10.5], [11.4, 10.5],
        [-7.5, -17.5], [7.5, -17.5], [-7.5, 17.5], [7.5, 17.5],
      ].forEach(([lx, lz]) => {
        const p = new THREE.Group();
        p.position.set(lx, 0, lz);
        p.add(mesh(new THREE.CylinderGeometry(0.12, 0.2, 2.3, 8), goldM, 0, 1.15, 0));
        const lamp = mesh(new THREE.OctahedronGeometry(0.36, 0), glowLamp, 0, 2.55, 0);
        lamp.userData.noShadow = true;
        p.add(lamp);
        mapGroup.add(p);
      });
      // Sabzeh planters flanking King Citadels outside fences
      for (const sz of [-13.4, 13.4]) {
        for (const sx of [-3.3, 3.3]) {
          const pot = mesh(new THREE.CylinderGeometry(0.65, 0.5, 0.38, 10), goldM, sx, 0.19, sz);
          const sprout = mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.5, 10), stdMat(0x22c55e, 0.7), sx, 0.56, sz);
          mapGroup.add(pot, sprout);
        }
      }
    }

    if (mapId === 'pro') {
      // Lava glow falls & obsidian spires
      for (const side of [-1, 1]) {
        const fall = new THREE.Mesh(
          new THREE.PlaneGeometry(2.4, 8),
          glowMat(0xff6a00, 0.8)
        );
        fall.position.set(side * 10.3, -3.5, 0);
        fall.rotation.y = side * (Math.PI / 2);
        fall.userData.noShadow = true;
        mapGroup.add(fall);
      }
    }
  }

  // Disable shadow casting on decorative tiny emissive meshes
  mapGroup.traverse((c) => {
    const m = c as THREE.Mesh;
    if (m.isMesh && m.userData.noShadow) {
      m.castShadow = false;
      m.receiveShadow = false;
    }
  });

  return handles;
}
