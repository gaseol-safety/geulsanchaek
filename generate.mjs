// Only the questions and fictional order templates are authored here.
// Every name and rank in an order comes from the supplied weekly snapshot.
const base = 'restaurant-brands-best-general';
const recipes = [
  ['bossam', '족발', base + '-5', '족발 빼고', '보쌈 빼고'],
  ['tteok', '떡볶이', base + '-4', '쌀떡 빼고 밀떡', '밀떡 빼고 쌀떡'],
  ['mala', '마라탕', base + '-6', '마라 말고 마늘', '마늘 말고 마라'],
  ['pizza', '피자', base + '-2', '피클 빼고 피망', '피망 빼고 피클'],
  ['chicken', '치킨', base, '닭다리 덜 달게', '닭날개 더 달게'],
  ['burger', '버거', base + '-3', '치즈 셋에 패티 넷', '패티 셋에 치즈 넷'],
  ['cutlet', '돈까스', 'pork-cutlet-restaurant-franchises', '소스 따로 싸고', '따로 싼 소스 빼고'],
];

const compact = name => name.replace(/\s/g, '');
const coda = char => (char.charCodeAt(0) - 0xac00) % 28 !== 0;
const finals = name => [...name].filter(coda).length;
const topic = name => name + (coda(name.at(-1)) ? '은' : '는');
const syllables = text => text.match(/[가-힣]/g)?.length ?? 0;
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const korean = e => /^[가-힣 ]+$/.test(e.name) && e.name.length <= 10;
const brand = ({ name, slug }) => ({ name, slug });

function tail(a, b) {
  let n = 0;
  while (n < a.length && n < b.length && a.at(-1-n) === b.at(-1-n)) n++;
  return a.slice(a.length - n);
}

// Prefer repeated endings and repeated starts. Shared sounds are harder
// to alternate when both names have similar length and many final consonants.
function sound(a, b) {
  let prefix = 0;
  while (prefix < a.length && a[prefix] === b[prefix]) prefix++;
  const overlap = [...new Set(a)].filter(c => b.includes(c)).length;
  const suffix = tail(a, b);
  const score = 14 * suffix.length + 6 * prefix + 3 * overlap
    + finals(a) + finals(b) + Math.min(a.length, b.length) - 2 * Math.abs(a.length - b.length);
  return { score, overlap, suffix };
}

// Use all mentions, including an annotated spelling, when checking that the
// pair never occurs together. Matching ignores spaces, parenthetic qualifiers
// and a movable category word. Never rewrite the name or slug in the proof.
function identity(name, label) {
  const s = compact(name.replace(/\([^()]*\)/g, '')).toLowerCase();
  if (s.length >= label.length + 2) {
    if (s.startsWith(label)) return s.slice(label.length);
    if (s.endsWith(label)) return s.slice(0, -label.length);
  }
  return s;
}

function catalog(row, label) {
  const models = new Map(row.models.map(m => [m.model_id ?? m.id, m.name]));
  const answers = new Map();
  const endpoints = new Set();
  for (const r of row.responses) {
    if (r.status !== 'ok') continue;
    const id = r.model_id ?? r.model?.id ?? r.id;
    if (!id) continue;
    if (!answers.has(id)) answers.set(id, { id, name: models.get(id) ?? id, items: new Map() });
    const items = answers.get(id).items;
    for (const e of r.entities ?? []) {
      if (!e.name || !e.slug || !Number.isInteger(e.rank) || e.rank < 1) continue;
      const key = identity(e.name, label);
      if (!key) continue;
      if (korean(e)) endpoints.add(key);
      const old = items.get(key);
      if (!old || (korean(e) && !korean(old)) || (korean(e) === korean(old) &&
          (e.rank < old.rank || (e.rank === old.rank && e.slug < old.slug)))) items.set(key, e);
    }
  }
  return { answers: [...answers.values()].sort((a,b) => compare(a.id,b.id)),
    keys: [...endpoints].sort() };
}

const proof = (model, e, via) => ({ name: model.name, rank: e.rank, via: via.rank });
const prefer = (a, b) => a.score - b.score || a.echo - b.echo ||
  b.cost - a.cost || compare(b.tie, a.tie);

function choose(row, recipe) {
  const [id, label, slug, first, second] = recipe;
  const { answers, keys } = catalog(row, label);
  const total = keys.length * (keys.length - 1) / 2;
  let pairs = 0, best;
  for (const [i, x] of keys.entries()) for (const y of keys.slice(i+1)) {
    const both = answers.filter(r => r.items.has(x) && r.items.has(y)).length;
    if (both) continue;
    let linked = false;
    for (const l of answers) for (const r of answers) {
      const a = l.items.get(x), b = r.items.get(y);
      if (!a || !b || !korean(a) || !korean(b) || l.id === r.id) continue;
      const u = compact(a.name), v = compact(b.name);
      const { score, overlap, suffix } = sound(u, v);
      for (const [key, c] of l.items) {
        const d = r.items.get(key);
        if (!d || c.slug !== d.slug || c.name !== d.name) continue;
        linked = true;
        if (!overlap) continue;
        // A matching end on the connecting sign makes the chain audible too.
        const w = compact(c.name);
        const echo = tail(u, w).length + tail(v, w).length;
        const cost = a.rank + b.rank + c.rank + d.rank;
        const tie = [x, y, key, l.id, r.id].join('/');
        if (best && prefer({score, echo, cost, tie}, best) <= 0) continue;
        const [one, two] = [
          { house:a, witness:proof(l,a,c) }, { house:b, witness:proof(r,b,d) },
        ].sort((p,q) => finals(compact(q.house.name)) - finals(compact(p.house.name))
          || compare(p.house.name,q.house.name));
        best = {score, echo, cost, tie, suffix, both, a:brand(one.house), b:brand(two.house),
          bridge:brand(c), left:one.witness, right:two.witness};
      }
    }
    if (linked) pairs++;
  }
  if (!best) return null;
  const {a, b, bridge, left, right, suffix, score, both} = best;
  const lines = [topic(a.name), first+',', topic(b.name), second+'.'];
  return {id, label, slug, text:row.text, week:row.week, lines, a, b, bridge, left, right,
    both, pairs, total, suffix, syllables:syllables(lines.join('')), score};
}

/** The input is a single week of GenRank question rows. */
export function cards(rows) {
  const bySlug = new Map(rows.map(row => [row.slug, row]));
  return recipes.flatMap(recipe => {
    const row = bySlug.get(recipe[2]);
    const card = row && choose(row, recipe);
    return card ? [card] : [];
  });
}
