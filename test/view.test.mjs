import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decompose, solve } from '../engine.mjs';
import {
  catalog, cleaned, discovery, esc, evidence, fact, home, scopeOf,
  sourceFor, statusText, topics
} from '../view.mjs';

// 로컬에 저장한 주간 결과만 사용한다. 갱신된 자료에 과거의 승자나 후보 수를 강제하지 않는다.
const edition = JSON.parse(readFileSync(new URL('../edition.json', import.meta.url), 'utf8'));
const signs = cleaned(edition.brands);
const ids = pool => pool.map(b => b.slug);
const shapes = text => new Set(decompose(text).flatMap(l => l.parts));
const path = (kind, slug) => '/' + kind + '/' + encodeURIComponent(slug);
const original = (kind, slug) => 'href="https://www.genrank.com/ko-kr' + path(kind, slug) + '"';
const local = (kind, slug) => 'href="' + path(kind, slug) + '/"';
const contains = (html, text) => assert.ok(html.includes(text), '화면에 없는 문구 또는 링크 ' + text);

test('공개 간판 전체에서 첫 글자 버튼과 브랜드 범위, 실제 놀이 대상이 일치한다', () => {
  assert.ok(signs.length);
  assert.equal(new Set(ids(signs)).size, signs.length);
  assert.deepEqual(scopeOf(edition, ''), signs);
  for (const b of signs) {
    const html = home(edition, { brand: b.slug });
    const button = html.match(/<button[^>]*data-challenge="brand:([^"]+)"[^>]*data-word="([^"]+)"[^>]*>/u);
    assert.ok(button, b.name);
    const [, slug, word] = button;
    assert.equal(slug, esc(b.slug));
    assert.equal(word, b.name.match(/[가-힣]/u)[0]);
    const mode = 'brand:' + b.slug;
    const pool = scopeOf(edition, mode);
    assert.deepEqual(pool, [b]);
    const result = solve(word, pool);
    assert.equal(result.possible, true);
    assert.deepEqual(ids(result.stops.map(stop => stop.brand)), [b.slug]);
    assert.deepEqual(new Set(result.stops[0].pieces.map(p => p.part)), shapes(word));
    assert.equal(evidence(edition, mode), sourceFor(edition, b));
    contains(html, original('e', b.slug));
  }
  assert.deepEqual(scopeOf(edition, 'brand:없는-간판-000'), []);
  assert.match(evidence(edition, 'brand:없는-간판-000'), /없어요/);
});

test('업종과 질문 범위에 맞는 후보만 남기고 측정 주와 브랜드·질문·업종 원문을 연결한다', () => {
  assert.equal(edition.kind, 'api');
  const date = '측정 주 ' + edition.week.replaceAll('-', '.');
  assert.equal(statusText(edition), date);
  const online = catalog(edition, false);
  const offline = catalog(edition, true);
  contains(online, date);
  for (const b of signs) {
    contains(online, local('b', b.slug));
    contains(online, original('e', b.slug));
    contains(offline, 'data-brand="' + esc(b.slug) + '"');
    const line = sourceFor(edition, b);
    contains(line, original('c', b.category));
    contains(line, original('e', b.slug));
    contains(line, b.rank + '위');
    contains(line, date);
  }
  for (const c of edition.categories) {
    assert.deepEqual(scopeOf(edition, c.key), signs.filter(b => b.category === c.key));
    contains(online, local('c', c.key));
    contains(online, original('c', c.key));
    contains(evidence(edition, c.key), date);
  }
  for (const q of edition.questions) {
    const pool = scopeOf(edition, q.slug);
    const mentioned = new Set(Object.keys(q.hits).filter(slug => q.hits[slug] > 0));
    assert.deepEqual(new Set(ids(pool)), mentioned);
    assert.equal(pool.length, mentioned.size);
    contains(online, local('q', q.slug));
    contains(online, original('q', q.slug));
    contains(offline, 'data-scope="' + esc(q.slug) + '"');
    const detail = evidence(edition, q.slug);
    contains(detail, esc(q.text));
    contains(detail, original('q', q.slug));
    contains(detail, date);
    contains(detail, '응답 ' + q.answers + '건');
    assert.doesNotMatch(fact(edition, q.slug), /data-challenge=/);
    for (const b of pool) {
      assert.ok(Number.isInteger(q.hits[b.slug]) && q.hits[b.slug] <= q.answers);
      const line = sourceFor(edition, b, q.slug);
      contains(line, original('q', q.slug));
      contains(line, original('e', b.slug));
      contains(line, q.hits[b.slug] + '/' + q.answers + '건');
      contains(line, date);
    }
  }
});

// 풀이기가 반환한 stops를 그대로 신뢰하지 않고, 원래 후보에 있는 모든 한 곳과 두 곳 조합을 센다.
function verifyComparison(d, found) {
  const { sample, win, miss, part, only } = found;
  assert.notEqual(win.q.slug, miss.q.slug);
  const wanted = [...shapes(sample)];
  for (const group of [win, miss]) {
    const q = d.questions.find(x => x.slug === group.q.slug);
    assert.deepEqual(group.pool, cleaned(d.brands).filter(b => q.hits[b.slug] > 0));
    const covered = shapes(group.pool.map(b => b.name).join(' '));
    const absent = wanted.filter(p => !covered.has(p));
    assert.deepEqual(absent, group === win ? [] : [part]);
    assert.deepEqual(group.plan.missing, absent);
  }
  const sets = win.pool.map(b => shapes(b.name));
  const pairs = [];
  for (let i = 0; i < sets.length; i++) {
    assert.equal(wanted.every(p => sets[i].has(p)), false);
    for (let j = i + 1; j < sets.length; j++) {
      if (wanted.every(p => sets[i].has(p) || sets[j].has(p))) {
        pairs.push(new Set([win.pool[i].slug, win.pool[j].slug]));
      }
    }
  }
  assert.ok(pairs.length);
  assert.equal(win.plan.possible, true);
  assert.equal(miss.plan.possible, false);
  assert.equal(win.plan.stops.length, 2);
  const chosen = win.plan.stops.map(s => s.brand.slug);
  assert.ok(pairs.some(pair => pair.size === new Set(chosen).size && chosen.every(slug => pair.has(slug))));
  assert.deepEqual(win.pool.filter(b => shapes(b.name).has(part)), [only]);
  assert.ok(chosen.includes(only.slug));
  const html = fact(d, '');
  for (const group of [win, miss]) {
    contains(html, original('q', group.q.slug));
    contains(html, '후보 ' + group.pool.length + '개');
  }
  contains(html, original('e', only.slug));
  contains(html, 'data-challenge="' + esc(win.q.slug) + '"');
  contains(html, 'data-word="' + esc(sample) + '"');
  contains(html, 'GenRank.com API');
  contains(html, statusText(d));
}

test('공개 주간 발견은 간판 두 곳이 최소이고 다른 질문에는 한 모양만 부족하며 그 모양은 한 곳에만 있다', () => {
  const found = discovery(edition);
  if (edition.week === '2026-12-27') {
    assert.ok(found);
    assert.equal(signs.length, 96);
    assert.equal(found.sample, '새해');
    assert.equal(found.part, 'ㅎ');
    assert.equal(found.only.name, '우리할매떡볶이');
    assert.deepEqual([found.win.q.label, found.win.pool.length, found.win.q.answers], ['떡볶이', 6, 6]);
    assert.deepEqual([found.miss.q.label, found.miss.pool.length, found.miss.q.answers], ['빵집', 8, 6]);
    assert.deepEqual(new Set(found.win.plan.stops.map(s => s.brand.name)), new Set(['신전떡볶이', '우리할매떡볶이']));
  }
  if (found) verifyComparison(edition, found);
  else {
    const html = fact(edition, '');
    assert.doesNotMatch(html, /data-challenge=/);
    contains(html, statusText(edition));
  }
});

function fixture() {
  return {
    kind: 'api', week: '2027-01-03',
    categories: [{ name: '시험 업종', key: 'test' }],
    brands: ['새', '해', '하', '새해'].map((name, i) => ({ category: 'test', rank: i + 1, name, slug: name })),
    questions: [
      { slug: 'left', label: '왼쪽', text: '왼쪽 질문', answers: 2, hits: { 새: 2 } },
      { slug: 'right', label: '오른쪽', text: '오른쪽 질문', answers: 3, hits: { 새: 1, 해: 2 } }
    ]
  };
}

test('질문의 언급 간판이 바뀌면 승자와 놀이 버튼도 바뀌고, 배열 순서만 바뀌어도 의미가 보존된다', () => {
  const d = fixture();
  verifyComparison(d, discovery(d));
  assert.equal(discovery(d).win.q.slug, 'right');
  const [left, right] = d.questions;
  [left.hits, right.hits] = [right.hits, left.hits];
  for (const questions of [[left, right], [right, left]]) {
    const next = { ...d, questions };
    const found = discovery(next);
    assert.equal(found.win.q.slug, 'left');
    verifyComparison(next, found);
    contains(fact(next, ''), '왼쪽 간판으로 새해 찾기');
  }
});

test('같은 응답, 빈 범위, 유일하지 않은 모양, 한 간판으로 되는 경우에는 비교를 단정하지 않는다', () => {
  const d = fixture();
  const [a, b] = d.questions;
  const empty = { ...a, hits: {}, answers: 0 };
  for (const changes of [
    { questions: [a, { ...b, hits: a.hits }] },
    { questions: [empty, b] }, { questions: [a] }, { questions: [] }, { questions: undefined },
    { questions: [a, { ...b, hits: { ...b.hits, 하: 1 } }] },
    { questions: [a, { ...b, hits: { 새해: 1 } }] },
    { kind: 'practice' }
  ]) {
    const next = { ...d, ...changes };
    assert.equal(discovery(next), undefined);
    const html = fact(next, '');
    assert.doesNotMatch(html, /data-challenge=|딱 한 곳|undefined|NaN/);
    contains(html, '가장 찾기 힘든 모양');
    contains(html, statusText(next));
  }
  const noHits = { ...d, questions: [empty, b] };
  assert.deepEqual(scopeOf(noHits, a.slug), []);
  assert.match(fact(noHits, a.slug), /간판이 없어요/);
  assert.match(fact({ ...d, brands: [] }, ''), /간판이 없어요/);
  const unrelated = { ...a, hits: { 새: 1, 하: 0, '없는-간판': 1 } };
  assert.deepEqual(ids(scopeOf({ ...d, questions: [unrelated] }, a.slug)), ['새']);
});

test('사용자 입력과 원문 이름·질문을 HTML에서 이스케이프하고 링크의 경로 조각을 인코딩한다', () => {
  const d = fixture();
  const raw = `한글 <표시>"'&`;
  const safe = '한글 &lt;표시&gt;&quot;&#39;&amp;';
  assert.equal(esc(raw), safe);
  assert.equal(esc(null), '');
  const slug = '간판/질문 ?"&';
  d.brands[0] = { ...d.brands[0], name: raw, slug };
  d.categories[0].name = raw;
  d.questions[0] = { ...d.questions[0], text: raw, slug: '질문/' + slug, hits: { [slug]: 1 } };
  const q = d.questions[0];
  for (const html of [catalog(d, false), catalog(d, true), home(d, { brand: slug, word: raw }),
    evidence(d, q.slug), sourceFor(d, d.brands[0], q.slug)]) {
    contains(html, safe);
    assert.doesNotMatch(html, /<표시>/);
  }
  contains(home(d, { word: raw }), 'value="' + safe + '"');
  contains(catalog(d, false), original('e', slug));
  contains(catalog(d, false), local('q', q.slug));
  contains(evidence(d, q.slug), original('q', q.slug));
  q.label = raw;
  contains(topics(d, q.slug), safe);
  const quoted = sourceFor(d, d.brands[0], q.slug);
  contains(quoted, safe + ' 1/2건');
  assert.doesNotMatch(quoted, /<표시>/);
  const comparison = fixture();
  comparison.questions[1].label = raw;
  contains(fact(comparison, ''), safe);
  assert.doesNotMatch(fact(comparison, ''), /<표시>/);
});
