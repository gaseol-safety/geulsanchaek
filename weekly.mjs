import { loadWeek } from './genrank.mjs';

// One shared row. It never contains a player's words, photos, or the API key.
export async function stored(db, seed) {
  const row=await db.prepare('SELECT body, checked_at, due_at, message FROM walk_edition WHERE id=1').first();
  if(row){
    const data=JSON.parse(row.body);
    if(data.week>=seed.week && data.brands?.length) return {
      data,checkedAt:row.checked_at,due:row.due_at,message:row.message
    };
  }
  return {data:seed,checkedAt:0,due:0,message:''};
}

export async function readWeekly({db,key,seed,request=fetch,clock=Date.now}) {
  const saved=await stored(db,seed);
  const now=clock();
  if(saved.due>now)return saved;
  // Upsert is atomic across simultaneous requests in different isolates.
  const lease=now+60000;
  const claim=await db.prepare(`INSERT INTO walk_edition(id,body,checked_at,due_at,message)
    VALUES (1, ?, 0, ?, '') ON CONFLICT(id) DO UPDATE SET due_at=excluded.due_at
    WHERE walk_edition.due_at<=?`).bind(JSON.stringify(seed),lease,now).run();
  if(!claim.meta.changes)return stored(db,seed);
  let data=saved.data, checkedAt=saved.checkedAt, message='', due;
  try {
    const result=await loadWeek({key,request,cache:data,categories:seed.categories,
      questions:seed.questions.map(({slug,label})=>({slug,label})), timeoutMs:6000});
    data=result.data;
    checkedAt=clock();
    due=checkedAt+3*60*60*1000;
  }catch(error){
    message=({EMPTY:'아직 새 간판이 없어요.',TIMEOUT:'새 간판을 받는 데 시간이 걸려요.',
      LIMIT:'실시간 조회 한도에 닿았어요.'}[error.code]||'새 자료를 확인하지 못했어요.')+
      ' 저장된 간판으로 놀 수 있어요.';
    due=clock()+1000*Math.max(900,Math.min(error.retryAfter||0,86400));
  }
  await db.prepare('UPDATE walk_edition SET body=?,checked_at=?,due_at=?,message=? WHERE id=1 AND due_at=?')
    .bind(JSON.stringify(data),checkedAt,due,message,lease).run();
  return {data,checkedAt,due,message};
}
