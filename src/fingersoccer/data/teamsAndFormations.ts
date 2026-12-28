import {
  BallStyleId,
  FormationId,
  FormationInfo,
  KitVariant,
  PuckStyleId,
  StadiumId,
  StadiumInfo,
  TeamFamilyId,
  TeamFamilyInfo,
} from '../types/game';

export const BALL_STYLE_LIST: Array<{
  id: BallStyleId;
  name: string;
  nameFa: string;
}> = [
  { id: 'pro_telstar', name: 'Pro Match Classic', nameFa: 'توپ حرفه‌ای کلاسیک' },
  { id: 'champions_blue', name: 'Champions Royal Blue', nameFa: 'توپ آبی لیگ قهرمانان' },
  { id: 'royal_gold', name: 'World Cup Gold', nameFa: 'توپ طلایی جام جهانی' },
  { id: 'crimson_flame', name: 'Crimson Derby Pro', nameFa: 'توپ سرخ دربی' },
];

export const STADIUMS: Record<StadiumId, StadiumInfo> = {
  red_tehran: {
    id: 'red_tehran',
    name: 'Red Tehran Stadium',
    nameFa: 'استادیوم سرخ تهران',
  },
  standard: {
    id: 'standard',
    name: 'Standard',
    nameFa: 'استاندارد',
  },
  retronica: {
    id: 'retronica',
    name: 'Retronica',
    nameFa: 'رترونیکا',
  },
  creepy: {
    id: 'creepy',
    name: 'Creepy Entrance',
    nameFa: 'ورودی اسرارآمیز',
  },
  blue_capital: {
    id: 'blue_capital',
    name: 'Blue Capital Stadium',
    nameFa: 'استادیوم آبی پایتخت',
  },
  lusail_gold: {
    id: 'lusail_gold',
    name: 'Lusail Royal Arena',
    nameFa: 'آرنای طلایی لوسیل',
  },
};

export const STADIUM_LIST: StadiumInfo[] = [
  STADIUMS.red_tehran,
  STADIUMS.standard,
  STADIUMS.retronica,
  STADIUMS.creepy,
  STADIUMS.blue_capital,
  STADIUMS.lusail_gold,
];

export const TEAM_FAMILIES: Record<TeamFamilyId, TeamFamilyInfo> = {
  // === PLATO PREMIUM TEAMS ===
  s4_gold: {
    id: 's4_gold',
    name: 'S4 Gold FC',
    nameFa: 'اس۴ گلد',
    category: 'premium',
    primaryColor: '#eab308',
    awayColor: '#9333ea',
  },
  constellations: {
    id: 'constellations',
    name: 'Star Constellations',
    nameFa: 'کهکشان ستارگان',
    category: 'premium',
    primaryColor: '#f97316',
    awayColor: '#7c3aed',
  },
  paris: {
    id: 'paris',
    name: 'Paris',
    nameFa: 'پاریس',
    category: 'premium',
    primaryColor: '#1e3a8a',
    awayColor: '#f8fafc',
  },
  azzurri: {
    id: 'azzurri',
    name: 'Azzurri',
    nameFa: 'آتزوری',
    category: 'premium',
    primaryColor: '#2563eb',
    awayColor: '#5eead4',
  },
  stereophonics: {
    id: 'stereophonics',
    name: 'Stereophonics',
    nameFa: 'استریوفونیکس',
    category: 'premium',
    primaryColor: '#b91c1c',
    awayColor: '#0284c7',
  },
  persepolis_lions: {
    id: 'persepolis_lions',
    name: 'Persepolis Lions',
    nameFa: 'پرسپولیس',
    category: 'premium',
    primaryColor: '#dc2626',
    awayColor: '#18181b',
  },
  esteghlal_crown: {
    id: 'esteghlal_crown',
    name: 'Esteghlal Crown',
    nameFa: 'استقلال',
    category: 'premium',
    primaryColor: '#1d4ed8',
    awayColor: '#f8fafc',
  },

  // === REGULAR TEAMS ===
  brazil: {
    id: 'brazil',
    name: 'Brazil',
    nameFa: 'برزیل',
    category: 'regular',
    primaryColor: '#1f9d3a',
    awayColor: '#1d4ed8',
  },
  france: {
    id: 'france',
    name: 'France',
    nameFa: 'فرانسه',
    category: 'regular',
    primaryColor: '#1d4ed8',
    awayColor: '#f8fafc',
  },
  iran: {
    id: 'iran',
    name: 'Iran',
    nameFa: 'ایران',
    category: 'regular',
    primaryColor: '#16a34a',
    awayColor: '#dc2626',
  },
  argentina: {
    id: 'argentina',
    name: 'Argentina',
    nameFa: 'آرژانتین',
    category: 'regular',
    primaryColor: '#38bdf8',
    awayColor: '#1e1b4b',
  },
  germany: {
    id: 'germany',
    name: 'Germany',
    nameFa: 'آلمان',
    category: 'regular',
    primaryColor: '#1f2937',
    awayColor: '#f8fafc',
  },
  spain: {
    id: 'spain',
    name: 'Spain',
    nameFa: 'اسپانیا',
    category: 'regular',
    primaryColor: '#dc2626',
    awayColor: '#38bdf8',
  },
  portugal: {
    id: 'portugal',
    name: 'Portugal',
    nameFa: 'پرتغال',
    category: 'regular',
    primaryColor: '#b91c1c',
    awayColor: '#14b8a6',
  },
  england: {
    id: 'england',
    name: 'England',
    nameFa: 'انگلستان',
    category: 'regular',
    primaryColor: '#f8fafc',
    awayColor: '#dc2626',
  },
};

export const PREMIUM_TEAMS: TeamFamilyInfo[] = Object.values(TEAM_FAMILIES).filter(
  (t) => t.category === 'premium'
);
export const REGULAR_TEAMS: TeamFamilyInfo[] = Object.values(TEAM_FAMILIES).filter(
  (t) => t.category === 'regular'
);

export function parsePuckStyle(style: PuckStyleId): { family: TeamFamilyId; kit: KitVariant } {
  const [family, kit] = style.split(':') as [TeamFamilyId, KitVariant];
  return {
    family: TEAM_FAMILIES[family] ? family : 's4_gold',
    kit: kit === 'away' ? 'away' : 'home',
  };
}

export function getTeamDisplayName(style: PuckStyleId): string {
  const { family } = parsePuckStyle(style);
  return TEAM_FAMILIES[family]?.name || 'S4 Gold FC';
}

// === 8 PLATO FORMATIONS (4 ATTACKING + 4 DEFENSIVE) ===
export const FORMATIONS: Record<FormationId, FormationInfo> = {
  att_1_3_2: {
    id: 'att_1_3_2',
    label: '1-3-2',
    category: 'attacking',
    topPositions: [
      [0.5, 0.048],
      [0.5, 0.175],
      [0.22, 0.205],
      [0.78, 0.205],
      [0.39, 0.378],
      [0.61, 0.378],
    ],
  },
  att_1_2_3: {
    id: 'att_1_2_3',
    label: '1-2-3',
    category: 'attacking',
    topPositions: [
      [0.5, 0.048],
      [0.37, 0.195],
      [0.63, 0.195],
      [0.21, 0.32],
      [0.5, 0.345],
      [0.79, 0.32],
    ],
  },
  att_1_4_1: {
    id: 'att_1_4_1',
    label: '1-4-1',
    category: 'attacking',
    topPositions: [
      [0.5, 0.048],
      [0.17, 0.24],
      [0.39, 0.205],
      [0.61, 0.205],
      [0.83, 0.24],
      [0.5, 0.365],
    ],
  },
  att_1_2_1_2: {
    id: 'att_1_2_1_2',
    label: '1-2-1-2',
    category: 'attacking',
    topPositions: [
      [0.5, 0.048],
      [0.33, 0.165],
      [0.67, 0.165],
      [0.5, 0.275],
      [0.35, 0.375],
      [0.65, 0.375],
    ],
  },
  def_1_3_2: {
    id: 'def_1_3_2',
    label: '1-3-2',
    category: 'defensive',
    topPositions: [
      [0.5, 0.046],
      [0.25, 0.125],
      [0.5, 0.155],
      [0.75, 0.125],
      [0.36, 0.245],
      [0.64, 0.245],
    ],
  },
  def_1_2_3: {
    id: 'def_1_2_3',
    label: '1-2-3',
    category: 'defensive',
    topPositions: [
      [0.5, 0.044],
      [0.41, 0.105],
      [0.59, 0.105],
      [0.23, 0.245],
      [0.5, 0.255],
      [0.77, 0.245],
    ],
  },
  def_1_4_1: {
    id: 'def_1_4_1',
    label: '1-4-1',
    category: 'defensive',
    topPositions: [
      [0.5, 0.044],
      [0.21, 0.135],
      [0.4, 0.118],
      [0.6, 0.118],
      [0.79, 0.135],
      [0.5, 0.37],
    ],
  },
  def_1_2_1_2: {
    id: 'def_1_2_1_2',
    label: '1-2-1-2',
    category: 'defensive',
    topPositions: [
      [0.5, 0.044],
      [0.35, 0.115],
      [0.65, 0.115],
      [0.5, 0.205],
      [0.34, 0.295],
      [0.66, 0.295],
    ],
  },
};

export const ATTACKING_FORMATIONS: FormationInfo[] = [
  FORMATIONS.att_1_3_2,
  FORMATIONS.att_1_2_3,
  FORMATIONS.att_1_4_1,
  FORMATIONS.att_1_2_1_2,
];

export const DEFENSIVE_FORMATIONS: FormationInfo[] = [
  FORMATIONS.def_1_3_2,
  FORMATIONS.def_1_2_3,
  FORMATIONS.def_1_4_1,
  FORMATIONS.def_1_2_1_2,
];

function drawStarPolygon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spikes: number,
  outerR: number,
  innerR: number
) {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.closePath();
}

export function drawPuckArtwork(
  ctx: CanvasRenderingContext2D,
  puckStyle: PuckStyleId,
  cx: number,
  cy: number,
  r: number
) {
  const { family, kit } = parsePuckStyle(puckStyle);
  const d = r * 2;
  const left = cx - r;
  const top = cy - r;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  switch (family) {
    case 's4_gold': {
      const bgGrad = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
      if (kit === 'home') {
        bgGrad.addColorStop(0, '#fef08a');
        bgGrad.addColorStop(0.55, '#eab308');
        bgGrad.addColorStop(1, '#713f12');
      } else {
        bgGrad.addColorStop(0, '#d8b4fe');
        bgGrad.addColorStop(0.55, '#7e22ce');
        bgGrad.addColorStop(1, '#3b0764');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(left, top, d, d);

      const hexR = r * 0.78;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const ang = (i * Math.PI) / 3 - Math.PI / 6;
        const hx = cx + Math.cos(ang) * hexR;
        const hy = cy + Math.sin(ang) * hexR;
        if (i === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.fillStyle = kit === 'home' ? 'rgba(255, 251, 235, 0.85)' : 'rgba(243, 232, 255, 0.22)';
      ctx.fill();
      ctx.lineWidth = Math.max(1.5, r * 0.11);
      ctx.strokeStyle = kit === 'home' ? '#ca8a04' : '#eab308';
      ctx.stroke();

      ctx.fillStyle = kit === 'home' ? '#854d0e' : '#fef08a';
      ctx.font = `900 ${Math.round(r * 0.88)}px Nunito, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('S4', cx, cy + r * 0.05);
      break;
    }

    case 'constellations': {
      if (kit === 'home') {
        const galGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        galGrad.addColorStop(0, '#fffbeb');
        galGrad.addColorStop(0.28, '#fb923c');
        galGrad.addColorStop(0.62, '#be185d');
        galGrad.addColorStop(1, '#0f172a');
        ctx.fillStyle = galGrad;
        ctx.fillRect(left, top, d, d);

        ctx.strokeStyle = 'rgba(254, 240, 138, 0.65)';
        ctx.lineWidth = Math.max(1.4, r * 0.1);
        for (let arm = 0; arm < 2; arm++) {
          ctx.beginPath();
          for (let t = 0; t < 22; t++) {
            const prog = t / 22;
            const ang = prog * Math.PI * 2.2 + arm * Math.PI;
            const rad = prog * r * 0.88;
            const sx = cx + Math.cos(ang) * rad;
            const sy = cy + Math.sin(ang) * rad;
            if (t === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          }
          ctx.stroke();
        }
      } else {
        const nebGrad = ctx.createRadialGradient(cx - r * 0.2, cy + r * 0.2, r * 0.05, cx, cy, r);
        nebGrad.addColorStop(0, '#e879f9');
        nebGrad.addColorStop(0.45, '#6d28d9');
        nebGrad.addColorStop(1, '#1e1b4b');
        ctx.fillStyle = nebGrad;
        ctx.fillRect(left, top, d, d);

        const stars: Array<[number, number]> = [
          [-0.48, -0.32],
          [-0.12, -0.45],
          [0.35, -0.22],
          [0.08, 0.12],
          [-0.38, 0.36],
          [0.44, 0.38],
        ];
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.62)';
        ctx.lineWidth = Math.max(1, r * 0.06);
        ctx.beginPath();
        stars.forEach(([sx, sy], idx) => {
          const px = cx + sx * r;
          const py = cy + sy * r;
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        for (const [sx, sy] of stars) {
          ctx.beginPath();
          ctx.arc(cx + sx * r, cy + sy * r, Math.max(1.5, r * 0.1), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }

    case 'paris': {
      ctx.fillStyle = kit === 'home' ? '#13264e' : '#f8fafc';
      ctx.fillRect(left, top, d, d);

      const stripeW = r * 0.44;
      const borderW = r * 0.11;
      ctx.fillStyle = kit === 'home' ? '#ffffff' : '#13264e';
      ctx.fillRect(cx - stripeW / 2 - borderW, top, stripeW + borderW * 2, d);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(cx - stripeW / 2, top, stripeW, d);

      ctx.fillStyle = '#1e3a8a';
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.2, r * 0.07);
      ctx.stroke();

      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.13, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'azzurri': {
      const stripes = 5;
      const sw = d / stripes;
      for (let i = 0; i < stripes; i++) {
        if (kit === 'home') {
          ctx.fillStyle = i % 2 === 0 ? '#0f172a' : '#2563eb';
        } else {
          ctx.fillStyle = i % 2 === 0 ? '#5eead4' : i === 2 ? '#1e293b' : '#f1f5f9';
        }
        ctx.fillRect(left + i * sw, top, sw + 0.6, d);
      }

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#eab308';
      ctx.lineWidth = Math.max(1.4, r * 0.085);
      ctx.stroke();

      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'stereophonics': {
      const metalGrad = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
      metalGrad.addColorStop(0, '#334155');
      metalGrad.addColorStop(0.7, '#1e293b');
      metalGrad.addColorStop(1, '#090d16');
      ctx.fillStyle = metalGrad;
      ctx.fillRect(left, top, d, d);

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.lineWidth = 1;
      for (const gr of [0.55, 0.75]) {
        ctx.beginPath();
        ctx.arc(cx, cy, r * gr, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (kit === 'home') {
        const redGrad = ctx.createRadialGradient(cx - r * 0.1, cy - r * 0.1, 1, cx, cy, r * 0.44);
        redGrad.addColorStop(0, '#ef4444');
        redGrad.addColorStop(0.7, '#991b1b');
        redGrad.addColorStop(1, '#450a0a');
        ctx.fillStyle = redGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.44, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = Math.max(1.2, r * 0.07);
        ctx.stroke();
      } else {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = Math.max(1.2, r * 0.07);
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.58, 0, Math.PI * 2);
        ctx.stroke();

        const playGrad = ctx.createLinearGradient(cx - r * 0.3, cy - r * 0.3, cx + r * 0.4, cy + r * 0.3);
        playGrad.addColorStop(0, '#7dd3fc');
        playGrad.addColorStop(1, '#0284c7');
        ctx.fillStyle = playGrad;
        ctx.beginPath();
        ctx.moveTo(cx - r * 0.24, cy - r * 0.34);
        ctx.lineTo(cx + r * 0.38, cy);
        ctx.lineTo(cx - r * 0.24, cy + r * 0.34);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }

    case 'persepolis_lions': {
      const bg = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
      if (kit === 'home') {
        bg.addColorStop(0, '#ef4444');
        bg.addColorStop(0.65, '#b91c1c');
        bg.addColorStop(1, '#450a0a');
      } else {
        bg.addColorStop(0, '#3f3f46');
        bg.addColorStop(0.7, '#18181b');
        bg.addColorStop(1, '#09090b');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(left, top, d, d);

      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = Math.max(1.6, r * 0.1);
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.68, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#fde047';
      drawStarPolygon(ctx, cx, cy - r * 0.04, 5, r * 0.42, r * 0.19);
      ctx.fill();
      break;
    }

    case 'esteghlal_crown': {
      const bg = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
      if (kit === 'home') {
        bg.addColorStop(0, '#3b82f6');
        bg.addColorStop(0.65, '#1d4ed8');
        bg.addColorStop(1, '#172554');
      } else {
        bg.addColorStop(0, '#ffffff');
        bg.addColorStop(0.75, '#dbeafe');
        bg.addColorStop(1, '#93c5fd');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(left, top, d, d);

      ctx.fillStyle = '#facc15';
      drawStarPolygon(ctx, cx - r * 0.28, cy - r * 0.42, 5, r * 0.19, r * 0.08);
      ctx.fill();
      drawStarPolygon(ctx, cx + r * 0.28, cy - r * 0.42, 5, r * 0.19, r * 0.08);
      ctx.fill();

      ctx.strokeStyle = kit === 'home' ? '#ffffff' : '#1d4ed8';
      ctx.lineWidth = Math.max(1.5, r * 0.1);
      ctx.beginPath();
      ctx.arc(cx, cy + r * 0.14, r * 0.34, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case 'brazil': {
      ctx.fillStyle = kit === 'home' ? '#289e3b' : '#1d4ed8';
      ctx.fillRect(left, top, d, d);

      ctx.fillStyle = kit === 'home' ? '#f7d417' : '#facc15';
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.68);
      ctx.lineTo(cx + r * 0.84, cy);
      ctx.lineTo(cx, cy + r * 0.68);
      ctx.lineTo(cx - r * 0.84, cy);
      ctx.closePath();
      ctx.fill();

      const globeR = r * 0.38;
      ctx.fillStyle = kit === 'home' ? '#18348c' : '#15803d';
      ctx.beginPath();
      ctx.arc(cx, cy, globeR, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, globeR, 0, Math.PI * 2);
      ctx.clip();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.4, r * 0.095);
      ctx.beginPath();
      ctx.arc(cx - globeR * 0.3, cy + globeR * 1.15, globeR * 1.32, -Math.PI * 0.72, -Math.PI * 0.15);
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'france': {
      if (kit === 'home') {
        const third = d / 3;
        ctx.fillStyle = '#0e328a';
        ctx.fillRect(left, top, third + 0.5, d);
        ctx.fillStyle = '#f7f9fc';
        ctx.fillRect(left + third, top, third + 0.5, d);
        ctx.fillStyle = '#dc242c';
        ctx.fillRect(left + third * 2, top, third + 1, d);
      } else {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(left, top, d, d);
        ctx.fillStyle = '#1d4ed8';
        ctx.fillRect(cx - r * 0.18, top, r * 0.18, d);
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(cx, top, r * 0.18, d);
      }
      break;
    }

    case 'iran': {
      if (kit === 'home') {
        const third = d / 3;
        ctx.fillStyle = '#1ca345';
        ctx.fillRect(left, top, d, third + 0.5);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(left, top + third, d, third + 0.5);
        ctx.fillStyle = '#da2128';
        ctx.fillRect(left, top + third * 2, d, third + 1);
      } else {
        ctx.fillStyle = '#b91c1c';
        ctx.fillRect(left, top, d, d);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(left, cy - r * 0.28, d, r * 0.56);
      }
      ctx.strokeStyle = kit === 'home' ? '#c81e24' : '#15803d';
      ctx.lineWidth = Math.max(1.3, r * 0.08);
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.22);
      ctx.lineTo(cx, cy + r * 0.22);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx - r * 0.04, cy, r * 0.18, Math.PI * 0.55, Math.PI * 1.45);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + r * 0.04, cy, r * 0.18, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
      break;
    }

    case 'argentina': {
      if (kit === 'home') {
        const third = d / 3;
        ctx.fillStyle = '#5bc0eb';
        ctx.fillRect(left, top, d, third + 0.5);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(left, top + third, d, third + 0.5);
        ctx.fillStyle = '#5bc0eb';
        ctx.fillRect(left, top + third * 2, d, third + 1);
      } else {
        ctx.fillStyle = '#1e1b4b';
        ctx.fillRect(left, top, d, d);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(cx - r * 0.26, top, r * 0.52, d);
      }
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'germany': {
      if (kit === 'home') {
        const third = d / 3;
        ctx.fillStyle = '#18181b';
        ctx.fillRect(left, top, d, third + 0.5);
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(left, top + third, d, third + 0.5);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(left, top + third * 2, d, third + 1);
      } else {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(left, top, d, d);
        ctx.strokeStyle = '#18181b';
        ctx.lineWidth = r * 0.24;
        ctx.beginPath();
        ctx.moveTo(left, top + r * 0.35);
        ctx.lineTo(cx + r, cy + r * 0.35);
        ctx.stroke();
      }
      break;
    }

    case 'spain': {
      if (kit === 'home') {
        ctx.fillStyle = '#c81e1e';
        ctx.fillRect(left, top, d, d);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(left, top + d * 0.25, d, d * 0.5);
      } else {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(left, top, d, d);
        ctx.fillStyle = '#c81e1e';
        ctx.fillRect(left, cy - r * 0.22, d, r * 0.44);
      }
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.18, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'portugal': {
      if (kit === 'home') {
        ctx.fillStyle = '#15803d';
        ctx.fillRect(left, top, d * 0.42, d);
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(left + d * 0.42, top, d * 0.58 + 1, d);
      } else {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(left, top, d, d);
        ctx.fillStyle = '#14b8a6';
        ctx.fillRect(left, cy - r * 0.25, d, r * 0.5);
      }
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = Math.max(1.5, r * 0.09);
      ctx.beginPath();
      ctx.arc(cx - r * 0.12, cy, r * 0.26, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case 'england': {
      ctx.fillStyle = kit === 'home' ? '#f8fafc' : '#1e3a8a';
      ctx.fillRect(left, top, d, d);
      const bar = r * 0.38;
      ctx.fillStyle = '#ce1124';
      ctx.fillRect(cx - bar / 2, top, bar, d);
      ctx.fillRect(left, cy - bar / 2, d, bar);
      break;
    }
  }

  ctx.restore();
}

/**
 * Renders the EXACT Crisp Top-Down Glossy Plato 3D Cap!
 * (Restored from Turn 3 — clean silver bevel, recessed inner ring, acrylic dome reflection, soft shadow)
 */
export function drawGlossyPuck(
  ctx: CanvasRenderingContext2D,
  puckStyle: PuckStyleId,
  x: number,
  y: number,
  r: number,
  options?: {
    isSelected?: boolean;
    canSelect?: boolean;
    pulsePhase?: number;
    drawShadow?: boolean;
  }
) {
  const { isSelected = false, canSelect = false, pulsePhase = 0, drawShadow = true } = options || {};

  // Signature glowing cyan halo under your active caps (reference photo look)!
  if (canSelect && !isSelected) {
    const pulse = 0.5 + 0.5 * Math.sin(pulsePhase * 4.4);
    ctx.save();
    const glow = ctx.createRadialGradient(x, y, r * 0.85, x, y, r * 1.6);
    glow.addColorStop(0, `rgba(140, 233, 255, ${0.30 + pulse * 0.30})`);
    glow.addColorStop(0.55, `rgba(120, 220, 250, ${0.16 + pulse * 0.16})`);
    glow.addColorStop(1, 'rgba(120, 220, 250, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `rgba(222, 250, 255, ${0.5 + pulse * 0.4})`;
    ctx.lineWidth = Math.max(1.8, r * 0.12);
    ctx.beginPath();
    ctx.arc(x, y, r * (1.13 + pulse * 0.06), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (drawShadow) {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 12, 4, 0.44)';
    ctx.beginPath();
    ctx.arc(x + r * 0.08, y + r * 0.17, r * 1.02, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Slim bright bezel ring (thinner than before — photo-matched caps)
  const rimGrad = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
  rimGrad.addColorStop(0, '#ffffff');
  rimGrad.addColorStop(0.3, '#eceff4');
  rimGrad.addColorStop(0.68, '#b9c2cf');
  rimGrad.addColorStop(1, '#6b7787');

  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = rimGrad;
  ctx.fill();

  ctx.lineWidth = Math.max(1, r * 0.055);
  ctx.strokeStyle = isSelected ? '#ffffff' : 'rgba(15, 23, 42, 0.55)';
  ctx.stroke();

  const innerR = r * 0.9;
  const innerRimGrad = ctx.createLinearGradient(x - innerR, y - innerR, x + innerR, y + innerR);
  innerRimGrad.addColorStop(0, '#8b96a5');
  innerRimGrad.addColorStop(0.5, '#e6ebf2');
  innerRimGrad.addColorStop(1, '#fbfdff');
  ctx.beginPath();
  ctx.arc(x, y, r * 0.93, 0, Math.PI * 2);
  ctx.fillStyle = innerRimGrad;
  ctx.fill();

  // Artwork inside cap
  drawPuckArtwork(ctx, puckStyle, x, y, innerR);

  // Inner spherical depth vignette
  const depthGrad = ctx.createRadialGradient(x, y - innerR * 0.15, innerR * 0.35, x, y, innerR);
  depthGrad.addColorStop(0, 'rgba(255,255,255,0)');
  depthGrad.addColorStop(0.75, 'rgba(0,0,0,0.08)');
  depthGrad.addColorStop(1, 'rgba(0,0,0,0.36)');
  ctx.beginPath();
  ctx.arc(x, y, innerR, 0, Math.PI * 2);
  ctx.fillStyle = depthGrad;
  ctx.fill();

  // Acrylic glass dome highlight
  const glossGrad = ctx.createLinearGradient(x, y - innerR, x, y + innerR * 0.15);
  glossGrad.addColorStop(0, 'rgba(255, 255, 255, 0.62)');
  glossGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.18)');
  glossGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.beginPath();
  ctx.ellipse(x, y - innerR * 0.36, innerR * 0.72, innerR * 0.44, 0, 0, Math.PI * 2);
  ctx.fillStyle = glossGrad;
  ctx.fill();

  ctx.restore();
}

// === PRECOMPUTED TRUE 3D TRUNCATED-ICOSAHEDRON SOCCER BALL MESH ===
type Vec3 = [number, number, number];

function normalize3([x, y, z]: Vec3): Vec3 {
  const len = Math.hypot(x, y, z) || 1;
  return [x / len, y / len, z / len];
}

function dot3(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross3(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

interface SoccerBallMesh {
  pentagons: Array<{ center: Vec3; verts: Vec3[] }>;
  hexSeams: Array<[Vec3, Vec3]>;
}

const SOCCER_MESH: SoccerBallMesh = (() => {
  const phi = (1 + Math.sqrt(5)) / 2;
  const unnormalized: Vec3[] = [
    [0, 1, phi],
    [0, -1, phi],
    [0, 1, -phi],
    [0, -1, -phi],
    [1, phi, 0],
    [-1, phi, 0],
    [1, -phi, 0],
    [-1, -phi, 0],
    [phi, 0, 1],
    [-phi, 0, 1],
    [phi, 0, -1],
    [-phi, 0, -1],
  ];
  const rawCenters: Vec3[] = unnormalized.map(normalize3);

  const pentagons: Array<{ center: Vec3; verts: Vec3[]; neighborIndices: number[] }> = [];
  const cornerLookup = new Map<string, Vec3>();

  for (let i = 0; i < rawCenters.length; i++) {
    const c = rawCenters[i];
    // Find the 5 adjacent icosahedron vertices (dot product ~ 1/sqrt(5) = 0.4472)
    const neighbors: number[] = [];
    for (let j = 0; j < rawCenters.length; j++) {
      if (i === j) continue;
      if (dot3(c, rawCenters[j]) > 0.4) {
        neighbors.push(j);
      }
    }

    // Sort the 5 neighbors in cyclic counter-clockwise order around normal `c`
    const refUp: Vec3 = Math.abs(c[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const tangentU = normalize3(cross3(refUp, c));
    const tangentV = cross3(c, tangentU);

    neighbors.sort((aIdx, bIdx) => {
      const na = rawCenters[aIdx];
      const nb = rawCenters[bIdx];
      const angA = Math.atan2(dot3(na, tangentV), dot3(na, tangentU));
      const angB = Math.atan2(dot3(nb, tangentV), dot3(nb, tangentU));
      return angA - angB;
    });

    const t = 0.342; // Exact truncated-icosahedron pentagon proportion
    const verts: Vec3[] = neighbors.map((nIdx) => {
      const n = rawCenters[nIdx];
      const v = normalize3([
        (1 - t) * c[0] + t * n[0],
        (1 - t) * c[1] + t * n[1],
        (1 - t) * c[2] + t * n[2],
      ]);
      cornerLookup.set(`${i}->${nIdx}`, v);
      return v;
    });

    pentagons.push({ center: c, verts, neighborIndices: neighbors });
  }

  // Build the 30 inter-pentagon seam segments forming the 20 hexagons!
  const hexSeams: Array<[Vec3, Vec3]> = [];
  for (let i = 0; i < pentagons.length; i++) {
    for (const j of pentagons[i].neighborIndices) {
      if (i < j) {
        const v1 = cornerLookup.get(`${i}->${j}`);
        const v2 = cornerLookup.get(`${j}->${i}`);
        if (v1 && v2) {
          hexSeams.push([v1, v2]);
        }
      }
    }
  }

  return {
    pentagons: pentagons.map(({ center, verts }) => ({ center, verts })),
    hexSeams,
  };
})();

function rotateVec3(v: Vec3, cosX: number, sinX: number, cosY: number, sinY: number): Vec3 {
  const x1 = v[0] * cosX + v[2] * sinX;
  const z1 = -v[0] * sinX + v[2] * cosX;
  const y2 = v[1] * cosY - z1 * sinY;
  const z2 = v[1] * sinY + z1 * cosY;
  return [x1, y2, z2];
}

/**
 * Renders an Ultra-Attractive, True-3D Truncated-Icosahedron Match Soccer Ball!
 * Supports stadium-specific balls (Retronica Bronze Orb / Creepy Eyeball) + 4 Pro Match Styles.
 */
export function drawPro3DSoccerBall(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  options?: {
    spinX?: number;
    spinY?: number;
    vx?: number;
    vy?: number;
    stadium?: StadiumId;
    ballStyle?: BallStyleId;
    drawShadow?: boolean;
    isGlued?: boolean;
  }
) {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(r) || r <= 1) return;

  const {
    spinX = 0.35,
    spinY = 0.2,
    vx = 0,
    vy = 0,
    stadium = 'standard',
    ballStyle = 'pro_telstar',
    drawShadow = true,
    isGlued = false,
  } = options || {};

  const safeSpinX = Number.isFinite(spinX) ? spinX : 0.35;
  const safeSpinY = Number.isFinite(spinY) ? spinY : 0.2;
  const speed = Number.isFinite(vx) && Number.isFinite(vy) ? Math.hypot(vx, vy) : 0;

  ctx.save();

  // 1. Sleek Aerodynamic Tapered Ribbon Trail on Fast Shots
  if (speed > 340) {
    const ux = -vx / speed;
    const uy = -vy / speed;
    const px = -uy;
    const py = ux;
    const trailLen = Math.min(r * 4.8, (speed - 300) * 0.065);
    const tailX = x + ux * trailLen;
    const tailY = y + uy * trailLen;

    const trailRgb =
      stadium === 'retronica'
        ? '52, 211, 153'
        : stadium === 'creepy'
        ? '239, 68, 68'
        : ballStyle === 'royal_gold'
        ? '250, 204, 21'
        : ballStyle === 'champions_blue'
        ? '56, 189, 248'
        : ballStyle === 'crimson_flame'
        ? '249, 115, 22'
        : '255, 255, 255';

    const ribbonGrad = ctx.createLinearGradient(x, y, tailX, tailY);
    ribbonGrad.addColorStop(0, `rgba(${trailRgb}, ${Math.min(0.45, speed / 2200)})`);
    ribbonGrad.addColorStop(1, `rgba(${trailRgb}, 0)`);

    ctx.fillStyle = ribbonGrad;
    ctx.beginPath();
    ctx.moveTo(x + px * r * 0.86, y + py * r * 0.86);
    ctx.lineTo(tailX, tailY);
    ctx.lineTo(x - px * r * 0.86, y - py * r * 0.86);
    ctx.closePath();
    ctx.fill();
  }

  // 2. Soft Multi-Layer Contact Shadow on Grass
  if (drawShadow) {
    const shGrad = ctx.createRadialGradient(
      x + r * 0.14,
      y + r * 0.24,
      r * 0.1,
      x + r * 0.14,
      y + r * 0.24,
      r * 1.18
    );
    shGrad.addColorStop(0, 'rgba(0, 12, 4, 0.54)');
    shGrad.addColorStop(0.65, 'rgba(0, 12, 4, 0.25)');
    shGrad.addColorStop(1, 'rgba(0, 12, 4, 0)');
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.arc(x + r * 0.14, y + r * 0.24, r * 1.18, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle emerald energy aura when ball is glued to a teammate
  if (isGlued) {
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.72)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.24, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 3. Clip to Sphere
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();

  if (stadium === 'retronica') {
    // Special Metallic Bronze-Gold Arcade Sphere
    const orbGrad = ctx.createRadialGradient(x - r * 0.32, y - r * 0.32, r * 0.08, x, y, r);
    orbGrad.addColorStop(0, '#fef3c7');
    orbGrad.addColorStop(0.35, '#d97706');
    orbGrad.addColorStop(0.78, '#78350f');
    orbGrad.addColorStop(1, '#291505');
    ctx.fillStyle = orbGrad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    ctx.strokeStyle = 'rgba(253, 230, 138, 0.42)';
    ctx.lineWidth = Math.max(1, r * 0.1);
    ctx.beginPath();
    ctx.ellipse(
      x,
      y,
      r * 0.82,
      Math.max(r * 0.2, Math.abs(Math.sin(safeSpinY)) * r * 0.82),
      safeSpinX * 0.4,
      0,
      Math.PI * 2
    );
    ctx.stroke();
  } else if (stadium === 'creepy') {
    // Special Rolling 3D Eyeball
    const scleraGrad = ctx.createRadialGradient(x - r * 0.25, y - r * 0.25, r * 0.1, x, y, r);
    scleraGrad.addColorStop(0, '#ffffff');
    scleraGrad.addColorStop(0.7, '#e2e8f0');
    scleraGrad.addColorStop(1, '#64748b');
    ctx.fillStyle = scleraGrad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    const ix = x + Math.sin(safeSpinX) * r * 0.34;
    const iy = y + Math.sin(safeSpinY) * r * 0.34;

    ctx.strokeStyle = 'rgba(220, 38, 38, 0.35)';
    ctx.lineWidth = Math.max(0.7, r * 0.06);
    for (let v = 0; v < 4; v++) {
      const ang = (v * Math.PI) / 2 + safeSpinX * 0.2;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(ang) * r, y + Math.sin(ang) * r);
      ctx.lineTo(ix + Math.cos(ang) * r * 0.48, iy + Math.sin(ang) * r * 0.48);
      ctx.stroke();
    }

    const irisR = r * 0.52;
    const irisGrad = ctx.createRadialGradient(ix, iy, irisR * 0.2, ix, iy, irisR);
    irisGrad.addColorStop(0, '#38bdf8');
    irisGrad.addColorStop(0.65, '#0284c7');
    irisGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.arc(ix, iy, irisR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.arc(ix, iy, irisR * 0.48, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.beginPath();
    ctx.arc(ix - r * 0.14, iy - r * 0.14, r * 0.14, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // === TRUE 3D PRO MATCH SOCCER BALL ===
    const effectiveStyle: BallStyleId =
      ballStyle === 'pro_telstar' && stadium === 'lusail_gold' ? 'royal_gold' : ballStyle;

    // 3a. Pearlescent Leather Base Sphere Gradient
    const baseGrad = ctx.createRadialGradient(
      x - r * 0.32,
      y - r * 0.34,
      r * 0.06,
      x + r * 0.08,
      y + r * 0.1,
      r * 1.08
    );
    if (effectiveStyle === 'royal_gold') {
      baseGrad.addColorStop(0, '#fffbeb');
      baseGrad.addColorStop(0.48, '#fde047');
      baseGrad.addColorStop(0.82, '#ca8a04');
      baseGrad.addColorStop(1, '#713f12');
    } else if (effectiveStyle === 'crimson_flame') {
      baseGrad.addColorStop(0, '#ffffff');
      baseGrad.addColorStop(0.55, '#fee2e2');
      baseGrad.addColorStop(0.85, '#fca5a5');
      baseGrad.addColorStop(1, '#7f1d1d');
    } else {
      baseGrad.addColorStop(0, '#ffffff');
      baseGrad.addColorStop(0.58, '#f8fafc');
      baseGrad.addColorStop(0.84, '#cbd5e1');
      baseGrad.addColorStop(1, '#64748b');
    }
    ctx.fillStyle = baseGrad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    const cosX = Math.cos(safeSpinX);
    const sinX = Math.sin(safeSpinX);
    const cosY = Math.cos(safeSpinY);
    const sinY = Math.sin(safeSpinY);

    // 3b. Draw 3D Hexagon Leather Stitching Seams on visible hemisphere
    ctx.strokeStyle =
      effectiveStyle === 'royal_gold'
        ? 'rgba(120, 53, 15, 0.45)'
        : effectiveStyle === 'champions_blue'
        ? 'rgba(30, 64, 175, 0.35)'
        : 'rgba(71, 85, 105, 0.42)';
    ctx.lineWidth = Math.max(0.85, r * 0.065);
    ctx.lineCap = 'round';

    for (const [sA, sB] of SOCCER_MESH.hexSeams) {
      const rA = rotateVec3(sA, cosX, sinX, cosY, sinY);
      const rB = rotateVec3(sB, cosX, sinX, cosY, sinY);
      if (rA[2] > -0.08 || rB[2] > -0.08) {
        const ax = x + rA[0] * r * 0.98;
        const ay = y + rA[1] * r * 0.98;
        const bx = x + rB[0] * r * 0.98;
        const by = y + rB[1] * r * 0.98;
        // Slight spherical outward curve at midpoint
        const mid = normalize3([
          (rA[0] + rB[0]) * 0.5,
          (rA[1] + rB[1]) * 0.5,
          (rA[2] + rB[2]) * 0.5,
        ]);
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.quadraticCurveTo(x + mid[0] * r * 0.98, y + mid[1] * r * 0.98, bx, by);
        ctx.stroke();
      }
    }

    // 3c. Draw True-3D Projected Pentagon Panels with Glossy Bevel!
    const panelMain =
      effectiveStyle === 'royal_gold'
        ? '#7f1d1d'
        : effectiveStyle === 'champions_blue'
        ? '#1d4ed8'
        : effectiveStyle === 'crimson_flame'
        ? '#dc2626'
        : '#111827';
    const panelRim =
      effectiveStyle === 'royal_gold'
        ? '#f59e0b'
        : effectiveStyle === 'champions_blue'
        ? '#38bdf8'
        : effectiveStyle === 'crimson_flame'
        ? '#fb923c'
        : '#334155';

    for (const pent of SOCCER_MESH.pentagons) {
      const rc = rotateVec3(pent.center, cosX, sinX, cosY, sinY);
      if (rc[2] <= -0.18) continue; // Backface culled smoothly at limb

      const rVerts = pent.verts.map((v) => rotateVec3(v, cosX, sinX, cosY, sinY));

      ctx.beginPath();
      for (let k = 0; k < rVerts.length; k++) {
        const cur = rVerts[k];
        const next = rVerts[(k + 1) % rVerts.length];
        // Clamp horizon vertices onto sphere limb (`z = 0`) so edge panels wrap cleanly around sphere!
        const proj = (p: Vec3): [number, number] => {
          if (p[2] >= 0) return [x + p[0] * r * 0.985, y + p[1] * r * 0.985];
          const xyLen = Math.hypot(p[0], p[1]) || 1;
          return [x + (p[0] / xyLen) * r * 0.99, y + (p[1] / xyLen) * r * 0.99];
        };
        const [px, py] = proj(cur);
        const [nx, ny] = proj(next);
        if (k === 0) ctx.moveTo(px, py);
        ctx.lineTo(nx, ny);
      }
      ctx.closePath();

      ctx.fillStyle = panelMain;
      ctx.fill();
      ctx.strokeStyle = panelRim;
      ctx.lineWidth = Math.max(0.7, r * 0.045);
      ctx.stroke();
    }

    // 3d. Spherical Rim Vignette (3D Ambient Occlusion on bottom-right limb)
    const rimShade = ctx.createRadialGradient(
      x - r * 0.22,
      y - r * 0.24,
      r * 0.42,
      x,
      y,
      r
    );
    rimShade.addColorStop(0, 'rgba(0, 0, 0, 0)');
    rimShade.addColorStop(0.72, 'rgba(0, 0, 0, 0.08)');
    rimShade.addColorStop(1, 'rgba(2, 6, 23, 0.44)');
    ctx.fillStyle = rimShade;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    // 3e. Glossy Top-Left Stadium Floodlight Specular Highlight
    const spec = ctx.createRadialGradient(
      x - r * 0.36,
      y - r * 0.38,
      0,
      x - r * 0.34,
      y - r * 0.36,
      r * 0.56
    );
    spec.addColorStop(0, 'rgba(255, 255, 255, 0.82)');
    spec.addColorStop(0.45, 'rgba(255, 255, 255, 0.28)');
    spec.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = spec;
    ctx.beginPath();
    ctx.arc(x - r * 0.34, y - r * 0.36, r * 0.56, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // Crisp anti-aliased outer sphere ring
  ctx.save();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}
