import {existsSync,readFileSync as read,writeFileSync as write,copyFileSync as copy,mkdirSync,renameSync,rmSync} from 'node:fs';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {refresh} from './refresh.mjs';
import {esc,fmt,enc,home,icon,cleaned,statusText} from './view.mjs';
const {GlobalFonts,createCanvas,loadImage}=createRequire(import.meta.url)('@napi-rs/canvas');
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const site=(process.env.SITE_URL||(process.env.VERCEL_PROJECT_PRODUCTION_URL?'https://'+process.env.VERCEL_PROJECT_PRODUCTION_URL:'https://geulsanchaek.jssush728.chatgpt.site')).replace(/\/+$/,'');
if(!/^https?:\/\/[A-Za-z0-9.:-]+$/.test(site))throw new Error('Invalid SITE_URL');
let alert='';
if(process.env.GENRANK_API_KEY){
 try{await refresh()}catch(e){if(!existsSync('edition.json'))throw e;alert='최신 응답을 받지 못해 이전 측정 자료를 사용해요.'}
}
const d=JSON.parse(read(existsSync('edition.json')?'edition.json':'practice.json'));
if(d.kind!=='api')alert='연습판 · 2026.12.27 공개 자료에서 고른 간판 24개로 체험 중이에요. API 실측 연동 전입니다.';
const base='dist.next';
if(existsSync(base))rmSync(base,{recursive:true});
mkdirSync(base+'/share',{recursive:true});
for(const item of ['icon.svg','street.svg','style.css','jua.woff2','Jua-LICENSE.txt'])copy(item,base+'/'+item);
if(existsSync('demo.mp4'))copy('demo.mp4',base+'/demo.mp4');
const js=['engine.mjs','view.mjs','card.mjs','client.mjs'].map(s=>read(s,'utf8').replace(/^import .*$/gm,'').replace(/^export /gm,'')).join('\n');
write(base+'/app.js',"'use strict';\n"+js); new Function(js);
const art=read('street.svg','utf8');
GlobalFonts.registerFromPath(resolve('jua.woff2'),'Jua');
const dog=await loadImage(Buffer.from(art));
function draw(title,desc,slug){
 const canvas=createCanvas(1200,630),c=canvas.getContext('2d');
 c.fillStyle='#fff9eb';c.fillRect(0,0,1200,630);
 c.fillStyle='#ffca3b';c.fillRect(64,95,205,24);
 c.fillStyle='#252820';c.font='54px Jua';c.fillText('글자산책',64,105);
 c.drawImage(dog,540,119,628,380);
 c.font='81px Jua';c.fillText(title,60,280,520);
 c.fillStyle='#206649';c.fillText(desc,60,380,516);
 c.fillStyle='#252820';c.font='31px Jua';c.fillText('간판에서 자음과 모음을 모아 이름 엽서를 만들어요.',64,510,910);
 c.font='24px Jua';c.fillText('출처: GenRank.com  /  '+statusText(d).replaceAll('·','/'),64,570);
 write(base+'/share/'+slug+'.png',canvas.toBuffer('image/png'));
}
function asset(s){return 'data:image/svg+xml;base64,'+read(s).toString('base64')}
const json=x=>JSON.stringify(x).replaceAll('<','\\u003c');
const pages=[];
function page(path,ctx,title,desc,hero,second,offline=false){
 const slug='g'+pages.length;
 const share='/share/'+slug+'.png';
 const url=site+path;
 const logo=offline?asset('icon.svg'):'/icon.svg', img=offline?asset('street.svg'):'/street.svg';
 const style=offline?'<style>'+read('style.css','utf8').replace('jua.woff2','data:font/woff2;base64,'+read('jua.woff2').toString('base64'))+'</style>':'<link rel="preload" href="/jua.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/style.css">';
 const main=home(d,ctx,offline).replace('src="street.svg"','src="'+img+'"');
 const html=`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${url}">
 <meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:type" content="website"><meta property="og:locale" content="ko_KR"><meta property="og:url" content="${url}"><meta property="og:image" content="${site+share}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
 <meta name="theme-color" content="#fff9eb"><link rel="icon" href="${logo}">${style}</head>
 <body><div class="wrap"><nav aria-label="주 메뉴"><button class="brand" data-action="home"><img alt="" src="${logo}">글자산책</button><div>
 <button class="nav" data-action="help">${icon('book')}산책 방법</button><button class="nav box" data-action="archive">${icon('mail')}내 엽서함<small hidden id="count"></small></button></div></nav>
 <aside id="status" role="status">${alert}</aside>
 <main tabindex="-1">${main}</main>
 <footer><div><strong>출처: <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noreferrer">GenRank.com</a></strong> · <span id="footweek">${statusText(d)}</span></div>
 <span>이름과 사진은 내 기기에서만 사용해요.</span>${!offline&&existsSync('demo.mp4')?'<a href="/demo.mp4">시연 영상</a>':''}</footer></div>
 <dialog aria-labelledby="dt"></dialog><div class="toast" role="status"></div>
 <script type="application/json" id="edition">${json({data:d,ctx,static:process.env.STATIC_SITE==='1',...(offline?{art:img}:{})})}</script>
 ${offline?'<script type="module">'+js+'</script>':'<script type="module" src="/app.js"></script>'}</body></html>`;
 if(offline){write(process.env.OFFLINE_PATH,html);return}
 const dir=base+decodeURIComponent(path);
 if(!resolve(dir).startsWith(resolve(base)))throw Error('path');
 mkdirSync(dir,{recursive:true});write(dir+'index.html',html);draw(hero,second,slug);pages.push(url);
}
const args=['/',{},'글자산책 | 간판에서 내 이름 찾기','아이와 산책하며 이번 주 AI 추천 가게의 간판에서 이름을 찾아요. 사진과 도장으로 우리만의 한글 엽서를 만들어 보세요.','간판에서','내 이름 찾기'];
page(...args);
if(process.env.OFFLINE_PATH)page(...args,true);
for(const b of cleaned(d.brands)){
 if(/[\\/<>:"|?*]/.test(b.slug)||/^\.+$/.test(b.slug))continue;
 page('/b/'+enc(b.slug)+'/',{brand:b.slug},b.name+' 간판 한글 놀이 | 글자산책',b.name+'에서 찾을 수 있는 자모로 이름 엽서를 만들어요. GenRank.com '+fmt(d.week)+' 주의 추천 이름으로 고른 한글 산책입니다.',b.name,'무슨 글자가 숨었지?')
}
for(const c of d.categories)page('/c/'+enc(c.key)+'/',{mode:c.key},c.name+' 간판 산책 | 글자산책',c.name+'의 한글 이름 안에서 아이와 모을 자음과 모음을 찾아요. 최소 몇 가지 간판이면 될까요?',c.name,'간판에서 이름 찾기');
for(const q of d.questions||[])page('/q/'+enc(q.slug)+'/',{mode:q.slug},q.text+' | 글자산책',q.text+' 질문에 나온 한글 가게를 골라 이름 엽서를 만드세요. '+q.answers+'개 응답과 업종 순위를 함께 봅니다.',q.label+' 간판에서','내 이름 찾기');
write(base+'/sitemap.xml','<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+pages.map(u=>'<url><loc>'+esc(u)+'</loc></url>').join('')+'</urlset>');
write(base+'/robots.txt','User-agent: *\nAllow: /\nSitemap: '+site+'/sitemap.xml\n');
if(existsSync('dist'))rmSync('dist',{recursive:true});
renameSync(base,'dist');
console.log(d.kind,d.week,'pages',pages.length,'brands',d.brands.length,'questions',d.questions?.length,'site',site);
