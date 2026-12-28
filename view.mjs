export const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
export const fmt=s=>s.replaceAll('-','.');
export const names=['치즈냥','개굴이','토순이','까망이','펭구','핑키','삐약이'];
export const letters=['치킨','햄버거','피자','커피'];
export const short=s=>s.replace(/^Naver AI Tab$/,'네이버 AI탭').replace(/^Naver AI Briefing$/,'네이버 AI 브리핑').replace(/^Google AI Overviews$/,'구글 AI 개요').replace(/^Claude .*/,'Claude').replace(/^Gemini .*/,'Gemini').replace(/^GPT-.*/,'ChatGPT');
export const fmtModel=m=>esc(short(m.name));
export const source=(kind,slug,label)=>`<a target="_blank" rel="noopener noreferrer" href="https://www.genrank.com/ko-kr/${kind}/${encodeURIComponent(slug)}">${esc(label)}</a>`;
export const ref=(q,data)=>`<span class="ref">${fmt(data.week)} 측정 주 · ${source('q',q.slug,q.label+' 원문')}</span>`;
const pixels={
 find:'M4 1h6v2H4zM2 3h2v2H2zM1 5h2v5H1zM10 3h2v2h-2zM11 5h2v5h-2zM2 10h2v2H2zM4 12h6v2H4zM10 10h3v3h-3zM12 12h3v3h-3zM14 14h2v2h-2zM5 5h3v1H6v2H5z',
 play:'M3 1h2v1h2v2h2v1h2v1h2v1h2v2h-2v1h-2v1H9v1H7v2H5v1H3z',
 volume:'M1 6h3V5h2V3h2V2h1v12H8v-1H6v-2H4v-1H1zM11 5h1v1h1v4h-1v1h-1zM13 3h1v1h1v2h1v4h-1v2h-1v1h-1v-2h1V5h-1z',
 mute:'M0 6h3V5h2V3h2V2h1v12H7v-1H5v-2H3v-1H0zM10 5h2v2h2V5h2v2h-2v2h2v2h-2V9h-2v2h-2V9h2V7h-2z',
 how:'M4 2h8v1h1v4h-2v1H9v2H7V7h2V6h2V4H5v2H3V3h1zM7 12h2v2H7z',
 share:'M2 6h4v4H2zM10 1h4v4h-4zM10 11h4v4h-4zM6 5h2v2H6zM8 4h2v2H8zM6 9h2v2H6zM8 10h2v2H8z',
 star:'M7 0h2v4h3v2h4v2h-4v2H9v5H7v-5H4V8H0V6h4V4h3z',
 close:'M2 2h2v2H2zM4 4h2v2H4zM6 6h4v4H6zM10 4h2v2h-2zM12 2h2v2h-2zM2 12h2v2H2zM4 10h2v2H4zM10 10h2v2h-2zM12 12h2v2h-2z'
};
export const icon=i=>`<svg class="ico" aria-hidden="true" viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="currentColor" d="${pixels[i]}"/></svg>`;
export const avatar=i=>`<img class="avatar" src="/art/${i+1}.svg" alt="">`;
export const menu=i=>`<img class="food" src="/art/m${i}.svg" alt="">`;
export const btn=(id,t,style='',other='')=>`<button data-do="${id}" class="${style}" ${other}>${t}</button>`;
export const bar=()=>`<header><a class="logo" href="/"><img src="/art/4.svg" alt="">너<span>지?</span></a><nav>${btn('sound',icon('volume'),'square','aria-label="효과음 끄기"') }${btn('help',icon('how')+'게임 방법','info')}</nav></header>`;
export function landing(data){
 return `<div class="scene">
  <div class="heading">
   <div class="badge">${icon('star')} AI 6곳이 가린 그림 편지 ${icon('star')}</div>
   <h1>내 <em>입맛</em>을 맞혀야<br>열리는 편지<em>!</em></h1>
  </div>
  <div class="line">${names.map((n,i)=>`<button class="pal" data-do="pal:${i}" aria-label="${i+1}번 ${n}의 한마디" style="--i:${i}">${avatar(i)}<span>${i+1}</span></button>`).join('')}</div>
  <div class="shine"></div>
 </div>
 <div class="dock">
  <p>친구가 내 단골을 맞힐 때마다<br><b>내가 그린 그림</b>이 한 조각씩 보여요.</p>
  <div class="actions">${btn('sample',icon('play')+'한 통 열어보기','primary') }${btn('make',icon('star')+'내 편지 그리기','secondary')}</div>
  <div class="twins">${btn('solo',icon('find')+' 오늘의 추리','plain')}${btn('change','3주간 뒤집힌 입맛','plain')}</div><div id="streak" class="minor"></div>
  <div id="recent"></div>
 </div>`
}
export const footer=d=>`<div class="links">${btn('facts','AI 답변 보기')}<span>·</span>${btn('history','내 기록')}<span>·</span><a href="https://www.genrank.com/ko-kr" target="_blank" rel="noreferrer">출처 GenRank.com</a><span id="week">${fmt(d.week)} 측정 주</span></div><div id="network"></div><details class="proof"><summary>이번 주 실제 답과 출처</summary><p>${fmt(d.week)} 측정 주 · GenRank.com API · 한국어 전국</p>${d.questions.map(q=>'<p><a href="/q/'+encodeURIComponent(q.slug)+'/">'+esc(q.label)+' 대표 답</a> · '+q.options.map(o=>'<a href="/b/'+encodeURIComponent(o.slug)+'/">'+esc(o.name)+'</a>').join(' · ')+' · '+source('q',q.slug,'질문 원문')+' · <a href="/c/'+encodeURIComponent(q.category)+'/">'+esc(q.categoryName)+'</a></p>').join('')}<a href="/demo.mp4">실제로 편지 열어보기 · 시연 영상</a></details>`;
export function indexList(d){
 const cats=new Map(d.questions.map(q=>[q.category,q.categoryName]));
 return [ ['/', '너지? | 내 입맛을 맞혀야 열리는 그림 편지','그림을 그리고 치킨부터 커피까지 네 가지 취향을 고르세요. 내 단골을 맞힐 때마다 AI 6곳의 실제 추천 도장이 떨어져 편지가 드러납니다.'],
 ['/play/','친구에게서 그림 편지가 왔어요 | 너지?','내가 평소 먹는 치킨과 커피, 기억나? 단골을 맞히고 그림 편지를 열어 봐.'],
 ['/daily/','오늘의 추리 | 너지?','치킨과 피자, 햄버거, 커피. 일곱 명의 답과 오늘의 단서로 단 한 명을 찾아보세요.'],
 ...d.questions.map(q=>['/q/'+encodeURIComponent(q.slug)+'/',q.label+' 편 · '+q.text+' | 너지?',q.label+'을 고를 때 '+fmt(d.week)+' 주 AI 6곳의 답에서 가장 앞선 브랜드는? 원문과 동순위를 보고 친구에게 취향 문제를 보내 보세요.']),
 ...[...cats].map(([k,n])=>['/c/'+encodeURIComponent(k)+'/',n+' 추리 자료실 | 너지?',n+' 질문의 AI별 실제 답을 확인하고 나만의 취향 문제를 만드세요. '+fmt(d.week)+' 측정 주 자료입니다.']),
 ...d.questions.flatMap(q=>q.options.map(o=>['/b/'+encodeURIComponent(o.slug)+'/',o.name+' · '+q.label+' 취향 단서 | 너지?',fmt(d.week)+' 주 '+q.label+' 질문에서 '+o.name+' 언급은 6곳 중 '+o.hits+'곳, 게임 대표 답은 '+o.first+'곳입니다. 추천 순서와 언급 횟수를 비교해 보세요.']))];
}
export function facts(data,path='/',page=false){
 const ask=data.questions.filter(q=>path==='/'||path==='/q/'+encodeURIComponent(q.slug)+'/'||path==='/c/'+encodeURIComponent(q.category)+'/'||q.options.some(o=>path==='/b/'+encodeURIComponent(o.slug)+'/'));
 return `<section class="facts"><h2>AI 답변 수사첩</h2><p>출처 <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noreferrer">GenRank.com</a> · 한국어 전국 · ${fmt(data.week)} 측정 주</p>
 <p>AI 6곳의 각 답변에서 순위 숫자가 가장 작은 브랜드를 하나씩 골랐어요. 공동 순위면 API 배열의 앞쪽을 씁니다. 무작위 배역이며 실제 주문이나 인기 순위와는 달라요.</p>
 ${ask.map(q=>{
 const i=data.questions.indexOf(q),opts=q.options,example=opts.find(o=>path==='/b/'+encodeURIComponent(o.slug)+'/')||[...opts].sort((a,b)=>(b.hits-b.first)-(a.hits-a.first))[0];
 return `<article><h3>${menu(i)} <a href="/q/${encodeURIComponent(q.slug)}/">${esc(q.text)}</a></h3>
 <div>${ref(q,data)} · ${source('c',q.category,q.categoryName)}</div>
 <p class="odd">${source('e',example.slug,example.name)} 언급은 6곳 중 <strong>${example.hits}곳</strong>, 게임의 대표 답은 <strong>${example.first}곳</strong>이에요.</p>
 <table><caption>게임 후보별 집계 · ${ref(q,data)}</caption><thead><tr><th>선택지</th><th>언급</th><th>대표 답</th><th>출처</th></tr></thead><tbody>${opts.map(o=>`<tr><td><a href="/b/${encodeURIComponent(o.slug)}/">${esc(o.name)}</a></td><td>${o.hits}/6</td><td>${o.first}/6</td><td>${source('e',o.slug,'원문')}</td></tr>`).join('')}</tbody></table>
 <details ${page?'open':''}><summary>AI별 대표 답과 동순위</summary><p>${ref(q,data)}</p>${q.picks.map((v,k)=>`<div class="model"><span>${esc(data.models[k].name)}</span> <b>${source('e',opts[v].slug,opts[v].name)}</b> (${q.ranks[k]}위)${q.ties[k].length?'<br>같은 순위 · '+esc(q.ties[k].join(', ')):''}</div>`).join('')}</details>
 <a class="more" href="/c/${encodeURIComponent(q.category)}/">${esc(q.categoryName)} 단서 모음</a></article>`
 }).join('')}<p>언급 수는 같은 브랜드 식별자가 한 답변에 여러 번 나와도 한 번만 세요. 식별자가 다른 별칭은 합치지 않아요. 고를 수 있는 추가 후보도 실제 언급에서 가져옵니다.</p></section>`
}
