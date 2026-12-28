// 维洛拉港的港口版画、街坊和各店商品。纸面插画与 3D 柜台共用人物、物种和地标。
(function(){
  'use strict';
  const PP=window.PP, M=PP.METRO;
  const ink='#503932',deep='#62472f',mint='#759083',green='#829158',gold='#d7a953',orange='#b8693e',light='#f4e6c6',coral='#b75842';
  const P=(d,f='none',s=ink,w=1.85)=>'<path d="'+d+'" fill="'+f+'" stroke="'+s+'" stroke-width="'+w+'"/>';
  const E=(x,y,r,l,f,s=ink,w=1.85)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+r+'" ry="'+l+'" fill="'+f+'" stroke="'+s+'" stroke-width="'+w+'"/>';
  const C=(x,y,r,f,s=ink,w=1.85)=>E(x,y,r,r,f,s,w);
  const R=(x,y,a,b,r,f,s=ink,w=1.85)=>'<rect x="'+x+'" y="'+y+'" width="'+a+'" height="'+b+'" rx="'+r+'" fill="'+f+'" stroke="'+s+'" stroke-width="'+w+'"/>';
  const T=(t,shape)=>'<g transform="'+t+'">'+shape+'</g>';
  const at=(x,y,r,scale,shape)=>T('translate('+x+' '+y+') rotate('+r+') scale('+scale+') translate(-42 -42)',shape);
  const repeat=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
  const v=(body,box='0 0 84 84',cls='mb-art')=>'<svg class="'+cls+'" viewBox="'+box+'" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" stroke-linejoin="round" stroke-linecap="round">'+body+'</svg>';
  const marks={
    shop:'M3 10V7l2-4h14l2 4v3q-3 3-6 0-3 3-6 0-3 3-6 0ZM5 12v9h14v-9M9 21v-6h6v6M3 7h18',
    hand:'M3 5q5-2 9 1 4-3 9-1v15q-5-2-9 1-4-3-9-1ZM12 6v15M6 9l3 1M6 13l3 1M15 10l3-1',
    route:'M7 5h10a3.5 3.5 0 0 1 0 7H7a3.5 3.5 0 0 0 0 7h9M3 5a2 2 0 1 0 4 0 2 2 0 1 0-4 0ZM16 19a2 2 0 1 0 4 0 2 2 0 1 0-4 0Z',
    city:'M2 21h20M7 20V9l5-7 5 7v11M2 21V14l5-4M17 10l5 4v7M10 21v-5h4v5M9.7 11a2.3 2.3 0 1 0 4.6 0 2.3 2.3 0 1 0-4.6 0M12 10v1l1 1',
    fish:'M2 12q7-9 15-2l5-4v12l-5-4q-8 7-15-2ZM7 11v1M10 8q3 4 0 8',
    time:'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0ZM12 6v6l4 2',
    left:'M20 12H4m6-6-6 6 6 6',more:'M9 5l7 7-7 7',right:'M4 12h16m-6-6 6 6-6 6',
    close:'M6 6l12 12M6 18 18 6',ok:'M4 12l5 5L20 6',plus:'M5 12h14M12 5v14',minus:'M5 12h14',
    bag:'M5 7h14l2 14H3L5 7ZM8 10V6a4 4 0 1 1 8 0v4',
    gift:'M3 9h18v4H3ZM5 13v8h14v-8M12 9v12M12 9Q2 8 6 4q4-3 6 5 2-8 6-5 4 4-6 5Z',
    leaf:'M4 17C-1 6 12 7 20 3q2 17-13 16M3 21l11-11',
    machine:'M5 20 15 10a5 5 0 0 1 6-7l-4 4 2 2 3-3a5 5 0 0 1-6 6L7 21a2 2 0 0 1-2-1Z',
    truck:'M2 7h20v11H2ZM2 7l10 8 10-8M3 18l7-5m11 5-7-5M4 7V5h15v2',
    box:'M3 7l9-5 9 5v10l-9 5-9-5ZM3 7l9 5 9-5M12 12v10M7 5l9 5v4',
    pin:'M5 10a7 7 0 1 1 14 0q0 4-7 12-7-8-7-12ZM10 10a2 2 0 1 0 4 0 2 2 0 1 0-4 0Z',
    mark:'M4 19h16M5 15h14v-2q0-2-3-2h-2v-1a4 4 0 1 0-4 0v1H8q-3 0-3 2ZM6 22h12',
    heart:'M12 21S-2 11 4 5q4-4 8 1 4-5 8-1 6 6-8 16Z',
    drop:'M12 2C9 8 5 11 5 15a7 7 0 0 0 14 0c0-4-4-7-7-13ZM9 15q0 3 3 3',
    power:'M9 21Q0 17 6 8L8 12Q14 7 11 2Q17 4 17 11L19 8Q25 19 14 21Q18 17 12 13Q7 17 9 21Z',
    rec:'M5 3h14v18l-3-2-4 2-4-2-3 2ZM8 8h8M8 12h8',
    up:'m6 13 6-6 6 6M12 7v13',down:'m6 11 6 6 6-6M12 17V4',
    sun:'M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0ZM12 1v3M12 20v3M1 12h3M20 12h3M4 4l2 2M18 18l2 2M4 20l2-2M18 6l2-2',
    moon:'M20 15A9 9 0 1 1 9 3q-2 13 11 12Z',
    sail:'M2 16h20l-4 5H6ZM11 3v10H4ZM14 5v8h6Z',
    replay:'M5 10a8 8 0 1 1 2 8M5 4v6h6',
    star:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z',
    search:'M3 10a7 7 0 1 1 14 0 7 7 0 1 1-14 0Zm12 5 6 6'
  };
  const icon=(key,size=17)=>'<svg aria-hidden="true" focusable="false" class="mb-icon" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+(marks[key]||marks.star)+'"/></svg>';
  const colors={
    market:['#476955','#afab76','#5c4136','#eabe9a'],bakery:['#a24d37','#dfc9a2','#837464','#d9a171'],
    garden:['#657749','#dbb97a','#463738','#ecc59f'],works:['#414e60','#8496a2','#65443b','#dca582'],
    pier:['#966247','#cda46a','#352b2d','#d89f79'],civic:['#405d5d','#9da99a','#403534','#daae87'],
    courier:['#956249','#c59263','#49332f','#d89669'],neighbour:['#985a5b','#cd927d','#dad2c5','#eab795'],
    tourist:['#627962','#9ba47f','#785540','#ebbf99'],cleaner:['#768159','#b98958','#c5bdac','#c2946a']
  };
  function portrait(id){
    id=M.site(id)?.portrait||id;
    const [coat,trim,hair,skin]=colors[id],old=id==='neighbour',male=['bakery','works','civic','courier','cleaner'].includes(id);
    let a=C(42,43,36,'#f3e3c029','#865738',.96)+E(41.5,43,38.5,37.8,'none','#835b40',.71);
    for(let j=0;j<9;j++)a+=P('M'+(17+j*2)+' '+(31+j*4)+'l15-16','none','#916e4c',.42);

    if(id==='pier')a+=E(64,39,10,19,hair);
    if(id==='courier')a+=P('M24 60 Q8 56 11 36 Q12 13 26 10 L51 11 Q73 19 69 39 L72 54 Q60 60 55 57Z','#793c2d')+
      P('M13 52l9 4m40-1 9-4','none','#dbba80',1.9);
    if(id==='market')a+=P('M17 59Q12 33 21 22q21-24 42 0 9 14 5 37L49 66H28Z',hair);
    if(id==='garden')for(const x of [19,64])for(let i=0;i<4;i++)a+=E(x+(i%2)*2,48+i*6,5,5,i===3?coral:hair);
    if(old)for(let i=0;i<9;i++)a+=C(42-21*Math.cos(i*.3927),35-21*Math.sin(i*.3927),8+(i%2),hair);
    a+=E(42,33,23,22,hair)+P('M17 72Q18 60 32 58L51 57Q64 58 67 72Q42 91 17 72Z',coat)+P('M29 58L42 73 55 58 48 55H36Z',light);
    if(id==='bakery')a+=R(27,65,30,10,3,'#e28b54');
    if(id==='market'||id==='garden')a+=P('M28 62L29 75Q40 82 55 75L56 62H52L50 67H34L32 62Z',trim);
    if(['pier','courier','tourist','civic','cleaner'].includes(id)||old){
      const cape={pier:'#7e4b32',courier:'#4d6059',tourist:'#734a37',cleaner:'#684333',civic:'#5c3941',neighbour:'#966644'}[id];
      a+=P('M19 65Q23 58 31 56L53 56Q63 57 66 66L56 69 49 75 43 71 36 75 28 69Z',cape)+
        P('M20 65L28 68 36 73 43 69 49 73 57 68 65 66','none','#ccab7d',1)+C(42,66,3.2,'#b78b4e')+C(42,66,1.5,'#703c2d','none');
      if(id==='courier')a+=P('M57 60Q55 70 32 77','none','#623924',3.6)+P('M46 71l3 3 3-3-3-2Z','#c29464',ink,.6);
    }
    for(const x of [21,63])a+=E(x,42,4.3,5.1,skin);
    a+=P('M22 31Q43 16 62 30V44Q60 61 42 62Q23 61 22 44Z',skin);
    a+=P(male?'M21 37Q19 12 43 13Q64 11 64 38L55 28 47 33 50 27 32 34 33 30Z':
      'M21 40Q12 11 43 11Q69 12 63 41Q55 36 51 26Q49 33 35 34L39 29Q32 34 26 33Z',hair);
    if(id==='bakery')a+=P('M21 23C8 22 12 8 23 9Q31-1 44 7Q57-1 66 12Q77 22 63 26L61 31Q43 25 23 30Z','#fffcf2')+
      P('M23 24Q41 19 63 25M30 14l2 7m20-8-2 8','none','#d6a985',1.4);
    if(id==='garden')a+=P('M20 23Q22 5 41 5Q60 3 64 24',gold)+E(42,24,34,7,'#ffd477')+R(22,15,39,5,2,mint)+C(57,18,4,coral);
    if(id==='courier')a+=P('M65 29C58 24 54 23 43 23 Q24 24 18 31 L12 21 Q3 21 4 25 C0 11 15 3 26 5 Q54 0 64 18Z','#8a4531')+
      P('M17 29Q32 17 62 25 M17 22l-4-4Q10 16 5 20','none','#b7724d',1.6)+
      P('M24 26Q11 21 12 7Q20 9 22 14L20 15 24 18Z','#f6e7c6',ink,.7)+P('M16 12L24 27','none','#a16e47',1.2)+C(24,26,1.8,'#c29760');
    if(id==='tourist')a+=T('rotate(9 42 20)',E(43,15,25,12,'#d5b167')+R(22,20,41,6,2,'#a27038')+C(43,4,3,gold))+
      P('M26 62l9 10h13l9-10','none',ink,2)+R(33,65,18,6,2,deep)+repeat(2,j=>C(37+11*j,71,5,'#826234')+C(37+11*j,71,3.2,'#466062')+C(36+11*j,70,1,light,'none'));
    if(id==='cleaner')a+=P('M19 24Q20 14 15 12 C14 3 50 0 57 12Q62 15 64 24Z','#8b5538')+P('M16 22Q38 17 66 22L68 27 Q43 24 15 28Z','#aa7750')+P('M24 20l5-4 9 2','none','#c69a67',1.3);
    if(id==='works')a+=P('M29 23l9-6 13 1','none','#936651',3);
    if(id==='pier')a+=P('M17 25Q28 15 62 24','none',orange,4);
    if(id==='market')a+=P('M20 26l12-4m-10 9 11-4','none',gold,2.7);
    for(const x of [33,51]){
      a+=P('M'+(x-3)+' 38q3-2 6 0','none',ink,male?2.2:1.3);
      a+=E(x,43,3.6,4.2,'#fffdf2','none')+E(x+.2,43.4,2.4,3.1,ink,'none')+C(x+.65,42.2,.95,'white','none');
      a+=E(x+(x<42?-4:4),49,3.2,1.8,'#ea8d76','none');
      if(old||id==='civic')a+=C(x,44,6.7,'none',deep,1.4);
    }
    if(old||id==='civic')a+=P('M40 44h4');
    a+=P('M39 53q3 3 6 0','none',ink,1.7);
    if(id==='bakery')a+=P('M30 51Q36 46 42 49Q49 46 55 51Q47 54 42 51Q37 55 30 51Z',hair);
    return v(a);
  }

  // 维洛拉账簿的页眉是一幅港口木刻。岸线和钟楼与实景相认，笔锋按远近减淡。
  function bay(night=false){
    const line=night?'#454654':'#654938',wash=night?'#929493':'#ac9470';
    const paper='#e7dab7',light=night?'#E9B25B':'#c19465',ridge=night?'#4d5962':'#5d655e';
    const stroke=(d,c=line,g=.91)=>P(d,'none',c,g);
    const plank=(x,y,w,h,c,s=line)=>R(x,y,w,h,.33,c,s,.81);
    let out=C(329,45,night?13:22,night?'#ddd0ae':'#cf955b',line,.74);
    if(night)out+=C(336,41,11,'#e8d7b7','none');
    else for(let j=0;j<18;j++)out+=T('rotate('+(j*20)+' 329 45)',stroke('M329 16l-.2 4.5',line,.62));
    out+=P('M3 85Q47 81 72 63L112 38 138 49 186 31 216 46Q240 34 268 45L315 64Q335 49 355 55L397 36 433 48 484 75L462 85Z',wash,wash,.52);
    out+=P('M18 84Q52 76 81 64L111 39 93 61 125 48 143 53 184 32 160 58 207 44 251 70 316 67 370 49 396 37 385 64 436 53 480 78 442 87Z',paper,'none');
    for(let j=0;j<86;j++){
      const x=38+4.6*j,y=62+4*Math.sin(x*.05)+11*Math.cos(x*.084);
      out+=stroke('M'+x+' '+y+'l-3 5m5-4-3 5',wash,.68);
    }
    out+=P('M15 86Q62 61 110 63Q167 56 208 65T341 72Q413 43 481 83Z',wash,line,.66);
    for(let j=0;j<31;j++){
      const x=16.1*j+13,y=85+3*Math.sin(j*3.89),h=6+11*Math.sin(j*.786)**2;
      out+=T('translate('+x+' '+y+') scale(1 '+(h/12)+')',
        P('M-6 0Q0-5 -4-4Q0-7 -2-7L0-13 3-7H2L4-4H3L5 0Z',j%3?ridge:line,'none'));
    }
    const timber=(x,y,k,roof,loft=false)=>{
      const a=plank(-18,-26,36,26,paper)+P('M-22-25L-8-41 21-41 25-25ZM-21-25L-8-41 7-25Z',roof,line,1)+
        stroke('M-16-24V-1M5-24V-1M-16-16H18M-16-13L-8-5M3-13L-7-4M9-16V-1M-7-40L7-25')+
        repeat(4,i=>plank(-12+i*8,-22,3.1,5,night?light:ridge))+
        P('M-9 0V-10Q-5-15-2-10V0Z',ridge,line,.66)+plank(9,-50,4,9,line)+
        (loft?plank(-11,-34,6,6,paper)+C(-8,-31,1.5,line,'none'):'')+
        repeat(5,i=>stroke('M'+(2+i*3)+' -39l4 11',paper,.54));
      return T('translate('+x+' '+y+') scale('+k+')',a);
    };
    out+=timber(87,87,.472,ridge)+timber(122,87,.635,'#94664e')+timber(159,87,.946,ridge,true)+timber(195,86,.651,line);
    out+=plank(206,40,30,47,paper)+plank(211,24,20,15,paper)+
      P('M200 42Q209 35 210 31H231Q232 35 242 42ZM205 25Q214 21 221 4Q226 20 237 25Z',ridge,line,1.15)+
      P('M221 7V.5L239 2 232 5 239 8Z','#8d4936',line,.68)+
      stroke('M208 43V86M232 43V85M204 70H237M207 72H235M216 25V31M227 25V31')+
      C(221,55,10,paper,line,1.26)+stroke('M221 47V55L227 58',line,1.17);
    for(let j=0;j<12;j++)out+=T('rotate('+(j*30)+' 221 55)',stroke('M221 45.8v1.7',line,.79));
    out+=timber(250,87,.765,'#a5634a')+timber(282,86,.568,ridge,true)+timber(306,86,.412,line);
    out+=stroke('M19 88Q217 85 475 88M68 90H287M366 91H441',line,1.13);
    for(let j=0;j<38;j++){
      const x=27+(j*61.773)%402,y=93+(j*4.79)%11;
      out+=stroke('M'+x+' '+y+'q12 .75 '+(5+24*(.5+.5*Math.sin(j)))+' -.63',j%4?wash:line,.82);
    }
    const boat=stroke('M4 4 34-23M20 3V-29M19-29L31-27 20-24')+
      P('M7 1L32-20 34 1Z',paper,line,.94)+stroke('M24-12L29 0M18-7L20 0','#9d513d',1.61)+
      P('M1 5Q19 7 40 4L34 11H8Z',ridge,line,.86)+stroke('M8 8H34',paper,.92);
    out+=T('translate(309 79) scale(1.17)',boat)+T('translate(389 88) scale(.55)',boat);
    for(let j=0;j<4;j++)out+=T('translate('+(117+15*j)+' '+(18.2+6*Math.sin(j))+') rotate(-13)',stroke('M-5 0q3-1 5 2 2-4 6-3',line,1.16));
    return v(out,'0 0 490 109','mb-bay');
  }

  // 扉页在商品下垫一枝标本。墨线、纸页留白和产品轮廓保持分离。
  function specimen(kind){
    const umber='#986c4d',stem='#75643e';
    let body=P('M107 98Q68 110 36 86Q14 74 17 27M94 98Q129 85 135 46','none',stem,1.24);
    for(let k=0;k<2;k++)for(let j=0;j<11;j++){
      const t=j/10,x=k?95+42*t:19+52*t*t,y=k?98-46*t*t:35+63*t-4*Math.sin(4*t);
      const a=k?32+35*t:202-69*t,odd=j%2;
      const wheat=kind==='bakery',b=wheat?'#be8a44':odd?'#7e8356':'#959269';
      const sprig=P(wheat?'M0 0Q-8-5-14-21Q-2-15 0 0Z':'M0 0Q-14-4-15-19Q2-17 0 0Z',b,stem,.86)+
        P('M1 1L-13-16M-5-6l-6-2M-8-10l1-4','none',wheat?umber:stem,.68);
      body+=T('translate('+x+' '+y+') rotate('+(a+(odd?72:0))+') scale('+(k?.55:.64)+')',sprig);
      if(j%4===1)body+=C(x+4,y-3,1.79,kind==='pier'?stem:'#965540','none');
    }
    return v(body,'0 0 152 112','mb-specimen');
  }


  const leaf=(x,y,r,s=1,c=green)=>T('translate('+x+' '+y+') rotate('+r+') scale('+s+')',P('M0 0Q-2-17 19-16Q20 3 0 0Z',c)+P('M0 0 12-10','none',deep,1.3));
  const sprig=P('M42 31Q37 14 46 10','none',deep,4)+leaf(43,20,26,.88)+leaf(40,24,-69,.72,mint);
  const gleam=P('M26 44Q25 34 34 33','none',light,3.2);
  const berry=(x,y,r,c=coral)=>at(x,y,r,.76,P('M22 36C20 18 63 17 62 37Q59 53 43 65Q24 57 22 36Z',c)+P('M42 27 35 14 47 21 57 16 52 26 65 31 48 32 42 39 35 31 19 30 31 24 28 19Z',green)+
    repeat(7,i=>E(32+(i%3)*10+(i>5?10:0),40+Math.floor(i/3)*7,1.25,2,light,'none')));
  function plant(id){
    switch(id){
      case 'apple':case 'tomato':
        return P('M43 27C15 12 8 55 28 67Q35 73 43 69 52 74 61 66C80 48 67 14 43 27Z',id==='apple'?coral:'#f47a42')+
         P('M22 59Q44 74 65 48Q60 69 45 66Q31 70 22 59Z','#c74a42','none')+
         (id==='apple'?sprig:P('M44 11 45 25 62 23 52 31 62 38 42 34 24 39 34 30 23 22 39 25Z',green))+gleam;
      case 'pear':
        return P('M40 24C31 24 32 35 23 42C10 56 21 71 42 71S73 55 59 42C52 34 55 24 40 24Z','#e9cb51')+sprig+P('M23 53q0-5 7-10','none',light,3)+C(49,56,1.5,orange,'none')+C(56,51,1.6,orange,'none');
      case 'peach':return leaf(42,25,46,1.1)+leaf(41,25,-81,1.15,mint)+P('M42 72C19 65 9 45 22 29Q32 20 42 26Q67 15 69 43Q67 61 42 72Z','#ffa77f')+P('M43 27Q58 47 42 72','none','#bc5b4c',2)+gleam;
      case 'grape':case 'blueberry':{
        let a='';
        for(let i=0;i<9;i++){
          const x=[27,43,57,32,50,40,47,38,31][i],y=[29,26,28,40,39,48,55,60,53][i];
          a+=C(x,y,9,id==='grape'?'#9c74af':'#78a2c6')+E(x-3,y-3,2.4,1.6,light,'none');
        }return a+leaf(40,22,20,1.1)+leaf(41,21,-88,.92,mint);
      }
      case 'berry':return berry(30,36,-24)+berry(54,47,17,'#ee4840');
      case 'carrot':case 'radish':
        return T('rotate(30 42 42)',P('M42 34V15','none',green,5)+leaf(42,28,14,.95)+leaf(40,28,-83,.85,mint)+
          (id==='radish'?P('M25 44C26 20 61 24 58 45Q58 56 41 64Q25 56 25 44',coral)+P('M30 55Q42 61 54 55L40 70 42 62Z',light):
           P('M26 37Q23 25 41 27Q63 23 57 38L43 71Q40 77 37 71Z','#f59736')+P('M29 40h10m13 5h-8m-11 9h7m6 7h-4','none','#b65935',1.9)+P('M33 34h5','none',light,3)));
      case 'melon':return T('rotate(14 42 42)',P('M12 61 44 13 72 61Q40 86 12 61Z',green)+P('M16 55 44 13 68 55Q43 75 16 55Z',light)+P('M19 50 44 13 65 50Q44 69 19 50Z',coral,'none')+repeat(5,i=>E(30+(i%3)*12+(i>2?7:0),48-Math.floor(i/3)*10,1.6,2.8,ink,'none')));
      case 'pumpkin':return P('M36 32Q40 20 33 14L42 10 49 30Z',green)+repeat(4,i=>E([28,56,36,48][i],46,14,i<2?19:22,i%2?orange:'#f9a141'))+P('M17 41q2-8 6-8m10 0 3-2','none',light,3);
      case 'potato':return T('rotate(-20 42 42)',E(36,36,25,17,'#c88851')+E(45,52,24,17,'#e7b566')+repeat(7,i=>C([32,48,55,30,22,43,60][i],[54,43,61,31,35,27,49][i],1.9,'#ab6d43','none'))+P('M29 48q2-5 10-6','none',light,3));
      case 'cabbage':return C(42,42,26,'#b8cf69')+E(42,42,16,24,'#e3e890')+P('M43 69Q11 69 9 34Q37 31 45 57Z',green)+P('M35 69Q43 34 74 33Q70 72 35 69Z',mint)+P('M22 43 37 59M63 43 45 63','none',light,2);
      case 'onion':return P('M42 11C42 24 18 28 18 46Q18 67 41 68Q66 69 66 46C65 31 49 27 42 11Z','#dfab8f')+P('M40 23Q18 53 42 66Q63 48 44 24M41 67l-5 5m7-5 2 6m1-6 4 3','none','#9b694b',1.6)+gleam;
      case 'corn':case 'bait_corn':return T('rotate(22 42 42)',E(42,38,18,27,gold)+repeat(24,i=>R(30+i%4*6,18+Math.floor(i/4)*7,6,7,2,'#ffd75c','#c88431',.9))+
        P('M42 70Q14 65 18 29Q42 42 42 70Z',green)+P('M40 70Q39 39 64 33Q65 61 40 70Z',mint));
      case 'pea':return T('rotate(34 42 42)',P('M36 9Q70 29 42 74Q18 59 34 27Z',green)+C(43,32,8,'#c9df66')+C(43,48,8,'#c9df66')+C(39,61,6,'#c9df66')+leaf(38,19,-65,.6));
      case 'eggplant':case 'pepper':return T('rotate(24 42 42)',(id==='eggplant'?P('M36 22Q55 12 57 46Q69 71 39 73Q11 69 26 44Z','#9073ad'):P('M26 57Q10 32 29 23L57 23Q76 32 55 63Q41 79 26 57Z',coral)+P('M33 27Q22 53 40 68M49 32Q61 47 47 68'))+P('M44 8 45 23 56 20 53 31 43 27 33 32 32 20 40 23Z',green)+gleam);
      case 'sunflower':case 'rose':case 'tulip':case 'dryflower':case 'lavender':{
        let head;
        if(id==='sunflower')head=repeat(9,i=>T('rotate('+i*40+' 42 31)',E(42,17,7,10,gold)))+C(42,31,12,'#9f5535')+repeat(5,i=>C(37+i%3*5,28+(i>2?6:0),1.5,gold,'none'));
        else if(id==='rose')head=C(42,29,17,coral)+P('M30 30Q26 40 42 47Q61 48 62 27Q46 25 42 36L25 22','none',ink,2)+P('M36 25Q38 17 47 23L40 27','none','#943644',2);
        else if(id==='lavender')head=repeat(6,i=>T('rotate('+(i%2?-33:33)+' 42 '+(12+i*5)+')',E(42,12+i*5,5,8,'#ba8cd3')));
        else head=P('M25 17Q27 48 42 46Q60 48 59 15L49 26 42 11 35 24Z',id==='tulip'?coral:'#e59d72')+P('M27 20Q38 28 42 46M58 18Q45 25 42 46');
        let flower=P('M42 72V35','none',deep,3)+leaf(42,64,4,.94)+leaf(41,62,-82,.9,mint)+head;
        if(id==='dryflower')flower=at(27,44,-30,.8,flower)+at(55,40,28,.8,flower)+at(42,36,0,.9,flower)+P('M19 46 41 54 62 45 48 71H34Z','#f7d48b')+R(29,60,23,5,2,coral);
        return flower;
      }
      case 'tea':return P('M42 70V21','none',deep,3)+leaf(42,28,-44,.92)+leaf(42,44,-82,1.05,mint)+leaf(42,49,18,1.18)+leaf(42,62,-96,.96);
      case 'wheat':case 'rice':case 'straw':
        return repeat(3,i=>T('rotate('+(i-1)*20+' 42 67)',P('M42 71V16','none',deep,2.3)+repeat(8,j=>T('rotate('+(j%2?35:-35)+' 42 '+(18+j*4)+')',E(42,16+j*4,4,7,id==='rice'?light:gold,'#97642c',1.3)))))+R(32,55,21,5,2,coral);
      default:return '';
    }
  }
  function seedPack(id){
    const g=M.goods[id],art=plant(g.plant);
    return T('rotate(-7 42 42)',R(17,10,50,65,4,'#f7e6ba')+R(17,10,50,10,3,mint)+
      C(42,15,2.4,light)+C(42,43,21,'#fff9de','#debb82',1.2)+at(42,43,0,.66,art)+P('M24 68h24m4 0h8','none',deep,2)+
      E(65,67,6,4,gold)+E(56,73,6,4,gold));
  }

  function other(id){
    switch(id){
      case 'kit_oak':return T('rotate(-18 42 42)',repeat(3,j=>T('translate(0 '+(22-j*10)+')',
        P('M13 30 26 21H73L60 30Z','#ffcd80')+R(13,30,47,9,1,'#cf8447')+P('M60 30L73 21V30L60 39Z','#a7613c')+
        P('M20 34h13m7 0h14M32 25h19','none','#8d5334',1.2)))+E(24,55,9,6,gold)+P('M18 53h7','none',light,2));
      case 'kit_glass':return P('M34 15H50V30C80 42 70 70 49 71H35C15 70 5 43 34 30Z','#a0dcd9')+
        R(31,12,22,6,3,'#e1fcff')+P('M19 44Q43 56 65 44Q67 67 43 69Q20 67 19 44Z','#59b5c9','none')+
        P('M37 23V32Q22 40 24 49M29 58Q33 63 39 63','none','white',3)+P('M62 14V26M56 20H68','none',deep,2);
      case 'kit_clay':return P('M13 52Q16 27 37 30Q62 14 70 42L67 59Q46 76 20 66Z','#c77752')+
        P('M17 49Q37 33 54 43Q67 40 68 35M30 54Q47 46 67 52M27 31Q18 25 32 19T58 23Q61 32 45 35Q24 37 32 27L44 25',
          '#e89a6e','#915137',2)+P('M25 42q10-7 18-5','none','#fad2a4',3);
      case 'freshmilk':case 'coffeeDairy':case 'honey':{
        const dairy=id!=='honey',bottle=dairy?'#f6e7bd':'#c6842f',label=id==='freshmilk'?'#7d9985':dairy?'#a26147':gold;
        return P('M34 15L34 26Q24 29 23 38V64Q23 72 42 72Q61 72 61 64V38Q60 29 50 26V15Z','#b6be9e')+
          P('M25 34Q40 30 59 34V64Q59 70 42 70T25 64Z',bottle,'none')+
          P('M55 34V68L59 66V34Z',dairy?'#c7b796':'#a36733','none')+
          R(33,8,18,10,1.8,'#a46f42')+P('M30 25L31 15Q42 11 53 15L54 25Q50 29 47 24Q43 27 39 24Q36 29 30 25Z',label)+
          P('M31 20Q42 17 53 20M32 17L51 21','none',light,1.24)+
          P('M23 41Q42 36 61 41V58Q42 64 23 58Z',label)+C(42,49.5,11.4,light)+C(42,49.5,9,'none','#b48953',.74)+
          (id==='coffeeDairy'?bean(42,49,-26,.51,'#956243'):P('M42 42Q30 56 42 56T42 42Z',dairy?mint:gold))+
          P('M29 40L29 59M55 40V60M52 63L48 68M55 63L53 66','none',ink,.72)+
          P('M30 33l5-4m-7 6v3','none',light,2.86);
      }
      case 'henegg':return E(30,45,18,23,'#e9b67e')+T('rotate(16 51 36)',E(51,36,17,23,light))+E(45,50,16,21,'#f6d59a')+P('M35 46q2-7 7-10','none',light,3);
      case 'honeyjar':return R(18,24,48,46,10,'#ffbe4f')+R(18,40,48,21,2,'#fff7d6')+R(22,14,40,13,2,'#d97e40')+
        P('M19 21Q11 34 18 34T34 32Q43 38 50 32Q62 39 69 32L64 20Z',coral)+
        P('M17 21H67','none',light,3)+P('M41 41l9 5v9l-9 5-9-5v-9Z',gold)+P('M24 52h3m28 0h5');
      case 'd_fruitcup':return C(31,33,14,'#ff9b7e')+C(48,29,12,'#ffd477')+leaf(38,22,-80,.75)+C(58,37,10,'#f18868')+
         P('M12 40Q13 58 38 59L37 65 27 69H57L47 65 46 59Q71 58 72 40Z','#a9d8d2')+P('M24 46q3 6 12 6','none',light,3);
      case 'd_milkbread':return at(40,41,-11,.91,P('M9 35Q14 13 35 22Q47 16 56 22Q70 21 77 38V59Q74 68 22 65Q9 62 9 35Z','#c97c47')+
        P('M10 34Q18 15 35 22Q47 16 56 22Q73 20 77 38Q73 46 62 44Q51 50 42 45Q28 49 22 44Q11 42 10 34Z',gold)+
        P('M35 23q-9 4-9 12M55 23q-9 5-8 12','none',light,4)+P('M30 51V62M56 51V62','none','#995637',2));
      case 'biscuit':return C(32,35,21,'#d88c46')+C(32,35,16,gold,'#be7338',1.3)+C(51,49,21,'#d88c46')+C(51,49,17,'#ffd17a','#b66b34',1.4)+repeat(8,i=>C([24,35,19,45,55,61,51,42][i],[24,30,40,39,45,55,60,53][i],2.3,'#8b553b','none'));
      case 'cake':return P('M11 43 58 23 72 39V64L12 57Z','#f2c282')+P('M12 48 72 54','none',coral,5)+P('M11 43 58 21Q75 26 72 42V51Q68 55 65 47L45 45Q42 54 39 45Z',light)+at(45,25,0,.55,berry(42,42,8));
      case 'breadflour':case 'coffeeGreen':case 'beansLight':case 'beansMedium':case 'beansDark':{
        const hue={breadflour:'#edc988',coffeeGreen:'#86be8a',beansLight:'#edad6c',beansMedium:'#c17849',beansDark:'#794e41'}[id];
        return R(21,9,42,12,3,hue)+P('M22 19H62L69 70H15Z','#efdcaf')+R(16,63,52,7,2,hue)+
          C(42,42,16,light)+P('M28 14h28','none',light,2)+
          (id==='breadflour'?at(42,42,0,.41,plant('wheat')):bean(42,42,-25,.95,hue)+bean(64,62,30,.69,hue)+bean(54,70,-61,.54,hue));
      }
      case 'combedwool':return repeat(8,i=>C(42+Math.cos(i*.785)*20,44+Math.sin(i*.785)*14,12,light))+
          E(42,44,24,18,light,'none')+P('M25 43q0-9 9-6 4-11 14-4m-12 11q0-9 10-6m2 12q9 4 13-4','none','#b78157',1.6);
      case 'beanie':return P('M16 55Q17 20 42 20Q70 20 68 55Z',coral)+
          repeat(4,i=>P('M'+(24+i*11)+' 53Q'+(24+i*12)+' 33 42 21','none','#9a4550',1.7))+
          C(42,17,10,light)+R(12,50,60,16,5,'#ffa159')+R(41,54,15,8,2,light)+P('M45 59 48 56 51 59');
      case 'rug':return E(42,45,35,22,'#ffdd93')+E(42,45,31,18,'#c86c59')+E(42,45,23,13,light)+
          P('M24 45 42 35 60 45 42 55Z',mint)+P('M36 45l6-4 6 4-6 4Z',light);
      case 'straw':return E(42,52,34,14,'#edb95f')+P('M21 50Q23 20 42 20Q63 21 63 50Q40 59 21 50Z','#ffd782')+
          P('M23 38Q42 45 61 38L63 48Q40 57 21 48Z',coral)+leaf(52,49,39,.66);
      case 'table':return P('M16 39V69H23V42M60 39V69H67V39M48 37V58H58V37','#a56f4e')+
          R(18,35,44,15,2,'#e5a365')+P('M10 31 24 21H63L74 31V39H10Z','#c6864e')+P('M10 31H74','none',light,2)+C(40,44,2,ink);
      case 'shelf':return R(16,12,52,59,3,'#dc975f')+repeat(2,j=>R(21,18+j*25,42,21,1,'#916149')+
          repeat(5,i=>R(24+i*7,23+j*25-(i%3)*2,7,15+(i%3)*2,1,[gold,mint,coral,light,'#89b8d2'][(i+j)%5]))+P('M22 '+(39+j*25)+'h39','none',light,2));
      case 'plant':return P('M42 55V25','none',deep,3)+leaf(43,47,17,1.2)+leaf(42,45,-102,1.2,mint)+
            leaf(42,33,-42,1.06)+leaf(42,39,-67,.97,green)+P('M21 50 27 71H57L63 50Z','#d3794c')+R(18,45,48,10,3,'#ef9e66')+P('M30 61h24','none',light,2.5);
      case 'bait_shrimp':return P('M23 27Q61 12 67 41Q76 64 43 65L34 55Q62 54 50 41L27 49Q15 44 23 27Z','#fe9e76')+
        P('M44 25L48 38M56 28l-1 13M65 37l-10 8M65 53 54 51M23 33Q10 22 14 11M24 30Q18 14 36 11')+
        C(30,34,3,ink)+P('M38 55 25 51 29 67 43 64Z',coral);
      case 'bait_worm':return P('M19 51Q19 29 36 42T57 33Q55 13 35 25M20 51Q21 68 42 62','none',ink,14)+
        P('M19 51Q19 29 36 42T57 33Q55 13 35 25M20 51Q21 68 42 62','none','#dd887b',10)+P('M22 44l-6-4M27 43l1-10m8 14 5-8M50 43l4 7M52 34l11 1M47 26l3-10M16 58l9-4','none','#a45253',1.8);
      case 'bait_leaf':return plant('cabbage')+P('M15 52 57 26M20 59 66 33','none',light,2);
      case 'bait_dough':return E(41,59,33,11,'#7ac4c4')+C(26,46,13,'#efd393')+C(55,46,15,'#f6dfab')+C(41,28,13,'#f4dfa4')+C(41,53,12,'#efd094')+gleam;
      case 'bait_lure':return T('rotate(-22 42 42)',P('M14 42Q30 14 61 38L74 29V55L61 46Q28 65 14 42Z','#d59754')+
          P('M16 39Q30 16 55 35Q30 32 32 55Q20 54 14 42Z',coral)+C(25,39,5,light)+C(24,39,2,ink)+
          P('M37 39h15m-12 6h11','none',light,2.5)+E(11,41,3,4,'none'));
      default:return plant(id);
    }
  }
  function bean(x,y,r,s,hue){
    return T('translate('+x+' '+y+') rotate('+r+') scale('+s+')',E(0,0,8.6,12,hue)+P('M1-11Q-4-5 1 0Q5 4 0 11','none',light,2));
  }
  const samples=Object.create(null);
  function item(id){
    if(!M.goods[id])return icon('box',24);
    return samples[id] ||= v(E(42,73,24,3.2,'#2247541f','none')+(M.goods[id].plant?seedPack(id):other(id)));
  }
  // 只卖种子的作物也能在菜谱里看见成品。图样与种子袋正面的原株一致。
  function crop(id){
    const art=plant(id);
    return art?v(E(42,73,24,3.2,'#2247541f','none')+art):'';
  }
  // 同一地点的木刻与扉页不随价格或键入而重绘。
  const coast=[bay(),bay(true)],sprigs=new Map();
  PP.METRO_ART={item,crop,portrait,bay:night=>coast[night?1:0],icon,
    specimen(kind){
      if(!sprigs.has(kind))sprigs.set(kind,specimen(kind));
      return sprigs.get(kind);
    }
  };
})();
