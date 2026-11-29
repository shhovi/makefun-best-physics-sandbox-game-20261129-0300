// Gizmo Yard — entry program for make.fun's "Make the best physics
// sandbox game" bounty. The game itself is the static site under game/
// (index.html, style.css and ES modules under game/src/, no build step
// and no network). This program hands it in: it copies game/ and
// screenshots/ next to this file into the output directory and writes
// dossier.json there with the vendored make.fun library, so the judge
// reads the screenshots and the source outline of exactly what ships.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// The run is deterministic: the same repository writes the same bytes twice.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoDir, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoDir, 'screenshots'))) {
  cpSync(join(repoDir, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

// The caps are the bounty's gate numbers: a 160 KiB dossier text, at most
// four screenshots of 256 KiB each (this entry ships four: cover, build,
// flight, result), and the game tree limits the scorer enforces.
const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);
