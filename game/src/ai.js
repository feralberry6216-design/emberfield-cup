// Team shape and decisions: formation anchors that breathe with the ball,
// support runs ahead of it, pressing and cover when defending, keeper
// positioning, and how the computer carrier dribbles, passes and shoots.

import { PITCH } from './config.js';
import { clamp, dist, angleDiff } from './util.js';
import { formationSpot, teamPlayers } from './players.js';

export function attackDir(G, team) {
  return G.dirs[team];
}

export function goalX(G, team) {
  // The goal this team attacks.
  return (PITCH.length / 2) * G.dirs[team];
}

export function ownGoalX(G, team) {
  return -(PITCH.length / 2) * G.dirs[team];
}

// A player's home anchor, shifted toward the ball so the whole side
// squeezes up in attack and drops in defence.
export function anchorTarget(G, p) {
  const spot = formationSpot(p, G.dirs[p.team]);
  const ball = G.ball;
  const pull = p.isKeeper ? 0 : p.role === 'DF' ? 0.34 : p.role === 'MF' ? 0.42 : 0.36;
  let x = spot.x + (ball.x - spot.x) * pull * 0.55;
  let y = spot.y + (ball.y - spot.y) * 0.3;
  // Never drift offside-ish beyond the last line by much; stay playable.
  x = clamp(x, -PITCH.length / 2 + 2, PITCH.length / 2 - 2);
  y = clamp(y, -PITCH.width / 2 + 2, PITCH.width / 2 - 2);
  return { x, y };
}

// Where an off-the-ball player wants to be this tick.
export function offBallTarget(G, p) {
  const ball = G.ball;
  const owner = ball.owner;
  const dir = G.dirs[p.team];
  const anchor = anchorTarget(G, p);

  if (p.isKeeper) return keeperTarget(G, p);

  // The intended receiver runs onto the pass.
  if (!owner && ball.receiver === p) {
    return { x: ball.x + ball.vx * 0.22, y: ball.y + ball.vy * 0.22, urgency: 1, sprint: true };
  }
  // A loose ball: the nearest of each side hunts it, the rest hold shape.
  if (!owner && ball.looseFor > 0.12) {
    const mates = teamPlayers(G.players, p.team).filter((q) => !q.isKeeper);
    mates.sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
    if (mates[0] === p && dist(p.x, p.y, ball.x, ball.y) < 16) {
      return { x: ball.x + ball.vx * 0.18, y: ball.y + ball.vy * 0.18, urgency: 1, sprint: true };
    }
    if (mates[1] === p && dist(p.x, p.y, ball.x, ball.y) < 11) {
      return { x: ball.x - dir * 4, y: ball.y, urgency: 0.8, sprint: false };
    }
    return { ...anchor, urgency: 0.62, sprint: false };
  }

  if (owner && owner.team === p.team) {
    // In possession: forwards stretch beyond the ball, midfielders offer
    // an angle, defenders keep a safe outlet behind it.
    let { x, y } = anchor;
    if (p.role === 'FW') {
      x = Math.max(dir > 0 ? x : -x, dir > 0 ? ball.x + 7 : -(ball.x - 7)) * dir;
      x = clamp(x, -PITCH.length / 2 + 3, PITCH.length / 2 - 3);
      y = anchor.y * 1.12;
    } else if (p.role === 'MF') {
      x += dir * 3.5;
      y = anchor.y + (p.index === 3 ? -3 : 3);
    } else if (p.role === 'DF') {
      x = anchor.x - dir * 2;
    }
    // Keep a passing lane: step away from the nearest marker.
    const marker = nearestOpponent(G, p);
    if (marker && dist(p.x, p.y, marker.x, marker.y) < 3.4) {
      y += (p.y < marker.y ? -3.2 : 3.2);
    }
    return { x, y: clamp(y, -PITCH.width / 2 + 2.5, PITCH.width / 2 - 2.5), urgency: 0.78, sprint: p.role === 'FW' };
  }

  if (owner && owner.team !== p.team) {
    // Defending: the closest presses the carrier, the next screens the
    // lane to goal, everyone else goal-side of their anchor.
    const mates = teamPlayers(G.players, p.team).filter((q) => !q.isKeeper);
    mates.sort((a, b) => dist(a.x, a.y, owner.x, owner.y) - dist(b.x, b.y, owner.x, owner.y));
    const pressReach = p.team === 1 ? 26 * G.difficulty.press : 24;
    if (mates[0] === p && dist(p.x, p.y, owner.x, owner.y) < pressReach) {
      // Jockey goal-side rather than diving in from behind.
      const gx = ownGoalX(G, p.team);
      const side = Math.sign(gx - owner.x) || -dir;
      return {
        x: owner.x + side * 1.5,
        y: owner.y + clamp(p.y - owner.y, -1.4, 1.4),
        urgency: 1,
        sprint: dist(p.x, p.y, owner.x, owner.y) > 5,
        press: true,
      };
    }
    if (mates[1] === p) {
      const gx = ownGoalX(G, p.team);
      return {
        x: owner.x + (gx - owner.x) * 0.24,
        y: owner.y + (0 - owner.y) * 0.24,
        urgency: 0.9,
        sprint: false,
      };
    }
    return {
      x: anchor.x - dir * 2.5,
      y: anchor.y * 0.86,
      urgency: 0.72,
      sprint: false,
    };
  }

  return { ...anchor, urgency: 0.6, sprint: false };
}

export function nearestOpponent(G, p) {
  let best = null;
  let bestD = Infinity;
  for (const q of G.players) {
    if (q.team === p.team) continue;
    const d = dist(p.x, p.y, q.x, q.y);
    if (d < bestD) {
      bestD = d;
      best = q;
    }
  }
  return best;
}

// Keeper: on an arc in front of goal, tracking the ball's angle, rushing
// a loose ball that rolls into the box, retreating as play goes away.
export function keeperTarget(G, p) {
  const gx = ownGoalX(G, p.team);
  const dir = G.dirs[p.team];
  const ball = G.ball;
  const ballDist = dist(ball.x, ball.y, gx, 0);
  const looseClose =
    !ball.owner && Math.abs(ball.x - gx) < PITCH.boxDepth && Math.abs(ball.y) < PITCH.boxHalf;
  if (looseClose && ballDist < 13) {
    return { x: ball.x, y: ball.y, urgency: 1, sprint: true, rush: true };
  }
  const advance = clamp(6.5 - ballDist * 0.09, 1.6, 5.2);
  const angle = Math.atan2(ball.y - 0, ball.x - gx);
  const x = gx + dir * advance * Math.max(0.35, Math.cos(angle) * dir);
  const y = clamp(ball.y * (advance / Math.max(6, ballDist)) * 1.05, -PITCH.goalHalf - 0.6, PITCH.goalHalf + 0.6);
  return { x, y, urgency: 0.9, sprint: false };
}

// Score every teammate as a pass option from the passer's point of view:
// alignment with the aim, openness, forward progress, sane distance.
export function rankPassOptions(G, passer, aimAngle) {
  const dir = G.dirs[passer.team];
  const options = [];
  for (const mate of teamPlayers(G.players, passer.team)) {
    if (mate === passer) continue;
    const d = dist(passer.x, passer.y, mate.x, mate.y);
    const ang = Math.atan2(mate.y - passer.y, mate.x - passer.x);
    const align = Math.cos(angleDiff(aimAngle, ang)); // 1 = dead ahead
    const marker = nearestOpponent(G, mate);
    const open = marker ? clamp(dist(mate.x, mate.y, marker.x, marker.y) / 7, 0, 1) : 1;
    const progress = ((mate.x - passer.x) * dir) / PITCH.length;
    let score = align * 2.4 + open * 0.9 + progress * 1.1;
    if (d < 4) score -= 0.8;
    if (d > 34) score -= (d - 34) * 0.05;
    if (mate.isKeeper) score -= 1.6;
    options.push({ mate, score, distance: d, angle: ang });
  }
  options.sort((a, b) => b.score - a.score);
  return options;
}

// The computer carrier's brain, re-thought a few times a second. Returns
// a steering target plus an action the match executes: pass/shoot/null.
export function carrierPlan(G, p, dt) {
  p.think -= dt;
  if (p.plan && p.think > 0) return p.plan;
  p.think = G.difficulty.think * (0.75 + G.rng() * 0.6);
  const dir = G.dirs[p.team];
  const gx = goalX(G, p.team);
  const distGoal = dist(p.x, p.y, gx, 0);
  const marker = nearestOpponent(G, p);
  const markerDist = marker ? dist(p.x, p.y, marker.x, marker.y) : 99;
  const aimAngle = Math.atan2(0 - p.y, gx - p.x);
  const options = rankPassOptions(G, p, aimAngle);
  const best = options[0];

  let plan = { action: null, sprint: false, x: gx, y: clamp(p.y * 0.55, -9, 9) };

  if (distGoal < 19 && Math.abs(p.y) < 15) {
    plan = { action: 'shoot', sprint: false, x: gx, y: p.y };
  } else if (markerDist < 3.6 && best && best.score > 0.4 && G.rng() < 0.82) {
    plan = { action: 'pass', mate: best.mate, sprint: false, x: p.x, y: p.y };
  } else if (distGoal > 30 && best && best.score > 1.55 && G.rng() < 0.5) {
    plan = { action: 'pass', mate: best.mate, sprint: false, x: p.x, y: p.y };
  } else {
    // Dribble: veer away from the marker, toward the goal mouth.
    let tx = gx;
    let ty = clamp(p.y * 0.5, -10, 10);
    if (marker && markerDist < 6) {
      ty += (p.y < marker.y ? -7 : 7);
      tx = p.x + dir * 9;
    }
    plan = { action: null, sprint: markerDist > 5.5, x: tx, y: clamp(ty, -22, 22) };
  }
  p.plan = plan;
  return plan;
}
