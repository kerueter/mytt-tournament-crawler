import { mkdir, writeFile } from 'node:fs/promises';
import { crawl } from './crawl.ts';
import { createGetPage } from './http.ts';

const OUTPUT = 'dist/tournaments.json';

try {
  const data = await crawl(createGetPage(), new Date());
  await mkdir('dist', { recursive: true });
  await writeFile(OUTPUT, JSON.stringify(data));

  const count = (kind: string) => data.tournaments.filter(t => t.kind === kind).length;
  const unclear = data.tournaments.filter(t => t.kind === 'open' && t.classes === null).length;
  console.log(`WTTV-Cup: ${count('wttv-cup')}, TTVN-Race: ${count('ttvn-race')}, open tournaments: ${count('open')}`);
  console.log(`Open tournaments without readable classes: ${unclear}`);
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}
