// The user chooses the recognition method before any microphone access.
let worker,prepared=false,pending;
export const loaded=()=>prepared;
export function unload(){
 prepared=false;
 worker?.terminate();worker=null;
 pending?.fail(new Error('중지했습니다.'));
}
function ask(payload,onProgress,timeout){
 return new Promise((resolve,reject)=>{
  if(pending||!worker)return reject(new Error('잠시 뒤 다시 시도해 주세요.'));
  const end=()=>{clearTimeout(timer);pending=null};
  const fail=e=>{end();reject(e)};
  const timer=setTimeout(()=>{fail(new Error('인식 시간이 길어졌어요. 연결을 확인하고 다시 시도해 주세요.'));unload()},timeout);
  pending={fail};
  worker.onmessage=({data})=>{
   if(data.progress!==undefined){onProgress?.(data.progress);return}
   if(data.error){fail(new Error(data.error==='init'?'모델을 열지 못했어요. 최신 브라우저에서 다시 시도해 주세요.':'음성을 분석하지 못했어요. 다시 읽어 주세요.'));unload();return}
   end();resolve(data);
  };
  worker.onerror=e=>{e.preventDefault();fail(new Error('음성 인식기를 열 수 없어요. 최신 브라우저로 다시 시도해 주세요.'));unload()};
  worker.postMessage(payload,payload.samples?[payload.samples.buffer]:[]);
 });
}
export async function prepare(onProgress){
 if(prepared)return;
 if(!window.Worker||!window.WebAssembly)throw new Error('이 기기는 자체 음성 인식을 지원하지 않습니다.');
 worker=new Worker('/ko-v1/listen.js',{type:'module'});
 await ask({type:'init'},onProgress,180000);
 prepared=true;
}
export async function listen(blob,lines){
 if(!blob||blob.size>6000000)throw new Error('6MB 이하의 짧은 음성 파일을 선택해 주세요.');
 const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext;
 if(!Offline)throw new Error('녹음을 재생할 수 없는 브라우저예요.');
 let data;
 try{data=await new Offline(1,16000,16000).decodeAudioData(await blob.arrayBuffer())}
 catch{throw new Error('녹음 형식을 읽지 못했어요. 이 브라우저에서 재생되는 음성인지 확인해 주세요.')}
 if(data.duration<.6||data.duration>31)throw new Error('1초에서 30초 사이로 녹음해 주세요.');
 const samples=data.getChannelData(0).slice();
 let peak=0,count=0;
 for(const s of samples){peak=Math.max(peak,Math.abs(s));if(Math.abs(s)>.003)count++}
 if(peak<.008||count<400)throw new Error('목소리가 너무 작아요. 마이크에 가까이 대고 다시 읽어 주세요.');
 const words=[...new Set(lines.flatMap(w=>w.split(/[^가-힣]+/)).filter(Boolean))].sort();
 const {text}=await ask({type:'listen',samples,words},null,60000);
 return {text,ms:Math.ceil(data.duration*100)*10};
}
export const instantAvailable=()=>!!(window.SpeechRecognition||window.webkitSpeechRecognition);
export function instant(){
 const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
 const sr=new Speech();sr.lang='ko-KR';sr.continuous=true;sr.interimResults=false;sr.maxAlternatives=1;
 let stopping=false,closed=false,finished=false,started=false,value='',yes,no,ok,bad,timeout;
 const ready=new Promise((y,n)=>{yes=y;no=n}),done=new Promise((y,n)=>{ok=y;bad=n});
 done.catch(()=>{});
 const failed=message=>{
  if(closed||finished)return;
  clearTimeout(timeout);finished=true;
  const err=new Error(message);no(err);bad(err);
  try{sr.abort()}catch{}
 };
 sr.onstart=()=>{if(!closed&&!finished){started=true;clearTimeout(timeout);yes()}};
 sr.onerror=e=>failed(({'not-allowed':'마이크 권한이 필요해요. 브라우저의 사이트 설정을 확인해 주세요.',network:'브라우저 음성 서비스가 연결되지 않았어요. 이 기기에서 인식해 보세요.','no-speech':'목소리가 들리지 않았어요. 다시 시도해 주세요.','audio-capture':'마이크를 사용할 수 없어요. 다른 앱의 녹음을 멈춰 주세요.'})[e.error]||'브라우저 인식이 중단됐어요. 기기 내 인식을 사용해 보세요.');
 sr.onresult=e=>{
  value=Array.from(e.results).filter(r=>r.isFinal).map(r=>r[0].transcript).join(' ');
 };
 sr.onend=()=>{
  if(closed||finished)return;
  if(!started||!stopping){failed('끝까지 듣기 전에 인식이 멈췄어요. 기기 내 인식으로 다시 도전해 주세요.');return}
  clearTimeout(timeout);finished=true;ok(value);
 };
 timeout=setTimeout(()=>failed('마이크 준비 시간이 지났어요. 권한을 확인해 주세요.'),30000);
 try{sr.start()}catch{failed('이 브라우저에서 빠른 인식을 시작할 수 없어요.')}
 return {ready,done,stop(){
  if(finished||closed)return done;
  stopping=true;timeout=setTimeout(()=>failed('받아쓰기가 늦어지고 있어요. 다시 읽어 주세요.'),9000);
  try{sr.stop()}catch{failed('음성을 확인하지 못했어요. 다시 시도해 주세요.')}
  return done;
 },close(){
  if(!finished)failed('인식을 취소했어요.');
  closed=true;clearTimeout(timeout);
 }};
}

