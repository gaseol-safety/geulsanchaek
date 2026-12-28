import { stored, readWeekly } from './weekly.mjs';
import { esc, enc, fmt, home, cleaned, statusText } from './view.mjs';

// The build provides a public shell and a sanitized API snapshot, never credentials.
export function workerApp(seed, shell, site, pictures) {
 const rootTitle='글자산책 | 간판에서 내 이름 찾기';
 const rootDesc='아이와 산책하며 이번 주 AI 추천 가게의 간판에서 이름을 찾아요. 사진과 도장으로 우리만의 한글 엽서를 만들어 보세요.';
 const paths=data=>[
  ['/',{},rootTitle,rootDesc],
  ...cleaned(data.brands).map(b=>['/b/'+enc(b.slug)+'/',{brand:b.slug},b.name+' 간판 한글 놀이 | 글자산책',b.name+'에서 찾을 수 있는 자모로 이름 엽서를 만들어요. GenRank.com '+fmt(data.week)+' 주의 추천 이름으로 고른 한글 산책입니다.']),
  ...data.categories.map(c=>['/c/'+enc(c.key)+'/',{mode:c.key}, c.name+' 간판 산책 | 글자산책',c.name+'의 한글 이름 안에서 아이와 모을 자음과 모음을 찾아요. 최소 몇 가지 간판이면 될까요?']),
  ...data.questions.map(q=>['/q/'+enc(q.slug)+'/',{mode:q.slug},q.text+' | 글자산책',q.text+' 질문에 나온 한글 가게를 골라 이름 엽서를 만드세요. '+q.answers+'개 응답과 업종 순위를 함께 봅니다.'])
 ];
 const safeJson=value=>JSON.stringify(value).replaceAll('<','\\u003c');
 function html(data,[path,ctx,title,desc]){
   const fields={title:esc(title),description:esc(desc),target:site+path,picture:site+(pictures[path]||pictures['/']),
    content:home(data,ctx).replace('src="street.svg"','src="/street.svg"'),date:statusText(data),
    state:safeJson({data,ctx,static:false})};
   return shell.replace(/@@([a-z]+)@@/g,(_,key)=>fields[key]);
 }
 return {async fetch(request, env) {
   const url=new URL(request.url), path=url.pathname;
   const response=(body,type,cache='public, max-age=60',status=200)=>new Response(request.method==='HEAD'?null:body,{status,headers:{
    'content-type':type+'; charset=utf-8','cache-control':cache,'x-content-type-options':'nosniff',
    'referrer-policy':'no-referrer','permissions-policy':'geolocation=(), microphone=()',
    'content-security-policy':"default-src 'self'; img-src 'self' data: blob:; font-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; base-uri 'none'; object-src 'none'"}});
   if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
   if(path==='/api/edition'){
    let result;
    try{
      result=await readWeekly({db:env.DB,key:env.GENRANK_API_KEY,seed});
    }catch{
      result={data:seed,checkedAt:0,message:'이번 주 연결이 원활하지 않아요. 저장된 간판으로 놀 수 있어요.'};
    }
    const {data,message,checkedAt}=result;
    return response(safeJson({data,message,checkedAt}),'application/json',message||!checkedAt?'no-store':'public, max-age=120');
   }
   if(path!=='/'&&!/^\/(b|c|q)\/[^/]+\/?$/.test(path)&&path!=='/sitemap.xml'){
     if(env.ASSETS)return env.ASSETS.fetch(request);
     return response('없는 주소예요.','text/plain','no-store',404);
   }
   let data=seed;
   try{data=(await stored(env.DB,seed)).data}catch{}
   const entries=paths(data);
   if(path==='/sitemap.xml')return response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+entries.map(([p])=>'<url><loc>'+esc(site+p)+'</loc></url>').join('')+'</urlset>','application/xml');
   let canonical;
   try{canonical=path.split('/').map(part=>enc(decodeURIComponent(part))).join('/').replace(/\/?$/,'/')}catch{}
   const row=entries.find(([p])=>p===canonical);
   if(!row)return response('<!doctype html><html lang="ko"><meta charset="utf-8"><title>글자산책</title><p>이번 주 목록에 없는 간판이에요.</p><a href="/">이번 주 간판으로 놀기</a></html>','text/html','no-store',404);
   return response(html(data,row),'text/html');
 }};
}
