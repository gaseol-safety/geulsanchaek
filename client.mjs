import {judge} from './judge.mjs';
import {prepare,listen,unload,loaded,instantAvailable,instant} from './listen.mjs';
import {esc,ok,verdict,fmt,btn,icon,proof,path,rules} from './view.mjs';
import {openMic,makeClip} from './recorder.mjs';
const $=q=>document.querySelector(q),all=q=>[...document.querySelectorAll(q)];
const seed=JSON.parse($('#seed').textContent),{d,id}=seed,c=d.items.find(x=>x.id===id);
const dialog=$('dialog'),panel=$('#actions');
let room=seed.room,mode='ready',startAt,clock,record,url,audio,session,toastTimer,busy=false,generation=0,mine,privateBest;
const key='voice-order-'+d.week+'-'+id;
const show=html=>{$('#inside').innerHTML=html;if(!dialog.open)dialog.showModal();dialog.scrollTop=0};
const toast=s=>{clearTimeout(toastTimer);$('#toast').textContent=s;toastTimer=setTimeout(()=>$('#toast').textContent='',3100)};
const status=(s,retry=false)=>{$('#status').innerHTML=esc(s)+(retry?btn('reload','다시 확인'):'')};
const storage={get(k){try{return localStorage.getItem(k)}catch{}},set(k,v){try{localStorage.setItem(k,String(v))}catch{}}};
function closeAudio(){
 generation++;speech?.close();speech=null;session?.close();session=null;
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
 <p>${a.length}번 도전 중 ${f.length}번 성공 · AI 판정 · 24회 한정</p>
 ${max?`<div class="trap"><b>제일 많이 꼬인 곳</b> ${weak.join(' · ')}번째 줄, ${max}회${weak.length===1?'　“'+esc(c.lines[weak[0]-1])+'”':''}</div>`:''}
 <ol>${[...f,...a.filter(e=>!ok(e))].map(e=>`<li class="${mine===e.seat?'me':''}"><span>${e.seat}번 손님${mine===e.seat?' · 나':''}</span><strong>${e===best?'최고 기록':verdict(e)}</strong><b>${fmt(e.ms)}초</b></li>`).join('')}</ol>
 <div class="row">${btn('invite','친구 부르기','dark','share')}<a href="${path('play',id)}">새 방 시작</a></div>
 <p class="micro">생성 후 7일 동안 링크를 아는 사람에게만 보여요. 한 사람도 여러 번 기록할 수 있어요.</p></section>`;
}
let kind='timer',pass=null,speech=null,lastText=null;
function choice(){
 show(`<h2>AI가 네 줄을 듣고 채점해요</h2>
 <p>다 읽고 <b>다 읽었어요</b>를 누르세요. 6초 안에 네 줄이 모두 일치하면 성공이에요. 이름을 다르게 알아들을 수도 있어요.</p>
 <div class="method">${btn('local',loaded()?'마이크 켜고 시작':'기기 내 AI로 도전','dark wide','mic')}
 <p>${loaded()?'인식 준비가 끝났어요.':'한국어 모델 약 88MB를 처음에 내려받아요.'} 음성은 기기에서만 처리하고 다시 듣거나 영상으로 저장할 수 있어요.</p></div>
 ${instantAvailable()?`<div class="method">${btn('instant','브라우저로 바로 시작','outline wide','clock')}<p>다운로드 없이 시작해요. 브라우저의 음성 서비스로 목소리가 전송될 수 있어요. 녹음은 남기지 않아요.</p></div>`:''}
 <p class="micro">기록을 올릴 때만 인식 문장을 게임 서버에 보내 재채점해요. 원문과 녹음은 기록표에 저장하지 않아요.</p>`);
}
function practice(){
 show(`<h2>부담 없이 연습하기</h2><p>연습 결과는 대결이나 최고 기록에 반영되지 않아요.</p>
 ${btn('timer','마이크 없이 시간만 재기','dark wide','clock')}
 <div class="method"><h3>녹음 파일로 AI 채점</h3><p>1~30초 음성, 최대 6MB. 이 기기에서 분석하며 파일은 전송하지 않아요. ${loaded()?'':'처음 한 번 약 88MB를 받아요.'}</p>
 <label class="pick outline">녹음 파일 선택<input id="voiceFile" type="file" accept="audio/*,.wav,.mp3,.m4a,.webm"></label></div>`)
}
function waiting(label){
 mode='waiting';document.body.dataset.mode=mode;
 panel.innerHTML=`<div class="working" role="status"><b id="progress">${esc(label)}</b>${btn('abort','취소','outline')}</div><p class="hint" id="workingHint">아직 시간은 흐르지 않아요.</p>`;
}
function trouble(msg){
 const old=url;
 mode='error';document.body.dataset.mode=mode;stopFrame();
 session?.close();session=null;speech?.close();speech=null;pass=null;
 $('#best').textContent='판정 보류';
 if(panel.getBoundingClientRect().top<0||panel.getBoundingClientRect().top>innerHeight-140)$('#words').scrollIntoView({block:'start'});
 panel.innerHTML=`<p class="warning" role="alert">${esc(msg)}</p><div class="playrow">${btn('again','다시 하기','dark','refresh')}${btn('practice','연습','outline')}</div>
 <p class="hint">이번 시도는 기록에 남지 않습니다.</p><div id="replay"></div>`;
 if(old)replay();
}
function getPass(){
 return request('/api/ticket',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({item:c.id,week:d.week})}).then(d=>d.token).catch(()=>null);
}
async function begin(type,file){
 dialog.close();ready();kind=type;
 const g=generation;
 if(kind==='timer'){start();return}
 try{
  if(kind!=='instant'&&!loaded()){
   waiting('한국어 AI 준비 중');
   $('#workingHint').textContent='약 88MB · 다음 도전을 위해 기기에 저장해요.';
   await prepare(n=>{if(g===generation&&$('#progress'))$('#progress').textContent=n>=99?'모델을 여는 중…':'한국어 AI 준비 중 · '+n+'%'});
   if(g!==generation)return;
   if(!file){
    mode='armed';document.body.dataset.mode=mode;
    panel.innerHTML=`<div class="playrow">${btn('local','마이크 켜고 시작','dark','mic')}${btn('again','취소','outline')}</div><p class="hint">AI 준비 완료 · 마이크를 켜면 바로 시작해요.</p>`;
    return;
   }
  }
  if(file){
   audio=file;url=URL.createObjectURL(audio);checking();
   const out=await listen(file,c.lines);
   if(g===generation)complete(out.text,out.ms);
   return;
  }
  waiting('마이크 준비 중…');
  if(kind==='instant'){
   speech=instant();const recognizer=speech;
   recognizer.done.catch(e=>{if(g===generation&&mode==='running')trouble(e.message)});
   pass=getPass();
   await recognizer.ready;
  }else{
   const opened=await openMic();if(g!==generation){opened.close();return}
   session=opened;pass=getPass();
  }
  if(g!==generation)return;
  mode='ready';start();
 }catch(error){
  if(g!==generation)return;
  trouble(error.name==='NotAllowedError'?'마이크 권한이 꺼져 있어요. 주소창의 사이트 설정에서 허용해 주세요.':error.name==='NotFoundError'?'연결된 마이크가 없어요. 녹음 파일로 연습할 수도 있어요.':error.name==='Error'?error.message:'마이크나 음성 인식기를 시작하지 못했어요. 외부 브라우저에서 열어 보세요.');
 }
}
function ready(){
 closeAudio();stopFrame();record=null;kind='timer';lastText=null;pass=null;mode='ready';document.body.dataset.mode=mode;
 all('.line').forEach((el,i)=>el.textContent=c.lines[i]);
 privateBest=Number(storage.get(key))||null;
 $('#best').textContent=privateBest?'내 최고 '+fmt(privateBest)+'초':'네 줄을 소리 내어 읽어 보세요';
 resultTime(6000);aim(-1);
 panel.innerHTML=`<div class="playrow">${btn('start','AI 발음 도전','dark','mic')}${btn('practice','혼자 연습','outline')}</div><p class="hint">6초 안에 안 틀리면 성공. AI가 다른 부분을 짚어 줘요.</p>`;
 board();
}
function stopFrame(){cancelAnimationFrame(clock);all('.line').forEach(n=>n.classList.remove('lit'))}
function start(){
 if(mode!=='ready')return;
 mode='running';document.body.dataset.mode=mode;
 panel.innerHTML=`<div class="playrow">${btn('stop','다 읽었어요','dark','stop')}${btn('cancel','취소','outline')}</div><p class="hint">${kind==='timer'?'시간만 재는 연습':'AI가 듣고 있어요'} · 마지막 말과 함께 누르세요.</p>`;
 if($('#words').getBoundingClientRect().top<0||panel.getBoundingClientRect().bottom>innerHeight)$('#words').scrollIntoView({block:'start'});
 try{session?.start()}catch{trouble('마이크를 켜지 못했어요. 다시 시도해 주세요.');return}
 startAt=performance.now();
 const move=()=>{
  const ms=performance.now()-startAt;
  if(ms>=30000)return finish(30000);
  if(ms<6000){resultTime(6000-ms);$('#best').textContent=kind==='timer'?'연습 · 남은 시간':'AI 듣는 중 · 남은 시간'}
  else {resultTime(ms);$('#fill').style.transform='scaleX(0)';$('#best').textContent='6초 지났어요 · 경과 시간'}
  aim(ms);clock=requestAnimationFrame(move);
 };
 move();
}
function checking(){
 stopFrame();mode='checking';document.body.dataset.mode=mode;
 $('#best').textContent='AI 채점 중';
 panel.innerHTML=`<div class="working" role="status"><b>읽은 말과 네 줄을 비교 중…</b>${btn('abort','취소','outline')}</div><p class="hint">음성과 주문이 얼마나 일치하는지 확인해요.</p>`;
}
async function finish(ms=performance.now()-startAt){
 if(mode!=='running'||ms<200)return;
 const time=Math.min(Math.ceil(ms/10)*10,30000);
 stopFrame();resultTime(time);
 if(kind==='timer'){
  mode='practice';document.body.dataset.mode=mode;
  $('#best').textContent='연습 · 시간만 측정';
  panel.innerHTML=`<div class="playrow">${btn('start','AI 발음 도전','dark','mic')}${btn('timer','다시 연습','outline')}</div><p class="hint">마이크 없는 연습은 순위에 반영되지 않아요.</p>`;return;
 }
 const g=generation;checking();
 try{
  let text;
  if(kind==='instant')text=await speech.stop();
  else{
   const blob=await session.stop();if(g!==generation)return;
   session=null;audio=blob;url=URL.createObjectURL(blob);
   text=(await listen(blob,c.lines)).text;
  }
  if(g===generation)complete(text,time);
 }catch(error){if(g===generation)trouble(error.name==='Error'?error.message:'목소리를 확인하지 못했어요. 마이크를 확인하고 다시 읽어 주세요.')}
}
function highlight(r){
 let out='',from=0;
 for(const e of r.errors){
  out+=esc(r.text.slice(from,e.at));
  out+=e.type==='insert'?'<mark class="extra">+</mark>':'<mark>'+esc(e.expected)+'</mark>';
  from=e.at+e.expected.length;
 }
 return out+esc(r.text.slice(from));
}
function comparison(check){
 const issues=check.rows.flatMap((r,i)=>r.errors.map(e=>`<li><b>${i+1}줄</b> ${e.type==='insert'?`‘${esc(e.heard)}’가 더 들렸어요`:e.type==='delete'?`‘${esc(e.expected)}’가 안 들렸어요`:`‘${esc(e.expected)}’ 대신 <strong>‘${esc(e.heard)}’</strong>로 들렸어요`}</li>`));
 return `<div class="hearing">${issues.length?'<ul>'+issues.join('')+'</ul>':''}
 <details><summary>AI가 들은 네 줄 보기</summary>${check.rows.map((r,i)=>`<div class="readline"><b>${i+1}줄</b><div><div>${highlight(r)}</div><div>인식 &nbsp;${esc(r.heard)||'들리지 않음'}</div></div></div>`).join('')}
 <p class="micro">띄어쓰기와 문장부호를 제외하고 비교합니다. 녹음 상태나 상호에 따라 AI가 다르게 들을 수 있어요.</p></details></div>`;
}
function complete(text,ms){
 const check=judge(c.lines,text);
 if(check.empty||ms<1000||(check.heard.match(/[가-힣]/g)?.length??0)<2||check.similarity<.25||check.heard.length>98){
  trouble(check.empty?'목소리가 들리지 않았어요. 한 번 더 읽어 주세요.':'주문을 충분히 알아듣지 못했어요. 조용한 곳에서 다시 도전해 주세요.');return;
 }
 const file=kind==='file';
 const stumble=check.stumble;
 record={ms,stumble};lastText=check.heard;
 mode='done';document.body.dataset.mode=mode;
 resultTime(ms);all('.line').forEach((el,i)=>el.innerHTML=highlight(check.rows[i]));
 const success=ok(record),improved=!file&&success&&(!privateBest||ms<privateBest);
 if(improved){privateBest=ms;storage.set(key,ms)}
 const other=room?.entries.filter(ok).sort((a,b)=>a.ms-b.ms)[0];
 $('#best').textContent=(file?'연습 · ':'')+(success?(improved?'내 최고 기록!':'6초 성공!'):verdict(record));
 const line=stumble?'AI가 다르게 들은 말':other&&success&&!file?
  (other.ms===ms?'최고 기록과 동점!':fmt(Math.abs(ms-other.ms))+'초 '+(ms<other.ms?'앞섰어요!':'차이예요.')):
  ms<=6000?'네 줄 모두 일치!':'정확해요. '+fmt(ms-6000)+'초만 줄여 봐요.';
 panel.innerHTML=`<div class="outcome" role="status">${line}<span>${file?'녹음 파일 연습':ms<=6000?fmt(6000-ms)+'초 남음':'시간 초과'}</span></div>
 ${comparison(check)}
 <div class="playrow" id="posting">${file?btn('start','AI 발음 도전','dark','mic')+btn('practice','다른 파일','outline'):btn('post',room?'기록표에 올리기':'기록 걸고 친구 도전','dark','cup')+btn('again','다시 하기','outline','refresh')}</div>
 <p class="hint">${file?'파일 연습은 순위에 올릴 수 없어요.':'등록 시 인식 문장으로 서버에서 재채점해요. 기록표에는 시간과 첫 오류 줄만 7일간 남아요.'}</p>
 <div id="replay"></div><div class="minirow">${file?'':btn('card','결과 사진 저장','','camera')}${btn('menu','다음 주문 고르기')}</div>`;
 replay();
 if($('#actions').getBoundingClientRect().top>innerHeight-200||$('#words').getBoundingClientRect().top<0)$('#words').scrollIntoView({block:'start'});
}
function replay(){
 if(!url||!$('#replay'))return;
 $('#replay').innerHTML=`<div class="listen"><audio src="${url}" controls preload="metadata"></audio>${btn('slow','0.8배속','outline')}</div>
 <div class="minirow">${mode==='done'&&kind!=='file'?btn('clip','세로 영상 저장','','camera'):''}${kind==='file'?'':btn('original','음성 저장')}${btn('forget','녹음 지우기')}</div>`;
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
 if(!record||mode!=='done'||busy||kind==='file'||!lastText||!pass)return;busy=true;
 const b=$('[data-a="post"]');
 b.disabled=true;b.textContent='기록 등록 중…';
 try{
  const token=await pass;if(!token)throw new Error('도전방에 연결되지 않았어요. 다시 도전해 주세요.');
  const data=await request('/api/room',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({item:c.id,week:d.week,id:room?.id,ms:record.ms,token,transcript:lastText})});
  room=data.room;mine=data.seat;storage.set('seat-'+room.id,mine);
  history.replaceState(null,'','/r/'+room.id+'/');
  $('#posting').innerHTML=btn('invite','초대장 보내기','dark','share')+btn('again','다시 하기','outline','refresh');
  board();invite();
 }catch(err){b.disabled=false;b.dataset.a='again';b.textContent='새 도전';toast(err.name==='Error'?err.message:'연결이 느려요. 기록표부터 확인해 주세요.')}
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
 t('출처 GenRank.com API · '+d.week+' 측정 주 · AI 음성 판정',70,1302,34,ink);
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
document.addEventListener('change',e=>{if(e.target.id==='voiceFile'&&e.target.files?.[0]&&!busy)begin('file',e.target.files[0])});
document.addEventListener('click',async ev=>{
 const b=ev.target.closest('[data-a]');if(!b)return;const a=b.dataset.a;
 if(a==='abort'){busy=false;ready();unload();return}
 if(busy){toast('처리 중입니다. 잠시만 기다려 주세요.');return}
 if(a==='close'){dialog.close();return}
 if(mode==='waiting'||mode==='checking')return;
 if(mode==='running'){if(a==='stop')finish();else if(a==='cancel')ready();return}
 if(a==='how'){show(rules());return}
 if(!c)return;
 try{
  if(a==='menu')menu();
  if(a==='reload')location.reload();
  if(a==='start'){ready();choice()}
  if(a==='practice'){ready();practice()}
  if(['instant','timer','local'].includes(a))await begin(a);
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
   else if(mode==='ready'&&!ev.target.closest('button,a')){ev.preventDefault();choice()}
 });
 window.addEventListener('pagehide',()=>{closeAudio();stopFrame();unload()});
 window.addEventListener('pageshow',ev=>{if(ev.persisted)ready()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&['running'].includes(mode)){ready();busy=false;toast('화면을 떠나 측정을 취소했어요.')}});
 setInterval(()=>{if(room&&!document.hidden&&mode!=='running'&&!busy&&!dialog.open)reloadRoom(true)},20000);
 if(!room){
  const slow=setTimeout(()=>status('새 주문을 확인하는 중이에요. 지금도 시작할 수 있어요.'),1800);
  request('/api/edition').then(r=>{if(r.week>d.week)status('새 주문이 나왔어요.',true);else status(r.message||'',!!r.message)}).catch(()=>status('새 주문을 받지 못해 저장한 주문을 표시합니다.',true)).finally(()=>clearTimeout(slow));
 }
}
