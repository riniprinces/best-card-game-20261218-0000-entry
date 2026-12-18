// Tidecrown — Duel of the Four Currents: hand-in program (Node 22,
// standard library only, no network, deterministic across both runs).
//
// The game itself is plain static files under game/ (index.html plus ES
// modules and CSS, no library, no network request) with four browser
// screenshots under screenshots/. This program copies both folders from
// beside this file into /output — MAKEFUN_OUTPUT_DIR stands in for
// /output outside the grader — then writes /output/dossier.json with
// buildDossier from the vendored make.fun library, so the dossier is
// byte for byte the one the gate rebuilds from the same files.
//
// Run it locally the way the grader does:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: only text_max_bytes shapes the dossier bytes;
// the rest refuse an entry the scorer would refuse anyway (more than 4
// screenshots or one over 256 KiB, an oversized game/ tree or path).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntryFolder(name: 'game' | 'screenshots'): number {
  const source = join(here, name);
  const target = join(outputDir, name);
  mkdirSync(target, { recursive: true });
  if (!existsSync(source)) return 0;
  cpSync(source, target, { recursive: true });
  return countFiles(target);
}

function countFiles(dir: string): number {
  let total = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    total += entry.isDirectory() ? countFiles(join(dir, entry.name)) : 1;
  }
  return total;
}

function describeScreenshots(): string {
  const dir = join(outputDir, 'screenshots');
  if (!existsSync(dir)) return 'no screenshots folder';
  return readdirSync(dir)
    .filter((name) => !name.startsWith('.'))
    .sort()
    .map((name) => `${name} (${statSync(join(dir, name)).size} bytes)`)
    .join(', ');
}

mkdirSync(outputDir, { recursive: true });
const gameFiles = copyEntryFolder('game');
copyEntryFolder('screenshots');

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(
    `Tidecrown handed in: ${gameFiles} game files, screenshots [${describeScreenshots()}], ` +
      `dossier.json ${Buffer.byteLength(dossier)} bytes -> ${outputDir}`,
  );
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // The grader keeps a run's output from the entrant, so a local run is
  // where a refusal gets read and fixed before submitting.
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error(`  screenshots seen: ${describeScreenshots()}`);
  process.exitCode = 1;
}
