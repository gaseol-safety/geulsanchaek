// The static build embeds the same views for the first paint and for file://.
const main=document.querySelector('main'), modal=document.querySelector('dialog'), statusBox=document.querySelector('#status');
const base=JSON.parse(document.querySelector('#edition').textContent);
let d=base.data, ctx=base.ctx, mode=ctx.mode||'', word='', excluded=[], played=[], current, found=new Set(), plan, photo=null, busy=false, pending, timer, toastTimer, fresh=0;
const local=location.protocol==='file:';
const savedKey='walk.mySigns.1';
let chosen=[],useLocalSelection=true;
try{const a=JSON.parse(localStorage.getItem(savedKey)||'[]');if(Array.isArray(a))chosen=d.brands.map(b=>b.slug).filter(s=>a.includes(s))}catch{}
const available=()=>{const pool=scopeOf(d,mode);return useLocalSelection&&chosen.length?pool.filter(b=>chosen.includes(b.slug)):pool};
function pickShops(){
 const pool=cleaned(d.brands);
 show('우리 동네 간판',`<p>산책길에 보이는 가게만 골라요. 아무것도 고르지 않으면 전체 간판을 써요.</p><div class="row"><button class="textbtn" data-action="clear">선택 해제</button><b id="picked"></b></div>
 <div class="shoplist">${pool.map((b,i)=>`<div><label><input type="checkbox" value="${i}" ${chosen.includes(b.slug)?'checked':''}>${esc(b.name)}</label>${ext('e',b.slug,'원문')}</div>`).join('')}</div>
 <div class="byline">${evidence(d,'')}</div><p class="gear">선택은 이 기기에만 저장돼요. 바꾸면 모은 자모와 사진이 초기화돼요.</p><button class="primary" data-action="shopsDone">선택한 간판으로 다시 시작</button>`);
 shopCount();
}
function shopCount(){const n=modal.querySelectorAll('input:checked').length;el('#picked').textContent=n?n+'개 선택':'간판 전체'}
function shopDone(){
 const pool=cleaned(d.brands);
 chosen=Array.from(modal.querySelectorAll('input:checked'),n=>pool[Number(n.value)].slug);
 try{localStorage.setItem(savedKey,JSON.stringify(chosen))}catch{notice('지금 산책에만 적용했어요.')}
 modal.close();begin(word,'',true);
}
const el=s=>document.querySelector(s);
const archiveKey='walk.postcards.1';
function cards(){try{let arr=JSON.parse(localStorage.getItem(archiveKey)||'[]');return Array.isArray(arr)?arr.filter(i=>/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(i.jpg)):[]}catch{return []}}
function count(){el('#count').textContent=cards().length||'';el('#count').hidden=!cards().length}
function notice(t){clearTimeout(toastTimer);el('.toast').textContent=t;toastTimer=setTimeout(()=>el('.toast').textContent='',4100)}
function show(title,html){
 modal.innerHTML=`<div class="row"><h2 id="dt">${title}</h2><button class="close" data-action="close" aria-label="닫기">${icon('close')}</button></div>${html}`;
 if(!modal.open)modal.showModal();
}
function how(){
 show('이름 엽서 만드는 법',`<ol><li><b>찾고 싶은 낱말을 적어요.</b><br>한글 한 자부터 네 자까지, 별명도 좋아요. 실명은 쓰지 않아도 돼요.</li><li><b>멈춰 서서 간판을 살펴봐요.</b><br>‘하’라면 ㅎ과 ㅏ가 들어간 글자를 차례로 눌러요. 가게가 보이지 않으면 간판을 바꾸거나 화면만 보고 놀아도 돼요.</li><li><b>사진이나 도장을 남겨요.</b><br>사람 얼굴이나 차 번호가 나오지 않게 간판만 찍어요. 다 모으면 이름 엽서로 바뀌어요.</li></ol><p class="gear">같은 모양은 다시 쓰고, ㄲ은 ㄱ 두 개, ㅐ는 ㅏ와 ㅣ로 나눠요. 발음과 관계없이 눈에 보이는 모양을 찾는 놀이예요.</p><button class="primary" data-action="close">알겠어요 ${icon('check')}</button>`);
}
function save(url,filename){const a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove()}
function archive(){
 const list=cards();
 show('내 엽서함',list.length?`<div class="archive">${list.map((r,i)=>`<div><button data-save="${i}" aria-label="${i+1}번째 엽서 내려받기"><img src="${r.jpg}" alt="저장한 이름 엽서"></button><div class="row"><button data-save="${i}">${icon('down')}저장</button><button data-delete="${i}">삭제</button></div></div>`).join('')}</div><p class="gear">이 브라우저에만 보관해요. 브라우저의 저장 데이터를 지우면 함께 사라집니다.</p>`:`<p>첫 엽서를 기다리고 있어요. 산책이 끝나면 ‘엽서함에 넣기’를 눌러 주세요.</p><button class="primary" data-action="close">계속하기 ${icon('next')}</button>`);
}
function topPage(){window.scrollTo(0,0);main.focus({preventScroll:true})}
function swapAssets(){if(base.art)main.querySelectorAll('img[src="street.svg"]').forEach(x=>x.src=base.art);else if(!local)main.querySelectorAll('img[src="street.svg"]').forEach(x=>x.src='/street.svg')}
function restart(){
 if(!local&&(ctx.mode||ctx.brand)){location.assign('/');return}
 ctx={};word='';mode='';played=[];excluded=[];found.clear();photo=null;pending=null;
 main.innerHTML=home(d,{},local);swapAssets();topPage();
}
function begin(v,newMode=mode,withSelection=true){
 const t=v.trim().normalize('NFC');
 if(!/^[가-힣]{1,4}$/.test(t)){if(el('#warn'))el('#warn').textContent='받침까지 완성된 한글로 한 자에서 네 자만 적어 주세요.';el('#word')?.focus();return}
 word=t;mode=newMode;useLocalSelection=withSelection;played=[];excluded=[];pending=null;pick();
}
function pick(){
 photo=null;found=new Set();const pool=available();
 plan=solve(word,pool,excluded);
 if(played.length){
  const collected=new Set(played.flatMap(s=>s.pieces));
  // Remove already collected shapes from further stops. Keep recorded signs even if the route changes.
  const rest=plan.targets.filter(x=>!collected.has(x));
  const extra=solveParts(rest,pool,excluded);
  plan.stops=extra.stops;plan.missing=extra.missing;plan.possible=!extra.missing.length;
 }
 current=plan.stops[0];stage();topPage();
}
function recordList(){
 return '<div class="notebook">'+[...played,...plan.stops].map((s,i)=>`<div><strong>${i<played.length?icon('check'):String(i+1).padStart(2,'0')}</strong><div><b>${esc(s.brand.name)}　${(i<played.length?s.pieces:s.pieces.map(p=>p.part)).join(' ')}</b>${sourceFor(d,s.brand,mode)}</div></div>`).join('')+'</div>';
}
function stage(){
 const pool=available().filter(b=>!excluded.includes(b.slug)), n=played.length+plan.stops.length;
 const targetOrder=plan.targets.map(p=>({p,qty:stats(pool,p).length})).sort((a,b)=>a.qty-b.qty);
 const rare=targetOrder[0];
 const puzzle=`<div class="puzzle"><h2>‘<em>${word}</em>’ 찾기</h2>
 <p class="explain">${!plan.possible?'모양이 조금 모자라요.':played.length?'간판 '+played.length+'개 완료 · '+plan.stops.length+'개 남았어요.':'후보 '+plan.poolSize+'개 중 최소 <b>'+n+'개 간판</b>이면 돼요.'}</p>
 <div class="pieces" aria-label="이름에 필요한 모양">${plan.letters.map(l=>`<div aria-label="${l.char}">${l.parts.map(p=>`<span data-piece="${p}" class="piece ${plan.missing.includes(p)?'unavailable':''}">${p}</span>`).join('')}</div>`).join('')}</div>
 <div class="byline">${evidence(d,mode)}</div>
 ${recordList()}</div>`;
 const canPlay=plan.possible&&current;
 const panel=canPlay?`<div class="sheet">
 <div class="row"><span class="pill">간판 ${played.length+1} / ${n}</span><button class="textbtn" data-action="replace">${icon('reload')}다른 간판으로</button></div>
 <div class="sign">${Array.from(current.brand.name).map((ch,i)=>/[가-힣]/.test(ch)?`<button data-index="${i}" aria-label="${i+1}번째 글자 ${ch}">${ch}</button>`:'<span style="color:white">'+esc(ch)+'</span>').join('')}</div>
 ${sourceFor(d,current.brand,mode)}
 <div class="statusline" aria-live="polite" id="feedback"></div>
 <div id="task"></div></div>`:`<div class="sheet"><h2>${plan.poolSize?'‘'+plan.missing.join(' · ')+'’이 없어요':'후보 간판이 없어요'}</h2><p class="explain">다른 주제의 간판도 살펴보거나 낱말을 바꿔 보세요. 없는 모양은 억지로 끼워 넣지 않아요.</p>
 <div class="actions">${excluded.length||mode||chosen.length?'<button class="primary" data-action="all">전체 간판으로 다시</button>':''}<button class="minor" data-action="home">다른 낱말 고르기</button></div></div>`;
 main.innerHTML=`<section class="play"><div class="pager"><button data-action="home">${icon('back')}낱말 바꾸기</button><button class="shops" data-action="shops">${icon('pin')}${useLocalSelection&&chosen.length?'동네 간판 '+chosen.length+'개':'동네 간판 고르기'}</button><div class="filters">${topics(d,mode)}</div></div>
 <div class="board">${puzzle}<div>${panel}
 <details class="gear"><summary>왜 이 간판일까요?</summary><p>${rare?'‘'+rare.p+'’ 모양은 후보 '+pool.length+'개 중 '+rare.qty+'개에 있어요. ':''}가장 적은 간판으로 모든 모양을 모으고, 수가 같으면 업종별 AI 추천 순위 합이 더 작은 조합을 골라요. 이미 찍은 간판은 남겨 둬요. 실제 지점이나 이동 거리는 계산하지 않아요.</p><div class="byline">${evidence(d,mode)}</div>
 ${targetOrder.map(({p,qty})=>'<p class="line"><b>'+p+' · '+qty+'개</b>　'+stats(pool,p).map(b=>ext('e',b.slug,esc(b.name))).join(' ')+' <span class="date">'+statusText(d)+'</span></p>').join('')}</details>
 ${excluded.length?'<button class="textbtn" data-action="restore">뺀 간판 '+excluded.length+'개 되돌리기</button>':''}
 <div class="mobile">${recordList()}</div></div></div></section>`;
 if(canPlay)nextPart();else paint();
}
function paint(){
 const got=new Set([...played.flatMap(r=>r.pieces),...found]);
 main.querySelectorAll('[data-piece]').forEach(e=>{e.classList.toggle('win',got.has(e.dataset.piece));e.setAttribute('aria-label',e.dataset.piece+(got.has(e.dataset.piece)?' 찾음':' 아직'))})
}
function nextPart(){
 paint();
 const p=current.pieces.find(p=>!found.has(p.part));
 if(p){
  el('#task').innerHTML=`<p class="ask">‘${p.part}’ 모양은 어디 있을까요?</p><p class="guide">초록 간판에서 이 모양이 든 글자를 눌러 보세요.</p><button data-action="hint" class="minor">${icon('eye')}힌트 보기</button>`;
  const n=stats(available().filter(b=>!excluded.includes(b.slug)),p.part).length;
  if(!found.size)el('#feedback').textContent='‘'+p.part+'’ 모양은 후보 '+plan.poolSize+'개 중 '+n+'개에 있어요.';
 }else{
  el('#task').innerHTML=`<h3 class="ask">이 간판은 다 찾았어요!</h3>
  <div id="preview"></div><div class="actions"><label class="file" for="photo">${icon('camera')}<span id="piclabel">간판 사진 넣기</span><input type="file" class="sr" accept="image/*" id="photo"></label>
  <button class="primary" data-action="collect">도장 찍기 ${icon('next')}</button></div><p class="gear">사진은 선택이에요. 멈춰 서서 어른과 함께 간판만 찍어 주세요. 이 기기 밖으로 전송하지 않아요.</p>`;
 }
}
function answer(i,hint=false){
 const p=current.pieces.find(x=>!found.has(x.part));if(!p)return;
 const btn=main.querySelector('[data-index="'+i+'"]'),ch=Array.from(current.brand.name)[i];
 if(!btn)return;
 main.querySelectorAll('.hint,.wrong').forEach(e=>e.classList.remove('hint','wrong'));
 if(hint){btn.classList.add('hint');el('#feedback').textContent='‘'+ch+'’ 안을 살펴봐요. '+decompose(ch)[0].parts.join(' + ');return}
 const parts=decompose(ch)[0].parts;
 if(!parts.includes(p.part)){
  btn.classList.add('wrong');el('#feedback').textContent='‘'+ch+'’ 안에는 '+parts.join(' · ')+' 모양이 있어요. 한 번 더!';return
 }
 const gained=current.pieces.filter(x=>parts.includes(x.part)&&!found.has(x.part)).map(x=>x.part);
 for(const part of gained)found.add(part);
 btn.classList.add('right');el('#feedback').textContent='정답! ‘'+ch+'’에서 '+gained.join(' · ')+' 모양을 모았어요.';nextPart();
}
async function addPhoto(file){
 if(!file)return;const target=el('#preview');let decoded;
 try{
  if(file.size>20*1024*1024)throw Error();
  el('[data-action="collect"]').disabled=true;
  target.textContent='사진을 작게 만들고 있어요…';
  decoded=await createImageBitmap(file);if(!target.isConnected)return;
  const c=document.createElement('canvas'),ratio=Math.min(1,880/Math.max(decoded.width,decoded.height));
  c.width=Math.max(1,Math.round(decoded.width*ratio));c.height=Math.max(1,Math.round(decoded.height*ratio));c.getContext('2d').drawImage(decoded,0,0,c.width,c.height);
  photo=c.toDataURL('image/jpeg',.86);
  target.innerHTML='<img alt="지금 고른 사진" class="photo" src="'+photo+'"><button class="textbtn" data-action="drop">사진 빼기</button>';el('#piclabel').textContent='사진 바꾸기';el('[data-action="collect"]').textContent='사진으로 도장 찍기';
 }catch{if(target.isConnected){photo=null;target.textContent='사진을 읽지 못했어요. 20MB 이하 JPG, PNG로 다시 고르거나 도장만 찍어 보세요.'}}
 finally{decoded?.close();if(target.isConnected){el('[data-action="collect"]').disabled=false;el('#photo').value=''}}
}
async function collect(){
 if(busy||!current||found.size!==current.pieces.length)return;
 busy=true;const record={name:current.brand.name,brand:current.brand,pieces:[...found],photo};
 if(plan.stops.length>1){played.push(record);busy=false;pick();return}
 try{
  const token=current;const records=[...played,record],old=word;
  const canvas=await makeCard({word:old,records,week:d.week,kind:d.kind});
  if(current!==token||word!==old||!el('#task'))return;
  pending={canvas,word:old,records};finished();
 }catch{notice('엽서를 그리지 못했어요. 사진을 빼고 다시 시도해 주세요.')}
 finally{busy=false}
}
function finished(){
 const {word:label,canvas,records}=pending;
 main.innerHTML=`<section class="end"><img alt="${label} 이름 엽서" src="${canvas.toDataURL('image/jpeg',.9)}"><div><p class="tag">${icon('check')}간판 ${records.length}개로 완성</p><h2>‘${label}’ 엽서가<br>도착했어요!</h2>
 <p>다음 산책에는 다른 이름을 모아 봐요.</p>
 <div class="actions"><button class="primary" data-action="download">${icon('down')}그림 저장</button><button class="minor" data-action="keep">${icon('mail')}엽서함에 넣기</button></div>
 <div class="actions"><button class="minor" data-action="share">${icon('send')}엽서 나누기</button><button class="minor" data-action="print">${icon('print')}인쇄</button></div>
 <p class="gear">보내기 전에 사진에 얼굴이나 주소가 보이지 않는지 확인해 주세요.</p>
 <button class="textbtn" data-action="home">${icon('reload')}새 산책 시작하기</button>
 ${records.map(r=>sourceFor(d,r.brand,mode)).join('')}</div></section>`;topPage();
}
function keep(){
 const old=cards();if(old.length>=10){notice('엽서함이 가득 찼어요. 한 장을 내려받고 지워 주세요.');return}
 const c=document.createElement('canvas');c.width=648;c.height=810;c.getContext('2d').drawImage(pending.canvas,0,0,648,810);
 try{localStorage.setItem(archiveKey,JSON.stringify([{jpg:c.toDataURL('image/jpeg',.83)},...old]));count();el('[data-action="keep"]').disabled=true;el('[data-action="keep"]').textContent='보관했어요';notice('이 브라우저의 엽서함에 담았어요.')}
 catch{notice('기기 저장 공간이 부족해요. 그림 저장을 이용해 주세요.')}
}
async function share(){
 try{
  const blob=await new Promise(ok=>pending.canvas.toBlob(ok,'image/png')),files=[new File([blob],'글자산책.png',{type:'image/png'})];
  if(navigator.canShare?.({files})){await navigator.share({files,title:'글자산책'});return}
  if(navigator.clipboard?.write&&window.ClipboardItem){await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);notice('엽서를 복사했어요. 대화창에 붙여 넣으세요.');return}
  throw Error()
 }catch(e){if(e.name!=='AbortError'){save(pending.canvas.toDataURL(),'글자산책.png');notice('그림으로 저장한 뒤 대화창에 첨부해 주세요.')}}}
function setTopic(value){if(played.length||found.size){show('다시 시작할까요?',`<p>주제를 바꾸면 이번 산책에서 모은 모양과 사진이 사라져요.</p><button class="primary" data-reset="${esc(value)}">주제 바꾸기</button>`)}else begin(word,value)}
const acts={
 shops:pickShops,shopsDone:shopDone,clear:()=>{modal.querySelectorAll('input').forEach(i=>i.checked=false);shopCount()},
 all:()=>{chosen=[];try{localStorage.removeItem(savedKey)}catch{}begin(word,'')},
 home:()=>{if((played.length||found.size)&&!pending&&el('.play'))show('산책을 마칠까요?','<p>지금까지 모은 모양과 사진이 사라져요.</p><button class="primary" data-action="quit">첫 화면으로</button>');else restart()},
 quit:()=>{modal.close();restart()},help:how,close:()=>modal.close(),archive,keep,
 download:()=>save(pending.canvas.toDataURL(),'글자산책.png'),share,print:()=>window.print(),
 replace:()=>{if(photo||found.size){show('이 간판을 바꿀까요?','<p>이번 간판의 사진과 모양만 지워요. 앞서 찍은 도장은 그대로예요.</p><button class="primary" data-action="skip">다른 간판 찾기</button>')}else acts.skip()},
 skip:()=>{modal.close();excluded.push(current.brand.slug);pick()},restore:()=>{excluded=[];pick()},
 hint:()=>{const p=current.pieces.find(x=>!found.has(x.part));if(p)answer(p.index,true)},
 drop:()=>{photo=null;nextPart()},collect,retry:()=>checkEdition(),apply:()=>location.reload(),
};
document.addEventListener('submit',e=>{if(e.target.id==='wordform'){e.preventDefault();begin(el('#word').value)}});
document.addEventListener('change',e=>{if(e.target.id==='photo')addPhoto(e.target.files[0]);if(e.target.type==='checkbox')shopCount()});
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 const a=b.dataset;
 if(a.action)acts[a.action]?.();
 if('word' in a)begin(a.word,a.challenge||mode,!a.challenge);
 if('mode' in a&&mode!==a.mode)setTopic(a.mode);
 else if('mode' in a&&(!plan.possible)&&a.mode==='')begin(word,'');
 if('scope' in a||'brand' in a){ctx={mode:a.scope||'',brand:a.brand};mode=ctx.mode;main.innerHTML=home(d,ctx,true);swapAssets();topPage()}
 if('index' in a)answer(+a.index);
 if('reset' in a){modal.close();begin(word,a.reset)}
 if('save' in a){const c=cards()[+a.save];if(c)save(c.jpg,'글자산책.jpg')}
 if('delete' in a)show('엽서를 지울까요?',`<p>이 기기에서 지우면 다시 가져올 수 없어요.</p><div class="actions"><button data-action="archive" class="minor">취소</button><button data-erase="${a.delete}" class="primary">지우기</button></div>`);
 if('erase' in a){const c=cards();c.splice(+a.erase,1);try{localStorage.setItem(archiveKey,JSON.stringify(c));count();archive()}catch{notice('저장소를 사용할 수 없어요.')}}
});
function dataNote(msg,retry=false){
 statusBox.textContent=msg;
 if(retry)statusBox.insertAdjacentHTML('beforeend',' <button data-action="retry">다시 확인</button>')
}
async function checkEdition(){
 if(local||base.static)return;
 const token=++fresh;
 clearTimeout(timer);timer=setTimeout(()=>dataNote('새 간판을 확인하고 있어요. 저장된 자료로 먼저 시작해도 돼요.'),1600);
 try{
  const res=await fetch('/api/edition',{signal:AbortSignal.timeout(10000)});
  if(!res.ok)throw Error();const json=await res.json();
  if(token!==fresh)return;
  if(!json.data?.brands?.length){
    if(json.message)dataNote(json.message,true);
    else if(d.kind==='api')dataNote('');
    else dataNote('연습판 · 공개 간판 24개로 체험 중이에요. API 연결 전입니다.');
    return
  }
  const latest=json.data;
  if(latest.kind==='api'&&(latest.week>d.week||d.kind!=='api')){
    if(word||el('#word')?.value){dataNote('새 측정 주가 나왔어요. 지금 산책을 마친 뒤 새로고침하면 바뀝니다.');return}
    d=latest;main.innerHTML=home(d,ctx,local);swapAssets();el('#footweek').textContent=statusText(d);
  }
  dataNote(json.message||'',!!json.message);
 }catch{dataNote('새 자료에 연결할 수 없어 저장된 간판으로 시작해요.',true)}finally{if(token===fresh)clearTimeout(timer)}
}
count();checkEdition();
