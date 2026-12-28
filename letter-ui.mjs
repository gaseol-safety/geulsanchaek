import {inkedAnswers} from './note.mjs';
import {palette,blank,encode,readInk,any,illustrate,writeOn,full} from './ink.mjs';
import {analyze} from './engine.mjs';
import {btn,icon,avatar,menu,ref,esc,fmtModel} from './view.mjs';
import {census} from './insight.mjs';
const $=s=>document.querySelector(s);
export function postOffice(api){
 let px=blank(),tone=1,memory=[],round=0,opened=[],mistakes=[],revealed=false,example=false,order=[],feedback='';
 const reset=()=>{tone=1;memory=[];px=blank()};
 const remember=()=>{memory=[...memory.slice(-18),structuredClone(px)]}
 const show=()=>{if($('#art')){$('#words').value=px.text;illustrate($('#art'),px);buttons()}}
 function buttons(){
  $('#seal').disabled=!any(px);$('#undo').disabled=!memory.length;
  $('#quota').textContent=full(px)?'선이 가득 찼어요. 한 획을 되돌려 주세요.':px.text.length+' / 24'
  $('.stationery').classList.toggle('blank',!any(px))
  document.querySelectorAll('.tone').forEach((b,k)=>b.setAttribute('aria-pressed',String(tone===((k+1)%4))))
 }
 function editor(clear=true){
  if(clear)reset()
  api.draw('draw',`<div class="paper editor">
  <div class="spread">${btn('home','처음으로','plain')}<span>편지 쓰기 &nbsp; 1 / 2</span></div>
  <h1>어떤 말을 전할까요?</h1>
  <p>편지지에 직접 그리거나, 짧은 문장을 적어 보세요.</p>
  <div class="stationery"><canvas id="art" width="1016" height="508" aria-label="마우스나 손가락으로 그림 그리기"></canvas></div>
  <div class="pencils">${['먹색','인주색','청록','지우개'].map((s,k)=>btn('ink:'+(k+1)%4,k===3?'지우개':'<i style="background:'+palette[k+1]+'"></i>','tone','aria-label="'+s+'"')).join('')}${btn('undo','되돌리기','plain','id="undo"')}</div>
  <div class="write"><input id="words" maxlength="24" autocomplete="off" aria-label="편지에 쓸 문장" placeholder="직접 문장 쓰기"><small id="quota"></small></div>
  <div class="stamps">${['저녁 같이?','보고 싶어','늘 고마워'].map((s,i)=>btn('stamp:'+i,s)).join('')}</div>
  <div class="stack">${btn('seal','단골 네 곳 고르기'+icon('arrow'),'primary','id="seal"')}</div>
  <small>링크를 아는 사람은 누구나 편지와 답을 볼 수 있어요.<br>개인 정보는 적지 마세요.</small>
  </div>`)
  show()
  const input=$('#words')
  let textStart=true;input.onfocus=()=>{textStart=true}
  input.oninput=()=>{if(textStart){remember();textStart=false}px.text=input.value;px.tint=tone||1;illustrate($('#art'),px);buttons()}
  writeOn($('#art'),()=>px,()=>{remember();px.lines.push({ink:tone,xy:[]})},buttons)
 }
 const paint=(cv,p)=>illustrate(cv,p)
 document.fonts?.load('600 36px Letter','저녁').then(()=>{const cv=$('#mail')||$('#art');if(cv)paint(cv,px)}).catch(()=>{})

 function cover(d){
  const visible=inkedAnswers(d,api.state().answers,opened);
  return `<div class="stationery shutter">
  <canvas id="mail" width="1016" height="508" aria-label="그림 편지"></canvas>
  <div class="veils">${order.map((m,j)=>`<div class="seal ${visible[m]||revealed?'off':''}" data-seal="${m}" style="--j:${j}">${avatar(m)}<span>${fmtModel(d.models[m])}</span></div>`).join('')}</div></div>`
 }
 function explain(d){
  const {answers}=api.state();
  if(!opened.length)return '내 단골을 맞히면 다른 곳을 고른 AI의 우표가 떨어져요.';
  const q=d.questions[opened.at(-1)],same=6-inkedAnswers(d,answers,opened).filter(Boolean).length;
  return `${opened.map(i=>esc(d.questions[i].options[answers[i]].name)).join(' + ')} · 같은 조합 ${same}/6곳`
 }
 function hint(d){
  if(!example)return '';
  const q=d.questions[round],v=q.options[api.state().answers[round]];
  return `<p class="example">연습 편지 · <b>${esc(v.name)}</b> 선택</p>`
 }
 function stampLine(d){
  return `<div class="refs">${[...new Set([...opened,round])].map(i=>ref(d.questions[i],d)).join(' ')}</div>`
 }
 function box(){
  const {d,answers}=api.state(),q=d.questions[round];
  const left=6-inkedAnswers(d,answers,opened).filter(Boolean).length;
  api.draw('open',`<section class="paper unmask"><div class="spread">${btn('home','처음으로','plain')} <span>남은 우표 ${left} / 6</span></div>
  <h1>우리 자주 가던 곳, 기억나?</h1>
  <p id="explain" aria-live="polite">${explain(d)}</p>
  ${cover(d)}
  <div class="menus">${d.questions.map((x,j)=>btn('round:'+j,menu(j)+'<span>'+esc(x.label)+'</span>'+(opened.includes(j)?'<b>✓</b>':''),'',`aria-pressed="${round===j}" ${opened.includes(j)?'disabled':''}`)).join('')}</div>
  ${hint(d)}
  <p id="tell" role="status">${esc(feedback||(example?'':'가게를 하나 고르세요.'))}</p>
  <div class="brands">${q.options.map((o,k)=>btn('test:'+k,esc(o.name),'',mistakes.includes(round+'_'+k)?'disabled':'')).join('')}</div>
  ${stampLine(d)}
  </section>`);
  paint($('#mail'),px)
 }
 function start(isExample=false){
  example=isExample;opened=[];mistakes=[];revealed=false;feedback='';
  const {d,seed,answers}=api.state();const a=analyze(d,answers);
  order=Array.from({length:6},(_,j)=>(j+seed%6)%6);
  round=example?(a.minimum[0]?.[0]??0):0;
  box()
 }
 function next(){
  const {d,answers}=api.state();const status=inkedAnswers(d,answers,opened);
  if(status.every(Boolean)||opened.length===4){unfold();return}
  const best=analyze(d,answers).minimum[0]||[];
  const candidates=[...best,...[0,1,2,3]].filter(j=>!opened.includes(j));
  round=example?candidates[0]:[0,1,2,3].find(j=>!opened.includes(j));feedback='메뉴를 바꿔도 돼요. 남은 우표를 떼어 보세요.';box()
 }
 function test(v){
  const {d,answers}=api.state(),q=d.questions[round];
  if(opened.includes(round))return;
  if(answers[round]!==v){
   api.sound('no');mistakes.push(round+'_'+v);
   $('[data-do="test:'+v+'"]').disabled=true;
   $('#tell').textContent='다른 가게나 메뉴를 골라 보세요.';return
  }
  api.sound('hit');const prev=inkedAnswers(d,answers,opened);opened.push(round);
  const now=inkedAnswers(d,answers,opened),cut=now.filter((x,i)=>x&&!prev[i]).length;
  now.forEach((x,i)=>{if(x)$('[data-seal="'+i+'"]').classList.add('off')});
  const left=6-now.filter(Boolean).length;
  $('.unmask .spread span').textContent='남은 우표 '+left+' / 6';
  $('.menus').querySelectorAll('button').forEach(b=>b.disabled=true);
  $('#explain').textContent=explain(d);
  $('#tell').textContent=cut?'맞아요. 우표 '+cut+'장이 떨어졌어요.':left+'곳도 같은 선택이에요. 이것만으론 안 열려요.';
  const last=left===0||opened.length===4;
  $('.brands').innerHTML=btn('peel',last?'편지 펼치기':'다음 단서 고르기','primary compact');
  if(!last)$('.brands').innerHTML+=`<small>같은 답을 고른 AI의 우표만 남았습니다.</small>`;
  $('.example')?.remove()
 }
 function unfold(){
  const {d,answers}=api.state();revealed=true;
  const a=analyze(d,answers),min=a.minimum[0]?.length||0;
  const same=a.clones.length>0;
  const title=same?'네 곳 모두 기억했네요.':(min===opened.length&&!mistakes.length?'역시, 너였어.':'당신에게 온 편지.');
  api.draw('letter',`<section class="paper result">
   <div class="ribbon">${example?'연습 편지':'받은 그림 편지'}</div>
   <h1>${title}</h1>
   ${cover(d)}
   <p>${same?'네 메뉴를 모두 맞혀서 마지막 한 장도 열렸어요.':`${opened.length}개 메뉴로 열었어요. 가장 짧은 길은 ${min}개였어요.`}<br>다시 고른 횟수는 ${mistakes.length}번이에요.</p>
   <div class="stack">${btn('make',example?'나도 편지 쓰기':'답장 쓰기','primary') }${btn('save-art','편지 저장하기','secondary')}</div>
   ${api.report(a,example?'연습':'친구의')}
   ${btn('home','처음으로','plain')}
  </section>`);
  paint($('#mail'),px);api.confetti()
 }
 function sample(){
  const d=api.state().latest;
  reset();px.text='저녁 같이?';px.tint=1;
  const vals=census(d).example||[0,0,0,0];api.assign(d,vals,19);start(true)
 }
 const actions={
  'ink':i=>{tone=i;if(tone&&px.text){remember();px.tint=tone;show()}else buttons()},
  'undo':()=>{if(memory.length)px=memory.pop();show()},
  'stamp':i=>{remember();px.text=['저녁 같이?','보고 싶어','늘 고마워'][i];px.tint=tone||1;show()},
  'seal':()=>{if(any(px))api.choose()},
  'sample':sample,
  'round':j=>{if(!opened.includes(j)){round=j;feedback='';box()}},
  'test':test,'peel':next,
  'save-art':()=>{const a=document.createElement('a');a.download='너지-그림편지.png';a.href=$('#mail').toDataURL('image/png');a.click()}
 };
 return {actions,start,editor,code:()=>encode(px),load:code=>{px=readInk(code)},show:()=>paint($('#mail'),px)}
}

