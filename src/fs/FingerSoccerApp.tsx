import React, { useCallback, useEffect, useRef, useState } from 'react';
import { tuneBool, tuneNum, tuneStr } from '@/lib/tune'; /* v82: اپشن‌های فوتبال انگشتی از استودیو */
import {
  ChevronLeft,
  MoreHorizontal,
  Clock,
  MessageSquare,
  StickyNote,
  Send,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { OpponentBoyAvatar, PlayerCatAvatar } from './Avatars';
import {
  EntryPromptModal,
  PreGameSetupWizard,
  SettingsModal,
  VictoryModal,
} from './GameModals';
import { FORMATIONS, parsePuckStyle } from './teamsAndFormations';
import { computeAIShot, FieldBounds } from './aiEngine';
import { sanitizeDiscs, stepPhysics } from './physics';
import { AimRenderState, PitchRenderer } from './renderer';
import {
  onlineManager,
  OnlinePeerProfile,
  OnlineRole,
  OnlineStatusSnapshot,
  RoomPacket,
  SyncedDiscNorm,
} from './onlineClient';
import {
  ChatBubble,
  Disc,
  FormationId,
  MatchSettings,
  MatchStats,
  NetRipple,
  Particle,
  PlayerSide,
  PreGameFlowStage,
  PuckStyleId,
  StadiumId,
} from './types';
import { sound } from './sound';

type MatchPhase = 'aiming' | 'ai_aiming' | 'moving' | 'goal' | 'gameover';

/** Result reported to the BombClub bridge when a match finishes. */
export interface FsMatchResult {
  won: boolean;
  us: number;
  them: number;
  shots: number;
  secs: number;
  /** true when the opponent abandoned/disconnected mid-match */
  walkover: boolean;
}

const QUICK_CHATS = [
  'سلام! 👋',
  'موفق باشی! 🍀',
  'چه شوتی! 🔥',
  'چه دروازه‌بندی! 🧤',
  'نزدیک بود! 😱',
  'حسابی بود! 👏',
  'حریف تمیزی! 💪',
  'GG! 👏',
];

const AI_GOAL_REACTIONS = ['گل شد! 🔥⚽', 'چه ضربه‌ای! 😎', 'بریم بریم! ⚡', 'چه گلی! 🎯'];
const AI_CONCEDED_REACTIONS = ['چه شوتی! 👏', 'واو، چه گلی! 😮', 'عالی بود! 🔥', 'حالا نوبت منه! ⚡'];
const AI_POST_REACTIONS = ['خورد به تیرک! 😱', 'تیرک! 🥅', 'نفس راحت! 😅'];
const AI_GREETINGS = ['سلام! موفق باشی 👋', 'GL HF! ⚽🔥', 'سلام! آماده‌ای؟ 😎', 'بزن بریم! 💪'];

function resolveNonClashingOpponentPuck(
  playerPuck: PuckStyleId,
  preferredOpponentPuck: PuckStyleId
): PuckStyleId {
  if (playerPuck !== preferredOpponentPuck) return preferredOpponentPuck;
  const { family, kit } = parsePuckStyle(playerPuck);
  return `${family}:${kit === 'home' ? 'away' : 'home'}`;
}

/**
 * Finger Soccer Pro — the BombClub fullscreen finger-football game.
 * Turn-based flick football (Iran vs Brazil by default) with AI, online
 * matchmaking over live MQTT brokers, room codes and 1v1 play.
 */
export function FingerSoccerApp({
  playerName,
  playerAvatar,
  autoOnline = false,
  onMatchEnd,
  onGoalCelebration,
  appLang,
  onAppLangChange,
  botFillSec,
  onLiveChange,
}: {
  playerName: string;
  /** v99: عکس پروفایل واقعی بازیکن — به‌جای گربهٔ ثابت روی میز نشان داده می‌شود */
  playerAvatar?: string;
  /** بازی سریع BombClub: skip the entry prompt and start online matchmaking right away */
  autoOnline?: boolean;
  onMatchEnd: (res: FsMatchResult) => void;
  onGoalCelebration?: (usScored: boolean, us: number, them: number) => void;
  /** v33: زبان کل برنامهٔ BombClub — فوتبال انگشتی همیشه از آن پیروی می‌کند */
  appLang?: 'fa' | 'en';
  /** تغییر زبان از داخل خود بازی را به کل برنامه بازتاب می‌دهد */
  onAppLangChange?: (l: 'fa' | 'en') => void;
  /** v53 فیکس قفل‌شدن جستجوی آنلاین: ثانیه‌های انتظار قبل از نشستن ربات بمب (از پنل مدیریت) */
  botFillSec?: number;
  /** v82: مسابقهٔ زنده — پایهٔ جریان حرفه‌ای خروج پل کلاب */
  onLiveChange?: (live: boolean) => void;
}) {
  const [settings, setSettings] = useState<MatchSettings>(() => ({
    mode: 'ai',
    difficulty: (typeof window !== 'undefined' ? tuneStr('fbBotIQ', 'pro') : 'pro') as 'easy' | 'medium' | 'pro', // v82: از استودیو
    goalsToWin: (Math.max(1, Math.min(5, Math.round(tuneNum('fbGoalsWin', 3)))) as 2 | 3 | 5), // v82 — فقط ۲/۳/۵ معتبرند
    turnDuration: typeof window !== 'undefined' ? Math.max(5, Math.round(tuneNum('fbTurnSec', 20))) : 20, // v82
    stadium: 'red_tehran',
    ballStyle: 'pro_telstar',
    bottomPuck: 'iran:home',
    topPuck: 'brazil:home',
    bottomFormation: 'att_1_3_2',
    topFormation: 'att_1_2_1_2',
    bottomName: playerName.trim() || 'بازیکن بمب',
    topName: 'BombBot',
    soundEnabled: tuneBool('fbSound', true), // v82
    muteChat: !tuneBool('fbQuickChat', true), // v82
    aimGuide: tuneBool('fbAimGuide', false), // v82: خط راهنما از استودیو
    aimStyle: 'slingshot',
    lang: 'fa',
  }));

  /* v33: زبان برنامه ← فوتبال انگشتی — وقتی زبان کل عوض شود تنظیمات داخلی هم عوض می‌شود */
  useEffect(() => {
    if (appLang) setSettings((s) => (s.lang === appLang ? s : { ...s, lang: appLang }));
  }, [appLang]);

  const [flowStage, setFlowStage] = useState<PreGameFlowStage>('entry_prompt');
  const [setupCountdown, setSetupCountdown] = useState<number>(typeof window !== 'undefined' ? Math.max(10, Math.round(tuneNum('fbSetupCount', 35))) : 35); // v82: از استودیو
  const [onlineStatus, setOnlineStatus] = useState<OnlineStatusSnapshot>({
    connected: false,
    connecting: false,
    serverName: 'EMQX Global Cloud',
    pingMs: null,
    onlineSearchingCount: 1,
    error: null,
  });
  const [activeRoomCode, setActiveRoomCode] = useState<string>('');
  const [onlineRole, setOnlineRole] = useState<OnlineRole>('host');
  const [opponentOnlineReady, setOpponentOnlineReady] = useState(false);

  const [topScore, setTopScore] = useState(0);
  const [bottomScore, setBottomScore] = useState(0);
  const [turn, setTurn] = useState<PlayerSide>('bottom');
  const [turnSeq, setTurnSeq] = useState(0);
  const [phase, setPhase] = useState<MatchPhase>('aiming');
  const [winner, setWinner] = useState<PlayerSide | null>(null);
  const [goalScorerBanner, setGoalScorerBanner] = useState<PlayerSide | null>(null);
  const [infoToast, setInfoToast] = useState<string | null>(null);
  const [turnTimeLeft, setTurnTimeLeft] = useState<number>(20);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [quickChatOpen, setQuickChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatBubbles, setChatBubbles] = useState<ChatBubble[]>([]);
  const [hasShotOnce, setHasShotOnce] = useState(false);

  // keep the BombClub display name in sync
  useEffect(() => {
    const next = playerName.trim() || 'بازیکن بمب';
    setSettings((s) => (s.bottomName === next ? s : { ...s, bottomName: next }));
  }, [playerName]);

  const [stats, setStats] = useState<MatchStats>({
    bottomShots: 0,
    topShots: 0,
    bottomPostHits: 0,
    topPostHits: 0,
    bottomBallTouches: 0,
    topBallTouches: 0,
  });

  // match reporting (→ BombClub coins / treasure path)
  const matchStartRef = useRef<number>(Date.now());
  const reportedRef = useRef<boolean>(false);
  const statsRef = useRef<MatchStats>(stats);
  statsRef.current = stats;
  const onlineWasConnectedRef = useRef<boolean>(false);

  // Mutable refs for 60fps loop
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<PitchRenderer>(new PitchRenderer());
  const discsRef = useRef<Disc[]>([]);
  const boundsRef = useRef<FieldBounds | null>(null);
  const canvasSizeRef = useRef<{ w: number; h: number; dpr: number }>({ w: 380, h: 580, dpr: 1 });
  const aimRef = useRef<AimRenderState | null>(null);
  const aiPullAnimRef = useRef<{ startMs: number; durationMs: number; targetPower: number } | null>(
    null
  );
  const activePointerIdRef = useRef<number | null>(null);
  const lastAimStreamMsRef = useRef<number>(0);
  const shotSeqCounterRef = useRef<number>(1);
  const isAuthoritativeShooterRef = useRef<boolean>(false);
  const particlesRef = useRef<Particle[]>([]);
  const netRippleRef = useRef<NetRipple | null>(null);
  const stillFramesRef = useRef<number>(0);
  const movingElapsedRef = useRef<number>(0);
  const goalTriggeredRef = useRef<boolean>(false);

  // Managed timeouts
  const goalTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onlineGoalSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sync latest state into refs
  const flowStageRef = useRef<PreGameFlowStage>(flowStage);
  flowStageRef.current = flowStage;
  /* v82: مسابقهٔ زنده = «playing» بدون برنده — گزارش به پل کلاب برای جریان حرفه‌ای خروج */
  const onLiveChangeRef = useRef(onLiveChange);
  onLiveChangeRef.current = onLiveChange;
  const fsLiveRef = useRef(false);
  useEffect(() => {
    const live = flowStage === 'playing' && winner == null;
    if (fsLiveRef.current === live) return;
    fsLiveRef.current = live;
    onLiveChangeRef.current?.(live);
  }, [flowStage, winner]);
  const phaseRef = useRef<MatchPhase>(phase);
  phaseRef.current = phase;
  const turnRef = useRef<PlayerSide>(turn);
  turnRef.current = turn;
  const settingsRef = useRef<MatchSettings>(settings);
  settingsRef.current = settings;
  const onlineRoleRef = useRef<OnlineRole>(onlineRole);
  onlineRoleRef.current = onlineRole;
  const opponentOnlineReadyRef = useRef<boolean>(opponentOnlineReady);
  opponentOnlineReadyRef.current = opponentOnlineReady;
  const scoreRef = useRef({ top: topScore, bottom: bottomScore });
  scoreRef.current = { top: topScore, bottom: bottomScore };
  const settingsOpenRef = useRef(settingsOpen);
  settingsOpenRef.current = settingsOpen;

  const clearPendingTimers = useCallback(() => {
    if (goalTimerRef.current) {
      clearTimeout(goalTimerRef.current);
      goalTimerRef.current = null;
    }
    if (onlineGoalSyncTimerRef.current) {
      clearTimeout(onlineGoalSyncTimerRef.current);
      onlineGoalSyncTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearPendingTimers();
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [clearPendingTimers]);

  useEffect(() => {
    sound.enabled = settings.soundEnabled;
  }, [settings.soundEnabled]);

  const showBriefToast = useCallback((msg: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setInfoToast(msg);
    toastTimerRef.current = setTimeout(() => {
      setInfoToast((prev) => (prev === msg ? null : prev));
    }, 2400);
  }, []);

  /** Report the final result to BombClub exactly once per match. */
  const reportMatchEnd = useCallback(
    (winner: PlayerSide, walkover = false) => {
      if (reportedRef.current) return;
      reportedRef.current = true;
      const s = scoreRef.current;
      const secs = Math.max(1, Math.round((Date.now() - matchStartRef.current) / 1000));
      onMatchEnd({
        won: winner === 'bottom',
        us: s.bottom,
        them: s.top,
        shots: statsRef.current.bottomShots,
        secs,
        walkover,
      });
    },
    [onMatchEnd]
  );

  const pushChatBubble = useCallback((sender: PlayerSide, text: string) => {
    if (settingsRef.current.muteChat) return;
    const id = `${Date.now()}-${Math.random()}`;
    sound.playChatPop();
    setChatBubbles((prev) => [...prev.slice(-2), { id, sender, text, timestamp: Date.now() }]);
    setTimeout(() => {
      setChatBubbles((prev) => prev.filter((b) => b.id !== id));
    }, 3400);
  }, []);

  const spawnImpactSparks = useCallback(
    (x: number, y: number, color: string, count: number, ring = false) => {
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      const list = particlesRef.current;
      if (ring) {
        list.push({
          x,
          y,
          vx: 0,
          vy: 0,
          size: 6,
          alpha: 0.78,
          decay: 2.6,
          color,
          shape: 'ring',
        });
      }
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 30 + Math.random() * 130;
        list.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 1.6 + Math.random() * 2.2,
          alpha: 0.9,
          decay: 2.1 + Math.random() * 1.2,
          color,
          shape: 'circle',
        });
      }
    },
    []
  );

  const spawnGoalConfetti = useCallback((bounds: FieldBounds, scoredOnSide: PlayerSide) => {
    const colors = ['#facc15', '#38bdf8', '#4ade80', '#f87171', '#ffffff', '#c084fc'];
    const gy = scoredOnSide === 'top' ? bounds.top + 8 : bounds.bottom - 8;
    const dirY = scoredOnSide === 'top' ? 1 : -1;

    for (let i = 0; i < 65; i++) {
      const gx = bounds.goalLeft + Math.random() * bounds.goalWidth;
      const spreadX = (Math.random() - 0.5) * 280;
      const spdY = (70 + Math.random() * 220) * dirY;
      particlesRef.current.push({
        x: gx,
        y: gy,
        vx: spreadX,
        vy: spdY,
        size: 5 + Math.random() * 5,
        alpha: 1,
        decay: 0.55 + Math.random() * 0.35,
        color: colors[i % colors.length],
        shape: 'confetti',
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 10,
      });
    }
  }, []);

  /**
   * Places both teams' 6 pucks + center 3D soccer ball
   */
  const setupPitchPieces = useCallback((bounds: FieldBounds, currentSettings: MatchSettings) => {
    const puckR = Math.max(15, Math.min(25, bounds.width * 0.063));
    const ballR = Math.max(9.8, puckR * 0.54);

    const topForm = FORMATIONS[currentSettings.topFormation] || FORMATIONS.att_1_2_1_2;
    const botForm = FORMATIONS[currentSettings.bottomFormation] || FORMATIONS.att_1_3_2;
    const safeTopPuck = resolveNonClashingOpponentPuck(
      currentSettings.bottomPuck,
      currentSettings.topPuck
    );

    const newDiscs: Disc[] = [];
    const isGuestOnline =
      currentSettings.mode === 'online' && onlineRoleRef.current === 'guest';

    topForm.topPositions.forEach(([nx, ny], idx) => {
      const effNx = isGuestOnline ? 1 - nx : nx;
      newDiscs.push({
        id: `top-${idx}`,
        kind: 'puck',
        side: 'top',
        puckStyle: safeTopPuck,
        x: bounds.left + effNx * bounds.width,
        y: bounds.top + ny * bounds.height,
        vx: 0,
        vy: 0,
        r: puckR,
        mass: 2.8,
      });
    });

    botForm.topPositions.forEach(([nx, ny], idx) => {
      const effNx = isGuestOnline ? 1 - nx : nx;
      newDiscs.push({
        id: `bottom-${idx}`,
        kind: 'puck',
        side: 'bottom',
        puckStyle: currentSettings.bottomPuck,
        x: bounds.left + effNx * bounds.width,
        y: bounds.top + (1 - ny) * bounds.height,
        vx: 0,
        vy: 0,
        r: puckR,
        mass: 2.8,
      });
    });

    newDiscs.push({
      id: 'ball',
      kind: 'ball',
      x: bounds.left + bounds.width * 0.5,
      y: bounds.top + bounds.height * 0.5,
      vx: 0,
      vy: 0,
      r: ballR,
      mass: 1.0,
      spinX: 0.35,
      spinY: 0.2,
    });

    discsRef.current = newDiscs;
    aimRef.current = null;
    aiPullAnimRef.current = null;
    goalTriggeredRef.current = false;
    stillFramesRef.current = 0;
    movingElapsedRef.current = 0;
  }, []);

  const serializeBoardForOnline = useCallback((): SyncedDiscNorm[] => {
    const bounds = boundsRef.current;
    if (!bounds || bounds.width < 1 || bounds.height < 1) return [];
    const role = onlineRoleRef.current;

    return discsRef.current.map((d) => {
      const localNx = (d.x - bounds.left) / bounds.width;
      const localNy = (d.y - bounds.top) / bounds.height;
      const hnx = role === 'host' ? localNx : 1 - localNx;
      const hny = role === 'host' ? localNy : 1 - localNy;

      let key = 'ball';
      if (d.kind === 'puck') {
        const idx = d.id.split('-')[1] || '0';
        if (role === 'host') {
          key = d.side === 'bottom' ? `host-${idx}` : `guest-${idx}`;
        } else {
          key = d.side === 'bottom' ? `guest-${idx}` : `host-${idx}`;
        }
      }
      return { key, nx: hnx, ny: hny };
    });
  }, []);

  const applyOnlineBoardSnapshot = useCallback((snapshot: SyncedDiscNorm[]) => {
    const bounds = boundsRef.current;
    if (!bounds) return;
    const role = onlineRoleRef.current;

    for (const item of snapshot) {
      if (!Number.isFinite(item.nx) || !Number.isFinite(item.ny)) continue;
      const localNx = role === 'host' ? item.nx : 1 - item.nx;
      const localNy = role === 'host' ? item.ny : 1 - item.ny;

      let localId = 'ball';
      if (item.key.startsWith('host-')) {
        const idx = item.key.split('-')[1];
        localId = role === 'host' ? `bottom-${idx}` : `top-${idx}`;
      } else if (item.key.startsWith('guest-')) {
        const idx = item.key.split('-')[1];
        localId = role === 'guest' ? `bottom-${idx}` : `top-${idx}`;
      }

      const disc = discsRef.current.find((d) => d.id === localId);
      if (disc) {
        disc.x = bounds.left + localNx * bounds.width;
        disc.y = bounds.top + localNy * bounds.height;
        disc.vx = 0;
        disc.vy = 0;
      }
    }
    sanitizeDiscs(discsRef.current, bounds);
  }, []);

  /**
   * Launches a puck cleanly
   */
  const executePuckLaunch = useCallback(
    (
      puck: Disc,
      vx: number,
      vy: number,
      shooterSide: PlayerSide,
      fromRemoteNetwork = false
    ) => {
      aimRef.current = null;
      aiPullAnimRef.current = null;

      puck.vx = vx;
      puck.vy = vy;

      const bounds = boundsRef.current;
      if (
        settingsRef.current.mode === 'online' &&
        !fromRemoteNetwork &&
        shooterSide === 'bottom' &&
        bounds &&
        bounds.width > 1 &&
        bounds.height > 1
      ) {
        isAuthoritativeShooterRef.current = true;
        const puckIndex = Number(puck.id.split('-')[1] || 0);
        const seq = ++shotSeqCounterRef.current;

        onlineManager.sendRoomPacket({
          type: 'SHOT_FIRE',
          senderId: onlineManager.clientId,
          seq,
          puckIndex,
          nvx: vx / bounds.width,
          nvy: vy / bounds.height,
          intendedReceiverIndex: null,
        });
      } else if (fromRemoteNetwork) {
        isAuthoritativeShooterRef.current = false;
      } else {
        isAuthoritativeShooterRef.current = true;
      }

      const spd = Math.hypot(vx, vy);
      sound.playPuckHit(Math.min(1, spd / 1200) * 0.85);
      spawnImpactSparks(puck.x, puck.y, 'rgba(255,255,255,0.8)', 7);

      setStats((s) => ({
        ...s,
        bottomShots: shooterSide === 'bottom' ? s.bottomShots + 1 : s.bottomShots,
        topShots: shooterSide === 'top' ? s.topShots + 1 : s.topShots,
      }));

      if (shooterSide === 'bottom') {
        setHasShotOnce(true);
      }

      stillFramesRef.current = 0;
      movingElapsedRef.current = 0;
      setPhase('moving');
    },
    [spawnImpactSparks]
  );

  const beginLiveMatch = useCallback(
    (overrideSettings?: MatchSettings) => {
      clearPendingTimers();
      reportedRef.current = false;
      matchStartRef.current = Date.now();
      const cfg = overrideSettings || settingsRef.current;
      const bounds = boundsRef.current;
      if (bounds) {
        setupPitchPieces(bounds, cfg);
      }
      setTopScore(0);
      setBottomScore(0);
      setWinner(null);
      setGoalScorerBanner(null);

      const initialTurn: PlayerSide =
        cfg.mode === 'online'
          ? onlineRoleRef.current === 'host'
            ? 'bottom'
            : 'top'
          : 'bottom';

      setTurn(initialTurn);
      setPhase('aiming');
      setFlowStage('playing');
      setTurnSeq((seq) => seq + 1);
      setTurnTimeLeft(cfg.turnDuration || 20);
      setStats({
        bottomShots: 0,
        topShots: 0,
        bottomPostHits: 0,
        topPostHits: 0,
        bottomBallTouches: 0,
        topBallTouches: 0,
      });
      particlesRef.current = [];
      netRippleRef.current = null;
      sound.playWhistle('kickoff');
    },
    [clearPendingTimers, setupPitchPieces]
  );

  const returnToEntryLobby = useCallback(() => {
    clearPendingTimers();
    onlineManager.stopQueueSeeking();
    onlineManager.leaveRoom();
    setActiveRoomCode('');
    setOpponentOnlineReady(false);
    opponentOnlineReadyRef.current = false;
    setWinner(null);
    setGoalScorerBanner(null);
    setTopScore(0);
    setBottomScore(0);
    setHasShotOnce(false);
    setPhase('aiming');
    setFlowStage('entry_prompt');
    if (boundsRef.current) {
      setupPitchPieces(boundsRef.current, settingsRef.current);
    }
  }, [clearPendingTimers, setupPitchPieces]);

  // === REAL LIVE ONLINE SERVER SUBSCRIPTIONS ===
  useEffect(() => {
    const unsubStatus = onlineManager.onStatus((snap) => {
      setOnlineStatus(snap);
      if (snap.pingMs !== null) {
        setSettings((s) => (s.mode === 'online' ? { ...s, onlinePingMs: snap.pingMs! } : s));
      }
      if (snap.connected) {
        onlineWasConnectedRef.current = true;
      } else if (
        onlineWasConnectedRef.current &&
        settingsRef.current.mode === 'online' &&
        flowStageRef.current === 'playing'
      ) {
        onlineWasConnectedRef.current = false;
        showBriefToast('اتصال سرور آنلاین قطع شد — تلاش برای اتصال مجدد…');
      }
    });

    const unsubMatch = onlineManager.onMatchFound((info) => {
      sound.playChatPop();
      setOnlineRole(info.role);
      onlineRoleRef.current = info.role;
      setOpponentOnlineReady(false);
      opponentOnlineReadyRef.current = false;

      const updated: MatchSettings = {
        ...settingsRef.current,
        mode: 'online',
        goalsToWin: info.role === 'guest' ? info.opponent.goalsToWin : settingsRef.current.goalsToWin,
        topName: info.opponent.name,
        topPuck: resolveNonClashingOpponentPuck(
          settingsRef.current.bottomPuck,
          info.opponent.puck
        ),
        topFormation: info.opponent.formation,
        stadium: info.role === 'guest' ? info.opponent.stadium : settingsRef.current.stadium,
      };

      setSettings(updated);
      if (boundsRef.current) {
        setupPitchPieces(boundsRef.current, updated);
      }
      setSetupCountdown(30);
      setFlowStage('select_stadium');
      showBriefToast(
        settingsRef.current.lang === 'fa'
          ? `✅ متصل به بازیکن آنلاین: ${info.opponent.name}`
          : `✅ Connected to ${info.opponent.name}!`
      );
    });

    const unsubRoom = onlineManager.onRoomPacket((pkt: RoomPacket) => {
      if (pkt.type === 'PROFILE_UPDATE') {
        const opp = pkt.profile;
        setSettings((prev) => ({
          ...prev,
          topName: opp.name,
          topPuck: resolveNonClashingOpponentPuck(prev.bottomPuck, opp.puck),
          topFormation: opp.formation,
          stadium: onlineRoleRef.current === 'guest' ? opp.stadium : prev.stadium,
        }));

        if (opp.ready) {
          setOpponentOnlineReady(true);
          opponentOnlineReadyRef.current = true;
          if (flowStageRef.current === 'waiting_opponent') {
            beginLiveMatch();
          }
        }
      } else if (pkt.type === 'AIM_STREAM') {
        if (flowStageRef.current !== 'playing' || phaseRef.current !== 'aiming') return;
        const bounds = boundsRef.current;
        if (!bounds) return;
        const oppPuck = discsRef.current.find((d) => d.id === `top-${pkt.puckIndex}`);
        if (!oppPuck) return;

        if (pkt.cancelled || pkt.power < 0.05) {
          aimRef.current = null;
        } else {
          const maxPullRadius = Math.max(58, bounds.width * 0.26);
          aimRef.current = {
            puck: oppPuck,
            dragX: oppPuck.x + pkt.dirX * maxPullRadius * pkt.power,
            dragY: oppPuck.y + pkt.dirY * maxPullRadius * pkt.power,
            shotDirX: -pkt.dirX,
            shotDirY: -pkt.dirY,
            power: pkt.power,
            maxPullRadius,
            cancelled: false,
            showGuide: false,
          };
        }
      } else if (pkt.type === 'SHOT_FIRE') {
        const bounds = boundsRef.current;
        if (!bounds) return;
        if (flowStageRef.current !== 'playing') {
          beginLiveMatch();
        }
        const oppPuck = discsRef.current.find((d) => d.id === `top-${pkt.puckIndex}`);
        if (!oppPuck) return;

        executePuckLaunch(
          oppPuck,
          -pkt.nvx * bounds.width,
          -pkt.nvy * bounds.height,
          'top',
          true
        );
      } else if (pkt.type === 'STATE_SYNC') {
        const myRole = onlineRoleRef.current;
        const myScore = myRole === 'host' ? pkt.hostScore : pkt.guestScore;
        const oppScore = myRole === 'host' ? pkt.guestScore : pkt.hostScore;
        const nextLocalTurn: PlayerSide = pkt.nextTurnRole === myRole ? 'bottom' : 'top';

        setBottomScore(myScore);
        setTopScore(oppScore);

        if (pkt.eventKind === 'goal' || pkt.eventKind === 'gameover') {
          const localScorer: PlayerSide = pkt.scoredByRole === myRole ? 'bottom' : 'top';
          if (!goalTriggeredRef.current && boundsRef.current) {
            goalTriggeredRef.current = true;
            sound.playWhistle('goal');
            sound.playGoalCheer();
            spawnGoalConfetti(boundsRef.current, localScorer === 'bottom' ? 'top' : 'bottom');
          }
          setGoalScorerBanner(localScorer);
          setPhase('goal');

          if (goalTimerRef.current) clearTimeout(goalTimerRef.current);
          goalTimerRef.current = setTimeout(() => {
            setGoalScorerBanner(null);
            if (pkt.eventKind === 'gameover') {
              const localWinner: PlayerSide = myScore > oppScore ? 'bottom' : 'top';
              setWinner(localWinner);
              setPhase('gameover');
              sound.playWhistle('fulltime');
              reportMatchEnd(localWinner);
            } else {
              applyOnlineBoardSnapshot(pkt.discs);
              goalTriggeredRef.current = false;
              setTurn(nextLocalTurn);
              setPhase('aiming');
              setTurnSeq((seq) => seq + 1);
              sound.playWhistle('kickoff');
            }
          }, 1950);
        } else {
          applyOnlineBoardSnapshot(pkt.discs);
          setTurn(nextLocalTurn);
          setPhase('aiming');
          setTurnSeq((seq) => seq + 1);
        }
      } else if (pkt.type === 'CHAT_MSG') {
        pushChatBubble('top', pkt.text);
      } else if (pkt.type === 'REMATCH_REQ') {
        beginLiveMatch();
      } else if (pkt.type === 'PEER_LEAVE') {
        const st = flowStageRef.current;
        const ph = phaseRef.current;
        if (
          settingsRef.current.mode === 'online' &&
          st === 'playing' &&
          (ph === 'aiming' || ph === 'moving' || ph === 'goal')
        ) {
          // Walkover: the opponent abandoned a live match — remaining player wins.
          clearPendingTimers();
          aimRef.current = null;
          aiPullAnimRef.current = null;
          setGoalScorerBanner(null);
          setWinner('bottom');
          setPhase('gameover');
          sound.playWhistle('fulltime');
          showBriefToast(
            settingsRef.current.lang === 'fa'
              ? 'حریف از مسابقه خارج شد — برد با شما'
              : 'Opponent left the match — you win'
          );
          reportMatchEnd('bottom', true);
        } else if (
          st === 'select_stadium' ||
          st === 'select_team' ||
          st === 'select_formation' ||
          st === 'waiting_opponent'
        ) {
          // Opponent quit during pre-game setup — back to the lobby instead of a ghost match.
          showBriefToast(
            settingsRef.current.lang === 'fa'
              ? 'حریف آنلاین خارج شد'
              : 'Online opponent left'
          );
          returnToEntryLobby();
        } else {
          showBriefToast(
            settingsRef.current.lang === 'fa'
              ? 'حریف آنلاین از اتاق خارج شد'
              : 'Online opponent disconnected'
          );
        }
      }
    });

    return () => {
      unsubStatus();
      unsubMatch();
      unsubRoom();
    };
  }, [
    applyOnlineBoardSnapshot,
    beginLiveMatch,
    clearPendingTimers,
    executePuckLaunch,
    pushChatBubble,
    reportMatchEnd,
    returnToEntryLobby,
    setupPitchPieces,
    showBriefToast,
    spawnGoalConfetti,
  ]);

  // Sync local profile updates to Online Opponent during pre-game setup
  useEffect(() => {
    if (settings.mode !== 'online') return;
    if (flowStage === 'entry_prompt' || flowStage === 'searching_online') return;

    const myProfile: OnlinePeerProfile = {
      clientId: onlineManager.clientId,
      name: settings.bottomName,
      puck: settings.bottomPuck,
      formation: settings.bottomFormation,
      stadium: settings.stadium,
      goalsToWin: settings.goalsToWin,
      ready: flowStage === 'waiting_opponent' || flowStage === 'playing',
    };
    onlineManager.sendRoomPacket({
      type: 'PROFILE_UPDATE',
      senderId: onlineManager.clientId,
      profile: myProfile,
    });
  }, [
    flowStage,
    settings.mode,
    settings.bottomName,
    settings.bottomPuck,
    settings.bottomFormation,
    settings.stadium,
    settings.goalsToWin,
  ]);

  // Entry Prompt Actions (preserves user's chosen AI difficulty instead of overwriting it!)
  const handleStartVsAI = () => {
    sound.unlock();
    onlineManager.stopQueueSeeking();
    onlineManager.leaveRoom();
    setActiveRoomCode('');
    setOpponentOnlineReady(false);
    opponentOnlineReadyRef.current = false;

    const updated: MatchSettings = {
      ...settingsRef.current,
      mode: 'ai',
      topName: 'BombBot',
      topPuck: resolveNonClashingOpponentPuck(settingsRef.current.bottomPuck, 'brazil:home'),
      topFormation: 'att_1_2_1_2',
      onlinePingMs: undefined,
    };
    setSettings(updated);
    if (boundsRef.current) {
      setupPitchPieces(boundsRef.current, updated);
    }
    setSetupCountdown(35);
    setFlowStage('select_stadium');
  };

  const buildMyOnlineProfile = (): OnlinePeerProfile => ({
    clientId: onlineManager.clientId,
    name: settingsRef.current.bottomName,
    puck: settingsRef.current.bottomPuck,
    formation: settingsRef.current.bottomFormation,
    stadium: settingsRef.current.stadium,
    goalsToWin: settingsRef.current.goalsToWin,
  });

  const handleStartOnlineAutoSearch = () => {
    sound.unlock();
    setActiveRoomCode('');
    /* v102 قاعدهٔ ۶۰ ثانیه: ربات هرگز بی‌اجازه وارد نمی‌شود — بعد از مهلت جستجوی واقعی فقط
       «پیشنهاد بازی با ربات» باز می‌شود و تصمیم با بازیکن است. حداقل مهلت ۶۰ ثانیه است. */
    onlineFillRef.current = Date.now() + Math.max(60, Math.round(botFillSec ?? tuneNum('mmSearchSec', 60))) * 1000;
    setBotOfferOpen(false);
    setSearchCycle((c) => c + 1);
    setFlowStage('searching_online');
    onlineManager.startSearching(buildMyOnlineProfile()).catch(() => {});
  };

  /* بازی سریع BombClub: one-shot jump straight into online matchmaking */
  const autoOnlineRef = useRef(false);
  useEffect(() => {
    if (!autoOnline || autoOnlineRef.current) return;
    autoOnlineRef.current = true;
    const t = window.setTimeout(() => {
      try {
        handleStartOnlineAutoSearch();
      } catch {
        /* fall back to the regular entry prompt */
        setFlowStage('entry_prompt');
      }
    }, 450);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOnline]);

  const handleJoinOrCreateRoomCode = (code: string) => {
    sound.unlock();
    setActiveRoomCode(code);
    /* کد دوستانه: انتظار بی‌نهایت — ربات جای دوست را نمی‌گیرد */
    onlineFillRef.current = null;
    setFlowStage('searching_online');
    onlineManager.startSearching(buildMyOnlineProfile(), code).catch(() => {});
  };

  /* ————— v102 فیکس «حریف ربات نیاد»: جستجوی فوتبال هرگز ربات را بی‌اجازه نمی‌نشاند —————
     بعد از مهلت جستجوی واقعی (حداقل ۶۰ ثانیه) فقط پنل پیشنهاد باز می‌شود:
     بازی با ربات / ادامهٔ جستجو / لغو. اتاق دوستانه هم‌چنان بی‌نهایت انتظار دارد. */
  const [onlineFillLeft, setOnlineFillLeft] = useState<number | null>(null);
  const [searchElapsed, setSearchElapsed] = useState(0);
  const [botOfferOpen, setBotOfferOpen] = useState(false);
  const [searchCycle, setSearchCycle] = useState(0);
  const onlineFillRef = useRef<number | null>(null);
  useEffect(() => {
    if (flowStage !== 'searching_online' || onlineFillRef.current == null) {
      if (flowStage !== 'searching_online') onlineFillRef.current = null;
      setOnlineFillLeft(null);
      setSearchElapsed(0);
      setBotOfferOpen(false);
      return;
    }
    const deadline = onlineFillRef.current;
    const startedAt = deadline - Math.max(60, Math.round(botFillSec ?? tuneNum('mmSearchSec', 60))) * 1000;
    const step = () => {
      const now = Date.now();
      const left = Math.max(0, Math.ceil((deadline - now) / 1000));
      setSearchElapsed(Math.max(0, Math.floor((now - startedAt) / 1000)));
      if (left <= 0) {
        onlineFillRef.current = null;
        setOnlineFillLeft(null);
        try {
          onlineManager.stopQueueSeeking();
        } catch {
          /* noop */
        }
        /* v102: هیچ رباتی خودکار وارد نمی‌شود — فقط پیشنهاد آگاهانه */
        setBotOfferOpen(true);
      } else {
        setOnlineFillLeft(left);
      }
    };
    step();
    const timer = window.setInterval(step, 500);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flowStage, searchCycle]);

  const handleConfirmFormation = () => {
    sound.unlock();
    if (settings.mode === 'online' && !opponentOnlineReadyRef.current && setupCountdown > 1) {
      setFlowStage('waiting_opponent');
    } else {
      beginLiveMatch();
    }
  };

  // Pre-Game Setup Wizard Countdown ("Starting game in XX")
  useEffect(() => {
    if (
      flowStage !== 'select_stadium' &&
      flowStage !== 'select_team' &&
      flowStage !== 'select_formation' &&
      flowStage !== 'waiting_opponent'
    ) {
      return;
    }

    const timer = setInterval(() => {
      setSetupCountdown((prev) => {
        if (prev <= 1) {
          beginLiveMatch();
          return 35;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [flowStage, beginLiveMatch]);

  // Measure & observe canvas container size safely
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const updateDimensions = () => {
      const rect = container.getBoundingClientRect();
      const w = Math.max(280, Math.floor(rect.width));
      const h = Math.max(380, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);

      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvasSizeRef.current = { w, h, dpr };

      const prevBounds = boundsRef.current;
      const nextBounds = rendererRef.current.computeBounds(w, h);
      boundsRef.current = nextBounds;

      if (
        !prevBounds ||
        prevBounds.width < 10 ||
        prevBounds.height < 10 ||
        discsRef.current.length === 0
      ) {
        setupPitchPieces(nextBounds, settingsRef.current);
      } else {
        const puckR = Math.max(15, Math.min(25, nextBounds.width * 0.063));
        const ballR = Math.max(9.8, puckR * 0.54);
        for (const d of discsRef.current) {
          const nx = (d.x - prevBounds.left) / prevBounds.width;
          const ny = (d.y - prevBounds.top) / prevBounds.height;
          d.x = nextBounds.left + nx * nextBounds.width;
          d.y = nextBounds.top + ny * nextBounds.height;
          d.r = d.kind === 'ball' ? ballR : puckR;
        }
        sanitizeDiscs(discsRef.current, nextBounds);
      }
    };

    updateDimensions();
    const ro = new ResizeObserver(() => updateDimensions());
    ro.observe(container);
    return () => ro.disconnect();
  }, [setupPitchPieces]);

  // Live update pucks on pitch when player changes Team/Kit
  useEffect(() => {
    const safeTop = resolveNonClashingOpponentPuck(settings.bottomPuck, settings.topPuck);
    for (const d of discsRef.current) {
      if (d.kind === 'puck') {
        d.puckStyle = d.side === 'bottom' ? settings.bottomPuck : safeTop;
      }
    }
  }, [settings.bottomPuck, settings.topPuck]);

  // Live update formation before kickoff
  useEffect(() => {
    if (
      (flowStage !== 'playing' || (!hasShotOnce && topScore === 0 && bottomScore === 0)) &&
      boundsRef.current
    ) {
      setupPitchPieces(boundsRef.current, settingsRef.current);
    }
  }, [
    flowStage,
    settings.bottomFormation,
    settings.topFormation,
    hasShotOnce,
    topScore,
    bottomScore,
    setupPitchPieces,
  ]);

  // Reset turn timer cleanly
  useEffect(() => {
    if (flowStage === 'playing' && settings.turnDuration > 0) {
      setTurnTimeLeft(settings.turnDuration);
    }
  }, [flowStage, turn, turnSeq, settings.turnDuration]);

  // Turn countdown tick interval
  useEffect(() => {
    if (flowStage !== 'playing' || settingsOpen || winner) return;
    if (settings.turnDuration <= 0) return;

    const interval = setInterval(() => {
      if (settingsOpenRef.current || flowStageRef.current !== 'playing') return;
      if (phaseRef.current !== 'aiming' && phaseRef.current !== 'ai_aiming') return;

      setTurnTimeLeft((prev) => {
        if (prev <= 0.1) {
          // Online: while the REMOTE player is aiming, their own timer is authoritative —
          // hold ours and wait for their timeout STATE_SYNC instead of double-switching.
          if (settingsRef.current.mode === 'online' && turnRef.current !== 'bottom') {
            return 0.6;
          }
          aimRef.current = null;
          aiPullAnimRef.current = null;
          activePointerIdRef.current = null;

          const expiredSide = turnRef.current;
          const nextSide: PlayerSide = expiredSide === 'bottom' ? 'top' : 'bottom';
          setTurn(nextSide);
          setPhase('aiming');
          setTurnSeq((seq) => seq + 1);
          sound.playWhistle('kickoff');

          if (settingsRef.current.mode === 'online' && expiredSide === 'bottom') {
            const oppRole: OnlineRole = onlineRoleRef.current === 'host' ? 'guest' : 'host';
            onlineManager.sendRoomPacket({
              type: 'STATE_SYNC',
              senderId: onlineManager.clientId,
              seq: ++shotSeqCounterRef.current,
              hostScore:
                onlineRoleRef.current === 'host'
                  ? scoreRef.current.bottom
                  : scoreRef.current.top,
              guestScore:
                onlineRoleRef.current === 'guest'
                  ? scoreRef.current.bottom
                  : scoreRef.current.top,
              nextTurnRole: oppRole,
              passChainCount: 0,
              boostedKey: null,
              eventKind: 'turn_switch',
              discs: serializeBoardForOnline(),
            });
          }

          return settings.turnDuration;
        }
        const nextVal = +(prev - 0.1).toFixed(1);
        if (nextVal <= 4 && Math.abs(nextVal - Math.round(nextVal)) < 0.04) {
          sound.playTick();
        }
        return nextVal;
      });
    }, 100);

    return () => clearInterval(interval);
  }, [flowStage, serializeBoardForOnline, settings.turnDuration, settingsOpen, winner]);

  // AI Turn Controller (ONLY runs when `settings.mode === 'ai'`)
  useEffect(() => {
    if (flowStage !== 'playing' || winner || settingsOpen) {
      if (phaseRef.current === 'ai_aiming') {
        aimRef.current = null;
        aiPullAnimRef.current = null;
        setPhase('aiming');
      }
      return;
    }
    if (settings.mode !== 'ai') return;
    if (turn !== 'top') return;
    if (phaseRef.current !== 'aiming' && phaseRef.current !== 'ai_aiming') return;

    let cancelled = false;
    let shootTimer: ReturnType<typeof setTimeout> | null = null;

    const thinkTimer = setTimeout(() => {
      if (cancelled || flowStageRef.current !== 'playing') return;
      const bounds = boundsRef.current;
      if (!bounds) return;

      const maxShotSpeed = Math.min(1340, bounds.height * 2.06);
      const decision = computeAIShot(
        discsRef.current,
        bounds,
        settingsRef.current.difficulty,
        maxShotSpeed
      );

      if (!decision) {
        setTurn('bottom');
        setPhase('aiming');
        setTurnSeq((seq) => seq + 1);
        return;
      }

      const chosenPuck = discsRef.current.find((d) => d.id === decision.puckId);
      if (!chosenPuck) {
        setTurn('bottom');
        setPhase('aiming');
        setTurnSeq((seq) => seq + 1);
        return;
      }

      setPhase('ai_aiming');
      const spd = Math.hypot(decision.vx, decision.vy) || 1;
      const dirX = decision.vx / spd;
      const dirY = decision.vy / spd;
      const targetPower = Math.min(1, Math.max(0.15, spd / maxShotSpeed));
      const maxPullRadius = Math.max(58, bounds.width * 0.26);
      const pullDuration = 420;

      aiPullAnimRef.current = {
        startMs: performance.now(),
        durationMs: pullDuration,
        targetPower,
      };

      aimRef.current = {
        puck: chosenPuck,
        dragX: chosenPuck.x - dirX * maxPullRadius * 0.1,
        dragY: chosenPuck.y - dirY * maxPullRadius * 0.1,
        shotDirX: dirX,
        shotDirY: dirY,
        power: 0.1,
        maxPullRadius,
        cancelled: false,
        showGuide: false,
      };

      shootTimer = setTimeout(() => {
        if (cancelled || flowStageRef.current !== 'playing') return;
        executePuckLaunch(chosenPuck, decision.vx, decision.vy, 'top');
      }, pullDuration + 40);
    }, 680);

    return () => {
      cancelled = true;
      clearTimeout(thinkTimer);
      if (shootTimer) clearTimeout(shootTimer);
    };
  }, [flowStage, turn, turnSeq, settings.mode, winner, settingsOpen, executePuckLaunch]);

  // Main 60fps Game & Authentic Physics Loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.035, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      const bounds = boundsRef.current;

      if (canvas && ctx && bounds) {
        if (phaseRef.current === 'ai_aiming' && aimRef.current && aiPullAnimRef.current) {
          const { startMs, durationMs, targetPower } = aiPullAnimRef.current;
          const t = Math.min(1, (now - startMs) / durationMs);
          const eased = 1 - Math.pow(1 - t, 3);
          aimRef.current.power = 0.08 + (targetPower - 0.08) * eased;
        }

        // Update particles
        const parts = particlesRef.current;
        for (let i = parts.length - 1; i >= 0; i--) {
          const p = parts[i];
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.shape === 'ring') {
            p.size += 95 * dt;
          } else if (p.shape === 'confetti') {
            p.vx *= 0.97;
            p.vy *= 0.97;
            p.rotation = (p.rotation || 0) + (p.vRot || 0) * dt;
          } else {
            p.vx *= 0.92;
            p.vy *= 0.92;
          }
          p.alpha -= p.decay * dt;
          if (p.alpha <= 0.01) {
            parts.splice(i, 1);
          }
        }

        if (netRippleRef.current) {
          netRippleRef.current.phase += dt * 22;
          netRippleRef.current.strength *= Math.pow(0.18, dt);
          if (netRippleRef.current.strength < 0.02) {
            netRippleRef.current = null;
          }
        }

        // Step Physics during live match
        if (
          flowStageRef.current === 'playing' &&
          (phaseRef.current === 'moving' || phaseRef.current === 'goal')
        ) {
          movingElapsedRef.current += dt;

          const { anyMoving } = stepPhysics(
            discsRef.current,
            bounds,
            dt,
            goalTriggeredRef.current,
            {
              onPuckPuckHit: (hx, hy, intensity) => {
                sound.playPuckHit(intensity);
                if (intensity > 0.2) {
                  spawnImpactSparks(hx, hy, 'rgba(255,255,255,0.8)', 5);
                }
              },
              onPuckBallHit: (hx, hy, intensity, hitterSide) => {
                sound.playBallKick(intensity);
                spawnImpactSparks(hx, hy, 'rgba(220,252,231,0.85)', 7, intensity > 0.45);
                if (hitterSide) {
                  setStats((s) => ({
                    ...s,
                    bottomBallTouches:
                      hitterSide === 'bottom' ? s.bottomBallTouches + 1 : s.bottomBallTouches,
                    topBallTouches:
                      hitterSide === 'top' ? s.topBallTouches + 1 : s.topBallTouches,
                  }));
                }
              },
              onWallHit: (hx, hy, intensity) => {
                sound.playWallHit(intensity);
                if (intensity > 0.35) {
                  spawnImpactSparks(hx, hy, 'rgba(226,232,240,0.6)', 4);
                }
              },
              onPostHit: (hx, hy, intensity, isBall) => {
                sound.playPostClang(intensity);
                spawnImpactSparks(hx, hy, '#fde047', isBall ? 12 : 5, isBall);
                if (isBall && !goalTriggeredRef.current) {
                  const shooter = turnRef.current;
                  setStats((s) => ({
                    ...s,
                    bottomPostHits:
                      shooter === 'bottom' ? s.bottomPostHits + 1 : s.bottomPostHits,
                    topPostHits: shooter === 'top' ? s.topPostHits + 1 : s.topPostHits,
                  }));
                  if (settingsRef.current.mode === 'ai' && Math.random() < 0.55) {
                    const msg =
                      AI_POST_REACTIONS[Math.floor(Math.random() * AI_POST_REACTIONS.length)];
                    setTimeout(() => pushChatBubble('top', msg), 350);
                  }
                }
              },
              onGoalScored: (scoredBy, impactXNorm, ballSpeed) => {
                if (
                  settingsRef.current.mode === 'online' &&
                  !isAuthoritativeShooterRef.current
                ) {
                  return;
                }
                if (goalTriggeredRef.current) return;
                goalTriggeredRef.current = true;

                const scoredOnGoal: PlayerSide = scoredBy === 'bottom' ? 'top' : 'bottom';
                netRippleRef.current = {
                  side: scoredOnGoal,
                  impactX: impactXNorm,
                  strength: Math.min(1.6, Math.max(0.65, ballSpeed / 600)),
                  phase: 0,
                };
                spawnGoalConfetti(bounds, scoredOnGoal);
                sound.playWhistle('goal');
                sound.playGoalCheer();

                const nextBottom =
                  scoredBy === 'bottom' ? scoreRef.current.bottom + 1 : scoreRef.current.bottom;
                const nextTop =
                  scoredBy === 'top' ? scoreRef.current.top + 1 : scoreRef.current.top;

                if (scoredBy === 'bottom') {
                  onGoalCelebration?.(true, nextBottom, nextTop);
                }

                setBottomScore(nextBottom);
                setTopScore(nextTop);
                setGoalScorerBanner(scoredBy);
                setPhase('goal');

                const targetGoals = settingsRef.current.goalsToWin;
                const isGameOver = nextBottom >= targetGoals || nextTop >= targetGoals;

                if (settingsRef.current.mode === 'online') {
                  const myRole = onlineRoleRef.current;
                  const oppRole: OnlineRole = myRole === 'host' ? 'guest' : 'host';
                  const scoredRole: OnlineRole = scoredBy === 'bottom' ? myRole : oppRole;
                  const kickoffRole: OnlineRole = scoredRole === 'host' ? 'guest' : 'host';

                  const latestBounds = boundsRef.current;
                  if (onlineGoalSyncTimerRef.current) clearTimeout(onlineGoalSyncTimerRef.current);
                  onlineGoalSyncTimerRef.current = setTimeout(() => {
                    if (latestBounds && !isGameOver) {
                      setupPitchPieces(latestBounds, settingsRef.current);
                    }
                    onlineManager.sendRoomPacket({
                      type: 'STATE_SYNC',
                      senderId: onlineManager.clientId,
                      seq: ++shotSeqCounterRef.current,
                      hostScore: myRole === 'host' ? nextBottom : nextTop,
                      guestScore: myRole === 'guest' ? nextBottom : nextTop,
                      nextTurnRole: kickoffRole,
                      passChainCount: 0,
                      boostedKey: null,
                      eventKind: isGameOver ? 'gameover' : 'goal',
                      scoredByRole: scoredRole,
                      discs: serializeBoardForOnline(),
                    });
                  }, 60);
                }

                if (settingsRef.current.mode === 'ai' && Math.random() < 0.72) {
                  const pool =
                    scoredBy === 'top' ? AI_GOAL_REACTIONS : AI_CONCEDED_REACTIONS;
                  const msg = pool[Math.floor(Math.random() * pool.length)];
                  setTimeout(() => pushChatBubble('top', msg), 650);
                }

                if (goalTimerRef.current) clearTimeout(goalTimerRef.current);
                goalTimerRef.current = setTimeout(() => {
                  setGoalScorerBanner(null);
                  if (isGameOver) {
                    const matchWinner: PlayerSide =
                      nextBottom >= targetGoals ? 'bottom' : 'top';
                    setWinner(matchWinner);
                    setPhase('gameover');
                    sound.playWhistle('fulltime');
                    reportMatchEnd(matchWinner);
                  } else {
                    const latestBounds = boundsRef.current;
                    if (latestBounds) {
                      setupPitchPieces(latestBounds, settingsRef.current);
                    }
                    const kickoffSide: PlayerSide = scoredBy === 'bottom' ? 'top' : 'bottom';
                    setTurn(kickoffSide);
                    setPhase('aiming');
                    setTurnSeq((seq) => seq + 1);
                    sound.playWhistle('kickoff');
                  }
                }, 2000);
              },
            }
          );

          const forceStop = movingElapsedRef.current > 7.5;
          if (forceStop) {
            for (const d of discsRef.current) {
              d.vx = 0;
              d.vy = 0;
            }
          }

          if (phaseRef.current === 'moving' && !goalTriggeredRef.current) {
            if (!anyMoving || forceStop) {
              stillFramesRef.current += 1;
              if (stillFramesRef.current >= 6 || forceStop) {
                stillFramesRef.current = 0;

                if (
                  settingsRef.current.mode === 'online' &&
                  !isAuthoritativeShooterRef.current &&
                  movingElapsedRef.current < 5.5
                ) {
                  // Wait for shooter's authoritative STATE_SYNC
                } else {
                  // Authentic 1:1 Alternating Turn Switch!
                  const activeSide = turnRef.current;
                  const nextSide: PlayerSide = activeSide === 'bottom' ? 'top' : 'bottom';
                  setTurn(nextSide);
                  setPhase('aiming');
                  setTurnSeq((seq) => seq + 1);

                  if (
                    settingsRef.current.mode === 'online' &&
                    isAuthoritativeShooterRef.current
                  ) {
                    const oppRole: OnlineRole =
                      onlineRoleRef.current === 'host' ? 'guest' : 'host';
                    onlineManager.sendRoomPacket({
                      type: 'STATE_SYNC',
                      senderId: onlineManager.clientId,
                      seq: ++shotSeqCounterRef.current,
                      hostScore:
                        onlineRoleRef.current === 'host'
                          ? scoreRef.current.bottom
                          : scoreRef.current.top,
                      guestScore:
                        onlineRoleRef.current === 'guest'
                          ? scoreRef.current.bottom
                          : scoreRef.current.top,
                      nextTurnRole: oppRole,
                      passChainCount: 0,
                      boostedKey: null,
                      eventKind: 'turn_switch',
                      discs: serializeBoardForOnline(),
                    });
                  }
                }
              }
            } else {
              stillFramesRef.current = 0;
            }
          }
        }

        let selectableSide: PlayerSide | null = null;
        if (
          flowStageRef.current === 'playing' &&
          phaseRef.current === 'aiming' &&
          !settingsOpenRef.current
        ) {
          if (turnRef.current === 'bottom') {
            selectableSide = 'bottom';
          } else if (settingsRef.current.mode === '2p' && turnRef.current === 'top') {
            selectableSide = 'top';
          }
        }

        const { w, h, dpr } = canvasSizeRef.current;
        rendererRef.current.render(
          ctx,
          w,
          h,
          dpr,
          discsRef.current,
          aimRef.current,
          selectableSide,
          particlesRef.current,
          netRippleRef.current,
          now / 1000,
          settingsRef.current.stadium,
          settingsRef.current.ballStyle
        );
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [
    pushChatBubble,
    reportMatchEnd,
    serializeBoardForOnline,
    setupPitchPieces,
    spawnGoalConfetti,
    spawnImpactSparks,
  ]);

  // Human Pointer / Touch Controls
  const getCanvasPoint = useCallback((clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  }, []);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    sound.unlock();
    if (quickChatOpen) setQuickChatOpen(false);
    if (flowStage !== 'playing' || phase !== 'aiming' || winner || settingsOpen) return;

    const canControlTop = settings.mode === '2p' && turn === 'top';
    const canControlBottom = turn === 'bottom';
    if (!canControlBottom && !canControlTop) return;

    const allowedSide: PlayerSide = turn;
    const pt = getCanvasPoint(e.clientX, e.clientY);
    const bounds = boundsRef.current;
    if (!bounds) return;

    let picked: Disc | null = null;
    let bestDist = Infinity;
    for (const d of discsRef.current) {
      if (d.kind === 'puck' && d.side === allowedSide) {
        const dist = Math.hypot(pt.x - d.x, pt.y - d.y);
        if (dist <= d.r * 1.65 && dist < bestDist) {
          bestDist = dist;
          picked = d;
        }
      }
    }

    if (!picked) return;

    activePointerIdRef.current = e.pointerId;
    const maxPullRadius = Math.max(60, bounds.width * 0.27);
    aimRef.current = {
      puck: picked,
      dragX: pt.x,
      dragY: pt.y,
      shotDirX: 0,
      shotDirY: allowedSide === 'bottom' ? -1 : 1,
      power: 0,
      maxPullRadius,
      cancelled: true,
      showGuide: settings.aimGuide,
    };
  };

  useEffect(() => {
    const cancelCurrentPointer = () => {
      if (activePointerIdRef.current === null) return;
      activePointerIdRef.current = null;
      const currentAim = aimRef.current;
      aimRef.current = null;

      if (currentAim && settingsRef.current.mode === 'online') {
        onlineManager.sendRoomPacket({
          type: 'AIM_STREAM',
          senderId: onlineManager.clientId,
          puckIndex: Number(currentAim.puck.id.split('-')[1] || 0),
          dirX: 0,
          dirY: -1,
          power: 0,
          cancelled: true,
        });
      }
    };

    const handleWindowPointerMove = (e: PointerEvent) => {
      if (activePointerIdRef.current === null || e.pointerId !== activePointerIdRef.current) return;
      const currentAim = aimRef.current;
      const bounds = boundsRef.current;
      if (!currentAim || !bounds) return;

      const pt = getCanvasPoint(e.clientX, e.clientY);
      const isDirect = settingsRef.current.aimStyle === 'direct';
      const pullX = isDirect ? pt.x - currentAim.puck.x : currentAim.puck.x - pt.x;
      const pullY = isDirect ? pt.y - currentAim.puck.y : currentAim.puck.y - pt.y;
      const pullDist = Math.hypot(pullX, pullY);

      const cancelThreshold = currentAim.puck.r * 0.45;
      if (pullDist < cancelThreshold) {
        currentAim.dragX = pt.x;
        currentAim.dragY = pt.y;
        currentAim.power = 0;
        currentAim.cancelled = true;
      } else {
        const clamped = Math.min(currentAim.maxPullRadius, pullDist);
        const power = (clamped - cancelThreshold) / (currentAim.maxPullRadius - cancelThreshold);
        const dirX = pullX / pullDist;
        const dirY = pullY / pullDist;

        currentAim.dragX = pt.x;
        currentAim.dragY = pt.y;
        currentAim.shotDirX = dirX;
        currentAim.shotDirY = dirY;
        currentAim.power = Math.max(0.06, Math.min(1, power));
        currentAim.cancelled = false;
        currentAim.showGuide = settingsRef.current.aimGuide;
      }

      const nowMs = performance.now();
      if (
        settingsRef.current.mode === 'online' &&
        nowMs - lastAimStreamMsRef.current > 95
      ) {
        lastAimStreamMsRef.current = nowMs;
        const puckIdx = Number(currentAim.puck.id.split('-')[1] || 0);
        onlineManager.sendRoomPacket({
          type: 'AIM_STREAM',
          senderId: onlineManager.clientId,
          puckIndex: puckIdx,
          dirX: currentAim.shotDirX,
          dirY: currentAim.shotDirY,
          power: currentAim.power,
          cancelled: currentAim.cancelled,
        });
      }
    };

    const handleWindowPointerUp = (e: PointerEvent) => {
      if (activePointerIdRef.current === null || e.pointerId !== activePointerIdRef.current) return;
      const currentAim = aimRef.current;
      if (!currentAim || currentAim.cancelled || currentAim.power < 0.06) {
        cancelCurrentPointer();
        return;
      }

      activePointerIdRef.current = null;
      aimRef.current = null;
      const bounds = boundsRef.current;
      if (!bounds) return;

      const maxShotSpeed = Math.min(1340, bounds.height * 2.06);
      const minShotSpeed = 165;
      const speed = minShotSpeed + (maxShotSpeed - minShotSpeed) * Math.pow(currentAim.power, 1.08);

      executePuckLaunch(
        currentAim.puck,
        currentAim.shotDirX * speed,
        currentAim.shotDirY * speed,
        turnRef.current
      );
    };

    window.addEventListener('pointermove', handleWindowPointerMove, { passive: true });
    window.addEventListener('pointerup', handleWindowPointerUp);
    window.addEventListener('pointercancel', cancelCurrentPointer);
    window.addEventListener('blur', cancelCurrentPointer);
    return () => {
      window.removeEventListener('pointermove', handleWindowPointerMove);
      window.removeEventListener('pointerup', handleWindowPointerUp);
      window.removeEventListener('pointercancel', cancelCurrentPointer);
      window.removeEventListener('blur', cancelCurrentPointer);
    };
  }, [executePuckLaunch, getCanvasPoint]);

  const handleSendChat = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setChatInput('');
    setQuickChatOpen(false);
    if (settings.muteChat) return;

    pushChatBubble('bottom', trimmed);

    if (settings.mode === 'online') {
      onlineManager.sendRoomPacket({
        type: 'CHAT_MSG',
        senderId: onlineManager.clientId,
        text: trimmed,
      });
    } else if (settings.mode === 'ai' && Math.random() < 0.65) {
      setTimeout(() => {
        const reply = AI_GREETINGS[Math.floor(Math.random() * AI_GREETINGS.length)];
        pushChatBubble('top', reply);
      }, 1100);
    }
  };

  const timerProgress =
    settings.turnDuration > 0 ? Math.max(0, Math.min(1, turnTimeLeft / settings.turnDuration)) : 1;
  const isYourTurn = turn === 'bottom';
  const isFa = settings.lang === 'fa';

  const headerBgClass =
    settings.stadium === 'red_tehran'
      ? 'bg-gradient-to-b from-[#c9554d] to-[#dc6960]'
      : settings.stadium === 'blue_capital'
      ? 'bg-gradient-to-b from-[#1e40af] to-[#2563eb]'
      : settings.stadium === 'lusail_gold'
      ? 'bg-gradient-to-b from-[#1c1917] to-[#292524]'
      : settings.stadium === 'retronica'
      ? 'bg-gradient-to-b from-[#5e5b54] to-[#747068]'
      : settings.stadium === 'creepy'
      ? 'bg-gradient-to-b from-[#170605] to-[#260d0b]'
      : 'bg-gradient-to-b from-[#234617] to-[#2c561d]';

  return (
    <div className="w-full h-full flex items-center justify-center bg-gradient-to-b from-[#0b190d] via-[#071108] to-[#040905] overflow-hidden">
      <div className="relative w-full h-full sm:max-w-[440px] sm:max-h-[96dvh] sm:rounded-[28px] sm:border sm:border-white/15 sm:shadow-[0_24px_75px_rgba(0,0,0,0.88)] flex flex-col overflow-hidden bg-[#1e3e13]">
        {/* === SYMMETRIC PLATO TOP HUD BAR === */}
        <header
          dir="ltr"
          className={`relative z-20 shrink-0 pt-2 pb-1.5 px-3 border-b border-black/20 select-none transition-colors duration-300 ${headerBgClass}`}
        >
          {/* Fixed-height timer row */}
          <div className="flex items-center justify-center h-3.5 mb-0.5">
            {flowStage === 'playing' && settings.turnDuration > 0 && (
              <div
                className={`flex items-center gap-1 transition-transform duration-300 ${
                  isYourTurn ? 'translate-x-[68px]' : '-translate-x-[68px]'
                }`}
              >
                <Clock className="w-3 h-3 text-white/90 drop-shadow" />
                <div className="w-14 h-2 rounded-full bg-black/55 border border-black/60 p-[1px] overflow-hidden">
                  <div
                    style={{ width: `${timerProgress * 100}%` }}
                    className={`h-full rounded-full transition-all duration-100 ${
                      timerProgress < 0.25
                        ? 'bg-red-500'
                        : timerProgress < 0.5
                        ? 'bg-amber-400'
                        : 'bg-[#f4c430]'
                    }`}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5">
            {/* Left Column */}
            <div className="flex items-center gap-1.5 min-w-0 justify-self-start">
              <button
                type="button"
                onClick={returnToEntryLobby}
                className="w-8 h-8 rounded-full bg-black/40 hover:bg-black/60 active:scale-95 flex items-center justify-center text-white transition cursor-pointer shrink-0"
                title={isFa ? 'بازگشت به لابی' : 'Back to Lobby'}
              >
                <ChevronLeft className="w-5 h-5 stroke-[2.3]" />
              </button>

              <div className="flex items-center gap-1 min-w-0">
                <span className="w-2 h-2 rounded-full bg-[#7ed321] shadow-[0_0_6px_#7ed321] shrink-0" />
                <span className="text-[11.5px] font-extrabold text-white truncate max-w-[62px] drop-shadow font-en">
                  {flowStage === 'searching_online' ? '...' : settings.topName}
                </span>
              </div>

              <div className="relative shrink-0">
                <OpponentBoyAvatar
                  active={flowStage === 'playing' && !isYourTurn && phase !== 'gameover'}
                  size={38}
                  placeholder={flowStage === 'searching_online'}
                />
                {chatBubbles
                  .filter((b) => b.sender === 'top')
                  .slice(-1)
                  .map((b) => (
                    <div
                      key={b.id}
                      className="animate-chat-bubble absolute left-0 top-11 z-40 whitespace-nowrap px-3 py-1.5 rounded-2xl rounded-tl-sm bg-white text-slate-900 text-xs font-extrabold shadow-xl border border-slate-200"
                    >
                      {b.text}
                    </div>
                  ))}
              </div>
            </div>

            {/* Center Column */}
            <div className="flex flex-col items-center justify-center px-1.5 shrink-0">
              <div className="text-[20px] leading-none font-black text-white drop-shadow-[0_1.5px_2px_rgba(0,0,0,0.65)] tracking-tight font-en">
                {topScore} - {bottomScore}
              </div>
              <div className="text-[10px] font-bold text-white/90 drop-shadow leading-none mt-1 font-fa">
                {isFa ? `برنده با ${settings.goalsToWin} گل` : `Goals to win: ${settings.goalsToWin}`}
              </div>
            </div>

            {/* Right Column */}
            <div className="flex items-center gap-1.5 min-w-0 justify-self-end">
              <div className="relative shrink-0">
                <PlayerCatAvatar
                  active={flowStage === 'playing' && isYourTurn && phase !== 'gameover'}
                  size={38}
                  img={playerAvatar}
                />
                {chatBubbles
                  .filter((b) => b.sender === 'bottom')
                  .slice(-1)
                  .map((b) => (
                    <div
                      key={b.id}
                      className="animate-chat-bubble absolute right-0 top-11 z-40 whitespace-nowrap px-3 py-1.5 rounded-2xl rounded-tr-sm bg-[#2189ea] text-white text-xs font-extrabold shadow-xl border border-sky-300/40"
                    >
                      {b.text}
                    </div>
                  ))}
              </div>

              {flowStage === 'playing' ? (
                <div
                  className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold tracking-tight whitespace-nowrap transition-all shadow-md font-en ${
                    isYourTurn
                      ? 'bg-[#2187eb] text-white animate-turn-pill'
                      : 'bg-black/45 text-amber-200 border border-amber-400/30'
                  }`}
                >
                  {isYourTurn
                    ? settings.mode === '2p'
                      ? isFa ? 'نوبت بازیکن ۱' : 'P1 Turn'
                      : isFa ? 'نوبت شما' : 'Your Turn'
                    : settings.mode === '2p'
                    ? isFa ? 'نوبت بازیکن ۲' : 'P2 Turn'
                    : isFa ? 'نوبت حریف' : 'Opponent'}
                </div>
              ) : (
                <div className="flex items-center gap-1 min-w-0">
                  <span className="text-[11.5px] font-extrabold text-white truncate max-w-[54px] drop-shadow font-en">
                    {settings.bottomName}
                  </span>
                  <span className="w-2 h-2 rounded-full bg-[#7ed321] shadow-[0_0_6px_#7ed321] shrink-0" />
                </div>
              )}

              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="w-8 h-8 rounded-full bg-black/40 hover:bg-black/60 active:scale-95 flex items-center justify-center text-white transition cursor-pointer shrink-0"
                title={isFa ? 'تنظیمات' : 'Options'}
              >
                <MoreHorizontal className="w-5 h-5" />
              </button>
            </div>
          </div>
        </header>

        {/* === UNOBSTRUCTED CENTER PITCH CANVAS + MODALS === */}
        <div ref={containerRef} className="relative flex-1 w-full overflow-hidden touch-none">
          <canvas
            ref={canvasRef}
            onPointerDown={handleCanvasPointerDown}
            className="block w-full h-full touch-none cursor-grab active:cursor-grabbing"
          />

          {/* STEP 0: ENTRY PROMPT + LIVE SERVER MATCHMAKING */}
          <EntryPromptModal
            stage={flowStage}
            goalsToWin={settings.goalsToWin}
            onlineStatus={onlineStatus}
            activeRoomCode={activeRoomCode}
            fillCountdown={onlineFillLeft}
            searchElapsed={searchElapsed}
            botOffer={botOfferOpen}
            onAcceptBot={handleStartVsAI}
            onKeepSearching={handleStartOnlineAutoSearch}
            onSelectGoals={(g) => setSettings((s) => ({ ...s, goalsToWin: g }))}
            onStartVsAI={handleStartVsAI}
            onStartOnlineAutoSearch={handleStartOnlineAutoSearch}
            onJoinOrCreateRoomCode={handleJoinOrCreateRoomCode}
            onCancelOnlineSearch={() => {
              onlineManager.stopQueueSeeking();
              setActiveRoomCode('');
              setFlowStage('entry_prompt');
            }}
          />

          {/* STEPS 1-3: PLATO PRE-GAME WIZARD */}
          <PreGameSetupWizard
            stage={flowStage}
            countdown={setupCountdown}
            settings={settings}
            onSelectStadium={(stadium: StadiumId) => setSettings((s) => ({ ...s, stadium }))}
            onConfirmStadium={() => setFlowStage('select_team')}
            onSelectPuck={(bottomPuck: PuckStyleId) =>
              setSettings((s) => ({
                ...s,
                bottomPuck,
                topPuck: resolveNonClashingOpponentPuck(bottomPuck, s.topPuck),
              }))
            }
            onConfirmTeam={() => setFlowStage('select_formation')}
            onSelectFormation={(bottomFormation: FormationId) =>
              setSettings((s) => ({ ...s, bottomFormation }))
            }
            onConfirmFormation={handleConfirmFormation}
          />

          {flowStage === 'playing' && settings.mode === 'online' && (
            <div className="pointer-events-none absolute top-1 left-2.5 z-10 flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/45 text-[9.5px] font-bold text-emerald-300 font-en">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>{onlineStatus.pingMs ?? settings.onlinePingMs ?? 40}ms</span>
            </div>
          )}

          {infoToast && (
            <div className="pointer-events-none absolute top-2.5 inset-x-0 flex justify-center px-4 z-50">
              <div className="px-3.5 py-1 rounded-full bg-black/88 border border-amber-400/45 text-[11px] font-bold text-amber-200 shadow-lg font-fa">
                {infoToast}
              </div>
            </div>
          )}

          {/* GOAL BANNER */}
          {goalScorerBanner && (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-4">
              <div className="animate-goal-pop px-8 py-4 rounded-3xl bg-gradient-to-b from-[#1e3a8a]/95 via-[#0f172a]/95 to-black/95 border-2 border-amber-400 shadow-[0_0_50px_rgba(250,204,21,0.55)] text-center">
                <div className="text-4xl font-black italic tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-yellow-100 to-amber-400 drop-shadow font-en">
                  GOAL!! ⚽
                </div>
                <div className="mt-1 text-xs font-extrabold text-emerald-300 font-fa">
                  {goalScorerBanner === 'bottom'
                    ? isFa
                      ? 'گـــل تماشایی از شما! 🔥'
                      : 'Awesome Goal by You! 🔥'
                    : isFa
                    ? `گل برای ${settings.topName}!`
                    : `${settings.topName} Scores!`}
                </div>
              </div>
            </div>
          )}

          {/* Quick Chat Picker Tray */}
          {quickChatOpen && !settings.muteChat && (
            <div
              dir="ltr"
              className="absolute bottom-2 left-2 right-2 z-40 rounded-xl bg-[#111316]/95 backdrop-blur-md border border-white/15 p-2.5 shadow-2xl flex flex-wrap gap-1.5"
            >
              {QUICK_CHATS.map((msg) => (
                <button
                  key={msg}
                  type="button"
                  onClick={() => handleSendChat(msg)}
                  className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-[#2189ea] text-white text-xs font-bold transition cursor-pointer font-fa"
                >
                  {msg}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* === CLEAN BOTTOM CHAT & AUDIO BAR === */}
        <footer
          dir="ltr"
          className="relative z-20 shrink-0 h-12 px-3 bg-[#060708] border-t border-white/10 flex items-center justify-between gap-2"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendChat(chatInput);
            }}
            className="flex items-center gap-2 flex-1 min-w-0"
          >
            <button
              type="button"
              onClick={() => setSettings((s) => ({ ...s, muteChat: !s.muteChat }))}
              className={`transition cursor-pointer shrink-0 ${
                settings.muteChat ? 'text-neutral-600' : 'text-[#84cc16] hover:brightness-110'
              }`}
              title={settings.muteChat ? 'Unmute Chat' : 'Mute Chat'}
            >
              <MessageSquare className="w-[19px] h-[19px] stroke-[2.2]" />
            </button>

            <input
              type="text"
              value={chatInput}
              disabled={settings.muteChat}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder={settings.muteChat ? (isFa ? 'چت بی‌صدا شد' : 'Chat muted') : isFa ? 'پیامت رو بنویس…' : 'Say hello...'}
              className="w-full bg-transparent text-[13.5px] text-neutral-200 placeholder:text-neutral-500 focus:outline-none disabled:opacity-40 font-en"
            />

            {chatInput.trim().length > 0 && (
              <button
                type="submit"
                disabled={settings.muteChat}
                className="text-[#2189ea] hover:brightness-110 transition cursor-pointer shrink-0"
                title="Send"
              >
                <Send className="w-[18px] h-[18px]" />
              </button>
            )}
          </form>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => !settings.muteChat && setQuickChatOpen((o) => !o)}
              disabled={settings.muteChat}
              className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center text-neutral-400 hover:text-white disabled:opacity-35 transition cursor-pointer"
              title="Quick Chat"
            >
              <StickyNote className="w-[18px] h-[18px]" />
            </button>

            <button
              type="button"
              onClick={() => {
                sound.unlock();
                setSettings((s) => ({ ...s, soundEnabled: !s.soundEnabled }));
              }}
              className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center text-neutral-400 hover:text-white transition cursor-pointer"
              title={settings.soundEnabled ? 'Mute Audio' : 'Enable Audio'}
            >
              {settings.soundEnabled ? (
                <Volume2 className="w-[18px] h-[18px]" />
              ) : (
                <VolumeX className="w-[18px] h-[18px] text-red-400" />
              )}
            </button>
          </div>
        </footer>
      </div>

      {/* IN-GAME SETTINGS MODAL */}
      <SettingsModal
        open={settingsOpen}
        settings={settings}
        onClose={() => setSettingsOpen(false)}
        onUpdateSettings={(patch) => {
          setSettings((prev) => ({ ...prev, ...patch }));
          if (patch.lang && patch.lang !== settings.lang) onAppLangChange?.(patch.lang);
        }}
        onReturnToLobby={returnToEntryLobby}
      />

      {/* VICTORY MODAL */}
      <VictoryModal
        winner={winner}
        bottomScore={bottomScore}
        topScore={topScore}
        settings={settings}
        stats={stats}
        onRematch={() => {
          if (settings.mode === 'online') {
            onlineManager.sendRoomPacket({
              type: 'REMATCH_REQ',
              senderId: onlineManager.clientId,
            });
          }
          beginLiveMatch();
        }}
        onBackToLobby={returnToEntryLobby}
      />
    </div>
  );
}
