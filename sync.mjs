// Build/server only. Reference: https://www.genrank.com/data/api
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const API = 'https://www.genrank.com/api/v2';
const hangul = /[가-힣]/u;
const nonempty = value => typeof value === 'string' && Boolean(value.trim());
const pathKey = value => nonempty(value) && !/[/?#]/.test(value) && !/^\.{1,2}$/.test(value);
const validRank = n => Number.isInteger(n) && n >= 1 && n <= 50;
const issue = (code, message, props = {}) => Object.assign(new Error(message), { code, ...props });

function validWeek(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return d.getUTCDay() === 0 && d.toISOString().slice(0, 10) === s;
}

// Never copy response bodies, headers, or a low-level exception into the public build log.
function httpIssue(response) {
  const status = response.status;
  const retry = Number(response.headers.get('Retry-After'));
  const retryAfter = Number.isSafeInteger(retry) && retry > 0 ? retry : null;
  const wait = retryAfter ? `${retryAfter}초 뒤에 다시 시도하세요.` : '잠시 뒤에 다시 시도하세요.';
  if (status === 401 || status === 403) {
    return issue('AUTH', 'GenRank.com API 키와 접근 권한을 확인해 주세요.', { status });
  }
  if (status === 429) {
    return issue('LIMIT', `GenRank.com 요청 한도에 도달했습니다. ${wait}`, { status, retryAfter });
  }
  return issue('HTTP', `GenRank.com에 연결하지 못했습니다 (HTTP ${status}). ${wait}`, { status, retryAfter });
}

async function get(path, query, { key, request, timeoutMs }) {
  const params = new URLSearchParams({ language: 'ko', ...query });
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    let res;
    try {
      res = await request(`${API}${path}?${params}`, {
        method: 'GET', redirect: 'error', signal: controller.signal,
        headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' },
      });
    } catch {
      throw issue('NETWORK', 'GenRank.com에 연결하지 못했습니다. 네트워크를 확인해 주세요.');
    }
    if (!res.ok) throw httpIssue(res);
    if (res.headers.has('X-GenRank-Stale')) {
      throw issue('STALE', 'GenRank.com에서 이전 응답을 보냈습니다. 잠시 뒤에 다시 시도하세요.');
    }
    try {
      return await res.json();
    } catch {
      throw issue('FORMAT', 'GenRank.com 응답을 읽지 못했습니다.');
    }
  } catch (error) {
    if (controller.signal.aborted) throw issue('TIMEOUT', 'GenRank.com 응답이 늦습니다. 잠시 뒤에 다시 시도하세요.');
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

function latestWeek(result) {
  if (!Array.isArray(result?.runs)) throw issue('FORMAT', '측정 주 목록을 읽지 못했습니다.');
  const completed = result.runs.filter(r => r?.status === 'completed' &&
    (r.scope == null || r.scope === 'national') && (r.language == null || r.language === 'ko'));
  if (!completed.length) throw issue('EMPTY', '완료된 한국 전국 측정 주가 아직 없습니다.');
  if (completed.some(r => !validWeek(r.week_start))) throw issue('FORMAT', '측정 주의 날짜를 확인할 수 없습니다.');
  return completed.map(r => r.week_start).sort().at(-1);
}

function extract(result, category, week) {
  if (result?.week_start !== week || result.category?.key !== category) {
    throw issue('MISMATCH', '요청한 측정 주 또는 업종과 받은 자료가 다릅니다.');
  }
  const { rankings, total, offset } = result;
  if (!Array.isArray(rankings) || !rankings.length) throw issue('EMPTY', '간판을 고를 순위 자료가 비어 있습니다.');
  if ((offset != null && offset !== 0) || (total != null && rankings.length < Math.min(total, 50))) {
    throw issue('INCOMPLETE', '업종 순위의 일부가 누락됐습니다.');
  }
  const matches = [];
  for (const row of rankings) {
    if (!nonempty(row?.name) || !nonempty(row.slug) || !Number.isInteger(row.rank) || row.rank < 1) {
      throw issue('FORMAT', '이름, 원문 주소 또는 순위가 누락됐습니다.');
    }
    const name = row.name.trim().normalize('NFC');
    if (validRank(row.rank) && hangul.test(name)) {
      matches.push({ name, slug: row.slug.trim(), rank: row.rank, category });
    }
  }
  if (!matches.length) throw issue('EMPTY', '한글 이름이 있는 간판을 찾지 못한 업종이 있습니다.');
  return matches;
}

// Count an entity once per valid answer. Neither model text nor citations enter the cache.
function summarize(result, { slug, label }, week, brands) {
  if (result?.week_start !== week || result.question?.slug !== slug) {
    throw issue('MISMATCH', '요청한 측정 주 또는 질문과 받은 자료가 다릅니다.');
  }
  if (!nonempty(result.question.text) || !Array.isArray(result.responses)) {
    throw issue('FORMAT', '질문 또는 답변 목록을 읽지 못했습니다.');
  }
  let answers = 0;
  const hits = new Map();
  for (const row of result.responses) {
    if (row?.status !== 'ok') continue;
    if (row.week_start != null && row.week_start !== week) {
      throw issue('MISMATCH', '다른 측정 주의 답변이 섞여 있습니다.');
    }
    if (!Array.isArray(row.entities) || row.entities.some(e => !nonempty(e?.slug))) {
      throw issue('FORMAT', '답변에서 언급한 이름을 읽지 못했습니다.');
    }
    answers++;
    const seen = new Set(row.entities.map(e => e.slug));
    for (const id of seen) {
      if (brands.has(id)) hits.set(id, (hits.get(id) ?? 0) + 1);
    }
  }
  if (!answers) throw issue('EMPTY', '이번 주에 읽을 수 있는 답변이 없습니다.');
  return { slug, label, text: result.question.text.trim(), answers, hits: Object.fromEntries(hits) };
}

function sameQuestions(cache, questions) {
  if (!Array.isArray(cache.questions) || cache.questions.length !== questions.length) return false;
  const brands = new Set(cache.brands.map(b => b.slug));
  return cache.questions.every((q, i) => q?.slug === questions[i].slug && q.label === questions[i].label &&
    nonempty(q.text) && Number.isSafeInteger(q.answers) && q.answers > 0 && Object.keys(q).length === 5 &&
    q.hits && typeof q.hits === 'object' && !Array.isArray(q.hits) &&
    Object.entries(q.hits).every(([id, n]) => brands.has(id) && Number.isInteger(n) && n > 0 && n <= q.answers));
}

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

/** Poll once per build. A completed edition is immutable. A forced read still refuses a rollback. */
export async function sync({ key, categories, questions = [], file, request = fetch, force = false, timeoutMs = 10000 }) {
  if (!nonempty(key) || /\s/.test(key)) throw issue('KEY', '서버 환경에 GENRANK_API_KEY를 설정해 주세요.');
  if (file instanceof URL) file = fileURLToPath(file);
  if (!nonempty(file) || !Array.isArray(categories) || !categories.length ||
      categories.some(c => !pathKey(c?.key) || !nonempty(c.name)) ||
      new Set(categories.map(c => c.key)).size !== categories.length) {
    throw issue('CONFIG', '간판 자료 경로와 중복 없는 업종 목록을 확인해 주세요.');
  }
  if (!Array.isArray(questions) || questions.some(q => !pathKey(q?.slug) || !nonempty(q.label)) ||
      new Set(questions.map(q => q.slug)).size !== questions.length) {
    throw issue('CONFIG', '질문 주소와 이름이 빠지거나 겹쳤는지 확인해 주세요.');
  }
  const selected = categories.map(c => ({ key: c.key, name: c.name }));
  const cache = await readCache(file);
  const options = { key, request, timeoutMs };
  const week = latestWeek(await get('/runs', { scope: 'national', weeks: 4 }, options));
  if (cache && cache.week > week) throw issue('STALE', '현재 저장한 자료보다 오래된 응답을 받았습니다.');
  if (!force && cache?.week === week && JSON.stringify(cache.categories) === JSON.stringify(selected) &&
      sameQuestions(cache, questions)) {
    return { state: 'current', data: cache };
  }
  // Sequential calls avoid a burst and stop at the first error, including rate limits.
  const bySlug = new Map();
  for (const category of selected) {
    const path = `/categories/${encodeURIComponent(category.key)}/rankings`;
    const result = await get(path, { week, limit: 50, offset: 0 }, options);
    for (const brand of extract(result, category.key, week)) {
      const prev = bySlug.get(brand.slug);
      if (!prev || brand.rank < prev.rank) bySlug.set(brand.slug, brand);
    }
  }
  const summaries = [];
  for (const question of questions) {
    const path = `/questions/${encodeURIComponent(question.slug)}/results`;
    summaries.push(summarize(await get(path, { week }, options), question, week, bySlug));
  }
  const data = {
    kind: 'api', week, categories: selected, brands: [...bySlug.values()],
    questions: summaries, fetchedAt: new Date().toISOString(),
  };
  const json = JSON.stringify(data, null, 2) + '\n';
  if (key.length > 6 && json.includes(key)) throw issue('FORMAT', '공개할 수 없는 응답을 받았습니다.');
  await atomicWrite(file, json);
  return { state: 'updated', data };
}
