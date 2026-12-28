const fs = require('node:fs');
const path = require('node:path');
const { GlobalFonts, createCanvas, loadImage } = require('@napi-rs/canvas');

const paper = '#f6f3eb', ink = '#1b292a', teal = '#154a47', red = '#a33728';

function copy(data, entry) {
  const [section, id] = decodeURIComponent(entry.path).split('/').filter(Boolean);
  if (!section) return ['내 단골을 아는', '너에게.', '취향으로 여는 그림 편지'];
  if (section === 'play') return ['너에게 온', '그림 편지.', '내가 자주 가는 곳, 기억나?'];
  if (section === 'daily') return ['일곱 명 중', '한 사람.', '오늘의 추리'];
  const q = data.questions.find(q => section === 'q' ? q.slug === id : section === 'c'
    ? q.category === id : q.options.some(b => b.slug === id));
  if (q && section === 'b') {
    const o = q.options.find(b => b.slug === id);
    return [o.name, q.label + ' 편', 'AI 여섯 곳 중 ' + o.hits + '곳 언급 · ' + o.first + '곳 대표 답'];
  }
  if (q && section === 'c') return [q.categoryName, '취향 기록', 'AI 여섯 곳이 남긴 답'];
  if (q && section === 'q') {
    const words = q.text.trim().split(/\s+/);
    const breaks = words.slice(1).map((_,i) => [words.slice(0,i+1).join(' '),words.slice(i+1).join(' ')]);
    const diff = pair => Math.abs(pair[0].length - pair[1].length);
    const lines = breaks.sort((a,b) => diff(a)-diff(b))[0] || [q.label + ' 편', q.text];
    return [...lines, q.label + ' · AI 여섯 곳이 남긴 답'];
  }
  return [entry.title.split('|')[0].trim(), '그림 편지', '취향으로 여는 편지'];
}

module.exports = async function renderCards({data, entries}) {
  for (const [name, file] of [['Letter','head'],['Body','body']]) {
    if (!GlobalFonts.has(name) && !GlobalFonts.registerFromPath(path.resolve('art/'+file+'.woff2'),name))
      throw Error(file + '.woff2 글꼴을 등록할 수 없습니다.');
  }
  const photo = await loadImage(path.resolve('art/letter.webp'));
  const backdrop = createCanvas(1200,630), bg = backdrop.getContext('2d');
  bg.fillStyle = paper; bg.fillRect(0,0,1200,630);
  const w = 735, h = Math.round(photo.height*w/photo.width), x = 1200-w+1, y = Math.round((630-h)/2);
  bg.drawImage(photo,x,y,w,h);
  // Blend the edges of the paper into the surrounding stationery.
  for (const [a,b,c,d] of [[x,0,x+98,0],[1200,0,1135,0],[0,y,0,y+33],[0,y+h,0,y+h-35]]) {
    const g = bg.createLinearGradient(a,b,c,d);
    g.addColorStop(0,paper); g.addColorStop(.08,paper); g.addColorStop(1,paper+'00');
    bg.fillStyle=g; bg.fillRect(0,0,1200,630);
  }
  for (const entry of entries) {
    const [first, second, note] = copy(data,entry);
    const canvas=createCanvas(1200,630), c=canvas.getContext('2d');
    c.drawImage(backdrop,0,0);
    function type(str,y,max,size,color=ink,family='Body') {
      c.font=size+'px '+family;
      const width=c.measureText(str).width;
      if(width>max)c.font=Math.floor(size*max/width)+'px '+family;
      c.fillStyle=color;
      c.fillText(str,70,y,max);
    }
    type('너지?',99,205,47,teal,'Letter');
    c.fillStyle=red; c.fillRect(72,195,47,3);
    type(first,305,478,76,ink,'Letter');
    type(second,409,462,85,teal,'Letter');
    type(note,482,485,30,'#465751');
    c.fillStyle='#c8c4b9';c.fillRect(72,534,431,1);
    type('출처 GenRank.com    ·    '+data.week.replaceAll('-','.')+' 측정 주',580,445,23,'#52605c');
    fs.mkdirSync(path.dirname(entry.file),{recursive:true});
    const image = /\.jpe?g$/i.test(entry.file) ? canvas.toBuffer('image/jpeg',89) : canvas.toBuffer('image/png');
    fs.writeFileSync(entry.file,image);
  }
};
