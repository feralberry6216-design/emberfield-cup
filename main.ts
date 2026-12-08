// Emberfield Cup hand-in program (Node 22, standard library only).
//
// The game itself is the static site under game/ — plain canvas and
// WebAudio, no build step and no network request. This program copies
// game/ and screenshots/ beside this file into the output directory
// (/output in the grader, $MAKEFUN_OUTPUT_DIR elsewhere) and writes
// dossier.json there with buildDossier from the kit's vendored library,
// so the judge's summary is byte for byte the one the gate rebuilds.
//
// Play locally with `node serve.ts`, then open the printed address.
// Check the hand-in locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps: the dossier text budget, at most four screenshots of
// 256 KiB, and game/ within its file-count, size and path-length limits.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('Emberfield Cup: game/, screenshots/ and dossier.json written to ' + out);
} catch (err) {
  if (err instanceof DossierError) {
    console.error('Emberfield Cup: no dossier.json written: ' + err.message);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
