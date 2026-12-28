import { useLang } from '@/lib/i18n';
import { badgeTierOf, bracketLabel } from '@/game/levelBadge';
import { cn } from '@/utils/cn';
import { RankShield, shieldOfBadgeTier } from '@/components/RankShield';

/**
 * نشان لول بازیکن — v83: نشان سپری VIP کلاب (مدل ارسالی کاربر)
 * ─────────────────────────────────────────────
 * درخواست کاربر: «به‌جای رنک‌ها در پروفایل و نام کاربری از این مدل‌ها استفاده کن» —
 * نشان‌های سپری تاج‌دار بال‌دار (طلایی ۳★، برنزی ۲★، نقره‌ای ۱★) جای مدال‌های قبلی.
 * v84 قانون کاربر: «فقط کاربران VIP آیکونشون VIP باشه» — نشان لول/رنک بازی هرگز
 * واژهٔ VIP ندارد (پیش‌فرض vipWord=false)؛ نشان VIP فقط برای عضو واقعی ViP در
 * چیپ «رنک ViP»، مدال آواتار پروفایل و مدال نوار بالا نقش می‌بندد.
 * هر رتبهٔ نشان پالت خودش را روی همان هنر سپری می‌گیرد و شمار ستاره با بالاتر
 * رفتن رتبه زیاد می‌شود (۱★ → ۲★ → ۳★).
 * API همان نسخه‌های قبل می‌ماند (level/size/className/title/hideNum)
 * تا همهٔ جای‌های فعلی — چت، لابی، نوار بازی، پروفایل و پنل — بی‌دست‌کاری بمانند.
 */
const SHIELD_SIZE: Record<'xs' | 'sm' | 'md' | 'lg' | 'xl', number> = { xs: 15, sm: 18, md: 22, lg: 30, xl: 40 };

export function LevelBadge({
  level,
  size = 'md',
  className,
  title,
  hideNum,
}: {
  level: number;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  title?: string;
  hideNum?: boolean;
}) {
  const { t, digits } = useLang();
  const tier = badgeTierOf(level);
  const lv = Math.max(1, Math.floor(level || 1));
  const legendary = tier.id === 'crown';
  const tip = title ?? `${tier.fa} · ${t('لول', 'Level')} ${digits(lv)} · ${bracketLabel(tier, digits)}`;
  const { variant, stars } = shieldOfBadgeTier(tier);

  return (
    <span
      className={cn('lvl-badge', `lvl-${size}`, legendary && 'lvl-legendary', className)}
      dir="ltr"
      title={tip}
      style={{ ['--lvl-glow' as string]: tier.glow }}
    >
      <span className="lvl-medal-art">
        {/* v83: نشان سپری — هنر برداری تاج+بال+سپر با پالت رتبهٔ فعلی */}
        <RankShield variant={variant} stars={stars} size={SHIELD_SIZE[size]} className="lvl-shield" title={tip} />
        {legendary && <span className="lvl-legend-ring" aria-hidden />}
        {legendary && <span className="lvl-legend-crown" aria-hidden>♛</span>}
      </span>
      {!hideNum && (
        <span className="lvl-pill" style={{ background: `linear-gradient(165deg, ${tier.pill[0]}, ${tier.pill[1]})` }}>
          {digits(lv)}
        </span>
      )}
    </span>
  );
}
