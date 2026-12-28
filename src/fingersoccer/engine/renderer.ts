import { drawGlossyPuck, drawPro3DSoccerBall } from '../data/teamsAndFormations';
import {
  BallStyleId,
  Disc,
  NetRipple,
  Particle,
  PlayerSide,
  StadiumId,
} from '../types/game';
import { computePlatoAimCollision, FieldBounds } from './aiEngine';

export interface AimRenderState {
  puck: Disc;
  dragX: number;
  dragY: number;
  shotDirX: number;
  shotDirY: number;
  power: number; // 0..1
  maxPullRadius: number;
  cancelled: boolean;
  showGuide: boolean;
}

export class PitchRenderer {
  private staticCanvas: HTMLCanvasElement | null = null;
  private cachedWidth = 0;
  private cachedHeight = 0;
  private cachedDpr = 1;
  private cachedStadium: StadiumId = 'standard';

  public computeBounds(width: number, height: number): FieldBounds {
    // Photo-matched proportions: pitch ≈ 70% of screen width with a wide
    // salmon running track wrapping all four sides (IMG_1789 reference).
    const sideMargin = Math.max(38, Math.round(width * 0.148));
    const topMargin = Math.max(44, Math.round(height * 0.148));
    const bottomMargin = Math.max(44, Math.round(height * 0.148));

    const left = sideMargin;
    const right = width - sideMargin;
    const top = topMargin;
    const bottom = height - bottomMargin;
    const fieldW = right - left;
    const fieldH = bottom - top;

    const goalWidth = fieldW * 0.4;
    const goalLeft = left + (fieldW - goalWidth) / 2;
    const goalRight = goalLeft + goalWidth;
    const goalDepth = Math.min(topMargin * 0.6, goalWidth * 0.42);

    return {
      left,
      right,
      top,
      bottom,
      width: fieldW,
      height: fieldH,
      goalLeft,
      goalRight,
      goalWidth,
      goalDepth,
    };
  }

  private ensureStaticLayer(
    width: number,
    height: number,
    dpr: number,
    bounds: FieldBounds,
    stadium: StadiumId
  ) {
    if (
      this.staticCanvas &&
      this.cachedWidth === width &&
      this.cachedHeight === height &&
      this.cachedDpr === dpr &&
      this.cachedStadium === stadium
    ) {
      return;
    }

    this.cachedWidth = width;
    this.cachedHeight = height;
    this.cachedDpr = dpr;
    this.cachedStadium = stadium;

    const off = document.createElement('canvas');
    off.width = Math.round(width * dpr);
    off.height = Math.round(height * dpr);
    const ctx = off.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);

    if (stadium === 'red_tehran') {
      this.drawTrackStadiumStatic(ctx, width, height, bounds, 'red');
    } else if (stadium === 'blue_capital') {
      this.drawTrackStadiumStatic(ctx, width, height, bounds, 'blue');
    } else if (stadium === 'lusail_gold') {
      this.drawLusailGoldStatic(ctx, width, height, bounds);
    } else if (stadium === 'retronica') {
      this.drawRetronicaStatic(ctx, width, height, bounds);
    } else if (stadium === 'creepy') {
      this.drawCreepyStatic(ctx, width, height, bounds);
    } else {
      this.drawStandardStatic(ctx, width, height, bounds);
    }

    this.staticCanvas = off;
  }

  private drawStandardStatic(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    bounds: FieldBounds
  ) {
    const outerGrad = ctx.createLinearGradient(0, 0, 0, height);
    outerGrad.addColorStop(0, '#2d571e');
    outerGrad.addColorStop(0.5, '#274d19');
    outerGrad.addColorStop(1, '#1e3e13');
    ctx.fillStyle = outerGrad;
    ctx.fillRect(0, 0, width, height);

    for (let i = 0; i < 1200; i++) {
      const gx = Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1);
      const gy = Math.abs((Math.sin(i * 78.233) * 29432.1234) % 1);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(130, 195, 75, 0.08)' : 'rgba(10, 25, 6, 0.14)';
      ctx.fillRect(gx * width, gy * height, 2, 2);
    }

    this.drawBleachers(ctx, 0, 4, bounds.left * 0.5, height - 8, 'left', 'multi');
    this.drawBleachers(
      ctx,
      width - bounds.left * 0.5,
      4,
      bounds.left * 0.5,
      height - 8,
      'right',
      'multi'
    );

    this.drawGrassPitchAndMarkings(ctx, bounds, 'none');
    this.drawArenaWalls(ctx, bounds, 'silver');
  }

  private drawTrackStadiumStatic(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    bounds: FieldBounds,
    theme: 'red' | 'blue'
  ) {
    const trackGrad = ctx.createRadialGradient(
      width / 2,
      height / 2,
      bounds.width * 0.2,
      width / 2,
      height / 2,
      height * 0.72
    );
    if (theme === 'red') {
      trackGrad.addColorStop(0, '#f0978c');
      trackGrad.addColorStop(0.55, '#e58074');
      trackGrad.addColorStop(1, '#c25c51');
    } else {
      trackGrad.addColorStop(0, '#2563eb');
      trackGrad.addColorStop(0.65, '#1d4ed8');
      trackGrad.addColorStop(1, '#172554');
    }
    ctx.fillStyle = trackGrad;
    ctx.fillRect(0, 0, width, height);

    for (let i = 0; i < 1200; i++) {
      const gx = Math.abs((Math.sin(i * 21.7) * 33758.5) % 1);
      const gy = Math.abs((Math.sin(i * 63.1) * 19432.1) % 1);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 235, 235, 0.1)' : 'rgba(40, 15, 15, 0.1)';
      ctx.fillRect(gx * width, gy * height, 1.8, 1.8);
    }

    ctx.save();
    ctx.strokeStyle =
      theme === 'red' ? 'rgba(255, 244, 242, 0.6)' : 'rgba(191, 219, 254, 0.48)';
    ctx.lineWidth = 1.5;
    const cx = width / 2;
    const cy = height / 2;
    // Evenly-spaced athletic lanes hugging the pitch, like the reference photo
    const laneCount = 7;
    const laneDx = (bounds.left * 0.98) / laneCount;
    const laneDy = (bounds.top * 0.98) / laneCount;
    for (let lane = 1; lane <= laneCount; lane++) {
      const rx = bounds.width * 0.5 + lane * laneDx;
      const ry = bounds.height * 0.5 + lane * laneDy;
      ctx.beginPath();
      ctx.roundRect(cx - rx, cy - ry, rx * 2, ry * 2, Math.min(rx, ry) * 0.58);
      ctx.stroke();
    }
    ctx.restore();

    // Full-height edge stands (crowd) like the reference photo
    this.drawBleachers(
      ctx,
      0,
      4,
      bounds.left * 0.44,
      height - 8,
      'left',
      theme === 'red' ? 'red' : 'blue'
    );
    this.drawBleachers(
      ctx,
      width - bounds.left * 0.44,
      4,
      bounds.left * 0.44,
      height - 8,
      'right',
      theme === 'red' ? 'red' : 'blue'
    );

    this.drawGrassPitchAndMarkings(ctx, bounds, theme === 'red' ? 'red_crest' : 'blue_crest');
    this.drawArenaWalls(ctx, bounds, theme === 'red' ? 'red' : 'blue');
  }

  private drawLusailGoldStatic(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    bounds: FieldBounds
  ) {
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#1c1917');
    bg.addColorStop(1, '#0c0a09');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    this.drawBleachers(ctx, 0, 4, bounds.left * 0.46, height - 8, 'left', 'gold');
    this.drawBleachers(
      ctx,
      width - bounds.left * 0.46,
      4,
      bounds.left * 0.46,
      height - 8,
      'right',
      'gold'
    );

    this.drawGrassPitchAndMarkings(ctx, bounds, 'gold_crest');
    this.drawArenaWalls(ctx, bounds, 'gold');
  }

  private drawRetronicaStatic(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    bounds: FieldBounds
  ) {
    const bezelGrad = ctx.createLinearGradient(0, 0, width, height);
    bezelGrad.addColorStop(0, '#8d8980');
    bezelGrad.addColorStop(0.5, '#6e6a63');
    bezelGrad.addColorStop(1, '#494640');
    ctx.fillStyle = bezelGrad;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = 'rgba(24, 24, 27, 0.55)';
    for (let v = 0; v < 14; v++) {
      ctx.fillRect(4, bounds.top + 18 + v * 16, Math.max(8, bounds.left * 0.36), 4);
    }
    for (let d = 0; d < 4; d++) {
      const dx = width - bounds.left * 0.32;
      const dy = bounds.top + 36 + d * 42;
      ctx.beginPath();
      ctx.arc(dx, dy, 6, 0, Math.PI * 2);
      ctx.fillStyle = d === 0 ? '#10b981' : '#27272a';
      ctx.fill();
      ctx.strokeStyle = '#a1a1aa';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    const screenGrad = ctx.createRadialGradient(
      width / 2,
      height / 2,
      bounds.width * 0.1,
      width / 2,
      height / 2,
      bounds.height * 0.65
    );
    screenGrad.addColorStop(0, '#194238');
    screenGrad.addColorStop(0.7, '#112e27');
    screenGrad.addColorStop(1, '#091b17');
    ctx.fillStyle = screenGrad;
    ctx.fillRect(bounds.left, bounds.top, bounds.width, bounds.height);

    ctx.save();
    ctx.beginPath();
    ctx.rect(bounds.left, bounds.top, bounds.width, bounds.height);
    ctx.clip();

    ctx.strokeStyle = 'rgba(52, 211, 153, 0.08)';
    ctx.lineWidth = 1;
    const gridSize = bounds.width / 10;
    for (let gx = bounds.left; gx <= bounds.right; gx += gridSize) {
      ctx.beginPath();
      ctx.moveTo(gx, bounds.top);
      ctx.lineTo(gx, bounds.bottom);
      ctx.stroke();
    }
    for (let gy = bounds.top; gy <= bounds.bottom; gy += gridSize) {
      ctx.beginPath();
      ctx.moveTo(bounds.left, gy);
      ctx.lineTo(bounds.right, gy);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
    for (let sy = bounds.top; sy < bounds.bottom; sy += 4) {
      ctx.fillRect(bounds.left, sy, bounds.width, 1.5);
    }

    const midX = bounds.left + bounds.width / 2;
    const midY = bounds.top + bounds.height / 2;
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.62)';
    ctx.lineWidth = 2.2;

    ctx.beginPath();
    ctx.moveTo(bounds.left, midY);
    ctx.lineTo(bounds.right, midY);
    ctx.stroke();

    for (const cyPos of [
      midY,
      bounds.top + bounds.height * 0.27,
      bounds.bottom - bounds.height * 0.27,
    ]) {
      const rad = cyPos === midY ? bounds.width * 0.19 : bounds.width * 0.13;
      ctx.beginPath();
      ctx.arc(midX, cyPos, rad, 0, Math.PI * 2);
      ctx.stroke();
    }

    const penW = bounds.width * 0.48;
    const penH = bounds.height * 0.125;
    ctx.strokeRect(midX - penW / 2, bounds.top - 2, penW, penH + 2);
    ctx.strokeRect(midX - penW / 2, bounds.bottom - penH, penW, penH + 2);

    ctx.restore();

    this.drawArenaWalls(ctx, bounds, 'cyber');
  }

  private drawCreepyStatic(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    bounds: FieldBounds
  ) {
    const darkGrad = ctx.createRadialGradient(
      width / 2,
      height / 2,
      bounds.width * 0.2,
      width / 2,
      height / 2,
      height * 0.7
    );
    darkGrad.addColorStop(0, '#2a0f0d');
    darkGrad.addColorStop(0.65, '#160707');
    darkGrad.addColorStop(1, '#080202');
    ctx.fillStyle = darkGrad;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.beginPath();
    ctx.rect(bounds.left, bounds.top, bounds.width, bounds.height);
    ctx.clip();

    const woodGrad = ctx.createLinearGradient(bounds.left, bounds.top, bounds.right, bounds.bottom);
    woodGrad.addColorStop(0, '#3b1512');
    woodGrad.addColorStop(0.5, '#2b0e0c');
    woodGrad.addColorStop(1, '#1c0807');
    ctx.fillStyle = woodGrad;
    ctx.fillRect(bounds.left, bounds.top, bounds.width, bounds.height);

    const padX = bounds.width * 0.08;
    const padY = bounds.height * 0.06;
    const cellW = (bounds.width - padX * 3) / 2;
    const cellH = (bounds.height - padY * 5) / 4;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 2; c++) {
        const rx = bounds.left + padX + c * (cellW + padX);
        const ry = bounds.top + padY + r * (cellH + padY);
        ctx.fillStyle = 'rgba(12, 3, 3, 0.42)';
        ctx.fillRect(rx, ry, cellW, cellH);
        ctx.strokeStyle = 'rgba(127, 29, 29, 0.45)';
        ctx.lineWidth = 2;
        ctx.strokeRect(rx, ry, cellW, cellH);
      }
    }

    for (const gy of [bounds.top, bounds.bottom]) {
      const redGlow = ctx.createRadialGradient(
        bounds.left + bounds.width / 2,
        gy,
        4,
        bounds.left + bounds.width / 2,
        gy,
        bounds.width * 0.45
      );
      redGlow.addColorStop(0, 'rgba(239, 68, 68, 0.35)');
      redGlow.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = redGlow;
      ctx.fillRect(bounds.left, bounds.top, bounds.width, bounds.height);
    }

    const midX = bounds.left + bounds.width / 2;
    const midY = bounds.top + bounds.height / 2;
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.45)';
    ctx.lineWidth = 2.4;

    ctx.beginPath();
    ctx.moveTo(bounds.left, midY);
    ctx.lineTo(bounds.right, midY);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(midX, midY, bounds.width * 0.195, 0, Math.PI * 2);
    ctx.stroke();

    const penW = bounds.width * 0.48;
    const penH = bounds.height * 0.125;
    ctx.strokeRect(midX - penW / 2, bounds.top - 2, penW, penH + 2);
    ctx.strokeRect(midX - penW / 2, bounds.bottom - penH, penW, penH + 2);

    ctx.restore();

    this.drawArenaWalls(ctx, bounds, 'gothic');
  }

  private drawGrassPitchAndMarkings(
    ctx: CanvasRenderingContext2D,
    bounds: FieldBounds,
    crestKind: 'none' | 'red_crest' | 'blue_crest' | 'gold_crest'
  ) {
    // Rounded pitch silhouette (slightly soft corners like the photo)
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(bounds.left, bounds.top, bounds.width, bounds.height, bounds.width * 0.016);
    ctx.fillStyle = '#4d8f1f';
    ctx.fill();
    ctx.clip();

    // Vertical mowing stripes (photo-matched)
    const stripeCount = 8;
    const stripeW = bounds.width / stripeCount;
    for (let i = 0; i < stripeCount; i++) {
      const sx = bounds.left + i * stripeW;
      ctx.fillStyle = i % 2 === 0 ? '#63b02f' : '#559f26';
      ctx.fillRect(sx, bounds.top, stripeW + 0.6, bounds.height);
    }

    for (let i = 0; i < 2000; i++) {
      const rx = Math.abs((Math.sin(i * 91.7) * 51823.13) % 1);
      const ry = Math.abs((Math.sin(i * 37.3) * 19384.71) % 1);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 255, 255, 0.045)' : 'rgba(18, 52, 8, 0.065)';
      ctx.fillRect(bounds.left + rx * bounds.width, bounds.top + ry * bounds.height, 1.8, 2.4);
    }

    const midX = bounds.left + bounds.width / 2;
    const midY = bounds.top + bounds.height / 2;
    const centerR = bounds.width * 0.195;

    if (crestKind !== 'none') {
      // Big club crest filling the centre circle, like the reference photo
      const crestR = centerR * 0.97;
      const crestFill =
        crestKind === 'red_crest'
          ? '#c62f35'
          : crestKind === 'blue_crest'
          ? '#1d4ed8'
          : '#b8860b';
      ctx.save();
      const crestGrad = ctx.createRadialGradient(
        midX - crestR * 0.3,
        midY - crestR * 0.35,
        crestR * 0.15,
        midX,
        midY,
        crestR
      );
      crestGrad.addColorStop(0, crestKind === 'red_crest' ? '#e05056' : '#5b8def');
      crestGrad.addColorStop(0.55, crestFill);
      crestGrad.addColorStop(1, crestKind === 'red_crest' ? '#8f1d22' : '#12367e');
      ctx.fillStyle = crestGrad;
      ctx.beginPath();
      ctx.arc(midX, midY, crestR, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.lineWidth = Math.max(2, crestR * 0.07);
      ctx.beginPath();
      ctx.arc(midX, midY, crestR * 0.9, 0, Math.PI * 2);
      ctx.stroke();

      // Laurel arcs
      ctx.lineWidth = Math.max(1.6, crestR * 0.055);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.beginPath();
      ctx.arc(midX, midY, crestR * 0.68, 0.66 * Math.PI, 0.98 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(midX, midY, crestR * 0.68, 0.02 * Math.PI, 0.34 * Math.PI);
      ctx.stroke();

      // Shield with match ball
      ctx.beginPath();
      ctx.moveTo(midX - crestR * 0.34, midY - crestR * 0.3);
      ctx.lineTo(midX + crestR * 0.34, midY - crestR * 0.3);
      ctx.lineTo(midX + crestR * 0.26, midY + crestR * 0.14);
      ctx.lineTo(midX, midY + crestR * 0.42);
      ctx.lineTo(midX - crestR * 0.26, midY + crestR * 0.14);
      ctx.closePath();
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.beginPath();
      ctx.arc(midX, midY + crestR * 0.02, crestR * 0.17, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(120, 20, 24, 0.8)';
      ctx.lineWidth = Math.max(1.2, crestR * 0.035);
      ctx.beginPath();
      ctx.moveTo(midX - crestR * 0.17, midY + crestR * 0.02);
      ctx.lineTo(midX + crestR * 0.17, midY + crestR * 0.02);
      ctx.stroke();
      ctx.restore();
    }

    const lineW = Math.max(2, bounds.width * 0.0085);
    ctx.strokeStyle =
      crestKind === 'gold_crest' ? 'rgba(254, 240, 138, 0.82)' : 'rgba(255, 255, 255, 0.75)';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.lineWidth = lineW;

    ctx.beginPath();
    if (crestKind !== 'none') {
      const crestR = centerR * 0.99;
      ctx.moveTo(bounds.left, midY);
      ctx.lineTo(midX - crestR, midY);
      ctx.moveTo(midX + crestR, midY);
      ctx.lineTo(bounds.right, midY);
    } else {
      ctx.moveTo(bounds.left, midY);
      ctx.lineTo(bounds.right, midY);
    }
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(midX, midY, centerR, 0, Math.PI * 2);
    ctx.stroke();

    if (crestKind === 'none') {
      ctx.beginPath();
      ctx.arc(midX, midY, lineW * 1.35, 0, Math.PI * 2);
      ctx.fill();
    }

    const penW = bounds.width * 0.48;
    const penH = bounds.height * 0.125;
    const penLeft = midX - penW / 2;
    const arcR = bounds.width * 0.115;

    ctx.strokeRect(penLeft, bounds.top - 2, penW, penH + 2);
    ctx.beginPath();
    ctx.arc(midX, bounds.top + penH, arcR, 0.08 * Math.PI, 0.92 * Math.PI);
    ctx.stroke();

    ctx.strokeRect(penLeft, bounds.bottom - penH, penW, penH + 2);
    ctx.beginPath();
    ctx.arc(midX, bounds.bottom - penH, arcR, 1.08 * Math.PI, 1.92 * Math.PI);
    ctx.stroke();

    ctx.lineWidth = lineW * 1.1;
    ctx.beginPath();
    ctx.moveTo(bounds.goalLeft, bounds.top);
    ctx.lineTo(bounds.goalRight, bounds.top);
    ctx.moveTo(bounds.goalLeft, bounds.bottom);
    ctx.lineTo(bounds.goalRight, bounds.bottom);
    ctx.stroke();

    // Inner wall turf shadow
    const shadowSize = Math.max(6, bounds.width * 0.025);
    const topShad = ctx.createLinearGradient(0, bounds.top, 0, bounds.top + shadowSize);
    topShad.addColorStop(0, 'rgba(0, 15, 2, 0.3)');
    topShad.addColorStop(1, 'rgba(0, 15, 2, 0)');
    ctx.fillStyle = topShad;
    ctx.fillRect(bounds.left, bounds.top, bounds.goalLeft - bounds.left, shadowSize);
    ctx.fillRect(bounds.goalRight, bounds.top, bounds.right - bounds.goalRight, shadowSize);

    ctx.restore();
  }

  private drawBleachers(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    side: 'left' | 'right',
    palette: 'multi' | 'red' | 'blue' | 'gold'
  ) {
    if (w < 6) return;
    ctx.save();

    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.fillRect(side === 'left' ? x : x - 3, y + 3, w + 3, h);

    ctx.fillStyle =
      palette === 'red'
        ? '#7f1d1d'
        : palette === 'blue'
        ? '#1e3a8a'
        : palette === 'gold'
        ? '#292524'
        : '#44403c';
    ctx.fillRect(x, y, w, h);

    ctx.strokeStyle =
      palette === 'red' ? '#fca5a5' : palette === 'gold' ? '#eab308' : '#9ca3af';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

    const sections = 6;
    const secH = h / sections;
    const crowdColors =
      palette === 'red'
        ? ['#ef4444', '#dc2626', '#ffffff', '#fca5a5', '#facc15']
        : palette === 'blue'
        ? ['#3b82f6', '#60a5fa', '#ffffff', '#93c5fd', '#facc15']
        : palette === 'gold'
        ? ['#facc15', '#fef08a', '#ffffff', '#eab308']
        : ['#ef4444', '#facc15', '#3b82f6', '#f8fafc', '#22c55e', '#f97316'];

    for (let s = 0; s < sections; s++) {
      const sy = y + s * secH;
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(x + 1, sy, w - 2, 3);

      const cols = Math.max(2, Math.floor((w - 4) / 4.2));
      const rows = Math.max(4, Math.floor((secH - 5) / 4.2));
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const hash = Math.abs(Math.sin((s * 131 + r * 37 + c * 17) * 19.19));
          if (hash < 0.12) continue;
          const colorIdx = Math.floor(hash * crowdColors.length) % crowdColors.length;
          ctx.fillStyle = crowdColors[colorIdx];
          const cx = x + 3 + c * ((w - 5) / cols);
          const cy = sy + 5 + r * ((secH - 6) / rows);
          ctx.beginPath();
          ctx.arc(cx, cy, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    ctx.restore();
  }

  private drawArenaWalls(
    ctx: CanvasRenderingContext2D,
    bounds: FieldBounds,
    style: 'silver' | 'red' | 'blue' | 'gold' | 'cyber' | 'gothic'
  ) {
    const wallT = Math.max(7, Math.round(bounds.width * 0.026));
    const L = bounds.left;
    const R = bounds.right;
    const T = bounds.top;
    const B = bounds.bottom;
    const GL = bounds.goalLeft;
    const GR = bounds.goalRight;

    ctx.save();

    const stops =
      style === 'red'
        ? ['#b91c1c', '#fca5a5', '#ef4444', '#7f1d1d']
        : style === 'blue'
        ? ['#1e40af', '#bfdbfe', '#3b82f6', '#172554']
        : style === 'gold'
        ? ['#854d0e', '#fef08a', '#eab308', '#422006']
        : style === 'cyber'
        ? ['#115e59', '#5eead4', '#2dd4bf', '#134e4a']
        : style === 'gothic'
        ? ['#271210', '#7f1d1d', '#451a16', '#180908']
        : ['#94a3b8', '#f8fafc', '#e2e8f0', '#64748b'];

    const drawWallSegment = (x1: number, y1: number, x2: number, y2: number, isVertical: boolean) => {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
      if (isVertical) {
        ctx.fillRect(x1 + 1.5, y1, wallT, y2 - y1 + 2);
      } else {
        ctx.fillRect(x1, y1 + 1.5, x2 - x1, wallT);
      }

      const grad = isVertical
        ? ctx.createLinearGradient(x1, 0, x1 + wallT, 0)
        : ctx.createLinearGradient(0, y1, 0, y1 + wallT);
      grad.addColorStop(0, stops[0]);
      grad.addColorStop(0.28, stops[1]);
      grad.addColorStop(0.65, stops[2]);
      grad.addColorStop(1, stops[3]);

      ctx.fillStyle = grad;
      if (isVertical) {
        ctx.fillRect(x1, y1, wallT, y2 - y1);
      } else {
        ctx.fillRect(x1, y1, x2 - x1, wallT);
      }
    };

    drawWallSegment(L - wallT, T - wallT, L - wallT, B + wallT, true);
    drawWallSegment(R, T - wallT, R, B + wallT, true);
    drawWallSegment(L - wallT, T - wallT, GL, T - wallT, false);
    drawWallSegment(GR, T - wallT, R + wallT, T - wallT, false);
    drawWallSegment(L - wallT, B, GL, B, false);
    drawWallSegment(GR, B, R + wallT, B, false);

    ctx.restore();
  }

  private drawCornerFlags(
    ctx: CanvasRenderingContext2D,
    bounds: FieldBounds,
    timeSec: number,
    stadium: StadiumId
  ) {
    if (stadium === 'retronica' || stadium === 'creepy') return;
    const wallT = Math.max(7, Math.round(bounds.width * 0.026));
    const wave = Math.sin(timeSec * 4.5) * 2.2;

    const corners = [
      { x: bounds.left - wallT, y: bounds.top - wallT, dx: -1, dy: -1, color: '#2563eb' },
      { x: bounds.right + wallT, y: bounds.top - wallT, dx: 1, dy: -1, color: '#2563eb' },
      { x: bounds.left - wallT, y: bounds.bottom + wallT, dx: -1, dy: 1, color: '#dc2626' },
      { x: bounds.right + wallT, y: bounds.bottom + wallT, dx: 1, dy: 1, color: '#dc2626' },
    ];

    for (const c of corners) {
      ctx.save();
      const tipX = c.x + c.dx * 10;
      const tipY = c.y + c.dy * 12;

      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();

      ctx.fillStyle = c.color;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(tipX + c.dx * 7 + wave * 0.6, tipY - c.dy * 4);
      ctx.lineTo(c.x + c.dx * 4, c.y + c.dy * 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  public drawStadiumBall(
    ctx: CanvasRenderingContext2D,
    ball: Disc,
    stadium: StadiumId,
    ballStyle: BallStyleId = 'pro_telstar',
    isGlued = false
  ) {
    drawPro3DSoccerBall(ctx, ball.x, ball.y, ball.r, {
      spinX: ball.spinX,
      spinY: ball.spinY,
      vx: ball.vx,
      vy: ball.vy,
      stadium,
      ballStyle,
      drawShadow: true,
      isGlued,
    });
  }

  private drawGoal3D(
    ctx: CanvasRenderingContext2D,
    bounds: FieldBounds,
    side: PlayerSide,
    ripple: NetRipple | null,
    stadium: StadiumId
  ) {
    const GL = bounds.goalLeft;
    const GR = bounds.goalRight;
    const GW = bounds.goalWidth;
    const depth = bounds.goalDepth;
    const isTop = side === 'top';

    const lineY = isTop ? bounds.top : bounds.bottom;
    const backY = isTop ? bounds.top - depth : bounds.bottom + depth;
    const isGoldFrame = stadium === 'red_tehran';
    const inset = isGoldFrame ? 0 : GW * 0.035;
    const backLeft = GL + inset;
    const backRight = GR - inset;

    const rippleAmt =
      ripple && ripple.side === side ? Math.sin(ripple.phase) * ripple.strength * 9 : 0;
    const rippleCenter = ripple && ripple.side === side ? ripple.impactX : 0.5;

    ctx.save();

    ctx.fillStyle = isGoldFrame ? 'rgba(52, 10, 5, 0.36)' : 'rgba(0, 12, 4, 0.3)';
    ctx.beginPath();
    ctx.moveTo(GL, lineY);
    ctx.lineTo(GR, lineY);
    ctx.lineTo(backRight, backY);
    ctx.lineTo(backLeft, backY);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle =
      isGoldFrame
        ? 'rgba(255, 184, 138, 0.85)'
        : stadium === 'retronica'
        ? 'rgba(94, 234, 212, 0.65)'
        : stadium === 'creepy'
        ? 'rgba(248, 113, 113, 0.45)'
        : 'rgba(248, 250, 252, 0.74)';
    ctx.lineWidth = 1.05;

    const cols = 18;
    const rows = 6;

    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const frontX = GL + u * GW;
      const bX = backLeft + u * (backRight - backLeft);
      const distFromImpact = Math.abs(u - rippleCenter);
      const localBulge = rippleAmt * Math.max(0, 1 - distFromImpact * 2.4);
      const targetBackY = backY + (isTop ? -localBulge : localBulge);

      ctx.beginPath();
      ctx.moveTo(frontX, lineY);
      ctx.quadraticCurveTo(
        (frontX + bX) / 2,
        (lineY + targetBackY) / 2 + (isTop ? -localBulge * 0.4 : localBulge * 0.4),
        bX,
        targetBackY
      );
      ctx.stroke();
    }

    for (let r = 1; r <= rows; r++) {
      const v = r / rows;
      const leftX = GL + (backLeft - GL) * v;
      const rightX = GR + (backRight - GR) * v;
      const baseY = lineY + (backY - lineY) * v;

      ctx.beginPath();
      for (let s = 0; s <= 12; s++) {
        const u = s / 12;
        const px = leftX + (rightX - leftX) * u;
        const distFromImpact = Math.abs(u - rippleCenter);
        const localBulge = rippleAmt * v * Math.max(0, 1 - distFromImpact * 2.4);
        const py = baseY + (isTop ? -localBulge : localBulge);
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    const postR = Math.max(4.5, bounds.width * 0.014);

    ctx.strokeStyle = isGoldFrame ? '#e06048' : '#cbd5e1';
    ctx.lineWidth = Math.max(3, postR * 0.85);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(GL, lineY);
    ctx.lineTo(backLeft, backY);
    ctx.lineTo(backRight, backY);
    ctx.lineTo(GR, lineY);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.lineWidth = postR * 1.65;
    ctx.beginPath();
    ctx.moveTo(GL, lineY + 2);
    ctx.lineTo(GR, lineY + 2);
    ctx.stroke();

    const barGrad = ctx.createLinearGradient(0, lineY - postR, 0, lineY + postR);
    if (isGoldFrame) {
      barGrad.addColorStop(0, '#fff1b8');
      barGrad.addColorStop(0.55, '#ffcf3e');
      barGrad.addColorStop(1, '#c87f0f');
    } else if (stadium === 'lusail_gold') {
      barGrad.addColorStop(0, '#fef9c3');
      barGrad.addColorStop(0.55, '#facc15');
      barGrad.addColorStop(1, '#854d0e');
    } else if (stadium === 'retronica') {
      barGrad.addColorStop(0, '#ccfbf1');
      barGrad.addColorStop(0.6, '#2dd4bf');
      barGrad.addColorStop(1, '#0f766e');
    } else if (stadium === 'creepy') {
      barGrad.addColorStop(0, '#fca5a5');
      barGrad.addColorStop(0.5, '#991b1b');
      barGrad.addColorStop(1, '#450a0a');
    } else {
      barGrad.addColorStop(0, '#ffffff');
      barGrad.addColorStop(0.55, '#f1f5f9');
      barGrad.addColorStop(1, '#94a3b8');
    }

    ctx.strokeStyle = barGrad;
    ctx.lineWidth = postR * 1.45;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(GL, lineY);
    ctx.lineTo(GR, lineY);
    ctx.stroke();

    for (const px of [GL, GR]) {
      ctx.fillStyle = isGoldFrame ? '#ffd23e' : stadium === 'creepy' ? '#b91c1c' : '#ffffff';
      ctx.beginPath();
      ctx.arc(px, lineY, postR * 1.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isGoldFrame ? '#7a4a0a' : '#334155';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    if (isGoldFrame) {
      // Studded gold frame wrapped around all four edges (reference photo look)
      const stud = Math.max(4.5, postR * 0.95);
      ctx.save();
      ctx.strokeStyle = '#d9543f';
      ctx.lineWidth = stud * 1.45;
      ctx.lineJoin = 'miter';
      ctx.beginPath();
      ctx.moveTo(GL, lineY);
      ctx.lineTo(GL, backY);
      ctx.lineTo(GR, backY);
      ctx.lineTo(GR, lineY);
      ctx.closePath();
      ctx.stroke();

      ctx.fillStyle = '#ffd23e';
      ctx.strokeStyle = '#8a5510';
      ctx.lineWidth = 1;
      const frameEdges: Array<[number, number, number, number]> = [
        [GL, lineY, GL, backY],
        [GL, backY, GR, backY],
        [GR, backY, GR, lineY],
        [GL, lineY, GR, lineY],
      ];
      for (const [x1, y1, x2, y2] of frameEdges) {
        const len = Math.hypot(x2 - x1, y2 - y1);
        const n = Math.max(2, Math.round(len / (stud * 2.6)));
        for (let i = 0; i <= n; i++) {
          const t = i / n;
          const px = x1 + (x2 - x1) * t;
          const py = y1 + (y2 - y1) * t;
          ctx.beginPath();
          ctx.rect(px - stud / 2, py - stud / 2, stud, stud);
          ctx.fill();
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]) {
    for (const p of particles) {
      if (p.alpha <= 0.01) continue;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha));
      if (p.shape === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.shape === 'confetti') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation || 0);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size * 0.3, p.size, p.size * 0.6);
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  public render(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    dpr: number,
    discs: Disc[],
    aim: AimRenderState | null,
    selectableSide: PlayerSide | null,
    particles: Particle[],
    ripple: NetRipple | null,
    timeSec: number,
    stadium: StadiumId = 'standard',
    ballStyle: BallStyleId = 'pro_telstar'
  ): FieldBounds {
    const bounds = this.computeBounds(width, height);
    this.ensureStaticLayer(width, height, dpr, bounds, stadium);

    ctx.save();
    ctx.scale(dpr, dpr);

    if (this.staticCanvas) {
      ctx.drawImage(this.staticCanvas, 0, 0, width, height);
    }

    this.drawCornerFlags(ctx, bounds, timeSec, stadium);

    // 3. Dark Translucent Aiming Pad under selected puck (exact match to original screenshot!)
    if (aim) {
      ctx.save();
      ctx.fillStyle = aim.cancelled ? 'rgba(120, 28, 28, 0.34)' : 'rgba(18, 34, 12, 0.42)';
      ctx.beginPath();
      ctx.arc(aim.puck.x, aim.puck.y, aim.maxPullRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = aim.cancelled
        ? 'rgba(248, 113, 113, 0.4)'
        : 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }

    // 4. Render all Player Caps (Pucks)
    for (const d of discs) {
      if (d.kind === 'puck' && d.puckStyle) {
        const isSelected = aim?.puck.id === d.id;
        const canSelect = !aim && selectableSide === d.side;
        drawGlossyPuck(ctx, d.puckStyle, d.x, d.y, d.r, {
          isSelected,
          canSelect,
          pulsePhase: timeSec,
          drawShadow: true,
        });
      }
    }

    // 5. Render Crisp White Shot Arrow
    if (aim && !aim.cancelled && aim.power > 0.05) {
      this.drawArrowOnly(ctx, discs, aim, bounds);
    }

    // 6. Render Pro 3D Soccer Ball
    const ball = discs.find((d) => d.kind === 'ball');
    if (ball) {
      this.drawStadiumBall(ctx, ball, stadium, ballStyle, false);
    }

    // 7. Render Top & Bottom Goals & Nets
    this.drawGoal3D(ctx, bounds, 'top', ripple, stadium);
    this.drawGoal3D(ctx, bounds, 'bottom', ripple, stadium);

    // 8. Render Particles
    this.drawParticles(ctx, particles);

    ctx.restore();
    return bounds;
  }

  private drawArrowOnly(
    ctx: CanvasRenderingContext2D,
    discs: Disc[],
    aim: AimRenderState,
    bounds: FieldBounds
  ) {
    const { puck, shotDirX, shotDirY, power, maxPullRadius, showGuide } = aim;

    if (showGuide) {
      const maxRay = bounds.height * 0.36 * Math.max(0.35, power);
      const hit = computePlatoAimCollision(discs, puck, shotDirX, shotDirY, maxRay);

      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 6]);
      ctx.beginPath();
      ctx.moveTo(puck.x + shotDirX * puck.r, puck.y + shotDirY * puck.r);

      if (hit) {
        ctx.lineTo(hit.ghostX, hit.ghostY);
        ctx.stroke();
      } else {
        ctx.lineTo(puck.x + shotDirX * maxRay, puck.y + shotDirY * maxRay);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.save();
    const minArrow = puck.r * 1.35;
    const maxArrow = maxPullRadius * 1.02;
    const arrowLen = minArrow + (maxArrow - minArrow) * power;
    const angle = Math.atan2(shotDirY, shotDirX);

    ctx.translate(puck.x, puck.y);
    ctx.rotate(angle);

    const shaftWidth = Math.max(7.5, puck.r * 0.36);
    const headLen = Math.max(15, puck.r * 0.72);
    const headWidth = Math.max(19, puck.r * 0.92);
    const shaftStart = puck.r * 0.78;
    const shaftEnd = Math.max(shaftStart + 4, arrowLen - headLen);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.beginPath();
    ctx.moveTo(shaftStart, -shaftWidth / 2 + 2);
    ctx.lineTo(shaftEnd, -shaftWidth / 2 + 2);
    ctx.lineTo(shaftEnd, -headWidth / 2 + 2);
    ctx.lineTo(arrowLen, 2);
    ctx.lineTo(shaftEnd, headWidth / 2 + 2);
    ctx.lineTo(shaftEnd, shaftWidth / 2 + 2);
    ctx.lineTo(shaftStart, shaftWidth / 2 + 2);
    ctx.closePath();
    ctx.fill();

    const arrowGrad = ctx.createLinearGradient(shaftStart, 0, arrowLen, 0);
    arrowGrad.addColorStop(0, '#f1f5f9');
    arrowGrad.addColorStop(0.7, '#ffffff');
    arrowGrad.addColorStop(1, power > 0.92 ? '#fef08a' : '#ffffff');

    ctx.fillStyle = arrowGrad;
    ctx.beginPath();
    ctx.moveTo(shaftStart, -shaftWidth / 2);
    ctx.lineTo(shaftEnd, -shaftWidth / 2);
    ctx.lineTo(shaftEnd, -headWidth / 2);
    ctx.lineTo(arrowLen, 0);
    ctx.lineTo(shaftEnd, headWidth / 2);
    ctx.lineTo(shaftEnd, shaftWidth / 2);
    ctx.lineTo(shaftStart, shaftWidth / 2);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
}
