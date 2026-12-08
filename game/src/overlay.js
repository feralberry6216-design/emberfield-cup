// Everything drawn over the pitch: the scoreboard bar with score and
// clock, the commentary ticker, event banners, and the title, pause,
// half-time and full-time panels with their clickable buttons.

import { VIEW_W, VIEW_H, TEAMS, DIFFICULTY } from './config.js';
import { clamp, formatClock } from './util.js';
import { roundRect, FONT } from './render.js';
import { possessionShare } from './match.js';

export const UI = {
  difficultyButtons: DIFFICULTY.map((d, i) => ({
    x: 452 + i * 132,
    y: 428,
    w: 122,
    h: 40,
    index: i,
    label: d.label,
  })),
  startButton: { x: 520, y: 486, w: 240, h: 54, label: 'Kick off' },
  rematchButton: { x: 520, y: 528, w: 240, h: 50, label: 'Rematch' },
};

export function drawOverlay(ctx, G, ui) {
  drawScoreboard(ctx, G);
  drawCommentary(ctx, G);
  if (G.phase === 'title') drawTitle(ctx, G, ui);
  else if (G.phase === 'halftime') drawStatsPanel(ctx, G, 'Half-time', false);
  else if (G.phase === 'fulltime') drawStatsPanel(ctx, G, 'Full-time', true);
  else if (G.banner) drawBanner(ctx, G);
  if (G.paused && G.phase === 'play') drawPause(ctx, G);
}

function drawScoreboard(ctx, G) {
  ctx.fillStyle = 'rgba(10,13,24,0.92)';
  ctx.fillRect(0, 0, VIEW_W, 54);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(0, 54, VIEW_W, 2.5);

  ctx.textBaseline = 'middle';
  // Cup name, left.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd166';
  ctx.font = '800 19px ' + FONT;
  ctx.fillText('EMBERFIELD CUP', 22, 28);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '600 11.5px ' + FONT;
  ctx.fillText(G.difficulty.label + ' · 7-a-side final', 24, 46);

  // Score pill, centre: always visible, whatever the phase.
  const pillW = 430;
  const pillX = VIEW_W / 2 - pillW / 2;
  ctx.fillStyle = '#1b2138';
  roundRect(ctx, pillX, 7, pillW, 40, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.5)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  drawKitChip(ctx, pillX + 18, 27, TEAMS[0]);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 20px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText(TEAMS[0].short, pillX + 48, 28);
  ctx.textAlign = 'center';
  ctx.font = '900 27px ' + FONT;
  ctx.fillText(G.score[0] + ' – ' + G.score[1], VIEW_W / 2, 28);
  ctx.textAlign = 'right';
  ctx.font = '800 20px ' + FONT;
  ctx.fillText(TEAMS[1].short, pillX + pillW - 48, 28);
  drawKitChip(ctx, pillX + pillW - 18, 27, TEAMS[1]);

  // Clock and half, right of the pill.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 23px ' + FONT;
  const clockText = G.phase === 'title' ? '00:00' : formatClock(G.clock);
  ctx.fillText(clockText, pillX + pillW + 20, 25);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '700 11.5px ' + FONT;
  const halfLabel = G.phase === 'fulltime' ? 'FULL-TIME' : G.half === 1 ? '1ST HALF' : '2ND HALF';
  ctx.fillText(halfLabel, pillX + pillW + 21, 44);

  // Controlled player's stamina, far right.
  if (G.controlled && G.phase !== 'title') {
    const sx = VIEW_W - 196;
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '700 11px ' + FONT;
    ctx.fillText('STAMINA', sx, 17);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    roundRect(ctx, sx, 25, 150, 9, 4.5);
    ctx.fill();
    const st = clamp(G.controlled.stamina, 0, 1);
    ctx.fillStyle = st > 0.35 ? '#06d6a0' : '#ef476f';
    roundRect(ctx, sx, 25, 150 * st, 9, 4.5);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '600 11.5px ' + FONT;
    ctx.fillText(G.controlled.name, sx, 45);
  }
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.font = '600 12px ' + FONT;
  ctx.fillText(G.muted ? 'M sound off' : 'M sound on', VIEW_W - 20, 17);
}

function drawKitChip(ctx, cx, cy, team) {
  ctx.fillStyle = team.shirt;
  roundRect(ctx, cx - 11, cy - 11, 22, 22, 5);
  ctx.fill();
  ctx.fillStyle = team.trim;
  ctx.fillRect(cx - 11, cy - 1.6, 22, 3.2);
}

function drawCommentary(ctx, G) {
  ctx.fillStyle = 'rgba(10,13,24,0.9)';
  ctx.fillRect(0, VIEW_H - 34, VIEW_W, 34);
  ctx.fillStyle = '#ffd166';
  ctx.font = '800 12px ' + FONT;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('LIVE', 22, VIEW_H - 17);
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '600 15px ' + FONT;
  ctx.fillText(G.commentary, 66, VIEW_H - 17);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.font = '600 12px ' + FONT;
  ctx.fillText('WASD move · J pass/tackle · K through · hold L shoot · Space switch · Shift sprint', VIEW_W - 20, VIEW_H - 17);
}

function drawBanner(ctx, G) {
  const b = G.banner;
  const isGoal = b.title === 'GOAL!';
  const pop = isGoal ? 1 + Math.max(0, b.t - 3.25) * 0.55 : 1;
  ctx.save();
  ctx.translate(VIEW_W / 2, isGoal ? 300 : 168);
  ctx.scale(pop, pop);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 ' + (isGoal ? 92 : 44) + 'px ' + FONT;
  const w = Math.max(ctx.measureText(b.title).width, 340) + 90;
  ctx.fillStyle = isGoal ? 'rgba(122,32,18,0.88)' : 'rgba(10,14,24,0.82)';
  roundRect(ctx, -w / 2, isGoal ? -78 : -52, w, isGoal ? 156 : 104, 20);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(b.title, 0, isGoal ? -26 : -16);
  ctx.font = '700 ' + (isGoal ? 25 : 19) + 'px ' + FONT;
  ctx.fillStyle = '#ffd166';
  ctx.fillText(b.sub, 0, isGoal ? 38 : 24);
  ctx.restore();
}

function drawTitle(ctx, G, ui) {
  ctx.fillStyle = 'rgba(8,10,20,0.58)';
  ctx.fillRect(0, 56, VIEW_W, VIEW_H - 90);
  const panelX = 330;
  const panelY = 92;
  const panelW = 620;
  const panelH = 500;
  ctx.fillStyle = 'rgba(16,20,36,0.94)';
  roundRect(ctx, panelX, panelY, panelW, panelH, 22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = '800 15px ' + FONT;
  ctx.fillText('· THE 7-A-SIDE FINAL ·', VIEW_W / 2, panelY + 38);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 58px ' + FONT;
  ctx.fillText('EMBERFIELD CUP', VIEW_W / 2, panelY + 86);

  // The two clubs, kit chips and names.
  ctx.font = '800 25px ' + FONT;
  drawKitChip(ctx, VIEW_W / 2 - 196, panelY + 140, TEAMS[0]);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(TEAMS[0].name, VIEW_W / 2 - 176, panelY + 141);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 22px ' + FONT;
  ctx.fillText('v', VIEW_W / 2, panelY + 141);
  drawKitChip(ctx, VIEW_W / 2 + 92, panelY + 140, TEAMS[1]);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 25px ' + FONT;
  ctx.fillText(TEAMS[1].name, VIEW_W / 2 + 112, panelY + 141);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.68)';
  ctx.font = '600 15.5px ' + FONT;
  ctx.fillText('Two halves, change of ends. Pass to shape the move —', VIEW_W / 2, panelY + 182);
  ctx.fillText('press, tackle and finish past a keeper who dives.', VIEW_W / 2, panelY + 204);

  // Controls, two columns.
  const controls = [
    ['WASD / arrows', 'move'],
    ['Shift', 'sprint (stamina)'],
    ['Mouse', 'aim pass & shot'],
    ['J / click', 'pass · tackle'],
    ['K', 'through ball'],
    ['Hold L', 'charged shot'],
    ['Space', 'switch player'],
    ['P pause · M mute · R restart', ''],
  ];
  ctx.font = '600 15px ' + FONT;
  controls.forEach((row, i) => {
    const col = i % 2;
    const line = Math.floor(i / 2);
    const x = VIEW_W / 2 - 252 + col * 268;
    const y = panelY + 244 + line * 27;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd166';
    ctx.font = '800 15px ' + FONT;
    ctx.fillText(row[0], x, y);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '600 15px ' + FONT;
    ctx.fillText(row[1], x + 118, y);
  });

  // Difficulty and start buttons.
  for (const btn of UI.difficultyButtons) {
    const active = G.difficultyIndex === btn.index;
    const hover = ui.mouse && inside(ui.mouse, btn);
    ctx.fillStyle = active ? '#d8432f' : hover ? '#2b3354' : '#20263f';
    roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 11);
    ctx.fill();
    ctx.strokeStyle = active ? '#ffd166' : 'rgba(255,255,255,0.3)';
    ctx.lineWidth = active ? 2.2 : 1.2;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 16.5px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 1);
  }
  drawBigButton(ctx, UI.startButton, ui);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.font = '600 13px ' + FONT;
  ctx.fillText('or press Enter', VIEW_W / 2, UI.startButton.y + UI.startButton.h + 20);
}

function drawBigButton(ctx, btn, ui) {
  const hover = ui.mouse && inside(ui.mouse, btn);
  ctx.fillStyle = hover ? '#e8543a' : '#d8432f';
  roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 14);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 23px ' + FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 1);
}

function inside(point, rect) {
  return point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h;
}

export function hitButton(point, rect) {
  return inside(point, rect);
}

function drawStatsPanel(ctx, G, heading, isFinal) {
  ctx.fillStyle = 'rgba(8,10,20,0.55)';
  ctx.fillRect(0, 56, VIEW_W, VIEW_H - 90);
  const panelW = 640;
  const panelH = isFinal ? 500 : 430;
  const panelX = VIEW_W / 2 - panelW / 2;
  const panelY = 104;
  ctx.fillStyle = 'rgba(16,20,36,0.95)';
  roundRect(ctx, panelX, panelY, panelW, panelH, 22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = '800 15px ' + FONT;
  ctx.fillText(heading.toUpperCase(), VIEW_W / 2, panelY + 36);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px ' + FONT;
  ctx.fillText(TEAMS[0].name + '  ' + G.score[0] + '–' + G.score[1] + '  ' + TEAMS[1].name, VIEW_W / 2, panelY + 86);
  if (G.banner) {
    ctx.fillStyle = '#ffd166';
    ctx.font = '700 19px ' + FONT;
    ctx.fillText(G.banner.sub, VIEW_W / 2, panelY + 128);
  }

  const poss = possessionShare(G);
  const rows = [
    ['Possession', poss[0] + '%', poss[1] + '%'],
    ['Shots', G.stats[0].shots, G.stats[1].shots],
    ['On target', G.stats[0].onTarget, G.stats[1].onTarget],
    ['Passes completed', G.stats[0].passDone + '/' + G.stats[0].passes, G.stats[1].passDone + '/' + G.stats[1].passes],
    ['Tackles won', G.stats[0].tackles, G.stats[1].tackles],
  ];
  rows.forEach((row, i) => {
    const y = panelY + 178 + i * 42;
    if (i % 2 === 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      roundRect(ctx, panelX + 36, y - 18, panelW - 72, 36, 9);
      ctx.fill();
    }
    ctx.font = '800 21px ' + FONT;
    ctx.fillStyle = '#ffb59d';
    ctx.textAlign = 'right';
    ctx.fillText(String(row[1]), VIEW_W / 2 - 130, y);
    ctx.fillStyle = '#9fd8e8';
    ctx.textAlign = 'left';
    ctx.fillText(String(row[2]), VIEW_W / 2 + 130, y);
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.font = '600 16.5px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(row[0], VIEW_W / 2, y);
  });

  if (isFinal) {
    drawBigButton(ctx, UI.rematchButton, {});
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.font = '600 13px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('or press Enter', VIEW_W / 2, UI.rematchButton.y + UI.rematchButton.h + 18);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '600 15px ' + FONT;
    ctx.fillText('Second half coming up — teams change ends…', VIEW_W / 2, panelY + panelH - 34);
  }
}

function drawPause(ctx, G) {
  ctx.fillStyle = 'rgba(8,10,20,0.55)';
  ctx.fillRect(0, 56, VIEW_W, VIEW_H - 90);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 52px ' + FONT;
  ctx.fillText('Paused', VIEW_W / 2, 300);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '600 18px ' + FONT;
  ctx.fillText('P or Esc to resume · R to restart · M for sound', VIEW_W / 2, 348);
  ctx.fillText(
    TEAMS[0].name + ' ' + G.score[0] + '–' + G.score[1] + ' ' + TEAMS[1].name + ' · ' + formatClock(G.clock),
    VIEW_W / 2,
    382,
  );
}
