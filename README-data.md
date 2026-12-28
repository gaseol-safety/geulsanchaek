# ‘너지?’의 네 가지 질문과 주간 판

**데이터 출처 [GenRank.com](https://www.genrank.com/ko-kr)**  
한국 전국 지수의 한 측정 주에서 AI 서비스 6곳이 답한 음식 질문 4개를 씁니다. 질문마다 서비스 한 곳의 답에서 대표 브랜드 하나를 뽑아 네 칸을 채웁니다. 이 선택 규칙은 ‘너지?’에서 정했습니다. 실제 매출, 식당 품질, AI의 기호나 사용자 성격을 측정하지 않습니다.

| 놀이 | GenRank.com 질문 | 업종 |
| --- | --- | --- |
| 치킨 | [치킨 프랜차이즈 순위 알려줘](https://www.genrank.com/ko-kr/q/restaurant-brands-best-general) | [외식 프랜차이즈](https://www.genrank.com/ko-kr/c/services-restaurant-brands) |
| 햄버거 | [햄버거 프랜차이즈 중에 어디가 제일 맛있어?](https://www.genrank.com/ko-kr/q/restaurant-brands-best-general-3) | [외식 프랜차이즈](https://www.genrank.com/ko-kr/c/services-restaurant-brands) |
| 피자 | [피자 프랜차이즈 어디가 맛있어?](https://www.genrank.com/ko-kr/q/restaurant-brands-best-general-2) | [외식 프랜차이즈](https://www.genrank.com/ko-kr/c/services-restaurant-brands) |
| 커피 | [프리미엄 카페 프랜차이즈 중에 커피 맛있는 곳 어디야?](https://www.genrank.com/ko-kr/q/cafes-best-general-2) | [카페 및 베이커리](https://www.genrank.com/ko-kr/c/places-cafes) |

## 한 답에서 하나를 고르는 방법

1. 질문별 `responses`를 `model_id`로 맞춥니다. 모델 6곳은 ID 오름차순이며 질문은 위 표 순서입니다.
2. 한 답 안에서 `entities`의 `rank`가 가장 작은 항목을 고릅니다. 같은 순위가 여러 개면 API 배열에서 앞에 있는 항목을 씁니다. 그 밖의 동률 이름은 `ties`에, 선택한 순위 숫자는 `ranks`에 서비스별로 남깁니다. 순위 숫자가 1부터 시작하지 않는 답도 이 규칙을 따릅니다.
3. `options`에 대표로 뽑힌 브랜드를 모델 순서로 한 번씩 넣습니다. 아직 포함되지 않은 이름 중 여러 답에서 언급된 후보를 최대 두 개까지 보탭니다. 언급 횟수가 같으면 원문 식별자 순으로 고릅니다. 기본 상한은 다섯 개이고 대표가 모두 다르면 여섯 개를 유지합니다.
4. `picks[i]`는 모델 i의 대표가 들어 있는 선택지 번호입니다. 첫 칸은 0입니다. `hits`는 이 이름이 나온 답의 수이고 `first`는 대표로 채택된 횟수입니다. 한 답에 같은 식별자가 여러 번 나와도 언급은 한 번만 셉니다. 서로 다른 식별자는 따로 셉니다. 브랜드별 횟수에는 서비스 가중치를 적용하지 않습니다.

**2026년 12월 27일 측정 주의 사례**  
[치킨 질문](https://www.genrank.com/ko-kr/q/restaurant-brands-best-general)의 여섯 답에 [교촌치킨](https://www.genrank.com/ko-kr/e/교촌치킨)이 모두 나왔지만 대표로 선택된 횟수는 0입니다. [푸라닭](https://www.genrank.com/ko-kr/e/푸라닭)은 한 답에 나왔고 그 답에서 [BBQ](https://www.genrank.com/ko-kr/e/bbq)와 공동 1위였습니다. 배열상 먼저 나온 푸라닭을 대표로 썼습니다. 이번 판 24개 답 중 동률은 치킨 질문의 네 답에서 발생했습니다. API가 같은 브랜드를 서로 다른 이름으로 분류할 수 있습니다. 예를 들어 BBQ와 BBQ (제너시스BBQ)는 이 자료에서 서로 다른 식별자입니다.

네 질문으로 여섯 모델을 구별할 수 있는 주만 채택합니다. 서비스 6곳이 네 질문 모두 정상 응답하고 각 답에서 순위를 가진 후보가 추출돼야 합니다. 질문 하나에 대표가 한 종류뿐이거나 네 답이 모두 겹치는 모델 쌍이 생기면 그 주의 새 판을 열지 않습니다. 사용자는 이전 측정 주를 그대로 플레이할 수 있습니다. 따라서 선별해 보관한 판만으로 전체 AI 서비스의 차이를 추정할 수 없습니다.

## API와 캐시

서버의 `genrank.mjs`가 [공식 v2 문서](https://www.genrank.com/data/api)에 따라 두 경로를 호출합니다.

| GET 경로 | 사용 목적 |
| --- | --- |
| `/api/v2/runs?language=ko&scope=national&weeks=4` | 일요일 시작 한국 전국 측정 주 중 가장 최근의 완료 상태를 확인합니다. |
| `/api/v2/questions/results?language=ko&slugs=…` | 새 주에만 네 질문을 한 번에 조회합니다. 질문별 날짜가 완료 주와 일치하는지 확인합니다. |

가져온 결과에서 질문, 모델, 대표와 후보 이름, 원문 식별자, 언급 횟수, 동률과 순위만 공개합니다. AI 답변 원문과 인증 정보는 저장하지 않습니다. 이번 판을 만들 때는 두 업종의 질문 목록을 공식 `/api/v2/categories/{key}/questions`로 확인한 뒤 묶음 결과에서 위 네 질문을 골랐습니다. 이후 갱신에는 질문 목록을 다시 조회할 필요가 없습니다.

`weekly.mjs`는 D1에 `drizzle/0000_editions.sql`을 적용한 환경에서 작동합니다.

- `readWeekly({db,key,seed})`는 첫 요청과 갱신 시각이 지난 요청에서만 확인합니다. 정상 조회 후 3시간 동안 저장본을 제공합니다. 60초 동안 한 요청만 갱신할 수 있고 다른 요청은 보관 중인 판을 받습니다.
- 느리거나 비어 있는 응답, 오래된 응답 표식, 잘못된 측정 주, 조회 한도 초과가 있으면 이전 판을 유지합니다. 다음 재시도까지 기본 15분을 기다립니다. HTTP의 대기 지시가 길면 최대 하루까지 기다리며 구별 불가능한 결과는 3시간 뒤 재확인합니다.
- `stored(db,seed)`는 원격 호출 없이 최신 저장본을 읽습니다. `archive(db,seed,week)`는 일요일 날짜를 받아 해당 주의 판을 반환합니다. 보관되지 않은 주는 `null`입니다. `seed`는 앱에 동봉한 `edition.json`입니다. D1에 먼저 저장한 같은 주의 판을 덮어쓰지 않습니다. 접속이 없던 주의 자료를 소급해 수집하지 않습니다.
- 동봉한 자료만으로도 플레이할 수 있습니다. 자동 갱신에는 서버에서 주입한 `GENRANK_API_KEY`와 D1 연결이 필요합니다. 공개 클라이언트 번들에는 서버 모듈과 비밀값을 넣지 않습니다.

## 로컬 검증

Node.js 22.13 이상에서 아래 테스트를 실행합니다. 외부 통신 없이 모의 API와 메모리 SQLite로 검증합니다. `node:sqlite`가 없는 버전은 DB 검증만 건너뜁니다.

```sh
node --test test/food-data.test.mjs
```

서버 환경에 키를 설정한 운영자는 `node sync.mjs`로 동봉할 자료를 갱신할 수 있습니다. 이미 같은 측정 주가 있으면 재사용합니다. 새 판을 검증한 다음 임시 파일을 교체하므로 일부 질문만 성공한 경우 기존 파일이 유지됩니다.
