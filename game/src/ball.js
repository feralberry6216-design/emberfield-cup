// Ball flight: ground friction, lofted shots that rise and drop, spin
// curl, post rebounds, and the goal / out-of-bounds calls the match
// turns into goals, throw-ins, corners and goal kicks.

import { PITCH, BALL_RADIUS } from './config.js';
import { clamp } from './util.js';

export function createBall() {
  return {
    x: 0,
    y: 0,
    z: 0, // height above the turf, metres
    vx: 0,
    vy: 0,
    vz: 0,
    spin: 0, // curl: sideways acceleration while airborne
    owner: null, // player dribbling it, or null when loose
    lastTouch: null, // player who touched it last
    shotBy: null, // player whose shot is in flight, for scorer credit
    receiver: null, // intended receiver of a pass
    looseFor: 0, // seconds since it became loose
    trail: [], // recent positions for the speed streak
  };
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

export function placeBall(ball, x, y) {
  ball.x = x;
  ball.y = y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.spin = 0;
  ball.owner = null;
  ball.shotBy = null;
  ball.receiver = null;
  ball.trail.length = 0;
}

// Strike the ball from a player's feet. power is a speed in m/s, loft the
// upward speed, curl bends a shot around a keeper.
export function strikeBall(ball, player, angle, power, loft, curl) {
  ball.owner = null;
  ball.lastTouch = player;
  ball.receiver = null;
  ball.x = player.x + Math.cos(angle) * 0.75;
  ball.y = player.y + Math.sin(angle) * 0.75;
  ball.z = Math.max(ball.z, 0.12);
  ball.vx = Math.cos(angle) * power;
  ball.vy = Math.sin(angle) * power;
  ball.vz = loft || 0;
  ball.spin = curl || 0;
  ball.looseFor = 0;
  player.kickAnim = 0.28;
}

// Advance a loose ball one tick. Returns an event string when something
// the match must referee happens: 'goal-left' | 'goal-right' | 'post' |
// 'out-side' | 'out-end-left' | 'out-end-right' | null. The ball is left
// where the event happened so celebrations and restarts read naturally.
export function stepBall(ball, dt) {
  if (ball.owner) return null;
  ball.looseFor += dt;

  // Curl only bites in the air.
  if (ball.z > 0.05 && ball.spin !== 0) {
    const sp = ballSpeed(ball) || 1;
    ball.vx += (-ball.vy / sp) * ball.spin * dt;
    ball.vy += (ball.vx / sp) * ball.spin * dt;
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  if (ball.z > 0 || ball.vz > 0) {
    ball.vz -= 17 * dt; // a touch floatier than earth, reads better
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      if (Math.abs(ball.vz) > 2.4) {
        ball.vz = -ball.vz * 0.42;
        ball.vx *= 0.86;
        ball.vy *= 0.86;
        ball.spin *= 0.4;
        return 'bounce';
      }
      ball.vz = 0;
    }
    ball.vx *= 1 - 0.12 * dt;
    ball.vy *= 1 - 0.12 * dt;
  } else {
    // Rolling friction: firm passes travel, then die near the receiver.
    const sp = ballSpeed(ball);
    if (sp > 0) {
      const next = Math.max(0, sp - (3.4 + sp * 0.34) * dt);
      ball.vx *= next / sp;
      ball.vy *= next / sp;
    }
  }

  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 9) ball.trail.shift();

  const halfL = PITCH.length / 2;
  const halfW = PITCH.width / 2;

  // Posts: four circles the ball can clang off.
  for (const gx of [-halfL, halfL]) {
    for (const gy of [-PITCH.goalHalf, PITCH.goalHalf]) {
      const dx = ball.x - gx;
      const dy = ball.y - gy;
      const d = Math.hypot(dx, dy);
      const minD = BALL_RADIUS + 0.14;
      if (d < minD && d > 0.0001 && ball.z < 2.5) {
        const nx = dx / d;
        const ny = dy / d;
        ball.x = gx + nx * minD;
        ball.y = gy + ny * minD;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx = (ball.vx - 2 * dot * nx) * 0.68;
          ball.vy = (ball.vy - 2 * dot * ny) * 0.68;
          ball.spin = 0;
          ball.shotBy = null;
          return 'post';
        }
      }
    }
  }

  // Goal: wholly over the line, inside the posts, under the bar.
  if (Math.abs(ball.y) < PITCH.goalHalf && ball.z < 2.44) {
    if (ball.x > halfL + BALL_RADIUS) return 'goal-right';
    if (ball.x < -halfL - BALL_RADIUS) return 'goal-left';
  }
  // Inside the net: let it settle against the back of the goal.
  if (Math.abs(ball.y) < PITCH.goalHalf + 0.4 && Math.abs(ball.x) > halfL) {
    ball.x = clamp(ball.x, -halfL - PITCH.goalDepth + 0.4, halfL + PITCH.goalDepth - 0.4);
    ball.vx *= 0.55;
    ball.vy *= 0.7;
  }

  if (Math.abs(ball.y) > halfW + BALL_RADIUS) return 'out-side';
  if (ball.x > halfL + BALL_RADIUS) return 'out-end-right';
  if (ball.x < -halfL - BALL_RADIUS) return 'out-end-left';
  return null;
}

// Where a dribbling owner's ball sits: just ahead of the boots, pushed
// further out at sprint so a tackle can nick it.
export function dribbleSpot(player, sprinting) {
  const lead = sprinting ? 1.25 : 0.82;
  return {
    x: player.x + Math.cos(player.face) * lead,
    y: player.y + Math.sin(player.face) * lead,
  };
}
