import { Difficulty, Disc, PlayerSide } from '../types/game';
import { stepPhysics } from './physics';

export interface FieldBounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
  goalLeft: number;
  goalRight: number;
  goalWidth: number;
  goalDepth: number;
}

export interface AIShotDecision {
  puckId: string;
  vx: number;
  vy: number;
}

interface SimResult {
  endDiscs: Disc[];
  scoredBy: PlayerSide | null;
  touchedBall: boolean;
  stepsUsed: number;
}

function cloneDiscs(discs: Disc[]): Disc[] {
  return discs.map((d) => ({ ...d }));
}

function distPointToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq < 1e-6) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
  const cx = ax + t * abx;
  const cy = ay + t * aby;
  return Math.hypot(px - cx, py - cy);
}

function countBlockersOnSegment(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  corridorRadius: number,
  discs: Disc[],
  ignoreIds: Set<string>
): number {
  let blockers = 0;
  for (const d of discs) {
    if (ignoreIds.has(d.id)) continue;
    const dist = distPointToSegment(d.x, d.y, ax, ay, bx, by);
    if (dist < d.r + corridorRadius * 0.88) {
      blockers++;
    }
  }
  return blockers;
}

function simulatePlayOutcome(
  sourceDiscs: Disc[],
  bounds: FieldBounds,
  puckId: string,
  vx: number,
  vy: number,
  maxSteps = 74
): SimResult {
  const simDiscs = cloneDiscs(sourceDiscs);
  const shooter = simDiscs.find((d) => d.id === puckId);
  if (!shooter) {
    return {
      endDiscs: simDiscs,
      scoredBy: null,
      touchedBall: false,
      stepsUsed: 0,
    };
  }

  shooter.vx = vx;
  shooter.vy = vy;

  let scoredBy: PlayerSide | null = null;
  let touchedBall = false;
  let stepsUsed = 0;
  const simDt = 0.025;

  for (let s = 0; s < maxSteps; s++) {
    stepsUsed = s + 1;
    const { anyMoving } = stepPhysics(
      simDiscs,
      bounds,
      simDt,
      scoredBy !== null,
      {
        onPuckBallHit: (_x, _y, _i, hitterSide) => {
          if (hitterSide === 'top') touchedBall = true;
        },
        onGoalScored: (who) => {
          if (!scoredBy) scoredBy = who;
        },
      }
    );

    if (scoredBy !== null) break;
    if (!anyMoving && s > 2) break;
  }

  return {
    endDiscs: simDiscs,
    scoredBy,
    touchedBall,
    stepsUsed,
  };
}

export function computeAIShot(
  discs: Disc[],
  bounds: FieldBounds,
  difficulty: Difficulty,
  maxShotSpeed: number
): AIShotDecision | null {
  const aiPucks = discs.filter((d) => d.kind === 'puck' && d.side === 'top');
  const playerPucks = discs.filter((d) => d.kind === 'puck' && d.side === 'bottom');
  const startBall = discs.find((d) => d.kind === 'ball');
  if (!startBall || aiPucks.length === 0) return null;

  const goalCenterX = (bounds.goalLeft + bounds.goalRight) / 2;

  // Identify AI goalkeeper (closest puck to top goal mouth)
  let gkPuck = aiPucks[0];
  let minGkDist = Infinity;
  for (const p of aiPucks) {
    const d = Math.hypot(p.x - goalCenterX, p.y - bounds.top);
    if (d < minGkDist) {
      minGkDist = d;
      gkPuck = p;
    }
  }

  interface RawAction {
    puck: Disc;
    vx: number;
    vy: number;
    heuristicPrior: number;
    isPositioning?: boolean;
  }

  const rawActions: RawAction[] = [];

  const addBallStrikeCandidate = (
    puck: Disc,
    tx: number,
    ty: number,
    powerRatio: number,
    prior: number
  ) => {
    const b2tX = tx - startBall.x;
    const b2tY = ty - startBall.y;
    const b2tDist = Math.hypot(b2tX, b2tY);
    if (b2tDist < 2) return;
    const ux = b2tX / b2tDist;
    const uy = b2tY / b2tDist;

    const contactDist = startBall.r + puck.r * 0.96;
    const ghostX = startBall.x - ux * contactDist;
    const ghostY = startBall.y - uy * contactDist;

    if (
      ghostX < bounds.left + puck.r * 0.52 ||
      ghostX > bounds.right - puck.r * 0.52 ||
      ghostY < bounds.top - puck.r * 0.15 ||
      ghostY > bounds.bottom - puck.r * 0.52
    ) {
      return;
    }

    const p2gX = ghostX - puck.x;
    const p2gY = ghostY - puck.y;
    const p2gDist = Math.hypot(p2gX, p2gY);
    if (p2gDist < 1) return;

    const dirX = p2gX / p2gDist;
    const dirY = p2gY / p2gDist;
    const alignment = dirX * ux + dirY * uy;
    if (alignment < 0.18) return;

    // Penalize pulling GK far out of the box unless ball is right in front of top goal
    const gkPenalty =
      puck.id === gkPuck.id && startBall.y > bounds.top + bounds.height * 0.25 ? 38 : 0;

    const spd = maxShotSpeed * Math.min(1, Math.max(0.26, powerRatio));
    rawActions.push({
      puck,
      vx: dirX * spd,
      vy: dirY * spd,
      heuristicPrior: prior + alignment * 28 - (p2gDist / bounds.height) * 22 - gkPenalty,
    });
  };

  // 1) Clinical Direct Goal Snipes (7 spots across goal mouth + 2 power levels)
  const goalRatios =
    difficulty === 'easy'
      ? [0.28, 0.5, 0.72]
      : [0.16, 0.28, 0.4, 0.5, 0.6, 0.72, 0.84];
  for (const r of goalRatios) {
    const gx = bounds.goalLeft + bounds.goalWidth * r;
    const gy = bounds.bottom + startBall.r * 1.4;
    for (const puck of aiPucks) {
      addBallStrikeCandidate(puck, gx, gy, 0.98, 98);
      if (difficulty !== 'easy') {
        addBallStrikeCandidate(puck, gx, gy, 0.76, 88);
      }
    }
  }

  // 2) 1-Cushion Wall Bank Shots (Left & Right walls into goal)
  if (difficulty !== 'easy') {
    const mirrorTargets = [
      { x: bounds.left * 2 - goalCenterX, y: bounds.bottom + startBall.r },
      { x: bounds.right * 2 - goalCenterX, y: bounds.bottom + startBall.r },
      {
        x: bounds.left * 2 - (bounds.goalLeft + bounds.goalWidth * 0.28),
        y: bounds.bottom + startBall.r,
      },
      {
        x: bounds.right * 2 - (bounds.goalLeft + bounds.goalWidth * 0.72),
        y: bounds.bottom + startBall.r,
      },
    ];
    for (const mt of mirrorTargets) {
      for (const puck of aiPucks) {
        addBallStrikeCandidate(puck, mt.x, mt.y, 0.97, 82);
      }
    }
  }

  // 3) Billiard Combo Shots (AI Puck A -> AI Puck B -> Ball)
  if (difficulty !== 'easy') {
    for (const striker of aiPucks) {
      for (const relay of aiPucks) {
        if (striker.id === relay.id || striker.id === gkPuck.id) continue;
        const r2bX = startBall.x - relay.x;
        const r2bY = startBall.y - relay.y;
        const r2bDist = Math.hypot(r2bX, r2bY);
        if (r2bDist > bounds.height * 0.36 || r2bDist < 2) continue;

        const ux = r2bX / r2bDist;
        const uy = r2bY / r2bDist;
        const ghostRelayX = relay.x - ux * (striker.r + relay.r * 0.96);
        const ghostRelayY = relay.y - uy * (striker.r + relay.r * 0.96);

        const s2gX = ghostRelayX - striker.x;
        const s2gY = ghostRelayY - striker.y;
        const s2gDist = Math.hypot(s2gX, s2gY);
        if (s2gDist < 2 || s2gDist > bounds.height * 0.44) continue;

        const dirX = s2gX / s2gDist;
        const dirY = s2gY / s2gDist;
        if (dirX * ux + dirY * uy < 0.42) continue;

        rawActions.push({
          puck: striker,
          vx: dirX * maxShotSpeed * 0.96,
          vy: dirY * maxShotSpeed * 0.96,
          heuristicPrior: 78,
        });
      }
    }
  }

  // 4) Downfield Clearances & Attacking Setups (into dangerous attacking zone)
  const attackSetupSpots = [
    { x: bounds.left + bounds.width * 0.24, y: bounds.top + bounds.height * 0.78 },
    { x: bounds.left + bounds.width * 0.5, y: bounds.top + bounds.height * 0.84 },
    { x: bounds.left + bounds.width * 0.76, y: bounds.top + bounds.height * 0.78 },
  ];
  for (const spot of attackSetupSpots) {
    for (const puck of aiPucks) {
      if (spot.y > startBall.y + 12) {
        addBallStrikeCandidate(puck, spot.x, spot.y, 0.86, 66);
      }
    }
  }

  // 5) Tactical Disruptive Body-Check: Knock away an opponent puck lined up right behind the ball!
  if (difficulty === 'pro') {
    for (const threat of playerPucks) {
      const dThreat = Math.hypot(threat.x - startBall.x, threat.y - startBall.y);
      if (dThreat < threat.r * 2.4 && threat.y > startBall.y) {
        for (const puck of aiPucks) {
          if (puck.id === gkPuck.id) continue;
          const dx = threat.x - puck.x;
          const dy = threat.y - puck.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 2 && dist < bounds.height * 0.48) {
            rawActions.push({
              puck,
              vx: (dx / dist) * maxShotSpeed * 0.88,
              vy: (dy / dist) * maxShotSpeed * 0.88,
              heuristicPrior: 62,
              isPositioning: true,
            });
          }
        }
      }
    }
  }

  // 6) Smart Goalkeeper / Shot-Line Blocking Positioning
  const guardX = goalCenterX + (startBall.x - goalCenterX) * 0.38;
  const guardY = Math.max(
    bounds.top + gkPuck.r * 1.65,
    Math.min(bounds.top + bounds.height * 0.24, (bounds.top + startBall.y) * 0.48)
  );
  for (const puck of aiPucks) {
    if (
      puck.id === gkPuck.id &&
      Math.hypot(puck.x - goalCenterX, puck.y - bounds.top) < puck.r * 2.2
    ) {
      continue;
    }
    const dx = guardX - puck.x;
    const dy = guardY - puck.y;
    const dist = Math.hypot(dx, dy);
    if (dist > puck.r * 1.1) {
      const spd = Math.min(maxShotSpeed * 0.68, Math.max(210, dist * 2.25));
      rawActions.push({
        puck,
        vx: (dx / dist) * spd,
        vy: (dy / dist) * spd,
        heuristicPrior: 44,
        isPositioning: true,
      });
    }
  }

  // 7) Safe Downward Nudge Fallback
  for (const puck of aiPucks) {
    if (puck.y < startBall.y - puck.r * 0.3) {
      const dx = startBall.x - puck.x;
      const dy = startBall.y - puck.y;
      const dist = Math.hypot(dx, dy) || 1;
      rawActions.push({
        puck,
        vx: (dx / dist) * maxShotSpeed * 0.82,
        vy: (dy / dist) * maxShotSpeed * 0.82,
        heuristicPrior: 48,
      });
    }
  }

  rawActions.sort((a, b) => b.heuristicPrior - a.heuristicPrior);
  const maxSimCount = difficulty === 'easy' ? 16 : difficulty === 'medium' ? 36 : 56;
  const toSimulate = rawActions.slice(0, maxSimCount);

  interface EvaluatedAction extends RawAction {
    finalScore: number;
  }

  const evaluated: EvaluatedAction[] = [];
  const ballDangerouslyNearTop = startBall.y < bounds.top + bounds.height * 0.34;

  for (const act of toSimulate) {
    const sim = simulatePlayOutcome(discs, bounds, act.puck.id, act.vx, act.vy);

    if (sim.scoredBy === 'bottom') {
      // NEVER score an own-goal!
      evaluated.push({ ...act, finalScore: -60000 });
      continue;
    }

    if (sim.scoredBy === 'top') {
      // LETHAL GOAL!
      evaluated.push({ ...act, finalScore: 15000 - sim.stepsUsed * 8 + act.heuristicPrior });
      continue;
    }

    const endBall = sim.endDiscs.find((d) => d.kind === 'ball')!;
    const endAiPucks = sim.endDiscs.filter((d) => d.kind === 'puck' && d.side === 'top');
    const endPlayerPucks = sim.endDiscs.filter((d) => d.kind === 'puck' && d.side === 'bottom');

    let score = act.heuristicPrior * 0.4;

    // Danger near AI's own top goal
    const endDistToOwnGoal = Math.hypot(endBall.x - goalCenterX, endBall.y - bounds.top);
    if (
      endBall.y < bounds.top + endBall.r * 2.6 &&
      endBall.x > bounds.goalLeft - 24 &&
      endBall.x < bounds.goalRight + 24
    ) {
      score -= 4800;
    } else if (endDistToOwnGoal < bounds.width * 0.35) {
      score -= (1 - endDistToOwnGoal / (bounds.width * 0.35)) * 440;
    }

    // Ball progression toward player's bottom goal
    const deltaY = endBall.y - startBall.y;
    score += (deltaY / bounds.height) * (ballDangerouslyNearTop ? 400 : 250);

    const distToOppGoal = Math.hypot(endBall.x - goalCenterX, endBall.y - bounds.bottom);
    score += Math.max(0, 1 - distToOppGoal / bounds.height) * 185;

    if (!act.isPositioning && !sim.touchedBall) {
      score -= 230;
    }

    // Reward keeping at least one defender guarding top goal corridor
    let closestEndGkDist = Infinity;
    for (const p of endAiPucks) {
      const d = Math.hypot(p.x - goalCenterX, p.y - bounds.top);
      if (d < closestEndGkDist) closestEndGkDist = d;
    }
    if (
      closestEndGkDist > bounds.goalWidth * 0.68 &&
      endBall.y < bounds.top + bounds.height * 0.72
    ) {
      score -= 340;
    }

    // Penalize leaving human player a wide-open direct shot on AI's top goal!
    for (const opp of endPlayerPucks) {
      const oppDistToBall = Math.hypot(opp.x - endBall.x, opp.y - endBall.y);
      if (oppDistToBall < opp.r * 2.5 && opp.y > endBall.y) {
        const blockersBack = countBlockersOnSegment(
          endBall.x,
          endBall.y,
          goalCenterX,
          bounds.top,
          endBall.r,
          sim.endDiscs,
          new Set([endBall.id, opp.id])
        );
        if (blockersBack === 0) {
          score -= 320;
        }
      }
    }

    evaluated.push({ ...act, finalScore: score });
  }

  if (evaluated.length === 0) {
    return {
      puckId: aiPucks[0].id,
      vx: 0,
      vy: 180,
    };
  }

  evaluated.sort((a, b) => b.finalScore - a.finalScore);

  let chosen = evaluated[0];
  if (difficulty === 'easy' && evaluated.length > 2) {
    const nonOwnGoal = evaluated.filter((e) => e.finalScore > -1000);
    const pool = nonOwnGoal.slice(0, Math.min(4, nonOwnGoal.length));
    chosen = pool[Math.floor(Math.random() * pool.length)] || evaluated[0];
  } else if (
    difficulty === 'medium' &&
    evaluated.length > 1 &&
    chosen.finalScore < 10000 &&
    Math.random() < 0.16
  ) {
    if (evaluated[1].finalScore > -500) {
      chosen = evaluated[1];
    }
  }

  const jitterMax = difficulty === 'easy' ? 0.085 : difficulty === 'medium' ? 0.022 : 0.002;
  const baseSpeed = Math.hypot(chosen.vx, chosen.vy);
  const baseAngle = Math.atan2(chosen.vy, chosen.vx);
  const jitter = (Math.random() * 2 - 1) * jitterMax;
  const finalAngle = baseAngle + jitter;

  const finalVx = Math.cos(finalAngle) * baseSpeed;
  const finalVy = Math.sin(finalAngle) * baseSpeed;

  if (Math.abs(jitter) > 0.008) {
    const verify = simulatePlayOutcome(discs, bounds, chosen.puck.id, finalVx, finalVy, 55);
    if (verify.scoredBy === 'bottom') {
      return {
        puckId: chosen.puck.id,
        vx: chosen.vx,
        vy: chosen.vy,
      };
    }
  }

  return {
    puckId: chosen.puck.id,
    vx: finalVx,
    vy: finalVy,
  };
}

/**
 * Optional Aim Sightline Preview (OFF by default for authentic challenging skill-based play!)
 */
export function computePlatoAimCollision(
  discs: Disc[],
  shooter: Disc,
  shotDirX: number,
  shotDirY: number,
  maxRayDist: number
): {
  hitDisc: Disc;
  ghostX: number;
  ghostY: number;
  deflectDirX: number;
  deflectDirY: number;
} | null {
  let closestT = Infinity;
  let hitDisc: Disc | null = null;

  for (const d of discs) {
    if (d.id === shooter.id) continue;
    const fx = shooter.x - d.x;
    const fy = shooter.y - d.y;
    const combinedR = shooter.r + d.r;

    const b = 2 * (fx * shotDirX + fy * shotDirY);
    const c = fx * fx + fy * fy - combinedR * combinedR;
    const disc = b * b - 4 * c;
    if (disc < 0) continue;

    const sqrtDisc = Math.sqrt(disc);
    const t = (-b - sqrtDisc) / 2;
    if (t >= 0 && t <= maxRayDist && t < closestT) {
      closestT = t;
      hitDisc = d;
    }
  }

  if (!hitDisc || !isFinite(closestT)) return null;

  const ghostX = shooter.x + shotDirX * closestT;
  const ghostY = shooter.y + shotDirY * closestT;
  const nx = hitDisc.x - ghostX;
  const ny = hitDisc.y - ghostY;
  const nLen = Math.hypot(nx, ny) || 1;

  return {
    hitDisc,
    ghostX,
    ghostY,
    deflectDirX: nx / nLen,
    deflectDirY: ny / nLen,
  };
}
