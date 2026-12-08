// Lightweight particle effects, kept out of the game loop for clarity.
export class ParticleSystem {
  constructor(limit = 260) {
    this.items = [];
    this.limit = limit;
  }

  spawn(particle) {
    if (this.items.length >= this.limit) this.items.shift();
    this.items.push({
      x: 0, y: 0, vx: 0, vy: 0, gravity: 0, size: 3,
      color: '#fff0c9', life: 0.5, total: 0.5, kind: 'spark', ...particle,
    });
  }

  burst(x, y, count, color, options = {}) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (options.speed ?? 180) * (0.4 + Math.random() * 0.9);
      this.spawn({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (options.lift ?? 40),
        gravity: options.gravity ?? 620,
        size: (options.size ?? 2.6) * (0.6 + Math.random() * 0.9),
        color,
        life: (options.life ?? 0.55) * (0.6 + Math.random() * 0.8),
        total: options.life ?? 0.55,
        kind: options.kind ?? 'spark',
      });
    }
  }

  trail(x, y, color) {
    this.spawn({
      x, y, vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40,
      size: 2 + Math.random() * 2, color, life: 0.3, total: 0.3, kind: 'orb',
    });
  }

  update(dt) {
    for (const particle of this.items) {
      particle.vy += particle.gravity * dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.life -= dt;
    }
    this.items = this.items.filter((particle) => particle.life > 0);
  }
}

export const Effects = { ParticleSystem };
