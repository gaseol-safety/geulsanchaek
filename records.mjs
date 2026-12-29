import {esc,link,discovery,source,reason} from './view.mjs';
import {targets,spots,matches,plans} from './plan.mjs';
const base='https://www.genrank.com/ko-kr/';
export function records(d,route,now){
 const [,type,id]=decodeURIComponent(route).split('/');
 const part=type==='e'?[...targets,...spots].find(z=>z.slugs.includes(id)):null;
 const qs=d.questions.filter(q=>type==='q'?q.slug===id:type==='e'?q.models.some(m=>m.found.some(e=>e.slug===id)):true);
 return `<a href="/">달을 옮겨 초대장 만들기</a><p>출처 ${link(base,'GenRank.com')} API · ${d.week} 측정 주 · ${link(base+'c/places-travel-attractions','관광 명소')}</p>
 ${type==='evidence'?reason(d,'n',now,23,true):''}
 ${qs.map(q=>`<h2>${esc(q.text)}</h2>${source(d,q)}
 <p>각 답에서 기준점 목록과 맞는 장소만 남겼습니다. 숫자는 해당 답 안의 순번입니다. 장소 이름을 누르면 공식 기록으로 이동합니다.</p>
 ${q.models.map(m=>`<div class="row"><b>${esc(m.name)}</b><span>${m.found.filter(z=>!part||z.slug===id).map(z=>`${z.rank}. ${link(base+'e/'+encodeURIComponent(z.slug),z.name)}`).join('　')||(m.total?'일치 없음':'추출 장소 없음')}</span></div>`).join('')}
 <p class="small">장소별 기록 &nbsp; ${Array.from(new Map(q.models.flatMap(m=>m.found.map(e=>[e.slug,e.name]))),([k,v])=>`<a href="/e/${encodeURIComponent(k)}/">${esc(v)}</a>`).join(' · ')}</p>
 ${targets.filter(t=>matches(q,t).length&&(!part||!targets.includes(part)||part.id===t.id)).map(t=>`<section class="finding">${discovery(d,q,t.id,now,type==='q')}</section>`).join('')}`).join('')}
 <h2>어디서 계산했나요?</h2>
 <p>서로 다른 답변까지 합쳐 질문별 후보를 정합니다. 공식 응답의 장소 식별자가 일치할 때만 해당 장소를 사용합니다. 지도 기준점과 추정 고도는 직접 선정했습니다. 여의도와 뚝섬은 ‘한강 공원’을 구체화한 예시입니다. 좌표는 현장에서 검증한 삼각대 자리가 아닙니다.</p>
 ${[...targets,...spots].map(p=>`<div class="row"><b>${link(p.ref,p.name)}</b><span>${p.lat}° N　${p.lon}° E　해발 약 ${p.h} m</span></div>`).join('')}
 <p>탑 꼭대기 해발은 ${link('https://www.seoultower.co.kr/intro/brand','YTN서울타워')}와 ${link('https://aim.koca.go.kr/eaipPub/Package/2017-11-23/html/eAIP/KR-AD-2.RKSM-en-GB.html?amdt=show','국토교통부 항공정보')}를 참고했습니다. ${link('https://mediahub.seoul.go.kr/archives/2016518','서울시 응봉산 조망 소개')}와 지도 자료를 함께 보세요. 지도 자료 © ${link('https://www.openstreetmap.org/copyright','OpenStreetMap 기여자')} 및 각 링크 표기처. 지점 높이는 카메라 높이를 포함한 가정값입니다.</p>
 <h2>달이 탑에 걸리는 순간</h2>
 <p>2026년 12월 27일부터 2028년 6월 30일까지 WGS84 좌표와 높이로 방위와 고도를 구하고 굴절을 보정했습니다. ${link('https://github.com/cosinekitty/astronomy','Astronomy Engine 2.1.19')}으로 관측 지점에서 달 중심이 탑 끝보다 0.30° 높은 순간 중 태양 중심 고도 −5° 이하, 달의 밝은 면 8% 이상, 좌우 차이 ±1.70° 이내인 시각을 골랐습니다.</p>
 <p>조회 시점부터 최장 365일을 보여 줍니다. ‘탑 위’는 달 중심의 좌우 차이가 달의 각반지름 이내인 경우입니다. 원하는 구도에 가장 가까운 후보로 맞추며, 첫 장면은 두 질문의 탑 위 저녁 후보 중 더 이른 날을 우선합니다. 시각은 분 단위 반올림이며 전후 움직임은 1분간의 변화량으로 근사합니다.</p>
 <p>야경은 OpenAI 이미지 생성으로 그린 예시입니다. 달 표면은 ${link('https://science.nasa.gov/svs/cgi-moon-kit/','NASA SVS CGI Moon Kit')}의 색상 지도(Ernie Wright, NASA/GSFC, Arizona State University, LROC)를 구에 투영했습니다. Codex는 기획, 데이터 처리, 구현, 테스트와 시연 제작에 사용했습니다. 글꼴은 <a href="/head-license.txt">Noto Serif KR</a>과 <a href="/body-license.txt">Pretendard</a>입니다.</p>`
}
