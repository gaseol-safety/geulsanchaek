import {esc,fmt,ref,source,fmtModel,icon,btn,avatar,menu,names,landing,facts,footer} from './view.mjs'
import {lineup,daily,analyze} from './engine.mjs'
import {invite,decode,today,verdict} from './session.mjs'
import {census} from './insight.mjs'
import {postOffice} from './letter-ui.mjs'
import {timecase,changeCase} from './timecase.mjs'
import {makeCard} from './game-card.mjs'
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)], main=$('main'),dialog=$('dialog');
const brand=(q,v)=>esc(q.options[v].name), number=i=>String(i+1);
const get=(k,d)=>{try{return JSON.parse(localStorage.getItem('neo.'+k))??d}catch{return d}};
const set=(k,v)=>{try{if(v===null)localStorage.removeItem('neo.'+k);else localStorage.setItem('neo.'+k,JSON.stringify(v));return true}catch{return false}};
let d=JSON.parse($('#seed').textContent),latest=d,view='home',answers=[],seed,mode,rows,clues,round,day,pick=-1,shown=4,hint=false,timer,level=0,hand=false,requestId=0,currentCard,fx,muted=get('quiet',false);
const records=()=>get('records',[]).filter(x=>x&&typeof x.day==='string'&&Number.isInteger(x.round)).slice(0,80);
function ping(notice){const t=$('#toast');t.textContent=notice;t.className='visible';clearTimeout(timer);timer=setTimeout(()=>t.className='',2700)}
function sound(key){
 if(muted)return;
 try{
  fx??=new AudioContext();if(fx.state==='suspended')fx.resume().catch(()=>{});
  const o=fx.createOscillator(),g=fx.createGain(),t=fx.currentTime;
  const [a,b]=key==='hit'?[400,1330]:key==='no'?[220,73]:[380,680];o.type='square';o.frequency.setValueAtTime(a,t);o.frequency.exponentialRampToValueAtTime(b,t+.095);
  g.gain.setValueAtTime(.034,t);g.gain.exponentialRampToValueAtTime(.0001,t+(key==='tap'?.08:.2));o.connect(g);g.connect(fx.destination);o.start();o.stop(t+.21)
 }catch{}
}
function speaker(){const b=$('[data-do="sound"]');b.innerHTML=icon(muted?'mute':'volume');b.setAttribute('aria-label',muted?'효과음 켜기':'효과음 끄기')}
function pop(content){
 $('#inside').innerHTML=content;dialog.scrollTop=0;if(!dialog.open)dialog.showModal();$('#tools button').focus({preventScroll:true})
}
function draw(page,content,reset=true){
 view=page;document.body.className=page==='home'?'home':page==='board'?'play':'sheet';main.innerHTML=content;
 $('footer').innerHTML=footer(d);
 if(reset){window.scrollTo({top:0,behavior:'instant'});main.focus({preventScroll:true})}
}
const fresh=()=>Math.floor(Math.random()*1073741822)+1;
const stack=(...items)=>'<div class="stack">'+items.join('')+'</div>';
const help=()=>pop(`<h2>입맛으로 여는 그림 편지</h2>
<p>친구에게 줄 그림을 그리고 평소 좋아하는 가게를 네 곳 골라요. 그 그림을 AI 여섯 곳의 도장으로 가려서 링크나 QR로 친구에게 보내세요.</p>
<h3>친구가 열 때</h3><p>메뉴 하나를 고른 뒤 내가 좋아할 곳을 맞혀요. 그곳과 다른 대표 답을 낸 AI만 떨어집니다. 여섯 도장을 다 떼면 성공! AI와 네 답이 전부 같으면 친구가 네 개를 다 맞혔을 때 그림이 열려요.</p>
<p>어떤 메뉴부터 맞히는지에 따라 같은 편지도 다르게 열려요. 한 기기면 ‘옆 사람에게 넘기기’를 누르세요. 링크에는 그림과 선택 정보가 들어가니 개인적인 비밀은 피하세요.</p>
<h3>혼자서 오늘의 추리</h3><p>여섯 AI 답 사이에 가상 용의자 한 명을 섞었어요. 단서가 모두 맞는 자리는 하나뿐입니다. 한국 시각 자정마다 사건이 바뀌어요.</p>
<p>게임에서 AI 대표 답은 GenRank.com의 한국어 질문에서 각 응답의 가장 앞선 순위 중 처음 나오는 브랜드를 써요.</p>`)
const qnames=indices=>indices.map(i=>esc(d.questions[i].label)).join(' + ');
function evidence(){
 const a=census(d);
 return `<div class="insight"><h3>여섯 AI가 못 만든 조합</h3><p>${fmt(d.week)} 측정 주에 가능한 답 ${a.total}가지 중 <b>${a.bySize.slice(2).reduce((a,b)=>a+b)}가지</b>는 하나씩 보면 모두 AI와 겹치지만, 묶어서 보면 어느 AI와도 같지 않아요.</p>
 ${a.example?'<p>예를 들어 '+a.example.map((v,i)=>brand(d.questions[i],v)).join(' · ')+' 조합은 '+qnames(analyze(d,a.example).minimum[0])+'만 묶어 봐도 구분돼요.</p>':''}
 <p>각 질문의 선택지를 하나씩 골라 모든 조합을 한 번씩 셌어요. 이용자 비율은 아니에요.</p>
 <div class="refs">${d.questions.map(q=>ref(q,d)).join(' ')}</div></div>`
}
function sources(){pop(evidence()+timecase(d,answers)+facts(d))}
function stats(){
 const rec=records(),s=rec.filter(x=>!x.round),t=today(),result=s.find(x=>x.day===t&&x.week===d.week);
 if($('#streak')&&s.length)$('#streak').textContent=`오늘 ${result?result.hit?'검거 성공':'수사 완료':'새 사건 도착'} · 첫 도전 ${s.length}회 중 ${s.filter(r=>r.hit).length}회 성공`;
 const last=get('last',null);
 if($('#recent')&&last&&last.includes('~')&&decode(last.split('~')[0]))$('#recent').innerHTML=btn('last','내가 만든 편지 다시 보기','plain')
}
function logbook(){
 pop(`<h2>내 수사 기록</h2><p>오늘의 추리 결과와 그림이 담긴 마지막 초대장이 이 브라우저에 남아요. 같은 문제는 첫 도전만 기록합니다.</p>
 ${get('last',null)?btn('last','내가 만든 문제 열기','secondary compact'):''}
 ${records().length?records().slice(0,20).map(r=>`<div class="model">${esc(r.day)} · ${r.round?'추가 '+r.round+'판':'오늘의 추리'} <b>${r.hit?'성공':'실패'}${r.hint?' · 힌트':''}</b></div>`).join(''):'<p>아직 푼 사건이 없어요.</p>'}
 ${btn('solo','오늘의 추리 풀기','primary compact')} ${records().length||get('last',null)?btn('erase','이 기기 기록 지우기','plain'):''}`)
}
function home(){d=latest;answers=[];history.replaceState(null,'','/');draw('home',landing(d));stats();check()}
function choose(){
 const i=answers.length,q=d.questions[i];
 const questions=['오늘 밤, 치킨 시킨다면?','햄버거 하나만 고른다면?','친구랑 피자 한 판, 어디서?','마지막으로 커피 한 잔!'];
 draw('choose',`<section class="paper choose"><div class="spread">${btn('back',i?'이전 선택':'그림 수정','plain')}<span>내 입맛 · ${i+1}/4</span></div>
 <div class="progress">${d.questions.map((_,j)=>'<i class="'+(j<=i?'on':'')+'"></i>').join('')}</div>
 <div class="dish">${menu(i)}</div><h1>${questions[i]}</h1><p>친구가 알아볼 만한 내 단골을 골라요.</p>
 <div class="options">${q.options.map((o,k)=>btn('answer:'+k,`<span>${k+1}</span>${esc(o.name)}`,'option')).join('')}</div>
 <p>${ref(q,d)}</p></section>`)
}
function make(){
 history.replaceState(null,'','/');d=latest;answers=[];mode='friend';hand=false;mail.editor()
}
function report(a,who='내'){
 const min=a.minimum[0]||[], count=min.length;
 const twin=a.clones.length>0;
 let max=Math.max(...a.matches), nearest=d.models.filter((m,i)=>a.matches[i]===max).map(fmtModel);
 return `<div class="breakdown">
 <h3>${twin?'완벽한 위장':qnames(min)+'에서 들켰다!'}</h3>
 <p>${twin?nearest.join(', ')+'와 네 가지가 전부 같아요. 모두 맞히면 마지막 도장을 뗄 수 있어요.':count===1?`${brand(d.questions[min[0]],answers[min[0]])} 선택은 AI 6곳의 대표 답에 없어요. 이것 하나만으로 구별돼요.`:`한 가지씩 보면 모든 선택이 AI와 겹쳐요. 하지만 <b>${min.map(i=>brand(d.questions[i],answers[i])).join(' + ')}</b> 조합은 여섯 곳 중 아무 데도 없어요.`}</p>
 <details><summary>어떻게 구별했나요?</summary>
 <p>네 질문으로 만들 수 있는 15개 묶음을 모두 대조했어요. ${twin?'네 답이 모두 같아 어떤 묶음으로도 구분할 수 없어요.':'가장 적은 질문으로 구별 가능한 묶음은 '+a.minimum.map(qnames).join(', ')+'입니다.'}</p>
 ${!twin?'<p>가장 비슷한 AI · '+(max?nearest.join(', ')+' ('+max+'/4 일치)':'일치한 답 없음')+'</p>':''}
 ${d.models.map((m,i)=>`<div class="model">${fmtModel(m)} · ${a.matches[i]}개 일치<br>${d.questions.map((q,j)=>`<a class="${q.picks[i]===answers[j]?'same':''}" target="_blank" rel="noreferrer" href="https://www.genrank.com/ko-kr/q/${encodeURIComponent(q.slug)}">${brand(q,q.picks[i])}</a>`).join(' · ')}</div>`).join('')}
 </details>
 <div class="spread labels"><span>${who} 선택</span><span>같은 대표 답 · ${fmt(d.week)} 주</span></div>
 ${d.questions.map((q,i)=>`<div class="answerRow">${menu(i)}<b>${source('e',q.options[answers[i]].slug,q.options[answers[i]].name)}</b><span>${a.counts[i]}/6 · ${source('q',q.slug,'원문')}</span></div>`).join('')}
 <small>공동 순위는 먼저 나온 한 곳만 대표로 삼아요.</small>
 ${btn('facts','전체 조합 통계와 동순위 보기','plain')}</div>`
}
function finish(restore=false){
 mode='friend';hand=false;
 if(!restore){seed=fresh();set('last',invite(d,answers,seed)+'~'+mail.code())}
 const a=analyze(d,answers),col=census(d),n=a.minimum[0]?.length||0;
 draw('make',`<section class="paper result"><div class="ribbon">그림 편지 완성</div>
 <div class="stationery sender"><canvas id="mail" width="480" height="240"></canvas></div>
 <h1>${!n?'네 곳 다 맞혀야 열려요!':n===1?'한 곳만 맞혀도 열려요!':n+'곳을 맞혀야 열려요!'}</h1>
 <p>가능한 ${col.total}가지 중 같은 난이도는 ${col.bySize[n]}가지.<br>친구는 몇 번 만에 열 수 있을까요?</p>
 ${stack(btn('send',icon('share')+'친구에게 편지 보내기','primary'),btn('pass','옆 사람에게 넘기기','secondary'))}
 <div class="duo">${btn('copy','링크 복사','plain') }${btn('card','QR 초대장 저장','plain')}</div>
 ${report(a)}${timecase(d,answers)}${btn('make','새 편지 그리기','plain')}</section>`);mail.show()
}
function pass(){
 draw('pass',`<section class="paper inter"><div class="single">${avatar(3)}</div><h1>이제 친구 차례!</h1><p>내 답을 가렸어요. 이 화면에서 건네주세요.</p>${btn('hunt','친구가 받았어요. 편지 열기!','primary')}</section>`)
}
function play(solo=false){
 pick=-1;shown=solo?4:1;hint=false;level=0;mode=solo?'solo':'friend';rows=lineup(d,answers,seed);board()
}
function solo(r=0,when=today()){
 day=when;round=r;hand=false;const puzzle=daily(d,day,r);({clues,answers,seed}=puzzle);play(true)
}
function board(keep=false){
 const alone=mode==='solo';
 draw('board',`<section class="board">
 <div class="eyebrow">${alone?(round?'추가 사건 '+round:'오늘의 추리')+' · '+esc(day):'AI 6 + 친구 1 · 취향 단서 '+shown+'/4'}</div>
 <h1>${alone?'가짜 주문표는 몇 번?':'여기서 내가 몇 번일까?'}</h1>
 ${alone?`<div class="clues">${clues.map((c,i)=>`<div><b>${i+1}</b>${esc(c.text)}</div>`).join('')}</div><p>AI 6곳과 가상 용의자 1명. 7명 모두 세어 봐요.</p>`:'<p>친구의 취향을 생각하며 한 명을 골라요.<br>헷갈리면 다음 메뉴도 열어보세요.</p>'}
 <div class="orders">
  <div class="row headingRow"><span>번호</span>${d.questions.map((q,i)=>`<span class="${i>=shown?'dim':''}">${menu(i)}${esc(q.label)}</span>`).join('')}</div>
  ${rows.map((r,i)=>`<button class="row${pick===i?' chosen':''}${hint&&!clues[0].matched.includes(i)?' fade':''}" data-do="pick:${i}" aria-pressed="${i===pick}"><span>${avatar(i)}<b>${i+1}</b></span>${r.answers.map((v,j)=>`<span class="${j>=shown?'locked':''}">${j<shown?brand(d.questions[j],v):'?'}</span>`).join('')}</button>`).join('')}
 </div>
 <div class="boardBtns">${alone?btn('hint',hint?'힌트 숨기기':'첫 단서 힌트','secondary'):shown<4?btn('more',esc(d.questions[shown].label)+' 공개','secondary'):''}
 ${btn('guess',pick<0?'번호를 골라요':pick+1+'번, 너지?','primary',pick<0?'disabled':'')}</div>
 ${hint?'<p>첫 단서에 맞지 않는 후보를 흐리게 표시했어요.</p>':''}
 <div class="refs">${d.questions.slice(0,shown).map(q=>ref(q,d)).join(' ')}</div></section>`,!keep)
}
function reveal(){
 if(pick<0)return;
 const {truth,analysis}=verdict(d,rows,pick),alone=mode==='solo',hit=alone?truth===pick:verdict(d,rows,pick).hit;
 sound(hit?'hit':'no');
 if(alone&&!records().some(r=>r.week===d.week&&r.day===day&&r.round===round))set('records',[{day,week:d.week,round,hint,hit},...records()].slice(0,80));
 const id=rows[pick].model;
 draw('end',`<section class="paper result">
 <div class="ribbon">${alone?'사건 해결 · '+esc(day):shown+'개 메뉴로 도전'}</div>
 <div class="single">${avatar(truth)}</div>
 <h1>${hit?(truth!==pick?'쌍둥이도 정답!':'찾았다, '+(truth+1)+'번!'):'아깝다! 정답은 '+(truth+1)+'번'}</h1>
 <p>${truth===pick?(alone?'모든 단서가 가리키는 단 한 명이에요.':'일곱 명 중에서 친구를 알아봤어요!'):`고른 ${pick+1}번은 ${fmtModel(d.models[id])}였어요.${hit?' 친구와 네 가지가 다 같아 인정!':''}`}</p>
 ${alone?`<div class="clues">${clues.map((c,i)=>`<div><b>${i+1}</b><span>${esc(c.text)} <strong>${c.matched.map(number).join(' · ')}번</strong></span></div>`).join('')}</div>`:''}
 ${stack(alone?btn('next','한 판 더 풀기','primary'):btn('make','이번엔 내가 숨기','primary'),btn(alone?'dailyShare':'reply',icon('share')+(alone?'같은 문제 보내기':'결과 알려주기'),'secondary'))}
 ${alone?btn('make','친구에게 그림 편지 쓰기','plain'):''}
 <details class="flip"><summary>일곱 명의 정체 공개</summary>${rows.map((r,i)=>`<div class="model">${i+1}번 · <b>${r.model<0?(alone?'가상 용의자':'친구'):fmtModel(d.models[r.model])}</b><br>${r.answers.map((v,j)=>brand(d.questions[j],v)).join(' · ')}</div>`).join('')}</details>
 ${report(analysis,alone?'용의자의':'친구의')}
 ${btn('home','처음으로','plain')}</section>`);
 if(hit)confetti()
}
function confetti(){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 for(let i=0;i<34;i++){const el=document.createElement('i');el.className='confetti';document.body.appendChild(el);el.style.left=Math.random()*96+'%';el.style.background=['#ffdc62','#fa749d','#85fbcc','#9a7cf9'][i%4];const anim=el.animate([{transform:'translate(0,-10vh)'},{transform:'translate('+(Math.random()-.5)*280+'px,110vh) rotate(620deg)'}],{duration:1400+Math.random()*1100,delay:i*15});anim.onfinish=()=>el.remove()}}
function link(){
 return location.origin+(mode==='solo'?'/daily/#d.'+d.week+'.'+day+'.'+round:'/play/'+invite(d,answers,seed)+'~'+mail.code())
}
async function copy(t){
 try{await navigator.clipboard.writeText(t);if(dialog.open)dialog.close();ping('복사했어요! 대화방에 붙여 넣으세요.')}
 catch{pop('<h2>직접 복사하기</h2><p>아래 글을 길게 눌러 복사하세요.</p><textarea readonly rows="5">'+esc(t)+'</textarea>');$('textarea').select()}
}
async function share(reply=false){
 const alone=mode==='solo',url=link(),text=reply?`${pick+1}번을 골라서 ${verdict(d,rows,pick).hit?'널 찾아냈어!':'AI한테 속았어…'} 메뉴 ${shown}개로 도전한 결과야. 이번엔 네가 나 찾아봐!`:alone?'오늘의 추리 도전! 일곱 명 중 가짜 주문표를 찾아봐.':'내가 그린 편지를 AI 여섯이 가렸어. 내 입맛 기억나면 열어 봐!';
 if(navigator.share){try{await navigator.share({text,title:'너지?',url:reply?location.origin+'/':url});return}catch(e){if(e.name==='AbortError')return}}
 await copy(text+'\n'+(reply?location.origin+'/':url))
}
async function poster(){
 pop('<p>초대장에 QR을 찍고 있어요.</p>');const alone=mode==='solo';
 try{
 const canvas=await makeCard({url:link(),week:d.week,headline:alone?'오늘의 범인을 찾아봐!':'내 입맛을 맞혀야 열려!',note:alone?'단서를 모으면 한 명만 남아.':'여섯 AI가 가린 그림 편지, 넌 몇 번 만에 열까?'});
 if(!dialog.open)return;
 currentCard=canvas.toDataURL('image/png');
 pop(`<div class="poster"><h2>QR 초대장</h2><img src="${currentCard}" alt="일곱 용의자와 QR 코드가 그려진 게임 초대장"><a class="primary compact" href="${currentCard}" download="너지-초대장.png">이미지 저장</a>${btn('copy','초대 링크 복사','plain')}</div>`)
 }catch{pop('<h2>초대장을 그리지 못했어요</h2><p>연결을 확인하거나 링크로 보내세요.</p>'+btn('copy','초대 링크 복사','primary'))}
}
function network(msg){if($('#network'))$('#network').innerHTML=msg?esc(msg)+' '+btn('retry','다시 확인','plain'):''}
async function check(){
 const ticket=++requestId;
 try{
 const r=await fetch('/api/edition',{signal:AbortSignal.timeout(9500)}),out=await r.json();
 if(ticket!==requestId)return;
 if(!r.ok||!out.data?.questions?.length)throw Error();
 if(out.data.week>d.week&&view==='home'){latest=d=out.data;$('footer').innerHTML=footer(d);stats()}
 if(view==='home')network(out.message)
 }catch(e){if(ticket===requestId&&view==='home')network(e.name==='TimeoutError'?'확인이 늦어져 저장한 주차로 열었어요.':'새 답이 없어 저장한 주차로 열었어요.')}
}
async function route(){
 const ticket=++requestId;
 const [code,pixels,extra]=location.hash.split('~'),match=/^#d\.(20\d\d-\d\d-\d\d)\.(20\d\d-\d\d-\d\d)\.(\d{1,6})$/.exec(code),inv=decode(code);
 const last=location.pathname==='/mine/',isDaily=location.pathname==='/daily/';
 if(location.pathname==='/'&&!code){view='home';stats();check();return}
 if(!['/play/','/mine/','/daily/'].includes(location.pathname)){view='files';return}
 try{
  if(!code&&isDaily){solo();return}
  if(extra!==undefined||(!inv&&!match)||(!pixels&&inv))throw Error('code');
  let week=match?match[1]:inv.week;
  if(d.week!==week){
   if(latest.week===week)d=latest;
   else{
    draw('pending','<section class="paper"><p>이 문제를 만든 주의 자료를 찾고 있어요.</p></section>');
    const r=await fetch('/api/edition?week='+encodeURIComponent(week),{signal:AbortSignal.timeout(8500)}),out=await r.json();
    if(ticket!==requestId)return;
    if(!r.ok||out?.data?.week!==week)throw Error('missing');
    d=out.data;
   }
  }
  if(match){solo(+match[3],match[2]);return}
  analyze(d,inv.answers);({answers,seed}=inv);hand=false;
  mail.load(pixels);if(last){history.replaceState(null,'','/');finish(true)}else mail.start();
 }catch(e){
  draw('error','<section class="paper"><h1>문제를 열 수 없어요</h1><p>링크가 잘렸거나 해당 주 자료를 읽지 못했어요. 친구에게 전체 링크를 다시 받아 보세요.</p>'+stack(btn('reload','다시 열기','secondary'),btn('home','새 게임','primary'))+'</section>')
 }
}
const barks=['나 치킨 안 먹었다냥!','긴장하면 눈이 커져.','당근은 선택지에 없네?','쉿, 눈 마주치지 마.','소리로는 못 찾을걸?','난 안경 벗으면 안 보여.','나는 삐약… 아니, 삐빅!'];
const mail=postOffice({draw,report,confetti,choose,sound,state:()=>({d,latest,seed,answers}),assign:(data,a,k)=>{d=data;answers=a;seed=k;mode='friend';}});
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-do]');if(!b||b.disabled)return;
 const [action,v]=b.dataset.do.split(':'),i=Number(v);
 if(b.closest('dialog')&&['make','last','solo','home','hunt','pass','erase','clear'].includes(action))dialog.close();
 if(action!=='guess'&&action!=='sound')sound('tap');
 if(Object.hasOwn(mail.actions,action)){mail.actions[action](i);return}
 switch(action){
  case 'sound':muted=!muted;set('quiet',muted);speaker();sound('tap');ping(muted?'효과음을 껐어요.':'효과음을 켰어요.');break;
  case 'close':dialog.close();break;
  case 'help':help();break;
  case 'pal':all('.pal').forEach(el=>{el.classList.remove('talk');el.removeAttribute('data-msg')});b.dataset.msg=barks[i];b.classList.add('talk');setTimeout(()=>b.classList.remove('talk'),2100);break;
  case 'home':home();break;
  case 'history':logbook();break;
  case 'erase':pop('<h2>수사 기록을 지울까요?</h2><p>이 브라우저의 풀이 기록과 마지막 초대장이 사라져요. 이미 보낸 링크는 그대로 열립니다.</p>'+btn('clear','기록 지우기','secondary'));break;
  case 'clear':set('records',null);set('last',null);home();ping('이 기기 기록을 지웠어요.');break;
  case 'retry':network('이번 주 자료를 확인 중이에요.');check();break;
  case 'reload':location.reload();break;
  case 'facts':sources();break;
 case 'swap':changeCase(d,answers,b,true);break;
  case 'change':pop(timecase(d,answers)+evidence()+facts(d));break;
  case 'make':make();break;
  case 'last':history.replaceState(null,'','/mine/'+get('last',''));route();break;
  case 'back':if(answers.length){answers.pop();choose()}else mail.editor(false);break;
  case 'answer':answers.push(i);if(answers.length===4)finish();else choose();break;
  case 'send':pop('<h2>그림 편지 보내기</h2><p>그림을 가린 채로 보내요. 링크를 가진 사람은 그림과 네 가지 선택을 확인할 수 있어요.</p>'+stack(btn('share','공유하기','primary'),btn('copy','초대 링크 복사','secondary'),btn('card','QR 초대장 보기','secondary'),'<a class="preview" href="'+esc(link())+'" target="_blank" rel="noreferrer">받는 화면 미리 보기</a>'));break;
  case 'share':share();break;
  case 'copy':copy(link());break;
  case 'card':poster();break;
  case 'reply':share(true);break;
  case 'pass':pass();break;
  case 'hunt':hand=true;mail.start();break;
  case 'pick':pick=i;all('button.row').forEach((n,j)=>{n.classList.toggle('chosen',i===j);n.setAttribute('aria-pressed',String(j===i))});$('[data-do="guess"]').disabled=false;$('[data-do="guess"]').textContent=i+1+'번, 너지?';break;
  case 'more':shown=Math.min(4,shown+1);board(true);break;
  case 'guess':reveal();break;
  case 'solo':d=latest;history.replaceState(null,'','/daily/');solo();break;
  case 'next':solo(round+1,day);history.replaceState(null,'',link());break;
  case 'hint':hint=!hint;board(true);break;
  case 'dailyShare':pop('<h2>같은 사건에 도전!</h2><p>날짜가 바뀌어도 같은 문제가 열려요.</p>'+stack(btn('share','친구에게 보내기','primary'),btn('copy','링크 복사','secondary'),btn('card','QR 초대장','secondary')));break;
 }
});
document.addEventListener('keydown',e=>{
 if(dialog.open||e.altKey||e.ctrlKey||e.metaKey||e.repeat)return;
 if(/^[1-7]$/.test(e.key)){const k=+e.key-1,cmd=view==='choose'?'answer':view==='board'?'pick':view==='open'?'test':'pal';$('[data-do="'+cmd+':'+k+'"]')?.click()}
});
document.addEventListener('change',e=>{if(e.target.matches('.casefile select'))changeCase(d,answers,e.target)});
addEventListener('hashchange',route);speaker();route();

