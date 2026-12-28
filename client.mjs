import {shots,choose,tower,spot,when,invite,placeHref,ics,getId,shortDay,targets,centered} from './plan.mjs';
import {details,controls,toggle,discovery,source,btn,guide,esc} from './view.mjs';
import {lunarMap,sphere,geometry,drawScene} from './optics.mjs';
const $=s=>document.querySelector(s),canvas=()=>document.createElement('canvas');
const seed=JSON.parse($('#seed').textContent);
const popup=$('dialog'),view=$('#view');
let d=seed.d,now=seed.now,qi=0,id='n',pool=[],e,real=false,minutes=0,animation,timer,clicked=false;
const q=()=>d.questions[qi];
const bg={},balls=new Map();
let map;
function notice(s){clearTimeout(timer);$('#toast').textContent=s;timer=setTimeout(()=>$('#toast').textContent='',3400)}
function show(html){$('#inside').innerHTML=html;if(!popup.open)popup.showModal();popup.scrollTop=0}
function status(s,retry=false){$('#status').innerHTML=esc(s)+(retry?btn('retry','다시 확인'):'')}
function image(src){
 return new Promise((resolve,reject)=>{const a=new Image();a.onload=()=>resolve(a);a.onerror=reject;a.src=src});
}
async function art(){
 try{
   const [n,l,m]=await Promise.all(['/n.webp','/l.webp','/lroc.jpg'].map(image));
   Object.assign(bg,{n,l});map=lunarMap(m,canvas());balls.clear();paint();
 }catch{notice('야경 이미지를 읽지 못했어요.');status('사진을 다시 불러올 수 있어요.',true)}
}
function disk(){
 const key=getId(e);
 if(!balls.has(key)){
   if(balls.size>12)balls.delete(balls.keys().next().value);
   balls.set(key,sphere(e,map,canvas()));
 }
 return balls.get(key);
}
function paint(){
 const c=$('#frame'),g=c.getContext('2d');
 if(!e){g.clearRect(0,0,1254,1254);$('#brackets').hidden=true;return}
 drawScene(g,1254,bg[e.t],disk(),e,real,minutes);
 const r=geometry(e,real,minutes),hint=$('#brackets');
 hint.style.left=100*r.x+'%';hint.style.top=100*r.y+'%';hint.style.width=Math.max(8,200*r.r+4)+'%';
 hint.hidden=!$('.timeline').hidden;
 $('#angle').textContent='예상 구도  /  '+(e.bearing+e.dx+minutes*e.vx).toFixed(1)+'°';
 $('#lens').textContent=real?'상대 크기 근사':'달 확대';
 $('#watch').textContent=when(e.unix+minutes*60).time+'  ·  '+(minutes>0?'+':'')+Math.round(minutes*60)+'초';
 view.setAttribute('aria-valuenow',String(Math.round(e.dx*100)));
 view.setAttribute('aria-valuetext',shortDay(e)+' '+spot(e.s).name);
}
function stop(){
 cancelAnimationFrame(animation);minutes=0;
 $('.timeline').hidden=true;$('#time').value=0;
}
function pick(event){
 stop();e=event;
 $('#result').innerHTML=details(e);
 if(e){
   const metres=e.km*1000*Math.tan(e.radius*Math.PI/180);
   $('#accuracy').textContent='옆으로 약 '+Math.round(metres)+'m 이동하면 달 반지름만큼 달라져요.';
 }else $('#accuracy').textContent='';
 document.querySelectorAll('.actions button,.phototools button,.presets button').forEach(b=>b.disabled=!e);
 for(const b of document.querySelectorAll('.presets button')){
   let state=e?(centered(e)?'center':e.dx<0?'left':'right'):'';
   b.setAttribute('aria-pressed',String(b.dataset.do===state));
 }
 paint();
}
function reset(wish){
 pool=shots(q(),id,now);
 $('#targets').innerHTML=controls(q(),id);
 $('#questions').innerHTML=toggle(qi,0)+toggle(qi,1);
 $('#origin').innerHTML=source(d,q());
 $('#finding').innerHTML=discovery(d,q(),id,now);
 pick(pool.find(z=>getId(z)===wish)||choose(pool,0,true));
}
function aim(x){
 if(!pool.length)return;
 const choice=choose(pool,Math.min(1.7,Math.max(-1.7,x)));
 if(getId(choice)!==getId(e)||minutes)pick(choice);
}
function point(event){
 const r=view.getBoundingClientRect(),x=(event.clientX-r.left)/r.width;
 if(real){real=false;scaleLabel()}
 aim((x-tower(id).x)/.244);
}
function scaleLabel(){
 const b=$('[data-do="scale"]');b.lastChild.textContent=real?'달 확대':'비율 보기';b.setAttribute('aria-pressed',String(real));
}
function sweep(){
 stop();$('.timeline').hidden=false;const start=performance.now();
 function frame(t){
   const u=Math.min(1,(t-start)/6400);minutes=6*u-3;
   $('#time').value=String(Math.round(minutes*60));paint();
   if(u<1)animation=requestAnimationFrame(frame);
 }
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)paint();else animation=requestAnimationFrame(frame);
}
function download(blob,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),45000);
}
function address(){
 const u=new URL('/',location.origin);
 for(const [k,v] of Object.entries({week:d.week,q:qi,shot:getId(e)}))u.searchParams.set(k,v);
 return u.href;
}
async function poster(){
 if(!e||!bg[id]){notice('야경을 불러온 뒤 사진을 저장해 주세요.');return}
 await document.fonts.ready;
 const c=canvas();c.width=1200;c.height=1500;
 const g=c.getContext('2d');g.fillStyle='#080e17';g.fillRect(0,0,1200,1500);
 drawScene(g,1200,bg[id],disk(),e,real);
 g.textAlign='center';g.fillStyle='#fff2d6';g.font='53px Serif,serif';g.fillText('이날, 달 보러 갈래?',600,133);
 g.font='31px Sans,sans-serif';g.fillStyle='#e7dfd3';g.fillText(tower(e.t).name+'  ·  '+(real?'크기 근사':'달 확대')+'  ·  예상 구도',600,204);
 g.font='51px Serif,serif';g.fillStyle='#f5dfb3';g.fillText(when(e.unix).y+'년 '+shortDay(e),600,1302);
 g.font='32px Sans,sans-serif';g.fillStyle='#f5f3ee';g.fillText(spot(e.s).name+'에서 만나요   ·   한국 시각',600,1371);
 g.font='23px Sans,sans-serif';g.fillStyle='#bdc5cd';g.fillText('달을 걸다   /   출처 GenRank.com API   ·   '+d.week+' 측정 주   /   NASA SVS',600,1455);
 const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.94));if(!blob)throw Error();
 download(blob,'달을걸다-'+when(e.unix).date+'.jpg');notice('촬영 약속 사진을 만들었어요.');
}
async function share(){
 const url=address(),text=invite(e);
 if(navigator.share){try{await navigator.share({title:'달을 걸다',url,text});return}catch(err){if(err.name==='AbortError')return}}
 try{await navigator.clipboard.writeText(text+' '+url);notice('장소와 날짜, 같은 구도가 열리는 링크를 복사했어요.')}
 catch{show('<h2>달 보러 갈래?</h2><textarea readonly rows="7">'+esc(text+' '+url)+'</textarea>');$('textarea').select()}
}
function list(){
 const l=pool.map((x,i)=>`<button class="line" data-do="pick${i}"><b>${when(x.unix).y}. ${shortDay(x)}</b><span>${spot(x.s).name} · ${centered(x)?'탑 위':x.dx<0?'왼쪽':'오른쪽'} · ${Math.round(x.lit*100)}%</span></button>`).join('');
 show(`<h2>${tower(id).name} 촬영 후보</h2><p>밝은 면의 비율과 한국 시각입니다. 날짜를 선택하면 구도가 바뀝니다.</p>${source(d,q())}${l||'<p>이 질문과 탑으로는 촬영 후보가 없습니다.</p>'}`)
}
document.addEventListener('click',async ev=>{
 const b=ev.target.closest('[data-do]');if(!b)return;
 const k=b.dataset.do;
 if(k==='guide'){show(guide());return}
 if(k==='close'){popup.close();return}
 if(!view)return;
 clicked=true;
 try{
  if(k==='retry'){location.reload();return}
  if(k==='q0'||k==='q1'){
   if(qi===Number(k[1]))return;
   const prior=new Set(pool.map(x=>x.s));
   qi=Number(k[1]);if(!shots(q(),id,now).length)id=targets.find(t=>shots(q(),t.id,now).length)?.id||id;
   const extra=shots(q(),id,now).filter(x=>!prior.has(x.s)),fav=choose(extra,0,true);
   reset(fav?getId(fav):undefined);
   view.scrollIntoView({block:'nearest'});
   notice((qi?'데이트':'야경')+(fav?' 질문에서 추가된 '+spot(fav.s).name+' 구도입니다.':' 추천 명소로 다시 계산했어요.'));return
  }
  if(k==='tn'||k==='tl'){id=k[1];reset();return}
  if(k==='list'){list();return}
  if(k.startsWith('pick')){pick(pool[Number(k.slice(4))]);popup.close();view.scrollIntoView({block:'nearest'});return}
  if(!e)return;
  if(k==='near'){pick(pool[0]);notice('시간순으로 첫 촬영 후보입니다.')}
  if(k==='center'){pick(choose(pool,0));if(!centered(e))notice('탑 바로 위 후보가 없어 가장 가까운 구도를 골랐어요.')}
  if(k==='left'||k==='right')pick(choose(pool,k==='left'?-.8:.8,true));
  if(k==='sweep')sweep();
  if(k==='stop'){stop();paint()}
  if(k==='scale'){stop();real=!real;scaleLabel();paint();if(real)notice('탑의 높이와 거리로 추정한 달 크기입니다.')}
  if(['map','cal','poster','share'].includes(k)){stop();paint()}
  if(k==='map')window.open(placeHref(spot(e.s)),'_blank','noopener,noreferrer');
  if(k==='poster')await poster();
  if(k==='cal'){download(new Blob([ics(e,address())],{type:'text/calendar;charset=utf-8'}),'moon-'+when(e.unix).date+'.ics');notice('촬영 15분 전부터 시작하는 일정을 만들었어요.')}
  if(k==='share')await share();
 }catch{notice('완료하지 못했어요. 다시 시도해 주세요.')}
});
async function refresh(){
 const p=new URLSearchParams(location.search),shared=p.get('shot'),week=p.get('week');
 const since=setTimeout(()=>status('새 측정 자료를 확인 중입니다. 저장된 구도를 먼저 볼 수 있어요.'),2000);
 const load=async path=>{const r=await fetch(path,{signal:AbortSignal.timeout(12500)});if(!r.ok)throw Error();return r.json()};
 try{
  const res=await load('/api/edition');
  if(shared&&week&&week!==d.week&&!clicked){
    const old=await load('/api/edition?week='+encodeURIComponent(week));
    if(!clicked&&old.data){d=old.data;qi=Number(p.get('q')==='1');id=shared.startsWith('l')?'l':'n';reset(shared)}
  }
  if(!shared&&res.data?.week>d.week&&!clicked){location.reload();return}
  if(shared&&(!e||getId(e)!==shared))status('공유한 시각이 지났거나 이 주의 후보에 없어 새 구도를 보여 드립니다.');
  else if(shared&&week!==res.data?.week)status('공유한 주의 기록입니다. 최신 자료는 첫 화면에서 볼 수 있어요.');
  else if(res.message)status(res.message,true);
  else if(res.data?.week>d.week)status('새 측정 주가 나왔어요.',true);
  else status('');
 }catch{status('새 자료를 확인할 수 없어 저장된 주차를 사용합니다.',true)}
 finally{clearTimeout(since)}
}
if(view){
 const params=new URLSearchParams(location.search),saved=params.get('shot');
 qi=Number(params.get('q')==='1');id=saved?.startsWith('l')?'l':'n';
 if(!saved&&!shots(q(),id,now).length){
   for(const index of [0,1]){const t=targets.find(t=>shots(d.questions[index],t.id,now).length);if(t){qi=index;id=t.id;break}}
 }
 reset(saved);art();refresh();
 view.addEventListener('pointerdown',ev=>{if(ev.button!==0||!e)return;clicked=true;view.setPointerCapture(ev.pointerId);point(ev);view.classList.add('drag')});
 view.addEventListener('pointermove',ev=>{if(view.hasPointerCapture(ev.pointerId))point(ev)});
 view.addEventListener('lostpointercapture',()=>view.classList.remove('drag'));
 view.addEventListener('keydown',ev=>{
  if(!e||!['ArrowLeft','ArrowRight','Home','End'].includes(ev.key))return;
  ev.preventDefault();clicked=true;
  const sorted=[...pool].sort((a,b)=>a.dx-b.dx),i=sorted.indexOf(e);
  pick(sorted[ev.key==='Home'?0:ev.key==='End'?sorted.length-1:Math.min(sorted.length-1,Math.max(0,i+(ev.key==='ArrowLeft'?-1:1)))]);
 });
 $('#time').addEventListener('input',ev=>{cancelAnimationFrame(animation);minutes=ev.target.value/60;paint()});
}
