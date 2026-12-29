import {test} from 'node:test';
import assert from 'node:assert/strict';
import d from '../edition.json' with {type:'json'};
import {firstChoice,eventFor,compare,evening,reference,catalog,filterNights,inviteText} from '../night.mjs';
import {home,questionButtons,reason,routeList} from '../view.mjs';
import {documentFor} from '../worker.mjs';
import {getId,when} from '../plan.mjs';
const time=Date.parse('2026-12-29T00:00:00+09:00')/1000;
const dataTest=(tag,run)=>test(tag,{skip:d.week!=='2026-12-27'},run);
dataTest('첫 화면과 근거에서 질문별 기준점과 날짜를 추적할 수 있다',()=>{
 const c=compare(d,'n',time),q=firstChoice(d,time),e=eventFor(d,q,time);
 assert.equal(c.delta,222);assert.equal(q.q,1);
 assert.deepEqual(c.options.map(x=>x.places),[7,7]);
 assert.equal(when(e.unix).date,'2027-02-11');
 assert.equal(compare(d,'n',time,22).delta,0);
 const page=home(d,time),proof=reason(d,'n',time);
 for(const slug of d.questions.map(q=>q.slug))assert.ok(page.includes('/q/'+slug)&&proof.includes('/q/'+slug));
 assert.match(proof,/서울숲/);assert.match(proof,/여의도한강공원/);
 assert.match(page,/222일/);assert.match(questionButtons(c,1,e),/aria-pressed="true"/);
 const changed=structuredClone(d);
 for(const m of changed.questions[1].models)m.found=m.found.filter(f=>f.name!=='서울숲');
 assert.equal(compare(changed,'n',time).delta,0);
 assert.ok(!home(changed,time).includes('222일'));
 const doc=documentFor(d,routeList(d)[1]);
 assert.ok(!doc.includes('data-do="switchlimit"'));
 assert.match(doc,/href="\/\?until=22"/);
});
dataTest('두 질문을 합치면 중복이 제거되고 날짜 선택은 원본 질문에서 복원된다',()=>{
 const a=catalog(d,time);
 assert.equal(new Set(a.map(getId)).size,a.length);
 for(const e of a)for(const q of e.qs){
  const original=eventFor(d,reference(e,q),time);
  assert.equal(original.unix,e.unix);
 }
 assert.equal(filterNights(a,'evening').length,31);
 assert.equal(filterNights(a,'weekend').length,2);
 assert.equal(filterNights(a,'high').length,5);
 assert.ok(filterNights(a,'weekend').every(e=>evening(e)&&'토일'.includes(when(e.unix).day)));
 assert.ok(filterNights(a,'bright').every(e=>e.lit>=.95));
});
dataTest('초대 페이지는 검색 제외, 확정 시 선택한 밤의 미리보기와 초대 문구만 제공한다',()=>{
 const choices=compare(d,'n',time).options.map(({first,index})=>reference(first,index));
 const events=choices.map(x=>eventFor(d,x,time));
 const v={id:'0'.repeat(32),choices,note:0,week:d.week,reply:null,expires:1000*(time+30*86400)};
 const page=()=>documentFor(d,['/i/'+v.id+'/','테스트','초대'],undefined,v);
 assert.match(page(),/noindex,nofollow/);
 assert.ok(page().includes('/og/date/'+choices[0].shot+'.jpg'));
 assert.match(inviteText(d,v,events),/여의도한강공원.*\n.*서울숲/);
 v.reply=1;
 assert.ok(page().includes('/og/date/'+choices[1].shot+'.jpg'));
 assert.ok(!inviteText(d,v,events).includes('여의도한강공원'));
 v.reply=-1;assert.ok(!inviteText(d,v,events).includes('서울숲'));
});
