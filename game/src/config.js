// Emberfield Cup: shared constants — pitch geometry, the two invented
// clubs, their 7-a-side formations, and the difficulty ladder.

export const VIEW_W = 1280;
export const VIEW_H = 720;

// The pitch in metres. The whole pitch is always on screen, so a move can
// be shaped with passes rather than chased with a scrolling camera.
export const PITCH = {
  length: 84, // goal line to goal line (x)
  width: 54, // touchline to touchline (y)
  goalHalf: 3.7, // half the goal mouth
  goalDepth: 2.4,
  boxDepth: 13,
  boxHalf: 16,
  sixDepth: 5,
  sixHalf: 9,
  spot: 9.5, // penalty spot distance from the goal line
  circle: 8.5, // centre circle radius
  cornerArc: 1.4,
};

// Screen rectangle the pitch lines map onto. Stands and boards live in the
// margin around it; the scoreboard bar sits above.
export const FIELD = { x: 86, y: 118, w: 1108, h: 512 };
export const SCALE_X = FIELD.w / PITCH.length;
export const SCALE_Y = FIELD.h / PITCH.width;

export function toScreenX(x) {
  return FIELD.x + (x + PITCH.length / 2) * SCALE_X;
}
export function toScreenY(y) {
  return FIELD.y + (y + PITCH.width / 2) * SCALE_Y;
}
export function toPitchX(px) {
  return (px - FIELD.x) / SCALE_X - PITCH.length / 2;
}
export function toPitchY(py) {
  return (py - FIELD.y) / SCALE_Y - PITCH.width / 2;
}

export const TEAMS = [
  {
    id: 0,
    name: 'Emberfield',
    short: 'EMB',
    shirt: '#d8432f',
    shirtDark: '#a82c1e',
    trim: '#ffd166',
    shorts: '#2b2135',
    socks: '#d8432f',
    keeper: '#f2b134',
    skinTones: ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac', '#a9713f', '#6b4423'],
    hair: ['#241a12', '#4a2f1b', '#101010', '#6e4a2f', '#2e2e2e', '#3b2416', '#151515'],
    players: [
      { name: 'Tobin Ash', role: 'GK', num: 1 },
      { name: 'Rhea Voss', role: 'DF', num: 4 },
      { name: 'Milo Hart', role: 'DF', num: 5 },
      { name: 'Sana Iqbal', role: 'MF', num: 8 },
      { name: 'Jude Lark', role: 'MF', num: 10 },
      { name: 'Petra Sol', role: 'FW', num: 9 },
      { name: 'Owen Fenn', role: 'FW', num: 11 },
    ],
  },
  {
    id: 1,
    name: 'Northmere',
    short: 'NOR',
    shirt: '#1f7a8c',
    shirtDark: '#155e6b',
    trim: '#eaf6f6',
    shorts: '#f4f1e6',
    socks: '#1f7a8c',
    keeper: '#7c4dff',
    skinTones: ['#ffdbac', '#8d5524', '#f1c27d', '#c68642', '#e0ac69', '#6b4423', '#a9713f'],
    hair: ['#101010', '#241a12', '#d9c27a', '#2e2e2e', '#4a2f1b', '#151515', '#6e4a2f'],
    players: [
      { name: 'Ivo Brandt', role: 'GK', num: 1 },
      { name: 'Cato Lind', role: 'DF', num: 3 },
      { name: 'Maren Sy', role: 'DF', num: 6 },
      { name: 'Felix Ard', role: 'MF', num: 7 },
      { name: 'Noor Hale', role: 'MF', num: 8 },
      { name: 'Silas Rey', role: 'FW', num: 9 },
      { name: 'Ada Kroll', role: 'FW', num: 10 },
    ],
  },
];

// Formation anchors as fractions of the half-pitch: x runs from a team's
// own goal (-1) to the far goal (+1), y across the width (-1..1). They are
// mirrored when a team defends the other end after half-time.
export const FORMATION = [
  { x: -0.97, y: 0 }, // GK
  { x: -0.62, y: -0.42 }, // DF
  { x: -0.62, y: 0.42 }, // DF
  { x: -0.18, y: -0.5 }, // MF
  { x: -0.18, y: 0.5 }, // MF
  { x: 0.28, y: -0.3 }, // FW
  { x: 0.28, y: 0.3 }, // FW
];

export const DIFFICULTY = [
  { id: 'friendly', label: 'Friendly', oppSpeed: 0.9, press: 0.75, shot: 0.8, keeper: 0.82, think: 0.42 },
  { id: 'league', label: 'League', oppSpeed: 0.99, press: 1.0, shot: 1.0, keeper: 1.0, think: 0.3 },
  { id: 'cup', label: 'Cup Final', oppSpeed: 1.07, press: 1.22, shot: 1.16, keeper: 1.14, think: 0.2 },
];

export const HALF_SECONDS = 90; // real seconds per half; the clock shows 45'
export const BALL_RADIUS = 0.34;
export const PLAYER_RADIUS = 0.62;
