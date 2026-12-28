import {esc,ok,verdict,fmt,btn,icon,proof,path,rules} from './view.mjs';
import {openMic,makeClip} from './recorder.mjs';
const $=q=>document.querySelector(q),all=q=>[...document.querySelectorAll(q)];
const seed=JSON.parse($('#seed').textContent),{d,id}=seed,c=d.items.find(x=>x.id===id);
const dialog=$('dialog'),panel=$('#actions');
let room=seed.room,mode='ready',startAt,clock,record,url,audio,session,toastTimer,busy=false,generation=0,mine,privateBest;
const key='order-'+d.week+'-'+id;
const show=html=>{$('#inside').innerHTML=html;if(!dialog.open)dialog.showModal();dialog.scrollTop=0};
const toast=s=>{clearTimeout(toastTimer);$('#toast').textContent=s;toastTimer=setTimeout(()=>$('#toast').textContent='',3100)};
const status=(s,retry=false)=>{$('#status').innerHTML=esc(s)+(retry?btn('reload','다시 확인'):'')};
const storage={get(k){try{return localStorage.getItem(k)}catch{}},set(k,v){try{localStorage.setItem(k,String(v))}catch{}}};
function closeAudio(){
 generation++;session?.close();session=null;
 if(url)URL.revokeObjectURL(url);url=null;audio=null;
}
function resultTime(ms){
 $('#timer').innerHTML=fmt(ms)+'<span>초</span>';
 $('#fill').style.transform='scaleX('+Math.min(1,ms/6000)+')';
}
function aim(ms){
 let n=c.syllables*ms/6000;
 for(const line of all('.line')){
  const len=line.textContent.replace(/[^가-힣]/g,'').length;
  line.classList.toggle('lit',n>=0&&n<len);n-=len;
 }
}
function board(){
 if(!room)return;
 const a=room.entries,f=a.filter(ok).sort((a,b)=>a.ms-b.ms||a.seat-b.seat),best=f[0];
 const caption=best?best.seat+'번의 '+fmt(best.ms)+'초를 이겨보세요.':a[0].stumble?a[0].stumble+'번째 줄에서 꼬였대요. 너는?':'첫 성공에 도전하세요.';
 $('#against').innerHTML=btn('board',esc(caption)+' &nbsp;·&nbsp; 기록표','','cup');
 const count=c.lines.map((t,i)=>a.filter(r=>r.stumble===i+1).length),max=Math.max(...count);
 const weak=count.flatMap((v,i)=>v===max?[i+1]:[]);
 $('#room').innerHTML=`<section class="ranking"><div class="row"><h2>우리끼리 기록표</h2>${btn('refresh','새로고침','outline','refresh')}</div>
 <p>${a.length}번 도전 중 ${f.length}번 성공 · 직접 판정 · 24회 한정</p>
 ${max?`<div class="trap"><b>제일 많이 꼬인 곳</b> ${weak.join(' · ')}번째 줄, ${max}회${weak.length===1?'　“'+esc(c.lines[weak[0]-1])+'”':''}</div>`:''}
 <ol>${[...f,...a.filter(e=>!ok(e))].map(e=>`<li class="${mine===e.seat?'me':''}"><span>${e.seat}번 손님${mine===e.seat?' · 나':''}</span><strong>${e===best?'최고 기록':verdict(e)}</strong><b>${fmt(e.ms)}초</b></li>`).join('')}</ol>
 <div class="row">${btn('invite','친구 부르기','dark','share')}<a href="${path('play',id)}">새 방 시작</a></div>
 <p class="micro">생성 후 7일 동안 링크를 아는 사람에게만 보여요. 한 사람도 여러 번 기록할 수 있어요.</p></section>`;
}
function ready(){
 closeAudio();stopFrame();record=null;mode='ready';document.body.dataset.mode=mode;
 privateBest=Number(storage.get(key))||null;
 $('#best').textContent=privateBest?'내 최고 '+fmt(privateBest)+'초':'6초 안에 네 줄을 소리 내어 읽기';
 resultTime(6000);aim(-1);
 panel.innerHTML=`<div class="playrow">${btn('start','6초 도전 시작','dark','clock')}${btn('mic','녹음 도전','outline','mic')}</div><p class="hint">다 읽으면 한 번 더 누르세요. 발음은 직접 판정해요.</p>`;
 board();
}
function stopFrame(){cancelAnimationFrame(clock);all('.line').forEach(n=>n.classList.remove('lit'))}
function start(){
 if(mode!=='ready')return;
 mode='running';document.body.dataset.mode=mode;
 panel.innerHTML=`<div class="playrow">${btn('stop','다 읽었어요','dark','stop')}${btn('cancel','취소','outline')}</div><p class="hint">${session?'녹음 중 · ':''}순서대로 끝까지 읽고 누르세요.</p>`;
 if($('#words').getBoundingClientRect().top<0||panel.getBoundingClientRect().bottom>innerHeight)$('#words').scrollIntoView({block:'start'});
 try{session?.start()}catch{closeAudio();toast('녹음을 시작할 수 없어 시간만 잽니다.')}
 startAt=performance.now();
 const move=()=>{
  const ms=performance.now()-startAt;
  if(ms>=30000)return finish(30000);
  if(ms<6000){resultTime(6000-ms);$('#best').textContent=session?'녹음 중 · 남은 시간':'남은 시간'}
  else {resultTime(ms);$('#fill').style.transform='scaleX(0)';$('#best').textContent='6초 지났어요 · 경과 시간'}
  aim(ms);clock=requestAnimationFrame(move);
 };
 move();
}
async function finish(ms=Math.ceil(performance.now()-startAt)){
 if(mode!=='running'||ms<250)return;
 stopFrame();mode='judge';document.body.dataset.mode=mode;
 record={ms:Math.min(Math.ceil(ms/10)*10,30000),stumble:0};
 resultTime(record.ms);
 $('#best').textContent=ms<=6000?'시간 안에 읽었어요.':'시간 초과';
 panel.innerHTML=`<div class="playrow">${btn('clear','안 틀렸어요','dark')}${btn('wrong','꼬였어요','outline')}</div><div id="replay"></div><p class="hint">마지막까지 정확히 읽었는지 직접 골라 주세요.</p>`;
 if(session){
  const s=session,marker=generation;session=null;
  try{const blob=await s.stop();if(generation!==marker)return;audio=blob;url=URL.createObjectURL(blob);replay()}
  catch{if(generation===marker)toast('음성이 남지 않았어요. 기록은 유효합니다.')}
 }
}
function replay(){
 if(!url||!$('#replay'))return;
 $('#replay').innerHTML=`<div class="listen"><audio src="${url}" controls preload="metadata"></audio>${btn('slow','0.8배속','outline')}</div>
 <div class="minirow">${mode==='done'?btn('clip','세로 영상 저장','','camera'):''}${btn('original','음성 저장')}${btn('forget','녹음 지우기')}</div>`;
}
function judge(stumble){
 if(mode!=='judge'||!record)return;
 record.stumble=stumble;mode='done';document.body.dataset.mode=mode;
 const success=ok(record),improved=success&&(!privateBest||record.ms<privateBest);
 if(improved){privateBest=record.ms;storage.set(key,record.ms)}
 const other=room?.entries.filter(ok).sort((a,b)=>a.ms-b.ms)[0];
 $('#best').textContent=success?(improved?'내 최고 기록!':'6초 성공!'):verdict(record);
 const margin=6000-record.ms;
 const line=stumble?'“'+esc(c.lines[stumble-1])+'”에서 꼬였어요.':other&&success?
  (other.ms===record.ms?'최고 기록과 동점!':fmt(Math.abs(record.ms-other.ms))+'초 '+(record.ms<other.ms?'앞섰어요!':'차이예요.')):
  margin>=0?fmt(margin)+'초 남기고 성공!':fmt(-margin)+'초만 줄이면 성공!';
 panel.innerHTML=`<div class="outcome">${line} <span>초당 약 ${(c.syllables*1000/record.ms).toFixed(1)}음절 페이스</span></div>
 <div class="playrow" id="posting">${btn('post',room?'기록표에 올리기':'기록 걸고 친구 도전','dark','cup')}${btn('again','다시 하기','outline','refresh')}</div>
 <p class="hint">올리면 링크로 시간·틀린 줄만 7일간 공개돼요. 음성은 제외돼요.</p>
 <div id="replay"></div><div class="minirow">${btn('card','결과 사진 저장','','camera')}${btn('menu','다음 주문 고르기')}</div>`;
 replay();
}
async function request(path,opts={}){
 const r=await fetch(path,{...opts,signal:AbortSignal.timeout(9500)}),data=await r.json();
 if(!r.ok)throw new Error(data.message||'잠시 후 다시 시도해 주세요.');return data;
}
function invite(){
 const me=room.entries.find(z=>z.seat===mine)||room.entries[0];
 const message=(me.stumble?'나 “'+c.lines[me.stumble-1]+'”에서 꼬였어.':fmt(me.ms)+'초 걸렸어.')+' 너 이거 6초 안에 돼?';
 const u=location.origin+'/r/'+room.id+'/';
 show(`<h2>같은 주문으로 한판?</h2><blockquote>${esc(message)}</blockquote><p>${esc(c.lines.join(' '))}</p>
 <div class="playrow">${btn('copy','초대장 복사','dark')}${navigator.share?btn('native','공유','outline','share'):''}</div>
 <textarea id="inviteText" rows="3" readonly>${esc(message+' '+u)}</textarea><p class="micro">같은 링크에서 친구 기록도 확인해요. 음성은 포함되지 않습니다.</p>${btn('board','기록표 보기','outline','cup')}`)
}
async function post(){
 if(!record||mode!=='done'||busy)return;busy=true;
 const b=$('[data-a="post"]');
 b.disabled=true;b.textContent='기록 등록 중…';
 try{
  const data=await request('/api/room',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({item:c.id,week:d.week,id:room?.id,ms:record.ms,stumble:record.stumble})});
  room=data.room;mine=data.seat;storage.set('seat-'+room.id,mine);
  history.replaceState(null,'','/r/'+room.id+'/');
  $('#posting').innerHTML=btn('invite','초대장 보내기','dark','share')+btn('again','다시 하기','outline','refresh');
  board();invite();
 }catch(err){b.disabled=false;b.textContent='다시 올리기';toast(err.name==='Error'?err.message:'연결이 느려요. 기록표부터 확인해 주세요.')}
 finally{busy=false}
}
async function reloadRoom(silent){
 if(!room)return;
 try{const r=await request('/api/room?id='+room.id);if(r.room.entries.length>=room.entries.length){room=r.room;board()};if(!silent)toast('기록표를 확인했어요.')}
 catch{if(!silent)toast('기록표를 불러오지 못했어요. 마감 여부를 확인하세요.')}
}
function menu(){
 show(`<h2>어떤 주문을 읽을까요?</h2><p>${proof(c)}</p>
 ${d.items.map(x=>`<a href="${path('play',x.id)}" class="menuitem"><img src="/food/${x.id}.webp" alt=""><span><b>${x.label} · ${x.syllables}음절</b><small>${esc(x.lines.slice(0,2).join(' '))}</small></span></a>`).join('')}
 <p class="micro">메뉴를 바꾸면 녹음이 지워집니다. 도전방과 별도로 이 주의 최신 주문부터 시작해요.</p>`);
}
function save(blob,file){
 if(!blob)throw Error('저장할 파일이 없어요.');
 const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=file;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);
}
async function card(){
 await document.fonts.ready;
 const cvs=document.createElement('canvas');cvs.width=1080;cvs.height=1350;
 const g=cvs.getContext('2d'),t=(s,x,y,z,col,max=918)=>{g.fillStyle=col;g.font=z+'px Heavy, Sans, sans-serif';g.fillText(s,x,y,max)};
 const ink='#161513',red='#df301b',bg='#fff9ed';g.fillStyle=bg;g.fillRect(0,0,1080,1350);
 const img=$('.poster img');if(img.naturalWidth){const k=img.naturalWidth/1080;g.drawImage(img,0,img.naturalHeight*.30,img.naturalWidth,320*k,0,0,1080,320)}
 g.fillStyle=ink;g.fillRect(0,0,1080,102);t('안 씹고 6초    /    '+c.label+' 주문',70,70,49,bg);
 g.fillStyle=red;g.fillRect(0,320,1080,191);
 t(fmt(record.ms)+'초',66,459,125,bg,510);t(verdict(record),616,448,63,bg,390);
 c.lines.forEach((s,i)=>t(s,68,663+i*128,108,i%2?red:ink));
 g.fillStyle=ink;g.fillRect(70,1116,940,5);t('너는 한 번에 돼?',70,1213,72,ink);
 t('출처 GenRank.com API · '+d.week+' 측정 주 · 직접 판정',70,1302,34,ink);
 save(await new Promise(r=>cvs.toBlob(r,'image/jpeg',.95)),'안씹고6초-'+c.label+'.jpg');
}
async function clip(b){
 if(busy||!audio)return;busy=true;const initial=b.innerText;
 $('audio')?.pause();b.disabled=true;const gen=generation;
 try{const out=await makeClip({audio,lines:c.lines,label:c.label,seconds:record.ms/1000,ok:ok(record),week:c.week,onProgress:x=>b.textContent='제작 '+Math.round(x*100)+'%'});
  if(gen===generation)save(out.blob,'안씹고6초-'+c.label+'.'+out.ext)
 }catch{toast('이 기기에서 영상 저장이 어렵습니다. 음성 저장을 이용해 주세요.')}
 finally{busy=false;b.disabled=false;b.textContent=initial}
}
async function beginRecord(b){
 dialog.close();busy=true;mode='waiting';const g=generation;
 panel.innerHTML=`<p>마이크 사용 권한을 확인 중이에요. ${btn('abort','취소','outline')}</p>`;
 try{
  const opened=await openMic();if(g!==generation){opened.close();return}
  session=opened;mode='ready';start();
 }catch{if(g===generation){ready();toast('마이크 없이도 시작 버튼으로 시간을 잴 수 있어요.')}}finally{busy=false}
}
document.addEventListener('click',async ev=>{
 const b=ev.target.closest('[data-a]');if(!b)return;const a=b.dataset.a;
 if(a==='abort'){busy=false;ready();return}
 if(busy){toast('처리 중입니다. 잠시만 기다려 주세요.');return}
 if(a==='close'){dialog.close();return}
 if(mode==='running'){if(a==='stop')finish();else if(a==='cancel')ready();return}
 if(a==='how'){show(rules());return}
 if(!c)return;
 try{
  if(a==='menu')menu();
  if(a==='reload')location.reload();
  if(a==='start')start();
  if(a==='mic')show(`<h2>내 목소리로 도전</h2><p>마이크 권한이 허용되면 즉시 시작합니다. 끝을 누르면 녹음을 멈추고 다시 들을 수 있어요.</p><p>음성은 이 브라우저에서만 처리합니다. 다시 시작하거나 떠나면 지워져요. 영상이나 음성을 저장하면 그 파일은 기기에 남습니다.</p>${btn('agree','마이크 켜고 바로 시작','dark wide','mic')}`);
  if(a==='agree')await beginRecord();
  if(a==='clear')judge(0);
  if(a==='wrong')show(`<h2>어디서 처음 꼬였어요?</h2><p>이 줄만 기록표에 표시돼요.</p>${c.lines.map((s,i)=>btn('line'+(i+1),(i+1)+'　'+esc(s),'choice')).join('')}`);
  if(a.startsWith('line')){dialog.close();judge(Number(a.at(-1)))}
  if(a==='again')ready();
  if(a==='slow'){const n=$('audio');n.playbackRate=n.playbackRate===.8?1:.8;b.textContent=n.playbackRate===.8?'원래 속도':'0.8배속';await n.play()}
  if(a==='forget'){closeAudio();$('#replay').innerHTML='';toast('임시 녹음을 지웠어요.')}
  if(a==='original')save(audio,'내주문.'+(audio.type.includes('mp4')?'m4a':audio.type.includes('ogg')?'ogg':'webm'));
  if(a==='clip')await clip(b);
  if(a==='card')await card();
 if(a==='post')await post();
  if(a==='invite')invite();
  if(a==='board'){dialog.close();await reloadRoom(true);$('#room').scrollIntoView({block:'start'})}
  if(a==='refresh')await reloadRoom(false);
  if(a==='copy'){const t=$('#inviteText');try{await navigator.clipboard.writeText(t.value);b.textContent='복사 완료'}catch{t.select();b.textContent='선택한 문구 복사하기'}}
  if(a==='native'){const t=$('#inviteText').value;const i=t.lastIndexOf(' ');await navigator.share({title:'안 씹고 6초',text:t.slice(0,i),url:t.slice(i+1)})}
 }catch(err){if(err.name!=='AbortError')toast('완료하지 못했어요. 한 번 더 시도해 주세요.')}
});
if(panel&&c){
 if(room)mine=Number(storage.get('seat-'+room.id));
 ready();
 document.addEventListener('keydown',ev=>{
   if(ev.code!=='Space'||ev.repeat||dialog.open||busy||ev.altKey||ev.metaKey||ev.ctrlKey||ev.target.closest('audio,input,textarea'))return;
   if(mode==='running'){ev.preventDefault();finish()}
   else if(mode==='ready'&&!ev.target.closest('button,a')){ev.preventDefault();start()}
 });
 window.addEventListener('pagehide',()=>{closeAudio();stopFrame()});
 window.addEventListener('pageshow',ev=>{if(ev.persisted)ready()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&['running','waiting'].includes(mode)){ready();busy=false;toast('화면을 떠나 측정을 취소했어요.')}});
 setInterval(()=>{if(room&&!document.hidden&&mode!=='running'&&!busy&&!dialog.open)reloadRoom(true)},20000);
 if(!room){
  const slow=setTimeout(()=>status('새 주문을 확인하는 중이에요. 지금도 시작할 수 있어요.'),1800);
  request('/api/edition').then(r=>{if(r.week>d.week)status('새 주문이 나왔어요.',true);else status(r.message||'',!!r.message)}).catch(()=>status('새 주문을 받지 못해 저장한 주문을 표시합니다.',true)).finally(()=>clearTimeout(slow));
 }
}
