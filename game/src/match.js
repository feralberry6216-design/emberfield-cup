// The match itself: phases (title, kick-off, play, goal, half-time,
// full-time, set pieces), the clock, possession, passing, through balls,
// charged shooting, tackling, keeper saves and the referee calls that
// turn a dead ball into a throw-in, corner or goal kick.

import { PITCH, TEAMS, DIFFICULTY, HALF_SECONDS } from './config.js';
import { clamp, dist, makeRng } from './util.js';
import { createPlayers, placeAtFormation, steerPlayer, tickPlayerTimers, teamPlayers } from './players.js';
import { createBall, placeBall, strikeBall, stepBall, ballSpeed, dribbleSpot } from './ball.js';
import { offBallTarget, carrierPlan, rankPassOptions, goalX, ownGoalX, nearestOpponent } from './ai.js';

export function createGame(seed) {
  const G = {
    rng: makeRng(seed || 20261208),
    players: createPlayers(),
    ball: createBall(),
    dirs: [1, -1],
    score: [0, 0],
    half: 1,
    clock: 0, // match minutes shown on the scoreboard
    phase: 'title',
    phaseT: 0,
    difficultyIndex: 1,
    difficulty: DIFFICULTY[1],
    controlled: null,
    charge: -1, // shot charge 0..1 while the shoot key is held
    stats: [freshStats(), freshStats()],
    banner: null,
    commentary: 'Welcome to Emberfield. The cup is on the line tonight.',
    sounds: [],
    confetti: [],
    kickoffTeam: 0,
    setpiece: null,
    keeperHold: 0,
    paused: false,
    muted: false,
    demo: false, // both sides computer-driven (playtests, attract mode)
    excitement: 0.25,
    lastScorer: null,
    goalMinute: 0,
    time: 0,
  };
  placeAtFormation(G.players, G.dirs);
  placeBall(G.ball, 0, 0);
  G.controlled = G.players[5];
  return G;
}

function freshStats() {
  return { shots: 0, onTarget: 0, passes: 0, passDone: 0, tackles: 0, possession: 0 };
}

export function setDifficulty(G, index) {
  G.difficultyIndex = clamp(index, 0, DIFFICULTY.length - 1);
  G.difficulty = DIFFICULTY[G.difficultyIndex];
}

export function resetMatch(G) {
  G.score = [0, 0];
  G.half = 1;
  G.clock = 0;
  G.dirs = [1, -1];
  G.stats = [freshStats(), freshStats()];
  for (const p of G.players) p.stamina = 1;
  G.confetti.length = 0;
  setupKickoff(G, 0, 'Kick-off');
  G.commentary = 'Emberfield get us under way under the lights.';
}

export function setupKickoff(G, team, label) {
  G.kickoffTeam = team;
  placeAtFormation(G.players, G.dirs);
  placeBall(G.ball, 0, 0);
  const takers = teamPlayers(G.players, team);
  const striker = takers[5];
  const partner = takers[6];
  striker.x = -G.dirs[team] * 0.8;
  striker.y = 0;
  partner.x = -G.dirs[team] * 2.6;
  partner.y = 3.4;
  G.ball.owner = striker;
  G.ball.lastTouch = striker;
  G.ball.x = 0;
  G.ball.y = 0;
  G.controlled = team === 0 ? striker : nearestOutfield(G, 0, 0, 0);
  G.phase = 'kickoff';
  G.phaseT = 1.7;
  G.banner = { title: label, sub: TEAMS[team].name + ' to kick off', t: 1.7 };
  G.charge = -1;
}

function nearestOutfield(G, team, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of G.players) {
    if (p.team !== team || p.isKeeper) continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function say(G, text) {
  G.commentary = text;
}

function minuteLabel(G) {
  return Math.max(1, Math.ceil(G.clock)) + "'";
}

// ---- Actions -----------------------------------------------------------

export function doPass(G, passer, mate, through) {
  if (!mate || mate === passer) return false;
  const dir = G.dirs[passer.team];
  let tx;
  let ty;
  if (through) {
    // Into the space ahead of the receiver, for them to run onto.
    tx = mate.x + dir * 7.5;
    ty = mate.y + clamp(mate.y * 0.2, -3, 3);
  } else {
    const d = dist(passer.x, passer.y, mate.x, mate.y);
    const lead = clamp(d / 26, 0, 0.85);
    tx = mate.x + mate.vx * lead;
    ty = mate.y + mate.vy * lead;
  }
  tx = clamp(tx, -PITCH.length / 2 + 1, PITCH.length / 2 - 1);
  ty = clamp(ty, -PITCH.width / 2 + 1, PITCH.width / 2 - 1);
  const d = dist(passer.x, passer.y, tx, ty);
  const angle = Math.atan2(ty - passer.y, tx - passer.x);
  const power = clamp(10 + d * 0.62, 11, 26);
  const loft = d > 26 ? 3.4 : 0;
  strikeBall(G.ball, passer, angle, power, loft, 0);
  G.ball.receiver = mate;
  G.ball.shotBy = null;
  G.stats[passer.team].passes++;
  G.sounds.push({ name: 'kick', power: 0.35 });
  return true;
}

export function doShoot(G, shooter, charge, aimY) {
  const gx = goalX(G, shooter.team);
  const targetY = clamp(aimY, -PITCH.goalHalf - 1.6, PITCH.goalHalf + 1.6);
  const angle = Math.atan2(targetY - shooter.y, gx - shooter.x);
  const power = 20 + charge * 15;
  const loft = charge * charge * 7.2;
  const curl = clamp(-Math.sign(targetY - shooter.y) * charge * 2.2, -2.4, 2.4);
  strikeBall(G.ball, shooter, angle, power, loft, curl);
  G.ball.shotBy = shooter;
  G.ball.receiver = null;
  const st = G.stats[shooter.team];
  st.shots++;
  if (Math.abs(targetY) < PITCH.goalHalf && charge < 0.94) st.onTarget++;
  G.sounds.push({ name: 'kick', power: 0.55 + charge * 0.45 });
  say(G, shooter.name + ' lets fly for ' + TEAMS[shooter.team].name + '!');
}

export function doTackle(G, tackler) {
  if (tackler.tackleCd > 0 || tackler.stumble > 0) return;
  tackler.tackleCd = 0.85;
  const owner = G.ball.owner;
  const tx = owner ? owner.x : G.ball.x;
  const ty = owner ? owner.y : G.ball.y;
  const d = dist(tackler.x, tackler.y, tx, ty);
  // Lunge toward the ball either way; it reads as commitment.
  const ang = Math.atan2(ty - tackler.y, tx - tackler.x);
  tackler.vx += Math.cos(ang) * 4.6;
  tackler.vy += Math.sin(ang) * 4.6;
  tackler.face = ang;
  G.sounds.push({ name: 'tackle' });
  if (owner && owner.team !== tackler.team && d < 2.05) {
    const skill = tackler.team === 1 ? 0.62 * G.difficulty.press : 0.78;
    if (G.rng() < skill) {
      owner.stumble = 0.9;
      G.ball.owner = tackler;
      G.ball.lastTouch = tackler;
      G.ball.shotBy = null;
      G.stats[tackler.team].tackles++;
      say(G, tackler.name + ' wins it cleanly for ' + TEAMS[tackler.team].name + '.');
      if (tackler.team === 0) G.controlled = tackler;
    } else {
      tackler.stumble = 0.65;
      say(G, owner.name + ' rides the challenge and keeps going.');
    }
  }
}

function keeperDistribute(G, keeper) {
  const options = rankPassOptions(G, keeper, Math.atan2(0, G.dirs[keeper.team]));
  const found = options.find((o) => !o.mate.isKeeper && o.mate.role !== 'DF');
  const mate = found ? found.mate : options[0].mate;
  doPass(G, keeper, mate, false);
  say(G, keeper.name + ' sends it long toward ' + mate.name + '.');
}

// ---- Referee -----------------------------------------------------------

function onGoal(G, side) {
  const scoringTeam = side === 'goal-right' ? (G.dirs[0] > 0 ? 0 : 1) : G.dirs[0] > 0 ? 1 : 0;
  G.score[scoringTeam]++;
  const scorer = G.ball.shotBy || G.ball.lastTouch;
  G.lastScorer = scorer;
  G.goalMinute = Math.max(1, Math.ceil(G.clock));
  G.phase = 'goal';
  G.phaseT = 3.6;
  G.banner = {
    title: 'GOAL!',
    sub:
      TEAMS[scoringTeam].name +
      '  ' +
      G.score[0] +
      '–' +
      G.score[1] +
      (scorer ? '   ·   ' + scorer.name + ' ' + G.goalMinute + "'" : ''),
    t: 3.6,
  };
  say(G, 'GOAL! ' + (scorer ? scorer.name : TEAMS[scoringTeam].name) + ' scores in the ' + G.goalMinute + 'th minute!');
  G.sounds.push({ name: 'goal' });
  G.excitement = 1;
  for (const p of G.players) {
    if (p.team === scoringTeam) p.celebrate = 3.2;
  }
  spawnConfetti(G, G.ball.x, G.ball.y, scoringTeam);
  G.ball.owner = null;
  G.ball.shotBy = null;
}

function spawnConfetti(G, x, y, team) {
  for (let i = 0; i < 130; i++) {
    G.confetti.push({
      x: x + (G.rng() - 0.5) * 16,
      y: y + (G.rng() - 0.5) * 22,
      vx: (G.rng() - 0.5) * 3,
      vy: (G.rng() - 0.5) * 3,
      z: 5 + G.rng() * 6,
      vz: -1 - G.rng() * 2,
      life: 2.4 + G.rng() * 1.6,
      hue: G.rng(),
      team,
      rot: G.rng() * 6.28,
    });
  }
}

function awardSetPiece(G, kind, team, x, y, label) {
  placeBall(G.ball, x, y);
  const taker = kind === 'goalkick'
    ? teamPlayers(G.players, team)[0]
    : nearestOutfield(G, team, x, y);
  taker.x = x - G.dirs[team] * (kind === 'corner' ? 0.4 : 1.1);
  taker.y = y + (kind === 'throw' ? Math.sign(y) * 1.2 : 0);
  taker.vx = 0;
  taker.vy = 0;
  taker.face = Math.atan2(0 - y, goalX(G, team) - x);
  G.ball.owner = taker;
  G.ball.lastTouch = taker;
  G.setpiece = { kind, team, taker, x, y };
  G.phase = 'setpiece';
  G.phaseT = kind === 'throw' ? 1.0 : 1.35;
  G.banner = { title: label, sub: TEAMS[team].name + ' ball', t: G.phaseT };
  if (team === 0 && !taker.isKeeper) G.controlled = taker;
  say(G, label + ' to ' + TEAMS[team].name + '.');
}

function onDeadBall(G, event) {
  const last = G.ball.lastTouch;
  const lastTeam = last ? last.team : 0;
  const other = 1 - lastTeam;
  const halfL = PITCH.length / 2;
  const halfW = PITCH.width / 2;
  if (event === 'out-side') {
    awardSetPiece(
      G, 'throw', other,
      clamp(G.ball.x, -halfL + 2, halfL - 2),
      Math.sign(G.ball.y || 1) * (halfW - 0.4),
      'Throw-in',
    );
  } else {
    const endSign = event === 'out-end-right' ? 1 : -1;
    const defendingTeam = G.dirs[0] === endSign ? 1 : 0; // team defending that end
    if (lastTeam === defendingTeam) {
      awardSetPiece(
        G, 'corner', other,
        endSign * (halfL - 0.7),
        Math.sign(G.ball.y || 1) * (halfW - 0.7),
        'Corner',
      );
    } else {
      awardSetPiece(
        G, 'goalkick', defendingTeam,
        endSign * (halfL - PITCH.sixDepth + 0.6),
        clamp(G.ball.y * 0.4, -5, 5),
        'Goal kick',
      );
    }
  }
  G.ball.shotBy = null;
}

function endHalf(G) {
  G.sounds.push({ name: 'whistle', blasts: G.half === 1 ? 2 : 3 });
  if (G.half === 1) {
    G.phase = 'halftime';
    G.phaseT = 4.2;
    G.banner = {
      title: 'Half-time',
      sub: TEAMS[0].name + ' ' + G.score[0] + '–' + G.score[1] + ' ' + TEAMS[1].name + ' · teams change ends',
      t: 4.2,
    };
    say(G, 'Half-time at Emberfield. ' + G.score[0] + '–' + G.score[1] + ' so far.');
  } else {
    G.phase = 'fulltime';
    G.phaseT = 999;
    const result =
      G.score[0] > G.score[1]
        ? TEAMS[0].name + ' lift the Emberfield Cup!'
        : G.score[0] < G.score[1]
          ? TEAMS[1].name + ' take the cup home.'
          : 'Honours even — the cup is shared.';
    G.banner = { title: 'Full-time', sub: result, t: 999 };
    say(G, 'Full-time. ' + result);
    if (G.score[0] >= G.score[1]) spawnConfetti(G, 0, 0, 0);
    G.excitement = 0.9;
  }
  G.ball.owner = null;
}

// ---- Per-tick update ----------------------------------------------------

export function updateGame(G, dt, input) {
  G.time += dt;
  if (G.banner && G.banner.t < 900) {
    G.banner.t -= dt;
    if (G.banner.t <= 0) G.banner = null;
  }
  updateConfetti(G, dt);
  for (const p of G.players) tickPlayerTimers(p, dt);

  if (G.phase === 'title') {
    idleFormation(G, dt);
    return;
  }
  if (G.phase === 'fulltime') {
    idleFormation(G, dt);
    return;
  }
  if (G.phase === 'halftime') {
    idleFormation(G, dt);
    G.phaseT -= dt;
    if (G.phaseT <= 0) {
      G.half = 2;
      G.clock = 45;
      G.dirs = [-1, 1];
      for (const p of G.players) p.stamina = clamp(p.stamina + 0.45, 0, 1);
      setupKickoff(G, 1, 'Second half');
      say(G, 'Northmere restart us, now attacking the other end.');
    }
    return;
  }
  if (G.phase === 'goal') {
    celebrateStep(G, dt);
    const ev = stepBall(G.ball, dt);
    if (ev === 'bounce') G.sounds.push({ name: 'bounce' });
    G.phaseT -= dt;
    if (G.phaseT <= 0) {
      const conceding = G.lastScorer ? 1 - G.lastScorer.team : 1;
      if (G.clock >= (G.half === 1 ? 45 : 90)) endHalf(G);
      else setupKickoff(G, conceding, 'Kick-off');
    }
    return;
  }
  if (G.phase === 'kickoff' || G.phase === 'setpiece') {
    settleStep(G, dt);
    G.phaseT -= dt;
    if (G.phaseT <= 0) {
      G.phase = 'play';
      if (G.setpiece && G.setpiece.kind === 'corner' && (G.setpiece.team === 1 || G.demo)) {
        crossCorner(G);
      }
      G.setpiece = null;
      G.sounds.push({ name: 'whistle', blasts: 1 });
    }
    return;
  }

  // ---- Open play ----
  G.clock += dt * (45 / HALF_SECONDS);
  const owner = G.ball.owner;
  if (owner) G.stats[owner.team].possession += dt;

  handleHuman(G, dt, input);
  for (const p of G.players) {
    if (!G.demo && p === G.controlled) continue;
    aiStepPlayer(G, p, dt);
  }
  separatePlayers(G);

  // Ball follows its owner, or flies loose.
  if (G.ball.owner) {
    const o = G.ball.owner;
    o.x = clamp(o.x, -PITCH.length / 2 + 0.4, PITCH.length / 2 - 0.4);
    o.y = clamp(o.y, -PITCH.width / 2 + 0.4, PITCH.width / 2 - 0.4);
    const spot = dribbleSpot(o, o.sprinting);
    G.ball.x = spot.x;
    G.ball.y = spot.y;
    G.ball.z = 0;
    G.ball.vx = o.vx;
    G.ball.vy = o.vy;
    G.ball.trail.length = 0;
    if (o.isKeeper) {
      G.keeperHold += dt;
      if (G.keeperHold > 1.5) {
        G.keeperHold = 0;
        keeperDistribute(G, o);
      }
    } else {
      G.keeperHold = 0;
    }
  } else {
    G.keeperHold = 0;
    const ev = stepBall(G.ball, dt);
    if (ev === 'goal-left' || ev === 'goal-right') {
      onGoal(G, ev);
      return;
    }
    if (ev === 'post') {
      G.sounds.push({ name: 'post' });
      say(G, 'Off the post! So close for ' + TEAMS[G.ball.lastTouch ? G.ball.lastTouch.team : 0].name + '.');
      G.excitement = Math.min(1, G.excitement + 0.4);
    } else if (ev === 'bounce') {
      G.sounds.push({ name: 'bounce' });
    } else if (ev && ev.startsWith('out-')) {
      onDeadBall(G, ev);
      return;
    }
    looseBallContacts(G, dt);
  }

  // Crowd excitement follows danger.
  const danger = clamp(1 - Math.min(
    dist(G.ball.x, G.ball.y, PITCH.length / 2, 0),
    dist(G.ball.x, G.ball.y, -PITCH.length / 2, 0),
  ) / 46, 0, 1);
  G.excitement += ((0.22 + danger * 0.62) - G.excitement) * Math.min(1, dt * 1.6);

  // Half / full time, letting a shot in flight finish first.
  const limit = G.half === 1 ? 45 : 90;
  if (G.clock >= limit) {
    const shotLive = !G.ball.owner && G.ball.shotBy && ballSpeed(G.ball) > 6;
    if (!shotLive) {
      G.clock = limit;
      endHalf(G);
    }
  }
}

function crossCorner(G) {
  const taker = G.ball.owner;
  if (!taker) return;
  const gx = goalX(G, taker.team);
  const dir = G.dirs[taker.team];
  const tx = gx - dir * 8.5;
  const ty = (G.rng() - 0.5) * 7;
  const angle = Math.atan2(ty - taker.y, tx - taker.x);
  const d = dist(taker.x, taker.y, tx, ty);
  strikeBall(G.ball, taker, angle, clamp(13 + d * 0.55, 15, 26), 4.6, 0);
  const mates = teamPlayers(G.players, taker.team).filter((p) => p.role === 'FW');
  G.ball.receiver = mates[0];
  say(G, taker.name + ' swings the corner into the box.');
  G.sounds.push({ name: 'kick', power: 0.5 });
}

function idleFormation(G, dt) {
  for (const p of G.players) {
    const spot = offBallTarget(G, p);
    steerPlayer(p, spot.x, spot.y, dt, 0.4, false, 0.8);
  }
  if (!G.ball.owner && G.phase === 'title') {
    G.ball.x = 0;
    G.ball.y = 0;
    G.ball.z = 0;
  }
}

function settleStep(G, dt) {
  for (const p of G.players) {
    if (G.ball.owner === p) {
      steerPlayer(p, p.x, p.y, dt, 0.2, false, 1);
      const spot = dribbleSpot(p, false);
      G.ball.x = spot.x;
      G.ball.y = spot.y;
      continue;
    }
    const t = offBallTarget(G, p);
    steerPlayer(p, t.x, t.y, dt, 0.66, false, p.team === 1 ? G.difficulty.oppSpeed : 1);
  }
  separatePlayers(G);
}

function celebrateStep(G, dt) {
  const scorer = G.lastScorer;
  for (const p of G.players) {
    if (scorer && p.team === scorer.team) {
      const cx = clamp(scorer.x + G.dirs[p.team] * 4, -PITCH.length / 2 + 3, PITCH.length / 2 - 3);
      const cy = clamp(scorer.y + (p.index - 3) * 2.2, -PITCH.width / 2 + 3, PITCH.width / 2 - 3);
      steerPlayer(p, p === scorer ? cx : scorer.x + (p.index - 3) * 1.7, p === scorer ? cy : scorer.y + ((p.index % 3) - 1) * 2.4, dt, 0.85, true, 1);
    } else {
      const t = offBallTarget(G, p);
      steerPlayer(p, t.x, t.y, dt, 0.45, false, 0.85);
    }
  }
  separatePlayers(G);
}

function updateConfetti(G, dt) {
  for (let i = G.confetti.length - 1; i >= 0; i--) {
    const c = G.confetti[i];
    c.life -= dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.z = Math.max(0, c.z + c.vz * dt);
    c.rot += dt * 5;
    if (c.life <= 0) G.confetti.splice(i, 1);
  }
}

function separatePlayers(G) {
  const ps = G.players;
  for (let i = 0; i < ps.length; i++) {
    for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i];
      const b = ps[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.001 && d < 1.05) {
        const push = ((1.05 - d) / d) * 0.5;
        a.x -= dx * push;
        a.y -= dy * push;
        b.x += dx * push;
        b.y += dy * push;
      }
    }
  }
}

// ---- Human control ------------------------------------------------------

function handleHuman(G, dt, input) {
  if (G.demo || !input) return;
  const me = G.controlled;
  if (!me) return;
  const owner = G.ball.owner;
  const iHaveIt = owner === me;

  // Auto-switch to the receiver when our pass arrives, and to the nearest
  // defender when the ball changes hands, unless mid-charge.
  if (owner && owner.team === 0 && !owner.isKeeper && G.charge < 0) {
    G.controlled = owner;
  }

  const mv = input.moveVector();
  const sprint = input.isDown('sprint');
  const speedScale = iHaveIt ? 0.95 : 1.02;
  if (mv.x !== 0 || mv.y !== 0) {
    steerPlayer(me, me.x + mv.x * 6, me.y + mv.y * 6, dt, 1, sprint, speedScale);
  } else {
    steerPlayer(me, me.x, me.y, dt, 0.25, false, speedScale);
    if (iHaveIt && input.mouseSeen) {
      const aim = input.aimPoint();
      me.face = Math.atan2(aim.y - me.y, aim.x - me.x);
    }
  }

  if (input.takePressed('switch') && !iHaveIt) {
    cycleControlled(G);
  }

  if (iHaveIt) {
    const aim = input.mouseSeen ? input.aimPoint() : null;
    const aimAngle = aim && dist(me.x, me.y, aim.x, aim.y) > 3
      ? Math.atan2(aim.y - me.y, aim.x - me.x)
      : me.face;
    if (input.takePressed('pass')) {
      const options = rankPassOptions(G, me, aimAngle);
      if (options.length) doPass(G, me, options[0].mate, false);
    } else if (input.takePressed('through')) {
      const options = rankPassOptions(G, me, aimAngle + G.dirs[0] * 0.0);
      const forward = options.find((o) => (o.mate.x - me.x) * G.dirs[0] > 2) || options[0];
      if (forward) doPass(G, me, forward.mate, true);
    }
    if (input.takePressed('shoot')) G.charge = 0;
    if (G.charge >= 0 && input.isDown('shoot')) {
      G.charge = clamp(G.charge + dt / 0.85, 0, 1);
    }
    if (G.charge >= 0 && input.takeReleased('shoot')) {
      const aimY = aim ? aim.y : (me.y > 0 ? -2.6 : 2.6);
      doShoot(G, me, Math.max(0.18, G.charge), aimY);
      G.charge = -1;
    }
  } else {
    G.charge = -1;
    if (input.takePressed('pass') || input.takePressed('through')) {
      doTackle(G, me);
    }
    if (owner && owner.isKeeper && owner.team === 0 && input.takePressed('shoot')) {
      keeperDistribute(G, owner);
    }
  }
}

function cycleControlled(G) {
  const mates = teamPlayers(G.players, 0)
    .filter((p) => !p.isKeeper)
    .sort((a, b) => dist(a.x, a.y, G.ball.x, G.ball.y) - dist(b.x, b.y, G.ball.x, G.ball.y));
  const idx = mates.indexOf(G.controlled);
  G.controlled = mates[(idx + 1) % mates.length];
}

// ---- Computer players ----------------------------------------------------

function aiStepPlayer(G, p, dt) {
  const owner = G.ball.owner;
  const speedScale = p.team === 1 ? G.difficulty.oppSpeed : 1;

  if (owner === p) {
    if (p.isKeeper) {
      steerPlayer(p, p.x, p.y, dt, 0.2, false, 1);
      return;
    }
    const plan = carrierPlan(G, p, dt);
    if (plan.action === 'shoot') {
      const gx = goalX(G, p.team);
      const corner = (p.y > 0 ? -1 : 1) * (2.2 + G.rng() * 1.1);
      const err = (G.rng() - 0.5) * (p.team === 1 ? 2.6 / G.difficulty.shot : 2.2);
      const d = dist(p.x, p.y, gx, 0);
      const charge = clamp(0.34 + d / 42, 0.3, 0.9);
      doShoot(G, p, charge, corner + err);
      p.plan = null;
      return;
    }
    if (plan.action === 'pass' && plan.mate) {
      const through = G.rng() < 0.22 && (plan.mate.x - p.x) * G.dirs[p.team] > 4;
      doPass(G, p, plan.mate, through);
      p.plan = null;
      return;
    }
    steerPlayer(p, plan.x, plan.y, dt, 0.96, plan.sprint, speedScale * 0.97);
    return;
  }

  const t = offBallTarget(G, p);
  const urgency = t.urgency === undefined ? 0.7 : t.urgency;
  steerPlayer(p, t.x, t.y, dt, urgency, !!t.sprint, speedScale);

  // The presser bites when close; teammates of the human bite less often
  // so the player's own tackling matters.
  if (t.press && owner && owner.team !== p.team && p.tackleCd <= 0) {
    const d = dist(p.x, p.y, owner.x, owner.y);
    const biteRange = p.team === 1 ? 1.75 : 1.55;
    if (d < biteRange && G.rng() < dt * (p.team === 1 ? 2.6 * G.difficulty.press : 1.1)) {
      doTackle(G, p);
    }
  }
}

// ---- Loose-ball contacts: receptions, blocks, saves ----------------------

function looseBallContacts(G, dt) {
  const ball = G.ball;
  const speed = ballSpeed(ball);
  for (const p of G.players) {
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (ball.z > 1.9) continue;

    if (p.isKeeper && ball.shotBy && ball.shotBy.team !== p.team) {
      const reach = 1.28 * (p.team === 1 ? G.difficulty.keeper : 1.05);
      if (d < reach && speed > 7) {
        keeperSave(G, p, speed);
        return;
      }
      continue;
    }

    if (d < 1.02) {
      // A firm pass beats a stretching opponent; only a clean read cuts it.
      if (ball.receiver && p !== ball.receiver && p.team !== ball.receiver.team && speed > 8 && d > 0.7) continue;
      if (speed > 15 && ball.receiver !== p && d > 0.78) continue;
      if (speed > 15 && ball.receiver !== p) {
        // A block: the ball ricochets off shins.
        const ang = Math.atan2(ball.y - p.y, ball.x - p.x);
        ball.vx = Math.cos(ang) * speed * 0.34 + (G.rng() - 0.5) * 3;
        ball.vy = Math.sin(ang) * speed * 0.34 + (G.rng() - 0.5) * 3;
        ball.vz = Math.max(ball.vz, 1.6);
        ball.lastTouch = p;
        ball.shotBy = null;
        ball.receiver = null;
        say(G, 'Blocked by ' + p.name + '!');
        G.sounds.push({ name: 'bounce' });
        return;
      }
      gainPossession(G, p);
      return;
    }
    if (ball.receiver === p && d < 1.85 && speed < 26) {
      gainPossession(G, p);
      return;
    }
  }
}

function gainPossession(G, p) {
  const ball = G.ball;
  const wasPass = ball.receiver && ball.receiver.team === p.team;
  if (wasPass && ball.lastTouch && ball.lastTouch.team === p.team) {
    G.stats[p.team].passDone++;
  }
  ball.owner = p;
  ball.receiver = null;
  ball.shotBy = null;
  ball.lastTouch = p;
  ball.z = 0;
  ball.vz = 0;
  p.plan = null;
  p.think = 0.12;
  if (p.team === 0 && !p.isKeeper && !G.demo) G.controlled = p;
  if (p.isKeeper) {
    G.keeperHold = 0;
    say(G, p.name + ' gathers it safely.');
  }
}

function keeperSave(G, keeper, speed) {
  const ball = G.ball;
  keeper.dive = 1;
  keeper.diveDirY = Math.sign(ball.y - keeper.y) || 1;
  const quality = keeper.team === 1 ? G.difficulty.keeper : 1.05;
  const catchChance = clamp(1.15 - speed / 34, 0.08, 0.72) * quality;
  if (G.rng() < catchChance) {
    gainPossession(G, keeper);
    say(G, 'Held by ' + keeper.name + '! What a stop.');
    G.sounds.push({ name: 'bounce' });
  } else {
    // Parried away from goal, into the danger zone for a rebound.
    const away = G.dirs[keeper.team];
    ball.vx = away * (5 + G.rng() * 5);
    ball.vy = (ball.y >= keeper.y ? 1 : -1) * (4 + G.rng() * 6);
    ball.vz = 2.2;
    ball.lastTouch = keeper;
    ball.shotBy = null;
    ball.receiver = null;
    say(G, keeper.name + ' parries it away — rebound loose!');
    G.sounds.push({ name: 'bounce' });
  }
  G.excitement = Math.min(1, G.excitement + 0.35);
}

export function possessionShare(G) {
  const a = G.stats[0].possession;
  const b = G.stats[1].possession;
  if (a + b < 0.1) return [50, 50];
  const pa = Math.round((a / (a + b)) * 100);
  return [pa, 100 - pa];
}

export { minuteLabel, nearestOpponent };
