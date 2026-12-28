// Optional server-side seed generation. Never imported by the client.
import { readFile, rename, rm, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { loadWeek } from './genrank.mjs';

const file = new URL('./edition.json', import.meta.url);
const tmp = new URL('./edition.' + randomUUID() + '.tmp', import.meta.url);
try {
  let seed;
  try {
    seed = JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  const data = await loadWeek({ key: process.env.GENRANK_API_KEY, seed });
  if (data !== seed) {
    await writeFile(tmp, JSON.stringify(data, null, 2) + '\n', { flag: 'wx' });
    await rename(tmp, file);
  }
  console.log(data === seed ? '저장된 측정 주와 같습니다.' : '완료된 측정 주를 저장했습니다.', data.week);
} catch (error) {
  await rm(tmp, { force: true }).catch(() => {});
  console.error('자료를 갱신하지 못했습니다. 이전 판은 그대로 유지됩니다.', error.code || 'DATA');
  process.exitCode = 1;
}
