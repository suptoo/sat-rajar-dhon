import { TILE, FLOOR_Y, HEIGHT, seededRandom } from './config.js';

// Patalpuri is one continuous side-scrolling chapter split into four zones.
// Every coordinate below is authored in pixels; tile helpers keep the map readable.
export const MAP_COLUMNS = 196;
export const WORLD_WIDTH = MAP_COLUMNS * TILE;
export const GROUND_TILE = 9;

const floorSpans = [
  [0, 54], [58, 92], [97, 130], [135, 196],
];

const spikePits = [
  [17, 2], [28, 3], [44, 2],
  [66, 3], [78, 2], [88, 2],
  [104, 2], [118, 3], [124, 2],
  [143, 2], [160, 2], [186, 2],
];

const platforms = [
  { x: 760, y: 452, w: 210, h: 26 },
  { x: 1240, y: 400, w: 180, h: 24 },
  { x: 1760, y: 456, w: 224, h: 26 },
  { x: 2280, y: 392, w: 176, h: 24 },
  { x: 2540, y: 300, w: 176, h: 22 },
  // Chasm one: stepping stones over a bottomless crack near x = 3540.
  { x: 3486, y: 476, w: 116, h: 24 },
  { x: 3630, y: 396, w: 116, h: 24 },
  { x: 3774, y: 476, w: 116, h: 24 },
  { x: 4260, y: 452, w: 220, h: 26 },
  { x: 4680, y: 372, w: 190, h: 24 },
  { x: 5050, y: 448, w: 208, h: 26 },
  { x: 5480, y: 380, w: 170, h: 24 },
  { x: 5904, y: 462, w: 112, h: 24 },
  { x: 6058, y: 400, w: 112, h: 24 },
  { x: 6360, y: 452, w: 232, h: 26 },
  { x: 6900, y: 388, w: 186, h: 24 },
  { x: 7340, y: 448, w: 240, h: 26 },
  { x: 7820, y: 356, w: 190, h: 24 },
  // Chasm three: a wider drop before the keep.
  { x: 8350, y: 472, w: 116, h: 24 },
  { x: 8460, y: 392, w: 116, h: 24 },
  { x: 8570, y: 472, w: 116, h: 24 },
  { x: 9100, y: 448, w: 210, h: 26 },
  { x: 9540, y: 372, w: 180, h: 24 },
  { x: 9980, y: 438, w: 220, h: 26 },
  { x: 10620, y: 360, w: 170, h: 24 },
  { x: 11340, y: 430, w: 200, h: 26 },
  { x: 11880, y: 356, w: 180, h: 24 },
];

const fallingShafts = [2150, 4750, 7420, 8860, 9760, 11520];

// Decor is authored per zone so each stretch reads as a distinct place.
const zoneDefs = [
  {
    name: 'THE SUNKEN GATE',
    from: 0, to: 2340,
    sky: ['#0d0a18', '#171026', '#2a1b33'],
    rock: ['#241a2f', '#2c1e38', '#3a2740'],
    accent: '#c99a5c',
    glyph: 'cave',
    propMix: ['chainCrystal', 'stalagmite', 'brazier'],
  },
  {
    name: 'THE ROYAL PALACE',
    from: 2340, to: 5240,
    sky: ['#080a15', '#101526', '#1e2437'],
    rock: ['#161c2b', '#1e2639', '#2a3549'],
    accent: '#d9b26a',
    glyph: 'palace',
    propMix: ['statue', 'banner', 'brazier'],
  },
  {
    name: 'THE TRAP HALL',
    from: 5240, to: 8180,
    sky: ['#120c1a', '#201127', '#3a2036'],
    rock: ['#2a1e2e', '#39263a', '#4a3045'],
    accent: '#c5836e',
    glyph: 'forge',
    propMix: ['chainCrystal', 'statue', 'brazier'],
  },
  {
    name: "RAMMOHAN'S KEEP",
    from: 8180, to: WORLD_WIDTH,
    sky: ['#170c12', '#2a141c', '#4a2327'],
    rock: ['#2e1a22', '#3f232d', '#553038'],
    accent: '#e0a952',
    glyph: 'keep',
    propMix: ['banner', 'statue', 'brazier'],
  },
];

// Segments of solid floor, generated from the span table.
const solids = [];
for (const [start, end] of floorSpans) {
  for (let col = start; col < end; col += 1) {
    solids.push({ x: col * TILE, y: FLOOR_Y, w: TILE, h: HEIGHT - FLOOR_Y + 32 });
  }
}

const spikes = [];
for (const [start, width] of spikePits) {
  for (let col = start; col < start + width; col += 1) {
    spikes.push({ x: col * TILE, y: FLOOR_Y - 26, w: TILE, h: 26 });
  }
}

const gaps = [];
for (let i = 0; i < floorSpans.length - 1; i += 1) {
  const start = floorSpans[i][1] * TILE;
  const end = floorSpans[i + 1][0] * TILE;
  gaps.push({ x: start, w: end - start });
}

const checkpoints = [
  { x: 250, y: FLOOR_Y, label: 'THE SUNKEN GATE' },
  { x: 1560, y: FLOOR_Y, label: 'THE HIVE TUNNELS' },
  { x: 2420, y: FLOOR_Y, label: 'THE ROYAL PALACE' },
  { x: 4080, y: FLOOR_Y, label: 'THE CRACKED BRIDGE' },
  { x: 5280, y: FLOOR_Y, label: 'THE TRAP HALL' },
  { x: 6260, y: FLOOR_Y, label: 'THE WITCH GALLERY' },
  { x: 8260, y: FLOOR_Y, label: "RAMMOHAN'S KEEP" },
  { x: 9420, y: FLOOR_Y, label: 'THE INNER VAULT' },
  { x: 10960, y: FLOOR_Y, label: 'THE THRONE OF RAMMOHAN' },
];

const bosses = [
  { id: 'demon', kind: 'demon', x: 3000, name: 'THE DEMON', subtitle: 'Warden of the Palace Gate', arena: [2480, 3420] },
  { id: 'witch', kind: 'witch', x: 6620, name: 'THE WITCH', subtitle: 'Keeper of the Hexing Flame', arena: [6290, 7180] },
  { id: 'king', kind: 'king', x: 10800, name: 'KING RAMMOHAN', subtitle: 'Sovereign of Patalpuri', arena: [10380, 11700] },
];

const waves = [
  { x: 620, type: 'bee', y: 360 },
  { x: 980, type: 'warrior' },
  { x: 1320, type: 'bee', y: 330 },
  { x: 1720, type: 'khokkhos' },
  { x: 1980, type: 'warrior' },
  { x: 2400, type: 'bee', y: 350 },
  { x: 2860, type: 'warrior' },
  { x: 3560, type: 'bee', y: 330 },
  { x: 3880, type: 'warrior' },
  { x: 4200, type: 'khokkhos' },
  { x: 4620, type: 'bee', y: 340 },
  { x: 4900, type: 'warrior' },
  { x: 5400, type: 'khokkhos' },
  { x: 5680, type: 'bee', y: 320 },
  { x: 6400, type: 'warrior' },
  { x: 7960, type: 'bee', y: 330 },
  { x: 8040, type: 'warrior' },
  { x: 7720, type: 'khokkhos' },
  { x: 8100, type: 'bee', y: 340 },
  { x: 8560, type: 'warrior' },
  { x: 9000, type: 'khokkhos' },
  { x: 9300, type: 'bee', y: 330 },
  { x: 9680, type: 'warrior' },
  { x: 10100, type: 'bee', y: 320 },
  { x: 10400, type: 'warrior' },
  { x: 11300, type: 'khokkhos' },
  { x: 11780, type: 'warrior' },
];

// Ambient props are precomputed with a stable seed.
const props = [];
{
  const random = seededRandom(20241208);
  for (const zone of zoneDefs) {
    const propsPerZone = Math.round((zone.to - zone.from) / 260);
    for (let i = 0; i < propsPerZone; i += 1) {
      const x = zone.from + 120 + random() * (zone.to - zone.from - 240);
      const kind = zone.propMix[Math.floor(random() * zone.propMix.length)];
      props.push({ x: Math.round(x), kind, scale: 0.75 + random() * 0.5, zone });
    }
  }
}

const torches = [];
for (let x = 260; x < WORLD_WIDTH - 200; x += 760) {
  torches.push({ x, y: FLOOR_Y - 210 + ((x / 760) % 3) * 18 });
}

export const LEVEL = {
  name: 'PATALPURI',
  chapter: 1,
  columns: MAP_COLUMNS,
  width: WORLD_WIDTH,
  floorSpans,
  solids,
  spikes,
  gaps,
  platforms,
  fallingShafts,
  checkpoints: checkpoints.sort((a, b) => a.x - b.x),
  bosses,
  waves,
  zones: zoneDefs,
  props,
  torches,
  exitX: WORLD_WIDTH - 260,
};

export function zoneAt(x) {
  for (const zone of zoneDefs) {
    if (x >= zone.from && x < zone.to) return zone;
  }
  return zoneDefs[zoneDefs.length - 1];
}

export function isOverGap(bounds) {
  const centerX = bounds.x + bounds.w / 2;
  return gaps.some((gap) => centerX > gap.x + 8 && centerX < gap.x + gap.w - 8);
}

export function groundAt(x) {
  return floorSpans.some(([start, end]) => x >= start * TILE && x < end * TILE);
}
