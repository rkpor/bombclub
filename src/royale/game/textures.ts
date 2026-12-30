import * as THREE from 'three';
import { MapId } from './types';

export function createArenaFloorTexture(): THREE.CanvasTexture {
  const width = 1024;
  const height = 1600;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Base sunlit tactical grass
  ctx.fillStyle = '#5c8442';
  ctx.fillRect(0, 0, width, height);

  // Checkerboard tactical turf tiles (Clash Royale signature readability!)
  const cols = 18;
  const rows = 30;
  const cw = width / cols;
  const ch = height / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const isAlt = (r + c) % 2 === 0;
      const isEnemyHalf = r < rows / 2;
      if (isEnemyHalf) {
        ctx.fillStyle = isAlt ? '#638246' : '#57753e';
      } else {
        ctx.fillStyle = isAlt ? '#68914b' : '#5c8342';
      }
      ctx.fillRect(c * cw, r * ch, cw + 0.5, ch + 0.5);
    }
  }

  // Subtle organic ground grain speckles
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,220,0.045)' : 'rgba(20,35,12,0.055)';
    ctx.fillRect(x, y, 3, 3);
  }

  // Helper to convert world (x: -9..9, z: -15..15) to canvas pixel
  const wx = (x: number) => ((x + 9) / 18) * width;
  const wz = (z: number) => ((z + 15) / 30) * height;

  // Draw compacted sandstone/stone tactical roads along left & right lanes
  const drawRoadSegment = (x1: number, z1: number, x2: number, z2: number, roadW: number) => {
    ctx.save();
    ctx.strokeStyle = '#9c8c72';
    ctx.lineWidth = roadW + 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(wx(x1), wz(z1));
    ctx.lineTo(wx(x2), wz(z2));
    ctx.stroke();

    ctx.strokeStyle = '#cbb896';
    ctx.lineWidth = roadW;
    ctx.beginPath();
    ctx.moveTo(wx(x1), wz(z1));
    ctx.lineTo(wx(x2), wz(z2));
    ctx.stroke();

    // Subtle stone joint lines along road
    ctx.strokeStyle = 'rgba(92, 74, 52, 0.25)';
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 16]);
    ctx.beginPath();
    ctx.moveTo(wx(x1), wz(z1));
    ctx.lineTo(wx(x2), wz(z2));
    ctx.stroke();
    ctx.restore();
  };

  // Left lane road
  drawRoadSegment(-5.1, -12.2, -5.1, 12.2, 74);
  // Right lane road
  drawRoadSegment(5.1, -12.2, 5.1, 12.2, 74);
  // Cross connectors to Command Citadels
  drawRoadSegment(-5.1, -12.2, 5.1, -12.2, 62);
  drawRoadSegment(-5.1, 12.2, 5.1, 12.2, 62);

  // Draw tactical concrete pads under bunkers
  const drawBunkerPad = (x: number, z: number, radiusPx: number, accent: string) => {
    const cx = wx(x);
    const cy = wz(z);
    ctx.save();
    ctx.fillStyle = '#737982';
    ctx.beginPath();
    ctx.roundRect(cx - radiusPx, cy - radiusPx, radiusPx * 2, radiusPx * 2, 16);
    ctx.fill();

    ctx.strokeStyle = accent;
    ctx.lineWidth = 5;
    ctx.strokeRect(cx - radiusPx + 10, cy - radiusPx + 10, radiusPx * 2 - 20, radiusPx * 2 - 20);

    // Corner yellow caution notches
    ctx.fillStyle = '#f59e0b';
    const d = radiusPx - 6;
    ctx.fillRect(cx - d, cy - d, 16, 5);
    ctx.fillRect(cx + d - 16, cy - d, 16, 5);
    ctx.fillRect(cx - d, cy + d - 5, 16, 5);
    ctx.fillRect(cx + d - 16, cy + d - 5, 16, 5);
    ctx.restore();
  };

  // Enemy pads (crimson)
  drawBunkerPad(-5.1, -8.6, 76, 'rgba(239, 68, 68, 0.72)');
  drawBunkerPad(5.1, -8.6, 76, 'rgba(239, 68, 68, 0.72)');
  drawBunkerPad(0, -12.2, 102, 'rgba(239, 68, 68, 0.85)');

  // Player pads (cobalt blue)
  drawBunkerPad(-5.1, 8.6, 76, 'rgba(59, 130, 246, 0.72)');
  drawBunkerPad(5.1, 8.6, 76, 'rgba(59, 130, 246, 0.72)');
  drawBunkerPad(0, 12.2, 102, 'rgba(59, 130, 246, 0.85)');

  // Stone river banks along Z = -1.55 and Z = +1.55
  const riverTop = wz(-1.7);
  const riverBot = wz(1.7);
  ctx.fillStyle = '#7d7a72';
  ctx.fillRect(0, riverTop - 22, width, 34);
  ctx.fillRect(0, riverBot - 12, width, 34);

  // Dark wet bank edge shadow
  ctx.fillStyle = '#33424a';
  ctx.fillRect(0, riverTop + 6, width, riverBot - riverTop - 12);

  // Subtle tactical border frame
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 6;
  ctx.strokeRect(12, 12, width - 24, height - 24);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function createRiverTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#0f8ca8');
  grad.addColorStop(0.25, '#1eb4d4');
  grad.addColorStop(0.5, '#16a3c4');
  grad.addColorStop(0.75, '#25c2e3');
  grad.addColorStop(1, '#0f8ca8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Animated bright caustic wave ribbons
  for (let i = 0; i < 42; i++) {
    const y = (i / 42) * size;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(224, 252, 255, 0.34)' : 'rgba(125, 232, 255, 0.22)';
    ctx.lineWidth = 2 + (i % 4);
    ctx.beginPath();
    for (let x = 0; x <= size; x += 16) {
      const wave = Math.sin((x / size) * Math.PI * 4 + i * 0.9) * 8;
      if (x === 0) ctx.moveTo(x, y + wave);
      else ctx.lineTo(x, y + wave);
    }
    ctx.stroke();
  }

  // Sunlit sparkles
  for (let i = 0; i < 140; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.fillRect(x, y, 8 + Math.random() * 14, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBridgeTexture(): THREE.CanvasTexture {
  const width = 256;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Armored brushed steel deck
  ctx.fillStyle = '#5c6470';
  ctx.fillRect(0, 0, width, height);

  // Steel plank ribs
  for (let y = 0; y < height; y += 24) {
    ctx.fillStyle = y % 48 === 0 ? '#67707e' : '#535b66';
    ctx.fillRect(24, y, width - 48, 22);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.fillRect(24, y + 21, width - 48, 3);
  }

  // Yellow & Black military hazard stripes along left & right edges
  const drawHazardStrip = (xStart: number, w: number) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(xStart, 0, w, height);
    ctx.clip();
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(xStart, 0, w, height);
    ctx.fillStyle = '#1e293b';
    for (let y = -40; y < height + 40; y += 36) {
      ctx.beginPath();
      ctx.moveTo(xStart, y);
      ctx.lineTo(xStart + w, y + 18);
      ctx.lineTo(xStart + w, y + 36);
      ctx.lineTo(xStart, y + 18);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };

  drawHazardStrip(0, 24);
  drawHazardStrip(width - 24, 24);

  // Center tactical arrow chevrons
  ctx.strokeStyle = 'rgba(255, 245, 210, 0.35)';
  ctx.lineWidth = 6;
  for (let y = 64; y < height; y += 128) {
    ctx.beginPath();
    ctx.moveTo(width * 0.35, y + 20);
    ctx.lineTo(width * 0.5, y);
    ctx.lineTo(width * 0.65, y + 20);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createConcreteTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#8b929c';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 2000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.08)';
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = 'rgba(30, 41, 59, 0.32)';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, size - 8, size - 8);
  ctx.beginPath();
  ctx.moveTo(0, size / 2);
  ctx.lineTo(size, size / 2);
  ctx.moveTo(size / 2, 0);
  ctx.lineTo(size / 2, size);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCraterTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;
  const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, size * 0.48);
  grad.addColorStop(0, 'rgba(12, 10, 8, 0.92)');
  grad.addColorStop(0.32, 'rgba(26, 20, 14, 0.78)');
  grad.addColorStop(0.58, 'rgba(58, 38, 22, 0.42)');
  grad.addColorStop(0.82, 'rgba(92, 58, 28, 0.14)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Blast streak rays
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 16; i++) {
    ctx.rotate((Math.PI * 2) / 16 + (Math.random() - 0.5) * 0.15);
    ctx.fillStyle = 'rgba(18, 14, 10, 0.35)';
    ctx.beginPath();
    ctx.moveTo(16, -4);
    ctx.lineTo(65 + Math.random() * 35, 0);
    ctx.lineTo(16, 4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createProArenaFloorTexture(): THREE.CanvasTexture {
  const width = 1024;
  const height = 1600;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const cols = 18;
  const rows = 30;
  const cw = width / cols;
  const ch = height / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const isAlt = (r + c) % 2 === 0;
      const isEnemyHalf = r < rows / 2;
      if (isEnemyHalf) {
        ctx.fillStyle = isAlt ? '#2c2430' : '#241d28';
      } else {
        ctx.fillStyle = isAlt ? '#222b38' : '#1b232e';
      }
      ctx.fillRect(c * cw, r * ch, cw + 0.5, ch + 0.5);
    }
  }

  for (let i = 0; i < 6000; i++) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    ctx.fillStyle = Math.random() > 0.7 ? 'rgba(251,146,60,0.065)' : 'rgba(255,255,255,0.035)';
    ctx.fillRect(x, y, 3, 3);
  }

  const wx = (x: number) => ((x + 9) / 18) * width;
  const wz = (z: number) => ((z + 15) / 30) * height;

  const drawProRoad = (x1: number, z1: number, x2: number, z2: number, roadW: number, glow: string) => {
    ctx.save();
    ctx.strokeStyle = glow;
    ctx.lineWidth = roadW + 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(wx(x1), wz(z1));
    ctx.lineTo(wx(x2), wz(z2));
    ctx.stroke();

    ctx.strokeStyle = '#384152';
    ctx.lineWidth = roadW;
    ctx.beginPath();
    ctx.moveTo(wx(x1), wz(z1));
    ctx.lineTo(wx(x2), wz(z2));
    ctx.stroke();

    ctx.strokeStyle = 'rgba(251, 191, 36, 0.34)';
    ctx.lineWidth = 3;
    ctx.setLineDash([14, 16]);
    ctx.beginPath();
    ctx.moveTo(wx(x1), wz(z1));
    ctx.lineTo(wx(x2), wz(z2));
    ctx.stroke();
    ctx.restore();
  };

  drawProRoad(-5.1, -12.2, -5.1, 12.2, 68, 'rgba(245, 158, 11, 0.25)');
  drawProRoad(5.1, -12.2, 5.1, 12.2, 68, 'rgba(245, 158, 11, 0.25)');
  // Signature 3rd Center Pro Rush Lane!
  drawProRoad(0, -12.2, 0, 12.2, 50, 'rgba(56, 189, 248, 0.28)');
  drawProRoad(-5.1, -12.2, 5.1, -12.2, 58, 'rgba(239, 68, 68, 0.3)');
  drawProRoad(-5.1, 12.2, 5.1, 12.2, 58, 'rgba(59, 130, 246, 0.3)');

  const drawProPad = (x: number, z: number, r: number, accent: string) => {
    const cx = wx(x);
    const cy = wz(z);
    ctx.save();
    ctx.fillStyle = '#161b24';
    ctx.beginPath();
    ctx.roundRect(cx - r, cy - r, r * 2, r * 2, 16);
    ctx.fill();

    ctx.strokeStyle = accent;
    ctx.lineWidth = 6;
    ctx.strokeRect(cx - r + 8, cy - r + 8, r * 2 - 16, r * 2 - 16);

    ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
    ctx.lineWidth = 3;
    ctx.strokeRect(cx - r + 18, cy - r + 18, r * 2 - 36, r * 2 - 36);
    ctx.restore();
  };

  drawProPad(-5.1, -8.6, 76, 'rgba(244, 63, 94, 0.85)');
  drawProPad(5.1, -8.6, 76, 'rgba(244, 63, 94, 0.85)');
  drawProPad(0, -12.2, 102, 'rgba(249, 115, 22, 0.92)');

  drawProPad(-5.1, 8.6, 76, 'rgba(56, 189, 248, 0.85)');
  drawProPad(5.1, 8.6, 76, 'rgba(56, 189, 248, 0.85)');
  drawProPad(0, 12.2, 102, 'rgba(59, 130, 246, 0.95)');

  const riverTop = wz(-1.7);
  const riverBot = wz(1.7);
  ctx.fillStyle = '#3b241d';
  ctx.fillRect(0, riverTop - 24, width, 36);
  ctx.fillRect(0, riverBot - 12, width, 36);
  ctx.fillStyle = '#7c2d12';
  ctx.fillRect(0, riverTop + 6, width, riverBot - riverTop - 12);

  ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
  ctx.lineWidth = 7;
  ctx.strokeRect(12, 12, width - 24, height - 24);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function createLavaTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#9a1b0c');
  grad.addColorStop(0.25, '#ea580c');
  grad.addColorStop(0.5, '#f59e0b');
  grad.addColorStop(0.75, '#dc2626');
  grad.addColorStop(1, '#7f1d1d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 42; i++) {
    const y = (i / 42) * size;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(254, 240, 138, 0.72)' : 'rgba(251, 146, 60, 0.45)';
    ctx.lineWidth = 3 + (i % 4);
    ctx.beginPath();
    for (let x = 0; x <= size; x += 16) {
      const wave = Math.sin((x / size) * Math.PI * 4 + i * 1.1) * 10;
      if (x === 0) ctx.moveTo(x, y + wave);
      else ctx.lineTo(x, y + wave);
    }
    ctx.stroke();
  }

  for (let i = 0; i < 55; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.fillStyle = 'rgba(28, 10, 6, 0.48)';
    ctx.beginPath();
    ctx.ellipse(x, y, 12 + Math.random() * 24, 5 + Math.random() * 9, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createProBridgeTexture(): THREE.CanvasTexture {
  const width = 256;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#252c38';
  ctx.fillRect(0, 0, width, height);

  for (let y = 0; y < height; y += 24) {
    ctx.fillStyle = y % 48 === 0 ? '#313a4a' : '#1d232e';
    ctx.fillRect(22, y, width - 44, 21);
  }

  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 0, 22, height);
  ctx.fillRect(width - 22, 0, 22, height);
  ctx.fillStyle = '#0f172a';
  for (let y = 0; y < height; y += 36) {
    ctx.fillRect(4, y, 14, 16);
    ctx.fillRect(width - 18, y, 14, 16);
  }

  ctx.fillStyle = 'rgba(56, 189, 248, 0.58)';
  ctx.fillRect(width * 0.47, 0, width * 0.06, height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCyberArenaFloorTexture(): THREE.CanvasTexture {
  const width = 1024;
  const height = 1600;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const cols = 18;
  const rows = 30;
  const cw = width / cols;
  const ch = height / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const isAlt = (r + c) % 2 === 0;
      const isEnemyHalf = r < rows / 2;
      if (isEnemyHalf) {
        ctx.fillStyle = isAlt ? '#171c36' : '#12162b';
      } else {
        ctx.fillStyle = isAlt ? '#132238' : '#0f1b2e';
      }
      ctx.fillRect(c * cw, r * ch, cw + 0.5, ch + 0.5);
    }
  }

  // Crisp glowing cyber grid hairlines
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.lineWidth = 2;
  for (let c = 0; c <= cols; c++) {
    ctx.beginPath();
    ctx.moveTo(c * cw, 0);
    ctx.lineTo(c * cw, height);
    ctx.stroke();
  }
  for (let r = 0; r <= rows; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * ch);
    ctx.lineTo(width, r * ch);
    ctx.stroke();
  }

  const wx = (x: number) => ((x + 9) / 18) * width;
  const wz = (z: number) => ((z + 15) / 30) * height;

  const drawCyberLane = (x1: number, z1: number, x2: number, z2: number, roadW: number, neon: string) => {
    ctx.save();
    ctx.strokeStyle = neon;
    ctx.lineWidth = roadW + 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(wx(x1), wz(z1));
    ctx.lineTo(wx(x2), wz(z2));
    ctx.stroke();

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = roadW;
    ctx.beginPath();
    ctx.moveTo(wx(x1), wz(z1));
    ctx.lineTo(wx(x2), wz(z2));
    ctx.stroke();

    ctx.strokeStyle = 'rgba(45, 212, 191, 0.55)';
    ctx.lineWidth = 3;
    ctx.setLineDash([16, 14]);
    ctx.beginPath();
    ctx.moveTo(wx(x1), wz(z1));
    ctx.lineTo(wx(x2), wz(z2));
    ctx.stroke();
    ctx.restore();
  };

  drawCyberLane(-5.1, -12.2, -5.1, 12.2, 68, 'rgba(34, 211, 238, 0.25)');
  drawCyberLane(5.1, -12.2, 5.1, 12.2, 68, 'rgba(34, 211, 238, 0.25)');
  drawCyberLane(0, -12.2, 0, 12.2, 50, 'rgba(168, 85, 247, 0.34)');
  drawCyberLane(-5.1, -12.2, 5.1, -12.2, 56, 'rgba(236, 72, 153, 0.28)');
  drawCyberLane(-5.1, 12.2, 5.1, 12.2, 56, 'rgba(56, 189, 248, 0.28)');

  const drawCyberPad = (x: number, z: number, r: number, accent: string) => {
    const cx = wx(x);
    const cy = wz(z);
    ctx.save();
    ctx.fillStyle = '#0c1224';
    ctx.beginPath();
    ctx.roundRect(cx - r, cy - r, r * 2, r * 2, 18);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 6;
    ctx.strokeRect(cx - r + 8, cy - r + 8, r * 2 - 16, r * 2 - 16);
    ctx.strokeStyle = 'rgba(45, 212, 191, 0.6)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(cx - r + 18, cy - r + 18, r * 2 - 36, r * 2 - 36);
    ctx.restore();
  };

  drawCyberPad(-5.1, -8.6, 76, 'rgba(236, 72, 153, 0.9)');
  drawCyberPad(5.1, -8.6, 76, 'rgba(236, 72, 153, 0.9)');
  drawCyberPad(0, -12.2, 102, 'rgba(244, 63, 94, 0.95)');
  drawCyberPad(-5.1, 8.6, 76, 'rgba(34, 211, 238, 0.9)');
  drawCyberPad(5.1, 8.6, 76, 'rgba(34, 211, 238, 0.9)');
  drawCyberPad(0, 12.2, 102, 'rgba(56, 189, 248, 0.95)');

  const riverTop = wz(-1.7);
  const riverBot = wz(1.7);
  ctx.fillStyle = '#0e172a';
  ctx.fillRect(0, riverTop - 20, width, 34);
  ctx.fillRect(0, riverBot - 14, width, 34);
  ctx.fillStyle = '#083344';
  ctx.fillRect(0, riverTop + 6, width, riverBot - riverTop - 12);

  ctx.strokeStyle = 'rgba(34, 211, 238, 0.45)';
  ctx.lineWidth = 7;
  ctx.strokeRect(12, 12, width - 24, height - 24);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function createCyberEnergyRiverTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#0f172a');
  grad.addColorStop(0.25, '#0891b2');
  grad.addColorStop(0.5, '#22d3ee');
  grad.addColorStop(0.75, '#7c3aed');
  grad.addColorStop(1, '#0f172a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 38; i++) {
    const y = (i / 38) * size;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(165, 243, 252, 0.7)' : 'rgba(192, 132, 252, 0.5)';
    ctx.lineWidth = 2.5 + (i % 3);
    ctx.beginPath();
    for (let x = 0; x <= size; x += 16) {
      const wave = Math.sin((x / size) * Math.PI * 6 + i * 0.8) * 7;
      if (x === 0) ctx.moveTo(x, y + wave);
      else ctx.lineTo(x, y + wave);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCyberBridgeTexture(): THREE.CanvasTexture {
  const width = 256;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#141e33';
  ctx.fillRect(0, 0, width, height);

  for (let y = 0; y < height; y += 28) {
    ctx.fillStyle = y % 56 === 0 ? '#1d2d4a' : '#11192b';
    ctx.fillRect(22, y, width - 44, 24);
  }

  ctx.fillStyle = '#22d3ee';
  ctx.fillRect(0, 0, 18, height);
  ctx.fillRect(width - 18, 0, 18, height);

  ctx.fillStyle = 'rgba(192, 132, 252, 0.7)';
  ctx.fillRect(width * 0.46, 0, width * 0.08, height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface SeasonalThemePalette {
  tileP1: string;
  tileP2: string;
  tileE1: string;
  tileE2: string;
  roadOuter: string;
  roadInner: string;
  roadDash: string;
  padBg: string;
  bank: string;
  riverBg: string;
  threeBridges: boolean;
  speckleA: string;
  speckleB: string;
  borderGlow: string;
  decorDots?: string[];
}

const SEASONAL_PALETTES: Partial<Record<MapId, SeasonalThemePalette>> = {
  spring: {
    tileP1: '#68b64f',
    tileP2: '#5ca946',
    tileE1: '#63aa4c',
    tileE2: '#569c41',
    roadOuter: '#bfa486',
    roadInner: '#ead7be',
    roadDash: 'rgba(244, 114, 182, 0.35)',
    padBg: '#8c9987',
    bank: '#7c8a6c',
    riverBg: '#1e6e88',
    threeBridges: false,
    speckleA: 'rgba(255, 228, 240, 0.16)',
    speckleB: 'rgba(255, 255, 255, 0.07)',
    borderGlow: 'rgba(244, 114, 182, 0.35)',
    decorDots: ['#f472b6', '#fde047', '#ffffff', '#fb7185'],
  },
  nowruz: {
    tileP1: '#4aa854',
    tileP2: '#3f994a',
    tileE1: '#439c50',
    tileE2: '#398c46',
    roadOuter: '#b48a3e',
    roadInner: '#f0dfa8',
    roadDash: 'rgba(20, 184, 166, 0.5)',
    padBg: '#37615a',
    bank: '#8c723e',
    riverBg: '#0f766e',
    threeBridges: true,
    speckleA: 'rgba(253, 224, 71, 0.12)',
    speckleB: 'rgba(45, 212, 191, 0.1)',
    borderGlow: 'rgba(251, 191, 36, 0.5)',
    decorDots: ['#fbbf24', '#2dd4bf', '#f43f5e', '#fef08a'],
  },
  summer: {
    tileP1: '#e6c278',
    tileP2: '#d9b469',
    tileE1: '#deb970',
    tileE2: '#d1ac62',
    roadOuter: '#a68049',
    roadInner: '#f2dfb0',
    roadDash: 'rgba(56, 189, 248, 0.42)',
    padBg: '#8c7c66',
    bank: '#c4a05e',
    riverBg: '#0284c7',
    threeBridges: false,
    speckleA: 'rgba(255, 250, 220, 0.14)',
    speckleB: 'rgba(130, 88, 30, 0.08)',
    borderGlow: 'rgba(251, 191, 36, 0.35)',
    decorDots: ['#fef9c3', '#38bdf8'],
  },
  desert: {
    tileP1: '#a87c4f',
    tileP2: '#9a6f44',
    tileE1: '#9e7247',
    tileE2: '#8f653d',
    roadOuter: '#5e432d',
    roadInner: '#c49d72',
    roadDash: 'rgba(69, 39, 18, 0.38)',
    padBg: '#6e5e50',
    bank: '#6b4c33',
    riverBg: '#5e4228',
    threeBridges: false,
    speckleA: 'rgba(255, 230, 195, 0.09)',
    speckleB: 'rgba(40, 22, 10, 0.12)',
    borderGlow: 'rgba(217, 119, 6, 0.38)',
  },
  winter: {
    tileP1: '#dcebf7',
    tileP2: '#cddff0',
    tileE1: '#d2e2f2',
    tileE2: '#c2d6eb',
    roadOuter: '#7c96b0',
    roadInner: '#b9cfe3',
    roadDash: 'rgba(56, 189, 248, 0.45)',
    padBg: '#687f96',
    bank: '#8ca8c4',
    riverBg: '#38bdf8',
    threeBridges: false,
    speckleA: 'rgba(255, 255, 255, 0.25)',
    speckleB: 'rgba(56, 189, 248, 0.1)',
    borderGlow: 'rgba(125, 211, 252, 0.5)',
  },
  christmas: {
    tileP1: '#e6f2fc',
    tileP2: '#d5e7f7',
    tileE1: '#dceaf7',
    tileE2: '#cadff2',
    roadOuter: '#991b1b',
    roadInner: '#e2e8f0',
    roadDash: 'rgba(220, 38, 38, 0.5)',
    padBg: '#3b5c4d',
    bank: '#94b3cc',
    riverBg: '#0ea5e9',
    threeBridges: true,
    speckleA: 'rgba(255, 255, 255, 0.28)',
    speckleB: 'rgba(239, 68, 68, 0.08)',
    borderGlow: 'rgba(239, 68, 68, 0.5)',
    decorDots: ['#ef4444', '#fbbf24', '#22c55e', '#ffffff'],
  },
};

/** Helper: draw crisp bevelled square tile with top-left highlight & bottom-right shade */
function drawBevelTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  base: string,
  grout: string
) {
  ctx.fillStyle = base;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
  ctx.fillRect(x, y, w, 3);
  ctx.fillRect(x, y, 3, h);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.09)';
  ctx.fillRect(x, y + h - 3, w, 3);
  ctx.fillRect(x + w - 3, y, 3, h);
  ctx.strokeStyle = grout;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
}

/** Helper: draw 8-point royal geometric star emblem (reference Snow Palace motif) */
function drawRoyalStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, rOuter: number, rInner: number) {
  ctx.save();
  ctx.translate(cx, cy);
  // Soft shadow underneath emblem
  ctx.fillStyle = 'rgba(120, 84, 28, 0.22)';
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
    const r = (i % 2 === 0 ? rOuter : rInner) + 4;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r + 6;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  // Main faceted star body
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? rOuter : rInner;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  const grad = ctx.createLinearGradient(-rOuter, -rOuter, rOuter, rOuter);
  grad.addColorStop(0, '#ffe17d');
  grad.addColorStop(0.5, '#f5b837');
  grad.addColorStop(1, '#d4881d');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = '#b87318';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Inner geometric star facet lines like reference palace floor!
  ctx.strokeStyle = 'rgba(160, 96, 16, 0.6)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * rOuter * 0.86, Math.sin(a) * rOuter * 0.86);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, rInner * 0.45, 0, Math.PI * 2);
  ctx.strokeStyle = '#fff0a8';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

/** Image 2 Exact: Lush green bevelled checker grass + straight tan H dirt lanes + narrow bright cyan river */
function createClassicGreenFloorTexture(): THREE.CanvasTexture {
  const width = 1024;
  const height = 1600;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const cw = width / 18; // 1 world unit = 56.88 px
  const ch = height / 30;
  const wx = (x: number) => ((x + 9) / 18) * width;
  const wz = (z: number) => ((z + 15) / 30) * height;

  // Crisp bright Clash Royale lime-green grass checkerboard
  for (let r = 0; r < 30; r++) {
    for (let c = 0; c < 18; c++) {
      const alt = (r + c) % 2 === 0;
      drawBevelTile(ctx, c * cw, r * ch, cw, ch, alt ? '#92d44b' : '#85c83f', 'rgba(65, 112, 26, 0.22)');
    }
  }

  // River trench banks (soft brown earth lip) + narrow vivid cyan stream at center
  const bankTop = wz(-1.42);
  const bankBot = wz(1.42);
  ctx.fillStyle = '#7c5b3a';
  ctx.fillRect(0, bankTop - 22, width, bankBot - bankTop + 44);
  ctx.fillStyle = '#5b4128';
  ctx.fillRect(0, bankTop - 6, width, bankBot - bankTop + 12);

  // Sandy riverbed bedrock layer (3D animated cyan river plane sits cleanly on top in engine!)
  ctx.fillStyle = '#1ba8e8';
  ctx.fillRect(0, bankTop, width, bankBot - bankTop);

  // River bank rounded stones along both sandy banks
  for (let x = 0; x < width; x += 54) {
    ctx.fillStyle = '#a4adb8';
    ctx.beginPath();
    ctx.ellipse(x + 16, bankTop - 3, 17, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x + 42, bankBot + 3, 15, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Straight narrow Tan Dirt Lanes along x = ±5.1 from King Plaza to Bridge (exact 'H' lane pattern of image 2!)
  const drawDirtStrip = (x1: number, z1: number, x2: number, z2: number, laneWUnits: number) => {
    const halfW = (laneWUnits / 18) * width * 0.5;
    const px1 = wx(x1);
    const py1 = wz(z1);
    const px2 = wx(x2);
    const py2 = wz(z2);
    const len = Math.hypot(px2 - px1, py2 - py1);
    const angle = Math.atan2(py2 - py1, px2 - px1);
    ctx.save();
    ctx.translate(px1, py1);
    ctx.rotate(angle);
    // Darker earthy outer edge
    ctx.fillStyle = '#b9925c';
    ctx.beginPath();
    ctx.roundRect(-halfW - 8, -halfW - 8, len + halfW * 2 + 16, (halfW + 8) * 2, 14);
    ctx.fill();
    // Warm sand dirt interior with tiny speckles
    ctx.fillStyle = '#dec082';
    ctx.beginPath();
    ctx.roundRect(-halfW, -halfW, len + halfW * 2, halfW * 2, 10);
    ctx.fill();
    ctx.restore();
  };

  // Two straight dirt lanes (do NOT paint over river center!)
  drawDirtStrip(-5.1, -12.2, -5.1, -1.75, 1.45);
  drawDirtStrip(-5.1, 1.75, -5.1, 12.2, 1.45);
  drawDirtStrip(5.1, -12.2, 5.1, -1.75, 1.45);
  drawDirtStrip(5.1, 1.75, 5.1, 12.2, 1.45);

  // Cross paths connecting King Tower plaza out to Left & Right dirt lanes (behind guard towers!)
  drawDirtStrip(0, -11.3, -5.1, -11.3, 1.4);
  drawDirtStrip(0, -11.3, 5.1, -11.3, 1.4);
  drawDirtStrip(0, 11.3, -5.1, 11.3, 1.4);
  drawDirtStrip(0, 11.3, 5.1, 11.3, 1.4);

  // Ensure dirt strips stop cleanly at river sand bank edges (no dirt over river!)
  ctx.fillStyle = '#7c5b3a';
  ctx.fillRect(0, bankTop - 14, width, 20);
  ctx.fillRect(0, bankBot - 6, width, 20);
  ctx.fillStyle = '#1ba8e8';
  ctx.fillRect(0, bankTop, width, bankBot - bankTop);

  // Dirt speckles on dirt paths
  for (let i = 0; i < 650; i++) {
    const sideX = Math.random() > 0.5 ? -5.1 : 5.1;
    const x = wx(sideX) + (Math.random() - 0.5) * 70;
    const z = (Math.random() - 0.5) * 20 + (Math.random() > 0.5 ? 5 : -5);
    ctx.fillStyle = 'rgba(150, 108, 55, 0.18)';
    ctx.beginPath();
    ctx.arc(x, wz(z), 2 + Math.random() * 3, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Image 1 Exact: Beige Square Stone Tiles, White-Gold Lane Frames, Gold Star Emblems & Snow-Rimmed Square Pads! */
function createSnowPalaceFloorTexture(isXmas: boolean): THREE.CanvasTexture {
  const width = 1024;
  const height = 1600;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const cw = width / 18;
  const ch = height / 30;
  const wx = (x: number) => ((x + 9) / 18) * width;
  const wz = (z: number) => ((z + 15) / 30) * height;

  // Sandstone beige square grid tiles exactly like reference snowy palace floor!
  for (let r = 0; r < 30; r++) {
    for (let c = 0; c < 18; c++) {
      const alt = (r + c) % 2 === 0;
      drawBevelTile(
        ctx,
        c * cw,
        r * ch,
        cw,
        ch,
        alt ? '#d8ba8e' : '#cdb082',
        'rgba(122, 92, 54, 0.34)'
      );
    }
  }

  // Clean cream-white & gold frame lanes connecting King Pad -> Left/Right Square Pads (reference white rectangular borders!)
  const drawFrameLane = (pts: Array<[number, number]>, colorOuter: string, colorInner: string) => {
    ctx.save();
    ctx.lineJoin = 'miter';
    ctx.lineCap = 'butt';
    ctx.strokeStyle = colorOuter;
    ctx.lineWidth = 20;
    ctx.beginPath();
    pts.forEach(([x, z], i) => {
      if (i === 0) ctx.moveTo(wx(x), wz(z));
      else ctx.lineTo(wx(x), wz(z));
    });
    ctx.stroke();
    ctx.strokeStyle = colorInner;
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.restore();
  };

  // White double-line rectangular outlines linking King plazas and the 3 square pads per half
  drawFrameLane(
    [
      [-5.1, -11.4],
      [5.1, -11.4],
      [5.1, -6.4],
    ],
    '#fffaf0',
    isXmas ? '#ef4444' : '#f5cb4d'
  );
  drawFrameLane(
    [
      [5.1, -11.4],
      [-5.1, -11.4],
      [-5.1, -6.4],
    ],
    '#fffaf0',
    isXmas ? '#ef4444' : '#f5cb4d'
  );
  drawFrameLane(
    [
      [-5.1, 11.4],
      [5.1, 11.4],
      [5.1, 6.4],
    ],
    '#fffaf0',
    isXmas ? '#ef4444' : '#f5cb4d'
  );
  drawFrameLane(
    [
      [5.1, 11.4],
      [-5.1, 11.4],
      [-5.1, 6.4],
    ],
    '#fffaf0',
    isXmas ? '#ef4444' : '#f5cb4d'
  );

  // Iconic Golden 8-Point Star Emblems in each half (reference exact motif!)
  drawRoyalStar(ctx, wx(0), wz(-3.7), 74, 26);
  drawRoyalStar(ctx, wx(0), wz(3.7), 74, 26);

  // Snow-rimmed Square Tower Pads (2 guard squares + 1 center square per half — exact image 1 layout!)
  const drawSnowSquare = (wxPos: number, wzPos: number, halfSizeUnits: number) => {
    const r = (halfSizeUnits / 18) * width;
    const cx = wx(wxPos);
    const cy = wz(wzPos);
    ctx.save();
    // Shadow under snow square
    ctx.fillStyle = 'rgba(90, 65, 35, 0.25)';
    ctx.beginPath();
    ctx.roundRect(cx - r - 3, cy - r + 5, r * 2 + 6, r * 2 + 6, 22);
    ctx.fill();
    // Puffy white snow border
    ctx.fillStyle = '#f7fbff';
    ctx.beginPath();
    ctx.roundRect(cx - r - 12, cy - r - 12, (r + 12) * 2, (r + 12) * 2, 24);
    ctx.fill();
    ctx.strokeStyle = '#dce8f5';
    ctx.lineWidth = 4;
    ctx.stroke();
    // Inner tan square tile
    ctx.fillStyle = isXmas ? '#c9975f' : '#cfa87a';
    ctx.fillRect(cx - r + 4, cy - r + 4, (r - 4) * 2, (r - 4) * 2);
    ctx.strokeStyle = '#9c7445';
    ctx.lineWidth = 3;
    ctx.strokeRect(cx - r + 4, cy - r + 4, (r - 4) * 2, (r - 4) * 2);
    ctx.restore();
  };

  // Reference 3 generous snow-rimmed squares framing each tower cleanly!
  drawSnowSquare(-5.1, -8.6, 1.72);
  drawSnowSquare(0, -8.6, 1.38);
  drawSnowSquare(5.1, -8.6, 1.72);
  drawSnowSquare(-5.1, 8.6, 1.72);
  drawSnowSquare(0, 8.6, 1.38);
  drawSnowSquare(5.1, 8.6, 1.72);

  // River trench rocky bank (3D icy blue stream plane sits cleanly on top in engine!)
  const bankTop = wz(-1.45);
  const bankBot = wz(1.45);
  ctx.fillStyle = '#6e6256';
  ctx.fillRect(0, bankTop - 14, width, bankBot - bankTop + 28);

  // Soft lane footpaths connecting King Plaza to the 3 snow-rimmed squares
  ctx.strokeStyle = 'rgba(255, 250, 238, 0.65)';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(wx(-5.1), wz(-11.4));
  ctx.lineTo(wx(5.1), wz(-11.4));
  ctx.moveTo(wx(-5.1), wz(11.4));
  ctx.lineTo(wx(5.1), wz(11.4));
  ctx.stroke();

  // Gold outer floor border trim
  ctx.strokeStyle = '#f5cb4d';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, width - 20, height - 20);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Image 3 Exact: Lime Mossy Grass Checker + Cream Sandstone Octagon Tower Platforms & Cream Walkways! */
function createDragonIslandFloorTexture(): THREE.CanvasTexture {
  const width = 1024;
  const height = 1600;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const cw = width / 18;
  const ch = height / 30;
  const wx = (x: number) => ((x + 9) / 18) * width;
  const wz = (z: number) => ((z + 15) / 30) * height;

  // Bright lime-mossy grass checkerboard of Dragon Sky Island!
  for (let r = 0; r < 30; r++) {
    for (let c = 0; c < 18; c++) {
      const alt = (r + c) % 2 === 0;
      drawBevelTile(
        ctx,
        c * cw,
        r * ch,
        cw,
        ch,
        alt ? '#aad64e' : '#99c743',
        'rgba(86, 120, 28, 0.24)'
      );
    }
  }

  // Cream Sandstone Walkways forming the classic H lane frames (image 3 style)
  const drawCreamLane = (x1: number, z1: number, x2: number, z2: number, wUnits: number) => {
    const halfW = (wUnits / 18) * width * 0.5;
    const px1 = wx(x1);
    const py1 = wz(z1);
    const px2 = wx(x2);
    const py2 = wz(z2);
    const len = Math.hypot(px2 - px1, py2 - py1);
    const angle = Math.atan2(py2 - py1, px2 - px1);
    ctx.save();
    ctx.translate(px1, py1);
    ctx.rotate(angle);
    ctx.fillStyle = '#b9976a';
    ctx.fillRect(-halfW - 5, -halfW - 5, len + halfW * 2 + 10, (halfW + 5) * 2);
    ctx.fillStyle = '#e8cfa4';
    ctx.fillRect(-halfW, -halfW, len + halfW * 2, halfW * 2);
    ctx.restore();
  };

  drawCreamLane(-5.1, -12.0, -5.1, -2.2, 1.2);
  drawCreamLane(-5.1, 2.2, -5.1, 12.0, 1.2);
  drawCreamLane(5.1, -12.0, 5.1, -2.2, 1.2);
  drawCreamLane(5.1, 2.2, 5.1, 12.0, 1.2);

  drawCreamLane(0, -11.5, -5.1, -11.5, 1.2);
  drawCreamLane(0, -11.5, 5.1, -11.5, 1.2);
  drawCreamLane(0, 11.5, -5.1, 11.5, 1.2);
  drawCreamLane(0, 11.5, 5.1, 11.5, 1.2);
  // Inner bridge approach connectors
  drawCreamLane(-5.1, -4.6, 0, -4.6, 1.05);
  drawCreamLane(5.1, -4.6, 0, -4.6, 1.05);
  drawCreamLane(-5.1, 4.6, 0, 4.6, 1.05);
  drawCreamLane(5.1, 4.6, 0, 4.6, 1.05);

  // Cream Octagonal Stone Pads on Towers & Center Walk Pads (exact image 3 octagonal cream platforms!)
  const drawOctPad = (wxPos: number, wzPos: number, radiusUnits: number) => {
    const cx = wx(wxPos);
    const cy = wz(wzPos);
    const r = (radiusUnits / 18) * width;
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = '#c5a374';
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#b08c5c';
    ctx.stroke();
    ctx.fillStyle = '#edd5aa';
    ctx.fill();
    ctx.restore();
  };

  drawOctPad(-5.1, -8.6, 2.1);
  drawOctPad(5.1, -8.6, 2.1);
  drawOctPad(-5.1, 8.6, 2.1);
  drawOctPad(5.1, 8.6, 2.1);
  drawOctPad(0, -12.2, 2.3);
  drawOctPad(0, 12.2, 2.3);
  drawOctPad(0, -4.6, 0.85);
  drawOctPad(0, 4.6, 0.85);

  // Cream Sandstone River Bank Rim (3D bright sky-blue water plane sits cleanly on top in engine!)
  const bankTop = wz(-1.45);
  const bankBot = wz(1.45);
  ctx.fillStyle = '#e5cd9f';
  ctx.fillRect(0, bankTop - 14, width, bankBot - bankTop + 28);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function createMapFloorTexture(mapId: MapId): THREE.CanvasTexture {
  if (mapId === 'normal') return createClassicGreenFloorTexture();
  if (mapId === 'winter') return createSnowPalaceFloorTexture(false);
  if (mapId === 'christmas') return createSnowPalaceFloorTexture(true);
  if (mapId === 'dragon') return createDragonIslandFloorTexture();
  if (mapId === 'pro') return createProArenaFloorTexture();
  if (mapId === 'cyber') return createCyberArenaFloorTexture();

  const pal = SEASONAL_PALETTES[mapId]!;
  const width = 1024;
  const height = 1600;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const cols = 18;
  const rows = 30;
  const cw = width / cols;
  const ch = height / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const isAlt = (r + c) % 2 === 0;
      const isEnemyHalf = r < rows / 2;
      ctx.fillStyle = isEnemyHalf
        ? isAlt
          ? pal.tileE1
          : pal.tileE2
        : isAlt
        ? pal.tileP1
        : pal.tileP2;
      ctx.fillRect(c * cw, r * ch, cw + 0.5, ch + 0.5);
    }
  }

  for (let i = 0; i < 5500; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? pal.speckleA : pal.speckleB;
    ctx.fillRect(Math.random() * width, Math.random() * height, 3, 3);
  }

  // Seasonal wildflower petals / festive confetti / sand shells along grass borders!
  if (pal.decorDots) {
    for (let i = 0; i < 240; i++) {
      ctx.fillStyle = pal.decorDots[i % pal.decorDots.length];
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.arc(Math.random() * width, Math.random() * height, 3 + Math.random() * 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  const wx = (x: number) => ((x + 9) / 18) * width;
  const wz = (z: number) => ((z + 15) / 30) * height;

  const drawRoad = (x1: number, z1: number, x2: number, z2: number, roadW: number) => {
    ctx.save();
    ctx.strokeStyle = pal.roadOuter;
    ctx.lineWidth = roadW + 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(wx(x1), wz(z1));
    ctx.lineTo(wx(x2), wz(z2));
    ctx.stroke();

    ctx.strokeStyle = pal.roadInner;
    ctx.lineWidth = roadW;
    ctx.beginPath();
    ctx.moveTo(wx(x1), wz(z1));
    ctx.lineTo(wx(x2), wz(z2));
    ctx.stroke();

    ctx.strokeStyle = pal.roadDash;
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 16]);
    ctx.beginPath();
    ctx.moveTo(wx(x1), wz(z1));
    ctx.lineTo(wx(x2), wz(z2));
    ctx.stroke();
    ctx.restore();
  };

  drawRoad(-5.1, -12.2, -5.1, 12.2, 72);
  drawRoad(5.1, -12.2, 5.1, 12.2, 72);
  if (pal.threeBridges) {
    drawRoad(0, -12.2, 0, 12.2, 52);
  }
  drawRoad(-5.1, -12.2, 5.1, -12.2, 58);
  drawRoad(-5.1, 12.2, 5.1, 12.2, 58);

  const drawPad = (x: number, z: number, r: number, accent: string) => {
    const cx = wx(x);
    const cy = wz(z);
    ctx.save();
    ctx.fillStyle = pal.padBg;
    ctx.beginPath();
    ctx.roundRect(cx - r, cy - r, r * 2, r * 2, 16);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 6;
    ctx.strokeRect(cx - r + 10, cy - r + 10, r * 2 - 20, r * 2 - 20);
    ctx.restore();
  };

  drawPad(-5.1, -8.6, 76, 'rgba(239, 68, 68, 0.82)');
  drawPad(5.1, -8.6, 76, 'rgba(239, 68, 68, 0.82)');
  drawPad(0, -12.2, 102, 'rgba(239, 68, 68, 0.92)');
  drawPad(-5.1, 8.6, 76, 'rgba(59, 130, 246, 0.82)');
  drawPad(5.1, 8.6, 76, 'rgba(59, 130, 246, 0.82)');
  drawPad(0, 12.2, 102, 'rgba(59, 130, 246, 0.92)');

  const riverTop = wz(-1.7);
  const riverBot = wz(1.7);
  ctx.fillStyle = pal.bank;
  ctx.fillRect(0, riverTop - 22, width, 34);
  ctx.fillRect(0, riverBot - 12, width, 34);
  ctx.fillStyle = pal.riverBg;
  ctx.fillRect(0, riverTop + 6, width, riverBot - riverTop - 12);

  ctx.strokeStyle = pal.borderGlow;
  ctx.lineWidth = 7;
  ctx.strokeRect(12, 12, width - 24, height - 24);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function createMapLiquidTexture(mapId: MapId): THREE.CanvasTexture {
  if (mapId === 'pro') return createLavaTexture();
  if (mapId === 'cyber') return createCyberEnergyRiverTexture();
  if (mapId === 'spring') return createRiverTexture();

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  if (mapId === 'normal') {
    // Classic Bright Sky-Cyan River (exact Image 2 water color!)
    grad.addColorStop(0, '#139eea');
    grad.addColorStop(0.5, '#3ecaff');
    grad.addColorStop(1, '#139eea');
  } else if (mapId === 'dragon') {
    grad.addColorStop(0, '#06b6d4');
    grad.addColorStop(0.5, '#38e2ff');
    grad.addColorStop(1, '#0891b2');
  } else if (mapId === 'winter' || mapId === 'christmas') {
    // Frozen sparkling crystal glacier ice river (Image 1 mint-turquoise ice!)
    grad.addColorStop(0, '#5eead4');
    grad.addColorStop(0.5, '#a5f3fc');
    grad.addColorStop(1, '#38bdf8');
  } else if (mapId === 'desert') {
    // Dusty oasis canyon creek
    grad.addColorStop(0, '#784824');
    grad.addColorStop(0.5, '#a16230');
    grad.addColorStop(1, '#633818');
  } else if (mapId === 'nowruz') {
    // Persian festive emerald-turquoise stream
    grad.addColorStop(0, '#0d9488');
    grad.addColorStop(0.5, '#2dd4bf');
    grad.addColorStop(1, '#0f766e');
  } else {
    // Summer bright azure ocean water
    grad.addColorStop(0, '#0284c7');
    grad.addColorStop(0.5, '#38bdf8');
    grad.addColorStop(1, '#0369a1');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 36; i++) {
    const y = (i / 36) * size;
    ctx.strokeStyle =
      mapId === 'winter' || mapId === 'christmas'
        ? 'rgba(255,255,255,0.65)'
        : mapId === 'desert'
        ? 'rgba(253, 186, 116, 0.32)'
        : 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 2 + (i % 3);
    ctx.beginPath();
    for (let x = 0; x <= size; x += 16) {
      const wave = Math.sin((x / size) * Math.PI * 4 + i * 0.9) * 7;
      if (x === 0) ctx.moveTo(x, y + wave);
      else ctx.lineTo(x, y + wave);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMapBridgeTexture(mapId: MapId): THREE.CanvasTexture {
  if (mapId === 'winter' || mapId === 'christmas' || mapId === 'dragon') {
    // Cobblestone Block Bridge (Images 1 & 3!)
    const width = 256;
    const height = 512;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = mapId === 'dragon' ? '#a88d62' : '#5d534a';
    ctx.fillRect(0, 0, width, height);
    for (let row = 0; row < 14; row++) {
      const offset = row % 2 === 0 ? 0 : 32;
      for (let col = -1; col < 5; col++) {
        const x = col * 64 + offset + 4;
        const y = row * 38 + 3;
        ctx.fillStyle = mapId === 'dragon' ? (row % 2 === 0 ? '#ebd5aa' : '#e0c796') : row % 2 === 0 ? '#a89a8a' : '#998a7b';
        ctx.beginPath();
        ctx.roundRect(x, y, 58, 32, 8);
        ctx.fill();
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  if (mapId === 'normal') {
    // Warm Sunlit Wooden Plank Bridge (Image 2 exact!)
    const width = 256;
    const height = 512;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#6e4b27';
    ctx.fillRect(0, 0, width, height);
    for (let y = 0; y < height; y += 34) {
      ctx.fillStyle = (y / 34) % 2 === 0 ? '#c59459' : '#b5844b';
      ctx.fillRect(10, y + 2, width - 20, 29);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(14, y + 4, width - 28, 4);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  if (mapId === 'pro') return createProBridgeTexture();
  if (mapId === 'cyber') return createCyberBridgeTexture();

  const width = 256;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  if (mapId === 'nowruz') {
    // Royal Persian Turquoise & Gold Celebration Bridge!
    ctx.fillStyle = '#0f766e';
    ctx.fillRect(0, 0, width, height);
    for (let y = 0; y < height; y += 26) {
      ctx.fillStyle = y % 52 === 0 ? '#14b8a6' : '#0d9488';
      ctx.fillRect(24, y, width - 48, 22);
    }
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(0, 0, 24, height);
    ctx.fillRect(width - 24, 0, 24, height);
  } else if (mapId === 'summer' || mapId === 'spring') {
    // Warm sunlit pier planks
    ctx.fillStyle = '#9c6b3b';
    ctx.fillRect(0, 0, width, height);
    for (let y = 0; y < height; y += 26) {
      ctx.fillStyle = y % 52 === 0 ? '#b8824a' : '#8f6033';
      ctx.fillRect(20, y, width - 40, 22);
    }
    ctx.fillStyle = mapId === 'spring' ? '#f472b6' : '#fbbf24';
    ctx.fillRect(0, 0, 20, height);
    ctx.fillRect(width - 20, 0, 20, height);
  } else {
    // Desert rusted steel military bridge
    ctx.fillStyle = '#6b4c35';
    ctx.fillRect(0, 0, width, height);
    for (let y = 0; y < height; y += 24) {
      ctx.fillStyle = y % 48 === 0 ? '#7c5a40' : '#5e412c';
      ctx.fillRect(22, y, width - 44, 21);
    }
    ctx.fillStyle = '#d97706';
    ctx.fillRect(0, 0, 22, height);
    ctx.fillRect(width - 22, 0, 22, height);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
