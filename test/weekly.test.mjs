import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadWeek } from '../genrank.mjs';
import { readWeekly, stored } from '../weekly.mjs';

// No network, account, or persistent database. Execute the actual migration and D1 statements.
const { DatabaseSync } = await import('node:sqlite').catch(error => {
  if (error.code !== 'ERR_UNKNOWN_BUILTIN_MODULE') throw error;
  return {};
});
const needsSQLite = { skip: DatabaseSync ? false : '이 Node 버전에서는 node:sqlite를 사용할 수 없습니다.' };
const key = 'synthetic-request-marker';
const oldWeek = '2026-12-27', newWeek = '2027-01-03';
const threeHours = 3 * 60 * 60 * 1000, quarterHour = 15 * 60 * 1000;
const seed = {
  kind: 'api', week: oldWeek, fetchedAt: '2026-12-27T04:00:00Z',
  categories: [{ key: 'cafe', name: '카페' }, { key: 'food', name: '외식' }],
  brands: [{ name: '구름', slug: 'old', rank: 1, category: 'cafe' }],
  questions: ['bread', 'snack'].map(slug => ({ slug, label: slug, text: '어디로 갈까?', answers: 1, hits: { old: 1 } })),
};

function fixture(t) {
  const sql = new DatabaseSync(':memory:');
  t.after(() => sql.close());
  sql.exec(readFileSync(new URL('../drizzle/0000_editions.sql', import.meta.url), 'utf8'));
  // D1's bind, first and run methods backed by SQLite, including the affected row count.
  const db = {
    prepare(statement) {
      const query = sql.prepare(statement);
      return {
        async first() { return query.get() ?? null; },
        bind(...args) { return { async run() { return { meta: query.run(...args) }; } }; },
      };
    },
  };
  let time = Date.parse('2027-01-03T23:30:00Z');
  const clock = () => time;
  return {
    db, clock, advance(ms) { time += ms; },
    read(request) { return readWeekly({ db, seed, key, request, clock }); },
    rows() { return sql.prepare('SELECT * FROM walk_edition').all(); },
  };
}

function answer(url, week, broken = false) {
  const { pathname } = new URL(url);
  if (pathname.endsWith('/runs')) return Response.json({ runs: [{ week_start: week, status: 'completed' }] });
  const slug = pathname.split('/')[4];
  if (pathname.endsWith('/rankings')) return Response.json({
    week_start: week, category: { key: slug },
    rankings: [{ name: slug === 'cafe' ? '봄날' : '바다', slug, rank: 1, private_note: key }],
  });
  return Response.json({
    week_start: week, question: { slug, text: '이번 주에 갈 곳은?' },
    responses: broken ? [] : [{ status: 'ok', response_text: key, entities: [{ slug: 'food' }] }],
  });
}

function clean(value) {
  const text = JSON.stringify(value);
  assert.equal(text.includes(key), false);
  assert.doesNotMatch(text, /private_note|response_text|Authorization/);
}

test('주간 응답은 집계만 남기고 비밀값을 되돌려 주는 응답은 거부한다', async () => {
  const args = { key, categories: seed.categories, questions: seed.questions };
  const result = await loadWeek({ ...args, request: async url => answer(url, newWeek) });
  clean(result);
  assert.deepEqual(result.data.questions[0].hits, { food: 1 });
  const request = async url => {
    const body = await answer(url, newWeek).json();
    if (body.question) body.question.text = key;
    return Response.json(body);
  };
  await assert.rejects(loadWeek({ ...args, request }), error => {
    assert.equal(error.code, 'FORMAT');
    assert.equal(error.message.includes(key), false);
    return true;
  });
});

test('D1 동시 요청 12개 중 하나만 조회하며 3시간 경계에서 다시 확인한다', needsSQLite, async t => {
  const f = fixture(t);
  let calls = 0;
  const request = async url => { calls++; return answer(url, oldWeek); };
  const values = await Promise.all(Array.from({ length: 12 }, () => f.read(request)));
  assert.equal(calls, 1);
  assert.equal(f.rows().length, 1);
  for (const value of values) assert.deepEqual(value.data, seed);
  const saved = await stored(f.db, seed);
  assert.equal(saved.checkedAt, f.clock());
  assert.equal(saved.due, f.clock() + threeHours);
  f.advance(threeHours - 1);
  assert.deepEqual(await f.read(request), saved);
  assert.equal(calls, 1);
  f.advance(1);
  assert.equal((await f.read(request)).checkedAt, f.clock());
  assert.equal(calls, 2);
  clean([values, f.rows()]);
});

test('D1 갱신 도중 마지막 질문이 비면 이전 자료를 보존하고 15분 뒤 새 주 전체를 한 번에 저장한다', needsSQLite, async t => {
  const f = fixture(t);
  const first = await f.read(async url => answer(url, oldWeek));
  f.advance(threeHours);
  const calls = [];
  const request = async url => {
    calls.push(new URL(url));
    return answer(url, newWeek, calls.length === 5);
  };
  const failed = await f.read(request);
  assert.equal(calls.length, 5);
  assert.deepEqual(failed.data, seed);
  assert.equal(failed.checkedAt, first.checkedAt);
  assert.equal(failed.due, f.clock() + quarterHour);
  assert.match(failed.message, /저장된 간판/);
  assert.deepEqual(await stored(f.db, seed), failed);
  f.advance(quarterHour - 1);
  assert.deepEqual(await f.read(request), failed);
  assert.equal(calls.length, 5);
  f.advance(1);
  const fresh = await f.read(request);
  assert.equal(calls.length, 10);
  for (const url of calls.filter(u => !u.pathname.endsWith('/runs'))) assert.equal(url.searchParams.get('week'), newWeek);
  assert.equal(fresh.data.week, newWeek);
  assert.equal(fresh.data.brands.length, 2);
  assert.equal(fresh.data.questions.length, 2);
  assert.equal(fresh.message, '');
  assert.equal(fresh.due, f.clock() + threeHours);
  assert.deepEqual(await stored(f.db, seed), fresh);
  assert.deepEqual(await f.read(request), fresh);
  assert.equal(calls.length, 10);
  clean([failed, fresh, f.rows()]);
});

test('D1 한도 오류의 대기 시간을 15분에서 하루로 제한하고 원문은 감춘다', needsSQLite, async t => {
  const f = fixture(t);
  for (const [seconds, expected] of [[1, 900], [7200, 7200], [100000, 86400]]) {
    const request = async () => new Response(key, { status: 429, headers: { 'Retry-After': String(seconds) } });
    const limited = await f.read(request);
    assert.equal(limited.due, f.clock() + expected * 1000);
    assert.match(limited.message, /한도/);
    assert.deepEqual(limited.data, seed);
    clean([limited, f.rows()]);
    f.advance(expected * 1000);
  }
});

test('D1 갱신권이 만료된 요청은 뒤늦게 끝나도 새 측정 주를 덮어쓰지 않는다', needsSQLite, async t => {
  const f = fixture(t);
  let release, signal;
  const started = new Promise(resolve => { signal = resolve; });
  const wait = new Promise(resolve => { release = resolve; });
  const slow = f.read(async url => { signal(); await wait; return answer(url, oldWeek); });
  await started;
  f.advance(60_001);
  const fresh = await f.read(async url => answer(url, newWeek));
  release();
  await slow;
  assert.equal(fresh.data.week, newWeek);
  assert.deepEqual(await stored(f.db, seed), fresh);
  clean(f.rows());
});
