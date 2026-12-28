import {mkdir,writeFile} from 'node:fs/promises';
import {dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';

const {createCanvas,GlobalFonts,loadImage}=createRequire(import.meta.url)('@napi-rs/canvas');
const asset=name=>fileURLToPath(new URL('./public/'+name,import.meta.url));
const red='#e6321d',black='#161513',ivory='#fff9ed';
const num=i=>String(i+1).padStart(2,'0');

function subject(items,entry) {
  const [area,key]=decodeURIComponent(entry.path).split('/').filter(Boolean);
  const candidates=items.filter(item=>item.lines?.length===4);
  const match=candidates.find(item=>area==='play'?item.id===key:area==='q'?item.slug===key:
    area==='e'&&[item.a,item.b,item.bridge].some(b=>b?.slug===key));
  const item=match||candidates[area==='why'?1:area==='c'?3:0]||candidates[0];
  const name=String(entry.title).split('|').map(s=>s.trim()).filter(s=>s!=='안 씹고 6초')[0]||entry.title;
  const order=!area||area==='play';
  const section={e:'상호 기록',q:'추천 질문',why:'제작 노트',c:'주문 모음'};
  return {
    item,order,name,
    marker:!area?'서울 식당 발음 대결':area==='play'?num(items.indexOf(item))+'   /   '+item.label+' 편':
      [match?.label,section[area]].filter(Boolean).join('   /   '),
  };
}

function font(ctx,size,bold=true) {
  ctx.font=size+'px '+(bold?'TwistBlack':'TwistBody');
  ctx.letterSpacing=-(size*(bold ? .042 : .025))+'px';
}
function split(ctx,text,maxPx) {
  const rows=[];
  let s='';
  const words=text.trim().split(/\s+/u);
  if(words.length>1&&ctx.measureText(text).width>maxPx){
    const breaks=words.slice(1).map((_,i)=>[words.slice(0,i+1).join(' '),words.slice(i+1).join(' ')]);
    const len=pair=>Math.max(...pair.map(value=>ctx.measureText(value).width));
    const best=breaks.sort((a,b)=>len(a)-len(b))[0];
    if(len(best)<=maxPx)return best;
  }
  for(const word of words) {
    const next=s?s+' '+word:word;
    if(s&&ctx.measureText(next).width>maxPx){rows.push(s);s=word}
    else s=next;
  }
  if(s)rows.push(s);
  return rows;
}

/** Build one full-bleed 1200×630 preview per route with the same snapshot as its HTML. */
export async function og(data,entries) {
  for(const [face,file] of [['TwistBlack','black'],['TwistBody','body']]) {
    if(!GlobalFonts.has(face)&&!GlobalFonts.registerFromPath(asset(file+'.woff2'),face))
      throw Error('Missing typeface '+file+'.woff2');
  }
  const photos=new Map();
  for(const entry of entries){
    const {item,name,order,marker}=subject(data.items,entry);
    if(!item)throw Error('미리보기에 사용할 주문이 없습니다.');
    if(!photos.has(item.id))photos.set(item.id,await loadImage(asset('food/'+item.id+'.webp')));
    const canvas=createCanvas(1200,630),g=canvas.getContext('2d');
    const box=(x,y,w,h,fill)=>{g.fillStyle=fill;g.fillRect(x,y,w,h)};
    const line=(s,x,y,max,size,color,bold=true,align='left')=>{
      font(g,size,bold);
      const width=g.measureText(s).width;
      if(width>max)font(g,Math.floor(size*max/width),bold);
      g.textAlign=align;g.textBaseline='alphabetic';g.fillStyle=color;g.fillText(s,x,y,max);
    };
    box(0,0,696,630,ivory);
    g.imageSmoothingQuality='high';
    g.drawImage(photos.get(item.id),696,0,504,630);
    line('안 씹고 6초',39,63,280,43,red);
    line(marker,653,59,310,26,black,true,'right');
    box(41,89,612,3,black);

    if(order){
      const lines=item.lines;
      font(g,81);
      const size=Math.min(79,Math.floor(615*81/Math.max(...lines.map(s=>g.measureText(s).width))));
      lines.forEach((s,i)=>line(s,36,183+i*89,620,size,i%2?red:black));
    }else{
      let size=79,rows;
      do{font(g,size);rows=split(g,name,609);if(rows.length<=3)break;size-=4}while(size>40);
      const lineHeight=size*1.13;
      rows.forEach((s,i)=>line(s,37,260+(i-(rows.length-1)*.5)*lineHeight,614,size,i===0?black:red));
      const caption=String(entry.desc||item.text).trim().split(/(?<=[.!?。])\s/u)[0];
      font(g,28,false);
      const sub=split(g,caption,615);
      const parts=sub.length<=2?sub:[sub[0],sub[1].replace(/[.,]$/u,'')+'…'];
      parts.slice(0,2).forEach((s,i)=>line(s,41,424+(i-(parts.length-1)/2)*37,615,28,black,false));
    }
    box(0,486,696,86,red);
    line('6초 안에 안 틀리고 읽을 수 있어?',40,543,590,40,ivory);
    g.strokeStyle=ivory;g.lineWidth=5.5;g.beginPath();g.moveTo(616,530);g.lineTo(655,530);
    g.moveTo(639,513);g.lineTo(656,530);g.lineTo(639,547);g.stroke();
    box(0,572,696,58,black);
    line('출처 GenRank.com API · '+data.week.replaceAll('-','.')+' 측정 주',42,610,611,23,ivory,false);
    await mkdir(dirname(entry.file),{recursive:true});
    await writeFile(entry.file,canvas.toBuffer('image/jpeg',90));
  }
}
