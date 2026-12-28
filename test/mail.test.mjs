import test from 'node:test';
import assert from 'node:assert/strict';
import {W,H,pack,unpack,heart,free,inkedAnswers} from '../note.mjs';
import {timeline,changed} from '../timecase.mjs';
import {analyze} from '../engine.mjs';
import {invite,decode} from '../session.mjs';
import data from '../history.json' with {type:'json'};
const d=data[0];
test('pixel postcard stays byte-for-byte identical in an external link without a query',()=>{
 const patterns=[free(),heart(),Uint8Array.from({length:W*H},(_,i)=>(i*37+(i>>3))%4)];
 for(const p of patterns){
 const a=[0,0,0,1],url=new URL('https://neoji.jssush728.chatgpt.site/play/'+invite(d,a,400)+'~'+pack(p));
 const [token,drawing]=url.hash.split('~');
 assert.equal(url.search,'');assert.deepEqual(decode(token).answers,a);
 assert.equal(drawing.length,384);assert.deepEqual(unpack(drawing),p)
 }
 assert.throws(()=>unpack('invalid'));assert.throws(()=>pack([4]));
});
test('all 625 letters and 15 sets of opened menus agree with an independent mask comparison',()=>{
 for(let n=0;n<625;n++){
 const a=[125,25,5,1].map(v=>Math.floor(n/v)%5);
 const result=analyze(d,a),solutions=[];
 for(let mask=1;mask<16;mask++){
  const opened=a.map((_,i)=>i).filter(i=>mask>>i&1),removed=inkedAnswers(d,a,opened);
  const key=opened.map(j=>a[j]).join('.');
  const reproduced=!d.models.some((_,i)=>opened.map(j=>d.questions[j].picks[i]).join('.')===key);
  if(reproduced)solutions.push(opened.join(''));
  assert.equal(removed.every(Boolean),reproduced);
  if(mask===15)assert.equal(6-removed.filter(Boolean).length,result.clones.length);
 }
 const shortest=Math.min(...solutions.map(s=>s.length));
 assert.deepEqual(solutions.filter(s=>s.length===shortest).sort(),result.minimum.map(set=>set.join('')).sort());
 }
});
test('the actual first example has four stamps fall and then two',()=>{
 const a=[0,0,0,1];
 assert.equal(inkedAnswers(d,a,[0]).filter(Boolean).length,4);
 assert.equal(inkedAnswers(d,a,[0,3]).filter(Boolean).length,6)
});
test('3-week comparison reproduces the pizza reversal in both directions',()=>{
 assert.equal(changed(),59);
 const path=slug=>timeline(['bbq','버거킹',slug,'폴바셋']).map(r=>r.n);
 assert.deepEqual(path('도미노피자'),[3,0,2]);assert.deepEqual(path('파파존스'),[0,2,0])
});
