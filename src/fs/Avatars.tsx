import React, { useEffect, useRef } from 'react';
import { drawGlossyPuck, drawPro3DSoccerBall } from './teamsAndFormations';
import { BallStyleId, FormationInfo, PuckStyleId, StadiumId } from './types';

export const OpponentBoyAvatar: React.FC<{
  active?: boolean;
  size?: number;
  placeholder?: boolean;
}> = ({ active = false, size = 38, placeholder = false }) => {
  if (placeholder) {
    return (
      <div
        style={{ width: size, height: size }}
        className="rounded-full bg-[#b8bec6] border-2 border-white/80 flex items-center justify-center shadow shrink-0"
      >
        <svg viewBox="0 0 40 40" className="w-7 h-7 text-white fill-none stroke-current stroke-[2.2]">
          <circle cx="20" cy="14" r="6" />
          <path d="M9 33 C9 25, 31 25, 31 33" strokeLinecap="round" />
        </svg>
      </div>
    );
  }

  return (
    <div
      style={{ width: size, height: size }}
      className={`relative rounded-full p-[2px] transition-all duration-300 shrink-0 ${
        active
          ? 'bg-gradient-to-tr from-amber-400 via-yellow-300 to-sky-400 shadow-[0_0_12px_rgba(250,204,21,0.7)] scale-105'
          : 'bg-white/75 shadow-md'
      }`}
    >
      <svg viewBox="0 0 64 64" className="w-full h-full rounded-full overflow-hidden bg-[#7fd1f7]">
        <circle cx="32" cy="32" r="32" fill="#7fd1f7" />
        <path d="M10 64 C12 47, 52 47, 54 64 Z" fill="#facc15" />
        <path d="M10 64 C12 50, 23 49, 25 64 Z" fill="#2dd4bf" />
        <path d="M54 64 C52 50, 41 49, 39 64 Z" fill="#2dd4bf" />
        <rect x="27" y="41" width="10" height="8" rx="3" fill="#f6b28b" />
        <circle cx="17" cy="31" r="4" fill="#f3a67e" />
        <circle cx="47" cy="31" r="4" fill="#f3a67e" />
        <path
          d="M18 24 C18 13, 46 13, 46 24 L45 34 C45 43, 38 47, 32 47 C26 47, 19 43, 19 34 Z"
          fill="#fbc29d"
        />
        <ellipse cx="26" cy="29" rx="2.3" ry="2.8" fill="#1e1b4b" />
        <ellipse cx="38" cy="29" rx="2.3" ry="2.8" fill="#1e1b4b" />
        <circle cx="26.8" cy="28" r="0.9" fill="#ffffff" />
        <circle cx="38.8" cy="28" r="0.9" fill="#ffffff" />
        <path d="M25 36 Q32 44 39 36 Z" fill="#991b1b" />
        <path d="M26 36.3 H38 Q37.5 38.4 26.5 38.4 Z" fill="#ffffff" />
        <path
          d="M16 29 C14 16, 23 8, 33 9 C44 9, 50 17, 48 29 C46 23, 42 20, 39 23 C36 18, 31 18, 28 23 C24 19, 19 22, 16 29 Z"
          fill="#312e81"
        />
      </svg>
    </div>
  );
};

/* v99: اگر بازیکن عکس پروفایل داشته باشد، به‌جای گربهٔ ثابت همان عکس نشان داده می‌شود */
export const PlayerCatAvatar: React.FC<{ active?: boolean; size?: number; img?: string }> = ({
  active = false,
  size = 40,
  img,
}) => {
  return (
    <div
      style={{ width: size, height: size }}
      className={`relative rounded-xl p-[2.5px] transition-all duration-300 shrink-0 ${
        active
          ? 'bg-gradient-to-tr from-[#ef4444] via-[#facc15] to-[#2563eb] shadow-[0_0_14px_rgba(59,130,246,0.75)] scale-105'
          : 'bg-gradient-to-tr from-[#dc2626] via-[#facc15] to-[#f8fafc] shadow-md'
      }`}
    >
      {img ? (
        <img
          src={img}
          alt=""
          draggable={false}
          className="h-full w-full rounded-[9px] bg-[#66b3f3] object-cover"
        />
      ) : (
      <svg viewBox="0 0 64 64" className="w-full h-full rounded-[9px] overflow-hidden bg-[#66b3f3]">
        <rect width="64" height="64" fill="#66b3f3" />
        <path d="M11 64 C13 47, 51 47, 53 64 Z" fill="#dc2626" />
        <path d="M22 50 L32 62 L42 50" fill="#f8fafc" />
        <path d="M11 64 C12 52, 21 51, 23 64 Z" fill="#2563eb" />
        <path d="M53 64 C52 52, 43 51, 41 64 Z" fill="#2563eb" />
        <polygon points="16,28 18,11 29,21" fill="#78716c" />
        <polygon points="18.5,25 19.5,14.5 26.5,21" fill="#f472b6" />
        <polygon points="48,28 46,11 35,21" fill="#78716c" />
        <polygon points="45.5,25 44.5,14.5 37.5,21" fill="#f472b6" />
        <ellipse cx="32" cy="33" rx="16.5" ry="14.5" fill="#8b8580" />
        <ellipse cx="32" cy="37" rx="9" ry="6.5" fill="#d6d3d1" />
        <path
          d="M32 20 V25 M28 21 L29 25 M36 21 L35 25"
          stroke="#57534e"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="25.5" cy="31.5" r="2.8" fill="#1c1917" />
        <circle cx="38.5" cy="31.5" r="2.8" fill="#1c1917" />
        <circle cx="26.4" cy="30.6" r="1" fill="#ffffff" />
        <circle cx="39.4" cy="30.6" r="1" fill="#ffffff" />
        <polygon points="30,34.5 34,34.5 32,37" fill="#e11d48" />
        <path
          d="M28.5 39 Q32 42 35.5 39"
          stroke="#292524"
          strokeWidth="1.8"
          strokeLinecap="round"
          fill="none"
        />
      </svg>
      )}
    </div>
  );
};

export const PuckCanvasIcon: React.FC<{
  puckStyle: PuckStyleId;
  size?: number;
  selected?: boolean;
}> = ({ puckStyle, size = 46, selected = false }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, size, size);

    if (selected) {
      ctx.fillStyle = '#2187eb';
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, size * 0.49, 0, Math.PI * 2);
      ctx.fill();
    }

    drawGlossyPuck(ctx, puckStyle, size / 2, size / 2, size * 0.39, {
      drawShadow: false,
    });
  }, [puckStyle, size, selected]);

  return <canvas ref={canvasRef} style={{ width: size, height: size }} className="shrink-0" />;
};

export const StadiumPreviewThumb: React.FC<{
  stadiumId: StadiumId;
  selected: boolean;
}> = ({ stadiumId, selected }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const w = 176;
    const h = 92;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);

    const px = 20;
    const py = 12;
    const pw = w - 40;
    const ph = h - 24;

    if (stadiumId === 'red_tehran' || stadiumId === 'blue_capital') {
      const isRed = stadiumId === 'red_tehran';
      ctx.fillStyle = isRed ? '#e06c62' : '#1d4ed8';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1;
      for (let i = 1; i <= 3; i++) {
        ctx.beginPath();
        ctx.roundRect(px - i * 5, py - i * 3, pw + i * 10, ph + i * 6, 12);
        ctx.stroke();
      }
      ctx.fillStyle = isRed ? '#b91c1c' : '#1e3a8a';
      ctx.fillRect(px + 6, 1, pw - 12, 5);
      ctx.fillRect(px + 6, h - 6, pw - 12, 5);

      for (let s = 0; s < 8; s++) {
        ctx.fillStyle = s % 2 === 0 ? '#57a827' : '#4a9420';
        ctx.fillRect(px + (s * pw) / 8, py, pw / 8 + 0.5, ph);
      }
      ctx.strokeStyle = isRed ? '#ef4444' : '#60a5fa';
      ctx.lineWidth = 2.2;
      ctx.strokeRect(px, py, pw, ph);

      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(w / 2, py);
      ctx.lineTo(w / 2, py + ph);
      ctx.stroke();
      ctx.strokeRect(px, py + ph * 0.25, 14, ph * 0.5);
      ctx.strokeRect(px + pw - 14, py + ph * 0.25, 14, ph * 0.5);

      ctx.fillStyle = isRed ? '#d1282e' : '#1d4ed8';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    } else if (stadiumId === 'lusail_gold') {
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(0, 0, w, h);
      for (let s = 0; s < 8; s++) {
        ctx.fillStyle = s % 2 === 0 ? '#57a827' : '#4a9420';
        ctx.fillRect(px + (s * pw) / 8, py, pw / 8 + 0.5, ph);
      }
      ctx.strokeStyle = '#eab308';
      ctx.lineWidth = 2.2;
      ctx.strokeRect(px, py, pw, ph);
      ctx.strokeStyle = 'rgba(254,240,138,0.85)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 11, 0, Math.PI * 2);
      ctx.stroke();
    } else if (stadiumId === 'standard') {
      ctx.fillStyle = '#2b541c';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#57534e';
      ctx.fillRect(px + 8, 2, pw - 16, 5);
      ctx.fillRect(px + 8, h - 7, pw - 16, 5);

      for (let s = 0; s < 8; s++) {
        ctx.fillStyle = s % 2 === 0 ? '#57a827' : '#4a9420';
        ctx.fillRect(px + (s * pw) / 8, py, pw / 8 + 0.5, ph);
      }
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2.2;
      ctx.strokeRect(px, py, pw, ph);

      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(w / 2, py);
      ctx.lineTo(w / 2, py + ph);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeRect(px, py + ph * 0.25, 14, ph * 0.5);
      ctx.strokeRect(px + pw - 14, py + ph * 0.25, 14, ph * 0.5);
    } else if (stadiumId === 'retronica') {
      ctx.fillStyle = '#737068';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#13332b';
      ctx.fillRect(px, py, pw, ph);
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(px, py, pw, ph);

      ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(w / 2 - 16, h / 2, 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(w / 2 + 16, h / 2, 11, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#1b0908';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#341310';
      ctx.fillRect(px, py, pw, ph);
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = 2;
      ctx.strokeRect(px, py, pw, ph);
      ctx.strokeStyle = 'rgba(220, 38, 38, 0.45)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 8, py + 6, pw / 2 - 12, ph - 12);
      ctx.strokeRect(w / 2 + 4, py + 6, pw / 2 - 12, ph - 12);
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 10, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Oversized Signature 3D Corner Ball (exact match to Plato Screenshot 2!)
    drawPro3DSoccerBall(ctx, w - 25, h - 22, 20, {
      spinX: 0.42,
      spinY: 0.24,
      stadium: stadiumId,
      ballStyle: stadiumId === 'blue_capital' ? 'champions_blue' : 'pro_telstar',
      drawShadow: true,
    });
  }, [stadiumId]);

  return (
    <div
      className={`relative rounded-lg overflow-hidden shrink-0 transition-all ${
        selected
          ? 'ring-[2.5px] ring-[#2388eb] shadow-[0_0_12px_rgba(35,136,235,0.55)] opacity-100'
          : 'opacity-70 hover:opacity-95'
      }`}
    >
      <canvas ref={canvasRef} className="w-[162px] h-[85px] sm:w-[176px] sm:h-[92px] block" />
    </div>
  );
};

export const FormationMiniPitch: React.FC<{
  formation: FormationInfo;
  selected: boolean;
  onClick: () => void;
}> = ({ formation, selected, onClick }) => {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex flex-col items-center gap-1.5 group cursor-pointer focus:outline-none"
    >
      <div
        className={`relative w-full aspect-square rounded-[4px] overflow-hidden border transition-all ${
          selected
            ? 'border-white ring-1 ring-white/80 brightness-105 shadow-lg'
            : 'border-white/25 brightness-[0.6] hover:brightness-85'
        }`}
      >
        <svg viewBox="0 0 100 100" className="w-full h-full block">
          {[0, 1, 2, 3, 4].map((i) => (
            <rect
              key={i}
              x="0"
              y={i * 20}
              width="100"
              height="20.5"
              fill={i % 2 === 0 ? '#5aa92c' : '#4e9624'}
            />
          ))}
          <line x1="0" y1="1" x2="100" y2="1" stroke="rgba(255,255,255,0.75)" strokeWidth="1.6" />
          <path
            d="M 26 1 A 24 24 0 0 0 74 1"
            fill="none"
            stroke="rgba(255,255,255,0.75)"
            strokeWidth="1.6"
          />
          <rect
            x="23"
            y="78"
            width="54"
            height="22"
            fill="none"
            stroke="rgba(255,255,255,0.75)"
            strokeWidth="1.6"
          />
          <rect
            x="36"
            y="91"
            width="28"
            height="9"
            fill="none"
            stroke="rgba(255,255,255,0.7)"
            strokeWidth="1.3"
          />

          {formation.topPositions.map(([nx, ny], idx) => {
            const cx = nx * 100;
            const cy = 100 - ny * 175;
            return (
              <g key={idx}>
                <circle cx={cx} cy={cy + 1.5} r="7.5" fill="rgba(0,0,0,0.32)" />
                <circle
                  cx={cx}
                  cy={cy}
                  r="7.2"
                  fill="#1e88e5"
                  stroke="#e2e8f0"
                  strokeWidth="1.5"
                />
                <ellipse cx={cx} cy={cy - 2.2} rx="4.2" ry="2.2" fill="rgba(255,255,255,0.35)" />
              </g>
            );
          })}
        </svg>
      </div>
      <span
        className={`text-[13px] font-bold tracking-tight font-en transition ${
          selected ? 'text-white' : 'text-neutral-400 group-hover:text-neutral-200'
        }`}
      >
        {formation.label}
      </span>
    </button>
  );
};

export const BallPreviewIcon: React.FC<{
  ballStyle: BallStyleId;
  size?: number;
  selected?: boolean;
}> = ({ ballStyle, size = 44, selected = false }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, size, size);

    if (selected) {
      ctx.fillStyle = '#2187eb';
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, size * 0.48, 0, Math.PI * 2);
      ctx.fill();
    }

    drawPro3DSoccerBall(ctx, size / 2, size / 2, size * 0.37, {
      spinX: 0.45,
      spinY: 0.25,
      ballStyle,
      drawShadow: false,
    });
  }, [ballStyle, size, selected]);

  return <canvas ref={canvasRef} style={{ width: size, height: size }} className="shrink-0" />;
};
