export const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
export const fmt=s=>s.replaceAll('-','.');
export const names=[];
export const letters=['치킨','햄버거','피자','커피'];
export const short=s=>s.replace(/^Naver AI Tab$/,'네이버 AI탭').replace(/^Naver AI Briefing$/,'네이버 AI 브리핑').replace(/^Google AI Overviews$/,'구글 AI 개요').replace(/^Claude .*/,'Claude').replace(/^Gemini .*/,'Gemini').replace(/^GPT-.*/,'ChatGPT');
export const fmtModel=m=>esc(short(m.name));
export const source=(kind,slug,label)=>`<a target="_blank" rel="noopener noreferrer" href="https://www.genrank.com/ko-kr/${kind}/${encodeURIComponent(slug)}">${esc(label)}</a>`;
export const ref=(q,data)=>`<span class="ref">${fmt(data.week)} 측정 주 · ${source('q',q.slug,q.label+' 원문')}</span>`;
const paths={
 mail:'M2.5 5h19v14h-19zM3 6l9 7 9-7M3 18l6.5-7M21 18l-6.5-7',
 play:'M3 10l9-7 9 7v11H3zM3 10l9 6 9-6M3 21l6-7M21 21l-6-7',
 star:'M3 21l1-5L17 3q1-1 2 0l2 2q1 1 0 2L8 20zM15 5l4 4M5 15l4 4',
 find:'M18 10a7.5 7.5 0 1 0-15 0 7.5 7.5 0 0 0 15 0M16 15l5 6',
 volume:'M3 9h4l5-4v14l-5-4H3zM15 9q3 3 0 6M18 6q6 6 0 12',
 mute:'M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6l-6 6',
 how:'M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0M9 9a3 3 0 1 1 5 2l-2 2v1m0 3v.1',
 share:'M12 15V2M7 7l5-5 5 5M5 10H3v11h18V10h-2',
 arrow:'M3 12h17m-6-6l6 6-6 6',
 book:'M12 6Q6 3 2 5v14q4-2 10 1 6-3 10-1V5q-4-2-10 1v14',
 history:'M4 6v5h5M4 11a9 9 0 1 1 1.2 6M13 7v6l3 2',
 close:'M5 5l14 14M19 5L5 19'
};
export const icon=i=>`<svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[i]}"/></svg>`;
const food=[
 'M7 15C1 6 12 1 17 4q7 5 0 11-6 4-10 0Zm-1-1-3 2q-3 0-2 3t3 1q3 3 4-1l2-3M12 7q3-2 5 1',
 'M3 10q1-7 9-7t9 7ZM2 14h6l4 2 4-2h6M3 17q0 4 4 4h10q4 0 4-4M9 6h.5m4 1h.5',
 'M3 6q9-7 18 0L12 22ZM5 9q7-5 14 0M11 10a1.4 1.4 0 1 1-2.8 0 1.4 1.4 0 1 1 2.8 0M13 14h.2M15 10h.2',
 'M3 8h14v5q0 6-7 6t-7-6zM17 9h2q6 0 2 5l-4 1M2 22h18M7 5l1-3m3 3 1-3'
];
export const menu=i=>`<svg class="food" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"><path d="${food[i]}"/></svg>`;
export const avatar=i=>`<img class="avatar" src="/art/print${i%6}.svg" alt="">`;
export const btn=(id,t,style='',other='')=>`<button data-do="${id}" class="${style}" ${other}>${t}</button>`;
export const bar=()=>`<header><a class="logo" aria-label="너지? 첫 화면" href="/">${icon('mail')}너지<span>?</span></a><nav>${btn('solo','오늘의 추리') }${btn('history','내 기록')}${btn('help','이용 방법') }${btn('sound',icon('mute'),'square','aria-label="효과음 켜기"')}</nav></header>`;
export function landing(data){
 return `<div class="scene">
  <div class="heading">
   <div class="badge">취향으로 여는 그림 편지</div>
   <h1>내 단골을 아는<br>너에게<em>.</em></h1>
  </div>
  <button class="hero" data-do="sample" aria-label="봉투를 열어 연습하기"><img fetchpriority="high" src="/art/letter.webp" width="1402" height="1122" alt="꽃이 그려진 편지와 붉은 밀랍으로 봉한 청록색 봉투"></button>
  <div class="dock">
   <p>내가 좋아하는 가게를 맞힐 때마다<br>친구에게 그림 편지가 조금씩 열려요.</p>
   <div class="actions">${btn('make',icon('star')+'편지 쓰기','primary') }${btn('sample','한 통 열어보기'+icon('arrow'),'secondary')}</div>
   <div id="recent"></div>
  </div></div>
  <section class="after"><button data-do="change" class="feature"><span class="issue">세 주의 기록</span><span>같은 편지인데, 여는 데 필요한 단서는 왜 달라질까요?</span>${icon('arrow')}</button></section>
  <div id="streak" class="minor"></div>`
}

export const footer=d=>`<div class="links">${btn('facts','AI 답변 보기')}<span>·</span>${btn('change','3주간 뒤집힌 입맛')}<span>·</span><a href="https://www.genrank.com/ko-kr" target="_blank" rel="noreferrer">출처 GenRank.com</a><span id="week">${fmt(d.week)} 측정 주</span></div><div id="network"></div><details class="proof"><summary>이번 주 실제 답과 출처</summary><p>${fmt(d.week)} 측정 주 · GenRank.com API · 한국어 전국</p>${d.questions.map(q=>'<p><a href="/q/'+encodeURIComponent(q.slug)+'/">'+esc(q.label)+' 대표 답</a> · '+q.options.map(o=>'<a href="/b/'+encodeURIComponent(o.slug)+'/">'+esc(o.name)+'</a>').join(' · ')+' · '+source('q',q.slug,'질문 원문')+' · <a href="/c/'+encodeURIComponent(q.category)+'/">'+esc(q.categoryName)+'</a></p>').join('')}<a href="/demo.mp4">편지 여는 과정 보기 · 28초</a></details>`;
export function indexList(d){
 const cats=new Map(d.questions.map(q=>[q.category,q.categoryName]));
 return [ ['/', '너지? | 내 입맛을 맞혀야 열리는 그림 편지','그림을 그리고 치킨부터 커피까지 네 가지 취향을 고르세요. 내 단골을 맞힐 때마다 AI 6곳의 실제 추천 도장이 떨어져 편지가 드러납니다.'],
 ['/play/','친구에게서 그림 편지가 왔어요 | 너지?','우리 자주 가던 곳, 기억나? 단골을 맞히면 그림 편지가 열려요.'],
 ['/daily/','오늘의 추리 | 너지?','치킨과 피자, 햄버거, 커피. 일곱 명의 답과 오늘의 단서로 단 한 명을 찾아보세요.'],
 ...d.questions.map(q=>['/q/'+encodeURIComponent(q.slug)+'/',q.label+' 편 · '+q.text+' | 너지?',q.label+'을 고를 때 '+fmt(d.week)+' 주 AI 6곳의 답에서 가장 앞선 브랜드는? 원문과 동순위를 보고 친구에게 취향 문제를 보내 보세요.']),
 ...[...cats].map(([k,n])=>['/c/'+encodeURIComponent(k)+'/',n+' 추리 자료실 | 너지?',n+' 질문의 AI별 실제 답을 확인하고 나만의 취향 문제를 만드세요. '+fmt(d.week)+' 측정 주 자료입니다.']),
 ...d.questions.flatMap(q=>q.options.map(o=>['/b/'+encodeURIComponent(o.slug)+'/',o.name+' · '+q.label+' 취향 단서 | 너지?',fmt(d.week)+' 주 '+q.label+' 질문에서 '+o.name+' 언급은 6곳 중 '+o.hits+'곳, 게임 대표 답은 '+o.first+'곳입니다. 추천 순서와 언급 횟수를 비교해 보세요.']))];
}
export function facts(data,path='/',page=false){
 const ask=data.questions.filter(q=>path==='/'||path==='/q/'+encodeURIComponent(q.slug)+'/'||path==='/c/'+encodeURIComponent(q.category)+'/'||q.options.some(o=>path==='/b/'+encodeURIComponent(o.slug)+'/'));
 return `<section class="facts"><h2>AI 추천 기록</h2><p>출처 <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noreferrer">GenRank.com</a> · 한국어 전국 · ${fmt(data.week)} 측정 주</p>
 <p>AI 6곳의 각 답변에서 순위 숫자가 가장 작은 브랜드를 하나씩 골랐어요. 공동 순위면 API 배열의 앞쪽을 씁니다. 실제 주문량이나 인기 순위와는 달라요.</p>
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
