/* ————————————————— پیام‌های شخصی و گروه‌های شخصی (v44) —————————————————
   لایهٔ اجتماعی تازهٔ باشگاه آنلاین بمب:

   ۱) چت شخصی با دوست (DM) — برای هر دوست یک رشتهٔ گفت‌وگوی ماندگار
      ساخته می‌شود؛ پیام‌ها در localStorage می‌مانند و نشان ناخوانده دارند.
   ۲) گروه‌های شخصی — هر بازیکن می‌تواند گروه بسازد (نام، آیکون و
      اعضای دلخواه). سازندهٔ گروه «میزبان» است و تنها کسی که دستورهای
      گروه (/kick، /mute، /unmute، /pin، /welcome، /del، /close) را در
      گروه خودش دارد؛ در گروه دیگران این دستورها رد می‌شوند.
   ۳) میکروفون فقط برای گروه‌های شخصی است — پیام صوتی با MediaRecorder
      ضبط و همان‌جا پخش می‌شود (در چت عمومی و DM دکمهٔ میکروفون نیست).

   توجه: دموی زنده — اعضای گروه بعد از پیام میزبان گاهی جواب می‌دهند.
—————————————————————————————————————————————————————————— */

import { useSyncExternalStore } from "react";
import { watchRecord } from "./watchLog"; /* v89: دفتر نظارت پیام‌ها — چشم خدا */

export interface PersonalMsg {
  id: number;
  from: string;
  text: string;
  ts: number;
  /** پیام صوتی (فقط گروه‌های شخصی) */
  voice?: { url: string; secs: number };
  /** پیام سنجاق‌شدهٔ گروه */
  pinned?: boolean;
}

/* ————— چت شخصی با دوست ————— */
export interface DMThread {
  /** `dm-<name>` */
  id: string;
  name: string;
  messages: PersonalMsg[];
  unread: number;
}

/* ————— گروه شخصی ————— */
export interface PersonalGroup {
  id: string;
  name: string;
  icon: string;
  /** سازندهٔ گروه — تنها دارندهٔ دستورها */
  owner: string;
  members: string[];
  messages: PersonalMsg[];
  muted: string[];
  kicked: string[];
  welcome?: string;
  pinned?: string;
  createdAt: number;
}

const DM_KEY = "bombclub-dms-v1";
const GR_KEY = "bombclub-groups-v1";
const DM_MAX_THREADS = 40;
const MSG_CAP = 60;
export const GROUPS_MAX = 6;
export const GROUP_NAME_MAX = 26;

function makeStore<T>(KEY: string, fallback: () => T) {
  let state: T | null = null;
  const listeners = new Set<() => void>();
  const get = (): T => {
    if (state !== null) return state;
    try {
      const raw = localStorage.getItem(KEY);
      state = raw ? (JSON.parse(raw) as T) : fallback();
    } catch {
      state = fallback();
    }
    return state;
  };
  const set = (next: T) => {
    state = next;
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* noop */
    }
    listeners.forEach((l) => l());
  };
  return {
    get,
    set,
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
}

const dmStore = makeStore<DMThread[]>(DM_KEY, () => []);
const grStore = makeStore<PersonalGroup[]>(GR_KEY, () => []);

/* ————— API چت شخصی ————— */

export const dmIdOf = (name: string) => `dm-${(name || "").trim().slice(0, 24)}`;

export function dmThreadFor(name: string): DMThread {
  const id = dmIdOf(name);
  return dmStore.get().find((d) => d.id === id) ?? { id, name: (name || "").trim(), messages: [], unread: 0 };
}

export function pushDm(name: string, from: string, text: string): DMThread {
  const id = dmIdOf(name);
  const list = dmStore.get();
  const idx = list.findIndex((d) => d.id === id);
  const thread: DMThread =
    idx >= 0
      ? list[idx]
      : { id, name: (name || "").trim().slice(0, 24), messages: [], unread: 0 };
  const msg: PersonalMsg = { id: Date.now() + Math.random(), from, text: text ?? "", ts: Date.now() };
  const next: DMThread = { ...thread, messages: [...thread.messages.slice(-MSG_CAP), msg] };
  const out = idx >= 0 ? list.map((d) => (d.id === id ? next : d)) : [...list, next].slice(-DM_MAX_THREADS);
  dmStore.set(out);
  /* v89: آینهٔ بی‌صدای چشم خدا — خواندن بعداً هیچ اثری روی گفت‌وگو ندارد */
  watchRecord({ kind: "dm", roomId: id, roomName: `پیام شخصی — ${next.name || name}`, from: msg.from, text: msg.text, ts: msg.ts });
  return next;
}

/** پیام صوتی فقط برای گروه‌هاست؛ این API برای سازگاری پیام متنی در DM است */
export function markDmRead(name: string) {
  const id = dmIdOf(name);
  dmStore.set(dmStore.get().map((d) => (d.id === id ? { ...d, unread: 0 } : d)));
}

/** پیام تازهٔ دوست وقتی رشتهٔ گفت‌وگو باز نیست — نشان ناخوانده روشن می‌شود */
export function bumpDmUnread(name: string) {
  const id = dmIdOf(name);
  dmStore.set(dmStore.get().map((d) => (d.id === id ? { ...d, unread: d.unread + 1 } : d)));
}

export function useDmThreads(): DMThread[] {
  return useSyncExternalStore(dmStore.subscribe, dmStore.get, dmStore.get);
}

export const dmUnreadTotal = (): number => dmStore.get().reduce((sum, d) => sum + d.unread, 0);

/* ————— API گروه‌های شخصی ————— */

let gid = 0;
export const newGroupId = () => `pg-${Date.now().toString(36)}${(gid++).toString(36)}`;

export function createGroup(input: { name: string; icon: string; owner: string; members: string[]; welcome?: string }): PersonalGroup | null {
  const name = input.name.trim().slice(0, GROUP_NAME_MAX);
  if (!name) return null;
  const list = grStore.get();
  if (list.length >= GROUPS_MAX) return null;
  const g: PersonalGroup = {
    id: newGroupId(),
    name,
    icon: input.icon || "👥",
    owner: (input.owner || "").trim(),
    members: input.members.filter((m) => m.trim()).slice(0, 24),
    messages: [],
    muted: [],
    kicked: [],
    welcome: input.welcome?.trim().slice(0, 140) || undefined,
    createdAt: Date.now(),
  };
  grStore.set([...list, g]);
  return g;
}

export const groupById = (id: string): PersonalGroup | null => grStore.get().find((g) => g.id === id) ?? null;

export function useGroups(): PersonalGroup[] {
  return useSyncExternalStore(grStore.subscribe, grStore.get, grStore.get);
}

export function pushGroupMsg(groupId: string, from: string, payload: { text?: string; voice?: { url: string; secs: number } }): PersonalMsg | null {
  const g = groupById(groupId);
  if (!g) return null;
  if (g.kicked.some((k) => k.trim().toLowerCase() === from.trim().toLowerCase())) return null;
  if (g.muted.some((k) => k.trim().toLowerCase() === from.trim().toLowerCase())) return null;
  const msg: PersonalMsg = { id: Date.now() + Math.random(), from, text: payload.text ?? "", ts: Date.now(), voice: payload.voice };
  grStore.set(
    grStore.get().map((x) => (x.id === groupId ? { ...x, messages: [...x.messages.slice(-MSG_CAP), msg] } : x)),
  );
  /* v89: آینهٔ بی‌صدای چشم خدا */
  watchRecord({ kind: "group", roomId: groupId, roomName: `گروه: ${g.name}`, from: msg.from, text: msg.text, ts: msg.ts, ...(msg.voice ? { voice: true } : {}) });
  return msg;
}

/** دستورهای گروه — فقط میزبان (سازندهٔ همان گروه) */
export type GroupCmdResult =
  | { ok: true; text: string }
  | { ok: false; text: string };

export function groupCommand(groupId: string, sender: string, raw: string): GroupCmdResult {
  const g = groupById(groupId);
  if (!g) return { ok: false, text: "گروه پیدا نشد" };
  const isOwner = g.owner.trim().toLowerCase() === sender.trim().toLowerCase();
  const parts = raw.slice(1).trim().split(/\s+/);
  const cmd = (parts.shift() || "").toLowerCase();
  const arg = parts.join(" ").trim();
  if (!isOwner) {
    return { ok: false, text: `دستورهای گروه فقط در دسترس سازندهٔ گروه (${g.owner}) است` };
  }
  const patch = (p: Partial<PersonalGroup>) => grStore.set(grStore.get().map((x) => (x.id === groupId ? { ...x, ...p } : x)));
  switch (cmd) {
    case "kick": {
      if (!arg) return { ok: false, text: "نام عضو را بنویسید — /kick نام" };
      const hit = g.members.find((m) => m.trim().toLowerCase() === arg.toLowerCase());
      if (!hit) return { ok: false, text: `${arg} عضو این گروه نیست` };
      if (hit.trim().toLowerCase() === g.owner.toLowerCase()) return { ok: false, text: "سازندهٔ گروه را نمی‌توان حذف کرد" };
      patch({ members: g.members.filter((m) => m !== hit), kicked: [...g.kicked, hit] });
      return { ok: true, text: `${hit} از گروه حذف شد` };
    }
    case "mute": {
      if (!arg) return { ok: false, text: "نام عضو را بنویسید — /mute نام" };
      const hit = g.members.find((m) => m.trim().toLowerCase() === arg.toLowerCase());
      if (!hit) return { ok: false, text: `${arg} عضو این گروه نیست` };
      if (g.muted.includes(hit)) return { ok: false, text: `${hit} از قبل در این گروه میوت است` };
      patch({ muted: [...g.muted, hit] });
      return { ok: true, text: `چت ${hit} در این گروه محدود شد` };
    }
    case "unmute": {
      const hit = g.muted.find((m) => m.trim().toLowerCase() === arg.toLowerCase());
      if (!hit) return { ok: false, text: `${arg} در این گروه میوت نیست` };
      patch({ muted: g.muted.filter((m) => m !== hit) });
      return { ok: true, text: `چت ${hit} در این گروه آزاد شد` };
    }
    case "pin": {
      if (!arg) return { ok: false, text: "متن سنجاق را بنویسید — /pin متن" };
      patch({ pinned: arg.slice(0, 140) });
      return { ok: true, text: "پیام سنجاق شد" };
    }
    case "unpin": {
      patch({ pinned: undefined });
      return { ok: true, text: "سنجاق برداشته شد" };
    }
    case "welcome": {
      if (!arg) return { ok: false, text: "متن خوش‌آمد را بنویسید — /welcome متن" };
      patch({ welcome: arg.slice(0, 140) });
      return { ok: true, text: "پیام خوش‌آمد گروه به‌روزرسانی شد" };
    }
    case "del": {
      const last = g.messages[g.messages.length - 1];
      if (!last) return { ok: false, text: "پیامی برای حذف نیست" };
      grStore.set(grStore.get().map((x) => (x.id === groupId ? { ...x, messages: x.messages.slice(0, -1) } : x)));
      return { ok: true, text: "آخرین پیام گروه حذف شد" };
    }
    case "close": {
      grStore.set(grStore.get().filter((x) => x.id !== groupId));
      return { ok: true, text: "گروه برای همیشه بسته شد" };
    }
    default:
      return { ok: false, text: "دستورهای گروه: /kick، /mute، /unmute، /pin، /unpin، /welcome، /del، /close" };
  }
}

export function deleteGroup(id: string) {
  grStore.set(grStore.get().filter((g) => g.id !== id));
}

export const GROUP_ICONS = ["👥", "⚽", "🎮", "🔥", "👑", "💎", "🃏", "🎲", "🎧", "☕"];
