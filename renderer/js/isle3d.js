// 小岛的 3D 引擎（WebGL2，不依赖任何库）：真正的模型 + 太阳光 + 实时阴影 + 程序化材质（瓦片、砖石、木板、草地、玻璃……）
// 世界坐标是 (u, v, z)：u、v 是甲板上的格子，z 是高度；相机是固定的斜 45° 俯视（屏幕 X = 2(u−v)，Y = u+v−z），可以任意缩放。
(function loadIsle3d() {
  const PP = (window.PP = window.PP || {});
  const MU = 2.83, MZ = 1.155; // 把 (u,v,z) 换成等比例的“真实空间”，算法线和光照用
  const hex = h => {
    // 和 CSS 一致，短写的三通道也要填满，不能把 NaN 送入 GPU。
    const rgb = h.length === 4 ? parseInt(h.slice(1),16) : parseInt(h.slice(1,7),16);
    return h.length === 4 ? [(rgb>>8)/15,((rgb>>4)&15)/15,(rgb&15)/15]
                           : [(rgb>>16)/255,((rgb>>8)&255)/255,(rgb&255)/255];
  };
  const C = (c) => (typeof c === 'string' ? hex(c) : c);
  // 65536 只在浮点顶点中标记飞虫、花瓣。拾取时写双字节颜色前剔除，0 至 65535 均保留。
  // 其中 0 是没有动作的实体，仍然挡住后方。
  const PICK_THROUGH=0x10000;
  const MAT = { flat: 0, tile: 1, plank: 2, stone: 3, grass: 4, glass: 5, glow: 6, soil: 7, leaf: 8, plaster: 9, water: 10, cloth: 11, metal: 12, wallpaper: 13, snow: 14,
    // 像素画用的材质：花纹都是“成块”的，放大缩小都不会变成噪点
    pgrass: 15, pstone: 16, pplank: 17, pdirt: 18, psand: 19, pleaf: 20, proof: 21, pwater: 22, psnow: 23, pcrys: 24, pice: 25, pbrick: 26, pthatch: 27, prock: 28, rock: 28, lake: 29, bark: 30, moss: 31 };

  // ---------- 网格 ----------
  // 分开链接四类材料。每个三角形只进入一类。普通展开、晶球和过门共用同一分配，
  // 先按物体本身的材料分组，再在组内根据积雪、水位和像素风选用对应画法。
  const surfaces=['CRAFT','GROUND','CLIFF','WILD'];
  const classOf=new Uint8Array(32);
  for(const type of [MAT.grass,MAT.soil,MAT.snow,MAT.pgrass,MAT.pdirt,MAT.psand,MAT.psnow])classOf[type]=1;
  for(const type of [MAT.rock,MAT.moss])classOf[type]=2;
  for(const type of [MAT.leaf,MAT.water,MAT.pleaf,MAT.pwater,MAT.pice])classOf[type]=3;
  const surfaceMasks=surfaces.map((_,k)=>classOf.reduce((m,v,i)=>v===k?m|1<<i:m,0)>>>0);

  // 在每条格边、对角线和植株边界的交点复核间隙。地形和叶片在这些分区内
  // 都是平面，最窄的位置必在顶点。坡脊能穿过对角线，即使四角全都在土面上。
  function ridgeCuts(o,step,pitch,visit) {
    if(Math.abs(step)<1e-7)return;
    const i=Math.floor(Math.min(o,o+step)/pitch)+1,end=Math.max(o,o+step)/pitch;
    for(let j=i;j<end;j++)visit((j*pitch-o)/step);
  }
  function crownRoom(floor,A,B,C,D,neck,reach,spread,guard,pitch) {
    const start=.273;
    let clear=true;
    const check=(u,v,z)=>{if(!(z>=floor(u,v)))clear=false;};
    function rim(p,q,s,r){
      const x=p[0]+s*(q[0]-p[0]),y=p[1]+s*(q[1]-p[1]);
      const z=p[2]+s*(q[2]-p[2])-s*r;
      const dx=q[0]-x,dy=q[1]-y,dz=q[2]-r-z;
      const scan=t=>check(x+dx*t,y+dy*t,z+dz*t);
      scan(0);
      ridgeCuts(x,dx,pitch,scan);ridgeCuts(y,dy,pitch,scan);
      ridgeCuts(x-y,dx-dy,pitch,scan);
    }
    const low=q=>q[2]-guard;
    if(low(C)<floor(C[0],C[1])||low(D)<floor(D[0],D[1]))return false;
    rim(A,D,start,guard);rim(A,C,start,guard);rim(B,C,start,guard);
    if(!clear)return false;
    function level(t) {
      const l=A.map((v,i)=>v+t*(D[i]-v)),h=A.map((v,i)=>v+t*(C[i]-v));
      const r=B.map((v,i)=>v+t*(C[i]-v));
      l[2]-=guard*t;h[2]-=guard*t;r[2]-=guard*t;
      rim(l,h,0,0);rim(h,r,0,0);
    }
    level(start);rim([C[0],C[1],low(C)],[D[0],D[1],low(D)],0,0);
    if(!clear)return false;
    const u=Math.ceil(Math.min(A[0],B[0],C[0],D[0])/pitch),umax=Math.max(A[0],B[0],C[0],D[0])/pitch;
    const v=Math.ceil(Math.min(A[1],B[1],C[1],D[1])/pitch),vmax=Math.max(A[1],B[1],C[1],D[1])/pitch;
    // 宽阔扇叶内部还可能藏着地形网格顶点。按真实的 A-C 对角线还原两侧高度。
    for(let i=u;i<umax;i++)for(let j=v;j<vmax;j++){
      const x=i*pitch-(A[0]+B[0])*.5,y=j*pitch-(A[1]+B[1])*.5;
      const dx=B[0]-A[0],dy=B[1]-A[1];
      const t=(x*dy-y*dx)/(reach*neck);
      if(t<start||t>1)continue;
      const s=(x*dx+y*dy)/(neck*neck),half=(1-t)*.5+t*spread;
      if(Math.abs(s)>half)continue;
      const side=s+half-2*t*spread;
      const z=(1-t)*A[2]+t*C[2]+(side>=0?side*(B[2]-A[2]):side*(C[2]-D[2])/(2*spread));
      check(i*pitch,j*pitch,z-guard*t);
    }
    return clear;
  }
  // 地面草叶直接使用脚底接触点。每一项是世界坐标、趾垫半径和当前承重，
  // 跳起、卧床、换层和只被抱在怀里的伙伴不会从头顶隔空压倒草丛。
  const GRASS_SOLES=12;
  function gatherGrass(scenes,eye) {
    const soles=[];
    for(const s of scenes){
      if(s?.site)continue;
      for(const f of s?.feet||[])for(const p of f[7]?.length?(f[6]||[]).concat(f[7]):f[6]||[]){
        const [x,y,z,r,w]=p;
        if((w>.001||f[7]?.includes(p))&&r>0&&Number.isFinite(x+y+z+r+w))soles.push([x,y,z,r,Math.min(w,1)]);
      }
    }
    if(soles.length<=GRASS_SOLES)return soles;
    if(eye){
      const d=p=>(eye[0]-p[0])**2+(eye[1]-p[1])**2+.1666*(eye[2]-p[2])**2;
      soles.sort((a,b)=>d(a)-d(b));
    }
    return soles.slice(0,GRASS_SOLES);
  }
  // 与下方顶点变形共用坐标和秒数，供逐面回放碰撞、拾取和动态轮廓测试。
  function bentGrass(p,code,soles=[],wind=0,time=0){
    const single=code>=12&&code<13,card=code>=524288&&code<1048576&&code!==Math.floor(code);
    if(!single&&!card)return p.slice();
    const [x,y,z]=p,height=(code-12)*2;
    const phase=time*(1.5+wind)+x*.45+y*.33;
    let push=0,dx=0,dy=0,dz=0;
    const stem=single?Math.min(.183,.119*height):Math.floor((code-524288)/32768)/24;
    if(stem>0)for(const [u,v,f,r,w] of soles){
      const X=x-u,Y=y-v,l=X*X+Y*Y;
      const h=single?height:(code-Math.floor(code))*2;
      const gap=Math.abs(z-h-f),span=r*1.64+.132;
      if(l>=span*span||gap>.872||h<=0)continue;
      const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
      const load=w*(1-ease((gap-.231)/.4));
      const skim=Math.min(.966,Math.max(0,(z-f+.032)/(.906*h)))*(1-ease((gap-.581)/.291));
      const q=Math.max(load,skim)*(1-ease((l/(span*span)-.308)/.692));
      if(q>push){
        const reach=q*Math.min(.267,h*.337)/Math.sqrt(.025+l);
        push=q;dx=X*reach;dy=Y*reach;dz=q*h*.906;
      }
    }
    const sway=stem*(1-push)*(.07+.16*wind);
    return [x+dx+Math.sin(phase)*sway,y+dy+Math.cos(phase*.83+1.3)*sway*.8,
      z-dz+Math.sin(phase*1.31+z*.5)*sway*1.2];
  }
  class Mesh {
    constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.w = []; this.ox = 0; this.oy = 0; this.oz = 0; this.pick = 0; this.sway = 0; }
    // 三角面各顶点的局部坐标、笔触编号和风量共用 20 位整数。
    // 同一株的枝轴和叶梢可以有不同风权重，不能将编号当作风力。
    crownUV(style,a,b,c) {
      const meadow=style>=16;
      const start=this.w.length-3;
      for(let i=0;i<3;i++){
        const uv=i===0?a:i===1?b:c,wind=uv[2]??this.w[start+i];
        const u=Math.min(63,Math.max(1,32+Math.round(uv[0]*31)));
        const v=Math.min(63,Math.max(0,Math.round(uv[1]*63)));
        const sway=Math.min(15,Math.max(0,Math.round(24*wind)));
        this.w[start+i]=u+64*v+(meadow?524288+(style-16)*4096+32768*sway:1048576+style*4096+65536*sway);
      }
      return this;
    }
    // 固定朝向的低草穗，从坡面向阳处弯出。只在横、纵、对角网格交点
    // 才会切换脚下三角面。用根线最深处的弦差把整根压进土，不能只测两端。
    // 被雨压伏的落叶。湿岸、林下、育苗床和山野作业点共用圆叶的轮廓和分脉，
    // 叶面横跨网格缝时每一段都重新取坡高。角点让给叶缘裁切，不画实心菱形。
    litterLeaf(floor,x,y,a,length,width,base,tip,fold=.028,seed=0){
      const c=Math.cos(a),s=Math.sin(a),stain=C(base),pale=C(tip);
      const drift=Math.sin(seed*2.41),turn=Math.cos(seed*1.69);
      const n=length>.288?4:3,loose=length>.237;
      const step=loose?1:2;
      const add=(a,b,c)=>{
        this.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,MAT.leaf);
        const j=this.w.length-3;
        this.w[j]=a.uv;this.w[j+1]=b.uv;this.w[j+2]=c.uv;
      };
      let prev;
      for(let i=0;i<=n;i++){
        const t=i/n,hump=Math.sin(t*Math.PI),twist=turn*(t-.26);
        const root=length*(t-.5),rib=width*.193*drift*hump;
        const X=x+c*root-s*rib,Y=y+s*root+c*rib;
        const span=width*(.972+.077*Math.sin(seed+t*11.18));
        const row=[];
        for(let j=-1;j<=1;j+=step){
          const u=X-s*j*span,v=Y+c*j*span;
          const lift=.011+fold*(.151+.362*hump+.154*t+.163*twist*j+.164*(1-Math.abs(j)));
          const p=[u,v,floor(u,v)+lift];
          const roll=j*.237-twist*.311,slope=.125*(t-.47);
          const z=1/Math.hypot(slope,roll,1),N=[z*(s*roll+c*slope),z*(-c*roll+s*slope),z];
          const w=.162+.469*t+.073*drift+.082*j+.134*(1-Math.abs(j));
          const ink=stain.map((q,k)=>q+(pale[k]-q)*w);
          // 0x230000 是湿岸叶脉轮廓，风量为 0。深度、拾取与受光共用同一轮廓。
          row.push({p,n:N,c:ink,uv:0x230000+Math.round(t*255)*256+128+j*122});
        }
        if(prev)for(let j=1;j<row.length;j++){
          add(prev[j-1],row[j-1],row[j]);add(prev[j-1],row[j],prev[j]);
        }
        prev=row;
      }
    }
    sprig(floor,x,y,a,width,height,style,base,tip,bow=.18,wind=.17,pitch=1,attempt=0) {
      // 草簇从小的分蘖点放射。以前整条矩形底线落地，从上往下看像交错的黑墨划痕。
      // 根颈、外叶的弧度和高度各自变化，低矮草丛沿坡伏下，细高的长穗更直。
      const waver=.5+.5*Math.sin(x*9.462+y*12.387+style);
      const crown=width*(.825+.223*waver);
      const neck=crown*((style===4||style===5?.292:.363)+.164*waver);
      const dx=Math.cos(a)*neck,dy=Math.sin(a)*neck;
      const u=x-dx*.5,v=y-dy*.5;
      const z0=floor(u,v),z1=floor(u+dx,v+dy);
      if(!Number.isFinite(z0+z1))return false;
      // 先向坡外转，再收窄分蘖和弯度，保留密度及高度。不可把根悬在坡上。
      const reorient=()=>attempt<4&&this.sprig(floor,x,y,a+(attempt===0?Math.PI:1.642),
        width*(attempt===0?.94:.676),height,style,base,tip,bow*.736,wind,pitch,attempt+1);
      if(Math.abs(z1-z0)>neck*2)return reorient();
      let dip=0,crest=0;
      const test=t=>{
        const actual=floor(u+dx*t,v+dy*t);
        const gap=z0+(z1-z0)*t-actual;
        dip=Math.max(dip,gap);crest=Math.max(crest,-gap);
      };
      ridgeCuts(u,dx,pitch,test);ridgeCuts(v,dy,pitch,test);ridgeCuts(u-v,dx-dy,pitch,test);
      test(.5);
      if(!(dip+crest<height*.164))return reorient();
      const foot=dip+.017;
      const A=[u,v,z0-foot],B=[u+dx,v+dy,z1-foot];
      // 崎岖田埂上，上坡一侧的矮草仍要向上长，不能随着斜率把梢部压回根下。
      const outward=Math.min(.133*crown,height*.33)*(.514+.486*waver);
      const r=(height*bow+outward)/neck,tilt=Math.max(-height*.778,Math.min(height*.778,(z1-z0)*.64));
      const spread=crown*(.637+.198*waver)/neck;
      const C=[x+dx*spread+dy*r,y+dy*spread-dx*r,z1+height-.5*tilt];
      const D=[x-dx*spread+dy*r,y-dy*spread-dx*r,z0+height+.5*tilt];
      // 风权重量化为 1/24。以最短叶片为上限，免得嫩芽与高穗摆出同一段距离。
      const sway=Math.min(wind,Math.max(1,Math.floor(height*6.782))/24);
      const guard=Math.min(.353*height,.094*height+.971*sway);
      if(!crownRoom(floor,A,B,C,D,neck,neck*r,spread,guard,pitch))return reorient();
      const N=[dy*.282/neck,-dx*.282/neck,.959],T=[N[0]*.62,N[1]*.62,.985];
      // 根颈只有梢宽的约三成。带入真实宽比，沿两片三角形共同的叶轴求坐标，
      // 否则同一片叶在对角线两侧会被推向两个方向，贴近斜坡时变成扫痕。
      const widthRatio=.5/spread;
      const l=[-widthRatio,0,0],b=[widthRatio,0,0],r0=[1,1,sway],t=[-1,1,sway];
      this.triN(A,B,C,N,N,T,base,base,tip,MAT.leaf).crownUV(16+style,l,b,r0);
      this.triN(A,C,D,N,T,T,base,tip,tip,MAT.leaf).crownUV(16+style,l,r0,t);
      // 笔触占 19 位，Float32 尚有四位小数，按 1/8 高度记录草尖与坡面的净距。
      // 根、旧笔触和花冠均为零，不参与下压。倾斜地面两端各看自己的支撑高度。
      const gap=q=>Math.min(15,Math.max(1,Math.round((q[2]-floor(q[0],q[1]))*8)))/16;
      const k=this.w.length,high=gap(C);
      this.w[k-4]+=high;this.w[k-2]+=high;this.w[k-1]+=gap(D);
      return true;
    }
    // 花房的叶脉、花瓣和陶纹需随模型一起转动。风权重和局部坐标合为
    // 24 位整数，Float32 能逐位还原。u 在中脉左右 -1..1，v 从根到尖 0..1。
    gardenUV(style,a,b,c) {
      const pack=p=>{
        const w=Math.min(127,Math.max(0,Math.round((p[2]??this.sway)*64)));
        const u=Math.max(1,Math.min(127,Math.round(p[0]*63)+64));
        const v=Math.max(0,Math.min(127,Math.round(p[1]*127)));
        return 0x800000+style*0x200000+w*0x4000+v*128+u;
      };
      const i=this.w.length;
      this.w[i-3]=pack(a);this.w[i-2]=pack(b);this.w[i-1]=pack(c);
      return this;
    }
    pk(id) { this.pick = id || 0; return this; }
    at(u, v, z) { this.ox = u; this.oy = v; this.oz = z || 0; return this; }
    tri(a, b, c, col, mat = 0) {
      col = C(col);
      const ax = (b[0] - a[0]) * MU, ay = (b[1] - a[1]) * MU, az = (b[2] - a[2]) * MZ, bx = (c[0] - a[0]) * MU, by = (c[1] - a[1]) * MU, bz = (c[2] - a[2]) * MZ;
      let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      // 树冠的法线在顶点间连续变化；同一叶簇不再每个三角面一块亮斑。
      // 主岛每次有两百多万个顶点。直接按顺序写入，平面不用为每个顶点临时创建法线数组。
      for(let i=0;i<3;i++){
        const q=i===0?a:i===1?b:c,nn=this.nFn&&this.nFn(q);
        this.p.push(q[0]+this.ox,q[1]+this.oy,q[2]+this.oz);
        if(nn)this.n.push(nn[0],nn[1],nn[2]);
        else this.n.push(nx,ny,nz);
        this.c.push(col[0],col[1],col[2]);this.m.push(mat+32*this.pick);this.w.push(this.sway);
      }
      return this;
    }
    // 带每个顶点自己法线和颜色的三角形（光滑曲面：主角与手里的物件）
    triN(a, b, c, na, nb, nc, ca, cb, cc, mat = 0) { const P = [a, b, c], N = [na, nb, nc], Cc = [C(ca), C(cb), C(cc)]; for (let i = 0; i < 3; i++) { const q = P[i], n = N[i], col = Cc[i]; this.p.push(q[0] + this.ox, q[1] + this.oy, q[2] + this.oz); this.n.push(n[0], n[1], n[2]); this.c.push(col[0], col[1], col[2]); this.m.push(mat + 32 * this.pick); this.w.push(this.sway); } return this; }
    quad(a, b, c, d, col, mat) { const s0 = this.sway; if (s0 === 0) { this._bk = ((this._bk || 0) + 1) % 13; this.sway = mat === MAT.snow ? -0.0001 : -(1 + this._bk); } this.tri(a, b, c, col, mat); this.tri(a, c, d, col, mat); this.sway = s0; return this; }
    box(u0, v0, z0, u1, v1, z1, col, mat = 0, top, topMat) {
      // 每块方块一个先后号（存在摆动值里，用负数）：重合的面谁在前就固定了（见着色器）；积雪排最后，永远被地板盖住
      const sw0 = this.sway, useK = !(sw0 > 0); if (useK) { this._bk = ((this._bk || 0) + 1) % 13; this.sway = -(1 + this._bk); }
      const q = (a, b, c, d, cl, mt) => this.quad(a, b, c, d, cl, mt);
      const tm = topMat != null ? topMat : mat; if (useK && tm === MAT.snow) this.sway = -0.0001;
      q([u0, v0, z1], [u1, v0, z1], [u1, v1, z1], [u0, v1, z1], top || col, tm);
      if (useK) this.sway = mat === MAT.snow ? -0.0001 : -(1 + this._bk);
      q([u0, v1, z0], [u1, v1, z0], [u1, v1, z1], [u0, v1, z1], col, mat); q([u1, v0, z0], [u1, v1, z0], [u1, v1, z1], [u1, v0, z1], col, mat);
      q([u0, v0, z0], [u1, v0, z0], [u1, v0, z1], [u0, v0, z1], col, mat); q([u0, v0, z0], [u0, v1, z0], [u0, v1, z1], [u0, v0, z1], col, mat);
      q([u0, v0, z0], [u1, v0, z0], [u1, v1, z0], [u0, v1, z0], col, mat); this.sway = sw0; return this;
    }
    // 圆柱 / 圆台 / 圆锥（r 以格为单位）
    cyl(u, v, z0, z1, r0, r1, col, mat = 0, n = 14, cap = true, capCol) {
      if (n >= 8 && Math.max(r0, r1) > 0.08) n = Math.min(48, Math.round(n * (Math.max(r0, r1) > 1.2 ? 2.2 : 1.7))); // 0.38：圆的东西面数加密（柱子、桶、塔），边缘圆滑，不再一棱一棱
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
        const p0 = [u + ca * r0, v + sa * r0, z0], p1 = [u + cb * r0, v + sb * r0, z0], p2 = [u + cb * r1, v + sb * r1, z1], p3 = [u + ca * r1, v + sa * r1, z1];
        if (n >= 8 && mat !== MAT.rock) {
          const slope = (r0 - r1) * MU / Math.max(0.0001, (z1 - z0) * MZ), ln = Math.hypot(1, slope), na = [ca / ln, sa / ln, slope / ln], nb = [cb / ln, sb / ln, slope / ln];
          const sw = this.sway; if (sw === 0) { this._bk = ((this._bk || 0) + 1) % 13; this.sway = -(1 + this._bk); }
          if (r1 > 0.001) { this.triN(p0, p1, p2, na, nb, nb, col, col, col, mat); this.triN(p0, p2, p3, na, nb, na, col, col, col, mat); }
          else this.triN(p0, p1, [u, v, z1], na, nb, [Math.cos((a+b)*.5) / ln, Math.sin((a+b)*.5) / ln, slope / ln], col, col, col, mat);
          this.sway = sw;
        } else if (r1 > 0.001) this.quad(p0, p1, p2, p3, col, mat); else this.tri(p0, p1, [u, v, z1], col, mat);
        if (cap && r1 > 0.001) this.tri(p3, p2, [u, v, z1], capCol || col, mat);
      }
      return this;
    }
    // 人字屋顶：axis='u' 表示屋脊沿 u 方向；ov 是出檐
    gable(u0, v0, u1, v1, z, h, axis, col, mat, ov = 0.6, wall, wallMat = 0, ovFront) { // ovFront：u0 那头单独的出檐（贴着大房间的小隔间前面不出檐）
      if (axis === 'u') {
        const m = (v0 + v1) / 2, a0 = u0 - (ovFront != null ? ovFront : ov), a1 = u1 + ov, e = ov * h / ((v1 - v0) / 2);
        this.quad([a0, v0 - ov, z - e], [a1, v0 - ov, z - e], [a1, m, z + h], [a0, m, z + h], col, mat);
        this.quad([a0, v1 + ov, z - e], [a1, v1 + ov, z - e], [a1, m, z + h], [a0, m, z + h], col, mat);
        if (wall) { this.tri([u0, v0, z], [u0, v1, z], [u0, m, z + h], wall, wallMat); this.tri([u1, v0, z], [u1, v1, z], [u1, m, z + h], wall, wallMat); }
        this.box(a0 - 0.1, m - 0.25, z + h - 0.6, a1 + 0.1, m + 0.25, z + h + 0.7, C(col).map((x) => x * 0.7), 0);
      } else {
        const m = (u0 + u1) / 2, a0 = v0 - ov, a1 = v1 + ov, e = ov * h / ((u1 - u0) / 2);
        this.quad([u0 - ov, a0, z - e], [u0 - ov, a1, z - e], [m, a1, z + h], [m, a0, z + h], col, mat);
        this.quad([u1 + ov, a0, z - e], [u1 + ov, a1, z - e], [m, a1, z + h], [m, a0, z + h], col, mat);
        if (wall) { this.tri([u0, v0, z], [u1, v0, z], [m, v0, z + h], wall, wallMat); this.tri([u0, v1, z], [u1, v1, z], [m, v1, z + h], wall, wallMat); }
        this.box(m - 0.25, a0 - 0.1, z + h - 0.6, m + 0.25, a1 + 0.1, z + h + 0.7, C(col).map((x) => x * 0.7), 0);
      }
      return this;
    }
    // 一团（树冠、灌木、云）：低面数的球，带一点起伏
    blob(u, v, z, r, rz, col, mat = 8, seed = 1, la = 5, lo = 9) { return this.ball(u, v, z, r, rz, col, mat, Math.max(3, la), Math.max(6, lo), 0.12, seed); }
    blobF(u, v, z, r, rz, col, mat = 8, seed = 1, la = 5, lo = 9) {
      const P = (i, j) => { const t = (i / la) * Math.PI, f = (j / lo) * 6.2832, k = 1 + 0.16 * Math.sin(seed * 7.1 + i * 2.3 + j * 1.7); return [u + Math.sin(t) * Math.cos(f) * r * k, v + Math.sin(t) * Math.sin(f) * r * k, z + Math.cos(t) * rz * k]; };
      for (let i = 0; i < la; i++) for (let j = 0; j < lo; j++) this.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), col, mat);
      return this;
    }
    // 墙上的窗：face='v' 表示这面墙朝 +v（窗沿 u 方向展开），在 w=墙面坐标 处；带窗框、十字窗棂、窗台，可选百叶和花箱
    win(face, a0, a1, z0, z1, w, o = {}) {
      const fr = o.frame || '#5a3a28', d = o.out == null ? 0.18 : o.out, B = (x0, y0, zz0, x1, y1, zz1, col, mat) => (face === 'v' ? this.box(x0, w + y0, zz0, x1, w + y1, zz1, col, mat) : this.box(w + y0, x0, zz0, w + y1, x1, zz1, col, mat));
      B(a0 - 0.2, -0.05, z0 - 0.5, a1 + 0.2, d, z1 + 0.5, fr, 0);
      B(a0, d - 0.02, z0, a1, d + 0.04, z1, o.glass || '#9fd4f2', MAT.glass);
      const m = (a0 + a1) / 2; B(m - 0.08, d, z0, m + 0.08, d + 0.08, z1, fr, 0); B(a0, d, (z0 + z1) / 2 - 0.3, a1, d + 0.08, (z0 + z1) / 2 + 0.3, fr, 0);
      if (o.arch) B(a0 - 0.1, -0.05, z1 + 0.5, a1 + 0.1, d, z1 + 1.3, fr, 0);
      B(a0 - 0.35, 0, z0 - 1.2, a1 + 0.35, d + 0.25, z0 - 0.5, o.sill || '#d8ccb4', 0);
      if (o.shut) { B(a0 - 0.75, 0, z0, a0 - 0.2, 0.12, z1, o.shut, MAT.plank); B(a1 + 0.2, 0, z0, a1 + 0.75, 0.12, z1, o.shut, MAT.plank); }
      if (o.box) { B(a0 - 0.2, 0.1, z0 - 2.6, a1 + 0.2, 0.75, z0 - 1.2, '#8a5a3a', MAT.plank); for (let i = 0; i < 4; i++) { const t = a0 + (i + 0.5) * (a1 - a0) / 4; face === 'v' ? this.blob(t, w + 0.45, z0 - 0.6, 0.35, 1.1, i % 2 ? o.box : '#5aa64e', 8, i, 3, 5) : this.blob(w + 0.45, t, z0 - 0.6, 0.35, 1.1, i % 2 ? o.box : '#5aa64e', 8, i, 3, 5); } }
      return this;
    }
    // 栏杆：从 (u0,v0) 到 (u1,v1)
    rail(u0, v0, u1, v1, z, h = 6, col = '#a8784a') {
      const n = Math.max(1, Math.round(Math.hypot(u1 - u0, v1 - v0) / 2));
      for (let i = 0; i <= n; i++) { const u = u0 + (u1 - u0) * i / n, v = v0 + (v1 - v0) * i / n; this.box(u - 0.14, v - 0.14, z, u + 0.14, v + 0.14, z + h, col, 2); if (i === 0 || i === n) this.cyl(u, v, z + h, z + h + 1.2, 0.26, 0.05, '#e0b070', 0, 6); }
      const th = 0.12; for (const zz of [h * 0.45, h - 0.6]) this.box(Math.min(u0, u1) - th, Math.min(v0, v1) - th, z + zz, Math.max(u0, u1) + th, Math.max(v0, v1) + th, z + zz + 0.7, col, 2);
      return this;
    }
    // 台阶：沿 axis 从 lo 升到 hi
    stairs(a0, a1, b0, b1, z0, z1, axis, col = '#b88a5a', n = 6, thin) {
      for (let i = 0; i < n; i++) { const t0 = a0 + (a1 - a0) * i / n, t1 = a0 + (a1 - a0) * (i + 1) / n, zz = z0 + (z1 - z0) * (i + 1) / n, zb = thin ? zz - 1.4 : z0; axis === 'u' ? this.box(Math.min(t0, t1), b0, zb, Math.max(t0, t1), b1, zz, col, 2) : this.box(b0, Math.min(t0, t1), zb, b1, Math.max(t0, t1), zz, col, 2); }
      return this;
    }
    // 竖着的圆片（方向盘、圆窗、向日葵花盘）：face='u' 表示朝 +u
    disc(u, v, z, r, face, col, mat = 0, n = 10) {
      const P = (i) => { const a = (i / n) * 6.2832; return face === 'u' ? [u, v + Math.cos(a) * r, z + Math.sin(a) * r * 2.45] : [u + Math.cos(a) * r, v, z + Math.sin(a) * r * 2.45]; };
      for (let i = 0; i < n; i++) this.tri([u, v, z], P(i), P(i + 1), col, mat);
      return this;
    }
    // ---- 植物：一片片叶子拼出来的（不是一团橡皮泥）----
    // 一片叶子：中心 c，朝外的方向 (du,dv)，大小 s
    leaf(c, a, tilt, s, col, sw = 1) {
      const ca = Math.cos(a), sa = Math.sin(a), t1 = [-sa * s * 0.5, ca * s * 0.5, 0], t2 = [ca * s * 0.42 * Math.cos(tilt), sa * s * 0.42 * Math.cos(tilt), s * 1.15 * Math.sin(tilt)];
      const P = (i, j) => [c[0] + t1[0] * i + t2[0] * j, c[1] + t1[1] * i + t2[1] * j, c[2] + t1[2] * i + t2[2] * j];
      /* 0.38：叶子是有厚度的：正面中间鼓起来、背面也鼓一点（像一颗扁扁的豆荚），边上微微往下卷——从侧面看也是圆润的一片，不是一张纸 */
      const nx = t1[1] * t2[2] - t1[2] * t2[1], ny = t1[2] * t2[0] - t1[0] * t2[2], nz = t1[0] * t2[1] - t1[1] * t2[0], nl = Math.hypot(nx, ny, nz) || 1, sg = nz < 0 ? -1 : 1, th = s * 0.16, N0 = [sg * nx / nl * th, sg * ny / nl * th, sg * nz / nl * th];
      const o = this.sway; this.sway = sw; const N = 6, c0 = P(0, 0.05), top = [c0[0] + N0[0], c0[1] + N0[1], c0[2] + N0[2]], bot = [c0[0] - N0[0] * 0.55, c0[1] - N0[1] * 0.55, c0[2] - N0[2] * 0.55], back = (Array.isArray(col) ? col : C(col)).map((x) => x * 0.8);
      const ring = []; for (let k = 0; k < N; k++) { const a0 = (k / N) * 6.2832, e = P(Math.cos(a0) * 1.05, Math.sin(a0) * 1.15), curl = Math.abs(Math.cos(a0)) * 0.35; ring.push([e[0] - N0[0] * curl, e[1] - N0[1] * curl, e[2] - N0[2] * curl]); }
      for (let k = 0; k < N; k++) { const a = ring[k], b = ring[(k + 1) % N]; this.tri(top, a, b, col, 8); this.tri(bot, b, a, back, 8); } this.sway = o; return this; // 圆润的叶片，不尖
    }
    /* 一团苔藓（0.38，照动漫里那种苔）：圆鼓鼓的一个软包，边上挤着几个小包；底下深绿、顶上嫩黄绿，法线是光滑的（看起来软软的、毛茸茸的）；
       大一点的顶上还冒出几根细细的孢子柄，头上一颗小小的褐色孢蒴。nrm 是长出来的方向（地上朝上，树皮上朝外） */
    moss(c, nrm, r, h, seed = 1) { const R = (i) => { const x = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5; return x - Math.floor(x); };
      const nl = Math.hypot(...nrm) || 1, N = nrm.map((x) => x / nl), up = Math.abs(N[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]; let X = [N[1] * up[2] - N[2] * up[1], N[2] * up[0] - N[0] * up[2], N[0] * up[1] - N[1] * up[0]]; const xl = Math.hypot(...X); X = X.map((v) => v / xl); const Y = [N[1] * X[2] - N[2] * X[1], N[2] * X[0] - N[0] * X[2], N[0] * X[1] - N[1] * X[0]];
      const W = (o, a, b, n) => [o[0] + X[0] * a + Y[0] * b + N[0] * n, o[1] + X[1] * a + Y[1] * b + N[1] * n, o[2] + X[2] * a + Y[2] * b + N[2] * n], Wn = (a, b, n) => { const v = [X[0] * a + Y[0] * b + N[0] * n, X[1] * a + Y[1] * b + N[1] * n, X[2] * a + Y[2] * b + N[2] * n], l = Math.hypot(...v) || 1; return v.map((q) => q / l); };
      const BASE = [0.24, 0.36, 0.15], MID = [0.4, 0.56, 0.22], TOP = [0.66, 0.76, 0.36], mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
      const dome = (o, rr, hh, sd, la = 4, lo = 10) => { const P = [], Nn = [], Cc = []; for (let i = 0; i <= la; i++) { const ph = (i / la) * Math.PI / 2, cp = Math.cos(ph), sp = Math.sin(ph); const rowP = [], rowN = [], rowC = []; for (let j = 0; j < lo; j++) { const th = (j / lo) * 6.2832, bump = 1 + (i < la ? 0.13 * (Math.sin(th * 3 + sd * 5) * 0.5 + Math.sin(th * 5 + i * 1.7 + sd) * 0.5) * cp : 0), ca = Math.cos(th), sa = Math.sin(th);
          rowP.push(W(o, ca * cp * rr * bump, sa * cp * rr * bump, sp * hh - hh * 0.12)); rowN.push(Wn(ca * cp / rr, sa * cp / rr, sp / hh)); const t = Math.pow(sp, 0.8), col = t < 0.5 ? mix(BASE, MID, t * 2) : mix(MID, TOP, (t - 0.5) * 2); rowC.push(col.map((x) => x * (0.93 + 0.12 * R(sd * 31 + i * 13 + j)))); } P.push(rowP); Nn.push(rowN); Cc.push(rowC); }
        for (let i = 0; i < la; i++) for (let j = 0; j < lo; j++) { const j2 = (j + 1) % lo; this.triN(P[i][j], P[i][j2], P[i + 1][j2], Nn[i][j], Nn[i][j2], Nn[i + 1][j2], Cc[i][j], Cc[i][j2], Cc[i + 1][j2], MAT.moss); this.triN(P[i][j], P[i + 1][j2], P[i + 1][j], Nn[i][j], Nn[i + 1][j2], Nn[i + 1][j], Cc[i][j], Cc[i + 1][j2], Cc[i + 1][j], MAT.moss); } };
      dome(c, r, h, seed, 5, 12);
      const nsub = 2 + Math.floor(R(1) * 3); for (let k = 0; k < nsub; k++) { const a = R(k + 2) * 6.2832, d = r * (0.7 + R(k + 7) * 0.35), rr = r * (0.38 + R(k + 12) * 0.25); dome(W(c, Math.cos(a) * d, Math.sin(a) * d, -h * 0.05), rr, h * (0.45 + R(k + 17) * 0.3), seed + k + 1, 3, 8); }
      if (r > 0.35) { const ns = Math.min(7, Math.round(r * 6)); for (let k = 0; k < ns; k++) { const a = R(k + 30) * 6.2832, d = r * 0.6 * Math.sqrt(R(k + 40)), base = W(c, Math.cos(a) * d, Math.sin(a) * d, h * Math.sqrt(Math.max(0, 1 - (d / r) ** 2)) * 0.82), hh = h * (0.35 + R(k + 50) * 0.35) + 0.12, tip = W(base, (R(k + 60) - 0.5) * 0.06, (R(k + 70) - 0.5) * 0.06, hh);
          const sw0 = this.sway; this.sway = 0.4; this.stem(base, tip, 0.014, 0.01, '#b08a4a', MAT.flat); this.stem(tip, W(tip, 0.02, 0, 0.07), 0.028, 0.02, '#8a5a2a', MAT.flat); this.sway = sw0; } }
      return this; }
    // 一段圆的细茎（藤蔓、草茎）：五边形断面，两头粗细可以不同
    stem(a, b, r0, r1, col, mat = 2, nSide) { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d) || 1, t = d.map((x) => x / L), up = Math.abs(t[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]; let x = [t[1] * up[2] - t[2] * up[1], t[2] * up[0] - t[0] * up[2], t[0] * up[1] - t[1] * up[0]]; const xl = Math.hypot(...x); x = x.map((v) => v / xl); const y = [t[1] * x[2] - t[2] * x[1], t[2] * x[0] - t[0] * x[2], t[0] * x[1] - t[1] * x[0]], n = nSide || (Math.max(r0, r1) > 0.25 ? 10 : Math.max(r0, r1) > 0.05 ? 7 : 4);
      const R = (p, r) => Array.from({ length: n }, (_, k) => { const q = (k / n) * 6.2832, c = Math.cos(q) * r, s2 = Math.sin(q) * r; return [p[0] + x[0] * c + y[0] * s2, p[1] + x[1] * c + y[1] * s2, p[2] + x[2] * c + y[2] * s2]; }), A = R(a, r0), B = R(b, r1);
      // 落叶林中收进叶心的细柄。宽端仍为三棱，另一端与叶心共点。
      // 反向生长的叶柄同样保留宽端。主枝、树冠、叶片及其风动不变。
      if(this.taperLeaves&&mat===MAT.leaf&&n===3&&Math.max(r0,r1)<=.04){
        for(let i=0;i<3;i++){
          const j=(i+1)%3;
          if(r0>=r1)this.tri(A[i],A[j],b,col,mat);else this.tri(B[j],B[i],a,col,mat);
        }
        return this;
      }
      for (let k = 0; k < n; k++) { const j = (k + 1) % n; this.tri(A[k], A[j], B[j], col, mat); this.tri(A[k], B[j], B[k], col, mat); } return this; }
    // 一蓬叶子：n 片叶子贴在椭球面上，颜色深浅不一；里面垫一个暗色的芯，不会透
    foliage(u, v, z, r, rz, cols, n = 60, seed = 1, ls = 0.7) {
      // 大一点的树冠不是一个球：拆成几团（团和团之间有凹进去的缝），叶子按面积铺满，上面亮、下面和里面暗
      const R = (i) => { const x = Math.sin(seed * 91.7 + i * 47.3) * 43758.5; return x - Math.floor(x); };
      const big = Math.max(r, rz), nl = big > 1.3 ? Math.min(6, 2 + Math.floor(big * 0.9)) : 1, lobes = [];
      if (nl === 1) lobes.push([u, v, z, r, rz]);
      else { lobes.push([u, v, z + rz * 0.12, r * 0.62, rz * 0.62]); for (let k = 1; k < nl; k++) { const f = (k / (nl - 1)) * 6.2832 + R(k + 300) * 1.2, d = 0.42 + R(k + 310) * 0.18, hz = (R(k + 320) - 0.45) * 0.7; lobes.push([u + Math.cos(f) * r * d, v + Math.sin(f) * r * d, z + rz * hz, r * (0.48 + R(k + 330) * 0.16), rz * (0.5 + R(k + 340) * 0.16)]); } }
      const nf0 = this.nFn; this.nFn = (q) => { let best = null, bd = 1e9; for (const L of lobes) { const d = ((q[0] - L[0]) / L[3]) ** 2 + ((q[1] - L[1]) / L[3]) ** 2 + ((q[2] - L[2]) / L[4]) ** 2; if (d < bd) { bd = d; best = L; } } const x = (q[0] - best[0]) * MU / best[3], y = (q[1] - best[1]) * MU / best[3], zz = (q[2] - best[2]) * MZ / best[4] + 0.25, l = Math.hypot(x, y, zz) || 1; return [x / l, y / l, zz / l]; };
      const o = this.sway; this.sway = 0.5; for (const [a, b, c, rr, rzz] of lobes) this.blob(a, b, c, rr * 0.92, rzz * 0.92, C(cols[0]).map((x) => x * 0.82), 8, seed + a, 4, 7); this.sway = o;
      const inside = (q, skip) => lobes.some((L, k) => k !== skip && ((q[0] - L[0]) / (L[3] * 0.92)) ** 2 + ((q[1] - L[1]) / (L[3] * 0.92)) ** 2 + ((q[2] - L[2]) / (L[4] * 0.92)) ** 2 < 1);
      let id = 0;
      lobes.forEach(([a, b, c, rr, rzz], k) => {
        const area = 4.2 * Math.PI * Math.pow(rr * rr * rzz, 2 / 3), want = Math.round(Math.min(220, Math.max(nl === 1 ? n : n / nl, area / (ls * ls * 0.42))));
        for (let i = 0; i < want; i++, id++) {
          const t = Math.acos(1 - 1.8 * R(id)), f = R(id + 500) * 6.2832, kk = 0.9 + 0.2 * R(id + 900), q = [a + Math.sin(t) * Math.cos(f) * rr * kk, b + Math.sin(t) * Math.sin(f) * rr * kk, c + Math.cos(t) * rzz * kk];
          if (nl > 1 && inside(q, k)) continue;
          const up = Math.cos(t), sh = (0.88 + 0.14 * Math.max(0, up)) * (0.95 + 0.1 * R(id + 33)), /* 叶子之间的明暗差小一点：整团像一个柔软的球，不碎 */ ci = up > 0.45 && cols.length > 1 ? 1 + Math.floor(R(id + 77) * (cols.length - 1)) : Math.floor(R(id + 77) * cols.length);
          const col = C(cols[ci]).map((x) => Math.min(1, x * sh));
          this.leaf(q, f + (R(id + 5) - 0.5) * 1.2, 0.15 + (1 - t / 3.14) * 0.55, ls * (0.62 + 0.3 * R(id + 9)), col, 0.6 + 0.6 * R(id + 3));
        }
      });
      this.nFn = nf0; return this;
    }
    // 草丛：一撮细长的草叶
    tuft(u, v, z, h, n = 5, col = '#5aa64e', seed = 1) {
      const R = (i) => { const x = Math.sin(seed * 31.7 + i * 17.3) * 43758.5; return x - Math.floor(x); };
      const o = this.sway; this.sway = 1;
      for (let i = 0; i < n; i++) { const a = R(i) * 6.28, d = R(i + 9) * 0.35, w = 0.09, hh = h * (0.6 + 0.6 * R(i + 4)), bu = u + Math.cos(a) * d, bv = v + Math.sin(a) * d, lean = 0.25 * hh / 2.45; this.tri([bu - w, bv + w, z], [bu + w, bv - w, z], [bu + Math.cos(a) * lean, bv + Math.sin(a) * lean, z + hh], C(col).map((x) => x * (0.8 + 0.4 * R(i + 2))), 8); }
      this.sway = o; return this;
    }
    // 一朵花：茎 + 花瓣 + 花心
    flower(u, v, z, h, col, seed = 1) {
      const o = this.sway; this.sway = 0.8;
      this.tri([u - 0.05, v + 0.05, z], [u + 0.05, v - 0.05, z], [u, v, z + h], '#4c9a48', 8);
      for (let i = 0; i < 5; i++) this.leaf([u + Math.cos(i * 1.257 + seed) * 0.13, v + Math.sin(i * 1.257 + seed) * 0.13, z + h], i * 1.257 + seed, 0.5, 0.3, col, 0.8);
      this.box(u - 0.06, v - 0.06, z + h - 0.1, u + 0.06, v + 0.06, z + h + 0.25, '#ffd95a', 0); this.sway = o; return this;
    }
    // 爬藤：沿着一串点长，带叶子；drop>0 时每隔一段垂下一缕
    vine(pts, o = {}) {
      const R = (i) => { const x = Math.sin((o.seed || 1) * 51.7 + i * 27.3) * 43758.5; return x - Math.floor(x); }, cols = o.cols || ['#4c9a48', '#6fbf5a', '#3f8a44'], ls = o.ls || 0.5, sw0 = this.sway; let k = 0;
      for (let i = 1; i < pts.length; i++) {
        const A = pts[i - 1], B = pts[i], len = Math.hypot((B[0] - A[0]) * 2.45, (B[1] - A[1]) * 2.45, B[2] - A[2]), n = Math.max(1, Math.round(len / (o.gap || 1.1)));
        this.sway = 0.2; this.quad([A[0] - 0.05, A[1] + 0.05, A[2]], [A[0] + 0.05, A[1] - 0.05, A[2]], [B[0] + 0.05, B[1] - 0.05, B[2]], [B[0] - 0.05, B[1] + 0.05, B[2]], '#5a4a30', 0);
        for (let j = 0; j < n; j++, k++) {
          const t = (j + R(k)) / n, c = [A[0] + (B[0] - A[0]) * t + (R(k + 3) - 0.5) * 0.3, A[1] + (B[1] - A[1]) * t + (R(k + 5) - 0.5) * 0.3, A[2] + (B[2] - A[2]) * t + (R(k + 7) - 0.5) * 0.8];
          this.leaf(c, R(k + 11) * 6.28, 0.3 + R(k + 13) * 0.8, ls * (0.7 + 0.6 * R(k + 17)), C(cols[k % cols.length]).map((x) => x * (0.8 + 0.4 * R(k + 19))), 0.7);
          if (o.drop && R(k + 23) < 0.3) { const dl = o.drop * (0.4 + 0.8 * R(k + 29)); for (let q = 1; q * 1.2 < dl; q++) this.leaf([c[0] + (R(k + q) - 0.5) * 0.15, c[1] + (R(k + q + 40) - 0.5) * 0.15, c[2] - q * 1.2], R(k + q * 3) * 6.28, -0.6, ls * 0.8, C(cols[(k + q) % cols.length]).map((x) => x * (0.85 + 0.3 * R(k + q))), 1 + q * 0.25); if (o.bloom && R(k + 31) < 0.5) this.leaf([c[0], c[1], c[2] - dl], 0, -1.2, ls * 0.9, o.bloom, 1.4); }
        }
      }
      this.sway = sw0; return this;
    }
    tree(u, v, z, s, cols, seed = 1) {
      this.cyl(u, v, z, z + 9 * s, 0.42 * s, 0.26 * s, '#7a5236', 2, 7);
      this.blob(u, v, z + 15 * s, 2.5 * s, 7.5 * s, cols[0], 8, seed); this.blob(u - 1.2 * s, v + 0.9 * s, z + 12 * s, 1.7 * s, 5 * s, cols[1], 8, seed + 1); this.blob(u + 1.1 * s, v - 0.6 * s, z + 13.5 * s, 1.7 * s, 5 * s, cols[2] || cols[0], 8, seed + 2); this.blob(u + 0.3 * s, v + 0.5 * s, z + 20 * s, 1.5 * s, 4.5 * s, cols[2] || cols[1], 8, seed + 3);
      return this;
    }
    // 光滑的球（顶点法线朝外）：像素画里一团叶子、一块圆石头，光照会是一圈圈干净的明暗
    ball(u, v, z, r, rz, col, mat = 0, la = 6, lo = 12, bump = 0, seed = 1, top = false) {
      if (lo >= 8 && Math.max(r, rz) > 0.12) { const k = Math.max(r, rz) > 1 ? 2 : 1.6; la = Math.min(24, Math.round(la * k)); lo = Math.min(40, Math.round(lo * k)); } // 0.38：球面加密
      col = C(col); const P = [], N = [];
      for (let i = 0; i <= la; i++) for (let j = 0; j <= lo; j++) { const t = (i / la) * (top ? Math.PI / 2 : Math.PI), /* top：只画上半个（穹顶），不往下穿进屋里 */ f = (j / lo) * Math.PI * 2; const x = Math.sin(t) * Math.cos(f), y = Math.sin(t) * Math.sin(f), zz = Math.cos(t);
        // 起伏按球面位置连续计算；以前按网格下标随机，球顶会裂成一圈参差的尖片。
        const k = 1 + bump * (0.58 * Math.sin(seed * 1.7 + x * 3.2 + y * 2.1 + zz * 2.7) + 0.42 * Math.sin(seed * 2.3 - x * 2.6 + y * 3.4 - zz * 1.6));
        P.push([u + x * r * k, v + y * r * k, z + zz * rz * k]); let nx = x / (r * MU), ny = y / (r * MU), nz = zz / (rz * MZ); const l = Math.hypot(nx, ny, nz) || 1; N.push([nx / l, ny / l, nz / l]); }
      const W = lo + 1, put = (a) => { const q = P[a], n = N[a]; this.p.push(q[0] + this.ox, q[1] + this.oy, q[2] + this.oz); this.n.push(n[0], n[1], n[2]); this.c.push(col[0], col[1], col[2]); this.m.push(mat + 32 * this.pick); this.w.push(this.sway); };
      // 房间与家具的坐标变换通过 triN 叠加。直接写属性仅用于没有变换的网格。
      const send = this.triN === Mesh.prototype.triN
        ? (a,b,c)=>{put(a);put(b);put(c);}
        : (a,b,c)=>this.triN(P[a],P[b],P[c],N[a],N[b],N[c],col,col,col,mat);
      for (let i=0;i<la;i++) for (let j=0;j<lo;j++) {
        const a=i*W+j,b=a+1,c=a+W+1,d=a+W;
        // 去掉上下极点上两顶点相同的无效三角形。
        if (i!==0)send(a,b,c);
        if (top||i!==la-1)send(a,c,d);
      }
      return this;
    }
    pot(u, v, z, r, col, plant, seed = 1) { this.cyl(u, v, z, z + r * 4.2, r * 0.7, r, col || '#c8705a', 0, 8); if (plant) { const c = C(plant), green = c[1] >= c[0] && c[1] >= c[2], lf = green ? [plant, '#4e8a3e', '#7cbc5c'] : ['#3e7a3a', '#5aa64e', '#6aa858'];
        // 盆里是一丛叶子（不是一个绿球），花色的盆栽上面再开几朵花
        for (let i = 0; i < 9; i++) { const a = i * 2.4 + seed, t = 0.5 + (i % 3) * 0.35; this.leaf([u + Math.cos(a) * r * 0.5, v + Math.sin(a) * r * 0.5, z + r * (4.4 + t * 1.6)], a, 0.5 + t * 0.5, r * 1.5, lf[i % 3], 0.8); }
        this.foliage(u, v, z + r * 6.2, r * 1.0, r * 1.5, lf, 10, seed, r * 1.1);
        if (!green) for (let i = 0; i < 5; i++) { const a = i * 1.26 + seed * 0.7; this.ball(u + Math.cos(a) * r * 0.75, v + Math.sin(a) * r * 0.75, z + r * (7 + (i % 2)), r * 0.42, r * 0.36, plant, 0, 2, 5); } }
      return this; }
  }

  // ---------- 着色器 ----------
  // 跟随折面而非视线的树叶轮廓。色彩、深度、阴影、拾取都取同一张预乘图。
  const crownRead=`
  uniform highp sampler2DArray uCrownInk;
  vec3 crownSample(vec3 key){
    float index=floor(-key.z-279.5);
    vec2 uv=key.xy;
    if(index>=16.&&index<23.){
      float span=clamp(1.+(key.z+280.+index)*(8./3.),.17,1.);
      uv.x/=span;
    }
    vec3 coord=vec3(uv.x*.5+.5,uv.y,index);
    vec4 stamp=texture(uCrownInk,coord,-.348);
    float across=min(length(dFdx(uv)),length(dFdy(uv)));
    float limit=.421-.183*smoothstep(.041,.218,across);
    // 接近平视窄边时，一片矮草会挤成贯穿路面的黑线。考虑像素长宽比与覆盖率，
    // 在只剩窄边时先让浅底的零散草尖消失，再露出底下的伏叶。阴影与拾取完全同样处理。
    if(index>=16.&&index<23.){
      vec2 x=dFdx(coord.xy),y=dFdy(coord.xy);
      float shear=(dot(x,x)+dot(y,y))/max(.0000001,abs(x.x*y.y-x.y*y.x));
      float slope=smoothstep(4.03,9.88,shear);
      limit+=slope*(.513+.269*(1.-key.y));
    }
    if(index<4.){
      // 掠过视线的冷杉末梢也要检查投影。只有一条边的针束不应拉伸成覆在邻枝上的宽色带。
      vec2 x=dFdx(coord.xy),y=dFdy(coord.xy);
      float shear=(dot(x,x)+dot(y,y))/max(.0000001,abs(x.x*y.y-x.y*y.x));
      limit+=.628*smoothstep(5.28,12.57,shear);
    }
    if(stamp.a<limit)discard;
    vec3 dyestuff=stamp.rgb*(1.552/max(.05,stamp.a));
    if(index>=16.&&index<23.)dyestuff=mix(vec3(1.019,1.036,1.028),dyestuff,.512+.263*key.y);
    // 迎着天空的针束保留冷色阴面。密针重叠时不能抹成白亮的一片。
    if(index<4.)dyestuff=dyestuff*vec3(.874,.919,.978)+vec3(.041,.052,.074);
    return dyestuff;
  }`;
  const crownCoord=`
  vec3 crownCoord(float w){
    bool shortGrass=w<1048576.;
    float code=floor(w)-(shortGrass?524288.:1048576.);
    float layer=shortGrass?16.+mod(floor(code/4096.),8.):mod(floor(code/4096.),16.);
    float u=(mod(code,64.)-32.)/31.,v=mod(floor(code/64.),64.)/63.;
    // 只对草簇根端记录宽比。等宽片、花冠和树叶继续使用原有坐标。
    float taper=shortGrass&&layer<23.&&v==0.&&abs(u)>.17&&abs(u)<.41?1.-abs(u):0.;
    return vec3(u,v,-280.-layer-.375*taper);
  }`;
  const VS = `#version 300 es
  invariant gl_Position;
  in vec3 aP; in vec3 aN; in vec3 aC; in float aM; in float aW;
  uniform vec2 uAxle; uniform vec3 uAnchor;
  uniform vec4 uPaperTurn[32];
  layout(location=5) in vec4 aPlace;
  layout(location=6) in vec4 aSpin;
  layout(location=7) in vec4 aDeform;
  layout(location=8) in vec2 aSpecies;
  layout(location=9) in vec3 aTint;
  layout(location=10) in vec3 aLinen;
  uniform bool uSchool;
  uniform vec4 uCrystal,uBathy,uShell,uBallHero,uOrigin,uRail;
  uniform vec2 uSpringInv;
  uniform highp sampler2D uDepthChart;
  uniform float uTime; uniform float uWind; uniform float uMir;
  uniform float uDoorSurface;
  uniform vec4 uParticles;
  uniform vec4 uLake;
  uniform float uCoast;
  uniform vec3 uOffshore;
  uniform vec4 uView; uniform mat3 uL; uniform vec3 uLs; uniform vec3 uLo; uniform vec4 uCam; uniform vec2 uPit; uniform vec4 uFP; uniform vec4 uFP2;
  out vec3 vW; out vec3 vN; out vec3 vC; out float vM; out vec3 vS; out float vD,vLeaf;
  out vec3 vLinen;
  // 与 AQUA.put 等价的尾波、鳍摆、呼吸及法线修正；静态模板只上传一次。
  vec3 poseRotate(vec3 p) {
    float x=p.x*aSpin.z-p.z*aSpin.w;
    return vec3(x*aSpin.x-p.y*aSpin.y,x*aSpin.y+p.y*aSpin.x,p.x*aSpin.w+p.z*aSpin.z);
  }
  ${crownCoord}
  uniform highp uint uSurfaceMask;
  uniform int uSoleN;
  uniform vec4 uSole[${GRASS_SOLES}];
  uniform float uSoleLoad[${GRASS_SOLES}];
  void main(){ vW=aP; vN=aN; vC=aC; vM=aM; vLinen=aLinen;

    // 跳过不同材料的相邻三角面，顶点仍沿用深度、拾取和玻璃的顺序。
    if(uSurfaceMask!=0u&&(uSurfaceMask & (1u << (uint(aM+.5)&31u)))==0u){
      gl_Position=vec4(2.,2.,2.,1.);return;
    }
    // 岩根、外侧悬藤和泄水槽在内湖之外。保留其风动、叠面次序与真实高度。
    bool seaward=aW<=-2032.&&aW>=-2052.;
    bool loam=aW<= -975.&&aW>= -975.5&&(mod(aM,32.)==14.||mod(aM,32.)==4.);
    if(loam)vLinen=vec3((-975.-aW)*2.,0.,-229.);
    bool brash=aW== -976.&&mod(aM,32.)==25.;
    if(brash)vLinen=vec3(0.,0.,-222.);
    bool springRock=aW== -997.&&mod(aM,32.)==28.;
    if(springRock)vLinen=vec3(0.,0.,-193.);
    bool rill=aW== -996.&&mod(aM,32.)==29.;
    if(rill)vLinen=vec3(0.,0.,-194.);
    bool basin=aW<=-978.&&aW>=-978.5&&mod(aM,32.)==28.;
    if(basin)vLinen=vec3(2.*(-978.-aW),0.,-221.);
    bool hollow=aW== -979.&&mod(aM,32.)==29.;
    if(hollow)vLinen=vec3(aP.xy-24.,-220.);
    bool rooted=aW== -991.;
    if(rooted)vLinen=vec3(0.,0.,-215.);
    bool springSkin=aW== -995.||aW== -994.||aW== -993.||aW== -992.;
    if(springSkin)vLinen=vec3(0.,0.,-1190.-aW);
    // 温泉上升的薄雾用顶点浓度渐隐，不带窗玻璃的天空反射。岩石的 -997 与透明材质互不重叠。
    bool steam=aW<=-997.&&aW>=-998.&&mod(aM,32.)==5.;
    if(steam)vLinen=vec3(-997.-aW,0.,-199.);
    // 泥滩沿用土壤顶点。两条连续的物性从静态通道解出，绝不能当作叶片随风位移。
    bool sediment=aW>=262144.&&aW<327680.&&mod(aM,32.)==7.;
    if(sediment){
      float code=aW-262144.;
      vLinen=vec3(mod(code,256.)/255.,floor(code/256.)/255.,-216.);
    }
    bool sod=aW<=-393216.&&aW> -458752.&&mod(aM,32.)==4.;
    if(sod){
      float layer=-aW-393216.;
      vLinen=vec3(mod(layer,256.)/255.,floor(layer/256.)/255.,-223.);
    }
    // 测绘室海图直接在纸纤维上着墨。排除摆动和深度偏移，沿桌沿的曲面展开。
    bool chart=aW<=-458752.&&aW> -786432.&&mod(aM,32.)==11.;
    if(chart){
      float offset=-aW-458752.;
      float coord=mod(offset,65536.);
      float idx=floor(offset/65536.);
      vLinen=vec3(mod(coord,256.)/255.,floor(coord/256.)/255.,-224.-idx);
      if(idx==1.||idx==2.){
        int item=int(floor(aM/32.))-256;
        if(item>=0&&item<128)vLinen.x+=uPaperTurn[item/4][item%4]*(504./255.);
      }
    }
    bool fluted=aW>=327680.&&aW<393216.&&mod(aM,32.)==30.;
    if(fluted){
      float code=aW-327680.;
      vLinen=vec3(mod(code,256.)/255.,floor(code/256.)/255.,-217.);
    }
    // 田间铺石与天然沟壁共用分层的干湿纹理。铺石保留石匠所选的原色和磨亮的踏心。
    bool treadStone=aW<=-982.&&aW> -983.&&mod(aM,32.)==28.;
    bool fanStone=aW<=-983.&&aW> -991.&&(mod(aM,32.)==28.||mod(aM,32.)==31.);
    bool grove=fanStone||treadStone||(aW<=-980.&&aW> -982.&&(mod(aM,32.)==28.||mod(aM,32.)==31.));
    if(grove){
      float code=floor(fract(-aW)*16384.+.5);
      float stone=fanStone?floor(-aW-983.)/7.:floor(-aW-980.);
      vLinen=vec3(mod(code,128.)/127.,floor(code/128.)/127.,treadStone?-219.25:-218.-stone);
    }
    float drift=seaward?-2048.-aW:((springRock||rill||hollow||basin||springSkin||steam||rooted||sediment||sod||chart||fluted||grove||brash||loam)?0.:aW);
    // 港镇冬季地皮标记随地形单独传给片元，不改变深度排序和风动。
    if(drift== -977.&&mod(aM,32.)==14.){vLinen.z=-230.;drift=0.;}
    // 港镇的地砖、坡土与积雪共用路缘权重，沿用现有的一列顶点属性。
    if(drift<=-973.&&drift>=-973.5){
      vLinen=vec3(2.*(-973.-drift),0.,-231.);drift=0.;
    }
    vLeaf=drift< -61.&&(mod(aM,32.)==2.||mod(aM,32.)==3.)?drift:max(0.,drift);
    // 苦草的根留在石缝。水流从根向叶梢传递，叶片各处有相位差，叶梢被带往下游。
    if(aW>=4.&&aW<5.&&mod(aM,32.)==8.){
      // 泉草的中脉使用半格标记。去掉标记再还原位移，三条叶线随同一股水弯折。
      float packedW=(aW-4.)*8192.,code=floor(packedW);
      float t=mod(code,8.)*.25;
      float lengthBand=floor(mod(fract(packedW)*32.,16.));
      float bend=lengthBand>.5?lengthBand/15.:1.;
      float a=mod(floor(code/16.),32.)*.19634954;
      float rank=floor(code/512.)/16.;
      float growth=smoothstep(-.17,.429,uParticles.z-.531*rank);
      vec2 flow=vec2(cos(a),sin(a)),right=vec2(-flow.y,flow.x);
      float phase=dot(aP.xy,vec2(1.37,.84))+6.23*rank+2.075*t-uTime*(.849+.405*uWind);
      float wave=sin(phase)+.391*sin(phase*1.96+rank);
      vW.xy+=t*t*bend*(.034*wave*right+.021*cos(phase)*flow);
      vW.z+=t*bend*(.054*wave-.046-.234*(1.-growth));
      vC*=mix(vec3(.961,.764,.613),vec3(1.043,1.079,1.),growth);
      vLeaf=.053*t*bend;
      // 叶腰与末端用不等距笔触。最后两个截面在水流里同相移动，
      // 但纹理坐标分开，让顶端呈窄圆弧，叶边不留笔直的收口或三角刃。
      float mark=mod(floor(packedW*128.),4.);
      bool center=fract(packedW)>=.5;
      float side=center?0.:2.*mod(floor(code/8.),2.)-1.;
      if(mark>.5){
        bool broad=mark<1.5;
        float along=t<.01?0.:t<.3?.217:t<.6?.526:t<.8?.784:center?1.:.947;
        float reach=t<.3?(broad?.389:.552):t<.6?.943:t<.8?(broad?1.:.839):(broad?.777:.613);
        vLinen=vec3(side*reach,along,broad?-177.:-178.);
      }else vLinen=vec3(side,t,-179.);
    }
    // 近岸叶片共享一个连续叶轴。位置、弧长、植株类型、梢部风权重均精确放入现有数值通道。
    if(aW>=524288.&&aW<2097152.&&mod(aM,32.)==8.){
      vLinen=crownCoord(aW);
      vLeaf=aW<1048576.?floor((aW-524288.)/32768.)/24.:.001+floor((aW-1048576.)/65536.)/24.;
    }
    if(aW>=2097152.&&aW<4194304.&&mod(aM,32.)==8.){
      float code=aW-2097152.;
      vLinen=vec3((mod(code,256.)-128.)/127.,mod(floor(code/256.),256.)/255.,-200.-mod(floor(code/65536.),4.));
      vLeaf=floor(code/262144.)/64.;
    }
    if(aW>=4194304.&&aW<8388608.&&mod(aM,32.)==8.){
      float code=aW-4194304.;
      vLinen=vec3((mod(code,256.)-128.)/127.,mod(floor(code/256.),256.)/255.,-188.-mod(floor(code/65536.),4.));
      vLeaf=floor(code/262144.)/64.;
    }
    // gardenUV 复用布料的局部坐标通道，普通材质仍使用未打包的风权重。
    if(aW>=8388608.){
      float code=aW-8388608.;
      vLinen=vec3((mod(code,128.)-64.)/63.,mod(floor(code/128.),128.)/127.,-256.-floor(code/2097152.));
      vLeaf=mod(floor(code/16384.),128.)/64.;
      if(mod(aM,32.)==10.)vLinen=vec3(vLinen.x,vLinen.y*2.-1.,-204.);
    }
    if(uSchool){
      vec3 p=aP, n=aN;
      if(aDeform.x!=0.0 && p.x<.35){
        float back=.35-p.x, angle=aDeform.y-p.x*aDeform.z, amp=aDeform.x*2.4*back;
        p.y+=amp*back*sin(angle);
        n.x+=n.y*amp*(2.*sin(angle)+aDeform.z*back*cos(angle));
      }
      if(aSpecies.x!=0.0 && abs(p.y)>.3){
        p.z+=aSpecies.x*(abs(p.y)-.3);
        n.y-=n.z*sign(p.y)*aSpecies.x;
      }
      vec3 scale=vec3(1.-aDeform.w*.3,1.,1.+aDeform.w*(p.z>0.?1.:.3));
      vW=aPlace.xyz+poseRotate(p*scale)*aPlace.w*vec3(1.,1.,${MU/MZ});
      vN=normalize(poseRotate(n/scale));
      vM+=aSpecies.y;vC*=aTint;
    }
    if(any(notEqual(uAxle,vec2(0.)))){
      mat2 orient=mat2(uAxle,vec2(-uAxle.y,uAxle.x));
      vW=vec3(orient*vW.xy,vW.z)+uAnchor;vN.xy=orient*vN.xy;
    }
    // 近海小岛只展到外海衔接带。潜入水下时保留礁盘断面，低于海面的岩缝后仍有水体。
    bool tide=uCoast>.5 && abs(aM-29.)<.1 && aW<=-19.;
    if(tide && uFP.w>.5){
      float off=-aW-32.;
      if(off>0. && uFP.z/${MZ}>=uLake.w && uOffshore.z>.001){
        vW.xy+=normalize(aP.xy-uLake.xy)*off*uOffshore.z;
        vW.z=uLake.w-(uOffshore.z<.99?off*.00415:0.);
      }
      vN=vec3(off,0.,1.);
    }
    // 根部保持原位，各脚掌只作用于同一层的低草，自脚趾到外圈渐松。
    // 用承重最大的一只脚，双脚交错时草尖不会被拉扯两次。
    bool yardBlade=aW>=12.&&aW<13.&&mod(aM,32.)==8.;
    if(yardBlade)vLeaf=min(.183,(aW-12.)*.238);
    if(uSoleN>0&&vLeaf>0.&&(yardBlade||(aW>=524288.&&aW<1048576.&&fract(aW)>0.&&mod(aM,32.)==8.))){
      float push=0.;
      vec3 delta=vec3(0.);
      for(int i=0;i<${GRASS_SOLES};i++){
        if(i>=uSoleN)break;
        vec4 pt=uSole[i];
        vec2 d=vW.xy-pt.xy;
        float l=dot(d,d),span=pt.w*1.64+.132;
        if(l>=span*span)continue;
        float h=yardBlade?(aW-12.)*2.:fract(aW)*2.;
        float gap=abs(vW.z-h-pt.z);
        if(gap>.872||h<=0.)continue;
        // 爪垫已经不承重时，仍要等它离开草尖。低叶先回弹，高叶接着舒展。
        float load=uSoleLoad[i]*(1.-smoothstep(.231,.631,gap));
        float skim=clamp((vW.z-pt.z+.032)/(.906*h),0.,.966)*(1.-smoothstep(.581,.872,gap));
        float q=max(load,skim)*(1.-smoothstep(.308,1.,l/(span*span)));
        if(q>push){
          push=q;
          delta=q*vec3(d*min(.267,h*.337)*inversesqrt(.025+l),-h*.906);
        }
      }
      vW+=delta;
      vLeaf*=1.-push;
    }
    vec3 m=vec3(vW.xy*${MU}, vW.z*${MZ}); vec3 l=(uL*m-uLo)*uLs; vS=vec3(l.xy,-l.z)*0.5+0.5;
    vec3 P=vW; if(vLeaf>0.0){ float ph=uTime*(1.5+uWind)+aP.x*0.45+aP.y*0.33; float a=vLeaf*(0.07+0.16*uWind); P.x+=sin(ph)*a; P.y+=cos(ph*0.83+1.3)*a*0.8; P.z+=sin(ph*1.31+aP.z*0.5)*a*1.2; }
    vec2 d=P.xy-uCam.zw, r=vec2(d.x*uCam.x-d.y*uCam.y, d.x*uCam.y+d.y*uCam.x)+uCam.zw; // 相机绕岛中心转
    vec2 d0=vW.xy-uCam.zw, r0=vec2(d0.x*uCam.x-d0.y*uCam.y, d0.x*uCam.y+d0.y*uCam.x)+uCam.zw; vD=r0.x+r0.y;
    float X=2.0*(r.x-r.y), Y=(r.x+r.y)*uPit.x-P.z*uPit.y;
    gl_Position=vec4(uMir*((X+uView.x)*uView.z-1.0), 1.0-(Y+uView.y)*uView.w, -(r0.x+r0.y+2.0*vW.z*uPit.x/max(uPit.y,0.3))/700.0, 1.0);
    // 玻璃内腔。先将实体收拢到同一球面，再转动镜头。内圈建筑、桅杆和树干
    // 保持原有比例，到岛缘才随经纬线渐收。地底岩根仍完整连接支座。
    if(uCrystal.y>0.){
      // 地形压缩沿着海床的标高进行。动物只变换一次落脚点，四肢、尾巴和脑袋
      // 围绕同一中心等比转动，不让两只脚分处不同海拔时把身体扯成两段。
      bool moving=uBallHero.w>.0||uSchool;
      vec3 center=moving?(uSchool?aPlace.xyz:uBallHero.xyz):P;
      vec2 local=center.xy-uCam.zw;
      vec2 projected=vec2(local.x*uCam.x-local.y*uCam.y,local.x*uCam.y+local.y*uCam.x);
      vec2 flatP=2.*vec2(projected.x-projected.y,projected.x+projected.y)*uCrystal.y;
      float tall=uBathy.y>.01?uBathy.y:(1.+.18*smoothstep(.011,.016,uCrystal.y));
      float z=uCrystal.x+1.155*(center.z-uBathy.x)*uCrystal.y*tall;
      if(uBathy.w==2.){
        // 海床的标高和生物相对于海床的高度分开计算。不能把海床整体拉高后，
        // 再靠一个水面的切片把水草、珊瑚和鱼群截平。
        // 与 DEST.meshFloor、BROOK.floor 采用同一条对角线。双线性在陡坡会把卵石和须根压入沙底。
        vec2 cell=clamp(center.xy+vec2(8.),vec2(0.),vec2(62.99999));
        ivec2 uv=ivec2(cell);
        vec2 t=fract(cell);
        vec3 sample0=(1.-max(t.x,t.y))*texelFetch(uDepthChart,uv,0).rgb
          +min(t.x,t.y)*texelFetch(uDepthChart,uv+ivec2(1),0).rgb
          +abs(t.x-t.y)*texelFetch(uDepthChart,uv+(t.x>t.y?ivec2(1,0):ivec2(0,1)),0).rgb;
        float bedZ=dot(sample0.rg,vec2(65280.,255.))/1024.-32.;
        float f=length(local)/uShell.z;
        float above=max(-1.69,center.z-bedZ);
        float coast=1.-smoothstep(-1.21,.26,bedZ-uBathy.z);
        // 岸线、海床和物体一起接入球底，避免把外海的垂直封口当作景物。
        // 高程只用于低缓起伏。陆地在潮线之前沉入沙地，外缘也向下收口。
        float shore=smoothstep(.417,.938,sample0.b);
        float ridge=.021+.014*clamp((bedZ-uBathy.x)*.261,-1.06,1.24);
        ridge+=.0061*sin(center.x*1.231+center.y*.775)*cos(center.y*1.682-center.x*.49);
        float foot=mix(-.019,ridge,shore*coast);
        float relief=foot+(uShell.w==5.?0.:above*uCrystal.y*1.155*tall*coast);
        if(uShell.w==2.){
          // 灯塔外圈的潮间带岩脊向下收成几段低矮、有缺口的礁缘。
          // 洞口、珊瑚和游鱼使用其自身的高度，不与外壁一起缩放。
          float slope=.5+.21*sin(vW.x*1.51+vW.y*.723)+.23*sin(vW.y*1.82-vW.x*.51)
            +.13*sin(vW.x*4.18-vW.y*2.41);
          relief=foot+above*.0231+.157*(slope-.619)-.086;
        }
        z=uCrystal.x+mix(relief,-.282,smoothstep(.703,.976,f));
      }else if(uBathy.w==1.){
        // 泉口是狭长、不完全闭合的岩缝。只把近岸外缘收向球托。睡莲和鱼依然贴着
        // 同一座泉床，随视角平滑改变透视，完整展开后恢复精确的世界坐标。
        float f=length(local*uSpringInv);
        float face=(projected.x+projected.y)*.70710678/max(length(local),.001);
        float front=smoothstep(-.19,.85,face)*smoothstep(.34,.94,uCrystal.z);
        float bank=smoothstep(.54,.91,f);
        // 离岸一小段露根压向波面，伸向陆地的部分仍由水雾裁开。
        float above=max(0.,center.z-uBathy.z);
        if(uShell.w==10.)z-=above*uCrystal.y*1.155*tall*.961;
        float base=z-uCrystal.x;
        float rim=1.-.254*bank-.646*bank*front;
        // 收低的是岩台靠近相机的一侧。莲叶、水网和游到水线的鱼保持在同一标高，
        // 防止透明面被牵成悬在池侧的瀑布，或把叶片沿岸坡折成直角。
        float waterLine=uShell.w==9.?0.:smoothstep(uBathy.z-3.65,uBathy.z-1.14,center.z);
        // 玻璃剖开近岸后不再显示原来的母树。外缘露根要随同一块岸坡一起收进球底，
        // 只在朝镜头的一侧缩短根颈，远岸垂根仍可在水柱上方投出轮廓。
        if(uShell.w==10.)waterLine*=1.-smoothstep(.51,.776,f)*front;
        float folded=uCrystal.x+mix(base*rim,-.074,smoothstep(.697,.886,f));
        z=mix(folded,z,waterLine);
        if(uShell.w==10.)vLinen.z=f;
      }
      // 洞穴的北坡沿岩层裂隙收低，露出拱门和窑火。尺寸和朝向都钉在世界坐标上。
      if(uBathy.w==3.&&P.z>2.){
        float out0=smoothstep(1.,6.,24.-P.y)*smoothstep(13.5,19.,length(P.xy-uCam.zw));
        float gap=.741+.221*sin(P.x*.947-P.y*.521);
        z=mix(z,min(z,uCrystal.x+.077+(z-uCrystal.x)*(.2+.146*gap)),gap*out0);
      }
      float r2=dot(flatP,flatP);
      float k2=r2/(.895*.895);
      float outer=inversesqrt(sqrt(sqrt(1.+k2*k2*k2*k2)));
      flatP*=outer;
      z=uCrystal.x+(z-uCrystal.x)*outer;
      if(moving){
        vec2 off=r-uCam.zw-projected;
        float size=mix(.89,1.14,smoothstep(.52,1.,outer))*uCrystal.y;
        flatP+=2.*vec2(off.x-off.y,off.x+off.y)*size;
        z+=(P.z-center.z)*1.155*size;
        float reach=length(flatP);
        if(reach>.829)flatP*=mix(.829,.895,1.-exp(-15.1515*(reach-.829)))/reach;
      }
      float h=sqrt(max(.001,.934*.934-dot(flatP,flatP)));
      float v=z/h;
      if(v>.72)z=h*(.72+.28*(1.-exp((.72-v)/.28)));
      else if(v<-.74)z=-h*(.74+.26*(1.-exp((.74+v)/.26)));
      // 泉床与沿岸的地形单独使用已存在的局部坐标。Z 是到球底的真实间隙。
      // 陡岸一格内可升降七八级，片元的原始海拔无法反推压缩后两张面的交线。
      if((uBathy.w==2.&&uShell.w==5.)||(uBathy.w==1.&&uShell.w==9.))vLinen=vec3(local*(2.828427125*uCrystal.y)*outer,z-uCrystal.x);
      if(uRail.x>0.){
        // 把刚才的微缩几何舒展为同一顶点的原尺寸坐标。人物、屋檐、桥面与
        // 球底共用投影和深度，画框变化时物体之间的前后关系一直有效。
        vec2 ideal=(r-uCam.zw);
        vec2 raw=2.001112*vec2(ideal.x-ideal.y,ideal.x+ideal.y)*uCrystal.y;
        float z0=uCrystal.x+1.155*(P.z-uBathy.x)*uCrystal.y;
        vec3 rel=mix(vec3(flatP,z),vec3(raw,z0),uOrigin.w)-uOrigin.xyz;
        float ahead=uRail.y-dot(rel.yz,uCrystal.zw);
        float up=rel.z*uCrystal.z-rel.y*uCrystal.w;
        float n=uRail.w,f=2400.*n;
        gl_Position=vec4(rel.x*uRail.x/uRail.z,up*uRail.x,(ahead*(f+n)-2.*f*n)/(f-n),ahead);
      }else{
        float depth=flatP.y*uCrystal.z+z*uCrystal.w;
        gl_Position=vec4(flatP.x,z*uCrystal.z-flatP.y*uCrystal.w,-1.76*depth/4.67,1.-depth/4.67);
      }
    }
    // 第一人称：真正的透视相机（眼睛位置 uFP.xyz，朝向 uFP2.x 偏航 / uFP2.y 俯仰，uFP2.z 焦距，uFP2.w 宽高比）
    if(uFP.w>0.0){ vec3 m=vec3(P.xy*${MU}, P.z*${MZ})-uFP.xyz; float cy=cos(uFP2.x), sy=sin(uFP2.x), cp=cos(uFP2.y), sp=sin(uFP2.y);
      float rx=-m.x*sy+m.y*cy, fw=m.x*cy+m.y*sy, up=m.z; float u2=up*cp-fw*sp, f2=up*sp+fw*cp; float nr=max(.25,uRail.w), fr=600.0;
      gl_Position=vec4(rx*uFP2.z/uFP2.w, u2*uFP2.z, (f2*(fr+nr)-2.0*fr*nr)/(fr-nr), f2); }
    // 斜视近在眼前的门平面时，有两个角已在眼后。只压低眼前顶点的深度会让
    // 三角形被对角剪掉，原世界天空从上半帧漏出来。以整张平面到眼睛的垂距
    // 和近裁面的半对角线判定，四个角一起改到齐次近面，保留 x、y、w 的透视关系。
    // 同时避开叠面排序的负深度偏移。镜头足够近时，它比门平面到近面的余量还大。
    bool aperture=uFP.w>0.0 && uDoorSurface>0.0 && abs(vM-uDoorSurface)<.25;
    if(aperture) {
      float gap=abs(dot(m-uFP.xyz,normalize(vN)));
      float reach=.25*length(vec3(uFP2.w/uFP2.z,1./uFP2.z,1.));
      if(gap<=reach+.004) gl_Position.z=-gl_Position.w*.998;
    }
    // 叠在同一个平面上的两块（墙的断面和门框、地板和下层屋顶的积雪……）：按每块自带的先后号挪一丁点深度，谁在前面就固定了，不会两张面轮流抢着显示（闪烁）
    // 只消除重合面的深度争抢。旧偏移比门窗离墙的距离还大，导致近景门窗被后墙盖住。
    if(seaward)vLeaf=-32.;
    if(drift<0.0 && !tide && !aperture){ float biasW=!seaward&&vLeaf<0.?1.:-drift; if(uFP.w>0.0){ float st=max(0.000002, gl_Position.w*1.0e-7); gl_Position.z-=biasW*st; } else gl_Position.z-=biasW*0.7e-6*gl_Position.w; } }`;
  const VSS = `#version 300 es
  in float aM,aW;
  out vec3 vBough;
  ${crownCoord}
  in vec3 aP; uniform mat3 uL; uniform vec3 uLs; uniform vec3 uLo;
  uniform vec2 uAxle; uniform vec3 uAnchor;
  void main(){
    // 折射水面不参与实心投影。否则整条河都会像藏在一块木板下面。
    float mat=mod(aM,32.);
    vBough=mat==8.&&aW>=524288.&&aW<2097152.?crownCoord(aW):vec3(0.);
    if(mat==29.||mat==10.||mat==22.){gl_Position=vec4(2.,2.,2.,1.);return;}
    vec3 p=aP;
    if(any(notEqual(uAxle,vec2(0.))))p=vec3(mat2(uAxle,vec2(-uAxle.y,uAxle.x))*aP.xy,aP.z)+uAnchor;
    vec3 m=vec3(p.xy*${MU}, p.z*${MZ}); vec3 s=(uL*m-uLo)*uLs; gl_Position=vec4(s.xy, -s.z, 1.0); }`;
  const clipSource=`
    // 水草在共享的颜色、深度和拾取路径中裁同一圈软弧。
    if(vLinen.z< -176.9&&vLinen.z> -178.1){
      float y=clamp(vLinen.y,0.,1.);
      bool broad=vLinen.z> -177.5;
      float waist=broad?.247+.613*smoothstep(.201,.674,y):.357+.346*smoothstep(.088,.557,y);
      float cap=clamp((y-(broad?.712:.638))/(broad?.267:.339),0.,1.);
      float width=waist*sqrt(max(0.,1.-cap*cap));
      float tooth=(.024+.009*sin(31.*y))*sin(y*45.+vLinen.x*6.);
      if(abs(vLinen.x)>width*(1.+tooth)||width<=0.)discard;
    }
    // 沿弯曲的叶梗划出叶隙。夹角越小，叶柄露出的部分越长。远处只合并小于一像素的羽裂。
    if(vLinen.z< -199.5&&vLinen.z> -203.5){
      vec2 uv=vLinen.xy;
      float x=abs(uv.x),v=uv.y;
      float side=sign(uv.x);
      float lodFade=smoothstep(.022,.151,length(fwidth(uv)));
      float tip=smoothstep(-.02,.256,v)*(1.-smoothstep(.448,1.04,v));
      float rachis=max(.002,.041-.032*v);
      float extent=rachis;
      if(vLinen.z> -200.5){
        // 羽片的基部相错，单枚为肩宽、钝梢的小椭圆。按叶轴每像素跨过的小叶数合并；
        // 窄羽片的横向梯度再大，也不能让一列清晰的羽片突然糊成一片刀锋。
        float h=v-.106-x*(.031+.041*v)+.012*v*sin(v*14.+side);
        float id=h*11.86+.172*side;
        float reach=clamp((v-.567)*2.34,0.,1.);
        float distal=sqrt(max(0.,1.-reach*reach));
        float wide=distal*(.733+.131*sin(floor(id)*23.86+side));
        float outer=x/max(.03,wide);
        float radius=sqrt(max(0.,1.-outer*outer));
        float mid=abs(fract(id)-.5);
        float pinna=1.-smoothstep(.362,.48,mid/max(.018,pow(radius,.58)));
        float merge=smoothstep(.176,.661,fwidth(v)*11.86);
        float stem=smoothstep(-.016,.092,h);
        float taper=1.-smoothstep(.931,.999,v);
        extent=rachis+.037*(1.-merge)*(1.-v);
        extent+=stem*wide*taper*mix(.077+.923*pinna,.796,merge);
      }else if(vLinen.z> -201.5){
        // 双生椭圆叶。叶柄两边错位，枝条分杈处有能看见天空的孔隙。
        float h=v-x*(.172+.056*v);
        float id=h*4.94+.196*side;
        float q=fract(id)*2.-1.;
        float ran=sin(8.765*floor(id)+side*3.72);
        float size=.814+.141*ran;
        float w=(.229+.811*tip)*size;
        float oval=(x-.473*w)/max(.031,.575*w);
        float width=.692+.167*lodFade;
        if(h<0.||h>.891||oval*oval+q*q/(width*width)>1.)extent=max(rachis,.048*smoothstep(.739,.997,v));
        else extent=w;
      }else if(vLinen.z> -202.5){
        // 水岸扁莎草。七片叶自相邻的鞘口长出，末端逐片收尖。
        float id=uv.x/max(.187,.209+.863*v)*3.61;
        float leaf=floor(id+.5);
        float height=.981-.021*leaf*leaf+.079*sin(leaf*8.37+.28);
        float rim=abs(fract(id+.5)-.5);
        if(abs(leaf)>3.01||v>height||rim>.43-.417*pow(v/height,1.722)+.117*lodFade)discard;
        extent=1.001;
      }else{
        float d=sin(3.14159*pow(v,.836));
        extent=.864*pow(max(0.,d),.713)+.018*sin(v*172.+side)*d*(1.-lodFade);
      }
      if(x>extent)discard;
    }
    // 同一片叶扇的针簇梢部要在颜色、前置深度和鼠标拾取中一同透空。
    // 远处细针低于一像素时收拢，保留朝树干相连的中轴和外缘长短。
    // 地底的四片枝梢共享一整行贴图，不能再按地表针叶的单枝局部坐标裁一次。
    #ifndef SPRIG
    if(vLinen.z< -187.5&&vLinen.z> -192.5){
      float type=floor(-vLinen.z+.5)-188.;
      vec2 uv=vLinen.xy;
      float u=abs(uv.x),v=uv.y,dir=sign(uv.x);
      // 外轮廓始终落在叶扇的折面以内。每小枝自轴向外部生长，针尖错开。
      // 仅让小于一像素的针束相连，枝间较大的空隙始终可透光。
      float pad=smoothstep(.034,.162,length(fwidth(uv)));
      float age=type*1.67+dir*.691;
      float jitter=sin(v*17.16+age)+.437*sin(v*34.7-age*1.09);
      float spine=smoothstep(-.021,.223,v)*(1.-smoothstep(.416,1.025,v));
      float taper=max(.012,min(v*2.63,(1.-v)*1.73));
      float stem=min(taper,(.867-.337*v+.099*jitter)*spine);
      float b=(v-u*(.212+.034*cos(age))+.037*jitter)*(8.08+type*.997)+age;
      float fork=1.-abs(fract(b)*2.-1.);
      float point=1.-abs(fract(b*3.43+u*.856+v*1.36)*2.-1.);
      float spinelet=sin(floor(b)*31.7+age);
      float cluster=.417+.47*sqrt(fork)+.286*point+.069*spinelet;
      float span=min(.748*taper,stem*mix(cluster,.812,pad));
      float axis=.029+.038*(1.-v);
      if(u>max(axis*spine+.011,span))discard;
    }
    #endif
    // 只有每岛三组野生动物使用 7200…7202。颜色、深度、拾取逐像素一致，
    // 同一只动物所有的面一起退让，镜头不会从体内看见嘴、眼和毛的背面。
    if(vM>=230399.5&&vM<230495.5){
      float fade=uWildVeil[int(floor((vM+.5)/32.))-7200];
      if(fade>0.&&fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))<fade)discard;
    }
    // 城镇居民和雾林采露人 455 共用同一套颜色、深度和拾取裁剪。
    if(uTownVeil.x>0.&&((vM>=241599.5&&vM<243199.5)||(vM>=14559.5&&vM<14591.5))){
      float actor=floor((vM+.5)/32.);
      float fade=actor==uTownVeil.x?uTownVeil.y:actor==uTownVeil.z?uTownVeil.w:0.;
      if(fade>0.&&fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))<fade)discard;
    }
    // 颜色、深度与拾取都沿同一条叶脉收拢。逆光和长焦下不能在眼前留下屏幕像素网。
    float turnAside=0.;
    // 深度、颜色和拾取必须使用完全相同的覆盖率，不能点到已经淡出的叶片。
    if(uLeafEye.w>0. && vLeaf>.0){
      vec3 offset=vec3(vW.xy*${MU},vW.z*${MZ})-uLeafEye.xyz;
      vec3 ray=uFP.xyz-uLeafEye.xyz;
      float depth=dot(offset,ray)/max(.01,dot(ray,ray));
      // 先退开贴眼的枝叶，再处理人物轮廓。优先按镜距缩小，不能吞掉脚边和水中的草花。
      // 到镜头平面的距离优先。单用球形距离会在画边先显示叶片，枝条还藏在镜内。
      float rayLength=length(ray);
      float eyeSpan=min(1.168*${MU},.319*rayLength);
      float distanceToEye=max(.763*length(offset-ray),(1.-depth)*rayLength);
      if(distanceToEye<1.39*eyeSpan)
        turnAside=1.-smoothstep(.974*eyeSpan,1.39*eyeSpan,distanceToEye);
      // 仅退开投影到伙伴身上的枝叶。原来的等宽圆柱会把身旁橱窗和路边
      // 花圃一起打成筛网。以眼位为顶点收拢视锥，竖直方向为头和脚留余量。
      if(depth>-.017 && depth<1.117){
        float along=clamp(depth,0.,1.);
        vec3 away=offset-ray*along;
        float span=mix(1.,.121,along);
        float crown=uLeafEye.w*(.533*span+.052);
        float tall=span*min(1.46,uLeafEye.w*.427);
        vec3 up=vec3(0.,0.,1.)-ray*ray.z/max(.01,dot(ray,ray));
        float reach=clamp(dot(away,up)/max(.01,dot(up,up)),-tall,tall);
        float q=length(away-reach*up)/crown;
        if(q<1.382){
          float wave=.059*sin(vW.z*.94+vW.x*2.28)+.048*cos(vW.y*2.53-vW.z*.65);
          turnAside=max(turnAside,1.-smoothstep(.822,1.261,q+wave));
        }
      }
    }
    // 以叶柄为支点收叶。阴影仍采用自然展开时的轮廓，不随视角切换。
    #ifdef CROWN_INK
    vec3 inked=vec3(1.);
    if(vLinen.z< -279.5&&vLinen.z> -303.5){
      // 水边的软枝只在眼睛到竿尖、漂尾之间的一小扇形内合起。用同一深度截两条视线，
      // 夹在截面之间才收拢，水面之后和更远的叶片不动。硬枝、房檐和地面不走这里。
      if(uLineView.w>.001){
        vec3 delta=vec3(vW.xy*${MU},vW.z*${MZ})-uFP.xyz;
        vec3 bob=uLineView.xyz-uFP.xyz,tip=uLineTip-uFP.xyz;
        float span=length(bob),depth=dot(delta,bob)/max(.001,span);
        if(depth>0.&&depth<span+.128){
          vec3 a=bob*min(1.,depth/max(.001,span));
          float z=dot(tip,bob)/max(.001,span);
          vec3 b=z>.01?tip*min(1.,depth/z):a;
          vec3 edge=b-a;
          float s=clamp(dot(delta-a,edge)/max(.001,dot(edge,edge)),0.,1.);
          float w=length(delta-a-s*edge);
          float gap=${MU}*(.254+.156*min(1.,depth/6.));
          turnAside=max(turnAside,uLineView.w*(1.-smoothstep(.54*gap,1.33*gap,w)));
        }
      }
      vec3 folded=vLinen;
      if(turnAside>0.){
        float reach=1.-turnAside;
        if(reach<.021||abs(folded.x)>reach||folded.y>reach)discard;
        folded.xy/=reach;
      }
      inked=crownSample(folded);
    }else
    #endif
    if(turnAside>=.633)discard;
    if(uPortPlane.w>0. && dot(uPortPlane.xy,vW.xy)>uPortPlane.z) discard;
    if(uCut>-1e5 && vD<uCut) discard;
    // 详细视图：只留一个房间（转了角度的房间按它自己的朝向裁），房间外面和上面的都不画
    if(uClipS.x>0.0){ vec2 d=vW.xy-uClip.xy; if(uClipS.w>0.0){ if(length(d)>uClipS.w) discard; } else { vec2 l=vec2(d.x*uClip.z+d.y*uClip.w, -d.x*uClip.w+d.y*uClip.z); if(abs(l.x)>uClipS.x || abs(l.y)>uClipS.y) discard; } if(vW.z>uClipS.z || vW.z<uClipLo) discard; }
  `;
  // 只写地表深度和一像素拾取。与实体共享顶点变形和门洞、室内裁切。
  // 跳过光照和材质，可以避免整张深度图占用精细片元的寄存器。
  const writePick=`
    float id=floor((vM+.5)/32.);
    if(uPick>.5&&id>=${PICK_THROUGH}.)discard;
    o=vec4(mod(id,256.)/255.,floor(id/256.)/255.,0.,1.);
  `;
  // 井下八种叶面用同一张预乘图集。深度、拾取和实色必须以相同纹理偏移、
  // 视距和阈值裁边，否则透明处会挡住背后的岸线和可互动对象。
  const sprigSource=`
  bool hasSprig(float z){
    return (z< -255.5&&z> -259.5)||(z< -187.5&&z> -191.5);
  }
  vec4 cutSprig(float dist){
    bool low=vLinen.z< -255.5;
    float grade=floor(-vLinen.z-(low?251.5:187.5));
    vec2 uv=vec2(vLinen.x*.5+.5,vLinen.y);
    vec4 leaf=texture(uSprig,(vec2(0.,grade)+uv)*vec2(1.,.125),low?-.684:-.314);
    float opacity=low?.457-.239*smoothstep(5.,43.,dist):.366-.244*smoothstep(6.,84.,dist);
    if(leaf.a<opacity)discard;
    return leaf;
  }`;
  const coverShader=underground=>`#version 300 es
  ${underground?'#define SPRIG':'#define CROWN_INK'}
  precision highp float;
  in vec3 vW,vN,vLinen;in float vM,vD,vLeaf;
  uniform vec4 uLeafEye,uTownVeil,uLineView;uniform vec3 uWildVeil,uLineTip;
  uniform vec4 uFP,uPortPlane,uClip,uClipS;
  uniform float uClipLo,uCut,uCoast,uPick;
  out vec4 o;
  #ifdef CROWN_INK
  ${crownRead}
  #endif
  #ifdef SPRIG
  uniform highp sampler2D uSprig;
  ${sprigSource}
  #endif
  void main(){
    ${clipSource}
    int mat=int(mod(vM+.5,32.));
    #ifdef SPRIG
    if((mat==8||mat==20)&&hasSprig(vLinen.z)){
      vec3 eye=uFP.xyz/vec3(2.83,2.83,1.155);
      cutSprig(length((eye-vW)*vec3(1.,1.,.4081272)));
    }
    #endif
    if(mat==5&&uFP.w>.5)discard;
    if(mat==29&&(uPick<.5||(uCoast>.5&&uFP.w>.5&&vN.x>.0)))discard;
    ${writePick}
  }`;
  // 地表的深度通道不声明图集，避免在非纵谷场景占用阴影的第 0 纹理单元。
  const coverSource=coverShader(false);
  let coverProgram,coverPass,valeProgram,valePass,underCover,underPass;
  function warmDepth(index){
    if(!init()||!PP.DEPTH_LIGHT)return;
    // 不指定地层的单幅请求保留一次成图。实际行走按脚下的路启动，极简和日常居家不启动。
    if(!valePass){
      parallel||=gl.getExtension('KHR_parallel_shader_compile');
      const staged=index!=null&&!!parallel;
      const k=staged?0:2;
      valePass={staged,band:-1,next:k,job:enqueue(VS,PP.DEPTH_LIGHT.shader(clipSource,sprigSource,k)),heat:false};
      if(!underCover&&!underPass)underPass=enqueue(VS,coverShader(true));
    }
    const c=valePass;
    if(!c.staged||c.band===2)return;
    // 从星潮窟开始会看见窑场。只在真正靠近下行一侧时生成后续材质。
    if(index===2||index===6||index===7)c.heat=true;
    if(!c.job&&!c.heat&&c.band===1)return;
    const now=performance.now();
    if(c.poll>now)return;
    c.poll=now+43;
    if(c.job){
      if(!gl.getProgramParameter(c.job.program,parallel.COMPLETION_STATUS_KHR))return;
      const finished=collect(c.job);
      retire(valeProgram);valeProgram=finished;
      c.job=null;c.band=c.next;
    }
    if(c.band<(c.heat?2:1)){
      c.next=c.heat?2:1;
      c.job=enqueue(VS,PP.DEPTH_LIGHT.shader(clipSource,sprigSource,c.next));
    }
  }
  function depthReady(index){
    warmDepth(index);
    if(!valePass||lost())return null;
    if(!valePass.staged)return true;
    return !!valeProgram&&linked(underPass);
  }
  function vale(a){
    warmDepth();
    const c=valePass;
    if(!valeProgram){
      valeProgram=collect(c.job);c.job=null;c.band=c.next;
    }
    // 只在玩家实际看见前一层时才渐显材质，离开再回到已经准备好的井道不重复渐显。
    const now=performance.now(),dt=c.last==null||now-c.last>1500?1:Math.min(.1,(now-c.last)*.00114);
    c.last=now;
    c.fade=c.band>0?Math.min(1,(c.fade||0)+dt):0;
    c.hot=c.band>1?Math.min(1,(c.hot||0)+dt):0;
    a.veins=c.fade*c.fade*(3.-2.*c.fade);
    a.burn=c.hot*c.hot*(3.-2.*c.hot);
    return valeProgram;
  }
  function coverage(underground){
    if(underground){
      if(underCover)return underCover;
      warmDepth();
      const job=underPass;underPass=null;
      return underCover=job?collect(job):mk(VS,coverShader(true));
    }
    if(coverProgram)return coverProgram;
    const pass=coverPass;coverPass=null;
    return coverProgram=pass?collect(pass):mk(VS,coverSource);
  }
  // 自然水域的球底和实景地形必须在同一位置得到同一种沙与水色。
  // 两个通道共用世界格点的线性采样。投影在玻璃里旋转时，沙纹仍贴着湖底。
  const waterSource=`
  uniform vec4 uWaterTone,uParticles;
  // 只染沿水中光程积累的散射光，水面的云、碎光、泡沫和迎空反射有自己的亮度。
  vec3 waterDye(vec3 source,float pull,float value){
    if(uWaterTone.g<=0.)return source;
    vec3 target=uWaterTone.rgb*vec3(.91,.967,1.)*value;
    float ratio=clamp((dot(source,vec3(.233,.636,.131))+.019)/(dot(target,vec3(.233,.636,.131))+.019),.638,1.331);
    return mix(source,target*mix(ratio,1.,.21+.317*uWaterTone.a),clamp(pull,0.,.924));
  }
  float suspended(float d){
    return (1.-exp(-min(d,28.)*(.173+.043*uParticles.x)))*uWaterTone.a;
  }
`;
  const lagoonSource=`
  vec3 lagoonSand(vec2 p,float sunny,float light){
    float bank=ns(p*5.17);
    float d=ns(p*13.+.62*bank);
    float fleck=ns(p*49.);
    float glint=ns(p*132.);
    float sand=.276*bank+.364*d+.191*fleck+.169*glint;
    float shelf=smoothstep(.12,.86,bank-.264*d);
    float stripe=.5+.5*cos(dot(p,vec2(27.,94.))+10.*d+4.*bank);
    float rose=smoothstep(.364,.686,sand+.084*stripe-.134*bank);
    vec3 c=mix(vec3(.152,.365,.391),vec3(.596,.732,.648),sand+.073*stripe);
    c+=shelf*vec3(-.047,.003,.014)+vec3(.091,.053,.019)*rose;
    c+=vec3(.115,.093,.073)*(glint-.61)*smoothstep(.527,.773,fleck);
    c=waterDye(c,.142+.597*uWaterTone.a,1.);
    vec3 day=c*(.925+.117*clamp(sunny,0.,1.))+vec3(.046,.061,.086);
    vec3 night=c*vec3(.293,.362,.515)+vec3(.029,.052,.101);
    return mix(night,day,light);
  }`;
  const FS = `#version 300 es
  #ifndef GROUPED
    #define SURFACE_CRAFT 1
    #define SURFACE_GROUND 1
    #define SURFACE_CLIFF 1
    #define SURFACE_WILD 1
  #endif
  precision highp float; precision highp sampler2DShadow; precision highp sampler3D;
  in vec3 vW; in vec3 vN; in vec3 vC; in float vM; in vec3 vS; in float vD,vLeaf;
  uniform vec2 uAxle; uniform vec3 uAnchor;
  uniform vec4 uLeafEye,uTownVeil,uLineView;uniform vec3 uWildVeil,uLineTip;
  in vec3 vLinen;
  #if (defined(SURFACE_WILD) || defined(TERRACE)) && !defined(TRANSPARENT_PASS)
  #define CROWN_INK
  ${crownRead}
  #elif defined(SURFACE_CRAFT) && !defined(TRANSPARENT_PASS)
  uniform highp sampler2DArray uCrownInk;
  #endif
  uniform bool uWetFrame;
  uniform highp sampler2D uThrough, uWaterDepth;
  uniform vec4 uFP2; uniform vec4 uPond; uniform float uDay; uniform vec3 uStone; uniform float uSnow;
  ${waterSource}
  uniform float uSkyMist;
  uniform float uCoast;
  uniform vec3 uOffshore;
  uniform float uPassage;
  ${PP.AIR_COLUMN||''}
  uniform sampler3D uVox; uniform vec3 uVoxO; uniform vec3 uVoxS; uniform float uVoxOn;
  // 体素图只有第 0 级。循环内取光不依赖相邻片元走到同一盏灯。
  float vd(vec3 p){
    vec3 t=(p-uVoxO)/uVoxS;
    if(any(lessThan(t,vec3(0.)))||any(greaterThan(t,vec3(1.))))return 0.;
    return textureLod(uVox,t,0.).r;
  }
  uniform vec3 uVd; uniform sampler2DShadow uSh; uniform vec3 uSun; uniform vec3 uSunCol; uniform vec3 uSkyCol; uniform vec3 uGndCol;
  uniform highp sampler2D uCanopy; uniform bool uWetOutside; uniform vec2 uRoofOrigin;
  uniform vec4 uRLa[40]; uniform vec4 uRLb[40]; uniform vec2 uRLk[40]; uniform bool uSheltered, uGlass; uniform int uNRL; uniform float uLit; uniform float uTime; uniform float uCut; uniform float uPick; uniform float uH; uniform vec4 uPet[4]; uniform vec4 uPetZ[4]; uniform vec3 uRip[4]; uniform vec4 uLake; uniform vec3 uSkyTop; uniform vec3 uSkyBot; uniform float uRain; uniform float uInside; uniform float uShadow; uniform float uPost; uniform float uMode; uniform float uCel; uniform float uOcc; uniform float uGP; uniform vec4 uClip; uniform vec4 uClipS; uniform float uClipLo; uniform vec4 uFP;
  // 每个体块只遍历附近房间和灯，保留门槛、窗外的渐弱光。极端重叠格走完整列表。
  uniform highp usampler3D uCells;
  uniform vec4 uLamp[48];
  uniform int uLampN;
  uniform vec4 uSconce[2];
  uniform bool uWideLight;
  uniform bool uSchool;
  uniform float uWind;
  uniform highp sampler2D uBeyond;
  uniform float uDoorSurface,uFarLand;
  uniform vec4 uPortPlane,uBathy,uShell,uBallHero,uOrigin;
  uniform vec2 uDoorSize;
  uniform sampler2DShadow uShMove;
  uniform bool uReceive;
  uniform vec4 uFeet[12];
  uniform vec2 uFootAxis[12];
  uniform int uFootN;
  out vec4 o;
  vec3 roomLight(vec3 n, vec3 observer, out float indoor, out vec3 glints) {
    glints=vec3(0.);
    indoor=0.;
    vec3 shine=vec3(0.);
    ivec3 p=ivec3(floor((vW+vec3(24.,24.,32.))/vec3(1.5,1.5,4.)));
    if(uNRL+uLampN==0||any(lessThan(p,ivec3(0)))||any(greaterThanEqual(p,ivec3(64,64,32))))return shine;
    p.x*=2;
    uvec4 ids=texelFetch(uCells,p,0);
    bool many=ids.x==255u;
    for(int j=0;j<88;j++){
      if(many && j>=uNRL+uLampN)break;
      if(!many && j==4)ids=texelFetch(uCells,p+ivec3(1,0,0),0);
      int i=many? (j<uNRL?j:40+j-uNRL) : int(ids[j&3])-1;
      if(i<0||(!many&&j>=8))break;
      if(i>=40){
        vec4 lamp=uLamp[i-40];
        vec3 d=(lamp.xyz-vW)*vec3(1.,1.,.408);
        bool wide=uWideLight && lamp.w>0.;
        float radius=lamp.w<0.?4.7:wide?6.65:4.1;
        float len=length(d);
        float fall=1.-smoothstep(.24,radius,len);
        float face=.32+.68*max(dot(n,d/max(len,.001)),0.);
        // 负值依次为水下冷光、月白、桃花。每段低两单位仍表示光强。
        vec3 rgb=lamp.w< -4.?vec3(1.,.435,.504):lamp.w< -2.?vec3(.536,.773,1.):lamp.w<0.?vec3(.18,.95,1.):vec3(1.,.638,.295);
        float flux=lamp.w< -4.?-lamp.w-4.:lamp.w< -2.?-lamp.w-2.:abs(lamp.w);
        // 门灯和路灯只能沿无遮挡的方向照射。靠近灯罩的采样留出余量，
        // 避免把自己的灯框当实墙。手部也从场景灯取得近处反光。
        float wall=0.;
        if(uVoxOn>.5 && len>.92 && fall>.0 && flux>.23){
          vec3 bias=.128*vec3(n.xy,n.z*2.45);
          vec3 origin=vW+bias, dp=lamp.xyz-origin;
          float a=vd(origin+dp*.225),b=vd(origin+dp*.477),c=vd(origin+dp*.711);
          wall=smoothstep(1.14,2.35,len)*smoothstep(.34,.92,max(a,max(b,c)));
        }
        float energy=flux*(1.-.91*wall);
        // 展开的室外灯罩向地面和周围工作台散射，最靠近灯芯仍保留颜色。
        float spread=wide?1.05+.57*uLit:1.;
        float diminish=wide?.119:.425;
        shine+=rgb*(energy*spread*face*fall/(1.+diminish*len*len));
        if(uRain>.01&&n.z>.58&&fall>.04&&d.z>.148&&energy>.075){
          // 积水反出的灯芯被板缝截开。方向取自实际相机和灯的位置，墙背面仍受遮挡。
          vec3 halfDir=normalize(d/max(len,.001)+observer);
          float match=max(0.,dot(n,halfDir));
          float streak=pow(match,83.)+.32*pow(match,21.);
          glints+=rgb*(fall*energy*streak*1.39);
        }
      }else{
        vec4 a=uRLa[i],b=uRLb[i];vec2 d=vW.xy-a.xy;
        vec2 l=abs(vec2(d.x*a.z+d.y*a.w,-d.x*a.w+d.y*a.z))-b.xy;
        float edge=b.x<0.?length(d)+b.x:max(l.x,l.y);
        float level=max(b.z-vW.z,vW.z-b.w);
        // 室外墙皮正落在半墙厚 .25 处。阈值切换会让同一块墙相邻像素一半在室内、
        // 一半在室外。门、窗、圆墙和临界楼板统一按墙内的距离平滑接收反光。
        float inside=(1.-smoothstep(.12,.336,edge))*(1.-smoothstep(.159,.463,level));
        indoor=max(indoor,inside);
        if(uRLk[i].x<.01||level>1.2||edge>1.3)continue;
        vec3 L=vec3(-d,(uRLk[i].y-vW.z)*.408);
        float dist=length(L);
        float face=.39+.61*max(dot(n,L/max(.001,dist)),0.);
        float gate=(1.-smoothstep(-.56,1.26,edge))*(1.-smoothstep(-.08,1.2,level));
        float power=(.5+.78/(1.+dist*dist*.064))*uRLk[i].x*gate;
        // 白天窗洞的返光来自天空与室内墙面。低照度才交给灯芯，避免灰泥和肤色整天发黄。
        vec3 windowGlow=mix(vec3(.963,.971,1.004),uSkyCol*1.481,.341);
        vec3 amber=mix(vec3(1.,.799,.579),vec3(1.,.724,.465),uLit);
        shine+=mix(windowGlow,amber,smoothstep(.058,.798,uLit))*power*face;
      }
    }
    return min(shine,vec3(1.45,1.21,1.1));
  }
  float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
  // 砂、草与波面共用同一张整数格噪声，水相和陆相共用岸边的取样，不再在每层波纹里重算散列。
  uniform highp sampler2D uGrain;
  float ns(vec2 p){
    return textureLod(uGrain,(p+.125)/512.,0.).r;
  }
  #if defined(SURFACE_CLIFF) && !defined(FIRST_VIEW)
  // 苔能从地面爬到树根和垂壁。沿高度在相邻两片噪声间插值，陡面上也保持绒芽的尺度。
  float mossGrain(vec3 p){
    float t=fract(p.z);
    vec2 stepXY=vec2(37.,71.);
    vec2 q=p.xy+floor(p.z)*stepXY;
    return mix(ns(q),ns(q+stepXY),t*t*(3.-2.*t));
  }
  #endif
  #if (defined(SURFACE_GROUND) || defined(TERRACE)) && !defined(TRANSPARENT_PASS)
  uniform highp sampler2D uSward;
  // 贴着坡面的扁叶与短草。风只动立起来的叶尖，地皮不会滑走。
  vec3 turf(vec3 base,vec3 p,vec3 normal,vec3 data) {
    vec2 q=p.xy;
    float lip=smoothstep(.47,.91,abs(normal.z));
    float patch0=ns(q*.318+vec2(1.81,-.92));
    float pocket=ns(vec2(.769*q.x+.442*q.y,.699*q.y-.161*q.x)+patch0*.367);
    float lump=ns(q*2.24+.281*patch0);
    // 道路混在顶点颜色里，但草的边缘不能只有三角形线性插值。
    bool mapped=abs(data.z+223.)<.1;
    float dry=mapped?data.y:0.;
    float worn=mapped ? data.x : .82*smoothstep(-.043,.081,base.r-base.g);
    float key=.56*patch0+.34*pocket+.10*lump;
    vec2 drift=vec2(pocket-.5,lump-.5);
    vec2 uv=mat2(.2031,-.0627,.0627,.2031)*q;
    vec3 blades=texture(uSward,uv+vec2(.032,.021)*drift,-.28).rgb;
    vec3 weave=texture(uSward,mat2(.654,-1.343,1.343,.654)*uv-drift*.023,-.23).rgb;
    vec3 grain=1.737*mix(blades,weave,.169+.547*pocket);
    float height=grain.g-1.;
    float sun=smoothstep(.252,.813,key+.061*height);
    float field=.149*(pocket-.5)+.068*(lump-.5)+.171*(patch0-.5);
    float soil=smoothstep(.174,.866,worn+.236*(lump-.5)+.233*(pocket-.5)-.224*height);
    float grass=lip*(1.-soil);
    vec3 bg=base*mix(vec3(.827,.875,.941),vec3(1.048,1.055,.983),sun);
    // 阴影中留叶背蓝灰，亮部细长的嫩叶提一笔黄绿。秋草与荒地不用夏季色。
    bg*=vec3(1.014,1.,.963)+vec3(field*.732);
    float green=(1.-dry)*smoothstep(-.067,.091,base.g-base.r);
    bg+=green*vec3(.017,.0,-.026);
    bg*=1.+(grain-1.)*vec3(1.044,1.086,1.014);
    bg+=green*vec3(.925,1.,.362)*smoothstep(.171,.369,height)*(.042+.031*sun);
    // 地踏实后，枯茎和细砂留在土面，块状高光退去。
    vec3 grit=base*(.991+.129*(lump-.5)+.093*(pocket-.5));
    if(mapped){
      // 同一张纹理的第四通道存放背阴微沟与朝阳小土块。道路在树荫、雨天、
      // 土色相近的冬末仍有层次，越远越收回碎笔，不能只在路沿打一道模糊光圈。
      float pixel=length(fwidth(q));
      float focus=1.-smoothstep(.029,.138,pixel);
      vec2 soilUV=uv+.037*drift;
      float lumps=texture(uSward,soilUV,-.164).a-.4863;
      float gravel=texture(uSward,mat2(1.21,-1.877,1.877,1.21)*uv+.019*drift,-.212).a-.4863;
      float mark=ns(q*vec2(4.7,6.146)+vec2(1.216*pocket,.959*lump));
      float ink=.783*lumps+.396*gravel+.193*(mark-.499);
      // 用实测草盖和土粒共同决定边沿，中央仍保留磨平的脚印。
      float rim=soil*(1.-smoothstep(.716,1.071,worn));
      grit=mix(grit,vec3(.537,.453,.343)*(.842+.228*patch0),.339*rim);
      float stone=ns(q*vec2(17.19,15.337)+drift);
      float dust=(1.-smoothstep(.017,.089,pixel))*(stone-.5);
      float glow=smoothstep(.122,.31,lumps+.493*gravel)*(.591+.409*mark);
      grit*=1.+.146*dust+height*.124+focus*ink;
      grit+=glow*focus*vec3(.082,.065,.049);
      grit*=1.-uRain*(.032+.139*(1.-mark));
      grass=lip*(1.-smoothstep(.164,.878,worn+.437*(lump-.5)+.266*(pocket-.5)
        +.233*(mark-.5)-.299*height-.297*lumps));
    }
    return mix(grit,bg,grass)*(1.-.096*uRain);
  }
  #endif
  #ifndef TRANSPARENT_PASS
  ${PP.TRACKS?.shader||''}
  ${PP.COAST_STONE||''}
  #else
  uniform vec3 uStratum;
  #endif
  ${lagoonSource}
  // 斜向挤压使霜缝间断分叉。不同深度的气泡随观察角产生微小视差。
  float iceSeed(vec2 p){
    highp uvec2 i=uvec2(ivec2(round(p*1024.)));
    highp uint k=i.x*1597334677u+i.y*3812015801u+2654435769u;
    k^=k>>16u;k*=2246822519u;k^=k>>13u;k*=3266489917u;k^=k>>16u;
    return float(k>>8u)*(1./16777216.);
  }
  // 一张周期连续的石床笔触，泥面是中间值，小石投影与石面用不同的阈值。
  // 以太阳的方向读出凸面，在背流侧只露出石背。低角度和远处退成砾砂色。
  uniform highp sampler2D uGravel;
  vec3 riverShingle(vec3 base,vec2 xy,vec2 flow,float sand,float moss,float fade){
    mat2 rot=mat2(.89,-.454,.454,.89);
    vec2 raw=rot*xy;
    vec2 warp=vec2(ns(raw*.783+17.641),ns(raw*1.014+7.03));
    vec2 uv=raw*.2281+.041*warp;
    vec4 ink=texture(uGravel,uv,-.173);
    vec2 relief=ink.rg*2.-1.;
    vec2 lit=rot*uSun.xy+.146*flow;
    float wet=smoothstep(.121,.762,sand+.241*warp.y+.18*ink.b-.248);
    float veil=wet*fade;
    float cover=smoothstep(.423,.837,ink.a);
    float occlude=1.-smoothstep(.04,.391,ink.a);
    vec3 stone=mix(vec3(.169,.228,.216),vec3(.611,.597,.492),smoothstep(.054,.967,ink.b));
    stone=mix(stone,vec3(.511,.358,.253),smoothstep(.754,.853,ink.b)*(1.-smoothstep(.861,.949,ink.b))*.762);
    stone*=mix(vec3(1.),vec3(.74,.916,.697),moss);
    float plane=dot(relief,lit);
    float rim=smoothstep(.142,.789,plane+.131*ink.b);
    float glint=smoothstep(.853,.996,ink.b);
    stone*=.917+.339*plane+.119*(.524-dot(relief,relief));
    stone+=vec3(.257,.231,.151)*(.556*rim+.747*glint);
    return mix(base*(1.-.313*veil*occlude),stone,min(1.,veil*cover));
  }
  vec2 cracks(vec2 p,float width,float rough){
    vec2 q=p+vec2(rough*.134,.109*ns(p*3.57));
    q+=.017*vec2(ns(p*18.31),ns(p*16.41+17.29));
    vec2 cell=floor(q);
    float a=4.,b=4.;
    for(int i=-1;i<=1;i++){
      for(int j=-1;j<=1;j++){
        vec2 k=cell+vec2(i,j);
        vec2 shift=.104+.792*vec2(iceSeed(k*1.31+3.),iceSeed(k.yx+11.3));
        vec2 dv=q-k-shift;
        float d=dot(dv,dv);
        b=min(b,max(a,d));
        a=min(a,d);
      }
    }
    float seam=sqrt(b)-sqrt(a);
    float aa=clamp(width,.002,.22);
    float cut=1.-smoothstep(.0,.0046+aa,seam);
    float edge=1.-smoothstep(.0,.010+aa,abs(seam-.014));
    return vec2(cut,edge)*(1.-smoothstep(.028,.137,aa));
  }
  float iceLens(vec2 p,float size){
    vec2 k=floor(p);
    float v=iceSeed(k+vec2(.53,.17));
    if(v<.58)return 0.;
    vec2 a=fract(p)-(.245+.51*vec2(iceSeed(k.yx+7.),iceSeed(k+12.)));
    vec2 b=(a-vec2(.147,-.072))*1.83;
    a=dot(a,a)>dot(b,b)?b:a;
    float d=length(a);
    float radius=.042+.081*v*v;
    float band=1.-smoothstep(.0,.024+.52*size,abs(d-radius));
    float soft=1.-smoothstep(.023,radius+size,d);
    return (band*(.45-.26*clamp(a.y/radius,-1.,1.))+.39*soft)*(1.-smoothstep(.031,.19,size));
  }
  // 室外近水只用当前帧已画好的实体和深度。射线沿真实波法线离开水面。
  // 拍到前面的栏杆、被岸遮住、越出视野或没遇到水上实体时，让位给原有的天光反射。
  vec4 reflectedBank(vec3 bounce){
    float plane=abs(vLinen.z+220.)<.01?vW.z:uLake.w;
    float side=uFP.z<plane*${MZ}?-1.:1.;
    if(!uWetFrame||side*bounce.z<.013)return vec4(0.);
    float cp=cos(uFP2.y),sp=sin(uFP2.y);
    vec2 forward=vec2(cos(uFP2.x),sin(uFP2.x));
    float walk=dot(bounce.xy,forward);
    vec3 d=vec3(dot(bounce.xy,vec2(-forward.y,forward.x)),bounce.z*cp-walk*sp,walk*cp+bounce.z*sp);
    if(d.z<.047)return vec4(0.);
    float origin=150./(600.-gl_FragCoord.z*599.75);
    vec2 uv=gl_FragCoord.xy/vec2(textureSize(uThrough,0));
    vec2 path=d.xy*vec2(.5/uFP2.w,.5)*uFP2.z+(.5-uv)*d.z;
    float t=clamp(origin*.071,.584,2.59),previous=.0;
    for(int k=0;k<7;k++){
      vec2 hit=uv+path*(t/(origin+d.z*t));
      vec2 margin=min(hit,1.-hit);
      if(min(margin.x,margin.y)<.003)break;
      float zj=150./(600.-textureLod(uWaterDepth,hit,0.).r*599.75);
      float dz=zj-origin;
      if(dz<=.053)break;
      if(dz<=t*d.z+.095){
        float crossed=clamp(dz/d.z,previous,t);
        hit=uv+path*(crossed/(origin+d.z*crossed));
        float check=150./(600.-textureLod(uWaterDepth,hit,0.).r*599.75);
        float above=uFP.z+check*(sp+(hit.y-.5)*(2.*cp/uFP2.z))-plane*${MZ};
        float confidence=1.-smoothstep(.19,1.142+.105*crossed,abs(check-origin-crossed*d.z));
        confidence*=smoothstep(.024,.292,side*above)*smoothstep(.03,.368,check-origin);
        confidence*=smoothstep(.003,.105,min(margin.x,margin.y))*smoothstep(.047,.292,d.z);
        return vec4(textureLod(uThrough,hit,0.).rgb,confidence);
      }
      previous=t;t*=2.074;
    }
    return vec4(0.);
  }
  // 潮线由同一组陆地三角面导出，俯视、贴水和转头时浪尖仍落在同一处沙上。
  // vN.x 是到外礁的有符号格距。外礁以外的海面与本帧实际天空和远岸叠合。
  ${PP.TIDEWATER?.depthInk||''}
  ${PP.TIDEWATER?.reflectionInk||''}
  uniform vec4 uShelf;
  vec4 seaInk(vec3 ray,vec3 wave,float c,float sw,float e,float crest,vec4 ink,float path){
    bool reef=uCoast<1.5;
    vec2 p=vW.xy;
    float t=uTime,edge=vN.x;
    float chart=max(0.,(.424-vC.r)/.042);
    float crossed=max(0.,dot(p-uLake.xy,ray.xy)/max(.1,length(p-uLake.xy)));
    float shoal=edge+crossed*min(path*.394,17.);
    float towards=smoothstep(-5.9,-.66,shoal)*(.78-.34*smoothstep(.39,.83,c))*smoothstep(.31,3.79,path);
    float beyond=mix(towards,1.,smoothstep(-1.74,-.046,edge));
    float sea=smoothstep(-5.65,5.2,edge),far=smoothstep(1.25,22.7,edge);
    float water=1.-exp(-.102*min(path,43.));
    float distanceV=length(p-uFP.xy/${MU});
    float cut=1.-smoothstep(.092,.64,length(fwidth(p)));
    // 贝砂偏暖，珊瑚礁的清水偏蓝。长水道降低透射，鱼、浅礁和投在水底的光仍能穿透。
    // 礁坪保留和海底相同的世界坐标，浅沙与深水以零碎的坡缘交接。远处先退去细纹。
    float shelfNoise=ns(p*vec2(.231,.286)+.63*ns(p*.781));
    float shoalEdge=(shelfNoise-.5)*.91+(ns(p*1.249)-.5)*.241*cut;
    float sand=(1.-smoothstep(1.83,4.38,chart+shoalEdge))*(1.-sea);
    float deep=smoothstep(.22,6.6,chart+shoalEdge);
    float heat=clamp((uSkyBot.r-uSkyBot.b)*1.85,0.,1.);
    float haze=clamp(.54*uRain+uSkyMist*14.,0.,.83);
    // 外礁深沟透钴蓝，背风潮滩留一点贝壳砂的暖色。临近地平线让海雾接过远水的明度。
    vec3 saline=mix(reef?vec3(.397,.693,.683):vec3(.47,.672,.615),
                    reef?vec3(.178,.459,.548):vec3(.217,.483,.497),deep);
    vec3 blue=mix(reef?vec3(.231,.511,.594):vec3(.291,.529,.566),
                  reef?vec3(.171,.415,.557):vec3(.218,.436,.531),.62*sw+.38*e);
    blue=mix(blue,vec3(.224,.416,.53),smoothstep(3.,23.,edge));
    if(uCoast>2.5){
      // 港内水流在两道桥后转缓，灰绿的沙底透着溪水，港外逐渐衔接天际。
      saline=mix(vec3(.365,.563,.513),vec3(.177,.371,.403),deep);
      blue=mix(vec3(.178,.421,.5),vec3(.23,.382,.507),sw);
    }
    vec3 tint=mix(saline,blue,sea);
    float shell=smoothstep(.26,.73,shelfNoise);
    tint+=sand*mix(vec3(-.035,-.058,-.043),reef?vec3(.068,.045,.011):vec3(.079,.057,.018),shell);
    tint=mix(tint,vec3(.133,.337,.422),.46*heat);
    tint=mix(tint,vec3(.203,.394,.472),haze);
    tint=mix(vec3(.012,.094,.164)+vec3(.016,.05,.071)*(1.-deep),tint,uDay);
    tint=waterDye(tint,.146+.754*uWaterTone.a,.217+.783*uDay);
    tint*=.946+.094*sw+.063*crest;
    float veil=smoothstep(.018,.39,chart);
    float muddy=suspended(path);
    float seen=.242*water+.071*deep+.046;
    seen+=(1.-seen)*muddy*.94;
    vec3 through=ink.rgb*mix(vec3(1.),reef?vec3(.846,.966,1.018):vec3(.899,.969,.983),veil);
    vec3 base=mix(through,tint,seen*veil);
    base=mix(base,tint,beyond);
    vec3 bounce=reflect(ray,wave),light=normalize(uSun);
    float look=clamp(.18+.826*bounce.z,0.,1.);
    vec3 sky=mix(uSkyBot,uSkyTop,look);
    float silver=mix(.881,.99,sw);
    float fres=.031+.626*pow(1.-c,4.36);
    float sheen=fres*mix(.49,1.,veil)*(1.-.44*sea);
    vec3 reflection=sky*silver;
    #ifdef OFFSHORE_REFLECTION
    // 先让礁盘上方也映出当前天空、山岬和列车。在浅滩透过倒影仍看得到
    // 海草和鱼。波面变缓的位置用同一份深度重投影，云影不会在岸边突然断开。
    vec3 mirrorSea=sky;
    float reflectedSky=0.;
    if(uCoast<2.5&&uOffshore.z>.001&&uOffshore.z<.99&&ray.z<0.&&uOceanLens.z>.001){
      // 风沿等深线扫过，大起伏和近处短波分开。远看时微浪退成天色，
      // 免得高处俯看礁盘，倒影被两组交叉波切成整齐的暗格。
      float aloft=smoothstep(.28,.83,-ray.z)*smoothstep(13.,46.,distanceV+abs(uLake.w-uFP.z/${MZ})*.37);
      float lip=smoothstep(-4.94,1.04,edge);
      vec2 wind=vec2(ns(p*vec2(.379,.224)+vec2(-.06,.11)*t+e*.218),
        ns(p*vec2(.195,.56)+vec2(.13,-.045)*t-.367*sw))-.5;
      vec2 chop=mix(wave.xy,(vec2(e,sw)-.5)*.081,.294+.46*aloft)+wind*.061;
      vec3 n=normalize(vec3(chop*mix(.442,.125,lip)*(1.-.52*aloft),1.));
      float range=distanceV/max(.001,length(ray.xy));
      mirrorSea=tideReflection(ray,reflect(ray,n),range,sky);
      reflectedSky=.86+.14*smoothstep(-2.79,.46,edge);
      reflection=mix(reflection,mirrorSea,reflectedSky);
      float show=smoothstep(.115,2.54,path)*(.124+.094*(1.-c));
      sheen+=show*(1.-sheen);
    }
    #endif
    if(uCoast>2.5){
      // 石岸边能看见桥拱、船舷和窗灯在水面折断。远处逐渐回到雾中的天际。
      float inner=1.-smoothstep(-.376,5.92,edge);
      float inkDepth=smoothstep(.144,2.91,path)*inner;
      base=mix(base,base*vec3(1.121,.9,.971)+vec3(.029,.007,.017)*uDay,.917*inkDepth);
      sheen=max(sheen,(.104+.29*pow(1.-c,2.74))*inkDepth);
      if(inner>.017){
        vec4 bank=reflectedBank(bounce);
        float caught=inner*bank.a;
        reflection=mix(reflection,bank.rgb,caught*.861);
        sheen+=caught*(.183+.136*(1.-uDay))*(1.-sheen);
      }
    }
    float beam=max(0.,dot(bounce,light));
    float lightDisk=pow(beam,123.);
    float glitter=(.57*lightDisk+.127*pow(beam,11.))*(.372+.867*crest);
    vec3 sun=uSunCol*glitter*(1.-.83*haze)*(.48+.52*uDay);
    // 两道潮水交替推进，涌线按深度与风向分叉。浪花在回卷中散开，没有白色描边。
    float aa=.36*fwidth(chart);
    float gust=dot(p,vec2(.54,.24))+1.61*sw;
    float lift=.5+.5*cos(gust+t*1.296+.61*e);
    float bar=.053+.147*lift+.057*(sw-.48);
    float froth=ns(p*vec2(6.45,4.23)+vec2(.066*t,-.112*t)+.381*crest);
    float lip=abs(chart-bar+.047*(e-.5)+.029*(froth-.5));
    float comb=1.-smoothstep(.004,.019+aa+.016*sw,lip);
    float wash=1.-smoothstep(.004,.24+.12*lift,lip);
    float lace=comb*(.34+.43*lift)*smoothstep(.17,.81,.657*froth+.343*sw);
    float foamlet=ns(p*14.79+vec2(.19*t,-.21*t));
    lace+=wash*smoothstep(.535,.835,froth*.56+e*.44)*smoothstep(.31,.652,foamlet)*.584;
    float eddy=1.-smoothstep(.039,.62,path);
    lace+=.26*eddy*veil*smoothstep(.33,.88,crest);
    // 迎风坡上的破浪先于浪尖起沫，多个窄浪头沿礁架外侧错开。
    float burst=ns(p*.327+vec2(.037*t+.429*sw,-.069*t-.287*e));
    float run=dot(p,vec2(.821,1.519))+t*1.32+sw*1.168+e*.817+burst*2.718+crest*.376;
    float line=abs(cos(run));
    float tip=(1.-smoothstep(.041,.374+.116*sw,line))*smoothstep(.368,.737,burst);
    float crestMask=tip*smoothstep(.382,.681,.381*crest+.384*froth+.235*foamlet)*(.386+.227*foamlet);
    float outside=smoothstep(-1.87,.61,edge)*(1.-smoothstep(3.38,10.14,edge));
    lace=(lace*(1.-sea)+outside*crestMask)*(uCoast>2.5?.508:1.);
    float foam=clamp(lace*(.53+.47*cut),0.,.92);
    vec3 white=mix(vec3(.154,.249,.329),vec3(.929,.949,.885),uDay);
    white=mix(white,uSkyBot,.137+.265*heat);
    vec3 col=mix(base,reflection,sheen)+sun;
    float glints=smoothstep(.747,.93,crest)*(.018+.035*uDay);
    col+=vec3(.723,.829,.816)*glints;
    col=mix(col,white,foam);
    float fog=(1.-exp(-max(0.,distanceV-6.)*(uSkyMist+.009*uRain)))*.659;
    col=mix(col,mix(uSkyBot,uSkyTop,.39),fog);
    float alpha=1.;
    if(!uWetFrame){
      // 低配、像素和门内视图：保留相同潮线，直接同已绘场景作透明混合。
      float trans=mix(.22*veil+.091*deep+.35*water,1.,beyond);
      trans+=(1.-trans)*muddy*.94*veil;
      float clear=(1.-trans)*(1.-sheen)*(1.-foam)*(1.-fog);
      alpha=1.-clear;
      vec3 premul=mix(tint*trans,reflection,sheen)+sun;
      premul=mix(premul,white,foam);
      col=mix(premul,mix(uSkyBot,uSkyTop,.39),fog)/max(.03,alpha);
    }
    // 潮沟和浅滩借一点海雾的颜色。背光蓝绿仍得看得出下方的鱼，不做整屏染色。
    if(uCoast<2.5){
      float vivid=smoothstep(.237,.643,max(col.g,col.b)-col.r);
      col=mix(col,mix(vec3(dot(col,vec3(.232,.638,.13))),uSkyBot,.31),.19*vivid*uDay);
    }
    #ifdef OFFSHORE_INK
    // 以格为单位横越浅礁的最后一道坡，而不是用屏幕半径染一条圆边。
    // 边界外的延伸网格被压到 0.174 倍，取样距离也要换到同样的真实尺度。
    if(uOffshore.z>.001&&uOffshore.z<.99&&ray.z<=.0){
      float r=edge<0.?edge:edge*uOffshore.z;
      float down=clamp(-ray.z,0.,1.),skyward=mix(down,c,.29);
      float strip=clamp((sw-.5)*.449+(e-.5)*.277+.653*down+.207,0.,1.);
      vec3 column=waterColumn(uSkyBot,uSkyTop,uShelf.x,uShelf.y,uShelf.z,strip);
      column=openCurrent(column,p+uSeaOrigin,uShelf.x);
      vec3 air=mix(uSkyBot,uSkyTop,smoothstep(-.11,.79,skyward));
      #ifdef OFFSHORE_REFLECTION
      air=mix(air,mirrorSea,reflectedSky);
      #endif
      float glass=seaFresnel(skyward)+.034;
      vec3 openSea=mix(column,air,glass);
      float distance3=length(vec3(p-uFP.xy/${MU},(uLake.w-uFP.z/${MZ})*${MZ}/${MU}));
      float mist=1.-exp(-distance3*(.0017+.00311*uShelf.z+uShelf.w*.00428));
      openSea=mix(openSea+sun*.716,mix(uSkyBot,uSkyTop,.172),mist*(.591+.293*uShelf.z));
      float depthFade=smoothstep(.37,2.91,chart);
      float along=r+(.21*e+.57*sw-.39)*clamp(-r*.62,0.,1.);
      // 斜阳下，外海有云霞的倒影。坡脚也先接住这一层漫射天光，
      // 不应在岸边另起一张暗蓝的水盘。坡内仍能从纹理中辨清水底的珊瑚。
      float rose=clamp(uShelf.y*.881+1.925*max(0.,uSkyBot.r-uSkyBot.b),0.,1.);
      float shelf=smoothstep(-2.46-depthFade*(2.871+rose*3.126),.63,along);
      float reflected=depthFade*(.104+.282*rose)*smoothstep(-9.77,-3.41,along);
      col=mix(col,air,reflected);
      float soak=mix(.854+.087*rose,1.,smoothstep(-.28,1.24,r));
      col=mix(col,mix(openSea,white,foam*.59),shelf*soak);
      // 进入外海后，很快交给海面自身的实时倒影。展宽过的裙边不参与潜水。
      far=smoothstep(.273,2.26,r);
    }
    #endif
    float peak=max(col.r,max(col.g,col.b));
    if(peak>.837)col*=(.837+.145*(1.-exp(-6.9*(peak-.837))))/peak;
    return vec4(col,alpha*(1.-far));
  }
  // 与相机共用透视比例，波法线与岸边的观察角一起决定看见的水上范围。
  // 折射只读取当前帧未画水的颜色与深度，避免把前面的鱼、石头或岸边的手扭进水里。
  vec4 liquid(){
    vec3 ray=normalize(vec3(vW.xy*${MU},vW.z*${MZ})-uFP.xyz);
    bool below=uFP.z/${MZ}<uLake.w;
    float t=uTime,q=uPond.z>uPond.x?.65:uCoast>2.5?.729:uCoast<-.5?(uCoast< -1.5?.857:.537):1.;
    float drop=uCoast>.5?max(0.,uLake.w-vW.z):0.;
    vec2 P=vW.xy;
    if(drop>0.)P+=normalize(P-uLake.xy)*(drop*3.719);
    float sw=ns(P*.77+vec2(.11,-.125)*t),e=ns(P*1.9-sw+vec2(.25,.113)*t);
    vec2 ripple=.5*cos(dot(P,vec2(2.34,1.57))+t*.98+2.43*sw)*vec2(.89,.57)
      +.39*cos(dot(P,vec2(-1.34,3.214))-t*1.31+1.37*e)*vec2(-.39,.91)
      +.33*(e-.5)*vec2(1.,-.8);
    for(int i=0;i<4;i++){
      float age=t-uRip[i].z;
      if(age<0.||age>4.)continue;
      vec2 offset=P-uRip[i].xy;float d=length(offset);
      ripple+=offset/max(d,.01)*sin(d*7.5-age*9.)*exp(-.64*d-.74*age)*smoothstep(.0,.37,age*2.79-d+.48)*1.89;
    }
    if(uCoast>.5){
      float mini=ns(P*vec2(4.57,3.06)+vec2(-.31*t,.22*t))-.5;
      float swell=cos(dot(P,vec2(.74,1.08))+t*.783+1.88*sw);
      ripple=ripple*.777+vec2(.347,.646)*(.31*swell+.372*mini)+vec2(mini,-mini)*(.327+.229*uWind);
    }
    vec3 wave=normalize(vec3(ripple*.137*q,1.));
    float c=clamp(abs(dot(ray,wave)),0.,1.);
    float thickness=1.155*max(0.,(.424-vC.r)/.042)/max(.19,c);
    vec4 ink=vec4(0.);
    vec2 cameraR=vec2(-sin(uFP2.x),cos(uFP2.x));
    vec2 turn=vec2(dot(cameraR,ripple),dot(vec2(cameraR.y,-cameraR.x),ripple));
    if(uWetFrame){
      vec2 screen=vec2(textureSize(uThrough,0)),uv=gl_FragCoord.xy/screen;
      float across=texture(uWaterDepth,uv).r,nearZ=150./(600.-gl_FragCoord.z*599.75);
      thickness=max(0.,150./(600.-across*599.75)-nearZ);
      vec2 delta=turn*vec2(screen.y/screen.x,1.)*q*(below?.034:.019)*smoothstep(.2,4.7,thickness);
      vec2 refr=uv+delta;
      if(texture(uWaterDepth,refr).r<=gl_FragCoord.z+.00003)refr=uv;
      ink=texture(uThrough,refr);
    }
    float crest=ns(P*vec2(3.6,1.72)+ripple*.52-vec2(.17*t,.29*t));
    vec3 light=normalize(uSun);
    if(below){
      float windowK=smoothstep(.584,.741,c);
      vec3 sky=mix(uSkyBot,uSkyTop,c*.93);
      vec3 blue=mix(sky,ink.rgb,ink.a)*vec3(.76,1.,1.);
      float bead=.006+.014*crest;
      float thread=(1.-smoothstep(bead,bead+.041,abs(e-sw)))*(.372+.58*crest);
      float rim=(1.-smoothstep(.007,.081,abs(.676-c)))*(.26+crest);
      vec3 underside=mix(vec3(.014,.124,.204),vec3(.119,.646,.719),uDay*.42+.38*sw*sw);
      underside*=.811+.25*e+.22*crest;
      underside+=vec3(.087,.31,.29)*thread*(.53+.47*c)*(.23+.77*uDay);
      if(uCoast<.5){
        // 水面背光。湖心反射芦荻和泥滩，溪心的浅色石英与天光偏蓝。
        // 顺风短波只在少数相交的波头闪动，掠过水底时别在头顶画出一排完整亮圈。
        bool brook=uCoast< -1.5;
        float broken=ns(P*vec2(4.72,1.78)+ripple*.84+vec2(-.231,.117)*t);
        float stripe=.31*sw+.29*crest+.26*e+.14*broken;
        float silk=(1.-smoothstep(.004,.057,abs(e-.38*sw-.62*broken)))*
          smoothstep(.326,.85,.68*crest+.32*broken)*(1.-smoothstep(.047,.284,length(fwidth(P))));
        vec3 deep=brook?vec3(.078,.217,.269):vec3(.091,.226,.234);
        vec3 skyglow=brook?vec3(.282,.534,.539):vec3(.311,.499,.446);
        underside=mix(deep,skyglow,smoothstep(.174,.874,stripe));
        underside+=vec3(.245,.275,.23)*silk*(brook?.265:.185)*smoothstep(.214,.793,broken);
        underside*=.382+.618*uDay;
        rim*=.225+.246*broken;
      }
      if(uCoast>.5){
        // 水下仰望时，水面的折射窗随视角消失，水色向深处过渡。
        float shelf=smoothstep(-.91,.0,vN.x);
        windowK*=1.-shelf;
        rim*=1.-shelf;
        float detail=1.-smoothstep(.043,.347,length(fwidth(P)));
        float grain=ns(P*vec2(5.17,3.23)+ripple+vec2(-.184,.23)*t);
        // 斜看水面，细浪沿视线收窄。纹理以波峰和波谷为主，少量碎银只落在摇曳亮部。
        float surf=smoothstep(.061,.922,.357*sw+.299*e+.236*crest+.108*grain);
        float rise=abs(e-.477*sw-.523*crest-.291*(grain-.5));
        float lace=1.-smoothstep(.003,.032,rise);
        float broken=smoothstep(.184,.866,grain*.57+crest*.43);
        float cusp=smoothstep(.591,.909,crest)*smoothstep(.32,.859,grain);
        underside=mix(vec3(.057,.202,.296),vec3(.252,.535,.581),surf);
        underside+=vec3(.256,.362,.317)*detail*(.391*lace*broken+.089*thread+.118*grain+.239*cusp);
        underside+=vec3(.122,.165,.156)*cusp*detail*max(.0,dot(ray.xy,light.xy));
        underside=mix(underside,vec3(.025,.219,.327),smoothstep(0.,2.3,drop));
        underside*=.354+.646*uDay;
      }
      // 折射窗外可反射到本帧真实的河床。支流的光带沿表层流向展平，静湖更暗。
      if(uCoast<.5){
        float detail=1.-smoothstep(.089,.362,length(fwidth(P)));
        vec2 lateral=vec2(P.x*.87-.48*P.y,P.x*.48+P.y*.87);
        float wake=ns(lateral*vec2(1.37,8.21)+.66*ripple+vec2(-.37,.419)*t);
        float shortWave=ns(lateral*vec2(2.39,13.42)+vec2(.12*t,.84*t)+ripple*.783);
        vec4 bank=reflectedBank(reflect(ray,wave));
        float underShelf=1.-smoothstep(.38,.825,c);
        float thin=(1.-smoothstep(.009,.042,abs(wake-.621*shortWave-.379*sw)))*smoothstep(.537,.864,crest);
        float bright=smoothstep(.529,.824,.273*sw+.324*wake+.403*shortWave);
        float rippleK=detail*(.185+.71*underShelf);
        underside=mix(underside,bank.rgb*vec3(.918,.979,.937),bank.a*underShelf*.87);
        underside*=1.+rippleK*(.219*(shortWave-.52)+.507*(wake-.47));
        underside+=vec3(.348,.422,.364)*(.429*bright+thin*.411)*rippleK*(.136+.86*uDay);
        rim*=.145+.286*shortWave;
      }
      float drift=suspended(length(vW-vec3(uFP.xy/${MU},uFP.z/${MZ})));
      underside=waterDye(underside,.19+.69*uWaterTone.a,.263+.737*uDay);
      windowK*=1.-drift*.821;
      vec3 col=mix(underside,blue,.84*windowK);
      col+=vec3(.38,.77,.73)*rim*(.092+.25*uDay);
      float glint=max(dot(refract(ray,-wave,1.333),light),0.);
      col+=vec3(1.,.93,.74)*pow(glint,31.)*uDay*.53*(1.-.734*drift);
      float shine=max(col.r,max(col.g,col.b));
      if(shine>.846)col*=(.846+.139*(1.-exp(-7.19*(shine-.846))))/shine;
      return vec4(col,uWetFrame?1.:1.-.68*windowK);
    }
    if(uCoast>.5)return seaInk(ray,wave,c,sw,e,crest,ink,thickness);
    vec3 bounce=reflect(ray,wave);
    vec3 sky=mix(uSkyBot,uSkyTop,clamp(.22+.91*bounce.z,0.,1.));
    vec3 reflected=sky*(.86+.19*crest)+uSunCol*(.85*pow(max(dot(bounce,light),0.),89.)+.14*pow(max(dot(bounce,light),0.),6.))*(1.-uLit);
    float path=1.-exp(-.047*min(thickness,32.));
    vec3 tint=mix(vC*.45, vC*.91+vec3(.034,.124,.141),uDay);
    tint=waterDye(tint,.328+.532*uWaterTone.a,.261+.739*uDay);
    float turb=suspended(thickness);
    float absorb=.112+.49*path;
    absorb+=(1.-absorb)*turb*.88;
    vec3 pool=mix(ink.rgb*vec3(.914,1.01,1.044),tint,absorb);
    float fres=.073+.824*pow(1.-c,3.2);
    if(uCoast<-.5){
      // 树荫下的静湖偏苔青；溪湾浅处的暖卵石、急流中的银沫留出不同亮度。
      bool brook=uCoast< -1.5;
      vec3 bed=brook?vec3(.281,.482,.507):vec3(.299,.471,.426);
      bed=mix(bed,vec3(.256,.386,.455),min(1.,uRain*.56));
      bed*=mix(vec3(.286,.337,.467),vec3(1.01,1.,1.01),uDay);
      bed=waterDye(bed,.355+.618*uWaterTone.a,.26+.74*uDay);
      absorb=(brook?.073:.116)+path*(brook?.471:.551);
      absorb+=(1.-absorb)*turb*.88;
      pool=mix(ink.rgb*vec3(.976,.998,1.018),bed,absorb);
      float stepLight=pow(max(dot(bounce,light),0.),97.);
      reflected=sky*(.813+.136*crest)+uSunCol*stepLight*(.57-.29*uRain)*(1.-uLit);
      fres=.058+(brook?.76:.842)*pow(1.-c,3.39);
    }
    if(uWetFrame){
      vec4 bank=reflectedBank(bounce);
      bool inner=uPond.z>uPond.x;
      reflected=mix(reflected,bank.rgb,bank.a*(inner?.739:.938));
      float margin=inner?.132:.24+.134*(1.-c);
      fres+=bank.a*(margin+.074*(1.-uDay))*(1.-fres);
    }
    vec3 col=mix(pool,reflected,fres);
    float lace=(1.-smoothstep(.41,1.78,thickness))*smoothstep(.41,.73,e+.23*crest);
    if(uCoast<-.5)lace*=uCoast< -1.5?.683:.363;
    if(abs(uCoast)<.5&&uPond.z<=uPond.x)lace*=.336;
    if(uPond.z>uPond.x){
      float foam=ns(P*vec2(5.72,6.04)+turn*.42+t*.047);
      lace*=.15+.26*smoothstep(.394,.758,foam);
      // 水舌入水时先翻白，再卷出两列不完整的碎沫，避开睡莲和主游路。
      vec2 hit=(vW.xy-vec2(28.49,3.711))*vec2(1.61,1.057);
      if(dot(hit,hit)<2.89){
        float scatter=ns(hit*14.891+t*vec2(.72,.35));
        float curl=ns(hit*5.88+vec2(1.16*t,.35*t));
        float dist=length(hit)+.174*curl+.083*scatter;
        float aerate=(1.-smoothstep(.192,.848,dist));
        float wave=dist*2.181-t*.815;
        float sheen=1.-smoothstep(.005,.162,abs(fract(wave)-.458));
        float surge=1.-smoothstep(.424,1.474,dist);
        float beat=smoothstep(.442,.772,.57*scatter+.38*curl+.307*aerate);
        col=mix(col,vec3(.548,.784,.766)*(.373+.629*uDay),aerate*.818);
        float foamK=.567*aerate+.489*beat*surge+sheen*surge*(.191+.663*beat);
        col=mix(col,vec3(.817,.946,.917)*(.197+.804*uDay),min(.89,foamK)*(.721+.253*scatter));
      }

    }
    // 从泥岸到流水只隔一层薄湿膜。静处不画沿岸白边，活水的碎沫留在过流的小脊上。
    float shoreFilm=smoothstep(.012,.363,thickness);
    lace*=shoreFilm*(.27+.73*smoothstep(.272,.714,.46*crest+.54*sw));
    col+=vec3(.404,.472,.439)*lace*(.097+.49*uDay);
    // 平静处沿风向裂开的细窄波脊，在低角度掠过时才会攒成银色。
    float reeds=ns(P*vec2(1.633,7.63)+ripple*.433+vec2(.074*t,.227*t));
    float stipple=smoothstep(.5,.835,.45*reeds+.55*crest);
    float hair=abs(e-.617*sw-.383*reeds);
    float edge=smoothstep(.451,.783,sw)*(1.-smoothstep(.005,.038,hair))*(1.-smoothstep(.046,.218,length(fwidth(P))));
    col+=vec3(.277,.321,.313)*stipple*(edge*.459+.113)*(.175+.825*uDay);
    if(uWetFrame&&ink.a>.997){
      float wet=smoothstep(.005,.193,thickness);
      col=mix(ink.rgb*vec3(.972,.989,.982),col,wet);
    }
    float shine=max(col.r,max(col.g,col.b));
    if(shine>.84)col*=(.84+.144*(1.-exp(-6.94*(shine-.84))))/shine;
    // 折射取的是已预乘的池底色。底层为空时只合成反光、吸收与泡沫，
    // 交给 SRC_ALPHA 前还原颜色。实体池底和天空的合成保持原样。
    if(ink.a<1.){
      float coverage=1.-(1.-ink.a)*(1.-absorb)*(1.-fres);
      coverage=max(coverage,max(col.r,max(col.g,col.b)));
      return vec4(col/coverage,coverage);
    }
    return vec4(col,1.);
  }
  // 曲面打开时，从同一只镜头观察每个片元。仍用整幅画面共用的平行视线
  // 判断正反面，会在缓坡上把朝前的沙地突然翻暗，玻璃倒影也会跟着跳。
  vec3 viewFromSurface(){
    vec3 eye=uFP.xyz-vec3(vW.xy*${MU},vW.z*${MZ});
    if(uFP.w>.5||uOrigin.w>=1.)return normalize(eye);
    if(uOrigin.w>0.)return normalize(mix(normalize(uVd),normalize(eye),uOrigin.w));
    return normalize(uVd);
  }
  // 萤石泉和林间泉高差三十多格，水线、倒影与池底地形只使用各自的真实标高。
  #ifndef OPAQUE_PASS
  vec4 hollowWater(){
    vec2 q=vLinen.xy;
    vec3 view=viewFromSurface();
    float t=uTime;
    float a=atan(q.y,q.x+.000001);
    float bank=1.776+.178*sin(3.*a+.9)+.083*sin(8.*a-.17)-length(q);
    float deep=smoothstep(-.025,.936,bank);
    float aa=clamp(length(fwidth(q)),.002,.21);
    float detail=1.-smoothstep(.017,.082,aa);
    float rise=ns(q*vec2(1.781,2.14)+vec2(.152*t,-.072*t));
    float pulse=ns(q*vec2(3.016,2.367)+vec2(.161*rise,.143*t));
    vec2 slope=vec2(rise-.5,pulse-.5)*.126;
    vec2 spring=q-vec2(.534,-.818);
    float r=length(spring);
    // 水从岩隙缓慢向外涌，迎着支流处只有断续的浅弧。
    float shift=23.6*r-3.24*t+rise*4.19+pulse*2.966;
    float eddy=(1.-smoothstep(.084,.713,r))*smoothstep(.263,.848,pulse+.296*rise)*detail;
    slope+=spring/max(.049,r)*cos(shift)*.079*eddy;
    vec3 normal=normalize(vec3(slope,1.));
    vec3 bounce=reflect(-view,normal);
    float rim=pow(1.-clamp(abs(dot(view,normal)),0.,1.),3.);
    float day=.267+.733*uDay;
    vec3 reflection=mix(vec3(.162,.252,.221),vec3(.784,.849,.796),smoothstep(.389,.874,bounce.z+.22*rise))*day;
    float haze=.342+.244*deep+.126*rim;
    vec3 color=mix(vec3(.303,.592,.533),vec3(.124,.447,.438),deep)*day;
    float film=.151+.489*rim;
    if(uWetFrame){
      vec2 dims=vec2(textureSize(uThrough,0)),uv=gl_FragCoord.xy/dims;
      float front=150./(600.-gl_FragCoord.z*599.75);
      float bed=150./(600.-textureLod(uWaterDepth,uv,0.).r*599.75);
      float path=clamp(bed-front,0.,3.5);
      vec2 side=vec2(-sin(uFP2.x),cos(uFP2.x));
      vec2 dir=vec2(dot(side,slope),dot(vec2(side.y,-side.x),slope));
      vec2 look=uv+dir*vec2(dims.y/dims.x,1.)*.108*smoothstep(.012,1.22,path);
      if(textureLod(uWaterDepth,look,0.).r<=gl_FragCoord.z+.00003)look=uv;
      vec3 stone=textureLod(uThrough,look,0.).rgb;
      stone*=mix(vec3(1.),vec3(.639,.971,.986),smoothstep(.032,1.298,path));
      vec2 warp=vec2(.779*q.x-.626*q.y,.626*q.x+.779*q.y)+slope*.838;
      float line=ns(warp*5.114+.306*rise)+.375*ns(warp*9.13-pulse*.216);
      float streak=1.-smoothstep(.011,.074,abs(line-.692));
      stone+=vec3(.127,.169,.131)*(streak-.12)*detail*day*deep;
      color=mix(stone,color,clamp(.156+.373*smoothstep(.011,1.77,path)+.146*deep,.0,.691));
      vec4 rock=reflectedBank(bounce);
      reflection=mix(reflection,rock.rgb,rock.a);
      film=.117+.53*rim;
      haze=1.;
    }
    float silver=smoothstep(.88,.998,sin(shift))*eddy;
    float edge=(1.-smoothstep(.007,.034+aa,abs(bank+.028*(rise-.56))))*smoothstep(.22,.72,pulse);
    color=mix(color,reflection,film);
    color+=vec3(.704,.897,.783)*(.253*silver+.274*edge)*day*detail;
    return vec4(color,haze);
  }
  #endif
  void main(){
    ${clipSource}
    // 与远岛片元使用同一组屏幕采样。交接时每个采样只属于近、远两套几何之一。
    if(uFarLand>.001){
      float d=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
      if(d<uFarLand)discard;
    }
    // 球内的剖切只改变可见性。留出贴水的浮叶，剥掉其余岸上结构和水面，
    // 不用普通视角渲染后再遮盖，潜水伙伴和鱼类仍在同一个深度空间。
    if(uBathy.w>.5&&uBathy.w<2.5){
      vec2 d=vW.xy-uShell.xy;
      float lip=uBathy.z+(uShell.w==6.?.58:uShell.w==10.?.132*(1.-smoothstep(.0,.717,uOrigin.w)):0.);
      if(uShell.w==10.&&vLinen.z>.94+uOrigin.w*.41)discard;
      if(dot(d,d)>uShell.z*uShell.z||(uShell.w!=5.&&uBallHero.w==0.&&vW.z>lip)||vW.z<uBathy.x-5.2||
         (int(mod(vM+.5,32.))==29&&uShell.w!=8.))discard;
      #ifndef OPAQUE_PASS
      if(uShell.w==8.){
        // 同一片真实水网托起贴水的睡莲，在根须穿水处只留一层薄薄的水光。
        if(uGP<.5||uPick>.5||uMode>.5)discard;
        float grain=ns(vW.xy*.514+vec2(.11,.073)*uTime);
        float crest=smoothstep(.64,.91,ns(vW.xy*vec2(1.481,2.326)+grain*.76-uTime*.138));
        float edge=smoothstep(.02,.189,vC.r-.271);
        vec3 glint=mix(vec3(.173,.422,.452),vec3(.584,.826,.753),.62*edge+.38*grain);
        glint+=vec3(.34,.382,.264)*crest;
        float film=.092+.198*edge+.156*crest;
        o=vec4(glint*(.247+.753*uDay),film*(1.-smoothstep(.0,.414,uOrigin.w)));return;
      }
      #endif
    }
    // 遮挡层：只留下“挡在宠物前面、比它脚高”的那部分（房子、树、栏杆……），叠在宠物上面——走到房子后面就真的被房子挡住，不会像站在屋顶上
    if(uOcc>0.5){ bool keep=false; for(int i=0;i<4;i++){ vec4 q=uPet[i]; if(q.z<=0.0) continue; float yy=uH-gl_FragCoord.y;
      if(abs(gl_FragCoord.x-q.x)<q.z*0.66 && yy>q.y-q.z*1.2 && yy<q.y+q.z*0.15 && vD>q.w+0.6 && vW.z>uPetZ[i].x+0.5) keep=true; }
      if(!keep) discard; }
    // 主岛全景也使用透光玻璃。先画室内的东西，再加入玻璃的天光和暖反射。
    { int mm=int(mod(vM+0.5,32.0)); bool gl5=(uFP.w>0.0||uGlass) && mm==5, lk=mm==29;
      #ifdef OPAQUE_PASS
      if(gl5||(lk&&(uMode>.5||uPick<.5)))discard; }
      #else
      if(gl5){ if(uPick>0.5 || uMode>0.5 || uGP<0.5) discard;
        if(abs(vLinen.z+199.)<.01){o=vec4(vC,.16*clamp(vLinen.x,0.,1.));return;}
        bool iso=uFP.w<.5;
        vec3 view=viewFromSurface();
        vec3 normal=normalize(vN),ray=reflect(-view,normal);
        float fres=pow(1.0-clamp(abs(dot(view,normal)),0.0,1.0),3.0);
        vec3 pane=mix(uSkyBot,uSkyTop,smoothstep(-.25,.65,ray.z));
        float glint=pow(max(0.0,dot(ray,normalize(uSun))),65.0);
        pane+=vec3(1.,.88,.61)*glint*(1.-uLit);
        // 铅条之间有浅色的手工玻璃。无色窗主要映出天光，有色窄片仍保留本身的
        // 青绿和蜜色。以前只取天空颜色，窗扇上的嵌花和大块透明玻璃几乎无法区分。
        float pigment=smoothstep(.047,.342,max(vC.r,vC.g)-vC.b)*.694+
          .536*(1.-smoothstep(.473,.835,max(vC.r,max(vC.g,vC.b))));
        pigment=clamp(pigment,0.,1.);
        vec3 glazing=vC*mix(vec3(.47,.53,.68),vec3(1.,1.,.902),uDay);
        pane=mix(pane,glazing,.038+pigment*.661);
        float a=.11+.37*fres+.1*uRain+pigment*.336;
        if(iso){
          float insideRoom;
          vec3 hints;
          vec3 light=roomLight(normal,normal,insideRoom,hints);
          float warmth=clamp((light.r+.26)*uLit,0.,.8)*(1.-.78*abs(normal.z));
          pane=mix(pane*vec3(.87,.99,1.07),vec3(1.,.76,.38),warmth);
          a+=.16+.29*warmth;
        }
        o=vec4(pane,min(a,.9)); return; }
      // 湖水第二遍才画，近处能看清水下岩层；点选时照样能点到水面（钓鱼）
      if(lk){ if(uMode>0.5 || (uPick<0.5 && uGP<0.5)) discard; } else if(uGP>0.5) discard; }
      #endif
    if(int(mod(vM+.5,32.))==29){
      #ifndef OPAQUE_PASS
      if(abs(vLinen.z+220.)<.01){
        if(uPick>.5||uMode>.5)discard;
        o=hollowWater();return;
      }
      // 裂缝中的细流。色槽记录水在岩面上的实际路程和横向位置，共用湖面的透明通道。
      if(vLinen.z< -193.5&&vLinen.z> -194.5){
        if(uPick>.5||uMode>.5)discard;
        float run=vC.x,band=vC.y,branch=vC.z;
        float light=.239+.762*uDay;
        float sky=uRain*.129;
        // 击水散珠的起伏与折线在顶点中，每朵碎沫之间露出下面的水。
        if(run>.93){
          float bead=ns(vW.xy*24.88+vec2(uTime*.8,uTime*2.4));
          float pulse=smoothstep(.26,.783,bead+.27*branch);
          vec3 foam=mix(vec3(.439,.668,.659),vec3(.951,.995,.946),.34+.651*pulse);
          o=vec4(foam*light,clamp((.178+.819*band)*(.217+.81*pulse),0.,.98));return;
        }
        float phase=uTime*(1.72+.553*branch);
        float bend=.024*sin(14.*run-phase+branch*7.)+.021*cos(11.8*run-phase*.69);
        float across=(band+bend)*17.937+.854*sin(run*5.684+branch*2.434-phase*.671);
        float ripple=ns(vec2(across,run*4.48-phase*2.48));
        float spray=ns(vec2(across*1.89+.59*ripple,run*17.732-phase*5.67));
        float lip=smoothstep(.14,.376,run)*(1.-smoothstep(.413,.65,run));
        float strike=smoothstep(.616,.878,run);
        float edge=abs(.5-band)*2.;
        float split=smoothstep(.484,.839,run)*.732+.276;
        float gap=smoothstep(.694,.986,edge+.321*(ripple-.513)+.201*(spray-.34));
        float lace=smoothstep(.239,.674,.68*ripple+.34*spray+.239*(.49-gap));
        float banding=ns(vec2(1.726*across+.81*ripple,run*31.24-phase*10.6));
        float channel=sin(across*3.96+run*14.84-phase*3.014+spray*3.183);
        gap+=.591*(1.-smoothstep(.187,.439,banding+.133*spray))*smoothstep(.34,.882,run);
        float crest=smoothstep(.544,.826,.484*ripple+.34*spray+.167*channel+.174*lip+.117*strike);
        float sparkle=smoothstep(.764,.914,.636*spray+.416*ripple-.091*gap);
        vec3 pool=mix(vec3(.161,.318,.333),vec3(.517,.76,.748),.181+.77*lace);
        vec3 thread=mix(pool,vec3(.938,.998,.951),min(.99,.072*lip+.163*strike+.423*crest+.596*sparkle+.18*banding));
        float thin=ns(vec2(.618*across+run*.337,2.75*run-phase*1.62));
        float alpha=(.088+.267*lace+.584*crest+.094*lip+.114*strike+.137*thin)*(1.-.939*gap*split);
        alpha*=smoothstep(.021,.157,run)*(.416+.742*banding);
        alpha*=1.-smoothstep(.841,.927,run);
        o=vec4(mix(thread,uSkyBot,.083+sky)*light,min(1.,alpha));
        return;
      }
      if(uOffshore.z<.001&&uCoast>.5&&vN.x>0.){
        if(uPick>.5||uMode>.5)discard;
        float fall=max(0.,uLake.w-vW.z);
        vec2 bank=vec2(vW.x*.71+vW.y*.853,vW.y*.446-vW.x*.673);
        float trickle=ns(bank*vec2(4.38,7.95)+.018*uTime-.049*fall);
        float spray=ns(bank*22.96+vec2(.116,-.27)*uTime-.179*fall);
        vec3 veil=mix(vec3(.204,.439,.483),vec3(.719,.827,.762),.354*trickle+.156*spray);
        float lip=1.-smoothstep(.05,.56,fall);
        o=vec4(mix(veil,uSkyBot,.32+.3*lip)*(.37+.63*uDay),.561+.114*spray);
        return;
      }
      #endif
      if(uCoast>.5 && uFP.w>.5 && vN.x>.0 && (uPick>.5||uMode>.5))discard;
      #ifndef OPAQUE_PASS
      #ifndef DISTANT_WATER
      if(uGP>.5 && (uWetFrame||(uCoast>.5&&uFP.w>.5))){
        o=liquid();
        // 浮出或潜入的一瞬，近裁面会在眼前把整张水网切出一条笔直的实色边。
        // 只让贴眼这层的倒影沿水纹退去。下面仍是这帧真实的树影、鱼和池底。
        if(uFP.w>.5 && gl_FragCoord.w>.93){
          float depth=1./gl_FragCoord.w;
          vec2 across=(vW.xy*${MU}-uFP.xy)*gl_FragCoord.w;
          float wave=sin(dot(across,vec2(8.61,5.76))+1.21*uTime)
            +.48*sin(dot(across,vec2(-13.2,15.4))-.86*uTime);
          o.a*=smoothstep(.252,.822+wave*.139,depth);
        }
        return;
      }
      #endif
      if(uCoast>.5 && uFP.w<.5 && vN.z<.5){
        if(vN.z<-.5)discard;
        if(uGP>.5){
          float depth=uLake.w-vW.z;
          float grain=ns(vec2(vW.x+vW.y+depth*.072,.35*depth)+.036*uTime);
          vec3 side=mix(vec3(.117,.684,.689),vec3(.026,.218,.309),smoothstep(.04,5.28,depth));
          side=waterDye(side,.307+.531*uWaterTone.a,.81);
          side*=.79+.29*grain;
          o=vec4(side*mix(.394,1.,uDay),.885);return;
        }
      }
      #endif
    }
    #ifdef NEAR_WATER
    // 开启景深或身处海岸时，上面已经完整绘制了折射。其余水面在远水程序
    // 就绪前沿用相同的两层波峰、四圈接触水纹和视线染色。
    vec3 view=viewFromSurface();
    vec2 q=vW.xy;
    float wind=ns(q*.9+uTime*.2);
    float a=dot(q,vec2(2.1,1.3))+uTime*1.4;
    float b=dot(q,vec2(-1.2,2.6))-uTime*1.1;
    float h=.5*sin(a+wind*3.)+.5*sin(b+ns(q*1.3-uTime*.15)*3.);
    for(int i=0;i<4;i++){
      float age=uTime-uRip[i].z;
      if(age<0.||age>4.)continue;
      float d=length(q-uRip[i].xy);
      h+=sin(d*6.-age*7.5)*exp(-d*.8-age*.9)*1.6*smoothstep(0.,.4,age*2.5-d+.4);
    }
    vec3 body=waterDye(vC,.357+.48*uWaterTone.a,1.);
    vec3 wave=mix(body*vec3(.67,.82,.9),body*1.03+vec3(.025,.055,.06),smoothstep(-.7,.9,h));
    wave+=.10*pow(clamp(1.-abs(h),0.,1.),7.);
    vec3 n=normalize(vec3(-.035*(cos(a)*vec2(2.1,1.3)+cos(b)*vec2(-1.2,2.6)),1.));
    vec3 V=view.z<0.?-view:view;
    float sun=pow(max(dot(reflect(-normalize(uSun),n),V),0.),48.);
    float fr=pow(1.-clamp(V.z,0.,1.),2.);
    wave=mix(wave,mix(uSkyBot,uSkyTop,.6),.18);
    wave=mix(wave,mix(uSkyBot,uSkyTop,.35)*1.05,fr*fr*.55);
    wave+=uSunCol*sun*.55*(1.-uLit)*(1.-uInside);
    float d=max(0.,uSun.z);
    vec3 lit=wave*(uSkyCol*.78+uSunCol*(.32+.38*d));
    lit=mix(lit,wave*1.025,.25);
    float peak=max(lit.r,max(lit.g,lit.b));
    if(peak>.72)lit*=(.72+.28*(1.-exp(-(peak-.72)/.28)))/peak;
    float alpha=uFP.w>.5&&uFP.z/${MZ}<uLake.w?.3:clamp(.32+.5*fr,.32,.85);
    alpha+=(1.-alpha)*suspended(4.32+3.21*fr)*.95;
    lit=waterDye(lit,.186+.344*uWaterTone.a,.273+.727*uDay);
    o=vec4(lit,alpha);return;
    #else
    if(uPick>0.5){ ${writePick} return; }
    // 使用同一像素的视线，不能将整个透视画面缩小贴到四边形上。点击仍由原来的门处理。
    if(uDoorSurface>0. && abs(vM-uDoorSurface)<.25) {
      o=vec4(texture(uBeyond,gl_FragCoord.xy/uDoorSize).rgb,1.);return;
    }
    vec3 n=normalize(vN),V=viewFromSurface();
    int m=int(mod(vM+0.5,32.0)); vec3 c=vC; float emis=0.;
    // 草叶和苔毯用生长面的法线收天光，背面透射单独计算。若按镜头正负翻转，
    // 一片弯叶掠过视线时会从叶心开始变黑。石头和树皮要按实面方向确定正反。
    // 覆雪和蓝冰在掠视方向连续变亮，不能因顶点插值刚好越过零就突然翻成暗底。
    if(m==28||m==30||m==4||m==7||m==3||m==14||m==25){
      vec3 loc=vW*vec3(1.,1.,${MZ/MU});
      vec3 face=cross(dFdx(loc),dFdy(loc));
      // 帧缓冲的纵向与世界坐标方向不能混用，先比较视线与面法向的朝向。
      if(dot(face,n)*dot(face,V)<0.)n=-n;
    }else if(m!=8&&m!=20&&m!=31&&dot(n,V)<0.)n=-n;
    #ifdef CROWN_INK
    c*=inked;
    #endif
    #ifdef OPAQUE_PASS
    const bool lakeW=false;
    #elif defined(TRANSPARENT_PASS)
    const bool lakeW=true; m=10;
    #else
    bool lakeW=m==29; if(lakeW) m=10;
    #endif
    // 溶洞的窄轴止于北坡。下到相邻的雾林后，不能给镜头套泉水滤色。
    bool springPool=uPond.z>uPond.x;
    bool springFloor=m==28&&abs(vLinen.z+221.)<.01;
    vec2 wetXY=(vW.xy-uLake.xy)/vec2(10.71,7.57);
    bool wetRock=springPool ? dot(wetXY,wetXY)<1.056 && vW.z>-20.812 : length(vW.xy-uLake.xy)<uLake.z && vW.z>-27.;
    bool inWater=abs(vLeaf+32.)>0.5 && uOffshore.x<.5 && !any(notEqual(uAxle,vec2(0.))) && uLake.z>0.0 && !lakeW && vW.z<uLake.w-(springPool ? .02 : .05) && wetRock;
    // 露在空中的岛底岩壁不属于水域；水下镜头仍能看到自然岩礁的水色。
    bool springShore=springPool&&(springFloor||abs(vLinen.z+195.)<.1);
    if(m==28 && !springShore && (uFP.w<0.5 || uFP.z/${MZ}>uLake.w) && abs(n.z)<0.65) inWater=false;
    if(inWater&&(m==4||m==14))m=7;
    if(uCel>0.5){ if(m==1) m=21; else if(m==2) m=17; else if(m==3) m=16; else if(m==4) m=15; else if(m==7) m=18; else if(m==8) m=20; else if(m==14) m=23; }
    if(uMode>0.5){ float d=gl_FragCoord.z*255.0; float face=n.z>0.6?0.0:(abs(n.x)>abs(n.y)?1.0:2.0); if(n.z<-0.6) face=3.0; o=vec4(floor(d)/255.0, fract(d), (float(m)+32.0*face)/255.0, 1.0); return; }
    bool mounted=any(notEqual(uAxle,vec2(0.)));
    vec3 grainPos=vW;
    vec2 faceAxis=n.xy;
    if(mounted){
      mat2 inv=mat2(uAxle.x,-uAxle.y,uAxle.y,uAxle.x);
      grainPos=vec3(inv*(vW.xy-uAnchor.xy),vW.z-uAnchor.z);
      faceAxis=inv*n.xy;
    }
    bool wall=abs(n.z)<0.5; float hc=(abs(faceAxis.x)>abs(faceAxis.y))?grainPos.y:grainPos.x; // 墙面上的水平坐标
    bool groveSurface=vLinen.z< -217.5&&vLinen.z> -219.5&&(m==28||m==31);
    #ifdef SURFACE_WILD
    if(m==10){ // 水：两层交错的波纹 + 焦散亮线 + 映着天 + 一圈圈涟漪；竖着的面是往下流的水帘
      // 室内洗漱水和装在器皿里的水层极薄。落水带着气泡，保留白色的水丝。
      float wash=lakeW?.357+.48*uWaterTone.a:
        (uInside>.5||vM>31.5?.031:(wall?.126+.213*uWaterTone.a:.22+.452*uWaterTone.a));
      c=waterDye(c,wash,1.);
      vec2 q=vW.xy; float t=uTime;
      #ifdef FIRST_VIEW
      // 透明水域使用独立水面程序。首批实体只在花钵、细流和洗漱盆共用短波纹，
      // 其中的倒影方向、波峰和接触水圈与后一批水面一致。
      if(false){}
      #else
      if(abs(vLinen.z+204.)<.01){
        // 睡莲鉢。釉陶逐渐遮住侧光，仰起的弯月面和玻璃房的窄窗在掠射时才亮。
        vec2 p=vLinen.xy;
        float d=length(p);
        float aa=clamp(length(fwidth(p)),.001,.08);
        float shelf=smoothstep(.742,.988,d);
        float flow=ns(p*vec2(3.72,4.81)+t*vec2(.14,-.22));
        float vein=ns(p*vec2(8.9,16.27)+vec2(flow*1.3,t*.28));
        float wave=0.;
        for(int i=0;i<4;i++){
          float age=t-uRip[i].z,travel=length(q-uRip[i].xy);
          if(age<0.||age>1.62||travel>1.)continue;
          float pulse=travel-1.05*age;
          wave+=sin(54.3*pulse)*smoothstep(-.59,-.251,pulse)*(1.-smoothstep(.014,.086,pulse))*(1.-smoothstep(.23,1.4,age));
        }
        vec2 bend=vec2(vein-.5,flow-.5)*.088+p*(.072*wave+.161*shelf);
        vec2 pane=p+.434*V.xy+vec2(1.53,.567)*bend;
        float streak=dot(pane,vec2(.632,-.775));
        float shaft=1.-smoothstep(.022,.059+aa,abs(streak-.211));
        shaft+=.57*(1.-smoothstep(.007,.022+aa,abs(streak-.322)));
        float fleck=ns(p*vec2(26.7,32.1)+.9*flow);
        float grain=1.-smoothstep(.016,.096,aa);
        vec3 clay=c*vec3(1.093,.941,.79)*(.706+.3*flow+.16*fleck*grain);
        vec3 bed=mix(clay,c*vec3(.796,.96,.922),smoothstep(.17,.698,flow));
        float sky=clamp(.038+.27*pow(1.-abs(V.z),1.4)+.09*flow,0.,.52);
        vec3 beam=mix(uSkyBot,uSkyTop,.168)*vec3(.954,1.,.918);
        c=mix(bed,beam,sky)*(.986-.323*shelf);
        float glint=1.-smoothstep(.001,.008+aa*.5,abs(d-.979+.011*(flow-.5)));
        float sparkle=smoothstep(.763,.932,vein)*smoothstep(.464,.72,flow);
        float shine=shaft*(.028+.17*vein+.218*wave)+glint*(.044+.462*vein)+sparkle*.153;
        c+=vec3(.868,.929,.803)*max(0.,shine+.126*wave)*grain;
        emis=.144;
      }else if(uCoast>2.5&&!lakeW&&vM<10.5&&q.x>=-9.52&&q.x<15.74&&q.y>24.2&&q.y<29.16&&vW.z>-.25){
        // 维洛拉两道水磨桥下。窄溪的水位沿程下降，和海湾的水平镜面分开。
        // 水底鹅卵石固定在溪床，明纹沿水流先后经过。贴岸的水草与柳荫只动倒影。
        float axis=26.26+1.381*smoothstep(4.1,7.612,q.x)*(1.-smoothstep(8.1,12.21,q.x))
          +.561*sin((q.x-3.)*.418)*smoothstep(5.,9.2,q.x)
          +.594*sin((q.x-2.96)*.519)*(1.-smoothstep(-5.7,.5,q.x));
        float halfWidth=.683+.138*smoothstep(5.7,9.16,q.x)+.712*smoothstep(11.94,15.1,q.x)
          +.19*(1.-smoothstep(-5.16,.37,q.x));
        float shore=(q.y-axis)/halfWidth,bank=smoothstep(.135,.92,abs(shore));
        vec2 run=vec2(q.x,shore);
        vec2 adv=vec2(q.x-.61*t,.388*shore);
        float ripple=ns(adv*vec2(1.32,7.47)),swell=ns((adv+vec2(.081*t,.114*ripple))*vec2(3.17,11.63));
        float reflectSky=pow(1.-clamp(abs(V.z),0.,1.),3.);
        float fine=1.-smoothstep(.021,.118,length(fwidth(q)));
        float shoal=ns(run*vec2(1.84,2.19)+ripple*.082);
        vec2 bed=q+vec2(.042,.027)*(vec2(ripple,swell)-.5);
        // 石背跟随水底的日光和流向。浅而平的地方在背流侧留出裸砂，
        // 激流先露几颗较大的深石，到入海浅滩再渐藏到浑水下面。
        vec2 flow=normalize(vec2(1.,-.437*n.y));
        float grade=smoothstep(.114,.74,length(n.xy));
        float shelf=smoothstep(.145,.387,vC.r);
        float mouth=smoothstep(12.144,15.168,q.x)*(1.-smoothstep(.13,2.77,vW.z));
        float bankLight=.439*bank+.561*shelf;
        float deposit=.184+.337*grade+.277*bank+.48*ns(bed*1.514+run*.384);
        deposit*=1.-.491*mouth;
        float moss=.084+.342*bank+.181*shoal;
        vec3 sand=mix(vec3(.204,.268,.226),vec3(.518,.461,.309),.633*shoal+.367*bankLight);
        vec3 gravel=riverShingle(sand,bed*1.348,flow,deposit,moss,fine);
        float fill=smoothstep(.432,.827,ns(bed*vec2(1.292,3.157))+.21*grade-.184*mouth);
        gravel=riverShingle(gravel,mat2(2.442,-1.72,1.72,2.442)*bed+vec2(31.256,8.327),
          flow,deposit-.018,moss,.747*fill*fine);
        vec3 clearWater=mix(vC,vec3(.104,.258,.275),.374);
        float fade=mix(.107,.691,bankLight)*(.523+.683*shoal)*(1.-.618*mouth);
        c=mix(clearWater,gravel,fade)*(1.+.24*(shoal-.5)+.073*(swell-.5));
        vec3 sky=mix(uSkyBot,uSkyTop,.442+.227*ripple);
        float canopy=smoothstep(.282,.723,ns(run*vec2(.603,1.37)+swell*.129)+bank*.305);
        c=mix(c,sky*(1.-.553*canopy),.103+.506*reflectSky+.074*ripple);
        float gleam=abs(.58*ripple+.42*swell-.532);
        float ridge=(1.-smoothstep(.017,.057,gleam))*smoothstep(.455,.684,swell)*smoothstep(.391,.616,shoal)*fine;
        float foam=smoothstep(.189,.661,length(n.xy))*smoothstep(.551,.779,swell)*(.567+.433*shoal);
        c+=mix(vec3(.557,.784,.741),uSunCol,.341)*(.137*ridge+.192*foam);
        // 海湾另有透明浅滩。溪水沿斜坡冲过潮位，暮色和岸荫在同一片水上先相遇，
        // 后沉到潮下。压暗水下蓝边，把零散白沫留给尚未没入海湾的冲刷面。
        float reach=smoothstep(13.547,14.685,q.x+.127*(swell-.5))*(1.-smoothstep(.11,1.473,vW.z));
        float fringe=(1.-smoothstep(.022,.101,gleam))*(.216+.784*foam)*smoothstep(-.09,.182,vW.z);
        vec3 shallows=mix(vec3(.348,.367,.34),sky*.647,.066+.231*reflectSky);
        c=mix(c,shallows*(.863+.22*shoal+.097*ripple),.93*reach)+.479*fringe*reach;
        c=waterDye(c,.064+.142*uWaterTone.a,1.);
        emis=.173;
      }
      #endif
      else if(wall){ float s1=ns(vec2(hc*3.2, vW.z*0.45+t*3.4)), s2=ns(vec2(hc*7.0+3.0, vW.z*0.8+t*5.0)); c=mix(c*0.85, vec3(1.0), smoothstep(0.5,0.85,s1)*0.65+smoothstep(0.7,0.95,s2)*0.4); emis=0.35; }
      else { float w1=sin(q.x*2.1+q.y*1.3+t*1.4+ns(q*0.9+t*0.2)*3.0), w2=sin(-q.x*1.2+q.y*2.6-t*1.1+ns(q*1.3-t*0.15)*3.0), h=w1*0.5+w2*0.5;
        for(int i=0;i<4;i++){ float age=t-uRip[i].z; if(age<0.0||age>4.0) continue; float d=length(q-uRip[i].xy); h+=sin(d*6.0-age*7.5)*exp(-d*0.8)*exp(-age*0.9)*1.6*smoothstep(0.0,0.4,age*2.5-d+0.4); }
        vec3 deep=c*vec3(0.67,0.82,0.9), sh=c*1.03+vec3(0.025,0.055,0.06); c=mix(deep,sh,smoothstep(-0.7,0.9,h)); c+=0.10*pow(clamp(1.0-abs(h),0.0,1.0),7.0);
        c=mix(c, mix(uSkyBot,uSkyTop,0.6), 0.18);
        // 原神那种水：斜着看映着天（越平着看越像镜子），对着太阳有一片柔和的亮光在波纹上碎开
        { float a1=q.x*2.1+q.y*1.3+t*1.4, a2=-q.x*1.2+q.y*2.6-t*1.1; vec2 dh=0.5*cos(a1)*vec2(2.1,1.3)+0.5*cos(a2)*vec2(-1.2,2.6); vec3 Nw=normalize(vec3(-dh*0.07,1.0));
          vec3 Vv=V; if(Vv.z<0.0) Vv=-Vv;
          float frs=pow(1.0-clamp(Vv.z,0.0,1.0),4.0); c=mix(c, mix(uSkyBot,uSkyTop,0.35)*1.05, frs*0.55);
          vec3 Ls=normalize(uSun); float sp=pow(max(dot(reflect(-Ls,Nw),Vv),0.0),48.0); c+=uSunCol*sp*0.55*(1.0-uLit)*(1.0-uInside); }
        emis=0.25; }
    }
    #else
    if(false){}
    #endif
    // 先画在首屏也要认得出的材质。初次编译和分组编译走同一份木纹、卵石、路皮与纸图。
    #ifndef TRANSPARENT_PASS
    #if defined(SURFACE_CRAFT)
    else if(m==2){
      // 实际切出的檀木板从几何里取得横纹坐标。钉孔、板端和沿纹的纤维不会被第二层假接缝截断。
      bool milled=vLeaf<=-63.;
      float code=max(0.,-vLeaf-64.),board=floor(code*.5);
      float crossBeam=step(32.,board);
      vec2 p=wall?vec2(hc*1.53,grainPos.z*.46):vec2(grainPos.x*.919,grainPos.y);
      // 第三组板沿立柱向上取长纹，避免同一块弧墙上的木饰面被横切。
      if(milled){
        float axis=board>=64.?grainPos.z*.413:mix(grainPos.x,grainPos.y,crossBeam);
        p=vec2(board+clamp(code-2.*board-.2,.001,.999),axis);
      }
      float row=floor(p.x),along=p.y*.213+h1(vec2(row,3.0))*3.;
      float id=h1(vec2(row,floor(along))),key=h1(vec2(row,5.83));
      vec2 d=fract(vec2(p.x,along))-.5;
      vec2 knot=(d-vec2((id-.5)*.648,0.))*vec2(1.,3.38);
      float r=length(knot),weight=(1.-smoothstep(.056,.408,r))*smoothstep(.21,.83,id);
      float bends=ns(p*vec2(1.62,.347)+key),pit=ns(p*vec2(14.94,.96)+id);
      float grain=d.x*64.+4.86*bends+.841*pit+weight*(sin(r*31.)*1.862+3.35*sign(knot.x)*smoothstep(0.,.077,abs(knot.x)));
      float strength=1.-smoothstep(.819,3.27,fwidth(grain));
      float lines=.033*sin(grain)+.016*cos(2.13*grain+.42*pit)+.087*(pit-.5);
      float dark=smoothstep(.891,.997,sin(grain*.61+bends*2.22))*smoothstep(.391,.821,pit);
      float seam=milled?abs(d.x):max(abs(d.x),abs(d.y)*1.04-.02);
      float pith=1.-smoothstep(.025,.126,r);
      c*=.922+.127*key+.092*(bends-.5)+strength*(lines-.165*dark-weight*(.157+pith*.327));
      c*=1.-(milled?.158:.296)*smoothstep(.431,.503,seam);
      c+=vec3(.052,.032,.017)*smoothstep(.392,.455,d.x)*(1.-smoothstep(.455,.494,d.x));
      if(milled){
        float dust=ns(p*vec2(24.,5.8)+41.*key);
        float paint=ns(vec2(p.x*.353,p.y*.543));
        float strip=smoothstep(.415,.68,paint+.156*dust)*(1.-smoothstep(.338,.48,abs(d.x)));
        c=mix(c,vec3(.689,.657,.576),strip*.193);
        c+=vec3(.053,.042,.026)*(dust-.5)*strength;
      }
    } else if(m==3&&vLeaf<0.){
      // 一整块磨光的片石，保留矿纹与边缘，不再按规则砖网切第二遍。
      // 用承石面的两个实长方向取样。把竖墙的高度同时加给横纵坐标，会把所有砂眼拖成长条。
      vec2 face=wall?vec2(hc+dot(grainPos.xy,vec2(.079,.093)),grainPos.z*.408):grainPos.xy;
      vec2 uv=mat2(.838,.545,-.545,.838)*face+(wall?0.:grainPos.z*.136);
      float shade=ns(uv*2.47),pattern=ns(uv*vec2(5.153,14.64)+shade*.724);
      float sparks=ns(uv*57.37+pattern*.403);
      float band=smoothstep(.04,.29,pattern-.389*shade)*(1.-smoothstep(.22,.43,pattern-.389*shade));
      float px=max(length(dFdx(face)),length(dFdy(face)));
      float edge=1.-smoothstep(.004,.039,px);
      c*=.856+.17*shade+.133*pattern-.065*band;
      c*=1.+edge*(.135*(sparks-.5)-.188*smoothstep(.769,.97,sparks));
      c=mix(c,c*vec3(.826,.889,.923),smoothstep(.531,.825,shade*.683+.317*pattern));
      if(wall){
        // 沿沉积方向的石英脉，凿口内暗外亮。亮点只在面朝眼睛的近处留下。
        float nearWall=1.-smoothstep(.018,.105,px);
        float bed=ns((face+vec2(.093*shade,.037*pattern))*vec2(2.9,11.37));
        float vein=abs(bed+.135*shade-.627+.058*(sparks-.5)*edge);
        float core=1.-smoothstep(.008,.048+px*.82,vein);
        float fissure=1.-smoothstep(.0,.088+px*.41,abs(vein-.065));
        float pores=ns(uv*29.4+vec2(17.,47.)+.54*pattern);
        float chip=smoothstep(.677,.857,.654*pores+.346*sparks);
        float silver=smoothstep(.35,.744,shade-.19*pattern);
        c*=1.+nearWall*(.123*(bed-.5)+.098*(pores-.5)+silver*(.175*core-.128*fissure)-.229*chip);
        c+=nearWall*edge*vec3(.041,.037,.027)*core*silver;
      }
    } else if(m==3){
      // Rounded dressed stone with light-catching lips and recessed mortar.
      bool cobble=uCoast>2.5&&!wall;
      float row=wall?grainPos.z/2.6:grainPos.y*.8;
      vec2 p=vec2((wall?hc:grainPos.x)*.72+mod(floor(row),2.)*.5,row);
      // 港道使用小块砂岩，依岸线斜铺。错动相邻列的宽度，石缝到远处逐渐收回。
      if(cobble){
        vec2 uv=mat2(.912,.410,-.410,.912)*grainPos.xy;
        // 敲凿磨出的缺口在相邻两石上共用同一坐标，避免换行时整排接缝跳动。
        uv+=.042*(vec2(ns(uv*5.47),ns(uv*9.31+17.))-.5);
        float r=1.72*uv.y+.156*sin(.522*uv.x+.125*uv.y)+.048*sin(2.45*uv.x+.391*uv.y);
        float offset=h1(vec2(floor(r),11.3));
        p=vec2(uv.x*(1.01+.43*offset)+.098*sin(.824*uv.x+offset)+.395*offset+mod(floor(r),2.)*.532,r);
      }
      float id=h1(floor(p)), fleck=ns(p*5.1);
      vec2 d=fract(p)-.5, corner=max(abs(d)-.405,0.);
      float r=length(corner)+.024*(fleck-.5);
      // 用屏幕上每个像素覆盖的世界宽度滤石缝。直接对错行砖的 fract 求导会在换行处发黑。
      float pixel=length(fwidth(grainPos.xy));
      float aa=cobble?min(.064,pixel*.744):0.;
      float edge=smoothstep(.025-aa*.41,.077+aa*.53,r), mortar=smoothstep(.069-aa*.57,.094+aa,r);
      float bevel=dot(d,vec2(-.43,wall?1.:-1.));
      float clear=cobble?1.-smoothstep(.047,.372,pixel):1.;
      float lip=cobble?mix(.293,.064,smoothstep(.009,.093,pixel)):.36;
      c*=.98+clear*(.14*(id-.5)+.084*(fleck-.5)+edge*(lip*bevel-.067));
      c=mix(c,c*vec3(.65,.69,.76),mortar*clear*(cobble?.793:1.));
      if(cobble){
        vec2 ground=grainPos.xy;
        float bed=ns(ground*vec2(3.7,2.9)+.334*fleck);
        float sand=ns(ground*28.83+bed*.573);
        float fine=ns(ground*86.57+fleck);
        float sharp=1.-smoothstep(.006,.043,pixel);
        float sparkle=1.-smoothstep(.0027,.019,pixel);
        float fraction=smoothstep(.479,.737,bed+.156*(fleck-.5));
        float worn=smoothstep(.437,.983,abs(d.y)*1.74+.209*fleck)*edge;
        float chip=smoothstep(.622,.817,sand*.707+fleck*.293);
        float pores=smoothstep(.667,.836,fine*.63+sand*.37);
        c*=1.+clear*(.094*(bed-.5)+.069*(fleck-.5)-.097*edge*fraction);
        c*=1.+sharp*(.168*(sand-.5)-.132*chip*(.34+worn)+.102*worn*(1.-fraction))
              +sparkle*(.129*(fine-.5)-.137*pores);
        float seam=smoothstep(.054,.112,r)*smoothstep(.493,.741,fleck*.66+bed*.34);
        c*=mix(vec3(.935,.959,1.04),vec3(1.058,1.007,.972),.5+(id-.5)*clear);
        c*=mix(vec3(1.),vec3(.715,.806,.582),seam*clear);
        c+=vec3(.022,.021,.017)*sharp*worn*smoothstep(.591,.804,sand)*(1.-mortar);
      }
    }
    #endif
    #if defined(SURFACE_GROUND) || defined(TERRACE)
    else if(m==4||m==15){
      c=turf(c,grainPos,n,vLinen);
    }
    #endif
    #if defined(SURFACE_CRAFT)
    else if(m==9){
      vec2 lime=wall?vec2(hc+.081*dot(grainPos.xy,vec2(.96,.51)),grainPos.z*.408):grainPos.xy;
      float c1=ns(lime*1.39),c2=ns(lime*6.17+1.09*c1);
      float tint=c1*.61+c2*.39;
      c*=mix(vec3(.854,.856,.886),vec3(1.121,1.065,1.014),tint);
      if(wall){
        // 石灰颗粒、粗抹子收尾留下的波形。白瓷、陶罐没有整层墙的返潮高度。
        float px=max(length(dFdx(lime)),length(dFdy(lime)));
        float crisp=1.-smoothstep(.019,.096,px);
        float grain=ns(lime*68.3+c1);
        vec2 turn=mat2(.928,.373,-.373,.928)*lime;
        float ripple=ns(turn*vec2(5.321,20.598)+.84*c2+vec2(.24*sin(turn.x*15.),.53*c1));
        float skim=smoothstep(.69,.823,ripple*.66+grain*.19+.15*tint);
        float pores=smoothstep(.78,.911,grain*.76+.24*c2);
        c*=1.+crisp*(.117*(grain-.5)+.119*(ripple-.5)+.083*skim-.171*pores);
        // 仅墙灰。上次补过的灰皮有薄边和浅色砂眼，破口还看得见下面的粗砂底灰。
        if(abs(vLeaf)<.001){
          float lastCoat=.534*c1+.295*c2+.124*ripple+.047*grain;
          float grit=ns(lime*vec2(17.13,16.32)+c1*1.15);
          float lipWidth=.017+min(.066,px*.9);
          float base=1.-smoothstep(.218,.218+lipWidth,lastCoat);
          float rim=1.-smoothstep(.002,lipWidth,abs(lastCoat-.252));
          float thin=1.-smoothstep(.024,.126,px);
          c=mix(c,c*vec3(.904,.864,.849),base*.789);
          c*=1.+thin*(.124*(grit-.5)+.109*rim*(.6+.4*skim)+base*(.263*(grain-.5)-.094));
        }
        c*=.944+.056*smoothstep(.02,4.15,mod(grainPos.z+.07,40.));
      }
    #ifndef TRANSPARENT_PASS
    } else if(m==11&&vLinen.z< -223.6&&vLinen.z> -228.4){
      vec2 page=clamp(vLinen.xy,0.,1.);
      float layer=floor(-199.5-vLinen.z);
      // 对连续经度算导数，再跨两个半球寻址。若在取模后求导，会在转动时闪出暗缝。
      vec2 dx=dFdx(vLinen.xy)*.748,dy=dFdy(vLinen.xy)*.748;
      if(layer==25.||layer==26.){
        float u=(vLinen.x*255.-2.)/252.+layer-25.;
        page.x=(2.+252.*fract(u))/255.;
        layer=25.+mod(floor(u),2.);
      }
      vec4 sheet=textureGrad(uCrownInk,vec3(page,layer),dx,dy);
      float edge=min(min(page.x,1.-page.x),min(page.y,1.-page.y));
      float rag=ns(page*vec2(73.,99.));
      float fibre=ns(page*vec2(69.,253.)+.267*rag);
      float weave=1.-smoothstep(.001,.021,length(fwidth(page)));
      vec3 pigment=sheet.rgb*(.981+.046*rag+.143*(fibre-.5)*weave);
      pigment=mix(pigment,pigment*vec3(.793,.732,.649),1.-smoothstep(.0,.028,edge+.005*rag));
      // 纸球的经线穿过接缝，边缘不再加旧纸的阴影。织毯有沿经纬凸起的短绒。
      if(layer>24.5){
        if(layer<26.5){
          pigment=sheet.rgb*(.998+.092*(fibre-.5)*weave);
        }else{
          vec2 t=page*vec2(1981.,1369.);
          vec2 fade=1.-smoothstep(vec2(.79),vec2(3.52),fwidth(t));
          float thread=dot(.028*fade,sin(t+vec2(1.83,2.473)*rag));
          pigment=sheet.rgb*(1.+thread+.163*(fibre-.5)*weave)+vec3(.049,.038,.029)*pow(1.-clamp(dot(n,V),0.,1.),2.);
        }
      }
      c=mix(c,pigment,sheet.a);
    #endif
    }
    #endif
    #endif
    #ifdef FIRST_VIEW
    else {
    vec2 plane=wall?vec2(hc,grainPos.z*.408):grainPos.xy;
    float macro=ns(vec2(dot(grainPos.xy,vec2(.32,.096)),grainPos.y*.41+grainPos.z*.12));
    float grain=ns(plane*vec2(6.4,4.)+macro);
    if(m==7||m==14||m==18||m==19||m==23){
      float root=ns(plane*1.03+.12*grain);
      c*=.834+.12*root+.166*macro+.042*grain;
      c+=vec3(.023,.017,.005)*smoothstep(.67,.88,root);
    }else if(m==30||m==17||m==27){
      float cut=ns(plane*(m==30?vec2(6.,1.2):vec2(1.35,7.1))+.25*macro);
      c*=.805+.32*cut+.092*grain;
      if(m==17){
        if(vLeaf<=-63.){
          float d=abs(mod(-vLeaf-64.,2.)-.7);
          c*=1.-.119*smoothstep(.404,.521,d);
        }else c*=.72+.28*smoothstep(.0,.051,fract(plane.y*1.417));
      }
    }else if(m==6||m==24){
      emis=m==6?.74+.26*uLit:.56;
    }else if(m==8||m==20||m==31){
      c*=mix(vec3(.802,.839,.948),vec3(1.09,1.085,.997),macro);
      c+=vec3(.1,.091,.057)*pow(1.-max(0.,dot(n,V)),3.);
    }else if(m==1||m==16||m==21||m==26){
      vec2 tile=plane*vec2(.829,1.48);tile.x+=.5*mod(floor(tile.y),2.);
      vec2 uv=abs(fract(tile)-.5);
      float joint=smoothstep(.43,.504,max(uv.x,uv.y));
      c*=(.887+.24*h1(floor(tile)))*(1.-joint*.237);
    }else if(m==10){
      c=waterDye(c,uInside>.5||vM>31.5?.031:.22+.452*uWaterTone.a,1.);
      float t=uTime;
      vec2 q=wall?plane:grainPos.xy;
      float h=ns(q*vec2(1.89,3.38)+vec2(.21,-.32)*t);
      float k=sin(dot(q,vec2(2.1,1.3))+1.4*t+3.*h);
      c*=.943+.074*h+.064*k;
      c=mix(c,mix(uSkyBot,uSkyTop,.6),wall?.106:.18);
      c+=.087*pow(1.-abs(k),8.);
      emis=.25;
    }else if(m==22||m==25){
      c=waterDye(c,m==22?.278+.449*uWaterTone.a:.063,1.);
      float w=ns(plane*.59+vec2(.103,.019)*uTime);
      c=mix(c,mix(uSkyBot,uSkyTop,w),.25);c*=.89+.26*w;emis=.18;
    }else if(m==28){
      vec2 layer=vec2(.714*vW.x+.374*vW.y,.419*vW.z-.094*vW.x-.161*vW.y);
      float wash=ns(vec2(1.32,4.18)*layer+macro*.41);
      c*=.752+.129*macro+.241*grain+.13*wash;
      if(springShore&&!springFloor){
        float cliff=smoothstep(.39,.93,n.z+grain*.076);
        vec3 chalk=mix(vec3(.257,.289,.318),vec3(.563,.553,.491),wash);
        vec3 clay=mix(vec3(.453,.394,.304),vec3(.765,.667,.473),macro);
        c=mix(c,mix(chalk,clay,cliff),.30);
      }
    }else if(m==11||m==13)c*=.90+.078*macro+.128*grain;
    }
    #else
    #if defined(SURFACE_CRAFT)
    else if(m==1){ // 瓦片：一排排错开的鱼鳞瓦
      float row=grainPos.z/2.1; float r=floor(row); float t=hc*1.25+mod(r,2.0)*0.5; float id=h1(vec2(floor(t),r));
      float fy=fract(row), fx=fract(t)-0.5; float edge=smoothstep(0.0,0.28,fy-0.42*fx*fx*4.0*0.35);
      c*=0.88+0.20*id; c=mix(c*0.68,c,edge); c*=1.0-0.10*smoothstep(0.38,0.5,abs(fx));
    } else if(m==30){ // 树皮。两组倾斜的纵纹绕着树干连续展开，暗缝旁只在朝光的一侧起一线亮边。
      vec2 p=vec2(dot(grainPos.xy,vec2(.793,.609)),grainPos.z*.408);
      vec2 r=vec2(dot(grainPos.xy,vec2(-.609,.793)),p.y);
      float coarse=ns(p*vec2(2.26,.64)+ns(r*vec2(1.67,.43))*.42);
      float turn=ns(r*vec2(3.14,.55)+vec2(3.29,coarse));
      float fold=ns(vec2(p.x*6.8+coarse*1.73,r.x*5.1+grainPos.z*.211+turn*.9));
      float stroke=(p.x+.59*r.x)*27.+(turn+coarse-.8)*4.24+grainPos.z*.178;
      float fade=1.-smoothstep(.81,3.45,fwidth(stroke));
      float crease=sin(stroke+sin(stroke*.37+turn));
      float crack=smoothstep(.66,.92,crease)*smoothstep(.34,.74,fold+turn*.11);
      float lip=smoothstep(.33,.76,crease)*(1.-smoothstep(.76,.96,crease));
      c*=mix(vec3(.68,.72,.83),vec3(1.25,1.2,1.1),turn*.48+coarse*.52);
      c*=1.+fade*(.061*lip-.272*crack+.026*sin(stroke*2.47));
      c+=vec3(.043,.032,.021)*fade*lip*smoothstep(.26,.68,turn);
      // 白桦的横皮孔沿树皮材质生长，侧面也能看见两端渐细。远景收掉高频黑点。
      float silver=smoothstep(.508,.677,vC.g)*smoothstep(.428,.568,vC.b);
      // 一条纵纹不能交代厚薄。粗皮在横向断开，背阴处的浅灰地衣越过裂隙，
      // 凸缘受光，残片下沿发暗；远处只读出竖向长短块和积湿的色块。
      vec2 barkUV=vec2(p.x*14.+r.x*7.37,r.x*8.25-p.x*5.41+p.y*8.68);
      vec2 grainUV=vec2(r.x*21.-p.x*9.46,p.y*4.37+p.x*4.61);
      float nearBark=1.-smoothstep(.183,1.07,max(length(fwidth(barkUV)),length(fwidth(grainUV))*.74));
      if(nearBark>0.){
        float gouge=ns(grainUV+vec2(4.83*turn+coarse,fold));
        vec2 plane=barkUV+vec2(turn+gouge*1.43+1.86*coarse,.73*fold);
        float split=ns(plane*vec2(1.875,.32));
        float chip=ns(plane*vec2(2.83,2.12)+vec2(gouge,fold));
        float sliver=ns(vec2(4.89*grainUV.x+gouge+4.31*fold,1.369*grainUV.y+.531*chip));
        float tooth=ns(plane*vec2(6.83,4.27)+.37*chip);
        float low=.364*split+.268*sliver+.217*gouge+.092*chip+.059*tooth;
        float ridge=smoothstep(.345,.523,low)*(1.-smoothstep(.484,.596,low));
        float crease2=1.-smoothstep(.235,.398,low);
        float rim=smoothstep(.67,.84,gouge+.218*(split-.53));
        float edge=(.194*ridge-.433*crease2+.127*rim)+.162*(chip-.551)+.289*(sliver-.571)+.219*(tooth-.487);
        c*=1.+edge*nearBark*(1.-silver*.685);
        vec2 lichenUV=vec2(.76*p.x+.82*r.x,p.y-.57*r.x);
        float silvering=ns(lichenUV*4.69+.26*coarse);
        float crust=smoothstep(.652,.746,.429*silvering+.218*gouge+.16*chip+.136*tooth+.091*turn+.06*dot(n,vec3(-.394,.296,.867)));
        vec3 grey=mix(vec3(.217,.246,.184),vec3(.588,.606,.459),.35*gouge+.59*chip+.11*turn);
        c=mix(c,grey,crust*nearBark*(.573-.386*silver));
      }
      vec2 stripe=vec2(8.64*p.x+7.71*r.x+3.56*turn,4.072*grainPos.z+1.317*coarse+.425*fold+.287*turn);
      vec2 fs=fwidth(stripe);
      float focus=1.-smoothstep(.124,.647,max(fs.x,fs.y));
      if(silver>0.){
        c=mix(c,vC*(.865+.151*turn+.122*coarse),.479*silver);
        stripe.x+=.746*floor(stripe.y);
        float notch=h1(floor(stripe)), bend=h1(floor(stripe)+vec2(5.37,1.));
        vec2 cut=fract(stripe)-vec2(.5,.225+bend*.557);
        cut.y+=.068*cut.x+.135*cut.x*cut.x;
        float width=.197+.177*notch;
        float y=abs(cut.y)/(.043+.058*bend), x=abs(cut.x)/width;
        float opening=1.-smoothstep(.547,1.12,y+x*x);
        float lip0=1.-smoothstep(.12,.86,abs(cut.y+.112)*9.+x*x);
        c*=1.+silver*focus*smoothstep(.391,.635,notch)*(.109*lip0-.306*opening);
      }
    }
    #endif
    #if defined(SURFACE_CLIFF)
    else if(m==31){ // 苔藓：绒绒的，颜色一小块一小块深浅不一，边上迎着光有一层浅浅的绒光
      // 软垫之间积湿发暗，嫩枝断续地接住天光。干湿纹理随倾斜的岩面延伸，
      // 靠近时可见细绒与粒芽，远处保留面向和大的冷暖轮廓。
      vec3 fibre=grainPos*vec3(1.,1.,.408);
      float field=mossGrain(fibre*2.746);
      float ribs=mossGrain(fibre*8.31+field*.649);
      float detail=1.-smoothstep(.014,.051,length(fwidth(fibre)));
      float wet=smoothstep(.215,.764,field*.581+ribs*.419);
      float fluff=mossGrain(fibre*25.17+vec3(field,ribs,field-ribs)*.873);
      float dew=mossGrain(fibre*63.+fluff);
      float bud=smoothstep(.57,.819,fluff*.678+ribs*.241+dew*.143);
      c*=mix(vec3(.647,.742,.803),vec3(1.15,1.167,1.008),wet);
      c*=1.+detail*(.381*(fluff-.5)+.148*(dew-.5));
      c+=vec3(.104,.119,.037)*bud*detail*(.466+.541*wet);
      c+=pow(1.0-max(dot(n,V),0.0),3.0)*vec3(.038,.051,.027);
    }
    #endif
    #if defined(SURFACE_CRAFT)
    else if(m==5){ // 玻璃：映着天；夜里透出屋里的灯光；从屋里看就是窗外的天
      float y=clamp(grainPos.z*0.02+0.3,0.0,1.0); vec3 sky=mix(uSkyBot,uSkyTop,y);
      float cl=smoothstep(0.55,0.75, ns(vec2(hc*0.35+uTime*0.05, grainPos.z*0.12))); sky=mix(sky, vec3(1.0), cl*0.7*(1.0-uLit*0.8));
      if(uInside>0.5){ c=sky; float st=h1(floor(vec2(hc*3.0,grainPos.z*1.2))); if(uLit>0.5 && st>0.97) c+=0.8; if(uRain>0.0){ float rr=fract(hc*4.0+grainPos.z*0.3+uTime*3.0*h1(vec2(floor(hc*4.0),1.0))); c=mix(c, vec3(0.85,0.9,1.0), step(0.93,rr)*uRain*0.5);} emis=1.0; }
      else { c=mix(c*0.75+sky*0.35, vec3(1.0,0.86,0.5), uLit*0.9); c+=0.25*smoothstep(0.75,1.0,fract((hc+grainPos.z*0.5)*0.35)); emis=uLit; }
    } else if(m==6){ emis=.74+.26*uLit; c*=.86+.14*max(dot(n,V),0.)+.024*sin(uTime*1.5+grainPos.x*3.0); // 灯：很慢很轻地呼吸，不再一闪一闪
    }
    #endif
    #if defined(SURFACE_GROUND)
    else if(m==7){ // 土路、湖底和沙地不再共用整齐的瓦楞条纹
      // 按高程斜切的投影使陡峭冲沟的沙纹不被拉成竖线。
      vec2 q=inWater?grainPos.xy+grainPos.z*vec2(.16,-.117):grainPos.xy;
      float a=ns(q*.38), b=ns(q*2.1);
      c*=mix(vec3(.86,.81,.78),vec3(1.09,1.08,1.05),a*.7+b*.3);
      float wave=dot(q,vec2(1.72,6.5))+a*8.0+b*.65;
      float ridge=smoothstep(.52,.99,sin(wave));
      float sand=smoothstep(.55,.84,vC.r)*smoothstep(.4,.67,vC.g);
      c*=1.0+(ridge-.32)*(inWater?.0:.051)*sand*(1.0-smoothstep(.55,2.7,fwidth(wave)));
      if(!inWater){
        // 近处有风筛过的碎砂和少量石英。干湿边沿水位起伏，室内外土壤不长满砂纹。
        float dd=length(fwidth(q));
        float shingle=smoothstep(.61,.87,vC.r)*smoothstep(.415,.65,vC.g)*smoothstep(.52,.91,n.z);
        float fine=(1.-smoothstep(.019,.069,dd))*shingle;
        float rain=uRain*(.09+.13*smoothstep(.4,.75,a));
        c*=1.-rain;
        // 反复翻土处保留破碎泥粒和细根。雨里泥芯变深，干燥的凸面偏暖。
        // 避开水下沉积、雪、浅色沙地及陶罐一类的竖面。
        #ifndef FIRST_VIEW
        float earth=(1.-shingle)*smoothstep(.58,.86,n.z)*smoothstep(.031,.117,vC.r-vC.b);
        if(earth>.008){
          vec2 lo=mat2(.177,-.083,.083,.177)*q;
          vec2 grad=vec2(a-.5,b-.5);
          float clods=texture(uSward,lo+.031*grad,-.13).a-.4863;
          float grit=texture(uSward,mat2(1.034,-1.94,1.94,1.034)*lo-.027*grad,-.11).a-.4863;
          float dust=ns(q*vec2(4.13,7.82)+1.711*b);
          float ink=.201*(dust-.5)+.746*clods+.481*grit;
          float dry=smoothstep(.095,.292,clods+.37*grit)*(.052+.071*dust);
          c*=1.+earth*ink;
          c+=earth*((1.-uRain*.73)*dry*vec3(.859,.679,.496)+vec3(.018,.015,.008));
        }
        #endif
        if(fine>.0){
          vec2 grain=q*vec2(22.41,19.3)+b*2.31;
          float spray=ns(grain), quartz=ns(grain*2.149+7.1);
          float wind=ns(q*vec2(1.22,2.71)+a*2.32);
          float vein=wave*1.851-a*4.2+wind*3.14;
          float band=cos(vein)+.42*cos(vein*2.+1.05);
          float gleam=smoothstep(.72,.965,quartz)*smoothstep(.34,.88,spray);
          float point=1.-smoothstep(.009,.033,dd);
          float dark=.13*smoothstep(.18,.74,wind)*(1.-smoothstep(.016,.133,spray));
          c*=1.+fine*(.032*band*smoothstep(.23,.83,wind)+.091*(spray-.5)-dark+.105*(quartz-.5)*point);
          c+=vec3(.229,.189,.138)*gleam*(1.-uRain)*point*fine;
        }
        if(uLake.z>.0&&length(grainPos.xy-uLake.xy)<uLake.z&&shingle>.0){
          float lip=grainPos.z-uLake.w+.141*(a-.5)+.06*(b-.5);
          if(uCoast>.5){
            float surge=sin(uTime*1.296+dot(q,vec2(.54,.24))+1.61*a);
            lip+=.046*surge-.038*b;
          }
          float wet=(1.-smoothstep(.035,.52,lip))*shingle;
          float rim=smoothstep(.04,.11,lip)*(1.-smoothstep(.11,.22,lip));
          c*=mix(vec3(1.),vec3(.869,.819,.784),wet);
          c+=wet*(.042*rim+vec3(.04,.073,.074)*pow(1.-max(0.,dot(n,V)),3.));
        }
      }else{
        // 沿水流分级沉积的浅色沙脊、细粒和被碎贝阻挡的背流暗痕。向远处按像素宽度淡出。
        float depth=uLake.w-grainPos.z;
        if(uCoast>.5)c*=mix(vec3(.882,.835,.812),vec3(1.),smoothstep(.05,.51,depth));
        float loose=smoothstep(.53,.957,n.z)*smoothstep(.08,1.35,depth);
        float bar=dot(q,vec2(4.56,-8.83))+a*6.87+b*.529+sin(q.x*2.13+q.y*.65)*.74;
        bool marine=uCoast>.5&&uCoast<2.5;
        float furrow=(sin(bar)+.361*sin(bar*2.03+1.57))*loose*(marine?smoothstep(.173,.557,a):.0);
        float ripple=1.-smoothstep(.79,3.01,fwidth(bar));
        float wedge=ns(q*vec2(1.4,.66)+b*.43)*.77+.23*a;
        float fleck=ns(q*14.2+3.*b),grit=ns(q*39.3+vec2(17.5,4.6));
        float fine=1.-smoothstep(.4,1.8,length(fwidth(q))*27.4);
        vec3 sediment=mix(vec3(.244,.477,.421),vec3(.91,.81,.567),smoothstep(.135,.81,wedge));
        if(!marine){
          // 河床冲刷出岛状的深色藻毯，滩间露出蜂蜜色砾石，湖底则散着沉叶。只在迎光缓坡积聚。
          vec2 drift=mat2(.911,-.412,.412,.911)*q;
          float longWeed=ns(drift*vec2(.417,.901)+.673*a);
          float roots=.67*longWeed+.223*b+.107*fleck;
          float growth=.462-.243*uParticles.z;
          float weed=smoothstep(.194+growth,.382+growth,roots);
          float shoal=smoothstep(.12,.771,wedge);
          vec3 clay=mix(vec3(.497,.478,.382),vec3(.913,.791,.521),shoal);
          vec3 green=mix(vec3(.165,.279,.183),vec3(.354,.461,.28),.42*grit+.58*b);
          sediment=mix(clay,green,weed);
          float nodules=ns(q*vec2(7.151,8.82)+vec2(3.7*longWeed,.43*a));
          sediment*=1.+.187*(nodules-.5)+fine*.198*(grit-.5);
        }else{
          float barSand=smoothstep(.214,.784,.71*a+.29*b);
          sediment=mix(sediment,vec3(.927,.892,.764),.653*barSand);
        }
        c=mix(c,sediment,loose*.53);
        if(!marine){
          float lithic=1.-smoothstep(.078,.245,length(fwidth(q)));
          vec2 flow=vec2(.813,.582);
          float shingle=smoothstep(.716,.96,n.z)*smoothstep(.026,.617,depth)*lithic;
          float incline=(1.-smoothstep(.462,.836,n.z))*lithic;
          if(incline>.002){
            // 冲刷断面以高程分层，水线下留出粗糙的氧化带。
            vec2 fault=vec2(dot(grainPos.xy,vec2(.613,.722)),grainPos.z*.784);
            float vein=ns(fault*vec2(.617,4.348)+1.304*b+.13*grit);
            float seam=smoothstep(.56,.914,vein);
            vec3 earth=mix(vec3(.242,.23,.204),vec3(.616,.506,.373),.23*a+.46*b+.31*vein);
            earth=mix(earth,vec3(.143,.264,.196),smoothstep(.12,.791,wedge)*.653);
            c=mix(c,earth*(.819+.321*seam+.4*(grit-.5)*fine),incline*.716);
          }
          if(shingle>.002){
            vec2 bend=grainPos.xy+vec2(.014,.038)*grainPos.z;
            float deposit=-.295+.351*a+.276*wedge+.442*b+.439*ns(bend*1.13);
            float film=smoothstep(.388,.879,uParticles.z*.346+.654*ns(bend*.78));
            c=riverShingle(c,bend,flow,deposit,film,shingle*.931);
            float fill=smoothstep(.211,.709,.543*fleck+.457*b)*(1.-smoothstep(.036,.106,length(fwidth(q))));
            c=riverShingle(c,mat2(1.712,-1.204,1.204,1.712)*bend+vec2(36.1,9.37),flow,deposit,film,shingle*fill*.746);
          }
        }
        c*=.968+.043*(fleck-.5)+loose*(.026+.093*(fleck-.5)+.113*furrow*ripple+.107*(grit-.5)*fine);
        c+=vec3(.313,.274,.196)*smoothstep(.83,.97,grit)*fine*smoothstep(.33,.82,fleck)*loose*(marine?.71:.314);
      }
    }
    #endif
    #if defined(SURFACE_WILD)
    else if(m==8){ // 叶片。受光边缘偏黄绿，下面反射天色，暗部保留冷色。
      vec2 p=vec2(grainPos.x*.84+grainPos.y*.41,grainPos.z*.43-grainPos.y*.86+grainPos.x*.26);
      float a=ns(p*.82), b=ns(p*2.53+a), tip=ns(p*6.+b);
      float canopy=smoothstep(.21,.77,a*.53+b*.33+tip*.14);
      // 一团叶子先读大明暗，再近看成簇的折光。纹理跟随模型，依据像素覆盖熄掉细纹。
      c*=mix(vec3(.792,.857,.991),vec3(1.145,1.092,.859),canopy);
      vec2 g=vec2(grainPos.x*.951+grainPos.y*.436,grainPos.z*.481-grainPos.y*.715-grainPos.x*.142);
      g=vec2(3.26*g.x-.632*g.y,4.309*g.y+1.241*g.x)+vec2(1.085*b+.438*a,1.166*tip+.47*a);
      float fine=1.-smoothstep(.186,.981,length(fwidth(g)));
      vec2 uv=fract(g)-.5;
      float k=h1(floor(g)),w=h1(floor(g)+vec2(17.,23.));
      uv.x+=(k-.5)*.305;
      uv.y+=(w-.5)*.39;
      uv.y+=uv.x*(k-.5)*1.627;
      float line=abs(uv.y+.079-uv.x*.158);
      float dab=1.-smoothstep(.44,.597,abs(uv.x)+1.43*line);
      float flash=1.-smoothstep(.211,.347,abs(uv.x-.12)+1.77*abs(uv.y-.152-uv.x*.48));
      float high=smoothstep(.307,.64,b*.58+tip*.42+.112*n.z);
      float tooth=(smoothstep(.367,.721,tip)-.5)*.167;
      float speck=fine*(tooth+(dab*.34+flash*.16)*(high-.549));
      c*=1.+speck;
      c+=vec3(.068,.073,.035)*smoothstep(.52,.833,tip)*max(.13,n.z)*(1.0-uRain);
      c+=vec3(.086,.109,.064)*fine*flash*high*(1.-.55*uRain);
      c+=vec3(.039,.062,.073)*smoothstep(.565,.889,b)*clamp(.74-n.z,0.,1.);
      // 冷杉雪在真实的针束里断续出现。背风面和针尖露出原色，粗枝两侧过渡到细小挂霜。
      #ifdef CROWN_INK
      if(vLinen.z< -279.5&&vLinen.z> -283.5&&uSnow>.5){
        float along=clamp(vLinen.y,0.,1.);
        float sprig=abs(vLinen.x);
        float caught=ns(p*3.31+.367*a);
        float rime=ns(p*13.72+vec2(caught,tip)*.481);
        float powder=.53*caught+.31*rime+.16*tip+.147*(n.z-.58)-.087*sprig-.151*along*along;
        float snow=smoothstep(.448,.61,powder);
        vec3 tint=mix(vec3(.539,.678,.767),vec3(.931,.961,.973),smoothstep(.38,.79,rime*.47+caught*.53+.1*n.z));
        c=mix(c,tint*(.827+.175*inked),snow*.967);
      }
      #endif
    }
    #endif
    #if defined(SURFACE_CRAFT)
    else if(m==0&&vLinen.z>35.1&&vLinen.z<54.9&&uBathy.w==0.){
      // 仅主角手部。以成型前的横截面扭出连续的毛束，手臂、餐具和自然景物共用的平涂材质不受影响。
      float key=floor(.5*vLinen.z+.5)*2.;
      bool palm=mod(key,4.)>1.;
      float kind=key-(palm?2.:0.);
      vec3 q=vec3(vLinen.xy,vLinen.z-key);
      float a=q.z+.147*q.x-.109*q.y;
      float area=max(length(dFdx(q)),length(dFdy(q)));
      float close=1.-smoothstep(.006,.021,area);
      float visible=1.-smoothstep(.014,.046,area);
      float ridge=clamp(dot(V,n),0.,1.);
      vec2 l=vec2(q.x-.693*q.y+.084*a,a);
      float lock=ns(vec2(q.y*23.7+q.x*17.1,a*11.3+q.x*7.1))-.5;
      float tuft=ns(l*vec2(33.,12.4)+lock*1.16)-.5;
      float fibre=ns(l*vec2(178.,38.)+vec2(.686*tuft+.43*lock,tuft))-.5;
      float grain=ns(vec2(q.y*.86+q.x*.629,a+.191*q.x)*vec2(211.,56.)-.757*lock)-.5;
      float trim=visible*(.065*lock+.095*tuft)+close*(.129*fibre+.092*grain);
      float pale=close*smoothstep(.31,.487,fibre+.29*tuft)*(.49+.51*ridge);
      if(kind<39.){
        c*=1.+trim;
        c+=vec3(.052,.038,.026)*pale+vec3(.037,.033,.029)*pow(1.-ridge,2.08)*visible;
      }else if(kind<43.){
        c*=1.+.666*trim;
        c+=vec3(.042,.028,.019)*pale;
      }else if(kind<47.){
        // 羽趾的角质沿横向成列，潮湿的皮膜与蹄面则收成窄而柔的反光。
        float arch=fract(21.*a+.218*tuft+.173*lock+.61*q.x);
        float scale=smoothstep(.01,.189,arch)-smoothstep(.319,.985,arch);
        c*=1.+.617*trim+(palm?.32:.79)*close*(.104*scale-.047);
      }else{
        c*=1.+(kind<51.?.649:.389)*trim;
        c+=vec3(.023,.03,.036)*visible*ridge*(1.-ridge)*3.;
      }
    } else if(m==11&&vLinen.z>0.5){
      // 角色的布料跟着裁片运动，不在世界坐标上投方格。袖折、松散的细线和浅色洗痕只在近处可见。
      vec2 p=vLinen.xy;
      float side=clamp(1.-dot(n,V),0.,1.);
      float lit=smoothstep(-.63,.8,n.z);
      vec2 thread=vec2(p.x+.28*p.y,p.y-.061*p.x);
      float close=1.-smoothstep(.009,.036,max(fwidth(p.x),fwidth(p.y)));
      float hand=ns(thread*vec2(41.,67.))-.5;
      float wale=sin(189.*thread.x+3.712*hand);
      float nub=ns(thread*vec2(6.12,9.51))-.5;
      c*=.989+.033*lit+.074*nub+close*(.085*hand+.022*wale);
      c=mix(c,c*vec3(.985,.991,1.031),1.-lit);
      c+=vec3(.059,.055,.052)*pow(side,2.33);
      c+=vec3(.026,.018,.009)*lit;
    } else if(m==11){ // 亚麻经纬不等粗。近看有断续捻线，远处只读出随形的大褶和散光。
      vec2 p=wall?vec2(hc,grainPos.z*.41):grainPos.xy;
      vec2 cloth=vec2(p.x+.111*p.y,p.y-.106*p.x);
      vec2 threads=cloth*vec2(217.,307.);
      vec2 fade=1.-smoothstep(vec2(.79),vec2(3.01),fwidth(threads));
      float pleat=ns(cloth*vec2(6.81,3.77))-.5;
      float linen=ns(cloth*vec2(34.,46.))-.5;
      float strand=sin(threads.x+2.53*pleat+.97*linen);
      float slub=sin(threads.y-2.21*linen+1.72*pleat);
      c*=1.001+.077*pleat+(.035+.063*fade.y)*linen+dot(fade,vec2(.027*strand,.012*slub));
      c+=vec3(.071,.063,.054)*pow(1.-clamp(dot(n,V),0.,1.),2.4);
    } else if(m==12){ // 金属反射沿曲面连续，细微拉丝只在视点靠近时显示。
      float y=dot(grainPos.xy,vec2(.84,.42))+.144*grainPos.z;
      float line=grainPos.z*30.+.4*sin(y*20.);
      float streak=(1.-smoothstep(.8,3.7,fwidth(line)))*(.023*sin(line)+.012*sin(3.*line));
      c*=.935+.121*ns(vec2(y*.66,grainPos.z*.61))+streak;
      // 野外灯顶迎雨的铜皮有锤揲留下的起伏。脊边受擦拭，暗窝积细锈。
      // 按表面底色分开黄铜、养护过的青铜和清亮的钢件，别给门把、衣扣套同一层铜锈。
      if(vM>=17611.5&&vM<17708.5&&uCel<.5){
        vec3 piece=grainPos*vec3(1.,1.,.40812);
        float fade=1.-smoothstep(.009,.031,length(fwidth(piece)));
        float copper=smoothstep(.021,.091,abs(vC.r-vC.g))*smoothstep(-.009,.072,vC.g-vC.b);
        if(fade*copper>.001){
          vec2 uv=vec2(dot(piece,vec3(.934,.343,.338)),dot(piece,vec3(-.217,1.,-.669)));
          float stain=ns(uv*7.33);
          float hollow=ns(uv*25.64+stain*.593);
          float pits=ns(uv*74.417+vec2(hollow*.726,stain));
          float edge=1.-smoothstep(.016,.112,abs(hollow-.577));
          float oxide=smoothstep(.43,.767,.415*stain+.481*hollow+.206*pits);
          float peen=.145*(stain-.545)+.238*(hollow-.483)+.124*(pits-.463)+.077*edge;
          vec3 rubbed=c*(1.+peen);
          vec3 patina=mix(vec3(.339,.419,.341),vec3(.183,.313,.327),pits);
          rubbed=mix(rubbed,patina,oxide*.263);
          c=mix(c,rubbed,fade*copper);
        }
      }
    } else if(m==13){ // 墙纸：很淡的细竖条纹，菱形错开排着的小碎花（五瓣），远了就淡成底色
      float sl=abs(fract(hc*1.1)-0.5); c*=0.975+0.035*smoothstep(0.44,0.5,sl);
      vec2 g=vec2(hc*0.55, grainPos.z*0.26); vec2 ce=floor(g); vec2 fr=fract(g)-0.5; if(mod(ce.y,2.0)>0.5){ fr=fract(g+vec2(0.5,0.0))-0.5; }
      float d=length(fr*vec2(1.0,1.25)), ang=atan(fr.y,fr.x), pet=0.085+0.035*cos(ang*5.0);
      float fl=1.0-smoothstep(pet-0.012,pet+0.012,d); float cen=1.0-smoothstep(0.022,0.034,d);
      c=mix(c, c*vec3(0.84,0.88,0.93), fl*0.55); c=mix(c, c*vec3(1.05,0.92,0.78), cen*0.5);
    }
    #endif
    #if defined(SURFACE_GROUND)
    else if(m==14||m==23){
      // 风把粉雪推到背坡，迎风坡留下窄的硬脊。两道不同斜率的晶粒仅在掠射光下偶尔交亮。
      vec2 frost=grainPos.xy+grainPos.z*vec2(.097,-.113);
      vec2 along=mat2(.848,.53,-.53,.848)*frost;
      float drift=ns(along*.413+1.83);
      float dune=ns(along*vec2(1.278,.472)+drift*.857);
      float tint=smoothstep(.061,.916,.55*drift+.45*dune);
      // 两种画法共用积雪走向；像素画法只归并明暗，不另撒白方块。
      if(m==23){
        float edge=.023+min(.126,fwidth(tint));
        float bands=.11+.391*smoothstep(.304-edge,.304+edge,tint)+.39*smoothstep(.692-edge,.692+edge,tint);
        tint=mix(tint,bands,.728);
      }
      c*=mix(vec3(.821,.896,1.027),vec3(1.057,1.023,.984),tint);
      float fold=along.x*8.1+dune*3.1+drift*6.2;
      float ridge=smoothstep(.33,.86,dune)*(1.-smoothstep(.29,2.56,fwidth(fold)));
      float lobe=sin(fold)*.57+sin(fold*1.98+.385)*.23+.19;
      c+=vec3(.028,.024,.019)*ridge*lobe;
      float scale=length(fwidth(along));
      float resolve=1.-smoothstep(.007,.038,scale);
      if(resolve>.0){
        vec2 facets=along*vec2(9.4,3.73);
        float tuft=ns(facets+vec2(dune,drift)*2.713);
        c+=vec3(.035,.028,.016)*resolve*(tuft-.48);
        float fine=1.-smoothstep(.003,.015,scale);
        if(fine>.0){
          float seed=ns(along*47.33+4.71*tuft);
          float crystal=ns(frost*82.87+seed*1.42);
          float incidence=dot(n,normalize(uSun)*.82+.51*V);
          float shine=smoothstep(.679,.911,.39*seed+.61*crystal)*smoothstep(.33,1.04,incidence);
          c+=fine*((crystal-.5)*.027+vec3(.153,.164,.193)*shine*(1.-uLit));
        }
      }
    }
    #endif
    #if defined(SURFACE_CLIFF) || defined(SURFACE_CRAFT)
    else if(m==28 && uCel<.5){ // 岩壁的纹理在下方按坡度混合
      c*=.983;
    } else if(m==16||m==28){ // 像素风石墙 / 岩壁
      if(wall){ float rh=m==16?3.2:4.4, row=grainPos.z/rh; float r=floor(row); float t=hc/(m==16?1.7:2.6)+h1(vec2(r,9.0))*0.7; float id=h1(vec2(floor(t),r)); c*=0.8+0.3*id;
        float e=max(step(0.84,fract(t)), step(0.8,fract(row))); c=mix(c,c*0.58,e); if(fract(row)<0.18 && e<0.5) c*=1.1; if(id>0.88) c=mix(c,vec3(0.38,0.52,0.36),0.45); }
      else { vec2 q=grainPos.xy/(m==16?1.9:2.6); float o2=mod(floor(q.y),2.0)*0.5; vec2 qi=floor(vec2(q.x+o2,q.y)); float id=h1(qi); c*=0.86+0.22*id; vec2 f=fract(vec2(q.x+o2,q.y)); if(f.x>0.86||f.y>0.86) c*=0.7; }
    }
    #endif
    #if defined(SURFACE_CRAFT)
    else if(m==17){ // 木板：一条条，接缝暗，每条深浅不一
      float t=wall? hc/0.9 : grainPos.x/0.9; float r=floor(t); float id=h1(vec2(r,floor((wall?grainPos.z:grainPos.y)/7.0+h1(vec2(r,2.0))*3.0))); c*=0.86+0.22*id; if(fract(t)>0.8) c*=0.66; if(h1(vec2(r,floor((wall?grainPos.z:grainPos.y)*0.9)))>0.97) c*=0.75;
    }
    #endif
    #if defined(SURFACE_GROUND)
    else if(m==18){ vec2 q=grainPos.xy; float a=ns(q*0.3); c*= a>0.55?1.07:0.93; float f=h1(floor(q*1.6)); if(f>0.95) c*=1.2; else if(f<0.05) c*=0.75; if(wall) c*=0.92;
    } else if(m==19){ vec2 q=grainPos.xy; float w=sin(q.x*0.9+q.y*0.35+ns(q*0.2)*4.0); c*= w>0.75?1.08:(w<-0.8?0.9:1.0); if(h1(floor(q*1.6))>0.97) c*=0.85;
    }
    #endif
    #if defined(SURFACE_WILD)
    else if(m==20){ // 像素树叶：上亮下暗，两三档，带亮点
      float a=ns(grainPos.xy*0.7+grainPos.z*0.2); c*= a>0.62?1.14:(a>0.38?1.0:0.84); float f=h1(floor(vec2(grainPos.x*1.3+grainPos.z*0.4, grainPos.y*1.3))); if(f>0.93 && n.z>0.0) c*=1.25;
    }
    #endif
    #if defined(SURFACE_CRAFT)
    else if(m==21){ // 屋瓦：一排排，每排下沿暗一条
      float row=grainPos.z/1.9; float r=floor(row); float t=hc/1.1+mod(r,2.0)*0.5; float id=h1(vec2(floor(t),r)); c*=0.88+0.2*id; if(fract(row)<0.22) c*=0.68; else if(fract(t)>0.86) c*=0.82; if(id>0.92) c=mix(c,vec3(0.4,0.55,0.35),0.35);
    }
    #endif
    #if defined(SURFACE_WILD)
    else if(m==22){ // 像素水：深浅两档 + 一道道亮线
      c=waterDye(c,vM>31.5?.057:.281+.452*uWaterTone.a,1.);
      vec2 q=grainPos.xy; float w=sin(q.x*0.7+q.y*0.5+ns(q*0.25)*5.0); c*= w>0.82?1.25:(w>0.2?1.06:0.94); emis=0.2;
      if(wall){ float s1=fract(hc*0.6+h1(vec2(floor(hc*0.8),1.0))*3.0-grainPos.z*0.05); c=mix(c*0.95,vec3(0.9,0.97,1.0),step(0.86,s1)*0.7); emis=0.4; }
    }
    #endif
    #if defined(SURFACE_CRAFT)
    else if(m==24){ emis=0.55; c*= n.z>0.5?1.2:(abs(n.x)>abs(n.y)?1.0:0.8);
    }
    #endif
    #if defined(SURFACE_WILD)
    else if(m==25){
      // 南极冻海上冰丘的薄雪，按真实高差接到下面同一块冰的气泡和裂纹。
      // 仅看归属标记，湖面、山雪和普通冰柱不共享这段过渡。
      bool brash=abs(vLinen.z+222.)<.01&&uLake.z>.1;
      vec2 wind=mat2(.87,.492,-.492,.87)*grainPos.xy+(brash?uLake.w:grainPos.z)*vec2(.329,-.23);
      float ice=ns(wind*.415+1.3);
      float gust=ns(wind*vec2(.73,1.47)+ice*1.45);
      float dd=length(fwidth(wind));
      float resolution=1.-smoothstep(.024,.116,dd);
      float frost=smoothstep(.419,.755,.57*ice+.43*gust);
      bool frozen=brash||(uLake.z>.1&&n.z>.982&&abs(grainPos.z-uLake.w)<.005);
      if(frozen){
        // 胶合处 vC 已经是同一深度的蓝冰。细白雪只随积厚与风向从底色上长出。
        float deep=1.-smoothstep(.38,.917,c.r);
        vec2 shift=V.xy/(1.+max(.0,V.z));
        float silt=ns(wind*1.74-shift*.52+gust*1.59);
        c=waterDye(c,(.094+.219*uWaterTone.a)*deep,1.);
        c*=.905+.092*gust+.087*silt;
        c=mix(c,vec3(.40,.743,.814),deep*smoothstep(.46,.91,ice)*.57);
        c=mix(c,vec3(.892,.954,.975),clamp(.39*frost+.35*(1.-deep),0.,.62));
        if(uCel<.5&&resolution>.0){
          float grain=ns(wind*21.);
          float travel=ns(wind*vec2(.924,1.56)+.3*gust);
          vec2 vein=cracks(wind*vec2(.309,.482)+.072*ice,dd*.392,gust);
          float fault=abs(fract(3.82*wind.y-.43*wind.x+travel*1.31)-.5);
          float h=1.-smoothstep(.005,.026+1.7*dd,fault);
          float split=h*smoothstep(.51,.71,travel)*smoothstep(.45,.84,gust);
          float density=(.063+.83*smoothstep(.28,.692,travel))*(.42+.49*smoothstep(.07,.67,ice))*(.3+.7*deep);
          c*=1.-vein.y*density*.113;
          c+=vec3(.331,.365,.325)*(vein.x*density+.354*split);
          float air=iceLens(wind*2.46-shift*.323,dd*2.46);
          air+=.64*iceLens(wind.yx*4.39-shift.yx*.614+3.37,dd*4.39);
          c+=vec3(.371,.411,.388)*air*deep*(.36+.64*gust);
          float grit=.082*(grain-.5)+.096*smoothstep(.689,.94,grain)*silt;
          c+=grit*(.24+.76*frost)*resolution;
        }
        float rim=pow(1.-clamp(dot(V,n),0.,1.),3.);
        c=mix(c,vec3(.701,.836,.912),rim*.54);
        emis=.079;
        if(brash){
          float bed=max(0.,grainPos.z-uLake.w);
          float grains=ns(wind*12.1+.91*gust);
          float blend=smoothstep(.001,.091+.057*ice,bed*(.63+gust*.37+grains*.76));
          vec3 powder=mix(vec3(.715,.842,.886),vec3(.927,.957,.958),gust);
          c=mix(c,powder*(.958+.065*gust+.067*(grains-.5)),blend);
          emis*=1.-blend;
        }
      }else{
        // 冰层沉积沿受压面缓慢倾斜，垂裂里收冷色。小气泡和雪雾只在近处参与明暗。
        vec2 plane=vec2(dot(grainPos.xy,vec2(.79,-.54))+.139*grainPos.z,
          dot(grainPos.xy,vec2(.151,.12))+.594*grainPos.z);
        float rush=ns(plane*vec2(2.416,.449)+ice*.711);
        vec2 slope=plane+.089*gust-.281*rush;
        float flow=ns(slope*vec2(1.167,6.38)+.344*ice);
        float edge=ns((plane+vec2(.083*gust,.038*flow))*vec2(5.421,.928));
        float lens=smoothstep(.597,.894,.476*ice+.293*flow+.231*rush);
        float rim=pow(1.-clamp(abs(dot(V,n)),0.,1.),3.);
        float opening=smoothstep(.13,.596,1.-c.r);
        c*=.875+.116*ice+.088*gust+.055*(flow-.5);
        c=mix(c,vec3(.315,.632,.721),.259*(1.-lens)*opening);
        c=mix(c,vec3(.891,.952,.972),.23*lens+.137*rim);
        if(resolution>.0&&uCel<.5){
          float drift=ns(slope*vec2(3.712,28.93)+edge*.546);
          float shatter=ns(plane*vec2(15.14,3.83)+flow*.286+drift*.191);
          float fracture=(1.-smoothstep(.0,.077,abs(edge-.496)))*smoothstep(.391,.729,shatter);
          float seam=smoothstep(.621,.84,.572*drift+.428*shatter);
          float fleck=ns(slope*63.72+shatter);
          c+=resolution*(vec3(.19,.208,.219)*(seam*.543+.541*fracture+.191*flow)+
            .049*(fleck-.61)+vec3(.097,.091,.06)*(shatter-.59));
        }
        emis=.042+.03*lens;
      }
    }
    #endif
    #if defined(SURFACE_CRAFT)
    else if(m==26){ // 砖：小块红砖
      float row= wall? grainPos.z/1.6 : grainPos.y/0.8; float r=floor(row); float t=(wall?hc:grainPos.x)/1.4+mod(r,2.0)*0.5; float id=h1(vec2(floor(t),r)); c*=0.84+0.24*id; if(fract(t)>0.85||fract(row)>0.8) c=mix(c,vec3(0.78,0.74,0.66)*c.r*1.3,0.55);
    } else if(m==27){ // 茅草
      float t=wall? hc*1.6 : (grainPos.x+grainPos.y)*1.2; c*=0.88+0.22*h1(vec2(floor(t),floor(grainPos.z/2.5))); if(fract(grainPos.z/2.5)<0.25) c*=0.75; }
    #endif
    #endif
    // 预热版在原网格上保留叶片轮廓、投影和光照。高频叶脉、盐斑与车体磨痕交给完整材质。
    #ifndef FIRST_VIEW
    #if defined(SURFACE_WILD)
    if(vLinen.z< -199.5&&vLinen.z> -203.5){
      vec2 uv=vLinen.xy;
      float x=abs(uv.x),v=uv.y,side=sign(uv.x);
      float detail=1.-smoothstep(.013,.091,length(fwidth(uv)));
      float b=(v-.106-x*(.031+.041*v)+.012*v*sin(v*14.+side))*11.86+.172*side;
      float vein=1.-smoothstep(.014,.072,x);
      float relief=.13*side+.063*cos(v*15.7);
      if(vLinen.z> -200.5){
        detail=1.-smoothstep(.012,.061,fwidth(v));
        vein+=.79*(1.-smoothstep(.024,.146,abs(fract(b)-.5)));
        relief+=.091*sin(6.28*b)+.039*sin(x*65.+3.*v);
      }else if(vLinen.z> -201.5){
        float f=(v-x*(.172+.056*v))*4.94+.196*side;
        vein+=.54*(1.-smoothstep(.004,.028,abs(fract(f)-.5)));
        relief+=.117*cos(floor(f)*18.+side)+.088*sin(f*6.28);
      }else if(vLinen.z> -202.5){
        float id=uv.x/max(.187,.209+.863*v)*3.61;
        vein=.527*(1.-smoothstep(.012,.081,abs(fract(id+.5)-.5)));
        relief=.138*sin(id*6.28)+.19*cos(floor(id+.5)*4.47);
      }else{
        float bough=sin(37.2*v-6.12*x+1.573*side);
        vein+=(1.-smoothstep(.01,.12,abs(bough)))*.43;
      }
      c=vC*(.831+.258*v+relief*(.59+.41*detail));
      c+=vec3(.175,.137,.046)*vein*detail*(1.-v*.732);
      c+=vec3(.066,.061,.019)*smoothstep(.687,1.43,x+.624*v);
      if(uSnow>.5&&vLinen.z> -200.5&&n.z>.02){
        // 雪只落在朝天的羽片上，沿小叶中肋一侧积起，保留暗色叶脉与折向下的枯梢。
        float lip=sin(6.28*b+.769*side);
        float down=ns(grainPos.xy*8.13+vec2(.16,-.21)*grainPos.z);
        float frost=.477*down+.196*n.z+.137*v+.097*detail*lip+.098*x+.069*vein*detail;
        float snow=smoothstep(.465,.716,frost)*smoothstep(.03,.441,n.z);
        vec3 crust=mix(vec3(.49,.612,.684),vec3(.921,.947,.912),clamp(frost+.143*lip*detail,0.,1.));
        c=mix(c,crust,.871*snow);
      }
    }
    // 沿叶轴排列的侧脉、花瓣的纤维、陶器釉线必须贴在曲面上。
    // 当一条纹路不足一个像素时衰减，不在远处和水晶球中跳动。
    if(vLinen.z< -187.5&&vLinen.z> -192.5){
      float x=abs(vLinen.x),p=vLinen.y;
      float shoot=p-.235*x+.012*sin(p*21.+vLinen.z);
      float stroke=sin(91.63*shoot)*.53+sin(119.54*shoot)*.47;
      float light=smoothstep(.347,1.1,p+.326*x);
      float detail=1.-smoothstep(.017,.148,length(fwidth(vLinen.xy)));
      c=mix(c*vec3(.726,.787,.779),c*vec3(1.218,1.147,.862),light);
      c*=1.+.263*detail*stroke+.079*cos(p*23.4+x*4.);
      c=mix(c,c*vec3(1.13,.853,.693),.417*(1.-smoothstep(.006,.038,x))*(1.-p));
    }
    #endif
    #if defined(SURFACE_CLIFF)
    if(vLinen.z< -192.9&&vLinen.z> -193.1&&m==28&&uCel<.5){
      // 苔被随石面与接水缝蔓延。水面附近被反复冲刷，先褪成湿黑色，
      // 斜上面才有绒苔，崖壁留下薄土层和根系下方的渗水暗线。
      vec3 rockAt=grainPos;
      float rise=rockAt.z-uLake.w;
      vec2 line=vec2(dot(rockAt.xy,vec2(.811,.614)),.511*rockAt.z+.053*rockAt.x-.064*rockAt.y);
      vec2 ground=rockAt.xy*mat2(.793,.609,-.609,.793);
      float tufts=ns(.871*ground+.261*line),pool=ns(1.941*line+.824*tufts);
      vec2 grain=line+vec2(.151*pool,.074*pool+.129*tufts);
      float stain=ns(grain*vec2(7.1,1.49)+tufts*3.133);
      float speck=ns(grain*14.187+pool*1.214);
      float sharp=1.-smoothstep(.016,.094,length(fwidth(grain)));
      float band=fract(1.271*grain.y+tufts*.806+pool*.183+speck*.043);
      float shelf=1.-smoothstep(.013,.073,abs(band-.436));
      float pen=smoothstep(.27,.68,.681*pool+.24*stain+.226*tufts);
      float moss=.294*tufts+.479*pool+.157*stain+.128*speck+.434*max(0.,n.z)-.17;
      float wet=1.-smoothstep(.281,1.918,rise+.61*(tufts-.5)+.47*(stain-.5));
      float clump=smoothstep(.452,.679,moss)*(1.-.846*wet)*(1.-.712*uSnow);
      vec3 cold=c*vec3(.647,.749,.809);
      vec3 stone=mix(c,cold,.862*wet+.232*(1.-stain));
      vec3 cover=c*mix(vec3(.583,.647,.484),vec3(.913,1.011,.655),smoothstep(.39,.748,moss));
      c=mix(stone,cover,.717*clump);
      c*=1.-.136*shelf*pen*sharp+.152*(speck-.5)*sharp+.165*(pool-.5);
    }
    #endif
    #if defined(SURFACE_WILD)
    if(vLinen.z< -176.9&&vLinen.z> -179.1){
      float rib=abs(vLinen.x),fine=1.-smoothstep(.183,1.2,fwidth(vLinen.x));
      float line=1.-smoothstep(.074,.273,rib);
      float vein=sin(vLinen.y*28.+vLinen.x*6.91);
      if(springPool&&inWater){
        // 叶心透一点暖光，留深色的柄和下层枝条。近处的双线不能变成整株亮边。
        float soft=1.-smoothstep(.059,.36,rib);
        float gleam=.512*soft+.114*vein+.214*pow(rib,3.);
        c+=vec3(.159,.143,.067)*fine*gleam;
      }else{
        // 水下不画整根荧光描边。叶芯透出浅黄，次脉从两侧向中部隐去。
        float bow=vLinen.y,ridge=(1.-smoothstep(.14,.493,rib))*.37;
        float speck=sin(bow*49.12-rib*3.106+.52*vein);
        c+=vec3(.161,.148,.069)*fine*(.62+.38*bow)*(.429*line+ridge+.117*vein+.062*speck);
        c*=1.-.056*fine*pow(rib,3.);
      }
    }
    #endif
    #if defined(SURFACE_CRAFT) || defined(SURFACE_WILD)
    if(vLinen.z< -255.5&&vLinen.z> -259.5){
      vec2 st=vLinen.xy;
      vec2 px=fwidth(st);
      float visible=1.-smoothstep(.052,.229,max(px.x,px.y));
      float x=abs(st.x),y=clamp(st.y,0.,1.);
      float edge=smoothstep(.86,.997,x);
      float mid=1.-smoothstep(.009,.047+px.x,x);
      if(vLinen.z> -257.5){
        float base=sin(3.14159265*y);
        float hue=ns(st*vec2(1.74,4.8));
        float curl=st.x*.073+st.x*st.x*.163;
        float bend=st.y-.169*x*x-.021*x+.018*st.x;
        float strand=vLinen.z> -256.5?bend*6.1+.27:(st.x-.109*curl)*4.078+st.y*.28;
        float d=abs(fract(strand)-.5);
        float branch=1.-smoothstep(.009,.049+min(.078,fwidth(strand)),d);
        float dim=clamp(max(px.y*9.,px.x*4.),0.,1.);
        float web=branch*smoothstep(.059,.15,x)*(1.-smoothstep(.62,.889,x))*(1.-dim);
        float sap=mid*(.258-.107*y)+.147*web*base+.072*edge;
        vec3 green=c*mix(vec3(.792,.856,.922),vec3(1.026,1.02,.909),hue);
        green+=vec3(.71,.788,.328)*sap;
        green+=vec3(.054,.069,.021)*base*(.52+.48*st.x);
        c=mix(c,green,visible);
      }else if(vLinen.z> -258.5){
        float f=st.x*(7.63+.573*st.y)+.36*st.y*st.y+.57*ns(vec2(2.27*st.x,.81*st.y));
        float lines=sin(6.283185*f+.28*sin(12.*st.x));
        float grain=ns(vec2(st.x*18.,st.y*3.27));
        float fine=1.-smoothstep(.071,.52,fwidth(f));
        float sunlit=y*y*(.061+.011*lines*fine+.093*edge);
        float rim=1.-smoothstep(.001,.027+px.y,1.-y);
        vec3 petal=c*(.929+.124*grain+.051*mid+.019*lines*fine);
        petal=mix(petal,vec3(1.,.916,.736),sunlit+.382*rim);
        petal*=1.-.104*(1.-y)*x;
        c=mix(c,petal,visible);
      }else{
        // 施釉时转盘的横向浅沟、露胎的釉滴边和铁斑。
        float k=ns(vec2(st.x*12.,st.y*4.6));
        float wheel=sin(st.y*155.+1.5*k)*(1.-smoothstep(.012,.041,px.y));
        float fleck=smoothstep(.834,.971,ns(st*vec2(124.,56.)))*(1.-smoothstep(.003,.019,px.x));
        float slip=1.-smoothstep(.0,.019+px.y,abs(y-.634-.053*k));
        c*=1.+visible*(.024*wheel+.114*(k-.5)-.217*fleck+.122*slip);
      }
    }
    #endif
    #if defined(SURFACE_CRAFT)
    // 潮汐线。磨痕跟着实物移动，坐垫和扶手顺着使用方向变亮。通道与窗下保留原漆的宽度不同。
    // 这些标号只在轨道实物上使用。未走近、未进站时跳过细节开销。
    #ifndef TRANSPARENT_PASS
    if(mounted&&vM>=260192.&&vM<260736.){
      int obj=int(floor((vM+.5)/32.));
      bool station=obj==8131,cabin=obj==8132,coach=obj==8133;
      vec3 p=vec3(grainPos.x,abs(grainPos.y),grainPos.z);
      vec2 uv=wall?vec2(hc,p.z*.408):grainPos.xy;
      if((m==2||m==17||m==12)&&p.z<16.){
        float grain=ns(uv*vec2(1.56,12.62));
        float weather=ns(uv*.961+grain*.148),fine=ns(uv*vec2(17.,36.)+weather*4.91);
        float rough=(weather-.5)*.314+(fine-.5)*.182+(grain-.5)*.163;
        bool deck=n.z>.72&&abs(p.z-2.85)<.028;
        if(deck&&(station||coach)){
          // 旧站台有两道偏磨，进门和走去长椅在转角汇合。车厢里最亮的是过道以及折去门边的圆弧。
          float path=station?min(.87*abs(p.x-.21*sin(p.y)),length(vec2(max(0.,abs(p.x+3.292)-2.88),p.y-5.84-.22*cos(p.x)))) :
            min(p.y,abs(p.x)*.84);
          float travel=1.-smoothstep(.192,1.32,path+rough);
          float covered=station?smoothstep(5.721,7.241,p.y)*smoothstep(2.,3.2,-p.x):1.;
          float salt=station?(1.-covered)*smoothstep(.28,.915,weather-.22*rough):0.;
          float bare=smoothstep(.32,.586,grain*.753+rough*.921)*travel;
          float shade=station?smoothstep(6.856,8.593,p.y)*smoothstep(2.214,3.153,abs(p.x)):smoothstep(1.397,2.49,p.y);
          vec3 honey=station?vec3(.75,.638,.491):vec3(.759,.582,.372);
          c*=1.+rough*.25+.084*travel-.047*covered-.162*shade;
          c=mix(c,honey,(.067+.217*bare)*travel);
          c=mix(c,vec3(.697,.717,.669),.167*salt);
          c=mix(c,c*vec3(.728,.827,.723),shade*smoothstep(.26,.714,weather+rough));
          float polish=bare*pow(1.-abs(dot(n,V)),2.);
          c+=.076*polish*mix(uSkyBot,uSkyTop,.36);
        }else if((cabin||station||coach)&&p.z>3.3){
          float arm=1.-smoothstep(.134,.646,abs(p.z-(coach?5.10:5.38))+.193*rough);
          float rail=arm*smoothstep(.327,.814,abs(n.z));
          float chip=smoothstep(.683,.829,weather+rough);
          float rub=rail*(.38+.62*smoothstep(.23,.81,grain+rough));
          c=mix(c,m==12?vec3(.804,.665,.453):vec3(.723,.581,.412),.358*rub);
          c=c*(1.+.257*rough-.116*chip)+.063*rub;
          if(m==12&&p.z<5.2){
            float runoff=ns(uv*vec2(16.,.58)+fine*.233);
            c=mix(c,vec3(.319,.419,.388),.191*chip*smoothstep(.35,.783,runoff));
          }
        }
      }
      if(m==11&&(obj>=8140||station&&p.x< -3.8&&p.z<4.2)){
        float f=ns(uv*vec2(3.24,4.817)),w=ns(uv*vec2(11.62,10.3)+.227*f);
        float rubbed=smoothstep(.336,.958,n.z)*(.423+.577*f);
        c=mix(c,vec3(.882,.761,.587),.263*rubbed);
        c*=.973+.064*w;
      }
    }
    #endif
    #endif
    #endif
    // 路灯用同一片有色玻璃。灯芯白天隔着磨砂内壁，在暮色里才压过沿边的天空倒影。
    // 只用灯的交互编号，避免改变室内烛火、海面引导灯和门窗的强度。
    if(m==6&&vM>=17605.5&&vM<17702.5){
      float warm=smoothstep(.0,.93,uLit);
      float facing=clamp(dot(n,V),0.,1.);
      float lip=pow(1.-facing,2.21);
      vec3 ray=reflect(-V,n);
      float shine=smoothstep(.85,1.,dot(ray,normalize(vec3(.513,-.746,.336))));
      vec3 glass=mix(c*vec3(.932,.851,.784),mix(uSkyBot,uSkyTop,.27+.51*abs(ray.z)),.131+.477*lip);
      glass+=vec3(.106,.122,.135)*shine*(.29+.71*facing);
      c=mix(glass,c,warm);
      emis=mix(.299+.135*facing,.93+.07*facing,warm);
    }
    // 第一人称：离得远、一个像素盖住好几格花纹时，花纹（草点、木板缝、石缝、墙纸点……）慢慢淡成底色，不在像素间跳来跳去闪
    if(m!=5 && m!=6 && m!=10){ float wpp=max(length(dFdx(grainPos)),length(dFdy(grainPos))); c=mix(c, vC*0.98, smoothstep(0.18,0.6,wpp)); }
    // 水下。大面斑驳与细小沉积分别取样；磨蚀和水藻只附着在浸没的建筑硬面上。
    // 文脉连续的节理。坐标取自世界，浅坡积沙，朝上坡面蓄苔。
    // 两种纹理按真实坡度混合，低密度地形也不会在整格处变材质。
    #ifndef TRANSPARENT_PASS
    #if defined(SURFACE_CLIFF) || defined(SURFACE_GROUND)
    // 港镇坡地的积雪按同一张地形的连续法线退去，屋瓦雪、其余目的地和普通草地保持各自的规则。
    bool snowbank=m==14&&abs(vLinen.z+230.5)<.51&&uCoast>2.5;
    if(!groveSurface && !springShore && uCel<.5 && (m==7||m==4||m==28||snowbank)){
      float rock=m==28?1.:1.-smoothstep(.56,.92,abs(n.z));
      #if defined(SURFACE_GROUND) && !defined(FIRST_VIEW)
      // 近身踏雪的坡壁透出细碎的石英断口。远处保留大斜纹，抑制转身时的闪烁。
      if(snowbank&&rock>.01){
        vec2 chip=vec2(dot(grainPos.xy,vec2(.727,.558))-.076*grainPos.z,dot(grainPos.xy,vec2(-.083,.367))+.412*grainPos.z);
        float grit=1.-smoothstep(.015,.063,length(fwidth(chip)));
        if(grit>.001){
          float dust=ns(chip*4.47),lobe=ns(chip*13.7+.539*dust),p=ns(chip*51.33+.882*lobe);
          float edge=1.-smoothstep(.01,.15,abs(.67*lobe+.33*p-.384));
          c*=1.+rock*grit*(.224*(dust-.45)+.346*(p-.5)+.292*(lobe-.47)-.158*edge);
        }
      }
      #endif
      if(rock>.001){
        #if defined(SURFACE_CLIFF) && !defined(FIRST_VIEW)
        int groundType=m;
        #else
        int groundType=7;
        #endif
        ${PP.COAST_STONE?'c=rockDye(c,grainPos,n.z,rock,groundType,inWater,mounted,uOffshore.y,uSnow,abs(vLeaf+32.)<.5||(!mounted&&!inWater&&grainPos.z<-4.&&length(grainPos.xy-24.)>25.));':''}
      }
    }
    #endif
    #ifndef FIRST_VIEW
    #if defined(SURFACE_CRAFT)
    if(vLinen.z< -197.5&&vLinen.z> -198.5&&uCel<.5){
      vec3 tree=grainPos*vec3(1.,1.,.40812);
      // 细裂按木纤维延伸。水位以上有一圈留湿的暗褐，向阳面有零星灰白壳状地衣。
      vec2 p=vec2(tree.x-tree.y*.786,tree.z+tree.x*.33+.429*tree.y);
      float split=ns(p*3.26);
      float knot=ns(p*8.9+.45*split);
      float warp=split*.177+knot*.04;
      vec2 q=vec2(p.x+warp,p.y+.121*split);
      float thread=ns(q*vec2(47.,7.72)+knot*.147);
      float rind=ns(q*vec2(14.61,3.644)+thread*.24);
      float scab=ns(p*26.7+thread*.73);
      float fine=1.-smoothstep(.011,.067,length(fwidth(p)));
      float low=1.-smoothstep(.29,.495,rind*.783+thread*.275);
      float lichen=smoothstep(.526,.769,.58*knot+.328*scab+.163*thread)*smoothstep(.308,.657,split);
      float scale=ns(q*vec2(32.36,24.06)+.341*scab);
      lichen*=smoothstep(.331,.756,scale+.171*knot)*smoothstep(.083,.446,vW.z-uLake.w+.157*scab);
      c=vC*(.717+.369*split+.237*(knot-.316)+.366*(rind-.382)+fine*(.489*(thread-.47)-.281*low));
      c=mix(c,vec3(.602,.653,.546),lichen*.86*(.49+.51*fine));
      c*=.617+.379*smoothstep(-.137,.773,vW.z-uLake.w-.387*scab);
    }
    #endif
    #ifdef SURFACE_GROUND
    // 岸带蕨丛下有湿润的叶土。只传根到外圈的比例，越出融雪边时完全回到同一片草地或积雪。
    if(abs(vLinen.z+229.)<.05){
      vec2 q=grainPos.xy;
      float sap=ns(q*16.06+.237*grainPos.z);
      float crumb=ns(q*48.81+.781*sap);
      float dust=1.-smoothstep(.006,.043,length(fwidth(q)));
      float fade=vLinen.x;
      float rim=fade+.436*(sap-.492)+.271*dust*(crumb-.554);
      vec3 peat=mix(vec3(.237,.194,.143),vec3(.512,.411,.258),.421*sap+.579*crumb);
      float trace=1.-smoothstep(.123,.892,rim);
      float pore=smoothstep(.615,.848,crumb+.1*sap-.064*rim);
      vec3 moss=mix(peat,vec3(.418,.457,.246),.657*sap);
      vec3 bed=uSnow>.5?peat:moss;
      bed*=.637+.417*smoothstep(.003,.316,fade)+.521*(sap-.527)+.52*dust*(pore-.228);
      float border=smoothstep(.33,.612,rim)*(1.-smoothstep(.611,.951,rim));
      c*=1.-border*.123;
      c=mix(c,bed,trace*(1.-smoothstep(.457,.854,fade)));
    }
    #endif
    #if defined(SURFACE_GROUND) || defined(SURFACE_CLIFF)
    // 北泉三种表皮由建模器按材质写入。-995/-993 是裸岩和绒苔，-994 是湿土或积雪。
    // 只为能收到该类表面的程序编译相应的分支，整幅单遍仍保留三种画法。
    if(vLinen.z< -194.5&&vLinen.z> -197.5&&uCel<.5){
      vec3 p=grainPos*vec3(1.,1.,.40812);
      vec2 a=vec2(.779*p.x-.641*p.y,.423*p.x+.526*p.y+.831*p.z);
      vec2 strata=vec2(.721*p.x+.638*p.y-.437*p.z,p.z+.13*p.y-.154*p.x);
      float span=ns(a*1.61);
      float b=ns(a*4.891+span*.78);
      float ridge=ns(strata*vec2(1.46,4.67)+vec2(span,b)*.286);
      float chip=ns(a*13.6+vec2(b,-ridge)*1.612);
      float grit=ns(a*44.1+chip*1.463);
      float fine=1.-smoothstep(.009,.049,length(fwidth(a)));
      float small=1.-smoothstep(.003,.016,length(fwidth(a)));
      float rough=(.232*(span-.5)+.259*(b-.5)+.363*(chip-.5)*fine+.31*small*(grit-.5));
      float rise=vW.z-uLake.w;
      #ifdef SURFACE_CLIFF
      if(vLinen.z> -195.5){
        // 左右裂隙和一组斜层理。水位变动留下窄而不齐的暗带。
        float line=(strata.y+.104*b+.037*chip*fine+.188*span)*5.72;
        float grain=fract(line);
        float open=(1.-smoothstep(.023,.105,abs(grain-.382)))*smoothstep(.292,.643,ridge+.211*b);
        float bevel=(1.-smoothstep(.024,.126,abs(grain-.51)))*smoothstep(.35,.794,b*.33+ridge);
        float cleft=ns(vec2(a.x*3.471+a.y*1.535+chip*.25,strata.y*1.153+span*.77));
        float fissure=(1.-smoothstep(.008,.032,abs(cleft-.531)))*smoothstep(.491,.771,.692*b+.311*span);
        float lip=rise-.068-.22*b-.102*chip;
        float wet=1.-smoothstep(-.038,.184,lip);
        float salt=smoothstep(.633,.752,.732*chip+.174*grit+.122*ridge)*smoothstep(.289,.721,b);
        c=vC*(1.066+rough+.257*(ridge-.5)+(.166*bevel-.328*open-.41*fissure)*fine);
        c=mix(c,vec3(.69,.644,.544),.627*salt*fine);
        c=mix(c,c*vec3(.47,.499,.567)+vec3(.016,.017,.023),.956*wet);
        c+=vec3(.082,.087,.083)*smoothstep(.64,.83,chip+.198*grit)*wet*fine;
        c+=vec3(.033,.026,.018)*smoothstep(-.016,.046,lip)*(1.-smoothstep(.057,.197,lip));
        // 同一条灰白石英脉从石肩绕到侧面，靠近才分辨细小矿孔。
        // 取两组不平行的投影，陡壁和近水面避免被拉成一片长条。
        vec2 q=vec2(p.x+.41*p.y+.69*p.z,.69*p.x-.79*p.y-.37*p.z);
        vec2 bed=vec2(.82*p.x-.44*p.y+.23*p.z,.418*p.x+.32*p.y+.765*p.z);
        float samp=length(fwidth(p));
        float body=1.-smoothstep(.018,.082,samp);
        float narrow=1.-smoothstep(.0041,.021,samp);
        float pore=1.-smoothstep(.0018,.0061,samp);
        float fault=ns(bed*vec2(.97,2.73)+.594*span);
        float facet=ns(q*vec2(6.94,8.117)+vec2(.443*span,.393*fault));
        float echo=ns(bed*vec2(20.91,28.142)+.42*facet);
        float silt=ns(q*67.8+echo*.756);
        float flake=ns(bed*189.13+.63*silt);
        float edge=strata.y+.141*span+.026*b+.012*echo*narrow+.0038*(flake-.5)*pore;
        float band=abs(fract(3.13*edge+.066*fault)-.678);
        float flow=smoothstep(.331,.718,fault*.53+b*.24+facet*.23);
        float hair=1.-smoothstep(.002,.014+.032*samp,band);
        float chipped=1.-smoothstep(.018,.066,abs(facet-.576+.141*echo));
        float worn=smoothstep(.398,.787,.328*span+.218*facet+.31*b+.159*chip);
        float clay=smoothstep(.66,.846,.417*facet+.368*ridge+.26*echo);
        float hole=1.-smoothstep(.194,.31,.534*silt+.321*flake+.171*echo);
        float mica=smoothstep(.689,.884,.463*flake+.227*silt+.321*echo);
        c*=1.+body*(.157*(facet-.517)+.139*(echo-.483)-.119*chipped*worn);
        c*=1.+narrow*(.144*(silt-.479)-.069*(1.-flow)*chipped);
        c*=1.+pore*(.128*(flake-.513)-.215*hole);
        c=mix(c,vec3(.674,.588,.462),body*.218*clay);
        c+=vec3(.169,.142,.084)*(pore*.547*mica+hair*flow*narrow*.772);
        c*=mix(vec3(1.),vec3(.779,.847,.913),wet*.41);
      }else
      #endif
      #ifdef SURFACE_GROUND
      if(vLinen.z> -196.5){
        // 脚下的砂先随泉水变深，再沿背湿面留一小段铁锈色。沙砾落在
        // 地面投影，崖壁另起一条石理，不能把浅滩整个拽成向下的条纹。
        vec2 sand=p.xy+vec2(.121,-.162)*p.z;
        vec2 lo=mat2(.818,.575,-.575,.818)*sand;
        float wash=ns(sand*vec2(2.268,1.619)+.673*span);
        float germ=ns(lo*5.512+vec2(wash,ridge)*.764);
        float cloud=ns(sand*14.076+vec2(germ,chip)*1.163);
        float grit=ns(lo*61.53+vec2(germ,cloud)*.412);
        float split=ns(sand*99.381+vec2(chip,grit)*.768);
        float crisp=1.-smoothstep(.0038,.016,length(fwidth(p)));
        float iron=smoothstep(.513,.751,.436*chip+.27*germ+.217*cloud+.154*grit)*fine;
        float pocks=(1.-smoothstep(.163,.282,.741*grit+.246*cloud))*fine;
        float shallow=1.-smoothstep(.058,.851,rise+.267*(germ-.5)+.195*(cloud-.5));
        vec3 dry=vC;
        if(uSnow>.5&&m==14)dry=mix(vec3(.371,.303,.246),vec3(.584,.529,.421),wash);
        float shore=.905+.162*(ridge-.4)+.197*germ+.161*(cloud-.553);
        c=dry*shore*(1.+.201*fine*(grit-.5)+.216*crisp*(split-.46));
        c=mix(c,vec3(.388,.301,.201),iron*.33);
        c*=1.-.271*pocks-.327*shallow;
        c+=vec3(.119,.122,.128)*smoothstep(.791,.935,.651*grit+.456*split)*crisp;
        c+=vec3(.048,.031,.014)*(1.-smoothstep(.073,.248,abs(rise-.291-.079*germ)))*fine;
        if(n.z>.441){
          float nest=smoothstep(.335,.77,.34*span+.479*wash+.211*germ);
          c=riverShingle(c,sand*3.721+vec2(.764,11.831),vec2(.427,-.822),
            .369+.571*nest,.136,.701*smoothstep(.458,.923,n.z)*fine*(.473+.527*nest));
        }
      }
      #ifdef SURFACE_CLIFF
      else
      #endif
      #endif
      #ifdef SURFACE_CLIFF
      {
        // 积着细流的绒苔有深色基部，向阳的一侧有断续的绒头。
        vec2 slope=vec2(strata.x+a.y*.6,p.z*.885-.61*a.x);
        float fleece=ns(slope*10.67+chip*.92+.76*grit);
        float soft=ns(slope*26.08+chip);
        float bloom=ns(vec2(slope.x*.862,slope.y)*85.84+vec2(fleece,soft)*.47);
        float head=ns(a*26.39+b+chip*.912);
        float spore=smoothstep(.572,.883,head*.78+fleece*.351)*fine;
        float hole=smoothstep(.712,.819,.667*soft+.368*b)*fine;
        float tuft=.635+.419*fleece+.163*head+.317*rough;
        c=mix(vC*vec3(.848,.956,.871),vC*vec3(1.08,1.,.93),fleece)*tuft;
        c+=vec3(.126,.141,.055)*spore*soft;
        c+=vec3(.167,.155,.083)*small*smoothstep(.535,.917,bloom+.124*grit);
        c*=.734+.285*smoothstep(.047,.668,n.z+.134*chip)-.256*hole;
      }
      #endif
      if(uSnow>.5&&rise>.021&&vLinen.z> -196.5){
        // 雪在同一条崖肩上变薄，迎风陡面、落水点和脚下浅沙留出融雪的湿边。
        vec2 shore=p.xy+vec2(.136,-.173)*p.z;
        vec2 q=mat2(.791,.613,-.613,.791)*shore;
        float bank=ns(q*vec2(.784,1.769)+.49*b);
        float lees=ns(shore*vec2(4.11,6.528)+.783*bank+.528*span);
        float spark=ns(shore*89.461+vec2(grit,chip)*1.128);
        float feather=.46*bank+.211*lees+.179*span+.111*chip+.039*grit;
        float trail=1.-smoothstep(.214,1.471,abs(p.x-24.973-.129*sin(p.y*4.36))+.214*(p.y-8.7)*(p.y-8.7));
        float fall=1.-smoothstep(.22,1.33,length((p.xy-vec2(29.53,3.842))*vec2(.89,1.142)));
        float sediment=vLinen.z< -195.5?1.:0.;
        float carry=smoothstep(.291,.923,n.z+.061*n.y);
        float chill=smoothstep(.068,1.18,rise+.529*(feather-.5));
        float flakes=ns(q*vec2(23.618,31.4)+vec2(b,chip));
        float stripe=ns(q*vec2(4.122,8.39)+.575*chip);
        float edge=.746*chill+.389*(carry-.68)+.859*(feather-.512);
        edge+=.191*(flakes-.5)*fine+.291*(stripe-.481);
        edge-=trail*(.357+.112*sediment)+fall*.527;
        // 石肩接近水面时更易消融。阴坡上露出相连的深色层理与风蚀孔。
        edge+=.461*(lees-.516)*fine+.228*(chip-.453)*fine;
        edge-=(1.-sediment)*(.226*(1.-smoothstep(.33,1.72,rise))+.194*(1.-carry));
        float dust=smoothstep(.446,.842,edge);
        float thaw=smoothstep(.175,.491,edge)-dust;
        vec3 frost=mix(vec3(.589,.668,.731),vec3(.897,.932,.967),.639*carry+.228*bank+.128*lees);
        frost*=.951+.072*(chip-.351)+.124*small*(spark-.5)+.117*(lees-.47);
        float lip=(1.-smoothstep(.022,.148,abs(edge-.661)))*clamp(chill,.0,1.);
        frost+=vec3(.084,.065,.033)*lip;
        frost*=1.-.129*(1.-smoothstep(.383,.977,carry))*(1.-sediment);
        frost*=1.+fine*(.238*(flakes-.511)+.146*(grit-.5)+.122*(ridge-.5));
        c=mix(c,c*vec3(.654,.702,.741)+vec3(.057,.072,.095),thaw);
        c=mix(c,frost,dust);
      }
    }
    #endif
    #endif
    #if defined(SURFACE_CLIFF) || defined(TERRACE)
    // 泉水向西冲开浅沟。斜面只见岩理，缓处的浅沙裹住卵石，细藻聚在背流侧。
    // 按世界坐标排列，陡坡和洞底共享一条不规则的冲刷线。
    if(springFloor&&uCel<.5){
      vec3 p=grainPos*vec3(1.,1.,.40812);
      vec2 shelf=vec2(.854*p.x-.411*p.y+.311*p.z,.432*p.x+.712*p.y+.524*p.z);
      vec2 slope=vec2(.875*p.x+.44*p.y-.37*p.z,p.z+.137*p.x-.323*p.y);
      vec2 seam=vec2(-.664*p.x+.221*p.y+.807*p.z,.474*p.x+.866*p.y-.049*p.z);
      vec2 flow=vec2(-.882,.471);
      float footprint=length(fwidth(p));
      float ribs=1.-smoothstep(.027,.118,footprint);
      float tips=1.-smoothstep(.012,.058,footprint);
      float filigree=1.-smoothstep(.003,.017,footprint);
      float bay=ns(shelf*.583);
      float span=ns(p.xy*vec2(.771,1.267)+vec2(.463*bay,.177*bay));
      float wash=.611*ns(slope*vec2(1.17,3.67)+.73*bay)+.389*ns(seam*3.56+bay);
      float rock=.68*ns(shelf*vec2(4.872,5.17)+.361*wash)+.32*ns(seam*6.311+.67*span);
      #ifdef FIRST_VIEW
      // 先着主岩脉和光照范围内受水流淘洗的浅沙。细裂、颗粒、沉积纹由岩层程序接手。
      float crown=smoothstep(.37,.919,n.z+.159*(rock-.47));
      float activeFlow=ns(vec2(dot(p.xy,flow)*.527,dot(p.xy,flow.yx)*1.29)+span*.423);
      vec3 shelfC=mix(vec3(.263,.308,.337),vec3(.534,.547,.486),smoothstep(.247,.79,.373*bay+.374*rock+.334*wash));
      float fresh=smoothstep(.221,.847,.637*activeFlow+.359*span);
      vec3 clay=mix(vec3(.417,.393,.311),vec3(.842,.744,.528),fresh);
      c=mix(vC*.811+shelfC*.226,shelfC,.593);
      c=mix(c,clay,crown*(.414+.538*fresh))*(.948+.131*rock);
      float weeds=smoothstep(.428,.683,.413*activeFlow+.291*bay+.42*rock-.152*wash);
      c=mix(c,mix(vec3(.139,.253,.222),vec3(.409,.524,.278),rock),weeds*(.352+.461*crown));
      #else
      float shard=ns(seam*vec2(32.53,21.214)+rock*.948);
      float chip=.534*ns(slope*vec2(14.727,23.6)+.717*rock)+.466*shard;
      float grit=ns(seam*61.571+vec2(rock,bay)*1.17);
      float gravel=.483*ns(shelf*37.938+vec2(wash,chip)*.472)+.517*grit;
      float sand=.483*ns(shelf*110.72+gravel*.257)+.517*ns(slope*114.216+chip*.871);
      float crown=smoothstep(.37,.919,n.z+.241*(chip-.41)+.159*(rock-.47));
      float channel=ns(vec2(dot(p.xy,flow)*.527,dot(p.xy,flow.yx)*1.29)+span*.423);
      float exposed=smoothstep(.247,.79,.373*bay+.374*rock+.334*wash);
      vec3 shelfC=mix(vec3(.263,.308,.337),vec3(.534,.547,.486),exposed);
      float tooth=smoothstep(.219,.289,abs(chip-.438))*(.266+.734*span)*ribs;
      // 沉积岩上的细裂自然断开，避开贯穿整个池壁的等距横线。
      float fissure=abs(.486-.64*ns(slope*vec2(4.327,9.212)+.733*rock)-.296*wash-.103*grit);
      float crack=(1.-smoothstep(.014,.045,fissure))*smoothstep(.474,.623,chip*.62+.433*rock);
      shelfC*=.927+.202*wash+.119*tooth-.194*crack*ribs+.132*shard*tips-.066*tips;
      float fresh=smoothstep(.221,.847,.637*channel+.359*span);
      vec3 clay=mix(vec3(.417,.393,.311),vec3(.842,.744,.528),fresh);
      float rift=.5+.5*sin((dot(p.xy,flow.yx)+.14*bay)*26.89+2.617*span+.316*rock);
      float rust=smoothstep(.617,.787,.388*wash+.174*chip+.438*rock);
      clay*=1.+ribs*(.117*(rift-.61)+.131*(chip-.478));
      c=mix(vC*.811+shelfC*.226,shelfC,.593);
      c=mix(c,clay,crown*(.414+.538*fresh));
      c*=.948+.131*rock+.247*(gravel-.512)*tips+.259*(sand-.519)*filigree;
      c=mix(c,vec3(.611,.411,.273),rust*tooth*.586);
      float weeds=smoothstep(.428,.683,.413*channel+.291*bay+.261*chip+.159*shard-.152*wash);
      float depth=uLake.w-vW.z;
      weeds*=1.-.411*smoothstep(9.5,17.54,depth);
      vec3 velvet=mix(vec3(.139,.253,.222),vec3(.409,.524,.278),.581*rock+.419*gravel);
      c=mix(c,velvet,weeds*(.352+.461*crown));
      float field=smoothstep(.41,.897,rock*.273+channel*.376+.391*span);
      float flatBed=smoothstep(.674,.953,min(n.z,vLinen.x));
      float drift=flatBed*ribs*smoothstep(.248,.701,.723*field+.511*rock);
      if(drift>.01){
        vec2 q=p.xy+vec2(.091*span,.05*wash);
        c=riverShingle(c,q*1.34,flow,field,weeds,drift*.651);
        c=riverShingle(c,mat2(2.041,1.955,-1.955,2.041)*q+vec2(6.21,14.86),flow,.78*field+.391*chip,weeds,drift*tips*.767);
      }
      c+=ribs*.141*vec3(.962,.817,.627)*smoothstep(.716,.896,shard*.6+gravel*.4);
      #endif
    }
    // 抬头能读到竖向渗水与斜层相交，低头能沿亮土、钙斑和苔沿辨认脚下的路。
    // 岩棚内不叠加海岸盐粒。所有密纹按像素足迹逐级淡出。
    if(groveSurface&&uCel<.5){
      vec3 p=grainPos*vec3(1.,1.,.40812);
      vec2 uv=vec2(.907*p.x-.422*p.y,.422*p.x+.907*p.y);
      vec2 bed=vec2(uv.x+.481*uv.y+.113*p.z,p.z+.204*uv.y-.141*uv.x);
      float patchA=ns(uv*.544+p.z*.246);
      float lump=ns(uv*.914+bed*.478+patchA*.416);
      float clay=ns(uv*2.579+bed*1.677+lump*.617);
      vec2 grain=vec2(uv.x-.387*uv.y+.192*p.z,bed.y+.811*uv.y);
      float crust=ns(grain*9.37+clay*.778);
      float pixel=length(fwidth(p)),detail=1.-smoothstep(.017,.103,pixel);
      float dust=ns(grain*31.43+.41*crust);
      float small=1.-smoothstep(.002,.043,pixel);
      float bump=.099*(patchA-.5)+.111*(clay-.5)+.112*(crust-.5)*detail+.093*(dust-.5)*small;
      // 同一扇面从砂砾到岩壁逐顶点换色。两端纯色，不让潮痕沿三角边切出锯齿。
      float exposed=clamp(-vLinen.z-218.,0.,1.);
      float stoneMix=exposed+exposed*(1.-exposed)*(.78*(lump-.5)+.54*(clay-.5));
      if(stoneMix<1.){
        float tread=smoothstep(.187,.868,vLinen.x+.413*(lump-.5)+.223*(clay-.5)+.122*(crust-.5)*detail);
        float seep=vLinen.y;
        float rim=1.-smoothstep(.264,.83,abs(.43-vLinen.x+.242*(lump-.5)));
        float dry=clamp(.288*lump+.698*patchA+.171*(clay-.5)-.131*seep,0.,1.);
        float moss=(1.-tread)*smoothstep(.209,.68,.293*clay+.649*lump+.141*crust+.134*seep);
        vec3 loam=mix(vec3(.302,.247,.209),vec3(.622,.512,.336),dry);
        vec3 floorTint=mix(loam,mix(vec3(.249,.289,.188),vec3(.464,.529,.311),dry),moss);
        vec3 sand=mix(vec3(.452,.395,.328),vec3(.658,.589,.461),dry);
        c=mix(floorTint,sand,tread);
        float worn=smoothstep(.674,.877,clay*.58+lump*.298+.134*crust)*(.51+.49*tread);
        c=mix(c,vec3(.714,.662,.542),.405*worn);
        float scale=smoothstep(.718,.868,.762*dust+.367*crust)*small;
        c=c*(.977+bump*1.43-.216*seep+.058*tread+.037*rim);
        c+=.37*scale*mix(vec3(.125,.161,.037),vec3(.207,.189,.157),tread);
        c+=vec3(.053,.044,.031)*detail*smoothstep(.653,.841,crust+.13*(lump-.5));
      }
      if(stoneMix>0.){
        vec3 soil=c;
        float dryHeight=vLinen.x,damp=vLinen.y;
        vec2 planes=bed*vec2(.856,1.724)+vec2(.449,.496)*patchA+.273*lump;
        float shale=ns(planes+.156*clay);
        float cleft=1.-smoothstep(.021,.187,abs(shale-.346)+.047*clay+.121*patchA);
        float fe=ns(vec2(bed.x*2.451+uv.y*2.169+p.z*.159,bed.y*.493)+.479*patchA+.199*clay);
        float flow=smoothstep(.423,.709,.627*fe+.482*damp+.137*(clay-.34));
        float wet=clamp((1.-dryHeight)*(.919-.614*shale)+.411*flow,0.,1.);
        float bank=clamp(.61*patchA+.386*shale+.321*(lump-.5),0.,1.);
        bool paving=vLinen.z< -219.125;
        vec3 pigment=mix(vec3(.312,.316,.332),vec3(.538,.47,.401),bank);
        if(paving)pigment=mix(pigment,vC,.797);
        c=pigment*(.98+1.71*bump);
        c*=paving?1.-.157*wet-.174*cleft:1.-.297*wet-.438*cleft;
        float ledge=smoothstep(.45,.832,.56*shale+.41*clay+.171*crust)*(1.-.613*dryHeight);
        float lichen=smoothstep(.483,.906,.551*flow+.329*crust+.247*clay+.174*patchA);
        float cover=clamp(.745*ledge+.517*lichen+.123*(1.-dryHeight),0.,1.);
        if(paving)cover*=.617-.545*smoothstep(.146,.877,dryHeight);
        vec3 fleece=mix(vec3(.157,.232,.191),vec3(.438,.488,.303),lump*.524+clay*.336+.159*crust);
        c=mix(c,fleece,cover);
        c+=.064*detail*vec3(.976,.894,.67)*smoothstep(.67,.932,crust+.215*shale)*(.616+.667*flow);
        c+=.07*small*vec3(.789,.921,.253)*cover*smoothstep(.619,.766,dust+.178*clay);
        c*=.736+.264*smoothstep(.019,.162,dryHeight+.053*(clay-.5));
        #ifndef FIRST_VIEW
        if(paving){
          // 踩过的砂岩在暖日下仍有暗色粒孔，石边磨亮的短脊在细闪烁前随视距退去。
          // 沿沉积方向扭过石面，比地表的大块土色更细。路面附近才显露云母和细砂点。
          vec2 vein=vec2(.956*uv.x-.294*uv.y,.294*uv.x+.956*uv.y);
          float band=ns(vein*vec2(3.217,14.348)+.587*clay+.153*crust);
          float flake=ns(vein*vec2(72.31,96.264)+.31*vec2(crust,band));
          float sand=ns(uv*176.437+vec2(.226*flake,.541*band));
          float fine=1.-smoothstep(.0027,.0129,pixel);
          float grit=1.-smoothstep(.0089,.0448,pixel);
          float stratum=1.-smoothstep(.011,.067,abs(band-.479)+.063*dust);
          float veinInk=stratum*(.716+.276*flake)*smoothstep(.273,.658,shale+.141*crust);
          c*=1.+grit*(.126*(flake-.5)+.106*(band-.5))+.094*(sand-.5)*fine;
          c+=vec3(.127,.104,.079)*veinInk*grit;
          c+=vec3(.069,.058,.05)*fine*smoothstep(.706,.932,.51*flake+.654*sand);
          c-=vec3(.052,.045,.039)*grit*(1.-smoothstep(.093,.277,.751*flake+.356*dust));
        }
        #endif
        c=mix(soil,c,stoneMix);
      }
    }
    #endif
    // 灰尘和小粒砂压住草土与铺石相交的那一圈。两边在交点用同一式子求底色，
    // 避免台阶上出现整块亮黄或笔直的对角色差。
    #if defined(SURFACE_CRAFT) || defined(SURFACE_GROUND)
    if(abs(vLinen.z+231.)<.01&&uCoast>2.5&&uCel<.5){
      float rimDist=abs(vLinen.x-.642);
      float crumb=ns(vW.xy*vec2(4.67,6.94));
      float grit=ns(vW.xy*18.2+vec2(crumb,-crumb));
      float sand=ns(vW.xy*62.4+.327*grit);
      float coverage=1.-smoothstep(.011,.156+.137*crumb,rimDist);
      float px=max(length(dFdx(vW.xy)),length(dFdy(vW.xy)));
      float teeth=1.-smoothstep(.008,.044,px);
      vec3 dust=vC*mix(vec3(.882,.874,.858),vec3(1.074,1.056,1.036),crumb);
      dust*=1.+.109*(grit-.5)+teeth*(.139*(sand-.5)-.136*smoothstep(.71,.903,grit*.56+sand*.44));
      c=mix(c,dust,coverage);
    }
    #endif
    if(inWater){
      float depth=uLake.w-vW.z;
      #if defined(SURFACE_CRAFT) || defined(SURFACE_CLIFF)
      if(uPond.z>uPond.x&&!uSchool&&!springFloor&&
         (m==1||m==2||m==3||m==9||m==12||m==16||m==17||m==21||m==26||m==28||m==30)){
        // 荫下的附生膜和沉积带锚在同一岩层。按法线硬分墙/地时，磨圆的坡面
        // 会在同一片石皮中间切成青黄与蓝灰两半，转动视角还能看到被拉长的水纹。
        vec3 rockP=vW*vec3(1.,1.,.40812);
        vec2 p=vec2(.836*rockP.x-.581*rockP.y,.536*rockP.x+.473*rockP.y+.683*rockP.z);
        vec2 seam=vec2(.618*rockP.y-.534*rockP.z+.67*rockP.x,.511*rockP.x+.811*rockP.z-.328*rockP.y);
        float zone=ns(p*.605+vec2(2.1,15.23));
        float pool=ns(seam*vec2(1.34,1.693)+vec2(zone,.87));
        float erode=ns(p*5.12+pool*.782);
        float barnacle=ns(seam*21.6+zone*2.14);
        float patina=.36*zone+.32*pool+.23*erode+.09*barnacle;
        float low=smoothstep(13.,23.,depth);
        float tide=smoothstep(.44,.72,patina+.065*low);
        float veil=smoothstep(.58,.704,patina+.066*max(n.z,0.)+.04*low);
        // 保留北泉水下的石色与根皮，吸光的藻膜积在横纹和砂槽里。
        vec3 weeds=mix(vec3(.126,.273,.266),vec3(.484,.546,.343),erode*.78+.22*zone);
        vec3 biofilm=mix(c*vec3(.738,.861,.873),weeds,.441);
        float hold=(m==12?.396:m==2||m==17||m==30?.635:1.);
        c=mix(c,biofilm,tide*.54*hold);
        c=mix(c,weeds*mix(.886,1.092,barnacle),veil*.319*hold);
        c+=vec3(.146,.141,.129)*smoothstep(.71,.94,barnacle)*tide*hold;
        float silt=max(0.,n.z)*smoothstep(.325,.747,1.-pool*.63-zone*.37);
        c=mix(c,vec3(.68,.684,.545),silt*low*.29);
      }
      #endif
      // 光斑是水波的延续。首帧也需要，避免刚游到水下时一片死色。
      vec2 q=vW.xy*1.2+vW.z*vec2(.067,-.12);
      float t=uTime*.31;
      vec2 lens=vec2(ns(q*.73+vec2(.09*t,-.5*t)),ns(q*.69+vec2(t*.45,5.3)));
      vec2 r=q+lens*1.275;
      float a=ns(r*1.07+vec2(t*.535,t*.669)),b=ns(r*1.24-vec2(t*.513,t*.512));
      float angle=abs(a-b);
      float broad=1.-smoothstep(.02,.142,angle);
      float bright=1.-smoothstep(.004,.046,angle);
      float delta=abs(lens.x-lens.y);
      float branch=1.-smoothstep(.012,.054,delta);
      float fall=1.-smoothstep(.072,.31,length(fwidth(q)));
      float cst=mix(.31,1.,lens.x)*(.35*broad+(.59*bright+.24*branch)*fall);
      float optical=exp(-depth*.055)*(.175+.825*max(dot(n,normalize(vec3(.315,-.298,.904))),.0));
      vec3 filterC=uPond.z>uPond.x?vec3(.879,.927,1.):
          uCoast<-.5?vec3(.846,.989,.962):vec3(.774,.943,1.);
      c=mix(c,c*filterC+vec3(.01,.016,.024),clamp(depth/19.,.18,.53));
      if(uCoast>.5)optical*=smoothstep(.088,1.12,depth)*(.935-.344*uRain);
      if(abs(uCoast)<.5&&uPond.z<=uPond.x)optical*=smoothstep(.037,.721,depth)*.471;
      if(uCoast<-.5)optical*=smoothstep(.065,.709,depth)*(uCoast< -1.5?.743:.634);
      if(springPool)optical*=.736+.135*smoothstep(.54,.972,n.z);
      optical*=1.-.849*suspended(depth*1.9);
      c+=cst*vec3(.421,.496,.397)*optical*(.207+.793*uDay)*(1.-.37*uRain);
      emis=max(emis,.044);
    }
    // 初到雪地、沙岸时首屏使用合并材质。和后续地面通道共用同一组落脚印。
    #if defined(SURFACE_GROUND) || defined(FIRST_VIEW)
    ${PP.TRACKS?'if(!mounted && !inWater && !uSchool && (m==14 || m==23 || m==7 || m==18 || m==19))c=tracked(c,vW,n,m==14||m==23);':''}
    #endif
    #endif
    float nl=max(dot(n,uSun),0.0);
    float sh=1.0; if(uShadow>0.5 && vS.x>0.0&&vS.x<1.0&&vS.y>0.0&&vS.y<1.0){ /* 软阴影：12 个采样点撒成泊松圆盘，边缘柔和（以前是 3×3 的方格） */
      const vec2 PD[12]=vec2[12](vec2(-0.326,-0.406),vec2(-0.840,-0.074),vec2(-0.696,0.457),vec2(-0.203,0.621),vec2(0.962,-0.195),vec2(0.473,-0.480),vec2(0.519,0.767),vec2(0.185,-0.893),vec2(0.507,0.064),vec2(0.896,0.412),vec2(-0.322,-0.933),vec2(-0.792,-0.598));
      float s=0.0; for(int i=0;i<12;i++) s+=texture(uSh, vec3(vS.xy+PD[i]*(2.4/2048.0), vS.z-0.0025)); sh=s/12.0; }
    // 动物和转动的物件用独立的投影层。漫射接触影只画在脚边朝上的地面。
    float contact=1.;
    if(uReceive){
      // 四个采样点不在光空间的同一深度。用接收三角形的真实斜率估计每一点，
      // 只给双线性过滤留下一个纹素的容差，平地脚影仍然贴着脚。导数要在边缘判断之前获取。
      vec3 dx=dFdx(vS),dy=dFdy(vS);
      if(vS.x>.001 && vS.x<.999 && vS.y>.001 && vS.y<.999 && nl>.0){
        float det=dx.x*dy.y-dx.y*dy.x;
        vec2 slope=vec2(dx.z*dy.y-dx.y*dy.z,dx.x*dy.z-dx.z*dy.x)*
           (sign(det)/max(max(abs(det),1.e-5*length(dx.xy)*length(dy.xy)),1.e-20));
        slope*=min(1.,1.93/max(.01,dot(abs(slope),vec2(1.))));
        float pixel=1./float(textureSize(uShMove,0).x);
        float bias=max(.00062,pixel*(.045+dot(abs(slope),vec2(1.))));
        vec3 p=vec3(vS.xy,vS.z-bias);
        vec3 d1=vec3(1.,1.,slope.x+slope.y)*(.72*pixel);
        vec3 d2=vec3(1.,-1.,slope.x-slope.y)*(.72*pixel);
        float move=.25*(texture(uShMove,p+d1)+texture(uShMove,p-d1)
                         +texture(uShMove,p+d2)+texture(uShMove,p-d2));
        sh*=mix(.13,1.,move);
      }
      if(n.z>.21&&m!=10&&m!=6){
        for(int i=0;i<12;i++){
          if(i>=uFootN)break;
          vec4 q=uFeet[i];
          float dz=abs(vW.z-q.z);
          if(dz>.95)continue;
          vec2 d=(vW.xy-q.xy)*q.w;
          // 负的倒半径表示单个支撑点。抬起脚后承重影逐渐淡出，腹下只留一层薄薄的环境遮光。
          bool sole=q.w<0.;
          float along=sole?0.:dot(d,uFootAxis[i]);
          float dist=max(0.,dot(d,d)-along*along);
          float alpha=sole?uFootAxis[i].x:.29;
          float spread=sole?.405:.79;
          contact=min(contact,1.-alpha*(1.-smoothstep(.006,1.,dist))*(1.-smoothstep(.035,spread,dz))*n.z);
        }
      }
    }
    vec3 amb=mix(uGndCol,uSkyCol,n.z*0.5+0.5);
    /* 体素「光追」（0.31）：整座浮岛做成一张 3D 体素图，每个点沿法线和两侧打几条短光线，看身边被东西挡住多少（墙角、桌底、屋檐下变暗）；
       再往正上方打一条光线看头顶有没有屋顶、树冠（有的话天光进不来，屋里、树荫下自然暗一层） */
    float aoK=1.0, skyV=1.0;
    if(uVoxOn>0.5 && uPick<0.5 && !lakeW && m!=6 && m!=10){ vec3 nw=normalize(n*vec3(1.,1.,2.45)); vec3 tA=normalize(cross(nw, abs(nw.z)<0.9?vec3(0.0,0.0,1.0):vec3(1.0,0.0,0.0))), tB=cross(nw,tA); vec3 pp=vW+nw*0.35;
      float occ=vd(pp+nw*0.45)*0.28+vd(pp+nw*1.0)*0.22+vd(pp+nw*2.0)*0.14+vd(pp+nw*0.8+tA*0.9)*0.14+vd(pp+nw*0.8-tA*0.9)*0.14+vd(pp+nw*0.8+tB*0.9)*0.12+vd(pp+nw*0.8-tB*0.9)*0.12;
      aoK=1.0-clamp(occ,0.0,1.0)*0.66;
      // 透光率沿整列逐层传播，绕屋檐向内衰减。采样一张预滤过的体积图，
      // 消除以前固定取四个高度在墙面留下的重复横条。
      vec3 lightUV=(pp-uVoxO)/uVoxS;
      float block=textureLod(uVox,lightUV,0.).g;
      skyV=1.-.39*block;
    }
    amb*=aoK*skyV;
    float indoor;
    vec3 glints;
    vec3 lamps=roomLight(n,V,indoor,glints);
    // 岛上的灯格只覆盖当地房屋。车下、弯道和悬空栈桥使用固定在实物上的两盏近灯，
    // 这样跨岛时灯不熄，也不必为两只晃动的灯泡每帧全量重传城堡的灯格。
    if(mounted && uSconce[0].w>0. && uLit>.002){
      vec3 localNormal=vec3(faceAxis,n.z);
      for(int i=0;i<2;i++){
        vec3 ray=(uSconce[i].xyz-grainPos)*vec3(1.,1.,.408);
        float d=length(ray);
        float spread=1.-smoothstep(.8,7.9,d);
        float face=.29+.71*max(0.,dot(localNormal,ray/max(.001,d)));
        float k=face*spread*uSconce[i].w*uLit/(1.+.123*d*d);
        lamps+=vec3(1.,.623,.296)*k;
      }
    }
    float plantCover=${PP.COAST_STONE?'smoothstep(.0,.438,uStratum.x)':'1.'};
    // 玻璃温室和敞窗处同样属于室内。天光的变化只影响室外向阳面的苔色。
    if(!mounted && indoor<1. && uSnow<.5 && uPick<.5 && !lakeW && n.z>.45 &&
       (m==3||m==16||m==1||m==21||m==2||m==17||m==30)){
      float exposure=uVoxOn>.5 ? smoothstep(.79,.936,skyV) : (m==1||m==21 ? 1. : 0.);
      if(exposure>.001){
        float mz=ns(vW.xy*.32+vec2(vW.z*.11,0.))*.65+ns(vW.xy*1.1)*.35;
        float mk=smoothstep(.63,.8,mz)*smoothstep(.45,.85,n.z)*(m==2||m==17?.30:.40);
        c=mix(c,mix(vec3(.36,.52,.25),vec3(.47,.60,.30),ns(vW.xy*2.3)),plantCover*mk*exposure*(1.-indoor));
      }
    }
    // 返潮沿外墙脚和树荫向上收窄。屋内不长苔，转角的室内外过渡与墙面反光一致。
    if((uSnow<0.5 || inWater) && uPick<0.5 && !lakeW && n.z>-0.35 && (m==3||m==16||m==28||m==2||m==17||m==30||m==1||m==21||m==26||m==9)){
      if(!mounted&&indoor<1.){ float gz=vW.z+0.15, damp=(1.0-smoothstep(0.0,4.5,gz))*(m==9?0.45:1.0);
        if(vW.z<-1.3) damp=(uLake.z>0.0 && length(vW.xy-uLake.xy)<uLake.z)?(m==9?0.45:0.72):0.28;
        if(uVoxOn>0.5) damp=max(damp, (1.0-smoothstep(0.62,0.84,skyV))*0.7+(1.0-smoothstep(0.5,0.85,aoK))*0.45);
        if(m==30) damp=max(damp, 0.22+smoothstep(0.1,0.75,-n.y)*0.6);
        if(n.z>0.6 && (m==2||m==17) && vW.z>-1.3) damp*=0.5; // 走的木地板上少一点
        float mz=ns(vec2(vW.x+vW.y, vW.z*1.3)*0.45)*0.55+ns(vec2(vW.x-vW.y*0.7, vW.z*0.8+vW.x*0.3)*1.3)*0.45; float thr=mix(0.8,0.34,clamp(damp,0.0,1.0));
        float mk2=smoothstep(thr+0.11,thr+0.26,mz)*min(0.38,damp*0.5)*(0.75+0.25*max(n.z,0.0));
        // 显式分过层的砂、岩面和绒苔各有自己的湿线，禁止再按海拔给整块石头刷绿。
        if(!groveSurface&&(!inWater||uPond.z<=uPond.x)&&!(vLinen.z< -192.5&&vLinen.z> -198.5))
          c=mix(c,mix(vec3(.3,.45,.22),vec3(.44,.57,.28),ns(vec2(vW.x+vW.y,vW.z)*2.1)),plantCover*(inWater?mk2*.47:mk2)*(1.-indoor));
      } }
    float L=nl*sh; vec3 lit;
    // 明暗分界由朝向决定，遮挡只混合亮面与环境光。若先用半影压低入射量再分档，
    // 月下全遮挡会比半遮挡更亮，雪地和白墙上就会露出灯罩、树枝的黑圈。
    vec3 bounce=vec3(0.);
    if(!inWater && m!=6 && m!=10 && !uSheltered){
      float dusk=1.-uDay;
      vec3 reflected=mix(vec3(.066,.099,.144),vec3(.079,.104,.137),dusk);
      reflected+=mix(vec3(.125,.153,.184),vec3(.08,.083,.087),dusk)*(.34+.66*skyV)*indoor;
      bounce=(.39+.61*aoK)*reflected*(c*.914+vec3(.063,.067,.079));
    }
    float power=smoothstep(.133,.886,dot(uSunCol,vec3(.292,.577,.131)));
    if(uCel>0.5){
      // 像素风保留三档断面，偏暗的云天将中间档向环境色收拢。
      float b=L>.5?1.:(L>.18?.54:.0);
      vec3 sunward=c*(amb*.78+uSunCol*.66)*vec3(1.026,1.,.965);
      vec3 blue=c*(amb*1.075+uSunCol*.086)*vec3(.942,.982,1.083)+bounce;
      blue=min(blue,sunward*(.925-.126*power));
      lit=mix(blue,sunward,b);
      float lu=dot(lit,vec3(0.3,0.55,0.15)); lit=mix(vec3(lu),lit,0.98);
    }else{
      float band=smoothstep(.08,.48,nl);
      vec3 shade=c*amb*vec3(.962,.997,1.047)*1.135+bounce;
      vec3 direct=c*(amb*.78+uSunCol*(.32+.38*nl))*vec3(1.008,1.,.993);
      vec3 sky=min(shade,direct*(.926-.124*power));
      // 云天的光在大角度上更散。向光面与背光面都保留一部分固有色。
      vec3 open=mix(shade,max(shade*(.947-.147*power),direct),band);
      vec3 closed=min(mix(shade,sky,band),open);
      lit=mix(closed,open,sh);
    }
    if(m==8||m==20||m==31){
      // 斜穿薄叶的光会向叶背扩散。被建筑遮住的叶片和厚苔藓只剩很弱的反弹。
      float back=smoothstep(.036,.931,-dot(n,uSun));
      float through=back*(.136+.227*sh+.106*smoothstep(.638,.977,skyV));
      float thickness=m==31?.21:m==20?.61:1.;
      vec3 tint=c*vec3(1.044,1.081,.813)+vec3(.016,.031,.017);
      lit+=tint*uSunCol*through*thickness*(.22+.78*uDay)*(.42+.58*aoK);
      lit+=uSkyCol*c*(.038+.097*back)*thickness*skyV;
    }
    { /* 高光：金属亮、瓦片有一点光泽、石头微微反光（太阳照到的地方才有） */ float ks= m==12?0.42 : (m==1||m==21)?0.13 : (m==3||m==16)?0.05 : 0.0, shin= m==12?42.0 : (m==1||m==21)?26.0 : 12.0;
      if(ks>0.0 && uPick<0.5){ vec3 Hh=normalize(normalize(uSun)+V); lit+=uSunCol*pow(max(dot(n,Hh),0.0),shin)*ks*sh*(1.0-uLit)*aoK; } }
    // 先照亮表面，再叠加本地灯火。户外的太阳影不会盖过檐下的灯。
    vec3 diffLight=mix(lamps,vec3(dot(lamps,vec3(.292,.577,.131))),.126);
    lit+=diffLight*(c*.921+vec3(.052,.045,.037))*mix(.537,1.,aoK);
    if (uSheltered && m!=6 && !inWater){
      // 裂隙处受冷色轮廓光，洞底反弹给伙伴的背光面补一点暖色。
      float edge=1.-clamp(dot(n,V),0.,1.);
      lit+=vec3(.06,.19,.24)*edge*edge*(.34+.66*max(0.,n.z+.21));
      lit+=c*(vec3(.18,.15,.12)+vec3(.14,.14,.16)*max(0.,n.y))*(.72+.28*aoK);
    }
    if(uCel<.5 && m!=6 && m!=10){
      float rim=1.-clamp(dot(n,V),0.,1.);
      float wrap=smoothstep(-.58,.5,dot(n,uSun))*sh;
      lit+=rim*rim*(.028+.075*wrap)*skyV*mix(vec3(.46,.64,1.),vec3(1.,.84,.54),wrap)*(1.-.52*uLit);
      if(m==12) {
        vec3 refl=reflect(-V,n);
        float sheen=smoothstep(.025,.19,refl.z)-smoothstep(.20,.59,refl.z);
        float glint=pow(max(0.,dot(refl,normalize(vec3(.6,-.39,.715)))),22.);
        lit+=mix(uSkyBot,c,.52)*(.047+.225*sheen+.11*rim)*aoK;
        lit+=mix(vec3(.33,.46,.69),vec3(1.,.88,.61),max(.24,n.z))*glint*.25*aoK;
        lit+=lamps*sheen*vec3(.31,.29,.26);
      }
    }
    // 屋面、路石和栈道接雨后留下一层薄薄的水。遮挡取自生成雨丝的同一张图。
    #if defined(SURFACE_CRAFT) || defined(SURFACE_CLIFF) || defined(SURFACE_GROUND)
    if(uWetOutside && !uSchool && !inWater && !lakeW && n.z>.36 &&
       (m==1||m==2||m==3||m==7||m==28||m==12||m==9)){
      // 一片高叶会让一整个雨图格保持干燥。比较各样点的高度后才柔化遮雨率，
      // 不插值屋顶与地面的高度，否则遮檐下会长出一条并不存在的斜面。
      vec2 coverUV=(vW.xy-uRoofOrigin)/104.+.5;
      #ifdef FIRST_VIEW
      // 高精度积水编译时，先用同一幅屋檐图、同一组光源和正常的受雨范围。
      float wet=uRain*(1.-smoothstep(.117,.382,176.-256.*texture(uCanopy,coverUV).r-vW.z));
      float moist=ns(vW.xy*.87);
      float fres=1.-clamp(dot(n,V),0.,1.);
      lit*=1.-wet*(.064+.092*moist);
      lit=mix(lit,mix(uSkyBot*.836,lamps+uSkyTop*.61,.32),wet*(.037+fres*fres*.244));
      lit+=glints*wet*.316;
      #else
      ivec2 limits=textureSize(uCanopy,0);
      vec2 grid=coverUV*vec2(limits);
      ivec2 base=ivec2(floor(grid));
      vec2 f=fract(grid),lo=.5*(1.-f)*(1.-f),hi=.5*f*f;
      vec3 wx=vec3(lo.x,1.-lo.x-hi.x,hi.x),wy=vec3(lo.y,1.-lo.y-hi.y,hi.y);
      float shelter=0.;
      vec2 slope=-2.45*n.xy/max(n.z,.36);
      for(int j=0;j<3;j++)for(int i=0;i<3;i++){
        ivec2 at=clamp(base+ivec2(i-1,j-1),ivec2(0),limits-1);
        float roof=176.-256.*texelFetch(uCanopy,at,0).r;
        vec2 d=(vec2(at)+.5-grid)*104./vec2(limits);
        float rise=roof-vW.z-clamp(dot(slope,d),-.314,.314);
        shelter+=wx[i]*wy[j]*smoothstep(.117,.382,rise);
      }
      float outdoor=1.-smoothstep(.035,.964,shelter);
      if(outdoor>0.){
        vec2 stone=vW.xy;
        float grain=ns(stone*3.179)+.42*ns(stone*7.82);
        float pond=ns(stone*.87+grain*.15);
        float shine=smoothstep(.41,.69,pond)*smoothstep(.85,.989,n.z);
        float full=outdoor*uRain;
        float fres=pow(1.-clamp(dot(n,V),0.,1.),2.);
        float wet=full*(.26+shine*.69);
        float ripple=0.;
        if(shine>.08){
          vec2 cell=stone*2.75;
          float mark=h1(floor(cell));
          float pulse=fract(mark*21.+uTime*(1.27+mark*.56));
          float disk=length(fract(cell)-vec2(.283+.384*fract(91.*mark),.327+.33*fract(67.*mark)));
          ripple=(1.-smoothstep(.013,.066,abs(disk-.342*pulse)))*(1.-pulse)*step(mark,.38*uRain);
        }
        lit*=1.-full*(.067+.083*shine+.024*grain);
        vec3 sheen=mix(uSkyBot*.836,lamps+uSkyTop*.61,.32);
        lit=mix(lit,sheen,wet*(.076+fres*.36));
        float fracture=smoothstep(.247,.715,.518*grain+.37*shine+.124*ns(stone*14.73));
        float channel=m==2&&vLeaf<=-63.?1.-smoothstep(.387,.5,abs(mod(-vLeaf-64.,2.)-.7)):1.;
        lit+=wet*(vec3(.142,.181,.187)*ripple+.203*lamps*(.625+grain*.324));
        lit+=glints*(wet*channel*(.18+.823*fracture)*(.83+.116*ripple));
      }
      #endif
    }
    #endif
    // 依两片树冠的投影分出树荫、透光缝和泉口的散射光。夜间和阴雨天只保留环境遮挡。
    if(springPool&&!inWater&&vW.y<11.&&vW.y>-4.6&&vW.x>15.5&&vW.x<34.8&&vW.z> -1.28&&vW.z<15.8){
      vec2 p=vW.xy;
      float bank=1.-smoothstep(.694,1.,length((p-vec2(24.88,3.23))/vec2(9.61,7.55)));
      vec2 edge=p-.234*uSun.xy*max(0.,10.71-vW.z);
      float branch=ns(edge*.775+vec2(.11,-.13)*sin(uTime*.632));
      float veil=ns(edge*2.6+branch*1.21);
      float beam=smoothstep(.516,.814,branch*.621+veil*.417);
      float light=smoothstep(.19,.855,uDay);
      float crown=1.-smoothstep(1.68,4.334,min(length((edge-vec2(19.824,1.433))*vec2(.82,1.08)),
        length((edge-vec2(29.85,3.82))*vec2(.946,1.034))));
      float shade=bank*(1.-smoothstep(1.27,12.4,vW.z))*crown;
      lit*=mix(vec3(1.),mix(vec3(.856,.922,.964),vec3(.624,.703,.749),light),shade*(1.-beam));
      lit+=bank*beam*light*max(n.z,0.)*vec3(.119,.099,.038);
    #if defined(SURFACE_CLIFF) || defined(SURFACE_GROUND)
      if(vLinen.z< -194.5&&vLinen.z> -197.5){
        float red=ns(p*13.07+vW.z*.4),chip=ns(p*43.71+red+vW.z*9.261);
        float organic=step(vLinen.z,-196.5);
        // 暗部也保留石色和岩理。收敛林荫的青蓝反射，苔面才会迎光穿透。
        lit+=c*vec3(.12,.093,.064)*(.42+.58*red)*uDay;
        lit+=organic*vec3(.122,.146,.031)*smoothstep(.582,.957,chip+.21*red)*uDay;
      }
    #endif
    }
    // 天井投下的漫射光随日照与落雨收拢。在干燥林床上才有斑驳的透光边。
    if(springPool&&!mounted&&!inWater&&vW.z< -1.36&&vW.z> -35.48&&
       (groveSurface||((m==8||m==30||m==28||m==31||m==0)&&vW.y>14.64&&vW.y<40.&&vW.x>8.32&&vW.x<45.88))){
      vec2 origin=vW.xy-vec2(24.);
      // 泉底一直延伸到 -35.332。让散射光在岩层内收尾，避免截断水下的砂色。
      float cove=1.-smoothstep(1.98,2.87,length(origin));
      float floorLight=mix(smoothstep(-34.61,-34.21,vW.z),smoothstep(-35.48,-35.333,vW.z),cove);
      float day=smoothstep(.081,.846,uDay)*floorLight;
      float aperture=1.-smoothstep(5.72,18.34,length(origin));
      vec2 hit=origin-.227*uSun.xy*(1.-vW.z);
      float sky=1.-smoothstep(4.567,14.173,length(hit));
      float crown=ns(hit*.652+vec2(.128,-.096)*sin(.543*uTime));
      float fleck=ns(hit*2.13+.913*crown);
      float beam=smoothstep(.377,.797,.592*crown+.436*fleck);
      float softSun=(1.-uRain*.85)*day*sky*(.169+.831*beam);
      float skyward=clamp(dot(n,normalize(vec3(-origin,8.71))),0.,1.);
      float veil=aperture*(.244+.756*skyward);
      // 钙质石壁的暗处保留紫灰，叶片和砂砾受光后偏黄。夜里保留灯芯原来的亮度。
      lit+=c*vec3(.233,.212,.176)*day*veil;
      lit+=c*vec3(.407,.389,.277)*softSun*(.271+.729*skyward);
      if(groveSurface)lit+=.049*vec3(.673,.842,.981)*day*(1.-veil);
    }
    lit*=mix(1.0,aoK,0.35)*contact; // 太阳光也被墙角吃掉一点（接触阴影）
    lit=mix(lit, c*(0.9+0.5*emis), clamp(emis,0.0,1.0));
    if(uPost>0.0){
      // 三档日照叠加天光后会超过屏幕白。先卷回纸白以下，再分色阶，保住雪面足印和白色动物。
      float peak=max(lit.r,max(lit.g,lit.b));
      if(peak>.637)lit*=(.637+.329*(1.-exp(-3.04*(peak-.637))))/peak;
      lit=pow(max(vec3(0.),lit),vec3(.958));
      lit=floor(lit*uPost+.5)/uPost;
    }
    if(uPost<0.5 && uPick<0.5){ // 局部明暗优先，强色块收窄色差，手套、灯芯保留识别色。
      // 保留亮部颜色：先缓压超亮区域，再调色，避免绿叶和白墙直接截成荧光色。
      float peak=max(max(lit.r,lit.g),lit.b); if(peak>0.72) lit*= (0.72+0.28*(1.0-exp(-(peak-0.72)/0.28)))/peak;
      float lu=dot(lit,vec3(.26,.625,.115));
      float chroma=max(lit.r,max(lit.g,lit.b))-min(lit.r,min(lit.g,lit.b));
      float ink=(emis>.41)?.041:.046+.164*smoothstep(.228,.647,chroma);
      lit=mix(lit,vec3(lu),ink)*.966+vec3(.023,.024,.029);
      if(uFP.w>0.0){ vec3 eyeW=uFP.xyz/vec3(${MU},${MU},${MZ}); vec3 dv=vW-eyeW; dv.z*=.408; float dd=length(dv); vec3 Vd=dv/max(dd,0.001); float rim=pow(1.0-clamp(abs(dot(n,Vd)),0.,1.),3.0); lit+=rim*0.08*mix(uSkyBot,vec3(1.0,0.92,0.78),0.5)*(1.0-uLit*0.7)*(1.0-clamp(emis,0.0,1.0));
        float fk=(1.-exp(-max(0.,dd-8.)*((uSheltered?.013:.0065+.011*uRain)+uSkyMist)))*.84;
        vec3 air=mix(uSkyBot,uSkyTop,.258);
        if(!uSheltered&&indoor<1.&&!inWater){
          float interiorFog=fk;
          vec3 interiorSky=air;
          // 在第二条街和山脚之间拉开明度，不让风雨中的近路先被白雾抹掉。
          float distanceK=smoothstep(10.6,53.,dd);
          float warm=clamp((uSkyBot.r-uSkyBot.b)*1.15,.0,1.);
          air=mix(air,mix(vec3(.566,.697,.793),vec3(.876,.683,.594),warm),.483*uDay);
          fk=mix(fk,min(.758,fk+.171*distanceK),.87*uDay);
          // 车窗外与空中所见的大气柱同远岛连续。近地街区仍有第二条街的空气透视，
          // 镜头飞近时逐渐接管。遮挡距离按相机到坡面算，不以岛心或切换点代替。
          if(uPassage>0.&&dd>6.5){
            float marine=${PP.AIR_COLUMN?'islandMist(dd,.0037*uRain+.68*uSkyMist)':'fk'};
            float blend=smoothstep(6.5,25.,dd);
            fk=mix(fk,marine,blend);
            air=mix(air,mix(uSkyBot,uSkyTop,.24),blend);
          }
          fk=mix(fk,interiorFog,indoor);
          air=mix(air,interiorSky,indoor);
        }
        lit=mix(lit,air,fk); } }
    // 较深水体的可见距离由水深、含沙量和日照决定，启动阶段沿用相同水色与深度。
    #ifdef FIRST_VIEW
    if(inWater){
      vec3 eyeW=uFP.xyz/vec3(${MU},${MU},${MZ});
      bool under=uFP.w>.5&&eyeW.z<uLake.w;
      float depth=max(.0,uLake.w-vW.z);
      float travel=length((vW-eyeW)*vec3(1.,1.,.73));
      float up=smoothstep(-.47,.78,dot(n,vec3(.332,-.283,.897)));
      float base=.62+.452*up;
      vec3 bent=mix(vec3(.211,.283,.388),vec3(.622,.668,.735),uDay)*base;
      vec3 litSub=c*bent*(.51+.49*aoK)+c*emis*.8+(c+.06)*lamps;
      litSub+=vec3(.025,.082,.098)*pow(1.-clamp(dot(n,V),0.,1.),2.);
      vec3 deep=waterDye(mix(vec3(.04,.088,.155),vec3(.092,.251,.329),uDay),.343+.824*uWaterTone.a,.224+.419*uDay);
      float k=under?smoothstep(springPool?5.2:8.,springPool?34.:43.,travel):smoothstep(3.,30.,depth)*.68;
      if(uBathy.w>.5&&uBathy.w<2.5){
        k*=.229;litSub+=c*vec3(.194,.181,.127)*(.5+.5*uDay);
      }
      k+=(1.-k)*suspended(under?max(0.,travel-.721)*1.315:depth*.774)*.88;
      float surface=under?1.:smoothstep(springPool?.02:.05,.391,depth);
      lit=mix(lit,mix(litSub,deep,k*(1.-.5*clamp(emis,0.,1.))),surface);
    }
    #else
    vec3 airLit=lit;
    if(inWater){ vec3 eyeW=uFP.xyz/vec3(${MU},${MU},${MZ}); bool under=uFP.w>0.0 && eyeW.z<uLake.w;
      bool grotto=uPond.z>uPond.x;
      vec3 sunUW=mix(vec3(.178,.218,.322),grotto?vec3(.456,.505,.578):vec3(.459,.554,.596),uDay);
      vec2 pc=clamp(vW.xy, uPond.xy, uPond.zw); float dP=length(vW.xy-pc), shaft=uPond.z>uPond.x ? exp(-dP*0.112) : .83;
      vec3 Lw=sunUW*(0.85+0.15*shaft) + mix(vec3(0.3,0.38,0.6), vec3(0.75,0.72,0.61), uDay)*shaft*(0.14+0.22*max(n.z,0.0));
      // 浮石与行灯只在城堡地下水洞。露天河床的日光由岸树、桥洞和水深决定。
      float cover=1.-sh;
      float columnDepth=max(0.,uLake.w-vW.z);
      float burden=suspended(columnDepth*1.63);
      // 阳光在水面折向竖直。昼夜、日向和真正的天空投影控制浅滩，
      // 透过泉口的光与水面和空中树荫同向，游动时不再有追着视线的白斑。
      vec2 bend=vec2(.17,-.09);
      if(grotto){
        vec2 incident=uSun.xy*.7519;
        bend=incident*.40812*inversesqrt(max(.4,1.-dot(incident,incident)));
      }
      vec2 projected=vW.xy+bend*columnDepth;
      float through=1.;
      if(grotto){
        vec2 rim=(projected-(uPond.xy+uPond.zw)*.5)/max((uPond.zw-uPond.xy)*.5,vec2(.5));
        float margin=length(rim)+.114*(ns(projected*.714)-.5);
        float sky=1.-smoothstep(.663,1.218,margin);
        through=sky*(.553+.447*sh)*(.994-.689*uRain);
        float daylight=uDay*(1.-.562*uRain);
        float still=exp(-.039*columnDepth);
        float up=smoothstep(-.394,.852,dot(n,normalize(vec3(bend/.40812,1.))));
        float beam=through*daylight*still*up;
        float dS=length(vW-uStone);
        float lamp=1./(1.+dS*dS*.019);
        float dist=length((vW-eyeW)*vec3(1.,1.,.40812));
        float nearby=under?1./(1.+.039*dist*dist):0.;
        Lw*=mix(vec3(.839,.971,1.019),vec3(1.072,1.024,.986),beam);
        Lw+=vec3(.169,.384,.416)*lamp*(.512-.214*daylight);
        Lw+=vec3(.252,.354,.418)*nearby*(.93-.48*daylight)*(1.-.649*burden);
        Lw+=vec3(.532,.381,.162)*beam*(1.-.758*burden);
        Lw+=vec3(.063,.136,.127)*sky*still*(.44+.56*uDay);
      }
      float ray=ns(projected*.54+uTime*vec2(.038,-.022));
      float band=smoothstep(.48,.82,ray)*shaft*uDay*(1.-.709*burden);
      if(grotto){
        float filaments=ns(mat2(1.173,.628,-.522,1.464)*projected+vec2(uTime*.097,-uTime*.043));
        band*=through*(.731+.937*filaments);
      }
      if(!grotto){
        float daylight=uDay*(1.-.597*uRain);
        float shallows=(1.-smoothstep(.4,6.49,columnDepth))*daylight;
        float shade=clamp(cover*daylight,0.,1.);
        Lw*=mix(vec3(1.),vec3(.543,.692,.808),shade);
        Lw+=vec3(.168,.127,.033)*(1.-shade)*shallows*max(.0,n.z);
        Lw*=1.-.209*smoothstep(2.,11.31,columnDepth);
        band*=sh*(1.-uRain*.683);
      }
      Lw*=mix(vec3(1.),vec3(.761,.728,.676),burden);
      Lw+=vec3(.296,.32,.247)*band*(.62+.38*n.z);
      vec3 downSun=normalize(vec3(.37,-.315,1.));
      float upLight=smoothstep(-.47,.78,dot(n,downSun));
      float ambient=.59+.475*upLight;
      Lw=Lw*(grotto?vec3(1.064,.986,1.104):vec3(.974,1.012,1.095))*ambient+
        vec3(.049,.083,.149)*(1.-upLight);
      lit=c*Lw*(.51+.49*aoK) + c*emis*.8 + (c+.06)*lamps;
      float edge=1.-clamp(dot(n,V),0.,1.);
      lit+=edge*edge*vec3(.028,.094,.099)*(.4+.6*upLight);
      if(under){
        vec3 span=vW-eyeW;
        float rd=length(span*vec3(1.,1.,.408));
        float haze=1.-exp(-rd*.062);
        #ifndef FIRST_VIEW
        // 按观察射线上多个点累积折射光，光柱固定在水面开口下方。转头不会跟着屏幕移动。
        vec2 origin=eyeW.xy+bend*(uLake.w-eyeW.z);
        float lens=0.;
        for(int i=0;i<5;i++){
          vec2 sampleP=mix(origin,projected,(float(i)+.5)*.2);
          vec2 uv=mat2(.81,.586,-.586,.81)*sampleP*vec2(.825,.287);
          float w=ns(uv+vec2(uTime*.057,-uTime*.068));
          float glow=smoothstep(.45,.87,w)*(.45+.55*ns(uv*2.31+uTime*.052));
          if(grotto){
            vec2 hole=(sampleP-(uPond.xy+uPond.zw)*.5)/max((uPond.zw-uPond.xy)*.5,vec2(.5));
            glow*=1.-smoothstep(.712,1.068,length(hole));
          }
          lens+=glow;
        }
        float beams=min(1.,lens*.325+.34*band)*(.26+.74*shaft)*(.28+.72*uDay);
        vec3 scattered=grotto?mix(vec3(.199,.371,.426),vec3(.426,.574,.491),uDay*(1.-uRain)):vec3(.228,.326,.331);
        lit+=scattered*beams*haze*(1.-.74*burden)*(grotto?1.-.68*uRain:.23+.77*sh);
        lit=mix(lit,vec3(.047,.163,.261)*(.55+.45*uDay),.27*haze);
        #endif
      }
      vec3 farWater=grotto?vec3(.092,.251,.329):uCoast<-.5?vec3(.156,.283,.289):vec3(.081,.269,.363);
      vec3 deepC=mix(vec3(.04,.088,.155),farWater,uDay);
      deepC=waterDye(deepC,.343+.824*uWaterTone.a,.224+.419*uDay);
      float travel=length((vW-eyeW)*vec3(1.,1.,.73));
      float k=under?smoothstep(grotto?5.2:8.,grotto?34.:43.,travel):smoothstep(3.,30.,uLake.w-vW.z)*.68;
      if(uBathy.w>.5&&uBathy.w<2.5){
        k*=.229;
        lit+=c*vec3(.194,.181,.127)*(.5+.5*uDay);
      }
      // 距眼越远，悬浮细沙越遮光。眼前仍能看见鱼鳞，水面的倒影另算。
      float veil=suspended(under?max(0.,travel-.721)*1.315:columnDepth*.774);
      k+=(1.-k)*veil*.88;
      lit*=mix(1.,.863,smoothstep(2.,24.,uLake.w-vW.z));
      lit=mix(lit, deepC, k*(1.0-clamp(emis,0.0,1.0)*0.5));
      float peakUW=max(lit.r,max(lit.g,lit.b)); if(peakUW>0.78) lit*=(0.78+0.2*(1.0-exp(-(peakUW-0.78)/0.2)))/peakUW; }
    if(inWater&&uCoast<=.5&&uFP.w>.5&&uFP.z/${MZ}>uLake.w){
      // 水线以真实底色过渡。只让泥岸和水下岩层吃到完整的湿色，避免树根在薄水里突然发黑。
      float d=uLake.w-vW.z;
      float top=springPool?.02:.05;
      lit=mix(airLit,lit,smoothstep(top,top+.391,d));
    }
    if(uCoast>.5 && inWater){
      float sunset=clamp((uSkyBot.r-uSkyBot.b)*1.85,0.,1.);
      lit*=mix(vec3(1.),vec3(1.173,.681,.784),sunset);
      lit*=mix(vec3(.681,.754,.932),vec3(1.),uDay)*(1.-.217*uRain);
      if(uFP.w>.5 && uFP.z/${MZ}>uLake.w)
        lit=mix(airLit,lit,smoothstep(.054,.63,uLake.w-vW.z));
    }
    #endif
    if(lakeW){
      // 像素模式、俯瞰和关闭接触阴影时走普通混合通道。
      vec3 eye=uFP.xyz/vec3(${MU},${MU},${MZ});
      vec3 viewW=uFP.w>0.?normalize(eye-vW):V;
      float fr=pow(1.-clamp(abs(viewW.z),0.,1.),2.);
      bool und=uFP.w>0.&&eye.z<uLake.w;
      float alpha=und?.3:clamp(.32+.5*fr,.32,.85);
      alpha+=(1.-alpha)*suspended(4.32+3.21*fr)*.95;
      lit=waterDye(lit,.186+.344*uWaterTone.a,.273+.727*uDay);
      o=vec4(lit,uPick>.5?1.:alpha);return;
    }
    // 珊瑚礁、溪水和港口的实景沙面与球底使用同一套颜色、潮纹和下潜光线。
    // 只影响被收进玻璃的地形，靠近游泳者以前恢复全部实际材质。
    if(uBathy.w==1.&&uShell.w==9.&&uOrigin.w<1.){
      // 泉台外缘和球底在同一水色中相接。渗入露岩的色带停在交界上方。
      float shore=smoothstep(.34,.49,length(vLinen.xy))*(1.-smoothstep(.008,.23,vLinen.z));
      lit=mix(lit,lagoonSand(vLinen.xy,uSun.z,uDay),shore*(1.-uOrigin.w));
    }
    if(uBathy.w==2.&&uShell.w==5.&&uOrigin.w<1.){
      vec2 loc=vLinen.xy;
      vec3 lagoon=lagoonSand(loc,uSun.z,uDay);
      // 倒坡和浅滩先于球底相遇。交线两侧光色相等，保留盆地中央的真实地形和阴影。
      float outer=smoothstep(.344,.718,length(loc));
      float bank=smoothstep(-3.546,-.913,vW.z-uBathy.z);
      // 从侧面看湖岸，高低两张石面会先后遮住对方。给两层之间留出一圈连续的浅沙。
      float join=1.-smoothstep(.006,.036,vLinen.z);
      lit=mix(lit,lagoon,mix(.451,1.,max(join,max(bank,outer)))*(1.-uOrigin.w));
    }
    if(uBathy.w==1.&&(uShell.w==10.||uShell.w==7.)&&uOrigin.w<1.){
      float depth=uBathy.z-vW.z;
      float beam=.647+.342*ns(vW.xy*3.751+vec2(.071,.032)*uTime);
      vec3 sky=mix(vec3(.217,.527,.612),vec3(.632,.781,.744),beam)*(.367+.633*uDay);
      float veil=(1.-smoothstep(-.141,1.744,depth))*.291;
      if(uShell.w==10.){
        // 球面裁掉岸上母树后，让水面的根头隐进散射光，伸出沙台外缘的须根随底色收暗。
        // 仍须写实色与深度。在不透明通道减小 alpha 会在后方沙台留下透明孔洞。
        float rim=smoothstep(.728,.932,vLinen.z);
        sky=mix(sky,vec3(.186,.347,.346)*(.387+.613*uDay),max(rim,.587));
        veil=max(veil,.871*max(rim,1.-smoothstep(-.067,1.626,depth)));
      }
      lit=mix(lit,sky,veil*(1.-uOrigin.w));
    }
    // 相机经过水晶球的剖面时让池壁和顶缘消隐在水中散射光里。
    // 仍保留真实深度，不能透出后面的树根和沙台。潜水者始终完整。
    float coverage=1.;
    if(uOrigin.w>0.&&uBathy.w>.5&&uBathy.w<2.5&&uBallHero.w==0.){
      bool spring=uBathy.w==1.;
      float d=length(vW.xy-uShell.xy)/uShell.z;
      float edge=smoothstep(.821,.999,d);
      float reach=spring?4.25:1.86;
      float salt=.19+.77*ns(vW.xy*(spring?.277:.854));
      float mist=smoothstep(uBathy.z-reach*salt,uBathy.z,vW.z);
      if(!spring&&uShell.w==5.)mist*=smoothstep(.341,.889,d);
      float low=1.-smoothstep(uBathy.x-5.2,uBathy.x-2.61,vW.z);
      coverage-=max(low,max(edge,mist))*smoothstep(.07,.91,uOrigin.w);
    }
    o=vec4(lit*coverage,coverage);
    #endif
  }`;
  const FSS = `#version 300 es
  precision highp float; in vec3 vBough; out vec4 o;
  ${crownRead}
  void main(){ if(vBough.z< -279.5)crownSample(vBough); o=vec4(1.0); }`;

  let gl = null, cv = null, prog = null, progS = null, shTex = null, shFb = null, ok = null, pickFb = null;
  const SH = 2048, MOVE_SH = 1024;
  let moveTex=null,moveFb=null;
  let worldProgram=null,desktopProgram=null,desktopError=false,desktopPass=null;
  // 仅在手记里明确选择小景后调用。按钮等候期间，仍能关页、换主角或改变主意。
  // 退回后保留同一份链接任务供下一次选择复用，显卡重置时和正式小景一起失效。
  function dioramaReady(){
    if(desktopProgram||desktopError||!PP.DIORAMA_SHADER||!init())return true;
    if(!desktopPass){
      const ext=gl.getExtension('KHR_parallel_shader_compile');
      if(!ext)return true;
      desktopPass=enqueue(VS,PP.DIORAMA_SHADER);
      desktopPass.status=ext.COMPLETION_STATUS_KHR;
      gl.flush();
    }
    return gl.getProgramParameter(desktopPass.program,desktopPass.status);
  }
  function selectProgram(diorama){
    if(diorama&&PP.DIORAMA_SHADER&&!desktopError){
      if(desktopProgram)return desktopProgram;
      try{
        const job=desktopPass;desktopPass=null;
        desktopProgram=job?collect(job):mk(VS,PP.DIORAMA_SHADER);
        // 小景没有灯格、体积光、重叠水面与漫游投影，优化掉的参数按 WebGL 空位置处理。
        desktopProgram.u=new Proxy(desktopProgram.u,{get:(u,k)=>u[k]??null});
        return desktopProgram;
      }catch(e){desktopError=true;console.warn('diorama shader',e);}
    }
    return useWorld();
  }
  // 漫游包含远海、室内、沙雪足迹、投影与古城。部分显卡首次链接可能超过窗口心跳。
  // 先提交可交互的基础材质。完整材质完成后在下一帧统一切换，深度、拾取和门内外共享坐标。
  let parallel=null,firstPass=null,firstProgram=null,nearPass=null,nearProgram=null,distantProgram=null,detailPass=null,distantPass=null,failedDetail=false,grainTex=null;
  const bindings=['aP','aN','aC','aM','aW'];
  function enqueue(vs,fs){
    const program=gl.createProgram();
    const shaders=[];
    for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
      const h=gl.createShader(type);
      gl.shaderSource(h,src);gl.compileShader(h);gl.attachShader(program,h);
      shaders.push(h);
    }
    bindings.forEach((name,i)=>gl.bindAttribLocation(program,i,name));
    gl.linkProgram(program);
    return {program,shaders};
  }
  function collect(job){
    const {program:p,shaders}=job;
    const success=gl.getProgramParameter(p,gl.LINK_STATUS);
    const log=success?'':[...shaders.map(h=>gl.getShaderInfoLog(h)),gl.getProgramInfoLog(p)].filter(Boolean).join('\n');
    for(const h of shaders){gl.detachShader(p,h);gl.deleteShader(h);}
    if(!success){retire(p);throw Error(log||'GLSL link failed');}
    p.u={};
    const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);
    for(let i=0;i<n;i++){
      const {name}=gl.getActiveUniform(p,i);
      p.u[name]=gl.getUniformLocation(p,name);
    }
    return p;
  }
  function mk(vs,fs){return collect(enqueue(vs,fs));}
  const worldCode=()=>FS.replace('uLamp[48]','uLamp['+lampCapacity+']').replace('j<88;', 'j<'+(40+lampCapacity)+';');
  const commonCode=()=>worldCode().replace('#version 300 es','#version 300 es\n#define FIRST_VIEW 1\n#define GROUPED 1\n#define TERRACE 1\n#define SURFACE_CRAFT 1\n#define OPAQUE_PASS 1');
  const waterCode=()=>worldCode().replace('#version 300 es','#version 300 es\n#define FIRST_VIEW 1\n#define GROUPED 1\n#define SURFACE_WILD 1\n#define TRANSPARENT_PASS 1');
  // 单程序路径供不支持并行编译的显卡与精度对照使用。并行时先保留近水折射，
  // 第二份只做普通波面和玻璃。避免两边都编译完整的岸线折射。
  const arrivalWater=()=>waterCode().replace('#version 300 es','#version 300 es\n#define NEAR_WATER 1');
  const distantWater=()=>waterCode().replace('#version 300 es','#version 300 es\n#define DISTANT_WATER 1');
  const detailCode=kind=>worldCode().replace('#version 300 es','#version 300 es\n#define OPAQUE_PASS 1'+
    (kind==null?'':'\n#define GROUPED 1\n#define SURFACE_'+surfaces[kind]+' 1'));
  // 只有漫游已经请求了并行编译时，才把天球、近景遮蔽和深度程序放进同一批任务。
  function prelinkWorld(){
    if(!coverProgram&&!coverPass)coverPass=enqueue(VS,coverSource);
    PP.HORIZON?.prelink?.(gl,enqueue,collect);
    PP.ContactShadows?.prelink?.(gl,enqueue,collect);
    PP.SKYLANDS?.prelink?.(gl,enqueue,collect);
    PP.TIDEWATER?.prelink?.(gl,enqueue,collect);
    // 首帧的足迹和雨雪也搭同一批编译任务。没有请求展开时不占用桌面资源。
    PP.TRACKS?.prelink?.(gl,enqueue,collect);
    PP.WEATHER3D?.prelink?.(gl,enqueue,collect);
    if(!pointPass&&!points&&!pointUnavailable)pointPass=enqueue(pointSource,FSS);
  }
  function primeCrystal(){
    if(!init())return;
    parallel||=gl.getExtension('KHR_parallel_shader_compile');
    if(parallel)PP.CRYSTAL?.prelink?.(gl,enqueue,collect,parallel);
  }
  let firstRequested=0;
  function primeWorld(requested=false){
    if(!init())return;
    const s=PP.G?.save?.settings;
    const level=!s?.dest&&PP.DEPTH_WALK?.savedLevel?.(s?.worldPoint);
    if(typeof level==='number'&&level>=0)warmDepth(level);
    // 第一层树纹在真实展开时才移交后台读取，未进入三维的桌宠不用分配图层。
    if(requested||PP.G?.save?.settings?.isle||PP.G?.isle)PP.CROWN_INK?.prepare?.(gl);
    if(firstPass||firstProgram||worldProgram)return;
    parallel=gl.getExtension('KHR_parallel_shader_compile');
    if(!parallel)return;
    firstRequested=performance.now();
    firstPass=enqueue(VS,commonCode());
    nearPass??=enqueue(VS,arrivalWater());
    if(PP.G?.save?.settings?.planetView)primeCrystal();
    prelinkWorld();
  }
  // LINK_STATUS 在浏览器命中缓存后可能先有结果，底层并行查询还在队列里。
  // 暂存刚用过的程序，等 COMPLETION_STATUS_KHR 也返回再删。避免重载时查询已释放的对象。
  const retired=new Set();
  function retire(p){
    if(!p)return;
    if(parallel)retired.add(p);
    else gl.deleteProgram(p);
  }
  function releaseReady(){
    for(const p of retired)if(gl.getProgramParameter(p,parallel.COMPLETION_STATUS_KHR)){
      gl.deleteProgram(p);retired.delete(p);
    }
  }
  function useWorld(){
    if(retired.size)releaseReady();
    if(worldProgram)return worldProgram;
    if(!firstPass&&!firstProgram){
      parallel=gl.getExtension('KHR_parallel_shader_compile');
      // 没有并行扩展时必须同步完成。只编实体的最终版，避免先编首屏、随后立即丢弃。
      firstPass=enqueue(VS,parallel?commonCode():detailCode());
      nearPass??=enqueue(VS,parallel?arrivalWater():waterCode());
      if(parallel)prelinkWorld();
    }
    if(firstPass){
      const pass=firstPass,liquid=nearPass;firstPass=nearPass=null;
      // 首次进雪地和沙岸就能踩出脚印，精细材质接管时沿用同一张图。
      PP.TRACKS?.prepare(gl,mk,retire);
      try{
        firstProgram=collect(pass);
        nearProgram=collect(liquid);
        if(!parallel){worldProgram=firstProgram;firstProgram=null;return worldProgram;}
        firstProgram.u=new Proxy(firstProgram.u,{get:(u,k)=>u[k]??null});
      }catch(e){
        console.warn('first view',e);
        if(firstProgram)retire(firstProgram);
        else{
          for(const h of liquid.shaders)gl.deleteShader(h);
          retire(liquid.program);
        }
        firstProgram=null;nearProgram=null;
        return worldProgram=mk(VS,worldCode());
      }
    }
    prepareDetail();
    receiveDetail();
    return worldProgram||firstProgram;
  }
  const linked=job=>!job||gl.getProgramParameter(job.program,parallel.COMPLETION_STATUS_KHR);
  function receiveDetail(){
    if(distantPass&&linked(distantPass)){
      const pass=distantPass;distantPass=null;
      try{
        distantProgram=collect(pass);
      }catch(e){console.warn('distant water',e);}
    }
    if(!distantPass&&detailPass&&detailPass.every(job=>job&&linked(job))){
      const jobs=detailPass;detailPass=null;
      const passes=[];
      try{
        for(const job of jobs)passes.push(collect(job));
        // 到齐的同一帧接管。裁剪和拾取仍走各自的单遍程序。
        for(let k=0;k<passes.length;k++){
          const pass=passes[k];
          gl.useProgram(pass);gl.uniform1ui(pass.u.uSurfaceMask,surfaceMasks[k]);
          pass.solidClass=k;
        }
        worldProgram=passes[0];worldProgram.surfaces=passes;
        retire(firstProgram);firstProgram=null;
      }catch(e){
        for(const p of passes)retire(p);
        for(const h of jobs.slice(passes.length+1)){
          for(const shader of h.shaders)gl.deleteShader(shader);
          retire(h.program);
        }
        failedDetail=true;console.warn('world detail',e);
      }
    }
  }
  // 导图和离线取景只显示完整材质，直接提交终态。若交互入口也同时展开，
  // 两边复用同一组任务，取消或显卡重置后不从旧上下文读回任何东西。
  async function fullWorld(){
    if(!init()||gl.isContextLost())return false;
    PP.CROWN_INK?.prepare?.(gl);
    const start=generation;
    if(worldProgram||failedDetail)return !!worldProgram;
    parallel??=gl.getExtension('KHR_parallel_shader_compile');
    if(!parallel)return !!useWorld();
    if(!nearPass&&!nearProgram){
      nearPass=enqueue(VS,arrivalWater());
      prelinkWorld();
    }
    prepareDetail();
    while(!worldProgram&&!failedDetail){
      if(start!==generation||lost())return false;
      if(linked(firstPass)&&linked(nearPass)&&linked(distantPass)&&detailPass?.every(linked)){
        if(firstPass)useWorld();
        else{
          if(nearPass){
            PP.TRACKS?.prepare(gl,mk,retire);
            const pass=nearPass;nearPass=null;
            nearProgram=collect(pass);
          }
          receiveDetail();
        }
        break;
      }
      await new Promise(r=>setTimeout(r,42));
    }
    return start===generation&&!lost()&&!!worldProgram;
  }
  function prepareDetail(elapsed=Infinity){
    if(failedDetail||worldProgram||!parallel||gl.isContextLost())return;
    if(detailPass?.every(Boolean))return;
    // 土层、岩层的程序最慢。先让它们编译，等建模器释放临时缓冲后再添入其余程序。
    // useWorld / fullWorld 不传时间，第一次实际绘制时一定补齐整组。
    if(elapsed<940)return;
    detailPass??=surfaces.map(()=>null);
    const queue=k=>{detailPass[k]??=enqueue(VS,detailCode(k));};
    queue(1);
    if(elapsed>=1370)queue(2);
    if(elapsed>=3570)queue(0);
    if(elapsed>=3250)distantPass??=enqueue(VS,distantWater());
    if(elapsed>=4480)queue(3);
  }
  function entryReady(){
    if(!parallel||lost()||!firstPass)return true;
    if(firstRequested)prepareDetail(performance.now()-firstRequested);
    return linked(firstPass)&&linked(nearPass);
  }
  function worldStage(){
    if(lost())return 'lost';
    return worldProgram?'full':failedDetail?'fallback':firstProgram?'first':firstPass?'preparing':'idle';
  }
  function grainLookup(u){
    gl.activeTexture(gl.TEXTURE12);
    if(!grainTex){
      // 城堡、航行和纵谷共用 512 格噪声。每格预采样平滑曲线的四段，
      // 在连续的纹素间过渡，海面下方和邻岛仍在同一世界坐标取样。
      const lattice=new Uint8Array(512*512),a=new Uint8Array(2048*2048);
      for(let y=-256;y<256;y++)for(let x=-256;x<256;x++){
        let k=Math.imul(x,1597334677)+Math.imul(y,3812015801)+2654435769;
        k=Math.imul(k^(k>>>16),2246822519);
        k=Math.imul(k^(k>>>13),3266489917);
        lattice[(y&511)*512+(x&511)]=(k^(k>>>16))>>>24;
      }
      // 先横后纵。用 17/128 与 111/128 近似三次平滑曲线，控制四段线性插值的最大偏差。
      for(let y=0;y<512;y++)for(let x=0;x<512;x++){
        const i=512*y,j=4*(2048*y+x),v=lattice[i+x],r=lattice[i+((x+1)&511)];
        a[j]=v;a[j+1]=(111*v+17*r+64)>>7;
        a[j+2]=(v+r+1)>>1;a[j+3]=(17*v+111*r+64)>>7;
      }
      for(let i=0;i<a.length;i+=8192){
        const next=(i+8192)%a.length;
        for(let x=0;x<2048;x++){
          const j=i+x,v=a[j],r=a[next+x];
          a[j+2048]=(111*v+17*r+64)>>7;
          a[j+4096]=(v+r+1)>>1;
          a[j+6144]=(17*v+111*r+64)>>7;
        }
      }
      grainTex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,grainTex);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,2048,2048,0,gl.RED,gl.UNSIGNED_BYTE,a);
    }else gl.bindTexture(gl.TEXTURE_2D,grainTex);
    if(u.uGrain)gl.uniform1i(u.uGrain,12);
    gl.activeTexture(gl.TEXTURE0);
  }
  // 画布丢失时 JS 里的纹理、查询、帧缓冲和上传句柄仍是对象，已经不能提交。
  // 保留世界与人物，用原画布的 restored 事件重建。驱动长时间无响应时再尝试新画布。
  let generation=0,lostAt=null,retryAt=0,failures=0;
  const lost=()=>lostAt!=null||!!gl?.isContextLost();
  function contextLost(e){
    if(e.currentTarget!==cv)return;
    e.preventDefault();
    if(lostAt!=null)return;
    generation++;
    PP.CROWN_INK?.cancel?.();
    lostAt=performance.now();
    ok=false;
    firstPass=nearPass=detailPass=distantPass=firstProgram=nearProgram=distantProgram=worldProgram=desktopProgram=desktopPass=null;
    underCover=underPass=valeProgram=valePass=coverProgram=coverPass=prog=progS=parallel=shTex=shFb=moveTex=moveFb=grainTex=null;
    pointPass=points=pickFb=pickColor=hoverBuffer=hoverFence=null;
    pointWaiting=pointFlush=pointUnavailable=hoverFailed=desktopError=failedDetail=false;
    msFb=msRb=msDb=cellsTex=shadowKey=voxT=null;
    msW=msH=0;cellsLayout='';
    schools=new WeakMap();actorShapes=new WeakMap();
    lightingData=new WeakMap();lightSlots.length=0;
    retired.clear();
    passageUntil=passageMB=0;
    PP.DOORWAY?.drop?.(gl);
    PP.ContactShadows?.forget?.(gl);
    PP.TRACKS?.forget?.(gl);
    PP.isle?.deviceLost?.();
  }
  function contextRestored(e){
    if(e.currentTarget!==cv||lostAt==null)return;
    lostAt=null;retryAt=0;ok=null;
  }
  function init() {
    if(ok)return !gl.isContextLost();
    const now=performance.now();
    if(lostAt!=null){
      if(now-lostAt<6000)return false;
      lostAt=null;cv=gl=null;
    }
    if(now<retryAt)return false;
    try {
      if(!gl){
        cv=document.createElement('canvas');
        cv.addEventListener('webglcontextlost',contextLost);
        cv.addEventListener('webglcontextrestored',contextRestored);
        gl=cv.getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:true,preserveDrawingBuffer:true});
        if(!gl)throw new Error('no webgl2');
      }
      if(gl.isContextLost())return false;
      // 21 盏手作灯与遗城、城堡灯可同时存在。最低限度的显卡保留既有 48 个槽位。
      lampCapacity=gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS)>=256?72:48;
      progS = mk(VSS, FSS);
      shTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, shTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SH, SH, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      shFb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, shFb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shTex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      moveTex=gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,moveTex);
      gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,MOVE_SH,MOVE_SH);
      for(const [name,value] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],
        [gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL],
        [gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,name,value);
      moveFb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,moveFb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,moveTex,0);
      gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      ok=true;failures=0;retryAt=0;
    }catch(e){
      if(!failures)console.warn('isle3d',e);
      ok=false;
      retryAt=performance.now()+Math.min(30000,550*2**Math.min(6,failures++));
      if(!gl?.isContextLost())gl=cv=null;
    }
    return ok;
  }
  function release(mesh) { if (mesh && gl && !lost() && (mesh.generation??generation)===generation) { mesh.actors?.forEach(release); gl.deleteVertexArray(mesh.vao); mesh.bufs.forEach((b) => gl.deleteBuffer(b)); } }
  // 深度图只取决于投影参数和投影物的位置，视角、风、动画时间都不进入 VSS。
  let uploadSerial = 0, shadowKey = null;
  // 不打乱三角面的原始先后顺序，透明面、拾取及重面优先级均保留。小批次按风幅扩边。
  const span=192*3;
  function sliceBounds(mesh) {
    const {p,w}=mesh;
    const boxes=new Float32Array(Math.ceil(w.length/span)*6);
    // 仅城堡的预备落脚表需要未扩大过的范围。现有绘制和拾取仍用下方含风幅的包围盒。
    const foot=mesh.courtHint===true?new Int16Array(boxes.length):null;
    if(foot)mesh.courtHint={scope:foot,size:span*3,src:p,tags:mesh.m,wind:w};
    for(let i=0,k=0;i<w.length;i+=span,k+=6){
      let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity,sway=0;
      for(let j=i,end=Math.min(w.length,i+span);j<end;j++){
        const x=p[j*3],y=p[j*3+1],z=p[j*3+2];
        x0=Math.min(x0,x);y0=Math.min(y0,y);z0=Math.min(z0,z);
        x1=Math.max(x1,x);y1=Math.max(y1,y);z1=Math.max(z1,z);
        const a=w[j];
        sway=Math.max(sway,a<=-2032&&a>=-2052?-2048-a:a);
      }
      if(foot){
        foot[k]=Math.floor(x0*16);foot[k+1]=Math.floor(y0*16);foot[k+2]=Math.floor(z0*16);
        foot[k+3]=Math.ceil(x1*16);foot[k+4]=Math.ceil(y1*16);foot[k+5]=Math.ceil(z1*16);
      }
      const margin=.004+.28*sway;
      boxes[k]=(x0+x1)*.5;boxes[k+1]=(y0+y1)*.5;boxes[k+2]=(z0+z1)*.5;
      boxes[k+3]=(x1-x0)*.5+margin;boxes[k+4]=(y1-y0)*.5+margin;boxes[k+5]=(z1-z0)*.5+margin;
    }
    return boxes;
  }
  // 按透视顶点着色器同一坐标系构建五个半空间。拾取只查射线附近的盒子。
  function frustum(f,W,H,pick,frame) {
    const cy=Math.cos(f.yaw),sy=Math.sin(f.yaw),cp=Math.cos(f.pitch),sp=Math.sin(f.pitch);
    const y=Math.tan((f.fov||1.15)*.5),x=y*W/H;
    const coord=pick||(frame?[frame[0]+frame[2]/2,frame[1]+frame[3]/2]:null);
    const ax=coord?(coord[0]*2/W-1)*x:0,ay=coord?(1-coord[1]*2/H)*y:0;
    const dx=pick?x*5/W:frame?x*frame[2]/W:x,dy=pick?y*5/H:frame?y*frame[3]/H:y;
    const plane=(a,b,c)=>{
      const u=MU*((a*cp-c*sp)*cy-b*sy),v=MU*((a*cp-c*sp)*sy+b*cy),z=MZ*(a*sp+c*cp);
      return [u,v,z,Math.abs(u),Math.abs(v),Math.abs(z),u*f.eye[0]+v*f.eye[1]+z*f.eye[2]];
    };
    return [plane(1,0,0),plane(dx-ax,1,0),plane(dx+ax,-1,0),plane(dy-ay,0,1),plane(dy+ay,0,-1)];
  }
  function visible(planes,x,y,z,w,h,d) {
    for(let j=0;j<5;j++){
      const p=planes[j];
      if(p[0]*x+p[1]*y+p[2]*z+p[3]*w+p[4]*h+p[5]*d<p[6])return false;
    }
    return true;
  }
  // 收到一半的世界仍在弯曲，普通相机的视锥会错删画框边正在展开的地块。
  // 对五个平面分别求球面部分在法向上的最大伸出量，剩下的线性部分沿用
  // 场景线程算好的分块包围盒。夜空使用较缓的俯仰，不能拿它代替模型视线。
  function railPlanes(o){
    const v=o.crystal,t=v?.travel;
    if(!t||t.aim[3]<.424)return null;
    const [f,,ratio,near]=t.rail,[base,inv,cp,sp]=v.unit;
    const cam={eye:v.sky.eye,yaw:v.sky.yaw,pitch:Math.atan2(-sp,cp),fov:2*Math.atan(1/f)};
    const planes=frustum(cam,ratio,1);
    const a=t.aim[3],originZ=v.water.floor-base/(inv*MZ);
    const [u,v0]=o.camC;
    planes[0][6]+=near/inv;
    for(const p of planes){
      const center=p[0]*u+p[1]*v0+p[2]*originZ;
      const extent=.936/inv*Math.hypot(p[0]/MU,p[1]/MU,p[2]/MZ);
      p[6]=(p[6]-(1-a)*(center+extent)-.028)/a;
    }
    return planes;
  }
  function wholeSpan(s,start,end){
    if(s.corners)gl.drawElements(gl.TRIANGLES,end-start,gl.UNSIGNED_INT,start*4);
    else gl.drawArrays(gl.TRIANGLES,start,end-start);
  }
  function drawSpan(s,start,end,band){
    if(band==null||!s.groups){wholeSpan(s,start,end);return;}
    const a=s.groups[band];
    let lo=0,hi=a.length>>1;
    while(lo<hi){
      const mid=(lo+hi)>>>1;
      if(a[2*mid+1]<=start)lo=mid+1;else hi=mid;
    }
    for(let i=2*lo;i<a.length&&a[i]<end;i+=2)wholeSpan(s,Math.max(start,a[i]),Math.min(end,a[i+1]));
  }
  function submitRange(s,planes,start,end,band){
    const b=s.bounds;
    if(!b||!planes){drawSpan(s,start,end,band);return;}
    let run=-1,until=0;
    for(let i=Math.floor(start/span)*span;i<end;i+=span){
      const j=i/span*6;
      if(!visible(planes,b[j],b[j+1],b[j+2],b[j+3],b[j+4],b[j+5]))continue;
      if(run!==-1&&i>until+span){drawSpan(s,run,until,band);run=-1;}
      if(run===-1)run=Math.max(start,i);
      until=Math.min(end,i+span);
    }
    if(run!==-1)drawSpan(s,run,until,band);
  }
  // 装在移动载具、转向架和独立站台上的网格按局部原点上传一次。
  // 主材质、遮挡预写、阴影和玻璃逐批使用同一个变换，纹理坐标仍固定在物体上。
  function rigid(gpu,x,y,z,yaw,shadow=true){
    if(!gpu)return null;
    const site={x,y,z,c:Math.cos(yaw),s:Math.sin(yaw)};
    const out=Object.create(gpu);
    out.site=site;out.globeRanges=null;
    out.noShadow=!shadow;
    if(shadow)out.serial=[gpu.serial,x,y,z,yaw].join(',');
    return out;
  }
  // 轨枕、窗框、站屋和转向架都存在各自的局部坐标系里。把视锥逆变换到物体上，
  // 同一帧的预深度和正片共用连续区间。只剔除整块都在画外的批次，保留侧影与窗玻璃。
  function rigInView(s,planes){
    if(!s?.site||!s.bounds||s.stream||s.actors)return true;
    const {x,y,z,c,s:sn}=s.site,b=s.bounds;
    const ranges=s.site.ranges=[];
    const local=planes.map(p=>{
      const a=p[0]*c+p[1]*sn,d=p[1]*c-p[0]*sn;
      return [a,d,p[2],Math.abs(a),Math.abs(d),p[5],p[6]-p[0]*x-p[1]*y-p[2]*z];
    });
    for(let j=0,i=0;j<b.length;j+=6,i+=span){
      if(!visible(local,b[j],b[j+1],b[j+2],b[j+3],b[j+4],b[j+5]))continue;
      const next=Math.min(i+span,s.count),n=ranges.length;
      if(n&&i<=ranges[n-1]+span)ranges[n-1]=next;
      else ranges.push(i,next);
    }
    return ranges.length>0;
  }
  const darkRig=new Float32Array(8);
  function mount(u,site){
    if(!u.uAxle)return;
    if(!site){gl.uniform2f(u.uAxle,0,0);return;}
    gl.uniform2f(u.uAxle,site.c,site.s);
    gl.uniform3f(u.uAnchor,site.x,site.y,site.z);
    const bulbs=u['uSconce[0]'];
    if(bulbs)gl.uniform4fv(bulbs,site.bulbs||darkRig);
  }
  function submit(s,planes,u,band){
    if(s.site)mount(u,s.site);
    gl.bindVertexArray(s.vao);
    const r=planes&&s.site?.ranges;
    if(r)for(let i=0;i<r.length;i+=2)drawSpan(s,r[i],r[i+1],band);
    else submitRange(s,s.site?null:planes,0,s.count,band);
    if(s.site)mount(u,null);
  }
  let schools=new WeakMap();
  function schoolMesh(t){
    let gpu=schools.get(t);
    if(gpu)return gpu;
    const m=new Float32Array(t.n), w=new Float32Array(t.n).fill(-1);
    for(let i=0;i<t.n;i++)m[i]=t.M[(i/3)|0];
    gpu=upload({p:t.P,n:t.N,c:t.C,m,w});
    gpu.instances=gl.createBuffer();
    gpu.bufs.push(gpu.instances);
    gl.bindVertexArray(gpu.vao);gl.bindBuffer(gl.ARRAY_BUFFER,gpu.instances);
    // 朝向、摆尾、体色和拾取号都是实例数据，彩色珊瑚鱼无需单独上传网格。
    for(let i=0;i<5;i++){
      gl.enableVertexAttribArray(5+i);
      gl.vertexAttribPointer(5+i,i===3?2:i===4?3:4,gl.FLOAT,false,68,i===4?56:i*16);
      gl.vertexAttribDivisor(5+i,1);
    }
    gl.bindVertexArray(null);schools.set(t,gpu);
    return gpu;
  }
  function submitSchool(list,planes,u,band){
    const groups=new Map();
    for(const a of list){
      const {shape:b}=a;
      if(planes&&b&&!visible(planes,a.u,a.v,a.z,b.r,b.r,Math.max(b.down,b.up)+.1))continue;
      if(!groups.has(a.template))groups.set(a.template,[]);
      const p=a.pose, pitch=p.pitch||0;
      groups.get(a.template).push(a.u,a.v,a.z,a.len,Math.cos(a.yaw),Math.sin(a.yaw),
        Math.cos(pitch),Math.sin(pitch),p.wag||0,(p.phase||0)%(Math.PI*2),p.k||7,p.squash||0,
        a.id==='turtle'?.17*Math.sin(p.phase||0):0,32*a.pick,
        p.tint?.[0]??1,p.tint?.[1]??1,p.tint?.[2]??1);
    }
    gl.uniform1i(u.uSchool,1);
    for(const [t,poses] of groups){
      const g=schoolMesh(t);
      if(band!=null&&!g.groups[band].length)continue;
      gl.bindVertexArray(g.vao);gl.bindBuffer(gl.ARRAY_BUFFER,g.instances);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(poses),gl.STREAM_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLES,0,t.n,poses.length/17);
    }
    gl.uniform1i(u.uSchool,0);
  }
  // 姿势已经在世界坐标中。常驻模板只上传一次三角索引、色彩和拾取号；
  // 逐帧只更新骨骼驱动后的唯一顶点和法线，避免先展开七八万个重复顶点。
  // 可复用的近景陈设。结构与碰撞始终留在场景本体；细小器物分批启用，
  // 静止时不拷贝位置或法线，也不把二十间屋子的摆设一次装进显存。
  const details=new Map();
  let detailBytes=0,passageUntil=0,passageMB=0;
  // 城堡和门另一侧交替提交，每边都要保留自己的近景。当相机转开、
  // 门关上或穿门完成时，不再续期，下一轮查询按当前这边的容量回收。
  function nearGate(a,b){
    passageUntil=performance.now()+610;
    passageMB=a==='metro'||b==='metro'?17:10;
  }
  const detailStats=()=>({bytes:detailBytes,count:details.size,passage:passageUntil>performance.now()?passageMB:0});
  function trimDetails(limit){
    while(details.size&&detailBytes>limit){
      const key=details.keys().next().value;
      detailBytes-=details.get(key).bytes;
      details.delete(key);
    }
  }
  function releaseWindow(){
    streamValues=null;
    passageUntil=passageMB=0;
    trimDetails(5*1024**2);
    if(gl)PP.DOORWAY?.drop(gl);
  }
  // pk 为 null 时保留原来的逐面拾取号，例如一层楼的所有开关。换档只替换
  // 这一项，不为每一种亮灯组合留下历史版本。移动中的部件仍走当帧网格。
  function detail(mesh,key,make,pk=0,revision,transform){
    const fixed=!transform;
    let t=details.get(key);
    // 由多个部件拼成的动件沿用输入网格的叠片次序。省掉一轮建模时，
    // 后续部件拿到的相位仍需与逐面重建相同，不能让饰片埋进底板。
    const ordered=pk===null||revision!==undefined;
    const phase=ordered?mesh._bk:undefined;
    if(t&&(t.fixed!==fixed||t.revision!==revision||t.mixed!==(pk===null)||t.phase!==phase)){
      detailBytes-=t.bytes;
      details.delete(key);t=null;
    }
    if(!t){
      const piece=new Mesh();
      if(ordered)piece._bk=phase;
      make(piece);
      const len=piece.m.length;
      if(!len)return false;
      const Index=len>65535?Uint32Array:Uint16Array;
      const mixed=pk===null;
      const M=mixed?new Uint32Array(len/3):new Uint8Array(len/3),I=new Index(len);
      for(let j=0;j<len;j++){
        I[j]=j;
        if(j%3===0)M[j/3]=mixed?piece.m[j]:piece.m[j]%32;
      }
      const P=new Float32Array(piece.p),N=new Float32Array(piece.n),C=new Float32Array(piece.c);
      // 普通近景不借用主网格的叠片序号，但风、潮线和遮挡标记仍与常驻面属于同一物体。
      // 原来只给有版本号或逐面拾取的片段保留权重，树冠淡出时缓存的针梢就会单独浮在空中。
      // 普通件的 -1 到 -13 和雪片负偏移仍按旧规则交给自身的深度，避免影响门板和底色。
      let windingDepth=null;
      if(ordered){
        if(piece.w.some(v=>v!==0))windingDepth=new Float32Array(piece.w);
      }else{
        for(let j=0;j<len;j++){
          const w=piece.w[j];
          if(w>0||w< -13)(windingDepth??=new Float32Array(len))[j]=w;
        }
      }
      const bytes=(transform?2:1)*(P.byteLength+N.byteLength)+C.byteLength+I.byteLength+M.byteLength+(windingDepth?.byteLength||0);
      t={P,N,C,I,M,bytes,fixed,windingDepth,mixed,revision,phase,after:piece._bk,sharedDetail:true};
      if(transform){t.vertices=new Float32Array(P.length);t.normals=new Float32Array(N.length);}
      detailBytes+=bytes;
      details.set(key,t);
    }else if(details.size>1){details.delete(key);details.set(key,t);}
    // 港内一帧会同时看见潮墙、住家、床具和临街作坊，整组超过 5 MiB 时
    // 旧的上限会让同一帧的首尾互相挤掉。离港后下一次查询就收回临时余量。
    const local=PP.isle?.dest?.()==='metro'?12:5;
    const limit=(passageUntil&&performance.now()<passageUntil?Math.max(local,passageMB):local)*1024**2;
    trimDetails(Math.max(limit,t.bytes));
    if(ordered)mesh._bk=t.after;
    const code=t.mixed?0:32*pk,{C,I,M}=t;
    // 刚性旋转时保留只读的局部顶点和法线，颜色、层次和索引沿用同一份数据。
    if(transform)transform(t.vertices,t.normals,t.P,t.N);
    const P=t.vertices||t.P,N=t.normals||t.N;
    if(mesh.capturePet?.(t,P,N,code))return true;
    for(let i=0;i<I.length;i++){
      const j=3*i;
      mesh.p.push(P[j],P[j+1],P[j+2]);mesh.n.push(N[j],N[j+1],N[j+2]);
      mesh.c.push(C[j],C[j+1],C[j+2]);mesh.m.push(M[Math.floor(i/3)]+code);mesh.w.push(t.windingDepth?.[i]??0);
    }
    return true;
  }
  let actorShapes=new WeakMap();
  function actorShape(t){
    if(actorShapes.has(t))return actorShapes.get(t);
    const count=t.P.length/3,mat=(t.mixed?new Int32Array(count):new Int16Array(count)).fill(-1);
    let compatible=true;
    const glass=[];
    let presence=0;
    for(let i=0;i<t.I.length;i+=3){
      const m=t.M[i/3];
      presence|=1<<classOf[m&31];
      for(let j=i;j<i+3;j++){
        const k=t.I[j];
        if(mat[k]!==-1&&mat[k]!==m)compatible=false;
        mat[k]=m;
      }
      if((m&31)===MAT.glass||(m&31)===MAT.lake)glass.push(t.I[i],t.I[i+1],t.I[i+2]);
    }
    // 跨材质共享同一顶点的网格仍按三角面展开，保持接缝两侧的材质和拾取结果。
    if(!compatible){actorShapes.set(t,null);return null;}
    let indices=t.I;
    if(glass.length){
      indices=new t.I.constructor(t.I.length+glass.length);
      indices.set(t.I);indices.set(glass,t.I.length);
    }
    // 叠羽已有按片指定的深度顺序，其余模板延续原来的静态或活动角色取值。
    // 可转动的细节件只重传位置与法线。未声明叠层时沿用逐面的零偏移，避免取到活动角色的 -1。
    const w=t.windingDepth?.length===count?t.windingDepth:new Float32Array(count).fill(t.fixed||t.sharedDetail?0:-1);
    const info={mat,presence,indices,glass:glass.length,count:t.I.length,color:t.C,fixed:!!t.fixed,w,linen:t.linen};
    actorShapes.set(t,info);return info;
  }
  // 每个活动角色一个可重复使用的缓冲区，不在模板上保存场景或显卡对象。
  function actorBatch(){
    const staging=[];
    let n=0;
    function capture(t,p,q,pk,closing=0,grip=null){
      const shape=actorShape(t);
      if(!shape)return false;
      const item=staging[n]||(staging[n]={});
      n++;this.actorBatch=batch;
      item.palms=t.palms;
      item.left=grip?.[0]||0;item.right=grip?.[1]||0;
      item.shape=shape;item.pk=pk;item.eyelids=closing?t.eyelids:null;item.closing=closing;
      // 静态片段保持只读，避免动态角色占用同一个槽位时改写模板。
      item.fixed=t.fixed?t:null;
      if(item.fixed)return true;
      const size=t.P.length;
      if(!item.p||item.p.length<size){
        // 眨眼、说话等短动作只改变少量顶点，留一点余量。
        const room=Math.ceil(size/4096)*4096;
        item.p=new Float32Array(room);item.n=new Float32Array(room);
      }
      item.p.set(p.subarray(0,size));item.n.set(q.subarray(0,size));return true;
    }
    capture.eyelids=true;
    // 眼睑与前掌各自只有一小段渐变色。静止时无上传，放开时用模板原色覆盖该段。
    function tint(slot,shape,{start,target},weight){
      const len=target.length;
      gl.bindBuffer(gl.ARRAY_BUFFER,slot.bufs[2]);
      if(!weight){
        gl.bufferSubData(gl.ARRAY_BUFFER,start*4,shape.color,start,len);
      }else{
        if(!slot.tint||slot.tint.length<len)slot.tint=new Float32Array(len);
        for(let j=0;j<len;j++){
          const a=shape.color[start+j];
          slot.tint[j]=a+(target[j]-a)*weight;
        }
        gl.bufferSubData(gl.ARRAY_BUFFER,start*4,slot.tint,0,len);
      }
    }
    const batch={
      begin(){n=0;return capture;},
      upload(slots){
        if(!slots)slots=[];
        for(let i=0;i<n;i++){
          const {shape,p,n:normal,pk}=staging[i];
          let slot=slots[i];
          if(!slot){
            slot=slots[i]={vao:gl.createVertexArray(),bufs:[]};
            gl.bindVertexArray(slot.vao);
            for(let j=0;j<5;j++){
              const b=slot.bufs[j]=gl.createBuffer();
              gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.enableVertexAttribArray(j);
              gl.vertexAttribPointer(j,j<3?3:1,gl.FLOAT,false,0,0);
            }
            slot.bufs[5]=gl.createBuffer();
            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,slot.bufs[5]);
          }else gl.bindVertexArray(slot.vao);
          if(slot.shape!==shape){
            if(shape.linen){
              const rest=slot.bufs[6]||(slot.bufs[6]=gl.createBuffer());
              gl.bindBuffer(gl.ARRAY_BUFFER,rest);
              gl.bufferData(gl.ARRAY_BUFFER,shape.linen,gl.STATIC_DRAW);
              gl.enableVertexAttribArray(10);gl.vertexAttribPointer(10,3,gl.FLOAT,false,0,0);
            }else if(slot.bufs[6])gl.disableVertexAttribArray(10);
            gl.bindBuffer(gl.ARRAY_BUFFER,slot.bufs[2]);
            gl.bufferData(gl.ARRAY_BUFFER,shape.color,gl.STATIC_DRAW);
            gl.bindBuffer(gl.ARRAY_BUFFER,slot.bufs[4]);gl.bufferData(gl.ARRAY_BUFFER,shape.w,gl.STATIC_DRAW);
            gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,shape.indices,gl.STATIC_DRAW);
            slot.type=shape.indices.BYTES_PER_ELEMENT===2?gl.UNSIGNED_SHORT:gl.UNSIGNED_INT;
            slot.offset=shape.count*shape.indices.BYTES_PER_ELEMENT;
          }
          // 固定索引、拾取号与其余花色都不动。恢复睁眼颜色时复用原始模板，
          // 也不让一次眨眼导致后续角色、前景陈设的整批显存槽位错位。
          const item=staging[i],same=slot.shape===shape;
          if(!same||slot.closing!==item.closing){
            for(const seg of item.eyelids||(same&&slot.eyelids)||[])tint(slot,shape,seg,item.closing);
            slot.closing=item.closing;slot.eyelids=item.eyelids;
          }
          if(item.palms){
            if(item.left!==(same?slot.left:0))tint(slot,shape,item.palms[0],item.left);
            if(item.right!==(same?slot.right:0))tint(slot,shape,item.palms[1],item.right);
            slot.left=item.left;slot.right=item.right;
          }
          if(slot.pk!==pk||slot.shape!==shape){
            const a=new Float32Array(shape.mat.length);
            for(let j=0;j<a.length;j++)a[j]=shape.mat[j]+pk;
            gl.bindBuffer(gl.ARRAY_BUFFER,slot.bufs[3]);gl.bufferData(gl.ARRAY_BUFFER,a,gl.STATIC_DRAW);
          }
          if(!shape.fixed||slot.shape!==shape){
            const fixed=staging[i].fixed;
            const usage=fixed?gl.STATIC_DRAW:gl.STREAM_DRAW;
            gl.bindBuffer(gl.ARRAY_BUFFER,slot.bufs[0]);gl.bufferData(gl.ARRAY_BUFFER,fixed?.P||p,usage,0,shape.color.length);
            gl.bindBuffer(gl.ARRAY_BUFFER,slot.bufs[1]);gl.bufferData(gl.ARRAY_BUFFER,fixed?.N||normal,usage,0,shape.color.length);
          }
          slot.pk=pk;slot.shape=shape;
        }
        gl.bindVertexArray(null);
        while(slots.length>n)release(slots.pop());
        if(staging.length>n+4)staging.length=n;
        return slots;
      }
    };
    return batch;
  }
  function actors(s,glass=false,u,band){
    if(!s.actors)return;
    // 乘客批次和动态车身共用局部坐标；阴影遍已在批次外统一绑定。
    if(s.site&&u)mount(u,s.site);
    for(const slot of s.actors){
      if(band!=null&&!(slot.shape.presence&(1<<band)))continue;
      const count=glass?slot.shape.glass:slot.shape.count;
      if(!count)continue;
      gl.bindVertexArray(slot.vao);
      gl.drawElements(gl.TRIANGLES,count,slot.type,glass?slot.offset:0);
    }
    if(s.site&&u)mount(u,null);
  }
  // 保留原三角面、深度和索引顺序。把连续出现的同类面记成起止区间，
  // 少量夹杂面直接由顶点材质掩码跳过，免得每一小撮草都增加一次绘制。
  function surfaceRanges(mesh){
    const ids=[],groups=[[],[],[],[]],codes=mesh.m;
    for(let i=0;i<codes.length;i+=3){
      const mat=codes[i]&31;
      if(mat===MAT.glass||mat===MAT.lake)ids.push(i,i+1,i+2);
      const ranges=groups[classOf[mat]],p=ranges.length;
      if(!p||i>ranges[p-1]+192)ranges.push(i,i+3);
      else ranges[p-1]=i+3;
    }
    return {groups,indices:ids.length?new Uint32Array(ids):null};
  }
  // 透明面序列、视锥批次由建模线程先算好。大模型分多次上传，没传完前不交给绘制器。
  // 水晶球和普通世界共享已上传的顶点与拾取号。这里只缓存区间，避免再传或复制整份模型。
  // 半透明索引按顶点递增，二分一次即可得到玻璃和水面的同一区间。
  function globeRanges(mesh,ids){
    if(!mesh.globeLayers)return null;
    const indexBefore=x=>{
      let lo=0,hi=ids?.length||0;
      while(lo<hi){
        const i=(lo+hi)>>>1;
        if(ids[i]<x)lo=i+1;else hi=i;
      }
      return lo;
    };
    const ranges=rows=>rows?.map(([start,end,layer=0])=>{
      if(end===-1)end=mesh.w.length;
      const i=indexBefore(start);
      return {start,n:end-start,layer,i,np:indexBefore(end)-i};
    });
    return {wet:ranges(mesh.globeLayers.wet),dry:ranges(mesh.globeLayers.dry)};
  }
  function globeDraw(s,o,u,glass=false,planes=null,band){
    const frame=o.crystal;
    const spans=s.globeRanges?.[frame.submerged?'wet':'dry'];
    if(!spans)return false;
    const water=frame.water,parts=glass?'np':'n';
    let layer=0;
    const use=next=>{
      if(layer===next)return;
      if(u.uShell)gl.uniform4f(u.uShell,water.cu||0,water.cv||0,water.r,next);
      layer=next;
    };
    gl.bindVertexArray(s.vao);
    try{
      for(const range of spans){
        if(!range[parts])continue;
        use(range.layer);
        if(glass)gl.drawElements(gl.TRIANGLES,range.np,gl.UNSIGNED_INT,(range.i+(s.corners?s.count:0))*4);
        else submitRange(s,planes,range.start,range.start+range.n,band);
      }
    }finally{use(0);}
    return true;
  }
  // 碰撞仍用完整网格。只在上传前合并相邻面完全相同的角点，保留三角形与玻璃的原始顺序。
  // 缝线、背面、尖角及不同拾取号常会共用空间位置，必须连同法线、颜色、材质和风权重比较。
  function compactSurface(mesh,glass){
    const {p,n,c,m,w}=mesh,count=w.length;
    if(count<96000&&!mesh.apron)return null;
    const order=new Uint32Array(count+(glass?.length||0));
    const cache=new Uint32Array(4096);
    let unique=0;
    for(let i=0,x=0;i<count;i++,x+=3){
      const k=((p[x]*1613)^(p[x+1]*331)^(p[x+2]*79))&4095;
      const a=cache[k],y=a*3;
      if(a<i&&i-a<64&&Object.is(p[x],p[y])&&Object.is(p[x+1],p[y+1])&&Object.is(p[x+2],p[y+2])&&
        Object.is(n[x],n[y])&&Object.is(n[x+1],n[y+1])&&Object.is(n[x+2],n[y+2])&&
        Object.is(c[x],c[y])&&Object.is(c[x+1],c[y+1])&&Object.is(c[x+2],c[y+2])&&Object.is(m[i],m[a])&&Object.is(w[i],w[a])){
        order[i]=order[a];
      }else{cache[k]=i;order[i]=unique++;}
    }
    // 复用太少时，索引本身会比省下来的顶点大。
    if(unique>count*.86)return null;
    const vertices=new Float32Array(unique*11);
    for(let i=0,x=0,j=0;i<count;i++,x+=3){
      if(order[i]!==j)continue;
      let a=3*j;
      vertices[a]=p[x];vertices[a+1]=p[x+1];vertices[a+2]=p[x+2];
      a+=unique*3;
      vertices[a]=n[x];vertices[a+1]=n[x+1];vertices[a+2]=n[x+2];
      a+=unique*3;
      vertices[a]=c[x];vertices[a+1]=c[x+1];vertices[a+2]=c[x+2];
      vertices[unique*9+j]=m[i];vertices[unique*10+j]=w[i];j++;
    }
    if(glass)for(let i=0;i<glass.length;i++)order[count+i]=order[glass[i]];
    return {vertices,order};
  }
  function channels(mesh,packed){
    if(!packed)return [mesh.p,mesh.n,mesh.c,mesh.m,mesh.w];
    const v=packed.vertices,n=v.length/11;
    return [v.subarray(0,3*n),v.subarray(3*n,6*n),v.subarray(6*n,9*n),v.subarray(9*n,10*n),v.subarray(10*n)];
  }
  function staticIndex(mesh){
    const {groups,indices}=surfaceRanges(mesh);
    return {groups,bounds:mesh.rigid||mesh.p.length>36000?sliceBounds(mesh):null,indices,globeRanges:globeRanges(mesh,indices),
      packed:compactSurface(mesh,indices)};
  }
  function stageUpload(mesh,info){
    if(!init())throw Error('静态场景未能连接绘制器');
    const data=channels(mesh,info.packed);
    const elements=info.packed?.order||info.indices;
    if(elements)data.push(elements);
    const out={generation,vao:gl.createVertexArray(),bufs:[],stream:false,groups:info.groups,transparent:info.indices?.length||0,count:info.cornerCount??mesh.p.length/3,bounds:info.bounds,globeRanges:info.globeRanges};
    out.corners=!!info.packed;
    let i=0,offset=0,stopped=false;
    function cancel(){
      if(!stopped){stopped=true;release(out);}
    }
    function step(ms){
      if(stopped||out.generation!==generation||lost())return null;
      const start=performance.now();
      gl.bindVertexArray(out.vao);
      try{
        while(i<data.length){
          const arr=data[i],kind=i<5?gl.ARRAY_BUFFER:gl.ELEMENT_ARRAY_BUFFER;
          const buffer=out.bufs[i]||(out.bufs[i]=gl.createBuffer());
          gl.bindBuffer(kind,buffer);
          if(!offset){
            if(arr.byteLength<=4194304){
              gl.bufferData(kind,arr,gl.STATIC_DRAW);offset=arr.length;
            }else gl.bufferData(kind,arr.byteLength,gl.STATIC_DRAW);
            if(i<5){
              gl.enableVertexAttribArray(i);
              gl.vertexAttribPointer(i,i<3?3:1,gl.FLOAT,false,0,0);
            }
          }
          if(offset<arr.length){
            const n=Math.min(786432,arr.length-offset);
            gl.bufferSubData(kind,offset*4,arr,offset,n);offset+=n;
          }
          if(offset===arr.length){i++;offset=0;}
          if(i<data.length&&ms!=null&&performance.now()-start>=ms)return null;
        }
        stopped=true;out.serial=++uploadSerial;
        return out;
      }catch(err){cancel();throw err;}
      finally{gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);}
    }
    return {step,cancel};
  }
  // 动物和水域动态顶点常以普通数组到达。一份临时转换空间可给五个通道复用，
  // bufferData 返回时驱动已经取得所需字节。超大单次更新不长期占用桌宠内存。
  let streamValues;
  function streamAttribute(data){
    if(data instanceof Float32Array)return data;
    const n=data.length;
    if(!n||n>262144)return new Float32Array(data);
    if(!streamValues||streamValues.length<n){
      const size=Math.max(256,2**Math.ceil(Math.log2(n)));
      streamValues=new Float32Array(size);
    }
    streamValues.set(data);
    return streamValues.subarray(0,n);
  }
  function upload(mesh, old, stream = false) {
    if (!init()) throw new Error('3D 渲染初始化失败，请检查显卡驱动');
    const reuse = stream && old && old.stream && old.generation===generation;
    if (!reuse) release(old);
    const out = reuse ? old : { generation, vao: gl.createVertexArray(), bufs: [], stream };
    gl.bindVertexArray(out.vao);
    const {groups,indices:ids}=surfaceRanges(mesh);
    out.groups=groups;
    const packed=stream?null:compactSurface(mesh,ids);
    const attrs=channels(mesh,packed);
    out.corners=!!packed;
    for (let i = 0; i < attrs.length; i++) {
      const b = out.bufs[i] || (out.bufs[i] = gl.createBuffer());
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      const attr=attrs[i];
      const data=stream?streamAttribute(attr):(attr instanceof Float32Array?attr:new Float32Array(attr));
      gl.bufferData(gl.ARRAY_BUFFER,data,stream?gl.STREAM_DRAW:gl.STATIC_DRAW);
      if (!reuse) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, i < 3 ? 3 : 1, gl.FLOAT, false, 0, 0);
      }
    }
    // 保留原始混合顺序和拾取编号。第二遍只提交窗玻璃和湖面，避免重画整座城堡。
    out.transparent=ids?.length||0;
    if(!stream)out.globeRanges=globeRanges(mesh,ids);
    const elements=packed?.order||ids;
    if(elements){
      const index = out.bufs[5] || (out.bufs[5] = gl.createBuffer());
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,elements,stream ? gl.STREAM_DRAW : gl.STATIC_DRAW);
    }
    gl.bindVertexArray(null);
    out.count = mesh.p.length / 3;
    out.bounds = !stream && (mesh.rigid||out.count>12000) ? sliceBounds(mesh) : null;
    out.school = mesh.school || null;
    out.feet=mesh.feet||null;
    if(mesh.actorBatch)out.actors=mesh.actorBatch.upload(out.actors);
    else if(out.actors){out.actors.forEach(release);out.actors=null;}
    out.serial = ++uploadSerial;
    return out;
  }
  // 太阳方向（真实空间里指向太阳）→ 光照空间的基
  function lightBasis(s) {
    const l = Math.hypot(...s), L = s.map((x) => x / l); let ax = [L[1], -L[0], 0]; const al = Math.hypot(...ax) || 1; ax = ax.map((x) => x / al);
    const ay = [L[1] * ax[2] - L[2] * ax[1], L[2] * ax[0] - L[0] * ax[2], L[0] * ax[1] - L[1] * ax[0]];
    return { L, m: [ax[0], ay[0], L[0], ax[1], ay[1], L[1], ax[2], ay[2], L[2]] };
  }
  // 画一帧。scenes: [上传好的网格]；o: {w,h, ox,oy,k（一个小岛像素 = k 个屏幕像素）, iw,ih, sun, sunCol, sky, gnd, lit, time, cut, skyTop, skyBot, rain, inside, center:[u,v,z], radius, scissor, shadow}
  // 第一人称用 4 倍抗锯齿画到一张多重采样的画布上，再拷回来：细栏杆、窗格、树枝不再时有时无地闪
  let msFb = null, msRb = null, msDb = null, msW = 0, msH = 0;
  function msaaFb(W, H) {
    if (msFb && msW === W && msH === H) return msFb;
    const n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) || 0); if (n < 2) return null;
    if (!msFb || msW !== W || msH !== H) {
      if (!msFb) { msFb = gl.createFramebuffer(); msRb = gl.createRenderbuffer(); msDb = gl.createRenderbuffer(); }
      gl.bindRenderbuffer(gl.RENDERBUFFER, msRb); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA8, W, H);
      gl.bindRenderbuffer(gl.RENDERBUFFER, msDb); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, W, H);
      gl.bindFramebuffer(gl.FRAMEBUFFER, msFb); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, msRb); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, msDb);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); msFb = null; return null; }
      msW = W; msH = H;
    }
    return msFb;
  }
  // 只在灯位或房间布局变化时生成空间索引，开关和昼夜变化只更新灯光强度。
  let cellsTex=null,cellsLayout='';
  let lampCapacity=48;
  const packedLamps=new Float32Array(72*4);
  function bindLightCells(u,o,reuse){
    const rooms=(o.rlights||[]).slice(0,40),bulbs=(o.bulbs||[]).slice(0,lampCapacity);
    const layout=reuse?cellsLayout:rooms.map(b=>b.a.join(',')+','+b.b.join(',')).join('|')+'#'+(o.wideLights?'wide':'local')+bulbs.map(b=>b[0]+','+b[1]+','+b[2]).join('|');
    gl.activeTexture(gl.TEXTURE2);
    if(!cellsTex){
      cellsTex=gl.createTexture();gl.bindTexture(gl.TEXTURE_3D,cellsTex);
      gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
      gl.texStorage3D(gl.TEXTURE_3D,1,gl.RGBA8UI,128,64,32);
    }else gl.bindTexture(gl.TEXTURE_3D,cellsTex);
    if(layout!==cellsLayout){
      const data=new Uint8Array(64*64*32*8);
      const place=(id,x,y,z,rx,ry,rz)=>{
        const i0=Math.max(0,Math.floor((24+x-rx)/1.5)),i1=Math.min(63,Math.floor((24+x+rx)/1.5));
        const j0=Math.max(0,Math.floor((24+y-ry)/1.5)),j1=Math.min(63,Math.floor((24+y+ry)/1.5));
        const k0=Math.max(0,Math.floor((32+z-rz)/4)),k1=Math.min(31,Math.floor((32+z+rz)/4));
        for(let k=k0;k<=k1;k++)for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
          const base=((k*64+j)*64+i)*8;
          let offset=0;while(offset<8&&data[base+offset])offset++;
          if(offset===8)data[base]=255;else data[base+offset]=id+1;
        }
      };
      rooms.forEach(({a,b},i)=>{
        const r=b[0]<0?1.36-b[0]:Math.hypot(b[0]+1.36,b[1]+1.36);
        place(i,a[0],a[1],(b[2]+b[3])/2,r,r,(b[3]-b[2])/2+1.26);
      });
      const radius=o.wideLights?6.72:4.75;
      bulbs.forEach(([x,y,z],i)=>place(40+i,x,y,z,radius,radius,radius*2.45));
      gl.texSubImage3D(gl.TEXTURE_3D,0,0,0,0,128,64,32,gl.RGBA_INTEGER,gl.UNSIGNED_BYTE,data);
      cellsLayout=layout;
    }
    gl.uniform1i(u.uCells,2);
    gl.uniform1i(u.uLampN,bulbs.length);
    gl.uniform1i(u.uWideLight,o.wideLights?1:0);
    if(bulbs.length){
      bulbs.forEach((l,i)=>packedLamps.set(l,i*4));
      gl.uniform4fv(u['uLamp[0]'],packedLamps,0,bulbs.length*4);
    }
    gl.activeTexture(gl.TEXTURE0);
  }
  function draw(scenes, o) {
    if (!init()) return null;
    if(o.fp&&o.horizon&&PP.HORIZON?.worldSky&&PP.SKYLANDS?.globalEye?.(o)){
      o={...o,horizon:PP.HORIZON.worldSky(o.horizon)};
    }
    const W = Math.max(2, Math.round(o.w)), H = Math.max(2, Math.round(o.h));
    // 同一颗球与方窗只切换视区。在一张够用的画布上沿左下角绘制，
    // 避免方向切换时同步清空尚在合成的 GL 与多重采样缓冲。超大窗口不长期占用这块显存。
    const bw=o.lensBuffer?.w||W,bh=o.lensBuffer?.h||H;
    const keepSurface=!o.portTarget&&(o.crystal||o.travelNear!=null||o.travelGlass)&&
      cv.width>=bw&&cv.height>=bh&&cv.width*cv.height<=2100000;
    if(!o.portTarget&&!keepSurface){
      if(cv.width!==bw)cv.width=bw;
      if(cv.height!==bh)cv.height=bh;
    }
    const beyond=o.beyond&&PP.DOORWAY?.render(gl,draw,o,W,H);
    // 首次确认缓冲是否完整会同步等待前面已提交的绘制。只给本帧要用的目标验一次，
    // 放在投影和近景之前；球窗、分区渲染及设备无法多采样时沿用原有路径。
    const wantsAA=o.msaa&&!o.mode&&!o.cutPass&&!o.scissor&&!o.occ&&!o.pickAt;
    const opening=wantsAA&&!msFb&&o.fp&&!o.cel&&!o.portTarget&&!o.crystal&&!keepSurface;
    const initial=opening?msaaFb(bw,bh):null;
    if(initial){
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      if(o.contactShadows!==false)PP.ContactShadows?.prepare?.(gl,mk,W,H);
      if(o.horizon?.info?.loaded&&PP.HORIZON)PP.TIDEWATER?.prepareFrame?.(gl,o,mk);
    }
    prog=o.pickAt&&!o.mode&&!o.occ&&!o.diorama?coverage(o.vale):o.vale?vale(o.vale):selectProgram(o.diorama);
    const lb = lightBasis(o.sun || [-0.55, 0.42, 0.72]), c = o.center || [30, 30, 10], cm = [c[0] * MU, c[1] * MU, c[2] * MZ], R = o.radius || 150;
    const off = [0, 1, 2].map((i) => lb.m[i] * cm[0] + lb.m[i + 3] * cm[1] + lb.m[i + 6] * cm[2]);
    const stationInk=o.arch?.station?.key==='antarctic'||o.horizon?.id==='antarctic';
    const setL = (p) => { PP.CROWN_INK?.bind(gl,p.u,stationInk,o.diorama&&o.solid);gl.uniformMatrix3fv(p.u.uL, false, lb.m); gl.uniform3f(p.u.uLs, 1 / R, 1 / R, 1 / R); gl.uniform3f(p.u.uLo, off[0], off[1], off[2]); };
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    let exposure=null;
    // 只有相机所在一侧负责眼前的雨雪和遮雨图。远端仍用当地湿度和天气计算天空与雾色。
    const precipitation=!o.portTarget&&o.fp&&!o.mode&&!o.pickAt&&!o.scissor&&!o.occ&&!o.cutPass&&(o.rain||o.flakes);
    if(precipitation){
      gl.disable(gl.SCISSOR_TEST);
      exposure=PP.WEATHER3D?.prepare(gl,scenes,o,mk,drawSpan);
    }
    // 门外的树影按目的地和太阳方向缓存。动态居民另投脚影，不能每次动一下就重画整座岛。
    const remote=o.portShadow;
    const casters=o.shadow!==false&&!o.cutPass&&!o.pickAt&&!o.mode
      ? scenes.filter(s=>s&&!s.noShadow&&(!remote||!s.stream)) : null;
    const key=casters?[...lb.m,...off,R,...casters.map(s=>s.serial)].join('|'):null;
    if (key !== null && key !== (remote?remote.key:shadowKey)) {
      const size=remote?.size||SH;
      gl.bindFramebuffer(gl.FRAMEBUFFER, remote?.buffer||shFb); gl.viewport(0, 0, size, size); gl.disable(gl.SCISSOR_TEST); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(progS); setL(progS); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2, 4);
      for(const s of casters){
        if(s.site)mount(progS.u,s.site);
        gl.bindVertexArray(s.vao);drawSpan(s,0,s.count);actors(s);
        if(s.site)mount(progS.u,null);
      }
      gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if(remote)remote.key=key;
      else shadowKey=key;
    }
    const soles=gatherGrass(scenes,o.fp?.eye);
    const padPos=[],load=[];
    for(const [x,y,z,r,w] of soles){padPos.push(x,y,z,r);load.push(w);}
    const castMotion=key!==null&&!o.occ&&o.motionShadows!==false&&scenes.some(s=>s?.feet?.length);
    if(castMotion){
      gl.bindFramebuffer(gl.FRAMEBUFFER,moveFb);gl.viewport(0,0,MOVE_SH,MOVE_SH);
      gl.disable(gl.SCISSOR_TEST);gl.clearDepth(1);gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(progS);setL(progS);
      for(const s of scenes)if(s?.feet?.length){
        if(s.site)mount(progS.u,s.site);
        gl.bindVertexArray(s.vao);drawSpan(s,0,s.count);actors(s);
        if(s.site)mount(progS.u,null);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    }
    if (o.pickAt) { if (!pickFb) { pickFb = gl.createFramebuffer(); const t = pickColor = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 1, 1); const rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, 1, 1); gl.bindFramebuffer(gl.FRAMEBUFFER, pickFb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb); } gl.bindFramebuffer(gl.FRAMEBUFFER, pickFb); gl.viewport(-Math.round(o.pickAt[0]), -Math.round(H - 1 - o.pickAt[1]), W, H); }
    else { gl.viewport(0, 0, W, H); var ms = opening ? initial : wantsAA ? msaaFb(keepSurface?cv.width:bw,keepSurface?cv.height:bh) : null; /* 0.32：浮岛视图精细画质也开 4 倍抗锯齿 */ if(ms||o.portTarget)gl.bindFramebuffer(gl.FRAMEBUFFER,ms||o.portTarget); }
    if (o.scissor) { gl.enable(gl.SCISSOR_TEST); const s = o.scissor; gl.scissor(Math.floor(s[0]), Math.floor(H - s[1] - s[3]), Math.ceil(s[2]), Math.ceil(s[3])); } else gl.disable(gl.SCISSOR_TEST);
    if(!o.pickAt&&(o.portTarget||o.vale&&!o.crystal))gl.clearColor(...(o.skyBot||[.67,.81,.92]),1);
    else gl.clearColor(0, 0, 0, 0);
    gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const coast=o.coast??(o.horizon?.id==='sea'?1:o.horizon?.id==='beach'?2:o.horizon?.id==='metro'?3:
      o.horizon?.id==='lake'?-1:o.horizon?.id==='brook'?-2:0);
    function bindView(pass,transparent=false){
      gl.useProgram(pass); setL(pass);
      const u = pass.u;
      if(u['uPaperTurn[0]']&&PP.FURN?.paperAngles){
        gl.uniform4fv(u['uPaperTurn[0]'],PP.FURN.paperAngles(PP.G?.save?.econ?.layout));
      }
      if(u.uSoleN){
        gl.uniform1i(u.uSoleN,load.length);
        if(load.length){
          gl.uniform4fv(u['uSole[0]'],padPos);
          gl.uniform1fv(u['uSoleLoad[0]'],load);
        }
      }
      gl.uniform4f(u.uView, o.ox, o.oy, 2 * o.k / W, 2 * o.k / H);
      if(u.uSpringFog)PP.DEPTH_LIGHT.bind(gl,u,o.vale);
      if(u.uOceanLens){
        // 在没有海面的一帧也指定纹理单元，避免与 0 号阴影贴图类型冲突。
        gl.uniform1i(u.uOceanZ,14);gl.uniform1i(u.uOceanScene,15);
        gl.uniform4f(u.uOceanLens,0,0,0,0);
      }
      if(u.uCrystal)gl.uniform4fv(u.uCrystal,o.crystal?.unit||[0,0,0,0]);
      if(u.uRail){
        const track=o.crystal?.travel;
        gl.uniform4fv(u.uRail,track?.rail||[0,0,0,o.travelNear||0]);
        gl.uniform4fv(u.uOrigin,track?.aim||[0,0,0,0]);
      }
      if(u.uDepthChart){
        gl.uniform1i(u.uDepthChart,10);
        if(o.crystal?.water.cut===2){
          gl.activeTexture(gl.TEXTURE10);
          gl.bindTexture(gl.TEXTURE_2D,PP.CRYSTAL.depths(gl,o.crystal.id));
          gl.activeTexture(gl.TEXTURE0);
        }
      }
      if(u.uBathy){
        const b=o.crystal?.water;
        if(b){
          gl.uniform4f(u.uBathy,b.floor,b.boost,b.lip,b.cut);
          if(b.cut===1&&u.uSpringInv)gl.uniform2f(u.uSpringInv,1/b.ru,1/b.rv);
          if(u.uShell)gl.uniform4f(u.uShell,b.cu||0,b.cv||0,b.r,0);
        }else gl.uniform4f(u.uBathy,0,0,0,0);
      }
      gl.uniform3fv(u.uSun, lb.L); gl.uniform3fv(u.uSunCol, o.sunCol || [0.85, 0.8, 0.7]); gl.uniform3fv(u.uSkyCol, o.sky || [0.5, 0.56, 0.68]); gl.uniform3fv(u.uGndCol, o.gnd || [0.36, 0.33, 0.36]);
      { const c = o.clip; if (u.uClip) { gl.uniform4f(u.uClip, c ? c[0] : 0, c ? c[1] : 0, c ? c[2] : 1, c ? c[3] : 0); gl.uniform4f(u.uClipS, c ? c[4] : 0, c ? c[5] : 0, c ? c[6] : 0, c ? c[7] : 0); if (u.uClipLo) gl.uniform1f(u.uClipLo, c ? c[8] : -1e6); } } gl.uniform1f(u.uLit, o.lit || 0); gl.uniform1f(u.uTime, o.time || 0); gl.uniform1f(u.uCut, o.cut == null ? -1e6 : o.cut); gl.uniform1f(u.uRain, o.rain || 0); gl.uniform1f(u.uInside, o.inside ? 1 : 0); gl.uniform1f(u.uShadow, o.shadow === false ? 0 : 1); gl.uniform1f(u.uPost, o.posterize || 0); gl.uniform1f(u.uMode, o.mode || 0); gl.uniform1f(u.uCel, o.cel ? 1 : 0); if (u.uOcc) gl.uniform1f(u.uOcc, o.occ ? 1 : 0);
      { const yaw = o.yaw || 0, A = o.pitch ? o.pitch[0] : 1, B = o.pitch ? o.pitch[1] : 1, c = Math.cos(yaw), s = Math.sin(yaw), cc = o.camC || [24, 23];
        gl.uniform4f(u.uCam, c, s, cc[0], cc[1]); gl.uniform2f(u.uPit, A, B);
        // 看过来的方向（世界空间），双面光照时用来判断哪一面朝着相机
        gl.uniform3f(u.uVd, MU * (c + s), MU * (c - s), 2 * MZ * A / Math.max(0.3, B)); }
      if(o.crystal){
        const [,,c,s]=o.crystal.unit,az=o.crystal.sky.yaw;
        gl.uniform3f(u.uVd,-Math.cos(az)*c,-Math.sin(az)*c,s);
      }
      {
        const f=o.fp,eye=f?.eye||o.crystal?.travel&&o.crystal.sky.eye;
        if(u.uFP){
          gl.uniform4f(u.uFP,eye?eye[0]*MU:0,eye?eye[1]*MU:0,eye?eye[2]*MZ:0,f?1:0);
          if(u.uFP2)gl.uniform4f(u.uFP2,f?f.yaw:0,f?f.pitch:0,f?1/Math.tan((f.fov||1.15)/2):1,W/H);
        }
      }
      gl.uniform1f(u.uWind, o.wind || 0); gl.uniform1f(u.uMir, o.mirror ? -1 : 1); gl.uniform1f(u.uPick, o.pickAt ? 1 : 0); gl.uniform1f(u.uH, H);
      if(u.uTownVeil){
        const veil=o.fp?.townVeil;
        if(veil)gl.uniform4fv(u.uTownVeil,veil);
        else gl.uniform4f(u.uTownVeil,0,0,0,0);
      }
      if(u.uWildVeil){
        const veil=o.fp?.wildVeil;
        if(veil)gl.uniform3fv(u.uWildVeil,veil);
        else gl.uniform3f(u.uWildVeil,0,0,0);
      }
      if(u.uLineView){
        const q=o.fp?.rodCover;
        if(q?.tip&&q.strength>0){
          gl.uniform4f(u.uLineView,q.line.u*MU,q.line.v*MU,(q.line.z+.349)*MZ,q.strength);
          gl.uniform3f(u.uLineTip,q.tip[0]*MU,q.tip[1]*MU,q.tip[2]*MZ);
        }else gl.uniform4f(u.uLineView,0,0,0,0);
      }
      if(u.uLeafEye){
        const a=o.fp?.canopy;
        if(a)gl.uniform4f(u.uLeafEye,a[0]*MU,a[1]*MU,a[2]*MZ,a[3]*MU);
        else gl.uniform4f(u.uLeafEye,0,0,0,0);
      }
      if(u.uPassage)gl.uniform1f(u.uPassage,o.arch?1:0);
      if(u.uStratum)gl.uniform3fv(u.uStratum,PP.rockWeather(o.arch?.station?.key||o.horizon?.id));
      if(u.uOffshore){
        const site=o.arch?.station||PP.AIRWAYS?.get(o.horizon?.id);
        const sea=PP.TIDEWAY?.WATER;
        const line=site&&Number.isFinite(sea)?sea-site.h:-500;
        // 外海与岛内水域有高差。车窗、栈桥和低空驾驶舱在水池下方时仍在空气中。
        // 群岛外海可见时，步行、从空中登岛和乘火车都用同一条实测岸线。
        // 只有没有外海的独立取景需要水面铺到取景框之外。
        const far=!!(site&&o.arch&&!o.immersed&&o.fp&&o.lake&&o.fp.eye[2]<o.lake[3]+.15);
        const world=!!(o.arch||o.fp&&o.horizon?.info.loaded&&PP.TIDEWATER&&site&&!o.immersed);
        // 当地的潮线比外海高 .17。水纹与泡沫在最外侧四格内变淡，潮水漫过浅礁。
        const rim=site?.key==='beach'||site?.key==='sea';
        gl.uniform3f(u.uOffshore,far?1:0,line,world?(rim?.174:0):1);
      }
      // 草叶伸展受本地水草生长量影响。深度、拾取和颜色通道必须先取得同一份水文。
      PP.WATER_LIGHT?.apply(gl,u,o);
      if(pass===coverProgram||pass===underCover){
        if(pass===underCover)PP.DEPTH_LEAVES.bind(gl,u);
        gl.uniform1f(u.uDoorSurface,beyond?o.beyond.pk*32+MAT.glow:0);
        gl.uniform4fv(u.uPortPlane,o.portPlane||[0,0,0,0]);
        gl.uniform4fv(u.uLake,o.lake||[0,0,0,0]);gl.uniform1f(u.uCoast,coast);
        return u;
      }
      { const pa = new Float32Array(16), pz = new Float32Array(16), rp = new Float32Array(12); (o.pets || []).slice(0, 4).forEach((q, i) => { pa.set(q.slice(0, 4), i * 4); pz[i * 4] = q[4]; }); (o.rips || []).slice(0, 4).forEach((q, i) => rp.set(q, i * 3)); if (!(o.rips || []).length) for (let i = 0; i < 4; i++) rp[i * 3 + 2] = -99; else for (let i = (o.rips || []).length; i < 4; i++) rp[i * 3 + 2] = -99; if (u['uPet[0]']) gl.uniform4fv(u['uPet[0]'], pa); if (u['uPetZ[0]']) gl.uniform4fv(u['uPetZ[0]'], pz); if (u['uRip[0]']) gl.uniform3fv(u['uRip[0]'], rp); }
      { const L = (o.rlights || []).slice(0, 40), A4 = new Float32Array(160), B4 = new Float32Array(160), K = new Float32Array(80); L.forEach((q, i) => { A4.set(q.a, i * 4); B4.set(q.b, i * 4); K[2*i] = q.k; K[2*i+1]=q.height??(q.b[3]-2.4); }); if (u['uRLa[0]']) { gl.uniform4fv(u['uRLa[0]'], A4); gl.uniform4fv(u['uRLb[0]'], B4); gl.uniform2fv(u['uRLk[0]'], K); } if (u.uNRL) gl.uniform1i(u.uNRL, L.length); }
      gl.uniform3fv(u.uSkyTop, o.skyTop || [0.48, 0.72, 0.91]); gl.uniform3fv(u.uSkyBot, o.skyBot || [0.81, 0.92, 0.98]);
      if(u.uShelf){
        const h=o.horizon,s=h?.solar;
        gl.uniform4f(u.uShelf,s?.day??o.day??1,s?.twi||0,h?.overcast||0,s?.fog||0);
      }
      if(u.uSkyMist)gl.uniform1f(u.uSkyMist,o.immersed?0:(o.horizon?.mist||0)+
        (o.cave?0:(o.horizon?.solar?.fog||0)*.042+(o.flakes||0)*.008));
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, remote?.tex||shTex); gl.uniform1i(u.uSh, 0);
      if (u.uVoxOn) { const field=o.portTarget?lightingData.get(o.portLight):voxT;const on=!!field?.tex&&o.vox!==false; gl.uniform1f(u.uVoxOn, on ? 1 : 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_3D, on ? field.tex : null); gl.uniform1i(u.uVox, 1); if (on) { gl.uniform3fv(u.uVoxO, field.o); gl.uniform3fv(u.uVoxS, field.s); } gl.activeTexture(gl.TEXTURE0); }
      gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,moveTex);gl.uniform1i(u.uShMove,3);
      gl.uniform1i(u.uReceive,0);
      if(u.uGrain||o.crystal)grainLookup(u);
      PP.SWARD_INK?.bind(gl,u);
      PP.TRACKS?.bind(gl,u,o.trackView);
      if(castMotion&&!transparent){
        // 先留住所有同屏伙伴的漫反射影，再把余量分给镜头附近正在承重的脚掌。
        const feet=[],axes=[],pads=[],eye=o.fp?.eye;
        for(const s of scenes)for(const [x,y,z,h,angle,quad,points] of s?.feet||[]){
          if(feet.length>=48)break;
          const k=quad?.819:.38;
          feet.push(x,y,z,1/Math.max(.184,h*(quad?.181:.161)));
          axes.push(Math.cos(angle)*k,Math.sin(angle)*k);
          if(points?.length&&eye){
            const d2=(x-eye[0])**2+(y-eye[1])**2+((z-eye[2])*.408)**2;
            if(d2<272)pads.push([d2,points]);
          }
        }
        if(pads.length){
          pads.sort((a,b)=>a[0]-b[0]);
          for(const [d2,points] of pads){
            const weight=.61*Math.min(1,(272-d2)/94);
            if(feet.length+points.length*4>48)continue;
            for(const [x,y,z,r,w] of points){
              feet.push(x,y,z,-1/Math.max(.057,r));
              axes.push(w*weight,0);
            }
          }
        }
        gl.uniform1i(u.uFootN,feet.length/4);
        if(feet.length){
          gl.uniform4fv(u['uFeet[0]'],feet);gl.uniform2fv(u['uFootAxis[0]'],axes);
        }
      }
      gl.activeTexture(gl.TEXTURE9);gl.bindTexture(gl.TEXTURE_2D,beyond||null);
      gl.uniform1i(u.uBeyond,9);gl.uniform1f(u.uDoorSurface,beyond?o.beyond.pk*32+MAT.glow:0);
      gl.uniform2f(u.uDoorSize,W,H);gl.uniform4fv(u.uPortPlane,o.portPlane||[0,0,0,0]);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(u.uThrough,6);gl.uniform1i(u.uWaterDepth,7);gl.uniform1i(u.uWetFrame,0);
      gl.uniform1i(u.uSheltered,o.cave?1:0);
      if(u.uRoofOrigin)gl.uniform2fv(u.uRoofOrigin,o.roofOrigin||[24,24]);
      gl.uniform1i(u.uCanopy,8);gl.uniform1i(u.uWetOutside,exposure&&o.rain?1:0);
      if(exposure&&o.rain){
        gl.activeTexture(gl.TEXTURE8);gl.bindTexture(gl.TEXTURE_2D,exposure.tex);gl.activeTexture(gl.TEXTURE0);
      }
      gl.uniform1i(u.uGlass,o.lake && !o.mode && !o.cutPass && !o.occ && !o.pickAt ? 1 : 0);
      if(u.uCells)bindLightCells(u,o,transparent||pass.solidClass>0);
      if (u.uGP) gl.uniform1f(u.uGP, 0);
      if (u.uSnow) gl.uniform1f(u.uSnow, o.snow ? 1 : 0);
      if(u.uCoast)gl.uniform1f(u.uCoast,coast);
      if (u.uLake) gl.uniform4fv(u.uLake, o.lake || [0, 0, 0, 0]); if (u.uPond) gl.uniform4fv(u.uPond, o.pond || [0, 0, 0, 0]); if (u.uDay) gl.uniform1f(u.uDay, o.day != null ? o.day : 1); if (u.uStone) gl.uniform3fv(u.uStone, o.stone || [0, 0, -999]); // 湖：圆心、半径、水面高度（水下光斑、发蓝）
      return u;
    }
    const planes=o.fullMesh?null:o.fp?frustum(o.fp,W,H,o.pickAt,o.portTarget&&o.scissor):railPlanes(o);
    if(planes&&scenes.some(s=>s?.site))scenes=scenes.filter(s=>rigInView(s,planes));
    // 密集实景先仅写静态深度，避免花费体素照明和材质采样去绘制被墙或地面挡住的古城。
    // 仅纵谷、镜头前确有近水时才画这一次。倒影直接复用地形、人物批次和原相机的视锥。
    const mirror=o.vale?.mirror&&PP.DEPTH_LIGHT.rippled(gl,o,W,H,ms||null,(f,z)=>{
      const u=bindView(prog),plane=frustum(f,W,H);
      gl.uniform4f(u.uFP,f.eye[0]*MU,f.eye[1]*MU,f.eye[2]*MZ,1);
      gl.uniform4f(u.uFP2,f.yaw,f.pitch,1/Math.tan((f.fov||1.15)/2),W/H);
      gl.uniform4f(u.uMirror,0,0,z,-1);
      for(const s of scenes)if(s){submit(s,plane,u);actors(s,false,u);}
    });
    const covered=o.preDepth!==false&&!(o.arch?.shell>.001&&o.arch.shell<.999)&&o.fp&&!o.mode&&!o.pickAt&&!o.occ&&scenes.some(s=>s?.bounds&&!s.site);
    if(covered){
      const pre=bindView(coverage(o.vale));
      gl.colorMask(false,false,false,false);
      for(const s of scenes)if(s&&!s.stream)submit(s,planes,pre);
      gl.colorMask(true,true,true,true);
    }
    const u=bindView(prog);
    const soften=o.arch?.shell>.001&&o.arch.shell<.999&&o.horizon?.info.loaded&&!!PP.SKYLANDS;
    // 每个样本属于真景或远岛，两套景物都写入各自深度。按样本交接可避免满窗黑白网点。
    const layered=!!(ms&&soften);
    // 列车换镜头时只有近身主角逐渐进入画面，不影响窗外群岛和车架的深度。
    const masking=soften||o.tide?.fade>0;
    let masked=0;
    function shoreMask(s,u){
      const active=soften&&s&&!s.site&&s!==o.arch.ship;
      const fade=active?o.arch.shell:s?.site?.fade||0;
      if(!ms){
        if(u.uFarLand)gl.uniform1f(u.uFarLand,fade);
      }else if(masked!==fade){
        if(fade){gl.enable(gl.SAMPLE_COVERAGE);gl.sampleCoverage(fade,true);}
        else{gl.sampleCoverage(1,false);gl.disable(gl.SAMPLE_COVERAGE);}
        masked=fade;
      }
    }
    function paintSurface(u,band){
      if(u.uFarLand)gl.uniform1f(u.uFarLand,0);
      for (const s of scenes) {
        if (!s||band!=null&&!s.groups?.[band]?.length&&s.groups&&!s.actors&&!s.school) continue;
        if(masking)shoreMask(s,u);
        gl.uniform1i(u.uReceive,castMotion&&!s.stream?1:0);
        const body=o.crystal&&s.globeActor;
        if(body&&u.uBallHero)gl.uniform4f(u.uBallHero,body[0],body[1],body[2],1);
        // 实景的提前深度仍负责遮挡。多重采样时若只读深度，叶缘和细栏杆偶尔会漏掉
        // 四个子采样之一（同一帧重复绘制也可重现）。让颜色遍照常读写各采样的深度。
        // 单采样与普通窗口仍仅着色命中的片元。
        if(covered&&!s.stream&&!ms){
          gl.depthMask(false);gl.depthFunc(gl.EQUAL);
          try{submit(s,planes,u,band);}finally{gl.depthFunc(gl.LEQUAL);gl.depthMask(true);}
        }else if(!o.crystal||!globeDraw(s,o,u,false,planes,band))submit(s,planes,u,band);
        actors(s,false,u,band);
        if(body&&u.uBallHero)gl.uniform4f(u.uBallHero,0,0,0,0);
        if(s.school)submitSchool(s.school,planes,u,band);
      }
      if(masking)shoreMask(null,u);
    }
    paintSurface(u,prog.solidClass);
    if(prog.surfaces){
      for(let i=1;i<prog.surfaces.length;i++)paintSurface(bindView(prog.surfaces[i]),i);
      gl.useProgram(prog);
    }
    if(o.crystal){
      try{PP.CRYSTAL.bed(gl,mk,o);}finally{gl.useProgram(prog);}
    }
    let haveDepth=false;
    if(ms && o.fp && !o.cel && o.contactShadows!==false && PP.ContactShadows){
      haveDepth=PP.ContactShadows.apply(gl,ms,prog,mk,W,H,o.fp.fov);
    }
    if (!o.crystal?.submerged && o.horizon?.info.loaded && (o.fp||o.crystal) && !o.mode && !o.pickAt && !o.occ && !o.cutPass && PP.HORIZON) {
      // 主场景深度已写好，玻璃还没有绘制。深度为 1 的远景可从窗户透入。
      try {
        const sky=o.crystal?{...o,fp:o.crystal.sky}:o;
        PP.HORIZON.draw(gl,sky,mk);
        PP.SKYLANDS?.draw(gl,sky,mk,layered);
        PP.TIDEWATER?.draw(gl,sky,mk,ms||o.portTarget||null,W,H,layered);
      }
      finally { gl.useProgram(prog); gl.activeTexture(gl.TEXTURE0); gl.depthMask(true); }
    }
    gl.uniform1i(u.uReceive,0);
    // 近水折射与第一幅同时就绪，水晶球和远窗优先选普通波面。
    let pane=o.vale||prog===desktopProgram?prog:nearProgram||prog;
    if (!o.pickAt && !o.mode && pane.u.uGP && (o.fp || o.lake) &&
        scenes.some(s=>s?.transparent||s?.actors?.some(slot=>slot.shape.glass))){
      let wet=false;
      if(haveDepth&&o.lake&&PP.ContactShadows.waterColor){
        const [x,y,z]=o.fp.eye,[u0,v0,u1,v1]=o.pond||[];
        const near=u1>u0 ? Math.hypot(x-Math.max(u0,Math.min(u1,x)),y-Math.max(v0,Math.min(v1,y)))<13 || z<o.lake[3] :
          Math.hypot(x-o.lake[0],y-o.lake[1])<o.lake[2]+15;
        if(near)wet=PP.ContactShadows.waterColor(gl,ms,W,H);
      }
      if(pane===nearProgram&&distantProgram&&!(wet||coast>.5&&o.fp))pane=distantProgram;
      const u=pane===prog?prog.u:bindView(pane,true);
      if(wet)gl.uniform1i(u.uWetFrame,1);
      if(mirror)PP.DEPTH_LIGHT.reflect(gl,u,mirror,o.vale.mirror,W,H);
      if(u.uOceanLens&&o.fp&&coast>.5&&coast<2.5)PP.TIDEWATER?.reflect?.(gl,u,o);
      gl.uniform1f(u.uGP, 1); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      for(const s of scenes){
        if(!s)continue;
        if(masking)shoreMask(s,u);
        if(s.transparent&&(!o.crystal||!globeDraw(s,o,u,true))){
          if(s.site)mount(u,s.site);
          gl.bindVertexArray(s.vao);gl.drawElements(gl.TRIANGLES,s.transparent,gl.UNSIGNED_INT,(s.corners?s.count:0)*4);
          if(s.site)mount(u,null);
        }
        actors(s,true,u);
      }
      if(masking)shoreMask(null,u);
      gl.depthMask(true);gl.disable(gl.BLEND);gl.uniform1f(u.uGP,0);
      if(pane!==prog)gl.useProgram(prog);
    }
    if(precipitation){
      PP.WEATHER3D?.draw(gl,scenes,o,mk,prog,ms||null,W,H,MU,MZ);
    }
    gl.bindVertexArray(null);
    if (o.pickAt) {
      // 悬停读回最多保留一个。用户点击始终立即读取当前画面，不能沿用上次准星的结果。
      if(o.hover && !hoverFailed){
        cancelHover();
        if(beginPoints())return null;
        if(!hoverBuffer)hoverBuffer=gl.createBuffer();
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER,hoverBuffer);
        gl.bufferData(gl.PIXEL_PACK_BUFFER,4,gl.STREAM_READ);
        gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,0);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
        hoverFence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
        gl.flush();
        if(hoverFence){gl.bindFramebuffer(gl.FRAMEBUFFER,null);return null;}
        hoverFailed=true;
      }
      const px=new Uint8Array(4);
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      return decodePick(px);
    }
    // 贴近门槛时先把远端解析进门面，再将同一套多采样缓冲交还主画面。
    if (typeof ms !== 'undefined' && ms) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, o.portTarget||null); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
    if(o.crystal||o.travelGlass)PP.CRYSTAL.polish(gl,mk,o.travelGlass?{...o,crystal:o.travelGlass}:o,W,H);
    return cv;
  }
  // 单点拾取用红绿两通道存 16 位编号。透明表示没碰到物体，不能和编号 0 的墙面混用。
  // 原生样本查询允许隔帧取回布尔值。每次探测只在独立的 1×1 缓冲里测试 17 个点，
  // 避免主线程为一个像素的 getBufferSubData 等待已经排队的几帧完整场景。
  const pointSource=`#version 300 es
  precision highp float;
  precision highp int;
  uniform highp sampler2D uPoint;
  void main(){
    ivec4 c=ivec4(texelFetch(uPoint,ivec2(0),0)*255.+.5);
    int code=c.r+(c.g<<8)+(min(c.a,1)<<16);
    gl_PointSize=1.;
    gl_Position=vec4((code&(1<<gl_VertexID))!=0?0.:3.,0.,0.,1.);
  }`;
  let pickColor=null,pointPass=null,points=null,pointWaiting=false,pointUnavailable=false;
  function beginPoints(){
    if(pointUnavailable||!gl.createQuery||gl.isContextLost())return false;
    if(!points){
      const bits=[];
      let fb,rb,p;
      try{
        if(parallel&&pointPass&&!gl.getProgramParameter(pointPass.program,parallel.COMPLETION_STATUS_KHR))return false;
        p=pointPass?collect(pointPass):mk(pointSource,FSS);
        fb=gl.createFramebuffer();rb=gl.createRenderbuffer();
        if(!fb||!rb)throw Error('point framebuffer');
        gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
        gl.bindRenderbuffer(gl.RENDERBUFFER,rb);
        gl.renderbufferStorage(gl.RENDERBUFFER,gl.RGBA8,1,1);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,rb);
        if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('point target');
        for(let i=0;i<17;i++){
          const q=gl.createQuery();
          if(!q)throw Error('point query');
          bits.push(q);
        }
        points={fb,p,bits};
      }catch(_){
        for(const q of bits)gl.deleteQuery(q);
        if(fb)gl.deleteFramebuffer(fb);
        if(rb)gl.deleteRenderbuffer(rb);
        if(p)retire(p);
        pointUnavailable=true;
        return false;
      }finally{
        gl.bindRenderbuffer(gl.RENDERBUFFER,null);
        gl.bindFramebuffer(gl.FRAMEBUFFER,pickFb);
        if(points||pointUnavailable)pointPass=null;
      }
    }
    const {p,fb,bits}=points;
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
    gl.viewport(0,0,1,1);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D,pickColor);
    gl.uniform1i(p.u.uPoint,0);
    for(let i=0;i<bits.length;i++){
      gl.beginQuery(gl.ANY_SAMPLES_PASSED,bits[i]);
      gl.drawArrays(gl.POINTS,i,1);
      gl.endQuery(gl.ANY_SAMPLES_PASSED);
    }
    gl.enable(gl.DEPTH_TEST);
    gl.bindTexture(gl.TEXTURE_2D,null);
    gl.useProgram(prog);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    pointWaiting=true;
    // 让同帧的画布、计时查询和探测先结束同一批提交，再通知驱动，无需等下一次动画回调。
    if(!pointFlush){pointFlush=true;queueMicrotask(flushPoints);}
    return true;
  }
  let pointFlush=false;
  function flushPoints(){
    pointFlush=false;
    if(pointWaiting&&!lost())gl.flush();
  }
  function readPoints(){
    if(gl.isContextLost()){pointWaiting=false;return -1;}
    const a=points.bits;
    // 不用阻塞取值等待 GPU。先问最后发出的查询，未就绪通常只需一次调用。
    for(let i=a.length-1;i>=0;i--)if(!gl.getQueryParameter(a[i],gl.QUERY_RESULT_AVAILABLE))return null;
    pointWaiting=false;
    if(!gl.getQueryParameter(a[16],gl.QUERY_RESULT))return -1;
    let id=0;
    for(let i=0;i<16;i++)if(gl.getQueryParameter(a[i],gl.QUERY_RESULT))id|=1<<i;
    return id;
  }
  let hoverBuffer=null,hoverFence=null,hoverFailed=false;
  const decodePick=p=>p[3]?p[0]+256*p[1]:-1;
  function cancelHover(){
    pointWaiting=false;
    if(!hoverFence)return;
    gl.deleteSync(hoverFence);hoverFence=null;
    // 场景或视角切换时丢弃尚未消费的读回，下一次取色不覆盖在途缓冲。
    if(hoverBuffer){gl.deleteBuffer(hoverBuffer);hoverBuffer=null;}
  }
  function readHover(){
    if(pointWaiting)return readPoints();
    if(!hoverFence)return -1;
    const status=gl.clientWaitSync(hoverFence,0,0);
    if(status===gl.TIMEOUT_EXPIRED)return null;
    if(status===gl.WAIT_FAILED){cancelHover();hoverFailed=true;return -1;}
    gl.deleteSync(hoverFence);hoverFence=null;
    const px=new Uint8Array(4);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,hoverBuffer);
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,px);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
    return decodePick(px);
  }
  function alpha(x, y) { if (!gl) return 0; const px = new Uint8Array(4); gl.readPixels(Math.round(x), Math.round(cv.height - y), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return px[3]; }
  /* 体素图：碰撞用的 0.25 格体素，2×2×2 合成一格（实心 1、树叶 0.45 的平均），传成 3D 纹理（线性插值，遮蔽过渡是软的） */
  // 每两格合并为一个受光体素。R 为遮挡物，G 为由上方天空传下来的累计遮挡。
  // 预热时分层计算，传送那一帧仅换已上传的纹理。显存只保留当前和上一个场景。
  let voxT=null;
  let lightingData=new WeakMap();
  const lightSlots=[];
  function prepareVox(V,vx,vz,ms) {
    if(!V||!ok)return true;
    const nx=Math.ceil(V.nx/2),ny=Math.ceil(V.ny/2),nz=Math.ceil(V.nz/2);
    let state=lightingData.get(V);
    if(state?.tex)return true;
    if(!state){
      state={o:[V.u0,V.v0,V.z0],s:[nx*2*vx,ny*2*vx,nz*2*vz]};
      lightingData.set(V,state);
    }
    const start=performance.now();
    if(!state.data){state.data=new Uint8Array(2*nx*ny*nz);state.z=nz-1;}
    const d=state.data,g=V.g,ax=V.nx,ay=V.ny,az=V.nz;
    const stride=nx*ny*2, layer=ax*ay;
    const table=[0,51,23]; // 实体 1，叶片等软遮挡取 0.45。
    const maxx=ax&~1,maxy=ay&~1,maxz=az&~1;
    for(;state.z>=0;state.z--){
      const k=state.z, z=2*k, ceiling=k===nz-1;
      for(let j=0;j<ny;j++){
        let p=(k*ny+j)*nx*2;
        let a=z*layer+2*j*ax;
        for(let i=0;i<nx;i++,p+=2,a+=2){
          let occ=0;
          if(i*2<maxx && j*2<maxy && z<maxz){
            const b=a+layer;
            occ=table[g[a]]+table[g[a+1]]+table[g[a+ax]]+table[g[a+ax+1]]
               +table[g[b]]+table[g[b+1]]+table[g[b+ax]]+table[g[b+ax+1]];
          }else{
            for(let c=0;c<8;c++){
              const ix=i*2+(c&1),iy=j*2+((c>>1)&1),iz=z+(c>>2);
              if(ix<ax&&iy<ay&&iz<az)occ+=table[g[iz*layer+iy*ax+ix]];
            }
          }
          d[p]=Math.min(255,occ);
          if(!ceiling){
            const hi=p+stride, prev=d[hi+1];
            // 用两侧上方的天空补光，越往下越柔和。
            const sides=(i>0?d[hi-1]:prev)+(i+1<nx?d[hi+3]:prev)
                       +(j>0?d[hi-2*nx+1]:prev)+(j+1<ny?d[hi+2*nx+1]:prev);
            const b=.64*prev+.082*sides;
            d[p+1]=Math.min(255,Math.round(b+(255-b)*d[hi]/255));
          }
        }
      }
      if(ms!=null && performance.now()-start>ms) {state.z--;return false;}
    }
    if(lightSlots.length===2){
      const idx=lightSlots[0]===voxT?1:0;
      const old=lightSlots.splice(idx,1)[0];gl.deleteTexture(old.tex);old.tex=null;old.cpu=null;
    }
    state.tex=gl.createTexture();
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_3D,state.tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
    gl.texImage3D(gl.TEXTURE_3D,0,gl.RG8,nx,ny,nz,0,gl.RG,gl.UNSIGNED_BYTE,d);
    for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_3D,k,gl.LINEAR);
    for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R])gl.texParameteri(gl.TEXTURE_3D,k,gl.CLAMP_TO_EDGE);
    gl.bindTexture(gl.TEXTURE_3D,null);
    gl.activeTexture(gl.TEXTURE0);
    if(V.m?.fitting)state.cpu=d;
    state.data=null;
    lightSlots.push(state);
    return true;
  }
  // 家具重新摆放只改变很少的受光格。原始格子两两合并，天空遮蔽从上往下扩散，
  // 每层只跟随上一层有实际变化的矩形。量化结果不再变化时停止，保留天空与水底。
  function reviseLight(V,d,nx,ny,nz,old,next){
    const ax=V.nx,ay=V.ny,az=V.nz,g=V.g,layer=ax*ay,stride=nx*ny*2;
    const table=[0,51,23];
    let loX=nx,loY=ny,loZ=nz,hiX=-1,hiY=-1,hiZ=-1;
    const extent=Array(nz);
    function mark(i,j,z) {
      if(i<loX)loX=i;if(i>hiX)hiX=i;
      if(j<loY)loY=j;if(j>hiY)hiY=j;
      if(z<loZ)loZ=z;if(z>hiZ)hiZ=z;
      if(z===0)return;
      let e=extent[z-1];
      if(!e){extent[z-1]=[i,j,i,j];return;}
      if(i<e[0])e[0]=i;if(j<e[1])e[1]=j;
      if(i>e[2])e[2]=i;if(j>e[3])e[3]=j;
    }
    for(const a of [old,next])for(let t=0;t<a.length;t++){
      const n=a[t]<0?~a[t]:a[t],i=(n%ax)>>1,j=((n/ax)%ay)>>1,z=(n/layer)>>1;
      const p=z*stride+(j*nx+i)*2;
      let occ=0;
      for(let c=0;c<8;c++){
        const x=i*2+(c&1),y=j*2+((c>>1)&1),k=z*2+(c>>2);
        if(x<ax&&y<ay&&k<az)occ+=table[g[k*layer+y*ax+x]];
      }
      occ=Math.min(255,occ);
      if(d[p]===occ)continue;
      d[p]=occ;mark(i,j,z);
    }
    for(let k=hiZ-1;k>=0;k--){
      const e=extent[k];
      if(!e)continue;
      const left=Math.max(0,e[0]-1),right=Math.min(nx-1,e[2]+1);
      for(let j=Math.max(0,e[1]-1);j<=Math.min(ny-1,e[3]+1);j++){
        for(let i=left;i<=right;i++){
          const p=k*stride+(j*nx+i)*2,hi=p+stride,prev=d[hi+1];
          const sides=(i>0?d[hi-1]:prev)+(i+1<nx?d[hi+3]:prev)
                     +(j>0?d[hi-2*nx+1]:prev)+(j+1<ny?d[hi+2*nx+1]:prev);
          const b=.64*prev+.082*sides;
          const value=Math.min(255,Math.round(b+(255-b)*d[hi]/255));
          if(d[p+1]===value)continue;
          d[p+1]=value;mark(i,j,k);
        }
      }
    }
    if(hiX<0)return null;
    return [loX,loY,loZ,hiX-loX+1,hiY-loY+1,hiZ-loZ+1];
  }
  function updateVox(V,old,next){
    const state=lightingData.get(V);
    if(!state)return;
    if(!state.tex){state.data=null;return;}
    if(!state.cpu)return;
    const nx=Math.ceil(V.nx/2),ny=Math.ceil(V.ny/2),nz=Math.ceil(V.nz/2);
    const box=reviseLight(V,state.cpu,nx,ny,nz,old,next);
    if(!box)return;
    const [x,y,z,w,h,d]=box;
    gl.activeTexture(gl.TEXTURE1);
    try{
      gl.bindTexture(gl.TEXTURE_3D,state.tex);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
      gl.pixelStorei(gl.UNPACK_ROW_LENGTH,nx);
      gl.pixelStorei(gl.UNPACK_IMAGE_HEIGHT,ny);
      gl.texSubImage3D(gl.TEXTURE_3D,0,x,y,z,w,h,d,gl.RG,gl.UNSIGNED_BYTE,state.cpu,((z*ny+y)*nx+x)*2);
    }finally{
      gl.pixelStorei(gl.UNPACK_ROW_LENGTH,0);
      gl.pixelStorei(gl.UNPACK_IMAGE_HEIGHT,0);
      gl.activeTexture(gl.TEXTURE0);
    }
  }
  function setVox(V,vx,vz) {
    if(!init()||!V)return;
    prepareVox(V,vx,vz,null);
    voxT=lightingData.get(V);
  }
  // 砖脚有一段埋在地里。将踏面（门框局部高 .194）抬到碰撞格顶下 .002，
  // 踏石至少露 .084。两端共用同一余量，门洞投影、脚底和灯位一起走。
  const gateBase=z=>Math.ceil((z+.086)*4)*.25-.196;
  PP.g3 = { VOXEL:.25, gatherGrass, bentGrass, warmDepth, depthReady, rigid, grainLookup, gateBase, lost, generation:()=>generation, detail,nearGate,detailStats,primeWorld,primeCrystal,dioramaReady,entryReady,worldStage,fullWorld,staticIndex,stageUpload,releaseWindow,actorBatch, cancelHover, readHover, prepareVox, updateVox, setVox, Mesh, MAT, PICK_THROUGH, hex, init, upload, release, draw, alpha, canvas: () => cv, ok: () => init() };
  PP.g3.waterSource=waterSource;
  PP.g3.lagoonSource=lagoonSource;
  (PP.geometryModules ||= {}).isle3d = loadIsle3d;
})();
