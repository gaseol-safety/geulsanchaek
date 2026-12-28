import test from 'node:test';
import assert from 'node:assert/strict';
import worker,{base,pic} from '../worker.mjs';
import {routeList,fmt,ok} from '../view.mjs';
import seed from '../edition.json' with {type:'json'};
import {submit,ticket} from '../room.mjs';
const routes=routeList(seed);
test('every public challenge and source has server HTML, canonical URL and image',async()=>{
 const images=new Set();
 for(const [p] of routes){
  const r=await worker.fetch(new Request(base+p));
  assert.equal(r.status,200);
  const html=await r.text();
  assert(html.includes('href="'+base+p+'"'));
  assert(!/GENRANK_API_KEY|noindex/.test(html));
  assert(html.includes('GenRank.com'));
  assert(html.includes('content="'+base+pic(p)+'"'));
  images.add(pic(p));
 }
 assert.equal(images.size,routes.length);
 const map=await (await worker.fetch(new Request(base+'/sitemap.xml'))).text();
 assert.equal((map.match(/<loc>/g)||[]).length,routes.length);
 assert(!map.includes('/r/'));
});
test('JSON media type, UTF-8 byte limit and invalid IDs apply before any database access',async()=>{
 const order={item:'bossam',week:seed.week};
 const entry={...order,ms:4850,transcript:'가상의 주문',token:'a'.repeat(32)};
 const req=(path,body,type='application/json')=>new Request(base+'/api/'+path,
   {method:'POST',headers:{Origin:base,'Content-Type':type},body:JSON.stringify(body)});
 for(const [fn,path,body] of [[ticket,'ticket',order],[submit,'room',entry]]){
  await assert.rejects(fn(req(path,body,'application/jsonx'),{},seed),{status:403});
  await assert.rejects(fn(req(path,{...body,transcript:'신'.repeat(180)}),{},seed),{status:413});
  await assert.rejects(fn(new Request(base+'/api/'+path),{},seed),{status:405});
 }
 for(const id of [false,0,null,'','A'.repeat(32)]){
  await assert.rejects(submit(req('room',{...entry,id}),{},seed),{status:400});
 }
 await assert.rejects(submit(req('room',{...order,ms:4850,stumble:0}),{},seed),{status:400});
});
test('a stumble always loses and hundredths add up to exactly six seconds',()=>{
 assert(!ok({ms:3700,stumble:3}));assert(ok({ms:6000,stumble:0}));assert(!ok({ms:6001,stumble:0}));
 for(let ms=1000;ms<=6000;ms+=10)assert.equal(Math.round(100*Number(fmt(ms)))+Math.round(100*Number(fmt(6000-ms))),600);
});
