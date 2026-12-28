import test from 'node:test';
import assert from 'node:assert/strict';
import worker,{base,pic} from '../worker.mjs';
import {routeList,fmt,ok} from '../view.mjs';
import seed from '../edition.json' with {type:'json'};
import {submit} from '../room.mjs';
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
test('strict media type, length and id',async()=>{
 for(const [type,change,status] of [['application/jsonx',{},403],['application/json',{id:false},400],['application/json',{id:0},400],['application/json',{extra:'신'.repeat(180)},413]]){
  const req=new Request(base+'/api/room',{method:'POST',headers:{Origin:base,'Content-Type':type},body:JSON.stringify({item:'bossam',week:seed.week,ms:4850,stumble:0,...change})});
  await assert.rejects(submit(req,{},seed),{status});
 }
});
test('a stumble always loses and hundredths add up to exactly six seconds',()=>{
 assert(!ok({ms:3700,stumble:3}));assert(ok({ms:6000,stumble:0}));assert(!ok({ms:6001,stumble:0}));
 for(let ms=250;ms<=6000;ms+=10)assert.equal(Math.round(100*Number(fmt(ms)))+Math.round(100*Number(fmt(6000-ms))),600);
});
