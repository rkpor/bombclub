import * as THREE from 'three';
import {
  ActiveEmote,
  ARENA,
  CameraMode,
  CardId,
  Difficulty,
  EmoteId,
  FloatingCallout,
  FloatingCombatText,
  GamePhase,
  HudSnapshot,
  MapId,
  MatchMode,
  MatchStats,
  MinimapBlip,
  OnlineOpponentInfo,
  Team,
  UnitKind,
} from './types';
import { CARDS, DEFAULT_DECK, getLeveledCardStats } from './cards';
import { MAPS } from './maps';
import { getDefaultCardLevels } from './profile';
import { OnlineSnapshot, OnlineFxEvent } from './network';
import {
  createConcreteTexture,
  createCraterTexture,
  createMapBridgeTexture,
  createMapFloorTexture,
  createMapLiquidTexture,
} from './textures';
import {
  BunkerRig,
  createClusterBombMesh,
  createCryoBombMesh,
  createMegaBombMesh,
  createNukeMissileMesh,
  createRageBeaconMesh,
  createSoldierRig,
  SoldierRig,
} from './soldierModels';
import { soundEngine } from './sound';
import { buildArenaEnvironment } from './arenaBuilder';
import { buildCastleBunkerRig } from './bunkerModels';
import { computeGameplayCameraPose, computeTitleCameraPose, CameraPose } from './cameraFit';
import { triggerTelegramHaptic } from './telegram';

export interface StartMatchOptions {
  difficulty?: Difficulty;
  matchMode?: MatchMode;
  mapId?: MapId;
  eventEnergyMultiplier?: number;
  opponentInfo?: OnlineOpponentInfo | null;
  playerDeck?: CardId[];
  enemyDeck?: CardId[];
  playerCardLevels?: Record<CardId, number>;
  isP2pHost?: boolean;
  onLocalDeploy?: (cardId: CardId, x: number, z: number, level: number) => void;
  onlineSnapshotCb?: (snap: OnlineSnapshot) => void;
  onlineOutcomeCb?: (result: 'victory' | 'defeat' | 'draw') => void;
  onMatchEnd?: (outcome: 'victory' | 'defeat' | 'draw', stats: MatchStats, mode: MatchMode) => void;
}

interface TowerEntity {
  id: string;
  team: Team;
  kind: 'guard_left' | 'guard_right' | 'citadel';
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  active: boolean;
  range: number;
  damage: number;
  attackCooldown: number;
  attackInterval: number;
  fireSide: number;
  radius: number;
  hitFlash: number;
  freezeTimer: number;
  rageTimer: number;
  rig: BunkerRig;
}

interface UnitEntity {
  id: string;
  team: Team;
  cardId: CardId;
  kind: UnitKind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  rotationY: number;
  hp: number;
  maxHp: number;
  damage: number;
  range: number;
  moveSpeed: number;
  aggroRange: number;
  splashRadius: number;
  targetsBuildingsOnly: boolean;
  isFlying: boolean;
  canTargetAir: boolean;
  isHealer: boolean;
  healAmount: number;
  suicideOnAttack: boolean;
  radius: number;
  attackCooldown: number;
  attackInterval: number;
  recoil: number;
  walkPhase: number;
  hitFlash: number;
  freezeTimer: number;
  rageTimer: number;
  infernoTargetId: string | null;
  infernoHeat: number; // 1.0 to 2.8x ramping multiplier!
  shieldPulseRadius: number;
  shieldPulseTimer: number;
  deathExplosionDamage: number;
  deathExplosionRadius: number;
  dropping: boolean;
  dropTime: number;
  rig: SoldierRig;
  alive: boolean;
  dyingTime: number;
}

interface ProjectileEntity {
  id: string;
  team: Team;
  type:
    | 'bullet'
    | 'sniper'
    | 'bomb'
    | 'rocket'
    | 'turret'
    | 'megabomb'
    | 'cryo'
    | 'mortar'
    | 'plasma'
    | 'minigun'
    | 'jet_plasma'
    | 'rage'
    | 'cluster'
    | 'cluster_sub'
    | 'railgun'
    | 'aegis_bolt'
    | 'nuke'
    | 'dragon_fire'
    | 'arrow'
    | 'arcane_fire';
  startX: number;
  startY: number;
  startZ: number;
  x: number;
  y: number;
  z: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  targetUnitId?: string;
  targetTowerId?: string;
  progress: number;
  duration: number;
  arcHeight: number;
  damage: number;
  splashRadius: number;
  towerDamageMultiplier: number;
  freezeDuration?: number;
  rageDuration?: number;
  mesh: THREE.Object3D;
  reticleMesh?: THREE.Object3D;
  smokeTimer: number;
}

interface RageZone {
  team: Team;
  x: number;
  z: number;
  radius: number;
  ttl: number;
  maxTtl: number;
  mesh: THREE.Group;
}

interface WorldFloatingText {
  id: number;
  text: string;
  tone: FloatingCombatText['tone'];
  x: number;
  y: number;
  z: number;
  life: number;
  maxLife: number;
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  spinX: number;
  spinY: number;
}

interface ShockwaveRing {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxScale: number;
}

interface LaserBeam {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface BlastDome {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxScale: number;
}

interface DynamicLight {
  light: THREE.PointLight;
  life: number;
  maxLife: number;
  maxIntensity: number;
}

interface DeckState {
  hand: CardId[];
  queue: CardId[];
  energy: number;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export class BombRoyalEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private mapTextureCache: Partial<
    Record<
      MapId,
      {
        floor: THREE.CanvasTexture;
        liquid: THREE.CanvasTexture;
        bridge: THREE.CanvasTexture;
      }
    >
  > = {};
  private activeLiquidTexture!: THREE.CanvasTexture;
  private concreteTexture!: THREE.CanvasTexture;
  private craterTexture!: THREE.CanvasTexture;
  private eventEnergyMultiplier = 1;

  private mapGroup = new THREE.Group();
  private dynamicGroup = new THREE.Group();
  private fxGroup = new THREE.Group();
  private craterGroup = new THREE.Group();
  private previewGroup = new THREE.Group();

  // Deployment preview meshes
  private deployZonePlayerMesh!: THREE.Mesh;
  private deployZoneLeftUnlockMesh!: THREE.Mesh;
  private deployZoneRightUnlockMesh!: THREE.Mesh;
  private deployZoneDeniedMesh!: THREE.Mesh;
  private targetRingMesh!: THREE.Mesh;
  private splashRingMesh!: THREE.Mesh;
  private previewActiveCard: CardId | null = null;
  private previewValid = false;
  private previewWorldPos = new THREE.Vector3(0, 0, 5);

  // Raycaster
  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  // Entities
  private towers: TowerEntity[] = [];
  private units: UnitEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private particles: Particle[] = [];
  private shockwaves: ShockwaveRing[] = [];
  private beams: LaserBeam[] = [];
  private blastDomes: BlastDome[] = [];
  private rageZones: RageZone[] = [];
  private floatingTexts: WorldFloatingText[] = [];
  private floatingTextId = 1;
  private craters: THREE.Mesh[] = [];
  private dynamicLights: DynamicLight[] = [];
  private ambientEmbers!: THREE.Points;

  // Shared particle geometries
  private sphereGeo = new THREE.SphereGeometry(0.32, 8, 6);
  private boxGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
  private ringGeo = new THREE.RingGeometry(0.75, 1.0, 32);
  private domeGeo = new THREE.SphereGeometry(1, 18, 12);

  // Match State
  private phase: GamePhase = 'title';
  private matchMode: MatchMode = 'skirmish';
  private mapId: MapId = 'normal';
  private opponentInfo: OnlineOpponentInfo | null = null;
  private isP2pHost = false;
  private onlineSnapshotTimer = 0;
  private onlineFxQueue: OnlineFxEvent[] = [];
  private guestMirrors = new Map<string, { tx: number; ty: number; tz: number; trot: number }>();
  private guestProjectiles = new Map<string, { mesh: THREE.Object3D; type: string; tx: number; ty: number; tz: number }>();
  private onLocalDeployCb?: (cardId: CardId, x: number, z: number, level: number) => void;
  private onlineSnapshotCb?: (snap: OnlineSnapshot) => void;
  private onlineOutcomeCb?: (result: 'victory' | 'defeat' | 'draw') => void;
  private onMatchEndCb?: (outcome: 'victory' | 'defeat' | 'draw', stats: MatchStats, mode: MatchMode) => void;

  private difficulty: Difficulty = 'veteran';
  private cameraMode: CameraMode = 'dynamic';
  private timeRemaining: number = ARENA.MATCH_TIME;
  private isOvertime = false;
  private isDoubleEnergy = false;
  private doubleEnergyAnnounced = false;
  private elapsedMatchTime = 0;

  private customPlayerDeck: CardId[] = [...DEFAULT_DECK];
  private customEnemyDeck: CardId[] = [...DEFAULT_DECK];
  private playerCardLevels: Record<CardId, number> = getDefaultCardLevels();
  private playerDeck!: DeckState;
  private enemyDeck!: DeckState;
  private rivalDecisionTimer = 2.0;
  private rivalEmoteTimer = 9.0;
  private titleDemoTimer = 0.25;

  private callout: FloatingCallout | null = null;
  private calloutIdCounter = 1;
  private calloutClearTimer = 0;
  private activeEmotes: Array<ActiveEmote & { ttl: number }> = [];
  private emoteIdCounter = 1;

  // Multi-kill Combo tracker
  private recentKills = 0;
  private comboTimer = 0;

  private stats: MatchStats = {
    playerStars: 0,
    enemyStars: 0,
    damageDealt: 0,
    unitsDeployed: 0,
    bombsDropped: 0,
    enemyUnitsDefeated: 0,
    matchDuration: 0,
    towersDestroyed: 0,
    mapId: 'normal',
  };

  // 5D Camera & Juice state
  private pointerNdc = { x: 0, y: 0 };
  private cameraShake = 0;
  private cameraFocusKick = new THREE.Vector3();
  private slowMoTimer = 0;
  private atmosphereBlend = 0; // 0 = normal mood, 1 = fiery 2X overdrive
  private idCounter = 1;

  // Loop
  private rafId = 0;
  private lastTime = 0;
  private hudEmitAccum = 0;
  private destroyed = false;

  // Animated scenic environment references
  private animatedFlags: THREE.Object3D[] = [];
  private animatedTorchFlames: THREE.Mesh[] = [];
  private animatedClouds: Array<{ mesh: THREE.Object3D; speed: number }> = [];
  private breathingDragons: THREE.Object3D[] = [];
  private waterfallMistTimer = 0;
  private victoryFireworkTimer = 0;

  // Color helpers for atmosphere lerp across all 9 seasonal & pro maps (zero per-frame allocations)
  private baseSkyColor = new THREE.Color(0x16263d);
  private baseSunColor = new THREE.Color(0xfff5dc);
  private workingSkyColor = new THREE.Color(0x16263d);
  private workingSunColor = new THREE.Color(0xfff5dc);
  private cachedPose: CameraPose | null = null;
  private cachedPoseKey = "";
  private overdriveSky = new THREE.Color(0x2e120d);
  private overdriveSun = new THREE.Color(0xff8c42);

  constructor(container: HTMLElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.initRendererAndScene();
    this.buildArenaDiorama();
    this.buildDeploymentPreview();
    this.resetDecks();
    this.spawnTowers();
    this.emitHud();

    window.addEventListener('resize', this.handleResize);
    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  private initRendererAndScene() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.16;

    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = this.baseSkyColor.clone();
    this.scene.fog = new THREE.FogExp2(0x16263d, 0.0115);

    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.5, 140);
    this.camera.position.set(0, 23.5, 22.5);
    this.camera.lookAt(0, 0, 1.5);

    // Three-point rich sunlit diorama lighting
    this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x3b4d32, 0.95);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff5dc, 2.15);
    this.sunLight.position.set(16, 28, 14);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 6;
    this.sunLight.shadow.camera.far = 70;
    this.sunLight.shadow.camera.left = -16;
    this.sunLight.shadow.camera.right = 16;
    this.sunLight.shadow.camera.top = 20;
    this.sunLight.shadow.camera.bottom = -20;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0x38bdf8, 0.62);
    this.rimLight.position.set(-18, 12, -16);
    this.scene.add(this.rimLight);

    // Pooled dynamic explosion point lights (5D blast illumination!)
    for (let i = 0; i < 3; i++) {
      const pl = new THREE.PointLight(0xff7a1a, 0, 14, 1.6);
      pl.position.set(0, -10, 0);
      this.scene.add(pl);
      this.dynamicLights.push({ light: pl, life: 0, maxLife: 0.4, maxIntensity: 0 });
    }

    this.scene.add(this.mapGroup);
    this.scene.add(this.dynamicGroup);
    this.scene.add(this.craterGroup);
    this.scene.add(this.fxGroup);
    this.scene.add(this.previewGroup);
  }

  private getMapTextures(mapId: MapId) {
    if (!this.mapTextureCache[mapId]) {
      this.mapTextureCache[mapId] = {
        floor: createMapFloorTexture(mapId),
        liquid: createMapLiquidTexture(mapId),
        bridge: createMapBridgeTexture(mapId),
      };
    }
    return this.mapTextureCache[mapId]!;
  }

  private buildArenaDiorama() {
    this.concreteTexture = createConcreteTexture();
    this.craterTexture = createCraterTexture();

    // 5D Seasonal Particles (Snowflakes, Spring Petals, Nowruz Gold, Volcanic Embers!)
    const emberCount = 160;
    const positions = new Float32Array(emberCount * 3);
    for (let i = 0; i < emberCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 28;
      positions[i * 3 + 1] = 0.6 + Math.random() * 13;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 34;
    }
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const emberMat = new THREE.PointsMaterial({
      color: 0xffd27d,
      size: 0.18,
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.ambientEmbers = new THREE.Points(emberGeo, emberMat);
    this.scene.add(this.ambientEmbers);

    this.rebuildMapGeometry(this.mapId);
  }

  private disposeObject3D(obj: THREE.Object3D) {
    const sharedGeos = new Set<THREE.BufferGeometry>([
      this.sphereGeo,
      this.boxGeo,
      this.ringGeo,
      this.domeGeo,
    ]);
    obj.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh) {
        if (mesh.geometry && !sharedGeos.has(mesh.geometry)) {
          mesh.geometry.dispose();
        }
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (m) m.dispose();
        }
      }
    });
  }

  private rebuildMapGeometry(mapId: MapId) {
    while (this.mapGroup.children.length > 0) {
      const child = this.mapGroup.children[0];
      this.mapGroup.remove(child);
      this.disposeObject3D(child);
    }

    const def = MAPS[mapId];
    const tex = this.getMapTextures(mapId);
    this.activeLiquidTexture = tex.liquid;
    this.baseSkyColor.setHex(def.skyHex);
    this.baseSunColor.setHex(def.sunHex);

    this.rimLight.color.setHex(def.rimHex);
    this.rimLight.intensity = def.rimIntensity;
    this.hemiLight.groundColor.setHex(def.groundHemisphereHex);
    if (this.ambientEmbers) {
      const pm = this.ambientEmbers.material as THREE.PointsMaterial;
      pm.color.setHex(def.particleHex);
      pm.size = def.particleSize;
      // Clean natural lighting motes on grass/sky maps; rich visible flakes on snow & blossom maps!
      pm.opacity =
        def.style === 'snow_palace' || def.style === 'xmas_palace'
          ? 0.85
          : def.style === 'blossom' || def.style === 'nowruz_fest'
          ? 0.72
          : 0.26;
      if (def.style === 'classic_green' || def.style === 'dragon_island') {
        pm.color.setHex(0xfff3a1);
        pm.size = 0.12;
      }
    }

    const handles = buildArenaEnvironment(this.mapGroup, mapId, tex.floor, tex.liquid, tex.bridge);
    this.animatedFlags = handles.animatedFlags;
    this.animatedTorchFlames = handles.animatedTorchFlames;
    this.animatedClouds = handles.animatedClouds;
    this.breathingDragons = handles.breathingDragons;

    // Invalidate cached camera pose when map changes (3-bridge vs 2-bridge framing stays crisp)
    this.cachedPoseKey = '';
  }

  private buildDeploymentPreview() {
    this.previewGroup.visible = false;

    const validMat = new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const deniedMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    // Player base half (Z: +1.6 to +14.6)
    this.deployZonePlayerMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(ARENA.WIDTH - 0.4, 13.0),
      validMat
    );
    this.deployZonePlayerMesh.rotation.x = -Math.PI / 2;
    this.deployZonePlayerMesh.position.set(0, 0.06, 8.1);

    // Unlocked Left Enemy Pocket (X: -8.8 to 0, Z: -6.2 to -1.6)
    this.deployZoneLeftUnlockMesh = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 4.6), validMat);
    this.deployZoneLeftUnlockMesh.rotation.x = -Math.PI / 2;
    this.deployZoneLeftUnlockMesh.position.set(-4.4, 0.06, -3.9);

    // Unlocked Right Enemy Pocket (X: 0 to +8.8, Z: -6.2 to -1.6)
    this.deployZoneRightUnlockMesh = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 4.6), validMat);
    this.deployZoneRightUnlockMesh.rotation.x = -Math.PI / 2;
    this.deployZoneRightUnlockMesh.position.set(4.4, 0.06, -3.9);

    // Enemy restricted zone overlay
    this.deployZoneDeniedMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(ARENA.WIDTH - 0.4, 13.0),
      deniedMat
    );
    this.deployZoneDeniedMesh.rotation.x = -Math.PI / 2;
    this.deployZoneDeniedMesh.position.set(0, 0.055, -8.1);

    // Target holographic deploy ring
    this.targetRingMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.65, 0.92, 32),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.targetRingMesh.rotation.x = -Math.PI / 2;
    this.targetRingMesh.position.y = 0.09;

    // Outer AoE splash radius preview ring (for Mega Bomb / Bomber / RPG)
    this.splashRingMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.92, 1.0, 40),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.splashRingMesh.rotation.x = -Math.PI / 2;
    this.splashRingMesh.position.y = 0.085;

    this.previewGroup.add(
      this.deployZonePlayerMesh,
      this.deployZoneLeftUnlockMesh,
      this.deployZoneRightUnlockMesh,
      this.deployZoneDeniedMesh,
      this.targetRingMesh,
      this.splashRingMesh
    );
  }

  private resetDecks() {
    const safePlayer = this.customPlayerDeck.length === 8 ? this.customPlayerDeck : DEFAULT_DECK;
    const safeEnemy = this.customEnemyDeck.length === 8 ? this.customEnemyDeck : DEFAULT_DECK;
    const pCards = shuffle([...safePlayer]);
    const eCards = shuffle([...safeEnemy]);
    this.playerDeck = {
      hand: pCards.slice(0, 4),
      queue: pCards.slice(4),
      energy: 5.0,
    };
    this.enemyDeck = {
      hand: eCards.slice(0, 4),
      queue: eCards.slice(4),
      energy: 5.0,
    };
  }

  public setPlayerDeck(deck: CardId[]) {
    if (deck.length === 8) {
      this.customPlayerDeck = [...deck];
    }
  }

  private clearDynamicEntities() {
    this.towers.forEach((t) => {
      this.dynamicGroup.remove(t.rig.root);
      this.disposeObject3D(t.rig.root);
    });
    this.units.forEach((u) => {
      this.dynamicGroup.remove(u.rig.root);
      this.disposeObject3D(u.rig.root);
    });
    this.projectiles.forEach((p) => {
      this.fxGroup.remove(p.mesh);
      this.disposeObject3D(p.mesh);
      if (p.reticleMesh) {
        this.fxGroup.remove(p.reticleMesh);
        this.disposeObject3D(p.reticleMesh);
      }
    });
    this.particles.forEach((p) => {
      this.fxGroup.remove(p.mesh);
      this.disposeObject3D(p.mesh);
    });
    this.shockwaves.forEach((s) => {
      this.fxGroup.remove(s.mesh);
      this.disposeObject3D(s.mesh);
    });
    this.beams.forEach((b) => {
      this.fxGroup.remove(b.mesh);
      this.disposeObject3D(b.mesh);
    });
    this.blastDomes.forEach((d) => {
      this.fxGroup.remove(d.mesh);
      this.disposeObject3D(d.mesh);
    });
    this.rageZones.forEach((rz) => {
      this.fxGroup.remove(rz.mesh);
      this.disposeObject3D(rz.mesh);
    });
    this.craters.forEach((c) => {
      this.craterGroup.remove(c);
      this.disposeObject3D(c);
    });

    this.towers = [];
    this.units = [];
    this.projectiles = [];
    this.particles = [];
    this.shockwaves = [];
    this.beams = [];
    this.blastDomes = [];
    this.rageZones = [];
    this.floatingTexts = [];
    this.craters = [];
    this.guestMirrors.clear();
    this.guestProjectiles.forEach((gp) => {
      this.fxGroup.remove(gp.mesh);
      this.disposeObject3D(gp.mesh);
    });
    this.guestProjectiles.clear();
    this.onlineFxQueue = [];
  }

  public setMap(mapId: MapId) {
    if (this.mapId === mapId) return;
    this.mapId = mapId;
    this.rebuildMapGeometry(mapId);
    this.emitHud();
  }

  public setCardLevels(levels: Record<CardId, number>) {
    this.playerCardLevels = { ...levels };
    this.emitHud();
  }

  private spawnTowers() {
    const specs: Array<{
      id: string;
      team: Team;
      kind: 'guard_left' | 'guard_right' | 'citadel';
      pos: { x: number; z: number };
      hp: number;
      damage: number;
      range: number;
      interval: number;
      radius: number;
    }> = [
      {
        id: 'p_left',
        team: 'player',
        kind: 'guard_left',
        pos: ARENA.PLAYER_GUARD_LEFT,
        hp: 1450,
        damage: 62,
        range: 6.7,
        interval: 0.78,
        radius: 1.26,
      },
      {
        id: 'p_right',
        team: 'player',
        kind: 'guard_right',
        pos: ARENA.PLAYER_GUARD_RIGHT,
        hp: 1450,
        damage: 62,
        range: 6.7,
        interval: 0.78,
        radius: 1.26,
      },
      {
        id: 'p_citadel',
        team: 'player',
        kind: 'citadel',
        pos: ARENA.PLAYER_CITADEL,
        hp: 2650,
        damage: 86,
        range: 7.4,
        interval: 0.88,
        radius: 1.72,
      },
      {
        id: 'e_left',
        team: 'enemy',
        kind: 'guard_left',
        pos: ARENA.ENEMY_GUARD_LEFT,
        hp: 1450,
        damage: 62,
        range: 6.7,
        interval: 0.78,
        radius: 1.26,
      },
      {
        id: 'e_right',
        team: 'enemy',
        kind: 'guard_right',
        pos: ARENA.ENEMY_GUARD_RIGHT,
        hp: 1450,
        damage: 62,
        range: 6.7,
        interval: 0.78,
        radius: 1.26,
      },
      {
        id: 'e_citadel',
        team: 'enemy',
        kind: 'citadel',
        pos: ARENA.ENEMY_CITADEL,
        hp: 2650,
        damage: 86,
        range: 7.4,
        interval: 0.88,
        radius: 1.72,
      },
    ];

    for (const s of specs) {
      const rig = buildCastleBunkerRig(s.team, s.kind === 'citadel', this.concreteTexture, this.mapId);
      rig.root.position.set(s.pos.x, 0, s.pos.z);
      this.dynamicGroup.add(rig.root);

      this.towers.push({
        id: s.id,
        team: s.team,
        kind: s.kind,
        x: s.pos.x,
        z: s.pos.z,
        hp: s.hp,
        maxHp: s.hp,
        alive: true,
        active: s.kind !== 'citadel', // Citadel activates on damage or guard tower loss!
        range: s.range,
        damage: s.damage,
        attackCooldown: 0.3,
        attackInterval: s.interval,
        fireSide: 1,
        radius: s.radius,
        hitFlash: 0,
        freezeTimer: 0,
        rageTimer: 0,
        rig,
      });
    }
  }

  // ==================== PUBLIC CONTROLS ====================

  public startMatch(opts?: Difficulty | StartMatchOptions) {
    const config: StartMatchOptions =
      typeof opts === 'string' ? { difficulty: opts } : opts ?? {};

    if (config.difficulty) this.difficulty = config.difficulty;
    this.matchMode = config.matchMode ?? 'skirmish';
    this.opponentInfo = config.opponentInfo ?? null;
    this.isP2pHost = !!config.isP2pHost;
    this.onLocalDeployCb = config.onLocalDeploy;
    this.onlineSnapshotCb = config.onlineSnapshotCb;
    this.onlineOutcomeCb = config.onlineOutcomeCb;
    this.onMatchEndCb = config.onMatchEnd;

    if (config.mapId && config.mapId !== this.mapId) {
      this.mapId = config.mapId;
      this.rebuildMapGeometry(this.mapId);
    }
    this.eventEnergyMultiplier = config.eventEnergyMultiplier ?? 1;
    if (config.playerCardLevels) {
      this.playerCardLevels = { ...config.playerCardLevels };
    }
    if (config.playerDeck && config.playerDeck.length === 8) {
      this.customPlayerDeck = [...config.playerDeck];
    }
    if (config.enemyDeck && config.enemyDeck.length === 8) {
      this.customEnemyDeck = [...config.enemyDeck];
    } else {
      this.customEnemyDeck = [...DEFAULT_DECK];
    }

    soundEngine.unlock();
    soundEngine.setBattleSilent(false);
    soundEngine.playDeploy(false);

    this.clearDynamicEntities();
    this.resetDecks();
    this.spawnTowers();

    this.phase = 'playing';
    this.timeRemaining = ARENA.MATCH_TIME;
    this.isOvertime = false;
    this.isDoubleEnergy = false;
    this.doubleEnergyAnnounced = false;
    this.elapsedMatchTime = 0;
    this.onlineSnapshotTimer = 0;
    this.onlineFxQueue = [];
    this.activeEmotes = [];
    this.recentKills = 0;
    this.comboTimer = 0;
    this.rivalDecisionTimer =
      this.matchMode === 'online_ranked'
        ? 1.5
        : this.difficulty === 'recruit'
        ? 3.2
        : this.difficulty === 'veteran'
        ? 2.1
        : 1.4;
    this.rivalEmoteTimer = 8.0;
    this.cameraShake = 0;
    this.slowMoTimer = 0;
    this.previewActiveCard = null;
    this.previewGroup.visible = false;

    this.stats = {
      playerStars: 0,
      enemyStars: 0,
      damageDealt: 0,
      unitsDeployed: 0,
      bombsDropped: 0,
      enemyUnitsDefeated: 0,
      matchDuration: 0,
      towersDestroyed: 0,
      mapId: this.mapId,
    };

    if (this.matchMode === 'online_p2p') {
      this.triggerCallout(
        `نبرد آنلاین زنده با ${this.opponentInfo?.name ?? 'حریف'}!`,
        `LIVE 1V1 VS ${this.opponentInfo?.name ?? 'OPPONENT'}!`,
        'cyan'
      );
    } else if (this.matchMode === 'online_ranked') {
      this.triggerCallout(
        `رقابت رنکد — روبه‌روی ${this.opponentInfo?.name ?? 'فرمانده رقیب'}!`,
        `RANKED MATCH VS ${this.opponentInfo?.name ?? 'RIVAL'}`,
        'gold'
      );
    } else {
      const mDef = MAPS[this.mapId];
      this.triggerCallout(
        `${mDef.emoji} نبرد در ${mDef.nameFa} شروع شد!`,
        `${mDef.emoji} BATTLE ON ${mDef.nameEn.toUpperCase()}!`,
        this.mapId === 'cyber' || this.mapId === 'winter' ? 'cyan' : 'gold'
      );
    }
    this.emitHud();
  }

  public updateOpponentPing(pingMs: number) {
    if (this.opponentInfo) {
      this.opponentInfo = { ...this.opponentInfo, pingMs };
    }
  }

  public triggerEmote(team: Team, emote: EmoteId) {
    soundEngine.playEmote();
    this.activeEmotes = this.activeEmotes.filter((e) => e.team !== team);
    this.activeEmotes.push({
      id: this.emoteIdCounter++,
      team,
      emote,
      ttl: 2.45,
    });
    this.emitHud();
  }

  /** Host receives a card deployment from the Guest (coordinates sent in Guest's local view, z > 0 side). */
  public applyOnlineDeployOnHost(cardId: CardId, guestLocalX: number, guestLocalZ: number, level = 1) {
    if (this.phase !== 'playing' || this.matchMode !== 'online_p2p' || !this.isP2pHost) return;
    const card = CARDS[cardId];
    if (!card) return;

    // 180-degree table rotation into Host's world: Guest sits opposite Host!
    let hx = THREE.MathUtils.clamp(-guestLocalX, -ARENA.HALF_W + 0.65, ARENA.HALF_W - 0.65);
    let hz = THREE.MathUtils.clamp(-guestLocalZ, -ARENA.HALF_L + 0.65, ARENA.HALF_L - 0.65);

    // Ground troops never spawn inside water/lava
    if (!card.isFlying && !this.isOnAnyBridgeX(hx) && Math.abs(hz) < ARENA.RIVER_HALF_W + 0.3) {
      hz = hz >= 0 ? ARENA.RIVER_HALF_W + 0.35 : -(ARENA.RIVER_HALF_W + 0.35);
    }

    // On Host, Guest's troops belong to 'enemy' (top/red), marching toward Host's towers!
    this.spawnCardAction('enemy', cardId, hx, hz, level);
    this.sendOnlineSnapshotNow();
  }

  /** Guest receives an authoritative battle snapshot from Host and maps it into Guest's local perspective. */
  public applyOnlineSnapshotOnGuest(snap: OnlineSnapshot) {
    if (this.phase !== 'playing' || this.matchMode !== 'online_p2p' || this.isP2pHost || !snap) return;

    this.timeRemaining = snap.timeRemaining;
    this.isOvertime = snap.isOvertime;
    this.isDoubleEnergy = snap.isDoubleEnergy;

    // 1. Sync Towers by mirrored position & mapped team
    for (const ts of snap.towers) {
      const gx = -ts.x;
      const gz = -ts.z;
      const mappedTeam: Team = ts.team === 'player' ? 'enemy' : 'player';
      const localTower = this.towers.find(
        (t) => t.team === mappedTeam && Math.abs(t.x - gx) < 1.2 && Math.abs(t.z - gz) < 2.5
      );
      if (!localTower) continue;

      localTower.maxHp = ts.maxHp;
      localTower.hp = ts.hp;
      localTower.active = ts.active;
      if (!ts.alive && localTower.alive) {
        this.collapseOnlineTowerLocal(localTower);
      }
    }

    // 2. Sync Units (smoothly interpolated in updateOnlineGuestMirror)
    const seenIds = new Set<string>();
    for (const us of snap.units) {
      seenIds.add(us.id);
      const gx = -us.x;
      const gz = -us.z;
      const grot = us.rot + Math.PI;
      const gteam: Team = us.team === 'player' ? 'enemy' : 'player';

      let u = this.units.find((ex) => ex.id === us.id);
      if (!u) {
        u = this.makeOnlineGuestUnit(us, gteam, gx, us.y, gz, grot);
        this.units.push(u);
        this.guestMirrors.set(us.id, { tx: gx, ty: us.y, tz: gz, trot: grot });
      } else {
        const m = this.guestMirrors.get(us.id);
        if (m) {
          m.tx = gx;
          m.ty = us.y;
          m.tz = gz;
          m.trot = grot;
        }
      }

      const prevHp = u.hp;
      u.hp = Math.max(0, Math.ceil(us.hp));
      u.maxHp = us.maxHp;
      if (u.hp < prevHp) {
        u.hitFlash = 0.7;
      }
      u.freezeTimer = us.fz ? 0.3 : 0;
      u.rageTimer = us.rg ? 0.3 : 0;

      if (u.dropping && !us.drop) {
        u.dropping = false;
        if (u.rig.parachute) u.rig.parachute.visible = false;
        this.spawnShockwave(u.x, u.z, 1.35, 0xe2e8f0, 0.35);
      }
    }

    // Remove units that are gone from authoritative state
    this.units = this.units.filter((u) => {
      if (!seenIds.has(u.id)) {
        this.dynamicGroup.remove(u.rig.root);
        this.disposeObject3D(u.rig.root);
        this.guestMirrors.delete(u.id);
        return false;
      }
      return true;
    });

    // 3. Sync Projectile visual positions (Guest never simulates damage!)
    const seenProj = new Set<string>();
    for (const ps of snap.projectiles) {
      seenProj.add(ps.id);
      const gx = -ps.x;
      const gz = -ps.z;
      const existing = this.guestProjectiles.get(ps.id);
      if (existing) {
        existing.tx = gx;
        existing.ty = ps.y;
        existing.tz = gz;
      } else {
        const meshObj = this.createOnlineGuestProjMesh(ps.type);
        meshObj.position.set(gx, ps.y, gz);
        this.fxGroup.add(meshObj);
        this.guestProjectiles.set(ps.id, { mesh: meshObj, tx: gx, ty: ps.y, tz: gz, type: ps.type });
      }
    }
    this.guestProjectiles.forEach((gp, pid) => {
      if (!seenProj.has(pid)) {
        this.fxGroup.remove(gp.mesh);
        this.disposeObject3D(gp.mesh);
        this.guestProjectiles.delete(pid);
      }
    });

    // 4. Play non-gameplay VFX & Sound events sent by Host!
    if (snap.fx) {
      for (const ev of snap.fx) {
        this.playOnlineFxEvent(ev, -ev.x, -ev.z);
      }
    }
  }

  private makeOnlineGuestUnit(us: { id: string; cardId: CardId }, gteam: Team, gx: number, gy: number, gz: number, grot: number): UnitEntity {
    const card = CARDS[us.cardId];
    const kind = card.unitKind ?? 'rifleman';
    const gyClamped = typeof gy === 'number' ? gy : 0;
    const rig = createSoldierRig(kind, gteam, false);
    rig.root.position.set(gx, gyClamped, gz);
    rig.root.rotation.y = grot;
    this.dynamicGroup.add(rig.root);
    return {
      id: us.id,
      team: gteam,
      cardId: us.cardId,
      kind,
      x: gx,
      y: gyClamped,
      z: gz,
      vx: 0,
      vz: 0,
      rotationY: grot,
      hp: card.hp,
      maxHp: card.hp,
      damage: 0,
      range: card.range,
      moveSpeed: card.moveSpeed,
      aggroRange: card.aggroRange,
      splashRadius: 0,
      targetsBuildingsOnly: false,
      isFlying: !!card.isFlying || !!card.isDragon,
      canTargetAir: false,
      isHealer: false,
      healAmount: 0,
      suicideOnAttack: false,
      radius: card.radius,
      attackCooldown: 0,
      attackInterval: 1,
      recoil: 0,
      walkPhase: Math.random() * Math.PI * 2,
      hitFlash: 0,
      freezeTimer: 0,
      rageTimer: 0,
      infernoTargetId: null,
      infernoHeat: 1,
      shieldPulseRadius: 0,
      shieldPulseTimer: 99,
      deathExplosionDamage: 0,
      deathExplosionRadius: 0,
      dropping: false,
      dropTime: 0,
      rig,
      alive: true,
      dyingTime: 0,
    };
  }

  private createOnlineGuestProjMesh(type: string): THREE.Object3D {
    if (type === 'megabomb' || type === 'cluster') {
      const m = createMegaBombMesh('enemy');
      m.scale.setScalar(1.1);
      return m;
    }
    if (type === 'cryo') {
      return createCryoBombMesh('player');
    }
    if (type === 'nuke') {
      const m = createNukeMissileMesh('enemy');
      m.scale.setScalar(1.3);
      return m;
    }
    if (type === 'plasma' || type === 'dragon_fire' || type === 'arcane_fire') {
      return new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 10, 8),
        new THREE.MeshBasicMaterial({ color: type === 'plasma' ? 0x38f9ff : 0xff8c1a })
      );
    }
    if (type === 'bomb' || type === 'mortar') {
      return new THREE.Mesh(
        new THREE.SphereGeometry(0.26, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.5 })
      );
    }
    if (type === 'rocket') {
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.12, 0.7, 8),
        new THREE.MeshStandardMaterial({ color: 0xef4444 })
      );
      m.rotation.x = Math.PI / 2;
      return m;
    }
    return new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.09, 0.55),
      new THREE.MeshBasicMaterial({ color: 0xfca5a5 })
    );
  }

  private collapseOnlineTowerLocal(t: TowerEntity) {
    if (!t.alive) return;
    t.alive = false;
    t.hp = 0;
    t.rig.intactGroup.visible = false;
    t.rig.ruinGroup.visible = true;
    soundEngine.playExplosion('tower');
    triggerTelegramHaptic('heavy');
    this.cameraShake = 1.4;
    this.spawnDynamicLight(t.x, 3.0, t.z, 0xff6a00, 26, 0.9);
    this.spawnBlastDome(t.x, t.z, 4.2, 0xff6a00, 0.6);
    this.spawnExplosionParticles(t.x, 1.4, t.z, 2.8, 'mega');
    this.spawnShockwave(t.x, t.z, 5.2, 0xfbbf24, 0.7);
    this.stampCrater(t.x, t.z, 4.2);
  }

  private updateOnlineGuestMirror(dt: number) {
    const moveSmooth = 1 - Math.exp(-dt * 13);
    for (const u of this.units) {
      const m = this.guestMirrors.get(u.id);
      if (!m) continue;

      const ox = u.x;
      const oz = u.z;
      u.x = THREE.MathUtils.lerp(u.x, m.tx, moveSmooth);
      u.y = THREE.MathUtils.lerp(u.y, m.ty, moveSmooth);
      u.z = THREE.MathUtils.lerp(u.z, m.tz, moveSmooth);
      u.rotationY = this.lerpAngle(u.rotationY, m.trot, dt * 12);

      const moved = Math.hypot(u.x - ox, u.z - oz);
      u.hitFlash = Math.max(0, u.hitFlash - dt * 5);
      this.applyEntityVisualTint(u.rig.hitFlashMaterials, u.hitFlash, u.freezeTimer > 0, u.rageTimer > 0);

      // Smooth parachute & wing/propeller animation on Guest mirror
      if (u.rig.parachute && u.rig.parachute.visible) {
        u.rig.parachute.visible = u.y > 0.5;
      }
      if (u.rig.propellers) {
        for (const pr of u.rig.propellers) pr.rotation.y += dt * 24;
      }
      if (u.rig.leftWing && u.rig.rightWing) {
        const flap = Math.sin(performance.now() * 0.009) * 0.5;
        u.rig.leftWing.rotation.z = flap;
        u.rig.rightWing.rotation.z = -flap;
      }

      if (!u.isFlying && moved > 0.002 && u.freezeTimer <= 0) {
        u.walkPhase += moved * 9.5;
        const stride = Math.sin(u.walkPhase) * 0.42;
        u.rig.leftLeg.rotation.x = stride;
        u.rig.rightLeg.rotation.x = -stride;
        u.rig.body.position.y = Math.abs(Math.sin(u.walkPhase)) * 0.04;
        u.rig.body.rotation.z = Math.sin(u.walkPhase) * 0.025;
      } else {
        u.rig.leftLeg.rotation.x = THREE.MathUtils.lerp(u.rig.leftLeg.rotation.x, 0, dt * 8);
        u.rig.rightLeg.rotation.x = THREE.MathUtils.lerp(u.rig.rightLeg.rotation.x, 0, dt * 8);
      }

      u.rig.root.position.set(u.x, u.y, u.z);
      u.rig.root.rotation.y = u.rotationY;
    }

    // Smoothly interpolate projectile meshes to latest snapshot points
    const projSmooth = 1 - Math.exp(-dt * 22);
    this.guestProjectiles.forEach((gp) => {
      gp.mesh.position.lerp(new THREE.Vector3(gp.tx, gp.ty, gp.tz), projSmooth);
      gp.mesh.rotation.y += dt * 5;
    });
  }

  private updateOnlineGuestLocal(dt: number) {
    // Local responsive energy charging (identical pace formula as Host, synced 2X Overdrive!)
    const mapBoost = MAPS[this.mapId].energyMultiplier;
    const mult = (this.isDoubleEnergy ? 2.0 : 1.0) * mapBoost * this.eventEnergyMultiplier;
    this.playerDeck.energy = Math.min(
      ARENA.MAX_ENERGY,
      this.playerDeck.energy + ARENA.BASE_ENERGY_RATE * mult * dt
    );
    // Gentle clock drift between snapshots (snapshots overwrite authoritatively every 0.12s)
    this.timeRemaining = Math.max(0, this.timeRemaining - dt * 0.85);
  }

  private updateOnlinePlayerEnergy(dt: number) {
    const mapBoost = MAPS[this.mapId].energyMultiplier;
    const mult = (this.isDoubleEnergy ? 2.0 : 1.0) * mapBoost * this.eventEnergyMultiplier;
    this.playerDeck.energy = Math.min(
      ARENA.MAX_ENERGY,
      this.playerDeck.energy + ARENA.BASE_ENERGY_RATE * mult * dt
    );
  }

  private updateOnlineHostSync(dt: number) {
    this.onlineSnapshotTimer += dt;
    if (this.onlineSnapshotTimer >= 0.12) {
      this.onlineSnapshotTimer = 0;
      this.sendOnlineSnapshotNow();
    }
  }

  private sendOnlineSnapshotNow() {
    if (!this.onlineSnapshotCb || this.matchMode !== 'online_p2p' || !this.isP2pHost) return;
    const snap: OnlineSnapshot = {
      timeRemaining: this.timeRemaining,
      isOvertime: this.isOvertime,
      isDoubleEnergy: this.isDoubleEnergy,
      units: this.units
        .filter((u) => u.alive)
        .map((u) => ({
          id: u.id,
          cardId: u.cardId,
          team: u.team,
          x: Math.round(u.x * 10) / 10,
          y: Math.round(u.y * 10) / 10,
          z: Math.round(u.z * 10) / 10,
          rot: Math.round(u.rotationY * 20) / 20,
          hp: Math.ceil(u.hp),
          maxHp: u.maxHp,
          fz: u.freezeTimer > 0,
          rg: u.rageTimer > 0,
          drop: u.dropping,
        })),
      towers: this.towers.map((t) => ({
        kind: t.kind,
        team: t.team,
        x: t.x,
        z: t.z,
        hp: Math.ceil(t.hp),
        maxHp: t.maxHp,
        alive: t.alive,
        active: t.active,
      })),
      projectiles: this.projectiles.map((p) => ({
        id: p.id,
        type: p.type,
        x: Math.round(p.x * 10) / 10,
        y: Math.round(p.y * 10) / 10,
        z: Math.round(p.z * 10) / 10,
      })),
      fx: this.onlineFxQueue.splice(0, this.onlineFxQueue.length),
    };
    this.onlineSnapshotCb(snap);
  }

  private pushOnlineFx(ev: OnlineFxEvent) {
    if (this.matchMode !== 'online_p2p' || !this.isP2pHost) return;
    if (this.onlineFxQueue.length > 60) return;
    this.onlineFxQueue.push(ev);
  }

  private playOnlineFxEvent(ev: OnlineFxEvent, gx: number, gz: number) {
    if (ev.kind === 'boom_small') {
      soundEngine.playExplosion('small');
      this.spawnExplosionParticles(gx, 0.5, gz, 1.0, 'small');
      this.spawnBlastDome(gx, gz, 1.3, 0xff8c1a, 0.3);
    } else if (ev.kind === 'boom_med') {
      soundEngine.playExplosion('medium');
      this.spawnExplosionParticles(gx, 0.6, gz, 1.5, 'medium');
      this.spawnBlastDome(gx, gz, 1.8, 0xff7b00, 0.34);
      this.spawnShockwave(gx, gz, 2.2, 0xfb923c, 0.38);
    } else if (ev.kind === 'boom_mega') {
      soundEngine.playExplosion('mega');
      this.cameraShake = Math.max(this.cameraShake, 1.1);
      this.spawnExplosionParticles(gx, 0.7, gz, 2.5, 'mega');
      this.spawnBlastDome(gx, gz, 3.6, ev.color ?? 0xff7b00, 0.55);
      this.spawnShockwave(gx, gz, 4.8, 0xff9f1c, 0.62);
      this.stampCrater(gx, gz, 3.4);
    } else if (ev.kind === 'freeze') {
      soundEngine.playCryoFreeze();
      this.spawnBlastDome(gx, gz, 3.6, 0x38bdf8, 0.55);
      this.spawnShockwave(gx, gz, 3.7, 0x7dd3fc, 0.58);
    } else if (ev.kind === 'heal') {
      soundEngine.playHeal();
      this.spawnShockwave(gx, gz, 1.3, 0x34d399, 0.36);
    } else if (ev.kind === 'deploy') {
      this.spawnShockwave(gx, gz, 1.5, ev.color ?? 0x38bdf8, 0.38);
    } else if (ev.kind === 'laser' || ev.kind === 'zap') {
      if (ev.tx !== undefined && ev.ty !== undefined && ev.tz !== undefined) {
        this.spawnLaserBeam(
          new THREE.Vector3(gx, 1.2, gz),
          new THREE.Vector3(-ev.tx, ev.ty, -ev.tz),
          ev.color ?? 0x38bdf8,
          0.26
        );
      }
    }
  }

  /** Guest applies authoritative final outcome (mirrored perspective). */
  public applyOnlineOutcomeOnGuest(hostOutcome: 'victory' | 'defeat' | 'draw') {
    if (this.phase !== 'playing' || this.matchMode !== 'online_p2p' || this.isP2pHost) return;
    const myOutcome: 'victory' | 'defeat' | 'draw' =
      hostOutcome === 'victory' ? 'defeat' : hostOutcome === 'defeat' ? 'victory' : 'draw';

    this.phase = myOutcome;
    soundEngine.setBattleSilent(true);
    this.hideDeploymentPreview();
    this.stats.playerStars = this.countStars('player');
    this.stats.enemyStars = this.countStars('enemy');
    soundEngine.playVictory(myOutcome === 'victory');
    triggerTelegramHaptic(myOutcome === 'victory' ? 'success' : 'error');
    if (this.onMatchEndCb) {
      this.onMatchEndCb(myOutcome, { ...this.stats }, this.matchMode);
    }
    this.emitHud();
  }

  public setDifficulty(diff: Difficulty) {
    this.difficulty = diff;
    this.emitHud();
  }

  public setCameraMode(mode: CameraMode) {
    this.cameraMode = mode;
    soundEngine.playClick();
    this.emitHud();
  }

  public togglePause() {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.hideDeploymentPreview();
      this.emitHud();
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.emitHud();
    }
  }

  public returnToTitle() {
    soundEngine.setBattleSilent(true);
    this.clearDynamicEntities();
    this.resetDecks();
    this.spawnTowers();
    this.phase = 'title';
    this.matchMode = 'skirmish';
    this.opponentInfo = null;
    this.isDoubleEnergy = false;
    this.isOvertime = false;
    this.callout = null;
    this.calloutClearTimer = 0;
    this.activeEmotes = [];
    this.recentKills = 0;
    this.comboTimer = 0;
    this.slowMoTimer = 0;
    this.cameraShake = 0;
    this.titleDemoTimer = 0.2;
    this.hideDeploymentPreview();
    this.emitHud();
  }

  public setPointerNdc(clientX: number, clientY: number) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  public screenToArena(clientX: number, clientY: number): THREE.Vector3 | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const target = new THREE.Vector3();
    const hit = this.raycaster.ray.intersectPlane(this.groundPlane, target);
    return hit ? target : null;
  }

  private isEnemyZoneUnlocked(side: 'left' | 'right'): boolean {
    const id = side === 'left' ? 'e_left' : 'e_right';
    const tower = this.towers.find((t) => t.id === id);
    return tower ? !tower.alive : false;
  }

  public isValidDeployPosition(cardId: CardId, team: Team, x: number, z: number): boolean {
    if (x < -ARENA.HALF_W + 0.5 || x > ARENA.HALF_W - 0.5) return false;
    if (z < -ARENA.HALF_L + 0.5 || z > ARENA.HALF_L - 0.5) return false;

    const card = CARDS[cardId];
    if (card.deployAnywhere) return true;

    // Cannot drop ground troops directly inside river water
    if (Math.abs(z) < ARENA.RIVER_HALF_W + 0.25) return false;

    if (team === 'player') {
      if (z >= ARENA.RIVER_HALF_W + 0.25 && z <= ARENA.HALF_L - 0.6) return true;
      // Pocket unlock when enemy guard bunker falls!
      if (z < -ARENA.RIVER_HALF_W - 0.25 && z >= -6.4) {
        if (x < 0 && this.isEnemyZoneUnlocked('left')) return true;
        if (x >= 0 && this.isEnemyZoneUnlocked('right')) return true;
      }
      return false;
    } else {
      if (z <= -(ARENA.RIVER_HALF_W + 0.25) && z >= -(ARENA.HALF_L - 0.6)) return true;
      const pLeftDead = !this.towers.find((t) => t.id === 'p_left')?.alive;
      const pRightDead = !this.towers.find((t) => t.id === 'p_right')?.alive;
      if (z > ARENA.RIVER_HALF_W + 0.25 && z <= 6.4) {
        if (x < 0 && pLeftDead) return true;
        if (x >= 0 && pRightDead) return true;
      }
      return false;
    }
  }

  public updateDeploymentPreview(cardId: CardId | null, clientX?: number, clientY?: number) {
    if (!cardId || this.phase !== 'playing') {
      this.hideDeploymentPreview();
      return;
    }
    this.previewActiveCard = cardId;
    this.previewGroup.visible = true;

    const card = CARDS[cardId];
    const anywhere = !!card.deployAnywhere;

    this.deployZonePlayerMesh.visible = !anywhere;
    this.deployZoneLeftUnlockMesh.visible = !anywhere && this.isEnemyZoneUnlocked('left');
    this.deployZoneRightUnlockMesh.visible = !anywhere && this.isEnemyZoneUnlocked('right');
    this.deployZoneDeniedMesh.visible = !anywhere;

    if (clientX !== undefined && clientY !== undefined) {
      const world = this.screenToArena(clientX, clientY);
      if (world) {
        this.previewWorldPos.copy(world);
        this.previewWorldPos.x = THREE.MathUtils.clamp(world.x, -ARENA.HALF_W + 0.6, ARENA.HALF_W - 0.6);
        this.previewWorldPos.z = THREE.MathUtils.clamp(world.z, -ARENA.HALF_L + 0.6, ARENA.HALF_L - 0.6);
      }
    }

    const valid = this.isValidDeployPosition(
      cardId,
      'player',
      this.previewWorldPos.x,
      this.previewWorldPos.z
    );
    this.previewValid = valid;

    const spellAccent =
      cardId === 'cryo_strike'
        ? 0x38bdf8
        : cardId === 'rage_beacon'
        ? 0xc084fc
        : cardId === 'cluster_bomb'
        ? 0xec4899
        : cardId === 'nuke_missile'
        ? 0xa3e635
        : 0xf59e0b;

    this.targetRingMesh.position.set(this.previewWorldPos.x, 0.09, this.previewWorldPos.z);
    const ringMat = this.targetRingMesh.material as THREE.MeshBasicMaterial;
    ringMat.color.set(valid ? (card.isSpell ? spellAccent : 0x38bdf8) : 0xef4444);

    if (card.splashRadius > 0) {
      this.splashRingMesh.visible = true;
      this.splashRingMesh.position.set(this.previewWorldPos.x, 0.085, this.previewWorldPos.z);
      this.splashRingMesh.scale.setScalar(card.splashRadius);
      (this.splashRingMesh.material as THREE.MeshBasicMaterial).color.set(
        valid ? spellAccent : 0xef4444
      );
    } else {
      this.splashRingMesh.visible = false;
    }
  }

  public isPreviewValid(): boolean {
    return this.previewValid;
  }

  public hideDeploymentPreview() {
    this.previewActiveCard = null;
    this.previewGroup.visible = false;
  }

  public tryDeployPlayerCard(cardIndex: number, clientX: number, clientY: number): boolean {
    if (this.phase !== 'playing') return false;
    const cardId = this.playerDeck.hand[cardIndex];
    if (!cardId) return false;

    const world = this.screenToArena(clientX, clientY);
    if (!world) return false;

    const x = THREE.MathUtils.clamp(world.x, -ARENA.HALF_W + 0.6, ARENA.HALF_W - 0.6);
    const z = THREE.MathUtils.clamp(world.z, -ARENA.HALF_L + 0.6, ARENA.HALF_L - 0.6);

    return this.executeCardPlay('player', cardIndex, x, z);
  }

  private executeCardPlay(team: Team, handIndex: number, x: number, z: number): boolean {
    const deck = team === 'player' ? this.playerDeck : this.enemyDeck;
    const cardId = deck.hand[handIndex];
    const card = CARDS[cardId];
    if (!card) return false;
    if (deck.energy < card.cost) {
      if (team === 'player') {
        soundEngine.playError();
        this.triggerCallout('انرژیت هنوز نرسیده!', 'NEED MORE ENERGY!', 'cyan');
      }
      return false;
    }
    if (!this.isValidDeployPosition(cardId, team, x, z)) {
      if (team === 'player') {
        soundEngine.playError();
        this.triggerCallout('سربازات رو توی محدوده سبز بنداز!', 'DROP INSIDE GREEN ZONE!', 'red');
      }
      return false;
    }

    // Spend energy & cycle card smoothly
    deck.energy -= card.cost;
    const nextCard = deck.queue.shift()!;
    deck.hand[handIndex] = nextCard;
    deck.queue.push(cardId);

    const deployedLevel = this.getCardLevel(team, cardId);
    if (team === 'player') {
      soundEngine.playDeploy(!!card.isSpell);
      triggerTelegramHaptic(card.isSpell ? 'medium' : 'light');
      if (this.matchMode === 'online_p2p' && this.onLocalDeployCb) {
        this.onLocalDeployCb(cardId, x, z, deployedLevel);
      }
    }

    if (team === 'player' && this.matchMode === 'online_p2p') {
      if (this.isP2pHost) {
        this.spawnCardAction(team, cardId, x, z, deployedLevel);
        this.sendOnlineSnapshotNow();
      } else {
        // Guest: immediate tactile drop ring; authoritative units arrive in snapshot (~120ms)
        this.spawnShockwave(x, z, 1.6, 0x38bdf8, 0.4);
        if (card.isSpell) this.stats.bombsDropped += 1;
        else this.stats.unitsDeployed += card.count;
      }
    } else {
      this.spawnCardAction(team, cardId, x, z, deployedLevel);
    }
    this.emitHud();
    return true;
  }

  private spawnCardAction(
    team: Team,
    cardId: CardId,
    x: number,
    z: number,
    overrideLevel?: number
  ) {
    const card = CARDS[cardId];
    if (!card) return;
    const level = overrideLevel ?? this.getCardLevel(team, cardId);

    if (card.id === 'megabomb') {
      this.launchMegaBomb(team, x, z, card, level);
      if (team === 'player') {
        this.stats.bombsDropped += 1;
        this.triggerCallout('بمب سلطنتی روی هدف قفل شد!', 'ROYAL BOMB INBOUND!', 'orange');
      }
    } else if (card.id === 'cryo_strike') {
      this.launchCryoBomb(team, x, z, card, level);
      if (team === 'player') {
        this.stats.bombsDropped += 1;
        this.triggerCallout('بمب یخی شلیک شد!', 'FREEZE BOMB INBOUND!', 'cyan');
      }
    } else if (card.id === 'rage_beacon') {
      this.launchRageBeacon(team, x, z, card, level);
      if (team === 'player') {
        this.stats.bombsDropped += 1;
        this.triggerCallout('معجون خشم فعال شد! سرعت +۴۵٪!', 'RAGE BOOST +45%!', 'purple');
      }
    } else if (card.id === 'cluster_bomb') {
      this.launchClusterBomb(team, x, z, card, level);
      if (team === 'player') {
        this.stats.bombsDropped += 1;
        this.triggerCallout('باران بمب خوشه‌ای شروع شد!', 'CLUSTER BOMB STRIKE!', 'orange');
      }
    } else if (card.id === 'nuke_missile') {
      this.launchNukeMissile(team, x, z, card, level);
      if (team === 'player') {
        this.stats.bombsDropped += 1;
        this.triggerCallout('موشک سنگین در راه است!', 'MEGA MISSILE INBOUND!', 'gold');
      }
    } else if (card.unitKind) {
      const count = card.count;
      const isParatrooper = card.id === 'paratrooper';
      for (let i = 0; i < count; i++) {
        let ox = 0;
        let oz = 0;
        if (count === 4) {
          const offsets = [
            [-0.75, -0.55],
            [0.75, -0.55],
            [-0.75, 0.55],
            [0.75, 0.55],
          ];
          ox = offsets[i][0];
          oz = offsets[i][1];
        } else if (count === 3) {
          const offsets = [
            [0, -0.55],
            [-0.78, 0.5],
            [0.78, 0.5],
          ];
          ox = offsets[i][0];
          oz = offsets[i][1] * (team === 'player' ? 1 : -1);
        } else if (count === 2) {
          ox = i === 0 ? -0.75 : 0.75;
        }
        this.spawnUnit(team, cardId, card.unitKind, x + ox, z + oz, isParatrooper, level);
      }
      if (team === 'player') {
        this.stats.unitsDeployed += count;
        if (card.id === 'titan_mech') {
          this.cameraShake = 0.65;
          this.triggerCallout('تایتان زره‌پوش وارد میدان شد!', 'IRON TITAN DEPLOYED!', 'gold');
        } else if (card.id === 'railgun_tank') {
          this.cameraShake = 0.55;
          this.triggerCallout('تانک سنگین وارد میدان شد!', 'BATTLE TANK DEPLOYED!', 'cyan');
        } else if (card.id === 'fire_dragon' || card.id === 'storm_dragon') {
          this.cameraShake = 0.45;
          this.triggerCallout(
            card.id === 'fire_dragon' ? 'اژدهای آتشین به پرواز درآمد!' : 'اژدهای صاعقه به پرواز درآمد!',
            card.id === 'fire_dragon' ? 'FIRE DRAGON IN THE SKY!' : 'STORM DRAGON IN THE SKY!',
            card.id === 'fire_dragon' ? 'orange' : 'cyan'
          );
        }
      }
      // Spawn deployment tactical ring
      this.spawnShockwave(
        x,
        z,
        card.id === 'titan_mech' ? 2.6 : isParatrooper ? 2.1 : 1.45,
        card.id === 'titan_mech' ? 0xf59e0b : team === 'player' ? 0x38bdf8 : 0xf87171,
        0.45
      );
    }
  }

  private getCardLevel(team: Team, cardId: CardId): number {
    if (team === 'player') {
      return this.playerCardLevels[cardId] ?? 1;
    }
    return this.difficulty === 'commander' ? 2 : 1;
  }

  private isOnAnyBridgeX(x: number): boolean {
    const onLeft = Math.abs(x - ARENA.BRIDGE_LEFT_X) < ARENA.BRIDGE_WIDTH * 0.48;
    const onRight = Math.abs(x - ARENA.BRIDGE_RIGHT_X) < ARENA.BRIDGE_WIDTH * 0.48;
    const onCenter =
      MAPS[this.mapId].threeBridges &&
      Math.abs(x - ARENA.BRIDGE_CENTER_X) < ARENA.CENTER_BRIDGE_WIDTH * 0.48;
    return onLeft || onRight || onCenter;
  }

  private spawnUnit(
    team: Team,
    cardId: CardId,
    kind: UnitKind,
    x: number,
    z: number,
    fromSky: boolean,
    overrideLevel?: number
  ) {
    const card = CARDS[cardId];
    const level = overrideLevel ?? this.getCardLevel(team, cardId);
    const scaled = getLeveledCardStats(cardId, level);
    const isFlying = !!card.isFlying;
    const clampedX = THREE.MathUtils.clamp(x, -ARENA.HALF_W + 0.65, ARENA.HALF_W - 0.65);
    let clampedZ = THREE.MathUtils.clamp(z, -ARENA.HALF_L + 0.65, ARENA.HALF_L - 0.65);

    // Ensure ground troops (including Paratroopers & multi-unit offsets) never land inside water/lava!
    if (!isFlying && !this.isOnAnyBridgeX(clampedX) && Math.abs(clampedZ) < ARENA.RIVER_HALF_W + 0.3) {
      clampedZ = clampedZ >= 0 ? ARENA.RIVER_HALF_W + 0.36 : -(ARENA.RIVER_HALF_W + 0.36);
    }

    const rig = createSoldierRig(kind, team, fromSky);
    const isDragon = !!card.isDragon;
    const startY = fromSky ? 12.0 : isDragon ? 2.65 : isFlying ? 2.0 : 0;
    rig.root.position.set(clampedX, startY, clampedZ);
    if (isFlying) {
      rig.baseRing.position.y = -startY + 0.05;
    }
    const initialRot = team === 'player' ? Math.PI : 0;
    rig.root.rotation.y = initialRot;
    this.dynamicGroup.add(rig.root);

    this.units.push({
      id: `u_${this.idCounter++}`,
      team,
      cardId,
      kind,
      x: clampedX,
      y: startY,
      z: clampedZ,
      vx: 0,
      vz: 0,
      rotationY: initialRot,
      hp: scaled.hp,
      maxHp: scaled.hp,
      damage: scaled.damage,
      range: card.range,
      moveSpeed: card.moveSpeed,
      aggroRange: card.aggroRange,
      splashRadius: card.splashRadius,
      targetsBuildingsOnly: !!card.targetsBuildingsOnly,
      isFlying,
      canTargetAir: card.canTargetAir !== false,
      isHealer: !!card.isHealer,
      healAmount: scaled.healAmount,
      suicideOnAttack: !!card.suicideOnAttack,
      radius: card.radius,
      attackCooldown: fromSky ? 2.6 : 0.45,
      attackInterval: 1 / card.attackSpeed,
      recoil: 0,
      walkPhase: Math.random() * Math.PI * 2,
      hitFlash: 0,
      freezeTimer: 0,
      rageTimer: 0,
      infernoTargetId: null,
      infernoHeat: 1.0,
      shieldPulseRadius: card.shieldPulseRadius ?? 0,
      shieldPulseTimer: 1.6,
      deathExplosionDamage: card.deathExplosionDamage
        ? Math.round(card.deathExplosionDamage * (1 + (level - 1) * 0.08))
        : 0,
      deathExplosionRadius: card.deathExplosionRadius ?? 0,
      dropping: fromSky,
      dropTime: fromSky ? 2.4 : 0,
      rig,
      alive: true,
      dyingTime: 0,
    });
  }

  private launchNukeMissile(
    team: Team,
    tx: number,
    tz: number,
    card: (typeof CARDS)['nuke_missile'],
    level = 1
  ) {
    soundEngine.playBombWhistle();
    const scaled = getLeveledCardStats('nuke_missile', level);

    const nukeMesh = createNukeMissileMesh(team);
    nukeMesh.scale.setScalar(1.38);
    nukeMesh.position.set(tx, 30, tz);
    this.fxGroup.add(nukeMesh);

    const reticleGroup = new THREE.Group();
    const outer = new THREE.Mesh(
      new THREE.RingGeometry(card.splashRadius - 0.18, card.splashRadius, 48),
      new THREE.MeshBasicMaterial({
        color: 0xa3e635,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    outer.rotation.x = -Math.PI / 2;
    const inner = new THREE.Mesh(
      new THREE.RingGeometry(0.6, 1.0, 24),
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.95,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    inner.rotation.x = -Math.PI / 2;
    reticleGroup.add(outer, inner);
    reticleGroup.position.set(tx, 0.11, tz);
    this.fxGroup.add(reticleGroup);

    this.projectiles.push({
      id: `p_${this.idCounter++}`,
      team,
      type: 'nuke',
      startX: tx + (team === 'player' ? -2.2 : 2.2),
      startY: 30,
      startZ: tz + (team === 'player' ? 4.2 : -4.2),
      x: tx,
      y: 30,
      z: tz,
      targetX: tx,
      targetY: 0.25,
      targetZ: tz,
      progress: 0,
      duration: 0.96,
      arcHeight: 0,
      damage: scaled.damage,
      splashRadius: card.splashRadius,
      towerDamageMultiplier: card.towerDamageMultiplier ?? 0.44,
      mesh: nukeMesh,
      reticleMesh: reticleGroup,
      smokeTimer: 0,
    });
  }

  private launchRageBeacon(
    team: Team,
    tx: number,
    tz: number,
    card: (typeof CARDS)['rage_beacon'],
    level = 1
  ) {
    soundEngine.playRageAura();
    const scaled = getLeveledCardStats('rage_beacon', level);

    const beaconMesh = createRageBeaconMesh(team);
    beaconMesh.scale.setScalar(1.05);
    beaconMesh.position.set(tx, 18, tz);
    this.fxGroup.add(beaconMesh);

    const reticle = new THREE.Mesh(
      new THREE.RingGeometry(card.splashRadius - 0.14, card.splashRadius, 40),
      new THREE.MeshBasicMaterial({
        color: 0xc084fc,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    reticle.rotation.x = -Math.PI / 2;
    reticle.position.set(tx, 0.1, tz);
    this.fxGroup.add(reticle);

    this.projectiles.push({
      id: `p_${this.idCounter++}`,
      team,
      type: 'rage',
      startX: tx,
      startY: 18,
      startZ: tz,
      x: tx,
      y: 18,
      z: tz,
      targetX: tx,
      targetY: 0.35,
      targetZ: tz,
      progress: 0,
      duration: 0.42,
      arcHeight: 0,
      damage: scaled.damage,
      splashRadius: card.splashRadius,
      towerDamageMultiplier: card.towerDamageMultiplier ?? 0.3,
      rageDuration: card.rageDuration ?? 6.2,
      mesh: beaconMesh,
      reticleMesh: reticle,
      smokeTimer: 0,
    });
  }

  private launchClusterBomb(
    team: Team,
    tx: number,
    tz: number,
    card: (typeof CARDS)['cluster_bomb'],
    level = 1
  ) {
    soundEngine.playBombWhistle();
    const scaled = getLeveledCardStats('cluster_bomb', level);

    const clusterMesh = createClusterBombMesh(team);
    clusterMesh.scale.setScalar(1.22);
    clusterMesh.position.set(tx, 26, tz);
    this.fxGroup.add(clusterMesh);

    const reticleGroup = new THREE.Group();
    const outer = new THREE.Mesh(
      new THREE.RingGeometry(card.splashRadius - 0.15, card.splashRadius, 42),
      new THREE.MeshBasicMaterial({
        color: 0xec4899,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    outer.rotation.x = -Math.PI / 2;
    reticleGroup.add(outer);
    reticleGroup.position.set(tx, 0.1, tz);
    this.fxGroup.add(reticleGroup);

    this.projectiles.push({
      id: `p_${this.idCounter++}`,
      team,
      type: 'cluster',
      startX: tx + (team === 'player' ? -1.4 : 1.4),
      startY: 26,
      startZ: tz + (team === 'player' ? 3.2 : -3.2),
      x: tx,
      y: 26,
      z: tz,
      targetX: tx,
      targetY: 7.5, // Splits dramatically in mid-air into 6 explosive sub-munitions!
      targetZ: tz,
      progress: 0,
      duration: 0.48,
      arcHeight: 0,
      damage: scaled.damage,
      splashRadius: card.splashRadius,
      towerDamageMultiplier: card.towerDamageMultiplier ?? 0.36,
      mesh: clusterMesh,
      reticleMesh: reticleGroup,
      smokeTimer: 0,
    });
  }

  private launchCryoBomb(
    team: Team,
    tx: number,
    tz: number,
    card: (typeof CARDS)['cryo_strike'],
    level = 1
  ) {
    soundEngine.playBombWhistle();

    const bombMesh = createCryoBombMesh(team);
    bombMesh.scale.setScalar(1.22);
    bombMesh.position.set(tx, 24, tz);
    this.fxGroup.add(bombMesh);

    const reticleGroup = new THREE.Group();
    const outer = new THREE.Mesh(
      new THREE.RingGeometry(card.splashRadius - 0.14, card.splashRadius, 40),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    outer.rotation.x = -Math.PI / 2;
    const inner = new THREE.Mesh(
      new THREE.RingGeometry(0.4, 0.72, 20),
      new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    inner.rotation.x = -Math.PI / 2;
    reticleGroup.add(outer, inner);
    reticleGroup.position.set(tx, 0.1, tz);
    this.fxGroup.add(reticleGroup);

    this.projectiles.push({
      id: `p_${this.idCounter++}`,
      team,
      type: 'cryo',
      startX: tx + (team === 'player' ? -1.4 : 1.4),
      startY: 24,
      startZ: tz + (team === 'player' ? 3.0 : -3.0),
      x: tx,
      y: 24,
      z: tz,
      targetX: tx,
      targetY: 0.2,
      targetZ: tz,
      progress: 0,
      duration: 0.68,
      arcHeight: 0,
      damage: getLeveledCardStats('cryo_strike', level).damage,
      splashRadius: card.splashRadius,
      towerDamageMultiplier: card.towerDamageMultiplier ?? 0.45,
      freezeDuration: card.freezeDuration ?? 3.6,
      mesh: bombMesh,
      reticleMesh: reticleGroup,
      smokeTimer: 0,
    });
  }

  private launchMegaBomb(
    team: Team,
    tx: number,
    tz: number,
    card: (typeof CARDS)['megabomb'],
    level = 1
  ) {
    soundEngine.playBombWhistle();

    const bombMesh = createMegaBombMesh(team);
    bombMesh.scale.setScalar(1.25);
    bombMesh.position.set(tx, 26, tz);
    this.fxGroup.add(bombMesh);

    // Glowing spinning tactical target laser reticle on the battlefield floor
    const reticleGroup = new THREE.Group();
    const outer = new THREE.Mesh(
      new THREE.RingGeometry(card.splashRadius - 0.14, card.splashRadius, 40),
      new THREE.MeshBasicMaterial({
        color: team === 'player' ? 0xf59e0b : 0xef4444,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    outer.rotation.x = -Math.PI / 2;
    const inner = new THREE.Mesh(
      new THREE.RingGeometry(0.4, 0.72, 20),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    inner.rotation.x = -Math.PI / 2;
    reticleGroup.add(outer, inner);
    reticleGroup.position.set(tx, 0.1, tz);
    this.fxGroup.add(reticleGroup);

    this.projectiles.push({
      id: `p_${this.idCounter++}`,
      team,
      type: 'megabomb',
      startX: tx + (team === 'player' ? -1.8 : 1.8),
      startY: 26,
      startZ: tz + (team === 'player' ? 3.5 : -3.5),
      x: tx,
      y: 26,
      z: tz,
      targetX: tx,
      targetY: 0.2,
      targetZ: tz,
      progress: 0,
      duration: 0.78,
      arcHeight: 0,
      damage: getLeveledCardStats('megabomb', level).damage,
      splashRadius: card.splashRadius,
      towerDamageMultiplier: card.towerDamageMultiplier ?? 0.42,
      mesh: bombMesh,
      reticleMesh: reticleGroup,
      smokeTimer: 0,
    });
  }

  private triggerCallout(textFa: string, textEn: string, tone: FloatingCallout['tone']) {
    this.callout = {
      id: this.calloutIdCounter++,
      textFa,
      textEn,
      tone,
    };
    this.calloutClearTimer = 2.45;
  }

  // ==================== MAIN 60FPS LOOP ====================

  private loop = (now: number) => {
    if (this.destroyed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const rawDt = Math.min(Math.max(0, (now - this.lastTime) / 1000), 0.1);
    this.lastTime = now;

    // 5D Time Dilation (dramatic micro slow-mo on Mega Bomb & Tower Collapse!)
    let simDt = rawDt;
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - rawDt);
      simDt = rawDt * 0.34;
    }

    // River & Ambient atmosphere always live even on Title screen!
    this.updateEnvironment(rawDt);

    if (this.phase === 'playing') {
      if (this.matchMode === 'online_p2p') {
        if (this.isP2pHost) {
          this.updateMatchClock(simDt);
          this.updateOnlinePlayerEnergy(simDt);
          this.updateRageZonesAndTimers(simDt);
          this.updateTowers(simDt);
          this.updateUnits(simDt);
          this.updateProjectiles(simDt);
          this.checkWinConditions();
          this.updateOnlineHostSync(simDt);
        } else {
          this.updateOnlineGuestLocal(simDt);
          this.updateOnlineGuestMirror(simDt);
        }
      } else {
        this.updateMatchClock(simDt);
        this.updateEnergy(simDt);
        this.updateAi(simDt);
        this.updateRageZonesAndTimers(simDt);
        this.updateTowers(simDt);
        this.updateUnits(simDt);
        this.updateProjectiles(simDt);
        this.checkWinConditions();
      }
    } else if (this.phase === 'title') {
      // Live animated 5D soldier diorama skirmish right behind the BombRoyal title!
      this.updateTitleDemo(rawDt);
      this.updateTowers(rawDt);
      this.updateUnits(rawDt);
      this.updateProjectiles(rawDt);
    }

    this.updateFx(rawDt);
    this.updateCamera(rawDt);

    if (this.calloutClearTimer > 0) {
      this.calloutClearTimer -= rawDt;
      if (this.calloutClearTimer <= 0) {
        this.callout = null;
      }
    }

    if (this.activeEmotes.length > 0) {
      this.activeEmotes = this.activeEmotes
        .map((e) => ({ ...e, ttl: e.ttl - rawDt }))
        .filter((e) => e.ttl > 0);
    }

    this.renderer.render(this.scene, this.camera);

    // Emit HUD snapshot smoothly (~24 Hz)
    this.hudEmitAccum += rawDt;
    if (this.hudEmitAccum >= 0.042) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  };

  private updateEnvironment(dt: number) {
    const def = MAPS[this.mapId];
    // Animate active liquid trench (water, lava, ice shimmer, cyber plasma)
    if (this.activeLiquidTexture) {
      const flowSpeed =
        this.mapId === 'winter' || this.mapId === 'christmas'
          ? 0.04
          : this.mapId === 'cyber'
          ? 0.3
          : 0.18;
      this.activeLiquidTexture.offset.x += dt * flowSpeed;
    }

    const targetAtmo = this.isDoubleEnergy || this.isOvertime ? 1 : 0;
    this.atmosphereBlend = THREE.MathUtils.lerp(this.atmosphereBlend, targetAtmo, dt * 1.4);

    this.workingSkyColor.copy(this.baseSkyColor).lerp(this.overdriveSky, this.atmosphereBlend);
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(this.workingSkyColor);
    } else {
      this.scene.background = this.workingSkyColor.clone();
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(this.workingSkyColor);
    }
    this.workingSunColor.copy(this.baseSunColor).lerp(this.overdriveSun, this.atmosphereBlend);
    this.sunLight.color.copy(this.workingSunColor);
    this.sunLight.position.y = THREE.MathUtils.lerp(
      this.mapId === 'pro' || this.mapId === 'cyber' ? 23 : 28,
      17,
      this.atmosphereBlend
    );

    const nowSec = performance.now() * 0.001;

    // Gently wave stadium corner war flags & Citadel team pennants!
    for (let i = 0; i < this.animatedFlags.length; i++) {
      this.animatedFlags[i].rotation.y = Math.sin(nowSec * 3.4 + i * 1.3) * 0.28;
    }
    for (const tw of this.towers) {
      if (tw.alive && tw.rig.flags) {
        tw.rig.flags.forEach((f, idx) => {
          f.rotation.y = Math.sin(nowSec * 3.8 + idx * 1.7) * 0.26;
        });
      }
    }

    // Flicker stadium corner torch flames
    for (let i = 0; i < this.animatedTorchFlames.length; i++) {
      const fl = this.animatedTorchFlames[i];
      const s = 0.88 + Math.sin(nowSec * 9.5 + i * 2.1) * 0.18;
      fl.scale.set(s, s * 1.25, s);
      fl.rotation.y += dt * 3.2;
    }

    for (const dragon of this.breathingDragons) {
      const baseSy = dragon.userData.baseScaleY ?? 1;
      dragon.scale.y = baseSy * (1 + Math.sin(nowSec * 1.6) * 0.035);
    }

    // Lazily drift background horizon clouds
    for (const cl of this.animatedClouds) {
      cl.mesh.position.x += dt * cl.speed;
      if (cl.mesh.position.x > 36) cl.mesh.position.x = -36;
    }

    // Rising waterfall mist / lava steam puffs off both cliff waterfall cascades
    this.waterfallMistTimer -= dt;
    if (this.waterfallMistTimer <= 0 && this.particles.length < 180) {
      this.waterfallMistTimer = 0.22;
      const mistColor =
        this.mapId === 'pro' ? 0xff7b29 : this.mapId === 'cyber' ? 0x22d3ee : 0xe0f2fe;
      [-11.35, 11.35].forEach((wx) => {
        this.spawnParticle(
          wx,
          -0.6,
          (Math.random() - 0.5) * 2.2,
          (wx > 0 ? 1 : -1) * (0.4 + Math.random() * 0.4),
          1.2 + Math.random() * 0.7,
          (Math.random() - 0.5) * 0.4,
          mistColor,
          0.95,
          0.42,
          1.25,
          -0.3
        );
      });
    }

    // Victory Celebration Fireworks in the 3D Sky!
    if (this.phase === 'victory') {
      this.victoryFireworkTimer -= dt;
      if (this.victoryFireworkTimer <= 0) {
        this.victoryFireworkTimer = 0.65;
        const fx = (Math.random() - 0.5) * 14;
        const fz = (Math.random() - 0.5) * 12;
        const fy = 6.5 + Math.random() * 4.5;
        const fwPalette = [0xfbbf24, 0x38bdf8, 0x34d399, 0xf472b6, 0xf97316];
        const col = fwPalette[Math.floor(Math.random() * fwPalette.length)];
        for (let k = 0; k < 14; k++) {
          const theta = Math.random() * Math.PI * 2;
          const phi = Math.random() * Math.PI;
          const spd = 2.8 + Math.random() * 3.2;
          this.spawnParticle(
            fx,
            fy,
            fz,
            Math.sin(phi) * Math.cos(theta) * spd,
            Math.cos(phi) * spd + 1.5,
            Math.sin(phi) * Math.sin(theta) * spd,
            col,
            0.9,
            0.42,
            0.06,
            5.0
          );
        }
      }
    }

    // Seasonal ambient particles: snow/petals drift DOWN; embers/sun dust drift UP!
    const posAttr = this.ambientEmbers.geometry.getAttribute('position') as THREE.BufferAttribute;
    const falling = def.particleDirection === 'down';
    const speed = falling ? 1.55 : this.isDoubleEnergy ? 1.55 : 0.65;
    for (let i = 0; i < posAttr.count; i++) {
      let y = posAttr.getY(i) + (falling ? -dt * speed : dt * speed);
      if (falling && y < 0.3) y = 13.0;
      else if (!falling && y > 13.0) y = 0.5;
      posAttr.setY(i, y);
    }
    posAttr.needsUpdate = true;

    if (this.previewGroup.visible && this.previewActiveCard) {
      const pulse = 1 + Math.sin(performance.now() * 0.009) * 0.08;
      this.targetRingMesh.scale.setScalar(pulse);
    }
  }

  private updateRageZonesAndTimers(dt: number) {
    // Update active 5D Rage Beacon Zones (paused cleanly when game is paused!)
    const aliveZones: RageZone[] = [];
    for (const rz of this.rageZones) {
      rz.ttl -= dt;
      if (rz.ttl <= 0) {
        this.fxGroup.remove(rz.mesh);
        this.disposeObject3D(rz.mesh);
        continue;
      }
      rz.mesh.rotation.y += dt * 2.4;
      const pulse = 1 + Math.sin(performance.now() * 0.01) * 0.04;
      rz.mesh.scale.set(pulse, 1, pulse);

      for (const u of this.units) {
        if (!u.alive || u.team !== rz.team) continue;
        if (Math.hypot(u.x - rz.x, u.z - rz.z) <= rz.radius) {
          u.rageTimer = Math.max(u.rageTimer, 0.35);
        }
      }
      for (const t of this.towers) {
        if (!t.alive || t.team !== rz.team) continue;
        if (Math.hypot(t.x - rz.x, t.z - rz.z) <= rz.radius + t.radius) {
          t.rageTimer = Math.max(t.rageTimer, 0.35);
        }
      }
      aliveZones.push(rz);
    }
    this.rageZones = aliveZones;

    // Update floating 3D-projected combat numbers
    if (this.floatingTexts.length > 0) {
      this.floatingTexts = this.floatingTexts
        .map((ft) => ({ ...ft, life: ft.life + dt, y: ft.y + dt * 1.45 }))
        .filter((ft) => ft.life < ft.maxLife);
    }

    // Decay multi-kill combo window
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.recentKills = 0;
    }
  }

  private updateTitleDemo(dt: number) {
    this.titleDemoTimer -= dt;
    if (this.titleDemoTimer > 0) return;
    this.titleDemoTimer = 2.8;

    if (this.units.filter((u) => u.alive).length >= 14) return;

    const demoPool: UnitKind[] = [
      'royal_knight',
      'pro_archer',
      'grand_wizard',
      'diamond_golem',
      'cyber_ninja',
      'railgun_tank',
      'shield_engineer',
      'rifleman',
      'shotgunner',
      'tesla_trooper',
      'inferno_trooper',
      'titan_mech',
    ];
    const lanes = MAPS[this.mapId].threeBridges
      ? [ARENA.BRIDGE_LEFT_X, ARENA.BRIDGE_CENTER_X, ARENA.BRIDGE_RIGHT_X]
      : [ARENA.BRIDGE_LEFT_X, ARENA.BRIDGE_RIGHT_X];
    const laneX = lanes[Math.floor(Math.random() * lanes.length)];
    const pKind = demoPool[Math.floor(Math.random() * demoPool.length)];
    const eKind = demoPool[Math.floor(Math.random() * demoPool.length)];

    this.spawnUnit('player', pKind, pKind, laneX + (Math.random() - 0.5) * 1.3, 5.4, false);
    this.spawnUnit('enemy', eKind, eKind, laneX + (Math.random() - 0.5) * 1.3, -5.4, false);

    if (Math.random() < 0.52) {
      const flyPool: UnitKind[] = ['fire_dragon', 'storm_dragon', 'jetpack_trooper', 'drone_swarm'];
      const flyKind = flyPool[Math.floor(Math.random() * flyPool.length)];
      this.spawnUnit('player', flyKind, flyKind, -laneX, 3.8, false);
      this.spawnUnit('enemy', flyKind, flyKind, -laneX, -3.8, false);
    }
  }

  private updateCamera(dt: number) {
    const key = this.phase === 'title' ? `title_${this.camera.aspect.toFixed(4)}` : `play_${this.cameraMode}_${this.camera.aspect.toFixed(4)}`;
    if (!this.cachedPose || this.cachedPoseKey !== key) {
      this.cachedPoseKey = key;
      this.cachedPose =
        this.phase === 'title'
          ? computeTitleCameraPose(this.camera.aspect)
          : computeGameplayCameraPose(this.camera.aspect, this.cameraMode);
      if (Math.abs(this.camera.fov - this.cachedPose.fov) > 0.01) {
        this.camera.fov = this.cachedPose.fov;
        this.camera.updateProjectionMatrix();
      }
    }

    const pose = this.cachedPose;
    const t = performance.now() * 0.001;
    const targetPos = new THREE.Vector3(pose.posX, pose.posY, pose.posZ);
    const lookAt = new THREE.Vector3(pose.lookX, pose.lookY, pose.lookZ);

    if (this.phase === 'title') {
      // Gentle living breathing hover over the island (keeps exact reference framing!)
      targetPos.x += Math.sin(t * 0.24) * 1.4;
      targetPos.z += Math.cos(t * 0.18) * 0.9;
    } else if (this.cameraMode === 'dynamic') {
      // Very subtle depth parallax so camera stays crisp & predictable like reference image
      targetPos.x += this.pointerNdc.x * 0.65;
      targetPos.z -= this.pointerNdc.y * 0.35;
    }

    // Impact focus kick decay (small, not disorienting)
    this.cameraFocusKick.lerp(new THREE.Vector3(0, 0, 0), Math.min(1, dt * 5.0));
    targetPos.add(this.cameraFocusKick);

    this.camera.position.lerp(targetPos, Math.min(1, dt * 7.5));

    if (this.cameraShake > 0.01) {
      const s = Math.min(1.4, this.cameraShake) * 0.55;
      this.camera.position.x += (Math.random() - 0.5) * s;
      this.camera.position.y += (Math.random() - 0.5) * s * 0.7;
      this.cameraShake = Math.max(0, this.cameraShake - dt * 3.4);
    }

    this.camera.lookAt(lookAt);
  }

  private updateMatchClock(dt: number) {
    this.elapsedMatchTime += dt;
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    this.stats.matchDuration = this.elapsedMatchTime;

    if (!this.isOvertime && this.timeRemaining <= ARENA.DOUBLE_ENERGY_TIME) {
      this.isDoubleEnergy = true;
      if (!this.doubleEnergyAnnounced) {
        this.doubleEnergyAnnounced = true;
        soundEngine.playOverdriveSiren();
        this.triggerCallout('انرژی ۲ برابر شد! وقت حمله همه‌جانبه!', '2X ENERGY OVERDRIVE!', 'gold');
      }
    }

    if (this.timeRemaining <= 0) {
      if (!this.isOvertime) {
        const pStars = this.countStars('player');
        const eStars = this.countStars('enemy');
        if (pStars !== eStars) {
          this.finishMatch(pStars > eStars ? 'victory' : 'defeat');
        } else {
          // Enter 60s Sudden Death Overtime!
          this.isOvertime = true;
          this.isDoubleEnergy = true;
          this.timeRemaining = ARENA.OVERTIME_TIME;
          soundEngine.playOverdriveSiren();
          this.triggerCallout('وقت اضافه! اولین سنگر تعیین‌کننده برده!', 'SUDDEN DEATH OVERTIME!', 'red');
        }
      } else {
        // Tiebreaker by lowest remaining tower HP percentage, else draw
        const pStars = this.countStars('player');
        const eStars = this.countStars('enemy');
        if (pStars !== eStars) {
          this.finishMatch(pStars > eStars ? 'victory' : 'defeat');
        } else {
          const pTotalHp = this.towers
            .filter((t) => t.team === 'player' && t.alive)
            .reduce((acc, t) => acc + t.hp, 0);
          const eTotalHp = this.towers
            .filter((t) => t.team === 'enemy' && t.alive)
            .reduce((acc, t) => acc + t.hp, 0);
          if (pTotalHp > eTotalHp) this.finishMatch('victory');
          else if (eTotalHp > pTotalHp) this.finishMatch('defeat');
          else this.finishMatch('draw');
        }
      }
    }
  }

  private updateEnergy(dt: number) {
    const mapBoost = MAPS[this.mapId].energyMultiplier;
    const mult = (this.isDoubleEnergy ? 2.0 : 1.0) * mapBoost * this.eventEnergyMultiplier;
    const playerRate = ARENA.BASE_ENERGY_RATE * mult;
    const rivalFactor =
      this.difficulty === 'recruit' ? 0.8 : this.difficulty === 'veteran' ? 0.98 : 1.08;

    this.playerDeck.energy = Math.min(ARENA.MAX_ENERGY, this.playerDeck.energy + playerRate * dt);
    this.enemyDeck.energy = Math.min(
      ARENA.MAX_ENERGY,
      this.enemyDeck.energy + playerRate * rivalFactor * dt
    );
  }

  // ==================== RIVAL COMMANDER TACTICS ====================

  private updateAi(dt: number) {
    if (this.matchMode === 'online_ranked') {
      this.rivalEmoteTimer -= dt;
      if (this.rivalEmoteTimer <= 0) {
        this.rivalEmoteTimer = 14 + Math.random() * 14;
        const pool: EmoteId[] = ['thumbs_up', 'fire', 'bomb', 'laugh', 'gg'];
        this.triggerEmote('enemy', pool[Math.floor(Math.random() * pool.length)]);
      }
    }

    this.rivalDecisionTimer -= dt;
    if (this.rivalDecisionTimer > 0) return;

    const baseDelay =
      this.matchMode === 'online_ranked'
        ? 1.35
        : this.difficulty === 'recruit'
        ? 2.6
        : this.difficulty === 'veteran'
        ? 1.55
        : 0.95;
    this.rivalDecisionTimer = this.isDoubleEnergy ? baseDelay * 0.72 : baseDelay;

    const energy = this.enemyDeck.energy;
    const hand = this.enemyDeck.hand;

    const playerUnits = this.units.filter((u) => u.alive && u.team === 'player');
    const enemyUnits = this.units.filter((u) => u.alive && u.team === 'enemy');
    const leftThreats = playerUnits.filter((u) => u.x < 0 && u.z < 5.5);
    const rightThreats = playerUnits.filter((u) => u.x >= 0 && u.z < 5.5);

    // 1. Cast Rage Beacon on advancing friendly squad!
    const rageIdx = hand.indexOf('rage_beacon');
    if (rageIdx !== -1 && energy >= CARDS.rage_beacon.cost && enemyUnits.length >= 2) {
      const vanguard = enemyUnits.find((u) => u.z > -1.5);
      if (vanguard) {
        this.executeCardPlay('enemy', rageIdx, vanguard.x, vanguard.z);
        return;
      }
    }

    // 2. Strike clustered player units with Ion Nuke, Mega Bomb, Cluster Bomb or Cryo Strike!
    const attackSpells: CardId[] = ['nuke_missile', 'cluster_bomb', 'megabomb', 'cryo_strike'];
    for (const spellId of attackSpells) {
      const sIdx = hand.indexOf(spellId);
      if (sIdx !== -1 && energy >= CARDS[spellId].cost && playerUnits.length >= 2) {
        for (const anchor of playerUnits) {
          const nearby = playerUnits.filter(
            (u) => Math.hypot(u.x - anchor.x, u.z - anchor.z) < 3.6
          );
          if (nearby.length >= (spellId === 'cryo_strike' ? 2 : 3)) {
            this.executeCardPlay('enemy', sIdx, anchor.x, anchor.z);
            return;
          }
        }
      }
    }

    // 3. Defensive counter against incoming pushes
    const threatenedSide =
      leftThreats.length > rightThreats.length
        ? 'left'
        : rightThreats.length > 0
        ? 'right'
        : null;

    if (threatenedSide) {
      const threats = threatenedSide === 'left' ? leftThreats : rightThreats;
      const frontThreat = threats.reduce((a, b) => (a.z < b.z ? a : b));
      const hasAir = threats.some((u) => u.isFlying);
      const hasTank = threats.some(
        (u) =>
          u.kind === 'juggernaut' ||
          u.kind === 'titan_mech' ||
          u.kind === 'railgun_tank' ||
          u.kind === 'diamond_golem'
      );
      const hasSwarm = threats.length >= 2;

      let chosenIdx = -1;
      const preferOrder: CardId[] = hasAir
        ? [
            'pro_archer',
            'grand_wizard',
            'storm_dragon',
            'tesla_trooper',
            'sniper',
            'minigunner',
            'rifleman',
            'inferno_trooper',
            'fire_dragon',
            'jetpack_trooper',
            'railgun_tank',
          ]
        : hasSwarm
        ? [
            'grand_wizard',
            'fire_dragon',
            'tesla_trooper',
            'shotgunner',
            'bomber',
            'railgun_tank',
            'pyro',
            'minigunner',
            'rpg',
            'royal_knight',
            'rifleman',
          ]
        : hasTank
        ? [
            'inferno_trooper',
            'railgun_tank',
            'storm_dragon',
            'cyber_ninja',
            'pro_archer',
            'minigunner',
            'tesla_trooper',
            'sniper',
            'royal_knight',
            'rifleman',
            'titan_mech',
          ]
        : [
            'royal_knight',
            'cyber_ninja',
            'pro_archer',
            'grand_wizard',
            'shield_engineer',
            'shotgunner',
            'tesla_trooper',
            'jetpack_trooper',
            'rifleman',
            'pyro',
            'fire_dragon',
            'medic',
            'juggernaut',
          ];

      for (const cid of preferOrder) {
        const idx = hand.indexOf(cid);
        if (idx !== -1 && energy >= CARDS[cid].cost) {
          chosenIdx = idx;
          break;
        }
      }

      if (chosenIdx !== -1) {
        const card = CARDS[hand[chosenIdx]];
        const laneX =
          MAPS[this.mapId].threeBridges && Math.abs(frontThreat.x) < 2.2
            ? 0
            : threatenedSide === 'left'
            ? -5.1
            : 5.1;
        const dropZ =
          card.range > 4.8
            ? THREE.MathUtils.clamp(frontThreat.z - 4.4, -12.0, -3.2)
            : THREE.MathUtils.clamp(frontThreat.z - 2.0, -10.5, -2.5);
        this.executeCardPlay('enemy', chosenIdx, laneX + (Math.random() - 0.5) * 1.4, dropZ);
        return;
      }
    }

    // 4. Proactive Offensive Push (using all 3 bridges on 3-bridge maps!)
    const minPushEnergy = this.difficulty === 'recruit' ? 7.8 : this.difficulty === 'veteran' ? 6.6 : 5.6;
    if (energy >= minPushEnergy || energy >= 9.3) {
      const pLeftAlive = this.towers.find((t) => t.id === 'p_left')?.alive;
      const pRightAlive = this.towers.find((t) => t.id === 'p_right')?.alive;
      let laneX =
        MAPS[this.mapId].threeBridges && Math.random() < 0.34
          ? 0
          : Math.random() > 0.5
          ? -5.1
          : 5.1;
      if (laneX !== 0) {
        if (pLeftAlive && !pRightAlive) laneX = -5.1;
        else if (!pLeftAlive && pRightAlive) laneX = 5.1;
      }

      const affordable = hand
        .map((id, idx) => ({ id, idx, cost: CARDS[id].cost }))
        .filter((c) => c.cost <= energy && !CARDS[c.id].isSpell);

      if (affordable.length > 0) {
        const heavy = affordable.find(
          (c) =>
            c.id === 'diamond_golem' ||
            c.id === 'titan_mech' ||
            c.id === 'fire_dragon' ||
            c.id === 'storm_dragon' ||
            c.id === 'railgun_tank' ||
            c.id === 'juggernaut' ||
            c.id === 'royal_knight'
        );
        const pick =
          heavy && Math.random() < 0.65
            ? heavy
            : affordable[Math.floor(Math.random() * affordable.length)];

        if (pick.id === 'paratrooper') {
          const targetTower = this.towers.find(
            (t) => t.team === 'player' && t.alive && t.kind !== 'citadel'
          );
          const tx = targetTower ? targetTower.x + (Math.random() - 0.5) * 1.5 : 0;
          const tz = targetTower ? targetTower.z - 1.9 : 9.8;
          this.executeCardPlay('enemy', pick.idx, tx, tz);
        } else {
          const spawnZ =
            pick.id === 'juggernaut' || pick.id === 'titan_mech' || pick.id === 'diamond_golem'
              ? -11.0
              : pick.id === 'mortar_team'
              ? -3.0
              : -3.6 - Math.random() * 4.5;
          this.executeCardPlay('enemy', pick.idx, laneX + (Math.random() - 0.5) * 1.5, spawnZ);
        }
      }
    }
  }

  // ==================== TOWERS & BUNKER DEFENSE ====================

  private updateTowers(dt: number) {
    for (const tower of this.towers) {
      if (!tower.alive) continue;

      if (tower.rig.radarDish) {
        tower.rig.radarDish.rotation.y += dt * (tower.active ? 2.4 : 1.0);
      }

      if (tower.hitFlash > 0) {
        tower.hitFlash = Math.max(0, tower.hitFlash - dt * 5);
      }
      if (tower.freezeTimer > 0) {
        tower.freezeTimer = Math.max(0, tower.freezeTimer - dt);
      }
      if (tower.rageTimer > 0) {
        tower.rageTimer = Math.max(0, tower.rageTimer - dt);
      }
      this.applyEntityVisualTint(
        tower.rig.hitFlashMaterials,
        tower.hitFlash,
        tower.freezeTimer > 0,
        tower.rageTimer > 0
      );

      // Emit damage smoke when tower is below 55% HP
      if (tower.hp < tower.maxHp * 0.55 && Math.random() < dt * 4.5) {
        this.spawnParticle(
          tower.x + (Math.random() - 0.5) * 1.2,
          2.1,
          tower.z + (Math.random() - 0.5) * 1.2,
          (Math.random() - 0.5) * 0.6,
          1.6 + Math.random() * 0.9,
          (Math.random() - 0.5) * 0.6,
          0x27272a,
          0.9,
          0.35,
          1.15,
          -0.2
        );
      }

      if (!tower.active || tower.freezeTimer > 0) continue;

      const towerSpeedMult = tower.rageTimer > 0 ? 1.45 : 1.0;
      tower.attackCooldown -= dt * towerSpeedMult;

      // Find nearest alive enemy soldier within range
      let nearest: UnitEntity | null = null;
      let nearestDist = tower.range + 0.5;
      for (const u of this.units) {
        if (!u.alive || u.dropping || u.team === tower.team) continue;
        const d = Math.hypot(u.x - tower.x, u.z - tower.z);
        if (d <= nearestDist) {
          nearestDist = d;
          nearest = u;
        }
      }

      if (nearest) {
        // Rotate armored turret smoothly toward threat
        const desiredAngle = Math.atan2(nearest.x - tower.x, nearest.z - tower.z);
        tower.rig.turretHead.rotation.y = this.lerpAngle(
          tower.rig.turretHead.rotation.y,
          desiredAngle,
          dt * 10
        );

        if (tower.attackCooldown <= 0) {
          tower.attackCooldown = tower.attackInterval;
          tower.fireSide *= -1;
          const localMuzzle = tower.fireSide > 0 ? tower.rig.muzzleR : tower.rig.muzzleL;
          const worldMuzzle = localMuzzle
            .clone()
            .applyAxisAngle(new THREE.Vector3(0, 1, 0), tower.rig.turretHead.rotation.y)
            .add(new THREE.Vector3(tower.x, 0, tower.z));

          this.fireProjectile({
            team: tower.team,
            type: 'turret',
            sx: worldMuzzle.x,
            sy: worldMuzzle.y,
            sz: worldMuzzle.z,
            tx: nearest.x,
            ty: nearest.y + (nearest.isFlying ? 0.65 : 0.95),
            tz: nearest.z,
            targetUnitId: nearest.id,
            damage: tower.damage,
            splashRadius: 0,
            speed: 16.5,
            arcHeight: 1.1,
          });

          // Muzzle flash burst
          this.spawnParticle(
            worldMuzzle.x,
            worldMuzzle.y,
            worldMuzzle.z,
            0,
            0.2,
            0,
            0xffe066,
            0.12,
            0.55,
            0.05,
            0
          );
          soundEngine.playRifle();
        }
      }
    }
  }

  // ==================== SOLDIER UNITS MOVEMENT, PATHING & COMBAT ====================

  private updateUnits(dt: number) {
    const aliveUnits = this.units.filter((u) => u.alive);

    for (const u of this.units) {
      // Handle dramatic death tumble / armored vehicle burn / aerial crash animation
      if (!u.alive) {
        u.dyingTime += dt;
        if (u.isFlying && u.y > 0.15) {
          u.y = Math.max(0.1, u.y - dt * 6.5);
          u.rig.root.position.y = u.y;
        }
        if (u.kind === 'railgun_tank') {
          u.rig.body.rotation.z = Math.min(0.16, u.dyingTime * 0.5);
          u.rig.body.position.y = Math.max(-0.25, -u.dyingTime * 0.3);
        } else {
          u.rig.body.rotation.x = Math.min(Math.PI * 0.48, u.dyingTime * 4.2);
          u.rig.body.position.y = Math.max(-0.2, -u.dyingTime * 0.5);
        }
        const fadeScale = Math.max(0.01, 1 - Math.max(0, u.dyingTime - 0.35) * 2.2);
        u.rig.root.scale.setScalar(fadeScale);
        continue;
      }

      if (u.hitFlash > 0) {
        u.hitFlash = Math.max(0, u.hitFlash - dt * 6);
      }
      if (u.freezeTimer > 0) {
        u.freezeTimer = Math.max(0, u.freezeTimer - dt);
      }
      if (u.rageTimer > 0) {
        u.rageTimer = Math.max(0, u.rageTimer - dt);
      }
      this.applyEntityVisualTint(
        u.rig.hitFlashMaterials,
        u.hitFlash,
        u.freezeTimer > 0,
        u.rageTimer > 0
      );

      // Fiery exhaust sparks beneath flying Jetpack Raiders & Mythic Dragons!
      if (
        (u.kind === 'jetpack_trooper' || u.kind === 'fire_dragon' || u.kind === 'storm_dragon') &&
        Math.random() < dt * (u.kind === 'jetpack_trooper' ? 14 : 9)
      ) {
        const sparkCol =
          u.kind === 'storm_dragon'
            ? 0x38f9ff
            : u.kind === 'fire_dragon'
            ? 0xff7b00
            : Math.random() > 0.4
            ? 0xff9f1c
            : 0x38bdf8;
        this.spawnParticle(
          u.x + (Math.random() - 0.5) * 0.5,
          u.y + 0.25,
          u.z + (Math.random() - 0.5) * 0.5,
          (Math.random() - 0.5) * 0.5,
          -1.4,
          (Math.random() - 0.5) * 0.5,
          sparkCol,
          0.26,
          0.3,
          0.05,
          0
        );
      }

      // Pulse Bomber's ticking C4 bomb LED / Exo-Titan reactor core
      if (u.rig.bombLight) {
        const pulse = 0.8 + Math.sin(performance.now() * 0.018) * 0.6;
        (u.rig.bombLight.material as THREE.MeshStandardMaterial).emissiveIntensity = pulse * 1.5;
      }
      if (u.rig.coreGlow) {
        const pulse = 1.3 + Math.sin(performance.now() * 0.01) * 0.7;
        (u.rig.coreGlow.material as THREE.MeshStandardMaterial).emissiveIntensity = pulse;
      }

      // Spin Kamikaze Drone quad-rotors & flap 5D Dragon Wings smoothly!
      if (u.rig.propellers) {
        const rotorSpeed = u.freezeTimer > 0 ? 4 : 26;
        for (const prop of u.rig.propellers) {
          prop.rotation.y += dt * rotorSpeed;
        }
      }
      if (u.rig.leftWing && u.rig.rightWing) {
        const flap = Math.sin(performance.now() * (u.freezeTimer > 0 ? 0.002 : 0.0095) + u.walkPhase) * 0.52;
        u.rig.leftWing.rotation.z = flap;
        u.rig.rightWing.rotation.z = -flap;
      }

      // Handle Airborne Paratrooper smooth parachute descent!
      if (u.dropping) {
        u.dropTime -= dt;
        const frac = THREE.MathUtils.clamp(u.dropTime / 2.4, 0, 1);
        u.y = frac * 12.0;
        u.rig.root.position.set(u.x, u.y, u.z);
        u.rig.body.rotation.z = Math.sin(performance.now() * 0.0045 + u.walkPhase) * 0.13 * frac;

        if (u.dropTime <= 0) {
          u.dropping = false;
          u.y = 0;
          u.rig.body.rotation.z = 0;
          u.rig.body.position.y = 0;
          u.rig.root.position.y = 0;
          if (u.rig.parachute) {
            u.rig.parachute.visible = false;
          }
          this.spawnShockwave(u.x, u.z, 1.35, 0xe2e8f0, 0.38);
          soundEngine.playMeleeSlam();
        }
        continue;
      }

      // Cryo Freeze / Tesla Shock halts movement, firing & resets Inferno Beam ramp-up!
      if (u.freezeTimer > 0) {
        if (u.kind === 'inferno_trooper') {
          u.infernoHeat = 1.0;
          u.infernoTargetId = null;
        }
        if (Math.random() < dt * 4) {
          this.spawnParticle(
            u.x + (Math.random() - 0.5) * 0.7,
            u.y + 0.8 + Math.random() * 0.7,
            u.z + (Math.random() - 0.5) * 0.7,
            0,
            0.55,
            0,
            0x7dd3fc,
            0.45,
            0.22,
            0.05,
            0.3
          );
        }
        continue;
      }

      const rageMult = u.rageTimer > 0 ? 1.45 : 1.0;
      u.attackCooldown = Math.max(0, u.attackCooldown - dt * rageMult);
      u.recoil = Math.max(0, u.recoil - dt * 5.2);

      // 0A. Aegis Shield Engineer Periodic AoE Barrier & Restoration Wave!
      if (u.shieldPulseRadius > 0) {
        u.shieldPulseTimer -= dt * rageMult;
        if (u.shieldPulseTimer <= 0) {
          u.shieldPulseTimer = 3.2;
          let restoredAny = false;
          for (const ally of aliveUnits) {
            if (ally.team !== u.team || ally.dropping) continue;
            if (Math.hypot(ally.x - u.x, ally.z - u.z) <= u.shieldPulseRadius) {
              if (ally.hp < ally.maxHp) {
                ally.hp = Math.min(ally.maxHp, ally.hp + u.healAmount);
                if (u.team === 'player') {
                  this.spawnFloatingText(ally.x, ally.y + 1.85, ally.z, `+${u.healAmount}`, 'heal');
                }
                restoredAny = true;
              }
            }
          }
          if (restoredAny) {
            this.spawnShockwave(u.x, u.z, u.shieldPulseRadius, 0x22d3ee, 0.55);
            soundEngine.playShieldPulse();
          }
        }
      }

      // 0B. Combat Medic Priority: Heal wounded nearby allied soldiers!
      let healTarget: UnitEntity | null = null;
      if (u.isHealer) {
        let lowestRatio = 0.99;
        for (const ally of aliveUnits) {
          if (ally === u || ally.team !== u.team || ally.dropping || ally.isFlying) continue;
          const d = Math.hypot(ally.x - u.x, ally.z - u.z);
          const ratio = ally.hp / ally.maxHp;
          if (d <= u.range + 0.8 && ratio < lowestRatio) {
            lowestRatio = ratio;
            healTarget = ally;
          }
        }
      }

      if (healTarget) {
        const aimAngle = Math.atan2(healTarget.x - u.x, healTarget.z - u.z);
        u.rotationY = this.lerpAngle(u.rotationY, aimAngle, dt * 4.5);
        u.rig.body.rotation.z = THREE.MathUtils.lerp(u.rig.body.rotation.z, 0, dt * 6);
        u.rig.leftLeg.rotation.x = THREE.MathUtils.lerp(u.rig.leftLeg.rotation.x, 0.08, dt * 6);
        u.rig.rightLeg.rotation.x = THREE.MathUtils.lerp(u.rig.rightLeg.rotation.x, -0.08, dt * 8);
        if (u.attackCooldown <= 0) {
          u.attackCooldown = u.attackInterval;
          u.recoil = 0.6;
          healTarget.hp = Math.min(healTarget.maxHp, healTarget.hp + u.healAmount);
          if (u.team === 'player') {
            this.spawnFloatingText(healTarget.x, healTarget.y + 1.7, healTarget.z, `+${u.healAmount}`, 'heal');
          }
          const muzzle = u.rig.muzzleOffset
            .clone()
            .applyAxisAngle(new THREE.Vector3(0, 1, 0), u.rotationY)
            .add(new THREE.Vector3(u.x, u.y, u.z));
          this.spawnLaserBeam(muzzle, new THREE.Vector3(healTarget.x, 1.0, healTarget.z), 0x34d399, 0.28);
          this.spawnShockwave(healTarget.x, healTarget.z, 1.05, 0x34d399, 0.36);
          for (let i = 0; i < 4; i++) {
            this.spawnParticle(
              healTarget.x + (Math.random() - 0.5) * 0.6,
              0.7 + Math.random() * 0.6,
              healTarget.z + (Math.random() - 0.5) * 0.6,
              0,
              1.6,
              0,
              0x34d399,
              0.42,
              0.28,
              0.08,
              -0.4
            );
          }
          this.pushOnlineFx({ kind: 'heal', x: healTarget.x, z: healTarget.z });
          soundEngine.playHeal();
        }
        u.rig.root.position.set(u.x, u.y, u.z);
        u.rig.root.rotation.y = u.rotationY;
        continue;
      }

      // 1. Acquire Enemy Target (respecting targetsBuildingsOnly, canTargetAir & aggroRange!)
      let targetUnit: UnitEntity | null = null;
      let targetTower: TowerEntity | null = null;
      let bestDist = Infinity;

      if (!u.targetsBuildingsOnly) {
        for (const other of aliveUnits) {
          if (other.team === u.team || other.dropping) continue;
          if (other.isFlying && !u.canTargetAir) continue;
          const d = Math.hypot(other.x - u.x, other.z - u.z);
          if (d <= u.aggroRange && d < bestDist) {
            bestDist = d;
            targetUnit = other;
          }
        }
      }

      if (!targetUnit) {
        const enemyTowers = this.towers.filter((t) => t.team !== u.team && t.alive);
        for (const t of enemyTowers) {
          const d = Math.hypot(t.x - u.x, t.z - u.z);
          const bias = t.kind === 'citadel' && enemyTowers.length > 1 ? 2.6 : 0;
          if (d + bias < bestDist) {
            bestDist = d + bias;
            targetTower = t;
          }
        }
      }

      const targetX = targetUnit ? targetUnit.x : targetTower ? targetTower.x : 0;
      const targetZ = targetUnit ? targetUnit.z : targetTower ? targetTower.z : u.team === 'player' ? -12 : 12;
      const targetRadius = targetUnit ? targetUnit.radius : targetTower ? targetTower.radius : 0.8;
      const distToTarget = Math.hypot(targetX - u.x, targetZ - u.z);
      const effectiveRange = u.range + targetRadius;

      // 2. Combat OR Smart Bridge / Aerial Steering!
      const isHeavyChassis =
        u.kind === 'diamond_golem' ||
        u.kind === 'titan_mech' ||
        u.kind === 'railgun_tank' ||
        u.kind === 'juggernaut';
      const turnRate = isHeavyChassis ? 3.0 : u.isFlying ? 5.5 : 4.8;

      if ((targetUnit || targetTower) && distToTarget <= effectiveRange) {
        const aimAngle = Math.atan2(targetX - u.x, targetZ - u.z);
        u.rotationY = this.lerpAngle(u.rotationY, aimAngle, dt * turnRate);
        u.rig.body.rotation.z = THREE.MathUtils.lerp(u.rig.body.rotation.z, 0, dt * 6);

        // Spin Gatling Minigun rotary barrel fast while engaging!
        if (u.rig.rotaryBarrel) {
          u.rig.rotaryBarrel.rotation.z += dt * 28;
        }

        if (!u.isFlying) {
          u.rig.leftLeg.rotation.x = THREE.MathUtils.lerp(u.rig.leftLeg.rotation.x, 0.08, dt * 5.5);
          u.rig.rightLeg.rotation.x = THREE.MathUtils.lerp(u.rig.rightLeg.rotation.x, -0.08, dt * 5.5);
          u.rig.body.position.y = Math.sin(performance.now() * 0.008 + u.walkPhase) * 0.03;
        } else {
          const baseAlt = u.kind === 'fire_dragon' || u.kind === 'storm_dragon' ? 2.65 : 2.0;
          u.walkPhase += dt * 4.5;
          u.y = baseAlt + Math.sin(u.walkPhase) * 0.16;
          u.rig.body.rotation.x = THREE.MathUtils.lerp(u.rig.body.rotation.x, 0.05, dt * 8);
          u.rig.baseRing.position.y = -u.y + 0.05;
        }

        if (u.attackCooldown <= 0) {
          u.attackCooldown = u.attackInterval;
          u.recoil = 1.0;
          this.performUnitAttack(u, targetUnit, targetTower);
        }
      } else {
        // Flying Drones cross straight over the river without bridges!
        const waypoint = u.isFlying
          ? { x: targetX, z: targetZ }
          : this.getBridgeWaypoint(u.x, u.z, targetX, targetZ);
        const dx = waypoint.x - u.x;
        const dz = waypoint.z - u.z;
        const len = Math.hypot(dx, dz) || 1;
        let dirX = dx / len;
        let dirZ = dz / len;

        // Soft separation from nearby soldiers of same altitude layer
        let sepX = 0;
        let sepZ = 0;
        for (const other of aliveUnits) {
          if (other === u || other.dropping || other.isFlying !== u.isFlying) continue;
          const sx = u.x - other.x;
          const sz = u.z - other.z;
          const sd = Math.hypot(sx, sz);
          const minSep = u.radius + other.radius + 0.25;
          if (sd > 0.001 && sd < minSep) {
            const push = (minSep - sd) / minSep;
            sepX += (sx / sd) * push * 1.85;
            sepZ += (sz / sd) * push * 1.85;
          }
        }

        // Ground units steer cleanly around tower plinths
        if (!u.isFlying) {
          for (const t of this.towers) {
            if (!t.alive) continue;
            const tx = u.x - t.x;
            const tz = u.z - t.z;
            const td = Math.hypot(tx, tz);
            const minT = u.radius + t.radius + 0.15;
            if (td > 0.001 && td < minT) {
              const push = (minT - td) / minT;
              sepX += (tx / td) * push * 3.0;
              sepZ += (tz / td) * push * 3.0;
            }
          }
        }

        dirX += sepX * 0.6;
        dirZ += sepZ * 0.6;
        const nLen = Math.hypot(dirX, dirZ) || 1;
        dirX /= nLen;
        dirZ /= nLen;

        if (u.kind === 'inferno_trooper') {
          u.infernoTargetId = null;
          u.infernoHeat = 1.0;
        }

        const effectiveSpeed = u.moveSpeed * rageMult;
        const nextX = THREE.MathUtils.clamp(
          u.x + dirX * effectiveSpeed * dt,
          -ARENA.HALF_W + 0.55,
          ARENA.HALF_W - 0.55
        );
        let nextZ = THREE.MathUtils.clamp(
          u.z + dirZ * effectiveSpeed * dt,
          -ARENA.HALF_L + 0.55,
          ARENA.HALF_L - 0.55
        );

        // Ground units stay out of river/lava/energy trench unless on a valid bridge!
        if (!u.isFlying) {
          if (!this.isOnAnyBridgeX(nextX) && Math.abs(nextZ) < ARENA.RIVER_HALF_W + 0.25) {
            nextZ = u.z >= 0 ? ARENA.RIVER_HALF_W + 0.28 : -(ARENA.RIVER_HALF_W + 0.28);
          }
        }

        u.x = nextX;
        u.z = nextZ;

        const moveAngle = Math.atan2(dirX, dirZ);
        u.rotationY = this.lerpAngle(u.rotationY, moveAngle, dt * turnRate * 0.9);

        if (u.isFlying) {
          const baseAlt = u.kind === 'fire_dragon' || u.kind === 'storm_dragon' ? 2.65 : 2.0;
          u.walkPhase += dt * 6;
          u.y = baseAlt + Math.sin(u.walkPhase) * 0.18;
          u.rig.body.rotation.x = u.kind === 'fire_dragon' || u.kind === 'storm_dragon' ? 0.12 : 0.24;
          u.rig.baseRing.position.y = -u.y + 0.05;
        } else if (u.kind === 'railgun_tank') {
          // Tracked armored battle tank rolls smoothly with slight heavy engine rumble!
          u.walkPhase += dt * 9;
          u.rig.body.position.y = Math.sin(u.walkPhase) * 0.025;
        } else {
          // Ground-speed-synced natural walking stride (no foot skating, calm realistic pace!)
          u.walkPhase += dt * (0.9 + effectiveSpeed * 5.2);
          const stride = Math.sin(u.walkPhase) * 0.44;
          u.rig.leftLeg.rotation.x = stride;
          u.rig.rightLeg.rotation.x = -stride;
          u.rig.body.position.y = Math.abs(Math.sin(u.walkPhase)) * 0.042;
          u.rig.body.rotation.z = Math.sin(u.walkPhase) * 0.032;

          // Subtle footstep dust puffs for grounded immersion!
          if (Math.random() < dt * (0.9 + effectiveSpeed * 1.8) && this.particles.length < 150) {
            const dustCol =
              this.mapId === 'winter' || this.mapId === 'christmas'
                ? 0xf3f8ff
                : this.mapId === 'summer' || this.mapId === 'desert'
                ? 0xe6cf9e
                : 0xd8cfb4;
            this.spawnParticle(
              u.x + (Math.random() - 0.5) * 0.3,
              0.12,
              u.z + (Math.random() - 0.5) * 0.3,
              (Math.random() - 0.5) * 0.35,
              0.3 + Math.random() * 0.25,
              (Math.random() - 0.5) * 0.35,
              dustCol,
              0.5,
              0.16,
              0.38,
              -0.2
            );
          }
        }
      }

      if (u.kind === 'railgun_tank' && u.rig.tankTurret) {
        u.rig.tankTurret.position.z = -0.05 - u.recoil * 0.24;
      } else if (u.kind !== 'drone_swarm' && u.kind !== 'fire_dragon' && u.kind !== 'storm_dragon') {
        const baseArmX =
          u.kind === 'bomber'
            ? -Math.PI * 0.58
            : u.kind === 'juggernaut' || u.kind === 'minigunner' || u.kind === 'diamond_golem'
            ? -Math.PI * 0.34
            : -Math.PI * 0.45;
        const isMeleeSwing =
          u.kind === 'juggernaut' ||
          u.kind === 'cyber_ninja' ||
          u.kind === 'royal_knight' ||
          u.kind === 'diamond_golem';
        u.rig.rightArm.rotation.x = baseArmX - u.recoil * (isMeleeSwing ? -0.85 : 0.28);
      }
      u.rig.root.position.set(u.x, u.y, u.z);
      u.rig.root.rotation.y = u.rotationY;
    }

    // Prune fully finished death animations & free GPU resources
    this.units = this.units.filter((u) => {
      if (!u.alive && u.dyingTime > 0.85) {
        this.dynamicGroup.remove(u.rig.root);
        this.disposeObject3D(u.rig.root);
        return false;
      }
      return true;
    });
  }

  private getBridgeWaypoint(ux: number, uz: number, tx: number, tz: number): { x: number; z: number } {
    const unitOnSouth = uz > ARENA.RIVER_HALF_W + 0.1;
    const unitOnNorth = uz < -(ARENA.RIVER_HALF_W + 0.1);
    const targetOnSouth = tz > 0;
    const targetOnNorth = tz < 0;

    const bridges = MAPS[this.mapId].threeBridges
      ? [ARENA.BRIDGE_LEFT_X, ARENA.BRIDGE_CENTER_X, ARENA.BRIDGE_RIGHT_X]
      : [ARENA.BRIDGE_LEFT_X, ARENA.BRIDGE_RIGHT_X];

    // Need to cross river/lava? Pick closest bridge dynamically!
    if ((unitOnSouth && targetOnNorth) || (unitOnNorth && targetOnSouth)) {
      let bridgeX = bridges[0];
      let bestScore = Infinity;
      for (const bx of bridges) {
        const score = Math.abs(ux - bx) + Math.abs(tx - bx) * 0.35;
        if (score < bestScore) {
          bestScore = score;
          bridgeX = bx;
        }
      }

      if (Math.abs(ux - bridgeX) > 1.05) {
        return { x: bridgeX, z: unitOnSouth ? ARENA.RIVER_HALF_W + 0.85 : -(ARENA.RIVER_HALF_W + 0.85) };
      }
      return { x: bridgeX, z: unitOnSouth ? -(ARENA.RIVER_HALF_W + 1.2) : ARENA.RIVER_HALF_W + 1.2 };
    }

    // If currently ON a bridge deck, finish crossing cleanly!
    if (!unitOnSouth && !unitOnNorth) {
      let bridgeX = bridges[0];
      let minDist = Infinity;
      for (const bx of bridges) {
        const d = Math.abs(ux - bx);
        if (d < minDist) {
          minDist = d;
          bridgeX = bx;
        }
      }
      return { x: bridgeX, z: tz > 0 ? ARENA.RIVER_HALF_W + 1.1 : -(ARENA.RIVER_HALF_W + 1.1) };
    }

    return { x: tx, z: tz };
  }

  private performUnitAttack(u: UnitEntity, targetUnit: UnitEntity | null, targetTower: TowerEntity | null) {
    const tx = targetUnit ? targetUnit.x : targetTower!.x;
    const ty = targetUnit ? targetUnit.y + (targetUnit.isFlying ? 0.65 : 0.95) : 1.4;
    const tz = targetUnit ? targetUnit.z : targetTower!.z;

    const worldMuzzle = u.rig.muzzleOffset
      .clone()
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), u.rotationY)
      .add(new THREE.Vector3(u.x, u.y, u.z));

    const card = CARDS[u.cardId];

    if (card.projectileType === 'melee') {
      // Heavy Shield Juggernaut ground slam!
      soundEngine.playMeleeSlam();
      this.spawnShockwave(tx, tz, 1.35, u.team === 'player' ? 0x38bdf8 : 0xf87171, 0.3);
      if (targetUnit) this.damageUnit(targetUnit, u.damage, u.team);
      if (targetTower) this.damageTower(targetTower, u.damage, u.team);
      return;
    }

    if (card.projectileType === 'flame') {
      // Roaring cone flamethrower burst!
      soundEngine.playFlame();
      const fwdX = Math.sin(u.rotationY);
      const fwdZ = Math.cos(u.rotationY);
      for (let i = 0; i < 8; i++) {
        const spread = (Math.random() - 0.5) * 0.7;
        const speed = 3.8 + Math.random() * 2.8;
        this.spawnParticle(
          worldMuzzle.x,
          worldMuzzle.y,
          worldMuzzle.z,
          (fwdX + spread) * speed,
          0.45 + Math.random() * 0.6,
          (fwdZ + spread) * speed,
          i % 2 === 0 ? 0xff7b00 : 0xffdf40,
          0.32 + Math.random() * 0.14,
          0.45,
          1.25,
          -0.6
        );
      }
      // Splash damage in flame zone centered ahead of Pyro (ground targets)
      const hitX = u.x + fwdX * 1.85;
      const hitZ = u.z + fwdZ * 1.85;
      this.applySplashDamage(u.team, hitX, hitZ, u.splashRadius, u.damage, 1.0, 0, 0, undefined, false);
      return;
    }

    if (card.projectileType === 'sniper') {
      // Instant high-velocity railgun laser beam + massive impact spark!
      soundEngine.playSniper();
      this.spawnLaserBeam(
        worldMuzzle,
        new THREE.Vector3(tx, ty, tz),
        u.team === 'player' ? 0x38f9ff : 0xff6b35,
        0.24
      );
      this.spawnParticle(worldMuzzle.x, worldMuzzle.y, worldMuzzle.z, 0, 0.2, 0, 0xffffff, 0.14, 0.6, 0.05, 0);
      this.spawnExplosionParticles(tx, ty, tz, 0.6, 'small');
      if (targetUnit) this.damageUnit(targetUnit, u.damage, u.team);
      if (targetTower) this.damageTower(targetTower, u.damage, u.team);
      return;
    }

    if (card.projectileType === 'bomb') {
      this.fireProjectile({
        team: u.team,
        type: 'bomb',
        sx: worldMuzzle.x,
        sy: worldMuzzle.y,
        sz: worldMuzzle.z,
        tx,
        ty: 0.35,
        tz,
        targetUnitId: targetUnit?.id,
        targetTowerId: targetTower?.id,
        damage: u.damage,
        splashRadius: u.splashRadius,
        speed: 6.8,
        arcHeight: 3.2,
      });
      return;
    }

    if (card.projectileType === 'drone_bomb' && u.suicideOnAttack) {
      // Kamikaze Drone dives & detonates in an electric blast!
      soundEngine.playExplosion('small');
      this.cameraShake = Math.max(this.cameraShake, 0.35);
      this.spawnDynamicLight(tx, 1.3, tz, 0x22d3ee, 10, 0.32);
      this.spawnBlastDome(tx, tz, 1.45, 0x38bdf8, 0.32);
      this.spawnExplosionParticles(tx, 0.8, tz, 1.0, 'small');
      this.spawnShockwave(tx, tz, u.splashRadius, 0x22d3ee, 0.35);
      this.applySplashDamage(u.team, tx, tz, u.splashRadius, u.damage, 0.85, 0.45);
      u.hp = 0;
      u.alive = false;
      u.dyingTime = 0.9;
      u.rig.baseRing.visible = false;
      return;
    }

    if (card.projectileType === 'minigun') {
      soundEngine.playMinigun();
      this.spawnParticle(worldMuzzle.x, worldMuzzle.y, worldMuzzle.z, 0, 0.08, 0, 0xfef08a, 0.09, 0.55, 0.05, 0);
      this.fireProjectile({
        team: u.team,
        type: 'minigun',
        sx: worldMuzzle.x,
        sy: worldMuzzle.y,
        sz: worldMuzzle.z,
        tx: tx + (Math.random() - 0.5) * 0.35,
        ty,
        tz: tz + (Math.random() - 0.5) * 0.35,
        targetUnitId: targetUnit?.id,
        targetTowerId: targetTower?.id,
        damage: u.damage,
        splashRadius: 0,
        speed: 22,
        arcHeight: 0.08,
      });
      return;
    }

    if (card.projectileType === 'mortar') {
      soundEngine.playMortar();
      this.spawnParticle(worldMuzzle.x, worldMuzzle.y, worldMuzzle.z, 0, 1.5, 0, 0xffd166, 0.25, 0.75, 0.1, 0);
      this.fireProjectile({
        team: u.team,
        type: 'mortar',
        sx: worldMuzzle.x,
        sy: worldMuzzle.y,
        sz: worldMuzzle.z,
        tx,
        ty: 0.3,
        tz,
        targetUnitId: targetUnit?.id,
        targetTowerId: targetTower?.id,
        damage: u.damage,
        splashRadius: u.splashRadius,
        speed: 8.0,
        arcHeight: 7.4,
      });
      return;
    }

    if (card.projectileType === 'plasma') {
      soundEngine.playPlasma();
      this.spawnParticle(worldMuzzle.x, worldMuzzle.y, worldMuzzle.z, 0, 0.2, 0, 0x38bdf8, 0.16, 0.75, 0.1, 0);
      this.fireProjectile({
        team: u.team,
        type: 'plasma',
        sx: worldMuzzle.x,
        sy: worldMuzzle.y,
        sz: worldMuzzle.z,
        tx,
        ty,
        tz,
        targetUnitId: targetUnit?.id,
        targetTowerId: targetTower?.id,
        damage: u.damage,
        splashRadius: u.splashRadius,
        speed: 13.5,
        arcHeight: 0.35,
      });
      return;
    }

    if (card.projectileType === 'shotgun') {
      // Heavy multi-pellet buckshot cone with close-range knockback!
      soundEngine.playShotgun();
      this.cameraShake = Math.max(this.cameraShake, 0.25);
      const fwdX = Math.sin(u.rotationY);
      const fwdZ = Math.cos(u.rotationY);
      for (let i = 0; i < 6; i++) {
        const sp = (Math.random() - 0.5) * 0.65;
        this.spawnParticle(
          worldMuzzle.x,
          worldMuzzle.y,
          worldMuzzle.z,
          (fwdX + sp) * 8.5,
          0.35 + Math.random() * 0.4,
          (fwdZ + sp) * 8.5,
          i % 2 === 0 ? 0xffdf66 : 0xff7b00,
          0.18,
          0.38,
          0.06,
          0.5
        );
      }
      const coneX = u.x + fwdX * 1.95;
      const coneZ = u.z + fwdZ * 1.95;
      this.spawnShockwave(coneX, coneZ, 1.85, 0xfb923c, 0.26);
      this.applySplashDamage(u.team, coneX, coneZ, u.splashRadius, u.damage, 0.85, 1.35, 0, {
        x: u.x,
        z: u.z,
      });
      return;
    }

    if (card.projectileType === 'tesla') {
      // Crackling 3D Zigzag Chain Lightning jumping across up to 3 enemies + electric micro-stun!
      soundEngine.playTeslaZap();
      const hitIds = new Set<string>();
      let prevPos = worldMuzzle.clone();
      const maxChains = card.chainCount ?? 3;
      const stunSec = card.stunDuration ?? 0.55;

      if (targetUnit) {
        let current: UnitEntity | null = targetUnit;
        for (let step = 0; step < maxChains && current; step++) {
          hitIds.add(current.id);
          const curPos = new THREE.Vector3(current.x, current.y + 1.0, current.z);
          this.spawnChainLightning(prevPos, curPos, 0x38f9ff, 0.26);
          this.damageUnit(current, Math.round(u.damage * (1 - step * 0.14)), u.team, 'zap');
          if (current.alive) {
            current.freezeTimer = Math.max(current.freezeTimer, stunSec);
          }
          prevPos = curPos;

          // Jump to nearest unhit enemy within 3.6 units
          let nextTarget: UnitEntity | null = null;
          let bestD = 3.6;
          for (const cand of this.units) {
            if (!cand.alive || cand.dropping || cand.team === u.team || hitIds.has(cand.id)) continue;
            const d = Math.hypot(cand.x - current.x, cand.z - current.z);
            if (d < bestD) {
              bestD = d;
              nextTarget = cand;
            }
          }
          current = nextTarget;
        }
      } else if (targetTower) {
        this.spawnChainLightning(prevPos, new THREE.Vector3(tx, ty, tz), 0x38f9ff, 0.26);
        this.damageTower(targetTower, u.damage, u.team);
        targetTower.freezeTimer = Math.max(targetTower.freezeTimer, stunSec);
      }
      return;
    }

    if (card.projectileType === 'inferno') {
      // Continuous Thermal Inferno Laser ramping from 1.0x up to 2.8x on same target!
      const lockId = targetUnit ? targetUnit.id : targetTower ? targetTower.id : null;
      if (lockId && u.infernoTargetId === lockId) {
        u.infernoHeat = Math.min(2.8, u.infernoHeat + 0.34);
      } else {
        u.infernoTargetId = lockId;
        u.infernoHeat = 1.0;
      }
      const tickDmg = Math.round(u.damage * u.infernoHeat);
      soundEngine.playInfernoTick(u.infernoHeat);

      const beamColor = u.infernoHeat > 2.2 ? 0xfff3b0 : u.infernoHeat > 1.55 ? 0xff7b00 : 0xff3b00;
      const beamRadius = 0.045 + u.infernoHeat * 0.032;
      this.spawnLaserBeam(worldMuzzle, new THREE.Vector3(tx, ty, tz), beamColor, 0.42, beamRadius);
      this.spawnParticle(tx, ty, tz, 0, 1.2, 0, beamColor, 0.25, 0.45 * (u.infernoHeat * 0.6), 0.05, 0);

      if (targetUnit) {
        this.damageUnit(targetUnit, tickDmg, u.team, u.infernoHeat > 1.9 ? 'crit' : 'damage');
      } else if (targetTower) {
        this.damageTower(targetTower, tickDmg, u.team);
      }
      return;
    }

    if (card.projectileType === 'dragon_fire') {
      // Flying 5D Inferno Dragon Explosive Molten Fireball!
      soundEngine.playDragonBreath();
      this.fireProjectile({
        team: u.team,
        type: 'dragon_fire',
        sx: worldMuzzle.x,
        sy: worldMuzzle.y,
        sz: worldMuzzle.z,
        tx,
        ty,
        tz,
        targetUnitId: targetUnit?.id,
        targetTowerId: targetTower?.id,
        damage: u.damage,
        splashRadius: u.splashRadius,
        speed: 12.0,
        arcHeight: 0.65,
      });
      return;
    }

    if (card.projectileType === 'dragon_storm') {
      // Flying 5D Storm Dragon 4-Target Sky Chain Lightning!
      soundEngine.playDragonBreath();
      soundEngine.playTeslaZap();
      const hitIds = new Set<string>();
      let prevPos = worldMuzzle.clone();
      const maxChains = card.chainCount ?? 4;
      const stunSec = card.stunDuration ?? 0.55;

      if (targetUnit) {
        let current: UnitEntity | null = targetUnit;
        for (let step = 0; step < maxChains && current; step++) {
          hitIds.add(current.id);
          const curPos = new THREE.Vector3(current.x, current.y + 1.0, current.z);
          this.spawnChainLightning(prevPos, curPos, 0x22d3ee, 0.3);
          this.damageUnit(current, Math.round(u.damage * (1 - step * 0.12)), u.team, 'zap');
          if (current.alive) current.freezeTimer = Math.max(current.freezeTimer, stunSec);
          prevPos = curPos;

          let nextTarget: UnitEntity | null = null;
          let bestD = 4.2;
          for (const cand of this.units) {
            if (!cand.alive || cand.dropping || cand.team === u.team || hitIds.has(cand.id)) continue;
            const d = Math.hypot(cand.x - current.x, cand.z - current.z);
            if (d < bestD) {
              bestD = d;
              nextTarget = cand;
            }
          }
          current = nextTarget;
        }
      } else if (targetTower) {
        this.spawnChainLightning(prevPos, new THREE.Vector3(tx, ty, tz), 0x22d3ee, 0.3);
        this.damageTower(targetTower, u.damage, u.team);
        targetTower.freezeTimer = Math.max(targetTower.freezeTimer, stunSec);
      }
      return;
    }

    if (card.projectileType === 'knight_sword' || card.projectileType === 'golem_smash') {
      const isGolem = card.projectileType === 'golem_smash';
      if (isGolem) {
        soundEngine.playMeleeSlam();
        this.cameraShake = Math.max(this.cameraShake, 0.48);
        this.spawnShockwave(tx, tz, 2.2, 0x38bdf8, 0.38);
      } else {
        soundEngine.playKatanaSlash();
        this.spawnShockwave(tx, tz, 1.45, 0xfbbf24, 0.28);
      }
      if (targetUnit) this.damageUnit(targetUnit, u.damage, u.team, isGolem ? 'crit' : 'damage');
      if (targetTower) this.damageTower(targetTower, u.damage, u.team);
      return;
    }

    if (card.projectileType === 'arrow') {
      soundEngine.playBowTwang();
      this.fireProjectile({
        team: u.team,
        type: 'arrow',
        sx: worldMuzzle.x,
        sy: worldMuzzle.y,
        sz: worldMuzzle.z,
        tx,
        ty,
        tz,
        targetUnitId: targetUnit?.id,
        targetTowerId: targetTower?.id,
        damage: u.damage,
        splashRadius: 0,
        speed: 16.5,
        arcHeight: 1.35,
      });
      return;
    }

    if (card.projectileType === 'arcane_fire') {
      soundEngine.playArcaneCast();
      this.fireProjectile({
        team: u.team,
        type: 'arcane_fire',
        sx: worldMuzzle.x,
        sy: worldMuzzle.y,
        sz: worldMuzzle.z,
        tx,
        ty,
        tz,
        targetUnitId: targetUnit?.id,
        targetTowerId: targetTower?.id,
        damage: u.damage,
        splashRadius: u.splashRadius,
        speed: 11.5,
        arcHeight: 1.2,
      });
      return;
    }

    if (card.projectileType === 'katana') {
      // Blazing Cyber Ninja Twin Plasma Katana Slash!
      soundEngine.playKatanaSlash();
      this.spawnShockwave(tx, tz, 1.35, 0x2dd4bf, 0.24);
      for (let i = 0; i < 5; i++) {
        this.spawnParticle(
          tx + (Math.random() - 0.5) * 0.5,
          ty + (Math.random() - 0.5) * 0.4,
          tz + (Math.random() - 0.5) * 0.5,
          (Math.random() - 0.5) * 3.5,
          1.4,
          (Math.random() - 0.5) * 3.5,
          0x2dd4bf,
          0.24,
          0.32,
          0.05,
          2.0
        );
      }
      if (targetUnit) this.damageUnit(targetUnit, u.damage, u.team, 'crit');
      if (targetTower) this.damageTower(targetTower, u.damage, u.team);
      return;
    }

    if (card.projectileType === 'railgun') {
      // Heavy 5D Railgun Tank Supersonic Electromagnetic Blast + Piercing Cyan Trail!
      soundEngine.playRailgun();
      this.cameraShake = Math.max(this.cameraShake, 0.55);
      this.spawnLaserBeam(worldMuzzle, new THREE.Vector3(tx, ty, tz), 0x38f9ff, 0.3, 0.11);
      this.spawnDynamicLight(tx, 1.6, tz, 0x38bdf8, 16, 0.36);
      this.spawnBlastDome(tx, tz, 1.75, 0x38bdf8, 0.35);
      this.spawnShockwave(tx, tz, u.splashRadius, 0x38f9ff, 0.42);
      this.spawnExplosionParticles(tx, 0.5, tz, 1.25, 'medium');
      this.applySplashDamage(u.team, tx, tz, u.splashRadius, u.damage, 1.0, 0.9);
      return;
    }

    if (card.projectileType === 'aegis_bolt') {
      soundEngine.playRifle();
      this.fireProjectile({
        team: u.team,
        type: 'aegis_bolt',
        sx: worldMuzzle.x,
        sy: worldMuzzle.y,
        sz: worldMuzzle.z,
        tx,
        ty,
        tz,
        targetUnitId: targetUnit?.id,
        targetTowerId: targetTower?.id,
        damage: u.damage,
        splashRadius: 0,
        speed: 18,
        arcHeight: 0.12,
      });
      return;
    }

    if (card.projectileType === 'jet_plasma') {
      soundEngine.playPlasma();
      this.fireProjectile({
        team: u.team,
        type: 'jet_plasma',
        sx: worldMuzzle.x,
        sy: worldMuzzle.y,
        sz: worldMuzzle.z,
        tx,
        ty,
        tz,
        targetUnitId: targetUnit?.id,
        targetTowerId: targetTower?.id,
        damage: u.damage,
        splashRadius: 0,
        speed: 17,
        arcHeight: 0.12,
      });
      return;
    }

    if (card.projectileType === 'rocket') {
      soundEngine.playRocketLaunch();
      this.fireProjectile({
        team: u.team,
        type: 'rocket',
        sx: worldMuzzle.x,
        sy: worldMuzzle.y,
        sz: worldMuzzle.z,
        tx,
        ty,
        tz,
        targetUnitId: targetUnit?.id,
        targetTowerId: targetTower?.id,
        damage: u.damage,
        splashRadius: u.splashRadius,
        speed: 11.5,
        arcHeight: 0.65,
      });
      return;
    }

    // Default rapid assault rifle / medic pulse sidearm tracer burst
    soundEngine.playRifle();
    this.spawnParticle(worldMuzzle.x, worldMuzzle.y, worldMuzzle.z, 0, 0.1, 0, 0xfff099, 0.1, 0.45, 0.05, 0);
    this.fireProjectile({
      team: u.team,
      type: 'bullet',
      sx: worldMuzzle.x,
      sy: worldMuzzle.y,
      sz: worldMuzzle.z,
      tx,
      ty,
      tz,
      targetUnitId: targetUnit?.id,
      targetTowerId: targetTower?.id,
      damage: u.damage,
      splashRadius: 0,
      speed: 19,
      arcHeight: 0.14,
    });
  }

  private fireProjectile(cfg: {
    team: Team;
    type:
      | 'bullet'
      | 'bomb'
      | 'rocket'
      | 'turret'
      | 'mortar'
      | 'plasma'
      | 'minigun'
      | 'jet_plasma'
      | 'aegis_bolt'
      | 'dragon_fire'
      | 'arrow'
      | 'arcane_fire';
    sx: number;
    sy: number;
    sz: number;
    tx: number;
    ty: number;
    tz: number;
    targetUnitId?: string;
    targetTowerId?: string;
    damage: number;
    splashRadius: number;
    speed: number;
    arcHeight: number;
  }) {
    let mesh: THREE.Object3D;
    if (cfg.type === 'bomb' || cfg.type === 'mortar') {
      const g = new THREE.Group();
      const s = cfg.type === 'mortar' ? 0.3 : 0.24;
      const body = new THREE.Mesh(
        new THREE.SphereGeometry(s, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 })
      );
      const glow = new THREE.Mesh(
        new THREE.SphereGeometry(s * 0.48, 8, 8),
        new THREE.MeshBasicMaterial({ color: cfg.type === 'mortar' ? 0xfb7185 : 0xff6a00 })
      );
      glow.position.y = s;
      g.add(body, glow);
      mesh = g;
    } else if (cfg.type === 'plasma' || cfg.type === 'dragon_fire' || cfg.type === 'arcane_fire') {
      const g = new THREE.Group();
      const isFire = cfg.type === 'dragon_fire' || cfg.type === 'arcane_fire';
      const coreColor = isFire ? 0xff7b00 : cfg.team === 'player' ? 0x38f9ff : 0xff5e3a;
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(cfg.type === 'dragon_fire' ? 0.34 : 0.28, 12, 10),
        new THREE.MeshBasicMaterial({ color: coreColor })
      );
      const halo = new THREE.Mesh(
        new THREE.SphereGeometry(cfg.type === 'dragon_fire' ? 0.48 : 0.4, 10, 8),
        new THREE.MeshBasicMaterial({ color: isFire ? 0xfef08a : 0xffffff, transparent: true, opacity: 0.5 })
      );
      g.add(orb, halo);
      mesh = g;
    } else if (cfg.type === 'arrow') {
      // Wrapped inside a Group so lookAt() aims the arrow tip straight along velocity!
      const g = new THREE.Group();
      const arrowColor = cfg.team === 'player' ? 0xf472b6 : 0xfb923c;
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.026, 0.026, 0.78, 6),
        new THREE.MeshBasicMaterial({ color: arrowColor })
      );
      shaft.rotation.x = Math.PI / 2;
      const tip = new THREE.Mesh(
        new THREE.ConeGeometry(0.065, 0.2, 6),
        new THREE.MeshBasicMaterial({ color: 0xfef08a })
      );
      tip.rotation.x = Math.PI / 2;
      tip.position.z = 0.44;
      g.add(shaft, tip);
      mesh = g;
    } else if (cfg.type === 'rocket') {
      const g = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.11, 0.65, 8),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.5, roughness: 0.35 })
      );
      body.rotation.x = Math.PI / 2;
      const tip = new THREE.Mesh(
        new THREE.ConeGeometry(0.1, 0.24, 8),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.8, roughness: 0.2 })
      );
      tip.rotation.x = Math.PI / 2;
      tip.position.z = 0.42;
      const exhaust = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0xffb703 })
      );
      exhaust.position.z = -0.38;
      g.add(body, tip, exhaust);
      mesh = g;
    } else if (cfg.type === 'minigun') {
      mesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.07, 0.07, 0.72),
        new THREE.MeshBasicMaterial({ color: 0xfef08a })
      );
    } else if (cfg.type === 'jet_plasma' || cfg.type === 'aegis_bolt') {
      const boltColor =
        cfg.type === 'aegis_bolt' ? 0x22d3ee : cfg.team === 'player' ? 0x818cf8 : 0xfb7185;
      mesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.11, 0.68),
        new THREE.MeshBasicMaterial({ color: boltColor })
      );
    } else {
      // Glowing crisp tracer bolt
      const tracerColor = cfg.team === 'player' ? 0x7dd3fc : 0xfca5a5;
      mesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.08, cfg.type === 'turret' ? 0.62 : 0.44),
        new THREE.MeshBasicMaterial({ color: tracerColor })
      );
    }

    mesh.position.set(cfg.sx, cfg.sy, cfg.sz);
    this.fxGroup.add(mesh);

    const dist = Math.hypot(cfg.tx - cfg.sx, cfg.tz - cfg.sz);
    const duration = Math.max(0.1, dist / cfg.speed);

    this.projectiles.push({
      id: `pr_${this.idCounter++}`,
      team: cfg.team,
      type: cfg.type,
      startX: cfg.sx,
      startY: cfg.sy,
      startZ: cfg.sz,
      x: cfg.sx,
      y: cfg.sy,
      z: cfg.sz,
      targetX: cfg.tx,
      targetY: cfg.ty,
      targetZ: cfg.tz,
      targetUnitId: cfg.targetUnitId,
      targetTowerId: cfg.targetTowerId,
      progress: 0,
      duration,
      arcHeight: cfg.arcHeight,
      damage: cfg.damage,
      splashRadius: cfg.splashRadius,
      towerDamageMultiplier: 1.0,
      mesh,
      smokeTimer: 0,
    });
  }

  private updateProjectiles(dt: number) {
    // Snapshot current projectiles so sub-projectiles spawned inside resolveProjectileImpact (e.g. 6x Cluster Bomblets!) are preserved!
    const currentBatch = this.projectiles;
    this.projectiles = [];
    const remaining: ProjectileEntity[] = [];

    for (const p of currentBatch) {
      // Mild homing for non-aoe bullets & plasma bolts so fast aerial units aren't missed
      if (
        p.targetUnitId &&
        (p.type === 'bullet' ||
          p.type === 'turret' ||
          p.type === 'minigun' ||
          p.type === 'plasma' ||
          p.type === 'jet_plasma' ||
          p.type === 'aegis_bolt' ||
          p.type === 'arrow' ||
          p.type === 'dragon_fire' ||
          p.type === 'arcane_fire')
      ) {
        const target = this.units.find((u) => u.id === p.targetUnitId && u.alive);
        if (target) {
          p.targetX = target.x;
          p.targetY = target.isFlying ? target.y + 0.45 : 0.95;
          p.targetZ = target.z;
        }
      }

      p.progress += dt / p.duration;
      const t = Math.min(1, p.progress);

      const prevX = p.x;
      const prevY = p.y;
      const prevZ = p.z;

      p.x = THREE.MathUtils.lerp(p.startX, p.targetX, t);
      p.z = THREE.MathUtils.lerp(p.startZ, p.targetZ, t);
      const linearY = THREE.MathUtils.lerp(p.startY, p.targetY, t);
      p.y = linearY + Math.sin(t * Math.PI) * p.arcHeight;

      p.mesh.position.set(p.x, p.y, p.z);

      if (p.type === 'bomb' || p.type === 'mortar') {
        p.mesh.rotation.x += dt * 11;
        p.mesh.rotation.z += dt * 7;
      } else if (
        p.type === 'megabomb' ||
        p.type === 'cryo' ||
        p.type === 'rage' ||
        p.type === 'cluster' ||
        p.type === 'nuke'
      ) {
        p.mesh.rotation.y += dt * 6;
        if (p.reticleMesh) {
          p.reticleMesh.rotation.y += dt * 4.5;
        }
      } else {
        const dx = p.x - prevX;
        const dy = p.y - prevY;
        const dz = p.z - prevZ;
        if (dx * dx + dy * dy + dz * dz > 0.00001) {
          p.mesh.lookAt(p.x + dx, p.y + dy, p.z + dz);
        }
      }

      // Smoke & Frost trails on Rockets, Mortar, Bombs, Cryo Strike, and Royal Mega Bomb!
      if (
        p.type === 'rocket' ||
        p.type === 'bomb' ||
        p.type === 'mortar' ||
        p.type === 'megabomb' ||
        p.type === 'cryo' ||
        p.type === 'rage' ||
        p.type === 'cluster' ||
        p.type === 'cluster_sub' ||
        p.type === 'nuke' ||
        p.type === 'dragon_fire' ||
        p.type === 'arcane_fire'
      ) {
        p.smokeTimer -= dt;
        if (p.smokeTimer <= 0) {
          const isOrbital =
            p.type === 'megabomb' ||
            p.type === 'cryo' ||
            p.type === 'rage' ||
            p.type === 'cluster' ||
            p.type === 'nuke';
          p.smokeTimer = isOrbital ? 0.016 : 0.032;
          const trailColor =
            p.type === 'nuke'
              ? 0xa3e635
              : p.type === 'cryo'
              ? 0x38bdf8
              : p.type === 'rage'
              ? 0xc084fc
              : p.type === 'cluster' || p.type === 'cluster_sub'
              ? 0xec4899
              : p.type === 'megabomb' || p.type === 'dragon_fire' || p.type === 'arcane_fire'
              ? 0xff8c1a
              : 0xd4d4d8;
          this.spawnParticle(
            p.x,
            p.y,
            p.z,
            (Math.random() - 0.5) * 0.5,
            0.35,
            (Math.random() - 0.5) * 0.5,
            trailColor,
            isOrbital ? 0.45 : 0.3,
            isOrbital ? 0.72 : 0.32,
            isOrbital ? 1.55 : 0.85,
            0
          );
        }
      }

      if (t >= 1) {
        this.resolveProjectileImpact(p);
        this.fxGroup.remove(p.mesh);
        this.disposeObject3D(p.mesh);
        if (p.reticleMesh) {
          this.fxGroup.remove(p.reticleMesh);
          this.disposeObject3D(p.reticleMesh);
        }
      } else {
        remaining.push(p);
      }
    }

    // Merge survivors + any newly spawned sub-projectiles (such as Cluster Bomb 6x pods)!
    this.projectiles = [...remaining, ...this.projectiles];
  }

  private resolveProjectileImpact(p: ProjectileEntity) {
    if (p.type === 'nuke') {
      this.pushOnlineFx({ kind: 'boom_mega', x: p.targetX, z: p.targetZ, color: 0xa3e635 });
      soundEngine.playNukeExplosion();
      triggerTelegramHaptic('heavy');
      this.cameraShake = 2.4;
      this.slowMoTimer = 0.52;
      this.cameraFocusKick.set(p.targetX * 0.12, -1.1, 0);

      this.spawnDynamicLight(p.targetX, 3.6, p.targetZ, 0xa3e635, 36, 1.15);
      // 3-tier glowing 5D mushroom cloud blast domes!
      this.spawnBlastDome(p.targetX, p.targetZ, 5.2, 0xa3e635, 0.85, 0.45);
      this.spawnBlastDome(p.targetX, p.targetZ, 3.8, 0xfacc15, 0.72, 3.1);
      this.spawnBlastDome(p.targetX, p.targetZ, 2.5, 0xffffff, 0.42, 1.5);
      this.spawnExplosionParticles(p.targetX, 0.9, p.targetZ, 3.4, 'mega');
      this.spawnShockwave(p.targetX, p.targetZ, p.splashRadius * 1.45, 0xa3e635, 0.92);
      this.spawnShockwave(p.targetX, p.targetZ, p.splashRadius * 1.05, 0xfacc15, 0.65);
      this.spawnShockwave(p.targetX, p.targetZ, p.splashRadius * 0.7, 0xffffff, 0.42);
      this.stampCrater(p.targetX, p.targetZ, 5.2);

      this.applySplashDamage(
        p.team,
        p.targetX,
        p.targetZ,
        p.splashRadius,
        p.damage,
        p.towerDamageMultiplier,
        3.4
      );
      return;
    }

    if (p.type === 'megabomb') {
      this.pushOnlineFx({ kind: 'boom_mega', x: p.targetX, z: p.targetZ, color: 0xff7b00 });
      soundEngine.playExplosion('mega');
      triggerTelegramHaptic('heavy');
      this.cameraShake = 1.65;
      this.slowMoTimer = 0.34;
      this.cameraFocusKick.set(p.targetX * 0.09, -0.7, 0);

      this.spawnDynamicLight(p.targetX, 2.2, p.targetZ, 0xff8c1a, 24, 0.75);
      this.spawnBlastDome(p.targetX, p.targetZ, 3.6, 0xff7b00, 0.55);
      this.spawnBlastDome(p.targetX, p.targetZ, 2.2, 0xfff3b0, 0.32);
      this.spawnExplosionParticles(p.targetX, 0.5, p.targetZ, 2.6, 'mega');
      this.spawnShockwave(p.targetX, p.targetZ, p.splashRadius * 1.28, 0xff9f1c, 0.65);
      this.spawnShockwave(p.targetX, p.targetZ, p.splashRadius * 0.9, 0xffffff, 0.4);
      this.stampCrater(p.targetX, p.targetZ, 3.8);

      this.applySplashDamage(
        p.team,
        p.targetX,
        p.targetZ,
        p.splashRadius,
        p.damage,
        p.towerDamageMultiplier,
        2.6 // Strong 5D knockback wave!
      );
      return;
    }

    if (p.type === 'cryo') {
      // LIQUID-NITROGEN 5D CRYO FREEZE STRIKE!!
      soundEngine.playCryoFreeze();
      this.cameraShake = Math.max(this.cameraShake, 0.85);
      this.spawnDynamicLight(p.targetX, 2.0, p.targetZ, 0x38bdf8, 20, 0.7);
      this.spawnBlastDome(p.targetX, p.targetZ, p.splashRadius * 0.95, 0x38bdf8, 0.55);
      this.spawnShockwave(p.targetX, p.targetZ, p.splashRadius * 1.18, 0x7dd3fc, 0.62);
      this.spawnShockwave(p.targetX, p.targetZ, p.splashRadius * 0.72, 0xffffff, 0.38);
      for (let i = 0; i < 24; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 2.0 + Math.random() * 4.5;
        this.spawnParticle(
          p.targetX,
          0.6,
          p.targetZ,
          Math.cos(a) * spd,
          2.2 + Math.random() * 3.8,
          Math.sin(a) * spd,
          i % 2 === 0 ? 0xe0f2fe : 0x38bdf8,
          0.65,
          0.55,
          0.12,
          7.0,
          true
        );
      }

      this.applySplashDamage(
        p.team,
        p.targetX,
        p.targetZ,
        p.splashRadius,
        p.damage,
        p.towerDamageMultiplier,
        0.35,
        p.freezeDuration ?? 3.6
      );
      return;
    }

    if (p.type === 'rage') {
      // 5D RAGE BEACON SPEED & FURY AURA!
      soundEngine.playRageAura();
      this.spawnDynamicLight(p.targetX, 1.8, p.targetZ, 0xc084fc, 18, 0.7);
      this.spawnShockwave(p.targetX, p.targetZ, p.splashRadius, 0xc084fc, 0.55);
      this.spawnFloatingText(p.targetX, 1.9, p.targetZ, '⚡ سرعت +۴۵٪', 'rage');

      const zoneGroup = new THREE.Group();
      const fillDisk = new THREE.Mesh(
        new THREE.CircleGeometry(p.splashRadius, 36),
        new THREE.MeshBasicMaterial({
          color: 0xa855f7,
          transparent: true,
          opacity: 0.16,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      fillDisk.rotation.x = -Math.PI / 2;
      const borderRing = new THREE.Mesh(
        new THREE.RingGeometry(p.splashRadius - 0.18, p.splashRadius, 36),
        new THREE.MeshBasicMaterial({
          color: 0xe879f9,
          transparent: true,
          opacity: 0.78,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      borderRing.rotation.x = -Math.PI / 2;
      zoneGroup.add(fillDisk, borderRing);
      zoneGroup.position.set(p.targetX, 0.08, p.targetZ);
      this.fxGroup.add(zoneGroup);

      const dur = p.rageDuration ?? 6.2;
      this.rageZones.push({
        team: p.team,
        x: p.targetX,
        z: p.targetZ,
        radius: p.splashRadius,
        ttl: dur,
        maxTtl: dur,
        mesh: zoneGroup,
      });

      // Light shock dmg to enemies caught on drop
      this.applySplashDamage(p.team, p.targetX, p.targetZ, p.splashRadius, p.damage, p.towerDamageMultiplier, 0.35);
      return;
    }

    if (p.type === 'cluster') {
      // MID-AIR SPLIT INTO 6 STAGGERED 5D EXPLOSIVE SUB-BOMB PODS!!
      soundEngine.playExplosion('medium');
      this.spawnBlastDome(p.targetX, p.targetZ, 1.8, 0xec4899, 0.35, 7.4);
      this.spawnExplosionParticles(p.targetX, 7.2, p.targetZ, 1.15, 'small');

      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2 + Math.random() * 0.4;
        const dist = 0.85 + Math.random() * (p.splashRadius - 1.1);
        const bx = THREE.MathUtils.clamp(p.targetX + Math.cos(angle) * dist, -ARENA.HALF_W + 0.7, ARENA.HALF_W - 0.7);
        const bz = THREE.MathUtils.clamp(p.targetZ + Math.sin(angle) * dist, -ARENA.HALF_L + 0.7, ARENA.HALF_L - 0.7);

        const subMesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.32, 10, 8),
          new THREE.MeshStandardMaterial({
            color: 0xec4899,
            emissive: 0xf43f5e,
            emissiveIntensity: 0.9,
            metalness: 0.6,
            roughness: 0.25,
          })
        );
        subMesh.position.set(p.targetX, 7.5, p.targetZ);
        this.fxGroup.add(subMesh);

        this.projectiles.push({
          id: `sub_${this.idCounter++}`,
          team: p.team,
          type: 'cluster_sub',
          startX: p.targetX,
          startY: 7.5,
          startZ: p.targetZ,
          x: p.targetX,
          y: 7.5,
          z: p.targetZ,
          targetX: bx,
          targetY: 0.25,
          targetZ: bz,
          progress: 0,
          duration: 0.28 + i * 0.095,
          arcHeight: 1.4,
          damage: p.damage,
          splashRadius: 2.35,
          towerDamageMultiplier: p.towerDamageMultiplier,
          mesh: subMesh,
          smokeTimer: 0,
        });
      }
      return;
    }

    if (p.type === 'cluster_sub') {
      soundEngine.playExplosion('medium');
      this.cameraShake = Math.max(this.cameraShake, 0.72);
      this.spawnDynamicLight(p.targetX, 1.5, p.targetZ, 0xec4899, 14, 0.35);
      this.spawnBlastDome(p.targetX, p.targetZ, 1.85, 0xff6b35, 0.32);
      this.spawnExplosionParticles(p.targetX, 0.4, p.targetZ, 1.35, 'medium');
      this.spawnShockwave(p.targetX, p.targetZ, p.splashRadius, 0xec4899, 0.35);
      this.stampCrater(p.targetX, p.targetZ, 1.9);
      this.applySplashDamage(p.team, p.targetX, p.targetZ, p.splashRadius, p.damage, p.towerDamageMultiplier, 0.85);
      return;
    }

    if (p.splashRadius > 0) {
      const isPlasma = p.type === 'plasma';
      const isMortar = p.type === 'mortar';
      soundEngine.playExplosion(p.type === 'rocket' || isMortar ? 'medium' : 'small');
      this.cameraShake = Math.max(this.cameraShake, isMortar ? 0.68 : p.type === 'rocket' ? 0.55 : 0.38);
      this.spawnDynamicLight(p.targetX, 1.4, p.targetZ, isPlasma ? 0x38bdf8 : 0xff7b00, 13, 0.4);
      this.spawnBlastDome(
        p.targetX,
        p.targetZ,
        isMortar ? 1.9 : p.type === 'rocket' ? 1.65 : 1.35,
        isPlasma ? 0x38f9ff : 0xff8c1a,
        0.34
      );
      this.spawnExplosionParticles(p.targetX, 0.4, p.targetZ, isMortar ? 1.5 : p.type === 'rocket' ? 1.35 : 1.15, 'medium');
      this.spawnShockwave(p.targetX, p.targetZ, p.splashRadius, isPlasma ? 0x38bdf8 : 0xfb923c, 0.4);
      if (!isPlasma) {
        this.stampCrater(p.targetX, p.targetZ, isMortar ? 2.1 : p.type === 'rocket' ? 1.8 : 1.55);
      }

      // Ground-only artillery (Bomber & Mortar) should not damage high-flying Dragons/Drones!
      const hitsAir = p.type !== 'bomb' && p.type !== 'mortar';
      this.applySplashDamage(
        p.team,
        p.targetX,
        p.targetZ,
        p.splashRadius,
        p.damage,
        1.0,
        0.65,
        0,
        undefined,
        hitsAir
      );
      return;
    }

    // Single target bullet/turret impact
    this.spawnParticle(p.targetX, p.targetY, p.targetZ, 0, 0.5, 0, 0xffdf66, 0.16, 0.38, 0.05, 0);
    if (p.targetUnitId) {
      const target = this.units.find((u) => u.id === p.targetUnitId && u.alive);
      if (target) this.damageUnit(target, p.damage, p.team);
    } else if (p.targetTowerId) {
      const tower = this.towers.find((tw) => tw.id === p.targetTowerId && tw.alive);
      if (tower) this.damageTower(tower, p.damage, p.team);
    }
  }

  private applySplashDamage(
    attackerTeam: Team,
    cx: number,
    cz: number,
    radius: number,
    damage: number,
    towerMult: number,
    knockback = 0,
    freezeDuration = 0,
    knockbackOrigin?: { x: number; z: number },
    hitsAir = true
  ) {
    const ox = knockbackOrigin ? knockbackOrigin.x : cx;
    const oz = knockbackOrigin ? knockbackOrigin.z : cz;
    for (const u of this.units) {
      if (!u.alive || u.dropping || u.team === attackerTeam) continue;
      if (u.isFlying && !hitsAir) continue;
      const dist = Math.hypot(u.x - cx, u.z - cz);
      if (dist <= radius + u.radius) {
        this.damageUnit(u, damage, attackerTeam, freezeDuration > 0 ? 'freeze' : 'damage');
        if (freezeDuration > 0 && u.alive) {
          u.freezeTimer = Math.max(u.freezeTimer, freezeDuration);
        }
        if (knockback > 0 && u.alive) {
          const kdx = u.x - ox;
          const kdz = u.z - oz;
          const kDist = Math.hypot(kdx, kdz) || 1;
          const nx = kdx / kDist;
          const nz = kdz / kDist;
          const push =
            knockback * (u.kind === 'titan_mech' ? 0.2 : u.kind === 'juggernaut' ? 0.35 : 1.0);
          const nextX = THREE.MathUtils.clamp(u.x + nx * push, -ARENA.HALF_W + 0.6, ARENA.HALF_W - 0.6);
          const nextZ = THREE.MathUtils.clamp(u.z + nz * push, -ARENA.HALF_L + 0.6, ARENA.HALF_L - 0.6);
          if (u.isFlying) {
            u.x = nextX;
            u.z = nextZ;
          } else {
            // Prevent ground knockback from pushing troops off a bridge into river/lava!
            const nextOverRiver = Math.abs(nextZ) < ARENA.RIVER_HALF_W + 0.25;
            if (!nextOverRiver || this.isOnAnyBridgeX(nextX)) {
              u.x = nextX;
              u.z = nextZ;
            }
          }
        }
      }
    }

    for (const t of this.towers) {
      if (!t.alive || t.team === attackerTeam) continue;
      const dist = Math.hypot(t.x - cx, t.z - cz);
      if (dist <= radius + t.radius * 0.85) {
        this.damageTower(t, Math.round(damage * towerMult), attackerTeam);
        if (freezeDuration > 0 && t.alive) {
          t.freezeTimer = Math.max(t.freezeTimer, freezeDuration);
        }
      }
    }
  }

  private damageUnit(
    u: UnitEntity,
    dmg: number,
    attackerTeam: Team,
    textTone: FloatingCombatText['tone'] = 'damage'
  ) {
    if (!u.alive) return;
    u.hp -= dmg;
    u.hitFlash = 1.0;
    if (attackerTeam === 'player') {
      this.stats.damageDealt += dmg;
      if (dmg >= 50 || textTone !== 'damage') {
        this.spawnFloatingText(
          u.x,
          u.y + 1.65,
          u.z,
          textTone === 'zap' ? `⚡-${dmg}` : textTone === 'freeze' ? `❄️-${dmg}` : `-${dmg}`,
          dmg >= 180 ? 'crit' : textTone
        );
      }
    }

    if (u.hp <= 0) {
      u.hp = 0;
      u.alive = false;
      u.rig.baseRing.visible = false;
      if (attackerTeam === 'player' && this.phase === 'playing') {
        this.stats.enemyUnitsDefeated += 1;
        this.recentKills += 1;
        this.comboTimer = 2.4;
        if (this.recentKills === 3) {
          this.triggerCallout('سه‌گانه انفجاری! 🔥', 'TRIPLE COMBO! 🔥', 'orange');
        } else if (this.recentKills === 5) {
          this.triggerCallout('طوفان bombClub! 💥', 'UNSTOPPABLE! 💥', 'gold');
        }
      }
      // Classic Pro Diamond Golem Massive Crystal Shatter Nova on Death!
      if (u.deathExplosionDamage > 0 && u.deathExplosionRadius > 0) {
        soundEngine.playExplosion('medium');
        this.cameraShake = Math.max(this.cameraShake, 0.95);
        this.spawnDynamicLight(u.x, 1.8, u.z, 0x38bdf8, 18, 0.55);
        this.spawnBlastDome(u.x, u.z, u.deathExplosionRadius * 0.9, 0x38f9ff, 0.48);
        this.spawnShockwave(u.x, u.z, u.deathExplosionRadius, 0x7dd3fc, 0.55);
        this.spawnExplosionParticles(u.x, 1.0, u.z, 1.8, 'medium');
        this.applySplashDamage(
          u.team,
          u.x,
          u.z,
          u.deathExplosionRadius,
          u.deathExplosionDamage,
          0.8,
          1.8,
          0,
          undefined,
          false
        );
      } else {
        this.pushOnlineFx({ kind: 'boom_small', x: u.x, z: u.z });
      this.spawnExplosionParticles(u.x, 0.7, u.z, 0.65, 'small');
      }
    }
  }

  private damageTower(t: TowerEntity, dmg: number, attackerTeam: Team) {
    if (!t.alive) return;
    t.hitFlash = 1.0;
    if (this.phase === 'title') {
      // Keep demo diorama bunkers intact on title screen!
      return;
    }
    t.hp -= dmg;

    // Taking damage wakes up the Command Citadel!
    if (t.kind === 'citadel' && !t.active) {
      t.active = true;
    }

    if (attackerTeam === 'player') {
      this.stats.damageDealt += dmg;
      if (dmg >= 65) {
        this.spawnFloatingText(t.x, 3.1, t.z, `-${dmg}`, dmg >= 180 ? 'crit' : 'damage');
      }
    }

    if (t.hp <= 0) {
      t.hp = 0;
      t.alive = false;
      t.rig.intactGroup.visible = false;
      t.rig.ruinGroup.visible = true;

      const siblingCitadel = this.towers.find((tw) => tw.team === t.team && tw.kind === 'citadel');
      if (siblingCitadel) siblingCitadel.active = true;

      // MASSIVE 5D TOWER DEMOLITION SPECTACLE!!
      soundEngine.playExplosion('tower');
      triggerTelegramHaptic('heavy');
      this.cameraShake = 2.0;
      this.slowMoTimer = 0.45;
      this.spawnDynamicLight(t.x, 3.0, t.z, 0xff6a00, 30, 0.95);
      this.spawnBlastDome(t.x, t.z, 4.4, 0xff6a00, 0.65);
      this.spawnBlastDome(t.x, t.z, 2.8, 0xfff3b0, 0.36);
      this.spawnExplosionParticles(t.x, 1.4, t.z, 3.1, 'mega');
      this.spawnShockwave(t.x, t.z, 5.6, t.team === 'enemy' ? 0xfbbf24 : 0xef4444, 0.78);
      this.stampCrater(t.x, t.z, 4.4);

      if (t.team === 'enemy') {
        this.stats.towersDestroyed += 1;
      }
      this.stats.playerStars = this.countStars('player');
      this.stats.enemyStars = this.countStars('enemy');

      if (t.team === 'enemy') {
        this.triggerCallout(
          t.kind === 'citadel' ? 'قلعه حریف با خاک یکسان شد! ۳ ستاره طلایی!' : 'ایول! سنگر حریف ترکیده شد! +۱ ستاره',
          t.kind === 'citadel' ? 'RIVAL CITADEL DESTROYED! 3 STARS!' : 'ENEMY BUNKER DOWN! +1 STAR',
          'gold'
        );
      } else {
        this.triggerCallout(
          t.kind === 'citadel' ? 'قلعه ما سقوط کرد!' : 'مراقب باش! سنگر دفاعی ما رفت!',
          t.kind === 'citadel' ? 'OUR CITADEL FELL!' : 'OUR BUNKER WAS DESTROYED!',
          'red'
        );
      }
    }
  }

  private countStars(team: Team): number {
    const enemyTowers = this.towers.filter((t) => t.team !== team);
    const citadel = enemyTowers.find((t) => t.kind === 'citadel');
    if (citadel && !citadel.alive) return 3;
    return enemyTowers.filter((t) => !t.alive).length;
  }

  private checkWinConditions() {
    const pCitadel = this.towers.find((t) => t.id === 'p_citadel')!;
    const eCitadel = this.towers.find((t) => t.id === 'e_citadel')!;

    if (!eCitadel.alive) {
      this.finishMatch('victory');
      return;
    }
    if (!pCitadel.alive) {
      this.finishMatch('defeat');
      return;
    }

    if (this.isOvertime) {
      const pStars = this.countStars('player');
      const eStars = this.countStars('enemy');
      if (pStars > eStars) this.finishMatch('victory');
      else if (eStars > pStars) this.finishMatch('defeat');
    }
  }

  private finishMatch(outcome: 'victory' | 'defeat' | 'draw') {
    if (this.phase !== 'playing') return;
    this.phase = outcome;
    soundEngine.setBattleSilent(true);
    this.hideDeploymentPreview();
    this.stats.playerStars = this.countStars('player');
    this.stats.enemyStars = this.countStars('enemy');
    soundEngine.playVictory(outcome === 'victory');
    triggerTelegramHaptic(outcome === 'victory' ? 'success' : 'error');
    if (this.matchMode === 'online_p2p' && this.isP2pHost && this.onlineOutcomeCb) {
      this.onlineOutcomeCb(outcome);
      this.sendOnlineSnapshotNow();
    }
    if (this.onMatchEndCb) {
      this.onMatchEndCb(outcome, { ...this.stats }, this.matchMode);
    }
    this.emitHud();
  }

  // ==================== 5D VISUAL FX POOLS ====================

  private spawnParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    color: number,
    maxLife: number,
    startScale: number,
    endScale: number,
    gravity = 9.5,
    isDebris = false
  ) {
    if (this.particles.length > 260) return;
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.92,
    });
    const mesh = new THREE.Mesh(isDebris ? this.boxGeo : this.sphereGeo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(startScale);
    this.fxGroup.add(mesh);

    this.particles.push({
      mesh,
      vx,
      vy,
      vz,
      gravity,
      life: 0,
      maxLife,
      startScale,
      endScale,
      spinX: isDebris ? (Math.random() - 0.5) * 12 : 0,
      spinY: isDebris ? (Math.random() - 0.5) * 12 : 0,
    });
  }

  private spawnExplosionParticles(
    x: number,
    y: number,
    z: number,
    scale: number,
    tier: 'small' | 'medium' | 'mega'
  ) {
    const fireCount = tier === 'small' ? 8 : tier === 'medium' ? 16 : 30;
    const smokeCount = tier === 'small' ? 4 : tier === 'medium' ? 10 : 18;
    const debrisCount = tier === 'small' ? 3 : tier === 'medium' ? 8 : 16;

    // Bright hot fiery core burst
    for (let i = 0; i < fireCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (1.5 + Math.random() * 3.8) * scale;
      this.spawnParticle(
        x + (Math.random() - 0.5) * 0.4 * scale,
        y + Math.random() * 0.4,
        z + (Math.random() - 0.5) * 0.4 * scale,
        Math.cos(a) * spd,
        (2.0 + Math.random() * 4.2) * scale,
        Math.sin(a) * spd,
        i % 3 === 0 ? 0xfff3b0 : i % 2 === 0 ? 0xff9f1c : 0xff4d00,
        0.3 + Math.random() * 0.28,
        0.55 * scale,
        0.08,
        4.0
      );
    }

    // Rising billowing volumetric smoke plume
    for (let i = 0; i < smokeCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (0.4 + Math.random() * 1.4) * scale;
      this.spawnParticle(
        x + (Math.random() - 0.5) * 0.6 * scale,
        y + 0.3,
        z + (Math.random() - 0.5) * 0.6 * scale,
        Math.cos(a) * spd,
        (1.6 + Math.random() * 2.2) * scale,
        Math.sin(a) * spd,
        i % 2 === 0 ? 0x262626 : 0x4b5563,
        0.65 + Math.random() * 0.55,
        0.45 * scale,
        1.55 * scale,
        -0.5
      );
    }

    // Flying metallic/stone shrapnel debris chunks
    for (let i = 0; i < debrisCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (2.8 + Math.random() * 5.2) * scale;
      this.spawnParticle(
        x,
        y + 0.3,
        z,
        Math.cos(a) * spd,
        (4.5 + Math.random() * 5.5) * scale,
        Math.sin(a) * spd,
        i % 2 === 0 ? 0x334155 : 0xf59e0b,
        0.6 + Math.random() * 0.45,
        0.65 * Math.min(1.4, scale),
        0.2,
        16.0,
        true
      );
    }
  }

  private spawnShockwave(x: number, z: number, maxScale: number, color: number, maxLife: number) {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.ringGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.12, z);
    mesh.scale.setScalar(0.2);
    this.fxGroup.add(mesh);

    this.shockwaves.push({ mesh, life: 0, maxLife, maxScale });
  }

  private spawnBlastDome(
    x: number,
    z: number,
    maxScale: number,
    color: number,
    maxLife: number,
    y = 0.35
  ) {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.domeGeo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(0.25);
    this.fxGroup.add(mesh);
    this.blastDomes.push({ mesh, life: 0, maxLife, maxScale });
  }

  private spawnLaserBeam(
    start: THREE.Vector3,
    end: THREE.Vector3,
    color: number,
    maxLife: number,
    radius = 0.055
  ) {
    const dist = start.distanceTo(end);
    const geo = new THREE.CylinderGeometry(radius, radius, dist, 6);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.95,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(start).lerp(end, 0.5);
    mesh.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      end.clone().sub(start).normalize()
    );
    this.fxGroup.add(mesh);
    this.beams.push({ mesh, life: 0, maxLife });
  }

  private spawnChainLightning(start: THREE.Vector3, end: THREE.Vector3, color: number, maxLife: number) {
    const segments = 4;
    let prev = start.clone();
    for (let i = 1; i <= segments; i++) {
      const f = i / segments;
      const pt = start.clone().lerp(end, f);
      if (i < segments) {
        pt.x += (Math.random() - 0.5) * 0.65;
        pt.y += (Math.random() - 0.5) * 0.45;
        pt.z += (Math.random() - 0.5) * 0.65;
      }
      this.spawnLaserBeam(prev, pt, color, maxLife, 0.048);
      prev = pt;
    }
  }

  private spawnFloatingText(
    x: number,
    y: number,
    z: number,
    text: string,
    tone: FloatingCombatText['tone']
  ) {
    if (this.phase !== 'playing') return;
    if (this.floatingTexts.length > 26) {
      this.floatingTexts.shift();
    }
    this.floatingTexts.push({
      id: this.floatingTextId++,
      text,
      tone,
      x: x + (Math.random() - 0.5) * 0.45,
      y,
      z: z + (Math.random() - 0.5) * 0.45,
      life: 0,
      maxLife: 0.85,
    });
  }

  private spawnDynamicLight(
    x: number,
    y: number,
    z: number,
    color: number,
    intensity: number,
    duration: number
  ) {
    // Reuse quietest dynamic point light
    const slot = this.dynamicLights.reduce((a, b) => (a.life >= b.life ? a : b));
    slot.light.color.setHex(color);
    slot.light.position.set(x, y, z);
    slot.light.intensity = intensity;
    slot.life = 0;
    slot.maxLife = duration;
    slot.maxIntensity = intensity;
  }

  private stampCrater(x: number, z: number, size: number) {
    // Keep the Title screen arena pristine & avoid stamping on water/lava!
    if (this.phase === 'title') return;
    if (Math.abs(z) < ARENA.RIVER_HALF_W + 0.3) return;
    const mat = new THREE.MeshBasicMaterial({
      map: this.craterTexture,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    const crater = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
    crater.rotation.x = -Math.PI / 2;
    crater.rotation.z = Math.random() * Math.PI * 2;
    crater.position.set(x, 0.03 + this.craters.length * 0.0004, z);
    this.craterGroup.add(crater);
    this.craters.push(crater);

    if (this.craters.length > 26) {
      const oldest = this.craters.shift()!;
      this.craterGroup.remove(oldest);
      oldest.geometry.dispose();
      (oldest.material as THREE.Material).dispose();
    }
  }

  private updateFx(dt: number) {
    // Particles
    const aliveP: Particle[] = [];
    for (const p of this.particles) {
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.fxGroup.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        continue;
      }
      const f = p.life / p.maxLife;
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.08, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.spinX * dt;
      p.mesh.rotation.y += p.spinY * dt;
      const scale = THREE.MathUtils.lerp(p.startScale, p.endScale, f);
      p.mesh.scale.setScalar(scale);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - f) * 0.92;
      aliveP.push(p);
    }
    this.particles = aliveP;

    // Expanding ground shockwave rings
    const aliveS: ShockwaveRing[] = [];
    for (const s of this.shockwaves) {
      s.life += dt;
      if (s.life >= s.maxLife) {
        this.fxGroup.remove(s.mesh);
        (s.mesh.material as THREE.Material).dispose();
        continue;
      }
      const f = s.life / s.maxLife;
      const eased = 1 - Math.pow(1 - f, 3);
      s.mesh.scale.setScalar(0.2 + eased * s.maxScale);
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - f) * 0.88;
      aliveS.push(s);
    }
    this.shockwaves = aliveS;

    // Laser sniper beams
    const aliveB: LaserBeam[] = [];
    for (const b of this.beams) {
      b.life += dt;
      if (b.life >= b.maxLife) {
        this.fxGroup.remove(b.mesh);
        b.mesh.geometry.dispose();
        (b.mesh.material as THREE.Material).dispose();
        continue;
      }
      const f = b.life / b.maxLife;
      (b.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - f;
      aliveB.push(b);
    }
    this.beams = aliveB;

    // 3D Volumetric glowing explosion fireball domes
    const aliveDomes: BlastDome[] = [];
    for (const d of this.blastDomes) {
      d.life += dt;
      if (d.life >= d.maxLife) {
        this.fxGroup.remove(d.mesh);
        (d.mesh.material as THREE.Material).dispose();
        continue;
      }
      const f = d.life / d.maxLife;
      const eased = 1 - Math.pow(1 - f, 3);
      d.mesh.scale.setScalar(0.25 + eased * d.maxScale);
      (d.mesh.material as THREE.MeshBasicMaterial).opacity = Math.pow(1 - f, 1.5) * 0.82;
      aliveDomes.push(d);
    }
    this.blastDomes = aliveDomes;

    // Dynamic explosion lights decay
    for (const dl of this.dynamicLights) {
      if (dl.maxIntensity > 0) {
        dl.life += dt;
        const f = Math.min(1, dl.life / dl.maxLife);
        dl.light.intensity = dl.maxIntensity * Math.pow(1 - f, 2);
        if (f >= 1) dl.maxIntensity = 0;
      }
    }
  }

  private applyEntityVisualTint(
    materials: THREE.MeshStandardMaterial[],
    hitFlash: number,
    frozen: boolean,
    raged = false
  ) {
    for (const m of materials) {
      if (hitFlash > 0.05) {
        m.emissive.setHex(0xffffff);
        m.emissiveIntensity = hitFlash * 0.65;
      } else if (frozen) {
        m.emissive.setHex(0x38bdf8);
        m.emissiveIntensity = 0.72;
      } else if (raged) {
        m.emissive.setHex(0xc084fc);
        m.emissiveIntensity = 0.58;
      } else {
        m.emissiveIntensity = 0;
      }
    }
  }

  private lerpAngle(a: number, b: number, t: number): number {
    let diff = b - a;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * Math.min(1, t);
  }

  // ==================== 3D -> 2D HUD PROJECTION ====================

  private projectToScreen(x: number, y: number, z: number): { x: number; y: number; visible: boolean } {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    return {
      x: (v.x * 0.5 + 0.5) * w,
      y: (-v.y * 0.5 + 0.5) * h,
      visible: v.z < 1 && v.x >= -1.15 && v.x <= 1.15 && v.y >= -1.15 && v.y <= 1.15,
    };
  }

  private emitHud() {
    const towers = this.towers.map((t) => {
      const p = this.projectToScreen(t.x, t.kind === 'citadel' ? 5.95 : 4.35, t.z);
      return {
        id: t.id,
        team: t.team,
        kind: t.kind,
        hp: Math.ceil(t.hp),
        maxHp: t.maxHp,
        alive: t.alive,
        active: t.active,
        frozen: t.freezeTimer > 0,
        raged: t.rageTimer > 0,
        screenX: p.x,
        screenY: p.y,
        visible: p.visible && t.alive,
      };
    });

    const units = this.units
      .filter(
        (u) =>
          u.alive &&
          !u.dropping &&
          (u.hp < u.maxHp || u.freezeTimer > 0 || u.rageTimer > 0 || u.kind === 'titan_mech' || u.kind === 'inferno_trooper')
      )
      .map((u) => {
        const yOff =
          u.kind === 'diamond_golem'
            ? 3.45
            : u.kind === 'titan_mech'
            ? 3.25
            : u.kind === 'juggernaut'
            ? 2.55
            : u.kind === 'railgun_tank'
            ? 2.3
            : u.kind === 'fire_dragon' || u.kind === 'storm_dragon'
            ? 1.45
            : u.kind === 'drone_swarm'
            ? 1.15
            : 2.15;
        const p = this.projectToScreen(u.x, u.y + yOff, u.z);
        return {
          id: u.id,
          team: u.team,
          hp: Math.ceil(u.hp),
          maxHp: u.maxHp,
          frozen: u.freezeTimer > 0,
          raged: u.rageTimer > 0,
          screenX: p.x,
          screenY: p.y,
          visible: p.visible,
          isBoss:
            u.kind === 'juggernaut' ||
            u.kind === 'titan_mech' ||
            u.kind === 'railgun_tank' ||
            u.kind === 'diamond_golem' ||
            u.kind === 'fire_dragon' ||
            u.kind === 'storm_dragon',
        };
      });

    const floatingTexts: FloatingCombatText[] = this.floatingTexts
      .map((ft) => {
        const p = this.projectToScreen(ft.x, ft.y, ft.z);
        return {
          id: ft.id,
          text: ft.text,
          tone: ft.tone,
          screenX: p.x,
          screenY: p.y,
          alpha: Math.max(0, 1 - ft.life / ft.maxLife),
          visible: p.visible,
        };
      })
      .filter((f) => f.visible)
      .map(({ visible: _v, ...rest }) => rest);

    const minimapBlips: MinimapBlip[] = [
      ...this.towers
        .filter((t) => t.alive)
        .map((t) => ({
          id: t.id,
          team: t.team,
          nx: (t.x + ARENA.HALF_W) / ARENA.WIDTH,
          nz: (t.z + ARENA.HALF_L) / ARENA.LENGTH,
          isTower: true,
        })),
      ...this.units
        .filter((u) => u.alive)
        .map((u) => ({
          id: u.id,
          team: u.team,
          nx: (u.x + ARENA.HALF_W) / ARENA.WIDTH,
          nz: (u.z + ARENA.HALF_L) / ARENA.LENGTH,
          isBoss:
            u.kind === 'titan_mech' ||
            u.kind === 'juggernaut' ||
            u.kind === 'railgun_tank' ||
            u.kind === 'diamond_golem' ||
            u.kind === 'fire_dragon' ||
            u.kind === 'storm_dragon',
        })),
    ];

    this.onHudUpdate({
      phase: this.phase,
      matchMode: this.matchMode,
      mapId: this.mapId,
      opponentInfo: this.opponentInfo,
      timeRemaining: this.timeRemaining,
      isOvertime: this.isOvertime,
      isDoubleEnergy: this.isDoubleEnergy,
      playerEnergy: this.playerDeck.energy,
      maxEnergy: ARENA.MAX_ENERGY,
      playerStars: this.countStars('player'),
      enemyStars: this.countStars('enemy'),
      hand: [...this.playerDeck.hand],
      nextCard: this.playerDeck.queue[0],
      cardLevels: { ...this.playerCardLevels },
      towers,
      units,
      floatingTexts,
      minimapBlips,
      callout: this.callout,
      activeEmotes: this.activeEmotes.map(({ id, team, emote }) => ({ id, team, emote })),
      stats: { ...this.stats },
      cameraMode: this.cameraMode,
      difficulty: this.difficulty,
      enemyZoneUnlockedLeft: this.isEnemyZoneUnlocked('left'),
      enemyZoneUnlockedRight: this.isEnemyZoneUnlocked('right'),
    });
  }

  private handleResize = () => {
    if (this.destroyed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  public dispose() {
    this.destroyed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    this.clearDynamicEntities();
    while (this.mapGroup.children.length > 0) {
      const child = this.mapGroup.children[0];
      this.mapGroup.remove(child);
      this.disposeObject3D(child);
    }
    this.sphereGeo.dispose();
    this.boxGeo.dispose();
    this.ringGeo.dispose();
    this.domeGeo.dispose();
    for (const entry of Object.values(this.mapTextureCache)) {
      entry?.floor.dispose();
      entry?.liquid.dispose();
      entry?.bridge.dispose();
    }
    this.mapTextureCache = {};
    this.concreteTexture?.dispose();
    this.craterTexture?.dispose();
    this.renderer.dispose();
  }
}
