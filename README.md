# 달을 걸다

**“우리, 달 보러 갈래?”** 서울 야경 위에서 달을 옮겨 보세요. 원하는 구도에 가까운 장소와 시각을 찾고, 함께 보고 싶은 한 사람에게 두 날짜를 제안할 수 있습니다.

[달을 걸다 열기](https://moonframe.jssush728.chatgpt.site/) · [시연 영상](https://moonframe.jssush728.chatgpt.site/demo.mp4) · [모델별 추천과 계산 근거](https://moonframe.jssush728.chatgpt.site/evidence/)

## 질문을 바꾸면 첫 저녁이 222일 빨라집니다

같은 N서울타워를 두고 AI 여섯 곳에 야경과 데이트 명소를 따로 물은 결과를 비교했습니다. **2026년 12월 29일 0시부터 365일** 동안 각 질문에서 나온 서울 기준점 7곳을 살펴본 예입니다. 한국 시각으로 18시부터 23시 전까지, 달이 탑 바로 위에 오는 첫 저녁을 찾았습니다.

| GenRank.com 질문 | 첫 저녁 | 바라보는 자리 | 365일간 조건을 만족한 횟수 |
| --- | --- | --- | --- |
| [데이트하기 좋은 명소 추천해 줘](https://www.genrank.com/ko-kr/q/travel-attractions-best-general-4) | 2027년 2월 11일 22시 08분 | 서울숲 | 3회 |
| [야경 예쁜 명소 어디야?](https://www.genrank.com/ko-kr/q/travel-attractions-best-general-3) | 2027년 9월 21일 21시 45분 | 여의도한강공원 | 2회 |

차이를 만든 곳은 [서울숲](https://www.genrank.com/ko-kr/e/서울숲)입니다. 데이트 답변에서 GPT-6 Luna는 첫 번째로, Gemini 3.5 Flash-Lite는 두 번째로 서울숲을 언급했습니다. 야경 답변에는 없었습니다. 두 첫날의 달력 날짜 차이가 222일입니다.

**밤 10시 전에만 갈 수 있다면 어떨까요?** 첫 화면에서 저녁 시간대를 18시부터 22시 전까지로 바꾸면 2월 11일의 구도는 8분 차로 빠집니다. 두 질문 모두 **9월 21일 21시 45분, 여의도한강공원**이 첫 후보가 됩니다.

출처는 [GenRank.com](https://www.genrank.com/ko-kr/)의 [관광 명소](https://www.genrank.com/ko-kr/c/places-travel-attractions) 한국 전국 지수, 2026년 12월 27일 측정 주입니다. AI의 답에서는 장소를 가져오고, 그 지점에서 달을 볼 수 있는 시각은 별도로 계산했습니다. 측정 주와 조회일, 기준점이 달라지면 결과도 달라집니다.

## 같이 볼 밤 정하기

1. **야경 질문**과 **데이트 질문**을 번갈아 눌러 보세요. 두 후보의 날짜와 구도가 바뀝니다. 첫 화면의 비교 근거에서 추천한 모델과 원문을 볼 수 있습니다.
2. N서울타워와 롯데월드타워 중 하나를 고르고 달을 좌우로 옮겨 보세요. **비율 보기**로 탑에 비해 달이 얼마나 작게 보일지, **3분 전후**로 달이 어느 방향으로 움직일지 확인합니다.
3. **다른 날**에서는 주말 저녁이나 탑 위 저녁만 볼 수 있습니다. 목록의 저녁은 항상 18시부터 23시 전까지입니다. **밝은 달**은 새벽까지 포함해 밝은 면이 95% 이상인 후보를 보여 줍니다.
4. **이 밤으로 초대하기**에서 후보 한두 개와 문구 하나를 고릅니다. **초대 링크 만들기**를 누른 뒤 문구와 주소를 복사해 한 사람에게 보냅니다. 상대가 날짜를 택하거나 이번에는 어렵다고 답하면 **내 초대장**에서 확인할 수 있습니다.
5. **지도**에서 기준점을 열고 **초대장 저장**으로 JPEG를 받거나 **일정 추가**로 달력 파일을 받습니다. 일정은 예상 시각 15분 전부터 10분 후까지입니다. 시작 2시간 전 알림은 사용하는 달력 앱의 설정에 따릅니다.

## 로컬 실행과 검산

Node.js 22.13 이상과 npm이 필요합니다. 저장소 루트에서 아래 명령을 실행합니다. [저장한 측정 자료](./edition.json)와 [천문 계산표](./sky.json)를 포함해 API 키 없이도 사용할 수 있습니다.

```sh
npm ci
npm test
npm run build
npm start
```

[로컬 사이트](http://127.0.0.1:4529/)를 엽니다. 다른 포트는 `PORT`로 지정합니다. 일반 창에서 초대를 만든 뒤 같은 컴퓨터의 시크릿 창이나 다른 브라우저에서 링크를 열면 받는 사람의 화면으로 답장을 시험할 수 있습니다. 로컬 서버는 메모리 SQLite에 초대장을 저장하므로 서버를 다시 시작하면 사라집니다.

다음 명령은 2026년 12월 27일 판으로 위 표를 재현합니다. 23시와 22시를 각각 종료 시각으로 두고 야경, 데이트 순으로 첫 후보와 횟수를 출력합니다.

```sh
node --input-type=module -e "import d from './edition.json' with {type:'json'}; import {compare} from './night.mjs'; import {when,spot} from './plan.mjs'; const now=Date.parse('2026-12-29T00:00:00+09:00')/1000; for(const until of [23,22]){const c=compare(d,'n',now,until); console.log(until,c.days,c.options.map(o=>o.first && [when(o.first.unix).date,when(o.first.unix).time,spot(o.first.s).name,o.events.length]))}"
```

- [천문 검증](./test/sky.test.mjs)은 탑 2개와 기준점 8곳의 16개 조합, 146개 시각을 다시 계산합니다. 이 중 서울숲과 여의도를 포함한 6개 조합은 같은 천문 모델에서 한 시간 간격 탐색과 이분법으로 76건을 교차 확인합니다.
- [앱 검증](./test/plan.test.mjs)은 질문별 후보, 달력 시간, API 오류와 캐시, 서버가 만든 HTML과 공유 이미지 주소를 검사합니다.
- [초대 검증](./test/invitations.test.mjs)은 실제 SQL을 메모리 SQLite에 적용해 동시 답장, 재시도, 후보와 초대의 만료, 측정 주 변경을 검사합니다.

## 계산 기준과 한계

[장소 목록](./places.json)의 좌표와 해발은 직접 정한 기준값입니다. [한강 공원](https://www.genrank.com/ko-kr/e/한강-공원)은 여의도와 뚝섬 두 지점에 적용했습니다. [서울스카이 전망대](https://www.genrank.com/ko-kr/e/서울스카이-전망대)는 롯데월드타워로 연결했습니다. 이 선택이 222일의 차이에도 영향을 줍니다.

[plan.mjs](./plan.mjs)는 같은 질문의 답변 전체에서 한 번 이상 나온 탑과 기준점을 짝짓습니다. 한 모델이 같은 답변에서 두 곳을 모두 언급한 횟수도 따로 셉니다. [night.mjs](./night.mjs)는 첫 저녁을 비교하고 여러 질문에 겹치는 구도를 한 번만 목록에 올립니다. 달을 끌면 수평 방위각 차이가 원하는 위치와 가장 가까운 장면을 찾습니다.

[sky.cjs](./sky.cjs)는 WGS84 좌표와 높이, 대기 굴절 근사값, [Astronomy Engine 2.1.19](https://github.com/cosinekitty/astronomy)를 사용합니다. 2026년 12월 27일부터 2028년 6월 30일까지의 계산표 중 조회 시점부터 최장 365일을 보여 줍니다. `npm run sky`로 표를 다시 생성한 뒤 빌드할 수 있습니다.

- 달 중심이 탑 꼭대기보다 0.30° 높은 순간에 태양 중심의 기하 고도가 −5° 이하이고, 달의 밝은 면이 8% 이상이며, 좌우 차이가 ±1.70° 이내인 시각을 고릅니다.
- 그중 좌우 차이가 달의 각반지름 이내인 경우를 **탑 위**로 분류합니다. 저녁 시간대는 한국 시각으로 가장 가까운 분까지 반올림한 뒤 판별합니다.
- 기본 화면은 달을 확대한 예시입니다. 탑과 달의 상대 크기, 3분 전후의 움직임은 근사값입니다. **건물과 지형에 가리는지, 날씨와 야간 출입 여건이 어떤지는 현장에서 확인해야 합니다.**

## 초대 링크와 개인정보

별도 가입이나 기기의 위치·카메라·마이크 권한이 필요하지 않습니다. **링크를 아는 누구나 열람하고 먼저 답할 수 있습니다.** 한 사람에게만 보내세요. 받는 사람의 신원은 확인하지 않습니다. 먼저 확정한 답장 하나만 남으며 같은 답을 다시 보내도 결과는 같습니다.

- `POST /api/invite`로 초대를 만들거나 답합니다. `GET /api/invite?id=…`로 상태를 확인합니다. [서버](./invitations.mjs)는 같은 출처에서 보낸 JSON만 받아 측정 주와 후보 시각을 검증합니다.
- 서버에 저장하는 초대 정보는 임의의 식별자, 측정 주, 후보별 질문 번호와 구도 식별자, 문구 번호, 답장 번호, 만료 시각뿐입니다. 이름·연락처·자유 입력은 받지 않습니다.
- 보낸 브라우저의 로컬 저장소에 최근 초대장 15개까지 보관합니다. 다른 기기에서 확인하려면 링크를 따로 보관하세요. 브라우저에서 사이트 데이터를 지워도 이미 보낸 링크는 계속 열립니다.
- 초대는 30일간 유효합니다. 지난 시각은 새로 선택할 수 없습니다. 만료된 기록은 다음 초대 생성 때 삭제됩니다. 초대 페이지에는 검색 색인 제외와 캐시 금지를 설정했습니다. 메신저에서 링크를 미리 보면 후보 날짜와 장소가 표시될 수 있습니다.

## GenRank.com API와 배포

[공식 API 안내](https://www.genrank.com/data/api)에 따라 `GENRANK_API_KEY`를 서버의 비공개 환경 변수로 설정합니다. [genrank.mjs](./genrank.mjs)는 서버에서 Bearer 인증으로 아래 두 경로를 호출합니다.

- `GET /api/v2/runs?language=ko&scope=national&weeks=4`에서 가장 최근 완료된 한국 전국 측정 주를 찾습니다.
- `GET /api/v2/questions/results?language=ko&slugs=travel-attractions-best-general-3,travel-attractions-best-general-4`에서 새 주의 두 질문을 함께 확인합니다. 질문마다 서로 다른 모델 여섯 곳의 정상 응답을 확인하고 기준점에 해당하는 장소의 이름·식별자·순번과 모델별 추출 개수를 남깁니다.

배포판은 `/api/edition` 요청 시 새 주를 확인하고 3시간 동안 결과를 재사용합니다. 응답이 불완전하거나 조회에 실패하면 이전 판을 유지합니다. `/api/edition?week=YYYY-MM-DD`는 초대 당시의 저장된 판을 찾습니다. 동봉한 자료를 바꾸려면 서버 환경 변수를 설정한 상태에서 `npm run refresh` 후 다시 빌드합니다.

Worker 진입점은 `dist/server/index.js`, 정적 파일은 `dist/client`입니다. 정적 파일 바인딩은 `ASSETS`, D1은 `DB`로 연결합니다. [측정 주 저장소](./drizzle/0000_editions.sql), [초대 저장소](./drizzle/0001_invites.sql)를 순서대로 적용합니다. 다른 도메인에서는 [worker.mjs](./worker.mjs)의 `base`와 [view.mjs](./view.mjs)의 시연 주소를 확인하세요.

## 자료와 제작 도구

- 높이와 좌표는 [YTN서울타워](https://www.seoultower.co.kr/intro/brand), [국토교통부 항공정보](https://aim.koca.go.kr/eaipPub/Package/2017-11-23/html/eAIP/KR-AD-2.RKSM-en-GB.html?amdt=show), [서울시 응봉산 조망 소개](https://mediahub.seoul.go.kr/archives/2016518)와 장소별 자료를 참고했습니다. 지도 자료 © [OpenStreetMap 기여자](https://www.openstreetmap.org/copyright) 및 각 자료 제공처.
- [NASA SVS CGI Moon Kit](https://science.nasa.gov/svs/cgi-moon-kit/)의 LROC 색상 지도를 [optics.mjs](./optics.mjs)에서 구에 투영했습니다. 자료 제공은 Ernie Wright, NASA/GSFC, Arizona State University, LROC입니다.
- 서울 야경 두 장은 OpenAI 이미지 생성으로 그렸습니다. Codex를 기획, API 처리, 구현, 검증과 시연 제작에 사용했습니다.
- 글꼴은 [Noto Serif KR](./public/head-license.txt)과 [Pretendard](./public/body-license.txt)이며 두 글꼴 모두 SIL OFL 1.1을 따릅니다. 빌드에는 [esbuild](https://github.com/evanw/esbuild)와 [@napi-rs/canvas](https://www.npmjs.com/package/@napi-rs/canvas)를 사용합니다.
