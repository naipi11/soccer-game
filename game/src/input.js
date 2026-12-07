// Sunset Strikers — keyboard and mouse input.
// One file, one job: turn keys and pointer moves into a movement
// direction, a sprint flag, an aim point, and shoot / pass / switch
// actions the main loop can act on.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouseX: 640,
    mouseY: 360,
    mouseActive: false,
    mouseActiveAt: 0,
    clicked: null,
    shootQueued: false,
    passQueued: false,
    switchQueued: false,
    startQueued: false,
    restartQueued: false,
    pauseQueued: false,
    muteQueued: false,
  };

  function canvasPoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * 1280,
      y: ((clientY - rect.top) / rect.height) * 720,
    };
  }

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (e.repeat) return;
    input.keys.add(k);
    if (k === ' ' || k === 'j') input.shootQueued = true;
    if (k === 'x' || k === 'k') input.passQueued = true;
    if (k === 'tab') {
      e.preventDefault();
      input.switchQueued = true;
    }
    if (k === 'enter') input.startQueued = true;
    if (k === 'r') input.restartQueued = true;
    if (k === 'p') input.pauseQueued = true;
    if (k === 'm') input.muteQueued = true;
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.key.toLowerCase());
  });
  canvas.addEventListener('pointermove', (e) => {
    const pt = canvasPoint(e.clientX, e.clientY);
    input.mouseX = pt.x;
    input.mouseY = pt.y;
    input.mouseActive = true;
    input.mouseActiveAt = performance.now();
  });
  canvas.addEventListener('pointerdown', (e) => {
    const pt = canvasPoint(e.clientX, e.clientY);
    input.mouseX = pt.x;
    input.mouseY = pt.y;
    input.mouseActive = true;
    input.mouseActiveAt = performance.now();
    input.clicked = pt;
    if (e.button === 0) input.shootQueued = true;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  return input;
}

// WASD or arrows; returns a unit vector (or 0,0 when idle).
export function moveDirection(input) {
  let x = 0;
  let y = 0;
  if (input.keys.has('a') || input.keys.has('arrowleft')) x -= 1;
  if (input.keys.has('d') || input.keys.has('arrowright')) x += 1;
  if (input.keys.has('w') || input.keys.has('arrowup')) y -= 1;
  if (input.keys.has('s') || input.keys.has('arrowdown')) y += 1;
  if (x === 0 && y === 0) return { x: 0, y: 0 };
  const len = Math.hypot(x, y);
  return { x: x / len, y: y / len };
}

export function isSprinting(input) {
  return input.keys.has('shift');
}

// Aim follows the mouse when it has moved recently, otherwise the
// opponent's goal — so keyboard-only play still shoots on target.
export function aimPoint(input, state) {
  const fresh = performance.now() - input.mouseActiveAt < 3000;
  if (input.mouseActive && fresh) return { x: input.mouseX, y: input.mouseY };
  // Keyboard-only play shoots at the opponent's goal (home attacks right).
  void state;
  return { x: 1210, y: 374 };
}

export function consumeQueued(input) {
  const out = {
    shoot: input.shootQueued,
    pass: input.passQueued,
    switch: input.switchQueued,
    start: input.startQueued,
    restart: input.restartQueued,
    pause: input.pauseQueued,
    mute: input.muteQueued,
    clicked: input.clicked,
  };
  input.shootQueued = false;
  input.passQueued = false;
  input.switchQueued = false;
  input.startQueued = false;
  input.restartQueued = false;
  input.pauseQueued = false;
  input.muteQueued = false;
  input.clicked = null;
  return out;
}
