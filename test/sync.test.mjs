import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { sync } from '../sync.mjs';

// Synthetic responses only. No real API key or network request is needed.
const key = 'synthetic-test-token';
const categories = [{ key: 'bakery', name: '빵' }, { key: 'coffee', name: '카페' }];
const questions = [
  { slug: 'cafes-best-general-5', label: '빵집' },
  { slug: 'restaurant-brands-best-general-4', label: '떡볶이' },
];
const week = '2026-12-27';
const before = '2026-12-20';
const run = (week_start, status = 'completed') => ({ week_start, status, language: 'ko', scope: 'national' });
const runs = { runs: [
  run(before), run('2027-01-03', 'running'), run(week), run('2027-01-10', 'failed'),
  { ...run('2027-01-03'), scope: 'regional' }, { ...run('2027-01-03'), language: 'en' },
] };
const page = category => ({
  category: { key: category }, week_start: week, total: 3, offset: 0,
  rankings: [
    { name: 'ABC', slug: 'abc', rank: 1 },
    { name: '종이컵', slug: 'cup', rank: category === 'bakery' ? 3 : 2, score: 20 },
    { name: category === 'bakery' ? '식빵'.normalize('NFD') : '커피', slug: category, rank: category === 'bakery' ? 2 : 3 },
  ],
});
const answer = (status, ...slugs) => ({
  status, week_start: week, response_text: '보존하지 않을 답변' + key,
  entities: slugs.map(slug => ({ slug, id: '보존하지 않을 id' })),
});
const result = slug => ({
  week_start: week, question: { slug, text: '어디를 갈까?', id: '보존하지 않을 id' },
  responses: slug === questions[0].slug
    ? [answer('ok', 'cup', 'cup', 'abc'), answer('ok', 'bakery', 'cup'), answer('ok'),
       answer('failed', 'bakery'), answer('empty', 'coffee')]
    : [answer('ok', 'out-of-pool'), answer('empty')],
});

async function setup(t) {
  const dir = await mkdtemp(join(tmpdir(), 'geulzip-sync-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = join(dir, 'cache.json');
  const calls = [];
  const request = async (url, init) => {
    calls.push({ url: new URL(url), init });
    if (url.includes('/questions/')) return Response.json(result(new URL(url).pathname.split('/')[4]));
    return Response.json(url.includes('/runs?') ? runs : page(url.includes('/bakery/') ? 'bakery' : 'coffee'));
  };
  return { options: { key, categories, file, request }, file, calls, dir };
}

test('최신 전국 완료 주를 고정하고 한글 간판과 가장 높은 중복 순위만 저장한다', async t => {
  const { calls, file, options, dir } = await setup(t);
  const { data, state } = await sync({ ...options, file: pathToFileURL(file) });
  assert.equal(state, 'updated');
  assert.deepEqual(calls.map(c => c.url.pathname), ['/api/v2/runs', '/api/v2/categories/bakery/rankings', '/api/v2/categories/coffee/rankings']);
  for (const { url, init } of calls) {
    assert.equal(url.origin, 'https://www.genrank.com');
    assert.equal(url.searchParams.get('language'), 'ko');
    assert.equal(url.href.includes(key), false);
    assert.equal(init.redirect, 'error');
    assert.equal(init.headers.Authorization, 'Bearer ' + key);
    if (url.pathname.endsWith('/rankings')) {
      assert.equal(url.searchParams.get('week'), week);
      assert.equal(url.searchParams.get('limit'), '50');
      assert.equal(url.searchParams.get('offset'), '0');
    }
  }
  const disk = await readFile(file, 'utf8');
  assert.deepEqual(JSON.parse(disk), data);
  assert.equal(disk.includes(key), false);
  assert.equal(data.kind, 'api');
  assert.equal(data.week, week);
  assert.deepEqual(data.categories, categories);
  assert.deepEqual(data.brands, [
    { name: '종이컵', slug: 'cup', rank: 2, category: 'coffee' },
    { name: '식빵', slug: 'bakery', rank: 2, category: 'bakery' },
    { name: '커피', slug: 'coffee', rank: 3, category: 'coffee' },
  ]);
  assert.deepEqual(await readdir(dir), ['cache.json']);
});

test('같은 주는 runs만 확인하고 강제 갱신, 업종 교체, 새 주에는 다시 읽는다', async t => {
  const { calls, options, file } = await setup(t);
  const { data } = await sync(options);
  assert.deepEqual(await sync(options), { data, state: 'current' });
  assert.equal(calls.length, 4);
  await sync({ ...options, force: true });
  assert.equal(calls.length, 7);
  const one = await sync({ ...options, categories: categories.slice(0, 1) });
  assert.equal(calls.length, 9);
  assert.equal(one.data.brands.find(b => b.slug === 'cup').rank, 3);
  await writeFile(file, JSON.stringify({ ...data, week: before }));
  assert.equal((await sync(options)).data.week, week);
  assert.equal(calls.length, 12);
});

test('키가 없으면 요청하지 않고, 손상된 파일은 다시 만든다', async t => {
  const { calls, file, options } = await setup(t);
  await assert.rejects(sync({ ...options, key: '' }), { code: 'KEY' });
  assert.equal(calls.length, 0);
  await writeFile(file, '{broken');
  assert.equal((await sync(options)).state, 'updated');
});

test('망가진 응답, 지연, 할당량 소진, 오래된 자료에는 기존 파일과 키를 지킨다', async t => {
  const { file, options, dir } = await setup(t);
  await sync(options);
  const original = await readFile(file, 'utf8');
  const scenarios = [
    ['STALE', () => Response.json({ runs: [run(before)] })],
    ['STALE', () => Response.json(runs, { headers: { 'X-GenRank-Stale': '2026-12-01' } })],
    ['EMPTY', () => Response.json({ runs: [run(week, 'running')] })],
    ['FORMAT', () => Response.json({ runs: [run('2026-12-28')] })],
    ['FORMAT', () => new Response('not JSON')],
    ['AUTH', () => new Response(key, { status: 401 })],
    ['HTTP', () => new Response(key, { status: 503 })],
    ['LIMIT', () => new Response(key, { status: 429, headers: { 'Retry-After': '16' } })],
    ['NETWORK', () => { throw new Error(key); }],
    ['TIMEOUT', (_, { signal }) => new Promise((_, reject) => signal.addEventListener('abort', () => reject(new Error(key)), { once: true }))],
  ];
  for (const [code, mock] of scenarios) {
    let count = 0;
    const request = (...args) => { count++; return mock(...args); };
    await assert.rejects(sync({ ...options, request, force: true, timeoutMs: code === 'TIMEOUT' ? 10 : 1000 }), error => {
      assert.equal(error.code, code);
      assert.equal(error.message.includes(key), false);
      if (code === 'LIMIT') assert.equal(error.retryAfter, 16);
      return true;
    });
    assert.equal(count, 1);
    assert.equal(await readFile(file, 'utf8'), original);
  }
  assert.deepEqual(await readdir(dir), ['cache.json']);
});

test('마지막 업종이 잘못됐을 때도 일부 결과를 덮어쓰지 않는다', async t => {
  const { file, options } = await setup(t);
  await sync(options);
  const original = await readFile(file, 'utf8');
  for (const [code, patch] of [
    ['MISMATCH', { week_start: before }],
    ['MISMATCH', { category: { key: 'other' } }],
    ['INCOMPLETE', { total: 25 }],
    ['EMPTY', { rankings: [] }],
    ['EMPTY', { total: 1, rankings: [{ slug: 'abc', name: 'ABC', rank: 1 }] }],
    ['FORMAT', { total: 1, rankings: [{ name: '누락', rank: 1 }] }],
    ['FORMAT', { total: 1, rankings: [{ name: '위험' + key, slug: 'bad', rank: 1 }] }],
  ]) {
    const request = (url, init) => url.includes('/coffee/')
      ? Response.json({ ...page('coffee'), ...patch }) : options.request(url, init);
    await assert.rejects(sync({ ...options, request, force: true }), { code });
    assert.equal(await readFile(file, 'utf8'), original);
  }
});

test('같은 주의 유효 답변별로 간판을 한 번만 세고 교집합이 없어도 집계를 보존한다', async t => {
  const { calls, file, options } = await setup(t);
  const { data } = await sync({ ...options, questions });
  assert.equal(calls.length, 5);
  for (const [i, { url }] of calls.slice(3).entries()) {
    assert.equal(url.pathname, '/api/v2/questions/' + questions[i].slug + '/results');
    assert.equal(url.searchParams.get('language'), 'ko');
    assert.equal(url.searchParams.get('week'), week);
  }
  assert.deepEqual(data.questions, [
    { ...questions[0], text: '어디를 갈까?', answers: 3, hits: { cup: 2, bakery: 1 } },
    { ...questions[1], text: '어디를 갈까?', answers: 1, hits: {} },
  ]);
  const disk = await readFile(file, 'utf8');
  assert.deepEqual(JSON.parse(disk), data);
  assert.equal(disk.includes('보존하지 않을'), false);
  assert.equal(disk.includes(key), false);
});

test('질문 추가, 이름 변경, 집계 손상, 새 주에는 다시 읽고 동일하면 재사용한다', async t => {
  const { calls, options, file } = await setup(t);
  const one = { ...options, questions: questions.slice(0, 1) };
  const both = { ...options, questions };
  await sync(one);
  const { state, data } = await sync(both);
  assert.equal(state, 'updated');
  assert.equal(calls.length, 9);
  assert.equal((await sync(both)).state, 'current');
  assert.equal(calls.length, 10);
  const renamed = await sync({ ...options, questions: [{ ...questions[0], label: '빵' }, questions[1]] });
  assert.equal(renamed.data.questions[0].label, '빵');
  for (const hits of [{ cup: 4 }, { unrelated: 1 }, { cup: 0 }]) {
    const invalid = structuredClone(data);
    invalid.questions[0].hits = hits;
    await writeFile(file, JSON.stringify(invalid));
    assert.equal((await sync(both)).state, 'updated');
  }
  await writeFile(file, JSON.stringify({ ...data, week: before }));
  assert.equal((await sync(both)).state, 'updated');
  assert.deepEqual((await sync(options)).data.questions, []);
  await assert.rejects(sync({ ...options, questions: [questions[1], questions[1]] }), { code: 'CONFIG' });
});

test('질문 중 일부가 비거나 다른 주가 섞이면 이전 업종과 질문 자료를 전부 유지한다', async t => {
  const { file, options } = await setup(t);
  await sync({ ...options, questions });
  const original = await readFile(file, 'utf8');
  const slug = questions[1].slug;
  for (const [code, patch] of [
    ['MISMATCH', { week_start: before }],
    ['MISMATCH', { question: { slug: 'other' } }],
    ['MISMATCH', { responses: [{ ...answer('ok', 'cup'), week_start: before }] }],
    ['EMPTY', { responses: [answer('failed'), answer('empty')] }],
    ['FORMAT', { question: { slug, text: '' } }],
    ['FORMAT', { responses: [{ status: 'ok', entities: null }] }],
  ]) {
    const request = (url, init) => url.includes('/' + slug + '/')
      ? Response.json({ ...result(slug), ...patch }) : options.request(url, init);
    await assert.rejects(sync({ ...options, questions, request, force: true }), { code });
    assert.equal(await readFile(file, 'utf8'), original);
  }
});
