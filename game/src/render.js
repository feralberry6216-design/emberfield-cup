// Scene rendering: stands and boards, the striped pitch with every
// marking, goals and nets, players with run cycles and kits, the ball
// with its trail and shadow, confetti, aim arrow and shot charge.

import { VIEW_W, VIEW_H, FIELD, PITCH, TEAMS, toScreenX, toScreenY, SCALE_X, SCALE_Y } from './config.js';
import { clamp, makeRng } from './util.js';

const FONT = '"Avenir Next", "Segoe UI", system-ui, sans-serif';

// Crowd dots are laid out once with a fixed seed so the stands look the
// same every frame; only their bobbing moves.
const crowd = [];
{
  const rng = makeRng(4242);
  const bands = [
    { x: 10, y: 60, w: VIEW_W - 20, h: 42 },
    { x: 10, y: 642, w: VIEW_W - 20, h: 40 },
    { x: 8, y: 108, w: 44, h: 528 },
    { x: VIEW_W - 52, y: 108, w: 44, h: 528 },
  ];
  const palette = ['#e8dcc8', '#c96f4a', '#7a9e7e', '#5b7fa6', '#d9b44a', '#a65b7a', '#e3e3e3', '#8c5a3c'];
  for (const band of bands) {
    const count = Math.floor((band.w * band.h) / 95);
    for (let i = 0; i < count; i++) {
      crowd.push({
        x: band.x + rng() * band.w,
        y: band.y + rng() * band.h,
        r: 2.1 + rng() * 1.5,
        color: palette[Math.floor(rng() * palette.length)],
        phase: rng() * 6.28,
      });
    }
  }
}

export function drawScene(ctx, G, ui) {
  drawStands(ctx, G);
  drawBoards(ctx);
  drawPitch(ctx);
  drawGoals(ctx);
  drawConfetti(ctx, G);
  drawAim(ctx, G, ui);
  // Players sorted by y so lower ones overlap higher ones.
  const sorted = [...G.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, G, p, ui);
  drawBall(ctx, G);
  drawCharge(ctx, G);
}

function drawStands(ctx, G) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#171a2e');
  grad.addColorStop(0.5, '#1d2138');
  grad.addColorStop(1, '#141726');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const bounce = 0.6 + G.excitement * 2.6;
  for (const dot of crowd) {
    const bob = Math.sin(G.time * (3 + G.excitement * 5) + dot.phase) * bounce;
    ctx.fillStyle = dot.color;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y + bob * 0.4, dot.r, 0, 6.29);
    ctx.fill();
  }
  // Floodlight glow from the four corners.
  for (const [lx, ly] of [[40, 40], [VIEW_W - 40, 40], [40, VIEW_H - 40], [VIEW_W - 40, VIEW_H - 40]]) {
    const glow = ctx.createRadialGradient(lx, ly, 10, lx, ly, 420);
    glow.addColorStop(0, 'rgba(255,244,200,0.16)');
    glow.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

const BOARD_TEXT = ['EMBERFIELD CUP', 'ASH & OAK TEA', 'NORTHMERE FERRY', 'LANTERN BAKERY', 'EMBERFIELD CUP', 'COPPERLINE RAIL'];

function drawBoards(ctx) {
  const bx = FIELD.x - 26;
  const by = FIELD.y - 16;
  const bw = FIELD.w + 52;
  const bh = FIELD.h + 32;
  ctx.fillStyle = '#10131f';
  ctx.fillRect(bx - 3, by - 3, bw + 6, bh + 6);
  const segW = bw / BOARD_TEXT.length;
  ctx.font = '700 13px ' + FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < BOARD_TEXT.length; i++) {
    ctx.fillStyle = i % 2 ? '#f2e7cf' : '#232946';
    ctx.fillRect(bx + i * segW, by, segW - 2, 15);
    ctx.fillRect(bx + i * segW, by + bh - 15, segW - 2, 15);
    ctx.fillStyle = i % 2 ? '#7a2d1d' : '#ffd166';
    ctx.fillText(BOARD_TEXT[i], bx + i * segW + segW / 2, by + 8);
    ctx.fillText(BOARD_TEXT[(i + 3) % BOARD_TEXT.length], bx + i * segW + segW / 2, by + bh - 7);
  }
  ctx.fillStyle = '#232946';
  ctx.fillRect(bx, by, 15, bh);
  ctx.fillRect(bx + bw - 15, by, 15, bh);
}

function drawPitch(ctx) {
  const { x, y, w, h } = FIELD;
  // Mowing stripes along the length.
  const stripes = 14;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 ? '#2e8b47' : '#359a50';
    ctx.fillRect(x + (w / stripes) * i, y, w / stripes + 1, h);
  }
  // Worn centre and a soft vignette.
  const wear = ctx.createRadialGradient(x + w / 2, y + h / 2, 40, x + w / 2, y + h / 2, 430);
  wear.addColorStop(0, 'rgba(214,196,130,0.13)');
  wear.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = wear;
  ctx.fillRect(x, y, w, h);
  const vig = ctx.createRadialGradient(x + w / 2, y + h / 2, 320, x + w / 2, y + h / 2, 820);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(6,20,10,0.28)');
  ctx.fillStyle = vig;
  ctx.fillRect(x, y, w, h);

  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 2.4;
  ctx.strokeRect(x, y, w, h);
  // Halfway line and centre circle.
  line(ctx, x + w / 2, y, x + w / 2, y + h);
  ctx.beginPath();
  ctx.ellipse(x + w / 2, y + h / 2, PITCH.circle * SCALE_X, PITCH.circle * SCALE_Y, 0, 0, 6.29);
  ctx.stroke();
  spot(ctx, x + w / 2, y + h / 2);

  for (const side of [-1, 1]) {
    const gx = side < 0 ? x : x + w;
    const inward = -side;
    // Penalty box and six-yard box.
    box(ctx, gx, inward, PITCH.boxDepth, PITCH.boxHalf);
    box(ctx, gx, inward, PITCH.sixDepth, PITCH.sixHalf);
    // Penalty spot and arc.
    const spotX = gx + inward * PITCH.spot * SCALE_X;
    spot(ctx, spotX, y + h / 2);
    ctx.beginPath();
    const arcR = 7.2;
    const start = side < 0 ? -0.93 : Math.PI - 0.93;
    ctx.ellipse(spotX, y + h / 2, arcR * SCALE_X, arcR * SCALE_Y, 0, start, start + 1.86);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy, a0] of [[x, y, 0], [x + w, y, Math.PI / 2], [x + w, y + h, Math.PI], [x, y + h, -Math.PI / 2]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, PITCH.cornerArc * SCALE_X, PITCH.cornerArc * SCALE_Y, 0, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function spot(ctx, x, y) {
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(x, y, 3, 0, 6.29);
  ctx.fill();
}

function box(ctx, goalLineX, inward, depth, half) {
  const x1 = goalLineX;
  const x2 = goalLineX + inward * depth * SCALE_X;
  const y1 = toScreenY(-half);
  const y2 = toScreenY(half);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x1, y2);
  ctx.stroke();
}

function drawGoals(ctx) {
  for (const side of [-1, 1]) {
    const lineX = side < 0 ? FIELD.x : FIELD.x + FIELD.w;
    const backX = lineX + side * 30;
    const topY = toScreenY(-PITCH.goalHalf);
    const botY = toScreenY(PITCH.goalHalf);
    // Net.
    ctx.fillStyle = 'rgba(240,248,255,0.20)';
    ctx.fillRect(Math.min(lineX, backX), topY, 30, botY - topY);
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 5; i++) {
      const nx = lineX + (backX - lineX) * (i / 5);
      line(ctx, nx, topY, nx, botY);
    }
    for (let i = 0; i <= 7; i++) {
      const ny = topY + ((botY - topY) * i) / 7;
      line(ctx, Math.min(lineX, backX), ny, Math.max(lineX, backX), ny);
    }
    // Frame and posts.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(lineX, topY);
    ctx.lineTo(backX, topY);
    ctx.lineTo(backX, botY);
    ctx.lineTo(lineX, botY);
    ctx.stroke();
    line(ctx, lineX, topY, lineX, botY);
    for (const py of [topY, botY]) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(lineX, py, 4.2, 0, 6.29);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
}

function drawConfetti(ctx, G) {
  const colors = ['#ffd166', '#ef476f', '#06d6a0', '#4cc9f0', '#f8f4e3'];
  for (const c of G.confetti) {
    const sx = toScreenX(c.x);
    const sy = toScreenY(c.y) - c.z * 9;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(c.rot);
    ctx.fillStyle = colors[Math.floor(c.hue * colors.length) % colors.length];
    ctx.globalAlpha = clamp(c.life / 1.4, 0, 1);
    ctx.fillRect(-3.4, -1.8, 6.8, 3.6);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawAim(ctx, G, ui) {
  const owner = G.ball.owner;
  if (!owner || G.demo || owner !== G.controlled || G.phase !== 'play') return;
  if (!ui.aim) return;
  const sx = toScreenX(owner.x);
  const sy = toScreenY(owner.y);
  const ax = toScreenX(clamp(ui.aim.x, -PITCH.length / 2, PITCH.length / 2));
  const ay = toScreenY(clamp(ui.aim.y, -PITCH.width / 2, PITCH.width / 2));
  ctx.strokeStyle = 'rgba(255,209,102,0.75)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 7]);
  line(ctx, sx, sy - 6, ax, ay);
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(ax, ay, 6, 0, 6.29);
  ctx.stroke();
  if (ui.passTarget) {
    const tx = toScreenX(ui.passTarget.x);
    const ty = toScreenY(ui.passTarget.y);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(tx, ty + 12, 15, 6, 0, 0, 6.29);
    ctx.stroke();
  }
}

function drawPlayer(ctx, G, p, ui) {
  const team = TEAMS[p.team];
  const sx = toScreenX(p.x);
  const feetY = toScreenY(p.y);
  const speed = Math.hypot(p.vx, p.vy);
  const jump = p.celebrate > 0 ? Math.abs(Math.sin(G.time * 7 + p.index)) * 9 : 0;
  const bob = speed > 0.8 ? Math.abs(Math.sin(p.runPhase)) * 2.4 : Math.sin(G.time * 2 + p.index * 1.7) * 0.7;
  const lean = clamp(p.vx * 0.55, -5, 5);
  const diveStretch = p.dive > 0 ? p.dive * 16 : 0;
  const bodyY = feetY - 17 - bob - jump;

  // Shadow.
  ctx.fillStyle = 'rgba(8,26,12,0.38)';
  ctx.beginPath();
  ctx.ellipse(sx + 3, feetY + 3, 13 + diveStretch * 0.4, 5, 0, 0, 6.29);
  ctx.fill();

  // Controlled ring and receiver marker.
  if (!G.demo && p === G.controlled && G.phase !== 'title') {
    const pulse = 1 + Math.sin(G.time * 6) * 0.08;
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(sx, feetY + 2, 16 * pulse, 6.4 * pulse, 0, 0, 6.29);
    ctx.stroke();
  }
  if (G.ball.receiver === p) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    const my = bodyY - 30 + Math.sin(G.time * 8) * 2;
    ctx.moveTo(sx - 6, my);
    ctx.lineTo(sx + 6, my);
    ctx.lineTo(sx, my + 8);
    ctx.closePath();
    ctx.fill();
  }

  const shirt = p.isKeeper ? team.keeper : team.shirt;
  const shirtDark = p.isKeeper ? shade(team.keeper) : team.shirtDark;
  const swing = speed > 0.8 ? Math.sin(p.runPhase) * 7 : 0;
  const kickSwing = p.kickAnim > 0 ? Math.sin((0.28 - p.kickAnim) / 0.28 * Math.PI) * 11 : 0;

  // Legs and boots.
  ctx.strokeStyle = team.skinTones[p.index];
  ctx.lineWidth = 4.6;
  ctx.lineCap = 'round';
  line(ctx, sx - 4, bodyY + 12, sx - 4 - swing, feetY - jump);
  line(ctx, sx + 4, bodyY + 12, sx + 4 + swing + kickSwing * Math.cos(p.face), feetY - jump - kickSwing * 0.4);
  // Socks.
  ctx.strokeStyle = team.socks;
  ctx.lineWidth = 4.8;
  line(ctx, sx - 4 - swing * 0.72, feetY - 5 - jump, sx - 4 - swing, feetY - jump);
  line(ctx, sx + 4 + (swing + kickSwing) * 0.72, feetY - 5 - jump, sx + 4 + swing + kickSwing * Math.cos(p.face), feetY - jump - kickSwing * 0.4);

  // Shorts.
  ctx.fillStyle = team.shorts;
  roundRect(ctx, sx - 8.5 + lean * 0.3, bodyY + 6, 17, 9, 3);
  ctx.fill();

  // Arms.
  ctx.strokeStyle = shirtDark;
  ctx.lineWidth = 4.4;
  const armSwing = speed > 0.8 ? Math.sin(p.runPhase) * 5 : 0;
  const armsUp = p.celebrate > 0;
  if (armsUp) {
    line(ctx, sx - 9, bodyY - 2, sx - 15, bodyY - 16);
    line(ctx, sx + 9, bodyY - 2, sx + 15, bodyY - 16);
  } else if (p.dive > 0) {
    line(ctx, sx - 9, bodyY - 2, sx - 9 - diveStretch, bodyY - 6 + p.diveDirY * 8);
    line(ctx, sx + 9, bodyY - 2, sx + 9 + diveStretch * 0.4, bodyY - 4 + p.diveDirY * 10);
  } else {
    line(ctx, sx - 9, bodyY - 2, sx - 12, bodyY + 7 + armSwing * 0.5);
    line(ctx, sx + 9, bodyY - 2, sx + 12, bodyY + 7 - armSwing * 0.5);
  }
  if (p.isKeeper) {
    ctx.fillStyle = '#f8f4e3';
    ctx.beginPath();
    ctx.arc(sx - 13, bodyY + 8, 3.4, 0, 6.29);
    ctx.arc(sx + 13, bodyY + 8, 3.4, 0, 6.29);
    ctx.fill();
  }

  // Shirt with a chest band in the trim colour.
  ctx.fillStyle = shirt;
  roundRect(ctx, sx - 10.5 + lean * 0.4, bodyY - 9, 21, 17, 6);
  ctx.fill();
  ctx.fillStyle = team.trim;
  ctx.fillRect(sx - 10.5 + lean * 0.4, bodyY - 2.5, 21, 3.4);
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.font = '800 10px ' + FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), sx + lean * 0.4, bodyY - 5.6);

  // Head and hair.
  const headY = bodyY - 16;
  ctx.fillStyle = team.skinTones[p.index];
  ctx.beginPath();
  ctx.arc(sx + lean * 0.5, headY, 6.8, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = team.hair[p.index];
  ctx.beginPath();
  ctx.arc(sx + lean * 0.5, headY - 1.6, 6.8, Math.PI * 1.02, Math.PI * 1.98);
  ctx.fill();

  // Name under the controlled player and the scorer.
  if ((!G.demo && p === G.controlled && G.phase === 'play') || (G.phase === 'goal' && p === G.lastScorer)) {
    ctx.font = '700 11.5px ' + FONT;
    const label = p.name;
    const w = ctx.measureText(label).width + 12;
    ctx.fillStyle = 'rgba(10,14,24,0.72)';
    roundRect(ctx, sx - w / 2, feetY + 7, w, 17, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, sx, feetY + 15.5);
  }
}

function drawBall(ctx, G) {
  const ball = G.ball;
  const sx = toScreenX(ball.x);
  const groundY = toScreenY(ball.y);
  const sy = groundY - ball.z * 11;
  // Trail streaks at speed.
  if (!ball.owner && ball.trail.length > 2) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ball.trail.forEach((t, i) => {
      const tx = toScreenX(t.x);
      const ty = toScreenY(t.y) - t.z * 11;
      if (i === 0) ctx.moveTo(tx, ty);
      else ctx.lineTo(tx, ty);
    });
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(8,26,12,0.4)';
  ctx.beginPath();
  ctx.ellipse(sx + 2, groundY + 2, 7 - clamp(ball.z, 0, 2.4) * 1.1, 3, 0, 0, 6.29);
  ctx.fill();
  const r = 7 + clamp(ball.z, 0, 3) * 0.9;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(sx, sy - 4, r, 0, 6.29);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,24,38,0.55)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // Pentagons, rotating with travel.
  const rot = G.time * 4 + ball.x * 0.4;
  ctx.fillStyle = '#232946';
  for (let i = 0; i < 5; i++) {
    const a = rot + (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(sx + Math.cos(a) * r * 0.58, sy - 4 + Math.sin(a) * r * 0.58, r * 0.24, 0, 6.29);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(sx, sy - 4, r * 0.3, 0, 6.29);
  ctx.fill();
}

function drawCharge(ctx, G) {
  if (G.charge < 0 || !G.ball.owner) return;
  const p = G.ball.owner;
  const sx = toScreenX(p.x);
  const sy = toScreenY(p.y) - 52;
  ctx.fillStyle = 'rgba(10,14,24,0.75)';
  roundRect(ctx, sx - 27, sy, 54, 10, 5);
  ctx.fill();
  const grad = ctx.createLinearGradient(sx - 25, 0, sx + 25, 0);
  grad.addColorStop(0, '#06d6a0');
  grad.addColorStop(0.65, '#ffd166');
  grad.addColorStop(1, '#ef476f');
  ctx.fillStyle = grad;
  roundRect(ctx, sx - 25, sy + 2, 50 * G.charge, 6, 3);
  ctx.fill();
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function shade(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.floor(((n >> 16) & 255) * 0.72);
  const g = Math.floor(((n >> 8) & 255) * 0.72);
  const b = Math.floor((n & 255) * 0.72);
  return 'rgb(' + r + ',' + g + ',' + b + ')';
}

export { FONT };
