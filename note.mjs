// Each drawing is a tiny postcard, 48 × 24 pixels, with two bits per pixel.
export const W=48,H=24,colors=['#fff1c7','#241732','#ef4154','#078675'];
export function pack(p){
 if(p.length!==W*H||p.some(i=>![0,1,2,3].includes(i)))throw Error('Bad picture');
 let bytes='';
 for(let i=0;i<p.length;i+=4)bytes+=String.fromCharCode(p[i]*64+p[i+1]*16+p[i+2]*4+p[i+3]);
 return btoa(bytes).replaceAll('+','-').replaceAll('/','_')
}
export function unpack(t){
 if(!/^[A-Za-z0-9_-]{384}$/.test(t))throw Error('Bad picture');
 return Uint8Array.from([...atob(t.replaceAll('-','+').replaceAll('_','/'))].flatMap(c=>[6,4,2,0].map(j=>(c.charCodeAt(0)>>j)&3)))
}
export function inkedAnswers(d,answers,marked){
 // A sticker is lifted only if a correctly identified order separates it from the friend.
 return d.models.map((_,m)=>marked.some(i=>d.questions[i].picks[m]!==answers[i]))
}
export const free=()=>new Uint8Array(W*H);
export function heart(){
 const map=['001111000111100','012222101222210','12..22212222221','1.2222222222221','1.2222222222221','122222222222221','012222222222210','001222222222100','000122222221000','000012222210000','000001222100000','000000121000000','000000010000000'];
 let p=free();
 map.forEach((r,y)=>[...r].forEach((a,x)=>p[(y+5)*W+x+16]=+a||0));
 for(const [x,y] of [[6,13],[11,6],[36,16],[40,8]]){
  for(let j=-2;j<=2;j++){p[(y+j)*W+x]=3;p[y*W+x+j]=3}
 }
 return p
}
