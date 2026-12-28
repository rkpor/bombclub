import { type CSSProperties } from 'react';
import {
  useHonors,
  honorsOf,
  frameOf,
  chatGlowOf,
  CROWN_ICON,
  HORSE_ICON,
  STAR_ICON,
  badgeById,
  frameById,
} from '@/game/honors';
import { useLang } from '@/lib/i18n';

/* ————————————————— قطعه‌های مشترک افتخارات (v59) —————————————————
   HonorsMark: آیکون سیستمی کنار نام — تاج فقط برای مدیر کل (قابل خاموش/روشن)،
   «چشمِ ناظر» (v79) فقط ناظر سطح ۲، ستاره فقط ناظر سطح ۱ و در غیر این صورت نشان فعال خودش.
   nameFx: استایل «قاب اسم» + هالهٔ نشان روی متن نام در چت و پروفایل. ———— */

export function HonorsMark({
  name,
  adminOwn = false,
  size = 14,
}: {
  name: string;
  /** این نام، حساب مدیر کل است؟ (فقط تاج — با کلید پنل قابل خاموش‌کردن) */
  adminOwn?: boolean;
  size?: number;
}) {
  const honors = useHonors();
  const { t } = useLang();
  /* v61: سایز مناسب در چت — آیکون هم‌قد حروف، همیشه صاف روی خط پایه */
  const dim = { width: size, height: size, display: 'inline-block', verticalAlign: '-2.5px', flex: 'none' } as CSSProperties;

  if (adminOwn) {
    /* فقط تاج کنار نام ادمین فعال است — و مدیر می‌تواند خاموشش کند */
    if (!honors.crown) return null;
    return <img src={CROWN_ICON} alt="" draggable={false} style={dim} className="honors-mark honors-mark-lg" title={t('مدیر کل کلاب', 'Club owner')} />;
  }

  const view = honorsOf(name);
  if (view.observer === 2) {
    return <img src={HORSE_ICON} alt="" draggable={false} style={dim} className="honors-mark honors-mark-lg" title={t('ناظر سطح ۲', 'Observer Lv2')} />;
  }
  if (view.observer === 1) {
    return <img src={STAR_ICON} alt="" draggable={false} style={dim} className="honors-mark honors-mark-lg" title={t('ناظر سطح ۱', 'Observer Lv1')} />;
  }
  if (view.badge) {
    return <img src={view.badge.img} alt="" draggable={false} style={dim} className="honors-mark" title={view.badge.faDesc} />;
  }
  return null;
}

/** استایل نام با قاب + هاله — برای <span> نام در چت/پروفایل/لابی
 *  v61: قاب همیشه هم‌اندازهٔ خط متن است — بیرون‌زدگی و بریدگی ندارد */
export function nameFx(name: string | undefined | null, adminOwn = false): CSSProperties | undefined {
  const fr = adminOwn ? frameOf(name) : honorsOf(name).frame;
  const glow = chatGlowOf(name);
  const st: CSSProperties = {};
  if (fr) {
    st.backgroundImage = `url(${fr.img})`;
    st.backgroundSize = '100% 100%';
    st.backgroundRepeat = 'no-repeat';
    st.paddingInline = 10;
    st.paddingBlock = 2;
    st.marginInline = -2;
    st.borderRadius = 8;
    st.display = 'inline-block';
    st.maxWidth = '100%';
    st.overflow = 'hidden';
    st.textOverflow = 'ellipsis';
    st.whiteSpace = 'nowrap';
    st.verticalAlign = 'baseline';
    st.lineHeight = 1.35;
    st.textShadow = '0 1px 2px rgba(0,0,0,.55)';
  }
  if (glow) {
    st.textShadow = `0 0 6px ${glow}, 0 0 14px ${glow}55${fr ? ', 0 1px 2px rgba(0,0,0,.55)' : ''}`;
  }
  return Object.keys(st).length ? st : undefined;
}

/** عنوان فارسی/انگلیسی سمت ناظری یک نام — برای چیپ‌ها */
export function observerChipText(name: string | undefined | null, isFa: boolean): string | null {
  const { observer } = honorsOf(name);
  if (observer === 2) return isFa ? 'ناظر سطح ۲' : 'Observer Lv2';
  if (observer === 1) return isFa ? 'ناظر سطح ۱' : 'Observer Lv1';
  return null;
}

/** قاب فعال یک نام — برای پیش‌نمایش پروفایل/شیت کاربر */
export function plateOf(name: string | undefined | null) {
  return frameOf(name);
}

export { badgeById, frameById };
