import {cards} from './generate.mjs';
const root = 'https://www.genrank.com/api/v2';
const topics=['restaurant-brands-best-general','restaurant-brands-best-general-2','restaurant-brands-best-general-3','restaurant-brands-best-general-4','restaurant-brands-best-general-5','restaurant-brands-best-general-6','pork-cutlet-restaurant-franchises'];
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

export function makeEdition(raw,week){
 if(!isWeek(week)||raw?.missing?.length||raw?.unchanged?.length||!Array.isArray(raw.results))bad();
 const rows=topics.map(slug=>{
  const v=raw.results.find(r=>r.question?.slug===slug);
  if(!v||v.week_start!==week||v.question.status!=='active'||v.question.region_id||
    !validText(v.question.text)||v.models?.length!==6||v.responses?.length!==6)bad();
  if(v.models.some(m=>!validText(m?.model_id)||!validText(m?.name))||
    new Set(v.models.map(m=>m.model_id)).size!==6||new Set(v.models.map(m=>m.name)).size!==6)bad();
  const models=v.models.map(({model_id:id,name})=>({id,name}));
  const responses=models.map(({id})=>{
    const r=v.responses.find(o=>o.model_id===id);
    if(r?.status!=='ok'||!Array.isArray(r.entities)||(r.week_start&&r.week_start!==week))bad();
    const entities=r.entities.map(({name,slug,rank})=>{
      if(!validText(name)||!validText(slug)||!Number.isInteger(rank)||rank<1)bad();
      return {name,slug,rank};
    });
    return {id,status:r.status,entities};
  });
  return {slug,text:v.question.text,week,models,responses};
 });
 const items=cards(rows);
 if(!items.length)bad('EMPTY');
 return {week,items};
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
  const raw = await get('/questions/results', { slugs: topics.join(',') }, key, request);
  const edition = makeEdition(raw, week);
  if (key.length > 6 && JSON.stringify(edition).includes(key)) bad('FORMAT');
  return edition;
}




