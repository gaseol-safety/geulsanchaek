import {handleInvite,getInvite} from './invitations.mjs';
import {notes,eventFor,pickText} from './night.mjs';
import {getId} from './plan.mjs';
import {stored,archive,readWeekly} from './weekly.mjs';
import {esc,routeList as indexList,bar,home,foot,btn,invitationPage} from './view.mjs';
import {records} from './records.mjs';
import seed from './edition.json' with {type:'json'};
export const base='https://moonframe.jssush728.chatgpt.site';
export const pic=path=>'/og/'+(path==='/'?'home':path.slice(1,-1).replaceAll('/','-'))+'.jpg';
export const safe=value=>JSON.stringify(value).replaceAll('<','\\u003c');
export function documentFor(d,[route,title,desc],site=base,inv=null){
 const start=route==='/',now=Date.now()/1000;
 const first=inv&&eventFor(d,inv.choices[inv.reply>=0&&inv.reply!==null?inv.reply:0],inv.expires/1000-30*86400);
 const canonical=site+route, image=first?site+'/og/date/'+getId(first)+'.jpg':site+(indexList(seed).some(r=>r[0]===route)?pic(route):pic('/'));
 return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${esc(title)}</title>
 ${inv?'<meta name="robots" content="noindex,nofollow">':''}<meta name="description" content="${esc(desc)}"><meta name="theme-color" content="#0b1017">
 <link rel="canonical" href="${canonical}"><meta property="og:url" content="${canonical}"><meta property="og:title" content="${esc(title)}"><meta property="og:type" content="website"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${image}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:locale" content="ko_KR"><meta name="twitter:card" content="summary_large_image">
 <link href="/mark.svg" rel="icon"><link rel="preload" as="font" type="font/woff2" crossorigin href="/head.woff2"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/night.css"></head>
 <body>${bar(d)}<main>${inv?invitationPage(d,inv):start?home(d,now):'<article><h1>'+esc(title.split(' | ')[0])+'</h1>'+records(d,route,now)+'</article>'}</main>${foot(d)}
 <dialog aria-label="달을 걸다"><div class="tools">${btn('close','닫기','close')}</div><div id="inside"></div></dialog><div id="toast" role="status"></div>
 <noscript>달을 움직이려면 자바스크립트를 켜세요. <a href="/evidence/">촬영 후보와 근거 보기</a></noscript>
 <script type="application/json" id="seed">${safe({d,now,inv})}</script><script defer src="/app.js"></script></body></html>`
}
export default {async fetch(req,env={}){
 const url=new URL(req.url), raw=url.pathname;
 const site=['localhost','127.0.0.1'].includes(url.hostname)?url.origin:base;
 if(raw!=='/api/invite'&&!['GET','HEAD'].includes(req.method))return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
 const send=(body,type='text/html',status=200,cache='public, max-age=0, must-revalidate')=>new Response(req.method==='HEAD'?null:body,{status,headers:{'content-type':type+'; charset=UTF-8','cache-control':cache,'x-content-type-options':'nosniff','referrer-policy':'no-referrer','permissions-policy':'microphone=(),geolocation=(),camera=()','content-security-policy':"default-src 'self'; connect-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; script-src 'self'; object-src 'none'; base-uri 'none'" }});
 if(raw==='/api/invite'){
  const api=(body,status)=>send(safe(body),'application/json',status,'no-store');
  try{return api(await handleInvite(req,env.DB,seed),200)}
  catch(err){return api({message:err.status?err.message:'초대장 연결을 확인해 주세요.'},err.status||503)}
 }
 if(raw.startsWith('/i/')){
  const m=raw.match(/^\/i\/([0-9a-f]{32})\/?$/);
  try{
   const invite=await getInvite(env.DB,m?.[1]),d=await archive(env.DB,seed,invite.week);
   if(!d)throw Error();
   const lines=invite.choices.map(c=>eventFor(d,c,invite.expires/1000-30*86400)).filter(Boolean).map(pickText);
   return send(documentFor(d,['/i/'+invite.id+'/',notes[invite.note]+' | 달을 걸다',lines.join(' · ')],site,invite),'text/html',200,'no-store');
  }catch(err){return send('<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>달을 걸다</title><link rel="stylesheet" href="/style.css"><article><h1>달을 걸다</h1><p>'+esc(err.status?err.message:'초대장을 확인할 수 없어요.')+'</p><a href="/">새로운 밤 고르기</a></article></html>','text/html',err.status||404,'no-store')}
 }
 if(raw==='/api/edition'){
  try{
    if(url.searchParams.has('week')){
     const d=await archive(env.DB,seed,url.searchParams.get('week'));
     return send(safe({data:d}),'application/json',d?200:404,d?'public, max-age=86400':'no-store');
    }
    const {data,message,checkedAt}=await readWeekly({db:env.DB,key:env.GENRANK_API_KEY,seed});
    return send(safe({data,message,checkedAt}),'application/json',200,message?'no-store':'public, max-age=90')
  }catch{return send(safe({data:seed,message:'저장된 주차를 쓰고 있어요. 연결을 다시 확인해 주세요.'}),'application/json',200,'no-store')}
 }
 if(raw==='/robots.txt')return send('User-agent: *\nAllow: /\nSitemap: '+site+'/sitemap.xml','text/plain');
 if(raw!=='/'&&!/^\/(q|c|e|evidence|sitemap\.xml)(\/|$)/.test(raw)&&env.ASSETS)return env.ASSETS.fetch(req);
 let d=seed;try{d=(await stored(env.DB,seed)).data}catch{}
 let path;try{path=raw.split('/').map(p=>encodeURIComponent(decodeURIComponent(p))).join('/').replace(/\/?$/,'/')}catch{}
 const entries=indexList(d);
 if(raw==='/sitemap.xml')return send('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+entries.map(([p])=>'<url><loc>'+esc(site+p)+'</loc></url>').join('')+'</urlset>','application/xml');
 const entry=entries.find(([p])=>p===path);
 if(!entry)return send('<!doctype html><html lang="ko"><meta charset="utf-8"><title>달을 걸다</title><p>이 주소는 이번 주 기록에 없어요.</p><a href="/">첫 화면으로</a></html>','text/html',404,'no-store');
 return send(documentFor(d,entry,site))
}};



