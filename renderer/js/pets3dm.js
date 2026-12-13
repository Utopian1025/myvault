// 浮岛与野外的动物。局部坐标 +X 朝鼻、Z 朝上，模板按实际品种、毛色和姿势生成。
// 颅骨、肋弓和腿根放样后加上肌肉、卷毛和色带。走路直接驱动共边顶点，斜坡按足底取样。
(function loadPets3dm(inWorker=false) {
  const PP = (window.PP = window.PP || {});
  const palette = new Map();
  const hex = (h) => { if (palette.has(h)) return palette.get(h); const n = parseInt(String(h || '#888888').slice(1), 16); const rgb = [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; if (palette.size < 512) palette.set(h, rgb); return rgb; };
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nrm = (a) => { const l = Math.sqrt(a[0]*a[0]+a[1]*a[1]+a[2]*a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const MAT = () => PP.g3.MAT;
  function T() { return { P: [], N: [], C: [], M: [], I: [], ids: new Map() }; }
  // 只复用生成器明确共享的位置；薄翼两面的法线相反，不能合并。
  function vertex(t, p, n, c) {
    const i = t.ids.get(p);
    if (i !== undefined && t.N[i] === n) {
      const v = t.C[i];
      if (v === c || (v[0] === c[0] && v[1] === c[1] && v[2] === c[2])) return i;
    }
    const id = t.P.length;
    t.ids.set(p,id); t.P.push(p); t.N.push(n); t.C.push(c);
    return id;
  }
  function push(t, a, b, c, na, nb, nc, ca, cb, cc, m) {
    t.I.push(vertex(t,a,na,ca),vertex(t,b,nb,cb),vertex(t,c,nc,cc)); t.M.push(m);
  }
  /* 椭球（可以绕 y 轴转一个角 pitch，可以按方向上色）；rot 可选 */
  const directions = new Map();
  function sphereGrid(la, lo) {
    const key = la + '/' + lo;
    if (directions.has(key)) return directions.get(key);
    const grid = [];
    for (let i = 0; i <= la; i++) {
      const ph = -Math.PI / 2 + (i / la) * Math.PI;
      for (let j = 0; j <= lo; j++) {
        const th = (j / lo) * 6.2832;
        grid.push([Math.cos(ph)*Math.cos(th), Math.cos(ph)*Math.sin(th), Math.sin(ph)]);
      }
    }
    directions.set(key, grid);
    return grid;
  }
  function ell(t, c, r, cf, m, la = 8, lo = 14, pitch = 0, yaw = 0) {
    const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw), R = (v) => { const x1 = v[0] * cp - v[2] * sp, z1 = v[0] * sp + v[2] * cp; return [x1 * cy - v[1] * sy, x1 * sy + v[1] * cy, z1]; };
    const grid = sphereGrid(la, lo), G = [];
    for (let i = 0; i <= la; i++) { const row = []; for (let j = 0; j <= lo; j++) { const d = grid[i*(lo+1)+j], q = R([d[0] * r[0], d[1] * r[1], d[2] * r[2]]), n = nrm(R([d[0] / r[0], d[1] / r[1], d[2] / r[2]])); row.push([[c[0] + q[0], c[1] + q[1], c[2] + q[2]], n, cf(d)]); } G.push(row); }
    for (let i = 0; i < la; i++) for (let j = 0; j < lo; j++) { const A = G[i][j], B = G[i][j + 1], C = G[i + 1][j + 1], D = G[i + 1][j]; push(t, A[0], B[0], C[0], A[1], B[1], C[1], A[2], B[2], C[2], m); push(t, A[0], C[0], D[0], A[1], C[1], D[1], A[2], C[2], D[2], m); }
  }
  /* 管子（腿、尾巴、脖子）：沿一串点，两头粗细不同，头尾封圆 */
  function tube(t, pts, r0, r1, col, m, n = 8, axis = null, profile = null) {
    // 曲线插值让尾巴、手臂和腿的连接连续，避免几段圆柱拼出的折角。
    if (pts.length > 2) { const src=pts, smooth=[]; for(let i=0;i<src.length-1;i++)for(let j=0;j<3;j++){
      const u=j/3,a=src[Math.max(0,i-1)],b=src[i],c=src[i+1],d=src[Math.min(src.length-1,i+2)];
      smooth.push(b.map((v,k)=>.5*((2*v)+(-a[k]+c[k])*u+(2*a[k]-5*v+4*c[k]-d[k])*u*u+(-a[k]+3*v-3*c[k]+d[k])*u*u*u)));
    }smooth.push(src[src.length-1]);pts=smooth;}
    let frame=axis;
    const rings = pts.map((p, i) => { const q = pts[Math.min(pts.length - 1, i + 1)], o = pts[Math.max(0, i - 1)], d = nrm(sub(q, o)), up = (frame && Math.abs(frame[0]*d[0]+frame[1]*d[1]+frame[2]*d[2])<.999 ? frame : null) || (Math.abs(d[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]), x = nrm(cross(up, d)), y = frame = cross(d, x), r = profile ? profile(i/(pts.length-1)) : r0 + (r1 - r0) * i / (pts.length - 1); return Array.from({ length: n }, (_, k) => { const a = (k / n) * 6.2832, dir = [x[0] * Math.cos(a) + y[0] * Math.sin(a), x[1] * Math.cos(a) + y[1] * Math.sin(a), x[2] * Math.cos(a) + y[2] * Math.sin(a)]; return [[p[0] + dir[0] * r, p[1] + dir[1] * r, p[2] + dir[2] * r], dir]; }); });
    const cc = typeof col === 'function' ? col : () => col; for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < n; k++) { const k2 = (k + 1) % n, A = rings[i][k], B = rings[i][k2], C = rings[i + 1][k2], D = rings[i + 1][k], ca = cc(i / (rings.length - 1)), cb = cc((i + 1) / (rings.length - 1)); push(t, A[0], B[0], C[0], A[1], B[1], C[1], ca, ca, cb, m); push(t, A[0], C[0], D[0], A[1], C[1], D[1], ca, cb, cb, m); }
    if(r1>.012)ell(t, pts[pts.length - 1], [r1, r1, r1], () => cc(1), m, 4, 8);
  }
  /* 每个物种的身体结构：plan（身形）、ear（耳朵）、tail（尾巴）、snout（嘴多长）、legs（腿多长）、extra（鬃毛、角、驼峰、刺……） */
  const SP = {
    cat: { plan: 'quad', ear: 'point', tail: 'long', snout: 0.1, legs: 0.42, head: 0.3 }, dog: { plan: 'quad', ear: 'point', tail: 'curled', snout: 0.2, legs: 0.48, head: 0.31 }, fox: { plan: 'quad', ear: 'big', tail: 'bushy', snout: 0.24, legs: 0.42, head: 0.28 },
    rabbit: { plan: 'quad', ear: 'long', tail: 'puff', snout: 0.08, legs: 0.28, head: 0.3, fat: 1.25 }, arctichare: { plan: 'quad', ear: 'long', tail: 'puff', snout: 0.08, legs: 0.3, head: 0.28, fat: 1.15 },
    hamster: { plan: 'round', ear: 'round', tail: 'none' }, marmot: { plan: 'round', ear: 'round', tail: 'short' }, pig: { plan: 'quad', ear: 'flop', tail: 'curl', snout: 0.14, disc: 1, legs: 0.3, head: 0.32, fat: 1.35 },
    capybara: { plan: 'quad', ear: 'tiny', tail: 'none', snout: 0.22, legs: 0.3, head: 0.34, fat: 1.3, blunt: 1 }, hedgehog: { plan: 'round', ear: 'round', tail: 'none', quills: 1, snout: 0.16 }, porcupine: { plan: 'round', ear: 'round', tail: 'short', quills: 1.5, snout: 0.14 },
    dragon: { plan: 'quad', ear: 'horn', tail: 'long', snout: 0.22, legs: 0.42, head: 0.3, wings: 1, spikes: 1 }, lion: { plan: 'quad', ear: 'round', tail: 'tuft', snout: 0.16, legs: 0.52, head: 0.34, mane: 1 }, tiger: { pattern: 'tiger', plan: 'quad', ear: 'round', tail: 'long', snout: 0.16, legs: 0.5, head: 0.33 },
    snowleopard: { pattern: 'leopard', plan: 'quad', ear: 'round', tail: 'bushy', snout: 0.13, legs: 0.46, head: 0.3 }, polarbear: { plan: 'quad', ear: 'round', tail: 'short', snout: 0.22, legs: 0.48, head: 0.32, fat: 1.35 }, brownbear: { plan: 'quad', ear: 'round', tail: 'short', snout: 0.22, legs: 0.48, head: 0.33, fat: 1.35 },
    arcticfox: { plan: 'quad', ear: 'point', tail: 'bushy', snout: 0.2, legs: 0.4, head: 0.28 }, fennec: { plan: 'quad', ear: 'huge', tail: 'bushy', snout: 0.18, legs: 0.4, head: 0.27 }, zebra: { plan: 'quad', ear: 'point', tail: 'tuft', snout: 0.36, legs: 0.78, head: 0.32, neck: .47, long:1.18, stripes: 1, mane: 0.4 },
    antelope: { plan: 'quad', ear: 'point', tail: 'short', snout: 0.3, legs: 0.85, head: 0.26, neck: 0.8, horns: 'long' }, hippo: { plan: 'quad', ear: 'tiny', tail: 'short', snout: 0.34, legs: 0.32, head: 0.42, fat: 1.6, blunt: 1 }, cow: { plan: 'quad', ear: 'side', tail: 'tuft', snout: 0.3, legs: 0.7, head: 0.32, fat: 1.25, horns: 'short' },
    yak: { plan: 'quad', ear: 'side', tail: 'tuft', snout: 0.28, legs: 0.6, head: 0.32, fat: 1.35, horns: 'curve', shag: 1 }, alpaca: { plan: 'quad', ear: 'point', tail: 'short', snout: 0.16, legs: 0.7, head: 0.24, neck: 1.6, wool: 1 }, deer: { plan: 'quad', ear: 'side', tail: 'short', snout: 0.28, legs: 0.85, head: 0.26, neck: 0.9, horns: 'antler' },
    sheep: { plan: 'quad', ear: 'side', tail: 'short', snout: 0.2, legs: 0.42, head: 0.26, wool: 1, fat: 1.3 }, camel: { plan: 'quad', ear: 'tiny', tail: 'tuft', snout: 0.32, legs: 0.95, head: 0.26, neck: 1.3, hump: 1 }, otter: { plan: 'quad', ear: 'tiny', tail: 'thick', snout: 0.12, legs: 0.22, head: 0.26, long: 1.24 },
    meerkat: { plan: 'upright', ear: 'tiny', tail: 'long', snout: 0.14 }, monkey: { plan: 'upright', ear: 'side', tail: 'long', snout: 0.08 }, bat: { plan: 'round', ear: 'big', tail: 'none', wings: 1 }, seal: { plan: 'blob', ear: 'none' }, octopus: { plan: 'octo' },
    chick: { plan: 'bird', beak: 'short', wing: 0.6 }, duck: { plan: 'bird', beak: 'flat', wing: 0.8 }, penguin: { plan: 'bird', beak: 'short', upright: 1, wing: 0.9 }, parrot: { plan: 'bird', beak: 'hook', wing: 0.9, tailf: 1 }, seagull: { plan: 'bird', beak: 'long', wing: 1.1 }, albatross: { plan: 'bird', beak: 'long', wing: 1.3 },
    frog: { aqua: 'frog' }, turtle: { aqua: 'turtle' }, crab: { aqua: 'crab' }, shark: { aqua: 'shark' }, gardeneel: { aqua: 'gardeneel' },
  };
  const TAU=Math.PI*2;
  const sat=x=>Math.max(0,Math.min(1,x)), bell=x=>Math.exp(-x*x);
  // 共享边拓扑。肩、胯、颈从躯干的开口继续放样，邻接松弛和面积加权法线跨越接边。
  function skin(t){
    const points=[],faces=[];
    const point=(p,c,part,relax=1)=>{
      const v={p,c,n:[0,0,0],links:[],part,relax};points.push(v);return v;
    };
    function face(a,b,c,d){
      faces.push([a,b,c,d]);
      a.links.push(b,d); b.links.push(c,a); c.links.push(d,b); d.links.push(a,c);
    }
    function triangle(a,b,c){
      faces.push([a,b,c]);
      a.links.push(b,c);b.links.push(c,a);c.links.push(a,b);
    }
    function link(A,B){
      for(let j=0;j<A.length;j++){
        const k=(j+1)%A.length;
        if(B.length===2*A.length){
          // 颈面共边，面部多一倍经线。过渡圈保持流形，不留 T 字缝。
          triangle(A[j],A[k],B[j*2+1]);
          triangle(A[k],B[k*2],B[j*2+1]);
          triangle(A[j],B[j*2+1],B[j*2]);
        }else face(A[j],A[k],B[k],B[j]);
      }
    }
    function ring(n,fn,prev){
      const row=Array.from({length:n},(_,i)=>fn(i*TAU/n,i));
      if(prev)link(prev,row);
      return row;
    }
    function bake(iter=1,finish,ink){
      for(let k=0;k<iter;k++){
        for(const v of points){
          if(!v.links.length||!v.relax)continue;
          let x=0,y=0,z=0;
          for(const u of v.links){x+=u.p[0];y+=u.p[1];z+=u.p[2];}
          const n=v.links.length,w=.45*v.relax,p=v.p;
          v.q=[p[0]+(x/n-p[0])*w,p[1]+(y/n-p[1])*w,p[2]+(z/n-p[2])*w];
        }
        for(const v of points)if(v.q)v.p=v.q;
      }
      if(finish)for(const v of points)if(v.links.length)finish(v);
      for(const f of faces){
        // 四边形对角线的叉积。模板首次生成时避免为每个面临时分配三个数组。
        const a=f[0].p,b=f[1].p,c=f[2].p,d=(f[3]||f[0]).p;
        const ax=c[0]-a[0],ay=c[1]-a[1],az=c[2]-a[2],bx=d[0]-b[0],by=d[1]-b[1],bz=d[2]-b[2];
        const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx;
        for(const v of f){v.n[0]+=x;v.n[1]+=y;v.n[2]+=z;}
      }
      for(const v of points){
        v.n=nrm(v.n);
        if(v.outward)v.n=nrm(mix(v.n,v.outward,.618));
        if(v.part&&t.rig)t.rig.tags.set(v.p,v.part);
      }
      const emit=(a,b,c)=>push(t,a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,MAT().flat);
      const fleece=ink?.fleece?new Set(points.filter(v=>v.uv&&v.links.length)):null;
      // 只在跨越花纹的边上补一次采样。两侧复用同一个位置和法线，边界不能留缝。
      const middle=(a,b,depth)=>{
        if(!a.uv||!b.uv)return;
        if(a.extra?.has(b))return a.extra.get(b);
        const contrast=Math.abs(a.c[0]-b.c[0])+Math.abs(a.c[1]-b.c[1])+Math.abs(a.c[2]-b.c[2]);
        // 只有花纹边界加密。第二层沿色差最大的方向逼近轮廓，两侧三角形始终共享补点。
        if(fleece?depth:contrast<(depth?.78:.241)&&(!a.fine&&!b.fine||depth))return;
        const uv=mix(a.uv,b.uv,.5),col=fleece?mix(a.c,b.c,.5):ink(...uv);
        const err=Math.abs(col[0]-.5*(a.c[0]+b.c[0]));
        if(!fleece&&contrast<(depth?1.034:.421)&&err<(depth?.152:.063))return;
        const v={p:mix(a.p,b.p,.5),n:nrm(mix(a.n,b.n,.5)),c:col,uv,part:a.part||b.part};
        if(fleece)fleece.add(v);
        if(a.part?.kind==='spine'&&b.part?.kind==='spine'&&a.part!==b.part){
          v.part=t.rig.stations.get(uv[0]);
          if(!v.part)t.rig.stations.set(uv[0],v.part={kind:'spine',x:uv[0]});
        }
        (a.extra||(a.extra=new Map())).set(b,v);
        (b.extra||(b.extra=new Map())).set(a,v);
        if(t.rig)t.rig.tags.set(v.p,v.part);
        return v;
      };
      const again=(a,b,c)=>tri(a,b,c,1),detail=(a,b,c)=>tri(a,b,c,2);
      const tri=ink?(a,b,c,depth=0)=>{
        if(!a.uv&&!b.uv&&!c.uv){emit(a,b,c);return;}
        const e=middle(a,b,depth),f=middle(b,c,depth),h=middle(c,a,depth);
        const put=!depth?again:depth===1&&ink.refine?detail:emit;
        if(e&&f&&h){put(a,e,h);put(b,f,e);put(c,h,f);put(e,f,h);return;}
        if(e&&f){put(e,b,f);put(a,e,c);put(e,f,c);return;}
        if(f&&h){put(f,c,h);put(b,f,a);put(f,h,a);return;}
        if(h&&e){put(h,a,e);put(c,h,b);put(h,e,b);return;}
        if(e){put(a,e,c);put(e,b,c);return;}
        if(f){put(b,f,a);put(f,c,a);return;}
        if(h){put(c,h,b);put(h,a,b);return;}
        emit(a,b,c);
      }:emit;
      const start=t.I.length;
      for(const f of faces){tri(f[0],f[1],f[2]);if(f[3])tri(f[0],f[2],f[3]);}
      if(fleece){
        // 绒面和身体共用顶点，卷曲后重新计算面积加权法线。腿根、尾根和脖子的接缝仍然闭合。
        const ids=new Set(),averages=new Map();
        for(const v of fleece){
          const i=t.ids.get(v.p);if(i==null)continue;
          ink.fleece(v);ids.add(i);averages.set(i,[0,0,0]);
        }
        for(let i=start;i<t.I.length;i+=3){
          const ia=t.I[i],ib=t.I[i+1],ic=t.I[i+2];
          if(!ids.has(ia)&&!ids.has(ib)&&!ids.has(ic))continue;
          const a=t.P[ia],n=cross(sub(t.P[ib],a),sub(t.P[ic],a));
          for(const index of [ia,ib,ic]){
            const sum=averages.get(index);if(!sum)continue;
            sum[0]+=n[0];sum[1]+=n[1];sum[2]+=n[2];
          }
        }
        for(const [index,sum] of averages)t.N[index]=nrm(mix(nrm(sum),t.N[index],.197));
      }
    }
    return {point,ring,face,triangle,link,bake};
  }
  // 横截面为 [高、前后中心、前后半径、左右半径]，允许逐圈塑形。
  function loft(t,rows,paint,n=24,shape){
    const g=skin(t);let row,first;
    for(const [i,[z,x,r,w]] of rows.entries()){
      row=g.ring(n,a=>{
        const c=Math.cos(a),s=Math.sin(a),p=[x+r*c,w*s,z];
        if(shape)shape(p,c,s,i,a);
        return g.point(p,paint(p,c,s,i,a));
      },row);
      if(i===0)first=row;
    }
    // 收束到极点，避免平滑把头顶和脚底的末圈扩大成开口。
    for(const [edge,sign] of [[first,-1],[row,1]]){
      const center=[0,0,0];
      for(const v of edge)for(let k=0;k<3;k++)center[k]+=v.p[k]/edge.length;
      const v=g.point(center,edge[0].c,null,0);
      for(let i=0;i<edge.length;i++){
        const a=edge[i],b=edge[(i+1)%edge.length];
        if(sign>0)g.triangle(a,b,v);else g.triangle(b,a,v);
      }
    }
    g.bake(2);
  }
  // 半身长、腰围半径、胸深、腿长、头前伸、头抬高、臀/肩增量、腰窝、掌宽、跗关节折角。
  // 独立截面和骨点取代按统一胖瘦倍率缩放。
  const anatomy=new Map([
    [SP.cat,        [.503,.207,.201,.322,.097,.313,.202,.216,.129,.081,.067]],
    [SP.dog,        [.544,.249,.253,.358,.113,.356,.143,.243,.138,.097,.096]],
    [SP.fox,        [.546,.187,.207,.377,.142,.278,.144,.253,.204,.063,.108]],
    [SP.arcticfox,  [.456,.266,.256,.216,.093,.238,.235,.218,.052,.097,.051]],
    [SP.fennec,     [.419,.171,.187,.278,.128,.239,.192,.154,.146,.059,.086]],
    [SP.rabbit,     [.375,.264,.254,.149,.093,.238,.332,.033,-.032,.087,.046]],
    [SP.arctichare, [.489,.214,.229,.249,.145,.265,.351,.083,.115,.083,.095]],
    [SP.pig,        [.511,.306,.305,.228,.076,.192,.189,.135,-.081,.079,.047]],
    [SP.capybara,   [.584,.281,.281,.276,.107,.191,.232,.126,-.033,.081,.057]],
    [SP.otter,      [.542,.227,.195,.151,.081,.169,.088,.119,.039,.071,.038]],
    [SP.dragon,     [.482,.267,.284,.278,.134,.382,.235,.223,.087,.104,.108]],
    [SP.lion,       [.627,.268,.302,.412,.168,.321,.106,.327,.184,.117,.111]],
    [SP.tiger,      [.687,.296,.297,.378,.162,.253,.206,.337,.109,.124,.104]],
    [SP.snowleopard,[.615,.252,.242,.315,.137,.216,.391,.221,.163,.127,.142]],
    [SP.polarbear,  [.652,.308,.304,.342,.176,.159,.201,.146,-.046,.132,.052]],
    [SP.brownbear,  [.584,.334,.326,.309,.138,.217,.193,.334,-.036,.141,.043]],
    [SP.zebra,      [.659,.247,.273,.584,.198,.265,.252,.234,.081,.073,.091]],
    [SP.antelope,   [.634,.179,.216,.634,.195,.238,.227,.265,.229,.052,.115]],
    [SP.deer,       [.603,.226,.254,.509,.107,.267,.248,.231,.181,.061,.141]],
    [SP.hippo,      [.617,.401,.375,.244,.128,.154,.129,.164,-.097,.139,.032]],
    [SP.cow,        [.682,.333,.348,.481,.098,.253,.186,.192,-.031,.091,.088]],
    [SP.yak,        [.677,.369,.343,.359,.193,.139,.148,.313,-.026,.103,.066]],
    [SP.alpaca,     [.538,.267,.266,.436,.063,.183,.184,.086,.037,.066,.089]],
    [SP.sheep,      [.538,.317,.313,.314,.136,.261,.194,.137,-.045,.068,.072]],
    [SP.camel,      [.792,.296,.313,.669,.236,.146,.129,.152,.075,.093,.103]]
  ]);
  const ramp=(x,a,b)=>{const u=sat((x-a)/(b-a));return u*u*(3-2*u);};
  const smoothPath=(src,n)=>{
    const a=[];
    for(let i=0;i<src.length-1;i++)for(let j=0;j<n;j++){
      const u=j/n,p=src[Math.max(0,i-1)],b=src[i],c=src[i+1],d=src[Math.min(src.length-1,i+2)];
      a.push(b.map((v,k)=>v+.5*u*((c[k]-p[k])+u*(2*p[k]-5*v+4*c[k]-d[k]+u*(-p[k]+3*v-3*c[k]+d[k])))));
    }
    a.push(src[src.length-1]);return a;
  };
  // 从臀峰、荐骨、腰窝、肋弓、肩峰、鬐甲到颈根的起伏（相对于胸深）。
  // 上、下轮廓分别取样，腹线不必和脊柱呈镜像。曲率随品种和步态再变。
  const silhouettes=new Map([
    [SP.cat,        [[.02,.089,.045,-.038,.024,.062,.136],[.015,.1,.126,.028,-.065,-.021,.06]]],
    [SP.dog,        [[.1,.141,.061,.006,.061,.125,.105],[.017,.134,.154,.009,-.06,-.025,.07]]],
    [SP.fox,        [[.072,.138,.076,.024,.052,.148,.13],[.1,.189,.215,.114,-.081,.052,.12]]],
    [SP.arcticfox,  [[.069,.164,.121,.199,.176,.185,.131],[-.021,-.02,-.087,-.102,-.083,-.038,.031]]],
    [SP.fennec,     [[.088,.116,.017,-.05,.078,.164,.109],[.112,.234,.199,.061,-.014,.005,.098]]],
    [SP.rabbit,     [[.124,.119,.142,.197,.126,.099,.086],[-.022,.127,.129,.051,.016,-.031,.05]]],
    [SP.arctichare, [[.148,.102,.116,.127,.057,.134,.145],[.019,.214,.179,.035,-.02,.047,.121]]],
    [SP.pig,        [[.071,.124,.172,.161,.138,.081,.039],[-.016,-.133,-.206,-.158,-.092,.039,.091]]],
    [SP.capybara,   [[.11,.205,.219,.172,.147,.13,.183],[.041,-.063,-.141,-.088,-.017,.015,.056]]],
    [SP.otter,      [[-.09,.023,.063,.106,.059,.026,.117],[.094,.081,-.045,-.077,-.03,.023,.044]]],
    [SP.dragon,     [[.069,.146,.074,.012,.089,.182,.168],[.067,.169,.134,-.074,-.137,-.098,-.046]]],
    [SP.lion,       [[.113,.131,-.03,-.08,.103,.217,.311],[.064,.237,.191,.061,-.124,-.012,.06]]],
    [SP.tiger,      [[.042,.138,.096,.008,.088,.226,.16],[.062,.157,.104,-.097,-.11,-.101,.098]]],
    [SP.snowleopard,[[.039,.227,.187,-.021,-.09,.061,.018],[.029,.226,.244,.059,-.106,-.056,.059]]],
    [SP.polarbear,  [[.1,.186,.173,.098,.113,.075,.041],[.056,-.121,-.104,-.111,-.089,-.006,.014]]],
    [SP.brownbear,  [[.024,.104,.094,.123,.32,.472,.196],[.007,.038,-.091,-.104,-.011,.046,.069]]],
    [SP.cow,        [[.067,.114,.081,.061,.068,.149,.105],[.026,-.137,-.231,-.19,-.107,-.022,.012]]],
    [SP.yak,        [[.046,.061,.055,.134,.381,.486,.327],[-.114,-.284,-.234,-.25,-.187,-.128,-.076]]],
    [SP.zebra,      [[.101,.188,.091,.016,.121,.214,.233],[.094,.091,.013,-.134,-.118,.057,.089]]],
    [SP.deer,       [[.061,.164,.126,.011,.066,.105,.118],[.081,.186,.127,.011,-.088,.011,.123]]],
    [SP.antelope,   [[.113,.108,.062,-.024,.061,.117,.142],[.154,.243,.217,.071,-.147,-.039,.086]]],
    [SP.camel,      [[-.033,.095,.123,.12,.156,.164,.086],[.059,.179,.094,-.126,-.125,.025,.048]]],
    [SP.alpaca,     [[.064,.114,.082,.092,.143,.111,.079],[.013,-.083,-.112,-.138,-.103,.036,.063]]],
    [SP.sheep,      [[.05,.206,.22,.187,.223,.195,.186],[-.031,-.104,-.183,-.141,-.136,-.094,.014]]],
    [SP.hippo,      [[.03,.161,.158,.167,.118,.075,.021],[.041,-.131,-.198,-.184,-.137,-.046,.023]]]
  ]);
  const trace=(arr,u)=>{
    const t=sat((u+.865)/1.685)*6,i=Math.min(5,Math.floor(t)),x=t-i;
    const a=arr[Math.max(0,i-1)],b=arr[i],c=arr[i+1],d=arr[Math.min(6,i+2)];
    return b+.5*x*((c-a)+x*((2*a-5*b+4*c-d)+x*(3*b-a-3*c+d)));
  };
  // 背线、腹线、身体横径分别放样。颈部和尾根都复用躯干的边，不叠加封闭体。
  function sculpt(t,sp,P,f){
    const cat=sp===SP.cat,dog=sp===SP.dog,lion=sp===SP.lion,tiger=sp===SP.tiger,snow=sp===SP.snowleopard;
    const fox=sp===SP.fox,white=sp===SP.arcticfox,desert=sp===SP.fennec;
    const large=lion||tiger||snow,canine=dog||fox||white||desert,feline=cat||large;
    const bear=sp===SP.brownbear||sp===SP.polarbear,otter=sp===SP.otter,hare=sp.ear==='long';
    const hoof=!!(sp.horns||sp.wool||sp.stripes||sp.hump||sp.disc);
    const ungulate=hoof&&!sp.disc,deer=sp===SP.deer,gazelle=sp===SP.antelope;
    const rest=f.sleep,sit=f.sit&&!rest;
    const small=sp.plan==='upright';
    const cow=sp===SP.cow,jersey=cow&&P.breed==='jersey',ox=cow&&P.breed==='brown';
    const tibet=gazelle&&P.breed==='tibet',siam=cat&&P.pattern==='point',pygmy=sp===SP.hippo&&P.breed==='pygmy';
    const silhouette=silhouettes.get(sp);
    const [length,bw,bh,leg,reach,rise,hip,chest,tuck,palm,hock]=
      jersey?[.619,.284,.321,.472,.109,.275,.189,.151,.032,.076,.094]:
      ox?[.697,.352,.367,.421,.126,.206,.172,.231,.024,.097,.062]:
      tibet?[.607,.228,.241,.477,.128,.173,.23,.317,.121,.064,.106]:
      siam?[.553,.189,.188,.369,.106,.357,.146,.214,.173,.073,.084]:
      pygmy?[.544,.306,.309,.296,.101,.177,.183,.172,-.016,.108,.051]:
      sp.hump&&P.humps===2?[.827,.314,.339,.623,.213,.112,.128,.173,.014,.104,.076]:
      deer&&!P.antler?[.497,.173,.215,.491,.091,.218,.264,.127,.088,.049,.114]:
      anatomy.get(sp)||
      (sp===SP.meerkat?[.427,.165,.151,.153,.09,.17,.127,.114,.083,.064,.044]:
      [.384,.262,.218,.157,.066,.196,.186,.132,.022,.087,.051]);
    const kneeling=sit&&ungulate;
    const L=length*(kneeling?.967:sit?.814:rest?.954:1),bz=rest?bh*.971:kneeling?bh+.054:sit?bh+.112:leg+bh*.782;
    const R=small?(sp===SP.meerkat?.229:sp===SP.monkey?.325:.284):sp.head*(
      siam?.996:cat?1.112:dog?1.031:large?1.002:cow?jersey?.926:ox?1.001:.968:sp.shag?.948:
      sp.stripes?.91:sp.hump?.976:deer?P.antler?.956:1.064:gazelle?.936:bear?.901:sp.disc?.992:
      sp===SP.hippo?pygmy?.786:.924:sp===SP.capybara?.934:hare?1.036:1.018);
    const nk=rest?0:(sp.neck||0)*(deer?(P.antler?.398:.348):gazelle?tibet?.442:.552:sp===SP.alpaca?.364:sp.hump?.469:.527);
    const hx=L*(kneeling?.909:sit&&bear?.911:sit?.679:rest?.896:.84)+reach*(sit?.812:1)+nk*.15;
    const hz=rest?R*(large?1.078:dog?.988:.949)+.046:bz+(kneeling?rise+.052:sit?.344:rise)+nk;
    const head={kind:'head',w:1};
    t.rig={tags:new Map(),stations:new Map(),head,hx,hz,L,bh,bz,leg,sp,sit,rest};
    const base=hex(P.base),dark=hex(P.dark),light=hex(P.light),pat=P.pattern||sp.pattern;
    const g=skin(t);
    const a={t,g,sp,P,cat,dog,fox,white,desert,lion,tiger,snow,large,canine,feline,bear,otter,hare,
      rest,sit,L,bw,bh,bz,leg,palm,hock,R,hx,hz,head,base,dark,light,pat,f,hoof,ungulate,deer,gazelle,
      cow,jersey,ox,tibet,siam,pygmy};
    const center=x=>bz+(kneeling?.023*x:sit?.145*x:hare?.019*bell((x+.376)/.69):snow?-.046*x:
      sp===SP.polarbear?-.055*x:otter?.022*Math.sin(x*4):.012*Math.cos(x*4));
    const body=[],holes=[];
    const paintDetail=tiger||snow||sp.stripes||P.patch||P.spots||pat==='spots'||pat==='dutch'||pat==='mackerel'||gazelle||sp.wool||sp.shag;
    const wool=sp.wool&&hex(P.wool||P.base),woolShade=sp.wool&&hex(P.woolShade||P.dark);
    // 从各自的一侧手绘到肩胛。负值在毛斑内，描边保留稍暖的底绒。
    const patches=cow&&P.patch?[
      [[-.695,.431,.274,.598,.491],[-.539,.106,.197,.432,-.372],[.057,.314,.254,.498,.38],[.282,.563,.291,.316,-.18],[.356,-.211,.186,.316,.143],[.751,.522,.229,.658,-.022]],
      [[-.732,.388,.213,.521,-.212],[-.314,.149,.221,.559,-.241],[-.221,.609,.269,.512,.071],[.289,.127,.176,.619,.258],[.559,.648,.294,.411,.117],[.777,-.091,.093,.218,.671]]
    ]:null;
    const stripeKeys=tiger?[
      [-.828,.034,-.318,-.106,.012],[-.661,.058,-.691,-.116,-.038],[-.496,.047,-.331,-.071,.041],
      [-.317,.062,-.517,-.032,-.017],[-.107,.035,.009,-.111,.072],[.028,.061,-.392,.066,-.067],
      [.237,.054,-.381,.011,.061],[.441,.047,-.026,.127,.024],[.666,.044,.139,.067,-.047],[.82,.047,.276,.063,.052]
    ]:null;
    for(const rear of [true,false])for(const side of [-1,1]){
      const h={rear,side,x:rear?4:18,y:side<0?13:19,w:6,h:4};
      holes.push(h);
    }
    // 后腰和肩胛之间收窄，腹股沟从肋弓往后上提。胸骨在前腿间向前下方延伸。
    const stations=[-1,-.986,-.957,-.912,-.853,-.781,-.706,-.632,-.553,-.476,-.4,-.32,-.24,-.16,-.08,0,.08,.16,.24,.32,.4,.48,.56,.64,.72,.79,.85,.89];
    const bodyColor=(x,y,z)=>{
      let coat=base;
      if(sp.stripes){
        const rump=ramp(-x,.169,.916),flare=4.517*z+2.219*bell((z+.16)/.47);
        const angle=22.134*x-1.172*z*z+.549*Math.sin(7*x-z)+rump*flare;
        const band=ramp(Math.cos(angle)+.301*Math.sin(13*x+4*z),-.171,.215);
        return mix(base,dark,band*ramp(-x,1,.861)*ramp(z,-.862,-.503));
      }
      if(sp.wool){
        const curl=.5+.256*Math.sin(19*x+3*z)*Math.sin(11*z+2*x)+.244*Math.cos(20*x+5*y);
        return mix(wool,woolShade,curl*(P.wool?.81:.36)+.132*ramp(-z,.15,.77));
      }
      if(sp.shag){
        const shoulder=bell((x-.164)/.596);
        const copper=mix(base,light,.222*shoulder+.149*ramp(z,.121,.851));
        return mix(copper,dark,.433*ramp(-z,.139,.881));
      }
      if(sp.hump){
        const ridge=bell((x+.19)/.669)*ramp(z,.41,.94),flank=bell((z+.06)/.614);
        const grain=.55+.24*Math.sin(x*37+z*2)+.21*Math.cos(x*21+z*7);
        return mix(mix(base,dark,.553*ridge*grain+.134*flank*grain),light,ramp(-z,.218,.955)*.735);
      }
      if(gazelle){
        const band=bell((z+.281-.079*Math.sin(3*x))/.131);
        const back=ramp(-x+.076*z,.664,.819)*ramp(-z,-.28,.291);
        return mix(mix(base,light,Math.max(back,ramp(-z,.318,.417))),dark,band*(tibet?.138:.966));
      }
      if(tiger){
        let ink=ramp(z,.936,.989)*.648;
        for(const [u,w,v,hook,flow] of stripeKeys){
          if(z<v||Math.abs(u-x)>.311)continue;
          const k=sat((z-v)/(1-v)),curl=(1-k)*(1-k);
          const d=x-u-hook*curl-flow*Math.sin(k*4.918)*(.991-k*.711)-.018*Math.sin(11*z+u*28+y*4);
          const radius=w*Math.sqrt(k)*(.931+.338*Math.sin(k*3.94+.83*u));
          const fork=(u===-.317||u===.237||u===.028)?ramp(Math.abs(d+.131*(k-.378)),radius*.712+.024,.004)*ramp(k,.328,.678):0;
          ink=Math.max(ink,ramp(Math.abs(d)-radius,.018,-.011)*ramp(k,0,.217),fork);
        }
        coat=mix(mix(base,light,ramp(-z,.316,.728)),dark,ink*.973);
      }
      if(pat==='tabby'||pat==='mackerel'){
        const angle=x*(pat==='mackerel'?23.7:15.8)+z*(1.4+1.23*Math.sin(5*x))-.58*z*z+.36*Math.sin(11*x);
        const tip=.112*Math.sin(22*x-z);
        const bar=ramp(Math.cos(angle)+tip,.071,.728);
        const spine=ramp(z,.832,.994);
        const edge=ramp(x,-.974,-.711)*ramp(x,.813,.357);
        coat=mix(coat,dark,Math.max(bar*(pat==='mackerel'?.89:.771)*ramp(z,-.69+tip*.258,-.15+tip*.382)*edge,spine*.451));
      }
      if(snow){
        // 错开的不完整玫瑰斑。沿背线收小，到腹侧逐渐淡出。
        const row=(z+.061*Math.sin(6*x))*1.647,col=(x+.027*Math.cos(z*8)+.036*y)*3.556;
        const v=row-Math.round(row),q=col+.483*Math.round(row),u=q-Math.round(q);
        const dist=Math.hypot(u*1.128,v*.964);
        const mark=ramp(dist,.42,.336)*ramp(dist,.136,.216);
        const edge=.842+.152*Math.cos(x*13+z*27)-.526*bell((u-v-.251)/.098);
        coat=mix(mix(base,light,ramp(-z,.264,.823)),dark,mark*edge*ramp(z,-.849,-.27));
      }
      if(patches){
        let blot=2;
        for(const [x0,z0,rx,rz,slant] of patches[y>0?1:0]){
          const dx=(x-x0+slant*.23*(z-z0))/rx,dz=(z-z0)/rz;
          blot=Math.min(blot,dx*dx+dz*dz);
        }
        const edge=blot+.164*Math.sin(21*x+7*z)+.116*Math.sin(12*z-13*x);
        const overlap=ramp(z,.732,.985),saddle=ramp(Math.cos(x*7+.573),-.58,-.091);
        coat=mix(coat,hex(P.patch),ramp(x,-.989,-.907)*mixScalar(ramp(edge,1.13,.844),saddle,overlap));
      }else if(cow){
        const saddle=bell((x+.21)/.783)*ramp(z,.067,.835);
        coat=mix(mix(base,dark,(jersey?.283:.194)*saddle),light,ramp(-z,.24,.889)*(jersey?.721:.546));
      }
      if(deer){
        const back=bell((z-.969)/.05),tail=ramp(-x,.713,.959)*ramp(z,.47,-.386);
        coat=mix(mix(base,dark,.633*back),light,.986*tail);
        if(P.spots&&z>-.322){
          const h=(z+.135*x+.06*Math.sin(4*x))*2.307,row=Math.round(h);
          const u=x*4.41-.461*row+.057*Math.sin(13*x-3*z)+y*.097;
          const r=(u-Math.round(u))**2+(h-row)**2*.987;
          const size=.099+.024*Math.sin(11*x+8*z);
          const dot=ramp(r,size+.043,size-.037)*ramp(z,-.235,.015)*ramp(z,.9,.781)*ramp(x,.791,.34);
          coat=mix(coat,light,dot);
        }
      }
      if(pat==='dutch')coat=mix(base,light,ramp(x+.098*z+.033*y,-.203,-.085));
      if(pat==='spots')coat=mix(coat,dark,ramp(Math.sin(x*10+y*3)*Math.cos(z*5-x*3),.314,.492));
      if(sp===SP.dragon){
        const scale=bell((Math.cos(19*x+y*6)+Math.sin(9*z-5*x))/.377);
        coat=mix(mix(coat,dark,ramp(z,.657,1.12)*.524),light,scale*.183*ramp(z,-.13,.93));
      }
      if(sp.hump){
        const mat=bell((x+.141)/.769)*ramp(z,.203,.951);
        const ripple=.507+.228*Math.sin(27*x+4*y-8*z)+.259*Math.cos(17*x-5*z);
        const rib=bell((z+.257+.164*x)/.397)*ramp(Math.abs(y),.479,.936);
        coat=mix(coat,dark,(.26+.183*ripple)*mat+.107*bell((x+.644-.12*z)/.175));
        coat=mix(coat,light,rib*(.317+.151*ripple));
      }
      if(sp===SP.capybara||sp.disc||sp===SP.hippo){
        const skin=bell((x+.153)/.858),hair=.5+.5*Math.sin(26*x+3*y+8*z);
        const flank=bell((z+.089+.168*x)/.511);
        coat=mix(mix(coat,dark,(.159+.073*hair)*skin*ramp(z,.049,.793)),light,flank*(sp.disc?.31:.243));
      }
      if(fox||desert||white||dog||bear||otter){
        const saddle=bell((x+.191)/.756)*ramp(z,-.098,.911);
        const ripple=.717+.179*Math.cos(15*x+4*y+z)+.104*Math.sin(8*x-9*z);
        coat=mix(coat,dark,(fox?.308:desert?.153:bear?.223:.182)*saddle*ripple);
        coat=mix(coat,light,.157*bell((z+.169-.084*Math.sin(5*x))/.227));
      }
      const bib=Math.max(ramp(-z,.41,.894)*ramp(x,-.738,-.372),
        ramp(x,.43,.969)*ramp(z,.862,-.08))*ramp(Math.abs(y),.947,.482);
      coat=mix(coat,light,bib*(pat==='solid'?.38:pat==='point'?.24:cow&&P.patch?.17:.94));
      const fold=bell((x-.18-.096*z)/.107)*bell((z+.072)/.532)+bell((x+.387+.147*z)/.16)*bell((z+.32)/.56);
      return mix(coat,dark,.082*ramp(z,.58,1.18)+(cow?.034:.113)*fold);
    };
    bodyColor.refine=!!(tiger||P.spots);
    if(sp.shag)bodyColor.fleece=v=>{
      const [x,y,z]=v.uv,k=ramp(x,-.981,-.67)*ramp(x,.919,.66);
      const wave=.5+.286*Math.sin(34*x-8*z+1.48*y+.934*Math.sin(5*z))+ .214*Math.sin(19*x-8*z+7*y);
      const felt=bell((z+.10)/.766);
      const amp=k*(.053*(wave-.499)*felt+.036*ramp(z,.216,-.771));
      for(let j=0;j<3;j++)v.p[j]+=amp*v.n[j];
      t.C[t.ids.get(v.p)]=mix(v.c,light,k*felt*wave*wave*.4);
    };
    if(sp.wool)bodyColor.fleece=v=>{
      const [x,y,z]=v.uv,angle=Math.atan2(z,y);
      const k=ramp(x,-.991,-.741)*ramp(x,.864,.551);
      // 不规则小卷的弧向沿身体绕一周。邻近毛束共享阴影且方向互相错开。
      const a=3.263*x+.188*Math.sin(angle*3+4*x)+.062*Math.sin(7*angle-2*x);
      const b=angle*10/TAU+.189*Math.sin(5.84*x+2*angle)+.172*x;
      let best=0;
      for(let j=Math.floor(b);j<=Math.ceil(b);j++){
        const u=a-.5*j;
        for(let i=Math.floor(u);i<=Math.ceil(u);i++){
          const s=i+.5*j,q=j*TAU/10;
          const m=.117*Math.cos(17*s+3*q),n=.096*Math.sin(9*s-4*q);
          const dx=u-i+m,dy=b-j+n;
          const dist=dx*dx+dy*dy*(sp===SP.alpaca?.861:1.071);
          const swell=(1+.161*Math.sin(3*s+3*q))*ramp(dist,.535,0);
          best=Math.max(best,swell);
        }
      }
      const amount=(best-.271)*k*(sp===SP.alpaca?.042:.056);
      const col=mix(v.c,woolShade,(1-sat(best))*(P.wool?.338:.147)*k);
      for(let j=0;j<3;j++)v.p[j]+=amount*v.n[j];
      t.C[t.ids.get(v.p)]=col;
    };
    for(const [i,x] of stations.entries()){
      const shoulder=bell((x-.547)/.328),haunch=bell((x+.627)/.317),waist=bell((x+.19)/.348);
      const rear=Math.sqrt(Math.max(.001,1-Math.max(0,(-x-.58)/.421)**2));
      const front=Math.sqrt(Math.max(.001,1-Math.max(0,(x-.59)/.46)**2));
      const part={kind:'spine',x};
      const row=g.ring(24,angle=>{
        const y=Math.cos(angle),z=Math.sin(angle);
        const butt=ramp(x,-1,-.806),root=cat?.062:dog?.103:otter?.122:snow?.117:hare?.074:.069;
        const wr=mixScalar(root,bw*(.944+hip*haunch+chest*shoulder-tuck*waist)*rear*front,butt);
        const rib=.968+hip*(hare?bell((x+.411)/.498):haunch)*.48+chest*shoulder*.81-tuck*waist*(1-z)*.77;
        const dr=mixScalar(root,bh*rib*rear*mixScalar(front,1.026,ramp(z,-.235,.746)*ramp(x,.48,.899)),butt);
        let hill=0;
        if(silhouette){
          const line=trace(silhouette[z<0?1:0],x);
          hill+=line*z*z*butt*(rest?.46:sit?.743:1);
        }
        if(sp===SP.dragon)hill+=sat(z)**3*.128;
        if(sp===SP.brownbear)hill+=.108*bell((x-.029)/.302)*sat(z);
        if(sp.shag)hill+=.124*bell((x-.08)/.36)*sat(z);
        if(deer&&P.antler)hill+=.102*bell((x-.342)/.331)*sat(z);
        if(sp.hump&&z>0){
          const twin=.931*bell((x+.507)/.221)+1.096*bell((x-.034)/.219);
          const single=1.233*bell((x+.211)/.356);
          hill+=z**3.23*(P.humps===2?twin:single)*(1+.032*Math.cos(36*x));
        }
        if(sp.shag)hill-=sat(-z)*.054*Math.sin(26*x+1.3*z);
        if(ox)hill+=.187*bell((x-.171)/.341)*sat(z);
        const turn=Math.max(0,x-.23)*(.213*ramp(z,-.741,.028)+.672*sat(z)**1.61);
        const xx=(x-turn)*L;
        const hh=Math.max(.017,center(x)+dr*z*(rest?.899:1)+bh*hill+bh*(otter?.108:.192)*(1-butt));
        // 髂骨突起与股二头肌从腰后上方绕至膝窝，肩胛曲线从胸廓上方往肘部收。
        const iliac=bell((x+.645+.145*z)/.195)*bell((z-.171)/.516);
        const cleft=bell((x+.398+.19*z)/.13)*bell((z-.028)/.481);
        const blade=bell((x-.422+.135*z)/.203)*bell((z-.129)/.598);
        const ribbed=bell((x+.053)/.486)*ramp(-z,.034,.891);
        const mass=(large||bear?.147:sp.disc||sp.wool||cow?.061:.104);
        const expand=1+mass*(iliac+blade-.439*cleft)+(cow||sp.disc?.129:.053)*ribbed;
        const p=[xx,wr*y*expand,hh];
        if(sp.wool||sp.shag){
          const nap=sp.shag?.021*bell((x-.311)/.441):.036*(.601*Math.cos(angle*7+3*x)+.399*Math.sin(angle*3-11*x));
          p[1]*=1+nap;p[2]+=nap*bh*z;
        }
        if(sp.hump)p[1]*=1+.066*sat(z)*Math.cos(28*x+2*z);
        const v=g.point(p,bodyColor(x,y,z),part,i<3?.56:1);
        if(paintDetail){
          v.uv=[x,y,z];v.fine=(tiger||snow||P.spots||sp.stripes)&&z>-.611;
        }
        return v;
      });
      body.push(row);
      if(i)for(let j=0;j<24;j++){
        if(holes.some(o=>i>o.x&&i<=o.x+o.w&&j>=o.y&&j<o.y+o.h))continue;
        const k=(j+1)%24;g.face(body[i-1][j],body[i-1][k],row[k],row[j]);
      }
    }
    for(const h of holes)limb(a,h,body,center);
    // 两条腿之间只剩一条腹线，经点不能低于两侧内腿根太多，否则仰视会露出尖棱。
    for(const [lo,hi] of [[4,10],[18,24]]){
      for(let i=lo;i<=hi;i++){
        const row=body[i],mid=row[18];
        const floor=(row[17].p[2]+row[19].p[2])*.5-.011;
        mid.p[2]=Math.max(mid.p[2],floor);
      }
    }
    // 腹线从后膝连续过渡到胸骨。收圆两腿交界和胸前的硬折角。
    for(let i=10;i<28;i++){
      const k=sat((i-10)/8),f=sat((i-18)/9);
      for(let j=15;j<=21;j++){
        const v=body[i][j],yt=Math.abs(j-18),taper=ramp(yt,2.9,.61);
        if(yt===1&&i>=18&&i<=24)continue;
        const minZ=bz-bh*(.929+(cow?.048:sp.shag?.148:sp.hump?.083:sp.wool?.143:.071)*Math.sin(Math.PI*k)-.177*f*f);
        v.p[2]+=taper*Math.max(0,minZ-v.p[2]);
      }
    }
    if(rest||kneeling){
      // 伏卧时腹底承重。肋弓和胸骨贴地，腹股沟为折进两侧的膝部让位。
      for(let i=4;i<=24;i++)for(let j=15;j<=21;j++){
        const v=body[i][j],d=Math.abs(j-18),x=stations[i];
        const w=ramp(x,-.854,-.412)*ramp(x,.751,.442)*ramp(d,3.516,.223);
        const h=(rest?.019:.037)+d*d*.0087+.014*Math.sin(4*x)**2;
        v.p[2]=mixScalar(v.p[2],h,.837*w);
      }
    }
    if(!sit&&!rest){
      // 两侧大腿根向腹股沟斜收，避免直上直下的挤压线把腹部圈成一个球。
      const low=cow||sp.disc||sp===SP.hippo||sp.wool||sp.shag||bear;
      for(let i=5;i<=24;i++){
        const k=(i-5)/19,x=stations[i];
        const v=low?.884:hare?.791:.759,hang=low?.098:hare?.033:.124;
        const belly=bz-bh*(v+hang*bell((k-(low?.48:.65))/.336)-.126*bell((k-.037)/.22));
        for(let j=15;j<=21;j++){
          const inner=ramp(Math.abs(j-18),3.74,.242);
          const p=body[i][j].p;
          const edge=bell((x+.397)/.127)+bell((x-.246)/.126);
          const lift=bh*(.026*(j-18)**2+.047*edge);
          p[2]=mixScalar(p[2],belly+lift,inner*(low?.891:.728));
        }
      }
    }
    sweptTail(a,body[0],center(-1)+bh*(otter?.108:.192));
    portrait(a,body);
    const seams=coatLayers(a,body);
    if(sp.quills){
      const from=t.P.length,part={kind:'spine',x:-.286};
      quills(t,sp,P,[-.114,0,bz],L*.794,bw,bh);
      for(let i=from;i<t.P.length;i++)t.rig.tags.set(t.P[i],part);
    }
    if(sp===SP.dragon){
      const from=t.P.length;
      wings(t,P,bz+.078,f,true);
      const part={kind:'spine',x:0},left={kind:'wing',side:-1},right={kind:'wing',side:1};
      for(let i=from;i<t.P.length;i++)t.rig.tags.set(t.P[i],t.P[i][1]<0?left:right);
      for(let i=5;i<=19;i+=3){
        const root=body[i][6].p;
        lock(a,[root[0],0,root[2]-.048],[root[0]-.078,0,root[2]+.099],[0,1,0],.238,.106,dark,light,.008,part);
      }
    }
    g.bake(3,sp.wool||sp.hump||sp.shag?v=>{
      if(v.part?.kind!=='spine')return;
      const {p}=v,x=v.part.x,y=p[1]/bw,z=(p[2]-center(x))/bh;
      const angle=Math.atan2(z,y),fade=ramp(x,-.976,-.692)*ramp(x,.871,.514);
      const wave=.57*Math.sin(13*x+5*angle-1.41*z)+.43*Math.sin(16*x-4*angle+3*y);
      const value=fade*wave*(sp.hump?.024*ramp(z,.381,1.611):sp.wool?.043:.009);
      p[1]*=1+value;p[2]+=value*bh*z;
    }:null,paintDetail?bodyColor:null);
    if(seams?.length){
      // 肩部与垂毛在上沿共用光照方向。等内层卷曲和法线重算完成后再取邻近两点。
      for(const {node,A,B,d,w} of seams){
        const i=t.ids.get(node.p),j=t.ids.get(A.p),k=t.ids.get(B.p);
        if(i==null||j==null||k==null)continue;
        t.N[i]=nrm(mix(t.N[i],mix(t.N[j],t.N[k],d),w));
        t.C[i]=mix(t.C[i],mix(t.C[j],t.C[k],d),w);
      }
    }
  }
  // 一缕毛有朝光的脊、两侧冷色细边和一道藏进下层的暗根。卷毛向内扣，长绒顺重力散开。
  const shortCurl=[[0,.64,0],[.241,.949,.777],[.518,1.045,1.026],[.77,.861,.889],[.931,.523,.554]];
  const longLock=[[0,.34,0],[.264,.954,.566],[.562,1.016,.928],[.793,.671,.713],[.932,.236,.319]];
  function tuft(a,root,end,out,width,depth,bow,part,c0,c1,curly=false,twist=0){
    const axis=nrm(sub(end,root)),crosswise=nrm(cross(out,axis)),normal=cross(axis,crosswise);
    if(Math.abs(normal[0])+Math.abs(normal[1])+Math.abs(normal[2])<.3)return;
    const g=a.g,n=curly?8:7;
    let row;
    for(const [u,w,h] of (curly?shortCurl:longLock)){
      const p=mix(root,end,u);
      const sh=twist*Math.sin(u*Math.PI);
      row=g.ring(n,theta=>{
        const c=Math.cos(theta),s=Math.sin(theta);
        const span=c*w*width+sh,raise=depth*s*w+h*bow;
        const v=[p[0]+span*crosswise[0]+raise*normal[0],p[1]+span*crosswise[1]+raise*normal[1],
          Math.max(.016,p[2]+span*crosswise[2]+raise*normal[2])];
        const wind=sat(.079+.194*u+.738*sat(s)+.107*c);
        const pt=g.point(v,mix(c0,c1,wind),part,.351);
        pt.outward=normal;return pt;
      },row);
    }
    const tip=g.point(end,mix(c0,c1,curly?.462:.678),part,0);
    for(let j=0;j<n;j++)g.triangle(row[j],row[(j+1)%n],tip);
  }
  function coatLayers(a,body){
    const {sp,P,base,dark,light,bw,bh,bz,L,R,rest,sit,cow,cat,dog,large,fox,white,desert,bear,otter,hare}=a;
    if(rest)return;
    const seams=sp.shag?[]:null;
    for(const s of [-1,1]){
      if(sp.shag){
        // 披毛上沿从背侧皮下起，先贴肋弓再受重力下垂。纵脊共边，只有末梢分成散毛。
        const g=a.g,grid=[],cols=68,shadow=mix(base,dark,.319);
        const locks=(x,u)=>Math.sin(42*x+u*3.8+1.09*Math.sin(13*x-u)+s*1.6)
          +.571*Math.sin(27*x+u*3.16+s*2.8)+.334*Math.sin(64*x+u*4.631+s*3);
        for(let i=0;i<=cols;i++){
          const f=4+22*i/cols,j=Math.floor(f),d=f-j;
          const point=j=>body[j][s>0?0:12];
          const A=point(j),B=point(j+1),p=mix(A.p,B.p,d),x=mixScalar(A.part.x,B.part.x,d);
          const edge=ramp(i,0,12)*ramp(i,cols,cols-12),crest=locks(x,1);
          const start=bz+bh*(.479+.082*Math.cos(6*x-2*s));
          const low=(sit?.093:.218)+.046*Math.cos(7.47*x+.89*s)+.024*crest;
          const hem=mixScalar(bz-.052,Math.max(sit?.062:.164,low),edge);
          const column=[],part={kind:'spine',x};
          for(const [u,coverage] of [[0,.69],[.096,.898],[.23,.999],[.347,1.034],[.496,1.058],[.651,1.079],[.794,1.053],[.899,1.009],[.971,.969],[1,.933],[.973,.807],[.785,.67],[.391,.45]]){
            const wave=locks(x,u),root=ramp(u,.127,.814),strand=wave*.014*root;
            const xx=p[0]-(.014+.047*u)*u+.012*u*Math.sin(17*x+u*4+s);
            const depth=Math.abs(p[1])*coverage*(.839+.153*edge-.083*ramp(u,.714,1));
            const yy=s*(depth+strand+.021*root*Math.sin(2.82*u));
            const zz=mixScalar(start,hem,u)+.011*wave*u;
            const hue=mix(shadow,light,sat(.147+.061*wave+.047*root+.038*Math.sin(8*x+s*4)));
            const color=mix(mix(base,light,.171),hue,ramp(u,.23,.583));
            const node=g.point([xx,yy,zz],color,part,.254);
            node.outward=nrm([x*.116,s,.378*ramp(u,.642,.223)+.128*wave]);
            if(u<.651){
              const k=u>.27?(s>0?0:12):(s>0?1:11);
              seams.push({node,A:body[j][k],B:body[j+1][k],d,w:.937*ramp(u,.644,.33)});
            }
            column.push(node);
          }
          grid.push(column);
          if(i){
            const prev=grid[i-1];
            for(let j=0;j<column.length-1;j++){
              if(s>0)g.face(prev[j],column[j],column[j+1],prev[j+1]);
              else g.face(prev[j],prev[j+1],column[j+1],column[j]);
            }
          }
          if(i%4===2&&i>=9&&i<=cols-9){
            const q=column[9].p,curve=Math.sin(1.556*i+s);
            const begin=[q[0]+.046,q[1]*.808,column[5].p[2]];
            const end=[q[0]-.043+curve*.021,q[1]*.983,Math.max(.041,q[2]-.047-.017*curve)];
            tuft(a,begin,end,[0,s,-.207],.043,.013,.046,part,shadow,mix(base,light,.148),false,.012*curve);
          }
        }
      }
      if(cat||dog||large||fox||white||desert||bear||otter||hare){
        const thick=bear||white||a.snow,weight=thick?1.22:large?1.11:fox||desert?1.04:.912;
        const count=thick?5:hare?2:3;
        const cream=mix(light,base,P.pattern==='solid'||bear?.531:otter?.376:.247);
        const tint=mix(base,dark,large?.131:.087);
        if(!(a.lion&&P.mane)){
          for(let k=0;k<count;k++){
            const h=k/(count-1),angle=.271+h*.611;
            const v=body[24-k][s<0?13:23];
            const root=[L*(.711-.142*h),bw*s*(.269+.338*h),bz+bh*(.309-.214*h)];
            const end=[L*(.774-.203*h),bw*s*(.151+.46*h),bz-bh*(.945-.175*h)];
            const out=[1-angle,s*angle,-.041];
            tuft(a,root,end,out,.052*weight,.021*weight,.039*weight,v.part,mix(base,cream,.328),mix(cream,base,h*.559),false,.014*s);
          }
        }
        for(let k=0;k<(thick?5:3);k++){
          const i=11+k+(thick?0:k);
          const {p,part}=body[i][s<0?16:20];
          const z=Math.max(.056,p[2]-bh*(thick?.145:.081)+.011*Math.cos(k*3.716));
          tuft(a,[p[0]+.065,p[1]*.411,p[2]+.078],[p[0]-.064,p[1]*.741,z],[0,s,-.716],.044*weight,.018,.029,part,
            mix(base,light,.21),cream,false,.007);
        }
        if(bear||white){
          for(const i of [6,9,20,22]){
            const {p,part}=body[i][s<0?10:2];
            const w=Math.sin(i*13.5);
            const end=[p[0]-.124,p[1]*.887,p[2]-.139+.008*w];
            tuft(a,[p[0]+.032,p[1]*.716,p[2]+.049],end,[0,s,.224],
              .044,.018,.038,part,tint,mix(base,light,bear?.082:.059),false,.013*w);
          }
        }
      }
      if(sp.hump){
        const twin=P.humps===2,shade=mix(base,dark,.664),fleck=mix(base,light,.21);
        for(const i of twin?[6,8,10,14,16,18]:[9,11,13,15]){
          const {p,part}=body[i][6+s];
          tuft(a,[p[0]+.028,p[1]*.741,p[2]-.016],[p[0]-.067,p[1]+s*.074,p[2]-.133],[0,s,.385],.079,.029,.058,part,
            shade,fleck,false,.022*s);
        }
      }
    }
    return seams;
  }
  function mixScalar(a,b,w){return a+(b-a)*w;}
  // 四个腋窝共用各自的二十条边。脚趾在掌面上收拢，趾沟一直延续到趾尖。
  function limb(a,{x,y,w,h,rear,side},body,center){
    const {g,P,L,bw,bh,palm,hock,sp,rest,sit,dog,hare,bear,tiger,base,dark,light,hoof}=a;
    let row=[];
    for(let i=0;i<w;i++)row.push(body[x+i][y]);
    for(let i=0;i<h;i++)row.push(body[x+w][y+i]);
    for(let i=0;i<w;i++)row.push(body[x+w-i][y+h]);
    for(let i=0;i<h;i++)row.push(body[x][y+h-i]);
    row=[row[0],...row.slice(1).reverse()];
    const bull=a.cow||sp.shag,hippo=sp===SP.hippo,capy=sp===SP.capybara;
    const field=sp.stripes||a.deer||a.gazelle;
    const feline=a.feline,large=a.large;
    const xf=rear?(bull?-.688:hare?-.608:capy||hippo?-.702:-.613):(field?.563:bull?.626:hare?.585:.538);
    const x0=L*xf,y0=side*bw*(bear?.662:bull?.704:hare&&!rear?.51:hippo?.676:.648);
    const fold=sit&&(rear||a.ungulate),softPaw=rear&&!hoof&&!hare&&!bear;
    const foot=palm*(softPaw?.914:rear?.976:1.017),ankle=foot*(sp.hump?.956:hoof?1.19:softPaw?1.141:.941);
    const z0=Math.max(ankle+.039,center(xf)-bh*(rest||fold?.384:hare&&rear?.318:.469));
    const dx=rest||fold&&a.ungulate?(rear?.119:.271):fold?.138:sit?.082:rear?(hoof?-.042:hare?.069:-.046):bull?.007:.033;
    // 伏卧和坐姿的膝部要折到身体两侧。先把髋部开口沿大腿提起，避免膝盖反向凸成一圈。
    for(const v of row){
      const outside=ramp(Math.abs(v.p[1])/bw,.23,.822);
      const rise=z0+foot*(outside*(fold||rest?1.17:.874)-.452);
      v.p[2]=mixScalar(v.p[2],Math.max(v.p[2],rise),rest||fold?1:.181+.819*outside);
    }
    const paw=hex(P.paw||P.light),sock=hex(P.socks||P.paw||P.base);
    // 权重、骨点相对偏移、前后径、侧径、高度。跗关节向后偏，腕关节向前落。
    const bands=[
      [.06,rear?hock*.291:-hock*.207,rear?(hare?sp===SP.rabbit?1.706:2.124:field?2.07:1.817):bull?1.593:1.527,1.195,z0],
      [.2,rear?hock*.896:-hock*.548,rear?(hare?sp===SP.rabbit?1.838:1.996:field?1.619:1.437):bull?1.172:1.093,1.069,mixScalar(z0,ankle,.187)],
      [.39,rear?hock*.665:-hock*.432,rear?(hare?1.576:1.227):.929,.906,mixScalar(z0,ankle,.389)],
      [.57,rear?-hock*.239:hock*.018,rear?.907:.988,.882,mixScalar(z0,ankle,.598)],
      [.73,rear?-hock*.574:hock*.033,.771,.697,mixScalar(z0,ankle,.736)],
      [.88,rear?-hock*.432:-hock*.095,.669,.706,mixScalar(z0,ankle,.878)],
      [.98,-.014,.768,.769,ankle],
      [1,foot*.214,.963,.956,foot*.757],
      [1,foot*.387,1.187,1.036,foot*.472],
      [1,foot*.406,1.243,1.013,foot*.27],
      [1,foot*.366,1.188,.944,foot*.092],
      [1,foot*.28,.916,.781,.001]
    ];
    for(const [i,[k,offset,rx,ry,z]] of bands.entries()){
      const part={kind:'foot',side,rear,w:k};
      const sockHeight=P.socks?.32:sp.hump?.57:hoof?.941:dog?.53:.77;
      const legCol=tiger?mix(base,dark,.063*bell((k-.225)/.073)):base;
      let shade=mix(legCol,sock,ramp(k,sockHeight,.986));
      if(hoof){
        if(sp.stripes&&i<7)shade=mix(base,dark,i%2?.079:.987);
        if(sp.hump&&i<9){
          const joint=.428*bell((k-.395)/.089)+.239*bell((k-.781)/.156);
          shade=mix(mix(base,dark,joint),light,.659*ramp(k,.71,.976));
        }
        if(P.wool&&i<4)shade=mix(hex(P.wool),base,i*.32);
        if(sp.shag&&i<4)shade=mix(base,dark,.477*bell((i-1)/1.76));
        if(a.deer||a.gazelle)shade=mix(shade,a.tibet?dark:light,.421*bell((k-.557)/.181));
        if((a.cow||sp.stripes||sp.wool||sp.shag)&&i>=7)shade=mix(sock,hex('#30242a'),.116+.073*(i-7));
        if(sp.hump){
          const joint=bell((k-(rear?.604:.547))/.082);
          shade=mix(shade,dark,.477*joint+.217*bell((k-.87)/.073));
          if(i>=7)shade=mix(shade,hex(P.nose||P.dark),.23+.263*ramp(i,8,11));
        }
      }
      row=g.ring(20,angle=>{
        const c=Math.cos(-angle-TAU*.4),s=Math.sin(-angle-TAU*.4);
        const sep=(i>=7&&c>.23)?(hoof?(sp.stripes?0:bell(s/.181)):sat(Math.cos(s*10.25-3.142)))*ramp(c,.23,.73)*ramp(i,6,8):0;
        const spread=(fold||rest?1+.263*Math.sin(k*2):1)-(rear?.056:.095)*k;
        const heel=hare&&rear&&i>5?(c+1)*.075:0;
        const kneel=fold||rest;
        const tucked=kneel&&a.ungulate;
        const elbow=tucked?(rear?.018:.053)*bell((k-.56)/.262):
          kneel&&i<6?(rear?.03:-.018)*Math.sin(k*Math.PI):0;
        const shin=hoof&&i>=3&&i<=6;
        const heelX=shin?(rear?-hock*.178:0)+foot*(i===5?-.17:0):0;
        const step=softPaw&&i>=7?ramp(i,6,9):0;
        const hockShift=rear&&!hoof&&i<7?Math.min(1,.073/hock):a.deer?.769:1;
        const pad=sp.hump&&i>6,split=hoof&&!sp.stripes&&i>6;
        const joint=shin?(i===3?1.145:i===4?.886:i===6?1.213:1):1;
        const angleShift=!kneel&&i<=2?foot*(i===0?.894:i===1?.387:.092)*sat(-side*s):0;
        const toe=i>6&&c>0,claws=toe&&(capy||hippo||bear||a.otter);
        const web=claws?sat(Math.cos(s*(hippo?10.03:bear?13.638:a.otter?15.742:11.272))):0;
        const knuckle=toe?sat(Math.cos(s*10.25))*bell((i-8.28)/.869):0;
        const padScale=shin?(bull?.79:.732)*joint:pad?1.195:split?.923:a.otter&&i>=7?rear?1.342:1.127:1;
        const forward=tucked?k*(rear?.072:.093):kneel&&rear?.106*k:dx*k;
        const thigh=kneel&&i<3?(a.ungulate?.836:rear?.783:.955):1;
        const xx=x0+forward+(kneel?offset*.38:offset*hockShift)+elbow+foot*(c*rx*padScale-sep*(split?.529:.228)+step*.094+web*.169)*thigh+heel+heelX;
        const yy=y0*(spread+(tucked?.093*bell((k-.621)/.343):0))+s*foot*ry*(shin?.748*joint:pad?1.124:split?.967:1)*(1-.119*step);
        const lay=tucked?1-.317*ramp(k,.176,.94):1;
        const zz=z*lay*(hoof&&i>6?(pad?.891:1.293):a.otter&&i>=6?.707:1)+(kneel?.017*c*Math.sin(k*Math.PI):0)-angleShift
          +foot*knuckle*(feline||bear?.168:.091);
        let color=mix(shade,split?hex('#21191d'):dark,(split?.921:.39)*sep+(i>9?.094:0)+.125*sat(-side*s)*sat(1-k));
        if(claws)color=mix(color,mix(light,dark,.337),web*.94*ramp(i,8,9.67));
        if(a.otter){
          const tips=bell((i-9.071)/1.396)*ramp(c,.286,.934);
          color=mix(color,mix(dark,base,.253),ramp(i,3,7));
          color=mix(color,mix(light,dark,.616),tips*web);
        }
        if(a.cow&&P.patch&&i<5){
          const edge=rear?side===1?.617:.144:side===-1?.377:.061;
          color=mix(color,hex(P.patch),ramp(k-.077*c-.093*side*s,edge+.104,edge-.036));
        }
        if(P.pattern==='dutch'&&i<6&&!rear)color=mix(light,color,ramp(i,1.941,5));
        if((a.deer||a.gazelle)&&i<6)color=mix(color,dark,.72*ramp(c,.218,.906)*ramp(i,.4,2.57));
        if(tiger&&i<5){
          const stripe=bell((k-.167-.119*c)/.063)+.928*bell((k-.451+.117*c)/.069)+.819*bell((k-.675+.081*c)/.068);
          color=mix(color,dark,.839*stripe*ramp(s*side,-.142,.733)*ramp(c,.811,.071));
        }
        if(sp===SP.snowleopard&&i<6){
          const spot=ramp(Math.cos(5*angle+3*k)*Math.cos(17*k-.611*angle),.326,.882);
          color=mix(color,dark,.761*spot);
        }
        if(sp.hump&&i>8)color=mix(color,dark,.491*ramp(c,.719,.888));
        if((a.feline||a.canine||bear)&&i>7){
          const toe=bell((i-8.7)/1.17)*ramp(c,.148,.974)*(1-sep);
          color=mix(color,light,(bear?.201:.313)*toe);
        }
        const rootLength=rear?(hare?.34:large?.267:.138):.134;
        const tendon=i<3?rootLength*sat(side*s)*ramp(i,3,.5):0;
        return g.point([xx,yy+side*foot*tendon,zz],color,part,i>6?.132:shin?.663:.882);
      },row);
    }
    const mid=g.point([row.reduce((v,u)=>v+u.p[0],0)/20,row.reduce((v,u)=>v+u.p[1],0)/20,0],paw,{kind:'foot',side,rear,w:1},0);
    for(let j=0;j<row.length;j++)g.triangle(row[j],row[(j+1)%row.length],mid);
  }
  function sweptTail(a,root,z){
    const {g,sp,cat,dog,fox,white,desert,large,lion,tiger,snow,otter,hare,bear,base,light,dark,P,L,bw,rest,sit,pat}=a;
    if(sp.tail==='none'){
      const end=g.point([-L-.014,0,z],base,{kind:'spine',x:-1},.29);
      for(let j=0;j<24;j++)g.triangle(root[(j+1)%24],root[j],end);
      return;
    }
    const plume=fox||white||desert,tuft=sp.tail==='tuft';
    const floor=r=>Math.max(.015+r-z,-.84);
    const start=dog?.091:snow?.11:cat?.062:otter?.115:.069;
    // 以尾根为原点，向后、横向、高差、半径。先定脊线，再平行移动截面防止扭折。
    let path=[[0,0,0,start]];
    if(sp===SP.pig){
      path.push([.048,0,.029,.028]);
      for(let j=0;j<10;j++){
        const u=-1.286+j*.589;
        path.push([.053+.063*Math.cos(u),j*.009,.101+.058*Math.sin(u),.021-j*.00115]);
      }
    }else if(sp===SP.dragon){
      path.push([.163,.048,-.053,.122],[.367,.183,-.202,.077],[.489,.362,-.185,.057],[.427,.481,.039,.027]);
      lock(a,[-L-.489,.362,z-.185],[-L-.402,.536,z+.134],[1,0,0],.342,.086,dark,light,.111,{kind:'tail',w:1});
    }else if(sp.tail==='short'&&(a.deer||a.gazelle||sp===SP.hippo)){
      const u=a.gazelle?.104:a.deer?.076:-.076;
      path.push([.034,0,.02,.063],[.088,0,.37*u,.052],[.139,.004,.759*u,.036],[.185,.009,u,.014]);
    }else if((rest||sit)&&(cat||plume||large||otter||sp.plan==='upright')){
      const r=plume?.133:snow?.094:otter?.068:.048;
      path.push([.099,.034,-.045,start*.94],[.146,.213,floor(r)+.069,r],
        [.037,.312,floor(r)+.015,r],[-.208,bw+.113,floor(r),r*.978],
        [-.452,bw+.087,floor(r)+.021,r*.61],[-.551,bw+.04,floor(r)+.039,.018]);
    }else if(dog){
      path.push([.069,.012,.121,.098],[.072,.04,.256,.113],[-.057,.061,.341,.124],
        [-.2,.046,.292,.111],[-.229,-.013,.193,.084],[-.156,-.062,.133,.069],[-.104,-.114,.146,.043]);
    }else if(cat){
      path.push([.118,.032,.069,.054],[.209,.111,.236,.051],[.283,.189,.442,.048],
        [.371,.249,.539,.05],[.465,.303,.526,.045],[.507,.353,.471,.029]);
    }else if(plume){
      if(white)path.push([.133,.008,.048,.117],[.254,.063,.178,.184],[.269,.135,.331,.161],[.207,.176,.476,.116],[.174,.211,.563,.009]);
      else if(desert)path.push([.096,.021,-.021,.073],[.201,.082,-.087,.093],[.317,.167,-.163,.112],[.409,.244,-.217,.091],[.493,.327,-.207,.048],[.536,.36,-.173,.007]);
      else path.push([.147,.039,.046,.096],[.329,.084,.039,.146],[.532,.154,-.048,.165],[.663,.21,-.12,.124],[.772,.245,-.129,.071],[.837,.267,-.081,.005]);
    }else if(otter){
      path.push([.116,.012,-.032,.105],[.24,.061,-.105,.083],[.342,.128,floor(.067),.065],[.427,.222,floor(.046),.042],[.49,.338,floor(.02)+.011,.023]);
    }else if(bear){
      path.push([.037,0,-.009,.071],[.062,0,-.028,.056],[.074,0,-.049,.029]);
    }else if(hare){
      path.push([.021,0,.018,.086],[.057,0,.048,.099],[.087,0,.073,.094]);
    }else if(sp.tail==='short'){
      path.push([.041,0,.024,.086],[.087,0,.044,.089],[.117,0,.056,.064],[.141,0,.061,.038]);
    }else if(tuft&&a.hoof){
      const h=Math.min(z-.117,sp.shag?.594:.784);
      path.push([.084,.014,-h*.163,.037],[.113,.019,-h*.466,.025],[.151,.078,-h*.749,.028],
        [.198,.104,-h*.895,sp.shag?.078:.056],[.257,.136,-h*.987,.037],[.284,.141,-h,.009]);
    }else if(snow){
      path.push([.155,.032,-.059,.095],[.321,.076,-.223,.107],[.416,.194,-.349,.116],
        [.367,.36,-.387,.115],[.231,.476,-.293,.106],[.124,.531,-.196,.091]);
    }else{
      path.push([.134,.001,-.123,tuft?.032:.055],[.227,.039,-.317,tuft?.026:.046],
        [.331,.148,-.485,tuft?.023:.043],[.435,.274,-.53,tuft?.043:.042],
        [.536,.341,-.494,tuft?.055:.041],[.582,.405,-.408,tuft?.008:.034]);
    }
    path=path.map(([x,y,h,r])=>[-L-x,y,Math.max(r+.005,z+h),r]);
    const pts=smoothPath(path,sp.disc?2:4),end=pts.length-1;
    const p=pts[end],D=nrm(sub(p,pts[end-1]));
    for(const [u,r] of [[.36,.932],[.726,.686],[.917,.396]])pts.push([p[0]+D[0]*p[3]*u,p[1]+D[1]*p[3]*u,p[2]+D[2]*p[3]*u,p[3]*r]);
    let Y=[0,1,0],last=root;
    for(let i=1;i<pts.length;i++){
      const k=Math.min(1,i/end),s=pts[i],part={kind:'tail',w:hare?k*.226:k};
      const X=nrm(sub(pts[Math.min(i+1,pts.length-1)],pts[i-1]));
      const Z=nrm(cross(Y,X));Y=cross(X,Z);
      const ring=g.ring(12,theta=>{
        const c=Math.cos(theta),d=Math.sin(theta);
        const rr=s[3]*(1+(plume||dog?.057*Math.sin(5*theta+k*6):0));
        const q=[s[0]+rr*(Y[0]*c+Z[0]*d),s[1]+rr*(Y[1]*c+Z[1]*d),s[2]+rr*(Y[2]*c+Z[2]*d)];
        const striped=tiger||snow||pat==='tabby'||pat==='mackerel';
        let col=pat==='point'?dark:striped?mix(base,dark,ramp(Math.sin((cat?27:34)*k+1.18+.41*c),-.17,.67)*.975):base;
        if(cat&&striped)col=mix(col,light,ramp(k,.91,.993)*.68);
        if(plume||dog)col=mix(base,desert?dark:light,Math.max(ramp(k,.62+.056*d,.783),dog?.8*ramp(-d,.16,.8):0));
        if(hare||a.deer)col=mix(base,light,.78);
        if(bear)col=mix(base,dark,.251*k);
        if(a.gazelle)col=mix(base,dark,ramp(k,.51,.746));
        if(tuft)col=mix(base,dark,ramp(k,.52,.692));
        return g.point(q,col,part,.54);
      });
      g.link(ring,last);last=ring;
    }
    const tip=g.point([p[0]+D[0]*p[3],p[1]+D[1]*p[3],p[2]+D[2]*p[3]],last[0].c,{kind:'tail',w:1},0);
    for(let j=0;j<12;j++)g.triangle(last[(j+1)%12],last[j],tip);
  }
  // 鼻梁、颧骨、眼窝、下巴和须垫在同一个坐标系中雕刻。正面以 y、z 定位眼睑与唇线。
  function portrait(a,body){
    const shoulder=body[body.length-1];
    const {t,g,sp,P,hx,hz,R,head,cat,dog,fox,white,desert,lion,tiger,snow,feline,large,canine,bear,otter,hare,base,dark,light,rest,sit,pat}=a;
    const {deer,gazelle,ungulate,cow,ox,jersey,tibet,siam}=a;
    const horse=!!sp.stripes,cattle=sp===SP.cow||sp===SP.yak,hippo=sp===SP.hippo,capy=sp===SP.capybara;
    const [depth,width,crown,jaw,cheek,bridge,pads,eyeY,eyeZ,eyeW,eyeH,tilt]=
      siam?[.899,.928,.849,.788,.111,.194,.137,.461,.077,.196,.198,.189]:
      cat?[.793,1.042,.886,.715,.094,.096,.179,.456,.061,.224,.237,.101]:
      dog?[.913,1.024,.987,.856,.139,.431,.083,.497,.152,.167,.148,.167]:
      fox?[.877,.913,.829,.703,.177,.654,.079,.527,.132,.173,.138,.319]:
      white?[.871,1.073,.94,.828,.153,.354,.087,.483,.097,.155,.16,.108]:
      desert?[.795,.932,.889,.656,.152,.368,.059,.491,.072,.211,.248,.241]:
      lion?[.965,1.044,.944,1.079,.129,.384,.245,.466,.141,.176,.153,.118]:
      tiger?[.942,1.063,.965,1.023,.111,.242,.182,.492,.106,.192,.162,.096]:
      snow?[.836,1.053,.881,.917,.105,.163,.169,.486,.093,.194,.187,.108]:
      sp===SP.polarbear?[1.087,.918,.82,.894,.053,.519,.071,.531,.174,.116,.101,.11]:
      bear?[.941,1.029,.948,.974,.056,.432,.078,.509,.17,.118,.109,.132]:
      otter?[.899,1.033,.767,.682,.071,.243,.127,.511,.113,.132,.129,.018]:
      deer?P.antler?[.983,.881,.978,.989,.074,.516,.061,.618,.156,.169,.17,.137]:
        [.906,.924,.976,.906,.069,.38,.053,.593,.133,.196,.213,.142]:
      gazelle?tibet?[.977,.836,.906,.878,.062,.476,.049,.704,.212,.151,.164,.228]:
        [1.043,.755,.891,.847,.047,.563,.034,.714,.214,.145,.158,.259]:
      horse?[1.052,.817,.914,1.083,.096,.772,.016,.739,.284,.121,.149,.056]:
      sp===SP.alpaca?[.865,.944,.887,.839,.123,.398,.053,.572,.086,.164,.146,.139]:
      sp===SP.sheep?[.947,.864,.893,1.048,.094,.368,.046,.639,.172,.162,.163,.125]:
      sp.hump?[1.026,.784,.729,.874,.073,.649,.086,.663,.194,.179,.146,.101]:
      sp.shag?[1.037,1.121,.974,1.098,.117,.364,.069,.644,.175,.158,.158,.126]:
      jersey?[.944,.987,.898,1.108,.087,.303,.078,.642,.219,.182,.177,.108]:
      ox?[.957,1.09,.853,1.141,.094,.318,.067,.664,.213,.152,.161,.099]:
      cow?[.911,1.039,.908,1.117,.105,.286,.077,.616,.212,.177,.19,.061]:
      sp.disc?[.939,1.033,.909,.944,.123,.324,.056,.527,.133,.162,.169,.063]:
      hippo?[.976,.993,.743,.948,.163,.426,.066,.558,.477,.115,.133,.028]:
      capy?[1.056,.849,.847,.933,.075,.395,.077,.673,.216,.131,.107,.048]:
      sp===SP.dragon?[.913,.962,.95,.835,.131,.421,.129,.542,.118,.209,.224,.213]:
      sp===SP.arctichare?[1.071,.824,.959,.863,.096,.207,.101,.708,.127,.138,.166,.141]:
      [.955,.951,.939,.81,.112,.13,.121,.664,.131,.199,.229,.087];
    const at=(x,y,z)=>[hx+R*x,y*R,hz+R*z];
    const coord=(y,z,x=Math.sqrt(Math.max(0,1-y*y-z*z)))=>{
      const u=Math.abs(y),front=sat(x*1.3),temple=bell((z+.223)/.296);
      const under=ramp(-z,.21,.94);
      const brow=bell((u-eyeY*.953)/.278)*bell((z-eyeZ-eyeH-.064-tilt*(u-eyeY))/.13);
      const socket=bell((u-eyeY)/(eyeW*1.01))*bell((z-eyeZ-tilt*(u-eyeY))/(eyeH*1.08));
      const lobe=bell((u-(large?.211:.184))/(large?.232:.182))*bell((z+(large?.356:.342))/.223);
      const chin=bell((z+.625)/.22)*bell(u/(large?.452:.345));
      if(cattle){
        // 牛的上唇与鼻镜几乎竖直，槽形鼻翼向两侧伸，额骨宽平。牦牛鼻吻更低、骨脊更重。
        const yak=!!sp.shag,h=yak?.421:jersey?.318:.361;
        const snub=Math.exp(-(((z+h)/(yak?.414:.376))**4+(u/(yak?.772:jersey?.647:.682))**4))*front;
        const shield=bell((z-.546)/.316),browRidge=.061*shield*bell(u/.57);
        const jowl=bell((z+.209)/.397)*bell((u-.741)/.174);
        const nostril=bell((z+.289)/.141)*bell((u-.292)/.181);
        const lift=ramp(x,.081,.772)*ramp(-z,-.724,.046);
        const X=depth*x+snub*(bridge+.742*(1-x)+.044*nostril)+front*(.089*brow-.049*socket+browRidge+.041*jowl);
        const Y=y*(width+cheek*temple+snub*(yak?.237:jersey?.333:.394)+.044*shield+.046*jowl);
        const Z=z*(z>0?crown:jaw)-lift*(yak?.31:jersey?.273:ox?.195:.218)+.031*brow;
        return at(X,Y,Z);
      }
      if(ungulate){
        const longFace=horse||sp.hump;
        const sheep=sp===SP.sheep;
        const broad=horse?.572:sp.hump?.536:deer?.417:gazelle?.372:sheep?.506:.526;
        const stop=Math.exp(-((u/broad)**4+((z+(sp.hump?.291:.361))/(longFace?.51:.439))**4));
        const lip=(sp.hump?.304:horse?.243:sp.wool?.196:.143)*stop*front;
        const slope=horse?.749:deer?P.antler?.478:.348:gazelle?.363:sp.hump?.238:sheep?.369:.197;
        // 鼻镜上缘圆，下唇略后缩。加深驼科分唇沟，保留上唇两侧可独立辨认的隆起。
        const split=(sp.hump||sp.wool)?bell(u/.062)*bell((z+.332)/.193):0;
        const round=longFace?stop*sat(1-x)*.491:0;
        const chinPad=bell((z+.545)/.252)*bell(u/.478)*(sp.hump?.153:sp.wool?.089:deer?.192:.099);
        const browPad=sp.hump?.085:.053;
        const drop=longFace?ramp(x,.11,.828)*(.36+.64*ramp(-z,-.562,.158)):sat(x)**1.703;
        return at(depth*x+front*(bridge*stop+pads*lobe+browPad*brow-.037*socket+round+chinPad-.077*split),
          y*(width+cheek*temple+lip-under*(deer||gazelle?.179:sp.wool?.157:.051)),
          z*(z>0?crown:jaw)-slope*drop+.041*brow+front*(sp.hump?.056*stop-.06*chinPad:0));
      }
      if(hippo||capy){
        const lip=Math.exp(-(((z+.241)/(hippo?.496:.563))**4)),mask=lip*front;
        const pad=bell((u-(hippo?.466:.27))/(hippo?.211:.126))*bell((z-(hippo?.148:.019))/.168);
        const socket=bell((u-eyeY)/.191)*bell((z-eyeZ)/.221);
        return at(depth*x+mask*(bridge+.776*(1-x))+.056*brow+.068*pad*front,
          y*(width+mask*(hippo?.394:.098))+.052*y*socket,
          z*(z>0?crown:jaw)+.027*brow+front*((hippo?.061:.038)*pad+.064*socket));
      }
      if(bear){
        // 熊鼻梁有宽阔的前端和承托下颌，沿颊部自然收窄，侧看保留短而厚的下唇。
        const polar=sp===SP.polarbear;
        const pad=Math.exp(-((u/(polar?.447:.481))**4+((z+.269)/.429)**4));
        const lower=bell((z+.594)/.241)*bell(u/.416);
        return at(depth*x+front*((bridge+.289*(1-x))*pad+pads*lobe+.169*lower+.061*brow-.042*socket),
          y*(width+cheek*temple+.167*pad*front+.049*under),z*(z>0?crown:jaw)-.038*lower*front);
      }
      const ridge=dog||sp.disc?Math.exp(-((u/(dog?.361:.532))**4+((z+.254)/(dog?.284:.311))**4)):
        large?Math.exp(-((u/(lion?.471:.443))**4+((z+.271)/.346)**2)):bell(u/(fox?.303:.26))*bell((z+.197)/(fox?.326:canine?.267:.335));
      const x1=depth*x+front*(bridge*ridge+pads*lobe+
        (tiger?.069:large?.118:dog?.097:.072)*brow-(tiger?.034:large?.058:.07)*socket+(tiger?.271:large?.329:dog?.203:.058)*chin);
      const y1=y*(width+cheek*temple+(tiger?.094:large?.067:dog?.015:-.105)*under+(large?.157*ridge*front:0));
      const z1=z*(z>0?crown:jaw)+(fox?.146:cat?.031:0)*u**4-(large?.031:0)*front;
      const q=at(x1,y1,z1);
      if(tiger&&u>.587){
        const width=ramp(u,.587,.946);
        const wave=bell((z+.022+.236*x)/.168)+.92*bell((z+.339+.201*x)/.162);
        const cheek=.117*width*wave;
        q[1]+=Math.sign(y)*R*cheek;
        q[2]-=R*cheek*.626;
        q[0]-=R*cheek*.841;
      }
      return q;
    };
    const mask=(x,y,z)=>{
      const u=Math.abs(y),front=ramp(x,-.036,.68);
      let c=base;
      if(sp===SP.meerkat)c=mix(c,dark,bell((u-eyeY)/.267)*bell((z-eyeZ)/.288)*front);
      if(sp===SP.monkey)c=mix(c,light,ramp(.83-u,-.033,.071)*ramp(.519-.24*bell(u/.19)-z,-.059,.119)*front);
      if(ungulate||sp.blunt||sp.disc||sp===SP.dragon){
        const lip=front*ramp(-z,.022,.316)*ramp(x,.283,.667);
        const orbit=bell((u-eyeY)/(eyeW*1.389))*bell((z-eyeZ)/(eyeH*1.409))*front;
        if(horse){
          // 让额纹从脑后收往鼻梁，眼眶外留白。分离鼻镜与条纹，避免原来沿角度突变的锯齿。
          const bar=Math.cos(12.85*u+1.24*z+1.42*y*y*z+.316*Math.sin(6*z));
          const line=ramp(bar,-.727,.633)*ramp(x,-.774,.457)*ramp(-z,.41,.013);
          c=mix(base,dark,line*.932);
          c=mix(c,base,.911*ramp(u,.945,.758)*orbit);
          c=mix(c,dark,.867*bell((u-.954+.121*z)/.073)*ramp(x,-.378,.176)*ramp(z,-.512,.189));
          c=mix(c,dark,orbit*.546);
          return mix(c,hex(P.muzzle||P.dark),ramp(-z+.036*Math.cos(9*y)-.284*u,.059,.224)*ramp(x,.346,.79));
        }
        if(deer)c=mix(base,light,ramp(.185-.196*z-u,-.028,.12)*front);
        if(gazelle){
          const eyeLine=bell((u-.483-.379*z)/.116);
          c=mix(base,dark,eyeLine*front);
          c=mix(c,light,bell((u-.632-.233*z)/.111)*front);
        }
        if(sp.hump){
          const browLine=bell((u-.582)/.314)*bell((z-.416+.284*u)/.184);
          const jaw=front*ramp(-z,.119,.508)*ramp(u,.764,.316);
          c=mix(c,light,.59*browLine+.731*jaw);
          c=mix(c,dark,.891*orbit+.292*front*bell((z+.162)/.168)*bell(u/.482));
          return mix(c,hex(P.nose||P.dark),ramp(-z,.587,.708)*front*.396);
        }
        if(cattle){
          if(P.patch){
            const blaze=u-.127*z+.092*Math.sin(7*z+4*y)+.041*Math.sin(14*y-4*z);
            c=mix(c,hex(P.patch),ramp(blaze,.276,.384));
          }
          const field=Math.hypot(u/(jersey?.589:.664),(z+(sp.shag?.396:.334))/(sp.shag?.368:.319));
          const patch=ramp(field,1.112,.883)*ramp(x,.247,.581);
          const ring=bell((field-1.1)/.286)*front;
          c=mix(c,light,Math.min(.736,orbit*(jersey?.621:.217)+ring*(sp.shag?.347:.472)));
          const nose=hex(P.muzzle||P.nose||P.dark);
          if(sp.shag&&base[0]<.46){
            // 黑牦牛冬毛的眼下有一小片褐金色底绒。桶形吻部的上方偏暖，鼻孔保留深影。
            const u0=bell((u-.607)/.219),band=bell((z-.322-.141*(u-.647))/.124);
            const lower=bell((z+.034+.33*(u-.653))/.067);
            c=mix(c,hex('#bd9878'),front*(u0*(.329*band+.183*lower)+.184*ring));
            c=mix(c,light,front*.238*bell(u/.285)*bell((z-.129)/.289));
            const velvet=mix(nose,hex('#977b78'),.169+.247*bell((z+.202)/.155)+.087*bell((field-.807)/.063));
            return mix(c,velvet,patch);
          }
          const velvet=mix(mix(nose,light,.211*bell((z+.189)/.103)),dark,.296*ramp(-z,.367,.667));
          return mix(c,velvet,patch);
        }
        if(hippo||capy){
          const shadow=front*bell((z-(hippo?.12:-.113))/(hippo?.194:.343))*bell((u-.308)/.374);
          c=mix(c,dark,(hippo?.268:.691)*shadow+.347*orbit);
          return mix(c,light,ramp(-z,.429,.788)*front*.527);
        }
        c=mix(c,dark,.436*orbit);
        const col=P.muzzle?hex(P.muzzle):capy?dark:light;
        c=mix(c,col,lip*(P.muzzle?.967:deer||sp===SP.dragon?.779:.48));
        return c;
      }
      if(pat==='point')c=mix(base,dark,ramp(.89-u*u*.991-(z+.092)**2,0,.593)*front);
      if(pat==='tux'||pat==='dutch')c=mix(base,light,ramp(.137-.275*z-u,-.039,.091)*front);
      if(pat==='tabby'||pat==='mackerel'||tiger){
        const forehead=bell((u-.074-.205*z)/.082)+.79*bell((u-.342-.214*z)/.081);
        const stripe=sat(forehead)*ramp(z,.27+.114*bell((u-.257)/.114),.511)*ramp(x,-.65,.07)*(tiger?.327:.701);
        const facebar=bell((z+.065-.42*(u-.72))/.053)+.92*bell((z+.264-.29*(u-.762))/.056);
        c=mix(c,dark,Math.max(stripe,facebar*ramp(u,.57,.844))*(tiger?.254:.718));
        if(tiger){
          const fringe=ramp(u,.559,.981)*ramp(x,-.327,.182)*ramp(z,.187,-.343);
          const warm=bell((z-.093+.314*u)/.171)*bell((u-.253)/.462);
          c=mix(c,mix(light,base,.437),sat(.958*fringe+.18*warm));
          c=mix(c,dark,.193*bell((u-.092)/.204)*bell((z-.833)/.188));
        }
        const crown=bell((u-.289-.076*Math.sin(z*4))/.104)+.618*bell(u/.131);
        c=mix(c,dark,sat(crown)*ramp(x,.12,-.563)*ramp(z,.057,.512)*(tiger?.934:.81));
      }
      if(snow){
        const ring=Math.cos(23*u+z*3)*Math.cos(15*z+x*3);
        c=mix(c,dark,ramp(ring,.21,.869)*.92*ramp(z,.24,.57));
      }
      if(bear||otter){
        const muzzle=ramp(-z,bear?-.109:.043,.299)*ramp(u,.731,.391)*front;
        const chin=sp===SP.brownbear?mix(light,hex('#efc894'),.446):light;
        c=mix(c,chin,muzzle*(otter?.844:.934));
        c=mix(c,dark,.281*bell((u-eyeY)/.259)*bell((z-eyeZ)/.211)*front);
      }
      const ruff=ramp(-z+(canine?.265:.063)*u-.154*bell((u-.471)/.228),.009,.142);
      const cream=canine?ruff*ramp(x,-.83,.42):feline?ramp(-z+.109*bell((u-.18)/.36)-.31*u*u,.022,.245)*ramp(x,.12,.73):0;
      const brow=tiger?bell((u-.509)/.169)*bell((z-.362-.139*(u-.509))/.078)*front:
        bell((u-eyeY+.073)/.151)*bell((z-(eyeZ+eyeH+.142)+.234*(u-eyeY))/.087)*front;
      c=mix(c,light,Math.max(cream*(pat==='point'?.069:pat==='solid'?.252:.967),large?brow*.992:0));
      if(dog)c=mix(c,P.brows?hex(P.brows):light,brow*.492);
      const orbit=bell((u-eyeY)/(eyeW*1.23))*bell((z-eyeZ-.18*(u-eyeY))/(eyeH*1.18));
      c=mix(c,dark,.426*orbit*front);
      const blush=bell((u-eyeY-.124)/.187)*bell((z-eyeZ+eyeH+.066)/.089);
      c=mix(c,hex('#fb8672'),(bear?.058:large?.083:dog?.166:.289)*blush*front);
      return c;
    };
    const occ=-.664;
    // 枕骨开口斜向肩胛。背侧的经线绕过后脑，下方的经线止于喉头。
    const radial=(d,c,s)=>{
      const phi=Math.acos(d),u=sat((phi-.795)/(Math.acos(occ)-.795));
      const angle=phi+u*((rest?.273:.687)*s-.316*c*c);
      const r=Math.sin(angle);
      return [Math.cos(angle),r*c,r*s];
    };
    const neck=sp.neck&&!rest,neckN=neck?sp.stripes?21:13:7;
    const upper=body.slice(16);
    let row=shoulder;
    for(let i=1;i<=neckN;i++){
      const k=i/neckN,part={kind:'head',w:k*k*(3-2*k)};
      row=g.ring(24,(th,j)=>{
        const c=Math.cos(th),s=Math.sin(th),[d,u,v]=radial(occ,c,s);
        const end=coord(u,v,d),start=shoulder[j],q=mix(start.p,end,k);
        const bow=Math.sin(k*Math.PI);
        q[0]+=R*bow*(.016*sat(s)+.096*sat(-s));
        q[1]+=R*c*bow*(large?.033:rest?.034:-.034);
        q[2]-=R*bow*(sat(s)*.039+sat(-s)*.013);
        let color=mix(start.c,mask(d,u,v),k);
        color=mix(color,light,ramp(-s,.151,.903)*bow*(pat==='point'?.06:.79));
        if(neck){
          // 鹿的枕部与喉部均圆，羚羊的颈柱更直。驼科在颈根前探，向头部回收。
          const width=deer?P.antler?.169:.118:gazelle?.086:sp.hump?.137:horse?.174:.166;
          const rise=sp.hump?.049:horse?.081:deer?.019:-.029;
          const drift=sp.hump?.089*Math.sin(k*TAU)+.062*bow:sp===SP.alpaca?.024*Math.sin(k*TAU):deer?-.024*bow:0;
          const axis=mixScalar(a.L*.631,hx-R*.211,k)+drift;
          const depth=width*(1+.416*sat(s))*(1+.272*bell(k/.319));
          const center=mixScalar(a.bz+a.bh*.352,hz-R*.193,k);
          const w=ramp(k,0,.378)*ramp(k,1,.619);
          q[0]=mixScalar(q[0],axis-s*depth,w);
          q[1]=mixScalar(q[1],width*c,w);
          q[2]=mixScalar(q[2],center+rise*s,w);
          if(deer&&P.antler){
            const ridge=sat(s)*bow;
            q[0]-=.031*ridge;
            q[2]+=.062*ridge;
            color=mix(color,dark,.586*ridge+.182*bow);
            color=mix(color,light,.743*sat(-s)*bow);
          }
          if(horse){
            const crest=sat(s)**13*bow;
            q[0]-=.172*crest;q[2]+=.082*crest;
            const stripe=ramp(Math.cos(23*k-1.302*s+.19*Math.sin(9*k)),-.54,.653);
            color=mix(base,dark,Math.max(crest,stripe*(1-.872*ramp(k,.768,1))));
          }
          if(sp.hump){
            const ridge=sat(s)**4*bow,hair=Math.sin(27*k+1.348*c);
            q[0]-=.032*ridge*(1+.302*hair);
            color=mix(color,dark,(.49+.161*hair)*ridge+.119*bow);
            color=mix(color,light,.346*sat(-s)*bow);
          }
          if(sp===SP.alpaca){
            const curl=.012*Math.cos(26*k+4*th)*bow;
            q[1]+=curl*c;q[0]-=curl*s;
          }
        }
        return g.point(q,color,part,.765);
      },row);
      upper.push(row);
    }
    // 肩胛弧沿着背线抬向枕骨。统一参数间距，避免肩峰的相邻截面互相折返。
    for(let j=0;j<24;j++){
      const th=j*TAU/24,c=Math.cos(th),s=Math.sin(th),dorsal=ramp(s,-.39,.53);
      const last=neck?14:upper.length-1;
      const start=upper[0][j].p,end=upper[last][j].p;
      const p1=[mixScalar(start[0],end[0],.52),start[1]+c*a.bw*.329,start[2]+a.bh*.068*s];
      const p2=[end[0]-R*.163,mixScalar(start[1],end[1],.375),end[2]-R*(rest?.026:bear?.033:hare?.082:.311)];
      for(let i=1;i<=last;i++){
        const v=upper[i][j],k=i/last,h=1-k;
        for(let b=0;b<3;b++){
          const q=h*h*h*start[b]+3*h*h*k*p1[b]+3*h*k*k*p2[b]+k*k*k*end[b];
          v.p[b]=mixScalar(v.p[b],q,dorsal);
        }
        if(cat||canine||large&&!lion){
          // 从玩家背后的视点仍可看见肩胛和夹在二者之间的脊沟，肩线不随颈部转动而断开。
          const lift=bell((k-.393)/.239),blade=bell((Math.abs(c)-.581)/.337)*ramp(s,-.139,.58);
          const nape=bell((k-.77)/.17);
          v.p[1]*=1+(cat?.185:.112)*lift*(.38+.62*blade)-.039*nape;
          v.p[2]+=R*(lift*(.071*blade-.019*sat(s)**8)+.034*nape*s);
          if(pat==='tabby'||pat==='mackerel'||tiger){
            const a=Math.abs(c),line=bell((a-.288-.147*Math.sin(k*7))/.128)+.43*bell(a/.176);
            const chevron=bell((k-.554-.143*a)/.063)+.741*bell((k-.284-.131*a)/.067);
            const pattern=Math.max(sat(line)*ramp(k,.497,.926),sat(chevron)*ramp(a,.942,.274));
            v.c=mix(v.c,dark,pattern*ramp(s,.011,.774)*(tiger?.903:.597));
          }
        }
        if(tiger){
          // 肩胛外缘顺行走方向前倾，颈下的浅毛从下巴自然收进白胸。
          const lift=bell((k-.544)/.279),side=ramp(Math.abs(c),.541,.934);
          v.p[1]+=R*.111*c*lift;
          v.p[0]+=R*.047*Math.max(0,-s)*lift;
          v.p[2]+=R*.035*s*lift;
          if(i>=12){
            const band=bell((k-.733-.089*s)/.056)+.713*bell((k-.864-.149*s)/.041);
            v.c=mix(v.c,dark,.818*sat(band)*side*ramp(s,-.411,.349));
            v.c=mix(v.c,light,.741*ramp(-s,.301,.916));
          }
        }
        if(lion&&P.mane){
          const fluff=ramp(k,.019,.773)*(1-.37*ramp(k,.769,1));
          const strand=Math.cos(7*th-2.27*k)+.38*Math.cos(5*th+1.3*k);
          v.p[0]-=R*fluff*(.133+.147*s);
          v.p[1]+=R*c*fluff*(.517+.083*strand);
          v.p[2]+=R*s*fluff*((s<0?(rest?.015:.21):rest?.048:.361)+.057*strand);
          v.p[2]=Math.max(.034,v.p[2]);
          const gleam=.401+.244*strand+.211*s+.108*Math.sin(19*th+7*k);
          const fur=mix(mix(hex(P.mane),dark,.637),mix(hex(P.mane2||P.mane),base,.184),sat(gleam));
          v.c=mix(v.c,fur,ramp(k,.064,.336));
        }
      }
    }
    // 胸骨以圆弧回到下颌，前腿开口上方保留一段完整胸廓。长颈禽兽用第二段进喉。
    if(!rest){
      for(let j=13;j<=23;j++){
        const th=j*TAU/24,c=Math.cos(th),s=-Math.sin(th);
        const last=neck?Math.min(17,upper.length-1):upper.length-1;
        const inv=1/(last-8),start=upper[8][j].p,end=upper[last][j].p;
        const weight=ramp(s,.215,.794);
        const roundness=cattle?.15:bear||hippo?.17:sp.wool?.21:sp.hump?.136:deer||gazelle?.093:.107;
        const jut=Math.max(start[0]+a.L*roundness,end[0]);
        const h=Math.max(0,end[2]-start[2]);
        const throat=neck?.011:cow?.031:.076;
        for(let i=9;i<last;i++){
          const v=upper[i][j],k=(i-8)*inv,b=1-k;
          const p1x=start[0]+a.L*(.147+.077*s),p2x=jut-R*throat;
          const p1z=start[2]+h*.119,p2z=end[2]-h*(neck?.579:.063);
          const x=b*b*b*start[0]+3*b*b*k*p1x+3*b*k*k*p2x+k*k*k*end[0];
          const z=b*b*b*start[2]+3*b*b*k*p1z+3*b*k*k*p2z+k*k*k*end[2];
          const bulk=Math.sin(k*Math.PI)*(cattle?.103:bear?.128:canine?.076:.073);
          v.p[0]=mixScalar(v.p[0],x,weight);
          v.p[1]=mixScalar(v.p[1],mixScalar(start[1],end[1],k)+c*bulk,weight);
          v.p[2]=mixScalar(v.p[2],z,weight);
          if(cow||sp.shag)v.c=mix(v.c,dark,.236*bell((k-.77)/.149)*weight);
        }
      }
    }
    if(deer&&P.antler&&!rest){
      // 颈根披毛附着在胸廓转向喉部的表面，姿态权重跟随相应颈椎。
      for(let i=0;i<=18;i++){
        const u=i/18,h=.049*Math.sin(Math.PI*u)**1.23;
        for(let j=0;j<=12;j++){
          const v=upper[i][j],s=Math.sin(j*TAU/24);
          v.p[0]+=h*s*s*.477;
          v.p[2]+=h*s*s;
          v.p[1]*=1+h*1.467;
          v.c=mix(v.c,dark,.179*s*h/.049);
        }
      }
      // 整片喉披由颈部原有的表面向外起伏。靠颈的毛短，越近胸骨越长。
      for(let i=9;i<=21;i++)for(let j=-5;j<=5;j++){
        const v=upper[i][j+18],u=(i-9)/12,k=Math.abs(j)/5;
        const mass=Math.sin(u*Math.PI)*bell(k/.831);
        const ripple=Math.sin(3.226*j+u*3.61)+.651*Math.cos(j*1.742-u*5.274);
        const channel=(.068+.013*ripple)*mass;
        const r=bell((u+.169*k-.563)/.136)+.7*bell((u+.131*k-.31)/.147);
        v.p[0]+=channel+.021*r*mass;
        v.p[1]+=channel*j*.246;
        v.p[2]-=(.017+.019*r+.012*ripple)*mass;
        const inset=ramp(k,.901,.341)*ramp(u,1.103,.817);
        const lightness=sat(.846*inset+.079*r*mass+.064*ripple*mass);
        v.c=mix(v.c,mix(mix(base,dark,.158+.341*k),light,lightness),ramp(u,.017,.338));
      }
    }
    const muzzleRows=feline||otter||hare?[]:null;
    for(const d of [-.516,-.356,-.174,0,.17,.309,.426,.535,.633,.717,.778,.829,.869,.903,.93,.953,.971,.984,.993,.998]){
      row=g.ring(48,th=>{
        const [x,y,z]=radial(d,Math.cos(th),Math.sin(th)),q=coord(y,z,x);
        let coat=mask(x,y,z);
        if(sp.wool||sp.shag){
          const angle=Math.atan2(y,x),curl=Math.cos(7*angle+3.643*z)+.326*Math.cos(11*angle-z);
          const root=hex(P.woolShade||P.dark),tip=hex(P.wool||P.base);
          const start=(sp.shag?.519:.381)+.056*curl-.101*sat(-x);
          const mass=ramp(z,start,start+.316);
          const puff=mass*(sp.shag?.183:.273)*(1+.22*curl);
          q[0]+=R*(puff*x+.061*mass);
          q[1]+=R*puff*y;
          q[2]+=R*mass*((sp.shag?.133:.223)+.025*curl+.032*Math.sin(7*x+4*y));
          coat=mix(coat,mix(root,tip,.691+.166*curl),mass);
          if(sp.shag){
            const strand=.685*Math.cos(y*17+4*z-.407)+.315*Math.cos(23*y-3.38*z+.851);
            const bound=.358-.073*strand-.084*bell(y/.312)+.293*Math.abs(y);
            const forelock=ramp(x,.104,.676)*ramp(z,bound,bound+.174)*ramp(z,1.184,.782);
            q[0]+=R*forelock*(.089+.046*strand);
            q[2]-=R*forelock*(.144+.033*strand);
            coat=mix(coat,mix(dark,light,.413+.246*strand),forelock*.846);
          }
        }
        if(lion&&P.mane&&d<.319){
          const k=ramp(d,.284,-.666);
          q[1]+=R*Math.cos(th)*k*.299;
          q[2]+=R*Math.sin(th)*k*(rest?.03:.167);
          coat=mix(coat,mix(hex(P.mane),hex(P.mane2||P.mane),.661),ramp(d,.134,-.424));
        }
        if((cat||canine||large&&!lion&&!tiger)&&Math.abs(y)>.632){
          const h=ramp(Math.abs(y),.632,.949);
          const length=(cat?.058:snow?.073:.082)*h;
          const wave=bell((z+.022+.236*x)/.148)+.97*bell((z+.345+.203*x)/.132);
          q[1]+=Math.sign(y)*R*length*wave;
          q[2]-=R*length*.61*wave;
          q[0]-=R*length*.74*wave;
          coat=mix(coat,light,Math.min(1,h*wave)*(cat?.176:.663));
        }
        return g.point(q,coat,head,d<0?.35:0);
      },row);
      if(muzzleRows&&d>=.717)muzzleRows.push({row,r:Math.sqrt(1-d*d)});
    }
    const noseBridge=g.point(coord(0,0),mask(1,0,0),head,0);
    for(let i=0;i<48;i++)g.triangle(row[i],row[(i+1)%48],noseBridge);
    if(lion&&P.mane&&!rest){
      const undercoat=mix(hex(P.mane),dark,.572),gleam=mix(hex(P.mane2||P.mane),base,.244);
      // 连续鬃层从肩胛后端升起。每束沿肩部转向颊侧，迎光面与分缝一起变色。
      const profile=[[-1.937,.32],[-1.773,.917],[-1.543,1.183],[-1.381,1.37],[-1.138,1.471],
        [-.941,1.531],[-.748,1.523],[-.604,1.482],[-.487,1.453],[-.353,1.371],[-.231,1.218],
        [-.137,1.112],[-.045,1.036],[.069,.96],[.171,.887],[.208,.659]];
      let prior;
      for(let i=0;i<profile.length;i++){
        const [x,r]=profile[i],u=i/(profile.length-1),part={kind:'head',w:.553+.447*ramp(u,0,.554)};
        prior=g.ring(100,theta=>{
          const c=Math.cos(theta),s=Math.sin(theta),width=ramp(u,.947,.461)*ramp(u,.01,.338);
          const turn=theta+.129*Math.sin(theta*2+u*2)+.29*c*u+.138*Math.sin(3*theta-u*4);
          const trough=.643*Math.sin(15*turn+2.67*u)+.321*Math.sin(21*turn-2.3*u)+.109*Math.cos(33*turn+6*u);
          const curl=.66*Math.cos(7*theta+2.82*u)+.34*Math.sin(4*theta-3.66*u);
          const size=r+(trough*.118+curl*.064)*width;
          const rear=ramp(u,.623,0);
          const p=at(x+width*.074*curl-.283*rear*sat(s)+.116*(1-s)*width,
            c*size,s*size*(s>0?.827:.983)-.127*width-.582*rear);
          const t=sat(.336+.263*trough+.094*curl+.177*s+.268*bell((u-.714)/.116));
          return g.point(p,mix(undercoat,gleam,t),part,.286);
        },prior);
      }
    }
    const face={...a,at,coord,paint:mask,eyeY,eyeZ,eyeW,eyeH,tilt,muzzleRows};
    for(const side of [-1,1]){
      livingEye(face,side);
      if(!atelierEar(face,side))pinna(face,side);
      faceDetail(face,side);
      if(sp.horns||sp===SP.dragon)horns(face,side);
    }
    if(sp===SP.monkey)primateMuzzle(face);
    else if(ungulate||sp.blunt||sp.disc||sp===SP.dragon)herbivoreMuzzle(face);
    else muzzle(face);
    if(cow){
      // 向一侧梳起的额毛压在两角之间。黄牛短而粗，娟姗牛更薄。
      const cream=jersey?mix(base,light,.344):P.patch?mix(base,light,.55):base;
      for(let i=-2;i<=2;i++){
        const y=.123*i;
        const root=at(-.09,y,.683-.05*i*i);
        const peak=at(.674-.035*i*i,y+.181-.036*i,.667+.071*Math.cos(i*2.61)-.055*i*i);
        lock(a,root,peak,[.446,0,1],jersey?.148:.192,ox?.186:.142,
          mix(cream,dark,.159),cream,jersey?.142:.214);
      }
    }
  }
  function horns(a,s){
    const {t,sp,P,at,light,dark}=a,m=MAT().flat;
    const col=hex(P.horn||P.antler||'#dbc39b');
    const pt=(x,y,z)=>at(x,s*y,z);
    if(sp.horns==='antler'){
      if(!P.antler)return;
      tube(t,[pt(-.171,.432,.623),pt(-.309,.586,1.089),pt(-.327,.792,1.607),pt(-.43,.908,2.174)],.033,.006,col,m,9);
      tube(t,[pt(-.31,.587,1.081),pt(.018,.833,1.413),pt(.143,.869,1.812)],.022,.005,col,m,8);
      tube(t,[pt(-.33,.78,1.54),pt(-.113,1.023,1.843),pt(-.089,1.132,2.065)],.017,.004,col,m,8);
    }else if(sp.horns==='long'){
      const curve=[pt(-.043,.414,.589),pt(-.214,.543,1.194),pt(-.568,.769,1.948),pt(-.634,.831,2.46),pt(-.464,.754,2.904)];
      tube(t,curve,.041,.003,k=>mix(col,light,.179*sat(Math.sin(k*43))),m,10);
    }else if(sp.shag){
      tube(t,[pt(-.146,.58,.55),pt(-.138,1.278,.766),pt(.194,1.626,1.061),pt(.461,1.498,1.528)],.073,.005,k=>mix(col,dark,k**3),m,12);
    }else if(sp===SP.dragon){
      tube(t,[pt(-.122,.479,.58),pt(-.265,.623,1.061),pt(-.653,.673,1.313)],.071,.005,light,m,11);
    }else if(sp===SP.cow){
      const lift=a.ox?1.183:a.jersey?1.097:1.026,spread=a.ox?1.216:a.jersey?.991:1.081;
      const keys=[pt(-.13,.571,.522),pt(-.14,.783,.731),pt(-.219,spread*.951,.854),pt(-.24,spread,lift)];
      tube(t,keys,a.ox?.071:.054,.004,k=>mix(col,dark,.241*(1-k)+.594*k**5),m,11,
        [0,0,1],k=>(a.ox?.073:.057)*(1-k**1.66)*(1+.031*Math.cos(k*38))+.0027);
    }
  }
  function herbivoreMuzzle(a){
    const {g,t,sp,P,coord,R,dark,head,base}=a,m=MAT().flat;
    const cattle=sp===SP.cow||sp.shag,hippo=sp===SP.hippo,capy=sp===SP.capybara;
    const nose=hex(P.nose||P.dark),ink=hex('#35272a');
    const wide=cattle||sp.stripes||sp.disc||hippo||capy||sp.hump||sp===SP.dragon;
    const w=sp.disc?.391:wide?.249:sp.wool?.151:.145,z=sp.disc?-.155:hippo?-.138:-.223;
    const lip=(y,h,dx=.013)=>{const p=coord(y,h);p[0]+=R*dx;return p;};
    if(sp.disc||!wide){
      let row;
      const r=sp.disc?.223:.088;
      for(const u of [-.166,-.063,.016,.083,.131,.148]){
        const f=u<0?.813:u>.129?.804:1;
        row=g.ring(24,angle=>{
          const c=Math.cos(angle),s=Math.sin(angle);
          const p=lip(0,z,u*(sp.disc?1:.664));p[1]+=R*w*f*c*(sp.disc?1:1+.248*s);p[2]+=R*r*f*s;
          return g.point(p,mix(nose,ink,u<0?.226:.034),head,.256);
        },row);
      }
      const v=g.point(lip(0,z,sp.disc?.155:.106),nose,head,0);
      for(let j=0;j<24;j++)g.triangle(row[j],row[(j+1)%24],v);
    }
    if(sp.disc){
      for(const s of [-1,1]){
        const p=lip(0,z,.145);p[1]+=s*R*.155;
        ell(t,p,[.039*R,.063*R,.091*R],()=>mix(ink,dark,.236),m,5,9,-.17,s*.217);
      }
    }else if(wide){
      // 鼻翼随吻部曲面扭转，鼻孔与鼻唇沟共享面部参数，侧看也能分辨边缘。
      const [uy,vz,rx,ry,slant]=sp.hump?[.313,-.138,.108,.043,.573]:
        sp.stripes?[.356,-.286,.091,.135,-.381]:cattle?[.324,-.278,.124,.089,.306]:
        hippo?[.451,.144,.112,.086,.287]:capy?[.248,.012,.081,.048,-.614]:[.29,-.146,.067,.093,.093];
      const blackYak=sp.shag&&base[0]<.46;
      const skin=hex(P.muzzle||P.nose||P.dark),pit=blackYak?hex('#110c12'):mix(hex('#201820'),nose,.213);
      const rim=blackYak?hex('#765951'):mix(skin,a.light,sp.hump?.318:.217);
      for(const s of [-1,1]){
        let row;
        const center=g.point(lip(s*uy,vz,.018),pit,head,0);
        for(const [k,d,col] of [[.65,.021,pit],[.879,.042,mix(ink,skin,.277)],[1.081,.047,rim],[1.346,-.029,skin]]){
          const next=g.ring(14,th=>{
            const c=Math.cos(th),b=s*Math.sin(th);
            const u=uy+k*rx*c,v=vz+k*(ry*b+slant*rx*c-.037*c*c);
            return g.point(lip(s*u,v,d),col,head,0);
          });
          for(let i=0;i<14;i++){
            const j=(i+1)%14;
            if(!row)g.triangle(center,next[i],next[j]);else g.face(row[i],next[i],next[j],row[j]);
          }
          row=next;
        }
      }
    }
    const radius=sp.hump?.392:hippo?.614:cattle?.488:capy?.291:wide?.417:.244;
    const h=sp.disc?-.531:hippo?-.423:capy?-.388:sp.hump?-.474:cattle?-.521:-.455;
    const shade=mix(ink,dark,.216);
    const line=[-1,-.816,-.64,-.36,-.16,0,.16,.36,.64,.816,1].map(k=>{
      const y=h+(sp.hump?.047:hippo?.043:capy?.024:cattle?.037:.086)*k*k;
      return lip(radius*k,y+(sp.hump||sp.wool?.063:capy?.047:0)*bell(k/.277),.016);
    });
    tube(t,line,.014*R,.01*R,shade,m,5);
    if(sp.hump||sp.wool||capy)tube(t,[lip(0,sp.hump?-.213:capy?.019:-.236,.018),lip(0,h+.12,.018),line[5]],.014*R,.011*R,shade,m,5);
    if(sp.hump){
      for(const s of [-1,1]){
        const point=a.at(.39,s*.25,-.535);
        point[2]=Math.max(.049,point[2]-.146*R);
        lock(a,a.at(.58,s*.21,-.337),point,[0,s,0],.213,.088,base,mix(a.light,dark,.341),.063);
      }
    }
  }
  // 毛束沿发根到尖端逐渐变薄。根部藏入原有轮廓，亮边沿毛流走。
  function lock(a,b,tip,flat,width,thick,root,end,curve,part=a.head){
    const {g,R}=a,dir=nrm(sub(tip,b)),span=nrm(cross(flat,dir)),normal=cross(dir,span);
    let row;
    for(const u of [0,.29,.58,.823,.989]){
      const h=Math.sin(u*Math.PI),r=(.52+.776*h)*(1-u**1.58),p=mix(b,tip,u);
      row=g.ring(7,theta=>{
        const c=Math.cos(theta),s=Math.sin(theta);
        const q=p.map((v,i)=>v+R*(span[i]*width*c*r+normal[i]*(thick*r*s+curve*h)));
        return g.point(q,mix(root,end,sat(.168+u*.541+.232*s)),part,.24);
      },row);
    }
    const v=g.point(tip,end,part,0);
    for(let j=0;j<7;j++)g.triangle(row[j],row[(j+1)%7],v);
  }
  function faceDetail(a,s){
    const {g,head,at,P,coord,paint,cat,dog,fox,white,desert,lion,tiger,snow,large,feline,pat,base,light,dark,R}=a;
    // 笔触有弧度和收尖，投到同一个脸部曲面。正面纹路不依赖稀疏的顶点颜色插值。
    const brush=(path,col,height=.012)=>{
      const pts=smoothPath(path,3);
      let prev;
      for(const [i,[y,z,w]] of pts.entries()){
        const [a,b]=pts[Math.max(0,i-1)],[c,d]=pts[Math.min(pts.length-1,i+1)];
        const l=Math.hypot(c-a,d-b)||1;
        const row=(tiger?[-1,-.657,0,.657,1]:[-1,0,1]).map(k=>{
          const progress=i/(pts.length-1);
          const width=tiger?w*(1.413-.36*progress):w;
          const u=y+k*width*(d-b)/l,v=z-k*width*(c-a)/l,p=coord(s*u,v);
          const lift=tiger?height*.737:height;
          p[0]+=R*(lift-.003*k*k);p[1]+=s*u*R*lift;p[2]+=v*R*lift;
          const adjacent=tiger?paint(Math.sqrt(Math.max(0,1-u*u-v*v)),s*u,v):base;
          const softness=tiger?sat(.046+.856*k**4+.086*progress+.612*bell(progress/.173)):k?.184:0;
          return g.point(p,mix(col,adjacent,softness),head,0);
        });
        if(prev)for(let j=0;j<row.length-1;j++){
          if(s>0)g.face(prev[j],prev[j+1],row[j+1],row[j]);
          else g.face(prev[j+1],prev[j],row[j],row[j+1]);
        }
        prev=row;
      }
    };
    if(tiger){
      const bar=mix(dark,base,.049);
      brush([[.047,.96,.002],[.053,.821,.034],[.051,.719,.039],[.083,.615,.022],[.132,.563,.001]],bar);
      brush([[.245,.941,.002],[.233,.836,.041],[.217,.719,.053],[.179,.592,.039],[.115,.486,.021],[.069,.371,.002]],bar);
      brush([[.451,.851,.001],[.438,.737,.032],[.41,.642,.039],[.343,.548,.001]],bar);
      brush([[.887,.399,.001],[.901,.265,.025],[.806,.168,.041],[.684,.142,.001]],bar);
      brush([[.945,.177,.001],[.922,.112,.021],[.878,.049,.037],[.795,.017,.03],[.718,.019,.002]],bar);
      brush([[.943,-.011,.001],[.923,-.081,.017],[.842,-.152,.034],[.741,-.183,.029],[.55,-.14,.001]],bar);
    }else if(cat&&(pat==='tabby'||pat==='mackerel')){
      const bar=mix(base,dark,.878);
      brush([[.023,.851,.023],[.047,.684,.039],[.129,.477,.038],[.205,.327,.003]],bar);
      brush([[.295,.832,.028],[.314,.672,.055],[.275,.537,.038],[.215,.414,.002]],bar);
      brush([[.905,.026,.031],[.806,-.044,.033],[.684,-.071,.001]],bar);
      brush([[.906,-.167,.028],[.804,-.199,.021],[.71,-.18,.001]],bar);
    }else if(snow){
      for(const [u,v,r] of [[.089,.617,.057],[.222,.49,.037],[.282,.714,.064],[.395,.619,.029],[.543,.606,.053],[.729,.415,.063],[.824,.262,.041],[.14,.382,.031],[.772,-.069,.045],[.86,-.129,.042]]){
        brush([[u-r,v,.002],[u,v+r*.24,r*.767],[u+r,v,.002]],dark);
      }
    }else if(dog){
      brush([[.274,.417,.004],[.383,.453,.067],[.487,.429,.057],[.552,.385,.003]],hex(P.brows||P.light),.017);
    }
    if(tiger||fox){
      const ink=mix(hex('#2b2020'),dark,.285);
      if(tiger){
        brush([[.361,.101,.015],[.302,.026,.016],[.281,-.037,.011],[.29,-.083,.001]],mix(ink,base,.103),.013);
        // 眉斑已经随眼窝着色，避免在高光边缘叠上第二道白眉。
      }else{
        brush([[.353,.091,.024],[.288,.038,.024],[.279,-.067,.014],[.296,-.124,.001]],ink,.016);
        brush([[.47,.296,.011],[.62,.327,.033],[.706,.386,.001]],light);
      }
    }
    if(snow||lion){
      const ink=mix(dark,hex('#382525'),.437);
      brush([[.379,.104,.019],[.324,.047,.017],[.302,.011,.011],[.288,-.033,.002]],ink,.013);
      brush([[.34,.314,.004],[.514,.355,.028],[.667,.318,.002]],mix(base,light,.817));
    }
    if(a.sp.stripes){
      const charcoal=mix(dark,base,.093);
      brush([[.896,.126,.021],[.788,.026,.042],[.61,-.108,.021],[.519,-.189,.002]],charcoal,.017);
      brush([[.752,.432,.003],[.646,.499,.026],[.521,.583,.014],[.47,.637,.002]],charcoal,.015);
    }
    if(a.cow||a.sp.shag){
      const silk=mix(base,light,.469),muzzle=hex(P.muzzle||P.nose||P.dark);
      brush([[.097,-.122,.004],[.161,-.108,.021],[.291,-.136,.015],[.415,-.163,.001]],mix(muzzle,light,.381),.018);
      brush([[.466,-.348,.004],[.539,-.293,.023],[.592,-.234,.001]],mix(muzzle,dark,.17),.023);
      if(a.jersey||a.ox)brush([[.229,.397,.004],[.447,.486,.043],[.611,.484,.026],[.793,.386,.001]],silk);
      for(const [u,v,r] of [[.158,-.349,.017],[.233,-.419,.019],[.386,-.407,.012],[.437,-.368,.013]]){
        brush([[u-r,v,.002],[u,v+r*.23,r*.766],[u+r,v,.002]],mix(muzzle,dark,.249),.015);
      }
    }
    if(a.deer||a.gazelle){
      brush([[.338,.302,.004],[.479,.401,.034],[.637,.432,.027],[.797,.362,.001]],mix(base,light,.849),.014);
      brush([[.611,-.047,.001],[.744,-.014,.021],[.829,.049,.001]],mix(base,light,.737),.014);
      if(a.gazelle||P.antler)brush([[.573,.147,.01],[.449,.073,.018],[.374,-.026,.002]],mix(dark,hex('#39261f'),.392),.015);
    }
    if(a.sp.hump){
      brush([[.441,.242,.012],[.58,.336,.047],[.702,.318,.026],[.794,.239,.001]],mix(dark,base,.23),.014);
      brush([[.523,.072,.003],[.627,.037,.027],[.758,.089,.003]],mix(light,base,.224),.011);
    }
    if(lion&&P.mane){
      const rich=hex(P.mane),gold=hex(P.mane2||P.mane);
      const shadow=mix(rich,dark,.573),sun=mix(gold,base,.328);
      // 后层沿枕骨从耳后掠向肩胛，前层由鬓角向下卷，近胸骨的束毛更长更深。
      for(let j=0;j<11;j++){
        const q=(j+.519)*Math.PI/11,v=Math.sin(q),h=Math.cos(q);
        if(a.rest&&h<-.46)continue;
        const noise=Math.sin(j*3.868+s*.336),dip=.053*noise;
        const root=at(-.236,s*.736*v,.619*h);
        const tip=at(-1.517+.263*noise,s*v*(1.411+.137*noise),1.157*h-.452*v+.078*noise);
        tip[2]=Math.max(.053,tip[2]);
        tuft(a,root,tip,[.679,s*v*.832,h*.867],R*(.277+dip),R*.169,R*(.211+dip),
          head,shadow,mix(rich,sun,.512+.237*h),false,R*(.093*noise-.055));
      }
      if(!a.rest)for(let j=0;j<9;j++){
        const q=1+j*.25,h=Math.cos(q),v=Math.sin(q);
        const t=Math.cos(4.643*j+.338*s);
        const root=at(.122,s*.699*v,.686*h);
        const tip=at(-.641-.192*t,s*(1.387+.122*t)*v,(1.596+.179*t)*h-.298*v);
        tuft(a,root,tip,[1,s*v*.379,h*.348],R*(.29-.051*t),R*.173,R*(.216+.056*t),
          head,mix(shadow,rich,.241),mix(rich,sun,.459+.407*t),false,R*s*.092);
      }
      // 额顶短鬃在两耳之间向上翻，一侧略高。
      for(let j=0;j<3;j++){
        const y=j*.149+.064;
        tuft(a,at(-.241,s*y,.702),at(-.53+s*.051,s*(y+.219),1.142+.11*Math.cos(1.561*j+s*.391)),
          [1,0,.24],R*.228,R*.131,R*.193,head,rich,sun,false,.012);
      }
    }
  }
  // 开口边缘、虹膜、瞳孔和高光沿眼窝曲率走。眨眼先收上睑再合拢。
  function livingEye(a,side){
    const {t,g,P,sp,head,coord,eyeY,eyeZ,eyeW,eyeH,tilt,R,cat,dog,tiger,snow,large,canine,pat,f}=a;
    const ink=hex('#241b25'),deep=hex('#160f20'),rim=hex('#593836');
    const iris=hex(pat==='point'?'#60d1ed':snow?'#a3d7c6':cat?(pat==='mackerel'||pat==='tux'?'#84c8a4':'#99c789'):
      large||sp===SP.fox?'#efa54e':sp===SP.parrot?'#f2c866':sp===SP.dragon?'#5ed0ac':
      sp===SP.seal||sp===SP.arcticfox?'#70b6bd':sp===SP.monkey?'#bc8551':'#cb8851');
    const half=f.half?.454:1;
    // 用眼窝在局部经纬线上的斜率抵消长鼻梁带来的眼角扭斜。
    const longFace=a.ungulate||sp.blunt,hoof=a.ungulate&& !sp.stripes;
    const arc=longFace?sub(coord(eyeY+.032,eyeZ),coord(eyeY-.032,eyeZ)):[0,0,0];
    const up=longFace?sub(coord(eyeY,eyeZ+.032),coord(eyeY,eyeZ-.032)):[0,0,1];
    const shear=longFace?Math.max(-.838,Math.min(.838,arc[2]/Math.max(.003,up[2]))):0;
    const eyeWidth=longFace?Math.min(eyeW,eyeW*.078*R/(Math.hypot(...arc)||1)):eyeW;
    const eyeHeight=longFace?eyeH*Math.min(1.26,.069*R/Math.max(.004,sp.blunt?Math.hypot(...up):up[2])):eyeH;
    const spot=(u,v,h=0)=>{
      const z=eyeZ+eyeHeight*(v*half-.18*(1-half)+tilt*u)-shear*eyeWidth*u;
      const p=coord(side*(eyeY+eyeWidth*u),z);
      p[0]+=R*h*(longFace?.681:1);p[1]+=side*R*h*(longFace?.746:.362);return p;
    };
    if(f.sleep||f.closed){
      tube(t,[-1,-.5,0,.5,1].map(u=>spot(u,.368*u*u-.228,.016)),R*.017,R*.004,ink,MAT().flat,5);
      return;
    }
    const m=24;
    const sclera=mix(hex('#fff3e1'),iris,.069),sky=hex('#b8e5ff');
    let prev;
    const center=g.point(spot(-.032,.01,.099),mix(deep,sky,.031),head,0);
    for(const r of [.43,.512,.612,.729,.827,.861,.939,.993,1.028,1.108]){
      const row=g.ring(m,th=>{
        const inner=r<.59,tall=cat||sp===SP.dragon||sp===SP.fox;
        const u=Math.cos(th)*r*(inner?(tall?.8:hoof?1.034:1):1)-(r<.83?.042:0);
        const v=-Math.sin(th)*side*r*(1-(tiger?.277:large?.372:canine?.293:longFace?.316:.147)*u*u)*(inner?(hoof?.623:tall?1.07:1):1);
        const h=r<1?.016+.083*(1-r*r):r===1.028?.023:-.004;
        const p=spot(u,v,h);
        // 柔亮的下虹膜，外眼角保留一弧象牙白和暗色眼线。
        const sun=ramp(-v,-.51,.66),edge=sat(.52+.48*sun);
        const glint=bell((v-.324)/.246)*bell((u-.109*side)/.543);
        const fibre=.036*Math.cos(th*10+side)*edge;
        let color;
        if(inner)color=mix(mix(deep,ink,.52*sun),sky,.134*glint);
        else if(r<.8){
          const body=r===.612?.786:.961;
          color=mix(ink,iris,sat((.43+.57*sun)*body+fibre));
          color=mix(color,hex('#fff1b8'),.24*bell((v+.659)/.192)*edge);
        }else if(r<1){
          const outer=ramp(u,.091,.769),bottom=ramp(-v,.271,.669);
          const area=r===.939||r===.861;
          const white=area?ramp(-v,-.45,.168)*(.19+.82*outer+.46*bottom)*(large?.472:canine?.736:.94):0;
          color=mix(ink,sclera,sat(white));
          if(r===.993&&v<-.418)color=mix(ink,rim,.75);
        }else color=r===1.028?mix(ink,rim,ramp(-v,-.312,.372)):mix(a.base,rim,.375);
        return g.point(p,color,head,0);
      });
      if(prev)g.link(prev,row);
      else for(let j=0;j<m;j++)g.triangle(center,row[(j+1)%m],row[j]);
      prev=row;
    }
    // 同一盏主灯在两只眼球的同向反射，次级亮斑带一点虹膜色。
    if(!f.half)for(const [cx,cy,size,b] of [[-.252*side,.311,.246,hex('#fffdf5')],[.322*side,-.406,.114,mix(iris,hex('#ffffff'),.821)],[.066*side,.553,.066,sky]]){
      const patch=(u,v)=>g.point(spot(u,v,.032+.083*(1-u*u-v*v)),b,head,0);
      const mid=patch(cx,cy),ring=g.ring(10,th=>patch(cx+size*Math.cos(th),cy+side*size*Math.sin(th)));
      for(let i=0;i<10;i++)g.triangle(mid,ring[i],ring[(i+1)%10]);
    }
    const lash=[.42,.69,.876,1,1.173].map(u=>spot(u,.921*Math.sqrt(Math.max(0,.978-u*u))+.45*sat(u-.9),u>1?.009:.018));
    if(large||cat||longFace)tube(t,tiger?lash.slice(0,4):lash,R*(tiger?.011:.018),R*.002,ink,MAT().flat,5);
    if(sp.hump||sp===SP.cow){
      for(const u of [.26,.61,.863]){
        const b=spot(u,.843*Math.sqrt(1-u*u),.033),q=spot(u+.214,.946*Math.sqrt(1-u*u)+.225,.064);
        q[1]+=side*R*(sp.hump?.068:.032);
        tube(t,[b,q],R*.019,R*.001,ink,MAT().flat,5);
      }
    }
  }
  // 耳屏、耳轮和内耳是同一张折返的皮。耳尖有圆角，迎光面留一圈浅毛。
  const sculptNames=new Map(Object.entries(SP).map(([name,spec])=>[spec,name]));
  // 同一批 Blender 控制笼只在生成毛色模板时解码一次。耳根随头，耳尖保留独立的抖动。
  function atelierEar(a,side){
    const {sp,t,at,P,head,base,dark,light,pat}=a;
    const species=sculptNames.get(sp),name='fauna_'+species;
    if(!PP.ATELIER?.has(name)||P.lop||!t.rig)return false;
    const {v,f,palette}=PP.ATELIER.model(name),n=v.length/6;
    const inner=hex(P.inner||'#de9b94'),fur=pat==='point'?dark:base;
    const tip=sp===SP.fox||sp.stripes||a.tiger||a.snow?mix(dark,hex('#241b29'),.59):dark;
    const soft=pat==='point'?mix(dark,light,.159):light;
    const shade=sp===SP.deer||sp===SP.antelope;
    const horizontal=shade||sp===SP.cow||sp.shag||sp===SP.sheep||sp.disc||sp===SP.dragon;
    const colors={fur,tip,halo:mix(fur,soft,shade?.74:.372),shadow:a.cow&&P.patch?hex(P.patch):mix(fur,dark,.64),
      bowl:mix(inner,soft,.175),well:mix(inner,tip,sp.disc||sp===SP.cow?.117:.319),ridge:mix(inner,light,.46),
      down:mix(soft,fur,.145),tuft:mix(fur,soft,sp===SP.fox?.55:.273),root:mix(fur,dark,.207),cheek:mix(fur,soft,.577)};
    const col=palette.map(p=>colors[p.name]||base),tips=new Array(19);
    const points=new Array(n),normals=new Array(n);
    const high=({cat:1.31,dog:1.41,fox:1.58,arcticfox:1.23,fennec:2.04,rabbit:2.39,arctichare:2.35,
      zebra:1.43,alpaca:1.83,camel:.887,hippo:1.021,capybara:.964,otter:.476,lion:1.178,tiger:1.026,
      snowleopard:1.041,brownbear:1.143,polarbear:.978})[species]||1;
    const span=({deer:1.613,antelope:1.176,cow:1.684,yak:1.553,pig:1.24,sheep:1.396,dragon:1.534})[species]||1;
    const fold=a.rest&&!horizontal?(sp===SP.arctichare?.809:a.hare?(side>0?1.184:1.061):sp===SP.fennec?.643:a.canine||a.cat?.369:.149):0;
    const droop=a.rest&&horizontal?-.24:0;
    for(let i=0,j=0;i<n;i++,j+=6){
      const x=v[j],y=v[j+1],z=v[j+2];
      const angle=fold*ramp(z,.218,.358); // 颊毛保留头部绑定
      const c=Math.cos(angle),s=Math.sin(angle),d=Math.cos(droop),e=Math.sin(droop);
      const p=(x+.093)*c-(z-.451)*s-.093,h=(x+.093)*s+(z-.451)*c;
      const q=points[i]=at(p,side*((y-.531)*d-h*e+.531),.451+h*d+(y-.531)*e);
      const nx=v[j+3],ny=v[j+4],nz=v[j+5],u=nx*s+nz*c;
      normals[i]=[nx*c-nz*s,side*(ny*d-u*e),u*d+ny*e];
      const w=horizontal?(y-.579)/(span-.579):(z-.356)/(high-.356);
      const k=Math.round(sat(w)*18);
      t.rig.tags.set(q,k?(tips[k]||=( {kind:'ear',w:k/18,side} )):head);
    }
    // 负手性一侧同时反转面绕序与法线的侧向分量。
    for(let j=0;j<f.length;j+=4){
      const i=f[j],b=f[j+(side>0?1:2)],c=f[j+(side>0?2:1)],color=col[f[j+3]];
      push(t,points[i],points[b],points[c],normals[i],normals[b],normals[c],color,color,color,MAT().flat);
    }
    return true;
  }
  function pinna(a,side){
    const {g,head,at,sp,P,cat,dog,fox,white,desert,large,bear,lion,tiger,snow,hare,otter,base,dark,light,pat}=a;
    const round=large||bear||otter||sp.ear==='tiny'||sp.ear==='flop'||sp.ear==='round'||sp===SP.monkey;
    const [cx,by,bz,tx,ty,tz,w,d]=cat?[-.109,.566,.341,-.163,1.043,1.362,.461,.277]:
      dog?[-.237,.518,.381,.127,.777,1.393,.461,.307]:
      fox?[-.272,.491,.409,-.258,.94,1.639,.422,.236]:
      white?[-.21,.564,.447,-.148,.844,1.227,.332,.243]:
      desert?[-.16,.491,.304,-.274,1.412,2.043,.617,.241]:
      lion?[-.293,.572,.382,-.35,1.015,1.112,.352,.197]:
      tiger?[-.293,.676,.408,-.248,.913,1.128,.314,.193]:
      snow?[-.289,.676,.389,-.231,.812,1.053,.283,.19]:
      otter?[-.233,.816,.087,-.194,1.096,.433,.184,.083]:
      sp===SP.polarbear?[-.334,.448,.436,-.194,.812,.966,.238,.159]:
      bear?[-.299,.513,.443,-.206,.969,1.092,.319,.213]:
      sp===SP.deer?[-.146,.468,.433,-.328,1.453,.986,.396,.131]:
      sp===SP.antelope?[-.283,.398,.457,-.646,1.09,1.096,.237,.101]:
      sp.stripes?[-.282,.421,.561,-.349,.824,1.354,.263,.161]:
      sp.hump?[-.365,.481,.289,-.524,.844,.814,.248,.181]:
      sp.disc?[-.233,.547,.603,.312,1.066,.237,.463,.146]:
      sp===SP.sheep?[-.125,.517,.492,.256,1.424,-.039,.275,.156]:
      sp===SP.alpaca?[-.273,.489,.66,-.218,.977,1.756,.274,.169]:
      sp.shag?[-.261,.613,.388,-.241,1.521,.138,.321,.226]:
      sp===SP.cow?[-.117,.624,.462,.247,1.731,.316,.357,.203]:
      sp===SP.dragon?[-.03,.664,.423,-.436,1.447,.468,.322,.113]:
      sp===SP.monkey?[-.066,.793,-.226,-.139,1.296,.453,.404,.176]:
      sp===SP.hamster?[-.133,.603,.456,-.11,.882,1.119,.37,.19]:
      sp===SP.marmot?[-.239,.638,.38,-.253,.958,.847,.238,.113]:
      sp===SP.bat?[-.042,.478,.327,-.271,1.169,1.547,.452,.216]:
      sp.quills?[-.126,.653,.224,-.214,.926,.772,.231,.139]:
      sp===SP.meerkat?[-.293,.673,.056,-.342,.963,.491,.201,.114]:
      sp===SP.hippo?[-.183,.56,.469,-.196,.817,1.007,.195,.134]:
      sp.ear==='tiny'?[-.253,.517,.39,-.267,.818,.936,.196,.114]:
      sp===SP.arctichare?[-.191,.44,.44,-1.032,.84,2.319,.292,.167]:
      P.lop?[-.06,.584,.684,.139,1.158,-.396,.298,.158]:
      [-.183,.416,.449,-.359,.659,2.29,.289,.168];
    const inner=hex(P.inner||'#e3a197'),rim=pat==='point'?dark:base;
    const axis=nrm([0,tz-bz,by-ty]);
    let row;
    for(const u of [0,.12,.245,.369,.492,.613,.737,.84,.919,.975,1]){
      const arc=Math.pow(Math.max(0,Math.sin(Math.PI*u)),round||hare?.547:.693);
      const k=arc*(round?.866+.273*u:hare?.863+.187*u:(dog?1.65:1.811)-(dog?1.265:1.581)*u);
      const part={kind:'ear',w:u,side};
      const x=mixScalar(cx,tx,u)+(dog?.105:.057)*arc;
      const y=mixScalar(by,ty,u)+.067*arc;
      const z=mixScalar(bz,tz,u);
      const fn=theta=>{
        const c=Math.cos(theta),s=Math.sin(theta);
        const rimRise=ramp(c,.23,.689)*ramp(c,1,.767);
        const fold=c-1.184*sat(c)**6+.186*rimRise;
        const q=at(x+d*k*fold+.057*k*s*side,y*side+axis[1]*w*s*k,z+side*axis[2]*w*s*k);
        const basin=ramp(c,.51,.875)*ramp(u,.14,.294)*ramp(u,.941,.746);
        let color=mix(rim,inner,basin);
        color=mix(color,light,rimRise*.633*ramp(u,.135,.32)*ramp(u,.943,.781));
        color=mix(color,dark,basin*(.198+.237*sat(.63-u)));
        if((fox||sp===SP.arctichare||sp.stripes)&&u>.732)color=mix(color,dark,ramp(u,.715,.976));
        if(sp.stripes&&c<.56)color=mix(color,dark,ramp(c,.425,-.599)*.714);
        if((tiger||snow)&&c<0)color=mix(dark,light,bell((u-.641)/.154)*ramp(-c,.61,.852));
        return g.point(q,color,part,.312);
      };
      if(!u){row=g.ring(20,fn);continue;}
      if(u===1){
        const tip=fn(0);
        for(let j=0;j<20;j++)g.triangle(row[j],row[(j+1)%20],tip);
      }else row=g.ring(20,fn,row);
    }
  }
  // 脸部放样按 48 条经线划分。须垫贴近镜头时，理想曲面和三角面之间的间距已足以令毛囊悬空。
  // 投影回承载毛囊的那一个三角面。经线与纬圈编号、对角线和 link()/bake() 的连接方式相同。
  function skinAtWhisker(rows,y,z){
    const step=TAU/48,j=Math.floor((Math.atan2(z,y)+TAU)%TAU/step),k=(j+1)%48;
    const a=j*step,d=(-y*Math.sin(a)+z*Math.cos(a))/Math.sin(step);
    const c=y*Math.cos(a)+z*Math.sin(a)-d*Math.cos(step),radius=c+d;
    let i=1;
    while(i<rows.length-1&&rows[i].r>radius)i++;
    const outer=rows[i-1],inner=rows[i],w=(radius-inner.r)/(outer.r-inner.r);
    const A=outer.row[j].p,B=outer.row[k].p,C=inner.row[k].p,D=inner.row[j].p;
    const u=c/outer.r,v=d/inner.r;
    return u<=w?A.map((x,n)=>x*u+B[n]*(w-u)+C[n]*(1-w)):
      A.map((x,n)=>x*w+C[n]*v+D[n]*(1-w-v));
  }
  const whiskerPads=[[.218,-.337],[.296,-.367],[.383,-.343],[.275,-.431],[.393,-.412]];
  function muzzle(a){
    const {g,t,sp,at,coord,P,cat,dog,canine,feline,large,tiger,lion,bear,otter,hare,head,R,base,dark,light}=a;
    const color=hex(P.nose||P.dark),ink=mix(hex('#351e28'),color,.172),m=MAT().flat;
    const noseY=cat?.119:tiger?.178:large?.202:bear?.277:dog?.183:otter?.189:a.fox?.154:sp===SP.hamster?.094:sp===SP.marmot?.185:.123;
    const noseZ=cat?-.184:large?-.199:bear?-.182:dog?-.165:canine?-.18:-.218;
    const pigment=cat?mix(color,ink,.219):color;
    // 鼻头上缘收束到同一个顶点，避免俯视时看到鼻梁从顶圈里露出。
    const section=[[-.791,.073,.051,.059],[-.647,.382,.109,.312],[-.441,.659,.136,.419],
      [-.181,.921,.176,.522],[.039,1.019,.181,.571],[.226,1.02,.165,.542],
      [.393,.909,.136,.473],[.509,.689,.117,.397],[.583,.354,.109,.219],[.611,.149,.098,.091]];
    const count=large||bear?26:16;
    let row,bottom;
    for(const [z,w,dx,rr] of section){
      row=g.ring(count,theta=>{
        const c=Math.cos(theta),s=Math.sin(theta),scale=R*noseY;
        const p=coord(w*s*noseY,noseZ+z*noseY*(bear?.874:1)-.017);
        const nostril=bell((Math.abs(s)-.693)/.177)*bell((z+.092-.116*Math.abs(s))/.263)*sat(c);
        p[0]+=scale*(dx+rr*c-.083*s*s*w-.018-.177*nostril);
        let col=mix(pigment,ink,.362*sat(-z));
        col=mix(col,hex('#fff3ea'),.268*sat(c)*sat(z*2));
        col=mix(col,ink,.878*nostril);
        return g.point(p,col,head,.192);
      },row);
      if(!bottom)bottom=row;
    }
    for(const [ring,top] of [[bottom,false],[row,true]]){
      const q=coord(0,noseZ+(top?.626:-.802)*noseY*(bear?.874:1)-.017);
      q[0]+=R*noseY*(top?.082:.037);
      const v=g.point(q,top?mix(pigment,hex('#fff3ea'),.142):mix(pigment,ink,.421),head,0);
      for(let j=0;j<count;j++){
        const k=(j+1)%count;
        if(top)g.triangle(ring[j],ring[k],v);else g.triangle(ring[k],ring[j],v);
      }
    }
    const line=(y,z,h=.014)=>{const q=coord(y,z);q[0]+=R*h;return q;};
    const seam=noseZ-(cat?.171:large?.286:dog?.273:bear?.314:.216);
    tube(t,[line(0,noseZ-.025),line(0,seam)],R*.016,R*.012,ink,m,5);
    for(const s of [-1,1]){
      const width=cat?.255:dog?.388:large?.357:bear?.388:.291;
      const bends=large?[[0,0],[.26,-.026],[.641,-.053],[.957,-.048],[1,-.026]]:
        bear?[[0,0],[.295,-.022],[.661,-.027],[.889,-.011],[1,.011]]:
        dog?[[0,0],[.295,-.036],[.661,-.023],[.889,.007],[1,.089]]:
        [[0,0],[.268,-.037],[.641,-.051],[.928,-.012],[1,.037]];
      const arc=bends.map(([u,z])=>line(s*u*width,seam+z));
      tube(t,arc,R*.016,R*.005,ink,m,5);
      if(feline||otter||hare){
        const anchor=(u,v)=>{
          const q=a.muzzleRows?skinAtWhisker(a.muzzleRows,u,v):coord(u,v);
          q[0]+=R*.0016;
          return q;
        };
        const follicles=[];
        if(large){
          const speck=mix(dark,hex('#4e3431'),.448),edge=mix(speck,light,.369);
          for(const [u,v] of whiskerPads){
            const root=anchor(s*u,v);
            const mid=g.point(root,speck,head,0);
            const points=g.ring(8,angle=>g.point(anchor(s*u+.016*Math.cos(angle),v+.011*Math.sin(angle)),edge,head,0));
            for(let k=0;k<8;k++)g.triangle(mid,points[k],points[(k+1)%8]);
            follicles.push(root);
          }
        }
        for(let j=0;j<3;j++){
          const begin=large?follicles[[0,1,4][j]]:anchor(s*(.243+j*.048),noseZ-.082-j*.032);
          const target=[begin[0]+R*(.093-.076*j),begin[1]+s*R*(.982-.069*j),begin[2]+R*(.156-.142*j)];
          const mid=mix(begin,target,.53);mid[0]+=R*.082;mid[2]+=R*.046;
          tube(t,[begin,mid,target],R*.0073,R*.0015,h=>mix(dark,light,.341+.398*h),m,4);
        }
      }
    }
  }
  const sculpted=new Set(anatomy.keys());
  function wings(t,P,z,f,dragon=false){
    // 从前臂、腕骨和指骨之间张开两层有弧度的翼膜。外侧翼指较长，拇指向前弯出小钩。
    const base=hex(P.base),dark=hex(P.wing||P.dark),light=hex(P.light),m=MAT().flat;
    const fruit=P.breed==='fruit',membrane=dragon?mix(dark,light,.23):mix(dark,hex(P.inner),fruit?.276:.184);
    const bone=dragon?mix(base,light,.197):mix(base,dark,.196);
    for(const side of [-1,1]){
      const g=skin(t),span=f.sleep?.551:dragon?.92:f.flying?fruit?1.204:1.289:fruit?.924:1;
      const flap=dragon?0:(f.flying?.617:f.walk?.202:.074)*Math.sin(f.phase);
      const at=(x,y,h)=>{
        const reach=(y-.112)*span;
        if(!f.flying||dragon)return [x,side*(.112+reach),z+h+flap*(y-.129)];
        const angle=flap-.159*reach*Math.cos(f.phase),c=Math.cos(angle),s=Math.sin(angle);
        return [x-.088*reach,side*(.112+c*reach-s*h),z+c*h+s*reach];
      };
      const root=at(.046,.098,.061),elbow=at(-.038,.277,.139);
      const wrist=dragon?at(.044,.408,.347):at(.081,.373,.249);
      const tips=dragon?[at(-.161,.859,.143),at(-.208,.721,-.006),at(-.281,.559,-.094),
        at(-.268,.361,-.143),at(-.172,.121,-.173)]:
        [at(-.152,.883,.031),at(-.103,.755,-.108),at(-.146,.602,-.159),at(-.149,.444,-.178),
        at(-.118,.294,-.171),at(-.081,.123,-.146)];
      // 翼骨和膜面用同一组起伏，折扇最外一指向天空拱起。
      const finger=(i,u)=>{
        const p=mix(wrist,tips[i],u),rise=Math.sin(u*Math.PI);
        p[0]+=(i===0?.044:.022)*rise;
        p[1]+=side*(i===0?.073:.017)*rise;
        p[2]+=(i===0?.119:i===1?.071:.011)*rise;
        return p;
      };
      const arch=(a,b,u)=>{const p=mix(a,b,u);p[2]+=.026*Math.sin(Math.PI*u);return p;};
      for(const k of [1,-1]){
        let last;
        for(let j=0;j<=6;j++){
          const u=.012+.988*j/6,row=[];
          for(let i=0;i<=tips.length-2;i++)for(let b=0;b<=(i===tips.length-2?5:4);b++){
            const v=b/5,r=Math.sin(v*Math.PI),q=mix(finger(i,u),finger(i+1,u),v);
            const thickness=.004+.011*Math.sin(u*Math.PI);
            q[0]+=thickness*k-r*(.019+.013*u)*Math.sin(Math.PI*u);
            q[2]+=r*u**2*(i===0?.031:dragon?.072:.052);
            const tone=mix(membrane,dark,.642*(1-r)+.197*(1-u));
            row.push(g.point(q,mix(tone,light,.139*r*u**3),null,.098));
          }
          // 翼根到最后一指。
          const lastDigit=finger(tips.length-1,u);
          const arm=u<.49?arch(wrist,elbow,u/.49):arch(elbow,root,(u-.49)/.51);
          for(let i=1;i<=5;i++){
            const v=i/5,p=mix(lastDigit,arm,v);
            p[0]+=k*.008;
            row.push(g.point(p,mix(dark,membrane,.812*Math.sin(v*Math.PI)),null,.169));
          }
          if(last)for(let i=0;i<row.length-1;i++){
            if(side*k>0)g.face(last[i],last[i+1],row[i+1],row[i]);
            else g.face(last[i+1],last[i],row[i],row[i+1]);
          }
          last=row;
        }
      }
      g.bake(1);
      tube(t,[root,elbow,wrist],dragon?.052:.042,.029,k=>mix(bone,base,k),m,8);
      for(let i=0;i<tips.length;i++){
        const point=Array.from({length:5},(_,j)=>finger(i,j/4));
        tube(t,point,i===0?.034:.018,i===0?.006:.003,k=>mix(bone,dark,k*.721),m,i===0?8:6);
      }
      const claw=[wrist,[wrist[0]+.013,wrist[1]+side*.014,wrist[2]+.056],
        [wrist[0]+.037,wrist[1]+side*.017,wrist[2]+.071],[wrist[0]+.056,wrist[1]+side*.017,wrist[2]+.051]];
      tube(t,claw,.022,.001,k=>mix(bone,light,k),m,7);
    }
  }
  function quills(t,sp,P,center,rx,ry,rz){
    const spine=hex(P.spine||P.dark),tip=hex(P.tip||'#f7e7bc'),dark=hex(P.dark);
    const porcupine=sp===SP.porcupine;
    // 从头颈到尾部交错排列，肩上短毛朝后倾，豪猪背刺呈两段不等宽黑白环带。
    const n=porcupine?109:147,m=5;
    for(let i=0;i<n;i++){
      const a=i*2.399963,z=i/n*1.478-.486,r=Math.sqrt(1-z*z);
      const x=-Math.abs(Math.cos(a))*r,y=Math.sin(a)*r;
      const offset=Math.sin(i*33.713);
      const b=[center[0]+x*rx*.831,center[1]+y*ry*.833,center[2]+z*rz*.881];
      const reach=porcupine?.212+.071*offset+.151*(1-z*z):.116+.026*offset+.031*z;
      const v=porcupine?[(x-.568)*reach,y*.592*reach,(z+.401)*reach]:
        [(x-.267)*reach,y*.919*reach,(z+.206)*reach];
      const dir=nrm(v),A=nrm(cross(dir,[0,0,1])),B=cross(dir,A);
      const rad=porcupine?.019+.008*(1-offset):.032+.005*offset;
      const root=mix(dark,spine,.664+.311*offset);
      const keys=porcupine?[[0,1,root],[.332,.864,spine],[.422,.767,tip],[.581,.631,tip],[.667,.474,spine],[.827,.278,spine],[.889,.198,tip]]:
        [[0,1,root],[.527,.873,mix(spine,tip,.334)],[.808,.414,mix(spine,tip,.821)]];
      let last;
      const at=u=>[b[0]+u*v[0],b[1]+u*v[1],Math.max(.036,b[2]+u*v[2]+.017*Math.sin(u*Math.PI))];
      for(const [u,w,color] of keys){
        const pos=at(u),row=[];
        for(let j=0;j<m;j++){
          const a=TAU*j/m,c=Math.cos(a),s=Math.sin(a);
          const D=A.map((x,k)=>x*c+B[k]*s),p=pos.map((x,k)=>x+w*rad*D[k]);
          const normal=nrm(mix(D,dir,.246));
          row.push({p,n:normal,c:color});
        }
        const tri=(a,b,c)=>push(t,a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,MAT().flat);
        if(last)for(let j=0;j<m;j++){const k=(j+1)%m;tri(last[j],last[k],row[k]);tri(last[j],row[k],row[j]);}
        last=row;
      }
      const end=at(1);
      for(let j=0;j<m;j++){
        const p=last[j],q=last[(j+1)%m];
        push(t,p.p,q.p,end,p.n,q.n,dir,p.c,q.c,tip,MAT().flat);
      }
    }
  }
  function primateMuzzle({t,coord,R,dark}){
    const ink=mix(dark,hex('#3b2330'),.517);
    for(const side of [-1,1]){
      const p=coord(.088*side,-.173);
      p[0]-=R*.017;
      ell(t,p,[R*.049,R*.041,R*.053],()=>ink,MAT().flat,5,8,-.086,side*.228);
    }
    const smile=[-1,-.63,-.32,0,.32,.63,1].map(k=>{
      const p=coord(k*.284,-.436+.096*k*k+.017*k);p[0]+=R*.006;return p;
    });
    tube(t,smile,R*.014,R*.008,ink,MAT().flat,5);
  }
  function incline(t,from,x,z,r,yaw,pitch,upperOnly=false){
    // 在静态姿势上转动颅骨，颈部化入原有胸线。面部笔触、耳朵和喙与眼窝一起移动。
    for(let i=from;i<t.P.length;i++){
      const p=t.P[i],n=t.N[i],w=ramp((p[2]-z)/r,-1.17,-.519)*(upperOnly?ramp((p[0]-x)/r,-1.19,-.063):1);
      if(!w)continue;
      const c=Math.cos(w*yaw),s=Math.sin(w*yaw),b=Math.cos(w*pitch),d=Math.sin(w*pitch);
      const u=p[0]-x,v=p[1],h=p[2]-z;
      p[0]=x+c*(b*u-d*h)-s*v;p[1]=s*(b*u-d*h)+c*v;p[2]=z+d*u+b*h;
      const a=n[0],e=n[1],f=n[2];
      n[0]=c*(b*a-d*f)-s*e;n[1]=s*(b*a-d*f)+c*e;n[2]=d*a+b*f;
    }
  }
  // 体型较小的伙伴沿竖直方向从躯干收至下颌，胸口、耳下、后脑共享纵向经线。
  function smallPortrait(t,sp,P,f,hx,hz,R,body){
    const from=t.P.length;
    const g=skin(t),base=hex(P.base),dark=hex(P.dark),light=hex(P.light);
    const monkey=sp===SP.monkey,sentinel=sp===SP.meerkat,bat=sp===SP.bat;
    const hamster=sp===SP.hamster,marmot=sp===SP.marmot,prickly=!!sp.quills,quill=sp===SP.porcupine;
    const fruit=bat&&P.breed==='fruit',golden=monkey&&P.breed==='golden';
    const spine=hex(P.spine||P.dark),tip=hex(P.tip||P.light);
    const [width,depth,top,under,cheek,nose,eyeY,eyeZ,eyeW,eyeH]=
      golden?[1.086,.844,1.071,.911,.151,.18,.467,.126,.194,.183]:
      monkey?[1.026,.912,.991,.899,.119,.243,.452,.104,.194,.206]:
      sentinel?[.874,1.019,.838,.751,.102,.368,.543,.111,.169,.174]:
      marmot?[1.091,1.039,.906,.818,.163,.231,.613,.137,.151,.147]:
      quill?[.873,1.083,.823,.824,.073,.369,.632,.169,.137,.15]:
      prickly?[.977,.941,.854,.766,.112,.476,.537,.064,.171,.188]:
      fruit?[.951,.889,.872,.81,.111,.451,.521,.119,.197,.191]:
      bat?[1.037,.801,.857,.761,.11,.172,.463,.051,.219,.246]:
      [1.056,.899,.929,.784,.199,.144,.526,.066,.196,.206];
    const at=(x,y,z)=>[hx+x*R,y*R,hz+z*R];
    const low=body.filter(row=>row[0]<hz-R*.721).at(-1);
    const coord=(y,z,x=Math.sqrt(Math.max(0,1-y*y-z*z)))=>{
      const d=Math.abs(y),front=sat(x*1.413),pad=bell((z+.291)/.314);
      const bridge=bell(d/(monkey?.491:prickly?.24:.328))*bell((z+(monkey?.317:.227))/(monkey?.367:.284));
      const socket=bell((d-eyeY)/eyeW)*bell((z-eyeZ)/eyeH);
      const muzzle=bell((d-.13)/.133)*pad;
      const brow=monkey?.067*bell((d-.427)/.312)*bell((z-.398-.166*d)/.132):0;
      const face=depth*x+front*(nose*bridge+(monkey?.047:.071)*muzzle-.051*socket+brow);
      const back=(quill?.317:prickly?.114:.039)*sat(-x)*ramp(-z,-.43,.361);
      const p=at(face-back,y*(width+cheek*pad+saturatePouch(z)),z*(z>0?top:under));
      if(hamster||marmot||quill||prickly||bat){
        // 背侧多保留些躯干体积，面颊顺着腹线变宽，让颈根自然藏到绒毛里。
        const r=Math.sqrt(Math.max(.00001,1-z*z)),c=x/r,s=y/r;
        const k=sat((p[2]-low[0])/(hz+R*top-low[0]));
        const power=quill?4.561:prickly?2.347:hamster?1.734:marmot?1.467:1.101;
        const back=mixScalar(low[1]-low[2],hx,1-Math.sqrt(Math.max(0,1-k**power)));
        const mid=mixScalar(low[1],hx,k*(2-k));
        const flank=mid+(mid-back)*c;
        const front=mixScalar(low[1]+low[2]*c,p[0],ramp(z,-1.056,-.177));
        p[0]=mixScalar(flank,front,ramp(c,-.328,.843));
        const bulk=hamster?.043:marmot?.025:quill?.012:.007;
        const swell=(low[3]+bulk*bell((k-.421)/.271))*s*Math.sqrt(Math.max(0,1-k*k));
        const turn=ramp(z,-.723,.314)*ramp(c,-.772,.463);
        p[1]=mixScalar(swell,p[1],.983*turn+.017);
        if(hamster||marmot){
          const pocket=bell((z+.213)/.243)*bell((d-.665)/.248)*sat(x);
          p[1]*=1+(hamster?.134:.076)*pocket;
          p[0]+=R*pocket*(hamster?.087:.043);
        }
      }
      return p;
    };
    const saturatePouch=z=>hamster&&f.sit?.076*bell((z+.29)/.279):0;
    const paint=(x,y,z)=>{
      const u=Math.abs(y),front=ramp(x,.168,.737);
      let coat=mix(base,light,ramp(-z+.139*u,.029,.361)*front*.847);
      if(monkey){
        const mask=ramp(.823-u-.129*z*z,-.056,.148)*ramp(.586-.244*bell(u/.217)-z-.164*u*u,-.034,.131);
        coat=mix(base,light,mask*ramp(x,.091,.512));
        coat=mix(coat,dark,.267*front*bell((u-eyeY)/.257)*bell((z-eyeZ)/.242));
        coat=mix(coat,hex('#ed926d'),.291*front*bell((u-.587)/.184)*bell((z+.168)/.151));
      }
      if(sentinel){
        const socket=bell((u-eyeY-.119*z)/.297)*bell((z-eyeZ-.114*(u-eyeY))/.241);
        const cream=bell((u-.471)/.356)*bell((z-.427)/.117);
        coat=mix(mix(coat,light,cream*.941),mix(dark,hex('#302127'),.624),ramp(socket,.091,.401)*ramp(x,-.16,.68));
      }
      if(hamster||marmot){
        const bib=ramp(-z+.193*u-.164*bell((u-.482)/.184),.112,.239)*ramp(x,-.48,.291);
        const streak=bell((u-.724+.151*z)/.113)*bell((z-.269)/.422);
        coat=mix(mix(coat,light,bib),dark,streak*(hamster?.477:.269));
        coat=mix(coat,hex('#ff9b81'),.594*bell((u-eyeY-.117)/.186)*bell((z+.157)/.097)*front);
        if(marmot)coat=mix(coat,dark,.625*front*bell((u-eyeY)/.226)*bell((z-eyeZ)/.213)+.213*ramp(-x,-.11,.43));
      }
      if(prickly){
        const hood=ramp(.259-x+.461*z-.281*u,.014,.18);
        const brow=bell((u-.563)/.229)*bell((z-.364)/.171);
        coat=mix(mix(coat,tip,brow*.441),spine,hood*.924);
        coat=mix(coat,dark,(quill?.193:.421)*bell((u-eyeY)/.312)*bell((z-eyeZ)/.271)*front);
      }
      if(bat){
        const hood=ramp(z+.061-.423*u,.468,.232)*ramp(x,-.17,.314);
        coat=mix(mix(coat,light,hood*(fruit?.611:.286)),dark,.679*front*bell((u-eyeY)/.282)*bell((z-eyeZ)/.294));
      }
      return coat;
    };
    let row;
    for(const [i,[h,x,rx,ry]] of body.entries()){
      if(h>hz-R*.721)break;
      row=g.ring(32,th=>{
        const c=Math.cos(th),s=Math.sin(th);
        let coat=mix(base,light,ramp(c,.134,.774));
        if(sentinel&&c<-.17)coat=mix(coat,dark,.672*sat(-c)*((i+1)%2));
        if(prickly)coat=mix(coat,spine,ramp(c,.13,-.436));
        if(hamster)coat=mix(coat,dark,.479*bell((c+1)/.156));
        if(marmot)coat=mix(coat,dark,.296*ramp(-c,-.184,.763));
        if(monkey)coat=mix(coat,dark,.201*bell((h-.41)/.172)*sat(-c));
        return g.point([x+rx*c,ry*s,h],coat);
      },row);
    }
    for(let i=0;i<21;i++){
      const phi=-1.018+i*.124,z=Math.sin(phi),r=Math.cos(phi);
      row=g.ring(32,th=>{
        const c=Math.cos(th),x=c*r,y=Math.sin(th)*r,p=coord(y,z,x);
        let coat=paint(x,y,z);
        if(i<=5){
          const t=ramp(i,-1,5),surface=row[Math.round(th*32/TAU)%32];
          coat=mix(surface.c,coat,t);
        }
        return g.point(p,coat,null,i<4?1.082:.167);
      },row);
    }
    const apex=g.point(at(0,0,top),base,null,0);
    for(let j=0;j<32;j++)g.triangle(row[j],row[(j+1)%32],apex);
    const a={t,g,P,sp,at,coord,f,base,light,dark,hx,hz,R,eyeY,eyeZ,eyeW,eyeH,tilt:bat?.161:.045};
    for(const side of [-1,1]){
      livingEye(a,side);
      pinna(a,side);
    }
    if(monkey)primateMuzzle(a);else muzzle(a);
    const fur=mix(base,dark,.267),m=MAT().flat;
    for(const s of [-1,1]){
      if(monkey){
        const cap=golden?mix(base,hex('#f6ce88'),.384):mix(base,light,.188);
        for(let j=0;j<3;j++){
          const y=.061+.162*j;
          tuft(a,at(.383,s*y,.733),at(-.469+.071*j,s*(y+.031)+.081,.994-.071*j+.031*s),
            [.236,0,1],.069,.036,.049,null,fur,cap,false,.022*s);
        }
        for(let j=0;j<3;j++){
          const root=at(.332,s*.661,.11-j*.19),end=at(-.145,s*(1.073-.063*j),-.191-.226*j);
          tuft(a,root,end,[.47,s,0],.069,.033,.046,null,fur,cap,false,.017*s);
        }
      }
      if(prickly){
        // 短锥沿实际枕骨的经纬线插入背毛，耳后到脊背不露一条秃带。
        for(let i=0;i<8;i++){
          const h=-.139+.156*i,r=Math.sqrt(1-h*h),n=Math.max(4,Math.floor((quill?11:15)*r));
          for(let j=0;j<n;j++){
            const seed=Math.sin(i*69.754+j*49.327+s*.8);
            const angle=Math.PI-(j+.228*(i%2)+.17+seed*.069)/n*(1.348+.636*h);
            const d=Math.cos(angle)*r,y=s*Math.sin(angle)*r;
            const root=coord(y,h,d);
            root[0]+=.029;root[1]*=.901;root[2]-=.022;
            const k=quill?.139:.097;
            const reach=k*(1+.183*seed);
            const q=[root[0]-reach*(.687-.541*d),root[1]+reach*.886*y,root[2]+reach*(.611+.58*h)];
            const color=mix(spine,tip,(quill?.621:.129)+.109*seed);
            tube(t,[root,q],quill?.018:.028,.0013,w=>mix(color,tip,w*.849),m,5);
          }
        }
      }
      if(hamster||marmot||sentinel){
        for(let j=0;j<3;j++){
          const start=coord(s*(.23+j*.061),-.282-.031*j),tip=[start[0]+R*(.131-.131*j),s*R*(1.212-j*.063),start[2]+R*(.091-.143*j)];
          const mid=mix(start,tip,.52);mid[0]+=.021;mid[2]+=.008;
          tube(t,[start,mid,tip],R*.009,.0004,mix(fur,light,.437),m,4);
        }
      }
      if(marmot){
        const q=coord(s*.068,-.477);q[0]+=.005;
        ell(t,q,[.012,.018,.024],d=>mix(hex('#fff0ca'),base,.39*sat(-d[2])),m,5,7,.088,s*.142);
      }
      if(bat&&!fruit){
        const q=coord(s*.148,-.424),end=coord(s*.162,-.565);
        q[0]+=.002;end[0]+=.014;
        tube(t,[q,end],R*.052,.001,mix(light,hex('#fff4da'),.842),m,7);
      }
    }
    g.bake(hamster||marmot||prickly?3:1);
    const look=f.walk?.036:sentinel?.241:monkey?.167:marmot?.087:.044;
    incline(t,from,hx,hz,R,Math.sin(f.phase)*look,Math.cos(f.phase)*(monkey?.068:prickly?.023:.043));
  }
  // 腾空后以胸腔为轴俯身。重复位置和共享法线只做一次变换。
  function pitchBody(t,from,axis,pitch){
    const c=Math.cos(pitch),s=Math.sin(pitch);
    const seen=new Set();
    for(let i=from;i<t.P.length;i++){
      const p=t.P[i],n=t.N[i],x=p[0],z=p[2]-axis,nx=n[0],nz=n[2];
      if(t.ids.get(p)===i){p[0]=c*x-s*z;p[2]=axis+s*x+c*z;}
      if(seen.has(n))continue;
      seen.add(n);n[0]=c*nx-s*nz;n[2]=s*nx+c*nz;
    }
  }
  function round(t,sp,P,f){
    const from=t.P.length;
    if(sp===SP.marmot)return upright(t,sp,P,f);
    const base=hex(P.base),light=hex(P.light),paw=hex(P.paw||P.light);
    const z=.31+(f.walk?.027*Math.abs(Math.sin(f.phase)):.007*(f.breath||0)),bat=sp===SP.bat;
    if(sp===SP.porcupine){
      smallPortrait(t,sp,P,f,.244,z+.103,.239,[[.065,-.04,.008,.008],
        [.083,-.048,.234,.18],[.157,-.054,.391,.259],[.221,-.052,.411,.284]]);
      quills(t,sp,P,[-.126,0,z],.363,.291,.266);
      for(const side of [-1,1])for(const dir of [-1,1]){
        const x=dir*.209+(f.walk?.061*dir*side*Math.sin(f.phase):0);
        const h=f.walk?.052*sat(Math.cos(f.phase)*side*dir):0;
        const knee=dir>0?-.021:.039;
        const toe=hex('#e3c0a4'),down=mix(hex(P.dark),paw,.392);
        loft(t,[[0,x+.026,.013,.006],[.006,x+.036,.094,.067],[.029,x+.043,.111,.077],
          [.046,x+.031,.093,.069],[.074,x+.006,.067,.063],[.119,x+knee,.071,.059],
          [.169,x+knee*.483,.091,.071],[.217,x,.096,.078],[.268,x-.011,.039,.034]],
          (p,c,s,i)=>mix(down,base,ramp(i,1.417,6.218)),18,(p,c,s,i)=>{
            p[1]+=side*(.157-.019*ramp(i,5,8));
            p[0]+=.011*sat(c)*Math.cos(14*s)*ramp(i,4,1);
            p[2]+=h*ramp(i,7,1);
          });
        for(let k=-1;k<=1;k++){
          const b=[x+.073,side*.157+k*.032,.036+h],b2=[x+.127-.013*k*k,b[1]+.014*k,.024+h];
          const end=[b2[0]+.036,b2[1]+.006*k,.006+h];
          tube(t,[b,b2],.026,.019,down,MAT().flat,7);
          tube(t,[b2,mix(b2,end,.511),end],.012,.0017,mix(down,toe,.673),MAT().flat,6);
        }
      }
      return;
    }
    const wide=bat?.657:1,hh=sp.quills?.244:bat?.267:P.breed==='silver'?.292:.274;
    smallPortrait(t,sp,P,f,bat?.083:sp.quills?.17:.113,z+(bat?.266:.169),hh,[
      [.026,0,.002,.002],[.045,-.014,.196,.169*wide],[.112,-.015,.269,.237*wide],
      [z-.106,-.01,.314,.292*wide],[z-.048,-.003,.327,.321*wide],[z+.074,-.02,.298,.279*wide]]);
    if(sp.quills)quills(t,sp,P,[-.03,0,z],.348,.31,.306);
    if(bat){
      if(f.flying)incline(t,from,.083,z+.266,hh,0,.469,true);
      wings(t,P,z+.045,f);
    }
    for(const side of [-1,1])for(const dir of [-1,1]){
      if(sp===SP.hamster&&dir>0&&!f.walk&&!f.sleep){
        loft(t,[[.148,.324,.005,.006],[.171,.348,.054,.044],[.206,.319,.067,.059],[.27,.281,.088,.074],[.306,.184,.078,.069]],
          (p,c,s,i)=>mix(paw,base,sat((i-1)*.41)),14,(p,c,s,i)=>{p[1]+=side*(.048+i*.028);});
        for(let j=-1;j<=1;j++){
          const x=.36+.017*j;
          tube(t,[[x,side*(.078+j*.017),.187],[x+.011,side*(.047+j*.011),.141+.007*j*j]],
            .018,.011,k=>mix(paw,light,.396*k),MAT().flat,6);
        }
        continue;
      }
      if(bat&&dir>0)continue;
      const x=(bat?.018:sp===SP.hamster&&dir<0&&!f.walk&&!f.sleep?.075:dir*.181)+(f.walk?.052*dir*side*Math.sin(f.phase):0);
      loft(t,[[0,x,.008,.003],[.007,x,.108,.074],[.051,x,.108,.068],[.122,x-.025,.071,.064],[.19,x-.047,.074,.057]],
        (p,c,s,i)=>mix(paw,base,sat((i-1)*.45)),14,(p,c,s)=>{p[1]+=side*.136*wide;p[0]+=.01*sat(c)*Math.cos(s*10);});
      if(bat||sp===SP.hamster)for(let j=-1;j<=1;j++){
        const y=side*.136*wide+j*.026;
        tube(t,[[x+.045,y,.036],[x+.112-.011*j*j,y+.013*j,.018]],.022,.013,
          k=>mix(paw,light,k*(bat?.627:.288)),MAT().flat,6);
      }
    }
    if(bat&&f.flying)pitchBody(t,from,.352,-.592);
  }
  function upright(t,sp,P,f){
    const base=hex(P.base),light=hex(P.light),paw=hex(P.paw||P.base),m=MAT().flat;
    const sentinel=sp===SP.meerkat,marmot=sp===SP.marmot,monkey=sp===SP.monkey;
    const z=f.walk?.032*Math.abs(Math.sin(f.phase)):f.sit?-.07:.009*(f.breath||0);
    // 哨兵后仰挺胸，猴子腰细肩宽，土拨鼠臀部贴地，刺猬弓背。
    const [[hx,hz,hr],...body]=sentinel?
      [[.116,1.157,.233],[.137,0,.005,.005],[.201,-.067,.156,.164],[.342,-.071,.205,.186],[.521,-.017,.151,.144],[.716,.019,.161,.147],[.86,.031,.164,.166],[.967,.027,.108,.107],[1.115,.078,.102,.108]]:
      monkey?
      [[.137,.923,.33],[.214,-.044,.004,.004],[.267,-.091,.176,.19],[.373,-.051,.212,.206],[.489,.019,.182,.163],[.614,.052,.192,.219],[.718,.074,.177,.232],[.792,.073,.113,.133],[.89,.078,.049,.052]]:
      marmot?
      [[.137,.774,.284],[.026,-.09,.008,.008],[.049,-.106,.286,.24],[.167,-.094,.341,.298],[.338,-.062,.366,.327],[.488,-.014,.32,.293],[.621,.024,.266,.254],[.709,.074,.231,.227],[.796,.104,.092,.063]]:
      [[.191,.756,.298],[.11,0,.004,.004],[.14,-.051,.178,.159],[.274,-.071,.306,.283],[.436,-.076,.329,.293],[.614,-.022,.303,.268],[.719,.048,.255,.212],[.814,.082,.108,.116]];
    smallPortrait(t,sp,P,f,hx,hz+z,hr,body.map(([h,x,r,w])=>[h+z,x,r,w]));
    if(sp.quills)quills(t,sp,P,[-.063,0,.492+z],.338,.315,.383);
    for(const side of [-1,1]){
      const sw=f.walk?Math.sin(f.phase)*side*(monkey?.124:sentinel?.103:.078):0;
      const lift=f.walk?sat(Math.cos(f.phase)*side)*(monkey?.058:sentinel?.048:.038):0;
      const y=side*(sentinel?.094:marmot?.172:.131);
      const leg=monkey?
        [[0,.051,.004,.004],[.006,.067,.16,.082],[.056,.031,.116,.073],[.117,-.026,.06,.06],[.221,.046,.071,.077],[.292,.063,.09,.087],[.402,-.067,.102,.091],[.479,-.086,.043,.048]]:
        [[0,.075,.003,.003],[.009,.094,.157,.083],[.071,.078,.133,.087],[.123,.019,.079,.074],[.235,.024,.094,.087],[.331,-.026,.115,.094],[.392,-.058,.072,.077]];
      loft(t,leg,(p,c,s,i)=>mix(paw,base,sat((i-2)*.69)),16,(p,c,s,i)=>{
        p[1]+=y;p[0]+=sw*sat(1-i/6)+.01*sat(c)*Math.cos(s*10)+(marmot?.134:0);
        p[2]+=z*sat((i-3)/3)+lift*sat(1-i/5);
        if(i<=2&&monkey)p[0]+=.018*sat(c)*Math.cos(10*s);
      });
      if(monkey||marmot||sentinel||sp.quills)for(let j=-1;j<=1;j++){
        const X=(monkey?.129:.176)+(marmot?.134:0)+sw,Y=y+j*.036;
        const color=mix(paw,hex(P.dark),.261);
        tube(t,[[X-.042,Y,.042+lift],[X+.047-.008*j*j,Y+.006*j,.018+lift],
          [X+.076-.018*j*j,Y+.011*j,.014+lift]],.023,.009,k=>mix(color,paw,k),m,6);
      }
      // 每圈依次为高度、前后位置、横向距中线、粗细。
      const arm=monkey?
        [[.164,.122,.312,.008],[.176,.138,.313,.054],[.202,.148,.319,.069],[.249,.122,.324,.071],[.303,.087,.327,.049],[.426,.022,.335,.074],[.516,-.009,.324,.063],[.634,.029,.267,.097],[.711,.048,.195,.091],[.738,.052,.163,.014]]:
        sentinel?
        [[.542,.188,.081,.006],[.56,.197,.087,.048],[.647,.205,.092,.043],[.711,.164,.113,.052],[.748,.061,.161,.062],[.831,.023,.131,.058],[.847,.013,.084,.014]]:
        marmot?
        [[.333,.353,.054,.013],[.363,.351,.068,.071],[.411,.344,.092,.077],[.46,.297,.179,.082],[.472,.171,.224,.093],[.543,.104,.228,.096],[.618,.055,.181,.058],[.639,.041,.164,.008]]:
        [[.261,.229,.178,.007],[.287,.229,.179,.068],[.347,.211,.206,.071],[.418,.148,.266,.066],[.526,.096,.246,.074],[.619,.05,.19,.077],[.644,.041,.158,.012]];
      const wrist=(p,c,s,i)=>{
        p[0]-=sw*sat(1-i/(monkey?6:5))*(monkey?1.191:.56);
        p[1]+=side*arm[i][2];p[2]+=z;
        if(monkey){
          const curl=ramp(i,5,1);
          p[0]+=.063*ramp(i,6,1)+.033*side*Math.cos(f.phase)*curl+.009*sat(c)*Math.cos(9*s)*curl;
          p[2]+=.061*curl*sat(side*Math.cos(f.phase));
          p[1]-=side*.058*curl;
        }
        return p;
      };
      loft(t,arm.map(([h,x,y,r])=>[h,x,r,r]),(p,c,s,i)=>mix(paw,base,sat((i-1)*.37)),16,wrist);
      const [height,x]=arm[1],ink=mix(paw,hex(P.dark),monkey?.063:.535);
      const fingers=monkey?4:3;
      for(let j=0;j<fingers;j++){
        const d=j-(fingers-1)*.5;
        const start=wrist([x+.021,d*.024,height+.024],0,0,1);
        const mid=[start[0]+.037,start[1]+.007*d,start[2]-(monkey?.066:.047)];
        const end=[mid[0]+(monkey?-.031:.009),mid[1]-.016*side,mid[2]-(monkey?.033:.014)+d*d*.009];
        tube(t,[start,mid,end],monkey?.019:.016,monkey?.012:.004,k=>mix(paw,ink,k),m,6);
      }
      if(monkey){
        const start=wrist([x+.047,-side*.037,height+.076],0,0,1);
        tube(t,[start,[start[0]+.029,start[1]-.025*side,start[2]-.051],
          [start[0]+.017,start[1]-.037*side,start[2]-.077]],.022,.013,paw,m,6);
      }
    }
    if(monkey){
      const curl=Math.sin(f.phase)*.054,lean=Math.cos(f.phase)*.078;
      tube(t,[[-.124,0,.35+z],[-.34,0,.263+z],[-.572,.062+lean*.4,.375],
        [-.599,.148+lean,.703+curl],[-.466,.189+lean,.851+curl],[-.319,.202+lean,.788+curl],
        [-.362,.213+lean,.648+curl],[-.449,.203+lean,.689+curl]],.064,.024,
        k=>mix(mix(base,hex(P.dark),k*k),light,.246*ramp(k,.818,1)),m,10);
    }else if(sentinel){
      tube(t,[[-.127,0,.344+z],[-.352,0,.205],[-.54,.035,.098],[-.71,.075,.066],[-.881,.113,.039]],.082,.022,k=>mix(base,hex(P.dark),sat((k-.63)*4)),m,10);
    }else if(marmot){
      tube(t,[[-.177,0,.238+z],[-.383,.029,.162],[-.531,.081,.117],[-.569,.169,.148]],.095,.051,k=>mix(base,hex(P.dark),k*k),m,11);
    }
  }
  // 飞羽截面沿羽轴展开，羽轴隆起、羽缘卷向背光面，羽梢处保留一道浅色外翈。
  function plume(t,b,tip,span,w,h,arch,root,edge){
    const axis=nrm(sub(tip,b)),normal=nrm(cross(axis,span)),wide=cross(normal,axis);
    const g=skin(t);let row;
    const line=mix(root,hex('#443a43'),.179),shaft=mix(root,hex('#f5e9cc'),.21);
    for(const u of [0,.13,.32,.54,.718,.858,.954,.992,1]){
      const arc=Math.sin(Math.PI*u),k=.007+arc**.518*(1.081-.212*u);
      const ctr=mix(b,tip,u);ctr[2]+=arch*arc;
      row=g.ring(12,a=>{
        const y=Math.cos(a),d=Math.sin(a);
        const f=y*(1-.119*y+.071*Math.sin(11*u+3*y)),fold=1-.411*y*y+.126*bell(y/.221);
        const p=ctr.map((v,i)=>v+k*(wide[i]*f*w+normal[i]*d*h*fold));
        const dye=mix(root,edge,ramp(u+.121*y*y,.481,.882));
        const crease=.382*ramp(Math.abs(y),.774,.994);
        const rachis=.391*bell(y/.189)*arc;
        return g.point(p,mix(mix(dye,line,crease),shaft,rachis));
      },row);
    }
    g.bake(1);
  }
  // 从腕部到指端，三道掌骨把蹼膜撑开。爪间的弧边和趾端的小角随同一只脚离地。
  function webfoot(t,x,y,h,side,len,w,feet,folded=false){
    const from=t.P.length;
    const clay=mix(feet,hex('#743e35'),.391),lit=mix(feet,hex('#fff3cf'),.316),g=skin(t);
    const rows=[];
    for(let i=0;i<=5;i++){
      const u=i/5,row=[];
      for(let j=-9;j<=9;j++){
        const v=j/9,d=Math.cos(v*2*Math.PI),taper=(.229+.771*u);
        const a=len*(u*(.936-.169*v*v)+.083*d*u**2);
        const b=w*v*taper;
        const z=.007+.033*(1-u)**1.7+.013*(.5+.5*d);
        const tone=mix(feet,d>0?lit:clay,sat(.628*Math.abs(d)));
        row.push(g.point([x+a,y+b*side,h+z],tone,null,.073));
      }
      if(rows.length)for(let j=0;j<18;j++){
        const last=rows[i-1];
        if(side>0)g.face(last[j],row[j],row[j+1],last[j+1]);
        else g.face(last[j+1],row[j+1],row[j],last[j]);
      }
      rows.push(row);
    }
    // 蹼底封边，避免第三人称跳起时看穿。
    const edge=rows[0].slice(0,-1).concat(rows.slice(0,-1).map(r=>r[18]),[...rows[5]].reverse().slice(0,-1),[...rows].reverse().slice(0,-1).map(r=>r[0]));
    const bottom=edge.map(v=>g.point([v.p[0],v.p[1],h+.001],clay,null,0));
    const sole=g.point([x+len*.36,y,h],clay,null,0);
    for(let j=0;j<edge.length;j++){
      const k=(j+1)%edge.length;
      const a=side>0?j:k,b=side>0?k:j;
      g.face(edge[a],edge[b],bottom[b],bottom[a]);g.triangle(bottom[a],bottom[b],sole);
    }
    g.bake(1);
    for(let j=-1;j<=1;j++){
      const X=x+len*(1-.17*j*j),Y=y+w*j*side;
      tube(t,[[x-.006,y+j*w*.19*side,h+.047],[x+.38*len,y+j*w*.502*side,h+.024],
        [X,Y,h+.013]],.019,.009,k=>mix(feet,lit,k*.93),MAT().flat,6);
    }
    // 腾空收蹼向后，略贴尾羽。掌骨、趾和蹼底沿踝关节一起翻转。
    if(folded){
      const c=Math.cos(.137),s=Math.sin(.137);
      for(let i=from;i<t.P.length;i++){
        const p=t.P[i],q=t.N[i],dx=p[0]-x,dz=p[2]-h,nx=q[0],nz=q[2];
        p[0]=x-c*dx+s*dz;p[1]=2*y-p[1];p[2]=h+s*dx+c*dz;
        q[0]=-c*nx+s*nz;q[1]=-q[1];q[2]=s*nx+c*nz;
      }
    }
  }
  // 翼面从胸廓内起始，飞行时横向展开。每一截都封到下缘，羽毛之间能看到皮肤衬色。
  function wingSurface(t,side,at,profile,base,edge,under,flying=false){
    const g=skin(t);
    let row;
    const path=smoothPath(profile,2);
    for(const [index,[x,y,h,w,d]] of path.entries()){
      const u=index/(path.length-1);
      row=g.ring(16,a=>{
        const c=Math.cos(a),s=Math.sin(a),b=1-.316*s*s;
        const sign=flying?side:-side;
        const p=flying?at(x+c*w,y,h-s*sign*d*b):at(x,y+c*sign*d*b,h+s*w);
        const low=flying?ramp(-s*sign,-.12,-.83):ramp(s,-.024,-.908);
        const col=mix(mix(base,edge,ramp(u,.368,.976)),under,low*.476);
        return g.point(p,col,null,.353);
      },row);
    }
    g.bake(1);
  }
  function bird(t,sp,P,f){
    const from=t.P.length;
    const up=sp===SP.penguin,duck=sp===SP.duck,chick=sp===SP.chick,hook=sp===SP.parrot;
    const gull=sp===SP.seagull,sea=sp===SP.albatross,m=MAT().flat;
    const baby=!!(up&&P.baby),emperor=!!(up&&P.neck),mallard=!!(duck&&P.ring);
    const macaw=hook&&P.breed==='macaw',green=hook&&P.breed==='green';
    const duckling=duck&&P.breed==='yellow';
    const base=hex(P.base),head=hex(P.head||P.base),light=hex(P.light),dark=hex(P.dark);
    const wing=hex(P.wing||(gull?P.dark:P.base)),tailCol=hex(P.tail||P.base);
    const chocolate=mix(dark,hex('#542e29'),.691),charcoal=hex('#343442');
    const neck=hex(P.neck||P.light),speculum=hex('#315999');
    const down=hex('#feeac8'),rust=hex('#975737');
    const bill=hex(P.beak||P.nose||P.paw||'#eba142'),feet=hex(P.paw||P.beak||'#eca044');
    const settle=gull?.17:hook?.086:chick?.054:up?.019:.041;
    const hop=f.walk?(chick?.061:up?.023:.042)*Math.abs(Math.sin(f.phase)):f.sleep?-settle:f.sit?-.042:.008*(f.breath||0);
    // 不同鸟类的重心、胸骨、臀部与颈线分别取样。第一组为头心、头高和半径。
    const [[x,z,r],...rows]=chick?
      [[.066,.533,.281],[.077,0,.011,.011],[.097,-.029,.167,.164],[.157,-.046,.257,.248],[.229,-.042,.311,.297],[.291,-.023,.318,.303]]:
      duckling?
      [[.149,.518,.237],[.065,0,.01,.012],[.092,-.031,.226,.169],[.161,-.062,.351,.276],[.228,-.076,.377,.286],[.307,-.047,.322,.248]]:
      duck?
      [[mallard?.292:.247,mallard?.706:.671,mallard?.188:.209],[.057,0,.006,.005],[.086,-.031,.239,.174],
        [.144,-.071,.381,.264],[.221,-.093,.459,.294],[.286,-.102,.481,.289],[.341,-.077,.466,.271],
        [.388,-.035,.383,.231],[.41,.074,.287,.187],[.449,.179,.191,.152],[.476,.212,.157,.139],
        [.498,.232,.144,.132],[.519,.238,.139,.132]]:
      baby?
      [[.071,.683,.29],[.029,0,.009,.009],[.052,-.024,.184,.211],[.121,-.017,.281,.296],
        [.242,-.007,.343,.346],[.369,.014,.333,.34],[.453,.014,.306,.293]]:
      up?
      [[emperor?.112:.074,emperor?1.081:.913,emperor?.216:.249],[.043,0,.004,.004],[.061,-.037,.203,.209],
        [.144,-.031,.299,.279],[.313,-.016,.344,.318],[.523,.003,.312,.302],[.669,.037,.249,.249],
        [.739,.056,.228,.223],...(emperor?[[.837,.073,.176,.185],[.909,.092,.157,.173]]:[])]:
      hook?
      [[green?.172:.215,green?.698:.793,green?.218:.237],[.121,-.13,.01,.01],[.161,-.126,.154,.156],
        [.254,-.086,.231,.206],[.396,-.017,.274,.249],[.529,.032,.247,.239],
        [green?.539:.611,green?.067:.112,.222,.204]]:
      gull?
      [[.311,.752,.184],[.195,0,.005,.004],[.216,-.041,.247,.131],[.271,-.086,.377,.216],
        [.364,-.097,.458,.248],[.432,-.077,.493,.235],[.498,-.027,.422,.209],[.55,.076,.324,.171],
        [.589,.214,.166,.152]]:
      [[.393,.696,.177],[.062,0,.005,.004],[.089,-.058,.272,.183],[.161,-.079,.411,.249],
        [.263,-.103,.513,.301],[.347,-.126,.543,.29],[.413,-.107,.502,.264],[.466,-.021,.423,.231],
        [.502,.141,.321,.179],[.533,.29,.193,.153]];
    // 每种鸟分别控制喙根以上的额坡、后脑长度和面颊宽度。眼窝沿同一截面定位。
    const [depth,width,top,cheek,sweep,eyeY,eyeZ,eyeW,eyeH,tilt]=
      chick?[.919,1.073,.986,.127,.031,.489,.051,.181,.227,.057]:
      duckling?[.989,1.059,.981,.117,.074,.556,.091,.173,.176,.051]:
      duck?[1.079,.967,.962,.104,.143,.623,.138,.148,.169,.092]:
      baby?[.963,1.056,.937,.093,.021,.484,.024,.148,.197,-.026]:
      emperor?[1.071,.972,.931,.036,.087,.643,.116,.134,.153,.063]:
      up?[.939,.983,1.023,.069,.049,.478,.037,.154,.185,-.027]:
      hook?[1.021,.995,1.036,.097,.148,.635,.169,.151,.174,.101]:
      gull?[1.082,.926,.863,.033,.18,.664,.158,.12,.15,.213]:
      [1.164,.938,.812,.029,.229,.671,.171,.107,.118,.243];
    const skull=z=>{
      const u=Math.sqrt(Math.max(.00001,1-z*z));
      const jaw=bell((z+.318)/.349);
      return [x-r*sweep*z*z,r*depth*u,r*(width+cheek*jaw)*u];
    };
    for(let i=-6;i<=12;i++){
      const v=Math.sin(i*Math.PI/24),[cx,rx,ry]=skull(v);
      rows.push([z+r*v*(v>0?top:1),cx,rx,ry]);
    }
    loft(t,rows,(p,c,s,i)=>{
      const dz=(p[2]-z-hop)/r;
      if(dz>-.739){
        if(mallard){
          const emerald=mix(head,hex('#1e4758'),.312*sat(-c)+.189*sat(-dz));
          const iridescent=bell((dz-.446)/.246)*bell((Math.abs(s)-.661)/.333);
          return mix(emerald,hex('#68b79c'),.419*iridescent);
        }
        if(hook){
          const y=Math.abs(s)*Math.sqrt(Math.max(0,1-dz*dz));
          const field=Math.hypot((y-.477)/.542,(dz-.037-.143*y)/.538);
          const mask=ramp(field,1.071,.769)*ramp(c,-.162,.446);
          const feather=ramp(Math.abs(s),.416,.866)*(.153+.18*Math.cos(27*dz+6*y));
          return mix(head,mix(hex('#fff3df'),base,feather),mask);
        }
        const mask=up?ramp(c,.053,.36)*ramp(.747-.452*bell(s/.367)-dz-.358*s*s,-.037,.122):0;
        if(sea){
          const line=bell((dz-.109-.129*(Math.abs(s)-.57)-.064*c)/.108);
          const taper=ramp(c,-.459,.344)*ramp(Math.abs(s),.29,.683);
          return mix(head,dark,.991*line*taper);
        }
        if(emperor)return mix(dark,neck,.968*bell((dz+.348-.189*Math.abs(s))/.366)*ramp(Math.abs(s),.816,.978));
        if(baby)return mix(mix(charcoal,head,.089),hex('#eeeae5'),mask);
        if(chick||duckling){
          const blush=bell((dz+.19)/.163)*bell((Math.abs(s)-.651)/.186)*ramp(c,.114,.588);
          const streak=P.breed==='brown'?ramp(-c,.011,.478)*bell((Math.abs(s)-.363)/.159):0;
          return mix(mix(head,dark,streak),hex('#ff916f'),blush*.786);
        }
        if(gull)return mix(head,dark,.409*bell((Math.abs(s)-.774)/.247)*bell((dz-.158)/.217));
        return mix(head,light,mask);
      }
      if(mallard){
        if(i===10||i===11)return i===10?hex(P.ring):head;
        const warm=ramp(c,-.121,.459)*ramp(dz,-2.716,-1.973);
        return mix(mix(base,light,.519*ramp(c,-.686,.317)),rust,warm);
      }
      const breast=hook?c+.077*Math.cos(11*s+i*2):c;
      const margin=up?(baby?.24:.017):.237;
      const mask=ramp(breast,margin-.082,margin+.218);
      const yellow=emperor?bell((dz+1.448)/.414)*sat(c):0;
      const front=macaw?mix(base,light,.132):emperor?mix(light,neck,yellow):light;
      let body=mix(base,front,mask);
      if(chick)body=mix(base,down,mask*.527);
      if(gull||sea)body=mix(body,wing,ramp(-c,.496,.963)*ramp(dz,-2.16,-1.181));
      return mix(body,dark,(hook?.136:.073)*sat(-c));
    },36,(p,c,s,i,angle)=>{
      if((chick||baby)&&p[2]<z-r*.617){
        const curl=.012*Math.sin(7*angle+1.319*i)+.005*Math.cos(13*angle-2*i);
        p[0]+=curl*c;p[1]+=curl*s;
      }
      p[2]+=hop;
    });
    const coord=(y,h)=>{
      const [cx,rx,ry]=skull(h),u=y/Math.sqrt(Math.max(.001,1-h*h));
      return [cx+rx*Math.sqrt(Math.max(.001,1-u*u)),ry*u,z+hop+r*h*(h>0?top:1)];
    };
    const g=skin(t);let row;
    // 喙沿上颚到喙尖塑形，信天翁末端弯折，鸭喙圆扁，鹦鹉上喙下钩。
    const beak=hook?[[-.063,.078,.064,.008],[.012,.091,.086,.01],[.067,.073,.084,.005],[.11,.052,.057,-.029],[.121,.033,.041,-.069],[.112,.021,.029,-.103],[.088,.002,.002,-.134]]:
      duck?[[-.061,.054,.045,0],[.01,.084,.033,0],[.105,.104,.025,-.017],[.168,.087,.023,-.011],[.191,.038,.016,-.004],[.197,.002,.002,-.005]]:
      sea?[[-.062,.064,.057,.003],[.044,.054,.046,.004],[.171,.043,.038,0],[.236,.046,.046,.001],[.263,.033,.031,-.018],[.258,.002,.002,-.072]]:
      emperor?[[-.056,.051,.043,.006],[.013,.058,.044,.002],[.092,.041,.037,-.005],[.159,.024,.019,-.016],[.199,.002,.002,-.033]]:
      gull?[[-.058,.061,.044,0],[.008,.067,.049,.002],[.097,.049,.037,-.004],[.162,.029,.023,-.006],[.203,.002,.002,-.024]]:
      [[-.049,.068,.048,0],[.011,.076,.054,0],[.064,.06,.039,-.009],[.114,.002,.002,-.029]];
    if(duckling||baby)for(const key of beak){
      key[0]*=duckling?.731:.879;key[1]*=1.09;
    }
    for(const [dx,w,h,dz] of beak){
      row=g.ring(16,a=>{
        const s=Math.sin(a),c=Math.cos(a),seam=bell((s+.316)/.206);
        const shade=hook?.861*ramp(-dz,.018,.076)+.153*sat(-s):.391*seam;
        let tone=mix(bill,hex('#472d33'),shade);
        if(emperor)tone=mix(charcoal,bill,ramp(-s,.312,.854));
        if(gull)tone=mix(tone,hex('#cf5429'),.911*ramp(dx,.092,.151)*sat(-s));
        if(sea)tone=mix(tone,hex('#ba7569'),.339*ramp(dx,.163,.252));
        return g.point([x+r+dx,w*c,z+hop-r*.145+h*s+dz],mix(tone,light,sat(s)**3*.186));
      },row);
    }
    // 闭合喙尖，近看也不能透出背景。
    const cap=beak[beak.length-1];
    const apex=g.point([x+r+cap[0],0,z+hop-r*.145+cap[3]],bill,null,0);
    for(let j=0;j<row.length;j++)g.triangle(row[j],row[(j+1)%row.length],apex);
    if(hook){
      plume(t,[x+r-.053,0,z+hop-.063],[x+r+.096,0,z+hop-.139],[0,1,0],.083,.041,-.016,
        mix(bill,hex('#43353b'),.557),hex('#42353a'));
      for(const s of [-1,1]){
        const ink=mix(base,hex('#523841'),.647);
        for(let j=0;j<3;j++){
          const pts=[.414,.593,.729,.802].map(u=>{
            const a=coord(u*s,-.118-j*.071+.104*Math.sin(3.57*u+.181));
            a[0]+=.0017;a[1]+=s*.0016;return a;
          });
          tube(t,pts,.0029,.0003,ink,m,4);
        }
        ell(t,[x+r+.015,.063*s,z+hop+.033],[.012,.008,.006],()=>hex('#5a4d47'),m,4,6);
      }
    }
    if(!hook)for(const side of [-1,1]){
      const seam=beak.slice(0,-1).map(([dx,w,h,dz])=>[x+r+dx,(w*.949+.0017)*side,z+hop-r*.145-.336*h+dz]);
      const line=duck?mix(bill,chocolate,.774):sea?chocolate:emperor?charcoal:mix(bill,chocolate,.814);
      tube(t,seam,.0042,.001,line,m,5);
      const [u,w,h,v]=beak[1];
      const p=[x+r+u+.014,side*w*.673,z+hop-r*.145+h*.718+v];
      ell(t,p,[duck||sea?.013:.008,.007,.0047],()=>line,m,4,6,-.081,side*.126);
    }
    const face={g,t,f,sp,P,base:head,light,dark,R:r,eyeY,eyeZ,eyeW,eyeH,tilt,coord};
    for(const side of [-1,1])livingEye(face,side);
    g.bake();
    if(chick)for(let i=-1;i<=1;i++){
      const comb=hex(P.comb||P.base);
      const q=P.comb?[x-.098*i,0,z+hop+r*1.376-.061*i*i]:[x-.147+.031*i*i,i*.057,z+hop+r*1.193-.033*i*i];
      plume(t,[x-.073*i,i*.024,z+hop+r*.822],q,[1,.302,.012],P.comb?.073:.049,.029,.021,comb,mix(comb,light,.191));
    }
    if(hook)for(let i=-2;i<=2;i++){
      const u=i/2;
      plume(t,[x-.02,u*.057,z+hop+r*.792],[x-.243+.019*u*u,u*.097,z+hop+r*1.31-.059*u*u],
        [0,1,0],.043,.026,.026,head,hex(P.crest||P.base));
    }
    const turn=f.walk?.044:hook?.233:duck?.109:gull?.164:.073;
    // 休息时收腿、低头，把喙转向肩羽，避免把圆头和眼睑一并压扁。
    const tuck=duck||gull||sea;
    const pitch=f.flying?(hook?-.529:gull?-.278:duck?-.294:-.191):0;
    incline(t,from,x,z+hop,r,f.sleep?(tuck?.718:hook?.513:.317):turn*Math.sin(f.phase)*(f.flying?.39:1),
      f.sleep?(tuck?-.485:hook?-.289:-.346):Math.cos(f.phase)*(hook?.087:duck?.061:.039)-pitch);
    const flap=(f.walk?.123:.037)*Math.sin(f.phase);
    for(const side of [-1,1]){
      const pt=(u,v,h)=>[u,side*v,h+hop];
      if(f.flying){
        const span=sea?1.483:gull?1.195:duck?1.029:.954;
        const level=hook?.543:gull?.446:duck?.338:.401;
        const beat=(sea?.289:gull?.449:hook?.458:.414)*Math.sin(f.phase);
        const color=hook?hex(P.tail||P.dark):gull||sea?mix(wing,charcoal,.747):mallard?speculum:dark;
        wingSurface(t,side,pt,[
          [0,.067,level-.016,.122,.074],[-.041,span*.214,level+.024+.19*beat,.233,.089],
          [-.062,span*.41,level+.072+.39*beat,.242,.063],[-.054,span*.613,level+.075+.612*beat,.237,.054],
          [-.031,span*.76,level+.048+.771*beat,.201,.046],[.043,span*.876,level+.014+.878*beat,.113,.031],
          [.083,span*.962,level-.036+.956*beat,.013,.009]],wing,color,light,true);
        for(let i=0;i<8;i++){
          const u=i/7;
          const root=pt(.081-.279*u,span*(.514-.134*u),level+.056+.417*beat);
          const end=pt(.043-.538*u,span*(1-.417*u*u),level-.061+.068*u+beat*(1-.38*u));
          plume(t,root,end,[-1,0,0],.078,.022,.058,wing,color);
        }
        for(let i=0;i<4;i++){
          const u=i/3;
          plume(t,pt(-.074,span*(.181+.173*u),level+.021+.192*u*beat),
            pt(-.429-.066*u,span*(.287+.299*u),level+.017+.035*u+(.259+.291*u)*beat),
            [0,1,0],.091,.025,.048,wing,mallard?speculum:mix(wing,color,.637));
        }
        // 覆羽从肩胛内侧散开，平飞时挡住主羽根，受力时随肘部一起抬起。
        for(let i=0;i<7;i++){
          const u=i/6;
          const root=pt(.056-.156*u,.081+u*.063,level-.009);
          const tip=pt(.119-.511*u,span*(.568-.179*u*u),level+.091-.052*u+beat*(.542-.173*u));
          const edge=hook?mix(wing,light,.614):mallard?mix(wing,speculum,.57):mix(wing,charcoal,.221);
          plume(t,root,tip,[-1,0,0],.074,.031,.083,wing,edge);
        }
        for(let i=0;i<6;i++){
          const u=i/5;
          plume(t,pt(.032,.127+.092*u,level+.009),pt(-.401+.074*u,.146+.42*u,level+.019+.41*u*beat),
            [0,1,0],.074,.029,.037,wing,hook?light:mix(wing,light,.311));
        }
      }else if(up){
        // 前缘厚、后缘薄的鳍状翼。皇帝企鹅肩线偏高，幼崽短而圆。
        const upper=baby?.483:emperor?.827:.737,reach=baby?.421:.459,fall=baby?.122:emperor?.184:.161;
        const wrist=reach+flap*(baby?.481:1)+side*.019*Math.cos(f.phase);
        plume(t,pt(.034,.168,upper),pt(-.11,wrist,fall),[1,0,0],baby?.124:.144,baby?.064:.061,.061,wing,dark);
        plume(t,pt(.094,.196,upper-.094),pt(-.084,wrist-.014,fall+.019),[1,0,0],.037,.018,.029,
          mix(wing,light,.319),mix(wing,dark,.677));
      }else{
        // 肩羽、覆羽、初级飞羽分三层嵌进胸廓。羽尖从同一面弯出，侧面可看见主羽轴。
        const lift=sea?(f.walk?.311+.086*Math.sin(f.phase):f.sleep||f.sit?.011:.044+.018*Math.sin(f.phase)):flap*.211;
        const shoulder=chick?.294:duckling?.281:duck?.309:hook?(green?.478:.548):gull?.439:.376;
        const reach=chick?.285:duckling?.386:hook?.469:duck?.579:gull?.719:.852;
        const dip=chick?-.116:hook?-.288:duck?.027:gull?.067:.039;
        const y=chick?.249:duck?.241:hook?.217:gull?.194:.236;
        const count=chick?4:sea?7:6;
        const shoulderTone=chick||duckling?mix(wing,light,.161):sea?mix(wing,light,.237):wing;
        const ink=sea||gull?mix(tailCol,charcoal,.463):hook?tailCol:mallard?speculum:mix(wing,dark,.376);
        for(let j=0;j<count;j++){
          const k=j/(count-1);
          const drop=.051-1.249*k*(chick?.082:hook?.151:.119),off=lift*(1.262-.381*k);
          const root=pt(-.047+.037*k,y-.049+lift*.187,shoulder+.021-.089*k);
          const end=pt(-reach*(1-(sea?.326:.397)*k)+.129*lift,
            y*(chick?.858:hook?.714:sea?.532:.516)+.081*k+off,shoulder+dip+drop+.21*lift);
          plume(t,root,end,[0,0,1],chick?.051:.059,.036,.027,
            hook?mix(wing,light,.57):shoulderTone,ink);
          if(gull&&j<3){
            const b=mix(root,end,.794);
            plume(t,b,end,[0,0,1],.019,.033,.004,ink,light);
          }
        }
        const shade=sea?mix(wing,dark,.419):mallard?speculum:hook?mix(light,wing,.357):mix(wing,dark,.226);
        const depth=chick?.077:hook?.105:duck?.089:.091;
        wingSurface(t,side,pt,[
          [.163,y*.534,shoulder+.038,.028,.062],[.106,y*.772,shoulder+.023,depth*.726,.103],
          [-reach*.093,y*.866+.187*lift,shoulder+dip*.28,depth,.103],
          [-reach*.348,y*.937+.59*lift,shoulder+dip*.48-.018,depth*.95,.078],
          [-reach*.584,y*.93+.778*lift,shoulder+dip*.668-.018+.129*lift,depth*.761,.054],
          [-reach*.824,y*.767+lift,shoulder+dip*.838+.168*lift,depth*.359,.034],
          [-reach*.898,y*.687+lift,shoulder+dip*.931+.177*lift,.012,.007]
        ],shoulderTone,shade,mix(wing,dark,.419));
        for(let j=0;j<(chick?3:5);j++){
          const k=j/(chick?2:4);
          const outer=pt(-reach*(.697-.223*k),y+.031+lift*1.037,
            shoulder+dip*.693+.041-.132*k+.191*lift);
          const pen=pt(.051-.131*k,y-.051+lift*.382,shoulder+.071-.124*k);
          const edge=hook?mix(light,wing,.146):mallard?mix(speculum,charcoal,.114):sea?wing:mix(wing,dark,.163);
          plume(t,pen,outer,[0,0,1],chick?.039:.043,sea?.031:.028,.016,shoulderTone,edge);
          if(mallard)plume(t,mix(pen,outer,.441),mix(pen,outer,.717),[0,0,1],.029,.033,.009,wing,hex('#f8f3de'));
        }
        for(let j=0;j<4;j++){
          const k=j/3,pen=pt(.126-.048*k,y-.048+lift*.183,shoulder+.061-.121*k);
          const tip=pt(-reach*(.474-.143*k),y+.067+lift*.689,
            shoulder+dip*.438+.031-.114*k+.151*lift);
          const tone=hook?mix(wing,light,.259):mix(wing,light,sea?.312:.143);
          plume(t,pen,tip,[0,0,1],.048,.029,.022,shoulderTone,tone);
        }
      }
      const sw=f.walk?Math.sin(f.phase)*side*(up?.044:gull?.092:.068):0;
      const lift=f.flying?(gull?.233:hook?.138:sea?.117:.098):f.walk?sat(Math.cos(f.phase)*side)**2*(gull?.058:up?.031:.042):0;
      const y=side*(duck||up||sea?.119:.088),len=chick||hook?.124:duck?.195:.174;
      const heel=f.flying?(hook?-.181:gull?-.349:duckling?-.239:-.366):sw;
      tube(t,[[heel,y,.043+lift],[sw*.58-.029,y,(gull?.167:.091)+lift*.49],[0,y,(gull?.309:.189)+hop]],
        gull?.018:.026,.039,k=>mix(feet,chocolate,.261*bell((k-.51)/.1)),m,8);
      if(!chick&&!hook){
        webfoot(t,heel,y,lift,side,len,gull?.067:up?.088:.098,feet,f.flying);
      }else{
        const claws=hook?[-1.1,-.46,.163,.928]:[-1,0,1];
        for(const [i,j] of claws.entries()){
          const front=chick||i===0||i===3,dir=front?1:-.68;
          const Y=side*j,X=heel+dir*(len-.023*Math.abs(j));
          const q=[X,y+Y*.061,.024+lift];
          tube(t,[[heel,y,.043+lift],[heel+dir*.047,y+Y*.026,.033+lift],q],.019,.011,k=>mix(feet,light,.201*k),m,7);
          tube(t,[q,[X+dir*.018,q[1],.019+lift],[X+dir*.023,q[1],.0003+lift]],.012,.001,mix(feet,charcoal,hook?.73:.209),m,5);
        }
        if(chick)tube(t,[[heel,y,.049+lift],[heel-.059,y,.015+lift]],.019,.009,feet,m,6);
      }
    }
    if(!up)for(let i=-2;i<=2;i++){
      const h=hop+(hook?.302:gull?.409:sea?.341:duckling?.231:.302);
      const end=hook?green?-.571:-.767:chick?-.354:duckling?-.449:duck?-.631:-.739;
      const stride=hook?.057:.034;
      const q=[end+stride*i*i,i*(hook?.046:.051),h+(hook?-.246+.018*i*i:duck?.124:.079)];
      plume(t,[-.167,i*.029,h],q,[0,1,0],.061,.029,duck?-.026:.019,tailCol,
        hook?mix(tailCol,hex(P.tail2||P.tail||P.base),.546):hex(P.tail2||P.tail||P.base));
      if(mallard&&i===0){
        tube(t,[[-.491,0,h+.097],[-.569,0,h+.163],[-.544,0,h+.202],[-.493,.013,h+.193]],.026,.003,hex('#254642'),m,7);
      }
    }
    // 离地后胸骨朝前，脖子已在上面抵消倾角，喙的方向保持接近水平。
    if(f.flying)pitchBody(t,from,hook?.433:gull?.368:duck?.229:.307,pitch);
  }
  function blob(t,sp,P,f){
    const pup=P.breed==='pup',base=hex(P.base),dark=hex(P.dark),light=hex(P.light),R=pup?.237:.214;
    const hz=f.sleep?.262:.372+.014*(f.breath||0),g=skin(t),L=pup?.851:1;
    let row;
    const body=smoothPath([[-.618,.004,.004,.104],[-.521,.103,.074,.118],[-.379,.186,.155,.161],
      [-.156,.265,.231,.232],[.086,.277,.263,.259],[.224,.247,.227,.267+(hz-.25)*.24],
      [.336,R*1.057,R*1.036,.248+(hz-.25)*.71],[.409,R,R*.967,hz]],5);
    for(const [x,w,r,z] of body)row=g.ring(52,th=>{
      const s=Math.sin(th),c=Math.cos(th),u=x*33+1.22*Math.sin(th*6),v=th*9+Math.sin(x*19);
      const speck=pup?0:ramp(s,-.399,.219)*ramp(x,.438,.241)*
        ramp(Math.cos(u)+Math.sin(v)*Math.cos(x*7.41)+.28*Math.cos(2*v),.772,1.446);
      const coat=mix(mix(base,light,ramp(-s,.051,.693)),dark,speck*.898);
      const swirl=pup?.006*Math.sin(th*10+x*11)*Math.cos(x*16+4*th):0;
      return g.point([.409+(x-.409)*L,w*c*(pup?1.033:1)+swirl,Math.max(.001,z+r*s+swirl*s)],coat);
    },row);
    const coord=(y,z,d=Math.sqrt(Math.max(0,1-y*y-z*z)))=>{
      const pad=bell((Math.abs(y)-.193)/.276)*bell((z+.264)/.238);
      return [.409+R*(d*1.106+.149*pad*d),R*y*(1+.065*pad),hz+R*z*.967];
    };
    for(let i=1;i<=15;i++){
      const u=i*Math.PI/32,d=Math.sin(u),w=Math.cos(u);
      row=g.ring(52,th=>{
        const y=w*Math.cos(th),z=w*Math.sin(th);
        const mask=(pup?.483:.286)*bell((Math.abs(y)-.536)/.269)*bell((z-.101)/.24);
        const color=mix(base,light,ramp(-z,.012,.458)*ramp(d,.123,.697));
        return g.point(coord(y,z,d),mix(color,dark,mask),null,.123);
      },row);
    }
    const tip=g.point(coord(0,0),base);
    for(let j=0;j<52;j++)g.triangle(row[j],row[(j+1)%52],tip);
    const face={g,t,f,sp,P,base,light,dark,R,hz,otter:true,eyeY:.529,eyeZ:.112,eyeW:pup?.192:.169,eyeH:pup?.223:.193,tilt:.018,coord};
    for(const s of [-1,1]){
      livingEye(face,s);
      for(const rear of [false,true]){
        const x=rear?.409-.884*L:.308;
        const movement=s*Math.sin(f.phase)*(f.walk?.078:f.sleep?.002:.013);
        let ring;
        // 蹼缘沿五根掌骨起伏，外趾最长。两侧的拍水高度交替。
        for(const [d,w,h] of [[0,.074,.063],[.21,.11,.074],[.45,.121,.061],[.676,.127,.046],[.836,.114,.032],[.951,.107,.023],[1,.094,.012],[1.018,.078,.003]]){
          ring=g.ring(40,th=>{
            const u=Math.cos(th),v=Math.sin(th),furrow=.5+.5*Math.cos((u+.02)*Math.PI*4.95);
            const fall=ramp(d,.43,1),k=d+fall*(.042*furrow+.047*u);
            const depth=rear?.031:.091;
            let px=x-(rear?.281:.216)*k,py=(rear?.049:.173)+(rear?.116:.286)*k;
            if(rear){px-=s*u*w*.408;py-=s*u*w*.912;}
            else{px-=s*u*w*.799;py-=s*u*w*.603;}
            const pz=.014+depth*(1-k)**2+(rear?.066:.081)*(1-k)+
              h*v*(1-.371*furrow*fall)+movement*k*k;
            const shade=mix(mix(base,dark,.562*fall+.297*furrow*fall),light,ramp(v,-.12,-.95)*.497);
            return g.point([px,s*py,Math.max(0,pz)],shade,null,.209);
          },ring);
        }
        const cap=g.point(mix(ring[0].p,ring[20].p,.5),dark);
        for(let j=0;j<40;j++)g.triangle(ring[j],ring[(j+1)%40],cap);
      }
    }
    muzzle(face);
    g.bake(1);
    for(const p of t.ids.keys())p[2]=Math.max(0,p[2]);
  }
  function octo(t,sp,P,f){
    const base=hex(P.base),light=hex(P.light),dark=hex(P.dark);
    const z=f.sleep?.317:.413+.019*(f.breath||0),g=skin(t),blush=mix(base,dark,.39);
    const lobes=(a,x,y)=>Math.cos(a*8)*x+Math.sin(3*a-1.1)*y;
    const occiput=P.breed==='purple'?.11:P.breed==='orange'?.071:.046;
    const shell=smoothPath([[.065,0,.063],[.106,0,.329],[.144,0,.337],[z*.581,0,.249],
      [z-.096,0,.272],[z-.018,0,.31],[z+.072,-.004,.322],[z+.151,-occiput*.319,.314],
      [z+.237,-occiput*.612,.299],[z+.311,-occiput*.81,.245],[z+.371,-occiput,.148],[z+.393,-occiput,.067],[z+.396,-occiput,.014]],3);
    const glow=mix(light,hex('#fff8e6'),.382),skinTint=x=>mix(base,glow,x);
    let prev;
    // 斗篷与八腕间的薄膜由同一片表皮形成，眼窝前凸，背面保留彩斑。
    for(const [h,x,r] of shell){
      prev=g.ring(64,a=>{
        const c=Math.cos(a),s=Math.sin(a),web=ramp(h,.221,.104);
        const bulge=bell((Math.abs(s)-.54)/.226)*ramp(c,.088,.488)*bell((h-z-.019)/.079);
        const r1=r+web*lobes(a,.047,.017)+.033*bulge;
        const stripe=Math.cos(11*a+Math.sin(h*38))+.691*Math.sin(49*h+4*a);
        const spots=ramp(h,z+.101,z+.146)*ramp(stripe,.833,1.386);
        const stain=ramp(h,z+.057,.176)*(1-web)*.31+.212*bulge;
        const color=mix(mix(base,blush,stain),glow,.718*spots+.416*web);
        return g.point([x+r1*c,r1*s,h+.013*web*lobes(a,1,0)],color,null,.486);
      },prev);
    }
    const apex=g.point([-occiput,0,z+.396],base);
    for(let j=0;j<64;j++)g.triangle(prev[j],prev[(j+1)%64],apex);
    const coord=(y,h)=>{
      const dh=.316*h;
      const radius=.314+.244*dh-.814*dh*dh+.033*bell((Math.abs(y)-.548)/.223)*bell((dh-.019)/.083);
      return [radius*Math.sqrt(Math.max(.001,1-y*y)),radius*y,z+dh];
    };
    const face={t,g,sp,f,P,base,dark,light,coord,R:.323,eyeY:.537,eyeZ:.064,eyeW:.154,eyeH:.184,tilt:.023};
    for(const side of [-1,1])livingEye(face,side);
    tube(t,[[.295,-.041,z-.068],[.288,0,z-.083],[.295,.041,z-.068]],.009,.006,dark,MAT().flat,6);
    // 袖口沿腕足的曲率铺设两列杯形吸盘，卷起时翻到可见面。
    for(let i=0;i<8;i++){
      const a=i*TAU/8,c=Math.cos(a),s=Math.sin(a),w=Math.sin(f.phase+i*1.643)*(f.sleep?.093:1);
      const p=(r,y,h)=>[c*r-s*y,s*r+c*y,h];
      const bend=.057*Math.sin(3.6*i),tip=.536+.071*Math.cos(4.4*i);
      const curl=(f.sleep?.124:.176)+.061*Math.sin(3*i)+w*.056;
      const track=smoothPath([[.162,0,.205,.12],[.259,0,.139,.118],[.361,.012,.087,.103],
        [tip-.043,bend+w*.042,.062,.073],[tip+.047,bend-.052,.091+w*.019,.058],
        [tip+.032,bend-.112,curl,.039],[tip-.028,bend-.113,curl+.037,.027],
        [tip-.071,bend-.087,curl+.016,.014],[tip-.069,bend-.067,curl-.009,.004]],4);
      let ring;
      for(let j=0;j<track.length;j++){
        const [r,b,h,radius]=track[j],u=j/(track.length-1),roll=.714*Math.sin(Math.PI*u);
        const q=track[Math.max(0,j-1)],v=track[Math.min(track.length-1,j+1)];
        const phi=Math.atan2(v[2]-q[2],v[0]-q[0]),x=Math.cos(phi),y=Math.sin(phi);
        const at=(l,t,depth)=>p(r+y*depth+x*l,b+t,h-x*depth+y*l);
        ring=g.ring(14,th=>{
          const lower=Math.cos(th+roll),side=Math.sin(th+roll);
          const color=skinTint(.617*ramp(lower,.267,.836)+.261*u*u);
          const pos=at(0,radius*side,radius*lower*.907);
          pos[2]=Math.max(0,pos[2]);
          return g.point(pos,color,null,.128);
        },ring);
        if(j<16||j>26||j%2)continue;
        for(const k of [-1,1]){
          const reach=.296*radius;
          let cup;
          for(const [size,out,color] of [[.879,.659,light],[1,.976,glow],[.869,1.045,glow],[.587,1.015,light],[.446,.881,blush],[.002,.86,dark]]){
            cup=g.ring(8,th=>{
              const pos=at(Math.sin(th)*reach*size,k*.374*radius+Math.cos(th)*reach*size,radius*out);
              pos[2]=Math.max(0,pos[2]);
              return g.point(pos,color,null,0);
            },cup);
          }
        }
      }
    }
    g.bake(1);
  }
  // 按解剖部位记录共边顶点。循环动作只改一次唯一顶点，随后按索引提交游戏网格。
  function packRig(t){
    const {tags,head,stations,...rig}=t.rig;
    const parts=new Map();
    for(let i=0;i<t.P.length;i++){
      const part=tags.get(t.P[i])||head;
      if(!parts.has(part))parts.set(part,[]);
      parts.get(part).push(i*3);
    }
    rig.parts=[];
    const Index=t.P.length*3<65536?Uint16Array:Uint32Array;
    // 几百块骨骼区间共用一块连续内存。跨线程只转移一次，顺序和精度不变。
    const indices=new Index(t.P.length);
    let start=0;
    for(const [part,ids] of parts){
      indices.set(ids,start);
      rig.parts.push({...part,ids:indices.subarray(start,start+ids.length)});
      start+=ids.length;
    }
    return rig;
  }
  // 共享暂存区只供当次 put 使用。缓存中的静态网格不会被修改。
  let posedP=new Float32Array(0),posedN=new Float32Array(0);
  function poseMesh(model,po,p,scale){
    const time=p.t||0;
    const {P,N}=model.t,{sp,hx,hz,bz,leg,parts,sit,rest}=model.rig;
    const {walk,run,flying}=po;
    const hare=sp.ear==='long',dog=sp===SP.dog,cat=sp===SP.cat;
    const heavy=sp===SP.brownbear||sp===SP.polarbear||sp===SP.lion||sp===SP.hippo||sp.shag||sp===SP.cow;
    const deer=sp===SP.deer,buck=deer&&p.pal?.antler,gazelle=sp===SP.antelope,hoof=sp.horns||sp.stripes||sp.hump||sp.wool;
    const low=sp===SP.otter,fox=sp===SP.fox||sp===SP.fennec;
    const speed=hare?1.68:sp.hump?.664:sp.stripes?.886:sp.wool?.916:heavy?.698:fox?1.191:dog?1.056:low?1.19:gazelle?1.167:deer?.952:.94;
    const contact=hare?.47:run?gazelle?.316:.412:sp.hump?.671:sp.stripes?.594:heavy?.698:deer?.63:gazelle?.56:.617;
    const stride=Math.min(hoof?.352:.277,(leg*.54+.014)*(run?1.366:1)*(heavy?.91:1));
    // 城堡有实走里程。支撑期间脚掌后移的世界距离正好抵消身体前移，刹车和上下坡沿用这一关系。
    let phase=time*speed*(run?1.627:1);
    if(walk&&Number.isFinite(p.iw?.d)&&scale>0)phase=p.iw.d*contact/(2*stride*scale);
    if(hare&&walk&&p.hopP>0)phase=p.hopP;
    const angle=phase*TAU;
    const breath=Math.sin(time*(rest?1.958:heavy?2.004:2.63));
    const bounce=walk?(hare?.054*Math.sin(angle*.5)**4:(run?gazelle?.049:.026:deer?.015:.0086)*Math.sin(2*angle-.891)):0;
    const hop=hare&&walk&&p.hopP>0?.097*Math.sin(Math.PI*sat((p.hopP%1)/.66)):0;
    const sway=walk&&!hare?(run?.011:sp.hump?.039:heavy?.021:.015)*Math.sin(angle):0;
    const nod=walk?(run?.052:sp.hump?.047:sp.stripes?.039:low?.017:.024)*Math.sin(angle*2-(sp.hump?1.224:.51)):
      rest?.008*breath:sp===SP.cow?.021*breath-.038*sat(Math.sin(time*1.057))**6:sp.hump?.024*breath-.014:.019*breath;
    const look=rest?-.083+breath*.009:walk?.017*Math.sin(angle):(buck?.083:deer?.137:sp===SP.alpaca?.156:fox?.12:.077)*Math.sin(time*(buck?.786:1.078))*Math.sin(time*.379);
    const earFlick=rest?0:Math.max(0,Math.sin(time*1.487))**16*Math.sin(time*14.273);
    // 停步闻气味、反刍与侧耳。野外食草兽从肩部低头，猫科转头时抬一侧肩胛。
    const grazing=sp===SP.cow||sp.shag||sp.wool||sp.stripes||sp.hump||deer||gazelle;
    const noseDown=walk||rest||sit?0:sat(Math.sin(time*(grazing?.731:fox?1.72:1.243)-1.477))**5;
    const dip=noseDown*(grazing?(p.wild?.369:.161):low||fox||dog?.114:cat?.072:.048);
    const swivel=walk||rest?0:Math.sin(time*2.107)*Math.max(0,Math.sin(time*.613))**4;
    const neckBase=hx-(sp.neck?.211:dog||fox?.193:.167);
    const neckHeight=bz+(sp.neck?.191:.086);
    const steps=[];
    if(walk)for(let i=0;i<4;i++){
      const rear=i<2,right=(i&1)===1;
      const lag=hare?(rear?0:.17):run?(rear?0:gazelle?.375:.506)+(right?(gazelle?.07:.132):0):right?.5:0;
      const v=(phase+lag+(!hare&&!run&&!rear?(heavy?.162:cat?.223:gazelle?.346:sp.hump?.024:.284):0))%1;
      const u=sat((v-contact)/(1-contact));
      // 承重期足底匀速后移，摆动期屈肘提爪，足尖向前伸展后再着地。
      const x=stride*(v<contact?1-2*v/contact:2*u*u*(3-2*u)-1);
      const lift=Math.sin(u*Math.PI)**2;
      const z=lift*Math.min(.165,(leg*.29+.007)*(run?1.47:1)*(heavy?.78:deer?.931:1));
      steps.push({x,z,curl:lift*.048*(rear?1:-1),roll:lift*(u-.48)*.81});
    }
    for(const b of parts){
      const {ids,kind,w}=b;
      let x=0,y=sway,z=bounce,tilt=0,turn=0,cx=0,cz=bz,stretch=1,inflate=1,slide=0,shoulder=0;
      if(kind==='head'||kind==='ear'){
        const k=kind==='ear'?1:w;
        tilt=(nod-dip)*k;turn=(look+swivel*(deer||fox?.123:cat?.164:.069))*k;cx=hx;cz=hz;
        const d=dip*k;
        x+=(Math.cos(d)-1)*(hx-neckBase)+Math.sin(d)*(hz-neckHeight);
        z+=(Math.cos(d)-1)*(hz-neckHeight)-Math.sin(d)*(hx-neckBase);
        z+=k*(walk?.005*Math.cos(angle):breath*(rest?.004:.008));
        if(kind==='ear'){
          const flick=earFlick*w*w;
          x-=flick*(b.side>0?.034:.009);
          y+=flick*(b.side>0?.025:-.008);
          const fan=deer||sp===SP.cow||sp.shag?1:hare?.893:fox?.754:.348;
          x+=fan*w*w*(b.side>0?.073:-.041)*swivel;
          z+=w*(walk?.01*Math.sin(angle*2-1.36):-.008*flick+.016*swivel*b.side*fan);
        }
      }else if(kind==='spine'){
        const k=bell((b.x-.313)/.613);
        inflate+=k*breath*(walk?.007:rest?.038:.023);
        stretch+=k*breath*(walk?.003:.012);
        y*=Math.cos(b.x*1.96);
        if(walk){
          z+=b.x*(hare?.04:run?.017:.009)*Math.sin(angle);
          const k=bell((b.x-.482)/.342);
          slide=(steps[3].x-steps[2].x)*.414*k;
          shoulder=(steps[3].z-steps[2].z)*.694*k;
        }
      }else if(kind==='wing'){
        shoulder=flying?0:b.side*(rest?.024:walk?.144:.061)*Math.sin(time*(walk?7.128:2.879));
        z-=.109*b.side*shoulder;
      }else if(kind==='tail'){
        const wag=time*(dog?6.729:walk?5.03:2.074)-w*1.683;
        const swish=sp===SP.cow||sp.stripes||sp.hump||sp.shag;
        const swing=swish?.061+.218*sat(Math.sin(time*.931))**5:.099;
        y+=Math.sin(wag)*w*w*(rest?.009:sit?.031:dog?.121:cat?.169:swing);
        z+=Math.cos(wag*.731)*w*(rest?.003:dog?.026:cat?.053:.011);
        if(rest||sit)z=Math.max(z,-.003);
      }else if(kind==='foot'){
        z*=1-w;y*=1-w;
        if(flying){
          // 小龙抬前腕，后腿向尾根收，四只脚保持足尖下垂。
          x-=w*(b.rear?.143:.059);z+=.093*w;
          tilt=-.208*ramp(w,.526,1);
          cx=b.rear?-.28:.256;cz=.063;
        }else if(walk){
          const k=(b.rear?0:2)+(b.side>0?1:0),s=steps[k];
          x=s.x*w+s.curl*4*w*(1-w);
          z+=s.z*w;
          tilt=s.roll*ramp(w,.746,1);
          cx=(b.rear?-.622:.512)*model.rig.L;cz=.064;
        }
      }
      if(flying&&kind==='wing'){
        // 翼膜、翼指和前臂绕同一个肩关节抬落。
        const swing=b.side*(po.glide?.093:.553)*Math.sin(time*7.83-.121);
        const c=Math.cos(swing),s=Math.sin(swing),py=b.side*.112,pz=bz+.139;
        for(const j of ids){
          const y=P[j+1]-py,z=P[j+2]-pz,ny=N[j+1],nz=N[j+2];
          posedP[j]=P[j];posedP[j+1]=py+c*y-s*z;posedP[j+2]=pz+s*y+c*z;
          posedN[j]=N[j];posedN[j+1]=c*ny-s*nz;posedN[j+2]=s*ny+c*nz;
        }
        continue;
      }
      const co=Math.cos(tilt),si=Math.sin(tilt),cy=Math.cos(turn),sy=Math.sin(turn);
      const xx=co*cy,xz=-si*cy,yx=co*sy,yz=-si*sy;
      const ox=x+cx-xx*cx-xz*cz,oy=y-yx*cx-yz*cz,oz=z+hop+cz-si*cx-co*cz;
      const floorGuard=kind==='tail'||kind==='foot';
      for(let i=0;i<ids.length;i++){
        const j=ids[i],px=P[j],py=P[j+1],pz=P[j+2],nx=N[j],ny=N[j+1],nz=N[j+2];
        posedP[j]=xx*px+(slide-sy)*py+xz*pz+ox;
        posedP[j+1]=yx*px+cy*py*inflate+yz*pz+oy;
        const h=si*px+co*pz+oz+(stretch-1)*(pz-bz)+shoulder*py;
        posedP[j+2]=floorGuard?Math.max(0,h):h;
        posedN[j]=xx*nx-sy*ny+xz*nz;
        posedN[j+1]=yx*nx+cy*ny+yz*nz;
        posedN[j+2]=si*nx+co*nz;
      }
    }
  }

  /* ---------- 模板（按物种、毛色、基础姿态缓存） ---------- */
  const cache = new Map(), heights = new Map(), prepared = new Map();
  function spec(species,human=PP.G?.isle&&PP.SPR?.HUMAN?.has(species)) {
    if(human)return Object.assign({}, SP[species] || {}, { plan: 'upright', quills: species === 'hedgehog' ? 1 : 0 });
    return SP[species] || SP.cat;
  }
  function poseOf(p,sp,atFrame) {
    const a=p.anim||'idle',sleep=/sleep|nap|lie|dream/.test(a)||!!p.sleeping,sit=!sleep&&/sit|groom|knead|eat|drink|type|think|beg|wash|purr/.test(a),walk=!sleep&&!sit&&(/walk|run|trot|hop|zoom|chase|fetch/.test(a)||sp.ear==='long'&&/jump|fall|land/.test(a));
    // pet.update 可能把剩余眨眼时间减到负数。负值代表上一次眨眼已结束。
    const blink=p.blinking>0,eyes=p.expr?.eyes||p.eyes;
    if(sculpted.has(sp)){
      const half=!sleep&&eyes!=='closed'&&(eyes==='sleepy'||blink&&typeof p.blinking==='number'&&(p.blinking>.09||p.blinking<.03));
      const closed=sleep||eyes==='closed'||(blink&&!half);
      const flying=sp===SP.dragon&&!sleep&&!sit&&(/fly|glide/.test(a)||!!p.airborne);
      return {key:(sleep?'s':sit?'i':'d')+(closed?'b':half?'h':''),f:{sleep,sit,closed,half,run:walk&&/run|zoom|chase/.test(a),walk:walk&&!flying,flying,glide:a==='glide',phase:0}};
    }
    // 鸟和小型伙伴按四个关键姿势插值，模板数与刷新率无关。睡眠只用静止姿势。
    const closed=blink||eyes==='closed';
    const hasFlight=sp===SP.albatross||sp===SP.seagull||sp===SP.parrot||sp===SP.duck||sp===SP.bat;
    const flying=hasFlight&&!sleep&&!sit&&(/fly|glide/.test(a)||!!p.airborne);
    const pace=flying?(sp===SP.albatross?.584:sp===SP.seagull?.816:sp===SP.parrot?1.488:sp===SP.bat?1.87:1.117):
      walk?(a==='run'?1.317:sp===SP.chick?1.123:sp===SP.penguin?.744:sp===SP.monkey?.887:.812):
      sp===SP.parrot?.394:sp===SP.meerkat?.289:sp===SP.monkey?.334:sp===SP.octopus?.461:.357;
    const pos=sleep?0:atFrame??((p.t||0)*4*pace%4+4)%4,frame=Math.floor(pos);
    const keyframe=i=>{
      const phase=i*Math.PI*.5;
      return {key:(sleep?'s':sit?'i':flying?'f':walk?'w':'d')+i+(closed?'b':''),f:{sleep,sit,walk:walk&&!flying,flying,closed,phase,breath:walk||flying?0:Math.sin(phase),tt:phase/2}};
    };
    const sample=keyframe(frame);
    // 眨眼只切换眼睑。闭眼帧也按同一相位插值，否则翼尖、四肢会跳回上个关键姿势。
    if(!sleep&&pos>frame){
      sample.weight=pos-frame;
      sample.next=keyframe((frame+1)%4);
    }
    return sample;
  }
  const buildModel=(t,sp,P,f)=> {
    // 直立伙伴睡觉时也会趴回四肢；鸟和圆身伙伴收低身体，脚仍然贴地。
    const plan=sp.plan||'quad',fn=plan==='quad'?sculpt:plan==='round'?round:plan==='bird'?bird:plan==='upright'?(f.sleep?sculpt:upright):plan==='octo'?octo:blob;
    fn(t,sp,P,f);
    const vertices=t.ids.keys(); // 同位置的双面顶点也只能变换一次。
    if(f.sleep&&(plan==='round'||plan==='bird')){const k=plan==='bird'?(sp===SP.penguin?.64:.843):.72;for(const q of vertices)q[2]*=k;for(let i=0;i<t.N.length;i++)t.N[i]=nrm([t.N[i][0],t.N[i][1],t.N[i][2]/k]);}
    let floor=0;for(const q of t.ids.keys())floor=Math.min(floor,q[2]);if(floor<0)for(const q of t.ids.keys())q[2]-=floor;
  };
  function appearance(p,sp) {
    const P=Object.assign({base:'#c49a76',dark:'#6d5144',light:'#eee0cd'},p.pal);
    if(sp===SP.rabbit&&p.d.lop)P.lop=true;
    // 以品种确定骨点，改肤色不应改变轮廓。无存档的野生居民也带有同一字段。
    P.breed=p.d.shiny?'shiny':p.d.coat;
    const kind=p.d.species+'|'+(sp.plan||'quad')+(P.lop?'|lop':'')+'|'+(P.breed||'');
    return {P,kind,prefix:kind+'|'+JSON.stringify(P)+'|'};
  }
  function compile(sp,P,f,zmax,reference) {
    const t=T();buildModel(t,sp,P,f);
    // 所有动作沿用站立时的尺寸，躺下不会被放大，走路不会一高一矮。
    if(!zmax){
      const standing=!f.sit&&!f.sleep&&!f.flying&&(t.rig||!f.walk&&!f.phase)&&
        (sp!==SP.lion||P.mane)&&(sp.horns!=='antler'||P.antler);
      if(!standing&&reference?.neutral)zmax=reference.neutral;
      else{
        const neutral=standing?t:T();
        if(!standing)buildModel(neutral,sp,Object.assign({},P,{antler:'#ecdcb8',humps:2,mane:'#a8582a'}),{phase:0,tt:0});
        zmax=.3;for(const q of neutral.P)zmax=Math.max(zmax,q[2]);
        if(!standing&&reference)reference.neutral=zmax;
      }
    }
    // 缓存压成连续数组，避免每个动作帧保留成千上万个小数组。
    const packed={P:new Float32Array(t.P.length*3),N:new Float32Array(t.N.length*3),C:new Float32Array(t.C.length*3),M:new Uint8Array(t.M),I:t.P.length<=65536?new Uint16Array(t.I):new Uint32Array(t.I)};
    for(let i=0;i<t.P.length;i++){packed.P.set(t.P[i],i*3);packed.N.set(t.N[i],i*3);packed.C.set(t.C[i],i*3);}
    const result={t:packed,zmax,rig:t.rig?packRig(t):null};
    return result;
  }
  function tpl(p,sp,po,look) {
    if(sp.aqua)return null;
    const {P,kind,prefix}=look||appearance(p,sp),key=prefix+po.key;
    const hit=cache.get(key);if(hit){cache.delete(key);cache.set(key,hit);return hit;}
    const zmax=heights.get(kind);
    let result=prepared.get(key);
    if(result){
      prepared.delete(key);
      // 物种判断用的是本线程的对象身份。站高仍由真正上屏的首帧确定。
      if(result.rig)result.rig.sp=sp;
      if(zmax&&result.zmax!==zmax){result.zmax=zmax;result.soles=null;}
    }else result=compile(sp,P,po.f,zmax);
    if(!zmax)heights.set(kind,result.zmax);
    if(cache.size>=96)cache.delete(cache.keys().next().value);
    cache.set(key,result);return result;
  }
  // 野外坡面和岛上实际三角面共用一条对角线。只在首次遇到低位顶点时取所在格的高度，
  // 同一帧的四脚、足尖、尾尖共用邻角，前掌承重时即使身子移动脚下的高度也不变。
  const terrainSamples=new Float64Array(144);
  function solesOf(model){
    const ids=[],weights=[],P=model.t.P;
    for(let j=0;j<P.length;j+=3){
      const low=P[j+2]/model.zmax;
      if(low>=.523)continue;
      ids.push(j);weights.push(1-ramp(low,.061,.523));
    }
    return {ids:new Uint32Array(ids),weights:new Float32Array(weights)};
  }
  function fitGround(model,p,u,v,z,height){
    if(!p.groundAt||p.airborne||p.held||p.inBed||!height)return;
    if(!model.soles)model.soles=solesOf(model);
    const {ids,weights}=model.soles,ox=Math.floor(u)-6,oy=Math.floor(v)-6;
    const temp=terrainSamples.fill(NaN),limit=height*.264;
    const sample=(x,y)=>{
      const i=(x-ox)+(y-oy)*12;
      if(x<ox||x>=ox+12||y<oy||y>=oy+12)return p.groundAt(x,y);
      if(!Number.isFinite(temp[i]))temp[i]=p.groundAt(x,y);
      return temp[i];
    };
    let X=NaN,Y=NaN,lo,hi,right,back;
    for(let i=0;i<ids.length;i++){
      const j=ids[i],x=posedP[j],y=posedP[j+1],fx=Math.floor(x),fy=Math.floor(y);
      if(X!==fx||Y!==fy){
        X=fx;Y=fy;
        lo=sample(X,Y);hi=sample(X+1,Y+1);right=sample(X+1,Y);back=sample(X,Y+1);
      }
      const a=x-X,b=y-Y,A=a>b?right-lo:hi-back,B=a>b?hi-right:back-lo;
      const offset=lo+A*a+B*b-z;
      if(!Number.isFinite(offset))continue;
      const w=weights[i];
      posedP[j+2]+=Math.max(-limit,Math.min(limit,offset))*w;
      const nz=posedN[j+2],nx=posedN[j]-A*nz*w/ZK,ny=posedN[j+1]-B*nz*w/ZK;
      const len=1/Math.sqrt(nx*nx+ny*ny+nz*nz);
      posedN[j]=nx*len;posedN[j+1]=ny*len;posedN[j+2]=nz*len;
    }
  }
  // 只预造静态模板。走过的距离、眨眼、转身、插值和当前地形始终取渲染时的实值。
  const aquaKey=(id,coat='',rest)=>'water|'+id+'|'+coat+'|'+Number(!!rest);
  const aquaRest=p=>/sleep|nap|lie/.test(p.anim)||!!p.sleeping;
  if(inWorker){
    self.onmessage=({data:{actors,jobs,assets,announce}})=>{
      if(announce)self.postMessage({started:true},[]);
      for(const asset of assets)PP.ATELIER.register(asset);
      for(let index=0;index<jobs.length;index++){
        const {actor,f}=jobs[index],a=actors[actor],sp=spec(a.species,a.human);
        const model=sp.aqua?PP.AQUA.tpl(sp.aqua,1,a.coat,f.sleep,true):compile(sp,a.P,f,a.zmax,a);
        if(a.ground&&!sp.aqua)model.soles=solesOf(model);
        // 传递原始浮点数、共边索引、眼睑和各段骨骼。结构化克隆只复制少量元数据。
        const buffers=new Set();
        const collect=o=>{
          if(ArrayBuffer.isView(o))buffers.add(o.buffer);
          else if(o&&typeof o==='object')for(const v of Object.values(o))collect(v);
        };
        collect(model);
        self.postMessage({index,model},[...buffers]);
      }
    };
    return;
  }
  let pending=null,unavailable=false;
  function releaseWarm(){
    pending?.finish(false);
    unavailable=false;
    prepared.clear();cache.clear();PP.AQUA?.releaseAvatars?.();
    posedP=new Float32Array(0);posedN=new Float32Array(0);
  }
  function launch(stamp,actors,jobs,onStart){
    let thread,url,timer,index=0,resolve;
    const task={stamp,promise:new Promise(r=>{resolve=r;}),finish(ok){
      if(task!==pending)return;
      pending=null;
      if(thread){thread.onmessage=thread.onerror=thread.onmessageerror=null;thread.terminate();}
      if(url)URL.revokeObjectURL(url);
      if(timer)clearTimeout(timer);
      resolve(ok);
    }};
    pending=task;
    const fail=event=>{
      event?.preventDefault?.();
      if(pending!==task)return;
      unavailable=true;
      task.finish(false);
    };
    try{
      // 与门后地形相同，file: 只用本程序固定模块构建 Blob。外观和姿势只走消息通道。
      const needed=[...new Set(jobs.map(j=>actors[j.actor]))];
      const names=new Set(needed.filter(a=>!a.P?.lop).map(a=>'fauna_'+a.species));
      const assets=PP.ATELIER?.collect('fauna').filter(x=>names.has(x.name))||[];
      const source=["'use strict';const window=self,PP=self.PP={g3:{MAT:"+JSON.stringify(PP.g3.MAT)+"}};"];
      if(assets.length)source.push('('+PP.geometryModules.atelier.toString()+')();');
      if(needed.some(a=>a.aqua))source.push('('+PP.geometryModules.aqua3d.toString()+')();');
      source.push('('+loadPets3dm.toString()+')(true);');
      url=URL.createObjectURL(new Blob(source,{type:'text/javascript'}));
      thread=new Worker(url,{name:'Desktopia fauna'});
      thread.onerror=thread.onmessageerror=fail;
      thread.onmessage=({data})=>{
        if(pending!==task)return;
        if(onStart&&data?.started===true){onStart(true);return;}
        const job=jobs[index],a=actors[job.actor],model=data?.model,mesh=model?.t||model;
        if(data?.index!==index||!mesh?.P?.length||!mesh.M?.length||
          mesh.N?.length!==mesh.P.length||mesh.C?.length!==mesh.P.length)return fail();
        if(a.aqua){
          if(!mesh.src?.length||mesh.index?.length!==mesh.n)return fail();
        }else if(mesh.I?.length!==mesh.M.length*3||!(model.zmax>0))return fail();
        // 如果首次绘制赶在预热前，同步结果已经在用，不能用迟到的消息顶替它。
        if(!available(job,a))prepared.set(job.key,model);
        if(++index===jobs.length)task.finish(true);
      };
      timer=setTimeout(()=>fail(),15000);
      thread.postMessage({actors,jobs:jobs.map(({actor,f})=>({actor,f})),assets,announce:!!onStart});
    }catch(e){fail();}
    return task.promise;
  }
  function available(job,a){
    return prepared.has(job.key)||(a.aqua?PP.AQUA.avatar(a.aqua,a.coat,job.f.sleep):cache.has(job.key));
  }
  // 从浮岛存档启动时，主线程第一次建岛可能持续一秒以上。先让 Worker 接到消息，
  // 随即并行建岛。若没有线程、建模失败或接单过慢，仍按正常流程进入首帧。
  async function startWarm(p,id){
    let signal;
    const accepted=new Promise(resolve=>{signal=resolve;});
    const timer=setTimeout(()=>signal(false),80);
    try{return await Promise.race([warm(p,id,signal),accepted]);}
    finally{clearTimeout(timer);}
  }
  function warm(p,id,onStart){
    const settings=PP.G?.save?.settings;
    const starting=settings?.mode==='mini'&&settings.isle&&!settings.taskbar;
    if(unavailable||PP.noWarm||!window.Worker||!window.Blob||!window.URL?.createObjectURL||(!PP.G?.isle&&!starting)){
      pending?.finish(false);prepared.clear();return Promise.resolve(false);
    }
    const actors=[],poses=[];
    function include(p,resident=false){
      const species=p?.d?.species;
      if(!Object.hasOwn(SP,species))return;
      const human=!!PP.SPR?.HUMAN?.has(species),sp=spec(species,human),actor=actors.length;
      if(sp.aqua){
        const coat=p.d.shiny?'shiny':p.d.coat;
        actors.push({species,aqua:sp.aqua,coat});
        poses.push({actor,sp,prefix:aquaKey(sp.aqua,coat,false),po:{f:{sleep:aquaRest(p)}}});
      }else{
        const {P,kind,prefix}=appearance(p,sp);
        actors.push({species,human,P,zmax:heights.get(kind),ground:resident||!!p.groundAt});
        poses.push({actor,sp,prefix,resident,po:poseOf(p,sp)});
      }
    }
    if(settings?.pet3d!==false)include(p);
    // 旅行抵达的第一帧就会检查反向门。准备回城时，眼前居民还没有画过，不能先清掉。
    if(!id&&PP.G?.isle)id=PP.isle?.dest?.()||null;
    if(id&&PP.DEST?.LIST?.includes(id)){
      // 牧场的第三只小鸡与牛、绵羊同帧入镜，其余路线只预取两位常住动物。
      for(const {species,coat} of PP.DEST.wildPositions(id).slice(0,id==='pasture'?3:2)){
        const palette=PP.SPR?.PAL?.[species],pal=palette?.[coat]||(palette&&Object.values(palette)[0]);
        include({d:{species,coat},pal},true);
      }
    }
    const stamp=JSON.stringify([id,...poses.map(({prefix,po})=>[prefix,po.f.sleep,po.f.sit,po.f.flying])]);
    if(pending?.stamp===stamp)return pending.promise;
    pending?.finish(false);
    // 先交付每只的当前姿势，再补齐待机与移动的循环，野外行走时不会闭眼。
    const wanted=new Map();
    function offer({actor,prefix},po){
      const a=actors[actor],key=a.aqua?aquaKey(a.aqua,a.coat,po.f.sleep):prefix+po.key;
      if(!wanted.has(key))wanted.set(key,{key,actor,f:po.f});
    }
    for(const slot of poses){
      offer(slot,slot.po);
      if(slot.po.next)offer(slot,slot.po.next);
    }
    function cycle(slot,anim,blinking=0){
      const count=sculpted.has(slot.sp)?1:4;
      for(let i=0;i<count;i++)offer(slot,poseOf({anim,blinking},slot.sp,i));
    }
    for(const slot of poses){
      const {sp,po}=slot;
      if(sp.aqua){if(po.f.sleep)offer(slot,{f:{sleep:false}});continue;}
      if(po.f.sit||po.f.flying)cycle(slot,po.f.sit?'sit':'fly');
      cycle(slot,'idle');
    }
    for(const slot of poses)if(!slot.sp.aqua&&!sculpted.has(slot.sp))cycle(slot,'walk');
    for(const slot of poses){
      const {sp,resident,po}=slot;
      if(sp.aqua)continue;
      cycle(slot,'idle',.06);
      if(resident)continue;
      if(sculpted.has(sp))cycle(slot,'idle',.11);
      else cycle(slot,'walk',.06);
      if(po.f.sit||po.f.flying)cycle(slot,po.f.sit?'sit':'fly',.06);
      if(po.f.sit&&sculpted.has(sp))cycle(slot,'sit',.11);
      if(po.f.sleep&&!sculpted.has(sp)){
        cycle(slot,'sleep');
        cycle(slot,'sleep',.06);
      }
    }
    // 未上屏的候选只属于本次选择，切换时删掉。已上屏的仍走原来的 96 项 LRU。
    for(const key of prepared.keys())if(!wanted.has(key))prepared.delete(key);
    const jobs=[...wanted.values()].filter(job=>!available(job,actors[job.actor]));
    return jobs.length?launch(stamp,actors,jobs,onStart):Promise.resolve(actors.length>0);
  }
  /* 放进当帧的网格：脚在 (u,v,z)，面朝 yaw；height 是它在场景里有多高（竖直格数） */
  const ZK = 2.83 / 1.155;
  function put(m, p, u, v, z, yaw, height) {
    const sp = spec(p.d.species);
    if(sp.aqua){
      if(!PP.AQUA)return;
      const id=sp.aqua,coat=p.d.shiny?'shiny':p.d.coat;
      const size=height*({frog:.35,crab:.31,turtle:.27,shark:.285,gardeneel:.34}[id]||.22);
      const walking=/walk|run/.test(p.anim),rest=aquaRest(p);
      const key=aquaKey(id,coat,rest),ready=prepared.get(key);
      if(ready){prepared.delete(key);PP.AQUA.avatar(id,coat,rest,ready);}
      const phase=(p.t||0)*(walking?7:rest?1:3);
      const lift=id==='shark'?((coat==='whale'?.316:.26)+.018*Math.sin(phase)):id==='frog'&&walking?.125*Math.max(0,Math.sin(phase)):0;
      PP.AQUA.put(m,id,u,v,z+lift*size*2.45,yaw,size,{lod:1,coat,avatar:true,grounded:true,phase,walking,rest,
        wag:id==='shark' ? (rest ? .023 : .085) : 0});
      return;
    }
    const po=poseOf(p,sp),look=appearance(p,sp),T0=tpl(p,sp,po,look);
    const s = (height / ZK) / T0.zmax, cy = Math.cos(yaw), sy = Math.sin(yaw), pk = 32 * (m.pick || 0), t = T0.t;
    if(posedP.length<t.P.length){posedP=new Float32Array(t.P.length);posedN=new Float32Array(t.P.length);}
    if(T0.rig)poseMesh(T0,po.f,p,s);
    const blend=po.next&&!T0.rig?tpl(p,sp,po.next,look).t:null;
    if(blend&&blend.P.length===t.P.length){
      const h=po.weight;
      for(let j=0;j<t.P.length;j+=3){
        const x=t.N[j]+(blend.N[j]-t.N[j])*h;
        const y=t.N[j+1]+(blend.N[j+1]-t.N[j+1])*h;
        const z=t.N[j+2]+(blend.N[j+2]-t.N[j+2])*h;
        const len=Math.sqrt(x*x+y*y+z*z);
        if(len<1e-7){posedN[j]=t.N[j];posedN[j+1]=t.N[j+1];posedN[j+2]=t.N[j+2];}
        else{posedN[j]=x/len;posedN[j+1]=y/len;posedN[j+2]=z/len;}
        posedP[j]=t.P[j]+(blend.P[j]-t.P[j])*h;
        posedP[j+1]=t.P[j+1]+(blend.P[j+1]-t.P[j+1])*h;
        posedP[j+2]=t.P[j+2]+(blend.P[j+2]-t.P[j+2])*h;
      }
    }
    const posed=T0.rig||blend&&blend.P.length===t.P.length;
    const q=posed?posedP:t.P,nn=posed?posedN:t.N,c=t.C,idx=t.I,base=m.m.length;
    // 先旋转唯一顶点。共享边的相邻三角形只复制最终坐标，不重复做世界变换。
    for(let j=0;j<t.P.length;j+=3){
      const x=q[j],y=q[j+1],nx=nn[j],ny=nn[j+1];
      posedP[j]=u+(x*cy-y*sy)*s;posedP[j+1]=v+(x*sy+y*cy)*s;posedP[j+2]=z+q[j+2]*s*ZK;
      posedN[j]=nx*cy-ny*sy;posedN[j+1]=nx*sy+ny*cy;posedN[j+2]=nn[j+2];
    }
    fitGround(T0,p,u,v,z,height);
    if(!m.capturePet?.(t,posedP,posedN,pk)){
      // 一次预留输出空间，避免五个属性数组各自发生多次扩容和复制。
      m.p.length=m.n.length=m.c.length=(base+idx.length)*3;
      m.m.length=m.w.length=base+idx.length;
      for (let i = 0; i < idx.length; i++) {
        const j=idx[i]*3,k=(base+i)*3;
        m.p[k]=posedP[j]; m.p[k+1]=posedP[j+1]; m.p[k+2]=posedP[j+2];
        m.n[k]=posedN[j]; m.n[k+1]=posedN[j+1]; m.n[k+2]=posedN[j+2];
        m.c[k]=c[j]; m.c[k+1]=c[j+1]; m.c[k+2]=c[j+2]; m.m[base+i]=t.M[(i/3)|0]+pk; m.w[base+i]=-1;
      }
    }
    // 只登记真正画出的落地角色。床铺和跳跃不能把接触阴影投到下层地板。
    if(!p.held&&!p.airborne&&!p.inBed&&!p.isleSpot&&!(p._sleepAt&&po.f.sleep)&&
      !/jump|fall|fly|glide|held/.test(p.anim||'')){
      (m.feet||(m.feet=[])).push([u,v,z,height,yaw,sp.plan==='quad'?1:0]);
    }
  }
  // 只供主岛按统一体高放置伙伴时使用。长背、低肩或宽鳍的伙伴需要给转身和近景留空间。
  // 主岛按 6.24 高绘制四足时，收窄过大的前探量至 2.1～2.7 格，海獭的头尾总长降至约 5 格。
  const homeSizes = new Map(Object.entries({
    otter:.66,seal:.68,hippo:.82,capybara:.77,pig:.79,
    polarbear:.76,brownbear:.96,tiger:.92,snowleopard:.94,cow:.96,yak:.93,albatross:.96
  }));
  function homeScale(species){return homeSizes.get(species)||1;}
  PP.PET3DM = { put, SP, homeScale, warm, startWarm, releaseWarm, has: (sp) => !!SP[sp] };
})();
