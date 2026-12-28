import {decompose,solve} from './engine.mjs';

export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const enc=s=>encodeURIComponent(s);
export const origin='https://www.genrank.com/ko-kr/';
export function ext(kind,slug,body){
 return '<a target="_blank" rel="noopener noreferrer" href="'+origin+kind+'/'+enc(slug)+'">'+body+'<span class="out" aria-hidden="true">↗</span></a>';
}
export const glyphs={
 next:'M4 12h16m-7-7 7 7-7 7',back:'M20 12H4m7-7-7 7 7 7',close:'M5 5l14 14M19 5 5 19',
 book:'M12 6Q7 2 2 5v15q5-3 10 1 5-4 10-1V5q-5-3-10 1v15',
 mail:'M3 5h18v14H3z M3 6l9 7 9-7',reload:'M20 11a8 8 0 1 0-2 7M20 4v7h-7',
 check:'M4 13l5 5L20 6',down:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
 sun:'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
 camera:'M3 7h5l2-3h4l2 3h5v13H3z M16 13a4 4 0 1 0-8 0 4 4 0 1 0 8 0',
 print:'M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6z',send:'M12 15V3m-5 5 5-5 5 5M5 11H3v10h18V11h-2',
 eye:'M2 12Q12-3 22 12 12 27 2 12M15 12a3 3 0 1 0-6 0 3 3 0 1 0 6 0',
 pin:'M12 22Q4 14 4 9a8 8 0 0 1 16 0q0 5-8 13M15 9a3 3 0 1 0-6 0 3 3 0 1 0 6 0',
};
export const icon=k=>'<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" aria-hidden="true"><path d="'+glyphs[k]+'"/></svg>';
export const fmt=week=>week.split('-').join('.');
export const statusText=d=>d.kind==='api'?'측정 주 '+fmt(d.week):'연습 자료 · '+fmt(d.week)+' 주';
export function cleaned(brands){
 return brands.map(b=>({...b,name:b.name.replace(/\s*[(（][^()（）]*[)）]\s*$/u,'').trim()})).filter(b=>/[가-힣]/.test(b.name));
}
export const cats=d=>d.categories.map(c=>ext('c',c.key,esc(c.name))).join(' · ');
export const catName=(d,k)=>d.categories.find(c=>c.key===k)?.name||k;
export function scopeOf(d,mode) {
 const list=cleaned(d.brands), q=d.questions?.find(x=>x.slug===mode);
 if(mode?.startsWith('brand:'))return list.filter(b=>b.slug===mode.slice(6));
 return !mode ? list : q? list.filter(b=>q.hits[b.slug]>0):list.filter(b=>b.category===mode);
}
export function topics(d,mode) {
 return [['','전체'],...d.categories.map((c,i)=>[c.key,i?'외식':'카페']),...(d.questions||[]).map(q=>[q.slug,q.label])].map(([key,label])=>`<button type="button" data-mode="${esc(key)}" aria-pressed="${mode===key}">${esc(label)}</button>`).join('');
}
export function evidence(d,mode){
 if(mode?.startsWith('brand:')){
  const b=scopeOf(d,mode)[0];
  return b?sourceFor(d,b):'이번 주에는 이 간판이 없어요.';
 }
 const q=d.questions?.find(x=>x.slug===mode);
 return (q ? ext('q',q.slug,esc(q.text))+' · 응답 '+q.answers+'건' : mode?ext('c',mode,esc(catName(d,mode))):cats(d))+' <span class="date">'+statusText(d)+'</span>';
}
export function sourceFor(d,b,mode=''){
 const q=d.questions?.find(x=>x.slug===mode);
 return '<span class="byline">'+ext('e',b.slug,esc(b.name))+' · '+ext('c',b.category,esc(catName(d,b.category))+' '+b.rank+'위')+(q?' · '+ext('q',q.slug,esc(q.label)+' '+q.hits[b.slug]+'/'+q.answers+'건'):'')+' <span class="date">'+statusText(d)+'</span></span>';
}
export const examples=['하루','나비','사랑','민지','지우','아빠','엄마','바다','소라','봄','별','우주','강아지','토끼','노을','고마워','하늘','다온','우리','다람쥐','공룡','새해'];
export function stats(pool,part){return pool.filter(b=>decompose(b.name).some(l=>l.parts.includes(part)))}
export function choose(d,mode){
 let pool=scopeOf(d,mode);
 const ok=examples.filter(x=>solve(x,pool).possible);
 return [...ok.filter(x=>solve(x,pool).stops.length===2),...ok.filter(x=>solve(x,pool).stops.length!==2),...examples.filter(x=>!ok.includes(x))].slice(0,3);
}
// Compare the same word across two actual question cohorts. Never assume a winner.
export function discovery(d) {
 if(d.kind!=='api'||d.questions?.length!==2)return;
 const groups=d.questions.map(q=>({q,pool:scopeOf(d,q.slug)}));
 if(groups.some(g=>!g.pool.length))return;
 const winter=/-(12|01)-/.test(d.week);
 for(const sample of [...(winter?['새해']:[]),'햇살','사랑','별','소풍','꽃','지우','하루','강아지']){
  const results=groups.map(g=>({...g,plan:solve(sample,g.pool)}));
  const win=results.find(g=>g.plan.possible&&g.plan.stops.length===2);
  const miss=results.find(g=>g.plan.missing.length===1);
  if(!win||!miss)continue;
  const part=miss.plan.missing[0], unique=stats(win.pool,part);
  if(unique.length===1)return {sample,win,miss,part,only:unique[0]};
 }
}
export function fact(d,mode) {
 const trick=!mode&&discovery(d);
 if(trick){
  const {sample,win,miss,part,only}=trick;
  return `<div class="bigletter" aria-hidden="true">${part}</div><div class="finding"><b>${esc(miss.q.label)} 간판 ${miss.pool.length}개로 안 되는 ‘${sample}’, ${esc(win.q.label)} 간판 2개면 돼요!</b>
  <p>${ext('q',miss.q.slug,esc(miss.q.label)+' 후보 '+miss.pool.length+'개')}엔 ‘${part}’이 없어요. ${ext('q',win.q.slug,esc(win.q.label)+' 후보 '+win.pool.length+'개')} 중에는 ${ext('e',only.slug,esc(only.name))} 딱 한 곳에 있어요.</p>
  <div class="byline">GenRank.com API · 질문별 AI 응답 ${miss.q.answers}건과 ${win.q.answers}건 · ${statusText(d)}</div></div>
  <button class="go" data-challenge="${esc(win.q.slug)}" data-word="${sample}">${esc(win.q.label)} 간판으로 ${sample} 찾기 ${icon('next')}</button>`;
 }
 const pool=scopeOf(d,mode);
 if(!pool.length) return '<p>이 주에 겹치는 한글 간판이 없어요. 전체 간판으로 산책해 보세요.</p>';
 const sample=choose(d,mode)[0], r=solve(sample,pool);
 const p=r.targets.map(part=>({part,found:stats(pool,part)})).sort((a,b)=>a.found.length-b.found.length)[0];
 return `<div class="bigletter" aria-hidden="true">${p.part}</div><div class="finding"><b>‘${sample}’에서 가장 찾기 힘든 모양은 ‘${p.part}’</b>
 <p>간판 ${pool.length}개 중 ${p.found.length}개에서 찾았어요. ${p.found.slice(0,2).map(b=>ext('e',b.slug,esc(b.name))).join(', ')}${p.found.length?(p.found.length>2?' 등에서':'에서')+' 찾아보세요.':''}</p>
 <div class="byline">${evidence(d,mode)}</div></div><button class="go" data-word="${sample}">${sample} 찾기 ${icon('next')}</button>`;
}
export function home(d,ctx={},offline=false){
 const mode=ctx.mode||'', b=ctx.brand&&cleaned(d.brands).find(b=>b.slug===ctx.brand), q=d.questions?.find(q=>q.slug===mode), choices=choose(d,mode);
 const pre=b?'‘'+esc(b.name)+'’에서 어떤 모양을 찾을까?':q?esc(q.label)+' 간판에서 이름 찾기':mode?esc(catName(d,mode))+' 산책':'간판으로 노는 한글 놀이';
 return `<section class="hero">
 <div class="lead"><div class="tag">${icon('sun')}${pre}</div>
 <h1>간판에서<br><span>내 이름</span> 찾기</h1>
 <p>아이와 걷는 길, 간판에서 자음과 모음을 모아<br class="wide"> 세상에 하나뿐인 이름 엽서를 만들어요.</p></div>
 <div class="street"><img src="street.svg" width="670" height="405" alt="동네 간판을 찾아 카메라를 든 강아지 탐험대장"></div>
 <div class="start"><form id="wordform" novalidate><label class="sr" for="word">찾을 이름 또는 낱말, 한글 한 자부터 네 자</label>
 <input id="word" placeholder="이름이나 낱말을 적어요" autocomplete="off" spellcheck="false" maxlength="10" value="${esc(ctx.word||'')}"><button class="primary" type="submit">산책 시작 ${icon('next')}</button></form>
 <div id="warn" role="alert"></div><div class="samples"><span>바로 해보기</span>${choices.map(x=>'<button data-word="'+x+'">'+x+'</button>').join('')}</div></div></section>
 ${b?`<section class="fact"><div class="bigletter">${decompose(b.name)[0]?.parts[0]||''}</div><div class="finding"><b>${esc(b.name)} 간판에서 모을 수 있는 모양</b><p>${[...new Set(decompose(b.name).flatMap(x=>x.parts))].join(' · ')}</p>${sourceFor(d,b)}</div><button data-challenge="brand:${esc(b.slug)}" data-word="${decompose(b.name)[0]?.char}" class="go">첫 글자 놀이 ${icon('next')}</button></section>`:`<section class="fact" id="fact">${fact(d,mode)}</section>`}
 <details class="catalog"><summary>이번 주 간판과 놀이 기준</summary><div class="inside">${catalog(d,offline)}</div></details>`;
}
export function catalog(d,offline){
 const link=(k,val,t)=>offline?'<button data-'+(k==='b'?'brand':'scope')+'="'+esc(val)+'">'+esc(t)+'</button>':'<a href="/'+k+'/'+enc(val)+'/">'+esc(t)+'</a>';
 return `<p>GenRank.com에서 두 업종별 AI 추천 상위 50개 중 한글이 있는 이름을 고릅니다. 같은 브랜드는 더 높은 순위로 한 번만 세고, 괄호 안의 분류 문구는 뺍니다. 질문별 산책은 유효한 답변에서 한 번 이상 언급된 후보만 씁니다. 실제 지점의 위치나 간판 표기, 판매량을 보장하지 않아요.</p><p>각 이름을 24가지 기본 자모 모양으로 나눕니다. 한 번 찾은 모양은 다시 쓸 수 있어요. 모을 수 있는 모양을 모두 담는 간판 수를 최소로 하고, 동률이면 업종별 순위의 합이 작은 조합부터 보여 줍니다.</p>
 ${(d.questions||[]).map(q=>`<p>${link('q',q.slug,q.text)} · ${ext('q',q.slug,'질문 원문')} · ${statusText(d)}</p>`).join('')}
 ${d.categories.map(c=>`<h3>${link('c',c.key,c.name)} · ${ext('c',c.key,'업종 원문')} · ${statusText(d)}</h3><div class="links">${cleaned(d.brands).filter(b=>b.category===c.key).map(b=>`<span>${link('b',b.slug,b.name)} ${ext('e',b.slug,'원문')}</span>`).join('')}</div>`).join('')}`;
}
