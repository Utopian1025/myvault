// 动物的小窝（进门以后看到的屋里）：和小场景同一套微缩模型画风。
// 按“家的种类”分几种屋子：土洞 / 岩洞 / 树洞、木屋、冰屋、水边 / 海里的窝；每种动物再按习性加几样自己的东西。
// 屋子是一块剖开的地：后面两面墙（左后、右后），前面敞开；动物在前面那条走。
(function () {
  const PP = (window.PP = window.PP || {});
  const D = 48, CUBE = 2.45;
  const Pp = () => PP.DPROPS, M = () => PP.g3.MAT;
  // 把一组东西按中心放大 k 倍（屋子很大，家具按场景比例做得太小会显得空）
  const SM = (m, cu, cv, k) => ({
    box: (a, b, c, d, e, f, col, mat) => m.box(cu + (a - cu) * k, cv + (b - cv) * k, c * k, cu + (d - cu) * k, cv + (e - cv) * k, f * k, col, mat),
    cyl: (u, v, z0, z1, r0, r1, col, mat, n, ...x) => m.cyl(cu + (u - cu) * k, cv + (v - cv) * k, z0 * k, z1 * k, r0 * k, r1 * k, col, mat, n, ...x),
    ball: (u, v, z, r, rz, col, mat, a, b, ...x) => m.ball(cu + (u - cu) * k, cv + (v - cv) * k, z * k, r * k, rz * k, col, mat, a, b, ...x),
  });
  const K = 2.1;
  const R = (s) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const STYLE = {
    burrow: 'den', sandburrow: 'sand', snowburrow: 'snowden', rockden: 'rock', cave: 'rock', icecave: 'icecave', hollow: 'hollow', mudhut: 'den', sandmound: 'sea', eelbed: 'sea',
    cottage: 'house', kennel: 'house', coop: 'barn', sty: 'barn', shed: 'barn', barn: 'barn', stonehut: 'stone', treehouse: 'tree', leafhut: 'tree', grasshut: 'hut', duckhouse: 'house', tent: 'hut',
    lilyhut: 'pond', reedhut: 'pond', lodge: 'lodge', shellhouse: 'sea', reef: 'sea', jar: 'sea', nestpost: 'hut', cliffnest: 'rock', igloo: 'igloo', icehole: 'igloo',
  };
  // 每种屋子的样子：地面、墙、墙顶、灯光
  const LOOK = {
    den:     { floor: ['#8a6644', '#7a5838'], fm: 'pdirt', wall: '#6a4a34', wm: 'pdirt', top: '#5a9a48', tmm: 'pgrass', roots: true, amb: [0.5, 0.42, 0.36], sun: [0.98, 0.8, 0.6] },
    sand:    { floor: ['#e0c494', '#d4b484'], fm: 'psand', wall: '#c89e6c', wm: 'psand', top: '#e8cc9c', tmm: 'psand', roots: false, amb: [0.56, 0.48, 0.38], sun: [1, 0.86, 0.66] },
    snowden: { floor: ['#e8eef6', '#d8e2ee'], fm: 'psnow', wall: '#b4cce0', wm: 'psnow', top: '#f4f8fc', tmm: 'psnow', amb: [0.5, 0.54, 0.62], sun: [0.92, 0.9, 0.86] },
    rock:    { floor: ['#6a6476', '#5e5a6a'], fm: 'prock', wall: '#4c4858', wm: 'prock', top: '#3c3846', tmm: 'prock', amb: [0.38, 0.36, 0.44], sun: [0.95, 0.75, 0.55], dark: true },
    icecave: { floor: ['#cfe6f5', '#b8d8ee'], fm: 'pice', wall: '#94b4d0', wm: 'pice', top: '#e2f1fb', tmm: 'psnow', amb: [0.48, 0.56, 0.66], sun: [0.86, 0.92, 1] },
    hollow:  { floor: ['#9a6a44', '#8a5e3c'], fm: 'pplank', wall: '#6a4630', wm: 'pplank', top: '#4f8c46', tmm: 'pleaf', roots: true, amb: [0.46, 0.4, 0.34], sun: [1, 0.8, 0.56] },
    house:   { floor: ['#b4845a', '#a87a54'], fm: 'pplank', wall: '#efe0c8', wm: 'pstone', top: '#8a5a3a', tmm: 'pplank', house: true, amb: [0.56, 0.5, 0.44], sun: [1, 0.86, 0.66] },
    barn:    { floor: ['#d8b04a', '#c49a3a'], fm: 'pthatch', wall: '#a8603e', wm: 'pplank', top: '#7a3a2e', tmm: 'pplank', house: true, amb: [0.54, 0.46, 0.38], sun: [1, 0.84, 0.6] },
    stone:   { floor: ['#8a8076', '#7a7266'], fm: 'pstone', wall: '#a89e92', wm: 'pstone', top: '#6a6470', tmm: 'pstone', house: true, amb: [0.5, 0.48, 0.46], sun: [1, 0.8, 0.58] },
    tree:    { floor: ['#a87a54', '#9a6c48'], fm: 'pplank', wall: '#7a5238', wm: 'pplank', top: '#46803c', tmm: 'pleaf', house: true, amb: [0.5, 0.48, 0.38], sun: [1, 0.88, 0.62] },
    hut:     { floor: ['#d8c49a', '#c8b48a'], fm: 'psand', wall: '#c8a860', wm: 'pthatch', top: '#b4904a', tmm: 'pthatch', house: true, amb: [0.56, 0.5, 0.4], sun: [1, 0.86, 0.62] },
    pond:    { floor: ['#7a8a5a', '#6a7a4e'], fm: 'pdirt', wall: '#5a6a3e', wm: 'pdirt', top: '#5aa64e', tmm: 'pgrass', roots: true, water: true, amb: [0.46, 0.5, 0.44], sun: [0.92, 0.94, 0.8] },
    lodge:   { floor: ['#7a5838', '#6a4a30'], fm: 'pdirt', wall: '#6a4630', wm: 'pplank', top: '#5a9a48', tmm: 'pgrass', water: true, amb: [0.44, 0.42, 0.4], sun: [1, 0.82, 0.6] },
    sea:     { floor: ['#e0cc9c', '#d4bc8c'], fm: 'psand', wall: '#8a7a8a', wm: 'prock', top: '#6a8a9a', tmm: 'prock', sea: true, amb: [0.4, 0.54, 0.64], sun: [0.7, 0.86, 1] },
    igloo:   { floor: ['#b8d8ee', '#a6cce6'], fm: 'pice', wall: '#dce9f4', wm: 'psnow', top: '#f8fbff', tmm: 'psnow', blocks: true, amb: [0.52, 0.58, 0.68], sun: [0.9, 0.94, 1] },
  };
  // 屋主留下的一个爱好。颜色也出现在织物、窗边和食器上，方便在不看门牌时辨认。
  const STORY={
    fox:        ['basket','#ec7944','闻闻山莓的香气','bloom','berries'],
    hedgehog:   ['basket','#a85a35','看看栗子堆','wind','chestnut'],
    rabbit:     ['basket','#f08a47','翻翻胡萝卜篮','wind','carrot'],
    hamster:    ['wheel','#e3934b','拨动橡木跑轮','wind','rungs'],
    marmot:     ['garden','#eaac42','看看晒干的山菊','bloom','daisy'],
    fennec:     ['chime','#c79058','摇响月牙风铃','music','moon'],
    meerkat:    ['perch','#e19b56','瞧瞧守望的土台','wind','dune'],
    arctichare: ['garden','#739aca','寻找雪下的苔藓','snow','moss'],
    arcticfox:  ['geode','#7cb8e4','看看冻住的浆果','snow','berry'],
    porcupine:  ['pile','#ab7955','翻动松果堆','wind','cone'],
    dragon:     ['geode','#a36bd2','让龙晶发亮','spores','dragon'],
    brownbear:  ['pot','#d58525','看看蜂蜜罐','bloom','honey'],
    snowleopard:['perch','#729cc6','看看高处的雪印','snow','ridge'],
    polarbear:  ['geode','#52b9ce','看看冰里的鱼影','snow','fish'],
    bat:        ['perch','#9f86cf','晃晃倒挂的树枝','music','roost'],
    deer:       ['garden','#68a677','闻闻新鲜的蕨叶','wind','fern'],
    parrot:     ['perch','#eb6354','碰碰彩羽秋千','music','swing'],
    monkey:     ['garden','#deb638','拨一拨香蕉叶','wind','banana'],
    tiger:      ['perch','#ce773c','看看树皮上的抓痕','wind','scratch'],
    lion:       ['perch','#d9a354','晒晒暖烘烘的石台','light','rock'],
    zebra:      ['wheel','#535e73','瞧瞧黑白条纹鼓','music','drum'],
    antelope:   ['garden','#af8e51','碰碰草穗','wind','gold'],
    hippo:      ['pot','#9983b4','拍拍泥浆缸','drops','mud'],
    cat:        ['basket','#cc6589','拨一拨毛线团','music','yarn'],
    dog:        ['wheel','#5086bd','转转彩色飞盘','wind','disc'],
    chick:      ['basket','#f1a039','看看蛋壳里的小草','bloom','sprout'],
    pig:        ['basket','#da8496','闻闻红苹果','bloom','apple'],
    sheep:      ['wheel','#c482ae','转动纺车','wind','spindle'],
    cow:        ['chime','#bd6054','摇响牛铃','music','bell'],
    yak:        ['chime','#469a9b','拨动山间彩带','wind','flag'],
    alpaca:     ['basket','#d57458','翻翻彩色毛绒球','wind','wool'],
    duck:       ['chime','#4b9ebd','轻摇芦管风铃','music','reed'],
    frog:       ['garden','#50965e','看看荷花苞','bloom','lotus'],
    capybara:   ['basket','#d58439','闻闻小柑橘','bloom','orange'],
    crab:       ['shell','#e36c4a','听海螺里的潮声','reef','conch'],
    seagull:    ['perch','#498cb3','拨拨海风里的羽毛','wind','feather'],
    otter:      ['pile','#668c94','看看打磨过的卵石','drops','stone'],
    turtle:     ['garden','#52aa89','看看嫩海草','reef','grass'],
    gardeneel:  ['garden','#dba74b','瞧瞧花园鳗的小沙洞','reef','holes'],
    shark:      ['shell','#62a1c9','看看礁边的小银鱼','reef','shoal'],
    octopus:    ['pot','#ad6dbe','看看陶罐里的贝壳','reef','shell'],
    penguin:    ['pile','#377ca2','翻看筑巢的小石子','snow','ring'],
    seal:       ['geode','#83a5cd','轻轻敲响冰柱','music','icicle'],
    albatross:  ['basket','#5f87ab','理一理巢里的软羽','wind','feather'],
    camel:      ['pot','#ba6b4d','听听水罐里的声音','drops','water']
  };
  const shade=(col,f)=>PP.DIO.shade(col,f);
  function keepsake(W,sp,u,v){
    const [type,c,,,form]=STORY[sp],m=W.mesh,T=M(),P=Pp(),trim=shade(c,.64);
    const pale='#ffe5ae',wood='#795234',dark='#50333a',stone='#858693',stem='#4b814a';
    const ball=(x,y,z,r,h,col)=>m.ball(u+x,v+y,z,r,h,col,0,4,7,.06,x+y);
    const pole=(a,b,r,col,tip=r)=>m.stem([u+a[0],v+a[1],a[2]],[u+b[0],v+b[1],b[2]],r,tip,col,0,6);
    const cyl=(h,H,r,R,col,k=12)=>m.cyl(u,v,h,H,r,R,col,0,k);
    if(type==='basket'){
      const straw=form==='feather',fruit=['apple','orange','berries'].includes(form),wool=form==='wool'||form==='yarn';
      cyl(0,3.1,3.15,4.45,straw?'#ad855e':'#ad703e',14);
      for(let j=0;j<3;j++)cyl(.48+j*1.27,1+j*1.27,3.56+j*.5,3.69+j*.52,j===1?wood:'#ebbe77',14);
      cyl(3.49,3.57,3.99,4,'#633728');
      for(let i=0;i<8;i++){
        const a=i*2.4,r=i?2.52:0,x=Math.sin(a)*r,y=Math.cos(a)*r,z=i?3.9+R(i)*.46:5.23;
        if(form==='carrot'){
          const b=[x*1.18,y*1.12,z+2.4];
          pole([x,y,2],b,.4,'#ff8a40',1);
          for(let j=0;j<3;j++)m.leaf([u+b[0],v+b[1],b[2]],a+j,.92,1.5,stem,0);
        }else if(straw){
          ball(x,y,z,.83,.47,i%2?'#e9e8da':'#8e97a2');
          if(i<4)pole([x,y,z],[x+1.1,y-.55,z+3.42],.62,i%2?c:'#f3f6f8',.1);
        }else{
          const col=wool?[c,pale,'#508e9a','#efa66b'][i%4]:form==='sprout'?'#faf5db':c;
          ball(x,y,z,wool?1.52:1.23,wool?2.64:1.93,col);
          if(wool)for(let j=0;j<3;j++)m.cyl(u+x,v+y,z-.63+j*.6,z-.39+j*.6,1.54,1.54,shade(col,.72),0,9,false);
          if(fruit||form==='sprout')m.leaf([u+x,v+y,z+1.64],a,.64,1.75,stem,0);
          if(form==='chestnut')ball(x+.2,y+.43,z+1.15,.73,.85,'#e4b777');
        }
      }
      if(!straw&&!wool&&form!=='carrot'){
        let prev=[-4.4,0,3];for(let j=1;j<=12;j++){const a=Math.PI*j/12,p=[-4.4*Math.cos(a),0,3+8*Math.sin(a)];pole(prev,p,.26,'#be894e');prev=p;}
      }
      return;
    }
    if(type==='wheel'){
      if(form==='disc'||form==='drum'){
        const drum=form==='drum';
        for(let i=0;i<(drum?7:4);i++)cyl(i*1.1,(i+1)*1.1,drum?3.35:3.85-i*.24,drum?3.35:4-i*.24,i%2?drum?'#f2ecd8':'#f6c34d':c);
        if(drum){for(let j=0;j<2;j++)pole([j*3-2,-2,8],[-j*4+2,3,8.38],.21,wood);}
        else ball(3.38,2.66,1.4,1.3,1.31,'#e56651');
        return;
      }
      const n=form==='rungs'?18:12;
      for(const i of [-1,1])pole([3*i,0,0],[0,0,7],.46,wood);
      for(let i=0;i<n;i++){
        const a=i*6.283/n,b=(i+1)*6.283/n;
        const at=(a,off)=>[4.65*Math.cos(a),off,7.6+6.7*Math.sin(a)];
        for(const side of [-1,1])pole(at(a,side*1.45),at(b,side*1.45),.5,side>0?c:trim);
        pole(at(a,-1.45),at(a,1.45),.3,pale);
        if(i%3===0)pole([0,1.45,7.6],at(a,1.45),.22,wood);
      }
      ball(0,1.6,7.6,.96,1.38,pale);
      if(form==='spindle'){ball(3.33,2.75,1.73,1.76,2.5,'#f5eeda');pole([3.33,2.75,3],[2.48,1.45,12],.13,pale);}
      return;
    }
    if(type==='pot'){
      cyl(0,2,2.25,3.3,trim);cyl(2,5.44,3.3,3.42,c);cyl(5.44,7.5,3.42,2.55,c);
      cyl(7.55,8.2,2.88,2.88,trim);cyl(8.24,8.31,2.44,2.44,dark);
      cyl(3,3.43,3.43,3.44,pale);cyl(4.23,4.7,3.48,3.48,pale);
      const fill=form==='water'?'#61bed4':form==='mud'?'#845344':form==='honey'?'#f8b539':'#e8a994';
      cyl(8.32,8.39,2.28,2.28,fill);
      if(form==='honey'){
        for(let j=0;j<4;j++)pole([j*.62-.3,2,8.65],[j*.66-.3,2.86,5.63+R(j)*1.45],.45,fill,.23);
        pole([-.2,0,7.94],[-2,1,12.4],.23,wood);ball(-2,1,12.4,.94,1.58,'#deb662');
      }else if(form==='shell'){
        for(let i=0;i<5;i++){const x=Math.sin(i*2.4),y=Math.cos(i*2.4);ball(x*1.5,y*1.5,8.74,.95,1.21,i%2?'#f4c8ac':'#f2efdd');P.shell(W,u+x*4.3,v+y*4.3);}
      }else for(const side of [-1,1]){
        const at=[side*4.15,0,6];pole([side*2,0,7],at,.46,c);pole(at,[side*3.1,0,4.5],.46,c);
      }
      return;
    }
    if(type==='geode'||type==='pile'){
      const ice=form==='berry'||form==='fish',ring=form==='ring';
      if(ice){
        m.ball(u,v,0,4.33,7.25,'#71bfdf',0,4,7,.078,u,true);
        ball(.52,.48,6.67,1.43,.71,form==='fish'?'#9aadc4':'#ed6d7d');
        ball(2.47,1.44,3.95,1.23,1.89,'#cfeff5');
      }else if(type==='geode'){
        for(let i=0;i<5;i++){
          const a=i*2.512,x=Math.sin(a)*2.34,y=Math.cos(a)*2.34;
          const p=[x,y,1],q=[x*1.43,y*1.43,i===0?12:6+R(i)*4];
          pole(p,q,1.51,i%2?c:shade(c,1.26),1.04);
          pole(q,[q[0]*1.12,q[1]*1.14,q[2]+2.47],1.04,'#e4f3ff',.02);
        }
        W.light(u,v,7,{always:true,col:c,r:13});
      }else{
        for(let j=0;j<13;j++){
          const a=j*2.4,r=ring?3.8:Math.sqrt(j/13)*3.9,cone=form==='cone',z=ring?1:1.1+(4-r)*1.06;
          ball(Math.sin(a)*r,Math.cos(a)*r,z,1.35,cone?2.3:1.33,[c,shade(c,1.27),shade(c,.78)][j%3]);
          if(cone)ball(Math.sin(a)*r,Math.cos(a)*r,z+1.41,.92,1.35,'#cd8c53');
        }
      }
      return;
    }
    if(type==='shell'){
      if(form==='conch'){
        for(let i=0;i<9;i++)ball(-2.6+.53*i,Math.sin(i*.81),2.26,2.5-i*.21,3.8-i*.31,i%2?c:'#f5cfb4');
        m.disc(u-2.7,v+2.61,3.2,1.28,'v','#6e4656',0,8);P.starfish(W,u+2.6,v+3.6);
      }else{
        P.tableCoral(W,u,v,'#81bca5',1.14);
        for(let j=0;j<3;j++){
          const z=8+j*2.45;
          ball(j*2-2,1,z,1.4,1.17,j%2?c:'#c4e0f5');
          pole([j*2-2.86,1,z],[j*2-4.22,1,z],.23,c,.99);
          ball(j*2-1,1.85,z+.33,.29,.44,dark);
        }
      }
      return;
    }
    if(type==='chime'||form==='roost'||form==='swing'){
      for(const i of [-4,4])pole([i,0,0],[i,0,13.3],.44,wood);
      pole([-4.45,0,13.55],[4.45,0,13.55],.56,wood);
      if(form==='swing'||form==='roost'){
        for(const i of [-3,3])pole([i,0,13.5],[i,.8,5],.19,pale);
        pole([-3.7,.8,5],[3.7,.8,5],.56,form==='swing'?c:wood);
        for(let j=0;j<4;j++)m.leaf([u+j*.6-4,v,13],j,.3,1.56,form==='swing'?['#e56758','#4885b7','#f6ba4c'][j%3]:'#627459',0);
      }else for(let i=-2;i<=2;i++){
        const z=9+Math.cos(i*1.5),x=i*1.57;
        pole([x,0,13.5],[x,0,z],.1,pale);
        if(form==='flag')m.box(u+x-.74,v-.1,z-4.33,u+x+.74,v+.2,z,['#4073aa',pale,c,'#e2674b','#f4c656'][i+2],0);
        else if(form==='moon') {ball(x,0,z,i===0?1.35:.62,1.54,'#fede7d');if(!i)ball(.71,.42,z+.55,1,1.13,c);}
        else if(form==='bell'){m.cyl(u+x,v,z-1.9,z,.92,.45,i%2?c:'#ffc45b',0,7);ball(x,0,z-2,.36,.61,dark);}
        else pole([x,0,z],[x,0,z-4.7+R(i)*2],.45,i%2?c:pale);
      }
      return;
    }
    if(type==='perch'){
      const tree=form==='scratch'||form==='feather';
      if(tree){
        cyl(0,10,1.91,1.66,wood,8);cyl(10,10.4,1.83,1.8,'#e4b772',8);
        for(let i=-1;i<2;i++)pole([.5*i,1.86,3.4],[.5*i+.65,1.62,8.7],.12,form==='scratch'?dark:'#fff5da');
        if(form==='feather')for(let j=0;j<6;j++)m.leaf([u,v,10.42],j,.6,2.72,j%2?c:'#e6eee9',0);
      }else{
        const ice=form==='ridge',dune=form==='dune';
        for(let i=0;i<3;i++)m.blob(u+Math.sin(i*2),v-i*.41,i*3.1,4.28-.62*i,3.8,i===2&&ice?'#eff7ff':dune||!ice?shade(c,.73+i*.18):stone,0,i+u,4,7);
        if(dune)cyl(9.72,9.83,1.34,1.43,dark);
        if(ice)for(let i=0;i<3;i++)ball(i-1,.13,9.6,.47,.33,'#728ea8');
      }
      return;
    }
    // 植物保留各自的生长方式。鳗鱼的沙穴、莲叶和芦草都从低处开始。
    const sea=form==='grass'||form==='holes',moss=form==='moss',lotus=form==='lotus';
    cyl(0,1.05,4.23,4.53,sea?'#e0c790':moss?'#b6dbeb':lotus?'#439da6':'#74503e');
    for(let i=0;i<11;i++){
      const a=i*2.4,r=3.48*Math.sqrt(i/11),x=r*Math.sin(a),y=r*Math.cos(a),h=4+R(i)*5;
      if(form==='holes'){
        ball(x,y,1.1,.89,.61,'#eccb9d');
        m.cyl(u+x,v+y,1.74,1.78,.52,.52,'#533b3d',0,7);
      }else if(moss||lotus){
        ball(x,y,1.39,1.22,moss?1.03:.34,i%2?'#83ab65':'#60935a');
        if(lotus&&i%3===0){pole([x,y,1.41],[x,y,4],.19,stem);ball(x,y,4.64,1.12,1.68,'#ef8699');}
      }else{
        const gold=form==='gold',banana=form==='banana',col=gold?'#dca556':stem;
        pole([x*.77,y*.77,.66],[x,y,h],.21,col,.13);
        for(let j=0;j<(gold?1:3);j++)m.leaf([u+x,v+y,h-j*1.5],a+j*2.7,.72,banana?2.88:1.96,i%2?col:'#79b059',0);
        if(form==='daisy'||gold||banana&&i%2===0)ball(x,y,h+.24,gold?.39:.79,gold||banana?2.01:.74,c);
      }
    }
  }
  const FOOD = {
    cat:'fish',dog:'bone',fox:'berries',hedgehog:'bugs',rabbit:'carrot',hamster:'seeds',marmot:'herb',
    fennec:'bugs',meerkat:'bugs',arctichare:'herb',arcticfox:'fish',porcupine:'carrot',
    dragon:'gem',brownbear:'honey',snowleopard:'bone',polarbear:'fish',bat:'bugs',
    deer:'apple',parrot:'banana',monkey:'banana',tiger:'bone',lion:'bone',zebra:'hay',antelope:'hay',hippo:'herb',
    chick:'seeds',pig:'apple',sheep:'hay',cow:'hay',yak:'herb',alpaca:'hay',duck:'seeds',frog:'bugs',capybara:'apple',
    crab:'shell',seagull:'fish',otter:'shell',turtle:'herb',gardeneel:'shell',shark:'fish',octopus:'shell',
    penguin:'fish',seal:'fish',albatross:'fish',camel:'herb'
  };
  function food(W,u,v,sp,look) {
    const kind=FOOD[sp],c=STORY[sp][1],m=W.mesh,sea=look.sea;
    const dish=sea?'#f5c4b7':look.house?c:'#ab7545',edge=sea?'#fff3db':'#f2c881';
    m.cyl(u,v,.16,.6,3.07,3.07,shade(dish,.69),0,12);
    m.cyl(u,v,.6,2.23,3,3.83,dish,0,12);
    m.cyl(u,v,2.23,2.61,3.93,3.88,edge,0,12);
    m.cyl(u,v,2.61,2.67,3.26,3.29,kind==='honey'?'#ffaf2f':shade(dish,.58),0,12);
    const ball=(x,y,z,r,h,col)=>m.ball(u+x,v+y,z,r,h,col,0,3,7);
    if(kind==='fish'||kind==='bone'){
      for(let i=0;i<2;i++){
        const y=v-1+2*i,col=kind==='fish'?i?'#659bbb':'#9dccd6':'#fff0d8';
        m.stem([u-1.48,y,3.46],[u+1.48,y,3.6],.47,.85,col,0,6);
        if(kind==='fish'){
          m.stem([u-1.25,y,3.46],[u-2.38,y,3.46],.14,.92,col,0,5);
          ball(1.55,y-v,3.56,.94,1.03,col);ball(1.95,y-v+.23,4.28,.29,.36,'#2b3146');
        }else for(const x of [-1.6,1.6])for(const a of [-.38,.38])ball(x,y-v+a,3.59,.61,.88,col);
      }
    }else if(['hay','herb','carrot','banana'].includes(kind)){
      for(let i=0;i<14;i++){
        const x=Math.cos(i)*1.8,y=Math.sin(i)*1.8,z=3+R(i)*3.48;
        if(kind==='carrot')m.stem([u+x*.38,v+y*.44,2.66],[u+x,v+y,z],.29,.73,'#e77d36',0,6);
        if(kind==='banana')m.stem([u+x*.39,v+y*.44,2.66],[u+x,v+y,z],.55,.33,'#ffd13a',0,5);
        else m.leaf([u+x,v+y,z],i,.72,1.71,kind==='hay'?'#e6be54':i%2?'#71b752':'#5a9b48',0);
      }
    }else{
      const colors={berries:['#a63759','#e05663'],seeds:['#b8813e','#f4cc72'],honey:['#ffdb6a','#f8b640'],
        apple:['#d34e3e','#f9984e'],bugs:['#814936','#ae643f'],shell:['#f8d4c4','#efad9a'],gem:['#56d6ba','#b383ca']}[kind];
      const n=kind==='apple'?4:kind==='seeds'?19:11;
      for(let i=0;i<n;i++){
        const a=i*2.4,r=Math.sqrt(i/n)*2.58,x=Math.cos(a)*r,y=Math.sin(a)*r,z=3+(2.55-r)*.57;
        ball(x,y,z,n<5?1.28:n>13?.52:.84,n<5?1.95:.94,colors[i%2]);
        if(kind==='apple')m.leaf([u+x,v+y,z+1.7],a,.44,1.23,'#74ae4a',0);
      }
    }
  }
  function bed(W,u,v,look,sp){
    const m=W.mesh,T=M(),c=STORY[sp][1],light=shade(c,1.36),trim=shade(c,.75);
    const frost=look.blocks||sp==='polarbear'||sp==='arcticfox'||sp==='arctichare';
    const ring=(z,h,r,col,mat=0)=>m.cyl(u,v,z,z+h,r,r+.21,col,mat,18);
    if(look.house){
      ring(.24,1.37,5.8,'#86532f',T.pthatch);ring(1.61,1.19,6.07,'#c38745',T.pthatch);
      ring(2.79,.55,6.43,'#f1c27a');
      for(let j=0;j<20;j++){
        const a=j*.314,x=u+Math.cos(a)*6.23,y=v+Math.sin(a)*6.23;
        m.cyl(x,y,.52,3.11,.22,.32,j%2?'#a4673b':'#de9e5c',0,5);
      }
      m.ball(u,v,3.1,5.8,2.87,c,0,5,12);
      m.ball(u-1.89,v-1.55,5.47,2.68,1.25,'#fff3d6',0,4,8);
      // 折到篮沿外的毛毯，厚缝线和两道浅条纹随垫子下垂。
      for(let j=0;j<9;j++){
        const x=u-2.7+j*.6,col=j===1||j===7?'#f9e4c1':j%2?trim:light;
        let prev=[x,v-.46,6.2];
        for(let k=1;k<=5;k++){
          const b=[x,v+1.21*k,6.2-k*k*.102-.064*Math.abs(j-4)];
          m.quad(prev,[prev[0]+.61,prev[1],prev[2]],[b[0]+.61,b[1],b[2]],b,col,0);prev=b;
        }
        m.box(x,prev[1],2.12+j%2*.4,x+.6,prev[1]+.3,prev[2],col,0);
      }
      return;
    }
    if(look.sea){
      ring(.07,.76,5.44,'#508d7d');
      for(let j=0;j<26;j++){
        const a=j*2.4,r=Math.sqrt(j/25)*5.4,x=u+Math.cos(a)*r,y=v+Math.sin(a)*r;
        m.leaf([x,y,.88],a,.22,2.77,j%2?'#68b491':'#398673',0);
        if(j%3===0&&j>12)m.ball(x,y,1.33,.83,.78,j%2?light:'#f5debc',0,3,7);
      }
      for(let j=0;j<14;j++)Pp().shell(W,u+Math.cos(.45*j)*6.52,v+Math.sin(.45*j)*6.52,j%2?'#ffd4c4':'#ffeac3');
      return;
    }
    if(frost){
      ring(.18,.78,6.33,'#856945');ring(.96,1.34,6.2,'#d6b281');ring(2.31,.81,5.91,'#efe4cf');
      m.ball(u,v,3.14,4.43,1.52,light,0,4,10);
    }else{
      ring(.16,1.8,5.98,'#9b692f',T.pthatch);ring(1.82,.84,5.21,'#c69342',T.pthatch);
      m.ball(u,v,2.23,4.8,1.23,'#ddac5a',0,4,7);
    }
    for(let i=0;i<27;i++){
      const a=i*.233,r=5.44+R(i)*.95,x=u+Math.cos(a)*r,y=v+Math.sin(a)*r;
      const col=frost?i%2?'#f7ecd9':'#d7c4aa':['#dba74b','#ecc269','#b57543'][i%3];
      m.ball(x,y,1.92+(i%3)*.4,1.1,1.58,col,frost?0:T.pthatch,3,6);
      if(!frost)m.stem([x,y,2.85],[x-Math.sin(a)*2.18,y+Math.cos(a)*2.18,3.89],.28,.19,i%2?'#edcd72':'#a46339',0,4);
    }
    for(let i=0;i<10;i++)m.leaf([u+Math.cos(i*2.4)*2.3,v+Math.sin(i*2.4)*2.3,3.46],i,.15,1.84,i%2?light:c,0);
  }
  function toy(W, u, v, sp, look) {
    const m = SM(W.mesh, u, v, K), P = Pp();
    if (sp === 'cat') { m.ball(u, v, 0.9, 0.9, 0.9, '#e86a6a', 0, 5, 8); for (let i = 0; i < 6; i++) m.box(u + 0.8 + i * 0.4, v + Math.sin(i) * 0.4, 0.1, u + 1.1 + i * 0.4, v + Math.sin(i) * 0.4 + 0.12, 0.2, '#e86a6a', 0); m.cyl(u - 3, v + 2, 0, 6, 0.6, 0.6, '#c8a878', M().pthatch, 8); m.box(u - 4.2, v + 0.8, 6, u - 1.8, v + 3.2, 6.6, '#a87a54', M().pplank); return; }
    if (sp === 'dog') { m.ball(u, v, 0.9, 0.9, 0.9, '#f0c040', 0, 5, 8); P.bones(W, u + 2.4, v - 1); return; }
    if (look.sea) { P.anemone(W, u, v); P.starfish(W, u + 2.4, v - 0.6); return; }
    if (look.water) { m.cyl(u, v, 0, 0.4, 1.6, 1.6, '#5aa64e', 0, 10); m.ball(u + 2.2, v, 0.5, 0.6, 0.6, '#f4f0e0', 0, 4, 6); return; }
    if (look.house) { m.ball(u, v, 0.9, 0.9, 0.9, '#7ab0d8', 0, 5, 8); for (let i = 0; i < 3; i++) m.box(u + 1.6, v - 1 + i * 0.1, 0, u + 2.6, v + 0 + i * 0.1, 0.5 + i * 0.5, ['#e86a6a', '#f0c040', '#7ab0d8'][i], 0); return; }
    // 洞里：松果、小石头、一根羽毛
    for (let i = 0; i < 4; i++) m.ball(u + i * 0.9 - 1.3, v + (i % 2) * 0.8, 0.5, 0.5, 0.7, ['#8a5a3a', '#a8a0a8', '#7a4a2a', '#c8a060'][i], 0, 3, 6);
  }
  function walls(W,look,sp,st){
    const T=M(),wood=look.house||look.blocks;
    const dirt=st==='den'||st==='sand',jar=sp==='octopus',cold=['snowden','icecave'].includes(st);
    const side=jar?'#945544':look.wall,sm=jar||cold||st==='rock'||look.sea?0:T[look.wm];
    const top=jar?'#d88767':look.top,tm=jar||st==='rock'||look.sea?0:T[look.tmm];
    // 从天井中心向剖面两边逐级变矮。立面高低、根须与岩沿共用同一张高度场。
    W.each((u,v,i)=>{
      const far=Math.max(u,v),near=Math.min(u,v);
      let h=29.4;
      if(wood){
        if(near>1)return;
      }else{
        const width=3.3+Math.max(0,19-far)*.54+1.8*PP.DIO.NZ(u/4,v/6,57);
        if(near>=width)return;
        const wave=PP.DIO.NZ(u/6,v/6,13)*4.4;
        h=Math.round(28.7+wave+2.4*Number(near<2)-Math.max(0,far-17)*.52);
        if(jar)h=Math.round(35-far*.37-near*.34);
        if(dirt&&near>3)h-=1.36;
      }
      W.h[i]=h;W.side[i]=side;W.sm[i]=sm;W.top[i]=top;W.tm[i]=tm;
    });
  }
  function rug(W,sp,look,st){
    const m=W.mesh,c=STORY[sp][1],edge=shade(c,.57),light=shade(c,1.45),cream='#f4dc9c';
    const rect=(x,y,w,h,z,k)=>m.box(x,y,z,x+w,y+h,z+.06,k,0);
    if(look.house){
      rect(17,15,18,19,.04,edge);rect(17.6,15.6,16.8,17.8,.1,cream);
      rect(18,16,16,17,.16,c);
      for(const j of [0,1]){
        rect(18,16.8+j*14.78,16,.53,.22,light);
        for(let i=0;i<13;i++){
          const hue=i%2?cream:edge,x=17.68+i*1.32;
          rect(x,j?34:14.25,.52,.76,.04,hue);
          rect(x,17.68+j*12.31,.66,.82,.22,hue);
        }
      }
      for(let i=-3;i<=3;i++){
        const w=4-Math.abs(i);
        rect(26-w,24+i,w*2,1,.26,light);
        if(w>1)rect(27-w,24+i,(w-1)*2,1,.32,edge);
        if(w>2)rect(28-w,24+i,(w-2)*2,1,.38,cream);
      }
      return;
    }
    // 天然地面只留下足迹、潮线、碎石和松散的草屑。冰屋把足印连成一条路。
    const cold=['igloo','snowden','icecave'].includes(st),step=shade(look.floor[0],cold?.74:.7);
    for(let i=0;i<14;i++){
      const a=32+i*.88,x=a+2*Math.sin(i*.53)+.65*(i%2),y=35+i*.7;
      if(look.sea){
        if(i%2)m.stem([x-1.34,y,.21],[x+1.15,y-1.5,.21],.14,.09,'#f7ebc7',0,4);
      }else if(i%2===0||cold){
        m.cyl(x,y,0,.1,.48,.44,step,0,6);
        if(cold){m.cyl(x-.36,y-.61,0,.1,.15,.16,step,0,4);m.cyl(x+.12,y-.68,0,.1,.14,.18,step,0,4);}
      }
    }
    if(look.blocks){
      m.cyl(26,30,.02,.21,6.8,6.65,edge,0,18);m.cyl(26,30,.21,.26,5.84,5.6,light,0,18);
      m.cyl(26,30,.27,.35,4.5,4.5,'#e4e8ee',0,16);
    }
  }
  function decorWalls(W,look,sp,st){
    const m=W.mesh,P=Pp(),T=M(),H=29.4,c=STORY[sp][1],light=shade(c,1.33),trim=shade(c,.71);
    const wood='#75482f',dark='#563630',cream='#f9dfab';
    rug(W,sp,look,st);
    if(look.house){
      // 内墙木裙、细横梁、两端斜撑。窗帘缝线和帷幔保留同一个颜色家族。
      for(const [h,t,col] of [[0,1.15,dark],[1.1,4.6,wood],[5.7,.64,'#ad714c'],[26.6,1.38,dark],[28.6,1.28,wood]]){
        m.box(2,2.04,h,D,2.81,h+t,col,T.pplank);m.box(2,2.12,h,2.81,D,h+t,col,T.pplank);
      }
      for(const a of [2.82,46.93]){
        m.box(2,a-.86,0,3.3,a+.88,H,wood,T.pplank);m.box(a-.86,2,0,a+.88,3.31,H,wood,T.pplank);
        const s=a<10?1:-1;
        m.stem([a,2.72,20],[a+6.4*s,2.72,27],.52,.52,'#9b6244',0,5);
        m.stem([2.72,a,20],[2.72,a+6.4*s,27],.52,.52,'#9b6244',0,5);
      }
      for(const [u,w] of [[15,5.1],[31.6,5.1]]){
        m.box(u-w-.74,2.13,8.2,u+w+.74,2.66,22.6,wood,T.pplank);
        m.box(u-w,2.67,9,u+w,2.79,22,'#9adbea',T.glow);
        m.box(u-w,2.78,9,u+w,2.87,12.5,'#8cba74',0);
        m.disc(u+2.43,2.86,18.55,1.37,'v','#ffe3a2',T.glow,9);
        m.box(u-.22,2.88,9,u+.22,3.15,22,dark,0);
        m.box(u-w,2.88,15.78,u+w,3.15,16.44,dark,0);
        m.box(u-w-1.23,2.15,8,u+w+1.23,4.05,8.92,'#a26c42',T.pplank);
        m.box(u-w-1.55,3.05,22.38,u+w+1.55,3.58,22.94,dark,0);
        for(const s of [-1,1]){
          const x=u+w*s;
          m.quad([x+s,3.24,22.32],[x-s*2.56,3.24,22.32],[x-.35*s,3.48,13.6],[x+s,3.48,13.6],c,0);
          m.quad([x,3.51,22.32],[x-s*.97,3.51,22.32],[x,3.72,13.6],[x+.57*s,3.72,13.6],light,0);
          m.box(x-.83,3.25,13.22,x+.91,3.8,13.93,cream,0);
          m.quad([x+s,3.33,13.22],[x-.35*s,3.33,13.22],[x-1.77*s,3.33,9.3],[x+s,3.33,9.3],trim,0);
        }
        W.light(u,3.4,17,{r:17,col:'#ffdf9b'});
      }
      // 左侧门上的小圆窗、门坎和织花壁毯。
      m.box(2.15,5.3,.05,3.34,14.64,16.35,dark,0);
      m.box(3.34,6.12,.12,3.68,13.86,15.58,wood,T.pplank);
      m.disc(3.73,10,11.41,2.48,'u',trim,0,12);m.disc(3.78,10,11.41,1.94,'u',cream,T.glow,12);
      m.ball(3.92,12.28,6.04,.44,.75,'#efbf55',0,3,6);
      m.box(3.22,5,.03,5.56,15,.42,trim,0);
      m.box(2.9,31.46,9.4,3.18,40.43,22.03,c,0);
      for(const t of [10,20.32])m.box(3.2,31.46,t,3.38,40.43,t+.93,cream,0);
      for(let i=0;i<9;i++){
        if(i%2)m.box(3.25,31.46+i,7.1,3.54,31.95+i,9.44,trim,0);
        const k=4-Math.abs(i-4);
        if(k)m.box(3.45,35.97-k*.75,11.57+i,3.66,35.97+k*.75,12.58+i,k%2?light:cream,0);
      }
      // 横梁托住吊灯，木架上的书有高矮不同的书脊。
      m.box(2,10.5,27.61,10.94,11.28,28.6,dark,0);m.box(10.1,2.44,27.61,10.94,11.28,28.6,dark,0);
      m.cyl(10.5,10.86,22.8,28,.11,.11,dark,0,5);
      m.cyl(10.5,10.86,19.3,22.8,2.22,.67,c,0,9);
      m.cyl(10.5,10.86,18.7,19.32,2.24,2.24,cream,0,9);
      m.ball(10.5,10.86,18.15,1.21,1.74,'#ffcf80',T.glow,4,6);
      W.light(10.5,10.86,18,{r:18,col:'#ffcf80',always:true});
      m.box(39,2.64,10.1,46.5,4.51,10.97,wood,0);
      for(let i=0;i<5;i++){
        m.box(39.67+1.23*i,2.92,10.97,40.76+1.23*i,4.2,15+R(i)*2,[trim,'#71679e',light,'#447a76','#bc6951'][i],0);
        m.box(39.8+1.23*i,4.22,12,40.59+1.23*i,4.28,12.64,cream,0);
      }
      return;
    }
    if(look.blocks){
      for(let i=0;i<7;i++){
        const z=i*4.22,cold='#90bbd5';
        m.box(2,2,z,D,2.22,z+.39,cold,0);m.box(2,2,z,2.22,D,z+.39,cold,0);
        for(let k=2+(i%2)*3.2;k<47;k+=6.4){
          m.box(k,2,z,k+.21,2.24,z+4.2,cold,0);m.box(2,k,z,2.24,k+.21,z+4.2,cold,0);
        }
      }
      for(const x of [16,34]){
        m.disc(x,2.32,16,4.06,'v','#5889b4',0,14);
        m.disc(x,2.41,16,3.53,'v','#c8eeff',T.glow,14);
        m.box(x-.21,2.43,11.74,x+.21,2.68,20.26,trim,0);
        m.box(x-4.21,2.43,15.69,x+4.21,2.68,16.17,trim,0);
      }
      m.box(2.2,5.75,.03,3.13,12.7,8.4,'#446a93',0);
      m.disc(3.13,9.21,8.4,3.46,'u','#446a93',0,10);
      return;
    }
    const cold=['icecave','snowden'].includes(st),jar=sp==='octopus';
    // 弯曲的洞口有独立的入口，洞壁长着根、贝、结冰的水滴或石英。
    const rim=look.sea?'#618f99':cold?'#91bbd6':st==='rock'?'#716185':st==='sand'?'#b8835c':'#8b5c34';
    for(let i=0;i<9;i++){
      const a=Math.PI*i/8;
      m.blob(10.13+Math.cos(a)*4.57,10.83,5+Math.sin(a)*8.37,1.31,2.21,rim,0,i,3,6);
    }
    m.box(6.43,10.37,0,13.83,10.64,5.62,'#292239',0);
    m.disc(10.13,10.71,5.58,3.57,'v','#292239',0,10);
    for(const s of [-1,1])m.cyl(10.13+s*4.42,10.77,0,6.1,1.48,1.16,rim,0,6);
    for(let j=0;j<2;j++)for(let i=0;i<9;i++){
      const t=13.4+i*3.94;
      let d=1;
      while(d<17&&W.H(j?t:d,j?d:t)>0)d++;
      const u=j?t:d,v=j?d:t,h=W.H(j?t:d-1,j?d-1:t);
      if(h<5)continue;
      const p=[u,v,h-.84],q=[u+.45,v+.3,h-(3.65+R(j*14+i)*7.57)];
      if(jar){
        for(let a=0;a<3;a++)m.ball(u-.34,v-.24,h-1.37-a*3.4,2.57,.87,a%2?'#733e39':'#db9570',0,3,7);
        if(i%3===0)m.ball(...q,1.56,2.04,'#f7b497',0,4,6);
      }else if(look.roots){
        const root=st==='pond'?'#618246':'#684026';
        m.stem(p,q,.54,.16,root,T.bark,5);
        m.stem(q,[q[0]+.44,q[1]-.27,q[2]-2.47],.25,.04,root,T.bark,5);
        if(i%3!==0)for(let a=0;a<3;a++)m.leaf([u+.21,v+.45,h-2.25-a*1.45],i+a,-.16,1.72,i%2?'#679946':'#84a853',0);
        m.blob(...p,2.14,2.32,i%2?'#6a954e':'#527f42',T.pleaf,i,4,7);
      }else if(look.sea){
        for(let a=0;a<3;a++)m.ball(u+.23,v+.33,h-2.44-a*1.52,2.55-a*.32,1.31,a===0?shade(c,1.27):c,0,4,7);
        m.blob(...q,1.13,1.7,'#eda184',0,i,3,6);
      }else if(cold||st==='rock'){
        m.stem(p,q,1.29,.19,cold?'#80b7d5':i%2?'#9884b6':'#84708f',0,6);
        m.stem([u+1.23,v+.36,h-1],[u+1.72,v+1.12,h-4.82],.91,.11,cold?'#c2edff':'#615877',0,6);
        if(i%3===0)m.blob(...p,2.27,2.4,cold?'#f0f9ff':'#676176',0,i,3,7);
      }else{
        for(let a=0;a<3;a++)m.blob(u+.44,v+.47,h-2.24-a*2.37,2.43-a*.29,1.7,['#e5b67b','#b68867','#d49d69'][a],0,i+a,3,6);
      }
    }
    if(!look.sea&&!cold&&st!=='sand'){
      P.lantern(W,20.6,6.7,19.4);W.light(20.6,6.7,17,{r:18,col:'#ffc783',always:true});
    }
  }
  function make(sp) {
    const kind = (PP.DIO.HOMEKIND || {})[sp] || 'burrow', st = STYLE[kind] || 'den', look = LOOK[st];
    return {
      meta: { ground: look.floor[0], groundMat: 0, cliff: look.wall, noSeason: true, noSnow: true, inside: true, amb: look.amb, sunCol: look.sun, dark: !!look.dark,
        slab: [look.wall, PP.DIO.shade(look.wall, 0.85), PP.DIO.shade(look.wall, 0.7), PP.DIO.shade(look.wall, 0.55)] },
      homes: [],walk:{X0:-48,X1:46,Y0:41,Y1:75},
      signAt: look.house || look.blocks ? [3.4,9.8,0,3.2,15]:[10.2,10.7,0,4,12],
      build(W) {
        const MT = M(), fm = MT[look.fm];
        W.paint(['r', 0, 0, D, D], (u, v) => (PP.DIO.NZ(u / 4, v / 4, 5) > 0.5 ? look.floor[0] : look.floor[1]), fm);
        if (look.fm === 'pplank') W.paint(['r', 0, 0, D, D], (u, v) => (((u | 0) % 6 === 0) ? PP.DIO.shade(look.floor[0], 0.86) : (((u / 6) | 0) + (v | 0) % 2) % 2 ? look.floor[0] : look.floor[1]), fm);
        walls(W,look,sp,st);
        if(look.water){
          W.pool(['e',40,10,5.33,3.65,.18],{z:-.6,deep:2,bed:'#4a6a5a'});
          W.wspots.push([40,10,-.6]);
        }
        // 按实物前沿放置设施点。门口向前投影到走道，不让伙伴走进墙里。
        W.spotsW={door:[17,24,0],bed:[16.1,27.3,0],eat:[29.5,24.6,0],play:[38,20,0],treasure:[19.1,40.1,0]};
      },
      dress(W) {
        const m=W.mesh,P=Pp(),T=M(),[,c,tip,pattern]=STORY[sp];
        const cold=st==='snowden'||st==='icecave',rock=st==='rock',sand=st==='sand';
        decorWalls(W,look,sp,st);
        W.touch({action:'bed',tip:look.house?'拍拍小软垫':look.sea?'拂过海草床':'轻轻理一理小窝',pattern:'bed',color:c},()=>bed(W,14.7,24,look,sp));
        W.touch({action:'eat',tip:'看看碗里的食物',pattern:'food',color:'#ffbc62'},()=>food(W,26.8,21.7,sp,look));
        W.touch({action:'play',tip:sp==='cat'?'碰碰猫爬架':look.sea?'看看海葵':'碰碰小玩具',pattern:look.sea?'reef':'music',color:shade(c,1.31)},()=>toy(W,35.6,17.2,sp,look));
        W.touch({action:'treasure',tip,pattern,color:c},()=>keepsake(W,sp,16.75,39));
        if(look.house){
          // 有火光的炉台与收纳柜分列左右，留出地毯让小动物躺下。
          m.box(3,18,0,7,25,9,'#584657',T.pbrick);
          m.box(6.9,19.4,1.3,7.2,23.6,6.4,'#402132',0);
          m.box(7.21,19.85,1.43,7.3,23.22,4.7,'#ff9a3a',T.glow);
          m.box(4,20.4,9,5.6,22.67,27,'#59424a',T.pbrick);
          m.box(2.78,17.45,8.18,7.48,25.55,9.42,'#985938',T.pplank);
          m.cyl(6,19.7,9.46,11.25,.79,1.09,c,0,7);
          W.light(7.3,21,3,{r:18,col:'#ffa860',always:true});W.fires.push([7.4,21,2]);
          for(let i=0;i<5;i++)m.leaf([6,19.7,11],i*1.3,.85,1.77,i%2?'#688f53':'#4b9545',0);
          m.box(38,5.8,0,45,11.3,6.83,'#99643c',T.pplank);
          m.box(37.61,5.5,6.8,45.42,11.62,7.59,'#b1784e',T.pplank);
          for(let j=0;j<2;j++){
            m.box(38.44,11.4,.52+j*3.16,44.59,11.72,3.11+j*3.16,'#be8a57',T.pplank);
            m.ball(41.43,11.81,1.71+j*3.16,.36,.49,'#ffdd73',0,3,6);
          }
          for(let i=0;i<3;i++)m.box(39.64+i*.49,6.47,7.58+i*.64,43.21+i*.49,9.77,8.19+i*.64,[c,'#f1e3cc','#568784'][i],0);
          P.barrel(W,6.3,41);P.crate(W,8.6,44,1.1);
          m.cyl(42,27,0,3.64,1.79,2.16,c,0,10);
          for(let i=0;i<13;i++){
            const a=i*2.4;m.leaf([42+Math.sin(a),27+Math.cos(a),3.4+i*.21],a,.86,2.52,i%2?'#4f914e':'#71ab56',0);
          }
        }else if(look.blocks||cold){
          P.iceblock(W,42,8,1.24);P.iceblock(W,7,39,1.37);P.iceblock(W,41,28,1);
          for(const [u,v] of [[8,32],[43,38],[8,44],[36,40]])P.rock(W,u,v,.68,{moss:false,col:'#aaccdc'});
          if(cold){P.crystal(W,40,15,{col:'#90c7dc',s:1.26});P.crystal(W,7,21,{col:'#a4c2da',s:.75});}
          W.light(24,8,12,{r:22,col:'#a4e1ff',always:true});
        }else if(look.sea){
          P.tableCoral(W,7.7,29,c,1.09);P.coral(W,41.5,30,{col:'#f0b060'});P.brain(W,42,10,{col:'#e89a7e'});
          P.kelpstem(W,43,6,20);P.kelpstem(W,6,40,18);P.kelpstem(W,8,41.5,10);
          P.shell(W,20,10);P.starfish(W,10,16);P.starfish(W,34.6,27);
          for(let i=0;i<9;i++)P.shell(W,24+R(i)*16,38+R(i+16)*6,i%2?'#f4dede':'#ecb89c');
          for(const [x,y,n] of [[.21,.74,5],[.74,.72,7]])W.fx.push({k:'bubbles',fx:x,fy:y,n,fh:.33,sp:.15,ph:x});
        }else{
          if(look.water){
            P.reeds(W,43,13.4,6);P.reeds(W,36,8,4);P.tallgrass(W,43,24,4);
            P.log(W,6,32,6,'v',{shrooms:true});P.stump(W,42,31,1.2);
          }else if(sand){
            P.cactus(W,8,34,.76);P.cactus(W,42,9,.88);
            P.boulders(W,43,14,3,.93,{col:'#c99369',moss:false});
          }else if(rock){
            const blue=['#96befa','#b680dc','#6adbc9'];
            P.crystal(W,8,33,{col:blue[0],s:1.33});P.crystal(W,43,28,{col:blue[1],s:1.12});
            P.crystal(W,41,9,{col:blue[2],s:1.42});
            W.light(42,9,8,{r:18,col:blue[2],always:true});
          }else{
            for(const [u,v,s2,col] of [[8,30,1.6,'#c66252'],[10.5,32.5,1.1,'#e8a040'],[7,34,.9,'#c66252'],[42,30,1.3,'#e8a040']])P.mushroom(W,u,v,s2,{col});
            P.hay(W,42,14);P.log(W,37,40,6,'v',{shrooms:true});P.glowshroom(W,20,9,.65);
            W.light(20,9,5,{r:11,col:'#64d4b4',always:true});
          }
          P.rock(W,44,40,1.1,{moss:!sand&&!rock});P.rock(W,6,42,.9,{moss:!sand&&!rock});
          P.stump(W,29,9,1.12);
          m.cyl(29,9,3.26,6.43,.72,.64,'#fff0c5',0,8);m.ball(29,9,7.12,.34,1.26,'#ffd36a',T.glow,3,5);
          W.light(29,9,7.13,{r:14,col:'#ffcc70',always:true});
        }
      },
    };
  }
  PP.DHOMES = { make, style: (sp) => STYLE[(PP.DIO.HOMEKIND || {})[sp] || 'burrow'] || 'den' };
})();
