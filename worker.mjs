import {stored,archive,readWeekly} from './weekly.mjs';
import {esc,indexList,bar,landing,facts,footer,btn,fmt} from './view.mjs';
import seed from './edition.json' with {type:'json'};
export const base='https://neoji.jssush728.chatgpt.site';
export const pic=path=>'/og/'+(path==='/'?'home':path.slice(1,-1).replaceAll('/','-'))+'.jpg';
export const safe=value=>JSON.stringify(value).replaceAll('<','\\u003c');
export function documentFor(d,[route,title,desc],site=base){
 const start=['/','/play/','/daily/'].includes(route);
 const canonical=site+route, image=site+(indexList(seed).some(r=>r[0]===route)?pic(route):pic('/'));
 return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${esc(title)}</title>
 <meta name="description" content="${esc(desc)}"><meta name="theme-color" content="#f6f3eb">
 <link rel="canonical" href="${canonical}"><meta property="og:url" content="${canonical}"><meta property="og:title" content="${esc(title)}"><meta property="og:type" content="website"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${image}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:locale" content="ko_KR"><meta name="twitter:card" content="summary_large_image">
 <link href="/art/mark.svg" rel="icon"><link rel="preload" as="font" type="font/woff2" crossorigin href="/art/head.woff2"><link rel="stylesheet" href="/style.css"></head>
 <body class="${start?'home':'sheet'}">${bar()}<main tabindex="-1">${start?landing(d):'<div class="paper"><h1>'+esc(title.split(' | ')[0])+'</h1>'+btn('make','내 편지 그리기','primary')+facts(d,route,true)+'<a href="/">너지? 첫 화면</a></div>'}</main>
 <footer>${footer(d)}</footer>
 <dialog id="popup" aria-label="편지 안내"><div id="tools">${btn('close','닫기  ×','dismiss')}</div><div id="inside"></div></dialog><div id="toast" role="status"></div>
 <noscript>추리 게임은 자바스크립트를 켜면 할 수 있습니다. <a href="/q/${encodeURIComponent(d.questions[0].slug)}/">AI별 대표 답 보기</a></noscript>
 <script type="application/json" id="seed">${safe(d)}</script><script defer src="/app.js"></script></body></html>`
}
export default {async fetch(req,env={}){
 const url=new URL(req.url), raw=url.pathname;
 const site=['localhost','127.0.0.1'].includes(url.hostname)?url.origin:base;
 if(!['GET','HEAD'].includes(req.method))return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
 const send=(body,type='text/html',status=200,cache='public, max-age=60')=>new Response(req.method==='HEAD'?null:body,{status,headers:{'content-type':type+'; charset=UTF-8','cache-control':cache,'x-content-type-options':'nosniff','referrer-policy':'no-referrer','permissions-policy':'microphone=(),geolocation=(),camera=()','content-security-policy':"default-src 'self'; connect-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; script-src 'self'; object-src 'none'; base-uri 'none'" }});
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
 if(raw!=='/'&&!/^\/(q|c|b|daily|play|sitemap\.xml)(\/|$)/.test(raw)&&env.ASSETS)return env.ASSETS.fetch(req);
 let d=seed;try{d=(await stored(env.DB,seed)).data}catch{}
 let path;try{path=raw.split('/').map(p=>encodeURIComponent(decodeURIComponent(p))).join('/').replace(/\/?$/,'/')}catch{}
 const entries=indexList(d);
 if(raw==='/sitemap.xml')return send('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+entries.map(([p])=>'<url><loc>'+esc(site+p)+'</loc></url>').join('')+'</urlset>','application/xml');
 const entry=entries.find(([p])=>p===path);
 if(!entry)return send('<!doctype html><html lang="ko"><meta charset="utf-8"><title>너지?</title><p>이 주소는 이번 주 기록에 없어요.</p><a href="/">첫 화면으로</a></html>','text/html',404,'no-store');
 return send(documentFor(d,entry,site))
}};

