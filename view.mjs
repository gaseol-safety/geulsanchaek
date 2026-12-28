import {targets,spots,plans,matches,shots,choose,shortDay,when,spot,tower,centered,placeHref,pad,end} from './plan.mjs';
export const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
const url='https://www.genrank.com/ko-kr/';
const cat='places-travel-attractions';
export const link=(to,label)=>`<a target="_blank" rel="noopener noreferrer" href="${esc(to)}">${esc(label)}</a>`;
const ref=(k,slug,label)=>link(url+k+'/'+encodeURIComponent(slug),label);
const inner=(k,slug)=>'/'+k+'/'+encodeURIComponent(slug)+'/';
const fmt=s=>s.replaceAll('-','.');
const names=['야경','데이트'];
export const paths={
 map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2ZM9 3v16m6-14v16',
 cal:'M3 6a1 1 0 011-1h16a1 1 0 011 1v14H3zM7 3v4m10-4v4M3 10h18M12 12v6m-3-3h6',
 save:'M2 6h5l2-3h6l2 3h5v14H2zM16 13a4 4 0 11-8 0 4 4 0 018 0',
 send:'M12 15V2M7 7l5-5 5 5M6 10H4a1 1 0 00-1 1v10h18V11a1 1 0 00-1-1h-2',
 clock:'M22 12a10 10 0 11-20 0 10 10 0 0120 0M12 6v6l4 2',
 swap:'M21 8a9 9 0 10.1 8M21 3v5h-5',
 focus:'M3 8V3h5m8 0h5v5m0 8v5h-5M8 21H3v-5M16 12a4 4 0 11-8 0 4 4 0 018 0',
 pin:'M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1114 0M14.5 10a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0',
 close:'M5 5l14 14M19 5L5 19',
 help:'M22 12a10 10 0 11-20 0 10 10 0 0120 0M9 9a3 3 0 116 0c0 3-3 2.5-3 5m0 3v.2',
};
export const icon=k=>`<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[k]}"/></svg>`;
export const btn=(key,title,ic='',cl='')=>`<button type="button" class="${cl}" data-do="${key}">${ic?icon(ic):''}${title}</button>`;
export const source=(d,q)=>`<span class="source">출처 ${link(url,'GenRank.com')} · ${fmt(d.week)} 측정 주 · ${ref('q',q.slug,'질문 원문')}</span>`;
export function bar(d){return `<header><a href="/" class="brand"><img width="31" height="31" src="/mark.svg" alt="">달을 걸다</a><div class="topsource">출처 ${link(url,'GenRank.com')}<span> · ${fmt(d.week)} 측정 주</span></div><nav><a href="/evidence/">추천의 반전</a>${btn('guide','촬영 안내','help')}</nav></header>`}
export function routeList(d){
 const entries=[['/','달을 걸다 | 서울에서 달과 타워를 한 컷에','야경 사진 위에서 달을 옮기면 그 구도에 가까운 서울 촬영 지점과 시각을 찾습니다. N서울타워와 롯데월드타워, 한국 시각 기준.'],
 ['/evidence/','추천의 반전 | 달을 걸다','AI가 같이 추천한 서울 명소에서 달을 탑 위에 걸 수 있을까요? 방위각과 밤하늘을 대조한 기록입니다.'],
 [inner('c',cat),'관광 명소의 달 촬영 구도 | 달을 걸다','한국 야경과 데이트 질문에 나온 서울 명소를 두 곳씩 짝지은 관측 기록입니다.']];
 const seen=new Set();
 for(const q of d.questions){
   entries.push([inner('q',q.slug),q.text+' | 달을 걸다',q.text+' 여섯 AI의 추천 장소와 탑 위에 달이 오는 시각을 대조합니다.']);
   for(const z of q.models.flatMap(m=>m.found))if(!seen.has(z.slug)){
     entries.push([inner('e',z.slug),z.name+' 달 촬영 기록 | 달을 걸다',z.name+'을 언급한 AI와 서울 달 촬영 구도, 방위각 및 예상 날짜를 확인하세요.']);seen.add(z.slug);
   }
 }
 return entries;
}
function entities(q,p){
 const ls=new Map(matches(q,p).flatMap(z=>z.choices.map(a=>[a.slug,a.name])));
 return Array.from(ls,([k,v])=>ref('e',k,v)).join(' · ');
}
export const toggle=(q,i)=>btn('q'+i,names[i],'','question'+(q===i?' selected':''));
export function controls(q,id){
 return targets.map(t=>`<button data-do="t${t.id}" aria-pressed="${id===t.id}" ${!matches(q,t).length?'disabled':''}>${t.name}</button>`).join('')
}
export function details(e){
 if(!e)return '<div class="no">이 조건에 맞는 날이 없어요. 다른 질문이나 탑을 선택해 보세요.</div>';
 const w=when(e.unix),p=spot(e.s);
 return `<div class="sub"><span>${w.y}년 · 한국 시각</span><span>${e.vy<0?'지는 달':'뜨는 달'} · 밝은 면 ${Math.round(100*e.lit)}%</span></div><div class="date">${w.m}월 ${w.d}일 <small>${w.day}요일</small> <time>${w.time}</time></div>
 <div class="position">${icon('pin')}<strong>${p.name}</strong><span>기준점</span></div>
 <div class="aim">${tower(e.t).name}까지 ${e.km.toFixed(1)} km · 진북 기준 ${e.bearing.toFixed(1)}°</div>`
}
export function foot(d){return `<footer><div><b>달을 걸다</b> &nbsp; ${link(url,'GenRank.com')} API × ${link('https://github.com/cosinekitty/astronomy','Astronomy Engine')} × ${link('https://svs.gsfc.nasa.gov/4720/','NASA SVS')}</div><div><a href="/evidence/">계산과 출처</a> <a href="https://moonframe.jssush728.chatgpt.site/demo.mp4">시연 영상</a> <a href="${inner('c',cat)}">관광 명소</a> ${d.questions.map((q,i)=>`<a href="${inner('q',q.slug)}">${names[i]} 질문</a>`).join(' ')} <a href="https://github.com/gaseol-safety/geulsanchaek/tree/moonshot" rel="noreferrer">GitHub</a></div></footer>`}
export function discovery(d,q,id,now,expanded=false){
 const list=plans(q,id,now),p=tower(id);
 const success=list.filter(z=>z.over.length), top=[...list].filter(z=>z.joint>0&&!z.over.length).sort((a,b)=>b.joint-a.joint)[0];
 const least=[...success].sort((a,b)=>a.joint-b.joint||b.over.length-a.over.length)[0];
 const both=z=>z.joint?'AI '+z.joint+'곳이 함께 언급한':'같이 언급한 AI가 없던';
 const summary=top&&least?`${both(top)} ${spot(top.s).name}은 ${top.over.length}번, <br>${both(least)} ${spot(least.s).name}은 <em>${least.over.length}번.</em>`:`${p.name} 정면 구도는<br>${list.length}곳 중 ${success.length}곳에서 나옵니다.`;
 const span=when(now).date+'부터 '+when(Math.min(end,now+365*86400)-60).date+'까지';
 return `<p class="eyebrow">${entities(q,p)||p.name} &nbsp; / &nbsp; 탑 바로 위에 달이 오는 날</p><h2>${summary}</h2>
 <p class="explain">‘${ref('q',q.slug,q.text)}’에 나온 곳 중 좌표를 정한 ${list.length}개 지점에서 ${p.name} 방향을 계산했습니다. 함께 언급은 같은 답변에 두 곳이 모두 나온 횟수입니다.</p>
 ${source(d,q)}
 <details ${expanded?'open':''}><summary>지점별 계산 보기 &nbsp; ${success.length} / ${list.length}곳에서 정면 후보</summary>
 <p class="small">${span} · 밝은 면 8% 이상 · 달 중심이 탑 끝보다 0.30° 높을 때 좌우 차이가 달 반지름 이내인 경우입니다. 0회는 이 조건을 만족하는 시각이 없다는 뜻입니다.</p>
 <div class="tablewrap"><table><thead><tr><th>기준점</th><th>함께 언급</th><th>방위각</th><th>정면</th><th>첫 후보</th></tr></thead><tbody>${list.map(z=>`<tr><td>${link(spot(z.s).ref,spot(z.s).name)}</td><td>${z.joint}곳</td><td>${z.bearing.toFixed(1)}°</td><td>${z.over.length}회</td><td>${z.over.length?shortDay(z.over[0]):'없음'}</td></tr>`).join('')}</tbody></table></div>
 <p class="small">‘한강 공원’은 여의도와 뚝섬 두 기준점에 적용했습니다. ‘서울스카이 전망대’는 전망대가 있는 롯데월드타워로 연결했습니다. 두 기준점이 각각 추천된 것은 아닙니다.</p>
 <p class="small">${ref('c',cat,'관광 명소')} · ${[...new Set(list.map(z=>entities(q,spot(z.s))))].join(' · ')}</p><a href="${inner('q',q.slug)}">모델별 근거와 좌표 보기</a></details>`
}
export function guide(){return `<h2>촬영 전에</h2><p>달을 좌우로 끌거나 하늘을 누르세요. 원하는 자리에 가장 가까운 날짜와 지도 기준점을 찾습니다. 시계로 3분 전후의 움직임도 볼 수 있어요.</p>
 <p>사진은 생성한 서울 야경에 달을 얹은 <b>구도 예시</b>입니다. 기본은 달을 확대해 보여 줍니다. ‘비율 보기’에서는 탑 높이와 거리로 달의 상대 크기를 추정합니다. 탑과 달의 크기 비율은 렌즈 배율만으로 바뀌지 않습니다.</p>
 <p>위치와 시각은 계산 후보입니다. 날씨, 지형, 주변 건물, 출입 가능 시간은 반영하지 않았습니다. 현장에서 탑 끝이 보이는 개방된 곳을 찾고, 도착 전 개방 여부와 기상 상황을 확인하세요.</p>
 <p>달의 모양은 밝은 면 비율을 따릅니다. 기울기와 배경은 연출입니다. 지도에서 몇 m만 달라져도 구도가 달라지니 미리 도착해 조정하세요.</p><a href="/evidence/">측정 자료와 계산법</a>`}
export function home(d,now){
 const q=d.questions[0],e=choose(shots(q,'n',now),0,true);
 return `<section class="studio">
 <div class="photo">
 <div class="view" id="view" tabindex="0" role="slider" aria-label="달의 좌우 위치" aria-valuemin="-170" aria-valuemax="170" aria-valuenow="0">
 <canvas width="1254" height="1254" id="frame" aria-hidden="true"></canvas>
 <div class="reticle" aria-hidden="true"></div><div class="track"></div><div id="brackets" aria-hidden="true"></div>
 <div class="caption"><span id="angle">서울 · 구도 예시</span><span id="lens">달 확대</span></div>
 </div>
 <div id="targets">${controls(q,'n')}</div>
 <div class="phototools">${btn('scale','비율 보기','focus') }${btn('sweep','3분 전후','clock')}</div>
 <div class="timeline" hidden><div><span>−3분</span><output id="watch"></output><span>+3분</span></div><input id="time" type="range" min="-180" max="180" step="1" value="0" aria-label="촬영 시각 전후 초">${btn('stop','원래 시각')}</div>
 </div>
 <div class="panel">
 <div class="lead"><h1>달을 옮겨 보세요</h1><p>그 구도에 가까운 촬영 장소와 시간을 찾아드려요.</p></div>
 <div class="presets">${btn('left','왼쪽') }${btn('center','탑 위') }${btn('right','오른쪽')}${btn('near','가장 가까운 날','clock')}</div>
 <div id="result" aria-live="polite">${details(e)}</div>
 <div class="actions">${btn('share','같이 달 보러 갈래?','send','primary')}<div>${btn('poster','사진 저장','save')}${btn('cal','일정 추가','cal')}${btn('map','지도','map')}</div></div>
 <p class="notice"><span id="accuracy"></span>예상 구도입니다. 날씨·시야·야간 출입은 따로 확인하세요.</p>
 <div class="filter"><span>AI 추천 질문</span><div id="questions">${toggle(0,0)}${toggle(0,1)}</div>${btn('list','다른 날짜 보기','swap')}</div>
 <div id="origin">${source(d,q)}</div>
 </div></section><div id="status" role="status"></div>
 <section class="finding" id="finding">${discovery(d,q,'n',now)}</section>`;
}
