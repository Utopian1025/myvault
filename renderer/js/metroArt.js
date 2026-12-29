// 维洛拉港的港口版画、街坊和各店商品。纸面插画与 3D 柜台共用人物、物种和地标。
(function(){
  'use strict';
  const PP=window.PP, M=PP.METRO;
  const ink='#324956',deep='#654d42',mint='#6a9394',green='#7f966a',gold='#e8b560',orange='#d97649',light='#f7ecce',coral='#ad4d3c';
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
    chime:'M5 15Q7 12 7 8C7 2 17 2 17 8Q17 12 19 15Q12 17 5 15ZM12 16L12 20M10 20H14M12 4V2M3.5 6L2.3 9M20 6L21.5 9',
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
  // 账本沿用在岗的发色、瞳色、领口和帽饰。每个人保留不同的眼睑弧线、颊宽与头部倾角。
  const portraits=new Map();
  const daub=(a,b,u)=>{
    const A=parseInt(a.slice(1),16),B=parseInt(b.slice(1),16);
    let c=0;
    for(const q of [16,8,0])c|=Math.round((A>>q&255)*(1-u)+(B>>q&255)*u)<<q;
    return '#'+c.toString(16).padStart(6,'0');
  };
  function portrait(id){
    id=M.site(id)?.portrait||id;
    const town=PP.METRO3D,key=(town?'p.':'l.')+id;
    if(portraits.has(key))return portraits.get(key);
    const tone=town?.appearance?.(id),fallback=colors[id]||colors.market;
    const [skin,hair,cloth,coat,,iris]=tone||[fallback[3],fallback[2],light,fallback[0],null,deep];
    const woman=tone?.length>7?!!tone[9]:['market','garden','pier','neighbour','tourist'].includes(id);
    const [hat,hue]=town?.workingHat?.(id)||({
      garden:['straw','#c79c5c'],market:['pin',hair],bakery:['toque','#f5e9d4'],courier:['hood','#954f38'],
      tourist:['cap','#d6af67'],cleaner:['cap','#977259'],neighbour:['curl',hair],civic:['sweep',hair],
      pier:['tail',hair],works:['crop',hair]})[id]||['crop',hair];
    let seed=1;for(const c of id)seed=(seed*61+c.charCodeAt(0))%223;
    const mellow=['netter','cleaner','neighbour','ringer','bakery'].includes(id);
    const long=hat==='hood'||['potter','works','boatwright'].includes(id);
    const shadow=daub(skin,'#9c4944',.33),line=daub(ink,hair,.26);
    const h=daub(hair,'#ffc988',.26),H=daub(hair,'#2b1e2c',.27);
    const k=daub(hue,'#fae8c8',.37),d=daub(hue,'#50362b',.35);
    const mantle=daub(coat,'#281e2f',.25),seam=daub(cloth,'#d3b276',.48);
    const f=(p,c,w=1.25)=>P(p,c,line,w),pen=(p,c=ink,w=.83)=>P(p,'none',c,w);
    const gleam=daub(h,'#ffe0a3',.52),thread='#f5ddae';
    let a=P('M41 3C63 2 80 19 80 40S65 80 43 80C18 81 4 63 4 41S20 4 41 3Z',daub(cloth,'#f8e9c7',.63),'#613f2c',.92)+
      pen('M6 49C0 30 16 7 33 6M19 69Q40 86 62 71M66 12Q84 27 78 51','#9d6946',.8);
    for(let j=0;j<7;j++)a+=pen('M'+(8+j*1.42)+' '+(43+j*3.65)+'q2-6 14-14','#986944',.61);
    if(hat==='hood')a+=f('M17 62C9 48 7 28 20 16Q32 3 48 6C70 8 81 30 66 61L47 72Z',hue)+
      f('M22 56C18 48 9 35 25 21Q49 3 62 28Q72 47 58 61L31 66Z',d,.81);
    if(hat==='pin'||hat==='tail'||hat==='knot')a+=f(hat==='pin'?'M39 18C13 15 20 45 14 60Q18 57 19 55L20 63 31 65 49 35Z':
      hat==='knot'?'M12 25C5 7 28-3 36 12Q48 29 22 35Z':'M31 25C6 12 11 47 7 52Q23 49 20 28L29 32Z',H);
    const tie=woman?'M31 56L39 69L51 57L45 52Z':'M28 56Q39 71 54 56L47 51Z';
    a+=f('M14 67C20 56 35 55 39 55C48 55 62 55 70 68Q57 81 40 80Q24 79 14 67Z',coat)+
      P('M14 67Q23 59 34 61L43 79Q26 79 14 67Z',mantle,'none')+
      f('M34 53L34 61Q41 67 49 61L48 52Z',shadow)+P(tie,cloth,'none');
    if(['market','bakery','works'].includes(id)||tone?.[10]==='apron'){
      a+=f('M21 61l5-2 6 11 19-1 5-11 4 2-5 17Q40 82 28 76Z',coat,.94)+
        pen('M24 61L30 73 54 72 58 61',seam,1.1)+C(31,70,1.39,gold,ink,.5)+C(53,69,1.32,gold,ink,.52);
    }else{
      a+=f('M17 62Q24 55 32 56L41 61 52 55Q62 56 67 62L58 69 49 67 42 74 31 68 25 69Z',coat,1.15)+
        pen('M20 61L26 66 31 65 42 70 49 64 57 66 65 61',seam,1.34)+C(43,65,3.37,'#bb8846','#5e3927',.74)+
        P('M42 63L45 65 43 67 41 65Z',id==='glazier'?'#498382':'#8a4438','none');
    }
    if(id==='courier')a+=pen('M54 62Q51 70 29 77',ink,4.96)+pen('M54 62Q51 70 29 77','#906141',2.58);
    if(id==='tourist')a+=pen('M25 62l9 10h13l9-10',ink,1.87)+R(32,65,17,6,2,ink)+repeat(2,j=>C(36+11*j,71,4.34,deep)+C(36+11*j,71,2.75,'#415958')+C(35+11*j,70,1,light,'none'));
    const plait=(x,n)=>T('translate('+x+' 46) rotate('+(x<38?11:-6)+')',
      repeat(n,j=>T('translate('+(j%2?1:-1)+' '+j*5+') rotate('+(j%2?12:-9)+')',
        f('M-3-3Q5-4 4 2L1 7Q-5 4-3-3Z',j%2?h:hair,1.11)))+
        f('M-1 '+n*5+'q-1 6-6 5 1-5 6-6l5 3',hair)+R(-4,n*5-1,8,3.65,1.75,id==='dairy'?mint:coral,ink,.63));
    if(['garden','reaper'].includes(id))a+=plait(21,4)+plait(62,4);
    if(id==='dairy')a+=plait(20,5);
    let b=f('M20 43Q11 18 31 12C46 7 68 12 65 38L61 48Q45 60 20 43Z',H)+
      E(22,43,5.37,6.035,skin,line,1.1)+E(63,41,4.04,4.61,skin,line,.94)+
      pen('M21 46Q17 38 23 42',shadow,1.87);
    const broad=!!(tone?.[8]>.026||mellow),temple=broad?18:long?22:20,tip=long?60:58;
    b+=f('M'+temple+' 33Q29 16 54 22Q63 27 63 39Q65 52 55 57Q48 '+(tip+3)+' 42 '+(tip+1)+'Q25 57 '+temple+' 44Z',skin,1.18)+
      P('M22 32Q26 45 29 50Q35 57 43 '+tip+'Q28 57 22 44Z',shadow,'none')+
      P('M25 35Q28 23 42 23L56 26 62 34 54 30 51 33 47 31 29 38Z',shadow,'none');
    for(const x of [28,58])b+=E(x,48,x===28?4.48:3.33,2.57,'#c758474c','none')+
      pen('M'+(x-2)+' 49l1-2m1 2l1-2',daub(skin,'#b6363a',.54),.56);
    if(['reaper','tiller','garden','charcoal','tourist'].includes(id))b+=repeat(6,j=>C((j<3?26:55)+(j%3)*2.64,46.81+j%2, .49,deep,'none'));
    // 褐墨上眼睑、薄下睑。两眼向人微偏，远端的虹膜和高光随透视略小。
    for(const sg of [-1,1]){
      const x=sg===1?54:34.5,y=41.89-sg*.347;
      const upper=mellow?3.2:woman?4.31:3.91,pupil=mellow?2.73:woman?3.51:3.27;
      const brow=mellow?'M-5-6Q-1-11 4-7':woman?'M-5-7Q0-10 4-8':'M-5-8Q1-8 5-6';
      let eye=pen(brow,H,woman?1.26:1.83)+
        P('M-5 0Q-1 '+(-upper*1.86)+' 5 0Q3 '+(upper+2)+'-2 2.6Z','#fff8e6','none')+
        E(.68,-.26,pupil-.45,pupil,iris,'none')+E(.49,-1.11,pupil-.61,2.07,line,'none')+
        E(.73,-.51,1.43,2.14,'#392331','none')+C(-.33,-1.54,1.04,'#fffae7','none')+
        C(2.09,1.32,.59,'#ffdca3','none')+
        pen('M-5-.29Q-.57 '+(-upper*1.99)+' 5-.16',line,woman?1.43:1.17)+pen('M-3.1 2.42L-1.6 2.91',shadow,.73);
      if(woman)eye+=pen(sg>0?'M4-.98l2-1.68':'M-4-1l-2.3-1.64',line,1.2);
      if(mellow)eye+=pen('M-4 4Q-1 5 2 4',shadow,.78);
      if(id==='neighbour'||id==='civic'||id==='glazier')eye+=E(0,.9,6.78,6.01,'#a2c7c81e',deep,1.21)+pen('M-5-1.35l2.32-2',thread,1);
      b+=T('translate('+x+' '+y+') rotate('+(-3*sg)+') scale('+(sg>0?.896:1)+' 1)',eye);
    }
    if(['neighbour','civic','glazier'].includes(id))b+=pen('M41 43q3-2 6.7-.32M27 42l-6-2',deep,1.13);
    b+=P('M44 44l2 3-3 .73Z',shadow,'none')+pen('M42 47q2 1 3.1.12','#a95a45',.7);
    if(['netter','herder','boatwright','coppice'].includes(id)){
      const j=id==='netter'?65:id==='boatwright'?58:62;
      b+=f('M22 43Q30 55 45 56Q59 54 63 43Q61 57 48 '+j+'L44 '+(j+1)+'Q26 '+(j-6)+' 22 43Z',hair,.81)+
        pen('M28 52l8 5m2-1 4 3m10-2 4-3',h,.98);
    }
    const smile=seed%4;
    b+=pen(smile===0?'M39 52q5 3 9-.9':smile===1?'M40 52q4 2 9-1.4':'M39 51.69q3 1.91 8-.53','#794138',1.1);
    if(smile===3&&!mellow)b+=P('M39.1 51.8Q44 53.3 47.8 51Q45 56 42 54Z','#9a4a40','none');
    if(['grower','ringer','netter','builder','bakery'].includes(id))b+=f('M44 49Q40 48 35 51Q33 52 30 50Q33 55 44 51Q53 54 58 49Q55 51 52 50Q47 48 44 49Z',hair,.8);
    // 眼前几绺碎发与围巾、草帽的边缘分开，留下发际阴影。
    const shape=woman?'M20 43Q14 20 32 13C46 7 69 12 64 39Q59 36 53 25Q52 33 40 34Q44 32 44 29Q39 35 28 35L32 31Q26 32 24 44Z':
      'M21 44Q14 22 27 16Q42 5 60 15Q68 21 64 38L58 28L53 32L50 28Q47 33 40 33L42 28Q36 34 30 34L33 30L26 33L24 43Z';
    b+=f(shape,hair)+pen('M24 34Q26 25 35 21M29 33Q37 31 41 23M61 31L58 24',h,1.37)+
      pen('M23 31l2-3M32 27q2-2 8-4M46 20q4-1 7 2',gleam,.78);
    if(hat==='curl')for(let i=0;i<8;i++){
      const t=i*.406;
      b+=T('translate('+(42-19.7*Math.cos(t))+' '+(31-15*Math.sin(t))+') rotate('+(14*i-51)+')',
        f('M-5 4Q-9-2-3-6Q6-8 6 2L3 6Q-1 5 1 2Q0-1-2 2Z',hair,.78)+pen('M-5-2Q-4-5 1-5',gleam,1.1));
    }
    if(hat==='pin')b+=pen('M20 27l12-4m-10 9 10-4',gold,2.46)+pen('M21 26l7-2m-5 7 7-3',thread,.82);
    if(hat==='sweep')b+=pen('M29 24Q50 11 59 23',h,2)+pen('M37 29Q50 16 58 25',H,1.01);
    if(hat==='tail')b+=pen('M17 27Q26 12 62 23',orange,4.2)+pen('M19 25Q31 13 60 23',thread,.84);
    if(hat==='knot')b+=pen('M11 17L39 5',gold,1.7)+C(38,6,2.53,'#688688',ink,.7);
    if(hat==='toque')b+=f('M21 24Q6 17 16 11Q19 9 24 10Q29 1 42 8Q56 0 62 11Q77 16 64 25L63 30Q46 25 23 30Z',hue,1.29)+
      P('M20 23Q42 19 64 24L62 29Q43 25 22 29Z','#d8c7af','none')+pen('M23 23Q41 18 64 24M30 14l2 7m20-8-2 7','#bd9878',1.31);
    if(hat==='felt'||hat==='straw'){
      b+=f('M20 25C21 9 31 5 43 7Q61 6 65 25',hue)+pen('M22 20Q43 13 62 20',id==='garden'?mint:d,5)+
        f('M8 28C8 19 48 16 73 24Q81 30 64 30Q44 25 21 32Q13 33 8 28Z',hue)+
        pen('M11 28Q27 20 68 25',k,1.59)+pen('M17 31Q37 24 62 28',d,1.1);
      if(hat==='straw')for(let j=0;j<12;j++)b+=pen('M'+(16+j*4)+' '+(26.8-.032*j-(j>7?0:1.45))+'l3-1',d,.67);
      b+=C(25,19,2.51,id==='garden'?coral:gold,deep,.7);
    }else if(hat==='hood'||hat==='veil'){
      b+=f('M16 36Q10 8 36 7Q63 3 69 21L68 34Q61 21 39 25Q24 25 16 36Z',hue)+
        pen('M17 30Q21 20 38 18Q56 15 66 25M21 22L29 17',k,1.1)+
        pen('M16 35Q24 22 40 23Q60 20 67 31',d,2.34);
      if(id==='courier')b+=f('M24 26Q9 22 10 6Q19 8 23 14L20 16 26 18Z',light,.71)+pen('M16 13L25 27',deep,1.1)+C(24,26,1.88,gold,ink,.53);
    }else if(hat==='cap'||hat==='roll'){
      b+=f(hat==='roll'?'M16 28Q11 15 21 11Q53-3 67 16L67 28Z':'M15 31Q18 17 26 14Q46-3 61 12Q70 16 67 29Z',hue)+
        f('M16 24Q38 19 67 24L67 31Q43 26 16 32Z',d,1)+pen('M19 26Q42 21 65 26',k,1)+
        pen('M26 20q2-4 9-6M31 20q4-2 8-3',k,1.15);
      if(id==='tourist')b+=C(46,7,3,gold,ink,.91);
    }
    a+=T('rotate('+((seed%9)-4)+' 42 49)',b);
    const mark=v(a);
    portraits.set(key,mark);return mark;
  }

  // 维洛拉账簿的页眉是一幅港口木刻。岸线和钟楼与实景相认，笔锋按远近减淡。
  function bay(night=false,shoreOnly=false){
    const line=night?'#454654':'#654938',wash=night?'#929493':'#ac9470';
    const paper='#e7dab7',light=night?'#E9B25B':'#c19465',ridge=night?'#4d5962':'#5d655e';
    const stroke=(d,c=line,g=.91)=>P(d,'none',c,g);
    const plank=(x,y,w,h,c,s=line)=>R(x,y,w,h,.33,c,s,.81);
    let out=C(329,45,night?13:22,night?'#ddd0ae':'#cf955b',line,.74);
    if(night)out+=C(336,41,11,'#e8d7b7','none');
    else for(let j=0;j<18;j++)out+=T('rotate('+(j*20)+' 329 45)',stroke('M329 16l-.2 4.5',line,.62));
    // 内湾外侧是相压的草坡。用溪谷与崖面留白区分远近；房后间有低林，
    // 高出的树各有一条透光的枝隙，不排一圈等距松针。
    out+=P('M0 82Q42 74 51 68C74 64 87 43 107 48S138 61 163 49Q204 31 244 46C282 48 309 77 351 59Q367 56 385 43T421 41C434 47 460 72 489 76L490 89H0Z',night?'#898682':'#d9b47c','none');
    out+=P('M0 86Q42 79 55 71T84 62C77 58 89 51 99 55Q109 59 142 58Q112 64 98 75L138 61Q165 53 173 56L200 47L192 60L247 52L273 73L320 78Q341 62 376 60Q390 41 405 45L401 55Q408 50 420 56T490 84Z',wash,'none');
    out+=stroke('M8 78Q60 77 91 50Q107 41 128 54M182 43Q226 29 261 53M354 59C388 52 392 22 427 45M385 51L400 40M411 45L422 50',wash,.81);
    const hills=[[42,76,12],[76,67,6],[139,67,10],[265,62,12],[355,66,7],[414,57,12],[452,71,8]];
    for(const [x,y,n] of hills){
      let hatch='';
      for(let k=0;k<n;k++)hatch+='M'+(x+3*k)+' '+(y+Math.round(3.5*Math.cos(k*.47)))+'l-2 '+(2+k%5);
      out+=stroke(hatch,night?'#65616a':'#9b7b55',.638);
    }
    out+=P('M15 86Q56 72 68 68Q78 68 96 62Q121 60 132 70Q168 58 208 68T337 77Q355 66 373 68T420 59Q454 60 481 83Z',night?'#6a7476':'#97916f',ridge,.551);
    const copse=P('M-18 1C-26-7-16-10-15-10Q-16-15-9-14C-12-19 2-21 3-15Q9-18 10-11Q19-12 18-6Q23-5 22-2L17 2Z',ridge,line,.63)+
      stroke('M-3 1L-3-11M-3-4L-11-10M-3-2Q2-8 8-8M11-2L15-6M-18-5L-13-6',wash,1.13)+
      stroke('M-10-14Q-5-20 0-15M7-10Q14-11 16-8',light,.73);
    const high=P('M-7-4C-5-7-10-12-4-15Q-6-23-1-28Q4-24 4-17C11-13 6-10 8-7Q9-2 2-3L2 1H-2L-2-2Z',ridge,line,.61)+
      stroke('M-1 1L0-20M0-12L-2-16M-.5-9L4-14M2-19L3-17',wash,1);
    for(const [x,y,k,t] of [[37,84,.93,0],[63,84,.82,1],[59,85,.41,0],[96,85,1.23,1],
        [113,85,.78,1],[137,83,1.233,0],[194,86,.72,0],[268,85,.97,0],[282,83,1.26,1],
        [306,84,.45,0],[354,85,1,0],[379,84,.98,1],[404,85,.59,0],[423,84,.71,1],
        [438,85,1.136,1],[460,84,1.28,0],[482,82,.73,0]])
      out+=T('translate('+x+' '+y+') scale('+k+')',t?high:copse);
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
    if(shoreOnly)return out;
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

  // 铁器在工作图上留准绳，烘焙品衬切开的纸面和麦穗，生鲜留纹布与一片叶。
  // 让货品一直是最大、最清晰的着色块，缩小时不把图案缠上商品轮廓。
  function specimen(kind,id){
    const line='#865b3c',hull='#946c41',leaf='#6f8059';
    const pen=(d,c=line,w=.861)=>P(d,'none',c,w);
    let body=E(78,93,58,8,'#9b684019','none')+
      pen('M10 91l5-1m4 0 9-.2M43 99q24 2 35 1M111 98l7-.5m5-.1 12-.8','#966638',.682);
    const sprig=P('M0 0C-2-8-10-9-11-15Q-1-15 2-11Q5-6 0 0Z',leaf,line,.69)+
      pen('M0 0Q0-8-8-13M-1-6L2-10M-3-9l-5-3','#d1b973',.698);
    const stem=pen('M4 1Q-10-44 13-69',leaf,1.089)+
      repeat(6,j=>T('translate('+(Math.round(j*(j-1)*.54)-1)+' '+(-13-j*7)+') scale('+(j%2?-.788:.759)+' .791)',sprig));
    if(kind==='works'||kind==='pier'){
      body+=pen('M17 32V84h8M19 35l-2-3-2 3m0 47 2 2 2-2M21 38h8m-8 8h5m-5 7h5m-5 8h8m-8 8h5m-5 7h5M126 27l-.3 46m-5-37h13m-13 35h12',hull);
      body+=kind==='works'?P('M18 89q11-9 32-1l-8 5q-11-6-19 2q-13 3-12-8q5-5 10-1l-2 5q-4-2-4 0Q16 93 18 89Z','#d4ae70',hull,1)+
        pen('M106 89q17 6 28-2q9-7-4-7q-8 1-7 7q0 7 11 6m-9-9q-3 5 1 8'):
        pen('M15 95C4 87 29 82 39 95S8 98 28 89Q57 80 68 90M98 94q12-9 19-1t12-5q4-7 4 1t10-3',line,1.533);
    }else if(kind==='bakery'){
      const wheat=pen('M-1 4L2-53',hull,1.19)+repeat(10,k=>T('translate(0 '+(-19-k*3)+') scale('+(k%2?1:-1)+' 1)',
        P('M1 0Q-1-7-8-9Q-6 0 1 0Z','#c49444',line,.938)+pen('M-7-9L-10-14',line,.63)));
      body+=T('translate(51 96) rotate(-34)',wheat)+T('translate(57 97) rotate(-46) scale(.842)',wheat)+
        pen('M104 90q12 6 27-3M119 94l5 2m6-4 5-4',hull)+
        repeat(6,k=>E(114+13*Math.sin(k*2.4),90+6*Math.cos(k*1.768),2.611,1.07,'#dbb165',hull,.646));
    }else{
      body+=P('M16 90L50 64L120 70L141 89L106 102L26 95Z',kind==='market'?'#ac4a332d':'#88987231',hull,.629)+
        pen('M20 88L31 93L105 100L135 87M30 80L47 89M27 82L43 91M115 76L127 88M116 74L131 88',kind==='market'?'#9b4130':leaf,.88)+
        T('translate(34 89) rotate(-22) scale(.763)',stem);
      if(kind==='garden')body+=T('translate(123 92) rotate(18) scale(-1 1)',stem);
      else if(id==='freshmilk'||id==='henegg'||id==='honeyjar'){
        body+=T('translate(110 87) rotate(36) scale(.64)',stem);
        for(const [x,y] of [[124,72],[121,66],[132,63]])body+=T('translate('+x+' '+y+')',
          repeat(5,j=>T('rotate('+(j*72)+')',E(0,-2,1.63,1.92,'#f8ebc9',line,.51)))+C(0,0,1.38,'#c29a37',line,.52));
      }else body+=T('translate(116 89) rotate(51) scale(-.54 .54)',stem);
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
      case 'freshmilk':case 'coffeeDairy':{
        // 吹制的圆腹乳瓶，软木塞上束一小方白麻巾。杯与牧草的图章区别两种用料。
        const fresh=id==='freshmilk',linen=fresh?'#728886':'#ac6c4d',ceramic='#fff6d9';
        const neck=P('M35 12Q37 9 49 11L48 23L36 22Z','#ae7145')+
          P('M33 17Q34 18 33 24C32 30 23 33 21 43Q18 53 22 66C27 77 56 77 62 66Q66 53 63 43C61 33 52 30 51 24Q50 18 51 17Z','#93bcb1');
        const body=P('M30 32C21 37 18 53 23 65Q27 73 42 73Q57 73 61 65Q67 47 54 32Q41 36 30 32Z',ceramic,'none')+
          P('M51 33C60 44 60 64 53 68Q45 72 27 68C37 74 54 72 60 66Q64 57 61 43L55 33Z','#c3b792','none')+
          P('M31 33Q42 36 53 33','none','#fffdf0',1.78)+
          P('M28 43C29 39 31 37 33 36M26 47L25 54','none','#ffffff',2.76)+
          P('M30 67Q45 71 54 66M55 63l2-5m1 5 2-8','none','#8d795e',.896);
        const tie=P('M27 18Q30 11 33 10Q40 7 50 9Q54 9 56 14L58 19L54 25Q50 24 48 21C46 26 40 26 37 22Q33 25 27 23Z',linen)+
          P('M30 16Q42 18 54 15M34 14L36 10M39 20V22M50 13L49 10M52 17L53 21','none',light,1.09)+
          P('M29 15Q22 9 19 14Q15 22 28 18Q20 21 22 32L28 28Q24 22 32 16Q27 24 35 30L31 32L27 28L26 20Z','#c5a56b',ink,1.03);
        const seal=E(42,51,11.9,12.87,'#edd5a0',ink,1.17)+E(42,51,10.54,11.72,linen,light,1.14);
        const brand=fresh?P('M42 42C39 47 35 49 36 54Q37 58 42 59C48 58 51 53 45 47Z',ceramic,ink,.929)+
          P('M38 52q-1 3 2 4','none','#8f9e87',1.18):bean(42,51,-29,.472,'#c48051');
        return neck+body+tie+seal+brand;
      }
      case 'honeyjar':case 'honey':{
        const tone=id==='honeyjar'?'#8f5140':'#658277';
        return P('M24 19H60V26C75 31 71 54 65 65C61 75 24 75 19 65C13 52 12 34 24 26Z','#f2c56c')+
          P('M18 38Q39 45 67 38Q70 51 63 64C61 71 23 73 20 63Q15 50 18 38Z','#c97f34','none')+
          P('M29 69Q57 69 59 61Q68 44 60 31Q75 41 62 65Q55 72 29 69Z','#93552c','none')+
          E(41,38,23.64,3.196,'#f8d575','#a76428',1.14)+
          P('M19 20L25 13Q40 9 59 13L70 31Q65 35 58 29C55 35 49 36 43 31Q36 36 30 31Q26 36 13 32Z',tone)+
          P('M27 15Q41 12 56 15M22 20Q44 24 61 19M26 19L23 31M36 16L36 20M49 23L50 31M58 25L60 30','none',light,1.14)+
          P('M30 49L42 42L54 49V58L42 65L30 58Z',light,ink,1.22)+
          E(44,49,3.142,3.59,'#ebd7a0',ink,1.06)+E(39,49,3.24,3.16,'#fff1ce',ink,1.06)+
          E(42,54,6.38,3.872,'#d48936',ink,1.14)+P('M39 52L40 57M43 51L44 57M48 53L51 51','none',ink,1.92)+
          P('M21 42Q19 48 22 56M23 59L24 61','none','#fff2be',2.395);
      }
      case 'henegg':{
        const egg=(x,y,a,hue)=>at(x,y,a,.94,
          P('M42 16C27 16 16 56 31 64Q42 70 53 64C69 56 55 16 42 16Z',hue)+
          P('M49 26C54 45 53 62 35 64Q53 69 58 54Q58 40 49 26Z','#9a483330','none')+
          P('M29 42Q30 30 39 24','none','#fff1ce',2.974)+C(48,41,1.32,'#ab6d47','none')+C(46,46,1,'#996343','none'));
        return egg(25,39,-19,'#e4b785')+egg(56,34,19,light)+egg(42,49,4,'#f1cda2');
      }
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
  // 从港巷到麦田，留空的地平线只伸入页面的一角。近处的缆桩/篱笆和远处的屋檐分开上色。
  // 列表、工坊、交谈共用一片水域。图形不截获点击，不给每行重复加边框。
  const inlets=new Map();
  function inlet(kind='harbor'){
    if(inlets.has(kind))return inlets.get(kind);
    const field=kind==='field'||kind==='garden',night=kind==='night',arch=kind==='village'||kind==='civic';
    const far=night?'#9db8bc':'#bad4d5',face=field?'#87ad91':'#82acae',shade=field?'#426f60':'#3d7185',lit='#fff2cc';
    const plane=(d,c,o=1)=>'<path fill="'+c+'" opacity="'+o+'" stroke="none" d="'+d+'"/>';
    const line=(d,c=shade,w=1.57)=>P(d,'none',c,w);
    const eave=(x,y,z,a=0)=>T('translate('+x+' '+y+') rotate('+a+') scale('+z+')',
      plane('M0 0V-23L12-38L32-34L45-21L43 0Z',lit)+plane('M22 0L21-22L44-20V0Z',face)+
      plane('M-4-19L12-40L32-37Q40-24 49-19L19-21L11-34L-1-18Z',shade)+
      plane('M5 0V-14Q9-20 14-14V0ZM27-16H31V-9H27ZM37-15H40V-8H37Z',shade)+
      line('M22-19L22 0M3-19H20M5-9H16',face,1.31));
    const cedar=(x,y,z,c)=>T('translate('+x+' '+y+') scale('+z+')',
      plane('M-8-4Q-5-17-7-25Q-4-28-6-34Q-4-34-3-46Q-3-59 0-65Q4-54 3-45Q7-42 5-32Q9-22 6-17L9-5L4-3L1-5V1H-1V-4Z',c)+
      line('M-3-10L-2-38M0-45Q0-55 1-54',lit,.96));
    const post=(u,z)=>T('translate('+u+' 127) scale('+z+')',
      plane('M-5 2L-7-43L-5-45L6-43L6 2Z',shade)+line('M-8-38L8-36M-8-34L8-32M-5-29L5-27',lit,1.49));
    const mill=T('translate(331 75)',
      plane('M-7 2L-5-28L2-36L12-28L15 2Z',lit)+plane('M-7-25Q-2-31 1-38L14-27L13-24Z',shade)+
      line('M-7 2L-4-25M3-27L7 2M4-3H13',face)+T('translate(-1 -22) rotate(-19)',
      repeat(4,i=>T('rotate('+(90*i)+')',line('M0 0V-29')+plane('M0-28H6L4-11H0Z',shade)+line('M2-27V-17',lit,.91)))+C(0,0,2,lit,shade,1.04)));
    const vessel=T('translate(303 88) rotate(-3)',
      plane('M-30-7Q-12-2 22-5L29-9Q22 2 17 3H-22Z',shade)+
      line('M1-4V-52M-14-4H22M-28-10L2-46L26-7',shade,1.03)+
      plane('M-2-44Q-6-20-26-11Q-15-8-3-9Z',lit)+plane('M3-38L21-10L7-9Z','#e7b569')+
      plane('M3-52Q15-55 17-50Q11-46 3-47Z','#ac5042')+line('M-19-2Q-2 0 18-3',lit,.87));
    const view='<svg viewBox="0 0 464 134" class="vl-inlet" role="presentation" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round" xmlns="http://www.w3.org/2000/svg">'+
      plane('M14 88Q86 78 107 64T149 48Q177 49 193 57Q228 52 255 34Q268 23 283 32Q311 58 332 48T394 46Q420 27 465 42L464 91Z',far,.524)+
      C(283,48,18,'#edbd76','none')+
      line('M238 42Q245 41 247 45Q249 41 256 40M225 51Q230 48 232 52L239 48M46 81H113M188 54L227 53M274 36h46',face,1.17)+
      line('M269 58L308 58M323 59H329M165 68H204M291 42L332 40',lit,2.18)+
      plane('M107 81Q127 70 146 70Q156 56 172 62Q186 55 200 62Q212 54 232 58L255 64L267 78Q293 85 330 80L389 55L427 62L464 58V111Z',face,.727)+
      eave(193,77,.55,-3)+eave(219,79,.49,2)+cedar(180,76,.565,face)+cedar(372,65,.557,shade)+
      (field?mill:arch?eave(357,86,1.34):'')+
      plane(field?'M0 133Q69 96 149 83T286 79Q334 71 391 73L464 70V134Z':'M0 105Q81 92 128 93T241 80Q272 81 287 82T405 75L464 89V135H0Z',far)+
      (field?line('M65 126Q183 89 301 86M193 127Q229 95 312 87M266 131Q294 101 329 91',lit,2.87):
        line('M41 110L171 103M163 98L223 96M280 96H333M314 102L339 103M226 121L330 114M73 126L158 121M372 87L403 88',lit,1.71)+vessel)+
      eave(393,81,.869)+cedar(432,77,1.19,shade)+cedar(450,86,.913,face)+
      plane('M213 134Q247 129 277 131Q304 120 339 117Q366 104 383 104T422 87L465 74V135Z',face)+
      line('M343 99Q371 112 399 86T457 64',shade,1.86)+post(347,.756)+post(407,1.183)+
      plane('M300 136Q347 117 360 121Q355 116 349 107Q360 110 368 118Q364 102 366 97L379 113Q387 103 388 96L393 101Q400 87 412 90Q417 76 429 82Q436 75 446 74Q454 60 464 59V135Z',shade)+
      line('M420 108L438 85M430 96L429 88M434 93L443 91M386 122Q390 117 397 116',lit,1.32)+'</svg>';
    inlets.set(kind,view);return view;
  }
  // 同一处海岸与商品插画只画一回。
  const coast=[bay(),bay(true)],sprigs=new Map();
  // 从港口向镇里走。远处保留灯塔、过河桥和晒帆街，近处是装卸时用的短桩与摞叠的屋脊。
  function stopView(town){
    const paper='#fff9ee',stone='#d2d7be',front=town?'#62918a':'#6296a4',wood='#466474',sun='#edbc77';
    const wash=(d,c)=>P(d,c,'none'),line=(d,c=wood,w=1.28)=>P(d,'none',c,w);
    let sky=wash('M7 59Q28 46 36 28T71 11Q94 -2 115 16Q157 4 179 38L187 64 139 75 86 66Z',
        town?'#f4e7ce':'#e0ede9')+C(town?130:59,town?20:24,11,sun,'none')+
      wash('M9 47Q33 42 47 31Q54 35 70 30Q92 16 112 33Q123 22 143 31Q166 23 182 47L183 63H31Z',town?'#bccfbf':'#b9d7d6')+
      line('M15 22q10 -2 13 2q0 -6 9 -7M73 17q7 -3 10 1q1 -4 6 -5',wood,1.14);
    if(town){
      sky+=wash('M0 71L21 59 26 51 32 51 34 39 39 42 45 42 46 34 50 33 52 46 61 48 73 36 92 39 130 30 181 47 184 73 68 77Z',front)+
        wash('M21 69Q53 63 79 49T136 41L115 56 75 77Z','#a3c7c1')+
        P('M48 54L49 35L63 22L78 35V57Z',paper,wood,1.1)+wash('M48 36L62 18L88 18L97 31 78 36 63 25 54 36Z','#ac634c')+
        P('M77 35L95 31V49L77 55Z',stone,'none')+
        line('M45 38L62 18 89 18 98 31M56 36V50M64 36V47M49 39L73 39M76 35L78 51M85 21L92 30')+
        P('M80 49V32L100 30V45Z',paper,'none')+P('M77 33L85 24L95 22L104 31Z',wood,'none')+
        P('M92 58L93 36L107 26L139 31L141 54Z',paper,'none')+
        P('M91 39L99 24L126 21L141 33L110 39L101 29L95 38Z','#c3755b',wood,1.2)+
        P('M114 52V16L120 8L127 15L128 50Z','#d7d5b8',wood,1.22)+
        P('M111 17L120 3L130 17Z',wood,'none')+line('M118 19v4M123 19v4M114 27h12M109 40v8M98 43v5M104 43v5')+
        P('M42 57Q72 47 108 47L108 63L97 65Q97 49 80 54Q72 56 70 64L62 64Q62 55 49 64Z','#e1cfab',wood,1.3)+
        line('M47 49Q69 42 112 40M51 48v6M67 44v6M89 42v5M104 41v6')+
        wash('M107 67Q104 51 123 45Q128 28 150 37Q170 22 179 41L188 62Q178 62 158 73Z','#749989')+
        line('M23 65L42 63M68 71L86 69M56 72L61 71',paper,2);
    }else{
      sky+=wash('M0 69L42 54 52 54 64 46 106 43 135 35 144 41 169 38 181 47 171 72 120 80 56 75Z','#a8ced1')+
        wash('M91 46L112 37 119 38 121 32 139 28 143 32 178 41 175 48Z',front)+
        P('M123 40L128 16H137L141 39Z',paper,wood,1.27)+
        P('M126 27L139 26L139 31L125 33Z','#ba7057','none')+
        P('M126 17V10L138 9V17Z',sun,wood,1)+
        P('M123 10L131 4L142 10ZM123 16H142V19L124 20Z',wood,'none')+
        line('M132 2V6M130 11V16M135 11V16M131 21V23')+
        P('M30 55Q46 52 92 53L108 48L96 63Q72 68 47 64Z',wood,'none')+
        P('M43 50Q65 36 77 18L78 47Z',paper,front,1.13)+
        P('M81 21L82 47Q104 50 104 44Z','#f8edcb',front,1.08)+
        P('M49 52L49 45H66V51ZM92 51L92 44H96V51Z',sun,wood,1.24)+
        line('M42 56L99 55M80 51L77 10M40 51L76 18L106 48M52 45h12M26 58h11')+
        P('M76 11L61 7L65 12L60 15L77 16Z','#b45f4c','none')+
        line('M15 68L46 66M48 73L72 71M90 67L109 66M106 57L116 55M134 50L151 49',paper,2)+
        P('M113 77L115 60L124 61L124 74M157 69L157 45L168 45L165 68',wood,wood)+
        line('M111 67Q137 82 162 55L184 59M143 46V31M174 51V40',wood,2)+
        line('M114 63L124 64M157 48H167M158 52L166 53','#ead4b8',2);
    }
    return '<svg class="mb-stop" aria-hidden="true" viewBox="0 0 188 83" stroke-linejoin="round" stroke-linecap="round">'+sky+'</svg>';
  }
  const stops=[stopView(false),stopView(true)];
  // 周转箱正在洗。水痕、斜放的盖板和晒架区分没有任务的状态。
  const tubs=v(
    E(42,68,35,6,'#c7d9d1','none')+P('M31 47L58 9L74 16L54 53Z','#bc855b',ink,1.85)+
    P('M43 39L60 14M48 45L66 17M54 44L70 24M51 21L69 29','none',deep,1.65)+
    P('M10 33L16 62Q31 74 61 64L70 34Z','#d29a68')+
    P('M21 39L25 65M36 41L38 69M54 41L51 66M65 39L60 63','none',deep,1.7)+
    P('M13 49Q37 58 67 49L66 54Q38 64 14 55Z',mint)+
    E(40,34,30,10,'#f6d7a3')+E(40,34,25,6,'#78b0b6','#96694f',1.4)+
    P('M16 37Q18 29 24 33Q24 24 33 25Q40 24 43 32Q53 30 53 38Q35 44 16 37Z','#fbfbeb','#528491',1.6)+
    C(17,22,3.6,'#f9f9ec',mint,1.6)+C(28,14,5.3,'#dfeff0',mint,1.6)+
    P('M26 15L27 12M57 35L62 34M22 46L34 48','none','#fff9e8',1.68));
  // 港口报的是原料，不能拿可出售的甜点、鱼饵和熟豆代替。锡青铜坯和蔗糖没有店铺定价。
  const imports={
    beans:item('coffeeGreen'),
    sugar:v(E(40,72,31,3,'#2247541f','none')+
      P('M10 38 54 32 75 40 26 48Z','#816451')+
      P('M16 41C19 33 24 15 29 11Q32 8 36 12L46 42Q35 49 16 41Z','#f0d0a3')+
      P('M32 14Q30 25 26 39L18 40Q24 22 29 15Z','#fff0cd','none')+
      P('M38 42Q44 21 49 17 54 14 56 19L65 41Q54 46 38 42Z','#fbebcc')+
      P('M47 20Q46 33 42 39M31 14 34 14M52 19 55 19','none','#bd8f63',2)+
      P('M10 38 26 46 26 70 11 59Z','#9c6750')+
      P('M26 46 75 40 71 64 26 70Z','#d29d70')+
      P('M26 55 73 49M16 44 17 58M35 47 34 68M66 42 64 65','none','#805442',2.2)+
      P('M48 62Q45 51 53 45M48 56Q41 55 40 50M49 54Q55 50 59 51','none','#526445',3.7)),
    metal:v(E(40,70,31,4,'#2247541f','none')+
      [[0,-10],[11,4],[1,13]].map(([x,y],j)=>T('translate('+x+' '+y+')',
        P('M7 42 48 23 66 28 22 48Z',j===1?'#c18265':'#d59471')+
        P('M7 42 22 48 21 57 6 51Z','#835446')+
        P('M22 48 66 28 66 38 21 57Z',j===2?'#ad634d':'#895446')+
        P('M10 42 22 46 61 29','none','#ffe1b8',1.7)+
        P('M14 45 17 48 14 50 12 48Z','#71938c','#573f37',1.2)+
        P('M27 40 34 37M47 31 52 29','none','#926758',1.65))).join(''))
  };
  const cargo=k=>imports[k]||item(k);
  PP.METRO_ART={inlet,item,crop,cargo,portrait,bay:night=>coast[night?1:0],icon,stopView:town=>stops[town?1:0],tubs,
    skyline:night=>bay(night,true),
    specimen(kind,id){
      const key=kind+(['freshmilk','henegg','honeyjar'].includes(id)?'-flower':'');
      if(!sprigs.has(key))sprigs.set(key,specimen(kind,id));
      return sprigs.get(key);
    }
  };
})();
