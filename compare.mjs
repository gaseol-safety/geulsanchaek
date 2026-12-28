import { readFileSync,existsSync } from 'node:fs';
const { analyze } = await import(existsSync(new URL('./engine.mjs',import.meta.url)) ? './engine.mjs' : '../insight/engine.mjs');
const history=JSON.parse(readFileSync(new URL('./history.json', import.meta.url),'utf8'));
const [now]=history;
function compare(weeks) {
 const qs=now.questions;
 const common=qs.map(q=>q.options.filter(o=>weeks.every(d=>d.questions.find(f=>f.slug===q.slug && f.text===q.text)?.options.some(b=>b.slug===o.slug))));
 const items=common.reduce((rows,col)=>rows.flatMap(r=>col.map(b=>[...r,b])),[[]]);
 const states={},changes=[];
 let changed=0,matched=0;
 for(const options of items) {
  const outcomes=weeks.map(d=>{
   const answers=d.questions.map(q=>q.options.findIndex(b=>b.slug===options[qs.findIndex(f=>f.slug===q.slug)].slug));
   const {clones,minimum,counts}=analyze(d,answers);
   return {size:clones.length?0:minimum[0].length,models:clones.map(i=>d.models[i].name),minimum,counts};
  });
  const key=outcomes.map(x=>x.size).join('-');
  states[key]=(states[key]||0)+1;
  if(new Set(outcomes.map(x=>x.size)).size>1)changed++;
  if(new Set(outcomes.map(x=>!!x.size)).size>1)matched++;
  if(outcomes.some(x=>!x.size)) changes.push({brands:options.map(b=>b.name).join(' / '),outcomes:outcomes.map(o=>o.models.join(',')||o.minimum.map(pair=>pair.map(i=>qs[i].label).join('+')).join(' 또는 '))});
 }
 console.log('측정 주',weeks.map(w=>w.week),'질문별 공통 선택지',common.map(c=>c.length),'총 조합',items.length,'주별 최소 단서 수(0은 전체 동일)',states);
 console.log('최소 질문 수 변동',changed,'완전히 겹치는지 여부 변동',matched,'모델 ID 동일',weeks.every(w=>JSON.stringify(w.models)===JSON.stringify(now.models)),changes);
}
for(const past of history.slice(1)) compare([past,now]);
if(history.length>2)compare(history.slice().reverse());
