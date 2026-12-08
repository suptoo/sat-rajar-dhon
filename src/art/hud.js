import { WIDTH, HEIGHT, COLORS, clamp, roundRect, formatScore, formatTime } from '../config.js';

const MONO = '"DM Mono", ui-monospace, monospace';
const SANS = 'Manrope, system-ui, sans-serif';
const SERIF = '"Playfair Display", Georgia, serif';

export function drawHud(ctx, game) {
  const { player } = game;
  ctx.save();
  // Player panel.
  ctx.fillStyle = 'rgba(10,7,17,.76)';
  roundRect(ctx, 22, 18, 348, 92, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(240,200,108,.2)';
  roundRect(ctx, 22, 18, 348, 92, 14); ctx.stroke();

  ctx.fillStyle = COLORS.cream;
  ctx.font = `700 14px ${SANS}`;
  ctx.textAlign = 'left';
  ctx.fillText('ARINDAM', 42, 43);

  ctx.fillStyle = '#e6d8c6';
  ctx.font = `600 11px ${MONO}`;
  ctx.fillText(`${Math.ceil(player.hp)} / ${player.maxHp}`, 252, 43);

  ctx.fillStyle = '#472330';
  roundRect(ctx, 42, 53, 196, 14, 7); ctx.fill();
  const hpGrad = ctx.createLinearGradient(43, 0, 238, 0);
  const hpRatio = clamp(player.hp / player.maxHp, 0, 1);
  hpGrad.addColorStop(0, hpRatio < 0.3 ? '#ff5a5a' : '#db4556');
  hpGrad.addColorStop(1, hpRatio < 0.3 ? '#ff9c5a' : '#fa9168');
  ctx.fillStyle = hpGrad;
  if (hpRatio > 0) {
    roundRect(ctx, 43, 55, 194 * hpRatio, 10, 5); ctx.fill();
  }

  // Heart pips double as the healing-pickup counter.
  for (let i = 0; i < 3; i += 1) {
    const filled = i < player.hearts;
    ctx.fillStyle = filled ? '#f2778a' : 'rgba(242,119,138,.18)';
    ctx.beginPath();
    const hx = 252, hy = 60 + i * 13;
    ctx.moveTo(hx, hy + 2);
    ctx.bezierCurveTo(hx - 5, hy - 3, hx - 8, hy + 3, hx, hy + 7);
    ctx.bezierCurveTo(hx + 8, hy + 3, hx + 5, hy - 3, hx, hy + 2);
    ctx.fill();
  }

  ctx.fillStyle = COLORS.gold;
  ctx.font = `600 12px ${MONO}`;
  ctx.fillText(`✦ ${formatScore(player.score)}`, 42, 92);
  ctx.fillStyle = player.wand ? COLORS.paleGold : 'rgba(230,216,198,.5)';
  ctx.fillText(player.wand ? 'GOLDEN WAND' : 'SWORD ONLY', 150, 92);
  if (player.wand) {
    ctx.fillStyle = 'rgba(255,233,164,.22)';
    roundRect(ctx, 270, 83, 74, 10, 5); ctx.fill();
    ctx.fillStyle = player.lightningCooldown > 0 ? '#c9a45f' : '#ffe99a';
    roundRect(ctx, 270, 83, 74 * (1 - clamp(player.lightningCooldown / 1.4, 0, 1)), 10, 5); ctx.fill();
  }

  // Chapter / zone readout.
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(222,208,231,.92)';
  ctx.font = `600 11px ${MONO}`;
  ctx.fillText(`${game.zone.name}  ·  ${formatTime(game.time)}`, WIDTH - 30, 38);
  ctx.fillStyle = 'rgba(168,155,178,.85)';
  ctx.font = `500 10px ${MONO}`;
  ctx.fillText(game.objectiveText, WIDTH - 30, 58);

  // Progress bar along the bottom of the frame gives the long level a sense of place.
  const bar = { x: 26, y: HEIGHT - 26, w: WIDTH - 52, h: 4 };
  ctx.fillStyle = 'rgba(255,255,255,.08)';
  roundRect(ctx, bar.x, bar.y, bar.w, bar.h, 2); ctx.fill();
  ctx.fillStyle = 'rgba(240,200,108,.8)';
  roundRect(ctx, bar.x, bar.y, bar.w * clamp(player.x / game.level.exitX, 0, 1), bar.h, 2); ctx.fill();
  for (const checkpoint of game.level.checkpoints) {
    const cx = bar.x + bar.w * clamp(checkpoint.x / game.level.exitX, 0, 1);
    ctx.fillStyle = game.activatedCheckpoints.has(checkpoint.x) ? '#ffe99a' : 'rgba(255,255,255,.25)';
    ctx.beginPath(); ctx.arc(cx, bar.y + 2, 2.6, 0, Math.PI * 2); ctx.fill();
  }

  if (game.boss) drawBossBar(ctx, game.boss);
  drawScreenFlash(ctx, game);
  ctx.restore();
}

function drawBossBar(ctx, boss) {
  const x = WIDTH / 2 - 220;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(245,234,219,.96)';
  ctx.font = `700 15px ${SANS}`;
  ctx.fillText(boss.name, WIDTH / 2, 46);
  ctx.fillStyle = 'rgba(190,175,200,.8)';
  ctx.font = `500 10px ${MONO}`;
  ctx.fillText(boss.subtitle.toUpperCase(), WIDTH / 2, 64);
  ctx.fillStyle = 'rgba(13,9,20,.85)';
  roundRect(ctx, x - 4, 74, 448, 20, 10); ctx.fill();
  const grad = ctx.createLinearGradient(x, 0, x + 440, 0);
  grad.addColorStop(0, boss.color);
  grad.addColorStop(1, '#f6b26b');
  ctx.fillStyle = grad;
  const ratio = clamp(boss.hp / boss.maxHp, 0, 1);
  if (ratio > 0) { roundRect(ctx, x, 77, 440 * ratio, 14, 7); ctx.fill(); }
  // Segment ticks double as a phase marker.
  ctx.fillStyle = 'rgba(12,8,18,.5)';
  for (let i = 1; i < 3; i += 1) ctx.fillRect(x + (440 / 3) * i, 77, 2, 14);
  ctx.restore();
}

export function drawBanner(ctx, game) {
  if (!game.banner || game.banner.time <= 0) return;
  const { text, sub, time, total } = game.banner;
  const life = 1 - time / total;
  const alpha = Math.min(1, time * 2.2, life * 5);
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(240,200,108,.9)';
  ctx.font = `600 12px ${MONO}`;
  ctx.fillText('NOW ENTERING', 34, HEIGHT - 96);
  ctx.fillStyle = COLORS.cream;
  ctx.font = `700 30px ${SERIF}`;
  ctx.fillText(text, 34, HEIGHT - 62);
  if (sub) {
    ctx.fillStyle = 'rgba(200,188,210,.8)';
    ctx.font = `500 12px ${SANS}`;
    ctx.fillText(sub, 34, HEIGHT - 42);
  }
  ctx.restore();
}

// Damage and healing read as coloured vignettes at the frame edges instead of
// a full-screen tint, which would wash out the art.
function drawScreenFlash(ctx, game) {
  if (game.flash <= 0) return;
  const alpha = clamp(game.flash, 0, 1);
  const heal = game.flashColor === 'heal';
  const glow = ctx.createRadialGradient(WIDTH / 2, HEIGHT / 2, HEIGHT * 0.32, WIDTH / 2, HEIGHT / 2, HEIGHT * 0.86);
  glow.addColorStop(0, 'rgba(0,0,0,0)');
  glow.addColorStop(1, heal ? `rgba(110,225,165,${alpha * 0.34})` : `rgba(190,30,55,${alpha * 0.42})`);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
}

export function drawMenu(ctx, game) {
  const shade = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
  shade.addColorStop(0, 'rgba(9,7,18,.92)');
  shade.addColorStop(0.58, 'rgba(12,8,22,.8)');
  shade.addColorStop(1, 'rgba(18,10,29,.45)');
  ctx.save();
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.strokeStyle = 'rgba(239,198,108,.24)';
  ctx.lineWidth = 1;
  roundRect(ctx, 26, 26, WIDTH - 52, HEIGHT - 52, 15); ctx.stroke();

  // Royal seal.
  ctx.save();
  ctx.translate(948, 300);
  for (let i = 0; i < 4; i += 1) {
    ctx.strokeStyle = `rgba(240,200,108,${0.26 - i * 0.05})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(0, 0, 77 + i * 19, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(226,183,95,.1)';
  ctx.beginPath(); ctx.arc(0, 0, 75, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f3cf75';
  ctx.font = '36px serif';
  ctx.textAlign = 'center';
  ctx.fillText('✦', 0, 12);
  ctx.restore();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#e6bd6d';
  ctx.font = `600 13px ${MONO}`;
  ctx.fillText('A P A T A L P U R I   A D V E N T U R E', 100, 106);
  ctx.fillStyle = '#fff4e4';
  ctx.font = `800 64px ${SERIF}`;
  ctx.fillText('GUPTODHON', 94, 196);
  ctx.fillStyle = '#d2c2df';
  ctx.font = `600 18px ${SANS}`;
  ctx.fillText('THE HIDDEN TREASURE', 100, 231);
  ctx.fillStyle = '#a99bb4';
  ctx.font = `500 15px ${SANS}`;
  ctx.fillText('Princess Mayabati has been taken to Maya Pori.', 100, 285);
  ctx.fillText('Enter the underworld. Claim the Golden Wand.', 100, 310);

  // Start button gets a gentle pulse so it reads as clickable.
  const pulse = 0.5 + Math.sin(game.time * 3) * 0.5;
  const button = ctx.createLinearGradient(100, 0, 420, 0);
  button.addColorStop(0, '#e9c364');
  button.addColorStop(1, '#c8913f');
  ctx.shadowColor = `rgba(224,173,87,${0.18 + pulse * 0.2})`;
  ctx.shadowBlur = 18 + pulse * 16;
  ctx.fillStyle = button;
  roundRect(ctx, 100, 346, 330, 58, 10); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#211629';
  ctx.font = `800 13px ${MONO}`;
  ctx.fillText(game.hasSave ? 'CONTINUE THE DESCENT' : 'ENTER THE UNDERWORLD', 122, 381);
  ctx.fillText('→', 396, 381);
  ctx.fillStyle = '#9d91a9';
  ctx.font = `500 11px ${MONO}`;
  if (game.hasSave) {
    ctx.fillText('ENTER  RESUME LAST LANTERN   ·   R  START OVER', 103, 430);
  } else {
    ctx.fillText(game.best > 0 ? `BEST SCORE ${formatScore(game.best)}   ·   PRESS ENTER` : 'PRESS ENTER OR CLICK ANYWHERE', 103, 430);
  }

  // Quest preview.
  ctx.fillStyle = 'rgba(255,255,255,.045)';
  roundRect(ctx, 100, 462, 520, 126, 11); ctx.fill();
  ctx.strokeStyle = 'rgba(231,210,250,.13)';
  roundRect(ctx, 100, 462, 520, 126, 11); ctx.stroke();
  ctx.fillStyle = '#eac775';
  ctx.font = `700 10px ${MONO}`;
  ctx.fillText('YOUR QUEST', 120, 488);
  const quests = [
    ['01', 'Patalpuri', 'Claim the Golden Wand', true],
    ['02', 'Seven Seas', 'Coming next', false],
    ['03', 'Mayapuri', 'Coming next', false],
  ];
  quests.forEach(([num, name, note, active], index) => {
    ctx.fillStyle = active ? '#d8cedd' : '#7c7089';
    ctx.font = `500 12px ${SANS}`;
    ctx.fillText(`${num}  ${name}`, 120, 516 + index * 23);
    ctx.fillStyle = active ? '#9b8fa8' : '#655a71';
    ctx.fillText(`·   ${note}`, 268, 516 + index * 23);
  });

  // Controls cheat sheet.
  ctx.fillStyle = 'rgba(255,255,255,.045)';
  roundRect(ctx, 100, 606, 520, 62, 10); ctx.fill();
  ctx.fillStyle = '#cfc1dc';
  ctx.font = `500 10px ${MONO}`;
  ctx.fillText('A D  MOVE      SHIFT  RUN      W  JUMP', 120, 630);
  ctx.fillText('SPACE  SWORD COMBO      Z  LIGHTNING (WAND)', 120, 650);

  // Hero portrait.
  ctx.save();
  ctx.fillStyle = 'rgba(220,171,89,.1)';
  ctx.beginPath(); ctx.ellipse(940, 470, 128, 18, 0, 0, Math.PI * 2); ctx.fill();
  ctx.shadowColor = 'rgba(211,169,100,.32)';
  ctx.shadowBlur = 32;
  // Imported lazily to avoid a circular import back into art/characters.js.
  drawPortrait(ctx, 936, 462, 250);
  ctx.shadowBlur = 0;
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e7d8be';
  ctx.font = `700 12px ${MONO}`;
  ctx.fillText('PRINCE ARINDAM', 936, 500);
  ctx.fillStyle = '#a99db4';
  ctx.font = `500 10px ${MONO}`;
  ctx.fillText('SWORDSMAN  ·  WAND SEEKER', 936, 520);

  const portraits = [
    { x: 786, color: '#a93a48', label: 'THE DEMON' },
    { x: 916, color: '#8e5fbd', label: 'THE WITCH' },
    { x: 1046, color: '#b78c3d', label: 'THE KING' },
  ];
  for (const boss of portraits) {
    ctx.fillStyle = 'rgba(9,6,18,.8)';
    roundRect(ctx, boss.x, 556, 112, 44, 8); ctx.fill();
    ctx.fillStyle = boss.color;
    ctx.beginPath(); ctx.arc(boss.x + 21, 578, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ddd0df';
    ctx.textAlign = 'left';
    ctx.font = `600 9px ${MONO}`;
    ctx.fillText(boss.label, boss.x + 38, 582);
  }
  ctx.restore();
}

let portraitPainter = null;
export function setPortraitPainter(painter) {
  portraitPainter = painter;
}
function drawPortrait(ctx, x, feetY, height) {
  if (portraitPainter) portraitPainter(ctx, x, feetY, height, 1, performance.now() / 1000);
}

export function drawDialogue(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,5,15,.66)';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = 'rgba(20,13,32,.97)';
  roundRect(ctx, 120, 366, 1040, 262, 15); ctx.fill();
  ctx.strokeStyle = 'rgba(239,198,108,.5)';
  ctx.lineWidth = 1;
  roundRect(ctx, 120, 366, 1040, 262, 15); ctx.stroke();
  ctx.fillStyle = '#e9bf69';
  ctx.fillRect(121, 366, 1038, 3);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#e8c678';
  ctx.font = `700 12px ${MONO}`;
  ctx.fillText(state.titleTag || 'P A T A L P U R I   /   C H R O N I C L E', 160, 414);
  ctx.fillStyle = '#fff3dd';
  ctx.font = `700 30px ${SERIF}`;
  ctx.fillText(state.title, 160, 460);
  ctx.fillStyle = '#c9bdcf';
  ctx.font = `500 16px ${SANS}`;
  state.lines.forEach((line, index) => {
    ctx.fillText(line, 160, 503 + index * 26);
  });
  ctx.textAlign = 'right';
  ctx.fillStyle = '#f0cb75';
  ctx.font = `600 11px ${MONO}`;
  const blink = Math.sin(performance.now() / 300) > -0.3;
  ctx.globalAlpha = blink ? 1 : 0.35;
  ctx.fillText('ENTER / TAP  TO CONTINUE  →', 1120, 600);
  ctx.restore();
}

export function drawPause(ctx, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,5,15,.74)';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f1cb72';
  ctx.font = `700 13px ${MONO}`;
  ctx.fillText('T H E   U N D E R W O R L D   W A I T S', WIDTH / 2, 292);
  ctx.fillStyle = '#fff0c9';
  ctx.font = `800 62px ${SERIF}`;
  ctx.fillText('Paused', WIDTH / 2, 362);
  ctx.fillStyle = '#c5b8d0';
  ctx.font = `500 15px ${SANS}`;
  ctx.fillText('Press Esc or P to resume. Press M to mute sound.', WIDTH / 2, 404);
  ctx.fillStyle = '#cfc2dc';
  ctx.font = `600 12px ${MONO}`;
  ctx.fillText('TAP ANYWHERE TO RESUME', WIDTH / 2, 462);
  ctx.restore();
}

export function drawEndScreen(ctx, game, won) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,5,16,.87)';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.textAlign = 'center';
  if (won) {
    ctx.fillStyle = '#f1cb72';
    ctx.font = `700 14px ${MONO}`;
    ctx.fillText('P A T A L P U R I   C L E A R E D', WIDTH / 2, 212);
    ctx.fillStyle = '#fff0c9';
    ctx.font = `800 56px ${SERIF}`;
    ctx.fillText('The Golden Wand is yours', WIDTH / 2, 290);
    ctx.fillStyle = '#c5b8d0';
    ctx.font = `500 16px ${SANS}`;
    ctx.fillText('Arindam can now open the path to Mayapuri.', WIDTH / 2, 330);

    const stats = [
      ['SCORE', formatScore(game.player.score)],
      ['TIME', formatTime(game.time)],
      ['HEALTH LEFT', `${Math.ceil(game.player.hp)}`],
      ['BOSSES FELLED', `${game.bossesFelled} / 3`],
    ];
    stats.forEach(([label, value], index) => {
      const x = WIDTH / 2 - 330 + index * 220;
      ctx.fillStyle = 'rgba(255,255,255,.05)';
      roundRect(ctx, x, 366, 190, 78, 10); ctx.fill();
      ctx.fillStyle = '#9a8da7';
      ctx.font = `600 10px ${MONO}`;
      ctx.fillText(label, x + 95, 394);
      ctx.fillStyle = '#f6e7c2';
      ctx.font = `700 26px ${MONO}`;
      ctx.fillText(value, x + 95, 424);
    });
  } else {
    ctx.fillStyle = '#e56a70';
    ctx.font = `700 14px ${MONO}`;
    ctx.fillText('T H E   U N D E R W O R L D   C L A I M S   A N O T H E R', WIDTH / 2, 262);
    ctx.fillStyle = '#fff0e7';
    ctx.font = `800 64px ${SERIF}`;
    ctx.fillText('Game Over', WIDTH / 2, 342);
    ctx.fillStyle = '#c5b8d0';
    ctx.font = `500 16px ${SANS}`;
    ctx.fillText(`Reached ${game.zone.name.toLowerCase()}  ·  Score ${formatScore(game.player.score)}`, WIDTH / 2, 388);
  }

  const buttons = [
    { label: won ? 'PLAY AGAIN' : 'CONTINUE', hint: 'ENTER', x: WIDTH / 2 - 190 },
    { label: 'TITLE SCREEN', hint: 'R', x: WIDTH / 2 + 10 },
  ];
  for (const button of buttons) {
    ctx.fillStyle = button.hint === 'ENTER' ? 'rgba(233,195,100,.92)' : 'rgba(255,255,255,.08)';
    roundRect(ctx, button.x, 480, 180, 52, 9); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.16)';
    roundRect(ctx, button.x, 480, 180, 52, 9); ctx.stroke();
    ctx.fillStyle = button.hint === 'ENTER' ? '#221628' : '#e6dbe9';
    ctx.font = `700 12px ${MONO}`;
    ctx.fillText(button.label, button.x + 90, 505);
    ctx.font = `500 9px ${MONO}`;
    ctx.fillText(button.hint, button.x + 90, 521);
  }
  ctx.restore();
}

// Brief celebration shown the moment the chapter is cleared, before the summary.
export function drawVictoryFlare(ctx, game) {
  const t = clamp((game.victoryTime || 0) / 1.1, 0, 1);
  ctx.save();
  const glow = ctx.createRadialGradient(WIDTH / 2, HEIGHT / 2, 40, WIDTH / 2, HEIGHT / 2, HEIGHT * 0.9);
  glow.addColorStop(0, `rgba(255,235,170,${0.28 * (1 - t) + 0.1})`);
  glow.addColorStop(1, 'rgba(20,10,30,0.55)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.textAlign = 'center';
  ctx.globalAlpha = Math.min(1, t * 3);
  ctx.fillStyle = '#fff3d6';
  ctx.font = `800 52px ${SERIF}`;
  ctx.fillText('The Golden Wand is claimed', WIDTH / 2, HEIGHT / 2 + 10);
  ctx.globalAlpha = 1;
  ctx.restore();
}
