// Package a fixed, reproducible Korean acoustic model at build time.
// No end user's audio or network requests go to any model distributor.
import {readFileSync,writeFileSync,existsSync,mkdirSync,copyFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {dirname,join} from 'node:path';
const require=createRequire(import.meta.url);
const runtime=dirname(require.resolve('onnxruntime-web/wasm'));
const out='dist/client/ko-v1/';
mkdirSync(out,{recursive:true});
const base='https://huggingface.co/k2-fsa/sherpa-onnx-zipformer-korean-2024-06-24/resolve/4eecf29bd7799383116985ee57ec79239dbab8b4/';
const files={
 tokens:'016bdf0965029263b7ad01b742366ee542ef0bef38261510e8176ff6f2e9e668',
 decoder:'2cc8c04ea080a657c18ebc59702e6b049cef08163eba5d68ac5bf707925cb0fb',
 joiner:'eb654db1ea2cc9d63474855f65958b6059084692a9f2eb4f3812aceb1e416a20',
 encoder:'8b196d723421a0513c98ec25da2c43420c029e817f5e4a90b29ff80291c0af2b'
};
const local=process.env.KOREAN_MODEL_DIR;
const hash=b=>createHash('sha256').update(b).digest('hex');
async function download(url){
 const r=await fetch(url,{signal:AbortSignal.timeout(180000)});
 if(!r.ok)throw Error('Download failed '+r.status);
 return Buffer.from(await r.arrayBuffer());
}
for(const [k,expected] of Object.entries(files)){
 const name=k==='tokens'?'tokens.txt':k+'-epoch-99-avg-1.int8.onnx';
 const parts=k==='encoder'?4:1;
 const targets=Array.from({length:parts},(_,i)=>out+k+i+'.bin');
 if(targets.every(p=>existsSync(p))&&hash(Buffer.concat(targets.map(p=>readFileSync(p))))===expected)continue;
 const file=local?readFileSync(join(local,name)):await download(base+name);
 if(hash(file)!==expected)throw Error('Model verification failed '+name);
 const len=Math.ceil(file.length/parts);
 targets.forEach((p,i)=>writeFileSync(p,file.subarray(len*i,len*(i+1))));
}
copyFileSync(join(runtime,'ort.wasm.min.mjs'),out+'ort.js');
copyFileSync(join(runtime,'ort-wasm-simd-threaded.mjs'),out+'runtime.js');
copyFileSync(join(runtime,'ort-wasm-simd-threaded.wasm'),out+'runtime.wasm');
const license=out+'licenses.txt';
if(!existsSync(license)){
 const sources=['https://www.apache.org/licenses/LICENSE-2.0.txt','https://raw.githubusercontent.com/microsoft/onnxruntime/v1.22.0/LICENSE','https://raw.githubusercontent.com/microsoft/onnxruntime/v1.22.0/ThirdPartyNotices.txt'];
 const texts=await Promise.all(sources.map(async(u,i)=>local&&existsSync(join(local,i+'.txt'))?readFileSync(join(local,i+'.txt')):download(u)));
 writeFileSync(license,['Korean Zipformer (2024-06-24) · k2-fsa / johnBamma · Apache 2.0',base,'The quantized encoder file is split into four chunks. Model parameters are unchanged.',texts[0],'ONNX Runtime Web 1.22.0',texts[1],texts[2]].join('\n\n'));
}
copyFileSync('speech.mjs',out+'speech.js');
copyFileSync('voice-worker.mjs',out+'listen.js');

