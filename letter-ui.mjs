import {colors,pack,unpack,inkedAnswers,free,stamp,heart,paint,pencil} from './note.mjs';
import {invite,decode} from './session.mjs';
import {analyze} from './engine.mjs';
import {btn,icon,avatar,menu,ref,esc,fmtModel,fmt,source} from './view.mjs';
import {census} from './insight.mjs';
const $=s=>document.querySelector(s);
export function postOffice(api){
 let px=heart(),tone=1,memory=[],round=0,opened=[],mistakes=[],lead='',revealed=false,example=false,order=[],feedback='';
 const reset=()=>{tone=1;memory=[];px=free()};
 const remember=()=>{memory=[...memory.slice(-15),px.slice()]};
 const show=p=>{remember();px=p;paint($('#art'),px);buttons()};
 function buttons(){
  $('#seal').disabled=!px.some(v=>v);$('#undo').disabled=!memory.length;
  document.querySelectorAll('.tone').forEach((b,k)=>b.setAttribute('aria-pressed',String(tone===((k+1)%4))))
 }
 function editor(clear=true){
  if(clear)reset();
  api.draw('draw',`<div class="paper editor">
  <div class="spread">${btn('home','처음으로','plain')}<span>보내는 사람 · 1/2</span></div>
  <h1>친구에게 무슨 말을 할까요?</h1>
  <p>손으로 그리거나 도장으로 시작하세요.</p>
  <div class="stationery"><canvas id="art" width="480" height="240" aria-label="마우스나 손가락으로 그리는 그림 편지"></canvas></div>
  <div class="pencils">${['먹색','빨강','청록','지우개'].map((s,k)=>btn('ink:'+(k+1)%4,k===3?'지우개':'<i style="background:'+colors[k+1]+'"></i>','tone','aria-label="'+s+'"')).join('')}${btn('undo','되돌리기','plain','id="undo"')}</div>
  <div class="stamps">${['하트','치맥?','보고파','고마워'].map((s,i)=>btn('stamp:'+i,s)).join('')}</div>
  <div class="stack">${btn('seal',icon('play')+'내 입맛으로 가리기','primary','id="seal"')}</div>
  <small>그림은 링크에 담깁니다. 링크를 아는 사람은 누구나 볼 수 있으니 개인정보는 그리지 마세요.</small>
  </div>`);
  const canvas=$('#art');paint(canvas,px);
  pencil(canvas,()=>({px,tone}),ev=>{if(ev==='start')remember();buttons()});buttons()
 }
 function cover(d){
  const visible=inkedAnswers(d,api.state().answers,opened);
  return `<div class="stationery shutter">
  <canvas id="mail" width="480" height="240" aria-label="그림 편지"></canvas>
  <div class="veils">${order.map((m,j)=>`<div class="seal ${visible[m]||revealed?'off':''}" data-seal="${m}" style="--j:${j}">${avatar(m)}<span>${fmtModel(d.models[m])}</span></div>`).join('')}</div></div>`
 }
 function explain(d){
  const {answers}=api.state();
  if(!opened.length)return '맞힌 메뉴에서 다른 답을 낸 AI가 편지에서 떨어져요.';
  const q=d.questions[opened.at(-1)],same=6-inkedAnswers(d,answers,opened).filter(Boolean).length;
  return `${opened.map(i=>esc(d.questions[i].options[answers[i]].name)).join(' + ')} · 같은 조합 ${same}/6곳`
 }
 function hint(d){
  if(!example)return '';
  const q=d.questions[round],v=q.options[api.state().answers[round]];
  return `<p class="example">연습 편지 · 이번엔 <b>${esc(v.name)}</b>을 눌러 보세요.</p>`
 }
 function stampLine(d){
  return `<div class="refs">${[...new Set([...opened,round])].map(i=>ref(d.questions[i],d)).join(' ')}</div>`
 }
 function box(){
  const {d,answers}=api.state(),q=d.questions[round];
  const left=6-inkedAnswers(d,answers,opened).filter(Boolean).length;
  api.draw('open',`<section class="paper unmask"><div class="spread">${btn('home','처음으로','plain')} <span>남은 AI ${left} / 6</span></div>
  <h1>내 입맛, 기억나?</h1>
  <p id="explain" aria-live="polite">${explain(d)}</p>
  ${cover(d)}
  <div class="menus">${d.questions.map((x,j)=>btn('round:'+j,menu(j)+'<span>'+esc(x.label)+'</span>'+(opened.includes(j)?'<b>✓</b>':''),'',`aria-pressed="${round===j}" ${opened.includes(j)?'disabled':''}`)).join('')}</div>
  ${hint(d)}
  <p id="tell" role="status">${esc(feedback||'메뉴를 골라 내가 좋아하는 곳을 맞혀 봐.')}</p>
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
  round=example?candidates[0]:[0,1,2,3].find(j=>!opened.includes(j));feedback='메뉴를 바꿔도 돼요. 남은 AI를 떼어 보세요.';box()
 }
 function test(v){
  const {d,answers}=api.state(),q=d.questions[round];
  if(opened.includes(round))return;
  if(answers[round]!==v){
   api.sound('no');mistakes.push(round+'_'+v);
   $('[data-do="test:'+v+'"]').disabled=true;
   $('#tell').textContent='아쉽다! 다른 곳을 고르거나 메뉴를 바꿔 보세요.';return
  }
  api.sound('hit');const prev=inkedAnswers(d,answers,opened);opened.push(round);
  const now=inkedAnswers(d,answers,opened),cut=now.filter((x,i)=>x&&!prev[i]).length;
  now.forEach((x,i)=>{if(x)$('[data-seal="'+i+'"]').classList.add('off')});
  const left=6-now.filter(Boolean).length;
  $('.unmask .spread span').textContent='남은 AI '+left+' / 6';
  $('.menus').querySelectorAll('button').forEach(b=>b.disabled=true);
  $('#explain').textContent=explain(d);
  $('#tell').textContent=cut?'맞혔다! AI '+cut+'곳이 떨어졌어요.':left+'곳도 같은 선택이에요. 이것만으론 안 열려요.';
  const last=left===0||opened.length===4;
  $('.brands').innerHTML=btn('peel',last?'편지 펼치기':'다음 단서 고르기','primary compact');
  if(!last)$('.brands').innerHTML+=`<small>내 입맛과 겹치는 AI만 남았어요.</small>`;
  $('.example')?.remove()
 }
 function unfold(){
  const {d,answers}=api.state();revealed=true;
  const a=analyze(d,answers),min=a.minimum[0]?.length||0;
  const same=a.clones.length>0;
  const title=same?'AI와 완전히 똑같다!':(min===opened.length&&!mistakes.length?'역시 통했다!':'편지 도착!');
  api.draw('letter',`<section class="paper result">
   <div class="ribbon">${example?'연습 편지':'받은 그림 편지'}</div>
   <h1>${title}</h1>
   ${cover(d)}
   <p>${same?'네 메뉴를 모두 맞혀서 마지막 한 장도 열렸어요.':`${opened.length}개 메뉴로 열었어요. 가장 짧은 길은 ${min}개였어요.`}<br>틀린 선택은 ${mistakes.length}번이에요.</p>
   <div class="stack">${btn('make',example?'나도 편지 그리기':'그림으로 답장하기','primary') }${btn('save-art','그림 저장하기','secondary')}</div>
   ${api.report(a,example?'연습':'친구의')}
   ${btn('home','처음으로','plain')}
  </section>`);
  paint($('#mail'),px);api.confetti()
 }
 function sample(){
  const d=api.state().latest;
  reset();px=stamp('치맥?',2);if(!px.some(v=>v))px=heart();
  const vals=census(d).example||[0,0,0,0];api.assign(d,vals,19);start(true)
 }
 const actions={
  'ink':i=>{tone=i;buttons()},
  'undo':()=>{if(memory.length)px=memory.pop();paint($('#art'),px);buttons()},
  'stamp':i=>show(i===0?heart():stamp(['','치맥?','보고파','고마워'][i],i===3?3:2)),
  'seal':()=>{if(px.some(v=>v))api.choose()},
  'sample':sample,
  'round':j=>{if(!opened.includes(j)){round=j;feedback='';box()}},
  'test':test,'peel':next,
  'save-art':()=>{const a=document.createElement('a');a.download='너지-그림편지.png';a.href=$('#mail').toDataURL('image/png');a.click()}
 };
 return {actions,start,editor,code:()=>pack(px),load:code=>{px=unpack(code)},show:()=>paint($('#mail'),px)}
}

