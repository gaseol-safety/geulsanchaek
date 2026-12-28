import {unpack,pack} from './note.mjs';
export const palette=['#fbf5e8','#202f33','#a33126','#185e56'];
const cap=500;
export const blank=()=>({lines:[],text:'',tint:1});
export const size=p=>p.lines.reduce((t,l)=>t+1+l.xy.length/2,0);
export const any=p=>p.text.trim().length||p.lines.some(l=>l.ink!==0);
export function encode(p){
 if(p.old)return pack(p.old);
 const t=new TextEncoder().encode(p.text);
 if(size(p)>cap||p.text.length>24||t.length>96)throw Error('letter size')
 const a=[p.tint,t.length,...t];
 for(const l of p.lines)a.push(255,l.ink,...l.xy)
 return 'v2.'+btoa(String.fromCharCode(...a)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
}
export function readInk(str){
 if(!str.startsWith('v2.'))return {...blank(),old:unpack(str)}
 if(!/^v2\.[a-zA-Z0-9_-]{3,1480}$/.test(str))throw Error('bad letter')
 const a=Uint8Array.from(atob(str.slice(3).replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))
 const p=blank(),n=a[1]
 if(a[0]<1||a[0]>3||n>96||a.length<2+n||(a.length-2-n)%2)throw Error('bad ink')
 p.tint=a[0];p.text=new TextDecoder('utf-8',{fatal:true}).decode(a.slice(2,2+n))
 if(p.text.length>24||/[\r\n\x00-\x1f]/.test(p.text))throw Error('bad message')
 for(let i=2+n;i<a.length;i+=2){
   if(a[i]===255&&a[i+1]<=3)p.lines.push({ink:a[i+1],xy:[]})
   else if(!p.lines.length||a[i]===255||a[i+1]>127)throw Error('bad mark')
   else p.lines.at(-1).xy.push(a[i],a[i+1])
 }
 if(size(p)>cap||p.lines.some(l=>!l.xy.length)||!any(p))throw Error('missing content')
 return p
}
function stroke(c,line){
 const {ink,xy:p}=line,x=i=>p[2*i]*4,y=i=>p[2*i+1]*4,n=p.length/2;
 c.strokeStyle=palette[ink];c.lineCap='round';c.lineJoin='round';c.lineWidth=ink===0?34:5.6;
 c.beginPath();c.moveTo(x(0),y(0));
 for(let i=1;i<n-1;i++)c.quadraticCurveTo(x(i),y(i),(x(i)+x(i+1))/2,(y(i)+y(i+1))/2)
 c.lineTo(x(n-1)+.01,y(n-1)+.01);c.stroke()
}
export function illustrate(cv,p){
 const c=cv.getContext('2d'); c.save();c.scale(cv.width/1016,cv.height/508)
 c.fillStyle=palette[0];c.fillRect(0,0,1016,508)
 if(p.old){
  const pix=['#fff1c7','#241732','#ef4154','#078675']
  p.old.forEach((v,i)=>{c.fillStyle=pix[v];c.fillRect((i%48)*1016/48,Math.floor(i/48)*508/24,22,22)})
 }else{
  if(p.text){
   const a=Array.from(p.text.trim()),f=a.length>13?66:Math.min(106,Math.round(880/Math.max(1,a.length)))
   c.fillStyle=palette[p.tint];c.font='600 '+f+'px Letter, Batang, serif';c.textAlign='center';c.textBaseline='middle';
   const m=a.length>13?Math.ceil(a.length/2):a.length
   const lines=[a.slice(0,m).join(''),a.slice(m).join('')].filter(Boolean)
   lines.forEach((s,i)=>c.fillText(s,508,252+(i-(lines.length-1)/2)*f*1.4,925))
  }
  for(const l of p.lines)stroke(c,l)
 }
 c.restore()
}
export function writeOn(cv,get,begin,update){
 let active=false,count=0
 function draw(e){
  if(!active||e.pointerId!==active)return
  const p=get(),l=p.lines.at(-1),r=cv.getBoundingClientRect()
  const point=(v,d,max)=>Math.min(max,Math.max(0,Math.round(max*v/d)))
  const x=point(e.clientX-r.left,r.width,254),y=point(e.clientY-r.top,r.height,127)
  if(l.xy.length&&Math.hypot(x-l.xy.at(-2),y-l.xy.at(-1))<1.7)return
  if(count>=cap)return
  if(l.xy.length>=4){
   const [ax,ay,bx,by]=l.xy.slice(-4)
   if(Math.abs((bx-ax)*(y-ay)-(by-ay)*(x-ax))<.8*Math.hypot(x-ax,y-ay)&&(x-bx)*(bx-ax)+(y-by)*(by-ay)>=0){l.xy.pop();l.xy.pop();count--}
  }
  l.xy.push(x,y);count++;illustrate(cv,p);update()
 }
 cv.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return
  count=size(get());if(count>=cap-1){update();return}
  cv.setPointerCapture(e.pointerId);active=e.pointerId;begin();count++;draw(e)
 }
 cv.onpointermove=draw
 cv.onpointerup=cv.onpointercancel=cv.onlostpointercapture=e=>{if(e.pointerId===active)active=false}
}
export const full=p=>size(p)>=cap-1

