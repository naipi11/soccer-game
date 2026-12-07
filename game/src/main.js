// Sunset Strikers — the game loop.
// One file, one job: own the frame, step the match in fixed slices,
// route the player's input to the controlled striker, and hand the
// state to the renderer. The match can be won, lost, drawn — and it
// always ends at the final whistle.

import { PITCH } from './config.js';
import { createMatch, controlledPlayer, matchClock, resetForKickoff, switchToNearestHome, timeLeft } from './state.js';
import { stepAI } from './ai.js';
import { passBall, separatePlayers, shootBall, stepBall, stepPossession, afterGoalKickoff } from './physics.js';
import { render } from './render.js';
import { aimPoint, consumeQueued, createInput, isSprinting, moveDirection } from './input.js';
import { playCheer, playClick, playKick, playPass, playSave, playWhistle, unlockAudio } from './audio.js';
import { applyShot, parseShotQuery } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const state = createMatch(1);
const input = createInput(canvas);
const shot = parseShotQuery();
const shotStaged = applyShot(state, shot);

let lastNow = performance.now();
let accumulator = 0;
const STEP = 1 / 60;
let goalScoredAt = 0;

function startMatch() {
  state.screen = 'play';
  state.started = true;
  state.phase = 'kickoff';
  state.phaseTimer = 1.0;
  unlockAudio();
  playWhistle(state.muted, 1);
}

function restartMatch() {
  const fresh = createMatch(1);
  Object.assign(state, fresh);
  // Keep the same object identity so window.__sunset.state stays live.
  state.screen = 'play';
  state.started = true;
  state.phase = 'kickoff';
  state.phaseTimer = 1.0;
  unlockAudio();
  playWhistle(state.muted, 1);
}

function endMatch() {
  state.screen = 'end';
  state.phase = 'end';
  playWhistle(state.muted, 3);
}

function stepControlled(dt, queued) {
  const p = controlledPlayer(state);
  if (!p || state.ball.owner !== p) {
    // The controlled player still runs to the ball when it is loose.
    if (p) movePlayer(p, dt, moveDirection(input), isSprinting(input));
    return;
  }
  const dir = moveDirection(input);
  movePlayer(p, dt, dir, isSprinting(input));
  if (dir.x !== 0 || dir.y !== 0) p.facing = Math.atan2(dir.y, dir.x);
  if (queued.shoot && p.kickCooldown <= 0) {
    const aim = aimPoint(input, state);
    shootBall(state, p, aim.x, aim.y, 640);
    playKick(state.muted);
  } else if (queued.pass && p.passCooldown <= 0) {
    const aim = aimPoint(input, state);
    if (passBall(state, p, aim.x, aim.y)) playPass(state.muted);
  }
  if (queued.switch) switchToNearestHome(state);
}

function movePlayer(p, dt, dir, sprint) {
  const wantSprint = sprint && p.stamina > 1 && (dir.x !== 0 || dir.y !== 0);
  const speed = wantSprint ? 262 : 185;
  p.sprinting = wantSprint;
  if (wantSprint) p.stamina = Math.max(0, p.stamina - 26 * dt);
  else p.stamina = Math.min(100, p.stamina + 11 * dt);
  p.vx = dir.x * speed;
  p.vy = dir.y * speed;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.x = Math.max(PITCH.x + 12, Math.min(PITCH.x + PITCH.w - 12, p.x));
  p.y = Math.max(PITCH.y + 12, Math.min(PITCH.y + PITCH.h - 12, p.y));
}

function stepMatch(dt) {
  const queued = consumeQueued(input);
  if (queued.mute) state.muted = !state.muted;
  if (queued.restart && (state.screen === 'end' || state.screen === 'play')) {
    restartMatch();
    return;
  }
  if (state.screen === 'title') {
    if (queued.start || queued.clicked) startMatch();
    return;
  }
  if (state.screen === 'end') return;
  if (queued.pause) state.paused = !state.paused;
  if (state.paused) return;
  if (queued.switch) switchToNearestHome(state);

  // Timers.
  if (state.banner) {
    state.banner.timer -= dt;
    if (state.banner.timer <= 0) state.banner = null;
  }
  state.crowdExcitement = Math.max(0.25, state.crowdExcitement - dt * 0.25);
  for (const c of state.confetti) {
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.vy += 260 * dt;
    c.life -= dt;
  }
  state.confetti = state.confetti.filter((c) => c.life > 0);

  if (state.phase === 'kickoff') {
    state.phaseTimer -= dt;
    state.elapsed += dt;
    if (state.elapsed >= state.duration) {
      state.elapsed = state.duration;
      endMatch();
      return;
    }
    if (state.phaseTimer <= 0) state.phase = 'play';
    // Hold everyone still for the whistle, then play.
    stepPossession(state, dt);
    return;
  }
  if (state.phase === 'goal') {
    state.phaseTimer -= dt;
    state.elapsed += dt;
    stepBall(state, dt, null);
    if (state.elapsed >= state.duration) {
      state.elapsed = state.duration;
      endMatch();
      return;
    }
    if (state.phaseTimer <= 0) afterGoalKickoff(state);
    return;
  }

  state.elapsed += dt;
  if (state.elapsed >= state.duration) {
    state.elapsed = state.duration;
    endMatch();
    return;
  }

  stepControlled(dt, queued);
  stepAI(state, dt);
  // Integrate AI players (the controlled one already moved).
  for (const p of state.players) {
    if (p.controlled) continue;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.x = Math.max(PITCH.x + 12, Math.min(PITCH.x + PITCH.w - 12, p.x));
    p.y = Math.max(PITCH.y + 12, Math.min(PITCH.y + PITCH.h - 12, p.y));
    // AI stamina: sprinting drains, jogging restores.
    if (p.sprinting) p.stamina = Math.max(0, p.stamina - 22 * dt);
    else p.stamina = Math.min(100, p.stamina + 10 * dt);
  }
  const prevScore = state.scoreHome + state.scoreAway;
  stepBall(state, dt, (team) => {
    goalScoredAt = state.time;
    void goalScoredAt;
    playCheer(state.muted);
    void team;
  });
  stepPossession(state, dt);
  separatePlayers(state);
  if (state.scoreHome + state.scoreAway > prevScore) {
    // A goal was just scored: the cheer already played in stepBall.
  }
  // A goalkeeper who smothers a fast shot gets a save on the board.
  void playSave;
}

function frame(now) {
  requestAnimationFrame(frame);
  const dtReal = Math.min(0.1, (now - lastNow) / 1000);
  lastNow = now;
  if (!state.frozen) {
    state.time += dtReal;
    accumulator += dtReal;
    let guard = 0;
    while (accumulator >= STEP && guard < 5) {
      stepMatch(STEP);
      accumulator -= STEP;
      guard += 1;
    }
    if (guard >= 5) accumulator = 0;
  }
  render(ctx, state);
}

window.__sunset = {
  state,
  input,
  startMatch,
  restartMatch,
  matchClock: () => matchClock(state),
  timeLeft: () => timeLeft(state),
  version: 'sunset-strikers-1',
};
void shotStaged;
requestAnimationFrame(frame);
