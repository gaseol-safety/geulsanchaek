import {compare,firstChoice,eventFor,qname,notes,evening,label,pickText} from './night.mjs';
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
 letter:'M2 5h20v14H2zM2 5l10 8L22 5M3 18l6-7M21 18l-6-7',
 next:'M4 8l8 8 8-8',
 link:'M10 13a4 4 0 006 0l4-4a4 4 0 00-6-6l-2 2M14 11a4 4 0 00-6 0l-4 4a4 4 0 006 6l2-2',
 moon:'M20 14A9 9 0 1110 3a7 7 0 0010 11Z',
 calendar:'M4 5h16v15H4zM4 10h16M8 3v4m8-4v4',
 adjust:'M3 7h6m4 0h8M3 17h10m4 0h4M9 5h4v4H9zM13 15h4v4h-4z',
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
export const source=(d,q)=>`<span class="source">출처 ${link(url,'GenRank.com')} API · ${fmt(d.week)} 측정 주 · ${ref('q',q.slug,'질문 원문')}</span>`;
export function bar(d){return `<header><a href="/" class="brand"><img width="31" height="31" src="/mark.svg" alt="">달을 걸다</a><nav><a href="/evidence/">계산 근거</a>${btn('letters','내 초대장','letter') }${btn('guide','이용 안내','help')}</nav></header>`}
export function routeList(d){
 const entries=[['/','달을 걸다 | 서울의 달을 골라 보내는 초대장','GenRank.com API의 야경과 데이트 추천을 달의 궤도와 겹쳐 보세요. 달이 탑 위에 걸리는 저녁을 골라 친구에게 초대장을 보낼 수 있어요.'],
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
 const w=when(e.unix),p=spot(e.s),t=tower(e.t);
 return `<div class="sub"><span>${w.y}년 · 한국 시각</span><span>${label(e)} · ${e.vy<0?'지는':'뜨는'} 달 ${Math.round(e.lit*100)}%</span></div>
 <div class="date">${w.m}월 ${w.d}일 <small>${w.day}요일</small> <time>${w.time}</time></div>
 <div class="position">${icon('pin')}<strong>${p.name}</strong> <span>에서 ${t.name} 방향</span></div>`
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
export function guide(){return `<h2>같이 볼 달을 고르는 법</h2><p>두 질문을 번갈아 눌러 달이 탑 위에 걸리는 첫 저녁을 비교해 보세요. 사진에서 달을 옆으로 끌면 그 자리에 가장 가까운 다른 날짜도 찾을 수 있어요.</p>
 <p>마음에 드는 밤을 한두 개 골라 한 사람에게 초대장을 보내세요. 친구가 날짜를 고르면 ‘내 초대장’에서 답장을 볼 수 있어요. 받는 사람이 링크에서 먼저 확정한 답 하나만 남아요.</p>
 <p><b>미리보기는 달을 확대한 연출입니다.</b> ‘비율 보기’는 상대 크기를 추정합니다. ‘3분 전후’로 달이 어느 방향으로 움직이는지 확인하세요. 기울기와 배경은 연출입니다.</p>
 <p>지도는 계산 기준점이에요. 지형과 건물, 날씨와 출입 시간은 반영하지 않았어요. 방문 전 개방 여부와 기상을 확인하고 안전한 공개 장소에서만 보세요.</p><a href="/evidence/">측정 자료와 계산법</a>`}
export const bothSources=d=>`<span class="source">출처 ${link(url,'GenRank.com')} API · ${fmt(d.week)} 측정 주 · ${d.questions.map((q,i)=>ref('q',q.slug,names[i])).join(' / ')}</span>`;
const stamp=(d,q)=>`<p class="stamp">출처 ${link(url,'GenRank.com')} API <span>·</span> ${fmt(d.week)} 측정 주</p>`;
export function intro(d,cmp,t){
 const {delta,early,days}=cmp;
 const earlier=qname[early],later=qname[1-early];
 return `${stamp(d)}<h1>우리, <em>달 보러 갈래?</em></h1>
 <p class="leadcopy">${delta?`AI 6곳의 추천지에 달의 궤도를 겹쳤더니<br>‘${earlier}’가 ‘${later}’보다 <b>${delta}일</b> 빨랐어요.`:days===0?'AI 6곳의 추천지에 달의 궤도를 겹쳤더니<br>‘야경’과 ‘데이트’의 첫 저녁이 같았어요.':'AI 6곳이 추천한 명소와 달의 궤도를 겹쳐<br>두 사람이 함께 볼 밤을 찾아요.'}</p>
 <div class="criterion"><span>${tower(t).name} 위 첫 저녁</span><button class="limit" data-do="until" aria-label="저녁 시간대 변경">18~${cmp.until}시 ${icon("next")}</button>${btn('why',delta?'왜 '+delta+'일?':'비교 기준','help')}</div>`;
}
export function questionButtons(cmp,qi,e){
 return cmp.options.map(({first,index:i})=>{
  const w=first&&when(first.unix);
  return `<button data-do="q${i}" class="choice" aria-pressed="${qi===i&&e?.unix===first?.unix}"><span>${qname[i]} 질문</span><strong>${w?w.m+'월 '+w.d+'일':'후보 없음'}</strong></button>`;
 }).join('');
}
export function reason(d,t,now,until=23,article=false){
 const cmp=compare(d,t,now,until),from=when(now).date,to=when(Math.min(end,now+365*86400)-60).date;
 return `<div class="reason"><span class="eyebrow">같은 탑, 다른 질문</span><h2>${cmp.delta?`어떻게 ${cmp.delta}일 차이가 날까요?`:'두 질문을 비교하는 방법'}</h2>
 <p>GenRank.com API에서 같은 주에 AI 여섯 곳이 각각 추천한 장소를 모았어요. 질문마다 서울의 기준점을 골라 ${tower(t).name} 꼭대기 위로 달이 오는 첫 저녁을 따로 찾았습니다.</p>
 ${cmp.options.map(({first,places,index:i,events})=>{
 const q=d.questions[i],loc=first&&spot(first.s);
 return `<div class="resultproof"><b>${ref('q',q.slug,'“'+q.text+'”')}</b><p>${places}개 기준점 · 조건에 맞는 저녁 ${events.length}회</p>${first?`<strong>${pickText(first)}</strong><p>${matches(q,loc).map(m=>esc(m.model)+' '+m.choices.map(c=>ref('e',c.slug,c.name)+' '+c.rank+'번째').join(' · ')).join('<br>')}</p>${article?`<a class="textlink" href="/?q=${i}&amp;until=${until}">이 장면 보기</a>`:btn('q'+i,'이 장면 보기','moon')}`:'<p>해당 저녁 없음</p>'}</div>`;
 }).join('')}
 ${cmp.delta&&cmp.options[cmp.early].first&&!matches(d.questions[1-cmp.early],spot(cmp.options[cmp.early].first.s)).length?`<p>차이를 만든 곳은 <em>${spot(cmp.options[cmp.early].first.s).name}</em>이에요. ‘${qname[cmp.early]}’ 답변에서만 추천돼 ‘${qname[1-cmp.early]}’ 후보에서 빠졌어요.</p>`:''}
 <p class="small">밤 ${until===23?'10':'11'}시 전으로 바꾸면 ${compare(d,t,now,until===23?22:23).days===0?'첫 저녁이 같아져요.':'다른 후보가 있는지 확인할 수 있어요.'} ${article?`<a class="textlink" href="/?until=22">시간대 바꿔 보기</a>`:btn('switchlimit','시간대 바꿔 보기','','textlink')}</p><p class="small">‘한강 공원’은 여의도와 뚝섬 두 기준점으로 계산했어요. AI가 특정 지점이나 시간을 지정한 것은 아닙니다.</p>
 <p class="small">${from}~${to} · 한국 시각 18시 이상 ${until}시 미만. 달 중심이 탑 끝보다 0.30° 높을 때 좌우 차이가 달 반지름 이내인 후보입니다. 두 첫날의 달력 날짜 차이를 셌습니다. 현장 시야와 출입은 미확인입니다.</p>
 ${stamp(d)}${article?'':`<a href="/evidence/">두 질문의 모델별 답변과 전체 좌표</a>`}</div>`;
}
export const actionbar=()=>`<div class="toolrow">${btn('poster','초대장 저장','save') }${btn('cal','일정 추가','cal') }${btn('map','지도','map')}</div>`;
export function scene(q,id,lock=false){
 return `<div class="photo">
 <div class="view" id="view" ${lock?'role="img" aria-label="서울 야경과 달 예시"':'tabindex="0" role="slider" aria-label="달의 좌우 위치" aria-valuemin="-170" aria-valuemax="170" aria-valuenow="0"'}>
 <canvas width="1254" height="1254" id="frame" aria-hidden="true"></canvas>
 <div class="track"></div><div id="brackets" aria-hidden="true" ${lock?'hidden':''}></div>
 <div class="caption"><span id="angle">서울 · 예상 구도</span><span id="lens">달 확대</span></div>
 </div>
 <div id="targets">${lock?'<span>달을 걸다 &nbsp; / &nbsp; 서울</span>':controls(q,id)}</div>
 <div class="phototools">${btn('scale','비율 보기','focus') }${btn('sweep','3분 전후','clock')}</div>
 ${lock?'':'<span class="dragtip">달을 좌우로 움직여 보세요</span>'}
 <div class="timeline" hidden><div><span>−3분</span><output id="watch"></output><span>+3분</span></div><input id="time" type="range" min="-180" max="180" step="1" value="0" aria-label="예상 시각 전후 초">${btn('stop','원래 시각')}</div>
 </div>`
}
export function home(d,now){
 const choice=firstChoice(d,now),qi=choice?.q||0,q=d.questions[qi],e=eventFor(d,choice,now),id=e?.t||'n',cmp=compare(d,id,now);
 return `<section class="studio">
 <div class="lead">${intro(d,cmp,id)}</div>
 ${scene(q,id)}
 <div class="panel">
 <div id="questions">${questionButtons(cmp,qi,e)}</div>
 <div id="result" aria-live="polite">${details(e)}</div>
 <div class="actions">${btn('share','이 밤으로 초대하기','letter','primary')}${btn('list','다른 날','calendar','other')}</div>
 ${actionbar()}
 <div id="origin">${bothSources(d)}</div>
 </div></section><div id="status" role="status"></div>
 <div class="below"><span id="accuracy"></span><span>예상 위치예요. 날씨·시야·개방 시간을 확인하세요.</span></div>
 <section class="finding" id="finding">${discovery(d,q,id,now)}</section>`;
}
export function invitationPage(d,inv){
 return `<section class="studio received"><div class="lead">${stamp(d)}<h1>${notes[inv.note]}</h1><p id="introline">함께 볼 밤을 골라 주세요.</p></div>
 ${scene(d.questions[0],'n',true)}<div class="panel"><div id="alternatives"></div><div id="result" aria-live="polite"></div><div id="decision"></div>${actionbar()}<div id="origin"></div></div></section><div id="status" role="status"></div><div class="below"><span id="accuracy"></span><span>예상 위치예요. 날씨·시야·개방 시간을 확인하세요.</span></div>`
}
