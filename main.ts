/**
 * Sunmeadow Cup — make.fun hand-in program (competition best-soccer-game-20261207-1600).
 *
 * Packages the static browser game in game/ and renders in screenshots/ into the
 * output directory, then generates output/dossier.json via vendor/makefun-game.ts.
 *
 * Two runs against the same repository must produce byte-identical output. Every
 * directory listing is sorted in locale-independent code-unit order before copying,
 * files are copied verbatim, and nothing time-based or random is ever written.
 */

import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const DOSSIER_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function compareNames(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Recursively copies srcDir into dstDir with directory entries sorted in
 * deterministic code-unit order. If srcDir does not exist, dstDir is left
 * absent so buildDossier reports the missing directory via DossierError.
 */
function copyTree(srcDir: string, dstDir: string): void {
  const srcResolved = resolve(srcDir);
  const dstResolved = resolve(dstDir);
  if (srcResolved === dstResolved) {
    return;
  }

  if (existsSync(dstResolved)) {
    rmSync(dstResolved, { recursive: true, force: true });
  }

  if (!existsSync(srcResolved)) {
    return;
  }

  const rootStat = lstatSync(srcResolved);
  if (!rootStat.isDirectory()) {
    return;
  }

  mkdirSync(dstResolved, { recursive: true });

  const entries = readdirSync(srcResolved, { withFileTypes: true }).sort((a, b) =>
    compareNames(a.name, b.name),
  );

  for (const entry of entries) {
    const srcPath = join(srcResolved, entry.name);
    const dstPath = join(dstResolved, entry.name);

    if (entry.isDirectory()) {
      copyTree(srcPath, dstPath);
    } else if (entry.isFile()) {
      copyFileSync(srcPath, dstPath);
    } else {
      throw new DossierError(
        `${entry.name}: symbolic links and special files are not allowed in entry trees`,
      );
    }
  }
}

/**
 * Generates the canonical dossier JSON for outputDir and writes outputDir/dossier.json.
 */
function writeDossierFile(outputDir: string): void {
  const dossierPath = join(outputDir, 'dossier.json');
  if (existsSync(dossierPath)) {
    rmSync(dossierPath, { force: true });
  }
  const dossierBytes = buildDossier(outputDir, DOSSIER_CAPS);
  writeFileSync(dossierPath, dossierBytes);
}

/**
 * Main entry point: resolves the target output directory, copies game/ and
 * screenshots/, and writes dossier.json. Refuses cleanly on DossierError.
 */
function main(): void {
  const repoRoot = dirname(fileURLToPath(import.meta.url));
  const envDir = process.env.MAKEFUN_OUTPUT_DIR?.trim();
  const outputDir = resolve(envDir && envDir.length > 0 ? envDir : '/output');

  try {
    mkdirSync(outputDir, { recursive: true });
    copyTree(join(repoRoot, 'game'), join(outputDir, 'game'));
    copyTree(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'));
    writeDossierFile(outputDir);
  } catch (err: unknown) {
    if (err instanceof DossierError) {
      const message = err.message.replace(/\s+/g, ' ').trim();
      process.stderr.write(`Refused: ${message}\n`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

main();
