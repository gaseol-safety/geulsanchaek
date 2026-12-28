// node measure.mjs — 저장한 측정 주의 이름만 읽는다. 네트워크나 API 키는 필요 없다.
import { readFileSync } from 'node:fs';
import { decompose, solve } from './engine.mjs';
import { scopeOf, stats } from './view.mjs';

const data = JSON.parse(readFileSync(new URL('./edition.json', import.meta.url), 'utf8'));
const all = scopeOf(data, '');
const letters = [...'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣ'];
const mask = word => decompose(word).flatMap(s => s.parts)
  .reduce((m, part) => m | (1 << letters.indexOf(part)), 0);
const covers = (set, target) => (set & target) === target;
const number = n => n.toLocaleString('ko-KR');

// 같은 자모는 다시 쓸 수 있다. 두 간판의 순서를 바꾼 쌍은 한 번만 센다.
function combinations(pool) {
  const singles = pool.map(b => mask(b.name)), pairs = [];
  for (let i = 0; i < singles.length; i++) {
    for (let j = i + 1; j < singles.length; j++) pairs.push(singles[i] | singles[j]);
  }
  return { singles, pairs };
}

function census(label, pool) {
  const { singles, pairs } = combinations(pool);
  const union = singles.reduce((a, b) => a | b, 0);
  const absent = letters.filter((_, i) => !(union & (1 << i)));
  const totals = new Map(), rare = [];
  let missing = 0;
  for (let cp = 0xac00; cp <= 0xd7a3; cp++) {
    const char = String.fromCodePoint(cp), target = mask(char);
    if (!covers(union, target)) { missing++; continue; }
    // 1개와 2개로 완성 가능한지 전수 대조하고, 남은 음절은 앱의 최소 조합을 구한다.
    const n = singles.some(s => covers(s, target)) ? 1
      : pairs.some(s => covers(s, target)) ? 2 : solve(char, pool).stops.length;
    totals.set(n, (totals.get(n) ?? 0) + 1);
    if (n >= 3) rare.push(char);
  }
  const counts = [...totals].sort(([a], [b]) => a - b)
    .map(([n, qty]) => n + '개 ' + number(qty) + '자').join(' / ');
  console.log(label + ' 후보 ' + pool.length + '개 · 없는 모양 ' + (absent.join(' ') || '없음') +
    ' · 미완성 ' + number(missing) + '자 · 최소 간판 수별 ' + counts);
  if (pool === all && rare.length) console.log('간판이 3개 이상 필요한 음절 ' + number(rare.length) + '자 · ' + rare.join(' '));
}

function explain(word, label, pool, question) {
  const plan = solve(word, pool);
  const result = plan.possible ? '최소 ' + plan.stops.length + '개' : '부족한 모양 ' + plan.missing.join(' ');
  console.log(label + ' 후보 ' + pool.length + '개 · ' + result);
  for (const { brand, pieces } of plan.stops) {
    const hits = question ? ' · 유효 답변 ' + question.answers + '건 중 ' + question.hits[brand.slug] + '건' : '';
    const found = pieces.map(p => p.char + '→' + p.part).join(' / ');
    const category = data.categories.find(c => c.key === brand.category).name;
    console.log('  ' + brand.name + ' (' + category + ' AI 추천 ' + brand.rank + '위)' + hits + ' · ' + found);
  }
}

console.log('데이터 출처 GenRank.com · 측정 주 ' + data.week + ' · 한글 이름 후보 ' + all.length + '개');
console.log('한 번 찾은 자모 모양을 재사용합니다. 실제 점포의 위치, 간판 표기와 차이가 있습니다.');
console.log('\n1. 현대 한글 11,172음절을 한 자씩 검사');
for (const c of data.categories) census(c.name, scopeOf(data, c.key));
census('전체', all);

console.log('\n2. 다람쥐 · ' + solve('다람쥐', all).targets.join(' '));
const target = mask('다람쥐'), { singles, pairs } = combinations(all);
const singleCount = singles.filter(s => covers(s, target)).length;
const pairCount = pairs.filter(s => covers(s, target)).length;
console.log('한 간판으로 완성 ' + singleCount + '개 · 서로 다른 두 간판 ' + number(pairs.length) +
  '쌍 중 ' + number(pairCount) + '쌍 가능 (' + (100 * pairCount / pairs.length).toFixed(2) + '%)');
explain('다람쥐', '전체', all);

console.log('\n3. 새해 · ' + decompose('새해').map(l => l.char + '→' + l.parts.join(' ')).join(' / '));
for (const q of data.questions) {
  console.log('  https://www.genrank.com/ko-kr/q/' + encodeURIComponent(q.slug));
  explain('새해', q.label, scopeOf(data, q.slug), q);
}

console.log('\n4. 공룡 · ' + solve('공룡', all).targets.join(' '));
const yo = stats(all, 'ㅛ');
console.log('ㅛ가 있는 이름 ' + yo.length + '개 · ' + yo.map(b => b.name).join(', '));
for (const c of data.categories) explain('공룡', c.name, scopeOf(data, c.key));
explain('공룡', '전체', all);
