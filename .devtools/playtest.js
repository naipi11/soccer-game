// Sunset Strikers — automated playtest + screenshot taker.
// Serves game/ on :8080, plays the game with real keys and clicks in
// headless Chromium, checks for console errors and failed requests,
// then takes the 4 deterministic screenshots from ?shot= states.
// Run: node .devtools/playtest.js   (from the repo root)

const { chromium } = require('playwright-core');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const SHOTS = JSON.parse(fs.readFileSync(path.join(ROOT, 'shots.json'), 'utf8'));
const BASE = 'http://127.0.0.1:8080';

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  const server = spawn('node', ['serve.ts', '--port', '8080'], {
    cwd: ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let serverLog = '';
  server.stdout.on('data', (d) => (serverLog += d));
  server.stderr.on('data', (d) => (serverLog += d));

  const errors = [];
  const failedRequests = [];
  const requests = [];
  try {
    await sleep(1200);
    const browser = await chromium.launch({
      executablePath: path.join(
        process.env.HOME,
        '.cache/ms-playwright/chromium-1255/chrome-linux64/chrome',
      ),
      args: ['--no-sandbox'],
    });
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('requestfailed', (r) => failedRequests.push(`${r.url()} ${r.failure()?.errorText}`));
    page.on('request', (r) => requests.push(r.url()));

    const state = async () => page.evaluate(() => {
      const s = window.__sunset.state;
      const controlled = s.players.find((p) => p.controlled);
      return {
        screen: s.screen,
        phase: s.phase,
        scoreHome: s.scoreHome,
        scoreAway: s.scoreAway,
        elapsed: Math.round(s.elapsed * 10) / 10,
        clock: window.__sunset.matchClock(),
        ballOwner: s.ball.owner ? `${s.ball.owner.team}-${s.ball.owner.num}` : null,
        ballX: Math.round(s.ball.x),
        ballY: Math.round(s.ball.y),
        controlled: controlled ? `${controlled.team}-${controlled.num}` : null,
        controlledStamina: controlled ? Math.round(controlled.stamina) : null,
        stats: { ...s.stats },
        banner: s.banner ? s.banner.text : null,
      };
    });
    const check = (name, cond, extra = '') => {
      console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
      if (!cond) errors.push(`check failed: ${name}`);
    };

    await page.goto(BASE + '/', { waitUntil: 'networkidle' });
    await sleep(600);
    let st = await state();
    check('title screen shows', st.screen === 'title', JSON.stringify(st.screen));
    check('scoreboard starts 0-0 at 00:00', st.scoreHome === 0 && st.scoreAway === 0 && st.clock === '00:00', JSON.stringify(st));

    // Kick off with a click, wait out the 1s kick-off phase.
    await page.mouse.click(640, 360);
    await sleep(1300);
    st = await state();
    check('click starts the match', st.screen === 'play' && st.phase === 'play', JSON.stringify(st));
    check('home striker has the ball at kick-off', st.ballOwner === 'home-5', JSON.stringify(st.ballOwner));

    // Dribble: hold D for a moment, the carrier must move right.
    const xBefore = st.ballX;
    await page.keyboard.down('d');
    await sleep(500);
    await page.keyboard.up('d');
    st = await state();
    check('dribbling moves the ball', st.ballX > xBefore + 20, `${xBefore} -> ${st.ballX}`);

    // Sprint drains stamina.
    const stamBefore = st.controlledStamina;
    await page.keyboard.down('Shift');
    await page.keyboard.down('d');
    await sleep(900);
    await page.keyboard.up('d');
    await page.keyboard.up('Shift');
    st = await state();
    check('sprint drains stamina', st.controlledStamina < stamBefore, `${stamBefore} -> ${st.controlledStamina}`);

    // Pass: put the carrier midfield, press X, a pass must leave his feet.
    await page.evaluate(() => {
      const s = window.__sunset.state;
      const c = s.players.find((p) => p.controlled);
      c.x = 640; c.y = 360; c.vx = 0; c.vy = 0;
      s.ball.owner = c;
    });
    const passesBefore = st.stats.passes;
    await page.keyboard.press('x');
    await sleep(400);
    st = await state();
    check('pass leaves the carrier', st.stats.passes === passesBefore + 1, JSON.stringify(st.stats));

    // Shoot and score: carrier close to goal, keeper pulled away, click
    // on the goal mouth. The shot itself must do the scoring.
    await page.evaluate(() => {
      const s = window.__sunset.state;
      const c = s.players.find((p) => p.controlled);
      c.x = 1050; c.y = 374; c.vx = 0; c.vy = 0; c.kickCooldown = 0;
      s.ball.owner = c;
      const gk = s.players.find((p) => p.team === 'away' && p.role === 'GK');
      gk.y = 200;
    });
    await page.mouse.click(1240, 360);
    await sleep(700);
    st = await state();
    check('shot scores a goal', st.scoreHome === 1, JSON.stringify(st));
    check('goal banner shows', st.banner === 'GOAL!', JSON.stringify(st.banner));

    // The match restarts from the centre spot after the celebration.
    await sleep(2600);
    st = await state();
    check('kick-off restarts after a goal', (st.phase === 'play' || st.phase === 'kickoff') && st.scoreHome === 1 && st.ballOwner === 'away-5', JSON.stringify(st));

    // The clock runs.
    const tBefore = st.elapsed;
    await sleep(2000);
    st = await state();
    check('match clock advances', st.elapsed > tBefore + 1, `${tBefore} -> ${st.elapsed}`);

    // Fast-forward to the final whistle and check the match can end.
    await page.evaluate(() => { window.__sunset.state.elapsed = 119; });
    await sleep(2500);
    st = await state();
    check('match ends at full time', st.screen === 'end', JSON.stringify(st));

    // Restart from the full-time screen.
    await page.keyboard.press('r');
    await sleep(500);
    st = await state();
    check('R restarts from full time', st.screen === 'play' && st.scoreHome === 0 && st.scoreAway === 0, JSON.stringify(st));

    // ---- screenshots from the deterministic ?shot= states ----
    for (const shot of SHOTS) {
      await page.goto(`${BASE}/${shot.query}`, { waitUntil: 'networkidle' });
      await sleep(700);
      const out = path.join(ROOT, 'screenshots', shot.name);
      await page.screenshot({ path: out, type: 'jpeg', quality: 80 });
      const bytes = fs.statSync(out).size;
      console.log(`SHOT  ${shot.name} — ${bytes} bytes (max 262144)`);
      if (bytes > 262144) errors.push(`screenshot too big: ${shot.name}`);
    }

    const external = requests.filter((u) => !u.startsWith(BASE));
    console.log(`\nrequests made: ${requests.length} (external: ${external.length})`);
    for (const u of requests) console.log(`  ${u}`);
    console.log(`console errors: ${errors.length}`);
    for (const e of errors) console.log(`  ${e}`);
    console.log(`failed requests: ${failedRequests.length}`);
    for (const f of failedRequests) console.log(`  ${f}`);
    console.log(`server log: ${serverLog.trim()}`);

    await browser.close();
  } finally {
    server.kill();
  }
  console.log(errors.length === 0 && failedRequests.length === 0 ? '\nPLAYTEST OK' : '\nPLAYTEST HAD FAILURES');
  process.exit(errors.length === 0 && failedRequests.length === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
