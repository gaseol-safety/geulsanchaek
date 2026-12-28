import {sync} from './sync.mjs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
export const categories=[{key:'places-cafes',name:'카페 및 베이커리'},{key:'services-restaurant-brands',name:'외식 프랜차이즈'}];
export const questions=[{slug:'cafes-best-general-5',label:'빵집'},{slug:'restaurant-brands-best-general-4',label:'떡볶이'}];
export const refresh=(file=new URL('edition.json',import.meta.url))=>sync({file,categories,questions,key:process.env.GENRANK_API_KEY});
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  const {data,state}=await refresh();
  console.log(state,data.week,data.brands.length,'brands',data.questions?.map(q=>[q.label,q.answers,Object.keys(q.hits).length]));
 }catch(e){console.error(e.code||'ERROR',e.message);process.exitCode=1}
}
