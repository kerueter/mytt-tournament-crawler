import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { build } from '../scripts/build.ts';

test('baut eine vollständige Seite und lässt vorhandene Daten stehen', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'turnierfinder-'));
  try {
    await writeFile(join(dir, 'tournaments.json'), '{}');
    await build(dir);
    assert.deepEqual((await readdir(dir)).sort(), ['app.js', 'favicon.ico', 'index.html', 'style.css', 'tournaments.json']);

    const html = await readFile(join(dir, 'index.html'), 'utf8');
    assert.match(html, /<html lang="de">/);
    assert.match(html, /name="robots" content="noindex"/);
    const paths = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(match => match[1]);
    assert.ok(paths.length >= 3);
    for (const path of paths) assert.match(path, /^\.\//);
  } finally {
    await rm(dir, { recursive: true });
  }
});
