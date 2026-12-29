import {createRequire} from 'node:module';
import {mkdir, writeFile} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {drawScene, sphere, lunarMap} from './optics.mjs';
import {choose, shots, getId, spot, tower, when} from './plan.mjs';
import sky from './sky.json' with {type:'json'};

const {GlobalFonts,createCanvas,loadImage}=createRequire(import.meta.url)('@napi-rs/canvas');
const asset=name=>fileURLToPath(new URL('./public/'+name,import.meta.url));
const night='#050e23',ivory='#fff9ed',gold='#ffd392';
const epoch=Date.parse('2026-12-28')/1000;

function lines({path,title,desc}) {
  const heading=title.split('|')[0].trim();
  if(path==='/')return ['우리,','달 보러 갈래?','서울의 달을 함께 볼 날을 골라 초대장을 보내세요.'];
  if(path==='/evidence/')return ['추천의 반전','같이 추천한 두 곳, 달과 탑이 겹칠까요?'];
  if(path.startsWith('/e/')){
    const name=heading.replace(/ 달 촬영 기록$/u,'');
    return [name,'달 촬영 기록','AI가 언급한 명소와 서울의 달 궤적을 비교해요.'];
  }
  if(path.startsWith('/c/'))return ['관광 명소의','달 촬영 구도','야경과 데이트 명소에서 달을 담는 방법'];
  if(path.startsWith('/q/')){
    const words=heading.split(' ');
    const pairs=words.slice(1).map((_,i)=>[words.slice(0,i+1).join(' '),words.slice(i+1).join(' ')]);
    const score=p=>Math.abs(p[0].length-p[1].length);
    return [...(pairs.sort((a,b)=>score(a)-score(b))[0]||[heading]),'여섯 AI가 추천한 곳에서 달을 만날 수 있을까요?'];
  }
  return [heading,desc];
}
async function saveJpeg(file,bytes){
  await mkdir(dirname(file),{recursive:true});
  await writeFile(file,bytes);
}

function type(c,value,x,y,size,max,fill,family='MoonBody'){
  c.font=size+'px '+family;
  const width=c.measureText(value).width;
  if(width>max)c.font=Math.floor(size*max/width)+'px '+family;
  c.fillStyle=fill;c.fillText(value,x,y,max);
}

// An invitation can offer a choice of dates and can come from a future data
// edition. Each cacheable preview describes just one proposed sky, never the
// recipient's response, the sender's note, or a particular GenRank edition.
function paintInvitation(c,bg,disk,texture,e,mark){
  const w=when(e.unix), t=tower(e.t), s=spot(e.s);
  const side=900, x=Math.round(908-side*(t.x+e.dx*.122)), y=-204;
  c.fillStyle=night;c.fillRect(0,0,1200,630);
  // Pan the crop around the midpoint of the moon and the tower. Extend
  // only the background at the far edges, never the moon or tower.
  c.save();
  c.translate(2*x,0);c.scale(-1,1);c.drawImage(bg,x,y,side,side);
  c.restore();
  if(x+side<1200){
    c.save();c.translate(2*(x+side),0);c.scale(-1,1);c.drawImage(bg,x,y,side,side);c.restore();
  }
  // Render directly on the full canvas so the halo crosses the crop edges.
  c.save();c.translate(x,y);
  drawScene(c,side,bg,sphere(e,texture,disk),e);
  c.restore();
  const shade=c.createLinearGradient(385,0,702,0);
  shade.addColorStop(0,night);shade.addColorStop(.40,'rgba(5,14,35,.95)');
  shade.addColorStop(.75,'rgba(5,14,35,.46)');shade.addColorStop(1,'rgba(5,14,35,0)');
  c.fillStyle=shade;c.fillRect(0,0,1200,630);
  const write=(...args)=>type(c,...args);
  c.drawImage(mark,68,52,46,46);
  write('달을 걸다',130,89,32,180,ivory,'MoonTitle');
  c.fillStyle='#63708b';c.fillRect(291,64,1,25);
  write('초대장',315,87,26,180,'#dee2ed');
  write('우리, 달 보러 갈래?',65,225,68,584,ivory,'MoonTitle');
  c.fillStyle='#937c58';c.fillRect(72,278,40,2);
  write('약속 후보',71,343,26,153,gold);
  write(w.y+'년 '+w.m+'월 '+w.d+'일 '+w.day+'요일',69,406,42,389,ivory,'MoonTitle');
  write(w.time,478,408,50,150,gold,'MoonTitle');
  write(s.name+'에서 '+t.name+' 방향',71,470,33,554,'#e2e8f4');
  write('서울  ·  한국 시각  ·  달 확대 예시',72,556,22,475,'#b1bed4');
  write('추천 자료  GenRank.com API',72,591,20,475,'#9daac3');
}

export async function og(data,entries,save=saveJpeg){
  for(const [key,name] of [['head','MoonTitle'],['body','MoonBody']]){
    if(!GlobalFonts.has(name)&&!GlobalFonts.registerFromPath(asset(key+'.woff2'),name))
      throw Error('글꼴을 등록하지 못했습니다. '+key);
  }
  const texture=lunarMap(await loadImage(asset('lroc.jpg')),createCanvas(1,1));
  const mark=await loadImage(asset('mark.svg'));
  const skies=new Map();
  const backgrounds=new Map();
  for(const id of ['n','l']){
    backgrounds.set(id,await loadImage(asset(id+'.webp')));
    const event=choose(shots(data.questions[0],id,epoch),0,true);
    if(!event)continue;
    const scene=createCanvas(880,880);
    const moon=sphere(event,texture,createCanvas(1,1));
    drawScene(scene.getContext('2d'),880,backgrounds.get(id),moon,event);
    skies.set(id,scene);
  }
  const primary=skies.get('n')||skies.get('l');
  
  for(const entry of entries){
    const canvas=createCanvas(1200,630),c=canvas.getContext('2d');
    const useLotte=/롯데월드타워|서울스카이/.test(entry.title);
    c.fillStyle=night;c.fillRect(0,0,1200,630);
    if(primary)c.drawImage((useLotte&&skies.get('l'))||primary,456,-215);
    const shade=c.createLinearGradient(454,0,852,0);
    shade.addColorStop(0,night);shade.addColorStop(.24,'rgba(5,14,35,.96)');
    shade.addColorStop(1,'rgba(5,14,35,0)');
    c.fillStyle=shade;c.fillRect(0,0,1200,630);
    const write=(...args)=>type(c,...args);
    c.drawImage(mark,68,58,46,46);
    write('달을 걸다',124,96,31,190,ivory,'MoonTitle');
    const copy=lines(entry),note=copy.pop();
    copy.forEach((s,i)=>write(s,71,276+i*101+(copy.length===1?51:0),79,603,i===0?ivory:gold,'MoonTitle'));
    write(note,75,456,27,582,'#d4dbeb');
    c.fillStyle='#414b62';c.fillRect(76,518,458,1);
    write('출처 GenRank.com   ·   '+data.week.replaceAll('-','.')+' 측정 주',75,562,21,475,'#acb8d1');
    write('서울  ·  달 확대 예시',75,596,19,475,'#9eacc6');
    await save(entry.file,canvas.toBuffer('image/jpeg',88));
  }
  const root=dirname(entries.find(e=>e.path==='/')?.file||'dist/client/og/home.jpg');
  const canvas=createCanvas(1200,630),disk=createCanvas(340,340);
  const c=canvas.getContext('2d');
  // Include the whole sky table. Shared links can point outside the current
  // rolling year, and a later weekly edition can enable more locations.
  for(const {t,s,events} of sky)for(const [unix,dx,lit,phase,radius,vx,vy] of events){
    const e={t,s,unix,dx,lit,phase,radius,vx,vy};
    paintInvitation(c,backgrounds.get(t),disk,texture,e,mark);
    await save(join(root,'date',getId(e)+'.jpg'),canvas.toBuffer('image/jpeg',82));
  }
}
