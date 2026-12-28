// The recognizer supplies text, not phonetic evidence. Keep spelling strict.
const onset = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const vowel = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
const coda = ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ';
const digit = '영일이삼사오육칠팔구';
const native = ['영','하나','둘','셋','넷','다섯','여섯','일곱','여덟','아홉'];

function number(word, before) {
  // Only the explicit food-count construction licenses native numerals.
  // Never turn a transcribed Korean word (e.g. 삼) into a different word.
  if (word.length === 1 && /(?:치즈|패티)$/.test(before)) return native[+word];
  if (word === '0') return digit[0];
  if (word.length > 4 || word.startsWith('0')) return [...word].map(d => digit[d]).join('');
  return [...word].map((d,i) => {
    const unit = ['', '십', '백', '천'][word.length - i - 1];
    return d === '0' ? '' : (d === '1' && unit ? '' : digit[d]) + unit;
  }).join('');
}

// A token's start/end refer to the *original* JS string (UTF-16 indices).
// Accept both decomposed Unicode Hangul and separated keyboard jamo.
function tokens(text, row) {
  const raw = [];
  for (let pos = 0; pos < text.length;) {
    const start = pos;
    const ch = String.fromCodePoint(text.codePointAt(pos));
    pos += ch.length;
    if (!/[\p{L}\p{N}]/u.test(ch)) continue;
    const code = ch.codePointAt(0);
    const jamo = onset[code-0x1100] ?? vowel[code-0x1161] ?? coda[code-0x11a7];
    const value = jamo ?? (/[ㄱ-ㅣ]/u.test(ch) ? ch : ch.normalize('NFKC').toLowerCase());
    for (const char of value) raw.push({char,start,end:pos});
  }
  const result = [];
  for (let i = 0; i < raw.length; i++) {
    const {start, char} = raw[i];
    let value = char;
    if (/[0-9]/.test(char)) {
      while (raw[i+1]?.start === raw[i].end && /[0-9]/.test(raw[i+1].char)) {
        value += raw[++i].char;
      }
      value = number(value, result.slice(-2).map(t => t.char).join(''));
    } else {
      const l = onset.indexOf(char), v = vowel.indexOf(raw[i+1]?.char);
      if (l >= 0 && v >= 0) {
        i++;
        let t = coda.indexOf(raw[i+1]?.char);
        if (t > 0 && !vowel.includes(raw[i+2]?.char)) i++;
        else t = 0;
        value = String.fromCodePoint(0xac00 + (21*l + v)*28 + t);
      }
    }
    for (const c of value) result.push({char:c, row, start, end:raw[i].end});
  }
  return result;
}

// This cost breaks ties only. A syllable with a different final consonant
// still counts as a full edit, even when the two sounds are very close.
function mismatch(a, b) {
  const x = a.charCodeAt(0) - 0xac00, y = b.charCodeAt(0) - 0xac00;
  if (x < 0 || x >= 11172 || y < 0 || y >= 11172) return 3;
  return +(Math.floor(x/588) !== Math.floor(y/588))
    + +(Math.floor(x/28)%21 !== Math.floor(y/28)%21) + +(x%28 !== y%28);
}

const MATCH = 1, REPLACE = 2, DELETE = 3, INSERT = 4;

// Globally align all four lines. Compare paths lexicographically by edit
// distance, contiguous error runs, then jamo differences. Two states keep
// track of whether the previous token already began an error run.
function align(target, source) {
  const n = target.length, m = source.length, width = m+1;
  const path = new Uint8Array(2*(n+1)*width);
  const run = 3*(n+m+1), edit = run*run;
  let next = new Float64Array(2*width);
  for (let i = n; i >= 0; --i) {
    const here = new Float64Array(2*width);
    for (let j = m; j >= 0; --j) {
      if (i === n && j === m) continue;
      const k = 2*j, at = 2*i*width+k;
      const exact = i < n && j < m && target[i].char === source[j];
      let cost = Infinity, action = 0;
      if (i < n && j < m && !exact) {
        cost = next[k+3] + mismatch(target[i].char, source[j]);
        action = REPLACE;
      }
      if (i < n && next[k+1] < cost) { cost = next[k+1]; action = DELETE; }
      if (j < m && here[k+3] < cost) { cost = here[k+3]; action = INSERT; }
      for (let active = 0; active <= 1; ++active) {
        const error = cost + edit + (active ? 0 : run);
        const match = exact && next[k+2] <= error;
        here[k+active] = match ? next[k+2] : error;
        path[at+active] = match ? MATCH : action;
      }
    }
    next = here;
  }
  const steps = [];
  let i = 0, j = 0, active = 0;
  while (i < n || j < m) {
    const action = path[2*(i*width+j)+active];
    steps.push({action, i, j});
    if (action !== INSERT) i++;
    if (action !== DELETE) j++;
    active = +(action !== MATCH);
  }
  return steps;
}

const join = list => list.map(t => t.char).join('');

// At a line boundary, a repeated ending belongs to the line just read.
// Otherwise, an extra utterance belongs to the next line.
function insertionPoint(target, source, steps, k) {
  const {i,j} = steps[k];
  const before = target[i-1], after = target[i];
  if (!before && !after) return {row:0, start:0};
  if (!after) return {row:before.row, start:before.end};
  if (before && before.row !== after.row) {
    let count = 1;
    while (steps[k+count]?.action === INSERT) count++;
    if (count <= i && target[i-count].row === before.row &&
        join(target.slice(i-count,i)) === source.slice(j,j+count).join('')) {
      return {row:before.row, start:before.end};
    }
  }
  return after;
}

/** Compare a short order with an ASR transcript. No network or model state. */
export function judge(lines, transcript) {
  const rows = lines.map(text => ({text, heard:'', errors:[]}));
  const target = lines.flatMap((text,row) => tokens(text,row));
  const source = tokens(String(transcript ?? ''),0).map(t => t.char);
  const expected = join(target), heard = source.join('');
  const steps = align(target,source);
  let edits = 0, group, insertion;
  for (let k = 0; k < steps.length; ++k) {
    const {action, i, j} = steps[k];
    if (action === INSERT && steps[k-1]?.action !== INSERT) {
      insertion = insertionPoint(target,source,steps,k);
    }
    const token = action === INSERT ? insertion : target[i];
    const row = rows[token.row];
    const spoken = action === DELETE ? '' : source[j];
    if (row) row.heard += spoken;
    if (action === MATCH) { group = null; continue; }
    edits++;
    if (!row) continue;
    if (!group || group.row !== row) {
      const error = {type:'insert', expected:'', heard:'', at:token.start};
      row.errors.push(error);
      group = {row, error};
    }
    const e = group.error;
    if (action !== INSERT) e.expected = row.text.slice(e.at, token.end);
    e.heard += spoken;
    e.type = !e.expected ? 'insert' : !e.heard ? 'delete' : 'replace';
  }
  const empty = source.length === 0;
  const ok = !empty && edits === 0;
  const stumble = ok ? 0 : Math.max(1,rows.findIndex(r => r.errors.length)+1);
  const similarity = empty ? 0 : 1 - edits / Math.max(target.length,source.length);
  return {ok, empty, stumble, heard, expected, edits, similarity, rows};
}
