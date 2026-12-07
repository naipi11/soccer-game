// Sunset Strikers — team AI: formation, pressing, passing, shooting.
// One file, one job: decide where every player who is not under the
// player's control runs, and what the AI does with the ball.

import { GOAL, PITCH, clamp, distance } from './config.js';
import { goalMouth } from './state.js';
import { passBall, shootBall } from './physics.js';

const BASE_SPEED = 178;
const GK_SPEED = 205;

function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) {
    p.vx *= 0.8;
    p.vy *= 0.8;
    return;
  }
  const s = Math.min(speed, (d / dt) * 0.9 + 40);
  p.vx = (dx / d) * s;
  p.vy = (dy / d) * s;
  p.facing = Math.atan2(dy, dx);
}

function attackGoalX(team) {
  return team === 'home' ? PITCH.x + PITCH.w : PITCH.x;
}

function nearestOpponent(state, p) {
  let best = null;
  let bestD = Infinity;
  for (const q of state.players) {
    if (q.team === p.team) continue;
    const d = distance(p.x, p.y, q.x, q.y);
    if (d < bestD) {
      bestD = d;
      best = q;
    }
  }
  return { player: best, dist: bestD };
}

function goalkeeperTick(state, p, dt) {
  const ball = state.ball;
  const mouth = goalMouth();
  const myLine = p.team === 'home' ? PITCH.x + 16 : PITCH.x + PITCH.w - 16;
  const ballComing = (p.team === 'home' && ball.vx < -120) || (p.team === 'away' && ball.vx > 120);
  const ballClose = distance(p.x, p.y, ball.x, ball.y) < 200;
  if (!ball.owner && ballComing && ballClose) {
    // Dive out to meet a shot heading for the goal.
    moveToward(p, ball.x, ball.y, GK_SPEED + 40, dt);
    return;
  }
  const guardY = clamp(ball.y, mouth.top + 8, mouth.bottom - 8);
  moveToward(p, myLine, guardY, GK_SPEED, dt);
}

function carrierTick(state, p, dt) {
  const ball = state.ball;
  const goalX = attackGoalX(p.team);
  const mouth = goalMouth();
  const distGoal = distance(p.x, p.y, goalX, mouth.cy);
  const press = nearestOpponent(state, p);
  // Shoot from inside the box when the angle is there.
  if (distGoal < 270 && p.shootCooldown <= 0) {
    const aimY = mouth.cy + (Math.random() - 0.5) * 70;
    shootBall(state, p, goalX, aimY, 620);
    p.shootCooldown = 2.2;
    return;
  }
  // Pressed hard? Lay it off to a teammate instead of losing it.
  if (press.dist < 42 && p.passCooldown <= 0) {
    const mate = state.players.find((q) => q.team === p.team && q !== p && q.role === 'MF');
    if (mate) {
      passBall(state, p, mate.x, mate.y);
      p.passCooldown = 1.6;
      return;
    }
  }
  // Dribble at goal, veering away from the nearest defender.
  let tx = goalX;
  let ty = mouth.cy;
  if (press.player && press.dist < 70) {
    const away = Math.atan2(p.y - press.player.y, p.x - press.player.x);
    tx = p.x + Math.cos(away) * 60 + (goalX - p.x) * 0.4;
    ty = p.y + Math.sin(away) * 60;
  }
  moveToward(p, tx, ty, BASE_SPEED + 12, dt);
  void ball;
}

function supportTick(state, p, dt) {
  const ball = state.ball;
  const owner = ball.owner;
  const myTeamHasIt = owner && owner.team === p.team;
  const ballLoose = !owner;
  // Closest outfield player to a loose ball goes and wins it.
  if (ballLoose) {
    const mates = state.players.filter((q) => q.team === p.team && q.role !== 'GK');
    const closest = mates.reduce((a, b) =>
      distance(a.x, a.y, ball.x, ball.y) < distance(b.x, b.y, ball.x, ball.y) ? a : b,
    );
    if (closest === p) {
      moveToward(p, ball.x, ball.y, BASE_SPEED + 22, dt);
      return;
    }
  }
  if (myTeamHasIt) {
    // Make a run: push up-field of the carrier, wide of the ball.
    const dir = p.team === 'home' ? 1 : -1;
    const tx = clamp(owner.x + dir * 150, PITCH.x + 40, PITCH.x + PITCH.w - 40);
    const ty = clamp(p.anchorY + (ball.y - (PITCH.y + PITCH.h / 2)) * 0.35, PITCH.y + 40, PITCH.y + PITCH.h - 40);
    moveToward(p, tx, ty, BASE_SPEED, dt);
    return;
  }
  // Opponent has it: the nearest player presses, the rest fall back
  // goal-side of the ball and hold their shape.
  const mates = state.players.filter((q) => q.team === p.team && q.role !== 'GK');
  const closest = mates.reduce((a, b) =>
    distance(a.x, a.y, ball.x, ball.y) < distance(b.x, b.y, ball.x, ball.y) ? a : b,
  );
  if (closest === p) {
    moveToward(p, ball.x, ball.y, BASE_SPEED + 26, dt);
    return;
  }
  const shift = (ball.x - (PITCH.x + PITCH.w / 2)) * 0.22;
  const shiftY = (ball.y - (PITCH.y + PITCH.h / 2)) * 0.3;
  moveToward(p, p.anchorX + shift, p.anchorY + shiftY, BASE_SPEED, dt);
}

export function stepAI(state, dt) {
  for (const p of state.players) {
    if (p.controlled) continue;
    // Stamina: AI sprints only when chasing, and recovers on the jog.
    const chasing = state.ball.owner && state.ball.owner.team !== p.team;
    p.sprinting = chasing && distance(p.x, p.y, state.ball.x, state.ball.y) < 160;
    if (p.role === 'GK') {
      goalkeeperTick(state, p, dt);
    } else if (state.ball.owner === p) {
      carrierTick(state, p, dt);
    } else {
      supportTick(state, p, dt);
    }
  }
}

export { GOAL };
