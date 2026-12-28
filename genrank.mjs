// Server only. https://www.genrank.com/data/api
const root = 'https://www.genrank.com/api/v2';
const food = 'services-restaurant-brands';
const topics = [
  ['restaurant-brands-best-general', '치킨', food, '외식 프랜차이즈'],
  ['restaurant-brands-best-general-3', '햄버거', food, '외식 프랜차이즈'],
  ['restaurant-brands-best-general-2', '피자', food, '외식 프랜차이즈'],
  ['cafes-best-general-2', '커피', 'places-cafes', '카페 및 베이커리'],
].map(([slug, label, category, categoryName]) => ({ slug, label, category, categoryName }));
const validText = v => typeof v === 'string' && !!v.trim();
const compare = (a,b) => a < b ? -1 : a > b ? 1 : 0;
const bad = (code = 'INCOMPLETE', retryAfter = 0) => {
  throw Object.assign(new Error(code), { code, retryAfter });
};
export function isWeek(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return date.getUTCDay() === 0 && date.toISOString().slice(0, 10) === value;
}

function round(row, topic, models, week) {
  if (row?.question?.slug !== topic.slug || !validText(row.question.text) ||
      row.week_start !== week || row.question.status === 'retired' || row.question.region_id ||
      !Array.isArray(row.models) || row.models.length !== 6 ||
      !Array.isArray(row.responses) || row.responses.length !== 6) bad();
  const pool = new Map(), representatives = [], ties = [], ranks = [];
  for (const {id, name} of models) {
    if (!row.models.some(m => m.model_id === id && m.name === name)) bad();
    const response = row.responses.find(r => r.model_id === id);
    if (response?.status !== 'ok' || !Array.isArray(response.entities) || !response.entities.length ||
        (response.week_start != null && response.week_start !== week)) bad();
    const mentioned = new Set();
    let lowest = Infinity;
    for (const e of response.entities) {
      if (!validText(e?.slug) || !validText(e.name) || !Number.isSafeInteger(e.rank) || e.rank < 1) bad();
      lowest = Math.min(lowest, e.rank);
      if (mentioned.has(e.slug)) continue;
      mentioned.add(e.slug);
      if (!pool.has(e.slug)) pool.set(e.slug, { name: e.name, slug: e.slug, hits: 0, first: 0 });
      pool.get(e.slug).hits++;
    }
    // Preserve the API's order among tied entities, even if a later field is tied for first.
    const best = response.entities.filter(e => e.rank === lowest);
    const choice = best[0].slug;
    pool.get(choice).first++;
    representatives.push(choice);
    ranks.push(lowest);
    ties.push([...new Set(best.filter(e => e.slug !== choice).map(e => e.name))]);
  }
  const chosen = [...new Set(representatives)];
  if (chosen.length < 2) bad('UNDIVIDED', 10800);
  const popular = [...pool.values()].filter(e => !e.first)
    .sort((a,b) => b.hits - a.hits || compare(a.slug, b.slug));
  const options = chosen.map(slug => pool.get(slug)).concat(popular.slice(0, Math.max(0, Math.min(2, 5-chosen.length))));
  const picks = representatives.map(slug => chosen.indexOf(slug));
  return { ...topic, text: row.question.text, picks, options, ties, ranks };
}

/** Reduce the four national questions to data needed to play and check the evidence. */
export function makeEdition(data, week) {
  if (!isWeek(week) || data?.missing?.length || data?.unchanged?.length ||
      !Array.isArray(data?.results) || data.results.length !== topics.length) bad();
  const first = data.results[0];
  if (!Array.isArray(first?.models) || first.models.length !== 6) bad();
  const models = first.models.map(m => ({ id:m.model_id, name:m.name })).sort((a,b) => compare(a.id,b.id));
  if (models.some(m => !validText(m.id) || !validText(m.name)) || new Set(models.map(m => m.id)).size !== 6) bad();
  const questions = topics.map(t => round(data.results.find(r => r.question?.slug === t.slug), t, models, week));
  const profiles = models.map((_, i) => questions.map(q => q.picks[i]).join('-'));
  if (new Set(profiles).size !== 6) bad('DUPLICATE', 10800);
  return { week, models, questions };
}

async function get(path, params, key, request) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8500);
  try {
    const query = new URLSearchParams({ language: 'ko', ...params });
    let res;
    try {
      res = await request(root + path + '?' + query, {
        method: 'GET', redirect: 'error', signal: controller.signal,
        headers: { Authorization: 'Bearer ' + key, Accept: 'application/json' },
      });
    } catch { bad(controller.signal.aborted ? 'TIMEOUT' : 'NETWORK'); }
    if (!res.ok || res.headers.has('X-GenRank-Stale')) {
      const retry = Number(res.headers.get('Retry-After'));
      bad(res.status === 429 ? 'LIMIT' : 'HTTP', Number.isSafeInteger(retry) && retry > 0 ? retry : 0);
    }
    try { return await res.json(); }
    catch { bad(controller.signal.aborted ? 'TIMEOUT' : 'FORMAT'); }
  } finally { clearTimeout(timer); }
}

export async function loadWeek({ key, seed, request = fetch }) {
  if (!validText(key) || /\s/.test(key)) bad('KEY');
  const { runs } = await get('/runs', { scope: 'national', weeks: 4 }, key, request);
  if (!Array.isArray(runs)) bad();
  const week = runs.filter(r => r?.status === 'completed' && (r.scope == null || r.scope === 'national')
    && (r.language == null || r.language === 'ko') && isWeek(r.week_start)).map(r => r.week_start).sort().at(-1);
  if (!week || (seed && week < seed.week)) bad('STALE');
  if (seed?.week === week) return seed;
  // The bulk endpoint returns the latest edition. Reject a rollover between the two requests.
  const raw = await get('/questions/results', { slugs: topics.map(t => t.slug).join(',') }, key, request);
  const edition = makeEdition(raw, week);
  if (key.length > 6 && JSON.stringify(edition).includes(key)) bad('FORMAT');
  return edition;
}
