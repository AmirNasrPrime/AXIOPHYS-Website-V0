import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync, copyFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, 'dist');
const packageRoot = resolve(dist, 'package');
const release = JSON.parse(readFileSync(resolve(root, 'dbip-release.json'), 'utf8'));

if (!release.url.startsWith('https://download.db-ip.com/free/')) throw Error('Unexpected geolocation source');
console.log(`Downloading DB-IP Country Lite ${release.release}...`);
const response = await fetch(release.url);
if (!response.ok) throw Error(`DB-IP download failed: ${response.status}`);
const mmdb = gunzipSync(Buffer.from(await response.arrayBuffer()));
const digest = createHash('sha1').update(mmdb).digest('hex');
if (digest !== release.sha1) throw Error(`DB-IP checksum mismatch: ${digest}`);

rmSync(dist, { recursive: true, force: true });
mkdirSync(packageRoot, { recursive: true });
copyFileSync(resolve(root, 'index.mjs'), resolve(packageRoot, 'index.mjs'));
copyFileSync(resolve(root, 'package.json'), resolve(packageRoot, 'package.json'));
copyFileSync(resolve(root, 'package-lock.json'), resolve(packageRoot, 'package-lock.json'));
writeFileSync(resolve(packageRoot, 'dbip-country-lite.mmdb'), mmdb);
execFileSync('npm', ['ci', '--omit=dev', '--no-audit', '--no-fund'], { cwd: packageRoot, stdio: 'inherit' });
execFileSync('zip', ['-qr', resolve(dist, 'visitor-map.zip'), '.'], { cwd: packageRoot, stdio: 'inherit' });
console.log(`Created ${resolve(dist, 'visitor-map.zip')}`);
