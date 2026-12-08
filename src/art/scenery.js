import { WIDTH, HEIGHT, FLOOR_Y, TILE, clamp, roundRect, seededRandom, shadeColor } from '../config.js';
import { zoneAt } from '../level.js';

const rand = seededRandom(9931);

// ---------------------------------------------------------------------------
// Parallax background: three depth layers tinted per zone.
// ---------------------------------------------------------------------------
const STARS = Array.from({ length: 46 }, () => ({
  x: rand() * WIDTH,
  y: rand() * 420 + 30,
  size: rand() * 2.2 + 1,
  speed: 4 + rand() * 10,
  twinkle: rand() * Math.PI * 2,
}));

const EMBERS = Array.from({ length: 30 }, () => ({
  x: rand() * WIDTH,
  y: rand() * HEIGHT,
  size: rand() * 2.4 + 0.8,
  speed: 6 + rand() * 16,
  drift: (rand() - 0.5) * 18,
  phase: rand() * Math.PI * 2,
}));

export function drawBackground(ctx, game) {
  const zone = zoneAt(game.player.x);
  const t = game.time;

  const gradient = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  gradient.addColorStop(0, zone.sky[0]);
  gradient.addColorStop(0.55, zone.sky[1]);
  gradient.addColorStop(1, zone.sky[2]);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Distant silhouettes.
  ctx.save();
  const far = -(game.cameraX * 0.12) % 320;
  for (let i = -1; i < 6; i += 1) {
    const x = far + i * 320;
    ctx.fillStyle = shadeColor(zone.sky[1], 10);
    ctx.globalAlpha = 0.8;
    if (zone.glyph === 'palace') {
      // Rows of arches.
      for (let a = 0; a < 3; a += 1) {
        const ax = x + a * 104;
        ctx.beginPath();
        ctx.moveTo(ax, HEIGHT);
        ctx.lineTo(ax, 250);
        ctx.quadraticCurveTo(ax + 38, 190, ax + 76, 250);
        ctx.lineTo(ax + 76, HEIGHT);
        ctx.closePath();
        ctx.fill();
      }
    } else if (zone.glyph === 'forge') {
      ctx.beginPath();
      ctx.moveTo(x, 120);
      ctx.lineTo(x + 60, 60);
      ctx.lineTo(x + 150, 120);
      ctx.lineTo(x + 150, HEIGHT);
      ctx.lineTo(x, HEIGHT);
      ctx.fill();
      ctx.fillStyle = shadeColor(zone.accent, -40);
      ctx.globalAlpha = 0.25;
      ctx.fillRect(x + 60, 250, 30, 220);
    } else if (zone.glyph === 'keep') {
      ctx.beginPath();
      ctx.moveTo(x, HEIGHT);
      ctx.lineTo(x, 210);
      ctx.lineTo(x + 40, 150);
      ctx.lineTo(x + 80, 210);
      ctx.lineTo(x + 200, 210);
      ctx.lineTo(x + 240, 150);
      ctx.lineTo(x + 280, 210);
      ctx.lineTo(x + 280, HEIGHT);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 74, 0);
      ctx.lineTo(x + 118, 250);
      ctx.lineTo(x + 92, 290);
      ctx.lineTo(x + 44, 150);
      ctx.lineTo(x, 0);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x + 150, 0);
      ctx.lineTo(x + 210, 0);
      ctx.lineTo(x + 250, 210);
      ctx.lineTo(x + 200, 260);
      ctx.lineTo(x + 160, 120);
      ctx.fill();
    }
  }
  ctx.restore();

  // Mid-layer cavern/architecture.
  ctx.save();
  const mid = -(game.cameraX * 0.32) % 256;
  ctx.globalAlpha = 0.9;
  for (let i = -1; i < 7; i += 1) {
    const x = mid + i * 256;
    ctx.fillStyle = zone.rock[1];
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 50, 0);
    ctx.quadraticCurveTo(x + 92, 150, x + 74, 236);
    ctx.lineTo(x + 24, 300);
    ctx.lineTo(x + 6, 150);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = zone.rock[0];
    ctx.fillRect(x + 150, 372, 106, HEIGHT - 372);
    ctx.fillStyle = shadeColor(zone.rock[0], 14);
    ctx.fillRect(x + 150, 372, 106, 8);
    // Glowing window slits.
    ctx.fillStyle = zone.accent;
    ctx.globalAlpha = 0.25 + Math.sin(t * 1.4 + i) * 0.06;
    ctx.fillRect(x + 172, 412, 10, 92);
    ctx.fillRect(x + 200, 396, 8, 108);
    ctx.globalAlpha = 0.9;
  }
  ctx.restore();

  // Dust motes / fireflies.
  ctx.save();
  for (let i = 0; i < STARS.length; i += 1) {
    const star = STARS[i];
    const x = (star.x - game.cameraX * 0.05 * (star.speed / 10) + t * star.speed) % WIDTH;
    const px = x < 0 ? x + WIDTH : x;
    ctx.globalAlpha = 0.18 + Math.sin(t * 2 + star.twinkle) * 0.14;
    ctx.fillStyle = i % 4 === 0 ? zone.accent : '#d9b98f';
    ctx.fillRect(px, star.y, star.size, star.size);
  }
  ctx.restore();

  // Zone haze near the floor.
  const haze = ctx.createLinearGradient(0, FLOOR_Y - 260, 0, FLOOR_Y);
  haze.addColorStop(0, 'rgba(0,0,0,0)');
  haze.addColorStop(1, 'rgba(5,3,9,.62)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, FLOOR_Y - 220, WIDTH, HEIGHT - FLOOR_Y + 220);
}

// ---------------------------------------------------------------------------
// World geometry.
// ---------------------------------------------------------------------------
export function drawWorld(ctx, game) {
  const zone = zoneAt(game.player.x);
  const viewLeft = game.cameraX - 120;
  const viewRight = game.cameraX + WIDTH + 120;

  drawFloor(ctx, game, zone, viewLeft, viewRight);
  drawGaps(ctx, game, viewLeft, viewRight);
  drawPlatforms(ctx, game, zone, viewLeft, viewRight);
  drawSpikes(ctx, game, viewLeft, viewRight);
  drawFallingShafts(ctx, game);
  drawProps(ctx, game, viewLeft, viewRight);
  drawTorches(ctx, game, viewLeft, viewRight);
  drawCheckpoints(ctx, game);
  drawArenaGates(ctx, game);
  drawSealedGates(ctx, game);
  drawLandmarksScene(ctx, game, viewLeft, viewRight);
  drawLandmarks(ctx, game, viewLeft, viewRight);
}

function drawFloor(ctx, game, zone, left, right) {
  const startCol = Math.max(0, Math.floor(left / TILE));
  const endCol = Math.ceil(right / TILE);
  for (const [spanStart, spanEnd] of game.level.floorSpans) {
    if (spanEnd * TILE < left || spanStart * TILE > right) continue;
    for (let col = Math.max(spanStart, startCol); col < Math.min(spanEnd, endCol); col += 1) {
      const x = col * TILE;
      const depth = HEIGHT - FLOOR_Y;
      ctx.fillStyle = shuffle(zone.rock[2], col, -34);
      ctx.fillRect(x, FLOOR_Y, TILE, depth);
      // Lip highlight.
      ctx.fillStyle = zone.accent;
      ctx.globalAlpha = 0.5;
      ctx.fillRect(x, FLOOR_Y, TILE - 2, 3);
      ctx.globalAlpha = 1;
      ctx.fillStyle = shadeColor(zone.rock[1], 12);
      ctx.fillRect(x + 2, FLOOR_Y + 4, TILE - 4, 10);
      // Masonry seams.
      ctx.strokeStyle = 'rgba(8,6,12,.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 2, FLOOR_Y + 40);
      ctx.lineTo(x + TILE - 3, FLOOR_Y + 40);
      ctx.moveTo(x + TILE / 2, FLOOR_Y + 14);
      ctx.lineTo(x + TILE / 2, FLOOR_Y + 39);
      ctx.moveTo(x + 18, FLOOR_Y + 41);
      ctx.lineTo(x + 18, FLOOR_Y + 70);
      ctx.stroke();
      // Moss / ash detail varies with column parity.
      if (col % 3 === 0) {
        ctx.fillStyle = zone.glyph === 'forge' ? 'rgba(197,120,86,.25)' : 'rgba(120,160,120,.16)';
        ctx.fillRect(x + 6, FLOOR_Y + 4, TILE - 16, 3);
      }
    }
  }
}

function shuffle(hex, index, amount) {
  return shadeColor(hex, ((index * 37) % 5) * 4 + amount);
}

function drawGaps(ctx, game, left, right) {
  for (const gap of game.level.gaps) {
    if (gap.x + gap.w < left || gap.x > right) continue;
    const gradient = ctx.createLinearGradient(0, FLOOR_Y, 0, HEIGHT);
    gradient.addColorStop(0, 'rgba(4,3,8,.2)');
    gradient.addColorStop(1, '#040307');
    ctx.fillStyle = gradient;
    ctx.fillRect(gap.x, FLOOR_Y, gap.w, HEIGHT - FLOOR_Y);
    // Cracked lip on both edges.
    for (const edge of [gap.x, gap.x + gap.w]) {
      const dir = edge === gap.x ? 1 : -1;
      ctx.fillStyle = '#16101f';
      ctx.beginPath();
      ctx.moveTo(edge, HEIGHT);
      ctx.lineTo(edge, FLOOR_Y);
      ctx.lineTo(edge + dir * 26, FLOOR_Y + 12);
      ctx.lineTo(edge - dir * 6, FLOOR_Y + 46);
      ctx.lineTo(edge, HEIGHT);
      ctx.fill();
    }
    // Warning glow at the bottom.
    const glow = ctx.createLinearGradient(0, HEIGHT - 70, 0, HEIGHT);
    glow.addColorStop(0, 'rgba(160,40,70,0)');
    glow.addColorStop(1, 'rgba(190,60,80,.22)');
    ctx.fillStyle = glow;
    ctx.fillRect(gap.x + 12, HEIGHT - 70, gap.w - 24, 70);
  }
}

function drawPlatforms(ctx, game, zone, left, right) {
  for (const platform of game.level.platforms) {
    if (platform.x + platform.w < left || platform.x > right) continue;
    ctx.fillStyle = 'rgba(5,4,10,.4)';
    roundRect(ctx, platform.x - 6, platform.y + 18, platform.w + 12, 18, 7); ctx.fill();

    const stone = ctx.createLinearGradient(0, platform.y, 0, platform.y + platform.h);
    stone.addColorStop(0, shadeColor(zone.rock[2], 42));
    stone.addColorStop(0.4, shadeColor(zone.rock[2], 10));
    stone.addColorStop(1, shadeColor(zone.rock[0], -6));
    ctx.fillStyle = stone;
    roundRect(ctx, platform.x, platform.y, platform.w, platform.h, 7); ctx.fill();

    ctx.fillStyle = zone.accent;
    ctx.globalAlpha = 0.65;
    roundRect(ctx, platform.x + 3, platform.y, platform.w - 6, 4, 2); ctx.fill();
    ctx.globalAlpha = 1;

    ctx.strokeStyle = 'rgba(0,0,0,.28)';
    ctx.lineWidth = 1;
    for (let seam = platform.x + 46; seam < platform.x + platform.w - 10; seam += 56) {
      ctx.beginPath();
      ctx.moveTo(seam, platform.y + 7);
      ctx.lineTo(seam - 4, platform.y + platform.h - 2);
      ctx.stroke();
    }
    // Hanging chains make floating slabs believable.
    ctx.strokeStyle = 'rgba(140,120,120,.22)';
    ctx.lineWidth = 2;
    for (const cx of [platform.x + 20, platform.x + platform.w - 20]) {
      ctx.beginPath();
      ctx.moveTo(cx, platform.y);
      ctx.lineTo(cx + (cx < platform.x + platform.w / 2 ? -6 : 6), Math.max(0, platform.y - 120));
      ctx.stroke();
    }
  }
}

function drawSpikes(ctx, game, left, right) {
  for (const spike of game.level.spikes) {
    if (spike.x + spike.w < left || spike.x > right) continue;
    ctx.fillStyle = '#1a1420';
    ctx.fillRect(spike.x, FLOOR_Y - 6, spike.w, 6);
    for (let s = 0; s < 3; s += 1) {
      const bx = spike.x + 6 + s * 20;
      const grad = ctx.createLinearGradient(bx, FLOOR_Y, bx, FLOOR_Y - 26);
      grad.addColorStop(0, '#5f6472');
      grad.addColorStop(1, '#e4e6ef');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(bx, FLOOR_Y);
      ctx.lineTo(bx + 9, FLOOR_Y - 27);
      ctx.lineTo(bx + 18, FLOOR_Y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    ctx.fillRect(spike.x + 2, FLOOR_Y - 3, spike.w - 4, 2);
  }
}

export function drawFallingShafts(ctx, game) {
  for (const trap of game.traps) {
    const { x, phase, warnY } = trap;
    // Ceiling collar.
    ctx.fillStyle = '#241a26';
    ctx.fillRect(x - 54, 0, 108, 16);
    ctx.fillStyle = '#4a3644';
    ctx.fillRect(x - 50, 12, 100, 5);

    // Ground shadow + warning line while the block is falling.
    if (trap.fall > 0) {
      const alpha = 0.25 + Math.sin(game.time * 28) * 0.12;
      ctx.fillStyle = `rgba(220,70,70,${alpha})`;
      ctx.fillRect(x - 36, FLOOR_Y - 2, 72, 4);
    }
    if (trap.warn > 0) {
      ctx.save();
      ctx.globalAlpha = 0.5 + Math.sin(game.time * 20) * 0.25;
      ctx.fillStyle = '#d76a6a';
      ctx.beginPath();
      ctx.moveTo(x, warnY + 26);
      ctx.lineTo(x - 8, warnY + 38);
      ctx.lineTo(x + 8, warnY + 38);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    if (!trap.active) continue;
    const y = trap.y;
    ctx.save();
    ctx.fillStyle = 'rgba(4,3,8,.35)';
    roundRect(ctx, x - 44, y + 48, 88, 14, 6); ctx.fill();
    const grad = ctx.createLinearGradient(0, y, 0, y + 58);
    grad.addColorStop(0, '#b9a8a0');
    grad.addColorStop(0.35, '#8a7378');
    grad.addColorStop(1, '#4e3b4a');
    ctx.fillStyle = grad;
    roundRect(ctx, x - 42, y, 84, 58, 8); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.18)';
    roundRect(ctx, x - 32, y + 10, 64, 6, 3); ctx.fill();
    ctx.fillStyle = '#33262f';
    ctx.fillRect(x - 30, y + 24, 60, 4);
    // Runes glow brighter as it drops.
    ctx.fillStyle = trap.fall > 0 ? '#ffd27a' : 'rgba(210,150,100,.55)';
    ctx.fillRect(x - 8, y + 36, 16, 3);
    ctx.restore();
  }
}

function drawProps(ctx, game, left, right) {
  const t = game.time;
  for (const prop of game.level.props) {
    if (prop.x < left || prop.x > right) continue;
    const groundX = prop.x;
    const scale = prop.scale;
    ctx.save();
    ctx.translate(groundX, FLOOR_Y);
    ctx.scale(scale, scale);
    ctx.globalAlpha = 0.9;
    if (prop.kind === 'stalagmite') {
      ctx.fillStyle = shadeColor(prop.zone.rock[2], -6);
      for (let i = 0; i < 3; i += 1) {
        const h = 44 + i * 18;
        ctx.beginPath();
        ctx.moveTo(-26 + i * 20, 0);
        ctx.lineTo(-16 + i * 20, -h);
        ctx.lineTo(-6 + i * 20, 0);
        ctx.fill();
      }
      ctx.fillStyle = shadeColor(prop.zone.rock[2], 18);
      ctx.fillRect(-18, -46, 3, 30);
    } else if (prop.kind === 'chainCrystal') {
      ctx.strokeStyle = 'rgba(120,104,110,.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -260);
      ctx.lineTo(0, -140);
      ctx.stroke();
      const pulse = 0.55 + Math.sin(t * 2 + prop.x) * 0.2;
      ctx.shadowColor = '#c07ef0';
      ctx.shadowBlur = 22 * pulse;
      ctx.fillStyle = `rgba(190,126,240,${pulse})`;
      ctx.beginPath();
      ctx.moveTo(-12, -140);
      ctx.lineTo(0, -178);
      ctx.lineTo(12, -140);
      ctx.lineTo(0, -112);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,240,255,.55)';
      ctx.fillRect(-2, -160, 3, 26);
    } else if (prop.kind === 'brazier') {
      ctx.fillStyle = '#3a2c33';
      ctx.fillRect(-7, -58, 14, 58);
      ctx.beginPath();
      ctx.moveTo(-24, -58);
      ctx.lineTo(24, -58);
      ctx.lineTo(14, -78);
      ctx.lineTo(-14, -78);
      ctx.closePath();
      ctx.fill();
      const flame = 1 + Math.sin(t * 8 + prop.x) * 0.18;
      ctx.shadowColor = '#ffb05a';
      ctx.shadowBlur = 26;
      const fire = ctx.createRadialGradient(0, -92, 2, 0, -92, 26 * flame);
      fire.addColorStop(0, 'rgba(255,240,190,.95)');
      fire.addColorStop(0.5, 'rgba(255,150,70,.75)');
      fire.addColorStop(1, 'rgba(200,60,40,0)');
      ctx.fillStyle = fire;
      ctx.beginPath();
      ctx.ellipse(0, -92, 20 * flame, 28 * flame, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    } else if (prop.kind === 'statue') {
      ctx.fillStyle = shadeColor(prop.zone.rock[2], 24);
      ctx.fillRect(-34, -20, 68, 20);
      ctx.fillRect(-24, -64, 48, 46);
      ctx.fillStyle = shadeColor(prop.zone.rock[2], 34);
      ctx.beginPath();
      ctx.arc(0, -84, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = shadeColor(prop.zone.rock[2], 12);
      ctx.beginPath();
      ctx.moveTo(-30, -64);
      ctx.lineTo(0, -108);
      ctx.lineTo(30, -64);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(20,14,26,.5)';
      ctx.fillRect(-14, -88, 10, 4);
      ctx.fillRect(4, -88, 10, 4);
    } else if (prop.kind === 'banner') {
      const sway = Math.sin(t * 1.6 + prop.x * 0.01) * 3;
      ctx.fillStyle = '#2a1d24';
      ctx.fillRect(-3, -240, 6, 240);
      ctx.fillStyle = prop.zone.accent;
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.moveTo(2, -236);
      ctx.lineTo(58 + sway, -232);
      ctx.lineTo(52 + sway, -168);
      ctx.lineTo(30 + sway, -150);
      ctx.lineTo(8 + sway, -168);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = '#f4e2bb';
      ctx.beginPath();
      ctx.arc(30 + sway, -196, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = seconaryGlyph(prop.zone.accent);
      ctx.beginPath();
      ctx.arc(30 + sway, -196, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function seconaryGlyph(accent) {
  return shadeColor(accent, -50);
}

function drawTorches(ctx, game, left, right) {
  const t = game.time;
  for (const torch of game.level.torches) {
    if (torch.x < left || torch.x > right) continue;
    ctx.save();
    ctx.translate(torch.x, torch.y);
    ctx.fillStyle = '#2b2029';
    ctx.fillRect(-3, 0, 6, 26);
    ctx.beginPath();
    ctx.moveTo(-11, 0);
    ctx.lineTo(11, 0);
    ctx.lineTo(6, -8);
    ctx.lineTo(-6, -8);
    ctx.closePath();
    ctx.fill();
    const flicker = 1 + Math.sin(t * 9 + torch.x) * 0.2;
    ctx.shadowColor = '#ffc169';
    ctx.shadowBlur = 30;
    const fire = ctx.createRadialGradient(0, -22, 1, 0, -22, 22 * flicker);
    fire.addColorStop(0, 'rgba(255,246,205,.9)');
    fire.addColorStop(0.45, 'rgba(255,170,80,.7)');
    fire.addColorStop(1, 'rgba(255,120,60,0)');
    ctx.fillStyle = fire;
    ctx.beginPath();
    ctx.ellipse(0, -22, 13 * flicker, 20 * flicker, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    // Warm pool of light on the floor.
    ctx.globalAlpha = 0.1;
    const pool = ctx.createRadialGradient(0, (FLOOR_Y - torch.y) + 6, 4, 0, (FLOOR_Y - torch.y) + 6, 150);
    pool.addColorStop(0, 'rgba(255,190,120,.7)');
    pool.addColorStop(1, 'rgba(255,190,120,0)');
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.ellipse(0, FLOOR_Y - torch.y + 6, 150, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// The temple gate Arindam enters through, plus the treasure niche at the far end.
function drawLandmarksScene(ctx, game, left, right) {
  if (left < 240) {
    ctx.save();
    ctx.translate(150, FLOOR_Y);
    // Stone archway.
    ctx.fillStyle = '#241a2b';
    ctx.beginPath();
    ctx.moveTo(-96, 0);
    ctx.lineTo(-96, -300);
    ctx.quadraticCurveTo(0, -420, 96, -300);
    ctx.lineTo(96, 0);
    ctx.lineTo(58, 0);
    ctx.lineTo(58, -286);
    ctx.quadraticCurveTo(0, -368, -58, -286);
    ctx.lineTo(-58, 0);
    ctx.closePath();
    ctx.fill();
    // Glowing portal inside.
    const portal = ctx.createLinearGradient(0, -290, 0, 0);
    portal.addColorStop(0, 'rgba(178,120,255,.55)');
    portal.addColorStop(1, 'rgba(70,40,120,.15)');
    ctx.fillStyle = portal;
    ctx.beginPath();
    ctx.moveTo(-56, 0);
    ctx.lineTo(-56, -286);
    ctx.quadraticCurveTo(0, -364, 56, -286);
    ctx.lineTo(56, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(232,197,120,.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-96, -300);
    ctx.quadraticCurveTo(0, -420, 96, -300);
    ctx.stroke();
    ctx.fillStyle = '#f3d68d';
    ctx.font = '700 12px "DM Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('T H E   S U N K E N   G A T E', 0, -440);
    ctx.restore();
  }
  if (right > game.level.exitX - 200) {
    // Treasure niche that lights up once the wand is claimed.
    const claimed = game.player.wand;
    ctx.save();
    ctx.translate(game.level.exitX + 120, FLOOR_Y);
    ctx.fillStyle = '#251a24';
    ctx.fillRect(-80, -360, 160, 360);
    ctx.fillStyle = claimed ? 'rgba(255,224,150,.32)' : 'rgba(120,90,160,.18)';
    ctx.fillRect(-58, -330, 116, 330);
    if (claimed) {
      ctx.shadowColor = '#ffe08a';
      ctx.shadowBlur = 40 + Math.sin(game.time * 3) * 12;
      ctx.strokeStyle = '#ffe08a';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(0, -300);
      ctx.lineTo(0, -200);
      ctx.stroke();
      ctx.fillStyle = '#fff4c4';
      ctx.beginPath();
      ctx.arc(0, -316, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    ctx.restore();
  }
}

function drawCheckpoints(ctx, game) {
  for (const checkpoint of game.level.checkpoints) {
    const activated = game.activatedCheckpoints.has(checkpoint.x);
    ctx.save();
    ctx.translate(checkpoint.x, FLOOR_Y);
    // Stone plinth.
    ctx.fillStyle = '#2c2029';
    ctx.fillRect(-22, -16, 44, 16);
    ctx.fillStyle = '#443040';
    ctx.fillRect(-26, -22, 52, 8);
    // Lantern post.
    ctx.fillStyle = '#3d2c33';
    ctx.fillRect(-3, -118, 6, 96);
    ctx.fillStyle = activated ? '#ffd98a' : '#5b4a4f';
    ctx.beginPath();
    ctx.moveTo(-14, -134);
    ctx.lineTo(0, -150);
    ctx.lineTo(14, -134);
    ctx.lineTo(10, -112);
    ctx.lineTo(-10, -112);
    ctx.closePath();
    ctx.fill();

    const glow = activated ? 0.7 + Math.sin(game.time * 3 + checkpoint.x) * 0.15 : 0.16;
    ctx.shadowColor = '#ffcf7a';
    ctx.shadowBlur = activated ? 26 : 8;
    ctx.fillStyle = `rgba(255,235,180,${glow})`;
    ctx.beginPath();
    ctx.ellipse(0, -123, 7, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    if (activated) {
      ctx.strokeStyle = 'rgba(255,214,140,.4)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, -123, 20 + Math.sin(game.time * 2) * 3, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawArenaGates(ctx, game) {
  for (const arena of game.level.bosses) {
    for (const edge of arena.arena) {
      if (Math.abs(edge - game.player.x) > WIDTH) continue;
      ctx.save();
      ctx.translate(edge, FLOOR_Y);
      ctx.fillStyle = '#211826';
      ctx.fillRect(-10, -262, 20, 262);
      ctx.fillStyle = '#4b3646';
      ctx.fillRect(-14, -262, 28, 10);
      // Spikes on the gate face.
      for (let i = 0; i < 5; i += 1) {
        ctx.fillStyle = i % 2 ? '#6d5560' : '#54404c';
        ctx.beginPath();
        ctx.moveTo(-8, -240 + i * 46);
        ctx.lineTo(0, -252 + i * 46);
        ctx.lineTo(8, -240 + i * 46);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}

// Spiked portcullises drop when a boss fight begins, so a fight can't be
// escaped mid-way. They lift again when the boss falls.
function drawSealedGates(ctx, game) {
  for (const boss of game.level.bosses) {
    const sealed = game.boss && game.boss.arena === boss.arena;
    const defeated = game.bossesFelled > game.level.bosses.indexOf(boss);
    if (!sealed && !defeated) continue;
    for (const [index, edge] of boss.arena.entries()) {
      ctx.save();
      ctx.translate(edge + (index === 0 ? -14 : 14), FLOOR_Y);
      if (sealed) {
        ctx.fillStyle = 'rgba(10,7,16,.92)';
        ctx.fillRect(-16, -300, 32, 300);
        ctx.fillStyle = '#3a2a34';
        for (let i = 0; i < 6; i += 1) {
          ctx.fillRect(-14 + (i % 2) * 8, -300 + i * 48, 12, 44);
        }
        ctx.fillStyle = '#e2825e';
        ctx.globalAlpha = 0.4 + Math.sin(game.time * 3) * 0.15;
        ctx.fillRect(-16, -300, 32, 300);
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = 'rgba(10,7,16,.7)';
        ctx.fillRect(-14, -300, 28, 40);
      }
      ctx.restore();
    }
  }
}

function drawLandmarks(ctx, game, left, right) {
  if (game.state === 'menu') return;
  ctx.save();
  ctx.font = '600 13px "DM Mono", monospace';
  ctx.textAlign = 'left';
  for (const zone of game.level.zones) {
    const x = zone.from + 140;
    if (x < left || x > right) continue;
    ctx.fillStyle = 'rgba(200,166,214,.6)';
    // Manual tracking (letterSpacing is not supported everywhere).
    const label = zone.name.split('').join(' ');
    ctx.fillText(label, x, 84);
    ctx.fillStyle = 'rgba(200,166,214,.2)';
    ctx.fillRect(x, 94, Math.max(84, label.length * 6), 1);
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Foreground vignette, embers and impact effects.
// ---------------------------------------------------------------------------
export function drawForeground(ctx, game) {
  const zone = zoneAt(game.player.x);
  ctx.save();
  for (const ember of EMBERS) {
    const x = (ember.x + game.time * ember.drift - game.cameraX * 0.16) % WIDTH;
    const px = x < 0 ? x + WIDTH : x;
    const y = (ember.y - game.time * ember.speed) % HEIGHT;
    const py = y < 0 ? y + HEIGHT : y;
    ctx.globalAlpha = 0.12 + Math.sin(game.time * 2 + ember.phase) * 0.08;
    ctx.fillStyle = zone.accent;
    ctx.fillRect(px, py, ember.size, ember.size);
  }
  ctx.globalAlpha = 1;

  // Vignette.
  const vignette = ctx.createRadialGradient(WIDTH / 2, HEIGHT / 2, HEIGHT * 0.45, WIDTH / 2, HEIGHT / 2, HEIGHT * 0.95);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(4,3,10,.6)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.restore();
}

export function drawParticles(ctx, game) {
  ctx.save();
  for (const particle of game.particles.items) {
    const alpha = clamp(particle.life / particle.total, 0, 1);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = particle.color;
    if (particle.kind === 'spark') {
      ctx.fillRect(particle.x, particle.y, particle.size, particle.size);
    } else {
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size * (0.5 + alpha * 0.7), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

export function drawFloatingTexts(ctx, game) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '700 13px "DM Mono", monospace';
  for (const text of game.floatingTexts) {
    const alpha = clamp(text.life / text.total, 0, 1);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = text.color;
    ctx.fillText(text.text, text.x, text.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}
