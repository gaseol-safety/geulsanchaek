// Build/server only. Reference: https://www.genrank.com/data/api
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import {loadWeek,validWeek,nonempty,hangul,validRank,issue} from './genrank.mjs';

async function readCache(file) {
  try {
    const data = JSON.parse(await readFile(file, 'utf8'));
    if (data?.kind === 'api' && validWeek(data.week) && Array.isArray(data.categories) &&
        Array.isArray(data.brands) && data.brands.length && Number.isFinite(Date.parse(data.fetchedAt)) &&
        data.brands.every(b => nonempty(b?.slug) && nonempty(b.name) && hangul.test(b.name) &&
          validRank(b.rank) && data.categories.some(c => c?.key === b.category))) return data;
  } catch (e) {
    if (e.code !== 'ENOENT' && !(e instanceof SyntaxError)) throw issue('READ', '저장한 간판 자료를 열 수 없습니다.');
  }
  return null;
}

async function atomicWrite(file, value) {
  const tmp = `${file}.${randomUUID()}.tmp`;
  try {
    await mkdir(dirname(file), { recursive: true });
    await writeFile(tmp, value, { flag: 'wx' });
    await rename(tmp, file);
  } catch {
    await rm(tmp, { force: true }).catch(() => {});
    throw issue('WRITE', '새 간판 자료를 저장하지 못했습니다. 저장 경로와 권한을 확인해 주세요.');
  }
}

export async function sync({file,...options}) {
  if(file instanceof URL) file=fileURLToPath(file);
  if(!nonempty(file)) throw issue('CONFIG','저장 경로가 비어 있습니다.');
  const result=await loadWeek({...options,cache:await readCache(file)});
  if(result.state==='updated') await atomicWrite(file,JSON.stringify(result.data,null,2)+'\n');
  return result;
}
