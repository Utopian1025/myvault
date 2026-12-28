/* 手札页边的套色木刻。大图由第一人称相同的杯体、爪子与奶泡网格实时生成。 */
(() => {
  'use strict';
  const PP=window.PP;
  const stroke=(d,c='currentColor',w=1.35,f='none')=>'<path d="'+d+'" fill="'+f+'" stroke="'+c+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round"/>';
  function insignia(){
    // 咖啡枝、果与燕尾叶，挂在缝线旁边。
    const stem=stroke('M1 43Q16 48 27 29T57 6M21 38Q23 21 9 18M31 24Q42 29 53 23M34 20Q33 9 39 4M13 43Q19 31 4 26','#684939',1.2);
    const leaf=(x,y,r,k=1)=>'<g transform="translate('+x+' '+y+') rotate('+r+') scale('+k+')">'+
      stroke('M0 0Q-10 -8 -1 -21Q11 -11 0 0Z','#434852',1,'#727578')+
      stroke('M0 -1L-1 -16M-4 -11L0 -7L4 -11','#ddd0ac',.9)+'</g>';
    const berries=[[15,30],[23,24],[27,18],[39,32]].map(([x,y])=>'<g transform="translate('+x+' '+y+')">'+
      stroke('M0 -4Q5 -4 4 1T-3 3Q-6 -1 0 -4Z','#653c34',1.1,'#914d42')+stroke('M-2 -1L0 -2','#ead0ad',.91)+'</g>').join('');
    return '<svg viewBox="0 0 63 50" aria-hidden="true">'+stem+leaf(16,40,-37,.76)+leaf(20,24,-34,.81)+
      leaf(30,16,-7,.74)+leaf(41,25,83,.9)+leaf(43,10,61,.83)+berries+'</svg>';
  }
  // 手绘浮雕沿用 coffeeHands3d 的白釉、栗色滚边、蓝灰浓缩杯与咖啡豆饰纹。
  // 轮廓线在 20px 的短笺仍能连成形。杯腹的影色与杯口的反光分别画。
  const ink='#493a40',slate='#505e76',porcelain='#f6e9ce',nut='#775041',metal='#ba7856';
  const shape=(d,f,c=ink,w=1.48)=>stroke(d,c,w,f);
  const group=(body,x,y,s=1,r=0)=>'<g transform="translate('+x+' '+y+') rotate('+r+') scale('+s+')">'+body+'</g>';
  const fill=(d,c)=>stroke(d,'none',0,c);
  function emblem(glaze){
    // 接近手中马克杯的青花豆纹。两支沿弧度朝上，刻痕露釉色。
    return fill('M-3.5-2.8C-2-5.5 2.9-4.4 3.6-1.1Q4.4 2.9.6 3.6C-3.4 4.1-5.4.3-3.5-2.8Z',glaze)+
      stroke('M-1.5-3.7C-1-2.7.2-2.3-.1-.3S.4 1.9.8 3',porcelain,.87)+
      stroke('M-3.6 3.6Q-7 2.4-10-2m14 5.5Q8 1 10-2',metal,.73)+
      fill('M-5.4 3Q-8 2-8 3.3q2 1.7 2.6-.3m-2.8-1.6q-3-2-3 .1 1 1.8 3-.1m-.1-.6q-1-3.5-.1-4 1.5 1 1 3.4zm13.6 2q3 .5 3 .2-.1 2-3-.2M7.2 2q0-3.8 1.2-3.7 1.4.9-1.2 3.7m1.4-1.1q2.8-2 3.2 0 0 1-3.2 0z',glaze);
  }
  function foam(style,cap){
    const heart='M23 21c-.5-1.2-8-3.9-7.8-6 .1-2.3 4.1-2.7 7-1.1 2.8-2.8 8.7-1.8 8.8 1.1C31 17 24 19 23 21Z';
    const leaf='M22.8 12c-2-2-4 .2-1.2 1.3-9.8-1.6-4 1.2 0 1.7-6 .3-9.7-2.1-9.4-.9.2 2.1 8.4 3.3 9.5 3-7 .4-9.8-2.3-9-1 1.3 2.7 7.4 3.7 10.2 3.5 2.6.1 9.5-1.1 10.4-4C31 17.2 26.2 17.3 24 17q8.9-1 9.5-3-3 1.4-9.9 1.1c4-.6 10-3.1 0-1.8 2.8-1.1.8-3-1-1.3Z';
    const fern=Array.from({length:5},(_,i)=>'M'+(22.7-i*1.4)+' '+(11.9+i*1.68)+'q-.2 1.1 '+(i*1.4+.2)+' 1.4t'+(i*1.4+.8)+'-1.4').join('');
    return (cap?stroke('M9 16c3-9 26-9 28-1M10 17q14 8 26 .2','#fbe5c6',1.7):'')+
      (style==='rosette'?stroke(fern,'#fff6dd',1.08):fill(style==='heart'?heart:leaf,'#fff6dd'))+
      stroke('M22.7 12l.5 8.8','#ffefd9',1.04);
  }
  function china(q,drink){
    const cap=q.drink==='cappuccino',shot=q.drink==='espresso',milk=!!drink.milk;
    const edge=cap?nut:shot?metal:slate,base=shot?slate:porcelain,
          crema=q.roast==='light'?'#bd7748':q.roast==='dark'?'#794631':'#9e5735';
    const front=cap?'M5 16c.4 10.3 6.6 21.6 18 21.6S41.1 26 41 16Z':'M6 16c1.2 16 6 22 17 22s16-6 17-22Z';
    let body='<g opacity=".21">'+fill('M3 37.5C7.5 32.4 42 33 44 37q-4 8.9-21 7.6Q6 43.9 3 37.5Z','#6c443e')+'</g>'+
      shape('M2 37q2.4-4 21-3.7T44 37q-1 6-21 6.5Q7 43.5 2 37Z',base)+
      stroke('M5 37q16 5.8 37 .1',edge,1.38)+
      stroke('M39 19.5c5-4 11-2 10 3s-3 8-13 8',ink,5.3)+
      stroke('M38 19.5c5-4 11-2 11 3s-4 8-14 8',base,2.6)+
      stroke('M43.5 16.7l.2 3m-1.7 8 1 3',metal,1.46)+
      shape('M13 33.7q10 4.8 20 .5l-1 4.8q-9 2.8-18 0Z',edge,ink,1.2)+
      shape(front,base)+
      fill(cap?'M7 19c12 12 21 11 32 0-3 10-7 17-16 17.4Q11 36 7 19Z':'M8 20c5 10 13 20 30 2q-2 16-15 15C13 37 10 32 8 20Z',shot?'#30364a':'#dab997')+
      stroke(cap?'M6.5 19q15 12 33 .4':'M7.7 19q15.6 11.8 30.9.1',edge,2.7)+
      stroke('M8.5 22q14.4 10.7 29-.1',metal,.98)+
      stroke('M9.6 23.7l2.6 6.1 1.8 1.7',shot?'#a1abc2':'#fffcf2',1.5)+
      group(emblem(shot?'#ecb77b':slate),23.3,29.5,.89,-4)+
      shape('M6 15.8c0-9 34-9.1 34-.5C40 24.9 6 25.3 6 15.8Z',porcelain)+
      shape('M8.8 16c0-6.7 28.7-6.8 28.6-.4C37.3 22.6 8.8 23 8.8 16Z',milk?crema:shot?'#693525':q.roast==='dark'?'#39272a':'#573434',milk?'#b9774d':crema,1.6)+
      stroke('M5.9 16.4c1 7.2 30 9 33.8-.6',metal,1.1)+
      stroke('M8.1 14.4c2.3-4.5 17.5-5.7 24-3.4','#fff5d9',1.2);
    if(milk)body+=foam(q.art||drink.art,cap);
    else if(shot)body+=stroke('M11 17c2.3-5 21-5 24-1.1q-4 3.9-18 2.6',crema,2.1)+stroke('M13 15q3-2 7-1.8M26 17.5l2-.4','#f6bc7b',1.47);
    else body+=stroke('M12 16q2-2 7-2.5m7 5.6 5-1.2M21.4 13.4H23','#c79065',1.08);
    body+=stroke('M14 9C11 6 18 5 16.2 2.5m6 4.5c-1.6-2 4.8-3 3-5.7M30 8c-1-1.8 4-2.9 3.3-4.5','#805b50',1.15);
    return shot?group(body,6.3,9.3,.768):cap?group(body,-.2,1.6,1):body;
  }
  function glass(q,drink){
    const milk=drink.milk,cream=milk?'#f4e5c9':'#c68045',shade=milk?'#d5955c':'#95512e';
    const cube=(x,y,r,k=1)=>group(
      '<g opacity=".79">'+shape('M-4-3l6-1 2 1-.4 6L-3 4Z','#afcccf','#f0f6e6',1.11)+
      fill('M-3.5-2.6 2-3.7l2 .8-4 1.5-2.8 3.7Z','#f8ffe9')+'</g>'+
      stroke('M1 2.7l1.9-.1.1-4.8','#e7f0dc',.72),x,y,k,r);
    return '<g opacity=".24">'+fill('M10 43q15-4 29 0c3 3-27 4.2-29 0Z','#674649')+'</g>'+
      shape('M13 7c0-5.4 24-5.6 24 0l-2.3 34q-3.6 4.5-19.5 0Z','#d9e3db')+
      fill('M14 9h22l-2.1 29c-2 2.7-14.6 3.4-17.9-.1Z',cream)+
      fill('M14.5 11l1.2 18c8-4 11 2.6 18.6-3L35 11Z',shade)+
      fill('M14 8c4 4 18 4.7 22 0L35 19c-6 4.3-13.1-3.4-19 4.6Z',q.roast==='dark'?'#472729':nut)+
      fill('M16.7 34.5q8.4 2.7 15-2.2l2.3-.7-.4 5.3q-10 2.2-17 .3Z',milk?'#fff6de':'#e1a363')+
      stroke('M15.5 21q4.4-4.2 10.5-1.9c3 1 3.7 2.1 8.6 2.2m-6.5 6.7 5-.7m-17.4-3.8.2 3.6','#ebd0a3',1)+
      shape('M15 7q.7-4 10-3.5T35 7q.3 3-10 3.2T15 7Z','#b27853','#715c53',1.2)+
      cube(20.7,8.6,-17,.92)+cube(30,11.5,12)+cube(20.9,16,-31,.77)+
      stroke('M14 7q3 5.1 21 .9m-18.8 3.7 1.6 24m15.9-18.5-1 17M19 40q6 2 13-.2','#fff5dd',1.36)+
      stroke('M13.6 8.2q4 6 22 1M15 39c2.9 2.6 15.9 3 19.2 0','#7d9296',.93)+
      group(emblem(slate),25,25,.836,-7)+
      fill('M31 16q3 4 0 4-3 0 0-4ZM19 27q2.7 3.5 0 3.5-2.7 0 0-3.5Z','#f0f7ef');
  }
  function cone(){
    return shape('M2.7 4Q11 .6 20 3.9l-6.1 10H8Z','#ceb598')+
      stroke('M19 5c5-1 4 6-2.6 5.6',ink,1.3)+
      fill('M3.9 4.2q6-2 14-.2-6.2 2-14 .2Z',nut)+
      stroke('M6 5.5 9 11m1-5 .8 5m3-5-1 5','#fff0ce',1.3)+
      shape('M6 13h10l2 2.5H4z',slate,ink,1.2);
  }
  function draw(q){
    const d=PP.COFFEE.drinks[q.drink],cold=!!d.ice;
    let art=cold?glass(q,d):china(q,d);
    if(q.drink==='cappuccino'||q.drink==='americano')art='<g transform="translate(52 0)scale(-1 1)">'+art+'</g>';
    // 仅标明滤泡工序，出杯仍使用手中的同一只杯子。
    if(d.filter)art=group(cone(),.5,2.5,.795,-7)+fill('M11 14q-4 5 0 5.3 3.1-.6 0-5.3Z',nut)+
      group(art,6.2,7.5,.867);
    return '<svg class="cf-cut" viewBox="0 0 52 49" aria-hidden="true">'+art+'</svg>';
  }
  // 左页手边的样杯。位于正文之外，奶泡、深浅烘焙和冷热都取当前配方。
  function study(q){
    const drink=PP.COFFEE.drinks[q.drink],milk=drink.milk,cap=q.drink==='cappuccino',shot=q.drink==='espresso';
    const dye=shot?metal:cap?nut:slate,clay=shot?slate:'#f7eddb';
    const wash=stroke('M7 83q-3 5 11 8M16 95q27 8 56 4m0 4 14-2m10-5 15-4','#b6906d',.95)+
      stroke('M12 78Q3 87 28 93M29 96Q53 99 80 97M117 88L126 82','#9e7461',1.1);
    const bean=(x,y,angle,size=1)=>group(shape('M-7 0Q-6-6 2-5Q10-3 8 1Q5 7-3 5Q-9 3-7 0Z',nut,ink,1.35)+
      stroke('M-6 2C-2-1 3 2 7-2','#eab378',1.15)+stroke('M-4-2Q-1-4 2-3','#c6885c',1.35),x,y,size,angle);
    let picture;
    if(drink.ice){
      const frosted=group(glass(q,drink),13,2,2.13,3);
      picture=stroke('M32 23q-4 34 4 54M80 68l-1 12m8-45 1 10M71 17q10 6 9 16','#986955',.9)+
        frosted+stroke('M91 57q8 10 0 11-6-1 0-11M86 44q3 3 0 4-3 0 0-4','#6991a5',1.2,'#d9efeb')+
        stroke('M47 36Q55 53 46 66M71 35L68 61','#fff8dc',1.6);
    }else{
      const liquid=q.roast==='dark'?'#744331':q.roast==='light'?'#c88653':'#b26f48';
      const cup=shape('M11 76Q11 65 47 61C76 58 114 64 111 76Q107 93 69 97Q20 98 11 76Z',clay)+
        stroke('M14 72Q10 81 45 89Q82 94 106 78M19 77Q23 82 44 85',dye,2.4)+
        stroke('M16 74Q52 95 103 79',metal,1)+
        fill('M34 76Q46 82 67 74L99 70Q107 79 80 84Q49 89 34 76Z',shot?'#363444':'#c9aa8c')+
        shape('M89 38C125 23 127 63 89 65L89 58Q113 56 109 44Q106 37 93 44Z',clay)+
        stroke('M93 40Q109 32 114 44Q116 52 103 59',dye,2.7)+
        stroke('M99 36L101 41M102 35L104 40M104 56L107 61',metal,1.6)+
        shape('M38 72V79Q54 88 75 79L77 72Z',dye)+
        stroke('M39 79Q59 85 74 77','#f8d9a1',1.25)+
        shape(cap?'M15 34C16 57 29 78 57 78Q92 77 98 34Z':'M15 34C21 70 34 78 57 78Q91 77 98 34Z',clay,ink,1.95)+
        fill('M50 75Q80 72 79 48Q90 45 96 39Q89 77 50 75Z',shot?'#33384d':'#c8af9b')+
        fill('M19 41Q36 54 54 52L53 75Q27 71 19 41Z',shot?'#647b8e':'#fff5e0')+
        stroke('M17 40Q58 62 96 40',dye,4.1)+
        stroke('M20 46Q58 68 94 44',metal,1.5)+
        stroke('M25 54Q29 63 34 64M36 66L38 67',shot?'#b0d0df':'#fffdf1',2.4)+
        group(emblem(shot?'#e4b67a':slate),56.5,64,2.08,-4)+
        stroke('M34 69L32 68M42 72Q51 76 63 75M77 67L81 62M80 68L84 63','#947464',1.18)+
        shape('M15 34C14 16 99 16 98 33C99 55 15 54 15 34Z',porcelain,ink,1.9)+
        shape('M20 34C19 21 93 19 93 33C92 48 21 50 20 34Z',milk?liquid:shot?'#662e21':'#50332c',nut,1.4)+
        stroke('M20 29Q39 15 83 25M21 41Q33 49 68 47','#fbf9e8',1.85)+
        stroke('M23 35C26 45 81 49 91 34M27 31Q44 20 83 29',milk?'#dea568':metal,1.77)+
        stroke('M29 30L34 28M88 35Q82 41 73 41','#ffebbf',1.57)+
        (milk?group(foam(q.art||drink.art,cap),4.7,1,2.21,-2):
          stroke('M30 35Q49 27 71 34M61 39Q70 42 83 37M39 38L43 39M72 31L74 31','#c98b4f',1.55))+
        stroke('M39 20C32 12 48 12 42 3M53 15Q49 12 54 9T56 2M66 17Q66 13 70 11T68 6','#8f7165',1.28);
      picture=shot?group(cup,22,25,.72,-3):cap?'<g transform="translate(131 -1)scale(-1 1)">'+cup+'</g>':group(cup,4,1,1,-2);
    }
    if(drink.filter)picture+=group(cone(),7,8,1.41,-14);
    return '<svg class="cf-study" viewBox="0 0 136 108" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true" focusable="false">'+
      wash+picture+bean(14,83,-27,.92)+bean(26,91,39,.76)+bean(106,92,34,.84)+bean(117,82,-51,.78)+'</svg>';
  }
  PP.coffeeIllustration={draw,study,insignia};
})();
