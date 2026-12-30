import * as THREE from 'three';
import { CardId, Team, UnitKind } from './types';
import { CARDS } from './cards';

export interface SoldierRig {
  root: THREE.Group;
  body: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  weaponPivot: THREE.Group;
  muzzleOffset: THREE.Vector3;
  parachute?: THREE.Group;
  shieldMesh?: THREE.Object3D;
  bombLight?: THREE.Mesh;
  rotaryBarrel?: THREE.Group;
  propellers?: THREE.Object3D[];
  coreGlow?: THREE.Mesh;
  tankTurret?: THREE.Group;
  leftWing?: THREE.Group;
  rightWing?: THREE.Group;
  baseRing: THREE.Mesh;
  hitFlashMaterials: THREE.MeshStandardMaterial[];
}

export interface BunkerRig {
  root: THREE.Group;
  turretHead: THREE.Group;
  radarDish?: THREE.Group;
  flags?: THREE.Object3D[];
  muzzleL: THREE.Vector3;
  muzzleR: THREE.Vector3;
  intactGroup: THREE.Group;
  ruinGroup: THREE.Group;
  shieldRing?: THREE.Mesh;
  hitFlashMaterials: THREE.MeshStandardMaterial[];
}

function getTeamColors(team: Team) {
  if (team === 'player') {
    return {
      primary: 0x2563eb,
      darkArmor: 0x1e3a8a,
      accent: 0x38bdf8,
      visor: 0x00f0ff,
      ring: 0x3b82f6,
    };
  }
  return {
    primary: 0xdc2626,
    darkArmor: 0x7f1d1d,
    accent: 0xfb923c,
    visor: 0xff7b00,
    ring: 0xef4444,
  };
}

function stdMat(
  color: number,
  roughness = 0.45,
  metalness = 0.25,
  emissive = 0x000000,
  emissiveIntensity = 0
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    emissive,
    emissiveIntensity,
  });
}

function enableShadows(obj: THREE.Object3D) {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

export function createSoldierRig(kind: UnitKind, team: Team, withParachute = false): SoldierRig {
  const c = getTeamColors(team);
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const hitFlashMaterials: THREE.MeshStandardMaterial[] = [];
  const trackMat = (m: THREE.MeshStandardMaterial) => {
    hitFlashMaterials.push(m);
    return m;
  };

  // Special Aerial Archetype: Quad-Rotor Kamikaze Bomb Drone!
  if (kind === 'drone_swarm') {
    const armorMat = trackMat(stdMat(c.primary, 0.3, 0.6));
    const darkMat = trackMat(stdMat(0x1e293b, 0.35, 0.78));
    const eyeMat = stdMat(c.visor, 0.1, 0.2, c.visor, 1.5);
    const bombMat = stdMat(0xf97316, 0.2, 0.3, 0xff5500, 1.2);

    const ringGeo = new THREE.RingGeometry(0.32, 0.44, 20);
    const baseRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: c.ring,
        transparent: true,
        opacity: 0.52,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    baseRing.rotation.x = -Math.PI / 2;
    baseRing.position.y = 0.05;
    root.add(baseRing);

    const hull = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 0.64), darkMat);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.48), armorMat);
    canopy.position.y = 0.14;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), eyeMat);
    eye.position.set(0, 0.02, 0.33);
    const charge = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), bombMat);
    charge.position.set(0, -0.2, 0);
    body.add(hull, canopy, eye, charge);

    const propellers: THREE.Object3D[] = [];
    const armOffsets = [
      [-0.45, 0.05, -0.45],
      [0.45, 0.05, -0.45],
      [-0.45, 0.05, 0.45],
      [0.45, 0.05, 0.45],
    ];
    armOffsets.forEach(([ax, ay, az]) => {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.62), darkMat);
      strut.position.set(ax * 0.55, ay, az * 0.55);
      strut.rotation.y = Math.atan2(ax, az);
      const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.12, 8), armorMat);
      motor.position.set(ax, ay + 0.05, az);
      const rotor = new THREE.Group();
      rotor.position.set(ax, ay + 0.14, az);
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.02, 0.06), stdMat(0xe2e8f0, 0.3, 0.6));
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 0.52), stdMat(0xe2e8f0, 0.3, 0.6));
      rotor.add(b1, b2);
      propellers.push(rotor);
      body.add(strut, motor, rotor);
    });

    body.scale.setScalar(1.08);
    enableShadows(body);
    const dummy = new THREE.Group();
    return {
      root,
      body,
      leftLeg: dummy,
      rightLeg: dummy,
      leftArm: dummy,
      rightArm: dummy,
      weaponPivot: dummy,
      muzzleOffset: new THREE.Vector3(0, 0, 0.4),
      bombLight: charge,
      propellers,
      baseRing,
      hitFlashMaterials,
    };
  }

  // Special Armored Tracked Vehicle Archetype: 5D Heavy Railgun Battle Tank!!
  if (kind === 'railgun_tank') {
    const armorMat = trackMat(stdMat(c.primary, 0.3, 0.62));
    const darkMat = trackMat(stdMat(c.darkArmor, 0.45, 0.55));
    const gunmetalMat = trackMat(stdMat(0x1f2937, 0.32, 0.85));
    const steelMat = trackMat(stdMat(0x94a3b8, 0.25, 0.88));
    const goldMat = trackMat(stdMat(0xf59e0b, 0.25, 0.85));
    const railGlowMat = stdMat(c.visor, 0.1, 0.2, c.visor, 1.9);

    const ringGeo = new THREE.RingGeometry(0.95, 1.18, 30);
    const baseRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: c.ring,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    baseRing.rotation.x = -Math.PI / 2;
    baseRing.position.y = 0.05;
    root.add(baseRing);

    // Dual heavy armored tank treads + 6 visible steel roadwheels per side
    [-0.74, 0.74].forEach((tx) => {
      const trackHousing = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.46, 1.92), gunmetalMat);
      trackHousing.position.set(tx, 0.26, 0);
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 1.98), darkMat);
      skirt.position.set(tx, 0.46, 0);
      body.add(trackHousing, skirt);
      for (let w = -0.68; w <= 0.7; w += 0.45) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.41, 10), steelMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(tx, 0.18, w);
        body.add(wheel);
      }
    });

    // Main sloped armored chassis + front reactive glacis + glowing energy strips
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.48, 1.75), armorMat);
    chassis.position.set(0, 0.48, 0);
    const frontSlope = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.28, 0.48), darkMat);
    frontSlope.position.set(0, 0.44, 0.96);
    frontSlope.rotation.x = 0.36;
    const headLightL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.08), railGlowMat);
    headLightL.position.set(-0.36, 0.56, 1.12);
    const headLightR = headLightL.clone();
    headLightR.position.x = 0.36;
    const rearVent = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.2, 0.22), goldMat);
    rearVent.position.set(0, 0.62, -0.88);
    body.add(chassis, frontSlope, headLightL, headLightR, rearVent);

    // Heavy Armored Rotating Railgun Turret!
    const tankTurret = new THREE.Group();
    tankTurret.position.set(0, 0.88, -0.05);
    const turretBody = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.46, 1.18), armorMat);
    const turretCap = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.16, 10), goldMat);
    turretCap.position.set(-0.14, 0.28, -0.18);
    const optic = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.12), railGlowMat);
    optic.position.set(0, 0.06, 0.58);

    // Twin Parallel Electromagnetic Railgun Barrels with glowing accelerator rails!
    [-0.14, 0.14].forEach((bx) => {
      const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.15, 1.65), gunmetalMat);
      barrel.position.set(bx, 0.04, 1.18);
      const railGlow = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 1.56), railGlowMat);
      railGlow.position.set(bx, 0.11, 1.2);
      tankTurret.add(barrel, railGlow);
    });
    const muzzleClamp = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.24, 0.18), steelMat);
    muzzleClamp.position.set(0, 0.04, 1.88);
    tankTurret.add(turretBody, turretCap, optic, muzzleClamp);
    body.add(tankTurret);

    body.scale.setScalar(1.06);
    enableShadows(body);
    const dummy = new THREE.Group();
    return {
      root,
      body,
      leftLeg: dummy,
      rightLeg: dummy,
      leftArm: dummy,
      rightArm: dummy,
      weaponPivot: tankTurret,
      tankTurret,
      muzzleOffset: new THREE.Vector3(0, 0.98, 2.08),
      baseRing,
      hitFlashMaterials,
    };
  }

  // Special Mythic Flying Dragon Archetypes: 5D Inferno Dragon & 5D Storm Dragon!!
  if (kind === 'fire_dragon' || kind === 'storm_dragon') {
    const isStorm = kind === 'storm_dragon';
    const scaleColor = isStorm
      ? team === 'player'
        ? 0x0284c7
        : 0x7c3aed
      : team === 'player'
      ? 0xea580c
      : 0xb91c1c;
    const bellyColor = isStorm ? 0xbae6fd : 0xfbbf24;
    const wingMembrane = isStorm ? 0x38bdf8 : 0xf97316;
    const glowHex = isStorm ? 0x38f9ff : 0xffaa00;

    const dragonScaleMat = trackMat(stdMat(scaleColor, 0.32, 0.45));
    const bellyMat = trackMat(stdMat(bellyColor, 0.35, 0.5));
    const wingMat = trackMat(stdMat(wingMembrane, 0.4, 0.25, glowHex, 0.35));
    wingMat.side = THREE.DoubleSide;
    const hornMat = trackMat(stdMat(0xf59e0b, 0.22, 0.8));
    const eyeMat = stdMat(glowHex, 0.1, 0.2, glowHex, 2.2);

    const ringGeo = new THREE.RingGeometry(0.75, 0.98, 28);
    const baseRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: c.ring,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    baseRing.rotation.x = -Math.PI / 2;
    baseRing.position.y = 0.05;
    root.add(baseRing);

    // Sleek sculpted armored Dragon torso + glowing belly scales
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.62, 1.48), dragonScaleMat);
    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.22, 1.24), bellyMat);
    chestPlate.position.set(0, -0.26, 0.05);
    body.add(torso, chestPlate);

    // Dorsal glowing dragon spine crystals!
    for (let s = -0.5; s <= 0.52; s += 0.34) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 5), hornMat);
      spike.position.set(0, 0.44, s);
      spike.rotation.x = -0.22;
      body.add(spike);
    }

    // Long arched Dragon neck & ferocious horned head with glowing eyes + fiery mouth core!
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.72, 10), dragonScaleMat);
    neck.rotation.x = Math.PI * 0.28;
    neck.position.set(0, 0.38, 0.9);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.44, 0.68), dragonScaleMat);
    head.position.set(0, 0.64, 1.32);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.26, 0.48), dragonScaleMat);
    snout.position.set(0, 0.58, 1.78);
    const jawGlow = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.36), eyeMat);
    jawGlow.position.set(0, 0.46, 1.78);
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), eyeMat);
    eyeL.position.set(-0.22, 0.74, 1.52);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.22;
    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.52, 6), hornMat);
    hornL.position.set(-0.2, 0.98, 1.12);
    hornL.rotation.set(-0.65, 0, 0.28);
    const hornR = hornL.clone();
    hornR.position.x = 0.2;
    hornR.rotation.z = -0.28;
    body.add(neck, head, snout, jawGlow, eyeL, eyeR, hornL, hornR);

    // Tapered spiked Dragon Tail
    const tail1 = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.15, 0.85, 8), dragonScaleMat);
    tail1.rotation.x = Math.PI * 0.46;
    tail1.position.set(0, -0.05, -1.05);
    const tailTip = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.55, 5), hornMat);
    tailTip.rotation.x = -Math.PI * 0.5;
    tailTip.position.set(0, -0.1, -1.65);
    body.add(tail1, tailTip);

    // Wide Articulated Flapping Left & Right Dragon Wings!
    const buildWing = (side: -1 | 1) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.38, 0.24, 0.18);
      const spar = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.1, 0.14), hornMat);
      spar.position.set(side * 0.72, 0.14, 0.12);
      spar.rotation.z = side * 0.18;
      const innerPanel = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.05, 0.92), wingMat);
      innerPanel.position.set(side * 0.68, 0.08, -0.22);
      innerPanel.rotation.z = side * 0.14;
      const outerTip = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.045, 0.66), wingMat);
      outerTip.position.set(side * 1.62, 0.16, -0.12);
      outerTip.rotation.z = side * -0.16;
      outerTip.rotation.y = side * -0.18;
      pivot.add(spar, innerPanel, outerTip);
      return pivot;
    };

    const leftWing = buildWing(-1);
    const rightWing = buildWing(1);
    body.add(leftWing, rightWing);

    body.scale.setScalar(isStorm ? 1.15 : 1.06);
    enableShadows(body);
    const dummy = new THREE.Group();
    return {
      root,
      body,
      leftLeg: dummy,
      rightLeg: dummy,
      leftArm: dummy,
      rightArm: dummy,
      weaponPivot: dummy,
      leftWing,
      rightWing,
      coreGlow: jawGlow,
      muzzleOffset: new THREE.Vector3(0, 0.52, 2.15),
      baseRing,
      hitFlashMaterials,
    };
  }

  // Special Colossal Classic Pro Diamond Golem Archetype!!
  if (kind === 'diamond_golem') {
    const stoneMat = trackMat(stdMat(team === 'player' ? 0x334155 : 0x3f2e3e, 0.55, 0.45));
    const crystalMat = trackMat(stdMat(c.accent, 0.15, 0.5, c.visor, 0.95));
    const coreMat = stdMat(c.visor, 0.1, 0.2, c.visor, 1.9);
    const goldMat = trackMat(stdMat(0xf59e0b, 0.25, 0.8));

    const ringGeo = new THREE.RingGeometry(0.95, 1.2, 28);
    const baseRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: c.ring,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    baseRing.rotation.x = -Math.PI / 2;
    baseRing.position.y = 0.05;
    root.add(baseRing);

    const leftLeg = new THREE.Group();
    const rightLeg = new THREE.Group();
    leftLeg.position.set(-0.42, 0.78, 0);
    rightLeg.position.set(0.42, 0.78, 0);
    const lStump = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.78, 0.56), stoneMat);
    lStump.position.y = -0.39;
    const rStump = lStump.clone();
    leftLeg.add(lStump);
    rightLeg.add(rStump);
    body.add(leftLeg, rightLeg);

    // Massive faceted boulder torso + glowing diamond crystals jutting from shoulders!
    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.88, 0), stoneMat);
    torso.position.set(0, 1.48, 0);
    torso.scale.set(1.18, 1.0, 0.92);
    const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), coreMat);
    chestCore.position.set(0, 1.5, 0.68);
    body.add(torso, chestCore);

    // Jagged glowing diamond shards on shoulders & back
    const shardPositions: Array<[number, number, number, number]> = [
      [-0.78, 2.15, -0.1, 0.42],
      [0.78, 2.15, -0.1, -0.42],
      [0, 2.35, -0.38, 0],
    ];
    shardPositions.forEach(([sx, sy, sz, rz]) => {
      const shard = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.76, 5), crystalMat);
      shard.position.set(sx, sy, sz);
      shard.rotation.z = rz;
      body.add(shard);
    });

    // Armored Golem Head + glowing brow slit + golden crown crest
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.58, 0.64), stoneMat);
    head.position.set(0, 2.28, 0.16);
    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 0.12), coreMat);
    eyes.position.set(0, 2.3, 0.46);
    const crown = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.18, 0.2), goldMat);
    crown.position.set(0, 2.64, 0.18);
    body.add(head, eyes, crown);

    // Enormous Boulder Arms & Diamond Knuckle Fists!
    const leftArm = new THREE.Group();
    const rightArm = new THREE.Group();
    leftArm.position.set(-1.05, 1.72, 0.05);
    rightArm.position.set(1.05, 1.72, 0.05);
    const fistGeo = new THREE.BoxGeometry(0.54, 1.05, 0.56);
    const lFist = new THREE.Mesh(fistGeo, stoneMat);
    lFist.position.y = -0.45;
    const lKnuckle = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), crystalMat);
    lKnuckle.position.set(0, -0.85, 0.22);
    leftArm.add(lFist, lKnuckle);

    const rFist = new THREE.Mesh(fistGeo, stoneMat);
    rFist.position.y = -0.45;
    const rKnuckle = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), crystalMat);
    rKnuckle.position.set(0, -0.85, 0.22);
    rightArm.add(rFist, rKnuckle);
    body.add(leftArm, rightArm);

    body.scale.setScalar(1.12);
    enableShadows(body);
    return {
      root,
      body,
      leftLeg,
      rightLeg,
      leftArm,
      rightArm,
      weaponPivot: rightArm,
      coreGlow: chestCore,
      muzzleOffset: new THREE.Vector3(0, 1.3, 1.15),
      baseRing,
      hitFlashMaterials,
    };
  }

  // Scale factors per archetype for crystal-clear 5D miniature silhouettes
  const scale =
    kind === 'titan_mech'
      ? 1.78
      : kind === 'juggernaut'
      ? 1.54
      : kind === 'minigunner' || kind === 'inferno_trooper'
      ? 1.42
      : kind === 'royal_knight' || kind === 'pyro' || kind === 'mortar_team' || kind === 'tesla_trooper'
      ? 1.32
      : kind === 'grand_wizard' || kind === 'rpg' || kind === 'shotgunner'
      ? 1.25
      : kind === 'bomber' || kind === 'shield_engineer'
      ? 1.2
      : kind === 'sniper' || kind === 'medic' || kind === 'jetpack_trooper' || kind === 'cyber_ninja'
      ? 1.18
      : 1.12;

  // Materials
  const armorMat = trackMat(stdMat(c.primary, 0.35, 0.45));
  const darkArmorMat = trackMat(stdMat(c.darkArmor, 0.45, 0.35));
  const fatigueMat = trackMat(
    stdMat(kind === 'sniper' ? 0x3f5236 : kind === 'bomber' ? 0xd97706 : 0x334155, 0.72, 0.1)
  );
  const skinMat = trackMat(stdMat(0xf1c29b, 0.65, 0.05));
  const gunmetalMat = trackMat(stdMat(0x27303f, 0.32, 0.78));
  const steelMat = trackMat(stdMat(0x94a3b8, 0.28, 0.82));
  const goldMat = trackMat(stdMat(0xf59e0b, 0.25, 0.8));
  const visorMat = stdMat(c.visor, 0.15, 0.2, c.visor, 0.85);

  // Team Ring under boots (super crisp tactical readability)
  const ringRadius = kind === 'titan_mech' ? 1.05 : kind === 'juggernaut' ? 0.82 : kind === 'minigunner' ? 0.72 : 0.56;
  const ringGeo = new THREE.RingGeometry(ringRadius * 0.74, ringRadius, 28);
  const ringMat = new THREE.MeshBasicMaterial({
    color: c.ring,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const baseRing = new THREE.Mesh(ringGeo, ringMat);
  baseRing.rotation.x = -Math.PI / 2;
  baseRing.position.y = 0.04;
  root.add(baseRing);

  // Legs
  const leftLeg = new THREE.Group();
  const rightLeg = new THREE.Group();
  leftLeg.position.set(-0.17, 0.5, 0);
  rightLeg.position.set(0.17, 0.5, 0);

  const legGeo = new THREE.BoxGeometry(0.22, 0.46, 0.24);
  const bootGeo = new THREE.BoxGeometry(0.24, 0.16, 0.34);

  const lThigh = new THREE.Mesh(legGeo, fatigueMat);
  lThigh.position.y = -0.22;
  const lBoot = new THREE.Mesh(bootGeo, darkArmorMat);
  lBoot.position.set(0, -0.43, 0.05);
  leftLeg.add(lThigh, lBoot);

  const rThigh = new THREE.Mesh(legGeo, fatigueMat);
  rThigh.position.y = -0.22;
  const rBoot = new THREE.Mesh(bootGeo, darkArmorMat);
  rBoot.position.set(0, -0.43, 0.05);
  rightLeg.add(rThigh, rBoot);

  body.add(leftLeg, rightLeg);

  // Torso + tactical chest vest
  const torsoW = kind === 'titan_mech' ? 0.84 : kind === 'juggernaut' || kind === 'minigunner' ? 0.72 : kind === 'pyro' ? 0.62 : 0.54;
  const torsoH = kind === 'titan_mech' ? 0.72 : kind === 'juggernaut' ? 0.66 : 0.56;
  const torsoD = kind === 'titan_mech' ? 0.52 : kind === 'juggernaut' ? 0.46 : 0.36;
  const torsoMesh = new THREE.Mesh(
    new THREE.BoxGeometry(torsoW, torsoH, torsoD),
    kind === 'medic' ? trackMat(stdMat(0xf1f5f9, 0.35, 0.25)) : armorMat
  );
  torsoMesh.position.y = 0.82;
  body.add(torsoMesh);

  let coreGlow: THREE.Mesh | undefined;
  if (kind === 'titan_mech') {
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 12, 10),
      stdMat(c.visor, 0.1, 0.2, c.visor, 2.0)
    );
    core.position.set(0, 0.88, torsoD * 0.5 + 0.04);
    const frame = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.04, 8, 16), goldMat);
    frame.position.copy(core.position);
    body.add(core, frame);
    coreGlow = core;
  } else if (kind === 'medic') {
    // Glowing Emerald Medical Cross on chest!
    const medMat = stdMat(0x10b981, 0.2, 0.2, 0x10b981, 1.3);
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.05), medMat);
    hBar.position.set(0, 0.86, torsoD * 0.5 + 0.02);
    const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.05), medMat);
    vBar.position.set(0, 0.86, torsoD * 0.5 + 0.02);
    body.add(hBar, vBar);
  }

  // Belt & tactical buckle
  const belt = new THREE.Mesh(new THREE.BoxGeometry(torsoW + 0.04, 0.11, torsoD + 0.04), darkArmorMat);
  belt.position.y = 0.54;
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.06), goldMat);
  buckle.position.set(0, 0.54, torsoD * 0.5 + 0.03);
  body.add(belt, buckle);

  // Shoulder pauldrons
  const pauldronGeo = new THREE.BoxGeometry(0.24, 0.22, 0.28);
  const leftPauldron = new THREE.Mesh(pauldronGeo, kind === 'juggernaut' ? steelMat : darkArmorMat);
  leftPauldron.position.set(-(torsoW * 0.5 + 0.08), 1.02, 0);
  const rightPauldron = new THREE.Mesh(pauldronGeo, kind === 'juggernaut' ? steelMat : darkArmorMat);
  rightPauldron.position.set(torsoW * 0.5 + 0.08, 1.02, 0);
  body.add(leftPauldron, rightPauldron);

  // Backpack / specialized gear on back
  if (kind === 'pyro') {
    // Dual pressurized fuel tanks!
    const tankMat = trackMat(stdMat(0xf97316, 0.28, 0.55));
    const tankGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.52, 12);
    const tL = new THREE.Mesh(tankGeo, tankMat);
    tL.position.set(-0.14, 0.88, -0.28);
    const tR = new THREE.Mesh(tankGeo, tankMat);
    tR.position.set(0.14, 0.88, -0.28);
    const capGeo = new THREE.SphereGeometry(0.11, 10, 8);
    const cL = new THREE.Mesh(capGeo, gunmetalMat);
    cL.position.set(-0.14, 1.14, -0.28);
    const cR = new THREE.Mesh(capGeo, gunmetalMat);
    cR.position.set(0.14, 1.14, -0.28);
    body.add(tL, tR, cL, cR);
  } else if (kind === 'bomber') {
    // Explosive C4 keg pack with pulsing red LED
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.26), darkArmorMat);
    pack.position.set(0, 0.86, -0.28);
    const dynamite = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.36, 10), stdMat(0xef4444, 0.4, 0.2));
    dynamite.rotation.z = Math.PI / 2;
    dynamite.position.set(0, 1.12, -0.28);
    body.add(pack, dynamite);
  } else if (kind === 'sniper') {
    // Tactical ghillie recon cape
    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.68, 0.08), fatigueMat);
    cape.position.set(0, 0.72, -0.23);
    cape.rotation.x = 0.16;
    body.add(cape);
  } else if (kind === 'medic') {
    // Glowing emerald nano-med tank pack
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.46, 0.24), trackMat(stdMat(0xf8fafc, 0.35, 0.2)));
    pack.position.set(0, 0.86, -0.26);
    const vial = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.38, 10),
      stdMat(0x10b981, 0.15, 0.2, 0x10b981, 1.4)
    );
    vial.position.set(0, 0.88, -0.39);
    body.add(pack, vial);
  } else if (kind === 'minigunner') {
    // Heavy steel ammunition drum backpack
    const drum = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.56, 0.32), gunmetalMat);
    drum.position.set(0, 0.86, -0.32);
    const ammoStrip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.4, 0.08), goldMat);
    ammoStrip.position.set(0.28, 0.78, -0.18);
    body.add(drum, ammoStrip);
  } else if (kind === 'mortar_team') {
    // Heavy Siege Artillery Mortar Shell Rack on back
    const rack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.52, 0.26), darkArmorMat);
    rack.position.set(0, 0.86, -0.28);
    [-0.12, 0.12].forEach((sx) => {
      const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.36, 8), goldMat);
      shell.position.set(sx, 1.15, -0.28);
      body.add(shell);
    });
    body.add(rack);
  } else if (kind === 'tesla_trooper') {
    // Dual Glowing High-Voltage Copper Tesla Coils on Back!
    const coilPack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.5, 0.24), darkArmorMat);
    coilPack.position.set(0, 0.88, -0.28);
    const electricMat = stdMat(0x38f9ff, 0.1, 0.2, 0x00f0ff, 1.8);
    [-0.16, 0.16].forEach((cx) => {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.62, 8), goldMat);
      rod.position.set(cx, 1.22, -0.3);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.024, 6, 12), electricMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(cx, 1.38, -0.3);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), electricMat);
      orb.position.set(cx, 1.56, -0.3);
      body.add(rod, ring, orb);
    });
    body.add(coilPack);
  } else if (kind === 'jetpack_trooper') {
    // Twin Fiery Aerospace Thruster Jetpack + Wing Fins!
    const jetBase = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.22), steelMat);
    jetBase.position.set(0, 0.88, -0.28);
    const flameMat = stdMat(0xff9f1c, 0.1, 0.1, 0xff6b00, 2.0);
    [-0.16, 0.16].forEach((jx) => {
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.44, 10), gunmetalMat);
      nozzle.position.set(jx, 0.82, -0.34);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.34, 8), flameMat);
      flame.rotation.x = Math.PI;
      flame.position.set(jx, 0.44, -0.34);
      body.add(nozzle, flame);
    });
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.06, 0.22), armorMat);
    wing.position.set(0, 1.02, -0.32);
    body.add(jetBase, wing);
  } else if (kind === 'inferno_trooper') {
    // Pressurized Molten Magma Thermal Core Tank!
    const coreTank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.22, 0.62, 12),
      stdMat(0xff5500, 0.15, 0.3, 0xff4500, 1.65)
    );
    coreTank.position.set(0, 0.94, -0.34);
    const cage = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.035, 8, 16), gunmetalMat);
    cage.rotation.x = Math.PI / 2;
    cage.position.set(0, 0.94, -0.34);
    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.12, 12), goldMat);
    topCap.position.set(0, 1.28, -0.34);
    body.add(coreTank, cage, topCap);
  } else if (kind === 'cyber_ninja') {
    // Flowing Glowing Cyber Stealth Scarf + Twin Katana Scabbards on Back!
    const scarfMat = stdMat(0x2dd4bf, 0.2, 0.3, 0x14b8a6, 1.1);
    const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.54, 0.07), scarfMat);
    scarf.position.set(0, 0.88, -0.25);
    scarf.rotation.x = 0.32;
    const scabbardL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 0.08), gunmetalMat);
    scabbardL.position.set(-0.1, 0.96, -0.24);
    scabbardL.rotation.z = 0.42;
    const scabbardR = scabbardL.clone();
    scabbardR.position.x = 0.1;
    scabbardR.rotation.z = -0.42;
    body.add(scarf, scabbardL, scabbardR);
  } else if (kind === 'royal_knight') {
    // Flowing Heroic Royal Knight Cape with Gold Trim!
    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.82, 0.08), armorMat);
    cape.position.set(0, 0.68, -0.25);
    cape.rotation.x = 0.2;
    const capeHem = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.12, 0.09), goldMat);
    capeHem.position.set(0, 0.3, -0.33);
    body.add(cape, capeHem);
  } else if (kind === 'pro_archer') {
    // Stylish Ranger Cape + Quiver of Glowing Energy Arrows!
    const cloak = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.72, 0.07), darkArmorMat);
    cloak.position.set(0, 0.72, -0.22);
    cloak.rotation.x = 0.16;
    const quiver = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.48, 8), goldMat);
    quiver.position.set(-0.14, 0.94, -0.27);
    quiver.rotation.z = 0.32;
    body.add(cloak, quiver);
  } else if (kind === 'grand_wizard') {
    // Ornate Gilded Battle Mage Robe Cape!
    const robe = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.88, 0.09), armorMat);
    robe.position.set(0, 0.66, -0.26);
    robe.rotation.x = 0.18;
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.12, 0.1), goldMat);
    trim.position.set(0, 0.26, -0.34);
    body.add(robe, trim);
  } else if (kind === 'shield_engineer') {
    // Glowing Holographic Cyan Aegis Shield Dome Generator Pack!
    const genBox = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.52, 0.26), darkArmorMat);
    genBox.position.set(0, 0.88, -0.29);
    const aegisMat = stdMat(0x22d3ee, 0.1, 0.2, 0x06b6d4, 1.85);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), aegisMat);
    orb.position.set(0, 1.24, -0.32);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.032, 8, 16), goldMat);
    ring.position.copy(orb.position);
    ring.rotation.x = Math.PI * 0.3;
    body.add(genBox, orb, ring);
    coreGlow = orb;
  } else if (kind === 'titan_mech') {
    // Dual Reactor Thruster Pods + Twin Shoulder Plasma Cannons!
    const thrusterL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.62, 0.32), steelMat);
    thrusterL.position.set(-0.26, 0.96, -0.38);
    const thrusterR = thrusterL.clone();
    thrusterR.position.x = 0.26;
    const cannonL = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.82, 10), gunmetalMat);
    cannonL.rotation.x = Math.PI / 2;
    cannonL.position.set(-0.56, 1.24, 0.14);
    const cannonR = cannonL.clone();
    cannonR.position.x = 0.56;
    const tipL = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), visorMat);
    tipL.position.set(-0.56, 1.24, 0.56);
    const tipR = tipL.clone();
    tipR.position.x = 0.56;
    body.add(thrusterL, thrusterR, cannonL, cannonR, tipL, tipR);
  } else {
    // Standard tactical combat backpack
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.4, 0.2), darkArmorMat);
    pack.position.set(0, 0.84, -0.26);
    body.add(pack);
  }

  // Head & Iconic Military Helmet
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.28, 0);
  body.add(headGroup);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), skinMat);
  headGroup.add(headMesh);

  if (kind === 'juggernaut') {
    // Full enclosed heavy exo-helmet with glowing horizontal visor slit
    const helm = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.44, 0.48), steelMat);
    helm.position.y = 0.04;
    const helmTop = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.42), armorMat);
    helmTop.position.y = 0.28;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.1, 0.12), visorMat);
    visor.position.set(0, 0.06, 0.21);
    headGroup.add(helm, helmTop, visor);
  } else if (kind === 'sniper') {
    // Camo hood + high-tech single glowing recon scope eye
    const hood = new THREE.Mesh(
      new THREE.ConeGeometry(0.33, 0.48, 8),
      fatigueMat
    );
    hood.position.set(0, 0.14, -0.04);
    const scopeGoggle = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.14, 10), visorMat);
    scopeGoggle.rotation.x = Math.PI / 2;
    scopeGoggle.position.set(0.09, 0.02, 0.2);
    const mask = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.2), darkArmorMat);
    mask.position.set(0, -0.08, 0.1);
    headGroup.add(hood, scopeGoggle, mask);
  } else if (kind === 'bomber') {
    // Yellow/orange blast visor helmet
    const blastHelm = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.65),
      goldMat
    );
    blastHelm.position.y = 0.04;
    const blastVisor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.14), visorMat);
    blastVisor.position.set(0, 0.03, 0.2);
    headGroup.add(blastHelm, blastVisor);
  } else if (kind === 'pyro') {
    // Heavy gas mask + flame-resistant helmet
    const helm = new THREE.Mesh(
      new THREE.SphereGeometry(0.27, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.65),
      darkArmorMat
    );
    helm.position.y = 0.05;
    const gMask = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.18, 10), gunmetalMat);
    gMask.rotation.x = Math.PI / 2;
    gMask.position.set(0, -0.06, 0.2);
    const goggles = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.1), visorMat);
    goggles.position.set(0, 0.06, 0.2);
    headGroup.add(helm, gMask, goggles);
  } else if (kind === 'rpg') {
    // Tactical commando beret + headset
    const beret = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.12, 12), armorMat);
    beret.position.set(0.03, 0.18, 0);
    beret.rotation.z = -0.18;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, 0.1), visorMat);
    visor.position.set(0, 0.04, 0.19);
    headGroup.add(beret, visor);
  } else if (kind === 'medic') {
    // Crisp White Medic Helmet with emerald cross visor!
    const whiteMat = trackMat(stdMat(0xf8fafc, 0.3, 0.2));
    const helm = new THREE.Mesh(
      new THREE.SphereGeometry(0.27, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.65),
      whiteMat
    );
    helm.position.y = 0.05;
    const medVisor = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.1, 0.12),
      stdMat(0x10b981, 0.15, 0.2, 0x10b981, 1.3)
    );
    medVisor.position.set(0, 0.04, 0.19);
    headGroup.add(helm, medVisor);
  } else if (kind === 'royal_knight') {
    // Gleaming Steel Royal Knight Helm with Golden Crest Plume!
    const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.27, 0.42, 12), steelMat);
    helm.position.y = 0.04;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.09, 0.12), visorMat);
    visor.position.set(0, 0.06, 0.21);
    const plume = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.26, 0.44), goldMat);
    plume.position.set(0, 0.34, -0.04);
    headGroup.add(helm, visor, plume);
  } else if (kind === 'pro_archer') {
    // Sleek Hooded Archer Cowl with Radiant Pink-Gold Crest!
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.46, 10), armorMat);
    hood.position.set(0, 0.14, -0.03);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, 0.1), visorMat);
    visor.position.set(0, 0.03, 0.19);
    const tiara = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 0.1), goldMat);
    tiara.position.set(0, 0.14, 0.18);
    headGroup.add(hood, visor, tiara);
  } else if (kind === 'grand_wizard') {
    // Iconic Pointed Battle Wizard Hat + Glowing Arcane Eyes!
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.06, 14), darkArmorMat);
    brim.position.y = 0.16;
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.62, 10), armorMat);
    hat.position.set(0, 0.48, -0.04);
    hat.rotation.x = -0.16;
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.04, 8, 16), goldMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.22;
    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.1), stdMat(0xff9f1c, 0.1, 0.2, 0xff7b00, 1.9));
    eyes.position.set(0, 0.04, 0.19);
    headGroup.add(brim, hat, band, eyes);
  } else if (kind === 'titan_mech') {
    // Crowned Legendary 5D Cyber Exo-Titan Helmet with glowing dual-slit optics!
    const helm = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.46, 0.5), steelMat);
    helm.position.y = 0.06;
    const crown = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.16, 0.32), goldMat);
    crown.position.set(0, 0.34, 0.04);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.12), visorMat);
    visor.position.set(0, 0.08, 0.23);
    headGroup.add(helm, crown, visor);
  } else {
    // Classic Spec-Ops tactical combat helmet with glowing visor goggles
    const helm = new THREE.Mesh(
      new THREE.SphereGeometry(0.27, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
      armorMat
    );
    helm.position.y = 0.05;
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.44), darkArmorMat);
    brim.position.set(0, 0.11, 0.02);
    const goggles = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.12), visorMat);
    goggles.position.set(0, 0.04, 0.19);
    headGroup.add(helm, brim, goggles);
  }

  // Arms & Iconic Weapons!
  const leftArm = new THREE.Group();
  const rightArm = new THREE.Group();
  leftArm.position.set(-(torsoW * 0.5 + 0.08), 0.96, 0.05);
  rightArm.position.set(torsoW * 0.5 + 0.08, 0.96, 0.05);
  body.add(leftArm, rightArm);

  const armGeo = new THREE.BoxGeometry(0.18, 0.42, 0.18);
  const lArmMesh = new THREE.Mesh(armGeo, fatigueMat);
  lArmMesh.position.y = -0.16;
  leftArm.add(lArmMesh);

  const rArmMesh = new THREE.Mesh(armGeo, fatigueMat);
  rArmMesh.position.y = -0.16;
  rightArm.add(rArmMesh);

  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, -0.22, 0.18);
  rightArm.add(weaponPivot);

  let muzzleOffset = new THREE.Vector3(0.32, 0.85, 0.72);
  let shieldMesh: THREE.Object3D | undefined;
  let bombLight: THREE.Mesh | undefined;
  let rotaryBarrel: THREE.Group | undefined;

  if (kind === 'rifleman' || kind === 'paratrooper') {
    // Sleek tactical Assault Rifle / Dual-style SMG
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.15, 0.56), gunmetalMat);
    receiver.position.set(0, 0, 0.24);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.36, 8), steelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, 0.62);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.2, 0.09), darkArmorMat);
    mag.position.set(0, -0.14, 0.26);
    mag.rotation.x = 0.22;
    const redDot = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.12), visorMat);
    redDot.position.set(0, 0.1, 0.18);
    weaponPivot.add(receiver, barrel, mag, redDot);
    rightArm.rotation.x = -Math.PI * 0.44;
    leftArm.rotation.x = -Math.PI * 0.36;
    leftArm.rotation.z = -0.25;
    muzzleOffset = new THREE.Vector3(0.3, 0.92, 0.92);
  } else if (kind === 'sniper') {
    // Extra-long Rail-Sniper Rifle with telescopic optic
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.7), gunmetalMat);
    stock.position.set(0, 0, 0.28);
    const longBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.85, 8), steelMat);
    longBarrel.rotation.x = Math.PI / 2;
    longBarrel.position.set(0, 0.02, 0.94);
    const muzzleBrake = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.14), armorMat);
    muzzleBrake.position.set(0, 0.02, 1.38);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.04, 0.34, 10), darkArmorMat);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.14, 0.35);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.04, 10), visorMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, 0.14, 0.53);
    weaponPivot.add(stock, longBarrel, muzzleBrake, scope, lens);
    rightArm.rotation.x = -Math.PI * 0.48;
    leftArm.rotation.x = -Math.PI * 0.42;
    muzzleOffset = new THREE.Vector3(0.28, 0.95, 1.48);
  } else if (kind === 'rpg') {
    // Chunky shoulder-mounted RPG Rocket Launcher with glowing warhead tip!
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.15, 12), gunmetalMat);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0.04, 0.16, 0.12);
    const coneBack = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.1, 0.22, 12), darkArmorMat);
    coneBack.rotation.x = Math.PI / 2;
    coneBack.position.set(0.04, 0.16, -0.52);
    const warhead = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.32, 10), goldMat);
    warhead.rotation.x = Math.PI / 2;
    warhead.position.set(0.04, 0.16, 0.8);
    weaponPivot.add(tube, coneBack, warhead);
    rightArm.rotation.x = -Math.PI * 0.48;
    leftArm.rotation.x = -Math.PI * 0.32;
    muzzleOffset = new THREE.Vector3(0.38, 1.18, 0.98);
  } else if (kind === 'bomber') {
    // Holds an oversized iconic ticking BombRoyal bomb ready to hurl!
    const bombGroup = new THREE.Group();
    const bombSphere = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), gunmetalMat);
    const bombBand = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.035, 8, 16), goldMat);
    bombBand.rotation.x = Math.PI / 2;
    const fuseCap = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.1, 8), steelMat);
    fuseCap.position.y = 0.24;
    const led = new THREE.Mesh(
      new THREE.SphereGeometry(0.07, 8, 8),
      stdMat(0xff4500, 0.1, 0.1, 0xff5500, 1.6)
    );
    led.position.y = 0.32;
    bombLight = led;
    bombGroup.add(bombSphere, bombBand, fuseCap, led);
    bombGroup.position.set(0, 0.08, 0.28);
    weaponPivot.add(bombGroup);
    rightArm.rotation.x = -Math.PI * 0.58;
    leftArm.rotation.x = -Math.PI * 0.2;
    muzzleOffset = new THREE.Vector3(0.35, 1.25, 0.45);
  } else if (kind === 'pyro') {
    // Heavy Flamethrower lance with glowing pilot nozzle
    const bodyGun = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.65), gunmetalMat);
    bodyGun.position.set(0, 0, 0.32);
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.32, 10), goldMat);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(0, 0.02, 0.78);
    const pilotFlame = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 8, 8),
      stdMat(0xff8800, 0.1, 0.1, 0xff7700, 2.0)
    );
    pilotFlame.position.set(0, 0.02, 0.96);
    weaponPivot.add(bodyGun, nozzle, pilotFlame);
    rightArm.rotation.x = -Math.PI * 0.4;
    leftArm.rotation.x = -Math.PI * 0.38;
    muzzleOffset = new THREE.Vector3(0.32, 0.9, 1.15);
  } else if (kind === 'juggernaut') {
    // MASSIVE Ballistic Riot Shield on Left Arm + Hydraulic Shock Hammer on Right Arm!
    const shieldGroup = new THREE.Group();
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.12, 0.14), armorMat);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.14, 0.18), goldMat);
    trim.position.y = 0.42;
    const trimBot = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.14, 0.18), darkArmorMat);
    trimBot.position.y = -0.44;
    const viewport = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.18), visorMat);
    viewport.position.y = 0.2;
    shieldGroup.add(plate, trim, trimBot, viewport);
    shieldGroup.position.set(0.22, -0.18, 0.46);
    shieldGroup.rotation.y = 0.18;
    leftArm.add(shieldGroup);
    shieldMesh = shieldGroup;

    // Hydraulic shock baton / ram
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.65, 8), gunmetalMat);
    handle.position.set(0, 0.12, 0.15);
    handle.rotation.x = Math.PI * 0.35;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.24), steelMat);
    head.position.set(0, 0.3, 0.38);
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.26), visorMat);
    core.position.set(0, 0.3, 0.38);
    weaponPivot.add(handle, head, core);
    rightArm.rotation.x = -Math.PI * 0.35;
    leftArm.rotation.x = -Math.PI * 0.12;
    muzzleOffset = new THREE.Vector3(0.38, 1.15, 0.9);
  } else if (kind === 'medic') {
    // Sleek Emerald Nano-Heal Beam Emitter Rifle
    const bodyGun = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.56), trackMat(stdMat(0xf8fafc, 0.3, 0.3)));
    bodyGun.position.set(0, 0, 0.28);
    const medRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.09, 0.025, 8, 16),
      stdMat(0x10b981, 0.1, 0.2, 0x10b981, 1.6)
    );
    medRing.position.set(0, 0, 0.62);
    weaponPivot.add(bodyGun, medRing);
    rightArm.rotation.x = -Math.PI * 0.44;
    leftArm.rotation.x = -Math.PI * 0.32;
    muzzleOffset = new THREE.Vector3(0.3, 0.92, 0.92);
  } else if (kind === 'minigunner') {
    // MASSIVE 6-Barrel Spinning Rotary Gatling Minigun!!
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.45), gunmetalMat);
    receiver.position.set(0, -0.04, 0.22);
    const barrelsGroup = new THREE.Group();
    barrelsGroup.position.set(0, -0.04, 0.8);
    const singleBarrelGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.88, 6);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const b = new THREE.Mesh(singleBarrelGeo, i % 2 === 0 ? steelMat : goldMat);
      b.rotation.x = Math.PI / 2;
      b.position.set(Math.cos(a) * 0.075, Math.sin(a) * 0.075, 0);
      barrelsGroup.add(b);
    }
    const clamp = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.08, 12), darkArmorMat);
    clamp.rotation.x = Math.PI / 2;
    clamp.position.z = 0.24;
    barrelsGroup.add(clamp);
    rotaryBarrel = barrelsGroup;
    weaponPivot.add(receiver, barrelsGroup);
    rightArm.rotation.x = -Math.PI * 0.32;
    leftArm.rotation.x = -Math.PI * 0.36;
    muzzleOffset = new THREE.Vector3(0.36, 0.82, 1.38);
  } else if (kind === 'mortar_team') {
    // Angled Heavy Siege Artillery Mortar Cannon held forward!
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.92, 12), gunmetalMat);
    tube.rotation.x = Math.PI * 0.22;
    tube.position.set(-0.08, 0.18, 0.36);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.035, 8, 16), goldMat);
    rim.rotation.x = Math.PI * 0.72;
    rim.position.set(-0.08, 0.54, 0.65);
    weaponPivot.add(tube, rim);
    rightArm.rotation.x = -Math.PI * 0.36;
    leftArm.rotation.x = -Math.PI * 0.38;
    muzzleOffset = new THREE.Vector3(0.24, 1.38, 0.85);
  } else if (kind === 'titan_mech') {
    // Heavy Cyber Plasma Gauntlet Cannon on Right Arm + Power Fist on Left!
    const gauntlet = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.72), armorMat);
    gauntlet.position.set(0, 0, 0.34);
    const plasmaTip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.13, 0.25, 10),
      stdMat(c.visor, 0.1, 0.2, c.visor, 1.9)
    );
    plasmaTip.rotation.x = Math.PI / 2;
    plasmaTip.position.set(0, 0, 0.76);
    const fistL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.42), goldMat);
    fistL.position.set(0, -0.32, 0.12);
    leftArm.add(fistL);
    weaponPivot.add(gauntlet, plasmaTip);
    rightArm.rotation.x = -Math.PI * 0.42;
    leftArm.rotation.x = -Math.PI * 0.22;
    muzzleOffset = new THREE.Vector3(0.45, 1.05, 1.15);
  } else if (kind === 'shotgunner') {
    // Heavy Tactical Pump-Action Combat Shotgun!
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.18, 0.52), darkArmorMat);
    stock.position.set(0, 0, 0.22);
    const topBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.62, 8), gunmetalMat);
    topBarrel.rotation.x = Math.PI / 2;
    topBarrel.position.set(0, 0.045, 0.68);
    const pumpTube = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.48, 8), goldMat);
    pumpTube.rotation.x = Math.PI / 2;
    pumpTube.position.set(0, -0.04, 0.56);
    weaponPivot.add(stock, topBarrel, pumpTube);
    rightArm.rotation.x = -Math.PI * 0.42;
    leftArm.rotation.x = -Math.PI * 0.36;
    muzzleOffset = new THREE.Vector3(0.32, 0.92, 1.05);
  } else if (kind === 'tesla_trooper') {
    // High-Voltage Forked Tesla Arc Projector!
    const elecMat = stdMat(0x38f9ff, 0.1, 0.2, 0x00f0ff, 1.9);
    const bodyGun = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.2, 0.62), gunmetalMat);
    bodyGun.position.set(0, 0, 0.3);
    const coil1 = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 6, 14), goldMat);
    coil1.position.set(0, 0, 0.62);
    const coil2 = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.024, 6, 14), elecMat);
    coil2.position.set(0, 0, 0.78);
    const tipOrb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), elecMat);
    tipOrb.position.set(0, 0, 0.92);
    weaponPivot.add(bodyGun, coil1, coil2, tipOrb);
    rightArm.rotation.x = -Math.PI * 0.44;
    leftArm.rotation.x = -Math.PI * 0.38;
    muzzleOffset = new THREE.Vector3(0.32, 0.94, 1.15);
  } else if (kind === 'jetpack_trooper') {
    // Sleek Aerial Plasma Carbine!
    const carbine = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.15, 0.58), steelMat);
    carbine.position.set(0, 0, 0.28);
    const plasmaGlow = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.32), visorMat);
    plasmaGlow.position.set(0, 0.08, 0.42);
    weaponPivot.add(carbine, plasmaGlow);
    rightArm.rotation.x = -Math.PI * 0.44;
    leftArm.rotation.x = -Math.PI * 0.32;
    muzzleOffset = new THREE.Vector3(0.3, 0.92, 0.92);
  } else if (kind === 'inferno_trooper') {
    // Heavy Focused Thermal Inferno Laser Lance!
    const infernoMat = stdMat(0xff5500, 0.1, 0.2, 0xff4500, 2.0);
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.74), gunmetalMat);
    housing.position.set(0, 0, 0.36);
    const lensRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.035, 8, 16), goldMat);
    lensRing.position.set(0, 0, 0.84);
    const emitter = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), infernoMat);
    emitter.position.set(0, 0, 0.94);
    weaponPivot.add(housing, lensRing, emitter);
    rightArm.rotation.x = -Math.PI * 0.4;
    leftArm.rotation.x = -Math.PI * 0.38;
    muzzleOffset = new THREE.Vector3(0.35, 0.94, 1.24);
  } else if (kind === 'cyber_ninja') {
    // Dual Glowing Plasma Cyber Katanas (Right & Left Hands!)
    const bladeMat = stdMat(0x2dd4bf, 0.1, 0.3, 0x00f5d4, 1.9);
    const hiltR = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.24, 8), goldMat);
    hiltR.rotation.x = Math.PI / 2;
    const bladeR = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.09, 0.95), bladeMat);
    bladeR.position.set(0, 0.02, 0.56);
    weaponPivot.add(hiltR, bladeR);

    const bladeL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.09, 0.88), bladeMat);
    bladeL.position.set(0, -0.22, 0.48);
    leftArm.add(bladeL);
    rightArm.rotation.x = -Math.PI * 0.38;
    leftArm.rotation.x = -Math.PI * 0.3;
    muzzleOffset = new THREE.Vector3(0.28, 0.95, 0.98);
  } else if (kind === 'shield_engineer') {
    // Cyan Aegis Pulse Carbine + Wrist Hologram Buckler on Left Arm!
    const aegisMat = stdMat(0x22d3ee, 0.1, 0.2, 0x06b6d4, 1.7);
    const gun = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.16, 0.56), gunmetalMat);
    gun.position.set(0, 0, 0.28);
    const tip = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.025, 8, 14), aegisMat);
    tip.position.set(0, 0, 0.6);
    weaponPivot.add(gun, tip);

    const holoBuckler = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.05, 6),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.62 })
    );
    holoBuckler.rotation.x = Math.PI / 2;
    holoBuckler.position.set(-0.08, -0.2, 0.28);
    leftArm.add(holoBuckler);

    rightArm.rotation.x = -Math.PI * 0.42;
    leftArm.rotation.x = -Math.PI * 0.32;
    muzzleOffset = new THREE.Vector3(0.32, 0.92, 0.95);
  } else if (kind === 'royal_knight') {
    // Radiant Hero Greatsword on Right Hand + Golden-Trimmed Royal Kite Shield on Left!
    const bladeMat = stdMat(0xe0f2fe, 0.1, 0.65, c.visor, 1.15);
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.28, 8), goldMat);
    hilt.rotation.x = Math.PI / 2;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.08), goldMat);
    guard.position.set(0, 0, 0.18);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.05, 1.15), bladeMat);
    blade.position.set(0, 0, 0.78);
    weaponPivot.add(hilt, guard, blade);

    const kiteShield = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.74, 0.1), armorMat);
    kiteShield.position.set(-0.08, -0.2, 0.34);
    const shieldBoss = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), goldMat);
    shieldBoss.position.set(-0.08, -0.2, 0.41);
    leftArm.add(kiteShield, shieldBoss);

    rightArm.rotation.x = -Math.PI * 0.35;
    leftArm.rotation.x = -Math.PI * 0.2;
    muzzleOffset = new THREE.Vector3(0.34, 1.0, 1.15);
  } else if (kind === 'pro_archer') {
    // Sleek Glowing Energy Recurve Bow!
    const bowArc = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.036, 8, 16, Math.PI * 1.15),
      goldMat
    );
    bowArc.rotation.y = Math.PI / 2;
    bowArc.rotation.z = -Math.PI * 0.57;
    bowArc.position.set(0, 0.05, 0.32);
    const arrow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.74, 6),
      stdMat(0xf472b6, 0.1, 0.2, 0xf472b6, 1.8)
    );
    arrow.rotation.x = Math.PI / 2;
    arrow.position.set(0, 0.05, 0.42);
    weaponPivot.add(bowArc, arrow);
    rightArm.rotation.x = -Math.PI * 0.46;
    leftArm.rotation.x = -Math.PI * 0.42;
    muzzleOffset = new THREE.Vector3(0.28, 0.96, 1.05);
  } else if (kind === 'grand_wizard') {
    // Tall Ornate Gilded Crystal Arcane Fire Staff!
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 1.48, 8), goldMat);
    staff.position.set(0, 0.25, 0.28);
    staff.rotation.x = Math.PI * 0.18;
    const fireOrb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.18, 0),
      stdMat(0xff7b00, 0.1, 0.2, 0xff5500, 2.2)
    );
    fireOrb.position.set(0, 0.96, 0.68);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.028, 8, 16), goldMat);
    halo.position.copy(fireOrb.position);
    weaponPivot.add(staff, fireOrb, halo);
    coreGlow = fireOrb;
    rightArm.rotation.x = -Math.PI * 0.36;
    leftArm.rotation.x = -Math.PI * 0.3;
    muzzleOffset = new THREE.Vector3(0.32, 1.45, 0.95);
  }

  // Optional 3D Tactical Parachute canopy for Airborne Paratroopers!
  let parachute: THREE.Group | undefined;
  if (withParachute) {
    parachute = new THREE.Group();
    const canopyGeo = new THREE.SphereGeometry(1.15, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.46);
    const canopyMat = stdMat(team === 'player' ? 0x38bdf8 : 0xf97316, 0.5, 0.1, c.primary, 0.25);
    canopyMat.side = THREE.DoubleSide;
    const canopy = new THREE.Mesh(canopyGeo, canopyMat);
    canopy.position.y = 2.65;
    parachute.add(canopy);

    // Suspension cables
    const cableMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
    const corners = [
      [-0.82, 2.75, -0.5],
      [0.82, 2.75, -0.5],
      [-0.82, 2.75, 0.5],
      [0.82, 2.75, 0.5],
    ];
    corners.forEach(([cx, cy, cz]) => {
      const start = new THREE.Vector3(0, 1.25, 0);
      const end = new THREE.Vector3(cx, cy, cz);
      const dist = start.distanceTo(end);
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, dist, 5), cableMat);
      cable.position.copy(start).lerp(end, 0.5);
      cable.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        end.clone().sub(start).normalize()
      );
      parachute!.add(cable);
    });
    body.add(parachute);
  }

  body.scale.setScalar(scale);
  enableShadows(body);

  return {
    root,
    body,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    weaponPivot,
    muzzleOffset: muzzleOffset.multiplyScalar(scale),
    parachute,
    shieldMesh,
    bombLight,
    rotaryBarrel,
    coreGlow,
    baseRing,
    hitFlashMaterials,
  };
}

/** Frosted Liquid-Nitrogen 3D Cryo Freeze Bomb Warhead! */
export function createCryoBombMesh(team: Team = 'player'): THREE.Group {
  const c = getTeamColors(team);
  const group = new THREE.Group();

  const shellMat = stdMat(0xe0f2fe, 0.2, 0.75);
  const iceMat = stdMat(0x38bdf8, 0.1, 0.25, 0x00e5ff, 1.45);
  const teamMat = stdMat(c.primary, 0.3, 0.65);

  const canister = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.48, 1.15, 16), shellMat);
  const crystalCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), iceMat);
  crystalCore.position.y = -0.52;
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.055, 8, 18), iceMat);
  ring1.rotation.x = Math.PI / 2;
  ring1.position.y = 0.05;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.4, 0.35, 12), teamMat);
  cap.position.y = 0.74;
  group.add(canister, crystalCore, ring1, cap);

  for (let i = 0; i < 4; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.42), iceMat);
    const angle = (i * Math.PI) / 2;
    fin.position.set(Math.cos(angle) * 0.42, 0.68, Math.sin(angle) * 0.42);
    fin.rotation.y = -angle;
    group.add(fin);
  }

  enableShadows(group);
  return group;
}

/** Iconic 3D Royal Mega Bomb Warhead (used both in airstrike drop & 3D card portrait!) */
export function createMegaBombMesh(team: Team = 'player'): THREE.Group {
  const c = getTeamColors(team);
  const group = new THREE.Group();

  const bodyMat = stdMat(0x1e293b, 0.25, 0.82);
  const goldMat = stdMat(0xf59e0b, 0.22, 0.88, 0xf59e0b, 0.25);
  const coreMat = stdMat(0xff6b00, 0.1, 0.2, 0xff5500, 1.6);
  const teamMat = stdMat(c.primary, 0.3, 0.6);

  // Main cylindrical-tapered bomb warhead
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 1.25, 16), bodyMat);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.52, 16, 12), goldMat);
  nose.position.y = -0.6;
  const band1 = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.06, 8, 20), coreMat);
  band1.rotation.x = Math.PI / 2;
  band1.position.y = -0.15;
  const band2 = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.055, 8, 20), teamMat);
  band2.rotation.x = Math.PI / 2;
  band2.position.y = 0.28;

  // Tail cone + 4 stabilizing fins
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.38, 12), goldMat);
  tail.position.y = 0.78;
  group.add(body, nose, band1, band2, tail);

  for (let i = 0; i < 4; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.52, 0.46), teamMat);
    const angle = (i * Math.PI) / 2;
    fin.position.set(Math.cos(angle) * 0.44, 0.75, Math.sin(angle) * 0.44);
    fin.rotation.y = -angle;
    group.add(fin);
  }

  enableShadows(group);
  return group;
}

/** Glowing 5D Violet-Gold Rage Speed Beacon Amplifier! */
export function createRageBeaconMesh(team: Team = 'player'): THREE.Group {
  const c = getTeamColors(team);
  const group = new THREE.Group();

  const crystalMat = stdMat(0xc084fc, 0.12, 0.3, 0xa855f7, 1.75);
  const goldMat = stdMat(0xf59e0b, 0.2, 0.85, 0xf59e0b, 0.35);
  const teamMat = stdMat(c.primary, 0.3, 0.6);

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.54, 0), crystalMat);
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.06, 8, 22), goldMat);
  ring1.rotation.x = Math.PI / 2;
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.045, 8, 20), teamMat);
  ring2.rotation.y = Math.PI / 4;
  const capTop = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.4, 8), goldMat);
  capTop.position.y = 0.64;
  group.add(core, ring1, ring2, capTop);

  enableShadows(group);
  return group;
}

/** Multi-Pod 5D Cluster Bomb Tactical Shell! */
export function createClusterBombMesh(team: Team = 'player'): THREE.Group {
  const c = getTeamColors(team);
  const group = new THREE.Group();

  const shellMat = stdMat(0x1e293b, 0.28, 0.8);
  const pinkMat = stdMat(0xec4899, 0.15, 0.4, 0xec4899, 1.4);
  const goldMat = stdMat(0xf59e0b, 0.22, 0.85);
  const teamMat = stdMat(c.primary, 0.3, 0.6);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 1.15, 12), shellMat);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.55, 12), pinkMat);
  nose.rotation.x = Math.PI;
  nose.position.y = -0.82;
  group.add(hub, nose);

  // 6 Visible Secondary Explosive Sub-Munition Pods strapped around the hull!
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.72, 8), i % 2 === 0 ? goldMat : teamMat);
    pod.position.set(Math.cos(a) * 0.4, -0.05, Math.sin(a) * 0.4);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), pinkMat);
    tip.position.set(Math.cos(a) * 0.4, -0.41, Math.sin(a) * 0.4);
    group.add(pod, tip);
  }

  enableShadows(group);
  return group;
}

/** Colossal 5D Tactical Ion Nuke Orbital Missile! */
export function createNukeMissileMesh(team: Team = 'player'): THREE.Group {
  const c = getTeamColors(team);
  const group = new THREE.Group();

  const hullMat = stdMat(0x1f2937, 0.25, 0.85);
  const hazardMat = stdMat(0xfacc15, 0.28, 0.65);
  const ionMat = stdMat(0xa3e635, 0.1, 0.2, 0x84cc16, 2.0);
  const teamMat = stdMat(c.primary, 0.3, 0.7);

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 1.65, 16), hullMat);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.78, 16), hazardMat);
  nose.rotation.x = Math.PI;
  nose.position.y = -1.2;

  const glowRing1 = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.075, 8, 20), ionMat);
  glowRing1.rotation.x = Math.PI / 2;
  glowRing1.position.y = -0.35;
  const glowRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.065, 8, 20), ionMat);
  glowRing2.rotation.x = Math.PI / 2;
  glowRing2.position.y = 0.25;

  const tailCone = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 0.4, 14), teamMat);
  tailCone.position.y = 1.0;
  group.add(body, nose, glowRing1, glowRing2, tailCone);

  for (let i = 0; i < 4; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.68, 0.56), i % 2 === 0 ? hazardMat : teamMat);
    const angle = (i * Math.PI) / 2;
    fin.position.set(Math.cos(angle) * 0.48, 0.92, Math.sin(angle) * 0.48);
    fin.rotation.y = -angle;
    group.add(fin);
  }

  enableShadows(group);
  return group;
}

/** Detailed 3D Military Bunker (Guard Bunker or King Command Citadel) */
export function createBunkerRig(
  team: Team,
  isCitadel: boolean,
  concreteTexture: THREE.Texture
): BunkerRig {
  const c = getTeamColors(team);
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

  const concreteMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: concreteTexture,
      roughness: 0.75,
      metalness: 0.15,
    })
  );
  const armorMat = trackMat(stdMat(c.primary, 0.35, 0.55));
  const darkArmorMat = trackMat(stdMat(c.darkArmor, 0.45, 0.45));
  const gunmetalMat = trackMat(stdMat(0x232c3a, 0.3, 0.85));
  const goldMat = trackMat(stdMat(0xf59e0b, 0.25, 0.85));
  const glowMat = stdMat(c.visor, 0.15, 0.2, c.visor, 1.1);

  const baseW = isCitadel ? 3.5 : 2.55;
  const baseH = isCitadel ? 2.15 : 1.65;

  // Armored sloped fortress base
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(baseW * 0.56, baseW * 0.68, baseH, 8),
    concreteMat
  );
  plinth.position.y = baseH * 0.5;
  plinth.rotation.y = Math.PI / 8;
  intactGroup.add(plinth);

  // Colored steel collar & tactical energy strips
  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(baseW * 0.59, baseW * 0.59, 0.28, 8),
    armorMat
  );
  collar.position.y = baseH + 0.08;
  collar.rotation.y = Math.PI / 8;
  intactGroup.add(collar);

  const glowStrip = new THREE.Mesh(
    new THREE.CylinderGeometry(baseW * 0.61, baseW * 0.61, 0.09, 8),
    glowMat
  );
  glowStrip.position.y = baseH * 0.52;
  glowStrip.rotation.y = Math.PI / 8;
  intactGroup.add(glowStrip);

  // 4 Heavy corner armor buttresses
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const buttress = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, baseH * 0.92, 0.58),
      darkArmorMat
    );
    const dist = baseW * 0.52;
    buttress.position.set(Math.cos(a) * dist, baseH * 0.46, Math.sin(a) * dist);
    buttress.rotation.y = -a + Math.PI / 2;
    intactGroup.add(buttress);
  }

  // Sandbag defensive perimeter around front of bunker
  const sandbagMat = stdMat(0xc4a477, 0.88, 0.05);
  const bagCount = isCitadel ? 10 : 8;
  for (let i = 0; i < bagCount; i++) {
    const angle = (i / bagCount) * Math.PI * 2;
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.28, 0.34), sandbagMat);
    const r = baseW * 0.72;
    bag.position.set(Math.cos(angle) * r, 0.14, Math.sin(angle) * r);
    bag.rotation.y = -angle + Math.PI / 2;
    intactGroup.add(bag);
  }

  // Rotating Turret Head
  const turretHead = new THREE.Group();
  turretHead.position.y = baseH + 0.32;
  intactGroup.add(turretHead);

  let radarDish: THREE.Group | undefined;
  const flags: THREE.Object3D[] = [];
  let muzzleL = new THREE.Vector3(-0.28, baseH + 0.72, 1.35);
  let muzzleR = new THREE.Vector3(0.28, baseH + 0.72, 1.35);

  if (isCitadel) {
    // Twin Royal Team Pennant Flags mounted at back corners of the Command Citadel!
    const flagClothMat = stdMat(c.primary, 0.45, 0.15, c.accent, 0.25);
    flagClothMat.side = THREE.DoubleSide;
    const rearZ = team === 'player' ? 1.55 : -1.55;
    [-1.45, 1.45].forEach((fx) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 2.75, 8), goldMat);
      pole.position.set(fx, baseH + 0.7, rearZ);
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), goldMat);
      finial.position.set(fx, baseH + 2.1, rearZ);
      const pennantPivot = new THREE.Group();
      pennantPivot.position.set(fx, baseH + 1.75, rearZ);
      const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.52, 0.045), flagClothMat);
      cloth.position.x = fx > 0 ? 0.48 : -0.48;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.12, 0.055), goldMat);
      stripe.position.x = fx > 0 ? 0.48 : -0.48;
      pennantPivot.add(cloth, stripe);
      flags.push(pennantPivot);
      intactGroup.add(pole, finial, pennantPivot);
    });
    // King Command Citadel: Heavy Armored Twin-Rail Cannon + Gold Crown Emblem + Radar Dish!
    const dome = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.95, 1.75), armorMat);
    dome.position.y = 0.48;
    const roofPlate = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.2, 1.5), goldMat);
    roofPlate.position.y = 1.02;

    const barrelGeo = new THREE.CylinderGeometry(0.14, 0.17, 1.75, 10);
    const bL = new THREE.Mesh(barrelGeo, gunmetalMat);
    bL.rotation.x = Math.PI / 2;
    bL.position.set(-0.36, 0.56, 1.15);
    const bR = new THREE.Mesh(barrelGeo, gunmetalMat);
    bR.rotation.x = Math.PI / 2;
    bR.position.set(0.36, 0.56, 1.15);

    const tipL = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.22, 10), goldMat);
    tipL.rotation.x = Math.PI / 2;
    tipL.position.set(-0.36, 0.56, 1.98);
    const tipR = tipL.clone();
    tipR.position.x = 0.36;

    turretHead.add(dome, roofPlate, bL, bR, tipL, tipR);

    // Rotating Tactical Radar Dish on top of Command Citadel
    radarDish = new THREE.Group();
    radarDish.position.set(0, 1.32, -0.2);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.55, 8), gunmetalMat);
    const dish = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.35, 0.12), goldMat);
    dish.position.set(0, 0.25, 0.12);
    dish.rotation.x = -0.28;
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), glowMat);
    beacon.position.set(0, 0.5, 0);
    radarDish.add(mast, dish, beacon);
    turretHead.add(radarDish);

    muzzleL = new THREE.Vector3(-0.36, baseH + 0.88, 2.05);
    muzzleR = new THREE.Vector3(0.36, baseH + 0.88, 2.05);
  } else {
    // Flanking Guard Bunker: Twin Autogun Turret with Armored Gunner Cupola
    const turretBox = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.72, 1.24), armorMat);
    turretBox.position.y = 0.36;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.18, 0.16), glowMat);
    visor.position.set(0, 0.45, 0.58);
    const barrelGeo = new THREE.CylinderGeometry(0.09, 0.11, 1.3, 8);
    const bL = new THREE.Mesh(barrelGeo, gunmetalMat);
    bL.rotation.x = Math.PI / 2;
    bL.position.set(-0.26, 0.35, 0.86);
    const bR = new THREE.Mesh(barrelGeo, gunmetalMat);
    bR.rotation.x = Math.PI / 2;
    bR.position.set(0.26, 0.35, 0.86);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.18, 10), goldMat);
    cap.position.y = 0.78;
    turretHead.add(turretBox, visor, bL, bR, cap);

    muzzleL = new THREE.Vector3(-0.26, baseH + 0.68, 1.52);
    muzzleR = new THREE.Vector3(0.26, baseH + 0.68, 1.52);
  }

  // Face enemy by default
  turretHead.rotation.y = team === 'player' ? Math.PI : 0;

  // Glowing ground perimeter ring
  const shieldRing = new THREE.Mesh(
    new THREE.RingGeometry(baseW * 0.68, baseW * 0.8, 32),
    new THREE.MeshBasicMaterial({
      color: c.ring,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  shieldRing.rotation.x = -Math.PI / 2;
  shieldRing.position.y = 0.05;
  intactGroup.add(shieldRing);

  // Demolished Rubble Pile (shown after bunker explodes!)
  const charMat = stdMat(0x262626, 0.92, 0.1);
  const rubbleBase = new THREE.Mesh(
    new THREE.CylinderGeometry(baseW * 0.62, baseW * 0.74, 0.38, 8),
    charMat
  );
  rubbleBase.position.y = 0.19;
  ruinGroup.add(rubbleBase);

  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.3;
    const chunk = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.32 + (i % 3) * 0.12, 0),
      i % 2 === 0 ? concreteMat : charMat
    );
    chunk.position.set(Math.cos(a) * (baseW * 0.34), 0.36, Math.sin(a) * (baseW * 0.34));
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

let cachedPortraits: Record<CardId, string> | null = null;

/**
 * Generates crisp studio-lit 3D figurine portrait data URLs for all 8 cards
 * directly from our actual 3D soldier & mega-bomb meshes!
 */
export function generateCardPortraits(): Record<CardId, string> {
  if (cachedPortraits) return cachedPortraits;
  const portraits = {} as Record<CardId, string>;
  const size = 220;

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
  } catch {
    // Graceful fallback if WebGL context limit is hit
    (Object.keys(CARDS) as CardId[]).forEach((id) => {
      portraits[id] = '';
    });
    return portraits;
  }

  renderer.setSize(size, size);
  renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 30);

  const hemi = new THREE.HemisphereLight(0xeef6ff, 0x1e293b, 1.35);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff4d6, 2.3);
  keyLight.position.set(3.5, 5.5, 5.0);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.8);
  rimLight.position.set(-4.0, 3.0, -3.5);
  scene.add(rimLight);

  const cardIds = Object.keys(CARDS) as CardId[];
  for (const id of cardIds) {
    const def = CARDS[id];
    const holder = new THREE.Group();
    rimLight.color.set(def.accentColor);

    if (id === 'megabomb') {
      const bomb = createMegaBombMesh('player');
      bomb.rotation.set(0.32, 0.55, -0.38);
      bomb.position.set(0, 0.05, 0);
      bomb.scale.setScalar(1.08);
      holder.add(bomb);
      camera.position.set(0, 0.4, 4.1);
      camera.lookAt(0, 0.05, 0);
    } else if (id === 'cryo_strike') {
      const bomb = createCryoBombMesh('player');
      bomb.rotation.set(0.32, 0.55, -0.38);
      bomb.position.set(0, 0.05, 0);
      bomb.scale.setScalar(1.1);
      holder.add(bomb);
      camera.position.set(0, 0.4, 4.05);
      camera.lookAt(0, 0.05, 0);
    } else if (id === 'rage_beacon') {
      const beacon = createRageBeaconMesh('player');
      beacon.rotation.set(0.26, 0.48, -0.2);
      beacon.scale.setScalar(1.18);
      holder.add(beacon);
      camera.position.set(0, 0.35, 3.65);
      camera.lookAt(0, 0.05, 0);
    } else if (id === 'cluster_bomb') {
      const cluster = createClusterBombMesh('player');
      cluster.rotation.set(0.3, 0.5, -0.36);
      cluster.scale.setScalar(1.06);
      holder.add(cluster);
      camera.position.set(0, 0.35, 4.15);
      camera.lookAt(0, -0.05, 0);
    } else if (id === 'nuke_missile') {
      const nuke = createNukeMissileMesh('player');
      nuke.rotation.set(0.28, 0.5, -0.38);
      nuke.scale.setScalar(0.92);
      holder.add(nuke);
      camera.position.set(0, 0.35, 4.55);
      camera.lookAt(0, -0.08, 0);
    } else if (id === 'fire_dragon' || id === 'storm_dragon') {
      const dragon = createSoldierRig(id, 'player', false);
      dragon.baseRing.visible = false;
      dragon.root.rotation.set(0.12, -0.45, 0.06);
      if (dragon.leftWing && dragon.rightWing) {
        dragon.leftWing.rotation.z = 0.28;
        dragon.rightWing.rotation.z = -0.28;
      }
      holder.add(dragon.root);
      camera.position.set(0, 1.65, 5.45);
      camera.lookAt(0, 0.32, 0.22);
    } else if (id === 'diamond_golem') {
      const golem = createSoldierRig('diamond_golem', 'player', false);
      golem.baseRing.visible = false;
      golem.root.rotation.y = -0.34;
      holder.add(golem.root);
      camera.position.set(0, 2.25, 6.0);
      camera.lookAt(0, 1.55, 0);
    } else if (id === 'railgun_tank') {
      const tank = createSoldierRig('railgun_tank', 'player', false);
      tank.baseRing.visible = false;
      tank.root.rotation.y = -0.52;
      holder.add(tank.root);
      camera.position.set(0, 1.95, 4.55);
      camera.lookAt(0, 0.62, 0.15);
    } else if (id === 'drone_swarm') {
      const d1 = createSoldierRig('drone_swarm', 'player', false);
      d1.baseRing.visible = false;
      d1.body.position.set(0.3, 0.25, 0.15);
      d1.body.rotation.set(0.24, -0.42, -0.1);
      const d2 = createSoldierRig('drone_swarm', 'player', false);
      d2.baseRing.visible = false;
      d2.body.position.set(-0.55, -0.18, -0.42);
      d2.body.rotation.set(0.18, -0.22, 0.12);
      d2.body.scale.setScalar(0.84);
      holder.add(d1.root, d2.root);
      camera.position.set(0, 0.85, 3.6);
      camera.lookAt(0, 0.05, 0);
    } else if (def.unitKind) {
      const rig = createSoldierRig(def.unitKind, 'player', id === 'paratrooper');
      rig.baseRing.visible = false;
      rig.root.rotation.y = -0.36;
      if (id === 'rifleman' || id === 'pro_archer') {
        // Show crisp 2-hero squad silhouette on card!
        const buddy = createSoldierRig(id, 'player', false);
        buddy.baseRing.visible = false;
        buddy.root.position.set(-0.62, -0.05, -0.45);
        buddy.root.rotation.y = -0.22;
        holder.add(buddy.root);
        rig.root.position.set(0.24, 0, 0.15);
      } else if (id === 'paratrooper' && rig.parachute) {
        rig.parachute.scale.setScalar(0.68);
        rig.parachute.position.y = -0.45;
      }
      holder.add(rig.root);

      const isTitan = id === 'titan_mech';
      const isTall =
        id === 'juggernaut' ||
        id === 'paratrooper' ||
        id === 'minigunner' ||
        id === 'inferno_trooper' ||
        id === 'tesla_trooper';
      camera.position.set(0, isTitan ? 2.15 : isTall ? 1.85 : 1.48, isTitan ? 5.65 : isTall ? 4.95 : 4.05);
      camera.lookAt(0, isTitan ? 1.52 : isTall ? 1.32 : 1.02, 0);
    }

    scene.add(holder);
    renderer.render(scene, camera);
    portraits[id] = renderer.domElement.toDataURL('image/png');
    scene.remove(holder);
  }

  renderer.dispose();
  cachedPortraits = portraits;
  return portraits;
}
