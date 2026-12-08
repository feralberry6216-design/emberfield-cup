// Screenshot presets (?shot=cover|goal|title|fulltime). Each one poses a
// real match state — same players, ball, banner and panels the game
// itself produces — so the cover shows a live attack with the scoreboard
// and clock, and the others show the celebration, title and full-time
// stats. Nothing here draws anything; it only sets the state up.

import { placeBall } from './ball.js';
import { teamPlayers } from './players.js';

function pose(G, team, spots) {
  const mates = teamPlayers(G.players, team);
  spots.forEach((spot, i) => {
    const p = mates[i];
    p.x = spot[0];
    p.y = spot[1];
    p.vx = spot[2] || 0;
    p.vy = spot[3] || 0;
    p.face = spot[4] !== undefined ? spot[4] : team === 0 ? 0 : Math.PI;
    p.runPhase = i * 1.3;
  });
  return mates;
}

export function applyShotPreset(G, name) {
  // Posed scenes hold still for the camera; the crowd and run cycles
  // still animate off G.time, which the main loop keeps advancing.
  G.frozen = true;
  if (name === 'title') {
    G.phase = 'title';
    return;
  }
  if (name === 'cover') {
    // Late first half, Emberfield 2–1 up, Petra Sol driving at the box
    // with Owen Fenn free at the far post and the keeper set.
    G.phase = 'play';
    G.half = 1;
    G.dirs = [1, -1];
    G.score = [2, 1];
    G.clock = 38.2;
    G.stats[0] = { shots: 7, onTarget: 4, passes: 38, passDone: 31, tackles: 5, possession: 620 };
    G.stats[1] = { shots: 5, onTarget: 2, passes: 34, passDone: 26, tackles: 6, possession: 540 };
    const home = pose(G, 0, [
      [-39.5, 2], [-24, -11], [-21, 12], [6, -14, 4, 1], [12, 13, 5, -1],
      [25, 6.5, 6.5, -1.2, -0.18], [30, -7.5, 5.5, 0.6, -0.1],
    ]);
    pose(G, 1, [
      [39.2, 1.5], [31, -3.5, -3, 1, 2.8], [27, 11, -4, -1, 3.0], [15, -6, -4, 2, 2.6],
      [18, 16, -3, -2, -2.9], [-8, -9, 1, 0, 3.1], [-4, 10, 1, 0, 3.1],
    ]);
    const carrier = home[5];
    G.ball.owner = carrier;
    G.ball.lastTouch = carrier;
    G.ball.x = carrier.x + 1;
    G.ball.y = carrier.y - 0.2;
    G.controlled = carrier;
    G.shotAim = { x: 40.5, y: -2.4 };
    G.shotPassTarget = home[6];
    G.commentary = 'Petra Sol drives at the Northmere box — Fenn is free at the far post!';
    G.excitement = 0.85;
    return;
  }
  if (name === 'goal') {
    // Second half, ends changed: the winner has just gone in at the
    // left-hand goal and Emberfield pile toward the corner.
    G.phase = 'goal';
    G.phaseT = 99;
    G.half = 2;
    G.dirs = [-1, 1];
    G.score = [3, 2];
    G.clock = 81.4;
    const home = pose(G, 0, [
      [39.5, -2], [-6, -13, -3, 0], [-2, 14, -3, 0], [-20, -10, -5, -2],
      [-23, 9, -5, 2], [-33, -13, -4, -3, -2.6], [-29, -6, -5, -3, -2.4],
    ]);
    pose(G, 1, [
      [-39.6, 3.4], [-30, 2], [-27, -12], [-14, 6], [-11, -16], [8, -8], [12, 9],
    ]);
    for (const p of home) p.celebrate = 3;
    const scorer = home[5];
    G.lastScorer = scorer;
    G.goalMinute = 82;
    placeBall(G.ball, -42.6, -2.2);
    G.ball.lastTouch = scorer;
    G.banner = { title: 'GOAL!', sub: "Emberfield  3–2   ·   Petra Sol 82'", t: 3.4 };
    G.commentary = "GOAL! Petra Sol scores in the 82nd minute!";
    G.excitement = 1;
    for (let i = 0; i < 150; i++) {
      G.confetti.push({
        x: -40 + G.rng() * 26,
        y: -20 + G.rng() * 40,
        vx: (G.rng() - 0.5) * 3,
        vy: (G.rng() - 0.5) * 3,
        z: 2 + G.rng() * 7,
        vz: -1 - G.rng() * 2,
        life: 3 + G.rng() * 2,
        hue: G.rng(),
        team: 0,
        rot: G.rng() * 6.28,
      });
    }
    return;
  }
  if (name === 'fulltime') {
    G.phase = 'fulltime';
    G.half = 2;
    G.dirs = [-1, 1];
    G.score = [3, 2];
    G.clock = 90;
    G.stats[0] = { shots: 14, onTarget: 8, passes: 96, passDone: 79, tackles: 11, possession: 1500 };
    G.stats[1] = { shots: 11, onTarget: 5, passes: 88, passDone: 69, tackles: 13, possession: 1320 };
    G.banner = { title: 'Full-time', sub: 'Emberfield lift the Emberfield Cup!', t: 999 };
    G.commentary = 'Full-time. Emberfield lift the Emberfield Cup!';
    pose(G, 0, [[39.5, 0], [-14, -11], [-12, 12], [-4, -15], [-2, 15], [-18, -5], [-16, 6]]);
    pose(G, 1, [[-39.5, 0], [16, -10], [18, 11], [6, -14], [8, 14], [-6, -7], [-4, 8]]);
    placeBall(G.ball, 0, 0);
  }
}
