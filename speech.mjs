// Offline Korean ASR. Audio stays in the browser. Input is 16 kHz mono float PCM.
// 25 ms Povey window, 10 ms frame shift, 80 log Mel bins, Kaldi-style edge reflection.
const mel=f=>1127*Math.log1p(f/700);
const window400=Float64Array.from({length:400},(_,i)=>Math.pow(.5-.5*Math.cos(2*Math.PI*i/399),.85));
const filters=Array.from({length:80},(_,b)=>{
 const mid=mel(20)+(mel(8000)-mel(20))*(b+1)/81, width=(mel(8000)-mel(20))/81;
 const weights=[];for(let k=0;k<256;k++){const w=1-Math.abs(mel(k*16000/512)-mid)/width;if(w>0)weights.push([k,w])}return weights;
});
const sw=Float64Array.from({length:256},(_,i)=>Math.sin(-2*Math.PI*i/512));
const cw=Float64Array.from(sw,(_,i)=>Math.cos(2*Math.PI*i/512));
const br=Int16Array.from({length:512},(_,i)=>parseInt(i.toString(2).padStart(9,'0').split('').reverse().join(''),2));
export function fbank(samples){
 const n=Math.floor((samples.length+80)/160), features=new Float32Array(80*n);
 const a=new Float64Array(512),b=new Float64Array(512),raw=new Float64Array(400);
 for(let frame=0;frame<n;frame++){
  a.fill(0);b.fill(0);
  let avg=0;
  for(let i=0;i<400;i++){
   let k=frame*160+i-120;if(k<0)k=-k-1;if(k>=samples.length)k=2*samples.length-1-k;
   avg+=raw[i]=samples[k]||0;
  }
  avg/=400;
  for(let i=0;i<400;i++)a[br[i]]=((raw[i]-avg)-.97*(raw[i?i-1:0]-avg))*window400[i];
  for(let span=2;span<=512;span*=2){
   const h=span/2;
   for(let p=0;p<512;p+=span)for(let j=0;j<h;j++){
    const k=p+j,q=k+h,ang=j*512/span,cos=cw[ang],sin=sw[ang];
    const r=a[q]*cos-b[q]*sin,im=b[q]*cos+a[q]*sin;
    a[q]=a[k]-r;b[q]=b[k]-im;a[k]+=r;b[k]+=im;
   }
  }
  for(let k=0;k<256;k++)a[k]=a[k]*a[k]+b[k]*b[k];
  for(let j=0;j<80;j++){
   let e=0;for(const [k,w] of filters[j])e+=a[k]*w;
   features[frame*80+j]=Math.log(Math.max(1.192092896e-7,e));
  }
 }
 return features;
}
export async function engine(ort, load){
 const options={executionProviders:['wasm'],graphOptimizationLevel:'all'};
 const vocab=(await load('tokens')).trim().split(/\r?\n/).map(l=>l.split(' ')[0]);
 const sessions={};
 for(const name of ['decoder','joiner','encoder'])sessions[name]=await ort.InferenceSession.create(await load(name),options);
 const fl=(data,shape)=>new ort.Tensor('float32',data,shape),int=(data,shape)=>new ort.Tensor('int64',BigInt64Array.from(data,BigInt),shape);
 return async (samples,words=[],boost=0,verbose=false)=>{
  if(samples.length<4000||samples.length>16_000*31)return '';
  const x=fbank(samples),t=x.length/80;
  const enc=await sessions.encoder.run({x:fl(x,[1,t,80]),x_lens:int([t],[1])});
  const frames=Number(enc.encoder_out_lens.data[0]);
  // A small order-independent menu vocabulary nudges e.g. '족발' vs '좁 빨'.
  // No forced alignment or answer order. Competing continuations stay available.
  const lex=new Set(words.flatMap(w=>w.split(/[^가-힣]+/)).filter(Boolean));
  const chars=new Set([...lex].join('')), prefix=new Set(), pieces=new Set();
  for(const w of lex) for(let k=1;k<=w.length;k++){
   prefix.add(w.slice(0,k));
   for(let i=0;i<k;i++)pieces.add(w.slice(i,k));
  }
  // Calibrated at boost=4. Word frequency, order and line position are unused.
  const head=.75,middle=1,continuation=1.5,end=.5,loose=.18,cut=18,prune=10,bw=7;
  const rare=1.1,floor=8,penalty=boost>0&&lex.size?1:0,ceiling=4,split=.5;
  const transition=new Map();
  function advance(tail,token){
   const id=tail+' '+token;
   let r=transition.get(id);if(r)return r;
   let score=0,added=0;
   for(const ch of token){
    const old=tail;
    if(lex.has(tail)&&!prefix.has(tail+ch)){
     // A piece which spills past a completed word still competes, unboosted.
     if(added) return {tail:'',bonus:0};
     tail='';
    }
    tail+=ch;
    while(tail&&!pieces.has(tail))tail=tail.slice(1);
    if(!tail) continue;
    const weight=(prefix.has(tail)?(tail.length===1?head:continuation):tail.length===1?loose:middle)+(lex.has(tail)?end:0);
    score+=weight;
    if(!lex.has(old)&&prefix.has(old)&&!tail.startsWith(old))score-=split;
    added++;
   }
   r={tail,bonus:boost*score/(token.length||1)};transition.set(id,r);return r;
  }
  const bare=vocab.map(s=>s.replaceAll('▁',''));
  const flags=bare.map(s=>!!s&&chars.has(s[0]));
  let hypotheses=[{ids:[0,0],state:null,path:'',tail:'',score:0}];
  for(let i=0;i<frames;i++){
   const pending=hypotheses.filter(h=>!h.state);
   if(pending.length){
    const states=(await sessions.decoder.run({y:int(pending.flatMap(h=>h.ids),[pending.length,2])})).decoder_out.data;
    pending.forEach((h,j)=>h.state=states.subarray(j*512,(j+1)*512));
   }
   const n=hypotheses.length, rows=new Float32Array(n*512), states=new Float32Array(n*512);
   for(let j=0;j<n;j++){
    rows.set(enc.encoder_out.data.subarray(i*512,(i+1)*512),j*512);states.set(hypotheses[j].state,j*512);
   }
   const logits=(await sessions.joiner.run({encoder_out:fl(rows,[n,512]),decoder_out:fl(states,[n,512])})).logit.data;
   const candidates=[];
   for(let j=0;j<n;j++){
    const h=hypotheses[j],v=logits.subarray(j*5000,(j+1)*5000);
    let max=-Infinity,mass=0;
    for(let k=0;k<v.length;k++)if(v[k]>max)max=v[k];
    for(let k=0;k<v.length;k++)if(v[k]>max-15)mass+=Math.exp(v[k]-max);
    const prev=h.score-max-Math.log(mass);
    candidates.push({...h,score:prev+v[0]});
    const cutoff=max-cut;
    // Attenuate lexical bias when the neural network predicts a blank frame.
    const active=Math.min(1, Math.max(0, ((mass-Math.exp(v[0]-max)) / mass)*floor));
    for(let k=3;k<v.length;k++){
     if(v[k]<cutoff||(!flags[k]&&v[k]<max-5))continue;
     const {tail,bonus}=advance(h.tail,bare[k]);
     // High token IDs are often rare Korean syllables in this vocabulary.
     // Immediate repeats are allowed but do not earn a second vocabulary bonus.
     let bias=bonus*(1+rare*k/5000);
     if(lex.has(h.tail)&&h.tail===tail&&h.tail===bare[k])bias=0;
     const lifted=Math.min(bias,Math.max(0,max-v[k]+ceiling))*active;
     const score=prev+v[k]+lifted-(bare[k]?penalty:0);
     if(score<h.score-prune)continue;
     candidates.push({ids:[h.ids[1],k],state:null,path:h.path+vocab[k],tail,score});
    }
   }
   candidates.sort((a,b)=>b.score-a.score);
   const seen=new Map();hypotheses=[];
   for(const h of candidates){
    const key=h.path.replaceAll('▁','')+(h.path.endsWith('▁')?' ':'');
    if(seen.has(key))continue;
    seen.set(key,h);hypotheses.push(h);
    if(hypotheses.length===bw)break;
   }
  }
  if(verbose)console.log(hypotheses.map(h=>[h.path,h.score.toFixed(2)]));
  return hypotheses[0].path.replaceAll('▁',' ').trim();
 };
}

