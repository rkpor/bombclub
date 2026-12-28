import { Ticket, Volleyball, Spade, Dices, MessagesSquare } from 'lucide-react';
import { Football, MiniCards, DicePair, ChatArt } from './GameArt';
import { toFa } from './fx';

/* v49 — مدارچرخان بازی‌های کلاب دور هستهٔ بارگذاری ۵ بعدی
   ماهواره‌ها با بازی‌های واقعی برنامه هم‌تراز شده‌اند: فوتبال انگشتی، حکم، تخته‌نرد، چت‌روم */

const SATS = [
  { id: 'football', label: 'فوتبال', sub: 'انگشتی', icon: Volleyball, accent: '#4ade80', glow: 'rgba(74,222,128,.5)', bg: 'linear-gradient(150deg, rgba(20,83,45,.85), rgba(5,20,12,.92))' },
  { id: 'hokm', label: 'حکم', sub: '۴ نفره', icon: Spade, accent: '#fb7185', glow: 'rgba(251,113,133,.5)', bg: 'linear-gradient(150deg, rgba(100,15,35,.85), rgba(25,5,12,.92))' },
  { id: 'backgammon', label: 'تخته‌نرد', sub: 'حرفه‌ای', icon: Dices, accent: '#fbbf24', glow: 'rgba(251,191,36,.5)', bg: 'linear-gradient(150deg, rgba(100,55,10,.85), rgba(25,14,4,.92))' },
  { id: 'chat', label: 'چت‌روم', sub: 'VIP', icon: MessagesSquare, accent: '#22d3ee', glow: 'rgba(34,211,238,.5)', bg: 'linear-gradient(150deg, rgba(12,60,80,.85), rgba(4,18,28,.92))' },
];

function SatArt({ id }: { id: string }) {
  if (id === 'football') return <Football size={44} />;
  if (id === 'hokm') return <MiniCards compact />;
  if (id === 'backgammon') return <DicePair faceA={6} faceB={5} />;
  return <ChatArt />;
}

export default function OrbitLoader({ progress, complete }: { progress: number; complete: boolean }) {
  const R = 96;
  const C = 2 * Math.PI * R;
  const off = C - (C * Math.min(progress, 100)) / 100;

  return (
    <div className="ldc-orbit-stage relative mx-auto" style={{ width: 'min(78vw, 400px)', height: 'min(78vw, 400px)' }}>
      {/* مسیرهای مدار کم‌رنگ */}
      <div className="absolute inset-[6%] rounded-full border border-white/[0.07]" />
      <div className="ldc-anim-spin-slower absolute inset-[6%] rounded-full border-t border-white/10 opacity-60"
        style={{ borderTopColor: 'rgba(250,204,21,.5)', borderWidth: 1 }} />
      <div className="ldc-anim-spin-slower-rev absolute inset-[16%] rounded-full border border-dashed border-purple-400/15" />

      {/* هالهٔ مخروطی پشت هسته */}
      <div className="ldc-anim-halo absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 opacity-70"
        style={{ width: '62%', height: '62%', borderRadius: '50%', background: 'conic-gradient(from 0deg, transparent 0%, rgba(250,204,21,.35) 12%, transparent 26%, rgba(139,92,246,.4) 42%, transparent 58%, rgba(34,211,238,.35) 74%, transparent 88%)', filter: 'blur(14px)' }} />

      {/* ————— ماهواره‌ها ————— */}
      {SATS.map((s, i) => (
        <div key={s.id} className="ldc-orbit-ring-anim absolute inset-[6%]" style={{ animationDelay: `${-i * 6.5}s` }}>
          <div className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2">
            <div className="ldc-orbit-item-counter" style={{ animationDelay: `${-i * 6.5}s` }}>
              <div className="relative flex flex-col items-center rounded-2xl px-2.5 pb-2 pt-2.5 shadow-2xl"
                style={{
                  background: s.bg,
                  border: `1px solid ${s.accent}55`,
                  boxShadow: `0 10px 36px rgba(0,0,0,.55), 0 0 22px ${s.glow}`,
                  minWidth: 98,
                  backdropFilter: 'blur(14px)',
                }}>
                <div className="absolute -top-2.5 flex h-6 w-6 items-center justify-center rounded-full border"
                  style={{ background: '#0a0618', borderColor: `${s.accent}88`, boxShadow: `0 0 12px ${s.glow}` }}>
                  <s.icon size={12} style={{ color: s.accent }} strokeWidth={2.4} />
                </div>
                <div className="mt-1 flex h-[52px] items-center justify-center"><SatArt id={s.id} /></div>
                <div className="mt-1 text-[13px] font-extrabold leading-none text-white">{s.label}</div>
                <div className="mt-0.5 flex items-center gap-1 text-[10px] font-semibold" style={{ color: s.accent }}>
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="absolute h-full w-full animate-ping rounded-full opacity-70" style={{ background: s.accent }} />
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: s.accent }} />
                  </span>
                  {s.sub}
                </div>
              </div>
            </div>
          </div>
        </div>
      ))}

      {/* نقاط چرخان کوچک در جهت معکوس */}
      <div className="ldc-orbit-ring-anim-rev pointer-events-none absolute inset-[17%]">
        {[0, 1, 2].map((k) => (
          <div key={k} className="absolute inset-0" style={{ transform: `rotate(${k * 120}deg)` }}>
            <div className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2">
              <div className="ldc-orbit-item-counter-rev">
                <div className="h-2.5 w-2.5 rounded-full" style={{ background: k === 1 ? '#22d3ee' : '#facc15', boxShadow: `0 0 12px ${k === 1 ? '#22d3ee' : '#facc15'}` }} />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* ————— هسته ————— */}
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
        {/* درخشش بیرونی */}
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full transition-all duration-700"
          style={{
            width: 212, height: 212,
            background: complete
              ? 'radial-gradient(circle, rgba(250,204,21,.35), rgba(250,204,21,.08) 55%, transparent 70%)'
              : 'radial-gradient(circle, rgba(139,92,246,.35), rgba(139,92,246,.08) 55%, transparent 70%)',
            filter: 'blur(6px)',
            animation: 'ldc-pulse-glow 3s ease-in-out infinite',
          }} />
        {/* حلقهٔ پیشرفت svg */}
        <svg width="224" height="224" viewBox="0 0 224 224" className="-rotate-90">
          <defs>
            <linearGradient id="ldcProgG" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#facc15" />
              <stop offset="35%" stopColor="#e879f9" />
              <stop offset="65%" stopColor="#8b5cf6" />
              <stop offset="100%" stopColor="#22d3ee" />
            </linearGradient>
            <filter id="ldcRingGlow" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="5" result="b" />
              <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
          </defs>
          <circle cx="112" cy="112" r={R} fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="9" />
          <circle cx="112" cy="112" r={R} fill="none" stroke="url(#ldcProgG)" strokeWidth="9" strokeLinecap="round"
            strokeDasharray={C} strokeDashoffset={off} filter="url(#ldcRingGlow)"
            style={{ transition: 'stroke-dashoffset .25s ease-out' }} />
          {/* تیک‌ها */}
          {Array.from({ length: 48 }).map((_, i) => {
            const a = (i / 48) * Math.PI * 2;
            const done = (i / 48) * 100 <= progress;
            return (
              <circle key={i} cx={112 + Math.cos(a) * (R + 12)} cy={112 + Math.sin(a) * (R + 12)} r={i % 12 === 0 ? 2 : 1}
                fill={done ? '#facc15' : 'rgba(255,255,255,.14)'} opacity={done ? 1 : 0.7} />
            );
          })}
        </svg>

        {/* کارت هسته */}
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <div className="ldc-glass-deep relative flex h-[148px] w-[148px] flex-col items-center justify-center overflow-hidden rounded-[38px] shadow-[0_20px_70px_rgba(0,0,0,.6)]"
            style={{ borderColor: complete ? 'rgba(250,204,21,.55)' : 'rgba(255,255,255,.14)', boxShadow: complete ? '0 0 0 1px rgba(250,204,21,.4), 0 0 60px rgba(250,204,21,.35), 0 20px 70px rgba(0,0,0,.6)' : undefined }}>
            {/* شفق درونی */}
            <div className="absolute -left-8 -top-8 h-24 w-24 rounded-full bg-purple-600/40 blur-2xl" style={{ animation: 'ldc-aurora-a 5s ease-in-out infinite' }} />
            <div className="absolute -bottom-8 -right-8 h-24 w-24 rounded-full bg-amber-500/30 blur-2xl" style={{ animation: 'ldc-aurora-b 6s ease-in-out infinite' }} />
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              <div className="absolute inset-y-0 w-10 bg-gradient-to-r from-transparent via-white/25 to-transparent" style={{ animation: 'ldc-shine-sweep 3.4s ease-in-out infinite' }} />
            </div>
            <div className={`relative flex h-16 w-16 items-center justify-center rounded-2xl transition-all duration-500 ${complete ? 'scale-110' : 'ldc-anim-bob'}`}
              style={{ background: 'linear-gradient(150deg,#facc15,#f59e0b 55%,#92400e)', boxShadow: '0 8px 30px rgba(250,204,21,.45), inset 0 2px 6px rgba(255,255,255,.5)' }}>
              <Ticket size={34} className="text-[#1a0b00]" strokeWidth={2.4} />
            </div>
            <div className="ldc-font-num relative mt-1.5 text-[22px] font-black leading-none tracking-wider text-white" dir="ltr">
              {Math.floor(progress)}<span className="text-[13px] text-amber-300">%</span>
            </div>
            <div className="relative mt-0.5 text-[11px] font-bold text-white/60">{toFa(Math.floor(progress))}٪</div>
          </div>
        </div>
      </div>
    </div>
  );
}
