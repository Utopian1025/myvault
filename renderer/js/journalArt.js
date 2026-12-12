// 小桌上的棉麻、竹编、釉面餐盘和手绘点心。与澄湾商铺共用同一种物资的图样。
(function(){
  'use strict';
  const P=window.PP, J=P.journal;
  const marks={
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
  function bowl(hue,kind) {
    const warm=kind==='hot';
    return path('M15 39Q18 70 42 70Q67 70 69 39Z','#68adac','#32544e',2)+ellipse(42,39,27,12,'#fdffed',ink,2)+ellipse(42,40,23,9,hue)+
      path('M20 54Q41 66 64 54','none',cream,3)+rep(5,i=>ellipse(27+i*7,39+(i%2)*4,3,2,[mint,'#fff2ad',brick][i%3]))+
      (warm?path('M33 27q5-5 0-10t0-8M44 26q-5-5 0-10t0-9M55 26q5-5 0-10','none','#fff4cf',3):herb(52,39,34,.79));
  }
  function baked(id){
    const fruit=/berry|cake|pumpkin|jelly/.test(id);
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
    const kind=J.picnic.flavor(id);
    let art='';
    if(id==='biscuit')art=cookie(33,44,.97,-10)+cookie(53,46,.95,10)+cookie(42,30,.87,30);
    else if(/tuna|jerky/.test(id))art=path('M19 30h46l-3 31q-19 9-40 0Z','#74b5bf',ink,2)+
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
  function scene(id) {
    if(id==='castle'){
      return svg(path('M0 0H300V160H0Z','#c3ded5')+circle(229,34,22,'#ffedb3')+
        path('M0 98L62 29 101 67 162 24 244 91 263 66 300 97V160H0Z','#93b5aa')+
        path('M0 110L44 70 112 112 204 57 300 117V160H0Z','#6b9685')+
        path('M0 152Q119 100 300 139V160H0Z','#91b271')+
        path('M94 139Q141 115 125 9H177Q169 123 214 140L156 134Z','#926442')+
        ellipse(161,3,109,39,'#47805f')+ellipse(127,3,105,31,'#63955c')+ellipse(212,0,70,22,'#84a356')+
        rep(3,i=>group(`translate(${60+i*55} ${80-28*(i%2)})`,
         path('M0 10H56V52H0Z','#f5dcb2','#744f39',2)+path('M-6 13Q24-39 62 13Z','#cc7c54','#834f36',2)+
         path('M19 52V32a9 9 0 0 1 18 0v20Z','#5c5640')+
         rep(2,j=>path(`M${5+j*37} 23h8v12h-8Z`,'#ffd370','#905839',1.5))))+
        herb(27,157,-10,1.45)+herb(256,159,21,1.75)+daisy(231,140,.87),'0 0 300 160');
    }
    // 与传送门共用实景画片。
    const route=J.placeOK(id)?id:'meadow';
    return `<img class="jr-scene" alt="" draggable="false" src="art/routes/${route}.webp">`;
  }
  function portrait(canvas,pet) {
    if(!canvas||!pet)return;
    const d=pet.d||pet,sp=d.species||d.sp;
    const colors=P.SPR.PAL[sp];
    if(!colors)return;
    const pal=pet.pal || (d.custom?P.SPR.customPal(sp,d.custom):null) || (d.shiny&&colors.shiny) || colors[d.coat] || Object.values(colors)[0];
    const buf=P.SPR.drawPet({species:sp,pal,coatKey:d.coat,custom:d.custom,portrait:true,facing:1,anim:'sit',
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
  J.art={icon,basket,mat,scene,food,portrait,frame,shot};
})();
