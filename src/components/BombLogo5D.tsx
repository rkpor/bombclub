import { motion } from 'framer-motion';

/* ————————————————— لوگوی ۵ بعدی بمب کلاب (v48) —————————————————
   لوگوی صفحهٔ ورود — ساخته‌شده از خلاصهٔ بازی‌های برنامه:
     🃏 کارت‌ها (حکم، شلم، اسپیک) · 🎲 تاس (نرد) · ⚽ فوتبال انگشتی · 🏆 تورنومنت · ♠ پیک · 👑 تاج
   پنج لایهٔ عمق: حلقهٔ نورانی چرخان + حلقهٔ نقطه‌چین معکوس + مدار بازی‌ها +
   کاشی شیشه‌ای با اکسترود سه‌بعدی حرف M + بازتاب و ذرات — همگی CSS خالص و
   با احترام به prefers-reduced-motion.
—————————————————————————————————————————————————————————————— */

/** نمادهای بازی‌های برنامه روی مدار لوگو */
const ORBIT_ICONS = ['🃏', '🎲', '⚽', '🏆', '♠️', '👑'];

export function BombLogo5D({ size = 178 }: { size?: number }) {
  const orbitRadius = Math.round(size * 0.47);
  return (
    <motion.div
      className="logo5d-scene relative"
      style={{ width: size, height: size }}
      initial={{ opacity: 0, scale: 0.82, y: 18 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.65, ease: [0.2, 0.7, 0.2, 1] }}
      data-testid="bomb-logo-5d"
      aria-label="BombClub 5D logo"
    >
      {/* ذرات درخشان اطراف لوگو */}
      {[14, 34, 55, 76, 92].map((d, i) => (
        <span key={i} className="logo5d-spark" style={{ animationDelay: `${i * 0.55}s`, inset: `${d * 0.1}%` }} />
      ))}

      {/* لایهٔ ۱ — حلقهٔ نورانی conic چرخان */}
      <span className="logo5d-ring" />
      {/* لایهٔ ۲ — حلقهٔ نقطه‌چین با چرخش معکوس */}
      <span className="logo5d-ring logo5d-ring--dash" />

      {/* لایهٔ ۳ — مدار بازی‌های برنامه */}
      <div className="logo5d-orbit" style={{ ['--orbit-r' as string]: `${orbitRadius}px` }}>
        {ORBIT_ICONS.map((e, i) => (
          <span key={i} className="logo5d-orbit-item" style={{ transform: `rotate(${i * (360 / ORBIT_ICONS.length)}deg) translateY(calc(-1 * var(--orbit-r)))` }}>
            <span className="logo5d-orbit-keep">
              <span className="logo5d-orbit-icon" style={{ animationDelay: `${i * 0.4}s` }}>{e}</span>
            </span>
          </span>
        ))}
      </div>

      {/* لایهٔ ۴ و ۵ — کاشی شیشه‌ای با عمق سه‌بعدی + بازتاب */}
      <div className="logo5d-tilt">
        <div className="logo5d-core">
          <span className="logo5d-shine" />
          <span className="logo5d-mono" aria-hidden>B</span>
        </div>
        <span className="logo5d-reflection" aria-hidden />
      </div>
    </motion.div>
  );
}
