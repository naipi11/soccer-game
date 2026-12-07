// Sunset Strikers — ball physics, dribbling, shooting, passing and goals.
// One file, one job: move the ball, decide when a foot wins it, and call
// a goal when the ball crosses the line inside the mouth, low enough.

import { BALL_RADIUS, GOAL, PITCH, clamp, distance } from './config.js';
import { goalMouth, resetForKickoff } from './state.js';

const DRIBBLE_AHEAD = 20;
const STEAL_TIME = 0.45;

export function ballSpeed(state) {
  return Math.hypot(state.ball.vx, state.ball.vy);
}

// A shot rises: give it upward velocity so the shadow separates from the
// ball and the crowd can see it coming.
export function shootBall(state, player, targetX, targetY, power = 640) {
  const ball = state.ball;
  const dx = targetX - ball.x;
  const dy = targetY - ball.y;
  const len = Math.hypot(dx, dy) || 1;
  // A little spread: close-range shots stay on target, long shots can
  // drift wide of the mouth — distance, not luck, decides accuracy.
  const spread = (Math.random() - 0.5) * 10;
  const angle = Math.atan2(dy, dx) + (spread * Math.PI) / 180;
  ball.vx = Math.cos(angle) * power;
  ball.vy = Math.sin(angle) * power;
  ball.vz = 150;
  ball.owner = null;
  ball.passTarget = null;
  ball.lastTouch = player.team;
  player.kickCooldown = 0.3;
  player.facing = angle;
  if (player.team === 'home') state.stats.shotsHome += 1;
  else state.stats.shotsAway += 1;
  state.shotLog.push({ team: player.team, x: ball.x, y: ball.y });
}

// A pass travels to a teammate's feet: pick the teammate most in line
// with the aim direction, lead them slightly, and let the ball slow
// into their control instead of bouncing off.
export function passBall(state, player, aimX, aimY) {
  const mates = state.players.filter((p) => p.team === player.team && p !== player);
  if (mates.length === 0) return false;
  const aimLen = Math.hypot(aimX - player.x, aimY - player.y) || 1;
  const aimDx = (aimX - player.x) / aimLen;
  const aimDy = (aimY - player.y) / aimLen;
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    const dx = m.x - player.x;
    const dy = m.y - player.y;
    const d = Math.hypot(dx, dy) || 1;
    const align = (dx / d) * aimDx + (dy / d) * aimDy;
    const score = align * 2 - d / 500 + (m.role === 'FW' ? 0.15 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  if (!best) return false;
  const ball = state.ball;
  const leadX = best.x + best.vx * 0.25;
  const leadY = best.y + best.vy * 0.25;
  const dx = leadX - ball.x;
  const dy = leadY - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = clamp(300 + d * 0.55, 340, 560);
  ball.vx = (dx / d) * speed;
  ball.vy = (dy / d) * speed;
  ball.vz = 0;
  ball.owner = null;
  ball.passTarget = best;
  ball.lastTouch = player.team;
  player.kickCooldown = 0.25;
  player.passCooldown = 0.4;
  player.facing = Math.atan2(dy, dx);
  state.stats.passes += 1;
  return true;
}

function awardGoal(state, team) {
  if (team === 'home') state.scoreHome += 1;
  else state.scoreAway += 1;
  state.crowdExcitement = 1;
  state.banner = { text: 'GOAL!', sub: team === 'home' ? 'Sunset Strikers score!' : 'Teal Tide score!', timer: 2.2 };
  state.phase = 'goal';
  state.phaseTimer = 2.2;
  const rand = Math.random;
  state.confetti = [];
  const mouth = goalMouth();
  const gx = team === 'home' ? PITCH.x + PITCH.w : PITCH.x;
  for (let i = 0; i < 90; i++) {
    state.confetti.push({
      x: gx + (rand() - 0.5) * 160,
      y: mouth.cy + (rand() - 0.5) * 160,
      vx: (rand() - 0.5) * 260,
      vy: -40 - rand() * 180,
      colour: ['#f59e0b', '#14b8a6', '#f8fafc', '#fbbf24'][i % 4],
      life: 1.4 + rand() * 0.8,
      size: 3 + rand() * 4,
    });
  }
  state.ball.owner = null;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.vz = 0;
}

function checkGoal(state, prevX) {
  const ball = state.ball;
  const mouth = goalMouth();
  if (ball.z > 26) return false;
  if (ball.y < mouth.top || ball.y > mouth.bottom) return false;
  const rightLine = PITCH.x + PITCH.w;
  const leftLine = PITCH.x;
  if (prevX < rightLine && ball.x >= rightLine && ball.vx > 0) {
    awardGoal(state, 'home');
    return true;
  }
  if (prevX > leftLine && ball.x <= leftLine && ball.vx < 0) {
    awardGoal(state, 'away');
    return true;
  }
  return false;
}

function bounceOffWalls(state) {
  const ball = state.ball;
  const mouth = goalMouth();
  const inMouth = ball.y > mouth.top && ball.y < mouth.bottom;
  // Side walls always bounce; the goal lines bounce only outside the
  // mouth, so a shot on target can cross and count.
  if (ball.y - BALL_RADIUS < PITCH.y) {
    ball.y = PITCH.y + BALL_RADIUS;
    ball.vy = Math.abs(ball.vy) * 0.55;
  }
  if (ball.y + BALL_RADIUS > PITCH.y + PITCH.h) {
    ball.y = PITCH.y + PITCH.h - BALL_RADIUS;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }
  if (!inMouth || ball.z > 26) {
    if (ball.x - BALL_RADIUS < PITCH.x) {
      ball.x = PITCH.x + BALL_RADIUS;
      ball.vx = Math.abs(ball.vx) * 0.55;
    }
    if (ball.x + BALL_RADIUS > PITCH.x + PITCH.w) {
      ball.x = PITCH.x + PITCH.w - BALL_RADIUS;
      ball.vx = -Math.abs(ball.vx) * 0.55;
    }
  }
  // Inside the net, kill the ball so it settles instead of rattling out.
  if (inMouth && (ball.x > PITCH.x + PITCH.w + GOAL.depth - 4 || ball.x < PITCH.x - GOAL.depth + 4)) {
    ball.vx *= 0.2;
    ball.vy *= 0.2;
  }
}

export function stepBall(state, dt, onGoal) {
  const ball = state.ball;
  if (ball.owner) {
    // Dribble: the ball rides just ahead of its owner's facing.
    const o = ball.owner;
    ball.x = o.x + Math.cos(o.facing) * DRIBBLE_AHEAD;
    ball.y = o.y + Math.sin(o.facing) * DRIBBLE_AHEAD;
    ball.z = 0;
    ball.vx = o.vx;
    ball.vy = o.vy;
    ball.trail.push({ x: ball.x, y: ball.y });
    if (ball.trail.length > 14) ball.trail.shift();
    return;
  }
  const prevX = ball.x;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0) ball.vz -= 520 * dt;
  if (ball.z <= 0) {
    ball.z = 0;
    ball.vz = 0;
  }
  const friction = Math.pow(0.42, dt);
  ball.vx *= friction;
  ball.vy *= friction;
  if (Math.hypot(ball.vx, ball.vy) < 12) {
    ball.vx = 0;
    ball.vy = 0;
  }
  bounceOffWalls(state);
  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > 14) ball.trail.shift();
  if (checkGoal(state, prevX)) {
    if (onGoal) onGoal(state.ball.lastTouch);
    return;
  }
  // A pass slows into its receiver's feet.
  if (ball.passTarget) {
    const t = ball.passTarget;
    if (distance(ball.x, ball.y, t.x, t.y) < 22 || Math.hypot(ball.vx, ball.vy) < 60) {
      ball.owner = t;
      ball.passTarget = null;
      ball.vx = 0;
      ball.vy = 0;
    }
  }
}

// A loose ball is won by the first player close enough; a defender who
// stays glued to a carrier pokes it loose instead — pressing that pays.
export function stepPossession(state, dt) {
  const ball = state.ball;
  for (const p of state.players) {
    if (p.kickCooldown > 0) p.kickCooldown -= dt;
    if (p.stealCooldown > 0) p.stealCooldown -= dt;
    if (p.passCooldown > 0) p.passCooldown -= dt;
    if (p.shootCooldown > 0) p.shootCooldown -= dt;
  }
  if (ball.owner) {
    const carrier = ball.owner;
    for (const p of state.players) {
      if (p.team === carrier.team || p.stealCooldown > 0) continue;
      if (distance(p.x, p.y, carrier.x, carrier.y) < 17) {
        p.stealTimer += dt;
        if (p.stealTimer >= STEAL_TIME) {
          p.stealTimer = 0;
          p.stealCooldown = 1.2;
          carrier.stealCooldown = 0.6;
          ball.owner = null;
          const angle = Math.atan2(carrier.y - p.y, carrier.x - p.x) + (Math.random() - 0.5);
          ball.vx = Math.cos(angle) * 260;
          ball.vy = Math.sin(angle) * 260;
          ball.vz = 0;
          ball.lastTouch = p.team;
          state.stats.tackles += 1;
        }
      } else {
        p.stealTimer = Math.max(0, p.stealTimer - dt * 2);
      }
    }
    return;
  }
  if (ball.passTarget) return;
  if (Math.hypot(ball.vx, ball.vy) > 320) return;
  for (const p of state.players) {
    if (p.kickCooldown > 0) continue;
    if (distance(p.x, p.y, ball.x, ball.y) < 18) {
      ball.owner = p;
      ball.lastTouch = p.team;
      ball.vx = 0;
      ball.vy = 0;
      if (p.team === 'home' && p.role !== 'GK') {
        for (const q of state.players) q.controlled = false;
        p.controlled = true;
      }
      break;
    }
  }
}

// Keep players inside the pitch and stop them piling into one spot.
export function separatePlayers(state) {
  const ps = state.players;
  for (let i = 0; i < ps.length; i++) {
    for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i];
      const b = ps[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = 26;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
  for (const p of ps) {
    p.x = clamp(p.x, PITCH.x + 12, PITCH.x + PITCH.w - 12);
    p.y = clamp(p.y, PITCH.y + 12, PITCH.y + PITCH.h - 12);
  }
}

export function afterGoalKickoff(state) {
  const conceded = state.scoreHome > state.scoreAway ? 'away' : 'home';
  // The team that conceded restarts: give the kick-off to the side
  // that just let one in (or the trailing side after a home goal).
  const kickoffTeam = state.ball.lastTouch === 'home' ? 'away' : 'home';
  void conceded;
  resetForKickoff(state, kickoffTeam);
}
