// Server only. https://www.genrank.com/data/api
const root = 'https://www.genrank.com/api/v2';
import places from './places.json' with {type:'json'};
const topics=['travel-attractions-best-general-3','travel-attractions-best-general-4'];
const allowed=new Set([...places.targets,...places.spots].flatMap(z=>z.slugs));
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
 const questions=topics.map(slug=>{
   const row=raw.results.find(r=>r.question?.slug===slug);
   if(!row||row.week_start!==week||row.question.status!=='active'||row.question.region_id||
     !validText(row.question.text)||row.models?.length!==6||row.responses?.length!==6)bad();
   if(row.models.some(m=>!validText(m?.model_id))||new Set(row.models.map(m=>m.model_id)).size!==6)bad();
   const models=row.models.map(({model_id,name})=>{
     const r=row.responses.find(o=>o.model_id===model_id);
     if(!validText(name)||r?.status!=='ok'||!Array.isArray(r.entities)||(r.week_start&&r.week_start!==week))bad();
     const found=[];
     for(const e of r.entities){
       if(!validText(e?.name)||!validText(e.slug)||!Number.isInteger(e.rank)||e.rank<1)bad();
       if(allowed.has(e.slug)&&!found.some(z=>z.slug===e.slug))found.push({name:e.name,slug:e.slug,rank:e.rank});
     }
     return {name,found,total:r.entities.length};
   });
   if(new Set(models.map(z=>z.name)).size!==6)bad();
   return {slug,text:row.question.text,models};
 });
 return {week,questions};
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


