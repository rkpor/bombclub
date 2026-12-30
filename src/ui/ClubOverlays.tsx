import { useCallback, useEffect, useRef, useState } from 'react';
import { itemsByKind, itemById, saveStore, frameIdFromItemId, avaFrameIdFromItemId, type StoreItem, type StoreState } from '@/game/store';
import { grantFrame, perksOf, equipFrame, frameOf, storedRecOf, frameById, useHonors } from '@/game/honors'; /* v59: قاب اسم · v76: فقط اهدای مدیریت · v78: فروشگاه قاب اسم + تجهیز */
import { grantAvatarFrame, equipAvatarFrame, ownedAvatarFramesOf, resolveAvatarFrame, useAvatarFrames, AVATAR_FRAMES, type AvatarFrameId } from '@/game/frames'; /* v78: قاب آواتار خریدنی شد */
import { discountedPrice, storePriceOf, adminLog, type AdminState } from '@/game/admin';
import { grantVip, isVip, useVip } from '@/game/vip'; /* v82: سامانهٔ حساب ViP */
import { godOn } from '@/game/god'; /* v89: حالت GoD — همهٔ دروازه‌ها و همهٔ اقلام بدون پرداختی */
import { GOLD_TICKET_PRICE, logReward, saveTreasure, levelOf, type TreasureChest, type TreasureState, type ChestRevealData } from '@/game/club';
import { recordEvent } from '@/game/events';
import { joinMe } from '@/game/tournament';
import { fmtMG, fmtNum } from '@/game/format';
import { sfx } from '@/game/sound';
import { useApp } from '@/lib/store';
import { tuneBool, tuneNum } from '@/lib/tune'; /* v81+82: استودیو به‌روزرسانی */
import { isDailyDeal } from '@/game/deals'; /* v102: پیشنهاد ویژهٔ امروز */
import { StoreModal } from '@/components/StoreModal';
import { VipShopSheet } from '@/components/VipShopSheet'; /* v82: فروشگاه ویژهٔ ViP */
import { TournamentModal } from '@/components/TournamentModal';
import { TreasurePathModal, ChestRevealOverlay } from '@/components/ClubModals';

const buzz = (pattern: number | number[]) => {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* noop */
  }
};

/**
 * Shell-level adapters for the club's rich legacy modals (store, tournament,
 * treasure path). They keep their proven markup, wired to the shared BombClub
 * context so they work from any screen.
 */
export function ClubOverlays() {
  const app = useApp();
  const { overlay, close, open } = app;
  const [reveal, setReveal] = useState<ChestRevealData | null>(null);
  /* v82: فروشگاه ویژهٔ ViP — شیت جدا از فروشگاه اصلی */
  const [vipShopOpen, setVipShopOpen] = useState(false);
  const treasureTest = app.treasureTest;
  /* v82: عضویت ViP کاربر فعلی — زنده */
  const vipRec = useVip(app.name);
  const vipOn = !!vipRec || isVip(app.name) || godOn(); /* v89: چشم خدا به فروشگاه ویژهٔ ViP هم دسترسی دارد */
  /* v78: هم‌گامی زندهٔ مالکیت/فعالیت قاب‌ها برای ویترین فروشگاه */
  useHonors();
  useAvatarFrames();
  const meName = app.name?.trim() || app.user.username;
  const ownedNameFrameIds = [
    ...(storedRecOf(meName)?.frames ?? []),
    ...app.cosmetics.owned.filter((id) => id.startsWith('frame-')).map(frameIdFromItemId),
  ];
  const ownedAvaFrameIds = [
    ...ownedAvatarFramesOf(meName),
    ...app.cosmetics.owned.filter((id) => id.startsWith('avaframe-')).map(avaFrameIdFromItemId),
  ];
  const activeNameFrameId = frameOf(meName)?.id ?? null;
  const activeAvaFrameId = resolveAvatarFrame(app.adminRole, meName);

  /* Escape closes the store / tournament sheets */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && (overlay === 'store' || overlay === 'tournament')) close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [overlay, close]);

  /* refs mirror context state so callbacks always read fresh values */
  const treasureRef = useRef(app.treasure);
  treasureRef.current = app.treasure;
  const cosmeticsRef = useRef(app.cosmetics);
  cosmeticsRef.current = app.cosmetics;
  const adminRef = useRef(app.admin);
  adminRef.current = app.admin;
  const clubRef = useRef(app.club);
  clubRef.current = app.club;
  const tourRef = useRef(app.tour);
  tourRef.current = app.tour;

  /* ————— store ————— */
  const buyItem = useCallback(
    (item: StoreItem) => {
      /* v35: قیمت نهایی = قیمت مدیر × (۱ − ٪ تخفیف سراسری فروشگاه)
         v81: × ضریب قیمت استودیو به‌روزرسانی + سقف خرید روزانه + تأیید دومرحله‌ای */
      const st = adminRef.current.settings;
      /* v82: قیمت اکانت ViP از کلید ویژهٔ پنل مدیریت
         v89: چشم خدا — همهٔ اقلام بدون هیچ پرداختی */
      const price = godOn()
        ? 0
        : item.id === 'vip-account'
        ? Math.round(discountedPrice(Math.round((st.vipPrice ?? 250) * 100) / 100, st.storeDiscountPct) * 100) / 100
        : Math.round(
            discountedPrice(
              storePriceOf(item, adminRef.current.storePrices),
              /* v102: پیشنهاد ویژهٔ امروز — درصد تخفیفِ هم‌سان با نمایش فروشگاه */
              Math.min(
                60,
                st.storeDiscountPct +
                  (tuneBool('shopDealsOn', true) && item.kind !== 'vip'
                    ? isDailyDeal(item.id, Math.max(0, Math.round(tuneNum('shopDealCount', 2))))
                      ? Math.max(0, Math.min(50, Math.round(tuneNum('shopDealPct', 15))))
                      : 0
                    : 0),
              ),
            ) * (tuneNum('shopPriceMul', 100) / 100) * 100,
          ) / 100;
      /* v81: سقف خرید روزانه — صفر یعنی بی‌سقف */
      const cap = Math.max(0, Math.round(tuneNum('shopDailyCap', 0)));
      if (cap > 0) {
        try {
          const day = new Date().toISOString().slice(0, 10);
          const rec = JSON.parse(localStorage.getItem('bombclub-shop-day') || '{}') as { d?: string; n?: number };
          const n = rec.d === day ? rec.n ?? 0 : 0;
          if (n >= cap) {
            sfx.illegal();
            app.showToast(`سقف خرید روزانه (${cap} قلم) پر شده — فردا دوباره`, 'error');
            return;
          }
          localStorage.setItem('bombclub-shop-day', JSON.stringify({ d: day, n: n + 1 }));
        } catch {
          /* بی‌اهمیت */
        }
      }
      /* v81: تأیید دومرحله‌ای خرید */
      if (tuneBool('shopConfirm', false)) {
        const ok = window.confirm(`خرید «${item.name}» با ${fmtMG(price)} بمب گلد تأیید می‌کنید؟`);
        if (!ok) return;
      }
      if (clubRef.current.coins < price) {
        sfx.illegal();
        app.showToast('بمب گلد کافی نیست — از کیف پول شارژ کن', 'error');
        return;
      }
      app.updateClub((c) => ({ ...c, coins: Math.max(0, c.coins - price), xp: c.xp + Math.max(10, Math.round(tuneNum('ecoShopXp', 30))) })); /* v82: XP خرید از استودیو */
      app.updateCosmetics((prev: StoreState) => {
        /* v65: خرید Change ID = +۱ اعتبار تغییر شناسه */
        const next: StoreState = {
          ...prev,
          owned: [...new Set([...prev.owned, item.id])],
          ...(item.id === 'vip-changeid' ? { changeIdUses: (prev.changeIdUses ?? 0) + 1 } : {}),
        };
        saveStore(next);
        return next;
      });
      try {
        logReward({ ts: Date.now(), kind: 'shop', label: `خرید «${item.name}» از فروشگاه`, itemIds: [item.id], gold: -price });
      } catch {
        /* noop */
      }
      try {
        app.setEvents(recordEvent(app.events, {
          kind: 'shop',
          label: `خرید «${item.name}» از فروشگاه`,
          detail: 'اقلام ظاهری فعال شد',
          gold: -price,
        }));
      } catch {
        /* noop */
      }
      app.updateAdmin(adminLog(adminRef.current, 'store', `خرید «${item.name}» (${fmtMG(price)} بمب گلد) از فروشگاه`));
      /* v102: لرزش خرید موفق — کلید استودیو shopBuyHaptic */
      if (tuneBool('shopBuyHaptic', true)) {
        try { navigator.vibrate?.([18, 40, 18]); } catch { /* پشتیبانی نمی‌شود */ }
      }
      /* v59 · v78: قاب اسم از فروشگاه — خرید، مالکیت را به افتخارات بازیکن می‌دهد و
         همان لحظه تجهیز می‌شود؛ بدون صندوقچهٔ هدیهٔ مدیریت (آن مخصوص اهدای ادمین است) */
      if (item.kind === 'frame') {
        grantFrame(app.name, frameIdFromItemId(item.id), true, false);
      }
      /* v82: خرید اکانت ViP از فروشگاه — کلید ادمین + اعطای فوری + لاگ + نوتیف */
      if (item.id === 'vip-account') {
        grantVip(app.name || 'بازیکن', 'فروشگاه', 'shop');
        app.updateAdmin(adminLog(adminRef.current, 'store', `${app.name || 'بازیکن'} با خرید از فروشگاه عضو ViP شد (${fmtMG(price)} بمب گلد)`));
        /* v82: خوش‌آمد جشن عضویت — با کلید استودیو */
        app.pushNotif({
          icon: 'sparkles',
          title: { fa: 'اکانت ViP شما فعال شد ✦', en: 'Your ViP account is active ✦' },
          body: { fa: 'رنک ViP روی پروفایل شما نشست؛ فروشگاه ویژهٔ ViP و آیکون‌های ویژه هم باز شدند — با افتخار ViP باشید!', en: 'Your ViP rank is live; the exclusive ViP shop and special icons are unlocked — enjoy being ViP!' },
        });
        if (tuneBool('vipAutoWelcome', true)) {
          app.showToast('با افتخار ViP شدید — رنک ویژه روی پروفایل شما نشست ✦', 'success');
        }
        sfx.handWin();
      }
      /* v78: قاب آواتار از فروشگاه — مالکیت + تجهیز فوری روی عکس پروفایل */
      if (item.kind === 'avaframe') {
        grantAvatarFrame(app.name, avaFrameIdFromItemId(item.id) as AvatarFrameId, true, false);
      }
      /* v38: هر خرید کاربر = نوتیف واقعی — v81: با کلید نوتیف فروشگاه */
      if (tuneBool('evtNotifStore', true) && tuneBool('shopBill', true)) {
        app.pushNotif({
          icon: 'gift',
          title: { fa: 'خرید موفق از فروشگاه', en: 'Store purchase complete' },
          body: { fa: `«${item.name}» با ${fmtMG(price)} بمب گلد خریداری شد و همین حالا فعال است.`, en: `“${item.name}” was purchased for ${fmtMG(price)} BombGold and is active right now.` },
        });
      }
      /* v81: جلوهٔ جشن خرید در StoreModal با کلید استودیو کنترل می‌شود (fireBurst) */
      /* v81: جمعه‌ها انرژی هدیه */
      if (tuneBool('shopFriday', false) && new Date().getDay() === 5) {
        app.grantHealth(1);
        app.showToast('جمعه‌مبارکه — ۱ انرژی هدیهٔ فروشگاه ⚡');
      }
      sfx.coin();
      app.showToast(`«${item.name}» ${'به سبد اقلام شما اضافه شد'}`);
    },
    [app],
  );

  const equip = useCallback(
    (patch: Partial<StoreState>) => {
      app.updateCosmetics((prev) => ({ ...prev, ...patch }));
      sfx.click();
    },
    [app],
  );

  /* ————— v35: خرید بستهٔ انرژی سلامت — قیمت هر واحد از پنل مدیر + ٪ تخفیف ————— */
  const buyHealth = useCallback(
    (units: number) => {
      const st = adminRef.current.settings;
      const price = discountedPrice(Math.round(units * (st.healthUnitPrice || 0.5) * 100) / 100, st.storeDiscountPct);
      if (clubRef.current.coins < price) {
        sfx.illegal();
        app.showToast('بمب گلد کافی نیست — از کیف پول شارژ کن', 'error');
        return;
      }
      app.updateClub((c) => ({ ...c, coins: Math.max(0, c.coins - price), xp: c.xp + 20 }));
      app.grantHealth(units);
      try {
        logReward({ ts: Date.now(), kind: 'shop', label: `خرید ${units} واحد انرژی سلامت از فروشگاه`, itemIds: [], gold: -price });
      } catch {
        /* noop */
      }
      try {
        app.setEvents(recordEvent(app.events, {
          kind: 'shop',
          label: `خرید ${units} انرژی سلامت`,
          detail: `قیمت: ${fmtMG(price)} بمب گلد · موجودی جدید: ${app.health + units}`,
          gold: -price,
        }));
      } catch {
        /* noop */
      }
      app.updateAdmin(adminLog(adminRef.current, 'store', `بازیکن ${units} واحد انرژی سلامت به ${fmtMG(price)} بمب گلد خرید`));
      /* v38: خرید بستهٔ انرژی هم نوتیف دارد */
      app.pushNotif({
        icon: 'check',
        title: { fa: 'شارژ انرژی سلامت', en: 'Health energy topped up' },
        body: { fa: `${units} واحد انرژی سلامت با ${fmtMG(price)} بمب گلد خریداری شد — موجودی جدید: ${app.health + units} ⚡`, en: `${units} health energy units were purchased for ${fmtMG(price)} BombGold — new balance: ${app.health + units} ⚡` },
      });
      app.showToast(`+${units} انرژی سلامت — جمع: ${app.health + units} ⚡`);
      sfx.coin();
    },
    [app],
  );

  /* ————— tournament ————— */
  const claimTourTicket = useCallback(() => {
    const t = tourRef.current;
    if (!t || t.status !== 'lobby') {
      sfx.illegal();
      return;
    }
    /* v82: تأیید پیش از دریافت بلیط — با کلید استودیو (پیش‌فرض خاموش) */
    if (tuneBool('trnJoinConfirm', false) && !window.confirm(`عضویت در لابی تورنومنت «${t.title}» تأیید می‌کنید؟`)) {
      sfx.click();
      return;
    }
    const me = app.name.trim().slice(0, 14) || 'بازیکن';
    if (!t.participants.some((x) => x.you) && t.participants.length >= t.capacity) {
      sfx.illegal();
      return;
    }
    app.setTicket({ tourId: t.id, ts: Date.now() });
    app.setTour(joinMe(t, me));
    app.updateAdmin(adminLog(adminRef.current, 'admin', `${me} با دریافت بلیط، عضو لابی تورنومنت «${t.title}» شد`));
    sfx.handWin();
    app.showToast('بلیط شما صادر شد — به لابی تورنومنت خوش آمدید 🎫');
  }, [app]);

  const requestTourRound = useCallback(() => {
    app.requestTourRound();
  }, [app]);

  const tourGameMaintained = (() => {
    const st = adminRef.current.settings;
    const g = app.tour?.game;
    if (!g) return false;
    return !!(st.maintenance || st.gameMaintenance?.[g]);
  })();

  /* ————— treasure path ————— */
  const claimChest = useCallback(
    (chest: TreasureChest) => {
      const t = treasureRef.current;
      const test = treasureTest;
      if (!adminRef.current.settings.treasureEnabled && !test) return;
      if (t.claimed.includes(chest.id)) return;
      if (!test && t.played < chest.threshold) return;
      const mult = t.ticket ? 2 : 1;
      /* v81: شانس گنجینه از پنل مدیریت — ۲۰۰٪ یعنی احتمال پوچ نصف */
      const luck = Math.max(0.5, Math.min(2, tuneNum('ecoTreasureLuck', 100) / 100));
      const pouch = Math.random() < chest.pouchChance / luck;
      let coins = 0;
      const grantedItems: string[] = [];

      const grantItem = (id: string) => {
        if (cosmeticsRef.current.owned.includes(id)) {
          coins += chest.fallbackGold * mult;
        } else {
          grantedItems.push(id);
          coins += (chest.itemBonusGold ?? 0) * mult;
          app.updateCosmetics((prev) => {
            const next: StoreState = { ...prev, owned: [...prev.owned, id] };
            saveStore(next);
            return next;
          });
        }
      };

      if (!pouch) {
        coins = chest.gold * mult;
        if (chest.loot === 'dice+ground') {
          const pickRandom = (pool: StoreItem[]): StoreItem | null => (pool.length ? pool[Math.floor(Math.random() * pool.length)] : null);
          const owned = cosmeticsRef.current.owned;
          const dicePool = itemsByKind('dice').filter((i) => !owned.includes(i.id));
          const groundPool = [...itemsByKind('table'), ...itemsByKind('background')].filter((i) => !owned.includes(i.id));
          const die = pickRandom(dicePool);
          const ground = pickRandom(groundPool);
          if (die) grantItem(die.id);
          else coins += chest.fallbackGold * mult;
          if (ground) grantItem(ground.id);
          else coins += chest.fallbackGold * mult;
        } else if (chest.itemId) {
          grantItem(chest.itemId);
        }
      }
      const claimedNext: TreasureState = { ...t, claimed: [...t.claimed, chest.id] };
      saveTreasure(claimedNext);
      app.setTreasure(claimedNext);
      if (pouch) {
        app.updateClub((c) => ({ ...c, xp: c.xp + 15 }));
        buzz([30, 40, 30]);
      } else {
        app.updateClub((c) => ({ ...c, coins: Math.round((c.coins + coins) * 100) / 100, xp: c.xp + 60 }));
        buzz([40, 60, 40]);
      }
      const nm = app.name.trim() || 'بازیکن';
      const itemNames = grantedItems.map((id) => itemById(id)?.name ?? '').filter(Boolean).join(' + ');
      app.updateAdmin(
        adminLog(
          adminRef.current,
          'treasure',
          pouch
            ? `صندوق «${chest.label}» توسط ${nm} باز شد — پوچ!`
            : `صندوق «${chest.label}» توسط ${nm} باز شد — ${fmtNum(coins)} بمب گلد${itemNames ? ` + ${itemNames}` : ''}${test ? ' (تست مدیر)' : ''}`,
        ),
      );
      setReveal({ chest, pouch, gold: coins, itemIds: grantedItems, test });
      try {
        logReward({
          ts: Date.now(),
          kind: 'chest',
          label: `${chest.label}${test ? ' (تست مدیر)' : ''}`,
          itemIds: grantedItems,
          gold: pouch ? 0 : coins,
          pouch,
        });
      } catch {
        /* noop */
      }
      try {
        app.setEvents(recordEvent(app.events, {
          kind: 'chest',
          label: pouch ? `صندوق «${chest.label}» باز شد — پوچ` : `صندوق «${chest.label}» باز شد`,
          detail: pouch ? undefined : `${fmtNum(coins)} بمب گلد${itemNames ? ` + ${itemNames}` : ''}`,
          gold: pouch ? 0 : coins,
        }));
      } catch {
        /* noop */
      }
      /* v81: نوتیف گنجینه با کلید پنل مدیریت */
      if (tuneBool('evtNotifTreasure', true) && !pouch) {
        app.pushNotif({
          icon: 'gift',
          title: { fa: `صندوقچهٔ ${chest.label} باز شد`, en: `${chest.label} opened` },
          body: { fa: `${fmtNum(coins)} بمب گلد${itemNames ? ` + ${itemNames}` : ''} به حساب شما رسید.`, en: `${fmtNum(coins)} BombGold${itemNames ? ` + ${itemNames}` : ''} was credited.` },
        });
      }
    },
    [app, treasureTest],
  );

  const buyGoldenTicket = useCallback(() => {
    const t = treasureRef.current;
    if (!adminRef.current.settings.treasureEnabled || t.ticket) return;
    if (clubRef.current.coins < GOLD_TICKET_PRICE) {
      sfx.illegal();
      app.showToast(`بلیت طلایی ${fmtMG(GOLD_TICKET_PRICE)} بمب گلد است — موجودی کافی نیست`, 'error');
      return;
    }
    const next: TreasureState = { ...t, ticket: true };
    saveTreasure(next);
    app.setTreasure(next);
    app.updateClub((c) => ({ ...c, coins: Math.max(0, c.coins - GOLD_TICKET_PRICE) }));
    sfx.coin();
    app.updateAdmin(adminLog(adminRef.current, 'treasure', 'بلیت طلایی امروز فعال شد — پاداش‌های طلایی ×2'));
    app.showToast('بلیت طلایی فعال شد — پاداش‌ها دوبرابر ✨');
  }, [app]);

  return (
    <>
      <StoreModal
        open={overlay === 'store'}
        onClose={close}
        coins={app.club.coins}
        store={app.cosmetics}
        tableTheme={app.club.theme}
        storeEnabled={app.admin.settings.storeEnabled && app.sectionEnabled('store')}
        prices={app.admin.storePrices}
        bombGoldToman={app.admin.settings.bombGoldToman}
        health={app.health}
        healthUnitPrice={app.admin.settings.healthUnitPrice}
        discountPct={app.admin.settings.storeDiscountPct}
        level={levelOf(app.club.xp).level}
        /* v82: سامانهٔ ViP — گیت ادمین + قیمت + ورودی فروشگاه ویژه */
        vipShopOpen={app.admin.settings.vipShopOpen !== false}
        vipPrice={app.admin.settings.vipPrice}
        isVipUser={vipOn}
        onOpenVipShop={() => setVipShopOpen(true)}
        onBuy={buyItem}
        onBuyHealth={buyHealth}
        /* v55: بسته‌های ویژه — قیمت کسر می‌شود، بمب گلد هدیه به کیف پول + شارژ باتری به سلامت */
        onBuyPack={(gold, charge, price) => {
          const net = Math.round((price - gold) * 100) / 100;
          app.updateClub((c) => ({ ...c, coins: Math.max(0, Math.round((c.coins - net) * 100) / 100) }));
          if (charge > 0) app.grantHealth(charge);
          try {
            app.setEvents(recordEvent(app.events, {
              kind: 'chest',
              label: 'بستهٔ ویژهٔ فروشگاه باز شد',
              detail: `+${gold} بمب گلد + ${charge} شارژ باتری`,
              gold,
            }));
          } catch {
            /* noop */
          }
        }}
        kindsOff={app.admin.settings.storeKindOff}
        /* v78: قاب‌ها — ویترین با مالکیت واقعی + تجهیز یک‌لمسی از خود فروشگاه */
        ownedNameFrameIds={ownedNameFrameIds}
        ownedAvaFrameIds={ownedAvaFrameIds}
        activeNameFrameId={activeNameFrameId}
        activeAvaFrameId={activeAvaFrameId}
        onEquipFrame={(fid) => {
          equipFrame(meName, fid);
          sfx.click();
          const fa = frameById(fid)?.fa ?? fid;
          app.showToast(`قاب «${fa}» دور نام شما فعال شد — در چت و پروفایل می‌درخشد ✨`, 'success');
        }}
        onEquipAvaFrame={(fid) => {
          equipAvatarFrame(meName, fid as AvatarFrameId);
          sfx.click();
          const fa = AVATAR_FRAMES[fid as AvatarFrameId]?.fa ?? fid;
          app.showToast(`قاب «${fa}» روی عکس پروفایل شما نشست ✨`, 'success');
        }}
        badgeDiscount={perksOf(app.name).store}
        onEquipTable={(t) => {
          app.updateClub((c) => ({ ...c, theme: t }));
          sfx.click();
        }}
        onEquipBackground={(b) => equip({ background: b })}
        onEquipCheckers={(c) => equip({ checkers: c })}
        onEquipDice={(d) => equip({ dice: d })}
        onEquipBoard={(b) => equip({ board: b })}
        onEquipDeck={(d) => equip({ deck: d })}
        onOpenWallet={() => {
          close();
          /* v29: کیف پول داخل پروفایل است */
          app.setProfileTab('wallet');
          app.navigate('profile');
        }}
      />
      {/* ————— v82: فروشگاه ویژهٔ ViP — فقط دارندهٔ اکانت می‌بیند؛ خرید مستقیم و جداست ————— */}
      <VipShopSheet
        open={vipShopOpen && vipOn}
        owned={app.cosmetics.owned}
        coins={app.club.coins}
        shopOpen={app.admin.settings.vipShopOpen !== false}
        itemOff={app.admin.settings.vipShopItemOff ?? {}}
        onClose={() => setVipShopOpen(false)}
        onBuy={(id, price, name) => {
          const st = adminRef.current.settings;
          if (st.vipShopOpen === false || (st.vipShopItemOff ?? {})[id]) {
            sfx.illegal();
            app.showToast('این قلم یا کل فروشگاه ویژه فعلاً توسط مدیریت بسته شده است', 'error');
            return;
          }
          if (app.cosmetics.owned.includes(id)) return;
          const effPrice = godOn() ? 0 : price; /* v89: چشم خدا — بدون هیچ پرداختی */
          if (clubRef.current.coins < effPrice) {
            sfx.illegal();
            app.showToast('بمب گلد کافی نیست — از کیف پول شارژ کن', 'error');
            return;
          }
          app.updateClub((c) => ({ ...c, coins: Math.max(0, Math.round((c.coins - effPrice) * 100) / 100) }));
          app.updateCosmetics((prev) => {
            const next: StoreState = { ...prev, owned: [...new Set([...prev.owned, id])] };
            saveStore(next);
            return next;
          });
          app.updateAdmin(adminLog(adminRef.current, 'store', `خرید ویژهٔ ViP: «${name}» (${fmtMG(effPrice)} بمب گلد${godOn() ? ' — چشم خدا: رایگان' : ''}) توسط ${app.name || 'بازیکن'}`));
          app.pushNotif({
            icon: 'gift',
            title: { fa: 'خرید ویژهٔ ViP ثبت شد', en: 'Exclusive ViP purchase recorded' },
            body: { fa: `«${name}» با ${fmtMG(price)} بمب گلد فعال شد — از پروفایل ببینید.`, en: `“${name}” was activated for ${fmtMG(price)} BombGold — see it on your profile.` },
          });
          app.showToast(`«${name}» فعال شد — ویژهٔ اعضای ViP ✦`);
          sfx.coin();
        }}
      />
      <TournamentModal
        open={overlay === 'tournament' && !!app.tour}
        onClose={close}
        tour={app.tour}
        ticket={app.ticket}
        playerName={app.name}
        chestItemNames={(app.tour?.chestItems ?? []).map((id) => itemById(id)?.name ?? '').filter(Boolean).join(' + ')}
        canStartRound={!tourGameMaintained && app.screen !== 'play'}
        onClaimTicket={claimTourTicket}
        onPlayRound={requestTourRound}
        fame={app.fame}
      />
      {overlay === 'treasure' && (
      <TreasurePathModal
        treasure={app.treasure}
        coins={app.club.coins}
        enabled={app.admin.settings.treasureEnabled && app.sectionEnabled('treasure')}
        test={treasureTest}
        onClose={() => {
          close();
          app.setTreasureTest(false);
        }}
        onClaim={claimChest}
        onResetTest={() => {
          const next: TreasureState = { ...treasureRef.current, claimed: [] };
          saveTreasure(next);
          app.setTreasure(next);
        }}
        onBuyTicket={buyGoldenTicket}
        onPlay={() => {
          close();
          app.setTreasureTest(false);
          app.play('hokm');
        }}
      />
      )}
      {reveal && (
        <ChestRevealOverlay
          reveal={reveal}
          onClose={() => {
            setReveal(null);
            if (treasureTest) open('treasure');
          }}
        />
      )}
    </>
  );
}

/** AdminState helper re-export guard (keeps tree-shaking honest) */
export type { AdminState };
