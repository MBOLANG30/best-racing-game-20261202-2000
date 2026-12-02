// Senja Speedway — the hand-in program (Node 22, standard library only).
// It copies this repository's game/ and screenshots/ into /output (or
// MAKEFUN_OUTPUT_DIR outside the grader) and writes /output/dossier.json
// with buildDossier from the kit's vendored library, so the judge reads
// exactly the game that is handed in. Two runs write byte-identical
// output: nothing here reads the clock, the network, or random input.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps, as the kit's reference/gate.json states them:
// at most 4 screenshots of 256 KiB, at most 993 entries / 48 MiB under
// game/, index.html at most 1 MiB, dossier text at most 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function walk(dir: string, rel: string, files: string[]): void {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const childRel = rel === '' ? entry.name : `${rel}/${entry.name}`;
    const child = join(dir, entry.name);
    if (entry.isDirectory()) walk(child, childRel, files);
    else if (entry.isFile()) files.push(childRel);
  }
}

/** A short, plain-English list of every gate problem in the output tree. */
function listProblems(): string[] {
  const problems: string[] = [];
  const gameDir = join(out, 'game');
  const shotsDir = join(out, 'screenshots');
  if (!existsSync(join(gameDir, 'index.html'))) {
    problems.push('game/index.html is missing');
  } else if (statSync(join(gameDir, 'index.html')).size > INDEX_HTML_MAX_BYTES) {
    problems.push('game/index.html is over 1 MiB');
  }
  if (existsSync(gameDir)) {
    const files: string[] = [];
    walk(gameDir, '', files);
    const bytes = files.reduce((sum, f) => sum + statSync(join(gameDir, f)).size, 0);
    if (files.length > 993) problems.push(`game/ holds ${files.length} files (max 993)`);
    if (bytes > 50331648) problems.push(`game/ totals ${bytes} bytes (max 48 MiB)`);
    for (const f of files) {
      if (Buffer.byteLength(f) > 1000) problems.push(`game/${f} has a path over 1000 bytes`);
    }
  } else {
    problems.push('game/ is missing');
  }
  if (!existsSync(shotsDir)) {
    problems.push('screenshots/ is missing');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) problems.push('screenshots/ holds no image');
    if (shots.length > DOSSIER_MAX_IMAGES) problems.push(`screenshots/ holds ${shots.length} images (max ${DOSSIER_MAX_IMAGES})`);
    for (const name of shots) {
      const size = statSync(join(shotsDir, name)).size;
      if (size > DOSSIER_MAX_BYTES) problems.push(`screenshots/${name} is ${size} bytes (max 256 KiB)`);
    }
  }
  return problems;
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}
// Prune stale files a previous run may have left in the output tree, so
// a repeated run writes exactly the repository's files and nothing else.
// Only files inside /output are removed, never the folder itself.
function pruneStale(srcDir: string, outDir: string): void {
  if (!existsSync(outDir)) return;
  const wanted = new Set<string>();
  if (existsSync(srcDir)) {
    const files: string[] = [];
    walk(srcDir, '', files);
    for (const f of files) wanted.add(f);
  }
  const present: string[] = [];
  walk(outDir, '', present);
  for (const f of present) {
    if (!wanted.has(f)) rmSync(join(outDir, f));
  }
}
pruneStale(join(here, 'game'), join(out, 'game'));
pruneStale(join(here, 'screenshots'), join(out, 'screenshots'));

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  const problems = listProblems();
  const lines = ['main.ts: no dossier.json written: buildDossier refuses this entry.'];
  for (const problem of problems) lines.push(`  - ${problem}`);
  lines.push(`(buildDossier stopped at the first it met: ${err.message})`);
  console.error(lines.join('\n'));
  process.exitCode = 1;
}
