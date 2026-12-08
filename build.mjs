import { cp, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { resolve } from 'node:path';

// Static build for Cloudflare Pages: copies the browser files into dist/,
// adds SPA/404 handling, and enforces a compressed payload budget.

const root = process.cwd();
const output = resolve(root, 'dist');
const files = ['index.html', 'style.css', '_headers', 'src', 'assets/characters'];

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
for (const file of files) await cp(resolve(root, file), resolve(output, file), { recursive: true });

// Cloudflare Pages serves 404.html for unknown paths. The game is a single page,
// so a copy of the shell keeps deep links and refreshes working.
await cp(resolve(output, 'index.html'), resolve(output, '404.html'));

// Small robots file keeps the deploy self-contained.
await writeFile(resolve(output, 'robots.txt'), 'User-agent: *\nAllow: /\n');

const payloadFiles = [
  'index.html',
  'style.css',
  'src/config.js',
  'src/level.js',
  'src/audio.js',
  'src/fx.js',
  'src/entities.js',
  'src/game.js',
  'src/main.js',
  'src/art/characters.js',
  'src/art/hud.js',
  'src/art/scenery.js',
  'assets/characters/arindam.webp',
  'assets/characters/demon-boss.webp',
  'assets/characters/witch-boss.webp',
];

let rawBytes = 0;
let gzipBytes = 0;
for (const file of payloadFiles) {
  const content = await readFile(resolve(output, file));
  rawBytes += content.byteLength;
  gzipBytes += gzipSync(content, { level: 9 }).byteLength;
}

const budget = 100 * 1024;
if (gzipBytes > budget) {
  throw new Error(`Initial game payload is over budget: ${gzipBytes} gzip bytes (limit ${budget}).`);
}

// Fail the build early if the module graph references files that did not ship.
for (const file of ['src/main.js', 'src/game.js', 'src/entities.js']) {
  const source = await readFile(resolve(output, file), 'utf8');
  const imports = [...source.matchAll(/from\s+'(\.[^']+)'/g)].map((match) => match[1]);
  for (const specifier of imports) {
    const target = resolve(output, 'src', specifier.replace(/^\.\//, ''));
    try {
      await stat(target);
    } catch {
      throw new Error(`Broken import in ${file}: ${specifier}`);
    }
  }
}

// Report every shipped file so deploy logs are auditable.
const { readdir } = await import('node:fs/promises');
async function walk(dir, prefix = '') {
  const entries = await readdir(dir, { withFileTypes: true });
  const out = [];
  for (const entry of entries) {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) out.push(...await walk(resolve(dir, entry.name), relative));
    else out.push(relative);
  }
  return out;
}
const shipped = (await walk(output)).sort();

console.log(`Cloudflare Pages build ready: ${output}`);
console.log(`Initial payload: ${rawBytes.toLocaleString()} bytes raw / ${gzipBytes.toLocaleString()} bytes gzip (100 KB gzip budget).`);
console.log(`Files shipped (${shipped.length}): ${shipped.join(', ')}`);
console.log('Static-only build: no server runtime, third-party assets, analytics, or external requests.');
