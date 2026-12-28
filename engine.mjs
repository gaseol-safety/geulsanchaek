// 너지? 공개 API 후보표의 대표값(picks)만 읽는다. hits나 동률 후보는 별도 표로 남긴다.
function detectiveRows(data) {
  const qs = data?.questions;
  if (data?.models?.length !== 6 || !Array.isArray(qs) || qs.length !== 4 ||
      !qs.every(q => Array.isArray(q?.options) && q.options.length > 0 &&
        Array.isArray(q.picks) && q.picks.length === 6)) {
    throw new TypeError('질문 넷과 모델 여섯의 선택이 필요합니다.');
  }
  const rows = Array.from({length: 6}, (_, model) => qs.map(q => q.picks[model]));
  for (const row of rows) checkAnswers(qs, row);
  return rows;
}

function checkAnswers(qs, answers) {
  if (!Array.isArray(answers) || answers.length !== 4 || !qs.every((q, j) =>
    Number.isInteger(answers[j]) && answers[j] >= 0 && answers[j] < q.options.length)) {
    throw new RangeError('각 질문의 선택지에서 답을 하나씩 골라 주세요.');
  }
}

const sameAnswers = (a, b) => a.reduce((n, v, i) => n + Number(v === b[i]), 0);

/** 질문 인덱스는 0부터. 동일한 최소 크기의 구분 방법을 빠짐없이 사전순으로 돌려준다. */
export function analyze(data, answers) {
  const rows = detectiveRows(data);
  checkAnswers(data.questions, answers);
  const matches = rows.map(row => sameAnswers(row, answers));
  const clones = matches.flatMap((n, i) => n === 4 ? [i] : []);
  const counts = answers.map((value, i) => rows.filter(row => row[i] === value).length);
  const minimum = [];
  // 한 모델이라도 네 답이 모두 같으면 이 질문들로는 구별할 수 없다.
  function visit(start, left, selected) {
    if (!left) {
      if (rows.every(row => selected.some(q => row[q] !== answers[q]))) minimum.push(selected);
      return;
    }
    for (let i = start; i <= 4 - left; i++) visit(i + 1, left - 1, [...selected, i]);
  }
  if (!clones.length) {
    for (let size = 1; size <= 4 && !minimum.length; size++) visit(0, size, []);
  }
  return {minimum, matches, clones, counts};
}

// 재생 가능한 게임용 난수. 원본 AI 자료나 전역 난수 상태를 변경하지 않는다.
function detectiveRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let n = Math.imul(state ^ (state >>> 15), state | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}

function arrangeRows(rows, answers, seed) {
  const rand = detectiveRandom(seed);
  const seats = rows.map((row, model) => ({model, answers: row.slice()}));
  seats.push({model: -1, answers: answers.slice()});
  for (let i = seats.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [seats[i], seats[j]] = [seats[j], seats[i]];
  }
  return seats;
}

/** 주차 자료와 네 답, 같은 정수 씨드로 언제나 같은 일곱 자리를 만든다. */
export function lineup(data, answers, seed) {
  const rows = detectiveRows(data);
  checkAnswers(data.questions, answers);
  if (!Number.isSafeInteger(seed)) throw new TypeError('게임 번호는 정수여야 합니다.');
  return arrangeRows(rows, answers, seed);
}

const seatIds = [0, 1, 2, 3, 4, 5, 6];
const pluralMask = mask => (mask & (mask - 1)) !== 0;
const koreanCount = ['영', '한', '두', '세', '네', '다섯', '여섯', '일곱'];

// 단서마다 일곱 후보 전원에게 같은 조건을 적용해 일치하는 자리를 기록한다.
// 후보가 한 명만 남거나 아무도 줄지 않는 단서는 애초에 내지 않는다.
function puzzleClues(qs, seats, extra, rand) {
  const me = seats.findIndex(s => s.model === -1);
  const rows = seats.map(s => s.answers);
  const label = i => '‘' + (qs[i].label || '질문 ' + (i + 1)) + '’';
  const votes = rows.map(row => row.map((v, i) => rows.filter(r => r[i] === v).length));
  const overlap = rows.map((row, i) => rows.flatMap((other, j) =>
    i === j ? [] : [sameAnswers(row, other)]));
  const byMask = new Map();
  function add(family, cost, text, test) {
    const matched = seatIds.filter(test);
    if (!matched.includes(me) || matched.length < 2 || matched.length === 7) return;
    const mask = matched.reduce((n, j) => n | (1 << j), 0);
    // 같은 후보를 남기는 단서 중에는 간결하고 표만 봐도 검산되는 문장을 선호한다.
    const price = cost + rand() * 2 + Math.abs(4 - matched.length) * 0.35;
    if (!byMask.has(mask) || byMask.get(mask).price > price) {
      byMask.set(mask, {mask, family, price, text, matched});
    }
  }
  function equal(family, cost, measure, phrase) {
    const n = measure(me);
    add(family, cost, phrase(n), i => measure(i) === n);
  }
  for (let a = 0; a < 4; a++) {
    equal('votes', 0, i => votes[i][a], n => n === 1
      ? `${label(a)}에서 내 답을 고른 건 나뿐이야.`
      : `${label(a)}에선 나까지 ${koreanCount[n]} 명이 같은 답을 골랐어.`);
    for (let b = a + 1; b < 4; b++) {
      equal('difference', 0.8, i => votes[i][a] - votes[i][b], n => n === 0
        ? `${label(a)}, ${label(b)}에서 내가 고른 두 답은 득표수가 같아.`
        : `내 답은 ${label(n > 0 ? a : b)}에서 ${label(n > 0 ? b : a)}보다 ${koreanCount[Math.abs(n)]} 표 더 받았어.`);
      const either = i => rows.filter(row =>
        (rows[i][a] === row[a]) !== (rows[i][b] === row[b])).length;
      equal('split', 1, either, n => n === 0
        ? `${label(a)}, ${label(b)} 중 하나만 나와 같은 후보는 없어.`
        : `${label(a)}, ${label(b)} 중 하나만 나와 같은 후보는 ${koreanCount[n]} 명이야.`);
      const both = i => rows.filter(row => row[a] === rows[i][a] && row[b] === rows[i][b]).length - 1;
      equal('together', 0.6, both, n => n === 0
        ? `${label(a)}, ${label(b)} 둘 다 나와 같은 다른 후보는 없어.`
        : `${label(a)}, ${label(b)} 둘 다 나와 같은 후보가 나 말고 ${koreanCount[n]} 명 더 있어.`);
    }
  }
  equal('solo', 0.4, i => votes[i].filter(n => n === 1).length, n => n === 0
    ? '네 답 중 나 혼자만 고른 답은 없어.'
    : `나 혼자만 고른 답이 딱 ${koreanCount[n]} 개야.`);
  equal('majority', 0.5, i => votes[i].filter(n => n >= 4).length, n => n === 0
    ? '내가 고른 답은 모두 세 표 이하야.'
    : `내가 고른 답 중 네 표 이상을 받은 건 ${koreanCount[n]} 개야.`);
  for (let k = 0; k <= 3; k++) {
    const what = k ? `나와 딱 ${koreanCount[k]} 개만 겹치는` : '나와 답이 하나도 안 겹치는';
    equal('overlap', 0.8, i => overlap[i].filter(n => n === k).length, n => n === 0
      ? `${what} 후보는 없어.` : `${what} 후보는 ${koreanCount[n]} 명이야.`);
  }
  if (extra) {
    // 후보의 답이 너무 비슷할 때는 고정된 1~7번 자리도 증거로 쓴다.
    for (const direction of [-1, 1]) {
      const neighbor = me + direction;
      if (neighbor < 0 || neighbor > 6) continue;
      for (let j = 0; j < 4; j++) {
        const same = rows[me][j] === rows[neighbor][j];
        add('neighbor', 3, `${label(j)}에서 바로 ${direction < 0 ? '앞' : '뒤'} 번호 후보와 답이 ${same ? '같아' : '달라'}.`,
          i => !!rows[i + direction] && (rows[i][j] === rows[i + direction][j]) === same);
      }
    }
    add('order', 5, '내 번호는 3번 이하야.', i => i < 3);
    add('order', 5, '나는 3번, 4번, 5번 중 하나야.', i => i >= 2 && i <= 4);
    add('order', 5, '내 번호는 5번 이상이야.', i => i >= 4);
    add('step', 5, '내 번호는 짝수야.', i => i % 2 === 1);
    add('step', 5, '나는 1번, 4번, 7번 중 하나야.', i => i % 3 === 0);
    add('step', 5, '내 번호는 홀수야.', i => i % 2 === 0);
  }
  return [...byMask.values()];
}

// 모든 단서를 쓸 때만 한 자리가 남아야 한다. 세 단서 문제는 어느 둘로도 풀리지 않는다.
function jointClues(pool, size, rand) {
  let best, least = Infinity;
  function offer(a, b, c) {
    const group = c ? [a, b, c] : [a, b];
    const variety = new Set(group.map(h => h.family)).size;
    const cost = group.reduce((sum, h) => sum + h.price, 0) + (size - variety) * 1.5 + rand();
    if (cost < least) { least = cost; best = group; }
  }
  for (let i = 0; i < pool.length; i++) {
    const a = pool[i];
    for (let j = i + 1; j < pool.length; j++) {
      const b = pool[j], ab = a.mask & b.mask;
      if (size === 2) {
        if (!pluralMask(ab)) offer(a, b);
      } else if (pluralMask(ab)) {
        for (let k = j + 1; k < pool.length; k++) {
          const c = pool[k];
          if (!pluralMask(ab & c.mask) && pluralMask(a.mask & c.mask) && pluralMask(b.mask & c.mask)) {
            offer(a, b, c);
          }
        }
      }
    }
  }
  if (best) return best.map(({text, matched}) => ({text, matched}));
}

// 4개 질문의 관측된 대표값 조합을 순회한다. 6명 모두와 다른 답 묶음을 우선한다.
// 대표값만으로 새 조합이 없다면 그 질문의 나머지 선택지도 허용한다.
function syntheticChoices(qs, rows, rand) {
  for (const observed of [true, false]) {
    const cols = qs.map(q => observed ? [...new Set(q.picks)] : q.options.map((_, i) => i));
    for (const col of cols) {
      for (let i = col.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [col[i], col[j]] = [col[j], col[i]];
      }
    }
    const n = cols.reduce((p, c) => p * c.length, 1);
    const start = Math.floor(rand() * n), options = [];
    for (let i = 0; i < n && options.length < 12; i++) {
      let pos = (start + i) % n;
      const answers = cols.map(col => {
        const v = col[pos % col.length];
        pos = Math.floor(pos / col.length);
        return v;
      });
      if (rows.every(row => sameAnswers(row, answers) < 4)) options.push(answers);
    }
    if (options.length) return options;
  }
  return [rows[0].slice()];
}

/** day는 호출자가 한국 시각으로 결정한 YYYY-MM-DD. round는 0부터 시작한다. */
export function daily(data, day, round = 0) {
  const rows = detectiveRows(data);
  const epoch = Date.parse(day + 'T00:00:00Z');
  if (!Number.isFinite(epoch) || new Date(epoch).toISOString().slice(0, 10) !== day ||
      !Number.isSafeInteger(round) || round < 0) {
    throw new RangeError('한국 날짜와 0 이상의 정수 판 번호를 확인해 주세요.');
  }
  let entropy = 17;
  for (const c of data.week + '|' + day + '|' + round) {
    entropy = (Math.imul(entropy, 31) + c.charCodeAt(0)) >>> 0;
  }
  const rand = detectiveRandom(entropy);
  const seed = 1 + Math.floor(rand() * 0x3fffffff);
  const size = (epoch / 86400000 + round) % 2 === 0 ? 2 : 3;
  const choices = syntheticChoices(data.questions, rows, rand);
  let alternate;
  for (const answers of choices) {
    const seats = arrangeRows(rows, answers, seed);
    const pool = puzzleClues(data.questions, seats, false, rand);
    const clues = jointClues(pool, size, rand);
    if (clues) return {answers, seed, clues};
    if (!alternate) {
      const other = jointClues(pool, 5 - size, rand);
      if (other) alternate = {answers, seed, clues: other};
    }
  }
  if (alternate) return alternate;
  const answers = choices[0];
  const seats = arrangeRows(rows, answers, seed);
  const pool = puzzleClues(data.questions, seats, true, rand);
  const clues = jointClues(pool, 2, rand) || jointClues(pool, 3, rand);
  return {answers, seed, clues};
}
