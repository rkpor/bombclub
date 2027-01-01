import { useCallback, useEffect, useState } from 'react';
import { Medal, Shield, Trophy, Users, X } from 'lucide-react';

/* بخش حرفه‌ای: لیگ فصلی، کلن، دستاورد، براکت تورنمنت، پروفایل و تاریخچه */
type Any = Record<string, any>;
const GAME_FA: Record<string, string> = { hokm: 'حکم', shelem: 'شلم', spades: 'حکم اسپیک', backgammon: 'تخته نرد', football: 'فوتبال', paintball: 'پینت‌بال', royale: 'بمب رویال' };

function headers() {
  let tok = '';
  try { tok = localStorage.getItem('bombclub-api-token-v1') || ''; } catch { /* ignore */ }
  return { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) };
}
async function call(path: string, init?: RequestInit): Promise<Any> {
  const r = await fetch(path, { ...init, headers: headers() });
  return r.json().catch(() => ({}));
}

export function ProHub() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'league' | 'clans' | 'bracket' | 'me'>('league');
  const [league, setLeague] = useState<Any | null>(null);
  const [clans, setClans] = useState<Any | null>(null);
  const [bracket, setBracket] = useState<Any | null>(null);
  const [name, setName] = useState('');
  const [tag, setTag] = useState('');
  const [msg, setMsg] = useState('');
  const [chatText, setChatText] = useState('');
  const [chat, setChat] = useState<Any[]>([]);

  const load = useCallback(async () => {
    const [l, c, b] = await Promise.all([call('/api/league'), call('/api/clans'), call('/api/tournament/bracket')]);
    if (l.ok) setLeague(l);
    if (c.ok) setClans(c);
    if (b.ok) setBracket(b);
    if (c.myClanId) {
      const ch = await call(`/api/clans/${c.myClanId}/chat`);
      if (ch.ok) setChat(ch.items || []);
    }
  }, []);
  useEffect(() => { if (open) load(); }, [open, load]);

  const me = league?.me;
  const myClan = clans?.clans?.find((c: Any) => c.id === clans.myClanId);

  return (
    <>
      <button onClick={() => setOpen(true)} className="flex w-full items-center gap-3 rounded-[20px] border border-violet-300/25 bg-gradient-to-l from-violet-600/25 to-amber-500/15 px-4 py-3 text-right shadow-lg shadow-black/30">
        <Trophy className="text-amber-300" size={26} />
        <span className="flex-1">
          <b className="block text-[15px] text-white">لیگ، کلن و تورنمنت 🏆</b>
          <small className="text-white/60">رتبه فصلی، تیم، مدال‌ها و براکت حذفی ساعت ۸</small>
        </span>
        <span className="text-white/50">‹</span>
      </button>
      {open && (
        <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/70" onClick={() => setOpen(false)}>
          <div className="max-h-[88vh] w-full max-w-md overflow-y-auto rounded-t-[24px] border border-white/10 bg-[#14101f] p-4 pb-8" onClick={(e) => e.stopPropagation()} dir="rtl">
            <div className="mb-3 flex items-center justify-between">
              <b className="text-lg text-white">بخش حرفه‌ای بمب کلاب</b>
              <button onClick={() => setOpen(false)} className="rounded-full bg-white/10 p-1.5 text-white"><X size={16} /></button>
            </div>
            <div className="mb-3 grid grid-cols-4 gap-1.5 text-[12px] font-bold">
              {([['league', '🏆 لیگ'], ['clans', '🛡️ کلن'], ['bracket', '🎯 تورنمنت'], ['me', '🎖️ من']] as const).map(([v, l]) => (
                <button key={v} onClick={() => setTab(v)} className={`rounded-xl py-2 ${tab === v ? 'bg-amber-400 text-black' : 'bg-white/10 text-white/70'}`}>{l}</button>
              ))}
            </div>
            {msg && <p className="mb-2 rounded-xl bg-white/10 px-3 py-2 text-[12px] text-amber-200">{msg}</p>}

            {tab === 'league' && (
              <div className="space-y-2">
                <p className="text-[12px] text-white/60">فصل {league?.season || '…'} · برد آنلاین +۲۵ امتیاز · جایزه قهرمان فصل ۵۰۰ XP</p>
                {me && <p className="rounded-xl bg-violet-500/20 px-3 py-2 text-[13px] text-white">لیگ تو: {me.season.tier.icon} {me.season.tier.fa} · {me.season.points} امتیاز · {me.season.wins} برد فصل</p>}
                {(league?.top || []).map((u: Any, i: number) => (
                  <div key={u.id} className="flex items-center gap-2 rounded-xl bg-white/[0.05] px-3 py-2 text-[13px] text-white">
                    <b className="w-6 text-amber-300">{i + 1}</b>
                    <span className="flex-1 truncate">{u.clanTag ? `[${u.clanTag}] ` : ''}{u.name}</span>
                    <span>{u.tier.icon} {u.tier.fa}</span>
                    <b>{u.points}</b>
                  </div>
                ))}
                {!league && <p className="text-white/50 text-[13px]">در حال بارگذاری…</p>}
              </div>
            )}

            {tab === 'clans' && (
              <div className="space-y-2">
                {myClan ? (
                  <>
                    <p className="rounded-xl bg-emerald-500/20 px-3 py-2 text-[13px] text-white">کلن تو: [{myClan.tag}] {myClan.name} · {myClan.memberCount} عضو · {myClan.seasonPoints} امتیاز فصل</p>
                    {myClan.members.map((m: Any) => (
                      <div key={m.id} className="flex justify-between rounded-xl bg-white/[0.05] px-3 py-2 text-[13px] text-white"><span>{m.name}</span><span>{m.xp} XP · {m.wins} برد</span></div>
                    ))}
                    <div className="rounded-xl bg-white/[0.04] p-2">
                      <b className="text-[12px] text-white/70">چت کلن</b>
                      {chat.slice(-10).map((m) => <p key={m.id} className="text-[12px] text-white/80"><b className="text-amber-300">{m.name}:</b> {m.text}</p>)}
                      <div className="mt-2 flex gap-1.5">
                        <input value={chatText} onChange={(e) => setChatText(e.target.value)} placeholder="پیام به کلن…" className="min-w-0 flex-1 rounded-xl bg-white/10 px-3 py-2 text-[13px] text-white outline-none" />
                        <button className="rounded-xl bg-amber-400 px-3 text-[13px] font-bold text-black" onClick={async () => { if (!chatText.trim()) return; await call(`/api/clans/${myClan.id}/chat`, { method: 'POST', body: JSON.stringify({ text: chatText }) }); setChatText(''); load(); }}>بفرست</button>
                      </div>
                    </div>
                    <button className="w-full rounded-xl bg-red-500/20 py-2 text-[13px] font-bold text-red-300" onClick={async () => { await call('/api/clans/leave', { method: 'POST', body: '{}' }); load(); }}>خروج از کلن</button>
                  </>
                ) : (
                  <div className="space-y-2 rounded-xl bg-white/[0.04] p-3">
                    <b className="text-[13px] text-white">ساخت کلن</b>
                    <input value={name} onChange={(e) => setName(e.target.value)} placeholder="نام کلن" className="w-full rounded-xl bg-white/10 px-3 py-2 text-[13px] text-white outline-none" />
                    <input value={tag} onChange={(e) => setTag(e.target.value)} placeholder="تگ (مثلاً BC)" className="w-full rounded-xl bg-white/10 px-3 py-2 text-[13px] text-white outline-none" />
                    <button className="w-full rounded-xl bg-amber-400 py-2 text-[13px] font-bold text-black" onClick={async () => { const r = await call('/api/clans', { method: 'POST', body: JSON.stringify({ name, tag }) }); setMsg(r.ok ? 'کلن ساخته شد 🎉' : r.message || 'نشد'); load(); }}>بساز</button>
                  </div>
                )}
                <b className="block pt-1 text-[13px] text-white">جدول کلن‌ها</b>
                {(clans?.clans || []).map((c: Any, i: number) => (
                  <div key={c.id} className="flex items-center gap-2 rounded-xl bg-white/[0.05] px-3 py-2 text-[13px] text-white">
                    <b className="w-6 text-amber-300">{i + 1}</b>
                    <span className="flex-1 truncate">[{c.tag}] {c.name} · {c.memberCount} عضو</span>
                    <b>{c.seasonPoints}</b>
                    {!clans.myClanId && <button className="rounded-lg bg-emerald-500/30 px-2 py-1 text-[11px] font-bold text-emerald-200" onClick={async () => { const r = await call(`/api/clans/${c.id}/join`, { method: 'POST', body: '{}' }); setMsg(r.ok ? 'عضو کلن شدی 🎉' : r.message || 'نشد'); load(); }}>عضویت</button>}
                  </div>
                ))}
                {clans && clans.clans.length === 0 && <p className="text-[13px] text-white/50">هنوز کلنی نیست؛ اولی رو تو بساز!</p>}
              </div>
            )}

            {tab === 'bracket' && (
              <div className="space-y-2">
                <p className="text-[12px] text-white/60">تورنمنت حذفی هر شب ساعت ۲۰:۰۰ {bracket?.live ? '· الان زنده‌ست 🔴' : ''} · جایزه قهرمان ۳۰۰ XP</p>
                <b className="text-[13px] text-white">یک‌چهارم نهایی</b>
                {(bracket?.quarter || []).map((m: Any, i: number) => (
                  <div key={i} className="flex items-center justify-between rounded-xl bg-white/[0.05] px-3 py-2 text-[13px] text-white">
                    <span className="truncate">{m.a?.name}</span><b className="text-amber-300">⚔️</b><span className="truncate">{m.b?.name}</span>
                  </div>
                ))}
                <b className="block text-[13px] text-white">نیمه‌نهایی و فینال</b>
                <p className="rounded-xl bg-white/[0.04] px-3 py-2 text-[12px] text-white/60">برنده‌های یک‌چهارم به نیمه‌نهایی و بعد فینال می‌رن؛ سیدبندی از جدول لیگ فصل.</p>
              </div>
            )}

            {tab === 'me' && me && (
              <div className="space-y-2">
                <div className="grid grid-cols-3 gap-1.5 text-center text-[12px] text-white">
                  <div className="rounded-xl bg-white/[0.05] py-2"><b className="block text-base">{me.level}</b>سطح</div>
                  <div className="rounded-xl bg-white/[0.05] py-2"><b className="block text-base">{me.winrate}٪</b>نرخ برد</div>
                  <div className="rounded-xl bg-white/[0.05] py-2"><b className="block text-base">🔥 {me.bestStreak}</b>بهترین زنجیره</div>
                </div>
                <b className="flex items-center gap-1 text-[13px] text-white"><Medal size={14} className="text-amber-300" /> دستاوردها</b>
                <div className="grid grid-cols-3 gap-1.5">
                  {me.achievements.map((a: Any) => (
                    <div key={a.id} className={`rounded-xl px-2 py-2 text-center text-[11px] ${a.unlocked ? 'bg-amber-400/20 text-white' : 'bg-white/[0.04] text-white/35'}`}>
                      <span className="block text-lg">{a.icon}</span>{a.fa}
                    </div>
                  ))}
                </div>
                <b className="block text-[13px] text-white">تاریخچه بازی‌ها</b>
                {me.history.length === 0 && <p className="text-[12px] text-white/50">هنوز بازی ثبت نشده</p>}
                {me.history.map((h: Any, i: number) => (
                  <div key={i} className="flex justify-between rounded-xl bg-white/[0.05] px-3 py-2 text-[12px] text-white">
                    <span>{GAME_FA[h.game] || h.game}</span>
                    <span>{h.result === 'win' ? '✅ برد' : h.result === 'loss' ? '❌ باخت' : '🤝 مساوی'}</span>
                    <span className="text-white/50">{new Date(h.t).toLocaleDateString('fa-IR')}</span>
                  </div>
                ))}
              </div>
            )}
            <p className="mt-3 flex items-center gap-1 text-[11px] text-white/40"><Users size={12} /><Shield size={12} /> گلد فقط با خرید، مأموریت روزانه و جایزه ربات داده می‌شه؛ جایزه لیگ و تورنمنت XP است.</p>
          </div>
        </div>
      )}
    </>
  );
}
