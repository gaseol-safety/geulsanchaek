import { analyze } from './engine.mjs';

/** 네 선택지 묶음의 곱을 한 번씩 센다. 사용자 수나 모델 가중치는 반영하지 않는다. */
export function census(data) {
  const sizes = data?.questions?.map(q => q?.options?.length);
  if (sizes?.length !== 4 || sizes.some(n => !Number.isInteger(n) || n < 1 || n > 6)) {
    throw new RangeError('질문 네 개에 각각 한 개에서 여섯 개의 선택지가 필요합니다.');
  }
  const total = sizes.reduce((a,b) => a*b, 1);
  const bySize = [0,0,0,0,0], unique = [0,0,0,0];
  let example = null, largest = 1;
  for (let index = 0; index < total; index++) {
    let rest = index;
    const answers = Array(4);
    for (let i = 3; i >= 0; i--) {
      answers[i] = rest % sizes[i];
      rest = Math.floor(rest / sizes[i]);
    }
    const { minimum, clones, counts } = analyze(data, answers);
    const size = clones.length ? 0 : minimum[0].length;
    bySize[size]++;
    // 두 질문이 각각 혼자서 구별해도 되는 조합은 두 칸에 모두 센다.
    counts.forEach((count, i) => { if (!count) unique[i]++; });
    // 한 질문씩은 전부 겹치고, 네 답이 같은 모델은 없는 사례만 채택한다.
    if (size > largest && counts.every(n => n > 0)) {
      largest = size;
      example = answers;
    }
  }
  return {total, bySize, unique, example};
}
