// Orthographic sphere with an approximate terminator. Equirectangular 0° centre, NASA SVS CGI Moon Kit.
import {tower} from './plan.mjs';
const rad=Math.PI/180;
export function lunarMap(image,canvas){
 const w=image.width,h=image.height;canvas.width=w;canvas.height=h;
 const g=canvas.getContext('2d',{willReadFrequently:true});g.drawImage(image,0,0);
 return {w,h,data:g.getImageData(0,0,w,h).data};
}
export function sphere(e,map,canvas){
 const n=340;canvas.height=canvas.width=n;
 const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(n,n),p=pixels.data;
 const zsun=2*e.lit-1,xsun=(e.phase<=180?1:-1)*Math.sqrt(1-zsun*zsun);
 const tilt=(e.vy>0?-0.72:0.72),a=Math.cos(tilt),b=Math.sin(tilt);
 for(let i=0;i<n;i++)for(let j=0;j<n;j++){
   const x=(j+.5)*2/n-1,y=(i+.5)*2/n-1,z2=1-x*x-y*y;
   if(z2<=0)continue;
   const z=Math.sqrt(z2);
   const xx=a*x+b*y,yy=-b*x+a*y;
   const sun=xx*xsun+z*zsun,light=Math.max(sun,0)**.32;
   let rock=1;
   if(map){
     const u=Math.floor((.5+Math.atan2(xx,z)/(2*Math.PI))*map.w);
     const v=Math.floor((.5+Math.asin(yy)/Math.PI)*map.h);
     const t=4*(v*map.w+u);
     rock=Math.min(1.24,Math.max(.37,(map.data[t]*.45+map.data[t+1]*.55)/153));
   }
   const value=(rock*.82+.18)*(.62+.38*light)*Math.min(1,light*3.4);
   const k=(i*n+j)*4;
   p[k]=10+value*290;p[k+1]=20+value*225;p[k+2]=37+value*148;p[k+3]=255*Math.min(1,z2*n/3);
 }
 ctx.putImageData(pixels,0,0);return canvas;
}
export function geometry(e,real=false,minutes=0){
 const t=tower(e.t);
 const scale=real?t.size/(Math.atan(t.height/(e.km*1000))/rad):.244;
 return {x:t.x+(e.dx+minutes*e.vx)*scale,y:t.top-(.3+minutes*e.vy)*scale,r:e.radius*scale,scale};
}
export function drawScene(ctx,n,bg,disk,e,real=false,minutes=0){
 const t=tower(e.t), {x,y,r}=geometry(e,real,minutes);
 ctx.save();ctx.scale(n,n);
 ctx.fillStyle='#071329';ctx.fillRect(0,0,1,1);
 if(bg)ctx.drawImage(bg,0,0,1,1);
 const glow=ctx.createRadialGradient(x,y,r*.6,x,y,r*3.6);
 const opacity=Math.sqrt(e.lit);
 for(const [s,f] of [[0,.43],[.16,.18],[.43,.055],[1,0]])glow.addColorStop(s,'rgba(255,193,108,'+opacity*f+')');
 ctx.fillStyle=glow;ctx.fillRect(x-4*r,y-4*r,8*r,8*r);
 if(disk)ctx.drawImage(disk,x-r,y-r,2*r,2*r);
 // Foreground silhouettes only where the lunar disc can cross the tip.
 if(bg&&y+r*3>t.top){
  ctx.beginPath();
  const pts=t.id==='n'?[[.498,.444],[.504,.444],[.505,.512],[.512,.533],[.512,.553],[.521,.561],[.521,.58],[.527,.585],[.527,.607],[.51,.61],[.51,.71],[.49,.71],[.49,.61],[.475,.607],[.475,.585],[.481,.58],[.481,.56],[.49,.553],[.49,.533],[.497,.512]]:
   [[.492,.452],[.498,.452],[.501,.504],[.505,.452],[.512,.452],[.535,.59],[.556,.84],[.445,.84],[.465,.59]];
  for(const [i,j] of pts)ctx.lineTo(i,j);ctx.closePath();ctx.clip();ctx.drawImage(bg,0,0,1,1);
 }
 ctx.restore();
}
