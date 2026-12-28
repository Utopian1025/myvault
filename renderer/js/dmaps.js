// 小场景的设计图：每个地方单独设计（地形、水、房子、家的位置、种什么树、有什么会动的东西）。
// 坐标：u、v ∈ [0, 48]；(0,0) 是画面最上面的角，(48,48) 是最下面（最靠近你）的角，(0,48) 左角，(48,0) 右角。
// 宠物走的是中间偏前的一条（u+v ≈ 47~70，|u−v| ≤ 22），那里自动压平、不长东西。
(function () {
  const PP = (window.PP = window.PP || {});
  const D = 48;
  const Pp = () => PP.DPROPS, M = () => PP.g3.MAT;
  const R = (s) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const CUBE = 2.45;
  // 地面颜色：两种绿按大块噪声交替（深绿、浅绿）
  const greens = (W, a = '#6aa848', b = '#4f8c46', c) => (u, v) => { const n = PP.DIO.NZ(u / 7, v / 7, 11) * 0.7 + PP.DIO.NZ(u / 3, v / 3, 12) * 0.3; return n > 0.62 ? (c || PP.DIO.shade(a, 1.08)) : n > 0.42 ? a : b; };
  // 自动种：在空地上一丛一丛地种（kinds 按权重），离画面前沿越近越矮
  function dress(W, o) {
    const P = Pp(), rnd = PP.DIO.rng(W.scene.length * 131 + 7), kinds = o.kinds, tot = kinds.reduce((a, k) => a + k[1], 0), pick = () => { let r = rnd() * tot; for (const k of kinds) if ((r -= k[1]) <= 0) return k[0]; return kinds[0][0]; };
    const n=o.n||70, low=o.low||['bush','flowers','tufts'];
    let grown=0;
    for(let t=0;t<n*7&&grown<n;t++){
      const u = 1.5 + rnd() * (D - 3), v = 1.5 + rnd() * (D - 3), front = u + v > 74, side = Math.abs(u - v) > 26;
      if (o.back && u + v > o.back && !side) continue;
      const k=front&&!o.frontTall?low[(rnd()*low.length)|0]:pick();
      const r = { oak: 3, pine: 2.4, birch: 2.2, blossom: 3, palm: 2, cactus: 1.5, acacia: 3, jungle: 3, bush: 1.4, rock: 1.2, flowers: 0.8, tufts: 0.6, mushroom: 0.6, fern: 1, stump: 1.2, deadtree: 2 }[k] || 1.4;
      if (!W.free(u, v, r) || !W.flat(u, v, Math.min(1.5, r))) continue;
      if (o.near && !o.near(u, v)) continue;
      const s = 0.8 + rnd() * 0.45;
      if (k === 'flowers') P.flowers(W, u, v, 5); else if (k === 'tufts') P.tufts(W, u, v, 4); else if (k === 'mushroom') P.mushroom(W, u, v, 0.8 + rnd() * 0.5);
      else if (k === 'fern') P.tufts(W, u, v, 6, { h: 4, cols: ['#386a37', '#46803c', '#579642'] });
      else if (k === 'rock') P.rock(W, u, v, s * 0.9); else if (k === 'bush') P.bush(W, u, v, s, { berry: o.berry && rnd() < 0.3 ? o.berry : null });
      else if (P[k]) P[k](W, u, v, s);
      W.claim(u,v,r*.8);grown++;
    }
  }
  // 小尺度地貌。错开的环带沿同一条山脊下切，山石的棱、冰架的层纹和土柱的檐口各有一组横截面。
  function ridge(W,cu,cv,rx,ry,z,height,style,seed){
    const m=W.mesh,rand=PP.DIO.rng(seed+97),snow=style==='peak'||style==='ice',terrace=style==='mesa',cliff=style==='cave';
    const colours={
      peak:['#616982','#858ca0','#889da9','#c4d9e2','#ecf6f7'],
      ice:['#4b94b3','#5dbbd0','#9cd8df','#b2e5ec','#effaff'],
      cave:['#35344f','#4c496a','#494766','#5b5975','#625875'],
      mesa:['#934d48','#ad5e43','#cc7450','#e5995a','#f1b769'],
      reef:['#355a75','#406c82','#508492','#65a1a8','#97bcca']
    }[style];
    const profile=terrace?[[0,1],[.13,.92],[.31,.68],[.54,.59],[.74,.53],[.81,.69],[.97,.65],[1,.58]]:
      style==='peak'?[[0,1],[.22,.81],[.48,.5],[.61,.43],[.84,.18],[1,.025]]:
      style==='ice'?[[0,1],[.33,.95],[.45,.98],[.59,.87],[.9,.75],[1,.65]]:
      [[0,1],[.38,.93],[.52,.78],[.84,.55],[1,.36]];
    const n=style==='peak'?13:9,rad=Array.from({length:n},(_,j)=>(j%2?.86:1)*(.9+.25*rand()));
    const tiltU=(rand()-.5)*.58,tiltV=(rand()-.5)*.41;
    let prev=null;
    for(let k=0;k<profile.length;k++){
      const [h,s]=profile[k], ring=[];
      for(let i=0;i<n;i++){
        const a=i*Math.PI*2/n+.08*rand()+seed;
        const t=s*rad[i]*(.94+.12*rand());
        const wind=k===profile.length-1?.048:terrace?.054:.19;
        const u=cu+rx*(t*Math.cos(a)+tiltU*h),v=cv+ry*(t*Math.sin(a)+tiltV*h);
        ring.push([u,v,z+height*(h+(rand()-.5)*wind)]);
      }
      if(prev)for(let i=0;i<n;i++){
        const j=(i+1)%n,band=Math.floor(h*3.82),d=rand();
        const ice=snow&&(style==='peak'?k>3||k===3&&d>.36:k===5);
        const c=ice?d>.4?'#e9f6fc':'#d0e6f4':colours[Math.min(4,band+(d>.77?1:0))];
        const mat=ice?M().psnow:0;
        m.tri(prev[i],prev[j],ring[j],c,mat);
        m.tri(prev[i],ring[j],ring[i],PP.DIO.shade(c,ice?1:.86+d*.24),mat);
        if((terrace||cliff)&&k===3&&i%2){
          const a=prev[j],b=ring[j];
          m.stem(a,b,.12,.03,PP.DIO.shade(c,.78),0,4);
        }
      }
      prev=ring;
    }
    const tip=[cu+tiltU*rx,cv+tiltV*ry,z+height*1.025];
    for(let i=0;i<n;i++)m.tri(prev[i],prev[(i+1)%n],tip,colours[4],snow?M().psnow:0);
    W.claim(cu,cv,Math.min(rx,ry)*.8);
  }

  // 风吹雪的背风面会积出一层蓝边，避开开水与冰洞。不同的脚印通向各自的家。
  function snowDrift(W,south){
    const m=W.mesh,R=PP.DIO.rng(south?341:79);
    const run=south?[[9,42,3.9,1.4],[23,15,2.5,3.6],[27,33,3.5,-1.6]]:[[6,40,2.8,-1.5],[21,17,.3,3.2],[40,15,-1.5,3.6]];
    for(const [x,y,dx,dy] of run){
      for(let i=0;i<10;i++){
        const a=x+dx*i/2+(i%2)*.66,b=y+dy*i/2;
        if(!W.ok(a,b)||Number.isFinite(W.water[W.i(a|0,b|0)]))continue;
        const z=W.H(a,b)+.027;
        m.cyl(a,b,z,z+.044,.3,.35,'#9ebad0',0,6);
        if(i%2)m.cyl(a-.24,b+.3,z,z+.061,.21,.25,'#a9c7db',0,6);
      }
    }
    for(let i=0;i<80;i++){
      const a=1+R()*46,b=3+R()*42,z=W.H(a,b);
      if(Number.isFinite(W.water[W.i(a|0,b|0)])||!W.flat(a,b,.6))continue;
      const w=1.1+R()*2.4;
      m.tri([a-w,b,z+.046],[a-.5,b-.5,z+.05],[a+w,b+.8,z+.05],i%2?'#c2dced':'#bfd3e9',0);
      if(i%3===1&&W.free(a,b,.8)){
        m.ball(a,b,z+.12,.85+R(),.77,'#deedf3',M().psnow,3,8,.17,a+b);
        m.ball(a+.9,b-.2,z+.19,.8,.68,'#dae7f0',M().psnow,3,7);
      }
    }
    if(south){
      for(const [a,b,r,h] of [[4,5,5,19],[16,2,4,11],[27,4,4,14],[5,14,4,12],[3,21,3.4,9]])ridge(W,a,b,r,r*.82,W.H(a,b)-3,h,'ice',a*17+b);
      for(let i=0;i<15;i++){
        const x=37+R()*10,v=1+R()*34;
        if(W.water[W.i(x|0,v|0)]<0)m.cyl(x,v,-1.3,-.65,.9,.62,'#9ecbd8',0,6,true,'#e5f7fc');
      }
    }else{
      ridge(W,7,5,6.6,4.6,W.H(7,5)-5,14,'ice',39);
      for(let i=0;i<8;i++){
        const a=22+i*2,b=37+Math.sin(i*.7)*5;
        if(i<5)Pp().tufts(W,a,b,3);
        for(let j=0;j<2;j++)m.stem([a,b,.1],[a+.3,b+j*.54,1.3+R()*1.9],.12,.065,'#957963',0,4);
      }
    }
  }
  function strata(W){
    const m=W.mesh,R=PP.DIO.rng(631);
    for(let j=0;j<2;j++)for(let i=0;i<=8;i++){
      const x=i*5.4+1.6,a=j?x:1+R()*3,b=j?1+R()*3:x,h=10+R()*11;
      if(i===0&&j===1)continue;
      const z=W.H(a,b)-7;
      ridge(W,a,b,3+R()*2,3+R()*1.3,z,h,'cave',i*13+j);
      for(let k=0;k<3;k++){
        const u=a+(j?R()*3:4),v=b+(j?4:R()*3),tip=z+h-2;
        m.cyl(u,v,tip-5-R()*8,tip,.06,.58+R()*.54,k%2?'#484767':'#545479',0,5);
      }
    }
    for(let i=0;i<29;i++){
      const a=2+R()*43,b=1+R()*45;
      if(W.free(a,b,.6)){
        const z=W.H(a,b);
        m.ball(a,b,z+.1,R()*1.3+.35,.44+R()*1.5,i%2?'#6e6584':'#514c6a',0,3,6,.28,65+i);
        if(i%3===1)m.ball(a+.3,b,z+.84,.32,.66,'#6baeba',M().pcrys,3,5);
      }
    }
  }
  // 纵向苔线与零散吊兰。水帘只出现在高低两级相交的湿地。
  function wetBanks(W){
    const m=W.mesh,R=PP.DIO.rng(913),trop=W.scene==='jungle';
    W.each((u,v,i)=>{
      const z=W.h[i];
      if(!(z>2)||Number.isFinite(W.water[i])||W.snowy)return;
      const dv=v<D-1&&W.h[i+D]<z-3,du=u<D-1&&W.h[i+1]<z-3;
      if(!dv&&!du)return;
      const x=u+(dv?.55:1.05),y=v+(dv?1.05:.54),scale=R();
      if(scale>.33)m.ball(x,y,z-.58,.53+.3*R(),.7+R()*1.3,trop?'#497e4e':'#749947',M().pleaf,3,5,.23,i);
      if(scale>.87)m.vine([[x,y,z+.1],[x+.22,y+.22,z-2-R()*4]],{seed:i,drop:3,bloom:trop?'#f68958':null});
    });
  }

  function conservatory(W){
    const m=W.mesh,Mt=M(),frame='#4a6864',brass='#daab55';
    m.box(2,36,0,10,46,1.3,'#877f72',Mt.pstone);
    m.box(2.25,36.25,1.3,9.75,45.75,8,'#72b2b2',0);
    m.gable(2.15,36.15,9.85,45.85,8,5,'v','#8fd7d4',0,.18,'#80bcb8',0);
    for(let i=0;i<5;i++){
      const a=2+i*2,b=36+i*2.5;
      m.box(a-.14,45.8,1,a+.14,46.12,8,frame,0);
      m.box(9.8,b-.15,1,10.17,b+.15,8,frame,0);
      for(const side of [-1,1]){
        m.stem([6,b,13.12],[6+4*side,b,7.94],.15,.14,frame,0,5);
        if(i!==4){
          m.stem([6.14,b+.29,13],[6+side*2,b+.65,10.84],.09,.1,'#deffed',0,4);
          const x=6+side*(1+R(i)),y=37+i*2.4;
          m.leaf([x,45.85,2.46+i*.48],i,1,1.7,i%2?'#4f9272':'#7ab660',0);
          m.leaf([9.91,y,2.68+R(i)*1.2],i,1,1.42,i%2?'#75b46b':'#51976c',0);
          m.ball(9.98,y+.26,4.36+R(i),.32,.48,i%2?'#f3aa90':'#ffe6a1',0,3,5);
        }
      }
    }
    for(const h of [1.5,5.5,8]){
      m.box(2,45.78,h,10,46.16,h+.33,frame,0);
      m.box(9.81,36,h,10.23,46,h+.34,frame,0);
    }
    m.stem([6,35.8,13.14],[6,46.4,13.14],.25,.25,brass,0,6);
    m.box(4.7,46,1.2,7.3,46.3,7.3,frame,0);
    m.box(5.1,46.3,1.2,6.89,46.4,6.7,'#8fcaba',0);
    m.ball(6.5,46.45,3.5,.24,.4,brass,0,3,6);
    W.light(6,45.7,7,{r:12,col:'#96ffe0'}); W.light(9.7,40,5,{r:10,col:'#c5ffc3'});
    W.claim(6,41,4.8);
  }

  // 点击只认画面上真实可见的部分。不同地点的动作和反馈放在摆件旁，跟着布局一起走。
  function discover(W,action,tip,pattern,color,draw) {
    return W.touch({action,tip,pattern,color},draw);
  }

  const MAPS = {};

  // ---------- 温带森林：后山两层长苔藓的石坎，坎上是高高的老林子；一条小溪从最上层落成两级瀑布，汇成坎脚的小水潭，
  // 再从左边流出去；木桥、林间小路、路灯、长椅、倒木、蘑菇圈。狐狸住山坡、刺猬住树根下、龙住后山的洞、鹿住树叶小屋 ----------
  MAPS.forest = {
    meta: { ground: '#6aa848', cliff: '#7a7266' },
    homes: [{ u: 34, v: 9 }, { u: 10, v: 43 }, { u: 6, v: 6 }, { u: 41, v: 21 }],
    build(W) {
      const P = Pp(), MT = M(), T1 = CUBE * 3, T2 = CUBE * 7;
      W.paint(['r', 0, 0, D, D], greens(W));
      const tier1 = [[0, 0], [D, 0], [D, 9], [40, 11], [33, 13], [27, 15], [21, 17], [15, 21], [10, 26], [5, 30], [0, 32]];
      const tier2 = [[0, 0], [32, 0], [28, 4], [23, 6], [18, 9], [13, 12], [7, 15], [0, 17]];
      W.raise(['p', tier1], T1, { side: '#7a7266', sm: MT.pstone }); W.paint(['p', tier1], greens(W, '#5e9c4a', '#46803c'));
      W.raise(['p', tier2], T2, { side: '#6e6a62', sm: MT.pstone }); W.paint(['p', tier2], greens(W, '#579642', '#3f7a40'));
      // 小溪：上层 → 瀑布 → 中层的小潭 → 瀑布 → 坎脚的水潭 → 往左流出去
      const lay = (pts, w, wz) => W.shape(['l', pts, w, 0.8], (u, v, i) => { if (W.lock[i]) return; W.water[i] = wz; W.h[i] = wz - 1.8; W.top[i] = '#5e6a58'; W.tm[i] = MT.pdirt; W.side[i] = '#6a5a48'; W.sm[i] = MT.pdirt; });
      lay([[12,0],[13,5],[15,11]],4.3,T2-.8);
      W.shape(['e', 16.5, 13.5, 3.2, 2.4, 0.3], (u, v, i) => { if (W.h[i] > T1 - 1 && W.h[i] < T2 - 1) { W.water[i] = T1 - 0.8; W.h[i] = T1 - 2.6; W.top[i] = '#5e6a58'; W.tm[i] = MT.pdirt; W.side[i] = '#6a5a48'; } });
      lay([[15.6,11.8],[16.5,13.5],[17,19.5]],4.2,T1-.8);
      W.pool(['e',17.5,23,5.3,3.4,.35],{z:-.8,deep:2.6,bed:'#5e6a58'});W.wcol='#329fa9';
      lay([[15, 25], [10, 30], [6, 35], [4, 42], [3, 48]], 3.2, -0.8);
      W.wspots.push([17.5, 23, -0.8], [6, 36, -0.8]);
      // 小路
      P.path(W, [[36, 34], [40, 28], [41, 25]], 2.4, { stones: true });
      P.path(W, [[16, 40], [11, 41], [9, 42]], 2.2);
      P.bridge(W, 9.5, 39, 2.5, 36, { w: 1.5, z: 0.3 });
      W.perches.push([30, 8, T1 + 5]); W.spotsW.brook = [15, 26, -0.8]; W.spotsW.sunrock = [30, 8, T1 + 5];
    },
    dress(W) {
      const P = Pp(), MT = M();
      wetBanks(W);
      // 瀑布边、水潭边的石头和芦苇
      P.boulders(W, 22.5, 24, 3, 0.8); P.rock(W, 13, 22, 0.8); P.rock(W, 20, 15, 0.7); P.rock(W, 13.5, 15, 0.6);
      P.tufts(W, 22, 27, 6, { h: 6, cols: ['#579642', '#80b84e', '#9e744c'] }); P.tufts(W, 12.5, 26, 5, { h: 6, cols: ['#579642', '#80b84e'] });
      P.boulders(W, 30, 8, 2, 1.5);
      // 设计好的东西
      discover(W,'log','轻叩长蘑菇的倒木','spores','#ffcf71',()=>P.log(W, 30, 41, 6, 'u', { shrooms: true })); P.stump(W, 43, 33); P.mushroom(W, 44.6, 34.5, 1.1); P.mushroom(W, 43.5, 36, 0.7); P.mushroom(W, 45.5, 32.2, 0.6, { col: '#f0bc56' });
      P.bush(W, 25, 36, 1.1, { berry: '#c66252' }); P.bush(W, 38, 30, 1, { berry: '#4c68b0' });
      P.lamp(W, 14, 37); P.lamp(W, 36, 30); P.bench(W, 29, 33, 'u'); P.sign(W, 38, 36, { arrow: 1 });
      P.flowers(W, 20, 42, 8); P.flowers(W, 44, 42, 7); P.flowers(W, 32, 45, 6); P.flowers(W, 46, 26, 6);
      P.bunting(W,[14,37,15],[36,30,15],{lights:true,sag:3});
      // 上面的老林子：大树，越往后越高，把天空撑满
      const tr=[[2,3,'pine',1.36],[7,1.5,'oak',1.22],[12,2,'pine',1.28],[19,3,'oak',1.28],[26,2,'pine',1.4],[31,3,'oak',1.17],[3,15,'pine',1.32],
        [38, 3, 'oak', 1.4], [44, 4, 'pine', 1.45], [46, 9, 'oak', 1.2], [35, 8, 'birch', 1.25], [42, 10, 'pine', 1.2], [27, 14, 'birch', 1.1], [6, 26, 'oak', 1.15], [2, 30, 'pine', 1.1], [12, 26, 'birch', 1.05], [37, 16, 'oak', 1.1], [46, 15, 'pine', 1.1]];
      tr.forEach(([u, v, k, sc], i) => { if (W.free(u, v, 0.8)) P[k](W, u, v, sc * (0.95 + R(i) * 0.12)); });
      dress(W, { kinds: [['oak', 2], ['pine', 1], ['birch', 1], ['bush', 5], ['fern', 5], ['rock', 2], ['mushroom', 2], ['flowers', 4], ['tufts', 6]], n: 200, berry: '#c66252' });
      W.fx.push({ k: 'butterfly', n: 2 });
    },
  };


  const slot = { bl: [9, 30], b: [20, 17], br: [33, 8], l: [7, 42], r: [42, 8], fl: [20, 46], fr: [46, 20] };
  const ring = (W, u, v, r, f) => { for (let i = 0; i < 360; i += 30) f(u + Math.cos(i / 57.3) * r, v + Math.sin(i / 57.3) * r, i); };

  // ---------- 温带草原：起伏的绿坡，坡上一座风车，右后方一片向日葵田；矮石墙把草坡分成一块块；野花、蜂箱、小水洼 ----------
  MAPS.meadow = {
    meta: { ground: '#80b84e', cliff: '#8a7a5a' },
    homes: [{ u: 22, v: 15 }, { u: 7, v: 41 }, { u: 41, v: 14 }],
    build(W) {
      const P = Pp(), MT = M();
      W.paint(['r', 0, 0, D, D], greens(W, '#80b84e', '#6aa848', '#98c65a'));
      const t1 = [[0, 0], [D, 0], [D, 10], [36, 13], [28, 18], [20, 22], [12, 28], [4, 32], [0, 33]], t2 = [[0, 0], [26, 0], [20, 6], [12, 10], [4, 14], [0, 15]];
      W.raise(['p', t1], CUBE * 2, { side: '#8a7a5a', sm: MT.pdirt }); W.raise(['p', t2], CUBE * 4, { side: '#8a7a5a', sm: MT.pdirt });
      W.paint(['p', t1], greens(W, '#80b84e', '#6aa848', '#98c65a')); W.paint(['p', t2], greens(W, '#98c65a', '#80b84e'));
      P.path(W, [[30, 38], [34, 30], [36, 22], [40, 14], [44, 8]], 2.6); P.path(W, [[18, 36], [12, 30], [8, 22], [10, 14]], 2.2);
      P.puddle(W, 6, 35, 2.2); W.wspots.push([6, 35, 0.15]);
      W.perches.push([10, 6, CUBE * 4 + 2]); W.spotsW.hill = [12, 8, CUBE * 4]; W.spotsW.sunflowers = [34, 12, CUBE * 2]; W.spotsW.puddle = [7, 36, 0];
    },
    dress(W) {
      const P = Pp();
      discover(W,'mill','吹一阵风','wind','#ffdb79',()=>P.windmill(W, 9, 6, 1.1)); P.crops(W, 30, 2, 44, 10, 'sunflower'); P.fence(W, 29, 11, 45, 11, { h: 4 });
      P.drystone(W, 36, 13, 28, 18); P.drystone(W, 20, 22, 12, 28); P.drystone(W, 20, 6, 12, 10);
      P.beehive(W, 25, 4); P.beehive(W, 27.5, 3); P.bench(W, 16, 34, 'v'); P.cart(W, 40, 26); P.hay(W, 44, 30, { round: true }); P.hay(W, 46, 34, { round: true });
      P.oak(W, 3, 24, 1.15); P.oak(W, 46, 14, 1.0, { fruit: '#c66252' }); P.blossom(W, 18, 2, 1.15); P.birch(W, 2, 4, 1.2);
      for (let i = 0; i < 14; i++) P.flowers(W, 2 + R(i) * 44, 2 + R(i + 40) * 44, 7);
      dress(W, { kinds: [['flowers', 8], ['tufts', 6], ['bush', 2], ['rock', 1], ['oak', 0.5]], n: 160 });
      W.fx.push({ k: 'butterfly', n: 3 });
    },
  };

  // ---------- 农场：木架谷仓与八角谷楼、主人的小屋、鸡舍、狗窝、猪圈、羊棚；后面一层台地是菜地（卷心菜、南瓜、胡萝卜）和稻草人；干草垛、水槽、苹果树、水井、小推车 ----------
  MAPS.farm = {
    meta: { ground: '#80b84e', cliff: '#8a7a5a' },
    homes: [{ u: 9, v: 13 }, { u: 19, v: 21 }, { u: 6, v: 40 }, { u: 44, v: 26 }, { u: 25, v: 6 }, { u: 36.2, v: 9.7 }],
    build(W) {
      const P = Pp(), MT = M();
      W.paint(['r', 0, 0, D, D], greens(W, '#80b84e', '#6aa848'));
      const t1 = [[0, 0], [D, 0], [D, 16], [34, 17], [26, 26], [16, 30], [6, 34], [0, 34]];
      W.raise(['p', t1], CUBE * 2, { side: '#8a7a5a', sm: MT.pdirt }); W.paint(['p', t1], greens(W, '#80b84e', '#6aa848'));
      P.path(W, [[24, 36], [22, 28], [20, 24]], 2.6, { col: '#c89e6c' }); P.path(W, [[34, 32], [38, 22], [38, 14]], 3, { col: '#c89e6c' });
      W.paint(['e', 44, 30, 3, 2.4, 0.3], '#724e36', MT.pdirt);
      W.spotsW.barnroof = [36.2, 9.7, CUBE * 2 + 23]; W.spotsW.mud = [44, 31, 0]; W.spotsW.veg = [8, 26, CUBE * 2];
    },
    dress(W) {
      const P = Pp();
      discover(W,'pigeons','让谷楼的白鸽起飞','flight','#ffefcc',()=>P.granary(W,44.65,3.4));
      P.crops(W,1,18,7,26,'cabbage');P.crops(W,10,23,18,28,'pumpkin');P.crops(W,1,27,7,32,'carrot');P.scarecrow(W,5.55,21);
      P.path(W,[[9,17.85],[9.37,20.71],[14.8,21.3],[17.2,24]],2.12);
      P.steps(W,22.3,27,22.3,31.16,CUBE*2,0,{w:1.64});
      P.steps(W,37.6,16.4,37.6,21,CUBE*2,0,{w:1.73});
      // 围栏为屋门和麦田入口让出一条通道。
      for(const [a,b] of [[.5,7.14],[10.89,18.2]])P.fence(W,a,17,b,17,{h:4});
      P.fence(W,33,36,36.04,36,{h:4});P.fence(W,39.62,36,47,36,{h:4});P.fence(W,33,36,33,46,{h:4});
      P.hay(W, 28.8, 11.8, { round: true }); P.hay(W, 29, 15); P.hay(W, 45.2, 12); P.trough(W, 40, 33); P.cart(W, 28, 4);
      P.oak(W, 15, 2, 1.25, { fruit: '#c66252' }); P.oak(W, 2, 6, 1.1, { fruit: '#c66252' }); P.oak(W, 46, 40, 1.0); discover(W,'well','听听井里的回声','drops','#9ae9ec',()=>P.well(W, 24, 14));
      P.crops(W, 36, 40, 46, 46, 'wheat'); P.lamp(W, 29, 33); P.barrel(W, 34, 19, { water: 1 }); P.crate(W, 33, 22); P.crate(W, 34.6, 22.4, 0.8);
      if(W.snowy){
        for(let j=0;j<4;j++){
          const y=19+j*3,z=W.H(2,y);
          W.mesh.box(1.45,y,z,8.45,y+.44,z+.72,'#a69c8b',0);
          for(let i=0;i<5;i++){
            const x=1.68+i*1.52;
            W.mesh.stem([x,y,z],[x+.28,y+.23,z+1.24+R(i)*1.28],.15,.12,'#927249',0,4);
          }
        }
        for(let j=0;j<11;j++)for(const k of [-1,1]){
          const x=19.2+j*.71+k*1.56,y=28.74+j*1.39;
          W.mesh.cyl(x,y,W.H(x,y),W.H(x,y)+.24,.43,.39,'#aec4d9',0,5);
        }
        P.hay(W,15,21);P.hay(W,12.4,21,{round:true});
      }
      dress(W, { kinds: [['flowers', 4], ['tufts', 6], ['bush', 2]], n: 90 });
    },
  };

  // ---------- 湖泊湿地：右后方一大片湖，木栈道伸进湖里、拴着一条小船；岸边芦苇、睡莲；左后方一棵大垂柳；鸭子的小木屋在水上，青蛙住睡莲上的蘑菇屋，水豚住芦苇屋 ----------
  MAPS.lake = {
    meta: { ground: '#6aa848', cliff: '#7a7266', water: '#3a86a6' },
    homes: [{ u: 38, v: 6 }, { u: 28, v: 5 }, { u: 7, v: 40 }],
    build(W) {
      const P = Pp(), MT = M();
      W.paint(['r', 0, 0, D, D], greens(W, '#6aa848', '#4f8c46'));
      W.raise(['p', [[0, 0], [20, 0], [16, 6], [10, 12], [4, 18], [0, 20]]], CUBE * 2, { side: '#7a7266', sm: MT.pstone }); W.paint(['p', [[0, 0], [20, 0], [16, 6], [10, 12], [4, 18], [0, 20]]], greens(W, '#579642', '#46803c'));
      W.pool(['p', [[19, 0], [D, 0], [D, 26], [44, 22], [40, 17], [34, 14], [27, 13], [22, 10], [19, 5]]], { z: -0.8, deep: 3.4, bed: '#4a6050' });
      W.pool(['e', 6, 32, 3.6, 2.6, 0.4], { z: -0.8, deep: 2 });
      W.wspots.push([30, 8, -0.8], [40, 12, -0.8], [6, 32, -0.8]); W.spotsW.dock = [33, 11, 1.2];
    },
    dress(W) {
      const P = Pp();
      P.dock(W, 30, 13.5, 33.5, 8, {}); P.dock(W, 30, 13.5, 32, 15.5, {}); // 船系到水屋背面的木桩，码头前方留给下水与靠岸。
      P.rowboat(W,43.56,2.78,{col:'#995145',tie:[39.85,4.5,2.04]});
      P.willow(W, 9, 6, 1.25); discover(W,'willow','轻摇垂柳','wind','#bce17c',()=>P.willow(W,4.32,22.64,.98));
      for (const [u, v] of [[23, 12], [27, 14.5], [44.57, 21.84], [20, 6], [46, 24], [8, 34], [3, 30]]) P.reeds(W, u, v, 7);
      for (const [u, v, f] of [[24, 4, 1], [26, 9, 0], [34, 3, 1], [45, 7.4, 0], [44.8, 14.64, 1], [30, 2, 0], [46.32, 10.71, 1]]) P.lily(W, u, v, { flower: f });
      P.oak(W, 3, 3, 1.3); P.pine(W, 14, 2, 1.4); P.birch(W, 2, 12, 1.2); P.bench(W, 18, 34, 'v'); P.lamp(W, 24, 34);
      P.boulders(W, 18, 14, 3, 0.8); P.tufts(W, 12, 22, 6);
      dress(W, { kinds: [['bush', 3], ['flowers', 4], ['tufts', 6], ['birch', 1], ['oak', 1], ['rock', 1]], n: 120 });
      W.fx.push({ k: 'butterfly', n: 1 });
    },
  };

  // ---------- 海岸：石烽塔守望进港的渔船。近岸修网，背风处用旧帆遮住鱼干和盐。 ----------
  MAPS.beach = {
    meta: { ground: '#e8cc9c', groundMat: 21 - 2, cliff: '#c89e6c', cliffMat: 19, water: '#2a90b0', waves: true, slab: ['#c89e6c', '#b4885a', '#8a8076', '#6a6470'], noSnow: true },
    homes: [{ u: 20, v: 46 }, { u: 46, v: 22 }, { u: 6, v: 38 }],
    homeKind: { otter: 'lodge' },
    build(W) {
      const P = Pp(), MT = M();
      W.paint(['r', 0, 0, D, D], (u,v)=>PP.DIO.mixh('#dbc096','#e4ccaa',PP.DIO.NZ(u/8,v/5,3)), MT.psand);
      W.raise(['p', [[0, 0], [28, 0], [22, 6], [14, 11], [6, 16], [0, 18]]], CUBE * 2, { side: '#c89e6c', sm: MT.psand, top: '#dab682', tm: MT.psand });
      W.raise(['e', 7, 6, 8, 6, 0.4], CUBE * 4, { side: '#8a8076', sm: MT.prock, top: '#9a9488', tm: MT.prock });
      W.pool(['p', [[30, 0], [D, 0], [D, D], [44, 40], [42, 30], [38, 22], [34, 14], [31, 6]]], { z: -0.8, deep: 4, bed: '#c8b08a' });
      W.paint(['p', [[28, 0], [31, 6], [34, 14], [38, 22], [42, 30], [44, 40], [D, D], [42, D], [40, 40], [37, 30], [33, 22], [29, 14], [26, 6], [24, 0]]], '#c8a878', MT.psand);
      W.pool(['e',9,37,3,2.3,.4],{z:-.6,deep:1.5,bed:'#c8b08a'});
      W.wspots.push([36,8,-.8],[44,17,-.8]);W.spotsW.tidepool=[9,37,-.6];W.spotsW.waves=[43,15,-.8];
    },
    dress(W) {
      const P = Pp();
      discover(W,'light','转动烽塔的铜灯','light','#ffdb68',()=>P.lighthouse(W, 7, 6, 1.0)); P.boulders(W, 13, 4, 3, 1); P.boulders(W, 30, 4, 2, 0.9, { col: '#74707e' });
      P.palm(W, 20, 4, 1.15, { lean: [1, 0.6] }); P.palm(W, 3, 20, 1.0, { lean: [0.6, 1] }); P.palm(W, 25, 10, 0.9, { lean: [1, 0.2] });
      P.fishRack(W,8.12,25.34,true);
      discover(W,'net','轻轻抖落渔网上的海水','drops','#acdbda',()=>P.fishRack(W,31.34,42,false));
      P.sandcastle(W,14.34,39.62);
      P.rowboat(W,40.62,42.72,{z:0,col:'#537c82',tie:[35.76,42,2.64]});
      P.driftwood(W,3.17,29.35); P.dock(W,33,18,39.5,14,{z:.4});
      // 系船处的拖痕在干沙中消失。鸥足迹绕过潮池，有意避开桌宠的中央行动带。
      for(let j=0;j<11;j++){
        const x=39.2-j*2.06,y=20.6+j*1.21+Math.cos(j*.43)*1.26;
        if(Number.isFinite(W.water[W.i(x|0,y|0)]))continue;
        const z=W.H(x,y)+.08;
        for(const k of [-1,0,1])W.mesh.tri([x,y,z],[x-.32+k*.34,y+.55+k*.16,z],[x+.12,y+.16,z],'#a28561',0);
      }
      for(const i of [-1,1])for(let j=0;j<7;j++){
        const x=43.14-j*.92,y=42.72+i*1.18+Math.sin(j*.44)*.49;
        W.mesh.quad([x,y,.09],[x-.82,y+.12,.09],[x-.83,y+.32,.09],[x,y+.16,.09],'#b99b74',0);
      }
      P.starfish(W, 18.5, 37.6); P.starfish(W, 24.4, 42.5, '#c66252'); for (let i = 0; i < 12; i++) P.shell(W, 8 + R(i) * 30, 24 + R(i + 9) * 22, ['#f8d4c4', '#f4e2bc', '#e89a7e'][i % 3]);
      for (const [u, v] of [[2, 8], [10, 14], [18, 10], [4, 14], [24, 2]]) P.tallgrass(W, u, v, 5);
    },
  };

  // ---------- 珊瑚礁：沙洲下的海带林、珊瑚礁壁、海扇和海葵
  // 海面透下来的光柱、一串串气泡、一群群小鱼、一只鳐鱼慢慢游过 ----------
  MAPS.sea = {
    meta: { under: true, noSeason: true, noSnow: true, ground: '#e0cc9c', groundMat: 19, cliff: '#8a7a8a', water: '#2a6688', slab: ['#c8b08a', '#a8906a', '#6a6478', '#4c4858'],
      tint: [.86,.95,1.04], tintAdd: [0,4,13], amb: [0.42, 0.55, 0.7], sunCol: [0.7, 0.85, 0.92], noBugs: true },
    homes: [{ u: 10, v: 30 }, { u: 44, v: 28 }, { u: 34, v: 8 }, { u: 20, v: 10 }],
    homeKind: { turtle: 'sandmound', gardeneel: 'eelbed', shark: 'reef', octopus: 'jar' },
    build(W) {
      const MT = M();
      W.paint(['r', 0, 0, D, D], (u, v) => (PP.DIO.NZ(u / 6, v / 6, 3) > 0.6 ? '#e8d6a8' : '#d8c494'), MT.psand);
      W.raise(['e', 6, 6, 9, 7, 0.4], CUBE * 2, { side: '#8a7a8a', sm: MT.prock, top: '#b8a888', tm: MT.psand });
      W.raise(['e', 44, 4, 6, 6, 0.4], CUBE * 1.5, { side: '#8a7a8a', sm: MT.prock, top: '#b8a888', tm: MT.psand });
      W.perches.push([6, 6, CUBE * 2 + 2]); W.spotsW.reef = [6, 6, CUBE * 2];
    },
    dress(W) {
      const P = Pp();
      ridge(W,16,5,6,4,W.H(16,5)-1,13,'reef',18);ridge(W,37,3,8,5,W.H(37,3)-1,13,'reef',25);
      ridge(W,5,16,5,5,W.H(5,16)-1,9,'reef',12);
      const cc=['#ff7188','#ffb143','#9f80f3','#ff8666','#59dfc3','#ff8552'];
      [[5,11],[11,5],[30,4],[43,8],[7,21],[18,23],[44,21],[1,33],[44,42]].forEach(([u,v],i)=>P.coral(W,u,v,{col:cc[i%6],s:.75+R(i)*.62}));
      [[9,16],[24,5],[40,6],[37,16],[40,34],[13,42],[31,44]].forEach(([u,v],i)=>discover(W,'reefs','看看珊瑚间的小鱼','reef','#5aeade',()=>P.tableCoral(W,u,v,['#f78e45','#dc5c86','#6ad6ba'][i%3],.77+R(i)*.55)));
      [[10, 16], [38, 16], [20, 22], [46, 18]].forEach(([u, v], i) => P.brain(W, u, v, { col: ['#d87c64', '#98c65a', '#e89a7e', '#c4a8e0'][i] }));
      [[17,5],[31,16],[6,27],[44,34]].forEach(([u,v],i)=>P.fan(W,u,v,{col:['#f177a9','#ff9874','#ffc474','#88aae0'][i],s:.8+R(v)*.47}));
      [[23,20],[13,37],[39,41],[23,43],[28,8],[37,24]].forEach(([u,v],i)=>P.anemone(W,u,v,['#ff9db4','#57e1b2','#ffbc56','#cd9afc'][i%4]));
      for (let i = 0; i < 7; i++) { const u = 1 + R(i) * 6, v = 14 + i * 3.2; P.kelpstem(W, u, v, 26 + R(i + 3) * 10); W.fx.push({ k: 'kelp', u, v, z: 26, h: 16, ph: i }); }
      P.brain(W,15,41,{col:'#e9966b'});P.anemone(W,35,41,'#faa989'); for (let i = 0; i < 10; i++) P.shell(W, 4 + R(i) * 40, 24 + R(i + 7) * 22, ['#f8d4c4', '#f2b8a0', '#f4e2bc'][i % 3]); P.starfish(W, 20, 34); P.starfish(W, 40, 32, '#c66252');
      P.boulders(W, 14, 2, 3, 1, { col: '#8a7a8a' }); P.boulders(W, 46, 4, 2, 1.1, { col: '#8a7a8a' });
      for(let j=0;j<53;j++){
        const u=1+R(j)*45,v=2+R(j+37)*44;
        if(!W.free(u,v,.4))continue;
        if(j%3===0)P.tufts(W,u,v,5,{cols:['#348c84','#5eb287','#68c493'],h:2+R(j+13)*3});
        else P.rock(W,u,v,.32+R(j)*.37,{col:j%2?'#98aaa6':'#ccbba9',moss:false});
      }
      for (const [fx, fy, n] of [[0.12, 0.75, 6], [0.5, 0.62, 5], [0.86, 0.7, 7], [0.32, 0.5, 4]]) W.fx.push({ k: 'bubbles', fx, fy, n, fh: fy - 0.26, sp: 0.15 + fx * 0.1, ph: fx });
      W.fx.push({k:'school',fy:.32,n:6,col:'#ffce65',sp:9,dir:1,ph:1.4}, {k:'school',fy:.42,n:4,col:'#9aeccc',sp:8,dir:-1,ph:2.6}, {k:'glider',fy:.28,sp:6,col:'#246184',ph:.7,dir:1});
    },
  };

  // ---------- 沙漠：后面一排红砂岩方山，一层层的岩纹；左后方的绿洲（棕榈 + 小水潭）；驼队的帐篷和旗子、陶罐；半埋的古石柱、白骨；沙丘起伏 ----------
  MAPS.desert = {
    meta: { ground: '#e8c890', groundMat: 19, cliff: '#c87a44', cliffMat: 28, noSeason: true, noSnow: true, slab: ['#d8b682', '#c89e6c', '#a07858', '#7a5a4a'], sunCol: [1, 0.9, 0.72] },
    homes: [{ u: 7, v: 40 }, { u: 22, v: 46 }, { u: 40, v: 14 }],
    build(W) {
      const P = Pp(), MT = M();
      W.paint(['r', 0, 0, D, D], (u, v) => { const w = Math.sin(u * 0.5 + v * 0.2 + PP.DIO.NZ(u / 6, v / 6, 2) * 4); return w > 0.6 ? '#f0d8a0' : w < -0.6 ? '#dab682' : '#e8c890'; }, MT.psand);
      W.raise(['p', [[0, 0], [D, 0], [D, 6], [38, 8], [30, 12], [24, 14], [16, 18], [8, 22], [0, 24]]], CUBE * 2, { side: '#c89e6c', sm: MT.psand, top: '#e0c088', tm: MT.psand });
      for(const [u,v,a,b,h] of [[5,9,6,5,20],[10,4,5,4,24],[17,5,5,5,13],[32,4,7,5,32],[40,4,4,5,14],[45,8,4,4,10]])ridge(W,u,v,a,b,W.H(u,v)-3,h,'mesa',u+v*7);
      W.paint(['e',8.6,29.6,9.64,7.55,.42],'#719f54',MT.pgrass);
      W.pool(['e',8.6,29.6,7.41,5.73,.42],{z:-.8,deep:2,bed:'#698968'});W.wcol='#258e97';
      W.wspots.push([10, 30, -0.8]); W.spotsW.oasis = [11, 31, 0];
    },
    dress(W) {
      const P = Pp();

      P.dune(W, 26, 12, 6, 6); P.dune(W, 44, 20, 5, 5);
      P.palm(W,2.3,24,1.06,{lean:[-.55,-.43]});P.palm(W,15.4,24.6,1.1,{lean:[1.13,-.22]});
      P.palm(W,5.23,36.36,.78,{lean:[-.72,.27]});P.tallgrass(W,14,33,5);P.reeds(W,4,32,5);
      for(let i=0;i<5;i++)P.rock(W,1.72+i*1.64,24.21-R(i)*1.45,.55+R(i+3)*.41,{col:'#a38665',moss:false});
      ridge(W,22,17,3.4,3.2,W.H(22,17)-1,11,'mesa',33);
      P.boulders(W,28,16,4,1.1,{col:'#d98a5f',moss:false});P.cactus(W,18,20,.84);
      P.pot(W,36,22);P.pot(W,37.6,23.4,'#b46a3a');P.crate(W,42,18);
      for(let i=0;i<12;i++){
        const u=2+R(i)*44,v=9+R(i+14)*37;
        if(W.free(u,v,1))P.tufts(W,u,v,4,{h:2+R(i)*2,cols:['#ce863c','#e7ba54','#9f9a40']});
      }
      discover(W,'bloom','看看仙人掌的花','bloom','#ffa38b',()=>P.cactus(W, 46, 28, 0.9)); P.cactus(W, 3, 44, 0.8); P.boulders(W, 30, 44, 2, 0.9, { col: '#c89e6c', moss: false });
    },
  };

  // ---------- 稀树草原：金黄的干草地，几棵平顶金合欢和一棵猴面包树；右后方的大岩石台（狮子的家），中间偏左的水塘（河马的泥屋）；白蚁丘、高草丛 ----------
  MAPS.savanna = {
    meta: { ground: '#c8b060', cliff: '#b4885a', noSnow: true, sunCol: [1, 0.88, 0.7] },
    homes: [{ u: 10, v: 26 }, { u: 36, v: 6 }, { u: 7, v: 42 }, { u: 44, v: 22 }],
    build(W) {
      const P = Pp(), MT = M();
      W.paint(['r', 0, 0, D, D], greens(W, '#c8b060', '#b49a50', '#d8c070'));
      W.raise(['p', [[0, 0], [D, 0], [D, 8], [36, 12], [24, 16], [12, 20], [0, 22]]], CUBE * 1.5, { side: '#b4885a', sm: MT.pdirt }); W.paint(['p', [[0, 0], [D, 0], [D, 8], [36, 12], [24, 16], [12, 20], [0, 22]]], greens(W, '#c0a858', '#a89048'));
      W.pool(['e',7,34,6.4,4,.4],{z:-.6,deep:2,bed:'#776644'});W.wcol='#3b9891';W.wspots.push([7,34,-.6]);
    },
    dress(W) {
      const P = Pp();
      P.acacia(W, 8, 8, 1.3); P.acacia(W, 24, 4, 1.15); P.acacia(W, 46, 34, 1.0); P.acacia(W, 2, 26, 0.9); discover(W,'seed','轻摇猴面包树','wind','#e2bd6e',()=>P.baobab(W, 16, 12, 1.1));
      P.termite(W, 30, 14); P.termite(W, 40, 30); P.boulders(W, 22, 22, 3, 1, { col: '#b4885a', moss: false });
      for (let i = 0; i < 16; i++) P.tallgrass(W, 2 + R(i) * 44, 2 + R(i + 30) * 44, 6);
      dress(W, { kinds: [['tufts', 4], ['rock', 1], ['bush', 1]], n: 60 });
    },
  };

  // ---------- 热带雨林：巨树、垂花藤、林间叠瀑、树屋间的吊桥 ----------
  MAPS.jungle = {
    meta: { ground: '#4f8c46', cliff: '#5e6a58', noSnow: true },
    homes: [{ u: 10, v: 12 }, { u: 30, v: 8 }, { u: 44, v: 24 }],
    build(W) {
      const P = Pp(), MT = M();
      W.paint(['r', 0, 0, D, D], greens(W, '#4f8c46', '#386a37', '#5e9c4a'));
      const t1 = [[0, 0], [D, 0], [D, 10], [36, 14], [26, 20], [16, 26], [6, 30], [0, 31]];
      W.raise(['p', t1], CUBE * 3, { side: '#5e6a58', sm: MT.pstone }); W.paint(['p', t1], greens(W, '#46803c', '#2c5632'));
      const lay = (pts, w, wz) => W.shape(['l', pts, w, 0.8], (u, v, i) => { if (W.lock[i]) return; W.water[i] = wz; W.h[i] = wz - 2; W.top[i] = '#4a5a48'; W.tm[i] = MT.pdirt; W.side[i] = '#4a4038'; W.sm[i] = MT.pdirt; });
      lay([[20,0],[21,10],[22,19]],4.5,CUBE*3-.8);
      lay([[22,21],[16,26],[8,34],[2,40],[0,46]],4.8,-.8);
      W.pool(['e',17,24,5.5,3.9,.38],{z:-.8,deep:2.4});W.wcol='#309e98';
      W.wspots.push([16,26,-.8],[6,36,-.8]);W.spotsW.river=[14,28,-.8];
    },
    dress(W) {
      const P = Pp();
      wetBanks(W);
      P.giant(W,37.8,5.57,1.15); P.giant(W,6.4,6.1,.96); discover(W,'macaw','听听林间的鸟鸣','music','#9bf19d',()=>P.giant(W, 30, 22, 0.8)); P.giant(W, 46, 14, 0.9);
      P.ropebridge(W, [10, 12 + 4.5, CUBE * 3 + 17], [30, 8 + 4.5, CUBE * 3 + 17]);
      for (const [u, v] of [[14, 22], [26, 14], [4, 22], [44, 32], [36, 26], [2, 36], [18, 4], [12, 34]]) P.monstera(W, u, v, 0.9 + R(u) * 0.3);
      for (let i = 0; i < 8; i++) P.flowers(W, 4 + R(i) * 40, 4 + R(i + 5) * 40, 5, { cols: ['#c8587a', '#e49a42', '#f8d872', '#a688cc'] });
      // 凤梨与蝎尾蕉多长在树冠漏下的光斑里，花苞沿着斜向花序交错出现。
      for(const [u,v,s] of [[4,29,.78],[22,22,.88],[41,33,.91],[35,44,1.1],[18,42,.76],[29,8,.84]]){
        const m=W.mesh,z=W.H(u,v);
        if(Number.isFinite(W.water[W.i(u,v)]))continue;
        for(let i=0;i<8;i++){
          const a=i*2.4;m.leaf([u+Math.sin(a)*.97,v+Math.cos(a)*.83,z+1.5],a,.85,s*3.17,i%2?'#468842':'#397746',0);
        }
        m.stem([u,v,z],[u+.63,v+.12,z+8*s],.17,.11,'#63954c',0,4);
        for(let i=0;i<5;i++){
          const k=i%2?1:-1,p=[u+.28+i*.07,v+.12,z+(4.17+i*.89)*s],q=[p[0]+k*(1.4-i*.12),p[1]-.32*k,p[2]+1.46*s];
          m.stem(p,q,.48,.13,i%2?'#de3f34':'#f38234',0,5);
          m.ball(...q,.21,.54,'#ffca54',0,3,5);
        }
      }
      dress(W, { kinds: [['jungle', 1], ['bush', 3], ['fern', 6], ['tufts', 3], ['flowers', 2]], n: 160 });
      W.fx.push({ k: 'butterfly', n: 3 });
    },
  };

  // ---------- 高山：后面两座雪峰撑满天空，中间一层高山草甸和小溪；石头小屋、经幡、玛尼堆；右边岩石里有个山洞（通往洞穴）----------
  MAPS.mountain = {
    meta: { ground: '#80b84e', cliff: '#8c8896' },
    homes: [{ u: 12, v: 22 }, { u: 7, v: 41 }, { u: 30, v: 4 }],
    homeKind: { snowleopard: 'cave' },
    caveAt: [42, 20, 0, 3.1, 10],
    build(W) {
      const P = Pp(), MT = M();
      W.paint(['r', 0, 0, D, D], greens(W, '#80b84e', '#6aa848'));
      const t1 = [[0, 0], [D, 0], [D, 12], [38, 14], [30, 18], [20, 24], [10, 28], [0, 30]], t2 = [[0, 0], [36, 0], [30, 5], [20, 9], [10, 13], [0, 15]];
      W.raise(['p', t1], CUBE * 3, { side: '#8c8896', sm: MT.prock }); W.raise(['p', t2], CUBE * 6, { side: '#8c8896', sm: MT.prock });
      W.paint(['p', t1], greens(W, '#6aa848', '#579642')); W.paint(['p', t2], greens(W, '#98a890', '#808c80'));
      // 每条脊线有朝阳、背阴和碎雪溜槽。
      for(const [a,b,w,d,h] of [[5,5,7,6,24],[10,4,8,7,36],[18,3,7,6,23],[33,2,6,6,20],[40,3,7,5,27],[45,7,5,4,17]]){
        ridge(W,a,b,w,d,W.H(a,b)-4,h,'peak',a*7+b);
      }
      const lay = (pts, w, wz) => W.shape(['l', pts, w, 0.8], (u, v, i) => { if (W.lock[i]) return; W.water[i] = wz; W.h[i] = wz - 1.6; W.top[i] = '#6a7068'; W.tm[i] = MT.pdirt; });
      lay([[26,6],[24,12],[22,20]],3.5,CUBE*3-.6);lay([[22,21],[15,27],[10,32],[4,39],[0,44]],3.8,-.6);
      W.pool(['e',14,27,4,3,.46],{z:-.6,deep:2});W.wcol='#54abc1';
      W.wspots.push([14,27,-.6]);W.spotsW.stream=[14,27,-.6];W.perches.push([38,10,CUBE*3+6]);W.spotsW.ledge=[38,10,CUBE*3+6];
    },
    dress(W) {
      const P = Pp(), MT = M();

      // 坡口的石头从平台上长出，底部被地表切平，不在切面外露出半颗石球。
      {
        const m=W.mesh;
        m.ball(42,15.2,0,5.15,14,'#8e8898',0,4,7,.11,7,true);
        for(const [x,y,z,r,h,c] of [[38.8,17.6,0,2.1,8.2,'#706782'],[45.1,17.8,0,2.3,9.6,'#877f8c'],
          [43,16.3,8,3.3,4.4,'#aba3a0'],[41,16,11.7,2.7,2.2,W.snowy?'#edf8ff':'#669557']]){
          m.ball(x,y,z,r,h,c,0,4,7,.16,x,z===0);
        }
        m.disc(41.9,20.36,3.65,2.5,'v','#241d2b',0,12);
        m.box(39.4,20.33,0,44.4,20.44,3.65,'#241d2b',0);
        for(let i=0;i<=8;i++){
          const a=i*Math.PI/8;
          m.blob(41.9+Math.cos(a)*2.98,20.19,3.65+Math.sin(a)*4.18,.82,1.72,i%2?'#867989':'#766e78',0,7+i,3,6);
        }
        for(const x of [38.95,44.86])m.ball(x,20.19,1.6,1.08,2.37,'#6b6977',0,4,7,.14,x);
        P.lantern(W,38.65,21.36,7);
      }
      discover(W,'echo','听听山间回声','music','#e3ffff',()=>P.cairn(W, 36, 22)); P.cairn(W, 30, 12); P.bunting(W, [14, 20, CUBE * 3 + 10], [34, 14, CUBE * 3 + 12], { sag: 3 }); P.bunting(W, [4, 34, 8], [16, 22, CUBE * 3 + 8], { sag: 2 });
      for (const [u, v, s] of [[2, 20, 1.2], [4, 26, 1.0], [46, 30, 1.0], [42, 38, 0.9], [34, 8, 1.1], [16, 14, 1.0]]) if (W.free(u, v, 1)) P.pine(W, u, v, s);
      wetBanks(W);
      P.boulders(W, 26, 26, 3, 1); P.boulders(W, 36, 34, 2, 0.8);
      dress(W, { kinds: [['flowers', 4], ['tufts', 5], ['rock', 3], ['pine', 1]], n: 110 });
    },
  };

  // ---------- 洞穴：地下暗河的石笋、晶簇和旧矿道 ----------
  MAPS.cave = {
    meta: { dark: true, ground: '#6a6476', groundMat: 28, cliff: '#5a5468', noSeason: true, noSnow: true, amb: [0.36, 0.34, 0.44], sunCol: [0.55, 0.5, 0.58], gnd: [0.22, 0.2, 0.26], slab: ['#4c4858', '#3c3846', '#2e2a38', '#221e2a'] },
    homes: [{ u: 6, v: 20 }, { u: 24, v: 6 }, { u: 7, v: 42 }],
    homeKind: { bat: 'cave', brownbear: 'cave', porcupine: 'rockden' },
    signAt: [42, 30, 0, 3, 10],
    build(W) {
      const P = Pp(), MT = M();
      W.each((u,v,i)=>{
        const n=PP.DIO.NZ(u/4,v/4,15),d=Math.min(u,v);
        W.top[i]=n>.67?'#746884':n>.4?'#675975':'#575069';W.tm[i]=MT.flat;
        if(d<3+n*2.6){
          W.h[i]=9+n*8+(4-d)*1.6;W.top[i]=n>.48?'#5e526c':'#5a516e';W.sm[i]=MT.prock;
        }
      });
      W.pool(['e',37,10,7,5,.45],{z:-.8,deep:3,bed:'#2e2a38'});W.wcol='#398db1';W.wspots.push([37,10,-.8]);W.spotsW.pool=[37,10,-.8];
    },
    dress(W) {
      const P = Pp();
      strata(W);
      for (const [u, v, h] of [[14, 14, 10], [16, 16, 6], [28, 9, 12], [44, 8, 8], [46, 12, 5], [10, 24, 7], [44, 38, 9], [20, 44, 6], [8, 36, 8]]) P.stalag(W, u, v, h);
      for (const [u, v, c] of [[12, 10, '#88aae0'], [30, 22, '#a688cc'], [46, 26, '#64d4b4'], [8, 30, '#88aae0'], [40, 44, '#a688cc']]) discover(W,'crystal','轻敲水晶','music','#b8c5fa',()=>P.crystal(W, u, v, { col: c, s: 1.1 }));
      P.rails(W, [[20, 46], [22, 34], [26, 26], [32, 22]]); P.minecart(W, 24, 30);
      for (const [u, v] of [[18, 20], [40, 22], [14, 40]]) { W.mesh.box(u - 0.15, v - 0.15, 0, u + 0.15, v + 0.15, 9, '#4c3024', 0); P.lantern(W, u + 0.8, v, 9); W.mesh.box(u, v - 0.1, 8.9, u + 0.9, v + 0.1, 9.2, '#4c3024', 0); }
      for (const [u, v] of [[34, 30], [36, 32], [18, 8], [42, 34]]) P.mushroom(W, u, v, 1.1, { col: '#40b89c', glow: '#64d4b4', dots: false });
      P.sign(W, 42, 30, { arrow: 1 }); P.boulders(W, 28, 40, 3, 0.9, { col: '#6a6070' });
      W.fx.push({ k: 'motes', n: 10, cols: ['#88aae0', '#c4a8e0'], fy0: 0.2, fy1: 0.8, sp: 0.03 });
    },
  };

  // ---------- 北极冰原：一片雪原，后面是蓝白的冰崖，冻住的池塘（能滑冰），冰块、雪松、雪人、雪橇；夜里有极光 ----------
  MAPS.snow = {
    meta: { snowy: true, ground: '#eef2f8', groundMat: 23, cliff: '#b4cce0', cliffMat: 25, noSeason: true, frozen: true, slab: ['#d8e2ee', '#b4cce0', '#94b4d0', '#6a8aa8'] },
    homes: [{ u: 7, v: 41 }, { u: 22, v: 12 }, { u: 42, v: 14 }],
    build(W) {
      const P = Pp(), MT = M();
      W.paint(['r', 0, 0, D, D], (u, v) => (PP.DIO.NZ(u / 6, v / 6, 3) > 0.6 ? '#f4f8fc' : '#e6eef6'), MT.psnow);
      const t1 = [[0, 0], [D, 0], [D, 8], [36, 10], [26, 15], [16, 20], [6, 26], [0, 28]];
      W.raise(['p', t1], CUBE * 3, { side: '#b4cce0', sm: MT.pice, top: '#eef2f8', tm: MT.psnow }); W.raise(['e', 10, 4, 10, 5, 0.4], CUBE * 6, { side: '#94b4d0', sm: MT.pice, top: '#f4f8fc', tm: MT.psnow });
      // 雪檐下是薄浅滩，迎着冰崖的泉脉把中部冲成两处相通的冷坑。
      // 取实际高差标冰色与鱼群。冰面和原来的滑冰路线保持同高。
      const basin=['e',7.83,31.86,6.809,4.222,.425],z=-.3;
      W.pool(basin,{z,deep:.266,bed:'#768da4',bank:'#92abc2'});
      W.shape(basin,(u,v,i)=>{
        if(!Number.isFinite(W.water[i]))return;
        const r=Math.hypot((u+.5-7.83)/6.809,(v+.5-31.86)/4.222);
        const bed=Math.min(1,Math.max(0,(1.02-r)*1.395));
        const current=.4*Math.sin(u*.779+v*.674)+.48*Math.cos(u*.58-v*.363);
        const d=.279+bed*bed*(3-2*bed)*(3.806+current);
        W.h[i]=z-d;
      });
      W.wspots.push([8,32,z]);
      W.spotsW.pond = [9, 33, 0]; W.perches.push([10, 4, CUBE * 6 + 1]); W.spotsW.slidetop = [10, 4, CUBE * 6];
    },
    dress(W) {
      const P = Pp();
      snowDrift(W,false);
      P.steps(W, 18, 9, 22, 13, CUBE * 6, CUBE * 3, { w: 1.5, col: '#d8e2ee' });
      for (const [u, v, s] of [[2, 14, 1.2], [26, 3, 1.3], [32, 6, 1.0], [44, 4, 1.25], [46, 26, 1.0], [3, 22, 0.9], [40, 36, 0.9], [14, 22, 0.8]]) if (W.free(u, v, 1)) P.pine(W, u, v, s);
      discover(W,'storm','轻拍雪人的帽子','snow','#f2fdff',()=>P.snowman(W, 30, 22)); P.sled(W, 36, 28); P.iceblock(W, 18, 26, 1); P.iceblock(W, 20, 27.5, 0.7); P.iceblock(W, 44, 40, 1.1);
      P.boulders(W, 30, 40, 2, 0.8, { col: '#d8e2ee', moss: false }); P.lamp(W, 16, 36);
      W.fx.push({ k: 'sparkle', n: 14 });
    },
  };

  // ---------- 南极：冰架，前右是深色的海（漂着冰山），后面一层层冰崖；企鹅的冰屋、海豹的冰洞、信天翁在崖顶的窝；考察站的小红屋和旗子 ----------
  MAPS.antarctic = {
    meta: { snowy: true, noIce: true, ground: '#eef2f8', groundMat: 23, cliff: '#b4cce0', cliffMat: 25, noSeason: true, water: '#215272', waves: true, slab: ['#d8e2ee', '#b4cce0', '#94b4d0', '#6a8aa8'] },
    homes: [{ u: 7, v: 40 }, { u: 20, v: 14 }, { u: 10, v: 6 }],
    homeKind: {albatross:'cliffnest',penguin:'pebbleNest'},
    build(W) {
      const P = Pp(), MT = M();
      W.paint(['r', 0, 0, D, D], (u, v) => (PP.DIO.NZ(u / 6, v / 6, 3) > 0.6 ? '#f4f8fc' : '#e6eef6'), MT.psnow);
      const t1 = [[0, 0], [30, 0], [26, 6], [18, 12], [8, 18], [0, 20]];
      W.raise(['p', t1], CUBE * 3, { side: '#b4cce0', sm: MT.pice, top: '#eef2f8', tm: MT.psnow });
      W.pool(['p', [[32, 0], [D, 0], [D, D], [44, 40], [42, 30], [38, 20], [34, 10]]], { z: -1.2, deep: 4, bed: '#2a4e66' });
      W.wspots.push([38, 8, -1.2], [46, 20, -1.2]); W.spotsW.shore = [36, 24, 0];
    },
    dress(W) {
      const P = Pp();
      snowDrift(W,true);
      P.iceberg(W, 42, 10, 1.2); P.iceberg(W, 45, 32, 0.8); P.iceberg(W, 38, 3, 0.7);
      discover(W,'hearth','生起避风屋的炉火','hearth','#ffd399',()=>{
        P.cabin(W,18.5,24.5,28.3,31.3,{wall:'#b27750',wallMat:M().pplank,roof:'#554149',trim:'#663f37',
          h:11,rh:9.2,axis:'v',chimney:[20.4,26.5],flowers:false,garden:false,shut:'#3f6561'});
        W.fx.push({k:'hearth',u:23.4,v:31.8,z:7.4});
        for(let j=0;j<5;j++)W.mesh.stem([17.63,28,1+j*.89],[17.63,31.6,1+j*.89],.44,.44,'#714936',M().bark,6);
      });
      { W.mesh.box(29, 30, 0, 29.3, 30.3, 16, '#3c3846', 0); W.fx.push({ k: 'flag', u: 29.2, v: 30.2, z: 16, col: '#4c68b0' }); }
      discover(W,'ice','听冰棱的回响','snow','#bdeaff',()=>P.iceblock(W, 14, 30, 1)); P.iceblock(W, 4, 26, 1.2); P.iceblock(W, 30, 40, 0.8); P.boulders(W, 16, 44, 2, 0.8, { col: '#d8e2ee', moss: false });
      W.fx.push({ k: 'sparkle', n: 10 });
    },
  };

  // ---------- 浮空岛：一块悬在天上的小岛（底下倒挂着岩石和树根），花园、喷泉、小风车、瞭望台和望远镜、鸟屋；旁边漂着几块小石头和一只热气球，云从下面飘过 ----------
  MAPS.skyisle = {
    meta: { float: true, ground: '#80b84e', cliff: '#8a7a6a' },
    build(W) {
      const P = Pp(), MT = M();
      W.paint(['r', 0, 0, D, D], greens(W, '#80b84e', '#6aa848', '#98c65a'));
      W.raise(['e', 10, 8, 10, 7, 0.3], CUBE * 2, { side: '#8a7a6a', sm: MT.pstone }); W.paint(['e', 10, 8, 10, 7, 0.3], greens(W, '#80b84e', '#6aa848'));
      P.path(W, [[24, 40], [24, 30], [22, 22]], 2.6, { col: (u, v) => ((u + v) % 2 ? '#b8ae9e' : '#a0968a'), mat: MT.pstone });
      W.spotsW.lookout = [10, 8, CUBE * 2]; W.perches.push([10, 8, CUBE * 2 + 11]);
    },
    dress(W) {
      const P = Pp();
      P.fountain(W, 22, 18); P.windmill(W, 40, 6, 0.8); P.telescope(W, 9, 8); P.birdhouse(W, 32, 22);
      P.hedge(W, 14, 26, 14, 34); P.hedge(W, 30, 30, 36, 30); P.crops(W, 30, 12, 38, 18, 'carrot'); P.fence(W, 29, 11.5, 39, 11.5, { h: 4 });
      P.blossom(W, 4, 22, 1.1); P.oak(W, 46, 26, 1.0, { fruit: '#f0bc56' }); P.lamp(W, 18, 30); P.bench(W, 26, 12, 'u');
      for (let i = 0; i < 8; i++) P.flowers(W, 4 + R(i) * 40, 4 + R(i + 3) * 40, 6);
      dress(W, { kinds: [['flowers', 5], ['tufts', 4], ['bush', 2]], n: 80 });
      P.floatrock(W, -4, 40, -10, 2.4); P.floatrock(W, 46, -4, 8, 2); P.balloon(W, 50, 30, 30, { col: '#c66252' });
      W.fx.push({ k: 'cloud', fx: 0.1, fy: 0.78, w: 30, sp: 4 }, { k: 'cloud', fx: 0.6, fy: 0.9, w: 24, sp: 3 }, { k: 'cloud', fx: 0.3, fy: 0.15, w: 20, sp: 2, a: 0.7 }, { k: 'butterfly', n: 2 });
    },
    after(W) { W.underside(46); },
  };

  // ---------- 魔法学院：后面是大礼堂（彩色玻璃尖窗），两边高高的尖顶塔楼（蓝瓦、旗子），一座观星塔；中庭铺石板，中间一个发光的魔法阵；
  // 水晶球台座、冒泡的魔药锅、书堆；飘着的书、到处飘的魔法光点；草药温室 ----------
  MAPS.academy = {
    meta: { ground: '#6aa848', cliff: '#8a8076' },
    build(W) {
      const P = Pp(), MT = M();
      W.paint(['r', 0, 0, D, D], greens(W, '#6aa848', '#579642'));
      W.raise(['p', [[0, 0], [D, 0], [D, 14], [0, 14]]], CUBE * 2, { side: '#a0968a', sm: MT.pstone }); W.paint(['p', [[0, 0], [D, 0], [D, 14], [0, 14]]], greens(W, '#6aa848', '#579642'));
      const { X0, X1, Y0, Y1 } = W.walk; W.paint(['r', 0, 14, D, D], (u, v) => { const x = 2 * (u - v), y = u + v; return x > X0 - 6 && x < X1 + 6 && y > Y0 - 8 && y < Y1 + 4 ? ((u + v) % 2 ? '#b8ae9e' : '#a8a092') : null; });
      W.each((u, v, i) => { if (W.top[i] == null) W.top[i] = greens(W, '#6aa848', '#579642')(u, v); else if (W.top[i] === '#b8ae9e' || W.top[i] === '#a8a092') W.tm[i] = MT.pstone; });
      W.spotsW.lookout = [42, 10, CUBE * 2]; W.spotsW.fountain = [26, 30, 0];
    },
    dress(W) {
      const P = Pp(), MT = M();
      discover(W,'chime','敲响星象厅的钟','music','#ffd683',()=>P.hall(W,12,2,34,11,{h:18,rh:11.6,door:23,roof:'#385281'}));
      {
        const m=W.mesh,y=12.99,z=W.H(23,8)+16.72;
        for(const [dy,r,col] of [[0,3.08,'#4c3a4b'],[.12,2.67,'#e6ba65'],[.26,2.28,'#425486']])m.disc(23,y+dy,z,r,'v',col,0,16);
        for(let i=0;i<8;i++){
          const a=i*Math.PI/4;
          m.disc(23+Math.cos(a)*1.55,y+.3,z+Math.sin(a)*1.55,.52,'v',i%2?'#80e3cd':'#c1a1e9',MT.glow,6);
        }
        m.disc(23,y+.36,z,.7,'v','#fce698',MT.glow,8);
        for(const x of [12.95,33.05]){
          m.box(x-.82,11.72,z-9,x+.82,11.82,z+1,'#a73f53',0);
          m.tri([x-.82,11.82,z-9],[x+.82,11.82,z-9],[x,11.82,z-11],'#a73f53',0);
          m.disc(x,11.86,z-5.3,.67,'v','#f4c975',0,4);
        }
      }
      P.tower(W, 6, 6, 3.4, 30, { roof: '#3a5090', flag: '#c66252', wins: 4, door: true }); P.tower(W, 40, 6, 3.2, 26, { roof: '#5a4484', flag: '#f0bc56', wins: 3 }); P.tower(W, 46, 18, 2.4, 20, { roof: '#3a5090', flag: '#40b89c', wins: 2 });
      P.telescope(W,4.7,20.3);W.perches.push([6,6,CUBE*2+31]);
      P.ivy(W,3.7,16.09,7.1,7,42,1,true);P.ivy(W,9.3,16.1,7,5,39,-1);
      P.ivy(W,12.4,11.91,CUBE*2+16,9,15,1,true);
      P.ivy(W,33.6,11.95,CUBE*2+16,7,73,-1);
      // 主门穿过原来的树篱，在石阶处接回庭院。
      P.steps(W,23,13.72,23,17.8,CUBE*2,0,{w:2.6,n:5});
      P.wall(W, 0.5, 15, 10, 15, 7); P.wall(W, 0.5, 15, 0.5, 30, 7);
      P.pedestal(W, 14, 22, { col: '#64d4b4' }); P.pedestal(W, 36, 18, { col: '#a688cc' }); P.cauldron(W, 42, 30); P.bookstack(W, 9, 34); P.bookstack(W, 10.5, 32);
      P.lamp(W, 18, 18); P.lamp(W, 32, 16);
      // 草药温室
      discover(W,'herbs','唤醒温室的花苞','bloom','#f899af',()=>conservatory(W));
      P.hedge(W,15,14.5,19.4,14.5);P.hedge(W,26.8,14.5,31.4,14.5); P.blossom(W, 44, 40, 1.0);
      for (let i = 0; i < 6; i++) P.flowers(W, 30 + R(i) * 16, 36 + R(i + 2) * 10, 5, { cols: ['#a688cc', '#c4a8e0', '#88aae0', '#f8d872'] });
      // 魔法阵：画在中庭的地上
      W.fx.push({ k: 'rune', u: 30, v: 30, z: 0.1, r: 16 });
      for (const [u, v, z, c, ph] of [[16, 26, 16, '#90363a', 0], [34, 22, 18, '#3a5090', 1.3], [24, 16, 22, '#22786e', 2.1], [40, 26, 14, '#c87a44', 3.3]]) W.fx.push({ k: 'book', u, v, z, col: c, ph });
      W.fx.push({ k: 'motes', n: 22, cols: ['#fcee9e', '#9aeccc', '#c4a8e0', '#ffffff'], fy0: 0.1, fy1: 0.85, sp: 0.05 });
    },
    after(W) { // 魔法阵的石头圈和刻纹（真的铺在地上）
      const m = W.mesh, MT = M(), u = 30, v = 30;
      for (let i = 0; i < 40; i++) { const a = (i / 40) * 6.283, b = ((i + 1) / 40) * 6.283; for (const [r0, r1, c] of [[5.6, 6.1, '#40b89c'], [3.4, 3.7, '#64d4b4']]) m.quad([u + Math.cos(a) * r0, v + Math.sin(a) * r0, 0.04], [u + Math.cos(b) * r0, v + Math.sin(b) * r0, 0.04], [u + Math.cos(b) * r1, v + Math.sin(b) * r1, 0.04], [u + Math.cos(a) * r1, v + Math.sin(a) * r1, 0.04], c, MT.glow); }
      for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283, b = a + 2.094; m.quad([u + Math.cos(a) * 5.6, v + Math.sin(a) * 5.6, 0.05], [u + Math.cos(a) * 5.6 + 0.15, v + Math.sin(a) * 5.6, 0.05], [u + Math.cos(b) * 5.6 + 0.15, v + Math.sin(b) * 5.6, 0.05], [u + Math.cos(b) * 5.6, v + Math.sin(b) * 5.6, 0.05], '#9aeccc', MT.glow); }
    },
  };

  // ---------- 地底森林：没有太阳，巨大的发光蘑菇、发光的水潭、悬着的树根和藤、一簇簇水晶；苔藓地面泛着青光；到处是萤火 ----------
  MAPS.undergrove = {
    meta: { dark: true, ground: '#2c5a4a', cliff: '#3c3846', noSeason: true, noSnow: true, amb: [0.34, 0.42, 0.5], sunCol: [0.48, 0.58, 0.62], gnd: [0.2, 0.24, 0.28], slab: ['#3a3040', '#2e2a38', '#221e2a', '#16141c'] },
    build(W) {
      const P = Pp(), MT = M();
      W.paint(['r', 0, 0, D, D], greens(W, '#2c5a4a', '#22453c', '#386a56'));
      const t1 = [[0, 0], [D, 0], [D, 10], [34, 14], [22, 18], [10, 24], [0, 28]];
      W.raise(['p', t1], CUBE * 3, { side: '#3c3846', sm: MT.prock }); W.paint(['p', t1], greens(W, '#2c5a4a', '#22453c'));
      W.pool(['e',9,32,6.6,4.8,.42],{z:-.8,deep:2,bed:'#1a5a56'});W.wcol='#37b6a3';W.wspots.push([9,32,-.8]);
    },
    dress(W) {
      const P = Pp();
      discover(W,'spore','点亮菌伞','spores','#78fce5',()=>P.glowshroom(W,10,11,1.34,'#42968b')); P.glowshroom(W,26,10,1.08,'#986f9d'); P.glowshroom(W,40,7,1.25,'#50799f'); P.glowshroom(W, 44, 30, 0.9, '#40b89c'); P.glowshroom(W, 3, 24, 0.8, '#8a6cb4');
      for (const [u, v, c] of [[16, 14, '#88aae0'], [32, 12, '#64d4b4'], [42, 40, '#a688cc'], [4, 40, '#64d4b4']]) P.crystal(W, u, v, { col: c });
      for (let i = 0; i < 10; i++) P.mushroom(W, 4 + R(i) * 40, 6 + R(i + 4) * 38, 0.8, { col: ['#40b89c', '#8a6cb4', '#64d4b4'][i % 3], glow: '#9aeccc', dots: false });
      // 从后面岩壁里钻出来的大树根，拱成门洞，上面挂着发光的藤
      for(const [a,b,h] of [[[1,13],[14,1],34],[[20,5],[34,1],29]]){
        const m=W.mesh,n=12,za=W.H(...a),zb=W.H(...b);
        let prev=null,tip=null;
        for(let i=0;i<=n;i++){
          const t=i/n,u=a[0]+(b[0]-a[0])*t+.53*Math.sin(t*8),v=a[1]+(b[1]-a[1])*t;
          const z=za+(zb-za)*t+Math.sin(t*Math.PI)**.72*h-.3,r=2-Math.sin(t*Math.PI)*.94;
          const pt=[u,v,z],curl=[u+1.12*Math.sin(t*13),v+1.16,z+1.4*Math.cos(t*13)];
          if(prev){m.stem(prev,pt,r*1.1,r,'#624158',M().bark,7);m.stem(tip,curl,.43,.36,'#916258',M().bark,5);}
          prev=pt;tip=curl;
          if(i%2===1&&i>=2&&i<=10)m.vine([pt,[u+.3,v+.3,z-3.6-(i%4)*1.53]],{seed:i+a[0],cols:['#386a56','#2c5a4a','#64d4b4'],drop:4,bloom:'#9aeccc'});
          if(i%3===2)m.ball(u,v+.4,z+1.22,1.4,1.12,'#5d9c68',M().pleaf,3,7,.17,i);
        }
      }
      dress(W, { kinds: [['fern', 5], ['tufts', 3], ['rock', 2]], n: 70 });
      W.fx.push({ k: 'motes', n: 26, cols: ['#9aeccc', '#64d4b4', '#c4a8e0'], fy0: 0.15, fy1: 0.9, sp: 0.04 });
    },
  };
  PP.DMAPS = MAPS;
  PP.DMAP_HELP = { dress, greens };
})();
