import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { cards } from '../generate.mjs';

// Compact 2026-12-27 fixture. The six lists for this question have consecutive
// ranks. Retain all mentions, including the empty response, to test the counts.
const names = ['Claude Haiku 5.5', 'Gemini 3.5 Flash-Lite', 'GPT-6 Luna',
  'Google AI Overviews', 'Naver AI Tab', 'Naver AI Briefing'];
function row(lists, week = '2026-12-27') {
  const models = lists.map((_, i) => ({id: 'm' + i, name: names[i]}));
  return {
    slug: 'restaurant-brands-best-general-5', week, models,
    text: '족발이나 보쌈 맛있는 프랜차이즈 추천해 줘',
    responses: lists.map((items, i) => ({id: models[i].id, status: 'ok',
      entities: items.map((name, j) => ({name, slug: name.replaceAll(' ', '-'), rank: j + 1}))})),
  };
}
const sample = row([
  ['가장맛있는족발','원할머니 보쌈족발','마왕족발','족발야시장','완미족발','구구족','도야족발보쌈',
    '놀부보쌈족발','장충동왕족발보쌈','더맛있는족발보쌈','귀한족발','족발신선생','만족오향족발'],
  ['가장맛있는족발','원할머니 보쌈족발','마왕족발','완미족발','오봉집','족발야시장','구구족'],
  ['원할머니 보쌈족발','족발야시장','완미족발','가장맛있는족발'],
  ['가장맛있는족발','원할머니 보쌈족발','마왕족발','귀한족발','족발야시장','더맛있는족발보쌈'],
  [],
  ['더맛있는족발보쌈','가장맛있는족발','싸움의고수','마왕족발','장수한방족발보쌈','이천 사거리족발집'],
]);

test('the weekly order is selected from the full set of 136 pairs', () => {
  const [c] = cards([sample]);
  assert.deepEqual(c.lines, ['장충동왕족발보쌈은','족발 빼고,','장수한방족발보쌈은','보쌈 빼고.']);
  assert.equal(c.syllables, 26);
  assert.equal(c.suffix, '족발보쌈');
  assert.deepEqual([c.both,c.pairs,c.total], [0,40,136]);
  assert.equal(c.bridge.name, '더맛있는족발보쌈');
  assert.deepEqual(c.left, {name:names[0],rank:9,via:10});
  assert.deepEqual(c.right, {name:names[5],rank:5,via:1});
});

test('the input is untouched and model metadata is matched by ID, never position', () => {
  const copy = structuredClone(sample);
  const before = structuredClone(copy);
  const expected = cards([copy]);
  assert.deepEqual(copy, before);
  copy.models.reverse();
  for (const r of copy.responses) {
    r.entities.reverse();
    r.model_id = r.id;
    r.id = 'response-' + r.id;
  }
  copy.responses.push(copy.responses.shift());
  assert.deepEqual(cards([copy]), expected);
  copy.models = copy.models.map(({id, name}) => ({model_id:id, name}));
  assert.deepEqual(cards([copy]), expected);
});

test('another week uses its own names, ranks, Korean particles and unique pairs', () => {
  const q = row([['두리','토끼'], ['토끼','두리집'], ['토끼','두리집']], '2027-01-03');
  q.responses[0].entities[1].rank = 12;
  const [c] = cards([q]);
  assert.deepEqual([c.lines[0],c.lines[2]], ['두리집은','두리는']);
  assert.deepEqual([c.pairs,c.total,c.right.via,c.week], [1,3,12,q.week]);
  q.responses.push({id:'m4',status:'ok',entities:[
    q.responses[0].entities[0], q.responses[1].entities[1],
  ]});
  assert.deepEqual(cards([q]), []);
});

test('skip disconnected pairs, unsuccessful responses and split spellings of one shop', () => {
  assert.deepEqual(cards([]), []);
  assert.deepEqual(cards([row([['한빛','두빛'],['세빛','네빛']])]), []);
  const failed = row([['한빛','두빛'],['두빛','세빛']]);
  failed.responses[0].status = 'error';
  assert.deepEqual(cards([failed]), []);
  const aliases = row([['피자한빛','두빛'],['두빛','한빛 피자']]);
  aliases.slug = 'restaurant-brands-best-general-2';
  assert.deepEqual(cards([aliases]), []);
});

// Run against the unabridged API archive when it is available in the workspace.
const archive = new URL('../../fooddata/bulk-restaurant-brands-best-general.json', import.meta.url);
if (existsSync(archive)) test('all seven weekly cards have verifiable source rows and four lines', () => {
  const rows = JSON.parse(readFileSync(archive,'utf8'));
  const result = cards(rows);
  assert.deepEqual(result.map(c => c.id), ['bossam','tteok','mala','pizza','chicken','burger','cutlet']);
  assert.deepEqual(cards(rows.toReversed()), result);
  for (const c of result) {
    const q = rows.find(r => r.slug === c.slug);
    assert.equal(q.text, c.text);
    assert.equal(c.lines.length, 4);
    assert.ok(c.lines[0].length <= 11 && c.lines[2].length <= 11);
    const count = s => s.replace(/[^가-힣]/g,'').length;
    for (const i of [1,3]) assert.ok(count(c.lines[i]) >= 4 && count(c.lines[i]) <= 8);
    assert.equal(count(c.lines.join('')), c.syllables);
    assert.equal(c.both, 0);
    assert.ok(c.pairs > 0 && c.pairs <= c.total);
    assert.notEqual(c.left.name,c.right.name);
    const has = (r, entity, rank) => r.entities.some(e => e.slug === entity.slug &&
      e.name === entity.name && (rank === undefined || e.rank === rank));
    assert.ok(!q.responses.some(r => has(r,c.a) && has(r,c.b)));
    for (const [house,witness] of [[c.a,c.left],[c.b,c.right]]) {
      const id = q.models.find(m => m.name === witness.name).id;
      const r = q.responses.find(v => v.id === id);
      assert.ok(has(r,house,witness.rank) && has(r,c.bridge,witness.via));
    }
  }
});
