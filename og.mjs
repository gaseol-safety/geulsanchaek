import {createRequire} from 'node:module';
import {mkdir, writeFile} from 'node:fs/promises';
import {dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {drawScene, sphere, lunarMap} from './optics.mjs';
import {choose, shots} from './plan.mjs';

const {GlobalFonts,createCanvas,loadImage}=createRequire(import.meta.url)('@napi-rs/canvas');
const asset=name=>fileURLToPath(new URL('./public/'+name,import.meta.url));
const night='#050e23',ivory='#fff9ed',gold='#ffd392';
const epoch=Date.parse('2026-12-28')/1000;

function lines({path,title,desc}) {
  const heading=title.split('|')[0].trim();
  if(path==='/')return ['이날,','달 보러 갈래?','달을 옮겨 촬영할 장소와 시간을 찾아보세요.'];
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
export async function og(data,entries){
  for(const [key,name] of [['head','MoonTitle'],['body','MoonBody']]){
    if(!GlobalFonts.has(name)&&!GlobalFonts.registerFromPath(asset(key+'.woff2'),name))
      throw Error('글꼴을 등록하지 못했습니다. '+key);
  }
  const texture=lunarMap(await loadImage(asset('lroc.jpg')),createCanvas(1,1));
  const skies=new Map();
  for(const id of ['n','l']){
    const event=choose(shots(data.questions[0],id,epoch),0,true);
    if(!event)continue;
    const scene=createCanvas(880,880);
    const moon=sphere(event,texture,createCanvas(1,1));
    drawScene(scene.getContext('2d'),880,await loadImage(asset(id+'.webp')),moon,event);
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
    function type(value,x,y,size,max,fill,family='MoonBody'){
      c.font=size+'px '+family;
      const width=c.measureText(value).width;
      if(width>max)c.font=Math.floor(size*max/width)+'px '+family;
      c.fillStyle=fill;c.fillText(value,x,y,max);
    }
    c.fillStyle=gold;c.beginPath();c.arc(92,84,16,0,Math.PI*2);c.fill();
    c.fillStyle=night;c.beginPath();c.arc(99,78,15,0,Math.PI*2);c.fill();
    type('달을 걸다',124,96,31,190,ivory,'MoonTitle');
    const copy=lines(entry),note=copy.pop();
    copy.forEach((s,i)=>type(s,71,276+i*101+(copy.length===1?51:0),79,603,i===0?ivory:gold,'MoonTitle'));
    type(note,75,456,27,582,'#d4dbeb');
    c.fillStyle='#414b62';c.fillRect(76,518,458,1);
    type('출처 GenRank.com   ·   '+data.week.replaceAll('-','.')+' 측정 주',75,562,21,475,'#acb8d1');
    type('서울  ·  달 확대 예시',75,596,19,475,'#9eacc6');
    await mkdir(dirname(entry.file),{recursive:true});
    await writeFile(entry.file,canvas.toBuffer('image/jpeg',90));
  }
}
