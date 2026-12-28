import archive from './history.json' with {type:'json'};
import {fmt,ref,source,fmtModel,esc,btn} from './view.mjs';
import {analyze} from './engine.mjs';
const weeks=archive.slice().reverse();
const pools=weeks[2].questions.map((q,i)=>q.options.filter(o=>weeks.every(d=>d.questions[i].slug===q.slug&&d.questions[i].text===q.text&&d.questions[i].options.some(x=>x.slug===o.slug))));
const all=pools.reduce((combos,items)=>combos.flatMap(a=>items.map(o=>[...a,o.slug])),[[]]);
export function timeline(slugs){
 return weeks.map(d=>{
  const answers=d.questions.map((q,i)=>q.options.findIndex(o=>o.slug===slugs[i]));
  const a=analyze(d,answers);
  return {d,a,answers,n:a.minimum[0]?.length||0}
 })
}
export function changed(){return all.filter(seq=>new Set(timeline(seq).map(r=>r.n)).size>1).length}
const sample=['bbq','버거킹','도미노피자','폴바셋'];
export function timecase(data,answers=[],pick=null){
 const mine=answers.length===4?data.questions.map((q,i)=>q.options[answers[i]].slug):[];
 const mineValid=all.some(order=>order.join('|')===mine.join('|'));
 const sel=pick|| (mineValid?mine:sample);
 const rows=timeline(sel);
 return `<article class="casefile">
 <h2>입맛은 그대로인데<br>필요한 단서는 왜 바뀔까?</h2>
 <p>2026.12.13 · 20 · 27 측정 주<br>세 주 내내 있던 조합 <b>${all.length}개 중 ${changed()}개</b>에서 AI와 구별하는 데 필요한 최소 단서 수나 구별 가능 여부가 바뀌었어요.</p>
 <div class="comparables">${pools.map((pool,i)=>`<label>${esc(weeks[2].questions[i].label)}<select data-col="${i}">${pool.map(o=>`<option value="${esc(o.slug)}" ${sel[i]===o.slug?'selected':''}>${esc(o.name)}</option>`).join('')}</select></label>`).join('')}</div>
 <p>${mineValid&&!pick?'내 선택을 세 주에 똑같이 넣었어요.':mine.length&&!mineValid&&!pick?'내 선택 중엔 세 주 모두에 없는 가게가 있어요. 공통 후보 예시로 볼게요.':'피자 한 곳만 바꿔 보세요.'}</p>
 <div class="timeline">${rows.map(({d,a,n})=>`<div><span>${fmt(d.week)} 주</span><strong>${n?n+'단서':fmtModel(d.models[a.clones[0]])+'와 일치'}</strong>
 <small>${n?a.minimum[0].map(j=>esc(d.questions[j].label)).join(' + '):'네 답 전부 같음'}</small></div>`).join('')}</div>
 <p class="swapper">${btn('swap','피자만 '+(sel[2]==='도미노피자'?'파파존스':'도미노피자')+'로 바꾸기','secondary compact')}</p>
 <p>BBQ · 버거킹 · 도미노피자 · 폴바셋 조합은 12월 20일 주에만 GPT와 겹쳤어요. 피자를 파파존스로 바꾸면 거꾸로 앞뒤 두 주에만 겹쳐요.</p>
 <div class="refs">${weeks[2].questions.map(q=>source('q',q.slug,q.label+' 원문')).join(' · ')}</div><details><summary>세 주의 실제 대표 답과 원문</summary>
 <p>같은 한국어 질문 4개, 같은 AI 모델 6개의 정상 답변 72건을 사용했어요. 세 주 공통 선택지 ${pools.map(p=>p.length).join(' × ')}개를 한 번씩 조합한 결과예요. 사람들의 선호 비율은 아닙니다.</p>
 ${rows.map(({d,answers})=>`<h3>${fmt(d.week)} 측정 주</h3><div class="refs">${d.questions.map(q=>ref(q,d)).join(' ')}</div>
 ${d.models.map((m,j)=>`<div class="model">${fmtModel(m)}<br>${d.questions.map((q,k)=>{const item=q.options[q.picks[j]];return '<span class="'+(q.picks[j]===answers[k]?'agree':'')+'">'+source('e',item.slug,item.name)+'</span>'}).join(' · ')}</div>`).join('')}`).join('')}
 <p>노란색은 같은 선택입니다. 원문에서는 표기된 주를 확인하세요. 주마다 가장 낮은 순위 숫자 중 처음 등장한 브랜드로 계산했어요.</p></details></article>`
}
export function changeCase(d,answers,scope,swap=false){
 const root=scope.closest('.casefile'),sel=Array.from(root.querySelectorAll('select'),s=>s.value);
 if(swap)sel[2]=sel[2]==='도미노피자'?'파파존스':'도미노피자';
 const col=scope.dataset.col;
 const div=document.createElement('div');div.innerHTML=timecase(d,answers,sel);
 const next=div.firstElementChild;root.replaceWith(next);
 next.querySelector(col?'[data-col="'+col+'"]':'button').focus({preventScroll:true})
}
