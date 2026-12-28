// 小场景的 3D 道具库：树、灌木、石头、花草、篱笆、小屋、灯……还有每种动物的家。
// 尺度：1 格 ≈ 宠物身体的 1/4 宽；z 方向 2.45 ≈ 1 格高；一只中等宠物大约 16 z 高。
(function () {
  const PP = (window.PP = window.PP || {});
  const T = () => PP.g3.MAT;
  const sh = (c, k) => PP.DIO.shade(c, k), mx = (a, b, t) => PP.DIO.mixh(a, b, t);
  const R = (s) => { const x = Math.sin(s * 91.73 + 17.1) * 43758.5453; return x - Math.floor(x); };
  const Z = (W, u, v) => W.H(u, v);
  // 季节换叶子颜色
  function leafCols(W, kind) {
    const s = W.season, sn = W.snowy;
    if (kind === 'pine') return sn ? ['#2c5632', '#386a37', '#e6eef6'] : ['#22452c', '#2c5632', '#386a37'];
    if (kind === 'jungle') return ['#2c5632', '#386a37', '#46803c', '#579642'];
    if (kind === 'palm') return ['#46803c', '#579642', '#6aa848'];
    if (s === 'autumn') return ['#b45a2a', '#d07a34', '#e49a42', '#904222'];
    if (s === 'spring') return kind === 'blossom' ? ['#f0a2b8', '#f8c8d6', '#e07a98'] : ['#6aa848', '#80b84e', '#98c65a', '#579642'];
    if (sn) return ['#5e5a6a', '#74707e'];
    return kind === 'birch' ? ['#80b84e', '#98c65a', '#6aa848'] : ['#386a37', '#46803c', '#579642', '#6aa848'];
  }
  const P = {
    // 真正分叉的树冠。落叶后，雪会积在向上的枝条，而不会悬在树顶。
    oak(W,u,v,s=1,o={}){
      const m=W.mesh,z=Z(W,u,v),M=T(),cols=o.cols||leafCols(W,o.kind||'oak'),bare=W.snowy&&!o.ever;
      const seed=u*7.3+v*3.1,rand=PP.DIO.rng(seed*100),th=(o.trunk||11)*s,tr=.73*s,r=(o.r||3.65)*s;
      const bark=o.bark||'#664134',dull=sh(bark,.81),bend=(rand()-.5)*s;
      const core=[u+bend,v-bend*.45,z+th*.78];
      m.stem([u,v,z-.35],core,tr*1.05,tr*.77,bark,M.bark,8);
      for(let i=0;i<4;i++){
        const a=i*1.57+rand()*.7;
        m.stem([u,v,z+tr*3.4],[u+Math.cos(a)*tr*2.6,v+Math.sin(a)*tr*2.6,z+.13],tr*.48,tr*.15,dull,M.bark,5);
      }
      const n=o.nb||7, blossom=W.season==='spring'&&(o.kind==='blossom'||o.fruit);
      for(let i=0;i<n;i++){
        const a=2.4*i+seed,ca=Math.cos(a),sa=Math.sin(a),k=.7+rand()*.29;
        const near=i/(n-1),d=(.96-near*.65)*r*k;
        const elbow=[core[0]+ca*d*.64,core[1]+sa*d*.64,z+th*(.93+near*.55)+rand()*s];
        const end=[u+ca*d,v+sa*d,elbow[2]+s*(2.4+rand()*3.3)];
        m.stem(core,elbow,.38*s,.22*s,bark,M.bark,5);
        m.stem(elbow,end,.22*s,.12*s,dull,M.bark,5);
        if(bare){
          const off=[elbow[0]+Math.sin(a)*s,elbow[1]-Math.cos(a)*s,elbow[2]+s*(3.2+rand()*2.7)];
          m.stem(elbow,off,.17*s,.05*s,dull,M.bark,4);
          m.stem([core[0],core[1],core[2]+s*.4],[elbow[0],elbow[1],elbow[2]+s*.45],.35*s,.24*s,'#e9f2fc',M.psnow,5);
          m.ball(end[0],end[1],end[2],.47*s,.87*s,'#f4f8fc',M.psnow,3,6);
          if(i%2===0)m.ball(off[0],off[1],off[2],.32*s,.56*s,'#e5edf4',M.psnow,3,6);
          continue;
        }
        const shade=cols[Math.min(cols.length-1,Math.floor(near*cols.length))],pale=mx(shade,blossom?'#fff2e2':'#f0f5a8',.24);
        const [x,y,b]=end,rr=r*(.53+rand()*.23),h=rr*(1.55+rand()*.7);
        m.ball(x,y,b,rr,h,shade,M.pleaf,4,8,.17,seed+i);
        m.ball(x+rr*.19,y-.08*rr,b+h*.57,rr*.7,h*.55,near<.45?sh(shade,1.04):pale,M.pleaf,3,7,.17,seed-i);
        for(let j=0;j<4;j++){
          const t=a+j*1.45,d=.82*rr,at=[x+d*Math.cos(t),y+d*Math.sin(t),b+(rand()-.3)*h];
          m.leaf(at,t,-.6+rand(),s*(.8+rand()*.63),j%3?shade:pale,0);
          if(j===1&&(o.fruit||blossom)){
            const fruit=blossom?'#ffd6db':W.season==='summer'?o.fruit:W.season==='autumn'?'#f5a245':null;
            if(fruit)m.ball(at[0],at[1],at[2]-.45,.44*s,.86*s,fruit,0,3,6);
          }
        }
      }
      W.claim(u,v,Math.max(1,r*.55));
    },
    birch(W, u, v, s = 1, o = {}) { P.oak(W, u, v, s * 0.8, Object.assign({ bark: '#dcdae0', r: 2.8, trunk: 14, kind: 'birch' }, o)); const z = Z(W, u, v); for (let i = 0; i < 4; i++) W.mesh.box(u - 0.62 * s, v + 0.3 * s, z + 2 + i * 3 * s, u - 0.2 * s, v + 0.62 * s, z + 2.6 + i * 3 * s, '#2e2a38', 0); },
    blossom(W, u, v, s = 1, o = {}) { P.oak(W, u, v, s, Object.assign({ kind: 'blossom', cols: W.season === 'spring' ? ['#f0a2b8', '#f8c8d6', '#e07a98', '#f8c8d6'] : leafCols(W, 'oak'), bark: '#4c3024' }, o)); },
    // 针叶树：一层层垂下的掌状枝片，冷青背光，向阳侧抽出新梢。积雪沿枝叉垂落。
    pine(W,u,v,s=1,o={}){
      const m=W.mesh,z=Z(W,u,v),M=T(),sn=W.snowy,n=o.n||5;
      const rnd=PP.DIO.rng((u*17+v*66)*39),h=(o.h||31)*s,r=(o.r||3.65)*s;
      const leaf=sn?['#294856','#325c60','#478070']:W.season==='spring'?['#205149','#307152','#529052']:['#21494a','#2a654e','#3a7d50'];
      m.cyl(u,v,z,z+h*.88,.57*s,.23*s,'#634338',M.bark,7);
      for(let i=0;i<n;i++){
        const t=i/n,y=z+h*(.17+t*.71),rr=r*(1-t*.78),tip=[u,v,y+h*.28];
        const a0=i*2.1+u,edges=[];
        for(let j=0;j<20;j++){
          const a=a0+j*Math.PI/10,d=rr*((j%2?.78:1.07)+.095*rnd());
          const x=u+Math.cos(a)*d,vv=v+Math.sin(a)*d;
          edges.push([x,vv,y+(j%2?1.4:-.9)*s+rnd()*s]);
        }
        for(let j=0;j<20;j++){
          const a=edges[j],b=edges[(j+1)%20],lit=leaf[(i+j)%3];
          m.tri([u,v,y+.7*s],b,a,leaf[0],0);
          m.tri(a,b,tip,lit,M.pleaf);
          if(sn||j%2===1) {
            const high=p=>[p[0]+(u-p[0])*.13,p[1]+(v-p[1])*.13,p[2]+h*.058];
            m.tri(high(a),high(b),[u,v,tip[2]+s],sn?(j%3?'#d9edf4':'#b3d4eb'):sh(lit,1.08),sn?M.psnow:M.pleaf);
          }
        }
      }
      W.claim(u,v,Math.max(1,r*.69));
    },
    palm(W, u, v, s = 1, o = {}) {
      const m = W.mesh, z = Z(W, u, v), M = T(), h = (o.h || 26) * s, lean = o.lean || [0.8, 0.4], cols = leafCols(W, 'palm');
      const trunk=t=>[u+lean[0]*t*t*3*s,v+lean[1]*t*t*3*s,z+h*t];
      for(let j=0;j<11;j++){
        const a=trunk(j/11),b=trunk((j+1)/11),r=(.93-j*.042)*s;
        m.stem(a,b,r,r-.055,j%2?'#966646':'#a6754d',M.bark,7);
        m.stem(trunk((j+.88)/11),b,r+.09,r+.02,'#634830',0,7);
      }
      const top = [u + lean[0] * 3 * s, v + lean[1] * 3 * s, z + h];
      // 羽叶沿拱起的中脉成对垂下。内层新叶更直更亮，外层老叶在风里弯得更低。
      for(let i=0;i<10;i++){
        const a=i*2.4+u,dx=Math.cos(a),dy=Math.sin(a),l=(i<7?6.85:4.23)*s;
        const at=t=>[top[0]+dx*l*t,top[1]+dy*l*t,top[2]+s*((i<7?12:18)*t-(i<7?17:12)*t*t)];
        for(let j=0;j<8;j++){
          const t=j/8,a0=at(t),b=at(t+.125),fold=(1.69-.83*t)*s;
          m.stem(a0,b,.18*s,.14*s,i<7?'#437939':'#96b747',0,4);
          for(const side of [-1,1]){
            const w=side*fold*(.45+Math.sin(t*3.14)*.66);
            const c=[b[0]-dy*w+dx*.64*s,b[1]+dx*w+dy*.64*s,b[2]-fold*(.81+R(i+j)*.58)];
            const q=[a0[0]-dy*w*.78+dx*.95*s,a0[1]+dx*w*.78+dy*.95*s,a0[2]-fold*.77];
            const col=i>=7?cols[2]:cols[(j%3?i:i+1)%3];
            m.quad(a0,b,c,q,col,M.pleaf);
          }
        }
      }
      for(let i=0;i<5;i++)m.blob(top[0]+Math.cos(i*1.26)*.94,top[1]+Math.sin(i*1.26)*.94,top[2]-.5-(i%2),.72*s,1.59*s,i%2?'#896338':'#ad8946',0,i,3,5);
      W.claim(u, v, 1);
    },
    cactus(W, u, v, s = 1) { const m = W.mesh, z = Z(W, u, v), M = T(), c = '#46803c'; m.cyl(u, v, z, z + 15 * s, 0.9 * s, 0.85 * s, c, M.pleaf, 8); m.cyl(u, v, z + 15 * s, z + 16.5 * s, 0.85 * s, 0.3 * s, c, M.pleaf, 8); m.box(u, v - 0.4 * s, z + 6 * s, u + 2.2 * s, v + 0.4 * s, z + 7.6 * s, c, M.pleaf); m.cyl(u + 2.2 * s, v, z + 6 * s, z + 11 * s, 0.6 * s, 0.55 * s, c, M.pleaf, 7); m.box(u - 1.8 * s, v - 0.35 * s, z + 9 * s, u, v + 0.35 * s, z + 10.4 * s, c, M.pleaf); m.cyl(u - 1.8 * s, v, z + 9 * s, z + 13 * s, 0.5 * s, 0.45 * s, c, M.pleaf, 7); if (W.season !== 'winter') m.blob(u, v, z + 16.7 * s, 0.5, 0.9, '#e07a98', 0, 1, 3, 5); W.claim(u, v, 1); },
    acacia(W,u,v,s=1) {
      const m=W.mesh,z=Z(W,u,v),M=T(),r=PP.DIO.rng((u*36+v)*7),h=13*s;
      const elbow=[u+s,v-.5*s,z+h*.52],top=[u,v,z+h];
      m.stem([u,v,z-.25],elbow,.84*s,.58*s,'#725036',M.bark,6);
      m.stem(elbow,top,.66*s,.38*s,'#644230',M.bark,7);
      for(let i=0;i<8;i++){
        const a=i*2.4+u,d=(i===7?0:2.1+r()*3.1)*s,end=[u+Math.cos(a)*d,v+Math.sin(a)*d,z+h+s*(4+r()*3)-d*.55];
        m.stem(i%2?top:elbow,end,.39*s,.18*s,'#634336',M.bark,5);
        const c=i%3===0?'#8eac4a':i%2?'#839542':'#658b49';
        m.ball(...end,(2.1+r()*.96)*s,(1.65+r())*s,c,M.pleaf,3,8,.21,13+i);
        m.ball(end[0],end[1],end[2]+1.25*s,(1.6+r())*s,1.76*s,sh(c,1.16),M.pleaf,3,7,.19,i);
      }
      W.claim(u,v,2.5*s);
    },
    jungle(W, u, v, s = 1) { P.oak(W, u, v, s * 1.15, { kind: 'jungle', trunk: 18, r: 3.6, bark: '#4c3024', ever: true }); const m = W.mesh, z = Z(W, u, v); m.vine([[u + 0.8 * s, v + 0.8 * s, z + 18 * s], [u + 0.9 * s, v + 0.9 * s, z + 4 * s]], { seed: u, ls: 0.6, cols: ['#386a37', '#46803c', '#579642'] }); },
    // 灌木：两三团，有时候带浆果 / 花
    bush(W, u, v, s = 1, o = {}) { const m = W.mesh, z = Z(W, u, v), M = T(), cols = o.cols || leafCols(W, 'oak'), seed = u * 3.7 + v; if (W.snowy) { m.blob(u, v, z + 1.2 * s, 1.8 * s, 2.6 * s, '#e6eef6', M.psnow, seed, 3, 7); return; } [[0, 0, 1], [0.9, 0.5, 0.75], [-0.8, 0.6, 0.7], [0.1, 0.2, 0.6]].forEach(([a, b, k], i) => m.ball(u + a * s, v + b * s, z + 1.6 * s * k + (i === 3 ? 2 * s : 0), 1.7 * s * k, 3 * s * k, cols[[1, 0, 1, 2][i] % cols.length], M.pleaf, 4, 9, 0.08, seed + i)); if (o.berry) for (let i = 0; i < 6; i++) { const a = i * 1.1 + R(seed + i); m.box(u + Math.cos(a) * 1.4 * s - 0.2, v + Math.sin(a) * 1.4 * s - 0.2, z + 1.5 + R(seed + i * 3) * 2.5, u + Math.cos(a) * 1.4 * s + 0.2, v + Math.sin(a) * 1.4 * s + 0.2, z + 2.4 + R(seed + i * 3) * 2.5, o.berry, 0); } W.claim(u, v, 1); },
    hedge(W, u0, v0, u1, v1, o = {}) { const n = Math.max(1, Math.round(Math.hypot(u1 - u0, v1 - v0) / 1.4)); for (let i = 0; i <= n; i++) { const t = i / n; P.bush(W, u0 + (u1 - u0) * t, v0 + (v1 - v0) * t, 0.8 + R(i + u0) * 0.25, o); } },
    // 石头：低面数的一块，冷灰，顶上可能长苔藓
    rock(W, u, v, s = 1, o = {}) { const m = W.mesh, z = Z(W, u, v), M = T(), c = o.col || '#8c8896', seed = u * 5.1 + v * 2.3; m.ball(u, v, z + 0.2 * s, 1.5 * s, 2.4 * s, c, M.prock, 4, 7, 0.12, seed); if (o.moss !== false && !W.snowy && R(seed) < 0.6) m.blob(u - 0.2 * s, v - 0.2 * s, z + 2.2 * s, 0.9 * s, 0.7 * s, '#579642', M.pleaf, seed + 1, 2, 6); if (W.snowy) m.blob(u, v, z + 2.4 * s, 1.1 * s, 0.6 * s, '#f4f8fc', M.psnow, seed + 2, 2, 6); W.claim(u, v, Math.max(0.5, s)); },
    boulders(W, u, v, n = 3, s = 1, o = {}) { for (let i = 0; i < n; i++) P.rock(W, u + (R(u + i) - 0.5) * 3.5 * s, v + (R(v + i * 7) - 0.5) * 3.5 * s, s * (0.5 + R(i + u) * 0.7), o); },
    // 一撮草、一小丛花、蘑菇
    tufts(W, u, v, n = 4, o = {}) { if (W.snowy) return; const m = W.mesh, z = Z(W, u, v), cols = o.cols || ['#46803c', '#579642', '#6aa848', '#80b84e']; for (let i = 0; i < n; i++) { const a = u + (R(u * 3 + i) - 0.5) * (o.spread || 2.5), b = v + (R(v * 5 + i) - 0.5) * (o.spread || 2.5); m.tuft(a, b, Z(W, a, b), (o.h || 2.6) * (0.7 + R(i) * 0.6), 5, cols[i % cols.length], u + i); } },
    flowers(W, u, v, n = 6, o = {}) { if (W.snowy) return; const m = W.mesh, s = W.season, cols = o.cols || (s === 'autumn' ? ['#e49a42', '#c66252', '#f8d872'] : s === 'spring' ? ['#f0a2b8', '#ffffff', '#c4a8e0', '#f8d872'] : ['#f8d872', '#ffffff', '#e07a98', '#88aae0', '#e89a7e']); for (let i = 0; i < n; i++) { const a = u + (R(u * 3.3 + i) - 0.5) * (o.spread || 3), b = v + (R(v * 5.7 + i) - 0.5) * (o.spread || 3), z = Z(W, a, b), h = 1.2 + R(i * 7 + u) * 1.4; m.box(a - 0.06, b - 0.06, z, a + 0.06, b + 0.06, z + h, '#46803c', 0); m.box(a - 0.32, b - 0.32, z + h, a + 0.32, b + 0.32, z + h + 0.7, cols[(i + Math.floor(u)) % cols.length], 0); m.box(a - 0.5, b - 0.15, z + 0.2, a - 0.1, b + 0.15, z + 0.6, '#579642', 0); } },
    mushroom(W, u, v, s = 1, o = {}) { const m = W.mesh, z = Z(W, u, v), c = o.col || '#c66252'; m.cyl(u, v, z, z + 2.4 * s, 0.32 * s, 0.26 * s, '#f4e2bc', 0, 6); m.cyl(u, v, z + 2.1 * s, z + 3.4 * s, 1.0 * s, 0.25 * s, c, 0, 8); if (o.dots !== false) for (let i = 0; i < 3; i++) { const a = i * 2.1 + u; m.box(u + Math.cos(a) * 0.55 * s - 0.12, v + Math.sin(a) * 0.55 * s - 0.12, z + 2.75 * s, u + Math.cos(a) * 0.55 * s + 0.12, v + Math.sin(a) * 0.55 * s + 0.12, z + 3.05 * s, '#ffffff', 0); } if (o.glow) W.light(u, v, z + 2.8 * s, { r: 5, col: o.glow, always: true }); },
    // 倒在地上的木头（沿 u 或 v）
    log(W, u, v, len = 5, axis = 'u', o = {}) {
      const m = W.mesh, z = Z(W, u, v), M = T(), r = o.r || 0.9, n = 8, c = o.col || '#724e36';
      for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, b = ((i + 1) / n) * 6.283, p = (t, al) => axis === 'u' ? [u + t, v + Math.cos(al) * r, z + r * 2.45 * 0.5 + Math.sin(al) * r * 2.45 * 0.5] : [u + Math.cos(al) * r, v + t, z + r * 1.2 + Math.sin(al) * r * 1.2]; m.quad(p(0, a), p(len, a), p(len, b), p(0, b), i % 2 ? c : sh(c, 0.9), M.pplank); m.tri(p(len, a), p(len, b), axis === 'u' ? [u + len, v, z + r * 1.2] : [u, v + len, z + r * 1.2], '#c89e6c', 0); m.tri(p(0, a), p(0, b), axis === 'u' ? [u, v, z + r * 1.2] : [u, v, z + r * 1.2], '#c89e6c', 0); }
      if (!W.snowy && o.moss !== false) m.blob(axis === 'u' ? u + len * 0.4 : u, axis === 'u' ? v : v + len * 0.4, z + r * 2.4, 0.9, 0.5, '#579642', M.pleaf, u, 2, 6);
      if (o.shrooms) for (let i = 0; i < 3; i++) P.mushroom(W, axis === 'u' ? u + 1 + i * 1.3 : u + 0.9, axis === 'u' ? v + 0.9 : v + 1 + i * 1.3, 0.5, { col: '#e49a42', dots: false });
      W.claim(axis === 'u' ? u + len / 2 : u, axis === 'u' ? v : v + len / 2, len / 2);
    },
    stump(W, u, v, s = 1) { const m = W.mesh, z = Z(W, u, v), M = T(); m.cyl(u, v, z, z + 3 * s, 1.1 * s, 1.0 * s, '#724e36', M.pplank, 8, true, '#c89e6c'); m.cyl(u, v, z + 3 * s, z + 3.05 * s, 0.6 * s, 0.6 * s, '#9e744c', 0, 8); W.claim(u, v, 1); },
    // 篱笆（两点之间）
    fence(W, u0, v0, u1, v1, o = {}) { const m = W.mesh, M = T(), c = o.col || '#9e744c', h = o.h || 5, n = Math.max(1, Math.round(Math.hypot(u1 - u0, v1 - v0) / (o.gap || 2.2))); for (let i = 0; i <= n; i++) { const u = u0 + (u1 - u0) * i / n, v = v0 + (v1 - v0) * i / n, z = Z(W, u, v); m.box(u - 0.2, v - 0.2, z, u + 0.2, v + 0.2, z + h, sh(c, 0.9), M.pplank); m.box(u - 0.26, v - 0.26, z + h, u + 0.26, v + 0.26, z + h + 0.4, sh(c, 1.1), 0); if (W.snowy) m.box(u - 0.26, v - 0.26, z + h + 0.4, u + 0.26, v + 0.26, z + h + 0.9, '#f4f8fc', T().psnow); }
      for (const hh of [h * 0.4, h * 0.8]) for (let i = 0; i < n; i++) { const a = [u0 + (u1 - u0) * i / n, v0 + (v1 - v0) * i / n], b = [u0 + (u1 - u0) * (i + 1) / n, v0 + (v1 - v0) * (i + 1) / n], za = Z(W, ...a), zb = Z(W, ...b), w = 0.12; m.quad([a[0] - w, a[1] + w, za + hh], [b[0] - w, b[1] + w, zb + hh], [b[0] - w, b[1] + w, zb + hh + 0.8], [a[0] - w, a[1] + w, za + hh + 0.8], c, M.pplank); m.quad([a[0] + w, a[1] - w, za + hh], [b[0] + w, b[1] - w, zb + hh], [b[0] + w, b[1] - w, zb + hh + 0.8], [a[0] + w, a[1] - w, za + hh + 0.8], c, M.pplank); } },
    // 路灯 / 灯笼
    lamp(W,u,v,o={}) {
      const m=W.mesh,M=T(),z=W.H(u,v),h=o.h||13,wood='#62463b',cap='#455057';
      m.cyl(u,v,z,z+1.38,.93,.77,'#76685c',M.pstone,7);
      m.cyl(u,v,z+1.38,z+h+.53,.39,.26,wood,M.pplank,6);
      for(const b of [1.58,3.14,h-.66])m.cyl(u,v,z+b,z+b+.39,.46,.46,cap,M.metal,6);
      m.stem([u,v,z+h-4.2],[u+1.88,v,z+h-.06],.18,.16,wood,M.pplank,5);
      m.stem([u-.61,v,z+h],[u+2.84,v,z+h],.25,.23,wood,M.pplank,6);
      m.cyl(u,v,z+h+.45,z+h+1.49,.47,.08,cap,M.metal,6);
      if(W.snowy)m.box(u-.61,v-.22,z+h+.19,u+2.67,v+.24,z+h+.58,'#dde5e9',M.psnow);
      P.lantern(W,u+2.46,v,z+h-2,{r:8,large:true});
      W.claim(u,v,.65);
    },
    lantern(W,u,v,z,o={}) {
      const m=W.mesh,M=T(),r=o.large?.81:.54,bronze='#534340';
      m.box(u-.09,v-.09,z+.35,u+.09,v+.09,z+2.11,bronze,M.metal);
      m.cyl(u,v,z-1.98,z+.03,.82*r,r,o.col||'#f2c27a',M.glow,6);
      m.cyl(u,v,z,z+.94,r*1.27,r*.27,'#48615f',M.metal,6);
      m.cyl(u,v,z-2.37,z-1.96,r*.54,r*1.09,bronze,M.metal,6);
      if(o.large)for(let i=0;i<3;i++){
        const a=i*1.047;
        const p=t=>[u+Math.cos(a)*r*t,v+Math.sin(a)*r*t,z+(t-1)*10.8];
        m.stem(p(.81),p(1.01),.083,.092,bronze,M.metal,4);
      }
      W.light(u,v,z-.9,{r:o.r||6,col:o.light||'#ffcd80'});
    },

    // 一串小彩灯 / 彩旗（两点之间，中间往下垂）
    bunting(W, a, b, o = {}) { const m = W.mesh, n = 10, cols = o.cols || ['#c66252', '#f0bc56', '#5ea8bc', '#80b84e', '#e07a98']; for (let i = 0; i <= n; i++) { const t = i / n, u = a[0] + (b[0] - a[0]) * t, v = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t - Math.sin(t * Math.PI) * (o.sag || 2.5); if (i < n) { const t2 = (i + 1) / n, u2 = a[0] + (b[0] - a[0]) * t2, v2 = a[1] + (b[1] - a[1]) * t2, z2 = a[2] + (b[2] - a[2]) * t2 - Math.sin(t2 * Math.PI) * (o.sag || 2.5); m.quad([u, v, z], [u2, v2, z2], [u2, v2, z2 + 0.15], [u, v, z + 0.15], '#3a241c', 0); } if (i && i < n) { if (o.lights) { m.box(u - 0.2, v - 0.2, z - 0.6, u + 0.2, v + 0.2, z - 0.1, cols[i % cols.length], T().glow); if (i % 3 === 0) W.light(u, v, z - 0.3, { r: 3, col: cols[i % cols.length], w: 1, h: 1 }); } else m.tri([u - 0.4, v + 0.4, z], [u + 0.4, v - 0.4, z], [u, v, z - 1.8], cols[i % cols.length], T().cloth); } } },
    // 木凳、木桶、木箱、水井、路牌
    bench(W, u, v, axis = 'u') { const m = W.mesh, z = Z(W, u, v), M = T(), L = 2.2; if (axis === 'u') { m.box(u - L, v - 0.6, z + 2, u + L, v + 0.6, z + 2.6, '#9e744c', M.pplank); m.box(u - L, v + 0.4, z + 2.6, u + L, v + 0.7, z + 5, '#886040', M.pplank); for (const x of [u - L + 0.4, u + L - 0.6]) m.box(x, v - 0.5, z, x + 0.25, v + 0.5, z + 2, '#5e3e2c', 0); } else { m.box(u - 0.6, v - L, z + 2, u + 0.6, v + L, z + 2.6, '#9e744c', M.pplank); m.box(u - 0.7, v - L, z + 2.6, u - 0.4, v + L, z + 5, '#886040', M.pplank); for (const y of [v - L + 0.4, v + L - 0.6]) m.box(u - 0.5, y, z, u + 0.5, y + 0.25, z + 2, '#5e3e2c', 0); } W.claim(u, v, 1.5); },
    barrel(W, u, v, o = {}) { const m = W.mesh, z = Z(W, u, v), M = T(); m.cyl(u, v, z, z + 2.4, 0.75, 0.9, '#886040', M.pplank, 9); m.cyl(u, v, z + 2.4, z + 4.8, 0.9, 0.75, '#886040', M.pplank, 9, true, o.top || '#724e36'); for (const hh of [0.5, 2.3, 4.2]) m.cyl(u, v, z + hh, z + hh + 0.35, hh === 2.3 ? 0.93 : 0.8, hh === 2.3 ? 0.93 : 0.8, '#3c3846', M.metal, 9, false); if (o.water) m.cyl(u, v, z + 4.6, z + 4.65, 0.6, 0.6, '#5ea8bc', T().pwater, 8); W.claim(u, v, 0.8); },
    crate(W, u, v, s = 1) { const m = W.mesh, z = Z(W, u, v), M = T(), a = 0.9 * s; m.box(u - a, v - a, z, u + a, v + a, z + 4.4 * s, '#b4885a', M.pplank); m.box(u - a - 0.05, v - a - 0.05, z + 4.4 * s - 0.4, u + a + 0.05, v + a + 0.05, z + 4.4 * s, '#886040', 0); m.box(u - a - 0.05, v - a - 0.05, z, u + a + 0.05, v + a + 0.05, z + 0.4, '#886040', 0); W.claim(u, v, 0.8); },
    well(W, u, v) { const m = W.mesh, z = Z(W, u, v), M = T(); m.cyl(u, v, z, z + 4, 2, 2, '#8a8076', M.pstone, 12, true, '#5e5650'); m.cyl(u, v, z + 3.9, z + 4, 1.5, 1.5, '#215272', M.pwater, 10); m.box(u - 1.9, v - 0.2, z + 4, u - 1.6, v + 0.2, z + 12, '#5e3e2c', M.pplank); m.box(u + 1.6, v - 0.2, z + 4, u + 1.9, v + 0.2, z + 12, '#5e3e2c', M.pplank); m.gable(u - 2.4, v - 1.6, u + 2.4, v + 1.6, z + 12, 3, 'u', '#90363a', M.proof, 0.3); m.box(u - 0.2, v - 0.2, z + 6, u + 0.2, v + 0.2, z + 8, '#886040', 0); W.claim(u, v, 2.2); },
    sign(W, u, v, o = {}) { const m = W.mesh, z = Z(W, u, v), M = T(); m.box(u - 0.2, v - 0.2, z, u + 0.2, v + 0.2, z + 8, '#5e3e2c', M.pplank); m.box(u - 1.8, v - 0.1, z + 5, u + 1.8, v + 0.25, z + 7.6, o.col || '#b4885a', M.pplank); if (o.arrow) m.box(u + 1.8, v - 0.1, z + 5.5, u + 2.4, v + 0.25, z + 7.1, o.col || '#b4885a', M.pplank); W.claim(u, v, 0.6); },
    campfire(W, u, v) { const m = W.mesh, z = Z(W, u, v), M = T(); for (let i = 0; i < 8; i++) { const a = i * 0.785; P.rock(W, u + Math.cos(a) * 1.4, v + Math.sin(a) * 1.4, 0.32, { moss: false, col: '#74707e' }); } for (let i = 0; i < 3; i++) { const a = i * 2.1; m.quad([u + Math.cos(a) * 1.1, v + Math.sin(a) * 1.1, z + 0.3], [u + Math.cos(a) * 1.1 + 0.3, v + Math.sin(a) * 1.1, z + 0.3], [u + 0.15, v, z + 3], [u, v, z + 3], '#5e3e2c', 0); } m.box(u - 0.6, v - 0.6, z, u + 0.6, v + 0.6, z + 0.5, '#e49a42', M.glow); W.fires.push([u, v, z + 1]); W.light(u, v, z + 1.5, { r: 12, col: '#ffa050', always: false }); W.claim(u, v, 1.6); },
    // 一条踩出来的小路 / 石板路（只改地面颜色）
    path(W,pts,w=2.2,o={}) {
      const m=W.mesh,M=T(),chalk=o.col||'#b39166';
      const tone=(a,b)=>PP.DIO.NZ(a/3,b/4,2);
      W.paint(['l',pts,w,1.2],typeof chalk==='function'?chalk:(u,v)=>sh(chalk,.86+tone(u,v)*.24),o.mat??M.pdirt);
      const stone=o.stones||W.scene==='farm'||W.scene==='meadow';
      // 路面从门槛延伸出来。中间是反复踩平的石板，边缘让杂草重新长回去。
      for(let i=1;i<pts.length;i++){
        const [a,b]=pts[i-1],[c,d]=pts[i],length=Math.hypot(c-a,d-b);
        const count=Math.max(1,Math.round(length/1.88)),wedge=Math.atan2(d-b,c-a);
        for(let j=0;j<count;j++){
          const id=31*i+5*j+a,t=(j+.5)/count,x=a+(c-a)*t,y=b+(d-b)*t;
          for(let side of [-1,0,1]){
            const shift=(side*(w*.39+.27)+(R(id+side)-.5)*.59);
            const u=x-Math.sin(wedge)*shift,v=y+Math.cos(wedge)*shift,z=W.H(u,v);
            const h=W.i(Math.floor(u),Math.floor(v));
            if(u<.68||v<.68||u>47.32||v>47.32||!Number.isNaN(W.water[h]))continue;
            if(side&&R(id-side)>.45&&!W.snowy){
              const gr=W.season==='autumn'?'#98834a':W.season==='spring'?'#79994f':'#638451';
              for(let k=-1;k<2;k++)m.tri([u-.13,v+.13,z],[u+.13,v-.13,z],[u+k*.35,v-k*.33,z+1.21+R(k+id)],k?gr:sh(gr,1.2),M.pleaf);
              continue;
            }
            const radius=side?.19+.22*R(id):.63+.19*R(id+1);
            if(!side&&!stone)continue;
            if(Math.abs(W.H(u-radius,v)-z)>.45||Math.abs(W.H(u+radius,v)-z)>.45||Math.abs(W.H(u,v-radius)-z)>.45||Math.abs(W.H(u,v+radius)-z)>.45)continue;
            const col=W.snowy?'#bac8d4':sh('#bdab89',.82+.24*R(id+v));
            m.cyl(u,v,z,z+.23,radius*1.1,radius,'#866f58',0,6,true,col);
          }
        }
      }
    },
    // 小溪：沿折线挖一条水沟
    stream(W, pts, w = 2.6, o = {}) { W.shape(['l', pts, w, 0.8], (u, v, i) => { if (W.lock[i]) return; W.water[i] = o.z != null ? o.z : -0.9; W.h[i] = -2.6; W.top[i] = '#6a7a6a'; W.tm[i] = T().pdirt; W.side[i] = '#6a5a48'; W.sm[i] = T().pdirt; }); },
    // 木桥：横跨 (u0,v0)→(u1,v1)，带栏杆
    bridge(W, u0, v0, u1, v1, o = {}) { const m = W.mesh, M = T(), z = o.z != null ? o.z : 0.4, w = o.w || 1.8, len = Math.hypot(u1 - u0, v1 - v0), n = Math.max(2, Math.round(len / 0.8)), du = (u1 - u0) / len, dv = (v1 - v0) / len, pu = -dv * w, pv = du * w; for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 0.85) / n, a = [u0 + (u1 - u0) * t0, v0 + (v1 - v0) * t0], b = [u0 + (u1 - u0) * t1, v0 + (v1 - v0) * t1], arc = Math.sin(((t0 + t1) / 2) * Math.PI) * (o.arch || 1.2); m.quad([a[0] - pu, a[1] - pv, z + arc], [b[0] - pu, b[1] - pv, z + arc], [b[0] + pu, b[1] + pv, z + arc], [a[0] + pu, a[1] + pv, z + arc], i % 2 ? '#b4885a' : '#9e744c', M.pplank); m.quad([a[0] + pu, a[1] + pv, z + arc - 0.6], [b[0] + pu, b[1] + pv, z + arc - 0.6], [b[0] + pu, b[1] + pv, z + arc], [a[0] + pu, a[1] + pv, z + arc], '#724e36', 0); }
      if (o.rail !== false) for (const sgn of [-1, 1]) for (let i = 0; i <= 3; i++) { const t = i / 3, u = u0 + (u1 - u0) * t + pu * sgn, v = v0 + (v1 - v0) * t + pv * sgn, arc = Math.sin(t * Math.PI) * (o.arch || 1.2); m.box(u - 0.15, v - 0.15, z + arc, u + 0.15, v + 0.15, z + arc + 3.4, '#724e36', 0); if (i < 3) { const t2 = (i + 1) / 3, u2 = u0 + (u1 - u0) * t2 + pu * sgn, v2 = v0 + (v1 - v0) * t2 + pv * sgn, arc2 = Math.sin(t2 * Math.PI) * (o.arch || 1.2); m.quad([u, v, z + arc + 3], [u2, v2, z + arc2 + 3], [u2, v2, z + arc2 + 3.5], [u, v, z + arc + 3.5], '#886040', M.pplank); } } },
    // 石阶：从 (u,v) 往 dir 方向下去，n 级
    steps(W, u0, v0, u1, v1, z0, z1, o = {}) { // 从 (u0,v0,z0) 走到 (u1,v1,z1) 的一段石阶，宽 w
      const m = W.mesh, M = T(), n = o.n || Math.max(2, Math.round(Math.abs(z1 - z0) / 1.25)), len = Math.hypot(u1 - u0, v1 - v0) || 1, du = (u1 - u0) / len, dv = (v1 - v0) / len, w = o.w || 1.6, pu = -dv * w, pv = du * w;
      for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, a = [u0 + (u1 - u0) * t0, v0 + (v1 - v0) * t0], b = [u0 + (u1 - u0) * t1, v0 + (v1 - v0) * t1], zz = z0 + (z1 - z0) * (z1 > z0 ? t1 : t0), lo = Math.min(z0, z1) - 0.5;
        const us = [a[0] - pu, a[0] + pu, b[0] - pu, b[0] + pu], vs = [a[1] - pv, a[1] + pv, b[1] - pv, b[1] + pv]; m.box(Math.min(...us), Math.min(...vs), lo, Math.max(...us), Math.max(...vs), zz, o.col || (i % 2 ? '#a0968a' : '#b8ae9e'), M.pstone); } },
    // 迎风的墙留出挑檐，背风的山墙同时收住横梁与藤蔓。叶片沿墙生长，不侵入门洞。
    ivy(W,u,v,z,len,seed,side=1,flower=false) {
      const m=W.mesh,M=T(),rand=PP.DIO.rng(Math.round(seed*71));
      const alt=W.season==='autumn',colors=alt?['#80443d','#ad6136','#ddb44a']:['#26554a','#427445','#8caa4a'];
      let x=u;
      for(let j=0;j<len;j++){
        const y=z-j*.89,dx=side*(.19+rand()*.64);
        m.stem([x,v,y+.1],[x+dx,v+.05,y-.86],.1,.07,'#58633a',M.bark,4);
        x+=dx*.47;
        for(let i=0;i<2;i++){
          if(W.snowy&&j%3)continue;
          m.leaf([x+side*(i-.5)*.82,v+.14,y-i*.57],i?-.45:.62,.9,1.04+rand()*.26,W.snowy?'#d4e4eb':colors[(i+j)%3],0);
        }
        if(flower&&!W.snowy&&!alt&&j%3===0)m.disc(x,v+.27,y-.44,.26,'v',j%2?'#f8cad1':'#ffe690',0,5);
      }
    },
    // 面向镜头的坡面逐排铺叠鱼鳞瓦。上沿留暗缝，滴水处留一线陶胎，避免屋顶像一整块斜板。
    tiledRoof(W,u0,v0,u1,v1,top,rise,axis,hue,overhang,wall,material) {
      const m=W.mesh,M=T(),alongU=axis==='u',s=W.snowy;
      m.gable(u0,v0,u1,v1,top,rise,axis,s?'#e3edf2':hue,s?M.psnow:M.proof,overhang,wall,material);
      const a=(alongU?u0:v0)-overhang,b=(alongU?u1:v1)+overhang;
      const center=alongU?(v1+v0)/2:(u1+u0)/2,r=(alongU?v1:u1)-center;
      const proj=(t,x,z=0)=>{
        const p=center+t*(r+overhang),h=top+rise-t*rise*(1+overhang/r)+z;
        return alongU?[x,p,h]:[p,x,h];
      };
      // 瓦沟在屋檐下方，山墙的木包边会遮住侧面第一排瓦的薄边。
      m.stem(proj(1,a),proj(1,b),.22,.22,'#503438',M.pplank,5);
      m.stem(proj(0,b),proj(1,b),.2,.22,'#704541',M.pplank,5);
      if(s){
        for(let j=a+.45;j<b-.1;j+=.79){
          const h=R(j+top);
          if(h>.6)m.stem(proj(1,j),proj(1,j,-.6-3.2*(h-.6)),.15,.02,'#cedee2',M.pice,4);
        }
        return;
      }
      const rows=Math.max(2,Math.round((rise+overhang*rise/r)/2.5)),count=Math.max(3,Math.round((b-a)/1.42));
      const step=(b-a)/count;
      for(let i=0;i<rows;i++)for(let j=0;j<count+i%2;j++){
        const x=a+(j-.5*(i%2))*step,lo=Math.max(a,x+.018),hi=Math.min(b,x+step-.018);
        const t=(i+.06)/rows,e=(i+.89)/rows,f=(i+1.055)/rows,h=R(i*7+j+top);
        const c=PP.DIO.shade(hue,.9+h*.17),tip=proj(f,(lo+hi)*.5,.245);
        m.quad(proj(t,lo,.09),proj(t,hi,.09),proj(e,hi,.21),proj(e,lo,.21),c,0);
        m.tri(proj(e,lo,.207),proj(e,hi,.207),tip,PP.DIO.shade(c,1.09),0);
        m.tri(proj(e,hi,.20),proj(e,hi,-.15),tip,PP.DIO.shade(c,.69),0);
        m.tri(proj(e,lo,.20),proj(e,lo,-.15),tip,PP.DIO.shade(c,.69),0);
        if(i===0&&h<.3)m.stem(proj(0,lo,.71),proj(0,hi,.71),.19,.18,'#826454',M.pbrick,5);
      }
    },
    // 十字撑和出挑斜撑。柱间比例随屋主和用途变化，额外横梁避开窗洞。
    timber(W,u0,v0,u1,v1,z,h,rh,axis,trim) {
      const m=W.mesh,M=T(),cap=z+h,cx=(u0+u1)*.5,cy=(v0+v1)*.5;
      const face=axis==='u'?'u':'v',w=face==='u'?u1:v1;
      const edge=face==='u'?v1:u1,mid=face==='u'?cy:cx;
      const line=(a,b,y0,y1,r=.18)=>{
        const p=(g,y)=>face==='u'?[w+.25,g,y]:[g,w+.25,y];
        m.stem(p(a,y0),p(b,y1),r,r,trim,M.pplank,4);
      };
      const span=edge-mid;
      line(mid-span,mid+span,cap-.19,cap-.19,.29);
      line(mid,mid,cap,cap+rh-.12,.23);
      for(const side of [-1,1]){
        line(mid+side*span,mid,cap,cap+rh,.23);
        line(mid+side*span*.59,mid+side*span*.18,cap,cap+rh*.63);
        line(mid+side*(span-.28),mid+side*span*.55,cap-4,cap-.55,.23);
      }
      m.box(u0-.27,v1+.02,z+1.38,u1+.31,v1+.2,z+2.06,trim,M.pplank);
      m.box(u1+.02,v0-.27,z+1.38,u1+.18,v1+.3,z+2.06,trim,M.pplank);
      for(let u=u0;u<=u1;u+=2.4)m.box(u-.16,v1-.15,cap-1.1,u+.16,v1+.68,cap-.36,trim,M.pplank);
    },
    // 砌石脚、灰泥山墙与坡瓦。低檐畜栏和海岬灯屋使用不同的门高、坡度和山墙方向。
    cabin(W,u0,v0,u1,v1,o={}) {
      const m=W.mesh,M=T(),z=Math.max(Z(W,u0,v0),Z(W,u1,v1)),h=o.h||13,rh=o.rh||8;
      const wall=o.wall||'#f3d49b',roof=o.roof||'#9d4946',trim=o.trim||'#58392d',dm=o.door??(u0+u1)/2;
      const axis=o.axis||(u1-u0>=v1-v0?'u':'v'),gable=o.gableWall||'#f1deb5',top=z+h;
      m.box(u0-.37,v0-.35,z-1,u1+.38,v1+.4,z+1.41,'#988877',M.pstone);
      m.box(u0,v0,z+1.33,u1,v1,top,wall,o.wallMat??M.plaster);
      for(const a of [u0,u1])for(const b of [v0,v1])m.box(a-.24,b-.24,z+1.3,a+.24,b+.24,top,trim,M.pplank);
      m.box(u0-.2,v0-.18,top-.56,u1+.21,v1+.22,top+.1,trim,M.pplank);
      P.tiledRoof(W,u0,v0,u1,v1,top,rh,axis,roof,.72,gable,M.plaster);
      P.timber(W,u0,v0,u1,v1,z,h,rh,axis,trim);
      const r=o.wide?1.65:1.07,head=z+Math.min(h-2.1,7.2);
      m.box(dm-r-.26,v1,z+1.41,dm+r+.26,v1+.27,head,trim,M.pplank);
      m.disc(dm,v1+.27,head,r+.23,'v',trim,M.pplank,11);
      const door=o.doorCol||'#7e493a';
      m.disc(dm,v1+.34,head,r,'v',door,M.pplank,11);
      m.box(dm-r,v1+.25,z+1.42,dm+r,v1+.36,head,door,M.pplank);
      m.box(dm-r-.6,v1+.1,z,dm+r+.6,v1+1.6,z+1.4,'#a0968a',M.pstone);
      m.box(dm-r-.35,v1+1.6,z,dm+r+.35,v1+2.12,z+.69,'#978870',M.pstone);
      m.box(dm-.05,v1+.37,z+1.41,dm+.05,v1+.45,head+.7,'#422c27');
      for(const i of [2.72,5.32])m.box(dm-r,v1+.34,z+i,dm+r,v1+.45,z+i+.34,'#4a3433');
      m.disc(dm+.45,v1+.48,z+4.22,.18,'v','#efba5d',M.metal,6);
      const wins=o.wins||[[u0+1.14,u0+2.26],[u1-2.26,u1-1.14]];
      for(const [a,b] of wins)if(b<dm-r-.22||a>dm+r+.22)m.win('v',a,b,z+4.8,head+1.1,v1,{frame:trim,shut:o.shut,box:o.flowers===false||W.snowy?null:'#dd7178'});
      const cv=(v0+v1)/2,wv=o.winsU||[[cv-.87,cv+.87]];
      for(const [a,b] of wv)m.win('u',a,b,z+4.6,head+1.3,u1,{frame:trim,shut:o.shut});
      const lamp=o.wide?dm-r-.62:dm-.36;
      if(o.wide){
        m.box(lamp-.13,v1,z+9.6,lamp+.13,v1+1,z+10.2,trim);
        P.lantern(W,lamp,v1+.66,z+7.8);
      }
      else m.disc(dm,v1+.42,head+.48,.37,'v','#f9dda2',M.glass,9);
      W.light(lamp,v1+.63,head+.68,{r:7});
      if(o.chimney!==false){
        const [chu,chv]=o.chimney||[u0+(u1-u0)*.25,v0+(v1-v0)*.3];
        m.box(chu-.72,chv-.72,top,chu+.72,chv+.72,top+rh+2.7,'#9d6b53',M.pbrick);
        m.box(chu-.94,chv-.94,top+rh+2.7,chu+.94,chv+.94,top+rh+3.6,'#58474a',M.pstone);
        W.smokes.push([chu,chv,top+rh+3.86]);
      }
      if(o.garden!==false)P.ivy(W,u0+.25,v1+.5,top-1,Math.min(6,h-4),u0+v1,1,true);
      for(let v=Math.floor(v0)-1;v<=Math.ceil(v1)+1;v++)for(let u=Math.floor(u0)-1;u<=Math.ceil(u1)+1;u++)if(W.ok(u,v))W.busy[W.i(u,v)]=1;
      return {du:dm,dv:v1+1.5,box:[[u0,v0,z],[u1,v1,top+rh]]};
    },
  };

  // ---------- 动物的家 ----------
  // 每个函数返回 {du, dv（门口）, box（点它的范围）, lamp?}
  const SMALL = { rabbit: 1, hamster: 1, marmot: 1, fennec: 1, meerkat: 1, arctichare: 1, arcticfox: 1, porcupine: 1, hedgehog: 1, chick: 1, frog: 1, crab: 1, gardeneel: 1, duck: 1, bat: 1 };
  const sz = (o) => (SMALL[o.species] ? 0.8 : o.big ? 1.35 : 1);
  // 圆木门（像霍比特人的家）：门框、竖木板、小圆窗、把手、门边一盏小灯
  function roundDoor(W, u, v, z, r, face, o = {}) {
    const m = W.mesh, M = T(), c = o.col || '#a8603a';
    if (face === 'v') { m.disc(u, v + 0.05, z + r * 2.45, r + 0.35, 'v', '#5e5650', M.prock, 14); m.disc(u, v + 0.15, z + r * 2.45, r, 'v', c, M.pplank, 14); for (let i = -2; i <= 2; i++) m.box(u + i * r * 0.36 - 0.05, v + 0.17, z + 0.2, u + i * r * 0.36 + 0.05, v + 0.22, z + r * 2.45 * 1.8, sh(c, 0.75), 0); m.disc(u, v + 0.2, z + r * 2.45 * 1.35, r * 0.3, 'v', '#f8d872', M.glow, 8); m.box(u + r * 0.55, v + 0.2, z + r * 2.45 * 0.9, u + r * 0.7, v + 0.35, z + r * 2.45 * 1.0, '#f0bc56', 0); }
    else { m.disc(u + 0.05, v, z + r * 2.45, r + 0.35, 'u', '#5e5650', M.prock, 14); m.disc(u + 0.15, v, z + r * 2.45, r, 'u', c, M.pplank, 14); for (let i = -2; i <= 2; i++) m.box(u + 0.17, v + i * r * 0.36 - 0.05, z + 0.2, u + 0.22, v + i * r * 0.36 + 0.05, z + r * 2.45 * 1.8, sh(c, 0.75), 0); m.disc(u + 0.2, v, z + r * 2.45 * 1.35, r * 0.3, 'u', '#f8d872', M.glow, 8); }
    W.light(u + (face === 'u' ? 0.3 : 0), v + (face === 'v' ? 0.3 : 0), z + r * 2.45 * 1.35, { r: 4, col: '#ffd27a', w: 1, h: 1 });
  }
  // 土丘：一个长草的小山包
  function mound(W, u, v, r, hgt, o = {}) { const m = W.mesh, M = T(), z = Z(W, u, v), top = W.snowy ? '#eef2f8' : o.col || '#6aa848'; m.blob(u, v, z - 1, r, hgt, top, W.snowy ? M.psnow : M.pgrass, u + v, 5, 12); if (!W.snowy && o.flowers !== false) P.flowers(W, u - r * 0.3, v - r * 0.4, 4, { spread: r }); W.claim(u, v, r * 0.9); return z; }
  // ---------- 门：每个家都有一扇真正的门（不再是黑洞洞的洞口） ----------
  const DOORCOL = { hedgehog: '#8a5a3a', rabbit: '#f08a3a', hamster: '#d8803a', fox: '#c8402e', marmot: '#6a8a4a', porcupine: '#5a6a8a', arctichare: '#5ea8bc', arcticfox: '#4a8ac8', fennec: '#d8a050', meerkat: '#c8803a', dragon: '#7a3a5a', brownbear: '#6a4a30', snowleopard: '#8a9ab0', polarbear: '#5ea8bc', bat: '#4a3a5a', tiger: '#c86a2a', lion: '#b88a3a', zebra: '#3a3a3a', antelope: '#a8784a', hippo: '#7a8a9a', dog: '#7a4a2e', frog: '#5aa64e', capybara: '#8a6a3a', duck: '#5ea8bc', chick: '#a8603a', crab: '#e07050', seal: '#5a7a9a', penguin: '#5ea8bc' };
  const dcol = (o) => (o && (o.door || DOORCOL[o.species])) || '#a8603a';
  const shd = (hex, k) => { const n = parseInt(hex.slice(1), 16), r = Math.round(((n >> 16) & 255) * k), g = Math.round(((n >> 8) & 255) * k), b = Math.round((n & 255) * k); return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1); };
  // 圆顶木门：门框、竖木板、门把手、门上的小圆窗（参数和原来的洞口一样：中心 + 半径）
  function holeDoor(m, u, v, zc, r, o) {
    const M = T(), c = dcol(o);
    m.disc(u, v + 0.02, zc, r + 0.3, 'v', '#5e4a3a', M.pplank, 14); m.disc(u, v + 0.12, zc, r, 'v', c, M.pplank, 14);
    for (let i = -2; i <= 2; i++) { const x = i * r * 0.36, hh = r * 2.45 * Math.sqrt(Math.max(0, 1 - (x / r) ** 2)) * 0.92; m.box(u + x - 0.05, v + 0.14, zc - hh, u + x + 0.05, v + 0.2, zc + hh, shd(c, 0.72), 0); }
    m.disc(u, v + 0.2, zc + r * 1.25, r * 0.28, 'v', '#f8d872', M.glow, 8);
    m.box(u + r * 0.5, v + 0.18, zc - r * 0.3, u + r * 0.68, v + 0.34, zc - r * 0.05, '#f0bc56', 0);
  }
  // 住同一种“土洞”的动物，门口各有各的东西
  function burrowDeco(W, sp, u, v, z, r) {
    const m = W.mesh, M = T(), dv = v + r * 0.9;
    if (sp === 'hedgehog') { const lc = ['#d8702a', '#e0a040', '#c85a2a', '#b8a040']; for (let i = 0; i < 18; i++) { const a = i * 2.39, rr = 0.6 + (i % 5) * 0.25; m.box(u - r * 0.9 + Math.cos(a) * rr - 0.25, dv + 0.6 + Math.sin(a) * rr * 0.5 - 0.2, z + 0.02 + (i % 3) * 0.08, u - r * 0.9 + Math.cos(a) * rr + 0.25, dv + 0.6 + Math.sin(a) * rr * 0.5 + 0.2, z + 0.12 + (i % 3) * 0.08, lc[i % 4], 0); } for (const [a, b] of [[0.4, 0.2], [-0.5, 0.6]]) m.ball(u + r * 0.6 + a, dv + 0.6 + b, z + 0.45, 0.45, 0.45, '#e0402a', 0, 4, 6); }
    else if (sp === 'rabbit' || sp === 'arctichare') { for (let i = 0; i < 4; i++) { const a = u - r * 0.9 + i * 0.8, b = dv + 1.2; m.box(a - 0.25, b - 0.25, z, a + 0.25, b + 0.25, z + 0.3, '#6a4a34', 0); m.cyl(a, b, z + 0.3, z + 1.3, 0.12, 0.3, '#5aa64e', M.pleaf, 5); } m.box(u + r * 0.7, dv + 0.5, z, u + r * 0.7 + 0.15, dv + 0.65, z + 3.4, '#6a4a34', 0); m.box(u + r * 0.7 - 0.9, dv + 0.55, z + 2.4, u + r * 0.7 + 0.7, dv + 0.7, z + 3.4, '#f08a3a', T().pplank); }
    else if (sp === 'hamster') { m.cyl(u + r * 0.75, dv + 0.6, z, z + 1.6, 0.8, 0.65, '#e8d0a0', M.cloth, 8); m.cyl(u + r * 0.75, dv + 0.6, z + 1.6, z + 1.9, 0.45, 0.3, '#c8a06a', M.cloth, 8); for (let i = 0; i < 6; i++) m.box(u - r * 0.6 + i * 0.3, dv + 1 + (i % 2) * 0.3, z, u - r * 0.6 + i * 0.3 + 0.18, dv + 1.1 + (i % 2) * 0.3, z + 0.1, '#3a3428', 0); }
    else if (sp === 'fox') { P.lantern(W, u - r * 0.75, dv + 0.4, z + 5.5); m.box(u - r * 0.75 - 0.1, dv + 0.3, z, u - r * 0.75 + 0.1, dv + 0.5, z + 5.6, '#4c3024', 0); for (let i = 0; i < 3; i++) m.box(u + r * 0.4 + i * 0.5, dv + 0.8, z, u + r * 0.4 + i * 0.5 + 0.3, dv + 1.6, z + 0.25, '#e8e0d0', 0); }
    else if (sp === 'marmot') { P.rock(W, u + r * 0.9, dv + 0.4, 0.9, {}); }
    else if (sp === 'porcupine') { for (let i = 0; i < 5; i++) m.ball(u - r * 0.7 + i * 0.5, dv + 0.9, z + 0.4, 0.3, 0.45, '#8a5a3a', 0, 4, 6); }
  }
  const HOME = {
    burrow(W, u, v, o) { const s = sz(o), r = 4.2 * s, z = mound(W, u, v, r, 9 * s, o); roundDoor(W, u, v + r * 0.82, z, 1.5 * s, 'v', { col: dcol(o) }); burrowDeco(W, o.species, u, v, z, r); P.tufts(W, u + r * 0.8, v + r * 0.5, 3); const lu = u + r * 0.7, lv = v + r; P.lantern(W, lu, lv, z + 5); W.mesh.box(lu - 0.1, lv - 0.1, z, lu + 0.1, lv + 0.1, z + 5.2, '#4c3024', 0); return { du: u, dv: v + r + 0.8, box: [[u - r, v - r, z], [u + r, v + r, z + 10 * s]] }; },
    snowburrow(W, u, v, o) { return HOME.burrow(W, u, v, Object.assign({ door: '#5ea8bc' }, o)); },
    sandburrow(W, u, v, o) { const m = W.mesh, M = T(), s = sz(o), z = Z(W, u, v); m.blob(u, v, z - 0.8, 3.6 * s, 5 * s, '#dab682', M.psand, u, 4, 10); holeDoor(m, u, v + 3.2 * s, z + 2.3 * s, 1.3 * s, o); P.rock(W, u + 3 * s, v + 1, 0.6, { moss: false, col: '#c89e6c' }); return { du: u, dv: v + 4, box: [[u - 3.6, v - 3.6, z], [u + 3.6, v + 3.6, z + 6]] }; },
    cave(W, u, v, o) { // 崖壁上的大洞口：先垒一座小石山，再挖一个黑洞
      const m = W.mesh, M = T(), s = (o.big || o.species === 'dragon' || o.species === 'brownbear' || o.species === 'polarbear') ? 1.3 : 1, z = Z(W, u, v), r = 6 * s;
      const cold=W.snowy||o.species==='snowleopard',cave=W.scene==='cave';
      const cs=cold?['#67788d','#8092a4','#9cb6c4']:cave?['#4d455f','#514e6d','#786581']:['#786b60','#8e7965','#948677'];
      for(let i=0;i<7;i++){
        const a=-.6+i*.71,dx=Math.cos(a)*r*.53,dy=Math.sin(a)*r*.46;
        const R=(i%2?.49:.57)*r,b=z+(i%3)*s*1.1;
        m.ball(u+dx,v+dy-1,b,R,(10+(i%4))*s,cs[i%3],0,4,7,.24,13+i);
      }
      m.blob(u-1,v-.9,z+10*s,r*.75,6*s,cs[1],0,u,4,9);
      for(let i=0;i<6;i++) {
        const x=u+Math.sin(i*3.7)*r*.41,y=v+Math.cos(i*3.7)*r*.43-1.5;
        m.blob(x,y,z+(12+(i%3))*s,r*(.32+.05*(i%4)),s*2.8,cold?'#e5f3fd':cave?'#6c6082':i%2?'#6fa445':'#4f8a48',cold?M.psnow:cave?0:M.pleaf,13+i,3,6);
      }
      if(cave)for(let i=0;i<3;i++)P.crystal(W,u+3+i,v+2-i,{col:['#99c8ed','#ab73dd','#699fd4'][i],s:.6});
      else if(!cold)m.vine([[u-3,v+1.9,z+13],[u-3.1,v+3.5,z+6]],{seed:u,drop:4,bloom:'#dc728c'});
      holeDoor(m, u, v - 1 + r * 0.86, z + 3 * s, 2.6 * s, o); m.box(u - 2.6 * s, v - 1 + r * 0.86, z, u + 2.6 * s, v + r * 0.86, z + 3 * s, dcol(o), T().pplank);
      P.rock(W, u - 3.6 * s, v + r * 0.7, 0.7, {}); P.rock(W, u + 3.4 * s, v + r * 0.75, 0.55, {}); if (o.species === 'dragon') { P.lantern(W, u + 3 * s, v + r * 0.9, z + 7); for (let i = 0; i < 4; i++) W.mesh.box(u - 1.5 + i, v + r * 0.9, z, u - 1 + i, v + r * 0.9 + 0.5, z + 0.5, '#f0bc56', 0); }
      W.light(u, v + r * 0.8, z + 4, { r: 7, col: '#ffb070' }); return { du: u, dv: v + r, box: [[u - r, v - r, z], [u + r, v + r, z + 18 * s]] };
    },
    icecave(W, u, v, o) { const m = W.mesh, M = T(), z = Z(W, u, v), r = 6.5; m.blob(u, v - 1, z - 1, r, 15, '#cfe6f4', M.pice, u, 4, 9); m.blob(u - 1, v - 2, z + 9, r * 0.7, 7, '#f4f8fc', M.psnow, u, 3, 8); holeDoor(m, u, v - 1 + r * 0.85, z + 3.4, 2.8, o); m.box(u - 2.8, v - 1 + r * 0.85, z, u + 2.8, v + r * 0.85, z + 3.4, dcol(o), T().pplank); return { du: u, dv: v + r, box: [[u - r, v - r, z], [u + r, v + r, z + 16]] }; },
    hollow(W, u, v, o) { const m = W.mesh, M = T(), z = Z(W, u, v); m.cyl(u, v, z, z + 22, 2.6, 2.1, '#5e3e2c', M.pplank, 10); holeDoor(m, u, v + 2.3, z + 13, 1.0, o); m.blob(u, v, z + 26, 4, 7, leafCols(W, 'oak')[0], M.pleaf, u, 4, 8); m.blob(u + 1.5, v + 1, z + 23, 3, 5, leafCols(W, 'oak')[1], M.pleaf, u + 1, 4, 8); W.perches.push([u, v + 2.5, z + 14]); return { du: u, dv: v + 3, box: [[u - 3, v - 3, z], [u + 3, v + 3, z + 28]] }; },
    leafhut(W,u,v,o){
      const m=W.mesh,M=T(),z=Z(W,u,v);
      for(let i=0;i<11;i++){
        const a=i*.571,b=a+.58,start=[u+Math.cos(a)*3.95,v+Math.sin(a)*3.95,z];
        const end=[u+Math.cos(b)*3.95,v+Math.sin(b)*3.95,z];
        const col=W.snowy?i%2?'#e4eef8':'#c5dbed':leafCols(W,'oak')[i%2];
        m.tri(start,end,[u,v,z+14],col,W.snowy?M.psnow:M.pleaf);
        m.stem(start,[u-Math.cos(a)*.72,v-Math.sin(a)*.72,z+15.25],.16,.18,'#705643',M.bark,5);
        if(i%2)m.ball(u+Math.cos(a)*1.98,v+Math.sin(a)*1.98,z+7.95,1.22,2.82,col,W.snowy?M.psnow:M.pleaf,3,6);
      }
      m.tri([u-1.4,v+3.72,z],[u+1.4,v+3.72,z],[u,v+2.84,z+8],'#273331',0);
      if(!W.snowy)P.flowers(W,u+3,v+3,3);
      return {du:u,dv:v+4.3,box:[[u-3.6,v-3.6,z],[u+3.6,v+3.6,z+15]]};
    },
    treehouse(W, u, v, o) { const m = W.mesh, M = T(), z = Z(W, u, v); m.cyl(u, v, z, z + 30, 1.5, 1.1, '#5e3e2c', M.pplank, 8); m.box(u - 3.6, v - 3.6, z + 16, u + 3.6, v + 3.6, z + 17, '#886040', M.pplank); m.box(u - 2.6, v - 2.6, z + 17, u + 2.6, v + 2.6, z + 24, '#b4885a', M.pplank); m.gable(u - 2.6, v - 2.6, u + 2.6, v + 2.6, z + 24, 4.5, 'u', '#6a8a3a', M.pthatch, 0.7); m.box(u - 0.8, v + 2.55, z + 17, u + 0.8, v + 2.7, z + 21.5, '#3a241c', 0); m.win('u', v - 1, v + 1, z + 19.5, z + 22.5, u + 2.6, {}); for (let i = 0; i < 8; i++) m.box(u + 3.2, v + 3.2, z + i * 2, u + 3.6, v + 3.6, z + i * 2 + 0.4, '#886040', 0); m.box(u + 3.15, v + 3.15, z, u + 3.25, v + 3.25, z + 16, '#724e36', 0); m.box(u + 3.55, v + 3.55, z, u + 3.65, v + 3.65, z + 16, '#724e36', 0); m.blob(u, v - 1, z + 32, 5, 9, leafCols(W, 'jungle')[1], M.pleaf, u, 4, 8); W.perches.push([u, v + 3.4, z + 17]); P.lantern(W, u - 3.3, v + 3.3, z + 19); return { du: u + 3.4, dv: v + 4.5, box: [[u - 3.6, v - 3.6, z], [u + 3.6, v + 3.6, z + 30]] }; },
    rockden(W,u,v,o){
      const m=W.mesh,M=T(),z=Z(W,u,v),jungle=W.scene==='jungle';
      const cols=jungle?['#485442','#657063','#8d8d71']:W.scene==='cave'?['#4b405d','#5d5473','#71697f']:['#996648','#b07d58','#cc9c63'];
      for(let i=0;i<6;i++){
        const a=-.4+i*.78,h=8.5+R(i)*4.3;
        m.ball(u+Math.cos(a)*3.6,v-Math.sin(a)*2,z,2.35,h,cols[i%3],0,4,7,.21,u+i,true);
      }
      m.blob(u,v-1.83,z+9.57,4.49,3.85,cols[2],0,u+7,4,7);
      m.blob(u+1,v-1,z+12.4,3.15,2.35,cols[1],0,u,4,7);
      if(jungle){
        m.blob(u-.4,v+.23,z+12.23,3.48,1.48,'#527f3f',M.pleaf,5,3,7);
        for(let i=0;i<5;i++){
          const side=i%2?-1:1;
          m.stem([u+side*.63,v-.82,z+14],[u+side*(3.24+R(i)*1.28),v-1+i*.93,z+.38],.58,.22,'#644a33',M.bark,6);
        }
        for(let i=0;i<10;i++){
          const a=i*2.4;
          m.leaf([u+Math.cos(a)*1.76,v+Math.sin(a)*1.67,z+14],a,.58,2.48,i%2?'#488242':'#649448',0);
        }
        m.vine([[u-2.5,v+1.3,z+13],[u-3.5,v+2.6,z+6]],{seed:u,drop:4,bloom:'#da7a66'});
      }
      m.disc(u,v+3.47,z+3.93,2.4,'v','#332236',0,12);
      m.box(u-2.4,v+3.35,z,u+2.4,v+3.52,z+3.91,'#332236',0);
      for(let i=0;i<7;i++){
        const a=i*.524,x=u+Math.cos(a)*2.96,y=v+3.37+R(i)*.24,h=z+3.9+Math.sin(a)*4.39;
        m.blob(x,y,h,1.14,1.71,cols[(i+1)%3],0,i,3,7);
      }
      for(const a of [-1,1])m.ball(u+3.6*a,v+2.6,z,1.57,6.6,cols[0],0,4,6,.14,u+a,true);
      W.perches.push([u+1,v-1,z+14.5]);
      return {du:u,dv:v+3.6,box:[[u-5,v-3.5,z],[u+5.5,v+2.5,z+16]]};
    },
    grasshut(W, u, v, o) { const m = W.mesh, M = T(), z = Z(W, u, v); m.cyl(u, v, z, z + 6, 3.3, 3.3, '#b4885a', M.pthatch, 10); m.cyl(u, v, z + 6, z + 14, 4, 0.2, '#c8a85a', M.pthatch, 10); m.box(u - 1, v + 3.1, z, u + 1, v + 3.4, z + 5, '#3a241c', 0); return { du: u, dv: v + 4.2, box: [[u - 4, v - 4, z], [u + 4, v + 4, z + 14]] }; },
    mudhut(W, u, v, o) { const m = W.mesh, M = T(), z = Z(W, u, v); m.blob(u, v, z, 4, 8, '#886040', M.pdirt, u, 4, 9); holeDoor(m, u, v + 3.6, z + 2.4, 1.5, o); return { du: u, dv: v + 4.5, box: [[u - 4, v - 4, z], [u + 4, v + 4, z + 9]] }; },
    cottage(W,u,v) {
      const m=W.mesh,z=Z(W,u,v);
      const r=P.cabin(W,u-4.45,v-3.2,u+4.45,v+3.2,{axis:'v',wall:'#f1d9b0',roof:'#af5142',shut:'#346457',h:12,rh:10,door:u+.92,
        chimney:[u-2.14,v-1.55],wins:[[u-2.93,u-1.16]],winsU:[[v-1.94,v-.52],[v+.52,v+1.94]]});
      // 凸出的阁楼窗、门边枯枝花篓、短烟道。
      m.disc(u,v+3.57,z+15.4,1.19,'v','#573b31',0,11);
      m.disc(u,v+3.65,z+15.4,.86,'v','#e8c36e',T().glass,11);
      m.box(u-.12,v+3.68,z+13.37,u+.12,v+3.8,z+17.47,'#754635');
      m.box(u-.85,v+3.68,z+15.1,u+.85,v+3.8,z+15.52,'#754635');
      W.light(u,v+3.8,z+15.4,{r:5});
      m.cyl(u+3.11,v+4.2,z,z+1.73,.53,.86,'#a75c39',T().pbrick,8);
      if(!W.snowy)for(let i=0;i<7;i++)m.leaf([u+3.11+.3*Math.sin(i),v+4.2+.41*Math.cos(i),z+2.23],i*.84,.92,1.27,i%3?'#678338':'#ffb989',0);
      return r;
    },
    kennel(W, u, v, o) { const m = W.mesh, M = T(), z = Z(W, u, v); m.box(u - 2.6, v - 2.2, z, u + 2.6, v + 2.2, z + 6.5, '#b4885a', M.pplank); m.gable(u - 2.6, v - 2.2, u + 2.6, v + 2.2, z + 6.5, 4, 'u', '#90363a', M.proof, 0.5, '#b4885a', M.pplank); holeDoor(m, u, v + 2.25, z + 2.6, 1.3, o); m.box(u - 1.3, v + 2.2, z, u + 1.3, v + 2.3, z + 2.6, dcol(o), T().pplank); m.box(u - 1.2, v + 2.3, z + 7, u + 1.2, v + 2.5, z + 8.4, '#f4e2bc', 0); m.cyl(u + 3.4, v + 2.8, z, z + 0.8, 0.9, 1.0, '#c66252', 0, 8); return { du: u, dv: v + 3.4, box: [[u - 2.6, v - 2.2, z], [u + 2.6, v + 2.2, z + 10]] }; },
    coop(W, u, v, o) { const m = W.mesh, M = T(), z = Z(W, u, v); for (const [a, b] of [[u - 2.5, v - 2], [u + 2.5, v - 2], [u - 2.5, v + 2], [u + 2.5, v + 2]]) m.box(a - 0.2, b - 0.2, z, a + 0.2, b + 0.2, z + 4, '#5e3e2c', 0); m.box(u - 2.8, v - 2.3, z + 4, u + 2.8, v + 2.3, z + 9, '#e8cc9c', M.pplank); m.gable(u - 2.8, v - 2.3, u + 2.8, v + 2.3, z + 9, 3.5, 'u', '#c66252', M.proof, 0.4, '#e8cc9c', M.pplank); m.box(u - 0.9, v + 2.25, z + 4.5, u + 0.9, v + 2.4, z + 7.6, '#3a241c', 0); m.quad([u - 0.7, v + 2.4, z + 4.5], [u + 0.7, v + 2.4, z + 4.5], [u + 0.7, v + 5, z], [u - 0.7, v + 5, z], '#9e744c', M.pplank); for (let i = 0; i < 3; i++) m.box(u - 1.5 + i * 1.2, v + 4, z, u - 1.0 + i * 1.2, v + 4.4, z + 0.3, '#f4e2bc', 0); return { du: u, dv: v + 5, box: [[u - 2.8, v - 2.3, z], [u + 2.8, v + 2.3, z + 12.5]] }; },
    sty(W, u, v, o) { const m = W.mesh, M = T(), z = Z(W, u, v); W.paint(['e', u, v + 1, 4.6, 3.6, 0.3], '#724e36', M.pdirt); m.box(u - 3, v - 3, z, u + 3, v - 1, z + 7, '#b4885a', M.pplank); m.quad([u - 3.4, v - 3.4, z + 8], [u + 3.4, v - 3.4, z + 8], [u + 3.4, v + 0, z + 6], [u - 3.4, v + 0, z + 6], W.snowy?'#f2f7fd':'#b7955a', W.snowy?M.psnow:M.pthatch); P.fence(W, u - 4.5, v + 3.5, u + 4.5, v + 3.5, { h: 4 }); P.fence(W, u - 4.5, v - 3, u - 4.5, v + 3.5, { h: 4 }); return { du: u, dv: v + 4.5, box: [[u - 4.5, v - 3.4, z], [u + 4.5, v + 3.5, z + 8]] }; },
    shed(W, u, v, o) { return P.cabin(W, u - 3.5, v - 2.8, u + 3.5, v + 2.8, { wall: '#c89e6c', wallMat: T().pplank, roof: '#915438', h: 9, rh: 7.2, axis:'v', garden:false, chimney: false, flowers: false, wins: [] }); },
    barn(W,u,v) {
      const m=W.mesh,M=T(),z=Z(W,u,v);
      const r=P.cabin(W,u-5.5,v-4,u+5.5,v+4,{wall:'#e6be84',roof:'#625263',h:14,rh:8,chimney:false,flowers:false,
        trim:'#5b3933',wins:[[u-4.36,u-3.11],[u+3.1,u+4.4]],wide:true,doorCol:'#904332'});
      // 装卸粮草的老虎窗和吊杆。小平台依然留有让伙伴落脚的位置。
      m.box(u-1.52,v+1.9,z+13.2,u+1.52,v+4.47,z+17.3,'#dfc9a5',M.plaster);
      m.gable(u-1.61,v+1.6,u+1.61,v+4.47,z+17.3,4.2,'v',W.snowy?'#eff6fc':'#a65843',W.snowy?M.psnow:M.proof,.34,'#dfc9a5',M.plaster);
      m.win('v',u-.86,u+.86,z+14.29,z+17.67,v+4.47,{frame:'#5e4032',glass:'#ddae74'});
      m.box(u-.15,v+3,z+18.52,u+.15,v+5.96,z+19.13,'#5b3f32');
      m.stem([u,v+5.77,z+18.6],[u,v+5.77,z+13.11],.08,.08,'#785634',M.cloth,4);
      m.disc(u,v+5.88,z+12.91,.35,'v','#c7965c',M.metal,7);
      W.perches.push([u,v,z+23]);return r;
    },
    stonehut(W,u,v,o) {
      const m=W.mesh,M=T(),z=Z(W,u,v),r=o.species==='yak';
      if(r){
        const b=P.cabin(W,u-4.24,v-3,u+4.24,v+3,{wall:'#b59f86',wallMat:M.pstone,roof:'#55617a',h:9.8,rh:7.5,
          wins:[],garden:false,chimney:[u+2.72,v-1.34],doorCol:'#6d4636',flowers:false});
        for(let i=0;i<4;i++)m.stem([u-2.59,v+3.86,z+.78+i*.82],[u-4.1,v+3.86,z+.78+i*.82],.38,.38,'#805639',M.bark,7);
        return b;
      }
      // 高山羊驼的石碉，顺坡收分两次。旋出的矮墙遮住风口。
      m.cyl(u,v,z,z+8,3.61,3.38,'#aa967c',M.pstone,12);
      m.cyl(u,v,z+8,z+12,3.48,3.25,'#f1d9a5',M.plaster,12);
      for(const h of [7.6,11.66])m.cyl(u,v,z+h,z+h+.69,3.59,3.6,'#6b4533',M.pplank,12,false);
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4;m.stem([u+3.43*Math.cos(a),v+3.43*Math.sin(a),z+8],[u+3.26*Math.cos(a),v+3.26*Math.sin(a),z+12],.19,.16,'#6b4533',M.pplank,5);
      }
      for(const [h,rr,r1] of [[12,4.26,2.41],[15,2.78,.3]])m.cyl(u,v,z+h,z+h+3.46,rr,r1,W.snowy?'#e1edf8':'#b56f49',W.snowy?M.psnow:M.pthatch,12);
      m.cyl(u,v,z+18.45,z+20.17,.43,.13,'#985539',M.pbrick,8);
      m.box(u-1.1,v+3.16,z,u+1.1,v+3.6,z+6,'#653c31',M.pplank);m.disc(u,v+3.61,z+6,1.1,'v','#653c31',M.pplank,9);
      m.win('u',v-.67,v+.67,z+3.4,z+5.9,u+3.49,{shut:'#807041'});
      m.box(u+1.6,v+3.31,z,u+3.69,v+4,z+2.1,'#9f8b6f',M.pstone);
      W.light(u+3.74,v+.1,z+5,{r:6});
      return {du:u,dv:v+4.3,box:[[u-4,v-4,z],[u+4,v+4,z+20.2]]};
    },
    duckhouse(W, u, v, o) { const m = W.mesh, M = T(), z = -0.8; for (const [a, b] of [[u - 1.8, v - 1.5], [u + 1.8, v - 1.5], [u - 1.8, v + 1.5], [u + 1.8, v + 1.5]]) m.box(a - 0.15, b - 0.15, -3, a + 0.15, b + 0.15, z + 3, '#5e3e2c', 0); m.box(u - 2.6, v - 2.2, z + 3, u + 2.6, v + 2.2, z + 3.5, '#9e744c', M.pplank); m.box(u - 2, v - 1.7, z + 3.5, u + 2, v + 1.7, z + 7.5, '#f0bc56', M.pplank); m.gable(u - 2, v - 1.7, u + 2, v + 1.7, z + 7.5, 3, 'u', '#5ea8bc', M.proof, 0.4, '#f0bc56', M.pplank); holeDoor(m, u, v + 1.75, z + 5.2, 0.9, o); m.quad([u - 0.6, v + 2.2, z + 3.5], [u + 0.6, v + 2.2, z + 3.5], [u + 0.6, v + 4.5, z], [u - 0.6, v + 4.5, z], '#9e744c', M.pplank); return { du: u, dv: v + 4.5, box: [[u - 2.6, v - 2.2, z], [u + 2.6, v + 2.2, z + 10.5]] }; },
    lilyhut(W, u, v, o) { const m = W.mesh, M = T(), z = -0.7; m.cyl(u, v, z, z + 0.3, 3.4, 3.4, '#579642', M.pleaf, 12); m.cyl(u, v, z + 0.3, z + 5, 1.6, 1.4, '#c66252', 0, 10); m.cyl(u, v, z + 5, z + 7.5, 2.4, 0.2, '#f0a2b8', M.pleaf, 10); holeDoor(m, u, v + 1.45, z + 1.8, 0.7, o); return { du: u, dv: v + 3.5, box: [[u - 3.4, v - 3.4, z], [u + 3.4, v + 3.4, z + 8]] }; },
    reedhut(W, u, v, o) { const m = W.mesh, M = T(), z = Z(W, u, v); m.cyl(u, v, z, z + 9, 4, 1.2, '#b4885a', M.pthatch, 10); holeDoor(m, u, v + 3.4, z + 2.4, 1.4, o); P.tufts(W, u - 4, v + 2, 4, { cols: ['#9e744c', '#b4885a', '#6aa848'], h: 6 }); return { du: u, dv: v + 4.4, box: [[u - 4, v - 4, z], [u + 4, v + 4, z + 10]] }; },
    shellhouse(W, u, v, o) { const m = W.mesh, M = T(), z = Z(W, u, v); for (let i = 0; i < 4; i++) m.cyl(u, v, z + i * 2.2, z + i * 2.2 + 2.4, 3 - i * 0.65, 2.6 - i * 0.65, i % 2 ? '#f2b8a0' : '#f8d4c4', 0, 10); holeDoor(m, u, v + 2.7, z + 1.8, 1.1, o); return { du: u, dv: v + 3.6, box: [[u - 3, v - 3, z], [u + 3, v + 3, z + 10]] }; },
    nestpost(W, u, v, o) { const m = W.mesh, M = T(), z = Z(W, u, v); m.cyl(u, v, z, z + 16, 0.6, 0.5, '#886040', M.pplank, 7); m.cyl(u, v, z + 16, z + 18, 2, 2.3, '#b4885a', M.pthatch, 9); W.perches.push([u, v, z + 18]); return { du: u, dv: v + 2, box: [[u - 2.3, v - 2.3, z], [u + 2.3, v + 2.3, z + 19]] }; },
    lodge(W, u, v, o) { const m = W.mesh, M = T(), z = Z(W, u, v); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; m.quad([u + Math.cos(a) * 4, v + Math.sin(a) * 4, z], [u + Math.cos(a) * 4 + 0.6, v + Math.sin(a) * 4, z], [u + 0.2, v, z + 10], [u, v, z + 10], i % 2 ? '#886040' : '#724e36', M.pplank); } holeDoor(m, u, v + 3, z + 2.4, 1.3, o); return { du: u, dv: v + 4.4, box: [[u - 4, v - 4, z], [u + 4, v + 4, z + 10]] }; },
    sandmound(W, u, v, o) { const m = W.mesh, M = T(), z = Z(W, u, v); m.blob(u, v, z - 1, 4, 5, '#dab682', M.psand, u, 4, 10); holeDoor(m, u, v + 3.6, z + 1.6, 1.1, o); for (let i = 0; i < 3; i++) m.box(u - 2 + i * 1.6, v + 3, z + 0.1, u - 1.5 + i * 1.6, v + 3.5, z + 0.5, '#f8d4c4', 0); return { du: u, dv: v + 4.4, box: [[u - 4, v - 4, z], [u + 4, v + 4, z + 6]] }; },
    eelbed(W, u, v, o) { const m = W.mesh, z = Z(W, u, v); for (let i = 0; i < 7; i++) { const a = u + (R(i) - 0.5) * 6, b = v + (R(i + 9) - 0.5) * 5, h = 3 + R(i + 3) * 4; m.cyl(a, b, z, z + 0.3, 0.6, 0.6, '#5e5650', 0, 6); m.cyl(a, b, z, z + h, 0.22, 0.2, i % 2 ? '#f4f8fc' : '#e49a42', 0, 5); m.box(a - 0.12, b + 0.12, z + h - 0.6, a + 0.12, b + 0.25, z + h - 0.3, dcol(o), T().pplank); } return { du: u, dv: v + 3.5, box: [[u - 3.5, v - 3, z], [u + 3.5, v + 3, z + 8]] }; },
    reef(W,u,v,o) {
      const m=W.mesh,M=T(),z=Z(W,u,v);
      // 礁洞的两片岩帽前后错开，海扇长在向阳面。入口留给巡游的小鲨鱼。
      for(let i=0;i<7;i++){
        const a=i*.83;
        m.blob(u+Math.cos(a)*4.3,v+Math.sin(a)*2-1,z,2.5+(i%2)*.6,6+(i%4),
          i%2?'#6f7287':'#798a93',M.flat,i+9,4,7);
      }
      m.blob(u-.4,v,z+6,4.4,3.8,'#8c9ea3',M.flat,13,3,9);
      m.blob(u+2,v-1,z+7.4,3.1,3.4,'#a5b2ad',M.flat,7,3,8);
      // 水下是有阴影的岩洞，不安木门。
      m.disc(u,v+2.6,z+2.4,2.2,'v','#1e455d',0,12);
      m.disc(u+.15,v+2.68,z+2.4,1.8,'v','#172f49',0,12);
      P.fan(W,u-4,v-.5,{col:'#f58b79'});
      P.anemone(W,u+4,v+3,'#ffbc65');
      return {du:u,dv:v+3.3,box:[[u-6,v-4,z],[u+6,v+4,z+12]]};
    },
    jar(W,u,v,o){
      const m=W.mesh,z=Z(W,u,v);
      // 章鱼的陶罐有卷唇、釉色饰线与深色罐口，边上摆着它清晨收来的贝壳。
      m.cyl(u,v,z-.3,z+4,2.3,3.3,'#c1764b',0,12);
      m.cyl(u,v,z+4,z+8.5,3.3,1.7,'#d58a4f',0,12);
      m.cyl(u,v,z+8.4,z+10,1.8,2.2,'#ac5547',0,12);
      m.cyl(u,v,z+9.8,z+10.8,2.4,2.3,'#ffbf7a',0,12);
      m.cyl(u,v,z+10.8,z+10.91,1.67,1.67,'#331f37',0,12);
      for(const [h,r] of [[2.2,2.99],[4,3.35],[6.6,2.54]])m.cyl(u,v,z+h,z+h+.4,r,r-.07,'#ffca82',0,12,false);
      for(let i=0;i<5;i++)P.shell(W,u-3+i*.74,v+3.4+(i%2)*.7,i%2?'#f9c0b7':'#ffe4c0');
      return {du:u,dv:v+3.7,box:[[u-3.5,v-3.5,z],[u+3.5,v+3.5,z+11]]};
    },
    pebbleNest(W,u,v,o){
      const m=W.mesh,z=Z(W,u,v);
      m.cyl(u,v,z,z+.84,4.13,3.84,'#64788c',0,14);
      m.cyl(u,v,z+.84,z+1.26,3.47,3.21,'#917e72',0,14);
      m.cyl(u,v,z+1.26,z+1.37,2.33,2.33,'#4a4144',0,14);
      for(let i=0;i<24;i++){
        const a=i*.262,r=i%2?3.26:3.93;
        m.blob(u+Math.sin(a)*r,v+Math.cos(a)*r,z+.9+R(i)*.42,.86,1.09+R(i+4)*.95,['#899aac','#667d94','#a4b2c0','#c2d4df'][i%4],0,i,3,6);
      }
      for(const i of [-1,1])m.ball(u+i*.94,v+.28*i,z+2.32,.93,1.91,'#fcf1cb',0,4,7);
      return {du:u,dv:v+4.3,box:[[u-4,v-4,z],[u+4,v+4,z+5]]};
    },
    igloo(W, u, v, o) { const m = W.mesh, M = T(), z = Z(W, u, v); m.blob(u, v, z - 0.5, 4, 9, '#f4f8fc', M.pice, u, 5, 12); for (let i = 1; i < 4; i++) m.cyl(u, v, z + i * 2.2, z + i * 2.2 + 0.18, 4 * Math.cos(Math.asin(Math.min(1, i * 2.2 / 9))) + 0.05, 4 * Math.cos(Math.asin(Math.min(1, i * 2.2 / 9))) + 0.05, '#b4cce0', 0, 12, false); m.box(u - 1.4, v + 3, z, u + 1.4, v + 5.5, z + 4.5, '#e6eef6', M.pice); holeDoor(m, u, v + 5.55, z + 2.3, 1.0, o); m.box(u - 1, v + 5.5, z, u + 1, v + 5.6, z + 2.3, dcol(o), T().pplank); return { du: u, dv: v + 6.4, box: [[u - 4, v - 4, z], [u + 4, v + 5.6, z + 9]] }; },
    icehole(W,u,v,o){
      const m=W.mesh,z=Z(W,u,v);
      m.cyl(u,v,z,z+.42,3.17,2.64,'#88bad9',0,14);
      m.cyl(u,v,z+.42,z+.46,2.28,2.26,'#337ca9',T().pwater,13);
      m.cyl(u,v,z+.46,z+.49,1.88,1.88,'#174460',0,13);
      for(let i=0;i<14;i++){
        const a=i*.449,r=2.77+R(i)*.3;
        m.blob(u+Math.cos(a)*r,v+Math.sin(a)*r,z+.66,.87,.7+R(i)*.78,i%2?'#d7e7f5':'#f8feff',0,i,3,6);
      }
      W.fx.push({k:'poolRings',u,v,z:z+.6});
      return {du:u,dv:v+3.47,box:[[u-3.6,v-3.6,z],[u+3.6,v+3.6,z+3]]};
    },
    cliffnest(W,u,v,o){
      const m=W.mesh,z=Z(W,u,v),M=T();
      for(let i=0;i<6;i++){
        const a=i*2.39;
        m.blob(u+Math.cos(a)*2.8,v+Math.sin(a)*2.5,z-.65,2.6,9+(i%3)*2,'#71869a',0,8+i,4,7);
      }
      m.ball(u,v,z+9,4.5,4.3,'#aac7db',M.pice,4,9,.19,u);
      m.ball(u,v,z+12.6,3.9,1.6,'#f7fbff',M.psnow,3,9,.1,v);
      m.cyl(u,v,z+13.2,z+14.7,2.2,2.9,'#967c5f',M.pthatch,12);
      m.cyl(u,v,z+14.7,z+14.97,2,1.9,'#65545a',0,10);
      for(let i=0;i<18;i++){
        const a=i*.35;
        m.stem([u+Math.cos(a)*2.6,v+Math.sin(a)*2.6,z+14],[u+Math.cos(a+.72)*2.7,v+Math.sin(a+.72)*2.7,z+15.5],.28,.15,i%2?'#c69a5b':'#8c644a',0,4);
      }
      m.ball(u+.15,v+.28,z+15.35,.75,1.25,'#ffefe6',0,4,7);
      W.perches.push([u,v,z+15.6]);
      return {du:u,dv:v+3.5,dz:z+14.3,box:[[u-4,v-4,z],[u+4,v+4,z+17]]};
    },
    tent(W, u, v, o) { const m = W.mesh, M = T(), z = Z(W, u, v); m.gable(u - 4, v - 3, u + 4, v + 3, z, 9, 'u', '#e8cc9c', M.cloth, 0.2, '#d8b682', M.cloth); m.tri([u - 4, v + 3.1, z], [u - 1.5, v + 3.1, z], [u - 2.8, v + 1.4, z + 4.6], '#3a241c', 0); for (let i = 0; i < 4; i++) m.box(u - 3 + i * 2, v - 3.2, z + 3.8, u - 2.6 + i * 2, v + 3.2, z + 4.3, '#c66252', 0); m.box(u + 4, v - 0.15, z, u + 4.3, v + 0.15, z + 12, '#5e3e2c', 0); W.fx.push({ k: 'flag', u: u + 4.2, v, z: z + 12, col: '#4c68b0' }); return { du: u - 2.8, dv: v + 4.2, box: [[u - 4, v - 3, z], [u + 4, v + 3, z + 12]] }; },
  };
  PP.DPROPS = Object.assign(P, { HOME, roundDoor, mound, leafCols });
})();
