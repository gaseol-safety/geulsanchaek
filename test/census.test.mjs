import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze } from '../engine.mjs';
import { census } from '../insight.mjs';

const table = (picks, sizes) => ({
  models: Array.from({length:6}, (_,i) => ({id:'m'+i})),
  questions: picks.map((column,i) => ({
    picks:column, options:Array.from({length:sizes[i]}, (_,j) => ({name:String(j)})),
  })),
});

test('2026년 12월 27일 판의 네 질문을 각 다섯 선택지로 전수 검사한다', () => {
  // 이 주의 선택 번호만 남긴 회귀 검증용 표. 앱은 실행 중인 판을 인수로 받는다.
  const data = table([[0,1,1,2,0,3],[0,0,0,1,2,0],[0,1,1,2,2,3],[0,1,2,2,2,1]], [5,5,5,5]);
  const original = structuredClone(data);
  const result = census(data);
  assert.deepEqual(result, {
    total:625, bySize:[6,481,138,0,0], unique:[125,250,125,250], example:[0,0,0,1],
  });
  const explanation = analyze(data, result.example);
  assert.deepEqual(explanation.minimum, [[0,3],[2,3]]);
  assert.deepEqual(explanation.counts, [2,4,1,2]);
  assert.deepEqual(data, original);
});

test('다른 크기의 선택지와 네 질문 모두를 알아야 하는 모델 배치를 별도 부분집합 계산으로 확인한다', () => {
  const rows = [[1,0,0,0],[0,1,0,0],[0,0,1,0],[0,0,0,1],[1,1,1,0],[1,1,1,1]];
  const data = table([0,1,2,3].map(i => rows.map(row => row[i])), [2,3,4,5]);
  const bySize = [0,0,0,0,0], unique = [0,0,0,0];
  for (let a=0; a<2; a++) for (let b=0; b<3; b++) {
    for (let c=0; c<4; c++) for (let d=0; d<5; d++) {
      const answer = [a,b,c,d];
      let smallest = 5;
      for (let mask=1; mask<16; mask++) {
        const set = [0,1,2,3].filter(i => mask & (1<<i));
        if (rows.some(row => set.every(i => row[i] === answer[i]))) continue;
        smallest = Math.min(smallest, set.length);
        if (set.length === 1) unique[set[0]]++;
      }
      bySize[smallest === 5 ? 0 : smallest]++;
    }
  }
  assert.deepEqual(census(data), {total:120, bySize, unique, example:[0,0,0,0]});
  assert.ok(bySize[4] > 0);
});

test('여러 모델의 답이 모두 같을 때 그 조합은 한 번만 세고 적용할 예시는 비운다', () => {
  const data = table(Array.from({length:4}, () => [0,0,0,0,0,0]), [2,2,2,2]);
  assert.deepEqual(census(data), {total:16, bySize:[1,15,0,0,0], unique:[8,8,8,8], example:null});
  data.questions[0].options = [];
  assert.throws(() => census(data), RangeError);
});
