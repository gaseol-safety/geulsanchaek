import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {getRoom, submit, ticket, validRoom} from '../room.mjs';
import {archive, readWeekly, stored} from '../weekly.mjs';

const day=86_400_000;
const now=Date.parse('2027-01-02T12:00:00+09:00');
const origin='https://test.invalid';
const lines=['구름별은','피클 빼고 피망,','바람별은','피망 빼고 피클.'];
const seed={week:'2026-12-27',items:[{id:'pizza',lines},{id:'bossam',lines:['가나','다라','마바','사아']}]};
const next='2027-01-03';
const entry={item:'pizza',week:seed.week,ms:1234,transcript:lines.join(' ')};
const key='synthetic-key-for-tests';

// Exercise the actual migration and queries using D1's binding conventions.
function memory(t){
  const sql=new DatabaseSync(':memory:');
  t.after(()=>sql.close());
  for(const file of ['0000_twist','0001_voice']) {
    sql.exec(readFileSync(new URL('../drizzle/'+file+'.sql',import.meta.url),'utf8'));
  }
  return {prepare(query){
    const statement=sql.prepare(query);
    let params=[];
    return {
      bind(...args){params=args;return this},
      async first(){return statement.get(...params)??null},
      async all(){return {results:statement.all(...params)}},
      async run(){return {meta:statement.run(...params)}}
    };
  }};
}
function post(body,headers={},path='room'){
  return new Request(origin+'/api/'+path,{method:'POST',
    headers:{Origin:origin,'Content-Type':'application/json; charset=utf-8',...headers},
    body:typeof body==='string'?body:JSON.stringify(body)});
}
const issue=(db,at=now,{week,item}=entry,edition=seed)=>
  ticket(post({week,item},{},'ticket'),db,edition,at);
async function write(db,change={},at=now,edition=seed){
  const body={...entry,...change};
  const pass=await issue(db,at-body.ms,body,edition);
  return submit(post({...body,...pass}),db,edition,at);
}

test('서버가 각 줄의 실수를 판정하고 녹음, 전사, 토큰을 기록표에 남기지 않는다',async t=>{
  const db=memory(t);
  const pass=await issue(db,now-entry.ms);
  assert.deepEqual(Object.keys(pass),['token']);
  assert.match(pass.token,/^[a-f0-9]{32}$/);
  assert.deepEqual(Object.keys(await db.prepare('SELECT * FROM voice_tickets').first()).sort(),
    ['issued','item','token','week']);
  const {room,seat}=await submit(post({...entry,...pass}),db,seed,now);
  assert.equal(seat,1);
  assert.match(room.id,/^[a-f0-9]{32}$/);
  assert.ok(validRoom(room.id));
  assert.deepEqual(room,{id:room.id,item:entry.item,week:entry.week,expires:now+7*day,
    entries:[{seat:1,ms:1234,stumble:0}]});
  assert.deepEqual(await getRoom(db,room.id,now),room);
  for(let i=0;i<lines.length;i++){
    const copy=lines.slice();
    copy[i]='꽃'+copy[i].slice(1);
    const result=await write(db,{id:room.id,transcript:copy.join(' ')});
    assert.deepEqual(result.room.entries.at(-1),{seat:i+2,ms:1234,stumble:i+1});
  }
  const other=await write(db);
  assert.notEqual(other.room.id,room.id);
  assert.equal(other.seat,1);
  assert.equal(await db.prepare('SELECT * FROM voice_tickets').first(),null);
  const {results}=await db.prepare('SELECT * FROM voice_rounds').all();
  assert.deepEqual(Object.keys(results[0]).sort(),['expires','item','ms','room','seat','stumble','week']);
  assert.doesNotMatch(JSON.stringify([results,room]),/구름별|바람별|피망|꽃|transcript|recording|token/);
});

test('토큰을 같은 순간 여러 번 제출해도 새 방과 참가석은 각각 하나뿐이다',async t=>{
  const db=memory(t);
  const race=async id=>{
    const pass=await issue(db,now-entry.ms);
    const send=()=>submit(post({...entry,id,...pass}),db,seed,now);
    const both=await Promise.allSettled([send(),send(),send()]);
    const winners=both.filter(r=>r.status==='fulfilled');
    assert.equal(winners.length,1);
    assert.deepEqual(both.filter(r=>r.status==='rejected').map(r=>r.reason.status),[409,409]);
    await assert.rejects(send(),{status:409});
    return winners[0].value;
  };
  const {room}=await race();
  assert.equal((await race(room.id)).seat,2);
  assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM voice_rounds').first()).n,2);
});

test('발급 시각 기준 200ms 오차까지 허용하고 2분부터 만료, 다른 주문 및 주차 거절',async t=>{
  const db=memory(t);
  const send=(pass,delay,changes={})=>submit(post({...entry,...changes,...pass}),db,seed,now+delay);
  const early=await issue(db);
  await assert.rejects(send(early,entry.ms-201),{status:400});
  await assert.rejects(send(early,entry.ms),{status:409});
  assert.equal((await send(await issue(db),entry.ms-200)).seat,1);
  assert.equal((await send(await issue(db),119999)).seat,1);
  await assert.rejects(send(await issue(db),120000),{status:409});
  await assert.rejects(send(await issue(db),entry.ms,{item:'bossam'}),{status:409});
  await assert.rejects(send(await issue(db),entry.ms,{week:next}),{status:409});
  const abandoned=await issue(db);
  await issue(db,now+120000);
  assert.equal(await db.prepare('SELECT token FROM voice_tickets WHERE token=?').bind(abandoned.token).first(),null);
});

test('무음과 무관한 말은 제외하고 일치율 25%인 실수와 시간 초과도 받는다',async t=>{
  const db=memory(t);
  for(const transcript of ['', '  ... ', '가', '가나다라마바사아', 'abc123']){
    await assert.rejects(write(db,{transcript}),{status:422});
  }
  assert.equal(await db.prepare('SELECT * FROM voice_rounds').first(),null);
  assert.equal(await db.prepare('SELECT * FROM voice_tickets').first(),null);
  const short=await write(db,{item:'bossam',transcript:'가나',ms:30000});
  assert.deepEqual(short.room.entries,[{seat:1,ms:30000,stumble:2}]);
  const slow=await write(db,{ms:6001});
  assert.deepEqual(slow.room.entries,[{seat:1,ms:6001,stumble:0}]);
});

test('직접 판정하던 방의 링크는 별도로 안내하고 자동 판정 기록과 섞지 않는다',async t=>{
  const db=memory(t),id='f'.repeat(32);
  await db.prepare('INSERT INTO rounds(room,seat,week,item,ms,stumble,expires) VALUES (?,1,?,?,440,0,?)')
    .bind(id,seed.week,entry.item,now+day).run();
  await assert.rejects(getRoom(db,id,now),e=>e.status===410&&/직접 판정/.test(e.message));
  await assert.rejects(write(db,{id}),{status:410});
  assert.equal(await db.prepare('SELECT * FROM voice_rounds').first(),null);
  await write(db,{},now+day);
  assert.equal(await db.prepare('SELECT * FROM rounds').first(),null);
});

test('24석에 동시 참여할 때 한 자리만 남아 있어도 순번이 겹치지 않는다',async t=>{
  const db=memory(t);
  const {room:{id}}=await write(db,{ms:1000});
  const results=await Promise.allSettled(Array.from({length:25},(_,i)=>
    write(db,{id,ms:30000-i},now+day)));
  const rejected=results.filter(r=>r.status==='rejected');
  assert.deepEqual(rejected.map(r=>r.reason.status),[409,409]);
  const accepted=results.filter(r=>r.status==='fulfilled').map(r=>r.value.seat);
  assert.deepEqual(accepted.sort((a,b)=>a-b),Array.from({length:23},(_,i)=>i+2));
  const saved=await getRoom(db,id,now+day);
  assert.deepEqual(saved.entries.map(r=>r.seat),Array.from({length:24},(_,i)=>i+1));
  assert.equal(saved.expires,now+7*day);
  await assert.rejects(write(db,{id},now+day),{status:409});
});

test('만료 직전 참여해도 개설 7일 후 사라지며 다음 방 개설 시 만료 행을 지운다',async t=>{
  const db=memory(t);
  const {room:{id,expires}}=await write(db);
  assert.equal((await write(db,{id},expires-1)).room.expires,expires);
  assert.equal((await getRoom(db,id,expires-1)).entries.length,2);
  await assert.rejects(getRoom(db,id,expires),{status:404});
  await assert.rejects(write(db,{id},expires),{status:409});
  const {room}=await write(db,{},expires);
  const {results}=await db.prepare('SELECT room FROM voice_rounds').all();
  assert.deepEqual(results.map(r=>r.room),[room.id]);
});

test('다른 출처, 잘못된 기록 및 주문이 다른 방은 변경 없이 거절한다',async t=>{
  const db=memory(t);
  const {room}=await write(db);
  const {id}=room;
  const pass=await issue(db,now-entry.ms);
  for(const headers of [{Origin:'https://other.invalid'},{Origin:''},{'Content-Type':'text/plain'}]){
    await assert.rejects(submit(post({...entry,id,...pass},headers),db,seed,now),{status:403});
    await assert.rejects(ticket(post({item:entry.item,week:entry.week},headers,'ticket'),db,seed,now),{status:403});
  }
  for(const change of [{ms:999},{ms:30001},{ms:1250.5},{ms:'1250'},{stumble:0},
    {ok:true},{expires:1},{name:'별명'},{recording:'음성'},{item:'x'.repeat(17)},{item:'파전'},
    {week:3},{id:'not-a-room'},{id:null},{token:undefined},{token:''},{transcript:null},{transcript:['가나']}]){
    await assert.rejects(submit(post({...entry,id,...pass,...change}),db,seed,now),{status:400});
  }
  await assert.rejects(ticket(post(entry,{},'ticket'),db,seed,now),{status:400});
  await assert.rejects(submit(post('{'),db,seed,now),{status:400});
  await assert.rejects(write(db,{extra:'x'.repeat(513)}),{status:413});
  await assert.rejects(submit(post(entry,{'Content-Length':'513'}),db,seed,now),{status:413});
  await assert.rejects(write(db,{item:'missing'}),{status:404});
  await assert.rejects(write(db,{week:'2026-12-28'}),{status:404});
  await assert.rejects(write(db,{id,item:'bossam',transcript:'가나다라마바사아'}),{status:409});
  await assert.rejects(write(db,{id:'a'.repeat(32)}),{status:409});
  await assert.rejects(getRoom(db,'?',now),{status:404});
  await assert.rejects(write(null),{status:503});
  assert.deepEqual(await getRoom(db,id,now),room);
});

// Two different fictitious names share a third name across model responses.
// No outside service or actual measurement is needed to generate seven cards.
function upstream(week,calls,broken=false){
  return async (address,options)=>{
    const url=new URL(address);
    calls.push(url.pathname);
    assert.equal(options.headers.Authorization,'Bearer '+key);
    assert.equal(url.searchParams.get('language'),'ko');
    if(url.pathname==='/api/v2/runs')return Response.json({runs:[{week_start:week,status:'completed'}]});
    assert.equal(url.pathname,'/api/v2/questions/results');
    const slugs=url.searchParams.get('slugs').split(',');
    assert.equal(slugs.length,7);
    const models=Array.from({length:6},(_,i)=>({model_id:'fake-'+i,name:'모형'+i}));
    const results=slugs.map(slug=>({week_start:week,models,
      question:{slug,status:'active',text:'가상의 주문'},
      responses:models.map(({model_id},i)=>({model_id,week_start:week,status:'ok',answer:key,entities:[
        {name:i%2?'바람별':'구름별',slug:i%2?'aa':'bb',rank:1},
        {name:'달가게',slug:'cc',rank:2}
      ]})).reverse()}));
    if(broken)results[0].responses.pop();
    return Response.json({results});
  };
}

test('새 측정 주가 와도 이전 주문으로 같은 방에 참여할 수 있고 두 주의 주문은 섞이지 않는다',async t=>{
  const db=memory(t),calls=[];
  const {room:{id}}=await write(db);
  let time=now+day;
  const opts={db,key,seed,clock:()=>time,request:upstream(next,calls)};
  await Promise.all([readWeekly(opts),readWeekly(opts)]);
  const saved=await stored(db,seed);
  assert.deepEqual(calls,['/api/v2/runs','/api/v2/questions/results']);
  assert.equal(saved.data.week,next);
  assert.equal(saved.data.items.length,7);
  assert.ok(!JSON.stringify(saved).includes(key));
  assert.deepEqual(await archive(db,saved.data,seed.week),seed);
  assert.deepEqual(await archive(db,seed,next),saved.data);
  assert.equal(await archive(db,seed,'2026-12-20'),null);
  const transcript=saved.data.items.find(c=>c.id==='pizza').lines.join(' ');
  await assert.rejects(write(db,{id,week:next,transcript},time),{status:409});
  assert.equal((await write(db,{id},time,saved.data)).seat,2);
  const newer=await write(db,{week:next,transcript},time);
  assert.equal(newer.room.week,next);
  assert.notEqual(newer.room.id,id);
  time+=3*3600000-1;
  await readWeekly(opts);
  assert.equal(calls.length,2);
  time++;
  opts.request=upstream('2027-01-10',calls,true);
  const stale=await readWeekly(opts);
  assert.equal(calls.length,4);
  assert.deepEqual(stale.data,saved.data);
  assert.ok(stale.message);
  assert.equal(stale.due,time+900000);
  assert.equal(await archive(db,seed,'2027-01-10'),null);
  assert.equal((await getRoom(db,id,time)).entries.length,2);
});
