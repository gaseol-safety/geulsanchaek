import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {getRoom, submit, validRoom} from '../room.mjs';
import {archive, readWeekly, stored} from '../weekly.mjs';

const day=86_400_000;
const now=Date.parse('2027-01-02T12:00:00+09:00');
const origin='https://test.invalid';
const seed={week:'2026-12-27',items:[{id:'pizza'},{id:'bossam'}]};
const next='2027-01-03';
const entry={item:'pizza',week:seed.week,ms:1234,stumble:1};
const key='synthetic-key-for-tests';

// Exercise the actual migration and queries using D1's binding conventions.
function memory(t){
  const sql=new DatabaseSync(':memory:');
  t.after(()=>sql.close());
  sql.exec(readFileSync(new URL('../drizzle/0000_twist.sql',import.meta.url),'utf8'));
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
function post(body,headers={}){
  return new Request(origin+'/api/room',{method:'POST',
    headers:{Origin:origin,'Content-Type':'application/json; charset=utf-8',...headers},
    body:typeof body==='string'?body:JSON.stringify(body)});
}
const write=(db,change={},at=now)=>submit(post({...entry,...change}),db,seed,at);

test('방 생성과 조회에는 순번, 기록과 주문 정보만 남긴다',async t=>{
  const db=memory(t);
  const {room,seat}=await write(db,{name:'가상별명',recording:'dummy',seat:14,expires:1});
  assert.equal(seat,1);
  assert.match(room.id,/^[a-f0-9]{32}$/);
  assert.ok(validRoom(room.id));
  assert.deepEqual(room,{id:room.id,item:entry.item,week:entry.week,expires:now+7*day,
    entries:[{seat:1,ms:1234,stumble:1}]});
  assert.deepEqual(await getRoom(db,room.id,now),room);
  const other=await write(db);
  assert.notEqual(other.room.id,room.id);
  assert.equal(other.seat,1);
  assert.doesNotMatch(JSON.stringify(await db.prepare('SELECT * FROM rounds').all()),/가상별명|dummy/);
});

test('24석에 동시 참여할 때 한 자리만 남아 있어도 순번이 겹치지 않는다',async t=>{
  const db=memory(t);
  const {room:{id}}=await write(db,{ms:250,stumble:0});
  const results=await Promise.allSettled(Array.from({length:25},(_,i)=>
    write(db,{id,ms:30000-i,stumble:4},now+day)));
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
  const {results}=await db.prepare('SELECT room FROM rounds').all();
  assert.deepEqual(results.map(r=>r.room),[room.id]);
});

test('다른 출처, 잘못된 기록 및 주문이 다른 방은 변경 없이 거절한다',async t=>{
  const db=memory(t);
  const {room}=await write(db);
  const {id}=room;
  for(const headers of [{Origin:'https://other.invalid'},{Origin:''},{'Content-Type':'text/plain'}]){
    await assert.rejects(submit(post({...entry,id},headers),db,seed,now),{status:403});
  }
  for(const change of [{ms:249},{ms:30001},{ms:250.5},{ms:'250'},{stumble:-1},
    {stumble:5},{stumble:1.4},{stumble:null},{item:'x'.repeat(17)},{item:'파전'},
    {week:3},{id:'not-a-room'}]){
    await assert.rejects(write(db,{id,...change}),{status:400});
  }
  await assert.rejects(submit(post('{'),db,seed,now),{status:400});
  await assert.rejects(write(db,{extra:'x'.repeat(513)}),{status:413});
  await assert.rejects(submit(post(entry,{'Content-Length':'513'}),db,seed,now),{status:413});
  await assert.rejects(write(db,{item:'missing'}),{status:404});
  await assert.rejects(write(db,{week:'2026-12-28'}),{status:404});
  await assert.rejects(write(db,{id,item:'bossam'}),{status:409});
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
  await assert.rejects(write(db,{id,week:next},time),{status:409});
  assert.equal((await submit(post({...entry,id}),db,saved.data,time)).seat,2);
  const newer=await write(db,{week:next},time);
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
