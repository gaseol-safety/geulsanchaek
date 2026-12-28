import test from 'node:test';
import assert from 'node:assert/strict';
import d from '../edition.json' with {type:'json'};
import worker,{base,pic} from '../worker.mjs';
import {indexList} from '../view.mjs';
import {decode,invite,today,verdict} from '../session.mjs';
import {lineup} from '../engine.mjs';
test('permanent public routes have unique metadata and usable HTML',async()=>{
 const entries=indexList(d),titles=new Set(),images=new Set();
 for(const [path,title] of entries){
  const page=await worker.fetch(new Request(base+path),{}),html=await page.text();
  assert.equal(page.status,200);assert.ok(html.includes('<title>'));assert.ok(html.includes(pic(path)));assert.ok(html.includes('출처 GenRank.com'));assert.ok(!html.includes('GENRANK_API_KEY'));assert.ok(!html.includes('undefined'));
  titles.add(title);images.add(pic(path))
 }
 assert.equal(titles.size,entries.length);assert.equal(images.size,entries.length);
 assert.equal((await worker.fetch(new Request(base+'/q/missing/'))).status,404)
});
test('invites preserve every combination, seed extremes and ordering',()=>{
 for(let i=0;i<625;i++) for(const seed of [1,949,1073741823]){
 const answers=[1,5,25,125].map(v=>Math.floor(i/v)%5);
 if(answers.some((v,k)=>!d.questions[k].options[v]))continue;
 const z=decode(invite(d,answers,seed));
 assert.deepEqual(z,{week:d.week,answers,seed});
 assert.deepEqual(lineup(d,z.answers,z.seed),lineup(d,answers,seed));
 }
 for(const s of ['#bad','#n1.2026-12-28.3333','#n1.2026-12-27.000','#n1.2026-12-27.zzzzzzzzz'])assert.equal(decode(s),null)
});
test('ties count as wins and every decoy with a different order loses',()=>{
 const target=d.questions.map(q=>q.picks[0]),rows=lineup(d,target,1099);
 for(const [i,r] of rows.entries())assert.equal(verdict(d,rows,i).hit,[-1,0].includes(r.model))
});
test('midnight is Korean local time and archived weeks never silently change',async()=>{
 assert.equal(today(Date.parse('2026-12-28T15:00:00Z')),'2026-12-29');
 assert.equal((await worker.fetch(new Request(base+'/api/edition?week='+d.week))).status,200);
 assert.equal((await worker.fetch(new Request(base+'/api/edition?week=invalid'))).status,404)
})
