import test from 'node:test';
import assert from 'node:assert/strict';
import { decompose, solve } from '../engine.mjs';

const sign = (name, rank = 1, slug = name) => ({ name, rank, slug, category: 'test' });
const chosen = result => result.stops.map(stop => stop.brand.slug);

test('겹받침, 된소리와 합쳐진 모음의 조각을 순서대로 남긴다', () => {
  assert.deepEqual(decompose('A1 쀍!왜흙'), [
    { char: '쀍', parts: [...'ㅂㅂㅜㅓㅣㄹㄱ'] },
    { char: '왜', parts: [...'ㅇㅗㅏㅣ'] },
    { char: '흙', parts: [...'ㅎㅡㄹㄱ'] }
  ]);
  assert.deepEqual(decompose('예얘에애'.normalize('NFD')).map(l => l.parts.join('')),
    ['ㅇㅕㅣ', 'ㅇㅑㅣ', 'ㅇㅓㅣ', 'ㅇㅏㅣ']);
  assert.deepEqual(decompose('싫값앉꽂').map(l => l.parts.join('')),
    ['ㅅㅣㄹㅎ', 'ㄱㅏㅂㅅ', 'ㅇㅏㄴㅈ', 'ㄱㄱㅗㅈ']);
});

test('한글 11,172음절 전체가 기본 모양 24종으로 분해된다', () => {
  const chars = Array.from({ length: 11172 }, (_, i) => String.fromCharCode(0xac00 + i));
  const letters = decompose(chars.join(''));
  assert.deepEqual(letters.map(l => l.char), chars);
  assert.deepEqual(new Set(letters.flatMap(l => l.parts)), new Set('ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣ'));
  assert.ok(letters.every(l => l.parts.length >= 2 && l.parts.length <= 7));
});

test('중복 모양은 한 번만 찾고, 원본에 공백과 보조 평면 문자가 있어도 위치가 일치한다', () => {
  const brand = Object.freeze(sign('𐐀 A 까가'));
  const result = solve('깍까', Object.freeze([brand, sign('CAFE')]));
  assert.deepEqual(result.targets, ['ㄱ','ㅏ']);
  assert.equal(result.letters.flatMap(l => l.parts).length, 7);
  assert.equal(result.poolSize, 1);
  assert.deepEqual(result.stops, [{ brand, pieces: [
    { part: 'ㄱ', char: '까', index: 4 }, { part: 'ㅏ', char: '까', index: 4 }
  ] }]);
  assert.equal(result.possible, true);
});

test('지금 가장 많이 주는 간판을 고르는 방법보다 더 짧은 해를 찾는다', () => {
  const brands = [sign('가던'), sign('가도', 10), sign('너루', 11)];
  assert.deepEqual(chosen(solve('가너도루', brands)), ['가도','너루']);
  assert.deepEqual(chosen(solve('가너도루', [...brands, sign('가너도루', 90)])), ['가너도루']);
});

test('동률이면 순위 합, 순위와 slug 순으로 고르고 제외 조건을 반영한다', () => {
  const brands = [sign('가도', 4), sign('너루', 5), sign('가너', 3), sign('도루', 6, 'b'), sign('도루', 6, 'a')];
  assert.deepEqual(chosen(solve('가너도루', brands)), ['가너','a']);
  assert.deepEqual(chosen(solve('가너도루', brands, ['a'])), ['가너','b']);
  assert.deepEqual(chosen(solve('가너도루', brands, ['a','b'])), ['가도','너루']);
  assert.deepEqual(chosen(solve('가너도루', [...brands, sign('가도', 1, 'new')])), ['new','너루']);
});

test('일부만 모을 수 있거나 간판이 없거나 입력이 비었을 때를 구분한다', () => {
  const result = solve('마루', [sign('마'), sign('루'), sign('허'), sign('XYZ')], ['루']);
  assert.deepEqual(chosen(result), ['마']);
  assert.deepEqual(result.missing, ['ㄹ','ㅜ']);
  assert.equal(result.poolSize, 2);
  assert.equal(result.possible, false);
  assert.deepEqual(solve('마루', []).missing, [...'ㅁㅏㄹㅜ']);
  assert.equal(solve('!', [sign('마')]).possible, false);
  assert.deepEqual(solve(null, null).stops, []);
});

// 기댓값은 엔진의 비트 집합과 독립적으로 모든 간판 부분집합을 열거해 구한다.
function bruteForce(name, brands, excluded) {
  const parts = s => decompose(s).flatMap(l => l.parts);
  const targets = new Set(parts(name));
  const signs = brands.filter(b => !excluded.includes(b.slug))
    .sort((a, b) => a.rank - b.rank || (a.slug < b.slug ? -1 : 1));
  const pieces = signs.map(s => parts(s.name).filter(p => targets.has(p)));
  let best;
  for (let mask = 0; mask < 2 ** signs.length; mask++) {
    const covers = new Set(), selected = [];
    let cost = 0;
    signs.forEach((s, i) => {
      if (!(mask & (1 << i))) return;
      selected.push(s);
      cost += s.rank;
      pieces[i].forEach(part => covers.add(part));
    });
    const delta = best && (best.covers.size - covers.size || selected.length - best.selected.length || cost - best.cost);
    // 이 시험의 순위와 slug는 한 자리 정수 문자열이다.
    const key = selected.map(b => b.rank + b.slug).join('');
    if (!best || delta < 0 || (delta === 0 && key < best.key)) best = { selected, covers, cost, key };
  }
  return best;
}

test('고정 시드 400문제에서 전체 탐색과 같은 해를 내며 모든 모양이 정확히 한 번 배정된다', () => {
  let state = 117;
  const next = max => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor((state / 4294967296) * max);
  };
  const chars = '강너도루라민하은소혜린아우윤박이왜엄돌숲별꿈빛닭값꽃표씨';
  const word = () => Array.from({ length: 1 + next(4) }, () => chars[next(chars.length)]).join('');
  for (let i = 0; i < 400; i++) {
    const name = word();
    const brands = Array.from({ length: next(10) }, (_, j) => sign(word(), 1 + next(5), String(j)));
    const excluded = brands.filter(() => next(8) === 0).map(b => b.slug);
    const expected = bruteForce(name, brands, excluded);
    const actual = solve(name, brands, excluded);
    assert.deepEqual(chosen(actual), expected.selected.map(s => s.slug));
    assert.deepEqual(solve(name, brands.slice().reverse(), excluded), actual);
    assert.deepEqual(actual.missing, actual.targets.filter(p => !expected.covers.has(p)));
    const found = [];
    for (const { brand, pieces } of actual.stops) {
      assert.ok(pieces.length > 0);
      for (const { part, char, index } of pieces) {
        assert.equal(Array.from(brand.name)[index], char);
        assert.ok(decompose(char)[0].parts.includes(part));
        found.push(part);
      }
    }
    assert.equal(found.length, expected.covers.size);
    assert.deepEqual(new Set(found), expected.covers);
  }
});
