// Shared tuning values. Kept in one place so the whole game can be balanced
// without hunting through gameplay code.

export const WIDTH = 1280;
export const HEIGHT = 720;
export const FLOOR_Y = 578;
export const TILE = 64;
export const FIXED_STEP = 1 / 60;

export const PHYSICS = {
  gravity: 2050,
  maxFall: 1300,
  jumpVelocity: -820,
  jumpCut: -300,
  maxRun: 355,
  maxSprint: 470,
  groundAccel: 2600,
  airAccel: 1650,
  groundFriction: 2400,
  airFriction: 460,
  coyoteTime: 0.12,
  jumpBuffer: 0.14,
};

export const PLAYER = {
  width: 58,
  height: 140,
  maxHp: 100,
  invulnTime: 0.9,
  attackCooldown: 0.3,
  attackWindow: 0.2,
  comboWindow: 0.62,
  comboDamage: [26, 26, 42],
  comboReach: [96, 96, 122],
  contactCooldown: 0.85,
};

export const COLORS = {
  ink: '#130d20',
  cream: '#f6edda',
  gold: '#f0c86c',
  paleGold: '#ffe9a4',
  lavender: '#c6a5e7',
  muted: '#b7acc8',
  red: '#e45c59',
};

export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
export const approach = (value, target, maxDelta) =>
  value < target ? Math.min(value + maxDelta, target) : Math.max(value - maxDelta, target);
export const intersects = (a, b) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

export function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

// Small deterministic PRNG so scenery is stable between frames and reloads.
export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function shadeColor(hex, amount) {
  const raw = hex.replace('#', '');
  if (raw.length !== 6) return hex;
  const n = parseInt(raw, 16);
  const r = clamp(((n >> 16) & 255) + amount, 0, 255);
  const g = clamp(((n >> 8) & 255) + amount, 0, 255);
  const b = clamp((n & 255) + amount, 0, 255);
  return `rgb(${r},${g},${b})`;
}

export function formatScore(value) {
  return String(Math.max(0, Math.round(value))).padStart(6, '0');
}

export function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  return `${String(minutes).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}
