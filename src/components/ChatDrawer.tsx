import { FormEvent, useEffect, useRef, useState } from "react";
import { Seat } from "../game/cards";
import { ChatMessage, QUICK_PHRASES, QUICK_REACTIONS } from "../game/chat";
import { useLang } from "../lib/i18n";
import { I } from "./icons";

interface PlayerChip {
  seat: Seat;
  name: string;
}

export function ChatDrawer({
  open,
  onClose,
  messages,
  onSend,
  players,
  chatMuted,
  onToggleChatMute,
  mutedSeats,
  onToggleSeatMute,
  isOnlineDemo,
  selfMuted,
  selfWarnings,
}: {
  open: boolean;
  onClose: () => void;
  messages: ChatMessage[];
  onSend: (text: string, isReaction?: boolean) => void;
  players: PlayerChip[];
  chatMuted: boolean;
  onToggleChatMute: () => void;
  mutedSeats: Set<Seat>;
  onToggleSeatMute: (seat: Seat) => void;
  isOnlineDemo: boolean;
  /** true when the anti-abuse system has muted THIS player */
  selfMuted?: boolean;
  selfWarnings?: number;
}) {
  const [draft, setDraft] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const { t } = useLang();

  useEffect(() => {
    if (open && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [open, messages.length]);

  if (!open) return null;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean) return;
    onSend(clean, false);
    setDraft("");
    if (taRef.current) taRef.current.style.height = "auto"; /* v71: برگشت به یک خط */
  };

  return (
    <div className="chat-backdrop" onPointerDown={onClose}>
      <aside
        className="chat-drawer"
        role="dialog"
        aria-label={t("چت داخل بازی", "In-game chat")}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="chat-head">
          <div className="chat-title-wrap">
            <span className="chat-title">{t("چت میز", "Table chat")}</span>
            {isOnlineDemo && <span className="online-pill">{t("آنلاین · زنده", "Live · online")}</span>}
          </div>
          <div className="chat-head-btns">
            <button
              type="button"
              className={`chat-mute-all ${chatMuted ? "is-muted" : ""}`}
              onClick={onToggleChatMute}
              title={chatMuted ? t("وصل کردن چت", "Unmute the chat") : t("میوت کردن کل چت", "Mute the whole chat")}
            >
              {chatMuted ? I.chatOff : I.chat}
              <span>{chatMuted ? t("چت میوت", "Chat muted") : t("میوت همه", "Mute all")}</span>
            </button>
            <button type="button" className="icon-btn sm" onClick={onClose} aria-label={t("بستن چت", "Close chat")}>
              {I.close}
            </button>
          </div>
        </div>

        {/* Per-player mute controls */}
        {players.length > 0 && (
          <div className="chat-players">
            <span className="cp-lbl">{t("میوت بازیکن:", "Mute a player:")}</span>
            {players.map((p) => {
              const isM = chatMuted || mutedSeats.has(p.seat);
              return (
                <button
                  key={p.seat}
                  type="button"
                  className={`cp-chip ${isM ? "muted" : ""}`}
                  onClick={() => onToggleSeatMute(p.seat)}
                  title={isM ? t(`لغو میوت ${p.name}`, `Unmute ${p.name}`) : t(`میوت کردن ${p.name}`, `Mute ${p.name}`)}
                >
                  <span>{p.name}</span>
                  <span className="cp-ico">{isM ? I.soundOff : I.soundOn}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Messages stream */}
        <div className="chat-list" ref={listRef}>
          {selfMuted && (
            <div className="chat-sys muted-banner self">
              {t("چت شما به‌دلیل توهین مکرر به‌صورت خودکار محدود شد. بعد از رفع محدودیت توسط پشتیبانی می‌توانید پیام بفرستید.", "Your chat was auto-restricted for repeated abuse. You can message again once support lifts the restriction.")}
            </div>
          )}
          {!selfMuted && (selfWarnings ?? 0) > 0 && (
            <div className="chat-sys muted-banner warn">
              {t(`هشدار ${selfWarnings}: ادامهٔ توهین باعث محدودسازی خودکار چت شما می‌شود.`, `Warning ${selfWarnings}: more abuse will auto-restrict your chat.`)}
            </div>
          )}
          {chatMuted && (
            <div className="chat-sys muted-banner">
              {t("چت میز میوت شده است — پیام‌های جدید نمایش داده نمی‌شوند.", "Table chat is muted — new messages are hidden.")}
            </div>
          )}
          {messages.length === 0 ? (
            <div className="chat-sys">{t("به میز BombClub خوش آمدید! یک پیام یا ایموجی بفرستید.", "Welcome to the BombClub table! Send a message or an emoji.")}</div>
          ) : (
            messages.map((m) => {
              if (m.seat === "system") {
                return (
                  <div key={m.id} className="chat-sys">
                    {m.text}
                  </div>
                );
              }
              const mine = m.seat === 0;
              return (
                <div key={m.id} className={`chat-msg ${mine ? "mine" : "other"} ${m.isReaction ? "react" : ""}`}>
                  {!mine && <span className="cm-sender">{m.sender}</span>}
                  <div className="cm-bubble">{m.text}</div>
                </div>
              );
            })
          )}
        </div>

        {/* Quick Reactions */}
        <div className="chat-reacts">
          {QUICK_REACTIONS.map((r) => (
            <button
              key={r.label}
              type="button"
              className="react-btn"
              disabled={selfMuted}
              onClick={() => onSend(t(r.fa, r.en), true)}
              title={t(r.fa, r.en)}
            >
              {r.label}
            </button>
          ))}
        </div>

        {/* Quick Phrases */}
        <div className="chat-quick">
          {QUICK_PHRASES.map((phrase) => (
            <button
              key={phrase.fa}
              type="button"
              className="quick-chip"
              disabled={selfMuted}
              onClick={() => onSend(t(phrase.fa, phrase.en), false)}
            >
              {t(phrase.fa, phrase.en)}
            </button>
          ))}
        </div>

        {/* Free text input — v71: چندخطی؛ وقتی خط اول پر شد متن به خط دوم می‌رود، Enter ارسال می‌کند */}
        <form className="chat-form" onSubmit={submit}>
          <textarea
            ref={taRef}
            className="chat-input"
            value={draft}
            rows={1}
            maxLength={160}
            placeholder={selfMuted ? t("چت شما محدود شده است", "Your chat is restricted") : t("پیامی بنویسید…", "Write a message…")}
            disabled={selfMuted}
            onChange={(e) => {
              setDraft(e.target.value);
              e.target.style.height = "auto";
              e.target.style.height = `${Math.min(e.target.scrollHeight, 64)}px`;
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit(e as unknown as FormEvent);
              }
            }}
          />
          <button type="submit" className={"chat-send" + (draft.trim() ? " ready" : "")} aria-label={t("ارسال", "Send")} disabled={selfMuted}>
            {I.send}
          </button>
        </form>
      </aside>
    </div>
  );
}
