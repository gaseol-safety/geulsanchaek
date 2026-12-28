// Tiny pixel scenery. Coordinates are logical pixels, drawn without antialiasing.
export function skyline(phone=false){
 let seed=3721, paths={};
 const n=m=>Math.floor(((seed=(1664525*seed+1013904223)>>>0)/4294967296)*m);
 let layers='';
 const box=(x,y,w,h,color)=>{if(w>0&&h>0)paths[color]=(paths[color]||'')+'M'+x+' '+y+'h'+w+'v'+h+'h-'+w+'Z'};
 const flush=()=>{layers+=Object.entries(paths).map(([k,v])=>'<path fill="'+k+'" d="'+v+'"/>').join('');paths={}};
 const star=(x,y,s,c)=>{box(x-s,y,2*s+1,1,c);box(x,y-s,1,2*s+1,c)};
 const circle=(x,y,r,c)=>{for(let dy=-r;dy<=r;dy++){const l=Math.round(Math.sqrt(r*r-dy*dy));box(x-l,y+Math.round(dy*(phone?.53:1)),2*l+1,1,c)}};
 const W=640, H=243;
 const palette=['#152135','#19263b','#233048','#323552','#483754','#623956','#7f405b','#9c4859','#b54d58','#d45a53','#eb7056','#fe8d5e','#ffb871','#f8b674','#e98357','#75354b'];
 palette.forEach((c,j)=>box(0,j*16,W,17,c));flush();
 for(let i=0;i<345;i++)box(n(W),n(177),1,1,['#ea9b9d','#534258','#d3b6ff','#ae747c'][n(4)]);
 for(let [x,y] of [[43,47],[164,121],[485,60],[413,37],[204,74],[542,33],[73,107],[574,88],[200,142],[463,113],[259,31],[378,120]])star(x,y,n(2)+1,'#ffedbf');
 circle(518,81,29,'#dd93ea14');circle(518,81,23,'#fdd1ee22');circle(518,81,18,'#ffd095');circle(517,79,16,'#fff0af');
 box(506,74,6,3,'#ffdc9b');box(504,77,4,3,'#ffdc9b');box(521,89,5,3,'#ffdc9b');box(525,86,3,3,'#ffdc9b');
 flush();
 for(let i=0;i<24;i++){
  const x=n(685)-34,y=100+n(80),w=20+n(61);
  for(let j=0;j<5;j++){
   const xp=x+n(w),l=n(12)+6,h=n(6)+1;box(xp,y-h,l,h,y>141?'#f69472':'#a34862');box(xp+3,y-h-2,l-6,2,y>141?'#fdc584':'#d76265')
  }
  box(x-5,y,w+18,2,y>141?'#ffca86':'#aa455d');box(x+8,y+4,w-10,1,'#e07772');flush();
 }
 // Seoul tower and its ridgeline
 for(let x=0;x<265;x+=3){let top=Math.round(151+Math.abs(x-122)*.36+4*Math.sin(x/14))+n(2);box(x,top,3,221-top,'#74445a')}
 box(121,91,4,70,'#422b74');box(122,90,1,68,'#dd89da');box(120,132,6,21,'#432978');box(119,146,8,10,'#342068');
 box(122,52,1,42,'#51387a');box(121,66,3,18,'#d685ae');box(121,66,3,4,'#56368e');box(121,75,3,5,'#56368e');box(120,80,5,4,'#f380ad');
 box(118,82,10,12,'#442777');box(116,87,14,5,'#281958');box(115,85,16,3,'#483181');box(115,86,16,1,'#ffd397');box(117,89,12,1,'#ff7a93');box(119,82,8,1,'#ff9fb6');
 star(122,52,1,'#ff85a4');flush();
 for(let l=0;l<3;l++){
  let x=-1;
  while(x<W){
   const w=7+n(9+l*10),mid=Math.abs(x-320);
   let y=179+l*16-n(20+l*6)-Math.round(Math.max(0,mid-180)*.25);
   if(Math.abs(x-120)<18)y+=10;
   const wall=['#825566','#573b5f','#28203b'][l],side=['#a05a6a','#764063','#353149'][l];
   box(x,y,w,H-y,wall);box(x,y,Math.max(2,w>>2),H-y,side);box(x,y,w,1,'#ffa677');
   if(n(3)){box(x+2,y-4,w-5,4,wall);box(x+3,y-4,w-6,1,side);}
   if(n(2)){box(x+4,y-9,1,8,wall);box(x+4,y-10,1,1,'#ff5b87')}
   for(let i=2;i<w-1;i+=4)for(let z=y+4;z<236;z+=5){
    const light=['#9d69df','#4b4d9a','#eb85c6','#ffb789','#9880dc','#9275fa','#ffe0a5'][n(7)];
    if(n(3))box(x+i,z,2,2,n(3)===1?light:['#a76e75','#955568','#524667'][l]);
   }
   if(l>0&&n(4)===0){box(x+w-4,y+1,5,23,'#241957');box(x+w-3,y+2,3,20,n(2)?'#ec6baf':'#675be7');for(let u=0;u<3;u++)box(x+w-3,y+5+u*5,2,2,'#ffd5b8')}
   flush();x+=w+n(3)
  }
 }
 for(let flip=0;flip<=1;flip++){
  const rect=(x,y,w,h,c='#161237')=>box(flip?640-w-x:x,y,w,h,c);
  for(let x=0;x<167;x++){
    let d=Math.round(0.0015*x*(167-x));
    rect(x,78+flip*5+d+Math.round(x*.26),1,1);rect(x,83+flip*5+d+Math.round(x*.23),1,1)
  }
  rect(46,64,4,173);rect(47,69,1,160,'#392369');rect(37,80,23,2);rect(39,87,18,2);
  for(let i=40;i<59;i+=7){rect(i,76,2,5);rect(i,75,2,1,'#63438d')}
  rect(44,93,9,11);rect(51,93,2,10,'#9551ab');rect(36,139,8,11);rect(38,141,4,6,'#ffb76e');
  rect(0,199,95,34);rect(0,196,96,3,'#5e3e93');for(let x=5;x<90;x+=8)rect(x,204,4,9,'#352864')
 }
 flush();
 for(let x=0;x<640;x+=23){box(x,202,2,30,'#18143f');box(x,201,2,1,'#9e70c4')}
 box(0,204,640,2,'#24164a');box(0,205,640,1,'#4e3784');box(0,217,640,1,'#24164a');
 box(0,232,640,11,'#44314b');box(0,231,640,2,'#251c35');box(0,233,640,2,'#e0806a');box(0,235,640,3,'#6e4057');
 for(let x=0;x<640;x+=26){box(x,233,1,5,'#352255');box(x-8,238,1,5,'#251948')}
 flush();
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 243" preserveAspectRatio="none" shape-rendering="crispEdges">'+layers+'</svg>'
}

const sprites=[
['         ####   ','        #wwww#  ','       #www#w#  ','      #wwww##   ','    ###ww##     ','   #ooo##       ','  #oyyooo#      ',' #oyyoooro#     ','#oyoooorrr#     ','#ooooorrr#      ','#roorrrr#       ',' #rrrrr#        ','  #####         '],
['    #######    ','  ##yyyyyyy##  ',' #yywyyywyyyy# ','#oyyyywyyyyyyo#','#ooooooooooooo#',' ############# ','#gg#g#gggg#g#g#','##rrryyyyrrrr##',' #bbbyyybbbbb# ','#bbbbbybbbbbbb#',' ############# ','#oyyyyyyyyyyyo#',' #ooooooooooo# ','  ###########  '],
['      ######## ','    ##ooyyyyyy#','  ##ooyyyyyyoo#',' #ooyyrryyoooy#',' #oyyrrrryoyyy#',' #oyyyrryyyry# ','#ooyggyyyyrry# ','#oyyyyyyyyyy#  ','#oyyrryygyyy#  ','#oyrrrryyyy#   ','#oyyrryyy##    ','#oyyyyy##      ',' #yyy##        ',' #y##          ','  #            '],
['   #########   ','  #wwwwwwwww#  ',' #wwwwwwwwwww# ','#wwwwwwwwwwwww#',' ############# ',' #ooooooooooo# ',' #ooooooooooo# ',' #bbbbbbbbbbb# ','  #bbbyyybbb#  ','  #bbyybyybb#  ','  #bbbyyybbb#  ','  #bbbbbbbbb#  ','  #ooooooooo#  ','   #ooooooo#   ','    #######    ']
];
export function food(i){
 const colors={'#':'#201332',y:'#ffde66',o:'#ed8c42',r:'#d74936',b:'#844042',w:'#fff3db',g:'#84d33c'};
 let s='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">';
 sprites[i].forEach((line,y)=>[...line].forEach((p,x)=>{if(colors[p])s+='<path fill="'+colors[p]+'" d="M'+x+' '+(y+1)+'h1v1h-1z"/>'}));return s+'</svg>'
}
