import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { judge } from '../judge.mjs';

const {items} = JSON.parse(readFileSync(new URL('../edition.json',import.meta.url),'utf8'));
const order = ['장충동왕족발보쌈은', '족발 빼고,', '장수한방족발보쌈은', '보쌈 빼고.'];
const full = order.join(' ');
const clean = s => s.replace(/[^가-힣]/g,'');

test('all published orders accept arbitrary spacing, punctuation and canonical jamo', () => {
  assert.ok(items.length);
  for (const {id, lines} of items) {
    const expected = clean(lines.join(''));
    const input = lines.join('…\n').normalize('NFD');
    for (const text of [input, expected, '“' + [...expected].join('  ') + '”🎙️']) {
      const r = judge(lines, text);
      assert.deepEqual([r.ok, r.empty, r.stumble, r.edits, r.similarity], [true,false,0,0,1], id);
      assert.equal(r.heard, expected);
      assert.equal(r.expected, expected);
      assert.deepEqual(r.rows, lines.map(s => ({text:s, heard:clean(s), errors:[]})));
    }
  }
});

test('empty recognition is never a pass and each missing row gets a single error', () => {
  for (const text of ['', null, undefined, '  …\n“”!? 😶']) {
    const r = judge(order, text);
    assert.deepEqual([r.ok,r.empty,r.stumble,r.heard,r.edits,r.similarity], [false,true,1,'',26,0]);
    assert.ok(r.rows.every(row => row.heard === '' &&
      row.errors.length === 1 && row.errors[0].type === 'delete'));
  }
});

test('a skipped line does not absorb the beginning of the following line', () => {
  for (const {id,lines} of items) for (let i = 0; i < lines.length; ++i) {
    const r = judge(lines, lines.filter((_,j) => j !== i).join(' '));
    assert.equal(r.stumble, i+1, id);
    assert.equal(r.edits, clean(lines[i]).length);
    assert.equal(r.rows[i].heard, '');
    assert.equal(r.rows[i].errors.length, 1);
    assert.equal(r.rows[i].errors[0].type, 'delete');
    assert.ok(r.rows.every((row,j) => i === j || row.errors.length === 0));
  }
  const r = judge(order, order[0] + ' 족발');
  assert.equal(r.stumble, 2);
  assert.deepEqual(r.rows[1].errors, [{type:'delete',expected:'빼고',heard:'',at:3}]);
  assert.deepEqual(r.rows.slice(2).map(row => row.heard), ['','']);
});

test('near sounds and changed shop names stay incorrect, contiguous changes are grouped', () => {
  const near = judge(order, full.replace('장충동왕','장춘동황'));
  assert.equal(near.ok, false);
  assert.equal(near.edits, 2);
  assert.equal(near.similarity, 1-2/26);
  assert.deepEqual(near.rows[0].errors, [
    {type:'replace', expected:'충', heard:'춘', at:1},
    {type:'replace', expected:'왕', heard:'황', at:3},
  ]);
  const wrong = judge(order, full.replace('장수한방','장충동왕'));
  assert.equal(wrong.stumble, 3);
  assert.equal(wrong.edits, 3);
  assert.deepEqual(wrong.rows[2].errors,[{type:'replace',expected:'수한방',heard:'충동왕',at:1}]);
  assert.equal(judge(order,full.replace('족발 빼고','보쌈 빼고')).stumble, 2);
  assert.equal(judge(order,full.replace('보쌈 빼고','보쌈 말고')).stumble, 4);
});

test('extra words and repeated endings attach to the correct line', () => {
  const twice = judge(order, full.replace('빼고,','빼고 빼고,'));
  assert.equal(twice.stumble, 2);
  assert.deepEqual(twice.rows[1].errors,[{type:'insert',expected:'',heard:'빼고',at:5}]);
  const mid = judge(order, full.replace('장수', '장수 장수'));
  assert.deepEqual(mid.rows[2].errors, [{type:'insert',expected:'',heard:'장수',at:2}]);
  assert.equal(judge(order,'아 ' + full).stumble, 1);
  assert.equal(judge(order,full + ' OK').stumble, 4);
  assert.equal(judge(order,full.replace('장수','음 장수')).stumble, 3);
});

test('the numeric counter convention is narrow and brand text is never corrected by sound', () => {
  const lines = ['셰이크쉑은','치즈 셋에 패티 넷,','프랭크버거는','패티 셋에 치즈 넷.'];
  const digits = lines.join(' ').replaceAll('셋','３').replaceAll('넷','4');
  assert.ok(judge(lines,digits).ok);
  assert.equal(judge(lines,digits.replace('３','4')).stumble, 2);
  assert.equal(judge(lines,digits.replace('３','삼')).stumble, 2);
  assert.equal(judge(lines,digits.replace('셰이크쉑','쉐이크쉑')).stumble, 1);
  assert.ok(judge(['육십계치킨은','하나','둘','셋'], '60계 치킨은 하나 둘 셋').ok);
  assert.ok(judge(order,full.replace('장충동왕','ㅈㅏㅇ ㅊㅜㅇ ㄷㅗㅇ ㅇㅘㅇ')).ok);
  assert.equal(judge(order,full.replace('장충동왕','ㅈㅏㅇ ㅊㅜㄴ ㄷㅗㅇ ㅇㅘㅇ')).stumble, 1);
});

test('each single-syllable mutation has one edit and usable original-text offsets', () => {
  for (const {lines} of items) {
    const chars = clean(lines.join(''));
    for (let i = 0; i < chars.length; ++i) {
      for (const change of ['', '힣', '힣' + chars[i]]) {
        const input = chars.slice(0,i) + change + chars.slice(i+1);
        const result = judge(lines,input);
        assert.equal(result.edits, 1);
        assert.ok(!result.ok && result.stumble > 0);
        assert.equal(result.rows.map(row => row.heard).join(''), input);
        assert.equal(result.rows.flatMap(row => row.errors).length, 1);
        const row = result.rows[result.stumble-1];
        const [error] = row.errors;
        assert.equal(row.text.slice(error.at,error.at+error.expected.length),error.expected);
        const replay = row.text.slice(0,error.at) + error.heard + row.text.slice(error.at+error.expected.length);
        assert.equal(clean(replay),row.heard);
      }
    }
  }
});
