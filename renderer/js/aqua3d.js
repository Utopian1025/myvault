// 水生动物的立体模型（0.38）：图鉴里每一种鱼按它自己的身形、颜色、花纹、鳍做成光滑的 3D 模型，
// 还有虾、螃蟹、田螺、河蚌、乌龟、青蛙、蝌蚪、桃花水母；以及钓上来的靴子、漂流瓶。
// 每种只算一次（模板），画的时候按位置、朝向、尾巴摆动现算，直接塞进当帧的网格。
// 坐标：x 朝前（头），y 朝左，z 朝上；鱼的模板身长 1。
(function () {
  const PP = (window.PP = window.PP || {});
  const hex = (h) => { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
  const C = (c) => (typeof c === 'string' ? hex(c) : c);
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const sm = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const hs = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
  const MAT = () => PP.g3.MAT;

  // 一个模板：一串三角形（每个顶点自己的法线和颜色）
  let distant=false;
  function T() { return { low:distant, p: [], n: [], c: [], m: [], tri(a, b, c, na, nb, nc, ca, cb, cc, mt) { this.p.push(a, b, c); this.n.push(na, nb, nc); this.c.push(ca, cb, cc); this.m.push(mt); } }; }
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nrm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  // 网格曲面：P[i][j]（i 沿身子，j 绕一圈），法线按相邻点算，颜色 Cf(i,j)
  function grid(t, P, Cf, mt, closeJ = true, flip = true) {
    const ni = P.length, nj = P[0].length, N = P.map((row, i) => row.map((q, j) => { const a = P[Math.min(ni - 1, i + 1)][j], b = P[Math.max(0, i - 1)][j], c = row[(j + 1) % nj], d = row[(j - 1 + nj) % nj]; let n = cross(sub(a, b), sub(c, d)); if(Math.hypot(...n)<1e-11)n=i===0?[0,0,1]:[0,0,-1]; if (flip) n = mul(n, -1); return nrm(n); }));
    for (let i = 0; i + 1 < ni; i++) for (let j = 0; j < (closeJ ? nj : nj - 1); j++) { const j2 = (j + 1) % nj, A = [i, j], B = [i + 1, j], Cc = [i + 1, j2], D = [i, j2]; const q = (k) => P[k[0]][k[1]], n = (k) => N[k[0]][k[1]], c = (k) => Cf(k[0], k[1]), m2 = typeof mt === 'function' ? mt(i, j) : mt;
      if (flip) { t.tri(q(A), q(Cc), q(B), n(A), n(Cc), n(B), c(A), c(Cc), c(B), m2); t.tri(q(A), q(D), q(Cc), n(A), n(D), n(Cc), c(A), c(D), c(Cc), m2); }
      else { t.tri(q(A), q(B), q(Cc), n(A), n(B), n(Cc), c(A), c(B), c(Cc), m2); t.tri(q(A), q(Cc), q(D), n(A), n(Cc), n(D), c(A), c(Cc), c(D), m2); } }
  }
  // 椭球（光滑），可以给一个上色函数 cf(local dir)
  function ell(t, c, r, cf, mt, la = 7, lo = 12, rot) {
    const P = []; for (let i = 0; i <= la; i++) { const ph = -Math.PI / 2 + (i / la) * Math.PI, row = []; for (let j = 0; j < lo; j++) { const th = (j / lo) * 6.2832; let d = [Math.cos(ph) * Math.cos(th), Math.cos(ph) * Math.sin(th), Math.sin(ph)]; let q = [d[0] * r[0], d[1] * r[1], d[2] * r[2]]; if (rot) q = rot(q); row.push([c[0] + q[0], c[1] + q[1], c[2] + q[2]]); } P.push(row); }
    const D = (i, j) => { const ph = -Math.PI / 2 + (i / la) * Math.PI, th = (j / lo) * 6.2832; return [Math.cos(ph) * Math.cos(th), Math.cos(ph) * Math.sin(th), Math.sin(ph)]; };
    grid(t, P, (i, j) => C(cf(D(i, j))), mt, true, true);
  }
  // 细管（触须、腿、胡子）：沿一串点
  function tube(t, pts, r0, r1, col, mt, n = 5) {
    sweep(t,pts.map((p,i)=>[...p,r0+(r1-r0)*i/(pts.length-1)]),()=>col,n,pts.length>2?2:1,mt);
  }
  // 三次样条沿中轴放样。把上一截面的横轴投影到新截面，避免转弯处法线突然翻转。
  function sweep(t,keys,color,sides=12,steps=3,mt=MAT().flat){
    if(t.low){steps=Math.max(1,Math.ceil(steps*.48));sides=Math.max(4,Math.ceil(sides*.6));}
    const curves=keys.map(([x,y,z,w,h=w])=>[x,y,z,w,h]),path=[];
    for(let i=0;i<curves.length-1;i++)for(let j=0;j<steps;j++){
      const s=j/steps,A=curves[Math.max(0,i-1)],B=curves[i],D=curves[i+1],E=curves[Math.min(i+2,curves.length-1)];
      path.push(B.map((b,k)=>b+.5*s*(D[k]-A[k]+s*(2*A[k]-5*b+4*D[k]-E[k]+s*(3*b-A[k]-3*D[k]+E[k])))));
    }
    path.push(curves.at(-1));
    let side;
    const rings=path.map((p,i)=>{
      const axis=nrm(sub(path[Math.min(i+1,path.length-1)],path[Math.max(0,i-1)]));
      if(!side)side=Math.abs(axis[1])<.9?[0,1,0]:[1,0,0];
      const up=nrm(cross(axis,side));side=cross(up,axis);
      return Array.from({length:sides},(_,j)=>{
        const a=j*2*Math.PI/sides,w=Math.max(.0002,p[3])*Math.cos(a),h=Math.max(.0002,p[4])*Math.sin(a);
        return side.map((v,k)=>p[k]+v*w+up[k]*h);
      });
    });
    grid(t,rings,(i,j)=>C(color(i/(path.length-1),j*Math.PI*2/sides,path[i])),mt);
  }
  // 一片薄膜（鳍）：边 A（贴着身子）到边 B（鳍的外沿），一条条鳍条深浅相间；两面都画
  function fin(t, A, B, col, mt, rays = true) {
    const n = A.length, c0 = C(col), cL = mix(c0, [1, 1, 1], 0.35), cD = mul(c0, 0.78);
    for (let i = 0; i + 1 < n; i++) { const a = A[i], b = A[i + 1], c = B[i + 1], d = B[i], nn = nrm(cross(sub(b, a), sub(d, a))), ca = c0, cb = c0, cc = rays && (i + 1) % 2 ? cD : cL, cd = rays && i % 2 ? cD : cL;
      t.tri(a, b, c, nn, nn, nn, ca, cb, cc, mt); t.tri(a, c, d, nn, nn, nn, ca, cc, cd, mt); const m2 = mul(nn, -1); t.tri(a, c, b, m2, m2, m2, ca, cc, cb, mt); t.tri(a, d, c, m2, m2, m2, ca, cd, cc, mt); }
  }
  // 眼睛：白眼圈、金色虹膜、黑瞳孔、一点高光
  function eye(t, c, r, out) {
    if(t.low){
      ell(t,c,[r,r,r],p=>p[0]*out[0]+p[1]*out[1]+p[2]*out[2]>.56?'#211a26':'#cfae75',MAT().flat,4,7);
      return;
    }
    const normal=nrm(out),right=nrm(cross([0,0,1],normal)),up=cross(normal,right);
    const point=(x,y,z)=>c.map((v,k)=>v+r*(right[k]*x+up[k]*y+normal[k]*z));
    const rings=[[.01,1.01],[.55,.84],[.61,.80],[.78,.625],[.84,.54],[1,0],[.7,-.64],[.01,-1]];
    const P=rings.map(([w,z])=>Array.from({length:10},(_,i)=>point(w*Math.cos(i*Math.PI/5),w*Math.sin(i*Math.PI/5),z)));
    grid(t,P,(i,j)=>C(i<2?'#151929':i<4?(j>=5?'#ffc674':'#865535'):i<5?'#352933':'#fff3d8'),MAT().flat,true,false);
    const q=point(-.22,.31,.92);
    ell(t,q,[r*.183,r*.183,r*.183],()=>'#fffdf8',MAT().glow,3,5);
  }

  // 礁鲨和鲸鲨共用流线形脊背，鲸鲨有较宽的头、星点与横向口裂。
  function sharkT(coat){
    const t=T(), whale=coat==='whale',pink=coat==='shiny',mt=MAT().flat;
    const top=C(pink?'#d96188':whale?'#365479':'#557999'),belly=C(pink?'#ffe2de':'#edf5ef');
    const jaw=whale?.20:.134;
    sweep(t,[[-.58,0,.006,0],[-.50,0,0,.038,.054],[-.32,0,.004,.077,.092],[-.08,0,.018,.136,.158],[.15,0,.018,.165,.174],[.32,0,.012,jaw,.137],[.46,0,.004,jaw*.83,.077],[.54,0,-.003,whale?.108:.038,.032],[.55,0,-.004,0]],
      (s,a)=>{const z=Math.sin(a),base=mix(belly,top,sm(-.4,.12,z));return whale&&z>.1&&hs(Math.round(32*s),Math.round(5*a))>.78?mix(base,belly,.85):base;},24,4);
    const plane=(A,B)=>fin(t,A,B,top,mt,false);
    // 具有厚度的翼型截面，转到侧后方也能读出背鳍和不等长的尾叶。
    function blade(profiles){
      const rings=profiles.map(([x,z,w,r])=>Array.from({length:12},(_,i)=>{
        const a=i*Math.PI/6;
        return [x+w*Math.cos(a),r*Math.sin(a),z];
      }));
      grid(t,rings,(i,j)=>i===rings.length-1?mul(top,.65):mix(top,belly,.11+.08*Math.cos(j*Math.PI/6)),mt);
    }
    blade([[-.04,.093,.16,.045],[-.071,.159,.143,.037],[-.091,.211,.093,.029],
      [-.123,.284,.064,.019],[-.158,.341,.046,.012],[-.208,.382,.003,.002]]);
    blade([[-.693,-.181,.003,.002],[-.633,-.138,.055,.009],[-.58,-.078,.063,.018],
      [-.545,-.032,.073,.024],[-.539,.014,.085,.03],[-.568,.064,.071,.02],
      [-.605,.13,.079,.016],[-.683,.209,.055,.012],[-.777,.253,.002,.001]]);
    for(const d of [-1,1]){
      plane([[.25,.07*d,-.033],[.12,.09*d,-.062],[-.07,.086*d,-.046]],[[.043,.31*d,-.089],[-.19,.451*d,-.114],[-.11,.232*d,-.081]]);
      plane([[-.23,.04*d,-.04],[-.32,.035*d,-.05]],[[-.33,.13*d,-.09],[-.39,.076*d,-.075]]);
      eye(t,[.368,jaw*.92*d,.042],.035,[.3,d,.17]);
      for(let i=0;i<4;i++){
        const x=.12+i*.029,w=.166+(jaw-.164)*i*.143;
        tube(t,[[x,d*(w-.006),.065],[x-.014,d*(w+.002),.01],[x-.006,d*(w-.014),-.052]],.005,.003,'#2d4858',mt,5);
      }
    }
    const w=whale?.14:.092;
    tube(t,[[.444,-w,-.052],[.494,-w*.63,-.049],[.526,0,-.041],[.494,w*.63,-.049],[.444,w,-.052]],.006,.006,'#553941',mt);
    return t;
  }
  function gardenT(coat){
    const t=T(),orange=coat==='orange',shine=coat==='shiny';
    sweep(t,[[0,0,0,.076],[.02,0,.16,.068],[-.05,0,.38,.06],[-.104,0,.62,.064],[-.048,0,.81,.071],[.081,0,.942,.084],[.171,0,.97,.085],[.25,0,.973,.052],[.268,0,.966,0]],
      (s,a)=>orange?(Math.sin(36*s)>.03||s>.8?'#f19048':'#fff3d8'):s<.76&&hs(Math.round(s*32),Math.floor(a*3))>.78?'#303246':shine?'#93dbe8':'#f4e9c9',18,5);
    for(const d of [-1,1])eye(t,[.177,d*.073,.994],.031,[.28,d,.24]);
    tube(t,[[.228,-.052,.95],[.251,0,.941],[.228,.052,.95]],.005,.005,'#583b38',MAT().flat);
    return t;
  }

  /* ---------- 鱼 ---------- */
  const SHAPE = { n: { H: 0.2, W: 0.085, tail: 'fork', dors: 0.9 }, r: { H: 0.3, W: 0.1, tail: 'round', dors: 1.0 }, l: { H: 0.135, W: 0.07, tail: 'fork', dors: 0.8 }, e: { H: 0.06, W: 0.052, tail: 'eel', dors: 0.5 }, p: { H: 0.3, W: 0.27, tail: 'round', dors: 0.4 } };
  const EXTRA = { carp: { barbel: 2, bl: 0.12 }, goldcarp: { barbel: 2, bl: 0.12 }, koi: { barbel: 2, bl: 0.1 }, catfish: { barbel: 4, bl: 0.45, wide: 1.5 }, loach: { barbel: 6, bl: 0.12 }, yellowcat: { barbel: 4, bl: 0.2, wide: 1.25 }, goldfish: { fancy: 1 }, mandarin: { spiny: 1 }, puffer: { spines: 1 } };
  // Sections from caudal peduncle to snout at equal stations. Last four values
  // control forward arch, width, extent of dorsal fin, and depth of tail fork.
  const sections = {
    carp:      [[.038,.084,.143,.192,.211,.185,.11],.041,.109,[.19,.68],.39],
    goldcarp:  [[.041,.078,.118,.162,.198,.161,.096],.055,.104,[.24,.76],.59],
    koi:       [[.036,.071,.113,.148,.169,.16,.117],.012,.122,[.31,.64],.51],
    crucian:   [[.047,.082,.176,.222,.241,.201,.121],.026,.084,[.26,.7],.31],
    grass:     [[.057,.082,.116,.135,.143,.141,.097],.004,.098,[.35,.56],.44],
    mandarin:  [[.054,.089,.164,.209,.226,.206,.169],.044,.119,[.13,.8],.04],
    catfish:   [[.036,.079,.119,.125,.12,.113,.092],-.012,.119,[.55,.69],.19],
    yellowcat: [[.036,.066,.098,.125,.147,.14,.107],.019,.123,[.48,.67],.42],
    trout:     [[.055,.091,.127,.148,.155,.137,.09],.009,.083,[.34,.57],.14],
    minnow:    [[.032,.053,.078,.092,.103,.095,.061],.008,.055,[.34,.54],.64],
    medaka:    [[.058,.077,.106,.123,.138,.106,.068],.005,.067,[.12,.29],.02],
    glowfish:  [[.028,.055,.112,.175,.194,.159,.095],-.014,.086,[.18,.43],.69],
    icefish:   [[.029,.046,.064,.076,.087,.089,.062],.004,.047,[.23,.39],.26],
    goldfish:  [[.061,.097,.218,.314,.338,.294,.19],.023,.218,[.24,.71],.39],
    bitterling:[[.05,.089,.197,.258,.26,.188,.103],.019,.071,[.28,.64],.35],
    sakura:    [[.03,.062,.141,.201,.219,.184,.124],.005,.088,[.36,.69],.61],
    reef:      [[.05,.09,.202,.266,.285,.242,.137],.033,.089,[.16,.81],.08]
  };
  function fishT(id, look, lod = 1) {
    const [body, belly, finC, pat, shape] = look, S0 = SHAPE[shape] || SHAPE.n, X = EXTRA[id] || {}, t = T(), M = MAT(), NX = lod ? 30 : 12, NA = lod ? 16 : 8;
    const cB = C(body), cY = C(belly), cF = C(finC);
    const line=sections[id];
    const prof=s=>{
      if(line){
        const a=line[0], p=s*7, i=Math.min(6,Math.floor(p)), f=p-i;
        const h0=a[i], h1=a[i+1]??.002;
        const d0=(h1-a[Math.max(0,i-1)])*.5, d1=((a[i+2]??-.025)-h0)*.5;
        return (h0+(h1-h0)*f*f*(3-2*f)+f*(1-f)*(d0*(1-f)-d1*f))/S0.H;
      }
      // 最厚处靠前，尾柄收束，再逐渐扩展到尾鳍根部。
      if(shape==='e')return (.19+.81*sm(0,.31,s))*(1-.97*sm(.92,1,s));
      const peak=shape==='r'?.56:shape==='p'?.62:shape==='l'?.66:.6;
      const f=s<peak?s/peak:(1-s)/(1-peak);
      const radius=Math.pow(Math.max(0,f*(2-f)),shape==='p'?.55:s<peak?1.35:.72);
      return s<peak?.14+.86*radius:Math.max(.015,radius);
    };
    const zc = (s) => (line?line[1]:S0.H*.08)*Math.sin(Math.PI*s)+(id==="medaka"?.05:0)*sm(.75,1,s), hh = (s) => S0.H * prof(s), ww = (s) => (line?line[2]*Math.pow(prof(s)*S0.H/Math.max(...line[0]),.85):S0.W*prof(s)) * (X.wide && s > 0.7 ? 1 + (X.wide - 1) * (s - 0.7) / 0.3 : 1);
    const colAt = (s, th) => { const tz = Math.sin(th); let c = mix(cY, cB, sm(-0.4, 0.2, tz)); if (tz > 0.65) c = mul(c, 0.86);
      if (pat === 'stripe' && Math.abs(tz) < 0.2 && s > 0.25 && s < 0.85) c = mix(c, cF, 0.85);
      if (pat === 'band' && Math.sin(s * 24) > 0.45 && tz > -0.35) c = mix(c, cF, 0.7);
      if (pat === 'dot' && hs(Math.floor(s * 26), Math.floor(th * 5)) > 0.78 && tz > -0.3) c = mix(c, cF, 0.8);
      if (pat === 'spot' && Math.sin(s * 17 + th * 3) * Math.sin(s * 9 - th * 5 + 1) > 0.3) c = mix(c, cF, 0.75);
      if (pat === 'koi') { if (Math.sin(s * 7 + 1) * Math.cos(th * 2 + s * 3) > 0.15 && tz > -0.5) c = cF; if (hs(Math.floor(s * 14), Math.floor(th * 3)) > 0.9 && tz > 0.2) c = [0.12, 0.1, 0.12]; }
      if (pat === 'rainbow') { if (Math.abs(tz - 0.05) < 0.22 && s > 0.15) c = mix(c, C('#e07a8a'), 0.7); if (tz > 0.3 && hs(Math.floor(s * 30), Math.floor(th * 6)) > 0.8) c = mul(c, 0.55); }
      if (pat === 'glow' && hs(Math.floor(s * 18), Math.floor(th * 4)) > 0.75 && Math.abs(tz) < 0.6) c = mix(c, [0.85, 1, 0.95], 0.8);
      if (pat === 'clear') { c = mix(c, [1, 1, 1], 0.25); if (Math.abs(tz - 0.1) < 0.12 && s > 0.1 && s < 0.85) c = mix(c, C('#7a98a8'), 0.6); }
      if (pat === 'petal' && Math.sin(s * 30 + th * 2) > 0.7 && tz > -0.2) c = mix(c, [1, 0.94, 0.96], 0.8);
      if (pat === 'scale' || pat === '' || pat === 'koi') c = mul(c, 0.975 + 0.035 * (((Math.floor(s * 44) + Math.floor((th + (Math.floor(s * 44) % 2) * 0.2) * 7)) % 2)));
      if (s > 0.74 && s < 0.78 && tz > -0.6) c = mul(c, 0.82); // 鳃盖的一道弧
      if (Math.abs(tz) < 0.04 && s > 0.2 && s < 0.74) c = mul(c, 0.85); // 侧线
      if (s > 0.97) c = mul(c, 0.7); // 嘴
      return c; };
    const P = []; for (let i = 0; i <= NX; i++) { const s = i / NX, x = -0.5 + s, h = hh(s) * (s > 0.985 ? 0.3 : 1), w = ww(s) * (s > 0.985 ? 0.3 : 1), z0 = zc(s), row = []; for (let j = 0; j < NA; j++) { const th = (j / NA) * 6.2832, sn = Math.sin(th); row.push([x, Math.cos(th) * w, z0 + sn * h * (sn < 0 ? 1.06 : 1)]); } P.push(row); }
    grid(t, P, (i, j) => colAt(i / NX, (j / NA) * 6.2832), pat === 'glow' ? (i, j) => (hs(Math.floor((i / NX) * 18), Math.floor((j / NA) * 6.2832 * 4 / 6.2832 * 1.25)) > 0.82 ? M.glow : M.flat) : M.flat);
    // 鳍
    const top = (s) => [-0.5 + s, 0, zc(s) + hh(s)], bot = (s) => [-0.5 + s, 0, zc(s) - hh(s) * 1.06], NF = lod ? 12 : 5, fm = M.flat;
    const finCol = pat === 'koi' ? mix(cF, [1, 1, 1], 0.4) : shape === 'r' && id === 'goldfish' ? cF : cF;
    if (shape === 'e') { const A = [], B = []; for (let k = 0; k <= 14; k++) { const s = 0.04 + k * 0.62 / 14; A.push(top(s)); const b = top(s); B.push([b[0], 0, b[2] + S0.H * 0.9 * Math.sin(Math.PI * k / 14) + 0.01]); } fin(t, A, B, finCol, fm, false); const A2 = [], B2 = []; for (let k = 0; k <= 10; k++) { const s = 0.02 + k * 0.4 / 10; A2.push(bot(s)); const b = bot(s); B2.push([b[0], 0, b[2] - S0.H * 0.7 * Math.sin(Math.PI * k / 10) - 0.01]); } fin(t, A2, B2, finCol, fm, false); }
    else { // 背鳍
      const [d0,d1]=line?line[3]:[.18,.39], dh=S0.H*S0.dors*(X.spiny?.91:.63); const A = [], B = []; for (let k = 0; k <= NF; k++) { const f = k / NF, s = d1 - (d1 - d0) * f, b = top(s), hgt = dh * (X.spiny ? (0.6 + 0.4 * Math.abs(Math.sin(f * 9))) : (1 - f * 0.55)) * (f < 0.1 ? f * 10 : 1); const arc=Math.pow(Math.sin(f*Math.PI),.65); A.push([b[0],0,b[2]*.95]); B.push([b[0]-dh*.63*arc,0,b[2]+hgt*arc]); } fin(t, A, B, finCol, fm);
      if(id==='trout'||id==='yellowcat'||id==='catfish'){
        const a=top(.13), b=top(.18), c=top(.235);
        fin(t,[a,b,c],[[a[0]-.023,0,a[2]+.01],[b[0]-.046,0,b[2]+.045],[c[0]-.015,0,c[2]+.008]],mul(cB,.86),fm,false);
      }
      // 臀鳍
      const A2 = [], B2 = []; for (let k = 0; k <= 4; k++) { const s = 0.3 - k * 0.1 / 4, b = bot(s); A2.push(b); B2.push([b[0] - 0.06, 0, b[2] - S0.H * 0.45 * Math.sin(Math.PI * (k + 0.5) / 5)]); } fin(t, A2, B2, finCol, fm);
      // 尾鳍
      const tb = -0.5, th0 = hh(0) * .8, L = shape === 'p' ? 0.16 : X.fancy ? 0.55 : 0.3, A3 = [], B3 = [], NT = lod ? 16 : 6;
      for(let k=0;k<=NT;k++){
        const u=2*k/NT-1, a=Math.abs(u), fork=line?line[4]:.08;
        const curve=1-fork+fork*Math.pow(a,.72)-.24*Math.pow(a,9);
        const fan=X.fancy?1.28:id==='koi'?1.21:id==='medaka'?.59:1;
        A3.push([tb+.02,0,zc(0)+u*th0]);
        B3.push([tb-L*curve*fan,(X.fancy?.12:.013)*Math.cos(2*u),zc(0)+u*L*(X.fancy?.61:.79)*(1-.07*a*a)]);
      }
      fin(t,A3,B3,finCol,fm);
      if(X.fancy)fin(t,A3,B3.map(([x,y,z])=>[x+.04,-y-.09,z*.96]),finCol,fm);
      // 胸鳍、腹鳍（成对）
      for(const sd of [-1,1]){
        const A=[],B=[], steps=lod?6:2, span=X.fancy?.24:id==='koi'?.21:.145;
        for(let j=0;j<=steps;j++){
          const u=j/steps, s=.69+u*.043, angle=-.53+.68*u, arc=Math.sin(Math.PI*u);
          const y=sd*ww(s)*Math.cos(angle), z=zc(s)+hh(s)*Math.sin(angle);
          A.push([s-.5,y*.94,z]);
          B.push([s-.5-span*(.61+arc*.42),y+sd*(.047+.058*arc),z-span*(.57-.33*u)]);
        }
        fin(t,A,B,finCol,fm);
        const s2 = 0.48, b2 = [-0.5 + s2, sd * ww(s2) * 0.42, zc(s2) - hh(s2) * 0.75]; fin(t, [b2, [b2[0] - 0.04, b2[1], b2[2]]], [[b2[0] - 0.1, b2[1] + sd * 0.05, b2[2] - 0.08], [b2[0] - 0.13, b2[1] + sd * 0.04, b2[2] - 0.05]], finCol, fm); } }
    // 眼睛
    for (const sd of [-1, 1]) { const s = shape === 'e' ? 0.93 : 0.86, r = Math.max(0.018, hh(s) * (shape === 'p' ? 0.22 : 0.3)); eye(t, [-0.5 + s, sd * ww(s) * 0.82, zc(s) + hh(s) * 0.25], r, [0.2, sd, 0.15]); }
    if(lod){
      const cheek=mul(cB,.55);
      for(const d of [-1,1]){
        const line=[];
        for(let i=0;i<=6;i++){
          const a=(i-3)*.279,s=.748+.044*(1-Math.cos(a*2));
          line.push([s-.5,d*ww(s)*Math.cos(a)*1.01,zc(s)+hh(s)*Math.sin(a)]);
        }
        tube(t,line,.004,.002,cheek,M.flat,4);
      }
      const lip=ww(.962);
      tube(t,[[.462,-lip*.9,zc(.962)-.004],[.49,0,zc(.99)-.008],[.462,lip*.9,zc(.962)-.004]],.005,.005,cheek,M.flat,5);
    }
    // 胡须
    if (X.barbel) for (let k = 0; k < X.barbel; k++) { const sd = k % 2 ? 1 : -1, row = Math.floor(k / 2), base = [0.49, sd * ww(0.99) * 0.6, zc(1) - hh(0.97) * (0.3 + row * 0.25)], L = X.bl * (row === 0 ? 1 : 0.6), pts = []; for (let i = 0; i <= 4; i++) { const f = i / 4; pts.push([base[0] + f * L * 0.3, base[1] + sd * f * L * 0.9, base[2] - f * L * 0.35 + Math.sin(f * 3) * 0.01]); } tube(t, pts, 0.008, 0.003, mul(cB, 0.8), M.flat, 4); }
    if (X.spines) for (let k = 0; k < 18; k++) { const s = 0.2 + hs(k, 1) * 0.65, th = hs(k, 2) * 6.28, b = [-0.5 + s, Math.cos(th) * ww(s), zc(s) + Math.sin(th) * hh(s)], o = nrm([0, Math.cos(th), Math.sin(th)]); tube(t, [b, [b[0], b[1] + o[1] * 0.05, b[2] + o[2] * 0.05]], 0.012, 0.002, cF, M.flat, 4); }
    return t;
  }
  /* ---------- 虾（小龙虾、小河虾） ---------- */
  function shrimpT(look, clawed = true) {
    const [body, belly, finC] = look, t = T(), M = MAT(), cB = C(body), cY = C(belly), cF = C(finC);
    const shell = (d) => mix(cY, cB, sm(-0.5, 0.3, d[2]));
    sweep(t,[[-.463,0,-.062,.01],[-.361,0,-.021,.043],[-.201,0,.022,.064],[-.03,0,.047,.08],[.126,0,.053,.096],[.295,0,.041,.085],[.392,0,.057,.017]],
      (s,a)=>mul(shell([0,0,Math.sin(a)]),s<.56&&Math.sin(67*s)>.4?.74:1),12,6);
    for(const d of [-1,0,1]){
      const b=[-.39,d*.019,-.046],tip=[-.615+.033*Math.abs(d),d*.088,-.09];
      sweep(t,[[...b,.025,.013],[-.527,d*.055,-.073,.046,.016],[...tip,0]],()=>cF,7,3);
    }
    for (const sd of [-1, 1]) { eye(t, [0.36, sd * 0.04, 0.07], 0.018, [1, sd, 0.3]); tube(t, [[0.37, sd * 0.03, 0.05], [0.55, sd * 0.12, 0.12], [0.8, sd * 0.25, 0.08], [1.05, sd * 0.32, -0.02]], 0.008, 0.003, cF, M.flat, 4); // 触角
      for (let k = 0; k < 4; k++) tube(t, [[0.15 - k * 0.06, sd * 0.06, -0.03], [0.13 - k * 0.06, sd * 0.13, -0.08], [0.1 - k * 0.06, sd * 0.16, -0.15]], 0.01, 0.006, cF, M.flat, 4); // 腿
      if (clawed) { tube(t, [[0.3, sd * 0.06, -0.02], [0.4, sd * 0.14, 0], [0.5, sd * 0.14, 0.02]], 0.018, 0.016, cB, M.flat, 5); ell(t, [0.6, sd * 0.15, 0.02], [0.11, 0.045, 0.035], (d) => (d[2] > 0 ? cB : cY), M.flat, 5, 9); ell(t, [0.66, sd * 0.11, 0.01], [0.08, 0.02, 0.02], () => mul(cB, 0.85), M.flat, 4, 7); } }
    return t;
  }
  /* ---------- 螃蟹（中华绒螯蟹：钳子上一团褐色的绒毛） ---------- */
  function crabT(coat){
    const t=T(),mt=MAT().flat,col=C(({blue:'#4e94c3',hermit:'#d97a4d',red:'#e86345',shiny:'#ffbd5c'})[coat]||'#a15e39'),dark=mul(col,.68);
    sweep(t,[[-.23,0,.086,0],[-.19,0,.097,.171,.06],[-.075,0,.122,.269,.106],[.073,0,.132,.278,.11],[.174,0,.124,.201,.084],[.221,0,.105,0]],
      (s,a)=>Math.sin(a)<-.33?'#f7c58e':mix(col,dark,.25+.21*Math.cos(a*6+s*8)),18,3);
    if(coat==='hermit'){
      const spiral=Array.from({length:36},(_,j)=>{
        const a=j*.39,r=.216*(1-j/39);
        return [-.16+Math.cos(a)*r,-.07+.004*j,.26+Math.sin(a)*r,.128*(1-j/40)];
      });
      sweep(t,spiral,(s)=>Math.sin(63*s)>.53?'#c38158':'#ffe4b7',10,1);
    }
    for(const d of [-1,1]){
      tube(t,[[.153,.089*d,.15],[.195,.096*d,.219],[.195,.096*d,.248]],.031,.024,col,mt);
      eye(t,[.194,d*.096,.259],.046,[1,d*.26,.24]);
      for(let i=0;i<4;i++){
        const x=.104-i*.086,y=.175*d;
        sweep(t,[[x,y,.102,.029],[x,.296*d,.113,.032],[x+.03-i*.04,.387*d,.137,.027],[x+.074-i*.065,.451*d,.066,.018],[x+.091-i*.077,.471*d,.002,.004]],s=>s>.77?dark:col,7,2);
      }
      sweep(t,[[.094,.155*d,.094,.046],[.246,.292*d,.128,.039],[.327,.26*d,.177,.066],[.393,.222*d,.218,.097,.105],[.47,.171*d,.226,.055,.06],[.511,.127*d,.21,.006]],
        (s,a)=>s>.91?'#ffe3b8':Math.sin(a)<-.4?dark:col,12,3);
      sweep(t,[[.374,.226*d,.255,.055],[.428,.202*d,.331,.046],[.49,.153*d,.328,.032],[.526,.132*d,.287,0]],s=>s>.78?'#ffe3b8':col,9,3);
    }
    return t;
  }
  /* ---------- 田螺：一圈圈往上盘的壳 + 伸出来的肉足、两根触角 ---------- */
  function snailT() {
    const t = T(), M = MAT(), P = [], NS = 64, NA = 14, a0 = C('#6a6a4a'), a1 = C('#8a8a62'), a2 = C('#4a4a36');
    for (let i = 0; i <= NS; i++) { const f = i / NS, ang = f * 3.2 * 6.2832, R = 0.04 + 0.22 * Math.pow(1 - f, 1.2), r = 0.03 + 0.16 * Math.pow(1 - f, 1.25), c = [Math.cos(ang) * R * 0.55, Math.sin(ang) * R * 0.55, 0.06 + f * 0.45], row = []; for (let j = 0; j < NA; j++) { const th = (j / NA) * 6.2832, d = [Math.cos(ang) * Math.cos(th), Math.sin(ang) * Math.cos(th), Math.sin(th)]; row.push([c[0] + d[0] * r, c[1] + d[1] * r, c[2] + d[2] * r * 0.9]); } P.push(row); }
    grid(t,P,(i,j)=>j===3||j===7?a2:mix(a0,a1,.46+.25*Math.sin(i*.73+j*.45)),M.flat,true,false);
    ell(t, [0.12, 0, 0.02], [0.2, 0.08, 0.04], () => '#9a8a6a', M.flat, 5, 10); for (const sd of [-1, 1]) tube(t, [[0.26, sd * 0.03, 0.04], [0.33, sd * 0.06, 0.1], [0.36, sd * 0.07, 0.14]], 0.01, 0.005, '#8a7a5a', M.flat, 4);
    return t;
  }
  /* ---------- 河蚌：两片带生长纹的壳，张开一条缝 ---------- */
  function musselT() {
    const t = T(), M = MAT(); for (const sd of [-1, 1]) ell(t, [0, sd * 0.02, 0.05], [0.28, 0.06, 0.13], (d) => { const r=Math.hypot(d[0]+.41,d[2]-.2);
      return mix(C('#253343'),C('#639181'),.38+.25*Math.sin(r*40)+.16*d[2]);
    },M.flat,12,24,q=>[q[0],q[1]+sd*.02,q[2]*(1+q[0]*1.15)+q[0]*.13]);
    ell(t, [0.02, 0, 0.06], [0.24, 0.025, 0.08], () => '#e8d8c8', M.flat, 4, 8); return t;
  }
  /* ---------- 乌龟（草龟）：拱起来的背甲一块块的盾片，脑袋、四条腿、小尾巴 ---------- */
  function turtleT(coat){
    const t=T(),mt=MAT().flat,hawks=coat==='hawks',shiny=coat==='shiny';
    const skin=C(hawks?'#cd9252':shiny?'#75b7c4':'#6aab83'),dark=mul(skin,.58),cream=C('#ffdfa3');
    // 外缘外翻、背甲隆起，内外两层盾片。
    const bands=[[.001,-.014],[.75,.016],[1,.067],[1.02,.091],[.94,.116],[.82,.163],[.68,.214],[.51,.253],[.46,.259],[.32,.278],[.001,.299]];
    const carapace=bands.map(([r,z])=>Array.from({length:40},(_,j)=>{
      const a=j*Math.PI/20,scale=1+.085*Math.cos(a),edge=(j%4===0?.985:1);
      return [Math.cos(a)*.431*r*edge,Math.sin(a)*.323*r*scale*edge,z];
    }));
    grid(t,carapace,(i,j)=>{
      if(i<4)return i===3?cream:mul(cream,.82);
      const seam=i===4||i===8||(i<8?j%4===0:j%8===0);
      return seam?mul(dark,.76):mix(dark,skin,.48+.38*Math.sin(Math.floor(j/4)*3+i*.4));
    },mt);
    sweep(t,[[.24,0,.075,.108,.064],[.382,0,.113,.084,.076],[.482,0,.148,.095,.089],[.57,0,.165,.125,.105],[.651,0,.16,.094,.076],[.702,0,.141,.001]],
      (s,a)=>Math.sin(a)<-.28?cream:s>.49&&Math.sin(35*s+Math.cos(a)*5)>.68?dark:skin,16,3);
    for(const d of [-1,1]){
      eye(t,[.618,d*.094,.192],.034,[.5,d,.22]);
      sweep(t,[[.217,.145*d,.074,.078,.045],[.225,.305*d,.068,.102,.046],[.167,.42*d,.042,.091,.03],[.031,.529*d,.025,.057,.023],[-.073,.557*d,.022,.001]],
        (s,a)=>Math.sin(a)<-.5?cream:Math.sin(s*29)>0?skin:mix(skin,dark,.44),10,3);
      sweep(t,[[-.159,.117*d,.055,.08,.046],[-.25,.25*d,.049,.09,.033],[-.365,.333*d,.035,.065,.029],[-.451,.315*d,.023,.001]],()=>skin,10,3);
    }
    tube(t,[[.651,-.066,.122],[.689,0,.112],[.651,.066,.122]],.005,.005,'#503e37',mt);
    tube(t,[[-.32,0,.071],[-.5,0,.031],[-.56,0,.023]],.035,.002,skin,mt);
    return t;
  }
  function frogT(coat){
    const t=T(),mt=MAT().flat;
    const g=C(({tree:'#60c993',dart:'#469ace',shiny:'#fac65e'})[coat]||'#82b64c'),shade=mul(g,.51),belly=C('#fff2bf');
    sweep(t,[[-.26,0,.088,0],[-.179,0,.118,.131,.105],[-.04,0,.14,.17,.133],[.084,0,.134,.165,.129],[.194,0,.155,.18,.119],[.307,0,.143,.122,.081],[.357,0,.14,.001]],
      (s,a)=>Math.sin(a)<-.24?belly:Math.cos(a*5+s*6)>.69&&s<.65?shade:g,20,4);
    for(const d of [-1,1]){
      ell(t,[.208,d*.111,.241],[.083,.078,.076],()=>g,mt,7,12);
      eye(t,[.248,d*.137,.261],.053,[.89,d*.75,.16]);
      sweep(t,[[.08,.082*d,.154,.056],[.076,.18*d,.105,.046],[.148,.217*d,.044,.032],[.206,.213*d,.017,.02]],()=>g,9,3);
      for(let i=-1;i<=1;i++)tube(t,[[.19,.215*d,.022],[.229,(.216+i*.025)*d,.016],[.261,(.217+i*.049)*d,.013]],.013,.008,g,mt,5);
      sweep(t,[[-.176,.079*d,.113,.067],[-.116,.173*d,.112,.085],[-.063,.236*d,.111,.069],[-.126,.276*d,.068,.046],[-.26,.231*d,.031,.031],[-.355,.232*d,.023,.015]],
        (s,a)=>Math.sin(a)<-.7?mix(g,belly,.48):s>.58?mix(g,shade,.3):g,10,3);
      const toes=[-.08,-.04,0,.04,.08].map((s,i)=>[-.43+.018*(i%2),(.237+s)*d,.011]);
      fin(t,toes.map((_,i)=>[-.32,(.213+i*.011)*d,.028]),toes,g,mt,false);
    }
    tube(t,[[.277,-.142,.148],[.336,-.076,.126],[.352,0,.116],[.336,.076,.126],[.277,.142,.148]],.004,.004,'#4c4733',mt);
    return t;
  }
  function tadpoleT(){
    const t=T(),m=MAT().flat;
    sweep(t,[[-.37,0,-.026,0],[-.17,0,.018,.012,.036],[-.053,0,.007,.034,.043],[.076,0,.008,.097,.084],[.16,0,.01,.07,.054],[.201,0,0,0]],
      (s,a)=>Math.sin(a)<-.2?'#ab9669':'#3e3742',10,3);
    for(const d of [-1,1])eye(t,[.136,d*.067,.04],.022,[.5,d,.4]);
    return t;
  }
  function jellyT(){
    const t=T(),M=MAT(),bell=[];
    for(let i=0;i<=10;i++){
      const s=i/10;
      bell.push(Array.from({length:32},(_,j)=>{
        const a=j*Math.PI/16,r=.22*Math.sin(s*1.72)*(.99+.04*Math.cos(a*8)*s);
        return [r*Math.cos(a),r*Math.sin(a),.155*Math.cos(s*1.76)+s**5*.021*Math.cos(8*a)];
      }));
    }
    grid(t,bell,(i,j)=>i===10?C('#fbc7db'):mix(C('#78cad9'),C('#f9bedc'),.42+.4*Math.cos(j*Math.PI/4)),M.flat,true,false);
    const rim=bell.at(-1);
    for(let j=0;j<32;j++){
      const a=rim[j],b=rim[(j+1)%32],c=[0,0,.012],n=[0,0,-1],coral=C('#efadc3');
      t.tri(a,c,b,n,n,n,coral,C('#c6e4e8'),coral,M.flat);
    }
    for(let k=0;k<16;k++){
      const a=k*Math.PI/8,pts=[rim[k*2]];
      for(let j=1;j<6;j++){
        const r=.211+.022*Math.sin(j*1.5);
        pts.push([r*Math.cos(a+j*.07),r*Math.sin(a+j*.07),-.016-j*(k%2?.045:.07)]);
      }
      sweep(t,pts.map((q,j)=>[...q,.008-.00135*j]),()=>k%2?'#fab1d2':'#90cedf',4,1,M.glow);
    }
    return t;
  }
  function duckT(male){
    const t=T(),mt=MAT().flat;
    sweep(t,[[-.404,0,.206,.001],[-.301,0,.151,.084,.059],[-.14,0,.125,.172,.128],[.065,0,.121,.185,.149],[.176,0,.137,.152,.127],[.241,0,.191,.094,.072],[.238,0,.286,.069],[.256,0,.362,.107,.105],[.325,0,.397,.076,.088],[.372,0,.387,0]],
      (s,a)=>s>.69?(male?'#196457':Math.abs(Math.sin(a))<.2?'#65412f':'#b2895a'):s>.64&&male?'#f5efda':s>.43?'#87452d':Math.sin(a)<-.5?'#e6dbc5':male?'#a09d95':'#9e774c',14,3);
    sweep(t,[[.303,0,.364,.04,.024],[.388,0,.351,.047,.019],[.444,0,.346,.043,.015],[.466,0,.341,0]],s=>s>.86?'#664535':'#e9ae41',10,2);
    for(const d of [-1,1]){
      eye(t,[.306,d*.084,.418],.022,[.4,d,.25]);
      sweep(t,[[-.33,.071*d,.17,0],[-.227,.14*d,.172,.037,.046],[-.074,.155*d,.17,.048,.076],[.11,.133*d,.179,.032,.045],[.144,.109*d,.175,0]],
        (s,a)=>s<.42?Math.sin(a)>.43?'#f4ecdf':'#444e85':Math.sin(a)>.38?'#b7ae96':'#786758',10,3);
    }
    return t;
  }
  /* ---------- 靴子、漂流瓶 ---------- */
  function bootT() { const t = T(), M = MAT(); ell(t, [-0.15, 0, 0.25], [0.14, 0.12, 0.3], () => '#6a4a34', M.flat, 6, 10); ell(t, [0.08, 0, 0.06], [0.28, 0.12, 0.08], (d) => (d[2] < -0.5 ? '#3a2a20' : '#6a4a34'), M.flat, 5, 10); tube(t, [[-0.15, 0, 0.55], [-0.15, 0, 0.56]], 0.14, 0.14, '#5a3a28', M.flat, 10); return t; }
  function bottleT() { const t = T(), M = MAT(); ell(t, [0, 0, 0], [0.32, 0.12, 0.12], (d) => (d[2] > 0.6 ? '#e8fff8' : '#9ad4c8'), M.flat, 6, 12); tube(t, [[0.3, 0, 0], [0.48, 0, 0]], 0.06, 0.05, '#9ad4c8', M.flat, 8); tube(t, [[0.48, 0, 0], [0.55, 0, 0]], 0.055, 0.055, '#a8784a', M.flat, 8); ell(t, [0, 0, 0], [0.18, 0.06, 0.06], () => '#f4ead8', M.flat, 4, 8); return t; }

  const cache = {};
  function tpl(id, lod = 1, coat='') {
    const k = id + ':' + lod + ':' + coat; if (cache[k]) return cache[k];
    const F = PP.FISHDEX && PP.FISHDEX.BY && PP.FISHDEX.BY[id]; let t;
    distant=!lod;
    try{
    if(id==='shark')t=sharkT(coat);
    else if(id==='gardeneel')t=gardenT(coat);
    else if(id==='reef')t=fishT(id,['#267491','#ffe4ad','#ff924e','band','n'],lod);
    else if (id === 'crab') t = crabT(coat); else if (id === 'snail') t = snailT(); else if (id === 'mussel') t = musselT(); else if (id === 'turtle') t = turtleT(coat); else if (id === 'frog') t = frogT(coat); else if (id === 'tadpole') t = tadpoleT(); else if (id === 'jelly') t = jellyT(); else if (id === 'duckM') t = duckT(true); else if (id === 'duckF') t = duckT(false); else if (id === 'shrimp') t = shrimpT(['#c8d0c0', '#e8ece0', '#a8b4a8'], false);
    else if (F) { const sh = F.look[4]; t = sh === 'c' ? shrimpT(F.look, true) : sh === 'b' ? bootT() : sh === 'o' ? bottleT() : fishT(id, F.look, lod); }
    else t = fishT(id, ['#9aa8a0', '#d8dccc', '#7a8a84', '', 'n'], lod);
    }finally{distant=false;}
    // 保留原始几何用于碰撞和图鉴；相同曲面顶点在一帧中只变换一次。
    const used=new Map(),src=[],index=new Uint32Array(t.p.length);
    for(let i=0;i<t.p.length;i++){
      const prev=used.get(t.n[i]);
      if(prev!=null && t.p[prev]===t.p[i])index[i]=prev*3;
      else{used.set(t.n[i],i);src.push(i*3);index[i]=i*3;}
    }
    const n = t.p.length, P = new Float32Array(n * 3), N = new Float32Array(n * 3), Cc = new Float32Array(n * 3), Mt = new Uint8Array(n / 3); let x0 = 1e9, x1 = -1e9;
    for (let i = 0; i < n; i++) { P.set(t.p[i], i * 3); N.set(t.n[i], i * 3); Cc.set(t.c[i], i * 3); x0 = Math.min(x0, t.p[i][0]); x1 = Math.max(x1, t.p[i][0]); } for (let i = 0; i < n / 3; i++) Mt[i] = t.m[i];
    return (cache[k] = { P, N, C: Cc, M: Mt, n, x0, x1, src:Uint32Array.from(src),index });
  }
  /* 把一个模板放进网格：位置 (u,v,z)、朝向 yaw（俯仰 pitch、横滚 roll）、大小 s；wag 是尾巴摆（鱼身从头到尾一条 S 形的波），
     tint 是整体染色（水下深处更蓝、夜里更暗由着色器管，这里只给「看不清的影子」用） */
  const ZK = 2.83 / 1.155; // 场景坐标里竖直 1 格 = 水平 0.41 格那么长
  let positions=new Float32Array(0), normals=new Float32Array(0);
  function put(m, id, u, v, z, yaw, s, o = {}) {
    const T0 = tpl(id, o.lod == null ? 1 : o.lod,o.coat), cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(o.pitch || 0), sp = Math.sin(o.pitch || 0), cr = Math.cos(o.roll || 0), sr = Math.sin(o.roll || 0), wag = o.wag || 0, ph = o.phase || 0, k = o.k || 7, sq = o.squash || 0;
    const tint = o.tint, pk = 32 * (m.pick || 0), sw = o.sway != null ? o.sway : -1, ox = m.ox || 0, oy = m.oy || 0, oz = m.oz || 0;
    const {P,N,C:colors,M,src,index}=T0, count=P.length;
    if(positions.length<count){positions=new Float32Array(count);normals=new Float32Array(count);}
    const bend=id==='gardeneel' ? .083*Math.sin(ph*.68):0;
    const flap=id==='turtle' ? .085*Math.sin(ph):0;
    const sx=1-sq*.3;
    const crabStep=id==='crab'&&o.walking;
    const heightScale=o.rest?(id==='gardeneel'?.44:id==='frog'?.72:1):1;
    const tuck=id==='turtle'&&o.rest;
    for(let j=0;j<src.length;j++){
      const b=src[j];
      let x=P[b],y=P[b+1],h=P[b+2],nx=N[b],ny=N[b+1],nz=N[b+2];
      if(crabStep&&Math.abs(y)>.314){
        const stride=sm(.314,.465,Math.abs(y)),cycle=ph+Math.round((.19-x)*6.5)*Math.PI+(y<0?Math.PI:0);
        x+=stride*.023*Math.sin(cycle);
        h+=stride*.046*Math.max(0,Math.cos(cycle));
      }
      if(tuck&&x>.406){x=.406+(x-.406)*.4;nx*=2.5;}
      h*=heightScale;nz/=heightScale;
      if(wag&&x<.35){
        const back=.35-x,angle=ph-x*k,amp=wag*2.4*back,swim=Math.sin(angle);
        y+=amp*back*swim;
        nx+=ny*amp*(2*swim+k*back*Math.cos(angle));
      }
      if(bend){y+=bend*h*h;nz-=2*h*bend*ny;}
      if(id==='turtle'&&Math.abs(y)>.3){
        const slope=o.grounded?flap+.09:flap*2;
        h+=slope*(Math.abs(y)-.3);ny-=nz*Math.sign(y)*slope;
      }
      if(sq){const sz=1+sq*(h>0?1:.3);h*=sz;x*=sx;nx/=sx;nz/=sz;}
      const yl=y*cr-h*sr,hl=y*sr+h*cr,xl=x*cp-hl*sp;
      positions[b]=u+(xl*cy-yl*sy)*s+ox;
      positions[b+1]=v+(xl*sy+yl*cy)*s+oy;
      positions[b+2]=z+(x*sp+hl*cp)*s*ZK+oz;
      const nn=1/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1),l=ny*cr-nz*sr,h0=ny*sr+nz*cr,x0=nx*cp-h0*sp;
      normals[b]=(x0*cy-l*sy)*nn;normals[b+1]=(x0*sy+l*cy)*nn;normals[b+2]=(nx*sp+h0*cp)*nn;
    }
    for(let i=0;i<T0.n;i++){
      const b=index[i],c=i*3;
      m.p.push(positions[b],positions[b+1],positions[b+2]);m.n.push(normals[b],normals[b+1],normals[b+2]);
      if(tint)m.c.push(colors[c]*tint[0],colors[c+1]*tint[1],colors[c+2]*tint[2]);
      else m.c.push(colors[c],colors[c+1],colors[c+2]);
      m.m.push(M[(i/3)|0]+pk);m.w.push(sw);
    }
  }
  /* 画到一张 2D 画布上（钓上来的鱼的卡片、图鉴）：稍微侧过来一点的立体样子，三角形按远近排好、按光照上明暗，边上一圈淡淡的轮廓光 */
  const pcache = {};
  function paint(id, W = 360, H = 200, o = {}) {
    const key = [id, W, H, o.yaw ?? .5, o.dark ? 1 : 0].join(':'); if (pcache[key]) return pcache[key];
    const T0 = tpl(id, 1), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
    const yaw = o.yaw != null ? o.yaw : 0.5, pit = 0.32, cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pit), sp = Math.sin(pit);
    const view = (x, y, z) => { const x1 = x * cy + y * sy, y1 = -x * sy + y * cy; return [x1, z * cp - y1 * sp, z * sp + y1 * cp]; }; // 屏幕 x、屏幕 y（向上）、深度（越大越近）
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const V = []; for (let i = 0; i < T0.n; i++) { const b = i * 3, q = view(T0.P[b], -T0.P[b + 1], T0.P[b + 2]); V.push(q); x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    const sc = Math.min((W * 0.86) / (x1 - x0), (H * 0.8) / (y1 - y0)), ox = W / 2 - ((x0 + x1) / 2) * sc, oy = H / 2 + ((y0 + y1) / 2) * sc, L = nrm([0.35, 0.75, 0.6]);
    const tris = []; for (let i = 0; i < T0.n; i += 3) { const a = V[i], b = V[i + 1], c = V[i + 2], cr = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); tris.push([i, (a[2] + b[2] + c[2]) / 3, cr]); }
    tris.sort((p, q) => p[1] - q[1]);
    for (const [i] of tris) { const P3 = [0, 1, 2].map((k) => V[i + k]); let col = [0, 0, 0], nz = 0; for (let k = 0; k < 3; k++) { const b = (i + k) * 3, n = view(T0.N[b], -T0.N[b + 1], T0.N[b + 2]); let d = n[0] * L[0] + n[1] * L[1] + n[2] * L[2]; if (n[2] < 0) d = -d * 0.4; const glow = T0.M[((i + k) / 3) | 0] === MAT().glow ? 0.5 : 0, rim = Math.pow(1 - Math.abs(n[2]), 3) * 0.25, lit = 0.55 + 0.55 * Math.max(0, d) + rim + glow; col = col.map((x, j) => x + T0.C[b + j] * lit / 3); nz += n[2]; }
      const cs = 'rgb(' + col.map((x) => Math.round(Math.min(1, x) * 255)).join(',') + ')'; g.fillStyle = cs; g.strokeStyle = cs; g.lineWidth = 0.6; g.beginPath(); g.moveTo(ox + P3[0][0] * sc, oy - P3[0][1] * sc); g.lineTo(ox + P3[1][0] * sc, oy - P3[1][1] * sc); g.lineTo(ox + P3[2][0] * sc, oy - P3[2][1] * sc); g.closePath(); g.fill(); g.stroke(); void nz; }
    if (o.dark) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(40,44,60,.92)'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; }
    return (pcache[key] = cv);
  }
  PP.AQUA = { tpl, put, paint };
})();
