import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadWeek, makeEdition } from '../genrank.mjs';
import { archive, readWeekly, stored } from '../weekly.mjs';

const { DatabaseSync } = await import('node:sqlite').catch(e => {
  if (e.code !== 'ERR_UNKNOWN_BUILTIN_MODULE') throw e;
  return {};
});
const sqlite = { skip: DatabaseSync ? false : '이 Node 버전은 node:sqlite를 지원하지 않습니다.' };
const bundled = JSON.parse(readFileSync(new URL('../edition.json', import.meta.url), 'utf8'));
const key = 'synthetic-test-marker', week = '2027-01-03', before = '2026-12-27';
const hour = 3600000;

// Fictional brands and a deliberately unsorted response, including tied and duplicate mentions.
function fixture(date = week) {
  const entity = (n, rank) => ({ slug: 's' + n, name: '간판' + n, rank });
  return { missing: [], results: bundled.questions.map((q, i) => ({
    question: { slug: q.slug, text: '연습 질문 ' + i }, week_start: date,
    models: Array.from({length: 6}, (_, n) => ({ model_id:'m' + n, name:'AI ' + n })).reverse(),
    responses: Array.from({length: 6}, (_, n) => ({
      model_id: 'm' + n, status: 'ok', response_text: key,
      entities: [entity(9, 9), entity((n >> (i%3)) % 2, 2), entity(8, 2), entity(9, 9)],
    })).reverse(),
  })).reverse() };
}
const seed = makeEdition(fixture(before), before);
function noLeaks(value) {
  assert.equal(JSON.stringify(value).includes(key), false);
  assert.doesNotMatch(JSON.stringify(value), /response_text|Authorization/);
}

test('공개한 판의 대표값·언급 횟수·동률·고유한 여섯 조합 검산', () => {
  assert.equal(bundled.models.length, 6);
  assert.equal(bundled.questions.length, 4);
  assert.equal(new Set(bundled.models.map((_, i) => bundled.questions.map(q => q.picks[i]).join('.'))).size, 6);
  for (const q of bundled.questions) {
    assert.ok(q.options.length >= 2 && q.options.length <= 6);
    assert.equal(q.picks.length, 6);
    assert.equal(q.ties.length, 6);
    assert.equal(q.ranks.length, 6);
    assert.equal(q.options.reduce((sum,b) => sum + b.first, 0), 6);
    for (const [i,b] of q.options.entries()) {
      assert.equal(b.first, q.picks.filter(p => p === i).length);
      assert.ok(b.hits >= b.first && b.hits <= 6);
    }
  }
});

test('모델 ID와 질문 주소 순으로 정렬하고 최소 rank의 첫 항목과 동률을 구분한다', () => {
  assert.deepEqual(seed.models.map(m => m.id), ['m0','m1','m2','m3','m4','m5']);
  const q = seed.questions[0];
  assert.equal(q.label, '치킨');
  assert.deepEqual(q.picks, [0,1,0,1,0,1]);
  assert.deepEqual(q.ties[0], ['간판8']);
  assert.equal(q.ranks[0], 2);
  assert.equal(q.options.find(b => b.slug === 's9').hits, 6);
  assert.equal(q.options.find(b => b.slug === 's9').first, 0);
  assert.equal(q.options[0].first, 3);
  noLeaks(seed);
});

test('누락·빈값·다른 주·중복 조합·만장일치 및 키를 포함한 출력은 거부한다', async () => {
  for (const change of [
    d => d.results.pop(), d => d.results[0].responses.pop(),
    d => { d.results[1].responses[0].status = 'empty'; },
    d => { d.results[2].responses[1].entities = []; },
    d => { d.results[3].responses[4].entities[0].rank = 0; },
    d => { d.results[1].week_start = before; },
    d => { for (const row of d.results) row.responses[1].entities = row.responses[0].entities; },
    d => { for (const row of d.results[0].responses) row.entities = [{ name:'모두', slug:'only', rank:1 }]; },
  ]) {
    const d = fixture();
    change(d);
    assert.throws(() => makeEdition(d, week));
  }
  const request = async url => {
    if (url.includes('/runs?')) return Response.json({runs:[{status:'completed', week_start:week}]});
    const d = fixture(); d.results[0].question.text = key;
    return Response.json(d);
  };
  await assert.rejects(loadWeek({key, request, seed}), {code:'FORMAT'});
});

function database(t) {
  const sql = new DatabaseSync(':memory:');
  t.after(() => sql.close());
  sql.exec(readFileSync(new URL('../drizzle/0000_editions.sql', import.meta.url), 'utf8'));
  const db = {
    prepare(text) {
      const stmt = sql.prepare(text);
      const bind = (...args) => ({
        async first() { return stmt.get(...args) ?? null; },
        async run() { return {meta:stmt.run(...args)}; },
      });
      return { ...bind(), bind };
    },
  };
  let now = Date.parse('2027-01-04T00:00Z');
  const clock = () => now;
  return {
    db, clock, tick(ms) { now += ms; },
    read(request) { return readWeekly({ db, key, seed, request, clock }); },
    rows() { return sql.prepare('SELECT * FROM neoji_editions').all(); },
  };
}
function api(date, calls, incomplete = false) {
  return async (url, init) => {
    const u = new URL(url);
    calls.push({ path:u.pathname, language:u.searchParams.get('language'), redirect:init.redirect, auth:init.headers.Authorization==='Bearer '+key });
    if (u.pathname.endsWith('/runs')) {
      return Response.json({runs:[{status:'running',week_start:'2027-01-10'},{status:'completed',week_start:date}]});
    }
    const data = fixture(date);
    if (incomplete) data.results[3].responses[0].entities = [];
    return Response.json(data);
  };
}

test('D1 동시 요청 열두 개는 한 번만 조회하고 세 시간 뒤 새 주 전체를 저장한다', sqlite, async t => {
  const f = database(t), calls = [];
  const same = api(before, calls);
  const results = await Promise.all(Array.from({length:12}, () => f.read(same)));
  assert.equal(calls.length, 1);
  assert.ok(results.every(v => v.data.week === before));
  const current = await stored(f.db, seed);
  assert.equal(current.due, f.clock() + 3*hour);
  f.tick(3*hour-1);
  await f.read(same);
  assert.equal(calls.length, 1);
  f.tick(1);
  const latest = await f.read(api(week, calls));
  assert.equal(latest.data.week, week);
  assert.equal(latest.checkedAt, f.clock());
  assert.equal(latest.message, '');
  assert.deepEqual(calls.map(x => x.path), ['/api/v2/runs','/api/v2/runs','/api/v2/questions/results']);
  assert.ok(calls.every(x => x.language === 'ko' && x.redirect === 'error' && x.auth));
  assert.equal(f.rows().length, 2);
  assert.deepEqual(await archive(f.db, latest.data, before), seed);
  assert.deepEqual(await archive(f.db, seed, week), latest.data);
  assert.equal(await archive(f.db, seed, '2027-01-10'), null);
  assert.equal(await archive(f.db, seed, '2027-01-04'), null);
  noLeaks([latest, f.rows()]);
});

test('D1 일부 응답이 비면 새 판을 쓰지 않고 15분 이후 재시도하며 429는 더 오래 기다린다', sqlite, async t => {
  const f = database(t), calls = [];
  const failed = await f.read(api(week, calls, true));
  assert.deepEqual(failed.data, seed);
  assert.ok(failed.message);
  assert.equal(failed.due, f.clock() + hour/4);
  assert.equal(await archive(f.db, seed, week), null);
  f.tick(hour/4-1);
  await f.read(api(week, calls));
  assert.equal(calls.length, 2);
  f.tick(1);
  const limited = await f.read(async () => new Response(key, {status:429, headers:{'Retry-After':'3600'}}));
  assert.match(limited.message, /한도/);
  assert.equal(limited.due, f.clock() + hour);
  f.tick(hour);
  const ok = await f.read(api(week, calls));
  assert.equal(ok.data.week, week);
  assert.equal(ok.message, '');
  noLeaks([limited, ok, f.rows()]);
});

test('D1 갱신 시간이 만료된 작업이 뒤늦게 끝나도 새 주와 보관된 판은 그대로다', sqlite, async t => {
  const f = database(t);
  let signal, release;
  const started = new Promise(resolve => { signal = resolve; });
  const paused = new Promise(resolve => { release = resolve; });
  const slow = f.read(async (...args) => { signal(); await paused; return api(before, [])(...args); });
  await started;
  f.tick(60_001);
  const fresh = await f.read(api(week, []));
  release();
  assert.deepEqual(await slow, fresh);
  assert.equal((await stored(f.db, seed)).data.week, week);
  assert.equal(f.rows().length, 2);
  assert.deepEqual(await archive(f.db, fresh.data, before), seed);
});
