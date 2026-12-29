import {getId, shots} from './plan.mjs';
import {archive} from './weekly.mjs';
import {isWeek} from './genrank.mjs';

const lifetime = 30 * 86_400_000;
const limit = 512;
const fail = (status, message) => { throw Object.assign(new Error(message), {status}); };
const validId = id => typeof id === 'string' && /^[a-f0-9]{32}$/.test(id);
const exact = (value, keys) => !!value && typeof value === 'object' && !Array.isArray(value)
  && Object.keys(value).length === keys.length && keys.every(k => Object.hasOwn(value,k));

async function readPost(req) {
  const type = req.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (req.headers.get('origin') !== new URL(req.url).origin || type !== 'application/json')
    fail(403, '달을 걸다 페이지에서 다시 시도해 주세요.');
  if (Number(req.headers.get('content-length')) > limit) fail(413, '초대 내용이 너무 깁니다.');
  const reader = req.body?.getReader();
  if (!reader) fail(400, '초대 내용이 비어 있습니다.');
  const bytes = new Uint8Array(limit);
  let n = 0;
  while (true) {
    const {done,value} = await reader.read();
    if (done) break;
    if (n + value.length > limit) {
      await reader.cancel().catch(()=>{});
      fail(413, '초대 내용이 너무 깁니다.');
    }
    bytes.set(value,n);
    n += value.length;
  }
  try {
    return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,n)));
  } catch {
    fail(400, '초대 형식을 확인해 주세요.');
  }
}

// Keep the original order even after a date passes. A reply indexes that order.
async function lookup(db,id,now) {
  if (!validId(id)) fail(404, '초대 링크를 확인해 주세요.');
  const row = await db.prepare('SELECT id,week,choices,note,reply,expires FROM moon_invites WHERE id=?')
    .bind(id).first();
  if (!row) fail(404, '초대를 찾을 수 없어요. 링크를 다시 확인해 주세요.');
  if (row.expires <= now) fail(410, '30일이 지나 초대가 끝났어요. 새 초대를 만들어 주세요.');
  return {...row,choices:JSON.parse(row.choices)};
}

async function available(db,seed,week,choices,now) {
  const edition = await archive(db,seed,week);
  if (!edition) fail(404, '이 측정 주의 기록을 찾을 수 없어요.');
  // The id rounds to a second. Use the actual observation time for boundary checks.
  return choices.map(({q,shot}) =>
    shots(edition.questions[q],shot[0],now/1000).some(event => getId(event) === shot));
}

async function create(db,seed,{week,choices,note},now) {
  if (!isWeek(week) || ![0,1,2,3].includes(note) ||
      !Array.isArray(choices) || ![1,2].includes(choices.length) ||
      choices.some(c => !exact(c,['q','shot']) || ![0,1].includes(c.q) || typeof c.shot !== 'string'))
    fail(400, '질문과 날짜 후보, 초대 문구를 다시 선택해 주세요.');
  if (new Set(choices.map(c=>c.shot)).size !== choices.length)
    fail(400, '두 번째 후보는 다른 날짜나 장소로 골라 주세요.');
  if (!(await available(db,seed,week,choices,now)).every(Boolean))
    fail(400, '선택한 질문에서 앞으로 365일 안에 만날 수 있는 후보를 골라 주세요.');
  const id = crypto.randomUUID().replaceAll('-','');
  const expires = now + lifetime;
  await db.prepare('DELETE FROM moon_invites WHERE expires<=?').bind(now).run();
  await db.prepare('INSERT INTO moon_invites(id,week,choices,note,expires) VALUES (?,?,?,?,?)')
    .bind(id,week,JSON.stringify(choices),note,expires).run();
  return {id,week,choices,note,reply:null,expires};
}

function existing(invite,reply) {
  if (invite.reply !== reply) fail(409, '이미 답장이 도착했어요. 처음 보낸 답장을 확인해 주세요.');
  return invite;
}

async function respond(db,seed,{id,reply},now) {
  if (!validId(id) || ![-1,0,1].includes(reply)) fail(400, '초대 링크와 답장을 확인해 주세요.');
  const invite = await lookup(db,id,now);
  if (reply >= invite.choices.length) fail(400, '초대에 있는 날짜를 골라 주세요.');
  if (invite.reply !== null) return existing(invite,reply);
  const live = await available(db,seed,invite.week,invite.choices,now);
  if (!live.some(Boolean)) fail(410, '제안한 시각이 모두 지났어요. 새 초대를 만들어 주세요.');
  if (reply !== -1 && !live[reply]) fail(410, '이미 지난 시각이에요. 다른 날짜를 골라 주세요.');
  // Only the first writer can change NULL. A concurrent retry sees that winner.
  const result = await db.prepare('UPDATE moon_invites SET reply=? WHERE id=? AND reply IS NULL AND expires>?')
    .bind(reply,id,now).run();
  if (result.meta.changes) return {...invite,reply};
  return existing(await lookup(db,id,now),reply);
}

async function withDatabase(db,fn) {
  if (!db) fail(503, '지금은 초대장을 열 수 없어요. 잠시 뒤 다시 시도해 주세요.');
  try { return await fn(); }
  catch (err) {
    if (err?.status) throw err;
    fail(503, '초대를 처리하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
  }
}

export async function getInvite(db,id,now=Date.now()) {
  return withDatabase(db,()=>lookup(db,id,now));
}

export async function handleInvite(req,db,seed,now=Date.now()) {
  if (req.method === 'GET') return getInvite(db,new URL(req.url).searchParams.get('id'),now);
  if (req.method !== 'POST') fail(405, '요청 방식을 확인해 주세요.');
  const body = await readPost(req);
  if (exact(body,['week','choices','note'])) return withDatabase(db,()=>create(db,seed,body,now));
  if (exact(body,['id','reply'])) return withDatabase(db,()=>respond(db,seed,body,now));
  fail(400, '초대 내용이나 답장을 확인해 주세요.');
}
