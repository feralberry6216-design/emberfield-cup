// Player bodies: creation from the formation sheet, steering toward a
// target with acceleration, sprinting on a stamina budget, and the little
// run-cycle state the renderer turns into legs and bobbing.

import { TEAMS, FORMATION, PITCH } from './config.js';
import { clamp, dist } from './util.js';

export function createPlayers() {
  const players = [];
  for (const team of TEAMS) {
    team.players.forEach((info, i) => {
      players.push({
        team: team.id,
        index: i,
        name: info.name,
        role: info.role,
        num: info.num,
        isKeeper: info.role === 'GK',
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        face: team.id === 0 ? 0 : Math.PI,
        stamina: 1,
        sprinting: false,
        runPhase: Math.random() * 6,
        kickAnim: 0, // seconds left of the leg-swing after a kick
        dive: 0, // keeper dive stretch 0..1, decays
        diveDirY: 0,
        stumble: 0, // beaten by a tackle: slow for a moment
        tackleCd: 0,
        think: 0, // AI decision timer
        targetX: 0,
        targetY: 0,
        homeX: 0,
        homeY: 0,
        celebrate: 0,
      });
    });
  }
  return players;
}

// dir is +1 when the team attacks the +x goal this half, -1 otherwise.
export function formationSpot(player, dir) {
  const f = FORMATION[player.index];
  return {
    x: f.x * dir * (PITCH.length / 2),
    y: f.y * (PITCH.width / 2) * (dir > 0 ? 1 : -1),
  };
}

export function placeAtFormation(players, dirs) {
  for (const p of players) {
    const spot = formationSpot(p, dirs[p.team]);
    p.x = spot.x;
    p.y = spot.y;
    p.homeX = spot.x;
    p.homeY = spot.y;
    p.targetX = spot.x;
    p.targetY = spot.y;
    p.vx = 0;
    p.vy = 0;
    p.face = dirs[p.team] > 0 ? 0 : Math.PI;
    p.dive = 0;
    p.stumble = 0;
    p.celebrate = 0;
  }
}

const BASE_SPEED = 8.6; // metres per second at a jog-run
const SPRINT_SPEED = 11.4;

// Steer a player toward (tx, ty). urgency 0..1 scales the top speed;
// wantSprint only bites with stamina in the tank and ground to cover.
export function steerPlayer(p, tx, ty, dt, urgency, wantSprint, speedScale) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  const canSprint = wantSprint && p.stamina > 0.04 && d > 2.2;
  p.sprinting = canSprint;
  let top = (canSprint ? SPRINT_SPEED : BASE_SPEED) * (0.45 + 0.55 * urgency);
  top *= speedScale || 1;
  if (p.stumble > 0) top *= 0.42;
  if (p.isKeeper && p.dive > 0.25) top *= 0.25;

  // Arrive: ease off inside the last two metres so players settle.
  const arrive = clamp(d / 2.0, 0, 1);
  const wantVx = d > 0.05 ? (dx / d) * top * arrive : 0;
  const wantVy = d > 0.05 ? (dy / d) * top * arrive : 0;
  const accel = 26 * dt;
  p.vx += clamp(wantVx - p.vx, -accel, accel);
  p.vy += clamp(wantVy - p.vy, -accel, accel);

  p.x += p.vx * dt;
  p.y += p.vy * dt;
  // Keep everyone on the apron around the pitch.
  p.x = clamp(p.x, -PITCH.length / 2 - 3.4, PITCH.length / 2 + 3.4);
  p.y = clamp(p.y, -PITCH.width / 2 - 2.6, PITCH.width / 2 + 2.6);

  const speed = Math.hypot(p.vx, p.vy);
  if (speed > 0.6) {
    const want = Math.atan2(p.vy, p.vx);
    let diff = want - p.face;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    p.face += clamp(diff, -11 * dt, 11 * dt);
  }
  p.runPhase += speed * dt * 1.55;

  if (canSprint && speed > BASE_SPEED * 0.92) {
    p.stamina = clamp(p.stamina - dt * 0.16, 0, 1);
  } else {
    p.stamina = clamp(p.stamina + dt * (speed < 3 ? 0.075 : 0.035), 0, 1);
  }
  return d;
}

export function tickPlayerTimers(p, dt) {
  p.kickAnim = Math.max(0, p.kickAnim - dt);
  p.dive = Math.max(0, p.dive - dt * 1.7);
  p.stumble = Math.max(0, p.stumble - dt);
  p.tackleCd = Math.max(0, p.tackleCd - dt);
  p.celebrate = Math.max(0, p.celebrate - dt);
}

export function nearestOfTeam(players, team, x, y, skipKeeper) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p.team !== team) continue;
    if (skipKeeper && p.isKeeper) continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

export function teamPlayers(players, team) {
  return players.filter((p) => p.team === team);
}
