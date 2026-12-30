import { useCallback } from "react";
import { FingerSoccerApp, FsMatchResult } from "../fs/FingerSoccerApp";

export interface FbMatchResult {
  won: boolean;
  us: number;
  them: number;
  flicks: number;
  secs: number;
  points: number;
  /** opponent abandoned/disconnected mid-match (rewards are reduced to deter farming) */
  walkover?: boolean;
}

/* ————— FingerFootballGame — full-screen host for Finger Soccer Pro (v19) —————
   BombClub bridge around the new turn-based flick football (fs/ namespace):
   owns nothing but the result mapping — the game ships its own engine
   (physics + AI + renderer), sounds, pre-game wizard and MQTT online play. */
export function FingerFootballGame({
  playerName,
  playerAvatar,
  autoOnline = false,
  onMatchEnd,
  onGoalCelebration,
  appLang,
  onAppLangChange,
  botFillSec,
  onLiveChange,
}: {
  playerName: string;
  /** v99: عکس پروفایل بازیکن از بمب کلاب */
  playerAvatar?: string;
  /** بازی سریع: skip the entry prompt and jump straight into online matchmaking */
  autoOnline?: boolean;
  onExit?: () => void;
  onMatchEnd: (res: FbMatchResult) => void;
  onGoalCelebration?: (usScored: boolean, us: number, them: number) => void;
  /** v33: زبان برنامه — to the fs subsystem */
  appLang?: 'fa' | 'en';
  onAppLangChange?: (l: 'fa' | 'en') => void;
  /** v53 فیکس قفل‌شدن جستجوی آنلاین: ثانیه‌های انتظار قبل از نشستن ربات بمب */
  botFillSec?: number;
  /** v82: مسابقهٔ زنده — جریان حرفه‌ای خروج */
  onLiveChange?: (live: boolean) => void;
}) {
  const handleMatchEnd = useCallback(
    (res: FsMatchResult) => {
      onMatchEnd({
        won: res.won,
        us: res.us,
        them: res.them,
        flicks: res.shots,
        secs: res.secs,
        points: res.won ? (res.walkover ? 150 : 400) : 60,
        walkover: res.walkover,
      });
    },
    [onMatchEnd]
  );

  return (
    <FingerSoccerApp
      playerName={playerName}
      playerAvatar={playerAvatar}
      autoOnline={autoOnline}
      botFillSec={botFillSec}
      onMatchEnd={handleMatchEnd}
      onGoalCelebration={onGoalCelebration}
      appLang={appLang}
      onAppLangChange={onAppLangChange}
      onLiveChange={onLiveChange}
    />
  );
}
