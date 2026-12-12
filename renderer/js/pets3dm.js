// 3D 场景里的宠物（0.43）：每只宠物有两套形象——极简模式（任务栏）还是原来的 2D 像素画，浮岛、传送门那头这些 3D 场景里是真正的 3D 模型。
// 每个物种按它真实的身体结构搭（四条腿的兽、鸟、圆滚滚的小东西、直立的小人……），耳朵、尾巴、嘴、角、鬃毛按物种来，
// 颜色和花纹（虎斑、狸花、奶牛猫、暹罗的重点色、斑点、条纹）用这只宠物自己的配色；会走路（四条腿交替迈）、坐下、趴下睡觉、喘气。
(function () {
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
  // 眼睛是贴在脸上的薄透镜；高光随同一个表面转，不会变成悬空的白球。
  function eye(t, c, r, closed, side = 1, ya = 0) {
    const m = MAT().flat, cy = Math.cos(ya), sy = Math.sin(ya);
    const W = (x, y, z) => [c[0] + x * cy - y * sy, c[1] + x * sy + y * cy, c[2] + z];
    const ink = hex('#302932');
    if (closed) {
      const pts = [];
      for (let i = 0; i < 7; i++) { const y = (i / 6 - 0.5) * r * 1.65; pts.push(W(r * 0.1, y, -r * 0.14 + y * y / r * 0.45)); }
      tube(t, pts, r * 0.09, r * 0.09, ink, m, 6); return;
    }
    ell(t, c, [r * 0.24, r * 0.74, r], () => ink, m, 10, 16, 0, ya);
    ell(t, W(r * 0.18, 0, -r * 0.12), [r * 0.12, r * 0.49, r * 0.68], (d) => mix(hex('#47372e'), hex('#8e6950'), Math.max(0, -d[2]) * 0.65), m, 8, 12, 0, ya);
    ell(t, W(r * 0.28, -side * r * 0.17, r * 0.34), [r * 0.08, r * 0.20, r * 0.24], () => hex('#fffaf0'), m, 5, 8, 0, ya);
    ell(t, W(r * 0.28, side * r * 0.21, -r * 0.39), [r * 0.06, r * 0.09, r * 0.09], () => hex('#f8e8ce'), m, 4, 6, 0, ya);
  }
  // 猫、狐狸、兔子的耳廓：有厚度的叶形曲面，内耳就在表面上，不叠两根圆锥。
  function earLeaf(t, b, tip, width, depth, base, inner, m, round = false, cup = false, tipped=false) {
    const side = nrm([0, tip[2] - b[2], b[1] - tip[1]]), rows = 10, cols = 14, G = [];
    const point = (u, a) => {
      const shape = Math.pow(Math.max(0.00001, Math.sin(Math.PI * u)), round ? 0.7 : 0.84) * (cup ? 1.42 - u * .96 : 1.14 - u * 0.45);
      const bend = Math.sin(Math.PI * u) * depth * (cup ? .37 - .85 * Math.max(0, Math.cos(a)) ** 6 : .25);
      return [b[0] + (tip[0] - b[0]) * u + Math.cos(a) * depth * shape + bend,
        b[1] + (tip[1] - b[1]) * u + side[1] * Math.sin(a) * width * shape,
        b[2] + (tip[2] - b[2]) * u + side[2] * Math.sin(a) * width * shape];
    };
    for (let i = 0; i <= rows; i++) { const u = i / rows, row = []; for (let j = 0; j <= cols; j++) {
      const a = j / cols * Math.PI * 2, q = point(u, a), du = sub(point(Math.min(.9999, u + .001), a), point(Math.max(.0001, u - .001), a)), da = sub(point(u, a + .001), point(u, a - .001));
      const n = nrm(cross(da, du)); const inset = Math.cos(a) > .62 && u > .18 && u < .82;
      const rim = cup && Math.cos(a) > .5 && u < .9;
      row.push([q, n, tipped&&u>.79?inner:rim ? mix(inner,base,Math.abs(Math.sin(a)) > .5 ? .68 : .12) : inset ? mix(inner, base, .12) : base]);
    } G.push(row); }
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const A=G[i][j], B=G[i][j+1], C=G[i+1][j+1], D=G[i+1][j];
      push(t,A[0],B[0],C[0],A[1],B[1],C[1],A[2],B[2],C[2],m); push(t,A[0],C[0],D[0],A[1],C[1],D[1],A[2],C[2],D[2],m);
    }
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
  /* 花纹：按身上的位置（沿身子 s、绕身子一圈 d）决定这一点是什么颜色 */
  function coatColor(P, pat, s, d) { const base = hex(P.base), dark = hex(P.dark), light = hex(P.light); if (P.patch && Math.sin(s*10+d[1]*3)+Math.cos(d[2]*7-s*5)>.45) return hex(P.patch);
    if (P.spots && d[2]>.0 && Math.sin(s*31)*Math.cos(d[1]*19)>.60) return light;
    const belly = d[2] < -0.35 || (pat === 'tux' && d[2] < 0.05 && s > 0.55);
    if (belly) return mix(base, light, pat === 'solid' ? 0.15 : 0.85);
    if (pat === 'tabby' || pat === 'mackerel' || pat === 'stripe' || pat === 'tiger') { if (d[2] > -0.1 && Math.sin(s * 34) > 0.35) return mix(base, dark, pat === 'mackerel' ? 0.85 : 0.6); }
    if (pat === 'spot' || pat === 'spots' || pat === 'leopard') { if (Math.sin(s * 23 + d[1] * 9) * Math.sin(s * 17 - d[2] * 8) > 0.42) return mix(base, dark, 0.8); }
    if (pat === 'point' && (s < 0.12 || s > 0.92)) return mix(base, dark, 0.6);
    if (d[2] > 0.75) return mix(base, dark, 0.12); return base; }
  // 眼缘沿脸部曲面布点，向中心逐渐隆起；高光和虹膜由同一曲面定位。
  function companionEye(t, surface, side, hr, cat, point, closed, m) {
    const ink=hex('#211b28'), iris=hex(point ? '#70ccea' : cat ? '#dfa04b' : '#bc7950');
    const spot=(y,z,h)=> {
      const q=surface(.095+z*.233,side*(.518+y*.206));
      q[0]+=hr*h; q[1]+=side*hr*h*.55;
      return q;
    };
    if(closed){
      tube(t,[-1,-.5,0,.5,1].map(y=>spot(y,.36*y*y-.18,.016)),hr*.022,hr*.014,ink,m,6);
      return;
    }
    let prev;
    for(const r of [0,.55,.68,.83,.91,1]){
      const row=[];
      for(let j=0;j<=20;j++){
        const a=j*Math.PI/10,y=r*Math.cos(a),z=r*Math.sin(a);
        const p=spot(y,z,.012+.055*(1-r*r));
        const n=nrm([1,side*(.65+.58*y),.15+.77*z]);
        const col=r<.6||r===1?ink:r>.85&&y>.44?hex('#ffe9d4'):mix(ink,iris,Math.max(.09,.38-z*.7));
        row.push([p,n,col]);
        if(!prev||!j)continue;
        const A=prev[j-1],B=side>0?row[j-1]:prev[j],C=row[j],D=side>0?prev[j]:row[j-1];
        if(r>.55||side>0)push(t,A[0],B[0],C[0],A[1],B[1],C[1],A[2],B[2],C[2],m);
        if(r>.55||side<0)push(t,A[0],C[0],D[0],A[1],C[1],D[1],A[2],C[2],D[2],m);
      }
      prev=row;
    }
    for(const [y,z,r,h] of [[-.24,.36,.048,.056],[.28,-.37,.021,.057]])
      ell(t,spot(y,z,h),[hr*r*.35,hr*r,hr*r],()=>[1,1,.96],m,5,8,0,side*.61);
  }
  // 各种头骨的局部坐标。眼角、鼻翼、须根沿同一个映射定位。
  function skull(sp,x,y,z,cheek,orbit){
    const front=Math.max(0,x),lateral=Math.abs(y);
    const pad=bell((lateral-.18)/.185)*cheek*front;
    const stop=bell((z+.25)/.29),jaw=sat(.48-1.25*z);
    const brow=bell((z-.36)/.21)*bell((lateral-.49)/.26)*front;
    const bridge=front**5*bell((z+.29)/.52);
    const muzzle=front**3*stop;
    switch(sp){
      case SP.cat:
        return [.822*x+.107*pad+.086*bridge-.055*orbit*front,
          y*(1.12+.14*cheek-.17*jaw**4),z*(z>0?.874:.74)+.022*brow];
      case SP.dog:
        return [.89*x+.49*muzzle+.066*brow+.046*pad,
          y*(1+.122*cheek-.05*jaw),.97*z-.048*muzzle];
      case SP.fox:
        return [.835*x+.846*bridge+.046*brow,
          y*(.861+.325*cheek*lateral-.21*jaw**3),.826*z-.064*bridge+.095*lateral**4];
      case SP.arcticfox:
        return [.88*x+.337*bridge+.081*pad,y*(1.07+.24*cheek),z*(.92-.07*jaw)];
      case SP.fennec:
        return [.78*x+.523*bridge,y*(.92+.14*cheek-.15*jaw),z*.772-.068*bridge];
      case SP.rabbit:
        return [.921*x+.144*bridge+.101*pad,y*(.94+.19*cheek),.984*z-.058*bridge];
      case SP.arctichare:
        return [1.027*x+.243*bridge,y*(.84+.115*cheek),.908*z-.094*front];
      case SP.otter:
        return [x+.218*bridge+.135*pad,y*(1.12+.114*cheek),z*.782];
      case SP.polarbear:
        return [1.08*x+.546*front**2*bell((z+.23)/.39),y*(.83+.071*cheek),z*.805-.035*front];
      case SP.brownbear:
        return [.91*x+.421*muzzle+.102*brow,y*(1.07+.092*cheek),z*1.04];
      case SP.lion:
        return [.906*x+.362*muzzle+.153*pad+.084*brow,y*(.966+.18*cheek),.962*z-.056*jaw];
      case SP.tiger:
        return [.925*x+.251*muzzle+.145*pad+.096*brow,
          y*(1.035+.187*cheek+.045*Math.cos(17*z)*lateral),z*.93-.093*jaw];
      case SP.snowleopard:
        return [.88*x+.188*muzzle+.134*pad,y*(1.09+.145*cheek),.837*z];
      case SP.pig:
        return [.932*x+.363*stop*front**2,y*(1.01+.148*cheek),.951*z+.072*front];
      case SP.dragon:
        return [x+.659*stop*front**2+.092*brow,y*(.974+.106*jaw),.915*z+.083*bridge];
      case SP.cow:
        return [.93*x+.497*front**2*bell((z+.28)/.466),
          y*(.929+.137*jaw),1.08*z-.332*front**2];
      case SP.yak:
        return [.922*x+.324*muzzle,y*(1.04+.165*jaw),1.134*z-.213*front**2];
      case SP.zebra:
        return [1.05*x+.55*front**2*bell((z+.254)/.474),.764*y,1.04*z-.533*front**2];
      case SP.deer:
        return [.916*x+.686*bridge,y*(.845-.13*jaw),.948*z-.198*front**2];
      case SP.antelope:
        return [x+.716*bridge,.738*y,.963*z-.29*front**2];
      case SP.camel:
        return [1.126*x+.701*muzzle,.761*y,.834*z-.057*front];
      case SP.alpaca:
        return [.83*x+.308*muzzle+.087*pad,.926*y,z*1.035-.084*front**2];
      case SP.sheep:
        return [.847*x+.299*bridge,y*(.856-.045*jaw),1.04*z-.216*front**2];
    }
  }
  // 头和口鼻是同一张连续曲面；面颊、眉毛和花纹顺着曲面上色。
  function headModel(t, sp, P, hc, hr, f) {
    const m=MAT().flat, base=hex(P.base), dark=hex(P.dark), light=hex(P.light), inner=hex(P.inner || '#e4adb0'), nose=hex(P.nose || P.dark), pat=P.pattern || sp.pattern || '';
    const cat=sp===SP.cat, dog=sp===SP.dog, pet=cat||dog;
    const sn=(sp.snout || .1) * (cat ? .48 : dog ? .58 :  .79), rx=hr*.88, ry=hr*(pet ? 1.11 : 1), rz=hr*.91;
    const surface=(ph,th)=>{
      const z=Math.sin(ph),x=Math.cos(ph)*Math.cos(th),y=Math.cos(ph)*Math.sin(th);
      const cheek=bell((z+.236)/.34),orbit=bell((Math.abs(y)-.49)/.21)*bell((z-.11)/.24);
      if(sp===SP.hippo){
        const lip=Math.exp(-(((z+.305)/.46)**4)),w=sat(x*1.85);
        return [hc[0]+hr*(x*.91+lip*w*(.96-.57*x)),hc[1]+hr*y*(.94+.36*lip*w),hc[2]+hr*z*.91];
      }
      if(sp===SP.capybara){
        const lip=bell((z+.36)/.605),front=sat(1.66*x);
        const jaw=.38*lip*front;
        return [hc[0]+hr*(x*(1+.23*lip)+front*lip*.285),
          hc[1]+hr*y*(.91+jaw+.085*lip),hc[2]+hr*z*(z<0?.903:.989)];
      }
      if(sp.plan==='quad'){
        const q=skull(sp,x,y,z,cheek,orbit);
        if(q)return [hc[0]+hr*q[0],hc[1]+hr*q[1],hc[2]+hr*q[2]];
      }
      const blunt=sp.disc||sp===SP.cow;
      const bridge=sn*(blunt?sat(x*1.66)*bell((z+.29)/.58):Math.max(0,x)**5*bell((z+.285)/.46));
      const pad=bell((Math.abs(y)-.16)/.16)*cheek*Math.max(0,x);
      const brow=bell((z-.38)/.19)*bell((Math.abs(y)-.49)/.27);
      return [hc[0]+rx*(x+.071*pad+Math.max(0,x)*(.039*brow-.04*orbit))+bridge,
        hc[1]+ry*y*(1+(sp.disc?.075:0)*cheek+(cat||sp.plan==='round'?.078:.05)*cheek-.12*sat(-z-.36)),
        hc[2]+rz*z*(z<0?.955:1)];
    };
    const face=(d)=> {
      let c=base;
      if (pat==='point') c=mix(base,dark,Math.pow(Math.max(0,d[0]),.5)*.78);
      if (['tabby','mackerel','tiger','stripe'].includes(pat) && d[2]>.38 && d[0]>-.3 && Math.cos(d[1]*14)>0.3) c=mix(base,dark,.65);
      if ((pat==='tux' || pat==='dutch') && d[0]>.25 && Math.abs(d[1])<.24+.24*Math.max(0,-d[2])) c=light;
      const bib=sp.tail==='bushy'||pat==='urajiro'||pat==='bib'||sp.plan==='round';
      const mask=bib?sat((d[0]-.28)*3.7)*sat((.06+Math.abs(d[1])*.21-d[2])*5):0;
      const muzzle=sat((d[0]-.57)*4.7)*sat((-d[2]-.025)*6)*sat((d[2]+.72)*6);
      c=mix(c,light,Math.max(mask,muzzle)*(pat==='solid'||pat==='point'||sp.blunt?.28:.88));
      if(P.muzzle)c=mix(c,hex(P.muzzle),muzzle);
      if(d[0]>.35) {
        const y=Math.abs(d[1]), z=d[2];
        const blush=Math.exp(-(((y-.68)/.15)**2+((z+.22)/.092)**2));
        if(sp===SP.meerkat)c=mix(c,dark,.93*bell((y-.49)/.28)*bell((z-.11)/.28));
        if(sp===SP.monkey&&z<.45-.85*(y-.4)**2&&y<.77)c=light;
        c=mix(c,hex('#fb8979'),blush*.58);
        if(dog||P.brows)c=mix(c,P.brows?hex(P.brows):light,.94*Math.exp(-(((y-.45)/.13)**2+((z-.418)/.072)**2)));
      }
      if(sp.stripes){
        const [x,y,z]=d;
        const stripe=Math.cos(18*Math.atan2(Math.abs(y),x)+5*z);
        c=mix(base,dark,sat(.48+stripe*.76));
        c=mix(c,hex(P.muzzle||P.dark),sat((x-.57)*4)*sat((.13-z)*5));
      }
      return c;
    };
    const G=[], la=pet?28:22,lo=sp.stripes?64:pet?48:36;
    for(let i=0;i<=la;i++){const ph=-Math.PI/2+i/la*Math.PI,row=[];for(let j=0;j<=lo;j++){const th=j/lo*Math.PI*2,d=[Math.cos(ph)*Math.cos(th),Math.cos(ph)*Math.sin(th),Math.sin(ph)], q=surface(ph,th), n=(i===0||i===la)?[0,0,i===0?-1:1]:nrm(cross(sub(surface(ph,th+.001),surface(ph,th-.001)),sub(surface(ph+.001,th),surface(ph-.001,th)))); row.push([q,n,face(d)]);}G.push(row);}
    for(let i=0;i<la;i++)for(let j=0;j<lo;j++){const A=G[i][j],B=G[i][j+1],C=G[i+1][j+1],D=G[i+1][j];push(t,A[0],B[0],C[0],A[1],B[1],C[1],A[2],B[2],C[2],m);push(t,A[0],C[0],D[0],A[1],C[1],D[1],A[2],C[2],D[2],m);}
    const bear=sp===SP.polarbear||sp===SP.brownbear;
    const bigCat=sp===SP.lion||sp===SP.tiger||sp===SP.snowleopard;
    const cattle=sp===SP.cow||sp===SP.yak,horse=sp===SP.zebra;
    const fox=sp===SP.fox||sp===SP.arcticfox||sp===SP.fennec;
    const np=surface(-.22,0),nr=hr*(dog||bear?.171:bigCat?.142:sp.blunt?.13:cat?.086:.105);
    if(cattle||horse||sp===SP.dragon){
      for(const side of [-1,1]){
        const q=surface(-.19,side*(horse?.261:.33));
        ell(t,q,[hr*.045,hr*.062,hr*.089],()=>mix(dark,hex('#2b2120'),.76),m,6,9,-.17,side*.46);
      }
    }else if(!sp.blunt)ell(t,[np[0]+nr*.12,np[1],np[2]], [nr*.57, nr*(sp.disc ? 2.93 : bigCat?1.43:1.2), nr*(sp.disc ? 1.86 : .75)],()=>nose,m,8,12);
    if(sp.blunt)for(const side of [-1,1]){const q=surface(sp===SP.hippo?-.13:-.26,side*.345);ell(t,q,[nr*.29,nr*.62,nr*.46],()=>dark,m,6,10,0,side*.24);}
    if(sp.disc) for(const s of [-1,1]) ell(t,[np[0]+nr*.72,s*nr*.85,np[2]+nr*.1],[nr*.06,nr*.28,nr*.3],()=>mix(nose,dark,.6),m,4,8);
    else if(!sp.blunt){
      for(const s of [-1,1]){
        const smile=[surface(-.30,0),surface(-.36,0),surface(-.416,s*.097),surface(-.35,s*.19)].map(q=>[q[0]+.003,q[1],q[2]]);
        tube(t,smile,hr*.015,hr*.011,hex('#482936'),m,5);
      }
    }else { const mouth=[-.54,-.36,-.18,0,.18,.36,.54].map(a=>surface(-.48+.23*a*a,a)).map(q=>[q[0]+.005,q[1],q[2]]);tube(t,mouth,hr*.014,hr*.014,mix(nose,dark,.35),m,6); }
    for(const side of [-1,1]) {
      const socket=(a,b)=>{
        const u=a-.095,v=Math.abs(b)-.518;
        if(sp.blunt)return surface(.231+.81*a,b*1.09);
        if(cat)return surface(.109+u*1.07+.15*v,side*(.494+1.133*v));
        if(dog)return surface(.148+.789*u,side*(.56+.95*v));
        if(fox)return surface(.133+(sp===SP.fennec?1.03:.677)*u+.374*v,side*(.591+v));
        if(bear)return surface(.19+u*.707,side*((sp===SP.polarbear?.67:.546)+.77*v));
        if(bigCat)return surface(.118+.769*u+.23*v,side*(.52+.937*v));
        if(sp.ear==='long')return surface(.096+.971*u,side*((sp===SP.rabbit?.641:.78)+v));
        if(cattle||horse||sp.horns||sp.hump)return surface(.211+.796*u,side*(.79+.827*v));
        if(sp===SP.otter)return surface(.167+.81*u,side*(.563+.84*v));
        return surface(a,b);
      };
      companionEye(t,socket,side,hr,cat||bigCat,pat==='point',f.sleep||f.closed,m);
    }
    if(sp===SP.sheep){
      const wool=hex(P.wool),shade=hex(P.woolShade);
      const cap=skin(t);let band;
      for(let i=0;i<=10;i++){
        const z=i/10;
        band=cap.ring(48,a=>{
          const scallop=Math.cos(9*a+2*z)+.22*Math.sin(14*a);
          const arch=Math.sin(Math.PI*z),r=hr*(1+.095*scallop)*(.01+arch**.62);
          return cap.point([hc[0]+r*Math.cos(a)-.024,r*Math.sin(a),hc[2]+hr*(.109+1.03*z-.058*scallop*arch)],
            mix(shade,wool,.63+.27*scallop));
        },band);
      }
      cap.bake();
    }
    const ear=sp.ear || 'point';
    for(const side of [-1,1]){
      if(sp.tail==='long'&&!sp.wings&&sp!==SP.monkey&&sp!==SP.meerkat || sp.tail==='thick'||sp.tail==='bushy'||ear==='long'||sp.mane===1){
        for(let j=0;j<2;j++){
          const a=surface(-.27-j*.09,side*.36);
          tube(t,[a,[a[0]+hr*.09,a[1]+side*hr*.42,a[2]+hr*(.05-j*.06)],[a[0]+hr*.04,a[1]+side*hr*.9,a[2]+hr*(.08-j*.21)]],hr*.013,hr*.003,mix(dark,light,.46),m,4);
        }
      }
    }
    for(const side of [-1,1]) { const b=[hc[0]-hr*.10,hc[1]+side*hr*.60,hc[2]+hr*.48];
      if(cat){
        earLeaf(t,b,[b[0]+hr*.025,side*hr*1.061,hr*1.37+hc[2]],hr*.52,hr*.237,pat==='point'?dark:base,inner,m,false,true);
      }else if(dog){
        earLeaf(t,b,[b[0]+hr*.19,side*hr*.758,hc[2]+hr*1.195],hr*.404,hr*.262,base,inner,m,true,true);
      }else if(fox){
        const desert=sp===SP.fennec,snow=sp===SP.arcticfox;
        earLeaf(t,[b[0],side*hr*.385,b[2]-.088],[b[0]-hr*.136,side*hr*(desert?1.475:snow?.773:.918),hc[2]+hr*(desert?1.912:snow?1.116:1.557)],
          hr*(desert?.653:snow?.343:.417),hr*.215,base,inner,m,snow,true,sp===SP.fox);
      }else if(sp===SP.arctichare){
        earLeaf(t,b,[b[0]-hr*.926,side*hr*.845,hc[2]+hr*2.071],hr*.26,hr*.161,base,inner,m,true,true,true);
      }else if(sp===SP.deer){
        earLeaf(t,b,[b[0]-.08,side*hr*1.374,hc[2]+hr*1.069],hr*.332,hr*.123,base,inner,m,true,true);
      }else if(sp===SP.dragon){
        tube(t,[b,[b[0]-.042,b[1]+side*.054,b[2]+.128],[b[0]-.17,b[1]+side*.09,b[2]+.237]],.068,.004,light,m,10);
        earLeaf(t,b,[b[0]-.132,side*hr*1.39,hc[2]+hr*.44],hr*.35,hr*.105,base,inner,m,false,true);
      } else if(['point','big','huge','long'].includes(ear)) { const k=ear==='long'?1.85:ear==='huge'?1.48:ear==='big'?1.12:.86;
        earLeaf(t,b,[b[0]-hr*(ear==='long'?.23:.03),b[1]+side*hr*(ear==='long'?.13:.26)*k,b[2]+hr*k],hr*(ear==='long'?.23:ear==='huge'?.44:.34),hr*.19,base,inner,m,ear==='long',true,sp===SP.arctichare);
      } else if(['droop','flop','side'].includes(ear)) {const sideEar=ear==='side';earLeaf(t,[b[0],b[1],b[2]+hr*.1],[b[0]+hr*.42,b[1]+side*hr*(sideEar?.85:ear==='flop'?.65:.45),b[2]-hr*(sp===SP.sheep?.46:sideEar?-.19:ear==='flop'?.50:.83)],hr*.29,hr*.12,base,inner,m,true);
      } else if(ear==='round'||ear==='tiny'){const k=sp===SP.hippo?.91:ear==='tiny'?.55:1;ell(t,[b[0],b[1]+side*hr*.12,b[2]+hr*(sp===SP.hippo?.28:.16)],[hr*.13*k,hr*.27*k,hr*.29*k],d=>d[0]>.72?inner:base,m,10,14);}
      else if(ear==='horn')tube(t,[b,[b[0]-hr*.25,b[1]+side*hr*.1,b[2]+hr*.63]],hr*.13,hr*.025,light,m,10);
    }
    if(sp.horns && (sp.horns!=='antler'||P.antler))for(const side of [-1,1]){const b=[hc[0]-.03,hc[1]+side*hr*.53,hc[2]+hr*.72],col=hex(P.horn || P.antler || '#b39c76');let pts;
      if(sp.horns==='antler'){pts=[b,[b[0]-.08,b[1]+side*.12,b[2]+.26],[b[0]-.03,b[1]+side*.21,b[2]+.46]];tube(t,[pts[1],[b[0]+.12,b[1]+side*.14,b[2]+.39]],.025,.008,col,m,8);}
      else if(sp.horns==='curve')pts=[b,[b[0]-.04,b[1]+side*.22,b[2]-.03],[b[0]+.01,b[1]+side*.338,b[2]+.065],[b[0]+.099,b[1]+side*.312,b[2]+.246]];
      else if(sp.horns==='long')pts=[b,[b[0]-.098,b[1]+side*.082,b[2]+.216],[b[0]-.147,b[1]+side*.072,b[2]+.385],[b[0]-.106,b[1]+side*.036,b[2]+.468]];
      else pts=[b,[b[0]-.09,b[1]+side*.176,b[2]+.129]];
      tube(t,pts,sp.shag?.062:.045,.009,col,m,10);
    }
    if(sp.mane===1&&P.mane){
      const mane=skin(t),root=hex(P.mane),tip=hex(P.mane2||P.mane);
      let row;
      for(let i=0;i<=12;i++){
        const k=i/12;
        row=mane.ring(64,a=>{
          const strand=Math.cos(13*a+2*k)+.33*Math.sin(7*a);
          const r=hr*(1.34+.086*strand+.047*Math.cos(5*a))*(.001+Math.sin(k*Math.PI));
          return mane.point([hc[0]+hr*(k*1.23-1.01),r*Math.cos(a),hc[2]+r*Math.sin(a)-.046],mix(root,tip,.38+.19*strand+.29*k));
        },row);
      }
      mane.bake();
    }
  }
  const TAU=Math.PI*2;
  const sat=x=>Math.max(0,Math.min(1,x)), bell=x=>Math.exp(-x*x);
  // 共享边拓扑。肩、胯、颈从躯干的开口继续放样，邻接松弛和面积加权法线跨越接边。
  function skin(t){
    const points=[],faces=[];
    const point=(p,c)=>{
      const v={p,c,n:[0,0,0],links:[]};points.push(v);return v;
    };
    function face(a,b,c,d){
      faces.push([a,b,c,d]);
      a.links.push(b,d); b.links.push(c,a); c.links.push(d,b); d.links.push(a,c);
    }
    function link(A,B){
      for(let j=0;j<A.length;j++){
        const k=(j+1)%A.length;
        face(A[j],A[k],B[k],B[j]);
      }
    }
    function ring(n,fn,prev){
      const row=Array.from({length:n},(_,i)=>fn(i*TAU/n,i));
      if(prev)link(prev,row);
      return row;
    }
    function bake(iter=1,finish){
      for(let k=0;k<iter;k++){
        for(const v of points){
          if(!v.links.length)continue;
          const a=[0,0,0];
          for(const u of v.links){a[0]+=u.p[0];a[1]+=u.p[1];a[2]+=u.p[2];}
          v.q=mix(v.p,a.map(x=>x/v.links.length),.45);
        }
        for(const v of points)if(v.q)v.p=v.q;
      }
      if(finish)for(const v of points)if(v.links.length)finish(v);
      for(const f of faces){
        const normal=cross(sub(f[2].p,f[0].p),sub(f[3].p,f[1].p));
        for(const v of f){v.n[0]+=normal[0];v.n[1]+=normal[1];v.n[2]+=normal[2];}
      }
      for(const v of points)v.n=nrm(v.n);
      const tri=(a,b,c)=>push(t,a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,MAT().flat);
      for(const [a,b,c,d] of faces){tri(a,b,c);tri(a,c,d);}
    }
    return {point,ring,face,bake};
  }
  // 横截面为 [高、前后中心、前后半径、左右半径]，允许逐圈塑形。
  function loft(t,rows,paint,n=24,shape){
    const g=skin(t);let row;
    for(const [i,[z,x,r,w]] of rows.entries()){
      row=g.ring(n,a=>{
        const c=Math.cos(a),s=Math.sin(a),p=[x+r*c,w*s,z];
        if(shape)shape(p,c,s,i,a);
        return g.point(p,paint(p,c,s,i,a));
      },row);
    }
    g.bake(2);
  }
  // 半身长、腰围半径、胸深、腿长、头前伸、头抬高、臀/肩增量、腰窝、掌宽、跗关节折角。
  // 独立截面和骨点取代按统一胖瘦倍率缩放。
  const anatomy=new Map([
    [SP.cat,        [.455,.229,.236,.222,.104,.314,.24,.15,.105,.091,.054]],
    [SP.dog,        [.528,.264,.285,.285,.157,.295,.12,.28,.088,.108,.078]],
    [SP.fox,        [.563,.195,.212,.309,.163,.239,.13,.25,.158,.069,.095]],
    [SP.arcticfox,  [.444,.277,.275,.168,.128,.245,.22,.21,.018,.094,.035]],
    [SP.fennec,     [.406,.187,.194,.224,.106,.232,.20,.17,.103,.068,.073]],
    [SP.rabbit,     [.384,.289,.283,.155,.098,.298,.39,.04,.012,.093,.066]],
    [SP.arctichare, [.487,.225,.237,.226,.139,.282,.37,.08,.132,.083,.095]],
    [SP.pig,        [.565,.322,.306,.166,.077,.166,.18,.10,-.14,.082,.026]],
    [SP.capybara,   [.61,.287,.302,.203,.138,.211,.19,.14,-.08,.086,.042]],
    [SP.otter,      [.612,.217,.184,.138,.102,.197,.09,.13,.025,.075,.033]],
    [SP.dragon,     [.531,.242,.278,.244,.184,.343,.19,.25,.133,.097,.103]],
    [SP.lion,       [.599,.284,.298,.347,.154,.304,.08,.34,.14,.115,.086]],
    [SP.tiger,      [.647,.289,.27,.316,.179,.217,.23,.30,.065,.119,.084]],
    [SP.snowleopard,[.598,.267,.256,.259,.141,.219,.35,.17,.135,.124,.124]],
    [SP.polarbear,  [.664,.299,.322,.247,.244,.137,.19,.18,-.048,.132,.041]],
    [SP.brownbear,  [.573,.345,.354,.228,.131,.211,.20,.36,-.049,.144,.027]],
    [SP.zebra,      [.618,.242,.265,.514,.247,.283,.22,.23,.034,.066,.088]],
    [SP.antelope,   [.531,.176,.213,.596,.205,.218,.14,.32,.211,.051,.094]],
    [SP.deer,       [.524,.184,.234,.487,.159,.227,.36,.19,.114,.054,.121]],
    [SP.hippo,      [.659,.39,.362,.196,.131,.142,.09,.14,-.121,.137,.017]],
    [SP.cow,        [.682,.303,.333,.377,.156,.232,.14,.19,-.118,.084,.081]],
    [SP.yak,        [.637,.351,.309,.292,.181,.153,.12,.32,-.071,.102,.059]],
    [SP.alpaca,     [.457,.234,.241,.363,.083,.186,.17,.08,-.013,.069,.072]],
    [SP.sheep,      [.478,.279,.293,.228,.108,.249,.17,.09,-.094,.074,.061]],
    [SP.camel,      [.698,.236,.257,.581,.364,.156,.12,.14,.048,.063,.146]]
  ]);
  function quad(t,sp,P,f){
    const m=MAT().flat, base=hex(P.base), dark=hex(P.dark), light=hex(P.light);
    const wool=sp.wool&&P.wool?{...P,base:P.wool,dark:P.woolShade,light:P.wool}:P;
    const pat=sp.stripes?'stripe':P.pattern||sp.pattern||'',sit=f.sit&&!f.sleep;
    const hoof=sp.legs>.6||sp.shag||sp.disc||sp===SP.sheep;
    const hare=sp.ear==='long',long=sp.legs>.6;
    const [length,bw,bh,leg,reach,rise,haunch,chest,tuck,palm,hock]=anatomy.get(sp)||anatomy.get(SP.cat);
    const L=length*(sit?.83:1);
    const bz=f.sleep?bh*.88:sit?bh+.127:leg+bh*.75;
    const hr=(sp.head||.30)*(sp.blunt?1:1.04);
    const nk=f.sleep?0:(sp.neck||0)*.59;
    const hx=L*(sit?.56:.81)+reach*(sit?.59:1)+nk*.15;
    const hz=f.sleep?hr*.96+.032:bz+(sit?.38:rise)+nk+(f.walk?Math.sin(f.phase*2)*.016:0);
    const g=skin(t),body=[],holes=[];
    // 边界按从外面看到的逆时针顺序取点。
    for(const fx of [-1,1])for(const sy of [-1,1])holes.push({fx,sy,x:fx<0?2:13,y:sy<0?8:13,w:5,h:3});
    holes.push({x:12,y:1,w:6,h:6});
    const center=s=>bz+(sit?.195*s:hare?.067*bell((s+.48)/.6):sp===SP.snowleopard?-.068*s:
      sp===SP.polarbear?-.042*s:sp===SP.otter?.034*Math.sin(s*4):.013*Math.cos(s*4));
    for(let i=0;i<=20;i++){
      const x=(i-10)/10,r=Math.pow(Math.max(.000005,1-x*x),.38);
      const shoulder=bell((x-.55)/.31),hip=bell((x+.58)/.34);
      const row=g.ring(16,a=>{
        const y=Math.cos(a),z=Math.sin(a);
        const waist=bell((x+.159)/.393);
        const radius=r*(.95+haunch*hip+chest*shoulder-tuck*waist*(1-.53*z)+.023*(f.breath||0));
        let h=radius*z;
        if(z>0){
          if(sp===SP.brownbear||sp===SP.yak)h+=z*z*bell((x-.061)/.426)*(sp.shag?.436:.314);
          if(sp===SP.capybara||sp===SP.pig)h+=.161*z*bell((x+.196)/.68);
          if(hare)h+=.193*z*hip;
        }else if(sp===SP.cow)h+=z*.197*bell((x+.41)/.381);
        if(sp.hump&&z>0)h+=z**5*(P.humps===2?bell((x+.4)/.25)+bell((x-.2)/.24):bell((x+.16)/.38))*.95;
        if(sp.shag&&z<0)h+=z*(.26+.095*Math.cos(x*24));
        const curl=sp.wool?1.08+.064*Math.sin(21*x+a*2)*Math.cos(7*a):1;
        const p=[x*L,y*bw*radius*curl,center(x)+bh*h*curl*(f.sleep?.86:1)];
        return g.point(p,coatColor(wool,pat,(x+1)*.5,[x,y,z]));
      });
      body.push(row);
      if(i)for(let j=0;j<16;j++){
        if(holes.some(o=>i>o.x&&i<=o.x+o.w&&j>=o.y&&j<o.y+o.h))continue;
        const k=(j+1)%16;g.face(body[i-1][j],body[i-1][k],row[k],row[j]);
      }
    }
    for(const {x,y,w,h,fx,sy} of holes){
      let row=[];
      for(let i=0;i<w;i++)row.push(body[x+i][y]);
      for(let i=0;i<h;i++)row.push(body[x+w][(y+i)%16]);
      for(let i=0;i<w;i++)row.push(body[x+w-i][(y+h)%16]);
      for(let i=0;i<h;i++)row.push(body[x][(y+h-i)%16]);
      row=[row[0],...row.slice(1).reverse()];
      if(!fx){
        // 颈根从肩胛外弧收向枕骨，长颈动物保留喉线和鬃脊。
        // 枕骨低于肩峰时，后颈要沿肩胛切线下行，不能在背中折出直角。
        const z0=center(.52)+bh*(f.sleep?.55:.70);
        const withers=body[12][4].p[2]-.024;
        const rings=sp.stripes?18:8;
        for(let i=1;i<=rings;i++){
          const k=i/rings,r=(.87-.28*Math.sin(k*1.85))*(long?.88:1);
          row=g.ring(24,a=>{
            const c=Math.cos(2.35619+a),s=Math.sin(2.35619+a);
            const curve=sp===SP.camel?-.108*Math.sin(k*TAU):sp===SP.alpaca?-.058*Math.sin(k*Math.PI):0;
            const xx=L*.51*(1-k)+(hx-hr*.25)*k+curve;
            const mane=sp.stripes&&c<-.955;
            const crest=sat(-c)**2*(1-k);
            const zz=z0*(1-k)+(hz+.025)*k-.039*c*(1-k);
            const height=zz+crest*(withers-z0-.039)*(.95+.05*Math.cos(k*Math.PI));
            return g.point([xx+bw*c*r*(mane?2.09:1.21),s*r*bw,height],
              mane?dark.slice():sp.stripes?mix(base,dark,sat(.53+.74*Math.cos(33*k-3*c))):mix(hex(wool.base),light,sat((c-.46)*1.5)*.63));
          },row);
        }
        continue;
      }
      const rear=fx<0,fold=sit&&rear,sw=f.walk?Math.sin(f.phase)*fx*sy:0,lift=Math.max(0,sw)*.067;
      const x0=fx*L*.55,y0=sy*bw*.59,z0=center(.55*fx)-bh*.31;
      const dx=f.sleep?(rear?.11:.31):fold?.185:sw*leg*.54+(sit?.086:0);
      const thick=palm*(rear?1.048:1);
      const foot=thick*(hoof?.98:1.06),pz=lift+.054;
      const paw=hex(P.paw||P.base);
      // 肘、膝、跗关节、腕与足垫同一张皮。脚趾以掌缘凹口形成。
      const bands=[
        [.08,.01,fold?1.44:rear?(hare?1.97:1.54):1.28,1.13,z0],
        [.34,rear?hock*.71:-hock*.39,rear?(hare?1.73:1.38):1.05,1,z0*.7+pz*.30],
        [.59,rear?-hock*.73:hock*.14,.95,.85,z0*.42+pz*.58],
        [.83,rear?-hock*.46:0,.75,.74,z0*.19+pz*.81],
        [1,.002,.73,.76,pz+.044],
        [1,.031,1.13,.98,pz+.021],
        [1,.041,1.22,1,pz-.023],
        [1,.039,1.09,.90,lift+.003],
        [1,.038,.01,.01,lift]
      ];
      for(const [i,[k,offset,rx,ry,z]] of bands.entries()){
        row=g.ring(16,a=>{
          const c=Math.cos(-a-2.55),s=Math.sin(-a-2.55);
          const toe=!hoof&&i>4&&c>.28?Math.cos(s*11)*.088:0;
          const spread=fold||f.sleep?1+.28*Math.sin(k*2):1;
          const heel=hare&&rear&&i>4?(c+1)*.068:0;
          const xx=x0+dx*k+offset+foot*(c*rx+toe)*(fold&&i<3?1.29:1)+heel;
          const zz=fold&&i<3?z+.118-i*.039:f.sleep?Math.max(lift+.002,z+(i<3?.023:0)):z;
          const shade=sp.stripes&&i<5?mix(base,dark,i%2?.11:.97):i<4?mix(base,hex(wool.base),sat(1-i*.66)):mix(base,paw,i===4?.4:1);
          return g.point([xx,y0*spread+s*foot*ry,zz],mix(shade,dark,sat(-toe*2+(i>=7?.24:0))));
        },row);
      }
    }
    for(const i of [0,20]){
      const row=body[i],end=g.point([i?L:-L,0,center(i?1:-1)],i?mix(base,light,.54):base);
      for(let j=0;j<16;j+=2){
        const a=row[j],b=row[j+1],c=row[(j+2)%16];
        if(i)g.face(a,b,c,end);else g.face(c,b,a,end);
      }
    }
    // 纹理跟随最后的曲面坐标，避免肩和腿的边界把胸前白斑截成直线。
    g.bake(3,v=>{
      // 调色板会跨动作共用。局部上色必须生成独立颜色，不能写回原色。
      const {p,c}=v;
      const x=p[0]/L,y=p[1]/bw,z=(p[2]-center(x))/bh;
      if(sp===SP.sheep){
        const a=Math.atan2(y,z),k=sat((z+.83)*3);
        const tuft=.5+.5*Math.sin(x*18+Math.cos(a*5))*Math.cos(a*7);
        const d=k*(.14*tuft-.028);
        p[1]+=bw*y*d;p[2]+=bh*z*d;
        const col=mix(hex(wool.dark),hex(wool.base),.35+.65*tuft);
        v.c=mix(c,col,k);
      }
      if(sp.stripes&&z>-.57&&z<.69&&x<.81){
        const col=mix(base,dark,sat(.54+.76*Math.sin(17*x-1.9*z*z)));
        v.c=col;
      }
      if(sp===SP.cat||sp===SP.dog||sp===SP.otter){
        const chest=bell((y/.58))*sat((x-.05)*1.5)*sat(1.05-z)*sat((z+1.39)*3);
        const belly=sat((-z-.34)*1.28)*bell(y/.63);
        const mark=coatColor(P,pat,(x+1)/2,[x,y,Math.max(0,z)]);
        const fur=mix(mark,light,Math.max(chest,belly)*(pat==='point'?.35:.83));
        const blend=sat((z+1.14)*2.8)*sat((1.07-z)*3);
        v.c=mix(c,fur,blend);
      }
    });
    headModel(t,sp,P,[hx,0,hz],hr,f);
    if(sp.quills)quills(t,sp,P,[-.1,0,bz],L*.77,bw,bh);
    if(sp.wings)wings(t,P,bz+.07,f);
    if(sp.spikes)for(let i=0;i<6;i++){
      const x=.35-i*.21,z=center(x)+bh*Math.sqrt(1-x*x);
      tube(t,[[x*L,0,z-.05],[x*L-.052,0,z+.083]],.048,.003,light,m,8);
    }
    tail(t,sp,P,f,[-L*.82,0,center(-.82)+bh*.13]);
  }
  function tail(t,sp,P,f,tb){
    const tl=sp.tail,m=MAT().flat,base=hex(P.base),light=hex(P.light),dark=hex(P.dark);
    const sway=Math.sin(f.phase)*.14,rest=f.sleep||f.sit;
    const p=(x,y,z)=>[tb[0]-x,y,Math.max(.083,tb[2]+z)];
    if(sp===SP.tiger||sp===SP.snowleopard){
      const snow=sp===SP.snowleopard;
      const pts=snow?[tb,p(.22,.032,-.049),p(.413,.11,-.227),p(.537,.252,-.292),p(.454,.435,-.193),p(.318,.483+sway*.31,-.101)]:
        [tb,p(.209,.03,-.108),p(.312,.122,-.327),p(.463,.263,-.358),p(.537,.325+sway*.54,-.212)];
      tube(t,pts,snow?.113:.058,snow?.071:.039,k=>mix(base,dark,sat(.45+.66*Math.cos(k*43))),m,12);
    }else if(sp===SP.fox||sp===SP.fennec||sp===SP.arcticfox){
      const snow=sp===SP.arcticfox,desert=sp===SP.fennec;
      const pts=rest?[tb,p(.18,.09,-.09),p(.20,.31,-.23),p(-.09,.39,-.36),p(-.37,.36,-.32)]:
        snow?[tb,p(.166,.086,.115),p(.318,.163,.24),p(.349,.24,.413),p(.268,.278+sway*.3,.541)]:
        desert?[tb,p(.136,.068,-.031),p(.259,.122,-.134),p(.379,.235,-.172),p(.42,.299+sway*.33,-.092)]:
        [tb,p(.222,.063,.051),p(.426,.116,.012),p(.632,.191,-.134),p(.746,.267+sway*.4,-.084)];
      tube(t,pts,.078,.008,k=>mix(base,desert?dark:light,sat(9*k-6)),m,14,null,
        k=>.008+.07*(1-k)+(snow?.124:desert?.082:.12)*Math.sin(k*Math.PI));
    }else if(sp===SP.dragon){
      const pts=[tb,p(.23,.048,-.053),p(.469,.183,-.231),p(.568,.362,-.188),p(.48,.481+sway*.32,.039)];
      tube(t,pts,.133,.025,k=>mix(base,dark,k*.34),m,14);
      earLeaf(t,pts[3],p(.42,.496+sway*.32,.105),.091,.06,base,light,m,false,true);
    }else if(tl==='curled'||tl==='curl'){
      const pig=tl==='curl',r=pig?.062:.151, pts=[tb];
      for(let i=0;i<=12;i++){
        const a=-1.24+i*.46;
        pts.push(p(.12+r*Math.cos(a),sway*.43,r*(1.54+Math.sin(a))));
      }
      tube(t,pts,pig?.025:.088,pig?.012:.038,k=>mix(base,light,k*k),m,12,[0,1,0]);
    }else if(tl==='puff'||tl==='short'){
      const puff=tl==='puff';
      ell(t,p(.09,0,.043),[.118,puff?.102:.055,puff?.105:.068],d=>mix(base,light,puff?.85:.35),m,9,14);
    }else if(tl&&tl!=='none'){
      const tuft=tl==='tuft',otter=tl==='thick',down=tuft||otter;
      const pts=otter?[tb,p(.18,.04,-.08),p(.30,.105,-.194),p(.32,.21,-.282),p(.155,.30+sway*.33,-.257)]:rest&&!down?[tb,p(.18,.09,-.09),p(.20,.31,-.23),p(-.09,.39,-.36),p(-.37,.36,-.32)]:
        [tb,p(.19,sway*.3,down?-.09:.074),p(.36,sway,down?-.28:.23),p(.52,sway+.04,down?-.46:.38),p(.66,sway+.14,down?-.41:.35)];
      tube(t,pts,otter?.107:tuft?.036:.069,tuft?.018:.033,k=>{
        if(P.pattern==='point')return mix(base,dark,.9);
        return mix(base,dark,(sp.pattern==='tiger'||P.pattern==='tabby')?.5*sat(Math.sin(28*k)):.09*k);
      },m,12);
      if(tuft)earLeaf(t,pts[3],p(.76,sway+.18,-.49),.062,.056,dark,dark,m,true);
    }
  }


  function wings(t,P,z,f){
    const dark=hex(P.wing||P.dark),rib=hex(P.base);
    for(const side of [-1,1]){
      const g=skin(t);let row;
      for(let i=0;i<=32;i++){
        const k=i/32,arch=Math.sin(k*Math.PI);
        const flap=Math.sin(f.phase)*.11,scallop=Math.abs(Math.sin(3*Math.PI*k));
        const upper=z+.156+.223*arch+k*flap-.092*k*k;
        const lower=z-.154+.114*scallop+.08*k+k*flap;
        const width=(upper-lower)*.5*(1-k**8)+.002;
        row=g.ring(16,a=>{
          const c=Math.cos(a),s=-Math.sin(a)*side;
          const h=upper-width+width*s;
          const x=-.085*k+.064*s+.048*arch+c*(.014+.02*k);
          return g.point([x,side*(.095+k*(f.sleep?.38:.652)),h],
            mix(dark,rib,.08+.52*sat(s)**4+.31*(1-scallop)));
        },row);
      }
      g.bake();
    }
  }
  function quills(t,sp,P,center,rx,ry,rz){
    const spine=hex(P.spine||P.dark),tip=hex(P.tip||'#f7e7bc');
    for(let i=0;i<85;i++){
      const a=i*2.39996,z=i/85*1.35-.37,r=Math.sqrt(1-z*z);
      const x=-Math.abs(Math.cos(a))*r,y=Math.sin(a)*r;
      const b=[center[0]+x*rx*.81,center[1]+y*ry*.85,center[2]+z*rz*.87];
      if(sp===SP.porcupine){
        const len=.236+.047*Math.sin(55*a)+.097*(1-z*z);
        const v=[(x-.61)*len,y*.63*len,(z+.39)*len];
        tube(t,[b,b.map((q,k)=>q+.57*v[k]+(k===2?.026:0)),b.map((q,k)=>q+v[k])],
          .037,.002,k=>mix(spine,tip,k>.86?.9:k>.47&&k<.71?.76:.09),MAT().flat,5);
      }else tube(t,[b,[b[0]+(x-.36)*.166,b[1]+y*.166,b[2]+z*.166]],.043,.002,k=>mix(spine,tip,k*.79),MAT().flat,6);
    }
  }
  function round(t,sp,P,f){
    if(sp===SP.marmot)return upright(t,sp,P,f);
    const base=hex(P.base),light=hex(P.light),paw=hex(P.paw||P.light);
    const z=.31+(f.walk?.027*Math.abs(Math.sin(f.phase)):0),bat=sp===SP.bat;
    if(sp===SP.porcupine){
      loft(t,[[.065,-.04,.008,.008],[.083,-.048,.234,.18],[.166,-.054,.391,.259],
        [z,-.055,.427,.286],[z+.121,-.103,.337,.26],[z+.23,-.167,.222,.193],[z+.274,-.179,.005,.006]],
        (p,c)=>mix(base,light,.38*sat(c)),26);
      quills(t,sp,P,[-.126,0,z],.363,.291,.266);
      headModel(t,sp,P,[.286,0,z+.079],.228,f);
      for(const side of [-1,1])for(const dir of [-1,1]){
        const x=dir*.215+(f.walk?.047*dir*side*Math.sin(f.phase):0);
        loft(t,[[0,x,.008,.006],[.011,x+.047,.108,.081],[.073,x,.085,.075],[.194,x,.085,.082],[.241,x,.037,.037]],
          (p,c,s,i)=>mix(paw,base,sat((i-1)*.56)),14,p=>{p[1]+=side*.133;});
      }
      return;
    }
    const wide=bat?.74:1,hh=sp.quills?.244:.27;
    loft(t,[[.028,0,.002,.002],[.032,-.01,.21,.176],[.097,-.01,.293,.26],[z-.065,-.022,.345,.306],
      [z+.074,-.02,.329,.31],[z+.195,.03,.28,.264],[z+.286,.10,.205,.209],[z+.33,.14,.003,.003]],
      (p,c)=>mix(base,light,sat((c-.27)*1.85-.7*p[2])),28,p=>{p[1]*=wide;});
    if(sp.quills)quills(t,sp,P,[-.03,0,z],.348,.31,.306);
    if(bat)wings(t,P,z+.045,f);
    headModel(t,sp,P,[bat?.115:.225,0,z+(bat?.29:.188)],hh,f);
    for(const side of [-1,1])for(const dir of [-1,1]){
      if(sp===SP.hamster&&dir>0&&!f.walk&&!f.sleep){
        loft(t,[[.166,.329,.003,.004],[.18,.339,.052,.05],[.24,.319,.062,.062],[.283,.236,.082,.077],[.332,.161,.077,.064]],
          (p,c,s,i)=>mix(paw,base,sat((i-1)*.49)),14,(p,c,s,i)=>{p[1]+=side*(.054+i*.036);});
        continue;
      }
      const x=dir*.181+(f.walk?.052*dir*side*Math.sin(f.phase):0);
      loft(t,[[0,x,.008,.003],[.007,x,.108,.074],[.051,x,.108,.068],[.122,x-.025,.071,.064],[.19,x-.047,.074,.057]],
        (p,c,s,i)=>mix(paw,base,sat((i-1)*.45)),14,(p,c,s)=>{p[1]+=side*.136*wide;p[0]+=.01*sat(c)*Math.cos(s*10);});
    }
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
      [[.137,.774,.284],[.079,-.09,.008,.008],[.094,-.106,.286,.24],[.201,-.094,.341,.298],[.338,-.062,.366,.327],[.488,-.014,.32,.293],[.621,.024,.266,.254],[.709,.074,.231,.227],[.796,.104,.092,.063]]:
      [[.191,.756,.298],[.11,0,.004,.004],[.14,-.051,.178,.159],[.274,-.071,.306,.283],[.436,-.076,.329,.293],[.614,-.022,.303,.268],[.719,.048,.255,.212],[.814,.082,.108,.116]];
    loft(t,body,(p,c,s,i)=>{
      if(sentinel&&c<-.34&&i<6)return mix(base,hex(P.dark),.43*sat(-c)*((i+1)%2));
      return mix(base,light,sat((c-(marmot?.1:.32))*2.2));
    },28,p=>{p[2]+=z;});
    if(sp.quills)quills(t,sp,P,[-.063,0,.492+z],.338,.315,.383);
    headModel(t,sp,P,[hx,0,hz+z],hr,f);
    for(const side of [-1,1]){
      const sw=f.walk?Math.sin(f.phase)*side*.09:0;
      const y=side*(sentinel?.094:marmot?.172:.131);
      const leg=monkey?
        [[0,.051,.004,.004],[.006,.067,.16,.082],[.056,.031,.116,.073],[.117,-.026,.06,.06],[.221,.046,.071,.077],[.292,.063,.09,.087],[.402,-.067,.102,.091],[.479,-.086,.043,.048]]:
        [[0,.075,.003,.003],[.009,.094,.157,.083],[.071,.078,.133,.087],[.123,.019,.079,.074],[.235,.024,.094,.087],[.331,-.026,.115,.094],[.392,-.058,.072,.077]];
      loft(t,leg,(p,c,s,i)=>mix(paw,base,sat((i-2)*.69)),16,(p,c,s,i)=>{
        p[1]+=y;p[0]+=sw*sat(1-i/6)+.01*sat(c)*Math.cos(s*10)+(marmot?.134:0);
        p[2]+=z*sat((i-3)/3);
      });
      // 每圈依次为高度、前后位置、横向距中线、粗细。
      const arm=monkey?
        [[.168,.146,.296,.008],[.193,.15,.304,.064],[.259,.127,.321,.066],[.298,.099,.327,.048],[.426,.022,.335,.074],[.516,-.009,.324,.063],[.634,.029,.267,.097],[.711,.048,.195,.091],[.738,.052,.163,.014]]:
        sentinel?
        [[.542,.188,.081,.006],[.56,.197,.087,.048],[.647,.205,.092,.043],[.711,.164,.113,.052],[.748,.061,.161,.062],[.831,.023,.131,.058],[.847,.013,.084,.014]]:
        marmot?
        [[.333,.353,.054,.013],[.363,.351,.068,.071],[.411,.344,.092,.077],[.46,.297,.179,.082],[.472,.171,.224,.093],[.543,.104,.228,.096],[.618,.055,.181,.058],[.639,.041,.164,.008]]:
        [[.261,.229,.178,.007],[.287,.229,.179,.068],[.347,.211,.206,.071],[.418,.148,.266,.066],[.526,.096,.246,.074],[.619,.05,.19,.077],[.644,.041,.158,.012]];
      loft(t,arm.map(([h,x,y,r])=>[h,x,r,r]),(p,c,s,i)=>mix(paw,base,sat((i-1)*.37)),14,(p,c,s,i)=>{
        p[0]-=sw*sat(1-i/5)*(monkey?1.48:.56);
        p[1]+=side*arm[i][2];p[2]+=z;
      });
    }
    if(monkey){
      tube(t,[[-.124,0,.35+z],[-.34,0,.263+z],[-.572,.062,.375],[-.601,.141,.719],[-.475,.182,.844],[-.339,.198,.753],[-.387,.213,.644],[-.453,.20,.673]],.064,.026,k=>mix(base,hex(P.dark),k*k),m,11);
    }else if(sentinel){
      tube(t,[[-.127,0,.344+z],[-.352,0,.205],[-.54,.035,.098],[-.71,.075,.066],[-.881,.113,.039]],.082,.022,k=>mix(base,hex(P.dark),sat((k-.63)*4)),m,10);
    }else if(marmot){
      tube(t,[[-.177,0,.238+z],[-.383,.029,.162],[-.531,.081,.117],[-.569,.169,.148]],.095,.051,k=>mix(base,hex(P.dark),k*k),m,11);
    }
  }
  // 飞羽截面沿羽轴展开，弓起的羽脊和收尖的羽梢形成层叠轮廓。
  function plume(t,b,tip,span,w,h,arch,root,edge){
    const axis=nrm(sub(tip,b)),normal=nrm(cross(axis,span)),wide=cross(normal,axis);
    const g=skin(t);let row;
    for(const u of [0,.13,.34,.58,.77,.91,.985,1]){
      const arc=Math.sin(Math.PI*u),k=.006+arc**.62*(1.2-.46*u);
      const ctr=mix(b,tip,u);ctr[2]+=arch*arc;
      row=g.ring(10,a=>{
        const y=Math.cos(a),d=Math.sin(a);
        const p=ctr.map((v,i)=>v+k*(wide[i]*y*w+normal[i]*d*h));
        return g.point(p,mix(root,edge,sat((u-.53)*2.7+.1*y*y)));
      },row);
    }
    g.bake(1);
  }
  function bird(t,sp,P,f){
    const up=sp===SP.penguin,duck=sp===SP.duck,chick=sp===SP.chick,hook=sp===SP.parrot;
    const gull=sp===SP.seagull,sea=sp===SP.albatross,m=MAT().flat;
    const base=hex(P.base),head=hex(P.head||P.base),light=hex(P.light),dark=hex(P.dark);
    const wing=hex(P.wing||(gull?P.dark:P.base)),tailCol=hex(P.tail||P.base);
    const bill=hex(P.beak||P.nose||P.paw||'#eba142'),feet=hex(P.paw||P.beak||'#eca044');
    const hop=f.walk?.044*Math.abs(Math.sin(f.phase)):f.sit?-.042:.008*(f.breath||0);
    // 不同鸟类的重心、胸骨、臀部与颈线分别取样。第一组为头心、头高和半径。
    const [[x,z,r],...rows]=chick?
      [[.079,.544,.286],[.071,0,.004,.004],[.085,-.015,.184,.174],[.212,-.025,.327,.301],[.316,-.025,.308,.293]]:duck?
      [[.255,.652,.199],[.058,0,.004,.004],[.077,-.02,.228,.177],[.171,-.061,.404,.273],[.29,-.091,.458,.283],[.374,-.092,.399,.238],[.398,.093,.186,.155],[.464,.191,.125,.132]]:up?
      [[.047,.885,.241],[.046,0,.004,.004],[.053,-.036,.207,.203],[.153,-.03,.284,.263],[.337,-.012,.327,.299],[.555,.014,.279,.269],[.684,.034,.222,.216]]:hook?
      [[.188,.775,.238],[.109,-.116,.008,.004],[.134,-.122,.147,.147],[.297,-.052,.232,.216],[.465,.022,.256,.235],[.591,.092,.216,.195]]:gull?
      [[.286,.753,.186],[.204,0,.005,.004],[.218,-.043,.201,.124],[.313,-.076,.386,.227],[.431,-.077,.462,.231],[.51,-.061,.346,.202],[.566,.174,.135,.133]] :
      [[.345,.632,.167],[.062,0,.004,.004],[.086,-.04,.251,.175],[.193,-.078,.411,.275],[.328,-.112,.486,.284],[.431,-.064,.367,.219],[.454,.213,.174,.149],[.497,.303,.139,.135]];
    for(let i=-3;i<=6;i++){
      const a=i*Math.PI/12,w=r*Math.max(.004,Math.cos(a));
      rows.push([z+r*Math.sin(a),x,w,w]);
    }
    loft(t,rows,(p,c,s,i)=>{
      const dz=(p[2]-z-hop)/r;
      if(dz>-.74){
        const mask=up?c>.27&&dz<.48-.76*bell(s/.25):hook&&c>.38&&Math.abs(dz)<.42;
        if(hook&&mask)return hex('#fff1da');
        if(chick&&c>.41)return mix(head,hex('#ff9770'),bell((dz+.22)/.169)*bell((Math.abs(s)-.65)/.21)*.8);
        return mask?light:head;
      }
      if(P.ring&&dz>-.94)return hex(P.ring);
      return mix(base,light,sat((c-.23)*1.84));
    },32,p=>{p[2]+=hop;});
    const surf=(a,b)=>[x+r*Math.cos(a)*Math.cos(b),r*Math.cos(a)*Math.sin(b),z+hop+r*Math.sin(a)];
    const g=skin(t);let row;
    // 喙沿上颚到喙尖塑形，信天翁末端弯折，鸭喙圆扁，鹦鹉上喙下钩。
    const beak=hook?[[-.063,.078,.064,.008],[.012,.091,.086,.01],[.079,.069,.067,.005],[.12,.041,.044,-.033],[.126,.024,.03,-.084],[.101,.002,.002,-.127]]:
      duck?[[-.061,.054,.045,0],[.01,.084,.033,0],[.105,.104,.025,-.017],[.168,.087,.023,-.011],[.191,.038,.016,-.004],[.197,.002,.002,-.005]]:
      sea?[[-.062,.061,.058,.005],[.044,.05,.043,.007],[.162,.039,.036,0],[.225,.045,.044,.001],[.26,.029,.028,-.023],[.255,.002,.002,-.067]]:
      [[-.049,.062,.047,0],[.011,.067,.052,0],[gull?.125:.064,.049,.039,-.007],[gull?.198:.107,.002,.002,-.026]];
    for(const [dx,w,h,dz] of beak){
      row=g.ring(16,a=>g.point([x+r+dx,w*Math.cos(a),z+hop-r*.145+h*Math.sin(a)+dz],
        mix(bill,hex('#523133'),(hook&&dz<-.03)?.86:Math.abs(Math.sin(a))<.07?.38:0)),row);
    }
    g.bake();
    const flap=(f.walk?.123:.037)*Math.sin(f.phase);
    for(const side of [-1,1]){
      companionEye(t,surf,side,r,false,false,f.sleep||f.closed,m);
      const pt=(u,v,h)=>[u,side*v,h+hop];
      if(sea&&!f.sleep&&!f.sit){
        const feather=(a,b,w,h,arc,col,tip)=>plume(t,a,b,[-1,0,0],w,h,arc,col,tip);
        feather(pt(.018,.14,.358),pt(-.16,.895,.417+flap),.235,.066,.096,wing,dark);
        for(let i=0;i<6;i++){
          const u=i/5;
          feather(pt(.103-.298*u,.55,.482+.56*flap),pt(-.119-.375*u,1.227-.281*u,.358+.055*u+flap),.069,.024,.051,wing,mix(dark,hex('#141726'),.72));
        }
      }else if(up){
        plume(t,pt(.042,.171,.688),pt(-.095,.402+flap,.158),[1,0,0],.133,.054,.031,wing,dark);
      }else{
        const shoulder=chick?.31:duck?.302:hook?.52:gull?.443:.351;
        const reach=chick?.279:hook?.461:duck?.482:.62;
        const dip=chick?-.116:hook?-.286:duck?.032:.014;
        const y=chick?.261:duck?.238:.202;
        for(let i=0;i<4;i++){
          const k=i/3;
          plume(t,pt(.039,y-.032,shoulder+.056-.116*k),
            pt(-reach*(1-.37*k),y-.07+flap*.39,shoulder+dip+.075-.157*k),
            [0,0,1],.069,.043,.009,hook?light:wing,hook?dark:gull?tailCol:mix(wing,dark,.23));
        }
        plume(t,pt(.151,y-.068,shoulder+.021),pt(-.257,y+.039,shoulder+dip*.62-.046),
          [0,0,1],.135,.083,.022,wing,hook?light:mix(wing,dark,.15));
      }
      const sw=f.walk?Math.sin(f.phase)*side*.058:0;
      const y=side*(duck||up?.113:.087);
      const len=chick||hook?.128:duck?.203:.174;
      tube(t,[[sw,y,.042],[sw*.58-.028,y,gull?.173:.093],[0,y,(gull?.309:.185)+hop]],gull?.019:.027,.039,feet,m,8);
      if(!chick&&!hook){
        loft(t,[[0,.054,.003,.003],[.006,.068,.114,.091],[.031,.066,.109,.083],[.05,.004,.037,.048],[.064,0,.016,.016]],
          ()=>feet,20,(p,c,s,i)=>{p[0]=sw+p[0]*len/.18+.025*sat(c)*Math.cos(8*s);p[1]+=y;});
      }else{
        for(let j=-1;j<=1;j++)tube(t,[[sw,y,.039],[sw+.06,y+j*.026,.025],[sw+len-.021*j*j,y+j*.061,.012]],.021,.012,feet,m,7);
      }
    }
    if(!up)for(let i=-2;i<=2;i++){
      const h=hop+(hook?.285:gull?.409:sea?.341:.302);
      const end=hook?-.711:chick?-.339:duck?-.579:-.683;
      plume(t,[-.146,i*.033,h],[end+.031*i*i,i*.073,h+(hook?-.231:duck?.142:.091)],
        [0,1,0],.067,.027,duck?-.04:.012,tailCol,hex(P.tail2||P.tail||P.base));
    }
    if(chick)for(let i=-1;i<=1;i++)plume(t,[x,i*.027,z+hop+r*.87],[x-.091,i*.063,z+hop+r*1.245-.03*i*i],[0,1,0],.039,.026,.008,head,head);
  }
  function blob(t,sp,P,f){
    const base=hex(P.base),dark=hex(P.dark),light=hex(P.light),z=f.sleep?.254:.376+.013*(f.breath||0);
    const g=skin(t);let row;
    for(const [x,w,r,h] of [[-.61,.003,.003,.106],[-.51,.096,.072,.119],[-.35,.177,.156,.17],[-.14,.252,.228,.229],[.107,.276,.258,.255],[.29,.233,.21,.26],[.425,.205,.213,z],[.54,.164,.167,z],[.62,.106,.092,z-.046],[.66,.002,.002,z-.046]]){
      row=g.ring(32,a=>{
        const s=Math.sin(a),c=Math.cos(a);
        return g.point([x,c*w,h+r*s],mix(base,light,sat(-s*1.7+(x>.59?.67:-.27))));
      },row);
    }
    g.bake();
    for(const side of [-1,1]){
      eye(t,[.567,side*.12,z+.029],.046,f.sleep||f.closed,side,.67*side);
      for(let j=0;j<3;j++)tube(t,[[.609,side*.06,z-.06-j*.014],[.67,side*.218,z-.04-j*.04]],.003,.001,dark,MAT().flat,5);
      for(const rear of [true,false]){
        loft(t,[[.014,0,.01,.002],[.022,0,.121,.061],[.052,0,.127,.065],[.086,0,.08,.053],[.169,0,.066,.036]],
          (p,c,s,i)=>mix(base,dark,.37-.08*i),16,p=>{p[0]+=(rear?-.69:.055)+p[2]*1.36;p[1]+=side*((rear?.124:.36)-p[2]*.96);});
      }
    }
    ell(t,[.654,0,z-.021],[.023,.039,.022],()=>dark,MAT().flat);
  }
  function octo(t,sp,P,f){
    const base=hex(P.base),light=hex(P.light),dark=hex(P.dark);
    const z=f.sleep?.33:.49+.019*(f.breath||0);
    loft(t,[[.079,0,.01,.01],[.113,0,.315,.315],[.179,0,.231,.231],[z-.084,0,.273,.273],[z,0,.323,.32],[z+.151,-.034,.334,.32],[z+.289,-.066,.235,.228],[z+.343,-.068,.137,.128],[z+.363,-.073,.002,.002]],
      (p,c,s,i,a)=>mix(base,light,sat((2-i)*.44)+.31*sat(i-5)*sat(Math.cos(a*7))),40,
      (p,c,s,i,a)=>{const w=i<3?.049*Math.cos(a*8):0;p[0]+=c*w;p[1]+=s*w;});
    for(const side of [-1,1])eye(t,[.273,side*.139,z],.062,f.sleep||f.closed,side,side*.55);
    tube(t,[[.304,-.041,z-.075],[.297,0,z-.094],[.304,.041,z-.075]],.007,.006,dark,MAT().flat,6);
    for(let i=0;i<8;i++){
      const a=i*TAU/8,c=Math.cos(a),s=Math.sin(a),w=Math.sin(f.phase+i);
      const p=(r,y,h)=>[c*r-s*y,s*r+c*y,h];
      const pts=[p(.137,0,.233),p(.265,0,.137),p(.384,.052,.074),p(.508,.047+w*.036,.056),p(.59,-.025,.104+w*.037),p(.573,-.09,.163+w*.048)];
      tube(t,pts,.124,.019,k=>mix(base,light,.49*k*k),MAT().flat,10);
    }
  }
  /* ---------- 模板（按 物种+毛色+动作帧 缓存） ---------- */
  const cache = new Map(), heights = new Map();
  function spec(species) { if (PP.SPR && PP.SPR.HUMAN && PP.SPR.HUMAN.has(species) && PP.G && PP.G.isle) return Object.assign({}, SP[species] || {}, { plan: 'upright', quills: species === 'hedgehog' ? 1 : 0 }); return SP[species] || SP.cat; }
  function poseOf(p) {
    const a=p.anim||'idle',sleep=/sleep|nap|lie|dream/.test(a)||!!p.sleeping,sit=!sleep&&/sit|groom|knead|eat|drink|type|think|beg|wash|purr/.test(a),walk=!sleep&&!sit&&/walk|run|trot|hop|zoom|chase|fetch/.test(a);
    const frame=walk?Math.floor((p.t||0)*(a==='run'?18:12))%16:Math.floor((p.t||0)*4)%8,phase=frame/(walk?16:8)*Math.PI*2,closed=!!p.blinking||p.eyes==='closed';
    return {key:(sleep?'s':sit?'i':walk?'w':'d')+frame+(closed?'b':''),f:{sleep,sit,walk,closed,phase,breath:walk?0:Math.sin(phase),tt:phase/2}};
  }
  const buildModel=(t,sp,P,f)=> {
    // 直立伙伴睡觉时也会趴回四肢；鸟和圆身伙伴收低身体，脚仍然贴地。
    const plan=sp.plan||'quad',fn=plan==='quad'?quad:plan==='round'?round:plan==='bird'?bird:plan==='upright'?(f.sleep?quad:upright):plan==='octo'?octo:blob;
    fn(t,sp,P,f);
    const vertices=t.ids.keys(); // 同位置的双面顶点也只能变换一次。
    if(f.sleep&&(plan==='round'||plan==='bird')){const k=plan==='bird'?.64:.72;for(const q of vertices)q[2]*=k;for(let i=0;i<t.N.length;i++)t.N[i]=nrm([t.N[i][0],t.N[i][1],t.N[i][2]/k]);}
    let floor=0;for(const q of t.ids.keys())floor=Math.min(floor,q[2]);if(floor<0)for(const q of t.ids.keys())q[2]-=floor;
  };
  function tpl(p) {
    const sp=spec(p.d.species),P=Object.assign({base:'#c49a76',dark:'#6d5144',light:'#eee0cd'},p.pal),po=poseOf(p),kind=p.d.species+'|'+(sp.plan||'quad'),key=kind+'|'+JSON.stringify(P)+'|'+po.key;
    if(sp.aqua)return null;
    const hit=cache.get(key);if(hit){cache.delete(key);cache.set(key,hit);return hit;}
    if(cache.size>=96)cache.delete(cache.keys().next().value);
    const t=T();buildModel(t,sp,P,po.f);
    // 所有动作沿用站立时的尺寸，躺下不会被放大，走路不会一高一矮。
    if(!heights.has(kind)){const neutral=T();buildModel(neutral,sp,Object.assign({},P,{antler:'#ecdcb8',humps:2,mane:'#a8582a'}),{phase:0,tt:0});let zmax=.3;for(const q of neutral.P)zmax=Math.max(zmax,q[2]);heights.set(kind,zmax);}
    // 缓存压成连续数组，避免每个动作帧保留成千上万个小数组。
    const packed={P:new Float32Array(t.P.length*3),N:new Float32Array(t.N.length*3),C:new Float32Array(t.C.length*3),M:new Uint8Array(t.M),I:t.P.length<=65536?new Uint16Array(t.I):new Uint32Array(t.I)};
    for(let i=0;i<t.P.length;i++){packed.P.set(t.P[i],i*3);packed.N.set(t.N[i],i*3);packed.C.set(t.C[i],i*3);}
    const result={t:packed,zmax:heights.get(kind)};cache.set(key,result);return result;
  }
  /* 放进当帧的网格：脚在 (u,v,z)，面朝 yaw；height 是它在场景里有多高（竖直格数） */
  const ZK = 2.83 / 1.155;
  function put(m, p, u, v, z, yaw, height) {
    const sp = spec(p.d.species);
    if(sp.aqua){
      if(!PP.AQUA)return;
      const id=sp.aqua,coat=p.d.shiny?'shiny':p.d.coat;
      const size=height*({frog:.35,crab:.31,turtle:.27,shark:.285,gardeneel:.34}[id]||.22);
      const walking=/walk|run/.test(p.anim),rest=/sleep|nap|lie/.test(p.anim)||p.sleeping;
      const phase=(p.t||0)*(walking?7:rest?1:3);
      const lift=id==='shark'?(.26+.018*Math.sin(phase)):id==='frog'&&walking?.125*Math.max(0,Math.sin(phase)):0;
      PP.AQUA.put(m,id,u,v,z+lift*size*2.45,yaw,size,{lod:1,coat,grounded:true,phase,walking,rest,
        wag:id==='shark' ? (rest ? .023 : .085) : 0});
      return;
    }
    const T0 = tpl(p); if (!T0) return; const s = (height / ZK) / T0.zmax, cy = Math.cos(yaw), sy = Math.sin(yaw), pk = 32 * (m.pick || 0), t = T0.t;
    const q=t.P,nn=t.N,c=t.C,idx=t.I,base=m.m.length;
    // 一次预留输出空间，避免五个属性数组各自发生多次扩容和复制。
    m.p.length=m.n.length=m.c.length=(base+idx.length)*3;
    m.m.length=m.w.length=base+idx.length;
    for (let i = 0; i < idx.length; i++) {
      const j=idx[i]*3,k=(base+i)*3;
      m.p[k]=u+(q[j]*cy-q[j+1]*sy)*s; m.p[k+1]=v+(q[j]*sy+q[j+1]*cy)*s; m.p[k+2]=z+q[j+2]*s*ZK;
      m.n[k]=nn[j]*cy-nn[j+1]*sy; m.n[k+1]=nn[j]*sy+nn[j+1]*cy; m.n[k+2]=nn[j+2];
      m.c[k]=c[j]; m.c[k+1]=c[j+1]; m.c[k+2]=c[j+2]; m.m[base+i]=t.M[(i/3)|0]+pk; m.w[base+i]=-1;
    }
  }
  PP.PET3DM = { put, SP, has: (sp) => !!SP[sp] };
})();
