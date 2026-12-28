const fs = require('node:fs');
const path = require('node:path');
const { GlobalFonts, createCanvas, loadImage } = require('@napi-rs/canvas');

// The same seven suspects and night skyline as the game, rendered locally during the build.
module.exports = async function renderCards({data, entries}) {
  const face = 'NeojiGalmuri';
  let font;
  try { font = require.resolve('galmuri/dist/Galmuri11-Bold.ttf'); }
  catch { font = path.resolve('art/font.woff2'); }
  if (!GlobalFonts.registerFromPath(font, face)) throw Error('Galmuri11 Bold 글꼴이 필요합니다. 빌드 환경에 galmuri 패키지를 설치하세요.');
  const assets = await Promise.all(['sky',1,2,3,4,5,6,7,'m0','m1','m2','m3'].map(id => {
    // resvg versions with SVG 1.1 color parsing need the moon halo's alpha split out.
    const svg = fs.readFileSync('art/' + id + '.svg', 'utf8').replace(/fill="#([0-9a-f]{6})([0-9a-f]{2})"/ig,
      (_,hex,alpha) => 'fill="#' + hex + '" fill-opacity="' + parseInt(alpha,16)/255 + '"');
    return loadImage(Buffer.from(svg));
  }));
  const ink = '#171330', navy = '#100e27', gold = '#ffdf64', mint = '#75ffcb', paper = '#fff4da';
  function copy(entry) {
    const [section, id] = decodeURIComponent(entry.path).split('/').filter(Boolean);
    if (!section) return ['내 입맛을 맞혀야', '열리는 그림 편지!', 'AI 도장 여섯 개'];
    if (section === 'play') return ['내 편지가 도착했어!', '넌 몇 번 만에 열까?', '친구의 그림 편지'];
    if (section === 'daily') return ['오늘의 범인을', '찾아봐!', '오늘의 추리'];
    const q = data.questions.find(q => section === 'q' ? q.slug === id : section === 'c'
      ? q.category === id : q.options.some(b => b.slug === id));
    if (q && section === 'b') {
      const option = q.options.find(b => b.slug === id);
      return [option.name, q.label + ' 취향 단서', 'AI 언급 ' + option.hits + '/6 · 대표 답 ' + option.first + '/6'];
    }
    if (q && section === 'c') return [q.categoryName, 'AI 답변 수사첩', '업종별 추리 자료'];
    if (q && section === 'q') {
      const words = q.text.split(' ');
      const breaks = words.slice(1).map((_,i) => [words.slice(0,i+1).join(' '), words.slice(i+1).join(' ')]);
      const diff = pair => Math.abs(pair[0].length - pair[1].length);
      const lines = breaks.sort((a,b) => diff(a)-diff(b))[0] || [q.label + ' 편', q.text];
      return [...lines, q.label + ' · AI 답변 수사첩'];
    }
    return [entry.title.split('|')[0].trim(), '넌 찾을 수 있어?', 'AI 6 vs 사람 1'];
  }
  for (const entry of entries) {
    const [first, second, badge] = copy(entry);
    const canvas = createCanvas(1200,630), c = canvas.getContext('2d');
    c.imageSmoothingEnabled = false;
    const rect = (x,y,w,h,fill) => { c.fillStyle=fill; c.fillRect(x,y,w,h); };
    function star(x,y,s,color) {
      rect(x-s,y-4*s,2*s,8*s,color);
      rect(x-2*s,y-2*s,4*s,4*s,color);
      rect(x-4*s,y-s,8*s,2*s,color);
    }
    function block(x,y,w,h,corner,color) {
      rect(x+corner,y,w-2*corner,h,color);
      rect(x,y+corner,w,h-2*corner,color);
    }
    function text(str,x,y,max,size,color,style='body',align='center') {
      c.textAlign=align;
      c.textBaseline='alphabetic';
      c.lineJoin='bevel';
      let m;
      do {
        c.font=size+'px '+face;
        m=c.measureText(str);
        if (m.width <= max || size <= 24) break;
        size-=1;
      } while (size>0);
      const baseline=Math.round(y+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2);
      if (style === 'title') {
        c.strokeStyle=navy; c.lineWidth=13;
        c.strokeText(str,x,baseline+7,max);
        c.strokeText(str,x,baseline,max);
        c.fillStyle='#733c83';
        c.fillText(str,x,baseline+6,max);
      }
      c.fillStyle=color;
      c.fillText(str,x,baseline,max);
    }
    rect(0,0,1200,630,ink);
    rect(0,0,1200,62,'#151234');
    c.drawImage(assets[0],-40,56,1280,486);
    // The top edge of the night sky sits behind the masthead.
    for (const [x,y,s,col] of [[78,158,3,mint],[263,102,3,gold],[936,115,3,paper],
      [968,299,3,mint],[231,306,3,gold],[763,57,2,mint],[1138,298,3,paper],[424,60,2,paper]]) {
      star(x,y,s,col);
    }
    // Pixel magnifying glass and logotype.
    const glass=['0011111000','0100000100','1001100010','1010000010','1000000010',
      '1000000010','1000000010','0100000110','0011111011','0000000001'];
    glass.forEach((row,y) => [...row].forEach((on,x) => {
      if (on==='1') rect(57+x*5,39+y*5,5,5,mint);
    }));
    text('너지?',126,63,200,50,gold,'body','left');
    for (let i=0;i<4;i++) c.drawImage(assets[8+i],487+60*i,37,48,48);
    c.font='27px '+face;
    const bw = Math.min(338,Math.ceil(c.measureText(badge).width)+44);
    block(1146-bw,34,bw,56,6,mint);
    block(1150-bw,38,bw-8,48,5,ink);
    text(badge,Math.round(1146-bw/2),62,bw-34,27,mint);
    text(first,600,155,676,74,paper,'title');
    text(second,600,262,685,82,gold,'title');
    // A ledge with seven numbered character positions.
    rect(0,482,1200,7,'#a373ca');
    rect(0,489,1200,71,'#3d2865');
    for (let i=0;i<7;i++) {
      const x=144+i*152;
      block(x-66,501,132,17,6,'#201539');
      c.drawImage(assets[i+1],x-78,337,156,180);
      block(x-23,516,46,40,5,navy);
      text(String(i+1),x,536,36,27,mint);
    }
    rect(0,559,1200,4,'#69518b');
    rect(0,563,1200,67,ink);
    text('출처 GenRank.com',58,596,500,27,paper,'body','left');
    text(data.week.replaceAll('-','.')+' 측정 주',1142,596,500,27,paper,'body','right');
    for(let i=-1;i<=1;i++)star(600+35*i,596, i===0?3:2, i===0?gold:'#9264bd');
    fs.mkdirSync(path.dirname(entry.file),{recursive:true});
    fs.writeFileSync(entry.file,canvas.toBuffer('image/png'));
  }
};
