import { WIDTH, HEIGHT, FIXED_STEP } from './config.js';
import { Game } from './game.js';
import { AudioEngine } from './audio.js';

const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d', { alpha: false });
const audio = new AudioEngine();
const game = new Game(audio);
window.__guptodhon = { game, audio };

const held = new Set();
const tapped = new Set();
const actionKeys = new Map([
  ['Space', 'attack'],
  ['KeyZ', 'lightning'],
  ['KeyJ', 'attack'],
  ['KeyK', 'lightning'],
  ['Enter', 'confirm'],
  ['KeyR', 'restart'],
  ['Escape', 'pause'],
  ['KeyP', 'pause'],
  ['KeyM', 'mute'],
]);

let previousTime = 0;
let accumulator = 0;
let dpr = 1;

function resizeCanvas() {
  // The canvas always renders at the authored 1280x720 (times device pixel
  // ratio) and CSS scales it to the frame, so gameplay coordinates stay fixed.
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(WIDTH * dpr);
  canvas.height = Math.round(HEIGHT * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = true;
}

function keyToAction(code) {
  if (code === 'KeyA' || code === 'ArrowLeft') return 'left';
  if (code === 'KeyD' || code === 'ArrowRight') return 'right';
  if (code === 'KeyW' || code === 'ArrowUp') return 'jump';
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'sprint';
  return actionKeys.get(code) || null;
}

function unlockAudio() {
  audio.unlock();
}

window.addEventListener('keydown', (event) => {
  const action = keyToAction(event.code);
  if (!action) return;
  event.preventDefault();
  unlockAudio();
  if (action === 'jump') {
    held.add('jump');
    if (!event.repeat) tapped.add('jumpPressed');
  } else if (['attack', 'lightning', 'confirm', 'restart', 'pause', 'mute'].includes(action)) {
    if (!event.repeat) tapped.add(action);
  } else {
    held.add(action);
  }
}, { passive: false });

window.addEventListener('keyup', (event) => {
  const action = keyToAction(event.code);
  if (action) held.delete(action);
});

window.addEventListener('blur', () => {
  held.clear();
  tapped.clear();
  if (game.state === 'playing') game.state = 'paused';
});

document.addEventListener('visibilitychange', () => {
  accumulator = 0;
  previousTime = 0;
  if (document.hidden) {
    held.clear();
    tapped.clear();
    if (game.state === 'playing') game.state = 'paused';
    audio.suspend();
  }
});

// Touch / pointer buttons.
for (const button of document.querySelectorAll('[data-hold], [data-tap]')) {
  const hold = button.dataset.hold;
  const tap = button.dataset.tap;
  const press = (event) => {
    event.preventDefault();
    unlockAudio();
    button.setPointerCapture?.(event.pointerId);
    if (hold) {
      held.add(hold);
      button.classList.add('is-down');
      if (hold === 'jump') tapped.add('jumpPressed');
    }
    if (tap) tapped.add(tap);
    // Tapping the screen advances menus, dialogue and the end screens.
    if (tap === 'attack' && game.state !== 'playing') tapped.add('confirm');
  };
  const release = (event) => {
    event.preventDefault();
    if (hold) held.delete(hold);
    button.classList.remove('is-down');
  };
  button.addEventListener('pointerdown', press);
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
  button.addEventListener('lostpointercapture', release);
}

canvas.addEventListener('pointerdown', () => {
  // Any tap resumes audio (autoplay policy) and advances non-gameplay screens.
  unlockAudio();
  if (game.state !== 'playing') tapped.add('confirm');
});

document.querySelector('#mute-btn')?.addEventListener('click', () => {
  unlockAudio();
  game.toggleMute();
});
document.querySelector('#fullscreen-btn')?.addEventListener('click', () => {
  const frame = document.querySelector('.game-frame');
  if (!document.fullscreenElement) frame?.requestFullscreen?.().catch(() => {});
  else document.exitFullscreen?.().catch(() => {});
});

window.addEventListener('resize', resizeCanvas);
resizeCanvas();
game.announce('Game ready. Press Enter to begin.');

function step() {
  const input = {
    left: held.has('left'),
    right: held.has('right'),
    jump: held.has('jump'),
    jumpPressed: tapped.has('jumpPressed'),
    sprint: held.has('sprint'),
    attack: tapped.has('attack'),
    lightning: tapped.has('lightning'),
    confirm: tapped.has('confirm'),
    restart: tapped.has('restart'),
    pause: tapped.has('pause'),
    mute: tapped.has('mute'),
  };
  game.update(FIXED_STEP, input);
  // One-shot presses only fire for a single simulation step.
  for (const key of ['attack', 'lightning', 'confirm', 'restart', 'pause', 'mute', 'jumpPressed']) {
    tapped.delete(key);
  }
}

function frame(timestamp) {
  requestAnimationFrame(frame);
  if (!previousTime) previousTime = timestamp;
  const elapsed = Math.min((timestamp - previousTime) / 1000, 0.25);
  previousTime = timestamp;
  accumulator += elapsed;

  let steps = 0;
  while (accumulator >= FIXED_STEP && steps < 5) {
    step();
    accumulator -= FIXED_STEP;
    steps += 1;
  }
  if (steps === 5) accumulator = 0;

  game.render(ctx);

}

requestAnimationFrame(frame);

// A subtle nudge if the page is loaded over file:// where ES modules are blocked.
if (location.protocol === 'file:') {
  document.body.classList.add('needs-server');
}
