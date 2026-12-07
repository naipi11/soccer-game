// Sunset Strikers — match state.
// One file, one job: build a fresh match, reset it for kick-off, and
// carry everything the loop, the AI and the renderer need to agree on.

import { BALL_RADIUS, FORMATION, GOAL, MATCH_SECONDS, PITCH, mulberry32 } from './config.js';

export function pitchCenterY() {
  return PITCH.y + PITCH.h / 2;
}

export function goalMouth() {
  const cy = pitchCenterY();
  return { top: cy - GOAL.halfHeight, bottom: cy + GOAL.halfHeight, cy };
}

function makePlayer(team, slot, index) {
  return {
    id: `${team}-${index}`,
    team,
    role: slot.role,
    num: slot.num,
    x: PITCH.x + slot.fx * PITCH.w,
    y: PITCH.y + slot.fy * PITCH.h,
    anchorX: PITCH.x + slot.fx * PITCH.w,
    anchorY: PITCH.y + slot.fy * PITCH.h,
    vx: 0,
    vy: 0,
    facing: team === 'home' ? 0 : Math.PI,
    stamina: 100,
    sprinting: false,
    controlled: false,
    stealTimer: 0,
    stealCooldown: 0,
    kickCooldown: 0,
    shootCooldown: 0,
    passCooldown: 0,
  };
}

function makeCrowd(seed) {
  const rand = mulberry32(seed);
  const crowd = [];
  const colours = ['#f59e0b', '#14b8a6', '#f8fafc', '#fbbf24', '#2dd4bf', '#fca5a5', '#fde68a'];
  for (let i = 0; i < 260; i++) {
    const top = i % 2 === 0;
    crowd.push({
      x: 24 + rand() * 1232,
      y: top ? 66 + rand() * 24 : 662 + rand() * 48,
      colour: colours[Math.floor(rand() * colours.length)],
      phase: rand() * Math.PI * 2,
      size: 3 + rand() * 2.5,
    });
  }
  return crowd;
}

export function createMatch(seed = 1) {
  const players = [];
  for (const team of ['home', 'away']) {
    FORMATION[team].forEach((slot, i) => players.push(makePlayer(team, slot, i)));
  }
  const state = {
    seed,
    screen: 'title',
    phase: 'kickoff',
    phaseTimer: 0,
    started: false,
    paused: false,
    muted: false,
    frozen: false,
    elapsed: 0,
    duration: MATCH_SECONDS,
    scoreHome: 0,
    scoreAway: 0,
    ball: {
      x: PITCH.x + PITCH.w / 2,
      y: pitchCenterY(),
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      owner: null,
      passTarget: null,
      lastTouch: 'home',
      trail: [],
    },
    players,
    crowd: makeCrowd(seed),
    crowdExcitement: 0.25,
    confetti: [],
    banner: null,
    message: 'Click or press Enter to kick off',
    stats: { shotsHome: 0, shotsAway: 0, passes: 0, tackles: 0, saves: 0 },
    shotLog: [],
    time: 0,
  };
  // The home striker starts under the player's control.
  const striker = players.find((p) => p.team === 'home' && p.role === 'FW');
  striker.controlled = true;
  resetForKickoff(state, 'home');
  return state;
}

// Line the teams up and give the named team the ball at the centre spot.
export function resetForKickoff(state, kickoffTeam) {
  for (const p of state.players) {
    p.x = p.anchorX;
    p.y = p.anchorY;
    p.vx = 0;
    p.vy = 0;
    p.stamina = Math.max(p.stamina, 60);
    p.stealTimer = 0;
    p.stealCooldown = 0;
    p.facing = p.team === 'home' ? 0 : Math.PI;
  }
  const kicker = state.players.find((p) => p.team === kickoffTeam && p.role === 'FW');
  state.ball.x = PITCH.x + PITCH.w / 2;
  state.ball.y = pitchCenterY();
  state.ball.z = 0;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.vz = 0;
  state.ball.owner = kicker;
  state.ball.passTarget = null;
  state.ball.lastTouch = kickoffTeam;
  state.ball.trail = [];
  state.phase = 'kickoff';
  state.phaseTimer = 1.0;
}

export function matchClock(state) {
  const total = Math.min(state.elapsed, state.duration);
  const minutes = Math.floor((total / state.duration) * 90);
  const seconds = Math.floor((((total / state.duration) * 90) % 1) * 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function timeLeft(state) {
  return Math.max(0, state.duration - state.elapsed);
}

export function controlledPlayer(state) {
  return state.players.find((p) => p.controlled) ?? null;
}

export function ballOwner(state) {
  return state.ball.owner;
}

// Switch control to the home outfield player nearest the ball.
export function switchToNearestHome(state) {
  const outfield = state.players.filter((p) => p.team === 'home' && p.role !== 'GK');
  let best = null;
  let bestDist = Infinity;
  for (const p of outfield) {
    const d = Math.hypot(p.x - state.ball.x, p.y - state.ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  if (!best) return;
  for (const p of state.players) p.controlled = false;
  best.controlled = true;
}

export function setControlled(state, player) {
  for (const p of state.players) p.controlled = false;
  player.controlled = true;
}
