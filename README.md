# 너지? — 내 입맛을 맞혀야 열리는 그림 편지

[한 통 열어보기](https://neoji.jssush728.chatgpt.site/) · [시연 영상](https://neoji.jssush728.chatgpt.site/demo.mp4) · [오늘의 추리](https://neoji.jssush728.chatgpt.site/daily/)

**“저녁 같이?” 한마디를 보내기 전에, 친구가 내 단골을 기억하는지 장난스럽게 물어보고 싶었어요.** 짧은 글을 쓰거나 그림을 그리고 치킨, 햄버거, 피자, 커피 가게를 하나씩 고르세요. AI 여섯 곳의 답을 담은 우표가 편지를 가립니다. 친구가 내 답을 맞히면 그 메뉴에서 나와 다른 답을 낸 AI 우표만 떨어져요.

## 첫 15초

1. **한 통 열어보기**를 누르고 연습 편지가 알려 주는 가게를 맞혀 보세요. 2026년 12월 27일 판은 치킨에서 **bhc**를 고르면 우표 네 장이 떨어집니다.
2. **다음 단서 고르기**에서 커피 **블루보틀**을 맞히면 남은 우표 두 장이 떨어져요. **편지 펼치기**를 눌러 그림을 확인하세요. 새 측정 주에는 화면이 그 주의 조합을 안내합니다.
3. **나도 편지 쓰기**를 누르고 손가락이나 마우스로 그리거나 글을 써 보세요. **단골 네 곳 고르기**를 누르고 가게 네 곳을 고르면 링크나 QR로 보낼 수 있어요. 나란히 있다면 **옆 사람에게 넘기기**를 누르세요.

혼자라면 **오늘의 추리**를 열어 보세요. AI 여섯 곳의 답 사이에 가상의 발신인 한 명이 숨어 있습니다. 매일 한국 시각 자정에 새 문제가 열립니다.

## 같은 그림도 여는 데 필요한 답이 달라집니다

출처 [GenRank.com](https://www.genrank.com/ko-kr) · 한국 전국 지수 · [치킨](https://www.genrank.com/ko-kr/q/restaurant-brands-best-general) / [햄버거](https://www.genrank.com/ko-kr/q/restaurant-brands-best-general-3) / [피자](https://www.genrank.com/ko-kr/q/restaurant-brands-best-general-2) / [커피](https://www.genrank.com/ko-kr/q/cafes-best-general-2)

**3주간 뒤집힌 입맛**에서 BBQ · 버거킹 · 도미노피자 · 폴바셋을 골라 보세요. 피자만 파파존스로 바꾸면 결과가 뒤집힙니다.

| 같은 네 가지 선택에서 피자만 바꾸기 | 2026.12.13 주 | 2026.12.20 주 | 2026.12.27 주 |
| --- | --- | --- | --- |
| 도미노피자 | 최소 3개 | GPT-6 Luna와 일치 | 최소 2개 |
| 파파존스 | GPT-6 Luna와 일치 | 최소 2개 | GPT-6 Luna와 일치 |

- 네 답에서 고를 수 있는 질문 묶음은 15가지입니다. `engine.mjs`는 여섯 AI 각각과 적어도 한 답이 다른 가장 작은 묶음을 모두 찾습니다. 네 답이 어느 AI와 완전히 같으면 구별할 수 없으므로 **네 메뉴를 전부 맞혔을 때 마지막 우표도 열립니다.**
- 12월 27일 주에는 선택지 5개씩 총 **625가지** 중 481가지는 한 메뉴로, 138가지는 두 메뉴로 여섯 AI와 구별됐습니다. 나머지 6가지는 한 AI와 완전히 일치했습니다.
- 세 주 모두 같은 질문과 모델 ID의 정상 응답 72건을 사용했습니다. 별도로, 세 주 내내 선택할 수 있었던 가게를 식별자별로 교차해 3 × 3 × 2 × 4 = **72가지 조합**을 만들었습니다. 이 중 **59가지**에서 최소 질문 수나 구별 가능 여부가 변했습니다. 각 조합을 한 번씩 센 수치로 실제 사람들의 선호도는 알 수 없습니다.

[최소 질문 계산](./README-engine.md) · [625가지 검산](./README-insight.md) · [세 주 비교](./README-trend.md)

## 내 컴퓨터에서 실행

Node.js 22.13 이상과 npm이 필요합니다. 저장소 최상위 폴더에서 실행하세요. 동봉한 `edition.json`과 `history.json`으로 API 키 없이 플레이할 수 있습니다.

```sh
npm install
npm test
node compare.mjs
npm run build
npm start
```

[로컬 게임](http://127.0.0.1:4381/)을 엽니다. 포트는 `PORT`로 바꿀 수 있습니다. 로컬 서버는 동봉한 판을 제공하므로 다른 휴대폰에 링크를 보낼 때는 공개 배포 주소를 이용하세요.

`npm test`는 네 답의 625가지 조합과 질문 묶음 15개, 초대 번호 복원, 365일치 추리의 유일한 정답, 한국 자정, 페이지별 HTML과 공유 정보, API 오류와 D1 캐시를 검사합니다. API는 모의 응답을 쓰고 D1 쿼리는 메모리 SQLite에서 실행합니다. `node compare.mjs`는 세 주의 공통 조합을 다시 셉니다.

## GenRank.com API로 새 판 만들기

[API 문서](https://www.genrank.com/data/api) · [개인 키 발급](https://www.genrank.com/api-key) · [응답 선택과 동률 규칙](./README-data.md)

서버의 `genrank.mjs`에서만 `Authorization: Bearer` 인증을 사용합니다. 운영체제의 비공개 환경변수 `GENRANK_API_KEY`를 설정한 뒤 `npm run refresh`를 실행하세요. 새 동봉판과 공유 그림을 반영하려면 다시 빌드합니다. 키를 코드, 브라우저 번들, 저장소에 넣지 마세요.

| 공식 API 경로 | 쓰임 |
| --- | --- |
| `GET /api/v2/runs?language=ko&scope=national&weeks=4` | 일요일 시작 주차 중 가장 최근에 완료된 한국 전국 측정을 확인합니다. |
| `GET /api/v2/questions/results?language=ko&slugs=…` | 새 주에만 네 질문을 함께 읽고 날짜와 모델을 대조합니다. |
| `GET /api/v2/questions/{slug}/results?language=ko&week=YYYY-MM-DD` | 세 주를 비교할 때 날짜별로 같은 문항을 다시 확인한 경로입니다. |

**AI 답변 보기**에서 측정 주, 모델별 대표, 공동 순위와 원문 링크를 확인할 수 있습니다. 원문 페이지에 최신 주가 뜬다면 위의 세 번째 경로에 비교할 주의 날짜를 넣고 `responses`의 `model_id`와 `entities`를 대조하세요. API 기본 주소는 `https://www.genrank.com`입니다.

한 답에서 순위 숫자가 가장 작은 첫 항목을 대표로 씁니다. 12월 27일 주에는 치킨 응답 6건 중 4건이 공동 순위여서 API 배열 순서에 따라 대표가 달라질 수 있습니다. 같은 식별자를 한 답에서 여러 번 언급해도 한 번만 세고, 식별자가 다른 별칭은 분리합니다. 대표 외에도 많이 언급된 후보를 최대 두 개까지 추가합니다. AI의 추천은 판매량이나 품질 평가와 다릅니다.

## 배포와 지난 편지 재생

`npm run build`가 브라우저 파일과 공유 그림을 `dist/client`에, Worker 진입점을 `dist/server/index.js`에 만듭니다. 루트에 `demo.mp4`가 있으면 함께 복사합니다. 별도 도메인에 배포할 때는 `worker.mjs`의 `base`를 그 주소로 변경한 뒤 빌드하세요.

아래는 [Cloudflare Workers 정적 파일](https://developers.cloudflare.com/workers/static-assets/binding/)과 [D1](https://developers.cloudflare.com/d1/get-started/)을 쓰는 배포 예시입니다. `npx wrangler login`과 `npx wrangler d1 create neoji`를 실행한 뒤 발급된 데이터베이스 ID를 넣어 루트에 `wrangler.jsonc`를 만듭니다.

```json
{
  "name": "neoji",
  "main": "dist/server/index.js",
  "compatibility_date": "2026-01-01",
  "assets": { "directory": "dist/client", "binding": "ASSETS" },
  "d1_databases": [{ "binding": "DB", "database_name": "neoji", "database_id": "YOUR_DATABASE_ID" }]
}
```

```sh
npx wrangler d1 execute neoji --remote --file=drizzle/0000_editions.sql
npx wrangler deploy
npx wrangler secret put GENRANK_API_KEY
```

키는 마지막 명령의 [비밀값 입력란](https://developers.cloudflare.com/workers/configuration/secrets/)에 넣습니다. 배포 후 [주간 판 응답](https://neoji.jssush728.chatgpt.site/api/edition)과 [사이트맵](https://neoji.jssush728.chatgpt.site/sitemap.xml)을 새 도메인에서 확인하세요.

- `/api/edition` 요청 시 D1에서 저장본을 읽고 정상 확인 후 3시간 동안 재사용합니다. 응답 누락, 한 질문의 대표가 모두 같거나 두 모델의 네 답이 전부 겹치는 경우에는 이전 판을 유지합니다. 실패 시 기본 15분 뒤부터 다시 확인합니다.
- 유효한 판은 주별로 한 번 저장합니다. 지난 편지는 `/api/edition?week=YYYY-MM-DD`로 해당 주의 선택지와 순서를 복원합니다. 저장하지 않은 주는 404로 알립니다. 비교용 `history.json`은 세 주의 고정 자료입니다.

## 편지를 보낼 때

본문은 24자까지 입력할 수 있습니다. 손글씨는 선의 색과 위치를 기록해 부드럽게 이어 그리고, 긴 링크도 QR로 읽을 수 있게 좌표와 획 구분을 합쳐 최대 500쌍까지 담습니다. 기존 48 × 24칸 그림 링크도 복원할 수 있습니다. 링크의 `#` 뒤에 측정 주, 네 답, 배치 번호와 그림을 담습니다. 브라우저가 페이지를 요청할 때 이 부분을 서버로 보내지 않으며 QR도 기기에서 만듭니다. **링크나 QR을 가진 누구나 답과 그림을 읽을 수 있습니다.** 주소는 암호화되지 않으니 개인 정보나 비밀을 적지 마세요. 마지막 편지와 추리 기록은 이 브라우저에 남습니다. **내 기록 → 이 기기 기록 지우기**로 삭제해도 이미 보낸 링크는 회수되지 않습니다.

## 제작 도구와 출처

- OpenAI Codex를 기획, 게임 규칙과 화면 설계, 구현, 데이터 집계와 검산, 우표 일러스트와 펜 도구, 테스트 및 문서 초안 작성에 사용했습니다. AI 추천 자료는 GenRank.com에서 측정한 응답입니다.
- 효과음은 기본적으로 꺼져 있습니다. 켜면 Web Audio로 합성합니다. QR 생성은 Kazuhiko Arase의 [QR Code Generator](https://github.com/kazuhikoarase/qrcode-generator) 코드([qr.mjs](./qr.mjs), MIT)를 사용합니다.
- 제목에는 [Noto Serif KR](https://github.com/google/fonts/tree/main/ofl/notoserifkr) 600 서브셋([OFL](./art/head-license.txt)), 본문에는 [Pretendard](https://github.com/orioncactus/pretendard) Regular([OFL](./art/body-license.txt))를 사용했습니다.
- [@napi-rs/canvas](https://github.com/Brooooooklyn/canvas)와 [esbuild](https://github.com/evanw/esbuild)는 MIT 라이선스의 빌드 도구입니다.

- 봉투 이미지는 OpenAI ImageGen으로 만들었습니다. 풍경 우표 6종과 아이콘은 Codex로 작성한 SVG입니다. 시연 영상은 실제 모바일 크기 실행 화면에 자막을 붙여 FFmpeg로 편집한 무음 영상입니다. 협찬은 없습니다.

