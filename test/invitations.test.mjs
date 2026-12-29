import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {handleInvite,getInvite} from '../invitations.mjs';
import {shots,spot,tower,getId} from '../plan.mjs';

const now=Date.parse('2026-12-28T00:00:00+09:00');
const day=86_400_000;
const origin='https://test.invalid';
const endpoint=origin+'/api/invite';
const question=(...places)=>({models:[{
  name:'가상 모델',found:places.map(p=>({slug:p.slugs[0]}))
}]});
const week='2026-12-27';
const seed={week,questions:[
  question(tower('l'),spot('t')),
  question(tower('l'),tower('n'),spot('f'),spot('t'))
]};
const first=shots(seed.questions[0],'l',now/1000)[0];
const second=shots(seed.questions[1],'l',now/1000).find(e=>e.s==='f');
const later=shots(seed.questions[1],'n',now/1000).find(e=>e.unix*1000>now+35*day);
const a={q:0,shot:getId(first)},b={q:1,shot:getId(second)},c={q:1,shot:getId(later)};
const invitation={week,choices:[a,b],note:0};

function memory(t){
  const sql=new DatabaseSync(':memory:');
  t.after(()=>sql.close());
  for(const name of ['0000_editions','0001_invites']){
    sql.exec(readFileSync(new URL('../drizzle/'+name+'.sql',import.meta.url),'utf8'));
  }
  return {prepare(query){
    const stmt=sql.prepare(query);
    let params=[];
    return {
      bind(...args){params=args;return this},
      async first(){return stmt.get(...params)??null},
      async run(){return {meta:stmt.run(...params)}}
    };
  }};
}
const post=(body,headers={})=>new Request(endpoint,{
  method:'POST',headers:{Origin:origin,'Content-Type':'application/json; charset=utf-8',...headers},
  body:typeof body==='string'?body:JSON.stringify(body)
});
const send=(db,body,at=now,edition=seed)=>handleInvite(post(body),db,edition,at);
const get=(db,id,at=now)=>handleInvite(new Request(endpoint+'?id='+id),db,seed,at);
const count=async db=>(await db.prepare('SELECT COUNT(*) AS n FROM moon_invites').first()).n;

test('초대는 링크 하나로 조회하고 순서·문구·30일 만료만 공유한다',async t=>{
  const db=memory(t);
  for(const note of [0,1,2,3]){
    const data={week,choices:note%2?[c]:[b,a],note};
    const result=await send(db,data);
    assert.match(result.id,/^[0-9a-f]{32}$/);
    assert.deepEqual(result,{id:result.id,...data,reply:null,expires:now+30*day});
    assert.deepEqual(await getInvite(db,result.id,now),result);
    assert.deepEqual(await get(db,result.id),result);
  }
  assert.equal(await count(db),4);
  const row=await db.prepare('SELECT * FROM moon_invites LIMIT 1').first();
  assert.deepEqual(Object.keys(row).sort(),['choices','expires','id','note','reply','week']);
  assert.deepEqual(JSON.parse(row.choices),[b,a]);
});

test('같은 사진은 다른 질문에서도 중복이며 해당 질문에 없는 사진은 거절한다',async t=>{
  const db=memory(t);
  const distant=shots(seed.questions[0],'l',(now+365*day)/1000)[0];
  assert.ok(shots(seed.questions[1],'l',now/1000).some(e=>getId(e)===a.shot));
  for(const choices of [
    [],null,[a,a],[a,b,c],[a,{...a,q:1}],[{...b,q:0}],[{...a,q:'0'}],[{...a,q:2}],
    [{...a,shot:null}],[{...a,shot:'nX-123'}],[{...a,shot:getId(distant)}],
    [null],[{...a,caption:'임의 문장'}]
  ])await assert.rejects(send(db,{...invitation,choices}),{status:400});
  for(const change of [{note:'0'},{note:4},{note:-1},{note:0.5},{note:null},{week:'2026-12-28'},
    {name:'별명'},{reply:0},{expires:1}]){
    await assert.rejects(send(db,{...invitation,...change}),{status:400});
  }
  await assert.rejects(send(db,{...invitation,week:'2026-12-20'}),{status:404});
  await assert.rejects(send(db,invitation,Math.ceil(first.unix*1000)),{status:400});
  assert.equal(await count(db),0);
});

test('동시 선택과 거절 중 첫 답장만 확정하고 같은 답장은 재시도할 수 있다',async t=>{
  const db=memory(t);
  const {id}=await send(db,invitation);
  const choices=[0,1,-1,0,1,-1];
  const attempts=await Promise.allSettled(choices.map(reply=>send(db,{id,reply})));
  const result=await get(db,id);
  assert.ok(choices.includes(result.reply));
  attempts.forEach((attempt,i)=>{
    if(choices[i]===result.reply)assert.deepEqual(attempt,{status:'fulfilled',value:result});
    else assert.equal(attempt.reason.status,409);
  });
  assert.equal(await count(db),1);
  assert.deepEqual(await send(db,{id,reply:result.reply}),result);
  assert.deepEqual(await get(db,id),result);
});

test('하나뿐인 선택지를 벗어난 답이나 자유 입력을 거절하고 정중한 거절을 기록한다',async t=>{
  const db=memory(t);
  const {id}=await send(db,{...invitation,choices:[a]});
  for(const reply of [1,2,-2,'0',0.1,null,false]){
    await assert.rejects(send(db,{id,reply}),{status:400});
  }
  await assert.rejects(send(db,{id,reply:0,comment:'임의 문장'}),{status:400});
  assert.equal((await get(db,id)).reply,null);
  const declined=await send(db,{id,reply:-1});
  assert.equal(declined.reply,-1);
  assert.deepEqual(await send(db,{id,reply:-1}),declined);
  await assert.rejects(send(db,{id,reply:0}),{status:409});
});

test('두 날짜 중 하나만 지난 경우 원래 번호를 유지하고 모두 지나면 다시 초대하도록 안내한다',async t=>{
  const db=memory(t);
  const afterFirst=Math.ceil(first.unix*1000),afterBoth=Math.ceil(second.unix*1000);
  const {id}=await send(db,invitation);
  await assert.rejects(send(db,{id,reply:0},afterFirst),{status:410});
  const fixed=await send(db,{id,reply:1},afterFirst);
  assert.deepEqual(fixed.choices,[a,b]);
  assert.equal(fixed.reply,1);
  assert.deepEqual(await send(db,{id,reply:1},afterBoth),fixed);
  await assert.rejects(send(db,{id,reply:0},afterBoth),{status:409});
  const other=await send(db,invitation);
  await assert.rejects(send(db,{id:other.id,reply:1},afterBoth),
    e=>e.status===410&&/모두/.test(e.message));
  assert.deepEqual(await get(db,other.id,afterBoth),other);
});

test('유효 기간 마지막 순간까지 조회하고 만료된 초대는 다음 생성 때만 청소한다',async t=>{
  const db=memory(t);
  const {id,expires}=await send(db,{...invitation,choices:[c]});
  const valid=await send(db,{...invitation,choices:[c]},now+1);
  assert.equal((await get(db,id,expires-1)).id,id);
  await assert.rejects(get(db,id,expires),{status:410});
  await assert.rejects(send(db,{id,reply:0},expires),{status:410});
  assert.equal(await count(db),2);
  await send(db,{...invitation,choices:[c]},expires);
  assert.equal(await count(db),2);
  await assert.rejects(get(db,id,expires),{status:404});
  assert.deepEqual(await get(db,valid.id,expires),valid);
});

test('측정 주가 바뀌어도 원래 주의 기록으로만 답장을 검증한다',async t=>{
  const db=memory(t);
  const current={week:'2027-01-03',questions:[question(),question()]};
  await db.prepare('INSERT INTO moon_editions(week,body) VALUES (?,?)').bind(week,JSON.stringify(seed)).run();
  await assert.rejects(send(db,{...invitation,week:current.week},now,current),{status:400});
  const {id}=await send(db,invitation,now,current);
  assert.equal((await send(db,{id,reply:1},now,current)).reply,1);
});

test('외부 출처와 잘못된 형식·과대 본문·유효하지 않은 주소는 저장 없이 거절한다',async t=>{
  const db=memory(t);
  for(const headers of [{Origin:''},{Origin:'https://other.invalid'},{'Content-Type':'application/jsonx'},
    {'Content-Type':'text/plain'}]){
    await assert.rejects(handleInvite(post(invitation,headers),db,seed,now),{status:403});
  }
  await assert.rejects(handleInvite(post(invitation,{'Content-Length':'513'}),db,seed,now),{status:413});
  await assert.rejects(send(db,{...invitation,note:'가'.repeat(180)}),{status:413});
  for(const body of ['{','null','[]','{}','']){
    await assert.rejects(send(db,body),{status:400});
  }
  await assert.rejects(getInvite(db,'bad',now),{status:404});
  await assert.rejects(get(db,'a'.repeat(32)),{status:404});
  await assert.rejects(handleInvite(new Request(endpoint,{method:'PUT'}),db,seed,now),{status:405});
  await assert.rejects(send(null,invitation),{status:503});
  assert.equal(await count(db),0);
});
