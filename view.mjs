export const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
export const path=(kind,slug)=>'/'+kind+'/'+encodeURIComponent(slug)+'/';
const root='https://www.genrank.com/ko-kr/';
export const link=(k,v)=>`<a href="${esc(k)}" rel="noopener noreferrer" target="_blank">${esc(v)}</a>`;
export const ref=(k,s,v)=>link(root+k+'/'+encodeURIComponent(s),v);
export const brand=b=>ref('e',b.slug,b.name);
export const category='services-restaurant-brands';
const explain='함께 추천된 적 없는 두 집으로 6초 발음 주문을 만드는 과정입니다.';
export const wk=d=>`출처 ${link(root,'GenRank.com')} · ${d.week.replaceAll('-','.')} 측정 주`;
export const proof=c=>`<span class="source">${wk(c)} · ${ref('q',c.slug,c.label+' 질문')}</span>`;
export const fmt=ms=>(Math.ceil(ms/10)/100).toFixed(2);
export const ok=r=>r.stumble===0&&r.ms<=6000;
export const verdict=r=>r.stumble?r.stumble+'줄 불일치':ok(r)?'성공':'시간 초과';
export function routeList(d){
 const routes=new Map();
 const add=(url,title,desc)=>{if(!routes.has(url))routes.set(url,[url,title,desc])};
 add('/','안 씹고 6초 | 이 주문 한 번에 읽을 수 있어?','AI가 직접 듣는 발음 대결. 6초 안에 읽고 친구에게 같은 주문으로 도전하세요.');
 add('/why/','어떻게 만든 주문일까? | 안 씹고 6초',explain);
 add(path('c',category),'외식 프랜차이즈 발음 대결 | 안 씹고 6초',d.items.map(c=>c.label).join(' · ')+' 추천에서 이름이 겹치는 상호를 찾습니다.');
 for(const c of d.items){
  add(path('play',c.id),c.label+' 주문 도전 | 안 씹고 6초',c.lines.join(' ')+' 이 주문, 한 번에 읽을 수 있어요?');
  add(path('q',c.slug),c.text+' | 안 씹고 6초',c.label+' 질문에서 찾은 '+c.pairs+'쌍과 주문에 뽑힌 두 집의 근거입니다.');
  for(const v of [c.a,c.b,c.bridge])add(path('e',v.slug),v.name+' | 안 씹고 6초',v.name+'의 추천 순서와 '+c.label+' 발음 도전에 연결된 두 답을 봅니다.');
 }
 return [...routes.values()];
}
const icons={
 clock:'M6 7a8.5 8.5 0 1 0 12 0A8.5 8.5 0 0 0 6 7M12 5V2M9 2h6m-3 11 4-4m2-2 2-2',
 mic:'M9 5a3 3 0 1 1 6 0v6a3 3 0 1 1-6 0zM5 10v1a7 7 0 1 0 14 0v-1m-7 8v4m-3 0h6',
 stop:'M5 5h14v14H5z',
 menu:'M3 5h18M3 12h18M3 19h18',
 cup:'M6 3h12v6a6 6 0 0 1-12 0zM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 3v6m-5 0h10',
 close:'M5 5l14 14m0-14L5 19',
 share:'M12 14V2m-5 5 5-5 5 5M6 10H3v11h18V10h-3',
 refresh:'M21 9a9 9 0 1 0-.4 7M21 3v6h-6',
 info:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 11v6m0-10v.5',
 camera:'M2 6h5l2-3h6l2 3h5v14H2zM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
};
export const icon=k=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[k]}"/></svg>`;
export const btn=(k,label,cl='',ic='')=>`<button type="button" class="${cl}" data-a="${k}">${ic?icon(ic):''}${label}</button>`;
export const header=()=>`<header><a class="brand" href="/"><img src="/mark.svg" alt="">안 씹고 <i>6초</i></a><nav>${btn('how','하는 법','','info')}<a href="/why/">주문의 비밀</a></nav></header>`;
export const footer=d=>`<footer><div>${wk(d)} · API</div><div><a href="/why/">계산 근거</a><a href="${path('c',category)}">외식 브랜드</a><a href="https://anssipgo.jssush728.chatgpt.site/demo.mp4">시연 영상</a><a href="https://github.com/gaseol-safety/geulsanchaek/tree/anssipgo">GitHub</a></div></footer>`;
export function evidence(c,full=false){
 return `<section class="evidence"><div class="kicker">이번 주 ${c.label} 주문의 비밀</div><h2>두 가게가 나란히 나온 답은 <i>${c.both}개.</i></h2>
 <p>AI 여섯 곳에 “${ref('q',c.slug,c.text)}”라고 물은 기록에서 ${brand(c.a)}${particle(c.a.name)} ${brand(c.b)} 두 곳을 함께 언급한 답은 없었습니다. 두 답에 공통으로 나온 가게는 <b>${brand(c.bridge)}</b>입니다.</p>
 <div class="compare">${[c.left,c.right].map((m,i)=>`<div><strong>${esc(m.name)}</strong><span>${m.rank}번째 &nbsp;${brand(i?c.b:c.a)}</span><span>${m.via}번째 &nbsp;${brand(c.bridge)}</span></div>`).join('')}</div>
 <p>한글 상호로 만든 ${c.total}쌍 중 ${c.pairs}쌍이 이렇게 다른 한 곳을 통해서만 이어졌습니다. ${c.suffix?'‘'+esc(c.suffix)+'’처럼 끝이 겹치는 글자와':'겹치는 글자와'} 받침 수, 이름 길이를 따져 이 두 집을 골랐습니다. <b>${c.syllables}음절</b>을 시간 안에 읽으려면 초당 약 <b>${(c.syllables/6).toFixed(1)}음절</b>을 말해야 합니다.</p>
 <div class="refs">${proof(c)} ${full?'':`<a href="${path('q',c.slug)}">선정 과정 보기</a>`}</div>
 ${full?`<div class="refs">가게별 근거 &nbsp;${[c.a,c.bridge,c.b].map(b=>`<a href="${path('e',b.slug)}">${esc(b.name)}</a>`).join(' · ')} · <a href="${path('play',c.id)}">이 주문 도전</a></div>`:''}</section>`;
}
function particle(name){const n=name.charCodeAt(name.length-1)-44032;return n>=0&&n%28?'과':'와'}
export const printed=(c,active=-1)=>c.lines.map((s,i)=>`<div class="line ${i%2?'red':''} ${i===active?'lit':''}" data-line="${i}">${esc(s)}</div>`).join('');
export function play(d,c,room){
 const i=d.items.findIndex(x=>x.id===c.id);
 return `<section class="board">
 <div class="poster"><img src="/food/${c.id}.webp" alt="${c.label} 연출 사진" fetchpriority="high"><div class="title"><div class="tag">${room?'친구가 보낸 주문':'오늘의 발음 도전'}</div><h1>${room?'이 기록,':'이 주문,'}<br><span>${room?'깰 수 있어?':'한 번에 돼?'}</span></h1></div>
 <div class="photolabel">메뉴 연출 사진</div></div>
 <div class="ticket">
 <div class="summary"><div><small>주문표 &nbsp;${String(i+1).padStart(2,'0')} / ${String(d.items.length).padStart(2,'0')}</small><strong>${c.label} · ${c.syllables}음절</strong></div>${btn('menu','다른 주문','outline','menu')}</div>
 <div id="against"></div>
 <div id="words" class="words" style="--longest:${Math.max(...c.lines.map(s=>s.length),8)}">${printed(c)}</div>
 <div class="readout"><div class="timer" id="timer" role="timer">6.00<span>초</span></div><div class="personal" id="best">첫 도전</div></div>
 <div class="bar"><span id="fill"></span></div>
 <div id="actions"></div>
 <div class="refs topref">${proof(c)}</div>
 </div></section><div id="status" role="status"></div><div id="room"></div><div id="story">${evidence(c)}</div>`;
}
export function record(d,route,title){
 const [,kind,key]=decodeURIComponent(route).split('/');
 const list=d.items.filter(c=>kind==='q'?c.slug===key:kind==='e'?[c.a,c.b,c.bridge].some(x=>x.slug===key):true);
 return `<article><a href="/">도전 화면으로</a><h1>${esc(title.split(' | ')[0])}</h1><p>${wk(d)} · ${ref('c',category,'외식 프랜차이즈')}</p>
 <p>이번 주 같은 질문에서 한 번도 함께 호명되지 않은 가게를 찾습니다. 서로 다른 두 답에 공통으로 나온 가게를 사이에 두면 연결되는 쌍만 남깁니다.</p>
 <details open><summary>이름이 꼬이는 정도는 어떻게 계산하나요?</summary>
 <p>한글과 공백으로 된 열 글자 이내 상호가 대상입니다. 괄호 설명과 공백을 지우고 양끝의 메뉴명을 단순화해 일부 중복 표기를 합칩니다. AI가 서로 다른 가게로 인식했더라도 같은 상호로 묶일 수 있습니다.</p>
 <p>공통 끝 글자 수 × 14 + 공통 첫 글자 수 × 6 + 겹치는 고유 음절 수 × 3 + 두 이름의 받침 수 + 짧은 이름 길이 − 길이 차 × 2. 한 음절 이상 겹치는 연결 쌍 중 높은 값을 택합니다. 동점일 때 연결 가게와의 공통 끝 글자, 순번 합, 식별자 순으로 고릅니다. 발음 난도를 위한 자체 규칙이며 과학적인 발음 검사는 아닙니다.</p></details>
 ${list.map(c=>`<h2><a href="${path('play',c.id)}">${c.label} 주문</a></h2><p class="example">${esc(c.lines.join(' '))}</p>${evidence(c,true)}<a href="${path('q',c.slug)}">질문별 기록</a>`).join('')}
 <h2>출처와 제작</h2><p>상호와 추천 순서는 GenRank.com API의 전국 측정 응답에서 가져왔습니다. 나머지 말장난은 직접 붙인 가상 주문이며 실제 메뉴나 가게 사이의 협업을 뜻하지 않습니다. 사진은 OpenAI 이미지 생성으로 연출했고 기획, 구현, 검증 및 영상 제작에 Codex를 사용했습니다. 글꼴은 <a href="/body-license.txt">Pretendard</a>입니다.</p></article>`;
}
export function rules(){return `<h2>6초 안에 주문하기</h2><p>‘AI 발음 도전’으로 마이크를 켜고 타이머가 시작되면 주문을 소리 내 읽으세요. 마지막 말과 함께 ‘다 읽었어요’를 누르세요. 키보드에서는 스페이스바로 멈출 수 있어요.</p><p>6초 이내에 네 줄 모두 인식 문장과 일치하면 성공이에요. 화면에서 다르게 들린 말과 빠진 말을 짚어 줍니다. AI는 말한 내용을 글자로 바꿔 비교해요. 상호나 빠른 발음은 잘못 받아쓸 수 있어요. 억양은 채점하지 않아요.</p><p><b>기기 내 AI</b>는 처음 한 번 약 88MB를 받고 녹음과 분석을 기기 안에서 처리해요. 재도전하거나 떠나면 임시 녹음은 삭제돼요. <a href="/ko-v1/licenses.txt">한국어 인식 모델과 라이선스</a></p><p>일부 브라우저는 빠른 인식도 지원해요. 선택하면 음성이 브라우저 제공사의 서비스로 전송될 수 있습니다.</p><p>친구에게 도전하려면 2분 안에 기록을 올리세요. 이때 인식 문장만 서버가 재채점하며 음성과 문장을 저장하지 않아요. 기록표에 순번, 시간과 첫 오류 줄을 표시해요. 한 방은 24회까지, 7일간 열립니다.</p><p>마이크 없는 연습과 파일 연습은 대결에 참여할 수 없어요. 한 번에 30초까지 읽을 수 있습니다.</p>`}
