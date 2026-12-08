// Emberfield Cup entry point: canvas setup, the fixed-step loop, menu
// input, sound wiring, and the ?shot= / ?demo= / ?seed= hooks used for
// screenshots and headless playtests.

import { VIEW_W, VIEW_H } from './config.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { createGame, updateGame, resetMatch, setDifficulty } from './match.js';
import { rankPassOptions } from './ai.js';
import { drawScene } from './render.js';
import { drawOverlay, UI, hitButton } from './overlay.js';
import { applyShotPreset } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261208;
const G = createGame(seed);
const input = new Input(canvas);
const sound = new SoundBank();

const shot = params.get('shot');
if (shot) applyShotPreset(G, shot);
if (params.get('demo')) {
  G.demo = true;
  resetMatch(G);
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = VIEW_W * dpr;
  canvas.height = VIEW_H * dpr;
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = Math.floor(VIEW_W * scale) + 'px';
  canvas.style.height = Math.floor(VIEW_H * scale) + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function drainSounds() {
  for (const s of G.sounds) {
    if (s.name === 'kick') sound.kick(s.power || 0.4);
    else if (s.name === 'bounce') sound.bounce();
    else if (s.name === 'post') sound.post();
    else if (s.name === 'tackle') sound.tackle();
    else if (s.name === 'whistle') sound.whistle(s.blasts || 1);
    else if (s.name === 'goal') sound.goalRoar();
  }
  G.sounds.length = 0;
  sound.crowdLevel(G.excitement);
}

function menuInput() {
  if (input.anyGesture) sound.ensure();
  if (input.takePressed('mute')) {
    G.muted = !G.muted;
    sound.setMuted(G.muted);
  }
  if (G.phase === 'title') {
    if (input.takePressed('diff1')) setDifficulty(G, 0);
    if (input.takePressed('diff2')) setDifficulty(G, 1);
    if (input.takePressed('diff3')) setDifficulty(G, 2);
    const click = input.takeClick();
    if (click) {
      for (const btn of UI.difficultyButtons) {
        if (hitButton(click, btn)) {
          setDifficulty(G, btn.index);
          sound.uiClick();
        }
      }
      if (hitButton(click, UI.startButton)) {
        sound.ensure();
        resetMatch(G);
      }
    }
    if (input.takePressed('confirm')) {
      sound.ensure();
      resetMatch(G);
    }
  } else if (G.phase === 'fulltime') {
    const click = input.takeClick();
    if ((click && hitButton(click, UI.rematchButton)) || input.takePressed('confirm')) {
      resetMatch(G);
    }
  } else {
    if (input.takePressed('pause') && G.phase === 'play') G.paused = !G.paused;
    if (input.takePressed('restart')) {
      G.paused = false;
      resetMatch(G);
    }
  }
}

function buildUi() {
  const ui = { mouse: { x: input.mouseX, y: input.mouseY }, aim: null, passTarget: null };
  if (input.mouseSeen) ui.aim = input.aimPoint();
  else if (G.shotAim) ui.aim = G.shotAim;
  const owner = G.ball.owner;
  if (owner && owner === G.controlled && ui.aim) {
    if (G.shotPassTarget && !input.mouseSeen) {
      ui.passTarget = G.shotPassTarget;
    } else {
      const angle = Math.atan2(ui.aim.y - owner.y, ui.aim.x - owner.x);
      const options = rankPassOptions(G, owner, angle);
      if (options.length) ui.passTarget = options[0].mate;
    }
  }
  return ui;
}

let last = performance.now();
let accumulator = 0;
let statusTimer = 0;
const STEP = 1 / 60;

function frame(now) {
  requestAnimationFrame(frame);
  let elapsed = (now - last) / 1000;
  last = now;
  if (elapsed > 0.25) elapsed = 0.25;
  menuInput();
  if (G.frozen) {
    G.time += elapsed;
  } else if (!G.paused) {
    accumulator += elapsed;
    let steps = 0;
    while (accumulator >= STEP && steps < 5) {
      updateGame(G, STEP, input);
      accumulator -= STEP;
      steps++;
    }
    if (steps === 5) accumulator = 0;
  }
  drainSounds();
  const ui = buildUi();
  drawScene(ctx, G, ui);
  drawOverlay(ctx, G, ui);
  input.endTick();

  statusTimer -= elapsed;
  if (statusTimer <= 0) {
    statusTimer = 2;
    status.textContent =
      'Emberfield ' + G.score[0] + ', Northmere ' + G.score[1] + '. ' + G.commentary;
  }
}
requestAnimationFrame(frame);

// A handle for headless playtests: step the match without a display and
// read the state back. Harmless in normal play.
window.__emberfield = { G, updateGame, resetMatch };
