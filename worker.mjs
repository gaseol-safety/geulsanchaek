import seed from './edition.json' with {type:'json'};
import {archive,stored,readWeekly} from './weekly.mjs';
import {submit,getRoom,ticket} from './room.mjs';
import {esc,path,play,record,header,footer,btn,routeList,fmt,verdict} from './view.mjs';
export const base='https://anssipgo.jssush728.chatgpt.site';
export const pic=p=>'/og/'+(p==='/'?'home':p.slice(1,-1).replaceAll('/','-'))+'.jpg';
const json=x=>JSON.stringify(x).replaceAll('<','\\u003c');
const known=new Set(routeList(seed).map(e=>e[0]));
function doc(d,[route,title,desc],url,room=null){
 const key=route.split('/')[2],c=room?d.items.find(x=>x.id===room.item):route==='/'?d.items[0]:route.startsWith('/play/')?d.items.find(x=>x.id===key):null;
 const imgRoute=room?path('play',c.id):route;
 const og=url+pic(known.has(imgRoute)?imgRoute:'/');
 const canonical=url+route;
 const content=c?play(d,c,room):record(d,route,title);
 return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${esc(title)}</title>
 <meta name="description" content="${esc(desc)}"><meta name="theme-color" content="#fff9ed">${room?'<meta name="robots" content="noindex,nofollow">':''}
 <link rel="canonical" href="${canonical}"><meta property="og:url" content="${canonical}"><meta property="og:type" content="website"><meta property="og:locale" content="ko_KR"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${og}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
 <link rel="icon" href="/mark.svg"><link rel="preload" as="font" type="font/woff2" href="/black.woff2" crossorigin><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/voice.css"></head>
 <body>${header()}<main>${content}</main>${footer(d)}
 <dialog><div class="tools">${btn('close','닫기','','close')}</div><div id="inside"></div></dialog><div id="toast" role="status"></div>
 <noscript>시간을 재려면 자바스크립트가 필요합니다. <a href="/why/">가게 선정 규칙</a></noscript><script type="application/json" id="seed">${json({d,id:c?.id,room})}</script><script src="/app.js" defer></script></body></html>`;
}
export default {async fetch(req,env={}){
 const url=new URL(req.url),raw=url.pathname,origin=['127.0.0.1','localhost'].includes(url.hostname)?url.origin:base;
 const send=(body,type='text/html',status=200,cache='no-store')=>new Response(req.method==='HEAD'?null:body,{status,headers:{'content-type':type+'; charset=UTF-8','cache-control':cache,'x-content-type-options':'nosniff','referrer-policy':'no-referrer','permissions-policy':'geolocation=(),camera=(),microphone=(self)','content-security-policy':"default-src 'self'; connect-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; media-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'self'"}});
 const api=(o,status=200)=>send(json(o),'application/json',status);
 const missing=(s,status=404)=>send('<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/style.css"><title>안 씹고 6초</title><article><h1>'+esc(s)+'</h1><a href="/">새 주문으로 도전</a></article></html>','text/html',status);
 if(raw==='/api/ticket'){
  try{return api(await ticket(req,env.DB,seed),201)}
  catch(err){return api({message:err.status?err.message:'도전방 연결을 확인해 주세요.'},err.status||503)}
 }
 if(raw==='/api/room'){
   try{
    if(req.method==='POST')return api(await submit(req,env.DB,seed),201);
    if(req.method==='GET')return api({room:await getRoom(env.DB,url.searchParams.get('id'))});
    return api({message:'요청 방식을 확인해 주세요.'},405)
   }catch(err){return api({message:err.status?err.message:'기록을 저장할 수 없어요. 잠시 뒤 다시 시도해 주세요.'},err.status||503)}
 }
 if(!['GET','HEAD'].includes(req.method))return send('','text/plain',405);
 if(raw==='/api/edition'){
  try{
   const {data,message,checkedAt}=await readWeekly({db:env.DB,key:env.GENRANK_API_KEY,seed});
   return api({week:data.week,message,checkedAt});
  }catch{return api({week:seed.week,message:'새 주문 조회에 실패했어요. 저장된 주문으로 도전할 수 있어요.'})}
 }
 if(raw==='/robots.txt')return send('User-agent: *\nAllow: /\nSitemap: '+origin+'/sitemap.xml','text/plain');
 if(raw!=='/'&&!/^\/(q|e|c|why|play|r|sitemap\.xml)(\/|$)/.test(raw)&&env.ASSETS)return env.ASSETS.fetch(req);
 let route;try{route=raw.split('/').map(s=>encodeURIComponent(decodeURIComponent(s))).join('/').replace(/\/?$/,'/')}catch{return missing('잘못된 주소입니다.')}
 if(route.startsWith('/r/')){
  try{
   const room=await getRoom(env.DB,route.split('/')[2]),d=await archive(env.DB,seed,room.week);
   const c=d?.items.find(x=>x.id===room.item),r=room.entries[0];
   if(!c)return missing('주문이 마감됐어요.');
   const line=r.stumble?r.stumble+'번째 줄에서 꼬였어. 너는?':fmt(r.ms)+'초 걸렸어. 너는?';
   return send(doc(d,[route,line+' | 안 씹고 6초',c.lines.join(' ')+' 6초 안에 읽어 보세요.'],origin,room));
  }catch(err){return err.status===410?missing(err.message,410):missing('7일이 지났거나 잘못된 도전방 주소입니다.')}
 }
 let d=seed;try{d=(await stored(env.DB,seed)).data}catch{}
 const routes=routeList(d);
 if(raw==='/sitemap.xml')return send('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+routes.map(([p])=>'<url><loc>'+esc(origin+p)+'</loc></url>').join('')+'</urlset>','application/xml');
 const entry=routes.find(x=>x[0]===route);if(!entry)return missing('이번 주에는 없는 주문입니다.');
 return send(doc(d,entry,origin),'text/html',200,'public, max-age=0, must-revalidate');
}};
