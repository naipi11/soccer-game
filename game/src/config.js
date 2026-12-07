// Sunset Strikers — pitch, teams and match constants.
// One file, one job: every number that shapes the match lives here so
// tuning the feel never means hunting through the physics or the AI.

export const VIEW = { width: 1280, height: 720 };

// The pitch sits between the scoreboard bar (top) and the crowd band
// (bottom), with a crowd strip above it too.
export const PITCH = { x: 70, y: 96, w: 1140, h: 556 };
export const GOAL = { halfHeight: 62, depth: 30 };
export const HUD = { height: 60 };

// A full match lasts this many real seconds; the clock shows it as
// 90 football minutes so a game fits in one sitting and can still end.
export const MATCH_SECONDS = 120;
export const MATCH_MINUTES = 90;

export const BALL_RADIUS = 9;
export const PLAYER_RADIUS = 15;

// Formation anchors, as fractions of the pitch (home attacks right).
export const FORMATION = {
  home: [
    { role: 'GK', num: 1, fx: 0.03, fy: 0.5 },
    { role: 'DF', num: 2, fx: 0.22, fy: 0.26 },
    { role: 'DF', num: 3, fx: 0.22, fy: 0.74 },
    { role: 'MF', num: 4, fx: 0.45, fy: 0.5 },
    { role: 'FW', num: 5, fx: 0.62, fy: 0.5 },
  ],
  away: [
    { role: 'GK', num: 1, fx: 0.97, fy: 0.5 },
    { role: 'DF', num: 2, fx: 0.78, fy: 0.26 },
    { role: 'DF', num: 3, fx: 0.78, fy: 0.74 },
    { role: 'MF', num: 4, fx: 0.55, fy: 0.5 },
    { role: 'FW', num: 5, fx: 0.38, fy: 0.5 },
  ],
};

export const TEAMS = {
  home: {
    name: 'SUNSET STRIKERS',
    short: 'SUN',
    shirt: '#f59e0b',
    shirtDark: '#b45309',
    shorts: '#fef3c7',
    socks: '#f59e0b',
    attackX: PITCH.x + PITCH.w,
  },
  away: {
    name: 'TEAL TIDE',
    short: 'TEA',
    shirt: '#14b8a6',
    shirtDark: '#0f766e',
    shorts: '#134e4a',
    socks: '#14b8a6',
    attackX: PITCH.x,
  },
};

// Deterministic random numbers (mulberry32) for the crowd and confetti.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}
