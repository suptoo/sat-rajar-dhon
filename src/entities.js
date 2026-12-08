import {
  FLOOR_Y, HEIGHT, PHYSICS, PLAYER, clamp, approach, intersects,
} from './config.js';
import { LEVEL, isOverGap } from './level.js';
import { drawHumanoid, drawPlayerArt, drawSwordSwing, drawFighter } from './art/characters.js';

export class Entity {
  constructor(x, y, w, h) {
    this.x = x; this.y = y; this.w = w; this.h = h;
    this.alive = true;
  }
  get bounds() { return { x: this.x, y: this.y, w: this.w, h: this.h }; }
  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }
  update() {}
  draw() {}
}

// ---------------------------------------------------------------------------
// Player
// ---------------------------------------------------------------------------
export class Player extends Entity {
  constructor() {
    super(180, FLOOR_Y - PLAYER.height, PLAYER.width, PLAYER.height);
    this.maxHp = PLAYER.maxHp;
    this.hp = this.maxHp;
    this.hearts = 0;
    this.vx = 0; this.vy = 0;
    this.grounded = true;
    this.coyote = PHYSICS.coyoteTime;
    this.jumpBuffer = 0;
    this.jumpHeld = false;
    this.facing = 1;
    this.invulnerable = 0;
    this.attackCooldown = 0;
    this.attackTimer = 0;
    this.comboIndex = 0;
    this.comboTimer = 0;
    this.combo = { reach: PLAYER.comboReach, damage: PLAYER.comboDamage };
    this.hitThisSwing = new Set();
    this.wand = false;
    this.lightningCooldown = 0;
    this.score = 0;
    this.walkTime = 0;
    this.animTime = 0;
    this.animMoving = false;
    this.animVy = 0;
    this.dead = false;
    this.lastSafe = { x: this.x, y: this.y };
    this.safeTimer = 0;
    this.airTime = 0;
    this.level = LEVEL;
  }

  reset(x, y) {
    this.x = x; this.y = y;
    this.vx = 0; this.vy = 0;
    this.grounded = false;
    this.dead = false;
    this.invulnerable = 1;
    this.attackTimer = 0;
    this.attackCooldown = 0;
    this.comboTimer = 0;
    this.comboIndex = 0;
    this.lightningCooldown = 0;
    this.lastSafe = { x, y };
  }

  get worldWidth() { return LEVEL.width; }

  get swordBounds() {
    const reach = this.combo.reach[Math.min(this.comboIndex, this.combo.reach.length - 1)];
    // A short charge-up means the swing connects mid-animation.
    const extension = clamp(1 - this.attackTimer / PLAYER.attackWindow, 0, 1);
    const width = reach * (0.55 + extension * 0.45);
    return this.facing > 0
      ? { x: this.x + this.w - 6, y: this.y + 26, w: width, h: 46 }
      : { x: this.x + 6 - width, y: this.y + 26, w: width, h: 46 };
  }

  attack() {
    if (this.attackCooldown > 0 || this.dead) return null;
    this.comboIndex = this.comboTimer > 0 ? (this.comboIndex + 1) % 3 : 0;
    this.comboTimer = PLAYER.comboWindow;
    this.attackCooldown = PLAYER.attackCooldown;
    this.attackTimer = PLAYER.attackWindow;
    this.hitThisSwing.clear();
    return { index: this.comboIndex };
  }

  damage(amount, sourceX) {
    if (this.invulnerable > 0 || this.dead) return false;
    this.hp = Math.max(0, this.hp - amount);
    this.invulnerable = PLAYER.invulnTime;
    const direction = this.cx < sourceX ? -1 : 1;
    this.vx = direction * 330;
    this.vy = -280;
    this.grounded = false;
    if (this.hp <= 0) this.dead = true;
    return true;
  }

  heal(amount) {
    this.hp = Math.min(this.maxHp, this.hp + amount);
  }

  update(dt, input) {
    this.animTime += dt;
    this.invulnerable = Math.max(0, this.invulnerable - dt);
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.attackTimer = Math.max(0, this.attackTimer - dt);
    this.comboTimer = Math.max(0, this.comboTimer - dt);
    this.lightningCooldown = Math.max(0, this.lightningCooldown - dt);

    if (input.jumpPressed) this.jumpBuffer = PHYSICS.jumpBuffer;
    else this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    this.jumpHeld = input.jump;

    if (this.grounded) { this.coyote = PHYSICS.coyoteTime; this.airTime = 0; }
    else { this.coyote = Math.max(0, this.coyote - dt); this.airTime += dt; }

    // Horizontal movement.
    const move = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const maxSpeed = input.sprint ? PHYSICS.maxSprint : PHYSICS.maxRun;
    if (move !== 0) this.facing = move > 0 ? 1 : -1;
    const accel = this.grounded ? PHYSICS.groundAccel : PHYSICS.airAccel;
    const friction = this.grounded ? PHYSICS.groundFriction : PHYSICS.airFriction;
    this.vx = move !== 0 ? approach(this.vx, move * maxSpeed, accel * dt) : approach(this.vx, 0, friction * dt);
    this.animMoving = Math.abs(this.vx) > 30 && this.grounded;
    if (this.animMoving) this.walkTime += dt * clamp(Math.abs(this.vx) / 280, 0.5, 1.7);

    const previousX = this.x;
    this.x += this.vx * dt;

    // Jumping.
    if (this.jumpBuffer > 0 && this.coyote > 0) {
      this.vy = PHYSICS.jumpVelocity;
      this.grounded = false;
      this.coyote = 0;
      this.jumpBuffer = 0;
      this.jumpedAt = true;
    } else {
      this.jumpedAt = false;
    }
    if (!input.jump && this.vy < PHYSICS.jumpCut) this.vy = PHYSICS.jumpCut;

    const previousY = this.y;
    const previousBottom = previousY + this.h;
    this.vy = Math.min(PHYSICS.maxFall, this.vy + PHYSICS.gravity * dt);
    this.y += this.vy * dt;
    const wasGrounded = this.grounded;
    this.grounded = false;

    // Floating slabs are one-way: you rise through them and land on top.
    // Nothing overhead ever blocks the walkway, which keeps the level readable.
    if (this.vy >= 0) {
      for (const platform of this.levelPlatforms()) {
        const horizontal = this.x + this.w > platform.x + 4 && this.x < platform.x + platform.w - 4;
        if (!horizontal) continue;
        if (previousBottom <= platform.y + 8 && this.y + this.h >= platform.y) {
          this.y = platform.y - this.h;
          this.vy = 0;
          this.grounded = true;
          break;
        }
      }
    }
    void previousX;
    void previousY;

    // Main floor.
    if (this.y + this.h >= FLOOR_Y) {
      this.y = FLOOR_Y - this.h;
      if (this.vy > 900 && !wasGrounded) this.landedHard = true;
      this.vy = 0;
      this.grounded = true;
    }

    this.x = clamp(this.x, 0, this.worldWidth - this.w);
    this.landed = !wasGrounded && this.grounded;

    // Remember where we last stood on solid ground, for pit respawns.
    this.safeTimer += dt;
    if (this.grounded && !isOverGap(this.bounds) && !this.spikesBelow()) {
      if (this.safeTimer > 0.15) {
        this.lastSafe = { x: this.x, y: this.y };
        this.safeTimer = 0;
      }
    }
  }

  spikesBelow() {
    const spikes = this.level?.spikes || this.platformList?.spikes || [];
    return spikes.some((spike) =>
      this.x + this.w > spike.x + 4 && this.x < spike.x + spike.w - 4 && FLOOR_Y - this.y - this.h < 40);
  }

  levelPlatforms() { return this.level?.platforms || []; }

  draw(ctx) {
    if (this.invulnerable > 0 && Math.floor(this.invulnerable * 20) % 2 === 0) return;
    if (this.invulnerable > 0) ctx.globalAlpha = 0.92;
    drawPlayerArt(ctx, this);
    ctx.globalAlpha = 1;

    // Wand in hand once claimed.
    if (this.wand) {
      const sx = this.facing > 0 ? this.x + this.w - 8 : this.x + 8;
      ctx.save();
      ctx.strokeStyle = '#e5bb45';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, this.y + 48);
      ctx.lineTo(sx + this.facing * 8, this.y + 90);
      ctx.stroke();
      ctx.shadowColor = '#fce886';
      ctx.shadowBlur = 16;
      ctx.fillStyle = '#fff0a6';
      ctx.beginPath();
      ctx.arc(sx, this.y + 42, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (this.attackTimer > 0) {
      drawSwordSwing(ctx, this, 1 - this.attackTimer / PLAYER.attackWindow);
    }

    // Collectible magnet aura.
    if (this.wand) {
      ctx.save();
      ctx.globalAlpha = 0.08 + Math.sin(this.animTime * 3) * 0.03;
      const glow = ctx.createRadialGradient(this.cx, this.cy, 10, this.cx, this.cy, 110);
      glow.addColorStop(0, '#ffe99a');
      glow.addColorStop(1, 'rgba(255,233,154,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(this.cx, this.cy, 110, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
}

// ---------------------------------------------------------------------------
// Projectiles
// ---------------------------------------------------------------------------
export class Projectile extends Entity {
  constructor(x, y, vx, vy, options = {}) {
    const { radius = 13, hostile = true, damage = 12, color = '#be74ef', gravity = 0, kind = 'orb' } = options;
    super(x - radius, y - radius, radius * 2, radius * 2);
    this.vx = vx; this.vy = vy;
    this.hostile = hostile;
    this.damage = damage;
    this.color = color;
    this.gravity = gravity;
    this.kind = kind;
    this.life = 4;
    this.spin = 0;
  }
  update(dt) {
    this.vy += this.gravity * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.life -= dt;
    this.spin += dt * 8;
    if (this.life <= 0 || this.y > HEIGHT + 80) this.alive = false;
  }
  draw(ctx) {
    ctx.save();
    const cx = this.cx, cy = this.cy;
    if (this.kind === 'bolt') {
      ctx.shadowColor = this.color;
      ctx.shadowBlur = 22;
      ctx.strokeStyle = this.color;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - this.vx * 0.03, cy);
      ctx.lineTo(cx, cy);
      ctx.stroke();
      ctx.fillStyle = '#fffbe0';
      ctx.beginPath(); ctx.arc(cx, cy, this.w * 0.28, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      return;
    }
    ctx.shadowColor = this.color;
    ctx.shadowBlur = 20;
    ctx.fillStyle = this.color;
    ctx.beginPath(); ctx.arc(cx, cy, this.w * 0.45, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff1d0';
    ctx.beginPath(); ctx.arc(cx - 3, cy - 3, this.w * 0.16, 0, Math.PI * 2); ctx.fill();
    // Little trailing wisps.
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = this.color;
    ctx.beginPath(); ctx.arc(cx - this.vx * 0.02, cy - this.vy * 0.02, this.w * 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// Enemies
// ---------------------------------------------------------------------------
export class Enemy extends Entity {
  constructor(x, y, options = {}) {
    const {
      hp = 45, w = 54, h = 78, speed = 88, damage = 12, tint = '#a8484f',
      patrol = 160, xp = 1, name = 'WARRIOR',
    } = options;
    super(x, y, w, h);
    this.hp = hp; this.maxHp = hp;
    this.speed = speed; this.damage = damage;
    this.tint = tint; this.patrolRange = patrol;
    this.xp = xp; this.name = name;
    this.cooldown = 0.4;
    this.facing = -1;
    this.hitFlash = 0;
    this.animTime = 0;
    this.moving = false;
    this.vx = 0; this.vy = 0;
    this.stun = 0;
    this.knockVx = 0; this.knockVy = 0;
    this.grounded = true;
    this.homeX = x;
    this.leash = patrol;
    this.state = 'idle';
    this.stateTimer = 0;
    this.attacking = 0;
  }

  hit(damage, sourceX) {
    this.hp -= damage;
    this.hitFlash = 0.16;
    this.stun = 0.22;
    this.knockVx = (this.cx < sourceX ? -1 : 1) * 300;
    this.knockVy = -150;
    this.grounded = false;
    if (this.hp <= 0) { this.alive = false; return true; }
    return false;
  }

  update(dt, game) {
    this.animTime += dt;
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.hitFlash = Math.max(0, this.hitFlash - dt);
    this.stun = Math.max(0, this.stun - dt);

    const player = game.player;
    const dx = player.cx - this.cx;
    const distance = Math.abs(dx);
    if (this.stun <= 0) this.facing = dx >= 0 ? 1 : -1;

    if (this.stun > 0 || !this.grounded) {
      this.x += this.knockVx * dt;
      this.y += this.knockVy * dt;
      this.knockVy += 1500 * dt;
      this.knockVx = approach(this.knockVx, 0, 900 * dt);
      if (this.y + this.h >= FLOOR_Y) {
        this.y = FLOOR_Y - this.h;
        this.knockVy = 0;
        this.grounded = true;
      }
      this.moving = false;
    } else {
      // Enemies guard their own stretch of the level. They chase nearby
      // intruders but walk home instead of following you forever.
      const leash = Math.abs(this.x - this.homeX) < this.leash + 160;
      const aggro = distance < 420 && leash;
      let desired = 0;
      if (aggro && distance > this.w * 0.7) desired = Math.sign(dx) * this.speed;
      else if (!aggro) {
        const homeDx = this.homeX - this.x;
        if (Math.abs(homeDx) > 40) desired = Math.sign(homeDx) * this.speed * 0.5;
        else {
          if (this.x < this.homeX - this.patrolRange) this.patrolDir = 1;
          if (this.x > this.homeX + this.patrolRange) this.patrolDir = -1;
          desired = (this.patrolDir ?? 1) * this.speed * 0.4;
        }
      }
      this.vx = approach(this.vx, desired, 620 * dt);
      this.x += this.vx * dt;
      this.x = clamp(this.x, Math.max(0, this.homeX - this.patrolRange - 60), this.homeX + this.patrolRange + 60);
      this.y = FLOOR_Y - this.h;
      this.moving = Math.abs(this.vx) > 8;
      this.z = 1;
    }
    this.attacking = Math.max(0, this.attacking - dt);
  }

  draw(ctx) {
    const drawnH = this.h * 1.16;
    const drawnW = this.w * 1.12;
    drawFighter(ctx, {
      x: this.cx - drawnW / 2, y: this.y + this.h - drawnH, w: drawnW, h: drawnH, facing: this.facing,
      time: this.animTime, moving: this.moving && this.stun <= 0,
      cloth: this.tint, plate: this.plate || '#5d6b76', trim: '#c9a86a',
      hit: this.hitFlash > 0, weaponSwing: this.attacking > 0 ? 0.9 : 0,
      size: this.weaponScale || 1,
    });
    this.drawHealth(ctx);
  }

  drawHealth(ctx) {
    if (this.hp >= this.maxHp) return;
    ctx.save();
    ctx.fillStyle = 'rgba(16,11,22,.76)';
    ctx.fillRect(this.x + 4, this.y - 11, this.w - 8, 5);
    ctx.fillStyle = '#e96865';
    ctx.fillRect(this.x + 4, this.y - 11, (this.w - 8) * clamp(this.hp / this.maxHp, 0, 1), 5);
    ctx.restore();
  }
}

export class Bee extends Enemy {
  constructor(x, y) {
    super(x, y, { hp: 26, w: 84, h: 50, speed: 168, damage: 18, tint: '#e9ad3b', patrol: 200, xp: 1, name: 'HIVE BEE' });
    this.baseY = y;
    this.phase = Math.random() * Math.PI * 2;
    this.grounded = false;
    this.aggroRange = 460;
  }
  update(dt, game) {
    this.animTime += dt;
    this.phase += dt * 10;
    this.hitFlash = Math.max(0, this.hitFlash - dt);
    this.cooldown = Math.max(0, this.cooldown - dt);
    const player = game.player;
    const dx = player.cx - this.cx;
    const dy = (player.y + 40) - this.cy;
    this.facing = dx >= 0 ? 1 : -1;
    if (this.stun > 0) {
      this.stun -= dt;
      this.x += this.knockVx * dt;
      this.y += this.knockVy * dt;
      this.knockVy += 700 * dt;
    } else if (Math.abs(dx) < this.aggroRange && Math.abs(this.x - this.homeX) < 620) {
      // Swoop toward the player at chest height so the sword can reach them.
      const tx = player.cx - Math.sign(dx) * 34;
      const ty = player.y + 34 + Math.sin(game.time * 2.6 + this.phase) * 20;
      this.x = approach(this.x, tx, this.speed * dt);
      this.y = approach(this.y, ty, this.speed * 0.7 * dt);
    } else {
      this.x = this.homeX + Math.sin(game.time * 1.2 + this.phase) * 60;
      this.y = this.baseY + Math.sin(game.time * 2.2 + this.phase) * 18;
    }
    this.x = clamp(this.x, 0, game.worldWidth - this.w);
    this.y = clamp(this.y, 60, FLOOR_Y - this.h - 90);
  }
  draw(ctx) {
    const cx = this.cx, cy = this.cy;
    const wing = Math.sin(this.phase) * 0.5;
    ctx.save();
    // Wings.
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = '#d8ecff';
    ctx.beginPath(); ctx.ellipse(cx - 20, cy - 14, 17, 9 + wing * 5, -0.45, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 20, cy - 14, 17, 9 - wing * 5, 0.45, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    // Body.
    const grad = ctx.createLinearGradient(cx, cy - 16, cx, cy + 16);
    grad.addColorStop(0, this.hitFlash > 0 ? '#fff4d6' : '#f2c258');
    grad.addColorStop(1, '#c0832b');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.ellipse(cx, cy, 23, 16, 0, 0, Math.PI * 2); ctx.fill();
    // Stripes.
    ctx.fillStyle = '#3f2a24';
    ctx.fillRect(cx - 9, cy - 14, 6, 28);
    ctx.fillRect(cx + 4, cy - 14, 6, 28);
    // Head + stinger.
    ctx.beginPath(); ctx.arc(cx + this.facing * 18, cy - 2, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2a1d20';
    ctx.beginPath(); ctx.arc(cx + this.facing * 21, cy - 5, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d9d3c6';
    ctx.beginPath();
    ctx.moveTo(cx - this.facing * 22, cy);
    ctx.lineTo(cx - this.facing * 32, cy - 4);
    ctx.lineTo(cx - this.facing * 22, cy + 4);
    ctx.fill();
    ctx.restore();
    this.drawHealth(ctx);
  }
}

export class Warrior extends Enemy {
  constructor(x) {
    super(x, FLOOR_Y - 80, { hp: 58, w: 58, h: 80, speed: 96, damage: 14, tint: '#678394', patrol: 150, xp: 2, name: 'UNDERWORLD WARRIOR' });
    this.armor = true;
    this.plate = '#6c7d88';
    this.weaponScale = 1.15;
    this.lungeTimer = 1.4;
  }
  update(dt, game) {
    super.update(dt, game);
    const dx = game.player.cx - this.cx;
    if (this.stun <= 0 && Math.abs(dx) < 240) {
      this.lungeTimer -= dt;
      if (this.lungeTimer <= 0) {
        this.lungeTimer = 2.2 + Math.random() * 0.8;
        this.vx = Math.sign(dx) * 420;
        this.attacking = 0.3;
        if (game.fx) game.fx.play('swing');
      }
    }
  }
  draw(ctx) {
    super.draw(ctx);
    ctx.save();
    const dir = this.facing;
    const hx = dir > 0 ? this.x + this.w - 4 : this.x + 4;
    ctx.strokeStyle = '#dce6e9';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hx, this.y + 52);
    ctx.lineTo(hx + dir * 30, this.y + (this.attacking > 0 ? 34 : 20));
    ctx.stroke();
    ctx.strokeStyle = '#9d643a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(hx + dir * 5, this.y + 40);
    ctx.lineTo(hx + dir * 13, this.y + 50);
    ctx.stroke();
    // Shield.
    ctx.fillStyle = '#5b6f7c';
    ctx.beginPath();
    ctx.ellipse(hx - dir * 26, this.y + 46, 11, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c9a86a';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
}

export class Khokkhos extends Enemy {
  constructor(x) {
    super(x, FLOOR_Y - 88, { hp: 76, w: 74, h: 88, speed: 78, damage: 19, tint: '#4f9361', patrol: 120, xp: 3, name: 'KHOKKHOS' });
    this.chargeTimer = 2.4;
    this.plate = '#4d6b52';
    this.weaponScale = 1.45;
    this.tint = '#4f9361';
  }
  update(dt, game) {
    super.update(dt, game);
    const dx = game.player.cx - this.cx;
    if (this.stun <= 0 && Math.abs(dx) < 330) {
      this.chargeTimer -= dt;
      if (this.chargeTimer <= 0) {
        this.chargeTimer = 3 + Math.random();
        this.vx = Math.sign(dx) * 560;
        this.attacking = 0.5;
        if (game.fx) game.fx.play('swingHeavy');
      }
    }
  }
  draw(ctx) {
    super.draw(ctx);
    ctx.save();
    // Bone tusks across the chest.
    ctx.fillStyle = '#fff0c9';
    ctx.beginPath();
    ctx.moveTo(this.x + 16, this.y + 43); ctx.lineTo(this.x + 27, this.y + 68); ctx.lineTo(this.x + 32, this.y + 42);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(this.x + 58, this.y + 43); ctx.lineTo(this.x + 47, this.y + 68); ctx.lineTo(this.x + 42, this.y + 42);
    ctx.fill();
    // Angry eyes.
    ctx.fillStyle = '#ffdf8a';
    ctx.fillRect(this.x + 22, this.y + 15, 8, 3);
    ctx.fillRect(this.x + 40, this.y + 15, 8, 3);
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// Bosses
// ---------------------------------------------------------------------------
const BOSS_SETTINGS = {
  demon: { hp: 240, w: 122, h: 150, speed: 74, damage: 24, color: '#a93a48', name: 'THE DEMON', subtitle: 'Warden of the Palace Gate' },
  witch: { hp: 300, w: 106, h: 144, speed: 60, damage: 18, color: '#8e5fbd', name: 'THE WITCH', subtitle: 'Keeper of the Hexing Flame' },
  king: { hp: 380, w: 118, h: 154, speed: 66, damage: 26, color: '#b78c3d', name: 'KING RAMMOHAN', subtitle: 'Sovereign of Patalpuri' },
};

export class Boss extends Enemy {
  constructor(kind, x) {
    const settings = BOSS_SETTINGS[kind];
    super(x, FLOOR_Y - settings.h, {
      hp: settings.hp, w: settings.w, h: settings.h, speed: settings.speed,
      damage: settings.damage, tint: settings.color, patrol: 320, xp: 25, name: settings.name,
    });
    this.kind = kind;
    this.name = settings.name;
    this.subtitle = settings.subtitle;
    this.color = settings.color;
    this.phase = 1;
    this.action = 'approach';
    this.actionTime = 0;
    this.actionDuration = 1.2;
    this.windup = 0;
    this.fired = false;
    this.projectileCount = 1;
    this.attackFlash = 0;
    this.rage = false;
    this.grounded = true;
  }

  hit(damage, sourceX) {
    const killed = super.hit(damage, sourceX);
    if (!killed && this.hp / this.maxHp < 0.5 && !this.rage) {
      this.rage = true;
      this.phase = 2;
    }
    return killed;
  }

  update(dt, game) {
    this.animTime += dt;
    this.hitFlash = Math.max(0, this.hitFlash - dt);
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.stun = Math.max(0, this.stun - dt);
    this.attackFlash = Math.max(0, this.attackFlash - dt);
    const player = game.player;
    const dx = player.cx - this.cx;
    this.facing = dx >= 0 ? 1 : -1;
    const speedScale = this.rage ? 1.35 : 1;

    if (this.stun > 0) {
      this.x += this.knockVx * dt;
      this.y += this.knockVy * dt;
      this.knockVy += 1200 * dt;
      if (this.y + this.h >= FLOOR_Y) { this.y = FLOOR_Y - this.h; this.knockVy = 0; }
      return;
    }

    this.actionTime += dt;
    if (this.actionTime >= this.actionDuration) this.chooseAction(game, dx);

    switch (this.action) {
      case 'approach': {
        const target = Math.sign(dx) * this.speed * speedScale * (Math.abs(dx) > 70 ? 1 : 0);
        this.vx = approach(this.vx, target, 700 * dt);
        this.x += this.vx * dt;
        this.moving = Math.abs(this.vx) > 10;
        break;
      }
      case 'projectile': {
        this.vx = approach(this.vx, 0, 900 * dt);
        this.x += this.vx * dt;
        this.moving = false;
        if (!this.fired && this.actionTime >= this.windup) {
          this.fire(game);
          this.fired = true;
          this.attackFlash = 0.25;
        }
        break;
      }
      case 'slam': {
        this.vx = approach(this.vx, 0, 900 * dt);
        this.x += this.vx * dt;
        this.moving = false;
        if (!this.fired && this.actionTime >= this.windup) {
          this.slam(game);
          this.fired = true;
          this.attackFlash = 0.3;
        }
        break;
      }
      case 'flurry': {
        // Short wind-up, then a committed charge that cannot be cancelled.
        if (this.actionTime < this.windup) {
          this.moving = false;
          this.vx = 0;
        } else if (this.actionTime < this.windup + 0.34) {
          this.vx = this.facing * 640 * speedScale;
          this.x += this.vx * dt;
          this.moving = true;
          this.attackFlash = 0.2;
          if (!this.fired) { this.fired = true; game.fx.play('swingHeavy'); }
        } else {
          this.vx = approach(this.vx, 0, 1400 * dt);
          this.x += this.vx * dt;
          this.moving = false;
        }
        break;
      }
      default:
        this.vx = approach(this.vx, 0, 600 * dt);
        this.x += this.vx * dt;
        this.moving = false;
    }
    this.y = FLOOR_Y - this.h;
    this.x = clamp(this.x, this.arena[0] + 30, this.arena[1] - this.w - 30);
  }

  chooseAction(game, dx) {
    this.fired = false;
    this.actionTime = 0;
    const distance = Math.abs(dx);
    const far = distance > 300;
    const r = Math.random();
    let pick;
    if (this.kind === 'witch') {
      // The witch is a zoner: hex bolts from range, teleport-dash when cornered.
      pick = far
        ? (r < 0.55 ? 'projectile' : r < 0.85 ? 'approach' : 'flurry')
        : (r < 0.4 ? 'projectile' : r < 0.72 ? 'flurry' : 'approach');
    } else if (this.kind === 'demon') {
      // The demon is a bruiser: close the distance and slam.
      pick = far
        ? (r < 0.62 ? 'approach' : r < 0.88 ? 'slam' : 'projectile')
        : (r < 0.44 ? 'flurry' : r < 0.8 ? 'slam' : 'approach');
    } else {
      // The king mixes sceptre bolts with sweeping charges.
      pick = far
        ? (r < 0.6 ? 'approach' : r < 0.88 ? 'projectile' : 'flurry')
        : (r < 0.4 ? 'flurry' : r < 0.78 ? 'approach' : 'projectile');
    }
    this.action = pick;
    const rageScale = this.rage ? 0.78 : 1;
    if (pick === 'projectile') {
      this.windup = 0.42;
      this.actionDuration = (1.0 + (this.rage ? 0 : 0.35)) * rageScale + 0.25;
      this.projectileCount = this.rage ? 3 : this.kind === 'king' ? 2 : 1;
    } else if (pick === 'slam') {
      this.windup = 0.5;
      this.actionDuration = 1.25 * rageScale;
    } else if (pick === 'flurry') {
      this.windup = 0.3;
      this.actionDuration = 1.05 * rageScale;
    } else {
      this.windup = 0;
      this.actionDuration = (this.rage ? 1.05 : 1.4);
    }
  }

  fire(game) {
    const count = this.projectileCount || 1;
    const player = game.player;
    for (let i = 0; i < count; i += 1) {
      const spread = (i - (count - 1) / 2) * 0.17;
      const sx = this.cx + this.facing * 30;
      const sy = this.y + 60;
      const aim = Math.atan2(player.cy - sy, player.cx - sx) + spread;
      const speed = this.kind === 'witch' ? 340 : 315;
      game.projectiles.push(new Projectile(sx, sy, Math.cos(aim) * speed, Math.sin(aim) * speed, {
        damage: Math.round(this.damage * 0.6), radius: this.kind === 'king' ? 15 : 13,
        color: this.kind === 'king' ? '#ffd873' : '#bf83ed',
      }));
    }
    game.fx.play('swing');
  }

  slam(game) {
    // Shockwave: two ground projectiles skittering left and right.
    for (const dir of [-1, 1]) {
      game.projectiles.push(new Projectile(this.cx + dir * 40, FLOOR_Y - 16, dir * 380, 0, {
        damage: 16, radius: 15, color: '#e7b86a',
      }));
    }
    game.fx.play('hit');
    game.shake(7, 0.24);
    game.particles.burst(this.cx, FLOOR_Y, 16, '#d9a45c');
  }

  get telegraph() {
    if (this.fired || !this.windup) return 0;
    return clamp(this.actionTime / this.windup, 0, 1);
  }

  draw(ctx) {
    if (this.hitFlash > 0) ctx.globalAlpha = 1;
    if (this.kind === 'demon' || this.kind === 'witch') {
      ctx.fillStyle = 'rgba(8,5,12,.42)';
      ctx.beginPath();
      ctx.ellipse(this.cx, FLOOR_Y - 2, this.w * 0.7, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      const art = this.kind === 'demon' ? gameArt.demon : gameArt.witch;
      const painter = this.kind === 'demon' ? drawDemonArt : drawWitchArt;
      if (painter(ctx, art, this)) {
        if (this.hitFlash > 0) {
          ctx.save();
          ctx.globalAlpha = this.hitFlash * 1.2;
          ctx.fillStyle = '#fff5e1';
          ctx.fillRect(this.x - 14, this.y - 20, this.w + 28, this.h + 26);
          ctx.restore();
        }
        return;
      }
    }
    const charge = this.telegraph;
    if (charge > 0) {
      ctx.save();
      ctx.globalAlpha = 0.2 + charge * 0.55;
      ctx.strokeStyle = this.kind === 'king' ? '#ffd873' : '#d79bff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(this.cx + this.facing * this.w * 0.32, this.y + 58, 10 + charge * 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    const palette = {
      demon: { skin: '#9d5548', hair: '#3a1d28', cloth: '#8a3545', trim: '#d39c53', pants: '#392834', armor: true, cape: true, serrated: true },
      witch: { skin: '#d4a27c', hair: '#382844', cloth: '#694b8d', trim: '#d5b1ea', pants: '#382841', robe: true, hood: true, cape: true },
      king: { skin: '#b08160', hair: '#4a3630', cloth: '#8a6634', trim: '#f0cb6d', pants: '#4a3a33', robe: true, armor: true, crown: true, cape: true, regal: true },
    }[this.kind];
    // The king is drawn taller than his hitbox so he reads as a final boss.
    const artH = this.kind === 'king' ? this.h * 1.1 : this.h;
    const artW = this.kind === 'king' ? this.w * 1.08 : this.w;
    drawHumanoid(ctx, {
      x: this.cx - artW / 2, y: this.y + this.h - artH, w: artW, h: artH, facing: this.facing,
      time: this.animTime, moving: this.moving, hit: this.hitFlash > 0, ...palette,
    });
    ctx.save();
    if (this.kind === 'demon') {
      ctx.fillStyle = '#ead8c1';
      ctx.beginPath(); ctx.moveTo(this.x + 22, this.y + 34); ctx.lineTo(this.x + 8, this.y - 8); ctx.lineTo(this.x + 42, this.y + 18); ctx.fill();
      ctx.beginPath(); ctx.moveTo(this.x + this.w - 22, this.y + 34); ctx.lineTo(this.x + this.w - 8, this.y - 8); ctx.lineTo(this.x + this.w - 42, this.y + 18); ctx.fill();
      // Great sword.
      const dir = this.facing;
      const hx = dir > 0 ? this.x + this.w - 6 : this.x + 6;
      const swing = this.attackFlash > 0 ? 20 : 0;
      ctx.strokeStyle = '#cfd6de';
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(hx, this.y + 82); ctx.lineTo(hx + dir * (10 + swing), this.y + 20 + swing); ctx.stroke();
      ctx.strokeStyle = '#7a4f30';
      ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(hx - dir * 4, this.y + 96); ctx.lineTo(hx + dir * 4, this.y + 76); ctx.stroke();
    } else if (this.kind === 'witch') {
      ctx.strokeStyle = '#6a4d33';
      ctx.lineWidth = 5;
      const sx = this.x + this.w - 14;
      ctx.beginPath(); ctx.moveTo(sx, this.y + 130); ctx.lineTo(sx + 6, this.y + 16); ctx.stroke();
      ctx.shadowColor = '#d79bff';
      ctx.shadowBlur = 22 + Math.sin(this.animTime * 4) * 8;
      ctx.fillStyle = '#d9a6ff';
      ctx.beginPath(); ctx.arc(sx + 6, this.y + 10, 8, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
    } else {
      // Royal banner-cape and a long ceremonial sceptre.
      const cx = this.cx;
      const top = this.y + 38;
      const bottom = this.y + this.h - 2;
      ctx.fillStyle = '#5e2230';
      ctx.beginPath();
      ctx.moveTo(cx - 30, top);
      ctx.quadraticCurveTo(cx - 52 - this.facing * 8, top + 80, cx - 40, bottom);
      ctx.lineTo(cx, bottom - 12);
      ctx.lineTo(cx + 40, bottom);
      ctx.quadraticCurveTo(cx + 52, top + 80, cx + 30, top);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(240,203,109,.55)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = '#e9c65e';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      const sx = this.facing > 0 ? this.x + this.w - 6 : this.x + 6;
      const reach = this.attackFlash > 0 ? 34 : 12;
      ctx.beginPath();
      ctx.moveTo(sx, this.y + 122);
      ctx.lineTo(sx + this.facing * reach, this.y + 40);
      ctx.stroke();
      ctx.shadowColor = '#ffb3c0';
      ctx.shadowBlur = 16;
      ctx.fillStyle = '#ff6f83';
      ctx.beginPath(); ctx.arc(sx + this.facing * reach, this.y + 34, 8, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
    }
    ctx.restore();
  }
}

// The boss art images are injected by game.js to avoid a circular import.
export const gameArt = { demon: null, witch: null };
export function registerBossArt(demon, witch) {
  gameArt.demon = demon;
  gameArt.witch = witch;
}

function drawDemonArt(ctx, image, boss) {
  return drawBossImage(ctx, image, boss, 0.68);
}
function drawWitchArt(ctx, image, boss) {
  return drawBossImage(ctx, image, boss, 0.59);
}
function drawBossImage(ctx, image, boss, anchor) {
  if (!image?.complete || !image.naturalWidth) return false;
  const height = boss.h + 26;
  const width = height * image.naturalWidth / image.naturalHeight;
  ctx.save();
  ctx.translate(boss.cx, 0);
  ctx.scale(-1, 1); // Art faces left; all boss art is authored that way.
  ctx.drawImage(image, -width * anchor, FLOOR_Y - height, width, height);
  ctx.restore();
  return true;
}

// ---------------------------------------------------------------------------
// Pickups
// ---------------------------------------------------------------------------
export class Pickup extends Entity {
  constructor(x, y, kind = 'heart') {
    super(x - 13, y - 13, 26, 26);
    this.kind = kind;
    this.phase = Math.random() * Math.PI * 2;
    this.vy = -120;
    this.grounded = false;
    this.life = 18;
  }
  update(dt, game) {
    this.phase += dt * 4;
    this.life -= dt;
    if (this.life <= 0) this.alive = false;
    if (!this.grounded) {
      this.vy += 1200 * dt;
      this.y += this.vy * dt;
      if (this.y + this.h >= FLOOR_Y) { this.y = FLOOR_Y - this.h - 2; this.grounded = true; this.vy = 0; }
    }
    // Gentle pull when the player is close.
    const dx = game.player.cx - this.cx;
    const dy = game.player.cy - this.cy;
    const dist = Math.hypot(dx, dy);
    if (dist < 150) {
      this.x += (dx / dist) * 90 * dt;
      this.y += (dy / dist) * 90 * dt;
    }
  }
  draw(ctx) {
    const bob = Math.sin(this.phase) * 3;
    ctx.save();
    ctx.translate(this.cx, this.cy + bob);
    if (this.kind === 'heart') {
      ctx.shadowColor = '#ff8da0';
      ctx.shadowBlur = 16;
      ctx.fillStyle = '#f2778a';
      ctx.beginPath();
      ctx.moveTo(0, 4);
      ctx.bezierCurveTo(-14, -8, -22, 8, 0, 18);
      ctx.bezierCurveTo(22, 8, 14, -8, 0, 4);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.5)';
      ctx.beginPath(); ctx.ellipse(-5, 2, 3, 4, -0.4, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.shadowColor = '#ffe99a';
      ctx.shadowBlur = 16;
      ctx.fillStyle = '#f6d06f';
      ctx.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const angle = (i / 8) * Math.PI * 2 + this.phase * 0.3;
        const radius = i % 2 === 0 ? 13 : 6;
        ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}
