// 3D 场景里的宠物（0.43）：每只宠物有两套形象——极简模式（任务栏）还是原来的 2D 像素画，浮岛、传送门那头这些 3D 场景里是真正的 3D 模型。
// 每个物种按它真实的身体结构搭（四条腿的兽、鸟、圆滚滚的小东西、直立的小人……），耳朵、尾巴、嘴、角、鬃毛按物种来，
// 颜色和花纹（虎斑、狸花、奶牛猫、暹罗的重点色、斑点、条纹）用这只宠物自己的配色；会走路（四条腿交替迈）、坐下、趴下睡觉、喘气。
(function () {
  const PP = (window.PP = window.PP || {});
  const hex = (h) => { const n = parseInt(String(h || '#888888').slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nrm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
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
  function ell(t, c, r, cf, m, la = 8, lo = 14, pitch = 0, yaw = 0) {
    const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw), R = (v) => { const x1 = v[0] * cp - v[2] * sp, z1 = v[0] * sp + v[2] * cp; return [x1 * cy - v[1] * sy, x1 * sy + v[1] * cy, z1]; };
    const G = []; for (let i = 0; i <= la; i++) { const ph = -Math.PI / 2 + (i / la) * Math.PI, row = []; for (let j = 0; j <= lo; j++) { const th = (j / lo) * 6.2832, d = [Math.cos(ph) * Math.cos(th), Math.cos(ph) * Math.sin(th), Math.sin(ph)], q = R([d[0] * r[0], d[1] * r[1], d[2] * r[2]]), n = nrm(R([d[0] / r[0], d[1] / r[1], d[2] / r[2]])); row.push([[c[0] + q[0], c[1] + q[1], c[2] + q[2]], n, cf(d)]); } G.push(row); }
    for (let i = 0; i < la; i++) for (let j = 0; j < lo; j++) { const A = G[i][j], B = G[i][j + 1], C = G[i + 1][j + 1], D = G[i + 1][j]; push(t, A[0], B[0], C[0], A[1], B[1], C[1], A[2], B[2], C[2], m); push(t, A[0], C[0], D[0], A[1], C[1], D[1], A[2], C[2], D[2], m); }
  }
  /* 管子（腿、尾巴、脖子）：沿一串点，两头粗细不同，头尾封圆 */
  function tube(t, pts, r0, r1, col, m, n = 8, axis = null) {
    // 曲线插值让尾巴、手臂和腿的连接连续，避免几段圆柱拼出的折角。
    if (pts.length > 2) { const src=pts, smooth=[]; for(let i=0;i<src.length-1;i++)for(let j=0;j<3;j++){
      const u=j/3,a=src[Math.max(0,i-1)],b=src[i],c=src[i+1],d=src[Math.min(src.length-1,i+2)];
      smooth.push(b.map((v,k)=>.5*((2*v)+(-a[k]+c[k])*u+(2*a[k]-5*v+4*c[k]-d[k])*u*u+(-a[k]+3*v-3*c[k]+d[k])*u*u*u)));
    }smooth.push(src[src.length-1]);pts=smooth;}
    const rings = pts.map((p, i) => { const q = pts[Math.min(pts.length - 1, i + 1)], o = pts[Math.max(0, i - 1)], d = nrm(sub(q, o)), up = axis || (Math.abs(d[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]), x = nrm(cross(d, up)), y = cross(d, x), r = r0 + (r1 - r0) * i / (pts.length - 1); return Array.from({ length: n }, (_, k) => { const a = (k / n) * 6.2832, dir = [x[0] * Math.cos(a) + y[0] * Math.sin(a), x[1] * Math.cos(a) + y[1] * Math.sin(a), x[2] * Math.cos(a) + y[2] * Math.sin(a)]; return [[p[0] + dir[0] * r, p[1] + dir[1] * r, p[2] + dir[2] * r], dir]; }); });
    const cc = typeof col === 'function' ? col : () => col; for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < n; k++) { const k2 = (k + 1) % n, A = rings[i][k], B = rings[i][k2], C = rings[i + 1][k2], D = rings[i + 1][k], ca = cc(i / (rings.length - 1)), cb = cc((i + 1) / (rings.length - 1)); push(t, A[0], B[0], C[0], A[1], B[1], C[1], ca, ca, cb, m); push(t, A[0], C[0], D[0], A[1], C[1], D[1], ca, cb, cb, m); }
    ell(t, pts[pts.length - 1], [r1, r1, r1], () => cc(1), m, 4, 8); ell(t, pts[0], [r0, r0, r0], () => cc(0), m, 4, 8);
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
  function earLeaf(t, b, tip, width, depth, base, inner, m, round = false, cup = false) {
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
      row.push([q, n, rim ? mix(inner,base,Math.abs(Math.sin(a)) > .5 ? .68 : .12) : inset ? mix(inner, base, .12) : base]);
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
    arcticfox: { plan: 'quad', ear: 'point', tail: 'bushy', snout: 0.2, legs: 0.4, head: 0.28 }, fennec: { plan: 'quad', ear: 'huge', tail: 'bushy', snout: 0.18, legs: 0.4, head: 0.27 }, zebra: { plan: 'quad', ear: 'point', tail: 'tuft', snout: 0.36, legs: 0.85, head: 0.3, neck: 1, stripes: 1, mane: 0.4 },
    antelope: { plan: 'quad', ear: 'point', tail: 'short', snout: 0.3, legs: 0.85, head: 0.26, neck: 0.8, horns: 'long' }, hippo: { plan: 'quad', ear: 'tiny', tail: 'short', snout: 0.34, legs: 0.32, head: 0.42, fat: 1.6, blunt: 1 }, cow: { plan: 'quad', ear: 'side', tail: 'tuft', snout: 0.3, legs: 0.7, head: 0.32, fat: 1.25, horns: 'short' },
    yak: { plan: 'quad', ear: 'side', tail: 'tuft', snout: 0.28, legs: 0.6, head: 0.32, fat: 1.35, horns: 'curve', shag: 1 }, alpaca: { plan: 'quad', ear: 'point', tail: 'short', snout: 0.16, legs: 0.7, head: 0.24, neck: 1.6, wool: 1 }, deer: { plan: 'quad', ear: 'side', tail: 'short', snout: 0.28, legs: 0.85, head: 0.26, neck: 0.9, horns: 'antler' },
    sheep: { plan: 'quad', ear: 'side', tail: 'short', snout: 0.2, legs: 0.42, head: 0.26, wool: 1, fat: 1.3 }, camel: { plan: 'quad', ear: 'tiny', tail: 'tuft', snout: 0.32, legs: 0.95, head: 0.26, neck: 1.3, hump: 1 }, otter: { plan: 'quad', ear: 'tiny', tail: 'thick', snout: 0.12, legs: 0.22, head: 0.26, long: 1.4 },
    meerkat: { plan: 'upright', ear: 'tiny', tail: 'long', snout: 0.14 }, monkey: { plan: 'upright', ear: 'side', tail: 'long', snout: 0.08 }, bat: { plan: 'round', ear: 'big', tail: 'none', wings: 1 }, seal: { plan: 'blob', ear: 'none' }, octopus: { plan: 'octo' },
    chick: { plan: 'bird', beak: 'short', wing: 0.6 }, duck: { plan: 'bird', beak: 'flat', wing: 0.8 }, penguin: { plan: 'bird', beak: 'short', upright: 1, wing: 0.9 }, parrot: { plan: 'bird', beak: 'hook', wing: 0.9, tailf: 1 }, seagull: { plan: 'bird', beak: 'long', wing: 1.1 }, albatross: { plan: 'bird', beak: 'long', wing: 1.3 },
    frog: { aqua: 'frog' }, turtle: { aqua: 'turtle' }, crab: { aqua: 'crab' }, shark: { aqua: 'trout' }, gardeneel: { aqua: 'loach' },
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
  // 头和口鼻是同一张连续曲面；面颊、眉毛和花纹顺着曲面上色。
  function headModel(t, sp, P, hc, hr, f) {
    const m=MAT().flat, base=hex(P.base), dark=hex(P.dark), light=hex(P.light), inner=hex(P.inner || '#e4adb0'), nose=hex(P.nose || P.dark), pat=P.pattern || sp.pattern || '';
    const cat=sp===SP.cat, dog=sp===SP.dog, pet=cat||dog;
    const sn=(sp.snout || .1) * (cat ? .48 : dog ? .58 : sp.blunt ? 1.05 : .85), rx=hr*(sp.blunt ? 1.05 : .88), ry=hr*(pet ? 1.11 : sp.blunt ? 1.02 : 1), rz=hr*(sp.blunt ? .76 : .91);
    const surface=(ph,th)=> { const d=[Math.cos(ph)*Math.cos(th),Math.cos(ph)*Math.sin(th),Math.sin(ph)], bulge=sn*Math.pow(Math.max(0,d[0]),6)*Math.exp(-Math.pow((d[2]+.27)/.55,2)); return [hc[0]+d[0]*rx+bulge,hc[1]+d[1]*ry,hc[2]+d[2]*rz]; };
    const face=(d)=> {
      let c=base;
      if (pat==='point') c=mix(base,dark,Math.pow(Math.max(0,d[0]),.5)*.78);
      if (['tabby','mackerel','tiger','stripe'].includes(pat) && d[2]>.38 && d[0]>-.3 && Math.cos(d[1]*14)>0.3) c=mix(base,dark,.65);
      if ((pat==='tux' || pat==='dutch') && d[0]>.25 && Math.abs(d[1])<.24+.24*Math.max(0,-d[2])) c=light;
      const mask=(sp.tail==='bushy'||pat==='urajiro'||pat==='bib'||sp.plan==='round') && d[0]>.45 && d[2]<-.06+Math.abs(d[1])*.25;
      const muzzle=d[0]>.67 && d[2]<-.13 && d[2]>-.67;
      if (muzzle && P.muzzle) c=hex(P.muzzle);
      else if (mask || muzzle) c=mix(c,light,pat==='solid' || pat==='point' || sp.blunt ? .28 : .88);
      if(pet && d[0]>.35) {
        const y=Math.abs(d[1]), z=d[2];
        const blush=Math.exp(-(((y-.68)/.15)**2+((z+.22)/.092)**2));
        c=mix(c,hex('#fb8979'),blush*.58);
        if(dog)c=mix(c,P.brows?hex(P.brows):light,.94*Math.exp(-(((y-.45)/.13)**2+((z-.418)/.072)**2)));
      } else if(P.brows && d[0]>.5 && d[2]>.25 && d[2]<.43 && Math.abs(d[1])>.35 && Math.abs(d[1])<.67) c=hex(P.brows);
      return c;
    };
    const G=[], la=pet?26:18,lo=pet?44:28;
    for(let i=0;i<=la;i++){const ph=-Math.PI/2+i/la*Math.PI,row=[];for(let j=0;j<=lo;j++){const th=j/lo*Math.PI*2,d=[Math.cos(ph)*Math.cos(th),Math.cos(ph)*Math.sin(th),Math.sin(ph)], q=surface(ph,th), n=(i===0||i===la)?[0,0,i===0?-1:1]:nrm(cross(sub(surface(ph,th+.001),surface(ph,th-.001)),sub(surface(ph+.001,th),surface(ph-.001,th)))); row.push([q,n,face(d)]);}G.push(row);}
    for(let i=0;i<la;i++)for(let j=0;j<lo;j++){const A=G[i][j],B=G[i][j+1],C=G[i+1][j+1],D=G[i+1][j];push(t,A[0],B[0],C[0],A[1],B[1],C[1],A[2],B[2],C[2],m);push(t,A[0],C[0],D[0],A[1],C[1],D[1],A[2],C[2],D[2],m);}
    const np=surface(-.22,0), nr=hr*(dog ? .14 : sp.blunt ? .13 : .105);
    ell(t,[np[0]+nr*.12,np[1],np[2]], [nr*.57, nr*(sp.disc ? 2.4 : 1.2), nr*(sp.disc ? 1.55 : .75)],()=>nose,m,8,12);
    if(sp.disc) for(const s of [-1,1]) ell(t,[np[0]+nr*.72,s*nr*.85,np[2]+nr*.1],[nr*.06,nr*.28,nr*.3],()=>mix(nose,dark,.6),m,4,8);
    else if(pet){
      for(const s of [-1,1]){
        const smile=[surface(-.30,0),surface(-.36,0),surface(-.416,s*.097),surface(-.35,s*.19)].map(q=>[q[0]+.003,q[1],q[2]]);
        tube(t,smile,hr*.015,hr*.011,hex('#482936'),m,5);
      }
    }else { const mouth=[surface(-.35,-.13),surface(-.38,0),surface(-.35,.13)].map(q=>[q[0]+.005,q[1],q[2]]);tube(t,mouth,hr*.014,hr*.014,mix(nose,dark,.35),m,6); }
    for(const side of [-1,1]) {
      if(pet) companionEye(t,surface,side,hr,cat,pat==='point',f.sleep||f.closed,m);
      else { const ep=surface(.13,side*.60), ya=side*.64; ep[0]+=.004; eye(t,ep,hr*(sp.blunt ? .18 : .215),f.sleep || f.closed,side,ya); }
    }
    // Facial markings follow the muzzle surface across different snout lengths.
    const ear=sp.ear || 'point';
    for(const side of [-1,1]){
      const cheek=surface(-.19,side*.82);
      if(!pet)ell(t,cheek,[hr*.042,hr*.19,hr*.083],d=>mix(base,hex('#fa9483'),.35+.28*d[0]),m,6,10,0,side*.82);
      if(!pet && !sp.blunt && !sp.disc){
        const brow=surface(.45,side*.59);
        ell(t,brow,[hr*.052,hr*.135,hr*.057],()=>mix(base,light,.68),m,5,9,0,side*.59);
      }
      if(sp.tail==='long'&&!sp.wings || sp.tail==='thick'||sp.tail==='bushy'||ear==='long'||sp.mane===1){
        for(let j=0;j<2;j++){
          const a=surface(-.27-j*.09,side*.36);
          tube(t,[a,[a[0]+hr*.09,a[1]+side*hr*.42,a[2]+hr*(.05-j*.06)],[a[0]+hr*.04,a[1]+side*hr*.9,a[2]+hr*(.08-j*.21)]],hr*.013,hr*.003,mix(dark,light,.46),m,4);
        }
      }
    }
    if(!pet && (sp.wool || sp.mane===1 || ear==='point' || ear==='big')){
      for(let i=-1;i<=1;i++){
        const p=surface(1.07,.38*i);
        ell(t,p,[hr*.27,hr*.154,hr*(sp.wool?.19:.118)],d=>mix(base,light,.14+.15*d[2]),m,6,9,-.4,i*.36);
      }
    }
    for(const side of [-1,1]) { const b=[hc[0]-hr*.10,hc[1]+side*hr*.60,hc[2]+hr*.48];
      if(pet){
        earLeaf(t,b,[b[0]+hr*.12,side*hr*(cat?.975:.82),hr*(cat?1.38:1.28)+hc[2]],hr*(cat?.46:.43),hr*.23,pat==='point'?dark:base,inner,m,dog,true);
      } else if(['point','big','huge','long'].includes(ear)) { const k=ear==='long'?1.85:ear==='huge'?1.48:ear==='big'?1.12:.86;
        earLeaf(t,b,[b[0]-hr*(ear==='long'?.23:.03),b[1]+side*hr*(ear==='long'?.13:.26)*k,b[2]+hr*k],hr*(ear==='long'?.23:ear==='huge'?.44:.34),hr*.16,base,inner,m,ear==='long');
      } else if(['droop','flop','side'].includes(ear)) {const sideEar=ear==='side';earLeaf(t,[b[0],b[1],b[2]+hr*.1],[b[0]+hr*.10,b[1]+side*hr*(sideEar?.64:ear==='flop'?.65:.45),b[2]-hr*(sideEar?.17:ear==='flop'?.50:.83)],hr*.29,hr*.12,base,inner,m,true);
      } else if(ear==='round'||ear==='tiny'){const k=ear==='tiny'?.55:1;ell(t,[b[0],b[1]+side*hr*.12,b[2]+hr*.16],[hr*.13*k,hr*.27*k,hr*.29*k],d=>d[0]>.72?inner:base,m,10,14);}
      else if(ear==='horn')tube(t,[b,[b[0]-hr*.25,b[1]+side*hr*.1,b[2]+hr*.63]],hr*.13,hr*.025,light,m,10);
    }
    if(sp.horns && (sp.horns!=='antler'||P.antler))for(const side of [-1,1]){const b=[hc[0]-.03,hc[1]+side*hr*.53,hc[2]+hr*.72],col=hex(P.horn || P.antler || '#b39c76');let pts;
      if(sp.horns==='antler'){pts=[b,[b[0]-.08,b[1]+side*.12,b[2]+.26],[b[0]-.03,b[1]+side*.21,b[2]+.46]];tube(t,[pts[1],[b[0]+.12,b[1]+side*.14,b[2]+.39]],.025,.008,col,m,8);}
      else if(sp.horns==='curve')pts=[b,[b[0]-.04,b[1]+side*.2,b[2]+.03],[b[0]+.08,b[1]+side*.24,b[2]+.23]];
      else pts=[b,[b[0]-.13,b[1]+side*.1,b[2]+(sp.horns==='long'?.45:.15)]];tube(t,pts,.045,.009,col,m,10);
    }
    if(sp.mane && sp.mane>.8 && P.mane)ell(t,[hc[0]-hr*.37,hc[1],hc[2]-.025],[hr*.72,hr*1.20,hr*1.12],d=>mix(hex(P.mane),hex(P.mane2 || P.mane),.35+.15*Math.cos(d[1]*5)),m,14,22);
  }
  /* 四条腿的兽：身子、脖子、头、四条腿（走路时对角交替迈）、尾巴。f: { phase 走路相位, walk 是否在走, sit 坐, sleep 趴着睡, breath 喘气 } */
  function quad(t, sp, P, f) { const m = MAT().flat, base = hex(P.base), dark = hex(P.dark), paw = hex(P.paw || P.base), pat = P.pattern || sp.pattern || '', fat = sp.fat || 1, L = 0.42 * (sp.long || 1), legL = f.sleep ? 0.05 : (sp.legs > .6 ? .13 + sp.legs * .40 : .07 + (sp.legs || .42) * .24), bh = 0.27 * Math.sqrt(fat), bw = 0.26 * Math.sqrt(fat), sit = f.sit && !f.sleep; /* Q 版：身子短圆、腿短粗 */
    const bz = f.sleep ? bh * 0.85 : legL + bh * 0.75, tilt = sit ? 0.55 : 0, hipZ = sit ? bh * 0.9 : bz, br = f.breath || 0;
    // 身子（坐着时往后仰：前高后低）
    ell(t, [sit ? -0.05 : 0, 0, sit ? bz * 0.75 + 0.12 : bz], [L, bw * (1 + br * 0.03), bh * (1 + br * 0.04)], (d) => coatColor(sp.wool && P.wool ? Object.assign({},P,{base:P.wool,dark:P.woolShade,light:P.wool}) : P, sp.stripes ? 'stripe' : pat, (d[0] + 1) / 2, d), m, 14, 22, tilt);
    if (sp.hump) for(let i=0;i<(P.humps||1);i++)ell(t, [(i-((P.humps||1)-1)/2)*L*.9, 0, bz+bh*.8], [L*((P.humps||1)>1?.3:.45),bw*.75,bh*.85],()=>base,m,10,16);
    if (sp.wool) for (let i = 0; i < 9; i++) ell(t, [-L * 0.6 + (i % 3) * L * 0.6, (Math.floor(i / 3) - 1) * bw * 0.6, bz + bh * 0.35], [L * 0.38, bw * 0.55, bh * 0.6], () => mix(hex(P.wool || P.light), [1, 1, 1], 0.12), m, 5, 8);
    if (sp.shag) ell(t, [0, 0, bz - bh * 0.4], [L * 1.02, bw * 1.08, bh * 0.75], (d) => mix(base, hex(P.dark), 0.3 + 0.2 * Math.sin(d[0] * 20)), m, 6, 14);
    // 头（坐着抬头，睡觉时搁在前爪上）
    const nk = (sp.neck || 0) * 0.8, hr = (sp.head || .3) * (sp.blunt ? 1 : 1.05), hx = L * (sit ? 0.55 : 0.75) + hr * 0.35 + nk * 0.06, hz = f.sleep ? hr * 0.85 : (sit ? bz * 0.75 + 0.12 + L * 0.55 + hr * 0.6 : bz + bh * 0.55 + hr * 0.45) + nk * 0.65 + (f.walk ? Math.sin(f.phase * 2) * 0.02 : 0); /* Q 版的大头 */
    if (nk) tube(t, [[L*.53,0,bz],[L*.73,0,bz+bh*.52],[hx-hr*.52,0,hz-hr*.79],[hx-hr*.29,0,hz-hr*.21]],bw*.73,hr*.47,k=>mix(base,hex(P.light),k*.2),m,12);
    headModel(t, sp, P, [hx, 0, hz], hr, f);
    const pet=sp===SP.cat||sp===SP.dog;
    // 腿
    for (const [fx, sy, ph] of [[1, 1, 0], [1, -1, Math.PI], [-1, 1, Math.PI], [-1, -1, 0]]) { const lx = fx * L * 0.55, ly = sy * bw * 0.55;
      if (f.sleep) {
        if(pet&&fx>0){
          const y=ly*1.22;
          ell(t,[lx+.265,y,.062],[.185,.097,.062],()=>paw,m,8,14);
          for(let i=-1;i<=1;i++)ell(t,[lx+.413-.017*Math.abs(i),y+.05*i,.048],[.061,.042,.045],()=>paw,m,6,9);
        }else ell(t, [lx + (fx > 0 ? 0.18 : 0), ly * 1.05, 0.06], [0.16, 0.07, 0.06], () => paw, m, 4, 8);
        continue;
      }
      if (sit && fx < 0) { ell(t, [lx + 0.12, ly * 1.15, hipZ * 0.55], [0.24, 0.09, 0.15], () => base, m, 5, 10); ell(t, [lx + 0.3, ly * 1.05, 0.05], [0.14, 0.07, 0.05], () => paw, m, 4, 8); continue; }
      const sw=f.walk?Math.sin(f.phase+ph):0,lift=f.walk?Math.max(0,sw)*.07:0,top=[lx,ly,(sit?bz*.75+.12+.16:bz)-bh*.35],foot=[lx+sw*legL*.44,ly,.055+lift];
      const knee=[lx+sw*legL*.25+(fx<0?.035:0),ly,(top[2]+foot[2])*.53];
      const thick=sp.legs>.6?.062:bw*.39;
      if(fx<0)ell(t,[top[0],top[1],top[2]-.035],[thick*1.15,thick,Math.max(.09,legL*.42)],()=>base,m,8,12);
      tube(t,[top,knee,foot],thick,thick*.78,k=>k>.7?paw:base,m,10);
      const hoof=sp.legs>.6 || sp.disc || sp.shag;
      ell(t,[foot[0]+.035,foot[1],foot[2]],[thick*1.33,thick*1.04,.06],d=>mix(paw,dark,Math.max(0,-d[2])*.28),m,7,11);
      if(pet)for(let i=-1;i<=1;i++)ell(t,[foot[0]+thick*(1.34-.145*Math.abs(i)),foot[1]+i*thick*.53,foot[2]-.006],[thick*.59,thick*.455,.047],d=>mix(paw,dark,.085*(1-d[2])),m,6,10);
      else if(!hoof)for(let i=-1;i<=1;i++)ell(t,[foot[0]+thick*(1.44-.14*Math.abs(i)),foot[1]+i*thick*.51,foot[2]-.014],[thick*.49,thick*.4,.038],d=>mix(paw,hex(P.light),.12+.08*d[2]),m,4,7);
    }
    // 尾巴
    const tl = sp.tail || 'long', tb = [-L * (sit ? 0.85 : 0.95), 0, sit ? hipZ * 0.6 : bz + bh * 0.2], sway = Math.sin((f.phase || 0) * 0.5 + (f.tt || 0) * 2) * 0.15;
    if (tl === 'long' || tl === 'thick' || tl === 'tuft') {
      const down=tl==='tuft'||tl==='thick',rest=f.sleep||sit;
      const pts=[tb,[tb[0]-.17,sway*.25,tb[2]+(down?-.07:.07)],
        [tb[0]-.34,sway*.7,tb[2]+(down?-.20:rest?-.08:.16)],
        [tb[0]-.47,sway+.08,tb[2]+(down?-.27:rest?-.10:.14)],
        [tb[0]-.48,sway+.17,tb[2]+(down?-.20:rest?-.08:.05)]];
      for(const q of pts)q[2]=Math.max(.07,q[2]);
      tube(t,pts,tl==='thick'?.10:tl==='tuft'?.035:.065,tl==='tuft'?.025:.028,k=>pat==='point'?mix(base,dark,.65):base,m,10);
      if(tl==='tuft')ell(t,pts[4],[.07,.06,.095],()=>dark,m,7,10);
    }
    else if (tl === 'bushy') { ell(t, [tb[0] - .25, sway, tb[2] + (f.sleep?.03:.08)], [.40, .16, .18], d => d[0]<-.52?hex(P.light):base, m, 12, 20, f.sleep?0:-.18); }
    else if (tl === 'curled') {
      // 从臀部向后上方起卷，尾尖回到背部上方，固定横轴以免跨过竖直方向时翻面。
      const pts=[[tb[0]+.07,0,tb[2]],[tb[0]-.065,sway*.2,tb[2]+.05]];
      for(let i=0;i<=9;i++){
        const a=-1.01+i*.49;
        pts.push([tb[0]-.107-.145*Math.cos(a),sway*.43,tb[2]+.229+.145*Math.sin(a)]);
      }
      tube(t,pts,.088,.049,k=>mix(base,hex(P.light),k*k*.94),m,12,[0,1,0]);
    }
    else if (tl === 'up') tube(t, [tb, [tb[0] - 0.12, sway, tb[2] + 0.18], [tb[0] - 0.1, sway * 1.4, tb[2] + 0.34]], 0.05, 0.03, base, m, 6);
    else if (tl === 'curl') tube(t, [tb, [tb[0] - 0.08, 0.04, tb[2] + 0.06], [tb[0] - 0.03, 0.08, tb[2] + 0.12], [tb[0] - 0.1, 0.06, tb[2] + 0.14]], 0.03, 0.02, base, m, 5);
    else if (tl === 'puff') ell(t, [tb[0] + 0.02, 0, tb[2] + 0.05], [0.09, 0.09, 0.09], () => hex(P.light), m, 5, 8);
    else if (tl === 'short') ell(t, [tb[0], 0, tb[2] + 0.02], [0.08, 0.04, 0.05], () => base, m, 4, 6);
    if (sp.wings) for (const s2 of [-1, 1]) { const b0 = [0.05, s2 * bw * 0.8, bz + bh * 0.6], fl = Math.sin((f.tt || 0) * 3) * 0.15; const A = [b0, [b0[0] - 0.3, b0[1] + s2 * 0.5, b0[2] + 0.4 + fl], [b0[0] - 0.55, b0[1] + s2 * 0.35, b0[2] + 0.1 + fl]]; const nn = nrm(cross(sub(A[1], A[0]), sub(A[2], A[0]))), c0 = mix(hex(P.light), hex(P.base), 0.4); push(t, A[0], A[1], A[2], nn, nn, nn, c0, c0, c0, m); push(t, A[0], A[2], A[1], nn.map((x) => -x), nn.map((x) => -x), nn.map((x) => -x), c0, c0, c0, m); }
    if (sp.spikes) for (let i = 0; i < 6; i++) { const x = L * 0.6 - i * L * 0.3; ell(t, [x, 0, bz + bh * 0.95], [0.04, 0.02, 0.08], () => hex(P.light), m, 3, 6); }
  }
  /* 圆滚滚的小东西（仓鼠、旱獭、刺猬、豪猪、蝙蝠）：一个圆身子，小脚，刺猬身上背一层刺 */
  function round(t, sp, P, f) { const m = MAT().flat, base = hex(P.base), light = hex(P.light), paw = hex(P.paw || P.light), br = f.breath || 0, bob = f.walk ? Math.abs(Math.sin(f.phase)) * 0.04 : 0;
    ell(t, [0, 0, 0.3 + bob], [0.32, 0.3 * (1 + br * 0.03), 0.28 * (1 + br * 0.04)], (d) => (d[2] < -0.3 || (d[0] > 0.5 && d[2] < 0.2) ? light : base), m, 14, 20);
    if (sp.quills) for (let i = 0; i < 80 * sp.quills; i++) { const a = (i * 2.399) % 6.2832, e = 0.15 + (i / (80 * sp.quills)) * 1.2, d = [Math.cos(a) * Math.cos(e) * -0.8 - 0.2, Math.sin(a) * Math.cos(e), Math.sin(e)]; if (d[0] > 0.45) continue; const b0 = [d[0] * 0.33, d[1] * 0.28, 0.32 + bob + d[2] * 0.28], tip = [b0[0] + d[0] * 0.15 * sp.quills - 0.05, b0[1] + d[1] * 0.15 * sp.quills, b0[2] + d[2] * 0.15 * sp.quills]; tube(t, [b0, tip], 0.022, 0.004, (k) => mix(hex(P.spine || P.dark), hex(P.tip || '#ddd0bb'), k), m, 4); }
    headModel(t, Object.assign({ snout: 0.06, head: 0.28 }, sp), P, [0.24, 0, 0.56 + bob], 0.28, f);
    for (const [x, y] of [[0.15, 0.17], [0.15, -0.17], [-0.15, 0.17], [-0.15, -0.17]]) ell(t, [x + (f.walk ? Math.sin(f.phase + (x > 0 ? 0 : 3.14) + (y > 0 ? 0 : 3.14)) * 0.05 : 0), y, 0.05], [0.07, 0.05, 0.05], () => paw, m, 4, 8);
    if (sp.wings) for (const s2 of [-1, 1]) { const fl = Math.sin((f.tt || 0) * 8) * 0.25, A = [[0, s2 * 0.25, 0.4], [-0.15, s2 * 0.75, 0.6 + fl], [0.2, s2 * 0.7, 0.45 + fl]], nn = nrm(cross(sub(A[1], A[0]), sub(A[2], A[0]))), c0 = hex(P.dark); push(t, A[0], A[1], A[2], nn, nn, nn, c0, c0, c0, m); push(t, A[0], A[2], A[1], nn.map((x) => -x), nn.map((x) => -x), nn.map((x) => -x), c0, c0, c0, m); }
    if (sp.tail === 'short') ell(t, [-0.36, 0, 0.25], [0.08, 0.05, 0.05], () => base, m, 4, 6);
  }
  /* 鸟：圆身子、短翅膀（会扇）、喙、细腿；企鹅站直 */
  function bird(t, sp, P, f) { const m = MAT().flat, base = hex(P.base), light = hex(P.light), beakC = hex(P.beak || P.paw || '#f0b040'), up = sp.upright ? 1 : 0, bz = up ? 0.42 : 0.38, hop = f.walk ? Math.abs(Math.sin(f.phase)) * 0.05 : 0;
    ell(t, [0, 0, bz + hop], up ? [0.24, 0.24, 0.34] : [0.3, 0.25, 0.25], (d) => (d[0] > 0.2 && d[2] < 0.3 ? light : base), m, 14, 20, up ? 0 : -0.15);
    const hc = up ? [0.04, 0, bz + 0.46 + hop] : [0.25, 0, bz + 0.3 + hop], hr = 0.23; ell(t, hc, [hr, hr * 0.97, hr * 0.95], (d) => (P.ring && d[2]<-.6 ? hex(P.ring) : P.neck && d[0]>.1 && d[2]<-.35 ? hex(P.neck) : sp.upright && d[0] > 0.3 && d[2] < 0.3 ? light : hex(P.head || P.base)), m, 12, 18);
    for (const s2 of [-1, 1]) { eye(t, [hc[0] + hr * 0.75, hc[1] + s2 * hr * 0.55, hc[2] + hr * 0.12], hr * 0.215, f.sleep || f.closed, s2, s2 * 0.6); }
    const bk = sp.beak; if (bk === 'flat') ell(t, [hc[0] + hr * 1.05, 0, hc[2] - hr * 0.15], [hr * 0.55, hr * 0.38, hr * 0.12], () => beakC, m, 4, 8); else if (bk === 'hook') tube(t, [[hc[0] + hr * 0.8, 0, hc[2]], [hc[0] + hr * 1.2, 0, hc[2] - hr * 0.1], [hc[0] + hr * 1.15, 0, hc[2] - hr * 0.4]], hr * 0.3, hr * 0.05, beakC, m, 6); else tube(t, [[hc[0] + hr * 0.8, 0, hc[2] - hr * 0.1], [hc[0] + hr * (bk === 'long' ? 1.8 : 1.25), 0, hc[2] - hr * 0.15]], hr * 0.22, hr * 0.04, beakC, m, 6);
    const fl = f.walk ? 0.1 : Math.sin((f.tt || 0) * 2) * 0.05; for (const s2 of [-1, 1]) ell(t, [up ? 0 : -0.04, s2 * 0.21, bz + 0.05 + hop], [0.2 * (sp.wing || 1), 0.05, (up ? 0.28 : 0.15) * (sp.wing || 1)], (d) => mix(base, hex(P.dark || P.base), 0.3 + Math.max(0, -d[0]) * 0.3), m, 6, 10, -0.3 - fl, s2 * 0.15);
    for(const side of [-1,1]){
      if(up)ell(t,[.04,side*.095,.095+hop*.45],[.09,.072,.09+hop*.5],()=>base,m,6,10);
      else for(let i=0;i<3;i++)ell(t,[-.14-i*.022,side*(.237-i*.005),bz+.102-i*.057+hop],[.14*sp.wing,.029,.045],d=>mix(base,hex(P.dark),.13+i*.12-.09*d[2]),m,5,9,-.28-fl,side*.14);
    }
    if(!up)for(let i=-1;i<=1;i++)ell(t,[-.3,i*.05,bz+.052+hop],[sp.tailf?.25:.115,.048,.036],d=>mix(base,hex(P.dark),.25-.22*d[0]),m,6,10,sp.tailf?.4:-.21,-i*.25);
    for (const s2 of [-1, 1]) { if (up) { ell(t, [0.08, s2 * 0.1, 0.03], [0.1, 0.06, 0.03], () => beakC, m, 4, 8); continue; } const sw = f.walk ? Math.sin(f.phase + (s2 > 0 ? 0 : 3.14)) * 0.08 : 0; tube(t, [[0, s2 * 0.08, bz - 0.15], [sw, s2 * 0.08, 0.03]], 0.025, 0.02, beakC, m, 5); ell(t, [sw + 0.04, s2 * 0.08, 0.02], [0.07, 0.05, 0.02], () => beakC, m, 4, 6); } }
  function blob(t, sp, P, f) { const m = MAT().flat, base = hex(P.base), light = hex(P.light); ell(t, [0, 0, 0.25], [0.5, 0.25, 0.24], (d) => (d[2] < -0.3 ? light : base), m, 9, 16); ell(t, [0.48, 0, 0.36], [0.2, 0.19, 0.18], () => base, m, 7, 12); for (const s2 of [-1, 1]) { eye(t, [0.62, s2 * 0.09, 0.42], 0.04, f.sleep); ell(t, [0.15, s2 * 0.25, 0.1], [0.16, 0.05, 0.04], () => base, m, 4, 8); } ell(t, [-0.5, 0, 0.12], [0.14, 0.16, 0.04], () => base, m, 4, 8); }
  function octo(t, sp, P, f) { const m = MAT().flat, base = hex(P.base), light = hex(P.light); ell(t, [0, 0, 0.55], [0.3, 0.3, 0.35], () => base, m, 9, 14); for (const s2 of [-1, 1]) eye(t, [0.26, s2 * 0.11, 0.5], 0.06, f.sleep); for (let k = 0; k < 8; k++) { const a = k * 0.785, w = Math.sin((f.tt || 0) * 2 + k) * 0.06; tube(t, [[Math.cos(a) * 0.18, Math.sin(a) * 0.18, 0.3], [Math.cos(a) * 0.35, Math.sin(a) * 0.35 + w, 0.12], [Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0.04]], 0.07, 0.025, (k2) => mix(base, light, k2 * 0.4), m, 6); } }
  /* 直立的（猫鼬、猴子、浮岛里站起来的刺猬小人）：上半身立着，两条后腿、两只前爪 */
  function upright(t, sp, P, f) { const m = MAT().flat, base = hex(P.base), light = hex(P.light), paw = hex(P.paw || P.base), bob = f.walk ? Math.abs(Math.sin(f.phase)) * 0.03 : 0, br = f.breath || 0;
    ell(t, [0, 0, 0.52 + bob], [0.28, 0.29 * (1 + br * 0.03), 0.37], (d) => (d[0] > 0.3 ? light : base), m, 14, 20);
    if (sp.quills) for (let i = 0; i < 60; i++) { const a = (i * 2.399) % 6.2832, e = -0.6 + (i / 60) * 1.9, d = [-Math.abs(Math.cos(a)) * Math.cos(e) - 0.1, Math.sin(a) * Math.cos(e), Math.sin(e)], b0 = [d[0] * 0.2, d[1] * 0.2, 0.62 + bob + d[2] * 0.34]; tube(t, [b0, [b0[0] + d[0] * 0.11 - 0.02, b0[1] + d[1] * 0.11, b0[2] + d[2] * 0.09 + 0.025]], 0.026, 0.009, (k) => mix(hex(P.spine || P.dark), hex(P.tip || '#ddd0bb'), k), m, 4); }
    headModel(t, Object.assign({ snout: 0.08, head: 0.3 }, sp), P, [0.10, 0, 0.98 + bob], 0.33, f);
    for (const s2 of [-1, 1]) { const sw = f.walk ? Math.sin(f.phase + (s2 > 0 ? 0 : 3.14)) * 0.35 : 0; tube(t, [[0, s2 * 0.13, 0.29], [Math.sin(sw) * 0.12, s2 * 0.11, 0.18], [Math.sin(sw) * 0.2, s2 * 0.11, 0.04]], 0.085, 0.065, base, m, 10); ell(t, [Math.sin(sw) * 0.2 + 0.05, s2 * 0.11, 0.03], [0.11, 0.08, 0.05], () => paw, m, 6, 10);
      const aw = f.walk ? -Math.sin(f.phase + (s2 > 0 ? 0 : 3.14)) * 0.3 : 0; tube(t, [[0.05, s2 * 0.24, 0.76 + bob], [0.14 + Math.sin(aw) * 0.1, s2 * 0.28, 0.60 + bob], [0.19 + Math.sin(aw) * 0.15, s2 * 0.25, 0.47 + bob]], 0.065, 0.05, base, m, 10); ell(t, [0.20 + Math.sin(aw) * 0.15, s2 * 0.25, 0.46 + bob], [0.065, 0.055, 0.055], () => paw, m, 4, 6); }
    if (sp.tail === 'long') tube(t, [[-0.18, 0, 0.4], [-0.4, 0, 0.25], [-0.55, 0, 0.35], [-0.62, 0, 0.55]], 0.045, 0.025, base, m, 6); }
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
    if(plan==='blob'){
      const m=MAT().flat;
      for(const s of [-1,1]){
        ell(t,[.65,s*.046,.337],[.061,.067,.057],()=>hex(P.light),m,7,12);
        for(let j=0;j<3;j++)tube(t,[[.682,s*.07,.347-j*.015],[.72,s*.21,.36-j*.03]],.004,.001,hex(P.dark),m,5);
        ell(t,[-.527,s*.085,.124],[.145,.08,.038],d=>mix(hex(P.base),hex(P.light),.22+.18*d[2]),m,7,12,.15,-s*.45);
      }
      ell(t,[.699,0,.375],[.024,.039,.024],()=>hex(P.dark),m,6,10);
    }
    if(plan==='octo'){
      const m=MAT().flat, light=hex(P.light), coral=mix(hex(P.base),hex('#ff8579'),.66);
      for(const s of [-1,1])ell(t,[.218,s*.172,.419],[.025,.052,.026],()=>coral,m,5,9,0,s*.65);
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4;
        ell(t,[.31*Math.cos(a),.31*Math.sin(a)+Math.sin((f.tt||0)*2+i)*.044,.15],[.035,.035,.029],()=>light,m,5,7);
        ell(t,[.182*Math.cos(a),.182*Math.sin(a),.82],[.036,.036,.029],()=>mix(light,coral,.44),m,5,7);
      }
    }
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
    const sp = spec(p.d.species); if (sp.aqua) { if (PP.AQUA) PP.AQUA.put(m, sp.aqua, u, v, z, yaw, height * 0.22, { lod: 1, wag: 0.15, phase: (p.t || 0) * 8 }); return; }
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
