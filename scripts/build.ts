import { copyFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const site = fileURLToPath(new URL('../src/site', import.meta.url));

/** Baut die Seite nach outDir. Vorhandene Turnierdaten bleiben dort liegen. */
export async function build(outDir: string): Promise<void> {
  await mkdir(outDir, { recursive: true });
  await esbuild.build({
    entryPoints: [join(site, 'app.ts')],
    outfile: join(outDir, 'app.js'),
    bundle: true,
    format: 'esm',
    minify: true,
    target: 'es2022',
    logLevel: 'warning',
  });
  for (const file of ['index.html', 'style.css', 'favicon.ico']) await copyFile(join(site, file), join(outDir, file));
}

if (import.meta.main) await build('dist');
