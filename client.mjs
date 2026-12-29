import {compare,firstChoice,eventFor,reference,evening,label,pickText,qname,notes,inviteText,catalog,filterNights} from './night.mjs';
import {intro,questionButtons,reason,icon,bothSources} from './view.mjs';
import {shots,choose,tower,spot,when,placeHref,ics,getId,shortDay,targets,centered} from './plan.mjs';
import {details,controls,discovery,source,btn,guide,esc} from './view.mjs';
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
 hint.hidden=!!inv||!$('.timeline').hidden;
 $('.dragtip')?.toggleAttribute('hidden',!$('.timeline').hidden);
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
let until=23,inv=seed.inv||null,selected=0,alt=null,note=0,mode='evening',busy=false,composer=false;
const storage={
 read(){try{return JSON.parse(localStorage.getItem('moon-sent')||'[]').filter(v=>v.expires>Date.now()).slice(0,15)}catch{return []}},
 save(obj){try{localStorage.setItem('moon-sent',JSON.stringify([obj,...this.read().filter(v=>v.id!==obj.id)].slice(0,15)));return true}catch{return false}}
};
const sent=()=>inv&&storage.read().some(v=>v.id===inv.id);
const roomURL=v=>location.origin+'/i/'+v.id+'/';
const available=()=>catalog(d,now);
const cmp=()=>compare(d,id,now,until);
const correctTime=z=>new Date((z.unix+32400)*1000).toISOString().slice(11,19);
const eventsFor=v=>v.choices.map(c=>eventFor(d,c,v.expires/1000-30*86400));
const reveal=()=>{if(view&&(view.getBoundingClientRect().bottom<100||view.getBoundingClientRect().top>innerHeight-100))view.scrollIntoView({block:'center'})};
function swapQuestion(which){
 const a=cmp().options[which],first=a.first;
 qi=which;
 reset(first&&getId(first));
 if(!first)notice('이 조건에 맞는 첫 저녁이 없어 같은 질문의 다른 구도를 보여 드려요.');
 reveal();
}
function pick(event){
 stop();e=event;
 $('#result').innerHTML=details(e);
 if(e){
  const metres=e.km*1000*Math.tan(e.radius*Math.PI/180);
  $('#accuracy').textContent='계산 시각 '+correctTime(e)+' · 방위 '+e.bearing.toFixed(1)+'° · 약 '+e.km.toFixed(1)+'km · 옆으로 약 '+Math.round(metres)+'m 이동하면 달 반지름만큼 달라져요.';
 }else $('#accuracy').textContent='';
 if(!inv)$('#questions').innerHTML=questionButtons(cmp(),qi,e);
 $('#origin').innerHTML=inv?source(d,q())+' · '+qname[qi]+' 추천 기준':bothSources(d);
 if(!inv&&e&&!cmp().options.some(o=>o.first?.unix===e.unix)){
  const extra=document.createElement('span');extra.className='mydate';extra.textContent='내가 고른 밤  ·  '+qname[qi]+' 추천지';
  $('#result').prepend(extra);
 }
 document.querySelectorAll('.actions .primary,.toolrow button,.phototools button').forEach(b=>b.disabled=!e);
 paint();
}
function reset(wish){
 pool=shots(q(),id,now);
 $('#targets').innerHTML=controls(q(),id);
 $('.lead').innerHTML=intro(d,cmp(),id);
 $('#finding').innerHTML=discovery(d,q(),id,now);
 pick(pool.find(z=>getId(z)===wish)||cmp().options[qi].first||choose(pool,0,true));
}
function setNight(x){
 qi=x.qs.includes(qi)?qi:x.qs[0];id=x.t;reset(getId(x));reveal();
}
function suggestion(){
 const other=cmp().options[1-qi]?.first;
 if(other&&getId(other)!==getId(e)&&when(other.unix).date!==when(e.unix).date&&cmp().options[qi]?.first?.unix===e.unix)return reference(other,1-qi);
 if(evening(e)&&'토일'.includes(when(e.unix).day)){
  const w=filterNights(available(),'weekend').find(v=>when(v.unix).date!==when(e.unix).date);
  if(w)return reference(w,w.qs[0]);
 }
 const z=available().find(x=>getId(x)!==getId(e)&&centered(x)&&evening(x)&&Number(when(x.unix).time.slice(0,2))<until&&when(x.unix).date!==when(e.unix).date);
 return z?reference(z,z.qs[0]):null;
}
function moonThumb(z,size=72){
 if(!z)return '';
 const a=canvas();a.width=size;a.height=size;
 const g=a.getContext('2d');
 g.drawImage(sphere(z,map,canvas(),size),0,0,size,size);
 return `<img width="34" height="34" alt="" src="${a.toDataURL('image/png')}">`;
}
function row(z){
 return `${moonThumb(z)}<span><b>${shortDay(z)}</b><small>${spot(z.s).name} · ${tower(z.t).name} ${label(z)}</small></span>`;
}
function chooseList(filter='evening',adding=false){
 mode=filter;composer=adding;
 const events=available();
 const rows=filterNights(events,mode).filter(z=>!adding||getId(z)!==getId(e));
 show(`<h2>${adding?'다른 하루도 제안할까요?':'어떤 밤이 좋아요?'}</h2>
 <div class="modes">${[['evening','저녁'],['weekend','주말 저녁'],['high','탑 위 저녁'],['bright','밝은 달'],['all','전체']].map(([key,txt])=>`<button data-do="mode-${key}" aria-pressed="${mode===key}">${txt}</button>`).join('')}</div>
 <p class="micro">${mode==='bright'?'밝은 면 95% 이상 · 새벽 포함':mode==='all'?'새벽 포함 · 전체':'저녁 6시부터 11시 전'+(mode==='weekend'?' · 토·일':'')} · 한국 시각 · ${rows.length}개</p>
 ${adding?btn('compose','초대장으로 돌아가기','','textlink'):''}
 ${rows.map(z=>`<button class="option" data-do="select-${getId(z)}">${row(z)}<span class="phase">${Math.round(z.lit*100)}%</span></button>`).join('')||'<p>이 시간대에 맞는 달이 없어요. 전체를 눌러 보세요.</p>'}
 <p class="micro">야경·데이트 두 질문의 중복을 뺀 결과입니다. 출입과 시야는 별도 확인이 필요해요.</p>${bothSources(d)}`);
}
function compose(){
 const second=alt&&eventFor(d,alt,now);
 const many=available().length>1;
 show(`<p class="kicker">달을 걸다　/　한 사람에게</p><h2>초대장 만들기</h2>
 <p class="fine">함께 갈 수 있는 밤을 골라 주세요. 두 개를 보내면 친구가 하나를 고를 수 있어요.</p>
 <div class="option">${row(e)}<small>첫째</small></div>
 ${second?`<div class="option">${row(second)}${btn('remove','빼기','','textlink')}</div>`:''}
 ${many?btn('add',second?'두 번째 밤 바꾸기':'다른 밤도 제안하기','calendar','textlink'):''}
 <label for="note">건네고 싶은 한마디</label>
 <select id="note">${notes.map((s,i)=>`<option value="${i}" ${i===note?'selected':''}>${s}</option>`).join('')}</select>
 <p class="micro">링크를 아는 사람이 30일간 열 수 있어요. 한 사람에게만 보내세요. 첫 답장으로 확정돼요.</p>
 ${btn('make','초대 링크 만들기','letter','gold wide')}<div class="feedback" role="status"></div>`);
 $('#note').onchange=ev=>note=Number(ev.target.value);
}
async function api(data){
 const isGet=typeof data==='string';
 const result=await fetch('/api/invite'+(isGet?'?id='+encodeURIComponent(data):''),{signal:AbortSignal.timeout(12000),cache:'no-store',...(isGet?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})});
 const r=await result.json();
 if(!result.ok)throw new Error(r.message||'연결이 원활하지 않아요. 한 번 더 시도해 주세요.');
 return r;
}
let outgoing;
function envelope(v,saved){
 outgoing=v;
 const u=roomURL(v),events=eventsFor(v);
 show(`<p class="kicker">달을 걸다　/　초대장</p><h2>${notes[v.note]}</h2>
 ${events.filter(Boolean).map(z=>`<div class="option">${row(z)}</div>`).join('')}
 <p class="fine">링크를 복사해서 한 사람에게 보내세요. ${saved?'이 브라우저의 ‘내 초대장’에서 답장을 확인하세요.':'저장이 차단되어 있어요. 답장을 보려면 이 주소를 저장하세요.'}</p>
 <div class="actions">${btn('copy','초대 문구 복사','link','primary')}${navigator.share?btn('native','공유','send','other'):''}</div>
 <a class="fullink" href="${u}">내 초대장 열기</a><p class="micro">링크 유효 기간 30일 · 상대가 열면 날짜를 고를 수 있어요. 다른 기기에서 답장을 보려면 이 주소를 보관하세요.</p><div class="feedback" role="status"></div>`);
}
async function sendLink(v,native){
 const url=roomURL(v),text=inviteText(d,v,eventsFor(v));
 if(native&&navigator.share)try{await navigator.share({url,text,title:notes[v.note]});return}catch(err){if(err.name==='AbortError')return}
 try{await navigator.clipboard.writeText(text+'\n'+url);if($('.feedback'))$('.feedback').textContent='문구와 주소를 복사했어요. 대화창에 붙여 넣으세요.';else notice('초대 문구와 주소를 복사했어요.')}
 catch{show('<h2>초대 문구 복사</h2><textarea rows="8" readonly>'+esc(text+'\n'+url)+'</textarea>');$('textarea').select()}
}
async function letters(){
 const a=storage.read();
 show(`<h2>내 초대장</h2><p class="fine">이 브라우저에서 30일 안에 만든 초대장 중 최근 15개가 보여요.</p><div id="mine">${a.length?'답장을 확인 중입니다.':'아직 보낸 초대장이 없어요.'}</div><a class="fullink" href="/">새로운 밤 고르기</a>`);
 if(!a.length)return;
 const fresh=await Promise.all(a.map(v=>api(v.id).catch(()=>({...v,unavailable:true}))));
 if(!$('#mine'))return;
 $('#mine').innerHTML=fresh.map(v=>`<a href="${roomURL(v)}" class="option"><span><b>${esc(notes[v.note]||'달 약속')}</b><small>${v.unavailable?'연결을 확인해 주세요':v.reply===null?'답장 기다리는 중':v.reply===-1?'다음 기회에':(v.reply+1)+'번째 밤으로 확정'}</small></span>${icon('letter')}</a>`).join('');
}
function showInvitation(){
 const arr=eventsFor(inv),choice=inv.choices[selected];
 const chosen=arr[selected];
 if(!chosen){status('저장된 날짜가 없어요. 홈에서 다른 밤을 골라 주세요.');return}
 qi=choice.q;id=chosen.t;
 const mine=sent(),done=inv.reply!==null,passed=arr.every(z=>!z||z.unix<=Date.now()/1000);
 const text=passed?'이 초대의 시간이 지났어요.':done?inv.reply===-1?'이번에는 쉬어 가기로 했어요.':'이날, 같이 달 보러 가요.':mine?'친구의 답장을 기다리고 있어요.':arr.length>1?'함께 보고 싶은 밤을 골라 주세요.':'이날, 시간 어때요?';
 $('#introline').textContent=text;
 $('#alternatives').innerHTML=!done&&arr.length>1?arr.map((z,i)=>`<button class="choice" data-do="option${i}" aria-pressed="${i===selected}"><span>${spot(z.s).name}</span><strong>${shortDay(z)}</strong></button>`).join(''):'';
 pick(chosen);
 $('#decision').innerHTML=passed||done?`<a class="fullink" href="/">새로운 달 약속 만들기</a>`:mine?`<div class="actions">${btn('resend','초대 링크 복사','link','primary')}${btn('update','답장 확인','swap','other')}</div>`:`<div class="actions">${btn('accept',chosen.unix<=Date.now()/1000?'이미 지난 밤':'이날 같이 가자','moon','primary')}${btn('decline','다음에','','other')}</div><p class="micro">답장을 확정하면 이 링크에서 둘 다 볼 수 있어요.</p>`;
 if($('[data-do="accept"]'))$('[data-do="accept"]').disabled=chosen.unix<=Date.now()/1000;
}
async function poll(manual=false){
 if(!inv||busy)return;
 try{const v=await api(inv.id);
 if(v.reply!==inv.reply||manual){
  inv=v;if(inv.reply>=0&&inv.reply!==null)selected=inv.reply;
  if(popup.open)popup.close();showInvitation();
  if(inv.reply!==null)notice('답장이 도착했어요.');else if(manual)notice('아직 답장을 기다리고 있어요.');
 }
 }catch(err){if(manual)notice(err.message)}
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
 g.textAlign='center';g.fillStyle='#fff2d6';g.font='53px Serif,serif';g.fillText(inv?notes[inv.note]:notes[note],600,133);
 g.font='31px Sans,sans-serif';g.fillStyle='#e7dfd3';g.fillText(tower(e.t).name+'  ·  '+(real?'크기 근사':'달 확대')+'  ·  예상 구도',600,204);
 g.font='51px Serif,serif';g.fillStyle='#f5dfb3';g.fillText(when(e.unix).y+'년 '+shortDay(e),600,1302);
 g.font='32px Sans,sans-serif';g.fillStyle='#f5f3ee';g.fillText(spot(e.s).name+'에서 만나요   ·   한국 시각',600,1371);
 g.font='23px Sans,sans-serif';g.fillStyle='#bdc5cd';g.fillText('달을 걸다   /   출처 GenRank.com API   ·   '+d.week+' 측정 주   /   NASA SVS',600,1455);
 const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.94));if(!blob)throw Error();
 download(blob,'달을걸다-'+when(e.unix).date+'.jpg');notice('초대장 이미지를 만들었어요.');
}
document.addEventListener('click',async ev=>{
 const b=ev.target.closest('[data-do]');if(!b||busy)return;
 const k=b.dataset.do;
 if(k==='guide'){show(guide());return}
 if(k==='close'){popup.close();return}
 if(k==='letters'){await letters();return}
 if(!view)return;
 clicked=true;
 try{
  if(k==='retry'){location.reload();return}
  if(inv){
   if(k==='option0'||k==='option1'){selected=Number(k.slice(-1));showInvitation();return}
   if(k==='resend'){await sendLink(inv,false);return}
   if(k==='update'){await poll(true);return}
   if(k==='accept'||k==='decline'){
    const yes=k==='accept';
    show(`<h2>${yes?'이날로 약속할까요?':'다음에 만나기로 할까요?'}</h2>
    ${yes?`<div class="option">${row(e)}</div>`:''}<p>답장이 둘에게 표시돼요. 확정한 뒤에는 바꿀 수 없어요.</p><div class="actions">${btn('reply'+(yes?selected:-1),'답장 확정','letter','primary')}${btn('close','취소','','other')}</div><div class="feedback" role="status"></div>`);return
   }
   if(k.startsWith('reply')){
    busy=true;b.disabled=true;
    inv=await api({id:inv.id,reply:Number(k.slice(5))});
    if(inv.reply>=0)selected=inv.reply;
    showInvitation();popup.close();notice('답장을 보냈어요.');return
   }
  }else{
   if(k==='q0'||k==='q1'){if(popup.open)popup.close();swapQuestion(Number(k[1]));return}
   if(k==='until'||k==='switchlimit'){
    if(popup.open)popup.close();until=until===23?22:23;reset();notice('저녁 6시부터 밤 '+(until-12)+'시 전까지 다시 계산했어요.');return
   }
   if(k==='why'){show(reason(d,id,now,until));return}
   if(k==='tn'||k==='tl'){id=k[1];reset();return}
   if(k==='list'){chooseList();return}
   if(k.startsWith('mode-')){chooseList(k.slice(5),composer);return}
   if(k.startsWith('select-')){
    const z=available().find(x=>getId(x)===k.slice(7));if(!z)return;
    if(composer){alt=reference(z,z.qs.includes(qi)?qi:z.qs[0]);compose()}else{popup.close();setNight(z)}
    return
   }
   if(k==='share'&&e){stop();paint();alt=suggestion();compose();return}
   if(k==='add'){chooseList('evening',true);return}
   if(k==='remove'){alt=null;compose();return}
   if(k==='compose'){compose();return}
   if(k==='make'){
    busy=true;b.disabled=true;
    const v=await api({week:d.week,choices:[reference(e,qi),...(alt?[alt]:[])],note});
    envelope(v,storage.save(v));return
   }
   if(k==='copy'||k==='native'){await sendLink(outgoing,k==='native');return}
  }
  if(!e)return;
  if(k==='sweep')sweep();
  if(k==='stop'){stop();paint()}
  if(k==='scale'){stop();real=!real;scaleLabel();paint();if(real)notice('탑의 높이와 거리로 추정한 달 크기입니다.')}
  if(['map','cal','poster','share'].includes(k)){stop();paint()}
  if(k==='map')window.open(placeHref(spot(e.s)),'_blank','noopener,noreferrer');
  if(k==='poster')await poster();
  if(k==='cal'){download(new Blob([ics(e,address())],{type:'text/calendar;charset=utf-8'}),'moon-'+when(e.unix).date+'.ics');notice('예상 시각 15분 전부터 시작하는 일정을 만들었어요.')}
 }catch(err){
  const message=err.message&&/[가-힣]/.test(err.message)?err.message:'완료하지 못했어요. 다시 시도해 주세요.';
  if(popup.open&&$('.feedback'))$('.feedback').textContent=message;else notice(message);
 }finally{if(busy)b.disabled=false;busy=false}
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
 if(inv){
  const arr=eventsFor(inv);
  selected=inv.reply!==null&&inv.reply>=0?inv.reply:Math.max(0,arr.findIndex(z=>z&&z.unix>Date.now()/1000));
  showInvitation();art();
  setInterval(()=>{if(!document.hidden&&inv.reply===null)poll()},15000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&inv.reply===null)poll()});
 }else{
 const params=new URLSearchParams(location.search),saved=params.get('shot'),choice=firstChoice(d,now);
 until=params.get('until')==='22'?22:23;
 const custom=params.has('q')||params.has('until');
 qi=params.has('q')?Number(params.get('q')==='1'):(custom?compare(d,'n',now,until).early:choice?.q??0);id=(saved||(!custom&&choice?.shot)||'n').startsWith('l')?'l':'n';
 reset(saved||(!custom&&choice?.shot));art();refresh();
 view.addEventListener('pointerdown',ev=>{if(ev.button!==0||!e)return;clicked=true;view.setPointerCapture(ev.pointerId);point(ev);view.classList.add('drag')});
 view.addEventListener('pointermove',ev=>{if(view.hasPointerCapture(ev.pointerId))point(ev)});
 view.addEventListener('lostpointercapture',()=>view.classList.remove('drag'));
 view.addEventListener('keydown',ev=>{
  if(!e||!['ArrowLeft','ArrowRight','Home','End'].includes(ev.key))return;
  ev.preventDefault();clicked=true;
  const sorted=[...pool].sort((a,b)=>a.dx-b.dx),i=sorted.indexOf(e);
  pick(sorted[ev.key==='Home'?0:ev.key==='End'?sorted.length-1:Math.min(sorted.length-1,Math.max(0,i+(ev.key==='ArrowLeft'?-1:1)))]);
 });
 }
 $('#time').addEventListener('input',ev=>{cancelAnimationFrame(animation);minutes=ev.target.value/60;paint()});
}
