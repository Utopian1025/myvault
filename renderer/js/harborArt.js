(function harborArt(){
  'use strict';
  const P=window.PP;
  const loop=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
  const dot=(x,y,r,c)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  const line=(d,c,w=2)=>`<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none"/>`;
  const block=(x,y,w,h,c,r=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
  const label=(c,d)=>`<path fill="${c}" d="${d}"/>`;
  const gradient=(id,a,b)=>`<linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
  const svg=(vb,cls,body)=>`<svg class="${cls}" viewBox="${vb}" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  const deep='#2c4457',cream='#fff9ee',timber='#d7b694',coral='#b45348',sea='#689894',teal='#82b9b2';
  function skiff(lit){
    // 艉箱、斜桁、帆边两道茜草染带，与港内轻艇相认。
    let h=line('M8 84H179M147 78L201 76M18 81H136',sea,1.4);
    h+='<g class="hp-bob">';
    h+=line('M37 54V35M37 36Q96 46 122-44M122-48V57M143 51V31M50-35L168 31',deep,2);
    h+=label(coral,'M121-44Q105-42 91-47L99-39L88-35Q104-31 121-35Z')+dot(122,-46,2,timber);
    h+=label(cream,'M51-31L165 32Q121 31 55 23Z');
    h+=label(coral,'M61-26L74-18Q77 3 76 26L67 25ZM135 16L149 24L147 31L136 30Z');
    h+=line('M51-31L165 32Q121 31 55 23ZM83-14Q89 10 86 26M94-8Q99 6 96 27M106-2Q111 15 106 28',deep,1.13);
    h+=line('M39 56L53 14M27 49L122-43 171 52M121-38L156 28',deep,1.33);
    for(const [x,y] of [[45,37],[66,37],[56,20]]){
      h+=block(x,y,21,17,'#c28e69',1.61)+block(x+2,y+2,17,13,'#685647',1);
      h+=line('M'+(x+3)+' '+(y+2)+'l15 13m0-13-15 13',timber,1.7);
      h+=block(x+7,y+1,7,3,cream,1);
    }
    h+=line('M22 53V40H41M142 51V38H176V48M151 38V50M164 38V48',deep,1.36);
    h+=label(deep,'M18 47Q110 57 187 39L168 63Q155 70 130 70H33Z');
    h+=label(teal,'M24 52Q102 61 182 45L173 52Q116 65 26 57Z')+
      label(coral,'M30 63L166 62L156 68Q96 74 35 68Z');
    h+=line('M18 47Q110 57 187 39',cream,2.2);
    h+=loop(3,i=>dot(132+i*12,57-i*1.9,2.46,timber));
    h+=block(113,29,17,16,deep,1)+block(115,31,13,12,lit?'#f1bb7e':cream,1)+dot(123,36,3,timber);
    h+=loop(12,j=>line('M'+(36+j*6.5)+' 61l2 6',deep,.86));
    return h+'</g>';
  }

  // 码头和月台的楼影。只有最远的屋脊与雾相接，灯塔、岸墙、船水线各取一层对比。
  function harbor(night=false){
    const dawn=night?'#5f7787':'#bddde2',rise=night?'#b2bdc5':'#fbefd6',lake=night?'#416577':'#87bab9';
    const rock=night?'#3a5767':'#6a8790',trees=night?'#43636b':'#729b87',cream=night?'#bdc7bc':'#fff8e9';
    const lamp=night?'#f4bf8b':'#dc9070',window=night?'#ffd7ad':'#647278';
    let h='<defs>'+gradient('hp-coast-haze',dawn,rise)+gradient('hp-water',lake,night?'#b8d0d3':'#d0e5df')+
      '<linearGradient id="hp-air"><stop offset=".07" stop-color="#fbf8ef"/><stop offset=".36" stop-color="#fbf8ef" stop-opacity=".81"/><stop offset=".69" stop-color="#fbf8ef" stop-opacity="0"/></linearGradient></defs>';
    h+=block(0,0,900,190,'url(#hp-coast-haze)')+dot(683,53,20,night?'#f9f7e6':'#f9d7ad');
    h+=label(night?'#d9e8ed4f':'#fffff485','M192 37Q280 36 322 18Q372 33 377 29C460 15 464 25 509 23Q478 30 448 29Q415 43 192 37ZM580 61Q652 58 683 49Q715 43 742 47Q784 53 816 46L768 60Q679 65 580 61Z');
    h+=label(night?'#617b8a':'#a5bfc1','M101 94L225 75L293 56L334 49Q351 46 379 59L403 69L463 67L478 53Q539 42 555 50T602 61L669 83L721 71Q810 38 830 55L879 71L900 68V129H100Z');
    h+=label(night?'#4f6879':'#8caaa5','M142 116Q293 58 319 67L371 82Q406 72 419 73L471 62Q491 48 521 62L561 75Q592 88 638 99Q759 69 786 83Q839 58 904 54V118Z');
    const tree=(x,y,b,paint)=>'<g transform="translate('+x+' '+y+') scale('+b+')">'+
      label(paint,'M-4 0C-19-7-4-36 0-41C6-37 12-18 10-11Q8 0-4 0Z')+
      line('M0 -26L2 3M1 -11L7 -17',rock,.96)+'</g>';
    for(let i=0;i<26;i++){
      const x=315+i*10,y=95+7*Math.sin(i*.75),rd=4+i%8;
      h+=dot(x,y,rd,i%2?trees:rock);
    }
    for(const [x,y,z]of [[357,101,.88],[366,105,.68],[392,83,.9],[408,93,.96],[486,80,.84],[558,94,1.07],[568,96,1.26],[570,91,.91],[576,96,.64],[609,110,.56]])h+=tree(x,y,z,trees);
    // 随地势而建的三进仓舍，主塔两边保留不同的坡度。
    const house=(x,y,w,d,c=0)=>{
      const roof=[rock,night?'#795d5c':'#ba7060',trees][c],e=+(w*.39).toFixed(1);
      return '<g transform="translate('+x+' '+y+')">'+
        label(cream,'M0 0V-'+d+'l'+e+' -'+e+'h'+(w-e)+'V0Z')+
        label(night?'#728998':'#b7c1b7','M'+(e*1.9)+' 0V-'+d+'H'+w+'V0Z')+
        label(roof,'M-4-'+(d-1)+'L'+e+' -'+(d+e+2)+'h'+(w-e-1)+'l'+(e*.67)+' '+(e+3)+'H'+(e*1.92)+'L'+e+' -'+(d+e-2)+'L1-'+(d-1)+'Z')+
        block(e-2,-d-3,4,5,window,1)+block(e-4,-8,7,8,rock,.8)+
        loop(Math.floor((w-5)/11),j=>block(3+j*11,-d+4,3,4,window,.8))+'</g>';
    };
    h+=house(369,99,36,21)+house(388,98,29,26,1)+house(440,88,58,20)+house(478,85,37,17,2)+house(505,97,48,20,1);
    h+=house(328,110,39,19,2)+house(351,105,40,14,1)+house(387,108,42,19);
    h+=block(421,43,32,61,cream)+block(445,43,8,61,rock)+label(rock,'M410 44Q435 33 436 10Q440 32 463 44Z')+
      line('M436 11V1',rock,1.6)+label(coral,'M437 1L459 5L437 8Z')+
      dot(434,56,8.4,rock)+dot(434,56,6.8,cream)+line('M431 52L434 56H440',rock,1.5)+
      loop(3,j=>block(424+j*7,74,4,12,rock,2))+block(418,67,37,2.2,rock);
    h+=house(459,103,34,18,1)+house(482,109,43,18)+house(508,108,35,16,2)+house(533,111,31,12,1);
    h+=label(rock,'M134 115L329 104L422 100L535 106L603 114L640 122H96Z');
    h+=block(0,113,900,77,'url(#hp-water)');
    for(let i=0;i<68;i++){
      const x=170+(i*157)%730,y=114+(i*31)%79;
      h+=line('M'+x+' '+y+'q'+(3+i%16)+' '+(2-4*(i%2))+' '+(11+(i*i)%64)+' 0',i%3===0?'#fffef1a5':i%3===1?'#48748840':'#ffffff61',.7+i%4*.4);
    }
    h+=loop(7,j=>line('M'+(688-7*Math.sin(j*1.7)-21)+' '+(115+j*j*1.36)+'q10 2 '+(30-j*2)+' 0',night?'#ffffeb91':'#fff2cfc0',2.5-j/6));
    h+=label(rock,'M642 113L713 99L719 88L741 96L753 87L818 83L846 97L867 87L899 82L900 127L883 122L842 128L783 127L766 121L735 122L726 118Z');
    h+=label(deep,'M713 116L730 99L750 94L762 112L797 97L810 113L835 106L854 128L783 127L766 121L735 122Z');
    h+=tree(839,97,.93,trees)+tree(858,100,1.08,trees)+tree(783,99,1.37,trees)+tree(792,105,.96,trees)+house(785,104,51,18,1);
    h+=label(cream,'M717 102L732 42H753L763 102Z')+label(coral,'M720 92L723 79L757 66L760 78ZM728 60L731 48L752 44L754 52Z')+
      label('#3153644a','M746 42H753L763 102H753Z')+block(723,38,38,5,deep,1)+block(731,26,22,12,lamp)+
      line('M730 38V24M741 24V37M754 38V24',deep,2)+label(rock,'M723 25Q741 16 741 9Q743 17 761 25Z')+
      block(735,89,7,13,deep,3)+line('M762 101L747 29M721 101L731 32',deep,1);
    h+=loop(8,j=>line('M'+(805+j*10)+' '+(118+(j*9)%13)+'l14 1','#fffbee',1.36));
    h+=loop(3,j=>line('M'+(350+j*74)+' '+[27,13,15][j]+'q7-3 15 2q6-5 14-4',rock,1.5));
    h+=block(-2,0,904,190,'url(#hp-air)');
    h+='<g class="hp-sail" transform="translate(514 81) scale(.958)">'+skiff(night)+'</g>';
    return svg('0 0 900 190','hp-quay',h).replace('<svg ','<svg preserveAspectRatio="xMaxYMid meet" ');
  }
  // 实体五片贝叶对应五个彩色的触点，回声顺着下沿的珠链记录。
  const paint=['#91c9c9','#b1ceac','#efc183','#ecab97','#b5b5d9'];
  function shell(){
    const x=344,y=151,ink='#354f5c';
    let h='<defs>'+gradient('hp-shell-blue','#577988','#375a70')+
      '<radialGradient id="hp-nacre" cx=".34" cy=".25" r=".8"><stop stop-color="#ffffff"/><stop offset=".54" stop-color="#e2f2f0"/><stop offset="1" stop-color="#97b6b9"/></radialGradient>'+
      '<radialGradient id="hp-shell-shade" cx=".4" cy=".1" r=".94"><stop stop-color="#fffcf09e"/><stop offset=".65" stop-color="#fffce900"/><stop offset="1" stop-color="#59758871"/></radialGradient></defs>';
    h+=dot(x,139,116,'#e2eee8')+dot(x,142,99,'#f6f3e5');
    // 海流、泡沫和伸向海水的树影退到琴背后，海星和海草保留少量实体轮廓。
    h+=label('#a5d4d280','M-12 116Q75 106 123 149Q160 181 222 149Q314 108 412 132Q509 126 574 96Q640 73 700 100V281H-12Z');
    h+=label('#6198a39b','M-12 159Q20 124 88 156T215 167Q269 151 307 158C391 176 439 115 517 158Q545 179 623 136Q656 113 690 126V279H-12Z');
    h+=label('#4b7e8d9c','M-12 189C46 152 84 169 130 188Q193 212 268 154L399 161Q438 173 522 152Q559 144 615 163Q646 171 685 152V278H-12Z');
    h+=label('#fbf8ef','M-18 206Q20 190 69 207T160 220Q173 210 234 224Q286 237 386 225Q464 231 499 218Q546 206 627 206Q649 200 701 215V288H-12Z');
    for(let j=0;j<2;j++){
      h+=j?'<g transform="translate(682 0) scale(-1 1)">':'<g>';
      h+=line('M-4 175Q68 138 105 173Q125 189 161 179M94 155Q137 179 165 161M-2 146Q47 126 70 143M41 197L86 207M180 185Q202 178 217 169','#eaf8ed',1.6);
      h+=loop(6,k=>dot(154+12*k,134-(31*k%69),1.61+k%3,'#f9fdf8'));
      h+=loop(9,k=>line('M'+(14+18*k)+' '+(199-(k*59)%30)+'q6 1 19-1','#82a7a4',1.37));
      h+=label('#3e6b73','M-5 205Q28 155 31 117Q48 146 26 180Q40 166 57 115Q80 126 65 147Q58 167 29 182Q46 170 76 173Q73 194 30 190L12 207ZM102 213Q143 209 162 182Q167 204 127 214Z');
      h+=line('M14 196Q32 170 29 155M18 190Q41 170 54 147M121 211L146 199','#b7d4c1',1.39);
      const fish=(u,v,a)=>'<g transform="translate('+u+' '+v+') rotate(-12) scale('+a+')">'+
        label('#f8efdf','M0 0Q13-11 25-2L34-11L33 9L25 4Q10 11 0 0')+dot(7,0,1.4,ink)+line('M15-4L12 4M19-4L17 4','#c97867',1.75)+'</g>';
      h+=fish(125-j*69,139+j*7,.74)+fish(145-j*30,150-j*12,.49)+'</g>';
    }
    h+=label(ink,'M196 144Q210 84 267 62L406 61Q477 91 490 148Q455 209 376 202L280 209Q228 182 196 144Z');
    h+=label('url(#hp-shell-blue)','M201 142Q235 103 315 107L402 84Q471 105 484 147Q424 209 350 203Q252 211 201 142Z');
    for(let j=0;j<5;j++){
      const a=1.5*Math.PI+(j-2)*.608,r=126+(j===2?9:j===1||j===3?4:1);
      const p=(b,d)=>[+(x+Math.cos(a+b)*d).toFixed(2),+(y+Math.sin(a+b)*d).toFixed(2)];
      const path='M'+p(-.32,49)+'Q'+p(-.384,83)+' '+p(-.294,r-13)+'Q'+p(-.302,r-2)+' '+p(-.21,r-2)+
        'Q'+p(-.157,r+4)+' '+p(-.098,r)+'Q'+p(-.026,r+8)+' '+p(.05,r+1)+
        'Q'+p(.113,r+5)+' '+p(.18,r-1)+'Q'+p(.297,r)+' '+p(.291,r-14)+
        'Q'+p(.357,81)+' '+p(.313,48)+'Q'+p(.062,37)+' '+p(-.32,49)+'Z';
      h+='<g data-rib="'+j+'"><path d="'+path+'" fill="'+paint[j]+'" stroke="'+ink+'" stroke-width="2.1"/>'+label('url(#hp-shell-shade)',path);
      h+=line('M'+p(-.24,r-13)+'Q'+p(-.201,r-9)+' '+p(-.143,r-12)+'Q'+p(-.072,r-5)+' '+p(0,r-9)+'Q'+p(.101,r-4)+' '+p(.214,r-13),'#f9fbef',2.18);
      for(let k=-3;k<=3;k++){
        const b=k*.074;
        h+=line('M'+p(b,56)+'Q'+p(b*1.23,76)+' '+p(b,r-13),'#52667468',1.15);
        h+=line('M'+p(b+.019,61)+'Q'+p((b+.019)*1.25,81)+' '+p(b+.019,r-18),'#fefbf1aa',1.83);
      }
      h+=dot(...p(0,r-37),17.52,'#3851644d')+dot(...p(0,r-38),15,ink)+dot(...p(0,r-38),13.07,'url(#hp-nacre)')+
        dot(...p(-.068,r-34),2.79,'#fff')+'<g class="hp-bright">'+dot(...p(0,r-38),17.2,'#ffffffac')+'</g></g>';
    }
    // 贝心是烧制的湖蓝釉，螺旋只留一条乳白釉线。
    h+=label(ink,'M247 164C274 157 281 102 334 97C385 93 411 139 438 164Q411 194 354 201Q284 200 247 164Z');
    h+=label('#548792','M254 165C282 144 287 106 334 101Q388 103 431 163Q392 199 347 196Q288 195 254 165Z');
    h+=line('M273 171C303 141 305 107 349 116C383 122 395 172 353 181C316 187 298 154 320 135C344 122 368 149 349 160Q335 168 332 154','#e2f0df',4);
    h+=line('M292 169Q266 184 238 177M400 173Q440 190 456 175','#c5e4db',2)+dot(331,152,6,'url(#hp-nacre)');
    h+=line('M131 223Q351 263 555 223','#63818b',1.4)+dot(133,223,4,'#769394')+dot(555,223,4,'#769394');
    return svg('0 0 680 270','hp-ocean',h);
  }
  // 指腹压下的是同心扇纹的五枚瓷片。亮边在迎光口，数字另留净空。
  function tongue(j){
    const path='M3 57Q3 17 20 17Q25 7 42 9Q50 4 60 8Q78 7 83 16Q94 16 97 56Q83 69 51 67Q13 67 3 57Z';
    let h=label(paint[j],path)+line(path,'#47758672',1.02);
    h+=label('#f9f7e578','M4 44Q7 19 21 19Q32 9 40 11Q54 7 68 11Q83 13 88 22Q83 21 78 20Q38 13 4 44');
    h+=line('M7 42Q8 18 20 18Q25 11 40 10Q52 6 60 9Q71 8 79 14','#faf9f4',1.54);
    h+=line('M6 55Q21 62 49 62Q82 62 94 54M10 42L9 49M89 32L92 49','#345e6c54',1.02);
    h+=loop(7,k=>line('M'+(19+10*k)+' '+(16+Math.abs(k-3))+'l'+(3-k)*.74+' '+(5-Math.abs(k-3)),'#4a637359',.89));
    h+=dot(12,53,1.4,'#fdfbf1')+dot(88,53,1.4,'#fdfbf1');
    return svg('0 0 100 73','hp-tongue',h).replace('<svg ','<svg preserveAspectRatio="none" ');
  }
  // 把实际航道的内外程同时画下来。两端的系泊点取自动力模块，折返后船头和载货位置不能倒置。
  function projection(c){
    const start=c.cruise(0),head=c.cruise(.31),arm=c.cruise(.64),K=173/(start.v-head.v);
    const xy=p=>[98+(start.v-p.v)*K,20+(p.u-start.u)*K];
    const [L,a]=xy(start),[R]=xy(head),[,b]=xy(arm),r=(b-a)/2;
    return {xy,L,R,a,b,r};
  }
  function harborPassage(c){
    const {L,R,a,b,r}=projection(c);
    let h=label('#e5eeea','M8 15Q79 9 150 10L244 4Q378-7 362 50Q368 95 269 91T6 94L8 15');
    h+=loop(2,j=>'<g transform="translate('+(j?377:0)+' 0) scale('+(j?-1:1)+' 1)">'+
      label('#badad7','M8 18Q19 10 55 10Q48 23 57 28T33 60L41 88L2 94L5 41Z')+
      line('M16 22l18-1M26 25h7M0 71Q22 76 44 73M15 67l17-1M38 53l22-1M50 49h5','#fff7e6',1.29)+
      loop(9,k=>dot(88+k*11,47+6*Math.cos(k*1.6),k%2?.74:1.25,'#79aeac64'))+'</g>');
    // 左岸木桩与石磴。右手边的海船抛锚，不让背景大船替小艇移动。
    h+=label('#769496','M1 7L43 14L37 95L2 91Z')+line('M46 53L81 55M40 28L69 27','#ae9280',11);
    h+=loop(9,k=>line('M'+(44+4*k)+' 51v8','#896758',.91));
    h+=label('#eee1bf','M7 30L38 33L36 73L6 67Z')+label('#a35443','M3 31L21 21L43 34L39 60L2 57Z')+
      line('M7 33l32 3M14 36l-1 18M28 37l-1 17','#79413c',1.57)+block(22,59,7,10,deep,1);
    for(const k of [[38,47],[64,24],[77,52],[81,60]]){
      h+=dot(...k,2.68,deep)+dot(...k,1.58,timber);
    }
    h+=label('#3c5668','M336 6Q376 40 352 89L334 94Q318 41 336 6Z')+
      label('#eabf86','M337 11Q368 41 350 86L336 89Q322 41 337 11Z')+
      line('M334 10L345 81M327 30L357 28M328 60L357 56',deep,1.71)+
      label('#fff8e8','M327 30Q340 44 357 28L356 50Q341 65 329 53Z')+
      label('#be5c47','M328 35Q342 47 357 33L357 38Q342 52 328 40Z');
    const route='M'+L+' '+a+'H'+R+'a'+r+' '+r+' 0 0 1 0 '+(2*r)+'H'+L+'a'+r+' '+r+' 0 0 1 0 -'+(2*r);
    h+=line(route,'#92b5ae',1.5);
    h+='<path d="'+route+'" fill="none" stroke="#28506b" stroke-dasharray="0.3 6.8" stroke-width="2.4"/>';
    for(const x of [L,R])h+=dot(x,a,5.94,deep)+dot(x,a,3.88,cream);
    h+=line('M173 16l8 4-8 4M202 82l-8 4 8 4',deep,1.98);
    h+='<g class="hp-course">'+line('M-23-4l-6 1M-25 4l-8 2',teal,1.79)+
      label('#fffdf3','M-21-11Q7-15 22 0Q9 16-21 11Z')+label('#284458','M-18-9Q7-10 19 0Q7 11-18 9Z')+
      label('#be5846','M-15-7Q6-8 15 0Q5 9-15 7Z')+block(-12,-5,10,10,cream,1.7)+block(1,-4,5,8,deep,1.25)+'</g>';
    return svg('0 0 375 103','hp-course-chart',h);
  }
  function heading(c,p){
    const [x,y]=projection(c).xy(p);
    return 'translate('+x+' '+y+') rotate('+(p.yaw*180/Math.PI)+')';
  }
  P.HARBOR_ART={harbor,shell,paint,tongue,harborPassage,heading};
})();
