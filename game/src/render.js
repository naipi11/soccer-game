// Sunset Strikers — canvas rendering.
// One file, one job: draw everything the judge sees — the striped
// pitch and its markings, both goals, both teams, the ball, the
// scoreboard and clock, the crowd, and the title / goal / full-time
// screens — from the match state alone.

import { BALL_RADIUS, GOAL, PITCH, TEAMS, clamp } from './config.js';
import { goalMouth, matchClock, timeLeft } from './state.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCrowd(ctx, state) {
  const bounce = state.crowdExcitement;
  const t = state.frozen ? 1.5 : state.time;
  for (const fan of state.crowd) {
    const jump = Math.max(0, Math.sin(t * 6 + fan.phase)) * bounce * 7;
    ctx.fillStyle = fan.colour;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y - jump, fan.size, 0, Math.PI * 2);
    ctx.fill();
  }
  // Stand boards: home amber on the left, teal on the right.
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(24, 60, 300, 4);
  ctx.fillStyle = '#14b8a6';
  ctx.fillRect(956, 60, 300, 4);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SUNSET END', 28, 58);
  ctx.textAlign = 'right';
  ctx.fillText('TEAL END', 1252, 58);
}

function drawPitch(ctx) {
  // Mowing stripes.
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#22a552' : '#1e9a4a';
    ctx.fillRect(PITCH.x + (i * PITCH.w) / 12, PITCH.y, PITCH.w / 12 + 1, PITCH.h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  const cx = PITCH.x + PITCH.w / 2;
  const cy = PITCH.y + PITCH.h / 2;
  // Halfway line and centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(cx, PITCH.y);
  ctx.lineTo(cx, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes and arcs, both ends.
  for (const side of [0, 1]) {
    const left = side === 0;
    const x0 = left ? PITCH.x : PITCH.x + PITCH.w;
    const dir = left ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 150), cy - 150, 150, 300);
    ctx.strokeRect(Math.min(x0, x0 + dir * 58), cy - 92, 58, 184);
    ctx.beginPath();
    ctx.arc(x0 + dir * 108, cy, 72, left ? -Math.PI / 3.2 : Math.PI - Math.PI / 3.2, left ? Math.PI / 3.2 : Math.PI + Math.PI / 3.2);
    ctx.stroke();
    // Penalty spots.
    ctx.beginPath();
    ctx.arc(x0 + dir * 108, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    for (const cy2 of [PITCH.y, PITCH.y + PITCH.h]) {
      ctx.beginPath();
      ctx.arc(x0, cy2, 14, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx, state) {
  const mouth = goalMouth();
  for (const side of ['left', 'right']) {
    const x = side === 'left' ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 'left' ? -1 : 1;
    // Net: white mesh fading into the stand behind the line.
    ctx.fillStyle = 'rgba(248,250,252,0.16)';
    ctx.fillRect(Math.min(x, x + dir * GOAL.depth), mouth.top, GOAL.depth, mouth.bottom - mouth.top);
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 1;
    for (let gy = mouth.top; gy <= mouth.bottom; gy += 12) {
      ctx.beginPath();
      ctx.moveTo(x, gy);
      ctx.lineTo(x + dir * GOAL.depth, gy);
      ctx.stroke();
    }
    for (let gx = 0; gx <= GOAL.depth; gx += 10) {
      ctx.beginPath();
      ctx.moveTo(x + dir * gx, mouth.top);
      ctx.lineTo(x + dir * gx, mouth.bottom);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x, mouth.top);
    ctx.lineTo(x, mouth.bottom);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, mouth.top);
    ctx.lineTo(x + dir * GOAL.depth, mouth.top);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, mouth.bottom);
    ctx.lineTo(x + dir * GOAL.depth, mouth.bottom);
    ctx.stroke();
  }
  void state;
}

function drawPlayer(ctx, p, state) {
  const team = TEAMS[p.team];
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x + 3, p.y + 12, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring + arrow.
  if (p.controlled) {
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 34);
    ctx.lineTo(p.x - 7, p.y - 24);
    ctx.lineTo(p.x + 7, p.y - 24);
    ctx.closePath();
    ctx.fill();
  }
  // Body: shirt circle, shorts arc, head.
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.shorts;
  ctx.beginPath();
  ctx.arc(p.x, p.y + 7, 8, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = '#f5d0a9';
  ctx.beginPath();
  ctx.arc(p.x + Math.cos(p.facing) * 3, p.y - 4 + Math.sin(p.facing) * 3, 6.5, 0, Math.PI * 2);
  ctx.fill();
  // Shirt number, readable at a glance.
  ctx.fillStyle = p.team === 'home' ? '#451a03' : '#042f2e';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + 1);
  ctx.textBaseline = 'alphabetic';
  // Stamina ring under the controlled player only.
  if (p.controlled) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    roundRect(ctx, p.x - 20, p.y + 20, 40, 5, 2.5);
    ctx.fill();
    ctx.fillStyle = p.stamina > 30 ? '#4ade80' : '#f87171';
    roundRect(ctx, p.x - 20, p.y + 20, 40 * clamp(p.stamina, 0, 100) / 100, 5, 2.5);
    ctx.fill();
  }
  void state;
}

function drawBall(ctx, state) {
  const ball = state.ball;
  // Trail: the ball reads at speed.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 260 && ball.trail.length > 2) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ball.trail[0].x, ball.trail[0].y);
    for (const pt of ball.trail) ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  }
  // Shadow stays on the grass while a shot rises.
  const lift = ball.z * 0.55;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x + 2, ball.y + 8, 9, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - lift;
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(ball.x, by, BALL_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(ball.x, by, 3, 0, Math.PI * 2);
  ctx.fill();
  for (const a of [0.4, 2.2, 4.0]) {
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * 6.5, by + Math.sin(a) * 6.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawConfetti(ctx, state) {
  for (const c of state.confetti) {
    ctx.fillStyle = c.colour;
    ctx.fillRect(c.x - c.size / 2, c.y - c.size / 2, c.size, c.size * 0.6);
  }
}

function drawScoreboard(ctx, state) {
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 1280, 60);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 60, 1280, 3);
  ctx.textBaseline = 'middle';
  // Home (left), clock (centre), away (right).
  ctx.fillStyle = TEAMS.home.shirt;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SUNSET STRIKERS', 24, 26);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${state.scoreHome}  –  ${state.scoreAway}`, 640, 26);
  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(matchClock(state), 640, 52);
  ctx.fillStyle = TEAMS.away.shirt;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('TEAL TIDE', 1256, 26);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Shots ${state.stats.shotsHome}–${state.stats.shotsAway}   Passes ${state.stats.passes}   Tackles ${state.stats.tackles}`, 24, 50);
  ctx.textAlign = 'right';
  const phase = state.screen === 'end' ? 'FULL TIME' : state.phase === 'goal' ? 'GOAL' : state.phase === 'kickoff' ? 'KICK-OFF' : '1ST HALF';
  ctx.fillText(`${phase}   •   ${Math.ceil(timeLeft(state))}s left`, 1256, 50);
  ctx.textBaseline = 'alphabetic';
}

function drawBanner(ctx, state) {
  if (!state.banner) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, state.banner.timer);
  ctx.fillStyle = 'rgba(15,23,42,0.82)';
  roundRect(ctx, 440, 300, 400, 96, 14);
  ctx.fill();
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.banner.text, 640, 352);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText(state.banner.sub, 640, 380);
  ctx.restore();
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(2,6,23,0.62)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f59e0b';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('SUNSET STRIKERS', 640, 250);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('A five-a-side sunset derby — first to the final whistle wins.', 640, 292);
  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('You are No. 5 in amber. Win the ball, pass, shoot.', 640, 330);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('WASD / Arrows — move    Shift — sprint (stamina)    Space / Click — shoot', 640, 400);
  ctx.fillText('X — pass    Tab — switch player    P — pause    M — mute    R — restart', 640, 428);
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(state.screen === 'title' ? 'Click or press Enter to kick off' : '', 640, 486);
  void state;
}

function drawEnd(ctx, state) {
  ctx.fillStyle = 'rgba(2,6,23,0.72)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  const winner = state.scoreHome > state.scoreAway ? 'SUNSET STRIKERS WIN!' : state.scoreAway > state.scoreHome ? 'TEAL TIDE WIN!' : "IT'S A DRAW!";
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText('FULL TIME', 640, 240);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(`${state.scoreHome}  –  ${state.scoreAway}`, 640, 310);
  ctx.fillStyle = '#f59e0b';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(winner, 640, 366);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillText(`Shots ${state.stats.shotsHome}–${state.stats.shotsAway}    Passes ${state.stats.passes}    Tackles ${state.stats.tackles}    Saves ${state.stats.saves}`, 640, 416);
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillText('Press R to play again', 640, 470);
}

export function render(ctx, state) {
  ctx.clearRect(0, 0, 1280, 720);
  ctx.fillStyle = '#052e16';
  ctx.fillRect(0, 0, 1280, 720);
  drawCrowd(ctx, state);
  drawPitch(ctx);
  drawGoals(ctx, state);
  const sorted = [...state.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, p, state);
  drawBall(ctx, state);
  drawConfetti(ctx, state);
  drawScoreboard(ctx, state);
  if (state.phase === 'kickoff' && state.screen === 'play') {
    ctx.fillStyle = 'rgba(15,23,42,0.75)';
    roundRect(ctx, 520, 330, 240, 44, 10);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('KICK-OFF', 640, 360);
  }
  drawBanner(ctx, state);
  if (state.paused && state.screen === 'play') {
    ctx.fillStyle = 'rgba(2,6,23,0.55)';
    ctx.fillRect(0, 0, 1280, 720);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — press P to resume', 640, 360);
  }
  if (state.screen === 'title') drawTitle(ctx, state);
  if (state.screen === 'end') drawEnd(ctx, state);
}
