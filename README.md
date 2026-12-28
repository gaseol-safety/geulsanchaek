# 달을 걸다

서울 야경 위에서 달을 옮기면 그 구도에 가까운 **촬영 위치와 한국 시각**을 찾습니다. 두 사람이 사진 한 장을 보고 만날 시간과 장소를 정할 수 있습니다.

[직접 써 보기](https://moonframe.jssush728.chatgpt.site/) · [촬영 후보와 계산 근거](https://moonframe.jssush728.chatgpt.site/evidence/) · [실제 화면 시연](https://moonframe.jssush728.chatgpt.site/demo.mp4)

## 첫 장면

1. N서울타워 위 달을 왼쪽으로 끌어 보세요. 날짜와 보는 자리가 바뀝니다. 화면을 누르거나 방향키로도 이동할 수 있습니다.
2. ‘비율 보기’는 탑에 대한 달의 겉보기 크기를 추정합니다. ‘3분 전후’는 그날 달이 오르내리는 방향을 보여 줍니다.
3. ‘데이트’를 누르면 다른 질문에만 나온 서울숲 등의 후보를 다시 계산합니다. 장소가 겹치면 촬영 후보도 겹칠 수 있습니다.
4. ‘같이 달 보러 갈래?’로 같은 측정 주, 장소, 날짜가 열리는 주소를 나눕니다. JPEG 초대장, 지도 기준점, 촬영 15분 전 시작하는 ICS 일정도 제공합니다. 달을 확대한 연출 화면과 예상 비율을 구별합니다.

## 추천을 두 곳씩 짝지은 이유

[출처 GenRank.com](https://www.genrank.com/ko-kr/) API · 2026-12-27 측정 주 · [관광 명소](https://www.genrank.com/ko-kr/c/places-travel-attractions) · [야경 질문](https://www.genrank.com/ko-kr/q/travel-attractions-best-general-3) · [데이트 질문](https://www.genrank.com/ko-kr/q/travel-attractions-best-general-4)

2026년 12월 28일부터 365일 동안의 예입니다. 야경 질문에 [N서울타워](https://www.genrank.com/ko-kr/e/n서울타워)와 [낙산공원](https://www.genrank.com/ko-kr/e/낙산공원)을 함께 언급한 AI는 6곳 중 3곳이지만 정면 후보는 0회입니다. [응봉산 팔각정](https://www.genrank.com/ko-kr/e/eungbongsan-palgakjeong)과 타워를 함께 언급한 AI는 0곳이고 이 조합의 정면 후보는 2회입니다. 2027년 4월 17일 03시 04분과 10월 15일 05시 32분입니다. 이는 두 명소가 한 답에 등장했는지 세고 별도로 천문 조건을 계산한 결과입니다. 해당 AI가 이 방향으로 사진을 찍으라고 했다는 뜻은 아닙니다.

- `genrank.mjs`가 질문별 여섯 모델의 응답에서 해당 장소의 공식 식별자와 순번만 남깁니다. 필터링 전에 모델별 전체 장소 개수도 저장합니다. API 변화는 장소 집합과 촬영 후보를 바꿉니다. 데이터가 없는 모델은 ‘추출 장소 없음’으로 표시합니다.
- `places.json`은 수동으로 정한 서울 지도 기준점과 추정 해발입니다. ‘한강 공원’은 여의도와 뚝섬의 두 기준점으로, ‘서울스카이 전망대’는 전망대가 위치한 롯데월드타워로 연결합니다. 서울 전체 명소의 대표 표본으로 일반화할 수 없습니다.
- `plan.mjs`가 한 질문에서 하나 이상의 AI가 언급한 탑과 기준점만 짝짓고 `sky.json`을 결합합니다. 동시 언급은 한 모델의 답에 두 장소가 함께 등장한 경우를 한 번만 셉니다. 지점 2곳으로 풀어 쓴 한강 공원은 모델별로 중복 집계하지 않습니다.
- 일반 드래그는 수평 방위각 차이가 목표값과 가장 가까운 후보를 선택합니다. 첫 화면과 왼쪽·오른쪽 버튼은 밝은 달을 선호해 차이에 `0.44 × (1 − 밝은 면 비율)`을 더한 값을 최소화합니다. 동점이면 동시 언급 수와 이른 시각을 차례로 봅니다. ‘가장 가까운 날’은 시간순입니다.

## 실행

Node.js 22.13 이상과 npm을 사용합니다. 저장된 판과 천문 계산표를 포함해 API 키 없이 실행할 수 있습니다.

```sh
npm ci
npm test
npm run build
npm start
```

기본 주소는 http://127.0.0.1:4529/ 입니다. 다른 포트는 `PORT`로 지정합니다. `npm run sky`로 천문 표를 다시 생성한 후 빌드할 수 있습니다. 로컬 서버는 공개 데이터 파일만 읽습니다. 시연 MP4는 배포용 별도 자산입니다.

## GenRank.com API와 새 주 갱신

공식 [API 안내](https://www.genrank.com/data/api)를 따릅니다. `GENRANK_API_KEY`는 서버 환경 변수로만 설정합니다. 키를 설정한 로컬 환경에서는 `npm run refresh` 다음에 `npm run build`로 저장된 판을 갱신합니다. 인증은 서버에서만 Bearer 헤더로 전송합니다.

- `GET https://www.genrank.com/api/v2/runs?language=ko&scope=national&weeks=4` 에서 가장 최근 완료된 전국 측정 주를 확인합니다.
- `GET https://www.genrank.com/api/v2/questions/results?language=ko&slugs=travel-attractions-best-general-3,travel-attractions-best-general-4` 를 새 주에만 호출합니다.
- 배포판은 Worker 모듈 `dist/server/index.js`와 `dist/client` 정적 파일을 씁니다. D1 바인딩은 `DB`이며 `drizzle/0000_editions.sql`로 초기화합니다. 도메인을 바꿀 때는 `worker.mjs`의 canonical 기준 주소를 함께 바꾸세요.
- 첫 화면이 `/api/edition`을 열 때 3시간이 지났으면 서버가 다시 확인합니다. 방문이 없을 때 예약 실행하지 않습니다. 동시 요청은 60초 동안 한 요청에만 조회 권한을 부여합니다. 불완전한 모델 응답, API 장애, 시간 초과 때는 저장한 판을 유지하고 재시도 안내를 표시합니다. 공유한 주소는 `/api/edition?week=YYYY-MM-DD`로 해당 판을 조회합니다. 가공한 주차 데이터 이외에 사용자 위치·일정·사진을 서버에 저장하지 않습니다.

## 천문 계산과 한계

- `sky.cjs`는 2026년 12월 27일부터 2028년 6월 30일까지의 한국 시각을 계산합니다. 조회 시점부터 최장 365일을 보여 줍니다. 기간 연장 시 START와 END, `plan.mjs`의 end, 화면의 기간 안내와 검증 기준을 함께 조정하세요.
- 지구 곡률을 반영하는 WGS84 좌표와 지상 시선의 굴절 근사, [Astronomy Engine 2.1.19](https://github.com/cosinekitty/astronomy)의 관측자 기준 천체 위치와 표준 대기 굴절을 씁니다. 탑 꼭대기보다 달 중심이 0.30° 높은 상승·하강 시각을 고릅니다. 태양 중심의 기하 고도 −5° 이하, 달의 밝은 면 8% 이상, 방위각 차이 ±1.70° 이내만 보관합니다. 그중 좌우 차이가 해당 시각 달의 각반지름 이내면 ‘탑 위’로 분류합니다. 달 반지름은 1,737.4 km로 가정합니다.
- `test/sky.test.mjs`는 16개 조합의 146개 시각과 선별 조건을 재검산합니다. 그중 4개 조합은 같은 천문 모델의 관측자 벡터를 활용하고 1시간 간격 탐색과 이분법으로 48건을 교차 확인합니다. ±3분 움직임은 1분 변화량을 선형 근사합니다. 해당 표의 분 단위 직접 계산과 비교한 최대 차이는 방위 0.0026°, 고도 0.006° 이내입니다. 이는 소프트웨어 계산의 일관성 검사입니다.
- 달의 각크기는 물체 높이와 거리로 근사하며 기본 예시는 크게 그립니다. 기울기와 도시 배경은 연출입니다. 수평 이동 거리는 탑까지 거리와 각반지름의 탄젠트로 추정합니다. 시각은 분 단위 반올림입니다. 건물·지형 가림, 대기와 날씨, 야간 출입, 현장 좌표 정밀도는 별도 확인해야 합니다.

## 자료와 제작

- [YTN서울타워](https://www.seoultower.co.kr/intro/brand), [국토교통부 항공정보](https://aim.koca.go.kr/eaipPub/Package/2017-11-23/html/eAIP/KR-AD-2.RKSM-en-GB.html?amdt=show), [서울시 응봉산 소개](https://mediahub.seoul.go.kr/archives/2016518). 좌표별 링크는 `places.json`과 근거 화면에 있습니다. 지도 자료 © [OpenStreetMap 기여자](https://www.openstreetmap.org/copyright) 및 각 자료 제공처.
- [NASA SVS CGI Moon Kit](https://science.nasa.gov/svs/cgi-moon-kit/)의 LROC 색상 지도, Ernie Wright, NASA/GSFC, Arizona State University. `optics.mjs`에서 구 표면과 명암을 그립니다. 배경 2장은 OpenAI 이미지 생성으로 제작했습니다.
- Noto Serif KR과 Pretendard의 라이선스는 `public/head-license.txt`와 `public/body-license.txt`에 있습니다. 천문 계산은 Astronomy Engine(MIT), 빌드는 esbuild와 @napi-rs/canvas를 사용합니다. Codex를 기획, API 처리, 구현, 검증 및 시연 제작에 사용했습니다.
