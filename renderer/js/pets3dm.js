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
  // 非骨骼四足兽保留足垫底圈，用于斜坡与接触阴影。
  function bindRing(t,key,row,step=1){
    const positions=[];
    for(let j=0;j<row.length;j+=step)positions.push(row[j]);
    (t.binds||={})[key]=positions;
  }
  const limbKey=(side,rear=false)=>(rear?'hind':'fore')+(side>0?1:0);
  function footRings(t,key,i,n,row){
    if(i===0)bindRing(t,key+'Pad',row,2);
  }
  function bindIndices(t){
    if(!t.binds)return;
    const marks={};
    for(const key in t.binds){
      const ids=t.binds[key].map(p=>t.ids.get(p.p||p)).filter(j=>j!=null);
      if(ids.length)marks[key]=ids.map(i=>i*3);
    }
    return marks;
  }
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
    return rings;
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
        if(fleece&&ink.pelt){
          // 短毛随背线梳理。只沿毛向加样，不为腹面和每条三角形对角线增加顶点。
          const A=a.uv,B=b.uv;
          if(depth||A[0]===B[0]||Math.abs(A[1]-B[1])+.81*Math.abs(A[2]-B[2])>.061)return;
          if(Math.abs(A[0]+B[0])>1.781||A[2]+B[2]<-1.265)return;
          if(ink.pelt===1&&Math.abs(A[1]+B[1])<.669)return;
        }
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
        const count=t.P.length,ids=[],touched=new Uint8Array(count),areas=new Float64Array(count*3);
        for(const v of fleece){
          const i=t.ids.get(v.p);if(i==null)continue;
          ink.fleece(v);ids.push(i);touched[i]=1;
        }
        for(let i=start;i<t.I.length;i+=3){
          const ia=t.I[i],ib=t.I[i+1],ic=t.I[i+2];
          if(!touched[ia]&&!touched[ib]&&!touched[ic])continue;
          const a=t.P[ia],b=t.P[ib],c=t.P[ic];
          const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2];
          const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u;
          for(let k=i;k<i+3;k++){
            const j=t.I[k]*3;
            areas[j]+=nx;areas[j+1]+=ny;areas[j+2]+=nz;
          }
        }
        for(const index of ids){
          const j=index*3,sum=[areas[j],areas[j+1],areas[j+2]];
          t.N[index]=nrm(mix(nrm(sum),t.N[index],.197));
        }
      }
    }
    return {point,ring,face,triangle,link,bake};
  }
  // 横截面为 [高、前后中心、前后半径、左右半径]，允许逐圈塑形。
  function loft(t,rows,paint,n=24,shape,mark){
    const g=skin(t);let row,first;
    for(const [i,[z,x,r,w]] of rows.entries()){
      row=g.ring(n,a=>{
        const c=Math.cos(a),s=Math.sin(a),p=[x+r*c,w*s,z];
        if(shape)shape(p,c,s,i,a);
        return g.point(p,paint(p,c,s,i,a));
      },row);
      if(i===0)first=row;
      if(mark)mark(i,row,rows.length);
    }
    // 收束到极点，避免平滑把头顶和脚底的末圈扩大成开口。
    for(const [edge,sign] of [[first,-1],[row,1]]){
      const center=[0,0,0];
      for(const v of edge)for(let k=0;k<3;k++)center[k]+=v.p[k]/edge.length;
      const v=g.point(center,edge[0].c,null,0);
      if(mark&&sign<0)mark(-1,[v],rows.length);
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
    [SP.cat,        [.513,.218,.214,.292,.104,.277,.211,.214,.101,.083,.078]],
    [SP.dog,        [.551,.258,.258,.334,.106,.322,.193,.234,.12,.106,.102]],
    [SP.fox,        [.567,.19,.21,.411,.152,.269,.134,.242,.194,.062,.103]],
    [SP.arcticfox,  [.456,.266,.256,.216,.093,.238,.235,.218,.052,.097,.051]],
    [SP.fennec,     [.419,.171,.187,.278,.128,.239,.192,.154,.146,.059,.086]],
    [SP.rabbit,     [.375,.264,.254,.149,.093,.238,.332,.033,-.032,.087,.046]],
    [SP.arctichare, [.489,.214,.229,.249,.145,.265,.351,.083,.115,.083,.095]],
    [SP.pig,        [.534,.321,.293,.218,.052,.143,.142,.112,-.043,.082,.052]],
    [SP.capybara,   [.584,.281,.281,.276,.107,.191,.232,.126,-.033,.081,.057]],
    [SP.otter,      [.542,.227,.195,.151,.081,.169,.088,.119,.039,.071,.038]],
    [SP.dragon,     [.482,.267,.284,.278,.134,.382,.235,.223,.087,.104,.108]],
    [SP.lion,       [.627,.268,.302,.412,.168,.321,.106,.327,.184,.117,.111]],
    [SP.tiger,      [.731,.297,.306,.428,.138,.196,.216,.263,.159,.118,.099]],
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
    [SP.pig,        [[.059,.083,.104,.119,.126,.111,.081],[-.016,-.156,-.233,-.226,-.157,-.068,.067]]],
    [SP.capybara,   [[.11,.205,.219,.172,.147,.13,.183],[.041,-.063,-.141,-.088,-.017,.015,.056]]],
    [SP.otter,      [[-.09,.023,.063,.106,.059,.026,.117],[.094,.081,-.045,-.077,-.03,.023,.044]]],
    [SP.dragon,     [[.069,.146,.074,.012,.089,.182,.168],[.067,.169,.134,-.074,-.137,-.098,-.046]]],
    [SP.lion,       [[.113,.131,-.03,-.08,.103,.217,.311],[.064,.237,.191,.061,-.124,-.012,.06]]],
    [SP.tiger,      [[.049,.116,.104,.033,.117,.274,.261],[.079,.154,.131,-.107,-.194,-.154,.046]]],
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
      siam?1.019:cat?1.136:dog?1.084:tiger?.955:large?1.019:cow?jersey?.926:ox?1.001:.968:sp.shag?.948:
      sp.stripes?.91:sp.hump?.976:deer?P.antler?.956:1.064:gazelle?.936:bear?.901:sp.disc?.992:
      sp===SP.hippo?pygmy?.786:.924:sp===SP.capybara?.934:hare?1.036:1.018);
    const nk=(sp.neck||0)*(deer?(P.antler?.398:.348):gazelle?tibet?.442:.552:sp===SP.alpaca?.364:sp.hump?.469:.527);
    // 长颈食草兽伏卧时颈柱向前斜伸，保留颏部到地面的距离。牛的下颌低于口鼻。
    const reachRest=sp.hump?.715:sp===SP.alpaca?.552:deer||gazelle?.682:.529;
    const hx=L*(kneeling?.909:sit&&bear?.911:sit?.679:rest?.896:.84)+reach*(sit?.812:1)+nk*(rest?reachRest:.15);
    const chin=sp.stripes?1.428:sp.shag||cow?1.106:large?1.078:dog?.988:.949;
    const hz=rest?R*chin+.046+nk*(sp===SP.alpaca?.49:sp.hump?.347:sp.stripes?.219:.226):
      bz+(kneeling?rise+.052:sit?.344:rise)+nk;
    const head={kind:'head',w:1};
    t.rig={tags:new Map(),stations:new Map(),head,hx,hz,L,bh,bz,leg,sp,sit,rest};
    const base=hex(P.base),dark=hex(P.dark),light=hex(P.light),pat=P.pattern||sp.pattern;
    const g=skin(t);
    const a={t,g,sp,P,cat,dog,fox,white,desert,lion,tiger,snow,large,canine,feline,bear,otter,hare,
      rest,sit,L,bw,bh,bz,leg,palm,hock,R,hx,hz,head,base,dark,light,pat,f,hoof,ungulate,deer,gazelle,
      cow,jersey,ox,tibet,siam,pygmy};
    const center=x=>bz+(kneeling?.023*x:sit?.145*x:hare?.019*bell((x+.376)/.69):snow?-.046*x:
      tiger&&!rest?.008*bell((x+.587)/.294)-.004*bell((x+.079)/.331):
      sp===SP.polarbear?-.055*x:otter?.022*Math.sin(x*4):.012*Math.cos(x*4));
    const body=[],holes=[];
    const brushCoat=!!(white||bear||hare||dog||fox||desert||otter||lion||sp.blunt||sp.disc||sp===SP.dragon);
    const paintDetail=brushCoat||tiger||snow||sp.stripes||sp.hump||P.patch||P.spots||pat==='spots'||pat==='dutch'||pat==='mackerel'||gazelle||sp.wool||sp.shag;
    const wool=sp.wool&&hex(P.wool||P.base),woolShade=sp.wool&&hex(P.woolShade||P.dark);
    // 从各自的一侧手绘到肩胛。负值在毛斑内，描边保留稍暖的底绒。
    const patches=cow&&P.patch?[
      [[-.695,.431,.274,.598,.491],[-.539,.106,.197,.432,-.372],[.057,.314,.254,.498,.38],[.282,.563,.291,.316,-.18],[.356,-.211,.186,.316,.143],[.751,.522,.229,.658,-.022]],
      [[-.732,.388,.213,.521,-.212],[-.314,.149,.221,.559,-.241],[-.221,.609,.269,.512,.071],[.289,.127,.176,.619,.258],[.559,.648,.294,.411,.117],[.777,-.091,.093,.218,.671]]
    ]:null;
    const stripeKeys=tiger?[
      [-.819,.042,-.171,-.111,.047],[-.621,.057,-.682,-.167,.041],[-.487,.031,.016,-.136,.036],
      [-.317,.056,-.605,-.099,.017],[-.117,.045,.183,-.089,.074],[.028,.048,-.439,.029,-.031],
      [.237,.045,-.586,.213,-.073],[.419,.031,.219,.109,-.038],[.633,.057,.163,.056,-.071],[.774,.033,.492,.104,-.036]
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
        // 驼峰迎光处有蓬松深色护毛。浅腹缘向肋下翻，不在前腿上方切一条白线。
        const twin=P.humps===2,ridge=bell((x+.194)/.649)*ramp(z,.347,.929);
        const slope=.117*Math.sin(8.63*x+3*z)+.031*Math.cos(31*x-7*z);
        const grain=.547+.263*Math.sin(x*32+z*3)+.19*Math.cos(x*17+z*11);
        const mat=mix(dark,hex(P.nose||P.dark),twin?.376:.234);
        const rib=bell((z+.27+.153*x-.024*grain)/.368)*ramp(Math.abs(y),.479,.936);
        const shoulder=bell((x-.552+.087*z)/.272)*bell((z-.027)/.603);
        const saddle=.117*bell((x+.644-.12*z)/.175)+.122*shoulder*(.516+grain);
        const coat=mix(base,mat,sat((.427+.292*grain)*ridge+.173*grain*ramp(z,.066,.778)+saddle));
        return mix(coat,light,sat((twin?.226:.318)*rib+ramp(-z+slope*.33,.423,.979)*(twin?.374:.517)));
      }
      if(gazelle){
        const band=bell((z+.281-.079*Math.sin(3*x))/.131);
        const back=ramp(-x+.076*z,.664,.819)*ramp(-z,-.28,.291);
        return mix(mix(base,light,Math.max(back,ramp(-z,.318,.417))),dark,band*(tibet?.138:.966));
      }
      if(tiger){
        // 尾根是一圈很小的截面，不能把整条背纹压到这一圈。短绒在臀部沿弧线展开，
        // 肩胛到胁侧的长纹顺毛收尖，在近处保留柔和的栗色底绒。
        const rump=ramp(x,-.997,-.791),depth=.211+.789*rump;
        z=z*depth+.164*(1-rump);y*=depth;
        let ink=ramp(z,.923,.998)*(.48+.11*bell((x+.09)/.473));
        for(const [u,w,v,hook,flow] of stripeKeys){
          if(z<v||Math.abs(u-x)>.311)continue;
          const k=sat((z-v)/(1-v)),curl=(1-k)*(1-k);
          const d=x-u-hook*curl-flow*Math.sin(k*4.918)*(.991-k*.711)-.021*Math.sin(6.173*z+u*16.9+y*2.818);
          const radius=w*Math.sqrt(k)*(.941+.303*Math.sin(k*6.24+2.83*u));
          const fork=(u===-.317||u===.237||u===.028)?ramp(Math.abs(d+.159*(k-.429)),radius*.587+.022,.006)*ramp(k,.359,.658):0;
          const fringe=.021+.009*(1-k)+.006*(1-rump);
          ink=Math.max(ink,ramp(Math.abs(d)-radius,fringe,-fringe*.789)*ramp(k,.016,.231),fork*.94);
        }
        // 腋后的短勾从白腹向上收笔，背纹沿胁腹顺毛落下，留暖毛间隔。
        const reverse=bell((x-.243+.117*z-.041*y)/.048);
        ink=Math.max(ink,.834*reverse*ramp(z,-.731,-.437)*ramp(z,.116,-.257));
        const pale=ramp(-z+.066*Math.sin(10*x+1.1*y)+.122*bell((x-.416)/.21),.19,.71);
        coat=mix(mix(base,light,pale),dark,ink*(P.breed==='white'?.834:.97));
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
    if(brushCoat)bodyColor.pelt=otter||sp.blunt||sp.disc||sp===SP.dragon?1:2;
    if(brushCoat)bodyColor.fleece=v=>{
      // 同一块皮内零缝起伏，顺着肩胛与膝窝梳出长短毛。毛向和亮色均锁定模型，
      // 转身时不在屏幕上游动；不按刷新频率生成噪声或毛发几何。
      const [x,y,z]=v.uv,root=ramp(x,-.986,-.711)*ramp(x,.903,.479);
      const flank=ramp(Math.abs(y),.091,.772),lightSide=ramp(z,-.659,.384);
      const shoulder=bell((x-.387+.281*z)/.334),haunch=bell((x+.624-.126*z)/.373);
      const flow=x*16.4-z*(7.03+2.623*x)+Math.cos(4.82*x+3.16*z)+.437*y;
      const stroke=.654*Math.sin(flow)+.346*Math.cos(1.736*flow+2*y);
      const fine=.51+.229*Math.sin(38*x-6*z+y*4.21)+.257*Math.cos(27*x+8*z+3*y);
      const pile=white||bear||hare?1:dog||fox||desert?.671:otter||sp.blunt?.317:.472;
      const guard=bell((z-.143+Math.sin(4*x)*.156)/.301)*flank;
      const arc=flank*(.149*shoulder+.111*haunch-.053*guard);
      // 后颈的细环只留顺毛光色，细毛起伏须小于相邻经线间距。幼猪短毛紧贴、兔背柔软。
      const short=sp.disc||sp.blunt,baseDepth=short?.31:hare?.477:1;
      const ease=1-(short?.67:hare?.818:bear?.568:.239)*ramp(x,-.188,.212)*ramp(z,-.48,.387);
      const h=baseDepth*ease*root*bh*(arc+.058*pile*(.749*stroke+.561*lightSide*fine))*ramp(z,-.918,-.246);
      for(let j=0;j<3;j++)v.p[j]+=h*v.n[j];
      const shade=ramp(-stroke,.04,.967),glint=ramp(stroke,-.089,.789);
      const nap=root*(.36+.64*flank)*(.316+.684*lightSide);
      const deep=mix(v.c,dark,nap*(.213*shade+.049*fine)*pile+.123*guard*root);
      t.C[t.ids.get(v.p)]=mix(deep,light,nap*glint*(.124+.114*fine)*pile);
    };
    if(sp.shag)bodyColor.fleece=v=>{
      const [x,y,z]=v.uv,k=ramp(x,-.981,-.67)*ramp(x,.919,.66);
      const wave=.5+.286*Math.sin(34*x-8*z+1.48*y+.934*Math.sin(5*z))+ .214*Math.sin(19*x-8*z+7*y);
      const felt=bell((z+.10)/.766);
      const amp=k*(.053*(wave-.499)*felt+.036*ramp(z,.216,-.771))*ramp(v.p[2],.006,.081);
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
      const amount=(best-.271)*k*(sp===SP.alpaca?.042:.056)*ramp(v.p[2],.006,.081);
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
          const single=1.149*bell((x+.213)/(x<-.213?.387:.418));
          hill+=z**(P.humps===2?3.73:3.44)*(P.humps===2?twin:single)*(1+.013*Math.cos(28*x+1.617*y));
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
        if(tiger&&(rest||sit)){
          // 放松时腹下和坐骨的软组织承重，趾垫仍落在原本的支撑点上。
          const weight=rest?.073*bell(x/.563):.074*bell((x+.644)/.284);
          p[2]=Math.max(.013,hh-weight*sat(-z)**1.7);
        }
        if(sp.wool||sp.shag){
          const nap=sp.shag?.021*bell((x-.311)/.441):.036*(.601*Math.cos(angle*7+3*x)+.399*Math.sin(angle*3-11*x));
          p[1]*=1+nap;p[2]+=nap*bh*z;
        }
        if(sp.hump)p[1]*=1+(.034*sat(z)+.016)*Math.cos(26*x+2*z);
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
    // 肩胛处与髋骨处的大绺卷毛直接塑在躯干上。条纹和毛斑沿原网格连续，
    // 上下坡、转身和抬爪都不会露出硬边或独立色片。
    const mantle=white||bear||snow||hare,soft=canine||feline||hare||bear;
    if(soft&&!rest)for(const [i,x] of stations.entries()){
      if(i<3||i>25)continue;
      for(let j=0;j<24;j++){
        const v=body[i][j],p=v.p,z=Math.sin(j*TAU/24),y=Math.cos(j*TAU/24);
        const root=ramp(x,-.957,-.731)*ramp(x,.811,.454)*ramp(z,-.47,.108);
        const shoulder=bell((x-.383+.217*z)/.304),haunch=bell((x+.617-.173*z)/.344);
        const flow=x*18.94-z*(7.36+3.112*x)+Math.cos(4.513*x+3.16*z)+.317*y;
        const wave=.691*Math.sin(flow)+.309*Math.cos(1.436*flow+.423*y);
        const tufts=bell((z-.488+.163*Math.sin(5*x))/.413)*ramp(Math.abs(y),.143,.872);
        const amplitude=(hare?.076:mantle?.143:fox||dog?.109:large?.074:.062)*root;
        const relief=amplitude*(shoulder+.77*haunch+tufts*(.666+.824*wave));
        p[1]+=bw*relief*y;
        p[2]+=bh*relief*(.527*z-.379*tufts);
        p[0]-=bh*relief*.427;
        if(!large&&!tiger){
          const rootColor=mix(v.c,dark,root*(.067+.039*tufts)*ramp(-wave,-.341,.918));
          v.c=mix(rootColor,light,root*tufts*ramp(wave,-.329,.789)*(mantle?.251:.18));
        }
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
      const left={kind:'wing',side:-1},right={kind:'wing',side:1};
      for(let i=from;i<t.P.length;i++)t.rig.tags.set(t.P[i],t.P[i][1]<0?left:right);
      // 背鳍在每节脊椎上单独收尖，前缘向后弯、后缘带一点浅色。
      for(let i=4;i<=22;i+=3){
        const v=body[i][6],p=v.p,high=.079+.058*bell((i-16)/6.39);
        let row;
        for(const [k,w] of [[0,.611],[.174,.931],[.436,1],[.728,.674],[.87,.358],[.991,.063]]){
          row=g.ring(10,q=>{
            const x=Math.cos(q),y=Math.sin(q);
            const r=[p[0]+w*x*.061-k*k*.083,w*y*.029,p[2]-.037+k*high];
            const shade=mix(dark,light,ramp(k+.153*x,.178,.939)*.88);
            return g.point(r,shade,v.part,.312);
          },row);
        }
      }
    }
    g.bake(3,sp.wool||sp.hump||sp.shag?v=>{
      if(v.part?.kind!=='spine')return;
      const {p}=v,x=v.part.x,y=p[1]/bw,z=(p[2]-center(x))/bh;
      const angle=Math.atan2(z,y),fade=ramp(x,-.976,-.692)*ramp(x,.871,.514);
      const wave=.57*Math.sin(13*x+5*angle-1.41*z)+.43*Math.sin(16*x-4*angle+3*y);
      const value=fade*wave*(sp.hump?.024*ramp(z,.381,1.611):sp.wool?.043:.009)*ramp(p[2],.006,.096);
      p[1]*=1+value;p[2]+=value*bh*z;
    }:null,paintDetail?bodyColor:null);
    combPelt(a,body,tiger?bodyColor:null);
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
  // 在皮肤曲面的背线和肩线取相邻样点，梳出贴皮的护毛和背光的绒边。
  // 每绺从完整表皮下伸出，自带三次收尖的弧和棱面的明暗。只在建模板时求一次。
  function combPelt(a,body,stripe){
    if(!a.t.rig)return;
    const {t,sp,R,base,dark,light,cat,large,bear,canine,white,otter,hare,rest}=a;
    // 湿皮和粗硬鳞片另有明确的高光，别让猪、河马和龙长一身绒毛。
    if(sp.disc||sp===SP.hippo||sp===SP.dragon||sp.stripes||sp.quills)return;
    const silky=cat||canine||large||bear||hare||sp.shag||sp.hump;
    const fleece=sp.wool||sp.shag,long=white||sp===SP.yak||bear;
    const scale=(rest?.614:1)*(white||bear?.619:.869),dir=s=>s>0?0:12;
    let seed=1729+Math.round(R*1600);
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const shadeSkin=mix(base,dark,.417),glaze=hex('#ffe9bf');
    const sample=(i,j)=>{
      i=Math.max(0,Math.min(body.length-1.0001,i));
      j=(j+24)%24;
      const lo=Math.floor(i),k=Math.floor(j),b=(k+1)%24;
      const A=body[lo][k],B=body[lo][b],C=body[lo+1][k],D=body[lo+1][b];
      // 腿穴内部的网格点没有参与成面，不能以它们作为毛根。
      if([A,B,C,D].some(v=>Math.hypot(...v.n)<.98))return null;
      const at=key=>mix(mix(A[key],B[key],j-k),mix(C[key],D[key],j-k),i-lo);
      const c=stripe&&A.uv&&B.uv&&C.uv&&D.uv?stripe(...at('uv')):at('c');
      return {p:at('p'),n:nrm(at('n')),c,part:(i-lo<.5?A:C).part};
    };
    const point=(a,wide,side,offset,length,normal,colour)=>{
      const q=[0,1,2].map(i=>a.p[i]+a.n[i]*offset+wide[i]*side+normal[i]*length);
      t.rig.tags.set(q,a.part);
      return {q,n:nrm(mix(a.n,wide,side<0?-.212:.229)),c:colour};
    };
    const tri=(a,b,c)=>push(t,a.q,b.q,c.q,a.n,b.n,c.n,a.c,b.c,c.c,MAT().flat);
    // 护毛有方向和疏密。背线上顺着脊柱，肋侧沿肌肉下垂，腹下和关节留白。
    function rake(i,j,du,dv,rise,w,fleck){
      const A=sample(i,j),B=sample(i+du*.573,j+dv*.592),D=sample(i+du,j+dv);
      if(!A||!B||!D)return;
      const normal=nrm(sub(D.p,A.p)),wide=nrm(cross(B.n,normal));
      if(!A.part||!D.part||Math.abs(normal[0])+Math.abs(normal[1])+Math.abs(normal[2])<.02)return;
      // 底色取自当处皮毛，保留奶牛的斑纹和虎斑深浅。
      const tone=mix(B.c,A.c,stripe?.127:.46),cool=mix(tone,shadeSkin,(fleck<0?.239:.089)*(stripe?.487:1));
      const warm=mix(tone,mix(light,glaze,.267),Math.max(.038,fleck)*(stripe?.626:1));
      const p=point(A,wide,0,-rise*.698,0,normal,cool);
      const l=point(B,wide,-w,rise*.114,0,normal,mix(B.c,cool,.653));
      const r=point(B,wide,w,rise*.149,0,normal,mix(B.c,warm,.31));
      const mid=point(B,wide,w*.073,rise*.967,-w*.131,normal,warm);
      mid.n=nrm(mix(B.n,normal,-.158));
      const end=point(D,wide,w*(rand()-.543),rise*(.456+rand()*.779),w*(.29+rand()*.951),normal,mix(D.c,warm,stripe?.196:.781));
      // 逆光时最外层是一束收尖的护毛。翻到内侧的底盖会被法线翻转成黑片。
      tri(p,l,mid);tri(p,mid,r);tri(l,end,mid);tri(mid,end,r);
    }
    const tuftLength=white?1.31:long?.991:hare?.946:canine?.913:fleece?.93:cat?.73:otter?.331:stripe?.53:large?.647:.464;
    for(const s of [-1,1]){
      const k=dir(s);
      const n=silky?43:sp.wool?37:23;
      for(let m=0;m<n;m++){
        const i=3.72+(m%3===0?3.285:m%3===1?11.631:18.696)+(rand()-.5)*6.85;
        const j=-.889+rand()*5.346;
        const flow=.361+.559*(1-j/5)+.066*Math.cos(i*.761);
        const w=R*(.024+rand()*.059)*tuftLength;
        const rise=R*(.028+rand()*.053)*tuftLength*scale;
        const shade=rand()<.412?-.191:.095+.178*rand();
        rake(i,k+s*j,-(1+rand()*1.611)*tuftLength,-s*(flow+rand()*.74)*tuftLength,rise,w,shade);
        if(silky&&m%3===0)rake(i+.181,k+s*(j+.473),-1.914*tuftLength,-s*flow*tuftLength,rise*.739,w*.727,shade*.713);
      }
      if(sp.hump&&!rest){
        // 峰上绒毛从实际曲面穿出。沿坡下梳，侧看仍是一个或两个完整的峰。
        for(let j=0;j<25;j++){
          const x=5.141+j*.542+.337*rand(),h=Math.cos(j*2.07+.628*s);
          const neck=a.P.humps===2?1.27:1,depth=R*(.027+.016*h);
          rake(x,6+s*(.319+.633*rand()),-.443-.363*rand(),s*(.49+.452*rand()),depth*neck,.041*R,.098*h);
        }
      }
      if(silky&&!rest)for(let j=0;j<17;j++){
        const i=4.03+j*1.289+.389*rand();
        const weight=(.599+.371*Math.cos((i-6.33)*.39))*scale;
        rake(i,6+(j%2?-.69:.46)*s,-1.61*tuftLength,-.41*s,.06*R*tuftLength*weight,.061*R*tuftLength,.166);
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
    }
    return seams;
  }
  function mixScalar(a,b,w){return a+(b-a)*w;}
  // 反刍、卧息时膝与跗节贴在地上，蹄折回腹下。截面由水平逐渐转到竖直，
  // 同时保留肘尖、腕部圆弧、蹄冠和分趾。每个关节与正常站姿复用同一圈肩、髋开口。
  function foldedLeg(a,row,x0,y0,z0,foot,side,rear,paw){
    const {g,sp,P,base,light,dark}=a,sense=rear?-1:1;
    const wool=sp.wool&&hex(P.wool||P.base),body=wool||base;
    const lean=a.gazelle||a.deer,scale=lean?1.128:sp.shag?.899:sp.hump?1.101:1;
    const pad=sp.hump||sp===SP.alpaca;
    const h=Math.max(z0/foot,2.12);
    // 髋部留给粗壮的大腿，前腕略长。参数为前后位移、高度、半径、侧径、转角和外展量。
    const cuts=[
      [rear?-.044:.146,h,rear?1.693:1.409,1.079,0,0],
      [.146,h*.65+.496,rear?1.491:1.252,.968,.011,.123],
      [.538,h*.349+.741,rear?1.243:1.061,.873,.254,.219],
      [.823,1.136,1.012,.798,.546,.28],
      [.932,.878,.899,.749,.933,.354],
      [.911,.681,.738,.671,1.266,.414],
      [.672,.552,.596,.626,1.462,.463],
      [.192,.497,.513,.529,1.552,.481],
      [-.373,.461,.477,.493,1.59,.484],
      [-.927,.438,.446,.447,1.61,.463],
      [-1.245,.459,.49,.497,1.587,.457],
      [-1.446,.473,.478,.498,1.556,.447],
      [-1.683,.392,.384,.458,1.493,.44],
      [-1.805,.323,.301,.376,1.541,.44]
    ];
    const coat=sp.shag?mix(dark,base,.387):body;
    let end;
    for(const [idx,[dist,alt,r,w,angle,spread]] of cuts.entries()){
      const part={kind:'foot',side,rear,w:ramp(idx,-.12,5.7)};
      const ca=Math.cos(angle),sa=Math.sin(angle);
      const x=x0+sense*foot*dist*scale,y=y0+side*foot*(spread+(rear?.11:0)),z=alt*foot;
      const color=idx<10?mix(coat,base,ramp(idx,2,7)):mix(base,paw,ramp(idx,9,11));
      end=[x,y,z];
      row=g.ring(20,a=>{
        const c=Math.cos(-a-TAU*.4),s=Math.sin(-a-TAU*.4);
        const cleft=!sp.stripes&&idx>=11?bell(s/.21)*ramp(idx,10,13):0;
        const toe=idx>=10&&pad?1.158:1;
        const edge=r*foot*c*(1-.26*cleft);
        const q=[x+edge*ca+sense*cleft*foot*.223,y+foot*s*w*toe,Math.max(0,z-sense*edge*sa)];
        const tone=mix(mix(color,dark,.117*sat(-side*s)+.514*cleft),light,.109*sat(-sense*c)*sat(.99-idx/11));
        return g.point(q,tone,part,idx>4?.052:.537);
      },row);
    }
    end[0]-=sense*foot*.104;
    const v=g.point(end,paw,{kind:'foot',side,rear,w:1},0);
    for(let i=0;i<20;i++)g.triangle(row[i],row[(i+1)%20],v);
  }
  // 四个腋窝共用各自的二十条边。脚趾在掌面上收拢，趾沟一直延续到趾尖。
  function tigerLeg(bands){
    // 只在腋、膝的色带折弯处各补一个截面。腿长、趾尖和掌垫仍取同一组骨点。
    const steps=[];
    for(const [i,ring] of bands.entries()){
      steps.push([i,ring]);
      if(i===1||i===2)steps.push([i+.5,ring.map((v,j)=>(v+bands[i+1][j])*.5)]);
    }
    return steps;
  }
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
    const xf=rear?(bull?-.688:hare?-.608:capy||hippo?-.702:-.613):(field?.563:bull?.626:hare?.585:bear?.624:large?.584:.56);
    const x0=L*xf,y0=side*bw*(bear?.662:bull?.704:hare&&!rear?.51:hippo?.676:.648);
    const fold=sit&&(rear||a.ungulate),softPaw=rear&&!hoof&&!hare&&!bear;
    const foot=palm*(softPaw?.914:rear?.976:1.017),ankle=foot*(sp.hump?.956:hoof?1.19:softPaw?1.141:.941);
    const z0=Math.max(ankle+.039,center(xf)-bh*(rest||fold?.384:hare&&rear?.318:.469));
    const dx=rest?(rear?.119:tiger?.357:.271):fold?.138:sit?.082:rear?(hoof?-.042:hare?.069:-.046):bull?.007:.033;
    // 伏卧和坐姿的膝部要折到身体两侧。先把髋部开口沿大腿提起，避免膝盖反向凸成一圈。
    for(const v of row){
      const outside=ramp(Math.abs(v.p[1])/bw,.23,.822);
      const rise=z0+foot*(outside*(fold||rest?1.17:.874)-.452);
      v.p[2]=mixScalar(v.p[2],Math.max(v.p[2],rise),rest||fold?1:.181+.819*outside);
    }
    const paw=hex(P.paw||P.light),sock=hex(P.socks||P.paw||P.base);
    if(a.ungulate&&(fold||rest))return foldedLeg(a,row,x0,y0,z0,foot,side,rear,paw);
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
    if(tiger&&!rest&&!fold){
      // 让肩下的肱骨向后收，腕下向前出掌。后腿的膝与跗向相反方向折。
      // 沿同一组关节收放肌腹，保留趾节、足垫和脚底的绑定。
      const muscle=rear?[[.32,1.617,1.19],[.76,1.425,1.081],[.53,1.201,.998],
        [-.138,1.052,.93],[-.64,.864,.824],[-.45,.756,.786]]:
        [[-.22,1.387,1.164],[-.506,1.204,1.1],[-.451,1.034,1.032],
         [-.161,.924,.939],[-.047,.851,.833],[-.026,.799,.792]];
      for(let j=0;j<muscle.length;j++){
        const [dx,xr,yr]=muscle[j];
        bands[j][1]=dx*hock;bands[j][2]=xr;bands[j][3]=yr;
      }
    }
    for(const [i,[k,offset,rx,ry,z]] of tiger?tigerLeg(bands):bands.entries()){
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
          shade=mix(shade,dark,.441*joint+.284*bell((k-.887)/.073));
          shade=mix(shade,light,.196*bell((k-.681)/.092));
          if(i>=7)shade=mix(shade,hex(P.nose||P.dark),.23+.263*ramp(i,8,11));
        }
      }
      const socket=bear&&i===9?row:null;
      row=g.ring(20,angle=>{
        // 甲床两边从中趾向外对称，横截面在腕关节到脚掌之间逐渐错开半格。
        if(bear)angle+=TAU*.025*ramp(i,5,8);
        const c=Math.cos(-angle-TAU*.4),s=Math.sin(-angle-TAU*.4);
        // 前掌四趾以中央趾缝为轴，熊和水獭五趾保留中趾。蹄兽依蹄裂处理。
        const four=feline||a.canine||hare;
        const sep=(i>=7&&c>.23)?(hoof?(sp.stripes?0:bell(s/.181)):
          sat(Math.cos(s*10.57-(four?0:Math.PI))))*ramp(c,.23,.73)*ramp(i,6,8):0;
        const spread=(fold||rest?1+.244*Math.sin(k*2):1)-(rear?.056:.095)*k;
        const heel=hare&&rear&&i>5?(c+1)*.075:0;
        const kneel=fold||rest;
        const elbow=kneel&&i<6?(rear?.03:-.018)*Math.sin(k*Math.PI):0;
        const shin=hoof&&i>=3&&i<=6;
        const heelX=shin?(rear?-hock*.178:0)+foot*(i===5?-.17:0):0;
        const step=softPaw&&i>=7?ramp(i,6,9):0;
        const hockShift=rear&&!hoof&&i<7?Math.min(1,.073/hock):a.deer?.769:1;
        const pad=sp.hump&&i>6,split=hoof&&!sp.stripes&&i>6;
        const joint=shin?(i===3?1.145:i===4?.886:i===6?1.213:1):1;
        const angleShift=!kneel&&i<=2?foot*(i===0?.894:i===1?.387:.092)*sat(-side*s):0;
        const toe=i>6&&c>0,claws=toe&&(capy||hippo||bear||a.otter);
        const web=claws?sat(Math.cos(s*(hippo?10.03:bear?13.638:a.otter?15.742:11.272))):0;
        const knuckle=toe?sat(Math.cos(s*10.57-(four?Math.PI:0)))*bell((i-8.28)/.869):0;
        const padScale=shin?(bull?.79:.732)*joint:pad?1.195:split?.923:a.otter&&i>=7?rear?1.342:1.127:1;
        const forward=kneel&&rear?.106*k:dx*k;
        const thigh=kneel&&i<3?(rear?.783:.955):1;
        const xx=x0+forward+(kneel?offset*.38:offset*hockShift)+elbow+foot*(c*rx*padScale-sep*(split?.529:.263)+step*(feline?.248:.16)+web*.169)*thigh+heel+heelX;
        const yy=y0*spread+s*foot*ry*(shin?.748*joint:pad?1.124:split?.967:1)*(1+(feline?.116:dog?.071:-.073)*step);
        const zz=z*(hoof&&i>6?(pad?.891:1.293):a.otter&&i>=6?.707:1)+(kneel?.017*c*Math.sin(k*Math.PI):0)-angleShift
          +foot*knuckle*(feline?.24:bear||dog?.149:.091);
        let color=mix(shade,split?hex('#21191d'):dark,(split?.921:.592)*sep+(i>9?.094:0)+.125*sat(-side*s)*sat(1-k));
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
        if(tiger){
          // 毛色从腹内侧绕到掌面。前腿外缘留两道分叉，膝后横斑顺跗骨转向。
          // 在相邻节间留下浅色带，落脚面、爪趾轮廓与各关节权重不变。
          const outside=s*side,inside=ramp(-outside,-.48,.55);
          const ash=mix(light,base,.179);
          const bib=inside*ramp(k,.98,.286);
          const sock=ramp(i+.18*c+.237*outside,5.19,8.357);
          color=mix(color,ash,(.731*bib+.43*sock+.115*sat(c)*sock)*(1-.879*sep)*ramp(i,11.8,9.8));
          if(i<7){
            const knee=k-.027*side-.027*Math.sin(4*c+.371*side);
            const wrap=ramp(outside,-.497,.396);
            const high=bell((knee-.152+.195*c)/.087)*ramp(c,.469,-.256);
            const branch=bell((knee-.365+.16*c-.069*c*c)/.078)*ramp(c,.588,-.412);
            const bend=bell((knee-.551+.112*c-.093*sat(-outside))/.094)*ramp(-c,-.461,.754);
            const hook=bell((knee-.231+.178*c+.097*outside)/.078)*ramp(c,.279,.821);
            const thigh=Math.max(high,.887*branch,.771*bend,.886*hook);
            const elbow=bell((knee-.248-.168*c)/.085)*ramp(-c,-.144,.691);
            const inside=bell((knee-.466-.127*c)/.128)*ramp(outside,.467,-.659);
            color=mix(color,dark,(rear?.962*thigh*wrap:Math.max(.748*elbow*wrap,.589*inside))
              *(kneel?ramp(k,.631,.193):1));
          }
          // 脚跟一侧毛短，顺腕骨落至趾沟。上沿仍留足部原本的暖毛色。
          const arch=(.241*bell((i-7.44)/.884)+.22*bell((i-10.437)/.784))*ramp(-c,-.19,.76);
          color=mix(color,dark,arch);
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
        if(tiger&&kneel){
          // 伏下时肘与飞节向后、向下折，正前方的爪节不缩回身体底下。
          const tuck=ramp(c,.612,-1.112),plant=tuck*ramp(i,.13,5.98);
          const foldBack=(rear?.17:.19)*bell((i-3.78)/3.931)+.04*bell((i-8.18)/2.381);
          const heel=tuck*foldBack;
          return g.point([xx-heel,yy+side*foot*tendon,zz*(1-plant*.761)],color,part,i>6?.132:.882);
        }
        return g.point([xx,yy+side*foot*tendon,zz],color,part,i>6?.132:shin?.663:.882);
      },socket?null:row);
      if(socket){
        // 以趾节本身的四条边作为甲床。掌宽、跪姿或后足伸展都由这四个点决定，
        // 不能在站姿的固定位置再放五支独立爪尖。
        const brown=sp===SP.brownbear,tip=brown?hex('#d3bd99'):hex('#5a4d4c');
        const root=brown?hex('#614635'):hex('#382e32');
        for(let j=0;j<20;j++){
          const l=(j+1)%20,bed=[socket[j],socket[l],row[l],row[j]];
          if(j<9||j>13){g.face(...bed);continue;}
          const [x,y,z]=[0,1,2].map(i=>bed.reduce((s,v)=>s+v.p[i],0)*.25);
          const tilt=(11-j)*.22,dx=Math.cos(tilt),dy=Math.sin(tilt);
          const len=foot*(brown?.367:.243)*(rear?.78:1)*(1-.036*Math.abs(11-j));
          const drop=Math.min(z-.094*foot,foot*(brown?.271:.214));
          const along=u=>[x+len*u*dx,y+len*u*dy,z-drop*u*(.226+.774*u)];
          let ring=bed;
          for(const [u,width] of [[.125,1],[.423,.916],[.774,.58]]){
            const anchor=along(u);
            ring=g.ring(8,theta=>{
              const a=theta+TAU*.125,w=foot*.082*width*Math.cos(a);
              const q=[anchor[0]-w*dy,anchor[1]+w*dx,anchor[2]+foot*.079*width*Math.sin(a)];
              return g.point(q,mix(root,tip,sat(.193+.724*u+.164*Math.sin(a))),part,.078);
            },ring);
          }
          const apex=g.point(along(1),tip,part,0);
          for(let t=0;t<ring.length;t++)g.triangle(ring[t],ring[(t+1)%ring.length],apex);
        }
      }
    }
    const centerP=[row.reduce((v,u)=>v+u.p[0],0)/20,row.reduce((v,u)=>v+u.p[1],0)/20,0];
    const sole={kind:'foot',side,rear,w:1},padded=feline||a.canine||bear||a.otter;
    const toePad=feline&&!large?mix(hex('#c77e7b'),paw,.156):mix(dark,hex('#60434c'),bear?.491:.761);
    if(padded){
      // 掌垫嵌在掌面，同趾骨共用闭合边；抬掌和游泳时才能看见。
      const outer=row;
      for(const r of [.817,.633,.449,.287]){
        row=g.ring(20,(theta,j)=>{
          const c=Math.cos(-theta-TAU*.4),s=Math.sin(-theta-TAU*.4);
          const q=mix(centerP,outer[j].p,r);
          const pad=r<.5?ramp(r,.534,.292)*(1-.526*bell((c-.17)/.313)):
            ramp(c,.113,.65)*sat(Math.cos(10.57*s-(bear||a.otter?0:Math.PI)))*.957;
          q[2]=foot*(.012+.014*(1-pad));
          return g.point(q,mix(mix(paw,dark,.149),toePad,pad),sole,0);
        },row);
      }
    }
    const mid=g.point(centerP,padded?toePad:paw,sole,0);
    for(let j=0;j<row.length;j++)g.triangle(row[j],row[(j+1)%row.length],mid);
  }
  // 长尾在门柱之间回身时抬到身后，末端带一点侧弯。逐段算真实夹角和轴，不能缩短整根尾巴。
  // 只有三种大猫的原形站姿需要这种收尾，卧姿、主动抚摸以及野外追逐沿用各自动作。
  function raisedTail(centers,last){
    const list=[null];
    for(let i=1;i<centers.length;i++){
      const prev=centers[i-1],s=centers[i],d=sub(s,prev),unit=nrm(d),t=Math.min(1,i/last);
      const pitch=.156+1.547*(1-Math.exp(-8.14*t))+.785*ramp(t,.586,1);
      const az=.519*Math.sin(t*3.57);
      const dir=[-Math.cos(az)*Math.cos(pitch),Math.sin(az),Math.cos(az)*Math.sin(pitch)];
      const axis=nrm(cross(unit,dir)),cosine=unit[0]*dir[0]+unit[1]*dir[1]+unit[2]*dir[2];
      list.push({axis,angle:Math.acos(Math.max(-1,Math.min(1,cosine))),d,s});
    }
    return {list,root:centers[0]};
  }
  const raisedJoints=new Float32Array(12*64);
  function turnTail(path,amount){
    let [u,v,h]=path.root;
    for(let i=1;i<path.list.length;i++){
      const {axis,angle,d,s}=path.list[i],[x,y,z]=axis;
      const a=angle*amount,c=Math.cos(a),b=Math.sin(a),f=1-c,j=12*i,M=raisedJoints;
      M[j]=c+x*x*f;M[j+1]=x*y*f-z*b;M[j+2]=x*z*f+y*b;
      M[j+4]=y*x*f+z*b;M[j+5]=c+y*y*f;M[j+6]=y*z*f-x*b;
      M[j+8]=z*x*f-y*b;M[j+9]=z*y*f+x*b;M[j+10]=c+z*z*f;
      u+=M[j]*d[0]+M[j+1]*d[1]+M[j+2]*d[2];
      v+=M[j+4]*d[0]+M[j+5]*d[1]+M[j+6]*d[2];
      h+=M[j+8]*d[0]+M[j+9]*d[1]+M[j+10]*d[2];
      M[j+3]=u-M[j]*s[0]-M[j+1]*s[1]-M[j+2]*s[2];
      M[j+7]=v-M[j+4]*s[0]-M[j+5]*s[1]-M[j+6]*s[2];
      M[j+11]=h-M[j+8]*s[0]-M[j+9]*s[1]-M[j+10]*s[2];
    }
    return raisedJoints;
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
      path.push([.149,.042,-.061,.124],[.32,.107,-.147,.094],[.462,.198,-.158,.078],
        [.579,.307,-.07,.061],[.598,.433,.083,.042],[.518,.553,.198,.019]);
      for(const side of [-1,1]){
        lock(a,[-L-.582,.408,z+.029],[-L-.536+.072*side,.577+.04*side,z+.269],
          [1,0,0],.213,.083,dark,light,.079,{kind:'tail',w:1});
      }
    }else if(sp.tail==='short'&&(a.deer||a.gazelle||sp===SP.hippo)){
      const u=a.gazelle?.104:a.deer?.076:-.076;
      path.push([.034,0,.02,.063],[.088,0,.37*u,.052],[.139,.004,.759*u,.036],[.185,.009,u,.014]);
    }else if((rest||sit)&&(cat||plume||large||otter||sp.plan==='upright')){
      const r=plume?.133:snow?.094:otter?.068:.048;
      path.push([.099,.034,-.045,start*.94],[.146,.213,floor(r)+.069,r],
        [.037,.312,floor(r)+.015,r],[-.208,bw+.113,floor(r),r*.978],
        [-.452,bw+.087,floor(r)+.021,r*.61],[-.551,bw+.04,floor(r)+.039,.018]);
    }else if(dog&&rest){
      path.push([.103,.047,-.031,.095],[.149,.16,floor(.109)+.048,.107],[.044,.287,floor(.119),.106],
        [-.143,.351,floor(.127),.112],[-.312,.409,floor(.106),.091],[-.388,.393,floor(.079),.044]);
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
      if(sp.shag){
        // 牦牛长尾从尾根披至跗关节。站立时形成一笔厚重的反向弧，休息时收向身体。
        path.push([.079,.01,-h*.127,.072],[.145,.019,-h*.338,.087],[.188,.037,-h*.609,.109],
          [.224,.068,-h*.839,.115],[.257,.119,-h*.952,.082],[.304,.149,-h,.028]);
      }else if(sp.hump){
        // 驼尾下垂为主，末端褐色长毛朝后梳。细根不穿出臀部，尾端收成两侧扁的穗。
        path.push([.069,.003,-h*.088,.046],[.116,.011,-h*.228,.035],[.133,.033,-h*.536,.026],
          [.146,.068,-h*.682,.032],[.169,.098,-h*.834,.063],[.213,.141,-h*.942,.054],
          [.261,.159,-h*.982,.026],[.294,.17,-h,.006]);
      }else path.push([.084,.014,-h*.163,.037],[.113,.019,-h*.466,.025],[.151,.078,-h*.749,.028],
        [.198,.104,-h*.895,.056],[.257,.136,-h*.987,.037],[.284,.141,-h,.009]);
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
    const tipPoint=[p[0]+D[0]*p[3],p[1]+D[1]*p[3],p[2]+D[2]*p[3]];
    const hook=(tiger||snow||lion)&&!sit&&!rest?raisedTail([...pts,tipPoint],end):null;
    let Y=[0,1,0],last=root;
    for(let i=1;i<pts.length;i++){
      const k=Math.min(1,i/end),s=pts[i],part={kind:'tail',w:hare?k*.226:k};
      if(hook){part.hook=hook;part.link=i;}
      const X=nrm(sub(pts[Math.min(i+1,pts.length-1)],pts[i-1]));
      const Z=nrm(cross(Y,X));Y=cross(X,Z);
      const ring=g.ring(12,theta=>{
        const c=Math.cos(theta),d=Math.sin(theta);
        const flow=sp.shag||sp.hump?.766*Math.cos(5*theta+k*2.71)+.234*Math.sin(3*theta-2.37*k):0;
        const rr=s[3]*(1+(plume||dog?.057*Math.sin(5*theta+k*6):sp.shag?.131*flow:sp.hump?.17*flow*ramp(k,.48,.793):0));
        const q=[s[0]+rr*(Y[0]*c+Z[0]*d),s[1]+rr*(Y[1]*c+Z[1]*d),s[2]+rr*(Y[2]*c+Z[2]*d)];
        const striped=tiger||snow||pat==='tabby'||pat==='mackerel';
        let col=pat==='point'?dark:striped?mix(base,dark,ramp(Math.sin((cat?27:34)*k+1.18+.41*c),-.17,.67)*.975):base;
        if(tiger){
          // 尾巴上面接脊背的赭毛，下面是腹侧短绒。第一道暗纹离开尾根，尾末保留深褐色。
          const nap=ramp(-d,.088,.83)*(.43+.447*k)+ramp(d,.24,-.061)*ramp(k,.227,.683)*.147;
          const wave=Math.sin(38.1*k+.46*c+.57*Math.sin(k*7.6)+.59*d);
          const ring=Math.max(ramp(wave,-.286,.65)*ramp(k,.074,.179),ramp(k,.902,.979));
          col=mix(mix(base,light,nap),dark,ring*(.854+.118*k));
        }
        if(cat&&striped)col=mix(col,light,ramp(k,.91,.993)*.68);
        if(plume||dog)col=mix(base,desert?dark:light,Math.max(ramp(k,.62+.056*d,.783),dog?.8*ramp(-d,.16,.8):0));
        if(hare||a.deer)col=mix(base,light,.78);
        if(bear)col=mix(base,dark,.251*k);
        if(a.gazelle)col=mix(base,dark,ramp(k,.51,.746));
        if(sp===SP.dragon){
          const ring=bell(Math.sin(15.63*k+.53*d)/.343);
          col=mix(mix(base,dark,.411*ring),light,.677*ramp(-d,.103,.93));
        }
        if(tuft)col=sp.shag?mix(mix(base,dark,.43*k),light,ramp(k,.06,.74)*(.126+.097*flow)):mix(base,dark,ramp(k,.52,.692));
        if(sp.hump){
          const tail=ramp(k,.379,.659);
          const guard=hex(P.nose||P.dark);
          col=mix(col,guard,sat(tail*(.57+.247*flow)+.166*k));
        }
        return g.point(q,col,part,.54);
      });
      g.link(ring,last);last=ring;
    }
    const tip=g.point(tipPoint,last[0].c,{kind:'tail',w:1,hook,link:pts.length},0);
    for(let j=0;j<12;j++)g.triangle(last[(j+1)%12],last[j],tip);
  }
  // 鼻梁、颧骨、眼窝、下巴和须垫在同一个坐标系中雕刻。正面以 y、z 定位眼睑与唇线。
  // 在肩颈的连续网格中雕出胸骨、颈窝和层层卷向两侧的披毛。
  // 原来垂在腹部和前脚之间的白色锥体去掉。条纹与悬垂的喉皮同一层受力。
  function scruff(a,upper){
    const {sp,P,bear,white,fox,desert,cat,dog,hare,otter,cow,large,light,base,dark,R}=a;
    if(a.rest||a.lion&&P.mane||sp.shag)return;
    const sleek=a.deer||a.gazelle||sp.hump||sp.stripes;
    const velvet=hare||a.snow||white||bear,short=otter||sp.disc||sp.blunt;
    const ruff=fox||desert||dog||cat||white||bear||a.snow;
    const fur=sp.wool?hex(P.wool||P.base):light;
    const depth=cow?.217:sp.wool?.194:bear?.122:velvet?.162:fox?.187:cat?.111:dog?.154:short?.069:large?.147:.086;
    const tint=P.pattern==='point'?.08:P.pattern==='solid'||bear?.312:short?.428:.936;
    const end=upper.length-1;
    for(let i=7;i<end;i++){
      const u=(i-7)/(end-7),bend=Math.sin(u*Math.PI),weight=bend*bend;
      for(let j=-6;j<=6;j++){
        const v=upper[i][(18+j)%24],p=v.p,side=j/6,c=Math.abs(side);
        const center=bell(c/(cow?.226:.693)),flank=bell((c-.601)/.288);
        const spring=bell((u-.446-.183*c)/.178);
        const rib=bell((u-.706-.149*c)/.103);
        const wave=.729*Math.cos(9.473*side+2.64*u)+.271*Math.cos(16.483*side-5.16*u);
        const pleat=cow?.696+.302*Math.cos(3.17*u):1+.177*wave+.322*spring-.093*rib;
        const mass=weight*R*depth*(center+.169*flank)*pleat;
        p[0]+=mass*(sleek?.739:.498);
        p[1]+=side*R*weight*flank*(velvet?.12:dog||fox?.087:.049);
        p[2]=Math.max(.017,p[2]-mass*(sleek?.187:cow?.418:bear?.346:.395));
        if(ruff||hare||otter||large){
          const edge=c+.139*spring-.114*Math.sin(7.687*u-2.139*c);
          const bib=ramp(edge,.817,.349)*ramp(u,.027,.305)*ramp(u,1.134,.796);
          const shadow=weight*sat(.31*flank+.237*rib+.202*(1-wave));
          v.c=mix(mix(v.c,fur,tint*bib),mix(base,dark,.431),shadow*(bear?.463:.267));
        }else if(cow||sp.disc||sp.wool){
          const edge=weight*(.227*flank+.195*rib+.076*wave);
          v.c=mix(v.c,mix(base,dark,.662),sat(edge));
        }else if(sp===SP.dragon){
          const edge=bell(c/.573)*weight,scale=bell((Math.sin(u*17+2*c))/.413);
          p[0]+=R*edge*.069*(1-scale);
          v.c=mix(v.c,mix(light,dark,.213*scale),edge);
        }
      }
    }
  }
  // 驼背最厚，颈根稍向前，细喉处向后回收再接下颌。把喉须、肩部毛流和后鬃
  // 做进颈圈原本的表皮，抬头、低头与迎近时转动的角度不同，也不会漏出毛束根。
  function camelCoat(a,upper){
    const {P,dark,base,light,R,rest}=a,twin=P.humps===2,end=upper.length-1,start=rest?11:8;
    const wool=mix(dark,hex(P.nose),twin?.41:.27);
    // 同时过喉底与枕骨的两道弧，沿整圈平滑搬移截面，不能只改最外圈。
    const from=upper[start],to=upper[end];
    const back=from[6].p,occ=to[6].p,front=from[18].p,chin=to[18].p;
    const curve=(u,a,b,c,d)=>{const v=1-u;return v*v*v*a+3*v*v*u*b+3*v*u*u*c+u*u*u*d;};
    const fair=(u,a,b,p,r,s,joint,m=.525)=>{
      const k=m/(1-m);
      return u<m?curve(u/m,a,p,joint-(r-joint)*k,joint):curve((u-m)/(1-m),joint,r,s,b);
    };
    for(let i=start+1;i<end;i++){
      const row=upper[i],u=(i-start)/(end-start),span=Math.sin(u*Math.PI);
      const root=bell((u-.321)/.22),upperNeck=bell((u-.736)/.226);
      const q=row[6].p,b=row[18].p;
      const neck=a.L*(twin?.686:.724),throat=a.hx-R*(twin?.427:.553);
      const top=a.hz-R*(twin?1.533:1.624),low=a.hz-1.791*R;
      const dx=fair(u,back[0],occ[0],back[0]+R*.57,neck+R*.082,occ[0]-R*.62,neck)-q[0];
      const dz=fair(u,back[2],occ[2],back[2]-R*.541,top+R*.596,occ[2]-R*.602,top)-q[2];
      const fx=fair(u,front[0],chin[0],front[0]+R*.884,throat-R*.116,chin[0]-R*.562,throat,.568)-b[0];
      const fz=fair(u,front[2],chin[2],front[2]+R*.254,low+R*.613,chin[2]+R*.042,low,.568)-b[2];
      for(let j=0;j<24;j++){
        const v=row[j],p=v.p,theta=j*TAU/24,c=Math.cos(theta),s=Math.sin(theta);
        const fore=sat(-s),crest=sat(s),wave=Math.sin(18*u+3*c)*.59+Math.cos(28*u-6*c)*.41;
        const lock=bell((u-.777+.143*c*c)/.216)*fore**3;
        const beard=span*lock*(twin?.223:.093)*(1+.163*wave+.169*Math.cos(8*c));
        const apron=span*fore**3*root*(twin?.21:.083);
        const mane=span*crest**5*(twin?.203:.081)*(1+.238*wave);
        if(!rest){
          const h=.5+.5*s;
          p[0]+=mixScalar(fx,dx,h);
          p[2]+=mixScalar(fz,dz,h);
          p[1]*=1+span*(.017*wave+.029-.073*upperNeck);
        }
        const bulk=R*(rest?.34:1);
        p[0]+=bulk*(.583*apron-.118*beard-.413*mane);
        p[1]+=bulk*c*(apron+beard+.63*mane);
        p[2]=Math.max(.023,p[2]-bulk*(apron*.618+beard-.292*mane));
        const edge=.534+.264*wave+.144*Math.cos(9*c+8*u);
        const tint=span*(fore**2*(.177+.421*root+.365*upperNeck)+.658*crest**3);
        const river=bell((Math.abs(c)-.607+.087*wave)/.181)*fore*upperNeck;
        v.c=mix(v.c,wool,sat(tint*(.592+.741*edge)+.189*lock+.229*apron));
        const whorl=span*bell((c+.044*wave)/.841)*(.5+.266*Math.sin(16*c-2.337*u)+.234*Math.sin(23*c+5*u));
        v.c=mix(v.c,dark,.178*whorl);
        v.c=mix(v.c,light,.223*river+.076*span*(1+wave)*Math.abs(c));
      }
    }
  }
  function portrait(a,body){
    const shoulder=body[body.length-1];
    const {t,g,sp,P,hx,hz,R,head,cat,dog,fox,white,desert,lion,tiger,snow,feline,large,canine,bear,otter,hare,base,dark,light,rest,sit,pat}=a;
    const {deer,gazelle,ungulate,cow,ox,jersey,tibet,siam}=a;
    const horse=!!sp.stripes,cattle=sp===SP.cow||sp===SP.yak,hippo=sp===SP.hippo,capy=sp===SP.capybara;
    const [depth,width,crown,jaw,cheek,bridge,pads,eyeY,eyeZ,eyeW,eyeH,tilt]=
      siam?[.929,.923,.879,.824,.129,.196,.154,.477,.111,.196,.189,.191]:
      cat?[.897,1.014,.951,.849,.124,.151,.148,.473,.115,.227,.219,.121]:
      dog?[.982,1.058,.973,.96,.189,.398,.158,.484,.154,.186,.168,.131]:
      fox?[.918,.934,.88,.737,.142,.569,.094,.542,.145,.18,.133,.163]:
      white?[.883,1.107,.994,.89,.145,.295,.111,.51,.122,.154,.154,.091]:
      desert?[.82,.924,.953,.732,.133,.313,.064,.514,.086,.213,.207,.196]:
      lion?[1.051,.994,.958,1.14,.101,.438,.151,.477,.193,.174,.128,.08]:
      tiger?[.943,1.041,.993,1.052,.131,.156,.211,.457,.148,.204,.148,.036]:
      snow?[.92,1.052,.989,1.01,.131,.244,.146,.491,.15,.197,.164,.114]:
      sp===SP.polarbear?[1.089,.948,.806,.879,.081,.534,.09,.523,.17,.129,.116,.083]:
      bear?[.984,1.069,.927,.992,.088,.516,.107,.506,.159,.142,.123,.056]:
      otter?[.941,.994,.811,.711,.073,.252,.134,.53,.136,.161,.139,.083]:
      deer?P.antler?[.983,.881,.978,.989,.074,.516,.061,.618,.156,.169,.17,.137]:
        [.906,.924,.976,.906,.069,.38,.053,.593,.133,.196,.213,.142]:
      gazelle?tibet?[.977,.836,.906,.878,.062,.476,.049,.704,.212,.151,.164,.228]:
        [1.043,.755,.891,.847,.047,.563,.034,.714,.214,.145,.158,.259]:
      horse?[1.052,.817,.914,1.083,.096,.772,.016,.739,.284,.121,.149,.056]:
      sp===SP.alpaca?[.865,.944,.887,.839,.123,.398,.053,.572,.086,.164,.146,.139]:
      sp===SP.sheep?[.947,.864,.893,1.048,.094,.368,.046,.639,.172,.162,.163,.125]:
      sp.hump?[.983,.799,.772,.888,.084,.662,.114,.644,.187,.17,.136,.057]:
      sp.shag?[1.037,1.121,.974,1.098,.117,.364,.069,.644,.175,.158,.158,.126]:
      jersey?[.944,.987,.898,1.108,.087,.303,.078,.642,.219,.182,.177,.108]:
      ox?[.957,1.09,.853,1.141,.094,.318,.067,.664,.213,.152,.161,.099]:
      cow?[.911,1.039,.908,1.117,.105,.286,.077,.616,.212,.177,.19,.061]:
      sp.disc?[.939,1.033,.909,.944,.123,.324,.056,.527,.133,.162,.169,.063]:
      hippo?[.986,1.084,.813,.976,.183,.533,.089,.586,.502,.137,.129,.041]:
      capy?[1.049,.911,.859,.937,.084,.361,.114,.641,.247,.146,.143,.021]:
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
        const X=depth*x+snub*(bridge+.694*(1-x)+.062*nostril)+front*(.089*brow-.049*socket+browRidge+.064*jowl)
          -.046*bell((z-.084)/.14)*bell(u/.67)*front;
        const Y=y*(width+cheek*temple+snub*(yak?.233:jersey?.241:.337)+.022*shield+.074*jowl-.061*under);
        const Z=z*(z>0?crown:jaw)-lift*(yak?.319:jersey?.291:ox?.215:.259)+.031*brow-.057*jowl;
        return at(X,Y,Z);
      }
      if(ungulate){
        const longFace=horse||sp.hump;
        const sheep=sp===SP.sheep;
        const broad=horse?.572:sp.hump?.536:deer?.417:gazelle?.372:sheep?.506:.526;
        const stop=Math.exp(-((u/broad)**4+((z+(sp.hump?.291:.361))/(longFace?.51:.439))**4));
        if(sp.hump){
          // 额段下接凸鼻梁、合拢的斜鼻翼和分成两瓣的上唇。下巴从侧后方托住下唇。
          const arch=bell((z-.171)/.286)*bell(u/.379),groove=bell((z+.422)/.176)*bell(u/.07);
          const wing=bell((z+.138-.38*(u-.325))/.112)*bell((u-.333)/.143);
          const pad=bell((z+.311)/.149)*bell((u-.205)/.188);
          const fold=bell((z+.491-.06*bell(u/.271))/.044)*bell(u/.468);
          const chin=bell((z+.677)/.229)*bell(u/.413),jowl=bell((z+.452)/.346)*bell((u-.711)/.251);
          const bridgeRise=ramp(x,.125,.839)*ramp(z,.622,-.191);
          const X=depth*x+front*(bridge*stop+.49*stop*(1-x)+.081*arch+.072*wing+.096*pad+.134*chin
            +.078*brow-.041*socket-.061*groove-.033*fold);
          const Y=y*(width+cheek*temple+.072*jowl+front*(.321*stop+.08*wing+.059*pad+.111*chin)-.044*under);
          const throat=bell((x-.186)/.435)*ramp(-z,.593,.975);
          const Z=z*(z>0?crown:jaw)-.307*bridgeRise+.043*brow+front*(.023*wing-.051*pad-.046*chin)
            -.037*jowl-throat*(P.humps===2?.136:.066);
          return at(X,Y,Z);
        }
        const lip=(horse?.243:sp.wool?.196:.143)*stop*front;
        const slope=horse?.749:deer?P.antler?.478:.348:gazelle?.363:sheep?.369:.197;
        const split=sp.wool?bell(u/.062)*bell((z+.332)/.193):0;
        const round=longFace?stop*sat(1-x)*.491:0;
        const chinPad=bell((z+.545)/.252)*bell(u/.478)*(sp.wool?.089:deer?.192:.099);
        const browPad=.053;
        const drop=longFace?ramp(x,.11,.828)*(.36+.64*ramp(-z,-.562,.158)):sat(x)**1.703;
        return at(depth*x+front*(bridge*stop+pads*lobe+browPad*brow-.037*socket+round+chinPad-.077*split),
          y*(width+cheek*temple+lip-under*(deer||gazelle?.179:sp.wool?.157:.051)),
          z*(z>0?crown:jaw)-slope*drop+.041*brow);
      }
      if(hippo||capy){
        // 水豚的额头与鼻梁在同一斜面；河马的眼嵴和鼻翼分别高出水线。
        // 上唇与下颌之间切出浅沟，鼻孔落在隆起的鼻翼上。左右颊部保留完整曲面。
        const pad=bell((u-(hippo?.443:.263))/(hippo?.181:.144))*bell((z-(hippo?.139:.03))/.168);
        const orbit=bell((u-eyeY)/(hippo?.222:.201))*bell((z-eyeZ)/(hippo?.206:.189));
        const jowl=bell((z+.323)/.326)*bell((u-.669)/.29)*front;
        if(hippo){
          const nasal=Math.exp(-(((z+.208)/.496)**4+(u/.888)**6))*ramp(x,.059,.736);
          const shelf=bell((z-.556)/.266)*bell((u-.568)/.214);
          const fold=bell((z+.437-.046*u)/.078)*ramp(u,.817,.471);
          const chin=bell((z+.607)/.214)*bell(u/.657);
          return at(depth*x+nasal*(bridge+.746*(1-x))+.046*brow+front*(.114*pad+.164*chin-.068*fold-.044*orbit),
            y*(width+.211*jowl+.32*nasal+.124*shelf),
            z*(z>0?crown:jaw)+front*(.121*pad+.192*shelf-.147*nasal-.046*chin));
        }
        const plane=Math.exp(-(((z+.141)/.68)**4+(u/.751)**6))*ramp(x,.077,.811);
        const snout=bell((z+.049)/.348)*bell(u/.421),lower=bell((z+.48)/.223)*bell(u/.516);
        const stop=ramp(x,.009,.871)*ramp(z,.822,-.141);
        return at(depth*x+plane*(bridge+.582*(1-x))+.044*brow+front*(.076*snout+.048*pad-.031*orbit+.141*lower),
          y*(width+.093*plane+.135*jowl+.044*orbit),
          z*(z>0?crown:jaw)-.271*stop+front*(.056*pad+.114*orbit-.049*lower));
      }
      if(sp.disc){
        // 猪仔宽额、短鼻柱、垂颊。鼻盘的周缘由这里的肌肉接住。
        const pad=Math.exp(-(((z+.155)/.419)**4+(u/.513)**4))*front;
        const slope=ramp(x,.467,.953)*bell((z-.037)/.389)*bell(u/.339);
        const cheek=bell((z+.228)/.326)*bell((u-.679)/.296);
        const chin=bell((z+.488)/.289)*bell(u/.481);
        return at(depth*x+pad*(bridge+.416*(1-x))+.035*slope+front*(.081*brow-.043*socket+.167*chin),
          y*(width+.144*cheek+.067*chin+.057*pad),z*(z>0?crown:jaw)+.029*pad-.073*cheek);
      }
      if(sp===SP.dragon){
        const snub=Math.exp(-(((z+.239)/.416)**4+(u/.537)**4))*front;
        const chin=bell((z+.627)/.211)*bell(u/.462);
        const rib=bell((z-.532)/.266)*bell((u-.383)/.29);
        return at(depth*x+snub*(.301+.512*(1-x))+.087*brow-.048*socket+.138*chin*front,
          y*(width+.219*snub+.12*temple+.054*rib),z*(z>0?crown:jaw)-.095*snub+.052*rib);
      }
      if(bear){
        // 熊鼻梁有宽阔的前端和承托下颌，沿颊部自然收窄，侧看保留短而厚的下唇。
        const polar=sp===SP.polarbear;
        const pad=Math.exp(-((u/(polar?.447:.481))**4+((z+.269)/.429)**4));
        const lower=bell((z+.594)/.241)*bell(u/.416);
        return at(depth*x+front*((bridge+.289*(1-x))*pad+pads*lobe+.169*lower+.061*brow-.042*socket),
          y*(width+cheek*temple+.167*pad*front+.049*under),z*(z>0?crown:jaw)-.038*lower*front);
      }
      if(otter){
        // 水獭的前额低平，吻端有两块隆起的须垫和中间浅沟，嘴角下方留出下颌。
        const broad=Math.exp(-(((z+.247)/.318)**4+(u/.534)**4));
        const tuft=bell((u-.219)/.216)*bell((z+.322)/.193);
        const lower=bell(u/.431)*bell((z+.503)/.172);
        const cleft=bell(u/.067)*bell((z+.358)/.134);
        const cheekpad=bell((u-.658)/.231)*bell((z+.237)/.291);
        return at(depth*x+front*((bridge+.441*(1-x))*broad+.104*tuft+.126*lower-.047*socket+.062*brow-.054*cleft),
          y*(width+.213*broad*front+.11*cheekpad-.103*under),
          z*(z>0?crown:jaw)-front*(.076*lower+.031*broad-.021*brow));
      }
      if(dog){
        // 鼻梁在双眼之间回收，鼻端比上唇略前突，两侧口角向上转折。
        const snout=Math.exp(-(((z+.247)/.326)**4+(u/.456)**4))*front;
        const breakLine=bell((z-.092)/.124)*bell(u/.34);
        const cuff=bell((u-.63)/.314)*bell((z+.243)/.244);
        const lip=bell((z+.42)/.096)*bell((u-.316)/.146);
        return at(depth*x+snout*(bridge+.393*(1-x))+front*(.186*chin+.129*lobe+.097*brow-.046*socket-.076*breakLine+.057*lip),
          y*(width+.191*cuff+.16*snout-.132*under),z*(z>0?crown:jaw)-.051*front*cuff-.025*snout);
      }
      if(fox||white||desert){
        const muzzle=bell(u/(white?.354:desert?.311:.274))*bell((z+.211)/(desert?.26:.339));
        const whisker=bell((u-.134)/.163)*bell((z+.306)/.202);
        const flank=bell((u-.747)/.296)*bell((z+.139)/.323);
        const ridge=bell((z-.081)/.289)*bell(u/.169);
        return at(depth*x+front*(bridge*muzzle+pads*whisker+.086*brow-.057*socket+.076*ridge+.073*chin),
          y*(width+cheek*temple+(white?.096:fox?.147:.071)*flank-(desert?.221:.163)*under),
          z*(z>0?crown:jaw)+(fox?.126:desert?.049:.07)*u**4-.074*front*flank-.026*muzzle);
      }
      if(large){
        // 大猫的鼻梁与须垫是前后两层。下颌从口角下方兜到颏部，侧脸保留一道下唇沟。
        const mask=ramp(x,.023,.72),arch=bell(u/(snow?.341:.286))*bell((z-.049)/.431);
        const w=lion?.508:tiger?.505:.514,gate=ramp(u,w+.142,w-.134);
        const upper=gate*ramp(-z,-.152,.173)*ramp(z,tiger?-.798:-.893,-.524);
        const cleft=bell(u/.071)*bell((z+.418)/.139);
        const whisker=tiger?bell((u-.257)/.216)*bell((z+.391)/.191):
          bell((u-.245)/.223)*bell((z+.347)/.204);
        const lip=bell((z+.512+.033*bell((u-.241)/.204))/.046)*gate;
        const jawline=tiger?ramp(u,.664,.293)*ramp(-z,.477,.726)*ramp(z,-.984,-.817):
          ramp(u,.621,.326)*ramp(-z,.346,.737)*ramp(z,-.997,-.83);
        const skull=depth*x+(snow?.054:tiger?.044:.083)*brow-.03*socket+bridge*.371*arch;
        const jowl=tiger?bell((u-.611)/.256)*bell((z+.419)/.298):
          bell((u-.688)/.271)*bell((z+.309)/.279);
        const X=skull+mask*(upper*(bridge*.854+(tiger?.38:.549)*(1-x))+
          pads*whisker-(tiger?.041:.025)*cleft-.021*lip+(lion?.354:tiger?.341:.248)*jawline+(tiger?.192:.056)*jowl);
        const fill=gate*bell((z+.387)/.252),chin=bell((z+.834)/.254);
        // 虎与雪豹的长颊毛从颧弓揉进颌缘，起伏与面颊共面。以往在头外加的三块硬毛
        // 绕到侧后方时会露出亮的截断面。保留眼眶、鼻头和口周供真实饮食接触。
        const pelt=tiger||snow,sideburn=tiger?ramp(u,.573,.904)*ramp(x,.65,.088)*ramp(x,-.623,-.213):ramp(u,.656,.938)*ramp(x,.489,.119);
        const wave=pelt?bell((z-.027+.184*x)/.183)+.937*bell((z+.24+.261*x)/.142)+
          .838*bell((z+.476+.219*x)/.144):bell((z+.019+.268*x)/.189)+.881*bell((z+.379+.202*x)/.174);
        const fray=tiger?1+.091*Math.sin(18*z+4.8*x)+.049*Math.cos(23*z+8*x):1;
        const ruff=pelt?sideburn*wave*(tiger?.168*fray:.156):ramp(u,.63,.968)*wave*.036;
        // 虎的两瓣须垫包住鼻唇沟。高点在上唇两侧，颏部从下方向前托起，鼻端不再单独伸长。
        const Y=y*(width+cheek*temple+.099*under+(tiger?.227:.127)*fill*mask+.081*chin+ruff+(tiger?.091*jowl*mask:0));
        const Z=z*(z>0?crown:jaw)-front*(.024+(tiger?.081:.054)*whisker+(tiger?.075:.034)*jowl)-.73*ruff;
        return at(X-ruff*(tiger?.527:.764),Y,Z);
      }
      if(cat){
        // 家猫的鼻额转折很短。给嘴角两侧留出鼓起的须垫，鼻下分两瓣。
        const ridge=bell(u/.239)*bell((z+.139)/.217);
        const lip=bell((z+.402)/.142)*bell((u-.183)/.186);
        return at(depth*x+front*(bridge*ridge+pads*lobe+.054*brow-.034*socket+.117*chin+.068*lip),
          y*(width+cheek*temple-.106*under+.089*lobe*front),z*(z>0?crown:jaw)+.022*u**4-.042*front*lobe);
      }
      const ridge=bell(u/.26)*bell((z+.197)/.335);
      return at(depth*x+front*(bridge*ridge+pads*lobe+.072*brow-.07*socket+.058*chin),
        y*(width+cheek*temple-.105*under),z*(z>0?crown:jaw));
    };
    const mask=(x,y,z)=>{
      const u=Math.abs(y),front=ramp(x,-.036,.68);
      let c=base;
      if(sp===SP.meerkat)c=mix(c,dark,bell((u-eyeY)/.267)*bell((z-eyeZ)/.288)*front);
      if(sp===SP.monkey)c=mix(c,light,ramp(.83-u,-.033,.071)*ramp(.519-.24*bell(u/.19)-z,-.059,.119)*front);
      if(ungulate||sp.blunt||sp.disc||sp===SP.dragon){
        const lip=front*ramp(-z,.022,.316)*ramp(x,.283,.667);
        const orbit=bell((u-eyeY)/(eyeW*1.389))*bell((z-eyeZ)/(eyeH*1.409))*front;
        if(sp===SP.dragon){
          const eyebrow=bell((u-.513)/.329)*bell((z-.411-.216*(u-.69))/.101);
          const dot=bell((u-.689)/.142)*bell((z+.167)/.087);
          c=mix(base,dark,.269*ramp(z,.176,.854)+.269*orbit);
          c=mix(c,light,sat(.779*lip+.417*dot+.336*eyebrow*front));
          return c;
        }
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
          const browLine=bell((u-.568)/.247)*bell((z-.409+.076*u)/.108);
          const cheek=bell((z+.066)/.282)*bell((u-.741)/.211);
          const whiskers=bell((z+.359)/.153)*bell((u-.214)/.29);
          const cinnamon=hex(P.nose||P.dark);
          const nose=front*bell((u-.311)/.214)*bell((z+.142-.46*(u-.311))/.097);
          const line=front*bell((z+.488-.043*bell(u/.204))/.066)*bell(u/.409);
          const jaw=bell((z+.634-.27*(u-.514))/.127)*bell((u-.537)/.296);
          c=mix(c,light,sat(.613*browLine+.268*cheek+.571*whiskers*front+.237*jaw));
          c=mix(c,dark,sat(.825*orbit+.156*front*bell((z-.034)/.122)*bell(u/.428)));
          c=mix(c,cinnamon,sat(.537*nose+.637*line+.271*ramp(-z,.632,.839)*front));
          return mix(c,light,.268*front*bell((z+.66)/.117)*bell(u/.439));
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
          const crown=bell((z-.477)/.172)*bell((u-.529)/.476)*front;
          const cheek=bell((u-.816)/.274)*bell((z+.172)/.384);
          c=mix(c,dark,(hippo?.286:.653)*shadow+.327*orbit);
          c=mix(c,hippo?hex('#b87975'):light,.194*cheek+.26*crown);
          c=mix(c,light,(hippo?.379:.613)*ramp(-z,.391,.756)*front);
          return mix(c,dark,.211*bell((z+.414)/.11)*bell(u/.648)*front);
        }
        c=mix(c,dark,.436*orbit);
        const col=P.muzzle?hex(P.muzzle):capy?dark:light;
        c=mix(c,col,lip*(P.muzzle?.967:deer?.779:.48));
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
        const lip=otter?.048*Math.cos(13.3*u-1.81*z)+.026*Math.cos(25.1*u+z):0;
        const muzzle=ramp(-z+lip,bear?-.109:.032,.279)*ramp(u,otter?.83:.731,.391)*front;
        const chin=sp===SP.brownbear?mix(light,hex('#efc894'),.446):light;
        c=mix(c,chin,muzzle*(otter?.929:.934));
        if(otter){
          const line=bell((z-.229-.187*(u-.39))/.107)*bell((u-.584)/.196);
          c=mix(c,light,.379*line*front);
        }
        c=mix(c,dark,.281*bell((u-eyeY)/.259)*bell((z-eyeZ)/.211)*front);
      }
      if(large){
        // 自然光下面部的白须垫、两片眶斑和耳后白点会先于斑纹被读到。
        const rim=bell((u-eyeY-.019)/(eyeW*1.531))*bell((z-eyeZ+.046-.157*(u-eyeY))/(eyeH*1.927));
        const bridge=bell(u/.293)*bell((z+.078)/.219);
        const beard=ramp(-z+.094*bell((u-.238)/.281)-.136*u*u,.149,.281)*ramp(x,-.274,.472);
        const lip=bell((z+.532)/.051)*ramp(u,.576,.295);
        const side=ramp(u,.58,.859)*ramp(z,.093,-.261)*ramp(x,-.689,.071);
        c=mix(c,light,sat((tiger?.932:1.217)*rim*front+.963*beard+(snow?.739:tiger?.814:.483)*side));
        if(tiger){
          const blaze=bell(u/.247)*bell((z-.091)/.279)*front;
          const pads=bell((u-.244)/.21)*bell((z+.341)/.179)*front;
          const seam=bell(u/.071)*bell((z+.429)/.177)*front;
          const lip=bell((z+.563-.049*bell(u/.142))/.052)*ramp(u,.57,.384)*front;
          c=mix(c,mix(base,dark,.112),.647*blaze);
          c=mix(mix(c,light,.946*pads),dark,.301*seam+.228*lip);
        }
        if(tiger||snow){
          const frill=ramp(u,.643,.921)*ramp(x,.449,.032)*ramp(z,.167,-.183);
          const striae=bell((z+.004+.188*x)/.132)+.908*bell((z+.267+.237*x)/.118)+.763*bell((z+.456+.186*x)/.107);
          c=mix(c,mix(base,light,.177+.684*sat(striae)),.621*frill);
          c=mix(c,dark,.142*frill*bell((z+.139+.218*x)/.05));
          if(tiger){
            // 乳白色的鬓毛从须垫绕到耳下，末端按颊肌转向，留出深色分叉。
            const frame=ramp(u,.618,.893)*ramp(x,-.581,-.142)*ramp(x,.681,.188);
            const sweep=bell((z-.128+.451*x)/.166)+.803*bell((z+.29+.302*x)/.132);
            const nap=.082*Math.sin(18*z+4.8*x)+.051*Math.cos(23*z+8*x);
            c=mix(c,light,frame*sat(.939*sweep+nap));
            const streak=bell((z-.18-.214*bell((x+.161)/.322))/.098);
            const short=bell((z+.156+.452*x-.086*bell((x+.199)/.169))/.07);
            c=mix(c,dark,frame*sat(streak+.731*short));
          }
        }
        c=mix(c,dark,front*sat(.163*bridge+.248*lip));
        c=mix(c,light,.332*bell((u-.45)/.191)*bell((z-.461)/.09)*front);
      }
      const ruff=ramp(-z+(canine?.265:.063)*u-.154*bell((u-.471)/.228),.009,.142);
      const cream=canine?ruff*ramp(x,-.83,.42):cat?ramp(-z+.109*bell((u-.18)/.36)-.31*u*u,.022,.245)*ramp(x,.12,.73):0;
      const brow=tiger?bell((u-.483)/.219)*bell((z-.406-.139*(u-.509))/.107)*front:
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
      // 幼猪后颈从耳根后下行，两颊和胸骨托住吻端。缩小背侧枕骨开口的下折，
      // 使肩线过渡到头顶。只抬后脑，眼眶、口鼻和耳座前方沿用本物种原有坐标。
      const fill=sp.disc?.539:hippo?.415:capy?.322:hare?.139:bear?.148:tiger?.67:0;
      const nape=!rest?fill*u*u*u*Math.max(0,s):0;
      const angle=phi+u*((rest?.273:.687)*s-.316*c*c)-nape;
      const r=Math.sin(angle);
      return [Math.cos(angle),r*c,r*s];
    };
    const neck=sp.neck&&!rest,neckN=neck?sp.stripes?21:13:rest&&sp.neck?11:7;
    const upper=body.slice(16);
    let row=shoulder;
    for(let i=1;i<=neckN;i++){
      const k=i/neckN,part={kind:'head',w:k*k*(3-2*k),collar:!neck};
      row=g.ring(24,(th,j)=>{
        const c=Math.cos(th),s=Math.sin(th),[d,u,v]=radial(occ,c,s);
        const end=coord(u,v,d),start=shoulder[j],q=mix(start.p,end,k);
        const bow=Math.sin(k*Math.PI);
        if(rest&&sp.neck){
          const bend=bow*(sp===SP.alpaca?.122:sp.hump?.091:.058);
          q[2]+=bend;
          q[1]*=1-bow*(sp===SP.alpaca?.018:.153);
          q[0]-=R*bow*.08*s;
        }
        q[0]+=R*bow*(.016*sat(s)+.096*sat(-s));
        q[1]+=R*c*bow*(large?.033:rest?.034:-.034);
        q[2]-=R*bow*(sat(s)*.039+sat(-s)*.013);
        let color=mix(start.c,mask(d,u,v),k);
        color=mix(color,light,ramp(-s,.151,.903)*bow*(sp.hump?.158:pat==='point'?.06:.79));
        if(neck){
          // 鹿的枕部与喉部均圆，羚羊的颈柱更直。驼科在颈根前探，向头部回收。
          const width=deer?P.antler?.169:.118:gazelle?.086:sp.hump?P.humps===2?.144:.127:horse?.174:.166;
          const rise=sp.hump?.049:horse?.081:deer?.019:-.029;
          const drift=sp.hump?.072*Math.sin(k*TAU)+.041*bow:sp===SP.alpaca?.024*Math.sin(k*TAU):deer?-.024*bow:0;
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
            const ridge=sat(s)**3*bow,hair=.63*Math.cos(21*k+3.193*c)+.37*Math.sin(12*k-2.643*c);
            q[0]-=(P.humps===2?.038:.017)*ridge*(1+.329*hair);
            color=mix(color,dark,(.421+.223*hair)*ridge+.077*bow);
          }
          if(sp===SP.alpaca){
            // 颈毛在喉下分束，卷的方向顺着长颈向背部。最后一圈收进枕骨。
            const curl=.617*Math.cos(22*k+4*th-.61)+.383*Math.cos(15*k-5*th+1.322);
            const halo=.323+.211*sat(-s)+.466*bell((k-.629)/.149);
            const wool=(.044+.031*curl)*halo*bow;
            q[1]+=wool*c;q[0]-=wool*s;
            q[2]+=.019*bow*curl-.024*halo*sat(-s);
            color=mix(mix(color,dark,.249*bow*sat(-curl)),light,.24*sat(-s)*bow);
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
      const p2=[end[0]-R*.163,mixScalar(start[1],end[1],.375),end[2]-R*(rest?.026:sp.disc?.007:sp.blunt?.077:bear?.033:hare?.082:.311)];
      if(tiger&&!rest){
        // 肩胛最高处在耳根以后。先托起后颈，再沿枕骨切线进入头顶。
        const lift=ramp(s,-.09,.73);
        p1[2]+=a.bh*lift*(a.sit?.072:.189);
        p2[2]+=R*lift*(a.sit?.106:.272);
        p1[1]-=c*a.bw*.08;
        p2[1]+=c*.027*lift;
      }
      if(!rest&&(sp.disc||hippo||capy)){
        p1[0]=mixScalar(start[0],end[0],.396);
        p1[1]=start[1]+c*a.bw*(hippo?.18:.115);
        p1[2]=start[2]+a.bh*.027*s;
        p2[0]=end[0]-R*(hippo?.268:.219);
        p2[1]=end[1]-R*.014*c;
        p2[2]=end[2]-R*(sp.disc?.135:.197)*sat(s);
      }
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
          v.p[1]+=R*.081*c*lift;
          v.p[0]+=R*.047*Math.max(0,-s)*lift;
          v.p[2]+=R*(rest||a.sit?.058:.071)*s*lift;
          if(i>=12){
            const band=bell((k-.783-.126*s)/.042)+.863*bell((k-.886-.113*s)/.037);
            v.c=mix(v.c,dark,.875*sat(band)*side*ramp(s,-.605,.213));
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
          // 从前腿开口沿弧线进入喉部。中段保留上升斜率，防止胸口在侧面读成直角台阶。
          const p1x=neck?start[0]+a.L*(.147+.077*s):mixScalar(start[0],jut,.395),
            p2x=neck?jut-R*throat:mixScalar(start[0],jut,.718);
          const p1z=start[2]+h*(neck?.164:.221),p2z=end[2]-h*(neck?.551:.468);
          const x=b*b*b*start[0]+3*b*b*k*p1x+3*b*k*k*p2x+k*k*k*end[0];
          const z=b*b*b*start[2]+3*b*b*k*p1z+3*b*k*k*p2z+k*k*k*end[2];
          const bulk=Math.sin(k*Math.PI)*(cattle?.089:bear?.048:canine?.062:.059);
          v.p[0]=mixScalar(v.p[0],x,weight);
          v.p[1]=mixScalar(v.p[1],mixScalar(start[1],end[1],k)+c*bulk,weight);
          v.p[2]=mixScalar(v.p[2],z,weight);
          if(cow||sp.shag)v.c=mix(v.c,dark,.236*bell((k-.77)/.149)*weight);
        }
      }
    }
    scruff(a,upper);
    if(tiger&&!rest){
      // 将胸肌连到同一条喉底曲线，两侧向后收。俯头、扭头均沿既有的颈部权重转动。
      for(let d=-5;d<=5;d++){
        // 前肢开口的中间三条经线到第八圈才有实际的皮面。
        const b=Math.abs(d)>=2?8:7,end=upper.length-1;
        const begin=upper[b][18+d].p,finish=upper[end][18+d].p;
        for(let i=b+1;i<end;i++){
          const v=upper[i][18+d],k=(i-b)/(end-b),s=d/5;
          const support=ramp(Math.abs(s),.91,.078);
          const collar=bell((k-.471+.153*s*s)/.219)*ramp(k,0,.316)*ramp(1-k,0,.29);
          const feather=.643+.357*Math.sin(9*s+3*k);
          const shoulder=Math.sin(Math.PI*k)*ramp(Math.abs(s),.47,.984);
          v.p[0]=mixScalar(v.p[0],mixScalar(begin[0],finish[0],k*(1+.211*(1-k))),support);
          v.p[1]+=R*(.096*collar*s*(1-s*s)+.079*shoulder*s);
          v.p[2]=mixScalar(v.p[2],mixScalar(begin[2],finish[2],k*k*(1.27-.27*k)),support);
          v.c=mix(v.c,light,.792*collar*(1-s*s)*feather+.172*shoulder);
        }
      }
    }
    if(sp.hump)camelCoat(a,upper);
    if(rest&&(tiger||snow)){
      // 伏卧时下颌比站姿更低。原喉头连续几圈沿着相反方向卷进胸骨，折出一条尖脊。
      // 由胸下仍有支撑的截面接到枕口，不改变爪垫、下巴和鼻尖的着地点。
      const end=upper.length-1,begin=end-8;
      for(let j=14;j<=22;j++){
        const start=upper[begin][j].p,finish=upper[end][j].p,w=ramp(Math.abs(j-18),4.11,.864);
        if(finish[0]<=start[0])continue;
        for(let k=1;k<8;k++){
          const p=upper[begin+k][j].p,u=k/8;
          p[0]=mixScalar(p[0],mixScalar(start[0],finish[0],1-(1-u)**1.563),w);
          p[2]=mixScalar(p[2],mixScalar(start[2],finish[2],u*u*(3-2*u)),w*.661);
        }
      }
    }
    if(horse&&!rest){
      // 斑马的短硬鬃像一条首尾渐薄的弧。根宽、峰窄，背侧条纹继续到鬃毛。
      const crest=[];
      for(let i=8;i<upper.length-1;i++){
        const k=(i-8)/(upper.length-10),u=Math.sin(Math.PI*k),v=upper[i][6],p=v.p;
        const fade=ramp(k,.008,.171)*ramp(k,.98,.769);
        const bristle=Math.sin(i*2.819)+.524*Math.sin(i*1.461);
        const height=R*fade*(.192+.164*u+.088*bristle);
        const tangent=mixScalar(-.238,-.764,ramp(k,.139,.533));
        const root=mix(dark,base,.137),end=mix(dark,base,.196+.228*bristle*bristle);
        const row=[[-.188,-.227],[-.152,.091],[-.101,.749],[-.068,.942],[0,1.031],[.068,.969],[.107,.779],[.149,.091],[.188,-.227]].map(([d,h])=>{
          const y=d*R*(.511+.489*fade);
          const q=[p[0]+tangent*h*height,p[1]+y,p[2]+height*h*(.791-.473*k)-.009];
          return g.point(q,mix(root,end,sat(h)),v.part,.237);
        });
        if(crest.length){
          const prev=crest[crest.length-1];
          for(let q=0;q<row.length-1;q++)g.face(prev[q],row[q],row[q+1],prev[q+1]);
        }
        crest.push(row);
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
    const slices=[-.516,-.356,-.174,0,.17,.309,.426,.535,.633,.717,.778,.829,.869,.903,.93,.953,.971,.984,.993,.998];
    if(tiger)slices.splice(2,3,-.254,-.174,-.088,0,.089,.17,.243);
    for(const d of slices){
      row=g.ring(48,th=>{
        const [x,y,z]=radial(d,Math.cos(th),Math.sin(th)),q=coord(y,z,x);
        let coat=mask(x,y,z);
        if(sp.hump){
          // 额冠内只有缓起伏。侧影上看不到规则三角形的齿，短毛仍有细碎冷暖。
          const tuft=bell((x-.127)/.386)*ramp(z,.471,.868);
          const curl=.626*Math.cos(13.57*y-2.84*x)+.374*Math.sin(22.21*y+3.08*x);
          q[2]+=R*tuft*(.04+.011*curl)*(P.humps===2?1.507:1);
          coat=mix(coat,dark,tuft*(.221+.183*curl));
        }
        if(sp.wool||sp.shag){
          const angle=Math.atan2(y,x),curl=Math.cos(7*angle+3.643*z)+.326*Math.cos(11*angle-z);
          const root=hex(P.woolShade||P.dark),tip=hex(P.wool||P.base);
          const start=(sp.shag?.519:.381)+.056*curl-.101*sat(-x);
          const mass=ramp(z,start,start+.316);
          const puff=mass*(sp.shag?.183:sp===SP.alpaca?.34:.309)*(1+.249*curl);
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
        if((cat||canine)&&Math.abs(y)>.632){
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
      if(sp.disc)velvetEar(face,side);
      else if(!atelierEar(face,side))pinna(face,side);
      faceDetail(face,side);
      if(!(tiger||snow))ruff(face,side);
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
  // 逆光时先读到颊毛的外缘。耳根色、嘴边的浅毛和下颌阴影在同一条起伏里相接。
  function ruff(a,s){
    const {R,sp,cat,siam,large,dog,fox,white,desert,otter,bear,hare,coord,head,base,dark,light}=a;
    if(!(cat||large||dog||fox||white||desert||bear||hare||sp.wool)||sp===SP.lion&&a.P.mane)return;
    const plume=fox||white||desert;
    const r=white?.178:fox?.141:dog?.093:large?.113:cat?(siam?.045:.093):hare?.076:sp.wool?.078:.051;
    const count=plume?3:2;
    for(let i=0;i<count;i++){
      const f=i/(count-1),twist=Math.cos(4.24*i+.713*s);
      const z=-.051-(large?.497:.336)*f+.049*twist,k=1-.18*f+.134*twist;
      const y=.867-.071*f;
      const A=coord(s*y,z),C=coord(s*(.907-.058*f),z-.094);
      const warm=plume||dog?.726:large?.954:hare?.333:.142;
      const color=mix(base,light,(.16+.711*f)*warm);
      const root=[A[0]-.096*R,A[1]*.872,A[2]+.138*R];
      const tip=[C[0]-R*(.621+.124*twist-.069*f),C[1]+s*R*r*k,C[2]-R*r*(1.178+1.079*f-.236*twist)];
      tuft(a,root,tip,[.164,s,.238-.277*i],(.176+.031*twist-.063*f)*R,(large?.089:.059)*R,(large?.113:.069)*R,head,
        mix(color,dark,.083),mix(color,light,.146+warm*.316),false,R*(.093*twist-.008*s));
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
      const keys=[pt(-.087,.461,.596),pt(-.196,.633,.932),pt(-.372,.686,1.166),pt(-.691,.716,1.324)];
      tube(t,smoothPath(keys,2),.073,.004,k=>mix(mix(dark,light,.461),light,ramp(k,.071,.739)),m,12,
        null,k=>.004+.073*(1-k**1.297)*(1+.069*Math.cos(k*42)));
      for(const [u,h,r] of [[.287,.63,.126],[.134,.468,.103],[.069,.312,.067]]){
        const start=pt(.227,u,h-.17),end=pt(-.024,u*1.19,h+.213);
        lock(a,start,end,[0,0,1],r,.086,mix(dark,light,.079),light,.043);
      }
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
    const w=sp.disc?.364:wide?.249:sp.wool?.151:.145,z=sp.disc?-.158:hippo?-.138:-.223;
    const lip=(y,h,dx=.013)=>{const p=coord(y,h);p[0]+=R*dx;return p;};
    if(sp.disc){
      // 鼻盘有上翻的卷边、唇沟和两处真正的凹陷。鼻孔随鼻盘共用顶点。
      const center=lip(0,z),rim=mix(nose,a.light,.342),edge=mix(nose,dark,.239),pit=mix(ink,dark,.158);
      let row;
      const n=36;
      const point=(u,v,k)=>{
        const angle=Math.atan2(v,u),lobes=1+.042*Math.cos(angle*2);
        const x=u*w*lobes,h=v*.223;
        const a=(Math.abs(u)-.413)/.176,b=(v-.054-.198*(Math.abs(u)-.413))/.354;
        const rr=Math.hypot(a,b),nostril=ramp(rr,1.35,.374),roll=bell((rr-1.23)/.327);
        const line=bell(u/.104)*ramp(-v,.482,.974);
        const dx=k-.096*nostril-.019*line+.013*roll+.014*bell(v/.264)-.033*v;
        const c=mix(mix(edge,rim,ramp(k,-.039,.142)),pit,Math.max(.258*line,ramp(rr,1.129,.516)));
        return g.point([center[0]+R*dx,center[1]+R*x,center[2]+R*(h+.021*line+.066*k)],c,head,.127);
      };
      for(const [rad,k] of [[.758,-.272],[.952,-.103],[1.019,-.041],[1.042,.043],[.994,.104],[.887,.143],[.789,.143],[.718,.139],[.636,.137],[.534,.136],[.442,.135],[.338,.136],[.232,.136],[.128,.136]]){
        row=g.ring(n,th=>point(rad*Math.cos(th),rad*Math.sin(th),k),row);
      }
      const mid=point(0,0,.136);
      for(let i=0;i<n;i++)g.triangle(row[i],row[(i+1)%n],mid);
    }else if(!wide){
      let row;
      for(const u of [-.166,-.063,.016,.083,.131,.148]){
        const f=u<0?.813:u>.129?.804:1;
        row=g.ring(24,angle=>{
          const c=Math.cos(angle),s=Math.sin(angle);
          const p=lip(0,z,u*.664);
          p[1]+=R*w*f*c*(1+.248*s);p[2]+=R*.088*f*s;
          return g.point(p,mix(nose,ink,u<0?.226:.034),head,.256);
        },row);
      }
      const v=g.point(lip(0,z,.106),nose,head,0);
      for(let j=0;j<24;j++)g.triangle(row[j],row[(j+1)%24],v);
    }else if(wide){
      // 鼻翼随吻部曲面扭转，鼻孔与鼻唇沟共享面部参数，侧看也能分辨边缘。
      const [uy,vz,rx,ry,slant]=sp.hump?[.344,-.151,.114,.039,.488]:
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
            const u=uy+k*rx*c,v=vz+k*(ry*b*(sp.hump?1+.278*c:1)+slant*rx*c-(sp.hump?.022:.037)*c*c);
            const depth=sp.hump?d*(.784+.127*c):d;
            return g.point(lip(s*u,v,depth),col,head,0);
          });
          for(let i=0;i<14;i++){
            const j=(i+1)%14;
            if(!row)g.triangle(center,next[i],next[j]);else g.face(row[i],next[i],next[j],row[j]);
          }
          row=next;
        }
      }
    }
    const radius=sp.hump?.392:hippo?.614:cattle?.488:capy?.291:sp.disc?.314:wide?.417:.244;
    const h=sp.disc?-.531:hippo?-.423:capy?-.388:sp.hump?-.474:cattle?-.521:-.455;
    const shade=mix(ink,dark,.216);
    const line=[-1,-.816,-.64,-.36,-.16,0,.16,.36,.64,.816,1].map(k=>{
      const y=h+(sp.hump?.047:hippo?.043:capy?.024:cattle?.037:sp.disc?.123:.086)*k*k;
      return lip(radius*k,y+(sp.hump||sp.wool?.063:capy?.047:0)*bell(k/.277),.016);
    });
    tube(t,line,.014*R,.01*R,shade,m,5);
    if(sp.hump||sp.wool||capy)tube(t,[lip(0,sp.hump?-.213:capy?.019:-.236,.018),lip(0,h+.12,.018),line[5]],.014*R,.011*R,shade,m,5);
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
    const brush=(path,col,height=.012,feather=tiger)=>{
      const pts=smoothPath(path,3);
      let prev;
      for(const [i,[y,z,w]] of pts.entries()){
        const [a,b]=pts[Math.max(0,i-1)],[c,d]=pts[Math.min(pts.length-1,i+1)];
        const l=Math.hypot(c-a,d-b)||1;
        const row=(feather?[-1,-.657,0,.657,1]:[-1,0,1]).map(k=>{
          const progress=i/(pts.length-1);
          const width=tiger?w*(1.26-.282*progress):w;
          const u=y+k*width*(d-b)/l,v=z-k*width*(c-a)/l,p=coord(s*u,v);
          const lift=tiger?height*.737:height;
          p[0]+=R*(lift-.003*k*k);p[1]+=s*u*R*lift;p[2]+=v*R*lift;
          const adjacent=feather?paint(Math.sqrt(Math.max(0,1-u*u-v*v)),s*u,v):base;
          const softness=feather?sat(.026+.819*k**4+.061*progress+.214*bell(progress/.13)):k?.184:0;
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
      const bar=mix(dark,base,.044);
      // 额中一笔在眉心收拢。额带和眼线在两边的分叉各有偏移，避免左右复制。
      const bias=.018*s;
      if(s>0)brush([[-.066,.963,.004],[-.073,.871,.04],[-.028,.783,.025],[.016,.713,.04],[-.006,.59,.022],[.012,.527,.002]],bar,.015);
      brush([[.051,.837,.003],[.14,.849,.026],[.21,.901+bias,.042],[.229,.959-bias,.012]],bar,.018);
      brush([[s>0?.014:.11,.692,.018],[.147,.737+bias,.041],[.288,.798+bias,.023],[.377,.759,.031],[.468,.778,.003]],bar,.016);
      brush([[.024+bias,.488,.003],[.102,.539+bias,.032],[.195,.623-bias,.029],[.349,.615,.002]],bar,.016);
      brush([[.664,.708,.002],[.544,.578,.038],[.409,.532,.022],[.291,.546+bias,.001]],bar,.013);
      brush([[.258,.319,.002],[.391,.356,.036],[.52,.373,.029],[.638,.328,.002]],mix(light,base,.13),.016);
      brush([[.812,.522,.002],[.833,.325+bias,.026],[.743,.216,.039],[.644,.16,.007]],bar);
      brush([[.923,.311,.001],[.903,.189,.041],[.823,.048,.037],[.711,.011+bias,.032],[.657,.04,.001]],bar,.016);
      brush([[.96,.094,.007],[.865,-.102,.061],[.782,-.178,.039],[.682,-.17+bias,.028],[.59,-.13,.002]],bar,.017);
    }else if(cat&&(pat==='tabby'||pat==='mackerel')){
      const bar=mix(base,dark,.813);
      brush([[.013,.883,.013],[.046,.732,.037],[.104,.551+.026*s,.038],[.168,.368,.002]],bar,.013,true);
      brush([[.291,.832,.013],[.321,.689,.046],[.286,.548,.047],[.216,.411-.034*s,.002]],bar,.013,true);
      brush([[.509,.717,.002],[.464,.611,.024],[.374,.539,.019],[.328,.462,.001]],mix(bar,base,.211),.014,true);
      brush([[.905,.026,.031],[.806,-.044,.033],[.684,-.071,.001]],bar);
      brush([[.906,-.167,.028],[.804,-.199,.021],[.71,-.18,.001]],bar);
    }else if(snow){
      for(const [u,v,r] of [[.089,.617,.057],[.222,.49,.037],[.282,.714,.064],[.395,.619,.029],[.543,.606,.053],[.729,.415,.063],[.824,.262,.041],[.14,.382,.031],[.772,-.069,.045],[.86,-.129,.042]]){
        brush([[u-r,v,.002],[u-.37*r,v+r*.201,r*.726],[u+.34*r,v+.16*r,r*.782],[u+r,v,.002]],mix(dark,base,.056),.013,true);
      }
    }else if(dog){
      brush([[.265,.425,.004],[.364,.471,.066],[.461,.452,.061],[.574,.407,.003]],hex(P.brows||P.light),.017,true);
    }
    if(tiger||fox){
      const ink=mix(hex('#2b2020'),dark,.285);
      if(tiger){
        if(!a.f.closed&&!a.f.sleep)brush([[.286,.116,.013],[.292,.09,.017],[.321,.068,.01],[.349,.061,.001]],mix(ink,base,.318),.017);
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
    if(a.sp===SP.capybara||a.sp===SP.hippo){
      const hippo=a.sp===SP.hippo,stain=mix(dark,base,.438),silk=mix(base,light,.671);
      if(!hippo){
        brush([[.363,.411,.001],[.523,.482,.034],[.731,.461,.032],[.843,.359,.001]],silk,.019);
        brush([[.413,.127,.001],[.53,.086,.027],[.727,.112,.024],[.803,.171,.002]],stain,.016);
        brush([[.311,-.227,.001],[.432,-.183,.014],[.621,-.143,.009],[.744,-.122,.001]],silk,.014);
        for(let i=0;i<3;i++){
          const p=coord(s*(.307+.036*i),-.097-.055*i);p[0]+=.005;
          const q=[p[0]+.089*R,p[1]+s*R*(.361+.031*i),p[2]+R*(.031-.072*i)];
          const m=mix(p,q,.461);m[0]+=R*.076;m[2]+=R*.041;
          tube(a.t,[p,m,q],R*.009,R*.002,k=>mix(stain,silk,k*.718),MAT().flat,4);
        }
      }else{
        brush([[.377,.517,.001],[.492,.649,.027],[.66,.612,.014],[.709,.533,.002]],silk,.018);
        for(const [y,z] of [[.381,-.156],[.473,-.186],[.512,-.136],[.551,-.21]]){
          brush([[y-.021,z,.002],[y,z+.007,.019],[y+.024,z,.002]],stain,.021);
        }
      }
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
      brush([[.549,.071,.003],[.655,.035,.011],[.741,.087,.003]],mix(light,base,.758),.007);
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
  // 眼睛与眼眶共用脸部曲面。虹膜偏上、上睑压过瞳孔，下方留暖色反光。
  // 眼白只在真实露出的眼角加宽；眼线在外眼角收尖，避免套一圈黑色镜框。
  function livingEye(a,side){
    const {t,g,sp,head,coord,eyeY,eyeZ,eyeW,eyeH,tilt,R,cat,dog,snow,large,canine,pat,f}=a;
    const longFace=a.ungulate||sp.blunt,hoof=a.ungulate&&!sp.stripes,bird=sp.plan==='bird';
    const tall=cat||sp===SP.dragon||sp===SP.fox;
    // 眼睛既要在小窗读得出视线，也要在近看时有不同物种的瞳孔、眼裂和内眦。
    const hunter=large||sp===SP.fox||sp===SP.dragon,goat=sp.wool||a.deer||a.gazelle;
    const avian=sp===SP.albatross||sp===SP.seagull||sp===SP.parrot,seal=sp===SP.seal;
    const aquatic=sp===SP.octopus||seal,small=sp.plan==='round'||sp.plan==='upright';
    const iris=hex(pat==='point'||a.tiger&&a.P?.breed==='white'?'#75b9ce':snow?'#78bdb5':cat?(pat==='mackerel'||pat==='tux'?'#69ad84':'#9fb966'):
      large||sp===SP.fox?'#e2a154':sp===SP.parrot?'#dcaa63':bird?'#b78054':sp===SP.dragon?'#5fbba7':
      aquatic||sp===SP.arcticfox?'#7ba5bf':a.bear||a.otter?'#9d6541':goat?'#b89260':'#b1794a');
    const pupil=hex('#211a29'),ink=hex('#2f2228'),inkWarm=hex('#674038'),sky=hex('#aac5dc');
    const sclera=hex('#fff4df'),amber=mix(iris,hex('#ffe8a8'),.571),shine=hex('#fff8e8');
    // 眼型在各自头部的切面上定。短鼻梁的外侧下落快，相同的经纬差并不等长，
    // 俯视近岸时还会叠加透视拉伸。动物转身时形状不随相机改变，眨眼和高光共用校正。
    // 正面眼眶本就因侧倾缩短。保留正看时的饱满感，让海獭与北极熊的眼裂宽度不同。
    const opening=sp.disc?1.184:a.tiger?1.561:sp===SP.polarbear?1.473:sp===SP.brownbear?1.417:
      sp===SP.marmot?1.246:sp===SP.otter?1.231:sp===SP.hippo?1.291:sp===SP.capybara?1.313:
      sp===SP.hamster?1.269:sp===SP.meerkat?1.254:sp===SP.hedgehog?1.193:
      sp===SP.parrot?1.157:sp===SP.seagull?1.164:sp===SP.albatross?1.256:0;
    const half=f.half?.421:1,local=longFace||opening;
    const arc=local?sub(coord(eyeY+.032,eyeZ),coord(eyeY-.032,eyeZ)):[0,0,0];
    const up=local?sub(coord(eyeY,eyeZ+.032),coord(eyeY,eyeZ-.032)):[0,0,1];
    let shear=longFace?Math.max(-.838,Math.min(.838,arc[2]/Math.max(.003,up[2]))):0;
    let width=longFace?Math.min(eyeW,eyeW*.087*R/(Math.hypot(...arc)||1)):eyeW*(large?1.047:cat?1.016:1.065);
    let height=longFace?eyeH*Math.min(1.25,.068*R/Math.max(.004,sp.blunt?Math.hypot(...up):up[2])):eyeH*(large||dog?1.052:.993);
    if(opening){
      const rise=Math.hypot(...up),skew=(arc[0]*up[0]+arc[1]*up[1]+arc[2]*up[2])/Math.max(.00001,rise*rise);
      // 河马和水豚高眼位的眶骨侧转大。彻底拉直会把正面表情翻成锐角。
      const relax=sp.blunt?.486:sp.disc?.682:a.bear?.47:bird?.863:.654;
      shear+=(Math.max(-.681,Math.min(.681,skew))-shear)*relax;
      const span=Math.hypot(arc[0]-shear*up[0],arc[1]-shear*up[1],arc[2]-shear*up[2]);
      const fit=Math.max(.684,Math.min(1.068,Math.sqrt(opening*rise*height/Math.max(.00001,span*width))));
      width*=fit;
      height*=Math.min(1.255,1/fit);
    }
    const slant=tilt*(large?.81:canine?.682:longFace?.65:.511);
    const align=longFace?.707:sp===SP.octopus?.574:.451;
    const spot=(u,v,h=0)=>{
      const z=eyeZ+height*(v*half-.233*(1-half)*sat(1-u*u)+slant*u)-shear*width*u;
      const p=coord(side*(eyeY+width*u),z);
      p[0]+=R*h*(longFace?.757:.913);p[1]+=side*R*h*align;return p;
    };
    if(f.sleep||f.closed){
      const lid=[-1,-.61,-.18,.26,.713,1].map(u=>spot(u,.292*(u*u-1),.019));
      tube(t,lid,R*.017,R*.002,ink,MAT().flat,6,null,k=>R*(.006+.028*Math.sin(k*Math.PI)**.634));
      return;
    }
    // 转动眼珠时，外眼眶、睫毛和眼白外缘不跟着滑动。飞禽等循环关键帧在模板中取样。
    const optical=t.rig?{kind:'pupil',w:1,side,width:width*R,height:height*R}:head;
    const look=t.rig?0:Math.sin(f.phase)*side*(bird?.078:.046);
    const lift=t.rig?0:Math.sin(f.phase)*.033;
    const cx=-.068+look,cy=(bird||sp.plan==='round'||sp.plan==='upright'?.048:.078)+lift;
    const shape=a.tiger?.259:large?.416:sp===SP.fox?.46:canine?.312:goat?.342:hoof?.328:cat?.247:avian?.224:small?.112:.168;
    const lens=(u,v)=>.018+(longFace?.04:aquatic?.046:large?.044:dog?.052:.06)*(1-u*u-.949*v*v);
    const pin=(u,v,col,h=0,part=optical)=>g.point(spot(u,v,lens(u,v)+h),col,part,0);
    const m=28,center=pin(cx,cy,mix(pupil,sky,.013));
    const diameter=goat?.591:hoof?.563:sp===SP.fox?.313:cat?.416:tall?.329:large?.411:avian?.463:seal?.599:.537;
    let prev;
    for(let k=0;k<=11;k++){
      const row=g.ring(m,th=>{
        const c=Math.cos(th),s=-Math.sin(th)*side;
        const inn=k<3,irisBand=k<7;
        let u,v;
        if(inn){
          const r=k===0?.73:k===1?.951:1;
          u=cx+diameter*r*c;
          v=cy+r*s*(goat?.302:hoof?.364:tall?.701:large?.548:avian?.469:seal?.64:.582);
        }else if(irisBand){
          const r=(k===3?.608:k===4?.705:k===5?.756:.804)*(dog||cat||small?.953:1);
          u=cx+r*c*(tall?.927:hoof?1.049:.987);
          v=cy+r*s*(tall?1.079:1);
        }else{
          const r=k===7?.927:k===8?.967:k===9?1:k===10?1.057:1.147;
          u=r*c;
          v=r*s*(1-shape*c*c)+.038*(1-c*c);
        }
        // 上眼睑遮住虹膜上沿。视线偏向一侧时须留出另一侧眼白。
        if(irisBand){
          const arc=Math.sqrt(Math.max(0,1-u*u))*(1-shape*u*u);
          v=Math.max(-arc*.843,Math.min(arc*.949,v));
        }
        const bright=ramp(-v,-.621,.643),cool=bell((v-.326)/.201)*bell((u-.166*side)/.541);
        const lower=bell((v+.598)/.243);
        let color;
        if(inn){
          color=mix(pupil,inkWarm,.263*bright);
          color=mix(color,sky,.157*cool);
        }else if(k<5){
          const fibre=.055*Math.cos(th*13+side)*bright;
          color=mix(ink,iris,sat((hunter||cat?.293:.148)+.809*bright+fibre));
          color=mix(color,amber,lower*(k===3?.344:.528)*(seal?.419:1));
        }else if(k===5)color=mix(ink,iris,.238+.476*bright);
        else if(k===6)color=mix(ink,inkWarm,.586*bright);
        else{
          const top=ramp(v,-.117,.639),angle=ramp(u,-.326,.835);
          const white=ramp(-v,-.561,.144)*(.449+.483*angle+.404*lower)*(hunter?.617:avian?.704:sp.disc?1.102:small||cat||dog||sp===SP.chick?1.057:.863);
          if(k===7)color=mix(ink,sclera,sat(white));
          else if(k===8)color=mix(ink,sclera,sat(white*.914));
          else if(k===9)color=mix(ink,mix(inkWarm,sclera,.364),.922*(1-top));
          else if(k===10)color=mix(ink,mix(a.base,inkWarm,.162),1-top*.98);
          else color=a.base;
        }
        if(irisBand)return pin(u,v,color);
        const h=k===11?-.014:k===10?.009:k===9?.019:.018;
        return g.point(spot(u,v,h),color,head,0);
      });
      if(prev)g.link(prev,row);
      else for(let j=0;j<m;j++)g.triangle(center,row[(j+1)%m],row[j]);
      prev=row;
    }
    if(!f.half){
      // 同一光源在两眼同向。大光斑略带天色，另留一个细小反光点。
      const wide=hunter||avian?.164:small||seal?.229:.192,subtle=bird||small||cat;
      const marks=[[-.21*side,.247,wide,wide*.884,shine],[.31*side,-.374,.077,.084,subtle?shine:sky]];
      if(subtle)marks.push([.109*side,.481,.069,.043,sky]);
      for(const [x,y,rx,ry,paint] of marks){
        const u=cx+x,v=cy+y;
        const mid=pin(u,v,paint,.011),glint=g.ring(12,th=>pin(u+rx*Math.cos(th),v+ry*side*Math.sin(th),paint,.011));
        for(let i=0;i<12;i++)g.triangle(mid,glint[i],glint[(i+1)%12]);
      }
    }
    // 上眼线随表面逐渐加厚又收尖，不再画完整黑圈。
    const lid=[-.931,-.69,-.284,.168,.493,.787,.942,1.135].map(u=>{
      const v=.961*Math.sqrt(Math.max(0,1-u*u))*(1-shape*u*u)+.063+(hunter?.262:.398)*sat(u-.861);
      return spot(u,v,u>1?.009:.024);
    });
    tube(t,lid,.005,.001,ink,MAT().flat,5,null,k=>R*(.002+.021*Math.sin(k*Math.PI)**.63)*(longFace?.816:hunter?.906:1));
    if(sp.hump){
      // 朝外卷的长睫根部贴在上睑，不越过虹膜。轻闭眼时随眼眶轮廓落下来。
      for(const u of [.398,.619,.744]){
        const v=.976*Math.sqrt(1-u*u)*(1-shape*u*u);
        const b=spot(u,v,.022),a=spot(u+.084,v+.077,.039),q=spot(u+.174,v+.093,.072);
        const lift=bell((u-.623)/.239);
        a[1]+=side*R*(.014+.011*lift);q[1]+=side*R*(.031+.02*lift);
        q[2]+=R*(.017+.024*lift);tube(t,[b,a,q],R*.011,R*.001,ink,MAT().flat,5);
      }
    }else if(hoof){
      for(const u of [.643,.833]){
        const b=spot(u,.893*Math.sqrt(1-u*u),.034),q=spot(u+.287,.948*Math.sqrt(1-u*u)+.237,.052);
        q[1]+=side*R*.027;
        tube(t,[b,q],R*.014,R*.001,ink,MAT().flat,5);
      }
    }
  }
  // 耳屏、耳轮和内耳是同一张折返的皮。耳尖有圆角，迎光面留一圈浅毛。
  const sculptNames=new Map(Object.entries(SP).map(([name,spec])=>[spec,name]));
  // 同一批 Blender 控制笼只在生成毛色模板时解码一次。耳根随头，耳尖保留独立的抖动。
  // 几何由工具离线成形，茸毛的分区留在三角面上。邻面共用同一根耳廓，不能按面切出硬色块。
  // 仅为交界点记录相邻分区的权重。左右耳、睁闭眼和不同毛色共用这张小表。
  const earZones=new WeakMap();
  function blendEar(f,values,n){
    let border=earZones.get(f);
    if(!border){
      const labels=values.length,first=new Int16Array(n).fill(-1),shared=new Set();
      const count=new Uint8Array(n*labels);
      for(let i=0;i<f.length;i+=4){
        const color=f[i+3];
        for(let k=i;k<i+3;k++){
          const v=f[k];
          if(first[v]<0)first[v]=color;
          else if(first[v]!==color)shared.add(v);
          count[v*labels+color]++;
        }
      }
      const packed=[];
      for(const j of shared){
        let sum=0;
        for(let i=0;i<labels;i++)sum+=count[j*labels+i];
        for(let i=0;i<labels;i++)if(count[j*labels+i])packed.push(j,i,count[j*labels+i]/sum);
      }
      border=new Float32Array(packed);earZones.set(f,border);
    }
    const color=new Array(n);
    for(let i=0;i<border.length;i+=3){
      const out=color[border[i]]||=[0,0,0],v=values[border[i+1]],a=border[i+2];
      out[0]+=a*v[0];out[1]+=a*v[1];out[2]+=a*v[2];
    }
    return color;
  }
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
    const colors={fur,tip,halo:mix(fur,soft,shade?.74:a.large?.147:.372),shadow:a.cow&&P.patch?hex(P.patch):mix(fur,dark,.64),
      bowl:a.large?mix(inner,tip,.391):mix(inner,soft,.175),well:mix(inner,tip,sp.disc||sp===SP.cow?.117:a.large?.64:.319),ridge:mix(inner,light,a.large?.27:.46),
      down:a.tiger||a.snow?mix(mix(soft,inner,.412),tip,.291):mix(soft,fur,.145),tuft:mix(fur,soft,sp===SP.fox?.55:.273),root:mix(fur,dark,.207),cheek:mix(fur,soft,.577)};
    if(a.tiger||a.snow){
      // 耳边缘朝向耳腔的短毛原先整绺用浅色，侧视从深耳背伸出白色铆点。
      colors.root=mix(tip,fur,.044);colors.tuft=mix(tip,fur,.213);
    }
    const col=palette.map(p=>colors[p.name]||base),tips=new Array(19);
    const points=new Array(n),normals=new Array(n);
    // 离线耳廓的“黑尖”和“白绒”原来整面切色。按耳背局部椭圆混合，外缘保留短毛色。
    const spot=blendEar(f,col,n);
    const roundedTip=sp===SP.hippo||sp===SP.capybara;
    const high=({cat:1.31,dog:1.41,fox:1.58,arcticfox:1.23,fennec:2.04,rabbit:2.39,arctichare:2.35,
      zebra:1.43,alpaca:1.83,camel:.887,hippo:1.021,capybara:.964,otter:.476,lion:1.178,tiger:1.026,
      snowleopard:1.041,brownbear:1.143,polarbear:.978})[species]||1;
    const span=({deer:1.613,antelope:1.176,cow:1.684,yak:1.553,pig:1.24,sheep:1.396,dragon:1.534})[species]||1;
    const fold=a.rest&&!horizontal?(sp===SP.arctichare?.809:a.hare?(side>0?1.184:1.061):sp===SP.fennec?.643:a.canine||a.cat?.369:.149):0;
    const droop=a.rest&&horizontal?-.24:0;
    for(let i=0,j=0;i<n;i++,j+=6){
      let x=v[j],y=v[j+1],z=v[j+2];
      let nx=v[j+3],ny=v[j+4],nz=v[j+5];
      if(sp.hump){
        // 驼耳的耳根着在颞骨后，短圆耳轮略向前转。保留耳内软毛，以逆转置修正法线。
        const w=P.humps===2?.829:.787,h=P.humps===2?.902:.863,u=(z-.36)/.527;
        x+=.134*(x+.264)+.103*(y-.467)+.151*(z-.36);
        y=.467+(y-.467)*w;z=.36+(z-.36)*h*(1+.216*(1-u));
        nx/=1.134;
        [nx,ny,nz]=nrm([nx,(ny-.103*nx)/w,(nz-.151*nx)/(h*(1.216-.432*u))]);
      }
      const angle=fold*ramp(z,.218,.358); // 颊毛保留头部绑定
      const c=Math.cos(angle),s=Math.sin(angle),d=Math.cos(droop),e=Math.sin(droop);
      const p=(x+.093)*c-(z-.451)*s-.093,h=(x+.093)*s+(z-.451)*c;
      const pin=a.otter?ramp(y,.76,1.01):0;
      const ear=a.large||a.bear;
      const size=a.tiger?-.023:a.snow?.052:a.lion?-.027:a.bear?-.032:0;
      const cup=ear?1+size:1;
      const q=points[i]=at(p+.051*pin+(ear?.141*(y-.76):0),
        side*((y-.531)*d*cup-h*e+.531+.032*pin+size),.451+h*d+(y-.531)*e+.122*pin-(ear?.084*h:0));
      const u=nx*s+nz*c;
      normals[i]=[nx*c-nz*s,side*(ny*d-u*e),u*d+ny*e];
      if(roundedTip){
        // 水边两种圆耳的耳背由短绒渐深到栗色尖端。内侧保留摇曳时透出的暖耳窝。
        const t=z/high+.082*(y-.73),curl=ramp(t,.555,1),inner=ramp(nx,.171,.81);
        const rear=mix(fur,mix(dark,fur,.138),curl);
        if(!inner)spot[i]=rear;
        else if(t>.812)spot[i]=mix(spot[i]||colors.well,mix(dark,fur,.117),ramp(t,.812,.987));
      }
      if((a.tiger||a.snow)&&nx<-.186&&x<(a.tiger?-.392:-.361)){
        const v=(z-(a.tiger?.726:.746))/.183,du=(y-(a.tiger?.886:.797))/(a.tiger?.232:.214);
        // 耳背留虎的白斑。下缘顺耳廓收束，外侧透出一圈深褐绒毛。
        const h=a.tiger?(du+.211*v+.111*v*v+.049*side)*(.996+.182*sat(-v)):du+.116*v;
        const r=Math.sqrt(h*h+v*v*(a.tiger?1.217:1));
        const white=mix(light,base,.042+.123*ramp(r,.407,1.118));
        const edge=mix(tip,fur,.051+.101*ramp(v,.24,1.72));
        spot[i]=a.tiger?mix(edge,mix(white,base,.112),ramp(r,1.238,.544)*ramp(nx,-.423,-.919)):
          mix(edge,white,ramp(r,1.189,.648)*ramp(nx,-.413,-.857));
      }
      const w=horizontal?(y-.579)/(span-.579):(z-.356)/(high-.356);
      const k=Math.round(sat(w)*18);
      t.rig.tags.set(q,k?(tips[k]||=( {kind:'ear',w:k/18,side} )):head);
    }
    // 负手性一侧同时反转面绕序与法线的侧向分量。
    for(let j=0;j<f.length;j+=4){
      const i=f[j],b=f[j+(side>0?1:2)],c=f[j+(side>0?2:1)],color=col[f[j+3]];
      push(t,points[i],points[b],points[c],normals[i],normals[b],normals[c],
        spot?.[i]||color,spot?.[b]||color,spot?.[c]||color,MAT().flat);
    }
    return true;
  }
  // 耳根藏在额骨后，耳缘外翻，耳尖顺重力向前垂。耳廓独立控制，
  // 不再把直立状态下的褶线压成横向亮条。
  function velvetEar(a,side){
    const {g,at,base,dark,light,P,rest}=a;
    const skin=hex(P.inner||'#cf8f8a'),crease=mix(skin,hex('#8f504b'),.34);
    let last;
    const cuts=[[-.221,.491,.462,.121,.133],[-.172,.614,.643,.279,.144],
      [-.137,.754,.788,.303,.139],[-.088,.912,.849,.271,.121],
      [.009,1.034,.802,.212,.101],[.122,1.111,.708,.151,.076],
      [.231,1.139,.574,.087,.052],[.27,1.124,.501,.027,.021],[.264,1.116,.481,.002,.002]];
    const rows=smoothPath(cuts,2);
    for(const [j,[x,y,z,w,h]] of rows.entries()){
      const t=j/(rows.length-1),fold=ramp(t,.21,.72),part={kind:'ear',w:t,side};
      last=g.ring(24,th=>{
        const s=Math.sin(th),c=Math.cos(th);
        const lip=bell((Math.abs(s)-.798)/.163),face=ramp(c,.09,.541);
        const concha=face*ramp(t,.019,.31)*ramp(t,.816,.456);
        const broad=w*s,depth=h*(c-.932*concha*bell(s/.588)+.269*lip);
        const q=at(x+depth-broad*(.061+.727*fold),
          side*(y+broad*(.577-.961*fold)+depth*(.09+.697*fold)),
          z-broad*(.901-.61*fold)-.025*side*t-(rest?.094*t:0));
        const hue=mix(mix(base,dark,.161*sat(-c)),mix(skin,crease,.63*bell(s/.43)),concha);
        return g.point(q,mix(hue,light,.259*lip*face+.176*sat(-s)*Math.sin(t*Math.PI)),part,.436);
      },last);
    }
    const tip=g.point(mix(last[0].p,last[12].p,.5),base,{kind:'ear',w:1,side},0);
    for(let i=0;i<last.length;i++)g.triangle(last[i],last[(i+1)%24],tip);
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
      sp.hump?[-.342,.468,.293,-.431,.786,.796,.214,.165]:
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
    // 大型斑纹猫科耳背的白斑是弧面的软边椭圆。只在白斑两侧加环，避免四块硬色在背面拼成十字。
    const spotted=tiger||snow,n=spotted?24:20;
    const rows=spotted?[0,.12,.245,.351,.414,.476,.537,.597,.666,.734,.797,.864,.93,.975,1]:
      [0,.12,.245,.369,.492,.613,.737,.84,.919,.975,1];
    let row;
    for(const u of rows){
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
        if(spotted&&c<0){
          const v=(u-.607-.032*s*side)/.217,h=(s-.039*side)/.694;
          const edge=Math.sqrt(v*v+h*h);
          const root=.237*ramp(u,.511,.211)+.162*ramp(c,-.714,-.016);
          const fur=mix(light,base,.072+.149*ramp(edge,.447,1.124));
          color=mix(mix(dark,base,root),fur,ramp(edge,1.172,.626));
        }
        return g.point(q,color,part,.312);
      };
      if(!u){row=g.ring(n,fn);continue;}
      if(u===1){
        const tip=fn(0);
        for(let j=0;j<n;j++)g.triangle(row[j],row[(j+1)%n],tip);
      }else row=g.ring(n,fn,row);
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
    const noseY=cat?.123:tiger?.223:large?.194:bear?.246:dog?.19:otter?.189:a.fox?.154:sp===SP.hamster?.094:sp===SP.marmot?.185:.123;
    const noseZ=cat?-.201:large?-.21:bear?-.182:dog?-.188:canine?-.189:-.218;
    const pigment=cat?mix(color,ink,.298):large?mix(color,ink,lion?.671:tiger?.356:.51):color;
    // 鼻头上缘收束到同一个顶点，避免俯视时看到鼻梁从顶圈里露出。
    const section=[[-.791,.073,.051,.059],[-.647,.382,.109,.312],[-.441,.659,.136,.419],
      [-.181,.921,.176,.522],[.039,1.019,.181,.571],[.226,1.02,.165,.542],
      [.393,.909,.136,.473],[.509,.689,.117,.397],[.583,.354,.109,.219],[.611,.149,.098,.091]];
    const count=large||bear?32:22;
    let row,bottom;
    for(const [z,w,dx,rr] of section){
      row=g.ring(count,theta=>{
        const c=Math.cos(theta),s=Math.sin(theta),scale=R*noseY;
        const p=coord(w*s*noseY,noseZ+z*noseY*(large?.872:bear?.874:1)-.017);
        const nostril=bell((Math.abs(s)-.644)/.221)*bell((z+.143-.189*Math.abs(s))/.317)*ramp(c,.047,.671);
        p[0]+=scale*(dx+rr*c-.083*s*s*w-.018-.269*nostril);
        let col=mix(pigment,ink,.362*sat(-z));
        col=mix(col,hex('#fff3ea'),.268*sat(c)*sat(z*2));
        col=mix(col,mix(ink,hex('#190f1b'),.679),.978*nostril);
        return g.point(p,col,head,.192);
      },row);
      if(!bottom)bottom=row;
    }
    for(const [ring,top] of [[bottom,false],[row,true]]){
      const q=coord(0,noseZ+(top?.626:-.802)*noseY*(large?.872:bear?.874:1)-.017);
      q[0]+=R*noseY*(top?.082:.037);
      const v=g.point(q,top?mix(pigment,hex('#fff3ea'),.142):mix(pigment,ink,.421),head,0);
      for(let j=0;j<count;j++){
        const k=(j+1)%count;
        if(top)g.triangle(ring[j],ring[k],v);else g.triangle(ring[k],ring[j],v);
      }
    }
    const line=(y,z,h=.014)=>{
      const q=tiger?skinAtWhisker(a.muzzleRows,y,z):coord(y,z);
      q[0]+=R*h*(tiger?.548:1);return q;
    };
    const seam=noseZ-(cat?.146:large?.262:dog?.249:otter?.181:bear?.314:.216);
    const groove=tiger?[noseZ-.025,-.303,-.369,-.415,seam].map(z=>line(0,z)):
      [line(0,noseZ-.025),line(0,seam)];
    tube(t,groove,R*.016,R*.012,ink,m,5);
    for(const s of [-1,1]){
      const width=cat?.275:dog?.413:otter?.346:tiger?.464:large?.434:bear?.388:hare?.223:.291;
      const bends=tiger?[[0,0],[.098,-.011],[.215,-.04],[.413,-.067],[.572,-.08],[.766,-.064],[.922,-.032],[1,.008]]:
        large?[[0,0],[.182,-.032],[.47,-.046],[.701,-.056],[.926,-.027],[1,.008]]:
        bear?[[0,0],[.295,-.022],[.661,-.027],[.889,-.011],[1,.011]]:
        dog?[[0,0],[.295,-.051],[.661,-.049],[.889,.021],[1,.117]]:
        otter?[[0,0],[.151,-.028],[.47,-.044],[.781,-.022],[1,.038]]:
        hare?[[0,0],[.166,-.039],[.451,-.061],[.718,-.057],[1,-.031]]:
        a.fox?[[0,0],[.281,-.047],[.578,-.052],[.821,-.026],[1,.082]]:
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
          const root=mix(dark,hex('#463439'),.32),tip=mix(light,base,.21);
          tube(t,[begin,mid,target],R*.0073,R*.0019,h=>mix(root,tip,.211+.607*h),m,4);
        }
      }
    }
  }
  const sculpted=new Set(anatomy.keys());
  function wings(t,P,z,f,dragon=false){
    // 从前臂、腕骨和指骨之间张开两层有弧度的翼膜。外侧翼指较长，拇指向前弯出小钩。
    const base=hex(P.base),dark=hex(P.wing||P.dark),light=hex(P.light),m=MAT().flat;
    const fruit=P.breed==='fruit',membrane=dragon?mix(dark,light,.368):mix(dark,hex(P.inner),fruit?.391:.27);
    const bone=dragon?mix(base,light,.197):mix(base,dark,.196);
    for(const side of [-1,1]){
      const g=skin(t),span=f.sleep?.551:dragon?.92:f.flying?fruit?1.204:1.289:fruit?.924:1;
      const flap=dragon?0:(f.flying?.617:f.walk?.202:.074)*Math.sin(f.phase);
      const at=(x,y,h)=>{
        const reach=(y-.112)*span;
        if(dragon)return [x,side*(.112+reach),z+h];
        if(!f.flying){
          const fold=f.sleep?1.286:f.walk?.636:fruit?1.09:1.032;
          const fan=fold*ramp(y,.14,.652);
          return [x-reach*Math.sin(fan),side*(.112+reach*Math.cos(fan)),z+h+flap*reach-.163*reach*reach];
        }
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
            const vein=bell((v-.261-.167*u)/.077)*ramp(u,.213,.628);
            const tone=mix(membrane,dark,.534*(1-r)+.191*(1-u)+.121*vein);
            row.push(g.point(q,mix(tone,light,(dragon?.314:.236)*r*u**3),null,.098));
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
  function quills(t,sp,P,center,rx,ry,rz,f){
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
      if(f&&!f.sleep){
        const wave=Math.sin(f.phase+.917*x-.361*y);
        v[0]+=wave*(porcupine?.026:.012)*sat(z+.31);
        v[2]+=wave*(porcupine?.044:.016)*sat(z+.31);
      }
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
    // 同一点可能有不同颜色或法线，双面羽片和眼睑褶口的共享坐标须只转一次。
    const normalSeen=new Set();
    for(let i=from;i<t.P.length;i++){
      const p=t.P[i],n=t.N[i],w=ramp((p[2]-z)/r,-1.17,-.519)*(upperOnly?ramp((p[0]-x)/r,-1.19,-.063):1);
      if(!w)continue;
      const c=Math.cos(w*yaw),s=Math.sin(w*yaw),b=Math.cos(w*pitch),d=Math.sin(w*pitch);
      const u=p[0]-x,v=p[1],h=p[2]-z;
      if(t.ids.get(p)===i){p[0]=x+c*(b*u-d*h)-s*v;p[1]=s*(b*u-d*h)+c*v;p[2]=z+d*u+b*h;}
      if(normalSeen.has(n))continue;
      normalSeen.add(n);
      const a=n[0],e=n[1],f=n[2];
      n[0]=c*(b*a-d*f)-s*e;n[1]=s*(b*a-d*f)+c*e;n[2]=d*a+b*f;
    }
  }
  // 体型较小的伙伴沿竖直方向从躯干收至下颌，胸口、耳下、后脑共享纵向经线。
  // 下腹一条共边分出左右后肢。外侧由髋带逐渐收至踝骨，脚掌和脚趾在同一接地面。
  // 单脚承重的半程，单位与骨骼相同。关键姿势和里程反解从同一份骨架尺寸取值。
  function stepReach(sp){
    if(sp.plan==='bird')return sp===SP.penguin?.044:sp===SP.seagull?.092:.068;
    if(sp.plan==='upright'||sp===SP.marmot)return sp===SP.monkey?.124:sp===SP.meerkat?.103:.078;
    if(sp.plan==='round')return sp===SP.porcupine?.061:.052;
    return 0;
  }
  function hindpaws(a,hem){
    const {t,g,sp,P,f,base,dark,light,monkey,marmot,sentinel,hamster}=a;
    const seam=[],rear=hem[16],front=hem[0],height=front.p[2];
    const heel=hamster?.04:marmot?.143:monkey?-.028:sentinel?.022:.041;
    const pad=hamster?.071:marmot?.089:monkey?.073:.078;
    const palm=hex(P.paw||P.base),toe=mix(palm,light,monkey?.163:hamster?.241:.117);
    for(let j=1;j<8;j++){
      const k=j/8,p=mix(front.p,rear.p,k);
      p[2]-=height*.198*Math.sin(k*Math.PI);
      seam.push(g.point(p,mix(front.c,rear.c,k),null,.399));
    }
    for(const side of [-1,1]){
      const upper=side>0?[...hem.slice(0,17),...seam.slice().reverse()]:[...hem.slice(16),hem[0],...seam];
      const y=side*(sentinel?.096:marmot?.164:hamster?.126:.124);
      const sw=f.walk?Math.sin(f.phase)*side*stepReach(sp):0;
      const lift=f.walk?sat(Math.cos(f.phase)*side)*(monkey?.058:sentinel?.048:.038):0;
      const arc=[[0,.418,1.263,.774],[.049,.611,1.741,.963],[.143,.59,1.831,1.092],
        [.283,.311,1.436,1.041],[.464,-.051,.974,.829],[.663,-.082,.976,.861],
        [.814,.086,1.183,1.023],[.912,.074,1.339,1.108]];
      const H=Math.min(height,.244),n=upper.length;
      let row;
      for(const [i,[u,fwd,r,w]] of arc.entries()){
        const weight=ramp(u,.332,.943);
        row=g.ring(n,theta=>{
          const phi=theta-Math.PI/6+(side<0?Math.PI:0),c=Math.cos(phi),s=Math.sin(phi);
          const toes=ramp(u,.439,.121)*sat(c)*Math.cos(11.9*s);
          const x=mixScalar(heel+pad*fwd+sw,front.p[0]*.38+rear.p[0]*.127,weight);
          const y0=mixScalar(y,y*.867,weight);
          const ankle=H*u+lift*ramp(u,.924,.243);
          const p=[x+pad*(r*c+.127*toes),y0+w*s*pad,ankle+.007*sat(toes)*ramp(u,0,.116)];
          const root=mix(base,dark,.148*sat(-s*side));
          const col=mix(mix(palm,toe,.469+.459*toes),root,ramp(u,.161,.671));
          return g.point(p,col,null,i?.694:0);
        },row);
        if(!i){
          const bottom=g.point([heel+sw+.44*pad,y,lift],mix(palm,dark,.371),null,0);
          for(let j=0;j<n;j++)g.triangle(bottom,row[(j+1)%n],row[j]);
        }
      }
      g.link(row,upper);
      const reach=hamster?.057:.074;
      for(let j=-1;j<=1;j++){
        const x=heel+sw+pad*(1.904-.137*j*j),y0=y+j*pad*.471;
        const h=lift+Math.min(.032,H*.212);
        const end=[x+reach*.729,y0+.017*j,lift+.011];
        tube(t,[[x-.041,y0,h],[x+.021,y0+.007*j,h*.781+.219*lift],end],
          pad*.306,pad*.106,k=>mix(palm,toe,k),MAT().flat,7);
      }
    }
  }
  // 小兽的上臂与胸腔共边。肩窝边缘向肘、腕和掌心连续放样，截面随弯曲
  // 平行移动。毛色、关节和掌骨用同一组骨点，收手时不再从身体里伸出一截圆管。
  function forepaw(a,grid,joint,side){
    const {t,g,P,f,base,dark,light,monkey,marmot,sentinel,hamster,offset}=a;
    const {low,high,start,width}=joint;
    const angle=side*TAU*(start+width/2)/32;
    const left=side>0?start:32-start-width,right=left+width;
    let edge=[];
    for(let j=left;j<right;j++)edge.push(grid[low][j]);
    for(let i=low;i<high;i++)edge.push(grid[i][right]);
    for(let j=right;j>left;j--)edge.push(grid[high][j]);
    for(let i=high;i>low;i--)edge.push(grid[i][left]);
    const center=[0,0,0],n=edge.length;
    for(const v of edge)for(let j=0;j<3;j++)center[j]+=v.p[j]/n;
    const yaw=[Math.cos(angle),Math.sin(angle),0],A=[yaw[1],-yaw[0],0];
    let B=cross(yaw,A),s=0,c=0;
    const dot=(p,q)=>p[0]*q[0]+p[1]*q[1]+p[2]*q[2];
    for(let i=0;i<n;i++){
      const p=sub(edge[i].p,center);
      const d=Math.atan2(dot(p,B),dot(p,A))-TAU*i/n;
      s+=Math.sin(d);c+=Math.cos(d);
    }
    const phi=Math.atan2(s,c),swing=f.walk?side*Math.sin(f.phase):0;
    const bend=f.walk?0:Math.sin(f.phase+.526*side),curl=f.walk?0:Math.cos(f.phase-.291*side);
    const relax=f.sit?.48:1;
    // 肘、前臂、腕、掌骨、指根。小猴的手背朝外，獴把双手收在胸前，仓鼠会搓爪。
    const arc=monkey?
      [[.046,.253,.529,.081],[.038,.283,.461,.071],[.079,.281,.409,.062],
       [.166,.267,.387,.069],[.235,.218,.373,.047],[.279,.171,.364,.056],[.316,.137,.341,.046]]:
      sentinel?
      [[.072,.177,.772,.061],[.119,.173,.713,.053],[.171,.147,.687,.046],
       [.202,.127,.659,.049],[.226,.109,.627,.038],[.242,.081,.594,.046],[.241,.069,.561,.038]]:
      marmot?
      [[.151,.298,.427,.084],[.21,.291,.381,.076],[.268,.245,.379,.079],
       [.317,.191,.399,.076],[.343,.139,.416,.058],[.372,.091,.419,.063],[.39,.057,.401,.048]]:
      hamster?
      [[.264,.189,.212,.061],[.292,.167,.183,.059],[.319,.146,.177,.05],
       [.344,.114,.187,.051],[.356,.092,.193,.033],[.368,.07,.199,.037],[.379,.042,.193,.029]]:
      [[.144,.244,.401,.069],[.18,.227,.353,.065],[.223,.204,.327,.056],
       [.251,.171,.317,.064],[.277,.132,.309,.044],[.293,.099,.304,.053],[.306,.072,.283,.041]];
    const hand=hex(P.paw||P.light),paw=mix(hand,monkey?light:dark,monkey?.287:hamster?.074:.317);
    const curve=arc.map(([x,y,z,r],i)=>{
      const w=ramp(i,0,5.7),lift=monkey?.071:hamster?.034:marmot?.041:.021;
      const step=swing*w*relax;
      return [x+w*curl*lift*.47-step*(monkey?.096:.037),
        side*(y+w*lift*(monkey?.382:.2)*curl+Math.abs(step)*(monkey?.147:.047)),
        z+offset+w*bend*lift+Math.abs(step)*(monkey?-.081:.021),r];
    });
    const points=smoothPath([[...center,arc[0][3]],...curve],2);
    let previous=edge;
    for(let i=1;i<points.length;i++){
      const u=i/(points.length-1),p=points[i];
      const tangent=nrm(sub(points[Math.min(points.length-1,i+1)],points[i-1]));
      const heading=nrm(mix(yaw,tangent,ramp(u,0,.372)));
      const axis=nrm(cross(B,heading));B=cross(heading,axis);
      const row=g.ring(n,(th,j)=>{
        const c=Math.cos(th+phi),s=Math.sin(th+phi);
        const thickness=1-.393*ramp(u,.638,.987);
        const radius=p[3]*(1+.097*bell((u-.62)/.096)*s);
        const q=[0,0,0];
        for(let k=0;k<3;k++)q[k]=p[k]+radius*(axis[k]*c+B[k]*s*thickness);
        const coat=mix(base,dark,.117*sat(-s)+.198*bell((u-.346)/.159)*sat(s*side));
        const shade=mix(coat,paw,ramp(u,.657,.846));
        return g.point(q,mix(edge[j].c,shade,ramp(u,.012,.337)),null,.741);
      },previous);
      previous=row;
    }
    const last=curve.at(-1),palm=g.point(last.slice(0,3),paw,null,.24);
    for(let i=0;i<n;i++)g.triangle(previous[i],previous[(i+1)%n],palm);
    const fingers=monkey||hamster?4:3;
    const gap=hamster?.013:monkey?.024:.021,reach=monkey?.094:hamster?.043:.063;
    const claw=mix(paw,monkey?dark:light,monkey?.413:.323);
    for(let j=0;j<fingers;j++){
      const d=j-(fingers-1)*.5,l=reach*(1-.086*d*d);
      const q=[last[0]+d*gap,last[1]+side*.014,last[2]+.013];
      const m=[q[0]+.227*l,q[1]-side*l*.363,q[2]-l*.445];
      const r=[q[0]+.144*l,q[1]-side*l*.412,q[2]-l*.794];
      const tip=[q[0]-.146*l,q[1]-side*l*.343,q[2]-l*.938];
      tube(t,[q,m,r,tip],gap*.736,gap*.382,k=>mix(paw,claw,ramp(k,.543,.957)),MAT().flat,6);
    }
    if(monkey){
      const root=curve[5].slice(0,3),m=[last[0]+.028,last[1]-.017*side,last[2]+.016];
      tube(t,[root,m,[m[0]+.006,m[1]-.038*side,m[2]-.037]],.024,.011,paw,MAT().flat,7);
    }
  }
  function smallPortrait(t,sp,P,f,hx,hz,R,body){
    const from=t.P.length;
    const g=skin(t),base=hex(P.base),dark=hex(P.dark),light=hex(P.light);
    const monkey=sp===SP.monkey,sentinel=sp===SP.meerkat,bat=sp===SP.bat;
    const hamster=sp===SP.hamster,marmot=sp===SP.marmot,prickly=!!sp.quills,quill=sp===SP.porcupine;
    const fruit=bat&&P.breed==='fruit',golden=monkey&&P.breed==='golden';
    const spine=hex(P.spine||P.dark),tip=hex(P.tip||P.light);
    const [width,depth,top,under,cheek,nose,eyeY,eyeZ,eyeW,eyeH]=
      golden?[1.086,.844,1.071,.911,.151,.18,.467,.126,.194,.183]:
      monkey?[1.047,.935,.903,.944,.158,.292,.46,.113,.193,.209]:
      sentinel?[.874,1.019,.838,.751,.102,.368,.543,.111,.169,.174]:
      marmot?[1.091,1.039,.906,.818,.163,.231,.613,.137,.151,.147]:
      quill?[.873,1.083,.823,.824,.073,.354,.599,.131,.163,.184]:
      prickly?[.977,.941,.854,.766,.112,.476,.537,.064,.171,.188]:
      fruit?[.951,.889,.872,.81,.111,.451,.521,.119,.197,.191]:
      bat?[1.037,.801,.857,.761,.11,.172,.463,.051,.219,.246]:
      [1.086,.931,.891,.766,.231,.154,.503,.084,.205,.219];
    const at=(x,y,z)=>[hx+x*R,y*R,hz+z*R];
    const low=body.filter(row=>row[0]<hz-R*.721).at(-1);
    const coord=(y,z,x=Math.sqrt(Math.max(0,1-y*y-z*z)))=>{
      const d=Math.abs(y),front=sat(x*1.413),pad=bell((z+.291)/.314);
      const bridge=bell(d/(monkey?.491:prickly?.24:.328))*bell((z+(monkey?.317:.227))/(monkey?.367:.284));
      const socket=bell((d-eyeY)/eyeW)*bell((z-eyeZ)/eyeH);
      const muzzle=bell((d-.13)/.133)*pad;
      const brow=monkey?.067*bell((d-.427)/.312)*bell((z-.398-.166*d)/.132):0;
      const browBone=bell((d-eyeY-.012)/.267)*bell((z-eyeZ-.241)/.131);
      const chin=monkey?bell((z+.507)/.221)*bell(d/.426):0;
      const face=depth*x+front*(nose*bridge+(monkey?.043:.082)*muzzle-.046*socket+brow+.058*browBone+.126*chin);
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
        const lid=hamster?bell((d-eyeY)/.451)*ramp(z,-.279,-.112)*ramp(c,.146,.643):0;
        p[1]=mixScalar(swell,p[1],.983*(turn+(1-turn)*lid)+.017);
        if(hamster||marmot){
          const pocket=bell((z+(hamster?.332:.284))/(hamster?.161:.228))*bell((d-.665)/.248)*sat(x);
          p[1]*=1+(hamster?.241:.128)*pocket;
          p[0]+=R*pocket*(hamster?.183:.102);
          p[2]-=R*pocket*(hamster?.094:.037);
        }
      }
      return p;
    };
    const saturatePouch=z=>hamster&&f.sit?.076*bell((z+.29)/.279):0;
    const paint=(x,y,z)=>{
      const u=Math.abs(y),front=ramp(x,.168,.737);
      let coat=mix(base,light,ramp(-z+.139*u,.029,.361)*front*.847);
      if(monkey){
        const mask=ramp(.829-u-.129*z*z,-.017,.117)*ramp(.619-.314*bell(u/.214)-z-.173*u*u,-.028,.094);
        coat=mix(base,light,mask*ramp(x,.091,.512));
        coat=mix(coat,dark,.267*front*bell((u-eyeY)/.257)*bell((z-eyeZ)/.242));
        const snout=bell((z+.309)/.267)*bell(u/.491)*front;
        coat=mix(coat,hex('#cd896f'),.289*snout+.378*front*bell((u-.579)/.209)*bell((z+.176)/.151));
        coat=mix(coat,dark,.267*front*bell((z-.256)/.166)*bell((u-.467)/.316));
        coat=mix(coat,light,.449*front*bell((z+.477)/.14)*bell(u/.533));
      }
      if(sentinel){
        const socket=bell((u-eyeY-.119*z)/.297)*bell((z-eyeZ-.114*(u-eyeY))/.241);
        const cream=bell((u-.471)/.356)*bell((z-.427)/.117);
        coat=mix(mix(coat,light,cream*.941),mix(dark,hex('#302127'),.624),ramp(socket,.091,.401)*ramp(x,-.16,.68));
      }
      if(hamster||marmot){
        const bib=ramp(-z+.261*u-.114*bell((u-.482)/.184),.137,.318)*ramp(x,-.48,.291);
        const streak=bell((u-.724+.151*z)/.113)*bell((z-.269)/.422);
        coat=mix(mix(coat,light,bib),dark,streak*(hamster?.477:.269));
        const fur=bell((z+.364+.064*Math.cos(8*u))/.241)*bell((u-.571)/.27);
        coat=mix(coat,light,(hamster?.846:.433)*fur*front);
        coat=mix(coat,hex('#eb9873'),.663*bell((u-eyeY-.094)/.193)*bell((z+.177)/.109)*front);
        if(hamster)coat=mix(coat,mix(base,light,.786),.632*front*bell(u/.229)*bell((z-.149)/.411));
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
    const reaches=monkey||sentinel||marmot||prickly&&sp.plan==='upright'||hamster&&!f.walk&&!f.sleep;
    const torso=body.filter(row=>row[0]<=hz-R*.721);
    const legs=torso.slice(hamster||marmot?2:1);
    const levels=reaches?smoothPath(legs,3):torso,grid=[];
    const high=levels.length-1-(sentinel?3:0);
    const joint=reaches?{low:high-4,high,start:hamster?2:monkey?5:sentinel?4:3,width:hamster?4:5}:null;
    let row;
    for(const [i,[h,x,rx,ry]] of levels.entries()){
      const prev=row;
      row=g.ring(32,th=>{
        const c=Math.cos(th),s=Math.sin(th),u=i/(levels.length-1);
        const grain=.641*Math.cos(5.1*th+u*3.5)+.359*Math.sin(9*th-6.72*u);
        const bib=ramp(c+.156*grain,.133,.773)*ramp(u,.041,.379);
        const chest=bell((u-.681)/.279)*ramp(c,-.116,.893);
        const belly=bell((u-.46)/.349);
        let coat=mix(base,light,bib*(monkey?.773:sentinel?.856:prickly?.968:.937));
        if(sentinel&&c<-.17)coat=mix(coat,dark,.582*sat(-c)*ramp(Math.sin(u*29+.496*s),-.538,.794));
        if(prickly)coat=mix(coat,spine,ramp(c,.13,-.436));
        if(hamster)coat=mix(coat,dark,.379*bell((c+1)/.156));
        if(marmot)coat=mix(coat,dark,.317*ramp(-c,-.184,.763));
        if(monkey)coat=mix(coat,dark,.284*bell((h-.41)/.172)*sat(-c));
        const width=1+.043*grain*belly+.117*chest;
        const center=x+rx*c*(1+.106*belly*sat(c)+.039*grain);
        const p=[center,ry*s*width,h+.007*belly*grain];
        return g.point(p,mix(coat,dark,.107*sat(-grain)*ramp(u,.196,.811)));
      });
      grid.push(row);
      if(!prev)continue;
      for(let j=0;j<32;j++){
        if(joint&&i>joint.low&&i<=joint.high){
          const k=j<16?j:31-j;
          if(k>=joint.start&&k<joint.start+joint.width)continue;
        }
        const k=(j+1)%32;
        g.face(prev[j],prev[k],row[k],row[j]);
      }
    }
    if(joint){
      const offset=hamster?body[4][0]-.262:body[0][0]-(monkey?.214:sentinel?.137:marmot?.026:.11);
      const frame={t,g,sp,P,f,base,dark,light,monkey,marmot,sentinel,hamster,offset};
      hindpaws(frame,grid[0]);
      for(const side of [-1,1])forepaw(frame,grid,joint,side);
    }else{
      // 俯身和飞行时也封闭腹底的最后一圈，避免从低处仰视时看到空腔。
      const baseRing=grid[0],sole=g.point(mix(baseRing[0].p,baseRing[16].p,.5),base,null,0);
      for(let j=0;j<32;j++)g.triangle(sole,baseRing[(j+1)%32],baseRing[j]);
    }
    for(let i=0;i<21;i++){
      const phi=-1.018+i*.124,z=Math.sin(phi),r=Math.cos(phi);
      row=g.ring(32,th=>{
        const c=Math.cos(th),x=c*r,y=Math.sin(th)*r,p=coord(y,z,x);
        let coat=paint(x,y,z);
        const strand=.713*Math.cos(11*th-6.138*z)+.287*Math.sin(7*th+5.61*z);
        const swept=bell((z-.356)/.571)*ramp(c,.557,-.316);
        p[1]+=R*.046*strand*y*swept;
        p[0]-=R*.052*strand*swept;
        const brow=bell((Math.abs(y)-eyeY)/.24)*bell((z-.416)/.139)*ramp(c,.114,.821);
        coat=mix(coat,light,.148*sat(strand)*swept+.283*brow);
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
          tube(t,[start,mid,tip],R*.011,R*.0034,mix(fur,light,.391),m,5);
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
    const look=f.walk?.059:sentinel?.373:monkey?.241:marmot?.139:hamster?.087:.114;
    t.head={x:hx,z:hz,r:R,end:t.P.length*3,turn:look};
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
      quills(t,sp,P,[-.126,0,z],.363,.291,.266,f);
      for(const side of [-1,1])for(const dir of [-1,1]){
        const x=dir*.209+(f.walk?stepReach(sp)*dir*side*Math.sin(f.phase):0);
        const h=f.walk?.052*sat(Math.cos(f.phase)*side*dir):0;
        const knee=dir>0?-.021:.039;
        const toe=hex('#e3c0a4'),down=mix(hex(P.dark),paw,.392);
        const key=limbKey(side,dir<0);
        loft(t,[[0,x+.026,.013,.006],[.006,x+.036,.094,.067],[.029,x+.043,.111,.077],
          [.046,x+.031,.093,.069],[.074,x+.006,.067,.063],[.119,x+knee,.071,.059],
          [.169,x+knee*.483,.091,.071],[.217,x,.096,.078],[.268,x-.011,.039,.034]],
          (p,c,s,i)=>mix(down,base,ramp(i,1.417,6.218)),18,(p,c,s,i)=>{
            p[1]+=side*(.157-.019*ramp(i,5,8));
            p[0]+=.011*sat(c)*Math.cos(14*s)*ramp(i,4,1);
            p[2]+=h*ramp(i,7,1);
          },(i,row,n)=>footRings(t,key,i,n,row));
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
    if(sp.quills)quills(t,sp,P,[-.03,0,z],.348,.31,.306,f);
    if(bat){
      if(f.flying)incline(t,from,.083,z+.266,hh,0,.469,true);
      wings(t,P,z+.045,f);
    }
    for(const side of [-1,1])for(const dir of [-1,1]){
      if(sp===SP.hamster&&!f.walk&&!f.sleep)continue;
      if(bat&&dir>0)continue;
      const x=(bat?.018:sp===SP.hamster&&dir<0&&!f.walk&&!f.sleep?.075:dir*.181)+(f.walk?stepReach(sp)*dir*side*Math.sin(f.phase):0);
      const lift=f.walk?.046*sat(Math.cos(f.phase)*side*dir):0;
      const key=limbKey(side,dir<0);
      loft(t,[[0,x,.008,.003],[.007,x,.108,.074],[.051,x,.108,.068],[.122,x-.025,.071,.064],[.19,x-.047,.074,.057]],
        (p,c,s,i)=>mix(paw,base,sat((i-1)*.45)),14,(p,c,s,i)=>{p[1]+=side*.136*wide;p[0]+=.01*sat(c)*Math.cos(s*10);p[2]+=lift*ramp(i,4,1);},
        (i,row,n)=>footRings(t,key,i,n,row));
      if(bat||sp===SP.hamster)for(let j=-1;j<=1;j++){
        const y=side*.136*wide+j*.026;
        tube(t,[[x+.045,y,.036+lift],[x+.112-.011*j*j,y+.013*j,.018+lift]],.022,.013,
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
    if(sp.quills)quills(t,sp,P,[-.063,0,.492+z],.338,.315,.383,f);
    if(monkey){
      const curl=Math.sin(f.phase)*.054,lean=Math.cos(f.phase)*.078;
      tube(t,smoothPath([[-.124,0,.35+z],[-.34,0,.263+z],[-.572,.062+lean*.4,.375],
        [-.599,.148+lean,.703+curl],[-.466,.189+lean,.851+curl],[-.319,.202+lean,.788+curl],
        [-.362,.213+lean,.648+curl],[-.449,.203+lean,.689+curl]],2),.065,.026,
        k=>mix(mix(base,hex(P.dark),.73*k*k+.152*bell((k-.681)/.036)),light,.319*ramp(k,.818,1)),m,12);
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
        const quill=.063*Math.sin(17*u-7*y);
        const dye=mix(root,edge,ramp(u+.146*y*y+quill,.389,.869));
        const crease=.579*ramp(Math.abs(y),.713,.994);
        const rachis=.528*bell(y/.198)*arc;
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
  function flightWing(t,side,at,profile,base,edge,under){
    const g=skin(t);
    let row,first;
    const path=smoothPath(profile,2);
    for(const [index,[x,y,h,w,d]] of path.entries()){
      const u=index/(path.length-1);
      row=g.ring(16,a=>{
        const c=Math.cos(a),s=Math.sin(a),b=1-.316*s*s;
        const p=at(x+c*w,y,h-s*side*d*b);
        const low=ramp(-s*side,-.12,-.83);
        const pattern=.071*Math.sin(u*11.8+s*5.391);
        const col=mix(mix(base,edge,ramp(u+pattern,.314,.921)),under,low*.471);
        return g.point(p,col,null,.353);
      },row);
      if(!first)first=row;
    }
    // 俯瞰和掠过玩家头顶时也能看到翼尖的厚度。
    for(const ring of [first,row]){
      const center=g.point(mix(ring[0].p,ring[8].p,.5),ring===first?base:edge,null,0);
      for(let k=0;k<16;k++){
        const a=ring[k],b=ring[(k+1)%16];
        if(ring===first)g.triangle(center,b,a);
        else g.triangle(center,a,b);
      }
    }
    g.bake(1);
  }
  // 收翅时覆羽、次级飞羽和肩背合为一个连续翼面。用羽轴压沟分开相叠的外翈，
  // 去掉原本穿过胸廓后又从腹侧露头的小段羽毛。展开的主羽另受飞行动作驱动。
  function foldedWing(t,side,pt,a){
    const {chick,duck,duckling,hook,green,gull,sea,mallard,wing,base,light,dark,tailCol,charcoal,speculum,flap,f}=a;
    const lift=sea?(f.walk?.311+.086*Math.sin(f.phase):f.sleep||f.sit?.011:.044+.018*Math.sin(f.phase)):flap*.239;
    const shoulder=chick?.291:duckling?.281:duck?.296:hook?(green?.464:.539):gull?.421:.337;
    const reach=chick?.294:duckling?.431:hook?.484:duck?.691:gull?.697:.807;
    const dip=chick?-.088:hook?-.273:duck?.036:gull?.079:.061;
    const extent=chick?.231:duck?.239:hook?.228:gull?.199:.232;
    const thick=chick?.082:duck?.113:hook?.111:gull?.092:.103;
    const half=chick?.099:hook?.152:duck?.121:.126;
    const root=chick||duckling?mix(wing,light,.373):sea?mix(wing,light,.188):wing;
    const ink=sea||gull?mix(tailCol,charcoal,.468):hook?tailCol:mallard?speculum:
      duck?mix(wing,hex('#748ca9'),.561):mix(wing,dark,.667);
    const border=mix(ink,charcoal,hook?.213:.297),shine=mix(root,light,.731);
    const g=skin(t),rows=24,n=24;
    // 以同一弧面放置覆羽和羽轴。外翈由肩向翼尖依次压住下一排羽根。
    const shell=(q,v,out)=>{
      const bulge=Math.max(.015,Math.sin(Math.PI*q**.811)**.573);
      const sweep=ramp(q,.146,.987);
      const x=.157-(reach+.157)*q;
      const pocket=sea||gull?.067:chick||duck?.032:.029;
      const tuck=(sea||gull?.093:duck?.037:chick?.031:.041)*ramp(q,.471,.994);
      const y=extent*(.657+.457*bell((q-.358)/.389)-.067*sweep)-pocket*bell(q/.273)-tuck+lift*(.073+.967*q);
      const mantle=sea||gull?.051:chick?.027:duck?.036:.013;
      const z=shoulder+.013*(1-q)+dip*q**1.237+lift*.169*q-.009*bell(q/.318)-mantle*(.527+.547*q);
      return pt(x,y+thick*bulge*out,z+v*half*bulge-.023*sweep*(1-sweep));
    };
    let row,first;
    for(let i=0;i<=rows;i++){
      const q=.5-.5*Math.cos(i/rows*Math.PI);
      row=g.ring(n,theta=>{
        const v=Math.sin(theta),out=-side*Math.cos(theta);
        const tone=mix(root,ink,ramp(q+.081*v,.31,.817));
        const coat=mix(tone,border,.217*ramp(v,-.213,-.947));
        return g.point(shell(q,v,out),coat,null,.137);
      },row);
      if(!i)first=row;
    }
    // 每层由外缘向前错开半片羽宽。末梢卷回外侧，分色沿羽片而非沿全身高度切分。
    for(let band=0;band<3;band++){
      const count=chick?4-band%2:6-band;
      for(let j=0;j<count;j++){
        const height=(j+.5)*2/count-1;
        const begin=band===0?.291:band===1?.144:.047;
        const end=(band===0?.982:band===1?.686:.441)+height*.059-height*height*.073;
        let mid=band===0?ink:band===1?mix(root,ink,.263):root;
        if(hook)mid=band===0?mix(tailCol,dark,.227):band===1?mix(light,root,.264):mix(root,light,.097);
        if(mallard)mid=band===0?mix(wing,dark,.739):band===1?speculum:wing;
        const groove=mix(mid,border,hook?.443:.495),ridge=mix(mid,shine,hook?.321:.364);
        let prev;
        for(const k of [0,.173,.361,.567,.749,.879,.956,1]){
          const arch=Math.sin(k*Math.PI),span=k===1?.018:Math.sqrt(Math.max(.009,1-k**4))*1.117;
          const strip=[];
          for(const d of [-1,-.681,-.217,0,.217,.681,1]){
            const v=Math.max(-.966,Math.min(.966,height*(.687+.303*k)+span*d/count+.073*arch));
            const q=mixScalar(begin,end,k);
            const p=shell(q,v,Math.sqrt(Math.max(0,1-v*v)));
            const shaft=bell(d/.193)*arch;
            const rise=.003+(.009+.004*band)*ramp(k,0,.533)+.012*arch*(1-d*d)+.003*shaft;
            p[1]+=side*(rise-.012*(1-ramp(k,.043,.307)));
            let tone=mix(mid,groove,.679*Math.abs(d)**3+.146*(1-k));
            tone=mix(tone,ridge,.673*shaft+.141*sat(d)+.23*ramp(k,.774,.942));
            if((gull&&band===0&&j>=count-3)||(mallard&&band===1)){
              tone=mix(tone,light,.947*ramp(k,.798,.934));
            }
            strip.push(g.point(p,tone,null,.127));
          }
          if(prev)for(let h=0;h<strip.length-1;h++){
            if(side>0)g.face(prev[h],strip[h],strip[h+1],prev[h+1]);
            else g.face(prev[h],prev[h+1],strip[h+1],strip[h]);
          }
          prev=strip;
        }
      }
    }
    for(const [ring,sign] of [[first,-1],[row,1]]){
      const center=g.point(mix(ring[0].p,ring[n/2].p,.5),sign>0?ink:root,null,.086);
      for(let i=0;i<n;i++){
        const next=(i+1)%n;
        if(sign>0)g.triangle(ring[i],ring[next],center);
        else g.triangle(ring[next],ring[i],center);
      }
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
      [[.084,.558,.264],[.069,0,.009,.011],[.091,-.033,.164,.166],[.137,-.059,.247,.239],
        [.186,-.066,.291,.269],[.234,-.051,.31,.279],[.292,-.021,.302,.266],[.343,.026,.261,.231]]:
      duckling?
      [[.164,.532,.236],[.064,0,.01,.012],[.098,-.051,.221,.176],[.159,-.083,.339,.262],
        [.211,-.096,.371,.281],[.265,-.069,.365,.277],[.319,.007,.322,.241],[.346,.062,.276,.212]]:
      duck?
      [[mallard?.292:.247,mallard?.706:.671,mallard?.188:.209],[.057,0,.006,.005],[.086,-.031,.239,.174],
        [.144,-.071,.381,.264],[.221,-.093,.459,.294],[.286,-.102,.481,.289],[.341,-.077,.466,.271],
        [.388,-.038,.395,.219],[.419,.073,.285,.183],[.451,.163,.201,.151],[.476,.211,.161,.139],
        [.498,.232,.144,.132],[.519,.238,.139,.132]]:
      baby?
      [[.071,.683,.29],[.029,0,.009,.009],[.052,-.024,.184,.211],[.121,-.017,.281,.296],
        [.242,-.007,.343,.346],[.369,.014,.333,.34],[.453,.014,.306,.293]]:
      up?
      [[emperor?.141:.118,emperor?1.091:.933,emperor?.218:.241],[.043,0,.004,.004],[.061,-.037,.203,.209],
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
      chick?[.968,1.063,.907,.159,.052,.482,.023,.187,.214,.042]:
      duckling?[.989,1.059,.981,.117,.074,.556,.091,.173,.176,.051]:
      duck?[1.114,.949,.934,.113,.096,.608,.121,.156,.187,.083]:
      baby?[.963,1.056,.937,.093,.021,.484,.024,.148,.197,-.026]:
      emperor?[1.071,.972,.931,.036,.087,.643,.116,.134,.153,.063]:
      up?[.993,1.042,1.017,.073,.098,.523,.054,.163,.193,-.014]:
      hook?[1.071,.993,.944,.112,.173,.617,.162,.158,.178,.074]:
      gull?[1.106,.959,.831,.076,.133,.638,.165,.137,.143,.16]:
      [1.209,.902,.813,.056,.143,.648,.172,.126,.13,.168];
    const fluffy=chick||duckling||baby;
    const skull=h=>{
      const u=Math.sqrt(Math.max(.00001,1-h*h)),jaw=bell((h+.333)/.279);
      const brow=bell((h-.204)/.291),cheeks=cheek*jaw;
      const peak=hook?.231:sea?.176:gull?.108:up?.113:fluffy?.088:.126;
      const back=peak*ramp(h,-.381,.821);
      // 后枕、前额和颊袋三个轮廓。眼睛与喙根沿同一个截面定位。
      const cx=x-r*(sweep*h*h+back-(fluffy?.079:hook?.089:.061)*jaw);
      const rx=r*depth*u*(1+back+.038*brow+(gull||sea?.097:duck?.048:.017)*jaw);
      const ry=r*u*(width+cheeks+(fluffy?.061:hook?.083:.019)*brow);
      return [cx,rx,ry];
    };
    const shapeHead=(p,c,s,h)=>{
      const u=Math.abs(s),side=ramp(c,.034,.683);
      const orbit=bell((u-eyeY)/.241)*bell((h-eyeZ)/.204)*side;
      const brow=bell((u-eyeY+.073)/.337)*bell((h-eyeZ-.179-.193*(u-eyeY))/.154)*side;
      const cheek=bell((u-.667)/.216)*bell((h+.201)/.223)*side;
      p[0]+=r*(brow*(sea||gull?.092:.051)-.038*orbit+.023*cheek);
      p[1]*=1-.039*orbit+.046*brow+(fluffy?.079:.032)*cheek;
      p[2]+=r*(.024*brow-.039*cheek);
      return p;
    };
    // 第一圈头颈相接。肩背与胸前加密后才收向咽部，避免球头压在桶状身躯上。
    const trunkCount=rows.length,scaffold=smoothPath(rows,2);
    for(let i=-6;i<=12;i++){
      const v=Math.sin(i*Math.PI/24),[cx,rx,ry]=skull(v);
      scaffold.push([z+r*v*(v>0?top:1),cx,rx,ry]);
    }
    const shell=(p,c,s,i,angle)=>{
      const k=2*trunkCount-1;
      if(i>=k){
        shapeHead(p,c,s,Math.sin((i-k-6)*Math.PI/24));
      }else{
        const u=sat(p[2]/(z-r*.707)),chest=bell((u-.619)/.327);
        const keel=chest*ramp(c,.023,.779)*(up?.026:hook?.041:duck?.036:.022);
        const collar=ramp(u,.512,.841)*ramp(u,1,.872);
        const back=bell((u-.749)/.263)*ramp(-c,.046,.857);
        const stroke=.593*Math.sin(8*angle-u*8.591)+.407*Math.cos(13*angle+u*5);
        const down=(fluffy?.013:hook?.008:.005)*stroke*chest;
        p[0]+=keel+down*c-(up?.009:duck?.041:.026)*back;
        p[1]*=1+(fluffy?.061:.021)*chest-(duck?.081:.027)*collar;
        p[1]+=down*s;
        p[2]-=keel*.166+(fluffy?.007:.002)*stroke*collar;
      }
      p[2]+=hop;
    };
    const color=(p,c,s,i,angle)=>{
      const dz=(p[2]-z-hop)/r;
      if(i>=2*trunkCount-1){
        const u=Math.abs(s),back=ramp(-c,.031,.837),fore=ramp(c,.034,.69);
        const crown=ramp(dz,.243,.882),cheek=bell((dz+.227)/.264)*bell((u-.691)/.247);
        const socket=bell((u-eyeY)/.247)*bell((dz-eyeZ)/.173);
        const brow=bell((dz-.418-.146*(u-.611))/.132)*bell((u-.556)/.354);
        const brush=Math.sin(10*angle-4*dz)+.491*Math.cos(16*angle+5.173*dz);
        let tone=head;
        if(mallard){
          const emerald=mix(head,hex('#24445b'),.518*back+.254*sat(-dz));
          const pane=bell((dz-.329)/.361)*bell((u-.711)/.347);
          tone=mix(emerald,hex('#73ae94'),sat(.347*pane+.089*brush*pane));
        }else if(hook){
          const y=u*Math.sqrt(Math.max(0,1-dz*dz));
          const field=Math.hypot((y-.493)/.561,(dz-.02-.126*y)/.501);
          const mask=ramp(field,1.064,.829)*ramp(c,-.181,.453);
          const feather=ramp(u,.416,.877)*(.135+.104*Math.cos(27*dz+6*y));
          const cap=mix(head,macaw?hex('#ba482b'):dark,.331*back+.192*crown);
          tone=mix(cap,mix(hex('#f9e6cc'),base,feather),mask);
          tone=mix(tone,light,.079*fore*brow);
        }else if(up){
          // 绒羽面盘在鼻梁分叉，白色眉弧包住双眼。耳后的暖羽和冷蓝冠羽分开受光。
          const bib=.687-.545*bell(s/.299)-dz-.263*s*s+.044*brush;
          const mask=ramp(c,-.083,.291)*ramp(bib,-.112,.151);
          const ear=bell((dz+.287-.215*u)/.371)*ramp(u,.713,.971);
          const sheen=.093+.067*brush+.11*crown;
          const hood=mix(head,hex('#637693'),sat(sheen+.064*sat(-c)));
          if(emperor)tone=mix(mix(hood,dark,.353),neck,sat(.938*ear+.322*cheek*fore));
          else if(baby)tone=mix(mix(charcoal,head,.214),hex('#f2e8d7'),mask);
          else tone=mix(hood,mix(light,hex('#efce9e'),.193*ramp(u,.631,.933)),mask);
          tone=mix(tone,hex('#d88f62'),(baby?.341:emperor?.082:.244)*cheek*fore);
        }else if(chick||duckling){
          const bib=ramp(-dz+.116*u-.097*Math.cos(3.17*s),.042,.34);
          const streak=P.breed==='brown'?back*bell((u-.319)/.172):0;
          const cap=mix(head,dark,.261*crown+.614*streak);
          tone=mix(cap,light,sat(.834*bib+.429*brow*fore+.19*cheek));
          tone=mix(tone,hex('#e88e65'),.652*fore*cheek);
        }else if(sea||gull){
          const mask=bell((dz-.129-.169*(u-.551)-.047*c)/(sea?.127:.101))*ramp(c,-.59,.418)*ramp(u,.233,.629);
          tone=mix(head,dark,(sea?.961:.733)*mask);
          tone=mix(tone,mix(wing,hex('#716d78'),.271),(.102+.054*brush)*back*ramp(dz,.679,-.173));
        }else{
          tone=mix(head,hex('#eccfa5'),.28*cheek*fore);
          tone=mix(tone,dark,.209*back*ramp(dz,.728,-.331));
        }
        tone=mix(tone,mix(dark,charcoal,.347),.192*socket*fore);
        return tone;
      }
      const u=i/(2*trunkCount-2),flank=ramp(Math.abs(s),.183,.822);
      const edge=c+.074*Math.cos(angle*9+u*5)+.046*Math.sin(6*angle-4.33*u);
      const plume=u*3.21+.486*flank-.228*Math.cos(angle*6+.817*u);
      const rounding=.5-.5*Math.cos(plume*TAU);
      const scallop=ramp(rounding,.711,1)*ramp(u,.914,.687)*ramp(u,.097,.317);
      const breast=ramp(edge,(up?.019:.18)-.062,(up?.019:.18)+.274);
      const throat=ramp(u,.551,.78)*ramp(u,.982,.811);
      if(mallard){
        const russet=ramp(c,-.368,.312)*ramp(dz,-2.892,-1.979);
        const mantle=mix(mix(base,light,.463*ramp(c,-.721,.361)),rust,russet);
        if(i>=2*trunkCount-4)return i===2*trunkCount-4?hex(P.ring):head;
        return mix(mantle,dark,.193*scallop);
      }
      const front=macaw?mix(base,light,.154):emperor?mix(light,neck,throat*.964):light;
      let coat=mix(base,front,breast);
      if(chick)coat=mix(base,mix(down,light,.634),.819*breast);
      if(gull||sea)coat=mix(coat,wing,ramp(-c,.386,.931)*ramp(dz,-2.216,-1.172));
      if(hook&&macaw)coat=mix(coat,rust,.312*throat+.194*sat(-c));
      if(up){
        const shawl=ramp(c,.178,-.129)*ramp(u,.286,.798);
        const lane=bell((u-.493+.041*Math.sin(angle*9))/.194);
        coat=mix(coat,hex('#61768a'),(.231*shawl+.151*lane)*sat(-c));
        if(!baby&&!emperor){
          const ribbon=bell((u-.748+.118*s*s)/.067);
          coat=mix(coat,mix(base,dark,.227),.526*ribbon*flank);
          coat=mix(coat,hex('#e7c38b'),.272*throat*breast);
        }
      }
      const crease=mix(dark,charcoal,up?.113:.191);
      return mix(coat,crease,(hook?.149:.084)*sat(-c)+scallop*(fluffy?.136:hook?.149:.091)+.088*throat);
    };
    loft(t,scaffold,color,up?64:48,shell,(i,row)=>{
    });
    const coord=(y,h)=>{
      const [cx,rx,ry]=skull(h),u=y/Math.sqrt(Math.max(.001,1-h*h)),c=Math.sqrt(Math.max(.001,1-u*u));
      return shapeHead([cx+rx*c,ry*u,z+hop+r*h*(h>0?top:1)],c,u,h);
    };
    const g=skin(t);let row;
    // 喙沿上颚到喙尖塑形，信天翁末端弯折，鸭喙圆扁，鹦鹉上喙下钩。
    const beak=hook?[[-.063,.078,.064,.008],[.012,.091,.086,.01],[.067,.073,.084,.005],[.11,.052,.057,-.029],[.121,.033,.041,-.069],[.112,.021,.029,-.103],[.088,.002,.002,-.134]]:
      duck?[[-.061,.054,.045,0],[.01,.084,.033,0],[.105,.104,.025,-.017],[.168,.087,.023,-.011],[.191,.038,.016,-.004],[.197,.002,.002,-.005]]:
      sea?[[-.062,.064,.057,.003],[.044,.054,.046,.004],[.171,.043,.038,0],[.236,.046,.046,.001],[.263,.033,.031,-.018],[.258,.002,.002,-.072]]:
      emperor?[[-.056,.051,.043,.006],[.013,.058,.044,.002],[.092,.041,.037,-.005],[.159,.024,.019,-.016],[.199,.002,.002,-.033]]:
      up?[[-.063,.049,.042,.004],[-.012,.067,.05,.004],[.041,.06,.046,.001],
          [.084,.045,.031,-.007],[.122,.026,.021,-.021],[.143,.002,.002,-.041]]:
      gull?[[-.058,.061,.044,0],[.008,.067,.049,.002],[.097,.049,.037,-.004],[.162,.029,.023,-.006],[.203,.002,.002,-.024]]:
      [[-.049,.068,.048,0],[.011,.076,.054,0],[.064,.06,.039,-.009],[.114,.002,.002,-.029]];
    if(duckling||baby)for(const key of beak){
      key[0]*=duckling?.731:.879;key[1]*=1.09;
    }
    for(const [dx,w,h,dz] of smoothPath(beak,2)){
      row=g.ring(20,a=>{
        const s=Math.sin(a),c=Math.cos(a),seam=bell((s+.316)/.206);
        const shade=hook?.861*ramp(-dz,.018,.076)+.153*sat(-s):.391*seam;
        let tone=mix(bill,hex('#472d33'),shade);
        if(up)tone=mix(mix(charcoal,chocolate,.134+.161*sat(c)),bill,
          (.096+.889*ramp(-s,emperor?-.264:baby?.193:-.774,.571))*ramp(dx,-.061,.037));
        if(gull)tone=mix(tone,hex('#cf5429'),.911*ramp(dx,.092,.151)*sat(-s));
        if(sea)tone=mix(tone,hex('#ba7569'),.339*ramp(dx,.163,.252));
        const jaw=bell((s+.347)/.214),fold=duck?.096:hook?.018:.051;
        const billW=w*c*(1-fold*jaw),ridge=.839+.245*sat(s)+.193*bell(c/.167);
        const high=z+hop-r*.145+h*s*ridge+dz;
        return g.point([x+r+dx,billW,high],mix(tone,light,sat(s)**3*.144),null,.514);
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
    if(chick){
      if(P.comb)for(let i=-1;i<=1;i++){
        const comb=hex(P.comb),tip=[x-.081*i,0,z+hop+r*1.211-.036*i*i];
        plume(t,[x-.076*i,0,z+hop+r*.672],tip,[1,.161,.013],.059,.031,.017,comb,mix(comb,light,.22));
      }
      else for(let i=-2;i<=2;i++){
        const k=i*.5,q=[x-.139+.051*k*k+.019*Math.cos(i*3.14),k*.093+.008,z+hop+r*(1.104-.174*k*k+.062*k+.052*Math.sin(3.49*i))];
        plume(t,[x+.067+.029*k,k*.033,z+hop+r*.712],q,[0,1,0],.033,.021,.024,
          mix(base,dark,.259),mix(base,light,.479));
      }
    }
    if(hook)for(let i=-2;i<=2;i++){
      const u=i/2;
      plume(t,[x-.02,u*.057,z+hop+r*.792],[x-.243+.019*u*u,u*.097,z+hop+r*1.31-.059*u*u],
        [0,1,0],.043,.026,.026,head,hex(P.crest||P.base));
    }
    const turn=f.walk?.062:hook?.301:duck?.189:gull?.207:chick?.192:up?.12:.146;
    // 休息时收腿、低头，把喙转向肩羽，避免把圆头和眼睑一并压扁。
    const tuck=duck||gull||sea;
    const pitch=f.flying?(hook?-.529:gull?-.278:duck?-.294:-.191):0;
    t.head={x,z:z+hop,r,end:t.P.length*3,turn};
    incline(t,from,x,z+hop,r,f.sleep?(tuck?.718:hook?.513:.317):turn*Math.sin(f.phase)*(f.flying?.39:1),
      f.sleep?(tuck?-.485:hook?-.289:-.346):Math.cos(f.phase)*(hook?.119:duck?.082:chick?.117:.063)-pitch);
    const flap=(f.walk?.123:.037)*Math.sin(f.phase);
    for(const side of [-1,1]){
      const pt=(u,v,h)=>[u,side*v,h+hop];
      if(f.flying){
        const span=sea?1.483:gull?1.195:duck?1.029:.954;
        const level=hook?.543:gull?.446:duck?.338:.401;
        const beat=(sea?.289:gull?.449:hook?.458:.414)*Math.sin(f.phase);
        const color=hook?hex(P.tail||P.dark):gull||sea?mix(wing,charcoal,.747):mallard?speculum:dark;
        flightWing(t,side,pt,[
          [0,.067,level-.016,.122,.074],[-.041,span*.214,level+.024+.19*beat,.233,.089],
          [-.062,span*.41,level+.072+.39*beat,.242,.063],[-.054,span*.613,level+.075+.612*beat,.237,.054],
          [-.031,span*.76,level+.048+.771*beat,.201,.046],[.043,span*.876,level+.014+.878*beat,.113,.031],
          [.083,span*.962,level-.036+.956*beat,.013,.009]],wing,color,light);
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
        // 企鹅的肩头包进胸廓，肘缘厚而圆，腕向后收尖。背面与腹面的羽色沿同一圈转换。
        const upper=baby?.506:emperor?.827:.747,reach=baby?.423:.478,fall=baby?.126:emperor?.184:.164;
        const wrist=reach+flap*(baby?.473:.859)+side*.021*Math.cos(f.phase);
        const panel=skin(t),root=mix(wing,base,.317);
        let prev;
        const layers=[[0,.087,.047], [.106,.136,.066], [.247,.151,.071], [.394,.144,.061],
          [.529,.119,.054], [.717,.096,.04], [.86,.066,.029], [.948,.042,.021], [1,.008,.007]];
        for(const [u,w,h] of layers){
          const c=1-u,dx=.047-.221*u*u,dy=mixScalar(.163,wrist,u)+.082*Math.sin(u*Math.PI);
          const z=upper*c+fall*u;
          const row=panel.ring(16,a=>{
            const ca=Math.cos(a),sa=Math.sin(a),front=sat(ca);
            const p=pt(dx+ca*w*(baby?.84:1),dy-side*sa*h*(.869+.169*front),z-ca*w*u*.114);
            const wash=ramp(sa*side,-.163,.462)*.752;
            const trim=ramp(ca,.509,.973)*ramp(u,.061,.336)*ramp(u,1.024,.812);
            const groove=bell((u-.76+.092*ca)/.084);
            const feather=bell((u-.381-.144*ca)/.122);
            const blue=mix(root,hex('#6b7fa7'),.191+.234*feather);
            const coat=mix(mix(blue,dark,.454*u+.228*groove),light,sat(wash+.366*trim));
            return panel.point(p,coat,null,.461);
          },prev);
          prev=row;
        }
        const end=panel.point(pt(-.176,wrist,fall-.007),dark);
        for(let j=0;j<16;j++)panel.triangle(prev[j],prev[(j+1)%16],end);
        panel.bake(2);
      }else{
        foldedWing(t,side,pt,{chick,duck,duckling,hook,green,gull,sea,mallard,wing,base,light,dark,tailCol,charcoal,speculum,flap,f});
      }
      const sw=f.walk?Math.sin(f.phase)*side*stepReach(sp):0;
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
    if(up&&!baby)for(let i=-2;i<=2;i++){
      // 沿后腰收束的短尾羽，蹲下仍高于脚底。
      plume(t,[-.206,i*.036,.268+hop],[-.427+.024*i*i,i*.061,.069+hop+.014*i*i],
        [0,1,0],.06,.023,.03,base,mix(charcoal,tailCol,.616));
    }
    if(!up)for(let i=chick?-1:-2;i<=(chick?1:2);i++){
      const h=hop+(hook?.302:gull?.409:sea?.341:duckling?.231:chick?.249:.302);
      const end=hook?green?-.571:-.767:chick?-.429:duckling?-.449:duck?-.631:gull?-.792:-.739;
      const stride=hook?.057:gull?.013:chick?.024:.034;
      const spread=hook?.046:chick?.078:gull?.043:.066;
      const flare=hook?-.246+.018*i*i:duck?.167-.014*i*i:chick?.155-.014*i*i+.014*i:gull?.126-.006*i*i:.103-.014*i*i;
      const q=[end+stride*i*i,i*spread,h+flare];
      const shade=gull?mix(tailCol,wing,.571):tailCol;
      plume(t,[chick?-.202:-.167,i*.029,h],q,[0,1,0],chick?.052:gull?.048:.061,chick?.026:gull?.019:.029,
        duck?-.026:chick?.039:.019,shade,hook?mix(tailCol,hex(P.tail2||P.tail||P.base),.546):
          gull?mix(charcoal,wing,.648):hex(P.tail2||P.tail||P.base));
      if(mallard&&i===0){
        tube(t,[[-.491,0,h+.097],[-.569,0,h+.163],[-.544,0,h+.202],[-.493,.013,h+.193]],.026,.003,hex('#254642'),m,7);
      }
    }
    // 覆羽压住尾脂腺和飞羽的根部，背光时留三道交错的笔尖。
    if((sea||gull||duck)&&!f.flying){
      const h=hop+(gull?.341:sea?.269:duckling?.179:.226);
      for(let i=-1;i<=1;i++){
        const end=sea?-.683:gull?-.718:duckling?-.381:-.554;
        const tint=duck?tailCol:mix(wing,light,gull?.241:.497);
        plume(t,[-.157,i*.021,h+.076],[end+.046*i*i,i*(gull?.055:.081),h+.217-i*i*.011],
          [0,1,0],gull?.068:.094,gull?.021:.036,.024,mix(base,tint,.546),tint);
      }
    }
    // 离地后胸骨朝前，脖子已在上面抵消倾角，喙的方向保持接近水平。
    if(f.flying)pitchBody(t,from,hook?.433:gull?.368:duck?.229:.307,pitch);
  }
  function blob(t,sp,P,f){
    const pup=P.breed==='pup',base=hex(P.base),dark=hex(P.dark),light=hex(P.light),R=pup?.237:.214;
    const hz=f.sleep?.262:.372+.014*(f.breath||0),g=skin(t),L=pup?.851:1;
    let row;
    const trunk=[];
    const pulse=Math.sin(f.phase),sweep=Math.cos(f.phase);
    const body=smoothPath([[-.498,.143,.084,.097],[-.461,.161,.106,.111],[-.405,.178,.141,.143],
      [-.296,.231,.189,.191],[-.173,.267,.231,.23],[.044,.286,.269,.257],
      [.164,.269,.249,.261+(hz-.25)*.133],[.249,.231,.206,.264+(hz-.25)*.361],
      [.32,R*1.014,R*.971,.246+(hz-.25)*.768],[.409,R,R*.967,hz]],4);
    for(const [x,w,r,z] of body)trunk.push(g.ring(52,th=>{
      const s=Math.sin(th),c=Math.cos(th);
      const u=x*9.376+.227*Math.sin(th*6),v=th*15/TAU+.419*Math.sin(x*7.315);
      const row=Math.round(v),a=u+.499*row,b=v-row;
      const distance=(a-Math.round(a))**2+.947*b*b;
      const rosette=ramp(distance,.163,.039)*(.739+.237*Math.cos(7.367*row+2.17*x));
      const area=ramp(s,-.554,.207)*ramp(x,.384,.227);
      const speck=pup?0:rosette*area;
      const shine=bell((s-.386-.147*x)/.273)*ramp(Math.abs(c),.371,.889);
      const coat=mix(mix(base,light,ramp(-s,.042,.653)+.139*shine),dark,speck*.966);
      const pile=pup?.008*Math.sin(th*10+x*11)*Math.cos(x*16+4*th):.003*rosette;
      // 在岸上腹部支撑前移，波峰自胸部传向后鳍。睡眠时仅有胸口起伏。
      const weight=ramp(x,.36,.077),squirm=f.walk?.071:f.sleep?.001:.014;
      const arc=weight*Math.sin(f.phase+5*x);
      const drag=weight*bell((x+.246)/.363)*sat(Math.sin(f.phase-3.14*x));
      const dx=f.walk?.032*arc:0,dy=weight*squirm*Math.cos(f.phase-4*x);
      const dh=f.walk?.078*drag:0;
      const py=w*c*((pup?1.054:1)-.086*drag)+pile+dy;
      return g.point([.409+(x-.409)*L+dx,py,Math.max(.001,z+r*s+pile*s+dh)],coat);
    }));
    // 每侧前鳍从肩胛下方的十乘十块皮肤展开。尾椎末端一分为二，
    // 两张后蹼沿同一条中央脊线分开，拍动时没有悬在体外的鳍根。
    const shoulder=19;
    for(let j=0;j<trunk.length-1;j++)for(let k=0;k<52;k++){
      if(j>=shoulder&&j<shoulder+10&&((k+9)%52<10||(k+27)%52<10))continue;
      const l=(k+1)%52;
      g.face(trunk[j][k],trunk[j][l],trunk[j+1][l],trunk[j+1][k]);
    }
    const split=Array.from({length:13},(_,j)=>{
      const u=(j+1)/14,p=mix(trunk[0][39].p,trunk[0][13].p,u);
      p[0]+=.021*Math.sin(u*Math.PI);
      return g.point(p,mix(light,dark,.236+.491*u),null,.617);
    });
    function socket(side,rear){
      const edge=[];
      let offset;
      if(rear){
        for(let j=0;j<=26;j++)edge.push(trunk[0][((side>0?13:39)-j+52)%52]);
        edge.push(...(side>0?split:split.slice().reverse()));
        offset=side>0?33:13;
      }else{
        const start=side>0?43:25;
        for(let i=0;i<4;i++)for(let j=0;j<10;j++){
          const x=i===0?0:i===1?j:i===2?10:10-j;
          const a=i===0?j:i===1?10:i===2?10-j:0;
          edge.push(trunk[shoulder+x][(start+a)%52]);
        }
        offset=side>0?5:25;
      }
      return edge.slice(offset).concat(edge.slice(0,offset));
    }
    row=trunk[trunk.length-1];
    const coord=(y,z,d=Math.sqrt(Math.max(0,1-y*y-z*z)))=>{
      const u=Math.abs(y),pad=bell((u-.211)/.236)*bell((z+.29)/.236);
      const eyebrow=bell((u-.542)/.276)*bell((z-.344)/.197);
      const nose=bell(u/.364)*bell((z+.188)/.21),chin=bell(u/.461)*bell((z+.538)/.173);
      return [.409+R*d*(1.071+.176*pad+.082*eyebrow+.113*nose+.103*chin),
        R*y*(1+.119*pad+.042*eyebrow),hz+R*(z*.967-.043*pad)];
    };
    for(let i=1;i<=15;i++){
      const u=i*Math.PI/32,d=Math.sin(u),w=Math.cos(u);
      row=g.ring(52,th=>{
        const y=w*Math.cos(th),z=w*Math.sin(th);
        const mask=(pup?.483:.286)*bell((Math.abs(y)-.536)/.269)*bell((z-.101)/.24);
        const brow=bell((Math.abs(y)-.479)/.246)*bell((z-.38)/.169);
        const muzzle=bell((Math.abs(y)-.206)/.3)*bell((z+.29)/.219);
        const color=mix(base,light,sat(.839*ramp(-z,.047,.438)*ramp(d,.127,.697)+.442*brow+.218*muzzle));
        return g.point(coord(y,z,d),mix(color,dark,mask),null,.123);
      },row);
    }
    const tip=g.point(coord(0,0),base);
    for(let j=0;j<52;j++)g.triangle(row[j],row[(j+1)%52],tip);
    const face={g,t,f,sp,P,base,light,dark,R,hz,otter:true,eyeY:.529,eyeZ:.112,eyeW:pup?.192:.169,eyeH:pup?.223:.193,tilt:.018,coord};
    for(const s of [-1,1]){
      livingEye(face,s);
      for(const rear of [false,true]){
        const x=rear?.409-.898*L:.239;
        const movement=s*pulse*(f.walk?.059:f.sleep?.001:.009);
        let ring=socket(s,rear);
        const key=limbKey(s,rear);
        // 蹼缘沿五根掌骨起伏，外趾最长。两侧的拍水高度交替。
        for(const [d,w,h] of [[.152,.092,.066],[.318,.11,.074],[.518,.121,.061],[.696,.127,.046],[.836,.114,.032],[.951,.107,.023],[1,.094,.012],[1.018,.078,.003]]){
          ring=g.ring(40,th=>{
            const u=Math.cos(th),v=Math.sin(th),furrow=.5+.5*Math.cos((u+.02)*Math.PI*4.95);
            const fall=ramp(d,.43,1),k=d+fall*(.042*furrow+.047*u);
            const depth=rear?.031:.091;
            let px=x-(rear?.274:.189)*k,py=(rear?.083:.266)+(rear?.098:.222)*k;
            if(rear){px-=s*u*w*.408;py-=s*u*w*.912;}
            else{px-=s*u*w*.799;py-=s*u*w*.603;}
            const pz=.014+depth*(1-k)**2+(rear?.066:.081)*(1-k)+
              h*v*(1-.371*furrow*fall)+movement*k*k;
            const trim=bell((d-.912)/.063)*fall,knuckle=bell((d-.371)/.169);
            const shade=mix(mix(base,dark,.562*fall+.297*furrow*fall),light,ramp(v,-.12,-.95)*.497+.139*trim+.12*knuckle);
            const stroke=(rear?-.721:.459)*s*sweep*(f.walk?.097:.027)*k;
            const inlet=rear?.821:.738;
            return g.point([px+stroke,s*py,Math.max(0,pz)],shade,null,k<.32?inlet:.209);
          },ring);
        }
        const cap=g.point(mix(ring[0].p,ring[20].p,.5),dark);
        bindRing(t,key+'Pad',ring,4);
        for(let j=0;j<40;j++)g.triangle(ring[j],ring[(j+1)%40],cap);
      }
    }
    muzzle(face);
    g.bake(1);
    t.head={x:.409,z:hz,r:R,end:t.P.length*3,turn:0};
    for(const p of t.ids.keys())p[2]=Math.max(0,p[2]);
  }
  function octo(t,sp,P,f){
    const base=hex(P.base),light=hex(P.light),dark=hex(P.dark);
    const z=f.sleep?.317:.413+.019*(f.breath||0),blush=mix(base,dark,.39),g=skin(t);
    const lobes=(a,x,y)=>Math.cos(a*8)*x+Math.sin(3*a-1.1)*y;
    const occiput=P.breed==='purple'?.11:P.breed==='orange'?.071:.046;
    const weight=f.walk?1:f.sleep?.014:.487;
    const swell=weight*Math.cos(f.phase),wave=weight*Math.sin(f.phase);
    const shell=smoothPath([[z*.499,0,.276],
      [z-.107,0,.264],[z-.023,0,.312],[z+.063,-.009,.324],[z+.166,-occiput*.491,.303],
      [z+.247,-occiput*.914,.271],[z+.313,-occiput*1.123,.214],[z+.364,-occiput*1.271,.132],
      [z+.391,-occiput*1.34,.061],[z+.397,-occiput*1.36,.012]],3);
    const glow=mix(light,hex('#fff3d8'),.371),skinTint=x=>mix(base,glow,x);
    let prev,hem,firstArm;
    // 斗篷的水压起伏落后于腕足。眼脊前凸，背脊上是大小不等的暖色斑。
    for(const [i,[h,x,r]] of shell.entries()){
      prev=g.ring(64,a=>{
        const c=Math.cos(a),s=Math.sin(a),web=ramp(h,z*.781,z*.499);
        const bulge=bell((Math.abs(s)-.54)/.226)*ramp(c,.088,.488)*bell((h-z-.019)/.079);
        const crown=ramp(h-z,.096,.363),collar=bell((h-z+.144)/.038);
        const rise=bell((h-z-.184)/.113),pressure=1+rise*swell*.083;
        const r1=(r+web*lobes(a,.023,.004)+.041*bulge+.016*collar)*pressure;
        const u=a*11/TAU+.354*Math.sin(29*h),v=(h-z)*10+.247*Math.sin(4*a);
        const stripe=u+.487*Math.round(v),d=(stripe-Math.round(stripe))**2+(v-Math.round(v))**2;
        const spots=ramp(h-z,.096,.163)*ramp(h-z,.397,.337)*ramp(d,.121,.028);
        const blushMask=bell((h-z+.059)/.056)*bell((Math.abs(s)-.643)/.233)*sat(c);
        const stain=.271*ramp(h,z+.087,.174)*(1-web)+.217*bulge+.329*collar+.274*blushMask;
        const skin=mix(base,blush,stain);
        const tone=mix(skin,glow,sat(.786*spots+.083*web+.167*crown+.182*rise*sat(-c)));
        return g.point([x+r1*c-.037*wave*crown,r1*s+.021*swell*crown,
          h+.033*web*lobes(a,1,0)+.018*crown*wave],tone,null,.419);
      },prev);
      if(!hem)hem=prev;
    }
    const apex=g.point([-occiput*1.36-.037*wave,.021*swell,z+.398+.018*wave],mix(base,glow,.211));
    for(let j=0;j<64;j++)g.triangle(prev[j],prev[(j+1)%64],apex);
    const coord=(y,h)=>{
      const dh=.316*h;
      const radius=(.316+.227*dh-.849*dh*dh+.041*bell((Math.abs(y)-.548)/.223)*bell((dh-.019)/.083))*(1+.083*swell*bell((dh-.184)/.113));
      return [radius*Math.sqrt(Math.max(.001,1-y*y)),radius*y,z+dh];
    };
    const face={t,g,sp,f,P,base,dark,light,coord,R:.323,eyeY:.537,eyeZ:.064,eyeW:.154,eyeH:.184,tilt:.023};
    for(const side of [-1,1])livingEye(face,side);
    const mouth=[-.164,-.087,0,.089,.153].map(u=>{const p=coord(u,-.249+.881*u*u);p[0]+=.006;return p;});
    tube(t,mouth,.0069,.003,mix(dark,hex('#733b4f'),.412),MAT().flat,6);
    // 腕间膜沿胴部 64 条经线分为八片。背侧与外套膜共边，腹侧收成一圈柔软的浅色蹼。
    // 相邻腕足共用分叉处的两条边，卷起时看不到插进皮肤的圆柱截面。
    const sole=g.ring(32,a=>{
      const r=.246+.026*Math.cos(8*a);
      return g.point([r*Math.cos(a),r*Math.sin(a),.038-.014*Math.cos(8*a)],skinTint(.66),null,.39);
    });
    const crotch=g.ring(8,a=>g.point([.247*Math.cos(a+Math.PI/8),.247*Math.sin(a+Math.PI/8),.103],
      mix(base,blush,.429),null,.811));
    const vent=g.point([0,0,.046],skinTint(.389));
    for(let i=0;i<32;i++)g.triangle(vent,sole[(i+1)%32],sole[i]);
    // 袖口沿腕足的曲率铺设两列杯形吸盘，卷起时翻到可见面。
    for(let i=0;i<8;i++){
      const a=i*TAU/8,c=Math.cos(a),s=Math.sin(a),w=Math.sin(f.phase+i*1.643)*(f.sleep?.093:1);
      const p=(r,y,h)=>[c*r-s*y,s*r+c*y,h];
      const bend=.064*Math.sin(3.6*i)+.029*Math.cos(i*2.07);
      const tip=.592+.081*Math.cos(4.389*i)+(f.walk?.056*w:.023*w);
      const curl=(f.sleep?.138:.189)+.052*Math.sin(2.431*i+.191)+w*(f.sleep?.008:.039)+.058*sat(c);
      const track=smoothPath([[.281,0,.125,.119],[.327,.004,.112,.106],[.376,.009,.089,.097],
        [tip-.058,bend+w*.036,.066,.071],[tip+.047,bend-.052,.101+w*.014,.054],
        [tip+.032,bend-.112,curl,.039],[tip-.028,bend-.113,curl+.037,.027],
        [tip-.071,bend-.087,curl+.016,.014],[tip-.069,bend-.067,curl-.009,.004]],4);
      let ring=[sole[i*4],sole[i*4+1],sole[i*4+2],crotch[i]];
      for(let k=4;k>=-4;k--)ring.push(hem[(i*8+k+64)%64]);
      ring.push(crotch[(i+7)%8],sole[(i*4+30)%32],sole[(i*4+31)%32]);
      for(let j=4;j<track.length;j++){
        const [r,b,h,radius]=track[j],u=(j-4)/(track.length-5),roll=.529*Math.sin(Math.PI*u);
        // 腕根先沿腹面展平，过了腕间膜才旋转截面。近端若直接垂直于急弯，
        // 较粗的近圈会翻到下一圈外面，侧光下像被切成了两段。
        const q=track[Math.max(0,j-3)],v=track[Math.min(track.length-1,j+3)];
        const phi=Math.atan2(v[2]-q[2],v[0]-q[0])*ramp(j,7,15),x=Math.cos(phi),y=Math.sin(phi);
        const at=(l,t,depth)=>p(r+y*depth+x*l,b+t,h-x*depth+y*l);
        ring=g.ring(16,th=>{
          const lower=Math.cos(th+roll),side=Math.sin(th+roll);
          const color=skinTint(.617*ramp(lower,.267,.836)+.261*u*u);
          const pos=at(0,radius*side,radius*lower*.907);
          pos[2]=Math.max(0,pos[2]);
          return g.point(pos,color,null,.128);
        },ring);
        if(!firstArm)firstArm=ring[0];
        if(j<16||j>26||j%2)continue;
        for(const k of [-1,1]){
          const reach=.296*radius;
          // 吸盘口与凹面共边。杯底收成一个点，省去原来几乎重叠的最内两圈。
          let cup;
          for(const [size,out,color] of [[.874,.67,light],[1,1.026,glow],[.738,1.064,glow],[.528,.982,blush]]){
            cup=g.ring(8,th=>{
              const pos=at(Math.sin(th)*reach*size,k*.374*radius+Math.cos(th)*reach*size,radius*out);
              pos[2]=Math.max(0,pos[2]);
              return g.point(pos,color,null,0);
            },cup);
          }
          const hole=at(0,k*.374*radius,radius*.861);hole[2]=Math.max(0,hole[2]);
          const center=g.point(hole,dark,null,0);
          for(let a=0;a<8;a++)g.triangle(cup[a],cup[(a+1)%8],center);
        }
      }
      const tipNode=g.point(mix(ring[0].p,ring[8].p,.5),skinTint(.339));
      for(let j=0;j<16;j++)g.triangle(ring[j],ring[(j+1)%16],tipNode);
    }
    g.bake(1);
    // 头胴、眼睑、嘴共用同一旋转。分叉下方的腕足仍独立卷曲。
    t.head={x:.091,z,r:.164,end:t.ids.get(firstArm.p)*3,turn:0};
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
  // 野外居民每帧只传递一份瞬时状态。以居民独有的地形函数作为弱键，
  // 过门后旧场景可释放，不将动画缓存写入玩家存档。
  const attention=new WeakMap();
  // 摸摸只改变伙伴自己的姿态。临时记录不写存档、计时随伙伴本身，也不抢镜头或接管走动。
  // 反复点到时，从上一拍的耳、头、尾姿势衔接。弱表只保留本次短动作，离开后自然回收。
  const reactions=new WeakMap();
  function respond(p,viewer,blocked){
    if(!p?.d||p.wild||p.d.wild||p.held||p.sleeping||p.airborne||p.inBed||p.isleSpot)return;
    const q=p.ip,now=p.t||0,old=reactions.get(p);
    if(!q||old&&now>=old.start&&now-old.start<.195)return;
    const eye=viewer&&Number.isFinite(viewer.u)&&Number.isFinite(viewer.v)?viewer:null;
    const yaw=p._3dYaw||0,c=Math.cos(yaw),s=Math.sin(yaw);
    const h=PP.HOME_PETS.height(p),{side,nose,tail}=PP.HOME_PETS.restSize(p);
    const lead=eye?Math.atan2(eye.v-q.v,eye.u-q.u):yaw;
    const toward=Math.atan2(Math.sin(lead-yaw),Math.cos(lead-yaw));
    const sign=Math.abs(toward)<.197?(Math.sin(now*.836+q.u*3.71)>0?1:-1):Math.sign(toward);
    // 地形、花台和低梁用真实占用柱探到鼻尖，两侧留耳和脸颊的摆幅，身后另核尾端。
    // 无处展开时只用眨眼呼应。保持四足支撑不平移身体，避免被挤到邻座身上。
    const point=(x,y)=>[q.u+x*c-y*s,q.v+x*s+y*c];
    const free=(x,y)=>!blocked||!blocked(...point(x,y),(q.z??0)+h*.286,h*.773);
    const face=free(nose*.901,0)&&free(nose*.71,side*.681)&&free(nose*.71,-side*.681);
    const rear=free(-tail,.11)&&free(-tail,-.11);
    const carry=old?.last&&now-old.start<.746?old.last:null;
    reactions.set(p,{start:now,t:now,eye,sign,toward,face,rear,q:{u:q.u,v:q.v,lv:q.lv},
      side,front:point(nose*.764,0),back:point(-tail*.85,0),carry,openness:1,room:1});
  }
  function responseOf(p,sp,u,v){
    const a=reactions.get(p);
    if(!a)return;
    const now=p.t||0,t=now-a.start;
    if(t<0||t>=.772||p.action!=='petted'||p.wild||p.sleeping||p.airborne||p.held||p.isleSpot||
       /sleep|rest|nap|lie|fly|walk|run|trot|hop/.test(p.anim)||Math.hypot(u-a.q.u,v-a.q.v)>.158){
      reactions.delete(p);return;
    }
    // 近邻自己也在走，不能只在点击的第一帧计算。靠得越近，侧压与扫尾的摆幅越小。
    let head=a.face?1:0,tail=a.rear?1:0;
    const H=PP.HOME_PETS;
    const spare=(x,y,r)=>ramp(Math.hypot(x[0]-y.u,x[1]-y.v)-r,.01,.317);
    const avoid=(q,r)=>{
      if(!q||q.lv!=null&&q.lv!==a.q.lv)return;
      head=Math.min(head,spare(a.front,q,r+a.side*.514));
      tail=Math.min(tail,spare(a.back,q,r+a.side*.316));
    };
    if(a.eye)avoid(a.eye,.473);
    for(const other of PP.G?.pets||[]){
      if(other===p||other.held||other.inDen||other.outing||other.d?.trip)continue;
      avoid(H.local(other),H.radius(other));
    }
    const dt=Math.max(0,now-a.t);a.t=now;
    const adapt=(old,val)=>dt>=t||!val?val:old+(val-old)*(1-Math.exp(-dt*(val<old?32:11)));
    head=a.openness=adapt(a.openness,head);tail=a.room=adapt(a.room,tail);
    const cat=sp===SP.cat||sp===SP.lion||sp===SP.tiger||sp===SP.snowleopard;
    const canid=sp===SP.dog||sp===SP.fox||sp===SP.arcticfox||sp===SP.fennec;
    const bird=sp===SP.parrot||sp===SP.duck||sp===SP.chick||sp===SP.albatross||sp===SP.seagull||sp===SP.penguin;
    const long=sp.horns||sp.neck||sp.hump||sp.stripes||sp.shag||sp.wool||sp===SP.deer||sp===SP.antelope;
    const wide=sp===SP.polarbear||sp===SP.brownbear||sp===SP.hippo;
    const pig=sp===SP.pig,heavy=long||wide;
    const pulse=(in0,in1,out0,out1)=>ramp(t,in0,in1)*(1-ramp(t,out0,out1));
    const pre=pulse(0,.101,.128,.291),eyes=pulse(.149,.277,cat?.489:.387,.558);
    const press=pulse(heavy?.119:.071,heavy?.396:.301,.437,.728);
    const answer=pulse(.327,.469,.519,.761),orient=pulse(.018,.217,.436,.746);
    const side=a.sign,dir=Math.tanh(a.toward*1.47);
    // 不沿用犬科统一偏头。猫送脸，幼猪先动鼻尖，鸟低头露颊，有角长颈者慢收下颌。
    const up=bird?.049:pig?.216:long?.064:wide?.075:cat?.168:.123;
    const roll=bird?.171:pig?.135:canid?.238:cat?.174:heavy?.058:.136;
    const reply={
      blink:eyes,
      focus:orient*head,
      ear:(pre-.318*answer)*head,
      glance:dir*pulse(0,.092,.374,.701)*.118,
      pitch:((.044*pre+up*press)-(bird?.142:long?.092:pig?.097:.048)*answer)*head,
      turn:(heavy?.181:bird?.294:cat?.28:.253)*dir*orient*head,
      cant:side*roll*(press-.337*answer)*head,
      lean:side*(cat?.044:pig?.029:canid?.034:heavy?.011:.017)*answer*head,
      tail:tail*pulse(.102,.295,.501,.766),
      tip:Math.sin(t*(canid?22.4:13.47)-.638)*side
    };
    if(a.carry&&t<.188){
      const k=ramp(t,0,.188);
      for(const key of Object.keys(reply))reply[key]=a.carry[key]*(1-k)+reply[key]*k;
    }
    return a.last=reply;
  }
  function focusOf(p){
    const watching=p.watch?1:0,who=p.groundAt;
    if(!p.wild||typeof who!=='function')return watching;
    const now=p.t||0,old=attention.get(who);
    if(!old){attention.set(who,{now,weight:watching});return watching;}
    // 迈步时改用里程相位，停下时恢复时钟。换时基的那一帧不做大跨度外推。
    const dt=now-old.now;
    old.now=now;
    const elapsed=dt<0||dt>.34?.031:dt;
    return old.weight+=(watching-old.weight)*(1-Math.exp(-elapsed*(watching?8.8:4.1)));
  }
  // 小型居民的停步动作叠加在原有四个模板之上。蹦跳、收翅和眨眼仍可独立插值。
  // 啄地/闻味时以前胸为支点。靠近时抬起下颌，逐步朝被叫住的方向侧头。
  function headGesture(model,po,p,sp,posed,reply){
    if(!model.head||po.f.sleep||po.f.flying||po.f.walk)return posed;
    const {x,z,r,end,turn}=model.head,watch=focusOf(p),time=p.t||0;
    const beak=sp===SP.chick||sp===SP.duck||sp===SP.seagull;
    const hook=sp===SP.parrot,scout=sp===SP.meerkat,seal=sp===SP.seal;
    const sniff=sp===SP.marmot||sp===SP.hamster||sp.quills;
    const lean=(1-watch)*sat(Math.sin(time*(beak?1.261:sniff?2.36:.996)-1.747));
    const dip=beak?(sp===SP.chick?.578:.452)*lean**14:sniff?.184*lean**4:.059*lean**6;
    const pitch=watch*(seal?.223:scout?.106:hook?.121:sp===SP.octopus?.115:.162)-dip*(1-(reply?.focus||0))+(reply?.pitch||0);
    const roll=(hook?.229:scout?.171:seal?.129:sp===SP.monkey?.136:.071)*
      (.643+.357*watch)*Math.sin(time*(scout?1.326:1.076))*Math.sin(.781*time+.64)+(reply?.cant||0);
    const phase=po.f.phase,weight=po.weight||0;
    const yaw=-watch*turn*(Math.sin(phase)*(1-weight)+Math.cos(phase)*weight)+(reply?.turn||0);
    if(Math.abs(pitch)+Math.abs(roll)+Math.abs(yaw)<.001)return posed;
    const co=Math.cos(pitch),si=Math.sin(pitch),cr=Math.cos(roll),sr=Math.sin(roll);
    const cy=Math.cos(yaw),sy=Math.sin(yaw);
    const a=cy*co,b=-cy*si*sr-sy*cr,c=-cy*si*cr+sy*sr;
    const d=sy*co,e=-sy*si*sr+cy*cr,f=-sy*si*cr-cy*sr;
    const g=si,h=co*sr,k=co*cr;
    const cx=x-r*(seal?.512:.284),cz=z-r*(seal?.389:.768);
    if(!posed){posedP.set(model.t.P);posedN.set(model.t.N);}
    for(let j=0;j<end;j+=3){
      const u=posedP[j],v=posedP[j+1],w=posedP[j+2];
      if(w<z-1.396*r)continue;
      const t=ramp(w,z-1.396*r,z-.576*r)*(seal?ramp(u,x-r*1.17,x-r*.401):1);
      if(!t)continue;
      const dx=u-cx,dz=w-cz;
      posedP[j]=u+t*(a*dx+b*v+c*dz-dx);
      posedP[j+1]=v+t*(d*dx+e*v+f*dz-v);
      posedP[j+2]=w+t*(g*dx+h*v+k*dz-dz);
      const A=posedN[j],B=posedN[j+1],C=posedN[j+2];
      const U=A+t*(a*A+b*B+c*C-A),V=B+t*(d*A+e*B+f*C-B),W=C+t*(g*A+h*B+k*C-C);
      const len=t===1?1:1/Math.sqrt(U*U+V*V+W*W);
      posedN[j]=U*len;posedN[j+1]=V*len;posedN[j+2]=W*len;
    }
    return true;
  }
  // 每个实际行走的动物有自己的四枚脚印。只在本场景保留，换落点、切换楼层、
  // 暂停后重新站稳，不进存档。图册、模型预热和任意时刻的独立采样仍走解析步态。
  let prints=new WeakMap();
  const arcDelta=a=>a-TAU*Math.round(a/TAU);
  function pawPlan(model){
    const legs=Array.from({length:4},()=>({front:-Infinity,back:Infinity,outer:0,inner:Infinity}));
    const P=model.t.P;
    for(const b of model.rig.parts)if(b.kind==='foot'&&b.w===1){
      const q=legs[(b.rear?0:2)+(b.side>0?1:0)];
      for(const j of b.ids){
        if(P[j+2]>model.zmax*.068)continue;
        q.front=Math.max(q.front,P[j]);q.back=Math.min(q.back,P[j]);
        q.outer=Math.max(q.outer,Math.abs(P[j+1]));q.inner=Math.min(q.inner,Math.abs(P[j+1]));
      }
    }
    return legs.map(q=>({x:(q.front+q.back)*.5,y:(q.outer+q.inner)*.5,width:q.outer-q.inner,length:q.front-q.back}));
  }
  function plant(model,po,p,scale,u,v,z,yaw,stride,contact,lift,lag,spread){
    const owner=p.wild?p.strideActor:Number.isFinite(p._3dYaw)?p.ip:null;
    if(!owner||typeof owner!=='object')return;
    const {sp,sit,rest}=model.rig,t=p.wild?p.strideTime:p.t;
    if(sp.plan!=='quad'||sp.ear==='long'||sit||rest||po.flying||p.airborne||p.held||p.inBed||p.isleSpot||
       !Number.isFinite(t)||!(scale>0)){
      prints.delete(owner);return;
    }
    let s=prints.get(owner);
    const dt=s?t-s.t:0,du=s?u-s.u:0,dv=s?v-s.v:0,da=s?arcDelta(yaw-s.a):0,dist=Math.hypot(du,dv);
    if(!s||s.sp!==sp||s.level!==owner.lv||s.scale!==scale||dt>.26||dt<0||dist>Math.min(.68,scale*.58)||
       Math.abs(da)>.92||Math.abs(z-s.z)>1.42||(!dt&&(dist>1e-6||Math.abs(da)>1e-6))){
      s={t,u,v,z,a:yaw,sp,level:owner.lv,scale,phase:0,walk:0,tail:(p.t||0)*2.074,load:0,
        feet:Array.from({length:4},()=>({u,v,a:yaw,z:0,curl:0,roll:0,x:0,y:0,pivot:0,at:Infinity}))};
      prints.set(owner,s);
      return s;
    }
    if(!dt)return s;
    const turn=Math.abs(da)/.802,speed=dist*contact/(2*stride*scale)+turn;
    const moving=speed>1e-6,feet=s.feet;
    const c=Math.cos(yaw),d=Math.sin(yaw);
    s.t=t;s.u=u;s.v=v;s.z=z;s.a=yaw;
    // 身体只沿真实的脚印移动，起步先换一侧的后脚，转身时步幅换成同一小弧。
    if(moving){
      if(!s.moving||s.run!==po.run){
        s.phase=s.distance=s.vx=s.vy=s.va=0;
        s.run=po.run;
        // 若在收脚中途又走，先迈出已经抬得最高的脚。其余离地的足先着地，
        // 各自回原来的错时节奏，不能从同一相位开始，否则会变成三脚同时往前跳。
        let first=0;
        for(let k=1;k<4;k++)if(feet[k].z>feet[first].z)first=k;
        for(let k=0;k<4;k++){
          const f=feet[k];
          const offset=lag*((first>>1)-(k>>1))+spread*((first&1)-(k&1));
          f.from=null;f.at=offset-Math.floor(offset);
          // 同侧几乎同时迈出的骆驼，及奔跑中紧跟的另一只后足，不等一整轮再离地。
          f.early=f.at>.845&&!f.z?f.at:0;
          if(f.early)f.at=0;
          f.land=f.z>0&&f.at>0?Math.min(f.at,.181):0;
        }
      }
      // 站姿的第一双后足齐平。压短首次支撑段，避免最后一只脚被拖到两倍步长。
      const cycle=speed+Math.min(dt*2.9,.68*(Math.tanh((speed+s.distance)*2.57)-Math.tanh(s.distance*2.57)));
      s.distance+=speed;s.phase+=cycle;
      const blend=s.vx||s.vy||s.va?1-Math.exp(-cycle*8-dt*8):1;
      s.vx+=blend*(du/cycle-s.vx);s.vy+=blend*(dv/cycle-s.vy);s.va+=blend*(da/cycle-s.va);
      s.walk=Math.min(1,s.walk+dt*7.4);
    }else{
      if(s.moving){
        // 已抬起的脚先落，其余脚按对角线收回。停步被打断时保留真实的掌心位置。
        let first=0,raised=0;
        for(let k=0;k<4;k++){
          if(feet[k].z>1e-6)raised++;
          if(feet[k].z>feet[first].z)first=k;
        }
        for(let k=0;k<4;k++){
          const f=feet[k],near=k===first||(raised<2&&k===3-first);
          f.from=null;f.early=0;f.land=0;f.at=t+(near||f.z>1e-6?0:.151);f.span=.148;
        }
      }
      s.walk=Math.max(0,s.walk-dt*5);
    }
    s.moving=moving;
    s.tail+=dt*(2.074+s.walk*2.956);
    let transfer=0,raised=0;
    for(const f of feet)if(f.z>0)raised++;
    for(let k=0;k<4;k++){
      const f=feet[k],age=f.land?s.phase:(moving?s.phase:t)-f.at;
      const wait=moving&&!f.from&&!f.z&&raised>=(po.run?sp===SP.antelope?4:3:2);
      if(wait&&age>=0){
        // 小跑收回走路时先让另一足落稳，再屈这一侧的肘。羚羊奔跃容许有腾空段。
        f.at=s.phase;
      }else if(age>=0){
        const up=f.z>0;
        if(!f.from){
          f.from={u:f.u,v:f.v,a:f.a,z:f.z,curl:f.curl,roll:f.roll};
          // 弯路外侧要走更长的弧，给转身的摆脚多留几帧。
          if(moving)f.span=f.land||1-contact+Math.max(0,contact-.561)*turn/speed;
          f.fixed=false;
        }
        const h=sat(age/f.span),ease=h*h*(3-2*h),a=f.from;
        const w=h<.08?ease*ramp(h,.001,.08):h>.92?1-(1-ease)*ramp(1-h,.001,.08):ease;
        const lead=moving?(f.land?f.at*.5:(f.span+1)*.5-age):0;
        // 收掌前定落点。最后一点高度不能再随身体速度和拐角方向改向。
        if(!f.fixed){
          const aim=f.land?sat(a.z/lift*2.4):1;
          f.U=a.u+aim*(u+lead*s.vx-a.u);f.V=a.v+aim*(v+lead*s.vy-a.v);
          f.A=a.a+aim*arcDelta(yaw+lead*s.va-a.a);
          if(moving&&!f.land){
            // 两只前爪在原地转弯时会相向挤压。将落点和另一爪转到两者的中间朝向，
            // 按真实掌垫宽度让出横向余量。只动仍在摆动的爪，已经压实的那只始终不动。
            const q=(model.pawPlan||(model.pawPlan=pawPlan(model)))[k],mate=feet[k^1],sg=k&1?1:-1;
            const tilt=arcDelta(f.A-mate.a)*.5,mid=mate.a+tilt,c=Math.cos(mid),d=Math.sin(mid);
            const X=(f.U-mate.u)/scale,Y=(f.V-mate.v)/scale;
            const dy=sg*(Y*c-X*d+2*q.x*Math.sin(tilt))+2*q.y*Math.cos(tilt);
            const dx=(X*c+Y*d)/(q.length*1.076);
            const need=Math.min(q.y*1.92,q.width*1.135)*Math.sqrt(Math.max(0,1-dx*dx));
            const out=sg*scale*Math.min(.25,Math.max(Math.abs(s.va)*model.rig.L*.074,need-dy));
            f.U-=d*out;f.V+=c*out;
          }
          f.fixed=!!f.land||h>=.683;
        }
        const U=f.U,V=f.V,A=f.A;
        // 足底接触后保持世界位置和方向，直到下次肘膝开始弯曲。
        const range=(Math.hypot(U-a.u,V-a.v)/scale+Math.abs(arcDelta(A-a.a))*.51);
        const rise=f.land?0:Math.sin(h*Math.PI)**2*sat(range/(stride*1.27))*(moving?1:.56);
        f.u=a.u+w*(U-a.u);f.v=a.v+w*(V-a.v);f.a=a.a+w*arcDelta(A-a.a);
        f.z=a.z*(1-ease)+lift*rise;f.curl=a.curl*(1-ease)+rise*(k<2?.048:-.048);f.roll=a.roll*(1-ease)+rise*(h-.48)*.81;
        if(h===1){
          f.z=f.curl=f.roll=0;f.from=null;
          if(f.land)f.land=0;
          else if(f.early){f.at=f.early;f.early=0;}
          else f.at=moving?f.at+1:Infinity;
        }
        raised+=Number(f.z>0)-Number(up);
      }
      f.x=(c*(f.u-u)+d*(f.v-v))/scale;
      f.y=(c*(f.v-v)-d*(f.u-u))/scale;
      f.pivot=arcDelta(f.a-yaw);
      transfer+=(k&1?-1:1)*f.z;
    }
    s.load+=(1-Math.exp(-dt*23))*(Math.tanh(transfer/lift)-s.load);
    return s;
  }
  function poseMesh(model,po,p,scale,reply,u,v,z,yaw){
    const time=p.t||0;
    const {P,N}=model.t,{sp,hx,hz,bz,leg,parts,sit,rest}=model.rig;
    const {walk,run,flying}=po;
    let watch=rest||walk||flying?0:focusOf(p);
    const hare=sp.ear==='long',dog=sp===SP.dog,cat=sp===SP.cat;
    const heavy=sp===SP.brownbear||sp===SP.polarbear||sp===SP.lion||sp===SP.hippo||sp.shag||sp===SP.cow;
    const deer=sp===SP.deer,buck=deer&&p.pal?.antler,gazelle=sp===SP.antelope,hoof=sp.horns||sp.stripes||sp.hump||sp.wool;
    const low=sp===SP.otter,fox=sp===SP.fox||sp===SP.fennec;
    const speed=hare?1.68:sp.hump?.664:sp.stripes?.886:sp.wool?.916:heavy?.698:fox?1.191:dog?1.056:low?1.19:gazelle?1.167:deer?.952:.94;
    const contact=hare?.47:run?gazelle?.316:.412:sp.hump?.671:sp.stripes?.594:heavy?.698:deer?.63:gazelle?.56:.617;
    const stride=Math.min(hoof?.352:.277,(leg*.54+.014)*(run?1.366:1)*(heavy?.91:1));
    // 城堡有实走里程。支撑期间脚掌后移的世界距离正好抵消身体前移，刹车和上下坡沿用这一关系。
    let phase=time*speed*(run?1.627:1);
    const arc=walk&&!hare&&p.iw?.turned;
    const yawStep=1.014,rollover=arc&&p.iw.turn||0;
    const along=arc?(p.iw.advanced||0)*contact/(2*stride*scale):0;
    const crossing=rollover?Math.abs(rollover)/(Math.abs(rollover)+yawStep*along):0;
    if(walk&&Number.isFinite(p.iw?.d)&&scale>0){
      // 后退时承重脚相对身体向前落。过柱后继续用同一周期，不从起步姿势重新开始。
      phase=(p.iw.d-2*(p.iw.backed||0))*contact/(2*stride*scale)+(arc||0)/yawStep;
      if(phase<0)phase-=Math.floor(phase);
    }
    if(hare&&walk&&p.hopP>0)phase=p.hopP;
    const reach=Math.min(.165,(leg*.29+.007)*(run?1.47:1)*(heavy?.78:deer?.931:1));
    const ahead=run?(gazelle?.375:.506):heavy?.162:cat?.223:gazelle?.346:sp.hump?.024:.284;
    const apart=run?(gazelle?.07:.132):.5;
    const track=plant(model,po,p,scale,u,v,z,yaw,stride,contact,reach,ahead,apart);
    if(track)phase=track.phase;
    const weight=track?track.walk:walk?1:0;
    const angle=phase*TAU;
    const breath=Math.sin(time*(rest?1.958:heavy?2.004:2.63));
    const bounce=weight*(hare?.054*Math.sin(angle*.5)**4:(run?gazelle?.049:.026:deer?.015:.0086)*Math.sin(2*angle-.891));
    const hop=hare&&walk&&p.hopP>0?.097*Math.sin(Math.PI*sat((p.hopP%1)/.66)):0;
    const sway=hare?0:(run?.011:sp.hump?.039:heavy?.021:.015)*(track?track.load:weight*Math.sin(angle));
    let nod=walk?(run?.052:sp.hump?.047:sp.stripes?.039:low?.017:.024)*Math.sin(angle*2-(sp.hump?1.224:.51)):
      rest?.008*breath:sp===SP.cow?.021*breath-.038*sat(Math.sin(time*1.057))**6:sp.hump?.024*breath-.014:.019*breath;
    let look=rest?-.083+breath*.009:walk?.017*Math.sin(angle):(buck?.083:deer?.137:sp===SP.alpaca?.156:fox?.12:.077)*Math.sin(time*(buck?.786:1.078))*Math.sin(time*.379);
    const earFlick=rest?0:Math.max(0,Math.sin(time*1.487))**16*Math.sin(time*14.273);
    // 停步闻气味、反刍与侧耳。野外食草兽从肩部低头，猫科转头时抬一侧肩胛。
    const grazing=sp===SP.cow||sp.shag||sp.wool||sp.stripes||sp.hump||deer||gazelle;
    const noseDown=walk||rest||sit?0:sat(Math.sin(time*(grazing?.731:fox?1.72:1.243)-1.477))**5;
    let dip=(1-watch)*(1-(reply?.focus||0))*noseDown*(grazing?(p.wild?.369:.161):low||fox||dog?.114:cat?.072:.048);
    let swivel=walk||rest?0:Math.sin(time*2.107)*Math.max(0,Math.sin(time*.613))**4;
    // 有人在面前时停止低头觅食，先抬下巴，再略侧头、朝前收耳。
    const listen=rest?0:walk?-.009*Math.sin(angle*2):Math.sin(time*1.459+.327)*(.27+.73*watch)*(.522+.478*Math.sin(time*.829));
    let cant=listen*(dog?.226:cat?.157:fox?.135:hare?.108:deer?.074:heavy?.04:.083);
    if(track){
      // 停下吃草用的是环境时间，走路用的是里程。让脖颈接住上个动作，不瞬间抬头。
      const face=track.face||(track.face={t:track.t,watch,dip,nod,look,cant,swivel});
      const dt=track.t-face.t,h=1-Math.exp(-dt*22);
      face.t=track.t;
      watch=face.watch+=h*(watch-face.watch);
      dip=face.dip+=(1-Math.exp(-dt*9))*(dip-face.dip);
      nod=face.nod+=h*(nod-face.nod);
      look=face.look+=h*(look-face.look);
      cant=face.cant+=h*(cant-face.cant);
      swivel=face.swivel+=h*(swivel-face.swivel);
    }
    const neckBase=hx-(sp.neck?.211:dog||fox?.193:.167);
    const neckHeight=bz+(sp.neck?.191:.086);
    const arch=reply&&!sp.neck&&!rest?0.465:0;
    // 视线先于头部转动，目光偶尔停留。小跑时视线集中在前方。
    const glance=rest||po.closed?0:walk?.037*Math.sin(angle-.274):(1-.871*watch)*(.079*Math.tanh(3*Math.sin(time*1.237+.217))+.024*Math.sin(time*3.72));
    const steps=track?track.feet:[];
    if(!track&&walk)for(let i=0;i<4;i++){
      const rear=i<2,right=(i&1)===1;
      const lag=hare?(rear?0:.17):(rear?0:ahead)+(right?apart:0);
      const v=(phase+lag)%1;
      const u=sat((v-contact)/(1-contact));
      // 承重期足底匀速后移，摆动期屈肘提爪，足尖向前伸展后再着地。
      const x=stride*(v<contact?1-2*v/contact:2*u*u*(3-2*u)-1);
      const lift=Math.sin(u*Math.PI)**2;
      const z=lift*reach;
      // 原地转身的承重脚围绕身体中心反转。此期间优先换脚，随后平滑交回直行步态。
      const pivot=crossing*Math.sign(rollover)*yawStep*contact*.5*x/stride;
      steps.push({x:x*(1-crossing),z,curl:lift*.048*(rear?1:-1),roll:lift*(u-.48)*.81,pivot});
    }
    const tuck=!p.wild&&!sit&&!rest&&p._3dFold;
    const lift=tuck?ramp(time-tuck.since,0,.428)*(1-ramp(time-tuck.active,.052,.536)):0;
    let folded;
    for(const b of parts){
      const {ids,kind,w}=b;
      let x=0,y=sway,z=bounce,tilt=0,turn=0,roll=0,cx=0,cz=bz,stretch=1,inflate=1,slide=0,shoulder=0;
      if(kind==='head'||kind==='ear'||kind==='pupil'){
        const k=kind==='ear'?1:w;
        tilt=(nod-dip+watch*(hare||fox||low?.179:sp.hump?.032:heavy?.071:.111))*k;
        turn=(look+swivel*(deer||fox?.123:cat?.164:.069))*k*(1-.741*watch);
        roll=k*cant;cx=hx;cz=hz;
        if(reply){
          const v=b.collar?1-(1-arch)*(1-k)**2.01:k;
          tilt+=v*reply.pitch;turn+=v*reply.turn;roll+=v*reply.cant;y+=v*reply.lean;
        }
        const d=dip*k;
        x+=(Math.cos(d)-1)*(hx-neckBase)+Math.sin(d)*(hz-neckHeight);
        z+=(Math.cos(d)-1)*(hz-neckHeight)-Math.sin(d)*(hx-neckBase);
        z+=k*(walk?.005*Math.cos(angle):breath*(rest?.004:.008));
        if(kind==='pupil'){
          const sideStep=b.width*(glance+(reply?.glance||0));
          y+=sideStep;
          x-=b.side*sideStep*(hoof?.665:.432);
          z+=b.height*(.056*Math.sin(time*2.273)*Math.abs(glance)*7-.034*noseDown);
        }
        if(kind==='ear'){
          const flick=earFlick*w*w;
          if(reply){
            const lift=w*w*reply.ear*(b.side*reply.turn>=0?1:.563);
            x+=lift*(hare?.061:.033);y+=b.side*lift*(sp===SP.pig?.053:.022);
            z+=lift*(sp===SP.pig?.052:hare?.011:.028);
          }
          x-=flick*(b.side>0?.034:.009);
          y+=flick*(b.side>0?.025:-.008);
          const fan=deer||sp===SP.cow||sp.shag?1:hare?.893:fox?.754:.348;
          x+=fan*w*w*((b.side>0?.073:-.041)*swivel+.039*watch);
          y-=b.side*fan*w*w*.028*watch;
          z+=w*(walk?.01*Math.sin(angle*2-1.36):-.008*flick+.016*swivel*b.side*fan);
        }
      }else if(kind==='spine'){
        // 肩胛到枕骨逐环让出移位。原来末段还在随前足横向交替，却紧接着静止的第一圈颈椎。
        const free=1-ramp(b.x,.428,.886),k=bell((b.x-.313)/.613)*free;
        inflate+=k*breath*(walk?.007:rest?.038:.023);
        stretch+=k*breath*(walk?.003:.012);
        y*=1+free*(Math.cos(b.x*1.96)-1);
        if(arch){
          // 抚摸时肩带稍先于脖子侧倾。传到枕部时已经接近头的转角，末端不折成肘。
          const h=arch*ramp(b.x,0.042,0.928);cx=hx;cz=hz;
          tilt+=h*reply.pitch;turn+=h*reply.turn;roll+=h*reply.cant;y+=h*reply.lean;
        }
        if(walk||track){
          z+=weight*free*b.x*(hare?.04:run?.017:.009)*Math.sin(angle);
          const k=bell((b.x-.482)/.342)*free;
          slide=(steps[3].x-steps[2].x)*.414*k;
          shoulder=(steps[3].z-steps[2].z)*.694*k;
        }
      }else if(kind==='tail'){
        const wag=(track&&!dog?track.tail:time*(dog?6.729:walk?5.03:2.074))-w*1.683;
        const swish=sp===SP.cow||sp.stripes||sp.hump||sp.shag;
        const swing=swish?.061+.218*sat(Math.sin(time*.931))**5:.099;
        y+=Math.sin(wag)*w*w*(rest?.009:sit?.031:dog?.121:cat?.169:swing);
        z+=Math.cos(wag*.731)*w*(rest?.003:dog?.026:cat?.053:.011);
        // 海獭的重尾贴地，回应交给头颈和眼神，避免凭空提起尾端。
        if(reply&&!low){
          y+=w*w*reply.tail*reply.tip*(dog?.136:cat?.043:swish?.059:.024);
          z+=w*reply.tail*(cat?.074:dog?.054:.019);
        }
        if(lift&&b.hook){
          const M=folded??=turnTail(b.hook,lift),i=12*b.link;
          // 截面和毛色随骨节一起转。活动中保留耳后和尾尖方向错开的余势。
          for(const j of ids){
            const px=P[j],py=P[j+1],pz=P[j+2],nx=N[j],ny=N[j+1],nz=N[j+2];
            posedP[j]=M[i]*px+M[i+1]*py+M[i+2]*pz+M[i+3];
            posedP[j+1]=M[i+4]*px+M[i+5]*py+M[i+6]*pz+M[i+7]+y;
            posedP[j+2]=Math.max(0,M[i+8]*px+M[i+9]*py+M[i+10]*pz+M[i+11]+z+hop);
            posedN[j]=M[i]*nx+M[i+1]*ny+M[i+2]*nz;
            posedN[j+1]=M[i+4]*nx+M[i+5]*ny+M[i+6]*nz;
            posedN[j+2]=M[i+8]*nx+M[i+9]*ny+M[i+10]*nz;
          }
          continue;
        }
        if(rest||sit)z=Math.max(z,-.003);
        if(flying){
          // 起飞时尾巴从绕身的弯钩姿势转回身后。两片尾鳍随尾根一起转，
          // 把迎风面让给翼尖，下拍时也不会让尾鳍比翼尖更宽。
          cx=-model.rig.L;
          turn=.716+.071*Math.sin(time*2.174);
          z-=w*w*.136;
        }
      }else if(kind==='foot'){
        z*=1-w;y*=1-w;
        if(flying){
          // 小龙抬前腕，后腿向尾根收，四只脚保持足尖下垂。
          x-=w*(b.rear?.143:.059);z+=.093*w;
          tilt=-.208*ramp(w,.526,1);
          cx=b.rear?-.28:.256;cz=.063;
        }else if(walk||track){
          const k=(b.rear?0:2)+(b.side>0?1:0),s=steps[k];
          x=s.x*w+s.curl*4*w*(1-w);
          if(track)y+=s.y*w;
          z+=s.z*w;
          tilt=s.roll*ramp(w,.746,1);
          cx=(b.rear?-.622:.512)*model.rig.L;cz=.064;
          if(s.pivot){
            turn=s.pivot*w;
            x+=cx*(Math.cos(turn)-1);
            y+=cx*Math.sin(turn);
          }
        }
      }
      if(kind==='wing'){
        // 扇翼和收翼都围绕同一对肩关节。落地时翼指沿肋侧向后折，飞行时再朝外展开。
        const sway=b.side*Math.sin(time*(flying?7.83:walk?4.147:2.513)-.121);
        const beat=flying?(po.glide?.093:.553)*sway:(rest?.028:walk?.116:.053)*sway;
        const tuck=b.side*(flying?0:rest?1.043:sit?.827:walk?.566:.763);
        const c=Math.cos(beat),s=Math.sin(beat),a=Math.cos(tuck),d=Math.sin(tuck);
        const py=b.side*.112,pz=bz+.139;
        for(const j of ids){
          const x=P[j],y=P[j+1]-py,z=P[j+2]-pz,nx=N[j],ny=N[j+1],nz=N[j+2];
          const v=c*y-s*z,n=c*ny-s*nz;
          posedP[j]=a*x-d*v;posedP[j+1]=py+d*x+a*v;posedP[j+2]=Math.max(.009,pz+s*y+c*z);
          posedN[j]=a*nx-d*n;posedN[j+1]=d*nx+a*n;posedN[j+2]=s*ny+c*nz;
        }
        continue;
      }
      const co=Math.cos(tilt),si=Math.sin(tilt),cy=Math.cos(turn),sy=Math.sin(turn);
      const cr=Math.cos(roll),sr=Math.sin(roll);
      const xx=co*cy,xy=-sy*cr-si*cy*sr,xz=sy*sr-si*cy*cr;
      const yx=co*sy,yy=cy*cr-si*sy*sr,yz=-cy*sr-si*sy*cr;
      const zy=co*sr,zz=co*cr;
      const ox=x+cx-xx*cx-xz*cz,oy=y-yx*cx-yz*cz,oz=z+hop+cz-si*cx-zz*cz;
      const floorGuard=kind==='tail'||kind==='foot';
      for(let i=0;i<ids.length;i++){
        const j=ids[i],px=P[j],py=P[j+1],pz=P[j+2],nx=N[j],ny=N[j+1],nz=N[j+2];
        posedP[j]=xx*px+(slide+xy)*py+xz*pz+ox;
        posedP[j+1]=yx*px+yy*py*inflate+yz*pz+oy;
        // 腹部承重时呼吸集中在背部和肋侧，胸骨与贴地毛尖不随呼吸陷入地面。
        const breathScale=(rest||sit)&&kind==='spine'?Math.min(1,pz*7.91):1;
        const h=si*px+zz*pz+oz+breathScale*(stretch-1)*(pz-bz)+(shoulder+zy)*py;
        posedP[j+2]=floorGuard?Math.max(0,h):h;
        posedN[j]=xx*nx+xy*ny+xz*nz;
        posedN[j+1]=yx*nx+yy*ny+yz*nz;
        posedN[j+2]=si*nx+zy*ny+zz*nz;
      }
    }
    return track;
  }

  /* ---------- 模板（按物种、毛色、基础姿态缓存） ---------- */
  const cache = new Map(), heights = new Map(), prepared = new Map();
  function spec(species,human=PP.G?.isle&&PP.SPR?.HUMAN?.has(species)) {
    if(human)return Object.assign({}, SP[species] || {}, { plan: 'upright', quills: species === 'hedgehog' ? 1 : 0 });
    return SP[species] || SP.cat;
  }
  function poseOf(p,sp,atFrame,reply) {
    const a=p.anim||'idle',sleep=/sleep|nap|lie|dream/.test(a)||!!p.sleeping,sit=!sleep&&/sit|groom|knead|eat|drink|type|think|beg|wash|purr/.test(a),walk=!sleep&&!sit&&(/walk|run|trot|hop|zoom|chase|fetch/.test(a)||sp.ear==='long'&&/jump|fall|land/.test(a));
    // pet.update 可能把剩余眨眼时间减到负数。负值代表上一次眨眼已结束。
    const affection=reply?.blink||0;
    // 野外观察和梳毛给的是“现在闭眼”。自己养的伙伴才有 .12 → 0 秒的剩余时长，
    // 不能把 true 比成 1 秒，导致每次都停在半睁。
    const timed=typeof p.blinking==='number'&&p.blinking>0;
    const blink=timed||p.blinking===true||affection>.609,eyes=affection>.289&&affection<=.609?'sleepy':p.expr?.eyes||p.eyes;
    if(sculpted.has(sp)){
      const half=!sleep&&eyes!=='closed'&&(eyes==='sleepy'||timed&&affection<=.609&&(p.blinking>.09||p.blinking<.03));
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
  // 近距毛色需要经得起斜阳和天光。只映射原有毛色，异色与 2D 图鉴仍沿用原数据。
  const portraitPalette=new Map([
    [SP.pig,{'#f7b8bc':{base:'#d9aa98',dark:'#9c675f',light:'#f6d9be',inner:'#bb756d',paw:'#79504b',nose:'#c68076'},
      '#f8d2c8':{base:'#e4c7af',dark:'#674942',light:'#f8e8ca',inner:'#c68875',paw:'#76534c',nose:'#cf9281'}}],
    [SP.yak,{'#3a2e2a':{base:'#625043',dark:'#2a2630',light:'#b59d80',inner:'#967768',paw:'#423740',nose:'#322a2b',horn:'#d2b892'}}],
    [SP.cow,{'#ffffff':{base:'#f5eede',dark:'#362d31',light:'#fff8ee',inner:'#c08a7d',patch:'#3d363a',muzzle:'#d99f8d',horn:'#d2b993'}}],
    [SP.alpaca,{'#f4ead8':{base:'#e8d2af',dark:'#997653',light:'#fff2d7',inner:'#c99173',paw:'#7b594a'}}],
    [SP.sheep,{'#f0e2d0':{base:'#dbc9b6',dark:'#9b7d6f',light:'#fff1da',inner:'#c4907f',wool:'#f3e7d0',woolShade:'#c7ab8a'},
      '#4a4046':{base:'#55484b',dark:'#2a2428',light:'#867675',wool:'#ebe0cb',woolShade:'#c0a583'}}],
    [SP.deer,{'#c8844a':{base:'#b57a4d',dark:'#694233',light:'#fff1da',inner:'#b57f65'}}],
    [SP.antelope,{'#d8a060':{base:'#c0905d',dark:'#79503d',light:'#fff1dd',inner:'#c58f72'}}],
    [SP.hippo,{'#9a8aa8':{base:'#968985',dark:'#534950',light:'#d3a595',inner:'#ad766f',paw:'#6d5b5c',muzzle:'#aa8e86'}}],
    [SP.zebra,{'#f6f6f6':{base:'#ece4d4',dark:'#372f33',light:'#fffdfa',inner:'#a07869',muzzle:'#524447'}}],
    [SP.tiger,{'#f0903a':{base:'#d48542',dark:'#382525',light:'#fff3dc',inner:'#c28a70',paw:'#e6aa6b',nose:'#b06358'}}],
    [SP.snowleopard,{'#d8d6cc':{base:'#d2c8b8',dark:'#49434a',light:'#fffbec',inner:'#bb978a',paw:'#eadacd',nose:'#a56565'}}],
    [SP.camel,{'#d8a868':{base:'#ca955e',dark:'#925c36',light:'#f2d4a3',inner:'#bc866a',nose:'#58372a',paw:'#8f5d38'},
      '#a87a4a':{base:'#a57450',dark:'#694030',light:'#e4ba91',inner:'#b7755c',nose:'#3c291f',paw:'#67452c'}}],
    [SP.lion,{'#e0a85a':{base:'#cd9958',dark:'#62392b',light:'#f7dfb4',inner:'#b1745e',mane:'#8c4d2d',mane2:'#b07139'}}],
    [SP.dog,{'#d98a46':{base:'#cd854b',dark:'#834425',light:'#faebd2',inner:'#be856d',paw:'#f7e3c9'}}],
    [SP.cat,{'#e8893c':{base:'#d98b47',dark:'#994423',light:'#ffe4bc',inner:'#d98f79',paw:'#f3b77c',nose:'#c47c6f'}}],
    [SP.dragon,{'#74cfa0':{base:'#72a891',dark:'#32695c',light:'#ecd49a',inner:'#e2ae68',paw:'#457867'}}],
    [SP.chick,{'#ffd84a':{base:'#ebc45f',dark:'#bd8843',light:'#ffedbd',inner:'#ffb471',paw:'#c57439',nose:'#d78237'}}],
    [SP.parrot,{'#e8402a':{base:'#c85a40',dark:'#415e93',light:'#efbf58',tail:'#415e93',tail2:'#efbf58',crest:'#d46342'},
      '#4ab84a':{base:'#719c5a',dark:'#345939',light:'#c7d479',tail:'#456597',tail2:'#649454',crest:'#dcaf4d'}}],
    [SP.penguin,{'#2c3548':{base:'#364255',dark:'#1f2837',light:'#f1eadb',inner:'#d9ac6c',paw:'#ca8447',nose:'#c57d40'},
      '#363f54':{base:'#354253',dark:'#222637',light:'#f2eadb',inner:'#d5a45b',paw:'#534344',nose:'#392f39',neck:'#ddb453'}}],
    [SP.octopus,{'#f28aa8':{base:'#cf7973',dark:'#853f48',light:'#f2bfa5',inner:'#da938b',paw:'#b15756'}}]
  ]);
  function appearance(p,sp) {
    const P=Object.assign({base:'#c49a76',dark:'#6d5144',light:'#eee0cd'},p.pal);
    if(sp===SP.rabbit&&p.d.lop)P.lop=true;
    // 以品种确定骨点，改肤色不应改变轮廓。无存档的野生居民也带有同一字段。
    P.breed=p.d.shiny&&!p.d.coatOverride?'shiny':p.d.coat;
    if(P.breed!=='shiny')Object.assign(P,portraitPalette.get(sp)?.[P.base]);
    const kind=p.d.species+'|'+(sp.plan||'quad')+(P.lop?'|lop':'')+'|'+(P.breed||'');
    return {P,kind,prefix:kind+'|'+JSON.stringify(P)+'|'};
  }
  // 桌面像素画的纯色放大成立体表面会过曝。只在建立 3D 模板时压住大面积白色、
  // 朱红和明黄；眼中小亮点保留。腹面借冷色填光，不按实时光照重复染色。
  const eyeSpark=hex('#fff8e8');
  function pigment(target,i,c,n,z){
    const r=c[0],g=c[1],b=c[2],l=.258*r+.652*g+.09*b;
    const spread=Math.max(r,g,b)-Math.min(r,g,b);
    const mute=.083+.201*ramp(spread,.268,.792);
    const light=ramp(l,.638,1),warm=ramp(l,.219,.789),cool=ramp(-n,.079,.921)*warm;
    const ivory=1-.066*light,contact=1-.077*ramp(z,.139,.008);
    const k=ivory*contact;
    if(c===eyeSpark){target.set(c,i);return;}
    target[i]=sat(k*(r+(l-r)*mute+.016*warm-.034*cool)+.012*(1-l));
    target[i+1]=sat(k*(g+(l-g)*mute-.004*light-.013*cool)+.009*(1-l));
    target[i+2]=sat(k*(b+(l-b)*mute-.029*light+.034*cool)+.018*(1-l));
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
    for(let i=0;i<t.P.length;i++){
      packed.P.set(t.P[i],i*3);packed.N.set(t.N[i],i*3);
      pigment(packed.C,i*3,t.C[i],t.N[i][2],t.P[i][2]/zmax);
    }
    const result={t:packed,zmax,rig:t.rig?packRig(t):null,head:t.head,binds:bindIndices(t)};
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
  // 用实际趾底的落点画承重影。底环索引随模板复用，不按理想化腿长在腹部下面猜位置。
  function supportRings(t,sp){
    const src=t.t.P,quad=!!t.rig,oct=sp===SP.octopus;
    const four=quad||sp===SP.porcupine||sp===SP.seal||sp===SP.hedgehog||sp===SP.hamster&&t.binds?.fore0Pad;
    const groups=Array.from({length:oct?8:four?4:2},()=>[]);
    if(quad){
      for(const part of t.rig.parts){
        if(part.kind!=='foot'||part.w<.99)continue;
        const group=groups[(part.rear?2:0)+(part.side>0?1:0)];
        for(const j of part.ids)if(src[j+2]<t.zmax*.027)group.push(j);
      }
    }else if(oct){
      // 八支腕足各自取最贴地的一段，吸盘抬起时权重会随尖端自然淡出。
      for(let j=0;j<src.length;j+=3){
        if(src[j+2]>t.zmax*.033||Math.hypot(src[j],src[j+1])<t.zmax*.31)continue;
        const k=Math.round(Math.atan2(src[j+1],src[j])*8/TAU);
        groups[(k+8)%8].push(j);
      }
    }else if(four){
      for(let i=0;i<4;i++){
        const ids=t.binds[limbKey(i%2?1:-1,i>1)+'Pad'];
        if(ids)groups[i].push(...ids);
      }
    }else if(sp.plan==='bird'||sp.plan==='upright'||sp.plan==='round'){
      // 这些非骨骼脚掌只选最低的一圈，避免把身后的尾尖当成第三只脚。
      for(let j=0;j<src.length;j+=3){
        if(src[j+2]>t.zmax*.029||Math.abs(src[j])>.308*t.zmax||Math.abs(src[j+1])<.024*t.zmax)continue;
        groups[src[j+1]>0?1:0].push(j);
      }
    }
    return groups.filter(g=>g.length>=3).map(g=>{
      let x=0,y=0;
      for(const j of g){x+=src[j];y+=src[j+1];}
      x/=g.length;y/=g.length;
      let radius=0,center=0,min=Infinity;
      for(const j of g){
        const r=(src[j]-x)**2+(src[j+1]-y)**2;
        if(r<min){min=r;center=j;}
        radius=Math.max(radius,r);
      }
      return {j:center,r:Math.max(.03,Math.min(.079,Math.sqrt(radius)*.689/t.zmax))};
    });
  }
  function supportAt(model,sp,z,h,swing){
    const rings=model.pads||(model.pads=supportRings(model,sp));
    const hits=[];
    for(const {j,r} of rings){
      const dz=Math.max(0,(posedP[j+2]-z)/h);
      const wt=1-ramp(dz,.013,.098);
      if(wt>.006)hits.push([posedP[j],posedP[j+1],j,h*r*(1.146-.146*wt),wt]);
      // 已经不承重的爪仍可能在草尖以下。保留到叶片可达的高度，
      // 但不再把脚算到地板贴合、身体支撑或足印阴影中。
      else if(dz*h<1.17)swing.push([posedP[j],posedP[j+1],j,h*r*1.146,0]);
    }
    return hits;
  }
  // 每爪在自己的支撑面上落地。跨板缝取趾垫能托住的最高面，换脚时由承重脚带动胸腹，
  // 只对足部接近地面的顶点做余量修正。跳跃、野生动物与主角各用原本的支撑方式。
  // 除了趾垫的覆盖范围，还取实际底边的八个方位。它们随骨架前后摆，不依赖体长反推一个固定的脚宽。
  // 尾巴、后鳍一类离脚很远的低点单独托起，不能因此把整个身体架在一小块石头上。
  function heels(model,sp){
    const P=model.t.P,groups=model.pads.map(({j})=>({j,ids:[],r:[]})),tip=new Map();
    for(let j=0;j<P.length;j+=3){
      const dz=P[j+2]/model.zmax;
      if(dz>.129)continue;
      let near,dis=model.zmax*model.zmax*.054;
      for(const g of groups){
        const x=P[j]-P[g.j],y=P[j+1]-P[g.j+1],d=x*x+y*y;
        if(d<dis){near=g;dis=d;}
      }
      if(near&&sp===SP.seal&&dz<.043){
        const key=1024*Math.round(P[j]*20/model.zmax)+Math.round(P[j+1]*20/model.zmax);
        const k=(near.sole||(near.sole=new Map())).get(key);
        if(k===undefined||P[k+2]>P[j+2])near.sole.set(key,j);
      }
      if(near&&dz>.048)continue;
      if(!near){
        const key=1024*Math.round(P[j]*29/model.zmax)+Math.round(P[j+1]*29/model.zmax);
        const k=tip.get(key);
        if(k===undefined||P[k+2]>P[j+2])tip.set(key,j);
        continue;
      }
      const g=near,x=P[j]-P[g.j],y=P[j+1]-P[g.j+1];
      const k=(Math.round(Math.atan2(y,x)*8/TAU)+8)%8,r=x*x+y*y;
      if(!(g.r[k]>r)){g.r[k]=r;g.ids[k]=j;}
    }
    return {sides:groups.map(g=>({j:g.j,ids:g.ids.filter(j=>j!=null).concat(g.sole?[...g.sole.values()]:[])})),extra:[...tip.values()]};
  }
  // 轴向八点量不到宽掌后侧的弧角，北极熊走过台阶时脚跟会扎进上一级。
  // 沿各爪自身轮廓保留不同方向的支点，只有这些点跨过棱边才展开完整底环。
  function pawEdges(model){
    const groups=[[],[],[],[]],src=model.t.P;
    for(const b of model.rig.parts)if(b.kind==='foot'&&b.w===1){
      const sole=groups[(b.rear?2:0)+(b.side>0?1:0)];
      for(const j of b.ids)if(src[j+2]<model.zmax*.052)sole.push(j);
    }
    return groups.map((sole,k)=>{
      const outer=new Set();
      for(let i=0;i<16;i++){
        const u=Math.cos(i*TAU/16),v=Math.sin(i*TAU/16);
        let far=-Infinity,hit;
        for(const j of sole){
          const d=src[j]*u+src[j+1]*v;
          if(d>far){far=d;hit=j;}
        }
        if(hit!=null)outer.add(hit);
      }
      return {pad:model.pads[k]?.j,leg:k^2,sole,outer:Array.from(outer)};
    });
  }
  function fitDeck(model,contacts,d,z,height,sp,track){
    if(!contacts?.length||!d?.at)return z;
    const limit=height*.193,{sides,extra}=model.heels||(model.heels=heels(model,sp));
    const paws=track&&(model.pawEdges||(model.pawEdges=pawEdges(model)));
    let amount=0,weight=0,peak=0;
    for(const c of contacts){
      const [u,v,J,,w]=c,r=Math.min(.194,c[3]*.716),t=r*.71;
      if(paws){
        const paw=paws.find(a=>a.pad===J);
        const center=d.at(u,v);
        let h=center,lo=h;
        for(const j of paw.outer){
          const q=d.at(posedP[j],posedP[j+1]);
          lo=Math.min(lo,q);h=Math.max(h,q);
        }
        if(h-lo>.000001){
          let gap=-Infinity,touch;
          for(const j of paw.sole){
            // 轮廓一侧已经能托住掌面，略高于它的爪尖不必再查同一块踏板。
            if(posedP[j+2]+gap>=h)continue;
            const surface=d.at(posedP[j],posedP[j+1]);
            if(surface-posedP[j+2]>gap){gap=surface-posedP[j+2];touch=j;}
          }
          c.clearance=Math.min(limit,gap);
          h=z+gap+track.feet[paw.leg].z*height/model.zmax;
          // 脚心探过下一阶时，接触影仍贴在后掌踏实的石沿上。
          if(h>center+.016&&w>.96)c.touch=touch;
        }
        const rise=Math.max(-limit,Math.min(limit,h-z));
        c.lift=rise;amount+=rise*w;weight+=w;peak=Math.max(peak,Math.abs(rise));
        continue;
      }
      let h=Math.max(d.at(u,v),d.at(u-r,v),d.at(u+r,v),d.at(u,v-r),d.at(u,v+r),
        d.at(u-t,v+t),d.at(u+t,v+t),d.at(u+t,v-t),d.at(u-t,v-t));
      // 海豹后鳍的着地点能铺成一把扇子。窄门槛有时只经过鳍掌中部，沿实际足面再取样。
      for(const group of sides)if(group.j===J){
        for(const j of group.ids){
          const dz=Math.max(0,posedP[j+2]-posedP[J+2]-.008);
          h=Math.max(h,d.at(posedP[j],posedP[j+1])-dz);
        }
        break;
      }
      const rise=Math.max(-limit,Math.min(limit,h-z));
      c.lift=rise;amount+=rise*w;weight+=w;peak=Math.max(peak,Math.abs(rise));
    }
    let toe=0,I;
    for(const j of extra){
      const dz=d.at(posedP[j],posedP[j+1])-posedP[j+2];
      if(dz>toe){toe=dz;I=j;}
    }
    const tol=track?.000001:.007;
    if(peak<(track?tol:.011)&&toe<.009)return z;
    const body=amount/Math.max(.976,weight),raw=posedP;
    let limb=0;
    for(const c of contacts){
      c.delta=(c.lift-body)*c[4];
      if(c.clearance!=null)c.delta=Math.max(c.delta,c.clearance-body);
      limb=Math.max(limb,Math.abs(c.delta));
    }
    if(Math.abs(body)>(track?tol:.0001))for(let j=2;j<model.t.P.length;j+=3)raw[j]+=body;
    if(limb<tol&&toe<.007)return z+body;
    const {ids,weights}=model.soles||(model.soles=solesOf(model));
    for(let k=0;k<ids.length;k++){
      if(weights[k]<.012)continue;
      const j=ids[k],x=raw[j],y=raw[j+1];
      let near=Infinity,delta=0;
      for(let h=0;h<contacts.length;h++){
        const c=contacts[h],dx=x-c[0],dy=y-c[1],l=dx*dx+dy*dy;
        if(l<near){near=l;delta=c.delta;}
      }
      if(toe>.006){
        const dx=posedP[j]-posedP[I],dy=posedP[j+1]-posedP[I+1];
        delta+=Math.max(0,Math.min(limit,toe)-body-delta)*Math.max(0,1-(dx*dx+dy*dy)/(height*height*.084))**2;
      }
      posedP[j+2]+=delta*weights[k];
    }
    return z+body;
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
  let admission=null;
  function releaseWarm(){
    prints=new WeakMap();
    admission=null;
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
  // 只在已明确展开的启程签上准备野生伙伴。沿用同一份待上屏模型，
  // 不把工作线程接单或完成作为进入的条件。普通 warm 一调用就接管它。
  function reserve(p,id){
    if(admission||pending||prepared.size||PP.G?.isle||!PP.DEST?.LIST?.includes(id))return;
    const lease=admission={};
    warm(p,id,null,lease);
    return keep=>{
      if(admission!==lease)return;
      admission=null;
      if(!keep){pending?.finish(false);prepared.clear();}
    };
  }
  function warm(p,id,onStart,lease){
    if(!lease)admission=null;
    const settings=PP.G?.save?.settings;
    const starting=settings?.mode==='mini'&&settings.isle&&!settings.taskbar;
    if(unavailable||PP.noWarm||!window.Worker||!window.Blob||!window.URL?.createObjectURL||(!PP.G?.isle&&!starting&&!lease)){
      pending?.finish(false);prepared.clear();return Promise.resolve(false);
    }
    const actors=[],poses=[];
    function include(p,resident=false){
      const species=p?.d?.species;
      if(!Object.hasOwn(SP,species))return;
      const human=!!PP.SPR?.HUMAN?.has(species),sp=spec(species,human),actor=actors.length;
      if(sp.aqua){
        const coat=p.d.shiny&&!p.d.coatOverride?'shiny':p.d.coat;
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
  function put(m, p, u, v, z, yaw, height, deck) {
    const sp = spec(p.d.species);
    const reply=p.wild?null:responseOf(p,sp,u,v);
    if(sp.aqua){
      if(!PP.AQUA)return;
      const id=sp.aqua,coat=p.d.shiny&&!p.d.coatOverride?'shiny':p.d.coat;
      const size=height*({frog:.35,crab:.31,turtle:.27,shark:.285,gardeneel:.34}[id]||.22);
      const walking=/walk|run/.test(p.anim),rest=aquaRest(p);
      const key=aquaKey(id,coat,rest),ready=prepared.get(key);
      if(ready){prepared.delete(key);PP.AQUA.avatar(id,coat,rest,ready);}
      const phase=(p.t||0)*(walking?7:rest?1:3);
      const lift=id==='shark'?((coat==='whale'?.316:.26)+.018*Math.sin(phase)):id==='frog'&&walking?.125*Math.max(0,Math.sin(phase)):0;
      PP.AQUA.put(m,id,u,v,z+lift*size*2.45,yaw,size,{lod:1,coat,avatar:true,grounded:true,phase,walking,rest,
        reaction:reply?.focus||0,wag:id==='shark' ? (rest ? .023 : .085+.0108*(reply?.tail||0)) : 0});
      return;
    }
    let po=poseOf(p,sp,undefined,reply);
    const look=appearance(p,sp);
    if(po.f.walk&&Number.isFinite(p.iw?.d)&&height>0&&!sculpted.has(sp)){
      // 每四分之一周期，着地的脚恰好后移一个 stepReach，抵消世界里的前进量。
      // 走得慢、停下或切到奔跑时都沿用同一个里程，脚趾不在地面上来回滑。
      const reach=stepReach(sp);
      if(reach){
        const standing=heights.get(look.kind)||tpl(p,sp,poseOf(p,sp,0),look).zmax;
        const distance=reach*height/(ZK*standing);
        po=poseOf(p,sp,(((p.iw.d-2*(p.iw.backed||0))/distance+(p.iw.turned||0)*3.6)%4+4)%4);
      }
    }
    const T0=tpl(p,sp,po,look);
    const s = (height / ZK) / T0.zmax, cy = Math.cos(yaw), sy = Math.sin(yaw), pk = 32 * (m.pick || 0), t = T0.t;
    if(posedP.length<t.P.length){posedP=new Float32Array(t.P.length);posedN=new Float32Array(t.P.length);}
    const track=T0.rig&&poseMesh(T0,po.f,p,s,reply,u,v,z,yaw);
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
    const posed=T0.rig||headGesture(T0,po,p,sp,blend&&blend.P.length===t.P.length,reply);
    const q=posed?posedP:t.P,nn=posed?posedN:t.N,c=t.C,idx=t.I,base=m.m.length;
    // 先旋转唯一顶点。共享边的相邻三角形只复制最终坐标，不重复做世界变换。
    for(let j=0;j<t.P.length;j+=3){
      const x=q[j],y=q[j+1],nx=nn[j],ny=nn[j+1];
      posedP[j]=u+(x*cy-y*sy)*s;posedP[j+1]=v+(x*sy+y*cy)*s;posedP[j+2]=z+q[j+2]*s*ZK;
      posedN[j]=nx*cy-ny*sy;posedN[j+1]=nx*sy+ny*cy;posedN[j+2]=nn[j+2];
    }
    const ground=height>0&&!p.held&&!p.airborne&&!p.inBed&&!p.isleSpot&&!(p._sleepAt&&po.f.sleep)&&
      !/jump|fall|fly|glide|held/.test(p.anim||'');
    const swing=ground&&!po.f.sleep?[]:null;
    const contacts=swing?supportAt(T0,sp,z,height,swing):null;
    if(deck)z=fitDeck(T0,contacts,deck,z,height,sp,track);
    else fitGround(T0,p,u,v,z,height);
    if(contacts)for(const q of contacts){
      if(q.touch!=null){q[0]=posedP[q.touch];q[1]=posedP[q.touch+1];q[2]=q.touch;}
      q[2]=posedP[q[2]+2];
    }
    if(swing)for(const q of swing)q[2]=posedP[q[2]+2];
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
    if(ground)(m.feet||(m.feet=[])).push([u,v,z,height,yaw,sp.plan==='quad'?1:0,contacts,swing]);
  }
  // 只供主岛按统一体高放置伙伴时使用。长背、低肩或宽鳍的伙伴需要给转身和近景留空间。
  // 主岛按 6.24 高绘制四足时，收窄过大的前探量至 2.1～2.7 格，海獭的头尾总长降至约 5 格。
  const homeSizes = new Map(Object.entries({
    otter:.66,seal:.68,hippo:.82,capybara:.77,pig:.79,
    polarbear:.76,brownbear:.96,tiger:.92,snowleopard:.94,cow:.96,yak:.93,albatross:.96
  }));
  function homeScale(species){return homeSizes.get(species)||1;}
  PP.PET3DM = { put, respond, SP, homeScale, warm, startWarm, releaseWarm, reserve, has: (sp) => !!SP[sp] };
})();
