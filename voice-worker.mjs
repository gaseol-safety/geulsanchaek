import * as ort from './ort.js';
import {engine} from './speech.js';
ort.env.wasm.numThreads=1;
ort.env.wasm.proxy=false;
ort.env.wasm.wasmPaths={mjs:new URL('./runtime.js',import.meta.url).href,wasm:new URL('./runtime.wasm',import.meta.url).href};
const cacheName='anssipgo-korean-v1';
const lengths={tokens:60246,decoder:2844692,encoder:70784728,joiner:2581421,runtime:11210254};
let count=0,recognize;
async function part(file,n){
 const url=new URL(file,import.meta.url).href;
 let cache,old;
 try{cache=await caches.open(cacheName);old=await cache.match(url)}catch{}
 if(old){
  const b=new Uint8Array(await old.arrayBuffer());
  if(b.length===n){count+=n;update();return b}
 }
 const response=await fetch(url,{signal:AbortSignal.timeout(100000)});
 if(!response.ok)throw Error('연결을 확인하고 다시 시도해 주세요.');
 const data=new Uint8Array(n),reader=response.body.getReader();
 let at=0;
 while(true){
  const chunk=await reader.read();if(chunk.done)break;
  data.set(chunk.value,at);at+=chunk.value.byteLength;count+=chunk.value.byteLength;update();
 }
 if(at!==n)throw Error('모델을 모두 받지 못했어요.');
 try{await cache?.put(url,new Response(data))}catch{}
 return data;
}
let last=-1;
function update(){
 const pct=Math.min(99,Math.floor(count/Object.values(lengths).reduce((a,b)=>a+b,0)*100));
 if(pct!==last){last=pct;postMessage({progress:pct})}
}
async function load(k){
 if(k==='encoder'){
  const size=lengths.encoder/4,b=new Uint8Array(lengths.encoder);
  for(let i=0;i<4;i+=2)await Promise.all([i,i+1].map(async j=>b.set(await part('encoder'+j+'.bin',size),j*size)));
  return b;
 }
 const data=await part(k+'0.bin',lengths[k]);
 return k==='tokens'?new TextDecoder().decode(data):data;
}
self.onmessage=async ({data})=>{
 try{
  if(data.type==='init'){
   ort.env.wasm.wasmBinary=(await part('runtime.wasm',lengths.runtime)).buffer;
   recognize=await engine(ort,load);postMessage({ready:true});return;
  }
  if(data.type==='listen'){
   const text=await recognize(data.samples,data.words,4);
   postMessage({text});
  }
 }catch(error){postMessage({error:data.type,reason:String(error.message||'').slice(0,170)})}
};
