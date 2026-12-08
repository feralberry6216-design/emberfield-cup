// Take the four entry screenshots: serve game/ locally, render each
// ?shot= preset in headless Chromium at 1280x720, and convert the PNG
// captures to JPEGs under screenshots/ (each well under 256 KiB).
//
//   node take-shots.mjs [path-to-chrome]
//
// Chrome is found via $CHROME, the argument, or the usual install paths.

import { createServer } from 'node:http';
import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const shots = JSON.parse(readFileSync(join(here, 'shots.json'), 'utf8'));

const chromeCandidates = [
  process.argv[2],
  process.env.CHROME,
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
].filter(Boolean);
const chrome = chromeCandidates.find((p) => existsSync(p));
if (!chrome) {
  console.error('No Chromium found; pass its path: node take-shots.mjs /path/to/chrome');
  process.exit(1);
}

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = createServer((req, res) => {
  const path = req.url.split('?')[0];
  const file = join(here, 'game', path === '/' ? 'index.html' : path);
  try {
    const body = readFileSync(file);
    res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end('not found');
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;

mkdirSync(join(here, 'screenshots'), { recursive: true });
const run = promisify(execFile);
for (const shot of shots) {
  const png = join(here, 'screenshots', shot.name.replace(/\.jpg$/, '.png'));
  const jpg = join(here, 'screenshots', shot.name);
  // Async, not spawnSync: the static server above lives in this process
  // and must stay free to answer Chrome's requests.
  await run(chrome, [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--hide-scrollbars',
    '--window-size=1280,720',
    '--force-device-scale-factor=1',
    '--screenshot=' + png,
    'http://127.0.0.1:' + port + '/' + shot.query,
  ], {
    stdio: 'pipe',
    timeout: 45000,
    env: { ...process.env, NO_PROXY: '127.0.0.1,localhost', no_proxy: '127.0.0.1,localhost' },
  });
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', png, '-q:v', '4', jpg]);
  rmSync(png);
  console.log(shot.name, statSync(jpg).size, 'bytes');
}
server.close();
