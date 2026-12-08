// Keyboard and mouse state. Movement is WASD/arrows; the mouse aims
// passes and shots (an arrow shows the aim), and clicks work the menus.
// Action keys are edge-triggered queues the match drains each tick.

import { VIEW_W, VIEW_H, toPitchX, toPitchY } from './config.js';

const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  ShiftLeft: 'sprint', ShiftRight: 'sprint',
  KeyJ: 'pass', KeyZ: 'pass',
  KeyK: 'through', KeyX: 'through',
  KeyL: 'shoot', KeyC: 'shoot',
  Space: 'switch',
  Enter: 'confirm',
  KeyP: 'pause', Escape: 'pause',
  KeyM: 'mute',
  KeyR: 'restart',
  Digit1: 'diff1', Digit2: 'diff2', Digit3: 'diff3',
};

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.down = new Set();
    this.pressed = new Set(); // edges since last drain
    this.released = new Set();
    this.mouseX = VIEW_W / 2;
    this.mouseY = VIEW_H / 2;
    this.mouseSeen = false;
    this.clicks = [];
    this.anyGesture = false;

    window.addEventListener('keydown', (e) => {
      const action = KEYMAP[e.code];
      if (!action) return;
      e.preventDefault();
      this.anyGesture = true;
      if (!this.down.has(action)) this.pressed.add(action);
      this.down.add(action);
    });
    window.addEventListener('keyup', (e) => {
      const action = KEYMAP[e.code];
      if (!action) return;
      e.preventDefault();
      this.down.delete(action);
      this.released.add(action);
    });
    window.addEventListener('blur', () => {
      this.down.clear();
    });
    canvas.addEventListener('mousemove', (e) => {
      const p = this.toView(e);
      this.mouseX = p.x;
      this.mouseY = p.y;
      this.mouseSeen = true;
    });
    canvas.addEventListener('mousedown', (e) => {
      const p = this.toView(e);
      this.mouseX = p.x;
      this.mouseY = p.y;
      this.mouseSeen = true;
      this.anyGesture = true;
      this.clicks.push({ x: p.x, y: p.y, button: e.button });
      if (e.button === 0) this.pressed.add('pass');
      if (e.button === 2) this.pressed.add('shoot');
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  toView(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * VIEW_W,
      y: ((e.clientY - rect.top) / rect.height) * VIEW_H,
    };
  }

  // Movement vector in pitch space, normalised; {0,0} when idle.
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.down.has('left')) x -= 1;
    if (this.down.has('right')) x += 1;
    if (this.down.has('up')) y -= 1;
    if (this.down.has('down')) y += 1;
    const len = Math.hypot(x, y);
    if (len > 0) {
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  aimPoint() {
    return { x: toPitchX(this.mouseX), y: toPitchY(this.mouseY) };
  }

  takePressed(action) {
    if (!this.pressed.has(action)) return false;
    this.pressed.delete(action);
    return true;
  }

  takeReleased(action) {
    if (!this.released.has(action)) return false;
    this.released.delete(action);
    return true;
  }

  isDown(action) {
    return this.down.has(action);
  }

  takeClick() {
    return this.clicks.length ? this.clicks.shift() : null;
  }

  endTick() {
    this.pressed.clear();
    this.released.clear();
    this.clicks.length = 0;
  }
}
