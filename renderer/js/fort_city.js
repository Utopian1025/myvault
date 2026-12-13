// 古树水城。草地与天井下方是沉入内湖的古城，岛壳、根系与结晶从云间可以看见。
// 地面与水下共用池口和古树中心。地上的树屋、温室设备和随时间变化的水族由 fort.js 负责。
(function loadFortCity(){
  const PP = (window.PP = window.PP || {});
  const g3 = PP.g3, M = g3.MAT;
  const H = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
  const CEN = [24, 24], WL = -1.2, FLOOR = -26, RB = 26.5, RI = 30;
  const rimR = (t) => RI * (1 + 0.05 * Math.sin(3 * t + 1) + 0.035 * Math.sin(7 * t + 2)); // 岛的外沿
  const basR = (t) => RB * (1 + 0.025 * Math.sin(5 * t + 0.5)); // 盆地（水）的边
  const P = (t, r, z) => [CEN[0] + Math.cos(t) * r, CEN[1] + Math.sin(t) * r, z];
  const polar = (u, v) => [Math.atan2(v - CEN[1], u - CEN[0]), Math.hypot(u - CEN[0], v - CEN[1])];
  const D = Math.PI / 180;
  const TRUNK_R = 9.2; // 树干（连板根）占着广场中央
  const CRACK = { t: 32 * D, r: 11.6, w: 2.2, l: 3.6 }; // 广场上被树根拱开的裂口，往下能看见浮石
  const STONE = { z: -40, r: 3.6 };
  // 池口兼作钓鱼、下潜和上岸的通道。
  const GT = -0.15, CEIL = -1.25, POND = { u0: 21, v0: 0, u1: 29, v1: 8 };
  const inPond = (u, v, mg = 0) => u > POND.u0 - mg && u < POND.u1 + mg && v > POND.v0 - mg && v < POND.v1 + mg;
  const ROTUNDA = { u: 25, v: 3.6, r: 4.4 }; // 池口正下方的圆殿：从池边往下看第一眼就是它
  const TEMPLES = [[10, 14.2], [122, 13.6], [238, 15.4], [-58, 14.5]].map(([d, r]) => [CEN[0] + Math.cos(d * Math.PI / 180) * r, CEN[1] + Math.sin(d * Math.PI / 180) * r]); // 四座能游进去的柱廊小神殿
  const inBasin = (u, v, m = 0) => { const [t, r] = polar(u, v); return r < basR(t) - m; };
  // 地标（θ 度、半径）

  /* 断崖与古城共用的曲面。沿用渲染器的空间比例，剖面顶点相接，不重叠封盖。 */
  const TAU = Math.PI * 2, ZK = 2.83 / 1.155;
  const unit = (x, y, z) => { const d = Math.hypot(x, y, z) || 1; return [x / d, y / d, z / d]; };
  const tint = (col, f) => (typeof col === 'string' ? g3.hex(col) : col).map(c => c * f);
  const mix3 = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
  const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  const radial = (u, v, a, r, z) => [u + Math.cos(a) * r, v + Math.sin(a) * r, z];
  // 平面轮廓随高度收放，砌石檐口、灯笼和柱础都可以共用。每行给出高、半径、通向下一行的颜色和材质。
  function lathe(m, u, v, profile, n, phase = 0) {
    // 高塔和拱柱的细长面按实际高度分段，减少碰撞采样在横向的重复。
    if(profile.some(([z],k)=>k&&Math.abs(z-profile[k-1][0])>9)){
      const rows=[profile[0]];
      for(let i=1;i<profile.length;i++){
        const [z,r,col,mat]=profile[i-1],[h,s]=profile[i],segments=Math.ceil(Math.abs(h-z)/7.5);
        for(let j=1;j<segments;j++)rows.push([z+(h-z)*j/segments,r+(s-r)*j/segments,col,mat]);
        rows.push(profile[i]);
      }
      profile=rows;
    }
    const rings = profile.map(([z, r]) => Array.from({length:n}, (_, k) => radial(u, v, phase + k * TAU / n, r, z)));
    for (let i = 0; i + 1 < profile.length; i++) {
      const [z, r, col, mat = M.stone] = profile[i], [z1, r1] = profile[i + 1], a = rings[i], b = rings[i + 1];
      if (!(r + r1) || z === z1 && r === r1) continue;
      const normals = a.map((_, k) => {
        const t = phase + k * TAU / n;
        return unit(Math.cos(t) * (z1 - z), Math.sin(t) * (z1 - z), (r - r1) * ZK);
      });
      for (let k = 0; k < n; k++) {
        const j = (k + 1) % n, A = normals[k], B = normals[j];
        if (r > 0) m.triN(a[k], a[j], b[j], A, B, B, col, col, col, mat);
        if (r1 > 0) m.triN(a[k], b[j], b[k], A, B, A, col, col, col, mat);
      }
    }
  }
  // 土包、苔垫和冲刷后的小卵石。顶点共用法线，底面埋入基座，山崖以外的悬挑物补底。
  function mound(m, u, v, z, ru, rv, h, col, mat, seed, n = 7, underside = false) {
    if(Math.max(ru,rv)<.48&&h<.55)n=Math.min(n,5);
    const a = seed * 1.74, top = [u + ru * .14 * Math.sin(a), v + rv * .13 * Math.cos(a), z + h];
    const base = [], brim = [], nn = [], rimC = tint(col, .94), topC = tint(col, 1.08), baseC = tint(col, .75);
    for (let k = 0; k < n; k++) {
      const t = k * TAU / n + a, x = Math.cos(t), y = Math.sin(t), f = .82 + .27 * H(k, seed);
      base.push([u + x * ru * f, v + y * rv * f, z - h * .19]);
      brim.push([u + x * ru * f * .81, v + y * rv * f * .81, z + h * (.49 + .26 * H(seed + 3, k))]);
      nn.push(unit(x, y, .48));
    }
    for (let k = 0; k < n; k++) {
      const j = (k + 1) % n, A = nn[k], B = nn[j];
      m.triN(base[k], base[j], brim[j], A, B, B, baseC, baseC, rimC, mat);
      m.triN(base[k], brim[j], brim[k], A, B, A, baseC, rimC, rimC, mat);
      m.triN(brim[k], brim[j], top, A, B, [0,0,1], rimC, rimC, topC, mat);
      if (underside) m.tri(base[j], base[k], [u,v,z-h*.66], baseC, mat);
    }
  }
  // 曲线垂根与分枝。圆环沿上一段的横轴平移并投影，急弯处也不会翻折成黑线。
  function rootLine(m, pts, r0, r1, col = '#77503a', mat = M.bark, n = 6) {
    const end = pts.length - 1;
    let ex, last;
    const cross = (a, b) => unit(a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]);
    for (let i = 0; i <= end; i++) {
      const p = pts[i], a = pts[Math.max(0,i-1)], b = pts[Math.min(i+1,end)], d = unit(b[0]-a[0], b[1]-a[1], (b[2]-a[2])/ZK);
      if (!ex || Math.abs(ex[0]*d[0]+ex[1]*d[1]+ex[2]*d[2]) > .95) ex = Math.abs(d[0]) < .75 ? [1,0,0] : [0,1,0];
      const ey = cross(d, ex), r = r1 + (r0 - r1) * (1 - i / end) ** 1.18;
      ex = cross(ey, d);
      const ring = Array.from({length:n}, (_, k) => {
        const a = TAU * k / n, x = Math.cos(a), y = Math.sin(a);
        const normal = ex.map((e, q) => e*x + ey[q]*y);
        return {p:p.map((e, q) => e + normal[q] * r * (q === 2 ? ZK : 1)), normal};
      });
      if (last) for (let k = 0; k < n; k++) {
        const j = (k + 1) % n, A = last[k], B = last[j], C = ring[j], E = ring[k];
        m.triN(A.p,B.p,C.p,A.normal,B.normal,C.normal,col,col,col,mat);
        m.triN(A.p,C.p,E.p,A.normal,C.normal,E.normal,col,col,col,mat);
      }
      if (!i) for (let k = 1; k < n - 1; k++) m.tri(ring[0].p, ring[k+1].p, ring[k].p, col, mat);
      if (i === end) for (let k = 1; k < n - 1; k++) m.tri(ring[0].p, ring[k].p, ring[k+1].p, col, mat);
      last = ring;
    }
  }
  const outletAngle = -8 * D;
  const ledgeAt = (t, r, side, z) => [24 + r*Math.cos(t) - side*Math.sin(t), 24 + r*Math.sin(t) + side*Math.cos(t), z];
  // 洞壁和城墙很高，长边切成短面后，0.25 格的体素不再反复写入上百次。
  function cliffFace(m,a,b,c,d,col,mat=M.stone) {
    const n=Math.max(1,Math.ceil(Math.abs(c[2]-b[2])/5.4));
    let p=a,q=b;
    for(let i=1;i<=n;i++){
      const r=i===n?c:mix3(b,c,i/n),s=i===n?d:mix3(a,d,i/n);
      m.quad(p,q,r,s,col,mat);p=s;q=r;
    }
  }
  // 断层以一端较宽的棱柱咬入主岩，裂面向下收。纵向断裂和苔土按同一组点生长。
  function crag(m, t, r, z, w, depth, h, sd, col) {
    const wobble = H(sd, 19) - .44;
    const rings = [[.54, .45, 0, .04], [.97, .92, .08, .11], [1, 1, .32, .06], [.79, .69, .68, -.08], [.27, .22, .94, -.27]];
    const primary=sd<30||sd>=202&&sd<220,n=primary?7:5;
    const row = rings.map(([a,b,level,s],i) => Array.from({length:n}, (_, k) => {
      const theta = TAU * k / n + sd * 1.91 + .08 * i;
      const dx = .77 + .33 * H(sd,k), dy = .87 + .21 * H(sd+3,k);
      return ledgeAt(t, r + depth * (s + Math.cos(theta)*b*dx), w * (Math.sin(theta)*a*dy + level * wobble), z - h * (level + (.5 - H(k,sd))*(i ? .092 : .026)));
    }));
    const top = ledgeAt(t, r, 0, z + .12), foot = ledgeAt(t, r-depth*.32, w*wobble, z-h);
    // 岩面上部受雨水剥蚀，较硬的薄层向外挑。层高随局部裂隙变化，沿同一条棱取点，
    // 即使两块岩面的法线相差很大，岩层切换处也不会露出一条天空。
    const strata=(amount,outward)=>row[2].map((a,k)=>{
      const f=.387+.186*Math.sin(sd*.67)+.131*Math.sin(k*TAU/n+sd)+amount;
      const p=mix3(a,row[3][k],f),theta=k*TAU/n+sd*1.91+.196;
      const d=outward*depth*(.56+.38*Math.cos(theta)+.14*H(k,sd+62));
      p[0]+=Math.cos(theta+t)*d;p[1]+=Math.sin(theta+t)*d;
      return p;
    });
    const split=primary&&h>14;
    const walls=split?[row[0],row[1],row[2],strata(-.032,.083),strata(.047,.097),strata(.13,-.039),row[3],row[4]]:row;
    const tone=split?[1.12,1.018,.957,1.093,.765,.91,.857]:[1.075,.987,.925,.832];
    for (let k = 0; k < n; k++) {
      const j=(k+1)%n, face=.928+H(sd+5,k)*.128;
      m.tri(row[0][k],row[0][j],top,tint(col,1.12),M.rock);
      for(let i=0;i+1<walls.length;i++){
        const A=walls[i],B=walls[i+1],f=face*tone[i],stone=tint(col,f);
        m.quad(A[k],B[k],B[j],A[j],stone,M.rock);
        // 一条局部劈裂从断层上面岔开，嵌在实体面中，避免底部一圈一圈的齐头横纹。
        if(split&&i===2&&H(k,sd+51)>.51&&Math.cos((k+.5)*TAU/n+sd*1.91+.193)>.05){
          const point=(s,y)=>{
            const q=mix3(A[k],mix3(B[k],B[j],s),y);
            q[0]+=.014*Math.cos(t);q[1]+=.014*Math.sin(t);return q;
          };
          const a=point(.09,.027),b=point(.29,.71),c=point(.23,.69);
          m.tri(a,b,c,tint(col,.726),M.rock);
          m.tri(c,b,point(.237,.998),tint(col,.657),M.rock);
        }
      }
      m.tri(row[4][j],row[4][k], foot, tint(col, .82), M.rock);
    }
    // 用这块石头本身的边线求贴面点，挂根两头都钻回石缝。
    return (level,tangent,offset)=>{
      const sample=i=>{
        const k=((tangent-sd*1.91-.08*i)*n/TAU%n+n)%n,j=Math.floor(k);
        return mix3(row[i][j],row[i][(j+1)%n],k-j);
      };
      const i=Math.floor(level),p=mix3(sample(i),sample(i+1),level-i);
      p[0]+=Math.cos(t+tangent)*offset;
      p[1]+=Math.sin(t+tangent)*offset;
      return p;
    };
  }
  // 悬藤顺坡生长。每个分叉从已有的一节长出，叶片有正反折面，根梢回卷。
  function ivy(m, t, r, z, len, seed, frost) {
    const p = [], count = 6 + (seed % 3), sway = m.sway;
    for (let i = 0; i <= count; i++) {
      const f = i / count;
      p.push(ledgeAt(t,r+(i===0?-.73:.052)+Math.sin(f*2.6)*.35,Math.sin(f*5+seed)*.42*f+f*.55,z-f*len));
    }
    m.sway = .13;
    rootLine(m,p,.092,.022,frost?'#8e9985':'#5a7748',M.leaf,3);
    for (let i = 1; i < count; i++) {
      const a = p[i], sign = i%2 ? -1 : 1, k = (.76-i/count*.47) * (.75+H(i,seed)*.51);
      const tip = ledgeAt(t, r + .592, (a[1]-24-r*Math.sin(t))*Math.cos(t)-(a[0]-24-r*Math.cos(t))*Math.sin(t)+k*sign, a[2]-k*2.05);
      const q = mix3(a,tip,.5), dx = Math.sin(t)*k*.42, dy = Math.cos(t)*k*.42;
      const B = [q[0]-dx, q[1]+dy, q[2]+k*.16*sign], C = [q[0]+dx,q[1]-dy,q[2]-k*.16*sign];
      const leaf = frost?'#769290':['#82a84e','#a2b862','#709458','#6ea16a'][Math.floor(H(seed,i)*4)];
      const rib = [q[0]+Math.cos(t)*.088, q[1]+Math.sin(t)*.088,q[2]+k*.191];
      m.tri(a,B,rib,leaf,M.leaf);m.tri(a,rib,C,tint(leaf,.816),M.leaf);
      m.tri(rib,B,tip,tint(leaf,1.08),M.leaf);m.tri(C,rib,tip,tint(leaf,.919),M.leaf);
    }
    m.sway = sway;
  }

  // 短叶丛从同一株心伸展，风吹时只动叶尖。
  function fern(m,pt,dir,size,seed,snow) {
    const [x,y,z]=pt,save=m.sway;
    for(let j=0;j<7;j++){
      const t=dir-1.49+j*.517+.195*Math.sin(seed+j*3),w=.083+H(seed,j)*.084;
      const radi=size*(.57+.74*H(j,seed)),ht=size*(1.8+H(j,seed+1)*1.16),stem=[x,y,z-.09];
      const q=(f,d,h)=>[x+Math.cos(t)*f*radi-Math.sin(t)*d*w*size,y+Math.sin(t)*f*radi+Math.cos(t)*d*w*size,z+h*ht];
      const c=q(.44,0,.553),tip=q(1,0,j%2?.24:.36),a=q(.47,1,.386),b=q(.47,-1,.386);
      const hue=snow?j%2?'#dbe3dd':'#85a099':['#758b40','#98b653','#537642','#a7b75e'][j%4];
      m.sway=.05;
      m.tri(stem,a,c,hue,M.leaf);m.tri(stem,c,b,tint(hue,.725),M.leaf);
      m.sway=.088;
      m.tri(c,a,tip,tint(hue,1.12),M.leaf);m.tri(c,tip,b,tint(hue,.879),M.leaf);
    }
    m.sway=save;
  }
  const overDeck = (u,v,pad=0) => (PP.CITY.FLAT||[]).some(([a,b,c,d]) => u>a-pad && u<c+pad && v>b-pad && v<d+pad);
  const landing = (u,v,pad) => overDeck(u,v,pad) || (PP.CITY.BUSY||[]).some(([x,y,r]) => Math.hypot(x-u,y-v) < r+pad) || inPond(u,v,pad);
  // 桥台藏入两岸，桥板、横担和拉索用同一个跨度算落点。栏绳在行走带外侧。
  function gateBridge(m,o,G) {
    const [t,distance]=polar(...G.c), start=G.R0-1.29, end=distance-G.r*.846;
    const span=end-start, n=16, sag=f=>G.z+.101-.316*Math.sin(Math.PI*f);
    const p=(f,s,z)=>ledgeAt(t,start+f*span,s,z);
    const block=(a,b,y,w,z,h,c,mat=M.plank)=>{
      const side=y=>[p(a,y,z),p(b,y,z),p(b,y,h),p(a,y,h)];
      const L=side(y-w),R=side(y+w);
      m.quad(...L,c,mat);m.quad(...R,c,mat);
      for(let i=0;i<4;i++){
        const j=(i+1)%4;
        m.quad(L[i],L[j],R[j],R[i],i===2?tint(c,1.055):c,mat);
      }
    };
    const cedar='#81573c',grain='#ab7850',bindings='#53766c',rope='#d2ae74',post=1.45;
    for(let i=0;i<n;i++){
      const z=sag((i+.5)/n),w=1.168+.078*H(911,i);
      block((i+.022)/n,(i+.967)/n,0,w,z-.212,z,tint(grain,.871+.154*H(i,663)));
    }
    for(const e of [0,1]){
      const z=sag(e),k=e?1:-1;
      block(e-.048,e+.048,0,1.542,z-1.78,z-.219,'#95816a',M.stone);
      block(e-.069,e+.069,0,1.617,z-.632,z-.188,'#c9b696',M.stone);
      // 沿岩面向外挑出两根托木，斜撑埋进下一级石台。
      for(const s of [-1,1]){
        const a=e-.273*k,b=e+.026*k;
        block(a,b,s*.841,.115,z-1.07,z-.581,cedar);
        rootLine(m,[p(b,.841*s,z-3.523),p(a,.841*s,z-.87)],.138,.1,'#745039',M.plank,5);
        block(e-.023,e+.023,s*post,.156,z-.286,z+4.819,cedar);
        for(const h of [.06,3.29,4.49])block(e-.026,e+.026,s*post,.18,z+h,z+h+.217,bindings,M.metal);
        // 釉铜罩、暖光绢纸和小塔尖。端头高低错开，正对桥面的灯笼不挡准星。
        const [x,y]=p(e,s*post,0);
        lathe(m,x,y,[[z+4.76,.183,copper,M.metal],[z+4.964,.236,'#ffd38a',M.glow],
          [z+5.568,.236,'#bf904d',M.metal],[z+5.625,.304,o.snow?'#dee9e6':bindings,o.snow?M.snow:M.metal],
          [z+5.914,.087,copper,M.metal],[z+6.01,0]],6,t);
        for(let k=0;k<6;k++){
          const a=t+k*TAU/6,[u,v]=radial(x,y,a,.235,0);
          m.stem([u,v,z+4.903],[u,v,z+5.621],.015,.019,metal,M.metal,4);
        }
      }
    }
    for(const s of [-1,1]){
      const width=f=>1.205+(post-1.205)*Math.cos(f*Math.PI)**4;
      const cable=f=>p(f,s*width(f),G.z+4.696-4*f*(1-f)*1.824);
      const knots=Array.from({length:13},(_,i)=>cable(i/12));
      rootLine(m,knots,.066,.066,rope,M.cloth,5);
      for(const h of [1.34,-.358]){
        const pts=Array.from({length:9},(_,i)=>p(i/8,s*(h>0?width(i/8):1.04),sag(i/8)+h));
        rootLine(m,pts,h>0?.041:.128,h>0?.041:.128,h>0?rope:cedar,h>0?M.cloth:M.plank,5);
      }
      for(let i=1;i<6;i++){
        const f=i/6,b=sag(f);
        const head=knots[i*2],toe=p(f,width(f)*s,b-.374);
        m.stem(toe,head,.043,.042,rope,M.cloth,4);
        m.stem(p(f,.989*s,b-.38),p(f,(width(f)+.061)*s,b-.38),.121,.114,cedar,M.plank,5);
        m.stem(mix3(toe,head,.91),head,.073,.08,bindings,M.metal,5);
      }
    }
  }
  const crest=(t,f)=>{
    const base=basR(t)-.68,p=P(t,base+f*(rimR(t)-base),0);
    const z=GT+f*(.79+.21*Math.cos(t*13+1)+.19*Math.sin(t*18-.3)+.15*Math.cos(36*t));
    p[2]=overDeck(p[0],p[1])?-.4:z;
    return p;
  };
  // 旅人从吊桥回来，绕开腌菜间，穿过池上石拱桥到工坊。
  const SHORE_PATH=[[7.62,.62],[8.52,1.92],[10.16,2.27],[11.38,1.78],[12.04,.77],
    [13.4,-.091],[15.53,-.23],[17.74,-.104],[18.93,1.17],[19.24,3.29],[20.42,4],
    [29.58,4],[31.5,3.87],[33.19,3.29],[35.02,3.2]];
  const trailDistance=(x,y)=>{
    if(y>6.41||y<-2.24||x<5.4||x>37.3)return 10;
    let d=100;
    for(let i=1;i<SHORE_PATH.length;i++){
      const [a,b]=SHORE_PATH[i-1],[u,v]=SHORE_PATH[i],dx=u-a,dy=v-b;
      const f=Math.min(1,Math.max(0,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy)));
      d=Math.min(d,(x-a-f*dx)**2+(y-b-f*dy)**2);
    }
    return Math.sqrt(d);
  };
  function soilColor(o,x,y) {
    const [t,r]=polar(x,y),a=.49+.21*Math.sin(x*.62+y*.27)+.15*Math.cos(y*.88-x*.18)+.09*Math.sin(x*1.6);
    const trail=Math.max(0,1-Math.abs(r-12.6)*.58,1-trailDistance(x,y)*.579);
    if(o.snow)return mix3(g3.hex('#eff5fa'),g3.hex('#cfddd9'),trail);
    const [base,tip]=o.season==='autumn'?['#8e905d','#d8b967']:o.season==='spring'?
      ['#74a273','#b4cd6e']:['#6c9759','#aeca6a'];
    return mix3(mix3(g3.hex(base),g3.hex(tip),a),g3.hex('#c7ae79'),trail*.93);
  }
  function rock(m, o) {
    const n=shoreN,snow=!!o.snow;
    // 与盆地共用内沿；半径在洞底以下才收进城墙。天文台一侧保留额外承托石。
    const coast = Array.from({length:n}, (_,k) => {
      const t = k*TAU/n, R = rimR(t), cap = crest(t,1), x = H(k,17)-.5, vein = Math.sin(t*9+.45)+.5*Math.sin(t*15);
      const split = Math.sin(23*t+1.2) + x*1.9;
      const minR = Math.max(26.95, basR(t)+.36, 29.54 - 51*angleDiff(t,115*D)**2);
      const S = (r,z,w=0) => P(t+w/n, Math.max(r,minR), z);
      return [
        cap,
        S(R+.04+x*.47, -1.58+.58*vein+.52*x),
        S(R-.33+.42*split, -5.8+1.5*vein+x*2.6,.24),
        S(R-.11+.43*split, -10.2+1.56*vein+x*3.7,.42),
        S(R-.77+.33*split, -18.1+1.35*vein+x*3.1,-.49),
        S(R-1.65+.69*split, -24.5+.84*vein+x*2.4,-1.34),
        S(R-3.33+.83*split, -29.4+.8*vein+x*1.45,-1.74),
        P(t-.031, R*.72+1.1*split, -34.2+1.5*vein+x*3.1),
        P(t-.055, R*.51+1.05*split, -41.6+1.75*vein+x*2.65),
        P(t-.1, R*.25+.85*split, -48.4+1.8*vein+x*3.3),
        P(t-.18, R*.088+.32*split, -54.2+1.05*vein+x*2.8)
      ];
    });
    const hues=['#789e56','#af926d','#b29674','#b8a68f','#9c8b7d','#90867f','#817c77','#787779','#68707a','#606c79'];
    for (let k = 0; k < n; k++) {
      const j = (k+1)%n, t = k*TAU/n, a = coast[k], b = coast[j];
      const ramp = i => [crest(i*TAU/n,0),crest(i*TAU/n,.46),coast[i][0]];
      const p = ramp(k), q = ramp(j);
      const turf=snow?M.snow:M.grass,N=[0,0,1];
      for(let i=0;i<2;i++){
        const A=p[i],B=p[i+1],C=q[i+1],E=q[i];
        const [ca,cb,cc,ce]=[A,B,C,E].map(([x,y])=>soilColor(o,x,y));
        m.triN(A,B,C,N,N,N,ca,cb,cc,turf);
        m.triN(A,C,E,N,N,N,ca,cc,ce,turf);
      }
      const band=1+.046*Math.sin(9*t)+.04*Math.cos(t*17-.6)+.075*(H(k,2)-.5);
      for (let i = 0; i + 1 < a.length; i++) {
        const moss = i === 0 || i === 1 && Math.sin(8*t) + .8*Math.sin(15*t) > .59;
        const hue = moss ? snow ? '#a8b8b6' : i ? '#668957' : '#7d9d54' : hues[i];
        m.quad(a[i],a[i+1],b[i+1],b[i],tint(hue,band),moss?M.moss:M.rock);
      }
      m.tri(a[a.length-1],[23.7,24.6,-58.7],b[b.length-1],'#646573',M.rock);
    }
    // 有节理的大片基岩，疏、密、停顿都按山体转折手工安排。北坡的门桥与东坡泉眼留空。
    const faces = [
      [5,3.4,17],[12,2,22],[27,3.6,25],[36,2.2,15],[49,4.1,32],[59,2.7,24],
      [72,2.9,22],[81,3.4,14],[93,2.4,18],[106,3.8,26],[113,2.6,22],[126,4,32],
      [136,2.8,20],[151,2.2,17],[159,3.8,28],[166,2.4,17],[183,3.8,21],[203,3.2,27],
      [211,2.4,17],[226,3.4,28],[240,2.7,22],[247,2.4,16],[258,3.4,22],[275,3.6,24],
      [290,3.9,22],[297,2.2,18],[309,2.7,22],[324,3.7,27],[332,2.3,20],[344,2.8,17]
    ];
    const colors=['#b69a75','#bfa582','#ae9780','#ac9378','#99927e'];
    for (const [sd,[deg,w,h]] of faces.entries()) {
      const t = deg * D, R = rimR(t), z = -1.6-H(sd,3)*6.2, depth=1.28+.86*H(sd,29), col = colors[sd%colors.length];
      crag(m,t,R-.43,z,w,depth,h,sd,col);
      crag(m,t+w*.70/R,R-.28,z-2.2-H(sd,38)*4,w*.61,depth*.86,h*.73,sd+101,tint(col,.93));
      if (sd%5===1) continue;
      const pt=P(t,R+.08,z),capHeight=.69+H(sd,49)*.79;
      mound(m,...pt,w*.68,w*.58,capHeight,snow?'#dbe5eb':'#739654',snow?M.snow:M.moss,sd,7,true);
      for(let j=0;j<3;j++) {
        const d=t+(j-1)*w*.39/R, p=P(d,R+.26+H(j,sd)*.66,z+.16);
        const h=.49+H(j,sd+2)*1.52;
        if(j===0 && sd%3!==0)fern(m,p,d,.73+H(sd,69)*.67,sd,snow);
        else mound(m,...p,w*(.25+.11*H(sd,j)),w*(.21+.15*H(j,sd+3)),h,snow?'#aac5bc':
          ['#89a052','#a6b963','#739048','#598454','#749543'][(sd+j)%5],M.leaf,sd*3+j,6,true);
        if(j===1 || H(j,sd)>.55)ivy(m,d,R+depth*.65,z+.47,4.87+H(j,sd+11)*12.3,sd*3+j,snow);
        if(j===1&&sd%3!==0){
          const q=ledgeAt(t,R+.278,w*.238,z+capHeight*.455);
          fern(m,q,d+.276,.681+.537*H(sd,65),sd+124,snow);
          if(!snow)blades(m,q[0],q[1],q[2],1.131,sd+84,o);
        }
        if(j===1&&sd%3===0&&!snow)for(let k=0;k<4;k++){
          const [x,y]=radial(p[0],p[1],k*2.34+sd*.41,.19*k,0);
          blossom(m,x,y,p[2]+h*.37,.73+1.62*H(k,sd+59),.117+.078*H(sd,k),k%2?'#f1d47c':'#efb772',k+sd);
        }
      }
    }
    // 崩塌留下的岩齿和偏心主峰。在等距斜视下，近岸岩齿和岛底有不同深度。
    const spurs = [[8,21,5,20],[25,23,3,13],[39,21,5,23],[55,22,4,16],[69,20,5.1,30],[83,19,3.8,19],
      [98,22,4,16],[121,19,5.2,26],[139,22,3.8,19],[158,20,4.8,22],[181,21,5,20],[206,19,5,27],
      [224,22,3.5,17],[250,20,5,23],[276,20,5,25],[299,22,4,20],[325,21,5.3,28],[344,22,3.5,18]];
    for (const [i,[deg,r,w,h]] of spurs.entries()) {
      const t=deg*D, z=-26-H(i,40)*2.2;
      const surface=crag(m,t,r,z,w,w*.93,h,i+202,i%3?'#918677':'#887f79');
      crag(m,t+.13,r-.5,z-1.2,w*.65,w*.72,h*.81,i+302,'#807c75');
      if(h<21)continue;
      const run=Array.from({length:12},(_,k)=>{
        const f=k/11,turn=-.8+1.19*f+.13*Math.sin(f*8);
        return surface(.44+f*3.32,turn,k===11?-.364:k===0?-.482:.195);
      });
      rootLine(m,run,.864,.141,'#815b43');
      rootLine(m,[run[5],surface(2.22,-.48,.11),surface(2.45,-.61,.1),surface(2.82,-.91,0),
        surface(3.18,-.99,-.288)],.31,.067,'#976947',M.bark,5);
      if(i===2||i===4||i===10||i===17) {
        const a=surface(2.47,-.88,-.57),b=surface(3.44,-.81,.36),c=surface(3.76,-.62,.12);
        quartz(m,a,[b[0],b[1],b[2]-h*.113],.934+H(i,77)*.31,i+10,.82);
        quartz(m,surface(2.79,-.63,-.611),c,.62,i+11,.67);
      }
    }
    for (let i=0;i<140;i++) {
      const t=TAU*H(i,41), f=.35+.65*H(i,19), [x,y,z]=crest(t,f);
      if (landing(x,y,.73)||Math.abs(angleDiff(t,outletAngle))<.073||trailDistance(x,y)<1.41)continue;
      if (i%5===0) {
        const r=.37+.56*H(i,51);
        mound(m,x,y,z-.12,r,r*.81,.6,snow?'#e0edf0':'#aba088',M.rock,i);
      } else if (i%4===1 || snow) {
        const r=.52+.56*H(i,52);
        mound(m,x,y,z-.13,r,r*.93,1.16,snow?'#d9e8ee':'#789b51',snow?M.snow:M.moss,i);
        mound(m,x+.36,y-.26,z-.13,r*.81,r*.74,.86,snow?'#eaf2f4':'#94ad58',snow?M.snow:M.moss,i+40);
      } else if(i%8===2)fern(m,[x,y,z-.075],t,.54+.37*H(i,76),i,snow);
      else blades(m,x,y,z-.086,.887,i,o);
    }
  }
  // 同一条矿脉从市集背后的地缝延伸到岛底，露出带状石英和偏心的晶尖。
  function quartz(m,foot,tip,r,seed,light=.82) {
    const n=6, hue=['#518aa4','#6cbdca','#78cac5','#a1dee0','#58889e','#84c3cf'];
    const ring=(i,f,w)=>{
      const [x,y,z]=mix3(foot,tip,f),k=i%n;
      return radial(x,y,seed*.684+k*TAU/n,w*r*(.84+.23*H(k,seed)),z+(.55-H(seed,k))*r*.84);
    };
    for(let i=0;i<n;i++){
      const a=ring(i,.17,.94),b=ring(i+1,.17,.94),c=ring(i,.64,.835),d=ring(i+1,.64,.835);
      const col=hue[(i+seed)%6];
      m.tri(b,a,foot,tint(col,light*.48),M.metal);
      m.tri(a,b,d,tint(col,light*.75),M.pcrys);
      m.tri(a,d,c,tint(col,light*.88),M.pcrys);
      m.tri(c,d,tip,tint(col,light*(i%3?1.04:1.201)),M.pcrys);
      if(i%2===0)m.tri(mix3(c,d,.052),mix3(c,tip,.6),mix3(a,c,.972),tint('#c9f4ff',light),M.glow);
    }
  }
  /* 城中广场的裂隙和悬在根须中的晶簇。保留原始浮石与地标的世界坐标。 */
  function floatStone(m) {
    const [u,v] = P(CRACK.t,CRACK.r,0), z = STONE.z;
    const Q = (a,r,h) => radial(u,v,a,r,h);
    for (let k=0;k<18;k++) {
      const a = TAU*k/18, b = TAU*(k+1)/18;
      m.quad(Q(a,2.35,FLOOR+.02),Q(b,2.35,FLOOR+.02),Q(b,3.75,z-.9),Q(a,3.75,z-.9),k%5?'#666e72':'#7f7c72',M.rock);
    }
    quartz(m,[u,v,z-5.14],[u-.27,v+.52,z+5.62],STONE.r,6,.925);
    for (let k=0;k<5;k++) {
      const a=k*TAU/5+.2;
      rootLine(m,[Q(a-.08,2.92,FLOOR-.41),Q(a,2.45,FLOOR-.54),Q(a+.031,2.26,FLOOR-1.47),
        Q(a+.035,2.8,FLOOR-5.71),Q(a+.12,3.4,z+3),Q(a+.34,3.6,z),Q(a+.52,2.85,z-3.8),Q(a+.8,1.6,z-5.5)],.47,.13);
      quartz(m,Q(a+.63,2.21,z-2.58),Q(a+.78,1.65,z+4.4+H(k,2)*2.3),.722+H(k,4)*.46,k+4,.94);
      if(k%2===0)quartz(m,Q(a,2.47,FLOOR-4.67),Q(a+.055,1.78,FLOOR-1.54),.34,k,.81);
    }
    // 下方同一岩脉露出短小的结晶，根与石互相嵌合，避免一圈长黑须脱离轮廓。
    for (const [i,d] of [54,147,216,286,340].entries()) {
      const t=d*D, q=(r,w,h)=>ledgeAt(t,r,w,h);
      const run=[q(14,-2,-36),q(13.3,-2,-44),q(10,-.64,-49.7),q(7.9,1,-53.2),q(4,2.1,-55.6),q(1.8,1.2,-55.7)];
      rootLine(m,run,1.05,.21,'#84624d',M.bark,7);
      const [x,y]=q(8.1,-.45,-48);
      lathe(m,x,y,[[-55-H(i,2)*2,0,'#5b98aa',M.glow],[-49.9,1.49,'#699cab',M.metal],[-45,.78,'#51606a',M.rock],[-43,0]],5,t);
    }
  }

  // 水下的古树在水平方向收腰，留下被根抱住的旧柱廊。用根自身的纵向色带形成树皮纹路。
  // 顶圈、底圈分别藏入洞顶与街下，不能把树心楼梯连通到水洞。
  function drownedTree(m){
    const mud='#795943',mist='#61796b';
    const collar=[[8.27,-.96],[7.94,-2.56],[6.56,-5.73],[5.72,-8.4],[4.957,-12.73],
      [4.56,-17.4],[5.06,-21.6],[6.21,-24.01],[7.26,-25.26],[8.27,-26.47]];
    const n=60;
    const core=(i,j)=>{
      const [r,z]=collar[i], t=j*TAU/n, f=t+Math.sin(i*.52)*.26;
      const w=(i===0||i===collar.length-1)?.14:.587;
      return P(f,r+w*(.57*Math.sin(t*4+i*.212)+.328*Math.cos(t*9+i*.276)+
        .297*Math.sin(t*14)+.28*H(j%n,66)),z);
    };
    // 根心的木质纤维与树肩顺着同一圈法线起伏，木质部沿着皮层纵纹受蚀。
    const fiber=collar.map((row,i)=>Array.from({length:n},(_,j)=>{
      const pos=core(i,j), [u,v,z]=pos;
      const lean=(collar[Math.max(0,i-1)][0]-collar[Math.min(collar.length-1,i+1)][0])*.3;
      return {pos,n:unit(u-24,v-24,-lean*2.6),c:tint(mud,.83+H(j,11)*.14+.034*i+.09*Math.cos(i*.61+j*.481))};
    }));
    const skin=(a,b,c)=>m.triN(a.pos,b.pos,c.pos,a.n,b.n,c.n,a.c,b.c,c.c,M.bark);
    for(let i=0;i+1<fiber.length;i++)for(let j=0;j<n;j++){
      const k=(j+1)%n;
      skin(fiber[i][j],fiber[i+1][j],fiber[i+1][k]);
      skin(fiber[i][j],fiber[i+1][k],fiber[i][k]);
    }
    // 分枝在三维空间各自转向。宽扁的根盘在街内落地，地缝和登向上城的石阶完整保留。
    const roots=[
      [[-33,7.38,2.33,1.38],[-38,7.589,2.254,1.21],[-46,7.24,1.64,1.03],[-36,6.85,1.46,.96],
        [-17,7.32,1.81,1.168],[-7,8.17,2.18,1.286],[-3,8.21,2.46,1.42]],
      [[14,6.27,2.751,1.58],[18,6.81,2.04,1.62],[19,6.395,1.95,1.14],[12,6.17,1.38,1.08],
        [16,6.718,1.05,1.02],[27,7.42,1.49,.966],[38,7.68,1.78,.95]],
      [[62,7.32,2.318,1.38],[62,7.472,2.132,1.26],[57,7.261,1.858,1.119],[47,6.56,1.184,1.026],
        [54,6.86,1.488,1.255],[65,7.95,1.93,1.534],[69,8.18,2.32,1.473]],
      [[120,7.62,2.36,1.4],[117,7.34,2.24,1.26],[105,6.56,1.528,1.25],[91,6.483,1.572,1.38],
        [90,6.96,1.695,1.37],[101,7.83,2.282,1.41],[106,8.135,2.81,1.38]],
      [[157,6.59,2.41,1.81],[146,6.54,2.14,1.45],[134,6.881,1.653,1.09],[147,7.12,1.455,.972],
        [155,7.29,1.74,1.041],[149,7.804,2.044,1.219],[142,8.108,2.92,1.442]],
      [[207,7.38,2.381,1.38],[199,7.297,1.978,1.24],[180,6.86,1.56,1.08],[181,6.616,1.43,1.168],
        [192,6.59,1.62,1.26],[200,7.18,2.06,1.49],[192,8.03,2.547,1.43]],
      [[247,6.89,2.51,1.73],[238,6.74,2.12,1.37],[221,6.83,1.52,1.171],[214,6.95,1.15,.972],
        [223,7.786,1.47,1.12],[240,8.01,2.21,1.34],[248,8.14,2.68,1.48]],
      [[279,6.22,2.63,1.76],[272,6.34,2.136,1.52],[260,6.008,1.697,1.31],[270,6.58,1.25,1.045],
        [283,7.06,1.711,1.16],[281,7.862,2.14,1.4],[287,8.09,2.66,1.346]]
    ];
    const heights=[-.95,-4.31,-8.54,-13.86,-19.442,-23.316,-26.46];
    for(const [sd,profile] of roots.entries()){
      const seg=3,N=14,count=(profile.length-1)*seg;
      const knot=i=>{
        const t=i/seg,j=Math.min(Math.floor(t),profile.length-2),f=t-j;
        const p=profile[j],a=profile[Math.max(j-1,0)],q=profile[j+1],b=profile[Math.min(profile.length-1,j+2)];
        const [theta,r,w,d]=p.map((v,k)=>v*(1-f)+q[k]*f+.5*f*(1-f)*((1-f)*(2*v-a[k]-q[k])+f*(2*q[k]-b[k]-v)));
        return [theta*D,r,w,d,heights[j]*(1-f)+heights[j+1]*f];
      };
      const rows=Array.from({length:count+1},(_,i)=>{
        const [t,r,w,d,z]=knot(i);
        return Array.from({length:N},(_,k)=>{
          const twist=k*TAU/N+.37*Math.sin(i*.45+sd),side=Math.sin(twist),out=Math.cos(twist);
          const bump=1+.058*Math.sin(k*2.713+sd)+.082*Math.cos(k*3.4+sd+i*.09);
          const pos=ledgeAt(t,r+d*out*bump,w*side*bump,z);
          const c=tint(sd%2?'#a57753':'#906448',
            .821+H(k,sd+37)*.24+.062*Math.cos(i*.76+k)+.108*out);
          return {pos,c};
        });
      });
      const delta=(a,b)=>unit(a[0]-b[0],a[1]-b[1],(a[2]-b[2])/ZK);
      for(let i=0;i<=count;i++)for(let k=0;k<N;k++){
        const a=delta(rows[i][(k+1)%N].pos,rows[i][(k+N-1)%N].pos);
        const b=delta(rows[Math.max(0,i-1)][k].pos,rows[Math.min(count,i+1)][k].pos);
        rows[i][k].n=unit(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]);
      }
      for(let i=0;i<count;i++)for(let k=0;k<N;k++){
        const j=(k+1)%N,a=rows[i][k],b=rows[i+1][k],c=rows[i+1][j],d=rows[i][j];
        skin(a,b,c);skin(a,c,d);
      }
      // 根脊由同一圈上的皮层隆起，收进两端；小根贴近木质部生长，根结处长出扇状板珊瑚。
      const at=(i,k,extra)=>{
        const x=rows[i][(k+N)%N];
        return x.pos.map((v,t)=>v+x.n[t]*extra*(t===2?ZK:1));
      };
      const tucked=(i,k)=>{
        const [t,r,,,z]=knot(i);
        return mix3(rows[i][(k+N)%N].pos,P(t,r,z),.386);
      };
      for(const j of sd%2?[-3,1]:[-1,2]){
        const begin=H(j,sd)>.39?1:4,end=H(j+12,sd)>.31?18:14;
        const strip=(i,side)=>{
          const f=(i-begin)/(end-begin),s=Math.sin(f*Math.PI);
          const width=.076+s*(.234+.15*Math.sin(i*.82+side+sd));
          const strength=s*(.097+.049*Math.cos(f*9+sd+j))-.014;
          return {mid:at(i,j,strength),edge:mix3(at(i,j,-.047),at(i,j+side,-.04),width)};
        };
        for(let i=begin;i<end;i++)for(const side of [-1,1]){
          const a=strip(i,side),b=strip(i+1,side);
          const col=tint(rows[i][(j+N)%N].c,side<0?.914:1.048);
          m.quad(a.mid,a.edge,b.edge,b.mid,col,M.bark);
        }
      }
      const sign=sd%2?-1:1;
      const curl=[tucked(7,0),at(9,0,-.109),at(11,sign,.075),at(12,2*sign,.118),
        at(14,3*sign,.09),at(16,4*sign,.038),tucked(17,5*sign)];
      rootLine(m,curl,.263,.049,sd%2?'#936846':'#886449',M.flat,6);
      if(sd%3!==2)rootLine(m,[curl[2],at(12,sign,.132),at(13,0,.081),at(14,-sign,.111),
        at(15,-sign,.036),tucked(16,-sign)],.143,.041,'#835e44',M.flat,5);
      // 由近处的根结取锚点，保证扇面最细的一端也埋进树中。
      const plate=(i,j,w,tone)=>{
        const [x,y,z]=at(i,j,-.189),t=Math.atan2(y-24,x-24);
        const a=[x,y,z],b=[x,y,z-w*.328];
        const rim=(k,depth)=>{
          const theta=t+(k-4)*.296,r=w*(.853+H(k,sd+i)*.19);
          return radial(x,y,theta,r*(1-.089*depth),z+w*(.273+.19*Math.sin(k*1.37+sd)-.213*depth));
        };
        for(let k=0;k<8;k++){
          const c=rim(k,0),d=rim(k+1,0),e=rim(k+1,1),f=rim(k,1);
          m.tri(a,c,d,tint(tone,.88+.14*H(k,sd)),M.flat);
          m.quad(c,d,e,f,'#c9a47f',M.flat);m.tri(b,e,f,tint(tone,.61),M.flat);
        }
      };
      const h=6+(sd*11)%7,face=sd%2?1:-1;
      plate(h,face,.686,'#bc8667');plate(h+1,face,.457,'#b97755');
      if(sd%3===0)plate(h-1,face-1,.486,'#deae79');
      const mount=at(h,-face,-.078),theta=Math.atan2(mount[1]-24,mount[0]-24);
      if(sd!==4&&sd!==1)fanReef(m,mount,theta+Math.PI*.41,1.47+H(sd,59)*1.23,sd+1);
      if(sd%3!==0)sponges(m,at(h+1,face,-.05),theta,1.36,21+sd);
      if(sd===2||sd===5||sd===7)waterPlant(m,...at(h,face,.046),1.891,sd+32,1);
    }
    // 水流卷来的石屑停在旧城徽龛的基座，上面附着扇贝和鹿角珊瑚。
    for(const [i,deg] of [-50,43,114,164,238,267].entries()){
      const t=deg*D,R=7.86,p=(s,z,d=0)=>P(t+s/R,R+d,z),h=-19.26+Math.sin(i*2.5)*1.055;
      const w=1.56, broken=i===1||i===3||i===5;
      for(const sign of [-1,1]){
        const [x,y]=p(sign*(w+.114),0);
        const fallen=broken&&sign===-1;
        pillar(m,x,y,FLOOR,fallen?h-3.5:h,.226,fallen);
        mound(m,x,y,FLOOR,.49,.46,.296,'#8d8877',M.soil,i+sign);
      }
      if(!broken){
        // 旧城纹章沿内壁残存。藤根占了拱廊，拱下仍能看出完整的铸铜罗盘和石座。
        const back=(s,z,d=0)=>ledgeAt(t,6.203+d,s,z);
        const q=[
          [-25.16,1.664,.51],[-23.047,1.587,.47],[-22.79,1.419,.132],
          [-18.246,1.42,.113],[-17.904,1.159,.086],[-17.43,.131,.046]
        ];
        for(let a=0;a+1<q.length;a++){
          const [z,u,d]=q[a],[z1,v,e]=q[a+1],col=a===1?jade:a===3?copper:a===0?'#7b7867':'#968f78';
          m.quad(back(-u,z,d),back(u,z,d),back(v,z1,e),back(-v,z1,e),col,M.stone);
          for(const side of [-1,1])m.quad(back(u*side,z,d),back(v*side,z1,e),back(v*side,z1,-2),back(u*side,z,-2),tint(col,.84),M.stone);
        }
        dial(m,(s,z,d)=>back(s,z,.135+d),-20.476,1.014,i===0?'tree':'star');
        const [ux,uy]=back(-.921,-23.017,.43);
        mound(m,ux,uy,-23.017,.372,.351,.197,'#6e8967',M.stone,88+i);
        waterPlant(m,ux,uy,-22.96,1.747,48+i,1);
        voussoirs(m,p,h,w,2.486,.232,.41,'#a89f86',11,h+3.17);
        for(let j=0;j<8;j++){
          const a=(j-4)*.46,b=a+.46;
          m.quad(p(a,h+3.18,-.58),p(b,h+3.18,-.58),p(b,h+3.18,.21),p(a,h+3.18,.21),'#a4997f',M.stone);
          m.quad(p(a,h+3.18,.21),p(b,h+3.18,.21),p(b,h+2.81,.21),p(a,h+2.81,.21),j%4===0?copper:jade,M.metal);
        }
        for(const d of [-1.19,.32,1.26]){
          const [x,y]=p(d,h+3.18,-.15);
          mound(m,x,y,h+3.18,.621,.423,.36,mist,M.soil,i+Math.floor(d*5));
          if(d<0)coral(m,x,y,h+3.35,1.72,33+i);
          else waterPlant(m,x,y,h+3.384,d===.32?2.67:1.38,81+i,d>.5);
        }
        const [x,y]=p(-.521,h+3.23,.054);
        shell(m,x,y,h+3.23,.54,t);
        rootLine(m,[p(-1.89,-6.912,-2.651),p(-1.58,-8.486,-.71),p(-1.696,-11.02,.12),
          p(-.95,h+3.31,.18),p(-.614,h+2.8,.2),p(.21,h+2.742,.153),p(1.43,h+2.085,-.212)],
          .385,.089,'#896245',M.flat,6);
      }else{
        const [u,v]=p(-.69,FLOOR,.28);
        reef(m,u,v,FLOOR,1.87,49+i*3);
        const [x,y]=p(.89,FLOOR,.26);
        waterPlant(m,x,y,FLOOR,2.613,49+i);
      }
    }
  }
  const UP={t0:48*D,t1:112*D,r0:12.5,r1:24.5,z:-21.5};
  const inUp=(u,v)=>{const [t,r]=polar(u,v);return t>=UP.t0 && t<=UP.t1 && r>UP.r0 && r<UP.r1;};
  const groundZ=(u,v)=>inUp(u,v)?UP.z:FLOOR;
  const STREETS=[-30,30,150,210,270].map(a=>a*D);
  const streetAt=(u,v)=>{
    const [t,r]=polar(u,v);
    if(r<11.35)return 'plaza';
    return Math.abs(r-19)<1.52 || STREETS.some(a=>Math.cos(t-a)>0&&Math.abs(Math.sin(t-a))*r<1.52) ? 'street':'block';
  };
  // 砌石街面按同心弧铺排，沿裂隙实际轮廓收口。上城的台阶不再埋在树根里。
  function basin(m) {
    const [cx,cy]=P(CRACK.t,CRACK.r,0), n=shoreN;
    const cave=t=>P(t,basR(t)-.68,CEIL), floor=t=>P(t,basR(t)-.66,FLOOR-.16);
    const kerb=(a,b,r,w,h,col,mat=M.stone)=>{
      const p=(t,d,z)=>P(t,r+d,z);
      m.quad(p(a,0,h),p(a,w,h),p(b,w,h),p(b,0,h),col,mat);
    };
    // 将地砖依次裁到晶洞十八边形外侧，断崖与裂隙孔沿逐点吻合。
    function tile(poly,col){
      const draw=verts=>{
        for(let j=1;j+1<verts.length;j++){
          const [A,B,C]=[verts[0],verts[j],verts[j+1]];
          if(Math.abs((B[0]-A[0])*(C[1]-A[1])-(C[0]-A[0])*(B[1]-A[1]))>1e-7)m.tri(A,B,C,col,M.stone);
        }
      };
      if(poly.every(([x,y])=>Math.hypot(x-cx,y-cy)>4.6)){draw(poly);return;}
      for(let k=0; k<18 && poly.length>2; k++){
        const t=(k+.5)*TAU/18, dist=p=>(p[0]-cx)*Math.cos(t)+(p[1]-cy)*Math.sin(t)-2.35*Math.cos(Math.PI/18);
        const inside=[],outside=[];
        for(let j=0;j<poly.length;j++){
          const a=poly[j], b=poly[(j+1)%poly.length], da=dist(a), db=dist(b);
          (da>0?outside:inside).push(a);
          if(da*db<0){
            const q=mix3(a,b,da/(da-db));
            inside.push(q);outside.push(q);
          }
        }
        draw(outside);poly=inside;
      }
    }
    const rings=[7.4,10.24,11.48,13.4,15.3,17.45,18.7,20.55,22.33,24.1];
    for(let i=0;i<n;i++){
      const a=i*TAU/n,b=(i+1)*TAU/n,t=(a+b)*.5;
      cliffFace(m,cave(a),cave(b),floor(b),floor(a),'#6c7369',M.rock);
      const point=(t,j)=>j===rings.length?P(t,basR(t)-.52,FLOOR):P(t,rings[j],FLOOR);
      for(let j=0;j<rings.length;j++){
        const r=(rings[j]+(rings[j+1]||25.5))*.5, [x,y]=P(t,r,0), s=streetAt(x,y);
        const shade=s==='block'?'#898675':s==='street'?'#b4ac93':'#c5b998';
        tile([point(a,j),point(a,j+1),point(b,j+1),point(b,j)],tint(shade,.945+.11*H(i,j)));
      }
      if(!inUp(...P(t,19,0))&&!STREETS.some(k=>Math.abs(angleDiff(t,k))<.086)){
        for(const r of [17.4,20.48])kerb(a,b,r,.14,FLOOR+.028,i%4?'#927f59':'#b0aa86',M.flat);
      }
      if(Math.abs(angleDiff(t,CRACK.t))>.25 && (t<UP.t0 || t>UP.t1)){
        kerb(a,b,11.22,.19,FLOOR+.037,i%3?'#708784':'#ba9f68',M.flat);
      }
    }
    for(let i=0;i<18;i++){
      const a=i*TAU/18,b=(i+1)*TAU/18,q=(t,r,z)=>radial(cx,cy,t,r,FLOOR+z),damaged=i===4||i===11;
      const h=damaged?.06:.19+.13*H(i,12);
      m.quad(q(a,2.35,h),q(a,2.68,h),q(b,2.68,h),q(b,2.35,h),i%4?'#ac987c':'#8fa681',M.rock);
      for(const r of [2.35,2.68])m.quad(q(a,r,0),q(b,r,0),q(b,r,h),q(a,r,h),'#806e54',M.rock);
    }
    // 弧形台地接到教堂。南立面下方留出中间三格，下方每级的立面接住上一级。
    const {t0,t1,r0,r1,z}=UP, A=82*D, G=.127;
    const ticks=[...Array.from({length:25},(_,i)=>t0+(t1-t0)*i/24),A-G,A+G].sort((a,b)=>a-b);
    function siding(a,b,c,d,i) {
      const lift=(p,z)=>[p[0],p[1],z];
      m.quad(lift(a,FLOOR-.12),lift(b,FLOOR-.12),lift(b,z-.28),lift(a,z-.28),i%3?'#ae9e88':'#a0937b',M.stone);
      m.quad(lift(c,z),lift(d,z),lift(b,z-.28),lift(a,z-.28),'#cdb996',M.stone);
    }
    for(let i=0;i+1<ticks.length;i++){
      const a=ticks[i],b=ticks[i+1],t=(a+b)/2;
      const B=P(a,r0,z),C=P(b,r0,z),E=P(a,r1,z),F=P(b,r1,z);
      m.quad(B,E,F,C,tint('#baaf96',.94+.1*H(i,90)),M.stone);
      siding(E,F,E,F,i);
      siding(B,C,B,C,i);
      if(Math.abs(t-A)<G || t>102*D)continue;
      const top=z+.36+H(i,9)*.11;
      m.quad(B,C,P(b,r0,top),P(a,r0,top),'#b0a18b',M.stone);
      kerb(a,b,r0,.28,top,'#dfcfa9');
      if(i%5===0) {
        const [x,y]=P(t,r0+.15,0);
        lathe(m,x,y,[[z,.23,'#c2b093'],[z+.93,.17,'#897352',M.metal],[z+1.1,0]],6);
      }
    }
    for(const t of [t0,t1]){
      const a=P(t,r0,z),b=P(t,r1,z);siding(a,b,a,b,0);
    }
    for(let i=0;i<10;i++){
      const z0=FLOOR+(z-FLOOR)*i/10,z1=z0+(z-FLOOR)/10;
      const r=10.2+(r0-10.2)*i/10, r2=r+(r0-10.2)/10;
      const p=(s,d,h)=>P(A+s*G,d,h);
      m.quad(p(-1,r,z1),p(-1,r2,z1),p(1,r2,z1),p(1,r,z1),i%3?'#cabda2':'#c3b18f',M.stone);
      m.quad(p(-1,r,z0),p(-1,r,z1),p(1,r,z1),p(1,r,z0),'#968c7a',M.stone);
      for(const s of [-1,1])m.quad(p(s,r,FLOOR),p(s,r2,FLOOR),p(s,r2,z1),p(s,r,z1),'#a29780',M.stone);
    }
  }

  /* ---------- 工具：转个角度画、尖拱窗、拱门 ---------- */
  const W = () => PP.isleModels && PP.isleModels.parts.warp;
  const rot = (m, u, v, yaw, fn, z = FLOOR) => { const w = W(); if (w) w(m, [u, v, z], yaw, 0, 0, fn); else fn(); };
  const GL = '#1f3540', TIM = '#4a3a2c';
  // 竖在 u = x 这面墙上（朝 +u）的一个窗：深色玻璃 + 窗框 + 十字窗棂 + 两扇百叶
  function win(m, x, v, z, w, h, shut) {
    m.box(x - 0.02, v - w / 2, z, x + 0.05, v + w / 2, z + h, GL, 0);
    m.box(x, v - w / 2 - 0.12, z - 0.12, x + 0.14, v + w / 2 + 0.12, z, '#d8ceb8', M.stone); m.box(x, v - w / 2 - 0.12, z + h, x + 0.12, v + w / 2 + 0.12, z + h + 0.12, TIM, M.plank);
    m.box(x + 0.02, v - 0.04, z, x + 0.09, v + 0.04, z + h, TIM, 0); m.box(x + 0.02, v - w / 2, z + h * 0.55, x + 0.09, v + w / 2, z + h * 0.55 + 0.07, TIM, 0);
    if (shut) for (const s of [-1, 1]) m.box(x + 0.02, v + s * (w / 2 + 0.05) - (s > 0 ? 0 : w * 0.45), z, x + 0.1, v + s * (w / 2 + 0.05) + (s > 0 ? w * 0.45 : 0), z + h, shut, M.plank);
  }
  // 尖拱（哥特式）窗：竖条 + 顶上一个尖


  /* ---------- 0.38 空心的墙、带洞的楼板、屋里的布置：水下古城的每栋房子都能游进去 ---------- */
  // 一面墙（ax 'u'：墙面垂直于 u，占 u∈[f0,f1]、沿 v 从 s0 到 s1；ax 'v' 反过来），opens 里每个 [s_a, s_b, z_a, z_b] 是一个真的洞（门、窗）
  function wall(m, ax, f0, f1, s0, s1, z0, z1, opens, col, mat) {
    // 保留墙内外两面和实际露出的窗台、窗楣、门侧。相邻墙块中间不再叠两层面。
    const p=(f,s,z)=>ax==='u'?[f,s,z]:[s,f,z];
    const windows=opens.map(([a,b,c,d])=>[Math.max(a,s0),Math.min(b,s1),Math.max(c,z0),Math.min(d,z1)])
      .filter(([a,b,c,d])=>b-a>.009&&d-c>.009);
    const cut=[...new Set([s0,s1,...windows.flatMap(([a,b])=>[a,b])])].sort((a,b)=>a-b);
    const vertical=(s,a,b)=>cliffFace(m,p(f0,s,a),p(f1,s,a),p(f1,s,b),p(f0,s,b),col,mat);
    const horizontal=(a,b,z)=>m.quad(p(f0,a,z),p(f1,a,z),p(f1,b,z),p(f0,b,z),col,mat);
    const joints=new Map();
    for(let i=0;i+1<cut.length;i++){
      const a=cut[i],b=cut[i+1],mid=(a+b)*.5;
      const gaps=windows.filter(([l,r])=>mid>l&&mid<r).sort((a,b)=>a[2]-b[2]);
      const draw=(c,d)=>{
        if(d-c<.017)return;
        for(const f of [f0,f1])cliffFace(m,p(f,a,c),p(f,b,c),p(f,b,d),p(f,a,d),col,mat);
        horizontal(a,b,c);horizontal(a,b,d);
        for(const side of [a,b]){
          if(!joints.has(side))joints.set(side,[]);
          joints.get(side).push(c,d);
        }
      };
      let h=z0;
      for(const [,,bot,top] of gaps){draw(h,bot);h=Math.max(h,top);}
      draw(h,z1);
    }
    for(const [s,edges] of joints){
      edges.sort((a,b)=>a-b);
      for(let i=0;i<edges.length;i+=2)if(edges[i+1]-edges[i]>.009)vertical(s,edges[i],edges[i+1]);
    }
  }
  // 一块楼板，中间开一个方洞（往上游的口子）
  function slab(m, u0, v0, u1, v1, z0, z1, hole, col, mat, top) {
    if(!hole){m.box(u0,v0,z0,u1,v1,z1,col,mat,top);return;}
    const [h0,g0,h1,g1]=hole;
    for(const z of [z0,z1]){
      const fill=(a,b,c,d)=>m.quad([a,b,z],[c,b,z],[c,d,z],[a,d,z],z===z1&&top||col,mat);
      fill(u0,v0,h0,v1);fill(h1,v0,u1,v1);fill(h0,v0,h1,g0);fill(h0,g1,h1,v1);
    }
    for(const [a,b,c,d] of [[u0,v0,u1,v1],hole]){
      for(const x of [a,c])m.quad([x,b,z0],[x,b,z1],[x,d,z1],[x,d,z0],col,mat);
      for(const y of [b,d])m.quad([a,y,z0],[a,y,z1],[c,y,z1],[c,y,z0],col,mat);
    }
  }
  // 窗框（没有玻璃了，鱼从窗洞里进进出出）+ 两扇百叶；x 是墙的外皮，朝 +u
  function winFrame(m, x, v, z, w, h, shut) { m.box(x - 0.02, v - w / 2 - 0.12, z - 0.14, x + 0.16, v + w / 2 + 0.12, z, '#d8ceb8', M.stone); m.box(x - 0.02, v - w / 2 - 0.12, z + h, x + 0.12, v + w / 2 + 0.12, z + h + 0.12, TIM, M.plank);
    for (const sd of [-1, 1]) m.box(x - 0.02, v + sd * (w / 2 + 0.06) - 0.06, z, x + 0.1, v + sd * (w / 2 + 0.06) + 0.06, z + h, TIM, M.plank);
    if (shut) for (const sd of [-1, 1]) {
      const y=v+sd*(w/2+.12);
      const p=(f,t,d=0)=>[x+.1+w*.3*f+.79*d,y+sd*(w*.38*f-.615*d),z+t*h];
      m.quad(p(0,0),p(1,0),p(1,1),p(0,1),shut,M.plank);
      m.quad(p(1,0),p(1,1),p(1,1,-.037),p(1,0,-.037),tint(shut,.66),M.plank);
      for(const t of [.158,.817]){
        m.quad(p(0,t,.007),p(.78,t,.007),p(.78,t+.072,.007),p(0,t+.072,.007),iron,M.metal);
        m.tri(p(.748,t,.008),p(.91,t+.036,.008),p(.748,t+.072,.008),copper,M.metal);
      }
      for(const t of [.281,.396,.511,.626]){
        m.quad(p(.11,t,.011),p(.89,t,.011),p(.89,t+.078,.003),p(.11,t+.078,.003),tint(shut,1.12),M.plank);
      }
    }
  }
  const metal = '#756344', copper = '#a68351', jade = '#57887f', bone = '#dfceb1', iron = '#465453';
  const lights = [];
  // 以门面局部横向、海拔、进深布置，平墙和弧墙都能沿着实际通行口架拱。
  function voussoirs(m,p,z,r,rise,thick,depth,col,n=11,cap=null) {
    const arc=(k,d,front)=>{
      const a=k*Math.PI/n;
      return p(-Math.cos(a)*(r+d),z+Math.sin(a)*(rise+d*ZK*.79),front);
    };
    for(let i=0;i<n;i++){
      const j=i+1, key=i*2===n-1, k=key?thick*1.22:thick, d=key?.145:.092;
      const hue = key ? '#ecd5aa' : i%3 ? col : tint(col,.91);
      m.quad(arc(i,0,d),arc(i,k,d),arc(j,k,d),arc(j,0,d),hue,M.stone);
      m.quad(arc(i,k,-depth),arc(i,0,-depth),arc(j,0,-depth),arc(j,k,-depth),hue,M.stone);
      m.quad(arc(i,0,d),arc(j,0,d),arc(j,0,-depth),arc(i,0,-depth),tint(col,.79),M.stone);
      m.quad(arc(i,k,d),arc(j,k,d),arc(j,k,-depth),arc(i,k,-depth),col,M.stone);
      if(cap!=null) {
        const top=(t,f)=>p(-Math.cos(t*Math.PI/n)*(r+k),cap,f);
        for(const f of [.01,-depth])m.quad(arc(i,k,f),arc(j,k,f),top(j,f),top(i,f),col,M.stone);
      }
      // 铜条沿拱脚弯到拱心，顶石保留凿口。
      m.quad(arc(i,.012,d+.012),arc(j,.012,d+.012),arc(j,.05,d+.012),arc(i,.05,d+.012),key?copper:jade,M.metal);
    }
  }
  function archFrame(m,x,y,z,w,h,col='#d0c6b0',thickness=.2) {
    const rise=Math.min(h*.22,w*.6), base=z+h-rise;
    for(const sign of [-1,1]){
      const b=y+sign*(w/2+.1);
      m.box(x-.31,b-.1,z,x+.075,b+.1,base,col,M.stone);
      m.box(x-.33,b-.133,z,x+.106,b+.133,z+.29,'#b0a189',M.stone);
      m.box(x-.33,b-.137,base-.19,x+.12,b+.137,base,bone,M.stone);
    }
    voussoirs(m,(s,Z,d)=>[x+d,y+s,Z],base,w*.5,rise,thickness,.29,col,9);
  }
  // 柱础、柱身、束环、柱头在同一圈顶点上转出。断柱的断面沿受力方向劈开。
  function pillar(m,x,y,z,top,r,broken=false) {
    const k=r/.29, shaft=broken?top:top-.83*k;
    const shape=[
      [z,r*1.51,'#a49882'],[z+.27*k,r*1.51,bone],[z+.42*k,r*1.14,jade,M.metal],
      [z+.53*k,r*1.14,'#beaf97'],[z+.74*k,r,'#decfb6'],[shaft,r*.81,'#ccb993']
    ];
    if(!broken)shape.push([shaft+.16*k,r*.97,jade,M.metal],[shaft+.27*k,r*.97,bone],
      [top-.17*k,r*1.46,'#cabcab'],[top,r*1.49,'#bfb6a2'],[top,0]);
    const sides=!broken&&r<.216?6:8;
    lathe(m,x,y,shape,sides,Math.PI/sides);
    if(broken) {
      const sd=H(x+top,y+82)*93, tilt=TAU*H(sd,3);
      const edge=(j,inner=0)=>{
        const t=(j+.5)*TAU/8,h=.075+.209*(.5+.5*Math.cos(t-tilt))+.196*H(j%8,sd);
        return radial(x,y,t,r*(inner?.59*H(sd,j%8+4)+.123:.81),top+k*(inner?h*.62:h));
      };
      // 断裂由冲击方向控制。边缘小块脱落，中心留一处向下的浅窝供水生附着物生长。
      const centre=[x,y,top+.093*k];
      for(let i=0;i<8;i++){
        const a=edge(i),b=edge(i+1),c=edge(i+1,1),d=edge(i,1);
        m.quad([a[0],a[1],top],[b[0],b[1],top],b,a,tint('#c7b697',.89+.15*H(sd,i)),M.rock);
        m.quad(a,b,c,d,i%3?'#b4af94':'#c1b292',M.rock);
        m.tri(d,c,centre,i%2?'#808f77':'#8b9477',M.rock);
      }
    } else for(let i=0;i<4;i++){
      const t=i*TAU/4,s=i%2?'#ae8a58':'#819589';
      const p=(a,f,h)=>radial(x,y,t+a,r*f,shaft+k*h);
      m.tri(p(-.38,1.38,.62),p(0,1.4,.67),p(0,.99,.18),s,M.metal);
      m.tri(p(.38,1.38,.62),p(0,.99,.18),p(0,1.4,.67),s,M.metal);
    }
  }
  // 旧钟、玫瑰窗与航海星盘按实际的纵横比例镶在墙中。钟停在淹城的那一刻。
  function dial(m,p,z,r,mode) {
    const clock=mode==='clock', rose=mode==='rose', n=clock?24:32;
    const q=(a,f,depth=.08)=>p(Math.cos(a)*r*f,z+Math.sin(a)*r*f*ZK,depth);
    const ring=(a,b,f,g,d,e,c,mat)=>m.quad(q(a,f,d),q(a,g,e),q(b,g,e),q(b,f,d),c,mat);
    for(let i=0;i<n;i++){
      const a=TAU*i/n,b=TAU*(i+1)/n;
      ring(a,b,.91,1,.105,.04,i%6?copper:jade,M.metal);
      ring(a,b,.84,.91,.068,.105,'#493d2e',M.metal);
      m.tri(q(a,.84,.066),q(b,.84,.066),p(0,z,.066),clock?'#ddcbae':rose?'#28526a':'#38605d',M.flat);
    }
    if(mode==='tree'){
      // 铜印上的老树城徽。树杈越过潮汐线，根须在叶冠下重新相接。
      const point=(s,h)=>p(s*r,z+r*h*ZK,.117);
      const ink='#d9b978';
      for(const sign of [-1,1]){
        const g=(s,h)=>point(s*sign,h);
        m.quad(g(0,.319),g(.057,.362),g(.117,-.356),g(0,-.395),ink,M.metal);
        for(let j=0;j<3;j++){
          const x=.21+j*.166,h=.243-.122*j;
          m.tri(g(.025,h-.324),g(x,h+.104),g(.052,h-.153),ink,M.metal);
          m.tri(g(.061,-.286),g(x,-.613+.059*j),g(.022,-.409),ink,M.metal);
        }
      }
      for(let j=-2;j<=2;j++){
        const x=j*.242,h=.52-.074*j*j;
        m.quad(point(x-.16,h),point(x,h+.183),point(x+.16,h),point(x,h-.148),'#eed492',M.metal);
      }
      return;
    }
    if(clock){
      for(let i=0;i<12;i++){
        const a=TAU*i/12;
        ring(a-.044,a+.044,i%3?.67:.57,.8,.083,.083,i%3?metal:iron,M.flat);
      }
      for(const [a,f] of [[2.56,.49],[1.18,.72]]){
        m.tri(q(a,f,.126),q(a+1.83,.06,.125),q(a-1.83,.06,.125),'#2c3439',M.metal);
        m.tri(q(a,-.18,.127),q(a+1.83,.06,.125),q(a-1.83,.06,.125),'#2c3439',M.metal);
      }
    } else for(let i=0;i<8;i++){
      const a=TAU*i/8, end=q(a,i%2&&!rose?.58:.792,.094), center=p(0,z,.098);
      m.tri(q(a-.31,.49,.092),end,center,rose?i%2?'#bd6252':'#e0b471':'#dcc492',M.flat);
      m.tri(q(a+.31,.49,.092),center,end,rose?i%2?'#d58b63':'#709e95':'#a49170',M.metal);
      if(rose)ring(a-.04,a+.04,.18,.84,.095,.097,'#dfb973',M.metal);
    }
    for(let i=0;i<10;i++)m.tri(q(i*TAU/10,.108,.132),q((i+1)*TAU/10,.108,.132),p(0,z,.171),rose?'#f2c797':copper,M.metal);
  }
  function lantern(m,x,y,z,cool=false) {
    const c=cool?'#80d2cc':'#ffc370',cap=cool?'#517e7e':'#5c675b';
    lathe(m,x,y,[[z-.79,.05,iron,M.metal],[z-.47,.31,copper,M.metal],[z-.38,.315,c,M.glow],
      [z+.17,.32,c,M.glow],[z+.29,.27,metal,M.metal],[z+.34,.394,cap,M.metal],
      [z+.47,.28,cap,M.metal],[z+.69,.081,copper,M.metal],[z+.8,0]],6,Math.PI/6);
    for(let j=0;j<6;j++){
      const [u,v]=radial(x,y,(j+.5)*TAU/6,.308,z);
      m.stem([u,v,z-.43],[u,v,z+.34],.024,.021,iron,M.metal,3);
    }
    lights.push([x,y,z,cool?-.9:1.55]);
  }
  const HOMES = []; // 水生动物在城里的家：{u,v,z,kind}，dyn 里按这个画会动的小动物
  /* 屋里的布置：x0..x1 × y0..y1 是屋里地面，zf 地板高，hh 屋高；keep 是要空着的地方（门口、往上游的洞）。
     都是沉在水里很多年的样子：家具长苔、有的倒了，墙角积沙、长水草；再给小动物留个窝。toW 把屋里的点换成世界坐标（登记小动物的家） */
  // 贴地淤泥和苔膜的小堆。底面埋入台面，省掉旧球体在两极形成的重合点。
  function patina(m,[x,y,z],r,h,sd) {
    mound(m,x,y,z,r,r*(.64+.31*H(sd,63)),h,sd%2?'#788962':'#698577',M.soil,sd);
  }
  function room(m, x0, y0, x1, y1, zf, hh, kind, sd, keep, toW, hatch=null) {
    const R = (i) => H(sd, i), free = (a, b, c, d) => !keep.some(([p, q, r, t]) => a < r && c > p && b < t && d > q), W = x1 - x0, D = y1 - y0, wd = '#7a5a3e', wd2 = '#6a4c34', mossy = '#6f8a4a';
    const homes = (x, y, z, k) => { if (toW) { const w = toW(x, y, z); HOMES.push({ u: w[0], v: w[1], z: w[2], kind: k, sd: sd + HOMES.length }); } };
    // 地面：沙一层（墙脚堆得厚一点）、几块散落的瓦片和小石子
    // 二层的沙与下方横梁都必须留出楼梯井，整片薄板也会进入碰撞体素。
    if (hatch)
      slab(m,x0,y0,x1,y1,zf,zf+.04,hatch,'#b8a888',M.soil);
    else m.box(x0,y0,zf,x1,y1,zf+.04,'#b8a888',M.soil);
    for (let i=0;i<4;i++) {
      const x=x0+.3+R(i)*(W-.6),y=y0+.3+R(i+9)*(D-.6);
      if(free(x-.2,y-.2,x+.2,y+.2))mound(m,x,y,zf+.04,.12+R(i+3)*.12,.135,.075,['#9a9284','#8a8274','#a8a092'][i%3],M.rock,sd+i,5);
    }
    if(free(x0,y0,x0+.6,y1))m.quad([x0,y0,zf+.35],[x0,y1,zf+.35],[x0+.6,y1,zf+.04],[x0+.6,y0,zf+.04],'#c4b490',M.soil);
    const tbl = (x, y, w2, d2, h2) => { m.box(x - w2 / 2, y - d2 / 2, zf + h2 - 0.08, x + w2 / 2, y + d2 / 2, zf + h2, wd, M.plank); for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) m.box(x + dx * (w2 / 2 - 0.08) - 0.04, y + dy * (d2 / 2 - 0.08) - 0.04, zf, x + dx * (w2 / 2 - 0.08) + 0.04, y + dy * (d2 / 2 - 0.08) + 0.04, zf + h2 - 0.08, wd2, M.plank); };
    const chair = (x, y, fall) => { if (fall) { m.box(x - 0.2, y - 0.2, zf, x + 0.2, y + 0.2, zf + 0.06, wd, M.plank); m.box(x + 0.2, y - 0.2, zf, x + 0.26, y + 0.2, zf + 0.06, wd2, M.plank); m.box(x - 0.2, y - 0.2, zf + 0.06, x - 0.14, y + 0.2, zf + 0.5, wd2, M.plank); return; } m.box(x - 0.2, y - 0.2, zf + 0.42, x + 0.2, y + 0.2, zf + 0.48, wd, M.plank); for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) m.box(x + dx * 0.16 - 0.03, y + dy * 0.16 - 0.03, zf, x + dx * 0.16 + 0.03, y + dy * 0.16 + 0.03, zf + 0.42, wd2, M.plank); m.box(x - 0.2, y + 0.16, zf + 0.48, x + 0.2, y + 0.2, zf + 0.95, wd2, M.plank); };
    const jar=(x,y,z,r,col)=>{
      const row=[[0,.64,col],[.46,.93,col],[1.12,1,bone],[1.29,.95,col],
        [1.68,.526,jade],[1.86,.591,bone],[1.86,.392,iron],[1.59,0]];
      lathe(m,x,y,row.map(([h,w,c])=>[z+r*h,w*r,c,M.flat]),6,x+y);
    };
    const shelf = (x, y, along) => { const L = Math.min(1.6, (along ? W : D) - 0.6), [a0, b0, a1, b1] = along ? [x - L / 2, y - 0.18, x + L / 2, y + 0.18] : [x - 0.18, y - L / 2, x + 0.18, y + L / 2]; for (let i = 0; i < 3; i++) m.box(a0, b0, zf + 0.5 + i * 0.55, a1, b1, zf + 0.56 + i * 0.55, wd, M.plank); for (const [p, q] of [[a0, b0], [a1, b1]]) m.box(p - 0.03, q - 0.03, zf, p + 0.03, q + 0.03, zf + 1.7, wd2, M.plank);
      for (let i = 0; i < 5; i++) { const t = (i + 0.5) / 5, px = along ? a0 + (a1 - a0) * t : x, py = along ? y : b0 + (b1 - b0) * t, lvl = Math.floor(R(i + 20) * 3); if (R(i + 30) < 0.75) jar(px, py, zf + 0.56 + lvl * 0.55, 0.09 + R(i + 40) * 0.05, ['#a86a4a', '#5a7a8a', '#8a8a6a', '#c8b898'][i % 4]); } };
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    if(kind==='bed'){
      // 井口占用进门左边的墙角。旧床也选在这里，逐间判断后所有卧房都落了空。
      const bx=x0+.153,by=y1-1.312;
      if(free(bx,by,bx+2,by+1.1)){
        m.box(bx,by,zf,bx+2,by+1.1,zf+.35,wd,M.plank);
        m.box(bx+.05,by+.05,zf+.35,bx+1.95,by+1.05,zf+.492,sd%2?'#718b83':'#916156',M.cloth);
        m.box(bx-.05,by,zf,bx+.08,by+1.1,zf+1,wd2,M.plank);
        mound(m,bx+.34,by+.55,zf+.487,.248,.417,.171,'#cec2a1',M.cloth,sd,8);
        for(const d of [.62,1.697,1.816])m.quad([bx+d,by+.047,zf+.504],[bx+d+.049,by+.047,zf+.504],
          [bx+d+.049,by+1.043,zf+.504],[bx+d,by+1.043,zf+.504],'#e5c997',M.cloth);
        for(const x of [bx+.012,bx+1.97])for(const y of [by+.04,by+1.06]){
          const h=zf+(x<bx+.1?1.036:.62);
          m.box(x-.053,y-.051,zf,x+.053,y+.051,h,wd2,M.plank);
          m.cyl(x,y,h,h+.078,.075,.051,copper,M.metal,6);
        }
        // 缝线和补丁压在床面上。苔斑长在靠墙的木框，床心留给龟。
        for(const d of [.827,1.126,1.425]){
          const p=(a,b)=>[bx+d+a,by+.53+b,zf+.507];
          m.quad(p(-.108,0),p(0,-.154),p(.108,0),p(0,.154),sd%2?'#8caea6':'#d38c70',M.cloth);
        }
        patina(m,[bx+.021,by+.777,zf+1],.069,.071,sd+3);
        homes(bx+1,by+.55,zf+.62,'turtle');
      }
      const kx = x1 - 0.5, ky = y0 + 0.3; if (free(kx - 0.35, ky - 0.25, kx + 0.35, ky + 0.25)) { m.box(kx - 0.35, ky - 0.22, zf, kx + 0.35, ky + 0.22, zf + 0.45, '#8a5a34', M.plank); m.box(kx - 0.37, ky - 0.24, zf + 0.42, kx + 0.37, ky + 0.24, zf + 0.5, '#6a4a2a', M.plank); m.box(kx - 0.05, ky - 0.25, zf + 0.25, kx + 0.05, ky - 0.23, zf + 0.38, '#c8a858', M.metal); } }
    else if (kind === 'shop') {
      // 旧柜台横在入口和梯井之间，常被整件跳过。靠着有窗的侧墙安放，陶罐鳞状排列。
      const a=x0+.228,b=y1-.721;
      if(free(a,b,a+1.921,b+.582)){
        m.box(a,b,zf,a+1.921,b+.582,zf+.78,wd,M.plank);
        m.box(a-.04,b-.043,zf+.774,a+1.958,b+.609,zf+.898,wd2,M.plank);
        for(let i=0;i<4;i++){
          const x=a+.243+i*.474;
          m.quad([x-.194,b-.008,zf+.15],[x+.194,b-.008,zf+.15],
            [x+.194,b-.008,zf+.69],[x-.194,b-.008,zf+.69],'#637268',M.plank);
          m.quad([x-.071,b-.015,zf+.446],[x+.071,b-.015,zf+.446],
            [x+.071,b-.015,zf+.531],[x-.071,b-.015,zf+.531],copper,M.metal);
          jar(x,b+.243+(i%2)*.1,zf+.898,.119+H(sd,i)*.094,['#a86a4a','#5a7a8a','#c8b898','#6b8767'][i]);
        }
      }
      if(free(x0,cy-.85,x0+.5,cy+.85))shelf(x0 + 0.25, cy, false); for (let i = 0; i < 2; i++) { const x = x1 - 0.5, y = y0 + 0.5 + i * 0.75; if (free(x - 0.3, y - 0.3, x + 0.3, y + 0.3)) { m.box(x - 0.3, y - 0.3, zf, x + 0.3, y + 0.3, zf + 0.55, '#9a7a52', M.plank); homes(x, y, zf + 0.6, 'snail'); } } }
    else { // 普通人家：桌椅、壁炉、架子、木桶
      if (free(cx - 0.7, cy - 0.45, cx + 0.7, cy + 0.45)) { tbl(cx, cy, 1.2, 0.8, 0.75); chair(cx - 0.75, cy, false); chair(cx + 0.8, cy + 0.2, true); jar(cx + 0.2, cy - 0.1, zf + 0.75, 0.1, '#a87a5a'); patina(m,[cx - 0.25, cy + 0.15, zf + 0.75], 0.3, 0.1, sd + 5); homes(cx, cy, zf + 0.25, 'crab'); }
      if (free(x0, cy - 0.7, x0 + 0.6, cy + 0.7)) { m.box(x0, cy - 0.7, zf, x0 + 0.5, cy + 0.7, zf + 1.6, '#a89c86', M.stone); m.box(x0 + 0.45, cy - 0.45, zf + 0.05, x0 + 0.52, cy + 0.45, zf + 0.9, '#2a2420', 0); m.box(x0, cy - 0.8, zf + 1.6, x0 + 0.65, cy + 0.8, zf + 1.72, '#8a7e6a', M.stone); homes(x0 + 0.7, cy, zf + 0.3, 'loach'); } // 壁炉：里头住着一条泥鳅
      shelf(cx, y1 - 0.25, true); const bx = x1 - 0.45, by = y1 - 0.45; if (free(bx - 0.3, by - 0.3, bx + 0.3, by + 0.3)) { m.cyl(bx, by, zf, zf + 0.8, 0.3, 0.3, '#8a6a46', M.plank, 10); m.cyl(bx, by, zf + 0.15, zf + 0.22, 0.32, 0.32, '#5a5048', M.metal, 10); m.cyl(bx, by, zf + 0.6, zf + 0.67, 0.32, 0.32, '#5a5048', M.metal, 10); homes(bx, by, zf + 1.0, 'snail'); } }
    // 自然：墙角的水草（会摆、能穿过）、一两团苔、给鱼的窝
    const sw0 = m.sway; m.sway = 0.8; for (let i = 0; i < 2; i++) { const x = i ? x1 - 0.3 : x0 + 0.3, y = i ? y0 + 0.3 : y1 - 0.3; if (!free(x - 0.3, y - 0.3, x + 0.3, y + 0.3)) continue; for (let j = 0; j < 7; j++) { const a = R(j + 50 + i * 9) * 6.28, h2 = hh * (0.35 + R(j + 60) * 0.45), x2 = x + Math.cos(a) * 0.15, y2 = y + Math.sin(a) * 0.15; m.quad([x2 - 0.04, y2, zf], [x2 + 0.04, y2, zf], [x2 + 0.06 + Math.cos(a) * 0.2, y2 + Math.sin(a) * 0.2, zf + h2], [x2 + Math.cos(a) * 0.2, y2 + Math.sin(a) * 0.2, zf + h2], ['#4a7a3a', '#5a8a42', '#6a9a4a'][j % 3], M.leaf); } } m.sway = sw0;
    patina(m,[x1 - 0.35, y0 + 0.35, zf], 0.35 + R(70) * 0.2, 0.14, sd + 9);
    homes(cx + (R(80) - 0.5) * W * 0.4, cy + (R(81) - 0.5) * D * 0.4, zf + hh * 0.5, 'fish');
  }
  /* ---------- 半木结构的民居（中世纪欧洲小镇） ----------
     石头砌的底层（拱门、小窗）；上面一两层是木筋墙（深色木条：立柱、横梁、斜撑，中间刷灰泥），每层往街上挑出去一点；
     很陡的屋顶（石板或红瓦），屋面上一个老虎窗，山墙上一根石头烟囱；有的门口挂着店铺招牌。塌了的只剩半截墙。正面（朝街）是 +u 那面。
     0.38：房子是空心的——门洞、窗洞都是真的，每层楼板靠里的角上开一个方洞往上游，屋里有家具、沙、水草和住在里面的小动物 */
  const PLAST = ['#e6dcc4', '#e8d6b4', '#dcd2bc', '#efe2c6', '#d8c8a8'], ROOF = ['#5e7890', '#546c84', '#a86a52', '#94604c', '#66788a'], SHUT = ['#5a7a6a', '#8a5a4a', '#5a6a8a', '#7a6a4a'];
  function mHouse(m, u, v, yaw, w, d, fl, k, broken, z0) {
    const cyw = Math.cos(yaw), syw = Math.sin(yaw), toW = (x, y, z) => { const dx = x - u, dy = y - v; return [u + dx * cyw - dy * syw, v + dx * syw + dy * cyw, z]; };
    rot(m, u, v, yaw, () => { const a = u - d / 2, c = u + d / 2, b = v - w / 2, e = v + w / 2, G = 3.6, F = 3.2, T = 0.28, pl = PLAST[k % PLAST.length], st = H(k, 5) < 0.5 ? '#c4b9a2' : '#b9ae98', zf = z0 + 0.5;
      m.box(a - 0.15, b - 0.15, z0, c + 0.15, e + 0.15, zf, '#a39985', M.stone); // 台基 = 一楼地面
      // 圆拱留足上浮余量，较薄的顶石刚好压在挑檐梁下方。
      const dv = v + (H(k, 6) - 0.5) * w * 0.3, door = [dv - .81, dv + .81, zf - .01, zf + 2.62], hole = [a + T + 0.15, b + T + 0.15, a + T + 1.85, b + T + 1.85];
      const gw = w > 4.2 ? [-1, 1].map((sd) => [v + sd * w * 0.32 - 0.38, v + sd * w * 0.32 + 0.38, zf + 0.95, zf + 2.0]).filter((o) => o[1] < door[0] || o[0] > door[1]) : [];
      wall(m, 'u', c - T, c, b, e, z0, z0 + G, [door, ...gw], st, M.stone); wall(m, 'u', a, a + T, b, e, z0, z0 + G, [[v - 0.38, v + 0.38, zf + 1.0, zf + 1.9]], st, M.stone);
      wall(m, 'v', b, b + T, a + T, c - T, z0, z0 + G, [[u - 0.35, u + 0.35, zf + 1.0, zf + 1.9]], st, M.stone); wall(m, 'v', e - T, e, a + T, c - T, z0, z0 + G, [[u + 0.2, u + 0.9, zf + 1.0, zf + 1.9]], st, M.stone);
      archFrame(m,c,dv,zf,door[1]-door[0],door[3]-zf,bone,.105);
      for (const o of gw) winFrame(m, c, (o[0] + o[1]) / 2, o[2], o[1] - o[0], o[3] - o[2], null);
      const kinds = ['home', 'shop', 'home', 'bed'], top = broken ? Math.max(1, Math.floor(fl * 0.5)) : fl, keepDoor = [c - 1.3, door[0] - 0.2, c, door[1] + 0.2];
      // 门槛、竖井和楼层供实测及地图共用。位置在计算朝向后登记。
      const hx=(hole[0]+hole[2])*.5,hy=(hole[1]+hole[3])*.5;
      HOUSES.push({u,v,yaw,w,d,broken,door:toW(c,dv,zf),hatch:toW(hx,hy,zf),
        levels:[zf,...Array.from({length:top},(_,i)=>z0+G+i*F+.06)]});
      room(m, a + T, b + T, c - T, e - T, zf, G - 0.5, kinds[k % 4] === 'bed' ? 'home' : kinds[k % 4], k * 13 + 1, [keepDoor, top > 0 ? hole : [0, 0, 0, 0]], toW);
      let z = z0 + G, j = 0.35;
      for (let f = 0; f < top; f++) { const A = a - j * 0.3, C = c + j * (f + 1), B = b - j * 0.25 * (f + 1), E = e + j * 0.25 * (f + 1);
        slab(m, A, B, C, E, z - 0.15, z + 0.06, hole, '#7a5c40', M.plank); // 楼板（角上一个洞往上游）
        slab(m,A-.05,B-.05,C+.05,E+.05,z-.25,z-.1,hole,TIM,M.plank);
        for (const [x2, y2] of [[hole[0] + 0.1, hole[1] - 0.02]]) { m.box(x2, y2, z - G + 0.5, x2 + 0.06, y2 + 0.06, z + 0.06, '#6a4a30', M.plank); m.box(x2 + 1.5, y2, z - G + 0.5, x2 + 1.56, y2 + 0.06, z + 0.06, '#6a4a30', M.plank); for (let r2 = 0; r2 < 5; r2++) m.box(x2, y2, z - G + 1.0 + r2 * 0.55, x2 + 1.56, y2 + 0.06, z - G + 1.06 + r2 * 0.55, '#7a5a3a', M.plank); } // 靠着墙的梯子（游泳用不着，看着像以前有人住）
        const wz = z + F * 0.5, fw = [-1, 1].map((sd) => [v + sd * (E - B) * 0.25 - 0.45, v + sd * (E - B) * 0.25 + 0.45, wz, wz + 1.25]);
        wall(m, 'u', C - T, C, B, E, z + 0.06, z + F, fw, pl, M.plaster); wall(m, 'u', A, A + T, B, E, z + 0.06, z + F, [[v - 0.4, v + 0.4, wz, wz + 1.1]], pl, M.plaster);
        wall(m, 'v', B, B + T, A + T, C - T, z + 0.06, z + F, [[(A + C) / 2 - 0.4, (A + C) / 2 + 0.4, wz, wz + 1.1]], pl, M.plaster); wall(m, 'v', E - T, E, A + T, C - T, z + 0.06, z + F, [[(A + C) / 2 + 0.1, (A + C) / 2 + 0.9, wz, wz + 1.1]], pl, M.plaster);
        for (const y of [B, (B + E) / 2, E]) m.box(C - 0.02, y - 0.09, z, C + 0.08, y + 0.09, z + F, TIM, M.plank); // 立柱（避开窗洞）
        for (let x = A; x <= C + 0.01; x += (C - A) / 3) for (const y of [B, E]) m.box(x - 0.09, y - (y === B ? 0.08 : 0.02), z, x + 0.09, y + (y === B ? 0.02 : 0.08), z + F, TIM, M.plank);
        m.box(C - 0.02, B, z + F * 0.42 - 0.06, C + 0.08, E, z + F * 0.42, TIM, M.plank); m.box(C - 0.02, B, z + F - 0.12, C + 0.08, E, z + F, TIM, M.plank);
        for(const s of [-1,1]){
          const w=(E-B)*.5,top=z+F*.42;
          const p=(d,h)=>[C+.067,v+d*s,h];
          m.quad(p(w,z+.067),p(w-.181,z+.067),p(w*.5-.079,top),p(w*.5+.117,top),TIM,M.plank);
          m.stem([A+T-.025,v+s*.473,z+1.66],[A+T-.025,v+s*.473,z+2.779],.036,.036,TIM,M.plank,4);
          m.stem([A+T-.025,v+s*.473,z+1.62],[A+T-.025,v,z+1.62],.039,.039,'#957254',M.plank,4);
        }
        for (const o of fw) winFrame(m, C, (o[0] + o[1]) / 2, o[2], o[1] - o[0], o[3] - o[2], SHUT[(k + f) % SHUT.length]);
        room(m, A + T, B + T, C - T, E - T, z + 0.06, F - 0.2, f === top - 1 ? 'bed' : kinds[(k + f + 1) % 4], k * 13 + f + 2, [hole, [hole[0] - 0.2, hole[1] - 0.2, hole[2] + 0.2, hole[3] + 0.2]], toW,hole);
        z += F; }
      const A = a - j * 0.3, C = c + j * top, B = b - j * 0.25 * top, E = e + j * 0.25 * top;
      if (!broken) { const rh = (E - B) * 0.85, rc = ROOF[k % ROOF.length];
        m.box(A, B, z - 0.15, C, E, z + 0.05, '#7a5c40', M.plank); // 顶层的天花板
        m.gable(A - 0.3, B - 0.35, C + 0.4, E + 0.35, z, rh, 'u', rc, M.tile, 0.35, pl, M.plaster);
        // 旧顶窗藏在不透明屋脊里。把木格采光口开在临街山墙，斜撑一起落在过梁上。
        const x=C+.406;
        win(m,x,v,z+rh*.184,.93,1.25,SHUT[k%SHUT.length]);
        for(const side of [-1,1]){
          const foot=[x+.122,v+side*(E-B)*.439,z+.103],mid=[x+.122,v+side*.53,z+rh*.676];
          m.stem(foot,mid,.068,.071,TIM,M.plank,4);
          m.stem(foot,[x+.122,v,z+.103],.083,.083,TIM,M.plank,4);
        }
        if(k===3)hangingWeed(m,[C+.841,E-.14,z-.35],.59,1.976,41);
        const cy = H(k, 9) < 0.5 ? B + 0.9 : E - 0.9; m.box(a + 0.6, cy - 0.45, z, a + 1.5, cy + 0.45, z + rh + 1.4, '#a89c86', M.stone); m.box(a + 0.5, cy - 0.55, z + rh + 1.4, a + 1.6, cy + 0.55, z + rh + 1.7, '#8f8472', M.stone);
        if(H(k,10)<.7){
          patina(m,[a+.83,cy,z+rh+1.7],.32,.21,k);
          waterPlant(m,a+.83,cy,z+rh+1.75,1.07,k+30,1);
        }
      }
      else {
        // 旧塌石的中心会滚到门口。留在后墙和窗脚的两小堆不挤占进屋、掉头和上楼的通道。
        for(const [i,[x,y,r]] of [[a+.666,e-.747,.364],[a+1.116,e-.537,.227],[c-.728,b+.62,.31]].entries()){
          mound(m,x,y,zf+.033,r,r*.752,r*.75,i===1?'#b39774':'#9a8f7c',M.rock,k+i);
        }
      }
      // 斑驳的木店招挂在门侧实墙，不再伸到门槛。鱼、帆和星纹对应不同街巷。
      const sv=dv,d0=z0+4.399,P=(s,h,f=0)=>[c+.513+f,sv+s,d0+h];
      const wood=k===1?'#497c7d':k===4?'#686a80':'#896041';
      m.box(c+.334,sv-.35,d0-.684,c+.504,sv+.35,d0+.683,wood,M.plank);
      m.quad(P(-.328,-.596),P(.328,-.596),P(.328,.596),P(-.328,.596),tint(wood,.78),M.flat);
      for(const h of [-.628,.628])m.stem(P(-.363,h),P(.363,h),.028,.028,copper,M.metal,4);
      if(k===1||k===3){
        m.tri(P(-.246,0,.017),P(.097,.271,.017),P(.097,-.274,.017),bone,M.flat);
        m.tri(P(.045,0,.019),P(.236,.316,.019),P(.236,-.316,.019),'#e9b064',M.flat);
      }else if(k===2){
        m.tri(P(0,.467,.017),P(-.253,-.106,.017),P(0,-.1,.017),bone,M.flat);
        m.tri(P(.049,.3,.017),P(.253,-.106,.017),P(.049,-.1,.017),jade,M.flat);
        m.quad(P(-.262,-.159,.017),P(.252,-.159,.017),P(.177,-.319,.017),P(-.14,-.319,.017),bone,M.flat);
      }else{
        for(let j=0;j<8;j++){
          const point=(k,d)=>P(.268*Math.cos(k*TAU/8)*d,.48*Math.sin(k*TAU/8)*d,.02);
          m.tri(point(j-.782,.351),point(j,j%2?.762:1),point(j+.782,.351),j%2?jade:bone,M.flat);
        }
      }
      if(broken){
        const p=(s,h)=>[C-.062,v+s,z+h],lean=k===0?-1:1;
        const s=lean*(w*.491),base=p(s,-.033);
        rootLine(m,[base,p(s*.75,.94),p(s*.391,1.693)],.142,.068,'#75533c',M.plank,5);
        m.stem(p(s*.421,1.629),p(s*.282,1.989),.074,.011,'#896548',M.plank,4);
        hangingWeed(m,base,lean*1.189,2.46,k+3);
      }
    },z0);
  }
  // 街角的五户人家。位置、进深和门向一起设计，避免方形房间的后角伸过城墙、台地或相邻屋檐。
  const HOUSES = [];
  const LM2 = { cath: [82, 18.5], hall: [-14, 20], keep: [205, 17.5], mkt: [-20, 14.6], clock: [-112, 21.5], obs: [115, 23.5], bridge: [150, 15.5], gate: [90, 25] };
  const lm = (k) => P(LM2[k][0] * D, LM2[k][1], 0);
  function houses(m) {
    HOUSES.length=0;
    // 方位、离树心距离、正门方向、面宽、进深、楼上层数、是否坍塌。
    const rows=[
      [39,19.26,-42,4.79,4.26,1,true],
      [17,22.16,197,4.55,4.20,1,false],
      [170,21.97,-10,4.99,4.20,1,true],
      [-60.4,22.23,119.6,4.35,4.12,1,false],
      [-42.4,21.79,137.6,4.44,4.12,2,false]
    ];
    for(const [k,[a,r,f,w,d,n,broken]] of rows.entries()){
      const [u,v]=P(a*D,r,0);
      mHouse(m,u,v,f*D,w,d,n,k,broken,groundZ(u,v));
    }
  }
  // 档案中提到的银烛台来自这里。通道留在石凳之间，侧廊的真拱与上面的肋骨在同一跨落地。
  function bell(m,x,y,z,k=1){
    const a=(h,r,c)=>[z+h*k,r*k,c,M.metal];
    lathe(m,x,y,[a(-.99,.53,'#806332'),a(-.87,.56,'#b98f4a'),a(-.77,.48,'#9f8352'),a(-.52,.38,'#8a7249'),
      a(.33,.291,'#a9864b'),a(.49,.28,'#be9f5a'),a(.71,.13,metal),a(.83,.078,copper),a(1.05,.07)],12);
    m.stem([x,y,z-k*.39],[x,y,z-k*1.28],k*.054,k*.061,metal,M.metal,6);
    lathe(m,x,y,[a(-1.44,0,copper),a(-1.27,.115,copper),a(-1.09,.038)],6);
  }
  function cathedral(m){
    const [u,v]=lm('cath'),a=LM2.cath[0]*D+Math.PI,z=UP.z;
    const world=(x,y)=>[u+x*Math.cos(a)-y*Math.sin(a),v+x*Math.sin(a)+y*Math.cos(a)];
    const home=(x,y,h,kind,sd)=>{const [u,v]=world(x,y);HOMES.push({u,v,z:h,kind,sd});};
    const begin=lights.length,offset=[m.ox,m.oy,m.oz];
    m.at(u,v,0);
    rot(m,0,0,a,()=>{
      const front=3.73, back=-3.16, nave=2.36, outer=4.17, high=z+10.77, roof=z+14.38;
      const bays=[-2.04,0,2.04], cream='#d0c0a5', ash='#b1a08c', tile='#476b77', wood='#714735';
      m.box(back,-outer,z-.18,front,outer,z+.097,cream,M.stone);
      for(const side of [-1,1]){
        const p=(x,w,h)=>[x,side*w,h],lo=y=>side*y-(side>0?.3:0);
        // 真窗与外扶壁分跨放置，避免原先的扶壁正好封住窗口。
        wall(m,'v',lo(outer),lo(outer)+.3,back,2.07,z+.09,z+6.1,
          [-2.01,-.09,1.49].map(x=>[x-.41,x+.41,z+1.86,z+4.86]),ash,M.stone);
        wall(m,'v',lo(nave),lo(nave)+.3,back,front,z+.09,high,
          bays.flatMap(x=>[[x-.80,x+.8,z,z+5.25],[x-.43,x+.43,z+7.52,z+9.95]]),cream,M.stone);
        for(const x of bays){
          const frame=(s,h,d)=>[x+s,side*(nave-.3-d),h];
          voussoirs(m,frame,z+3.49,.8,1.76,.16,.31,cream,11,z+5.82);
          for(const dx of [-.46,.46])m.stem(frame(dx,z+7.53,.04),frame(dx,z+9.98,.04),.051,.043,copper,M.metal,4);
          m.stem(frame(-.54,z+7.48,.038),frame(.54,z+7.48,.038),.064,.07,ash,M.stone,5);
        }
        m.quad(p(back,nave,z+7.36),p(2.13,nave,z+7.36),p(2.13,outer+.15,z+6.04),p(back,outer+.15,z+6.04),tile,M.tile);
        for(const [j,x] of [-3.045,-1.02,1.02,3.06].entries()){
          pillar(m,x,side*(nave-.32),z+.09,z+3.62,.15);
          m.stem(p(x,nave-.36,z+3.51),p(x,nave-.36,high),.093,.085,ash,M.stone,6);
          if(j<3){
            const b=side*outer;
            m.box(x-.13,b+Math.min(0,side*.41),z,x+.13,b+Math.max(0,side*.41),z+6.51,ash,M.stone);
            rootLine(m,[p(x,outer+.29,z+6.39),p(x,outer-.34,z+7.37),p(x,nave+.15,z+8.29),p(x,nave,z+9.03)],.15,.14,cream,M.stone,5);
            lathe(m,x,b+side*.21,[[z+6.49,.173,bone],[z+6.74,.166,ash],[z+7.67,0]],5);
          }
          const path=[p(x,nave-.33,high-.11),p(x,1.58,high+1.1),p(x,.81,high+2.13),p(x,0,roof-.37)];
          rootLine(m,path,.115,.084,cream,M.stone,6);
        }
        // 屋面中段有被水流揭走的瓦。檩条接在两道肋拱之间。
        const ribs=[back,-2.07,-1.02,0,1.02,2.04,3.06,front];
        const roofPoint=(x,j)=>p(x,[nave+.13,1.67,.88,0][j],[high-.1,high+1.21,high+2.4,roof][j]);
        for(let i=1;i<ribs.length;i++)for(let j=0;j<3;j++){
          if(side===1&&i===3&&j===1)continue;
          const q=(dx,dy)=>roofPoint(ribs[i-1+dx],j+dy);
          m.quad(q(0,0),q(1,0),q(1,1),q(0,1),tile,M.tile);
        }
        m.stem(p(back,nave,high),p(front,nave,high),.086,.086,copper,M.metal,5);
        // 两排长椅及一张倾覆的椅子，给中间游道留出两格。
        for(let j=0;j<5;j++){
          const x=-1.84+j*.92,cy=side*1.51, fallen=j===1&&side===1;
          const h=fallen?.12:.56;
          m.box(x-.19,cy-.622,z+h,x+.19,cy+.622,z+h+.085,wood,M.plank);
          if(!fallen){
            for(const s of [-1,1]){
              m.box(x-.14,cy+s*.51-.052,z+.06,x+.12,cy+s*.51+.052,z+h,'#553c32',M.plank);
              m.stem([x+.14,cy+s*.54,z+h],[x+.23,cy+s*.54,z+1.33],.042,.042,wood,M.plank,4);
            }
            m.box(x+.13,cy-.62,z+.91,x+.23,cy+.62,z+1.31,wood,M.plank);
            m.box(x+.12,cy-.64,z+1.29,x+.24,cy+.64,z+1.36,'#986749',M.plank);
          }else{
            m.box(x+.15,cy-.63,z+.12,x+.22,cy+.63,z+.47,wood,M.plank);
            waterPlant(m,x-.31,cy,z+.095,1.13,17,1);
          }
        }
        for(const [j,x] of [-2.16,-.16,1.36].entries()){
          const y=side*3.17;
          m.box(x-.39,y-.2,z+.09,x+.39,y+.2,z+.48,'#968b7e',M.stone);
          m.box(x-.42,y-.22,z+.47,x+.42,y+.22,z+.59,cream,M.stone);
          home(x,y,z+.62,j%2?'snail':'crab',300+j*3+side);
        }
        // 钟楼只有尚存的那一座留有完整尖顶。钟的提耳连到承重横梁，倒塌的一侧露出楼板。
        const cy=side*3.21, w=1.09, X=3.01, cap=z+(side===1?12.94:10.07), x0=X-w, x1=X+w;
        const slot=(x)=>[[x-.34,x+.34,z+4.86,z+6.69]];
        wall(m,'u',x1-.27,x1,cy-w,cy+w,z+.05,z+8.52,[[cy-.66,cy+.66,z,z+3.84],...slot(cy)],cream,M.stone);
        archFrame(m,x1,cy,z+.1,1.32,3.74,ash);
        wall(m,'u',x0,x0+.22,cy-w,cy+w,z+.05,z+8.52,[[cy-.61,cy+.61,z,z+3.62]],ash,M.stone);
        const outside=cy+w*side;
        wall(m,'v',outside-(side>0?.25:0),outside+(side>0?0:.25),x0,x1,z+.07,z+8.53,slot(X),ash,M.stone);
        for(const Ht of [4.34,8.53]){
          m.box(x0-.083,cy-w-.09,z+Ht-.27,x1+.083,cy+w+.09,z+Ht,ash,M.stone);
          m.box(x0-.13,cy-w-.122,z+Ht-.094,x1+.13,cy+w+.122,z+Ht+.075,bone,M.stone);
        }
        for(const dx of [-1,1])for(const dy of [-1,1]){
          const h=side===1?cap:cap+H(dx+31,dy)*1.32;
          pillar(m,X+dx*.835,cy+dy*.82,z+8.57,h,.184,side!==1);
        }
        if(side===1){
          m.box(x0-.08,cy-w-.09,cap,x1+.08,cy+w+.09,cap+.36,bone,M.stone);
          m.stem([X,cy-w,cap-.26],[X,cy+w,cap-.26],.12,.12,wood,M.plank,6);
          bell(m,X,cy,cap-1.52,1.29);
          lathe(m,X,cy,[[cap+.32,1.79,tile,M.tile],[cap+.87,1.37,tile,M.tile],[cap+1.55,1.07,'#3c5b6d',M.tile],
            [z+18.25,.12,copper,M.metal],[z+18.67,.15,copper,M.metal],[z+19.37,0]],4,Math.PI/4);
        }else{
          mound(m,X,cy,z+8.61,.84,.73,.49,'#908674',M.rock,201);
          reef(m,X+.39,cy,z+8.83,1.41,4);
        }
        home(X,cy,z+.36,'crab',420+side);
      }
      // 后殿做成连续的扇形浅室，天窗下的八瓣玫瑰与正面门楣呼应。
      const q=(i,h)=>[back-Math.sin(i*Math.PI/12)*1.19,Math.cos(i*Math.PI/12)*nave,h];
      for(let i=0;i<12;i++){
        m.quad(q(i,z),q(i+1,z),q(i+1,high),q(i,high),ash,M.stone);
        m.tri(q(i,z+.097),q(i+1,z+.097),[back,0,z+.097],cream,M.stone);
        m.tri(q(i,high),q(i+1,high),[back,0,roof],tile,M.tile);
        if(i%3===0)m.stem(q(i,high),[back,0,roof],.079,.043,cream,M.stone,5);
      }
      m.box(back-.99,-1.43,z+2.25,back-.65,1.43,z+9.92,'#63716b',M.stone);
      dial(m,(s,h,d)=>[back-.65+d,s,h],z+6.23,1.34,'rose');
      m.box(back-.33,-1.12,z+.09,back+.53,1.12,z+1.22,'#b09e80',M.stone);
      m.box(back-.4,-1.23,z+1.21,back+.66,1.23,z+1.46,bone,M.stone);
      m.box(back+.03,-.49,z+1.46,back+.68,.49,z+1.52,'#9d5e4b',M.cloth);
      m.box(back+.62,-.49,z+.41,back+.68,.49,z+1.49,'#9d5e4b',M.cloth);
      for(const s of [-1,1]){
        const x=back+.23,y=s*1.66;
        lathe(m,x,y,[[z+.095,.36,ash],[z+.5,.22,metal,M.metal],[z+2.23,.095,copper,M.metal],[z+2.46,.286,bone],[z+2.51,0]],8);
        lantern(m,x,y,z+3.18,false);
        waterPlant(m,x-.16,y+s*.17,z+.1,2.21,s+24);
        m.quad([back+.7,.63*s,z+.128],[front,.63*s,z+.128],[front,.73*s,z+.128],[back+.7,.73*s,z+.128],copper,M.metal);
      }
      home(back+.04,-.29,z+1.69,'turtle',401);
      for(let i=0;i<4;i++)home(-1.85+i*1.18,i%2?1:-1,z+3+i,'fish',410+i);
      wall(m,'u',front-.32,front,-nave,nave,z,high,[[-1.16,1.16,z-.1,z+4.99]],cream,M.stone);
      const frame=(s,h,d)=>[front+d,s,h];
      voussoirs(m,frame,z+2.88,1.16,2.11,.243,.335,ash,15,z+5.74);
      for(const s of [-1,1])pillar(m,front+.035,s*1.33,z+.1,z+2.91,.151);
      m.tri(frame(-nave,high,0),frame(nave,high,0),frame(0,roof,0),bone,M.stone);
      dial(m,frame,z+8.68,1.18,'rose');
      for(let i=0;i<3;i++)m.box(front+i*.336,-1.7-i*.075,z-.12,front+(i+1)*.336,1.7+i*.075,z+.48-.16*i,cream,M.stone);
      reef(m,front+.56,-2.29,z+.01,1.94,13);
    },z);
    m.at(...offset);
    for(let i=begin;i<lights.length;i++)[lights[i][0],lights[i][1]]=world(lights[i][0],lights[i][1]);
  }
  // 档案室的水道图。南北以池口、城门为准，八枚嵌片和寻物地点读取同一份坐标。
  function archiveChart(m,x,y,z) {
    const p=(u,v,d=0)=>[x+.096+d,y-u,z-v*ZK];
    const edge=(a,b,d,w,col)=>{
      const dx=b[0]-a[0],dy=b[1]-a[1],k=w/Math.hypot(dx,dy);
      const e=(q,t)=>p(q[0]+dy*t*k,q[1]-dx*t*k,d);
      m.quad(e(a,-1),e(a,1),e(b,1),e(b,-1),col,M.flat);
    };
    const canvas='#416566',ink='#89b4a3',paper='#efd292',trim='#a57946';
    m.box(x-.015,y-1.07,z-1.959,x+.091,y+1.07,z+1.959,'#724c34',M.plank);
    m.quad(p(-1,-.75),p(1,-.75),p(1,.75),p(-1,.75),canvas,M.flat);
    for(const s of [-1,1]){
      edge([-1.032,s*.774],[1.032,s*.774],.012,.012,trim);
      edge([s*1.032,-.774],[s*1.032,.774],.012,.012,trim);
    }
    const circle=(a,r)=>[r*Math.cos(a),r*Math.sin(a)],scale=.0245;
    for(const a of STREETS)edge(circle(a,.204),circle(a,.628),.009,.0075,ink);
    for(let i=0;i<36;i++){
      const t=i*TAU/36,T=(i+1)*TAU/36;
      edge(circle(t,.236),circle(T,.236),.012,.012,trim);
      edge(circle(t,basR(t)*scale),circle(T,basR(T)*scale),.012,.014,ink);
      if(i%2)edge(circle(t,.584),circle(T,.584),.01,.006,ink);
    }
    const stamp=(x,y,r,c)=>{
      for(let j=0;j<4;j++){
        const ray=(t,h)=>p(x+r*h*Math.cos(t),y+r*h*Math.sin(t),.024);
        const t=.5*Math.PI*j;
        m.tri(ray(t,1),ray(t-.785,.43),ray(t+.785,.43),c,M.flat);
      }
    };
    stamp(0,0,.169,ink);
    for(const [id,[a,b]] of Object.entries(relicSites)){
      const u=(a-CEN[0])*scale,v=(b-CEN[1])*scale;
      stamp(u,v,.062,id==='bell'?'#baf5e8':paper);
    }
    const [u,v]=lm('hall');
    // 朱砂标出市政厅本身，另一角刻出指向池口的海星。
    stamp((u-CEN[0])*scale,(v-CEN[1])*scale,.053,'#f99059');
    stamp(-.839,-.548,.123,paper);
    for(const s of [-1,1]){
      edge([s*.831,-.318],[s*.831,.438],.017,.007,ink);
      for(let k=0;k<9;k++)edge([s*.831,-.299+k*.09],[s*(k%2?.881:.912),-.299+k*.09],.017,.005,ink);
    }
    for(let i=0;i<3;i++)edge([.69,.513+i*.061],[.959-i*.061,.513+i*.061],.021,.009,paper);
  }
  // 市政厅：底层一排拱廊，上层大窗，陡屋顶上一座小钟楼（正对集市广场）
  // 旧水道图钉在市政厅二楼，导引目标停在能看见它的一侧。
  const ARCHIVE=(()=>{
    const [x,y]=lm('hall'),a=LM2.hall[0]*D+Math.PI;
    const world=(u,v,z)=>[x+u*Math.cos(a)-v*Math.sin(a),y+u*Math.sin(a)+v*Math.cos(a),FLOOR+z];
    const [u,v,z]=world(-1.71,2.39,5.85);
    return {t:'市政厅档案室',key:'archive',u,v,z,look:world(-2.5,2.39,6.602),pk:188};
  })();
  function townHall(m) {
    const [u, v] = lm('hall'), t = LM2.hall[0] * D, cyw = Math.cos(t + Math.PI), syw = Math.sin(t + Math.PI), toW = (x, y, z) => { const dx = x - u, dy = y - v; return [u + dx * cyw - dy * syw, v + dx * syw + dy * cyw, z]; };
    rot(m, u, v, t + Math.PI, () => { const d = 6, w = 10, a = u - d / 2, c = u + d / 2, b = v - w / 2, e = v + w / 2, z0 = FLOOR, S = '#d2c6ac', T = 0.35, cf = c - 1.6, hole = [a + T + 0.2, b + T + 0.2, a + T + 1.9, b + T + 1.9];
      /* 0.38 市政厅：拱廊后面是议事厅（长桌、一圈椅子），角上洞口游上二楼的档案室（一排排架子） */
      m.box(a, b, z0 - 0.2, c, e, z0 + 0.02, '#c8bea6', M.stone);
      wall(m, 'u', cf - T, cf, b, e, z0, z0 + 4.2, [[v - 1.05, v + 1.05, z0 - 0.01, z0 + 3.4], [b + 1.6, b + 2.4, z0 + 1.2, z0 + 2.6], [e - 2.4, e - 1.6, z0 + 1.2, z0 + 2.6]], S, M.stone); wall(m, 'u', a, a + T, b, e, z0, z0 + 4.2, [[v - 0.5, v + 0.5, z0 + 1.4, z0 + 2.8]], S, M.stone);
      wall(m, 'v', b, b + T, a + T, cf - T, z0, z0 + 4.2, [], S, M.stone); wall(m, 'v', e - T, e, a + T, cf - T, z0, z0 + 4.2, [], S, M.stone); archFrame(m, cf, v, z0, 2.1, 3.4, '#c6baa0');
      // 拱廊正对议事厅，各跨的拱脚压在柱头上，中央留出一条宽道。
      const columns=[-4.57,-2.12,2.12,4.57];
      for(const dy of columns)pillar(m,c-.21,v+dy,z0,z0+2.81,.202);
      for(let k=0;k<columns.length-1;k++){
        const mid=v+(columns[k]+columns[k+1])*.5, r=(columns[k+1]-columns[k])*.5-.217;
        voussoirs(m,(s,h,d)=>[c+d,mid+s,h],z0+2.81,r,k===1?1.01:.827,.184,.464,'#cabb9e',11,z0+4.32);
      }
      m.box(c-.49,b-.05,z0+4.25,c+.158,e+.05,z0+4.58,'#b4a589',M.stone);
      m.box(c+.031,b-.071,z0+4.42,c+.174,e+.071,z0+4.58,jade,M.metal);
      { const x0 = a + T + 0.8, x1 = cf - T - 0.6; m.box(x0 + 0.6, v - 0.6, z0 + 0.8, x1, v + 0.6, z0 + 0.9, '#7a5a3e', M.plank); for (const xx of [x0 + 0.8, x1 - 0.2]) for (const sd of [-1, 1]) m.box(xx - 0.06, v + sd * 0.5 - 0.06, z0, xx + 0.06, v + sd * 0.5 + 0.06, z0 + 0.8, '#6a4c34', M.plank);
        for (let i = 0; i < 3; i++) for (const sd of [-1, 1]) { const xx = x0 + 1.0 + i * 0.75, yy = v + sd * 1.0; m.box(xx - 0.2, yy - 0.2, z0 + 0.45, xx + 0.2, yy + 0.2, z0 + 0.5, '#7a5a3e', M.plank); m.box(xx - 0.2, yy + sd * 0.16, z0 + 0.5, xx + 0.2, yy + sd * 0.2, z0 + 1.0, '#6a4c34', M.plank); for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) m.box(xx + dx * 0.16 - 0.03, yy + dy * 0.16 - 0.03, z0, xx + dx * 0.16 + 0.03, yy + dy * 0.16 + 0.03, z0 + 0.45, '#6a4c34', M.plank); }
        patina(m,[(x0 + x1) / 2, v, z0 + 0.9], 0.45, 0.15, 51); HOMES.push({ ...(([a2, b2, c2]) => ({ u: a2, v: b2, z: c2 }))(toW((x0 + x1) / 2, v, z0 + 0.3)), kind: 'crab', sd: 501 }, { ...(([a2, b2, c2]) => ({ u: a2, v: b2, z: c2 }))(toW((x0 + x1) / 2, v + 2, z0 + 2.4)), kind: 'fish', sd: 502 }); }
      slab(m, a, b, c, e, z0 + 4.2, z0 + 4.4, hole, '#bdb39d', M.stone);
      const fw = [0, 1, 2, 3].map((k) => { const y = b + 1.4 + k * (w - 2.8) / 3; return [y - 0.45, y + 0.45, z0 + 5.4, z0 + 7.6]; });
      wall(m, 'u', c - T, c, b, e, z0 + 4.4, z0 + 9, fw, '#e2d6bc', M.plaster); wall(m, 'u', a, a + T, b, e, z0 + 4.4, z0 + 9, [[v - 0.5, v + 0.5, z0 + 5.6, z0 + 7.4]], '#e2d6bc', M.plaster);
      wall(m, 'v', b, b + T, a + T, c - T, z0 + 4.4, z0 + 9, [[u - 0.4, u + 0.4, z0 + 5.6, z0 + 7.4]], '#e2d6bc', M.plaster); wall(m, 'v', e - T, e, a + T, c - T, z0 + 4.4, z0 + 9, [[u - 0.4, u + 0.4, z0 + 5.6, z0 + 7.4]], '#e2d6bc', M.plaster);
      for(const o of fw) {
        const y=(o[0]+o[1])*.5;
        winFrame(m,c,y,o[2],o[1]-o[0],o[3]-o[2],null);
        voussoirs(m,(s,h,d)=>[c+d,y+s,h],o[3]-.338,.449,.42,.119,.106,'#bdb099',7);
      }
      // 高窗之间镶石带，山花中心是与广场同向的航海星。
      for(const dy of [-4.61,-2.42,0,2.42,4.61]){
        const y=v+dy;
        m.box(c-.13,y-.128,z0+4.56,c+.071,y+.128,z0+8.83,'#bcab90',M.stone);
        m.box(c-.13,y-.177,z0+8.58,c+.121,y+.177,z0+8.91,'#c0b599',M.stone);
      }
      for(const x of [a,c])m.box(x-.177,b-.14,z0+8.73,x+.19,e+.14,z0+8.99,'#977952',M.plank);
      m.box(c+.176,b-.21,z0+8.917,c+.369,e+.21,z0+9.19,'#a78e68',M.plank);
      const P=(s,z,d)=>[c+.31+d,v+s,z];
      dial(m,P,z0+10.88,.639,'star');
      m.box(c+.39,v-.344,z0+13.11,c+.741,v+.344,z0+13.91,'#977541',M.metal);
      m.tri(P(-.26,z0+13.62,.463),P(.26,z0+13.62,.463),P(0,z0+13.17,.463),'#e8c276',M.metal);
      m.tri(P(-.26,z0+13.62,.463),P(.26,z0+13.62,.463),P(0,z0+13.86,.463),jade,M.metal);
      for(const sign of [-1,1]){
        for(const j of [1.51,2.56,3.63]){
          const h=(5.1-j)*.759,d=.128;
          m.quad(P(sign*j-d,z0+9.12,.03),P(sign*j+d,z0+9.12,.03),P(sign*j+d,z0+9.12+h,.03),P(sign*j-d,z0+9.12+h,.03),'#947347',M.plank);
        }
        m.stem(P(sign*5.25,z0+9,.028),P(0,z0+13.56,.028),.099,.084,'#795332',M.plank,4);
      }
      const before=m.pick;
      m.pk(ARCHIVE.pk);
      archiveChart(m,a+T,v+2.39,z0+6.602);
      m.pk(before);
      for(let i=0;i<3;i++) {
        const y=b+2.6+i*2.4,left=a+T+1.8,right=c-T-.6;
        for(const x of [left,right])m.box(x-.073,y-.217,z0+4.4,x+.073,y+.217,z0+7.11,'#65432d',M.plank);
        for(let j=0;j<4;j++){
          const z=z0+4.54+.849*j;
          m.box(left,y-.2,z-.09,right,y+.2,z,'#806145',M.plank);
          if(j>2)continue;
          for(let k=0;k<9;k++){
            if(H(i*10+j,k)<.237)continue;
            const x=left+.14+k*.298,w=.171+H(i+j*31,k+8)*.096;
            const h=z+.38+.29*H(k+i*10,j*3+14),y0=y-.156+.036*H(k+35,i+j*21);
            const cloth=['#98584a','#51768a','#64846a','#c09f61','#694959'][(k+i+j)%5];
            m.box(x,y0,z,x+w,y0+.303,h,cloth,M.flat);
            m.quad([x+.026,y0+.031,h+.006],[x+w-.026,y0+.031,h+.006],
              [x+w-.026,y0+.291,h+.006],[x+.026,y0+.291,h+.006],'#cfbd98',M.flat);
            for(const a of [y0-.006,y0+.309]){
              const band=(l,k,b,c)=>m.quad([x+l,a,b],[x+w-l,a,b],[x+w-l,a,b+k],[x+l,a,b+k],c,M.flat);
              band(0,.041,z+.061,'#bc955c');
              if((i+j+k)%3)band(.024,.139,h-.249,'#e0be82');
              else band(0,.032,h-.084,'#d8b86f');
            }
          }
        }
      }
      HOMES.push({ ...(([a2, b2, c2]) => ({ u: a2, v: b2, z: c2 }))(toW(c - 1.2, v, z0 + 4.8)), kind: 'snail', sd: 503 });
      m.box(a, b, z0 + 8.8, c, e, z0 + 9, '#bdb39d', M.stone);
      m.gable(a - 0.3, b - 0.3, c + 0.3, e + 0.3, z0 + 9, 4.6, 'u', '#8a4e3c', M.tile, 0.3, '#e2d6bc', M.plaster);
      m.box(u - 0.9, v - 0.9, z0 + 11, u + 0.9, v + 0.9, z0 + 15, S, M.stone); m.disc(u + 0.92, v, z0 + 13.6, 0.7, 'u', '#f0e6cc', 0, 12); m.cyl(u, v, z0 + 15, z0 + 18, 1.2, 0.05, '#4a6a8c', M.tile, 8); }, FLOOR);
  }
  // 旧市集。泉水已经干涸，碗沿留着叶尖形的铜溢水口，海葵顺着开裂的陶瓷生长。
  function market(m) {
    const [u,v]=lm('mkt'),z=FLOOR;
    const Q=(a,d,h)=>radial(u,v,a,d,z+h);
    const bowl=[
      [z-.07,2.21,'#90816b'],[z+.23,2.21,'#cabb9f'],[z+.31,2.07,'#b19e87'],[z+.76,2.07,jade,M.metal],
      [z+.92,2.149,'#d7c8a9'],[z+1.11,2.149,'#bdad91'],[z+1.12,1.863,'#998a6d'],
      [z+.39,1.706,'#a9aa86',M.soil],[z+.39,.586,'#b0a082'],[z+.71,.604,jade,M.metal],
      [z+.94,.423,'#bcaf94'],[z+2.23,.304,'#ac9d84'],[z+2.51,.682,'#c2b492'],[z+2.98,1.193,'#cbb998'],
      [z+3.15,1.324,jade,M.metal],[z+3.29,1.29,'#caba95'],[z+3.29,1.145,'#a18e72'],[z+3.02,.877,'#918f6f'],
      [z+2.97,.316,jade,M.metal],[z+3.18,.318,copper,M.metal],[z+3.36,.152,jade,M.metal],
      [z+4.3,.108,copper,M.metal],[z+4.6,.246,copper,M.metal],[z+4.83,.14,copper,M.metal],[z+5.15,0]
    ];
    lathe(m,u,v,bowl,20);
    for(let i=0;i<10;i++){
      const a=i*TAU/10;
      const A=Q(a,1.397,3.26),B=Q(a,.48,2.324),C=Q(a-.194,1.181,2.99),E=Q(a+.194,1.181,2.99);
      m.tri(A,B,C,i%2?'#b49d6f':'#88a39a',M.metal);
      m.tri(A,E,B,i%2?'#9f8351':'#739085',M.metal);
      const x=Q(a,.14,3.47), y=Q(a,.717,4.51), l=Q(a-.31,.463,3.85), h=Q(a+.31,.463,3.85),w=Q(a,.382,4.12);
      m.tri(x,l,w,jade,M.metal);m.tri(x,w,h,'#58816c',M.metal);
      m.tri(y,w,l,'#aa9254',M.metal);m.tri(y,h,w,copper,M.metal);
      if(i%2===0) {
        const [x,y]=Q(a,1.34,.39);
        if(i===4)coral(m,x,y,z+.39,1.23,43);
        else if(i===6)fanReef(m,[x,y,z+.39],a+1.45,2.02,2);
        else if(i===8)sponges(m,[x,y,z+.39],a,1.38,1,5);
        else waterPlant(m,x,y,z+.39,1.2+H(i,94)*.58,i,1);
      }
    }
    for(let j=0;j<12;j++){
      const [x,y]=Q(2.91+H(j,43)*1.3,1.83+.34*H(j,56),1.12);
      lathe(m,x,y,[[z+1.12,.057,copper,M.metal],[z+1.152,.059,'#d7ba79',M.metal],[z+1.152,0]],6);
    }
    // 堆叠的陶器带有双耳，破篷的撕口沿经线下垂。两处摊子都在主街两侧的空地。
    const jar=(x,y,h,r,c,t)=>{
      const p=(k,w,f)=>radial(x,y,t+k*Math.PI,w*r,h+r*f);
      lathe(m,x,y,[[h,r*.65,c],[h+r*.71,r*.97,c],[h+r*1.67,r,'#bca373'],[h+r*1.96,r,c],
        [h+r*2.59,r*.519,c],[h+r*2.94,r*.549,c],[h+r*3.02,r*.429,'#684527'],[h+r*2.11,r*.36,'#583d32'],[h+r*2.11,0]],8,t);
      for(let k=0;k<2;k++)rootLine(m,[p(k,.45,2.68),p(k,1.23,2.59),p(k,1.34,1.94),p(k,.95,1.42)],r*.145,r*.087,c,M.stone,4);
    };
    for(const [x,y,s,canopy] of [[37.29,13.77,1,true],[35.29,21.56,.73,false]]) {
      const p=(a,b,f)=>[x+a*s,y+b*s,z+f],post=(a,b)=>p(a*.641,b*1.052,canopy?(a>0?3.63:3.07):1.12);
      for(const a of [-1,1])for(const b of [-1,1])m.stem(p(a*.641,b*1.052,0),post(a,b),.069,.046,'#795337',M.plank,5);
      m.box(...p(-.687,-1.12,.94),...p(.687,1.12,1.14),'#8b6544',M.plank);
      if(canopy){
        for(const a of [-1,1])m.stem(post(a,-1),post(a,1),.076,.062,TIM,M.plank,5);
        const tarp=(r,b,fray=0)=>{
          const t=r*1.54-.77,drop=.275*Math.sin(Math.PI*r)*(.71+.24*Math.cos(b*6)+.13*Math.sin(r*12));
          return p(t+.055*fray,b,3.35+t*.435-drop+.037*Math.sin(b*11+3*r)-fray);
        };
        // 顶布只剩沿木梁捆住的部分还绷紧，另一侧因褪色、开裂而露出下面的陶罐。
        for(let j=0;j<9;j++){
          const b=j*.25-1.125,base=j%2?'#bfae84':'#974e3d',col=tint(base,.89+.14*H(j,32));
          for(let i=0;i<8;i++){
            const f=i/8,g=(i+1)/8,h=b+.25;
            const fray=(q,t)=>((j===1||j===2)?(.27+.26*H(j,t*4))*Math.sin(q*Math.PI):0);
            const torn=(i===2||i===3||i===4)&&(j===1||j===2);
            if(!torn)m.quad(tarp(f,b,fray(f,b)),tarp(f,h,fray(f,h)),tarp(g,h,fray(g,h)),tarp(g,b,fray(g,b)),col,M.cloth);
            if((i===2||i===4)&&torn) {
              const a=i===2?f:g;
              m.tri(tarp(a,b,fray(a,b)),tarp(a,h,fray(a,h)),tarp((f+g)*.5,b+.094,1.19-.09*j),col,M.cloth);
            }
          }
          // 褪色的包边遇到缺口时一起截断，残线受水流轻拂。
          const rim=(q,d)=>tarp(-.014-.041*d,b+q*.25,d*(.237+.093*Math.sin(q*3.14)+.025*Math.cos(j*3+q)));
          const len=j===2?.37:j===3?.65:1;
          for(let i=0;i<3;i++){
            const q=i/3,r=(i+1)/3,d=.72*len;
            m.quad(tarp(0,b+.25*q),tarp(0,b+.25*r),rim(r,d),rim(q,d),col,M.cloth);
            m.quad(rim(q,d),rim(r,d),rim(r,len),rim(q,len),tint('#9c8962',.96+.1*H(j,i)),M.cloth);
          }
          if(j===1||j===3||j===8){
            const [l,w,e]=rim(.125,len);
            rootLine(m,[[l,w,e],[l-.099,w+.07,e-.14],[l-.117,w+.095,e-.46]],.014,.005,'#7e633c',M.cloth,3);
          }
        }
        // 附在梁脚的一簇是同一水流中的幼苗。
        sponges(m,p(-.563,.736,1.128),1.29,.641,4,3);
        waterPlant(m,...p(.589,.51,1.13),1.23,38,1);
        for(const b of [-1,1]) {
          const a=post(-1,b);
          for(let j=0;j<3;j++)m.cyl(a[0],a[1],a[2]-.29+.075*j,a[2]-.225+.075*j,.08,.078,'#a98a57',M.cloth,7);
        }
      }
      for(let j=0;j<3;j++)jar(x+(.17-j*.175)*s,y+(j-1)*.54*s,z+1.143,(.197+j*.033)*s,['#b46f46','#668a8b','#9e653d'][j],j+.46);
    }
    waterPlant(m,36.67,14.69,z,1.27,153,1);
    jar(35.72,22.61,z,.303,'#ac6a42',1.41);
  }
  // 领主浮岛：方形主楼、四角圆塔（锥顶）、城垛
  function keep(m) {
    const [u, v] = lm('keep'), z = FLOOR, s = 4.2, hK = 12, S = '#c8bea6', T = 0.45, hole = [u - s + T + 0.3, v - s + T + 0.3, u - s + T + 2.1, v - s + T + 2.1], H2 = (x, y, zz, kind, sd) => HOMES.push({ u: x, v: y, z: zz, kind, sd });
    /* 0.38 领主浮岛：空心的方楼，三层（一楼大厅：长桌和宝座；二楼兵器架和旗子；三楼卧房），角上的洞一层层往上游，楼顶敞着 */
    m.box(u - s, v - s, z - 0.2, u + s, v + s, z + 0.02, '#bdb39d', M.stone);
    const winF = (zz) => [-1, 1].map((s2) => [v + s2 * 1.6 - 0.35, v + s2 * 1.6 + 0.35, zz, zz + 1.5]);
    wall(m, 'u', u + s - T, u + s, v - s, v + s, z, z + hK, [[v - 0.95, v + 0.95, z - 0.01, z + 3.0], ...winF(z + 5), ...winF(z + 9)], S, M.stone); wall(m, 'u', u - s, u - s + T, v - s, v + s, z, z + hK, [[v - 0.4, v + 0.4, z + 1.6, z + 2.8], [v - 0.4, v + 0.4, z + 5.6, z + 6.8], [v - 0.4, v + 0.4, z + 9.6, z + 10.8]], S, M.stone);
    for (const sd of [-1, 1]) wall(m, 'v', sd < 0 ? v - s : v + s - T, sd < 0 ? v - s + T : v + s, u - s + T, u + s - T, z, z + hK, [[u - 0.4, u + 0.4, z + 1.6, z + 2.8], [u - 0.4, u + 0.4, z + 5.6, z + 6.8], [u + 0.6, u + 1.4, z + 9.6, z + 10.8]], S, M.stone);
    archFrame(m, u + s, v, z, 1.9, 3.0, '#bdb39d'); for (const zz of [z + 4, z + 8]) slab(m, u - s + T, v - s + T, u + s - T, v + s - T, zz - 0.25, zz, hole, '#8a6a4a', M.plank, '#7a5c40');
    // 一楼大厅
    m.box(u - 2.4, v - 0.5, z + 0.8, u + 1.6, v + 0.5, z + 0.9, '#6a4c34', M.plank); for (const x of [u - 2.2, u + 1.4]) for (const sd of [-1, 1]) m.box(x - 0.06, v + sd * 0.4 - 0.06, z, x + 0.06, v + sd * 0.4 + 0.06, z + 0.8, '#5a3e2a', M.plank);
    for (const sd of [-1, 1]) m.box(u - 2.4, v + sd * 1.0 - 0.15, z + 0.45, u + 1.6, v + sd * 1.0 + 0.15, z + 0.52, '#7a5a3e', M.plank);
    for(const side of [-1,1])for(const x of [u-2.14,u+1.29])
      m.box(x-.066,v+side-.151,z,x+.066,v+side+.151,z+.46,TIM,M.plank);
    m.box(u - s + T, v - 0.6, z, u - s + T + 0.9, v + 0.6, z + 0.6, '#8a7a5a', M.stone); m.box(u - s + T + 0.1, v - 0.55, z + 0.6, u - s + T + 0.8, v + 0.55, z + 0.75, '#8a3a3a', M.cloth); m.box(u - s + T, v - 0.6, z + 0.6, u - s + T + 0.2, v + 0.6, z + 2.2, '#8a7a5a', M.stone); m.box(u - s + T, v - 0.65, z + 2.0, u - s + T + 0.25, v + 0.65, z + 2.3, '#c8a858', M.metal); // 宝座
    patina(m,[u - 0.4, v, z + 0.9], 0.5, 0.16, 61); H2(u - 0.4, v, z + 0.3, 'crab', 601); H2(u - s + 1.0, v, z + 1.0, 'turtle', 602); H2(u + 1, v + 2.2, z + 2, 'fish', 603);
    // 二楼：兵器架、挂着的旗子
    for (const sd of [-1, 1]) { const y = v + sd * (s - T - 0.3); m.box(u - 1.6, y - 0.12, z + 4, u + 1.6, y + 0.12, z + 4.1, '#6a4c34', M.plank); m.box(u - 1.6, y - 0.12, z + 5.3, u + 1.6, y + 0.12, z + 5.4, '#6a4c34', M.plank); for (let i = 0; i < 6; i++) m.box(u - 1.4 + i * 0.55, y - 0.03, z + 4.1, u - 1.36 + i * 0.55, y + 0.03, z + 6.2, '#8a8a90', M.metal);
      m.quad([u + 2.2, y + sd * 0.05, z + 7.6], [u + 3.0, y + sd * 0.05, z + 7.6], [u + 3.0, y + sd * 0.05, z + 5.2], [u + 2.2, y + sd * 0.05, z + 5.6], sd < 0 ? '#7a3a3a' : '#3a4a7a', M.cloth); }
    H2(u + 0.5, v, z + 4.4, 'loach', 604); H2(u, v + 1, z + 6, 'fish', 605);
    // 三楼：卧房
    m.box(u + 0.5, v + 1.2, z + 8, u + 2.8, v + 2.9, z + 8.45, '#6a4c34', M.plank); m.box(u + 0.55, v + 1.25, z + 8.45, u + 2.75, v + 2.85, z + 8.6, '#7a6a8a', M.cloth); patina(m,[u + 1.6, v + 2, z + 8.6], 0.5, 0.18, 62); H2(u + 1.6, v + 2, z + 8.8, 'turtle', 606);
    m.box(u - 2.6, v + 2.4, z + 8, u - 1.4, v + 3.0, z + 9.8, '#7a5a3e', M.plank); H2(u - 2, v + 2.7, z + 10.0, 'snail', 607);
    // 四座角楼保留不同的损坏程度。胸墙与柱脚连续相接，登临上方仍能看见中庭。
    slab(m,u-s-.081,v-s-.081,u+s+.081,v+s+.081,z+hK-.23,z+hK+.19,
      [u-s+T,v-s+T,u+s-T,v+s-T],'#ac9c7f',M.stone);
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const p=(d,h,r)=>[u+dx*(s+r)-dy*d,v+dy*(s+r)+dx*d,h];
      for(const j of [-2,-1,0,1,2]){
        const [x,y]=p(j*1.066,0,-.12),h=z+hK+.64+.81*H(j+2,dx+dy*8);
        m.box(x-.334,y-.334,z+hK+.17,x+.334,y+.334,h,'#b8ad98',M.stone);
        if(j!==0)m.box(x-.367,y-.367,h,x+.367,y+.367,h+.13,'#d5c09f',M.stone);
      }
      for(const rise of [4,8]){
        const [x1,y1]=p(-3.1,0,.086),[x2,y2]=p(3.1,0,-.09);
        m.box(Math.min(x1,x2),Math.min(y1,y2),z+rise-.11,Math.max(x1,x2),Math.max(y1,y2),z+rise+.19,'#af9f83',M.stone);
      }
      if(dx===1) {
        dial(m,p,z+6.16,.684,'star');
        for(const side of [-1,1]){
          const [x,y]=p(side*1.61,0,.067);
          for(const start of [5,9])winFrame(m,x,y,z+start,.73,1.5,null);
          m.stem(p(side*.48,z+11.3,.125),p(side*1.08,z+11.3,.125),.057,.057,copper,M.metal,5);
          for(let j=0;j<4;j++){
            const q=(i,lower)=>p(side*(.57+i*.119),z+(lower?8.65-H(j,side+8)*.68:11.3),.194+.071*Math.sin(i*2));
            m.quad(q(j,0),q(j+1,0),q(j+1,1),q(j,1),j%3?'#9b4c43':'#b9905b',M.cloth);
          }
        }
      }
    }
    for(const [dx,dy] of [[-1,-1],[1,-1],[-1,1],[1,1]]) {
      const x=u+dx*s,y=v+dy*s,failed=dx===-1 && dy===1;
      turret(m,x,y,z,z+hK+(failed?.39:2.33),1.44,failed?0:3.37,dx+dy*2+71,'#49697f');
      if(failed)reef(m,x+.29,y-.66,z+hK+.54,1.49,33);
    }
  }
  // 水下旧钟楼，四面指针都停在淹城的时刻，塔楼顶端低于石窟顶。
  function clockTower(m) {
    const [u, v] = lm('clock'), s = 2.4, top = -10.2, S = '#d0c6b0', T = 0.35, hole = [u - s + T + 0.15, v - s + T + 0.15, u - s + T + 2.1, v - s + T + 2.1]; // 尖顶刚好在池塘水面底下：从池边往下一看就是它
    /* 0.38 钟塔是空心的：底下正面一扇门，里面每 6 格一层木楼板（角上开洞往上游），最上面一层是钟的机芯——几个大大小小的铜齿轮 */
    m.box(u - s - 0.4, v - s - 0.4, FLOOR, u + s + 0.4, v + s + 0.4, FLOOR + 0.6, '#b8ae98', M.stone);
    const gw = (ax) => { const o = []; for (let z = FLOOR + 3; z < top - 4; z += 6) o.push(ax === 'u' ? [v - 0.25, v + 0.25, z, z + 1.6] : [u - 0.25, u + 0.25, z, z + 1.6]); return o; };
    wall(m, 'u', u + s - T, u + s, v - s, v + s, FLOOR, top, [[v - 1.05, v + 1.05, FLOOR + 0.59, FLOOR + 5.2], ...gw('u').slice(1)], S, M.stone); wall(m, 'u', u - s, u - s + T, v - s, v + s, FLOOR, top, gw('u'), S, M.stone);
    wall(m, 'v', v + s - T, v + s, u - s + T, u + s - T, FLOOR, top, gw('v'), S, M.stone); wall(m, 'v', v - s, v - s + T, u - s + T, u + s - T, FLOOR, top, gw('v'), S, M.stone);
    archFrame(m, u + s, v, FLOOR + 0.6, 2.1, 4.6, '#bdb39d');
    for (let z = FLOOR + 6; z < top - 1; z += 6) { slab(m, u - s + T, v - s + T, u + s - T, v + s - T, z - 0.15, z, hole, '#7a5c40', M.plank); HOMES.push({ u: u + 0.6, v: v + 0.6, z: z + 1.5, kind: 'snail', sd: 700 + z }); }
    // 腰线只围塔外四边，不能用整块石板封住角落的上游洞口。
    for (let z = FLOOR + 6; z < top - 2; z += 6) slab(m, u - s - 0.15, v - s - 0.15, u + s + 0.15, v + s + 0.15, z, z + 0.4, [u - s + T, v - s + T, u + s - T, v + s - T], '#bdb39d', M.stone);
    // 机芯聚在东南侧，西北楼板洞口上方保留整条游泳通道。
    // 齿由各轮的分度角排布，轮盘留出透孔。两枚小轮和大轮共用同一齿距；
    // 轴头收齐轮面，螃蟹沿着旧轴盖活动，不会把腹部支在凸起的短棒上。
    {
      const gz=top-2.4, c=[u+.78,v+.658], pitch=.035, cap=gz+.074;
      const gear=(x,y,count,phase,main)=>{
        const tooth=TAU/count,r=count*pitch,root=r-.048,spoke=main?.61:r*.54;
        const P=(i,d,h)=>radial(x,y,i*tooth+phase,d,h),a=gz-.096;
        const edge=(i,off,h)=>P(i+off,Math.abs(off)<.19?r+.041:root,h);
        const tone=main?'#bd945a':'#8e6742';
        for(let j=0;j<count;j++){
          const profile=[-.5,-.23,-.136,.136,.23,.5];
          for(let i=0;i<5;i++){
            const t=profile[i],s=profile[i+1],U=edge(j,t,cap),V=edge(j,s,cap),L=edge(j,t,a),R=edge(j,s,a);
            m.quad(L,R,V,U,i%2?'#8f6c40':'#674c31',M.metal);
            m.quad(P(j+t,spoke,cap),U,V,P(j+s,spoke,cap),tint(tone,.93+.094*H(count,j)),M.metal);
            m.quad(P(j+t,spoke,a),P(j+t,spoke,cap),P(j+s,spoke,cap),P(j+s,spoke,a),'#725132',M.metal);
            m.quad(P(j+t,spoke,a),L,R,P(j+s,spoke,a),'#735532',M.metal);
          }
        }
        m.cyl(x,y,FLOOR+12,a,.071,.071,'#73553d',M.metal,8);
        const radius=main?.494:.117;
        lathe(m,x,y,[[a,0,'#7d6747'],[a,radius,'#775237',M.metal],[cap,radius,tone,M.metal],
          [cap,radius*.813,jade,M.metal],[cap+.019,radius*.737,'#8f7146',M.metal],
          [cap+.019,.065,'#644837',M.metal],[cap+.021,.06,copper,M.metal],[cap+.021,0]],main?20:12);
        for(let j=0;j<6;j++){
          const i=j*count/6,pt=(s,d,h)=>P(i+s*count*.021,d,h);
          for(const h of [a+.015,cap-.012])m.quad(pt(-1,radius,h),pt(-1,spoke+.02,h),pt(1,spoke+.02,h),pt(1,radius,h),tone,M.metal);
          for(const s of [-1,1])m.quad(pt(s,radius,a+.015),pt(s,spoke+.02,a+.015),pt(s,spoke+.02,cap-.012),pt(s,radius,cap-.012),'#715536',M.metal);
          if(main){const [xx,yy]=P(i,.716,cap);m.cyl(xx,yy,cap,cap+.028,.037,.029,'#7a7657',M.metal,6);}
        }
      };
      gear(...c,24,0,true);
      for(const [t,n] of [[Math.PI,15],[-Math.PI/2,14]]){
        const [x,y]=radial(...c,t,(n+24)*pitch+.009,0);
        gear(x,y,n,t+Math.PI+Math.PI/n,false);
      }
      HOMES.push({u:c[0],v:c[1],z:gz+.5,kind:'crab',sd:711});
    }
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const p=(d,h,r)=>[u+dx*(s+r)-dy*d,v+dy*(s+r)+dx*d,h];
      dial(m,p,top-1.915,.735,'clock');
      for(const side of [-1,1]){
        const [x,y]=p(side*1.77,0,.04);
        pillar(m,x,y,top-3.52,top,.141);
      }
    }
    m.box(u-s-.21,v-s-.21,top,u+s+.21,v+s+.21,top+.42,'#a79e8b',M.stone);
    m.box(u-s-.255,v-s-.255,top+.24,u+s+.255,v+s+.255,top+.34,jade,M.metal);
    for(const [dx,dy] of [[-1,-1],[1,-1],[-1,1],[1,1]]){
      const x=u+dx*2.16,y=v+dy*2.16;
      pillar(m,x,y,top+.42,top+3.52,.225);
      if(dx*dy===1)waterPlant(m,x-.3,y,top+.42,1.07,dx+87,1);
    }
    m.box(u-s-.17,v-s-.17,top+3.48,u+s+.17,v+s+.17,top+3.71,'#90774e',M.plank);
    m.box(u-.11,v-2.43,top+3.19,u+.11,v+2.43,top+3.47,'#6f5034',M.plank);
    bell(m,u,v,top+2.12,1.038);
    const p=(d,ht)=>radial(u,v,d,ht===0?3.78:ht===1?2.58:.46,top+(ht===0?3.82:ht===1?4.54:7.27));
    lathe(m,u,v,[[top+3.62,3.58,metal,M.metal],[top+3.82,3.78,'#427179',M.tile],
      [top+4.54,2.58,'#446979',M.tile],[top+7.27,.46,jade,M.metal],[top+7.42,.17,copper,M.metal],
      [top+7.82,.18,copper,M.metal],[top+8.11,0]],4,Math.PI/4);
    for(let j=0;j<4;j++){
      const t=(j+.5)*Math.PI/2;
      rootLine(m,[p(t,0),p(t,1),p(t,2)],.051,.029,'#94814d',M.metal,4);
    }
  }
  // 水下半层向岛心收进两格，外墙位于真实水域内。地标、地面温室和回廊中井的轴线仍相通。
  function observatory(m) {
    const a=LM2.obs[0]*D,[u,v]=P(a,21.35,0),r=3.787,z=FLOOR;
    const n=32,angle=k=>a-Math.PI+TAU*k/n,q=(a,r,h)=>radial(u,v,a,r,h);
    const frame=(d,w=1)=>(s,h,k)=>q(d-w*s/r,r+k*w,h);
    const port=frame(angle(0));
    const open=2*r*TAU/n;
    const spring=z+6,ceiling=z+7.79;
    lathe(m,u,v,[[z,r,'#a39c86'],[z+.21,r,'#8e9382'],[z+.21,0]],n,angle(0));
    // 下层的拱门切穿两层石壁，夹层的壁带遇到门窗时收头。
    for(let i=0;i<n;i++){
      const a=angle(i),b=angle(i+1),entry=i<2||i>=n-2,slot=(i%8===3||i%8===4);
      const block=(base,cap)=>{
        for(const rr of [r,r-.143])cliffFace(m,q(a,rr,base),q(b,rr,base),q(b,rr,cap),q(a,rr,cap),'#bba98b');
        if(!slot)return;
        for(const h of [base,cap])m.quad(q(a,r,h),q(b,r,h),q(b,r-.143,h),q(a,r-.143,h),bone,M.stone);
        const t=i%8===3?a:b;
        m.quad(q(t,r,base),q(t,r-.143,base),q(t,r-.143,cap),q(t,r,cap),'#998866',M.stone);
      };
      if(slot){
        block(z,z+9.42);block(z+12.04,z+17.57);block(z+20.27,CEIL+.036);
        if(i%8===3)for(const level of [12.04,20.27]){
          const t=angle(i+1),p=frame(t);
          voussoirs(m,p,z+level-.57,r*TAU/n,.61,.139,.218,'#bcac91',7);
          m.stem(q(t,r-.07,z+level-2.61),q(t,r-.07,z+level),.062,.062,'#a88757',M.metal,4);
        }
      }else block(entry?ceiling:z,CEIL+.036);
      for(const h of [z+8,z+16,CEIL-.47]){
        m.quad(q(a,r,h-.37),q(b,r,h-.37),q(b,r+.121,h-.16),q(a,r+.121,h-.16),'#a19175',M.stone);
        m.quad(q(a,r+.121,h-.16),q(b,r+.121,h-.16),q(b,r+.121,h+.13),q(a,r+.121,h+.13),jade,M.metal);
        m.quad(q(a,r+.121,h+.13),q(b,r+.121,h+.13),q(b,r,h+.27),q(a,r,h+.27),'#a69579',M.stone);
      }
      if(i%8===0 || i===2 || i===n-2){
        const start=i===0?ceiling:z;
        if(i) {
          const [x,y]=q(a,r+.02,0);
          pillar(m,x,y,start,z+7.66,.161);
          pillar(m,x,y,z+8.14,z+15.68,.136);
          pillar(m,x,y,z+16.14,CEIL-.82,.12);
        }
      }
    }
    voussoirs(m,port,spring,open,1.44,.173,.222,'#cdbd9f',13,ceiling);
    dial(m,port,z+11.78,.87,'star');
    for(const side of [-1,1]){
      const [x,y]=port(side*(open+.09),0,.063);
      pillar(m,x,y,z+.145,spring,.196);
    }
    // 两层有内侧封板的木回廊。斜托返回承重墙，内圈留给水母和返程的潜水者。
    for(const h of [z+8,z+16]){
      for(let i=0;i<n;i++) {
        const a=angle(i),b=angle(i+1),s=2.43, outside=r-.075;
        for(const d of [0,-.175])m.quad(q(a,s,h+d),q(a,outside,h+d),q(b,outside,h+d),q(b,s,h+d),i%2?'#805d39':'#7a5733',M.plank);
        m.quad(q(a,s,h),q(a,s,h-.175),q(b,s,h-.175),q(b,s,h),metal,M.metal);
        if(i%4===0)m.stem(q(a,s+.11,h-.18),q(a,outside,h-1.43),.092,.067,TIM,M.plank,4);
      }
      for(let i=0;i<7;i++) {
        const a=angle(i*4+6), P=(t,d,z)=>q(a+t/3.29,d,h+z);
        if(Math.abs(angleDiff(a,0))<.57 || Math.abs(angleDiff(a,Math.PI/2))<.38)continue;
        for(const side of [-1,1])m.stem(P(side*.565,3.32,0),P(side*.565,3.32,2.38),.067,.058,TIM,M.plank,4);
        for(let j=0;j<4;j++){
          const zz=.226+j*.711;
          m.quad(P(-.614,3.12,zz),P(.614,3.12,zz),P(.614,3.56,zz),P(-.614,3.56,zz),'#936e43',M.plank);
          m.quad(P(-.614,3.12,zz),P(.614,3.12,zz),P(.614,3.12,zz-.087),P(-.614,3.12,zz-.087),'#6a5036',M.plank);
          if(j>2)continue;
          for(let k=0;k<5;k++){
            const x=k*.204-.495,hh=zz+.4+H(i+j,k)*.231;
            if(H(k,i+j*3)<.256)continue;
            const col=['#a56c42','#7b8565','#785664','#795b41','#54748a'][(k+i+j)%5];
            m.quad(P(x,3.153,zz),P(x+.169,3.153,zz),P(x+.169,3.153,hh),P(x,3.153,hh),col,M.plank);
            m.quad(P(x,3.153,hh),P(x+.169,3.153,hh),P(x+.169,3.48,hh),P(x,3.48,hh),'#ceae75',M.plank);
          }
        }
      }
    }
    // 黄铜子午圈、倾斜的黄道环和星球固定于同一根轴心。
    const cx=u-.267, cy=v-.13;
    mosaic(m,cx,cy,z+.249,1.79,12);
    lathe(m,cx,cy,[[z+.21,.614,'#817968'],[z+.57,.626,copper,M.metal],[z+.86,.389,jade,M.metal],[z+1.38,.211,
      copper,M.metal],[z+1.49,.203,metal,M.metal],[z+1.54,.061,copper,M.metal],[z+6.1,.055,copper,M.metal],[z+6.32,0]],10);
    const pivot=z+3.715;
    lathe(m,cx,cy,[[pivot-.651,0,jade,M.metal],[pivot-.359,.264,'#5c9c9d',M.metal],[pivot,.317,copper,M.metal],
      [pivot+.095,.312,'#a3b979',M.metal],[pivot+.454,.19,'#79a893',M.metal],[pivot+.65,0]],10);
    for(let k=0;k<3;k++){
      const T=.274+k*1.25, elevation=[Math.PI*.5,.296,-.712][k];
      const circle=(i,r)=>{
        const a=TAU*i/26,c=Math.cos(a)*r,s=Math.sin(a)*r;
        return [cx+c*Math.cos(T)-s*Math.sin(T)*Math.cos(elevation),cy+c*Math.sin(T)+s*Math.cos(T)*Math.cos(elevation),
          pivot+ZK*s*Math.sin(elevation)];
      };
      for(let j=0;j<26;j++) {
        const r=.94-k*.1;
        m.quad(circle(j,r),circle(j+1,r),circle(j+1,r-.063),circle(j,r-.063),j%4?'#ba945c':jade,M.metal);
        if(j%3===0)m.tri(circle(j,r),circle(j+.5,r),circle(j+.26,r+.086),copper,M.metal);
      }
    }
    // 上层架在三脚架上的折射望远镜，后端靠近走廊，物镜朝向中庭上空。
    const tx=u+2.829, ty=v-.28, foot=z+16;
    const lens=(k)=>[tx-k*.86,ty+k*.5,foot+1.81+k*.85];
    // 三角拉撑贴在腿的同一高度，目镜与塔壁之间留缝。物镜及调焦钮沿镜筒轴线建模。
    const leg=(i,h)=>radial(tx,ty,TAU*i/3,.47*(1-h/1.81),foot+h);
    for(let j=0;j<3;j++){
      m.stem(leg(j,0),lens(0),.062,.071,'#946332',M.plank,5);
      m.stem(leg(j,.588),leg(j+1,.588),.026,.026,copper,M.metal,4);
      m.stem(leg(j,0),leg(j,.166),.082,.079,metal,M.metal,6);
    }
    for(const [a,b,s,e,col] of [[-.68,-.34,.088,.091,jade],[-.665,-.609,.112,.113,copper],
      [-.4,.32,.138,.196,copper],[.28,.913,.213,.263,metal],[.303,.377,.231,.233,jade],[.67,.72,.261,.269,copper],
      [.83,1.05,.287,.314,copper],[1.021,1.094,.268,.235,iron]])
      rootLine(m,[lens(a),lens(b)],s,e,col,M.metal,10);
    const normal=unit(-.86,.5,.85/ZK),side=unit(.5,.86,0),top=[side[1]*normal[2],-side[0]*normal[2],
      normal[1]*side[0]-normal[0]*side[1]];
    const point=(k,s,h)=>{
      const p=lens(k);
      return [p[0]+s*side[0]+h*top[0],p[1]+s*side[1]+h*top[1],p[2]+h*top[2]*ZK];
    };
    for(const d of [-1,1]){
      const bolt=s=>point(0,s*d,0);
      rootLine(m,[bolt(.113),bolt(.274)],.068,.065,metal,M.metal,6);
      rootLine(m,[bolt(.211),bolt(.261)],.112,.108,copper,M.metal,9);
      rootLine(m,[bolt(.258),bolt(.289)],.043,.039,jade,M.metal,6);
    }
    const glass=(i,r,k)=>point(k,r*Math.cos(TAU*i/14),r*Math.sin(TAU*i/14));
    for(let i=0;i<14;i++){
      m.tri(glass(i,.204,1.104),glass(i+1,.204,1.104),lens(1.131),i<6?'#468493':'#35546a',M.metal);
      if(i>=4&&i<=8)m.tri(glass(i,.182,1.114),glass(i+1,.182,1.114),glass(6,.079,1.13),'#97d2c3',M.flat);
    }
    m.tri(point(1.133,-.061,.087),point(1.133,-.143,.092),point(1.133,-.063,.147),'#e6f8d7',M.flat);
    for(let i=0;i<5;i++)HOMES.push({u:u+Math.cos(i*1.3)*1.64,v:v+Math.sin(i*1.3)*1.64,z:z+4+i*3.6,kind:'jelly',sd:800+i});
    HOMES.push({u:cx-.69,v:cy+.063,z:z+.487,kind:'crab',sd:810});
  }
  // 温室由一整圈玻璃分格和青铜框架构成，开口的中心仍对准门厅和岛岸。
  // 温室只取珍稀植物的颜色、种类和已保存阶段。盆内净半径 .95，最高的花也低于站立视线。
  // 水生种类由花盆自己盛水，叶、花、茎共享根部，避免通用地栽模型的水盘越过盆沿。
  function specimen(m,plant,stage,x,y,z,view) {
    const {id,c:[leaf,lit,bloom,shade]}=plant,adult=stage===3,flowering=stage>=2;
    const k=[.48,.61,.884,1][stage],a=Math.cos(view),b=Math.sin(view),seed=x*.384+y*.116;
    const p=(s,d,h)=>[x+k*(a*d-b*s),y+k*(b*d+a*s),z+k*h];
    const offset=(o,s,d,h)=>[o[0]+k*(a*d-b*s),o[1]+k*(b*d+a*s),o[2]+k*h];
    const ray=(o,t,r,h)=>offset(o,Math.sin(t)*r,Math.cos(t)*r,h);
    const rod=(pts,r=.036,q=.022,col=leaf)=>rootLine(m,pts,r*k,q*k,col,M.flat,4);
    // 交错的两圈顶点配椭球法线，花蕊、荚珠和绒球从俯视与平视都保留圆润的明暗。
    const bulb=(o,r,h,col,mat=M.flat,n=6)=>{
      n=Math.max(5,n);
      const vertex=(j,d,f)=>{
        const t=TAU*j/n,u=Math.cos(t)*d,v=Math.sin(t)*d;
        return {p:[o[0]+r*k*u,o[1]+r*k*v,o[2]+h*k*f],n:unit(u,v,f*r*ZK/h),c:tint(col,.973+f*.127)};
      };
      const low=vertex(0,0,-1),top=vertex(0,0,1),belt=[];
      const tri=(a,b,c)=>m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,mat);
      for(let j=0;j<n;j++)belt.push([vertex(j,.91,-.426),vertex(j+.5,.91,.426)]);
      for(let j=0;j<n;j++){
        const [a,b]=belt[j],[c,d]=belt[(j+1)%n];
        tri(low,c,a);tri(a,c,b);tri(b,c,d);tri(b,d,top);
      }
    };
    // 叶片与花瓣共用一条中脊，两边各自翻卷。
    function blade(o,t,r,h,w,base,arch=.216,tip=base){
      const end=ray(o,t,r,h),mid=ray(o,t,r*.54,h*.51+arch);
      const shoulder=(f,s,d)=>ray(ray(o,t,r*f,h*f+arch*.74),t+s*Math.PI*.5,d,0);
      for(const side of [-1,1]){
        const l=shoulder(.304,side,w*.819),u=shoulder(.671,side,w);
        const tone=side<0?.904:1.023;
        m.tri(o,l,mid,tint(base,tone),M.flat);
        m.tri(mid,l,u,tint(tip,tone*.962),M.flat);
        m.tri(mid,u,end,tint(tip,tone),M.flat);
      }
    }
    const rosette=(o,n,r,h,w)=>{
      for(let j=0;j<n;j++){
        const t=j*TAU/n+seed,f=.7+H(j,31)*.3;
        blade(o,t,r*f,h*(1.18-f*.51+.293*Math.sin(j)),w,leaf,r*.657,j%2?lit:tint(lit,.906));
      }
    };
    const star=(o,n,r,h,w,col=bloom,under=shade,phase=0)=>{
      for(let j=0;j<n;j++)blade(o,TAU*j/n+phase,r*(j%2?.897:1),h*(1+.23*Math.sin(j*2)),
        w,under,-.062,col);
    };
    const gold='#f3c05e',root=p(0,0,-.068);
    if(!stage) {
      if(plant.shape==='shroom'){
        for(let i=-1;i<=1;i++)bulb(p(i*.209,.091*i,.092),.181,.268,id==='mossball'?lit:bloom);
        return;
      }
      // 种皮刚破，湿润的子叶成对从同一处伸展。
      const q=p(.06,0,.437);
      rod([root,p(.1,-.04,.239),q],.054,.033);
      for(const sign of [-1,1])blade(q,sign*1.29,.38,.42,.145,leaf,.097,lit);
      bulb(p(-.092,.053,.056),.131,.168,plant.water?leaf:'#a37045');
      return;
    }
    if(id==='moonfern'){
      const count=adult?7:stage===2?5:4;
      for(let j=0;j<count;j++){
        const t=TAU*j/count+.263,r=j%2?.719:.604,h=2.449+.856*Math.cos(j*2.703);
        const pts=Array.from({length:6},(_,i)=>ray(root,t,r*(i/5)**1.4,h*Math.sin(i*.342)));
        rod(pts,.038,.011);
        for(let i=1;i<5;i++)for(const sign of [-1,1]){
          const d=.313-.023*i;
          blade(pts[i],t+sign*1.202,d,.431-i*.039,d*.294,leaf,.093,(i+j)%2?lit:tint(lit,.862));
        }
        blade(pts[5],t,.183,.123,.074,leaf,.072,lit);
        if(adult)bulb(pts[5],.049,.126,bloom,M.glow,4);
      }
    }else if(id==='lotus'){
      for(const [s,d,r] of [[-.437,-.057,.331],[.246,.328,.262],[.316,-.189,.192]]){
        const o=p(s,d,.135),u=j=>ray(o,j*.491,r*(1+.053*Math.sin(j*4)),.057+.025*Math.cos(j*2));
        for(let j=0;j<12;j++)m.tri(o,u(j),u(j+1),j%5?leaf:lit,M.flat);
        rod([p(s,d,-.067),o],.037,.037);
      }
      if(flowering){
        const o=p(-.037,.064,adult?.512:.427);
        rod([root,o],.064,.052);
        star(o,9,adult?.426:.319,.421,.12,bloom,shade);
        star(o,7,.287,adult?.713:.912,.101,'#ffe3d9',bloom,.392);
        bulb(offset(o,0,0,.293),.153,.28,gold);
        if(adult){
          const bud=p(.468,-.132,.859);
          rod([p(.29,-.1,-.02),bud]);bulb(bud,.081,.314,bloom);
        }
      }
    }else if(id==='cactus'){
      const profile=[[0,.221],[.43,.352],[2.081,.325],[2.834,.241],[3.146,.071],[3.209,0]];
      const q=(i,j)=>{
        const [h,r]=profile[i],t=TAU*j/16;
        return ray(root,t,r*(j%2?.82:1),h);
      };
      for(let j=0;j<16;j++){
        for(let i=0;i<4;i++)m.quad(q(i,j),q(i,j+1),q(i+1,j+1),q(i+1,j),j%2?leaf:lit,M.flat);
        m.tri(q(4,j),q(4,j+1),q(5,j),lit,M.flat);
        if(j%2===0)for(let i=0;i<4;i++){
          const t=TAU*j/16,v=mix3(q(1,j),q(2,j),(i+.45)/4);
          m.tri(ray(v,t-.92,.043,0),ray(v,t+.92,.043,0),ray(v,t,.095,.134),'#e2c88b',M.flat);
        }
      }
      if(flowering){
        rod([p(-.209,0,.903),p(-.486,0,1.21),p(-.509,0,1.82)],.173,.141,leaf);
        bulb(p(-.509,0,1.798),.151,.32,lit);
        const o=p(.065,.016,3.112);
        star(o,8,adult?.379:.235,.617,.104);bulb(offset(o,0,0,.198),.106,.217,gold);
      }
    }else if(id==='seagrape'){
      for(let j=0;j<(adult?4:3);j++){
        const t=j*2.383,o=ray(root,t,.224,0),h=2.076+.719*Math.cos(j*2);
        const pts=Array.from({length:6},(_,i)=>ray(o,t+.467*Math.sin(i*.856),.393*i/5,h*i/5));
        rod(pts,.046,.023);
        for(let i=1;i<6;i++)for(const sign of [-1,1]){
          const bead=ray(pts[i],t+sign*1.441,.097,.085*sign);
          bulb(bead,.111,.241,flowering?sign>0?bloom:'#7ad2ad':lit,M.flat,5);
        }
      }
    }else if(id==='glowshroom'){
      for(const [s,d,h] of (adult?[[-.288,-.139,2.48],[.33,.192,1.74],[-.43,.409,1.09]]:[[.116,0,1.956]])){
        const foot=p(s,d,-.056),cap=p(s,d,h),r=h*.183*k;
        rod([foot,offset(foot,.037,.057,h*.524),cap],.139,.083,'#e1e1cc');
        lathe(m,cap[0],cap[1],[[cap[2]-.118*k,0,shade,M.flat],[cap[2]-.234*k,r,shade,M.flat],
          [cap[2]-.091*k,r*1.043,bloom,flowering?M.glow:M.flat],[cap[2]+.37*k,r*.737,bloom,M.flat],
          [cap[2]+.576*k,0]],9);
        for(let j=0;j<6;j++)bulb(ray(cap,j*1.047,.106*h,.423),.039,.079,'#edf2d6',M.flat,4);
      }
    }else if(id==='mossball'){
      bulb(p(0,0,.872),.642,1.121,shade,M.grass,11);
      mound(m,x,y,z+.579*k,.664*k,.667*k,1.588*k,bloom,M.grass,13,12);
      for(let i=0;i<8;i++){
        const o=ray(root,i*.785,.352,1.746);
        blade(o,i*.785,.248,.467,.112,leaf,.064,lit);
        if(flowering&&i%3===0){
          const tip=ray(o,i*.785,.094,.59);
          rod([o,tip],.024,.018);star(tip,5,.153,.121,.072,'#ffd5c8','#ec96a2');
        }
      }
    }else if(id==='baobab'){
      lathe(m,x,y,[[z-.063*k,.461*k,shade,M.flat],[z+.602*k,.358*k,bloom,M.flat],
        [z+1.48*k,.343*k,bloom,M.flat],[z+2.483*k,.142*k,shade,M.flat],[z+2.682*k,0]],9);
      for(let j=0;j<6;j++){
        const t=j*2.4,q=ray(root,t,.541,3.237+.664*Math.sin(j*2.41));
        rod([p(0,0,1.926),ray(root,t,.21,2.23),ray(root,t+.143,.383,2.511),q],.122,.048,shade);
        rod([p(0,0,1.032),ray(root,t,.342,.477),ray(root,t,.712,-.024)],.168,.058,bloom);
        rosette(q,6,.394,.369,.151);
        if(adult)bulb(offset(q,0,0,.24),.23,.342,j%2?leaf:lit);
      }
    }else {
      const bell=plant.bell;
      rosette(root,stage===1?5:8,bell?.437:.748,bell?2.57:1.385,bell?.078:.139);
      if(!flowering)return;
      if(plant.orchid){
        const curve=[root,p(-.218,0,1.266),p(-.258,-.063,2.942),p(-.18,0,3.738),
          p(.192,.047,4.119),p(.533,.109,3.946)];
        rod(curve,.049,.024);
        for(let i=2;i<6;i++){
          const o=curve[i];
          if(i===5&&!adult){bulb(o,.091,.197,shade);continue;}
          // 兰花面向人，背萼张开，两片阔瓣与朝下的唇瓣错开。
          for(let j=0;j<5;j++){
            const ang=j*TAU/5,dx=Math.sin(ang),dy=Math.cos(ang),w=j===1||j===4?.121:.073;
            const mid=offset(o,.137*dx,.089,.334*dy),tip=offset(o,.254*dx,.122,.62*dy);
            for(const side of [-1,1]){
              const edge=offset(mid,side*w*dy,-.061,-side*w*dx*ZK);
              const end=offset(tip,side*w*.816*dy-dx*.031,-.032,(-side*w*.816*dx-.031*dy)*ZK);
              m.tri(o,mid,edge,shade,M.flat);m.tri(mid,end,edge,bloom,M.flat);
              m.tri(tip,end,mid,tint(bloom,1.063),M.flat);
            }
          }
          blade(o,0,.217,-.266,.093,shade,.014,'#fff0bc');
          bulb(offset(o,0,.069,.024),.047,.078,gold);
        }
        return;
      }
      const stems=adult?3:2;
      for(let i=0;i<stems;i++){
        const s=[-.36,.047,.387][i],d=[.097,-.132,.244][i],h=[2.759,3.714,2.616][i]*(plant.id==='edelweiss'?.69:1);
        const o=p(s,d,h),bend=p(s*.47,d*.62,h*.54);
        rod([root,bend,o],.036,.027);
        blade(bend,i%2?-.86:1.36,.319,.471,.079,leaf,.137,lit);
        if(bell){
          for(let j=0;j<(id==='snowdrop'?1:2);j++){
            const sign=(i+j)%2?1:-1;
            const anchor=j?mix3(o,bend,.386):o;
            const q=offset(anchor,.166*sign,.036,-.118);
            rod([anchor,offset(anchor,.061*sign,.021,.093),offset(anchor,.132*sign,.024,.084),
              offset(anchor,.166*sign,.036,.026),q],.024,.018);
            bulb(q,.071,.151,lit);
            const n=id==='snowdrop'?3:5;
            for(let b=0;b<n;b++)blade(q,b*TAU/n,.145,-.652,.103,shade,-.089,bloom);
            bulb(offset(q,0,0,-.454),.053,.342,gold);
          }
        }else if(plant.puff){
          for(let j=0;j<6;j++)bulb(ray(o,j*1.047,.166,.124+.176*Math.sin(j*1.946)),.17,.356,j%2?bloom:shade);
          bulb(offset(o,0,0,.295),.231,.431,bloom);
        }else{
          star(o,id==='edelweiss'?8:6,.362,id==='edelweiss'?.126:.461,.096);
          bulb(offset(o,0,0,.114),.124,.217,gold);
          if(id==='starlily')star(offset(o,0,0,.289),5,.164,.095,.047,'#fff6be',bloom,.091);
        }
      }
    }
  }

  // 花房的通道用手铺的扇形釉砖。缝合在同一圈圆弧上，圆心是散开的六片叶。
  function gardenTiles(m,Q,door,z) {
    const p=(i,r,h=0)=>Q(door+i*TAU/40,r,z+h);
    const grout='#8c7a65', clay=['#e0c49f','#e3d0ad','#d5ba98','#e7cfaa','#d7b995'];
    for(let k=0;k<40;k++){
      m.tri(p(0,0),p(k,.763),p(k+1,.763),'#608479',M.flat);
      m.quad(p(k,.763),p(k+1,.763),p(k+1,.841),p(k,.841),'#c79754',M.metal);
      m.quad(p(k,.841),p(k+1,.841),p(k+1,5.415),p(k,5.415),grout,M.flat);
      m.quad(p(k,5.415),p(k+1,5.415),p(k+1,5.656),p(k,5.656),k%5?jade:copper,M.metal);
    }
    for(let i=0;i<6;i++){
      const a=door+i*TAU/6,b=Q(a,.036,z+.021),c=Q(a,.668,z+.021);
      for(const side of [-1,1])m.tri(b,Q(a+side*.392,.373,z+.021),c,side>0?'#ecd4a1':'#c79e66',M.flat);
    }
    for(const [j,n] of [5,4,2,2,2].entries()){
      const r=.86+j*.91,R=r+.878;
      for(let i=0;i<40;i+=n){
        const a=i+(j%2)*n/2,c=clay[Math.floor(H(i,j+60)*5)];
        for(let k=0;k<n;k++){
          const x=a+k,y=x+1,s=k?0:.087,e=k===n-1?.087:0;
          // 缝口倒角压入底灰，步行时仍在同一格，避免反光淹没砂浆。
          const A=p(x+s,r,.023),B=p(x+s,R,.023),C=p(y-e,R,.023),D=p(y-e,r,.023);
          m.quad(A,B,C,D,c,M.flat);
          m.quad(A,D,p(y-e,r-.017),p(x+s,r-.017),tint(c,.86),M.flat);
          m.quad(B,C,p(y-e,R+.016),p(x+s,R+.016),tint(c,1.03),M.flat);
          if(s)m.quad(A,B,p(x,R),p(x,r),tint(c,.91),M.flat);
          if(e)m.quad(C,D,p(y,r),p(y,R),tint(c,.83),M.flat);
        }
      }
    }
  }
  function greenDoor(m) {
    const [u,v]=lm('obs'),r=5.5,z=.2,n=40;
    const door=Math.atan2(40.4-v,24-u),heading=i=>door+TAU*i/n;
    const Q=(t,d,h)=>radial(u,v,t,d,h);
    const shell=[[.21,r],[3.63,r],[7.85,5.36],[10.64,4.81],[12.72,3.74],[13.98,2.41],[14.52,.917]];
    const skin=(i,j)=>Q(heading(i),shell[j][1],shell[j][0]);
    lathe(m,u,v,[[GT-.48,r+.115,'#928366'],[GT-.045,r+.262,'#b4a181'],[z-.133,r+.262,'#bda87f'],
      [z,r+.156]],n,door);
    gardenTiles(m,Q,door,z);
    for(let i=0;i<n;i++){
      const slot=i<2||i>=n-2||i>=15&&i<19;
      const longRib=(i%2===0&&i!==16&&i!==18&&i!==0)||i===15||i===19;
      if(!slot){
        const slab=(d,h,H,c,mat)=>m.quad(Q(heading(i),d,h),Q(heading(i+1),d,h),Q(heading(i+1),d,H),Q(heading(i),d,H),c,mat);
        slab(r+.04,z,z+.81,'#967c56',M.plank);
        slab(r+.073,z+.71,z+.94,jade,M.metal);
        slab(r+.063,z+.95,z+1.11,'#b48c48',M.metal);
        m.quad(Q(heading(i),r-.097,1.31),Q(heading(i+1),r-.097,1.31),Q(heading(i+1),r+.081,1.31),Q(heading(i),r+.081,1.31),'#c79756',M.metal);
      }
      for(let j=0;j<shell.length-1;j++){
        if(j<3 && slot)continue;
        m.quad(skin(i,j),skin(i+1,j),skin(i+1,j+1),skin(i,j+1),j<2?'#c2eced':'#a3e0e6',M.glass);
      }
      for(const j of [1,2,3,5,6]){
        if(j<3&&slot)continue;
        m.stem(skin(i,j),skin(i+1,j),j===3?.041:.027,j===3?.041:.027,j===2?'#bd995d':'#576f66',M.metal,4);
      }
      if(longRib || i%2===0){
        const k=longRib?0:3, points=shell.slice(k).map((_,j)=>skin(i,j+k));
        rootLine(m,points,k?.053:.078,.047,i%4===0?'#55776a':'#876d47',M.metal,5);
        if(!k){
          const [x,y]=skin(i,0);
          lathe(m,x,y,[[z,.137,metal,M.metal],[z+.922,.108,copper,M.metal],[z+1.128,.095,copper,M.metal],[z+1.18,0]],6);
        }
      }
    }
    // 屋脊上的小风帽与短滴檐，中心收在罩顶下，没有反向尖角。
    lathe(m,u,v,[[14.39,.957,jade,M.metal],[14.59,1.05,'#436e64',M.metal],[15.135,.464,'#678974',M.metal],
      [15.28,.36,copper,M.metal],[15.37,.151,copper,M.metal],[15.86,.093,metal,M.metal],[16.19,0]],16,door);
    for(const j of [0,17]){
      const t=heading(j),outer=j===17,R=5.41,span=Math.PI*R*.1;
      const p=(s,h,d)=>Q(t+s/R,R+d,h),S=7.963;
      for(const side of [-1,1]){
        const [x,y]=p((span+.09)*side,z,.069);
        pillar(m,x,y,z,S,.168);
        const b=p((span+.09)*side,S,.113),a=p(span*side,9,.093);
        m.stem(b,a,.073,.052,jade,M.metal,4);
      }
      voussoirs(m,p,S,span,2.297,.193,.529,'#c0aa80',11);
      for(let i=0;i<12;i++){
        const q=(k,top)=>{
          const a=k*Math.PI/12, s=-Math.cos(a)*span;
          return top?p(s,10.68,-.598):p(s,S+Math.sin(a)*2.297,-.492);
        };
        m.quad(q(i,0),q(i+1,0),q(i+1,1),q(i,1),'#a4d0c9',M.glass);
        if(i%3===0)m.stem(q(i,0),q(i,1),.031,.031,jade,M.metal,4);
      }
      if(outer) {
        // 向海的一侧只铺石到连续的草地，最外一块也由岸边岩层托住。
        for(let k=0;k<3;k++){
          const d=.42+k*.69,[x,y]=p(0,GT,d),[a,rr]=polar(x,y);
          if(rr>rimR(a)-.77)break;
          lathe(m,x,y,[[GT-.14,.64,'#887663'],[GT+.046,.604,'#bbab89'],[GT+.058,0]],7,t+k);
        }
        for(const s of [-1,1]){
          const [x,y]=p(s*(span+.46),GT,.697);
          mound(m,x,y,GT-.04,.481,.462,.569,'#759850',M.grass,s+8,8);
          for(let k=0;k<5;k++){
            const [a,b]=radial(x,y,k*2.268,.21,0);
            blossom(m,a,b,GT+.199,.676+H(k,72)*.528,.119,k%2?'#f7b277':'#f1e0ac',k+71);
          }
        }
      }
    }
  }
  // 桥面顺着西岸的旧街走。两座低拱、一座高拱横跨水渠，水街可以从桥洞里穿过。
  function bridge(m) {
    const [u,v]=P(LM2.bridge[0]*D,16.96,0), z=FLOOR, t=LM2.bridge[0]*D-Math.PI/2;
    const w=1.54, deck=z+4.43;
    rot(m,u,v,t,()=>{
      for(const [a,b] of [[-4.59,-1.84],[-1.49,1.49],[1.84,4.59]]){
        const cv=v+(a+b)*.5, high=a<0 && b>0;
        const p=(s,h,d)=>[u+w+d,cv+s,h], r=(b-a)*.5;
        voussoirs(m,p,z+2.22,r,high?1.38:1.12,.185,2*w+.085,'#c5b7a0',11,deck-.23);
      }
      for(const j of [-4.78,-1.671,1.671,4.78]){
        const y=v+j;
        m.box(u-w,y-.19,z,u+w,y+.19,z+2.22,'#b3a790',M.stone);
        for(const sign of [-1,1]){
          const x=u+w*sign;
          lathe(m,x,y,[[z,.362,'#867f6f'],[z+.46,.351,'#afaa90'],[z+.73,.242,'#b2ab96'],
            [z+2,.205,'#928d79'],[z+2.22,.29,bone],[z+2.22,0]],6);
        }
      }
      // 两段栏杆已经坠落，只余几截受潮的柱脚。靠近台阶的石板长短不一。
      m.box(u-w-.08,v-4.97,deck-.24,u+w+.08,v+4.97,deck,'#bdae94',M.stone);
      for(const sign of [-1,1]){
        const x=u+sign*(w-.07), a=v+4.96*sign;
        for(let j=0;j<4;j++){
          const y=a+sign*(.18+j*.346),r=w+.12+j*.034;
          m.box(u-r,y-.177,z,u+r,y+.177,deck-.88*(j+1),j%2?'#bfb39b':'#b3a790',M.stone);
        }
        const rail=[-4.79,-3.3,-1.67,0,1.67,3.3,4.79];
        for(let j=0;j<rail.length;j++){
          const y=v+rail[j],gone=(sign<0?j===2:j===5);
          lathe(m,x,y,[[deck,.161,'#a19381'],[deck+(gone?.34:1.16),.113,jade,M.metal],
              [deck+(gone?.39:1.36),.154,'#bdae93'],[deck+(gone?.49:1.53),0]],6);
          if(j===0 || (sign<0?j===2||j===3:j===5||j===6))continue;
          m.box(x-.106,v+rail[j-1],deck+.99,x+.106,y,deck+1.22,'#c5bba5',M.stone);
          m.box(x-.065,v+rail[j-1],deck+.34,x+.065,y,deck+.45,jade,M.metal);
        }
      }
      reef(m,u-w+.12,v-1.72,deck,.96,25);
      waterPlant(m,u+w+.25,v+4.82,z,2.31,119,1);
      waterPlant(m,u-w-.02,v+1.29,z,1.81,33);
      // 搁在桥墩旁的残舟，半截压在泥沙里，断开的肋骨朝向船铃。
      const hull=(k,d,level)=>{
        const f=k/4, width=Math.sqrt(1-f*f*.92);
        return [u-2.61+d*width*(.16+.33*level),v+f*1.73,z+.40*f*f+.89*level];
      };
      for(const side of [-1,1]){
        for(let k=-4;k<4;k++)for(const g of [0,.52]) {
          if(side<0&&g>0&&k<-1)continue;
          const h=g?.96:.52;
          m.quad(hull(k,side,g),hull(k+1,side,g),hull(k+1,side,h),hull(k,side,h),g?'#815337':'#543d32',M.plank);
        }
        for(const k of [-4,4])m.quad(hull(k,side,0),hull(k,side,.96),hull(k,0,.96),hull(k,0,0),'#74533a',M.plank);
      }
      for(const k of [-3,-1,1,3]){
        const t=hull(k,-1,k<0?.59:.98),h=hull(k,1,.98);
        rootLine(m,[t,hull(k,-1,.13),hull(k,1,.13),h],.045,.036,'#af8660',M.plank,4);
        if(k>0)m.stem(hull(k,1,.69),hull(k,-1,.69),.089,.083,'#79523a',M.plank,4);
      }
      mound(m,u-2.7,v-.94,z,.69,.98,.41,'#b3a784',M.soil,171);
      waterPlant(m,u-2.81,v-.62,z+.31,1.2,231);
    });
  }
  // 鼓楼、旧城墙的塔楼与伯爵府角楼。檐下有分层石托，残缺的塔顶不再用圆顶把断口盖平。
  function turret(m,x,y,z,h,r,sp,sd,roof='#4a687a') {
    const t=(sd*.618%1)*TAU,n=12;
    lathe(m,x,y,[
      [z,r*1.12,'#857c69'],[z+.82,r*1.1,'#aba18c'],[z+1.23,r,'#c0b79f'],
      [h-1.35,r*.92,'#9f957f'],[h-1.16,r*.985,jade,M.metal],
      [h-.99,r*.985,'#b2ac8e'],[h-.37,r*1.11,bone],[h,r*1.11,'#ad9f88'],[h,0]
    ],n,t);
    for(let k=0;k<6;k++){
      const a=k*TAU/6+t, p=(ori,z,d)=>radial(x,y,a+ori,r*d,z);
      m.quad(p(-.139,h-1.25,.962),p(.139,h-1.25,.962),p(.116,h-.49,1.095),p(-.116,h-.49,1.095),'#8d866f',M.stone);
      m.tri(p(-.116,h-.49,1.095),p(.116,h-.49,1.095),p(0,h-.75,1.11),copper,M.metal);
    }
    if(sp) {
      lathe(m,x,y,[
        [h-.035,r*1.13,jade,M.metal],[h+.137,r*1.15,roof,M.tile],[h+sp*.31,r*.69,roof,M.tile],
        [h+sp*.85,r*.162,copper,M.metal],[h+sp*.94,r*.194,metal,M.metal],[h+sp,0]
      ],n,t);
      for(let i=1;i<12;i+=2){
        const a=t+i*TAU/n;
        rootLine(m,[radial(x,y,a,r*1.15,h+.14),radial(x,y,a,r*.7,h+sp*.31),
          radial(x,y,a,r*.161,h+sp*.85)],.032,.016,jade,M.metal,3);
      }
    }else{
      for(let i=0;i<n;i++){
        const a=t+i*TAU/n,b=a+TAU/n,v=H(sd,i)*1.24;
        if(v<.34)continue;
        const p=(a,k,z)=>radial(x,y,a,k*r,h+z);
        m.quad(p(a,.955,0),p(b,.955,0),p(b,.955,v*.78),p(a,.955,v),'#b6ac91',M.stone);
        m.quad(p(b,.74,0),p(a,.74,0),p(a,.74,v*.91),p(b,.74,v*.78),'#8f856e',M.stone);
        m.quad(p(a,.955,v),p(b,.955,v*.78),p(b,.74,v*.78),p(a,.74,v*.91),'#968a74',M.rock);
        for(const q of [a,b]){
          const end=q===a?v:v*.78;
          m.quad(p(q,.955,0),p(q,.74,0),p(q,.74,end*(q===a?.91:1)),p(q,.955,end),'#7f796d',M.rock);
        }
      }
      mound(m,x,y,h,r*.84,r*.73,.47,'#73826c',M.soil,sd,8);
      waterPlant(m,x-r*.19,y+r*.17,h+.21,1.46,sd);
    }
  }
  // 城墙沿着洞壁回转，墙背嵌入岩层，避开天井、钟室和天文台。城门后是塌落的山路。
  function cityWall(m) {
    const N=96, A=k=>TAU*k/N;
    const corner=(t,z,d=0)=>P(t,basR(t)-1.32+d,z);
    const voidAt=i=>{
      const [x,y]=corner(A(i+.5),0);
      return Math.abs(angleDiff(A(i+.5),Math.PI/2))<.135 ||
        Math.hypot(x-ROTUNDA.u,y-ROTUNDA.v)<6.62 ||
        ['obs','clock'].some(id=>{const [u,v]=lm(id);return Math.hypot(u-x,v-y)<(id==='obs'?5.67:3.64);});
    };
    const high=i=>{
      const t=A((i+N)%N);
      return -6.82+.83*Math.cos(t*6)+.92*Math.sin(t*9)-
        7.1*Math.max(0,Math.cos(t*3-.7))**5+H((i+N)%N,83)*.56;
    };
    for(let i=0;i<N;i++){
      if(voidAt(i))continue;
      const a=A(i),b=A(i+1),h=high(i),q=(t,d,z)=>corner(t,z,d);
      const block=(s,t,z,y,w,d,col,mat=M.stone)=>{
        cliffFace(m,q(s,w,z),q(t,w,z),q(t,w,y),q(s,w,y),col,mat);
        m.quad(q(s,w,y),q(t,w,y),q(t,d,y),q(s,d,y),tint(col,1.09),mat);
        for(const k of [s,t])cliffFace(m,q(k,w,z),q(k,d,z),q(k,d,y),q(k,w,y),tint(col,.91),mat);
      };
      cliffFace(m,q(a,0,FLOOR),q(b,0,FLOOR),q(b,0,h),q(a,0,h),i%2?'#b1aa98':'#afa48d');
      m.quad(q(a,0,h),q(b,0,h),q(b,.83,h),q(a,.83,h),'#9d957e',M.stone);
      for(const [t,k] of [[a,i-1],[b,i+1]]){
        const l=voidAt(k)?FLOOR:high(k);
        if(l<h)cliffFace(m,q(t,0,l),q(t,.84,l),q(t,.84,h),q(t,0,h),'#847d6b');
      }
      block(a,b,h-.68,h-.23,-.14,.01,'#9d9079');
      if(h>-9 && H(i,49)>.18)block(a+.008,b-.021,h,h+.86+(i%3)*.137,-.03,.54,'#b6ad99');
      if(i%4===0){
        block(a+.003,a+.031,FLOOR,h-1.36,-.33,.055,'#a39780');
        block(a+.001,a+.033,h-1.36,h-.65,-.38,.055,'#bcaf98');
      }
      if(H(i,30)<.28 && h<-8.4) {
        const [x,y]=q(a+.035,.19,h);
        mound(m,x,y,h,.46,.42,.23,'#808a68',M.soil,i,6);
        waterPlant(m,x,y,h+.05,1.34+H(i,55)*1.03,i,1);
      }
    }
    for(const [i,deg] of [4,21,65,147,194,234,293,338].entries()){
      const t=deg*D,[x,y]=corner(t,0,-.22);
      if(buildingNear(x,y,1.45))continue;
      turret(m,x,y,FLOOR,i%3===0?-6.76:-9.15,1.27,i%3===0?3.07:0,i+8);
    }
    const [u,v0]=lm('gate'),v=v0-.63,p=(s,h,d)=>[u+s,v-d,h];
    // 城门拱腹留空，断裂的木闸挂在拱心上方。游到门内可以看到岩缝里的金色贝壳。
    for(const sign of [-1,1]){
      const x=u+sign*3.365;
      turret(m,x,v+.21,FLOOR,-6.53,1.29,sign<0?0:3.83,sign+41);
      pillar(m,u+sign*2.35,v-.21,UP.z,-13.65,.31);
      m.box(x-1.04,v+.15,FLOOR,x+1.04,v+1.58,-7.76,'#998e77',M.stone);
    }
    voussoirs(m,p,-13.65,2.212,3.43,.321,1.242,'#c7baa2',15,-7.76);
    m.box(u-2.69,v-.17,-7.82,u+2.69,v+1.33,-7.4,'#ac9c7e',M.stone);
    m.box(u-2.31,v+.21,-13.64,u+2.31,v+.43,-13.31,'#70503d',M.plank);
    for(let j=-4;j<=4;j++) {
      const x=u+.448*j;
      m.box(x-.052,v+.22,-13.91-H(j,204)*1.29,x+.052,v+.41,-10.13,'#706346',M.plank);
      m.box(x-.085,v+.185,-13.58,x+.085,v+.24,-13.36,'#a08459',M.metal);
    }
    dial(m,p,-8.84,.45,'star');
    for(let i=0;i<7;i++) {
      const x=u+(i-3)*.655,d=v+1.84+H(i,31)*.32;
      mound(m,x,d,FLOOR,.86,.64,4.83+H(i,38)*2.43,i%2?'#706e61':'#82785f',M.rock,i,7);
    }
    // 后壁的裂隙与广场晶洞同源，门的另一侧已经被碎岩封住。
    for(let j=0;j<7;j++){
      const x=u+(j-3)*.739,d=v+1.81+H(j,301)*.42;
      const wall=[[-24,.96],[-20.51,.71],[-17.41,.92],[-13.01,.64],[-8.22,.44]];
      lathe(m,x,d,wall.map(([z,r],k)=>[z+H(k,j+54)*2.91,r*(.829+.24*H(k+61,j)),(j+k)%3?'#746f64':'#928573',M.rock]),5,j*.49);
    }
    for(const [i,k] of [-1.71,-1.32,.48,.99,1.38].entries()){
      quartz(m,[u+k,v+1.86,-19.22-H(i,11)*2.43],[u+k+.21,v+1.02,-17.38+H(i,54)*2.64],.236+H(i,42)*.211,23+i,.66);
    }
    reef(m,u-1,v+1.29,UP.z+.19,1.81,19);
    shell(m,u+.87,v+.33,UP.z+.03,.75,-1.72);
    waterPlant(m,u+1.36,v+.23,UP.z,2.62,11);
  }
  // 四条街的转角都在实际路缘。柱脚避开门洞，朝外的短吊臂托着包铜旧灯。
  function lamps(m) {
    const street=[
      [19.96,9.84,1.21,true], [33.38,16.33,.86,false], [39.65,14.48,2.46,false],
      [36.91,30.72,.24,false], [13.74,23.77,1.26,true], [19.91,40.14,1.03,false]
    ];
    for(const [x,y,a,cool] of street) {
      const z=groundZ(x,y), p=(d,h)=>radial(x,y,a,d,z+h);
      lathe(m,x,y,[[z,.35,'#a59882'],[z+.53,.29,'#c2b295'],[z+.69,.18,copper,M.metal],
        [z+.88,.095,iron,M.metal],[z+5.92,.069,metal,M.metal],[z+6.08,.109,copper,M.metal],[z+6.29,0]],7);
      rootLine(m,[p(0,5.46),p(.21,5.85),p(.49,5.96),p(.74,5.75),p(.77,5.57)],.06,.043,iron,M.metal,5);
      m.stem(p(0,4.94),p(.49,5.93),.034,.042,copper,M.metal,4);
      lantern(m,...p(.77,4.85),cool);
    }
  }
  // 水面：整个盆地一层（第二遍半透明画，看得见底下的城）
  function water(m, o, PKF) {
    if (PKF != null) m.pk(PKF); m.quad([POND.u0, POND.v0, WL], [POND.u1, POND.v0, WL], [POND.u1, POND.v1, WL], [POND.u0, POND.v1, WL], o.snow ? '#7fb8c8' : o.eco && o.eco.algae > 0.2 ? '#5a9a4a' : '#3f9aa8', M.lake); /* 藻华的时候池水发绿 */ m.pk(0); // 水面只在池塘里
  }
  // 地下泉遇到第一层突出的片岩，分成两股水，向下逐渐拉细、散成水珠。
  const fallPoint=(i,f,w=0,thickness=0)=>{
    const t=outletAngle,side=i<4?-.94:.73,d=(i%4-1.5)*.35,dist=1.64+H(i,843)*1.28;
    return ledgeAt(t,rimR(t)+2.32+dist*f+.079*Math.sin(i*3+f*9)+thickness,
      side+d*(1+f*1.21)+.059*Math.sin(i+f*8)+w,-5.13-(22.1+H(i,842)*14.3)*f*f);
  };
  const spray=Array.from({length:31},(_,k)=>({i:k%8,phase:H(k,101),pace:.586+.237*H(k,14),
    offset:(H(k,22)-.5)*1.86,fan:(H(k,23)-.401)*1.48,size:.058+.058*H(k,24)}));
  function drawSpray(m,t,eye) {
    const mist=PP.CITY.fallMist;
    if(!mist || eye && Math.hypot(eye[0]-mist[0],eye[1]-mist[1])>89)return;
    for(const q of spray){
      const life=(q.phase+t*q.pace)%1,f=.286+life*.987,w=q.offset*life,d=q.fan*life;
      const size=q.size*(.09+.91*Math.sin(Math.PI*life)),tail=size*(.664+f*.804);
      const p=fallPoint(q.i,f,w,d),head=fallPoint(q.i,f-.017*tail,w,d);
      const a=[p[0]-size,p[1],p[2]],b=[p[0]+size,p[1]+size*.53,p[2]],c=[p[0]+size*.43,p[1]-size*.93,p[2]];
      head[2]+=tail*1.81;
      const end=[p[0]+.081*tail,p[1],p[2]-tail*3.16];
      const C='#d5efed',D='#8dccd7';
      m.tri(a,b,head,C,M.water);m.tri(b,c,head,C,M.water);m.tri(c,a,head,C,M.water);
      m.tri(b,a,end,D,M.water);m.tri(c,b,end,D,M.water);m.tri(a,c,end,D,M.water);
    }
  }
  function outflow(m, o) {
    const t = outletAngle, R = rimR(t), p = (r,side,z) => ledgeAt(t,R+r,side,z);
    const bank = (s,z) => crag(m,t+s/R,R+.32,z,1.18,1.5,9.3,110+Math.round(s*90),'#8b9581');
    bank(-2.1,-1.32); bank(1.9,-2.1);
    crag(m,t,R-.1,-4.75,2.96,2.72,11.6,75,'#7e8a7e');
    crag(m,t-.019,R+1.61,-4.27,.76,.63,3.3,74,'#a59e84');
    PP.CITY.fallMist = o.snow ? null : p(4.19,-.28,-34);
    if (o.snow) {
      for (let i=0; i<9; i++) {
        const [x,y,z] = p(1.66+.37*H(i,11),-1.6+i*.39,-5.61);
        lathe(m,x,y,[[z-1.62-H(i,9)*5,0,'#b5d9e7',M.glass],[z,.26,'#dfedf5',M.snow],[z+.45,0]],5);
      }
      return;
    }
    for (let j=0;j<2;j++) {
      const s = j ? -.93 : .65;
      m.quad(p(-1,s-.74,-3.77),p(2.36,s-.68,-5.22),p(2.5,s+.86,-5.21),p(-1,s+.77,-3.79),'#84c3c4',M.water);
    }
    const point=fallPoint;
    for(let i=0;i<8;i++) {
      const width=.196+H(i,112)*.125, w=f=>width*(1-f**1.32)+.007;
      // 细流的截面带有厚度，顺光和侧看都能读到落水的弧度。
      const section=(f,k)=>point(i,f,Math.sin(k*Math.PI*.5)*w(f),Math.cos(k*Math.PI*.5)*w(f)*.647);
      for(let j=0;j<9;j++){
        const a=j/9,b=(j+1)/9,col=['#8fc9cb','#bcdfdd','#73bdc7','#abd4db'][i%4];
        for(let k=0;k<4;k++)m.quad(section(a,k),section(a,k+1),section(b,k+1),section(b,k),tint(col,k%2?1:.931),M.water);
      }

    }
  }

  /* 草坡与水洞顶共用投影。切掉池口的四条边，岸边和洞顶不会朝池心探出半格。 */
  const shoreN=120;
  function shorePoint(t) {
    const p = P(t,basR(t)-.68,GT);
    if (overDeck(p[0],p[1])) p[2]=-.4;
    return p;
  }
  // 风里发亮的草叶。根部暗而细，叶尖随倾角变亮，不在背光处变成一排黑三角。
  function blades(m,x,y,z,h,sd,o) {
    const save=m.sway,sw=H(sd,507)*TAU,autumn=o.season==='autumn';
    const root=g3.hex(autumn?'#9e7f47':'#628450'),top=g3.hex(autumn?'#edcb75':'#c0d774');
    const N=[0,0,1];
    m.sway=.114;
    for(let i=0;i<5;i++){
      const t=sw+i*2.4,dx=Math.cos(t),dy=Math.sin(t),f=.49+.61*H(sd,510+i);
      const u=x+dx*.101,v=y+dy*.101,w=.048+.031*h;
      const a=[u-w*dy,v+w*dx,z],b=[u+w*dy,v-w*dx,z],c=[u+h*(.293*dx+.134),v+h*.276*dy,z+f*h];
      const n=unit(.37*dx,.37*dy,.827),bud=mix3(root,top,.54+.46*H(sd,87+i));
      m.triN(a,b,c,n,n,N,root,root,bud,M.leaf);
    }
    m.sway=save;
  }
  function shoreWalk(m,o) {
    const rings=new Map();
    const strip=i=>{
      if(rings.has(i))return rings.get(i);
      const a=i*TAU/shoreN,edge=shorePoint(a);
      const inner=P(a,7.36+(basR(a)-.68-7.36)*8/9,GT);
      const q=[inner,edge,crest(a,.46),crest(a,1)];
      rings.set(i,q);return q;
    };
    // 找到脚下渲染时用的同一块三角面。坡上的石板四角和草叶根部各取一次真实高度。
    const height=(x,y)=>{
      const [t,r]=polar(x,y),k=Math.floor((t+TAU)*shoreN/TAU)%shoreN,L=strip(k),R=strip(k+1);
      if(r<basR(t)-3.11)return GT;
      const sample=(a,b,c)=>{
        const dx=b[0]-a[0],dy=b[1]-a[1],ex=c[0]-a[0],ey=c[1]-a[1],det=dx*ey-dy*ex;
        const u=((x-a[0])*ey-(y-a[1])*ex)/det,v=((y-a[1])*dx-(x-a[0])*dy)/det;
        if(u>=-1e-6&&v>=-1e-6&&u+v<=1.000001)return a[2]+u*(b[2]-a[2])+v*(c[2]-a[2]);
      };
      for(let i=0;i<3;i++){
        const z=sample(L[i],L[i+1],R[i+1])??sample(L[i],R[i+1],R[i]);
        if(z!=null)return z;
      }
      return r<basR(t)-1.44?GT:null;
    };
    const colour=['#d3bf98','#c3ae8a','#d8c5a7','#bdb095','#ddcab1'];
    const step=(x,y,t,l,w,sd)=>{
      if(inPond(x,y,1))return;
      const pt=(a,b)=>{
        const dx=a*l,dy=b*w,u=x+Math.cos(t)*dx-Math.sin(t)*dy,v=y+Math.sin(t)*dx+Math.cos(t)*dy;
        return [u,v,height(u,v)];
      };
      const shape=[[-1,-.54],[-.66,-.91],[.74,-.97],[1,-.51],[.99,.53],[.57,1],[-.84,.93],[-1,.61]];
      const edge=shape.map(([a,b],j)=>pt(a*(.88+.12*H(sd,j)),b*(.87+.13*H(sd+9,j))));
      if(edge.some(p=>p[2]==null))return;
      const top=edge.map(([u,v,z])=>[u,v,z+.113]);
      const soil=edge.map(([u,v,z])=>[u,v,z-.094]),mid=[x,y,height(x,y)+.136];
      const col=o.snow?sd%4?'#e2e3da':'#c7c6ba':colour[sd%colour.length];
      for(let i=0;i<8;i++){
        const j=(i+1)%8;
        m.tri(top[i],top[j],mid,tint(col,.973+.045*H(i,sd)),o.snow?M.snow:M.flat);
        m.quad(soil[i],soil[j],top[j],top[i],tint(col,.72),M.rock);
      }
    };
    let serial=0;
    for(let i=1;i<SHORE_PATH.length;i++){
      const [a,b]=SHORE_PATH[i-1],[x,y]=SHORE_PATH[i],L=Math.hypot(x-a,y-b);
      if(L>7)continue;
      const n=Math.round(L/.814),angle=Math.atan2(y-b,x-a);
      for(let j=0;j<n;j++){
        const f=(j+.5)/n,sd=++serial;
        step(a+(x-a)*f,b+(y-b)*f,angle+.18*(H(sd,722)-.5),L/n*.454,.673+.22*H(sd,701),sd);
      }
    }
    // 阴面蕨叶、池边小花和秋天的穗丛。冬雪下保留几束枯草，剪出桥面的边界。
    const patches=[[6.45,2.52],[7.61,3.87],[9.01,4.72],[10.11,5.56],[11.39,3.84],
      [5.63,5.92],[4.86,7.86],[6.52,9.62],[4.75,11.79],[9.28,.21],[10.68,-.57],
      [12.17,-1.03],[15.33,-1.75],[17.49,-1.64],[19.4,-1.21],[19.52,5.83],
      [30.81,1.58],[31.93,5.05],[32.19,-.49],[33.84,-.49],[35.87,-.4]];
    const palette=o.season==='autumn'?['#efaa54','#f7c670','#e6ae73']:o.season==='spring'?
      ['#f2b2a9','#ffe8ca','#e999ad']:['#d3b7e2','#f8dc94','#fff1c6'];
    for(const [sd,[a,b]] of patches.entries()){
      for(let k=0;k<6;k++){
        const id=sd*11+k,t=sd+k*2.399,d=.416*Math.sqrt(k),x=a+Math.cos(t)*d,y=b+Math.sin(t)*d;
        const z=height(x,y);
        if(z==null||trailDistance(x,y)<1.064||overDeck(x,y,.164)||inPond(x,y,1.04))continue;
        const h=.89+H(id,318)*.942;
        if(o.snow){
          if(k%3===2)blades(m,x,y,z-.062,h*.68,id,{season:'autumn'});
          continue;
        }
        if(k===1||k===4)fern(m,[x,y,z-.031],t,.53+.36*H(id,91),id,false);
        else blades(m,x,y,z-.047,h*.762,id,o);
        if(k%2===0){
          const sw=m.sway;m.sway=.092;
          blossom(m,x,y,z-.076,h,.172+.067*H(sd,k+7),palette[sd%3],id);
          m.sway=sw;
        }
      }
    }
  }
  function ground(m,o) {
    const snow=!!o.snow, turf=snow ? M.snow : M.grass;
    function clip(poly,axis,x,sign) {
      const out=[];
      for(let i=0; i<poly.length; i++) {
        const a=poly[i], b=poly[(i+1)%poly.length], da=sign*(a[axis]-x), db=sign*(b[axis]-x);
        if(da>=0)out.push(a);
        if(da*db<0)out.push(mix3(a,b,da/(da-db)));
      }
      return out;
    }
    function paint(poly){
      if(poly.length<3)return;
      const c=poly.map(([x,y])=>soilColor(o,x,y));
      const down=poly.map(([x,y])=>[x,y,CEIL]),N=[0,0,1];
      for(let i=1;i+1<poly.length;i++){
        const [A,B,C]=[poly[0],poly[i],poly[i+1]];
        if(Math.abs((B[0]-A[0])*(C[1]-A[1])-(C[0]-A[0])*(B[1]-A[1]))<1e-6)continue;
        m.triN(A,B,C,N,N,N,c[0],c[i],c[i+1],turf);
        m.tri(down[0],down[i+1],down[i],'#756f5c',M.rock);
      }
    }
    // 近池的扇区只保留池外的部分。树根、甲板和岸坡的高度在共边处完全一致。
    const spoke = Array.from({length:shoreN},(_,i)=>{
      const t=i*TAU/shoreN,start=P(t,7.36,GT),end=shorePoint(t);
      return Array.from({length:10},(_,j)=>{
        const q=mix3(start,end,j/9);
        if(j!==9)q[2]=GT;
        return q;
      });
    });
    for (let i=0; i<shoreN; i++) {
      const a=spoke[i],b=spoke[(i+1)%shoreN];
      for (let j=0;j<9;j++){
        const poly=[a[j],a[j+1],b[j+1],b[j]];
        const {u0,u1,v0,v1}=POND;
        if(poly.every(q=>q[0]<=u0)||poly.every(q=>q[0]>=u1)||poly.every(q=>q[1]<=v0)||poly.every(q=>q[1]>=v1))paint(poly);
        else {
          paint(clip(poly,0,u0,-1));paint(clip(poly,0,u1,1));
          const middle=clip(clip(poly,0,u0,1),0,u1,-1);
          paint(clip(middle,1,v0,-1));paint(clip(middle,1,v1,1));
        }
      }
    }
    shoreWalk(m,o);
    plumBank(m,o);
    if(snow)return;
    const old=m.sway;
    for(let i=0;i<553;i++){
      const t=TAU*H(i,121), r=10.8+H(i,122)*(basR(t)-11.9),[x,y]=P(t,r,GT);
      if(landing(x,y,.26)||trailDistance(x,y)<.91)continue;
      const h=.49+H(i,123)*.567;
      if(i%12===2){
        const w=.43+.46*H(i,125);
        mound(m,x,y,GT-.01,w,w*.78,.27,i%5?'#8caa60':'#a59d7a',i%5?M.moss:M.rock,i);
      } else {
        blades(m,x,y,GT-.024,h,i,o);
        m.sway=.14;
        if(i%7===2)blossom(m,x,y,GT,h,.15,['#f9e1af','#ebad9b','#cdbbe6'][i%3],i);
        m.sway=old;
      }
    }
  }
  // 花瓣从花心向外舒展，水面的小睡莲与野花沿用同一折面。
  function blossom(m,x,y,z,h,r,col,sd){
    if(h>.1)m.stem([x,y,z],[x,y,z+h],.018,.013,'#6b8b4a',M.leaf,3);
    const n=r>.21?10:5,c=[x,y,z+h],b=[x,y,z+h+r*.22];
    for(let i=0;i<n;i++){
      const t=TAU*i/n+sd, w=r*(i%2?.94:.77);
      const a=radial(x,y,t-.43,w*.6,z+h+w*.36),d=radial(x,y,t+.43,w*.6,z+h+w*.36),p=radial(x,y,t,w,z+h+w*(n===10?.69:.26));
      m.tri(c,a,p,col,M.flat);m.tri(c,p,d,tint(col,.95),M.flat);
      m.tri(b,radial(x,y,t-.72,r*.3,z+h+r*.26),radial(x,y,t+.72,r*.3,z+h+r*.26),'#f2b348',M.flat);
    }
  }
  // 连通栖息地按半格统计，保留一整格水面作为岸石和承托叶之间的余量。
  const FROG_PADS=[[22.51,1.228],[27.34,1.18],[27.71,6.74]];
  // 椭圆睡莲沿叶脉内收。缺口只切到外圈，轻微翘起的边缘不会穿过青蛙的趾端。
  function lilyPad(m,x,y,z,r,t,col) {
    const n=13,center=[x,y,z];
    const ring=(i,f)=>{
      const a=i*TAU/n+.006,rim=i===n||i===0?.73:.964+.046*Math.cos(a*3+.413);
      const d=f*rim*r,u=Math.cos(a)*d,v=Math.sin(a)*d*.89;
      return [x+u*Math.cos(t)-v*Math.sin(t),y+u*Math.sin(t)+v*Math.cos(t),
        z+(f===1?.052+.022*Math.sin(a*3+.63):0)];
    };
    for(let i=0;i<n;i++){
      const j=i+1,a=ring(i,.846),b=ring(j,.846),c=ring(i,1),d=ring(j,1);
      const base=tint(col,.94+.064*Math.cos(i*1.8+t));
      m.tri(center,a,b,base,M.leaf);
      m.quad(a,c,d,b,tint(base,1.131),M.leaf);
      if(i%3===1)m.tri([x,y,z+.009],[a[0],a[1],z+.008],
        [a[0]*.943+b[0]*.057,a[1]*.943+b[1]*.057,z+.008],tint(base,1.22),M.leaf);
    }
  }
  // 青蛙和叶片同帧共用水线。中部平展，趾底比角色原点低约 0.0025 格。
  function drawFrogPad(m,x,y,wl,t,yaw) {
    const z=wl+.056+.024*Math.sin(t*1.47+x*.84+y*.46);
    lilyPad(m,x,y,z,.583,yaw+1.639,'#65995d');
    return z+.00257;
  }
  function lily(m,x,y,z,r,t,light) {
    // 两轮花瓣，中轴方向略有差异，外圈显粉色，内圈渐浅。
    for(let j=0;j<2;j++)for(let k=0;k<7;k++){
      const d=t+(k+j*.46)*TAU/7,w=r*(j?.69:1),h=r*(j?1.426:.753);
      const root=radial(x,y,d,r*.086,z),tip=radial(x,y,d,w,z+h);
      const ridge=radial(x,y,d,w*.516,z+h*.386);
      for(const side of [-1,1]){
        const p=radial(x,y,d+.374*side,w*.678,z+h*.54);
        m.tri(root,ridge,p,light?'#f3db9d':j?'#fbd6ca':'#d4738d',M.flat);
        m.tri(p,ridge,tip,light?'#fff4d9':j?'#fff0d6':'#f6a9b3',M.flat);
      }
    }
    lathe(m,x,y,[[z,.084,'#e79343',M.flat],[z+.188,.052,'#ffdb71',M.flat],[z+.22,0]],6,t);
  }
  // 北岸临水的梅树。低干顺着坡面长，花枝在人的头顶以上横展。远看疏密、近看五瓣和花药。
  function plumBank(m,o){
    const point=(x,y,z)=>[28.42+x,-2.87+y,z],wood='#674235',frost=!!o.snow;
    const spring=!frost&&o.season==='spring',autumn=!frost&&o.season==='autumn';
    const nodes=[[0,0,-.42],[.091,-.042,1.64],[-.052,.065,2.84],[-.314,.103,4.29],[-.172,.017,5.83],
      [-.329,-.086,6.96],[-.52,.05,8.23],[-.548,.103,8.98],[-.734,.113,9.625]].map(p=>point(...p));
    rootLine(m,nodes,.405,.142,wood,M.bark,8);
    for(let i=0;i<6;i++){
      const a=i*1.047+.293,c=Math.cos(a),s=Math.sin(a);
      rootLine(m,[nodes[1],point(.297*c,.297*s,.98),point(.522*c,.583*s,.49),point(.912*c,.769*s,-.032)],.144,.042,'#634338',M.bark,5);
    }
    rootLine(m,[nodes[3],point(-.614,-.065,4.93),point(-.779,-.155,5.61)],.139,.048,'#714338',M.bark,7);
    const petals=['#b83348','#e05561','#f39185','#d93646','#db584c','#ffaca4'],reds=['#a8502e','#d57542','#c18a46','#e9ad56'];
    const greens=['#43835c','#427053','#57884b','#809e55','#9fb957'];
    const leaf=(p,angle,k,t)=>{
      const a=angle+2.41*k,reach=.187+.219*H(t,k+239),dz=H(k+97,t)*.83-.423;
      const n1=[Math.sin(a)*reach*.271,-Math.cos(a)*reach*.271,0],tip=radial(p[0],p[1],a,reach,p[2]+dz);
      const mid=mix3(p,tip,.507),ridge=[mid[0],mid[1],mid[2]+.142];
      const c=autumn?reds[(t+3*k)%4]:greens[(2*t+3*k)%5];
      for(const d of [-1,1]){
        const v=mid.map((x,i)=>x+d*n1[i]);
        m.tri(p,v,ridge,tint(c,d<0?.77:.94),M.leaf);
        m.tri(ridge,v,tip,tint(c,d<0?.936:1.142),M.leaf);
      }
    };
    function flower(p,a,r,sd){
      const c=spring?(sd%3?'#ffd7cc':'#fff0df'):petals[sd%6],dark=spring?'#c2665b':'#8e2740';
      const h=.16+.47*H(sd,7),lx=Math.cos(a),ly=Math.sin(a);
      const pt=(b,w,s=0)=>{
        const u=r*w*Math.cos(b),v=r*w*Math.sin(b),z=r*s;
        return [p[0]+lx*u+ly*(h*v-z),p[1]+ly*u+lx*(z-h*v),p[2]+(v+h*z)*ZK];
      };
      for(let j=0;j<5;j++){
        const b=TAU*j/5+sd,tip=pt(b,.88+H(j,sd)*.24,.42);
        const u=pt(b-.54,.675,.29),v=pt(b+.54,.68,.29);
        m.tri(p,u,tip,tint(c,.924),M.flat);
        m.tri(p,tip,v,c,M.flat);
        m.tri(pt(b,.022,.233),pt(b-.68,.36,.361),pt(b+.68,.33,.361),dark,M.flat);
      }
      for(let j=0;j<3;j++){
        const b=j*2.094+a;
        m.tri(pt(b-.43,.182,.247),pt(b+.43,.174,.248),pt(b,.432,.603),'#ffdb8c',M.flat);
      }
    }
    const arms=[
      [5,[.213,-.271,8.294],[.864,-.335,9.278],[1.716,-.625,9.61],[2.295,-.451,10.36]],
      [6,[-.853,-.218,9.294],[-1.47,-.43,9.657],[-2.406,-.508,9.61],[-3.374,-.37,10.128]],
      [7,[-.67,.28,9.526],[-.36,1.08,10.156],[.117,1.728,10.37],[.729,2.15,11.244]],
      [8,[-1.054,.362,10.15],[-1.329,.49,11.656],[-1.168,.738,12.121],[-1.432,.914,13.053]],
      [8,[-1.598,.527,10.44],[-2.317,.803,10.62],[-3.036,1.427,11.47],[-4.012,1.828,11.988]],
      [8,[-.533,-.437,10.58],[.081,-1.107,11.39],[.895,-1.688,11.67],[1.201,-1.969,12.089]],
      [8,[-1.134,-.662,10.666],[-1.593,-1.513,10.979],[-2.443,-1.731,11.193],[-2.931,-2.178,11.754]]
    ];
    const sw=m.sway;
    for(const [i,[base,...out]] of arms.entries()){
      const line=[nodes[base],...out.map(p=>point(...p))];
      rootLine(m,line,i<2?.166:.128,.025,i%2?wood:'#774538',M.bark,6);
      for(let j=0;j<6;j++){
        const t=71+i*6+j,ix=1+Math.floor(j/2),a=2.67*t;
        const p=mix3(line[ix],line[ix+1],j%2?.91:.402);
        const h=.535+H(t,591)*1.37,w=.329+H(t,98)*.801;
        const mid=radial(...p.slice(0,2),a,w*.54,p[2]+h*.331),tip=radial(...p.slice(0,2),a-.37,w,p[2]+h);
        const twig=radial(...mid.slice(0,2),a+.772,w*.381,mid[2]+h*.431);
        rootLine(m,[p,mid,tip],.043,.012,'#814d3e',M.bark,4);
        m.stem(mid,twig,.024,.009,'#764038',M.bark,4);
        if(frost&&t%4!==1){
          const u=mix3(p,mid,.055),v=mix3(mid,tip,.289);
          rootLine(m,[[u[0],u[1],u[2]+.078],[mid[0],mid[1],mid[2]+.084],[v[0],v[1],v[2]+.039]],.042,.016,'#f1e8d9',M.snow,4);
        }
        m.sway=.076;
        for(const [k,f] of [mid,twig,mix3(mid,tip,.515),tip].entries()){
          const sd=t*4+k;
          if(!frost)for(let u=0;u<(spring?3:6);u++)leaf(f,a,u,sd);
          if(frost||spring&&sd%2===0)flower(f,Math.sin(a*k+sd)*1.51,.099+.082*H(37,sd),sd);
        }
        m.sway=sw;
      }
    }
  }
  const celadon='#3d7c78',deepInk='#284750',gilt='#ddb678',heartwood='#854d38';
  const bridgeStep=(f,s,z=0)=>[20.5+9*f,4+s,.5+Math.sin(f*Math.PI)*1.36+z];
  const QUAY_LAMPS=[2,12].map((i,j)=>{
    const [u,v,z]=bridgeStep(i/14,1.084);
    return {u,v,z:z+3.375,pk:470+j};
  });
  // 低拱上的两盏铜荷灯。外壳随桥建造，窗纸和灯芯由户外开关控制，可在地图找到。
  function quayLantern(m,o,l,interactive){
    const {u:x,v:y,z,pk}=l,old=m.pick;
    if(interactive)m.pk(pk);
    // 灯挑到扶手之外，人从内侧贴着栏杆走，头也不会撞灯檐。
    m.stem([x,y-.248,z-1.136],[x,y+.148,z-1.136],.07,.07,deepInk,M.metal,6);
    m.stem([x,y-.243,z-1.788],[x,y+.044,z-1.154],.037,.049,copper,M.metal,5);
    m.stem([x,y-.235,z-.988],[x,y+.087,z-.988],.027,.027,gilt,M.metal,4);
    const ring=(t,r,h)=>radial(x,y,t,r,z+h);
    lathe(m,x,y,[
      [z-1.112,.088,deepInk,M.metal],[z-.973,.16,gilt,M.metal],[z-.844,.158,celadon,M.metal],
      [z-.777,.23,'#5da09a',M.metal],[z-.634,.347,deepInk,M.metal],[z-.559,.351,copper,M.metal],
      [z-.515,.315,gilt,M.metal],[z-.474,.317,deepInk,M.metal],[z-.432,0]],8,Math.PI/8);
    for(let i=0;i<8;i++){
      const a=(i+.5)*Math.PI/4,pt=(t,r,h)=>ring(t+a,r,h);
      m.stem(pt(0,.258,-.516),pt(0,.297,.479),.022,.027,deepInk,M.metal,4);
      // 铜片沿灯罩折起，末端向外翻卷。
      const start=pt(.393,.232,-.49),tip=pt(.393,.313,-.14),fold=pt(.393,.328,-.368);
      m.tri(start,fold,pt(.635,.295,-.37),celadon,M.metal);
      m.tri(start,pt(.151,.295,-.37),fold,deepInk,M.metal);
      m.tri(fold,tip,pt(.635,.295,-.37),gilt,M.metal);
      m.tri(fold,pt(.151,.295,-.37),tip,copper,M.metal);
      const r=pt(0,.469,.664);
      m.tri(pt(0,.294,.455),pt(.785,.294,.455),pt(.393,.425,.532),deepInk,M.metal);
      m.tri(pt(0,.294,.455),pt(.393,.425,.532),r,celadon,M.metal);
      m.tri(pt(.785,.294,.455),pt(.785,.469,.664),pt(.393,.425,.532),celadon,M.metal);
      const top=pt(.393,.099,1.037);
      m.quad(top,pt(.393,.425,.532),r,pt(0,.263,.81),i%2?'#49736f':'#457977',M.metal);
      m.quad(top,pt(.785,.263,.81),pt(.785,.469,.664),pt(.393,.425,.532),'#3a6865',M.metal);
      m.tri(top,pt(0,.263,.81),pt(-.392,.099,1.037),celadon,M.metal);
      m.stem(r,pt(.393,.425,.532),.019,.016,copper,M.metal,3);
      m.stem(pt(.393,.425,.532),pt(.785,.469,.664),.016,.019,copper,M.metal,3);
      m.stem(r,pt(0,.265,.828),.02,.012,'#92aba1',M.metal,3);
    }
    lathe(m,x,y,[[z+.378,0,deepInk,M.metal],[z+.391,.316,gilt,M.metal],[z+.443,.316,celadon,M.metal],
      [z+.536,.272,deepInk,M.metal],[z+.598,0]],8,Math.PI/8);
    lathe(m,x,y,[[z+.9,.157,copper,M.metal],[z+1.036,.15,gilt,M.metal],[z+1.112,.073,deepInk,M.metal],
      [z+1.164,.065,gilt,M.metal],[z+1.282,.094,'#f2d397',M.metal],[z+1.54,0]],8);
    if(o.snow)for(let j=0;j<4;j++){
      const a=j*1.571+.36;
      mound(m,...ring(a,.219,.822),.14,.127,.141,'#e2ecf5',M.snow,j+24,5,true);
    }
    m.pk(old);
  }
  function quayGlass(m,x,y,z,off){
    lathe(m,x,y,[[z-.461,.23,off?'#725949':'#ee9254',off?M.glass:M.glow],
      [z-.293,.245,off?'#776955':'#ffcc77',off?M.glass:M.glow],
      [z+.239,.265,off?'#968369':'#ffe29a',off?M.glass:M.glow],[z+.424,.272]],8,Math.PI/8);
  }
  // 池石和潜水阶上的罗盘。细嵌条与脚面分开，不把平面纹样挤成小台阶。
  function windRose(m,x,y,z,r,large){
    const p=(i,len,h=0)=>radial(x,y,Math.PI*i/16,len*r,z+h);
    for(let k=0;k<(large?16:8);k++){
      const i=k*(large?2:4),j=i+(large?2:4);
      m.quad(p(i,1),p(j,1),p(j,.903),p(i,.903),k%2?gilt:copper,M.metal);
      m.tri([x,y,z],p(i,.9),p(j,.9),deepInk,M.flat);
    }
    for(let j=0;j<8;j++){
      const i=4*j,h=.009;
      const tip=p(i,j%2?.573:.89,h);
      m.tri([x,y,z+h],p(i-2.09,.301,h),tip,j%2?'#65a195':'#f7dea1',M.metal);
      m.tri([x,y,z+h],tip,p(i+2.09,.301,h),j%2?celadon:copper,M.metal);
      if(large&&j%2)m.quad(p(i,.65,h),p(i-.63,.752,h),p(i,.84,h),p(i+.63,.752,h),bone,M.flat);
    }
  }
  function tideSteps(m,h,v1,stone){
    for(let i=0;i<4;i++){
      const y=v1+.15-.61*i,top=h-.13-i*.5,far=y-.602,back=y+(i?.009:.741);
      m.box(24,far,CEIL-.42,26,back,top-.121,stone[3-i],M.stone);
      const plane=(a,b,c,d,zz,col,mat=M.flat)=>m.quad([a,b,zz],[c,b,zz],[c,d,zz],[a,d,zz],col,mat);
      m.box(23.981,far-.024,top-.121,26.019,back,top,i%2?'#b3aa91':'#cec1a6',M.flat);
      const front=far+.021;
      plane(24.023,front,25.977,front+.072,top+.009,celadon);
      plane(24.048,front+.072,25.952,front+.089,top+.009,gilt,M.metal);
      for(const s of [-1,1]){
        const X=25+.836*s,Y=25+.67*s;
        plane(X-.045,front+.099,X+.045,back-.03,top+.009,'#837869');
        plane(X-.019,front+.099,X+.019,back-.03,top+.018,'#ddbd88',M.metal);
        for(let k=0;k<3;k++){
          const x=Y-s*k*.078,r=k===1?.031:.022;
          plane(x-r,front+.19,x+r,front+.344,top+.011,k===1?celadon:copper,M.metal);
        }
      }
      windRose(m,25,i?y-.269:y+.072,top+.015,i?.165:.513,i===0);
      if(!i)for(const sign of [-1,1]){
        for(let a=0;a<3;a++){
          const x=25+sign*.662,yy=y-.048+.223*a;
          m.quad([x-.047,yy,top+.013],[x,yy-.072,top+.013],[x+.047,yy,top+.013],[x,yy+.072,top+.013],a===1?celadon:copper,M.flat);
        }
      }
      // 显示池水逐级浸深的测刻，能从水下看清阶梯的上沿。
      for(const sign of [-1,1]){
        const x=25+sign*1.004;
        for(let k=0;k<4;k++){
          const a=top-.158-k*.086,b=a-.03;
          m.quad([x,far+.045,a],[x,far+(k?.139:.257),a],[x,far+(k?.139:.257),b],[x,far+.045,b],k?celadon:gilt,M.metal);
        }
      }
    }
  }
  function quayFixtures(m,o,active){
    for(const l of QUAY_LAMPS)quayLantern(m,o,l,active);
  }
  function bridgeRail(m,o,n,side){
    const pt=bridgeStep,q=side*.841,width=.047;
    for(let i=0;i<n;i++){
      const A=(s,z)=>pt(i/n,q+s,z),B=(s,z)=>pt((i+1)/n,q+s,z);
      const strake=(r,h,c,mat)=>{
        m.quad(A(-r,h),B(-r,h),B(r,h),A(r,h),c,mat);
      };
      strake(.114,.145,celadon,M.metal);
      for(const dir of [-1,1]){
        const w=dir*.114;
        m.quad(A(w,.104),B(w,.104),B(w,-.05),A(w,-.05),'#35595e',M.metal);
        m.quad(A(w,.152),B(w,.152),B(w,.104),A(w,.104),gilt,M.metal);
      }
      m.stem(A(0,.606),B(0,.606),width,width,'#4a7071',M.metal,5);
      m.stem(A(0,2.041),B(0,2.041),.044,.044,copper,M.metal,5);
      m.stem(A(0,2.285),B(0,2.285),.079,.079,heartwood,M.plank,6);
      strake(.037,2.478,o.snow?'#dbe9ec':'#cb964f',o.snow?M.snow:M.metal);
      if(i%2)continue;
      // 折成两段以贴合拱背，避免以弦代弧时装饰件悬在扶手下。
      const knot=(t,z,w=0)=>pt((i+t)/n,q+side*w,z);
      const low=knot(1,.615),high=knot(1,2.039);
      for(const d of [-1,1]){
        const shoulder=knot(1+d*.92,1.35),edge=knot(1+d*.44,1.35);
        m.stem(shoulder,low,.023,.023,celadon,M.metal,4);
        m.stem(high,shoulder,.023,.023,celadon,M.metal,4);
        m.stem(knot(1,.85),edge,.021,.021,copper,M.metal,4);
        m.stem(knot(1,1.836),edge,.021,.021,copper,M.metal,4);
        m.tri(knot(1,.98),knot(1,1.68),knot(1+d*.219,1.339),d>0?'#568888':'#9eaf8c',M.metal);
      }
    }
    for(let j=0;j<=n;j+=2){
      const [x,y,z]=pt(j/n,q);
      const lamp=side===1&&(j===2||j===12);
      lathe(m,x,y,[
        [z-.17,.155,deepInk,M.metal],[z+.193,.162,copper,M.metal],[z+.26,.162,'#4f7975',M.metal],
        [z+.405,.116,deepInk,M.metal],[z+.466,.114,heartwood,M.plank],[z+1.814,.084,copper,M.metal],
        [z+1.923,.126,deepInk,M.metal],[z+2.354,.129,gilt,M.metal],[z+2.46,.165,celadon,M.metal],
        [z+2.568,.162,'#92aca2',M.metal],[z+2.664,.082,gilt,M.metal],[z+2.844,0]],6,Math.PI/6);
      if(!lamp&&o.snow&&j%6!==4)mound(m,x,y,z+2.583,.154,.156,.214,'#e3ebef',M.snow,j+49,6,true);
    }
  }
  function bondStone(m,a,b,c,d,z,k,o){
    const x=(a+c)*.5,y=(b+d)*.5,broad=k<14,s=broad?1:0;
    const width=(broad?c-a:d-b)*.5,r=.068,h=z+.008;
    const p=(l,g,t=0)=>[x+(s?l:-g),y+(s?g:l),h+t];
    for(const q of [-1,1]){
      const g=q*.333;
      m.quad(p(-width+.01,g-r*.453),p(width-.01,g-r*.453),p(width-.01,g+r*.45),p(-width+.01,g+r*.45),celadon,M.flat);
      m.quad(p(-width+.01,g+.036),p(width-.01,g+.036),p(width-.01,g+.061),p(-width+.01,g+.061),copper,M.metal);
      const e=p((width-.083)*q,0);
      m.tri(p((width-.022)*q,-.142),p((width-.022)*q,.142),e,'#8d9077',M.flat);
    }
    if(k%3===1)windRose(m,x,y,h+.007,.185,false);
    if(o.snow&&(k<8||k===9||k===12||k%3!==0)){
      // 风从池面掠过，积雪薄薄伏在两侧砌石上，踏脚处保留清扫过的青铜镶边。
      const sign=k<8||k>=21?-1:1,seed=k*31;
      const extent=width*(.51+H(seed,61)*.44),offset=(width-extent)*(2*H(seed,88)-1);
      const norm=[0,0,1],tint0=g3.hex('#bdced9'),tint1=g3.hex('#dde9f3'),tint2=g3.hex('#f8faf8');
      let last;
      for(let j=0;j<=8;j++){
        const f=j/8,t=f*2-1,crest=.06+.94*Math.sin(f*Math.PI)**.48;
        const l=t*extent+offset,w=.218*crest*(.8+H(k,11+j)*.22),drift=(.227+.05*Math.sin(f*4.82+seed))*sign;
        const h0=(.143+.092*H(seed,j+34))*crest;
        const layer=[[-1,-.027],[-.811,.456],[-.475,.83],[.23,1],[.792,.58],[1,-.026]].map(([r,q])=>{
          const high=q<0?-.027:q*h0;
          const nv=unit(s?0:-r,s?r:0,r<-.82||r>.84?.56:1.59);
          return [p(l,drift+r*w,high),q>.77?norm:nv,q<.15?tint0:q<.79?tint1:tint2];
        });
        if(last)for(let j=0;j<layer.length-1;j++){
          const [a,b,c,d]=[last[j],layer[j],layer[j+1],last[j+1]];
          m.triN(a[0],b[0],c[0],a[1],b[1],c[1],a[2],b[2],c[2],M.flat);
          m.triN(a[0],c[0],d[0],a[1],c[1],d[1],a[2],c[2],d[2],M.flat);
        }
        last=layer;
      }
    }
  }
  // 池岸的石阶、拱桥共用高度，桥的桥面、侧石和拱腹共用顶点。
  function pond(m,o,active) {
    const {u0,v0,u1,v1}=POND,h=.45,w=.89;
    const stone = ['#c9bba6','#baad94','#c9c3ae','#c5b9a2','#b9b09c'];
    const coping=(a,b,c,d,k)=>{
      const z=h+H(k,5)*.065;
      // 砌缝后有完整的内衬，从岸上斜看不会透出池底下的黑线。
      m.box(a,b,CEIL-.38,c,d,z-.32,'#918777',M.stone);
      if(k<14)m.box(a-.043,b+.017,CEIL-.319,c+.033,d-.017,z-.19,'#776d62',M.flat);
      else m.box(a+.017,b-.041,CEIL-.315,c-.017,d+.041,z-.19,'#776d62',M.flat);
      m.box(a-.026,b-.026,z-.32,c+.026,d+.026,z,stone[k%5],M.stone);
      bondStone(m,a,b,c,d,z,k,o);
      if(o.snow||k%5>1)return;
      for(let j=0;j<3;j++){
        const x=a+(c-a)*(.17+.22*j),y=b+(d-b)*(.29+H(k,j)*.43);
        mound(m,x,y,z,.21+.19*H(k,j+5),.24,.095+.11*H(j+7,k),j%2?'#81a247':'#6a8b51',M.moss,k+j,6);
      }
    };
    const north=(lo,hi,v,k,n)=>{
      for(let j=0;j<n;j++)coping(lo+j*(hi-lo)/n+.031,v,lo+(j+1)*(hi-lo)/n-.031,v+w,k+j);
    };
    north(u0-w,u1+w,v0-w,0,8);
    north(u0-w,24,v1,8,3);north(26,u1+w,v1,11,3);
    for(const [j,x] of [u0-w,u1].entries())for(let i=0;i<7;i++){
      coping(x,v0+i*(v1-v0)/7+.03,x+w,v0+(i+1)*(v1-v0)/7-.03,14+j*7+i);
    }
    tideSteps(m,h,v1,stone);
    const pt=bridgeStep;
    const n=14;
    for(let i=0;i<n;i++){
      const a=i/n,b=(i+1)/n,c=stone[(i+1)%5],dp=f=>-.49-1.08*(1-Math.sin(f*Math.PI));
      m.quad(pt(a,-.82),pt(b,-.82),pt(b,.82),pt(a,.82),c,M.stone);
      m.quad(pt(a,-.82,dp(a)),pt(a,.82,dp(a)),pt(b,.82,dp(b)),pt(b,-.82,dp(b)),'#95836c',M.stone);
      for(const s of [-.82,.82]){
        m.quad(pt(a,s),pt(b,s),pt(b,s,dp(b)),pt(a,s,dp(a)),c,M.stone);
        const edge=s*1.038,band=s*1.014;
        m.quad(pt(a,edge,.019),pt(b,edge,.019),pt(b,edge,-.131),pt(a,edge,-.131),i%3===1?copper:jade,M.metal);
        m.quad(pt(a,edge,.019),pt(b,edge,.019),pt(b,s),pt(a,s),bone,M.stone);
        m.quad(pt(a,band,-.131),pt(b,band,-.131),pt(b,band,dp(b)),pt(a,band,dp(a)),i%3?c:'#ddcfae',M.flat);
        const w=s*.751;
        const bandTop=(l,r,h,col,mat)=>m.quad(pt(a,l,h),pt(b,l,h),pt(b,r,h),pt(a,r,h),col,mat);
        bandTop(w-.088,w+.088,.013,celadon,M.flat);
        for(const g of [-.087,.087])bandTop(w+g-.012,w+g+.012,.019,gilt,M.metal);
        const mid=(x,y)=>mix3(pt(a,y,.032),pt(b,y,.032),x);
        m.quad(mid(.234,w),mid(.5,w-.062),mid(.766,w),mid(.5,w+.062),i%3?copper:bone,M.flat);
        m.quad(pt(a,band*1.012,-.177),pt(b,band*1.012,-.177),pt(b,band*1.012,-.313),pt(a,band*1.012,-.313),deepInk,M.metal);
      }
      // 桥面砌缝沿着真实弧面收边。
      const l=pt(a,-.518,.025),u=pt(a,.518,.025);
      m.quad(l,mix3(l,pt(b,-.518,.025),.053),mix3(u,pt(b,.518,.025),.053),u,'#847966',M.flat);
    }
    for(const side of [-1,1])bridgeRail(m,o,n,side);
    quayFixtures(m,o,active);
    // 让出钓线、下潜点和能看见天窗的中轴，水草只沿有沉土的石缝生长。
    const pads=[[21.45,1.53,.384],[21.51,.464,.33],[21.38,2.23,.27],[28.31,1.43,.427],[28.26,.491,.41],
      [28.58,2.307,.325],[28.56,7.21,.372],[27.28,7.56,.318],[21.481,6.36,.409],[22.241,7.18,.406],[21.38,7.53,.271]];
    const sw=m.sway;
    m.sway=.052;
    if(!o.snow)for(const [i,[x,y,r]] of pads.entries()){
      const z=WL+.042+i*.002;
      lilyPad(m,x,y,z,r,i*1.619,o.season==='autumn'?i%3?'#868d4e':'#b6a359':i%3?'#538955':'#739d57');
      if(i%3===0&&o.season!=='autumn')lily(m,x,y,z,r*.717,i,!!(i%2));
    }
    // 香蒲长在内壁的苔根上，叶片向水面展开。避开睡莲和拱桥，不穿透岸边铺石。
    for(const [i,[x,y,t]] of [[22.991,.151,TAU/4],[26.599,.151,TAU/4],[21.151,5.554,0],
      [28.849,2.801,Math.PI],[28.849,6.314,Math.PI]].entries()){
      m.sway=.02;
      const dry=o.snow||o.season==='autumn';
      mound(m,x,y,WL-.383,.231,.247,.202,'#58724f',M.leaf,i+60,6);
      m.sway=.081;
      for(let j=0;j<10;j++){
        const a=t+2.61*(H(i+51,j)-.5),blade=j%4!==1;
        const p=radial(x,y,a,.093,WL-.271),tip=radial(x,y,a,blade?.427:.231,WL+(blade?1.331:2.102)+H(i+12,j)*1.467);
        if(blade){
          const side=(pt,r)=>[pt[0]-Math.sin(a)*r,pt[1]+Math.cos(a)*r,pt[2]];
          const mid=radial(...mix3(p,tip,.694).slice(0,2),a,-.073,p[2]+.69*(tip[2]-p[2]));
          const c=dry?(j%3?'#a08a62':'#cdab67'):(j%3?'#58854e':'#8ea353'),b=side(mid,-.054),d=side(mid,.054);
          m.quad(side(p,-.034),side(p,.034),d,b,tint(c,.84),M.leaf);
          m.tri(b,d,tip,c,M.leaf);
        }else{
          const head=mix3(p,tip,.831);
          m.stem(p,head,.024,.018,dry?'#a38859':'#668545',M.leaf,4);
          m.stem(head,tip,.058,.046,dry?'#935d36':'#aa6941',M.flat,5);
          m.stem(tip,[tip[0],tip[1],tip[2]+.087],.031,.009,bone,M.flat,4);
        }
      }
    }
    m.sway=sw;
  }
  // 四座柱廊共用工法，但海流损毁的方向、石饰与屋面保留程度各不相同。
  // 四处小殿保留航海人的生活器物，分别纪念交易、海潮、计时和已消失的珊瑚礁。
  function shrineTable(m,x,y,z,idx){
    if(idx===0){
      const p=(s,h,d=0)=>[x+s,y+d,z+h];
      lathe(m,x,y,[[z,.27,jade,M.metal],[z+.24,.197,copper,M.metal],
        [z+.36,.07,metal,M.metal],[z+1.87,.057,copper,M.metal],[z+2.01,.146,copper,M.metal],[z+2.21,0]],7);
      m.stem(p(-.847,1.667),p(.847,1.907),.043,.037,copper,M.metal,5);
      for(const s of [-1,1]){
        const ax=x+s*.76,h=z+.612+s*.11;
        lathe(m,ax,y,[[h-.247,0,metal,M.metal],[h-.126,.334,copper,M.metal],
          [h,.377,'#946437',M.metal],[h,.318,jade,M.metal],[h-.17,0]],9);
        for(let j=0;j<3;j++)m.stem(radial(ax,y,j*TAU/3,.347,h),p(s*.76,1.78+s*.11),.016,.013,copper,M.metal,3);
      }
    }else if(idx===1) {
      shell(m,x,y+.174,z,.979,-1.49);
      const a=x+.05,b=y-.317,h=z+.59;
      lathe(m,a,b,[[h-.291,0,'#92ada1',M.metal],[h-.177,.132,'#ffd598',M.pcrys],
        [h+.098,.141,'#ffecca',M.pcrys],[h+.317,0]],8);
    }else if(idx===2) {
      lathe(m,x,y,[[z,.39,copper,M.metal],[z+.21,.681,metal,M.metal],[z+.31,.699,jade,M.metal],[z+.31,0]],16);
      for(let i=0;i<15;i++) {
        const t=i*TAU/15, p=(a,d)=>radial(x,y,t+a,d,z+.347);
        m.tri(p(0,i%3?.41:.213),p(-.051,.642),p(.051,.642),copper,M.metal);
      }
      m.tri([x,y,z+.316],[x+.432,y-.169,z+.316],[x+.415,y-.161,z+1.581],copper,M.metal);
    }else{
      coral(m,x-.07,y,z,1.987,193);
      shell(m,x+.217,y-.095,z,.481,-.931);
    }
  }
  function temples(m){
    for(const [idx,[x,y]] of TEMPLES.entries()){
      const z=groundZ(x,y),r=[2.84,2.71,2.56,3.16][idx],start=[.21,-.4,.62,.19][idx],R=r+.4;
      const gone=[[5],[2,3],[6,7],[0,1,7]][idx],h=[7.7,8.25,7.4,7.9][idx],top=z+h;
      const roof=['#698f83','#577979','#567692','#678780'][idx];
      lathe(m,x,y,[[z-.12,r+.83,'#a49377'],[z+.32,r+.83,'#c2b69d'],[z+.32,r+.51,'#ac9e8b'],
        [z+.67,r+.51,'#cabda2'],[z+.67,r+.25,'#b8aa96'],[z+.99,r+.25,'#d7c9ab'],[z+.99,0]],24);
      for(let j=0;j<8;j++){
        const a=j*TAU/8+start,[u,v]=radial(x,y,a,r,0);
        const broken=gone.includes(j),ht=broken?z+1.42+H(idx+8,j)*2.71:top;
        pillar(m,u,v,z+.99,ht,.232,broken);
        if(broken){
          if(j===gone[idx===3?2:0])reef(m,u,v,ht+.094,.872,idx*11+j);
          else if((j+idx)%3===1)sponges(m,[u,v,ht+.029],a,.634,idx+j,3);
          const q=radial(x,y,a,r-.49,z+.99);
          mound(m,...q,.29,.24,.24,'#a79e85',M.rock,j+18);
          if(j===gone[gone.length-1]){
            const rt=radial(x,y,a+.14,r-.465,z+1.01);
            mound(m,...rt,.42,.35,.254,'#948b68',M.soil,j+15);
            fanReef(m,rt,start+.42,idx===3?1.27:2.03,idx+j);
            waterPlant(m,...radial(x,y,a+.099,r-.384,z+1.074),1.32,j+75,1);
          }
        }
      }
      // 连梁从一根完好的柱子落到下一根；坍塌处连同屋面一并缺失。
      const n=32, p=(i,r,h)=>radial(x,y,start+i*TAU/n,r,h);
      for(let i=0;i<n;i++){
        const span=Math.floor(i/4);
        if(gone.includes(span)||gone.includes((span+1)%8))continue;
        const j=i+1;
        for(const [rr,rr2,h1,h2,c] of [[R-.72,R,top,top,bone],[R,R,top,top+.42,'#b3a592'],
          [R-.72,R-.72,top,top+.42,'#afa089'],[R-.72,R+.09,top+.42,top+.49,'#c8ba99']])
          m.quad(p(i,rr,h1),p(j,rr,h1),p(j,rr2,h2),p(i,rr2,h2),c,M.stone);
        const rows=[[R+.13,.51],[R-.12,.99],[R*.74,1.93],[R*.39,2.73],[R*.25,2.88]];
        // 每座圆殿都有一圈嵌贝壳的铜滴水檐，缺失部分露出弯曲的尾端。
        const rain=(q,d,h)=>p(q,R+d,top+h);
        m.quad(rain(i,.132,.512),rain(j,.132,.512),rain(j,.139,.425),rain(i,.139,.425),jade,M.metal);
        m.quad(rain(i,-.009,.425),rain(j,-.009,.425),rain(j,.139,.425),rain(i,.139,.425),'#815e3c',M.metal);
        const star=(q,h)=>rain(i+q,.015,h);
        if(i%2||H(i,idx)>.24) {
          m.tri(star(.08,.246),star(.5,.346),star(.5,.147),i%2?jade:'#b58654',M.metal);
          m.tri(star(.5,.346),star(.5,.147),star(.922,.246),i%2?'#88b098':'#dab670',M.metal);
        }
        if(i%7===idx&&i%4!==0) {
          const t=start+TAU*(i+.36)/n;
          const seed=i*11+idx+71, s=H(i,idx+42);
          sponges(m,p(i+.37,R-.195,top+.942),t,.87+s*.39,seed,3);
          if(s>.29)hangingWeed(m,p(i+.47,R+.092,top+.495),t,1.93+s,seed);
        }
        for(let k=0;k+1<rows.length;k++){
          const [r0,h0]=rows[k],[r1,h1]=rows[k+1];
          m.quad(p(i,r0,top+h0),p(j,r0,top+h0),p(j,r1,top+h1),p(i,r1,top+h1),tint(roof,.94+.1*H(idx,span)),M.tile);
          if(i%4===0)m.stem(p(i,r0,top+h0+.024),p(i,r1,top+h1+.024),.04,.035,jade,M.metal,4);
        }
        m.quad(p(i,R*.25,top+2.88),p(j,R*.25,top+2.88),p(j,R*.25,top+3.07),p(i,R*.25,top+3.07),copper,M.metal);
        for(const [side,other] of [[i,-1],[j,1]]) {
          if(side%4!==0||!gone.includes(((side/4)+other+8)%8))continue;
          m.quad(p(side,R-.72,top),p(side,R,top),p(side,R,top+.42),p(side,R-.72,top+.42),'#897864',M.rock);
          for(let k=0;k+1<rows.length;k++){
            const [r0,h0]=rows[k],[r1,h1]=rows[k+1];
            m.quad(p(side,r0,top+h0),p(side,r1,top+h1),p(side,r1,top+h1-.164),p(side,r0,top+h0-.164),'#795c38',M.plank);
            m.quad(p(side,r0,top+h0-.164),p(side,r1,top+h1-.164),p(side-other*.132,r1,top+h1-.164),p(side-other*.132,r0,top+h0-.164),'#907052',M.plank);
          }
        }
      }
      lathe(m,x,y,[[z+.99,.82,'#99907e'],[z+1.28,.68,'#bcb39f'],[z+1.42,.47,jade,M.metal],
        [z+2.04,.37,'#d0c8ad'],[z+2.29,.59,copper,M.metal],[z+2.43,.59,'#adada1'],[z+2.43,0]],10);
      shrineTable(m,x,y,z+2.43,idx);
      stoneRing(m,x,y,z+1.028,r*.58,r*.636,jade,32);
      const [u,v]=radial(x,y,start+3.71,r-.62,z+.99);
      waterPlant(m,u,v,z+.99,2.02,idx+5);
    }
  }
  /* 0.43：遗落城市的装饰按建筑与水流分区。植物从基座和沉积层长起，街道、门洞和遗物周围留白。 */
  const HABITATS = [];
  const buildingNear = (u, v, margin = 0) => {
    if (Math.hypot(u - ROTUNDA.u, v - ROTUNDA.v) < 7.7 + margin) return true;
    if (TEMPLES.some(([x, y]) => Math.hypot(u - x, v - y) < 4.6 + margin)) return true;
    for (const id of Object.keys(LM2)) { const [x, y] = lm(id), r = {cath:8.6, hall:5.8, keep:6.9, mkt:3.2, clock:3.5, obs:5.8, bridge:5.7, gate:3.5}[id]; if (Math.hypot(u - x, v - y) < r + margin) return true; }
    return HOUSES.some(h=>Math.hypot(u-h.u,v-h.v)<Math.max(h.w,h.d)*.6+margin);
  };
  function floorPatch(m, u, v, z, radius, col, sd, mat = M.soil) {
    const n = 14; for (let j = 0; j < n; j++) { const Q = (k) => { const a = k / n * Math.PI * 2, r = radius * (0.85 + H(k % n, sd) * 0.15); return [u + Math.cos(a) * r, v + Math.sin(a) * r, z + 0.006 * H(k % n, sd + 1)]; }; m.tri([u, v, z + 0.035], Q(j), Q(j + 1), col, mat); }
  }
  // 几种古树和石柱上的滤食生物。枝条在同一张扇形曲面上抽芽，向光侧的末梢偏亮。
  // 硬基座埋在附着点里，薄而柔韧的梢端跟随水流，避开门道和能拾取的遗物。
  function fanReef(m,pt,t,h,sd) {
    const [u,v,z]=pt,X=Math.cos(t),Y=Math.sin(t),old=m.sway;
    const pos=(d,f,x=0)=>{const a=h*(d+.12*f*f)/ZK,b=h*(x+.147*f+.164*d*d+.059*Math.sin(f*4.6+sd)*f)/ZK;
      return [u+X*a-Y*b,v+Y*a+X*b,z+h*f];};
    const [core,bud,tip]=[['#a34e48','#f07967','#ffd19b'],['#93415e','#df6b94','#ffd0b1'],['#af6239','#f89c47','#ffdb8a']][sd%3];
    m.sway=.16;
    const spine=[pos(-.01,-.06),pos(0,.148),pos(-.043,.302),pos(.044,.473),pos(-.029,.603),pos(.018,.746),pos(.045,.938)];
    rootLine(m,spine,.043*h,.007*h,core,M.flat,4);
    // 滤食枝从厚实的主脉分出，梢端收成薄片。让相邻枝的根切入母枝，避免远处的细管反光发白。
    const twig=(a,b,c,r0,r1)=>{
      const row=(p,r)=>[
        [p[0]+X*r,p[1]+Y*r,p[2]],[p[0]-Y*r*.68,p[1]+X*r*.68,p[2]+r*.38],
        [p[0]-X*r,p[1]-Y*r,p[2]]];
      const A=row(a,r0),B=row(b,r1);
      for(let j=0;j<2;j++){
        m.quad(A[j],A[j+1],B[j+1],B[j],j?core:bud,M.flat);
        m.tri(B[j],B[j+1],c,j?bud:tip,M.flat);
      }
    };
    for(const s of [-1,1])for(let j=1;j<=5;j++){
      const k=j*7+s,f=(j+.27)*.146+H(k,sd)*.072;
      const dx=s*(.585-.074*j+.11*H(sd+3,k));
      const a=pos(dx*.36,f+.079),b=pos(dx*.724,f+.123,.017*s),c=pos(dx,f+.286,.036*s);
      rootLine(m,[spine[j],a,b,c],.021*h,.008*h,bud,M.flat,3);
      for(let i=0;i<3;i++){
        const base=[a,b,c][i],d=dx*(.34+i*.32),r=f+[.068,.146,.217][i],offset=.049*Math.sin(sd+k+i);
        const q=pos(d+s*.05,r+.137,offset),l=pos(d+s*.084,r+.178+.093*H(k+sd,i),offset);
        twig(base,q,l,h*.014,h*.012);
      }
    }
    m.sway=old;
  }
  // 急流背面的藻带从檐边、根须和石槛向下垂，叶带中脉弯向洞口。
  function hangingWeed(m,pt,t,h,sd) {
    const [u,v,z]=pt,X=Math.cos(t),Y=Math.sin(t),old=m.sway;
    m.sway=.24;
    for(let j=0;j<5;j++){
      const span=(j-2)*.077,total=h*(.32+.68*H(j,sd+13));
      const col=['#608357','#437667','#749971','#82a264','#588879'][j];
      const at=(k,w)=>{
        const d=k/7,f=.021+.122*Math.sin(d*2.5)+d*.112*Math.cos(sd*.48+j+d*6);
        const x=span+.129*d*Math.sin(sd+d*6.7+j)+w;
        return [u+f*X-x*Y,v+f*Y+x*X,z+.074-total*d];
      };
      for(let k=0;k<7;k++){
        const w=i=>.012+.032*Math.sin(i*.445);
        m.quad(at(k,-w(k)),at(k,w(k)),at(k+1,w(k+1)),at(k+1,-w(k+1)),tint(col,.744+.051*k),M.leaf);
        if(k&&k%2===j%2)m.tri(at(k,-.024),at(k,.024),at(k+.73,(k%3===1?-.122:.122)),tint(col,1.09),M.leaf);
      }
    }
    m.sway=old;
  }
  // 管海绵沿附着面向外逐渐展开，口沿、内侧与外壁有厚度和深色底。小个体靠近主簇。
  function sponges(m,pt,t,h,sd,n=4) {
    const [u,v,z]=pt,c=['#b86a55','#bf7952','#9f5979','#9684bd','#c39154'][sd%5];
    const old=m.sway;
    m.sway=.043;
    for(let i=0;i<n;i++) {
      const a=t+i*2.399,W=i?.41+.31*H(sd,i):1,L=h*W,s=i?.154*h:0;
      const x=u+s*Math.cos(a),y=v+s*Math.sin(a),X=Math.cos(t),Y=Math.sin(t),w=L*(.112+.022*H(sd+1,i));
      const nside=i?5:7;
      const pos=(k,f,d)=>{const q=k*TAU/nside,r=w*d*(1+.085*Math.sin(3*q+sd)),lean=f*L*.136;
        return [x+X*lean+Math.cos(q)*r,y+Y*lean+Math.sin(q)*r,z+f*L+.052*L*Math.sin(2*q+i)*f];};
      const side=tint(c,.76+.22*H(sd+2,i)),lip=tint(c,1.39),dark=tint(c,.384);
      for(let k=0;k<nside;k++){
        const a=pos(k,-.09,.68),b=pos(k+1,-.09,.68),p=pos(k,.84,1.028),q=pos(k+1,.84,1.028);
        const l=pos(k,1,.934),r=pos(k+1,1,.934),g=pos(k,.98,.714),j=pos(k+1,.98,.714);
        m.quad(a,b,q,p,tint(side,.96+.09*Math.sin(k+sd)),M.flat);
        m.quad(p,q,r,l,c,M.flat);
        m.quad(l,r,j,g,lip,M.flat);
        m.tri(j,g,[x+X*.067*L,y+Y*.067*L,z+.52*L],dark,M.flat);
      }
    }
    m.sway=old;
  }
  // 扇形水草与鹿角珊瑚。草叶两侧共用上段末端，不留下重叠尖片，也不把游泳碰撞烙进柔叶。
  function waterPlant(m,u,v,z,h,sd,kind=0){
    const old=m.sway;
    m.sway=.22;
    // 北侧池口接天光，西沟根缝较冷，旧市集一侧留红褐色的藻梢。
    const green=v<11?['#579265','#75a858','#6c9c69','#82a36d','#4b8263']:
      u<18?['#367a72','#4c9892','#448377','#639964','#50857c']:
      u>32?['#728664','#a9895b','#6c8171','#8f735a','#75965a']:
      ['#467864','#589687','#50877d','#7f9e69','#769862'];
    for(let j=0;j<(kind?4:6);j++) {
      const a=H(sd,j+6)*TAU,dx=Math.cos(a),dy=Math.sin(a),len=h*(.46+.54*H(sd,j+17));
      const c=green[(Math.floor(sd)+j)%green.length], dark=tint(c,.67);
      const row=(f,w)=>{
        const wave=.08+.57*Math.sin(f*1.6),s=f*.17*Math.sin(f*6+sd);
        return [u+dx*wave-dy*w+s,v+dy*wave+dx*w,z+len*f];
      };
      let b=row(0,-.016),d=row(0,.016);
      for(let k=1;k<5;k++){
        const t=k/5,w=(kind?.044:.092)*Math.sin(t*Math.PI), p=row(t,-w),q=row(t,w);
        m.quad(b,d,q,p,k===1?dark:c,M.leaf);
        if(kind && k>1){
          const s=k%2?1:-1;
          m.tri(p,q,[q[0]+s*dy*.29,q[1]-s*dx*.29,q[2]+len*.16],c,M.leaf);
        }
        b=p;d=q;
      }
      m.tri(b,d,row(1,0),tint(c,1.15),M.leaf);
    }
    m.sway=old;
  }
  function coral(m,x,y,z,h,sd) {
    const t=sd*1.677,dx=Math.cos(t),dy=Math.sin(t);
    const c=['#d87e5f','#d7a583','#ec9567','#cf7a75','#e9a365'][sd%5];
    const p=(s,f,d=0)=>[x+(dx*s-dy*d)*h/ZK,y+(dy*s+dx*d)*h/ZK,z+f*h];
    const spine=(pts,r,e,col)=>rootLine(m,pts,h*r,h*e,col,M.flat,4);
    const root=p(-.06,-.067),fork=p(.017,.296);
    spine([root,p(-.064,.126),fork,p(-.046,.51),p(.067,.763),p(.01,.979)],.043,.013,tint(c,.87));
    const branch=(a,b,sign,k)=>{
      const h=H(k,sd+2),s=sign*(.496+h*.134),d=.18*Math.sin(sd+k*1.46);
      const q=p(.266*sign,.402+h*.116,d*.582),v=p(s,.576+h*.121,d);
      spine([a,q,v,p(s-sign*.039,.889+h*.115,d*.86)],.031,.012,c);
      spine([q,p(.234*sign,.697,d*.85),p(.288*sign,.883+h*.106,d)],.019,.008,tint(c,1.1));
      spine([v,p(s+.113*sign,.659+h*.137,d*.79),p(s+.102*sign,.764+h*.152,d*.77)],.014,.006,tint(c,1.14));
      spine([b,p(sign*.156,.842-h*.116,-d),p(sign*.175,1.05-h*.134,-d*.96)],.016,.007,c);
    };
    branch(fork,p(.067,.763),1,2);branch(fork,p(-.046,.51),-1,3);
    mound(m,x,y,z,.113*h,.102*h,.182*h,'#b68861',M.rock,sd,6);
  }
  // 层层叠叠的砗磲壳，外沿的褶皱与内层珍珠色薄片共用轮廓。
  function shell(m,x,y,z,size,t) {
    const p=(i,d,h)=>{
      const a=t+(i-6)*.209;
      return radial(x,y,a,d*size*(i%2?1:.91),z+size*(h+(i%2?.124:0)*d));
    };
    for(let k=0;k<12;k++){
      const j=k+1;
      for(const level of [0,1]){
        const a=p(k,level?.723:.865,level?1.37:.35),b=p(j,level?.723:.865,level?1.37:.35);
        const c=p(k,.524,level?.72:.09),d=p(j,.524,level?.72:.09);
        m.quad(a,b,d,c,k%2?'#d9b98b':'#ebd6b4',M.stone);
        m.tri(c,d,[x,y,z],k%2?'#e4a584':'#c38d6a',M.flat);
        const q=i=>p(i,level?.697:.821,level?1.241:.283);
        m.quad(a,b,q(j),q(k),k%2?'#ead2b3':'#aa7667',M.flat);
      }
    }
  }
  function reef(m,x,y,z,h,sd){
    mound(m,x,y,z,h*.36,h*.27,h*.21,'#889578',M.rock,sd,7);
    coral(m,x,y,z+h*.14,h,sd);
    waterPlant(m,x-h*.11,y+h*.06,z,h*.86,sd,1);
  }
  function stoneRing(m, u, v, z, inner, outer, col, n = 48, omit = () => false) {
    for (let i = 0; i < n; i++) { if (omit(i)) continue; const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2, Q = (t, r) => [u + Math.cos(t) * r, v + Math.sin(t) * r, z]; m.quad(Q(a, inner), Q(a, outer), Q(b, outer), Q(b, inner), col, M.stone); }
  }
  function mosaic(m, u, v, z, r, sd) {
    floorPatch(m, u, v, z, r, '#718b88', sd, M.stone);
    stoneRing(m, u, v, z + 0.05, r * 0.88, r * 0.94, '#b8b49b', 48, (i) => H(i, sd) < 0.12);
    stoneRing(m, u, v, z + 0.055, r * 0.55, r * 0.59, '#b5aa7f', 40, (i) => H(i, sd + 1) < 0.17);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, Q = (t, rr) => [u + Math.cos(t) * rr, v + Math.sin(t) * rr, z + 0.06]; m.tri(Q(a, r * 0.8), Q(a - 0.19, r * 0.3), [u, v, z + 0.06], i % 2 ? '#c7bea0' : '#a7b9b1', M.stone); m.tri(Q(a, r * 0.8), [u, v, z + 0.06], Q(a + 0.19, r * 0.3), '#8a9d95', M.stone); }
  }
  // 石沟壁上只有指尖大的水螅。足盘扎在苔丘里，成簇的触手顺流伸展。
  // 新梢只有极小的亮色尖端，沿用水下灯光和草叶摆动。
  function polyps(m,x,y,z,size,seed) {
    const old=m.sway, warm=x>24,base=warm?'#9e665b':'#3d857e',rim=warm?'#f2b36e':'#87d3bc';
    m.sway=.148;
    for(let j=0;j<5;j++){
      const t=j*2.399+seed*.167,h=size*(.42+H(seed,212+j)*.54);
      const [u,v]=radial(x,y,t,j?.27*size:.01,z);
      const p=(a,d,f)=>radial(u+.096*h*f,v+h*f*.059*Math.cos(seed),a,d*h,z+h*f);
      const q=p(0,0,.59);
      for(let k=0;k<6;k++){
        const a=t+k*TAU/6,b=a+TAU/6,f=.819+.246*H(j,k+seed);
        const c=p(a,.078,.541),d=p(b,.078,.541),tip=p(a+.593,.243,f);
        m.tri(c,d,p(0,0,-.078),k%2?base:tint(base,.887),M.leaf);
        m.tri(c,d,q,rim,M.leaf);
        m.tri(c,d,tip,k%2?rim:tint(rim,.82),M.leaf);
        if(k===j)m.tri(tip,p(a,.217,f-.083),p(b,.217,f-.078),warm?'#e9bc6b':'#7dd3b5',M.glow);
      }
    }
    m.sway=old;
  }
  function cityNature(m) {
    HABITATS.length=0;
    const beds=[], roots=[], occupied=Object.values(relicSites), nearRelic=(x,y)=>occupied.some(([u,v])=>Math.hypot(u-x,v-y)<1.35);
    for(let i=0;i<260;i++){
      const t=H(i,151)*TAU,r=10.78+H(i,152)*12.6,[x,y]=P(t,r,0);
      if(nearRelic(x,y)||!inBasin(x,y,3)||streetAt(x,y)!=='block'||buildingNear(x,y,.23))continue;
      if(beds.some(([u,v])=>Math.hypot(x-u,y-v)<1.24))continue;
      const z=groundZ(x,y), h=1.16+H(i,153)*1.46, size=.58+H(i,154)*.53;
      if(Math.hypot(x-33.84,y-30.15)<2.82)continue;
      beds.push([x,y]);
      roots.push([x,y]);
      mound(m,x,y,z,size,size*.86,.26,i%3?'#8d9479':'#c2ae89',M.soil,i,8);
      if(i%3===1)reef(m,x,y,z+.13,h,i);
      else waterPlant(m,x,y,z+.13,h*1.36,i,i%4===0);
      if(i%3===0)polyps(m,x,y,z+.191,size,i);
      for(let j=0;j<3;j++){
        const a=H(i,j+176)*TAU,[u,v]=radial(x,y,a,size*.73,z);
        if(nearRelic(u,v)||buildingNear(u,v,.16)||streetAt(u,v)!=='block'||groundZ(u,v)!==z)continue;
        if(j===0){waterPlant(m,u,v,z+.07,h*.83,i+2,1);roots.push([u,v]);}
        else mound(m,u,v,z,.22,.16,.185,j%2?'#b3ac99':'#898d88',M.rock,i+j,5);
      }
      // 淤泥里的泥鳅、旧码头的蟹、近池口的小鱼分开取样。仍由正式体素寻找安全落脚处。
      const kind=x<13&&y>22&&y<27?(i%2?'loach':'snail'):
        x>35&&y>33&&i%2===0?'crab':y<13&&i%2?'fish':i%3?'shrimp':'snail';
      HABITATS.push({u:x,v:y,z:z+(kind==='fish'?1.639:.62),kind,sd:1200+i});
    }
    // 边沟里只剩薄薄的细沙，十字路口和转角完整留出。
    for(const a of STREETS)for(let r=12;r<23;r+=1.5)for(const s of [-1,1]){
      const [x,y]=ledgeAt(a,r,s*1.42,0), z=groundZ(x,y);
      if(nearRelic(x,y)||buildingNear(x,y,.17)||Math.hypot(x-33.84,y-30.15)<2.8)continue;
      const sd=Math.floor(r*9);
      mound(m,x,y,z,.46,.4,.112,'#bbaf95',M.soil,sd,6);
      if(sd%2===1){waterPlant(m,x,y,z+.06,.93,sd,1);roots.push([x,y]);}
    }
    // 水草属于软碰撞。底栖动物能藏进叶子，初始落点仍优先选在叶丛侧面的空沙上。
    for(const h of HABITATS){
      if(h.kind==='shrimp'||h.kind==='fish')continue;
      const z=groundZ(h.u,h.v);
      let best=.52,spot;
      for(let i=0;i<12;i++){
        const [x,y]=radial(h.u,h.v,i*TAU/12+h.sd,.967,z);
        if(nearRelic(x,y)||!inBasin(x,y,2.65)||buildingNear(x,y,.35)||groundZ(x,y)!==z)continue;
        let gap=1;
        for(const [u,v] of roots)gap=Math.min(gap,(x-u)**2+(y-v)**2);
        if(gap>best){best=gap;spot=[x,y];}
      }
      if(spot){[h.u,h.v]=spot;roots.push(spot);}
    }
    HOMES.push(...HABITATS);
  }

  /*
   * 圆殿东南一角倒塌。下潜时先见贯穿柱廊的街，回程抬头是天窗。
   * 走廊柱础、门洞和屋顶来自同一条弧，断面有实际厚度。
   */
  function rotunda(m) {
    const {u,v,r}=ROTUNDA, z=FLOOR, floor=z+1.35, rim=-12.68, R=r-.23;
    const Q=(a,d,h)=>radial(u,v,a,d,h), n=48, A=i=>i*TAU/n;
    lathe(m,u,v,[[z-.06,6.65,'#a5987e'],[z+.43,6.65,'#c7bba6'],[z+.43,6.21,'#af9f84'],
      [z+.87,6.21,'#c8bfaa'],[z+.87,5.88,'#a89b80'],[floor,5.88,'#d2c5b0'],[floor,0]],n);
    mosaic(m,u,v,floor+.043,3.4,18);
    const broken=i=>i>=3 && i<15;
    // 东南墙坍塌，西廊保留拱门，北面是依洞壁砌起的旧钟龛。
    for(let i=0;i<n;i++){
      const j=i+1,k=i%12;
      if(k<3 || k>=9)continue;
      const a=A(i),b=A(j);
      const h=broken(i)?floor+.47+H(41,i)*1.04:rim;
      const q=(a,d,h)=>Q(a,R+d,h);
      for(const d of [-.23,.23]){
        m.quad(q(a,d,floor),q(b,d,floor),q(b,d,h),q(a,d,h),broken(i)?'#ab9980':'#c2b499',M.stone);
        for(const [base,cap,c] of [[floor+.12,floor+.42,'#9b907d'],[rim-.48,rim-.27,jade]]){
          if(cap>=h)continue;
          const D=d*1.19;
          m.quad(q(a,D,base),q(b,D,base),q(b,D,cap),q(a,D,cap),c,M.stone);
          m.quad(q(a,D,cap),q(b,D,cap),q(b,d,cap),q(a,d,cap),bone,M.stone);
        }
      }
      m.quad(q(a,-.23,h),q(b,-.23,h),q(b,.23,h),q(a,.23,h),bone,M.stone);
      if(broken(i)||k===3||k===8){
        for(const t of [a,b])m.quad(q(t,-.23,floor),q(t,.23,floor),q(t,.23,h),q(t,-.23,h),'#968774',M.stone);
      }
      if(i===6 || i===4)reef(m,...q(a,0,h-.07),1.22+i*.13,i);
    }
    const side=R*A(3);
    for(let g=0;g<4;g++){
      const a=g*Math.PI/2;
      const p=(s,h,d)=>Q(a+s/R,R+d+.23,h);
      const full=g>1;
      if(full)voussoirs(m,p,-18.9,side,3.08,.225,.46,'#d5c6a8',13,rim);
      if(g===3){
        // 北龛紧贴洞壁。留下一口失去钟锤的铜钟，钟锤仍在圆殿中心，通路由其余三面进出。
        for(let k=-6;k<6;k++){
          const u0=k*side/6,u1=u0+side/6;
          m.quad(p(u0,floor,-.04),p(u1,floor,-.04),p(u1,-15.72,-.04),p(u0,-15.72,-.04),
            k%2?'#4b736e':'#507c75',M.plank);
          for(const [z,c] of [[-22.94,jade],[-22.61,copper],[-17.84,metal]]){
            m.quad(p(u0,z,-.057),p(u1,z,-.057),p(u1,z+.13,-.057),p(u0,z+.13,-.057),c,M.metal);
          }
        }
        const [x,y]=Q(a,3.368,0);
        m.box(x-side,y-.16,-17.657,x+side,y+.19,-17.207,'#665044',M.plank);
        for(const s of [-1,1]){
          m.stem([x+s*1.528,y-.36,-18.678],[x+s*.877,y,-17.468],.109,.116,copper,M.metal,5);
          m.box(x+s*.42-.064,y-.206,-17.752,x+s*.42+.064,y+.202,-17.148,copper,M.metal);
        }
        lathe(m,x,y,[[-22.13,.926,copper,M.metal],[-21.922,.923,'#d6ab52',M.metal],
          [-21.767,.797,'#a77c44',M.metal],[-21.27,.664,'#806b44',M.metal],
          [-21.173,.651,'#c79e4b',M.metal],[-20.98,.642,'#a07940',M.metal],
          [-19.57,.553,'#8ca378',M.metal],[-19.41,.565,copper,M.metal],
          [-18.63,.459,'#cd9c52',M.metal],[-18.214,.176,metal,M.metal],
          [-18.176,0]],18);
        lathe(m,x,y,[[-20.07,0,metal,M.metal],[-20.51,.49,iron,M.metal],
          [-21.746,.732,metal,M.metal],[-22.13,.813,bone,M.metal],[-22.13,.926]],18);
        rootLine(m,[[x-.147,y,-18.386],[x-.209,y,-17.846],[x,y,-17.493],
          [x+.209,y,-17.846],[x+.147,y,-18.386]],.069,.071,copper,M.metal,6);
        for(let j=0;j<12;j++){
          const q=(i,z,r)=>radial(x,y,TAU*i/12,r,z);
          m.tri(q(j-.314,-20.18,.615),q(j,-19.61,.579),q(j+.314,-20.18,.615),bone,M.metal);
          m.tri(q(j-.314,-20.18,.615),q(j+.314,-20.18,.615),q(j,-20.83,.651),jade,M.metal);
        }
        for(const s of [-1,1]){
          const [x,y]=p(s*1.44,floor,-.58);
          mound(m,x,y,floor,.686,.593,.819,'#798878',M.rock,s+13);
          waterPlant(m,x,y,floor+.6,s>0?2.346:3.957,s+15);
        }
      }
      for(const s of [-1,1]){
        if(!full && s===(g===1?-1:1))continue;
        const [x,y]=p(s*(side+.164),floor,.07);
        pillar(m,x,y,floor,full?-18.84:-15.96,.213,!full);
        if(!full){
          const q=p(s*(side+.31),floor,.51);
          reef(m,...q,2.1,g+13);
        }
      }
    }
    // 屋面分片沿真实弧度搭接，环窗保留一圈包铜内缘。局部坍塌随高度逐渐收窄。
    const dome=(i,j,offset=0)=>{
      const a=A(i), f=j/8*1.067;
      return Q(a,(r+.27)*Math.cos(f)+offset,rim+.37+Math.sin(f)*6.78+offset*.88);
    };
    const absent=(i,j)=> i>=2+Math.floor(j/4) && i<16-Math.floor(j/5);
    for(let i=0;i<n;i++){
      const j=i+1,a=A(i),b=A(j);
      if(!absent(i,0)){
        for(const [d0,d1,h0,h1,c] of [[r-.62,r+.35,rim,rim-.05,'#e0cfb4'],[r+.35,r+.35,rim-.05,rim+.19,jade],
          [r+.35,r+.27,rim+.19,rim+.37,bone],[r-.62,r-.62,rim,rim+.18,copper],[r-.62,r+.27,rim+.18,rim+.37,'#c5b59d']])
          m.quad(Q(a,d0,h0),Q(b,d0,h0),Q(b,d1,h1),Q(a,d1,h1),c,M.stone);
      }
      for(let k=0;k<8;k++){
        if(absent(i,k))continue;
        const col=['#54867e','#638b85','#64988e','#487c77'][Math.floor(i/4)%4];
        m.quad(dome(i,k),dome(j,k),dome(j,k+1),dome(i,k+1),col,M.tile);
        if(i%4===0)m.stem(dome(i,k,.024),dome(i,k+1,.024),.046,.035,copper,M.metal,4);
        for(const idx of [i,j])if(absent(idx===i?i-1:j,k)){
          m.quad(dome(idx,k),dome(idx,k+1),dome(idx,k+1,-.15),dome(idx,k,-.15),'#8b825e',M.metal);
        }
      }
      const height=dome(i,8)[2];
      const min=(r+.27)*Math.cos(1.067);
      for(const [r0,r1,h0,h1,c] of [[min-.099,min+.149,height,height,copper],[min+.149,min+.149,height,height+.26,jade],
        [min+.149,min-.099,height+.26,height+.26,bone],[min-.099,min-.099,height+.26,height,metal]]){
        m.quad(Q(a,r0,h0),Q(b,r0,h0),Q(b,r1,h1),Q(a,r1,h1),c,M.metal);
      }
    }
    // 环廊西段的楣石仍由柱列支撑，东段的柱身及碎石卧在台阶上。
    const top=-15.82, cols=[-1,1,3,5,7,9,15,17,19,21];
    for(const k of cols){
      const a=k*Math.PI/12,[x,y]=Q(a,5.61,floor), ruin=[1,3,5,17,19].includes(k);
      if(!inBasin(x,y,.94))continue;
      pillar(m,x,y,floor,ruin?floor+1.02+H(42,k)*3.38:top,.281,ruin);
      if(ruin){
        mound(m,x+.25,y+.14,floor,.53,.32,.32,'#aba091',M.rock,k);
        if(k===3||k===5)reef(m,x-.18,y,floor,2.32,k);
        else sponges(m,[x+.27,y+.15,floor+.24],a,1.12,k);
      } else if(k===7||k===-1){
        waterPlant(m,x-.17,y-.2,floor,2.63,k+19);
      }
      if(k===3||k===7||k===9||k===-1)HOMES.push({u:x-.43,v:y+.18,z:floor+.5,kind:'shrimp',sd:1400+k});
    }
    for(let i=14;i<18;i++){
      const a=A(i),b=A(i+1);
      for(const [r0,r1,z0,z1,c] of [[5.25,5.97,top,top,bone],[5.97,5.97,top,top+.37,'#a59987'],
        [5.97,4.3,top+.37,top+.55,'#789889'],[4.35,5.25,top,top,'#9b9485']])
        m.quad(Q(a,r0,z0),Q(b,r0,z0),Q(b,r1,z1),Q(a,r1,z1),c,M.stone);
    }
    lathe(m,u,v,[[floor,.94,'#b6aa94'],[floor+.25,.91,copper,M.metal],[floor+.41,.65,jade,M.metal],
      [floor+1.05,.56,bone],[floor+1.31,.78,copper,M.metal],[floor+1.46,.78,'#ceb998'],[floor+1.46,0]],16);
    stoneRing(m,u,v,floor+1.5,.24,.67,'#65958f',24);
    for(const [i,a] of [2.41,3.89,5.49].entries()){
      const [x,y]=Q(a,3.37,floor);
      mound(m,x,y,floor,.54,.43,.22,'#8b9073',M.soil,i);
      reef(m,x,y,floor+.08,1.6+.53*i,i+1);
    }
    // 开口两侧的石灯把游客从街上引回池底。
    for(const k of [9,15]){
      const [x,y]=Q(A(k),4.74,floor);
      lathe(m,x,y,[[floor,.39,'#a0937a'],[floor+.6,.23,jade,M.metal],[floor+2.07,.16,copper,M.metal],[floor+2.38,.29,bone],[floor+2.4,0]],8);
      lantern(m,x,y,floor+3.06,true);
    }
  }
  // 只校正摆放点。编号、物品名、收藏档与奖励仍归 FORT / island 管理。
  const relicSites={
    candle:[24.37,37.94,UP.z+.4],seal:[40.19,21.68,FLOOR+.4],shield:[13.66,17.86,FLOOR+.4],
    jar:[35.19,17.11,FLOOR+.4],bell:[ROTUNDA.u,ROTUNDA.v,FLOOR+3.2],
    astro:[18.63,39.74,UP.z+.4],boat:[10.12,28.99,FLOOR+.4],shard:[33.76,33.47,FLOOR+.4]
  };
  // 石座是遗城的一部分，拾走器物后桌上留下旧的凹槽和刻纹。
  // 低矮台基并入静态体素。台面上的器物按真实收回状态单独阻挡游泳者。
  const rests=Object.entries(relicSites).map(([id,[u,v,z]],i)=>({
    id,u,v,z,i,a:[-2.64,.122,-1.28,1.11,2.45,2.72,-2.45,-.64][i],
    radius:[.33,.322,.33,.32,.281,.336,.31,.328][i],
    foot:z+.885,top:z+[2.50,2.51,2.53,2.27,2.49,2.62,2.46,2.92][i]
  }));
  function relicBases(m,pk){
    for(const {u,v,z,i,foot} of rests){
      if(pk!=null)m.pk(pk+i);
      lathe(m,u,v,[[z-.417,.56,'#7a8985'],[z-.194,.547,'#acac8f'],[z-.102,.471,'#a59470'],
        [z+.117,.372,jade,M.metal],[z+.179,.369,iron,M.metal],
        [z+.225,.337,'#879696'],[z+.565,.334,copper,M.metal],[z+.645,.433,'#9d947c'],
        [z+.693,.438,'#baa985'],[z+.749,.424,jade,M.metal],
        [z+.772,.381,bone],[z+.854,.381,copper,M.metal],
        [foot,.359,'#e0bc79',M.metal],[foot,.306,'#566960'],[foot-.034,.283,'#8c947e'],[foot-.034,0]],12);
      for(let j=0;j<8;j++){
        const a=j*TAU/8+Math.PI/12,c=j%2?copper:bone;
        const p=(a,r,h)=>radial(u,v,a,r,z+h);
        const edge=p(a,.354,.391),top=p(a,.321,.55),low=p(a,.324,.241);
        for(let side of [-1,1]){
          const x=p(a+side*.149,.322,.383);
          m.tri(side>0?top:edge,side>0?edge:top,x,c,M.metal);
          m.tri(side>0?edge:low,side>0?low:edge,x,j%2?metal:jade,M.metal);
        }
        const n=d=>radial(u,v,a+d,.235,foot-.028);
        m.tri([u,v,foot-.028],n(-.094),n(.094),jade,M.flat);
      }
      m.pk(0);
    }
  }
  // 线段与竖直圆柱的解析相交，取高度重叠区间，再找水平最近点。也用于水道重烘。
  function hitsTreasure(x,y,z,end,radius,low,high,got){
    const du=end?end[0]-x:0,dv=end?end[1]-y:0,dz=end?end[2]-z:0;
    if(z+Math.min(0,dz)+low>-18)return false;
    const length=du*du+dv*dv;
    for(const p of rests){
      if(got?.[p.id])continue;
      const r=p.radius+radius;
      if(p.u+r<x+Math.min(0,du)||p.u-r>x+Math.max(0,du)||
         p.v+r<y+Math.min(0,dv)||p.v-r>y+Math.max(0,dv))continue;
      const a=p.foot-z-high-.04,b=p.top-z-low;
      let t0=0,t1=1;
      if(dz===0){if(a>0||b<0)continue;}
      else{
        t0=Math.max(t0,(dz>0?a:b)/dz);t1=Math.min(t1,(dz>0?b:a)/dz);
        if(t0>t1)continue;
      }
      const t=length?Math.max(t0,Math.min(t1,(du*(p.u-x)+dv*(p.v-y))/length)):0;
      if((x+du*t-p.u)**2+(y+dv*t-p.v)**2<=r*r)return true;
    }
    return false;
  }

  // 每种遗物只造型一次。场景帧只转动顶点与法线。菱形金边从街上指路，游近才能认出中央物件。
  const relicMeshes=new Map();
  function makeRelic(r,near) {
    const m=new g3.Mesh(), c=r.col, width=.54,ht=1.16;
    const corners=[[0,0,ht],[0,width,0],[0,0,-.77],[0,-width,0]];
    for(let i=0;i<4;i++){
      const p=corners[i],q=corners[(i+1)%4];
      if(near){
        // 近看退到四角，轮廓不从器物中间穿过。
        const part=(a,b)=>a.map((v,k)=>v+(b[k]-v)*.172);
        m.stem(p,part(p,q),.012,.008,c,M.glow,4);
        m.stem(q,part(q,p),.012,.008,c,M.glow,4);
      }else m.stem(p,q,.014,.014,c,M.glow,3);
    }
    m.frameEnd=m.p.length;
    if(near&&PP.ATELIER?.has('city_'+r.id)){
      PP.ATELIER.draw(m,'city_'+r.id,0,0,0,1,0);
      return m;
    }
    const latheC=(profile,n=8)=>lathe(m,0,0,profile.map(([z,r,col,mat=M.metal])=>[z,r,col,mat]),n);
    if(r.id==='candle'){
      latheC([[-.77,.23,c],[-.61,.23,metal],[-.48,.077,c],[-.05,.052,c],[.02,.196,c],[.17,.22,bone],[.17,.079,bone],[.48,.079,bone],[.48,0]]);
      latheC([[.48,.013,'#43343a',M.flat],[.561,.009,'#3e3434',M.flat],[.574,0]],5);
    }else if(r.id==='seal'){
      m.box(-.19,-.22,-.51,.19,.22,-.29,c,M.metal);
      m.box(-.205,-.238,-.49,.205,.238,-.44,bone,M.metal);
      latheC([[-.29,.156,c],[-.14,.084,jade],[.19,.096,c],[.35,.181,c],[.53,.143,bone],[.64,0]]);
    }else if(r.id==='shield'){
      const poly=[[0,.68],[.29,.42],[.245,-.23],[0,-.71],[-.245,-.23],[-.29,.42]];
      for(const sign of [-1,1]){
        const point=([y,z],f)=>[sign*.044,y*f,z*f];
        for(let j=0;j<6;j++){
          const p=poly[j],q=poly[(j+1)%6];
          m.quad(point(p,1),point(q,1),point(q,.82),point(p,.82),copper,M.metal);
          m.tri(point(p,.82),point(q,.82),[sign*.078,0,0],c,M.metal);
        }
      }
      for(const sign of [-1,1]){
        for(const side of [-1,1])m.tri([sign*.095,0,.36],[sign*.095,side*.132,0],[sign*.095,0,-.34],bone,M.metal);
        for(let j=0;j<3;j++){
          const a=poly[j],b=poly[j+1],P=(c,dx)=>[dx,sign*c[0],c[1]];
          m.quad(P(a,-.044),P(b,-.044),P(b,.044),P(a,.044),copper,M.metal);
        }
      }
    }else if(r.id==='jar'){
      latheC([[-.61,.16,copper],[-.27,.293,'#b36a45',M.flat],[.18,.275,'#cc9a54'],[.37,.142,c],[.56,.177,c],[.635,.146,metal],[.61,0]]);
      for(let i=0;i<3;i++)m.cyl(.03*Math.cos(i*2),.057*Math.sin(i*2),.604+i*.048,.643+i*.048,.09,.09,c,M.metal,5);
    }else if(r.id==='bell'){
      latheC([[-.72,.065,c],[-.48,.177,c],[-.21,.118,metal],[-.11,.047,metal],[.52,.043,c],[.68,.103,c],[.81,0]]);
      for(let i=0;i<3;i++){
        const k=i%2?1:-1,a=[.016,0,.21-i*.093],b=[0,k*.123,.256-i*.053],tip=[.028,k*.266,.402-i*.122];
        rootLine(m,[a,b,tip],.039,.016,jade,M.flat,4);
        m.tri(a,b,[.053,k*.132,.463-i*.088],'#81af76',M.flat);
        m.tri(b,tip,[.053,k*.132,.463-i*.088],'#679474',M.flat);
      }
    }else if(r.id==='astro'){
      const q=(a,rad)=>[0,Math.cos(a)*rad,Math.sin(a)*rad*ZK];
      for(let i=0;i<16;i++){
        const a=TAU*i/16,b=TAU*(i+1)/16;
        m.quad(q(a,.271),q(a,.335),q(b,.335),q(b,.271),i%4?copper:c,M.metal);
        if(i%2===0)m.tri(q(a,.267),q(a+1.31,.067),q(a-1.31,.067),c,M.glow);
      }
      m.stem(q(.55,.31),q(.55,-.31),.031,.023,copper,M.metal,5);
      latheC([[-.19,0,copper],[-.025,.093,c],[.061,.093,c],[.19,0]],6);
    }else if(r.id==='boat')bell(m,0,0,.072,.529);
    else {
      const p=(a)=>[Math.cos(a)*.245,Math.sin(a)*.34,Math.sin(a)*.094];
      for(let i=0;i<6;i++){
        const a=p(TAU*i/6),b=p(TAU*(i+1)/6);
        m.tri(a,b,[.02,.063,.96],i%2?c:'#afecff',M.glow);
        m.tri(b,a,[-.03,-.077,-.79],i%2?'#5aa8db':'#70b9e1',M.glow);
      }
    }
    return m;
  }
  // 归家后陈列的是同一件器物。档案展台复用器物本体，不包含水道里指路的旋转光框。
  function relicBody(r,near){
    const key=r.id+r.col+(near?'*':'');
    if(!relicMeshes.has(key)){
      const m=makeRelic(r,near);
      let bottom=Infinity;
      for(let j=m.frameEnd+2;j<m.p.length;j+=3)bottom=Math.min(bottom,m.p[j]);
      m.bottom=bottom;
      relicMeshes.set(key,m);
    }
    return relicMeshes.get(key);
  }
  function drawRelic(m,r,t,eye) {
    const {u,v,z,id}=r;
    const close=eye?Math.hypot(eye[0]-u,eye[1]-v,(eye[2]-z-1.75)/ZK):Infinity;
    const near=close<10.5&&PP.ATELIER?.has('city_'+id);
    const src=relicBody(r,near),stand=rests[r.i],magic=id==='shard';
    // 金属和陶器稳稳坐在托座上，只有浮石维持悬浮。远近两档使用相同的接触面。
    const wave=Math.sin(t*1.67+r.i),a=stand.a+(near?0:Math.PI/2)+(magic?t*.241:0);
    const c=Math.cos(a),s=Math.sin(a),h=stand.foot-.034-src.bottom+(magic?.169+.05*wave:0);
    const marker=z+1.765+.047*wave;
    // 菱形金边单独朝向相机，侧看不从器物中心穿过。
    const facing=eye?Math.atan2(eye[1]-v,eye[0]-u):-.731,cf=Math.cos(facing),sf=Math.sin(facing);
    for(let i=0,j=0;i<src.p.length;i+=3,j++){
      const cr=i<src.frameEnd?cf:c,sr=i<src.frameEnd?sf:s;
      const x=src.p[i],y=src.p[i+1],nx=src.n[i],ny=src.n[i+1];
      m.p.push(u+cr*x-sr*y+m.ox,v+sr*x+cr*y+m.oy,(i<src.frameEnd?marker:h)+src.p[i+2]+m.oz);
      m.n.push(cr*nx-sr*ny,sr*nx+cr*ny,src.n[i+2]);
      m.c.push(src.c[i],src.c[i+1],src.c[i+2]);m.m.push(src.m[j]+m.pick*32);m.w.push(src.w[j]);
    }
  }

  function build(m, o, opt = {}) {
    HOMES.length = 0;
    lights.length = 0;
    rock(m, o); ground(m, o);
    if (opt.pkFish!=null)m.pk(opt.pkFish);
    pond(m,o,opt.quayLamps);m.pk(0);
    relicBases(m,opt.pkRelic);
    temples(m); rotunda(m, o); floatStone(m, o); basin(m, o); drownedTree(m); houses(m); cathedral(m); townHall(m); market(m); keep(m); clockTower(m); observatory(m); greenDoor(m); bridge(m); cityWall(m); lamps(m); cityNature(m, o); outflow(m, o); water(m, o, opt.pkFish);
  }
  PP.CITY = { ARCHIVE, QUAY_LAMPS, quayGlass, quayFixtures, hitsTreasure, relicBody, specimen, gateBridge, SHORE_PATH, FROG_PADS, drawFrogPad, drawSpray, drawRelic, relicSites, lights, STREETS, HOMES, HOUSES, HABITATS, ROTUNDA, GT, CEIL, POND, inPond, TEMPLES, build, CEN, WL, FLOOR, RB, RI, rimR, basR, inBasin, polar, LM: LM2, lm, UP, groundZ, CRACK, STONE, TRUNK_R, streetAt, rootLine };
  (window.PP.geometryModules ||= {}).fort_city=loadFortCity;
})();
