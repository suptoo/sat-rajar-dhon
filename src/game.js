const WIDTH = 1280;
const HEIGHT = 720;
const FLOOR_Y = 578;
const TILE = 64;
const MAP_COLUMNS = 150;
const WORLD_WIDTH = MAP_COLUMNS * TILE;
const FIXED_STEP = 1 / 60;
const BOSS_X = [1450, 4380, 7490];
const COLORS = {
  ink: '#130d20', cream: '#f6edda', gold: '#f0c86c', paleGold: '#ffe9a4',
  lavender: '#c6a5e7', muted: '#b7acc8', red: '#e45c59',
};
function loadCharacterArt(filename) {
  const image = new Image();
  image.decoding = 'async';
  image.src = new URL(`../assets/characters/${filename}`, import.meta.url).href;
  return image;
}
const CHARACTER_ART = {
  arindam: loadCharacterArt('arindam.webp'),
  demon: loadCharacterArt('demon-boss.webp'),
  witch: loadCharacterArt('witch-boss.webp'),
};
function drawCharacterArt(ctx, image, centerX, feetY, height, facing, artFacing, bodyAnchor = .3, motion = 0, moving = false) {
  if (!image?.complete || !image.naturalWidth || !image.naturalHeight) return false;
  const width = height * image.naturalWidth / image.naturalHeight;
  const bob = moving ? Math.abs(Math.sin(motion * 12)) * 3.5 : Math.sin(motion * 2.2) * 1.1;
  ctx.save();
  ctx.translate(centerX, 0);
  if (facing !== artFacing) ctx.scale(-1, 1);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(image, -width * bodyAnchor, feetY - height - bob, width, height);
  ctx.restore();
  return true;
}

// The map is a simple grid: # is solid ground, ^ is a spike tile, D is the entrance,
// and B marks a boss chamber. Each cell is one 64px tile.
function createLevelMap() {
  const rows = Array.from({ length: 12 }, () => Array(MAP_COLUMNS).fill('.'));
  for (let x = 0; x < MAP_COLUMNS; x += 1) {
    rows[9][x] = '#'; rows[10][x] = '#'; rows[11][x] = '#';
  }
  for (const col of [17, 18, 26, 27, 48, 49, 70, 71, 98, 99, 121, 122]) rows[8][col] = '^';
  rows[6][4] = 'D';
  for (const x of [22, 68, 116]) rows[6][x] = 'B';
  return rows;
}
const LEVEL_MAP = createLevelMap();
const SPIKES = LEVEL_MAP[8].flatMap((tile, column) => tile === '^' ? [column * TILE + TILE / 2] : []);
const WAVES = [
  { x: 610, type: 'bee', y: 370 }, { x: 920, type: 'warrior' },
  { x: 1270, type: 'bee', y: 330 }, { x: 1940, type: 'bee', y: 390 },
  { x: 2270, type: 'warrior' }, { x: 2690, type: 'warrior' },
  { x: 3140, type: 'khokkhos' }, { x: 3650, type: 'bee', y: 360 },
  { x: 4760, type: 'warrior' }, { x: 5120, type: 'bee', y: 350 },
  { x: 5610, type: 'khokkhos' }, { x: 6040, type: 'warrior' },
  { x: 6570, type: 'bee', y: 330 }, { x: 7010, type: 'khokkhos' },
];
const FALLING_SHAFTS = [2480, 4980, 6250, 7040];
const PLATFORMS = [
  { x: 780, y: 454, w: 208, h: 26 }, { x: 1810, y: 455, w: 224, h: 26 },
  { x: 2960, y: 458, w: 192, h: 26 }, { x: 3950, y: 450, w: 240, h: 26 },
  { x: 5260, y: 458, w: 208, h: 26 }, { x: 6570, y: 448, w: 240, h: 26 },
];

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const approach = (value, target, maxDelta) => value < target ? Math.min(value + maxDelta, target) : Math.max(value - maxDelta, target);
const intersects = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const centerOf = (entity) => ({ x: entity.x + entity.w / 2, y: entity.y + entity.h / 2 });

// Shared hand-drawn human anatomy for Arindam and the people of Patalpuri.
// Character proportions, skin shading, eyes, clothing seams, hands, and boots are
// drawn in a 60x100 local space, then scaled to the character's in-game hitbox.
function drawHumanoid(ctx, options) {
  const { x, y, w, h, facing = 1, time = 0, moving = false, skin = '#c98d69',
    hair = '#30212a', cloth = '#3f668e', trim = '#d8b55d', pants = '#413447',
    robe = false, armor = false, hit = false, crown = false } = options;
  ctx.save();
  ctx.translate(x + (facing < 0 ? w : 0), y);
  ctx.scale((facing < 0 ? -1 : 1) * w / 60, h / 100);
  const step = moving ? Math.sin(time * 13) * 6 : 0;
  const armSwing = moving ? Math.sin(time * 13 + Math.PI) * 4 : 0;
  const skinShade = hit ? '#fff0d4' : skin;
  const torso = hit ? '#fff1d5' : cloth;
  const skinGradient = ctx.createLinearGradient(14, 0, 46, 0);
  skinGradient.addColorStop(0, shadeColor(skinShade, -24));
  skinGradient.addColorStop(.42, skinShade);
  skinGradient.addColorStop(.78, shadeColor(skinShade, 12));
  skinGradient.addColorStop(1, shadeColor(skinShade, -16));

  // Legs and leather boots: rounded silhouettes and overlapping highlights read clearly at game scale.
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.fillStyle = 'rgba(7,5,13,.3)'; ctx.beginPath(); ctx.ellipse(30, 98, 23, 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = pants; ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(24, 65); ctx.lineTo(22 + step, 86); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(37, 65); ctx.lineTo(39 - step, 86); ctx.stroke();
  ctx.strokeStyle = '#282232'; ctx.lineWidth = 12;
  ctx.beginPath(); ctx.moveTo(22 + step, 86); ctx.lineTo(17 + step, 94); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(39 - step, 86); ctx.lineTo(45 - step, 94); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.20)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(19 + step, 90); ctx.lineTo(25 + step, 90); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(41 - step, 90); ctx.lineTo(47 - step, 90); ctx.stroke();

  // Neck, shoulders, arms, and hands.
  ctx.fillStyle = skinGradient; roundRect(ctx, 23, 28, 15, 16, 6); ctx.fill();
  ctx.strokeStyle = torso; ctx.lineWidth = 12;
  ctx.beginPath(); ctx.moveTo(19, 40); ctx.lineTo(11, 56 + armSwing); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(42, 40); ctx.lineTo(49, 55 - armSwing); ctx.stroke();
  ctx.strokeStyle = skinGradient; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(11, 56 + armSwing); ctx.lineTo(15, 66 + armSwing); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(49, 55 - armSwing); ctx.lineTo(46, 65 - armSwing); ctx.stroke();
  ctx.fillStyle = skinGradient; ctx.beginPath(); ctx.arc(15, 67 + armSwing, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(46, 66 - armSwing, 4.5, 0, Math.PI * 2); ctx.fill();

  // Fitted tunic / robe with a shaded side panel.
  const fabric = ctx.createLinearGradient(12, 0, 48, 0);
  fabric.addColorStop(0, hit ? '#fff1d5' : shadeColor(cloth, -18));
  fabric.addColorStop(.48, torso);
  fabric.addColorStop(1, shadeColor(cloth, -28));
  ctx.fillStyle = fabric;
  ctx.beginPath(); ctx.moveTo(19, 36); ctx.quadraticCurveTo(30, 32, 42, 37);
  ctx.lineTo(49, 67); ctx.quadraticCurveTo(30, 72, 11, 67); ctx.closePath(); ctx.fill();
  if (robe) {
    ctx.fillStyle = shadeColor(cloth, -24);
    ctx.beginPath(); ctx.moveTo(15, 53); ctx.lineTo(8, 83); ctx.quadraticCurveTo(30, 91, 52, 82); ctx.lineTo(45, 53); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = trim; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(17, 60); ctx.lineTo(13, 81); ctx.moveTo(43, 60); ctx.lineTo(48, 81); ctx.stroke();
  }
  if (armor) {
    ctx.fillStyle = 'rgba(246,220,161,.22)'; ctx.beginPath(); ctx.moveTo(15, 42); ctx.lineTo(28, 36); ctx.lineTo(33, 47); ctx.lineTo(20, 53); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = trim; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(17, 43); ctx.lineTo(29, 39); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,244,219,.20)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(22, 48); ctx.quadraticCurveTo(26, 55, 23, 62); ctx.moveTo(39, 47); ctx.quadraticCurveTo(35, 55, 39, 61); ctx.stroke();
  ctx.fillStyle = trim; ctx.fillRect(13, 63, 34, 4);
  ctx.fillStyle = shadeColor(trim, -18); roundRect(ctx, 27, 61, 8, 7, 2); ctx.fill();
  ctx.fillStyle = '#f7e8c5'; ctx.fillRect(30, 63, 2, 3);

  // Face: jaw, ear, nose, eyes, brows, and hair silhouette.
  ctx.fillStyle = shadeColor(skinShade, -13); ctx.beginPath(); ctx.ellipse(30, 22, 4, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = skinGradient; ctx.beginPath();
  ctx.moveTo(17, 13); ctx.quadraticCurveTo(17, 3, 30, 4); ctx.quadraticCurveTo(44, 4, 43, 17);
  ctx.lineTo(41, 27); ctx.quadraticCurveTo(37, 35, 30, 36); ctx.quadraticCurveTo(22, 34, 19, 27); ctx.closePath(); ctx.fill();
  ctx.fillStyle = shadeColor(skinShade, 14); ctx.beginPath(); ctx.ellipse(19, 21, 3, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = shadeColor(skinShade, -21); ctx.beginPath(); ctx.moveTo(33, 19); ctx.lineTo(37, 21); ctx.lineTo(33, 23); ctx.fill();
  ctx.fillStyle = 'rgba(255,239,217,.95)'; ctx.beginPath(); ctx.ellipse(35, 18, 3.1, 1.9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#25202a'; ctx.beginPath(); ctx.arc(36, 18, 1.2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#38242a'; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.moveTo(32, 14); ctx.quadraticCurveTo(35, 11, 39, 14); ctx.stroke();
  ctx.strokeStyle = 'rgba(102,56,48,.65)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(33, 29); ctx.quadraticCurveTo(36, 31, 38, 29); ctx.stroke();
  ctx.fillStyle = hair; ctx.beginPath(); ctx.moveTo(17, 18); ctx.quadraticCurveTo(13, 2, 29, 2);
  ctx.quadraticCurveTo(45, 1, 44, 18); ctx.lineTo(40, 13); ctx.lineTo(35, 10);
  ctx.quadraticCurveTo(28, 17, 17, 18); ctx.fill();
  ctx.fillStyle = shadeColor(hair, 13); ctx.beginPath(); ctx.ellipse(25, 7, 8, 3, -.15, Math.PI, Math.PI * 2); ctx.fill();
  if (crown) {
    ctx.fillStyle = trim; ctx.beginPath(); ctx.moveTo(16, 11); ctx.lineTo(18, 1); ctx.lineTo(25, 8); ctx.lineTo(30, -3); ctx.lineTo(36, 8); ctx.lineTo(43, 1); ctx.lineTo(45, 12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b93e4c'; ctx.beginPath(); ctx.arc(30, 7, 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
function shadeColor(hex, amount) {
  const raw = hex.replace('#', '');
  if (raw.length !== 6) return hex;
  const n = parseInt(raw, 16);
  const r = clamp(((n >> 16) & 255) + amount, 0, 255);
  const g = clamp(((n >> 8) & 255) + amount, 0, 255);
  const b = clamp((n & 255) + amount, 0, 255);
  return `rgb(${r},${g},${b})`;
}

class Entity {
  constructor(x, y, w, h) {
    this.x = x; this.y = y; this.w = w; this.h = h;
    this.alive = true;
  }
  get bounds() { return { x: this.x, y: this.y, w: this.w, h: this.h }; }
  update() {}
  draw() {}
}

class Projectile extends Entity {
  constructor(x, y, vx, vy, { hostile = true, damage = 12, color = '#be74ef', radius = 13 } = {}) {
    super(x - radius, y - radius, radius * 2, radius * 2);
    this.vx = vx; this.vy = vy; this.hostile = hostile;
    this.damage = damage; this.color = color; this.life = 4;
  }
  update(dt) {
    this.x += this.vx * dt; this.y += this.vy * dt; this.life -= dt;
    if (this.life <= 0 || this.x < -100 || this.x > WORLD_WIDTH + 100 || this.y < -100 || this.y > HEIGHT + 100) this.alive = false;
  }
  draw(ctx) {
    ctx.save();
    ctx.shadowColor = this.color; ctx.shadowBlur = 20;
    ctx.fillStyle = this.color; ctx.beginPath(); ctx.arc(this.x + this.w / 2, this.y + this.h / 2, this.w * .45, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff1d0'; ctx.beginPath(); ctx.arc(this.x + this.w / 2 - 3, this.y + this.h / 2 - 3, this.w * .16, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

class Enemy extends Entity {
  constructor(x, y, { hp = 45, w = 54, h = 78, speed = 88, damage = 12, tint = '#a8484f' } = {}) {
    super(x, y, w, h);
    this.hp = hp; this.maxHp = hp; this.speed = speed; this.damage = damage;
    this.tint = tint; this.cooldown = 0; this.facing = -1; this.hitFlash = 0;
    this.animTime = 0; this.moving = false; this.vx = 0;
    this.knockbackTimer = 0; this.knockbackVx = 0; this.knockbackVy = 0;
  }
  update(dt, game) {
    const target = centerOf(game.player);
    const dx = target.x - (this.x + this.w / 2);
    this.facing = dx >= 0 ? 1 : -1;
    const airborne = this.y + this.h < FLOOR_Y - 1;
    if (this.knockbackTimer > 0 || airborne) {
      this.knockbackTimer = Math.max(0, this.knockbackTimer - dt);
      if (this.knockbackTimer > 0) this.x += this.knockbackVx * dt;
      else this.x += this.vx * dt;
      this.y += this.knockbackVy * dt; this.knockbackVy += 1250 * dt;
      this.moving = false;
    } else {
      const desired = Math.abs(dx) > this.w * .62 ? Math.sign(dx) * this.speed : 0;
      this.vx = approach(this.vx, desired, (desired ? 560 : 760) * dt);
      this.x += this.vx * dt; this.moving = Math.abs(this.vx) > 10;
      this.y = FLOOR_Y - this.h;
    }
    if (this.y + this.h >= FLOOR_Y) { this.y = FLOOR_Y - this.h; this.knockbackVy = 0; }
    this.x = clamp(this.x, 0, WORLD_WIDTH - this.w);
    this.animTime += dt;
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.hitFlash = Math.max(0, this.hitFlash - dt);
  }
  hit(damage, sourceX = this.x) {
    this.hp -= damage; this.hitFlash = .13;
    this.knockbackTimer = .2; this.knockbackVx = (this.x + this.w / 2 < sourceX ? -1 : 1) * 310; this.knockbackVy = -175;
    if (this.hp <= 0) { this.alive = false; return true; }
    return false;
  }
  draw(ctx) {
    drawHumanoid(ctx, {
      x: this.x, y: this.y, w: this.w, h: this.h, facing: this.facing,
      time: this.animTime, moving: this.moving, skin: '#bd8668', hair: '#34242c',
      cloth: this.tint, trim: '#bda05e', pants: '#3e3441', hit: this.hitFlash > 0,
      armor: this instanceof Warrior,
    });
    ctx.save();
    ctx.fillStyle = 'rgba(20,12,22,.76)'; roundRect(ctx, this.x + 4, this.y - 10, this.w - 8, 5, 3); ctx.fill();
    const healthGradient = ctx.createLinearGradient(this.x, 0, this.x + this.w, 0);
    healthGradient.addColorStop(0, '#ea665a'); healthGradient.addColorStop(1, '#f0b35f');
    ctx.fillStyle = healthGradient; roundRect(ctx, this.x + 4, this.y - 10, (this.w - 8) * clamp(this.hp / this.maxHp, 0, 1), 5, 3); ctx.fill();
    ctx.restore();
  }
  drawHealth(ctx) {
    ctx.fillStyle = '#17111d'; roundRect(ctx, 3, -8, this.w - 6, 5, 3); ctx.fill();
    ctx.fillStyle = '#e96865'; roundRect(ctx, 3, -8, (this.w - 6) * clamp(this.hp / this.maxHp, 0, 1), 5, 3); ctx.fill();
  }
}

class Bee extends Enemy {
  constructor(x, y) {
    super(x, y, { hp: 28, w: 62, h: 49, speed: 158, damage: 20, tint: '#e9ad3b' });
    this.baseY = y; this.phase = Math.random() * Math.PI * 2;
  }
  update(dt, game) {
    const target = centerOf(game.player);
    const dx = target.x - (this.x + this.w / 2);
    const dy = target.y - 35 - (this.y + this.h / 2);
    this.facing = dx >= 0 ? 1 : -1;
    if (this.knockbackTimer > 0) {
      this.knockbackTimer = Math.max(0, this.knockbackTimer - dt);
      this.x += this.knockbackVx * dt; this.y += this.knockbackVy * dt;
      this.knockbackVy += 800 * dt;
    } else {
      this.x += clamp(dx, -1, 1) * this.speed * dt;
      this.y += clamp(dy, -1, 1) * this.speed * .58 * dt;
      this.y += Math.sin(game.time * 5 + this.phase) * 16 * dt;
    }
    this.phase += dt * 10; this.animTime += dt;
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.hitFlash = Math.max(0, this.hitFlash - dt);
  }
  draw(ctx) {
    ctx.save();
    const cx = this.x + this.w / 2, cy = this.y + this.h / 2;
    ctx.globalAlpha = .65; ctx.fillStyle = '#d8ecff';
    ctx.beginPath(); ctx.ellipse(cx - 17, cy - 15, 16, 10 + Math.sin(this.phase) * 3, -.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 17, cy - 15, 16, 10 - Math.sin(this.phase) * 3, .4, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1; ctx.fillStyle = this.hitFlash > 0 ? '#fff3d5' : '#e7aa32';
    ctx.beginPath(); ctx.ellipse(cx, cy, 24, 17, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#402b27'; ctx.fillRect(cx - 9, cy - 15, 6, 30); ctx.fillRect(cx + 5, cy - 15, 6, 30);
    ctx.fillStyle = '#21161d'; ctx.beginPath(); ctx.arc(cx + this.facing * 16, cy - 3, 3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

class Warrior extends Enemy {
  constructor(x) { super(x, FLOOR_Y - 80, { hp: 52, w: 58, h: 80, speed: 82, damage: 14, tint: '#678394' }); }
  draw(ctx) {
    super.draw(ctx);
    ctx.save(); ctx.strokeStyle = '#dce6e9'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(this.x + (this.facing > 0 ? this.w - 4 : 5), this.y + 47); ctx.lineTo(this.x + (this.facing > 0 ? this.w + 26 : -20), this.y + 20); ctx.stroke();
    ctx.strokeStyle = '#9d643a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(this.x + (this.facing > 0 ? this.w + 7 : -1), this.y + 35); ctx.lineTo(this.x + (this.facing > 0 ? this.w - 2 : 8), this.y + 44); ctx.stroke();
    ctx.restore();
  }
}

class Khokkhos extends Enemy {
  constructor(x) { super(x, FLOOR_Y - 88, { hp: 68, w: 72, h: 88, speed: 69, damage: 18, tint: '#4f9361' }); }
  draw(ctx) {
    super.draw(ctx);
    ctx.fillStyle = '#fff0c9';
    ctx.beginPath(); ctx.moveTo(this.x + 17, this.y + 43); ctx.lineTo(this.x + 27, this.y + 65); ctx.lineTo(this.x + 32, this.y + 42); ctx.fill();
    ctx.beginPath(); ctx.moveTo(this.x + 55, this.y + 43); ctx.lineTo(this.x + 45, this.y + 65); ctx.lineTo(this.x + 40, this.y + 42); ctx.fill();
  }
}

class Boss extends Enemy {
  constructor(kind, x) {
    const settings = {
      demon: { hp: 150, w: 122, h: 150, speed: 51, damage: 26, tint: '#a93a48', title: 'THE DEMON' },
      witch: { hp: 175, w: 106, h: 144, speed: 47, damage: 17, tint: '#8e5fbd', title: 'THE WITCH' },
      king: { hp: 210, w: 116, h: 154, speed: 52, damage: 24, tint: '#b78c3d', title: 'KING RAMMOHAN' },
    }[kind];
    super(x, FLOOR_Y - settings.h, settings);
    Object.assign(this, settings); this.kind = kind; this.shotTimer = 1.4; this.phase = 0;
  }
  update(dt, game) {
    super.update(dt, game);
    const target = centerOf(game.player);
    this.phase += dt; this.shotTimer -= dt;
    if (this.kind === 'witch' && this.shotTimer <= 0) {
      const sx = this.x + this.w / 2 + this.facing * 28;
      const sy = this.y + 64;
      const aim = { x: target.x - sx, y: target.y - sy };
      const length = Math.max(1, Math.hypot(aim.x, aim.y));
      game.projectiles.push(new Projectile(sx, sy, aim.x / length * 330, aim.y / length * 330, { damage: 17, radius: 13, color: '#bf83ed' }));
      this.shotTimer = 1.65;
    }
  }
  draw(ctx) {
    if (this.kind === 'demon' || this.kind === 'witch') {
      const image = CHARACTER_ART[this.kind];
      const anchor = this.kind === 'demon' ? .68 : .59;
      const spriteHeight = this.h + 26;
      ctx.fillStyle = 'rgba(8,5,12,.42)'; ctx.beginPath(); ctx.ellipse(this.x + this.w / 2, FLOOR_Y - 2, this.w * .7, 12, 0, 0, Math.PI * 2); ctx.fill();
      if (drawCharacterArt(ctx, image, this.x + this.w / 2, FLOOR_Y, spriteHeight, this.facing, -1, anchor, this.animTime, this.moving)) {
        if (this.hitFlash > 0) {
          ctx.fillStyle = `rgba(255,245,225,${this.hitFlash * 1.7})`;
          ctx.fillRect(this.x - 12, FLOOR_Y - spriteHeight, this.w + 24, spriteHeight);
        }
        return;
      }
    }
    const palettes = {
      demon: { skin: '#9d5548', hair: '#3a1d28', cloth: '#8a3545', trim: '#d39c53', pants: '#392834', armor: true },
      witch: { skin: '#d4a27c', hair: '#382844', cloth: '#694b8d', trim: '#d5b1ea', pants: '#382841', robe: true },
      king: { skin: '#ba8462', hair: '#5c4036', cloth: '#9b753e', trim: '#f0cb6d', pants: '#564339', robe: true, armor: true, crown: true },
    }[this.kind];
    // Broad shoulders, articulated limbs, expressive faces and distinct costumes keep the bosses human-shaped.
    drawHumanoid(ctx, {
      x: this.x, y: this.y, w: this.w, h: this.h, facing: this.facing,
      time: this.animTime, moving: this.moving, hit: this.hitFlash > 0, ...palettes,
    });
    ctx.save();
    if (this.kind === 'demon') {
      ctx.fillStyle = '#ead8c1';
      ctx.beginPath(); ctx.moveTo(this.x + 20, this.y + 35); ctx.lineTo(this.x + 8, this.y - 5); ctx.lineTo(this.x + 40, this.y + 19); ctx.fill();
      ctx.beginPath(); ctx.moveTo(this.x + this.w - 20, this.y + 35); ctx.lineTo(this.x + this.w - 8, this.y - 5); ctx.lineTo(this.x + this.w - 40, this.y + 19); ctx.fill();
      ctx.strokeStyle = '#e79155'; ctx.lineWidth = 5; ctx.beginPath();
      ctx.moveTo(this.x + 17, this.y + 57); ctx.lineTo(this.x + 4, this.y + 70); ctx.moveTo(this.x + this.w - 17, this.y + 57); ctx.lineTo(this.x + this.w - 4, this.y + 70); ctx.stroke();
    } else if (this.kind === 'witch') {
      ctx.fillStyle = '#302039'; ctx.beginPath(); ctx.moveTo(this.x + 10, this.y + 40); ctx.lineTo(this.x + this.w / 2, this.y - 20); ctx.lineTo(this.x + this.w - 7, this.y + 41); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#d3ad55'; ctx.fillRect(this.x + 14, this.y + 35, this.w - 28, 7);
      ctx.fillStyle = '#f2e6f5'; ctx.beginPath(); ctx.arc(this.x + this.w / 2, this.y + 51, 4, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#794735'; ctx.beginPath(); ctx.moveTo(this.x + 37, this.y + 47); ctx.lineTo(this.x + 56, this.y + 63); ctx.lineTo(this.x + 77, this.y + 47); ctx.lineTo(this.x + 72, this.y + 81); ctx.quadraticCurveTo(this.x + 56, this.y + 94, this.x + 41, this.y + 79); ctx.closePath(); ctx.fill();
      // A jewel-topped royal sceptre carried in his forward hand.
      const sx = this.facing > 0 ? this.x + this.w - 3 : this.x - 7;
      ctx.strokeStyle = '#e9c65e'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(sx, this.y + 65); ctx.lineTo(sx + this.facing * 10, this.y + 125); ctx.stroke();
      ctx.fillStyle = '#e95c6b'; ctx.beginPath(); ctx.arc(sx, this.y + 62, 8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}

class Player extends Entity {
  constructor() {
    super(180, FLOOR_Y - 140, 58, 140);
    this.hp = 100; this.maxHp = 100; this.vx = 0; this.vy = 0; this.grounded = true;
    this.coyoteTime = .12; this.jumpBuffer = 0;
    this.facing = 1; this.invulnerable = 0; this.attackCooldown = 0; this.attackFlash = 0;
    this.lightningCooldown = 0; this.wand = false; this.score = 0;
    this.walkTime = 0; this.animTime = 0; this.moving = false;
  }
  update(dt, input) {
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.attackFlash = Math.max(0, this.attackFlash - dt);
    this.invulnerable = Math.max(0, this.invulnerable - dt);
    this.lightningCooldown = Math.max(0, this.lightningCooldown - dt);
    this.animTime += dt;
    this.jumpBuffer = input.jumpPressed ? .14 : Math.max(0, this.jumpBuffer - dt);
    if (this.grounded) this.coyoteTime = .12;
    else this.coyoteTime = Math.max(0, this.coyoteTime - dt);

    const move = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const maxSpeed = input.sprint ? 455 : 345;
    if (move) this.facing = move > 0 ? 1 : -1;
    this.vx = move
      ? approach(this.vx, move * maxSpeed, (this.grounded ? 2500 : 1550) * dt)
      : approach(this.vx, 0, (this.grounded ? 2300 : 420) * dt);
    this.moving = Math.abs(this.vx) > 28 && this.grounded;
    if (this.moving) this.walkTime += dt * clamp(Math.abs(this.vx) / 270, .45, 1.6);
    const previousX = this.x;
    this.x += this.vx * dt;
    for (const platform of PLATFORMS) {
      const vertical = this.y < platform.y + platform.h && this.y + this.h > platform.y + 3;
      if (!vertical) continue;
      if (this.vx > 0 && previousX + this.w <= platform.x && this.x + this.w > platform.x) {
        this.x = platform.x - this.w; this.vx = 0;
      } else if (this.vx < 0 && previousX >= platform.x + platform.w && this.x < platform.x + platform.w) {
        this.x = platform.x + platform.w; this.vx = 0;
      }
    }
    this.x = clamp(this.x, 0, WORLD_WIDTH - this.w);

    if (this.jumpBuffer > 0 && this.coyoteTime > 0) {
      this.vy = -735; this.grounded = false; this.coyoteTime = 0; this.jumpBuffer = 0;
    }
    // Releasing jump cuts upward velocity, so tap-jumps and held-jumps have different heights.
    if (!input.jump && this.vy < -275) this.vy = -275;
    const previousY = this.y;
    const previousBottom = previousY + this.h;
    this.vy = Math.min(1180, this.vy + 1920 * dt);
    this.y += this.vy * dt;
    this.grounded = false;

    if (this.vy >= 0) {
      for (const platform of PLATFORMS) {
        const horizontal = this.x + this.w > platform.x && this.x < platform.x + platform.w;
        if (horizontal && previousBottom <= platform.y + 5 && this.y + this.h >= platform.y) {
          this.y = platform.y - this.h; this.vy = 0; this.grounded = true; break;
        }
      }
      if (this.y + this.h >= FLOOR_Y) { this.y = FLOOR_Y - this.h; this.vy = 0; this.grounded = true; }
    } else {
      for (const platform of PLATFORMS) {
        const horizontal = this.x + this.w > platform.x && this.x < platform.x + platform.w;
        const platformBottom = platform.y + platform.h;
        if (horizontal && previousY >= platformBottom && this.y <= platformBottom) {
          this.y = platformBottom; this.vy = 0; break;
        }
      }
    }
  }
  get swordBounds() {
    return this.facing > 0
      ? { x: this.x + this.w - 2, y: this.y + 24, w: 92, h: 44 }
      : { x: this.x - 90, y: this.y + 24, w: 92, h: 44 };
  }
  damage(amount, sourceX = this.x + this.w / 2) {
    if (this.invulnerable > 0) return;
    this.hp = Math.max(0, this.hp - amount); this.invulnerable = .82;
    const direction = this.x + this.w / 2 < sourceX ? -1 : 1;
    this.vx = direction * 300; this.vy = -255; this.grounded = false;
  }
  draw(ctx) {
    if (this.invulnerable > 0 && Math.floor(this.invulnerable * 18) % 2 === 0) return;
    const renderedArt = drawCharacterArt(ctx, CHARACTER_ART.arindam, this.x + this.w / 2,
      this.y + this.h, 144, this.facing, 1, .34, this.animTime, this.moving);
    if (!renderedArt) {
      drawHumanoid(ctx, {
        x: this.x, y: this.y, w: this.w, h: this.h, facing: this.facing,
        time: this.walkTime, moving: this.moving, skin: '#d6a27e', hair: '#29212b',
        cloth: '#28639c', trim: '#edc75d', pants: '#34405c', robe: true,
      });
    }
    ctx.save();
    if (this.wand) {
      const sx = this.facing > 0 ? this.x + this.w + 3 : this.x - 6;
      ctx.strokeStyle = '#e5bb45'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(sx, this.y + 43); ctx.lineTo(sx + this.facing * 5, this.y + 82); ctx.stroke();
      ctx.shadowColor = '#fce886'; ctx.shadowBlur = 14; ctx.fillStyle = '#fff0a6'; ctx.beginPath(); ctx.arc(sx, this.y + 39, 6, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
    }
    if (this.attackFlash > 0) {
      const direction = this.facing;
      ctx.strokeStyle = '#e9eef5'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(this.x + this.w / 2 + direction * 12, this.y + 49); ctx.lineTo(this.x + this.w / 2 + direction * 82, this.y + 31); ctx.stroke();
      ctx.strokeStyle = '#bd8946'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(this.x + this.w / 2 + direction * 11, this.y + 49); ctx.lineTo(this.x + this.w / 2 - direction * 1, this.y + 60); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,239,178,.68)'; ctx.lineWidth = 3; ctx.beginPath();
      ctx.arc(this.x + this.w / 2 + direction * 38, this.y + 40, 45, direction > 0 ? -.9 : Math.PI - .9, direction > 0 ? .75 : Math.PI + .75); ctx.stroke();
    }
    ctx.restore();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath(); ctx.moveTo(x + radius, y); ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius); ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius); ctx.closePath();
}

class Game {
  constructor() { this.reset(); this.state = 'menu'; this.dialogueNext = 'playing'; this.dialogue = ''; this.dialogueTitle = ''; }
  reset() {
    this.player = new Player(); this.enemies = []; this.projectiles = [];
    this.cameraX = 0; this.stage = 0; this.stageSpawned = false; this.bossGateX = null;
    this.spawnedWaves = new Set(); this.fallingTime = 0; this.trapCooldown = 0;
    this.time = 0; this.levelComplete = false; this.bossName = '';
  }
  showDialogue(title, text, next) {
    this.dialogueTitle = title; this.dialogue = text; this.dialogueNext = next;
    this.dialogueTime = 0; this.state = 'dialogue';
    announce(`${title}. ${text.replaceAll('\n', ' ')}`);
  }
  update(dt, input) {
    this.time += dt;
    if (this.state === 'menu') {
      if (input.confirm) { this.reset(); this.showDialogue('CHICHING PHANK', 'MAYABATI WAS TAKEN BY MAYA PORI FAIRIES.\nARINDAM SEEKS THE GOLDEN WAND IN PATALPURI.', 'playing'); }
      return;
    }
    if (this.state === 'dialogue') {
      this.dialogueTime += dt;
      if (input.confirm && this.dialogueTime > .2) { this.state = this.dialogueNext; if (this.state === 'win') announce('Patalpuri complete. The Golden Wand is yours.'); }
      return;
    }
    if (this.state === 'gameover' || this.state === 'win') {
      if (input.restart) { this.reset(); this.state = 'menu'; }
      return;
    }
    this.updatePlaying(dt, input);
  }
  updatePlaying(dt, input) {
    const p = this.player;
    this.trapCooldown = Math.max(0, this.trapCooldown - dt);
    p.update(dt, input);

    if (this.stage < BOSS_X.length) {
      const bossX = BOSS_X[this.stage];
      if (!this.stageSpawned && p.x >= bossX - 550) this.spawnBoss();
      if (this.bossGateX !== null && p.x > this.bossGateX) p.x = this.bossGateX;
    }

    for (let i = 0; i < WAVES.length; i += 1) {
      if (!this.spawnedWaves.has(i) && p.x >= WAVES[i].x) {
        this.spawnedWaves.add(i);
        const wave = WAVES[i];
        if (wave.type === 'bee') this.enemies.push(new Bee(wave.x + 65, wave.y));
        if (wave.type === 'warrior') this.enemies.push(new Warrior(wave.x + 70));
        if (wave.type === 'khokkhos') this.enemies.push(new Khokkhos(wave.x + 70));
      }
    }

    if (input.attack && p.attackCooldown <= 0) {
      p.attackCooldown = .34; p.attackFlash = .2;
      for (const enemy of this.enemies) {
        if (enemy.alive && intersects(p.swordBounds, enemy.bounds)) this.hitEnemy(enemy, 30);
      }
    }
    if (input.lightning && p.wand && p.lightningCooldown <= 0) {
      p.lightningCooldown = 1.35;
      const x = p.x + (p.facing > 0 ? p.w + 8 : -8);
      this.projectiles.push(new Projectile(x, p.y + 40, p.facing * 570, 0, { hostile: false, damage: 42, color: '#ffe66f', radius: 16 }));
    }

    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      enemy.update(dt, this);
      if (intersects(p.bounds, enemy.bounds)) {
        const overlapX = Math.min(p.x + p.w, enemy.x + enemy.w) - Math.max(p.x, enemy.x);
        const overlapY = Math.min(p.y + p.h, enemy.y + enemy.h) - Math.max(p.y, enemy.y);
        if (overlapX > 0 && overlapY > 0 && overlapX < overlapY) {
          const side = p.x + p.w / 2 < enemy.x + enemy.w / 2 ? -1 : 1;
          p.x += side * overlapX; p.vx = side * Math.max(Math.abs(p.vx), 120);
        }
        if (enemy.cooldown <= 0) {
          p.damage(enemy.damage, enemy.x + enemy.w / 2);
          enemy.cooldown = enemy instanceof Boss ? .95 : .8;
        }
      }
    }

    this.fallingTime += dt;
    for (const shaft of FALLING_SHAFTS) {
      const cycle = (this.fallingTime + shaft * .002) % 3.8;
      const y = cycle < .7 ? 240 + (cycle / .7) * 250 : 480;
      const block = { x: shaft - 42, y, w: 84, h: 57 };
      if (cycle < .7 && intersects(p.bounds, block) && this.trapCooldown <= 0) { p.damage(24, shaft); this.trapCooldown = .9; }
    }
    for (const spikeX of SPIKES) {
      const spike = { x: spikeX - 28, y: FLOOR_Y - 24, w: 56, h: 25 };
      if (intersects(p.bounds, spike)) { p.damage(18, spikeX); break; }
    }

    for (const shot of this.projectiles) {
      if (!shot.alive) continue;
      shot.update(dt);
      if (shot.hostile && intersects(p.bounds, shot.bounds)) { p.damage(shot.damage, shot.x + shot.w / 2); shot.alive = false; }
      if (!shot.hostile) {
        const target = this.enemies.find((enemy) => enemy.alive && intersects(shot.bounds, enemy.bounds));
        if (target) { this.hitEnemy(target, shot.damage); shot.alive = false; }
      }
    }
    this.projectiles = this.projectiles.filter((shot) => shot.alive);

    const defeatedBoss = this.enemies.find((enemy) => enemy instanceof Boss && !enemy.alive);
    this.enemies = this.enemies.filter((enemy) => enemy.alive);
    if (defeatedBoss) {
      this.stage += 1; this.stageSpawned = false; this.bossGateX = null;
      if (this.stage >= 3) {
        p.wand = true; this.levelComplete = true;
        this.showDialogue('THE GOLDEN WAND', 'KING RAMMOHAN IS DEFEATED.\nARINDAM CLAIMS THE GOLDEN WAND.\nTHE PATH TO MAYAPURI OPENS.', 'win');
      } else {
        this.showDialogue(`${defeatedBoss.title} DEFEATED`, 'The ancient seal breaks. The way ahead is open.', 'playing');
      }
    }
    if (p.hp <= 0) { this.state = 'gameover'; announce('Game over. Press R to restart.'); }
    const targetCamera = clamp(p.x - 420, 0, WORLD_WIDTH - WIDTH);
    this.cameraX = approach(this.cameraX, targetCamera, 1750 * dt);
  }
  spawnBoss() {
    const kind = ['demon', 'witch', 'king'][this.stage];
    const boss = new Boss(kind, BOSS_X[this.stage]);
    this.enemies.push(boss); this.stageSpawned = true;
    this.bossGateX = BOSS_X[this.stage] - 135; this.bossName = boss.title;
  }
  hitEnemy(enemy, damage) {
    const killed = enemy.hit(damage, this.player.x + this.player.w / 2);
    if (killed) this.player.score += enemy instanceof Boss ? 500 : 100;
  }
  render(ctx) {
    this.drawBackground(ctx);
    ctx.save(); ctx.translate(-this.cameraX, 0);
    this.drawWorld(ctx);
    for (const enemy of this.enemies) if (enemy.alive) enemy.draw(ctx);
    for (const shot of this.projectiles) if (shot.alive) shot.draw(ctx);
    this.player.draw(ctx);
    this.drawBossBar(ctx);
    ctx.restore();
    this.drawHud(ctx);
    if (this.state === 'menu') this.drawMenu(ctx);
    if (this.state === 'dialogue') this.drawDialogue(ctx);
    if (this.state === 'gameover') this.drawEndScreen(ctx, false);
    if (this.state === 'win') this.drawEndScreen(ctx, true);
  }
  drawBackground(ctx) {
    const gradient = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    gradient.addColorStop(0, '#151027'); gradient.addColorStop(.55, '#21142e'); gradient.addColorStop(1, '#39233b');
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, WIDTH, HEIGHT);
    // A distant cavern silhouette drifts more slowly than the foreground.
    ctx.save(); ctx.translate(-(this.cameraX * .18) % 220, 0);
    for (let i = -1; i < 8; i += 1) {
      const x = i * 220;
      ctx.fillStyle = i % 2 ? '#1c1429' : '#21162d';
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 65, 0); ctx.lineTo(x + 105, 215); ctx.lineTo(x + 84, 250); ctx.lineTo(x + 38, 139); ctx.lineTo(x, 0); ctx.fill();
      ctx.fillStyle = '#34203d'; ctx.fillRect(x + 24, 445, 170, 116);
      ctx.fillStyle = '#4d2a4b'; ctx.fillRect(x + 48, 489, 9, 64); ctx.fillRect(x + 94, 472, 6, 81);
    }
    ctx.restore();
    for (let i = 0; i < 34; i += 1) {
      const x = ((i * 389 + this.time * (8 + i % 5)) % WIDTH);
      const y = (i * 137 + Math.sin(this.time + i) * 17) % 550;
      ctx.globalAlpha = .16 + .16 * Math.sin(this.time * 2 + i);
      ctx.fillStyle = i % 3 ? '#daa878' : '#bd8fe1'; ctx.fillRect(x, y, 3, 3);
    }
    ctx.globalAlpha = 1;
  }
  drawWorld(ctx) {
    // Map tiles and masonry.
    for (let col = Math.max(0, Math.floor(this.cameraX / TILE) - 1); col < Math.min(MAP_COLUMNS, Math.ceil((this.cameraX + WIDTH) / TILE) + 1); col += 1) {
      const x = col * TILE;
      if (LEVEL_MAP[9][col] === '#') {
        ctx.fillStyle = '#513744'; ctx.fillRect(x, FLOOR_Y, TILE, HEIGHT - FLOOR_Y);
        ctx.fillStyle = '#a66345'; ctx.fillRect(x, FLOOR_Y, TILE - 2, 10);
        ctx.fillStyle = col % 2 ? '#62404a' : '#583844'; ctx.fillRect(x + 3, FLOOR_Y + 12, TILE - 7, HEIGHT - FLOOR_Y - 12);
        ctx.strokeStyle = '#80515b'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x + 3, FLOOR_Y + 40); ctx.lineTo(x + TILE - 4, FLOOR_Y + 40); ctx.moveTo(x + TILE / 2, FLOOR_Y + 12); ctx.lineTo(x + TILE / 2, FLOOR_Y + 39); ctx.stroke();
      }
      const spike = LEVEL_MAP[8][col] === '^';
      if (spike) {
        ctx.fillStyle = '#d6d8e3';
        for (let s = 0; s < 3; s += 1) {
          ctx.beginPath(); ctx.moveTo(x + 4 + s * 19, FLOOR_Y + 1); ctx.lineTo(x + 14 + s * 19, FLOOR_Y - 28); ctx.lineTo(x + 24 + s * 19, FLOOR_Y + 1); ctx.closePath(); ctx.fill();
        }
        ctx.fillStyle = '#f2e9e9'; ctx.fillRect(x + 2, FLOOR_Y - 2, TILE - 4, 4);
      }
      if (LEVEL_MAP[6][col] === 'D') this.drawDoor(ctx, x);
      if (LEVEL_MAP[6][col] === 'B') this.drawChamber(ctx, x);
    }
    for (const platform of PLATFORMS) {
      if (platform.x + platform.w < this.cameraX || platform.x > this.cameraX + WIDTH) continue;
      ctx.fillStyle = 'rgba(12,8,18,.3)'; roundRect(ctx, platform.x - 5, platform.y + 16, platform.w + 10, 16, 6); ctx.fill();
      const stone = ctx.createLinearGradient(0, platform.y, 0, platform.y + platform.h);
      stone.addColorStop(0, '#9c7272'); stone.addColorStop(.35, '#674653'); stone.addColorStop(1, '#392c3c');
      ctx.fillStyle = stone; roundRect(ctx, platform.x, platform.y, platform.w, platform.h, 7); ctx.fill();
      ctx.fillStyle = '#c39a78'; roundRect(ctx, platform.x + 3, platform.y, platform.w - 6, 5, 3); ctx.fill();
      ctx.strokeStyle = 'rgba(228,194,154,.28)'; ctx.lineWidth = 1;
      for (let seam = platform.x + 42; seam < platform.x + platform.w; seam += 58) {
        ctx.beginPath(); ctx.moveTo(seam, platform.y + 7); ctx.lineTo(seam - 4, platform.y + platform.h - 2); ctx.stroke();
      }
    }
    this.drawTraps(ctx);
    this.drawLandmarks(ctx);
  }
  drawDoor(ctx, x) {
    ctx.fillStyle = '#120d1c'; roundRect(ctx, x + 4, FLOOR_Y - 198, 60, 198, 26); ctx.fill();
    ctx.strokeStyle = '#bd8d40'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(x + 34, FLOOR_Y - 163, 28, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#7244a5'; ctx.globalAlpha = .45 + Math.sin(this.time * 3) * .12;
    ctx.fillRect(x + 13, FLOOR_Y - 153, 42, 150); ctx.globalAlpha = 1;
    ctx.fillStyle = '#f4d077'; ctx.fillRect(x + 7, FLOOR_Y - 9, 5, 9); ctx.fillRect(x + 55, FLOOR_Y - 9, 5, 9);
  }
  drawChamber(ctx, x) {
    ctx.fillStyle = '#39273b'; ctx.fillRect(x + 3, FLOOR_Y - 150, 8, 150); ctx.fillRect(x + 53, FLOOR_Y - 150, 8, 150);
    ctx.fillStyle = '#604460'; ctx.fillRect(x + 2, FLOOR_Y - 154, 60, 9);
    ctx.fillStyle = '#d59d53'; ctx.fillRect(x + 8, FLOOR_Y - 164, 5, 12); ctx.fillRect(x + 51, FLOOR_Y - 164, 5, 12);
  }
  drawTraps(ctx) {
    for (const shaft of FALLING_SHAFTS) {
      const phase = (this.fallingTime + shaft * .002) % 3.8;
      const y = phase < .7 ? 240 + phase / .7 * 250 : 428;
      ctx.fillStyle = '#33283b'; ctx.fillRect(shaft - 53, 0, 106, 14);
      ctx.fillStyle = '#9a8795'; roundRect(ctx, shaft - 42, y, 84, 57, 9); ctx.fill();
      ctx.fillStyle = '#c6a8a1'; ctx.fillRect(shaft - 32, y + 11, 64, 7);
      ctx.fillStyle = '#4a3547'; ctx.fillRect(shaft - 54, 0, 4, 142);
    }
  }
  drawLandmarks(ctx) {
    const areas = [
      { x: 150, label: 'PATALPURI' }, { x: 2380, label: 'THE ROYAL PALACE' },
      { x: 4900, label: 'THE TRAP HALL' }, { x: 7270, label: 'RAMMOHAN KEEP' },
    ];
    ctx.font = '600 14px "DM Mono", monospace'; ctx.textAlign = 'left'; ctx.letterSpacing = '3px';
    for (const area of areas) {
      if (area.x > this.cameraX - 220 && area.x < this.cameraX + WIDTH) {
        ctx.fillStyle = '#c7a6dc'; ctx.globalAlpha = .75;
        ctx.fillText(area.label, area.x, 78); ctx.globalAlpha = 1;
        ctx.fillStyle = '#c7a6dc'; ctx.globalAlpha = .2; ctx.fillRect(area.x, 89, 80, 1); ctx.globalAlpha = 1;
      }
    }
    ctx.letterSpacing = '0px';
  }
  drawBossBar(ctx) {
    const boss = this.enemies.find((enemy) => enemy instanceof Boss && enemy.alive);
    if (!boss) return;
    const x = this.cameraX + WIDTH / 2 - 190;
    ctx.save();
    ctx.textAlign = 'center'; ctx.fillStyle = '#f5eadb'; ctx.font = '700 13px Manrope, sans-serif'; ctx.fillText(boss.title, this.cameraX + WIDTH / 2, 54);
    ctx.fillStyle = '#100b19'; roundRect(ctx, x, 67, 380, 16, 8); ctx.fill();
    const grad = ctx.createLinearGradient(x, 0, x + 380, 0); grad.addColorStop(0, '#d54656'); grad.addColorStop(1, '#f5a25f');
    ctx.fillStyle = grad; roundRect(ctx, x + 3, 70, 374 * clamp(boss.hp / boss.maxHp, 0, 1), 10, 5); ctx.fill();
    ctx.restore();
  }
  drawHud(ctx) {
    ctx.save();
    ctx.fillStyle = '#0c0916'; ctx.globalAlpha = .72; roundRect(ctx, 24, 20, 320, 84, 15); ctx.fill(); ctx.globalAlpha = 1;
    ctx.fillStyle = '#f5eadb'; ctx.font = '700 14px Manrope, sans-serif'; ctx.textAlign = 'left'; ctx.fillText('ARINDAM', 43, 45);
    ctx.fillStyle = '#4c2635'; roundRect(ctx, 43, 57, 192, 14, 7); ctx.fill();
    const hpGrad = ctx.createLinearGradient(44, 0, 235, 0); hpGrad.addColorStop(0, '#db4556'); hpGrad.addColorStop(1, '#fa9168');
    ctx.fillStyle = hpGrad; roundRect(ctx, 45, 59, 188 * (this.player.hp / this.player.maxHp), 10, 5); ctx.fill();
    ctx.fillStyle = '#e6d8c6'; ctx.font = '500 11px "DM Mono", monospace'; ctx.fillText(`${Math.ceil(this.player.hp)} / 100`, 245, 69);
    ctx.fillStyle = '#f0ca72'; ctx.font = '600 12px "DM Mono", monospace'; ctx.fillText(`✦  ${String(this.player.score).padStart(5, '0')}`, 43, 91);

    ctx.textAlign = 'right'; ctx.fillStyle = '#ded0e7'; ctx.font = '600 11px "DM Mono", monospace';
    ctx.fillText(this.player.wand ? 'GOLDEN WAND  ·  Z LIGHTNING' : 'PATALPURI  ·  LEVEL 01', WIDTH - 33, 39);
    ctx.fillStyle = '#a89bb2'; ctx.font = '10px "DM Mono", monospace';
    ctx.fillText(this.player.wand ? 'MAYAPURI PATH UNLOCKED' : 'FIND KING RAMMOHAN', WIDTH - 33, 59);
    ctx.restore();
  }
  drawMenu(ctx) {
    const shade = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
    shade.addColorStop(0, 'rgba(9,7,18,.88)'); shade.addColorStop(.58, 'rgba(12,8,22,.78)'); shade.addColorStop(1, 'rgba(18,10,29,.50)');
    ctx.fillStyle = shade; ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.save();
    // Fine frame lines and an illuminated royal seal make the start screen read like a finished game menu.
    ctx.strokeStyle = 'rgba(239,198,108,.24)'; ctx.lineWidth = 1;
    roundRect(ctx, 28, 28, WIDTH - 56, HEIGHT - 56, 15); ctx.stroke();
    ctx.translate(929, 314);
    ctx.strokeStyle = 'rgba(240,200,108,.26)'; ctx.lineWidth = 1.4;
    for (let i = 0; i < 4; i += 1) { ctx.beginPath(); ctx.arc(0, 0, 77 + i * 19, 0, Math.PI * 2); ctx.stroke(); }
    ctx.fillStyle = 'rgba(226,183,95,.10)'; ctx.beginPath(); ctx.arc(0, 0, 75, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f3cf75'; ctx.font = '36px serif'; ctx.textAlign = 'center'; ctx.fillText('✦', 0, 12);
    ctx.restore();

    ctx.textAlign = 'left'; ctx.fillStyle = '#e6bd6d'; ctx.font = '600 13px "DM Mono", monospace'; ctx.letterSpacing = '3px';
    ctx.fillText('A PATALPURI ADVENTURE', 116, 119); ctx.letterSpacing = '0px';
    ctx.fillStyle = '#fff4e4'; ctx.font = '800 67px "Playfair Display", Georgia, serif'; ctx.fillText('GUPTODHON', 110, 214);
    ctx.fillStyle = '#d2c2df'; ctx.font = '600 18px Manrope, sans-serif'; ctx.fillText('THE HIDDEN TREASURE', 116, 251);
    ctx.fillStyle = '#a99bb4'; ctx.font = '500 15px Manrope, sans-serif';
    ctx.fillText('Princess Mayabati has been taken to Maya Pori.', 116, 309);
    ctx.fillText('Enter the underworld. Find the Golden Wand.', 116, 334);

    const button = ctx.createLinearGradient(116, 0, 434, 0);
    button.addColorStop(0, '#e3b95e'); button.addColorStop(1, '#c99349');
    ctx.shadowColor = 'rgba(224,173,87,.25)'; ctx.shadowBlur = 22;
    ctx.fillStyle = button; roundRect(ctx, 116, 376, 322, 57, 10); ctx.fill(); ctx.shadowBlur = 0;
    ctx.fillStyle = '#211629'; ctx.font = '800 13px "DM Mono", monospace'; ctx.fillText('ENTER THE UNDERWORLD', 139, 410);
    ctx.fillText('→', 405, 410);
    ctx.fillStyle = '#9d91a9'; ctx.font = '500 11px "DM Mono", monospace'; ctx.fillText('PRESS ENTER OR CLICK ANYWHERE', 119, 459);

    // Chapter preview panel.
    ctx.fillStyle = 'rgba(255,255,255,.045)'; roundRect(ctx, 116, 493, 545, 112, 11); ctx.fill();
    ctx.strokeStyle = 'rgba(231,210,250,.13)'; roundRect(ctx, 116, 493, 545, 112, 11); ctx.stroke();
    ctx.fillStyle = '#eac775'; ctx.font = '700 10px "DM Mono", monospace'; ctx.fillText('YOUR QUEST', 137, 519);
    ctx.fillStyle = '#d8cedd'; ctx.font = '500 12px Manrope, sans-serif';
    ctx.fillText('01  Patalpuri     ·     Retrieve the Golden Wand', 137, 545);
    ctx.fillStyle = '#81758e'; ctx.fillText('02  Seven Seas    ·     Coming next', 137, 568);
    ctx.fillText('03  Mayapuri      ·     Coming next', 137, 589);

    // A full-scale illustrated portrait of the playable prince.
    ctx.save();
    ctx.fillStyle = 'rgba(220,171,89,.10)'; ctx.beginPath(); ctx.ellipse(933, 487, 129, 19, 0, 0, Math.PI * 2); ctx.fill();
    ctx.shadowColor = 'rgba(211,169,100,.32)'; ctx.shadowBlur = 34;
    const portraitReady = drawCharacterArt(ctx, CHARACTER_ART.arindam, 927, 470, 250, 1, 1, .34);
    if (!portraitReady) drawHumanoid(ctx, { x: 871, y: 217, w: 115, h: 244, facing: -1, skin: '#d6a27e', hair: '#29212b', cloth: '#28639c', trim: '#edc75d', pants: '#34405c', robe: true });
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff0a6'; ctx.shadowColor = '#fce886'; ctx.shadowBlur = 16;
    ctx.beginPath(); ctx.arc(1022, 295, 4, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
    ctx.restore();
    ctx.textAlign = 'center'; ctx.fillStyle = '#e7d8be'; ctx.font = '700 12px "DM Mono", monospace'; ctx.fillText('PRINCE ARINDAM', 928, 511);
    ctx.fillStyle = '#a99db4'; ctx.font = '500 10px "DM Mono", monospace'; ctx.fillText('SWORDSMAN  ·  WAND SEEKER', 928, 532);

    const portraits = [
      { x: 788, color: '#a93a48', label: 'DEMON' }, { x: 918, color: '#8e5fbd', label: 'WITCH' }, { x: 1048, color: '#b78c3d', label: 'THE KING' },
    ];
    portraits.forEach((boss) => {
      ctx.fillStyle = 'rgba(9,6,18,.78)'; roundRect(ctx, boss.x, 559, 112, 49, 8); ctx.fill();
      ctx.fillStyle = boss.color; ctx.beginPath(); ctx.arc(boss.x + 22, 583, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ddd0df'; ctx.textAlign = 'left'; ctx.font = '600 9px "DM Mono", monospace'; ctx.fillText(boss.label, boss.x + 40, 587);
    });
  }
  drawDialogue(ctx) {
    ctx.fillStyle = 'rgba(8,5,15,.62)'; ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = 'rgba(22,14,34,.97)'; roundRect(ctx, 133, 390, 1014, 237, 15); ctx.fill();
    ctx.strokeStyle = 'rgba(239,198,108,.5)'; ctx.lineWidth = 1; roundRect(ctx, 133, 390, 1014, 237, 15); ctx.stroke();
    ctx.fillStyle = '#e9bf69'; ctx.fillRect(134, 390, 1012, 3);
    ctx.textAlign = 'left'; ctx.fillStyle = '#e8c678'; ctx.font = '700 12px "DM Mono", monospace'; ctx.letterSpacing = '3px'; ctx.fillText('PATALPURI  /  CHRONICLE', 173, 435); ctx.letterSpacing = '0px';
    ctx.fillStyle = '#fff3dd'; ctx.font = '700 26px "Playfair Display", Georgia, serif'; ctx.fillText(this.dialogueTitle, 173, 478);
    const lines = this.dialogue.split('\n'); ctx.fillStyle = '#c9bdcf'; ctx.font = '500 16px Manrope, sans-serif';
    lines.forEach((line, index) => ctx.fillText(line, 173, 515 + index * 25));
    ctx.textAlign = 'right'; ctx.fillStyle = '#f0cb75'; ctx.font = '600 11px "DM Mono", monospace'; ctx.fillText('ENTER  TO CONTINUE  →', 1105, 592);
  }
  drawEndScreen(ctx, won) {
    ctx.fillStyle = 'rgba(8,5,16,.84)'; ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.textAlign = 'center';
    if (won) {
      ctx.fillStyle = '#f1cb72'; ctx.font = '700 14px "DM Mono", monospace'; ctx.letterSpacing = '5px'; ctx.fillText('PATALPURI CLEARED', WIDTH / 2, 255); ctx.letterSpacing = '0px';
      ctx.fillStyle = '#fff0c9'; ctx.font = '800 57px "Playfair Display", Georgia, serif'; ctx.fillText('The Golden Wand is yours', WIDTH / 2, 335);
      ctx.fillStyle = '#c5b8d0'; ctx.font = '500 16px Manrope, sans-serif'; ctx.fillText('Arindam can now open the path to Mayapuri.', WIDTH / 2, 378);
      ctx.fillStyle = '#f0ca72'; ctx.font = '600 13px "DM Mono", monospace'; ctx.fillText(`FINAL SCORE  ${String(this.player.score).padStart(5, '0')}`, WIDTH / 2, 435);
    } else {
      ctx.fillStyle = '#e56a70'; ctx.font = '700 14px "DM Mono", monospace'; ctx.letterSpacing = '5px'; ctx.fillText('THE UNDERWORLD CLAIMS ANOTHER', WIDTH / 2, 275); ctx.letterSpacing = '0px';
      ctx.fillStyle = '#fff0e7'; ctx.font = '800 64px "Playfair Display", Georgia, serif'; ctx.fillText('Game Over', WIDTH / 2, 355);
      ctx.fillStyle = '#c5b8d0'; ctx.font = '500 16px Manrope, sans-serif'; ctx.fillText(`SCORE  ${String(this.player.score).padStart(5, '0')}`, WIDTH / 2, 405);
    }
    ctx.fillStyle = '#cfc2dc'; ctx.font = '600 12px "DM Mono", monospace'; ctx.fillText('PRESS  R  TO RETURN TO THE TITLE', WIDTH / 2, 500);
  }
}

const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d', { alpha: false });
const game = new Game();
const held = new Set();
const tapped = new Set();
const actionKeys = new Map([
  ['Space', 'attack'], ['KeyZ', 'lightning'], ['Enter', 'confirm'], ['KeyR', 'restart'],
]);
let previousTime = 0;
let accumulator = 0;
let dpr = 1;

function resizeCanvas() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = WIDTH * dpr; canvas.height = HEIGHT * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
function announce(message) {
  const live = document.querySelector('#live-status');
  if (live) live.textContent = message;
}
function keyToAction(code) {
  if (code === 'KeyA' || code === 'ArrowLeft') return 'left';
  if (code === 'KeyD' || code === 'ArrowRight') return 'right';
  if (code === 'KeyW' || code === 'ArrowUp') return 'jump';
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'sprint';
  return actionKeys.get(code) || null;
}
window.addEventListener('keydown', (event) => {
  const action = keyToAction(event.code);
  if (!action) return;
  event.preventDefault();
  if (action === 'jump') {
    held.add('jump'); if (!event.repeat) tapped.add('jumpPressed');
  } else if (['attack', 'lightning', 'confirm', 'restart'].includes(action)) {
    if (!event.repeat) tapped.add(action);
  } else held.add(action);
});
window.addEventListener('keyup', (event) => {
  const action = keyToAction(event.code);
  if (action) held.delete(action);
});
window.addEventListener('blur', () => { held.clear(); tapped.clear(); });
document.addEventListener('visibilitychange', () => {
  accumulator = 0; previousTime = 0;
  if (document.hidden) { held.clear(); tapped.clear(); }
});

for (const button of document.querySelectorAll('[data-hold], [data-tap]')) {
  const hold = button.dataset.hold;
  const tap = button.dataset.tap;
  const press = (event) => {
    event.preventDefault(); button.setPointerCapture?.(event.pointerId);
    if (hold) { held.add(hold); button.classList.add('is-down'); if (hold === 'jump') tapped.add('jumpPressed'); }
    if (tap) tapped.add(tap);
    if (tap === 'attack' && game.state === 'menu') tapped.add('confirm');
  };
  const release = (event) => {
    event.preventDefault(); if (hold) held.delete(hold); button.classList.remove('is-down');
  };
  button.addEventListener('pointerdown', press);
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
  button.addEventListener('lostpointercapture', release);
}
canvas.addEventListener('pointerdown', () => {
  if (game.state === 'menu' || game.state === 'dialogue') tapped.add('confirm');
});
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

function frame(timestamp) {
  if (!previousTime) previousTime = timestamp;
  const elapsed = Math.min((timestamp - previousTime) / 1000, .25);
  previousTime = timestamp; accumulator += elapsed;
  let first = true;
  while (accumulator >= FIXED_STEP) {
    const input = {
      left: held.has('left'), right: held.has('right'), jump: held.has('jump'),
      jumpPressed: first && tapped.has('jumpPressed'), sprint: held.has('sprint'),
      attack: first && tapped.has('attack'), lightning: first && tapped.has('lightning'),
      confirm: first && tapped.has('confirm'), restart: first && tapped.has('restart'),
    };
    game.update(FIXED_STEP, input);
    if (first) tapped.clear();
    first = false; accumulator -= FIXED_STEP;
  }
  game.render(ctx);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
