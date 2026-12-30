/* ————————————————— بمب رویال — BombRoyale (v99) —————————————————
   پل میزبانی کامل بازی «بمب رویال» داخل بمب کلاب — نبرد ۱به۱ آنلاین حرفه‌ای با کارت‌های جنگی:
   · موتور سه‌بعدی Three.js (زمین، برج‌ها، سربازهای بمبی، جلوه‌ها) + دک کارت‌های تاکتیکی
   · آنلاین واقعی ۱به۱ با WebRTC/PeerJS — ساخت اتاق با کد، ورود با کد، پینگ زنده، ریمچ
   · رنک‌دار تمرینی مقابل چلنجرهای هوشمند (وقتی حریف واقعی در دسترس نیست)
   · دیک‌بیلدر ۳۰ کارتی، مأموریت‌های روزانه، دوربین‌های سه‌گانه، اوت‌تایم و انرژی دوبرابر
   · نتیجهٔ هر مسابقه با onMatchEnd به جریان رسمی باشگاه (رنک بمب رویال / XP / بمب گلد) می‌رود —
     همان قرارداد پینت‌بال و فوتبال انگشتی؛ خروج با «بازگشت به باشگاه» و دکمهٔ بک تلگرام درست کار می‌کند.
   منبع: سورس کامل بازی آپلودشدهٔ کاربر (BombRoyal v2.0) — همهٔ ماژول‌ها در src/royale/ — */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as RPointerEvent } from 'react';
import { BombRoyalEngine, type StartMatchOptions } from './game/engine';
import { generateCardPortraits } from './game/soldierModels';
import {
  ALL_CARDS,
  CARDS,
  DEFAULT_DECK,
  getCardUpgradeCost,
  MAX_CARD_LEVEL,
} from './game/cards';
import {
  ADMIN_BROADCAST_CHANNEL,
  loadAdminSettings,
  MAPS,
  saveAdminSettings,
} from './game/maps';
import {
  applyMatchMissionProgress,
  getDefaultCardLevels,
  getDefaultMissions,
  loadProfile,
  matchOnlineChallenger,
  saveProfile,
} from './game/profile';
import { OnlineConnStatus, OnlineSessionManager } from './game/network';
import { soundEngine } from './game/sound';
import { triggerTelegramHaptic } from './game/telegram';
import {
  type AdminSettings,
  ARENA,
  type CameraMode,
  type CardId,
  type Difficulty,
  type EmoteId,
  type HudSnapshot,
  type Lang,
  type MapId,
  type MatchMode,
  type MatchStats,
  type OnlineOpponentInfo,
  type PlayerProfile,
} from './game/types';
import { TacticalHud } from './components/TacticalHud';
import { CardDeck } from './components/CardDeck';
import { TitleOverlay } from './components/TitleOverlay';
import { VictoryOverlay } from './components/VictoryOverlay';
import { DeckBuilderModal } from './components/DeckBuilderModal';
import { OnlineLobbyModal, type OnlineLobbyTab } from './components/OnlineLobbyModal';
import { PatchNotesModal } from './components/PatchNotesModal';
import { MissionsModal } from './components/MissionsModal';
import { AdminPanelModal } from './components/AdminPanelModal';

/** نتیجه‌ای که پل به بمب کلاب گزارش می‌کند — همان شکل PbMatchResult */
export interface RoyaleMatchResult {
  won: boolean;
  draw: boolean;
  /** مسابقهٔ ۱به۱ با حریف واقعی (P2P) یا رنک‌دار — برای تفکیک برد آنلاین/تمرین */
  online: boolean;
  us: number;
  them: number;
  stars: number;
  secs: number;
  towers: number;
}

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  matchMode: 'skirmish',
  mapId: 'normal',
  opponentInfo: null,
  timeRemaining: ARENA.MATCH_TIME,
  isOvertime: false,
  isDoubleEnergy: false,
  playerEnergy: 5,
  maxEnergy: ARENA.MAX_ENERGY,
  playerStars: 0,
  enemyStars: 0,
  hand: DEFAULT_DECK.slice(0, 4),
  nextCard: DEFAULT_DECK[4],
  cardLevels: getDefaultCardLevels(),
  towers: [],
  units: [],
  floatingTexts: [],
  minimapBlips: [],
  callout: null,
  activeEmotes: [],
  stats: {
    playerStars: 0,
    enemyStars: 0,
    damageDealt: 0,
    unitsDeployed: 0,
    bombsDropped: 0,
    enemyUnitsDefeated: 0,
    matchDuration: 0,
    towersDestroyed: 0,
    mapId: 'normal',
  },
  cameraMode: 'dynamic',
  difficulty: 'veteran',
  enemyZoneUnlockedLeft: false,
  enemyZoneUnlockedRight: false,
};

const EMPTY_PORTRAITS = ALL_CARDS.reduce((acc, id) => {
  acc[id] = '';
  return acc;
}, {} as Record<CardId, string>);

const CAMERA_CYCLE: CameraMode[] = ['dynamic', 'classic', 'cinematic'];

export function RoyaleGame({
  playerName,
  isClubAdmin = false,
  autoOnline = false,
  onExit,
  onLiveChange,
  onMatchEnd,
}: {
  /** نام واقعی بازیکن از بمب کلاب */
  playerName: string;
  /** فقط مالک کلاب — پنل نقشهٔ بازی */
  isClubAdmin?: boolean;
  /** بازی سریع: مستقیم لابی ۱به۱ باز شود */
  autoOnline?: boolean;
  onExit: () => void;
  onLiveChange?: (live: boolean) => void;
  onMatchEnd: (res: RoyaleMatchResult) => void;
}) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<BombRoyalEngine | null>(null);
  const netRef = useRef<OnlineSessionManager | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [portraits, setPortraits] = useState<Record<CardId, string>>(EMPTY_PORTRAITS);
  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile(playerName));
  const [adminSettings, setAdminSettings] = useState<AdminSettings>(() => loadAdminSettings());
  const [lang, setLang] = useState<Lang>('fa');
  const [muted, setMuted] = useState(false);
  const [showMinimap, setShowMinimap] = useState(true);
  const [showDeckBuilder, setShowDeckBuilder] = useState(false);
  const [deckInspectCard, setDeckInspectCard] = useState<CardId | undefined>(undefined);
  const [showOnlineLobby, setShowOnlineLobby] = useState(false);
  const [onlineLobbyTab, setOnlineLobbyTab] = useState<OnlineLobbyTab>('ranked');
  const [showPatchNotes, setShowPatchNotes] = useState(false);
  const [showMissions, setShowMissions] = useState(false);
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [exitAsk, setExitAsk] = useState(false);

  const [trophyDelta, setTrophyDelta] = useState<number | null>(null);
  const [coinsEarned, setCoinsEarned] = useState(0);

  // Real Online P2P Room state
  const [p2pStatus, setP2pStatus] = useState<OnlineConnStatus>('idle');
  const [p2pRoomCode, setP2pRoomCode] = useState('');
  const [p2pErrorMsg, setP2pErrorMsg] = useState('');
  const [peerNotice, setPeerNotice] = useState<string | null>(null);
  const lastP2pSessionRef = useRef<{
    opponent: OnlineOpponentInfo;
    isHost: boolean;
    mapId: MapId;
  } | null>(null);
  const lastOnlineMatchStartRef = useRef<number>(0);

  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const [dragGhostPos, setDragGhostPos] = useState<{
    x: number;
    y: number;
    active: boolean;
    valid: boolean;
  }>({
    x: 0,
    y: 0,
    active: false,
    valid: false,
  });

  const dragMetaRef = useRef<{
    index: number;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);
  const selectedRef = useRef<number | null>(null);
  const hudRef = useRef<HudSnapshot>(hud);
  const profileRef = useRef<PlayerProfile>(profile);
  const adminRef = useRef<AdminSettings>(adminSettings);
  const adminBcRef = useRef<BroadcastChannel | null>(null);
  /* v100: پل پایدار onMatchEnd — پراپ از Play.tsx با هر رندر جدید می‌شود (تابع inline)،
     اگر مستقیم در زنجیرهٔ useCallback/دپ‌ها بیاید، افکتِ بوت موتور سه‌بعدی هم با هر
     رندرِ تازه از هم می‌پاشد: موتور dispose و از نو ساخته می‌شود، مسابقهٔ رنک‌دار
     لحظهٔ شروع کشته می‌شود و بازی به منو برمی‌گردد (باگ «یهو بک می‌خوره صفحه اصلی»). */
  const onMatchEndRef = useRef(onMatchEnd);
  onMatchEndRef.current = onMatchEnd;

  const effectiveMapId: MapId = adminSettings.lockPlayerMapSelection
    ? adminSettings.activeMap
    : profile.selectedMap;

  useEffect(() => {
    selectedRef.current = selectedIndex;
  }, [selectedIndex]);

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  useEffect(() => {
    adminRef.current = adminSettings;
  }, [adminSettings]);

  // Live Cross-Tab Admin Arena Sync via BroadcastChannel
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const bc = new BroadcastChannel(ADMIN_BROADCAST_CHANNEL);
    adminBcRef.current = bc;
    bc.onmessage = (ev) => {
      const next = ev.data as AdminSettings | undefined;
      if (next && next.activeMap) {
        setAdminSettings(next);
        saveAdminSettings(next);
        if (next.lockPlayerMapSelection) {
          engineRef.current?.setMap(next.activeMap);
          netRef.current?.setLocalMap(next.activeMap);
        }
      }
    };
    return () => {
      bc.close();
      adminBcRef.current = null;
    };
  }, []);

  useEffect(() => {
    hudRef.current = hud;
    if (hud.phase !== 'playing') {
      setSelectedIndex(null);
      setDraggingIndex(null);
      setDragGhostPos((g) => (g.active ? { ...g, active: false } : g));
      dragMetaRef.current = null;
    }
  }, [hud]);

  // پایان مسابقه — پیشرفت داخل بازی + گزارش به جریان رسمی بمب کلاب
  const handleMatchEnd = useCallback(
    (outcome: 'victory' | 'defeat' | 'draw', stats: MatchStats, mode: MatchMode) => {
      const baseCoins = outcome === 'victory' ? 140 : outcome === 'draw' ? 85 : 55;
      const starBonus = stats.playerStars * 35;
      const mapBonus = MAPS[stats.mapId]?.bonusCoins ?? 0;
      const totalCoins = baseCoins + starBonus + mapBonus;
      const gainedXp = outcome === 'victory' ? 95 : 45;
      setCoinsEarned(totalCoins);

      let delta: number | null = null;
      if (mode !== 'skirmish') {
        const winGain = mode === 'online_ranked' ? 30 : 22;
        const lossDrop = mode === 'online_ranked' ? -18 : -10;
        delta = outcome === 'victory' ? winGain : outcome === 'defeat' ? lossDrop : 5;
      }
      setTrophyDelta(delta);

      setProfile((prev) => {
        const next: PlayerProfile = {
          ...prev,
          trophies: delta !== null ? Math.max(0, prev.trophies + delta) : prev.trophies,
          coins: prev.coins + totalCoins,
          xp: prev.xp + gainedXp,
          wins: outcome === 'victory' ? prev.wins + 1 : prev.wins,
          losses: outcome === 'defeat' ? prev.losses + 1 : prev.losses,
          streak: outcome === 'victory' ? prev.streak + 1 : outcome === 'defeat' ? 0 : prev.streak,
          missions: applyMatchMissionProgress(prev.missions, outcome, stats),
        };
        saveProfile(next);
        return next;
      });

      // ————— گزارش رسمی به بمب کلاب: رنک بمب رویال + بمب گلد + XP —————
      onMatchEndRef.current({
        won: outcome === 'victory',
        draw: outcome === 'draw',
        online: mode !== 'skirmish',
        us: stats.playerStars,
        them: stats.enemyStars,
        stars: stats.playerStars,
        secs: stats.matchDuration,
        towers: stats.towersDestroyed,
      });
    },
    /* v100: دپ ثابت — گزارش پایان مسابقه از رف پایدار خوانده می‌شود تا زنجیرهٔ
       buildP2pMatchOptions → افکت بوت موتور هرگز با رندرهای Play نمی‌لرزد */
    [],
  );

  const buildP2pMatchOptions = useCallback(
    (isHost: boolean, opponent: OnlineOpponentInfo, mapId: MapId): StartMatchOptions => {
      lastOnlineMatchStartRef.current = Date.now();
      soundEngine.setBattleSilent(false);
      return {
        matchMode: 'online_p2p',
        mapId,
        eventEnergyMultiplier: adminRef.current.eventEnergyMultiplier,
        opponentInfo: opponent,
        playerDeck: profileRef.current.deck,
        playerCardLevels: profileRef.current.cardLevels,
        isP2pHost: isHost,
        onLocalDeploy: (cardId, x, z, lv) => netRef.current?.sendDeploy(cardId, x, z, lv),
        onlineSnapshotCb: (snap) => netRef.current?.sendSnapshot(snap),
        onlineOutcomeCb: (result) => netRef.current?.sendOutcome(result),
        onMatchEnd: handleMatchEnd,
      };
    },
    /* v100: با handleMatchEnd ثابت، این سازنده هم ثابت است */
    [],
  );

  // Boot 3D Engine + Render Studio 3D Card Portraits + Online Session Manager
  useEffect(() => {
    const generated = generateCardPortraits();
    setPortraits(generated);

    if (!mountRef.current) return;
    const engine = new BombRoyalEngine(mountRef.current, (snapshot) => {
      setHud(snapshot);
    });
    engine.setPlayerDeck(profileRef.current.deck);
    engine.setCardLevels(profileRef.current.cardLevels);
    const bootMap = adminRef.current.lockPlayerMapSelection
      ? adminRef.current.activeMap
      : profileRef.current.selectedMap;
    engine.setMap(bootMap);
    engineRef.current = engine;

    const net = new OnlineSessionManager({
      onStatusChange: (status, code, msg) => {
        setP2pStatus(status);
        setP2pRoomCode(code);
        setP2pErrorMsg(msg ?? '');
      },
      onPeerConnected: (opponent, isHost, matchMap) => {
        lastP2pSessionRef.current = { opponent, isHost, mapId: matchMap };
        soundEngine.playMatchFound();
        triggerTelegramHaptic('success');
        setShowOnlineLobby(false);
        setShowDeckBuilder(false);
        setShowMissions(false);
        setShowPatchNotes(false);
        setShowAdminPanel(false);
        setTrophyDelta(null);
        setCoinsEarned(0);
        setSelectedIndex(null);
        engine.startMatch(buildP2pMatchOptions(isHost, opponent, matchMap));
      },
      onRemoteDeploy: (cardId, x, z, lv) => {
        engine.applyOnlineDeployOnHost(cardId, x, z, lv);
      },
      onRemoteEmote: (emote) => {
        engine.triggerEmote('enemy', emote);
      },
      onSnapshot: (snap) => {
        engine.applyOnlineSnapshotOnGuest(snap);
      },
      onOutcome: (hostResult) => {
        engine.applyOnlineOutcomeOnGuest(hostResult);
      },
      onRemoteRematch: () => {
        if (!lastP2pSessionRef.current) return;
        // Guard against double-restart if both players tap Rematch simultaneously!
        if (Date.now() - lastOnlineMatchStartRef.current < 1800) return;
        const { opponent, isHost, mapId } = lastP2pSessionRef.current;
        setTrophyDelta(null);
        setCoinsEarned(0);
        engine.startMatch(buildP2pMatchOptions(isHost, opponent, mapId));
      },
      onPingUpdate: (pingMs) => {
        engine.updateOpponentPing(pingMs);
      },
      onPeerDisconnected: () => {
        if (hudRef.current.phase === 'playing' && hudRef.current.matchMode === 'online_p2p') {
          engine.returnToTitle();
          setPeerNotice('disconnected');
          window.setTimeout(() => setPeerNotice(null), 3500);
        }
      },
    });
    netRef.current = net;

    return () => {
      net.disconnect();
      netRef.current = null;
      engine.dispose();
      engineRef.current = null;
    };
    /* v100 فیکس «یهو بک می‌خوره صفحه اصلی»: دپ‌های این افکت باید فقط یک‌بار در عمر
       کامپوننت اجرا شوند. قبلاً [autoOnline, buildP2pMatchOptions] بود و چون
       buildP2pMatchOptions از زنجیرهٔ onMatchEnd (تابع inline در Play.tsx) می‌آمد،
       هر رندر تازهٔ Play (سینک سرور، تیک‌ها، حضور آنلاین…) موتور سه‌بعدی را dispose
       و از نو می‌ساخت؛ نتیجه: جستجوی حریف آنلاین لنگ می‌شد و مسابقهٔ رنک‌دار در لحظهٔ
       شروع کشته می‌شد و بازی به منو برمی‌گشت. الان موتور فقط یک‌بار ساخته می‌شود و
       باز شدن لابی برای «بازی سریع» در افکت مجزا زیر مدیریت می‌شود. */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* v100: لابی آنلاین برای بازی سریع — مستقل از چرخهٔ حیات موتور؛ تغییر autoOnline
     هرگز دیگر موتور را از نو نمی‌سازد */
  useEffect(() => {
    if (autoOnline) {
      setOnlineLobbyTab('p2p');
      setShowOnlineLobby(true);
    }
  }, [autoOnline]);

  // دکمهٔ بک تلگرام/اندروید روی خودِ پل بازی: مودال باز = مودال بسته می‌شود؛
  // وسط مسابقه = پرسش خروج؛ در منو = بازگشت به کلاب.
  // (کلید بک سراسری در Play.tsx مدیریت می‌شود تا هرگز دو گفت‌وگو با هم باز نشوند؛
  //  اینجا فقط کلید Esc خود بازی را پوشش می‌دهیم.)

  // گزارش زندهٔ «مسابقهٔ زنده» برای جریان خروج حرفه‌ای پل
  useEffect(() => {
    onLiveChange?.(hud.phase === 'playing' || hud.phase === 'paused');
  }, [hud.phase, onLiveChange]);

  // Global Pointer Tracking for 5D Camera Parallax & Smooth Drag-and-Drop
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const engine = engineRef.current;
      if (!engine) return;
      engine.setPointerNdc(e.clientX, e.clientY);

      const meta = dragMetaRef.current;
      if (meta !== null) {
        const dist = Math.hypot(e.clientX - meta.startX, e.clientY - meta.startY);
        if (dist > 14) {
          meta.moved = true;
        }
        const cardId = hudRef.current.hand[meta.index];
        if (meta.moved && cardId) {
          engine.updateDeploymentPreview(cardId, e.clientX, e.clientY);
          setDragGhostPos({
            x: e.clientX,
            y: e.clientY,
            active: true,
            valid: engine.isPreviewValid(),
          });
        }
        return;
      }

      if (selectedRef.current !== null && hudRef.current.phase === 'playing') {
        const cardId = hudRef.current.hand[selectedRef.current];
        if (cardId) {
          engine.updateDeploymentPreview(cardId, e.clientX, e.clientY);
        }
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      const engine = engineRef.current;
      const meta = dragMetaRef.current;
      if (!meta || !engine) return;

      dragMetaRef.current = null;
      setDraggingIndex(null);
      setDragGhostPos({ x: 0, y: 0, active: false, valid: false });

      if (meta.moved) {
        const aboveDeck = e.clientY < window.innerHeight - 125;
        if (aboveDeck) {
          const deployed = engine.tryDeployPlayerCard(meta.index, e.clientX, e.clientY);
          if (deployed) {
            setSelectedIndex(null);
            engine.hideDeploymentPreview();
            return;
          }
        }
        engine.hideDeploymentPreview();
      } else {
        soundEngine.playClick();
        setSelectedIndex((prev) => {
          const next = prev === meta.index ? null : meta.index;
          if (next === null) {
            engine.hideDeploymentPreview();
          } else {
            const cardId = hudRef.current.hand[next];
            if (cardId) engine.updateDeploymentPreview(cardId);
          }
          return next;
        });
      }
    };

    const handlePointerCancel = () => {
      if (!dragMetaRef.current) return;
      dragMetaRef.current = null;
      setDraggingIndex(null);
      setDragGhostPos({ x: 0, y: 0, active: false, valid: false });
      if (selectedRef.current === null) {
        engineRef.current?.hideDeploymentPreview();
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerCancel);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
    };
  }, []);

  // Keyboard Tactical Shortcuts (1-4 cards, C camera, M minimap, Esc close modals / cancel / pause)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      const engine = engineRef.current;
      if (!engine) return;

      if (e.key >= '1' && e.key <= '4' && hudRef.current.phase === 'playing') {
        const idx = Number(e.key) - 1;
        soundEngine.playClick();
        setSelectedIndex((prev) => {
          const next = prev === idx ? null : idx;
          if (next === null) engine.hideDeploymentPreview();
          else engine.updateDeploymentPreview(hudRef.current.hand[next]);
          return next;
        });
      } else if (e.key === 'Escape') {
        if (hudRef.current.phase === 'title') {
          setShowDeckBuilder(false);
          setShowOnlineLobby(false);
          setShowMissions(false);
          setShowPatchNotes(false);
          setShowAdminPanel(false);
          setExitAsk(true);
        } else if (selectedRef.current !== null) {
          setSelectedIndex(null);
          engine.hideDeploymentPreview();
        } else if (
          (hudRef.current.phase === 'playing' || hudRef.current.phase === 'paused') &&
          hudRef.current.matchMode !== 'online_p2p'
        ) {
          engine.togglePause();
        }
      } else if (e.key.toLowerCase() === 'c' && hudRef.current.phase === 'playing') {
        const curIdx = CAMERA_CYCLE.indexOf(hudRef.current.cameraMode);
        engine.setCameraMode(CAMERA_CYCLE[(curIdx + 1) % CAMERA_CYCLE.length]);
      } else if (e.key.toLowerCase() === 'm' && hudRef.current.phase === 'playing') {
        soundEngine.playClick();
        setShowMinimap((s) => !s);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleCardPointerDown = useCallback((index: number, e: RPointerEvent) => {
    if (hudRef.current.phase !== 'playing') return;
    if (e.button === 2) return;
    e.stopPropagation();
    soundEngine.unlock();
    dragMetaRef.current = {
      index,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
    };
    setDraggingIndex(index);
  }, []);

  const handleCanvasPointerDown = useCallback((e: RPointerEvent) => {
    if (e.button === 2) return;
    const engine = engineRef.current;
    if (!engine || hudRef.current.phase !== 'playing') return;
    if (selectedRef.current === null) return;

    const deployed = engine.tryDeployPlayerCard(selectedRef.current, e.clientX, e.clientY);
    if (deployed) {
      setSelectedIndex(null);
      engine.hideDeploymentPreview();
    }
  }, []);

  const handleSelectDifficulty = useCallback((d: Difficulty) => {
    soundEngine.playClick();
    engineRef.current?.setDifficulty(d);
  }, []);

  const handleUpdateAdminSettings = useCallback((next: AdminSettings) => {
    setAdminSettings(next);
    saveAdminSettings(next);
    adminBcRef.current?.postMessage(next);
    const mapToUse = next.lockPlayerMapSelection ? next.activeMap : profileRef.current.selectedMap;
    engineRef.current?.setMap(mapToUse);
    netRef.current?.setLocalMap(mapToUse);
    if (next.lockPlayerMapSelection) {
      setProfile((prev) => {
        const updated = { ...prev, selectedMap: next.activeMap };
        saveProfile(updated);
        return updated;
      });
    }
  }, []);

  const handleSelectMap = useCallback((nextMap: MapId) => {
    soundEngine.playClick();
    engineRef.current?.setMap(nextMap);
    netRef.current?.setLocalMap(nextMap);
    if (adminRef.current.lockPlayerMapSelection) {
      const updatedAdmin: AdminSettings = { ...adminRef.current, activeMap: nextMap };
      setAdminSettings(updatedAdmin);
      saveAdminSettings(updatedAdmin);
      adminBcRef.current?.postMessage(updatedAdmin);
    }
    setProfile((prev) => {
      const updated = { ...prev, selectedMap: nextMap };
      saveProfile(updated);
      return updated;
    });
  }, []);

  const handleStartSkirmishBattle = useCallback(() => {
    setSelectedIndex(null);
    setTrophyDelta(null);
    setCoinsEarned(0);
    netRef.current?.disconnect();
    const mapToPlay = adminRef.current.lockPlayerMapSelection
      ? adminRef.current.activeMap
      : profileRef.current.selectedMap;
    engineRef.current?.startMatch({
      matchMode: 'skirmish',
      mapId: mapToPlay,
      eventEnergyMultiplier: adminRef.current.eventEnergyMultiplier,
      playerDeck: profileRef.current.deck,
      playerCardLevels: profileRef.current.cardLevels,
      enemyDeck: [...ALL_CARDS].sort(() => Math.random() - 0.5).slice(0, 8),
      onMatchEnd: handleMatchEnd,
    });
  }, [handleMatchEnd]);

  const handleStartRankedMatch = useCallback(
    (opponent: OnlineOpponentInfo, enemyDeck: CardId[]) => {
      setShowOnlineLobby(false);
      setShowDeckBuilder(false);
      setSelectedIndex(null);
      setTrophyDelta(null);
      setCoinsEarned(0);
      netRef.current?.disconnect();
      const mapToPlay = adminRef.current.lockPlayerMapSelection
        ? adminRef.current.activeMap
        : profileRef.current.selectedMap;
      engineRef.current?.startMatch({
        matchMode: 'online_ranked',
        mapId: mapToPlay,
        eventEnergyMultiplier: adminRef.current.eventEnergyMultiplier,
        opponentInfo: opponent,
        playerDeck: profileRef.current.deck,
        playerCardLevels: profileRef.current.cardLevels,
        enemyDeck,
        onMatchEnd: handleMatchEnd,
      });
    },
    [handleMatchEnd],
  );

  const handleRematch = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    setSelectedIndex(null);
    setTrophyDelta(null);
    setCoinsEarned(0);

    if (
      hudRef.current.matchMode === 'online_p2p' &&
      netRef.current?.isConnected() &&
      lastP2pSessionRef.current
    ) {
      netRef.current.sendRematch();
      const { opponent, isHost, mapId } = lastP2pSessionRef.current;
      engine.startMatch(buildP2pMatchOptions(isHost, opponent, mapId));
      return;
    }

    if (hudRef.current.matchMode === 'online_ranked') {
      const matched = matchOnlineChallenger(profileRef.current.trophies);
      handleStartRankedMatch(matched.opponent, matched.deck);
      return;
    }

    handleStartSkirmishBattle();
  }, [handleStartSkirmishBattle, handleStartRankedMatch, buildP2pMatchOptions]);

  const handleReturnToTitle = useCallback(() => {
    soundEngine.playClick();
    setSelectedIndex(null);
    setTrophyDelta(null);
    setCoinsEarned(0);
    netRef.current?.disconnect();
    engineRef.current?.returnToTitle();
  }, []);

  /** خروج کامل به بمب کلاب — قطع اتصال + بازگشت */
  const handleExitToClub = useCallback(() => {
    netRef.current?.disconnect();
    soundEngine.setBattleSilent(true);
    onExit();
  }, [onExit]);

  const handleChangeDeck = useCallback((nextDeck: CardId[]) => {
    setProfile((prev) => {
      const updated = { ...prev, deck: nextDeck };
      saveProfile(updated);
      return updated;
    });
    engineRef.current?.setPlayerDeck(nextDeck);
  }, []);

  const handleUpgradeCard = useCallback((cardId: CardId) => {
    setProfile((prev) => {
      const curLv = prev.cardLevels[cardId] ?? 1;
      if (curLv >= MAX_CARD_LEVEL) return prev;
      const cost = getCardUpgradeCost(curLv);
      if (prev.coins < cost) {
        soundEngine.playError();
        return prev;
      }
      soundEngine.playUpgrade();
      const nextLevels = { ...prev.cardLevels, [cardId]: curLv + 1 };
      engineRef.current?.setCardLevels(nextLevels);
      const updated: PlayerProfile = {
        ...prev,
        coins: prev.coins - cost,
        xp: prev.xp + 60,
        cardLevels: nextLevels,
      };
      saveProfile(updated);
      return updated;
    });
  }, []);

  const handleClaimMission = useCallback((missionId: string) => {
    setProfile((prev) => {
      const target = prev.missions.find((m) => m.id === missionId);
      if (!target || target.claimed || target.progress < target.target) return prev;
      soundEngine.playCoinReward();
      const updated: PlayerProfile = {
        ...prev,
        coins: prev.coins + target.rewardCoins,
        xp: prev.xp + 80,
        missions: prev.missions.map((m) =>
          m.id === missionId ? { ...m, claimed: true } : m
        ),
      };
      saveProfile(updated);
      return updated;
    });
  }, []);

  const handleRefreshMissions = useCallback(() => {
    soundEngine.playClick();
    setProfile((prev) => {
      const updated: PlayerProfile = {
        ...prev,
        missions: getDefaultMissions(),
      };
      saveProfile(updated);
      return updated;
    });
  }, []);

  const handleUpdateName = useCallback((name: string) => {
    setProfile((prev) => {
      const updated = { ...prev, name };
      saveProfile(updated);
      return updated;
    });
  }, []);

  const handleSendEmote = useCallback((emote: EmoteId) => {
    engineRef.current?.triggerEmote('player', emote);
    if (hudRef.current.matchMode === 'online_p2p') {
      netRef.current?.sendEmote(emote);
    }
  }, []);

  const handleToggleMute = useCallback(() => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
    if (!next) soundEngine.playClick();
  }, [muted]);

  const handleToggleLang = useCallback(() => {
    soundEngine.playClick();
    setLang((l) => (l === 'fa' ? 'en' : 'fa'));
  }, []);

  const handleCycleCamera = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const curIdx = CAMERA_CYCLE.indexOf(hudRef.current.cameraMode);
    engine.setCameraMode(CAMERA_CYCLE[(curIdx + 1) % CAMERA_CYCLE.length]);
  }, []);

  const handleTogglePause = useCallback(() => {
    soundEngine.playClick();
    engineRef.current?.togglePause();
  }, []);

  const draggedCardId = draggingIndex !== null ? hud.hand[draggingIndex] : null;
  const draggedCard = draggedCardId ? CARDS[draggedCardId] : null;
  const isFa = lang === 'fa';

  return (
    <div
      dir={isFa ? 'rtl' : 'ltr'}
      className="relative h-full w-full select-none overflow-hidden bg-slate-950"
    >
      {/* Full-Viewport Live 3D Battlefield Canvas (Right-click cancels selected card) */}
      <div
        ref={mountRef}
        onPointerDown={handleCanvasPointerDown}
        onContextMenu={(e) => {
          e.preventDefault();
          if (selectedRef.current !== null) {
            setSelectedIndex(null);
            engineRef.current?.hideDeploymentPreview();
          }
        }}
        className={`h-full w-full ${
          selectedIndex !== null ? 'cursor-crosshair' : 'cursor-default'
        }`}
      />

      {/* Active Floating Drag Ghost Preview */}
      {dragGhostPos.active && draggedCard && draggedCardId && (
        <div
          style={{
            transform: `translate3d(${dragGhostPos.x}px, ${dragGhostPos.y}px, 0) translate(-50%, -68%)`,
          }}
          className="pointer-events-none fixed left-0 top-0 z-50 flex flex-col items-center"
        >
          <div
            className={`flex h-20 w-20 items-center justify-center rounded-2xl border-2 p-1 shadow-2xl backdrop-blur-sm transition-colors ${
              dragGhostPos.valid
                ? 'border-emerald-400 bg-emerald-950/50 shadow-emerald-400/40'
                : 'border-rose-500 bg-rose-950/50 shadow-rose-500/40'
            }`}
          >
            {portraits[draggedCardId] && (
              <img
                src={portraits[draggedCardId]}
                alt={draggedCard.nameEn}
                className="h-full w-full object-contain drop-shadow-lg"
              />
            )}
          </div>
          <span
            className={`mt-1 rounded-full px-2.5 py-0.5 text-[11px] font-black shadow ${
              dragGhostPos.valid ? 'bg-emerald-500 text-slate-950' : 'bg-rose-600 text-white'
            }`}
          >
            {isFa ? draggedCard.nameFa : draggedCard.nameEn}
          </span>
        </div>
      )}

      {/* Title Screen Overlay */}
      {hud.phase === 'title' && (
        <TitleOverlay
          lang={lang}
          difficulty={hud.difficulty}
          mapId={effectiveMapId}
          muted={muted}
          profile={profile}
          adminSettings={adminSettings}
          tgUser={null}
          isRegisteredAdmin={isClubAdmin}
          portraits={portraits}
          onSelectDifficulty={handleSelectDifficulty}
          onSelectMap={handleSelectMap}
          onApplyDeckPreset={handleChangeDeck}
          onStartBattle={handleStartSkirmishBattle}
          onOpenOnlineLobby={(tab) => {
            soundEngine.playClick();
            setOnlineLobbyTab(tab ?? 'ranked');
            setShowOnlineLobby(true);
          }}
          onOpenDeckBuilder={(inspectId) => {
            soundEngine.playClick();
            setDeckInspectCard(inspectId);
            setShowDeckBuilder(true);
          }}
          onOpenMissions={() => {
            soundEngine.playClick();
            setShowMissions(true);
          }}
          onOpenPatchNotes={() => {
            soundEngine.playClick();
            setShowPatchNotes(true);
          }}
          onOpenAdminPanel={() => {
            if (!isClubAdmin) return;
            soundEngine.playClick();
            setShowAdminPanel(true);
          }}
          onToggleLang={handleToggleLang}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* 30-Card Armory, Upgrades & Deck Builder Modal */}
      {showDeckBuilder && (
        <DeckBuilderModal
          lang={lang}
          deck={profile.deck}
          coins={profile.coins}
          cardLevels={profile.cardLevels}
          portraits={portraits}
          initialInspectId={deckInspectCard}
          onChangeDeck={handleChangeDeck}
          onUpgradeCard={handleUpgradeCard}
          onClose={() => setShowDeckBuilder(false)}
        />
      )}

      {/* BombRoyale Online Arena & Live 1v1 Room Modal */}
      {showOnlineLobby && (
        <OnlineLobbyModal
          lang={lang}
          profile={profile}
          mapId={effectiveMapId}
          mapLockedByAdmin={adminSettings.lockPlayerMapSelection && !isClubAdmin}
          initialTab={onlineLobbyTab}
          p2pStatus={p2pStatus}
          p2pRoomCode={p2pRoomCode}
          p2pErrorMsg={p2pErrorMsg}
          onSelectMap={handleSelectMap}
          onUpdateName={handleUpdateName}
          onStartRankedMatch={handleStartRankedMatch}
          onCreateP2pRoom={() =>
            netRef.current?.createRoom(profile.name, profile.trophies, effectiveMapId)
          }
          onJoinP2pRoom={(code) => netRef.current?.joinRoom(code, profile.name, profile.trophies)}
          onRankedSearch={() => netRef.current?.findMatch(profile.name, profile.trophies, effectiveMapId)}
          onCancelP2p={() => netRef.current?.disconnect()}
          onClose={() => setShowOnlineLobby(false)}
        />
      )}

      {/* نقشهٔ بازی — فقط برای مالک کلاب */}
      {showAdminPanel && isClubAdmin && (
        <AdminPanelModal
          lang={lang}
          tgUser={null}
          adminSettings={adminSettings}
          onUpdateSettings={handleUpdateAdminSettings}
          onClose={() => setShowAdminPanel(false)}
        />
      )}

      {/* Daily Missions & Coin Rewards Modal */}
      {showMissions && (
        <MissionsModal
          lang={lang}
          coins={profile.coins}
          missions={profile.missions}
          onClaimMission={handleClaimMission}
          onRefreshMissions={handleRefreshMissions}
          onClose={() => setShowMissions(false)}
        />
      )}

      {/* BombRoyal v2.0 — 200 Updates Log Modal */}
      {showPatchNotes && <PatchNotesModal lang={lang} onClose={() => setShowPatchNotes(false)} />}

      {/* Battle HUD + Floating Combat Numbers + Minimap Radar + Emotes */}
      <TacticalHud
        hud={hud}
        lang={lang}
        muted={muted}
        showMinimap={showMinimap}
        onToggleMinimap={() => {
          soundEngine.playClick();
          setShowMinimap((s) => !s);
        }}
        onToggleMute={handleToggleMute}
        onToggleLang={handleToggleLang}
        onCycleCamera={handleCycleCamera}
        onTogglePause={handleTogglePause}
        onReturnToTitle={handleReturnToTitle}
        onSendEmote={handleSendEmote}
      />

      {/* Bottom Tactical 4-Card Hand & Segmented Energy Deck */}
      <CardDeck
        hud={hud}
        lang={lang}
        portraits={portraits}
        selectedIndex={selectedIndex}
        draggingIndex={draggingIndex}
        onCardPointerDown={handleCardPointerDown}
      />

      {/* Peer Disconnected Toast */}
      {peerNotice && (
        <div
          dir={isFa ? 'rtl' : 'ltr'}
          className="absolute inset-x-0 top-16 z-50 flex justify-center px-4"
        >
          <div className="rounded-2xl border border-rose-500/70 bg-rose-950/90 px-5 py-2.5 text-sm font-black text-rose-100 shadow-2xl backdrop-blur-md">
            {isFa
              ? 'ارتباط حریف آنلاین قطع شد — بازگشت به منوی اصلی'
              : 'Online opponent disconnected — returned to main menu'}
          </div>
        </div>
      )}

      {/* گفت‌وگوی خروج — دکمهٔ بک هیچ‌وقت «ادامه بازی» نمی‌آورد؛ مستقیم پرسش خروج */}
      {exitAsk && (
        <div
          dir={isFa ? 'rtl' : 'ltr'}
          className="absolute inset-0 z-[70] grid place-items-center bg-black/70 px-6 backdrop-blur-sm"
          onPointerDown={() => setExitAsk(false)}
        >
          <div
            className="w-full max-w-[340px] rounded-[26px] border border-white/15 bg-slate-900/95 p-6 text-center shadow-2xl"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-rose-500/15 text-rose-300">
              ⚠️
            </div>
            <h3 className="mt-3 text-[19px] font-black text-white">
              {isFa ? 'از نبرد خارج می‌شوی؟' : 'Leave the battle?'}
            </h3>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-white/60">
              {isFa
                ? 'اگر وسط مسابقه خارج شوی، نتیجه به‌عنوان باخت ثبت می‌شود و اعتبار کلاب کم می‌شود.'
                : 'Leaving mid-match is recorded as a loss and costs club credit.'}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setExitAsk(false);
                }}
                className="h-11 rounded-full bg-white/10 text-[13.5px] font-bold text-white transition active:scale-95"
              >
                {isFa ? 'ادامه نبرد' : 'Keep fighting'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setExitAsk(false);
                  handleExitToClub();
                }}
                className="h-11 rounded-full bg-rose-500/25 text-[13.5px] font-bold text-rose-100 ring-1 ring-rose-400/40 transition active:scale-95"
              >
                {isFa ? 'خروج به کلاب' : 'Leave to club'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Post-Match 3-Star Victory / Defeat Summary Overlay */}
      <VictoryOverlay
        hud={hud}
        lang={lang}
        trophyDelta={trophyDelta}
        coinsEarned={coinsEarned}
        currentTrophies={profile.trophies}
        onRematch={handleRematch}
        onMainMenu={handleReturnToTitle}
      />
    </div>
  );
}

export default RoyaleGame;
