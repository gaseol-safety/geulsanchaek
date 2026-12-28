import {refresh} from '../refresh.mjs';
import {existsSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const file=join(tmpdir(),'geulsanchaek-v1.json');
let stamp=0,cached,flight;
async function get(){
 if(!process.env.GENRANK_API_KEY)return {message:''};
 if(cached&&Date.now()<stamp)return cached;
 if(!flight)flight=(async()=>{
  try{
   const {data}=await refresh(file);
   cached={data}; stamp=Date.now()+3*3600000;
  }catch(e){
   let data;
   try{if(existsSync(file))data=JSON.parse(readFileSync(file,'utf8'))}catch{}
   cached={data,message:({EMPTY:'아직 이번 주에 모을 간판이 없어요.',TIMEOUT:'이번 주 자료가 늦어지고 있어요.',LIMIT:'새 자료의 요청 한도에 닿았어요.'}[e.code]||'지금은 새 자료를 받을 수 없어요.')+' 저장된 간판으로 놀 수 있어요.'};
   stamp=Date.now()+1000*Math.min(e.retryAfter||60,86400);
  }finally{flight=null}
  return cached;
 })();
 return flight;
}
export default async function edition(req,res){
 if(req.method!=='GET'){res.writeHead(405,{Allow:'GET'});res.end();return}
 const payload=await get();
 res.setHeader('Content-Type','application/json;charset=utf-8');
 res.setHeader('Cache-Control',payload.message?'no-store':'public, s-maxage=10800, stale-while-revalidate=3600');
 res.end(JSON.stringify(payload));
}
