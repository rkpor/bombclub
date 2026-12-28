/* ————————————————— مدال لوگوی اسکوربورد — نسخهٔ ۶۱ —————————————————
   «لوگو خفن و جذاب کنار اسکوربورد»: مدال شیشه‌ای ۵بعدی با حلقهٔ نور
   چرخان (کونیک گرادیان)، لبهٔ طلایی برجسته، برق شیشه‌ای و لوگوی رسمی
   همان بازی (یا ایموجی گرادیانی وقتی لوگوی رسمی نداریم). ———— */

import { CATALOG } from '@/lib/catalog';
import { cn } from '@/utils/cn';

export interface HudLogoSpec {
  img?: string;
  emoji: string;
  from: string;
  to: string;
  title: string;
}

/** لوگو و عنوان HUD از دل کاتالوگ رسمی بازی‌ها */
export function gameHudLogo(mode: string): HudLogoSpec {
  const g = CATALOG.find((c) => c.id === mode);
  return {
    img: g?.img,
    emoji: g?.cover.emoji ?? '🎮',
    from: g?.cover.from ?? '#7c3aed',
    to: g?.cover.to ?? '#1e1b4b',
    title: g?.name.fa ?? 'BombClub',
  };
}

export function HudLogo({ spec, size = 'md', className }: { spec: HudLogoSpec; size?: 'sm' | 'md'; className?: string }) {
  return (
    <span className={cn('hud-logo', size === 'sm' && 'hud-logo-sm', className)} title={spec.title} data-testid="hud-logo" aria-hidden>
      <i className="hud-logo-ring" />
      <span className="hud-logo-glass" style={{ background: `linear-gradient(150deg, ${spec.from}, ${spec.to})` }}>
        {spec.img ? (
          <img src={spec.img} alt="" draggable={false} className="hud-logo-img" />
        ) : (
          <b className="hud-logo-emoji">{spec.emoji}</b>
        )}
        <i className="hud-logo-gloss" />
      </span>
    </span>
  );
}

/** میان‌بر برای نرد و فوتبال — مدال کوچک کنار ایستگاه تاس */
export function HudLogoMini({ mode }: { mode: string }) {
  return <HudLogo spec={gameHudLogo(mode)} size="sm" />;
}
