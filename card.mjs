/** Draw the postcard locally. Only the cropped JPEGs supplied by the collecting family are decoded. */
export async function makeCard({ word, records = [], week, kind }) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const c = canvas.getContext('2d');
  const ink = '#252820', coral = '#fb5936', mango = '#ffcb3b', mint = '#a4d9c6';
  const pine = '#206649', paper = '#fff9eb', white = '#fffef7', sky = '#d4efe4';
  const letters = Array.from(String(word || '').normalize('NFC')).slice(0, 4);
  const stops = records.slice(0, 16);
  const pieces = [...new Set(stops.flatMap(s => s.pieces || []))].slice(0, 16);
  const font = 'Jua, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  const photos = (await Promise.all(stops.map(async s => {
    if (typeof s.photo !== 'string' || !/^data:image\/jpeg;base64,/i.test(s.photo)) return null;
    try {
      const image = new Image();
      image.src = s.photo;
      await image.decode();
      return image.naturalWidth && image.naturalHeight ? image : null;
    } catch {
      return null;
    }
  }))).filter(Boolean);
  if (document.fonts) {
    await document.fonts.load('64px Jua', '글자산책' + letters.join('')).catch(() => {});
  }
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.imageSmoothingQuality = 'high';

  function at(x, y, angle, draw, scale = 1) {
    c.save();
    c.translate(x, y);
    c.rotate(angle * Math.PI / 180);
    c.scale(scale, scale);
    draw();
    c.restore();
  }
  function paint(path, fill, stroke = null, width = 4) {
    if (fill) {
      c.fillStyle = fill;
      c.fill(path);
    }
    if (stroke) {
      c.lineWidth = width;
      c.strokeStyle = stroke;
      c.stroke(path);
    }
  }
  const shape = (d, fill, stroke, width) => paint(new Path2D(d), fill, stroke, width);
  const line = (d, color = ink, width = 4) => shape(d, null, color, width);
  function box(x, y, w, h, r, fill, stroke, width) {
    const p = new Path2D();
    p.roundRect(x, y, w, h, r);
    paint(p, fill, stroke, width);
  }
  function oval(x, y, rx, ry, color, stroke, width) {
    const p = new Path2D();
    p.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI);
    paint(p, color, stroke, width);
  }
  function type(str, x, y, size, color, maxWidth = 970, align = 'center') {
    c.font = size + 'px ' + font;
    c.textAlign = align;
    c.textBaseline = 'alphabetic';
    c.fillStyle = color;
    const m = c.measureText(str);
    c.fillText(str, x, y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2, maxWidth);
  }
  function sparkle(x, y, size, color, angle = 0) {
    at(x, y, angle, () => shape('M0 -32 Q5 -4 25 0 Q4 4 0 32 Q-4 5 -25 0 Q-4 -4 0 -32Z', color), size / 32);
  }
  function paw(color) {
    shape('M-18 6 C-8 -10 4 -13 16 2 C34 18 17 27 6 22 C-2 19 -7 26 -17 22 C-25 18 -24 13 -18 6Z', color);
    for (const [x, y, angle] of [[-24,-7,-26], [-8,-21,-8], [10,-21,12], [25,-6,25]]) {
      at(x, y, angle, () => oval(0, 0, 6.5, 9, color));
    }
  }

  // Airmail edging and a hand-cancelled postage stamp.
  box(0, 0, 1080, 1350, 0, paper);
  for (let n = -25; n < 20; n++) {
    const x = n * 68;
    line('M' + x + ' 1350 l1350 -1350', n % 2 ? coral : pine, 30);
  }
  box(15, 15, 1050, 1320, 7, paper);
  at(130, 125, -12, () => {
    oval(0, 0, 51, 51, coral);
    paw(white);
  });
  type('글자산책', 200, 100, 64, ink, 445, 'left');
  type('간판에서 찾은 나만의 글자', 201, 164, 32, pine, 445, 'left');
  at(917, 141, 8, () => {
    box(-74, -82, 148, 164, 3, mango);
    for (let i = -4; i <= 4; i++) {
      for (const sign of [-1, 1]) {
        oval(i * 16, sign * 82, 4, 5, paper);
        oval(sign * 74, i * 18, 5, 4, paper);
      }
    }
    box(-61, -69, 122, 138, 2, white, pine, 3);
    shape('M-48 23L-48 -32L48 -32L48 23Z', paper, ink, 3);
    line('M-47 21L0 -13L47 21', ink, 3);
    shape('M-48 -32L0 4L48 -32Z', white, ink, 3);
    shape('M0 14C-36 -10 -6 -20 0 -7C6 -20 36 -10 0 14Z', coral);
    type('한 글자', 0, 47, 23, pine);
  });
  at(744, 152, -12, () => {
    c.globalAlpha = 0.86;
    oval(0, 0, 74, 74, null, pine, 4);
    oval(0, 0, 66, 66, null, pine, 2);
    for (let i = -1; i <= 1; i++) {
      line('M79 ' + i * 16 + ' q18 -9 36 0 t36 0 t36 0', pine, 3);
    }
    type('산책 완료', 0, -11, 32, pine, 115);
    line('M-47 13H47', pine, 2);
    for (let i = -1; i <= 1; i++) sparkle(24 * i, 34, 11, pine);
  });

  // Chunky die-cut Hangul letters. Measure ink bounds, as Jua and system fallbacks differ.
  const count = letters.length;
  const advance = Math.min(294, 895 / Math.max(1, count));
  const size = [0, 333, 318, 293, 223][count];
  letters.forEach((ch, i) => {
    const x = 540 + (i - (count - 1) / 2) * advance;
    at(x, 378 + (i % 2 ? 5 : -5), [-5, 4, -3, 5][i], () => {
      c.font = size + 'px ' + font;
      c.textAlign = 'center';
      c.textBaseline = 'alphabetic';
      const m = c.measureText(ch);
      const baseline = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
      const scale = Math.min(1.3, (count <= 2 ? 244 : 225) / Math.max(1, m.actualBoundingBoxAscent + m.actualBoundingBoxDescent),
        advance * 0.91 / Math.max(1, m.actualBoundingBoxLeft + m.actualBoundingBoxRight));
      c.scale(scale, scale);
      c.lineWidth = 31 / scale;
      c.strokeStyle = '#e0cfaa';
      c.strokeText(ch, 3, baseline + 10);
      c.lineWidth = 28 / scale;
      c.strokeStyle = white;
      c.strokeText(ch, 0, baseline);
      c.fillStyle = i % 2 ? coral : pine;
      c.fillText(ch, 0, baseline);
    });
  });
  if (count < 3) {
    const x = count === 2 ? 129 : 238;
    sparkle(x, 364, 46, mango, -6);
    sparkle(x + 52, 308, 23, coral, 8);
    sparkle(1080 - x, 407, 45, coral, 7);
    sparkle(1034 - x, 464, 21, mango);
  } else {
    sparkle(92, 260, 23, mango);
    sparkle(992, 515, 20, mango);
  }

  function sunshine() {
    for (let i = 0; i < 12; i++) at(0, 0, i * 30, () => line('M0 -57V-71', mango, 8));
    oval(0, 0, 44, 44, mango);
    oval(-13, -6, 3, 5, ink);
    oval(13, -6, 3, 5, ink);
    line('M-11 6Q0 21 11 6', ink, 3);
  }
  function puppy() {
    // Windblown ears, lifted feet, a messenger bag and a red neckerchief.
    line('M-201 48l-38 4M-198 65l-23 7M-184 122l-32 12', pine, 5);
    shape('M-137 22C-204 39 -220 -24 -201 -53Q-195 -64 -184 -43Q-166 -14 -125 -20Z', white, ink, 6);
    shape('M-16 46Q19 95 -2 115C-26 136 1 158 25 132L50 84L44 52Z', '#ead5ac', ink, 6);
    shape('M-119 67Q-112 110 -72 127C-41 140 -43 116 -62 105L-71 65Z', '#ead5ac', ink, 6);
    shape('M-169 51C-178 -18 -125 -42 -39 -38L19 -48L55 31Q77 69 122 53C159 41 163 81 126 92Q72 111 29 80C-7 107 -67 108 -112 84Q-138 117 -181 112C-210 108 -218 74 -185 75Q-167 76 -169 51Z', white, ink, 6);
    line('M-120 81q18 -33 50 -18', ink, 5);
    shape('M-61 -36L-22 -37L-75 73L-97 58Z', '#b97b3f', ink, 5);
    at(-93, 16, -8, () => {
      box(-48,-31,96,66,10,mango,ink,5);
      shape('M-48 -21L0 5L48 -21V-30H-48Z', white, ink, 4);
      box(-9,-7,18,20,5,coral,ink,3);
    });
    shape('M-51 -44Q-112 -89 -149 -58L-119 -41L-137 -15L-49 -22Z', coral, ink, 5);
    shape('M-50 -63L70 -32L50 52Q-23 29 -61 -26Z', coral, ink, 6);
    line('M-35 -17L36 25', white, 5);
    shape('M80 -102Q144 -165 169 -139C181 -121 154 -91 120 -70Z', ink, ink, 5);
    shape('M-46 -39C-83 -96 -27 -154 47 -145Q116 -139 136 -78Q183 -84 169 -37C151 18 30 33 -23 -8Q-39 -20 -46 -39Z', white, ink, 6);
    shape('M-15 -126C-44 -155 -84 -143 -122 -124C-146 -112 -131 -69 -94 -61C-47 -53 -44 -115 -15 -126Z', ink, ink, 4);
    oval(147, -74, 22, 16, ink);
    oval(140, -80, 5, 3, white);
    oval(80,-85,8,13,ink);
    oval(78,-89,2,3,white);
    oval(41,-56,17,9,'#ffad8d');
    shape('M94 -22Q103 22 125 12Q142 5 125 -25Z', '#ff937c', ink, 5);
    shape('M75 -43Q101 -21 140 -44Q121 -17 102 -17Q84 -17 75 -43Z', ink, ink, 4);
    line('M114 -14l4 9', ink, 3);
  }
  function street() {
    shape('M70 834Q62 569 340 586C495 497 699 525 820 580Q1019 593 1010 835Z', sky);
    shape('M126 657Q119 622 162 627Q183 589 215 622Q255 612 259 657Z', white);
    shape('M403 617Q412 587 439 593Q470 547 500 593Q543 586 548 617Z', white);
    at(150, 560, -8, sunshine, 0.82);
    for (const [x, y, s] of [[158,744,1.03],[911,754,0.88]]) {
      at(x, y, 0, () => {
        shape('M-54 25Q-92 -5 -56 -46Q-25 -128 15 -107Q65 -95 56 -47Q114 39 17 41Q-34 45 -54 25Z', mint, pine, 5);
        line('M0 96V-56M0 -8L33 -34M0 9L-28 -21', pine, 7);
      }, s);
    }
    oval(540,836,475,76,'#c4dd97');
    oval(561,856,410,45,'#f1d9a4');
    oval(679,876,211,15,'#dbc28c');
    box(221,642,298,201,7,'#ffe8a5',ink,5);
    box(238,602,266,68,8,paper,ink,5);
    type('가 나 다', 371, 639, 43, pine, 205);
    box(248,737,135,79,4,mint,ink,5);
    line('M311 738V815',ink,4);
    line('M263 770L282 753M276 785L293 770M332 768L350 753',white,6);
    box(406,725,87,118,3,pine,ink,5);
    box(418,743,63,64,2,sky,ink,4);
    oval(422,824,5,5,mango);
    for (let i = 0; i < 7; i++) {
      const x = 202 + 48 * i;
      const top = 220 + 43 * i;
      shape('M' + top + ' 667h43L' + (x + 48) + ' 707v5a24 21 0 0 1 -48 0v-5Z', i % 2 ? paper : coral, ink, 4);
    }
    shape('M75 853Q65 812 103 808Q114 763 163 795Q215 763 224 818Q269 810 268 855Z', pine);
    shape('M842 844Q843 798 877 808Q898 758 944 797Q995 780 1008 844Z', pine);
    for (const [x,y] of [[123,820],[169,835],[206,810],[880,828],[932,804],[968,822]]) {
      at(x,y,0,() => {
        for (let i = 0; i < 5; i++) at(0,0,i * 72,() => oval(0,7,5,6,white));
        oval(0,0,5,5,mango);
      });
    }
    at(711,746,-6,puppy,0.88);
    sparkle(551,656,21,coral,5);
    sparkle(584,611,13,pine);
  }
  function snapshots() {
    const n = photos.length;
    const rows = n <= 3 ? 1 : n <= 8 ? 2 : n <= 12 ? 3 : 4;
    const cols = Math.ceil(n / rows);
    const cellW = Math.min(482, (n === 2 ? 832 : 922) / cols);
    const cellH = 362 / rows;
    const h = cellH - (rows === 1 ? 40 : 8);
    const w = cellW - 12;
    const rim = Math.min(14, h * 0.055);
    if (n === 1) {
      at(183,671,-10,sunshine,1.13);
      sparkle(223,822,29,coral);
      sparkle(125,785,14,pine);
    }
    photos.forEach((photo, i) => {
      const row = Math.floor(i / cols);
      const inRow = Math.min(cols, n - row * cols);
      const x = 540 + (i % cols - (inRow - 1) / 2) * cellW;
      const y = 725 + (row - (rows - 1) / 2) * cellH;
      const angle = (i % 2 ? 1 : -1) * (rows === 1 ? 4 : 1.4);
      at(x, y, angle, () => {
        c.shadowBlur = 14;
        c.shadowOffsetY = 7;
        c.shadowColor = '#4f39132b';
        box(-w/2,-h/2,w,h,3,white);
        c.shadowColor = 'transparent';
        const width = w - rim * 2, height = h - rim * 3;
        const ratio = Math.min(width / photo.naturalWidth, height / photo.naturalHeight);
        const sw = photo.naturalWidth * ratio, sh = photo.naturalHeight * ratio;
        box(-w/2 + rim, -h/2 + rim, width, height, 0, '#f4eedf');
        c.drawImage(photo, -sw/2, -(sh+rim)/2, sw, sh);
        at(0, -h/2, i % 2 ? 4 : -3, () => {
          c.globalAlpha = 0.85;
          const tw = Math.min(w / 3, 132);
          box(-tw/2,-rim,tw,rim*2,2,[mint,mango,'#ff927c'][i%3]);
        });
      });
    });
    if (n === 1) at(911,779,-9,puppy,0.52);
    else if (n === 2) {
      sparkle(83,636,32,mango);
      sparkle(1003,817,33,coral);
    }
  }
  if (photos.length) snapshots();
  else street();

  // A small collection of paper tiles and a legible credit for each stop.
  const step = Math.min(112, 918 / Math.max(1, pieces.length));
  const tile = Math.min(87, step * 0.86);
  pieces.forEach((part, i) => {
    const x = 540 + (i - (pieces.length - 1) / 2) * step;
    at(x, 981 + (i % 2 ? 3 : -3), [-7,4,-3,7][i%4], () => {
      box(-tile/2, -tile/2+5, tile, tile, tile*0.2, '#e1d0a8');
      box(-tile/2, -tile/2, tile, tile, tile*0.2, [mango,mint,coral,pine][i%4],white,3);
      type(part,0,0,tile*0.74,i%4 < 2 ? ink : white,tile*0.86);
    });
  });
  if (!pieces.length) {
    for (let i = -1; i <= 1; i++) at(540 + i*87,975, i*14, () => paw(i ? mint : pine));
  }
  if (stops.length) {
    const rows = Math.ceil(stops.length / 4);
    const cols = Math.ceil(stops.length / rows);
    const w = Math.min(880,922 / cols);
    const h = Math.min(58,154 / rows);
    stops.forEach(({name},i) => {
      const row = Math.floor(i / cols);
      const inRow = Math.min(cols, stops.length - row * cols);
      const y = 1125 + (row - (rows - 1) / 2) * h;
      const x = 540 + (i % cols - (inRow - 1) / 2) * w;
      if (i % cols) oval(x - w/2, y, 4, 4, coral);
      type(name, x, y, Math.min(h * 0.74, 45), ink, w - 30);
    });
  } else type('오늘도 한 글자, 한 걸음',540,1121,48,pine);
  c.setLineDash([7,11]);
  line('M83 1221H997',pine,3);
  c.setLineDash([]);
  type('데이터 출처 GenRank.com',82,1273,31,pine,450,'left');
  const edition = week ? '측정 주 ' + week.replaceAll('-', '.') : '';
  type([kind === 'api' ? '' : '연습용',edition].filter(Boolean).join('  ·  '),998,1273,31,ink,445,'right');
  return canvas;
}
