// 한글 간판에서 눈으로 찾을 수 있는 자음 14종과 모음 10종을 모은다.
// 이 놀이는 모양을 나누는 규칙을 쓰며, 실제 발음이나 획순을 추정하지 않는다.
const INITIAL = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const MEDIAL = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
const FINAL = ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ';
const PIECES = {
  ㄲ: 'ㄱㄱ', ㄸ: 'ㄷㄷ', ㅃ: 'ㅂㅂ', ㅆ: 'ㅅㅅ', ㅉ: 'ㅈㅈ',
  ㄳ: 'ㄱㅅ', ㄵ: 'ㄴㅈ', ㄶ: 'ㄴㅎ', ㄺ: 'ㄹㄱ', ㄻ: 'ㄹㅁ',
  ㄼ: 'ㄹㅂ', ㄽ: 'ㄹㅅ', ㄾ: 'ㄹㅌ', ㄿ: 'ㄹㅍ', ㅀ: 'ㄹㅎ', ㅄ: 'ㅂㅅ',
  ㅐ: 'ㅏㅣ', ㅒ: 'ㅑㅣ', ㅔ: 'ㅓㅣ', ㅖ: 'ㅕㅣ', ㅘ: 'ㅗㅏ',
  ㅙ: 'ㅗㅏㅣ', ㅚ: 'ㅗㅣ', ㅝ: 'ㅜㅓ', ㅞ: 'ㅜㅓㅣ', ㅟ: 'ㅜㅣ', ㅢ: 'ㅡㅣ'
};

function partsOf(char) {
  const code = char.codePointAt(0) - 0xac00;
  if (code < 0 || code >= 19 * 21 * 28) return null;
  const initial = INITIAL[Math.floor(code / 588)];
  const medial = MEDIAL[Math.floor(code / 28) % 21];
  const final = code % 28 ? FINAL[code % 28] : '';
  return [...(PIECES[initial] ?? initial), ...(PIECES[medial] ?? medial), ...(PIECES[final] ?? final)];
}

/** 한글 음절만 순서대로 반환한다. 같은 모양이 여러 번 나오면 자리도 그대로 남긴다. */
export function decompose(text) {
  const letters = [];
  for (const char of String(text ?? '').normalize('NFC')) {
    const parts = partsOf(char);
    if (parts) letters.push({ char, parts });
  }
  return letters;
}

function compareSigns(a, b) {
  if (a.rank !== b.rank) return a.rank - b.rank;
  const left = String(a.brand.slug), right = String(b.brand.slug);
  return left < right ? -1 : left > right ? 1 : 0;
}

function isBetter(a, b) {
  if (!b || a.signs.length !== b.signs.length) return !b || a.signs.length < b.signs.length;
  if (a.cost !== b.cost) return a.cost < b.cost;
  for (let i = 0; i < a.signs.length; i++) {
    const order = compareSigns(a.signs[i], b.signs[i]);
    if (order !== 0) return order < 0;
  }
  return false;
}

// 각 비트는 서로 다른 모양 하나다. 한글의 기본 모양은 최대 24종이므로
// 32비트 정수에 모두 들어간다. 찾을 수 있는 모양 전부가 덮일 때까지 푼다.
function minimumCover(available, candidates, bits) {
  const signs = [...candidates].sort(compareSigns);
  const groups = bits.filter(bit => available & bit)
    .map(bit => ({ bit, signs: signs.filter(s => s.mask & bit) }))
    .sort((a, b) => a.signs.length - b.signs.length);
  const memo = new Map([[0, { signs: [], cost: 0 }]]);
  function visit(needed) {
    if (memo.has(needed)) return memo.get(needed);
    // 남은 모양 중 가장 드문 것을 골라, 그 모양을 가진 모든 간판을 시도한다.
    // 어느 해에도 이 중 적어도 한 곳은 들어가므로 최솟값을 놓치지 않는다.
    const choices = groups.find(group => group.bit & needed).signs;
    const single = choices.find(s => (s.mask & needed) === needed);
    let best = single ? { signs: [single], cost: single.rank } : null;
    if (!single) {
      const tried = new Set();
      for (const sign of choices) {
        const rest = needed & ~sign.mask;
        // 같은 상태로 이어진다면 순위, 식별자 순으로 먼저 본 간판이 유리하다.
        if (tried.has(rest)) continue;
        tried.add(rest);
        const suffix = visit(rest);
        const plan = { signs: [sign, ...suffix.signs].sort(compareSigns), cost: sign.rank + suffix.cost };
        if (isBetter(plan, best)) best = plan;
      }
    }
    memo.set(needed, best);
    return best;
  }
  return visit(available).signs;
}

/**
 * brands는 서로 다른 slug와 name, rank를 가진 간판 목록이다.
 * 한 번 찾은 모양을 이름의 다른 자리에도 쓸 수 있다.
 * index는 기호와 공백도 포함한 Array.from(brand.name)의 위치다.
 */
export function solve(text, brands, excluded = []) {
  const letters = decompose(text);
  const targets = [...new Set(letters.flatMap(letter => letter.parts))];
  return { letters, ...solveParts(targets, brands, excluded) };
}

// 기존에 모은 자모는 제외하고 아직 필요한 모양만 다시 푼다.
export function solveParts(targets, brands, excluded = []) {
  const bits = new Map(targets.map((part, i) => [part, 1 << i]));
  const skipped = new Set(excluded);
  const byMask = new Map();
  let available = 0, poolSize = 0;
  for (const brand of brands ?? []) {
    if (!brand || skipped.has(brand.slug) || typeof brand.name !== 'string') continue;
    const refs = new Map();
    let mask = 0, hasHangul = false;
    Array.from(brand.name).forEach((char, index) => {
      const parts = partsOf(char);
      if (!parts) return;
      hasHangul = true;
      for (const part of parts) {
        if (!bits.has(part) || refs.has(part)) continue;
        refs.set(part, { part, char, index });
        mask |= bits.get(part);
      }
    });
    if (hasHangul) poolSize++;
    if (!mask) continue;
    available |= mask;
    const rank = Number.isSafeInteger(brand.rank) && brand.rank > 0 ? brand.rank : 1_000_000;
    const sign = { brand, refs, mask, rank };
    if (!byMask.has(mask) || compareSigns(sign, byMask.get(mask)) < 0) byMask.set(mask, sign);
  }
  const used = new Set();
  const stops = minimumCover(available, byMask.values(), [...bits.values()]).map(({ brand, refs }) => {
    const pieces = [...refs.values()].filter(({ part }) => !used.has(part));
    for (const { part } of pieces) used.add(part);
    return { brand, pieces };
  });
  const missing = targets.filter(part => !used.has(part));
  return { targets, stops, missing, poolSize, possible: targets.length > 0 && missing.length === 0 };
}
