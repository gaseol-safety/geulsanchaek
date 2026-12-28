import test from 'node:test';
import assert from 'node:assert/strict';
import {analyze, lineup, daily} from '../engine.mjs';

// 공개 주와 같은 배열 구조의 작은 고정 시험 자료. 저장소 밖의 파일이나 네트워크가 필요 없다.
function edition(picks = [
  [0, 1, 1, 2, 0, 3],
  [0, 0, 0, 1, 2, 0],
  [0, 1, 1, 2, 2, 3],
  [0, 1, 2, 2, 2, 1]
], n = 5) {
  return {
    week: '2026-12-27',
    models: Array.from({length: 6}, (_, i) => ({id: '' + i, name: '모델' + i})),
    questions: picks.map((column, i) => ({
      label: ['치킨', '햄버거', '피자', '커피'][i], picks: column,
      options: Array.from({length: n}, (_, j) => ({name: '선택' + j, slug: 'item-' + j}))
    }))
  };
}
const indices = [0, 1, 2, 3];

test('네 질문의 625가지 선택마다 부분집합 15개를 독립적으로 대조한다', () => {
  const d = edition();
  const rows = d.models.map((_, i) => d.questions.map(q => q.picks[i]));
  for (let id = 0; id < 625; id++) {
    const answers = indices.map(i => Math.floor(id / 5 ** i) % 5);
    const result = analyze(d, answers);
    const valid = [];
    for (let mask = 1; mask <= 15; mask++) {
      const group = indices.filter(j => (1 << j) & mask);
      const key = group.map(j => answers[j]).join(',');
      if (!rows.some(row => group.map(j => row[j]).join(',') === key)) valid.push(group);
    }
    const n = Math.min(...valid.map(x => x.length));
    assert.deepEqual(result.minimum, valid.filter(x => x.length === n).sort());
    assert.deepEqual(result.matches, rows.map(r => indices.filter(j => r[j] === answers[j]).length));
    assert.deepEqual(result.counts, indices.map(j => rows.filter(r => r[j] === answers[j]).length));
    assert.deepEqual(result.clones, d.models.map((_, i) => i).filter(i => rows[i].join() === answers.join()));
  }
});

test('완전히 같으면 복수의 일치 모델을 보존하고, 네 질문 모두 필요한 경우도 푼다', () => {
  const same = edition(indices.map(() => [0, 0, 0, 0, 0, 0]), 1);
  assert.deepEqual(analyze(same, [0, 0, 0, 0]), {
    minimum: [], matches: [4, 4, 4, 4, 4, 4], clones: [0, 1, 2, 3, 4, 5], counts: [6, 6, 6, 6]
  });
  const all = edition(indices.map(i => Array.from({length: 6}, (_, j) => +(i === j || j >= 4))));
  assert.deepEqual(analyze(all, [0, 0, 0, 0]).minimum, [[0, 1, 2, 3]]);
});

test('같은 번호로 일곱 자리를 복구하고 원본과 정답을 바꾸지 않는다', () => {
  const d = edition();
  const saved = structuredClone(d);
  const answers = Object.freeze([4, 3, 2, 1]);
  const seats = lineup(d, answers, 9);
  assert.deepEqual(seats, lineup(d, answers, 9));
  assert.deepEqual(seats.map(s => s.model).sort(), [-1, 0, 1, 2, 3, 4, 5]);
  for (const seat of seats) {
    assert.deepEqual(seat.answers, seat.model === -1 ? answers : d.questions.map(q => q.picks[seat.model]));
    seat.answers[0] = -99;
  }
  assert.deepEqual(d, saved);
  assert.equal(answers[0], 4);
  assert.throws(() => analyze(d, [0, 1, 2]));
  assert.throws(() => analyze(d, [0, 1, -1, 3]));
  assert.throws(() => lineup(d, [0, 1, 2, 5], 1));
  assert.throws(() => daily(d, '2027-02-29'));
  assert.throws(() => daily(d, '2027-03-01', -1));
});

// 출력 문장의 숫자·비교 방향·자리를 읽어, matched와 독립적으로 각 후보의 참/거짓을 판단한다.
function readClue(text, i, rows, d) {
  const me = rows[i];
  const others = rows.filter((_, j) => j !== i);
  const votes = me.map((v, k) => 1 + others.filter(r => r[k] === v).length);
  const [a, b] = [...text.matchAll(/‘([^’]+)’/g)].map(m => d.questions.findIndex(q => q.label === m[1]));
  const count = word => ['영','한','두','세','네','다섯','여섯','일곱'].indexOf(word);
  const amount = (unit) => count(text.match(new RegExp('(한|두|세|네|다섯|여섯|일곱) '+unit))?.[1]);
  if (text.includes('바로 앞') || text.includes('바로 뒤')) {
    const adjacent = rows[i + (text.includes('앞') ? -1 : 1)];
    return !!adjacent && (me[a] === adjacent[a]) === text.endsWith('같아.');
  }
  if (text.includes('3번 이하')) return i <= 2;
  if (text.includes('5번 이상')) return i >= 4;
  if (text.includes('중 하나야')) return text.includes((i+1)+'번');
  if (text.includes('홀수')) return (i+1) % 2 === 1;
  if (text.includes('짝수')) return (i+1) % 2 === 0;
  if (text.includes('나뿐이야')) return votes[a] === 1;
  if (text.includes('나까지')) return votes[a] === amount('명');
  if (text.includes('득표수')) return votes[a] === votes[b];
  if (text.includes('더 받았어')) return votes[a] - votes[b] === amount('표');
  const n = text.endsWith('없어.') ? 0 : amount('명');
  if (text.includes('하나만 나와') || text.includes('둘 다 나와')) {
    const wanted = text.includes('하나만') ? 1 : 2;
    return others.filter(r => [a,b].filter(k => r[k] === me[k]).length === wanted).length === n;
  }
  if (text.includes('혼자만')) return votes.filter(v => v === 1).length === (text.includes('없어') ? 0 : amount('개'));
  if (text.includes('세 표 이하')) return Math.max(...votes) <= 3;
  if (text.includes('네 표 이상')) return votes.filter(v => v >= 4).length === amount('개');
  if (text.includes('겹치는')) {
    const k = text.includes('하나도') ? 0 : amount('개');
    return others.filter(r => r.filter((v,j) => v === me[j]).length === k).length === n;
  }
  assert.fail('해석하지 못한 단서 ' + text);
}

function checkPuzzle(d, day, round) {
  const p = daily(d, day, round);
  assert.ok(Number.isInteger(p.seed) && p.seed > 0 && p.seed < 2 ** 30);
  assert.ok([2,3].includes(p.clues.length));
  const seats = lineup(d, p.answers, p.seed);
  const positions = seats.map((_, i) => i);
  const rows = seats.map(s => s.answers);
  const target = seats.findIndex(s => s.model === -1);
  const remaining = clues => positions.filter(i => clues.every(c => c.matched.includes(i)));
  assert.deepEqual(remaining(p.clues), [target]);
  for (const clue of p.clues) {
    assert.ok(clue.matched.length >= 2 && clue.matched.length < 7);
    assert.ok(remaining(p.clues.filter(c => c !== clue)).length >= 2);
    assert.deepEqual(clue.matched, positions.filter(i => readClue(clue.text, i, rows, d)), clue.text);
  }
  return {target, p};
}

test('한 해의 일일 퍼즐을 문장부터 역산한다. 모든 단서가 있어야 정답이 한 명이다', () => {
  const d = edition();
  const seats = new Set(), sizes = new Set();
  for (let i = 0; i < 365; i++) {
    const day = new Date(Date.UTC(2027,0,i+1)).toISOString().slice(0,10);
    const {target, p} = checkPuzzle(d, day, 0);
    assert.ok(!p.clues.some(c => c.text.includes('번호')));
    assert.deepEqual(analyze(d, p.answers).clones, []);
    seats.add(target); sizes.add(p.clues.length);
  }
  assert.equal(seats.size,7);
  assert.equal(sizes.size,2);
  assert.deepEqual(daily(d,'2026-12-28'), daily(d,'2026-12-28',0));
  assert.notDeepEqual(daily(d,'2026-12-28',1), daily(d,'2026-12-28',0));
});

test('전원 동일, 단일 열 차이, 대표값 밖 선택지, 중복 행도 유일하게 풀린다', () => {
  const zeros = indices.map(() => [0, 0, 0, 0, 0, 0]);
  const identical = edition(zeros,1);
  const mixed = edition([...zeros.slice(0,3), [0,1,1,0,0,0]], 2);
  mixed.questions.slice(0,3).forEach(q => q.options.length = 1);
  const extra = edition(zeros,2);
  const seats = new Set();
  for (let round=0; round<128; round++) {
    seats.add(checkPuzzle(identical, '2026-12-28', round).target);
    checkPuzzle(mixed,'2026-12-28',round);
    const {p} = checkPuzzle(extra,'2026-12-28',round);
    assert.equal(analyze(extra,p.answers).clones.length,0);
  }
  assert.equal(seats.size,7);
});
