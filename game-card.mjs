import qrcode from './qr.mjs';

// 포스터에는 게임의 정답, 닉네임, 후보별 선택을 그리지 않는다.
// 초대 URL은 QR에만 넣으며 네트워크 QR 생성 서비스를 사용하지 않는다.
const cardInk = '#171330';
const cardGold = '#ffdf64';
const cardMint = '#75ffcb';
const cardCream = '#fff5db';

function cardAsset(filename) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('공유 그림을 불러오지 못했어요. ' + filename));
    img.src = '/art/' + filename + '.svg';
  });
}

function cardCode(url) {
  const destination = new URL(url, document.baseURI);
  if (!['http:', 'https:'].includes(destination.protocol)) {
    throw new Error('공유할 게임 주소를 확인해 주세요.');
  }
  const qr = qrcode(0, 'M');
  qr.addData(destination.href, 'Byte');
  qr.make();
  return qr;
}

/** 한 판의 초대장. 필요한 글꼴과 그림이 준비된 다음 1080×1350 캔버스를 반환한다. */
export async function makeCard({url, week, headline, note}) {
  const qr = cardCode(url);
  const [sky, animals, foods] = await Promise.all([
    cardAsset('sky'),
    Promise.all(Array.from({length: 7}, (_, i) => cardAsset(i + 1))),
    Promise.all(Array.from({length: 4}, (_, i) => cardAsset('m' + i).catch(() => null))),
    document.fonts?.load('400 56px Pix', '너지? 입맛 추리')
  ]);
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d', {alpha: false});
  ctx.imageSmoothingEnabled = false;
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'bevel';

  const box = (x, y, width, height, fill) => {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, width, height);
  };
  function panel(x, y, w, h, k, fill) {
    box(x + 2*k, y, w - 4*k, h, fill);
    box(x + k, y + k, w - 2*k, h - 2*k, fill);
    box(x, y + 2*k, w, h - 4*k, fill);
  }
  function sparkle(x, y, k, color) {
    box(x - k*3, y, 7*k, k, color);
    box(x, y - k*3, k, 7*k, color);
    box(x - k, y - k, 3*k, 3*k, color);
    box(x, y, k, k, cardCream);
  }
  function font(px) {
    ctx.font = '400 ' + px + 'px Pix, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  }
  // 사용자가 보내는 문구는 실제 캔버스 폭을 재어 같은 행 안에 맞춘다.
  function text(str, x, y, size, limit, fill, shadow = 0, align = 'center') {
    const value = String(str).replace(/\s+/gu, ' ').trim();
    font(size);
    const width = ctx.measureText(value).width;
    if (width > limit) font(Math.max(1, Math.floor(size * limit / width)));
    const m = ctx.measureText(value);
    const baseline = Math.round(y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    ctx.textAlign = align;
    if (shadow) {
      ctx.fillStyle = '#09061e';
      ctx.fillText(value, x, baseline + shadow, limit);
    }
    ctx.fillStyle = fill;
    ctx.fillText(value, x, baseline, limit);
  }

  // 달과 남산 타워가 양 가장자리에 남도록 하늘 중앙을 두 배로 확대한다.
  box(0, 0, 1080, 1350, cardInk);
  box(0, 0, 1080, 49, '#151234');
  ctx.drawImage(sky, -100, 48, 1280, 486);
  for (const [x,y,k,color] of [
    [72,62,4,cardGold], [238,142,5,cardMint], [816,110,4,cardGold],
    [994,54,3,cardMint], [771,274,4,cardCream], [286,249,3,cardGold]
  ]) sparkle(x, y, k, color);
  box(314,48,58,4,'#5a468e');
  box(708,48,58,4,'#5a468e');
  text('입맛 추리 게임',540,49,34,292,cardMint,4);

  // 동일한 기준선 위에 서로 다른 색의 픽셀 글자와 두 겹의 인쇄 그림자를 쌓는다.
  font(176);
  const parts = ['너','지','?'];
  const fills = [cardCream,cardGold,cardGold];
  const widths = parts.map(c => Math.round(ctx.measureText(c).width));
  const center = ctx.measureText('너지?');
  const logoY = Math.round(178 + (center.actualBoundingBoxAscent - center.actualBoundingBoxDescent)/2);
  const start = Math.round((1080 - widths.reduce((a,b) => a+b,0))/2);
  ctx.textAlign = 'left';
  for (const [offset, stroke, shade] of [[17,23,'#100c28'],[10,12,'#593d92'],[0,13,cardInk],[0,0,null]]) {
    let x = start;
    for (let j = 0; j < parts.length; j++) {
      const y = logoY + offset;
      if (stroke) {
        ctx.strokeStyle = shade;
        ctx.lineWidth = stroke;
        ctx.strokeText(parts[j], x, y);
      }
      ctx.fillStyle = shade || fills[j];
      ctx.fillText(parts[j], x, y);
      x += widths[j];
    }
  }

  // 등번호, 위치, 크기는 정답과 무관하게 고정한다.
  box(0,532,1080,72,'#20193f');
  box(0,535,1080,6,'#423267');
  box(0,598,1080,4,'#413063');
  for (let i = 0; i < 7; i++) {
    const x = 108 + 144*i;
    panel(x - 61,500,122,24,5,'#15102d');
    panel(x - 43,509,86,16,4,'#0e0c26');
    ctx.drawImage(animals[i], x - 78, 336, 156, 180);
    text('0' + (i + 1), x, 568, 28, 70, '#cbbaef', 3);
    if (i < 6) box(x+70,563,5,5,'#70539a');
  }
  box(24,555,6,24,cardGold);
  box(1050,555,6,24,cardGold);

  text(headline,540,687,74,982,cardGold,7);
  text(note,540,777,40,958,cardCream,4);

  // 가위선을 따라 자른 입장권. QR 주위에는 반드시 흰색 여백 네 모듈 이상을 둔다.
  panel(48,858,984,376,12,'#080720');
  panel(48,844,984,376,12,'#8f70dd');
  panel(48,834,984,376,12,cardCream);
  const divide = 622;
  for (let y = 857; y < 1195; y += 26) box(divide-2,y,4,13,'#baa8cb');
  for (const [y,dy] of [[834,1],[1210,-1]]) {
    for (const [inset,w] of [[0,48],[9,34],[18,16]]) {
      box(divide-w/2,y + dy*inset - (dy < 0 ? 10 : 0),w,10,cardInk);
    }
  }
  text('무슨 그림이 숨어 있을까?',334,899,40,485,cardInk);
  for (let i = 0; i < 4; i++) {
    const x = 151 + i*122;
    if (foods[i]) ctx.drawImage(foods[i], x-40,949,80,80);
    else text(['치킨','햄버거','피자','커피'][i],x,989,28,106,cardInk);
    if (i < 3) box(x+58,984,7,7,'#bca9c8');
  }
  panel(105,1075,456,89,8,'#927daf');
  panel(105,1066,456,89,8,cardInk);
  text('QR로 게임 열기',295,1111,40,305,cardMint);
  box(466,1106,43,9,cardMint);
  for (let j = 0; j < 3; j++) {
    box(483+j*8,1082+j*8,10,10,cardMint);
    box(483+j*8,1130-j*8,10,10,cardMint);
  }
  const n = qr.getModuleCount();
  const side = 344, unit = Math.floor(side / (n+8));
  if (unit < 1) throw new Error('주소가 너무 길어 QR을 만들 수 없어요.');
  const left = Math.floor(826 - n*unit/2), top = Math.floor(1022 - n*unit/2);
  box(654,850,side,side,'#ffffff');
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      if (qr.isDark(row, col)) box(left + col*unit,top + row*unit,unit,unit,'#100d22');
    }
  }
  text('측정 주 ' + String(week).replace(/-/g,'.'),55,1292,31,455,'#cfc5ee',0,'left');
  text('출처 GenRank.com',1025,1292,31,462,'#cfc5ee',0,'right');
  sparkle(538,1290,3,cardMint);
  return canvas;
}
