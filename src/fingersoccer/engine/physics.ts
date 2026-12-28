import { Disc, PlayerSide } from '../types/game';
import type { FieldBounds } from './aiEngine';

export interface PhysicsCallbacks {
  onPuckPuckHit?: (x: number, y: number, intensity: number) => void;
  onPuckBallHit?: (x: number, y: number, intensity: number, hitterSide?: PlayerSide) => void;
  onWallHit?: (x: number, y: number, intensity: number) => void;
  onPostHit?: (x: number, y: number, intensity: number, isBall: boolean) => void;
  onGoalScored?: (scoredBy: PlayerSide, impactXNorm: number, ballSpeed: number) => void;
}

/**
 * Ensures every disc has 100% finite coordinates, velocities, and spin values.
 */
export function sanitizeDiscs(discs: Disc[], bounds: FieldBounds) {
  const cx = bounds.left + bounds.width * 0.5;
  const cy = bounds.top + bounds.height * 0.5;

  for (const d of discs) {
    if (!Number.isFinite(d.r) || d.r <= 2) {
      d.r = d.kind === 'ball' ? 10.5 : 20;
    }
    if (!Number.isFinite(d.x) || !Number.isFinite(d.y)) {
      d.x = cx;
      d.y = cy;
      d.vx = 0;
      d.vy = 0;
    }
    if (!Number.isFinite(d.vx) || !Number.isFinite(d.vy)) {
      d.vx = 0;
      d.vy = 0;
    }
    const spd = Math.hypot(d.vx, d.vy);
    if (spd > 2400) {
      const scale = 2400 / spd;
      d.vx *= scale;
      d.vy *= scale;
    }
    if (d.kind === 'ball') {
      if (!Number.isFinite(d.spinX)) d.spinX = 0.35;
      if (!Number.isFinite(d.spinY)) d.spinY = 0.2;
      d.spinX = d.spinX! % (Math.PI * 20);
      d.spinY = d.spinY! % (Math.PI * 20);
    }
  }
}

export function stepPhysics(
  discs: Disc[],
  bounds: FieldBounds,
  dt: number,
  goalAlreadyTriggered: boolean,
  callbacks: PhysicsCallbacks
): { anyMoving: boolean } {
  sanitizeDiscs(discs, bounds);

  const SUBSTEPS = 10;
  const subDt = Math.min(Math.max(dt, 0.001), 0.033) / SUBSTEPS;
  const postR = Math.max(4.5, bounds.width * 0.014);

  const posts = [
    { x: bounds.goalLeft, y: bounds.top },
    { x: bounds.goalRight, y: bounds.top },
    { x: bounds.goalLeft, y: bounds.bottom },
    { x: bounds.goalRight, y: bounds.bottom },
  ];

  let goalTriggeredLocal = goalAlreadyTriggered;

  for (let step = 0; step < SUBSTEPS; step++) {
    // 1. Integrate positions & 3D ball rolling spin
    for (const d of discs) {
      d.x += d.vx * subDt;
      d.y += d.vy * subDt;

      if (d.kind === 'ball') {
        d.spinX = (d.spinX ?? 0.35) + (d.vx * subDt) / Math.max(8, d.r);
        d.spinY = (d.spinY ?? 0.2) + (d.vy * subDt) / Math.max(8, d.r);

        // Net damping when ball enters goal pocket
        if (d.y < bounds.top - d.r * 0.2 || d.y > bounds.bottom + d.r * 0.2) {
          const netDamp = Math.pow(0.06, subDt);
          d.vx *= netDamp;
          d.vy *= netDamp;
        }
      }
    }

    // 2. Arena Walls & Goal Pocket Boundaries
    for (const d of discs) {
      const wallRestitution = d.kind === 'ball' ? 0.83 : 0.75;

      const inGoalCorridorY =
        d.y < bounds.top + d.r * 0.15 || d.y > bounds.bottom - d.r * 0.15;
      const inGoalMouthX =
        d.x > bounds.goalLeft + postR * 0.4 && d.x < bounds.goalRight - postR * 0.4;

      if (!inGoalCorridorY || !inGoalMouthX) {
        if (d.x - d.r < bounds.left) {
          const impact = Math.abs(d.vx) / 700;
          d.x = bounds.left + d.r;
          if (d.vx < 0) {
            d.vx = -d.vx * wallRestitution;
            if (impact > 0.06) callbacks.onWallHit?.(bounds.left, d.y, impact);
          }
        } else if (d.x + d.r > bounds.right) {
          const impact = Math.abs(d.vx) / 700;
          d.x = bounds.right - d.r;
          if (d.vx > 0) {
            d.vx = -d.vx * wallRestitution;
            if (impact > 0.06) callbacks.onWallHit?.(bounds.right, d.y, impact);
          }
        }
      }

      if (d.x <= bounds.goalLeft || d.x >= bounds.goalRight) {
        if (d.y - d.r < bounds.top) {
          const impact = Math.abs(d.vy) / 700;
          d.y = bounds.top + d.r;
          if (d.vy < 0) {
            d.vy = -d.vy * wallRestitution;
            if (impact > 0.06) callbacks.onWallHit?.(d.x, bounds.top, impact);
          }
        } else if (d.y + d.r > bounds.bottom) {
          const impact = Math.abs(d.vy) / 700;
          d.y = bounds.bottom - d.r;
          if (d.vy > 0) {
            d.vy = -d.vy * wallRestitution;
            if (impact > 0.06) callbacks.onWallHit?.(d.x, bounds.bottom, impact);
          }
        }
      } else {
        const maxPocketDepth =
          d.kind === 'ball' ? bounds.goalDepth * 0.92 : bounds.goalDepth * 0.48;
        const topBack = bounds.top - maxPocketDepth + d.r * 0.45;
        const botBack = bounds.bottom + maxPocketDepth - d.r * 0.45;

        if (d.y < topBack) {
          d.y = topBack;
          if (d.vy < 0) d.vy = -d.vy * (d.kind === 'ball' ? 0.25 : 0.55);
        } else if (d.y > botBack) {
          d.y = botBack;
          if (d.vy > 0) d.vy = -d.vy * (d.kind === 'ball' ? 0.25 : 0.55);
        }

        if (d.y < bounds.top || d.y > bounds.bottom) {
          const sideNetLeft = bounds.goalLeft + postR + d.r;
          const sideNetRight = bounds.goalRight - postR - d.r;
          if (d.x < sideNetLeft) {
            d.x = sideNetLeft;
            if (d.vx < 0) d.vx = -d.vx * 0.35;
          } else if (d.x > sideNetRight) {
            d.x = sideNetRight;
            if (d.vx > 0) d.vx = -d.vx * 0.35;
          }
        }
      }

      // 3. Circular Goalpost Collisions
      for (const post of posts) {
        const dx = d.x - post.x;
        const dy = d.y - post.y;
        const dist = Math.hypot(dx, dy);
        const minDist = d.r + postR;
        if (dist < minDist && dist > 1e-5) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = minDist - dist;
          d.x += nx * overlap;
          d.y += ny * overlap;

          const relVn = d.vx * nx + d.vy * ny;
          if (relVn < 0) {
            const postRest = d.kind === 'ball' ? 0.85 : 0.76;
            const impact = Math.abs(relVn) / 680;
            d.vx -= (1 + postRest) * relVn * nx;
            d.vy -= (1 + postRest) * relVn * ny;
            if (impact > 0.08) {
              callbacks.onPostHit?.(post.x, post.y, impact, d.kind === 'ball');
            }
          }
        }
      }
    }

    // 4. Authentic Classic Elastic Disc-to-Disc Collisions (All Pucks + Ball)
    for (let i = 0; i < discs.length; i++) {
      for (let j = i + 1; j < discs.length; j++) {
        const a = discs[i];
        const b = discs[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minDist = a.r + b.r;
        const distSq = dx * dx + dy * dy;

        if (distSq < minDist * minDist) {
          const dist = Math.sqrt(distSq);
          const nx = dist > 1e-4 ? dx / dist : 1;
          const ny = dist > 1e-4 ? dy / dist : 0;
          const overlap = minDist - dist;

          const invMassA = 1 / a.mass;
          const invMassB = 1 / b.mass;
          const invMassSum = invMassA + invMassB;

          a.x -= nx * overlap * (invMassA / invMassSum);
          a.y -= ny * overlap * (invMassA / invMassSum);
          b.x += nx * overlap * (invMassB / invMassSum);
          b.y += ny * overlap * (invMassB / invMassSum);

          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const velAlongNormal = rvx * nx + rvy * ny;

          if (velAlongNormal < 0) {
            const involvesBall = a.kind === 'ball' || b.kind === 'ball';
            // Crisp elastic momentum transfer (puck-to-puck 0.90, puck-to-ball 0.87)
            const restitution = involvesBall ? 0.87 : 0.90;

            const impulseMag = (-(1 + restitution) * velAlongNormal) / invMassSum;
            const impX = impulseMag * nx;
            const impY = impulseMag * ny;

            a.vx -= impX * invMassA;
            a.vy -= impY * invMassA;
            b.vx += impX * invMassB;
            b.vy += impY * invMassB;

            const intensity = Math.abs(velAlongNormal) / 720;
            const cx = a.x + nx * a.r;
            const cy = a.y + ny * a.r;

            if (intensity > 0.04) {
              if (involvesBall) {
                const puckDisc = a.kind === 'puck' ? a : b;
                callbacks.onPuckBallHit?.(cx, cy, intensity, puckDisc.side);
              } else {
                callbacks.onPuckPuckHit?.(cx, cy, intensity);
              }
            }
          }
        }
      }
    }

    // 5. Check Goal Line Crossing for the Ball
    if (!goalTriggeredLocal) {
      const ball = discs.find((d) => d.kind === 'ball');
      if (
        ball &&
        ball.x > bounds.goalLeft + postR * 0.45 &&
        ball.x < bounds.goalRight - postR * 0.45
      ) {
        const normX = Math.max(
          0.08,
          Math.min(0.92, (ball.x - bounds.goalLeft) / bounds.goalWidth)
        );
        const speed = Math.hypot(ball.vx, ball.vy);

        if (ball.y < bounds.top - ball.r * 0.42) {
          goalTriggeredLocal = true;
          callbacks.onGoalScored?.('bottom', normX, speed);
        } else if (ball.y > bounds.bottom + ball.r * 0.42) {
          goalTriggeredLocal = true;
          callbacks.onGoalScored?.('top', normX, speed);
        }
      }
    }
  }

  // 6. Authentic Original Grass Friction & Stopping Threshold
  let anyMoving = false;
  for (const d of discs) {
    const speed = Math.hypot(d.vx, d.vy);
    if (speed > 0) {
      const viscousRate = d.kind === 'ball' ? 1.52 : 1.95;
      const linearDecel = d.kind === 'ball' ? 26 : 36;

      const dampFactor = Math.exp(-viscousRate * dt);
      const newSpeed = speed * dampFactor - linearDecel * dt;

      if (newSpeed < 6.5) {
        d.vx = 0;
        d.vy = 0;
      } else {
        const ratio = newSpeed / speed;
        d.vx *= ratio;
        d.vy *= ratio;
        anyMoving = true;
      }
    }
  }

  sanitizeDiscs(discs, bounds);
  return { anyMoving };
}
