import { cp, mkdir, readFile, rm } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { resolve } from 'node:path';

const root = process.cwd();
const output = resolve(root, 'dist');
const files = ['index.html', 'style.css', '_headers', 'src', 'assets/characters'];

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
for (const file of files) await cp(resolve(root, file), resolve(output, file), { recursive: true });

const payloadFiles = [
  'index.html', 'style.css', 'src/game.js',
  'assets/characters/arindam.webp', 'assets/characters/demon-boss.webp', 'assets/characters/witch-boss.webp',
];
let rawBytes = 0;
let gzipBytes = 0;
for (const file of payloadFiles) {
  const content = await readFile(resolve(output, file));
  rawBytes += content.byteLength;
  gzipBytes += gzipSync(content, { level: 9 }).byteLength;
}
const budget = 100 * 1024;
if (gzipBytes > budget) throw new Error(`Initial game payload is over budget: ${gzipBytes} gzip bytes (limit ${budget}).`);
console.log(`Cloudflare Pages build ready: ${output}`);
console.log(`Initial payload: ${rawBytes.toLocaleString()} bytes raw / ${gzipBytes.toLocaleString()} bytes gzip (100 KB gzip budget).`);
console.log('Static-only build: no server runtime, third-party assets, analytics, or external requests.');
