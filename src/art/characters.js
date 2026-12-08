import { clamp, roundRect, shadeColor } from '../config.js';

// Optional high-detail cutouts. If they fail to load (offline, blocked, slow),
// the hand-drawn vector versions below are used instead, so the game never
// renders a missing sprite.
function loadCharacterArt(filename) {
  const image = new Image();
  image.decoding = 'async';
  image.src = new URL(`../../assets/characters/${filename}`, import.meta.url).href;
  return image;
}

export const CHARACTER_ART = {
  arindam: loadCharacterArt('arindam.webp'),
  demon: loadCharacterArt('demon-boss.webp'),
  witch: loadCharacterArt('witch-boss.webp'),
};

export function drawCharacterArt(ctx, image, centerX, feetY, height, facing, artFacing, bodyAnchor = 0.3, motion = 0, moving = false) {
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

// A complete articulated humanoid drawn into a 60x100 local space.
export function drawHumanoid(ctx, options) {
  const {
    x, y, w, h, facing = 1, time = 0, moving = false, skin = '#c98d69',
    hair = '#30212a', cloth = '#3f668e', trim = '#e7c265', pants = '#413447',
    robe = false, armor = false, hit = false, crown = false, hood = false, cape = false,
    serrated = false, regal = false,
  } = options;
  ctx.save();
  ctx.translate(x + (facing < 0 ? w : 0), y);
  ctx.scale((facing < 0 ? -1 : 1) * w / 60, h / 100);
  const step = moving ? Math.sin(time * 13) * 6 : 0;
  const armSwing = moving ? Math.sin(time * 13 + Math.PI) * 4 : 0;
  const skinShade = hit ? '#fff0d4' : skin;
  const torso = hit ? '#fff1d5' : cloth;
  const skinGradient = ctx.createLinearGradient(14, 0, 46, 0);
  skinGradient.addColorStop(0, shadeColor(skinShade, -24));
  skinGradient.addColorStop(0.42, skinShade);
  skinGradient.addColorStop(0.78, shadeColor(skinShade, 12));
  skinGradient.addColorStop(1, shadeColor(skinShade, -16));

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Ground shadow, legs, boots.
  ctx.fillStyle = 'rgba(7,5,13,.3)';
  ctx.beginPath(); ctx.ellipse(30, 98, 23, 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = pants;
  ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(24, 65); ctx.lineTo(22 + step, 86); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(37, 65); ctx.lineTo(39 - step, 86); ctx.stroke();
  ctx.strokeStyle = '#282232';
  ctx.lineWidth = 12;
  ctx.beginPath(); ctx.moveTo(22 + step, 86); ctx.lineTo(17 + step, 94); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(39 - step, 86); ctx.lineTo(45 - step, 94); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.2)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(19 + step, 90); ctx.lineTo(25 + step, 90); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(41 - step, 90); ctx.lineTo(47 - step, 90); ctx.stroke();

  if (cape) {
    ctx.fillStyle = shadeColor(cloth, -34);
    ctx.beginPath();
    ctx.moveTo(18, 38); ctx.quadraticCurveTo(8, 66, 12, 92);
    ctx.quadraticCurveTo(30, 100, 48, 92); ctx.quadraticCurveTo(52, 66, 42, 38);
    ctx.closePath(); ctx.fill();
  }

  // Neck, arms, hands.
  ctx.fillStyle = skinGradient; roundRect(ctx, 23, 28, 15, 16, 6); ctx.fill();
  ctx.strokeStyle = torso;
  ctx.lineWidth = 12;
  ctx.beginPath(); ctx.moveTo(19, 40); ctx.lineTo(11, 56 + armSwing); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(42, 40); ctx.lineTo(49, 55 - armSwing); ctx.stroke();
  ctx.strokeStyle = skinGradient;
  ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(11, 56 + armSwing); ctx.lineTo(15, 66 + armSwing); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(49, 55 - armSwing); ctx.lineTo(46, 65 - armSwing); ctx.stroke();
  ctx.fillStyle = skinGradient;
  ctx.beginPath(); ctx.arc(15, 67 + armSwing, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(46, 66 - armSwing, 4.5, 0, Math.PI * 2); ctx.fill();

  // Tunic, robe and armour details.
  const fabric = ctx.createLinearGradient(12, 0, 48, 0);
  fabric.addColorStop(0, hit ? '#fff1d5' : shadeColor(cloth, -18));
  fabric.addColorStop(0.48, torso);
  fabric.addColorStop(1, shadeColor(cloth, -28));
  ctx.fillStyle = fabric;
  ctx.beginPath();
  ctx.moveTo(19, 36); ctx.quadraticCurveTo(30, 32, 42, 37);
  ctx.lineTo(49, 67); ctx.quadraticCurveTo(30, 72, 11, 67);
  ctx.closePath(); ctx.fill();
  if (robe) {
    ctx.fillStyle = shadeColor(cloth, -24);
    ctx.beginPath();
    ctx.moveTo(15, 53); ctx.lineTo(8, 83); ctx.quadraticCurveTo(30, 91, 52, 82);
    ctx.lineTo(45, 53); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = trim;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(17, 60); ctx.lineTo(13, 81); ctx.moveTo(43, 60); ctx.lineTo(48, 81); ctx.stroke();
  }
  if (serrated) {
    // Jagged chest plating for the demon.
    ctx.fillStyle = shadeColor(cloth, -26);
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(16 + i * 8, 40);
      ctx.lineTo(20 + i * 8, 34 + (i % 2) * 3);
      ctx.lineTo(24 + i * 8, 40 - (i % 2) * 2);
      ctx.lineTo(22 + i * 8, 52);
      ctx.lineTo(18 + i * 8, 52);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,180,120,.22)';
    ctx.fillRect(18, 54, 24, 2);
  }
  if (regal) {
    // Heavy jewelled gorget.
    ctx.fillStyle = shadeColor(trim, -26);
    roundRect(ctx, 16, 33, 28, 8, 3); ctx.fill();
    ctx.fillStyle = trim;
    roundRect(ctx, 17, 33, 26, 4, 2); ctx.fill();
    ctx.fillStyle = '#b9323f';
    ctx.beginPath(); ctx.arc(30, 40, 3.2, 0, Math.PI * 2); ctx.fill();
  }
  if (armor) {
    ctx.fillStyle = 'rgba(246,220,161,.22)';
    ctx.beginPath(); ctx.moveTo(15, 42); ctx.lineTo(28, 36); ctx.lineTo(33, 47); ctx.lineTo(20, 53); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = trim;
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(17, 43); ctx.lineTo(29, 39); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,244,219,.2)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(22, 48); ctx.quadraticCurveTo(26, 55, 23, 62);
  ctx.moveTo(39, 47); ctx.quadraticCurveTo(35, 55, 39, 61);
  ctx.stroke();
  ctx.fillStyle = trim; ctx.fillRect(13, 63, 34, 4);
  ctx.fillStyle = shadeColor(trim, -18); roundRect(ctx, 27, 61, 8, 7, 2); ctx.fill();
  ctx.fillStyle = '#f7e8c5'; ctx.fillRect(30, 63, 2, 3);

  // Face and hair.
  ctx.fillStyle = shadeColor(skinShade, -13);
  ctx.beginPath(); ctx.ellipse(30, 22, 4, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = skinGradient;
  ctx.beginPath();
  ctx.moveTo(17, 13); ctx.quadraticCurveTo(17, 3, 30, 4); ctx.quadraticCurveTo(44, 4, 43, 17);
  ctx.lineTo(41, 27); ctx.quadraticCurveTo(37, 35, 30, 36); ctx.quadraticCurveTo(22, 34, 19, 27);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = shadeColor(skinShade, 14);
  ctx.beginPath(); ctx.ellipse(19, 21, 3, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = shadeColor(skinShade, -21);
  ctx.beginPath(); ctx.moveTo(33, 19); ctx.lineTo(37, 21); ctx.lineTo(33, 23); ctx.fill();
  ctx.fillStyle = 'rgba(255,239,217,.95)';
  ctx.beginPath(); ctx.ellipse(35, 18, 3.1, 1.9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#25202a';
  ctx.beginPath(); ctx.arc(36, 18, 1.2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#38242a';
  ctx.lineWidth = 1.7;
  ctx.beginPath(); ctx.moveTo(32, 14); ctx.quadraticCurveTo(35, 11, 39, 14); ctx.stroke();
  ctx.strokeStyle = 'rgba(102,56,48,.65)';
  ctx.lineWidth = 1.2;
  if (!regal) {
    // A stern mouth for the king instead of a friendly smile.
    ctx.beginPath(); ctx.moveTo(33, 29); ctx.quadraticCurveTo(36, 31, 38, 29); ctx.stroke();
  }
  if (regal) {
    // Grey-streaked beard and moustache under the jaw.
    ctx.fillStyle = shadeColor(hair, 26);
    ctx.beginPath();
    ctx.moveTo(21, 26);
    ctx.quadraticCurveTo(24, 40, 30, 42);
    ctx.quadraticCurveTo(36, 40, 39, 26);
    ctx.quadraticCurveTo(34, 31, 30, 31);
    ctx.quadraticCurveTo(26, 31, 21, 26);
    ctx.fill();
    ctx.strokeStyle = shadeColor(hair, 46);
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(23, 29); ctx.quadraticCurveTo(30, 35, 37, 29); ctx.stroke();
  }
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.moveTo(17, 18); ctx.quadraticCurveTo(13, 2, 29, 2);
  ctx.quadraticCurveTo(45, 1, 44, 18); ctx.lineTo(40, 13); ctx.lineTo(35, 10);
  ctx.quadraticCurveTo(28, 17, 17, 18); ctx.fill();
  ctx.fillStyle = shadeColor(hair, 13);
  ctx.beginPath(); ctx.ellipse(25, 7, 8, 3, -0.15, Math.PI, Math.PI * 2); ctx.fill();

  if (hood) {
    ctx.fillStyle = shadeColor(cloth, -30);
    ctx.beginPath();
    ctx.moveTo(13, 34); ctx.quadraticCurveTo(9, -2, 30, -2);
    ctx.quadraticCurveTo(51, -2, 47, 34);
    ctx.lineTo(40, 30); ctx.quadraticCurveTo(39, 8, 30, 6);
    ctx.quadraticCurveTo(20, 8, 20, 30);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = trim; ctx.lineWidth = 1.4; ctx.stroke();
  }
  if (crown) {
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.moveTo(16, 11); ctx.lineTo(18, 1); ctx.lineTo(25, 8); ctx.lineTo(30, -3);
    ctx.lineTo(36, 8); ctx.lineTo(43, 1); ctx.lineTo(45, 12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b93e4c';
    ctx.beginPath(); ctx.arc(30, 7, 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function drawPlayerArt(ctx, player) {
  const rendered = drawCharacterArt(ctx, CHARACTER_ART.arindam, player.x + player.w / 2,
    player.y + player.h, 168, player.facing, 1, 0.34, player.animTime, player.animMoving);
  if (!rendered) {
    drawHumanoid(ctx, {
      x: player.x, y: player.y, w: player.w, h: player.h, facing: player.facing,
      time: player.walkTime, moving: player.animMoving, skin: '#d6a27e', hair: '#29212b',
      cloth: '#28639c', trim: '#edc75d', pants: '#34405c', robe: true,
    });
  }
}

export function drawArindamPortrait(ctx, x, feetY, height, facing, motion) {
  const ok = drawCharacterArt(ctx, CHARACTER_ART.arindam, x, feetY, height, facing, 1, 0.34, motion);
  if (!ok) {
    drawHumanoid(ctx, {
      x: x - 58, y: feetY - height, w: 116, h: height, facing, skin: '#d6a27e',
      hair: '#29212b', cloth: '#28639c', trim: '#edc75d', pants: '#34405c', robe: true,
    });
  }
  return ok;
}

export function artReady(image) {
  return Boolean(image?.complete && image.naturalWidth && image.naturalHeight);
}

export function drawSwordSwing(ctx, player, progress) {
  const p = player;
  const reach = p.combo.reach[p.comboIndex];
  const direction = p.facing;
  const cx = p.x + p.w / 2;
  const cy = p.y + 52;
  const ease = Math.sin(clamp(progress, 0, 1) * Math.PI);
  ctx.save();
  ctx.strokeStyle = `rgba(240,246,255,${0.35 + ease * 0.5})`;
  ctx.lineWidth = 5 + ease * 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, reach * 0.62, direction > 0 ? -0.95 : Math.PI - 0.7, direction > 0 ? 0.6 : Math.PI + 0.95);
  ctx.stroke();
  ctx.strokeStyle = `rgba(255,241,190,${0.5 * ease})`;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Underworld soldiers: a taller, helmeted silhouette so the rank-and-file read
// as threats next to the realistic hero and boss art.
// ---------------------------------------------------------------------------
export function drawFighter(ctx, options) {
  const {
    x, y, w, h, facing = 1, time = 0, moving = false, hit = false,
    cloth = '#678394', plate = '#5a6a75', trim = '#c9a86a', size = 1,
  } = options;
  const swing = moving ? Math.sin(time * 12) : 0;
  ctx.save();
  ctx.translate(x + (facing < 0 ? w : 0), y);
  ctx.scale((facing < 0 ? -1 : 1) * w / 60, h / 100);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const body = hit ? '#fff1d5' : cloth;
  const metal = hit ? '#fff8e6' : plate;

  // Shadow.
  ctx.fillStyle = 'rgba(5,4,10,.35)';
  ctx.beginPath(); ctx.ellipse(30, 98, 24, 4, 0, 0, Math.PI * 2); ctx.fill();

  // Tattered cloak behind the body.
  ctx.fillStyle = shadeColor(body, -34);
  ctx.beginPath();
  ctx.moveTo(22, 34);
  ctx.lineTo(10, 74);
  ctx.lineTo(4, 92);
  ctx.lineTo(18, 84);
  ctx.lineTo(24, 96);
  ctx.lineTo(32, 82);
  ctx.lineTo(40, 94);
  ctx.lineTo(46, 78);
  ctx.lineTo(50, 88);
  ctx.lineTo(44, 44);
  ctx.closePath();
  ctx.fill();

  // Legs and sabatons.
  ctx.strokeStyle = '#2c2631';
  ctx.lineWidth = 12;
  ctx.beginPath(); ctx.moveTo(24, 62); ctx.lineTo(21 + swing * 5, 88); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(36, 62); ctx.lineTo(39 - swing * 5, 88); ctx.stroke();
  ctx.strokeStyle = metal;
  ctx.lineWidth = 13;
  ctx.beginPath(); ctx.moveTo(21 + swing * 5, 88); ctx.lineTo(16 + swing * 5, 95); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(39 - swing * 5, 88); ctx.lineTo(45 - swing * 5, 95); ctx.stroke();

  // Torso armour.
  const grad = ctx.createLinearGradient(16, 0, 46, 0);
  grad.addColorStop(0, shadeColor(metal, -30));
  grad.addColorStop(0.45, metal);
  grad.addColorStop(1, shadeColor(metal, -46));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(22, 30); ctx.quadraticCurveTo(30, 26, 40, 30);
  ctx.lineTo(44, 56); ctx.lineTo(38, 66); ctx.lineTo(22, 66); ctx.lineTo(16, 56);
  ctx.closePath(); ctx.fill();
  // Belt and pauldrons.
  ctx.fillStyle = trim;
  ctx.globalAlpha = 0.85;
  ctx.fillRect(18, 60, 26, 4);
  ctx.globalAlpha = 1;
  ctx.fillStyle = shadeColor(metal, 22);
  ctx.beginPath(); ctx.ellipse(17, 34, 9, 7, -0.3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(43, 34, 9, 7, 0.3, 0, Math.PI * 2); ctx.fill();

  // Arms.
  ctx.strokeStyle = shadeColor(body, -12);
  ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(18, 38); ctx.lineTo(11, 56 + swing * 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(42, 38); ctx.lineTo(49, 55 - swing * 4); ctx.stroke();
  ctx.fillStyle = shadeColor(metal, -10);
  ctx.beginPath(); ctx.arc(11, 58 + swing * 4, 5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(49, 57 - swing * 4, 5, 0, Math.PI * 2); ctx.fill();

  // Helmet with horns and a glowing visor slit.
  ctx.fillStyle = shadeColor(metal, 8);
  ctx.beginPath();
  ctx.moveTo(20, 26);
  ctx.quadraticCurveTo(18, 8, 30, 6);
  ctx.quadraticCurveTo(42, 8, 40, 26);
  ctx.quadraticCurveTo(30, 31, 20, 26);
  ctx.fill();
  ctx.fillStyle = shadeColor(metal, -40);
  ctx.beginPath();
  ctx.moveTo(21, 20); ctx.lineTo(8, 4); ctx.lineTo(20, 12); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(39, 20); ctx.lineTo(52, 4); ctx.lineTo(40, 12); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(8,6,12,.85)';
  ctx.fillRect(21, 17, 18, 6);
  ctx.fillStyle = hit ? '#ffe6a0' : '#ffcf6a';
  ctx.shadowColor = '#ffb347';
  ctx.shadowBlur = 8;
  ctx.fillRect(23, 19, 6, 2.6);
  ctx.fillRect(32, 19, 5, 2.6);
  ctx.shadowBlur = 0;
  // Jaw guard and plume.
  ctx.strokeStyle = trim;
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(30, 6); ctx.lineTo(30, 25); ctx.stroke();

  // Weapon: a curved scimitar held forward, scaled per enemy type.
  ctx.save();
  ctx.translate(48, 60 - swing * 4);
  ctx.rotate(-0.5 + (options.weaponSwing || 0));
  ctx.scale(size, size);
  ctx.strokeStyle = '#3a2a20';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 12); ctx.stroke();
  ctx.strokeStyle = hit ? '#fffdf5' : '#d7dee4';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(14, -6, 26, -20);
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}
