import places from './places.json' with {type:'json'};
import sky from './sky.json' with {type:'json'};
export const {targets,spots}=places, end=Date.parse('2028-07-01T00:00:00+09:00')/1000;
export const pad=v=>String(v).padStart(2,'0');
export function when(sec){
 const k=new Date((Math.round(sec/60)*60+32400)*1000);
 return {date:k.toISOString().slice(0,10),y:k.getUTCFullYear(),m:k.getUTCMonth()+1,d:k.getUTCDate(),day:'일월화수목금토'[k.getUTCDay()],time:k.toISOString().slice(11,16)};
}
export const matches=(q,p)=>q.models.flatMap(m=>{
 const choices=m.found.filter(e=>p.slugs.includes(e.slug));
 return choices.length?[{model:m.name,choices}]:[];
});
export const together=(q,t,s)=>matches(q,t).filter(a=>matches(q,s).some(b=>a.model===b.model));
export const getId=e=>e.t+e.s+'-'+Math.round(e.unix);
export const centered=e=>Math.abs(e.dx)<=e.radius;
export const spot=id=>spots.find(z=>z.id===id);
export const tower=id=>targets.find(z=>z.id===id);
export const full=e=>e.lit>=0.95;
export function plans(q,id,now=Date.now()/1000){
 const subject=tower(id), through=Math.min(end,now+365*86400);
 if(!subject||!matches(q,subject).length)return [];
 return sky.filter(row=>row.t===id&&matches(q,spot(row.s)).length).map(({t,s,km,bearing,alt,events})=>{
   const joint=together(q,subject,spot(s)).length;
   const list=events.filter(([time])=>time>=now&&time<through).map(([unix,dx,lit,phase,radius,vx,vy])=>({unix,dx,lit,phase,radius,vx,vy,t,s,km,bearing,alt,joint}));
   return {s,bearing,joint,list,over:list.filter(centered)};
 });
}
export function shots(q,id,now){
 return plans(q,id,now).flatMap(v=>v.list).sort((a,b)=>a.unix-b.unix);
}
export function choose(events,goal=0,featured=false){
 const cost=e=>Math.abs(e.dx-goal)+(featured?0.44*(1-e.lit):0);
 return [...events].sort((a,b)=>cost(a)-cost(b)||b.joint-a.joint||a.unix-b.unix)[0];
}
export const shortDay=e=>{const w=when(e.unix);return w.m+'월 '+w.d+'일 ('+w.day+') '+w.time};
export const placeHref=p=>'https://map.kakao.com/link/map/'+encodeURIComponent(p.name+' 기준점')+','+p.lat+','+p.lon;
export function invite(e){
 const date=when(e.unix);
 return '이날 달 보러 갈래? '+date.y+'년 '+shortDay(e)+'쯤 '+spot(e.s).name+'에서 '+tower(e.t).name+' 쪽을 바라보자. 달의 밝은 면 '+Math.round(e.lit*100)+'%. 날씨와 출입, 시야를 미리 확인하자.';
}
export function ics(e,url,now=Date.now()){
 const utc=t=>new Date(t).toISOString().replace(/[-:]/g,'').slice(0,15)+'Z';
 const clean=s=>s.replace(/[\\,;]/g,v=>'\\'+v).replace(/\r?\n/g,'\\n');
 const fold=line=>{
  let s='',n=0;for(const c of line){const w=new TextEncoder().encode(c).length;if(n+w>73){s+='\r\n ';n=1}n+=w;s+=c}return s;
 };
 return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//MoonFrame//KR//KO','BEGIN:VEVENT','UID:'+getId(e)+'@moonframe.jssush728.chatgpt.site','DTSTAMP:'+utc(now),'DTSTART:'+utc(e.unix*1000-900000),'DTEND:'+utc(e.unix*1000+600000),'SUMMARY:'+clean(tower(e.t).name+' 달 촬영 준비 · '+when(e.unix).time+' 예상'),'LOCATION:'+clean(spot(e.s).name+' 기준점'),'DESCRIPTION:'+clean(invite(e)+'\n'+placeHref(spot(e.s))+'\n'+url),'URL:'+url,'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:달 촬영 일정 확인','TRIGGER:-PT2H','END:VALARM','END:VEVENT','END:VCALENDAR',''].map(fold).join('\r\n');
}
