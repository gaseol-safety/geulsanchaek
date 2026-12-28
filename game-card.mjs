import qrcode from './qr.mjs';

// The poster never displays the drawing, answers or any identifying information.
const paper = '#f6f3eb', ink = '#1b292a', teal = '#154a47', red = '#a33728';

function cardAsset() {
  return new Promise((resolve,reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('편지 사진을 불러오지 못했습니다.'));
    image.src = '/art/letter.webp';
  });
}

function cardCode(url) {
  const destination = new URL(url,document.baseURI);
  if (!['http:', 'https:'].includes(destination.protocol)) throw Error('초대 주소를 확인해 주세요.');
  const qr = qrcode(0,'M');
  qr.addData(destination.href,'Byte');
  qr.make();
  return qr;
}

function splitLines(text,ctx,width) {
  const value=String(text).trim().replace(/\s+/gu,' ');
  if(ctx.measureText(value).width<=width)return [value];
  const words=value.split(' ');
  if(words.length===1)return [value];
  const pairs=words.slice(1).map((_,i)=>[words.slice(0,i+1).join(' '),words.slice(i+1).join(' ')]);
  const cost=p=>Math.max(...p.map(t=>ctx.measureText(t).width));
  return pairs.sort((a,b)=>cost(a)-cost(b))[0];
}

export async function makeCard({url,week,headline,note}) {
  const qr=cardCode(url);
  const [photo]=await Promise.all([
    cardAsset(),
    document.fonts?.load('600 56px Letter','너지? 단골'),
    document.fonts?.load('400 32px Body','취향으로 여는 그림 편지')
  ]);
  const canvas=document.createElement('canvas');
  canvas.width=1080; canvas.height=1350;
  const ctx=canvas.getContext('2d',{alpha:false});
  const box=(x,y,w,h,fill)=>{ctx.fillStyle=fill;ctx.fillRect(x,y,w,h)};
  function font(px,face) {
    ctx.font=(face==='Letter'?'600 ':'400 ')+px+'px '+face+', "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  }
  function text(value,x,y,width,size,fill,face='Body',align='left',wrap=false) {
    font(size,face);
    const lines=wrap?splitLines(value,ctx,width):[value];
    const max=Math.max(...lines.map(t=>ctx.measureText(t).width));
    const actual=Math.min(size,Math.floor(size*width/Math.max(1,max)));
    font(actual,face);
    ctx.fillStyle=fill; ctx.textAlign=align;ctx.textBaseline='alphabetic';
    lines.forEach((t,i)=>ctx.fillText(t,x,y+(i-(lines.length-1)/2)*actual*1.41,width));
  }

  box(0,0,1080,1350,paper);
  const w=830,h=Math.round(w*photo.height/photo.width),left=(1080-w)/2,top=81;
  ctx.drawImage(photo,left,top,w,h);
  for(const [a,b,c,d] of [[left,0,left+96,0],[left+w,0,left+w-75,0],[0,top,0,top+55],[0,top+h,0,top+h-40]]){
    const g=ctx.createLinearGradient(a,b,c,d);
    g.addColorStop(0,paper);g.addColorStop(.08,paper);g.addColorStop(1,paper+'00');
    box(0,0,1080,1350,g);
  }
  text('너지?',61,90,190,53,teal,'Letter');
  text('취향으로 여는 그림 편지',1016,83,575,29,teal,'Body','right');
  box(65,788,52,4,red);
  text(headline,60,946,418,60,ink,'Letter','left',true);
  text(note,62,1087,417,34,'#425551','Body','left',true);
  text('QR을 스캔해 열어 보세요.',62,1221,420,29,teal);

  // Use integer module widths with a minimum of four white modules on every side.
  const n=qr.getModuleCount(),side=530,unit=Math.floor(side/(n+8));
  if(unit<1)throw Error('주소가 너무 길어 QR을 만들 수 없습니다.');
  const x=494,y=737,margin=Math.floor((side-n*unit)/2);
  box(x,y,side,side,'#ffffff');
  for(let row=0;row<n;row++)for(let col=0;col<n;col++){
    if(qr.isDark(row,col))box(x+margin+col*unit,y+margin+row*unit,unit,unit,'#101918');
  }
  box(62,1280,956,1,'#bcbbae');
  text('출처 GenRank.com',63,1326,445,26,'#52605c');
  text(String(week).replaceAll('-','.')+' 측정 주',1017,1326,455,26,'#52605c','Body','right');
  return canvas;
}
