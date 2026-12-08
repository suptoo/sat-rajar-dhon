// Headless smoke test: boots the real game modules with a stubbed canvas and a
// scripted player, then asserts the chapter can be finished end to end.
// Run with: npm test
import assert from 'node:assert/strict';

// --- Minimal browser environment -------------------------------------------
const calls = { total: 0 };
const gradient = () => ({ addColorStop() {} });
const ctx = new Proxy({}, {
  get(target, prop) {
    if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return gradient;
    if (prop === 'measureText') return () => ({ width: 40 });
    if (prop === 'getImageData') return () => ({ data: new Uint8ClampedArray(4) });
    if (prop === 'fillRect' || prop === 'fillText' || prop === 'drawImage') return () => { calls.total += 1; };
    if (prop in target) return target[prop];
    return () => {};
  },
  set(target, prop, value) { target[prop] = value; return true; },
});

const canvas = {
  width: 1280, height: 720, dataset: {},
  getContext: () => ctx,
  addEventListener() {}, setPointerCapture() {}, releasePointerCapture() {},
  classList: { add() {}, remove() {} },
  getBoundingClientRect: () => ({ width: 1180, height: 664 }),
};

const store = new Map();
const liveStatus = { textContent: '' };
globalThis.window = {
  addEventListener() {},
  devicePixelRatio: 1,
  AudioContext: undefined,
  setTimeout,
  clearTimeout,
  localStorage: {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => { store.set(key, String(value)); },
  },
};
globalThis.document = {
  querySelector: (selector) => {
    if (selector === '#game') return canvas;
    if (selector === '#live-status') return liveStatus;
    return null;
  },
  querySelectorAll: () => [],
  addEventListener() {},
  hidden: false,
  body: { classList: { add() {} } },
};
globalThis.Image = class {
  constructor() { this.complete = false; this.naturalWidth = 0; this.naturalHeight = 0; }
  set src(value) { this._src = value; }
};
globalThis.requestAnimationFrame = () => {};

const { Game } = await import('../src/game.js');
const { FIXED_STEP, FLOOR_Y } = await import('../src/config.js');
const { LEVEL } = await import('../src/level.js');

const game = new Game();
const input = {
  left: false, right: false, jump: false, jumpPressed: false, sprint: false,
  attack: false, lightning: false, confirm: false, restart: false, pause: false, mute: false,
};
const resetInput = () => Object.assign(input, {
  left: false, right: false, jump: false, jumpPressed: false, sprint: false,
  attack: false, lightning: false, confirm: false, restart: false, pause: false, mute: false,
});
const step = (overrides = {}) => {
  // Mirror the browser input layer: a tap only exists for a single frame.
  input.jumpPressed = false;
  resetInput();
  Object.assign(input, overrides);
  game.update(FIXED_STEP, input);
  game.render(ctx);
  assert.ok(Number.isFinite(game.player.x) && Number.isFinite(game.player.y), 'player position must stay finite');
};

// --- Level integrity --------------------------------------------------------
assert.equal(LEVEL.bosses.length, 3, 'chapter has three bosses');
for (const boss of LEVEL.bosses) {
  const [from, to] = boss.arena;
  assert.ok(boss.x > from && boss.x < to, `${boss.name} spawns inside its arena`);
}
// Boss arenas must be fightable ground, not a pit.
for (const boss of LEVEL.bosses) {
  const [from, to] = boss.arena;
  const blockStart = LEVEL.gaps.find((gap) => gap.x + gap.w > from && gap.x < to);
  assert.equal(blockStart, undefined, `${boss.name}'s arena must not contain a bottomless gap`);
}
assert.ok(LEVEL.checkpoints.length >= 6, 'level has enough checkpoints');
assert.ok(LEVEL.width > 10000, 'level is a full-length chapter');

// --- Boot sequence ----------------------------------------------------------
step({ confirm: true });
assert.equal(game.state, 'dialogue', 'menu opens the story card');
while (game.state !== 'playing') step({ confirm: true });

// Checkpoint lanterns save local progress.
const firstCheckpoint = LEVEL.checkpoints[0];
game.player.x = firstCheckpoint.x + 10;
game.player.y = FLOOR_Y - game.player.h;
for (let i = 0; i < 4; i += 1) step();
assert.ok(game.activatedCheckpoints.has(firstCheckpoint.x), 'first lantern activates');
assert.ok(store.get('guptodhon.checkpoint.v2'), 'progress is stored');

// --- Automated playthrough --------------------------------------------------
let frames = 0;
let maxX = 0;
const limit = 60 * 60 * 25;
while (frames < limit && game.state !== 'win') {
  frames += 1;
  const player = game.player;
  if (game.state === 'dialogue') { step({ confirm: true }); continue; }
  if (game.state === 'menu') { step({ confirm: true }); continue; }
  if (game.state === 'gameover') { step({ confirm: true }); continue; }
  if (game.state === 'paused') { step({ confirm: true }); continue; }

  const enemies = game.enemies.filter((enemy) => enemy.alive);
  let target = null;
  let distance = Infinity;
  for (const enemy of enemies) {
    const d = Math.hypot(enemy.cx - player.cx, enemy.cy - player.cy);
    if (d < distance) { target = enemy; distance = d; }
  }
  const verticalGap = target ? Math.abs(target.cy - player.cy) : 0;
  const engaging = target && distance < 200 && verticalGap < 90;

  let right = true;
  let left = false;
  let jump = false;
  let jumpPressed = false;
  let attack = false;
  if (engaging) {
    right = player.cx < target.cx - 40;
    left = player.cx > target.cx + 40;
    attack = distance < 130;
  } else if (target && distance < 200 && verticalGap >= 90) {
    right = player.cx <= target.cx + 20;
    left = player.cx > target.cx + 20;
  } else if (target && distance < 600 && verticalGap < 120) {
    left = player.cx > target.cx;
    right = !left;
    attack = distance < 150;
  } else {
    // Probe ahead for spikes, chasms and falling blocks.
    const probe = player.x + player.w / 2 + 90;
    for (const spike of LEVEL.spikes) {
      if (probe > spike.x - 30 && probe < spike.x + spike.w + 30) { jump = true; jumpPressed = true; }
    }
    for (const gap of LEVEL.gaps) {
      if (probe > gap.x - 40 && probe < gap.x + gap.w + 40) { jump = true; jumpPressed = true; }
    }
  }
  step({
    right, left, jump, jumpPressed, attack,
    lightning: player.wand && target && distance < 320,
    sprint: !engaging,
  });
  maxX = Math.max(maxX, player.x);
}

assert.equal(game.state, 'win', `chapter should be completable (reached x=${maxX.toFixed(0)} of ${LEVEL.width})`);
assert.equal(game.bossesFelled, 3, 'all three bosses defeated');
assert.ok(game.player.wand, 'Golden Wand awarded');
assert.ok(game.player.score > 0, 'score accumulates');
assert.ok(calls.total > 1000, 'rendering executed');

// --- Save/resume ------------------------------------------------------------
const resumed = new Game();
resumed.beginRun(true);
while (resumed.state === 'dialogue') {
  resumed.update(FIXED_STEP, { ...input, confirm: true });
}
assert.equal(resumed.state, 'playing', 'resume skips the menu');
assert.ok(resumed.player.x > 0, 'resume places the player at the saved lantern');

// --- Clean up timers --------------------------------------------------------
console.log(`smoke test passed: chapter cleared in ${(frames * FIXED_STEP).toFixed(1)}s of simulated play, max x ${maxX.toFixed(0)}, score ${game.player.score}.`);
process.exit(0);
