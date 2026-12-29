import {shots,plans,when,choose,tower,spot,getId,centered,targets,matches,shortDay} from './plan.mjs';

export const qname=['야경','데이트'];
export const notes=['우리, 달 보러 갈래?', '오랜만에 밤 산책 어때?', '이 풍경은 너랑 보고 싶어.', '바쁜 날 사이, 하루쯤은 우리.'];
export const evening=e=>{const m=when(e.unix).time;return m>='18:00'&&m<'23:00'};
export const minutes=e=>Math.round(e.unix/60);
export const label=e=>centered(e)?'탑 위':e.dx<0?'왼쪽':'오른쪽';
export function eventFor(d,choice,now){
 if(!choice||!d.questions[choice.q])return;
 const t=choice.shot?.[0];
 return shots(d.questions[choice.q],t,now).find(e=>getId(e)===choice.shot);
}
export const reference=(e,q)=>({q,shot:getId(e)});
export function compare(d,t,now,until=23){
 const options=d.questions.map((q,i)=>{
  const list=plans(q,t,now);
  const events=list.flatMap(z=>z.over).filter(e=>evening(e)&&Number(when(e.unix).time.slice(0,2))<until).sort((a,b)=>a.unix-b.unix);
  return {first:events[0],events,places:list.length,index:i};
 });
 const [a,b]=options.map(o=>o.first);
 const days=a&&b?Math.round((Date.parse(when(a.unix).date)-Date.parse(when(b.unix).date))/86400000):null;
 const early=days===null?(a?0:1):days>0?1:0;
 return {options,days,early,until,delta:Math.abs(days||0)};
}
export function firstChoice(d,now){
 for(const t of targets){
  const cmp=compare(d,t.id,now);
  if(cmp.options[cmp.early].first)return reference(cmp.options[cmp.early].first,cmp.early);
 }
 for(const [i,q] of d.questions.entries())for(const t of targets){
  const first=choose(shots(q,t.id,now),0,true);
  if(first)return reference(first,i);
 }
}
export function catalog(d,now){
 const all=new Map();
 for(const [q,question] of d.questions.entries())for(const t of targets){
  for(const e of shots(question,t.id,now)){
   const key=getId(e);
   if(!all.has(key))all.set(key,{...e,qs:[]});
   all.get(key).qs.push(q);
  }
 }
 return [...all.values()].sort((a,b)=>a.unix-b.unix);
}
export function filterNights(list,mode){
 if(mode==='evening')return list.filter(evening);
 if(mode==='weekend')return list.filter(e=>evening(e)&&'토일'.includes(when(e.unix).day));
 if(mode==='high')return list.filter(e=>centered(e)&&evening(e));
 if(mode==='bright')return list.filter(e=>e.lit>=.95);
 return list;
}
export const pickText=e=>shortDay(e)+' · '+spot(e.s).name;
export function inviteText(d,inv,events){
 const reply=inv.reply;
 if(reply===-1)return '다음에 더 좋은 날을 골라 보자.';
 const dates=events.map((e,i)=>e&&(reply==null||reply===i)?when(e.unix).y+'년 '+pickText(e)+'에서 '+tower(e.t).name+' 쪽을 보자.':'').filter(Boolean);
 return [reply==null?notes[inv.note]:'우리의 달 약속', ...dates,reply==null?(dates.length>1?'어느 밤이 더 좋아?':'이날 시간 어때?'):'날씨와 시야, 개방 시간을 확인해 줘.'].join('\n');
}
