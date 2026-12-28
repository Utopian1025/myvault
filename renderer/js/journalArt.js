// 小桌上的棉麻、竹编、釉面餐盘和手绘点心。与维洛拉商铺共用同一种物资的图样。
(function(){
  'use strict';
  const P=window.PP, J=P.journal;
  const marks={
    list:'M8 5H4v16h16V5h-4M8 3h8v4H8ZM8 11h1m3 0h4m-8 5h1m3 0h4',
    craft:'M4 20 16 4C19 0 24 5 20 8ZM17 7l2-2M18 6C9 0 0 5 6 10M4 20c13 3 15-5 11-5s-2 8 6 4',
    camera:'M3 7h4l2-3h6l2 3h4v13H3ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM18 9h.1',
    minus:'M4 12h16',
    desk:'M3 14V8l2-5 5 4q2-.8 4 0l5-4 2 5v6c0 8-18 8-18 0ZM8 13v1m8-1v1m-6 2 2 1 2-1',
    picnic:'m5 10 5-7m9 7-5-7M2 10h20l-3 10H5ZM9 14v3m6-3v3',
    meal:'M2 12h20c0 11-20 11-20 0ZM7 20h10M8 9c2-3-2-3 0-6m4 6c2-3-2-3 0-6m4 6c2-3-2-3 0-6',
    field:'M12 21v-7C6 14 3 10 3 5q9 1 9 9c0-7 4-11 9-11q0 7-9 10M3 21q8-5 18 0',
    fish:'M3 12q6-8 14-3l5-3v12l-5-3q-8 5-14-3ZM7 12h.1M11 8q3 4 0 8',
    home:'M2 11 12 3l10 8M5 10v11h14V10m-9 11v-7h4v7M16 6V3h3v6',
    city:'M2 21h20M4 21V10h7v11M11 10V5l6-3v19M17 9h3v12M7 13v1m0 3v1m7-11v1m0 3v1m0 3v1',
    travel:'M3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0Zm5 4 2-6 6-2-2 6-6 2Z',
    album:'M4 4h16v16H4zM7 15l3-4 3 2 2-3 2 5H7Zm1-7h.1',
    focus:'M12 2v3M9 2h6M4 14a8 8 0 1 0 16 0 8 8 0 1 0-16 0ZM12 10v4l3 1',
    time:'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0ZM12 6v6l4 2',
    pen:'M4 20v-4L17 3l4 4L8 20Zm10-14 4 4M4 20h16',
    leaf:'M4 19C2 11 6 4 20 4c0 13-8 16-16 15Zm0 0L14 9',
    cup:'M3 8h14v5a7 7 0 0 1-14 0ZM17 9h2a3 3 0 0 1 0 6h-2M5 21h11M7 5V3m5 2V3',
    mail:'M3 5h18v14H3zM3 6l9 7 9-7M3 19l6-8m12 8-6-8',
    right:'M4 12h16m-6-6 6 6-6 6',
    close:'M6 6l12 12m0-12L6 18',
    plus:'M4 12h16M12 4v16',
    down:'m6 9 6 6 6-6',
    history:'M5 5v5h5M5 10a8 8 0 1 1 0 6M12 8v5l3 2',
    star:'M12 2l3 6.2 6.6 1-4.8 4.8 1.1 6.7L12 17.5l-6 3.2L7.2 14 2.5 9.2l6.6-1Z',
    book:'M7 3h13v18H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Zm-3 15q0-2 3-2h13M8 3v13m4-9h4m-4 4h3',
    pin:'M5 10a7 7 0 1 1 14 0q0 4-7 12-7-8-7-12ZM10 10a2 2 0 1 0 4 0 2 2 0 1 0-4 0Z'
  };
  const icon=(k,n=20)=>`<svg aria-hidden="true" class="jr-icon" width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round"><path d="${marks[k]||marks.book}"/></svg>`;
  const path=(d,fill,stroke='none',width=1.6)=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
  const ellipse=(x,y,rx,ry,fill,stroke='none',width=1.5)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
  const circle=(x,y,r,c,s,w)=>ellipse(x,y,r,r,c,s,w);
  const group=(t,body)=>`<g transform="${t}">${body}</g>`;
  const svg=(shape,box='0 0 84 84',cls='jr-drawing')=>`<svg class="${cls}" viewBox="${box}" fill="none" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${shape}</svg>`;
  const rep=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
  const rotate=(degrees,x,y,shape)=>group('rotate('+degrees+' '+x+' '+y+')',shape);
  const ink='#3d4636',brick='#c85840',cream='#fff8dc',mint='#5b9872',honey='#f3b553';
  const herb=(x,y,tilt,z=1)=>group(`translate(${x} ${y}) rotate(${tilt}) scale(${z})`,
    path('M0 0Q-6-18 1-38','none','#407253',2)+rep(5,i=>group(`translate(${-2+Math.abs(i-3)*.45} ${-6-i*6}) scale(${i%2?-1:1} 1)`,
       path('M0 0Q9 1 13-10Q1-11 0 0',i%2?'#5b8a50':'#78a049')+path('M1-1 8-6','none','#b4c977',.75))));
  const daisy=(x,y,size)=>group(`translate(${x} ${y}) scale(${size})`,
    rep(8,i=>rotate(i*45,0,0,ellipse(0,-6,2.4,5,'#fffbea','#e8d4a8',.45)))+circle(0,0,4,'#f5b342')+circle(-1,-1,1.5,'#ffe698'));
  function basket(){
    const wicker=rep(4,i=>path(`M${12+i} ${48+i*6}q31 5 ${61-2*i} 0`,'none','#ab6633',2.75)+
      path(`M${12+i} ${47+i*6}q31 5 ${61-2*i} 0`,'none','#f7c278',2.35));
    const handle=path('M17 49C16 0 68 0 67 49','none','#854d2b',6)+path('M16 49C15 1 67 1 66 49','none','#ebb261',3.4);
    return svg(handle+herb(61,53,24,.95)+circle(47,34,12,brick,ink)+circle(43,28,2.4,'#ffbd9a')+
      rotate(-25,27,32,ellipse(27,32,10,23,'#dda059','#854d2b')+path('M20 22l10 2M18 29l11 2M18 36l10 2','none',cream,3))+
      path('M9 41Q42 48 75 41L69 68Q43 81 16 69Z','#d09149','#914b26',2.2)+wicker+
      rep(7,i=>path(`M${18+i*8} 47l${3-i} 24`,'none','#bd7944',1.6))+
      path('M9 41Q42 47 75 41','none','#7f4624',8)+path('M9 40Q42 46 75 40','none','#ffcd87',5)+
      path('M33 40q6-5 24-2l11 22-21 4Z','#e86953','#ab513c')+
      path('M45 39l10 23m-4-24 10 21m-19-9 17-3m-14 9 18-3','none','#ffdac5',2.2)+daisy(66,40,.76));
  }
  const cookie=(x,y,z,angle)=>group(`translate(${x} ${y}) rotate(${angle}) scale(${z})`,
    circle(0,3,20,'#a85229',ink,1.8)+circle(0,0,20,'#efad4b',ink,1.7)+circle(-1,-1,17,'#f6c469')+
    rep(10,i=>rotate(i*36,0,0,ellipse(0,-16,1.1,1.6,'#d69543')))+
    path('M-7-7l5-3 3 5-4 3Zm11 11 6-2 2 4-5 3ZM-8 3l4 2-1 4-5-1ZM7-9l4 1-1 4H6Z','#81422d'));
  function bowl(hue,kind,topping) {
    const warm=kind==='hot';
    return path('M15 39Q18 70 42 70Q67 70 69 39Z','#68adac','#32544e',2)+ellipse(42,39,27,12,'#fdffed',ink,2)+ellipse(42,40,23,9,hue)+
      path('M20 54Q41 66 64 54','none',cream,3)+(topping||rep(5,i=>ellipse(27+i*7,39+(i%2)*4,3,2,[mint,'#fff2ad',brick][i%3])))+
      (warm?path('M33 23q4-4 0-8t0-5M44 22q-4-4 0-8t0-5M55 22q4-4 0-8','none','#cdab83',2.2):!topping?herb(52,39,34,.79):'');
  }
  const berries=(x,y,r,a,b)=>group(`translate(${x} ${y}) scale(${r})`,
    rep(6,i=>group('translate('+[-8,0,8,-4,4,0][i]+' '+[0,-2,0,7,7,14][i]+')',
      circle(0,0,4.6,i%2?a:b,ink,1)+circle(-1.3,-2,1.35,cream))));
  const cap=(x,y,a,c)=>group(`translate(${x} ${y}) rotate(${a})`,path('M-3 0Q-3 4-5 10Q0 13 5 10L3 0Z',cream,ink)+
    path('M-11 0C-10-15 9-15 11 0Q0 5-11 0Z',c,ink)+ellipse(-3,-6,2.8,1.6,cream));
  const greens=(x,y,a,c)=>group(`translate(${x} ${y}) rotate(${a})`,path('M0 1Q-13-6-7-12Q-8-20-1-17Q7-21 8-10Q13-3 0 1Z',c,'#416549')+
    path('M0 0L-2-11M-1-4L4-10','none','#e2ec9c',1.8));
  // 餐盘和照片共用同一幅菜谱插画。原料的颜色从锅里露出来，盖饭和汤也能一眼分开。
  function soup(id){
    const dots=c=>rep(7,i=>ellipse(27+i*5,38+(i%2)*5,3,2.5,c,i%2?ink:'#476545',.85));
    const swirl=path('M26 39C25 32 54 32 57 39S33 47 34 39Q36 36 47 39','none',cream,2.4);
    switch(id){
      case 'd_carrotsoup':return bowl('#f39642','hot',swirl+herb(48,40,52,.41));
      case 'd_peasoup':return bowl('#76ab53','hot',dots('#bade64')+herb(38,39,-40,.33));
      case 'd_cornsoup':return bowl('#fff1b2','hot',dots('#ffc535')+path('M34 32L47 30L51 37L37 38Z',honey,'#a76625'));
      case 'd_fishsoup':return bowl('#f6edd3','hot',greens(49,39,36,mint)+path('M22 37Q33 28 44 33L53 28V41L44 37Q35 45 22 37Z','#add6d3',ink)+circle(29,36,1.5,ink));
      case 'd_mash':return bowl('#ecc57c','hot',path('M22 38Q16 30 26 29Q25 23 33 24Q39 15 47 24Q55 21 58 31Q66 33 61 40Q40 47 22 38Z','#ffedb0','#ac7137')+
        path('M26 29Q35 34 42 29M40 38Q55 38 58 31','none','#df9f51',2)+herb(42,32,40,.41));
      case 'd_tomatoegg':return bowl('#ffd276','hot',path('M24 38Q15 27 30 26Q37 19 43 28Q50 23 56 30Q67 30 61 40L45 44Q32 46 24 38Z','#ffdc55','#ac7339')+
        rep(3,i=>rotate(-33+i*37,43,37,path('M23 26H37Q36 39 23 26Z',brick,'#8d3f28')))+path('M43 39L57 33Q57 48 43 39Z',brick,'#8d3f28'));
      case 'd_salad':return bowl('#e9ef9b','green',greens(35,40,-46,'#79bb4b')+greens(38,38,7,'#acd452')+
        greens(49,42,48,mint)+circle(47,31,7,brick,ink)+circle(45,29,2,cream)+ellipse(32,38,9,5,'#fff4e9','#d83d49',2)+circle(53,41,4,brick,ink));
      case 'd_ratatouille':return bowl('#cc7152','hot',rep(8,i=>rotate(26,20+6*i,35,ellipse(21+6*i,35+(i%3),5.5,8,['#b892ca','#cc5545','#ffcf63'][i%3],ink,1.4)))+herb(54,39,45,.39));
      case 'd_seagrapebowl':return bowl('#fffbe9','savory',ellipse(42,34,20,10,cream,'#dac38c')+berries(31,30,.75,'#79b95e','#b9d856')+
        berries(47,25,.98,'#699f49','#aaca50')+berries(55,35,.68,'#468c56','#63c378'));
      case 'd_glowstew':return bowl('#a56782','hot',cap(32,30,-15,'#67e2c8')+cap(51,29,20,'#bb99e9')+herb(39,43,54,.36));
    }
  }
  function drink(id){
    const apple=id==='applejuice',juice=id==='d_grapejuice',tea=id==='d_lavendertea';
    const tone=apple?'#d9913d':tea?'#baa0d3':juice?'#864170':'#ee665b';
    const garnish=tea?group('rotate(29 53 28)',path('M53 28V3','none',mint,2)+rep(5,i=>ellipse(i%2?50:55,7+4*i,4,3,'#a480cb','#65427c',1))):
      apple?path('M46 14Q63 4 70 20Q61 37 46 14Z','#ffedbd','#a24732',3)+
        path('M54 15Q52 6 44 8Q44 14 54 15Z','#8b9956','#596451',1.3)+ellipse(58,18,1.1,2,ink):
      juice?berries(55,52,.86,'#5f428a','#ae77c9'):
      path('M46 9L72 19Q54 38 46 9Z','#fa7378','#408751',3)+circle(55,17,1.5,ink)+circle(61,20,1.5,ink);
    return (tea?path('M60 32Q84 24 69 48Q64 53 58 50','none','#6c7182',4):path('M38 34L27 10L18 8','none',mint,4))+
      path('M19 25Q42 17 65 25L59 64Q42 72 25 64Z','#e7f2e9',ink,2)+path('M22 31H62L57 62Q42 68 27 62Z',tone)+
      ellipse(42,30,20,6,apple?'#f4c986':tea?'#f9d9c7':juice?'#ae6da1':'#ff9889')+
      rep(3,i=>circle(34+7*i,29+i%2*3,3.8,cream))+path('M29 39L31 52M32 58v1','none','#fff5e0',3)+garnish;
  }
  function special(id){
    switch(id){
      case 'jerky':return rep(3,n=>rotate(10-n*17,42,42,group(`translate(${n*13} 0)`,
        path('M19 20L28 15L34 25L30 63L21 67L18 54Z','#a75039',ink,1.8)+
        path('M22 24L21 43M28 28L25 58','none','#f0a56e',2))));
      case 'flatbread':return rep(2,n=>group(`translate(${n*6} ${-n*12})`,
        ellipse(39,53,28,14,'#bb6e27',ink,2)+ellipse(39,49,28,14,'#ffd264',ink,2)+
        rep(8,i=>ellipse(20+5*i,46+(i%3)*3,2.3,1.5,i%2?'#ffa437':'#cb8027'))));
      case 'jam':case 'pickle':{
        const jam=id==='jam';
        return path('M23 22H61L66 32V61Q42 74 18 61V32Z','#e2f0dd',ink,2)+
          path('M21 34Q39 40 63 34V59Q42 68 21 59Z',jam?'#ce394a':'#abbb5b')+
          path('M20 16Q41 11 64 16V25Q42 31 20 25Z',jam?'#ee7561':mint,ink,2)+
          rep(6,i=>path('M'+(25+6*i)+' 17v6','none',cream,2))+
          (jam?ellipse(43,48,13,10,cream)+circle(43,48,6,brick)+herb(44,45,60,.28):
            rep(3,i=>rotate(i*27-20,42,46,ellipse(31+10*i,45,5,14,'#659340',ink,1.3))))+
          path('M26 34V52','none','#fff9d58c',3);
      }
      case 'seeds':return bowl('#dfbc91','green',rep(9,i=>rotate(20*(i%3)-19,25+4*i,33+i%2*4,
        ellipse(25+4*i,33+i%2*4,3.4,7,'#595341',ink,1)+ellipse(25+4*i,33+i%2*4,.9,6,cream))));
      case 'treefruit':return circle(42,45,23,'#e6984e',ink,2)+path('M42 25Q43 17 32 13','none',ink,3)+greens(42,24,47,mint)+ellipse(32,37,4,6,cream);
      case 'smoked_fish':return rotate(-17,42,42,path('M11 43Q28 15 60 38L72 29V55L60 48Q32 66 11 43Z','#ac5c37',ink,2)+
        path('M27 32Q37 43 28 54M41 34L35 49M51 37L46 50','none','#f4bc6a',3)+circle(23,41,2,ink))+
        path('M27 25q-5-4 0-8t0-7M39 21q4-5 0-9','none','#a4988a',2);
      case 'dried_fish':return rep(3,n=>rotate(-15+n*12,42,42,group(`translate(${n*15} 0)`,
        path('M27 16Q13 32 24 55L20 67L35 65L30 55Q42 26 27 16Z','#ca945e',ink,1.7)+
        path('M22 33L31 37M22 40L31 44','none',cream,2)+circle(26,26,1.5,ink))));
      case 'd_onigiri':return path('M14 56C17 40 33 12 42 12S68 43 70 56Q73 68 43 67Q11 68 14 56Z','#fffbe3',ink,2)+
        rep(4,i=>rotate(i*39-59,42,43,ellipse(42,25,1.4,2.8,'#cfae78')))+path('M31 43H53V67H31Z','#344942',ink)+path('M36 47V61M41 47V58','none',mint,2);
      case 'd_pumpkinpie':return path('M12 40L48 17L72 42V58L14 64Z','#da8044',ink,2)+path('M12 40L48 17L72 42L14 47Z','#ffad3b','#ae5e25')+
        path('M16 59L69 54M16 42L47 21L69 41','none','#f3c26a',5)+path('M30 34L44 38L55 30M44 25L61 39M23 43L50 25','none','#fff0b4',3)+circle(42,31,5.7,cream);
      case 'd_blueberryjam':return rotate(-9,42,41,path('M21 38C-5 8 80 7 63 37V66H21Z','#d68a45',ink,2)+
        path('M25 35C12 14 69 14 59 35V61H25Z','#fff0b4')+path('M28 32Q42 21 55 32V54Q45 61 29 54Z','#90437b')+berries(43,39,.9,'#6f73bd','#494b79')+herb(50,34,52,.45));
      case 'd_flowerjelly':return ellipse(42,61,29,8,'#a6d8cf',ink,2)+path('M16 56L22 25Q43 14 62 25L68 56Q46 68 16 56Z','#ed8698',ink,2)+
        ellipse(42,25,20,7,'#ffbcc3','#a7515c')+path('M27 34L24 46','none',cream,3)+daisy(45,42,.89)+daisy(33,21,.55)+herb(43,24,53,.46);
      case 'mushroom':case 'p_glowshroom':return group('translate(-33 -20) scale(1.8)',cap(35,35,-16,id==='mushroom'?'#cc8862':'#76dcd9')+cap(49,36,22,id==='mushroom'?'#e7b078':'#bc91db'));
      case 'p_seagrape':return herb(42,28,53,.6)+berries(42,31,1.94,'#588e48','#9cca47');
      case 'applejuice':case 'd_grapejuice':case 'd_melonslush':case 'd_lavendertea':return drink(id);
      default:return soup(id);
    }
  }
  function baked(id){
    const fruit=id==='d_berrycake'||id==='cake';
    if(fruit)return path('M14 40L45 20L70 38V62Q39 70 14 62Z','#e4a756',ink,2)+
       path('M14 49Q41 56 70 49V56Q43 63 14 56Z','#fff2d2')+
       path('M14 40L45 20L70 38Q64 47 54 44Q42 49 30 44Q20 48 14 40Z','#ffedc8',ink,1.5)+
       circle(43,28,8,'#dd503b',ink)+path('M41 21q2-8 9-10','none','#447455',2.8)+herb(48,23,71,.44);
    return rep(3,i=>ellipse(42,52-i*7,27,10,i===2?'#edb355':'#c97c42','#714027',1.5))+
      path('M26 37q17-7 35-2l2 8q-4 13-9 7t-8-4q-3 8-5 0l-10-4Z','#b97836')+
      path('M36 29l14 2-3 8-14-3Z','#ffee9b','#cd8838');
  }
  function food(id) {
    if(P.METRO?.goods[id])return P.METRO_ART.item(id);
    const crop=P.LIFE.PL[id]&&P.METRO_ART.crop(id);
    if(crop)return crop;
    const kind=J.picnic.flavor(id);
    let art=special(id);
    if(art)return svg(ellipse(42,70,26,4,'#372e241c')+art);
    if(id==='biscuit')art=cookie(33,44,.97,-10)+cookie(53,46,.95,10)+cookie(42,30,.87,30);
    else if(id==='tuna')art=path('M19 30h46l-3 31q-19 9-40 0Z','#74b5bf',ink,2)+
      path('M21 38q21 6 43 0l-1 15q-21 6-41 0Z',cream)+ellipse(42,30,23,8,'#d8e6ce',ink,2)+
      ellipse(42,30,10,3,'#a0c5bc',ink)+path('M29 47q6-8 17-2l6-3v10l-6-3q-11 6-17-2Z',brick);
    else if(kind==='savory')art=rotate(-22,42,45,path('M12 40Q34 15 59 38L73 29L72 57L59 49Q34 69 12 40Z',/smoked|grilled|dried/.test(id)?'#dd9248':'#81babb',ink,2)+
      path('M31 31q5 12-2 20M43 33l-4 12M50 35l-3 12','none',cream,2.5)+circle(22,39,2.2,ink));
    else if(kind==='bake')art=baked(id);
    else if(/fruit|melon|grape|berry/.test(id))art=bowl('#ec8b67',kind);
    else art=bowl(/pea|green|pickle|salad/.test(id)?'#aad776':/tomato/.test(id)?'#ed7e53':'#f3ba4b',kind);
    return svg(ellipse(42,70,26,4,'#372e241c')+art);
  }
  // 场景边缘的花枝和竹篮随手绘餐垫一起缩放。桌面极简模式也能留出眼前的世界。
  function mat(){
    const tassels=rep(55,i=>path(`M${27+i*10.1} 151l${-3+i*.11} 8`,'none',i%2?'#f9e0b5':'#dca67b',3));
    const cloth=path('M73 20Q76 16 90 16H511Q525 16 528 20L580 142Q585 153 564 153H36Q16 153 20 142Z','#ffedcb','#b35d3c',2.1);
    const bands=rep(16,i=>path(`M${90+i*28} 17l${-44+i*5.9} 134`,'none','#d96d5670',12))+
      rep(8,i=>path(`M${75-i*7.8} ${20+i*18}h${450+i*15.6}`,'none','#d85a4a6c',8));
    const wrap=`<g><path d="M80 23H519L568 145H32Z" fill="none" stroke="#fffbdf" stroke-width="2" stroke-dasharray="4 4"/></g>`;
    const flask=rotate(8,505,66,path('M490 21h27v12l8 10v42q-21 9-42 0V43l7-10Z','#8bc8b4','#3d6755',2)+
      path('M489 19q14-4 29 0v9q-14 4-29 0Z','#c58a48','#925428')+path('M484 53q20 4 40 0v19q-21 6-40 0Z','#fef0c9')+
      path('M490 39v40','none','#c0ebd5',3)+herb(502,70,24,.45));
    return svg(tassels+cloth+bands+wrap+herb(79,64,-36,1.4)+daisy(58,35,.85)+daisy(47,58,1.1)+
      herb(534,120,52,1.35)+daisy(542,97,.84)+flask+herb(489,125,-35,1)+daisy(498,107,.7)+
      path('M120 55l-18 66M113 47l-5 16q10 9 16 2l6-15m-9 0-4 14','none','#965834',6)+
      path('M120 55l-18 66M113 47l-5 16q10 9 16 2l6-15m-9 0-4 14','none','#f5c87b',3)+
      path('M465 66l13 55','none','#905331',7)+path('M465 66l13 55','none','#e8af61',4)+
      rotate(-12,462,56,ellipse(462,56,9,16,'#e9b66c','#a76238',2)+ellipse(461,55,6,11,'#cc8947')),
      '0 0 600 165','jr-mat');
  }
  // 手记上的家徽。古树穿过甲板，双塔一青一陶；下沿留出温室、浮桥、垂藤与瀑口。
  // 只在手记中绘一次，避免正文刷新时反复构造路径。
  function homeStamp(){
    const wood='#674634',ash='#896345',sun='#f3cb80';
    const house=(x,y,k,roof,glint)=>group(`translate(${x} ${y}) scale(${k})`,
      path('M-24 1V51Q-2 61 24 51V1Z','#efd7ac',wood,2)+
      path('M-22 4V50L-10 54V7L15 5V53L23 50V2','#ad81624d')+
      path('M-24 22Q0 30 24 22M-23 26Q0 35 24 26M-12 1V54M12 1V54M-23 33l10 15M23 33L12 49','none',wood,2.4)+
      rep(3,j=>group(`translate(${(j-1)*16} ${j===1?14:11})`,
        path('M-4 9V2a4 4 0 0 1 8 0v7Z',sun,wood,1.5)+path('M0-1V9M-4 3H4','none',ash,1)))+
      path('M-7 55V43a7 7 0 0 1 14 0v12Z','#5c4538',wood,1.6)+
      path('M-30 0Q-9-11 0-37Q6-15 30 0Q0 15-30 0Z',roof,wood,2)+
      path('M0-35Q-7-13-23 2L-16 5Q-5-11 0-35Z',glint)+
      path('M-24-3Q0 8 24-3M-15-12Q0-6 15-12M0-35V-44','none',glint,1.45)+
      path('M0-44l12 4-12 2Z','#bb653e',wood,.9));
    const tuft=(x,y,r,c)=>group(`translate(${x} ${y}) scale(${r})`,
      path('M-23 6Q-31-5-16-8Q-17-17-6-13Q2-24 10-13Q18-18 18-9Q30-8 24 4Q27 15 11 12Q5 20-6 12Q-23 17-23 6Z',c)+
      path('M-23 6Q-14 13-8 6Q-3 12 6 6Q12 11 23 3Q24 14 11 12Q5 20-6 12Q-23 17-23 6Z','#233e394b')+
      path('M-19-5q4-5 9-2m7-6q6-4 9 0m4 8 5-2','none','#f2dc8e79',2.2));
    const cloud=(x,y,k)=>group(`translate(${x} ${y}) scale(${k})`,
      path('M0 0Q3-7 15-6Q16-17 26-12Q37-24 50-8Q65-10 67 0Z','#fff5d8bc'));
    const ground=path('M38 101 50 132 83 141 123 150 155 157 178 143 213 137 245 117 255 96Z','#79645c',wood,1.7)+
      path('M47 110 64 132 82 137 83 120 102 144 132 148 113 117M151 150l15-27 16 15 20-18 23 8-15 10-35 8Z','#51494a')+
      ellipse(147,100,110,27,'#849153',wood,2)+ellipse(142,95,97,19,'#b5b26a')+
      path('M226 112q8 2 16-4 13 22 7 55h-15q10-27-8-51Z','#99c4cb')+
      path('M232 112q16 24 5 49m3-49q10 23 7 36','none','#d5e6d6',2);
    const trunk=path('M101 110Q141 89 126 48L100 22 131 33 143 12 155 38 205 17 182 49Q151 79 182 109Z','#826045',wood,3)+
      path('M143 47q11 26-8 49m12-43q12 17 5 39m8-49 19-11','none','#ac8252',3)+
      path('M109 72Q154 81 184 64l-2 10Q151 92 109 81Z','#d6a060',wood,1.7);
    const balloon=group('translate(58 98)',ellipse(0,-6,12,15,'#b57353',wood,1)+
      path('M-1-20Q-11-5-1 9H4Q12-5 3-20Z','#efba69')+
      path('M-5 8l2 7h6l3-7M-4 15h8v4h-8Z',wood,wood));
    const bridge=path('M68 114Q109 127 155 122L216 110v8l-59 10Q111 134 68 121Z','#c68b53',wood,1.6)+
      path('M67 108Q109 121 154 116L218 104','none',wood,2)+
      rep(11,j=>path(`M${68+j*15} ${106+Math.round(9*Math.sin(j*.34))}v9`,'none',wood,1.8));
    return svg(path('M0 0H300V160H0Z','#9fbfc6')+circle(232,35,20,'#f6dfaa')+
      cloud(-21,43,1.4)+cloud(233,65,1.4)+cloud(14,66,.58)+
      path('M0 104 31 64 55 99 85 77 143 102 190 80 232 106 278 65 300 88V160H0Z','#749798')+
      cloud(-31,144,2.1)+cloud(207,150,1.9)+ground+trunk+
      house(103,54,.91,'#356467','#769d90')+house(214,71,.67,'#516171','#83969e')+
      [[113,22,.86,'#6e834b'],[161,15,1.25,'#859552'],[202,29,1.16,'#677c45'],[135,32,1.1,'#7e944d'],
       [169,38,.96,'#5d733f'],[136,15,.83,'#93a652'],[194,18,.68,'#909a52'],[235,46,.6,'#677c4d'],
       [116,44,.77,'#647b43'],[62,87,.64,'#688343'],[218,96,.62,'#637845']].map(a=>tuft(...a)).join('')+
      house(173,67,1,'#a64f3a','#cc8248')+house(111,89,.66,'#b16945','#e9a576')+
      balloon+bridge+rep(6,i=>path(`M${83+i*24} ${i>3?122:126}q-4 9 1 ${7+(i*11)%12}`,'none','#526444',2))+
      path('M247 20q4-2 7 3 2-5 8-5m0 13q3-2 6 1 2-4 6-4','none','#455955',1.8),'0 0 300 160');
  }
  // 谷中手艺没有独立的外景画片。用同一本手记里的彩墨和暖灰纸，画读者到了现场能认出的路标。
  const impressions={};
  function valley(id){
    if(impressions[id])return impressions[id];
    const ground=id==='meadow',wood=id==='undergrove';
    const sky=ground?'#e8d6aa':wood?'#abbbaa':'#273b4c';
    let pic='<rect width="300" height="160" rx="5" fill="'+sky+'"/>';
    if(ground){
      pic+=circle(203,41,24,'#f8ebc6')+
        path('M0 73L37 42 62 50 81 36 122 63 154 54 199 77 254 45 300 54V151H0Z','#91a397')+
        path('M0 72Q49 51 107 77T227 76Q262 64 300 69V160H0Z','#748767')+
        path('M0 93Q84 74 178 80Q220 82 251 80Q213 92 181 92Q118 96 0 122Z','#bdab6a')+
        path('M300 82Q209 96 159 105Q116 113 34 121L0 139 300 155Z','#929456')+
        path('M0 143Q45 112 125 109T300 87V93Q224 107 153 113T0 156Z','#d8bb7b')+
        path('M0 132Q54 110 140 130T300 111V160H0Z','#525e42');
      for(let k=0;k<15;k++){
        const x=9+k*20,y=133+12*Math.sin(2.4*k);
        pic+=herb(x,y+26,-32+17*Math.sin(k),.53);
        pic+=group('translate('+x+' '+y+') rotate('+(12*k)+')',
          rep(6,j=>rotate(j*60,0,0,ellipse(0,5,3,6,['#ce755c','#ddaf52','#899cbe'][k%3])))+
          circle(0,0,3.35,'#f3cf85','#8f6847',.56));
      }
      pic+=path('M129 39q7-3 12 3 2-7 10-8m-36 13q6-2 8 2 2-5 7-6','none','#716553',1.6);
    }else if(wood){
      pic+=path('M0 20L31 23 32 80 63 99 79 16 88 13 87 58 100 77 107 56 111 89 131 102 179 64 193 26 191 79 218 67 227 20 238 92 300 41V160H0Z','#738775')+
        path('M0 0H300V32Q269 53 227 37Q201 13 149 31T60 65L0 83Z','#506855')+
        path('M0 159V0H31Q50 14 36 61Q101 51 138 0H150Q127 40 68 69Q46 84 74 107Q122 150 172 128T300 73V160Z','#3a4c46')+
        path('M300 0H282Q276 42 261 78L226 107Q252 100 271 83L300 76Z','#31433d')+
        path('M30 134Q52 96 104 101L251 87Q271 91 275 108L129 146Z','#72553f','#423f33',2.2)+
        path('M52 115Q72 93 119 98L256 85Q269 89 269 93L119 110Z','#879852')+
        rep(8,k=>herb(22+36*k,148+8*Math.cos(k*1.4),-45+k*11,.674));
      for(let k=0;k<9;k++){
        const x=68+k*20,y=107-19*Math.sin(1.58*k)-k*2.3;
        pic+=group('translate('+x+' '+y+') rotate('+(17*Math.sin(k*2.36))+')',
          path('M-3 20Q1 10 -2 -2L2 -4Q5 14 3 21Z','#b5b188')+
          path('M-14 2Q-6 -20 7 -12Q14 -9 16 1Q3 6 -14 2Z',k%3?'#b56d4e':'#749392','#594939',.92)+
          ellipse(1,1,13,3,'#dbd298'));
      }
      pic+=rep(19,k=>circle(36+(k*127)%245,19+(k*97)%74,.61+k%3*.34,'#ebdfa1'));
    }else{
      pic+=path('M0 0H300V74L262 63 243 17 218 20 213 47 190 26 141 42 109 89 90 15 66 10 38 89 0 94Z','#152836')+
        path('M0 54L19 103 51 45 62 95 85 85 116 107 168 83 195 96 247 54 267 37 276 74 300 12V139H0Z','#3c5962')+
        path('M0 93Q77 106 123 98T300 87V160H0Z','#496d74')+
        rep(19,i=>path('M'+((i*87)%280)+' '+(108+(i*17)%47)+'h'+(4+i%4*4),'none',i%4?'#7b958d':'#98b8ab',1.3));
      for(let k=0;k<3;k++)pic+=group('translate('+(87+61*k)+' '+(125-5*k)+')',
        path('M-28 0L-21 -42 -14 '+(-63-k*14)+' -3 '+(-76-k*14)+' 16 '+(-60-k*14)+' 21 -28 28 0Z','#435267','#263947',2)+
        path('M2 -3V'+(-58-k*13)+'L-3 '+(-76-14*k)+' -14 '+(-62-14*k)+' -21 -42 -14 -43 -14 0Z','#667c83')+
        rep(k+1,i=>path('M-17 '+(-27-i*8)+'q16 6 34 -2','none','#a9cebe',2.6))+
        ellipse(-1,5,29,3,'none','#7ea79e',1.6));
      pic+=path('M0 89L62 134 93 141 118 160H0ZM300 76L276 122 227 160H300Z','#213442')+
        rep(17,k=>circle(45+(k*67)%216,10+(k*97)%58,.56+k%3*.37,'#d2cc9e'));
    }
    return impressions[id]=svg(pic,'0 0 300 160','jr-scene');
  }
  let stamped;
  function scene(id) {
    if(id==='castle')return stamped||(stamped=homeStamp());
    // 与传送门共用实景画片。
    if(J.depth(id))return valley(id);
    const route=J.placeOK(id)?id:'forest';
    return `<img class="jr-scene" alt="" draggable="false" src="art/routes/${route}.webp">`;
  }
  function portrait(canvas,pet) {
    if(!canvas||!pet)return;
    const d=pet.d||pet,sp=d.species||d.sp;
    const colors=P.SPR.PAL[sp];
    if(!colors)return;
    const pal=pet.pal || (d.custom?P.SPR.customPal(sp,d.custom):null) || (d.shiny&&!d.coatOverride&&colors.shiny) || colors[d.coat] || Object.values(colors)[0];
    const hat=P.econ.ITEMS[d.outfit]?.kind==='hat'?d.outfit:null;
    const buf=P.SPR.drawPet({species:sp,pal,coatKey:d.coat,custom:d.custom,hat,portrait:true,facing:1,anim:'sit',
      t:0,eyes:'happy',mouth:'smile',look:[0,0],blush:true});
    const c=canvas.getContext('2d');
    c.clearRect(0,0,canvas.width,canvas.height);
    P.SPR.blit(c,buf,6,6,3);
  }
  // 只取漫游中游戏自己绘制的画布。二维桌面沿用游戏自带地点插画。
  const photoW=336,photoH=166,clamp=(v,min,max)=>Math.max(min,Math.min(v,max));
  function frame({x=.5,y=.44,zoom=1}={}){
    if(!P.G.isle || !P.isle.fpOn())return null;
    const v=P.isle.rect();
    if(!v?.vw || !v?.vh)return null;
    const left=Math.max(0,v.vx0),top=Math.max(0,v.vy0);
    const width=Math.min(P.G.W,v.vx1)-left,height=Math.min(P.safeB?.()||P.G.H,v.vy1)-top;
    if(width<96||height<88)return null;
    const ratio=photoH/photoW;
    // 画框下方始终留出快门的位置，缩放后仍可以拖到四角。
    const available=height-51;
    const w=Math.min(width-12,(available-6)/ratio,Math.min(width*.76,height*1.08)/clamp(zoom,.8,2.2));
    const h=w*ratio,dx=width-w-12,dy=available-h-6;
    return {width,height,left,top,w,h,dx,dy,x:6+clamp(x,0,1)*dx,y:6+clamp(y,0,1)*dy};
  }
  function shot(settings){
    const f=frame(settings);
    if(!f)return '';
    const stage=document.getElementById('stage');
    if(!stage || !stage.width || !stage.height)return '';
    const cv=document.createElement('canvas');
    cv.width=photoW;cv.height=photoH;
    const x=f.left+f.x,y=f.top+f.y,sx=stage.width/P.G.W,sy=stage.height/P.G.H;
    try {
      const c=cv.getContext('2d');c.imageSmoothingQuality='high';
      c.drawImage(stage,x*sx,y*sy,f.w*sx,f.h*sy,0,0,cv.width,cv.height);
      const picture=cv.toDataURL('image/webp',.78);
      return J.picnic.imageData(picture)?picture:cv.toDataURL('image/webp',.56);
    }catch {return '';} // 画布不可读时，仍可照常吃饭并留下地点插画。
  }
  // 观察纪念照只取当前三维场景的颜色画布。准星和小地图绘在舞台上，不能印进照片。
  function worldShot(){
    const src=P.g3?.canvas?.();
    if(!src?.width||!src?.height)return '';
    const cv=document.createElement('canvas');
    cv.width=photoW;cv.height=photoH;
    const w=Math.min(src.width*.97,src.height*1.27),h=w*photoH/photoW;
    try{
      const ctx=cv.getContext('2d');ctx.imageSmoothingQuality='high';
      ctx.drawImage(src,(src.width-w)/2,(src.height-h)/2,w,h,0,0,cv.width,cv.height);
      const data=cv.toDataURL('image/webp',.83);
      return J.picnic.imageData(data)?data:cv.toDataURL('image/webp',.62);
    }catch{return '';}
  }
  J.art={icon,basket,mat,scene,food,portrait,frame,shot,worldShot};
})();
