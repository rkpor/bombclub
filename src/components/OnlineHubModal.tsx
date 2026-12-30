import { FormEvent, useEffect, useRef, useState } from "react";
import { GAME_MODES, GameMode, MODE_MAP, MODE_EN } from "../game/modes";
import { useLang } from "../lib/i18n";
import { AVATARS } from "../lib/data";
import { ChatMessage } from "../game/chat";
import {
  FailReason,
  Friend,
  NetRoom,
  NetState,
  QueueView,
  onlineSupported,
  profileLink,
  roomLink,
} from "../game/online";
import { sfx } from "../game/sound";
import { I } from "./icons";

export type HubTab = "quick" | "join" | "friends";

export interface HostConfig {
  game: GameMode;
  hands: number; // 0 = full match / single game
  role: "opponent" | "partner";
  humans: 2 | 4;
}

const QUICK_HANDS: Record<GameMode, number> = { hokm: 3, spades: 3, shelem: 3, backgammon: 0 };
const ONLINE_MODES = GAME_MODES;

export function reasonText(r: FailReason, t: (fa: string, en: string) => string): string {
  switch (r) {
    case "timeout": return t("اتصال برقرار نشد (زمان تمام شد). اینترنت را بررسی کنید و دوباره تلاش کنید.", "Connection failed (timed out). Check your internet and try again.");
    case "room-not-found": return t("میزى با این کد پیدا نشد. کد 5 حرفی را از دوستتان بپرسید.", "No table found for this code. Ask your friend for the 5-letter code.");
    case "network": return t("سرویس اتصال در دسترس نیست. کمی بعد دوباره تلاش کنید.", "The connection service is unavailable. Try again shortly.");
    case "unsupported": return t("مرورگر شما از بازی آنلاین پشتیبانی نمی‌کند (WebRTC).", "Your browser does not support online play (WebRTC).");
    case "dropped": return t("اتصال قطع شد.", "The connection dropped.");
    case "room-in-use": return t("این کد میز همین حالا در حال استفاده است.", "This table code is currently in use.");
    case "room-full": return t("این میز پر است.", "This table is full.");
    case "peer-left": return t("دوست شما میز را ترک کرد.", "Your friend left the table.");
    case "cancelled": return t("لغو شد.", "Cancelled.");
    default: return "";
  }
}

const handsLabel = (room: NetRoom, t: (fa: string, en: string) => string) =>
  room.hands
    ? t(`مسابقهٔ ${room.hands} دسته`, `${room.hands}-hand match`)
    : room.game === "backgammon" ? t("تک‌بازی", "Single game") : t("مسابقهٔ کامل", "Full match");

/* ————— v94: چت اتاق انتظار — کاربران قبل از شروع مسابقه راحت با هم حرف می‌زنند ————— */
function HubChat({ messages, onSend }: { messages: ChatMessage[]; onSend: (text: string) => void }) {
  const { t } = useLang();
  const [draft, setDraft] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages.length]);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean) return;
    onSend(clean);
    setDraft("");
  };
  return (
    <div className="hub-chat" data-testid="hub-chat">
      <div className="hub-chat-head">💬 {t("چت میز — با بازیکن واقعی حرف بزنید", "Table chat — talk to the real player")}</div>
      <div className="hub-chat-list" ref={listRef}>
        {messages.length === 0 ? (
          <div className="hub-chat-sys">{t("از این‌جا قبل از شروع مسابقه با حریف واقعی صحبت کنید — پیام بلافاصله می‌رسد.", "Talk with your real opponent here before the match starts — messages arrive instantly.")}</div>
        ) : (
          messages.map((m) =>
            m.seat === "system" ? (
              <div key={m.id} className="hub-chat-sys">{m.text}</div>
            ) : (
              <div key={m.id} className={`hub-chat-msg ${m.seat === 0 ? "mine" : ""}`}>
                {m.seat !== 0 && <span className="hc-sender">{m.sender}</span>}
                <span className="hc-bubble">{m.text}</span>
              </div>
            )
          )
        )}
      </div>
      <form className="hub-chat-form" onSubmit={submit}>
        <input
          className="hub-chat-input"
          value={draft}
          maxLength={160}
          placeholder={t("پیامی بنویسید…", "Write a message…")}
          onChange={(e) => setDraft(e.target.value)}
        />
        <button type="submit" className={`hub-chat-send ${draft.trim() ? "ready" : ""}`} aria-label={t("ارسال", "Send")}>{I.send}</button>
      </form>
    </div>
  );
}

export function OnlineHubModal(props: {
  tab: HubTab;
  setTab: (t: HubTab) => void;
  state: NetState;
  queue: QueueView | null;
  /** v94: پیام‌های چت اتاق انتظار — از لحظهٔ باز شدن میز مشترک است */
  chatMessages: ChatMessage[];
  /** v94: ارسال پیام در چت اتاق انتظار */
  onHubChat: (text: string) => void;
  name: string;
  uid: string;
  friends: Friend[];
  presenceOn: boolean;
  dropKind: "dropped" | "left" | null;
  autoJoinCode: string | null;
  pendingAddId: string | null;
  friendStatus: Record<string, "online" | "offline" | "checking">;
  inviteStatus: Record<string, string>;
  onClose: () => void;
  onQuick: (game: GameMode, size: 2 | 4) => void;
  onQuickCancel: () => void;
  /** v102: بعد از ۶۰ ثانیه انتظار بی‌حریف — پیشنهاد آگاهانهٔ «تمرین با ربات» (صف را می‌بندد و میز آفلاین ربات باز می‌کند) */
  onQuickBot?: (game: GameMode, size: 2 | 4) => void;
  onCancelTable: () => void;
  onJoin: (code: string) => void;
  onConfirmJoin: () => void;
  onDeclineJoin: () => void;
  onBackToHub: () => void;
  onAddFriend: (id: string) => Promise<"added" | "exists" | "bad" | "full">;
  onRemoveFriend: (id: string) => void;
  onInviteFriend: (f: Friend, cfg: HostConfig) => void;
}) {
  const {
    tab, setTab, state, queue, chatMessages, onHubChat, name, uid, friends, presenceOn, dropKind, autoJoinCode, pendingAddId,
    friendStatus, inviteStatus, onClose, onQuick, onQuickCancel, onQuickBot, onCancelTable, onJoin, onConfirmJoin,
    onDeclineJoin, onBackToHub, onAddFriend, onRemoveFriend, onInviteFriend,
  } = props;

  const supported = onlineSupported();
  const [game, setGame] = useState<GameMode>("hokm");
  const [size, setSize] = useState<2 | 4>(2);
  const [hands, setHands] = useState(3);
  const [lastError, setLastError] = useState("");
  const [humans, setHumans] = useState<2 | 4>(2);
  const [code, setCode] = useState("");
  const [fid, setFid] = useState("");
  const [copied, setCopied] = useState("");
  const [addMsg, setAddMsg] = useState("");
  const [tick, setTick] = useState(0);
  const { t } = useLang();
  /* ————— v56: لحظهٔ «حریف واقعی پیدا شد» — بنر طلایی + آواتار واقعی روی صندلی ————— */
  const [foundBanner, setFoundBanner] = useState<{ name: string; key: number } | null>(null);
  const prevGuests = useRef(0);
  const foundSeq = useRef(0);
  const guestCount = state.phase === "hosting" ? state.players.filter((p) => p.seat !== 0 && p.name).length : 0;
  useEffect(() => {
    if (state.phase === "hosting" && guestCount > prevGuests.current) {
      const last = state.players.filter((p) => p.seat !== 0 && p.name).pop();
      if (last) {
        sfx.handWin();
        setFoundBanner({ name: last.name, key: ++foundSeq.current });
      }
    }
    prevGuests.current = state.phase === "hosting" ? guestCount : 0;
  }, [guestCount, state.phase]);
  useEffect(() => {
    if (!foundBanner) return;
    const id = window.setTimeout(() => setFoundBanner(null), 2600);
    return () => window.clearTimeout(id);
  }, [foundBanner]);

  useEffect(() => {
    if (state.phase === "setup" && (state.status === "failed") && state.reason && state.reason !== "cancelled") setLastError(reasonText(state.reason, t));
    if (state.phase === "setup" && state.status === "idle") setLastError("");
  }, [state.phase, state.status, state.reason, t]);

  // auto-join from an invite link (#room=CODE)
  useEffect(() => {
    if (!autoJoinCode) return;
    setLastError("");
    const t = window.setTimeout(() => onJoin(autoJoinCode), 500);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoJoinCode]);

  // pending friend from a profile link (#add=ID)
  useEffect(() => {
    if (!pendingAddId) return;
    setFid(pendingAddId);
  }, [pendingAddId]);

  // waiting-room clock
  useEffect(() => {
    if (!(queue && queue.state === "waiting") && state.phase !== "hosting") return;
    const t = window.setInterval(() => setTick((x) => x + 1), 1000);
    return () => window.clearInterval(t);
  }, [queue?.state, state.phase]);

  const copy = async (what: string, text: string) => {
    sfx.click();
    try { await navigator.clipboard.writeText(text); } catch { /* noop */ }
    setCopied(what);
    window.setTimeout(() => setCopied(""), 1600);
  };
  const share = async (text: string) => {
    sfx.click();
    try { if (navigator.share) { await navigator.share({ title: "BombClub", text }); return; } } catch { return; }
    copy("share", text);
  };

  if (!supported) {
    return (
      <div className="overlay online-overlay" onPointerDown={onClose}>
        <div className="panel" style={{ maxWidth: 420 }} onPointerDown={(e) => e.stopPropagation()}>
          <div className="online-ico">{I.globe}</div>
          <h2 className="display-title" style={{ fontSize: 26, margin: "6px 0" }}>{t("مرورگر پشتیبانی نمی‌کند", "Browser not supported")}</h2>
          <p className="admin-hint" style={{ textAlign: "center" }}>{t("برای بازی آنلاین به WebRTC نیاز است. لطفاً از Safari، Chrome یا Firefox نسخهٔ جدید استفاده کنید.", "Online play needs WebRTC. Please use an up-to-date Safari, Chrome or Firefox.")}</p>
          <div className="btn-row" style={{ marginTop: 12 }}><button className="btn ghost" onClick={onClose}>{t("بازگشت", "Back")}</button></div>
        </div>
      </div>
    );
  }

  const busy = state.phase === "hosting" || state.phase === "joining" || state.phase === "starting";
  const room = state.room;
  const me = state.players[0]?.name || name || t("شما", "You");
  const expectedGuests = room ? room.humans - 1 : 0;
  const guests = state.players.filter((p) => p.seat !== 0);
  const waitingSecs = queue && queue.since ? Math.max(0, Math.round((Date.now() - queue.since) / 1000)) : 0;
  /* v102: پیشنهاد آگاهانهٔ «تمرین با ربات» بعد از ۶۰ ثانیه انتظار بی‌حریف — صف هرگز ربات را بی‌اجازه نمی‌آورد */
  const [queueOfferDismissed, setQueueOfferDismissed] = useState(0);
  const queueBotOffer = !!(
    queue &&
    queue.state === "waiting" &&
    waitingSecs >= 60 &&
    queue.since !== queueOfferDismissed &&
    onQuickBot
  );
  /* v53 فیکس تایمر گیرکردهٔ ۰s — در نمای میز از زمان ساخت میز شمرده می‌شود */
  const roomSecs = room?.openedAt ? Math.max(0, Math.round((Date.now() - room.openedAt) / 1000)) : 0;
  const elapsedSecs = queue && queue.since ? waitingSecs : roomSecs;
  void tick;

  const tabs = (
    <div className="tab-pills hub-tabs">
      {([
        ["quick", t("بازی سریع", "Quick play")],
        ["join", t("ورود با کد", "Join with code")],
        ["friends", `${t("دوستان", "Friends")}${friends.length ? ` (${friends.length})` : ""}`],
      ] as Array<[HubTab, string]>).map(([id, label]) => (
        <button key={id} type="button" className={`tab-pill ${tab === id ? "on" : ""}`} onClick={() => { sfx.click(); setLastError(""); setTab(id); }}>
          {id === "quick" && <span className="online-dot" />}{label}
        </button>
      ))}
    </div>
  );

  const cfg: HostConfig = { game, hands, role: "opponent", humans: game === "backgammon" ? 2 : humans };

  return (
    <div className="overlay online-overlay" onPointerDown={busy ? undefined : onClose}>
      <div className="panel online-panel" onPointerDown={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
            <span className="online-dot" />
            <span className="overline-fa">{t("باشگاه آنلاین · بازی آنلاین با دوستان", "Online club · play online with friends")}</span>
          </div>
          {!busy && <button type="button" className="icon-btn sm" onClick={onClose} aria-label={t("بستن", "Close")}>{I.close}</button>}
        </div>

        {/* ─── connection lost / opponent left ─── */}
        {state.phase === "dropped" && (
          <>
            <div className={`online-ico ${dropKind === "left" ? "win" : ""}`}>{dropKind === "left" ? I.trophy : I.warn}</div>
            <h2 className="display-title" style={{ fontSize: 28, margin: "6px 0 2px" }}>{dropKind === "left" ? t("حریف میز را ترک کرد", "Your opponent left the table") : t("اتصال قطع شد", "Connection lost")}</h2>
            <p className="admin-hint" style={{ textAlign: "center", fontSize: 13 }}>
              {dropKind === "left" ? t("حریف وسط بازی میز را ترک کرد؛ این مسابقه باختِ او و بردِ شما ثبت شد.", "Your opponent left mid-game; the match was recorded as their loss and your win.") : t("اتصال اینترنت یکی از دو طرف قطع شد و مسابقه لغو شد — بدون هیچ کسری از حساب شما.", "The internet connection dropped on one side and the match was cancelled — nothing is deducted from your account.")}
            </p>
            <div className="btn-row" style={{ marginTop: 12 }}><button className="btn" autoFocus onClick={onBackToHub}>{I.home} {t("بازگشت به منو", "Back to menu")}</button></div>
          </>
        )}

        {/* ─── hosting / waiting for guests ─── */}
        {state.phase === "hosting" && (
          <>
            <h2 className="display-title" style={{ fontSize: 28, margin: "4px 0 2px" }}>{room?.source === "quick" ? t("میز مسابقهٔ سریع", "Quick-match table") : t("میز آنلاین شما", "Your online table")}</h2>
            {room && (
              <div className="online-roomline">
                <b>{t(MODE_MAP[room.game].title, MODE_EN[room.game].title)}</b><span>·</span><span>{handsLabel(room, t)}</span>
                {room.game !== "backgammon" && <><span>·</span><span>{room.humans === 4 ? t("4 بازیکن", "4 players") : room.role === "partner" ? `${t("دوست =", "Friend =")} ${t("یار", "partner")}` : t("دونفرهٔ واقعی", "true 2-player")}</span></>}
                <span>·</span><span>{t("بازی رایگان", "free play")}</span>
              </div>
            )}
            <div className="online-code" dir="ltr" aria-label={t("کد میز", "Table code")}>{room?.code || "·····"}</div>
            {room?.source !== "quick" && (
              <div className="btn-row" style={{ marginTop: 2 }}>
                <button type="button" className="btn sm-btn" onClick={() => room && share(t(`بیا تو BombClub بازی کنیم! ${MODE_MAP[room.game].title} · کد میز: ${room.code} ${roomLink(room.code)}`, `Let's play on BombClub! ${MODE_EN[room.game].title} · table code: ${room.code} ${roomLink(room.code)}`))}>
                  {I.copy} {copied ? t("کپی شد!", "Copied!") : t("کپی / ارسال لینک دعوت", "Copy / send invite link")}
                </button>
                <button type="button" className="btn ghost sm-btn" onClick={() => room && copy("code", room.code)}>{I.book} {t("فقط کد", "Code only")}</button>
              </div>
            )}
            {/* v56: لحظهٔ پیدا شدن حریف واقعی — بنر طلایی با نام */}
            {foundBanner && (
              <div className="opponent-found" data-testid="opponent-found" key={foundBanner.key}>
                <span className="of-badge">✓</span>
                <span>
                  <b>{t("حریف واقعی پیدا شد!", "Real opponent found!")}</b>
                  <small>{t(`«${foundBanner.name}» به میز شما وصل شد — عکس پروفایلش روی صندلی است`, `“${foundBanner.name}” joined your table — their profile photo is on the seat`)}</small>
                </span>
              </div>
            )}
            <div className="online-seats">
              {Array.from({ length: (room?.humans ?? 2) }, (_, i) => {
                const p = i === 0 ? { name: me, confirmed: true, av: state.players[0]?.av } : guests[i - 1];
                const pAv = p && "av" in p ? p.av : undefined;
                const pAvSrc = pAv ? (pAv.img ?? AVATARS[Math.max(0, Math.min(AVATARS.length - 1, pAv.i ?? 0))].img) : null;
                return (
                  <div key={i} className={`online-seat ${p ? "filled" : ""} ${i === 0 ? "me" : ""}`}>
                    <span className={`os-av ${pAvSrc ? "has-photo" : ""}`}>
                      {pAvSrc
                        ? <img src={pAvSrc} alt={p?.name || ""} draggable={false} data-testid={i === 0 ? "hub-photo-me" : "hub-photo-guest"} style={pAv?.img ? undefined : { filter: `hue-rotate(${pAv?.h ?? 0}deg) saturate(1.12)` }} />
                        : p ? (p.name || "?")[0] : "+"}
                    </span>
                    <b>{p ? p.name : t("در انتظار…", "Waiting…")}</b>
                    <small>{i === 0 ? t("میزبان (شما)", "Host (you)") : p ? t("وصل شد", "Joined") : t("صندلی خالی", "Empty seat")}</small>
                  </div>
                );
              })}
            </div>
            <div className="online-status">
              <span className="think"><i /><i /><i /></span>
              <span>{state.status === "signaling" ? t("در حال ثبت میز…", "Registering the table…") : state.confirmed >= expectedGuests && expectedGuests > 0 ? t("شروع بازی…", "Starting the game…") : room?.source === "quick" ? t("در انتظار بازیکن واقعی…", "Waiting for a real player…") : t("کد یا لینک را برای دوستتان بفرستید…", "Send the code or link to your friend…")}</span>
              {room?.source === "quick" && <small dir="ltr">{elapsedSecs}s</small>}
            </div>
            {room?.source === "quick" && (
              <div className="admin-hint" style={{ marginTop: 6, textAlign: "center", fontSize: 12 }}>
                {t("میز فقط با بازیکن واقعی شروع می‌شود — ربات جایی ندارد؛ تا رسیدن حریف صبر کنید یا لغو بزنید.", "The table starts with a real player only — no bots; wait for your opponent or cancel.")}
              </div>
            )}
            <HubChat messages={chatMessages} onSend={onHubChat} />
            <div className="btn-row" style={{ marginTop: 10 }}><button type="button" className="btn ghost" onClick={onCancelTable}>{t("لغو میز", "Cancel table")}</button></div>
          </>
        )}

        {/* ─── queue (quick play) ─── */}
        {queue && queue.state !== "idle" && queue.state !== "cancelled" && queue.state !== "matched" && state.phase === "setup" && (
          <>
            <div className="online-ico">{I.globe}</div>
            <h2 className="display-title" style={{ fontSize: 26, margin: "6px 0 2px" }}>{t(MODE_MAP[queue.game].title, MODE_EN[queue.game].title)} · {t(`${queue.size} نفره`, `${queue.size} players`)}</h2>
            <div className="online-status">
              <span className="think"><i /><i /><i /></span>
              <span>{queue.state === "connecting" ? t("ورود به صف…", "Joining the queue…") : queue.state === "failed" ? reasonText(queue.reason, t) : t(`در جستجوی بازیکن… ${queue.count}/${queue.size} نفر در صف`, `Searching for players… ${queue.count}/${queue.size} in queue`)}</span>
              {queue.state === "waiting" && <small dir="ltr">{waitingSecs}s</small>}
            </div>
            {queue.state === "waiting" && <div className="admin-hint" style={{ textAlign: "center" }}>{t("جستجو تا پیدا شدن بازیکن واقعی ادامه دارد — اگر ارتباط قطع شود خودکار دوباره تلاش می‌شود.", "The search keeps going until a real player joins — if the link drops it retries automatically.")}</div>}
            {queueBotOffer && (
              <div className="queue-bot-offer" data-testid="hub-queue-bot-offer" style={{ marginTop: 10 }}>
                <b>{t("هنوز حریف واقعی پیدا نشده", "No real opponent yet")}</b>
                <p>{t(`بیش از ${waitingSecs} ثانیه در صف هستید. می‌توانید صبر کنید تا بازیکن واقعی برسد، یا همین حالا یک میز تمرینی با ربات‌های بمب باز کنید.`, `You have been in the queue for over ${waitingSecs}s. You can keep waiting for a real player, or start a practice table against the Bomb bots right now.`)}</p>
                <div className="btn-row" style={{ justifyContent: "center" }}>
                  <button
                    type="button"
                    className="btn"
                    data-testid="hub-queue-bot-yes"
                    onClick={() => queue && onQuickBot?.(queue.game, (queue.size === 4 ? 4 : 2) as 2 | 4)}
                  >
                    {t("تمرین با ربات‌ها", "Practice with bots")}
                  </button>
                  <button
                    type="button"
                    className="btn ghost"
                    data-testid="hub-queue-bot-keep"
                    onClick={() => queue && setQueueOfferDismissed(queue.since)}
                  >
                    {t("ادامهٔ انتظار", "Keep waiting")}
                  </button>
                </div>
              </div>
            )}
            <div className="btn-row" style={{ marginTop: 12 }}>
              <button type="button" className="btn ghost" onClick={onQuickCancel}>{queue.state === "failed" ? t("بستن", "Close") : t("لغو جستجو", "Cancel search")}</button>
              {queue.state === "failed" && <button type="button" className="btn" onClick={() => onQuick(queue.game, queue.size as 2 | 4)}>{t("تلاش دوباره", "Try again")}</button>}
            </div>
          </>
        )}

        {/* ─── joining ─── */}
        {state.phase === "joining" && (
          <>
            <div className="online-ico">{I.globe}</div>
            <h2 className="display-title" style={{ fontSize: 26, margin: "6px 0 2px" }}>{t("در حال اتصال…", "Connecting…")}</h2>
            <div className="online-status"><span className="think"><i /><i /><i /></span><span>{t("میز", "Table")} <bdi dir="ltr">{state.room?.code || code}</bdi></span></div>
            <HubChat messages={chatMessages} onSend={onHubChat} />
            <div className="btn-row" style={{ marginTop: 12 }}><button type="button" className="btn ghost" onClick={onCancelTable}>{t("لغو", "Cancel")}</button></div>
          </>
        )}

        {/* ─── review before joining ─── */}
        {state.phase === "review" && room && (
          <>
            <div className="online-ico">{I.dice}</div>
            <h2 className="display-title" style={{ fontSize: 26, margin: "6px 0 2px" }}>{t(`میز «${room.hostName}»`, `${room.hostName}'s table`)}</h2>
            <div className="online-code" dir="ltr">{room.code}</div>
            <div className="jc-grid" style={{ marginTop: 10 }}>
              <div><small>{t("بازی", "Game")}</small><b>{t(MODE_MAP[room.game].title, MODE_EN[room.game].title)}</b></div>
              <div><small>{t("مسابقه", "Match")}</small><b>{handsLabel(room, t)}</b></div>
              <div><small>{t("ورودی", "Entry")}</small><b className="pos">{t("رایگان", "Free")}</b></div>
              <div><small>{t("پاداش برد", "Win reward")}</small><b dir="ltr" className="pos">{room.game === "backgammon" ? t("500 بمب گلد", "500 BombGold") : t("450 بمب گلد", "450 BombGold")}</b></div>
            </div>
            {room.game !== "backgammon" && <div className="admin-hint" style={{ textAlign: "center" }}>{room.humans === 4 ? t("میز 4 نفره — شما یکی از 4 بازیکن هستید.", "A 4-player table — you are one of the four.") : room.role === "partner" ? t("نقش شما: یار میزبان (هم‌تیمی) — دو ربات صندلی‌های دیگر را پر می‌کنند", "Your role: the host's partner (same team) — two bots fill the other seats") : t("میز دونفرهٔ واقعی — فقط شما و میزبان روبه‌روی هم، بدون هیچ رباتی.", "True 2-player table — just you and the host facing each other, no bots at all.")}</div>}
            <HubChat messages={chatMessages} onSend={onHubChat} />
            <div className="btn-row" style={{ marginTop: 12 }}>
              <button type="button" className="btn" onClick={onConfirmJoin}>{I.check} {t("ورود به میز", "Join the table")}</button>
              <button type="button" className="btn ghost" onClick={onDeclineJoin}>{t("انصراف", "Decline")}</button>
            </div>
          </>
        )}

        {state.phase === "starting" && (
          <>
            <div className="online-ico">{I.play}</div>
            <h2 className="display-title" style={{ fontSize: 26, margin: "6px 0 2px" }}>{t("در حال شروع…", "Starting…")}</h2>
            <div className="online-status"><span className="think"><i /><i /><i /></span><span>{t("میزبان بازی را شروع می‌کند", "The host is starting the game")}</span></div>
            <HubChat messages={chatMessages} onSend={onHubChat} />
          </>
        )}

        {/* ─── setup ─── */}
        {state.phase === "setup" && !(queue && queue.state !== "idle" && queue.state !== "cancelled" && queue.state !== "matched") && (
          <>
            <h2 className="display-title" style={{ fontSize: 28, margin: "2px 0 6px" }}>{t("باشگاه آنلاین", "Online club")}</h2>
            {tabs}
            {lastError && <div className="admin-error" style={{ marginTop: 8 }}>{lastError}</div>}

            {/* ————— بازی سریع ————— */}
            {tab === "quick" && (
              <div className="ct-form">
                <label className="ct-label">{t("بازی", "Game")}</label>
                <div className="ct-seg">
                  {ONLINE_MODES.map((g) => (
                    <button key={g.id} type="button" className={`ct-seg-btn ${game === g.id ? "on" : ""}`} onClick={() => { sfx.click(); setGame(g.id); if (g.id === "backgammon") { setSize(2); setHands(0); } else if (hands === 0) setHands(3); }}>
                      {t(g.short, MODE_EN[g.id].short)}
                    </button>
                  ))}
                </div>
                <label className="ct-label">{t("تعداد بازیکن واقعی", "Number of real players")}</label>
                <div className="ct-seg hands">
                  <button type="button" className={`ct-seg-btn ${size === 2 ? "on" : ""}`} onClick={() => { sfx.click(); setSize(2); }}>
                    <b>{t("2 نفره", "2 players")}</b><small>{game === "backgammon" ? t("شما و یک حریف", "you and one opponent") : t("شما و یک حریف واقعی روبه‌رو — بدون ربات", "you and one real opponent facing you — no bots")}</small>
                  </button>
                  <button type="button" className={`ct-seg-btn ${size === 4 ? "on" : ""}`} disabled={game === "backgammon"} onClick={() => { sfx.click(); setSize(4); }}>
                    <b>{t("4 نفره", "4 players")}</b><small>{game === "backgammon" ? t("فقط برای بازی‌های کارتی", "card games only") : t("4 بازیکن واقعی", "4 real players")}</small>
                  </button>
                </div>
                <div className="admin-hint" style={{ textAlign: "center" }}>
                  {t(`مسابقهٔ ${QUICK_HANDS[game] ? `${QUICK_HANDS[game]} دسته` : game === "backgammon" ? "تک‌بازی" : "کامل"} · رایگان · حریف‌ها به‌صورت تصادفی از بین بازیکنانی انتخاب می‌شوند که همین حالا در صف هستند.`, `${QUICK_HANDS[game] ? `${QUICK_HANDS[game]}-hand match` : game === "backgammon" ? "single game" : "full match"} · free · opponents are matched randomly from the players currently in the queue.`)}
                </div>
                <button type="button" className="btn ct-create-btn quick-btn" onClick={() => { setLastError(""); setHumans(size); onQuick(game, size); }}>
                  {I.globe} {t("شروع جستجوی بازیکن", "Start player search")}
                </button>
              </div>
            )}

            {tab === "join" && (
              <div className="ct-form">
                <label className="ct-label">{t("کد میز دوستتان (5 حرف)", "Your friend's table code (5 letters)")}</label>
                <input
                  className="ct-input num online-code-input" dir="ltr" maxLength={5} autoCapitalize="characters" autoComplete="off" spellCheck={false}
                  placeholder="•••••" value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5))}
                />
                <div className="online-code-hint">{code.length === 0 ? t("مثال: K7QMP", "Example: K7QMP") : code.length < 5 ? t(`${5 - code.length} حرف دیگر`, `${5 - code.length} more letters`) : t("آمادهٔ اتصال", "Ready to connect")}</div>
                <button type="button" className="btn ct-create-btn" disabled={code.length !== 5} onClick={() => { setLastError(""); onJoin(code); }}>
                  {I.globe} {t("اتصال به میز", "Join the table")} <bdi dir="ltr">{code}</bdi>
                </button>
                <div className="admin-hint" style={{ textAlign: "center" }}>{t("نام شما روی میز:", "Your name at the table:")} <b>{name.trim() || t("بازیکن", "Player")}</b></div>
              </div>
            )}

            {tab === "friends" && (
              <div className="ct-form friends">
                <div className="my-id">
                  <div>
                    <small>{t("شناسهٔ شما", "Your ID")}</small>
                    <b dir="ltr">{uid}</b>
                  </div>
                  <div className="btn-row" style={{ gap: 6 }}>
                    <button type="button" className="btn ghost sm-btn" onClick={() => copy("uid", uid)}>{I.copy} {t("کپی", "Copy")}</button>
                    <button type="button" className="btn ghost sm-btn" onClick={() => share(t(`شناسهٔ من در BombClub: ${uid} — برای دنبال کردن من: ${profileLink(uid)}`, `My BombClub ID: ${uid} — to follow me: ${profileLink(uid)}`))}>{t("لینک من", "My link")}</button>
                  </div>
                  <div className="admin-hint">{t("وضعیت:", "Status:")} {presenceOn ? <b style={{ color: "#8be0a4" }}>{t("آنلاین — دوستان می‌توانند شما را دعوت کنند", "Online — friends can invite you")}</b> : <span style={{ color: "#ffb3a3" }}>{t("غیرفعال (شناسه در تب دیگری فعال است)", "Inactive (your ID is active in another tab)")}</span>}</div>
                </div>
                <label className="ct-label">{t("دنبال کردن دوست با شناسه", "Follow a friend by ID")}</label>
                <div className="add-friend">
                  <input className="ct-input" dir="ltr" maxLength={12} placeholder={t("شناسهٔ دوست", "Friend ID")} value={fid} onChange={(e) => setFid(e.target.value.toLowerCase().replace(/[^a-z0-9]/g, ""))} />
                  <button type="button" className="btn sm-btn" disabled={fid.length < 8} onClick={async () => { const r = await onAddFriend(fid); setAddMsg(r === "added" ? t("دنبال شد ✓", "Followed ✓") : r === "exists" ? t("قبلاً دنبال شده", "Already followed") : r === "full" ? t("سقف دنبال کردن پر است — مدیریت کلاب می‌تواند سقف را افزایش دهد", "Follow limit reached — the club admin can raise the cap") : t("شناسه نامعتبر است", "Invalid ID")); if (r === "added") setFid(""); }}>
                    {I.plus} {t("دنبال کردن", "Follow")}
                  </button>
                </div>
                {addMsg && <div className="admin-hint" style={{ textAlign: "center" }}>{addMsg}</div>}
                <div className="friend-list">
                  {friends.length === 0 && <div className="pf-empty">{t("هنوز کسی را دنبال نکرده‌اید. شناسهٔ دوستتان را وارد کنید یا لینک «لینک من» را برایش بفرستید تا با یک ضربه دعوتش کنید.", "You aren't following anyone yet. Enter your friend's ID or send them your “My link” so you can invite them with one tap.")}</div>}
                  {friends.map((f) => {
                    const st = friendStatus[f.id] || "checking";
                    return (
                      <div className="friend-row" key={f.id}>
                        <span className={`os-av ${st}`}>{(f.name || "?")[0]}</span>
                        <div className="fr-meta">
                          <b>{f.name}</b>
                          <small dir="ltr">{f.id}</small>
                          {inviteStatus[f.id] && <em>{inviteStatus[f.id]}</em>}
                        </div>
                        <span className={`fr-status ${st}`}>{st === "online" ? t("آنلاین", "Online") : st === "checking" ? t("بررسی…", "Checking…") : t("آفلاین", "Offline")}</span>
                        <button type="button" className="btn sm-btn fr-invite" disabled={st !== "online"} onClick={() => { sfx.click(); onInviteFriend(f, { ...cfg, humans: cfg.game === "backgammon" ? 2 : 2 }); }}>{I.globe} {t("دعوت", "Invite")}</button>
                        <button type="button" className="icon-btn sm fr-del" aria-label={t("لغو دنبال کردن", "Unfollow")} title={t("لغو دنبال کردن", "Unfollow")} onClick={() => { sfx.click(); onRemoveFriend(f.id); }}>{I.trash}</button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
