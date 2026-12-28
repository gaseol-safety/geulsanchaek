import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import seed from '../edition.json' with {type:'json'};
import {plans, shots, choose, centered, spot, tower, getId, when, end, ics, invite} from '../plan.mjs';
import {discovery, source, details, home, routeList} from '../view.mjs';
import {records} from '../records.mjs';
import {makeEdition, loadWeek} from '../genrank.mjs';
import {readWeekly, archive} from '../weekly.mjs';
import worker, {base, pic, documentFor} from '../worker.mjs';

const clock = Date.parse('2026-12-28T00:00:00+09:00');
const now = clock / 1000;
const [night,date] = seed.questions;
const key = 'test-only-key-no-network';
const next = '2027-01-03';
const here = (path, method='GET') => new Request(base+path,{method});

test('야경의 N서울타워 · 같은 답에 나온 횟수와 정면 후보 수는 다르다',()=>{
  const rows=plans(night,'n',now);
  assert.equal(rows.length,7);
  assert.deepEqual(rows.filter(r=>['e','k'].includes(r.s)).map(r=>
    [spot(r.s).name,r.joint,r.over.length]).sort(),
    [['낙산공원',3,0],['응봉산 팔각정',0,2]]);
  const text=discovery(seed,night,'n',now).replace(/<[^>]*>/g,'');
  assert.match(text,/3곳.*낙산공원.*0번.*없던 응봉산 팔각정.*2번/);
  assert.match(text,/2026-12-28.*2027-12-27/);
});

for (const [q,id,total,over,nearest] of [
  [night,'n',38,4,'nt-1800117186'], [night,'l',37,4,'lt-1798828889'],
  [date,'n',34,5,'nt-1800117186'], [date,'l',33,4,'lt-1798828889']
]) test(q.text+' / '+tower(id).name+' · 날짜와 좌우 구도 선택',()=>{
  const list=shots(q,id,now);
  assert.equal(list.length,total);
  assert.equal(list.filter(centered).length,over);
  assert.equal(new Set(list.map(getId)).size,total);
  assert.equal(getId(list[0]),nearest);
  assert.ok(list.every((e,i)=>e.unix>=now && e.unix<now+365*86400 &&
    (!i||e.unix>=list[i-1].unix) && e.t===id && Math.abs(e.dx)<=1.7 && e.lit>=.08));
  assert.ok(choose(list,-.8,true).dx<0);
  assert.ok(choose(list,.8,true).dx>0);
  assert.ok(centered(choose(list,0)));
  for(const x of [-1.7,-.21,0,.61,1.7]){
    assert.equal(Math.abs(choose(list,x).dx-x),Math.min(...list.map(e=>Math.abs(e.dx-x))));
  }
  assert.equal(getId(list[0]),nearest);
});

test('시간 경계, 동일 오차일 때 공동 언급과 이른 시각 우선, 빈 후보',()=>{
  const [first]=shots(night,'n',now);
  assert.equal(shots(night,'n',first.unix)[0].unix,first.unix);
  assert.ok(shots(night,'n',first.unix+1)[0].unix>first.unix);
  assert.deepEqual(shots(night,'n',end),[]);
  assert.deepEqual(plans(night,'unknown',now),[]);
  assert.equal(choose([{dx:0,joint:0,unix:1},{dx:0,joint:2,unix:3},{dx:0,joint:2,unix:2}]).unix,2);
  const empty=structuredClone(seed);
  for(const q of empty.questions)for(const m of q.models)m.found=[];
  assert.equal(choose(shots(empty.questions[0],'n',now)),undefined);
  assert.ok(home(empty,now).includes(details(undefined)));
  assert.doesNotMatch(home(empty,now),/NaN|undefined/);
  assert.equal(routeList(empty).filter(([path])=>path.startsWith('/e/')).length,0);
});

test('달력 · 한국 시각, UTC 전환, 15분 전부터 10분 후, 한글 줄 접기',()=>{
  const e=choose(shots(night,'n',now),0,true);
  const link=base+'/?week='+seed.week+'&q=0&shot='+getId(e);
  assert.deepEqual(when(e.unix),{date:'2027-10-15',y:2027,m:10,d:15,day:'금',time:'05:32'});
  assert.match(invite(e),/2027년.*05:32.*응봉산 팔각정.*N서울타워/);
  const cal=ics(e,link,clock);
  assert.ok(cal.split('\r\n').every(l=>Buffer.byteLength(l)<=75));
  assert.ok(cal.endsWith('END:VCALENDAR\r\n'));
  const lines=cal.replaceAll('\r\n ','').split('\r\n');
  const utc=s=>new Date(s*1000).toISOString().slice(0,19).replace(/[-:]/g,'')+'Z';
  for(const field of ['DTSTAMP:20261227T150000Z','DTSTART:'+utc(e.unix-900),'DTEND:'+utc(e.unix+600),
    'URL:'+link,'TRIGGER:-PT2H','LOCATION:응봉산 팔각정 기준점'])assert.ok(lines.includes(field),field);
});

// A synthetic next week. The lookout in the original sample disappears.
function sample(){
  return {results:seed.questions.map(q=>({
    week_start:next,question:{slug:q.slug,status:'active',text:q.text},
    models:q.models.map((m,i)=>({model_id:'fake'+i,name:m.name})),
    responses:q.models.map((m,i)=>({model_id:'fake'+i,week_start:next,status:'ok',
      answer:key,entities:[...m.found.filter(e=>e.slug!=='eungbongsan-palgakjeong'),
        {slug:'not-on-map',name:key,rank:99}]})).reverse()
  }))};
}
function mock(raw,calls=[]){
  return async (address,options)=>{
    const url=new URL(address);
    calls.push(url.pathname);
    assert.equal(url.origin,'https://www.genrank.com');
    assert.equal(url.searchParams.get('language'),'ko');
    assert.equal(options.headers.Authorization,'Bearer '+key);
    assert.equal(options.redirect,'error');
    assert.ok(!address.includes(key));
    if(url.pathname==='/api/v2/runs')return Response.json({runs:[
      {week_start:next,status:'completed'}, {week_start:'2027-01-10',status:'pending'},
      {week_start:'2027-01-17',status:'completed',language:'en'}]});
    assert.equal(url.pathname,'/api/v2/questions/results');
    assert.equal(url.searchParams.get('slugs'),seed.questions.map(q=>q.slug).join(','));
    return Response.json(raw);
  };
}
test('다음 측정 주 · 순서가 바뀐 응답도 ID로 연결, 사라진 명소 및 원문 제외',async()=>{
  const calls=[];
  const data=await loadWeek({seed,key,request:mock(sample(),calls)});
  assert.equal(data.week,next);
  assert.equal(calls.length,2);
  assert.ok(!JSON.stringify(data).includes(key));
  assert.deepEqual(data.questions[0].models[1].found,night.models[1].found);
  assert.equal(shots(data.questions[0],'n',now).length,33);
  assert.ok(!plans(data.questions[0],'n',now).some(r=>r.s==='e'));
  assert.equal(await loadWeek({seed:data,key,request:mock(null,calls)}),data);
  assert.equal(calls.length,3);
});

test('누락·다른 주·오류·stale·인증 문자열이 섞인 응답은 갱신 거부',async()=>{
  for(const corrupt of [r=>r.responses.pop(),r=>r.week_start=seed.week,
    r=>r.responses[0].status='error',r=>r.question.text=key]){
    const raw=sample();
    corrupt(raw.results[0]);
    await assert.rejects(loadWeek({seed,key,request:mock(raw)}),e=>!e.message.includes(key));
  }
  await assert.rejects(loadWeek({seed,key,request:async()=>Response.json({},{headers:{'X-GenRank-Stale':'1'}})}));
});

test('중복 모델 식별자로 한 응답을 두 모델의 추천으로 셀 수 없다',()=>{
  const raw=sample();
  raw.results[0].models[1].model_id=raw.results[0].models[0].model_id;
  assert.throws(()=>makeEdition(raw,next));
});

const {DatabaseSync}=await import('node:sqlite').catch(()=>({}));
test('D1 · 동시 조회 한 번, 3시간 재사용, 실패 시 15분 대기, 지난 주 복원',
  {skip:!DatabaseSync},async t=>{
    const sql=new DatabaseSync(':memory:');
    t.after(()=>sql.close());
    sql.exec(readFileSync(new URL('../drizzle/0000_editions.sql',import.meta.url),'utf8'));
    const db={prepare(query){
      const s=sql.prepare(query);
      let args=[];
      return {bind(...values){args=values;return this},first(){return s.get(...args)},run(){return {meta:s.run(...args)}}};
    }};
    let time=clock;
    const calls=[];
    const opts={key,db,seed,clock:()=>time,request:mock(sample(),calls)};
    await Promise.all([readWeekly(opts),readWeekly(opts)]);
    assert.equal(calls.length,2);
    const fresh=await readWeekly(opts);
    assert.equal(fresh.data.week,next);
    assert.deepEqual(await archive(db,seed,seed.week),seed);
    assert.deepEqual(await archive(db,seed,next),fresh.data);
    assert.equal(await archive(db,seed,'2027-01-10'),null);
    time+=3*3600000-1;
    await readWeekly(opts);
    assert.equal(calls.length,2);
    let attempts=0;
    opts.request=async()=>{attempts++;throw new Error(key)};
    time++;
    const stale=await readWeekly(opts);
    assert.deepEqual(stale.data,fresh.data);
    assert.equal(stale.checkedAt,clock);
    assert.equal(stale.due,time+900000);
    assert.ok(stale.message&&!JSON.stringify(stale).includes(key));
    time+=899999;
    await readWeekly(opts);
    assert.equal(attempts,1);
    time++;
    await readWeekly(opts);
    assert.equal(attempts,2);
  });

test('SSR · 질문·분류·장소별 고유 주소와 공유 이미지, 공식 출처와 사이트맵',async()=>{
  const routes=routeList(seed);
  assert.equal(routes.length,15);
  assert.equal(new Set(routes.map(([p])=>pic(p))).size,routes.length);
  const xml=await (await worker.fetch(here('/sitemap.xml'))).text();
  for(const [path] of routes){
    const response=await worker.fetch(here(path),{GENRANK_API_KEY:key});
    const html=await response.text();
    assert.equal(response.status,200,path);
    assert.ok(html.includes('rel="canonical" href="'+base+path+'"'));
    assert.ok(html.includes('property="og:image" content="'+base+pic(path)+'"'));
    assert.ok(xml.includes('<loc>'+base+path+'</loc>'));
    assert.match(html,/https:\/\/www\.genrank\.com\/ko-kr\//);
    assert.ok(!html.includes(key));
    assert.match(response.headers.get('Content-Security-Policy'),/script-src 'self'/);
  }
  assert.ok(source(seed,night).includes('/ko-kr/q/'+night.slug));
  const article=records(seed,'/q/'+night.slug+'/',now);
  assert.ok(article.includes(night.text)&&!article.includes(date.text));
  assert.match(article,/NASA|GSFC/);
});

test('요청 경계 · 원문 HTML 이스케이프, 키 미노출, 과거 주와 잘못된 주소',async()=>{
  const d=structuredClone(seed);
  d.questions[0].text='</script><script>example()</script>';
  const html=documentFor(d,routeList(d).find(([p])=>p.includes(night.slug)));
  assert.ok(!html.includes(d.questions[0].text));
  assert.ok(html.includes('&lt;script&gt;'));
  const res=await worker.fetch(here('/api/edition'),{GENRANK_API_KEY:key});
  assert.ok(!(await res.text()).includes(key));
  assert.equal((await worker.fetch(here('/api/edition?week='+seed.week))).status,200);
  for(const path of ['/api/edition?week=bad','/q/%xx','/e/없는곳/']){
    assert.equal((await worker.fetch(here(path))).status,404,path);
  }
  assert.equal((await worker.fetch(here('/','POST'))).status,405);
  assert.equal(await (await worker.fetch(here('/','HEAD'))).text(),'');
});
