# 하나씩은 익숙한데, 네 가지를 함께 고른 AI는 있을까?

**데이터 출처 [GenRank.com](https://www.genrank.com/ko-kr) · 2026년 12월 27일 측정 주**

[치킨](https://www.genrank.com/ko-kr/q/restaurant-brands-best-general), [햄버거](https://www.genrank.com/ko-kr/q/restaurant-brands-best-general-3), [피자](https://www.genrank.com/ko-kr/q/restaurant-brands-best-general-2), [커피](https://www.genrank.com/ko-kr/q/cafes-best-general-2) 순서로 **bhc · 버거킹 · 피자스쿨 · 블루보틀**을 골라 보세요.

각각 AI 2곳, 4곳, 1곳, 2곳의 대표 답과 겹칩니다. 피자스쿨은 한 곳만 골랐지만 그 답 하나만으로는 그 AI와 구별할 수 없어요. 블루보틀까지 고르면 둘을 함께 고른 AI는 한 곳도 없습니다. bhc와 블루보틀을 짝지어도 같은 결과가 나옵니다. 이 경우 최소 두 질문의 답이 필요합니다.

## 이번 주의 625개 조합

각 질문에서 선택지 5개 중 하나를 고르는 5 × 5 × 5 × 5가지 경우를 한 번씩 검사했습니다. 질문의 대표 답과 추가 후보를 정하는 과정은 [데이터 설명](./README-data.md)에 있습니다.

| 여섯 AI 모두와 구별하는 데 필요한 최소 질문 수 | 조합 수 |
| --- | ---: |
| 네 답이 모두 같은 AI가 있어 구별할 수 없음 | 6 |
| 한 개 | 481 |
| 두 개 | 138 |
| 세 개 | 0 |
| 네 개 | 0 |

질문마다 AI 대표로 나온 선택지만 남기면 4 × 3 × 4 × 3 = 144개 조합이 생깁니다. 그중 6개는 AI의 네 답과 일치했습니다. 나머지 138개는 **각 답을 따로 보면 모두 한 곳 이상과 겹쳐도, 두 답을 함께 보면 여섯 곳과 구별**할 수 있었습니다.

치킨 하나로 구별되는 조합은 125개, 햄버거는 250개, 피자는 125개, 커피는 250개입니다. 어떤 조합은 햄버거만 알려도 되고 커피만 알려도 되므로 네 값을 단순 합산하면 중복이 생깁니다.

이 수치는 해당 주의 선택지로 만들 수 있는 경우의 수입니다. 실제 참가자의 선택 빈도, 음식 선호도와 무관합니다. 다른 측정 주에는 선택지와 AI의 대표 답이 바뀌며 결과도 달라질 수 있습니다.

## 재현

`insight.mjs`의 `census(data)`는 현재 판의 각 조합에 대해 `engine.mjs`의 `analyze`를 호출합니다. 한 질문에서 고른 브랜드가 같다면 해당 질문만으로는 그 AI와 구별할 수 없습니다. 모든 AI와 적어도 한 칸씩 다르게 고른 가장 작은 질문 묶음을 찾습니다. 여기서 센 질문 수는 추리 화면에 등장하는 힌트 문장의 수와 별개입니다.

- `total`은 질문별 선택지 수의 곱입니다.
- `bySize[0]`은 네 답이 모두 일치하는 AI가 있는 조합 수입니다. 1~4번 칸은 구별에 필요한 최소 질문 수별 조합 수입니다.
- `unique[i]`는 i번 질문 하나만으로 구별할 수 있는 조합 수입니다.
- `example`은 모든 질문에서 개별적으로 AI와 겹치면서 구별에 필요한 질문 수가 가장 큰 예시입니다. 동률이면 선택지 번호가 사전순으로 앞선 조합을 씁니다. 해당하는 조합이 없으면 `null`입니다.

```sh
node --test test/census.test.mjs
node --input-type=module -e "import {readFileSync} from 'node:fs'; import {census} from './insight.mjs'; console.log(census(JSON.parse(readFileSync('edition.json','utf8'))))"
```
