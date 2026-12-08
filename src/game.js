import {
  WIDTH, HEIGHT, FLOOR_Y, FIXED_STEP, PLAYER, clamp, intersects,
} from './config.js';
import { LEVEL, WORLD_WIDTH, zoneAt, groundAt } from './level.js';
import {
  Player, Projectile, Bee, Warrior, Khokkhos, Boss, Pickup,
  registerBossArt, gameArt,
} from './entities.js';
import { CHARACTER_ART } from './art/characters.js';
import { drawBackground, drawWorld, drawForeground, drawParticles, drawFloatingTexts, drawFallingShafts } from './art/scenery.js';
import {
  drawHud, drawMenu, drawDialogue, drawPause, drawEndScreen, drawBanner, drawVictoryFlare, setPortraitPainter,
} from './art/hud.js';
import { drawArindamPortrait } from './art/characters.js';
import { AudioEngine } from './audio.js';
import { Effects } from './fx.js';

registerBossArt(CHARACTER_ART.demon, CHARACTER_ART.witch);
setPortraitPainter(drawArindamPortrait);

const CHECKPOINT_KEY = 'guptodhon.checkpoint.v2';
const BEST_KEY = 'guptodhon.best.v2';
const MUTE_KEY = 'guptodhon.muted.v2';

function safeRead(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function safeWrite(key, value) {
  try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ }
}

const STORY = {
  intro: {
    title: 'THE EASTERN GATE',
    lines: [
      'Mayabati was taken through the eastern gate by the Maya Pori fairies.',
      'Only the Golden Wand of Patalpuri can open the road to Mayapuri.',
      'Arindam descends beneath the temple, where the dead keep their treasure.',
    ],
    next: 'playing',
  },
  demon: {
    title: 'THE DEMON',
    lines: [
      'The wardens of the palace gate have eaten better men than you.',
      'Prove your steel, prince of mortals.',
    ],
    next: 'playing',
  },
  witch: {
    title: 'THE WITCH',
    lines: [
      'I have burned a thousand lanterns with stolen years.',
      'Yours will make a lovely light.',
    ],
    next: 'playing',
  },
  king: {
    title: 'KING RAMMOHAN',
    lines: [
      'Patalpuri keeps its treasure. Patalpuri keeps its kings.',
      'Lay down your blade and become one of my shades.',
    ],
    next: 'playing',
  },
  victory: {
    title: 'THE GOLDEN WAND',
    lines: [
      'King Rammohan falls, and the throne room exhales after a thousand years.',
      'The Golden Wand burns in Arindam\'s hand. The path to Mayapuri is open.',
    ],
    next: 'win',
  },
};

export class Game {
  constructor(audio = new AudioEngine()) {
    this.audio = audio;
    this.fx = {
      play: (name) => this.audio.play(name),
    };
    this.best = safeRead(BEST_KEY, 0);
    this.muted = safeRead(MUTE_KEY, false);
    this.audio.setMuted(this.muted);
    this.state = 'menu';
    this.time = 0;
    this.reset();
  }

  get worldWidth() { return WORLD_WIDTH; }
  get level() { return LEVEL; }

  reset() {
    this.player = new Player();
    this.player.level = LEVEL;
    this.enemies = [];
    this.projectiles = [];
    this.pickups = [];
    this.particles = new Effects.ParticleSystem();
    this.floatingTexts = [];
    this.traps = LEVEL.fallingShafts.map((x) => ({
      x, timer: 0.6 + Math.random() * 2.6, active: false, fall: 0, warn: 0, y: -80,
    }));
    this.cameraX = 0;
    this.cameraShake = 0;
    this.cameraShakeTime = 0;
    this.time = 0;
    this.zone = zoneAt(this.player.x);
    this.spawnedWaves = new Set();
    this.activatedCheckpoints = new Set();
    this.boss = null;
    this.bossIndex = -1;
    this.bossesFelled = 0;
    this.bossIntro = null;
    this.banner = null;
    this.flash = 0;
    this.flashColor = 'hurt';
    this.dialogue = null;
    this.levelComplete = false;
    this.dialogueTitle = '';
    this.zoneTimer = 0;
    this.objectiveText = 'FIND KING RAMMOHAN';
  }

  // -------------------------------------------------------------------------
  // Checkpoints & saving
  // -------------------------------------------------------------------------
  saveCheckpoint(x, label) {
    safeWrite(CHECKPOINT_KEY, {
      x, label,
      hearts: this.player.hearts,
      score: this.player.score,
      wand: this.player.wand,
      felled: this.bossesFelled,
    });
  }

  loadCheckpoint() {
    const save = safeRead(CHECKPOINT_KEY, null);
    if (!save || typeof save.x !== 'number') return null;
    return save;
  }

  get hasSave() {
    return Boolean(this.loadCheckpoint());
  }

  beginRun(fromCheckpoint = false) {
    const save = fromCheckpoint ? this.loadCheckpoint() : null;
    this.reset();
    if (save) {
      // Resume at the last lantern the player lit.
      this.player.x = save.x + 70;
      this.player.y = FLOOR_Y - this.player.h;
      this.player.grounded = true;
      this.player.hearts = save.hearts || 0;
      this.player.score = save.score || 0;
      this.player.wand = Boolean(save.wand);
      // Fast-forward event flags so the player doesn't refight cleared bosses.
      this.spawnedWaves = new Set(LEVEL.waves.map((wave, index) => (wave.x < save.x ? index : -1)).filter((i) => i >= 0));
      this.bossesFelled = save.felled || 0;
      this.bossIndex = save.felled ? save.felled - 1 : -1;
      this.bossAnnounced = null;
      for (const checkpoint of LEVEL.checkpoints) {
        if (checkpoint.x <= save.x) this.activatedCheckpoints.add(checkpoint.x);
      }
      this.cameraX = clamp(this.player.x - 420, 0, WORLD_WIDTH - WIDTH);
      this.zone = zoneAt(this.player.x);
    }
    this.state = 'playing';
    this.time = 0;
    if (!save) {
      this.showDialogue(STORY.intro);
    } else {
      this.showBanner(`WELCOME BACK`, 'Your last lantern is still burning.');
    }
  }

  showDialogue(dialogue) {
    this.dialogue = dialogue;
    this.dialogueTime = 0;
    this.state = 'dialogue';
    this.announce(`${dialogue.title}. ${dialogue.lines.join(' ')}`);
  }

  showBanner(text, sub = '') {
    this.banner = { text, sub, time: 3.2, total: 3.2 };
  }

  announce(message) {
    const live = document.querySelector('#live-status');
    if (live) live.textContent = message;
  }

  shake(strength, duration) {
    this.cameraShake = Math.max(this.cameraShake, strength);
    this.cameraShakeTime = Math.max(this.cameraShakeTime, duration);
  }

  flashScreen(color = 'hurt') {
    this.flash = 1;
    this.flashColor = color;
  }

  // -------------------------------------------------------------------------
  // Update
  // -------------------------------------------------------------------------
  update(dt, input) {
    this.time += dt;
    // Only a fresh press starts a jump; holding the key must not auto-hop.
    if (!input.jump) this.jumpHeld = false;
    this.flash = Math.max(0, this.flash - dt * 3.2);
    if (this.banner) {
      this.banner.time -= dt;
      if (this.banner.time <= 0) this.banner = null;
    }
    if (this.cameraShakeTime > 0) {
      this.cameraShakeTime -= dt;
      if (this.cameraShakeTime <= 0) this.cameraShake = 0;
    }
    this.particles.update(dt);
    for (const text of this.floatingTexts) {
      text.life -= dt;
      text.y -= 34 * dt;
    }
    this.floatingTexts = this.floatingTexts.filter((text) => text.life > 0);

    if (input.mute) this.toggleMute();

    if (this.state === 'menu') {
      if (input.confirm || input.attack) {
        const save = this.loadCheckpoint();
        this.beginRun(Boolean(save));
      } else if (input.restart) {
        safeWrite(CHECKPOINT_KEY, null);
        this.beginRun(false);
      }
      return;
    }

    if (this.state === 'dialogue') {
      this.dialogueTime += dt;
      if (this.dialogueTime > 0.25 && (input.confirm || input.attack || input.pause)) {
        this.audio.play('ui');
        this.state = this.dialogue.next;
        if (this.state === 'win') {
          this.showBanner('PATALPURI CLEARED', 'The Golden Wand is yours.');
          this.audio.play('win');
          this.victoryTime = 0;
          for (let i = 0; i < 5; i += 1) {
            this.particles.burst(this.player.cx + (Math.random() - 0.5) * 240, this.player.cy - 60, 26, i % 2 ? '#ffe99a' : '#d7a1ff', { speed: 320, life: 1.2 });
          }
          if (this.player.score > this.best) {
            this.best = this.player.score;
            safeWrite(BEST_KEY, this.best);
          }
          safeWrite(CHECKPOINT_KEY, null);
        }
        this.dialogue = null;
      }
      return;
    }

    if (this.state === 'paused') {
      if (input.pause || input.confirm) this.state = 'playing';
      return;
    }

    if (this.state === 'gameover') {
      if (input.confirm) {
        const save = this.loadCheckpoint();
        this.beginRun(Boolean(save));
      } else if (input.restart) {
        this.state = 'menu';
        this.reset();
      }
      return;
    }

    if (this.state === 'win') {
      this.victoryTime = (this.victoryTime || 0) + dt;
      this.particles.update(dt);
      if (this.victoryTime > 1.1 && input.confirm) {
        this.beginRun(false);
      } else if (this.victoryTime > 1.1 && input.restart) {
        this.state = 'menu';
        this.reset();
      }
      return;
    }

    if (input.pause) {
      this.state = 'paused';
      this.audio.suspend();
      return;
    }

    this.updatePlaying(dt, input);
  }

  updatePlaying(dt, input) {
    const p = this.player;
    // Translate the physical key state into an edge-triggered jump press.
    const jumpPressed = input.jump && !this.jumpHeld;
    this.jumpHeld = input.jump;
    input = { ...input, jumpPressed: jumpPressed || input.jumpPressed };
    if (p.dead) {
      if (this.state !== 'gameover') {
        this.state = 'gameover';
        this.audio.play('gameover');
        this.announce('Game over. Press Enter to continue from your last lantern.');
      }
      return;
    }

    const previousZone = this.zone;
    p.update(dt, input);
    this.zone = zoneAt(p.x);
    if (this.zone !== previousZone) {
      this.showBanner(this.zone.name, this.zoneTagline(this.zone));
      this.announce(`${this.zone.name}.`);
    }
    if (p.landedHard) {
      p.landedHard = false;
      this.particles.burst(p.cx, p.y + p.h, 5, '#b9a49a');
      this.audio.play('land');
    }
    if (p.jumpedAt) this.audio.play('jump');

    // Boss arena barrier: once the fight starts, the gates hold.
    if (this.boss && !this.bossAnnounced) {
      this.bossAnnounced = this.boss.name;
      this.announce(`${this.boss.name}. ${this.boss.subtitle}.`);
    }
    if (this.boss) {
      const [left, right] = this.boss.arena;
      p.x = clamp(p.x, left + 26, right - p.w - 26);
    }

    // Falling into a chasm costs health and returns you to the ledge.
    if (p.y > HEIGHT + 40) {
      p.hp = Math.max(1, p.hp - 18);
      p.x = p.lastSafe.x;
      p.y = p.lastSafe.y - 4;
      p.vx = 0;
      p.vy = 0;
      p.invulnerable = 1.2;
      this.flashScreen('hurt');
      this.flash = 1;
      this.audio.play('hurt');
      this.cameraX = clamp(p.x - 420, 0, WORLD_WIDTH - WIDTH);
      return;
    }

    // Attacks.
    if (input.attack) {
      const swing = p.attack();
      if (swing) {
        this.audio.play(swing.index === 2 ? 'swingHeavy' : 'swing');
        if (swing.index === 2) this.shake(3, 0.1);
      }
    }
    if (p.attackTimer > 0) {
      const sword = p.swordBounds;
      for (const enemy of this.enemies) {
        if (!enemy.alive || p.hitThisSwing.has(enemy)) continue;
        if (intersects(sword, enemy.bounds)) {
          p.hitThisSwing.add(enemy);
          this.damageEnemy(enemy, p.combo.damage[p.comboIndex]);
        }
      }
    }

    if (input.lightning && p.wand && p.lightningCooldown <= 0) {
      p.lightningCooldown = 1.35;
      const x = p.cx + p.facing * 40;
      this.projectiles.push(new Projectile(x, p.y + 48, p.facing * 640, 0, {
        hostile: false, damage: 46, color: '#ffe66f', radius: 15, kind: 'bolt',
      }));
      this.audio.play('lightning');
      p.vx -= p.facing * 130;
    }

    // Enemy waves.
    for (let i = 0; i < LEVEL.waves.length; i += 1) {
      const wave = LEVEL.waves[i];
      if (this.spawnedWaves.has(i) || p.x < wave.x) continue;
      this.spawnedWaves.add(i);
      if (wave.type === 'bee') this.enemies.push(new Bee(wave.x + 80, wave.y ?? 340));
      if (wave.type === 'warrior') this.enemies.push(new Warrior(wave.x + 70));
      if (wave.type === 'khokkhos') this.enemies.push(new Khokkhos(wave.x + 70));
    }

    this.updateBoss(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updatePickups(dt, input);
    this.updateTraps(dt);
    this.updateSpikes(dt);
    this.updateCheckpoints();
    this.updateCamera(dt);
  }

  updateEnemies(dt) {
    const p = this.player;
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      enemy.update(dt, this);
      if (!intersects(p.bounds, enemy.bounds)) continue;
      // Push the player out of the enemy's body, then apply contact damage.
      const overlapX = Math.min(p.x + p.w, enemy.x + enemy.w) - Math.max(p.x, enemy.x);
      const overlapY = Math.min(p.y + p.h, enemy.y + enemy.h) - Math.max(p.y, enemy.y);
      if (overlapX > 0 && overlapY > 0 && overlapX < overlapY) {
        const side = p.cx < enemy.cx ? -1 : 1;
        p.x += side * overlapX;
        p.vx = side * Math.max(Math.abs(p.vx), 140);
      }
      if (enemy.cooldown <= 0 && p.invulnerable <= 0) {
        if (p.damage(enemy.damage, enemy.cx)) {
          this.onPlayerHurt(enemy.damage);
        }
        enemy.cooldown = enemy instanceof Boss ? 1 : PLAYER.contactCooldown;
      }
    }
    this.enemies = this.enemies.filter((enemy) => enemy.alive || enemy === this.boss && enemy.dying);
  }

  onPlayerHurt(amount) {
    this.flashScreen('hurt');
    this.shake(6, 0.2);
    this.audio.play('hurt');
    this.particles.burst(this.player.cx, this.player.cy, 8, '#e45c59');
    this.floatText(`-${Math.round(amount)}`, this.player.cx, this.player.y - 10, '#ff9b9b');
  }

  updateProjectiles(dt) {
    const p = this.player;
    for (const shot of this.projectiles) {
      if (!shot.alive) continue;
      shot.update(dt);
      if (shot.hostile) {
        if (intersects(p.bounds, shot.bounds) && p.damage(shot.damage, shot.cx)) {
          this.flashScreen('hurt');
          this.audio.play('hurt');
          this.shake(4, 0.12);
          shot.alive = false;
        }
      } else {
        for (const enemy of this.enemies) {
          if (!enemy.alive) continue;
          if (intersects(shot.bounds, enemy.bounds)) {
            this.damageEnemy(enemy, shot.damage);
            shot.alive = false;
            break;
          }
        }
      }
    }
    this.projectiles = this.projectiles.filter((shot) => shot.alive);
  }

  updatePickups(dt, input) {
    const p = this.player;
    for (const pickup of this.pickups) {
      if (!pickup.alive) continue;
      pickup.update(dt, this);
      if (!pickup.alive) continue;
      if (intersects(p.bounds, pickup.bounds)) {
        pickup.alive = false;
        if (pickup.kind === 'heart') {
          if (p.hearts > 0) {
            p.hearts -= 1;
            p.heal(30);
          } else {
            p.heal(18);
          }
          this.audio.play('heal');
          this.flashScreen('heal');
          this.floatText('+HEALTH', p.cx, p.y - 10, '#8be8b0');
        } else {
          p.score += 25;
          this.audio.play('pickup');
          this.floatText('+25', p.cx, p.y - 10, '#ffe99a');
        }
      }
    }
    this.pickups = this.pickups.filter((pickup) => pickup.alive);
  }

  updateTraps(dt) {
    const p = this.player;
    for (const trap of this.traps) {
      // Keep traps dormant inside a boss arena so fights stay readable.
      const near = Math.abs(p.x - trap.x) < 620;
      if (!near) {
        trap.timer = Math.max(trap.timer, 0.8);
        trap.active = false;
        trap.fall = 0;
        trap.warn = 0;
        continue;
      }
      trap.timer -= dt;
      if (trap.timer <= 0 && trap.fall <= 0) {
        if (trap.active || trap.y >= -70) {
          // Reset cycle.
          trap.timer = 2.6 + Math.random() * 1.6;
          trap.active = false;
          trap.y = -80;
          trap.fall = 0;
        } else {
          trap.warn = 0.55;
          trap.active = true;
          trap.y = 16;
          trap.fall = 1;
          trap.timer = 0.55;
        }
      }
      if (trap.warn > 0) trap.warn = Math.max(0, trap.warn - dt);
      if (trap.active) {
        trap.y += (trap.fall < 1 ? 620 : 2300) * dt;
        const block = { x: trap.x - 42, y: trap.y, w: 84, h: 58 };
        if (intersects(p.bounds, block) && p.invulnerable <= 0) {
          if (p.damage(22, trap.x)) {
            this.flashScreen('hurt');
            this.shake(5, 0.16);
            this.audio.play('hurt');
          }
        }
        if (trap.y + 58 >= FLOOR_Y) {
          trap.y = FLOOR_Y - 58;
          trap.fall = 2;
          this.shake(4, 0.18);
          this.particles.burst(trap.x, FLOOR_Y, 8, '#b9a49a');
          this.audio.play('land');
        }
      }
    }
  }

  updateSpikes(dt) {
    const p = this.player;
    if (p.invulnerable > 0) return;
    for (const spike of LEVEL.spikes) {
      if (p.x + p.w < spike.x + 4 || p.x > spike.x + spike.w - 4) continue;
      if (p.y + p.h >= FLOOR_Y - 22) {
        if (p.damage(16, p.cx + p.facing * -40)) {
          this.flashScreen('hurt');
          this.shake(4, 0.14);
          this.audio.play('hurt');
        }
        break;
      }
    }
  }

  updateCheckpoints() {
    const p = this.player;
    for (const checkpoint of LEVEL.checkpoints) {
      if (this.activatedCheckpoints.has(checkpoint.x)) continue;
      if (Math.abs(p.cx - checkpoint.x) < 48 && Math.abs(p.y + p.h - FLOOR_Y) < 24) {
        this.activatedCheckpoints.add(checkpoint.x);
        p.heal(20);
        this.saveCheckpoint(checkpoint.x, checkpoint.label);
        this.audio.play('checkpoint');
        this.flashScreen('heal');
        this.showBanner('LANTERN LIT', `${checkpoint.label} — progress saved.`);
        this.announce(`Checkpoint lit at ${checkpoint.label}. Health restored.`);
        this.particles.burst(checkpoint.x, FLOOR_Y - 120, 14, '#ffd98a');
      }
    }
  }

  updateBoss(dt) {
    const p = this.player;
    if (this.boss) {
      if (!this.boss.alive) {
        this.enemies = this.enemies.filter((enemy) => enemy !== this.boss);
        this.onBossDefeated(this.boss);
        this.boss = null;
      }
      return;
    }
    const next = LEVEL.bosses[this.bossIndex + 1];
    if (!next) return;
    if (p.x >= next.arena[0] + 40) {
      this.spawnBoss(next);
    }
  }

  spawnBoss(definition) {
    const boss = new Boss(definition.kind, definition.x - 120);
    boss.arena = definition.arena;
    boss.name = definition.name;
    boss.subtitle = definition.subtitle;
    this.boss = boss;
    this.bossAnnounced = null;
    this.bossIndex += 1;
    this.enemies.push(boss);
    this.showBanner(definition.name, definition.subtitle);
    this.audio.play('ui');
    // Barrier: whoever enters the arena fights to the end.
    this.player.x = Math.max(this.player.x, definition.arena[0] + 40);
    this.particles.burst(boss.cx, boss.cy, 24, '#d7a1ff');
    this.objectiveText = `DEFEAT ${definition.name}`;
  }

  onBossDefeated(boss) {
    this.bossesFelled += 1;
    this.player.score += 500;
    this.audio.play('bossDown');
    this.shake(10, 0.5);
    this.writeSaveAfterBoss();
    this.pickups.push(new Pickup(boss.cx - 20, FLOOR_Y - 80, 'heart'));
    this.pickups.push(new Pickup(boss.cx + 24, FLOOR_Y - 80, 'heart'));
    this.pickups.push(new Pickup(boss.cx + 68, FLOOR_Y - 80, 'gem'));
    this.player.heal(30);
    this.announce(`${boss.name} defeated. Score ${this.player.score}.`);
    if (this.bossIndex >= LEVEL.bosses.length - 1) {
      this.player.wand = true;
      this.player.score += 1000;
      this.showDialogue(STORY.victory);
      this.objectiveText = 'THE GOLDEN WAND IS YOURS';
    } else {
      this.showBanner('SEAL BROKEN', 'The way forward is open.');
      this.objectiveText = 'FIND KING RAMMOHAN';
      // Bosses are the biggest checkpoint in the level.
      this.saveCheckpoint(boss.x + 60, boss.name);
      this.activatedCheckpoints.add(boss.x + 60);
    }
  }

  writeSaveAfterBoss() {
    // Persist boss clears on the current lantern save so a resume never has to
    // refight a boss, even if the player hasn't reached the next lantern yet.
    const existing = this.loadCheckpoint();
    if (!existing) return;
    safeWrite(CHECKPOINT_KEY, {
      ...existing,
      felled: this.bossesFelled,
      score: this.player.score,
      wand: this.player.wand,
      hearts: this.player.hearts,
      x: Math.max(existing.x, this.player.x),
    });
  }

  damageEnemy(enemy, damage) {
    const killed = enemy.hit(damage, this.player.cx);
    this.audio.play('hit');
    this.particles.burst(enemy.cx, enemy.cy, 6, '#ffe0a0');
    this.floatText(String(damage), enemy.cx, enemy.y - 16, '#fff0c9');
    this.shake(2.5, 0.08);
    if (killed) {
      this.player.score += enemy instanceof Boss ? 0 : 100 * (enemy.xp || 1);
      this.particles.burst(enemy.cx, enemy.cy, 18, enemy.tint || '#e8a35c');
      this.audio.play('enemyDie');
      const dropChance = enemy instanceof Boss ? 1 : enemy.xp >= 3 ? 0.55 : 0.28;
      if (Math.random() < dropChance) {
        this.pickups.push(new Pickup(enemy.cx, enemy.cy, Math.random() < 0.6 ? 'heart' : 'gem'));
      }
    }
  }

  updateCamera(dt) {
    const p = this.player;
    const lookAhead = p.facing * 70;
    const target = clamp(p.x + p.w / 2 - WIDTH / 2 + lookAhead, 0, WORLD_WIDTH - WIDTH);
    this.cameraX += (target - this.cameraX) * Math.min(1, dt * 6.5);
    if (this.boss) {
      this.cameraX = clamp(this.cameraX, this.boss.arena[0] - 40, this.boss.arena[1] - WIDTH + 40);
    }
  }

  zoneTagline(zone) {
    return {
      'THE SUNKEN GATE': 'Beneath the temple, the dead keep their treasure.',
      'THE ROYAL PALACE': 'A court of dust and armour.',
      'THE TRAP HALL': 'Mind the falling stones.',
      "RAMMOHAN'S KEEP": 'The king is near. Steel yourself.',
    }[zone.name] || 'Keep moving forward.';
  }

  floatText(text, x, y, color) {
    this.floatingTexts.push({ text, x, y, color, life: 0.8, total: 0.8 });
  }

  toggleMute() {
    this.muted = !this.muted;
    this.audio.setMuted(this.muted);
    safeWrite(MUTE_KEY, this.muted);
    this.showBanner(this.muted ? 'SOUND OFF' : 'SOUND ON', 'Press M to toggle.');
  }

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------
  render(ctx) {
    ctx.save();
    if (this.cameraShake > 0) {
      const power = this.cameraShake * (this.cameraShakeTime > 0 ? 1 : 0);
      ctx.translate((Math.random() - 0.5) * power, (Math.random() - 0.5) * power);
    }
    drawBackground(ctx, this);

    ctx.save();
    ctx.translate(-Math.floor(this.cameraX), 0);
    drawWorld(ctx, this);
    for (const pickup of this.pickups) pickup.draw(ctx);
    for (const enemy of this.enemies) if (enemy.alive || enemy.dying) enemy.draw(ctx);
    for (const shot of this.projectiles) shot.draw(ctx);
    if (!this.player.dead) this.player.draw(ctx);
    ctx.restore();

    drawParticles(ctx, this);
    drawForeground(ctx, this);

    if (this.state === 'playing' || this.state === 'paused') {
      drawHud(ctx, this);
      drawBanner(ctx, this);
      drawFloatingTexts(ctx, this);
    }
    if (this.state === 'menu') drawMenu(ctx, this);
    if (this.state === 'dialogue' && this.dialogue) {
      drawHud(ctx, this);
      drawDialogue(ctx, this.dialogue);
    }
    if (this.state === 'paused') drawPause(ctx, this);
    if (this.state === 'gameover') drawEndScreen(ctx, this, false);
    if (this.state === 'win' && (this.victoryTime || 0) > 1.1) drawEndScreen(ctx, this, true);
    if (this.state === 'win' && (this.victoryTime || 0) <= 1.1) drawVictoryFlare(ctx, this);
    ctx.restore();
  }
}

export { FIXED_STEP };
