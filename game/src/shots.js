// Sunset Strikers — deterministic screenshot states.
// ?shot=start|play|goal|end&seed=1 stages the real game at a fixed
// moment so every screenshot is a true render of the game's own code,
// reproducible run after run. In shot mode the clock is frozen, so the
// crowd, the ball trail and the confetti never move between takes.
//
// Every shot shows the full checklist at a glance: the marked pitch,
// both goals, both teams, the ball, the scoreboard and the clock.

import { PITCH, mulberry32 } from './config.js';
import { goalMouth, pitchCenterY } from './state.js';

export const SHOT_TIME = 1.5;

export function parseShotQuery() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot) return null;
  return { name: shot, seed: Number(params.get('seed') || 1) };
}

function setScore(state, home, away, elapsed) {
  state.scoreHome = home;
  state.scoreAway = away;
  state.elapsed = elapsed;
}

export function applyShot(state, shot) {
  if (!shot) return false;
  state.started = true;
  state.frozen = true;
  state.time = SHOT_TIME;
  state.screen = 'play';
  state.phase = 'play';
  state.phaseTimer = 0;
  const rand = mulberry32(shot.seed || 1);
  switch (shot.name) {
    case 'start':
      // Title card over the live scene: both teams lined up for
      // kick-off, the ball on the centre spot, 0–0 at 00:00.
      state.screen = 'title';
      setScore(state, 0, 0, 0);
      state.ball.owner = state.players.find((p) => p.team === 'home' && p.role === 'FW');
      state.ball.x = PITCH.x + PITCH.w / 2;
      state.ball.y = pitchCenterY();
      break;
    case 'play': {
      // Mid-match: 1–0, 34:12 on the clock, a pass travelling across
      // midfield with the receiver making a run.
      setScore(state, 1, 0, 45.2);
      state.stats.shotsHome = 4;
      state.stats.shotsAway = 2;
      state.stats.passes = 11;
      state.stats.tackles = 3;
      const mf = state.players.find((p) => p.team === 'home' && p.role === 'MF');
      const fw = state.players.find((p) => p.team === 'home' && p.role === 'FW');
      mf.x = PITCH.x + PITCH.w * 0.42;
      mf.y = pitchCenterY() - 60;
      fw.x = PITCH.x + PITCH.w * 0.68;
      fw.y = pitchCenterY() + 30;
      state.ball.owner = null;
      state.ball.passTarget = fw;
      state.ball.x = PITCH.x + PITCH.w * 0.52;
      state.ball.y = pitchCenterY() - 18;
      state.ball.vx = 420;
      state.ball.vy = 90;
      state.ball.trail = [];
      for (let i = 0; i < 12; i++) {
        state.ball.trail.push({
          x: state.ball.x - i * 14,
          y: state.ball.y - i * 4,
        });
      }
      void rand;
      break;
    }
    case 'goal': {
      // The goal moment: 2–1, the ball in the net, GOAL! on the board,
      // the crowd on its feet and confetti in the air.
      setScore(state, 2, 1, 78.4);
      state.stats.shotsHome = 9;
      state.stats.shotsAway = 6;
      state.stats.passes = 24;
      state.stats.tackles = 8;
      state.phase = 'goal';
      state.banner = { text: 'GOAL!', sub: 'Sunset Strikers score!', timer: 1 };
      state.crowdExcitement = 1;
      const mouth = goalMouth();
      state.ball.owner = null;
      state.ball.x = PITCH.x + PITCH.w + 14;
      state.ball.y = mouth.cy - 10;
      state.ball.vx = 0;
      state.ball.vy = 0;
      state.confetti = [];
      for (let i = 0; i < 70; i++) {
        state.confetti.push({
          x: PITCH.x + PITCH.w - 40 - rand() * 260,
          y: mouth.cy - 120 + rand() * 240,
          vx: 0,
          vy: 0,
          colour: ['#f59e0b', '#14b8a6', '#f8fafc', '#fbbf24'][i % 4],
          life: 1,
          size: 3 + rand() * 4,
        });
      }
      break;
    }
    case 'end':
      // Full time: 3–2, the final whistle blown, restart offered.
      setScore(state, 3, 2, 120);
      state.stats.shotsHome = 12;
      state.stats.shotsAway = 9;
      state.stats.passes = 31;
      state.stats.tackles = 12;
      state.stats.saves = 4;
      state.screen = 'end';
      state.phase = 'end';
      state.ball.x = PITCH.x + PITCH.w * 0.55;
      state.ball.y = pitchCenterY() + 80;
      break;
    default:
      return false;
  }
  return true;
}
