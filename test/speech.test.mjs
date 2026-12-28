import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync,existsSync } from 'node:fs';
import { join } from 'node:path';
import { engine,fbank } from '../speech.mjs';
import { judge } from '../judge.mjs';
import data from '../edition.json' with {type:'json'};
import {instant} from '../listen.mjs';

test('silence produces finite log-mel features',()=>{
 const a=fbank(new Float32Array(16000));
 assert.equal(a.length,8000);assert(a.every(v=>Number.isFinite(v)&&v===a[0]));
});

test('browser stop includes the final result emitted after stop',async()=>{
 let session;
 class TestSpeech{
  constructor(){session=this}
  start(){queueMicrotask(()=>this.onstart())}
  stop(){queueMicrotask(()=>{this.onresult({results:['첫 줄','둘째 줄'].map(transcript=>Object.assign([{transcript}],{isFinal:true}))});this.onend()})}
  abort(){}
 }
 globalThis.window={SpeechRecognition:TestSpeech};
 try{
  const s=instant();await s.ready;assert.equal(session.lang,'ko-KR');
  assert.equal(await s.stop(),'첫 줄 둘째 줄');s.close();
  const interrupted=instant();await interrupted.ready;session.onend();
  await assert.rejects(interrupted.done,/멈췄/);
 }finally{delete globalThis.window}
});

const dir=process.env.SPEECH_WAV_DIR;
if(dir&&existsSync(join(dir,'correct.wav'))){
 test('real Korean neural model distinguishes substitutions, omissions and repetition',async()=>{
  const ort=await import('onnxruntime-web/wasm');
  ort.env.wasm.numThreads=1;
  const load=n=>readFileSync(new URL('../dist/client/ko-v1/'+n,import.meta.url));
  const asr=await engine(ort,k=>k==='tokens'?load('tokens0.bin').toString('utf8'):k==='encoder'?Buffer.concat([0,1,2,3].map(i=>load(k+i+'.bin'))):load(k+'0.bin'));
  const lines=data.items[0].lines,words=[...new Set(lines.flatMap(w=>w.split(/[^가-힣]+/)).filter(Boolean))].sort();
  for(const [name,at] of [['correct',0],['incorrect',4],['omit-0',2],['repeat-0',3],['replace-0',2],['noise-0',-1]]){
   const wav=readFileSync(join(dir,name+'.wav'));
   assert.equal(wav.readUInt32LE(24),16000);
   const start=wav.indexOf('data')+8;
   const samples=Float32Array.from(new Int16Array(wav.buffer,wav.byteOffset+start,(wav.length-start)/2),a=>a/32768);
   const report=judge(lines,await asr(samples,words,4));
   assert.equal(report.similarity<.25?-1:report.stumble,at,name);
   if(name==='incorrect')assert.equal(report.rows[3].errors[0].heard,'족발');
  }
  assert.equal((await asr(new Float32Array(32000),words,4)).replace(/[^가-힣]/g,''),'');
 });
}

