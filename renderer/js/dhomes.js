// 动物的小窝（进门以后看到的屋里）：和小场景同一套微缩模型画风。
// 按“家的种类”分几种屋子：土洞 / 岩洞 / 树洞、木屋、冰屋、水边 / 海里的窝；每种动物再按习性加几样自己的东西。
// 屋子是一块剖开的地：后面两面墙（左后、右后），前面敞开；动物在前面那条走。
(function () {
  const PP = (window.PP = window.PP || {});
  const D = 48;
  const Pp = () => PP.DPROPS, M = () => PP.g3.MAT;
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
  // 同类洞穴的地表也取自屋主所在的生境。稀树草原用干草、暖岩和遮荫，南极留冰架和露石。
  const REGION={
    arctichare:'snowden',arcticfox:'snowden',polarbear:'icecave',snowleopard:'icecave',
    penguin:'penguin',seal:'seal',albatross:'albatross',
    fox:'den',hedgehog:'den',deer:'grove',parrot:'canopy',monkey:'tree',tiger:'banyan',
    bat:'bat',porcupine:'stoneNest',lion:'acacia',antelope:'grass',zebra:'grass',hippo:'marsh',
    chick:'barn',pig:'sty',duck:'duck',camel:'tent',seagull:'shore',crab:'conch'
  };
  Object.assign(LOOK,{
    penguin:{...LOOK.snowden,floor:['#d2e6ed','#b7d3e6'],top:'#dbeaf4',wall:'#7995a9'},
    seal:{...LOOK.icecave,water:true,wall:'#89c1e4',top:'#d0f0fa',waterCol:'#186189'},
    albatross:{...LOOK.sand,floor:['#aba294','#9d9181'],wall:'#7b736c',top:'#c4d9da',tmm:'psnow',amb:[.47,.49,.53],sun:[.93,.91,.81]},
    grove:{...LOOK.den,floor:['#8a9b52','#7d883e'],fm:'pgrass',wall:'#755236',top:'#78a643'},
    canopy:{...LOOK.hollow,floor:['#966338','#865833'],wall:'#653b26',top:'#386a37',roots:true},
    banyan:{...LOOK.den,floor:['#648541','#5b7b3c'],fm:'pgrass',wall:'#503a2b',top:'#3e7139',amb:[.42,.46,.35]},
    bat:{...LOOK.rock,floor:['#594e68','#4b435a'],fm:'pdirt',wall:'#40354f'},
    stoneNest:{...LOOK.rock,floor:['#92704f','#806147'],fm:'pdirt',wall:'#68616b',top:'#8a7e6b',dark:false},
    acacia:{...LOOK.sand,floor:['#d9a75e','#ca9859'],wall:'#a06e4d',top:'#bf8c56'},
    grass:{...LOOK.sand,floor:['#d4af62','#cba354'],fm:'pthatch',wall:'#947247',top:'#d6b46a',tmm:'pthatch'},
    marsh:{...LOOK.pond,floor:['#988257','#89734f'],wall:'#695234',waterCol:'#4f9e8e'},
    sty:{...LOOK.barn,floor:['#c28c5f','#b3794e'],fm:'pdirt'},
    duck:{...LOOK.lodge,wall:'#85573d',top:'#9eb452',roots:true},
    tent:{...LOOK.hut,floor:['#cba45a','#ae884b'],wall:'#b26043',wm:'pthatch',top:'#993f38'},
    shore:{...LOOK.sand,floor:['#ebd0a0','#dfc58b'],wall:'#92725d',top:'#d4ba8b',water:true,waterCol:'#328aae'},
    conch:{...LOOK.sea,wall:'#c28d79',top:'#edb49b',floor:['#f3d699','#e7bc86'],sun:[1,.87,.73],amb:[.55,.5,.43]}
  });
  const styleFor=sp=>REGION[sp]||STYLE[PP.DIO.HOMEKIND?.[sp]]||'den';
  const icy=st=>['icecave','snowden','penguin','seal'].includes(st);
  const stone=st=>['rock','stoneNest','bat','albatross'].includes(st);
  const steppe=st=>st==='grass'||st==='acacia';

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
        if(!drum)W.fx.push({k:'disc',u,v,z:4.52});
        if(!drum)ball(3.38,2.66,1.4,1.3,1.31,'#e56651');
        return;
      }
      const n=form==='rungs'?18:12;
      for(const i of [-1,1])pole([3*i,0,0],[0,0,7],.46,wood);
      for(let i=0;i<n;i++){
        const a=i*6.283/n,b=(i+1)*6.283/n;
        const at=(a,off)=>[4.65*Math.cos(a),off,7.6+6.7*Math.sin(a)];
        for(const side of [-1,1])pole(at(a,side*1.45),at(b,side*1.45),.5,side>0?c:trim);
        pole(at(a,-1.45),at(a,1.45),.3,pale);
      }
      ball(0,1.6,7.6,.96,1.38,pale);
      W.fx.push({k:'spokes',u,v:v+1.45,z:7.6,n:n/3,col:form==='rungs'?'#99572e':'#985974'});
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
    const frost=icy(styleFor(sp));
    const ring=(z,h,r,col,mat=0)=>m.cyl(u,v,z,z+h,r,r+.21,col,mat,18);
    const st=styleFor(sp),bedding=st==='sty'||st==='barn';
    if(bedding){
      // 畜棚用有挡木的干草铺，鸡的蛋窝用绕圈的细秸，不给所有物种复制同一只绒篮。
      if(sp==='chick'){
        ring(.1,1.76,4.5,'#925333',T.pthatch);ring(1.8,.82,4.95,'#bf915e',T.pthatch);
        for(let i=0;i<19;i++){
          const a=i*.33,b=a+.54;
          m.stem([u+Math.cos(a)*4.47,v+Math.sin(a)*4.47,2.28],[u+5*Math.cos(b),v+5*Math.sin(b),3.4],.47,.33,i%2?'#d4ac65':'#f1d78c',T.pthatch,5);
        }
        m.ball(u,v,2.31,3.8,1.53,'#efe1b7',T.cloth,4,12);
        for(let i=0;i<4;i++)m.ball(u-2.07+1.24*i,v-3.17,3.38,.87,1.76,i%2?'#e7c99b':'#f7e7bc',0,4,7);
      }else{
        m.box(u-6.28,v-4.82,.11,u+6.3,v+4.8,.78,'#83583a',T.pplank);
        for(let s of [-1,1]){
          m.box(u+s*6.06-.39,v-4.8,.57,u+s*6.06+.41,v+4.8,3.14,'#855841',T.pplank);
          for(let d of [-1,1]){
            m.cyl(u+s*6.06,v+d*4.46,.04,4.21,.64,.57,'#734732',T.pplank,6);
            m.cyl(u+s*6.06,v+d*4.46,3.54,3.93,.66,.66,'#9e825a',T.metal,6);
          }
        }
        m.box(u-6.03,v-4.85,.57,u+6.04,v-4.17,3.42,'#956345',T.pplank);
        for(let i=0;i<9;i++){
          const x=u-3.52+(i%3)*3.47,y=v-2.76+Math.floor(i/3)*2.64;
          m.ball(x,y,1.04,2.65,1.54+R(i)*1.12,i%2?'#d4ad6a':'#deb474',T.pthatch,3,8,.16,i+24);
        }
        for(let i=0;i<26;i++){
          const x=u+(R(i)-.5)*10.9,y=v+(R(i+13)-.5)*8.41;
          m.stem([x,y,3.33],[x+R(i)*2.64-1,y+.9,3.15],.16,.08,i%2?'#e8c583':'#96643a',0,4);
        }
        if(sp==='sheep')for(let i=0;i<6;i++)m.ball(u-4+i*1.29,v-2+R(i),3.46,1.47,1.36,'#e7dcc4',T.cloth,3,7,.09,i);
        if(sp==='pig')for(let i=0;i<3;i++)m.ball(u+4.2,v-2.72+i*1.89,3.56,1.3,1.43,'#c58d7a',T.cloth,3,7,.11,i);
      }
      return;
    }
    if(frost||sp==='albatross'){
      const coast=sp==='penguin'||sp==='albatross',snow=sp==='seal'||sp==='polarbear'||sp==='snowleopard';
      const base=snow?'#94b7c8':coast?'#787776':'#957765';
      m.ball(u,v,.36,5.44,1.29,base,0,4,12,.08,7);
      m.ball(u+.31,v,.79,4.79,1.36,snow?'#adcdd6':coast?'#b69a75':'#cfb896',0,4,11,.08,8);
      for(let j=0;j<19;j++){
        const a=j*.33,x=u+Math.cos(a)*(5.58+R(j)*.78),y=v+Math.sin(a)*4.76;
        const col=shade(base,.83+R(j)*.46),h=R(j+41)+1.25;
        m.ball(x,y,.61,1.45,h,col,0,3,7,.14,j);
        if(snow||j%4===0)m.ball(x,y,h+.3,1.14,.79,'#e2ebec',T.psnow,3,7,.07,j);
        if(!coast&&!snow)m.stem([x,y,2.44],[x-1.96*Math.sin(a),y+1.86*Math.cos(a),3.17],.34,.27,'#c5ac84',T.pthatch,5);
      }
      if(snow){
        for(let j=0;j<5;j++)m.ball(u+Math.sin(j*2.34)*2.34,v+Math.cos(j*2.34)*1.58,2.05,.76,.22,j%2?'#98bacb':'#dce6e8',T.psnow,3,6);
      }else{
        for(let j=0;j<7;j++)m.leaf([u+Math.sin(j*2.34)*2.2,v+Math.cos(j*2.34)*2,1.92],j,.21,1.71,j%2?'#e5d7bb':'#b49973',0);
      }
      return;
    }
    if(st==='banyan'||st==='grove'||st==='canopy'||st==='pond'||st==='marsh'){
      // 不同宽度的叶片从叶心叠压到外圈，形成树冠与湿地的软垫。
      const crown=st==='canopy'||st==='grove';
      m.ball(u,v,.93,5.87,1.49,'#6d7540',0,4,10,.12,17);
      for(let i=0;i<21;i++){
        const a=i*2.4,k=Math.sqrt(i/20),x=u+Math.cos(a)*k*4.93,y=v+Math.sin(a)*k*4.54;
        m.leaf([x,y,2.68-k*.68],a+.57,.21+k*.61,2.08+R(i)*1.32,i%2?crown?'#8da34d':'#709856':'#c7b46c',0);
        if(i%5===2)m.ball(x,y,2.83,.37,.61,light,0,3,6);
      }
      return;
    }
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
    ring(.16,1.8,5.98,'#9b692f',T.pthatch);ring(1.82,.84,5.21,'#c69342',T.pthatch);
    m.ball(u,v,2.23,4.8,1.23,'#ddac5a',0,4,7);
    for(let i=0;i<27;i++){
      const a=i*.233,r=5.44+R(i)*.95,x=u+Math.cos(a)*r,y=v+Math.sin(a)*r;
      const col=['#dba74b','#ecc269','#b57543'][i%3];
      m.ball(x,y,1.92+(i%3)*.4,1.1,1.58,col,T.pthatch,3,6);
      m.stem([x,y,2.85],[x-Math.sin(a)*2.18,y+Math.cos(a)*2.18,3.89],.28,.19,i%2?'#edcd72':'#a46339',0,4);
    }
    for(let i=0;i<10;i++)m.leaf([u+Math.cos(i*2.4)*2.3,v+Math.sin(i*2.4)*2.3,3.46],i,.15,1.84,i%2?light:c,0);
  }
  const MEAL={
    fish:'银鱼',bone:'大骨头',berries:'野莓',bugs:'小虫',carrot:'胡萝卜',seeds:'谷粒',herb:'嫩叶',honey:'蜂蜜',
    gem:'彩色晶石',banana:'香蕉',apple:'苹果',hay:'干草',shell:'小贝壳'
  };
  function toy(W,u,v,sp,look,st) {
    const m=W.mesh,P=Pp(),T=M(),c=STORY[sp][1],light=shade(c,1.29),dark=shade(c,.63);
    if(sp==='cat'){
      // 柱子留在饭碗的右面，弯曲的线从台上小球一直垂到地面。
      m.box(u-2.6,v-1.65,0,u+2.64,v+1.9,.89,'#966c46',T.pplank);
      m.cyl(u-.48,v,.89,11.9,1.16,1.12,'#d4b67f',T.pthatch,8);
      for(let i=0;i<6;i++)m.cyl(u-.48,v,2+i*1.54,2.61+i*1.54,1.21,1.19,'#ad7c50',0,8);
      m.box(u-3.21,v-2.12,11.92,u+2.57,v+2.43,13.24,'#a97153',T.pplank);
      m.ball(u-.7,v,13.74,1.84,1.3,light,0,4,8);
      m.stem([u+.93,v+2,12.56],[u+1.05,v+3.3,4.5],.12,.12,'#e6b659',0,4);
      m.ball(u+1.05,v+3.3,4.27,1.52,2.32,'#e5666f',0,4,7);
    }else if(sp==='dog'){
      m.ball(u,v,2.38,2.3,2.51,'#e6ad39',0,5,8);
      m.cyl(u,v,1.86,2.82,2.34,2.34,'#f9db78',0,10,false);
      P.bones(W,u+2.82,v-2.44);
    }else if(look.sea){
      P.anemone(W,u,v,c);P.starfish(W,u+2.74,v-.6,'#e57e64');P.shell(W,u+.86,v+2);
    }else if(sp==='seagull'||sp==='otter'){
      // 潮池边只有海螺和红海星，莲花留给淡水里的伙伴。
      for(let j=0;j<5;j++){
        const a=j*1.257;
        m.stem([u,v,.74],[u+2.88*Math.sin(a),v+2.88*Math.cos(a),.43],1.15,.17,'#eb7655',0,7);
        m.ball(u+Math.sin(a)*1.31,v+Math.cos(a)*1.31,1.53,.34,.48,'#ffd5ab',0,4,6);
      }
      m.ball(u,v,1.35,.83,.47,'#f9ac6c',0,4,7);
      P.shell(W,u+2.78,v-1.91,'#fbdcbc');
    }else if(look.water&&!icy(st)){
      m.cyl(u,v,0,.68,2.78,3.25,'#5ba654',0,10);
      for(let i=0;i<7;i++)m.leaf([u,v,.89],i*.898,.41,1.69,i%2?'#f5ab9e':'#ffddd3',0);
      m.ball(u,v,1.46,.67,.91,'#ffd576',0,4,6);
      m.ball(u+3.7,v,.5,.74,.87,'#f3ecdd',0,4,6);
    }else if(look.house){
      const col=[c,'#eab44e','#5d99bc'];
      m.ball(u-1.43,v,1.86,1.85,1.98,col[0],0,5,8);
      for(let i=0;i<3;i++){
        const x=u+1.34+(i%2)*.62,y=v-1.83+.41*i;
        m.box(x,y,i*1.6,x+2.07,y+1.96,i*1.6+1.54,col[2-i],0);
        m.disc(x+1.03,y+1.99,i*1.6+.79,.39,'v','#f7edc9',0,5);
      }
    }else if(icy(st)||st==='albatross'){
      for(let i=0;i<3;i++){
        const x=u+Math.sin(i*2.1)*1.94,y=v+Math.cos(i*2.1)*1.95;
        m.ball(x,y,1.16,1.81,1.78,['#638ba4','#72a8c4','#c0e2ef'][i],0,4,7);
        m.ball(x,y,2.27,1.2,.95,'#f4fcff',0,3,6);
      }
    }else{
      for(let i=0;i<4;i++){
        const x=u+Math.sin(i*1.57)*2.2,y=v+Math.cos(i*1.57)*1.65;
        m.ball(x,y,1.12,1.1,1.48,[dark,light,'#b98e5a',c][i],0,4,6);
        m.cyl(x,y,1.45,1.79,1.1,1.08,'#f0ca75',0,7,false);
      }
      m.stem([u-1.66,v,0],[u-.41,v+1.59,5.65],.14,.13,'#f3dfbd',0,4);
      for(let i=0;i<3;i++)m.leaf([u-.41,v+1.59,4+i*.68],i*2.1,.75,1.29,i?c:'#f3dfbd',0);
    }
  }
  // 天然小窝没有整面立方墙。左右断面共用中央的一组截面，岩脚、岩脉、覆土和洞口连续。
  function denRim(W,look,sp,st) {
    const m=W.mesh,T=M(),cold=icy(st),rock=stone(st),dune=steppe(st)||st==='sand'||st==='shore';
    const top=sp==='octopus'?'#b9705b':look.top,wall=sp==='octopus'?'#9d5e4c':look.wall;
    const seed=[...sp].reduce((n,s)=>n+s.codePointAt(0)*3,0),rim=[];
    const sea=look.sea,crown=look.roots||st==='lodge';
    const season=W.env.season,wintry=season==='winter'&&(st==='den'||st==='grove');
    const skin=wintry?'#d5e3e7':season==='autumn'&&st==='den'?'#988042':top;
    const texture=wintry?T.psnow:rock||sea?0:T[look.tmm],slope=cold&&!['penguin','seal'].includes(sp);
    const wallMat=st==='canopy'?T.bark:0;
    const sample=(j,t)=>{
      const s=(t-9.6)/38.4,x=Math.max(0,s);
      const n=(tag,w=5)=>PP.DIO.NZ(x*w,j*x*2.46,seed+tag);
      const gust=(n(11)-.55)*3.56+(n(32,17)-.56)*1.47;
      const near=4.17+5.43*Math.exp(-x*6.6)+Math.min(1,x*4)*gust*.64;
      const lip=near+(cold?.88:rock?.61:.27)*Math.min(1,x*6);
      const rough=st==='canopy'?8:rock?10:cold?8:6;
      const wind=(n(14)-.55)*rough+gust;
      let h=28.86+wind-Math.max(0,t-17)*(sea?.44:rock?.61:.54);
      if(sp==='penguin'||sp==='albatross'||st==='shore')h*=.68;
      if(steppe(st))h*=st==='grass'?.51:.74;
      if(st==='grove'||st==='banyan')h*=.75;
      if(st==='seal')h=22.2+wind-Math.max(0,t-23)*.36;
      if(sp==='octopus')h=34-t*.37-near*.31+wind*.61;
      h=Math.max(4,h);
      const p=(a,z)=>j?[t,a,z]:[a,t,z];
      const depth=(x,z)=>j?[x*t+(1-x)*48*s,lip*x,z]:[lip*x,x*t+(1-x)*48*s,z];
      const d=(a)=>a*Math.min(1,x*4);
      // 顶面的连续弧线绕过岩沿，切面上的色层随地貌而定。
      const ring=[
        p(near+d(.52),-.18),p(near+d(.68),h*.14),p(near-d(.55+n(35)),h*.39),
        p(near-d(.71),h*(.49+n(63)*.09)),p(lip-d(.62),h*.78),
        p(lip,h-.73),p(lip-d(.3),h+.15),
        depth(.63,h+.61+n(13)*2.74),depth(.23,h+1.14+n(4)*3.1),
        depth(0,h+1.21+n(7)*2.5),depth(0,0)
      ];
      return {t,h,ring,lip,p,n};
    };
    for(let side=0;side<2;side++){
      let prev=null;
      const row=[];
      for(let i=0;i<=30;i++){
        const t=9.6+i*1.28,k=sample(side,t);
        row.push(k);
        if(prev){
          const tint=k.n(19,9)*.23;
          const seam=cold?'#82acbd':sea?shade(wall,1.11):dune?'#b78156':rock?'#51485f':'#704f36';
          const colors=[shade(wall,.67+tint),shade(wall,.82+tint),shade(seam,.88+tint),shade(wall,.87+tint),
            shade(wall,.74+tint),shade(skin,.81+tint),shade(skin,.89+tint),shade(skin,.96+tint),shade(skin,.83+tint),wall];
          const a=prev.ring,b=k.ring;
          for(let s=0;s<10;s++)m.quad(a[s],b[s],b[s+1],a[s+1],colors[s],s>=5&&s<=8?texture:wallMat);
          if(i===30){
            const center=k.p(k.lip*.44,k.h*.6);
            for(let s=0;s<b.length;s++)m.tri(center,b[s],b[(s+1)%b.length],s>=5&&s<9?shade(skin,.8):shade(wall,.84),0);
          }
        }
        prev=k;
        if(i===0||i>28)continue;
        const [u,v,z]=k.ring[7],r=R(seed+i*7+side);
        if(crown){
          if(r<.72)m.ball(u,v,z+.13,1.48+r*1.47,1.49+1.37*r,shade(skin,.81+.38*r),texture,3,7,.19,seed+i);
          else if(!wintry)for(let n=0;n<4;n++)m.leaf([u,v,z+.07],r*4+n*1.85,.72,2.01+n*.24,n%2?'#719052':'#4d7151',0);
        }else if(cold||rock||sea){
          if(i%3===0&&r>.21){
            const radius=1.62+r*1.46,rockCol=shade(skin,.91+.25*r);
            m.ball(u,v,z+.24,radius,(slope?5:3.25)*r,rockCol,texture,3,6,.22,i+seed);
            if(r>.53&&cold)m.ball(u+.24,v-.2,z+3.9*r,radius*.81,1.15,'#deebed',T.psnow,3,6,.15,i);
          }
        }else if(dune&&r>.64)for(let j=0;j<5;j++){
          m.stem([u,v,z-.37],[u+(j-2)*.39,v+j*.12,z+1.97+R(i+j+57)*3.16],.16,.04,j%2?'#ad8653':'#d8ac6b',T.pthatch,4);
        }
      }
      rim.push(row);
    }
    W.rim=rim;
  }
  function walls(W,look,sp,st){
    if(!look.house&&!look.blocks){denRim(W,look,sp,st);return;}
    const T=M();
    W.each((u,v,i)=>{
      if(Math.min(u,v)>1)return;
      if(look.house&&st!=='tent'&&v<2&&((u>=10&&u<20)||(u>=26&&u<37)))return;
      W.h[i]=29.4;W.side[i]=look.wall;W.sm[i]=T[look.wm];W.top[i]=look.top;W.tm[i]=T[look.tmm];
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
    const cold=icy(st),step=shade(look.floor[0],cold?.74:.7);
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
  // 房间横切在屋檐以下。突出一进的梁头和瓦沟，保留被切断的椽子，让窗口能真正看到外面。
  function cottageRim(W,sp,st) {
    const m=W.mesh,T=M(),P=Pp(),env=W.env.season,ice=env==='winter'&&st!=='tree';
    const house=st==='house',barn=st==='barn'||st==='sty',loft=st==='tree';
    const roof=ice?'#d6e4ed':loft?'#567053':st==='stone'?'#606479':barn?'#785448':sp==='dog'?'#486974':'#88493d';
    const beam='#614135',join='#9e6f4a',copper='#567069';
    const skin=ice?T.psnow:loft?T.pleaf:barn?T.pthatch:T.proof;
    for(const right of [true,false]){
      const pt=(t,r,z)=>right?[t,r,z]:[r,t,z];
      const run=right?5.9:4.94;
      // 屋脊在切面的后缘，两个檐口共用斜接木。
      const tile=(a,b,ra,rb,h1,h2,col,mat)=>m.quad(pt(Math.max(a,ra),ra,h1),pt(b,ra,h1),pt(b,rb,h2),pt(Math.max(a,rb),rb,h2),col,mat);
      tile(.1,47.9,.1,run,36.2,28.2,beam,T.pplank);
      for(let row=0;row<3;row++){
        const shift=(row%2)*.98;
        const r=row*run/3,e=(row+1)*run/3;
        for(let j=0;j<23;j++){
          const lo=Math.max(.07,j*2.21-shift),hi=Math.min(47.88,lo+2.12);
          if(hi<=lo||hi<=e)continue;
          tile(lo,hi,r+.08,e+.12,36.34-row*2.66,33.93-row*2.66,shade(roof,.92+.14*R(j*7+row*2)),skin);
        }
      }
      m.stem(pt(run,run,28.1),pt(47.8,run,28.1),.5,.51,copper,T.metal,6);
      for(let x=8.3;x<47.8;x+=4.76){
        m.stem(pt(x,2.54,27.32),pt(x,run+.82,27.32),.44,.42,beam,T.pplank,4);
        m.stem(pt(x,2.62,24.33),pt(x,run+.36,27.31),.3,.26,join,T.pplank,5);
        if(ice)m.stem(pt(x+.38,run,28.41),pt(x+.38,run,25.37+R(x)*2.71),.21,.02,'#deeef3',T.pice,5);
      }
      if(!ice&&!barn)for(let t of right?[7,22.7,44.88]:[15.44,41.47]){
        const n=loft?12:6;
        m.vine([pt(t,run,28.76),pt(t-.56,run+.5,26.66),pt(t+.21,run+.58,28-n)],{
          seed:t*7,cols:env==='autumn'?['#774734','#997037','#afa050']:['#305449','#568053','#92a45d'],
          drop:loft?5:3,bloom:env==='spring'?'#edc9c1':null});
      }
    }
    if(house||st==='stone'){
      // 火炉沿原有烟道穿出屋脊，木架上的药草与壁炉相邻。
      m.box(3.68,20.02,24,5.95,23.02,38.07,'#96715e',T.pbrick);
      m.box(3.44,19.87,38.07,6.2,23.26,39.37,'#695355',T.pstone);
      m.box(4.03,20.42,39.38,5.6,22.67,39.42,'#3c3040',0);
      W.smokes.push([4.8,21.52,39.48]);
      for(let i=0;i<3;i++){
        const x=5.3,y=25.83+i*1.81,z=22.69-R(i)*2.5;
        m.stem([x,y,27.36],[x,y,z],.11,.11,join,0,4);
        for(let j=0;j<5;j++){
          const p=[x+.76*Math.cos(j*2.4),y+.74*Math.sin(j*2.4),z-2.74+R(i+j)];
          m.stem([x,y,z],p,.14,.25,j%2?'#80a15e':'#4f7555',T.pleaf,4);
          m.ball(...p,.29,.71,i===1?'#b98756':'#95779d',T.pleaf,2,4);
        }
      }
    }
    // 面向右侧透光窗的细桌。只放一组与屋主有关的实物。
    const origin=house?15:31.55,base=8.95;
    if(sp==='cow'){
      for(const i of [-1,0,1]){
        const u=origin+2.1*i;
        m.cyl(u,3.62,base,11.19,.9,.66,'#996c45',T.pplank,8);
        m.cyl(u,3.62,11.12,11.68,.69,.72,'#efe1bd',T.cloth,8);
        m.cyl(u,3.62,10.56,10.86,.78,.78,copper,T.metal,8);
      }
    }else if(sp==='cat'||sp==='sheep'){
      for(let j=0;j<3;j++){
        const u=origin+1.57*(j-1);
        m.cyl(u,3.65,base,base+2.46,.69,.68,join,T.pplank,7);
        m.cyl(u,3.65,base+.22,base+2.28,.83,.83,[STORY[sp][1],'#8ca6a0','#ecdaa7'][j],T.cloth,8);
      }
    }else{
      for(const sign of [-1,1]){
        const u=origin+2.15*sign;
        m.cyl(u,3.54,base,base+1.76,.69,1.07,'#a25d45',T.pbrick,7);
        for(let i=0;i<6;i++)m.leaf([u,3.52,base+1.65],i*2.11,.7+R(i)*.41,1.24+R(i)*1.1,i%2?'#688c65':'#80ab70',0);
        if(!ice)m.ball(u,3.58,base+3.49,.58,.98,STORY[sp][1],T.pleaf,3,6);
      }
    }
  }
  function decorWalls(W,look,sp,st){
    const m=W.mesh,P=Pp(),T=M(),H=29.4,c=STORY[sp][1],light=shade(c,1.33),trim=shade(c,.71);
    const wood='#75482f',dark='#563630',cream='#f9dfab';
    rug(W,sp,look,st);
    if(st==='tent'){shadeTent(W);return;}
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
      cottageRim(W,sp,st);
      for(const [u,w] of [[15,5],[31.5,5.5]]){
        const left=u-w,right=u+w;
        // 窗洞贯穿墙厚，天色、云、风和所在地点由同一远景承接。避免每扇窗都有一轮静止的太阳。
        m.box(left,0,0,right,2.15,8.68,look.wall,T[look.wm]);
        m.box(left,0,22.03,right,2.15,29.36,look.wall,T[look.wm]);
        for(const side of [left,right])m.box(side-.33,1.92,8.5,side+.33,2.96,22.59,wood,T.pplank);
        m.box(left,1.94,21.86,right,2.92,22.66,dark,T.pplank);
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
    const cold=icy(st),jar=sp==='octopus';
    // 弯曲的洞口有独立的入口，洞壁长着根、贝、结冰的水滴或石英。
    const rim=look.sea?'#618f99':cold?'#91bbd6':stone(st)?'#716185':st==='sand'?'#b8835c':'#8b5c34';
    const a0=11.56,b0=13.28;
    for(let i=0;i<11;i++){
      const a=Math.PI*i/10;
      m.blob(a0+Math.cos(a)*4.87,b0,5+Math.sin(a)*8.07,1.26,1.97,i%2?rim:shade(rim,.82),0,i,3,6);
    }
    m.box(a0-3.85,b0-.55,0,a0+3.85,b0-.42,5.74,'#272334',0);
    m.disc(a0,b0-.34,5.68,3.86,'v','#272334',0,12);
    for(const s of [-1,1])m.cyl(a0+s*4.71,b0,0,5.7,1.41,1.02,rim,0,7);
    for(let j=0;j<2;j++)for(let i=0;i<9;i++){
      if((i+2*j)%4===1)continue;
      const station=W.rim[j][3+i*3];
      const [u,v]=station.ring[5],h=station.h;
      if(h<5)continue;
      const p=[u,v,h-.84],q=[u+.45,v+.3,Math.max(2.62,h-(3.65+R(j*14+i)*7.57))];
      if(jar){
        for(let a=0;a<3;a++)m.ball(u-.34,v-.24,h-1.37-a*3.4,2.57,.87,a%2?'#733e39':'#db9570',0,3,7);
        if(i%3===0)m.ball(...q,1.56,2.04,'#f7b497',0,4,6);
      }else if(look.roots){
        const root=st==='pond'?'#618246':'#684026';
        m.stem(p,q,.54,.16,root,T.bark,5);
        m.stem(q,[q[0]+.44,q[1]-.27,q[2]-2.47],.25,.04,root,T.bark,5);
        if(i%3!==0)for(let a=0;a<3;a++)m.leaf([u+.21,v+.45,h-2.25-a*1.45],i+a,-.16,1.72,i%2?'#679946':'#84a853',0);
        m.blob(...p,2.14,2.32,i%2?'#6a954e':'#527f42',T.pleaf,i,4,7);
      }else if(st==='grass'||st==='acacia'||st==='shore'){
        for(let a=0;a<6;a++){
          const b=[u+(j?.05*a:.34),v+(j?.42:.078*a),h+R(i+a)*4.33];
          m.stem(p,b,.23,.11,a%2?'#a38747':'#d1ad64',0,4);
        }
      }else if(look.sea){
        for(let a=0;a<3;a++)m.ball(u+.23,v+.33,h-2.44-a*1.52,2.55-a*.32,1.31,a===0?shade(c,1.27):c,0,4,7);
        m.blob(...q,1.13,1.7,'#eda184',0,i,3,6);
      }else if(cold||stone(st)){
        m.stem(p,q,1.29,.19,cold?'#80b7d5':i%2?'#9884b6':'#84708f',0,6);
        m.stem([u+1.23,v+.36,h-1],[u+1.72,v+1.12,h-4.82],.91,.11,cold?'#c2edff':'#615877',0,6);
        if(i%3===0)m.blob(...p,2.27,2.4,cold?'#f0f9ff':'#676176',0,i,3,7);
      }else{
        for(let a=0;a<3;a++)m.blob(u+.44,v+.47,Math.max(.6,h-2.24-a*2.37),2.43-a*.29,1.7,['#e5b67b','#b68867','#d49d69'][a],0,i+a,3,6);
      }
    }
    if(['den','stoneNest','rock','bat'].includes(st)){
      P.lantern(W,20.6,6.7,19.4);W.light(20.6,6.7,17,{r:18,col:'#ffc783',always:true});
    }
  }
  // 垂直方向留给树根、冰棱、海藻和吊架。食器及玩具在中间，两侧的布景不占用活动带。
  // 挡风口与保温层是动物自己留下的痕迹。分组簇生，给门与食器留出一整段安静的过道。
  function habitatRim(W,sp,look,st) {
    const m=W.mesh,T=M(),seed=[...sp].reduce((n,c)=>n+c.charCodeAt(0)*31,0);
    const cold=icy(st)||st==='albatross',green=look.roots||st==='lodge',rock=stone(st)&&!cold;
    const hue=STORY[sp][1],winter=W.env.season==='winter'&&(st==='den'||st==='grove');
    const season=st==='den'||st==='grove'?W.env.season:'summer';
    const leaf=season==='autumn'?'#b07a42':season==='spring'?'#829d59':'#587852';
    const drift=sp==='otter'||sp==='duck'||sp==='seagull';
    const tip=(p,a,r,h)=>[p[0]+Math.cos(a)*r,p[1]+Math.sin(a)*r,p[2]+h];
    // 将同一槽的生长痕迹固定在落脚点。冰层向上翻卷，根须沿坑壁下垂，珊瑚附着在向阳的侧面。
    for(let side=0;side<2;side++)for(const id of [7,15,23]){
      const j=seed+side*71+id,idx=id+Math.floor(R(j)*5)-2;
      const k=W.rim[side][idx],p=k.ring[7],ankle=k.ring[5];
      const at=(d,h=0)=>side?[ankle[0],ankle[1]+d,ankle[2]+h]:[ankle[0]+d,ankle[1],ankle[2]+h];
      const climb=(a,b,c,w,e)=>m.stem(a,b,w,e,c,T.bark,6);
      const shell=look.sea&&sp!=='crab';
      if(drift){
        if(id<10)continue;
        const a=at(.13,2.12),b=at(.38,5.74);
        climb(at(.09,-3.22),b,'#846549',.68,.49);
        for(let z=0;z<3;z++)climb(at(.2,1.23+.51*z),at(.2,1.54+.51*z),'#c7a974',.78,.78);
        if(id===15){
          const next=W.rim[side][idx+7].ring[5];
          const arc=tip(a,side?0:1.57,4.45,-3.08);
          climb(a,arc,'#9b7b4e',.23,.21);climb(arc,next,'#9b7b4e',.24,.19);
        }
      }else if(green){
        const oak=st==='banyan'||st==='grove',root=oak?'#594135':'#785335';
        const start=at(.74,1.72),knot=at(.81,-3.74),foot=at(.65,-8.74);
        const thick=oak?1.22:.85;
        climb(start,knot,root,thick,thick*.77);climb(knot,foot,root,thick*.77,.28);
        for(let i=0;i<3;i++){
          const end=tip(foot,i*2.09+j,2.36,-2.35-R(i+j)*4.3);
          climb(foot,end,root,.29,.05);
          if(!winter&&i%2===0)m.vine([start,knot,end],{seed:i+j,cols:['#3c5e49',leaf,shade(leaf,1.24)],ls:.93,drop:4,bloom:season==='spring'?'#edafb5':null});
        }
        const top=tip(p,2.62,1.13,1.97+R(j)*4);
        if(id!==15||st==='den')for(let i=0;i<6;i++){
          const a=i*2.36,r=1.73+R(i+j)*1.62,base=tip(top,a,r,-2.26);
          climb(p,base,root,.24,.1);
          m.ball(...base,r*.63,1.28+R(i+j),winter?'#cfdde4':shade(leaf,.83+.22*(i%3)),winter?T.psnow:T.pleaf,3,6,.17,i);
          if(i%3===0&&!winter)m.ball(...tip(base,a,.78,1.15),.52,.77,season==='spring'?'#f6c9c1':hue,T.pleaf,3,6);
        }
      }else if(cold||rock){
        const base=cold?'#89afc8':'#5f556b';
        for(let i=0;i<4;i++){
          const a=i*2.37+j,pos=tip(p,a,.82+R(j)*.66,-.37);
          const h=(i===1?6.23:3.47)*(1+R(j+i)*.71),bend=tip(pos,a,.84,h*.52),end=tip(bend,a,.71,h*.48);
          m.stem(pos,bend,1.19,.84,shade(base,.98+.13*i),0,5);
          m.stem(bend,end,.83,.12,cold?'#d6e6ef':i%2?shade(hue,.84):'#826f99',0,5);
          if(!cold&&i===1)m.ball(...bend,.58,.96,hue,T.pcrys,3,6);
        }
        if(cold){
          m.ball(...p,2.33,1.57,'#dce8f0',T.psnow,3,7,.18,j);
          if(id===15)m.stem(at(.42,-.4),at(.94,-8.41),1.07,.05,'#85aeca',T.pice,6);
        }
      }else if(shell){
        const fan=side?shade(hue,1.17):'#bc7868';
        for(let i=0;i<4;i++){
          const a=i*2.39+j,b=tip(p,a,1.57,1.69+R(i+j)*1.84);
          m.stem(p,b,.41,.29,fan,T.pcrys,5);
          for(const s of [-1,1])m.stem(b,tip(b,a+s*1.13,1.41,1.75+R(j+i+s)*1.83),.32,.1,shade(fan,1.13),0,5);
        }
      }else{
        for(let i=0;i<6;i++){
          const a=j+i*2.37,b=tip(p,a,1.45,1.82+R(j+i)*2.83);
          m.stem(p,b,.18,.08,'#8e7044',T.pleaf,4);
          m.stem(b,tip(b,a,.8,1.47),.31,.13,i%2?'#d3ad65':'#ab834b',T.pthatch,5);
        }
      }
    }
    // 休息处到食器之间的脚印或自然沉积，不覆盖中间的行动带。
    const dust=cold?'#aec8d9':look.sea?'#a9906c':rock?'#7b687e':green?'#845532':'#ae7e54';
    for(let i=0;i<10;i++){
      const x=26.6+.58*i+R(i+seed),y=41.61-i*.97+.44*(i%2);
      const a=R(seed+i*3)*2.7;
      if(cold||st==='den'||steppe(st)||st==='sand'){
        m.ball(x,y,.04,.44,.11,dust,0,2,6);
        for(let n=-1;n<2;n++)m.ball(x-.53+n*.21,y-.48-n*.22,.064,.15,.11,dust,0,2,4);
      }else if(green){
        m.leaf([x,y,.07],a,.09,1.47,shade(leaf,.86+R(i)*.37),0);
      }else m.ball(x,y,.03,.22+R(i)*.31,.31,i%2?dust:shade(dust,1.17),0,3,6);
    }
  }
  function habitat(W,sp,look,st){
    habitatRim(W,sp,look,st);
    const m=W.mesh,P=Pp(),T=M(),c=STORY[sp][1];
    const root=(u,v,size=1,kind='oak')=>{
      const warm=kind==='acacia',palm=kind==='palm',jungle=kind==='banyan',h=(jungle?25:21)*size;
      const wood=warm?'#8a5835':palm?'#a17445':'#6d442b';
      const b=[u+.82*size,v-.63*size,h*.73];
      m.stem([u,v,-.14],b,2.2*size,1.19*size,wood,T.bark,8);
      for(let i=0;i<7;i++){
        const a=i*.898,dx=Math.sin(a),dy=Math.cos(a),len=(3.2+R(i+7)*2.34)*size;
        const x=u+dx*len,y=v+dy*len,r=(2.65+.34*R(i))*size,q=[x,y,h+R(i+13)*3.4];
        if(!palm)m.stem([u+.42*dx,v+.22*dy,7.27*size],[u+dx*len*.92,v+dy*len*.92,.25],.86*size,.22*size,wood,T.bark,6);
        m.stem(b,q,.59*size,.16*size,wood,T.bark,5);
        m.blob(...q,r,warm?2.17*size:4.13*size,
          warm?i%2?'#9da73d':'#7d9638':jungle?i%2?'#3a863e':'#397038':i%2?'#76a64a':'#588c3c',T.pleaf,u+i,4,7);
        if(jungle&&i%2)m.vine([q,[x-.64,y+.47,h-6],[x+.85,y+.58,h-15]],{seed:i+u,bloom:c,ls:.87});
      }
    };
    const bunch=(u,v,h,col='#bd9246',n=12)=>{
      for(let i=0;i<n;i++){
        const a=i*2.4,x=Math.sin(a)*Math.sqrt(i/n),y=Math.cos(a)*Math.sqrt(i/n),l=h*(.65+R(i+u)*.44);
        const end=[u+x*2.95,v+y*2.95,l],tone=i%2?col:shade(col,1.21);
        m.stem([u+x*1.46,v+y*1.46,0],end,.19,.086,tone,0,4);
        m.leaf([end[0],end[1],end[2]*.74],a,.88,h*.245,tone,0);
        if(i%3===1)m.ball(...end,.39,h*.17,'#eed078',0,3,5);
      }
    };
    const pebbles=(u,v,w,d,tone)=>{
      for(let i=0;i<19;i++){
        const x=u+w*(R(i*14)-.5),y=v+d*(R(i+11)-.5),r=.38+R(i)*.72;
        m.blob(x,y,.35,r,r*1.23,shade(tone,.81+R(i+23)*.48),0,i,3,6);
      }
    };
    const blossom=(u,v,z,col)=>{
      for(let k=0;k<6;k++){
        const a=k*1.047;
        m.leaf([u+Math.sin(a)*.72,v+Math.cos(a)*.72,z],-a,.47,1.24,col,0);
      }
      m.ball(u,v,z+.24,.53,.86,'#ffd16e',0,3,6);
    };
    if(st==='banyan'||st==='canopy'||st==='grove'){
      const jungle=st!=='grove';
      root(6.83,31.8,1.07,jungle?'banyan':'oak');
      root(33.4,6.65,1.14,jungle?'banyan':'oak');
      P.bush(W,42,11,1.21,{berry:st==='canopy'?'#f4b051':null});
      P.bush(W,42.5,29,1.26);P.bush(W,6.42,43,1.14);
      for(let i=0;i<6;i++){
        const x=41+R(i)*4.18,y=33+R(i*3)*8.16;
        m.cyl(x,y,0,3.4,.19,.17,'#3b7841',0,4);
        blossom(x,y,3.27,i%2?'#ff8558':'#efcc72');
      }
      if(st==='banyan'){
        P.log(W,35,42,7,'u',{shrooms:true});P.rock(W,41,39,2,{col:'#757767'});
        P.rock(W,32.76,13.21,1.3,{col:'#756857'});
      }else{
        P.stump(W,41,38.7,1.37);
        for(let j=0;j<6;j++)m.blob(26.32+j*2.3,41+R(j)*3,.42,.69,.58,j%2?'#efa43d':'#b56045',0,j+1,3,6);
      }
      return;
    }
    if(steppe(st)){
      if(st==='acacia'||sp==='zebra')root(8.15,31.15,1.1,'acacia');
      else for(let j=0;j<5;j++)bunch(6.4,21+j*4.2,12+R(j)*6,'#af8c44',14);
      for(let j=0;j<6;j++)bunch(17+j*5.22,6.94,11+R(j)*5,j%2?'#ad7e38':'#aca33e',13);
      bunch(42.21,24,8.3);bunch(43.34,38,5.25);bunch(8.23,42.3,6.31);
      pebbles(34,40.25,13,5.88,'#bb8657');
      for(let j=0;j<4;j++)m.blob(40.8+Math.sin(j)*1.54,11+Math.cos(j)*2.94,.27,2.23,4+R(j)*9,j%2?'#895933':'#b8764b',0,j,4,7);
      if(st==='acacia'){
        m.blob(40,27,2.81,4.17,2.87,'#a16842',0,9,4,7);
        m.blob(40.46,26.2,4.82,3.88,1.65,'#d3995b',0,14,3,7);
      }
      return;
    }
    if(st==='shore'||st==='duck'){
      // 水边小屋里留一扇露天通风口，芦苇或风化的木桩固定在潮线外。
      const posts=st==='shore'?'#86664e':'#8b633f';
      for(const [u,v,h] of [[6.6,34,17],[6.3,24,14],[21,6.5,16],[30,6,14]]){
        m.cyl(u,v,0,h,1.34,1.27,posts,T.bark,8);
        m.cyl(u,v,h,h+.42,1.34,1.32,'#dfb97b',0,9);
        for(let j=0;j<3;j++)m.cyl(u,v,h-3.46+j*.71,h-3.06+j*.71,1.46,1.45,'#e4c381',0,9,false);
      }
      for(const [u,v,h,w] of [[6.6,34,6.3,24],[21,6.5,30,6]]){
        m.stem([u,v,14],[h,w,12],.39,.4,'#cfac63',0,5);
        m.stem([u,v,8],[h,w,6],.38,.39,'#b89655',0,5);
      }
      if(st==='shore'){
        for(let j=0;j<13;j++)P.shell(W,32+R(j)*12.64,30+R(j+4)*14.38,j%2?'#e8a58b':'#fff0c4');
        P.starfish(W,42,27,'#e46c52');P.log(W,7,39,7,'v');
        pebbles(24,6.3,8,3.55,'#949392');P.boulders(W,42,36,4,1.12,{moss:false,col:'#868682'});
      }else{
        for(const [u,v] of [[7.22,40],[43,15],[41.4,31],[26,8]])bunch(u,v,9.6,'#799443');
        P.log(W,34,41,8,'v');
      }
      return;
    }
    if(look.water){
      const steam=sp==='capybara';
      W.fx.push({k:steam?'poolSteam':'poolRings',u:41.23,v:9.63,z:-.61});
      if(steam){
        P.reeds(W,36.13,11.76,3);P.reeds(W,42.2,5.16,4);
        P.tallgrass(W,43,24,4);
      }else if(st!=='seal'&&sp!=='otter'){P.reeds(W,43,13.4,6);P.reeds(W,35,8,4);P.tallgrass(W,43,24,4);}
      if(st==='seal'){
        P.iceblock(W,8,31,1.4);P.iceblock(W,41,28,1.21);P.iceblock(W,36.7,6.24,1.12);
        pebbles(10,42,7,3.74,'#9abbd2');
        W.light(40,10,6,{r:21,col:'#71e3f3',always:true});
      }else{
        if(sp==='otter'){
          for(let j=0;j<8;j++)P.shell(W,38+Math.sin(j*2.4)*5,10+Math.cos(j*2.4)*5,'#ffe2bf');
          P.starfish(W,38.4,7.7,'#c44e52');
        }else for(const [x,y] of [[6.6,35],[28,7.4],[42.55,35.4]])bunch(x,y,9.8,'#83a14e');
        if(steam){
          // 湿石不等高，外缘较浅，靠水的石根深色。前方留出水线，细叶退到泉后。
          const dry=['#887867','#9a8c7a','#767673','#9a927f','#8a7966'];
          for(let j=0;j<15;j++){
            const a=j*2*Math.PI/15+.079*Math.sin(5*j),rise=.5+.5*Math.sin(7.77*j);
            const u=41.23+Math.sin(a)*(4.97+.37*rise),v=9.63+Math.cos(a)*(3.65+.55*rise);
            const w=.81+.53*rise,h=.95+.52*rise+(u+v<49?.92:0);
            m.blob(u,v,-.44,w*1.112,h*.91,'#4d534b',0,j+47,3,7);
            m.blob(u+.21*Math.sin(a),v+.21*Math.cos(a),.16,w,h,dry[j%5],0,j+73,4,7);
            if(j%3===1&&u+v<52){
              m.blob(u+.09,v,h*.64,w*.66,.56,'#778848',0,j,3,6);
              m.blob(u+.28,v-.32,h*.77,.33,.41,'#a8ae55',0,j+1,3,5);
            }
          }
          // 三颗浮果的底部留在水面以下。果梗和柚皮的高光错开，不盖住水上的倒影。
          for(const [u,v,r,a] of [[39.14,9.7,.66,-.41],[42.44,8.2,.74,1.12],[43.42,10.43,.53,2.74]]){
            const top=-.554+r*1.47;
            m.ball(u,v,-.554,r,r*1.47,'#eda237',0,5,7);
            m.ball(u-.162,v+.04,top-.116,r*.48,.214,'#ffcc50',0,3,6);
            m.stem([u,v,top-.09],[u+.15,v,top+.299],.098,.068,'#7d5a2a',0,4);
            if(a<2)m.leaf([u+.13,v,top+.13],a,.37,.86,'#829138',0);
          }
        }else if(sp==='frog'){
          for(const [x,y,h] of [[7.96,29.56,14],[6.35,38.24,9],[26,7.4,21],[39.2,32.8,10]]){
            m.stem([x,y,0],[x+.73,y-.64,h],.32,.21,'#3d7e46',0,6);
            m.cyl(x+.73,y-.64,h,h+.38,3.43,3.81,'#4e9449',0,11);
            for(let k=0;k<7;k++)m.stem([x+.73,y-.64,h+.47],[x+.73+Math.cos(k*.9)*3.22,y-.64+Math.sin(k*.9)*3.22,h+.49],.12,.08,'#94bc66',0,4);
            if(x<8||x>35)blossom(x+.65,y-.5,h+.75,'#ef94a2');
          }
        }else if(sp==='hippo'){
          for(let j=0;j<5;j++)m.blob(8.43+Math.sin(j)*1.54,28+Math.cos(j)*2.72,.24,2.75,3.4+R(j)*2.86,'#9f7858',0,j+8,4,7);
          for(const [x,y] of [[43,36],[23.8,10],[6,39.5]])m.cyl(x,y,.04,.17,3.17,3.55,'#84533c',0,12);
        }else{
          P.log(W,6,30,8,'v',{shrooms:true});P.stump(W,42,31,1.4);pebbles(41.2,20.3,7,4.83,'#839586');
        }
      }
      return;
    }
    if(icy(st)||st==='albatross'){
      const coast=sp==='penguin'||sp==='albatross',ridge=sp==='snowleopard';
      if(coast){
        for(const [x,y] of [[38,8],[42,28],[8,29],[8,43]])pebbles(x,y,7.84,6.41,'#708598');
        for(let i=0;i<18;i++){
          const a=i*.349;
          m.blob(14.7+Math.cos(a)*6.7,24+Math.sin(a)*6.65,1.36,1.27,1.64,i%2?'#778a95':'#a5b9c2',0,i+71,3,6);
        }
        if(sp==='albatross'){
          for(let j=0;j<6;j++)bunch(17.4+4.83*j,6.74,8.55,'#a89566',8);
          bunch(7,36,7.24,'#baa065');
        }
      }
      P.iceblock(W,42,8,1.24);P.iceblock(W,7,39,1.37);P.iceblock(W,41,28,1);
      for(const [u,v] of [[8,32],[43,38],[8,44],[36,40]])P.rock(W,u,v,.68,{moss:false,col:'#aaccdc'});
      if(!coast){P.crystal(W,40,15,{col:'#90c7dc',s:1.26});P.crystal(W,7,21,{col:'#a4c2da',s:.75});}
      if(ridge||sp==='polarbear'){
        for(let j=0;j<5;j++){
          const h=9+R(j+6)*7;
          m.blob(18+j*4.52,6.46,1,3.74,h,ridge?'#657986':'#7caec6',0,j+37,4,7);
          m.blob(18+j*4.52,6.46,h,2.5,1.94,'#e4eff7',T.psnow,j+91,3,7);
        }
      }
      W.light(24,8,12,{r:22,col:'#a4e1ff',always:true});
      return;
    }
    if(look.sea){
      P.tableCoral(W,7.7,29,c,1.09);P.coral(W,41.5,30,{col:'#f0b060'});P.brain(W,42,10,{col:'#e89a7e'});
      if(sp==='crab'){
        for(let i=0;i<17;i++){
          const a=i*.52,r=4.9-i*.27;
          m.ball(29+Math.sin(a)*r,7.45,11.3+Math.cos(a)*r*1.61,1.61,2.47,i%2?'#d78058':'#e5a980',0,4,7);
        }
        pebbles(9,41,7.6,4.54,'#cd9195');
      }else{
        P.kelpstem(W,43,6,20);P.kelpstem(W,6,40,18);P.kelpstem(W,8,41.5,10);
        if(sp==='turtle'||sp==='gardeneel'){
          for(let i=0;i<5;i++)P.kelpstem(W,23+i*2.18,7.82,10+R(i)*14);
        }
        if(sp==='shark'){P.boulders(W,28,8,5,1.72,{moss:false,col:'#6e8f9a'});P.brain(W,24,9,{col:'#78ab9b'});}
        if(sp==='octopus'){
          m.cyl(30,8.7,0,8.17,2.64,2.37,'#b7684d',0,10);m.cyl(30,8.7,8.17,9,2.65,2.76,'#de9263',0,10);
          m.cyl(30,8.7,9,9.13,2.11,2.12,'#523b41',0,10);
          P.anemone(W,28,11.35,'#eda08c');
        }
        for(const [x,y,n] of [[.21,.74,5],[.74,.72,7]])W.fx.push({k:'bubbles',fx:x,fy:y,n,fh:.33,sp:.15,ph:x});
      }
      P.shell(W,20,10);P.starfish(W,10,16);P.starfish(W,34.6,27);
      for(let i=0;i<9;i++)P.shell(W,24+R(i)*16,38+R(i+16)*6,i%2?'#f4dede':'#ecb89c');
      return;
    }
    if(st==='sand'){
      P.cactus(W,8,34,.76);P.cactus(W,42,9,.88);
      P.boulders(W,43,14,3,.93,{col:'#c99369',moss:false});
      P.boulders(W,39,29,3,1.31,{col:'#b07956',moss:false});
      pebbles(41,40.1,7.6,4.91,'#c9915a');
      if(sp==='meerkat'){
        for(let j=0;j<4;j++){
          const u=7.43+j*1.87,v=24.8-1.23*j;
          m.blob(u,v,0,2.35,3.6,'#e4bc80',0,j+27,4,7);
          m.cyl(u,v,3.59,3.76,1.12,1.26,'#59352f',0,7);
        }
      }else{
        for(let i=0;i<8;i++)m.leaf([7.53+Math.sin(i),21.49+Math.cos(i),3.83],i*1.57,1,2.46,'#719047',0);
      }
      return;
    }
    if(stone(st)){
      const blue=sp==='dragon'?['#ec986e','#c47bdd','#7ae9b6']:['#96befa','#b680dc','#6adbc9'];
      P.crystal(W,8,33,{col:blue[0],s:1.33});P.crystal(W,43,28,{col:blue[1],s:1.12});
      P.crystal(W,41,9,{col:blue[2],s:1.42});W.light(42,9,8,{r:18,col:blue[2],always:true});
      if(sp==='bat'){
        const beam=[7.13,31.3,27.35],end=[32.85,7.56,29.65];
        m.stem(beam,end,.61,.92,'#644534',T.bark,7);
        for(let i=0;i<4;i++)m.stem([9.1+i*2,29.7-i*2,27.58],[10.25+i*2,29.38-i*2,22.38+R(i)*8],.41,.14,'#795140',T.bark,5);
      }else if(sp==='brownbear'){
        P.log(W,7.95,26.15,6,'v',{shrooms:true});P.beehive(W,24,9);P.stump(W,29,9,1.32);
      }else if(sp==='porcupine'){
        P.log(W,6.4,31,8,'v',{shrooms:true});pebbles(27,8,10,4.72,'#968468');
      }else{
        W.fx.push({k:'motes',n:13,cols:['#efc477','#c892ef','#7edbd0'],fy0:.43,fy1:.77,sp:.05});
        for(let j=0;j<5;j++)P.crystal(W,20+j*2.7,8.24,{s:.46+R(j)*.5,col:blue[j%3]});
      }
    }else{
      for(const [u,v,s2,col] of [[8,30,1.6,'#c66252'],[10.5,32.5,1.1,'#e8a040'],[7,34,.9,'#c66252'],[42,30,1.3,'#e8a040']])P.mushroom(W,u,v,s2,{col});
      if(sp==='hedgehog'){
        P.log(W,6.32,22.4,14,'v',{shrooms:true});
        for(let i=0;i<20;i++)m.leaf([26+R(i)*15,37+R(i+7)*7,.39],i,.07,1.8,['#bc5a32','#dfa13a','#b18139'][i%3],0);
      }else if(sp==='rabbit'||sp==='marmot'){
        for(let j=0;j<4;j++){
          bunch(19.27+j*5.23,7.57,5.6,'#68a247',6);
          if(sp==='marmot')blossom(19.27+j*5.23,7.57,6.92,'#ffd468');
        }
      }else if(sp==='hamster'){
        for(let i=0;i<4;i++){
          const x=20+i*4.16; m.cyl(x,7.84,0,11,.21,.18,'#517939',0,6);
          m.disc(x,7.84,11,2.14,'v','#f6b83a',0,9);m.disc(x,7.92,11,1.22,'v','#5a3b29',0,9);
        }
        P.hay(W,41,13);
      }else{
        root(30,7.97,.94);P.bush(W,43,9,1.42,{berry:'#bf4749'});
      }
      P.log(W,37,40,6,'v',{shrooms:true});P.glowshroom(W,20,9,.65);
      W.light(20,9,5,{r:11,col:'#64d4b4',always:true});
    }
    P.rock(W,44,40,1.1,{moss:!stone(st)});P.rock(W,6,42,.9,{moss:!stone(st)});
  }
  function shadeTent(W){
    const m=W.mesh,wood='#825237',ivory='#ffdc98',rust='#aa5342',turq='#477d80';
    const pole=(x,y,h)=>m.cyl(x,y,0,h,.52,.39,wood,0,7);
    pole(4,4,35);pole(4,46,26);pole(46,4,26);
    for(let j=0;j<2;j++){
      const pos=(t,b,h)=>j?[t,b,h]:[b,t,h];
      for(let i=0;i<14;i++){
        const a=3+i*3.14,b=a+3.14,k=29-i*.27;
        const color=[rust,'#ae6047','#db9864',rust,'#913c39','#ce875b',rust][i%7];
        const strip=(y,h0,h1,col)=>m.quad(pos(a,y,h0),pos(b,y,h0),pos(b,y,h1),pos(a,y,h1),col,0);
        strip(2.56,0,29.84,color);
        strip(2.71,2,3.5,'#703f35');strip(2.71,7,7.85,ivory);strip(2.71,23.3,24.61,turq);
        m.quad(pos(a,3,29.84),pos(b,3,29.84),pos(b,5.6,k-.54),pos(a,5.6,k),color,0);
        m.tri(pos(a,5.6,k),pos(b,5.6,k-.54),pos((a+b)*.5,5.64,k-4),i%2?turq:ivory,0);
        if(i%2){
          m.tri(pos(a,2.72,6.7),pos(b,2.72,6.7),pos((a+b)*.5,2.72,3.5),ivory,0);
          m.tri(pos(a,2.72,8.4),pos(b,2.72,8.4),pos((a+b)*.5,2.72,11.55),ivory,0);
        }
      }
    }
    m.box(2.8,6.1,0,3.1,13.61,15.14,'#42283c',0);
    m.tri([3.17,6.1,15.14],[3.17,13.61,15.14],[3.17,9.87,21.87],'#42283c',0);
    for(const s of [-1,1]){
      const x=9.87+s*4.37;m.stem([3.4,x,.1],[3.38,x,15.36],.27,.24,ivory,0,5);
      m.stem([3.38,x,15.36],[3.38,9.87,22.36],.29,.25,ivory,0,5);
    }
    for(let i=0;i<4;i++){
      const x=19+i*6.2;
      m.ball(x,6.66,1.7,3.22,2.44,[turq,'#953932',ivory,rust][i],0,4,7);
      m.cyl(x,6.66,3.84,4.11,1.02,1,ivory,0,7);
    }
    m.stem([4,4,32],[24,4,25],.14,.15,wood,0,4);
    for(let i=0;i<3;i++){
      const z=25-i*1.35,x=15+i*3.28;
      m.cyl(x,4.62,z-5,z,.82,.78,ivory,M().glow,7);
      m.cyl(x,4.62,z,z+1.82,1.13,.31,wood,0,7);
      m.cyl(x,4.62,z-5.36,z-5,1.23,1.07,wood,0,7);
      W.light(x,4.62,z-2.6,{r:12,col:'#ffbb6d',always:true});
    }
  }
  function furnishings(W,sp,st){
    const m=W.mesh,P=Pp(),T=M(),[,c]=STORY[sp],wood='#8c5c3b',cream='#f4d695';
    if(st==='tree'){
      // 木梯通往屋顶，窗沿和两边的垂须从热带树冠伸入。
      for(let j=0;j<2;j++)m.stem([7,29+j*4.3,0],[3.87,29+j*4.3,29],.39,.4,wood,T.bark,6);
      for(let j=0;j<10;j++)m.stem([6.82-j*.29,28.37,j*2.87+2],[6.82-j*.29,34.34,j*2.87+2],.34,.31,'#d59759',0,6);
      for(const [x,y] of [[5,19],[5,38],[19,4],[38,4],[5,7]]){
        m.blob(x,y,28.76,3.56,5.21,'#4e8841',T.pleaf,x+3*y,4,7);
        m.blob(x+.81,y+1.36,30.74,2.65,4.4,'#78a641',T.pleaf,x,4,7);
        m.vine([[x,y,28.13],[x+.67,y+.34,17.91],[x,y+1.62,11.37]],{seed:x+y,bloom:'#e58055'});
      }
      for(let j=0;j<6;j++)m.ball(6.77+Math.sin(j),37.2+Math.cos(j),1.23,1.15,1.81,j%2?'#ebb849':'#cc7a39',0,4,6);
    }else if(st==='tent'){
      P.pot(W,7,24,'#9c6442');P.pot(W,8.42,27,'#458184');
      m.cyl(7.37,36,0,5,3.25,3.45,'#c8944f',T.pthatch,10);
      for(let j=0;j<12;j++)m.ball(7.37+Math.sin(j*2.4)*2.71,36+Math.cos(j*2.4)*2.41,5.4,.88,1.32,j%2?'#713839':'#894833',0,3,6);
      for(const [x,y,k] of [[40,13,1],[41,22,1.12],[39,26,.96]]){
        m.ball(x,y,k*1.41,2.9*k,2.35*k,k>1?'#9f4435':'#476778',0,4,8);
        m.cyl(x,y,1.23*k,1.91*k,2.95*k,2.95*k,'#ffda72',0,9,false);
      }
      return;
    }else if(st==='barn'||st==='sty'){
      // 谷仓的专属陈设。禽舍有横木和干草蛋窝，畜舍有围栏、草料和不同的工具。
      for(let j=0;j<4;j++){
        const y=17.45+j*4.57;
        m.box(3.17,y,0,3.91,y+.78,10.11,wood,T.pplank);
        m.box(3.05,y-.13,9.93,4.12,y+.97,10.6,cream,0);
      }
      for(const h of [3.1,7.26])m.box(3,17.4,h,4.23,32.17,h+1.15,'#aa7444',T.pplank);
      if(sp==='chick'){
        for(let j=0;j<3;j++){
          const x=5.76,y=20+j*6.68;
          m.cyl(x,y,0,3.61,2.94,3.31,'#c78945',T.pthatch,10);
          for(let i=0;i<4;i++)m.ball(x+Math.sin(i*1.57)*1.42,y+Math.cos(i*1.57)*1.38,4.18,.82,1.62,i%2?'#f4e1bd':'#fffeea',0,4,6);
        }
      }else if(sp==='pig'){
        for(const [x,y] of [[6.52,22],[7.43,24.81],[6.76,27.12]]){
          m.cyl(x,y,.03,.18,3.38,3.48,'#7c4a37',0,13);
          m.cyl(x,y,.18,.23,2.6,2.67,'#925b41',0,13);
        }
        P.hay(W,6,37);
      }else{
        P.hay(W,5.86,21);P.hay(W,6.42,26,{round:true});
        if(sp==='sheep'){
          for(let j=0;j<11;j++)m.blob(6+Math.cos(j*2.4)*1.89,36.6+Math.sin(j*2.4)*1.95,1.66+j*.31,1.71,2.03,j%2?'#eaddd1':'#fff3e5',0,j,3,6);
        }else{
          for(let j=0;j<3;j++){
            const y=32.46+j*4.36;
            m.cyl(6.35,y,0,5.35,1.63,1.71,'#859eac',0,9);
            m.cyl(6.35,y,5.36,6.32,1.71,1.31,'#b8c6c6',0,9);
            m.cyl(6.35,y,6.33,7.16,1.39,1.32,'#708b9d',0,9);
          }
        }
      }
    }else{
      m.box(3,18,0,7,25,9,'#584657',T.pbrick);
      m.box(6.9,19.4,1.3,7.2,23.6,6.4,'#402132',0);
      m.box(7.21,19.85,1.43,7.3,23.22,4.7,'#ff9a3a',T.glow);
      m.box(4,20.4,9,5.6,22.67,27,'#59424a',T.pbrick);
      m.box(2.78,17.45,8.18,7.48,25.55,9.42,'#985938',T.pplank);
      m.cyl(6,19.7,9.46,11.25,.79,1.09,c,0,7);
      W.light(7.3,21,3,{r:18,col:'#ffa860',always:true});W.fires.push([7.4,21,2]);
      for(let i=0;i<5;i++)m.leaf([6,19.7,11],i*1.3,.85,1.77,i%2?'#688f53':'#4b9545',0);
      if(st==='stone'){
        const colors=['#bd4538','#288e77','#e7b343','#5265ac','#f5e2bc'];
        let a=[4.17,4.27,28.23];
        for(let i=0;i<10;i++){
          const b=[4.17,4.27+(i+1)*4.15,28.23-3.57*Math.sin((i+1)*.314)];
          m.stem(a,b,.13,.13,wood,0,4);
          m.tri(a,b,[4.64,(a[1]+b[1])*.5,(a[2]+b[2])*.5-4.74],colors[(i+(sp==='yak'?0:3))%5],0);
          a=b;
        }
        P.hay(W,6,35,{round:true});
      }else if(sp==='dog'){
        m.box(4.48,31.6,0,8.38,40.74,3.66,wood,T.pplank);
        m.box(4.77,31.94,3.66,8.12,40.53,3.81,'#52332a',0);
        for(let j=0;j<5;j++)m.ball(6.56,33.08+j*1.53,4.34,1.32,2.04,[c,'#e67653','#ebbe47'][j%3],0,4,7);
      }else{
        m.cyl(5.96,35.24,0,11.12,1.7,1.63,'#eac47c',T.pthatch,8);
        m.ball(5.96,35.24,11.26,2.31,1.13,c,0,4,8);
      }
    }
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
  }
  function make(sp) {
    const st=styleFor(sp),look=LOOK[st];
    return {
      meta: { ground: look.floor[0], groundMat: 0, cliff: look.wall, noSeason: true, noSnow: true, inside:true,cavity:!look.house&&!look.blocks,water:look.waterCol, amb: look.amb, sunCol: look.sun, dark: !!look.dark,
        slab: [look.wall, PP.DIO.shade(look.wall, 0.85), PP.DIO.shade(look.wall, 0.7), PP.DIO.shade(look.wall, 0.55)] },
      homes: [],walk:{X0:-48,X1:46,Y0:41,Y1:75},
      signAt: look.house || look.blocks ? [3.4,9.8,0,3.2,15]:[11.56,13.28,0,4,12],
      build(W) {
        const MT = M(), fm = MT[look.fm];
        W.paint(['r', 0, 0, D, D], (u, v) => (PP.DIO.NZ(u / 4, v / 4, 5) > 0.5 ? look.floor[0] : look.floor[1]), fm);
        if (look.fm === 'pplank') W.paint(['r', 0, 0, D, D], (u, v) => (((u | 0) % 6 === 0) ? PP.DIO.shade(look.floor[0], 0.86) : (((u / 6) | 0) + (v | 0) % 2) % 2 ? look.floor[0] : look.floor[1]), fm);
        walls(W,look,sp,st);
        if(look.water){
          W.pool(['e',41.23,9.63,4.77,3.43,.12],{z:-.6,deep:2,bed:'#4a6a5a'});
          W.wspots.push([41.23,9.63,-.6]);
        }
        // 按实物前沿放置设施点。门口向前投影到走道，不让伙伴走进墙里。
        W.spotsW={door:[17,24,0],bed:[16.1,27.3,0],eat:[29.5,24.6,0],play:[38,20,0],treasure:[19.1,40.1,0]};
      },
      dress(W) {
        const [,c,tip,pattern]=STORY[sp];
        decorWalls(W,look,sp,st);
        W.touch({action:'bed',motion:'cushion',tip:look.house?'拍拍小软垫':look.sea?'拂过海草床':'轻轻理一理小窝',pattern:'bed',color:c},()=>bed(W,14.7,24,look,sp));
        W.touch({action:'eat',tip:'看看碗里的'+MEAL[FOOD[sp]],pattern:'food',color:'#ffbc62'},()=>food(W,26.8,21.7,sp,look));
        W.touch({action:'play',motion:sp==='cat'||icy(st)?null:'bounce',tip:sp==='cat'?'碰碰猫爬架':look.sea?'看看海葵':'碰碰小玩具',pattern:look.sea?'reef':'music',color:shade(c,1.31)},()=>toy(W,36.1,17.2,sp,look,st));
        W.touch({action:'treasure',tip,pattern,color:c},()=>keepsake(W,sp,16.75,39));
        if(look.house)furnishings(W,sp,st);
        else habitat(W,sp,look,st);
      },
    };
  }
  PP.DHOMES={make,style:styleFor};
})();
