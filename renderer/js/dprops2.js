// 小场景道具（二）：各个地方特有的东西 —— 农场、湖、海边、海底、沙漠、草原、雨林、高山、洞穴、冰原、浮空岛、魔法学院、地底森林。
(function () {
  const PP = (window.PP = window.PP || {});
  const P = PP.DPROPS, T = () => PP.g3.MAT;
  const sh = (c, k) => PP.DIO.shade(c, k);
  const R = (s) => { const x = Math.sin(s * 91.73 + 17.1) * 43758.5453; return x - Math.floor(x); };
  const Z = (W, u, v) => W.H(u, v);
  Object.assign(P, {
    // ---------- 草原 / 农场 ----------
    // 风车上半层伸出木挑台，轴杆伸过栏杆，让叶片始终有回转余量。
    windmill(W,u,v,s=1) {
      const m=W.mesh,M=T(),z=Z(W,u,v),wood='#674336',clay=W.snowy?'#edf5ff':'#984441',tile=W.snowy?M.psnow:M.proof;
      m.cyl(u,v,z,z+5*s,3.44*s,3.08*s,'#9b8c76',M.pstone,12);
      m.cyl(u,v,z+5*s,z+17*s,3.1*s,2.58*s,'#f2dcae',M.plaster,12);
      m.cyl(u,v,z+17*s,z+18*s,2.68*s,3.33*s,wood,M.pplank,12);
      m.cyl(u,v,z+18*s,z+24.3*s,3.04*s,3.04*s,'#f1d0a1',M.plaster,12);
      for(let i=0;i<10;i++){
        const a=i*.62832,x=Math.cos(a)*s,y=Math.sin(a)*s;
        const post=(r,z0)=>[u+x*r,v+y*r,z+z0*s];
        m.stem(post(2.73,14),post(3.31,18),.19,.16,wood,M.pplank,4);
        m.stem(post(3.02,18),post(3.02,24),.18,.17,wood,M.pplank,4);
      }
      m.cyl(u,v,z+24*s,z+25*s,3.37*s,3.62*s,wood,M.pplank,12);
      m.cyl(u,v,z+25*s,z+28*s,3.62*s,1.96*s,clay,tile,12);
      m.cyl(u,v,z+28*s,z+33*s,2.17*s,.18*s,clay,tile,12);
      m.cyl(u,v,z+32.5*s,z+35*s,.22,.09,'#dba45c',M.metal,6);
      m.box(u-1.1,v+2.76*s,z,u+1.1,v+3.46*s,z+5.5,wood,M.pplank);
      m.disc(u,v+3.47*s,z+5.4,1.1,'v',wood,M.pplank,9);
      m.disc(u,v+3.51*s,z+5.3,.5,'v','#dda953',M.glass,9);
      m.win('u',v-.76,v+.76,z+9*s,z+13*s,u+2.82*s,{shut:'#42726a'});
      m.win('v',u-.69,u+.69,z+10.7*s,z+14.1*s,v+2.73*s,{});
      m.box(u-.5,v+2.2*s,z+23*s,u+.5,v+3.72*s,z+24*s,'#38262e');
      W.fx.push({k:'mill',u,v:v+3.77*s,z:z+23.7*s,r:15*s});
      W.light(u+2.83*s,v,z+11*s,{r:8});W.light(u,v+3.42*s,z+5.4,{r:5});
      W.claim(u,v,3.7*s);
    },
    // 旧金属筒仓的位置改成八角谷楼。鸽子从上层气窗起飞，屋檐下悬着收粮绳。
    granary(W,u,v) {
      const m=W.mesh,M=T(),z=Z(W,u,v),oak='#583a34';
      m.cyl(u,v,z,z+4,2.58,2.38,'#947c66',M.pstone,8);
      m.cyl(u,v,z+4,z+12.5,2.4,2.17,'#a8744d',M.pplank,8);
      m.cyl(u,v,z+12.3,z+13.6,2.22,2.96,oak,M.pplank,8);
      m.cyl(u,v,z+13.6,z+21,2.8,2.8,'#f2d8a3',M.plaster,8);
      for(let j=0;j<8;j++){
        const a=j*Math.PI/4,x=Math.cos(a),y=Math.sin(a);
        const p=(r,h)=>[u+x*r,v+y*r,z+h];
        m.stem(p(2.83,13.5),p(2.83,21.2),.18,.18,oak,M.pplank,4);
        m.stem(p(2.15,10),p(2.91,13.5),.15,.15,oak,M.pplank,4);
      }
      m.cyl(u,v,z+20.4,z+21.5,2.92,3.16,oak,M.pplank,8);
      m.cyl(u,v,z+21.5,z+30.15,3.19,.17,W.snowy?'#e8eff9':'#477273',W.snowy?M.psnow:M.proof,8);
      m.cyl(u,v,z+30,z+32.93,.14,.14,'#d6af5c',M.metal,5);
      m.disc(u+.23,v,z+32.6,.41,'v','#dfa652',M.metal,6);
      for(const f of ['u','v']){
        const p=f==='u'?v:u;
        m.win(f,p-.67,p+.67,z+15.6,z+18.8,f==='u'?u+2.63:v+2.63,{frame:oak});
      }
      m.box(u-.71,v+2.13,z,u+.71,v+2.56,z+6.3,oak,M.pplank);
      m.disc(u,v+2.58,z+6.3,.71,'v',oak,M.pplank,8);
      W.fx.push({k:'pigeons',u,v:v+2.72,z:z+17.34});
      W.light(u,v+2.8,z+17,{r:8});W.claim(u,v,2.77);
    },
    hay(W, u, v, o = {}) { const m = W.mesh, M = T(), z = Z(W, u, v); if (o.round) { for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283, b = ((i + 1) / 10) * 6.283, r = 1.6; m.quad([u - 1.3, v + Math.cos(a) * r, z + r * 1.2 + Math.sin(a) * r * 1.2], [u + 1.3, v + Math.cos(a) * r, z + r * 1.2 + Math.sin(a) * r * 1.2], [u + 1.3, v + Math.cos(b) * r, z + r * 1.2 + Math.sin(b) * r * 1.2], [u - 1.3, v + Math.cos(b) * r, z + r * 1.2 + Math.sin(b) * r * 1.2], '#e0b860', M.pthatch); } m.disc(u + 1.3, v, z + 1.95, 1.6, 'u', '#c89e6c', M.pthatch, 10); } else { m.box(u - 1.6, v - 1, z, u + 1.6, v + 1, z + 3.4, '#e0b860', M.pthatch); m.box(u - 1.65, v - 0.3, z, u + 1.65, v - 0.1, z + 3.45, '#b4885a', 0); m.box(u - 1.65, v + 0.3, z, u + 1.65, v + 0.5, z + 3.45, '#b4885a', 0); } W.claim(u, v, 1.6); },
    crops(W, u0, v0, u1, v1, kind = 'cabbage') { const m = W.mesh, M = T(); W.paint(['r', u0, v0, u1, v1], (u, v) => (v % 2 ? '#724e36' : '#5e3e2c'), M.pdirt); if (W.snowy) return; for (let v = Math.floor(v0) + 0.5; v < v1; v += 2) for (let u = Math.floor(u0) + 0.8; u < u1 - 0.3; u += 1.6) { const z = Z(W, u, v); if (kind === 'cabbage') { m.ball(u, v, z + 0.6, 0.65, 1.4, '#80b84e', M.pleaf, 3, 7); m.ball(u, v, z + 1.3, 0.4, 0.8, '#b2d46a', M.pleaf, 3, 6); } else if (kind === 'pumpkin') { if ((u + v) % 3 < 1.2) m.ball(u, v, z + 0.9, 0.8, 1.6, '#e49a42', 0, 4, 8); else m.tuft(u, v, z, 2, 4, '#579642', u); } else if (kind === 'wheat') { m.tuft(u, v, z, 4.5, 6, W.season === 'summer' || W.season === 'autumn' ? '#e0b860' : '#80b84e', u + v); } else if (kind === 'carrot') { m.tuft(u, v, z, 2.5, 5, '#6aa848', u + v); m.box(u - 0.2, v - 0.2, z, u + 0.2, v + 0.2, z + 0.5, '#e49a42', 0); } else if (kind === 'sunflower') { const h = 9 + R(u + v) * 3; m.box(u - 0.1, v - 0.1, z, u + 0.1, v + 0.1, z + h, '#46803c', 0); m.leaf([u + 0.3, v, z + h * 0.5], 0, 0.3, 0.9, '#579642'); m.disc(u, v + 0.15, z + h, 1.0, 'v', '#f8d872', 0, 10); m.disc(u, v + 0.25, z + h, 0.45, 'v', '#5e3e2c', 0, 8); } } for (let v = Math.floor(v0); v < v1; v++) for (let u = Math.floor(u0); u < u1; u++) if (W.ok(u, v)) W.busy[W.i(u, v)] = 1; },
    scarecrow(W, u, v) { const m = W.mesh, M = T(), z = Z(W, u, v); m.box(u - 0.15, v - 0.15, z, u + 0.15, v + 0.15, z + 11, '#5e3e2c', 0); m.box(u - 2.6, v - 0.12, z + 7.5, u + 2.6, v + 0.12, z + 7.9, '#5e3e2c', 0); m.box(u - 1.1, v - 0.6, z + 4, u + 1.1, v + 0.6, z + 8.4, '#5a86c0', M.cloth); m.ball(u, v, z + 10, 0.8, 1.8, '#e8cc9c', M.pthatch, 4, 8); m.cyl(u, v, z + 11, z + 11.4, 1.6, 1.6, '#b4885a', M.pthatch, 10); m.cyl(u, v, z + 11.4, z + 13, 0.8, 0.5, '#b4885a', M.pthatch, 10); W.claim(u, v, 1); },
    cart(W, u, v) { const m = W.mesh, M = T(), z = Z(W, u, v); m.box(u - 2.6, v - 1.5, z + 2.4, u + 2.6, v + 1.5, z + 3, '#9e744c', M.pplank); for (const [a, b, c, d] of [[u - 2.6, v - 1.5, u + 2.6, v - 1.3], [u - 2.6, v + 1.3, u + 2.6, v + 1.5], [u - 2.6, v - 1.5, u - 2.4, v + 1.5], [u + 2.4, v - 1.5, u + 2.6, v + 1.5]]) m.box(a, b, z + 3, c, d, z + 5, '#886040', M.pplank); m.disc(u, v + 1.6, z + 1.9, 1.3, 'v', '#5e3e2c', 0, 10); m.disc(u, v + 1.65, z + 1.9, 0.4, 'v', '#3a241c', 0, 6); m.box(u + 2.6, v - 0.1, z + 2.6, u + 6, v + 0.1, z + 2.9, '#5e3e2c', 0); for (let i = 0; i < 4; i++) m.ball(u - 1.5 + i, v + (i % 2) * 0.6 - 0.3, z + 5, 0.7, 1.3, ['#e49a42', '#c66252', '#80b84e', '#e49a42'][i], 0, 3, 7); W.claim(u, v, 2.6); },
    trough(W, u, v) { const m = W.mesh, M = T(), z = Z(W, u, v); m.box(u - 2.2, v - 0.9, z, u + 2.2, v + 0.9, z + 2.4, '#886040', M.pplank); m.box(u - 1.9, v - 0.6, z + 2.0, u + 1.9, v + 0.6, z + 2.1, '#5ea8bc', M.pwater); W.claim(u, v, 2); },
    drystone(W, u0, v0, u1, v1) { const m = W.mesh, M = T(), n = Math.max(1, Math.round(Math.hypot(u1 - u0, v1 - v0) / 1.2)); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, u = u0 + (u1 - u0) * t, v = v0 + (v1 - v0) * t, z = Z(W, u, v); m.ball(u, v, z + 0.9, 0.75, 1.3, i % 3 ? '#a0968a' : '#8a8076', M.prock, 3, 6, 0.15, i); m.ball(u + 0.2, v - 0.1, z + 2.6, 0.6, 1.0, i % 2 ? '#b8ae9e' : '#a0968a', M.prock, 3, 6, 0.15, i + 5); if (!W.snowy && i % 3 === 0) m.ball(u, v, z + 3.3, 0.5, 0.4, '#579642', M.pleaf, 2, 5); } },
    puddle(W, u, v, r = 2) { W.shape(['e', u, v, r, r * 0.7, 0.4], (uu, vv, i) => { W.water[i] = W.h[i] + 0.15; }); },
    beehive(W, u, v) { const m = W.mesh, z = Z(W, u, v); m.box(u - 0.15, v - 0.15, z, u + 0.15, v + 0.15, z + 4, '#5e3e2c', 0); for (let i = 0; i < 4; i++) m.cyl(u, v, z + 4 + i * 1.2, z + 5.2 + i * 1.2, 1.4 - i * 0.25, 1.3 - i * 0.25, '#e0b860', T().pthatch, 9); },
    // ---------- 湖 ----------
    willow(W,u,v,s=1){
      const m=W.mesh,M=T(),z=Z(W,u,v),cold=W.snowy;
      const tones=W.season==='autumn'?['#a77337','#c49242','#e9b54f']:W.season==='spring'?
        ['#649b43','#83bb4c','#aed465']:['#3b7b3f','#568f45','#77b051'];
      const split=[u-1.25*s,v+.38*s,z+9*s];
      m.stem([u,v,z-.42],split,1.19*s,.8*s,'#694530',M.bark,7);
      for(let i=0;i<7;i++){
        const a=i*.898+1,dx=Math.cos(a),dy=Math.sin(a);
        const p=[u+dx*3.14*s,v+dy*3.14*s,z+(15+R(i)*5)*s];
        const q=[u-.78*s+dx*1.97*s,v+dy*1.84*s,z+13.8*s];
        m.stem(split,q,.68*s,.37*s,'#654938',M.bark,6);
        m.stem(q,p,.38*s,.17*s,'#684d39',M.bark,5);
        m.stem([u,v,z+2.43*s],[u+dx*3*s,v+dy*3*s,z+.14],.47*s,.08*s,'#6d5638',M.bark,5);
        if(cold){
          m.stem([q[0],q[1],q[2]+.46],[p[0],p[1],p[2]+.46],.43*s,.23*s,'#e6f6ff',M.psnow,5);
          m.blob(...p,1.92*s,.94*s,'#f6feff',M.psnow,i,3,7);
        }else{
          m.blob(...p,2.42*s,4.8*s,tones[i%3],M.pleaf,i,4,7);
          m.blob(u+dx*s,v+dy*s,z+19.76*s,2.11*s,4.24*s,tones[(i+1)%3],M.pleaf,i+6,3,7);
        }
        for(let j=0;j<(cold?2:4);j++){
          const th=a+j*.19-.25,h=p[2],len=(cold?5:9+R(j+13*i)*8)*s;
          const x=u+Math.cos(th)*4.65*s,y=v+Math.sin(th)*4.36*s;
          let prev=p;
          for(let k=0;k<6;k++){
            const b=[x+Math.sin(k+i)*.33,y+Math.cos(k+j)*.24,h-len*k/5];
            m.stem(prev,b,.105*s,.073*s,cold?'#795840':tones[0],0,4);
            if(!cold)m.leaf(b,k*2.41+j,-.76,(1.64-.12*k)*s,tones[(j+k)%3],0);
            prev=b;
          }
        }
      }
      W.claim(u,v,3.2);
    },
    reeds(W, u, v, n = 6, o = {}) { const m = W.mesh; for (let i = 0; i < n; i++) { const a = u + (R(u + i) - 0.5) * (o.spread || 2.5), b = v + (R(v + i * 3) - 0.5) * (o.spread || 2.5), z = W.ok(Math.floor(a), Math.floor(b)) && !isNaN(W.water[W.i(Math.floor(a), Math.floor(b))]) ? W.water[W.i(Math.floor(a), Math.floor(b))] : Z(W, a, b), h = (o.h || 7) * (0.7 + R(i) * 0.5); m.box(a - 0.07, b - 0.07, z - 1, a + 0.07, b + 0.07, z + h, W.snowy ? '#b4885a' : '#579642', 0); if (i % 2 === 0) m.box(a - 0.18, b - 0.18, z + h - 2, a + 0.18, b + 0.18, z + h - 0.4, '#5e3e2c', 0); m.leaf([a + 0.2, b, z + h * 0.4], i, 0.9, 0.9, W.snowy ? '#9e744c' : '#6aa848'); } },
    lily(W, u, v, o = {}) { const m = W.mesh, z = o.z != null ? o.z : -0.75; m.cyl(u, v, z, z + 0.12, 1.1, 1.1, '#46803c', T().pleaf, 9); m.tri([u, v, z + 0.13], [u + 1.1, v - 0.15, z + 0.13], [u + 1.1, v + 0.15, z + 0.13], '#2e5a3a', 0); if (o.flower) { m.ball(u - 0.2, v, z + 0.6, 0.35, 0.6, '#f8c8d6', 0, 3, 6); m.box(u - 0.3, v - 0.1, z + 0.9, u - 0.1, v + 0.1, z + 1.1, '#f8d872', 0); } },
    dock(W, u0, v0, u1, v1, o = {}) { const m = W.mesh, M = T(), z = o.z != null ? o.z : 0.6; m.box(Math.min(u0, u1), Math.min(v0, v1), z, Math.max(u0, u1), Math.max(v0, v1), z + 0.6, '#b4885a', M.pplank); for (const [a, b] of [[u0, v0], [u1, v1], [u0, v1], [u1, v0]]) { m.cyl(a, b, -3, z + 2.4, 0.35, 0.35, '#5e3e2c', M.pplank, 6); } W.perches.push([u1, v1, z + 2.4]); },
    // 攀上岸的船从中肋开始架弧板。两端翘起，中间留空放木桨、座板和接水桶。
    rowboat(W,u,v,o={}) {
      const m=W.mesh,M=T(),z=o.z??-.8,paint=o.col||'#985042',oak='#735043',rub='#d19a59';
      const point=(a,t,h)=>{
        const thick=.29+1.52*Math.sin(a*Math.PI);
        return [u+(a-.5)*7.22,v+t*thick,z+1.38*h+(a-.5)**2*4.98];
      };
      for(let i=0;i<8;i++){
        const a=i/8,b=a+.125;
        for(const s of [-1,1]){
          const side=(w,t,h,k,c,mat=M.pplank)=>m.quad(point(a,s*w,h),point(b,s*w,h),point(b,s*t,k),point(a,s*t,k),c,mat);
          side(.56,.92,-.42,.86,paint);
          side(.92,1,.86,1.67,sh(paint,1.08));
          side(1,.88,1.67,1.78,rub);
          side(.88,.52,1.72,-.12,oak);
        }
        m.quad(point(a,-.59,-.08),point(a,.59,-.08),point(b,.59,-.08),point(b,-.59,-.08),'#765344',M.pplank);
      }
      for(const i of [-1.52,1.52])m.box(u+i-.39,v-1.08,z+1.03,u+i+.39,v+1.08,z+1.43,rub,M.pplank);
      m.cyl(u-.21,v+.06,z-.01,z+1.23,.63,.74,'#a07147',M.pplank,8);
      m.cyl(u-.21,v+.06,z+1.2,z+1.27,.64,.64,'#463948',0,8);
      for(const i of [-1,1]){
        m.stem([u-2.14,v-i*.34,z+2.44],[u+2.37,v+i*1.89,z+2.39],.16,.12,'#ead6a8',0,5);
        m.stem([u+2.37,v+i*1.89,z+2.39],[u+3.38,v+i*2.32,z+.9],.22,.45,oak,M.pplank,4);
      }
      if(o.tie)m.stem(point(0,0,1.59),o.tie,.14,.14,'#edcc91',0,4);
    },
    // ---------- 海边 ----------
    // 海岬的石烽塔。两道扶壁托住悬挑的铜灯楼，灯火的扫海角度沿用原有点击反馈。
    lighthouse(W,u,v,s=1) {
      const m=W.mesh,M=T(),z=Z(W,u,v),t=z+27*s;
      const stone='#a69682',brass='#bd914e',timber='#4f3633',bronze='#3b726c';
      m.cyl(u,v,z,z+6*s,3.67*s,3.13*s,stone,M.pstone,12);
      m.cyl(u,v,z+6*s,t-4*s,3.18*s,2.16*s,'#e5cfab',M.pstone,12);
      for(let i=0;i<8;i++){
        const a=(i+.5)*Math.PI/4,x=Math.cos(a)*s,y=Math.sin(a)*s;
        m.stem([u+3.54*x,v+3.54*y,z+1],[u+2.62*x,v+2.62*y,z+13.3*s],.52,.39,'#8e7763',M.pstone,5);
        m.stem([u+2.26*x,v+2.26*y,t-6*s],[u+3.37*x,v+3.37*y,t],.23,.19,timber,M.pplank,5);
        m.stem([u+2.52*x,v+2.52*y,t],[u+2.44*x,v+2.44*y,t+6.1*s],.16,.16,timber,M.metal,5);
      }
      m.cyl(u,v,t-5*s,t-4*s,2.4*s,2.4*s,timber,M.pplank,12);
      m.cyl(u,v,t-4*s,t,2.25*s,2.26*s,'#965040',M.pbrick,12);
      m.cyl(u,v,t-.78*s,t+.6*s,3.46*s,3.5*s,brass,M.metal,12);
      m.cyl(u,v,t+.57*s,t+5.68*s,2.37*s,2.36*s,'#ffeba9',M.glow,8);
      m.cyl(u,v,t+5.69*s,t+6.2*s,2.78*s,3.05*s,timber,M.pplank,12);
      m.cyl(u,v,t+6.2*s,t+8.7*s,3.11*s,1.4*s,bronze,M.proof,12);
      m.cyl(u,v,t+8.5*s,t+12.9*s,1.56*s,.09*s,bronze,M.proof,12);
      m.cyl(u,v,t+12*s,t+14.8*s,.13,.08,brass,M.metal,7);
      m.box(u-.88,v+2.5*s,z+.38,u+.88,v+3.56*s,z+7.02,timber,M.pplank);
      m.disc(u,v+3.56*s,z+7,.92,'v',timber,M.pplank,9);
      m.disc(u,v+3.61*s,z+7,.48,'v','#a3d3e6',M.glass,9);
      for(let i=0;i<2;i++){
        const n=i?'v':'u',mid=i?u:v,y=z+(i?15.6:9.3)*s;
        m.win(n,mid-.62,mid+.62,y,y+3.82*s,(i?v:u)+(i?2.43:2.78)*s,{frame:timber,arch:true});
      }
      W.fx.push({k:'beam',u,v,z:t+3.6*s});W.light(u,v,t+3.6*s,{r:13,col:'#fff0a0'});W.light(u,v+2.73*s,z+7,{r:6});
      W.claim(u,v,3.7);
    },
    // 以日晒鱼干和修补渔网交代这段海岸的生活。网眼逐格下坠，漂子和铅坠沿着两条边绳走。
    fishRack(W,u,v,shade) {
      const m=W.mesh,M=T(),z=W.H(u,v),r=shade?3.76:4.42,h=shade?10.4:8.9;
      const post='#694535',rope='#d4b47a',linen='#d4b986',cloth='#5b8580';
      const pt=(t,y)=>[u+(t-.5)*2*r,v+(shade?.2:.42)*y,z+h-.74-y-(shade?.48:1.63)*Math.sin(Math.PI*t)];
      for(const i of [-1,1]){
        const a=u+r*i;
        m.cyl(a,v,z-.2,z+h+.62,.33,.22,post,M.bark,7);
        m.cyl(a,v,z+h-.33,z+h+.09,.36,.36,rope,M.pplank,6);
        for(let d of [-1,1])m.stem([a,v+d*1.27,z],[a,v,z+h*.47],.24,.17,post,M.pplank,5);
      }
      if(shade){
        // 借旧帆布在晒架旁搭一角避雨棚。
        for(const i of [-1,1]){
          const a=u+r*i;
          m.cyl(a,v-4,z-.15,z+h+3.4,.32,.24,post,M.bark,6);
          m.stem([a,v-4.3,z+h+2.62],[a,v+.46,z+h],.2,.23,post,M.pplank,6);
        }
        for(let i=0;i<6;i++){
          const x=u-r-.34+i*(r+.34)/3,b=x+(r+.34)/3;
          const edge=(p,t)=>[p,v+.74-t*5.4,z+h+t*2.8+.19-.65*Math.sin(Math.PI*t)];
          for(let j=0;j<4;j++)m.quad(edge(x,j*.25),edge(b,j*.25),edge(b,(j+1)*.25),edge(x,(j+1)*.25),i%3?linen:cloth,M.cloth);
          m.quad(edge(x,0),edge(b,0),[b,v+.78,z+h-1.11],[x,v+.78,z+h-1.11],i%3?linen:cloth,M.cloth);
        }
        m.stem(pt(0,2.15),pt(1,2.15),.13,.12,rope,M.cloth,4);
        for(let i=0;i<6;i++){
          const [x,y,a]=pt((i+.41)/6,1.9);
          const hue=i%3?'#8ea9ae':'#b5604c';
          m.stem([x,y,a],[x+.14,y,a-2.5],.062,.13,post,0,4);
          m.ball(x,y,a-2.14,.45,1.38,hue,M.metal,3,6);
          m.tri([x,y,a-1.43],[x-.43,y,a-.27],[x+.5,y,a-.16],hue,M.cloth);
          m.box(x-.13,y+.3,a-2.84,x+.13,y+.53,a-2.42,'#262939',0);
        }
        m.box(u-r-.25,v-1.88,z+2.25,u+r+.25,v+.22,z+2.87,'#916143',M.pplank);
        for(const i of [-1,1])m.box(u+i*2.8-.27,v-1.4,z,u+i*2.8+.27,v+.11,z+2.34,post,M.pplank);
        P.barrel(W,u+r+1.6,v-.43);P.crate(W,u+r+1.6,v+1.51,.92);
        P.lantern(W,u-r,v+.1,z+h-3.54);
      }else{
        for(let i=0;i<9;i++){
          const a=i/9,b=(i+1)/9;
          m.stem(pt(a,0),pt(b,0),.09,.12,post,0,4);
          m.stem(pt(a,5.15),pt(b,5.15),.12,.10,cloth,0,4);
          for(let j=0;j<4;j++){
            m.stem(pt(a,j*1.29),pt(b,(j+1)*1.29),.061,.075,'#866349',0,3);
            m.stem(pt(b,j*1.29),pt(a,(j+1)*1.29),.075,.068,cloth,0,3);
          }
          if(i%2===1){
            m.ball(...pt(a,0),.47,.72,(i===3?'#ba6249':linen),M.cloth,3,6);
            m.ball(...pt(a,5.29),.36,.58,'#545864',M.metal,3,5);
          }
        }
        m.cyl(u-.32,v+2.7,z+.04,z+2.62,.8,1.42,'#b28d62',M.pthatch,9);
        m.cyl(u-.32,v+2.7,z+2.64,z+2.76,1.27,1.27,'#774837',0,9);
        m.ball(u-.22,v+2.7,z+2.84,.82,.33,'#b0d0c9',M.metal,3,6);
      }
    },

    sandcastle(W, u, v) { const m = W.mesh, M = T(), z = Z(W, u, v), c = '#dab682'; m.box(u - 2, v - 2, z, u + 2, v + 2, z + 3, c, M.psand); for (const [a, b] of [[u - 2, v - 2], [u + 2, v - 2], [u - 2, v + 2], [u + 2, v + 2]]) { m.cyl(a, b, z, z + 5, 0.8, 0.7, c, M.psand, 8); m.cyl(a, b, z + 5, z + 6.4, 0.75, 0.05, sh(c, 0.9), M.psand, 8); } m.cyl(u, v, z + 3, z + 7, 1, 0.9, c, M.psand, 8); m.box(u - 0.05, v - 0.05, z + 7, u + 0.05, v + 0.05, z + 9.5, '#5e3e2c', 0); m.tri([u, v, z + 9.5], [u + 1.5, v, z + 8.9], [u, v, z + 8.3], '#c66252', M.cloth); m.box(u - 0.6, v + 1.95, z, u + 0.6, v + 2.05, z + 1.6, '#9e744c', 0); },
    starfish(W, u, v, col = '#e49a42') { const m = W.mesh, z = Z(W, u, v) + 0.05; for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283 + u; m.tri([u, v, z + 0.2], [u + Math.cos(a - 0.4) * 0.35, v + Math.sin(a - 0.4) * 0.35, z + 0.2], [u + Math.cos(a) * 1.0, v + Math.sin(a) * 1.0, z + 0.1], col, 0); m.tri([u, v, z + 0.2], [u + Math.cos(a) * 1.0, v + Math.sin(a) * 1.0, z + 0.1], [u + Math.cos(a + 0.4) * 0.35, v + Math.sin(a + 0.4) * 0.35, z + 0.2], col, 0); } },
    shell(W, u, v, col = '#f8d4c4') { const m = W.mesh, z = Z(W, u, v); m.ball(u, v, z + 0.2, 0.45, 0.6, col, 0, 3, 6); },
    driftwood(W, u, v) { P.log(W, u, v, 5, 'v', { col: '#a0968a', moss: false, r: 0.6 }); },
    // ---------- 海底 ----------
    // 外礁枝珊瑚从粗枝分叉，向光端颜色较浅，转到另一边仍有真实厚度。
    coral(W,u,v,o={}) {
      const m=W.mesh,z=Z(W,u,v),c=o.col||'#f28480',s=o.s||1,rng=PP.DIO.rng((u*173+v*69)*39);
      const pale=PP.DIO.mixh(c,'#ffebbd',.46),root=sh(c,.69);
      const grow=(a,angle,len,rad,level)=>{
        const b=[a[0]+Math.cos(angle)*len,a[1]+Math.sin(angle)*len,a[2]+len*(1.6+rng()*1.24)];
        m.stem(a,b,rad,rad*.68,level===2?root:level?c:pale,0,5);
        if(!level){
          m.ball(...b,.36*s,.62*s,pale,0,3,5);
          const q=[a[0]+(b[0]-a[0])*.48,a[1]+(b[1]-a[1])*.48,a[2]+(b[2]-a[2])*.47];
          const bud=[q[0]+Math.cos(angle+1.4)*.51*s,q[1]+Math.sin(angle+1.4)*.53*s,q[2]+.94*s];
          m.stem(q,bud,.23*s,.16*s,pale,0,4);
          return;
        }
        if(level===1){
          // 侧芽沿枝轴一前一后错开，不把每一丛画成同样的 Y 字。
          for(const [t,d] of [[.28,-1],[.7,1]]){
            const q=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
            const tip=[q[0]+Math.cos(angle+d*1.38)*.74*s,q[1]+Math.sin(angle+d*1.38)*.7*s,q[2]+1.72*s];
            m.stem(q,tip,.31*s,.2*s,c,0,5);
            m.ball(...tip,.27*s,.44*s,pale,0,3,5);
          }
        }
        grow(b,angle+.29+rng()*.73,len*(.58+rng()*.29),rad*.61,level-1);
        grow(b,angle-.29-rng()*.94,len*(.55+rng()*.31),rad*.62,level-1);
      };
      for(let i=0;i<4;i++)grow([u,v,z-.17],u+1.57*i,(1.38+rng()*1.05)*s,.71*s,2);
      W.claim(u,v,1.45*s);
    },
    // 脑珊瑚蜿蜒的珊瑚杯脊
    brain(W,u,v,o={}) {
      const m=W.mesh,z=Z(W,u,v),c=o.col||'#d87c64',s=o.s||1;
      m.ball(u,v,z,2.05*s,3.3*s,sh(c,.83),0,5,10,.055,u);
      for(let j=-2;j<=2;j++){
        let last;
        for(let i=0;i<11;i++){
          const a=(i/10-.5)*2.4,b=j*.3+.103*Math.sin(i*2.1+j);
          const pt=[u+Math.sin(a)*2.08*s*Math.cos(b),v+Math.sin(b)*2.1*s,z+Math.cos(a)*3.38*s*Math.cos(b)];
          if(last)m.stem(last,pt,.15*s,.14*s,sh(c,1.25),0,4);
          last=pt;
        }
      }
      W.claim(u,v,1.72*s);
    },
    fan(W,u,v,o={}) {
      const m=W.mesh,z=Z(W,u,v),c=o.col||'#ff7867',s=o.s||1;
      const at=(a,r)=>[u+Math.sin(a)*r*3.4*s,v-Math.sin(a)*r*2.38*s,z+Math.cos(a)*r*12*s];
      for(let j=0;j<13;j++){
        const a=-1.1+j*.18,last=.75+Math.sin(j*2.8)*.08;
        m.stem(at(a,0),at(a,last),.24*s,.13*s,j%2?c:sh(c,.83),0,4);
        if(j)m.stem(at(a-.18,last),at(a,last),.11,.12,sh(c,1.14),0,4);
        if(j)m.stem(at(a-.18,.48),at(a,.56),.11,.11,sh(c,.85),0,4);
        for(let k=0;k<2;k++){
          const tip=at(a+k*.09,.96+Math.sin(j*3.6+k)*.05);
          m.stem(at(a,last),tip,.15,.09,sh(c,1.22),0,4);
          m.ball(...tip,.19,.36,'#ffd89d',0,2,4);
        }
      }
      W.claim(u,v,2);
    },
    anemone(W,u,v,col='#f0a2b8'){
      const m=W.mesh,z=Z(W,u,v),pale=PP.DIO.mixh(col,'#fff5c9',.39);
      m.ball(u,v,z+.77,1.45,1.3,sh(col,.76),0,3,8);
      for(let i=0;i<15;i++){
        const a=i*2.4,r=i%3===0?.77:1.57;
        const tip=[u+Math.cos(a)*r,v+Math.sin(a)*r,z+3.82+Math.sin(i*2.75)];
        m.stem([u+.78*Math.cos(a),v+.78*Math.sin(a),z+1.18],tip,.32,.16,col,0,5);
        m.ball(...tip,.28,.53,pale,0,2,5);
      }
    },
    // 杯口与共生藻着色的台状珊瑚，外缘层层叠起。
    tableCoral(W,u,v,c,s=1){
      const m=W.mesh,z=Z(W,u,v);
      for(let j=0;j<4;j++){
        const a=j*2.42,r=(1.5+R(u+j))*s,x=u+Math.sin(a)*1.68*s,y=v+Math.cos(a)*1.71*s;
        const h=z+(2.1+j*1.32)*s;
        m.stem([u,v,z],[x,y,h],.54,.38,sh(c,.73),0,6);
        m.cyl(x,y,h-.9,h,.44,r,c,0,13,false);
        m.cyl(x,y,h,h+.42,r,r*.96,sh(c,1.35),0,13);
        m.cyl(x,y,h+.42,h+.49,r*.77,r*.77,sh(c,1.13),0,13);
        // 假轴珊瑚在桌状枝面上伸出一簇簇短枝芽，边缘生长点最明亮。
        for(let k=0;k<12;k++){
          const th=k*2.398,rr=r*.81*Math.sqrt((k+1)/12),xa=x+Math.cos(th)*rr,ya=y+Math.sin(th)*rr,h0=h+.48+R(u+j+k)*.75;
          m.cyl(xa,ya,h+.37,h0,.18*s,.11*s,k%3===1?sh(c,1.16):c,0,4);
          if(k%3===0)m.cyl(xa,ya,h0,h0+.21,.125*s,.09*s,'#ffe7cf',0,4);
        }
      }
      W.claim(u,v,2.4*s);
    },
    kelpstem(W, u, v, h = 22) { const m = W.mesh, z = Z(W, u, v); for (let i = 0; i < 6; i++) { const zz = z + i * h / 6, sw = Math.sin(i * 0.9 + u) * 0.6; m.quad([u + sw - 0.15, v + 0.15, zz], [u + sw + 0.15, v - 0.15, zz], [u + Math.sin((i + 1) * 0.9 + u) * 0.6 + 0.15, v - 0.15, zz + h / 6], [u + Math.sin((i + 1) * 0.9 + u) * 0.6 - 0.15, v + 0.15, zz + h / 6], '#46803c', 0); m.leaf([u + sw + 0.3, v, zz + 1], i * 1.7 + u, 0.6, 1.3, i % 2 ? '#579642' : '#6aa848'); m.ball(u + sw, v + 0.3, zz + 2, 0.3, 0.5, '#e0b860', 0, 2, 5); } W.claim(u, v, 0.6); },
    chest(W, u, v) { const m = W.mesh, M = T(), z = Z(W, u, v); m.box(u - 1.6, v - 1, z, u + 1.6, v + 1, z + 2.4, '#886040', M.pplank); m.gable(u - 1.6, v - 1, u + 1.6, v + 1, z + 2.4, 1.4, 'u', '#724e36', M.pplank, 0.05); m.box(u - 1.65, v - 1.05, z + 2.2, u + 1.65, v + 1.05, z + 2.6, '#f0bc56', 0); m.box(u - 0.3, v + 1, z + 1.4, u + 0.3, v + 1.1, z + 2.4, '#f0bc56', 0); for (let i = 0; i < 5; i++) m.box(u - 1 + i * 0.5, v + 1.1, z, u - 0.7 + i * 0.5, v + 1.6, z + 0.35, '#f8d872', T().glow); W.claim(u, v, 1.6); },
    anchor(W, u, v) { const m = W.mesh, z = Z(W, u, v), c = '#5e5650'; m.quad([u - 0.2, v, z], [u + 0.2, v, z], [u + 0.2, v, z + 9], [u - 0.2, v, z + 9], c, 0); m.quad([u - 1.6, v, z + 7.5], [u + 1.6, v, z + 7.5], [u + 1.6, v, z + 8.1], [u - 1.6, v, z + 8.1], c, 0); m.quad([u - 2.4, v, z + 2.5], [u - 0.2, v, z], [u - 0.2, v, z + 1], [u - 2, v, z + 3], c, 0); m.quad([u + 0.2, v, z], [u + 2.4, v, z + 2.5], [u + 2, v, z + 3], [u + 0.2, v, z + 1], c, 0); m.disc(u, v + 0.05, z + 10, 0.8, 'v', c, 0, 8); },
    archrock(W, u, v, s = 1) { const m = W.mesh, M = T(), z = Z(W, u, v); m.ball(u - 3 * s, v, z + 3 * s, 2 * s, 9 * s, '#8a7a8a', M.prock, 4, 8, 0.1, u); m.ball(u + 3 * s, v, z + 3 * s, 2 * s, 9 * s, '#8a7a8a', M.prock, 4, 8, 0.1, v); m.ball(u, v, z + 13 * s, 4.6 * s, 4 * s, '#9a8a9a', M.prock, 4, 9, 0.1, u + v); W.claim(u, v, 4 * s); },
    // ---------- 沙漠 / 稀树草原 ----------
    dune(W, u, v, r = 6, h = 6) { W.mesh.ball(u, v, Z(W, u, v) - h * 0.4, r, h, '#dab682', T().psand, 5, 12); W.claim(u, v, r * 0.8); },
    mesa(W, u, v, r = 5, h = 16, o = {}) { const m = W.mesh, M = T(), z = Z(W, u, v), cols = o.cols || ['#b45a2a', '#c87a44', '#d0925a', '#b46a3a']; let zz = z; for (let i = 0; i < 4; i++) { const hh = h / 4, rr = r * (1 - i * 0.07); m.cyl(u, v, zz, zz + hh, rr, rr * 0.97, cols[i], M.prock, 9, true, '#d8b682'); zz += hh; } W.claim(u, v, r); },
    pillar(W, u, v, o = {}) { const m = W.mesh, M = T(), z = Z(W, u, v), h = o.h || 14; m.box(u - 1.3, v - 1.3, z, u + 1.3, v + 1.3, z + 1, '#c8b08a', M.pstone); m.cyl(u, v, z + 1, z + h, 0.9, 0.85, '#dac6a0', M.pstone, 10); if (!o.broken) m.box(u - 1.3, v - 1.3, z + h, u + 1.3, v + 1.3, z + h + 1.2, '#c8b08a', M.pstone); else m.box(u + 1, v - 0.5, z, u + 4, v + 0.5, z + 1.6, '#dac6a0', M.pstone); W.claim(u, v, 1.4); },
    pot(W, u, v, col = '#c87a44') { const m = W.mesh, z = Z(W, u, v); m.cyl(u, v, z, z + 1.6, 0.6, 1.0, col, 0, 9); m.cyl(u, v, z + 1.6, z + 3, 1.0, 0.5, col, 0, 9); m.cyl(u, v, z + 3, z + 3.6, 0.5, 0.65, sh(col, 0.85), 0, 9); m.cyl(u, v, z + 1.5, z + 1.8, 1.02, 1.02, '#4c3024', 0, 9, false); },
    bones(W, u, v) { const m = W.mesh, z = Z(W, u, v); m.ball(u, v, z + 0.7, 0.9, 1.4, '#f4e2bc', 0, 3, 7); for (let i = 0; i < 4; i++) m.box(u + 0.8 + i * 0.7, v - 1, z + 0.2, u + 1.1 + i * 0.7, v + 1, z + 0.5 + (i % 2) * 0.3, '#e8cc9c', 0); },
    termite(W, u, v) { const m = W.mesh, z = Z(W, u, v); m.cyl(u, v, z, z + 9, 2, 0.6, '#b4885a', T().pdirt, 8); m.cyl(u + 1, v + 0.5, z, z + 5, 1.1, 0.3, '#9e744c', T().pdirt, 7); W.claim(u, v, 2); },
    baobab(W,u,v,s=1){
      const m=W.mesh,M=T(),z=Z(W,u,v),bark='#82664e';
      m.cyl(u,v,z,z+2.3*s,3.46*s,2.65*s,'#735943',M.bark,9);
      m.cyl(u,v,z+2.13*s,z+15.6*s,2.9*s,2.11*s,'#a07e57',M.bark,9);
      for(let i=0;i<7;i++){
        const a=i*.898,x=Math.cos(a)*s,y=Math.sin(a)*s;
        const joint=[u+x*2.9,v+y*2.9,z+(15+R(i)*2)*s];
        m.stem([u+x*1.2,v+y*1.2,z+13*s],joint,.97*s,.72*s,bark,M.bark,6);
        m.stem([u+x*1.9,v+y*1.9,z+4*s],[u+x*4.4,v+y*4.4,z+.12],.75*s,.07*s,bark,M.bark,6);
        for(let j=-1;j<=1;j+=2){
          const a1=a+j*.38,dx=Math.cos(a1)*s*4.13,dy=Math.sin(a1)*s*4.13,h=z+(19+R(i*4+j)*4)*s;
          m.stem(joint,[u+dx,v+dy,h],.55*s,.22*s,bark,M.bark,6);
          m.blob(u+dx,v+dy,h,s*(1.39+.6*R(i)),2.7*s,W.season==='autumn'?'#b68a48':j===1?'#719437':'#4f7634',M.pleaf,i,4,7);
          if(i%3===0)m.ball(u+dx,v+dy,h-s*2.81,.38*s,1.26*s,'#e1ac53',0,3,6);
        }
      }
      W.claim(u,v,3.6);
    },
    tallgrass(W, u, v, n = 6) { const m = W.mesh, dry = W.scene === 'savanna' || W.scene === 'desert'; for (let i = 0; i < n; i++) { const a = u + (R(u * 3 + i) - 0.5) * 3, b = v + (R(v * 5 + i) - 0.5) * 3; m.tuft(a, b, Z(W, a, b), 4.5 + R(i) * 2.5, 6, dry ? ['#d8b65a', '#c8a050', '#e0c870'][i % 3] : ['#6aa848', '#80b84e', '#579642'][i % 3], u + i); } },
    // ---------- 雨林 ----------
    giant(W,u,v,s=1){
      const m=W.mesh,M=T(),z=Z(W,u,v),root=[u-.48*s,v+.27*s,z+29.6*s];
      const cols=['#235335','#376834','#457f42','#5a9245','#76ab4e'];
      m.stem([u,v,z-.32],root,2.08*s,1.4*s,'#6d4831',M.bark,8);
      for(let i=0;i<7;i++){
        const a=i*.898+.27,dx=Math.cos(a)*s,dy=Math.sin(a)*s;
        const tip=[u+dx*3.77,v+dy*3.77,z+(30+R(i)*5)*s];
        const foot=[u+dx*4.6,v+dy*4.6,z+.28];
        m.stem([u+dx,v+dy,z+12*s],foot,.97*s,.08*s,'#5a4031',M.bark,5);
        m.tri([u+dx*1.6,v+dy*1.6,z+12*s],foot,[u+dx*1.8,v+dy*1.8,z],'#715238',M.bark);
        m.stem([u,v,z+20*s],tip,.88*s,.27*s,'#5f4436',M.bark,6);
        m.blob(...tip,(2.5+R(i+u)*1.1)*s,(5.3+R(i+v))*s,cols[i%4],M.pleaf,u+i,4,7);
        m.blob(tip[0]-dx*.55,tip[1]-dy*.62,tip[2]+3.66*s,1.91*s,3.55*s,cols[2+i%3],M.pleaf,v+i,4,7);
        if(i%2===1){
          let prev=tip;
          for(let j=1;j<=5;j++){
            const q=[tip[0]+Math.sin(j+i)*.62,tip[1]+Math.cos(j+i)*.63,tip[2]-j*3.62*s];
            m.stem(prev,q,.15,.12,'#51743c',0,4);
            m.leaf(q,j*2.4,.4,1.4*s,cols[1+j%3],0);
            if(j===3)m.ball(...q,.56,.95,'#f87963',0,3,6);
            prev=q;
          }
        }
      }
      m.blob(u,v,root[2]+6.35*s,4.33*s,6.72*s,cols[3],M.pleaf,u+v,4,9);
      W.claim(u,v,3);
    },
    monstera(W, u, v, s = 1) { const m = W.mesh, z = Z(W, u, v); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + u, l = 3.4 * s; const c = [u + Math.cos(a) * l, v + Math.sin(a) * l, z + 4 * s + R(i + u) * 3]; m.box(u - 0.08, v - 0.08, z, u + 0.08, v + 0.08, z + 3, '#386a37', 0); m.quad([u, v, z + 3], [u + 0.1, v, z + 3], [c[0] + 0.1, c[1], c[2]], [c[0], c[1], c[2]], '#386a37', 0); m.leaf(c, a, 0.15, 2.2 * s, i % 2 ? '#386a37' : '#46803c'); } W.claim(u, v, 2); },
    temple(W, u, v, s = 1) { const m = W.mesh, M = T(), z = Z(W, u, v); for (let i = 0; i < 4; i++) { const r = (7 - i * 1.5) * s; m.box(u - r, v - r, z + i * 4.5 * s, u + r, v + r, z + (i + 1) * 4.5 * s, i % 2 ? '#8a8a76' : '#9a9a84', M.pstone); } m.box(u - 2 * s, v - 2 * s, z + 18 * s, u + 2 * s, v + 2 * s, z + 24 * s, '#8a8a76', M.pstone); m.box(u - 0.9 * s, v + 1.9 * s, z + 18 * s, u + 0.9 * s, v + 2.1 * s, z + 21.5 * s, '#16141c', 0); for (let i = 0; i < 8; i++) m.box(u - 1.4 * s, v + 7 * s - i * 0.75 * s, z, u + 1.4 * s, v + 7.6 * s - i * 0.75 * s, z + (i + 1) * 2.6 * s, '#a8a890', M.pstone); for (let i = 0; i < 4; i++) m.vine([[u - 6 * s + i * 4 * s, v + 6.5 * s - i * 1.2 * s, z + 4 + i * 4 * s], [u - 6 * s + i * 4 * s + 0.3, v + 6.5 * s - i * 1.2 * s + 0.4, z + i * 2]], { seed: i + u, drop: 3 }); W.claim(u, v, 7 * s); },
    ropebridge(W, a, b) { const m = W.mesh, M = T(), n = 12; for (let i = 0; i < n; i++) { const t = i / n, t2 = (i + 0.8) / n, sag = (x) => -Math.sin(x * Math.PI) * 2.5, p = (x) => [a[0] + (b[0] - a[0]) * x, a[1] + (b[1] - a[1]) * x, a[2] + (b[2] - a[2]) * x + sag(x)]; const P1 = p(t), P2 = p(t2); m.quad([P1[0] - 0.8, P1[1] + 0.8, P1[2]], [P2[0] - 0.8, P2[1] + 0.8, P2[2]], [P2[0] + 0.8, P2[1] - 0.8, P2[2]], [P1[0] + 0.8, P1[1] - 0.8, P1[2]], i % 2 ? '#b4885a' : '#9e744c', M.pplank); } },
    // ---------- 高山 ----------
    peak(W, u, v, r = 8, h = 34, o = {}) { const m = W.mesh, M = T(), z = Z(W, u, v); m.ball(u, v, z - 2, r, h, o.col || '#8c8896', M.prock, 6, 9, 0.16, u * 3 + v); m.ball(u + 0.4, v - 0.4, z + h * 0.62, r * 0.48, h * 0.42, '#f4f8fc', M.psnow, 4, 9, 0.14, u + v); W.claim(u, v, r * 0.8); },
    cairn(W, u, v) { const m = W.mesh, M = T(), z = Z(W, u, v); let zz = z; for (let i = 0; i < 5; i++) { const r = 1.3 - i * 0.2, h = 1.2 - i * 0.1; m.ball(u + (i % 2) * 0.15, v, zz + h * 0.9, r, h * 1.2, i % 2 ? '#a0968a' : '#8a8076', M.prock, 3, 7); zz += h * 1.9; } W.claim(u, v, 1.3); },
    // ---------- 洞穴 / 地底 ----------
    stalag(W, u, v, h = 8, o = {}) { const m = W.mesh, M = T(), z = Z(W, u, v); m.cyl(u, v, z, z + h, (o.r || 1.2), 0.08, o.col || '#6a6070', M.prock, 7); W.claim(u, v, 1); },
    crystal(W,u,v,o={}){
      const m=W.mesh,z=Z(W,u,v),c=o.col||'#82d9fb',s=o.s||1,d=PP.DIO.rng(193*u+7*v);
      for(let i=0;i<6;i++){
        const a=i*2.4+u,h=(i===0?11:3+d()*6)*s,r=(i===0?.94:.46+d()*.35)*s;
        const x=u+Math.cos(a)*(i?1.3:0)*s,y=v+Math.sin(a)*(i?1.3:0)*s;
        const lean=i===0?.27:.91,base=[x,y,z-.08],end=[x+Math.cos(a)*lean,y+Math.sin(a)*lean,z+h*.78];
        m.stem(base,end,r,r*.92,i%2?c:sh(c,1.24),T().pcrys,6);
        m.stem(end,[end[0]+Math.cos(a)*lean*.26,end[1]+Math.sin(a)*lean*.26,z+h],r*.92,.02,sh(c,1.53),T().pcrys,6);
      }
      W.light(u,v,z+5*s,{r:17*s,col:c,always:true});W.claim(u,v,1.9*s);
    },
    glowshroom(W,u,v,s=1,col='#40b89c'){
      const m=W.mesh,z=Z(W,u,v),M=T(),top=z+10*s;
      const pale=PP.DIO.mixh(col,'#e9fff1',.47),deep=PP.DIO.mixh(col,'#24315b',.52);
      m.cyl(u,v,z,z+s*5,1.17*s,.51*s,'#aa98d4',0,9);
      m.stem([u,v,z+5*s],[u+.55*s,v,top],.54*s,.77*s,'#e3cbff',0,8);
      m.cyl(u+.55*s,v,top-2.7*s,top-2.41*s,1.24*s,.55*s,'#c895e8',0,9);
      const cx=u+.58*s,r=4.3*s;
      m.cyl(cx,v,top-s,top,r*.35,r,deep,0,14);
      m.cyl(cx,v,top,top+.74*s,r,r*.93,pale,M.pcrys,14);
      m.ball(cx,v,top+.55*s,r*.95,3.8*s,col,M.pcrys,4,13,.07,u+v,true);
      for(let i=0;i<15;i++){
        const a=i*2.4,k=.25+.63*R(i+u),dx=Math.cos(a)*r,dy=Math.sin(a)*r;
        m.ball(cx+dx*k,v+dy*k,top+.56*s+Math.sqrt(1-k*k)*3.82*s,(.14+.32*R(v+i))*s,.31*s,pale,M.glow,2,5);
        m.stem([cx+dx*.3,v+dy*.3,top-.8*s],[cx+dx*.92,v+dy*.92,top-.1*s],.09,.14,pale,0,4);
        if(i%4===1)m.stem([cx+dx*.96,v+dy*.96,top],[cx+dx*.96,v+dy*.96,top-2.65*s],.12,.02,pale,M.glow,4);
      }
      W.light(cx,v,top,{r:19*s,col,always:true});W.claim(u,v,3*s);
    },
    rails(W, pts) { const m = W.mesh, M = T(); for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(len / 1.1), du = (b[0] - a[0]) / len, dv = (b[1] - a[1]) / len, pu = -dv, pv = du; for (let j = 0; j <= n; j++) { const t = j / n, u = a[0] + (b[0] - a[0]) * t, v = a[1] + (b[1] - a[1]) * t, z = Z(W, u, v); m.box(u - pu * 1.3 - 0.25, v - pv * 1.3 - 0.25, z, u + pu * 1.3 + 0.25, v + pv * 1.3 + 0.25, z + 0.35, '#5e3e2c', M.pplank); } for (const sgn of [-0.8, 0.8]) { const za = Z(W, ...a), zb = Z(W, ...b); m.quad([a[0] + pu * sgn - 0.1 * du, a[1] + pv * sgn, za + 0.35], [b[0] + pu * sgn, b[1] + pv * sgn, zb + 0.35], [b[0] + pu * sgn, b[1] + pv * sgn, zb + 0.75], [a[0] + pu * sgn, a[1] + pv * sgn, za + 0.75], '#808c94', M.metal); } } },
    minecart(W, u, v) { const m = W.mesh, M = T(), z = Z(W, u, v); m.box(u - 1.8, v - 1.3, z + 1, u + 1.8, v + 1.3, z + 4, '#5e5650', M.metal); m.box(u - 1.9, v - 1.4, z + 3.8, u + 1.9, v + 1.4, z + 4.2, '#3c3846', 0); m.ball(u, v, z + 4.2, 1.4, 1.6, '#74707e', M.prock, 3, 7); m.ball(u + 0.6, v, z + 4.6, 0.5, 0.7, '#88aae0', M.pcrys, 2, 5); for (const a of [u - 1.1, u + 1.1]) m.disc(a, v + 1.35, z + 0.9, 0.7, 'v', '#3c3846', 0, 8); W.claim(u, v, 1.8); },
    // ---------- 冰雪 ----------
    snowman(W, u, v) { const m = W.mesh, M = T(), z = Z(W, u, v); m.ball(u, v, z + 2, 1.9, 4.4, '#f4f8fc', M.psnow, 5, 10); m.ball(u, v, z + 7.6, 1.3, 3, '#f4f8fc', M.psnow, 5, 10); m.ball(u, v, z + 11.4, 0.95, 2.2, '#f4f8fc', M.psnow, 5, 10); m.box(u - 0.1, v + 0.8, z + 11.2, u + 0.1, v + 1.7, z + 11.6, '#e49a42', 0); for (const d of [-0.35, 0.35]) m.box(u + d - 0.1, v + 0.85, z + 12, u + d + 0.1, v + 0.95, z + 12.4, '#16141c', 0); m.cyl(u, v, z + 9.4, z + 10.2, 1.15, 1.15, '#c66252', M.cloth, 10); m.box(u + 0.5, v + 0.6, z + 9.2, u + 0.9, v + 1.0, z + 7, '#c66252', M.cloth); m.cyl(u, v, z + 12.9, z + 13.3, 1.2, 1.2, '#2e2a38', 0, 10); m.cyl(u, v, z + 13.3, z + 15, 0.75, 0.75, '#2e2a38', 0, 10); for (const s of [-1, 1]) m.quad([u + s * 1.1, v, z + 8], [u + s * 1.2, v, z + 8.2], [u + s * 3, v - 0.3, z + 10], [u + s * 2.9, v - 0.3, z + 10.2], '#5e3e2c', 0); W.claim(u, v, 2); },
    iceblock(W,u,v,s=1){
      const z=Z(W,u,v),m=W.mesh;
      for(let i=0;i<3;i++){
        const a=i*2.1+R(u),x=u+Math.cos(a)*s,y=v+Math.sin(a)*s,h=(2+R(v+i)*4.44)*s,r=(.97+R(i)*.73)*s;
        const pts=(f,k)=>Array.from({length:6},(_,j)=>[x+r*k*Math.cos(a+j*1.047)+.44*s*f,
          y+r*k*Math.sin(a+j*1.047),z+f*h+(.37*j%1)*s-.28*s]);
        const b=pts(0,1),c=pts(.81,.86),d=pts(1,.69);
        for(let j=0;j<6;j++){
          const k=(j+1)%6;
          m.quad(b[j],b[k],c[k],c[j],['#568bb3','#70b9d5','#79b3cd'][j%3],0);
          m.quad(c[j],c[k],d[k],d[j],j%2?'#d5eff8':'#b5ddec',0);
          m.tri(d[j],d[k],[x+.44*s,y,z+h+.36*s],'#f3fcff',0);
        }
      }
      W.claim(u,v,1.9*s);
    },
    iceberg(W, u, v, s = 1) { const m = W.mesh, M = T(), z = -1; m.ball(u, v, z, 3.4 * s, 8 * s, '#e6eef6', M.pice, 4, 7, 0.18, u); m.ball(u + 1, v - 1, z + 6 * s, 1.8 * s, 5 * s, '#f4f8fc', M.psnow, 3, 6, 0.15, v); },
    sled(W, u, v) { const m = W.mesh, M = T(), z = Z(W, u, v); m.box(u - 2.2, v - 1, z + 1, u + 2.2, v + 1, z + 1.5, '#c66252', M.pplank); for (const b of [v - 0.9, v + 0.9]) { m.box(u - 2.4, b - 0.12, z, u + 2.2, b + 0.12, z + 0.25, '#3c3846', 0); m.box(u + 2.2, b - 0.12, z, u + 2.5, b + 0.12, z + 1.6, '#3c3846', 0); } m.box(u - 1.6, v - 0.1, z + 0.25, u - 1.3, v + 0.1, z + 1, '#3c3846', 0); m.box(u + 1.3, v - 0.1, z + 0.25, u + 1.6, v + 0.1, z + 1, '#3c3846', 0); },
    // ---------- 浮空岛 ----------
    floatrock(W, u, v, z, r = 2) { const m = W.mesh, M = T(); m.ball(u, v, z, r, r * 1.2, '#6aa848', M.pgrass, 4, 9); m.cyl(u, v, z - r * 0.4, z - r * 3.6, r * 0.96, 0.1, '#8a7a6a', M.prock, 8); },
    fountain(W, u, v) { const m = W.mesh, M = T(), z = Z(W, u, v); m.cyl(u, v, z, z + 2.4, 3.6, 3.6, '#b8ae9e', M.pstone, 14, true, '#a0968a'); m.cyl(u, v, z + 2.2, z + 2.3, 3.1, 3.1, '#5ea8bc', M.pwater, 14); m.cyl(u, v, z + 2.3, z + 6, 0.6, 0.5, '#b8ae9e', M.pstone, 8); m.cyl(u, v, z + 6, z + 7, 1.6, 1.8, '#b8ae9e', M.pstone, 10); m.cyl(u, v, z + 6.9, z + 7, 1.5, 1.5, '#5ea8bc', M.pwater, 10); W.fx.push({ k: 'fountain', u, v, z: z + 7.4 }); W.claim(u, v, 3.6); },
    telescope(W, u, v) { const m = W.mesh, M = T(), z = Z(W, u, v); for (const a of [0, 2.1, 4.2]) m.quad([u, v, z + 6], [u + 0.2, v, z + 6], [u + Math.cos(a) * 2, v + Math.sin(a) * 2, z], [u + Math.cos(a) * 2 - 0.2, v + Math.sin(a) * 2, z], '#5e3e2c', 0); const a = [u - 2, v + 1, z + 4.5], b = [u + 2.4, v - 1.2, z + 9]; for (let i = 0; i < 8; i++) { const t = i / 8, t2 = (i + 1) / 8, r = 0.5 + t * 0.35; m.box(a[0] + (b[0] - a[0]) * t - r, a[1] + (b[1] - a[1]) * t - r, a[2] + (b[2] - a[2]) * t - r * 0.8, a[0] + (b[0] - a[0]) * t2 + r, a[1] + (b[1] - a[1]) * t2 + r, a[2] + (b[2] - a[2]) * t2 + r * 0.8, i === 7 ? '#c89e6c' : '#c8a050', M.metal); } W.claim(u, v, 2); },
    balloon(W, u, v, z, o = {}) { const m = W.mesh, M = T(), c = o.col || '#c66252'; for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; m.ball(u, v, z, 4.2, 9.5, i % 2 ? c : '#f8d872', 0, 6, 12); break; } for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; m.quad([u + Math.cos(a) * 4.2, v + Math.sin(a) * 4.2, z - 1], [u + Math.cos(a) * 4.25, v + Math.sin(a) * 4.25, z - 1.5], [u + Math.cos(a) * 1.2, v + Math.sin(a) * 1.2, z - 8], [u + Math.cos(a) * 1.15, v + Math.sin(a) * 1.15, z - 8], '#3c3846', 0); } m.box(u - 1.4, v - 1.4, z - 11, u + 1.4, v + 1.4, z - 8, '#9e744c', M.pthatch); for (let i = 0; i < 4; i++) m.cyl(u, v, z - 6 + i * 3.5, z - 5.6 + i * 3.5, 4.25 * Math.sin(Math.acos(Math.min(1, Math.abs(-6 + i * 3.5) / 9.5))) + 0.05, 4.25 * Math.sin(Math.acos(Math.min(1, Math.abs(-5.6 + i * 3.5) / 9.5))) + 0.05, '#f8d872', 0, 12, false); },
    birdhouse(W, u, v) { const m = W.mesh, M = T(), z = Z(W, u, v); m.box(u - 0.15, v - 0.15, z, u + 0.15, v + 0.15, z + 9, '#5e3e2c', 0); m.box(u - 1, v - 1, z + 9, u + 1, v + 1, z + 11.4, '#5ea8bc', M.pplank); m.gable(u - 1, v - 1, u + 1, v + 1, z + 11.4, 1.6, 'u', '#c66252', M.proof, 0.3); m.disc(u, v + 1.02, z + 10.3, 0.35, 'v', '#16141c', 0, 8); W.perches.push([u, v, z + 13]); },
    // ---------- 魔法学院 ----------
    tower(W, u, v, r = 3, h = 26, o = {}) { const m = W.mesh, M = T(), z = Z(W, u, v); m.cyl(u, v, z, z + h, r, r * 0.95, o.wall || '#b8ae9e', M.pstone, 12); m.cyl(u, v, z + h, z + h + 1, r * 1.12, r * 1.12, '#8a8076', M.pstone, 12); const rh = o.rh || r * 4.2; m.cyl(u, v, z + h + 1, z + h + 1 + rh, r * 1.2, 0.05, o.roof || '#3a5090', M.proof, 12); if (W.snowy) m.cyl(u, v, z + h + 1, z + h + 1 + rh * 0.5, r * 1.24, r * 0.62, '#f4f8fc', M.psnow, 12); m.box(u - 0.08, v - 0.08, z + h + 1 + rh, u + 0.08, v + 0.08, z + h + 4 + rh, '#3c3846', 0); W.fx.push({ k: 'flag', u, v, z: z + h + 4 + rh, col: o.flag || '#c66252', w: 6, h: 3 });
      for (let i = 0; i < (o.wins || 3); i++) { const zz = z + 5 + i * (h - 8) / Math.max(1, (o.wins || 3) - 1 || 1); m.win('v', u - 0.6, u + 0.6, zz, zz + 3.6, v + r * 0.93, { frame: '#5e5650', arch: true, glass: o.glass || '#88aae0' }); m.win('u', v - 0.6, v + 0.6, zz + 1.5, zz + 5, u + r * 0.93, { frame: '#5e5650', arch: true, glass: o.glass || '#88aae0' }); W.light(u, v + r, zz + 2, { r: 4, col: '#ffd890', w: 1, h: 2 }); }
      if (o.door) { m.box(u - 1.2, v + r * 0.85, z, u + 1.2, v + r * 1.0, z + 6.5, '#5e3e2c', M.pplank); m.disc(u, v + r * 0.98, z + 6.5, 1.2, 'v', '#5e3e2c', M.pplank, 8); } W.claim(u, v, r + 0.5); return z + h; },
    wall(W, u0, v0, u1, v1, h = 9, o = {}) { const m = W.mesh, M = T(), z = Math.min(Z(W, u0, v0), Z(W, u1, v1)), w = 0.9, len = Math.hypot(u1 - u0, v1 - v0), du = (u1 - u0) / len, dv = (v1 - v0) / len; m.box(Math.min(u0, u1) - (dv ? w : 0), Math.min(v0, v1) - (du ? w : 0), z, Math.max(u0, u1) + (dv ? w : 0), Math.max(v0, v1) + (du ? w : 0), z + h, o.col || '#b8ae9e', M.pstone); const n = Math.floor(len / 1.6); for (let i = 0; i < n; i += 2) { const u = u0 + du * (i + 0.5) * 1.6, v = v0 + dv * (i + 0.5) * 1.6; m.box(u - 0.8 * Math.abs(du) - (dv ? w : 0), v - 0.8 * Math.abs(dv) - (du ? w : 0), z + h, u + 0.8 * Math.abs(du) + (dv ? w : 0), v + 0.8 * Math.abs(dv) + (du ? w : 0), z + h + 1.6, o.col || '#b8ae9e', M.pstone); } for (let v = Math.floor(Math.min(v0, v1)) - 1; v <= Math.ceil(Math.max(v0, v1)) + 1; v++) for (let u = Math.floor(Math.min(u0, u1)) - 1; u <= Math.ceil(Math.max(u0, u1)) + 1; u++) if (W.ok(u, v)) W.busy[W.i(u, v)] = 1; },
    hall(W,u0,v0,u1,v1,o={}) {
      const m=W.mesh,M=T(),z=Z(W,u0,v0),h=o.h||18,top=z+h,rh=o.rh||9,cx=o.door??(u0+u1)*.5;
      const lime='#eddbb7',stone='#a49a8d',oak='#583846',roof=W.snowy?'#eff8fb':o.roof||'#375787',tile=W.snowy?M.psnow:M.proof;
      m.box(u0-.28,v0-.2,z,u1+.28,v1+.26,z+3.25,stone,M.pstone);
      m.box(u0,v0,z+3.2,u1,v1,top,lime,M.plaster);
      m.box(u0-.19,v0-.18,top-1.3,u1+.19,v1+.2,top,oak,M.pplank);
      P.tiledRoof(W,u0,v0,u1,v1,top,rh,'u',roof,.72,lime,M.plaster);
      P.timber(W,u0,v0,u1,v1,z,h,rh,'u',oak);
      for(const i of [-1,1]){
        for(let j=0;j<3;j++){
          const x=cx+i*(4.02+j*3.24);
          m.box(x-.36,v1-.02,z,x+.36,v1+.66,top-.62,stone,M.pstone);
          m.box(x-.54,v1-.03,z,x+.54,v1+.82,z+3.8,stone,M.pstone);
          if(j===2)continue;
          const a=x+i*1.57;
          m.win('v',a-.81,a+.81,z+5,z+12.88,v1,{frame:oak,arch:true,glass:j?'#6584b8':'#65a39f'});
          m.disc(a,v1+.26,z+12.82,.8,'v',oak,M.pplank,9);
          m.disc(a,v1+.31,z+12.82,.57,'v','#81bcba',M.glass,9);
          W.light(a,v1+.37,z+9,{r:6,col:'#ffd890',w:1,h:3});
        }
      }
      for(const y of [v0+2.67,v1-2.67])m.win('u',y-.68,y+.68,z+5,z+12.61,u1,{arch:true,frame:oak});
      // 挑出一间带花窗的钟厅，门楣与钟盘错层。左侧屋顶上另起一间敞开的铜钟亭。
      const y=v1+1.66;
      m.box(cx-3.56,v1-.8,z,cx+3.56,y,z+22.76,lime,M.plaster);
      P.tiledRoof(W,cx-3.64,v1-3.76,cx+3.64,y,z+22.76,10.17,'v',roof,.66,lime,M.plaster);
      P.timber(W,cx-3.56,v1-.8,cx+3.56,y,z,22.76,10.17,'v',oak);
      for(const i of [-1,1]){
        m.box(cx+i*3.38-.26,y-.19,z,cx+i*3.38+.26,y+.41,z+22.6,stone,M.pstone);
        m.box(cx+i*3.35-.41,y-.22,z,cx+i*3.35+.41,y+.57,z+5.3,stone,M.pstone);
        m.box(cx+i*2.22-.16,y,z+6.8,cx+i*2.22+.16,y+.95,z+7.12,oak);
        P.lantern(W,cx+i*2.22,y+.69,z+5.06);
      }
      m.box(cx-1.61,y-.2,z,cx+1.61,y+.32,z+5.53,oak,M.pplank);
      m.disc(cx,y+.27,z+5.53,1.58,'v',oak,M.pplank,14);
      m.disc(cx,y+.37,z+5.42,1.32,'v','#834437',M.pplank,14);
      m.box(cx-1.32,y+.28,z,cx+1.32,y+.4,z+5.41,'#834437',M.pplank);
      m.box(cx-.12,y+.37,z,cx+.12,y+.53,z+8.61,oak);
      const bx=cx-6.53,by=(v0+v1)*.5,bz=top+rh;
      m.cyl(bx,by,bz-5.21,bz+1.35,2.03,1.71,stone,M.pstone,8);
      m.cyl(bx,by,bz+1.35,bz+2.08,2.18,2.18,oak,M.pplank,8);
      for(const i of [-1,1])for(const j of [-1,1])m.box(bx+i*1.28-.15,by+j*1.28-.15,bz+2.04,bx+i*1.28+.15,by+j*1.28+.15,bz+8.46,oak,M.pplank);
      m.cyl(bx,by,bz+3.16,bz+7.64,.97,.46,'#dc9e4e',M.metal,11);
      m.cyl(bx,by,bz+2.9,bz+3.42,1.14,.98,'#f4c26a',M.metal,11);
      m.cyl(bx,by,bz+7.5,bz+8.9,2.24,2.44,oak,M.pplank,8);
      m.cyl(bx,by,bz+8.8,bz+15.6,2.44,.07,W.snowy?roof:'#3b796f',tile,8);
      m.cyl(bx,by,bz+15.5,bz+17.12,.17,.07,'#dfad69',M.metal,6);
      W.fx.push({k:'chime',u:cx,v:y+.44,z:z+16.72});
      W.light(bx,by,bz+5,{r:6});
      for(let v=Math.floor(v0)-1;v<=Math.ceil(v1)+1;v++)for(let u=Math.floor(u0)-1;u<=Math.ceil(u1)+1;u++)if(W.ok(u,v))W.busy[W.i(u,v)]=1;
    },
    pedestal(W, u, v, o = {}) { const m = W.mesh, M = T(), z = Z(W, u, v); m.box(u - 0.9, v - 0.9, z, u + 0.9, v + 0.9, z + 1, '#a0968a', M.pstone); m.cyl(u, v, z + 1, z + 5, 0.55, 0.55, '#b8ae9e', M.pstone, 8); m.box(u - 0.8, v - 0.8, z + 5, u + 0.8, v + 0.8, z + 5.6, '#a0968a', M.pstone); m.ball(u, v, z + 7, 0.9, 1.6, o.col || '#64d4b4', M.pcrys, 5, 10); W.light(u, v, z + 7, { r: 7, col: o.col || '#64d4b4', always: true }); W.claim(u, v, 1); },
    bookstack(W, u, v) { const m = W.mesh, z = Z(W, u, v); let zz = z; for (let i = 0; i < 5; i++) { const c = ['#90363a', '#3a5090', '#22786e', '#c87a44', '#5a4484'][i]; m.box(u - 1 + (i % 2) * 0.2, v - 0.7, zz, u + 1 + (i % 2) * 0.2, v + 0.7, zz + 0.7, c, 0); m.box(u - 0.95 + (i % 2) * 0.2, v - 0.75, zz + 0.1, u + 0.95 + (i % 2) * 0.2, v + 0.75, zz + 0.6, '#f4e2bc', 0); zz += 0.7; } },
    cauldron(W, u, v) { const m = W.mesh, M = T(), z = Z(W, u, v); m.ball(u, v, z + 2.2, 1.9, 2.8, '#2e2a38', M.metal, 5, 10); m.cyl(u, v, z + 3.8, z + 3.9, 1.5, 1.5, '#64d4b4', M.glow, 10); for (const a of [0, 2.1, 4.2]) m.box(u + Math.cos(a) * 1.3 - 0.15, v + Math.sin(a) * 1.3 - 0.15, z, u + Math.cos(a) * 1.3 + 0.15, v + Math.sin(a) * 1.3 + 0.15, z + 1, '#2e2a38', 0); W.fx.push({ k: 'bubbles', u, v, z: z + 4, n: 4, h: 14, sp: 0.35 }); W.fx.push({ k: 'steam', u, v, z: z + 4.5, col: '#9aeccc' }); W.light(u, v, z + 4, { r: 8, col: '#64d4b4', always: true }); W.claim(u, v, 2); },
  });
  // 两种只在动画里画的东西：喷泉的水花
  PP.DIO_FX_EXTRA = true;
})();
