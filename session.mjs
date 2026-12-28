import {analyze} from './engine.mjs';
// Only a version tag, week, four indices and a game seed travel in a URL fragment.
// This is a casual game, not a secret ballot. There is no account identifier.
export function invite(data,answers,seed){
 analyze(data,answers);
 if(!Number.isSafeInteger(seed)||seed<1||seed>=2**30)throw Error('bad seed');
 return '#n1.'+data.week+'.'+(seed*4096+answers.reduce((a,v)=>a*8+v,0)).toString(36)
}
export function decode(hash){
 const m=/^#n1\.(20\d\d-\d{2}-\d{2})\.([0-9a-z]{3,9})$/.exec(hash);
 if(!m)return null;
 const i=parseInt(m[2],36),seed=Math.floor(i/4096),date=new Date(m[1]+'T00:00:00Z');
 if(seed<1||seed>=2**30||date.getUTCDay()!==0||date.toISOString().slice(0,10)!==m[1])return null;
 return {week:m[1],seed,answers:[512,64,8,1].map(k=>Math.floor(i/k)%8)}
}
export const today=(ms=Date.now())=>new Date(ms+32400000).toISOString().slice(0,10);
export function verdict(data,rows,choice){
 const truth=rows.findIndex(r=>r.model===-1),hit=rows[choice]?.answers.every((v,i)=>v===rows[truth].answers[i]);
 return {truth,hit,identical:hit&&choice!==truth,analysis:analyze(data,rows[truth].answers)}
}
