import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Bot, Check, Crown, Eye, Gamepad2, Heart, Lock, Megaphone, MessageCircle, Mic, Pin, Plus, Search, Send, Share2, Shield, Square, Swords, Timer, Trophy, UserPlus, Users, WifiOff, X, Zap } from 'lucide-react';
import { useApp } from '@/lib/store';
import { isVip } from '@/game/vip'; /* v82: گیت ViP پنل «کادر تیم بازی» */
import { useLang } from '@/lib/i18n';
import { findProfanity, maskProfanity, saveMod, type ModRecord } from '@/game/profanity';
import { tuneBool, tuneNum, tuneStr, useTuneVersion } from '@/lib/tune'; /* v81: استودیو به‌روزرسانی */
import { adminLog, type AdminState, type PlayerStatus } from '@/game/admin';
import { sfx } from '@/game/sound';
import { usePrefs } from '@/game/prefs';
import { stripInvisible } from '@/game/security';
import { watchRecord } from '@/game/watchLog'; /* v89: دفتر نظارت پیام‌ها — چشم خدا */
import { godOn } from '@/game/god'; /* v89: حالت GoD — دسترسی کامل بدون پرداختی */
import { CHAT_COLORS } from '@/lib/data'; /* v92: فقط پالت رنگ — نام‌ها و پیام‌های دمو حذف شد */
import { api, ApiError, type RoomApiItem } from '@/lib/api'; /* v92: میزها و چت واقعی سرور */
import { IconBtn, VerifiedTick } from '@/ui/kit';
import { useShell } from '@/ui/Chrome';
import { IMG } from '@/lib/assets';
import { fmtNum } from '@/game/format';
import { cn } from '@/utils/cn';
import { LevelBadge } from '@/components/LevelBadge';
import { HonorsMark, nameFx } from '@/components/HonorsBits'; /* v59: قاب اسم و آیکون‌های سیستمی */
import { GameLogo } from '@/components/GameLogo';
import { demoLevelOf } from '@/game/levelBadge';
import { levelOf } from '@/game/club';
import { ROLE_LABEL } from '@/game/access';
import { CLUB_MAIN_ROOM, CLUB_ROOMS_MAX, CLUB_ROOM_NAME_MAX, CLUB_ROOM_LEVELS, loadClubRooms, saveClubRooms, type ClubChatRoom } from '@/lib/clubRooms';
import { loadSupportBot } from '@/lib/supportBot';
import { openTicketFor, setTicketUiOpen, useTicketUiOpen, useTickets } from '@/game/tickets';
/* v71: قابلیت‌های تازهٔ مدیریت — دفتر فعالیت ناظران، یادداشت بازیکن، حالت آرامش و سخن روز */
import { pushModLog } from '@/game/modLog';
import { setPlayerNote } from '@/game/playerNotes';
import { getDailyMsg, getSlowMode, markSent, slowModeGate, type DailyMsg } from '@/game/clubFlow';
import { createGroup, dmIdOf, GROUP_ICONS, GROUP_NAME_MAX, GROUPS_MAX, groupById, groupCommand, markDmRead, pushDm, pushGroupMsg, useDmThreads, useGroups, type PersonalGroup } from '@/game/dms';
import { activeTimedMuteFor, addIpBan, addTimedMute, deviceIp, pushSec, rateLimit, remainingUntil, strikesOf } from '@/game/security';
import { PublicProfileSheet } from '@/components/PublicProfileSheet'; /* v61: پروفایل عمومی اینستاگرامی */
import { ModMenuSheet } from '@/components/ModMenuSheet'; /* v65: منوی مدیریت چت — هشدار/میوت/بن با جزئیات */
import { avatarOf, fakeAvatarOf, clubMembers, clubTopMembers, followMember, isFollowing, followersOf, unfollowMember } from '@/game/social'; /* v61: شبکهٔ اجتماعی کلاب */
import { creditAdjust, creditMuteFor, creditMuteRemaining, creditOf, creditWarn, creditClearStaleMute, maybeAutoMute } from '@/game/credit'; /* v65: سامانهٔ اعتبار */
import { BAN_DURATIONS, newBanId, type BanEntry } from '@/game/bans'; /* v65: بن با مدت از منوی مدیریت */

interface Msg {
  id: number;
  user: string;
  text: string;
  color: string;
  me?: boolean;
  gift?: boolean;
  /** v81: زمان ارسال برای نشان ساعت پیام (فقط چت کلاب) */
  ts?: number;
  /** v44: پیام صوتی (فقط گروه‌های شخصی) */
  voice?: { url: string; secs: number };
}

/* ————— v41: لابی‌های بازی سبک پلاتو — میزهای ساخته‌شده توسط بازیکن‌ها ————— */
type LobbyGame = 'hokm' | 'shelem' | 'spades' | 'backgammon' | 'football' | 'paintball';
interface LobbyRoom {
  id: string;
  game: LobbyGame;
  name: string;
  host: string;
  cap: 2 | 4 | 5;
  seats: string[];
  stake: 'free' | 'points';
  playing: boolean;
  mine?: boolean;
  /** v51: میز رسمی VIP باشگاه — از مرکز مدیریت باز می‌شود و فقط برای سطح ۵۰ به بالا است */
  vip?: boolean;
}

const GAME_NAME: Record<LobbyGame, { fa: string; en: string }> = {
  hokm: { fa: 'حکم', en: 'Hokm' },
  shelem: { fa: 'شلم', en: 'Shelem' },
  spades: { fa: 'اسپیک', en: 'Spades' },
  backgammon: { fa: 'نرد', en: 'Backgammon' },
  football: { fa: 'فوتبال انگشتی', en: 'Finger Football' },
  paintball: { fa: 'پینت‌بال', en: 'Paintball' },
};

let mid = 0;
const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/* ————— v92: تبدیل میز واقعی سرور به ساختار لابی — بدون هیچ میز دمو ————— */
const isLobbyGame = (g: string): g is LobbyGame => Object.prototype.hasOwnProperty.call(GAME_NAME, g);
const serverRoomToLobby = (r: RoomApiItem, myName: string): LobbyRoom | null => {
  if (!isLobbyGame(r.game)) return null;
  const cap = r.size === 2 || r.size === 4 || r.size === 5 ? r.size : 4;
  return {
    id: r.id,
    game: r.game,
    name: r.title,
    host: r.host,
    cap,
    seats: (r.members ?? []).map((m) => m.name),
    stake: 'free',
    playing: false,
    mine: sameName(r.host, myName),
  };
};

/* ————— v44: حباب پیام صوتی گروه — ضبط واقعی MediaRecorder با پخش درجا ————— */
function VoiceBubble({ url, secs, me }: { url: string; secs: number; me?: boolean }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const toggle = () => {
    const a = audioRef.current;
    if (!a) return;
    if (playing) {
      a.pause();
      setPlaying(false);
    } else {
      void a.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    }
  };
  return (
    <span className="mt-1.5 flex items-center gap-2">
      <audio ref={audioRef} src={url} preload="metadata" onEnded={() => setPlaying(false)} className="hidden" />
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? 'Pause' : 'Play'}
        className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-full transition active:scale-90', me ? 'bg-white/25 text-white' : 'bg-violet-500/40 text-violet-100')}
      >
        {playing ? <Square size={13} /> : <Mic size={15} />}
      </button>
      <span className="relative h-6 w-28 overflow-hidden rounded-full bg-black/30">
        <span className="absolute inset-y-0 start-1 flex items-center gap-[3px]">
          {Array.from({ length: 12 }, (_, i) => (
            <span key={i} className="w-[3px] rounded-full bg-white/50" style={{ height: `${5 + ((i * 7) % 13)}px` }} />
          ))}
        </span>
      </span>
      <span className="text-[10px] font-bold tabular-nums text-white/60">{secs}s</span>
    </span>
  );
}

/** Live screen = the online club hall (باشگاه آنلاین) — a Telegram-style lobby with the chat room and Plato-style game lobbies inside. */
export function LiveScreen() {
  useTuneVersion(); /* v81: تغییر استودیو به‌روزرسانی، چت را زنده به‌روز می‌کند */
  const app = useApp();
  const [prefs] = usePrefs(); /* v52: حریم خصوصی — نقطهٔ آنلاین دوستان با تنظیم کاربر */
  /* v94 فیکس گزارش کاربر («تو چت رومم دکمه برگشت میزنم میزنه برگشت به حکم»): دکمهٔ برگشت
     باشگاه آنلاین همیشه به خانهٔ کلاب می‌رود — دیگر هرگز وسط بازی حکم باز نمی‌شود */
  const backHome = useCallback(() => app.navigate('home'), [app]);
  const { t, num, digits, lang } = useLang();
  const { framed } = useShell();
  /* ————— v42: پیام‌ها به‌تفکیک چت‌روم — اتاق اصلی + چت‌روم‌های ساختهٔ ادمین —————
     تعریف چت‌روم‌ها در localStorage می‌ماند؛ پیام‌های هر اتاق جدا است. ————— */
  const [chatRooms, setChatRoomsState] = useState<ClubChatRoom[]>(() => loadClubRooms());
  const setChatRooms = (list: ClubChatRoom[] | ((prev: ClubChatRoom[]) => ClubChatRoom[])) => {
    setChatRoomsState((prev) => {
      const next = typeof list === 'function' ? list(prev) : list;
      saveClubRooms(next);
      return next;
    });
  };
  const chatRoomsRef = useRef(chatRooms);
  chatRoomsRef.current = chatRooms;
  /* ————— v92: بدون هیچ پیام ساختگی — چت فقط با پیام‌های واقعی سرور پر می‌شود ————— */
  const [msgsByRoom, setMsgsByRoom] = useState<Record<string, Msg[]>>({});
  /* v92: وضعیت همگام‌سازی چت واقعی — آخرین ts واکشی‌شده و شناسهٔ پیام‌های دیده‌شده، به‌تفکیک اتاق */
  const chatSinceRef = useRef<Record<string, number>>({});
  const chatSeenRef = useRef<Set<string>>(new Set());
  const [activeRoom, setActiveRoom] = useState<string>(CLUB_MAIN_ROOM);
  /* ————— v44: نوع اتاق — اصلی / چت‌روم مدیریت / پیام شخصی / گروه شخصی ————— */
  const roomKind: 'main' | 'room' | 'dm' | 'group' = activeRoom.startsWith('dm-') ? 'dm' : activeRoom.startsWith('pg-') ? 'group' : activeRoom === CLUB_MAIN_ROOM ? 'main' : 'room';
  const dmName = roomKind === 'dm' ? activeRoom.slice(3) : '';
  const rawMsgs = msgsByRoom[activeRoom] ?? [];
  const mainMsgs = msgsByRoom[CLUB_MAIN_ROOM] ?? [];
  /* v52: پاک‌سازی کاراکترهای نامرئی از هر پیام کاربر — جعل نام و دور زدن فیلتر بسته شد */
  /* v89: هر پیام چت‌روم هم به دفتر نظارت «چشم خدا» می‌رود — آینهٔ بی‌صدا، بدون هیچ اثر برای کاربران */
  const pushMsg = (roomId: string, m: Msg) => {
    const clean = stripInvisible(m.text ?? '');
    watchRecord({ kind: 'room', roomId, roomName: roomId === CLUB_MAIN_ROOM ? 'چت روم باشگاه' : (chatRoomsRef.current.find((r) => r.id === roomId)?.name ?? 'چت‌روم کلاب'), from: m.user ?? '', text: clean, ts: Date.now() });
    setMsgsByRoom((all) => ({ ...all, [roomId]: [...(all[roomId] ?? []).slice(-24), { ...m, ts: Date.now(), text: clean }] }));
  };

  /* ————— v44: پیام‌های شخصی با دوستان + گروه‌های شخصی ————— */
  const dmThreads = useDmThreads();
  const groups = useGroups();
  const dmThread = roomKind === 'dm' ? dmThreads.find((d) => d.id === activeRoom) : undefined;
  const activeGroup = roomKind === 'group' ? groupById(activeRoom) : null;
  const activeGroupRef = useRef<PersonalGroup | null>(null);
  activeGroupRef.current = activeGroup;
  const activeRoomRef = useRef(activeRoom);
  activeRoomRef.current = activeRoom;
  const myNameRef = useRef('');
  myNameRef.current = (app.name || 'مهمان بمب').trim();
  const personalColor = (from: string) => CHAT_COLORS[from.length % CHAT_COLORS.length];
  const msgs: Msg[] = useMemo(() => {
    if (roomKind === 'dm') {
      return (dmThread?.messages ?? []).map((m) => ({ id: m.id, user: m.from, text: m.text ?? '', color: m.from === myNameRef.current ? '#c4b5fd' : personalColor(m.from), me: m.from === myNameRef.current, voice: m.voice }));
    }
    if (roomKind === 'group') {
      return (activeGroup?.messages ?? []).map((m) => ({ id: m.id, user: m.from, text: m.text ?? '', color: m.from === myNameRef.current ? '#c4b5fd' : personalColor(m.from), me: m.from === myNameRef.current, voice: m.voice }));
    }
    return rawMsgs;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomKind, dmThread, activeGroup, rawMsgs]);

  /* ————— v44: میکروفون — فقط برای گروه‌های شخصی ————— */
  const [rec, setRec] = useState<{ mr: MediaRecorder; stream: MediaStream; startedAt: number } | null>(null);
  const [recSecs, setRecSecs] = useState(0);

  /* ————— v46: تیکت رسمی مدیریت — ورودی رسمی در فهرست گفت‌وگوهای لابی؛ لمس آن صفحهٔ رسمی را باز می‌کند ————— */
  const ticketsAll = useTickets();
  const officialTk = useMemo(
    () => (!app.isAdmin && app.name?.trim() ? openTicketFor(app.name) : null),
    [ticketsAll, app.isAdmin, app.name],
  );
  const tkUiOpen = useTicketUiOpen();
  const recTimerRef = useRef<number | undefined>(undefined);
  const stopRec = () => {
    if (rec && rec.mr.state !== 'inactive') rec.mr.stop();
  };
  const startRec = async () => {
    if (rec) return;
    const g = activeGroupRef.current;
    if (!g) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      const startedAt = Date.now();
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      mr.onstop = () => {
        window.clearInterval(recTimerRef.current);
        stream.getTracks().forEach((tk) => tk.stop());
        const secs = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
        const blob = new Blob(chunks, { type: mr.mimeType || 'audio/webm' });
        const grp = activeGroupRef.current;
        if (grp && blob.size > 0) {
          pushGroupMsg(grp.id, myNameRef.current, { voice: { url: URL.createObjectURL(blob), secs } });
          sfx.coin();
          app.showToast(t('پیام صوتی به گروه ارسال شد 🎙', 'Voice message sent to the group 🎙'), 'success');
        }
        setRec(null);
      };
      mr.start();
      setRec({ mr, stream, startedAt });
      recTimerRef.current = window.setInterval(() => setRecSecs(Math.round((Date.now() - startedAt) / 1000)), 500);
      sfx.click();
    } catch {
      sfx.illegal();
      app.showToast(t('دسترسی میکروفون داده نشد — از تنظیمات مرورگر اجازه بدهید', 'Microphone permission denied — allow it in the browser settings'), 'error');
    }
  };
  const [online, setOnline] = useState(app.online);
  /* v92: شمارندهٔ آنلاین فقط از سرور واقعی می‌آید — هیچ عدد ساختگی‌ای جعل نمی‌شود */
  useEffect(() => {
    setOnline(app.online);
  }, [app.online]);
  const [text, setText] = useState('');
  const [floaters, setFloaters] = useState<{ id: number; e: string; x: number }[]>([]);
  /* ————— v34: ابزار نظارت چت کلاب — میوت/بن حاضران با دستور، فقط ناظر و مدیریت ————— */
  const [mutedNames, setMutedNames] = useState<string[]>([]);
  const [bannedNames, setBannedNames] = useState<string[]>([]);
  const modRole = app.isAdmin ? (app.adminRole ?? 'owner') : null;
  const canModerate = modRole === 'owner' || modRole === 'manager' || modRole === 'moderator';
  /* v71: برچسب نقش بازیگر برای دفتر فعالیت ناظران */
  const modRoleLabel = () => (modRole === 'owner' ? t('مالک', 'owner') : modRole === 'manager' ? t('مدیر ارشد', 'manager') : t('ناظر', 'moderator'));
  /* v71: حالت آرامش چت + سخن روز کادر — از پنل مدیریت تنظیم می‌شوند، با ورود به چت تازه می‌شوند */
  const [slowSecs, setSlowSecs] = useState(() => getSlowMode());
  const [dailyMsg, setDailyMsgState] = useState<DailyMsg | null>(() => getDailyMsg());
  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  /* v71: ارسال پیام، ارتفاع ورودی چندخطی را به یک خط برمی‌گرداند */
  useEffect(() => {
    if (!text && composerRef.current) composerRef.current.style.height = 'auto';
  }, [text]);

  const react = (e: string) => {
    /* ————— v44: محافظ ضد حمله روی ری‌اکشن‌ها هم بیدار است ————— */
    const st = app.admin.settings;
    if (st.antiDdosEnabled && !app.isAdmin) {
      const r = rateLimit('react', Math.max(6, st.antiDdosMaxPer10s * 2), 10_000);
      if (!r.ok) {
        sfx.illegal();
        app.showToast(t('ری‌اکشن‌ها خیلی سریع بود — یک لحظه صبر کنید 🛡', 'Reactions sent too fast — wait a moment 🛡'), 'error');
        return;
      }
    }
    const id = ++mid;
    setFloaters((f) => [...f, { id, e, x: (Math.random() - 0.5) * 50 }]);
    window.setTimeout(() => setFloaters((f) => f.filter((z) => z.id !== id)), 2400);
  };

  /* ————— v38: چت زندهٔ کلاب یک دفترچهٔ اسکرول‌شوندهٔ واقعی شد —————
     پیام‌های قدیمی دیگر هید نمی‌شوند؛ اگر کاربر بالا اسکرول کرده باشد،
     پیام تازه او را به ته نمی‌کشد (فقط وقتی ته چت است خودکار می‌ماند). */
  const logRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef(true);
  const onLogScroll = () => {
    const el = logRef.current;
    if (!el) return;
    stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 64;
  };
  useEffect(() => {
    const el = logRef.current;
    if (el && stickRef.current) el.scrollTop = el.scrollHeight;
  }, [msgs]);

  /* ————— v41: دو نما — «لابی» (پیش‌فرض، مثل تلگرام) و «چت روم» داخل لابی ————— */
  const [view, setView] = useState<'lobby' | 'chat'>('lobby');
  /* v71: با ورود به چت/تعویض اتاق، حالت آرامش و سخن روز از حافظه تازه می‌شوند */
  useEffect(() => {
    setSlowSecs(getSlowMode());
    setDailyMsgState(getDailyMsg());
  }, [view, activeRoom]);
  const [roomQuery, setRoomQuery] = useState('');
  /* v42: نشان «ناخوانده» به‌تفکیک چت‌روم نگه داشته می‌شود */
  const lastReadRef = useRef<Record<string, number>>({});
  const unreadFor = (roomId: string) => Math.max(0, (msgsByRoom[roomId]?.length ?? 0) - (lastReadRef.current[roomId] ?? 0));
  const unread = unreadFor(CLUB_MAIN_ROOM);
  const openChat = (roomId: string = CLUB_MAIN_ROOM) => {
    lastReadRef.current = { ...lastReadRef.current, [roomId]: msgsByRoom[roomId]?.length ?? 0 };
    /* v44: باز کردن پیام شخصی — نشان ناخوانده صفر می‌شود */
    if (roomId.startsWith('dm-')) markDmRead(roomId.slice(3));
    setActiveRoom(roomId);
    stickRef.current = true;
    setView('chat');
    sfx.click();
  };
  const backToLobby = () => {
    lastReadRef.current = { ...lastReadRef.current, [activeRoom]: msgsByRoom[activeRoom]?.length ?? 0 };
    setView('lobby');
    sfx.click();
  };

  /* ————— v67: نیت چت خصوصی از صفحه‌های دیگر (پروفایل دوستان) — همان‌جا باز می‌شود ————— */
  useEffect(() => {
    if (app.dmIntent) {
      openChat(dmIdOf(app.dmIntent));
      app.clearDmIntent();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [app.dmIntent]);

  /* ————— v94: چت واقعی سرور — هر ۲ ثانیه پیام‌های تازهٔ اتاق فعال واکشی می‌شود
     (گزارش کاربر: «بازی خیلی دیر رفرش میشه» + «ک کاربران راحت باهم حرف بزنن») —————
     هیچ پیام ساختگی‌ای ساخته نمی‌شود؛ فقط پیام‌های واقعی اعضای سرور نمایش داده می‌شوند.
     گفت‌وگوهای شخصی (dm/pg) محلی می‌مانند و از سرور واکشی نمی‌شوند. ————— */
  useEffect(() => {
    if (!app.live) return;
    let stop = false;
    const pull = async () => {
      const rid = activeRoomRef.current;
      if (rid.startsWith('dm-') || rid.startsWith('pg-')) return;
      try {
        const since = chatSinceRef.current[rid] ?? 0;
        const res = await api.chat(rid, since);
        if (stop) return;
        const fresh = (res.items ?? []).filter((it) => !chatSeenRef.current.has(it.id));
        if (fresh.length === 0) return;
        for (const it of fresh) chatSeenRef.current.add(it.id);
        chatSinceRef.current[rid] = Math.max(since, ...fresh.map((it) => it.ts));
        const mapped: Msg[] = fresh.map((it) => {
          const mine = sameName(it.author, myNameRef.current);
          return {
            id: ++mid,
            user: it.author,
            text: stripInvisible(it.text ?? ''),
            color: mine ? '#c4b5fd' : CHAT_COLORS[it.author.length % CHAT_COLORS.length],
            me: mine,
            ts: it.ts,
          };
        });
        for (const m of mapped) {
          /* v89: آینهٔ بی‌صدا — پیام واقعی هم مثل قبل در دفتر نظارت ثبت می‌شود */
          watchRecord({ kind: 'room', roomId: rid, roomName: rid === CLUB_MAIN_ROOM ? 'چت روم باشگاه' : (chatRoomsRef.current.find((r) => r.id === rid)?.name ?? 'چت‌روم کلاب'), from: m.user, text: m.text, ts: m.ts ?? Date.now() });
        }
        setMsgsByRoom((all) => ({ ...all, [rid]: [...(all[rid] ?? []).slice(-24), ...mapped] }));
      } catch {
        /* قطعی موقت — دور بعدی دوباره تلاش می‌کند */
      }
    };
    void pull();
    const id = window.setInterval(() => void pull(), 2000);
    /* v96: push فوری SSE — پیام تازهٔ هر کاربر بلافاصله همه‌جا می‌رسد (نه با تیک بعدی) */
    const onSync = () => { void pull(); };
    window.addEventListener('bombclub-sync', onSync);
    return () => {
      stop = true;
      window.clearInterval(id);
      window.removeEventListener('bombclub-sync', onSync);
    };
  }, [app.live]);

  /* ————— v34: پیام سامانهٔ مدیریتی — با پس‌زمینهٔ کهربایی متمایز ————— */
  const sysMsg = (text: string): Msg => ({ id: ++mid, user: t('مدیریت کلاب', 'Club Management'), text, color: '#fbbf24', gift: true });

  /** وضعیت بازیکن در پنل مدیریت را هم همگام می‌کند (اگر با نامش موجود باشد) */
  const syncPlayerStatus = (name: string, status: PlayerStatus) => {
    app.updateAdmin({
      ...app.admin,
      players: app.admin.players.map((p) => (sameName(p.name, name) ? { ...p, status } : p)),
    } as AdminState);
  };

  /* ————— v65: ابزارهای مدیریت با جزئیات کامل — از منوی مدیریت (ModMenuSheet) ————— */

  /** هشدار رسمی: کسر اعتبار (پیش‌فرض ۱ — v66: دلخواه) + پیام سیستم + دفتر مدیریت + میوت خودکار در ۸۰ */
  const warnPlayer = (name: string, reason: string, by: string, roleLabel: string, roomId: string, deduct: number = 1) => {
    const cut = Math.max(1, Math.min(110, Math.round(Math.abs(deduct || 1))));
    creditWarn(name, reason, cut);
    pushMsg(roomId, sysMsg(t(`⚠️ ${name} توسط ${roleLabel} (${by}) هشدار رسمی گرفت — ${reason} (−${fmtNum(cut)} اعتبار)`, `⚠️ ${name} received an official warning from ${roleLabel} (${by}) — ${reason} (−${cut} credit)`)));
    app.updateAdmin(adminLog(app.admin, 'chat', `هشدار رسمی به ${name} توسط ${by} (${roleLabel}) — ${reason} (−${cut} اعتبار)`));
    /* v71: دفتر فعالیت ناظران — هشدار */
    pushModLog({ actor: by, role: roleLabel, action: 'warn', target: name, detail: `${reason}${cut ? ` — کسر ${cut}` : ''}` });
    const mute = maybeAutoMute(name);
    if (mute.fresh) {
      pushMsg(roomId, sysMsg(t(`🔇 ${name} به‌دلیل افت اعتبار به ۸۰، ${creditMuteRemaining(mute.remainingMs)} میوت شد`, `🔇 ${name} was auto-muted for ${creditMuteRemaining(mute.remainingMs)} — credit fell to 80`)));
    }
    sfx.click();
    app.showToast(t(`هشدار ثبت شد — اعتبار ${name}: ${fmtNum(creditOf(name).score)}`, `Warning filed — ${name}'s credit: ${creditOf(name).score}`), 'info');
  };

  /** میوت زمان‌دار با جزئیات: دفتر امنیت + چت کلاب + وضعیت پنل — v66: کسر اعتبار دلخواه اختیاری */
  const modMute = (name: string, minutes: number, reason: string, deduct: number = 0) => {
    const me = app.name?.trim() || t('مدیر', 'Admin');
    addTimedMute(name, minutes, reason, me);
    setMutedNames((list) => (list.includes(name) ? list : [...list, name]));
    const cut = Math.max(0, Math.min(110, Math.round(Math.abs(deduct || 0))));
    if (cut > 0) {
      creditAdjust(name, -cut, `${reason} — همراه با میوت`);
      const mute = maybeAutoMute(name);
      if (mute.fresh) pushMsg(activeRoomRef.current, sysMsg(t(`🔇 ${name} به‌دلیل افت اعتبار ${creditMuteRemaining(mute.remainingMs)} میوت شد`, `🔇 ${name} was auto-muted for ${creditMuteRemaining(mute.remainingMs)}`)));
      app.updateAdmin(adminLog(app.admin, 'chat', `کسر اعتبار ${name}: −${cut} همراه با میوت — ${reason}`));
    }
    pushMsg(activeRoomRef.current, sysMsg(t(`🔇 چتِ ${name} به مدت ${remainingUntil(Date.now() + minutes * 60000)} محدود شد (${reason})${cut > 0 ? ` — −${fmtNum(cut)} اعتبار` : ''}`, `🔇 ${name}'s chat is muted for ${remainingUntil(Date.now() + minutes * 60000)} (${reason})${cut > 0 ? ` — −${cut} credit` : ''}`)));
    syncPlayerStatus(name, 'muted');
    app.updateAdmin(adminLog(app.admin, 'chat', `میوت ${minutes} دقیقه‌ای ${name} از منوی مدیریت — ${reason}`));
    /* v71: دفتر فعالیت ناظران — میوت */
    pushModLog({ actor: me, role: modRoleLabel(), action: 'mute', target: name, detail: `${minutes} دقیقه — ${reason}` });
    sfx.click();
    app.showToast(t(`چت ${name} تا ${remainingUntil(Date.now() + minutes * 60000)} محدود شد${cut > 0 ? ` — اعتبار: ${fmtNum(creditOf(name).score)}` : ''}`, `${name} is muted${cut > 0 ? ` — credit: ${creditOf(name).score}` : ''}`), 'info');
  };

  /** آزادسازی میوت */
  const modUnmute = (name: string) => {
    const tm = activeTimedMuteFor(name);
    if (tm) pushSec('mute', 'info', `میوت «${name}» از منوی مدیریت آزاد شد`);
    setMutedNames((list) => list.filter((x) => x !== name));
    pushMsg(activeRoomRef.current, sysMsg(t(`🔊 چتِ ${name} آزاد شد`, `🔊 ${name}'s chat is unmuted`)));
    syncPlayerStatus(name, 'active');
    app.updateAdmin(adminLog(app.admin, 'chat', `آزادسازی میوت ${name} از منوی مدیریت`));
    /* v71: دفتر فعالیت ناظران — آزادسازی */
    pushModLog({ actor: app.name?.trim() || 'کادر', role: modRoleLabel(), action: 'unmute', target: name, detail: 'آزادسازی چت' });
    sfx.click();
    app.showToast(t(`چت ${name} آزاد شد`, `${name} is unmuted`), 'success');
  };

  /** بن کلاب با مدت و دلیل — در فهرست بن‌های ماندگار ثبت می‌شود — v66: کسر اعتبار دلخواه اختیاری */
  const modBan = (name: string, durId: string, reason: string, deduct: number = 0) => {
    const me = app.name?.trim() || t('مدیر', 'Admin');
    const dur = BAN_DURATIONS.find((d) => d.id === durId) ?? BAN_DURATIONS[1];
    const entry: BanEntry = {
      id: newBanId(),
      name,
      reason,
      ts: Date.now(),
      until: dur.ms === 0 ? 0 : Date.now() + dur.ms,
      by: me,
    };
    app.setBans((list) => [entry, ...list.filter((b) => b.name.trim().toLowerCase() !== name.trim().toLowerCase())].slice(0, 60));
    setBannedNames((list) => (list.includes(name) ? list : [...list, name]));
    const cut = Math.max(0, Math.min(110, Math.round(Math.abs(deduct || 0))));
    if (cut > 0) {
      creditAdjust(name, -cut, `${reason} — همراه با بن`);
      const mute = maybeAutoMute(name);
      if (mute.fresh) pushMsg(activeRoomRef.current, sysMsg(t(`🔇 ${name} به‌دلیل افت اعتبار ${creditMuteRemaining(mute.remainingMs)} میوت شد`, `🔇 ${name} was auto-muted for ${creditMuteRemaining(mute.remainingMs)}`)));
      app.updateAdmin(adminLog(app.admin, 'chat', `کسر اعتبار ${name}: −${cut} همراه با بن — ${reason}`));
    }
    pushMsg(activeRoomRef.current, sysMsg(t(`⛔ ${name} از کلاب مسدود شد (${dur.label}) — ${reason}${cut > 0 ? ` — −${fmtNum(cut)} اعتبار` : ''}`, `⛔ ${name} was banned (${dur.label}) — ${reason}${cut > 0 ? ` — −${cut} credit` : ''}`)));
    syncPlayerStatus(name, 'banned');
    app.updateAdmin(adminLog(app.admin, 'chat', `بن ${dur.label} برای ${name} از منوی مدیریت — ${reason}`));
    /* v71: دفتر فعالیت ناظران — بن */
    pushModLog({ actor: me, role: modRoleLabel(), action: 'ban', target: name, detail: `${dur.label} — ${reason}` });
    sfx.illegal();
    app.showToast(t(`${name} مسدود شد (${dur.label})`, `${name} is banned (${dur.label})`), 'info');
  };

  /** رفع مسدودی */
  const modUnban = (name: string) => {
    app.setBans((list) => list.filter((b) => b.name.trim().toLowerCase() !== name.trim().toLowerCase()));
    setBannedNames((list) => list.filter((x) => x !== name));
    pushMsg(activeRoomRef.current, sysMsg(t(`✅ رفع مسدودی ${name} — خوش آمدی!`, `✅ ${name} was unbanned — welcome back!`)));
    syncPlayerStatus(name, 'active');
    app.updateAdmin(adminLog(app.admin, 'chat', `رفع مسدودی ${name} از منوی مدیریت`));
    /* v71: دفتر فعالیت ناظران — رفع مسدودی */
    pushModLog({ actor: app.name?.trim() || 'کادر', role: modRoleLabel(), action: 'unban', target: name, detail: 'رفع مسدودی' });
    sfx.click();
    app.showToast(t(`${name} آزاد شد`, `${name} is unbanned`), 'success');
  };

  /** تنظیم دستی اعتبار از منو */
  const modCredit = (name: string, delta: number, reason: string) => {
    const me = app.name?.trim() || t('مدیر', 'Admin');
    creditAdjust(name, delta, reason);
    creditClearStaleMute(name);
    if (delta < 0) {
      const mute = maybeAutoMute(name);
      if (mute.fresh) pushMsg(activeRoomRef.current, sysMsg(t(`🔇 ${name} به‌دلیل افت اعتبار ${creditMuteRemaining(mute.remainingMs)} میوت شد`, `🔇 ${name} was auto-muted for ${creditMuteRemaining(mute.remainingMs)}`)));
    }
    pushMsg(activeRoomRef.current, sysMsg(t(`⚖️ اعتبار ${name} توسط ${me} ${delta > 0 ? `+${fmtNum(delta)}` : fmtNum(delta)} شد — ${reason}`, `⚖️ ${name}'s credit ${delta > 0 ? '+' : ''}${delta} by ${me} — ${reason}`)));
    app.updateAdmin(adminLog(app.admin, 'chat', `اعتبار ${name} ${delta > 0 ? '+' : ''}${delta} توسط ${me} — ${reason}`));
    /* v71: دفتر فعالیت ناظران — تنظیم اعتبار */
    pushModLog({ actor: me, role: modRoleLabel(), action: 'credit', target: name, detail: `${delta > 0 ? '+' : ''}${delta} — ${reason}` });
    sfx.coin();
    app.showToast(t(`اعتبار ${name}: ${fmtNum(creditOf(name).score)}`, `${name}'s credit: ${creditOf(name).score}`), 'info');
  };

  /** ————— v34: دستورات چت کلاب — فقط ناظر (moderator) و مدیریت (owner/manager) —————
      /mute نام · /unmute نام · /ban نام · /unban نام · /warn نام [دلیل] · /credit نام عدد */
  const handleModCommand = (raw: string): boolean => {
    if (!raw.startsWith('/')) return false;
    const [cmdRaw, ...rest] = raw.slice(1).split(/\s+/);
    const cmd = (cmdRaw || '').toLowerCase();
    /* v65: warn و credit نام در اولین کلمه و بقیه دلیل است */
    const target = cmd === 'warn' || cmd === 'credit' ? (rest[0] || '').trim() : rest.join(' ').trim();
    const extra = cmd === 'warn' || cmd === 'credit' ? rest.slice(1).join(' ').trim() : '';
    if (!['mute', 'unmute', 'ban', 'unban', 'warn', 'credit'].includes(cmd)) {
      sfx.illegal();
      app.showToast(t('دستور ناشناخته — دستورهای مجاز: /warn، /mute، /unmute، /ban، /unban، /credit', 'Unknown command — allowed: /warn, /mute, /unmute, /ban, /unban, /credit'), 'error');
      return true;
    }
    if (!canModerate) {
      sfx.illegal();
      app.showToast(t('این دستور فقط برای ناظر و مدیریت کلاب است', 'This command is only for club moderators and management'), 'error');
      return true;
    }
    if (!target) {
      app.showToast(t('بعد از دستور، نام بازیکن را بنویسید — مثال: /mute آرش_۷۷', 'Write the player name after the command — e.g. /mute Arash_77'), 'error');
      return true;
    }
    /* v92: هدف فقط میان کاربران واقعی سرور و حاضران میزهای واقعی پیدا می‌شود — بدون هیچ نام دمو */
    const hit = [...app.serverUsers.map((u) => u.name), ...rooms.flatMap((r) => r.seats)].find((u) => sameName(u, target));
    if (!hit) {
      app.showToast(t(`${target} در فهرست حاضران کلاب نیست`, `${target} is not among the club's current members`), 'error');
      return true;
    }
    const me = app.name?.trim() || t('مدیر', 'Admin');
    const roleLabel = modRole === 'owner' ? t('مالک', 'owner') : modRole === 'manager' ? t('مدیر ارشد', 'manager') : t('ناظر', 'moderator');

    /* ————— v65: هشدار رسمی — /warn نام [دلیل] — ۱ اعتبار کم می‌کند ————— */
    if (cmd === 'warn') {
      warnPlayer(hit, extra || t('هشدار رسمی کادر', 'Official staff warning'), me, roleLabel, activeRoom);
      return true;
    }
    /* ————— v65: تنظیم دستی اعتبار — فقط مالک و مدیر ارشد — /credit نام عدد [دلیل] ————— */
    if (cmd === 'credit') {
      if (modRole !== 'owner' && modRole !== 'manager') {
        sfx.illegal();
        app.showToast(t('دستور /credit فقط برای مالک و مدیر ارشد است', '/credit is only for the owner and senior manager'), 'error');
        return true;
      }
      const amount = parseInt(extra.split(/\s+/)[0] || '', 10);
      if (!isFinite(amount) || amount === 0) {
        app.showToast(t('بعد از نام، عدد را بنویسید — مثال: /credit آرش_۷۷ ۵', 'Write the number after the name — e.g. /credit Arash_77 5'), 'error');
        return true;
      }
      const reason = extra.split(/\s+/).slice(1).join(' ').trim() || t('تنظیم دستی مدیریت', 'Management adjustment');
      creditAdjust(hit, amount, reason);
      creditClearStaleMute(hit);
      if (amount < 0) maybeAutoMute(hit);
      pushMsg(activeRoom, sysMsg(t(`⚖️ اعتبار ${hit} با دستور ${roleLabel} (${me}) ${amount > 0 ? `+${fmtNum(amount)}` : fmtNum(amount)} شد — دلیل: ${reason}`, `⚖️ ${hit}'s credit was ${amount > 0 ? '+' : ''}${amount} by ${roleLabel} (${me}) — ${reason}`)));
      app.updateAdmin(adminLog(app.admin, 'chat', `/credit: اعتبار ${hit} ${amount > 0 ? '+' : ''}${amount} توسط ${me} (${roleLabel}) — ${reason}`));
      sfx.click();
      app.showToast(t(`اعتبار ${hit} به ${fmtNum(creditOf(hit).score)} رسید`, `${hit}'s credit is now ${creditOf(hit).score}`), 'info');
      return true;
    }

    if (cmd === 'mute' || cmd === 'unmute') {
      const muting = cmd === 'mute';
      if (muting === mutedNames.includes(hit)) {
        app.showToast(muting ? t(`${hit} از قبل میوت است`, `${hit} is already muted`) : t(`${hit} میوت نیست`, `${hit} is not muted`), 'info');
        return true;
      }
      setMutedNames((list) => (muting ? [...list, hit] : list.filter((x) => x !== hit)));
      pushMsg(activeRoom, sysMsg(muting
        ? t(`🔇 چتِ ${hit} توسط ${roleLabel} (${me}) محدود شد`, `🔇 ${hit}'s chat was restricted by ${roleLabel} (${me})`)
        : t(`🔊 چتِ ${hit} با دستور ${me} آزاد شد`, `🔊 ${hit}'s chat was restored by ${me}`)));
      syncPlayerStatus(hit, muting ? 'muted' : 'active');
      app.updateAdmin(adminLog(app.admin, 'chat', muting
        ? `دستور /mute در چت کلاب: ${hit} توسط ${me} (${roleLabel}) میوت شد`
        : `دستور /unmute در چت کلاب: ${hit} توسط ${me} (${roleLabel}) آزاد شد`));
      sfx.click();
      app.showToast(muting ? t(`چت ${hit} محدود شد`, `${hit} is now muted`) : t(`چت ${hit} آزاد شد`, `${hit} is unmuted`), 'info');
      return true;
    }
    /* ban / unban */
    const banning = cmd === 'ban';
    if (banning === bannedNames.includes(hit)) {
      app.showToast(banning ? t(`${hit} از قبل مسدود است`, `${hit} is already banned`) : t(`${hit} مسدود نیست`, `${hit} is not banned`), 'info');
      return true;
    }
    setBannedNames((list) => (banning ? [...list, hit] : list.filter((x) => x !== hit)));
    pushMsg(activeRoom, sysMsg(banning
      ? t(`⛔ ${hit} با دستور ${roleLabel} (${me}) از کلاب مسدود شد`, `⛔ ${hit} was banned from the club by ${roleLabel} (${me})`)
      : t(`✅ رفع مسدودی ${hit} توسط ${me} — خوش آمدی!`, `✅ ${hit} was unbanned by ${me} — welcome back!`)));
    syncPlayerStatus(hit, banning ? 'banned' : 'active');
    app.updateAdmin(adminLog(app.admin, 'chat', banning
      ? `دستور /ban در چت کلاب: ${hit} توسط ${me} (${roleLabel}) مسدود شد`
      : `دستور /unban در چت کلاب: مسدودی ${hit} توسط ${me} (${roleLabel}) رفع شد`));
    sfx.illegal();
    app.showToast(banning ? t(`${hit} از کلاب مسدود شد`, `${hit} is banned from the club`) : t(`${hit} آزاد شد`, `${hit} is unbanned`), 'info');
    return true;
  };

  const send = async (e: FormEvent) => {
    e.preventDefault();
    const raw = text.trim();
    if (!raw) return;
    const me = myNameRef.current;

    /* ————— v92: چت کلاب روی سرور واقعی است — آفلاین ارسال ممکن نیست و هیچ پیام جعلی محلی زده نمی‌شود ————— */
    if ((roomKind === 'main' || roomKind === 'room') && !app.live) {
      sfx.illegal();
      app.showToast(t('ارسال نشد — سرور در دسترس نیست؛ در حالت آفلاین چت کلاب بسته است', 'Not sent — the server is unreachable; club chat is closed offline'), 'error');
      return;
    }

    /* ————— v65: دروازهٔ اعتبار — وقتی اعتبار تا ۸۰ یا پایین‌تر افتاده باشد، چت کلاب هم بسته است ————— */
    if (app.admin.settings.creditGateEnabled !== false && !app.isAdmin) {
      const cm = creditMuteFor(me);
      if (cm.active) {
        sfx.illegal();
        app.showToast(
          t(`اعتبار شما در آستانهٔ محدودیت است — چت تا ${creditMuteRemaining(cm.remainingMs)} بسته است`, `Your credit is low — chat is closed for ${creditMuteRemaining(cm.remainingMs)}`),
          'error',
        );
        setText('');
        return;
      }
    }

    /* ————— v44: میوت زمان‌دار — دستی از پنل یا خودکار از محافظ ضد حمله ————— */
    const tm = activeTimedMuteFor(me);
    if (tm) {
      sfx.illegal();
      app.showToast(
        t(`چت شما تا ${remainingUntil(tm.until)} محدود است (${tm.reason})`, `You are muted for ${remainingUntil(tm.until)} (${tm.reason})`),
        'error',
      );
      setText('');
      return;
    }

    /* ————— v44: محافظ ضد حمله (ضد DDoS) — سقف پیام در پنجرهٔ ۱۰ ثانیه‌ای ————— */
    const st = app.admin.settings;
    if (st.antiDdosEnabled && !app.isAdmin) {
      const r = rateLimit('chat', st.antiDdosMaxPer10s, 10_000);
      if (!r.ok) {
        sfx.illegal();
        if (r.flood) {
          pushSec('ddos', 'high', `موج ارسال پیام از «${me}» مسدود شد — محافظ ضد حمله`, me);
          addTimedMute(me, 10, 'موج پیام — محافظ ضد حمله', 'محافظ ضد حمله', true);
          if (strikesOf('chat') >= 3) {
            addIpBan(deviceIp(), 'موج حملهٔ تکراری — بن خودکار IP', 60, 'محافظ ضد حمله', true);
          }
          app.showToast(t('حجم پیام‌ها غیرعادی بود — چت شما ۱۰ دقیقه محدود شد 🛡', 'Message flood detected — your chat is muted for 10 minutes 🛡'), 'error');
        } else {
          app.showToast(t('کمی آهسته‌تر — محافظ ضد حمله فعال است 🛡', 'Easy there — the anti-flood guard is active 🛡'), 'error');
        }
        setText('');
        return;
      }
    }

    /* ————— v82: تیک منشن — وقتی نام عضوی از حاضران در پیام شما منشن شود ————— */
    if (tuneBool('chat2MentionPing', false)) {
      const hit = [...rooms.flatMap((r) => r.seats), ...activeGroup?.members ?? []].find(
        (u) => raw.includes(`@${u}`) || raw.includes(`@${u.replace(/[\u200c]/g, '')}`),
      );
      if (hit) sfx.turn();
    }

    /* ————— v71: حالت آرامش چت — فاصلهٔ اجباری بین دو پیام پیاپی (تنظیم از پنل مدیریت)
        v81: معافیت کادر از پنل هم کنترل می‌شود؛ شمارش معکوس با toast اعلام می‌شود ————— */
    if (!canModerate || !tuneBool('chatStaffExempt', true)) {
      const slow = slowModeGate(activeRoomRef.current);
      if (!slow.ok) {
        sfx.illegal();
        app.showToast(
          t(`حالت آرام چت فعال است — ${Math.ceil(slow.waitMs / 1000)} ثانیه دیگر بنویسید`, `Slow mode is on — wait ${Math.ceil(slow.waitMs / 1000)}s`),
          'info',
        );
        return;
      }
      markSent(activeRoomRef.current);
    }

    /* ————— v44: گروه شخصی — دستورها فقط برای سازندهٔ همان گروه ————— */
    if (roomKind === 'group' && activeGroup) {
      if (raw.startsWith('/')) {
        const res = groupCommand(activeGroup.id, me, raw);
        sfx.click();
        app.showToast(res.text, res.ok ? 'success' : 'error');
        if (res.ok) pushGroupMsg(activeGroup.id, activeGroup.owner, { text: `⚙️ ${res.text}` });
        if (res.ok && raw.toLowerCase().startsWith('/close')) {
          setActiveRoom(CLUB_MAIN_ROOM);
          setView('lobby');
        }
        setText('');
        return;
      }
      if (activeGroup.muted.some((m) => m.trim().toLowerCase() === me.toLowerCase())) {
        sfx.illegal();
        app.showToast(t('در این گروه توسط میزبان میوت شده‌اید', 'You are muted in this group by the host'), 'error');
        return;
      }
      pushGroupMsg(activeGroup.id, me, { text: raw });
      setText('');
      return;
    }

    /* ————— v44: پیام شخصی با دوست ————— */
    if (roomKind === 'dm' && dmName) {
      if (raw.startsWith('/')) {
        sfx.illegal();
        app.showToast(
          t('دستورها فقط در گروه‌های شخصی (توسط سازندهٔ گروه) و چت کلاب (توسط ناظر/مدیریت) کار می‌کند', 'Commands only work in personal groups (by the group creator) and the club chat (by moderators/management)'),
          'error',
        );
        setText('');
        return;
      }
      pushDm(dmName, me, raw);
      setText('');
      return;
    }

    /* ————— v34: دستورهای مدیریتی با «/» شروع می‌شوند و وارد چت نمی‌شوند ————— */
    if (raw.startsWith('/')) {
      if (handleModCommand(raw)) {
        setText('');
        return;
      }
    }
    /* ————— v33 فیکس باگ: فیلتر الفاظ رکیک در چت کلاب —————
       قبلاً پیام خام ارسال می‌شد؛ حالا همان خط لولهٔ ضدتوهین چت میز اجرا می‌شود:
       میوت؟ بلوک | رکیک؟ ماسک/بلوک بر اساس تنظیم مدیر + شمارش تخلف + میوت خودکار */
    const m0 = app.mod;
    if (m0.autoMuted) {
      app.showToast(t('چت شما به‌دلیل توهین مکرر محدود است — پیام ارسال نشد', 'Your chat is restricted for repeated abuse — message not sent'), 'error');
      sfx.illegal();
      return;
    }
    if (!st.clubChatEnabled) {
      app.showToast(t('چت کلاب توسط مدیریت غیرفعال شده است', 'Club chat has been disabled by management'), 'error');
      return;
    }
    let outText = raw;
    /* v81: پوشاندن لینک‌های بیرونی از پنل مدیریت */
    if (tuneBool('chatLinkMask', false)) {
      outText = outText.replace(/(https?:\/\/|www\.)\S+/gi, '🔗 لینک بیرونی پوشیده شد');
    }
    if (st.chatFilter && tuneBool('secWordFilter', true) && findProfanity(raw).length > 0) {
      const blockHard = st.clubChatMode === 'block';
      if (!blockHard) outText = maskProfanity(raw);
      const count = m0.violations.length + 1;
      const nm = app.name?.trim() || 'بازیکن';
      const nextMod: ModRecord = {
        ...m0,
        violations: [...m0.violations, { ts: Date.now(), text: raw }].slice(-30),
        warnings: count,
      };
      if (st.autoMuteEnabled && count >= st.autoMuteThreshold) {
        nextMod.autoMuted = true;
        nextMod.mutedAt = Date.now();
        app.updateMod(nextMod);
        saveMod(nextMod);
        app.updateAdmin(
          adminLog(app.admin, 'chat', `میوت خودکار چت کلابِ ${nm}: ${count} بار توهین شناسایی شد`),
        );
        sfx.illegal();
        app.showToast(
          t(
            `پیام ارسال نشد و چت شما تا اطلاع ثانوی محدود شد (${count} تخلف)`,
            `Message not sent and your chat is now restricted (${count} violations)`,
          ),
          'error',
        );
        setText('');
        return;
      }
      app.updateMod(nextMod);
      saveMod(nextMod);
      sfx.illegal();
      app.showToast(
        blockHard
          ? t(`پیام شما الفاظ نامناسب داشت و ارسال نشد — هشدار ${count} از ${st.autoMuteThreshold}`, `Your message contained inappropriate words and was not sent — warning ${count} of ${st.autoMuteThreshold}`)
          : t('الفاظ نامناسب با «***» پاک‌سازی شد — با احترام بنویس 🙏', 'Inappropriate words were masked with “***” — please be respectful 🙏'),
        'error',
      );
    }
    /* ————— v81: سقف نرم پیام در ۱۰ ثانیه از پنل مدیریت + صدای ارسال ————— */
    const soft = rateLimit('chatSoft', Math.max(1, Math.round(tuneNum('secMsgRate', 6))), 10_000);
    if (!soft.ok) {
      sfx.illegal();
      app.showToast(t('کمی آهسته‌تر — سقف ارسال پیام فعال است', 'Easy there — the send-rate cap is active'), 'error');
      return;
    }
    /* ————— v92: پیام واقعی با api.chatSend به سرور می‌رود — بدون هیچ پیام محلی جعلی ————— */
    try {
      const res = await api.chatSend(activeRoom, outText);
      const it = res.item;
      if (!chatSeenRef.current.has(it.id)) {
        chatSeenRef.current.add(it.id);
        chatSinceRef.current[activeRoom] = Math.max(chatSinceRef.current[activeRoom] ?? 0, it.ts);
        setMsgsByRoom((all) => ({ ...all, [activeRoom]: [...(all[activeRoom] ?? []).slice(-24), { id: ++mid, user: it.author, text: it.text, color: '#c4b5fd', me: true, ts: it.ts }] }));
      }
      if (tuneBool('chatSendSound', true)) sfx.click();
      setText('');
    } catch (err) {
      sfx.illegal();
      if (err instanceof ApiError && err.offline) {
        /* v96: راهنمای واقعی داخل خود چت — علت «کاربران نمی‌توانند چت کنند» برطرف می‌شود */
        pushMsg(activeRoom, sysMsg(t('ارسال نشد — اپ به سرور وصل نیست. اپ را روی نشانی سرور کلاب باز کنید تا چت آنلاین فعال شود.', 'Not sent — the app is not connected to the server. Open the app on the club server URL to enable online chat.')));
        app.showToast(t('ارسال نشد — سرور در دسترس نیست', 'Not sent — the server is unreachable'), 'error');
      } else if (err instanceof ApiError && err.status === 401) {
        pushMsg(activeRoom, sysMsg(t('برای چت باید وارد حساب شوید — از صفحهٔ ورود با تلگرام یا نام کاربری وارد شوید.', 'You must sign in to chat — sign in from the entry screen with Telegram or a username.')));
        app.showToast(t('نشست منقضی شده — دوباره وارد شوید', 'Session expired — please sign in again'), 'error');
      } else if (err instanceof ApiError && err.status === 429) {
        app.showToast(t('کمی آرام‌تر… ارسال پیام‌ها با فاصلهٔ زمانی محدود می‌شود', 'Easy there… messages are rate-limited'), 'error');
      } else if (err instanceof ApiError && err.status === 403) {
        app.showToast(t('چت توسط مدیریت بسته شده است', 'Chat has been closed by management'), 'error');
      } else {
        app.showToast(t('پیام ارسال نشد — دوباره تلاش کنید', 'Message not sent — please try again'), 'error');
      }
    }
  };

  const share = async () => {
    try {
      await navigator.clipboard?.writeText(window.location.href);
    } catch {
      /* ignore */
    }
    app.showToast(t('لینک کلاب کپی شد', 'Club link copied'), 'info');
  };

  const compact = (n: number) => fmtNum(n);
  const hubOff = !app.sectionEnabled('online');
  /* v33: وضعیت چت کلاب از دید این دستگاه — خاموشی مدیریتی یا میوت خودکار */
  const chatDisabled = !app.admin.settings.clubChatEnabled;
  const chatMuted = app.mod.autoMuted;

  /* ————— v39: لول‌بندی در باشگاه آنلاین + کادر تیم بازی —————
     هر نام در چت نشان لول خودش را می‌گیرد (کاربر واقعی = لول واقعی؛
     حاضران دمو = لول پایدار از هش نام؛ پیام‌های مدیریت = تاج ۱۰۰).
     پیام‌های کادر (مدیریت کلاب و حساب ادمین) با چیپ قاب‌طلای «کادر تیم بازی» مشخص می‌شوند
     و دکمهٔ همان نام، پنل قاب‌دار «کادر تیم بازی» را باز می‌کند. ————— */
  const [teamOpen, setTeamOpen] = useState(false);
  /* v82: گیت ViP پنل «کادر تیم بازی» — درخواست کاربر: فقط اعضای اکانت ViP ببینند کیا ادمین‌اند؛
     حساب‌های مدیریت همیشه می‌بینند. چیپ و پنل هر دو گیت می‌شوند + پیام راهنما برای غیر ViP
     (متغیر myVipOn بعد از تعریف myName در پایین تعریف شده است) */
  /* v42: تصویر دلخواه «ربات پشتیبان» ادمین — در پنل کادر تیم بازی هم دیده می‌شود */
  const [supportBot] = useState(() => loadSupportBot());
  const myLevel = levelOf(app.club.xp).level;
  /* ————— v43 فیکس نهایی باگ «کادر تیم» جلوی نام ادمین —————
     گزارش کاربر: چیپ «کادر تیم بازی» و نشان لول جلوی نام خود ادمین باگ است.
     حالا پیام‌های خودِ حساب مدیریت مثل یک بازیکن معمولی نمایش داده می‌شود —
     نه نشان لول، نه چیپ کادر؛ فقط تیک تایید بنفش کنار نام می‌ماند.
     پیام‌های رسمی «مدیریت کلاب» (gift) با همان قاب طلایی و تاج ۱۰۰ می‌مانند. ————— */
  const isAdminOwn = (m: Msg) => m.me === true && app.isAdmin;
  const msgLevel = (m: Msg) => (m.gift ? 100 : m.me ? myLevel : demoLevelOf(m.user));
  /* چیپ قاب‌طلای کادر فقط برای پیام‌های رسمی «مدیریت کلاب» — نه پیام خود ادمین */
  const isStaffMsg = (m: Msg) => m.gift === true;
  const ownerName = app.isAdmin ? app.user.username : app.admin.settings.adminName;
  const ownerRole = app.isAdmin ? (app.adminRole ?? 'owner') : 'owner';
  /* v42: مالک همیشه تاج ۱۰۰ دارد (قبلاً لول واقعی XP ادمین نشان داده می‌شد) */
  const ownerLevel = 100;
  /* ————— v41: لابی‌های بازی — v92: میزهای واقعی سرور (بدون هیچ میز دمو) ————— */
  const [rooms, setRooms] = useState<LobbyRoom[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [newGame, setNewGame] = useState<LobbyGame>('hokm');
  const [newCap, setNewCap] = useState<2 | 4>(4);
  const [newStake, setNewStake] = useState<'free' | 'points'>('free');
  const myName = (app.name || 'مهمان بمب').trim();

  /* ————— v82: گیت ViP پنل «کادر تیم بازی» — فقط اعضای اکانت ViP (و حساب‌های مدیریت) ————— */
  const myVipOn = isVip(myName) || app.isAdmin || godOn(); /* v89: چشم خدا — بدون هیچ پرداختی به همه‌جا */


  /* ————— v51: مدیریت میزها از مرکز مدیریت —————
     باز/بسته بودن میزهای هر بازی، زمان‌بندی شروع میزها و میز رسمی VIP —
     همه از تب «کنترل کلاب» پنل مدیریت تعیین می‌شود و همین‌جا اعمال می‌شود. ————— */
  const tblSettings = app.admin.settings;
  const gameOpen = (g: LobbyGame) => tblSettings.tablesOpen[g] !== false;
  const startMin = useMemo(() => {
    const m = /^(\d{1,2}):(\d{2})$/.exec(tblSettings.tablesStartTime || '');
    return m ? Number(m[1]) * 60 + Number(m[2]) : 21 * 60;
  }, [tblSettings.tablesStartTime]);
  const [nowMin, setNowMin] = useState(() => new Date().getHours() * 60 + new Date().getMinutes());
  useEffect(() => {
    const id = window.setInterval(() => {
      const d = new Date();
      setNowMin(d.getHours() * 60 + d.getMinutes());
    }, 20000);
    return () => window.clearInterval(id);
  }, []);
  /* تا رسیدن ساعت شروع، ساخت و ورود میز بسته است؛ بعد از آن میزها بازند */
  const schedBlocking = tblSettings.tablesScheduleEnabled && nowMin < startMin;
  const schedLabel = tblSettings.tablesStartTime || '21:00';
  /* میز رسمی VIP — مدیریت کلاب میزبان است؛ فقط بازیکنان سطح ۵۰ به بالا */
  const VIP_MIN_LEVEL = 50;
  const [vipJoined, setVipJoined] = useState(false);
  const vipRoom: LobbyRoom | null = tblSettings.vipTableEnabled
    ? {
        id: 'vip-official',
        game: 'hokm',
        name: t('میز VIP باشگاه', 'Club VIP Table'),
        host: t('مدیریت کلاب', 'Club Management'),
        cap: 5,
        seats: vipJoined ? [myName] : [],
        stake: 'points',
        playing: false,
        vip: true,
      }
    : null;
  useEffect(() => {
    if (!tblSettings.vipTableEnabled) setVipJoined(false);
  }, [tblSettings.vipTableEnabled]);

  /* ————— v92: میزهای واقعی سرور — v94: هر ۳ ثانیه همگام می‌شود (رفرش زودتر)؛ ساخت/ورود بلافاصله دوباره واکشی می‌کند ————— */
  const [joinedRoomId, setJoinedRoomId] = useState<string | null>(null);
  const joinedRoomRef = useRef<string | null>(null);
  joinedRoomRef.current = joinedRoomId;
  const roomsPullRef = useRef<() => void>(() => {});
  useEffect(() => {
    if (!app.live) {
      setRooms([]);
      setJoinedRoomId(null);
      roomsPullRef.current = () => {};
      return;
    }
    let stop = false;
    const pull = async () => {
      try {
        const res = await api.rooms();
        if (stop) return;
        const meName = myNameRef.current;
        const mapped = res.rooms.filter((r) => !r.closed).map((r) => serverRoomToLobby(r, meName)).filter((r): r is LobbyRoom => r !== null);
        setRooms(mapped);
        /* حضور من در میز واقعی — بعد از بازگشت از بازی، ضربان حضور ادامه می‌یابد */
        const back = mapped.find((r) => r.seats.includes(meName));
        if (back) setJoinedRoomId(back.id);
        else if (joinedRoomRef.current && mapped.some((r) => r.id === joinedRoomRef.current)) setJoinedRoomId(joinedRoomRef.current);
        else setJoinedRoomId(null);
      } catch {
        /* قطعی موقت — دور بعدی دوباره تلاش می‌کند */
      }
    };
    roomsPullRef.current = () => void pull();
    void pull();
    const id = window.setInterval(() => void pull(), 3000);
    return () => {
      stop = true;
      window.clearInterval(id);
    };
  }, [app.live]);

  /* ————— v92: ضربان حضور در میز — هر ۱۵ ثانیه تا سرور بداند هنوز سر میز هستیم ————— */
  useEffect(() => {
    if (!app.live || !joinedRoomId) return;
    const rid = joinedRoomId;
    const beat = () => void api.roomHeartbeat(rid).catch(() => { /* قطعی موقت — دور بعدی */ });
    beat();
    const id = window.setInterval(beat, 15000);
    return () => window.clearInterval(id);
  }, [app.live, joinedRoomId]);

  const filteredRooms = useMemo(() => {
    const q = roomQuery.trim().toLowerCase();
    /* v51: میزهای بازیِ بسته‌شده از مرکز مدیریت در لابی دیده نمی‌شوند */
    const list = rooms.filter((r) => gameOpen(r.game) && (!q || r.name.toLowerCase().includes(q) || r.host.toLowerCase().includes(q) || GAME_NAME[r.game][lang === 'fa' ? 'fa' : 'en'].toLowerCase().includes(q)));
    /* میزهای من اول، بعد میزهای باز، بعد در حال بازی */
    return [...list].sort((a, b) => Number(!!b.mine) - Number(!!a.mine) || Number(a.playing) - Number(b.playing));
  }, [rooms, roomQuery, lang, tblSettings.tablesOpen]);

  const joinRoom = async (r: LobbyRoom) => {
    /* v51: میز VIP — فقط بازیکنان سطح ۵۰ به بالا */
    if (r.vip) {
      if (myLevel < VIP_MIN_LEVEL) {
        app.showToast(t(`میز VIP مخصوص بازیکنان سطح ${digits(VIP_MIN_LEVEL)} به بالا است — سطح شما: ${digits(myLevel)}`, `The VIP table is reserved for level ${VIP_MIN_LEVEL}+ players — you are level ${myLevel}`), 'info');
        sfx.illegal();
        return;
      }
      sfx.coin();
      setVipJoined(true);
      app.showToast(t('به میز VIP باشگاه خوش آمدید — مخمل بنفش مخصوص حرفه‌ای‌ها', 'Welcome to the Club VIP Table — the purple velvet for pros'), 'success');
      window.setTimeout(() => app.openGame(r.game), 500);
      return;
    }
    /* v51: دروازهٔ مدیریت — بازی بسته یا قبل از ساعت شروع میزها */
    if (!gameOpen(r.game)) {
      app.showToast(t('میزهای این بازی به دستور مدیریت بسته است', 'Tables for this game are closed by management'), 'info');
      sfx.illegal();
      return;
    }
    if (schedBlocking) {
      app.showToast(t(`میزها هنوز شروع نشده‌اند — شروع از ساعت ${digits(schedLabel)} به دستور مدیریت`, `Tables have not started yet — they open at ${schedLabel} per management`), 'info');
      sfx.illegal();
      return;
    }
    if (r.playing && !r.seats.includes(myName)) {
      app.showToast(t('این میز در حال بازی است — بعداً سر بزن', 'This table is playing — check back later'), 'info');
      sfx.illegal();
      return;
    }
    if (r.seats.length >= r.cap && !r.seats.includes(myName)) {
      app.showToast(t('ظرفیت این میز پر است', 'This table is full'), 'info');
      sfx.illegal();
      return;
    }
    /* ————— v92: ورود واقعی به میز سرور — آفلاین هیچ میز جعلی‌ای وجود ندارد ————— */
    if (!app.live) {
      sfx.illegal();
      app.showToast(t('سرور در دسترس نیست — در حالت آفلاین امکان ورود به میز نیست', 'The server is unreachable — joining tables is unavailable offline'), 'error');
      return;
    }
    sfx.coin();
    try {
      const res = await api.roomJoin(r.id);
      const room = serverRoomToLobby(res.room, myName);
      if (room) setRooms((list) => list.map((x) => (x.id === room.id ? room : x)));
      setJoinedRoomId(r.id);
      roomsPullRef.current();
      app.showToast(t(`وارد «${r.name}» شدی — میز باز می‌شود`, `Joined «${r.name}» — opening the table`), 'success');
      /* ورود به لابی بازی، خود بازی واقعی همان بازی را باز می‌کند */
      window.setTimeout(() => app.openGame(r.game), 500);
    } catch (err) {
      sfx.illegal();
      if (err instanceof ApiError && err.offline) {
        app.showToast(t('ورود ناموفق بود — سرور در دسترس نیست', 'Join failed — the server is unreachable'), 'error');
      } else if (err instanceof ApiError) {
        app.showToast(t(`ورود به میز ممکن نشد: ${err.message}`, `Could not join the table: ${err.message}`), 'error');
      } else {
        app.showToast(t('ورود به میز ناموفق بود — دوباره تلاش کنید', 'Join failed — please try again'), 'error');
      }
    }
  };

  const startMyRoom = (r: LobbyRoom) => {
    sfx.click();
    app.showToast(t(`میز «${r.name}» شروع شد — موفق باشی!`, `Table «${r.name}» started — good luck!`), 'success');
    app.openGame(r.game);
  };

  const closeMyRoom = (r: LobbyRoom) => {
    sfx.click();
    /* v92: میز واقعی سرور — ترک میز روی سرور هم ثبت می‌شود */
    if (app.live) {
      void api.roomLeave(r.id).catch(() => { /* قطعی موقت — سرور حضور بی‌ضربان را خودش منقضی می‌کند */ });
      if (joinedRoomRef.current === r.id) setJoinedRoomId(null);
      roomsPullRef.current();
    }
    setRooms((list) => list.filter((x) => x.id !== r.id));
    app.showToast(t('میز شما در لابی بسته شد', 'Your table was closed in the lobby'), 'info');
  };

  const [creating, setCreating] = useState(false);
  const createRoom = async () => {
    /* v51: دروازهٔ مدیریت — ساخت میز قبل از ساعت شروع یا برای بازی بسته ممنوع است */
    if (!gameOpen(newGame)) {
      app.showToast(t('میزهای این بازی به دستور مدیریت بسته است', 'Tables for this game are closed by management'), 'info');
      sfx.illegal();
      return;
    }
    if (schedBlocking) {
      app.showToast(t(`میزها هنوز شروع نشده‌اند — شروع از ساعت ${digits(schedLabel)} به دستور مدیریت`, `Tables have not started yet — they open at ${schedLabel} per management`), 'info');
      sfx.illegal();
      return;
    }
    /* ————— v92: میز واقعی روی سرور ساخته می‌شود — آفلاین هیچ میز جعلی‌ای ساخته نمی‌شود ————— */
    if (!app.live) {
      sfx.illegal();
      app.showToast(t('سرور در دسترس نیست — ساخت میز فقط در حالت اتصال به سرور ممکن است', 'The server is unreachable — creating a table requires a live connection'), 'error');
      return;
    }
    if (creating) return;
    setCreating(true);
    try {
      const res = await api.roomCreate(newGame, newCap);
      const room = serverRoomToLobby(res.room, myName);
      if (room) setRooms((list) => [room, ...list.filter((x) => x.id !== room.id)]);
      setJoinedRoomId(res.room.id);
      setCreateOpen(false);
      sfx.coin();
      roomsPullRef.current();
      app.showToast(t(`لابی «${res.room.title}» روی سرور ساخته شد — بازیکن‌ها می‌بینندش`, `Lobby «${res.room.title}» is live on the server — players can see it`), 'success');
    } catch (err) {
      sfx.illegal();
      if (err instanceof ApiError && err.offline) {
        app.showToast(t('ساخت میز ناموفق بود — سرور در دسترس نیست', 'Could not create the table — the server is unreachable'), 'error');
      } else if (err instanceof ApiError) {
        app.showToast(t(`ساخت میز ممکن نشد: ${err.message}`, `Could not create the table: ${err.message}`), 'error');
      } else {
        app.showToast(t('ساخت میز ناموفق بود — دوباره تلاش کنید', 'Could not create the table — please try again'), 'error');
      }
    } finally {
      setCreating(false);
    }
  };

  /* ————— v41: کارت کوچک بازیکن — افزودن دوست / دعوت / ابزار ناظر ————— */
  const [userSheet, setUserSheet] = useState<string | null>(null);
  /* ————— v65: منوی مدیریت — کادر روی نام بازیکن می‌زند و شیت هشدار/میوت/بن باز می‌شود ————— */
  const [modMenu, setModMenu] = useState<string | null>(null);
  const openUserSheet = (name: string) => {
    if (sameName(name, myName) || name === t('مدیریت کلاب', 'Club Management')) return;
    sfx.click();
    /* v65: کادر مستقیم منوی مدیریت را می‌بیند؛ بازیکنِ عادی پروفایل عمومی */
    if (canModerate) setModMenu(name);
    else setUserSheet(name);
  };
  const openProfileOf = (name: string) => {
    setModMenu(null);
    setUserSheet(name);
  };

  /* ————— v65/v67: ChatPass — چت خصوصی (ViP فروشگاه) —————
     v67 فیکس ریشه‌ای «خریدم ولی می‌گه نیاز به خرید داری»: از این نسخه ChatPass
     گفت‌وگوی خصوصی با «همهٔ» بازیکنان باشگاه را باز می‌کند — نه فقط دنبال‌شده‌ها؛
     و گفت‌وگو با دوستان حتی بدون ChatPass همیشه آزاد است. ————— */
  const hasChatPass = app.cosmetics.owned.includes('vip-chatpass');
  const canDmWith = (name: string): boolean => {
    if (sameName(name, myName)) return false;
    /* v82: گیت «چت خصوصی فقط دوستان» از استودیو — با کلید، چت خصوصی غیردوست‌ها بسته است */
    if (tuneBool('secDmBuddyOnly', false)) return app.buddies.some((b) => sameName(b.name, name));
    if (hasChatPass) return true;
    return app.buddies.some((b) => sameName(b.name, name));
  };
  const onDmLocked = () => {
    sfx.illegal();
    app.showToast(
      t(
        'برای چت خصوصی: ChatPass از بخش ViP فروشگاه با همه باز می‌کند — گفت‌وگو با دوستان همیشه آزاد است',
        'For private chat: ChatPass from the ViP store opens everyone — chats with friends are always free',
      ),
      'info',
    );
  };

  /* ————— v61: دایرکتوری اعضا — مشاهده و دنبال کردن همهٔ بازیکنان باشگاه ————— */
  const [dirOpen, setDirOpen] = useState(false);
  const [dirQuery, setDirQuery] = useState('');
  /* v92: رستر واقعی — فقط کاربران واقعی سرور + خود بازیکن؛ آفلاین هیچ نامی جعل نمی‌شود */
  const liveRoster = useMemo(() => clubMembers(app.name, app.serverUsers.map((u) => u.name)), [app.name, app.serverUsers]);
  const topMembers = useMemo(() => clubTopMembers(app.name, 3, app.serverUsers.map((u) => u.name)), [app.name, app.serverUsers]);
  const dirMembers = useMemo(() => {
    const q = dirQuery.trim().toLowerCase();
    return q ? liveRoster.filter((m) => m.name.toLowerCase().includes(q)) : liveRoster;
  }, [dirQuery, liveRoster]);

  /* ————— v42: ساخت و حذف چت‌روم جدید — فقط مدیریت کلاب ————— */
  const [roomSheetOpen, setRoomSheetOpen] = useState(false);
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomIcon, setNewRoomIcon] = useState('💬');
  /* v65: دروازهٔ سطح اتاق — کاربران با لِول کمتر نمی‌توانند وارد شوند */
  const [newRoomLevel, setNewRoomLevel] = useState<number>(0);
  const [delArm, setDelArm] = useState<string | null>(null);
  const delTimerRef = useRef<number | undefined>(undefined);
  const activeRoomObj = chatRooms.find((r) => r.id === activeRoom);

  /* ————— v44: ساخت گروه شخصی — سازنده = میزبانِ دستورها ————— */
  const [groupSheetOpen, setGroupSheetOpen] = useState(false);
  const [grName, setGrName] = useState('');
  const [grIcon, setGrIcon] = useState('👥');
  const [grWelcome, setGrWelcome] = useState('');
  const [grMembers, setGrMembers] = useState<string[]>([]);
  const myNameHere = myNameRef.current;
  const amGroupOwner = !!activeGroup && sameName(activeGroup.owner, myNameHere);
  const visibleGroups = groups.filter((g) => g.members.some((m) => sameName(m, myNameHere)) || sameName(g.owner, myNameHere));
  /* ————— v92: پیشنهاد عضو گروه — فقط دوستان واقعی و کاربران واقعی سرور (بدون نام ساختگی) ————— */
  const groupCandidateNames = useMemo(() => {
    const out: string[] = [];
    for (const n of [...app.buddies.map((b) => b.name), ...app.serverUsers.map((u) => u.name)]) {
      if (!n || sameName(n, myNameHere)) continue;
      if (!out.some((x) => sameName(x, n))) out.push(n);
    }
    return out;
  }, [app.buddies, app.serverUsers, myNameHere]);
  /* ————— v66/v67 رشته‌های چت خصوصی: با ChatPass همهٔ گفت‌وگوهای غیردوست در
     فهرست «پیام‌های شخصی» با نشان طلایی می‌نشینند؛ با دوستان همیشه آزاد است. ————— */
  const buddyNamesHere = app.buddies.map((b) => (b.name || '').trim().toLowerCase());
  const passDmThreads = hasChatPass
    ? dmThreads.filter((d) => {
        const nm = (d.name || d.id.slice(3)).trim().toLowerCase();
        return !!nm && !buddyNamesHere.includes(nm);
      })
    : [];
  const createGroupNow = () => {
    const nm = grName.trim();
    if (!nm) {
      sfx.illegal();
      app.showToast(t('اسم گروه را بنویسید', 'Give the group a name'), 'error');
      return;
    }
    if (groups.length >= GROUPS_MAX) {
      sfx.illegal();
      app.showToast(t(`حداکثر ${GROUPS_MAX} گروه شخصی ممکن است`, `Up to ${GROUPS_MAX} personal groups are possible`), 'error');
      return;
    }
    const g = createGroup({ name: nm, icon: grIcon, owner: myNameHere, members: [myNameHere, ...grMembers], welcome: grWelcome });
    if (!g) {
      sfx.illegal();
      app.showToast(t('ساخت گروه ممکن نشد', 'Could not create the group'), 'error');
      return;
    }
    if (g.welcome) pushGroupMsg(g.id, g.owner, { text: `👋 ${g.welcome}` });
    setGroupSheetOpen(false);
    setGrName('');
    setGrIcon('👥');
    setGrWelcome('');
    setGrMembers([]);
    sfx.coin();
    app.showToast(t(`گروه «${g.name}» ساخته شد — دستورهای گروه فقط در دسترس شماست`, `Group «${g.name}» created — group commands are yours only`), 'success');
    openChat(g.id);
  };

  const createChatRoom = () => {
    const name = newRoomName.trim().slice(0, CLUB_ROOM_NAME_MAX);
    if (!name) {
      sfx.illegal();
      app.showToast(t('اسم چت‌روم را بنویسید', 'Give the chat room a name'), 'error');
      return;
    }
    if (chatRoomsRef.current.length >= CLUB_ROOMS_MAX) {
      sfx.illegal();
      app.showToast(t('حداکثر ۹ چت‌روم سفارشی ممکن است', 'Up to 9 custom chat rooms are possible'), 'error');
      return;
    }
    const room: ClubChatRoom = { id: `cr${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`, name, icon: newRoomIcon, ...(newRoomLevel > 0 ? { minLevel: newRoomLevel } : {}) };
    setChatRooms((l) => [...l, room]);
    pushMsg(room.id, sysMsg(t(`چت‌روم «${name}» توسط مدیریت ساخته شد — خوش آمدید! 🎉${newRoomLevel > 0 ? ` (ویژهٔ سطح ${digits(String(newRoomLevel))}+)` : ''}`, `Chat room «${name}» was created by management — welcome! 🎉${newRoomLevel > 0 ? ` (level ${newRoomLevel}+)` : ''}`)));
    setNewRoomName('');
    setNewRoomIcon('💬');
    setNewRoomLevel(0);
    setRoomSheetOpen(false);
    sfx.coin();
    app.showToast(t(`چت‌روم «${name}» ساخته شد و در فهرست گفت‌وگوها دیده می‌شود`, `Chat room «${name}» is live in the chats list`), 'success');
  };

  /* حذف با تایید دومرحله‌ای: لمس اول مسلح می‌شود، لمس دوم حذف می‌کند */
  const deleteChatRoom = (r: ClubChatRoom) => {
    if (delArm !== r.id) {
      setDelArm(r.id);
      sfx.click();
      app.showToast(t('برای تایید حذف، دوباره بزنید', 'Tap again to confirm deletion'), 'info');
      window.clearTimeout(delTimerRef.current);
      delTimerRef.current = window.setTimeout(() => setDelArm(null), 2600);
      return;
    }
    window.clearTimeout(delTimerRef.current);
    setDelArm(null);
    setChatRooms((l) => l.filter((x) => x.id !== r.id));
    setMsgsByRoom((all) => {
      const n = { ...all };
      delete n[r.id];
      return n;
    });
    if (activeRoom === r.id) {
      setActiveRoom(CLUB_MAIN_ROOM);
      setView('lobby');
    }
    sfx.illegal();
    app.showToast(t(`چت‌روم «${r.name}» حذف شد`, `Chat room «${r.name}» was deleted`), 'info');
  };

  return (
    <div className="relative h-full overflow-hidden bg-black">
      <img src={IMG.live} alt="" draggable={false} className="animate-kenburns absolute inset-0 h-full w-full object-cover opacity-60" style={{ objectPosition: '32% 50%' }} />
      <div className="absolute inset-0 bg-linear-to-b from-[#0b0820]/85 via-[#0b0820]/55 to-[#07060f]" />

      {/* ————— header ————— */}
      <div className="absolute inset-x-0 top-0 z-20 px-4" style={{ paddingTop: framed ? 52 : 'calc(env(safe-area-inset-top) + 12px)' }}>
        {view === 'lobby' ? (
          <div className="flex items-center gap-2">
            <IconBtn onClick={backHome} label="Back">
              <ArrowLeft size={18} className="rtl:-scale-x-100" />
            </IconBtn>
            <div className="glass flex min-w-0 flex-1 items-center gap-2 rounded-full py-1 pe-1.5 ps-1">
              <span className="btn-primary grid h-[34px] w-[34px] place-items-center rounded-full">
                <Users size={17} />
              </span>
              <div className="min-w-0 flex-1 leading-tight">
                <div className="truncate text-[13.5px] font-bold">{t('باشگاه آنلاین بمب', 'BombClub Online')}</div>
                <div className="text-[11px] text-white/55">
                  {t('لابی', 'Lobby')} · {compact(online)} {t('آنلاین', 'online')}
                </div>
              </div>
              <button onClick={() => { setCreateOpen(true); sfx.click(); }} disabled={hubOff || !app.live} className="btn-primary grid h-9 w-9 place-items-center rounded-full transition active:scale-90 disabled:opacity-40" aria-label={t('ساخت لابی بازی', 'Create game lobby')} title={t('ساخت لابی بازی', 'Create game lobby')}>
                <Plus size={17} />
              </button>
              <button onClick={share} className="glass-lite grid h-9 w-9 place-items-center rounded-full transition active:scale-90">
                <Share2 size={15} />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <IconBtn onClick={backToLobby} label={t('بازگشت به لابی', 'Back to lobby')}>
              <ArrowLeft size={18} className="rtl:-scale-x-100" />
            </IconBtn>
            <div className="glass flex min-w-0 flex-1 items-center gap-2 rounded-full py-1 pe-1.5 ps-1">
              <span className={cn('grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full text-[15px]', roomKind === 'dm' ? 'bg-linear-to-br from-emerald-500 to-sky-600 font-black' : roomKind === 'group' ? 'bg-linear-to-br from-amber-500 to-rose-600' : activeRoomObj ? 'bg-linear-to-br from-indigo-500 to-blue-600 text-[16px]' : 'btn-primary')}>
                {roomKind === 'dm' ? dmName[0] ?? '?' : roomKind === 'group' ? activeGroup?.icon ?? '👥' : activeRoomObj ? activeRoomObj.icon : <MessageCircle size={16} />}
              </span>
              <div className="min-w-0 flex-1 leading-tight">
                <div className="truncate text-[13.5px] font-bold">
                  {roomKind === 'dm' ? dmName : roomKind === 'group' ? activeGroup?.name : activeRoomObj ? activeRoomObj.name : t('چت روم باشگاه', 'Club chat room')}
                </div>
                <div className="text-[11px] text-white/55">
                  {roomKind === 'dm' ? `${t('گفت‌وگوی خصوصی با دوست', 'Private chat with a friend')} · ` : roomKind === 'group' ? `${t('گروه شخصی', 'Personal group')} · ${t('میزبان', 'Host')}: ${activeGroup?.owner} · ` : activeRoomObj ? `${t('چت‌روم ساختهٔ مدیریت', 'Management-built room')} · ` : ''}
                  {compact(online)} {t('آنلاین', 'online')} · <span className="text-emerald-300">{t('زنده', 'live')}</span>
                </div>
              </div>
              {/* v82: گیت ViP — چیپ «کادر تیم بازی» فقط برای اعضای اکانت ViP (و حساب‌های مدیریت).
                  غیر ViP با لمس، پیام راهنما می‌گیرد (متن سفارشی از استودیو).
                  کلید crewChipShow خود چیپ را پنهان می‌کند و gateCrewMinLevel گیت لول اضافه دارد. */}
              {tuneBool('crewChipShow', true) && (
              <button
                onClick={() => {
                  const minLvl = tuneNum('gateCrewMinLevel', 0);
                  if (myLevel < minLvl) {
                    sfx.illegal();
                    return;
                  }
                  if (!myVipOn) {
                    sfx.illegal();
                    const custom = tuneStr('crewGateMsg', '').trim();
                    app.showToast(custom || t('پنل «کادر تیم بازی» ویژهٔ اعضای اکانت ViP است — با اکانت ویژه باز می‌شود.', 'The “Game Team” panel is exclusive to ViP members — open it with a ViP account.'), 'info');
                    return;
                  }
                  setTeamOpen(true);
                  sfx.click();
                }}
                className={myVipOn ? 'team-frame-chip team-frame-btn' : 'team-frame-chip team-frame-btn team-frame-viplock'}
                title={myVipOn
                  ? t('کادر تیم بازی — ستون‌های باشگاه آنلاین', 'Game Team Crew — the pillars of the online club')
                  : t('ویژهٔ اعضای ViP — با اکانت ویژه باز می‌شود', 'ViP members only — unlock with a ViP account')}
                data-testid="team-crew-chip"
              >
                <Crown size={10} />
                <span>{myVipOn ? t('کادر تیم بازی', 'Game Team') : t('کادر ViP', 'ViP Team')}</span>
              </button>
              )}
              {/* v71: نشان حالت آرامش چت — وقتی مدیریت فاصلهٔ اجباری بین پیام‌ها گذاشته باشد */}
              {tuneBool('chat2SlowAuto', true) && slowSecs > 0 && (
                <span data-testid="slow-chip" className="glass-lite flex h-9 shrink-0 items-center gap-1 rounded-full px-2.5 text-[10.5px] font-bold text-sky-200 ring-1 ring-sky-300/30" title={t('حالت آرام چت — فاصلهٔ اجباری بین دو پیام پیاپی (تنظیم از پنل مدیریت)', 'Chat slow mode — forced gap between messages (set from the admin panel)')}>
                  <Timer size={12} />
                  {t(`آرام ${fmtNum(slowSecs)}ث`, `Slow ${slowSecs}s`)}
                </span>
              )}
              <button onClick={share} className="glass-lite grid h-9 w-9 place-items-center rounded-full transition active:scale-90">
                <Share2 size={15} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ————— لابی (نمای تلگرامی): دوستان + گفت‌وگوها + لابی‌های بازی ————— */}
      {view === 'lobby' && (
        <div className="absolute inset-0 z-10 overflow-y-auto px-3" style={{ paddingTop: framed ? 108 : 'calc(env(safe-area-inset-top) + 68px)', paddingBottom: 'calc(max(14px, env(safe-area-inset-bottom)) + 20px)' }}>
          {/* ————— v52: هیرو باشگاه آنلاین — بنر زندهٔ برند با شمارنده‌های آنی ————— */}
          <div className="live-hero mb-3 rounded-[26px] p-4" data-testid="live-hero">
            <div className="hero-sheen" aria-hidden />
            <div className="relative flex items-center gap-3">
              <span className="btn-primary grid h-12 w-12 shrink-0 place-items-center rounded-2xl">
                <Users size={22} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-[15.5px] font-extrabold">
                  {t('باشگاه آنلاین بمب', 'BombClub Online')}
                  <span className="hero-live-dot" aria-hidden />
                </div>
                <div className="mt-0.5 text-[11.5px] leading-relaxed text-white/60">
                  {t('میزها زنده‌اند — یک لمس تا بازی بعدی‌ات', 'Tables are live — one tap to your next game')}
                </div>
              </div>
            </div>
            <div className="relative mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-2xl bg-black/35 px-2 py-2 ring-1 ring-white/10">
                <div className="live-counter inline-block text-[15px] font-black tabular-nums text-emerald-300">{compact(online)}</div>
                <div className="text-[9.5px] font-bold text-white/50">{t('آنلاین', 'online')}</div>
              </div>
              <div className="rounded-2xl bg-black/35 px-2 py-2 ring-1 ring-white/10">
                <div className="text-[15px] font-black tabular-nums text-amber-300">{digits(String(rooms.length + (vipRoom ? 1 : 0)))}</div>
                <div className="text-[9.5px] font-bold text-white/50">{t('میز باز', 'open tables')}</div>
              </div>
              <div className="rounded-2xl bg-black/35 px-2 py-2 ring-1 ring-white/10">
                <div className="text-[15px] font-black tabular-nums text-sky-300">{digits(String(app.buddies.length))}</div>
                <div className="text-[9.5px] font-bold text-white/50">{t('دوستان', 'friends')}</div>
              </div>
            </div>
          </div>

          {/* ————— v52: سه کارت CTA براق — میز تازه، بازی سریع، دعوت دوستان ————— */}
          <div className="mb-3 grid grid-cols-3 gap-2">
            <button onClick={() => { setCreateOpen(true); sfx.click(); }} disabled={hubOff || !app.live} data-testid="cta-new-table" className="cta-card rounded-[22px] p-3 text-start disabled:opacity-40">
              <span className="cta-glow" aria-hidden />
              <span className="relative grid h-9 w-9 place-items-center rounded-xl bg-violet-500/20 text-violet-200"><Plus size={17} /></span>
              <span className="relative mt-2 block text-[12px] font-extrabold">{t('میز تازه', 'New table')}</span>
              <span className="relative block text-[9.5px] leading-relaxed text-white/45">{t('لابی خودت را بساز', 'Build your lobby')}</span>
            </button>
            <button onClick={() => { app.navigate('quick'); sfx.click(); }} data-testid="cta-quick" className="cta-card rounded-[22px] p-3 text-start">
              <span className="cta-glow" aria-hidden />
              <span className="relative grid h-9 w-9 place-items-center rounded-xl bg-emerald-500/20 text-emerald-200"><Zap size={17} /></span>
              <span className="relative mt-2 block text-[12px] font-extrabold">{t('بازی سریع', 'Quick play')}</span>
              <span className="relative block text-[9.5px] leading-relaxed text-white/45">{t('اتصال آنی به میز', 'Instant matchmaking')}</span>
            </button>
            <button onClick={() => { share(); sfx.click(); }} data-testid="cta-invite" className="cta-card rounded-[22px] p-3 text-start">
              <span className="cta-glow" aria-hidden />
              <span className="relative grid h-9 w-9 place-items-center rounded-xl bg-sky-500/20 text-sky-200"><Share2 size={17} /></span>
              <span className="relative mt-2 block text-[12px] font-extrabold">{t('دعوت دوستان', 'Invite friends')}</span>
              <span className="relative block text-[9.5px] leading-relaxed text-white/45">{t('همین حالا به کلاب بیارشان', 'Bring them to the club')}</span>
            </button>
          </div>

          {/* ————— v61: حاضران باشگاه — v92: فقط کاربران واقعی سرور؛ آفلاین هیچ حاضری جعل نمی‌شود ————— */}
          {app.live && (
          <div className="mb-2.5" data-testid="members-strip">
            <div className="mb-1.5 flex items-center justify-between px-1">
              <span className="flex items-center gap-1.5 text-[12px] font-extrabold text-white/80"><Users size={13} className="text-emerald-300" /> {t('حاضران باشگاه', 'Club members')}</span>
              <button onClick={() => { setDirOpen(true); sfx.click(); }} data-testid="members-all" className="flex items-center gap-1 text-[11px] font-bold text-violet-300 transition active:scale-95">
                {t('همهٔ بازیکنان', 'All players')} <ArrowLeft size={12} className="rtl:-scale-x-100" />
              </button>
            </div>
            <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 py-1">
              {liveRoster.slice(0, 12).map((mb) => (
                <button key={mb.name} onClick={() => openUserSheet(mb.name)} data-testid={`member-${mb.name}`} className="member-chip flex w-[76px] shrink-0 flex-col items-center gap-1 rounded-2xl py-2.5 transition active:scale-95">
                  <span className="relative">
                    <img src={avatarOf(mb.name)} onError={(e) => { e.currentTarget.src = fakeAvatarOf(mb.name); }} alt="" draggable={false} className="h-11 w-11 rounded-full object-cover ring-2 ring-white/15" />
                    <i className="member-dot" aria-hidden />
                  </span>
                  <span className="max-w-full truncate text-[10px] font-bold text-white/75">{mb.name}</span>
                  <LevelBadge level={mb.level} size="xs" hideNum />
                  {/* v62: نشان سیستمی/ناظری هر حاضر روی چیپ حاضران هم دیده می‌شود */}
                  <HonorsMark name={mb.name} size={11} />
                </button>
              ))}
            </div>
          </div>
          )}

          {/* ————— v61: سکوی برترین‌های کلاب — v92: فقط وقتی قهرمان واقعی وجود دارد ————— */}
          {app.live && topMembers.length > 0 && (
          <div className="mb-2.5 rounded-[22px] p-3 podium-strip" data-testid="podium">
            <div className="mb-2 flex items-center gap-1.5 px-1 text-[12px] font-extrabold text-amber-200"><Trophy size={13} /> {t('برترین‌های کلاب', 'Club top players')}</div>
            <div className="grid grid-cols-3 gap-2">
              {topMembers.map((mb, idx) => (
                <button key={mb.name} onClick={() => openUserSheet(mb.name)} className={`podium-card pod-${idx + 1} flex flex-col items-center gap-1 rounded-2xl py-2.5 transition active:scale-95`}>
                  <b className="podium-medal">{digits(String(idx + 1))}</b>
                  {/* v62: آواتار برترین‌ها — سکو با چهرهٔ واقعی بازیکن زنده‌تر است */}
                  <img src={avatarOf(mb.name)} onError={(e) => { e.currentTarget.src = fakeAvatarOf(mb.name); }} alt="" draggable={false} className={cn('h-10 w-10 rounded-full object-cover ring-2', idx === 0 ? 'ring-amber-300/70' : idx === 1 ? 'ring-slate-200/50' : 'ring-orange-400/50')} />
                  <span className="max-w-full truncate text-[10.5px] font-extrabold text-white/85">{mb.name}</span>
                  <span className="text-[9px] font-bold text-amber-200/90 tabular-nums">{digits(String(mb.rp))} {t('رپ', 'RP')}</span>
                </button>
              ))}
            </div>
          </div>
          )}

          {/* نوار دوستان */}
          {app.buddies.length > 0 && (
            <div className="mb-3">
              <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 py-1">
                {app.buddies.map((b) => (
                  <button key={b.id} onClick={() => openUserSheet(b.name)} className="glass flex shrink-0 items-center gap-2 rounded-full py-1 pe-3 ps-1 transition active:scale-95">
                    <span className="grid h-8 w-8 place-items-center rounded-full bg-linear-to-br from-emerald-500 to-sky-600 text-[12px] font-bold">{(b.name || '?')[0]}</span>
                    <span className="max-w-[88px] truncate text-[11.5px] font-semibold" style={nameFx(b.name, app.isAdmin && sameName(b.name, app.user.username))}>{b.name}</span>
                    <LevelBadge level={demoLevelOf(b.name)} size="xs" />
                    <HonorsMark name={b.name} adminOwn={app.isAdmin && sameName(b.name, app.user.username)} size={12} />
                    {prefs.showOnline && <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" title={t('آنلاین', 'online')} />}
                  </button>
                ))}
                <button onClick={() => { app.setProfileTab('friends'); app.navigate('profile'); }} className="glass-lite grid h-10 shrink-0 place-items-center rounded-full px-3.5 text-[11.5px] font-semibold text-white/75 transition active:scale-95">
                  <UserPlus size={14} />
                </button>
              </div>
            </div>
          )}

          {/* جستجوی میزها */}
          <label className="glass mb-3 flex h-11 items-center gap-2.5 rounded-full px-4">
            <Search size={16} className="shrink-0 text-white/45" />
            <input value={roomQuery} onChange={(e) => setRoomQuery(e.target.value)} placeholder={t('جستجوی میز یا میزبان...', 'Search tables or hosts...')} className="h-full w-full min-w-0 bg-transparent text-[13.5px] outline-none placeholder:text-white/35" />
            {roomQuery && (
              <button onClick={() => setRoomQuery('')} aria-label="clear">
                <X size={15} className="text-white/50" />
              </button>
            )}
          </label>

          {/* گفت‌وگوها — ورودی چت روم داخل لابی */}
          <div className="mb-1.5 flex items-center justify-between px-1">
            <span className="text-[12.5px] font-extrabold text-white/70">{t('گفت‌وگوها', 'Chats')}</span>
            <span className="flex items-center gap-1.5">
              {/* v42: ساخت چت‌روم جدید — فقط مدیریت کلاب */}
              {app.isAdmin && (
                <button
                  onClick={() => { setRoomSheetOpen(true); sfx.click(); }}
                  className="glass-lite flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[10.5px] font-bold text-violet-200 ring-1 ring-violet-400/30 transition active:scale-95"
                  aria-label={t('ساخت چت روم جدید', 'Create new chat room')}
                  title={t('ساخت چت روم جدید — فقط مدیریت کلاب', 'Create a new chat room — management only')}
                >
                  <Plus size={12} /> {t('چت‌روم جدید', 'New room')}
                </button>
              )}
              <span className="flex items-center gap-1.5 rounded-full bg-black/40 px-2 py-0.5 text-[10.5px] tabular-nums backdrop-blur">
                <Eye size={11} /> {num(online)}
              </span>
            </span>
          </div>
          <div className="mb-4 flex flex-col gap-2">
            {/* ————— v46: ورودی رسمی تیکت مدیریت — همیشه بالای فهرست گفت‌وگوها ————— */}
            {officialTk && (
              <button
                onClick={() => { setTicketUiOpen(true); sfx.turn(); }}
                className="lobby-official-entry group relative flex items-center gap-3 rounded-[22px] border border-amber-300/30 bg-linear-to-l from-amber-500/[0.16] to-amber-400/[0.05] p-3 text-start transition active:scale-[0.98]"
                aria-label={t('باز کردن تیکت رسمی مدیریت', 'Open the official management ticket')}
              >
                <span className="relative grid h-[52px] w-[52px] shrink-0 place-items-center rounded-2xl bg-linear-to-br from-amber-400 to-orange-500 text-white shadow-lg shadow-amber-900/40">
                  <Shield size={24} />
                  {!tkUiOpen && <span className="official-entry-dot absolute -bottom-1 -end-1 h-4 w-4 rounded-full bg-rose-500 ring-2 ring-[#0b0820]" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate text-[14.5px] font-extrabold text-amber-100">
                      {officialTk.kind === 'warn' ? t('اخطار رسمی مدیریت', 'Official warning') : officialTk.kind === 'congrats' ? t('تبریک رسمی مدیریت', 'Official congrats') : t('اطلاعیهٔ رسمی مدیریت', 'Official notice')}
                    </span>
                    <VerifiedTick size={13} />
                  </span>
                  <span className="mt-0.5 block truncate text-[12px] text-white/60">
                    {officialTk.openedBy}: {officialTk.messages.at(-1)?.text ?? ''}
                  </span>
                </span>
                <span className="shrink-0 rounded-full bg-amber-400/20 px-2 py-0.5 text-[9.5px] font-black text-amber-200 ring-1 ring-amber-300/40">{t('رسمی', 'Official')}</span>
                <ArrowLeft size={15} className="shrink-0 text-white/35 rtl:-scale-x-100" />
              </button>
            )}
            <button onClick={() => openChat(CLUB_MAIN_ROOM)} className="lobby-chat-entry group relative flex items-center gap-3 rounded-[22px] border border-violet-400/25 bg-violet-500/[0.12] p-3 text-start transition active:scale-[0.98]">
              <span className="relative grid h-[52px] w-[52px] shrink-0 place-items-center rounded-2xl bg-linear-to-br from-violet-500 to-indigo-600 shadow-lg shadow-violet-900/40">
                <MessageCircle size={24} />
                <span className="absolute -bottom-1 -end-1 flex h-4 items-center gap-1 rounded-full bg-rose-500 px-1.5 text-[9px] font-black ring-2 ring-[#0b0820]">
                  <span className="h-1 w-1 animate-pulse rounded-full bg-white" /> LIVE
                </span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5">
                  <span className="truncate text-[14.5px] font-extrabold">{t('چت روم باشگاه', 'Club chat room')}</span>
                  {app.isAdmin && <VerifiedTick size={13} />}
                </span>
                <span className="mt-0.5 block truncate text-[12px] text-white/55">
                  {mainMsgs.length > 0 ? `${mainMsgs[mainMsgs.length - 1].user}: ${mainMsgs[mainMsgs.length - 1].text}` : t('سالن گفت‌وگوی زندهٔ کلاب', 'The club live hall')}
                </span>
              </span>
              {unread > 0 && (
                <span className="grid h-6 min-w-6 shrink-0 place-items-center rounded-full bg-rose-500 px-1.5 text-[11px] font-black tabular-nums">{digits(String(Math.min(99, unread)))}</span>
              )}
              <ArrowLeft size={15} className="shrink-0 text-white/35 rtl:-scale-x-100" />
            </button>

            {/* ————— v42: چت‌روم‌های ساختهٔ مدیریت — پیام‌های هر اتاق جدا است ————— */}
            {chatRooms.map((r) => {
              const un = unreadFor(r.id);
              const last = (msgsByRoom[r.id] ?? []).at(-1);
              /* v65: دروازهٔ سطح — اتاق‌های رنکی فقط برای بازیکنان با لِول کافی باز است (مدیریت همیشه) */
              const gated = !!r.minLevel && myLevel < r.minLevel && !app.isAdmin && !godOn(); /* v89: چشم خدا همهٔ دروازه‌های سطح را باز می‌کند */
              return (
                <div key={r.id} className="flex items-stretch gap-1.5">
                  <button
                    onClick={() => {
                      if (gated) {
                        sfx.illegal();
                        app.showToast(t(`این اتاق ویژهٔ بازیکنان سطح ${digits(String(r.minLevel!))}+ است — سطح شما: ${digits(String(myLevel))}`, `This room is for level ${r.minLevel}+ players — you are level ${myLevel}`), 'error');
                        return;
                      }
                      openChat(r.id);
                    }}
                    className="lobby-room-entry relative flex min-w-0 flex-1 items-center gap-3 rounded-[22px] border border-white/10 bg-black/30 p-3 text-start transition active:scale-[0.98]"
                  >
                    <span className="grid h-[52px] w-[52px] shrink-0 place-items-center rounded-2xl bg-linear-to-br from-indigo-500 to-blue-600 text-[22px] shadow-lg shadow-blue-900/40">{r.icon}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate text-[14.5px] font-extrabold">{r.name}</span>
                        {app.isAdmin && <VerifiedTick size={13} />}
                      </span>
                      <span className="mt-0.5 block truncate text-[12px] text-white/55">
                        {last ? `${last.user}: ${last.text}` : t('چت‌روم ساختهٔ مدیریت کلاب', 'A room built by club management')}
                      </span>
                    </span>
                    {r.minLevel ? (
                      <span className={cn('flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[10px] font-black', gated ? 'bg-amber-500/25 text-amber-200 ring-1 ring-amber-400/40' : 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/30')}>
                        {gated ? <Lock size={10} /> : null}{t(`سطح ${digits(String(r.minLevel))}+`, `Lv ${r.minLevel}+`)}
                      </span>
                    ) : null}
                    {un > 0 && !gated && (
                      <span className="grid h-6 min-w-6 shrink-0 place-items-center rounded-full bg-rose-500 px-1.5 text-[11px] font-black tabular-nums">{digits(String(Math.min(99, un)))}</span>
                    )}
                    <ArrowLeft size={15} className="shrink-0 text-white/35 rtl:-scale-x-100" />
                  </button>
                  {app.isAdmin && (
                    <button
                      onClick={() => deleteChatRoom(r)}
                      aria-label={t(`حذف چت‌روم ${r.name}`, `Delete room ${r.name}`)}
                      title={delArm === r.id ? t('دوباره بزنید تا حذف شود', 'Tap again to delete') : t('حذف چت‌روم — فقط مدیریت', 'Delete room — management only')}
                      className={cn(
                        'grid w-11 shrink-0 place-items-center rounded-[22px] border transition active:scale-90',
                        delArm === r.id ? 'border-rose-400/60 bg-rose-500/25 text-rose-200' : 'border-white/10 bg-black/30 text-white/45',
                      )}
                    >
                      {delArm === r.id ? <Check size={15} /> : <X size={15} />}
                    </button>
                  )}
                </div>
              );
            })}

            {/* بمب بات — پشتیبانی */}
            <button onClick={() => app.open('support')} className="lobby-bot-entry flex items-center gap-3 rounded-[22px] border border-white/10 bg-black/30 p-3 text-start transition active:scale-[0.98]">
              <span className="grid h-[52px] w-[52px] shrink-0 place-items-center rounded-2xl bg-linear-to-br from-sky-500 to-cyan-600 shadow-lg shadow-sky-900/40">
                <Bot size={24} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5">
                  <span className="truncate text-[14.5px] font-extrabold">{t('بمب بات', 'BombBot')}</span>
                  <VerifiedTick size={13} title="بمبات — حساب رسمی باشگاه" />
                </span>
                <span className="mt-0.5 block truncate text-[12px] text-white/55">{t('دستیار هوشمند نظارتی — سوال داری بپرس', 'Smart supervising assistant — ask me anything')}</span>
              </span>
              <ArrowLeft size={15} className="shrink-0 text-white/35 rtl:-scale-x-100" />
            </button>
          </div>

          {/* ————— v44: پیام‌های شخصی — گفت‌وگوی خصوصی با دوستان —————
              v67 ChatPass: با ChatPass گفت‌وگو با «همهٔ» بازیکنان باز است و
              همهٔ رشته‌های غیردوست با نشان طلایی همین‌جا می‌نشینند. ————— */}
          <div className="mb-1.5 flex items-center justify-between px-1">
            <span className="text-[12.5px] font-extrabold text-white/70">{t('پیام‌های شخصی', 'Private messages')}</span>
            <span className="flex items-center gap-1.5 rounded-full bg-black/40 px-2 py-0.5 text-[10.5px] tabular-nums backdrop-blur">
              <MessageCircle size={11} /> {digits(String(app.buddies.length + passDmThreads.length))} {t('گفت‌وگو', 'threads')}
            </span>
          </div>
          <div className="mb-4 flex flex-col gap-2">
            {app.buddies.length === 0 && passDmThreads.length === 0 && (
              <div className="rounded-[22px] border border-white/10 bg-black/30 px-4 py-3 text-[12px] leading-relaxed text-white/50">
                {t('گفت‌وگو با دوستان همیشه آزاد است؛ با ChatPass از فروشگاه ViP می‌توانید با همهٔ بازیکنان باشگاه چت خصوصی بدهید', 'Chats with friends are always free; with ChatPass from the ViP store you can privately message every club player')}
              </div>
            )}
            {app.buddies.map((b) => {
              const th = dmThreads.find((d) => d.id === dmIdOf(b.name));
              const last = th?.messages[th.messages.length - 1];
              const un = th?.unread ?? 0;
              return (
                <button
                  key={b.id}
                  onClick={() => openChat(dmIdOf(b.name))}
                  className="lobby-dm-entry relative flex items-center gap-3 rounded-[22px] border border-emerald-400/20 bg-emerald-500/[0.07] p-3 text-start transition active:scale-[0.98]"
                >
                  <span className="relative grid h-[46px] w-[46px] shrink-0 place-items-center rounded-2xl bg-linear-to-br from-emerald-500 to-sky-600 text-[16px] font-black shadow-lg shadow-emerald-900/30">{(b.name || '?')[0]}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate text-[14px] font-extrabold" style={nameFx(b.name, app.isAdmin && sameName(b.name, app.user.username))}>{b.name}</span>
                      <LevelBadge level={demoLevelOf(b.name)} size="xs" />
                      <HonorsMark name={b.name} adminOwn={app.isAdmin && sameName(b.name, app.user.username)} size={12} />
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" title={t('آنلاین', 'online')} />
                    </span>
                    <span className="mt-0.5 block truncate text-[11.5px] text-white/55">
                      {last ? `${last.from === myNameHere ? t('شما', 'you') : last.from}: ${last.voice ? '🎙 ' + t('پیام صوتی', 'voice message') : last.text}` : t('شروع گفت‌وگوی خصوصی…', 'Start the private chat…')}
                    </span>
                  </span>
                  {un > 0 && (
                    <span className="grid h-6 min-w-6 shrink-0 place-items-center rounded-full bg-rose-500 px-1.5 text-[11px] font-black tabular-nums">{digits(String(Math.min(99, un)))}</span>
                  )}
                  <ArrowLeft size={15} className="shrink-0 text-white/35 rtl:-scale-x-100" />
                </button>
              );
            })}
            {/* v66: رشته‌های ChatPass — چت خصوصی با دنبال‌شده‌ها (غیر دوست) */}
            {passDmThreads.map((th) => {
              const nm = th.name || th.id.slice(3);
              const last = th.messages[th.messages.length - 1];
              const un = th.unread;
              return (
                <button
                  key={th.id}
                  onClick={() => openChat(th.id)}
                  data-testid="lobby-dm-pass"
                  className="lobby-dm-entry pass-shimmer relative flex items-center gap-3 rounded-[22px] border border-amber-300/20 bg-amber-400/[0.06] p-3 text-start transition active:scale-[0.98]"
                >
                  <img src={avatarOf(nm)} onError={(e) => { e.currentTarget.src = fakeAvatarOf(nm); }} alt="" draggable={false} className="h-[46px] w-[46px] shrink-0 rounded-2xl object-cover ring-1 ring-amber-300/30" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate text-[14px] font-extrabold" style={nameFx(nm, app.isAdmin && sameName(nm, app.user.username))}>{nm}</span>
                      <LevelBadge level={demoLevelOf(nm)} size="xs" />
                      <span className="flex shrink-0 items-center gap-0.5 rounded-full bg-amber-400/15 px-1.5 py-0.5 text-[9px] font-black text-amber-200 ring-1 ring-amber-300/30" title={t('چت خصوصی ChatPass', 'ChatPass private chat')}>
                        <Lock size={8} /> ChatPass
                      </span>
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" title={t('آنلاین', 'online')} />
                    </span>
                    <span className="mt-0.5 block truncate text-[11.5px] text-white/55">
                      {last ? `${last.from === myNameHere ? t('شما', 'you') : last.from}: ${last.text}` : t('شروع گفت‌وگوی خصوصی…', 'Start the private chat…')}
                    </span>
                  </span>
                  {un > 0 && (
                    <span className="grid h-6 min-w-6 shrink-0 place-items-center rounded-full bg-rose-500 px-1.5 text-[11px] font-black tabular-nums">{digits(String(Math.min(99, un)))}</span>
                  )}
                  <ArrowLeft size={15} className="shrink-0 text-white/35 rtl:-scale-x-100" />
                </button>
              );
            })}
          </div>

          {/* ————— v44: گروه‌های شخصی — سازنده صاحب دستورها و میکروفون ————— */}
          <div className="mb-1.5 flex items-center justify-between px-1">
            <span className="text-[12.5px] font-extrabold text-white/70">{t('گروه‌های شخصی', 'Personal groups')}</span>
            <button
              onClick={() => { setGroupSheetOpen(true); sfx.click(); }}
              className="flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1.5 text-[10.5px] font-bold text-emerald-200 ring-1 ring-emerald-400/30 transition active:scale-95"
              aria-label={t('ساخت گروه شخصی', 'Create personal group')}
              title={t('گروه شخصی بساز — سازنده، دستورهای گروه را دارد', 'Create a personal group — its commands belong to you')}
            >
              <Plus size={12} /> {t('گروه جدید', 'New group')}
            </button>
          </div>
          <div className="mb-4 flex flex-col gap-2">
            {visibleGroups.length === 0 && (
              <div className="rounded-[22px] border border-white/10 bg-black/30 px-4 py-3 text-[12px] leading-relaxed text-white/50">
                {t('هنوز گروهی نداری — گروه شخصی بساز، دوستانت را عضو کن و خودت میزبانش باش 🎙', 'No groups yet — create one, add friends and host it yourself 🎙')}
              </div>
            )}
            {visibleGroups.map((g) => {
              const last = g.messages[g.messages.length - 1];
              const mine = sameName(g.owner, myNameHere);
              return (
                <button
                  key={g.id}
                  onClick={() => openChat(g.id)}
                  className={cn('relative flex items-center gap-3 rounded-[22px] border p-3 text-start transition active:scale-[0.98]', mine ? 'lobby-group-entry border-amber-300/25 bg-amber-400/[0.07]' : 'lobby-group-entry border-white/10 bg-black/30')}
                >
                  <span className="grid h-[46px] w-[46px] shrink-0 place-items-center rounded-2xl bg-linear-to-br from-amber-500 to-rose-600 text-[21px] shadow-lg shadow-amber-900/30">{g.icon}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate text-[14px] font-extrabold">{g.name}</span>
                      {mine && <span className="shrink-0 rounded-full bg-amber-400/20 px-1.5 py-0.5 text-[9px] font-black text-amber-200 ring-1 ring-amber-300/40">{t('گروه من', 'mine')}</span>}
                      <span className="flex shrink-0 items-center gap-0.5 rounded-full bg-emerald-400/15 px-1.5 py-0.5 text-[9px] font-bold text-emerald-200" title={t('میکروفون فعال — فقط گروه‌های شخصی', 'Microphone enabled — personal groups only')}>
                        <Mic size={9} /> {t('میک', 'mic')}
                      </span>
                    </span>
                    <span className="mt-0.5 block truncate text-[11.5px] text-white/55">
                      {t('میزبان', 'Host')}: {g.owner} · {digits(String(g.members.length))} {t('عضو', 'members')}
                      {last ? ` · ${last.from === myNameHere ? t('شما', 'you') : last.from}: ${last.voice ? '🎙' : ''}${last.text ?? ''}` : ''}
                    </span>
                  </span>
                  <ArrowLeft size={15} className="shrink-0 text-white/35 rtl:-scale-x-100" />
                </button>
              );
            })}
          </div>

          {/* لابی‌های بازی — سبک پلاتو */}
          <div className="mb-1.5 flex items-center justify-between px-1">
            <span className="text-[12.5px] font-extrabold text-white/70">{t('لابی‌های بازی', 'Game lobbies')}</span>
            <span className="flex items-center gap-1.5">
              {/* v51: چیپ زمان‌بندی شروع میزها — از مرکز مدیریت */}
              {tblSettings.tablesScheduleEnabled && (
                <span data-testid="lobby-sched" className={cn('flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold tabular-nums backdrop-blur ring-1', schedBlocking ? 'bg-amber-400/15 text-amber-200 ring-amber-300/40' : 'bg-emerald-400/15 text-emerald-200 ring-emerald-300/40')}>
                  <Timer size={11} />
                  {schedBlocking ? t(`شروع میزها: ${digits(schedLabel)}`, `Tables start: ${schedLabel}`) : t('میزها باز شدند', 'Tables are open')}
                </span>
              )}
              <span className="flex items-center gap-1.5 rounded-full bg-black/40 px-2 py-0.5 text-[10.5px] tabular-nums backdrop-blur">
                <Swords size={11} /> {digits(String(rooms.length + (vipRoom ? 1 : 0)))} {t('میز', 'tables')}
              </span>
            </span>
          </div>
          <div className="flex flex-col gap-2">
            {/* ————— v92: آفلاین — هیچ میز جعلی‌ای نمایش داده نمی‌شود؛ فقط کارت صادقانهٔ وضعیت ————— */}
            {!app.live ? (
              <div className="empty-art rounded-[22px] px-4 py-7 text-center" data-testid="live-offline">
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-3xl bg-white/[0.05] text-white/40 ring-1 ring-white/10">
                  <WifiOff size={26} />
                </span>
                <div className="mt-2.5 text-[13px] font-extrabold text-white/75">{t('سرور در دسترس نیست', 'Server is unreachable')}</div>
                <div className="mt-1 text-[11.5px] leading-relaxed text-white/45">{t('باشگاه آنلاین به سرور واقعی کلاب وصل می‌شود؛ در حالت آفلاین فقط بازی محلی در دسترس است.', 'The online club connects to the real BombClub server; offline, only local games are available.')}</div>
              </div>
            ) : (
              <>
            {[
              /* v51: میز رسمی VIP باشگاه — بالای فهرست، با تاج طلایی */
              ...(vipRoom ? [vipRoom] : []),
              ...filteredRooms,
            ].map((r) => {
              const full = r.seats.length >= r.cap;
              const joined = r.seats.includes(myName);
              if (r.vip) {
                const vipOk = myLevel >= VIP_MIN_LEVEL;
                return (
                  <div key={r.id} data-testid="vip-room" className="lobby-room relative flex items-center gap-3 overflow-hidden rounded-[22px] border border-amber-300/50 bg-linear-to-r from-violet-600/25 via-fuchsia-500/10 to-amber-400/15 p-3 shadow-[0_0_26px_-8px_rgba(250,204,21,.4)]">
                    <span className="pointer-events-none absolute inset-y-0 w-24 animate-pulse bg-linear-to-r from-transparent via-amber-200/10 to-transparent" style={{ insetInlineStart: '30%' }} aria-hidden />
                    <span className="grid h-[52px] w-[52px] shrink-0 place-items-center rounded-2xl bg-linear-to-br from-amber-300/35 via-fuchsia-500/20 to-violet-600/40 ring-1 ring-amber-300/60">
                      <Crown size={26} className="text-amber-300 drop-shadow-[0_0_8px_rgba(250,204,21,.55)]" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-[13.5px] font-extrabold text-amber-100">{r.name}</span>
                        <span className="shrink-0 rounded-full bg-linear-to-r from-amber-300 to-amber-500 px-1.5 py-0.5 text-[9px] font-black text-amber-950 shadow">{t('میز رسمی VIP', 'official VIP')}</span>
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] text-amber-100/70">
                        <span className="flex items-center gap-1">
                          <span className="truncate font-bold text-amber-100/85">{r.host}</span>
                          <LevelBadge level={100} size="xs" />
                        </span>
                        <span>· {GAME_NAME[r.game][lang === 'fa' ? 'fa' : 'en']}</span>
                        <span>· {t('امتیازی', 'ranked')}</span>
                        <span className="flex items-center gap-0.5">
                          {Array.from({ length: r.cap }, (_, i) => (
                            <span key={i} className={cn('h-1.5 w-3 rounded-full', i < r.seats.length ? 'bg-amber-300' : 'bg-white/15')} />
                          ))}
                          <span className="ms-1 tabular-nums">{digits(String(r.seats.length))}/{digits(String(r.cap))}</span>
                        </span>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-stretch gap-1">
                      {vipOk ? (
                        <button onClick={() => joinRoom(r)} className="flex h-8 items-center gap-1 rounded-full bg-linear-to-b from-amber-300 to-amber-500 px-3.5 text-[11.5px] font-extrabold text-amber-950 shadow transition active:scale-95">
                          <Crown size={12} /> {t('ورود VIP', 'Join VIP')}
                        </button>
                      ) : (
                        <button data-testid="vip-locked" onClick={() => joinRoom(r)} className="flex h-8 items-center gap-1 rounded-full bg-black/40 px-3.5 text-[11.5px] font-bold text-amber-200/70 ring-1 ring-amber-300/30 transition active:scale-95">
                          <Lock size={12} /> {t(`سطح ${digits(VIP_MIN_LEVEL)}`, `Level ${VIP_MIN_LEVEL}`)}
                        </button>
                      )}
                    </div>
                  </div>
                );
              }
              return (
                <div key={r.id} className={cn('lobby-room flex items-center gap-3 rounded-[22px] border p-3', r.mine ? 'border-amber-300/35 bg-amber-400/[0.08]' : 'border-white/10 bg-black/30')}>
                  <span className="grid h-[52px] w-[52px] shrink-0 place-items-center rounded-2xl bg-white/[0.07] ring-1 ring-white/10">
                    <GameLogo id={r.game} size={44} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-[13.5px] font-extrabold">{r.name}</span>
                      {r.mine && (
                        <span className="shrink-0 rounded-full bg-amber-400/20 px-1.5 py-0.5 text-[9px] font-black text-amber-200 ring-1 ring-amber-300/40">{t('میز من', 'mine')}</span>
                      )}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] text-white/55">
                      <span className="flex items-center gap-1">
                        <span className="truncate font-bold text-white/70">{r.host}</span>
                        {/* v43: نشان جلوی نامِ خود ادمین (سپر برنزی ۱) در میزهای لابی هم حذف شد */}
                        {!(sameName(r.host, myName) && app.isAdmin) && <LevelBadge level={sameName(r.host, myName) ? myLevel : demoLevelOf(r.host)} size="xs" />}
                      </span>
                      <span>· {GAME_NAME[r.game][lang === 'fa' ? 'fa' : 'en']}</span>
                      <span>· {r.stake === 'free' ? t('آزاد', 'casual') : t('امتیازی', 'ranked')}</span>
                      {/* صندلی‌ها */}
                      <span className="flex items-center gap-0.5">
                        {Array.from({ length: r.cap }, (_, i) => (
                          <span key={i} className={cn('h-1.5 w-3 rounded-full', i < r.seats.length ? 'bg-emerald-400' : 'bg-white/15')} />
                        ))}
                        <span className="ms-1 tabular-nums">{digits(String(r.seats.length))}/{digits(String(r.cap))}</span>
                      </span>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-stretch gap-1">
                    {r.mine ? (
                      <>
                        <button onClick={() => startMyRoom(r)} className="btn-primary flex h-8 items-center gap-1 rounded-full px-3 text-[11.5px] font-bold transition active:scale-95">
                          <Gamepad2 size={12} /> {t('شروع', 'Start')}
                        </button>
                        <button onClick={() => closeMyRoom(r)} className="grid h-7 place-items-center rounded-full text-[10.5px] font-bold text-white/45 transition hover:text-rose-300">
                          {t('بستن میز', 'close')}
                        </button>
                      </>
                    ) : (
                      <button
                        onClick={() => joinRoom(r)}
                        disabled={hubOff}
                        className={cn('flex h-8 items-center gap-1 rounded-full px-3.5 text-[11.5px] font-bold transition active:scale-95 disabled:opacity-40', full && !joined ? 'bg-white/10 text-white/55' : 'btn-primary')}
                      >
                        {full ? t('پر است', 'Full') : r.playing ? t('در حال بازی', 'Playing') : t('ورود', 'Join')}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            {filteredRooms.length === 0 && (
              <div className="empty-art rounded-[22px] px-4 py-7 text-center">
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-3xl bg-white/[0.05] text-white/40 ring-1 ring-white/10">
                  <Swords size={26} />
                </span>
                <div className="mt-2.5 text-[13px] font-extrabold text-white/75">{t('هنوز میزی باز نشده', 'No tables open yet')}</div>
                <div className="mt-1 text-[11.5px] leading-relaxed text-white/45">{t('اولین نفر باش — لابی خودت را بساز و دوستان را دعوت کن!', 'Be the first — build your lobby and invite your friends!')}</div>
              </div>
            )}
              </>
            )}
          </div>

          {/* دکمهٔ ساخت لابی — پایین فهرست */}
          <button onClick={() => { setCreateOpen(true); sfx.click(); }} disabled={hubOff || !app.live} className="mt-4 flex h-13 w-full items-center justify-center gap-2 rounded-[22px] border border-violet-400/30 bg-violet-500/15 py-3.5 text-[13.5px] font-bold text-violet-100 transition active:scale-[0.98] disabled:opacity-40">
            <Plus size={17} />
            {t('ساخت لابی بازی جدید', 'Create a new game lobby')}
          </button>
        </div>
      )}

      {/* ————— چت روم داخل لابی ————— */}
      {view === 'chat' && (
        <div
          className="absolute inset-x-0 bottom-0 z-20 px-3"
          style={{ paddingBottom: framed ? 108 : 'calc(max(14px, env(safe-area-inset-bottom)) + 88px)' }}
        >
          {/* ————— پالس چت زندهٔ کلاب —————
              v38 فیکس کامل «هید شدن پیام‌ها»: پنجرهٔ قبلی ثابت ۱۵۰px با overflow-hidden
              و ماسک محو بود؛ با چند پیام بلند، سرِ ستون بیرون از کادر کلیپ می‌شد و
              پیام‌ها گم می‌شدند. حالا چت یک دفترچهٔ واقعیِ اسکرول‌شونده است (تا ۲۱۶px)،
              ماسک حذف شد، ۱۴ پیام آخر همیشه در دسترس‌اند و اسکرول خودکار فقط وقتی
              فعال است که کاربر خودش ته چت باشد ————— */}
          {/* ————— v71: سخن روز کادر — پیام طلایی ثابت که مدیریت از پنل تنظیم می‌کند ————— */}
          {dailyMsg && (
            <div data-testid="daily-msg" className="daily-msg mb-1.5 flex items-center gap-2 rounded-2xl border border-amber-300/30 bg-linear-to-l from-amber-500/[0.18] to-amber-400/[0.06] px-3 py-2">
              <Megaphone size={14} className="shrink-0 text-amber-300" />
              <span className="min-w-0 flex-1 text-[11.5px] font-bold leading-relaxed text-amber-100">{dailyMsg.text}</span>
              <span className="shrink-0 rounded-full bg-amber-400/15 px-2 py-0.5 text-[9.5px] font-bold text-amber-200">{t('سخن کادر', 'Staff note')}</span>
            </div>
          )}
          {/* ————— v46: تیکت رسمی مدیریت — نوار رسمی داخل خود چت، برای همهٔ اتاق‌ها ————— */}
          {officialTk && (
            <button
              onClick={() => { setTicketUiOpen(true); sfx.turn(); }}
              className="lobby-official-entry mb-1.5 flex w-full items-center gap-2 rounded-2xl border border-amber-300/30 bg-linear-to-l from-amber-500/[0.16] to-amber-400/[0.05] px-3 py-2 text-start transition active:scale-[0.98]"
              aria-label={t('باز کردن تیکت رسمی مدیریت', 'Open the official management ticket')}
            >
              <Shield size={14} className="shrink-0 text-amber-300" />
              <span className="min-w-0 flex-1 truncate text-[11.5px] font-bold text-amber-100">
                {t('تیکت رسمی مدیریت برای شما باز است — برای مشاهده لمس کنید', 'An official management ticket is open for you — tap to view')}
              </span>
              {!tkUiOpen && <span className="official-entry-dot h-2 w-2 shrink-0 rounded-full bg-rose-500" />}
              <ArrowLeft size={13} className="shrink-0 text-amber-200/60 rtl:-scale-x-100" />
            </button>
          )}
          {/* ————— v44: سنجاق گروه — فقط میزبان می‌سنجاق می‌کند ————— */}
          {roomKind === 'group' && activeGroup?.pinned && (
            <div className="mb-1.5 flex items-center gap-2 rounded-2xl border border-amber-300/25 bg-amber-400/[0.08] px-3 py-1.5 text-[11px] text-amber-100">
              <Pin size={12} className="shrink-0" />
              <span className="min-w-0 flex-1 truncate">{activeGroup.pinned}</span>
            </div>
          )}
          {rec && (
            <div className="mb-1.5 flex items-center justify-center gap-2 rounded-full bg-rose-500/15 px-3 py-1 text-[11px] font-bold text-rose-200">
              <span className="h-2 w-2 animate-pulse rounded-full bg-rose-400" />
              {t('در حال ضبط پیام صوتی گروه…', 'Recording a group voice message…')} · {digits(String(recSecs))}s
            </div>
          )}
          <div ref={logRef} onScroll={onLogScroll} className={cn('club-chat-log mb-1.5 flex max-h-[216px] min-h-[84px] flex-col gap-1 overflow-x-hidden overflow-y-auto pe-16', tuneBool('chatFontBig', false) && 'chat-font-big')}>
            {/* ————— v81: کارت خوش‌آمد کادر از استودیو به‌روزرسانی ————— */}
            {roomKind === 'main' && tuneBool('chat2WelcomeCard', true) && tuneStr('chatWelcome', '').trim() !== '' && (
              <div className="chat-welcome mb-1 w-full rounded-2xl border border-amber-300/30 bg-amber-400/[0.08] px-3 py-2 text-[11.5px] font-bold text-amber-100" data-testid="chat-welcome">
                <Megaphone size={12} className="me-1 inline text-amber-300" />
                {tuneStr('chatWelcome', '')}
              </div>
            )}
            {/* ————— v92: چت خالی — پیام صادقانه، بدون هیچ پیام ساختگی ————— */}
            {msgs.length === 0 && (
              <div className="mt-auto w-full rounded-2xl border border-white/10 bg-black/25 px-3 py-2 text-center text-[11.5px] font-semibold text-white/55" data-testid="chat-empty">
                {t('اولین پیام را شما بنویسید 💬', 'Be the first to write 💬')}
              </div>
            )}
            <AnimatePresence initial={false}>
              {msgs.slice(-14).map((m, i) => (
                <motion.div
                  key={m.id}
                  layout
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  onDoubleClick={tuneBool('chat2DoubleTapLike', false) ? () => { sfx.coin(); app.showToast(t('قلب شما به پیام رسید ❤️', 'You liked this message ❤️'), 'success'); } : undefined}
                  className={cn('w-fit max-w-full min-w-0 rounded-2xl px-3 py-1 text-[12.5px] leading-snug backdrop-blur-md [overflow-wrap:anywhere]', i === 0 && 'mt-auto', m.gift ? 'bg-amber-500/25' : m.me ? (tuneStr('chatMyBubble', 'default') === 'default' ? 'bg-violet-500/35' : 'chat-bub-' + tuneStr('chatMyBubble', 'default')) : 'bg-black/35')}
                >
                  {/* v39: نشان لول کنار نام + چیپ قاب‌دار «کادر تیم بازی» برای پیام‌های کادر */}
                  {/* v43 فیکس باگ کادر تیم: پیام‌های خود ادمین بدون نشان لول و بدون چیپ کادر — نام تمیز */}
                  {/* v41: نام هر بازیکن کلیک‌پذیر است — کارت دوستی باز می‌شود */}
                  <span
                    className={cn('inline-flex max-w-full items-center gap-1.5 font-bold', !m.me && !m.gift && 'cursor-pointer hover:underline')}
                    style={{ color: m.color }}
                    onClick={() => openUserSheet(m.user)}
                    role={m.me || m.gift ? undefined : 'button'}
                  >
                  {/* v59: نام با قاب + آیکون سیستمی — تاج فقط ادمین، اسب/ستاره فقط ناظر، نشان فعال */}
                  {!isAdminOwn(m) && <LevelBadge level={msgLevel(m)} size="xs" />}
                  <span className="truncate" style={nameFx(m.user, isAdminOwn(m))}>{m.user}</span>
                  <HonorsMark name={m.user} adminOwn={isAdminOwn(m)} size={14} />
                    {isStaffMsg(m) && (
                      <span className="team-frame-chip">
                        <Crown size={9} />
                        <span>{t('کادر تیم بازی', 'Game Team')}</span>
                      </span>
                    )}
                    {app.isAdmin && m.me && <VerifiedTick size={11} />}
                  </span>{' '}
                  {m.voice ? <VoiceBubble url={m.voice.url} secs={m.voice.secs} me={m.me} /> : <span className="text-white/90">{m.text}</span>}
                  {tuneBool('chatTimestamps', true) && m.ts && (
                    <span className="chat-ts ms-1.5 align-middle text-[9px] font-bold text-white/40" dir="ltr">
                      {/* v82: قالب ساعت از استودیو — ۲۴ساعته، صفر ابتدای ساعت و ثانیه */}
                      {new Date(m.ts).toLocaleTimeString('fa-IR', {
                        hour: tuneBool('locClock24', true) ? '2-digit' : 'numeric',
                        minute: '2-digit',
                        second: tuneBool('locTsSeconds', false) ? '2-digit' : undefined,
                        hour12: !tuneBool('locClock24', true),
                      })}
                    </span>
                  )}
                </motion.div>
              ))}
            </AnimatePresence>
          </div>

          {/* ————— دوستان دنبال‌شده (پیگیری دوست برای بازی راحت‌تر) ————— */}
          <div className="mb-2">
            {app.friends.length > 0 ? (
              <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 py-1">
                {app.friends.map((f) => (
                  <div key={f.id} className="glass flex shrink-0 items-center gap-2 rounded-full py-1 pe-1 ps-1">
                    <span className="grid h-8 w-8 place-items-center rounded-full bg-linear-to-br from-violet-500 to-blue-600 text-[12px] font-bold">{(f.name || '?')[0]}</span>
                    <span className="max-w-[92px] truncate text-[11.5px] font-semibold">{f.name}</span>
                    {/* v39: نشان لول دوست */}
                    <LevelBadge level={demoLevelOf(f.name)} size="xs" />
                    <button
                      onClick={() => app.openClubHub('friends')}
                      disabled={hubOff}
                      className="btn-primary grid h-7 w-7 place-items-center rounded-full transition active:scale-90 disabled:opacity-40"
                      aria-label={`دعوت ${f.name}`}
                      title={`دعوت ${f.name} به بازی`}
                    >
                      <Send size={12} className="rtl:-scale-x-100" />
                    </button>
                    <button
                      onClick={() => app.setFriends(app.friends.filter((x) => x.id !== f.id))}
                      className="grid h-7 w-7 place-items-center rounded-full text-white/40 transition hover:text-rose-300"
                      aria-label={`لغو دنبال کردن ${f.name}`}
                      title="لغو دنبال کردن"
                    >
                      <UserPlus size={13} className="rotate-180" />
                    </button>
                  </div>
                ))}
                <button onClick={() => app.openClubHub('friends')} disabled={hubOff} className="glass-lite grid h-10 shrink-0 place-items-center rounded-full px-3.5 text-[11.5px] font-semibold text-white/75 transition active:scale-95 disabled:opacity-40">
                  <UserPlus size={14} />
                </button>
              </div>
            ) : (
              <button onClick={() => app.openClubHub('friends')} disabled={hubOff} className="glass mb-0 flex w-full items-center gap-2.5 rounded-[18px] px-3 py-2 text-start transition active:scale-[0.98] disabled:opacity-60">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-white/80">
                  <UserPlus size={16} />
                </span>
                <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold text-white/85">{t('دوستانت را دنبال کن تا راحت‌تر بازی کنید', 'Follow your friends to play together faster')}</span>
                <span className="text-[11px] font-bold text-emerald-300">{t('دنبال کردن', 'Follow')}</span>
              </button>
            )}
          </div>

          {/* ————— v81: نوار ایموجی سریع از استودیو به‌روزرسانی ————— */}
          {tuneBool('chatEmojiBar', true) && !chatMuted && (
            <div className="no-scrollbar mb-1.5 flex justify-center gap-1 overflow-x-auto" data-testid="chat-emoji-bar">
              {['😂', '🔥', '👏', '💪', '🎯', '🏆', '💎', '🙏'].map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => {
                    setText((tx) => (tx + em).slice(0, Math.max(60, Math.round(tuneNum('chatMaxLen', 280)))));
                    composerRef.current?.focus();
                  }}
                  className="glass-lite grid h-7 w-7 shrink-0 place-items-center rounded-full text-[13px] transition active:scale-90"
                  aria-label={em}
                >
                  {em}
                </button>
              ))}
            </div>
          )}

          <form onSubmit={send} className="flex items-center gap-2">
            <div className="glass flex min-h-[48px] min-w-0 flex-1 items-center rounded-[22px] py-1.5 pe-1.5 ps-4">
              {canModerate && (
                <span
                  className="me-2 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-sky-400/15 text-sky-300"
                  title={t('دسترسی ناظر — دستورات /mute و /ban فعال است', 'Moderator access — /mute and /ban are enabled')}
                >
                  <Shield size={13} />
                </span>
              )}
              {/* v71: ورودی چندخطی — وقتی خط اول پر شد متن به خط دوم می‌رود (تا ۴ خط)؛
                  Enter ارسال می‌کند و Shift+Enter خط تازه می‌سازد — فیکس بیرون‌زدن متن هنگام تایپ */}
              <textarea
                ref={composerRef}
                rows={1}
                value={text}
                maxLength={Math.max(60, Math.round(tuneNum('chatMaxLen', 280)))}
                data-testid="club-composer"
                onChange={(e) => {
                  setText(e.target.value);
                  e.target.style.height = 'auto';
                  e.target.style.height = `${Math.min(e.target.scrollHeight, 96)}px`;
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && tuneBool('chatEnterSend', true)) {
                    e.preventDefault();
                    (e.currentTarget.form as HTMLFormElement | null)?.requestSubmit();
                  }
                }}
                placeholder={
                  !app.live && (roomKind === 'main' || roomKind === 'room')
                    ? t('برای گفت‌وگو باید به سرور وصل باشید', 'Connect to the server to chat')
                    : roomKind === 'dm'
                    ? t('به دوستت پیام بدهید…', 'Message your friend…')
                    : roomKind === 'group'
                      ? amGroupOwner
                        ? t('پیام یا دستور گروه (/mute، /kick، /pin، /close)…', 'Message or group command (/mute, /kick, /pin, /close)…')
                        : t('پیام به گروه…', 'Message the group…')
                      : chatDisabled
                        ? t('چت کلاب غیرفعال است', 'Club chat is disabled')
                        : chatMuted
                          ? t('چت شما محدود است', 'Your chat is restricted')
                          : canModerate
                            ? t('پیام یا دستور (/mute، /ban)…', 'Message or command (/mute, /ban)…')
                            : t('یه چیزی بگو...', 'Say something...')
                }
                disabled={chatMuted || (!app.live && (roomKind === 'main' || roomKind === 'room')) || (chatDisabled && !canModerate && roomKind !== 'dm' && roomKind !== 'group')}
                className="club-composer min-w-0 flex-1 resize-none bg-transparent text-[14px] leading-relaxed outline-none placeholder:text-white/40 disabled:opacity-50"
              />
              <button type="submit" aria-label="Send" disabled={chatMuted || (!app.live && (roomKind === 'main' || roomKind === 'room')) || (chatDisabled && !canModerate && roomKind !== 'dm' && roomKind !== 'group')} className="btn-primary grid h-9 w-9 shrink-0 place-items-center rounded-full disabled:opacity-50">
                <Send size={15} className="rtl:-scale-x-100" />
              </button>
            </div>
            {/* ————— v44: میکروفون فقط در گروه‌های شخصی ————— */}
            {roomKind === 'group' && activeGroup ? (
              rec ? (
                <button type="button" onClick={stopRec} className="glass grid h-12 w-12 shrink-0 place-items-center rounded-full bg-rose-500/25 text-rose-300 mic-pulse" title={t('پایان ضبط و ارسال', 'Stop & send')}>
                  <Square size={17} />
                </button>
              ) : (
                <button type="button" onClick={() => void startRec()} className="glass grid h-12 w-12 shrink-0 place-items-center rounded-full text-emerald-300" title={t('پیام صوتی — فقط گروه‌های شخصی', 'Voice message — personal groups only')}>
                  <Mic size={18} />
                </button>
              )
            ) : (
              ['🔥', '💎'].map((e) => (
                <button type="button" key={e} onClick={() => react(e)} className="glass grid h-12 w-12 shrink-0 place-items-center rounded-full text-[20px] transition active:scale-90">
                  {e}
                </button>
              ))
            )}
          </form>
        </div>
      )}

      {/* side actions (فقط در چت روم — در لابی جای فهرست را می‌گیرند) */}
      {view === 'chat' && (
        <div className="absolute end-3 top-[38%] z-20 flex -translate-y-1/2 flex-col items-center gap-4">
          {[
            { icon: <Heart size={22} className="fill-rose-500 text-rose-500" />, label: compact(48210), on: () => react('❤️') },
            { icon: <Trophy size={22} className="text-amber-300" />, label: t('تورنومنت', 'Tournament'), on: () => app.open('tournament') },
            { icon: <Crown size={22} className="text-sky-300" />, label: t('افتخارات', 'Fame'), on: () => { app.setProfileTab('progress'); app.navigate('profile'); } },
          ].map((a, i) => (
            <button key={i} onClick={a.on} className="flex flex-col items-center gap-1 transition active:scale-90">
              <span className="glass grid h-12 w-12 place-items-center rounded-full">{a.icon}</span>
              <span className="text-[11px] font-semibold tabular-nums drop-shadow">{a.label}</span>
            </button>
          ))}
        </div>
      )}

      {/* floating reactions */}
      <div className="pointer-events-none absolute bottom-[240px] end-4 z-20 h-[300px] w-16">
        <AnimatePresence>
          {floaters.map((f) => (
            <motion.span
              key={f.id}
              className="absolute bottom-0 left-1/2 text-[26px]"
              initial={{ y: 0, x: 0, opacity: 0, scale: 0.4 }}
              animate={{ y: -280, x: [0, f.x, f.x * 0.4, f.x], opacity: [0, 1, 1, 0], scale: [0.4, 1.15, 1, 0.9] }}
              exit={{ opacity: 0 }}
              transition={{ duration: 2.3, ease: 'easeOut' }}
            >
              {f.e}
            </motion.span>
          ))}
        </AnimatePresence>
      </div>
      <div className="pointer-events-none absolute -bottom-10 -start-10 h-56 w-56 rounded-full bg-violet-600/25 blur-3xl" />

      {/* ————— v41: شیت ساخت لابی بازی ————— */}
      <AnimatePresence>
        {createOpen && (
          <motion.div
            className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 backdrop-blur-[6px] sm:items-center sm:p-4"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setCreateOpen(false)}
          >
            <motion.div
              className="glass-dark w-full max-w-[400px] rounded-t-[30px] p-4 sm:rounded-[30px]"
              initial={{ y: 60, opacity: 0, scale: 0.97 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 40, opacity: 0, scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 340, damping: 30 }}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-label={t('ساخت لابی بازی', 'Create game lobby')}
            >
              <div className="flex items-center gap-2">
                <span className="grid h-10 w-10 place-items-center rounded-2xl bg-linear-to-br from-violet-500 to-indigo-600">
                  <Plus size={20} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[15.5px] font-extrabold">{t('ساخت لابی بازی', 'Create a game lobby')}</div>
                  <div className="text-[11px] text-white/55">{t('میز تو در فهرست همهٔ بازیکن‌ها دیده می‌شود', 'Your table shows up in every player’s lobby list')}</div>
                </div>
                <button onClick={() => setCreateOpen(false)} aria-label={t('بستن', 'Close')} className="grid h-8 w-8 place-items-center rounded-full bg-black/50 text-white/80 ring-1 ring-white/15 transition active:scale-90">
                  <X size={15} />
                </button>
              </div>

              {/* انتخاب بازی — v51: بازی‌های بسته از مرکز مدیریت اینجا بسته‌اند */}
              <div className="mt-3.5 text-[12px] font-bold text-white/65">{t('بازی میز', 'Table game')}</div>
              <div className="mt-2 grid grid-cols-5 gap-1.5">
                {(Object.keys(GAME_NAME) as LobbyGame[]).map((g) => {
                  const open = gameOpen(g);
                  return (
                    <button
                      key={g}
                      data-testid={`lobby-game-${g}`}
                      onClick={() => {
                        if (!open) {
                          sfx.illegal();
                          app.showToast(t('میزهای این بازی به دستور مدیریت بسته است', 'Tables for this game are closed by management'), 'info');
                          return;
                        }
                        sfx.click();
                        setNewGame(g);
                      }}
                      className={cn(
                        'relative flex flex-col items-center gap-1 rounded-2xl border p-2 transition active:scale-95',
                        !open
                          ? 'border-white/10 bg-black/40 opacity-45'
                          : newGame === g
                            ? 'border-violet-400/60 bg-violet-500/20'
                            : 'border-white/10 bg-black/25 hover:bg-white/[0.06]',
                      )}
                    >
                      <GameLogo id={g} size={38} />
                      <span className="w-full truncate text-center text-[9.5px] font-bold text-white/75">{GAME_NAME[g][lang === 'fa' ? 'fa' : 'en']}</span>
                      {!open && (
                        <span data-testid={`game-closed-${g}`} className="absolute -top-1.5 start-1/2 -translate-x-1/2 rtl:translate-x-1/2 rounded-full bg-rose-500/90 px-1.5 py-px text-[8px] font-black text-white shadow">
                          {t('بسته', 'Closed')}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* ظرفیت */}
              <div className="mt-3.5 text-[12px] font-bold text-white/65">{t('ظرفیت میز', 'Table capacity')}</div>
              <div className="mt-2 flex gap-2">
                {([2, 4] as const).map((c) => (
                  <button
                    key={c}
                    onClick={() => { sfx.click(); setNewCap(c); }}
                    className={cn('flex h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl border text-[13px] font-bold transition active:scale-95', newCap === c ? 'border-violet-400/60 bg-violet-500/20' : 'border-white/10 bg-black/25 text-white/60')}
                  >
                    <Users size={15} /> {digits(String(c))} {c === 2 ? t('نفره', 'players') : t('نفره', 'players')}
                  </button>
                ))}
              </div>

              {/* نوع میز */}
              <div className="mt-3.5 text-[12px] font-bold text-white/65">{t('نوع میز', 'Table type')}</div>
              <div className="mt-2 flex gap-2">
                {([
                  { v: 'free' as const, label: t('آزاد — برای تفریح', 'Casual — just fun') },
                  { v: 'points' as const, label: t('امتیازی — رقابتی', 'Ranked — competitive') },
                ]).map((s) => (
                  <button
                    key={s.v}
                    onClick={() => { sfx.click(); setNewStake(s.v); }}
                    className={cn('flex h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl border px-2 text-[12px] font-bold transition active:scale-95', newStake === s.v ? 'border-amber-300/50 bg-amber-400/15 text-amber-100' : 'border-white/10 bg-black/25 text-white/60')}
                  >
                    <Zap size={14} className={newStake === s.v ? 'text-amber-300' : ''} /> {s.label}
                  </button>
                ))}
              </div>

              {/* v51: بنر زمان‌بندی شروع میزها — تا ساعت تعیین‌شده از مرکز مدیریت، ساخت میز بسته است */}
              {schedBlocking && (
                <div data-testid="create-sched-banner" className="mt-3.5 flex items-center gap-2 rounded-2xl border border-amber-300/35 bg-amber-400/10 px-3 py-2.5 text-[11.5px] font-bold text-amber-100">
                  <Timer size={14} className="shrink-0 text-amber-300" />
                  {t(`شروع میزها از ساعت ${digits(schedLabel)} به دستور مدیریت است — تا آن زمان ساخت و ورود میز بسته است.`, `Tables start at ${schedLabel} per management — creating & joining is locked until then.`)}
                </div>
              )}

              <button
                onClick={() => void createRoom()}
                disabled={schedBlocking || !gameOpen(newGame) || creating || !app.live}
                data-testid="create-lobby-btn"
                className="btn-primary mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-[14px] font-extrabold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {schedBlocking ? (
                  <>
                    <Timer size={17} />
                    {t(`بسته تا ساعت ${digits(schedLabel)}`, `Locked until ${schedLabel}`)}
                  </>
                ) : (
                  <>
                    <Check size={17} />
                    {t('ساخت لابی — میزت آماده است', 'Create lobby — your table is ready')}
                  </>
                )}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ————— v42: شیت ساخت چت‌روم جدید — فقط مدیریت کلاب ————— */}
      <AnimatePresence>
        {roomSheetOpen && (
          <motion.div
            className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 backdrop-blur-[6px] sm:items-center sm:p-4"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setRoomSheetOpen(false)}
          >
            <motion.div
              className="glass-dark w-full max-w-[400px] rounded-t-[30px] p-4 sm:rounded-[30px]"
              initial={{ y: 60, opacity: 0, scale: 0.97 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 40, opacity: 0, scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 340, damping: 30 }}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-label={t('ساخت چت روم جدید', 'Create a new chat room')}
            >
              <div className="flex items-center gap-2">
                <span className="grid h-10 w-10 place-items-center rounded-2xl bg-linear-to-br from-indigo-500 to-blue-600 text-[18px]">
                  <MessageCircle size={19} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[15.5px] font-extrabold">{t('ساخت چت روم جدید', 'Create a new chat room')}</div>
                  <div className="text-[11px] text-white/55">{t('اتاق تازه در فهرست گفت‌وگوی همهٔ بازیکن‌ها دیده می‌شود', 'The new room shows up in every player’s chats list')}</div>
                </div>
                <button onClick={() => setRoomSheetOpen(false)} aria-label={t('بستن', 'Close')} className="grid h-8 w-8 place-items-center rounded-full bg-black/50 text-white/80 ring-1 ring-white/15 transition active:scale-90">
                  <X size={15} />
                </button>
              </div>

              {/* نام اتاق */}
              <div className="mt-3.5 text-[12px] font-bold text-white/65">{t('اسم چت‌روم', 'Room name')}</div>
              <input
                value={newRoomName}
                onChange={(e) => setNewRoomName(e.target.value)}
                maxLength={CLUB_ROOM_NAME_MAX}
                placeholder={t('مثلاً: سالن گپ و گله', 'e.g. The hangout room')}
                className="mt-2 flex h-12 w-full items-center rounded-2xl border border-white/12 bg-black/30 px-4 text-[14px] font-semibold outline-none ring-violet-400/50 transition placeholder:text-white/35 focus:ring-2"
              />

              {/* آیکون اتاق */}
              <div className="mt-3.5 text-[12px] font-bold text-white/65">{t('آیکون اتاق', 'Room icon')}</div>
              <div className="mt-2 grid grid-cols-6 gap-1.5">
                {['💬', '🎮', '👑', '🎲', '⚽', '🃏', '🏆', '🎧', '🔥', '💎', '🎬', '☕'].map((e) => (
                  <button
                    key={e}
                    onClick={() => { sfx.click(); setNewRoomIcon(e); }}
                    className={cn('grid h-11 place-items-center rounded-2xl border text-[19px] transition active:scale-90', newRoomIcon === e ? 'border-violet-400/60 bg-violet-500/20' : 'border-white/10 bg-black/25')}
                  >
                    {e}
                  </button>
                ))}
              </div>

              {/* v65: دروازهٔ سطح (رنک) — فقط بازیکنان با لِول کافی می‌توانند وارد شوند */}
              <div className="mt-3.5 text-[12px] font-bold text-white/65">
                {t('دروازهٔ سطح اتاق — بر اساس رنک بازیکنان', 'Room level gate — by player rank')}
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {CLUB_ROOM_LEVELS.map((lv) => (
                  <button
                    key={lv}
                    onClick={() => { sfx.click(); setNewRoomLevel(lv); }}
                    className={cn('flex items-center gap-1 rounded-full px-3 py-2 text-[11.5px] font-bold transition active:scale-95', newRoomLevel === lv ? 'bg-emerald-500/25 text-emerald-100 ring-1 ring-emerald-400/40' : 'bg-white/[0.06] text-white/60 ring-1 ring-white/10')}
                  >
                    {lv === 0 ? <Users size={12} /> : <Lock size={11} />}
                    {lv === 0 ? t('بدون محدودیت', 'No limit') : t(`سطح ${digits(String(lv))}+`, `Lv ${lv}+`)}
                  </button>
                ))}
              </div>
              {newRoomLevel > 0 && (
                <div className="mt-1.5 text-[11px] leading-relaxed text-amber-200/80">
                  {t(`فقط بازیکنان با سطح ${digits(String(newRoomLevel))} به بالا می‌توانند وارد شوند؛ سطح شما الان ${digits(String(myLevel))} است.`, `Only level ${newRoomLevel}+ players can enter; you are currently level ${myLevel}.`)}
                </div>
              )}

              <button onClick={createChatRoom} className="btn-primary mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-[14px] font-extrabold transition active:scale-[0.98]">
                <Check size={17} />
                {t('ساخت چت‌روم — آماده است', 'Create room — done')}
              </button>
              <div className="mt-2 text-center text-[10px] text-white/40">
                {t('حذف چت‌روم هم از همین فهرست، فقط با دست مدیریت ممکن است', 'Rooms can only be deleted from this list, and only by management')}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ————— v44: شیت ساخت گروه شخصی — نام، آیکون، خوش‌آمد و اعضا ————— */}
      <AnimatePresence>
        {groupSheetOpen && (
          <motion.div
            className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 backdrop-blur-[6px] sm:items-center sm:p-4"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setGroupSheetOpen(false)}
          >
            <motion.div
              className="glass-dark max-h-[86%] w-full max-w-[400px] overflow-y-auto rounded-t-[30px] p-4 sm:rounded-[30px]"
              initial={{ y: 60, opacity: 0, scale: 0.97 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 40, opacity: 0, scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 340, damping: 30 }}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-label={t('ساخت گروه شخصی', 'Create a personal group')}
            >
              <div className="flex items-center gap-2">
                <span className="grid h-10 w-10 place-items-center rounded-2xl bg-linear-to-br from-amber-500 to-rose-600 text-[18px]">👥</span>
                <div className="min-w-0 flex-1">
                  <div className="text-[15.5px] font-extrabold">{t('ساخت گروه شخصی', 'Create a personal group')}</div>
                  <div className="text-[11px] text-white/55">{t('شما میزبان گروه می‌شوید — دستورهای گروه فقط با شماست و میکروفون فعال است', 'You become the host — group commands are yours and the microphone is enabled')}</div>
                </div>
                <button onClick={() => setGroupSheetOpen(false)} aria-label={t('بستن', 'Close')} className="grid h-8 w-8 place-items-center rounded-full bg-black/50 text-white/80 ring-1 ring-white/15 transition active:scale-90">
                  <X size={15} />
                </button>
              </div>

              <div className="mt-3.5 text-[12px] font-bold text-white/65">{t('اسم گروه', 'Group name')}</div>
              <input
                value={grName}
                onChange={(e) => setGrName(e.target.value)}
                maxLength={GROUP_NAME_MAX}
                placeholder={t('مثلاً: جمع رفقا', 'e.g. The crew')}
                className="mt-2 flex h-12 w-full items-center rounded-2xl border border-white/12 bg-black/30 px-4 text-[14px] font-semibold outline-none ring-violet-400/50 transition placeholder:text-white/35 focus:ring-2"
              />

              <div className="mt-3.5 text-[12px] font-bold text-white/65">{t('آیکون گروه', 'Group icon')}</div>
              <div className="mt-2 grid grid-cols-5 gap-1.5">
                {GROUP_ICONS.map((e) => (
                  <button
                    key={e}
                    onClick={() => { sfx.click(); setGrIcon(e); }}
                    className={cn('grid h-11 place-items-center rounded-2xl border text-[19px] transition active:scale-90', grIcon === e ? 'border-violet-400/60 bg-violet-500/20' : 'border-white/10 bg-black/25')}
                  >
                    {e}
                  </button>
                ))}
              </div>

              <div className="mt-3.5 text-[12px] font-bold text-white/65">{t('پیام خوش‌آمد (اختیاری)', 'Welcome message (optional)')}</div>
              <input
                value={grWelcome}
                onChange={(e) => setGrWelcome(e.target.value)}
                maxLength={140}
                placeholder={t('مثلاً: به جمع ما خوش اومدید 🎉', 'e.g. Welcome aboard 🎉')}
                className="mt-2 flex h-12 w-full items-center rounded-2xl border border-white/12 bg-black/30 px-4 text-[13px] font-semibold outline-none ring-violet-400/50 transition placeholder:text-white/35 focus:ring-2"
              />

              <div className="mt-3.5 text-[12px] font-bold text-white/65">{t('اعضا (از دوستان و بازیکنان باشگاه)', 'Members (from friends & club players)')}</div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {groupCandidateNames.map((u) => {
                  const on = grMembers.includes(u);
                  return (
                    <button
                      key={u}
                      onClick={() => { sfx.click(); setGrMembers((l) => (on ? l.filter((x) => x !== u) : [...l, u])); }}
                      className={cn('flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-bold transition active:scale-95', on ? 'bg-emerald-500/25 text-emerald-100 ring-1 ring-emerald-400/40' : 'bg-white/[0.06] text-white/60 ring-1 ring-white/10')}
                    >
                      {on ? <Check size={11} /> : <Plus size={11} />} {u}
                    </button>
                  );
                })}
              </div>

              <button onClick={createGroupNow} className="btn-primary mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-[14px] font-extrabold transition active:scale-[0.98]">
                <Check size={17} />
                {t('ساخت گروه — میزبان خودت', 'Create group — you are the host')}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ————— v65: منوی مدیریت — کادر روی نام بازیکن می‌زند — هشدار/میوت/بن با جزئیات ————— */}
      {modMenu && canModerate && (
        <ModMenuSheet
          name={modMenu}
          selfName={myName}
          roleLabel={modRole === 'owner' ? t('مالک', 'owner') : modRole === 'manager' ? t('مدیر ارشد', 'manager') : t('ناظر', 'moderator')}
          isMuted={mutedNames.some((x) => sameName(x, modMenu)) || !!activeTimedMuteFor(modMenu)}
          isBanned={bannedNames.some((x) => sameName(x, modMenu))}
          onClose={() => setModMenu(null)}
          onWarn={(reason, deduct) => warnPlayer(modMenu, reason, app.name?.trim() || t('مدیر', 'Admin'), modRole === 'owner' ? t('مالک', 'owner') : modRole === 'manager' ? t('مدیر ارشد', 'manager') : t('ناظر', 'moderator'), activeRoom, deduct)}
          onMute={(minutes, reason, deduct) => modMute(modMenu, minutes, reason, deduct)}
          onUnmute={() => modUnmute(modMenu)}
          onBan={(durId, reason, deduct) => modBan(modMenu, durId, reason, deduct)}
          onUnban={() => modUnban(modMenu)}
          onCredit={(delta, reason) => modCredit(modMenu, delta, reason)}
          onOpenProfile={() => openProfileOf(modMenu)}
          /* v71: یادداشت مدیریتی روی بازیکن — ذخیره + دفتر فعالیت + پیام سیستمی */
          onNote={(note) => {
            const me = app.name?.trim() || t('مدیر', 'Admin');
            setPlayerNote(modMenu, note, me);
            pushModLog({ actor: me, role: modRoleLabel(), action: 'note', target: modMenu, detail: note ? note : 'حذف یادداشت' });
            pushMsg(activeRoomRef.current, sysMsg(t(`📝 یادداشت مدیریت برای ${modMenu} ${note ? 'به‌روز شد' : 'پاک شد'} (${me})`, `📝 Staff note for ${modMenu} ${note ? 'updated' : 'cleared'} (${me})`)));
            app.showToast(note ? t('یادداشت مدیریت ذخیره شد', 'Staff note saved') : t('یادداشت پاک شد', 'Note cleared'), 'success');
          }}
        />
      )}

      {/* ————— v61: پروفایل عمومی بازیکن به سبک اینستاگرام — دنبال کردن، رنک‌ها، افتخارات، ابزار ناظر ————— */}
      {userSheet && (
        <PublicProfileSheet
          name={userSheet}
          selfName={myName}
          adminOwn={app.isAdmin && sameName(userSheet, app.user.username)}
          onClose={() => setUserSheet(null)}
          onInvite={() => app.openClubHub('quick')}
          onModerate={() => { const nm = userSheet; setUserSheet(null); setModMenu(nm); }}
          onDm={canDmWith(userSheet) ? (nm) => { setUserSheet(null); openChat(dmIdOf(nm)); } : undefined}
          onDmLocked={onDmLocked}
        />
      )}

      {/* ————— v61: دایرکتوری همهٔ بازیکنان — جستجو + دنبال کردن به سبک اینستاگرام ————— */}
      <AnimatePresence>
        {dirOpen && (
          <motion.div
            className="fixed inset-0 z-[82] flex items-end justify-center bg-black/75 backdrop-blur-[6px] sm:items-center"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setDirOpen(false)}
          >
            <motion.div
              className="dir-sheet w-full max-w-[420px]"
              initial={{ opacity: 0, y: 40, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 26, scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 300, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-label={t('همهٔ بازیکنان باشگاه', 'All club players')}
            >
              <div className="flex items-center gap-2 border-b border-white/10 px-4 pb-3 pt-4">
                <Users size={16} className="shrink-0 text-emerald-300" />
                <b className="flex-1 text-[14px] font-extrabold">{t('همهٔ بازیکنان باشگاه', 'All club players')}</b>
                <button onClick={() => setDirOpen(false)} aria-label={t('بستن', 'Close')} className="grid h-8 w-8 place-items-center rounded-full bg-black/50 text-white/80 ring-1 ring-white/15 transition active:scale-90">
                  <X size={15} />
                </button>
              </div>
              <div className="px-4 pt-3">
                <div className="flex h-10 items-center gap-2 rounded-2xl border border-white/12 bg-black/30 px-3">
                  <Search size={14} className="shrink-0 text-white/40" />
                  <input
                    value={dirQuery}
                    onChange={(e) => setDirQuery(e.target.value)}
                    placeholder={t('جستجوی نام بازیکن…', 'Search a player name…')}
                    className="w-full bg-transparent text-[12.5px] font-semibold outline-none placeholder:text-white/35"
                  />
                </div>
              </div>
              <div className="dir-list mt-2 max-h-[52vh] overflow-y-auto px-2 pb-3">
                {dirMembers.map((mb) => {
                  const fnow = isFollowing(mb.name, app.name);
                  return (
                    <div key={mb.name} className="dir-row lobby-row flex items-center gap-2.5 rounded-2xl px-2.5 py-2">
                      <button onClick={() => { setDirOpen(false); openUserSheet(mb.name); }} className="flex min-w-0 flex-1 items-center gap-2.5 text-start">
                        <span className="relative shrink-0">
                          <img src={avatarOf(mb.name)} onError={(e) => { e.currentTarget.src = fakeAvatarOf(mb.name); }} alt="" draggable={false} className="h-10 w-10 rounded-full object-cover ring-1 ring-white/15" />
                          <i className="member-dot" aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[12.5px] font-extrabold text-white/85" style={nameFx(mb.name)}>{mb.name}</span>
                          <span className="mt-0.5 flex items-center gap-1.5">
                            <LevelBadge level={mb.level} size="xs" />
                            <span className="text-[10px] font-bold text-white/45">{digits(String(followersOf(mb.name)))} {t('دنبال‌کننده', 'followers')}</span>
                          </span>
                        </span>
                      </button>
                      {mb.self ? (
                        <span className="dir-self text-[10.5px] font-bold">{t('شما', 'You')}</span>
                      ) : (
                        <button
                          onClick={() => { sfx.click(); if (fnow) unfollowMember(mb.name, app.name); else followMember(mb.name, app.name); }}
                          data-testid={`dir-follow-${mb.name}`}
                          className={`dir-follow ${fnow ? 'is-on' : ''}`}
                        >
                          {fnow ? <Check size={12} /> : <UserPlus size={12} />}
                          {fnow ? t('دنبال‌شده', 'Following') : t('دنبال', 'Follow')}
                        </button>
                      )}
                    </div>
                  );
                })}
                {dirMembers.length === 0 && <div className="px-4 py-6 text-center text-[12px] text-white/45">{t('بازیکنی با این نام پیدا نشد', 'No player with this name')}</div>}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ————— v39: پنل قاب‌طلای «کادر تیم بازی» — ستون‌های باشگاه آنلاین —————
           v82: گیت ViP — فقط اعضای اکانت ویژه پنل را می‌بینند */}
      <AnimatePresence>
        {teamOpen && myVipOn && (
          <motion.div
            className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-4 backdrop-blur-[6px]"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setTeamOpen(false)}
          >
            <motion.div
              className="team-panel w-full max-w-[400px]"
              initial={{ opacity: 0, y: 28, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-label={t('کادر تیم بازی', 'Game Team Crew')}
            >
              <div className="relative">
                <button onClick={() => setTeamOpen(false)} aria-label={t('بستن', 'Close')} className="absolute -top-2 -end-2 z-10 grid h-8 w-8 place-items-center rounded-full bg-black/60 text-white/80 ring-1 ring-white/20 transition hover:text-white active:scale-90">
                  <X size={15} />
                </button>
                <div className="team-frame-title">
                  <Crown size={17} className="shrink-0 text-amber-300" />
                  <span className="truncate">{t('کادر تیم بازی', 'Game Team Crew')}</span>
                </div>
                <p className="mt-2 text-center text-[11px] leading-relaxed text-white/55">
                  {t('ستون‌های باشگاه آنلاین بمب — پیام‌های این کادر در چت با قاب طلای «کادر تیم بازی» مشخص می‌شود', 'The pillars of BombClub Online — this crew’s chat messages carry the golden «Game Team» frame')}
                </p>

                <div className="mt-3.5 space-y-2">
                  {/* مالک / حساب ادمین این دستگاه — v82: با کلید استودیو */}
                  <div className={cn('team-row', !tuneBool('crewOwnerRow', true) && 'hidden')}>
                    <span className="team-ava">
                      {app.isAdmin ? (
                        <img src={supportBot.img || IMG.ghostAdmin} alt="" draggable={false} />
                      ) : (
                        <Crown size={17} className="text-amber-200" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1 text-[13px] font-bold">
                        <span className="truncate">{ownerName}</span>
                        <VerifiedTick size={12} />
                      </div>
                      <div className="text-[10.5px] font-semibold text-white/55">{ROLE_LABEL[ownerRole]}</div>
                    </div>
                    {tuneBool('crewLiveDot', true) && <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-emerald-400" />}
                    {tuneBool('crewLevelBadges', true) && <LevelBadge level={ownerLevel} size="sm" />}
                  </div>

                  {/* حساب‌های مدیریتی اعطاشده — v82: با کلید استودیو */}
                  {tuneBool('crewAccountsRow', true) && app.admin.accounts.map((a) => (
                    <div key={a.id} className="team-row">
                      <span className="team-ava team-ava-alt">{(a.name || '?').trim()[0]}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1 text-[13px] font-bold">
                          <span className="truncate">{a.name}</span>
                        </div>
                        <div className="text-[10.5px] font-semibold text-white/55">{ROLE_LABEL[a.role]}</div>
                      </div>
                      {tuneBool('crewLevelBadges', true) && <LevelBadge level={demoLevelOf(a.name)} size="sm" />}
                    </div>
                  ))}

                  {/* بمب بات — دستیار نظارتی کلاب — v82: با کلید استودیو */}
                  <div className={cn('team-row', !tuneBool('crewBotRow', true) && 'hidden')}>
                    <span className="team-ava team-ava-bot">
                      <Bot size={17} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1 text-[13px] font-bold">
                        <span className="truncate">{t('بمب بات', 'BombBot')}</span>
                        <VerifiedTick size={12} />
                      </div>
                      <div className="text-[10.5px] font-semibold text-white/55">{t('دستیار هوشمند نظارتی', 'Smart supervising assistant')}</div>
                    </div>
                    {tuneBool('crewLiveDot', true) && <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-sky-400" />}
                  </div>
                </div>

                <div className={cn('mt-3.5 rounded-2xl border border-amber-300/20 bg-amber-400/[0.07] px-3 py-2 text-[10.5px] leading-relaxed text-amber-100/80', !tuneBool('crewFootNote', true) && 'hidden')}>
                  {t('هر عضو کادر نشان لول خودش را دارد؛ تاج افسانه‌ای فقط برای لول ۱۰۰ به بالا است.', 'Every crew member wears their own level badge; the legendary crown is reserved for level 100 and beyond.')}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
