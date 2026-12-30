// 岛基、北泉和温室。PP.CITY 作为既有岛基模块的内部名称，地表轮廓与实际水体独立。
(function loadFortCity(){
  const PP = (window.PP = window.PP || {});
  const g3 = PP.g3, M = g3.MAT;
  const H = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
  const CEN = [24, 24], WL = -1.2, FLOOR = -20, RB = 26.5, RI = 30;
  // 西南海岬托住花房和向海的一段步道。岩壳、表土、寻路、岸边和舷图共用这条曲线。
  const rimR = t => {
    const shoulder=Math.max(0,(Math.cos(t-2.18)-.938)/.062);
    return RI*(1+.05*Math.sin(3*t+1)+.035*Math.sin(7*t+2))+2.776*shoulder*shoulder;
  };
  const basR = (t) => RB * (1 + 0.025 * Math.sin(5 * t + 0.5)); // 岸坡的内缘
  const P = (t, r, z) => [CEN[0] + Math.cos(t) * r, CEN[1] + Math.sin(t) * r, z];
  const polar = (u, v) => [Math.atan2(v - CEN[1], u - CEN[0]), Math.hypot(u - CEN[0], v - CEN[1])];
  const D = Math.PI / 180;
  const CRACK = { t: 32 * D, r: 11.6, w: 2.2, l: 3.6 }; // 岩腹矿脉出露的位置
  const STONE = { z: -40, r: 3.6 };
  // 同一条样条确定水面、岸坡、脚下、抛竿与地图。POND 只作粗筛，不能用包围盒代替岸线。
  const GT=-.15, CEIL=-1.25;
  const patch={u0:17.74,u1:32.25,v0:0,v1:10.49};
  const inlet=[25,4.388];
  const shoreShape=(()=>{
    const control=[[30.62,4.388],[30.147,5.32],[30.29,6.21],[28.991,7.177],
      [27.61,7.131],[26.332,8.041],[25.5,8.193],[24,7.91],[23.05,8.36],
      [21.93,9.217],[20.69,8.62],[20.55,7.85],[19.11,7.2],[18.73,5.96],
      [19.71,4.717],[19.1,3.53],[19.57,2.18],[21.57,1.83],[22.64,.926],
      [24.553,.552],[25.776,1.438],[27.484,.951],[29.096,1.277],[29.575,2.538],[30.776,3.378]];
    const rays=[],n=control.length,[x,y]=inlet,T=Math.PI*2;
    const angle=(u,v)=>(Math.atan2(v-y,u-x)+T)%T;
    for(let i=0;i<n;i++)for(let k=0;k<6;k++){
      const t=k/6;
      const point=axis=>{
        const [a,b,c,d]=[-1,0,1,2].map(j=>control[(n+i+j)%n][axis]);
        return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
      };
      const u=point(0),v=point(1);
      rays.push({u,v,a:angle(u,v)});
    }
    rays.sort((a,b)=>a.a-b.a);
    // 与周围的草地缝在一起，靠水的一圈无直角转折。
    function radius(a){
      let l=0,r=rays.length;
      while(l<r){
        const i=(l+r)>>>1;
        if(rays[i].a<=a)l=i+1;
        else r=i;
      }
      const A=rays[(l+rays.length-1)%rays.length],B=rays[l%rays.length];
      return ((A.u-x)*(B.v-A.v)-(A.v-y)*(B.u-A.u))/
        (Math.cos(a)*(B.v-A.v)-Math.sin(a)*(B.u-A.u));
    }
    for(const u of [patch.u0,patch.u1])for(const v of [patch.v0,patch.v1]){
      const a=angle(u,v),r=radius(a);
      rays.push({u:x+Math.cos(a)*r,v:y+Math.sin(a)*r,a});
      rays.sort((a,b)=>a.a-b.a);
    }
    return {points:rays.map(q=>[q.u,q.v]),radius,angle};
  })();
  const SHORE=shoreShape.points;
  const POND={u0:Math.min(...SHORE.map(p=>p[0])),u1:Math.max(...SHORE.map(p=>p[0])),
    v0:Math.min(...SHORE.map(p=>p[1])),v1:Math.max(...SHORE.map(p=>p[1]))};
  const shoreDist=(u,v)=>Math.hypot(u-inlet[0],v-inlet[1])-shoreShape.radius(shoreShape.angle(u,v));
  const inPond=(u,v,mg=0)=>u>=POND.u0-mg&&u<=POND.u1+mg&&v>=POND.v0-mg&&v<=POND.v1+mg&&shoreDist(u,v)<mg;
  const inBasin = (u, v, m = 0) => { const [t, r] = polar(u, v); return r < basR(t) - m; };
  const TAU = Math.PI * 2, ZK = 2.83 / 1.155;
  const unit = (x, y, z) => { const d = Math.hypot(x, y, z) || 1; return [x / d, y / d, z / d]; };
  const tint = (col, f) => (typeof col === 'string' ? g3.hex(col) : col).map(c => c * f);
  const mix3 = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
  const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  const radial = (u, v, a, r, z) => [u + Math.cos(a) * r, v + Math.sin(a) * r, z];
  // 北崖的溶蚀泉。敞口是露天泉面，水底从泉眼向岩檐两侧缓慢升高。
  // 采样、三角面和碰撞共用同一份高度，鱼和脚底都不能落进石床里。
  const SPRING=Object.freeze({u:25,v:6.39,ru:10.71,rv:7.57});
  const springRadius=(u,v)=>{
    const x=(u-SPRING.u)/SPRING.ru,y=(v-SPRING.v)/SPRING.rv;
    const t=Math.atan2(y,x),n=1-.021*Math.cos(3*t+.94)-.025*Math.sin(5*t+.46)-.015*Math.sin(7*t);
    return Math.hypot(x,y)/Math.min(1,n);
  };
  const inSpring=(u,v,m=0)=>springRadius(u,v)<1-m/SPRING.rv;
  // 根脚背流面沉下的细砂。在粗网格相同的标高摊开一小块，贝足能真实着地。
  const SHELVES=Object.freeze([[19.75,4,-9.5],[21.5,6.75,-15.5],[22.75,3.25,-15.25],
    [27.5,3.25,-15.25],[29.75,4,-11.5],[30.25,7.75,-15],[28.25,10.75,-12],
    [24,11.25,-11.75],[22,10.5,-12.75]]);
  // 岛的空心并不向北挖穿含水岩层。东崖的暖雾小台、循光下坡与西侧谷底是连续地面。
  // 坐标以坑心为原点，正东为 0，沿南墙到西壁为 0..π，和顶上各层屋门同向。
  const RAVINE=PP.RAVINE=(()=>{
    const {sin,cos,PI,atan2,sqrt,exp,hypot,max,min,abs}=Math;
    const soft=q=>q<0?0:q>1?1:q*q*(3-2*q);
    const A=(a,b,k)=>soft((k-a)/(b-a));
    const circ=(a,b)=>atan2(sin(a-b),cos(a-b));
    const swell=(a,b,k)=>exp(-((circ(a,b)/k)**2));
    const yonder=t=>6.02+.08*cos(2*t)+A(.31,.78,abs(t))*(.41*sin(4*t+.5)+.163*cos(7*t+.78));
    const cove=t=>1.702+.178*sin(3*t+.9)+.083*sin(8*t-.17);
    const bank=t=>-18-15.5*max(A(32*D,163*D,t),A(-27*D,-75*D,t));
    const outer=t=>{
      // 风雨从东口侵蚀成岩棚，北壁为泉水的隔层。保持靠泉一侧底岩的真实厚度。
      const wall=14.8+1.26*cos(3*t-1.4)+1.097*sin(t*7+.77)+.459*cos(t*14-.156);
      const limit=-sin(t)>.398?9.157/-sin(t):24;
      const alcove=22.96+.29*cos(4*t+.52)+.479*sin(t*8-.77);
      return min(limit,wall+(alcove-wall)*A(.793,.257,abs(t)));
    };
    const levels=t=>{
      const ledge=yonder(t),edge=outer(t),height=bank(t),west=A(131*D,161*D,abs(t));
      const mist=1-A(39*D,83*D,abs(t));
      return {t,ledge,edge,height,west,mist,deep:-33.5};
    };
    // 根颈占据的实地同时用于脚下、寻路和绘制。留出沿水侧的整条古道。
    const cedars=[
      [-137,3.68,1.23],[-114,1.203,.852],[-65,2.031,1.387],[-46,1.592,.969],
      [33,1.811,.855],[46,2.975,.992],[81,1.106,.913],[104,3.122,1.338],[133,1.573,1.081]
    ].map(([degree,gap,s],i)=>{
      const a=degree*D,d=outer(a)-gap;
      return {a,d,s,i:i+41,x:24+d*cos(a),y:24+d*sin(a),radius:.765*s+.394};
    });
    const floor=(u,v)=>{
      const x=u-24,y=v-24,t=atan2(y,x),r=hypot(x,y);
      const {ledge,edge,height,west}=levels(t);
      // 西侧岩隘由两面实体石壁夹住。止步线预留给退回谷底的人，不用原圆形外缘封口。
      if(u>10.1&&u<16.96&&abs(y)<1.27)return -33.5;
      if(r<=cove(t)+.44||r>edge-.78)return null;
      for(const p of cedars)if((u-p.x)**2+(v-p.y)**2<p.radius*p.radius)return null;
      if(r<=ledge-.49||west>.976)return -33.5;
      if(r<ledge+.33&&height>-32.979)return null;
      // 北侧背崖长着垂根，不能在狭缝中假定有一条近路。
      if(t<-.575&&t>-2.53&&r>ledge-.49)return null;
      return height;
    };
    const home={x:41.23,y:23.26,z:-18,half:3.3,wide:3.61};
    const spots={
      // 站位与朝向，每组首两项是地上的脚点。门朝西。
      bed:[43.13,21.71,-1.57],jar:[39.88,25.04,1.57],bedside:[38.62,28.58,1.351],
      net:[36.45,20.088,-1.74],path:[33.982,25.602,2.62]
    };
    const places=[
      ['rim','沿崖石阶',33.67,24],['fog','雾林',34.295,27.388],
      ['shelter','采露人小屋',38.994,23.266],['spring','萤石泉',20.751,24.707],
      ['pass','西壁隘口',13.07,24]
    ].map(([id,nm,u,v])=>({id,nm,u,v,z:floor(u,v)}));
    // 两片互相错开的岩舌和谷底共享平面投影。每行是距内侧梯口的距离、朝北边界、
    // 朝南边界和岩层厚度。落点按真实脚高选择，绝不抬高谷底原有的寻路平面。
    const outcrops=[
      {id:'wind',nm:'听风岩',dir:-1,z:-5.391,gate:17,rows:[
        [-.254,-.918,1.066,1.384],[.396,-1.114,1.303,2.146],
        [1.216,-2.802,2.257,5.72],[2.321,-4.143,3.688,5.896],
        [3.814,-5.009,4.685,4.166],[5.854,-5.45,4.473,3.574],
        [6.796,-4.704,3.234,2.92],[7.472,-2.913,1.552,2.227],[7.941,-1.597,-.536,1.429]
      ]},
      {id:'dew',nm:'滴露台',dir:1,z:-18.043,gate:0,rows:[
        [-.245,-.772,.758,1.225],[.411,-1.31,1.366,2.966],
        [1.274,-2.051,2.898,5.501],[2.392,-3.551,4.155,5.987],
        [3.716,-4.511,4.943,5.615],[5.427,-4.19,5.483,4.165],
        [6.622,-3.131,5.233,3.319],[7.573,-.761,3.891,2.38],[8.104,1.682,2.869,1.485]
      ]}
    ];
    function outcrop(u,v,z,margin=.491){
      const frame=outcrops.find(x=>abs(z-x.z)<1.024);if(!frame)return null;
      const runs=frame.rows,d=6-frame.dir*(u-24),y=v-24,end=runs[runs.length-1][0];
      if(d<runs[0][0]-margin||d>end+margin)return null;
      const x=min(end,max(d,runs[0][0]));
      let k=1;while(k+1<runs.length&&runs[k][0]<x)k++;
      const a=runs[k-1],b=runs[k],t=(x-a[0])/(b[0]-a[0]);
      const lo=a[1]+t*(b[1]-a[1]),hi=a[2]+t*(b[2]-a[2]);
      if(y<lo-margin||y>hi+margin)return null;
      return {frame,d,y,lo,hi};
    }
    // 岩缝上的三盏提灯沿着西隘、下坡和林间的真实外墙悬挂。
    // 编号与采露人、屋内物品分开；角度落在岩床自己的采样列上。
    const wick=[[-86,'西隘引路灯'],[75,'泉岸提灯'],[32,'雾林提灯']].map(([k,nm],i)=>{
      const t=k*Math.PI/92,r=outer(t)-.783;
      return {id:473+i,nm,t,r,u:24+cos(t)*r,v:24+sin(t)*r,z:bank(t)+5.144};
    });
    return {center:CEN,edge:8.26,yonder,cove,bank,outer,levels,floor,home,spots,places,outcrops,outcrop,wick,cedars};
  })();
  const springGrid=(()=>{
    const S=SPRING,x0=Math.floor(S.u-S.ru)-1,y0=Math.floor(S.v-S.rv)-1;
    const dx=.25,nx=1+Math.ceil((S.u+S.ru+1-x0)/dx),ny=1+Math.ceil((S.v+S.rv+1-y0)/dx);
    const bed=new Float32Array(nx*ny);
    const ease=f=>(f=Math.min(1,Math.max(0,f)),f*f*(3-2*f));
    const shelf=(x,y,a,b,w,h)=>Math.exp(-((x-a)**2/(w*w)+(y-b)**2/(h*h)));
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
      const x=x0+i*dx,y=y0+j*dx,r=springRadius(x,y);
      const ledge=4.58*shelf(x,y,19.6,5.4,2.64,2.15)+2.517*shelf(x,y,30.2,3.7,2.58,1.83);
      const channel=2.91*shelf(x,y,25,5.09,2.3,3.14)+1.353*shelf(x,y,30,8.28,4,1.79);
      const stria=.369*Math.sin(x*2.1-y*.522)+.35*Math.cos(x*.48+y*2.24)+.231*Math.sin(x*4.13+y*1.15);
      const shape=FLOOR+1.69+9.17*ease((r-.169)/.772)+ledge-channel+stria*(.21+.67*r);
      let h=shape+(CEIL-shape)*ease((r-.839)/.161);
      // 保留贝足落地的小块浅台，在更宽的背水坡里接回原始地形。
      // 相邻两块浅台的坡脚重叠时按权重一起合并，次序不能改变脚边标高。
      let depth=h,weight=1;
      for(const [u,v,z] of SHELVES){
        const X=x-u,Y=(y-v)*1.071;
        if(Math.abs(X)>2.18||Math.abs(Y)>2.18)continue;
        const dist=Math.hypot(X,Y);
        if(dist<=.767){depth=z;weight=1;break;}
        const a=Math.atan2(Y,X);
        const shoulder=1.173+.071*Math.cos(3*a+u)+.137*Math.cos(a-u);
        const grade=ease((dist-.767)/shoulder);
        const amount=(1-grade)/grade;
        depth+=amount*z;weight+=amount;
      }
      h=depth/weight;
      bed[j*nx+i]=r>=1?CEIL:Math.max(FLOOR,Math.min(CEIL,h));
    }
    // 向水流可达的坡肩分摊起伏。贝足所在的平面和洞口边界保持原位。
    const data=new Float32Array(bed);
    for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){
      const k=i+j*nx,z=data[k];
      if(z>WL-3.3)continue;
      const x=x0+dx*i,y=y0+dx*j;
      let shore=1;
      for(const [u,v] of SHELVES){
        const X=x-u,Y=(y-v)*1.071;
        if(Math.abs(X)>1.4||Math.abs(Y)>1.4)continue;
        shore=Math.min(shore,ease((Math.hypot(X,Y)-.767)/.344));
      }
      const mid=data[k-1]+data[k+1]+data[k-nx]+data[k+nx];
      const tips=data[k-1-nx]+data[k+1-nx]+data[k-1+nx]+data[k+1+nx];
      bed[k]=z+shore*((mid-4*z)*.125+(tips-4*z)*.052);
    }
    return {x0,y0,nx,ny,dx,bed};
  })();
  function groundZ(u,v){
    const {x0,y0,nx,ny,dx,bed}=springGrid,x=(u-x0)/dx,y=(v-y0)/dx;
    const i=Math.floor(x),j=Math.floor(y),k=i+j*nx;
    if(i<0||i>=nx-1||j<0||j>=ny-1)return CEIL;
    const a=bed[k],b=bed[k+1],c=bed[k+nx+1],d=bed[k+nx],p=x-i,q=y-j;
    return a+(p>q?(b-a)*p+(c-b)*q:(d-a)*q+(c-d)*p);
  }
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
  // 拳卷的新叶靠里，外轮向光处先摊开。叶轴由根到尖逐渐响应风，羽片与主脉共享弯曲。
  function fern(m,pt,dir,size,seed,snow,height) {
    // pt 是根颈所贴的地面。覆土随植株缩放，不能把小蕨连同第一对羽片一起埋进岸台。
    const [x,y,z]=pt,root=[x,y,z-Math.min(.084,.058*size)];
    const shade=snow?'#574b39':'#354031',small=size<.371;
    const n=small?6+Number(H(seed,112)>.724):size>.812?8:7;
    const old=H(seed,361),aged=old>.387;
    for(let j=0;j<n;j++){
      const k=seed*67+j,q=H(k,23),age=(j+.516*H(k,11))/n;
      // 新叶近于直立，大羽片的尖端垂向空地，越冬的外圈留一两面蜷褐的去年叶。
      const t=dir+2.399*j+.463*H(seed,j)-.378*Math.sin(2.399*j);
      const spent=aged&&j===n-1&&(snow||old>.837);
      const d=size*(small?.693+.441*age+.154*q:.274+.763*age+.131*q)*(snow&&!small?.903:1);
      // 码头压低的岸台外侧陡，叶轴顺着坡度抬高，低垂的外梢仍能碰到地面。
      const slope=height?(height(x+d*.72*Math.cos(t),y+d*.72*Math.sin(t))??z)-z:0;
      const lift=size*(1.516-1.57*age+.237*H(k,73))*(snow?.684:1)+Math.min(size*1.21,Math.max(-.176*size,1.223*slope));
      const arch=size*(1.853+1.831*age+.851*q)*(spent?.46:snow?.734:1);
      const base=tint(snow&&small&&!spent?'#4a5c3e':shade,.847+.296*q);
      const dye=spent?mix3(g3.hex('#8c613b'),g3.hex('#c9a165'),q):
        snow?mix3(g3.hex('#537464'),g3.hex('#b5c994'),(.2+.63*q)*(1.-age)):
        mix3(g3.hex('#acba60'),g3.hex('#477148'),Math.min(.98,.139+.723*age+.161*(q-.5)));
      const w=Math.min((small?.302:.217)*d,(small?.239:.156)*size)*(.815+.302*H(k,94));
      PP.BOTANY.leaf(m,root,t,d,lift,arch,w,base,tint(dye,.887+.223*q),k,0,small?4:size<.8?4:5,small?2:4);
    }
    // 根际的越冬鳞片包着尚未抽长的芽。落叶留下的赭色叶柄串起羽片和雪面。
    if(small)for(let i=0;i<3;i++){
      const k=seed*7+i,t=dir+2.19*i+old;
      PP.BOTANY.leaf(m,root,t,size*(.051+.141*H(k,19)),size*(.284+.343*H(k,81)),
        .446*size,.066*size,shade,snow?'#bc925e':i===1?'#b79c56':'#8da353',k,3,2,1);
    }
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
  // 地上的通路只从实际建筑入口取端点。树心到东翼是石巷，北边沿池的
  // 旧路从巷口分出，花房南面的石板可以一直踏到西南系艇桩。
  const EAST_LANE=-30.375*D;
  const BANK_SHOP=Object.freeze({u:36,v:2.073});
  const east=(r,w=0)=>[24+Math.cos(EAST_LANE)*r-Math.sin(EAST_LANE)*w,
    24+Math.sin(EAST_LANE)*r+Math.cos(EAST_LANE)*w];
  const WALKWAYS=[
    {key:'gate',w:1.058,seed:41,pts:[east(11.387),east(14.592,-.046),east(18,.039),east(21.516,.031),east(25,-.022),east(rimR(EAST_LANE)-1.237)]},
    {key:'rose',w:.818,seed:43,pts:[east(23.112),[44.592,13.234],[45.739,14.274],[46.935,15.654],[47.946,17.369],[48.482,18.917],[48.614,20.255]]},
    {key:'east',w:.762,seed:143,pts:[[29.299,34.211],[30.053,35.525],[30.936,36.845],[32.215,38.374],[33.818,39.273],[36.148,39.828],[38.362,39.923],[40.1,39.829]]},
    {key:'spring',w:.716,seed:71,pts:[[24.074,11.432],[24.133,10.515],[24.647,9.789],[25.311,8.53]]},
    {key:'shore',w:.648,seed:23,pts:[[32.339,3.698],[32.416,4.781],[33.042,5.482],[34.324,5.721],
      [36.352,5.782],[38.585,5.979],[39.922,6.565],[41.296,8.193],[42.525,10.328],[43.218,12.12]]},
    {key:'fly',w:.843,seed:59,pts:[[17.65,43.923],[18.048,45.496],[18.646,47.56],[18.611,49.14],[17.936,51.272],[16.517,54.478]]},
    {key:'pier',w:.684,seed:67,pts:[[22.295,49.359],[21.52,49.103],[20.28,49.279],[19.382,49.392]]},
    {key:'cape',w:.64,seed:121,pts:[[5.573,49.361],[6.348,50.445],[8.632,51.414],[10.774,51.684],[12.772,51.234],[14.626,50.511],[16.142,49.698],[17.627,49.471]]},
    {key:'orchard',w:.523,seed:93,pts:[[5.437,48.272],[4.138,46.582],[3.543,44.36],[3.99,42.684],[4.146,40.738],[5.126,39.067],[5.674,37.28],[5.942,34.723]]}
  ];
  // 量的是离路中心线的距离。路缘草、木根、沾泥和铺石共用，地面只在建模时查询。
  const paved=WALKWAYS.map(q=>{
    const xs=q.pts.map(p=>p[0]),ys=q.pts.map(p=>p[1]),b=q.w+1.549;
    return {...q,lo:Math.min(...xs)-b,hi:Math.max(...xs)+b,
      low:Math.min(...ys)-b,high:Math.max(...ys)+b,
      segments:q.pts.slice(1).map(([x,y],i)=>{
        const [u,v]=q.pts[i],a=x-u,d=y-v;
        return [u,v,a,d,1/(a*a+d*d)];
      })};
  });
  const verge=(x,y)=>{
    let best=12;
    for(const q of paved){
      if(x<q.lo||x>q.hi||y<q.low||y>q.high)continue;
      for(const [u,v,a,b,k] of q.segments){
        const t=Math.max(0,Math.min(1,((x-u)*a+(y-v)*b)*k));
        best=Math.min(best,Math.sqrt((x-u-t*a)**2+(y-v-t*b)**2)-q.w);
      }
    }
    return best;
  };
  const crest=(t,f)=>{
    const base=basR(t)-.68,p=P(t,base+f*(rimR(t)-base),0);
    const z=GT+f*(.79+.21*Math.cos(t*13+1)+.19*Math.sin(t*18-.3)+.15*Math.cos(36*t));
    const edge=verge(p[0],p[1]);
    p[2]=overDeck(p[0],p[1])?-.4:GT+(z-GT)*Math.min(1,Math.max(0,(edge-.21)/1.23));
    return p;
  };
  // 北岸山脊留一条足迹，接回两侧旧路。
  const SHORE_PATH=[[7.62,.62],[8.52,1.92],[10.16,2.27],[11.38,1.78],[12.04,.77],
    [13.4,-.091],[15.53,-.23],[16.6,-.251],[18.05,-.65],[20.1,-.902],[21.9,-.72],
    [24.171,-.871],[26.537,-.943],[28.873,-.605],[30.74,.148],[31.616,1.949],
    [32.339,3.698],[33.091,2.309],[35.02,BANK_SHOP.v]];
  const trailDistance=(x,y)=>{
    const e=Math.max(0,verge(x,y)+.421);
    if(y>6.41||y<-2.24||x<5.4||x>37.3)return e;
    let d=100;
    for(let i=1;i<SHORE_PATH.length;i++){
      const [a,b]=SHORE_PATH[i-1],[u,v]=SHORE_PATH[i],dx=u-a,dy=v-b;
      const f=Math.min(1,Math.max(0,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy)));
      d=Math.min(d,(x-a-f*dx)**2+(y-b-f*dy)**2);
    }
    return Math.min(e,Math.sqrt(d));
  };
  function soilColor(o,x,y) {
    const [t,r]=polar(x,y),a=.49+.21*Math.sin(x*.62+y*.27)+.15*Math.cos(y*.88-x*.18)+.09*Math.sin(x*1.6);
    const trail=Math.max(0,1-Math.abs(r-12.6)*.58,1-trailDistance(x,y)*.579);
    if(o.snow)return mix3(g3.hex('#eff5fa'),g3.hex('#cfddd9'),trail);
    const [base,tip]=o.season==='autumn'?['#768566','#b4a66c']:o.season==='spring'?
      ['#588571','#a6bd78']:['#547d60','#96b076'];
    // 踩实处偏中性的含砂土，局部阴湿和林下草保留较深的青绿色。
    const wet=Math.max(0,Math.sin(x*.318-y*.266)*.58+.13*Math.cos(y*.891+x*.139));
    const turf=mix3(mix3(g3.hex(base),g3.hex(tip),a),g3.hex('#447463'),wet*.452);
    return mix3(turf,g3.hex('#b6a589'),trail*.876);
  }
  function rock(m, o) {
    const n=shoreN,snow=!!o.snow,back=m.w.length;
    // 岸坡与断崖共边。西南岬有一层为花房承重的石基。
    const coast = Array.from({length:n}, (_,k) => {
      const t = k*TAU/n, R = rimR(t), cap = crest(t,1), x = H(k,17)-.5, vein = Math.sin(t*9+.45)+.5*Math.sin(t*15);
      const split = Math.sin(23*t+1.2) + x*1.9;
      // 西岬内部有一道转向南面的天然隘口。沿岛顶的岸线起步，岩层向下挑出，
      // 在牵引井室外形成厚背。底环仍是下方岩床的实边，从海上仰看不留断口。
      const yaw=Math.abs(angleDiff(t-.025,167*D))/D;
      const bump=(reach,fade)=>{
        const f=Math.min(1,Math.max(0,(reach-yaw)/fade));
        return f*f*(3-2*f);
      };
      const overhang=bump(27.7,17.77),shelf=bump(32.6,18.6);
      const detach=.5+.5*Math.sin(t*27-.5*Math.sin(t*13)+4.992);
      const ledge=28.97+10.1*overhang+.628*split+.51*vein-.331*detach;
      const lip=R*(.749+.071*Math.sin(t*4+.94))+.712*split;
      const bed=-34.27+1.742*vein+x*3.53-2.67*Math.sin(3*t+.95);
      const minR = Math.max(26.95, basR(t)+.36, 29.54 - 51*angleDiff(t,115*D)**2);
      const S = (r,z,w=0) => P(t+w/n, Math.max(r,minR), z);
      return [
        cap,
        S(R+.04+x*.47, -1.58+.58*vein+.52*x),
        S(R-.33+.42*split, -5.8+1.5*vein+x*2.6,.24),
        S(R-.11+.43*split+overhang*2.36, -10.2+1.56*vein+x*3.7,.42),
        S(R-.77+.33*split+overhang*(7.621-detach*.732), -18.1+1.35*vein+x*3.1,-.49),
        S(R-1.65+.69*split+overhang*11.6, -24.5+.84*vein+x*2.4,-1.34),
        S(R-3.33+.83*split+overhang*13.2, -29.4+.8*vein+x*1.45-(4.384+2.521*detach)*overhang,-1.74),
        P(t-.031, lip+(ledge-lip)*shelf, bed+(-45.48+1.124*vein+x*1.852-bed-4.27*detach)*shelf)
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
    }
    // 界线以外的外壁不接收水洞颜色。岛顶草地和行走地表保留原样。
    const exterior=PP.ISLE_ROOTS.castleBed(m,coast.map(a=>a.at(-1)));
    // 有节理的大片基岩，疏、密、停顿都按山体转折手工安排。北坡的门桥与东坡泉眼留空。
    const faces = [
      [5,3.4,17],[12,2,22],[27,3.6,25],[36,2.2,15],[49,4.1,32],[59,2.7,24],
      [72,2.9,22],[81,3.4,14],[93,2.4,18],[106,3.8,26],[113,2.6,22],[126,4,32],
      [136,2.8,20],[151,2.2,17],[159,3.8,18],[166,2.4,17],[183,3.8,21],[203,3.2,27],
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
    // 岸脚在不同方向留下成组的节理。深槽两侧保留能照进风与日光的缺口。
    // 井室的背脊在较深处才显露。两处短断层与顽石共用各自的岩层厚度，
    // 脊背外沿给经过的风隼艇留出余量，内沿不侵入牵引篮停靠处。
    crag(m,163*D,39.52,-24.3,3.916,1.26,20.36,214,'#84786f');
    crag(m,171*D,40.17,-27.9,2.53,1.19,15.24,215,'#8d8176');
    const spurs=[[12,21,5.9,16],[25,21.8,3.4,10],[39,21,4.6,21],[61,20,3,9],[73,22,5.3,28],[78,19,2.1,22],
      [119,22,5.6,15],[131,21,3.29,23],[140,22,2.7,12],[150,31.11,3.73,17],[183,31.64,3.41,21],[201,19,4,8],
      [221,21.4,4.6,21],[241,20.8,5.5,26],[271,20,4,11],[301,22,5.8,17],[319,19.6,4.1,12],[343,22,4.7,25]];
    for (const [i,[deg,r,w,h]] of spurs.entries()) {
      const t=deg*D, z=-26-H(i,40)*2.2;
      const surface=crag(m,t,r,z,w,w*.93,h,i+202,i%3?'#918677':'#887f79');
      // 南岸的第二枝向外分叉，避开通往井室的脚道和外侧视线。
      crag(m,t+(deg===150?-.109:.13),r-.5,z-1.2,w*.65,w*.72,h*.81,i+302,'#807c75');
      if(h<21)continue;
      const bias=.518*Math.sin(i*2.097),wide=.419+.216*H(i,117);
      const run=Array.from({length:16},(_,k)=>{
        const f=k/15,turn=bias-.92+(1.29+.413*H(i,229))*f+.091*Math.sin(f*10+i);
        const bend=f<.14?-.42+4.22*f:f>.87?.14-(f-.87)*4.83:.127+.078*Math.sin(15*f+i);
        return surface(.397+f*3.231,turn,bend);
      });
      rootLine(m,run,wide,.089,'#76503a');
      for(let g=0;g<3;g++){
        const index=3+g*3,sg=g%2?-1:1;
        const shoot=[run[index]];
        for(let j=1;j<=7;j++){
          const f=j/7;
          const bearing=bias-.92+(1.29+.413*H(i,229))*index/15+.091*Math.sin(index*2./3+i);
          shoot.push(surface(.397+index*3.231/15+f*(1.162+.177*Math.sin(i+g)),
            bearing+sg*(.692*f+.077*Math.sin(f*5.7)),.123-.331*f**4));
        }
        rootLine(m,shoot,wide*(.41-.059*g),.023,i%2?'#815d41':'#76503a',M.bark,5);
        const stem=[shoot[3],mix3(shoot[4],run[index+1],.267),mix3(shoot[5],run[index+2],.489),run[index+5]];
        rootLine(m,stem,.086,.017,'#71533a',M.bark,4);
      }
      if(i===2||i===4||i===10||i===17) {
        const a=surface(2.47,-.88,-.57),b=surface(3.44,-.81,.36),c=surface(3.76,-.62,.12);
        quartz(m,a,[b[0],b[1],b[2]-h*.113],.934+H(i,77)*.31,i+10,.82);
        quartz(m,surface(2.79,-.63,-.611),c,.62,i+11,.67);
      }
    }
    for(let i=back;i<m.w.length;i++)if((m.m[i]&31)===M.rock)m.w[i]=-2048;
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
    return exterior;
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
  function floatStone(m,exterior) {
    const [u,v] = P(CRACK.t,CRACK.r,0), z = STONE.z;
    const Q = (a,r,h) => radial(u,v,a,r,h);
    for (let k=0;k<18;k++) {
      const a = TAU*k/18, b = TAU*(k+1)/18;
      m.quad(Q(a,2.35,(-26)+.02),Q(b,2.35,(-26)+.02),Q(b,3.75,z-.9),Q(a,3.75,z-.9),k%5?'#666e72':'#7f7c72',M.rock);
    }
    quartz(m,[u,v,z-5.14],[u-.27,v+.52,z+5.62],STONE.r,6,.925);
    for (let k=0;k<5;k++) {
      const a=k*TAU/5+.2;
      rootLine(m,[Q(a-.08,2.92,(-26)-.41),Q(a,2.45,(-26)-.54),Q(a+.031,2.26,(-26)-1.47),
        Q(a+.035,2.8,(-26)-5.71),Q(a+.12,3.4,z+3),Q(a+.34,3.6,z),Q(a+.52,2.85,z-3.8),Q(a+.8,1.6,z-5.5)],.47,.13);
      quartz(m,Q(a+.63,2.21,z-2.58),Q(a+.78,1.65,z+4.4+H(k,2)*2.3),.722+H(k,4)*.46,k+4,.94);
      if(k%2===0)quartz(m,Q(a,2.47,(-26)-4.67),Q(a+.055,1.78,(-26)-1.54),.34,k,.81);
    }
    // 沿城中心的岩缝绕过晶体。近洞口取真实面上的支点，外伸部位才让根受重力下垂。
    for(const [i,[deg,r,L,w]]of [[62,8.9,8.74,1.282],[141,11.1,6.9,.87],[208,7.9,8.31,1.194],[275,13.3,5.65,.927],[323,9.7,9.21,1.168]].entries()){
      const t=deg*D,sign=i%2?-1:1;
      const q=(rr,side,d=0)=>{
        const [x,y]=ledgeAt(t,rr,side,0);
        return [x,y,exterior(x,y)+d];
      };
      const p=q(r,0),z=p[2];
      const drill=(s,d,h)=>ledgeAt(t,r+s,d,Math.max(-66.24,z+h));
      const toe=drill(-1.47,.61*sign,-L);
      const sprout=drill(-.056,-1.47*sign,-L*.572);
      quartz(m,q(r,0,3.66),toe,w,31+i,.836);
      quartz(m,q(r+1.04,-.76*sign,2.8),sprout,.785*w,37+i,.84);
      quartz(m,q(r-.94,.47*sign,2.37),drill(-1.92,1.618*sign,-L*.628),.591*w,42+i,.959);
      for(let j=0;j<3;j++){
        const offs=(j-1)*1.04;
        quartz(m,q(r+offs,1.14*sign,1.73),drill(offs-1.,1.44*sign,-L*(.18+.351*H(i,j))),(.29+.316*H(j,i))*w,i*4+j+72,.893);
      }
      const way=[q(r+4.19,-1.441,2.76),q(r+3.08,-1.018,-.22),q(r+1.83,-.014,-.13),
        drill(1.16,.674*sign,-1.67),drill(.2,1.01*sign,-3.23),drill(-1.4,.991*sign,-3.84),
        q(r-2.3,.311*sign,-.378),q(r-3.33,.48,1.782)];
      rootLine(m,way,.711,.11,'#78503b',M.bark,7);
      rootLine(m,[way[2],drill(.591,-.647*sign,-.692),drill(-.817,-.661*sign,-2.63),q(r-2.6,-.14,1.6)],
        .299,.059,'#886048',M.bark,5);
    }
  }
  const metal = '#756344', copper = '#a68351', jade = '#57887f', bone = '#dfceb1', iron = '#465453';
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
  // 温室由一整圈玻璃分格和青铜框架构成，开口的中心仍对准门厅和岛岸。
  // 温室只取珍稀植物的颜色、种类和已保存阶段。盆内净半径 .95，最高的花也低于站立视线。
  // 水生种类由花盆自己盛水，叶、花、茎共享根部，避免通用地栽模型的水盘越过盆沿。
  // 盆中先用等比例坐标作画。s 沿盆沿向左，d 朝走道，h 按房间高度填写。
  // 手、花粉和花心都用同一个端点，换方向或生长阶段时不用再猜屏幕偏移。
  const plantPart=(s,d,h)=>[s,d,h/ZK];
  const plantTips={
    moonfern:[-.092,.163,3.293],bellflower:[-.157,.287,3.208],lotus:[-.054,.139,.807],
    edelweiss:[-.106,.131,2.886],cactus:[-.221,.171,3.441],orchid:[-.166,.331,3.184],
    seagrape:[-.162,.168,2.796],snowdrop:[-.213,.263,3.006],glowshroom:[-.239,.106,2.826],
    baobab:[-.288,.54,2.837],cloudflower:[-.112,.204,3.847],starlily:[-.107,.204,3.601],
    mossball:[-.084,.289,1.973]
  };
  function plantFrame(plant,stage,x,y,z,view) {
    const k=[.55,.658,.892,1][stage],a=Math.cos(view),b=Math.sin(view);
    const rotate=([s,d,h])=>[a*d-b*s,b*d+a*s,h];
    const world=([s,d,h])=>[x+k*(a*d-b*s),y+k*(b*d+a*s),z+k*h*ZK];
    const {id}=plant;
    let aim=plantTips[id];
    if(!stage)aim=[0,.048,({
      moonfern:1.028,seagrape:.861,mossball:.565,bellflower:.303,lotus:.482,glowshroom:.392,
      orchid:.296,baobab:.521,cloudflower:.499,snowdrop:.574,starlily:.616
    })[id]??.399];
    else if(stage===1)aim=id==='lotus'?[0,.068,.169]:
      id==='glowshroom'?[-.093,.061,.689]:id==='mossball'?[-.076,.118,.959]:[-.067,.068,1.526];
    return {k,rotate,world,tip:plantPart(...aim)};
  }
  // 同一个花冠朝向既用来构建萼、瓣和花蕊，也让笔毫顺着花筒落笔。
  function stigmaAxis(plant,i=0) {
    const id=plant.id;
    if(id==='lotus')return unit(-.107,.491,1);
    if(id==='cactus')return unit(-.12,1.35,1);
    if(id==='baobab')return unit(-.292,.946,.219);
    if(id==='orchid')return unit([-.321,.072,.528,.598][i],1,.443);
    if(plant.bell)return unit(i===1?-.55:i===2?.68:-.16,i===0?.94:.674,i===0?-.284:-.86);
    return unit([-.067,-.328,.376][i],id==='starlily'?1.131:plant.puff?1.162:.437,1);
  }
  function flowerAxis(plant,view){
    const [s,d,h]=stigmaAxis(plant),a=Math.cos(view),b=Math.sin(view);
    return [(a*d-b*s)/ZK,(a*s+b*d)/ZK,h];
  }
  function flowerPoint(plant,stage,x,y,z,view) {
    if(!plantTips[plant?.id]||!Number.isInteger(stage)||stage<0||stage>3)return null;
    const {world,tip}=plantFrame(plant,stage,x,y,z,view);
    return world(tip);
  }

  // 青苔夹在长出孢蒴的绒团上，最顶端的一点孢粉不是承力处。
  function harvestPoint(plant,stage,x,y,z,view){
    if(plant?.id!=='mossball'||stage!==3)return flowerPoint(plant,stage,x,y,z,view);
    const {world,tip}=plantFrame(plant,stage,x,y,z,view),n=unit(0,.831,1);
    return world(tip.map((v,i)=>v-.051*n[i]));
  }
  // 只在该花种第一次被采摘时取主花的三角面，让入篮的卷瓣、花蕊与颜色沿用盆中版本。
  function cutBloom(plant){
    if(!plant?.flowering)return null;
    const m=new g3.Mesh(),cut={m};
    specimen(m,plant,3,0,0,0,-Math.PI/2,.025,cut);
    return cut.end>cut.start?cut:null;
  }

  // 花房的薄叶、花瓣都是真实双侧可见的曲面。枝叶轮廓、叶脉与明暗共用顶点，
  // 只在盆内品种或阶段改变时制网。没有额外贴图、粒子计时器或逐帧生成的枝叶。
  // 盆中浮叶和遮光共用叶心、半径与生长比例。半径按最小的二号盆校准。
  const lilyRosette=[
    [-.315,.236,.303,1.856,0],[.318,.168,.287,4.992,1],
    [.113,-.321,.212,5.578,2],[-.309,-.274,.161,.745,3],
    [.008,.516,.103,3.819,4]
  ];
  const lilyBud=[[0,.068,.487,1.195,1],[-.437,-.335,.18,.823,3]];
  function lilyPads(stage) {return stage===3?lilyRosette:stage===2?lilyRosette.slice(0,4):stage===1?lilyBud:[];}
  function lilyCanopy(plant,stage) {
    const {k}=plantFrame(plant,stage,0,0,0,0);
    const pads=lilyPads(stage).map(([x,y,r])=>[x*k,y*k,r*k]);
    return (s,d)=>{
      let sun=1;
      for(const [x,y,r] of pads){
        const dist=Math.hypot(s-x-.016,d-y+.023);
        const v=Math.max(0,Math.min(1,(dist-r*.71)/.115));
        sun=Math.min(sun,.449+.551*v*v*(3-2*v));
      }
      return sun;
    };
  }
  function specimen(m,plant,stage,x,y,z,view,waterline=.025,cut=null,spent=false,part=null) {
    const {k,rotate,world,tip}=plantFrame(plant,stage,x,y,z,view);
    const {id}=plant,adult=stage===3,open=stage>=2;
    const take=o=>{if(cut){cut.base=world(o);cut.start=m.w.length;}};
    const seal=()=>{if(cut)cut.end=m.w.length;};
    const P=plantPart,up=[0,0,1],root=P(0,0,-.062),seed=x*.384+y*.116;
    const add=(o,a,f=1)=>[o[0]+a[0]*f,o[1]+a[1]*f,o[2]+a[2]*f];
    const cross=(a,b)=>unit(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]);
    const normal=(p,q)=>unit(q[0]-p[0],q[1]-p[1],q[2]-p[2]);
    const radial=t=>[Math.sin(t),Math.cos(t),0];
    // 一片花瓣和一圈截面共享局部基，不为同一朝向的每个顶点重复求叉积。
    let previous,axis,across;
    const turn=(n,t)=>{
      if(n===up)return radial(t);
      if(n!==previous){
        previous=n;
        axis=cross(n,Math.abs(n[0])<.86?[1,0,0]:up);across=cross(axis,n);
      }
      const c=Math.cos(t),s=Math.sin(t);
      return [axis[0]*c+across[0]*s,axis[1]*c+across[1]*s,axis[2]*c+across[2]*s];
    };
    const paint=(a,b,f)=>mix3(typeof a==='string'?g3.hex(a):a,typeof b==='string'?g3.hex(b):b,f);
    const [leaf,lit,bloom,shade]=plant.c.map((c,i)=>paint(c,['#385846','#b1ba83','#f9dfbd','#914c64'][i],[.26,.26,.14,.16][i]));
    const stem=paint(leaf,lit,.28),gold='#efb957',cream='#fff1bf';
    const rod=(pts,r=.03,q=.017,col=stem,n=5,mat=M.flat)=>rootLine(m,pts.map(world),r*k,q*k,col,mat,n);
    const bow=(a,b,c,n=5)=>Array.from({length:n+1},(_,i)=>{
      const f=i/n;
      return mix3(mix3(a,b,f),mix3(b,c,f),f);
    });
    const v=(p,n,c)=>({p:world(p),n:rotate(n),c});
    const tri=(a,b,c,mat=M.flat)=>m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,mat);
    const join=(a,b,c,d,mat)=>{
      if(a!==b)tri(a,b,c,mat);
      if(c!==d)tri(a,c,d,mat);
    };
    // 花蕊、露水、荚果与帽状菌盖共享旋转截面。在极点收为一顶点，避免细小退化面。
    function shell(o,n,profile,sides=10,ripple=0,mat=M.flat) {
      const dirs=Array.from({length:sides},(_,i)=>turn(n,TAU*i/sides));
      let prev;
      for(let j=0;j<profile.length;j++){
        const [h,r,col]=profile[j],lo=profile[Math.max(0,j-1)],hi=profile[Math.min(profile.length-1,j+1)];
        const a=add(o,n,h),slope=hi[0]-lo[0],dz=lo[1]-hi[1];
        const rgb=typeof col==='string'?g3.hex(col):col;
        const ring=r?dirs.map((d,i)=>{
          const f=ripple?Math.sin(2.84*i+seed)*ripple:0;
          const normal=unit(d[0]*slope+n[0]*dz,d[1]*slope+n[1]*dz,d[2]*slope+n[2]*dz);
          return v(add(a,d,r*(1+f)),normal,ripple?tint(rgb,1+f*.86):rgb);
        }):Array(sides).fill(v(a,j?n:[-n[0],-n[1],-n[2]],rgb));
        if(prev)for(let i=0;i<sides;i++) {
          const l=(i+1)%sides;
          join(prev[i],prev[l],ring[l],ring[i],profile[j][3]??mat);
        }
        prev=ring;
      }
    }
    const pearl=(o,r,h,col,n=up,sides=7,mat=M.flat)=>shell(o,n,[
      [-h,0,tint(col,.66)],[-.47*h,r*.88,tint(col,.85)],[h*.28,r,col],[.784*h,r*.634,paint(col,cream,.18)],[h,0,paint(col,cream,.34)]
    ],sides,0,mat);
    // 最后一圈顶点就是手接触的部位。
    const crown=(q,r,h,col,n=up,sides=8,mat=M.flat)=>pearl(add(q,n,-h),r,h,col,n,sides,mat);

    // 卷曲的中心线，两侧按长轴错开。脉线使用亮中肋，肩和尖收在同一片里。
    function blade(o,n,t,r,h,w,arch,base,end=lit,steps=6,cup=.21,round=.72,twist=.13) {
      const d=typeof t==='number'?turn(n,t):t,side=cross(d,n);
      let prev;
      for(let j=0;j<=steps;j++){
        const f=j/steps,s=j&&j<steps?Math.sin(Math.PI*f):0,spread=w*s**round;
        const mid=add(add(add(o,d,r*f),n,h*f+arch*s),side,w*twist*s*f);
        const tangent=add(add([0,0,0],d,r),n,h+arch*Math.PI*Math.cos(Math.PI*f));
        const face=cross(side,tangent),col=paint(base,end,f**.728);
        const ridge=v(mid,face,paint(col,cream,.05+s*.096));
        const edge=sign=>s?v(add(add(mid,side,spread*sign),face,spread*(cup+sign*twist*(f-.29))),
          unit(...add(face,side,-sign*cup*1.53)),tint(col,sign<0?.902:1.005)):ridge;
        const row=[edge(-1),ridge,edge(1)];
        if(prev)for(let i=0;i<2;i++)join(prev[i],prev[i+1],row[i+1],row[i]);
        prev=row;
      }
    }
    function leaves(o,n,r,h,w,angle=seed) {
      for(let i=0;i<n;i++){
        const a=angle+2.4*i,f=.75+.25*H(i,17);
        // 后排叶片避开名牌和木杆。
        const back=Math.cos(a)<-.42&&Math.sin(a)>-.08;
        blade(o,up,a,r*f*(back?.546:1),h*(.72+.24*Math.sin(i*3.832)),w*f,r*.323,
          tint(leaf,.77),paint(lit,leaf,.26*H(i,38)),7,.28,.76,.26*Math.cos(i));
      }
    }
    const petals=(o,n,num,r,h,w,arch,c,d,phase=0,round=.65,steps=7)=>{
      for(let i=0;i<num;i++){
        const t=TAU*i/num+phase,f=.945+.085*Math.sin(i*7.431+phase);
        blade(o,n,t,r*f,h+.137*r*Math.cos(i*2.38),w*f,arch,c,d,steps,.307,round,.21);
      }
    };
    function pollen(base,q,n,r,count=7) {
      const o=add(q,n,-r*.84);
      const reach=Math.hypot(...add(q,base,-1));
      shell(q,n,[[-reach-.011,.021,'#835035'],[-r*.892,r*.46,'#b96237'],
        [-r*.653,r*.681,'#c6803a'],[-r*.431,r*.593,gold],[-.011,0,cream]],10);
      crown(q,r*.493,r*.442,gold,n);
      for(let i=0;i<count;i++){
        const t=TAU*i/count,f=1+.134*Math.sin(i*2.36);
        const a=add(add(o,turn(n,t),r*.68),n,r*.426*f);
        pearl(a,r*.194,r*.336,i%2?gold:'#f8d474',unit(...add(n,turn(n,t),.29)),5);
      }
    }

    if(id==='glowshroom'&&!open){
      // 菌种接在朽木与树皮上，菌丝期再铺开。
      const d=unit(.8,-.51,.069);
      shell(P(-.072,-.013,.075),d,[[-.388,0,'#69402d'],[-.387,.106,'#a8784a'],
        [-.268,.134,'#674632'],[.207,.116,'#684834'],[.496,.087,'#945f3f'],[.499,0,'#dbc18c']],9,.107);
      for(let i=0;i<7;i++){
        const q=add(P(-.081,-.051,.261),d,.117*i-.294);
        pearl(q,.042+.031*H(i,31),.058,i%3?'#bfa27e':'#e5c49f');
      }
    }
    if(!stage) {
      if(id==='moonfern'){
        const mid=add(tip,[-.131,0,-.133]);
        const curl=Array.from({length:17},(_,i)=>{
          const t=(i-4)*.437,r=.196-i*.009;
          return add(mid,[Math.cos(t)*r,.02*i/16,Math.sin(t)*r]);
        });
        rod(bow(root,P(.192,0,.294),curl[0]),.069,.037);
        rod(curl,.037,.019,lit);
        crown(tip,.049,.065,'#8bcba1');
        leaves(root,4,.473,.375,.103,.886);
      }else if(id==='glowshroom'){
        crown(tip,.095,.076,'#e1cfab');
      }else if(id==='seagrape'){
        const a=add(tip,up,-.096),r=add(P(.361,.013,.064),up,.076);
        rod(bow(root,P(-.191,.106,.284),a),.052,.024);
        rod([root,add(P(.219,.095,.051),up,.034),r],.033,.024);
        crown(tip,.105,.106,bloom);
        pearl(r,.098,.121,lit);
        for(let i=0;i<4;i++)pearl(P(-.072+.088*(i%2),i%2?.142:-.031,.124+.137*i),.081,.078,lit);
      }else if(id==='mossball'){
        crown(tip,.232,.147,'#86a55a');
        for(let i=0;i<12;i++){
          const a=i*2.4,o=add(P(0,0,.092),radial(a),.193+.148*H(i,3));
          pearl(o,.137,.103,paint(lit,'#547333',.72*H(i,7)));
          const n=unit(...add(up,radial(a),.77));
          for(let j=0;j<3;j++)blade(add(o,up,.064),n,a+(j-1),.102,.077,.037,.01,
            '#759d49','#aec26d',4,.172,.684);
        }
      }else if(id==='lotus'){
        // 种皮开缝，弯起的细芽还贴着水面。
        const seed=P(0,.048,.069);
        shell(seed,up,[[-.091,0,'#4b4531'],[-.033,.17,'#66533e'],[.063,.173,'#8e7040'],
          [.117,.102,'#b18b49'],[.124,0,'#d8bb81']],11,.033);
        const ends=[add(tip,up,-.046),add(tip,[.12,.033,-.057]),P(.262,.107,.171)];
        rod([seed,...ends],.031,.018,'#a7ba6c',5);
        pearl(ends[2],.061,.088,'#78984d',unit(.67,-.146,.41));
        crown(tip,.036,.033,'#c9ca8a');
      }else if(id==='snowdrop'||id==='starlily'){
        // 雪滴的纸质鳞皮包紧，星星百合的鳞片则分开呈星状。
        const snow=id==='snowdrop',o=P(0,.048,.037),h=tip[2]-o[2];
        const husk=snow?'#bb814c':'#816677',flesh=snow?'#f8e3ad':'#ddb585';
        shell(o,up,[[-.049,.128,'#986538'],[h*.21,.179,husk],[h*.53,.143,paint(husk,flesh,.47)],
          [h*.82,.061,flesh],[h,0,'#f3d496']],11,.037);
        if(snow)for(let i=0;i<5;i++){
          const at=add(o,radial(i*1.257),.081);
          blade(at,up,i*1.257,.047,.223,.101,.013,husk,flesh,6,.3,.877);
        }
        else petals(o,up,5,.274,.139,.109,-.038,husk,'#e3bf96',.324);
      }else if(id==='baobab'){
        // 倾斜、肾形的硬壳和能看见的浅色种脐。
        const d=unit(.924,.326,.067),o=P(0,.048,.081);
        const crest=add(tip,up,-.126);
        shell(crest,d,[[-.271,0,'#613e2f'],[-.21,.113,'#6b4536'],[-.112,.147,'#825a43'],
          [.016,.126,'#6e4837'],[.147,.161,'#7e5542'],[.242,.104,'#976349'],[.283,0,'#745440']],11,.064);
        rod(bow(add(o,d,-.141),add(tip,up,.025),add(o,d,.158)),.023,.016,'#d0ae75');
        crown(tip,.076,.034,'#d6be92');
      }else if(id==='orchid'){
        // 兰科细种落在树皮的缝隙，散开的是菌丝，不画成一枚大坚果。
        const bed=P(0,.043,.047);
        for(let i=0;i<7;i++){
          const o=add(bed,radial(i*2.4),.152+.169*H(i,8));
          pearl(o,.073,.125,i%2?'#885b3c':'#956c4e',unit(Math.sin(i),Math.cos(i),.127),6);
          rod([bed,add(mix3(bed,o,.572),[.076,.012,.062]),o],.014,.008,'#e0cba4',4);
        }
        pearl(bed,.123,.075,'#957445');
        crown(tip,.047,.029,'#ede1bc');
        for(let i=0;i<6;i++)pearl(add(P(0,.042,.183),radial(i*2.4),.077),.028,.028,'#d3c492',up,5);
      }else if(id==='edelweiss'||id==='cloudflower'){
        const cloud=plant.puff,d=unit(-.45,.138,.921),o=add(tip,d,-.106);
        rod([root,o],.078,.058,cloud?'#7992a0':'#a18356');
        crown(tip,cloud?.108:.062,.083,cloud?'#cfd8da':'#ddc79a',d,9);
        if(cloud){
          for(let i=0;i<6;i++)pearl(add(o,radial(i*TAU/6),.127),.088,.087,i%2?'#d9dfdf':'#acc3cf',up,7);
        }else petals(o,d,11,.221,.074,.033,.047,'#bfa77c','#ece6d8',.179,.821,4);
      }else if(id==='cactus'){
        // 沙砾深浅不齐，暗色种皮在砂面上容易辨认。
        shell(root,up,[[0,.417,'#97734a'],[.043,.363,'#b78c57'],[.061,0,'#c6a46e']],15,.137);
        for(let j=0;j<8;j++)pearl(add(P(0,0,.093),radial(j*2.4),.276+.113*H(j,1)),.053,.053,j%2?'#b38553':'#d4b688');
        crown(tip,.125,.091,'#63533b',up,10);
        rod([P(-.087,.072,.314),P(-.024,.128,.338),P(.04,.104,.348)],.021,.014,'#cfb584',4);
      }else{
        // 风铃草的细籽在刚合拢的浅沟里。
        crown(tip,.086,.076,'#b88744');
        for(let i=0;i<9;i++){
          const a=i*2.4,o=add(P(0,0,.047),radial(a),.154+.155*H(i,7));
          pearl(o,.063,.088,i%3?'#b17942':'#d1aa69',unit(Math.cos(a),Math.sin(a),.358),6);
        }
      }
      return;
    }

    if(id==='moonfern'){
      // 卷叶由外往内，羽片沿弯曲的叶轴交替排列。荧光只留在最末一对嫩尖。
      const hook=(o,sign,size,picked)=>{
        const curl=Array.from({length:18},(_,i)=>{
          const f=i/17,t=f*6.37,r=size*(1-.81*f);
          return add(o,[sign*Math.cos(t)*r,.021*f,Math.sin(t)*r]);
        });
        const q=curl[0],tail=curl.at(-1);
        rod(bow(root,add(q,[-.048*sign,-.057,-q[2]*.52]),q),.032,.022,stem);
        rod(curl,.022,.012,lit,4);
        pearl(tail,.021,.022,lit,up,6);
        if(picked)crown(tip,.028,.024,'#bfe8d1',unit(0,.627,1),6,M.glow);
      };
      hook(add(tip,[.0065,-.005,-.121]),-1,.112,true);
      if(open)hook(P(-.33,-.047,1.978),1,.089);
      const fans=[[1.229,.78,.821],[-1.57,.84,.647],[.15,.722,.551],[-2.33,.739,.89],
        [.78,.711,.615],[-.825,.558,1.063],[2.85,.435,1.029]];
      for(const [j,[a,r,h]] of fans.slice(0,adult?7:open?5:3).entries()){
        const d=radial(a),side=radial(a+Math.PI/2),L=open?1:.731;
        const line=f=>add(add(add(root,d,r*f**1.486*L),up,h*L*(2.192*f-1.365*f*f)),
          side,.077*Math.sin(4.15*f+j)*f);
        const count=7+j%2;
        const paths=Array.from({length:10},(_,i)=>line(i/9));
        rod(paths,.022,.006,paint(stem,lit,.48),4);
        for(let i=0;i<count;i++)for(const sign of [-1,1]){
          const f=.219+.692*(i+(sign>0?.263:0))/count;
          const along=normal(line(f-.027),line(f+.027)),n=cross(side,along);
          const dir=unit(...add(add([0,0,0],cross(along,n),sign),along,.495+.709*f));
          const l=(.112+.167*Math.sin(Math.PI*f*1.023))*L*(1-.249*f);
          blade(line(f),n,dir,l,.026,l*.186,.031,paint(leaf,'#205456',.42),
            paint(lit,'#bdebd5',.08+.541*f*f),5,.28,.838,.24*sign);
        }
        const along=normal(line(.88),line(1)),n=cross(side,along);
        blade(line(.861),n,along,.145,.011,.036,.012,leaf,'#a2d9be',5,.193,.79);
        if(open)pearl(line(.98),.018,.028,'#a9d9c8',along,5,M.glow);
      }
      return;
    }

    if(id==='lotus'){
      // 睡莲的叶背略带砖红。老叶有蚀斑和深色的湿边，刚展开的叶片收拢向光。
      function pad(s,d,r,phase,age) {
        const o=P(s,d,(waterline+.019)/k),young=age>=3,old=age===0;
        const red=age===3||age===4;
        const base=paint(leaf,old?'#355b49':red?'#733e3c':age===1?'#3a754d':'#3a7266',old?.82:.72);
        const end=paint(lit,red?'#b47847':old?'#85863e':age===1?'#93b049':'#82aa67',.57);
        const mid=paint(base,end,red?.28:.305),ruby=paint(base,'#782f37',old?.62:.32);
        const center=paint(mid,lit,.394),vein=paint(mid,end,.5);
        const slot=age===4?.22:old?.125:.081;
        const size=young?26:38;
        const a0=age*.739+phase*.492;
        const edge=(t,u,off=0)=>{
          const a=t+phase,l=(.784+.23*Math.sin(.5*t))*(1+.021*Math.sin(t*5+a0)+.023*Math.cos(t*3+age)+.008*Math.cos(t*11+3.1));
          // 叶基狭窄而尖端更饱满。缺口越靠中脉越窄。
          const split=Math.cos(t*.5)*Math.max(0,1-u)*slot*.689;
          const dir=radial(a-split);
          const bowl=young?.086:.024;
          const h=r*u*u*(bowl+.017*Math.sin(3*t+a0)+.009*Math.cos(7*t)+.011*(old?-1:1)*Math.sin(t+phase))
            +r*Math.max(0,u-.89)*(.11+.2*Math.sin(5*t+a0)**2)+off;
          const p=add(add(o,dir,r*l*u),up,h);
          p[0]=o[0]+(p[0]-o[0])*(young?.83:.984);
          return p;
        };
        rod([add(o,up,-.118),o],.018,.015,paint(base,'#3c4731',.54));
        const hub=v(o,up,center),fold=old?2.53:age===1?4.116:3.27;
        let prev;
        for(let i=0;i<=size;i++){
          const t=slot+(TAU-2*slot)*i/size,dr=radial(t+phase);
          const w=.29+.166*Math.sin(t*2.17+a0)+.086*Math.sin(7.12*t);
          const warm=paint(base,end,w),dry=Math.max(0,1-Math.abs(fold-t)*4);
          const lip=paint(paint(warm,end,.452),red?'#b76547':old?'#a28c4f':'#afd38b',.253+.44*dry);
          const lean=unit(...add(up,dr,-(young?.482:.178)));
          const rim=1-.065*dry;
          const row=[hub,v(edge(t,.351),up,paint(mid,warm,.642)),v(edge(t,.723),up,warm),
            v(edge(t,rim-.052),lean,paint(warm,ruby,dry*.715)),v(edge(t,rim),lean,lip),
            v(add(edge(t,rim),up,-.011),dr,red?ruby:'#504b35')];
          if(prev)for(let j=0;j<5;j++)join(prev[j],row[j],row[j+1],prev[j+1]);
          prev=row;
        }
        // 细脉两侧分枝，尖端逐渐消失在叶色里。
        const count=young?7:11;
        for(let j=0;j<count;j++){
          const t=(j+.56+.117*Math.sin(j*1.91+age))*TAU/count,dt=.033*Math.sin(t*2.91);
          const a=edge(t-.105,.063,.0017),b=edge(t+.105,.063,.0017);
          const l=edge(t+dt-.024,.465,.0026),u=edge(t+dt+.024,.465,.0026);
          join(v(a,up,center),v(b,up,center),v(u,up,vein),v(l,up,vein));
          tri(v(u,up,vein),v(l,up,vein),v(edge(t+dt*.6,.82+.073*Math.sin(j),.0026),up,mid));
          if(!young)for(const dir of [-1,1]){
            const k=.361+(dir===1?.115:.02)+.045*Math.sin(j*.912);
            tri(v(edge(t+dt,k,.0026),up,vein),v(edge(t+dt,k+.072,.0026),up,vein),
              v(edge(t+dt+.185*dir,k+.161,.0026),up,mid));
          }
        }
        if(old||red||age===2)for(let i=0;i<(old?12:6);i++){
          const a=fold+(i<5?.367:1.84)*Math.sin(i*2.399),u=.73+.132*Math.cos(i*.816);
          const w=.012+.046*H(i,age+97),h=.036+.03*H(i,age+85);
          const spot=v(edge(a,u,.0036),up,paint(mid,ruby,.74));
          const arc=[[-w,0],[0,-h],[w*1.45,0],[w*.61,h],[-w,0]].map(([x,y])=>v(edge(a+x,u+y,.0026),up,paint(mid,ruby,.37)));
          for(let j=0;j<4;j++)tri(spot,arc[j],arc[j+1]);
        }
        if(!young)for(const [t,u,w]of age===1?[[2.3,.579,.017],[2.131,.511,.008]]:[[3.67,.675,.012]]){
          const a=edge(t,u,.006);
          pearl(a,w,w*.75,'#799d8e',up,5);
          pearl(add(a,[.33,-.34,.58],w),w*.39,w*.27,'#e6f1d9',up,4);
        }
      }
      if(part!=='stalks')for(const row of lilyPads(stage))pad(...row);
      if(part==='rafts')return;
      if(!open){
        rod([P(0,.068,-.117),add(tip,up,-.029)],.021,.015);
        crown(tip,.053,.052,lit);
        return;
      }
      if(spent){
        // 收的是主花。留住原位的五片叶、露珠和旁边的花苞，切口略高于当下水位。
        const stub=P(-.012,.045,waterline+.128);
        rod([root,stub],.047,.029,'#51663d',7);
        shell(stub,up,[[-.01,.03,stem],[.004,.026,'#a0af6f'],[.009,.018,'#d2c088'],[.009,0,'#a8854e']],8);
      }else{
        const n=stigmaAxis(plant),o=add(tip,n,-.161);
        rod([root,o],.047,.037);
        take(o);
        petals(o,n,9,adult?.466:.359,.072,.142,-.031,'#aa5468','#eaa0b2',.121);
        petals(add(o,n,.014),n,8,adult?.381:.297,.158,.125,-.036,'#bf647b','#ffcfcb',.521);
        petals(add(o,n,.023),n,7,.254,adult?.217:.257,.104,-.042,'#eea1a1','#fff2dc',.917);
        pollen(o,tip,n,.105,12);
        seal();
      }
      if(adult){
        const bud=P(.591,.052,.763),a=unit(.179,.071,1);
        rod([P(.422,.02,.018),add(bud,a,-.104)]);
        pearl(bud,.077,.146,'#e997a4',a,9);
        petals(add(bud,a,-.171),a,4,.064,.219,.068,-.009,leaf,lit,.091,.76,5);
      }
      return;
    }

    if(id==='seagrape'){
      // 短匍匐枝贴着水面长。新芽只有两粒，老枝逐节长成一串，顶部的珠粒更细。
      const ends=[tip,P(-.582,-.051,open?1.82:1.01),P(.398,.267,1.456),P(-.064,.538,1.199),P(.42,-.12,2.071)];
      for(const [j,end] of ends.slice(0,adult?5:open?3:2).entries()){
        const r=.078+.013*(j%2),q=add(end,up,-r),foot=[end[0]*.533,end[1]*.382,-.033];
        const pts=bow(foot,add(mix3(foot,q,.56),[.146*Math.sin(j+1),.128,0]),q,7);
        rod([root,foot,...pts.slice(1)],.031,.019,stem,4);
        crown(end,r,r,bloom);
        const N=open?12-j:4,glint=unit(.31,.614,1);
        for(let i=0;i<N;i++){
          const f=.178+.723*i/(N-1),t=2.4*i+j,d=radial(t);
          const pos=mix3(pts[Math.floor(f*7)],pts[Math.floor(f*7)+1],f*7%1);
          const size=(.078+.021*Math.sin(i*3.72)**2)*(1-.067*j);
          const o=add(add(pos,d,size*.96),up,.018);
          rod([pos,o],.014,.009,leaf,3);
          const jade=paint('#25745d',open?'#6ac3a4':lit,.091+.711*f);
          shell(o,glint,[[-size,0,'#327966'],[-.55*size,.86*size,'#3d8970'],[.16*size,size,jade],
            [.81*size,.59*size,paint(jade,'#d4e9b3',.412)],[size,0,'#e1efd3']],8);
        }
      }
      return;
    }

    if(id==='glowshroom'){
      if(!open){
        const wood=P(0,0,.213);
        for(let j=0;j<6;j++){
          const a=j*2.4,d=radial(a),q=add(P(0,0,.036),d,.435+.208*H(j,52));
          const fork=add(P(0,0,.071),radial(a+.209),.286);
          const color=j%3?'#d8ba87':'#ab976b';
          rod([wood,fork,q],.024,.007,color,4);
          for(const sign of [-1,1]){
            const next=add(mix3(fork,q,.685),radial(a+sign*1.025),.151+.074*H(j,34));
            rod([fork,next],.013,.006,color,3);
          }
          if(j%2===0)pearl(q,.061,.076,'#a1ad87');
        }
        crown(tip,.126,.113,'#8db89e');
        pearl(P(-.268,-.053,.241),.062,.073,'#a0c2aa');
        pearl(P(-.136,.173,.31),.059,.081,'#99b8a2');
        return;
      }
      // 丝绒蓝绿菌盖，细齿状的菌褶透光，菌盖表面压住亮度。
      const caps=[[tip,.385], [P(.499,.307,1.58),.261], [P(-.477,.347,1.168),.225]];
      for(const [j,[top,r]] of caps.slice(0,adult?3:2).entries()){
        const n=unit([-.141,.329,-.268][j],j?.154:.368,1),o=add(top,n,-.704*r);
        const foot=P(o[0]*.803,o[1]*.829,-.133),moss='#829e84';
        rod(bow(foot,add(mix3(foot,o,.45),[.094*Math.cos(j*2),-.044,0]),o),r*.29,r*.157,'#d8c9b5',9);
        shell(o,n,[[-r*.224,r*.155,'#ad9082'],[-r*.194,r*.301,'#ddc6a7'],[-r*.066,r*.168,'#cbb29f']],16,.044);
        const shape=[[-r*.027,0,moss],[r*.031,r*.36,'#416d6a'],[-r*.107,r*.852,'#559784'],
          [-r*.162,r*.981,'#85caba'],[-r*.082,r,'#74c9b5',M.glow],[r*.093,r*.968,'#57aea6'],
          [r*.394,r*.768,'#358a88'],[r*.603,r*.466,'#286471'],[r*.697,r*.141,'#334f67'],[r*.704,0,'#325c65']];
        shell(o,n,shape,22,.027);
        for(let i=0;i<20;i++){
          const a=i*TAU/20,b=turn(n,a),q=add(add(o,b,.846*r),n,-.115*r);
          const base=add(add(o,b,.21*r),n,-.005*r);
          tri(v(base,n,moss),v(add(q,turn(n,a+Math.PI*.5),.031*r),n,'#8dcebb'),
            v(add(q,turn(n,a+Math.PI*.5),-.031*r),n,'#91c8ae'),M.glow);
        }
        for(let i=0;i<11;i++){
          const j=i%3+5,a=i*2.4,s=i%4===0?.089:.052,b=turn(n,a);
          const spot=add(add(o,n,shape[j][0]),b,shape[j][1]*.993);
          pearl(spot,s*r,.029*r,i%2?'#a8d7c8':'#8ac7c2',unit(...add(n,b,1.18)),6,M.glow);
        }
      }
      return;
    }

    if(id==='mossball'){
      // 青苔长成一团密生短叶。成熟才抽少数孢蒴，没有花冠。
      const r=adult?.595:open?.503:.453,h=tip[2]-.161,o=[tip[0],.142,0],fern='#75965b';
      const shape=[[0,r*.72,'#364f36'],[h*.232,r*.947,'#486937'],[h*.447,r,'#538147'],
        [h*.687,r*.906,fern],[h*.893,r*.559,'#86aa5e'],[h*.972,r*.251,'#94b964'],[h,0,'#a2bc69']];
      shell(o,up,shape,23,.046,M.grass);
      // 绒簇顺着圆表面生长。由相邻棱角内插实际附着点，背光时也能读出暖色小叶。
      for(let i=0;i<(adult?111:open?89:57);i++){
        const u=i*8.786,a=Math.floor(u)%23,b=(a+1)%23,f=u%1;
        const ring=.737+4.156*H(i,92),lo=Math.floor(ring),g=ring-lo;
        const [z0,r0]=shape[lo],[z1,r1]=shape[lo+1];
        const edge=j=>add([0,0,0],radial(TAU*j/23),1+.046*Math.sin(2.84*j+seed));
        const d=mix3(edge(a),edge(b),f),side=radial(TAU*u/23+Math.PI/2);
        const p=add(add(o,up,z0*(1-g)+z1*g),d,(r0*(1-g)+r1*g)-.019);
        const n=unit(...add(d,up,.417+(r0-r1)/(z1-z0)));
        const base=paint('#395f38','#7b9d42',.13*ring),end=paint('#759452','#d0cf72',.07*ring+.32*H(i,4));
        for(const sign of [-1,1]){
          const h=.05+.07*H(i,sign+5),l=add(add(p,n,h),up,.033);
          const q=add(l,side,.05*sign),center=mix3(p,q,.627);
          const a=v(p,n,base),e=v(q,n,end),mid=v(add(center,n,.016),n,end);
          for(const j of [-1,1]){
            const x=v(add(mix3(p,q,.433),side,j*.033),unit(...add(n,side,j*.26)),paint(base,end,.61));
            const y=v(add(mix3(p,q,.737),side,j*.025),n,paint(base,end,.79));
            tri(a,x,mid);tri(x,y,mid);tri(y,e,mid);
          }
        }
      }
      const hand=unit(0,.831,1),center=add(tip,hand,-.063);
      pearl(add(center,hand,-.097),.115,.122,'#83a861',hand,9);
      for(let i=0;i<3;i++)blade(add(center,hand,-.068),hand,1.57+i*2.4,.061,.095,.033,.013,leaf,'#a4c36f',5);
      crown(tip,.032,.062,'#b0bf68',hand,7);
      if(adult)for(let j=0;j<5;j++){
        const start=add(add(o,up,h*.672),radial(1.28*j),.268);
        const end=add(add(start,up,.313+.14*H(j,3)),radial(1.28*j),.161);
        rod(bow(start,add(start,up,.31),end,4),.009,.006,'#a17b41',4);
        pearl(end,.021,.05,'#cab06c',unit(Math.sin(j),.43,.527),6);
      }
      return;
    }

    if(id==='cactus'){
      // 每条棱沟的法线在刺座两侧连续转动，沟内偏蓝绿，顶端向暖黄过渡。
      const n=stigmaAxis(plant),o=add(tip,n,-.159);
      const top=open?add(o,n,.029):tip;
      const rings=[[0,.65],[.133,.883],[.332,1],[.647,.959],[.823,.883],[.937,.619],[.984,.339],[1,0]];
      const foot=P(-.103,0,-.062);
      const point=(f,d,t)=>add(mix3(foot,top,f),radial(t),d*.338);
      let last;
      for(const [i,[f,d]] of rings.entries()){
        const crest=v(top,up,lit),row=[];
        for(let j=0;j<40;j++){
          const t=j*TAU/40,u=t*8,s=.5+.5*Math.cos(u),n=unit(...add(radial(t+.413*Math.sin(u)),up,1.72*f**6-.194));
          const col=paint('#2b665b',paint(leaf,'#b4c47c',.322+.294*f),.184+s*.846);
          row.push(d?v(point(f,d*(.816+.184*s),t),n,col):crest);
        }
        if(i)for(let j=0;j<40;j++)join(last[j],last[(j+1)%40],row[(j+1)%40],row[j]);
        last=row;
      }
      for(let j=0;j<8;j++)for(let i=1;i<6;i++){
        const t=j*TAU/8,d=radial(t),a=point(...rings[i],t);
        pearl(a,.026,.032,'#daca9b',d,5);
        for(const shift of [-.28,.169]){
          const q=add(add(a,radial(t+shift),.061),up,.067+shift*.079);
          const side=radial(t+Math.PI/2);
          tri(v(add(a,side,.012),d,'#ab9358'),v(add(a,side,-.012),d,'#b7a269'),v(q,d,cream));
        }
      }
      if(open){
        const bud=P(-.496,.003,1.689);
        rod(bow(P(-.157,.021,1.01),P(-.529,.028,.872),bud,8),.134,.125,leaf,9);
        pearl(bud,.136,.174,lit,up,12);
        if(adult)pearl(add(bud,up,.181),.067,.122,'#c46c63');
        take(o);
        petals(o,n,11,adult?.357:.311,.182,.087,-.034,'#ab4765','#e78b8c',.277);
        petals(add(o,n,.032),n,9,.257,adult?.201:.249,.087,-.026,'#d95f72','#ffc2b7',.571);
        pollen(o,tip,n,.119,10);
        seal();
      }
      return;
    }

    if(id==='baobab'){
      if(!open){
        // 幼树先保留一对子叶，最上端刚抽出小叶，主干还没有成年植株的膨大。
        const bud=add(tip,up,-.058),stemline=bow(root,P(.062,.009,.891),bud,8);
        rod(stemline,.091,.028,'#9a763f',8);
        for(const sign of [-1,1]){
          blade(stemline[3],up,sign*1.512,.263,.067,.105,.061,leaf,'#98ab59',7,.054,.55);
          const ang=sign*.947-.288;
          const start=add(add(stemline[6],radial(ang),.137),up,.048);
          rod([stemline[6],mix3(stemline[6],start,1.09)],.021,.016);
          for(const turn of [-1,0,1])blade(start,up,ang+turn*.846,turn?.259:.327,
            turn?.064:.113,.082,.086,leaf,lit,6,.192,.597);
        }
        crown(tip,.047,.064,lit);
        return;
      }
      const neck=P(-.093,0,2.246),n=stigmaAxis(plant);
      const h=neck[2],r=adult?.317:.241;
      const trunk=normal(root,neck);
      shell(root,trunk,[[-.03,r*1.42,'#674336'],[.073*h,r*1.189,'#88674b'],
        [.269*h,r,'#af8560'],[.546*h,r*.974,'#ba9265'],[.81*h,r*.668,'#bc8f64'],
        [h,r*.452,'#a17852'],[h*1.126,0,'#926547']],20,.076);
      for(let i=0;i<6;i++){
        const t=i*2.4+.275,d=radial(t);
        rod([add(add(root,up,h*.449),d,.537*r),add(add(root,up,.105),d,r*.827),
          add(add(root,up,.038),d,r*1.461),add(root,d,r*1.896)],r*.339,r*.054,'#956d4f',6);
      }
      // 树苗沿分叉长出掌状复叶。树冠一侧保留向走道垂下的花，另一侧显出幼荚。
      const ends=[P(-.47,-.238,3.116),P(.13,.163,3.86),P(-.243,.284,3.612),P(-.021,-.44,3.353),
        P(.423,-.177,3.596),P(.398,.359,3.173)];
      for(const [j,end] of ends.entries()){
        const start=mix3(root,neck,.787+.208*H(j,91));
        const fork=add(mix3(start,end,.538),[.072*Math.sin(j),.142*Math.cos(j),-.04]);
        rod([start,fork,mix3(fork,end,.513),end],r*.255,r*.077,'#93684b');
        pearl(end,.032,.049,stem,up,5);
        leaves(end,6,.303,.171,.073,j*2.47);
        const side=add(mix3(fork,end,.618),radial(2.71*j),.132);
        const joint=mix3(fork,end,.215);
        rod([joint,mix3(joint,side,1.082)],.031,.016,'#a5784c');
        for(let i=0;i<4;i++)blade(side,up,j*2.71+(i-1.5)*.84,.196,.099,.054,.056,leaf,lit,4,.11,.67);
      }
      const o=add(tip,n,-.133);
      rod(bow(ends[2],add(ends[2],[0,.216,-.015]),o),.028,.02,leaf);
      take(o);
      petals(o,n,5,.225,.044,.152,.011,'#dcca9f','#fff3d3',.045,.462);
      pollen(o,tip,n,.114,10);
      seal();
      if(adult){
        const fruit=P(.523,.271,2.327);
        rod([ends[5],add(fruit,up,.137)],.016,.013);
        pearl(fruit,.08,.144,'#c5974c',up,9);
      }
      return;
    }

    const bell=plant.bell,snow=id==='snowdrop',star=id==='starlily',tuft=id==='edelweiss';
    if(!open){
      // 花前的幼株各有轮廓。风铃草是圆叶丛，雪滴花是对生细带，
      // 兰叶宽厚并抽气根，绒花伏低，百合沿主轴展叶。
      const apex=add(tip,up,-.076),line=bow(root,P(.014,.021,.676),apex);
      rod(line,snow?.031:.047,.024);
      crown(tip,snow?.067:.052,.113,lit,snow?unit(.086,.415,1):up);
      if(snow){
        for(const [a,l,h] of [[1.398,.224,.774],[-1.63,.353,.583],[.519,.203,.47]])
          blade(root,up,a,l,h,.069,.047,'#315949','#a2be9e',9,.425,.486,.183);
      }else if(id==='bellflower'){
        for(let i=0;i<7;i++){
          const t=i*2.4+.293,o=add(add(line[i%3],radial(t),.104),up,.068);
          rod([line[i%3],o],.023,.017,stem,4);
          blade(o,up,t,.228+.10*H(i,3),.117,.126,.062,leaf,lit,7,.207,.389);
        }
        blade(line[4],up,-1.319,.128,.126,.068,.017,leaf,lit);
      }else if(plant.orchid){
        for(const [i,a] of [1.093,-1.652,2.831,-.427].entries()){
          blade(line[i],up,a,.47+.154*H(i,11),.117+.056*i,.174,.134,
            '#285742',lit,9,.326,.427,.251*Math.cos(i));
          const end=add(P(0,0,.094),radial(a+.946),.349+.093*H(i,4));
          rod(bow(line[1],add(end,up,.072),end,4),.029,.018,'#c1b799',4);
          pearl(end,.024,.044,lit,unit(...add(radial(a+.43),up,-.66)),6);
        }
      }else if(plant.puff){
        for(let i=0;i<6;i++){
          const t=i*2.4;
          blade(line[i%4],up,t,.411,.141,.164,.11,leaf,'#aac6ce',7,.496,.456);
          pearl(add(line[i%4],up,.079),.084,.08,i%2?'#afc4ca':'#8aa6c1');
        }
      }else if(tuft){
        for(let i=0;i<13;i++)blade(i<8?root:line[1],up,i*2.4,.58-.023*i,.086+.019*i,
          .092,.107,leaf,'#d0d1b8',6,.286,.644);
      }else{
        for(let i=0;i<5;i++){
          const t=i*TAU/5-.243;
          blade(root,up,t,.512,.198,.086,.177,leaf,lit,7,.381,.791);
          blade(line[2],up,t+.68,.279,.229,.049,.057,leaf,'#a6b79a',6);
        }
      }
      return;
    }
    const bladeHeight=bell?2.198:star?1.62:plant.orchid?1.252:.974;
    leaves(root,9,bell?.47:star?.562:.729,bladeHeight/ZK,bell?.069:plant.orchid?.163:.114,.513+Math.sin(seed)*.19);
    if(plant.orchid){
      // 三枚萼片在后，两圆瓣围住蕊柱，花唇留蜜色斑。疏密相间地沿弓形花梗开放。
      const ends=[tip,P(.273,.142,3.943),P(.605,.23,3.368),P(.696,.12,2.656)];
      const curve=[root,P(-.221,.028,.919),P(-.339,-.036,2.298),P(-.269,-.081,3.359),
        P(.039,-.141,3.951),P(.39,-.08,3.859),P(.591,.049,3.413),P(.696,.119,2.656)];
      const smooth=[curve[0]];
      for(let i=1;i<curve.length-1;i++)smooth.push(...bow(mix3(curve[i-1],curve[i],.5),curve[i],mix3(curve[i],curve[i+1],.5),4).slice(0,4));
      smooth.push(mix3(curve[6],curve[7],.5),curve[7]);
      rod(smooth,.034,.016,stem,6);
      for(const [i,q] of ends.entries()){
        const n=stigmaAxis(plant,i),o=add(q,n,-.117);
        const r=[.302,.267,.21,.153][i];
        if(i===3||i===2&&!adult){
          const bud=curve[i+4];
          pearl(bud,.073,.12,'#c07790',n,8);
          petals(add(bud,n,-.123),n,3,.074,.158,.069,.012,leaf,lit,0,.689,5);
          continue;
        }
        rod([smooth[[10,17,22][i]],o],.021,.018);
        if(!i)take(o);
        const face=cross(n,cross(up,n)),side=cross(n,face);
        for(let j=0;j<5;j++){
          const a=[0,2.401,-2.401,1.067,-1.067][j],d=add(add([0,0,0],face,Math.cos(a)),side,Math.sin(a));
          blade(o,n,d,r,j>=3?.069:-.026,r*(j>=3?.531:.287),j>=3?.037:-.019,
            j>=3?'#c45a89':'#ab587e',j>=3?'#ffcfda':'#db86ab',9,.21,j>=3?.453:.691,.096);
        }
        blade(o,n,add([0,0,0],face,-1),r*.597,.15,r*.292,.018,'#9c375d','#ffbb8b',8,.528,.579);
        crown(q,.038,.05,gold,n,9);
        for(const sign of [-1,1])for(const f of [.21,.32,.43]){
          const d=add(add([0,0,0],face,Math.cos(1.067)),side,sign*Math.sin(1.067));
          const spot=add(add(o,d,r*f),n,.069*f+.037*Math.sin(Math.PI*f));
          pearl(spot,.012,.011,'#a24469',n,5);
        }
        if(!i)seal();
      }
      return;
    }

    // 云朵花是一簇短小的絮状花。连续的起伏轮廓托着卷边的细花，
    // 朝向各异的短绒只挑在边缘，低机位能看到下方五枚托萼。
    function cloudHead(o,q,n,s,phase) {
      const right=cross(up,n),rise=cross(n,right),steps=s===1?42:30;
      const dirs=Array.from({length:steps},(_,i)=>{
        const t=TAU*i/steps,c=Math.cos(t),u=Math.sin(t);
        const groove=(.5+.5*Math.cos(6*t+.747*Math.sin(t*3+.51)+1.227+phase))**2.71;
        const edge=1-.187*groove+.061*Math.cos(3*t+1.328)+.036*Math.sin(10*t+.123);
        const p=add(add([0,0,0],right,(c*.36-.027*u)*edge),rise,(u>.0?u*.277:u*.194)*edge);
        const height=.017*u+.016*Math.sin(t*3+phase)-.067*groove;
        return {p,d:add(add([0,0,0],right,c),rise,u),groove,height};
      });
      const profile=[[0,0,'#708599'],[.034,.456,'#9ab2c3'],[.076,.803,'#b6c6d4'],
        [.137,.983,'#d6dfda'],[.192,1,'#e2e8e4'],[.244,.843,'#f3eee4'],
        [.277,.658,'#f8f3e8'],[.277,.318,'#fff4e2'],[.251,0,'#edd9ca']];
      const rings=profile.map(([h,r])=>{
        const center=add(o,n,h*s);
        return r?dirs.map(d=>add(add(center,d.p,r*s),n,d.height*s*(r===1?.369:r))):Array(steps).fill(center);
      });
      let last;
      for(let j=0;j<rings.length;j++){
        const row=rings[j],col=profile[j][2];
        const ring=profile[j][1]?row.map((p,i)=>{
          const span=normal(row[(i+steps-1)%steps],row[(i+1)%steps]);
          const tangent=normal(rings[j-1][i],rings[j+1][i]);
          const normal0=cross(span,tangent),ink=paint(col,'#bac8d8',dirs[i].groove*.46);
          return v(p,normal0,ink);
        }):Array(steps).fill(v(row[0],j?n:[-n[0],-n[1],-n[2]],col));
        if(last)for(let i=0;i<steps;i++){
          const l=(i+1)%steps;
          join(last[i],last[l],ring[l],ring[i]);
        }
        last=ring;
      }
      petals(o,n,5,.249*s,.091*s,.071*s,-.027*s,leaf,lit,.393,.731,5);
      for(let i=1;i<steps;i+=7){
        const a=dirs[i].d,p=add(rings[4][i],a,-.045*s);
        blade(p,n,a,.081*s,.013*s,.027*s,.008*s,'#d5dee3','#eeeede',4,.164,.424);
      }
      for(const f of [.036,.331,.688]){
        const i=Math.round(steps*f),face=unit(...add(n,dirs[i].d,.36));
        petals(rings[6][i],face,4,.064*s,.021*s,.032*s,.011*s,'#e1e1d8','#fff8e4',i,.382,5);
      }
      petals(add(o,n,.243*s),n,6,.107*s,.049*s,.054*s,.022*s,'#edd4b4','#fff7e3',.931,.45,5);
      crown(q,.029*s,.045*s,'#ecc889',n,5);
    }

    // 花茎由同一株丛生，副茎不与主花争光。成熟才长出最后一朵或垂下的种荚。
    const heads=[tip,P(-.477,.041,tuft?1.788:2.418),P(bell?.586:.54,.272,tuft?1.275:bell?1.46:1.739)];
    for(const [i,q] of heads.slice(0,adult?3:plant.puff?1:2).entries()){
      const scale=[1,.842,.786][i],s=i===1?-1:1;
      const n=stigmaAxis(plant,i);
      const reach=bell?(snow?.25:.223):plant.puff?.302:star?.202:.112;
      const o=add(q,n,-reach*scale);
      const end=bell?add(o,[-s*.125,-.071,.139]):o;
      const curve=bow(root,add(mix3(root,end,.534),[.092*s,-.059,.029]),end,8);
      rod(curve,.032,.019);
      if(tuft)pearl(o,.037,.039,stem,n,5);
      blade(curve[4],up,i===1?-2.23:.881,.209,.204,tuft?.081:.058,.061,leaf,lit,7);
      if(star||tuft)for(let j=1;j<4;j++){
        const angle=j*2.39+i+(star&&j===3?.911:0);
        blade(curve[j+1],up,angle,.266,.19,.056,.086,leaf,lit,6);
      }
      if(!i&&!bell)take(o);
      if(bell){
        const hook=bow(end,add(end,[.064*s,.042,.056]),o,6);
        rod(hook,.02,.015);
        if(!i)take(o);
        pearl(o,.047,.083,lit,n,7);
        const base=add(o,n,.039),a=add(q,n,-.043);
        if(snow){
          petals(base,n,3,.111*scale,.23*scale,.082*scale,-.047,'#bdd7bc','#fff7ea',.297,.58,8);
          petals(base,n,3,.063*scale,.167*scale,.041*scale,-.014,'#e1e6c9','#96b684',1.316,.47,5);
        }else{
          // 风铃草保持通连的钟身，末端分五裂，淡色在卷边处透出来。
          shell(base,n,[[0,.034,'#584978'],[.052*scale,.086*scale,'#605490'],[.122*scale,.117*scale,'#756ab0'],
            [.182*scale,.136*scale,'#9f9fdd']],15,.038);
          for(let j=0;j<5;j++)blade(add(base,n,.048*scale),n,j*TAU/5+.122,.191*scale,.174*scale,.091*scale,.051,
            '#68569c','#b4ade5',7,.082,.718);
        }
        rod([o,a],.014,.011,'#e9d2a0',4);
        crown(q,.026,.048,gold,n,7);
        if(!i)seal();
        if(!snow&&i<2){
          const side=add(curve[6],[-s*.164,-.017,-.013]);
          rod(bow(curve[6],add(side,[.017,.076,.129]),side,4),.015,.012);
          pearl(side,.063,.11,i===1&&adult?'#aa8550':'#9082bd',unit(-s*.47,.054,-1));
        }
      }else if(plant.puff){
        cloudHead(o,q,n,scale,i*.638);
      }else if(tuft){
        petals(o,n,9,.322*scale,.081*scale,.067*scale,.057,'#899f87','#eee7d2',i*1.323,.812);
        petals(o,n,6,.191*scale,.056*scale,.049*scale,.052,'#bdc3ac','#fcf3de',i*1.31+.351);
        pollen(o,q,n,.114*scale,7);
      }else{
        petals(o,n,6,.37*scale,.114*scale,.113*scale,.123,'#c77c40','#ffe798',.097,.88,9);
        const center=add(q,n,-.036);
        rod([o,center],.041,.022,'#d18c49');
        petals(center,n,5,.132,.027,.043,.013,'#e09544','#fff5bf',.261,.933,5);
        crown(q,.033,.035,'#ffdc8a',n,7);
        for(let j=0;j<6;j++){
          const stamen=add(add(o,n,.191*scale),turn(n,j*TAU/6),.142*scale);
          rod([o,stamen],.007,.005,'#ecd596',4);
          pearl(stamen,.018,.032,'#b66334',turn(n,j*TAU/6+Math.PI/2),5);
        }
      }
      if(!i&&!bell)seal();
    }
  }

  // 花房的通道用手铺的扇形釉砖。缝合在同一圈圆弧上，圆心是散开的六片叶。
  function gardenTiles(m,Q,door,z){
    // 采光井的内环是一朵水纹蔷薇。里外挨着细灰缝，两道铜线在入口处断开。
    // 每层扇形的边界分成四十段，弦始终相同，才不会在拐角夹出细长的缝。
    const p=(i,r,h=0)=>Q(door+i*TAU/40,r,z+h);
    const ring=(i,j,a,b,h,col,mat)=>m.quad(p(i,a,h),p(j,a,h),p(j,b,h),p(i,b,h),col,mat);
    const earth='#857e71',deep='#49645d',jade='#71938b',clay=['#c0bba8','#c3b7a4','#afb6a7','#c7c0ad','#bbb79f'];
    const strip=['#6a8481','#607b79','#7c8f81','#698883'],warm='#bc995d',sun='#e2c895';
    const petal=(x,y,h)=>Q(door+Math.atan2(y,x),Math.hypot(x,y),z+h);
    for(let k=0;k<40;k++){
      const side=k%8,wear=H(k,497);
      m.tri(p(0,0,.013),p(k,.793,.013),p(k+1,.793,.013),tint(deep,.906+.111*wear),M.flat);
      ring(k,k+1,.793,.849,.017,k%8===7?strip[k%4]:warm,M.metal);
      ring(k,k+1,.849,5.415,0,earth,M.flat);
      ring(k,k+1,5.415,5.656,.009,k%5?jade:deep,M.flat);
      if(side%2===0){
        const a=k+.835;
        m.tri(p(a-.366,.68,.021),p(a,.739,.021),p(a+.366,.68,.021),side===0?warm:jade,M.flat);
      }
    }
    for(let j=0;j<5;j++){
      const a=j*TAU/5+.091,c=Math.cos(a),s=Math.sin(a);
      const leaf=(d,r,h=.022)=>petal(d*c-r*s,d*s+r*c,h);
      const heart=leaf(.132,0),bud=leaf(.67,.019),vein=leaf(.382,.025,.026);
      for(const side of [-1,1]){
        const points=[[.155,.032],[.263,.124],[.427,.167],[.528,.157],[.587,.104],[.636,.069]];
        const row=[heart,...points.map(([d,r])=>leaf(d,r*side)),bud];
        for(let i=1;i<row.length;i++)m.tri(row[i-1],row[i],vein,i===1?warm:
          tint(side<0?'#c8c09e':'#eddbb5',.956+.033*H(i,j)),M.flat);
        const v=leaf(.169,.362*side),tip=leaf(.439,.351*side);
        m.tri(leaf(.16,.146*side),v,tip,j%2?jade:'#7d9f88',M.flat);
        m.tri(leaf(.16,.146*side),leaf(.315,.206*side),tip,'#94ab93',M.flat);
      }
      m.tri(heart,leaf(.328,-.027,.03),leaf(.49,.026,.033),warm,M.flat);
      for(let i=0;i<3;i++){
        const k=j*8+i*8/3;
        m.tri(p(0,0,.024),p(k,.116,.024),p(k+8/3,.116,.024),i?warm:sun,M.metal);
      }
    }
    const bands=[[.866,1.126,2],[1.155,1.785,4],[1.803,2.557,4],[2.585,3.41,2],[3.432,4.271,2],
      [4.29,4.973,2],[4.997,5.399,1]];
    for(const [j,[r,R,n]] of bands.entries()){
      const rim=!j||j===6;
      for(let i=0;i<40;i+=n){
        const turn=i+(j%2)*n/2,chip=H(i+299,j),col=H(415+i,53*j),a=turn+.035,b=turn+n-.035;
        const hue=rim?strip[(i+j)%4]:clay[Math.floor(col*4.999)];
        const tone=tint(hue,.943+.084*chip);
        for(let k=0;k<n;k++){
          const x=turn+k,y=x+1,s=k?0:.047,e=k===n-1?.047:0;
          const A=p(x+s,r,.023),B=p(x+s,R,.023),C=p(y-e,R,.023),D=p(y-e,r,.023);
          m.quad(A,B,C,D,tone,rim?M.flat:M.plaster);
          m.quad(A,D,p(y-e,r-.013),p(x+s,r-.013),tint(tone,.84),M.flat);
          m.quad(B,C,p(y-e,R+.015),p(x+s,R+.015),tint(tone,1.075),M.flat);
          if(s)m.quad(A,B,p(x,R),p(x,r),tint(tone,.887),M.flat);
          if(e)m.quad(C,D,p(y,r),p(y,R),tint(tone,.798),M.flat);
        }
        if(rim){
          if((j===0||i%2===0)&&chip>.145){
            const center=(a+b)/2,h=(R+r)/2;
            m.quad(p(center-.264,h,.034),p(center,h+.073,.034),p(center+.264,h,.034),p(center,h-.073,.034),
              col>.418?'#cfb883':'#aec4a2',M.flat);
          }
          continue;
        }
        // 走动最密的两扇门中间踩出浅痕，盆下石面带有旧水印和砂眼。
        // 用实物尺度的短脉和崩角打断整齐扇面，避免另加地毯状浮层。
        const h=r+.19+(R-r-.36)*H(j+207,i);
        if(chip<.287){
          const cut=.171+(n-.547)*H(j+23,i);
          const pts=[[turn+cut,r],[turn+cut+.073,r+.07],[turn+cut+.125,r+.117],[turn+cut+.092,r+.195]];
          for(let k=0;k<3;k++){
            const [x,y]=pts[k],[u,v]=pts[k+1],w=.014*(3.6-k)/(y*.414);
            m.quad(p(x,y,.029),p(x+w,y,.029),p(u+w*.638,v,.029),p(u,v,.029),tint(tone,.812+.046*k),M.flat);
          }
        }
        const pepper=1+Math.floor(4*col);
        for(let u=0;u<pepper;u++){
          const rad=h+.221*(H(u+78,i)-.5),s=a+.095+(b-a-.216)*H(19+u,31*i+j);
          const w=(.021+.046*H(89*u+j,i))*(2/rad);
          m.tri(p(s-w,rad-.008,.03),p(s+w,rad,.03),p(s+w*.69,rad+.008+.01*chip,.03),tint(tone,u%3?.876:1.097),M.flat);
        }
      }
    }
  }
  // 花房上弧按样条折出较短的玻璃片，柱脚和两道门仍用同一组下料尺寸。
  function greenhouseCrown(m,skin,q,edge,rise){
    const hue=['#658e83','#79a994','#b69b64','#71978b','#73a092'];
    // 把地坪上的六瓣花刻进风帽。八组窄铜条向下变成叶脉，隔着玻璃也看得清窗框。
    for(let i=0;i<40;i+=5){
      const a=skin(i,6,-.105),b=skin(i,3,-.078);
      for(const d of [-1,1]){
        const c=skin(i+d*.79,5,-.114),p=skin(i+d*.91,4,-.122);
        rootLine(m,[a,c,p,b],.027,.024,edge,M.metal,4);
        const mid=skin(i,4.77,-.197);
        m.quad(a,c,p,mid,hue[(i/5+2)%5],M.glass);
        m.tri(mid,p,b,hue[(i/5+1)%5],M.glass);
        const n=skin(i+d*.436,4.93,-.19);
        m.tri(mid,skin(i,5.41,-.205),n,d===1?'#c99852':'#917546',M.metal);
        m.tri(mid,n,skin(i,4.37,-.196),d===1?'#8c754a':'#bc894a',M.metal);
      }
      rootLine(m,[skin(i,6,-.137),skin(i,5,-.196),skin(i,4,-.195),b],.024,.017,jade,M.metal,4);
    }
    // 只填满外缘。六组花瓣和中轴之间留出排气道，从室内也能看见风叶开合。
    for(let i=0;i<24;i++) {
      const j=40*i/24,k=40*(i+1)/24;
      m.quad(q(j,.963,14.395),q(k,.963,14.395),q(k,.806,14.313),q(j,.806,14.313),'#ac8a58',M.metal);
      m.quad(q(j,.806,14.313),q(k,.806,14.313),q(k,.68,14.322),q(j,.68,14.322),i%4<2?'#52877d':'#45756c',M.metal);
      if(i%4===0)for(const sign of [-1,1]){
        const base=q(j,.206,14.272),mid=q(j,.438,14.253),wing=q(j+sign*1.982,.513,14.246);
        m.quad(base,wing,q(j,.759,14.272),mid,sign===1?'#e5c880':'#bd9557',M.flat);
      }
    }
    const pin=q(0,0,14.29);
    lathe(m,pin[0],pin[1],[[13.99+rise,0,'#9a663b',M.metal],[14.087+rise,.157,'#ceaa66',M.metal],[14.273+rise,.298,jade,M.metal],[14.411+rise,.23]],12);
  }
  // 花架的连廊向海伸到岛边。木本花藤从墙脚攀上去，沿外圈横梁引枝，门下保留整段净空。
  function glassClimber(m,P,o){
    const frost=!!o.snow,winter=frost||o.season==='winter',rust=!frost&&o.season==='autumn';
    const greens=winter?['#4c6956','#648272','#768762','#526e62']:
      rust?['#82623d','#9f6839','#ae8441','#9a8f49','#76834c']:['#426a4b','#587d48','#769648','#5f8b56','#859e51'];
    const halo=['#5e6656','#587862','#7a9056','#6e844d'];
    const wind=m.sway;
    function leaflet(p,a,d,l,w,c,seed,small){
      // 羽状复叶。小叶柄紧贴真实折线节点，叶尖沿叶轴稍弯，正反面共用同一中脉。
      const u=Math.cos(a),v=Math.sin(a),curve=(H(seed,43)-.5)*.228,twist=H(seed,98)-.5;
      const tilt=-d/(ZK*l),arch=.194+.094*H(19,seed);
      const build=(t,side=0)=>{
        const wave=Math.sin(t*Math.PI),tip=t*t*t;
        const width=w*side*Math.pow(Math.max(0,wave),.738)*(1.161-.427*t);
        const offset=l*curve*(tip+.31*wave)+width;
        const rise=ZK*(l*(.479*wave*arch-.083*tip)-Math.abs(width)*.223+width*twist*(.713+t*.57));
        const pos=[p[0]+u*l*t-v*offset,p[1]+v*l*t+u*offset,p[2]+d*t+rise];
        const bend=tilt-.479*Math.PI*arch*Math.cos(t*Math.PI)+.249*t*t;
        const bank=.406*side-twist*(.713+t*.57);
        const normal=unit(bend*u-bank*v,bend*v+bank*u,1);
        const hue=tint(c,.756+.211*t+wave*(side===0?.162:.067*side-.043));
        return {pos,normal,hue,uv:[side,t]};
      };
      const face=(a,b,d)=>{
        m.triN(a.pos,b.pos,d.pos,a.normal,b.normal,d.normal,a.hue,b.hue,d.hue,M.leaf);
        m.gardenUV?.(0,a.uv,b.uv,d.uv);
      };
      const base=build(0),end=build(1);
      const mid=build(.336),fold=build(.693);
      for(const side of [-1,1]){
        const left=build(.162,side),wide=build(.408,side),right=build(.68,side),tip=build(.877,side);
        face(base,left,mid);face(mid,left,wide);face(mid,wide,fold);
        face(fold,wide,right);face(fold,right,tip);face(fold,tip,end);
        if(!small){
          // 檐口能从下方近看。增加反卷的侧缘，窄面与叶身共用外沿。
          const turn=build(.567,side*1.035);
          turn.pos[2]-=w*.207;
          face(wide,turn,right);
        }
      }
    }
    function plume(p,len,sd){
      // 花序上部盛开，末端还有紧闭的花苞。
      const petals=sd%6===1?['#a6627b','#eeb3ac','#ffe0b9']:
        sd%4===2?['#896994','#e8bfdf','#ffebdf']:['#75579c','#ceb9f1','#fff1fe'];
      const origin=P(0,0,0),axis=unit(p[0]-origin[0],p[1]-origin[1],0);
      const offset=p[2]>8?len*(p[2]>11?.428:.365):.139;
      const dx=(H(sd,112)-.5)*.127+axis[0]*offset,dy=(H(55,sd)-.5)*.127+axis[1]*offset;
      const core=t=>[p[0]+t*dx+.045*Math.sin(t*Math.PI),p[1]+t*dy,p[2]-t*len];
      const N=6+Math.floor(len*2.05);
      const joints=Array.from({length:N},(_,j)=>core(j/(N-1)));
      rootLine(m,joints,.019,.005,'#7c8543',M.leaf,3);
      for(let j=0;j<N;j++){
        const t=j/(N-1),a=sd*1.79+j*2.4,u=Math.cos(a),v=Math.sin(a),p=joints[j];
        // 蝶形花从花托分出上方翻起的旗瓣、两个向内的翼瓣和下垂的龙骨瓣。
        // 轮廓和法线连续，淡色沿花缘走一圈，暖光只留给小小的花心。
        const bloom=1-t*t,twist=.182*Math.sin(sd+j*2.249);
        const k=(1.179-.542*t)*(.89+H(j,sd+3)*.246);
        const w=(.054+.072*bloom)*k,d=(.056+.126*bloom)*k;
        const pt=(x,y,z)=>[p[0]+u*d*x-v*w*y,p[1]+v*d*x+u*w*y,
          p[2]-(z+.083*twist*y+.057*x*(1-bloom))*k];
        const norm=(x,y,z)=>unit(x*u-y*v,x*v+y*u,z);
        const [shadow,light,edge]=petals,smoke=tint(light,.857);
        const peak=pt(1.027,0,.128-.084*bloom),mouth=pt(.788,0,.194),lip=pt(1.256,0,.304);
        const cusp=pt(.796,0,.456),bowl=pt(.307,0,.323),chin=pt(1.092,0,.417);
        const n=norm(.781,0,.74),nt=norm(.925,0,.183),nn=norm(-1,0,.314),nb=norm(-.463,0,-.775);
        const low=norm(.307,0,-.847),base=norm(.592,0,.578);
        if(bloom<.326){
          // 尚未舒开的花苞收在花萼内，尖端圆润，远景只占几像素。
          const tip=pt(.827,0,.424),ring=[];
          for(let l=0;l<7;l++){
            const turn=l*Math.PI/3,X=Math.cos(turn),Y=Math.sin(turn);
            const q=pt(.522+.563*X,Y*.857,.252-.044*X);
            const normal=norm(X,Y,.182),col=(l===1||l===5)?edge:l===3?smoke:light;
            if(l){
              const [r,n0,c0]=ring[l-1];
              m.triN(p,r,q,nn,n0,normal,shadow,c0,col,M.flat);
              m.triN(q,r,tip,normal,n0,low,col,c0,smoke,M.flat);
            }
            ring.push([q,normal,col]);
          }
          continue;
        }
        for(const sign of [-1,1]){
          const a=pt(.276,.764*sign,.071),b=pt(.536,1.114*sign,.067),c=pt(.892,1.153*sign,.073);
          const arch=pt(1.106,.915*sign,.055),rim=pt(1.144,.541*sign,.041-.037*bloom);
          const z=norm(-.38,.52*sign,.79),y=norm(-.057,.734*sign,.718),r=norm(.321,.79*sign,.621);
          const curl=norm(.735,.495*sign,.616),tip=norm(.784,.314*sign,.74);
          const fold=pt(.932,.31*sign,.153),petal=norm(.723,.28*sign,.6);
          m.triN(p,a,mouth,nn,z,base,shadow,light,smoke,M.flat);
          m.triN(a,b,mouth,z,y,base,light,edge,smoke,M.flat);
          m.triN(b,c,mouth,y,r,base,edge,edge,smoke,M.flat);
          m.triN(c,arch,mouth,r,curl,base,edge,light,smoke,M.flat);
          m.triN(arch,rim,mouth,curl,tip,base,light,edge,smoke,M.flat);
          m.triN(rim,peak,fold,tip,n,petal,edge,edge,light,M.flat);
          m.triN(rim,fold,mouth,tip,petal,base,edge,light,smoke,M.flat);
          m.triN(fold,peak,mouth,petal,n,base,light,edge,bloom>.54?'#ffdda3':light,M.flat);
          const e=pt(.366,.594*sign,.246),wing=pt(.751,.819*sign,.234);
          const g=pt(1.127,.658*sign,.278),f=pt(.885,.612*sign,.377);
          const eN=norm(-.416,.89*sign,.135),wN=norm(.21,sign,.406);
          const gN=norm(.83,.72*sign,.246),fN=norm(.549,.737*sign,-.46);
          m.triN(p,e,mouth,nn,eN,base,shadow,smoke,light,M.flat);
          m.triN(mouth,e,wing,base,eN,wN,light,smoke,light,M.flat);
          m.triN(mouth,wing,g,base,wN,gN,edge,light,edge,M.flat);
          m.triN(mouth,g,lip,base,gN,nt,light,edge,light,M.flat);
          m.triN(e,wing,f,eN,wN,fN,smoke,light,smoke,M.flat);
          m.triN(wing,g,f,wN,gN,fN,light,edge,smoke,M.flat);
          m.triN(g,lip,chin,gN,nt,low,edge,light,light,M.flat);
          m.triN(f,g,chin,fN,gN,low,smoke,edge,light,M.flat);
          m.triN(cusp,chin,f,nb,low,fN,shadow,light,smoke,M.flat);
          m.triN(bowl,cusp,f,nb,nb,fN,shadow,shadow,smoke,M.flat);
          m.triN(bowl,f,e,nb,fN,eN,shadow,smoke,smoke,M.flat);
          m.triN(p,bowl,e,nn,nb,eN,shadow,shadow,smoke,M.flat);
        }
      }
    }
    function frond(p,a,seed,l,up,bush=false){
      const sin=Math.sin(a),cos=Math.cos(a),tilt=.254*(H(seed,8)-.37);
      const point=t=>[p[0]+l*(cos*t-tilt*sin*t*t),p[1]+l*(sin*t+tilt*cos*t*t),
        p[2]+l*(Math.sin(t*Math.PI)*.26+up*t)];
      const old=m.sway;
      m.sway=bush?.1875:.125;
      const pairs=bush?3:l>.804?3:2;
      const nodes=[p];
      for(let i=0;i<pairs;i++)nodes.push(point((i+.827)/(.961+pairs)));
      nodes.push(point(1));
      rootLine(m,nodes,bush?.014:.013,.0067,'#728454',M.leaf,3);
      for(let i=1;i<nodes.length;i++){
        const t=i/(pairs+1),last=i===pairs+1;
        const joint=nodes[i];
        for(const sign of last?[0]:[-1,1]){
          const key=seed+sign*94+i*36,variation=H(key,17);
          const k=l*(.376+.126*variation)*(last?.792:1-.224*t);
          const c=greens[Math.floor(H(key+8,seed+23)*greens.length)];
          const dir=a+sign*(1.216-.421*t+.203*(variation-.55))+tilt*t;
          const rise=k*(up-.479+.493*H(key+17,52));
          leaflet(joint,dir,rise,k,k*(bush?.258:.271+.047*variation),c,key,bush);
        }
      }
      if(frost&&seed%2===0)leaflet(nodes[2],a+1.041,.014,l*.277,l*.127,'#cfdfd5',seed,true);
      m.sway=old;
    }
    // 夏末的花序留下绒果，秋天成熟，入冬后仅留少量干荚和卷须。
    function seedPod(p,seed,hand){
      const tilt=.754*H(seed,76)-.20,a=seed*1.79+hand*.237,u=Math.cos(a),v=Math.sin(a);
      const tone=winter?'#806449':H(seed,18)>.62?'#ae8157':'#887947';
      const w=.041+.021*H(seed,101),L=.831+.572*H(28,seed);
      const axis=t=>[p[0]+.084*u*t+.118*v*t*t,
        p[1]+.062*v*t+.199*u*t*tilt,p[2]-t*L];
      const old=m.sway;m.sway=.125;
      let last;
      for(const t of [0,.111,.21,.32,.45,.577,.7,.839,.939,1]){
        const r=w*(.037+Math.sin(t*Math.PI)**.57*(1+.166*Math.cos(t*7*Math.PI)));
        const pt=axis(t),row=[];
        for(let i=0;i<5;i++){
          const a=i*TAU/5+.994*t*hand,c=Math.cos(a),s=Math.sin(a);
          const x=pt[0]+r*(c*u-s*v*.517),y=pt[1]+r*(c*v+s*u*.517);
          row.push({p:[x,y,pt[2]],n:unit(c*u-s*v*1.218,c*v+s*u*1.218,.45-t),
            c:tint(tone,(i===0?1.285:.971)*(.741+.31*t))});
        }
        if(last)for(let i=0;i<5;i++){
          const j=(i+1)%5,a=last[i],b=last[j],c=row[j],d=row[i];
          m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,M.flat);
          m.triN(a.p,c.p,d.p,a.n,c.n,d.n,a.c,c.c,d.c,M.flat);
        }
        last=row;
      }
      m.sway=old;
    }
    function spray(home,col,handed,sd){
      // 干和支架相接，最低两米内让枝条一直紧贴立柱。
      const post=[[.0,5.639,GT-.199],[-.04,5.641,1.284],[.152,5.507,2.828],[.106,5.544,3.653],
        [-.179,5.538,4.777],[-.085,5.495,5.386],[.218,5.521,6.49],[.055,5.466,7.521],[0,5.463,7.945]];
      const base=post.map(([i,r,h])=>P(home+i,r,h));
      rootLine(m,base,.129,.071,col,M.bark,6);
      rootLine(m,post.map(([i,r,h],k)=>P(home+i+.061*Math.sin(k*2.419),r+.084,h)),.057,.021,tint(col,1.22),M.bark,4);
      for(const [n,j,d,ratio] of [[9,home,handed,1],[5,home,-handed,.84]]){
        const take=(k)=>{
          const t=k/n;
          // 花藤从活动气窗下经过。把枝条沿窗台外侧引低，给轴和伸缩杆留净空。
          const lng=j+d*t*(n===9?6.186:3.121);
          const clear=Math.min(1,Math.max(0,(lng-7.29)/1.976))*Number(home===6);
          return k===0?base[8]:P(lng,5.624+.154*clear+.049*Math.sin(k*1.316),
            7.883+.462*Math.sin(k*.986)-.509*t*t-1.08*clear);
        };
        const pts=Array.from({length:n+1},(_,k)=>take(k));
        m.sway=.0625;
        rootLine(m,pts,.065,.016,col,M.bark,5);
        for(let k=0;k<n;k++){
          const a=pts[k],b=pts[k+1],seed=sd+k+(d>0?29:3),t=Math.atan2(b[1]-a[1],b[0]-a[0]);
          const sz=ratio*(.612+.371*H(sd,k+8));
          const twig=mix3(a,b,.388);
          if(!winter)frond(a,t-d*.779,seed,sz,.664);
          if(!winter)frond(twig,t+d*.046,seed+17,sz*.913,-.609);
          if((rust&&k%3===1||winter&&k===3)){
            seedPod(twig,seed,d);
            if(!winter&&k%2)seedPod(twig,seed+2,-d);
          }
          if(!rust&&!winter&&H(k,sd+d)>.137){
            m.sway=.125;
            plume(twig,(1.26+H(k+101,sd)*1.226)*ratio,seed);
            if(k%4===0)plume(mix3(a,b,.86),1.347*ratio,seed+5);
            m.sway=.0625;
          }
          m.sway=wind;
        }
      }
      m.sway=.0625;
      // 另一根在顶部拱架转弯，半扇挡阴，不给整个穹顶蒙实。
      const upper=[[.0,5.542,7.945],[.62,5.411,8.533],[1.14,5.336,9.33],[1.461,5.107,10.38],
        [2.19,5.063,10.935],[2.954,4.536,11.671],[3.843,4.11,12.165]];
      const high=upper.map(([di,r,z])=>P(home+handed*di,r,z));
      rootLine(m,high,.071,.017,col,M.bark,5);
      if(!winter)for(let k=0;k<6;k++){
        const a=high[k],b=high[k+1],s=sd+k+87,t=Math.atan2(b[1]-a[1],b[0]-a[0]);
        const side=mix3(a,b,.405);
        frond(side,t-handed*1.17,s,.618+.277*H(k,sd),.39);
        frond(b,t+.482*handed,s+14,.72,1.132);
        if(!rust&&k>1&&k!==4)plume(side,1.12+H(k,21),s);
      }
      for(let i=0;i<6;i++){
        const p=base[2+i],a=Math.atan2(p[1]-base[0][1]+.431,p[0]-base[0][0]+.127);
        if(!winter)frond(p,a+(i%2?1.39:-1.376),sd+i,.577+.215*H(i,44),.913);
      }
      m.sway=wind;
    }
    spray(6,'#694933',1,315);spray(30,'#654937',-1,702);
    // 石座外缘只长低矮的蕨草，并在向海的一面让出石阶。
    for(const [sector,span] of [[4.55,6.39],[20.91,2.18],[28.89,3.35]]){
      for(let i=0;i<Math.round(span*1.592);i++){
        const a=sector+span*i/Math.round(span*1.592),seed=129+Math.floor(a*31);
        const p=P(a,5.781+.15*H(i,seed),GT-.032),ang=Math.atan2(p[1]-P(a,0,0)[1],p[0]-P(a,0,0)[0]);
        const r=.236+.187*H(seed,15);
        mound(m,p[0],p[1],p[2]-.153,r,r*.968,r*1.564,frost?'#cde0df':halo[i%4],frost?M.snow:M.moss,seed,7);
        for(let j=0;j<2;j++)frond(p,ang+(j-.5)*1.954,seed+j,r*(1.468+.746*H(seed,j)),1.414+H(seed,j)*.938,true);
        if(!winter&&i%3!==2){
          for(let j=0;j<3;j++){
            const q=P(a+H(seed+4,j)*.438,5.773+H(seed+6,j)*.327,GT+.017);
            blossom(m,q[0],q[1],q[2],.487+H(j,seed)*.845,.091+.049*H(j,seed+1),i%3===0?'#ffedcc':'#f9c596',seed+j);
          }
        }
      }
    }
    m.sway=wind;
  }
  // 花房入口和庭院共享落脚点，保持与浅滩路线分离。
  const FLOWER_COURT=Object.freeze({deg:123.5,rc:24.55,r:5.5,floor:.25});
  function glassSpan(){
    const {deg,rc,r}=FLOWER_COURT,[u,v]=radial(24,24,deg*D,rc,0),z=.2,n=40;
    const door=Math.atan2(40.4-v,24-u),heading=i=>door+TAU*i/n;
    const Q=(t,d,h)=>radial(u,v,t,d,h);
    // 低窗、气窗和手轮各自有固定的铰点。只在横楣以上起陡坡，
    // 檐脚向外翻，尖顶排气口、雨帽和连杆共用同一标高。
    const rise=8.52,cap=(i,d,z)=>P(i,d,z+rise);
    const shell=[[.21,r],[3.63,r],[7.85,5.36],[10.64,4.81],[13.726,3.147],[17.954,1.997],[14.52+rise,.917]];
    const P=(i,r,h)=>Q(heading(i),r,h);
    const profile=j=>{
      const i=Math.floor(j),q=j-i;
      if(!q)return shell[i];
      const a=shell[i-1],b=shell[i],c=shell[i+1],d=shell[i+2]||c;
      return b.map((v,k)=>v+.5*q*((c[k]-a[k])+q*(2*a[k]-5*v+4*c[k]-d[k]+q*(d[k]-a[k]+3*(v-c[k])))));
    };
    const skin=(i,j,offset=0)=>{const [h,r]=profile(j);return P(i,r+offset,h);};
    return {u,v,r,z,n,door,heading,Q,P,skin,cap,rise};
  }
  // 六扇风叶围住排气孔，瓣形来自温室地坪。风帽由两部分组成，固定的轴、
  // 雨盖和铰座随屋顶烘进场景，转叶与推套只随调温手轮更新。
  function ventHousing(m,{u,v,door,cap:P,rise}){
    const tower=(rows,n)=>lathe(m,u,v,rows.map(([z,...p])=>[z+rise,...p]),n,door);
    const old=m.pick;
    m.pk(165);
    tower([[14.375,.956,jade,M.metal],[14.51,1.11,'#b17a44',M.metal],
      [14.62,1.086,'#805630',M.metal],[14.697,.977,'#475a52',M.metal],
      [14.826,.979,'#343f3c',M.metal],[14.823,.725,'#283e39',M.metal],
      [14.911,.682,'#364744',M.metal],[14.317,.68]],18);
    tower([[14.37,.138,'#784a33',M.metal],
      [17.489,.127,'#536453',M.metal],[17.612,.204,'#a47243',M.metal],
      [17.72,.243,'#665138',M.metal],[17.806,.33,'#c79756',M.metal],
      [17.869,.583,'#815135',M.metal],[17.965,.62,'#dca657',M.metal],
      [18.059,.576,'#44655d',M.metal],[18.428,.292,'#71927c',M.metal],
      [18.776,.114,'#835138',M.metal],[18.883,.092,'#d89953',M.metal],
      [19.054,.147,'#eec37a',M.metal],[19.444,0]],18);
    for(let i=0;i<6;i++){
      const a=40*i/6;
      const h=P(a,1.016,14.826),t=door+a*TAU/40;
      const side=s=>[h[0]-s*Math.sin(t),h[1]+s*Math.cos(t),h[2]];
      m.stem(side(-.325),side(.325),.064,.064,'#8f623d',M.metal,6);
      for(const s of [-1,1]){
        m.stem(side(.208*s),side(.296*s),.079,.081,'#d6a35d',M.metal,7);
        m.stem(side(.239*s),P(a+s*1.527,.961,14.547),.062,.078,'#6e634e',M.metal,5);
      }
      // 内圈的格栅保持在开合轨迹以下。
      m.stem(P(a,.14,14.941),P(a,.743,14.924),.019,.033,'#8b704c',M.metal,5);
      m.stem(P(a,.111,18.726),P(a,.582,18.02),.021,.033,'#b28049',M.metal,4);
    }
    m.pk(old);
  }
  function ventMotion(frame,setting,i){
    const a=frame.door+TAU*i/6,c=Math.cos(a),s=Math.sin(a);
    const theta=.707*(1-setting),ct=Math.cos(theta),st=Math.sin(theta);
    const hub=frame.cap(40*i/6,1.016,14.826);
    // 从铰轴坐标系回到世界坐标。厚度、法线和推杆接头都跟同一块金属叶片一起转。
    const rotate=(r,w,h)=>{
      const d=ct*r+st*h;
      return [c*d-s*w,s*d+c*w,ct*h-st*r];
    };
    const point=(r,w,h)=>{
      const p=rotate(r,w,h);
      return [hub[0]+p[0],hub[1]+p[1],hub[2]+p[2]*ZK];
    };
    return {point,rotate};
  }
  function ventBlades(m,frame,setting){
    const {u,v,P}=frame;
    const sleeve=15.321+.496*(1-setting)+frame.rise;
    lathe(m,u,v,[[sleeve-.21,.176,'#925a37',M.metal],[sleeve-.12,.231,'#c18751',M.metal],
      [sleeve+.143,.236,'#e2ac67',M.metal],[sleeve+.201,.176,'#764b32',M.metal],
      [sleeve+.249,.135]],12,frame.door);
    // 与基座铰轴的径向距离、横向半宽、高度、内弯角。闭合时留六条排水缝。
    const courses=[[-.012,.337,.004,-.099],[.026,.489,.189,.041],
      [-.017,.48,.397,.456],[-.181,.384,.602,.779],[-.417,.267,.755,1.027],
      [-.628,.164,.841,1.052],[-.762,.051,.896,1.04]];
    for(let i=0;i<6;i++){
      const {point,rotate}=ventMotion(frame,setting,i);
      const panel=i%2?'#528275':'#59897b';
      const spine=[],left=[],right=[];
      let prev;
      const face=(a,b,c)=>m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.col,b.col,c.col,M.metal);
      for(let j=0;j<courses.length;j++){
        const [r,w,h,a]=courses[j];
        const row=[-1,-.47,0,.47,1].map(t=>{
          const edge=Math.abs(t),fold=.238*w*t*t;
          const p=point(r-fold,w*t,h-.046*edge*w);
          const n=unit(...rotate(Math.cos(a),.519*t,Math.sin(a)));
          const col=tint(panel,(j===0?.627:j===1?.783:j===6?1.23:1)*(edge===1?.77:!edge?1.113:1));
          return {p,n,col};
        });
        if(prev)for(let k=1;k<row.length;k++){
          face(prev[k-1],prev[k],row[k]);face(prev[k-1],row[k],row[k-1]);
        }
        spine.push(row[2].p);left.push(row[0].p);right.push(row[4].p);
        prev=row;
      }
      rootLine(m,spine,.027,.014,'#dbab61',M.metal,4);
      for(const edge of [left,right])rootLine(m,edge,.021,.013,'#a87042',M.metal,4);
      m.stem(left.at(-1),right.at(-1),.014,.013,'#dfb761',M.metal,4);
      const foot=P(40*i/6,.214,sleeve),tip=spine[2];
      m.stem(foot,tip,.026,.027,'#b47f44',M.metal,5);
      m.stem(foot,mix3(foot,tip,.476-.06*(1-setting)),.051,.047,'#547169',M.metal,6);
    }
  }
  // 花房的合页装在上横楣，不绕房间原点旋转。水平一格与垂直一格
  // 长度不同，先换成等比空间做刚体旋转，连杆才不会伸穿玻璃。
  function glassTransom(m,setting,frame=glassSpan()){
    const {skin,P,heading}=frame;
    const a=heading(11),c=Math.cos(a),s=Math.sin(a);
    const k=2.83/1.155,theta=.221*(1-setting),cs=Math.cos(theta),sn=Math.sin(theta);
    const pivot=skin(10,3);
    const pane=(i,j)=>{
      const p=skin(i,j),d=(p[0]-pivot[0])*c+(p[1]-pivot[1])*s,h=(p[2]-pivot[2])/k;
      const shift=d*(cs-1)-h*sn;
      return [p[0]+shift*c,p[1]+shift*s,pivot[2]+k*(h*cs+d*sn)];
    };
    const old=m.pick;
    m.pk(165);
    ventBlades(m,frame,setting);
    const row=[10,11,12].map(i=>[2,2.5,3].map(j=>pane(i,j)));
    for(let i=0;i<2;i++){
      for(let j=0;j<2;j++){
        m.quad(row[i][j],row[i+1][j],row[i+1][j+1],row[i][j+1],'#b3d9d6',M.glass);
      }
      m.stem(row[i][0],row[i+1][0],.045,.045,'#915b42',M.metal,5);
      m.stem(row[i][1],row[i+1][1],.018,.018,'#74624b',M.metal,4);
    }
    // 窗扇上的窄叶彩玻并非贴在天空上。两翼用同一扇上的纵横坐标采样，
    // 双面压条固定在十字窗棂，翻起来时仍贴着窗面。
    const mid=row[1][1];
    for(const d of [-1,1]){
      const outer=row[1+d],edge=mix3(mid,outer[1],.652);
      for(const sign of [-1,1]){
        const v=mix3(mid,row[1][1+sign],.596),mullion=mix3(v,edge,.572);
        const leaf=mix3(mullion,outer[1+sign],.124);
        m.quad(mid,edge,leaf,v,sign>0?'#67977d':'#cda65c',M.glass);
        rootLine(m,[v,leaf,edge],.014,.017,'#976947',M.metal,5);
        m.stem(mid,leaf,.011,.009,'#dbba76',M.metal,4);
      }
    }
    rootLine(m,row[1],.034,.029,'#84503a',M.metal,5);
    for(const dir of [-1,1]){
      const side=row[1+dir];
      rootLine(m,side,.043,.039,'#936744',M.metal,5);
      // 上窗横楣上的铰链、会伸缩的黄铜顶杆、长孔套筒。
      const foot=P(11+dir,5.246,7.473),tip=side[1];
      const stop=mix3(foot,tip,.527-.129*(1-setting));
      m.stem(foot,tip,.024,.024,'#bc8663',M.metal,5);
      m.stem(foot,stop,.048,.046,'#695546',M.metal,5);
    }
    m.pk(old);
  }
  function glassFeed(m,frame){
    const old=m.pick;
    const {P,skin}=frame;
    m.pk(165);
    for(const d of [-1,1]){
      const post=11+d;
      m.stem(skin(post,3),skin(post-d*.44,3),.082,.082,'#a76e48',M.metal,7);
      m.stem(P(post,5.246,7.473),P(post,5.432,7.473),.056,.068,'#695449',M.metal,6);
    }
    // 连通侧窗顶杆的细管紧靠窗头，最下端高于成年角色的头顶。
    const curve=[[7,5.088,7.49],[7.031,5.197,7.534],[8,5.242,7.59],[9,5.242,7.555],
      [10,5.246,7.473],[11,5.25,7.473],[12,5.246,7.473]];
    for(let i=1;i<curve.length;i++){
      const a=P(...curve[i-1]),b=P(...curve[i]);
      m.stem(a,b,.037,.037,'#885440',M.metal,6);
      if(i>1)m.stem(mix3(a,b,.906),b,.054,.054,'#bd875f',M.metal,6);
    }
    // 窗边的传动管沿着一根穹顶竖肋通至屋脊，首尾分别伸进活塞总管和风帽。
    const stem=[P(10,5.246,7.473),skin(10,2,-.113),skin(10,2.5,-.108),skin(10,3,-.122),
      skin(10,3.5,-.108),skin(10,4,-.112),skin(10,4.5,-.144),skin(10,5,-.163),
      skin(10,5.5,-.269),frame.cap(10,.797,14.411)];
    rootLine(m,stem,.044,.031,'#ae6948',M.metal,6);
    for(const j of [1,3,5,7]){
      const a=mix3(stem[j],stem[j-1],.067),b=mix3(stem[j],stem[j+1],.081);
      m.stem(a,b,.064,.069,'#bd9052',M.metal,6);
      m.stem(stem[j],skin(10,j===1?2:j===3?3:j===5?4:5),.046,.048,'#547367',M.metal,6);
    }
    m.pk(old);
  }
  // 站在门槛里首先看见拱底。两面都收边，中央的铜扣把连接石楣的缝盖住。
  function greenhouseArch(m,p,z,r){
    const n=17;
    voussoirs(m,p,z,r,2.297,.193,.529,'#c5b18c',n);
    const at=(t,w,f)=>p(-Math.cos(t*Math.PI)*(r+w),z+Math.sin(t*Math.PI)*(2.297+w*ZK*.79),f);
    for(const f of [-.505,.066]){
      const arc=Array.from({length:2*n+1},(_,i)=>at(i/(2*n),-.007,f));
      rootLine(m,arc,.033,.033,'#99623e',M.metal,5);
      const lip=Array.from({length:n+1},(_,i)=>at(i/n,-.004,f+(f>0?-.047:.047)));
      rootLine(m,lip,.024,.024,'#c99559',M.metal,4);
    }
    for(let i=1;i<n;i++){
      const a=i/n;
      const sign=i%2?1:-1;
      m.stem(at(a,-.005,-.498),at(a,-.005,.053),.013,.013,'#85654d',M.metal,4);
      if(i%3!==0)continue;
      // 小块琥珀色花钉沿着内檐采光，不挡住玻璃外的景色。
      const mid=at(a+.021*sign,-.039,-.215);
      for(const d of [-1,1]){
        const edge=at(a+.044*sign,-.019,-.215);
        const flank=at(a+.022*sign,-.021,-.215+.102*d);
        m.tri(at(a,-.011,-.215),flank,mid,d>0?'#be945f':'#a87949',M.metal);
        m.tri(edge,flank,mid,d>0?'#e5c987':'#d6a76a',M.metal);
      }
    }
    const apex=z+2.31;
    for(const f of [-.544,.161]){
      const out=f<0?-1:1;
      for(const d of [-1,1]){
        m.quad(p(0,apex-.118,f),p(.125*d,apex+.189,f),p(0,apex+.512,f),
          p(0,apex+.166,f+.043*out),d>0?'#52796a':'#48695e',M.metal);
        m.tri(p(0,apex+.351,f+.066*out),p(d*.062,apex+.103,f+.062*out),
          p(0,apex+.047,f+.078*out),d<0?'#c59554':'#e2b76c',M.metal);
      }
    }
  }
  // 花廊在矮石墙上生长。外层石肋在拱顶收尖，内层窄铜条托住各自的花瓣玻璃。
  // p 的第一维沿弧长，第二维是世界标高，第三维沿墙面法向，敞开的两个门不填玻璃。
  function lancet(m,p,span,spring,rise,thick,depth,seed,portal=false){
    const angle=1.034,n=portal?9:6;
    const K=Math.cos(angle),F=Math.sin(angle);
    const at=(d,i,k,h)=>{
      const a=angle*i/n;
      return p(d*(span+thick*k)*(Math.cos(a)-K)/(1-K),
        spring+(rise+thick*ZK*1.116*k)*Math.sin(a)/F,h);
    };
    for(const d of [-1,1]){
      for(let i=0;i<n;i++){
        const col=H(seed+d*29,i),end=i===n-1;
        const stone=tint(end?'#e3d5ae':'#c9cabd',.903+col*.13);
        const front=depth*(end?1.142:.968+col*.041);
        for(const h of [front,-depth]){
          // 内外各露一截楔石，比压线略低，雨滴落在石口。
          const h1=h>0?h-.021:h+.021;
          m.quad(at(d,i,0,h1),at(d,i+1,0,h1),at(d,i+1,1,h),at(d,i,1,h),stone,M.stone);
          m.quad(at(d,i,.001,h1),at(d,i+1,.001,h1),at(d,i+1,.201,h),at(d,i,.201,h),
            h>0?'#dad7c4':'#a0a094',M.flat);
        }
        m.quad(at(d,i,0,front-.021),at(d,i+1,0,front-.021),
          at(d,i+1,0,.021-depth),at(d,i,0,.021-depth),'#999785',M.stone);
        m.quad(at(d,i,1,-depth),at(d,i+1,1,-depth),at(d,i+1,1,front),at(d,i,1,front),'#ddd8c2',M.stone);
        if(i!==0&&front>depth)m.quad(at(d,i,0,front-.021),at(d,i,1,front),
          at(d,i,1,depth-.024),at(d,i,0,depth-.045),'#868376',M.stone);
      }
      const line=(k,h,r,c)=>rootLine(m,Array.from({length:n+1},(_,i)=>at(d,i,k,h)),r,r,c,M.metal,4);
      line(-.072,.01-depth,portal?.029:.019,'#956b49');
      if(portal)line(.844,depth,.039,'#c09b65');
    }
  }
  // 四叶铅格窗。彩玻只嵌在窗心，留下清玻看得见院子和云。
  function floreGlass(m,p,x,h,r,front,twist=0,large=false){
    const q=(a,d,z=0)=>p(x+r*Math.cos(a+twist)*d,h+ZK*r*Math.sin(a+twist)*d,front+z);
    const steel='#465958',ochre='#ba8c55',pane=['#649899','#acbd85','#768ea4','#739e8f'];
    const N=large?24:16;
    for(let k=0;k<N;k++){
      const a=k*TAU/N,b=(k+1)*TAU/N;
      m.quad(q(a,1.06),q(a,.924,.016),q(b,.924,.016),q(b,1.06),k%3===1?'#977653':steel,M.metal);
      m.tri(q(a,.924),q(b,.924),q(a,0),k%2?'#afc8be':'#e3c995',M.glass);
      if(large)m.stem(q(a,1.095),q(b,1.095),.044,.043,'#e1d9bb',M.stone,5);
    }
    for(let k=0;k<4;k++){
      const a=k*TAU/4,mid=q(a,.559,.024);
      for(const d of [-1,1]){
        const tip=q(a,.939,.031),edge=q(a+d*.447,.572,.028),foot=q(a,.098,.026);
        m.tri(tip,mid,edge,d===1?pane[k]:'#aac292',M.glass);
        m.tri(edge,mid,foot,k%2?'#bf8b63':'#80abac',M.glass);
        rootLine(m,[tip,edge,foot],r*.045,r*.03,steel,M.metal,4);
        if(large)m.stem(q(a+d*.72,.992,.019),edge,.019,.015,ochre,M.metal,4);
      }
      const center=q(0,0,.096);
      m.tri(q(a,.193,.039),q(a+TAU/4,.193,.039),center,k%2?ochre:'#e6bd6b',M.metal);
    }
  }
  function stoneRoseWalk(m,frame,o,visible){
    const {P,heading,skin}=frame;
    // 气窗向外翻，10~12 格必须净空。两棵藤树在 6、30 格让出石座。
    const bays=[[2,6],[6,10],[12,15],[19,22],[22,26],[26,30],[30,34],[34,38]];
    for(const [a,b] of bays){
      if(!visible((a+b)/2))continue;
      const mid=(a+b)/2,half=TAU*5.42*(b-a)/80;
      const pane=(x,z,d)=>P(mid+x*40/(TAU*5.42),z<3.63?5.5+d:z<7.85?
        5.5+d-.14*(z-3.63)/4.22:5.36+d-.55*(z-7.85)/2.79,z);
      const r=half-.114;
      lancet(m,pane,r,5.211,4.646,.132,.128,a);
      const front=-.064;
      for(const d of [-1,1]){
        const x=d*half*.472;
        // 在两根纤细的采光拱之间保留透风孔，压条收在一根中梃上。
        const arc=Array.from({length:9},(_,i)=>pane(x-r*.512*Math.cos(Math.PI*i/8),5.284+1.393*Math.sin(Math.PI*i/8),front));
        rootLine(m,arc,.027,.027,'#4f655f',M.metal,4);
        m.stem(arc[4],pane(d*r*.489,8.182,front),.028,.023,'#748676',M.metal,4);
        if(b-a===4)m.stem(pane(x,1.443,front),arc[4],.022,.027,'#665747',M.metal,4);
      }
      m.stem(pane(0,1.368,front),pane(0,6.711,front),.058,.052,'#5c6a60',M.metal,6);
      floreGlass(m,pane,0,7.655,b-a===4?.442:.391,-.072,Math.PI/4);
    }
    for(const i of [2,6,10,12,15,19,22,26,30,34,38]){
      if(!visible(i-.153)&&!visible(i+.153))continue;
      const side=i===10||i===12,thin=i===6||i===30,r=thin?.122:.172;
      const [x,y]=P(i,thin?5.471:5.563,0),ang=heading(i);
      const stone=tint('#bcc2b7',.962+H(i,3)*.058);
      lathe(m,x,y,[[GT-.061,r*1.864,'#6c7668'],[.44,r*1.83,'#929786'],[.69,r*1.499,stone],
        [1.211,r*1.48,'#b1ac98'],[1.434,r*1.668,'#d6d3bd'],[1.589,r*1.341,stone],
        [4.598,r*1.029,'#969e8e'],[4.713,r*1.313,'#c4bda2'],[4.902,r*1.241,'#d9d3ba'],
        [5.079,r*1.563,stone],[5.331,r*1.592,'#aea994'],[5.56,r*1.221,stone],[7.254,r*.662,'#78877b'],
        [7.625,0]],6,ang+Math.PI/6);
      for(const d of [-1,1]){
        if(thin||side&&i+d===11)continue;
        const [u,v]=P(i+d*.216,5.556,0);
        lathe(m,u,v,[[1.343,.085,'#a1a495'],[1.643,.071,'#d4d4be'],[4.719,.068,'#b19977'],
          [4.912,.08,stone],[5.254,.126,'#d3d0b6'],[5.436,0]],6,ang);
        const bud=(k,h,q)=>P(i+d*k,5.729+q,h);
        m.quad(bud(.02,4.741,0),bud(.27,5.055,.057),bud(.193,5.32,.094),bud(.114,5.032,.1),'#9caa8d',M.stone);
        m.tri(bud(.02,4.741,0),bud(.114,5.032,.1),bud(.034,5.257,.146),'#d3cfb7',M.stone);
      }
      if(!side)rootLine(m,[[x,y,5.301],P(i,5.531,7.343),skin(i,2.5,.097),skin(i,3,.083)],
        .117,.089,'#576961',M.metal,5);
    }
  }
  // 斜铺板岩瓦只压住朝风的屋脊，五条长明窗把天光引到花畦。
  // 玻璃和瓦共用榫线，相邻屋瓦错半格，檐口先缓后陡，近看能见瓦下的杉木。
  function gardenSlates(m,frame,o){
    const {skin,P}=frame,slate=['#496675','#435d6f','#5d777f','#566978','#516f77'];
    for(let i=0;i<40;i++){
      const window=i%8;
      if(window<=1||window>=6)continue;
      const snow=o.snow,shade=(j,r)=>snow?tint('#e2ecec',.942+.051*H(i,j)):
        tint(slate[(j+i*3)%5],r*(.927+H(i,j)*.14));
      // 顶端收成铜帽。其下断续的瓦缝会随着屋面渐次变窄。
      for(let j=0;j<12;j++){
        const z=3+j*.25;
        const skew=j%2===1?.521:0;
        const start=i+(window===2?0:skew),end=i+1+(window===5?0:skew);
        const pt=(a,f,r)=>skin(a,z+f*.25,r);
        const a=pt(start,-.032,.075),b=pt(end,-.032,.075);
        const c=pt(end,1,.012),d=pt(start,1,.012);
        const color=shade(j,1),mat=snow?M.snow:M.tile;
        m.quad(a,b,c,d,color,mat);
        m.quad(a,pt(start,0,.026),pt(end,0,.026),b,tint(color,.628),M.flat);
        m.tri(a,d,pt(start,0,.026),'#546263',M.flat);
        m.tri(b,c,pt(end,0,.026),'#485e65',M.flat);
      }
    }
    for(let i=0;i<40;i+=8){
      for(const dir of [-1,1]){
        const seam=Array.from({length:13},(_,k)=>skin(i+dir*2,3+k/4,.073));
        rootLine(m,seam,.09,.041,'#57766e',M.metal,5);
        rootLine(m,seam.map(([x,y,z])=>[x,y,z+.114]),.021,.016,'#c1a362',M.metal,4);
        const rail=Array.from({length:7},(_,k)=>skin(i+dir*(.622+.432*Math.sin(k*.851)),3+k*.5,.059));
        rootLine(m,rail,.037,.023,'#738d77',M.metal,4);
        for(let j=0;j<6;j++)m.tri(rail[j],rail[j+1],skin(i,3.18+j*.5,.029),j%3===1?'#abc0a0':'#78aab3',M.glass);
      }
    }
    // 石檐托槽，径向出水，底下有木挑檐。侧窗开到最大仍在托槽下方。
    for(let i=0;i<40;i++){
      const age=H(i,27),mat=o.snow?M.snow:M.tile;
      const ring=(a,z,b,h,c,k)=>m.quad(P(i,a,z),P(i+1,a,z),P(i+1,b,h),P(i,b,h),c,k);
      ring(4.827,10.792,5.639,10.329,'#65513f',M.plank);
      ring(5.639,10.329,5.729,10.717,'#7b5540',M.plank);
      ring(5.729,10.717,5.78,10.771,'#ab8359',M.metal);
      ring(5.78,10.771,4.39,11.348,o.snow?'#e6efed':tint('#506c76',.899+.153*age),mat);
      const eaves=(k,d,z)=>P(i+k,d,z);
      m.quad(eaves(.007,5.867,10.798),eaves(.991,5.867,10.798),eaves(.991,4.701,11.357),eaves(.007,4.701,11.357),o.snow?'#e2eaea':slate[i%5],mat);
      if(i%2===0){
        m.stem(P(i,5.12,10.193),P(i,5.629,10.326),.069,.093,'#755342',M.plank,4);
        if(i!==10&&i!==12&&i!==0&&i!==16&&i!==18)m.stem(P(i,5.12,9.237),P(i,5.529,10.363),.079,.057,'#7c6249',M.plank,4);
      }
    }
  }
  // 花畦在可栽种的四只陶盆之外。矮槽里有扎根的多年草和深土，
  // 靠水缸是有溢流边的浅池，背风向南的格子给爬藤、种球与香草。
  function herbarium(m,frame,o){
    const {P,heading}=frame;
    const frost=o.season==='winter'||o.snow,fall=o.season==='autumn',summer=o.season==='summer';
    const prev=m.sway;
    const sage=frost?['#6c8980','#69897c','#9daa83','#83a586']:
      fall?['#73845b','#a38746','#687851','#a2a45b']:['#54836b','#769955','#5a8462','#93b15d'];
    const soil=['#6a5642','#584839','#524537','#594f40'];
    const blue=summer?'#818fc0':'#9e96c6',cream='#fff1cc',rose=fall?'#b26c45':'#cc7b82';
    const gold=fall?'#dd913d':'#eead5c',wood='#805e45',willow='#b28a58';
    function along(a,t,d,z){
      const u=Math.cos(t),v=Math.sin(t);
      return [a[0]+u*d,a[1]+v*d,a[2]+z];
    }
    function lance(a,t,w,h,l,ink,sd){
      const d=Math.cos(t),e=Math.sin(t),bend=w*(H(sd,9)-.5)*1.857;
      const q=(f,s,g)=>[a[0]+l*d*f-e*(bend*f*f+w*s),a[1]+l*e*f+d*(bend*f*f+w*s),a[2]+h*g];
      const b=q(.424,0,.795),c=q(.823,0,1.013),end=q(1,0,.896-.327*H(15,sd));
      const color=tint(ink,.934+.216*H(sd,1)),light=tint(color,1.126),deep=tint(color,.615);
      const normal=(x,y,z)=>unit(d*x-e*y,d*y+e*x,z);
      const A=normal(-1,0,.25),B=normal(-.84,0,.55),C=normal(.12,.05,.945),D=normal(.67,.08,.467);
      for(const j of [-1,1]){
        const a1=q(.319,j*.906,.596),b1=q(.633,j*(.763+.233*H(sd,5)),.863);
        const E=normal(-.932,j*.46,.411),F=normal(-.335,j*.503,.81);
        m.triN(a,a1,b,A,E,B,deep,color,light,M.leaf);
        m.triN(b,a1,b1,B,E,F,light,color,color,M.leaf);
        m.triN(b,b1,c,B,F,C,light,color,light,M.leaf);
        m.triN(c,b1,end,C,F,D,light,color,tint(color,.946),M.leaf);
      }
    }
    function corolla(a,sz,sd,ink,open){
      const angle=sd*2.33,k=5+sd%2,lip=sz*(open?.93:.473),core=[a[0],a[1],a[2]+sz*(open?.451:.974)];
      const mid=tint(ink,.906),hi=tint(ink,1.131);
      for(let i=0;i<k;i++){
        const arg=angle+i*TAU/k,Z=sz*(open?.527:.987);
        const p=along(a,arg-.452,sz*.525,Z),q=along(a,arg+.452,sz*.556,Z),tip=along(a,arg,lip,Z*1.354);
        m.tri(a,p,q,mid,M.leaf);
        m.tri(p,q,tip,i%2?ink:hi,M.leaf);
        if(open)m.tri(core,along(core,arg,.31*sz,.539*sz),along(core,arg-TAU/k,.31*sz,.539*sz),gold,M.flat);
      }
    }
    function group(where,az,sz,seed,kind,ink){
      const green=kind===0?'#528879':sage[seed%4],n=kind===2?9:6;
      const q=(d,a,h)=>along(where,az+a,d*sz,h*sz);
      for(let k=0;k<n;k++){
        const a=k*2.398+az,g=.519+H(seed,k)*.533,reach=kind===0?.793:.872;
        const s=sz*g;
        lance(where,a,s*(kind===1?.103:.143),s*(k%3===0?1.234:kind===0?1.782:.714),
          s*(.322+H(k,seed+2)*.393)*reach,k%4?green:'#497459',seed+k);
      }
      if(frost&&kind===1&&seed%4)return;
      for(let i=0;i<(kind===0?2:kind===2?1:3);i++){
        const t=az+i*2.45;
        const h=(.918+H(seed+i,21)*.635)*(kind===1?1.443:1);
        const half=q(.187,i*2.45,h*.596),top=q(.267+H(seed,i)*.134,i*2.45,h);
        rootLine(m,[where,half,top],.014*sz,.008*sz,kind===2?'#71804f':'#658153',M.leaf,3);
        if(kind===1){
          // 一侧先开花，越近花顶，花苞越紧。冬季剪去旧穗，留出常青香叶。
          for(let j=0;j<5;j++){
            const t0=t+j*2.32,base=mix3(half,top,.222+.186*j),end=along(base,t0,sz*.042,sz*.021);
            corolla(end,sz*(.099-.009*j),seed+j,ink,j<3);
          }
        }else{
          if(kind===2)lance(half,t+.921,sz*.126,.39*sz,.351*sz,green,seed);
          corolla(top,sz*(kind===2?.194:.153),seed+i,ink,true);
        }
      }
    }
    const beds=[[11.977,14.671,1.628,0,7,blue],[19.485,22.926,1.202,2,6,cream],
      [22.942,26.713,1.65,1,7,fall?gold:blue],[26.727,30.381,1.218,2,6,rose],
      [30.398,34.641,1.46,1,8,summer?rose:cream],[34.652,37.51,1.177,2,5,blue]];
    for(let idx=0;idx<beds.length;idx++){
      const [a,b,h,kind,n,ink]=beds[idx],pond=!kind;
      const near=pond?4.42:4.82,deep=5.337;
      const s=(i,r,z)=>P(a+(b-a)*i/n,r,z),size=pond?.843:.691;
      for(let i=0;i<n;i++){
        const lo=i+.013,hi=i+.987,col=H(idx,i);
        const panel=(x,d,z,e,W,c,k)=>m.quad(s(lo,d,z),s(hi,d,z),s(hi,e,W),s(lo,e,W),c,k);
        m.quad(s(i,near,-.032),s(i+1,near,-.032),s(i+1,near,h),s(i,near,h),pond?'#546b6b':wood,M.plank);
        if(pond){
          panel(i,near-.029,.309,near-.031,h+.151,tint('#798c87',.817+col*.325),M.stone);
          panel(i,near-.062,h+.161,near+.128,h+.24,'#bfbeab',M.stone);
          panel(i,near-.057,-.027,near-.047,.442,'#61786e',M.stone);
        }else{
          // 贴近石勒的编枝篱，枝条从交错的木桩内外穿过。
          for(let j=0;j<5;j++){
            const z=.311+(h-.41)*j/5,d=near-.052;
            const c=tint(j%2?wood:willow,.884+H(i,j)*.23);
            const p=(x,v,g)=>s(i+x,d+.03*v,z+g);
            const e=(i+j)%2===1?-1:1;
            m.quad(p(0,e,0),p(1,-e,.016),p(1,-e,.139),p(0,e,.131),c,M.plank);
          }
          m.stem(s(i,near-.05,-.031),s(i,near-.041,h+.123+col*.141),.04,.031,'#654d37',M.plank,4);
          panel(i,near-.092,h-.061,near+.103,h,tint(wood,.937+col*.219),M.plank);
        }
        const rim=pond?.098:0;
        m.quad(s(i,near,h-.045+rim),s(i+1,near,h-.045+rim),s(i+1,deep,h-.045+rim),s(i,deep,h-.045+rim),
          pond?'#4e8d8c':soil[(idx+i)%4],pond?M.water:M.soil);
        const foot=s(i+.14+col*.64,near+.098+(deep-near-.18)*H(i,idx),h-.091+rim);
        const seed=idx*21+i+65,az=heading(a+(b-a)*i/n);
        m.sway=.049;
        group(foot,az+Math.PI,((i%3?1:.792)+H(idx,i)*.58)*size,seed,kind,i%4?ink:cream);
        if(pond){
          const [x,y]=s(i+.19,near+.22,h);
          mound(m,x,y,h+.031,.168,.144,.06,i%2?'#6f9866':'#60816a',M.leaf,seed,7,true);
        }
        m.sway=prev;
      }
      for(const i of [0,n]){
        m.quad(s(i,near,-.024),s(i,deep,-.024),s(i,deep,h+.118),s(i,near,h+.118),pond?'#697e79':wood,pond?M.stone:M.plank);
      }
    }
    // 清早推门先看到花架，再看到窗后的绿墙。高枝从编篱里生根，
    // 沿铁窗两侧牵引，给育苗盆留整个生长直径。枝叶和玻璃之间也有风走。
    const rimPoint=(s,d,z)=>P(s,4.953+.279*Math.tanh((d-4.953)/.305),z);
    const blossom=(tip,hue,scale,seed)=>{
      // 蔷薇的花心稍偏向窗内。外瓣摊开，里瓣收拢成杯，五角形的萼托在背面。
      const r=scale,angle=seed*2.318,a=tip[0];
      const petal=(f,q,k)=>{
        const s=f*r*Math.cos(q),z=f*r*Math.sin(q);
        return rimPoint(a+s*1.25,tip[1]-r*(k-.231*z),tip[2]+2.45*z);
      };
      const center=petal(0,0,.739),low=petal(0,0,0);
      for(let n=0;n<5;n++){
        const az=angle+n*TAU/5,wide=1+.158*Math.cos(n+seed);
        const side=(d,s,width,rise)=>petal(d*wide,az+s*width,rise);
        const A=side(.61,-1,.621,.472),B=side(.61,1,.621,.472);
        const C=side(.947,-1,.244,.79),D=side(.947,1,.244,.772),E=side(1,0,0,.826);
        const sun=tint(hue,n%2?1.12:1.055);
        m.tri(low,A,B,tint(hue,.764),M.leaf);
        m.tri(A,B,D,hue,M.leaf);m.tri(A,D,C,sun,M.leaf);
        m.tri(C,E,D,tint(hue,1.131),M.leaf);
        const U=petal(.384,az-.96,.976),V=petal(.427,az-.025,1.04);
        m.tri(U,V,center,n===3?'#c7894b':tint(hue,.815),M.flat);
        m.tri(center,petal(.204,az-.65,1.042),petal(.204,az+.65,1.042),'#eabc62',M.flat);
      }
    };
    const roseLeaf=(s,r,h,angle,len,width,rise,paint,sd)=>{
      const l=Math.cos(angle),f=Math.sin(angle),flank=width*(H(sd,3)-.53)*.87;
      const at=(t,b,z)=>{
        const d=len*t,w=width*b+t*t*flank;
        return rimPoint(s+(d*l-w*f)*1.24,r+d*f+w*l,h+t*rise+z*len*1.67);
      };
      const axis=heading(s),x=Math.cos(axis),y=Math.sin(axis);
      const normal=(b,k)=>unit(x*(f*k-l*b)-y*(l*k+f*b),y*(f*k-l*b)+x*(l*k+f*b),1);
      const p=at(0,0,0),mid=at(.426,0,.432),end=at(1,0,.087);
      const stalk=tint(paint,.76),lighter=tint(paint,1.152);
      const n0=normal(0,-1.15),n1=normal(.055,-.319),n2=normal(0,.523);
      for(const side of [-1,1]){
        const q=at(.333,side,.206),e=at(.673,side*.721,.223);
        const ns=normal(side*.79,-.31),ne=normal(side*.58,.29),c=tint(paint,side<0?.874:.967);
        m.triN(p,q,mid,n0,ns,n1,stalk,c,lighter,M.leaf);
        m.triN(q,mid,e,ns,n1,ne,c,lighter,paint,M.leaf);
        m.triN(e,mid,end,ne,n1,n2,paint,lighter,paint,M.leaf);
      }
    };
    const leafSet=frost?['#506f65','#7c9483','#517060','#657f6e']:fall?
      ['#667353','#82763f','#607254','#a8844b']:['#446f56','#7d9d52','#608d63','#578b58'];
    const showFlower=bud=>frost?bud>4:fall?bud<2:summer?bud<5:true;
    function espaliers(slot,dir,Z,seed,height){
      const t0=H(seed,34)*TAU;
      const arc=t=>slot+dir*t*(1.187+.189*Math.sin(t0+t*5))+.115*Math.sin(8*t+t0);
      const growth=t=>[arc(t),5.041+.044*Math.sin(13*t),Z+t*height];
      const guide=[];
      for(let i=0;i<=12;i++){
        const t=i/12,[s,d,z]=growth(t),p=rimPoint(s,d,z);
        guide.push(p);
        if(i<2)continue;
        const sproutAngle=i*2.379+t0,L=.549+.516*H(seed,i),turn=i%2?1:-1;
        const y=i*.469;
        const bud=t=>[s+turn*t*L*(.869+.163*Math.sin(y+t*3)),d-.148*Math.sin(t*1.613),z+L*(.873*t+.386*Math.sin(t*3.047+y)*t)];
        const stem=[p,...[.36,.75,1].map(t=>rimPoint(...bud(t)))];
        rootLine(m,stem,.026,.007,'#736043',M.bark,4);
        m.sway=.032;
        const count=frost?3:6;
        for(let j=0;j<count;j++){
          const [a,b,h]=bud((.329+j)/count),sd=i*118+7*j+seed;
          const last=H(sd,5),v=(.233+last*.198)*(1-.039*j);
          const tint0=tint(leafSet[(seed+j+i)%4],.9+.178*H(sd,4));
          roseLeaf(a,b,h,sproutAngle*j*.18+(j%2?2.39:-.921)+.323*i,v,v*.37,.056+.313*H(sd,i),tint0,sd);
        }
        m.sway=prev;
        if(i>4&&showFlower(i%6)){
          const tip=bud(1),sd=i+seed;
          if(frost){
            // 冬季仅有暗红果实；萼与最后小枝相连。
            m.ball(...rimPoint(...tip),.047,.136,'#a05343',M.flat,3,5);
          }else{
            const paint=seed%3===1?(i%3?'#d68981':'#ebae91'):seed%3===2?(i%2?'#eee3bd':'#e4c6bb'):(i%2?'#cc8b91':'#ddaaa4');
            blossom(tip,paint,.118+.067*H(sd,seed),sd);
          }
        }
      }
      rootLine(m,guide,.066,.016,'#715339',M.bark,5);
    }
    espaliers(20.43,1,.966,18,4.91);
    espaliers(24.729,1,1.352,4,5.937);
    espaliers(28.187,-1,1.068,14,3.632);
    espaliers(31.269,1,1.157,19,5.481);
    espaliers(35.43,-1,.941,11,4.627);

    // 水槽两端的贯众从根茎向外展开，叶对从中段向前渐短，叶背透进一层青光。
    function brake(slot,base,r,h,seed){
      for(let j=0;j<7;j++){
        const dir=(j%2?1:-1),t=j*2.617+H(j,seed),len=(.48+.623*H(seed,j))*r;
        const lift=h*(1-.074*j)*(.86+.245*H(j,3));
        const at=(x,w,b=0)=>P(slot+dir*(x*x*len+.098*x)+w*Math.cos(t),5.016+Math.sin(t)*.251*x+w*Math.sin(t),base+lift*(x*1.73-.867*x*x)-b);
        const n=9,stem=[];
        for(let i=0;i<=n;i++){
          const x=i/n,q=at(x,0);stem.push(q);
          if(i<2)continue;
          const d=(.04+.152*Math.sin(Math.PI*(x-.083)))*(.97-.069*j);
          for(const side of [-1,1]){
            const a=at(x+.065,.81*d*side,.057),b=at(x+.139,d*side,.031);
            const c=at(x+.076,.18*d*side,-.031);
            const pale=j%2?'#779e6e':'#739668';
            const shade=tint(pale,.775+.21*H(i,seed));
            m.tri(q,a,c,shade,M.leaf);m.tri(a,b,c,tint(pale,1.057),M.leaf);
          }
        }
        rootLine(m,stem,.014,.004,'#89a167',M.leaf,3);
      }
    }
    brake(12.883,1.52,.69,2.761,39);
    brake(14.127,1.56,.414,2.136,29);
    brake(22.476,1.074,.773,2.786,79);
    brake(30.674,1.361,.647,2.104,87);
    brake(36.421,1.089,.533,2.54,42);

    // 冬天落掉上一季的长花串，窗间的茎和系在铁丝上的活结仍然存在。
    for(const [s0,s1,high] of [[19,26,7.677],[26,30,6.092],[30,38,7.147]]){
      const at=t=>P(s0+(s1-s0)*t,5.115-.198*Math.sin(Math.PI*t),high-1.349*Math.sin(t*Math.PI));
      const cord=Array.from({length:25},(_,i)=>at(i/24));
      for(const [start,x] of [[0,Math.round(s0)],[1,Math.round(s1)]]){
        m.stem(at(start),P(x,5.442,high+.072),.023,.019,'#5d7567',M.metal,5);
      }
      rootLine(m,cord,.018,.016,'#655645',M.bark,4);
      for(let k=0;k<24;k++){
        const t=k/24,sd=k+Math.round(s0*17),q=at(t),s=s0+(s1-s0)*t,r=5.115-.198*Math.sin(Math.PI*t);
        if(!frost||k%3===0)roseLeaf(s,r,q[2],k%2?1.398:-1.228,.213+H(k,41)*.15,.101,.561*Math.sin(1.96*k),leafSet[k%4],sd);
        if(frost||fall||H(k,sd)<.767)continue;
        const len=.59+.951*H(k,4),stem=[q],count=Math.round(len*7);
        for(let i=1;i<=count;i++){
          const t=i/count;
          const e=P(s+.172*Math.sin(2*t+k)*t,r-.133*t,q[2]-t*len);
          stem.push(e);
          corolla(e,.157*(1-.635*t),sd+i,k%4===0?'#ddb7b4':i%3?'#b19cc4':'#967ebe',t<.83);
        }
        rootLine(m,stem,.012,.008,'#60764a',M.leaf,3);
      }
    }
    // 溢流水从桶后的檐槽进浅池，苔痕沿末节铜管下落，承水石贴着池唇。
    const swan=[[10.244,5.219,5.67],[11.95,5.209,5.527],[12.34,5.154,5.191],
      [12.34,5.154,3.296],[12.34,5.102,2.963],[12.51,4.963,2.85],[12.61,4.887,2.77]].map(q=>P(...q));
    rootLine(m,swan,.056,.071,'#547469',M.metal,6);
    m.stem(mix3(swan[5],swan[6],.611),swan[6],.09,.084,'#bb8651',M.metal,7);
    const fallFrom=swan[6];
    if(!frost)m.stem(fallFrom,[fallFrom[0]+.019,fallFrom[1],1.671],.014,.031,'#91c7c7',M.water,5);
    // 灰藤循背风面拉起两层牵引线。主梢始于土层，在木桩与拱柱之间攀升。
    for(const [slot,len,hand] of [[23.474,3.946,1],[29.482,4.691,-1],[35.874,3.521,1]]){
      const a=P(slot,5.019,1.118),top=P(slot,5.073,len+2.217);
      m.stem(a,top,.036,.024,wood,M.plank,4);
      const vine=[];
      for(let j=0;j<=18;j++){
        const v=j/18,k=slot+hand*(.146*Math.sin(9*v)+1.594*v*v*v),r=5.058+.034*Math.sin(j*1.144);
        const p=P(k,r,1.14+(len+1)*v);
        vine.push(p);
        if(j&&(!frost||j%3===1)){
          const sd=j*17+Math.floor(slot*97),t=heading(k)+Math.PI+(j%2?1.165:-1.27);
          const h=.715+H(sd,j)*.686;
          lance(p,t,.122*h,.474*h,.374*h,j%3===1?'#719e58':'#598865',sd);
          if(j%4===2&&j>5&&!frost)corolla(p,.153*h,sd,hand<0?rose:cream,true);
        }
      }
      rootLine(m,vine,.028,.011,'#796043',M.bark,4);
      m.stem(top,P(slot+1.667*hand,5.27,len+2.06),.016,.015,'#896944',M.plank,4);
    }
    m.sway=prev;
  }
  // 门厅与药草花房之间留出能横穿的院子。廊下不立中柱，出门正对
  // 花房和海边，转身能沿草巷去泊位。两个圆墙各自切出承梁位置。
  function gardenGallery(m,o,frame){
    const {u,v,door}=frame,dist=Math.hypot(24-u,40.4-v);
    const c=Math.cos(door),s=Math.sin(door),C='#5e4137',B='#946449',pale='#d9ceac';
    const p=(x,y,h)=>[u+c*x-s*y,v+s*x+c*y,h];
    const wall=y=>Math.sqrt(Math.max(.01,5.508**2-y*y)),X=(x,y,h)=>{
      const w=wall(y);return p(w+(dist-2*w)*x,y,h);
    };
    // 同侧连续踏步用深浅不一的板岩拼接。中间的黄铜条把门槛纹样接到花心。
    for(let j=0;j<6;j++){
      const y=-1.596+.532*j;
      const steps=j%2?[0,.113,.402,.695,.899,1]:[0,.251,.48,.751,1];
      // 先铺随两端圆墙弯曲的灰床，再嵌入石板。缝宽按地面距离取值，
      // 不能拿整条连廊的百分比作缝宽，否则拼缝在一边会涨成黑三角。
      const bed=(t,w)=>X(t,w,.158-.042*t);
      m.quad(bed(0,y),bed(1,y),bed(1,y+.532),bed(0,y+.532),j%3?'#797970':'#837d72',M.stone);
      const inset=(t,w,side,bb)=>t+side*bb/Math.max(.32,dist-2*wall(w));
      for(let k=1;k<steps.length;k++){
        const a=steps[k-1],b=steps[k],h=.181-.042*a+.005*H(j,k);
        const A=(t,Y,d=0)=>X(t,Y,h-.042*(t-a)+d);
        const m0=Math.abs(j-2.5),t=H(j,k);
        const ink=tint(m0>2?'#87968c':m0>1?'#b5b2a1':'#cec9b7',.905+.124*t);
        const row=(side,edge,dir,w)=>{
          const f=side>0?a:b;
          const wear=.004+.003*H(61*j+k,23+side+4*dir);
          const Y=edge+dir*(.0045+w);
          return A(inset(f,Y,side,wear+w),Y,w?0:-.015);
        };
        const face=w=>[row(1,y,1,w),row(-1,y,1,w),row(-1,y+.532,-1,w),row(1,y+.532,-1,w)];
        const rim=face(0),inside=face(.006+.004*t);
        m.quad(...inside,ink,M.stone);
        for(let e=0;e<4;e++){
          const n=(e+1)%4;
          m.quad(rim[e],rim[n],inside[n],inside[e],tint(ink,[.856,1.027,1.059,.916][e]),M.stone);
          // 锯口和灰面之间也要封边。俯视与蹲身侧看不能露出下方的暗空腔。
          const low=q=>[q[0],q[1],q[2]-.038];
          m.quad(rim[e],low(rim[e]),low(rim[n]),rim[n],'#787467',M.stone);
        }
        if(m0===1.5){
          const y0=y+(j>2?.31:.21),y1=y0+.035;
          const line=(f,v,d)=>A(inset(f,v,d,.009),v,.007);
          m.quad(line(a,y0,1),line(b,y0,-1),line(b,y1,-1),line(a,y1,1),'#a68754',M.metal);
        }
      }
    }
    const ridge=14.359,wing=2.434;
    for(const d of [-1,1]){
      const front=(q,h,r)=>p(dist*.5+q,d*(1.998+r),h);
      // 迎向海风的山墙：浅色的填灰石、三角穿斗、夹在木构中的四叶花窗。
      const t=(x,h,f)=>front(x,h,f);
      const edge=2.063;
      m.tri(t(-edge,9.627,0),t(0,14.016,0),t(edge,9.627,0),o.snow?'#d8d8cd':'#ccc6b4',M.plaster);
      m.stem(t(-edge,9.609,.002),t(edge,9.609,.002),.147,.147,C,M.plank,4);
      m.stem(t(-edge,9.721,.125),t(edge,9.721,.125),.054,.054,B,M.plank,4);
      for(const sign of [-1,1]){
        const y=sign*edge,x=dist/2+sign*1.749;
        const [a,b]=p(x,d*1.863,0);
        lathe(m,a,b,[[GT-.135,.225,'#708177'],[.327,.253,'#b7b69d'],[.886,.225,'#9e9e8c'],
          [1.076,.19,'#c3bfa6'],[1.308,.223,'#bab79d'],[1.479,.158,'#78614e'],[1.55,.18]],6,door+.29);
        const post=(y,z,e=0)=>p(x+e,y*d,z);
        m.stem(post(1.863,1.343),post(1.863,9.641),.147,.14,C,M.plank,5);
        m.stem(post(1.863,7.101),post(1.863,9.564,-sign*.877),.093,.121,B,M.plank,5);
        for(const h of [1.621,7.221,8.987])m.stem(post(1.863,h),post(1.863,h+.13),.164,.161,'#a97a4d',M.metal,6);
        m.stem(t(y,9.603,.016),t(0,14.024,.016),.109,.079,C,M.plank,5);
        m.stem(t(sign*.628,9.651,.024),t(sign*.628,12.553,.024),.083,.092,C,M.plank,4);
        m.stem(t(y*.778,9.681,.054),t(sign*.635,11.35,.054),.065,.052,B,M.plank,4);
        m.stem(t(sign*1.68,8.819,-.138),t(sign*1.68,9.802,.378),.087,.073,C,M.plank,5);
        m.stem(t(sign*1.679,9.666,.198),t(sign*1.679,9.666,.46),.09,.087,'#ba8c51',M.metal,5);
      }
      const at=(a,r,f)=>front(Math.cos(a)*r,11.413+Math.sin(a)*r*ZK,f);
      for(let i=0;i<20;i++){
        const a=i*Math.PI/10,b=(i+1)*Math.PI/10;
        m.tri(front(0,11.413,.042),at(a,.521,.078),at(b,.521,.078),i%4===1?'#4d807e':'#3e5b61',M.flat);
        m.quad(at(a,.514,.091),at(b,.514,.091),at(b,.568,.044),at(a,.568,.044),i%3?'#b38955':pale,M.metal);
      }
      floreGlass(m,front,0,11.413,.467,.106,Math.PI/4);
      m.stem(t(0,12.833,.016),t(0,14.485,.016),.086,.063,'#774835',M.plank,5);
    }
    // 横过庭院的陡瓦脊。两侧檐口外挑，斜缝在山墙的滴水板上合拢。
    for(const side of [-1,1]){
      const S=(f,t,h=0)=>{
        const x=side*f*(1.979+.376*t),y=(2*t-1)*wing;
        return p(dist/2+x,y,ridge-f*4.58-.116*Math.sin(Math.PI*f)+h);
      };
      for(let i=0;i<7;i++){
        const a=i/7,b=(i+1)/7;
        m.quad(S(a,0),S(a,1),S(b,1),S(b,0),'#785643',M.plank);
        const count=!i?12:14;
        for(let j=0;j<=count;j++){
          const t0=Math.max(0,(j-(i%2?.491:0))/count),t1=Math.min(1,(j+1-(i%2?.491:0))/count);
          if(t1-t0<.002)continue;
          const f=b+.016+.009*H(i,j),c=H(j,24+i),color=tint(o.snow?'#d7e6ed':j%4===1?'#4d6574':'#59777e',.823+c*.246);
          m.quad(S(a,t0,.065),S(a,t1,.065),S(f,t1,.143),S(f,t0,.143),color,o.snow?M.snow:M.tile);
          m.quad(S(f,t0,.143),S(f,t1,.143),S(f,t1,.025),S(f,t0,.025),tint(color,.718),M.flat);
        }
        for(const sign of [0,1]){
          m.quad(S(a,sign,-.141),S(b,sign,-.197),S(b,sign,.094),S(a,sign,.094),B,M.plank);
          m.stem(S(a,sign,-.124),S(b,sign,-.148),.047,.042,'#c19b68',M.metal,4);
        }
      }
      m.stem(S(1,0,-.073),S(1,1,-.073),.105,.112,C,M.plank,5);
      for(const t of [.038,.259,.504,.743,.962])m.stem(S(.024,t,-.055),S(1,t,-.051),.065,.081,C,M.plank,4);
    }
    m.stem(p(dist/2,-wing-.064,ridge),p(dist/2,wing+.064,ridge),.143,.139,'#4f766e',M.metal,7);
    for(const d of [-1,1]){
      const [x,y]=p(dist/2,wing*d,ridge);
      lathe(m,x,y,[[ridge-.095,.107,'#8f6f4b',M.metal],[ridge+.441,.142,'#c59b5c',M.metal],
        [ridge+.593,.111,'#73938a',M.metal],[ridge+.934,.054,'#bd9655',M.metal],[ridge+1.162,0]],6,door);
    }
  }
  function greenDoor(m,o) {
    const frame=glassSpan(),{u,v,r,z,n,door,heading,Q,P,skin}=frame;
    // 装修和分层视图沿同一跨的柱心剖开。前景保留石勒、花畦和门洞宽度。
    // 试摆使用零视线，墙和两道入口均为实景截面，免得门洞与玻璃前后不一致。
    const focus=o.focus==='green',section=focus||o.cut?.lv===1;
    const levels=section?[0,1,2,2.5,3]:[0,1,2,2.5,3,3.5,4,4.5,5,5.5,6];
    const joints=[0,2,6,10,12,15,19,22,26,30,34,38,40];
    const visible=k=>{
      if(!section)return true;
      const i=(k+n)%n,j=joints.findIndex(v=>v>i);
      const t=heading((joints[j-1]+joints[j])*.5);
      return Math.cos(t)*(o.cut?.vu||0)+Math.sin(t)*(o.cut?.vv||0)<=.024;
    };
    // 陶盆、木架、水桶和装修网格都以同一层铺地为脚底。梁座压入灰浆，石面齐平。
    // 最凸的嵌边比灰缝高 .034。留 .001 给体素分界，铜边不应成为绊脚台阶。
    const mortar=FLOWER_COURT.floor-.035;
    lathe(m,u,v,[[GT-.48,r+.115,'#857668'],[GT-.045,r+.262,'#9c9583'],[GT+.044,r+.262,'#9ea492'],
      [mortar,r+.156]],n,door);
    gardenTiles(m,Q,door,mortar);
    herbarium(m,frame,o);
    if(!focus)gardenGallery(m,o,frame);
    for(let i=0;i<n;i++){
      const slot=i<2||i>=n-2||i>=15&&i<19;
      const longRib=[2,6,10,12,15,19,22,26,30,34,38].includes(i);
      if(!slot){
        const slab=(d,h,H,c,mat)=>m.quad(Q(heading(i),d,h),Q(heading(i+1),d,h),Q(heading(i+1),d,H),Q(heading(i),d,H),c,mat);
        // 分层砌筑的石勒脚比土台高，室内外都能看见湿气攀到哪一道石缝。
        const age=H(i,79),top=z+.972+age*.037;
        slab(r+.042,-.078,top,'#968e7f',M.stone);
        slab(r-.091,-.046,1.355,tint('#bcb5a0',.966+.08*age),M.stone);
        const step=(a,h,b,k,col)=>m.quad(P(i,a,h),P(i+1,a,h),P(i+1,b,k),P(i,b,k),col,M.stone);
        step(r+.129,-.119,r+.103,z+.369,tint('#858c7c',.933+.105*age));
        step(r+.103,z+.369,r+.046,z+.484,'#abac95');
        step(r+.079,z+.517,r+.083,top,tint('#b4b09b',.9+.18*age));
        step(r+.083,top,r+.163,1.269,'#aba48f');
        step(r+.163,1.269,r+.15,1.431,'#c9c4ad');
        step(r+.15,1.431,r-.107,1.367,'#d6d1bf');
      }
      if(!visible(i+.5))continue;
      for(let k=1;k<levels.length;k++){
        const j=levels[k-1],top=levels[k];
        if(j<3 && slot)continue;
        if((j===2||j===2.5)&&(i===10||i===11))continue;
        const opaque=j>=3&&i%8>=2&&i%8<=5;
        const pane=H(i,k)<.176?'#c6dfd2':j<2?'#c3ddde':'#8fb8c2';
        m.quad(skin(i,j),skin(i+1,j),skin(i+1,top),skin(i,top),
          opaque?tint('#735744',.829+.183*H(i,k)):pane,opaque?M.plank:M.glass);
      }
      for(const j of section?[1,2,3]:[1,2,3,5,6]){
        if(j<3&&slot)continue;
        m.stem(skin(i,j),skin(i+1,j),j===3?.041:.027,j===3?.041:.027,j===2?'#bd995d':'#576f66',M.metal,4);
      }
      if(longRib || !section&&i%2===0){
        const k=longRib?0:3, points=levels.filter(j=>j>=k).map(j=>skin(i,j));
        rootLine(m,points,k?.053:.078,.047,i%4===0?'#55776a':'#876d47',M.metal,5);
        if(!k){
          const [x,y]=skin(i,0);
          lathe(m,x,y,[[z,.137,metal,M.metal],[z+.922,.108,copper,M.metal],[z+1.128,.095,copper,M.metal],[z+1.18,0]],6);
        }
      }
    }
    stoneRoseWalk(m,frame,o,visible);
    if(!section){
      gardenSlates(m,frame,o);
      glassFeed(m,frame);
      if(!o?.livePots)glassTransom(m,o?.thermostat||0,frame);
      greenhouseCrown(m,skin,frame.cap,'#a8936d',frame.rise);
      glassClimber(m,P,o);
      ventHousing(m,frame);
    }
    for(const j of [0,17]){
      if(!visible(j-.027)||!visible(j+.027))continue;
      const t=heading(j),outer=j===17,R=5.41,span=Math.PI*R*.1;
      const p=(s,h,d)=>Q(t+s/R,R+d,h),S=7.963;
      for(const side of [-1,1]){
        const [x,y]=p((span+.09)*side,z,.069);
        pillar(m,x,y,-.032,S,.168);
        const b=p((span+.09)*side,S,.113),a=p(span*side,9,.093);
        m.stem(b,a,.073,.052,jade,M.metal,4);
      }
      greenhouseArch(m,p,S,span);
      for(let i=0;i<12;i++){
        const q=(k,top)=>{
          const a=k*Math.PI/12, s=-Math.cos(a)*span;
          return top?p(s,10.68,-.598):p(s,S+Math.sin(a)*2.297,-.492);
        };
        m.quad(q(i,0),q(i+1,0),q(i+1,1),q(i,1),'#a4d0c9',M.glass);
        if(i%3===0)m.stem(q(i,0),q(i,1),.031,.031,jade,M.metal,4);
      }
      if(!focus&&outer) {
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
  function water(m, o, PKF) {
    if(PKF!=null)m.pk(PKF);
    const base=o.snow?'#a3c8ce':o.eco?.algae>.2?'#578b6a':'#438f94';
    const edge=o.snow?'#bad3d9':o.eco?.algae>.2?'#8b9f66':'#77ad94';
    const [x,y]=inlet,N=[0,0,1],center=[x,y,WL],col=g3.hex(base);
    for(let i=0;i<SHORE.length;i++){
      const a=[...SHORE[i],WL],b=[...SHORE[(i+1)%SHORE.length],WL];
      const c=mix3(center,a,.774),d=mix3(center,b,.774),e=g3.hex(edge);
      m.triN(center,c,d,N,N,N,col,col,col,M.lake);
      m.triN(c,a,b,N,N,N,col,e,e,M.lake);m.triN(c,b,d,N,N,N,col,e,col,M.lake);
    }
    m.pk(0);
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
    const start=m.w.length,save=m.sway,sw=H(sd,507)*TAU,dry=o.snow||o.season==='autumn';
    const root=g3.hex(dry?'#675443':'#3e4e3d'),end=g3.hex(o.snow?'#b7a586':dry?'#c79865':'#afb862');
    const low=g3.hex(dry?'#87634b':H(sd,310)<.73?'#456641':'#617f49');
    const near=y>44&&x>13&&x<38;
    // 谷壳和枯草沿叶轴干缩。细的先倒，少数旧叶在抽穗处折弯，根鞘仍聚在一起。
    const count=near?7:H(sd,52)<.4?5:4;
    m.sway=0;
    for(let i=0;i<count;i++){
      const t=sw+i*2.4+.41*(H(sd,28+i)-.5),dx=Math.cos(t),dy=Math.sin(t),f=.351+.731*H(sd,510+i);
      const w=(.012+H(sd,7*i)*.026)*Math.min(1.1,.327+h)*(o.snow?.692:1);
      const lean=h*(.109+.226*H(sd,29+i)),L=h*f,fold=(o.snow?.374:.143)+.561*H(sd,41+i);
      const sway=(H(i,sd+315)-.45)*.157*h,z0=.052+.121*H(i+6,sd);
      const q=(a,r)=>{
        const u=lean*(.041+.146*a+.826*a*a)+h*a*.037;
        const v=r*w+sway*a*(1.-a);
        return [x+dx*u-dy*v,y+dy*u+dx*v,z+L*a*(1.+fold*(.462-a))+r*w*ZK*.44*Math.sin(t+2.1*a)];
      };
      const n=t=>unit(.35*dx-t*dy,.366*dy+t*dx,.598);
      const tip=mix3(low,end,.263+.669*H(sd,87+i));
      const a=q(0,0),b=q(.324,-.93),c=q(.317,.967),d=q(.701,-.714),e=q(.688,.742);
      const mid=mix3(root,tip,.632);
      const edge=tint(tip,.857+z0);
      const A=n(.032),B=n(-.34),C=n(.31),D=n(.091);
      m.triN(a,b,c,A,B,C,root,mid,mid,M.leaf);
      m.triN(b,d,c,B,B,C,mid,edge,mid,M.leaf);
      m.triN(c,d,e,C,B,C,mid,edge,tip,M.leaf);
      if(!near){
        m.triN(d,q(1,0),e,B,D,C,edge,tip,tip,M.leaf);continue;
      }
      const l=q(.917,-.381),r=q(.922,.394),curl=mix3(end,tip,.362);
      m.triN(d,l,e,B,D,C,edge,tip,tip,M.leaf);
      m.triN(e,l,r,C,D,C,tip,tip,curl,M.leaf);
      m.triN(l,q(1,.057),r,D,D,C,tip,curl,curl,M.leaf);
    }
    // 每个顶点记录离根部的真实高度。地表固定，叶腰柔弯，梢部能被脚掌拨开。
    for(let j=start;j<m.w.length;j++){
      const rise=m.p[j*3+2]-m.oz-z;
      m.w[j]=12+Math.max(0,Math.min(.999,rise*.5));
    }
    m.sway=save;
  }
  // 码头的朝阳坡。这里因木板、温室外墙和门廊压低过土面，不能按圆岛半径猜草根的高度。
  // 低草贴着板边，靠墙和崖边才长出花穗。入口、下水的石阶、木盆、吊篮不种。
  // 草不是从草坪均匀撒到墙上的。水在勒脚的石缝里积住，先出小苔块，较宽的缝才长出蕨叶。
  // 附屋沿着母屋转过角度。檐石、蕨叶和墙蔓必须使用同一个局部坐标系，不能按外接矩形撒点。
  function rainGarden(m,o,height){
    const F=PP.FORT,S=PP.LIME;
    if(!F||!S)return;
    const {cos,sin,PI,max,min,hypot}=Math,fall=o.season==='autumn';
    const skin=g3.hex;
    for(const r of F.ROOMS){
      if(!r.hut||r.lv!==1)continue;
      const [x,y,X,Y]=r.r,seed=x*45+Y*7.528;
      for(let wall=0;wall<3;wall++){
        const near=r.id==='hut9'&&wall===0,dir=wall===2?-1:1;
        const angle=(wall===1?0:PI*.5*dir)+(r.rot||0),W=wall===1?Y-y:X-x;
        const R=k=>H(seed+581*wall,k);
        function anchor(t,d,h){
          const [u,v]=wall===1?F.toW(r,X+d,y+t):F.toW(r,x+t,wall?y-d:Y+d);
          return [u,v,h];
        }
        const local=(s,d,h=0)=>{
          const q=anchor(s,d,0),g=height(q[0],q[1]);
          return g==null||g<-.84||g>.18?null:[q[0],q[1],g+h];
        };
        const open=(p,guard)=>p&&!F.MODS.some(q=>F.inMod(q,p[0],p[1],-guard))&&
            !F.ROOMS.some(q=>q!==r&&q.lv===1&&F.inRoom(q,p[0],p[1],-guard-.081));
        const points=near?32:14;
        for(let i=0;i<points;i++){
          const t=(i+.22+.666*R(i))*(W/points),depth=.394+.389*R(i+134)**2;
          const q=local(t,depth);
          if(!open(q,.152))continue;
          const [u,v,z]=q,k=i+32.48*wall+seed;
          // 植物从石与腐殖质的缝隙生根。土层外沿参差，贴地以后再盖碎石与落物。
          const a=.087+.132*R(56+i);
          const dark=skin(o.snow?'#b6b8a6':fall?'#6e5e3a':'#585539'),edge=skin(o.snow?'#d6d9cf':fall?'#987b49':'#8a9355');
          const up=[0,0,1],petal=R(8+i);
          const rim=[];
          for(let j=0;j<9;j++){
            const phase=j*TAU/9,l=a*(.806+.394*H(k,j));
            rim.push(local(t+1.41*l*cos(phase),max(.318,depth+.836*l*sin(phase)),.024));
          }
          for(let j=0;j<rim.length;j++){
            const A=rim[j],B=rim[(j+1)%rim.length];
            if(!A||!B)continue;
            m.triN([u,v,z+.066],A,B,up,up,up,dark,edge,edge,M.flat);
          }
          for(let j=1;j<(near?5:3);j++){
            const h=H(k,108+j),h1=H(k,14+j),b=.027+.064*H(k,j+19),a=angle+6.28*h;
            const x=u+.181*h1*cos(a),y=v+.181*h1*sin(a),g=height(x,y);
            if(g!=null&&Math.abs(g-z)<.18)m.ball(x,y,g+.044,b,b*(.737+h1*.5),o.snow?'#d2d9c4':h>.678?'#9c8c71':h>.41?'#7f754f':'#686742',M.flat,2,5,.122,k+j);
          }
          if(o.snow)continue;
          if(i%5!==1){
            const w=R(97-i),v=R(2*i+29);
            S.sprout(m,q,angle+(R(i-55)-.5)*.71,.312+.62*w,.338+.489*v,k,fall&&i%4===0?'dry':'shade');
          }
          if(petal<.226&&near)fern(m,[u,v,z+.066],angle+.572*petal,.27+.177*R(i),k,false);
          if(near&&i%6===3){
            const s=m.sway;m.sway=.066;
            for(let j=0;j<3;j++)blossom(m,u+cos(1.829*j)*.081,v+sin(1.829*j)*.094,z-.024,.697+.497*H(k,j),.082+.022*H(k+3,j),
              fall?'#d6aa5f':j===1?'#e7dca4':'#f3ecdb',k+j);
            m.sway=s;
          }
        }
        if(o.snow||(!near&&R(43)<.53))continue;
        // 攀援从两块石的拐缝长出，经过石台才靠上墙；新梢柔绿，老叶藏在梁子的背阴面。
        const reach=near?3.96:1.91+2.44*R(83);
        const side=near?W-.34:R(62)>.5?W-.239:.29;
        const foot=local(side,.449);
        if(!open(foot,.183))continue;
        const shoots=near?4:2;
        for(let b=0;b<shoots;b++){
          const l=b===0?reach:reach*(.236+.483*R(319+b));
          const n=Math.ceil(l/.272),k=31*b;
          const rhizome=(h,t)=>{
            const dx=(near?-1:side>W/2?-1:1)*t*(b%2?.71:.184);
            return side+dx+.077*sin(h*3.81+b)+.031*b;
          };
          let last=foot;
          for(let j=0;j<=n;j++){
            const t=(j+.45)/(n+.48),h=t*l,x=rhizome(h,t);
            const d=h<1?.415:h>3.25?.427:.311+.093*(1-min(1,(h-1)*1.7));
            const v=anchor(x,d,h);
            m.stem(last,v,.019,.014,t<.45?'#645033':'#6e7945',M.flat,4);last=v;
            const sideLeaf=(j%2===0)?1:-1;
            const w=(.089+.076*R(j+81+k))*(1-.37*t);
            const node=(a,g,q)=>anchor(x+sideLeaf*a*w,d+q*w,h+g*w*ZK);
            const tone=fall?(j%2?'#c49648':'#a56535'):t>.84?'#859447':R(j+k)>.48?'#546d3d':'#456742';
            const vein=tint(tone,1.344);
            const root=node(0,0,0),left=node(.378,.35,.43),right=node(.12,-.557,.39);
            const tip=node(.882,-.781,.688),mid=node(.39,-.202,.83);
            m.tri(root,left,mid,tint(tone,.881),M.leaf);
            m.tri(root,mid,right,tint(tone,.741),M.leaf);
            m.tri(mid,left,tip,tint(tone,1.052),M.leaf);
            m.tri(mid,tip,right,tone,M.leaf);
            m.tri(node(.045,.031,.119),node(.466,-.179,.851),node(.314,-.214,.809),vein,M.flat);
          }
        }
      }
    }
  }
  function wallBeds(m,o,height){
    const F=PP.FORT,L=PP.LIME;if(!F||!L)return;
    const {cos,sin,abs,min,max}=Math,fall=o.season==='autumn';
    for(const r of F.ROOMS){
      if(!r.pod||r.lv!==1||r.noShell)continue;
      const [u,v,rad]=r.c,outer=rad+.25,n=max(24,Math.round(rad*5));
      const rng=u*11.248+v*27.563;
      for(let i=0;i<n;i++){
        const a=i*TAU/n,b=(i+1)*TAU/n,t=(a+b)*.5;
        const key=rng+i*92.84,Hs=k=>H(key,k);
        const fore=r.id==='hall'&&sin(t)>.65;
        const wet=.37+.26*(1-cos(t))-.147*max(0,sin(t));
        if(!fore&&Hs(6)>wet+.032)continue;
        const place=(f,d,z)=>{
          const R=outer+d,U=u+R*(cos(a)*(1-f)+cos(b)*f),V=v+R*(sin(a)*(1-f)+sin(b)*f);
          return [U,V,z];
        };
        const free=(x,y,guard)=>{
          if(F.MODS.some(q=>F.inMod(q,x,y,-guard)))return false;
          if(F.ROOMS.some(q=>q!==r&&q.lv===1&&F.inRoom(q,x,y,-guard-.16)))return false;
          if(inPond(x,y,.48))return false;
          return true;
        };
        const [X,Y]=place(.5,.19);
        if(!free(X,Y,.13))continue;
        const ground=height(X,Y);
        if(ground==null||ground<-.7||ground>.13)continue;
        const side=place(.5,.02),walk=F.PASS.some(q=>q.lv===1&&q.r&&q.F==null&&side[0]>q.r[0]-.62&&side[1]>q.r[1]-.65&&side[0]<q.r[2]+.62&&side[1]<q.r[3]+.65);
        if(walk||r.id==='hall'&&abs(X-24)<1.74&&Y>40)continue;
        const clusters=fore?4:1+(Hs(6)<.236);
        for(let j=0;j<clusters;j++){
          const k=key+93.5*j,f=.106+.756*H(k,92);
          const d=.123+.053*H(k,47)+.165*j/clusters;
          const [x,y]=place(f,d),z=height(x,y);
          if(z==null||z<-.45||z>.15||!free(x,y,.094))continue;
          const old=m.sway;
          // 形状不对称的湿土和碎灰片把石座与草根压在一起。
          if(!o.snow){
            const rim=[];
            for(let i=0;i<8;i++){
              const q=TAU*i/8,c=.093+H(k,139+i)*.127;
              const [u,v]=place(f+cos(q)*c*1.28,d+sin(q)*c);
              const h=height(u,v);rim.push([u,v,(h??z)+.023]);
            }
            const base=fore?'#77734a':'#71664e',C=tint(base,.82);
            const N=[0,0,1];
            for(let i=0;i<8;i++){
              const A=rim[i],B=rim[(i+1)%8],D=tint('#8ba065',.81+H(k,i)*.27);
              m.triN([x,y,z+.051],A,B,N,N,N,C,D,D,0);
            }
          }
          if(H(k,51)>.23){
            const size=.058+H(k,74)*.068;
            const [u,v]=place(f-.054,d+.038);
            m.ball(u,v,z+.028,size,size*1.062,o.snow?'#dfdfce':H(k,48)>.58?'#76734b':'#86874d',M.rock,2,6,.093,k);
          }
          if(!o.snow||H(k,26)<.256){
            const scale=.314+.579*H(k,107);
            L.sprout(m,[x,y,z-.016],t,scale,scale*.916,k,o.snow||fall&&H(k,2)<.382?'dry':wet>.43?'shade':'sun');
          }
          m.sway=old;
          const gap=.29+.42*H(r.id.length+r.lv,i+4);
          if(j===0&&wet>.442&&!o.snow){
            // 砂浆缺口上长出的地钱与短小附生叶。底生阴面颜色偏冷。
            for(let l=0;l<(fore?12:5);l++){
              const h=.571+.025*sin(l*5.4)+H(k,145+l)*.06;
              const f=l<3?gap+.039*(H(k,286+l)-.5):.12+.776*H(k,l+484);
              const w=.012+H(k,l+736)*.027;
              const [u,v,Z]=place(f,.07,l<3?h+.305*l/3:h);
              m.ball(u,v,Z,w,w*1.59,l%3===0?'#687746':'#787c4a',M.leaf,2,5);
            }
            if(H(k,17)<.29||fore)L.sprout(m,place(gap,.067,.563),t,.283,.379,k+9,'shade');
          }
        }
      }
    }
  }
  // 斜坡上从根颈到雪线的一小块腐殖层。每个朝向分开求高度，外沿重新埋入地面。
  function fernSkirt(m,x,y,z,t,f,s,height,o) {
    const r=(.119+.137*H(s,834))*f,up=[0,0,1],mtrl=o.snow?M.snow:M.grass;
    const at=(a,w,h,q)=>({p:[a,w,h],q:-975-.5*q,c:soilColor(o,a,w)});
    const centre=at(x,y,z+.026*f,0);
    const side=(a,b,c)=>{
      if(!a||!b||!c)return;
      m.triN(a.p,b.p,c.p,up,up,up,a.c,b.c,c.c,mtrl);
      const i=m.w.length-3;
      m.w[i]=a.q;m.w[i+1]=b.q;m.w[i+2]=c.q;
    };
    const v=[];
    for(let i=0;i<11;i++){
      const k=t+i*TAU/11,d=r*(.916+.173*H(s,i+562)+.124*Math.cos(k));
      const dx=d*Math.cos(k),dy=d*Math.sin(k);
      const p=(a,rise)=>{
        const u=x+dx*a,w=y+dy*a,h=height(u,w);
        return h==null?null:at(u,w,h+rise*f,a/1.366);
      };
      const e=.571+.166*H(s,i+169);
      v.push([p(e,.009+.018*H(i,s)),p(1.366,-.006)]);
    }
    for(let i=0;i<v.length;i++){
      const [a,b]=v[i],[c,d]=v[(i+1)%v.length];
      side(centre,a,c);side(a,b,d);side(a,d,c);
    }
    // 被风带来的枯叶贴着融雪带。一侧向上卷，褐色边沿压回雪下。
    for(let i=0;i<2+s%3;i++){
      const a=t+2.23*i,dir=t+.762+.984*Math.sin(i*2.43+s),k=s*7+i;
      const u=x+r*.864*Math.cos(a),v=y+r*.728*Math.sin(a);
      const d=f*(.113+.085*H(k,37)),X=d*Math.cos(dir),Y=d*Math.sin(dir);
      const at=(l,w,b)=>{
        const a=u+l*X-w*Y,c=v+l*Y+w*X,h=height(a,c);
        return h==null?null:[a,c,h+d*b];
      };
      const A=at(-.443,0,-.12),B=at(.027,-.263,.361),C=at(.046,0,.228),
        D=at(-.046,.284,.169),E=at(.577,-.071,.06);
      if(!A||!B||!C||!D||!E)continue;
      const dry=mix3(g3.hex('#80503b'),g3.hex('#c2a365'),H(k,812));
      m.tri(A,B,C,tint(dry,.859),M.flat);m.tri(A,C,D,tint(dry,.754),M.flat);
      m.tri(C,B,E,tint(dry,1.134),M.flat);m.tri(C,E,D,dry,M.flat);
    }
  }
  function pierGarden(m,o,height,scatter) {
    const F=PP.FORT;
    if(!F?.MD?.dock)return;
    const beds=[
      [20.435,47.007],[21.201,46.279],[21.043,50.228],[20.336,51.246],[19.663,50.742],
      [18.716,51.467],[17.223,51.726],[16.111,51.462],[21.307,51.579],
      [26.683,46.527],[27.424,46.008],[27.761,47.136],[29.411,46.857],[30.822,47.512],
      [31.979,46.574],[32.667,45.359],[33.76,45.048],[34.189,46.387],[33.921,47.5],
      [26.694,51.697],[27.731,51.423],[28.665,51.054],[30.383,51.211],[32.022,51.24],
      [35.284,51.341],[36.502,51.194],[37.019,51.064],[38.958,47.992]
    ];
    const amber=o.season==='autumn',snow=o.snow;
    const ink=amber?['#c99352','#ebb872','#f3dbac']:o.season==='spring'?
      ['#ecb3b6','#deb4c6','#fff2d9']:['#b4a2ca','#8a88b7','#f7e5a7'];
    for(const [i,[a,b]] of beds.entries()){
      const phase=i*2.399,swatch=ink[i%3];
      for(let k=0;k<9;k++){
        const s=i*19+k,t=phase+2.399*k,w=.327*Math.sqrt(k);
        const x=a+w*Math.cos(t),y=b+w*.822*Math.sin(t),z=height(x,y);
        if(z==null||x>20.503&&y>47.029&&y<49.918&&x<22.5)continue;
        const fan=!(k%4),guard=fan?.524:.329;
        if(F.MODS.some(q=>F.inMod(q,x,y,-guard))||
          [F.RM.hall,F.RM.green,F.RM.hut9].some(r=>F.inRoom(r,x,y,-guard-.192)))continue;
        const f=.666+H(s,603)*.332,h=(1.434-.088*k)*f;
        if(!m){
          // 接驳台外是第二批独立的花圃。不能只避开石径花丛，转身时又踩入花坛。
          scatter(x,y,fan?.544*f:.288*f);
          continue;
        }
        if(fan){
          fernSkirt(m,x,y,z,t,f,s,height,o);
          fern(m,[x,y,z],t,.332*f,s,snow,height);
        }
        else if(!snow)blades(m,x,y,z-.039,h*.823,s,o);
        if(k%3===2||k===1||k===0){
          if(snow){
            if(k===2)blades(m,x,y,z-.056,.776*f,s,o);
          }else{
            const old=m.sway;m.sway=.072;
            blossom(m,x,y,z-.072,h+(k===0?.434:.221),.118*f,k===1?'#f3dfb8':swatch,s);
            m.sway=old;
          }
        }
      }
    }
  }
  function shoreWalk(m,o) {
    const rings=new Map();
    const strip=i=>{
      if(rings.has(i))return rings.get(i);
      const a=i*TAU/shoreN,edge=shorePoint(a);
      const inner=P(a,RAVINE.edge+(basR(a)-.68-RAVINE.edge)*8/9,GT);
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
    wallBeds(m,o,height);
    rainGarden(m,o,height);
    pierGarden(m,o,height);
    const colour=['#b1a180','#b2a081','#bfae91','#ada48c','#cbb698'];
    const step=(x,y,t,l,w,sd)=>{
      if(inPond(x,y,1))return;
      const pt=(a,b)=>{
        const dx=a*l,dy=b*w,u=x+Math.cos(t)*dx-Math.sin(t)*dy,v=y+Math.sin(t)*dx+Math.cos(t)*dy;
        return [u,v,height(u,v)];
      };
      // 断边、磨圆的踏面、地脚三级转折。每块石头的姿态和崩角都取自同一条轮廓。
      const shape=[[-1,-.46],[-.84,-.83],[-.52,-.97],[.26,-1],[.71,-.86],[1,-.54],[.976,.19],[.852,.75],[.57,1],[-.142,.93],[-.68,.98],[-.92,.59],[-.986,.13]];
      const bite=Math.floor(H(sd,384)*shape.length);
      const edge=shape.map(([a,b],j)=>{
        const k=j===bite?.864:.965;
        return pt(a*(k+.062*H(sd,j)),b*(k+.061*H(sd+9,j)));
      });
      if(edge.some(p=>p[2]==null)||height(x,y)==null)return;
      const bottom=edge.map(([u,v,z])=>[u,v,z-.089]);
      const toe=edge.map(([u,v,z],k)=>[u,v,z+.056+.033*H(k,sd+1)]);
      const lip=edge.map(([u,v,z],k)=>{
        const f=k===bite?.232:.046+.084*H(sd+5,k);
        return [u+(x-u)*f,v+(y-v)*f,z+.116+.021*H(k,sd+2)];
      });
      const near=edge.map(([u,v,z],k)=>{
        const f=.26+.141*H(sd+445,k);
        return [u+(x-u)*f,v+(y-v)*f,z+.154+.013*H(k,sd+41)];
      });
      const col=o.snow?sd%4?'#e2e3da':'#c7c6ba':colour[sd%colour.length];
      const mid=[x,y,height(x,y)+.155],up=[0,0,1];
      const face=o.snow?M.snow:M.stone,oldW=m.sway;
      if(!o.snow)m.sway=-62;
      const c=tint(col,.916),dark=tint(col,.741),light=tint(col,1.021);
      for(let i=0;i<edge.length;i++){
        const j=(i+1)%edge.length;
        const a=H(sd,i),b=H(sd,j);
        const A=mix3(dark,c,a),B=mix3(dark,c,b);
        m.quad(bottom[i],bottom[j],toe[j],toe[i],tint(col,.51+.12*a),M.rock);
        m.quad(toe[i],toe[j],lip[j],lip[i],tint(col,.709+.198*H(sd+1,i)),face);
        m.triN(lip[i],lip[j],near[j],up,up,up,A,B,c,face);
        m.triN(lip[i],near[j],near[i],up,up,up,A,c,c,face);
        m.triN(near[i],near[j],mid,up,up,up,c,c,light,face);
        if(i%4===0&&H(i,sd+7)>.41){
          const a=mix3(lip[i],lip[j],.47),b=mix3(lip[i],lip[j],.52);
          const tip=mix3(near[i],near[j],.47);
          for(const p of [a,b,tip])p[2]+=.012;
          m.tri(a,b,tip,tint(col,.675),M.flat);
        }
        if(!o.snow&&i===bite&&H(sd,31)<.63){
          const a=toe[i],b=toe[j],u=a[0]*.46+b[0]*.54,v=a[1]*.46+b[1]*.54;
          const gx=u+.102*(u-x),gy=v+.102*(v-y),gz=height(gx,gy);
          if(gz!=null&&!overDeck(gx,gy,.036))PP.LIME?.sprout(m,[gx,gy,gz-.013],Math.atan2(v-y,u-x),.242,.328,sd,'sun');
        }
      }
      m.sway=oldW;
    };
    // 西侧石阶的每个边角都落在草坡上。与木板留缝，避免接缝处的草皮穿过石面。
    step(21.794,48.407,.018,.381,.998,736);
    step(21.016,48.419,-.091,.38,.846,737);
    step(20.268,48.247,.181,.377,.704,738);
    step(19.596,47.932,.358,.311,.58,741);
    let serial=0;
    for(let i=1;i<SHORE_PATH.length;i++){
      const [a,b]=SHORE_PATH[i-1],[x,y]=SHORE_PATH[i],L=Math.hypot(x-a,y-b);
      if(L>7||i>=7&&i<=16)continue;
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
          if(k%3===2)blades(m,x,y,z-.062,h*.68,id,o);
          continue;
        }
        if(k===1||k===4)fern(m,[x,y,z],t,.53+.36*H(id,91),id,false);
        else blades(m,x,y,z-.047,h*.762,id,o);
        if(k%2===0){
          const sw=m.sway;m.sway=.092;
          blossom(m,x,y,z-.076,h,.172+.067*H(sd,k+7),palette[sd%3],id);
          m.sway=sw;
        }
      }
    }
  }
  // 两侧不修直。主街用三列错缝的青灰长石，花房与北岸越往草里走
  // 接缝越宽。每块石头都有埋在土里的侧面、有坡度的磨边和自己的缺角。
  // 沿相邻路段夹角的平分线定横断面。曲线两侧的石匠共同放一条墨线，
  // 路变窄时分缝跟着走，拐角处也不会有两块为追随地形而旋转对穿的石头。
  function yardCourse(way){
    const {pts,w,seed,key}=way,axis=[],marine=['gate','fly','pier'].includes(key),main=key==='gate';
    let length=0;
    for(let i=1;i<pts.length;i++){
      const [x,y]=pts[i-1],[a,b]=pts[i],d=Math.hypot(a-x,b-y);
      axis.push({x,y,dx:(a-x)/d,dy:(b-y)/d,t:Math.atan2(b-y,a-x),d,s:length});
      length+=d;
    }
    const corners=pts.map((p,i)=>{
      const a=axis[Math.max(0,i-1)],b=axis[Math.min(axis.length-1,i)];
      const den=Math.max(1.378,1+a.dx*b.dx+a.dy*b.dy);
      return [-(a.dy+b.dy)/den,(a.dx+b.dx)/den];
    });
    function at(x,y=0){
      let j=0;
      while(j<axis.length-1&&x>=axis[j].s+axis[j].d)j++;
      const p=axis[j],d=x-p.s,f=d/p.d,s=corners[j],t=corners[j+1];
      return [p.x+p.dx*d+y*(s[0]+(t[0]-s[0])*f),p.y+p.dy*d+y*(s[1]+(t[1]-s[1])*f),p.t];
    }
    const plank=(a,b)=>at(a,w*b+.048*Math.sin(2.585*a+seed+b*.623)+.023*Math.cos(4.19*a-seed+b));
    return {key,main,marine,at,plank,w,length,seed};
  }
  // 相邻巷口留出缝宽，一块块按先后搭接。只切新石，已铺的主路保持完整。
  // 栈道的木台也参与放样。第一排板材前让出一条细缝，斜巷的尖角沿斜边切齐。
  function pierEdges(){
    return (PP.FORT?.MODS||[]).map(q=>{
      const poly=q.poly;
      const xs=poly.map(p=>p[0]),ys=poly.map(p=>p[1]);
      const w=Math.max(...xs)-Math.min(...xs),h=Math.max(...ys)-Math.min(...ys);
      const edge=poly.map(([a,b],i)=>{
        const [c,d]=poly[(i+1)%poly.length],u=c-a,v=d-b,l=Math.hypot(u,v);
        return (x,y)=>((x-a)*v-(y-b)*u)/l-.042;
      });
      return {x:Math.min(...xs)+w/2,y:Math.min(...ys)+h/2,w:w/2+1.26,h:h/2+1.26,edge};
    });
  }
  function dressFlag(poly,laid){
    const center=points=>points.reduce((a,p)=>[a[0]+p[0]/points.length,a[1]+p[1]/points.length],[0,0]);
    const [x,y]=center(poly);
    for(const old of laid){
      if(Math.abs(old.x-x)>(old.w||2.1)||Math.abs(old.y-y)>(old.h||2.1))continue;
      const pieces=old.edge;
      let gap=-Infinity,keep;
      for(const side of pieces){
        const q=side(x,y);
        if(q>gap){gap=q;keep=side;}
      }
      if(gap>1.34)continue;
      if(pieces.some(d=>poly.every(p=>d(p[0],p[1])>=-.00001)))continue;
      const next=[];
      for(let i=0;i<poly.length;i++){
        const a=poly[i],b=poly[(i+1)%poly.length],A=keep(a[0],a[1]),B=keep(b[0],b[1]);
        if(A>=0)next.push(a);
        if(A*B<0)next.push([a[0]+(b[0]-a[0])*A/(A-B),a[1]+(b[1]-a[1])*A/(A-B)]);
      }
      if(next.length<3)return;
      poly=next;
    }
    poly=poly.filter((p,i)=>{
      const q=poly[(i+1)%poly.length];
      return Math.hypot(q[0]-p[0],q[1]-p[1])>.018;
    });
    if(poly.length<3)return;
    const [X,Y]=center(poly),edge=[];
    let area=0;
    for(let i=0;i<poly.length;i++){
      const [a,b]=poly[i],[c,d]=poly[(i+1)%poly.length],u=c-a,v=d-b,l=Math.hypot(u,v);
      if(u*(Y-b)-v*(X-a)<.0002)return;
      area+=a*d-b*c;
      edge.push((x,y)=>((x-a)*v-(y-b)*u)/l-.016);
    }
    if(area<.099)return;
    laid.push({x:X,y:Y,edge});
    return {x:X,y:Y,poly};
  }
  function yardFlags(road,laid,place){
    const {key,seed,main,length,plank}=road;
    // 门厅至东桥的石路可并行。散步小路大小石相间，窄处用整石，间或有一块劈成两半。
    const lanes=main?3:key==='fly'||key==='spring'?2:1;
    for(let lane=0;lane<lanes;lane++){
      const pitch=length/Math.ceil(length/(main?.956:lanes===2?.75:.767));
      let s=0,j=0;
      while(s<length-.082){
        const sd=seed*43+lane*719+j*11;
        let step=pitch*(j===0&&lane%2?.563:.75+.464*H(sd,11));
        if(length-s-step<.434)step=length-s;
        const pieces=lanes===1&&step>.51&&H(sd,15)>.47?2:1;
        const split=.305+.39*H(sd,66);
        for(let k=0;k<pieces;k++){
          const a=(lane+(k?split:0))/lanes*2-1,b=(lane+(k+1===pieces?1:split))/lanes*2-1;
          const h=sd+k*31;
          const pad=(main?.015:.023)+.019*H(h,31);
          const start=s+pad,stop=s+step-pad,near=a+(main?.026:.04),far=b-(main?.026:.04);
          const length0=stop-start,width0=far-near;
          if(length0<.137||width0<.172)continue;
          const offset=main?.126:.229;
          const p=(u,v)=>plank(start+u*length0,near+v*width0);
          const F=i=>.034+offset*H(h,i);
          const spec=[[F(1),0],[1-F(2),0],[1,F(3)],[1,1-F(4)],[1-F(5),1],[F(6),1],[0,1-F(7)],[0,F(8)]];
          const points=spec.map(([u,v])=>p(u,v).slice(0,2));
          const flag=dressFlag(points,laid);
          if(flag)place(flag,h,main&&s>length-1.315?.14:key==='fly'&&s>length-1.201?.106:0);
        }
        s+=step;j++;
      }
    }
  }
  function pathBedding(m,road,snow,rust){
    const {w,at,length,seed}=road,n=Math.ceil(length/.323),N=[0,0,1];
    let previous;
    for(let i=0;i<=n;i++){
      const s=length*i/n,bulge=H(seed,i*51)-.5,skew=H(i+54,seed)-.5;
      const samples=[-w-.314-.229*bulge,-w-.073,-w+.123,w-.124,w+.082,w+.341+.268*skew];
      const crust=snow?'#e0e6e2':rust?'#9b956b':'#82905e';
      const earth=snow?'#9aaca0':rust?'#7f6a4d':'#7c745d';
      const palette=[crust,crust,earth,earth,crust,crust];
      const span=samples.map((v,j)=>{
        const edge=j===0||j===5,mid=j===2||j===3;
        const h=GT+(edge?-.024:mid?.081:.034)+.02*H(seed+j,i*41);
        const p=at(s,v);
        return {p:[p[0],p[1],h],c:tint(palette[j],.834+.23*H(seed+j,i*17))};
      });
      if(previous)for(let j=0;j+1<span.length;j++){
        const a=previous[j],b=span[j],c=span[j+1],d=previous[j+1],mat=snow?M.snow:j===2?M.soil:M.grass;
        m.triN(a.p,b.p,d.p,N,N,N,a.c,b.c,d.c,mat);
        m.triN(b.p,c.p,d.p,N,N,N,b.c,c.c,d.c,mat);
      }
      previous=span;
    }
  }
  function laidFlag(m,road,flag,seed,rise,snow,rust){
    const {x,y,poly}=flag;
    const base=H(seed,233),wear=H(seed,54),hue=H(seed,47),shore=road.marine;
    const drop=shore?.018:.031;
    const axis=(wear-.5)*.044,slant=(base-.5)*.053;
    const z=.043+base*.034+.015*hue+rise;
    const level=(u,v)=>z+(u-x)*axis+(v-y)*slant;
    const color=snow&&hue<.588?'#d9e4e6':shore?(hue<.333?'#9ea59a':hue<.71?'#b2ad9f':'#b5b59e'):
      hue<.174?'#939b91':hue<.427?'#b1b09a':hue<.657?'#aaa28a':'#a5a295';
    const tone=tint(color,.941+.092*wear);
    const up=unit(-axis*2.45,-slant*2.45,1),ctr=[x,y,z];
    const rim=poly.map(([a,b])=>{
      const f=Math.min(.172,(drop+.009)/Math.hypot(a-x,b-y)),u=a+(x-a)*f,v=b+(y-b)*f;
      return [u,v,level(u,v)];
    });
    const edge=poly.map(([a,b])=>[a,b,level(a,b)-.058]);
    const foot=poly.map(([a,b])=>[a,b,GT-.084]);
    const dark=tint(tone,.622),sun=tint(tone,1.038);
    for(let i=0;i<poly.length;i++){
      const j=(i+1)%poly.length;
      m.quad(foot[i],foot[j],edge[j],edge[i],dark,M.stone);
      m.quad(edge[i],edge[j],rim[j],rim[i],tint(tone,.89+.192*H(seed,i*4)),M.stone);
      const a=rim[i],b=rim[j];
      m.triN(a,b,ctr,up,up,up,tint(tone,.89+.108*H(seed,i)),tint(tone,.89+.108*H(seed,j)),sun,M.stone);
    }
    const slip=(p,q,t,w)=>{
      const a=p[0]+t*(q[0]-p[0])-w*(q[1]-p[1]),b=p[1]+t*(q[1]-p[1])+w*(q[0]-p[0]);
      return [a,b,level(a,b)+.0071];
    };
    if(wear>.673&&rim.length>=5){
      const a=rim[0],b=rim[Math.floor(rim.length*.55)];
      const s=(t,j)=>slip(a,b,t,j);
      m.quad(s(0,0),s(.15,.047),s(.161,.061),s(.024,.022),'#666454',M.flat);
      m.tri(s(.151,.047),s(.154,.062),s(.273,.011),'#77736a',M.flat);
      m.tri(s(.162,.043),s(.198,.051),s(.216,.124),'#7f7e70',M.flat);
    }
    if(hue>.531&&rim.length>=5&&!snow){
      // 雨后缝里有沿裂面漫入的地衣。局部添几处留白的砂眼。
      const a=rim[1],b=rim[2],e=rim[3],base=mix3(a,b,.41);
      const moss=rust?'#89834a':'#74834e';
      const p=(u,v)=>slip(u===0?a:mix3(b,e,u),ctr,v,0);
      m.tri(slip(base,ctr,.064,0),p(.16,.273),p(.53,.05),moss,M.flat);
      m.tri(p(.36,.057),p(.67,.189),p(.975,.057),tint(moss,.844),M.flat);
      for(let j=0;j<3;j++){
        const f=.286+.413*H(seed,j+23),q=slip(mix3(e,base,H(seed,j+17)),ctr,f,0);
        const d=.009+.022*H(seed,j+4);
        m.tri(q,[q[0]+d,q[1],q[2]],[q[0],q[1]+d*.77,q[2]],j===1?dark:sun,M.flat);
      }
    }
  }
  // 石缝里的匍匐百里香、车前和一两支风铃草。颜色和开花期以一丛为单位，
  // 苔衣沿阴面散开，细叶才会受风。下半截花茎埋在地表里。
  function vergeHerb(m,o,x,y,along,seed,scale,mode){
    const shade=o.season==='autumn',cold=o.season==='winter'||o.snow;
    const N=[0,0,1],a=along+.37*Math.sin(seed),c=Math.cos(a),s=Math.sin(a);
    const p=(u,v,z)=>[x+scale*(c*u-s*v),y+scale*(s*u+c*v),GT+scale*z];
    const dark=shade?'#6a6441':'#40593c',root=shade?'#8d7b4a':'#597449';
    const lit=shade?'#bc9359':mode?'#88a05e':'#799562';
    const n=7+Math.floor(H(seed,611)*3),rib=tint(lit,1.113);
    const deep=o.snow?'#bbc5bd':shade?'#786f4c':'#5a6948';
    let prev;
    for(let i=0;i<=9;i++){
      const theta=i*TAU/9,q=p(Math.cos(theta)*(.347+.158*H(seed,i%9)),Math.sin(theta)*(.211+.133*H(seed+1,i%9)),.018+.037*H(seed,i%9));
      if(i>0)m.triN(p(.043,-.026,.137),prev,q,N,N,N,root,deep,deep,M.moss);
      prev=q;
    }
    const b=m.sway;
    m.sway=.036;
    for(let i=0;i<n;i++){
      const t=seed+i*2.4,dx=Math.cos(t),dy=Math.sin(t),f=H(seed,20+i),r=.234+.259*f;
      const z=.215+.296*H(i,seed+6),w=.052+.057*H(i,seed);
      const q=(h,v,u)=>p(dx*r*h-dy*v*w,dy*r*.881*h+dx*v*w,u*z);
      const foot=q(.027,.138,.078),A=q(.512,-.866,.782),B=q(.523,1,.716),mid=q(.591,.061,.942);
      const tip=q(.993,.027,.64+.71*(1-f));
      const l=unit(dx*.42-dy*.56,dx*.54+dy*.39,.714),r0=unit(dx*.15+dy*.56,dy*.18-dx*.55,.851);
      const leaf=tint(lit,.88+.126*H(seed,i));
      m.triN(foot,A,mid,N,l,N,dark,leaf,rib,M.leaf);
      m.triN(A,tip,mid,l,N,N,leaf,lit,rib,M.leaf);
      m.triN(foot,mid,B,N,N,r0,dark,rib,root,M.leaf);
      m.triN(mid,tip,B,N,N,r0,rib,lit,root,M.leaf);
    }
    if(!mode||cold){m.sway=b;return;}
    const warm=mode===1;
    if(warm){
      const n=2+(H(seed,42)>.472?1:0);
      for(let i=0;i<n;i++){
        const d=p((i-1)*.217,.155*Math.sin(i*2.4+seed),.058);
        blossom(m,...d,.497+.477*H(seed,i),.121+.048*H(i,seed)*scale,i%2?'#eddfbc':'#fff0cf',seed+3*i,true);
      }
    }else{
      const foot=p(0,0,0),mid=p(.086,.027,.647),top=p(.024,-.064,1.217),stem='#657951';
      m.stem(foot,mid,.019,.011,root,M.leaf,3);
      m.stem(mid,top,.011,.009,stem,M.leaf,3);
      const purple=shade?'#9e806e':'#8583aa',edge=shade?'#c69f76':'#c8bfdf';
      for(let i=0;i<3;i++){
        const f=i*.334+.303,anchor=mix3(mid,top,f),t=a+seed+i*2.637,dx=Math.cos(t),dy=Math.sin(t);
        const q=(r,u,z)=>[anchor[0]+dx*r-dy*u,anchor[1]+dy*r+dx*u,anchor[2]+z];
        const base=q(.126,0,.082),end=q(.206,0,-.021);
        m.stem(anchor,base,.012,.011,stem,M.leaf,3);
        const dot=(a,j,h,r)=>q(a,r*Math.cos(j*TAU/6),h+r*Math.sin(j*TAU/6));
        for(let j=0;j<6;j++){
          const c0=dot(.204,j,.013,.078),c1=dot(.204,j+1,.013,.078),V=j%2===0?.024:.005;
          const l0=dot(.316+V,j,-.097,.129),l1=dot(.345-V,j+1,-.097,.129);
          m.tri(base,c1,c0,stem,M.leaf);
          m.triN(c0,c1,l0,N,N,N,purple,purple,edge,M.leaf);
          m.triN(c1,l1,l0,N,N,N,purple,edge,edge,M.leaf);
          m.tri(end,c0,c1,'#695983',M.leaf);
        }
      }
    }
    m.sway=b;
  }
  // 路缘花木来自同一批位置。建岛时输出网格，首次为伙伴找落脚点时只列根位和花冠。
  // 使用暖季范围，换季和刷材质不改变落点，冬天少几丛草也不会让春天的花重新穿脚。
  let vergeIndex;
  function vergeClear(u,v,r){
    const g=4,key=(x,y)=>x+y*64;
    if(!vergeIndex){
      const bins=new Map();
      const list=(x,y,r)=>{
        const b=key(Math.floor(x/g),Math.floor(y/g));
        let slot=bins.get(b);if(!slot)bins.set(b,slot=[]);
        slot.push({x,y,r});
      };
      causeways(null,{season:'summer'},(x,y,s,k)=>list(x,y,k===2?.414+.111*s:k===1?.217*s+.214:.451*s));
      pierGarden(null,{season:'summer'},()=>GT,list);
      vergeIndex=bins;
    }
    const a=Math.floor((u-r-.6)/g),b=Math.floor((u+r+.6)/g);
    const c=Math.floor((v-r-.6)/g),d=Math.floor((v+r+.6)/g);
    for(let i=a;i<=b;i++)for(let j=c;j<=d;j++){
      const near=vergeIndex.get(key(i,j));
      if(near)for(const t of near)if((t.x-u)**2+(t.y-v)**2<(t.r+r)**2)return false;
    }
    return true;
  }
  function causeways(m,o,record){
    const snow=!!o.snow,rust=o.season==='autumn',cold=o.season==='winter'||snow;
    const old=m?.sway,laid=m&&pierEdges();
    for(const way of paved){
      if(way.key==='spring')continue;
      const road=yardCourse(way);
      const {key,at,w,main,seed,length}=road;
      if(m){
        pathBedding(m,road,snow,rust);
        yardFlags(road,laid,(flag,sd,rise)=>laidFlag(m,road,flag,sd,rise,snow,rust));
      }
      // 水沟在树下和屋前收头。路边既留踏入草地的缺口，也留出栽花和种蕨草的湿处。
      for(const sign of [-1,1]){
        const n=Math.round(length/(main?.618:.517)),step=length/n;
        for(let i=0;i<n;i++){
          const sd=seed*113+sign*(i+531),r=H(sd,2);
          const dist=(i+.152+.684*H(sd,111))*step;
          const [x,y,t]=at(dist,sign*(w+.14+.201*r));
          const [theta,rr]=polar(x,y);
          if(inPond(x,y,.691)||rr>rimR(theta)-.607||rr<11.81)continue;
          if(PP.FORT?.ROOMS.some(q=>q.lv===1&&PP.FORT.inRoom(q,x,y,-.355)))continue;
          const [u,v]=at(dist,sign*(w+.093));
          if(m&&r>.395&&main&&dist<length-1.352&&dist>.76){
            const C=Math.cos(t),S=Math.sin(t),q=(x,y,z)=>[u+x*C-y*S,v+x*S+y*C,z];
            const l=step*.446;
            const left=(d,z)=>q(d*l,-.082,z),right=(d,z)=>q(d*l,.082,z);
            const A=right(-1,.094),B=right(1,.12),D=left(-1,.125),E=left(1,.068);
            m.quad(A,B,E,D,'#899186',M.stone);
            m.quad(right(-1,GT-.06),right(1,GT-.06),B,A,'#6d7d72',M.stone);
            m.quad(left(-1,GT-.06),left(1,GT-.06),E,D,'#8d917a',M.stone);
          }
          const damp=H(Math.floor(dist*.566)+sign*78,seed+57),bloom=H(Math.floor(dist*.284)+sign*83,seed+91);
          if(!main&&(overDeck(x,y,-.236)||PP.FORT?.MODS.some(q=>PP.FORT.inMod(q,x,y,-.261))))continue;
          // 留下脚步经常跨过的空地。水汽在墙脚一段一段积聚，边缘退成细叶。
          if(damp<.196||r<.142)continue;
          const color=cold?'#d8e7e6':rust?'#8c7e53':r>.71?'#708956':'#587452';
          if(cold||r<.258){
            if(m)mound(m,x,y,GT-.097,.163+r*.198,.177+r*.12,.159+r*.097,color,cold?M.snow:M.moss,sd,6);
            continue;
          }
          const room=PP.FORT?.ROOMS.some(q=>q.lv===1&&PP.FORT.inRoom(q,x,y,-.875));
          if(damp>.336&&r>.416&&dist<length-.314){
            const mode=bloom<.237||r<.537?0:bloom<.708?1:2;
            const scale=.544+.352*r+(room?-.123:.1);
            if(m)vergeHerb(m,o,x,y,t,sd,scale,mode);
            else record(x,y,scale,mode);
          }else{
            if(m)blades(m,x,y,GT-.015,.306+r*.517,sd,o);
          }
          // 一部分空坪里沿草根放出弯斜的须叶，不再给整条路等距排花盆。
          if(!room&&r>.663&&damp>.389){
            const p=at(dist+.354*sign,sign*(w+.328+.476*damp));
            const [a,R]=polar(...p);
            if(R>11.845&&R<rimR(a)-.664&&!overDeck(p[0],p[1],-.238)&&!PP.FORT?.MODS.some(q=>PP.FORT.inMod(q,p[0],p[1],-.328))&&!inPond(p[0],p[1],.642)&&
                !PP.FORT?.ROOMS.some(q=>q.lv===1&&PP.FORT.inRoom(q,p[0],p[1],-.388))){
              if(m)blades(m,p[0],p[1],GT-.028,.54+.573*H(sd,946),sd+196,o);
              if(damp>.68){
                const scale=.523+.468*H(sd,97);
                if(m)vergeHerb(m,o,p[0],p[1],t+.268,sd+752,scale,0);
                else record(p[0],p[1],scale,0);
              }
            }
          }
        }
      }
    }
    if(m)m.sway=old;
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
      const t=i*TAU/shoreN,start=P(t,RAVINE.edge,GT),end=shorePoint(t);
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
        const {u0,u1,v0,v1}=patch;
        if(poly.every(q=>q[0]<=u0)||poly.every(q=>q[0]>=u1)||poly.every(q=>q[1]<=v0)||poly.every(q=>q[1]>=v1))paint(poly);
        else {
          paint(clip(poly,0,u0,-1));paint(clip(poly,0,u1,1));
          const middle=clip(clip(poly,0,u0,1),0,u1,-1);
          paint(clip(middle,1,v0,-1));paint(clip(middle,1,v1,1));
        }
      }
    }
    shoreWalk(m,o);
    causeways(m,o);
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
  function blossom(m,x,y,z,h,r,col,sd,garden=false){
    if(garden||h>.1&&r<=.187&&y>40){
      const t=sd*1.91,dx=Math.cos(t),dy=Math.sin(t);
      const q=(u,v,f)=>[x+r*(dx*u-dy*v),y+r*(dy*u+dx*v),z+f*h];
      const a=q(.027,0,.516),B=q(.381,.147,1);
      m.stem([x,y,z],a,.011,.009,'#516b40',M.leaf,3);
      m.stem(a,B,.01,.006,'#658847',M.leaf,3);
      for(const s of [-1,1]){
        const end=q(.423,1.242*s,.35+s*.173);
        m.tri(a,q(.029,.785*s,.54),end,'#75954a',M.leaf);
        m.tri(a,end,q(.645,.83*s,.598),'#5e7b3e',M.leaf);
      }
      const n=5+Math.floor(H(sd,12)*3),top=tint(col,1.027),bud=tint(col,.764);
      for(let i=0;i<n;i++){
        const theta=i*TAU/n+t,scale=.684+.308*H(sd,i);
        const p=(u,v,m)=>[B[0]+r*scale*(Math.cos(theta)*u-Math.sin(theta)*v),B[1]+r*scale*(Math.sin(theta)*u+Math.cos(theta)*v),
          B[2]+r*(m+.493*u*Math.cos(theta-.76))];
        const A=p(.088,.061,.026),C=p(.671,-.361,.348),D=p(.971,-.151,.468),E=p(1.021,.131,.498),F=p(.687,.356,.24);
        const up=[0,0,1],shade=unit(.441*dx,.4*dy,.69);
        m.triN(A,C,D,up,shade,up,bud,col,top,M.leaf);
        m.triN(A,D,E,up,up,up,bud,top,col,M.leaf);
        m.triN(A,E,F,up,up,shade,bud,col,top,M.leaf);
        m.tri([B[0],B[1],B[2]+r*.453],p(.26,-.174,.213),p(.26,.176,.22),'#dc963c',M.flat);
      }
      return;
    }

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
  const FROG_PADS=[[22.03,2.67],[28.19,2],[28.24,6.29]];
  // 椭圆睡莲沿叶脉内收。缺口只切到外圈，轻微翘起的边缘不会穿过青蛙的趾端。
  function lilyPad(m,x,y,z,r,t,col,occupied=false){
    const n=31,center=[x,y,z],up=[0,0,1],base=tint(col,.809);
    const rim=Array.from({length:n+1},(_,i)=>{
      const a=.089+(TAU-.178)*i/n,b=a+t;
      const l=(.964+.028*Math.cos(3*a+.41)+.014*Math.sin(11*a+t)-.31*Math.exp(-Math.min(i,n-i)*2.193))*r;
      const u=Math.cos(a)*l,v=Math.sin(a)*l*.927;
      const d=u*Math.cos(t)-v*Math.sin(t),e=u*Math.sin(t)+v*Math.cos(t);
      const f=Math.sin(3*a+.48+t)+.42*Math.cos(7*a-.44);
      const edge=.031+.021*f;
      // 青蛙压平内盘，波浪只带起脚外的卷边。缺口侧叶径最小，不能从名义半径推算受压区。
      const lift=(rho,height)=>occupied?height*Math.max(0,Math.min(1,(rho*Math.hypot(d,e)-.429)/.16)):height;
      const core=occupied?.792:.62;
      return {a:[x+core*d,y+core*e,z+lift(core,.004)],
        b:[x+.918*d,y+.918*e,z+lift(.918,.01+.271*edge)],c:[x+d,y+e,z+lift(1,edge)],
        n:unit(-.19*Math.cos(b),-.19*Math.sin(b),1),color:tint(col,.964+.076*f)};
    });
    for(let i=0;i<n;i++){
      const A=rim[i],B=rim[i+1],U=A.color,V=B.color;
      const a=tint(U,1.094),b=tint(V,1.094),q=tint(U,1.23),s=tint(V,1.23);
      m.triN(center,A.a,B.a,up,up,up,base,U,V,M.leaf);
      m.triN(A.a,A.b,B.b,up,A.n,B.n,U,a,b,M.leaf);
      m.triN(A.a,B.b,B.a,up,B.n,up,U,b,V,M.leaf);
      m.triN(A.b,A.c,B.c,A.n,A.n,B.n,a,q,s,M.leaf);
      m.triN(A.b,B.c,B.b,A.n,B.n,B.n,a,s,b,M.leaf);
      if(i%2===0){
        const bn=mix3(A.b,B.b,.112);bn[2]+=occupied?.0016:.003;
        const top=[x,y,z+(occupied?.0013:.006)];
        const vein=mix3(U,g3.hex('#e7d18d'),.286);
        m.triN(top,bn,[...A.b.slice(0,2),A.b[2]+(occupied?.0017:.004)],up,up,up,vein,vein,a,M.leaf);
        if(i%4===0){
          const root=mix3(top,bn,.62),q=mix3(A.b,B.b,.885);q[2]+=occupied?.0014:.005;
          m.tri(root,q,mix3(q,bn,.109),tint(vein,.922),M.leaf);
        }
      }
    }
  }
  // 青蛙和叶片同帧共用水线。中部平展，趾底比角色原点低约 0.0025 格。
  function drawFrogPad(m,x,y,wl,t,yaw) {
    const z=wl+.056+.024*Math.sin(t*1.47+x*.84+y*.46);
    lilyPad(m,x,y,z,.583,yaw+1.639,'#65995d',true);
    return z+.00157;
  }
  function lily(m,x,y,z,r,t,light){
    // 基部呈杯形，花瓣逐轮收拢。顺着中肋起伏，边缘背光的一侧偏透粉。
    const up=[0,0,1],pale=light?'#fff9d9':'#f9cbbf',honey='#ffcf62';
    for(let j=0;j<3;j++)for(let i=0;i<8-j;i++){
      const sd=i+19*j+67*t,d=t+(i+j*.47)*TAU/(8-j)+.162*H(sd,62);
      const length=r*(1.024-.194*j)*(.931+.127*H(sd,259));
      const height=r*(.626+j*.312+.406*H(sd,76));
      const width=r*(.238-.037*j)*(.847+.314*H(sd,38));
      const base=j===0?(light?'#be8565':'#a4485b'):j===1?(light?'#eab879':'#ca6874'):'#e99553';
      const tip=mix3(g3.hex(pale),g3.hex('#fff9e5'),.129+j*.278);
      const fold=q=>{
        const u=q*.982+.053,v=.094+.779*Math.sin(q*Math.PI*.936);
        const w=width*v,L=u*length,a=d+.117*q*(H(sd,4)-.5);
        const edge=s=>{
          const pt=radial(x,y,a,L,z+height*q*(.428+.572*q)+.433*w*s*s+.021*j);
          const p=radial(pt[0],pt[1],a+1.571,w*s,pt[2]);
          const n=unit(-Math.cos(a)*(.183+.47*q)+.42*s*Math.sin(a),-Math.sin(a)*(.183+.47*q)-.42*s*Math.cos(a),.831);
          return {p,n,c:tint(mix3(g3.hex(base),tip,Math.sqrt(q)),1.-Math.abs(s)*.058)};
        };
        return [-1,0,1].map(edge);
      };
      const tri=(a,b,c)=>m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,M.flat);
      let A=fold(0);
      for(const e of [.28,.624,.852,1]){
        const B=fold(e);
        for(let k=0;k<2;k++){tri(A[k],A[k+1],B[k+1]);tri(A[k],B[k+1],B[k])}
        A=B;
      }
    }
    lathe(m,x,y,[[z,.064,'#cc7032',M.flat],[z+.49*r,.052,honey,M.flat],[z+.667*r,0]],8,t);
    for(let i=0;i<16;i++){
      const a=t+TAU*i/16,z1=z+r*(.671+.122*H(i,17+t));
      const A=radial(x,y,a,.081*r,z+.162*r),B=radial(x,y,a+.23,.253*r,z1);
      const L=radial(B[0],B[1],a+1.57,.048*r,z1-.023),R=radial(B[0],B[1],a-1.57,.048*r,z1-.026);
      m.triN(A,L,R,up,up,up,'#dd822c',honey,'#f2b043',M.flat);
      m.tri(B,R,L,'#ffe6a2',M.flat);
    }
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
          if(!frost){
            if(!spring&&k===3){
              const colors=autumn?reds:greens;
              PP.BOTANY.crown(m,f,.784+.45*H(96,sd),a+.153,sd+447,
                tint(colors[0],.758),tint(colors[2],1.),tint(colors.at(-1),1.13),5,.19);
            }else for(let u=0;u<(spring?3:4);u++)leaf(f,a,u,sd);
          }
          if(frost||spring&&sd%2===0)flower(f,Math.sin(a*k+sd)*1.51,.099+.082*H(37,sd),sd);
        }
        m.sway=sw;
      }
    }
  }
  // 水蚀凹壁下有空腔，涨水线与露出的泥岩面由相邻的同一条岸线生成。
  function springBank(m,o){
    const snow=!!o.snow,cold=snow||o.season==='autumn',earth=snow?'#d9e3e2':cold?'#796252':'#6b5b49';
    const [cx,cy]=inlet,up=[0,0,1],rock=M.rock;
    const strip=(L,R,j,mat)=>{
      const a=L[j],b=L[j+1],c=R[j+1],d=R[j];
      const save=m.sway;
      if(mat===rock)m.sway=-995;else if(mat===M.soil||mat===M.snow)m.sway=-994;
      const tri=(l,r,s)=>m.triN(l.p,r.p,s.p,l.n,r.n,s.n,l.c,r.c,s.c,mat);
      tri(a,b,c);tri(a,c,d);m.sway=save;
    };
    const parts=SHORE.map(([x,y],i)=>{
      const a=Math.atan2(y-cy,x-cx),ca=Math.cos(a),sa=Math.sin(a);
      // 正东方的端点与泉心同纬。平行分量不参与射线求交。
      const w=Math.min(Math.abs(ca)<1e-9?Infinity:(ca>0?patch.u1-x:patch.u0-x)/ca,
        Math.abs(sa)<1e-9?Infinity:(sa>0?patch.v1-y:patch.v0-y)/sa);
      const rough=.11*Math.sin(7*a)+.071*Math.sin(18*a)+.086*Math.sin(9*a-1.12);
      const boulder=.74+.84*Math.cos(3*a+.91)+.533*Math.sin(a*9+.243)+rough;
      const path=Math.exp(-((x-24.88)**2/3.11+(y-8.213)**2/2.71));
      const rise=Math.min(1,w*.5)*(.87-.74*path);
      const h=Math.max(0,boulder)*rise;
      const T=SHORE[(i+1)%SHORE.length],S=SHORE[(i+SHORE.length-1)%SHORE.length];
      const [nx,ny]=unit(S[1]-T[1],T[0]-S[0],0);
      const shade=.961+.102*Math.sin(6*a+.193)+.094*Math.cos(13*a-.74)+rough*.369;
      const ground=soilColor(o,x+ca*w,y+sa*w);
      const stump=mix3(g3.hex(earth),g3.hex('#99805c'),.459+.271*Math.sin(a*9.41+.093));
      const span=(dist,z,slope,col,f=1)=>{
        const d=dist>0?Math.min(w,dist):dist;
        return {p:[x+d*ca,y+d*sa,z],n:unit(nx*slope,ny*slope,1-Math.abs(slope)),c:tint(col,f)};
      };
      const top=(width,z,steep,col,f)=>span(Math.min(width,w*width/1.55),z,steep,col,f);
      const foot=-.241+rough*.328-.223*path;
      return [
        // 窟顶背光，近水处有褐色的潮痕和多道浅薄泥岩带。
        {p:[x+w*ca,y+w*sa,CEIL],n:[0,0,-1],c:g3.hex('#756f5c')},
        {...span(.69*w,-1.74-h*.36+rough,.91,'#534f43',shade),n:unit(nx*.844,ny*.844,-1)},
        {...span(.36*w,-2.758-h*.671+rough,.91,'#34494a',shade),n:unit(nx*.491,ny*.491,-1)},
        {...span(-.171-rough,-3.321-h*.739,.92,'#354c4a',shade),n:unit(nx*.93,ny*.93,-.68)},
        span(-.427-rough,-2.851-h*.327,.89,'#536257',shade),
        span(-.489+rough*.389,-2.298,.57,'#756f58',shade),
        span(-.273,-1.724,.328,'#928466',shade),
        span(0,WL,.373,'#887e5f',shade),
        top(.133+rough*.24,WL+.193,.64,'#564e41',shade),
        top(.226+rough*.295,WL+.361+h*.14,.78,'#524836',shade),
        top(.38,foot-.169+h*.496,.69,'#817358',shade),
        top(.572,foot+.04+h*.705,.398,mix3(g3.hex(earth),g3.hex('#a68b68'),path),shade),
        top(.838,GT+h,.126,mix3(stump,g3.hex('#9d8262'),path),shade),
        top(1.338,GT+h*.502,-.21,mix3(ground,stump,.61+.32*path),shade),
        span(w,GT,0,ground)
      ];
    });
    for(let i=0;i<parts.length;i++){
      const a=parts[i],b=parts[(i+1)%parts.length];
      for(let j=0;j+1<a.length;j++)strip(a,b,j,j<=8?rock:snow?M.snow:M.soil);
    }
    // 采样的是上面绘制过的三角形，树根和细草不会在坡边悬空。
    function foot(u,v){
      if(u<patch.u0||u>patch.u1||v<patch.v0||v>patch.v1)return GT;
      const a=shoreShape.angle(u,v);
      let j=SHORE.findIndex(([x,y])=>shoreShape.angle(x,y)>a);
      if(j<0)j=0;
      const A=parts[(j+parts.length-1)%parts.length],B=parts[j];
      function z(p,q,r){
        const x=q[0]-p[0],y=q[1]-p[1],l=r[0]-p[0],h=r[1]-p[1],det=x*h-y*l;
        const k=((u-p[0])*h-(v-p[1])*l)/det,t=(x*(v-p[1])-y*(u-p[0]))/det;
        if(k>=-1e-5&&t>=-1e-5&&k+t<=1.00001)return p[2]+(q[2]-p[2])*k+(r[2]-p[2])*t;
      }
      for(let k=A.length-2;k>=4;k--){
        const h=z(A[k].p,A[k+1].p,B[k+1].p)??z(A[k].p,B[k+1].p,B[k].p);
        if(h!=null)return h;
      }
      return WL-1.971;
    }
    return foot;
  }
  // 一小块绒苔连同下面几毫米的泥根层。底面埋进斜理石，边缘不跟着石头的轮廓走。
  function bryophyte(m,p,r,s,sd,angle=0,exposed=false,roof=null){
    const [x,y,z]=p,keep=m.sway,n=9,ca=Math.cos(angle),sa=Math.sin(angle);
    const pal=['#898c3c','#798838','#73883d','#929a48','#92a74c'];
    const cap=pal[sd%5],dark='#3a4628',base='#453a29';
    const h=.213*Math.min(r,s)+.033,up=[0,0,1];
    const pos=(t,a,w)=>{
      const c=Math.cos(t)*a*r,d=Math.sin(t)*a*s;
      return [x+c*ca-d*sa,y+d*ca+c*sa,z+w*h-.087*c-.081*d];
    };
    const top=pos(sd,.146,1.391+.341*H(sd,67));
    const rim=Array.from({length:n},(_,j)=>{
      const t=TAU*(j+.328*H(sd,j))/n,f=.598+.626*H(sd+61,j);
      const k=.52+.762*H(sd+712,j);
      // 苔垫常在石唇上方变薄。先把底圈收回有实面的地方，再把绒边垂下去。
      // 严禁把一整片苔平放在倾斜的石头上，只靠中间一点接触。
      const a=pos(t,.681*f,-2.139),b=pos(t,f,-.758+.642*H(sd+81,j)),c=pos(t,f*.734,k);
      if(roof){
        let top=roof(a[0],a[1]),amount=1.;
        while((!Number.isFinite(top)||roof.thickness<.051||Math.abs(top-z)>.071+2.419*h)&&amount>.019){
          amount*=.648;
          a[0]=x+(a[0]-x)*.648;a[1]=y+(a[1]-y)*.648;
          top=roof(a[0],a[1]);
        }
        if(Number.isFinite(top)){
          // 石唇局部会薄到不到一片苔的厚度。按脚下的实厚入石，避免根尖穿出底面。
          a[2]=top-Math.min(.11,.563*h,.577*roof.thickness);
          const d=top-z;
          const curl=(pt,w,drop)=>{
            pt[0]=x+(pt[0]-x)*w;
            pt[1]=y+(pt[1]-y)*w;
            pt[2]+=drop;
          };
          curl(b,.357+.643*amount,.748*d-(1.-amount)*h*.633);
          curl(c,.414+.586*amount,.742*d-(1.-amount)*h*.319);
        }
      }
      return {a,b,c,t,n:unit(Math.cos(t+angle),Math.sin(t+angle),.872),q:tint(cap,.757+.429*H(j,sd+321))};
    });
    m.sway=-993;
    for(let j=0;j<n;j++){
      const a=rim[j],b=rim[(j+1)%n],o=a.n,v=b.n;
      const tri=(x,y,z,A,B,C,l,r,s)=>m.triN(x,y,z,A,B,C,l,r,s,M.moss);
      tri(a.a,b.a,b.b,o,v,v,base,base,dark);tri(a.a,b.b,a.b,o,v,o,base,dark,dark);
      tri(a.b,b.b,b.c,o,v,v,dark,dark,b.q);tri(a.b,b.c,a.c,o,v,o,dark,b.q,a.q);
      tri(a.c,b.c,top,o,v,up,a.q,b.q,tint(cap,exposed?1.17:1.039));
      if(!exposed&&j%3!==1)continue;
      const k=sd+j*9,heading=a.t+angle,H0=H(k,53);
      // 绒端成团，背阴处与干边变褐。少量孢蒴高出苔面，不在整块岩石上等距种草。
      const q=mix3(mix3(a.c,b.c,.367),top,H0*.711);
      const h0=Math.min(.122,.045+r*.201),length=.014+r*.071;
      PP.BOTANY.leaf(m,q,heading,length,h0*(.46+H(k,17)),h0*.61,.054+.027*H(k,89),
        tint(a.q,.782),tint(b.q,1.364),k,2,1,1);
      if(!exposed||H0>.074)continue;
      const point=(d,z)=>radial(q[0],q[1],heading,d,q[2]+z*h0);
      const tip=point(.072,2.914),end=point(.101,2.971);
      m.sway=.011;
      rootLine(m,[q,point(.027,1.983),tip],.0039,.0024,'#8c6f37',M.flat,3);
      rootLine(m,[tip,point(.091,3.018),end],.0123,.0054,'#c38d45',M.flat,4);
      m.sway=-993;
    }
    m.sway=keep;
  }
  // 斜理石的青苔只攀上积水的平顶和几处石缝。浪蚀过的石唇留出可踏足的一面。
  function springStones(m,o,foot){
    const snow=!!o.snow,gold=o.season==='autumn';
    function ledge(x,y,z,rx,ry,h,a,seed,bare=false){
      const dx=Math.cos(a),dy=Math.sin(a),keep=m.sway;
      const big=rx>.53&&ry>.31,major=big&&z>.14&&!bare;
      // 细水在上游两层断面交缝出露，保留水舌的支撑边；溪口和低处滚石圆钝。
      const lip=seed>=59&&seed<=62&&!bare;
      const n=bare?14:lip?15:big?19:11,up=[0,0,1],wet=z<WL+.14;
      const pal=['#5f5950','#574d45','#60605e','#776e60','#867a64','#525154'];
      const raw=bare?mix3(g3.hex('#6b5b49'),g3.hex('#94816a'),.233+.65*H(seed,473)):pal[seed%pal.length];
      // 低处的浅石留湿，着色时让雪积在同一风向的肩头。首帧也保留明暗过渡。
      // 预览只留少量寒色，精细模式根据风、坡与水位现场积雪。避免雪下先刷一道白石漆。
      const crown=snow&&!wet?Math.min(.226,Math.max(0,(z-WL-.18)*.213)):0;
      const cap=mix3(tint(raw,wet?.721:1.034),g3.hex('#cbd2d4'),crown);
      const top=[x+rx*.073*Math.sin(seed),y-ry*.047*Math.cos(seed),z];
      const plane=bare?.045:.118+.301*H(seed,45),bush=bare?.071:Math.min(1,h*.416);
      const scale=Math.min(rx,ry),polish=bare?1:lip?.1:.369+.497*H(seed,148);
      const angle=TAU*H(seed,91),fault=angle+1.963+H(seed,84);
      const threshold=.77+.181*H(seed,194),sideShift=.157*Math.cos(seed*13.8);
      const loop=Array.from({length:n},(_,i)=>{
        const t=i*TAU/n+.081*Math.sin(seed+i),c=Math.cos(t),s=Math.sin(t);
        const crease=Math.max(0,(Math.cos(t-fault)-.894)/.106),cut=Math.max(0,Math.cos(t-angle)-threshold);
        const cleft=(1.-polish)*crease*crease;
        const bias=.079*Math.sin(t*3+seed*.518)+.048*Math.cos(t*5+seed*.12);
        const rill=.5+.5*Math.cos(t+seed+.32*Math.sin(3*t));
        const f=lip?.802+.307*H(seed,i)+.078*Math.sin(3*t+.14*seed):
          (1.+bias*(bare?.624:1.)+.047*(H(seed,i)-.5)-.79*cut-.126*cleft);
        const expo=lip?.77:.748+.239*polish;
        const u=rx*f*Math.sign(c)*Math.pow(Math.abs(c),expo),v=ry*f*Math.sign(s)*Math.pow(Math.abs(s),expo);
        const point=(t,h,d=0)=>[x+dx*u*t-dy*v*t+d,y+dx*v*t+dy*u*t-.33*d,z+h];
        const near=.144*H(seed,i+71);
        const topline=lip?(.42*c-.25*s)*plane-near*bush:
          (.67*c-.31*s)*plane*(bare?1:Math.min(1,1.6*scale))-.099*bush*(rill+.419*crease)-.036*cleft;
        const layer=bare?.279*scale:Math.min(h*.749,.318+.519*ry);
        const lush=.88+.082*H(seed+7,i)+.078*rill;
        const radial=unit(dx*c/Math.max(.1,rx)-dy*s/Math.max(.1,ry),dx*s/Math.max(.1,rx)+dy*c/Math.max(.1,ry),0);
        const nrm=d=>unit(radial[0],radial[1],d);
        const side=nrm(.104);
        // 一处旧裂沿迎水面逐渐收窄。凹部落在不同高度，在背水石肩淡掉。
        const split=(1-polish)*Math.max(.02,Math.sin(2*t+seed*.471)*.393+.659*rill);
        const r=.608+.172*rill+.077*Math.cos(4*t+sideShift)-.132*cleft;
        const step=.492+.151*Math.sin(t+angle)-.062*bias;
        const sink=bare?.224:lip?.01:.131+.127*(1-rill);
        return [
          [point(bare?.544:.768,-h*1.08,.065*bush),nrm(-.646),tint(raw,.462)],
          [point(.948,topline-(step+.284)*layer,.047*bush),nrm(-.117),tint(raw,.662*lush)],
          [point(.994,topline-(step+.141)*layer,.006),side,tint(raw,(.804+.081*split)*lush)],
          [point(1.-.116*split,topline-(step+.045)*layer,.01),side,tint(raw,(.872-.39*split)*lush)],
          [point(1.021-.014*cleft,topline-step*layer),nrm(.221),tint(raw,(.881+.023*split)*lush)],
          [point(.944+.024*H(seed+33,i),topline-.256*layer),nrm(.512),tint(raw,1.016*lush)],
          [point(r+.136,topline-.107*layer),nrm(1.201),tint(cap,.984*lush)],
          [point(.606*r,topline*.414-.115*layer*sink),nrm(3.017),tint(cap,1.077*lush)]
        ];
      });
      // 细水托在岸肩上方，水下曾把整块岸肩一路直拉到坡底。把水下冲刷面
      // 拆成翻起的岩趾、斜切浅沟和两级窄唇。顶层水舌的承托点与落水口不动。
      const fluted=!bare&&h>1.97&&z-h*1.08<WL-.403;
      if(fluted)for(let i=0;i<n;i++){
        const L=loop[i],a=L[0][0],b=L[1][0],dx=b[0]-x,dy=b[1]-y;
        const t=i*TAU/n,k=.5+.5*Math.sin(t*3+seed*.804);
        const face=Math.sin(t+seed*.629)+.35*Math.cos(t*2+seed*.21);
        const drop=.038*face+.014*(H(seed,i+61)-.5);
        const pulse=.34+.62*k+.17*H(seed+31,i);
        const edge=(s,d,tilt,col,light)=>{
          const f=s+drop,axis=L[1][1],tone=light*(.904+.09*k+.093*H(seed+81,i+51*s));
          const p=[a[0]+(b[0]-a[0])*f+dx*d,a[1]+(b[1]-a[1])*f+dy*d,a[2]+(b[2]-a[2])*f];
          return [p,unit(axis[0],axis[1],tilt),tint(col,tone)];
        };
        const hue=mix3(g3.hex(raw),g3.hex('#81867b'),.22+.253*k);
        L.wet=[L[0],edge(.164,.142*pulse,.13,hue,.928),edge(.318,.06*pulse,.58,hue,.922),
          edge(.393,-.039,-.141,raw,.542),edge(.448,.06*pulse,-.339,hue,.611),
          edge(.601,.094*pulse,.254,hue,1.037),edge(.727,.013,.498,hue,.876),
          edge(.777,-.038*pulse,-.188,raw,.616),edge(.866,.044*pulse,-.146,hue,.804),L[1]];
      }
      const mantle=(A,B,tri)=>{
        if(fluted)for(let j=1;j<A.wet.length;j++){
          tri(A.wet[j-1],B.wet[j-1],B.wet[j]);
          tri(A.wet[j-1],B.wet[j],A.wet[j]);
        }
        for(let j=fluted?1:0;j<7;j++){
          const next=!big&&j===1?5:j+1;
          tri(A[j],B[j],B[next]);
          tri(A[j],B[next],A[next]);
          j=next-1;
        }
      };
      // 同一组石肩切面提供苔根的接触面。仅在石肩有苔时构造，避免逐点扫描全岸。
      let planes;
      const roof=(u,v)=>{
        if(!planes){
          planes=[];
          const add=(a,b,c)=>{
            const i=b[0]-a[0],j=b[1]-a[1],k=c[0]-a[0],l=c[1]-a[1],det=i*l-j*k;
            if(Math.abs(det)<.00000001)return;
            planes.push({x:a[0],y:a[1],z:a[2],i:i/det,j:j/det,k:k/det,l:l/det,
              h:b[2]-a[2],w:c[2]-a[2],lo:Math.min(a[0],b[0],c[0]),hi:Math.max(a[0],b[0],c[0])});
          };
          for(let i=0;i<n;i++){
            const A=loop[i],B=loop[(i+1)%n];
            add(top,A[7][0],B[7][0]);
            add(B[0][0],A[0][0],[x,y,z-h*1.119]);
            mantle(A,B,(a,b,c)=>add(a[0],b[0],c[0]));
          }
        }
        let height=-Infinity,base=Infinity;
        for(const f of planes){
          if(u<f.lo-.00001||u>f.hi+.00001)continue;
          const dx=u-f.x,dy=v-f.y,d=dx*f.l-dy*f.k,t=dy*f.i-dx*f.j;
          if(d>=-.000001&&t>=-.000001&&t+d<=1.000001){
            const h=f.z+d*f.h+t*f.w;
            height=Math.max(height,h);base=Math.min(base,h);
          }
        }
        roof.thickness=height-base;
        return height;
      };
      m.sway=-995;
      const side=(A,B,C)=>{
        const a=A[0],b=B[0],c=C[0],x=b[0]-a[0],y=b[1]-a[1],z=(b[2]-a[2])/ZK;
        const u=c[0]-a[0],v=c[1]-a[1],w=(c[2]-a[2])/ZK;
        const L=unit(y*w-z*v,z*u-x*w,x*v-y*u);
        const smooth=n=>{
          const d=Math.min(.42+2.083*polish,.818/Math.max(.013,-L[0]*n[0]-L[1]*n[1]-L[2]*n[2]));
          return unit(L[0]+d*n[0],L[1]+d*n[1],L[2]+d*n[2]);
        };
        m.triN(a,b,c,smooth(A[1]),smooth(B[1]),smooth(C[1]),A[2],B[2],C[2],M.rock);
      };
      for(let i=0;i<n;i++){
        const L=loop[i],R=loop[(i+1)%n],sd=i+seed*811;
        mantle(L,R,side);
        side([top,up,tint(cap,1.091)],L[7],R[7]);
        m.tri(R[0][0],L[0][0],[x,y,z-h*1.119],tint(raw,.52),M.rock);
        if(bare||snow||wet||z<WL+.241||i%2===0)continue;
        if(seed===62&&L[6][0][0]<29.47&&L[6][0][1]<4.014)continue;
        const cover=Math.sin(seed*.96+TAU*i/n)*.449+H(seed+52,i)*.58;
        if(cover<(major?.129:.396))continue;
        const q=mix3(L[6][0],R[6][0],.46),p=mix3(mix3(L[7][0],R[7][0],.34),top,.358);
        const r=Math.min(.371,Math.min(rx,ry)*(.31+.19*H(sd,66)));
        if(r<.056)continue;
        const angle=a+TAU*(i+.3)/n+1.57;
        bryophyte(m,q,r*1.14,r*.838,sd,angle,major,roof);
        if(!big)continue;
        bryophyte(m,p,r*1.488,r*1.026,sd+809,angle+.295,false,roof);
        if(!major&&H(seed+129,i)<.81)continue;
        // 老莎叶先向外拱，再由重力弯垂。缝隙里有暗赭的枯梢。
        const sign=H(sd,242)-.5;
        for(let j=0;j<11;j++){
          const k=sd+79*j,t=.075+.792*H(k,73),start=mix3(L[6][0],R[6][0],t);
          const a1=angle-1.571+(H(k,841)-.5)*1.51+sign*.61;
          const l=.148+H(k,81)*r*.742;
          const h=l*(1.13+H(k,84)*1.46),w=.012+.017*H(k,161);
          const c=j===4?'#a68847':j%3===1?'#8ca041':'#5a7c3c';
          PP.BOTANY.leaf(m,start,a1,l*1.16,-h,l*(3.12+H(sd,j)*2.179),w,
            '#48562b',tint(c,.778+.36*H(k,471)),k,3,3,2);
        }
        m.sway=-995;
      }
      m.sway=keep;
    }
    // 足迹在一整片玄砂浅滩上收拢。坡面由水底一直露到干土，通行和光照共用，不再另垫台阶。
    const axis=v=>24.932+.309*Math.sin(2.468*v-1.784)-.217*Math.cos(3.991*v-1.267);
    function floor(u,v){
      const a=(v-5.684)/3.178,k=u-axis(v);
      const scour=.033*Math.cos(5*u+v)+.031*Math.sin(7.86*v+1.37*u)-.054*Math.sin(2.19*u+3.89*v);
      const bar=.081*Math.cos(4.73*v-2.21*u+.281)*Math.min(1,Math.abs(k));
      const ridge=Math.max(0,Math.min(1,(8.424-v)*.49));
      return Math.min(-.093,-1.665+1.772*a-.079*a*a+scour+bar
        -k*k*(.073+.178*ridge)-.092*Math.sin(2.173*u+.45)*ridge);
    }
    const bar=(i,j)=>{
      const f=j/18,v=5.412+4.086*f,c=axis(v);
      const w=1.581+.166*Math.sin(4.673*f+.127)+.251*f,k=i/9-1;
      const jitter=H(i,j)-.5;
      // 坡脚和近岸急弯收小横向扰动，避免相邻角点交错。涉水的中段保留原来的落脚高度。
      const jitterScale=j>=12?.34:j===0?.45:j===1?.7:1;
      const x=c+w*k+.107*jitterScale*jitter,y=v+.132*jitterScale*(H(j+57,i)-.5)+.206*k*k-.091*k;
      const dip=Math.min(i,18-i,j,18-j);
      // 浅滩外缘受水冲掏，前后檐与砂石分界有不同的高低。侵蚀带止于湿线下面。
      const scallop=j<2?.187*Math.sin(1.581*i+.527)+.113*Math.cos(.697*i)-.082*jitter:0;
      const z=floor(x,y)-(dip===0?1.634+scallop:dip===1?.681-.588*scallop:dip===2?.177:0);
      const worn=Math.min(1,.434+.17*Math.sin(3.5*v+2.48*x)+.111*jitter-k*k*.413+.227*f);
      const col=mix3(g3.hex('#544235'),g3.hex('#c7a472'),worn);
      const delta=(f,g)=>floor(x+.051*f,y+.051*g)-floor(x-.051*f,y-.051*g);
      return {p:[x,y,z],n:unit(-delta(1,0)*3.999,-delta(0,1)*3.999,1),c:col};
    };
    const slope=Array.from({length:19},(_,i)=>Array.from({length:19},(_,j)=>bar(i,j)));
    // 岸上的玄砂下有一层受泉水冲刷的泥岩。每个顶点都有对应的石底，
    // 四边沿同一方向翻下，末端埋回原岸。不能把四圈不同朝向的岸线直接拉到同一个点。
    const edge=(i,j)=>Math.min(i,18-i,j,18-j);
    const base=slope.map((line,i)=>line.map((q,j)=>{
      const [x,y,z]=q.p,d=edge(i,j),a=2.389*x+1.461*y;
      const rib=.319*Math.sin(a)+.224*Math.sin(4.047*y-1.527*x)+.201*Math.cos(a*2.06)+.153*H(j,i);
      const stone=Math.min(d,2)*.291+Math.min(1,Math.max(0,(d-2)*.213))*.592;
      // 加厚限在外唇，向岸先收起，留足下方鱼群完整的回转弧。
      const toe=Math.max(0,Math.min(1,(5.871-y)*3.424))*(.352+.143*Math.sin(i*.942+1.27)+.107*Math.cos(i*1.821));
      const depth=1.876+stone*(1+rib*.198)+.096*rib+toe;
      const bed=floor(x,y)-depth;
      const hue=mix3(g3.hex('#384c4a'),g3.hex('#697563'),.507+.331*rib);
      q.c=mix3(q.c,hue,Math.min(1,Math.max(0,(-z-1.551+.347*rib)*.658)));
      return {p:[x,y,Math.min(z-.126,bed)],c:tint(hue,d?.863+.074*rib:1.014)};
    }));
    // 西侧细砂舌被掏空后收短，底部随岩角退回滩内。从岸上看不能伸出三角硬片。
    const west=slope[0][0].p,heel=base[0][0].p;
    west[0]+=.041;west[1]-=.029;west[2]+=.181;
    heel[0]+=.211;heel[1]+=.029;heel[2]+=.075;
    // 沿冲刷最深的外缘加密曲率；入口、脚下和坡后的标高保持不变。
    // 坡顶、坡底与翻边共享端点，碎石和根须也按细分后实面定位。
    function knots(n){
      const out=[0];
      for(let i=0;i<18;i++){
        const count=n(i);
        for(let j=1;j<=count;j++)out.push(i+j/count);
      }
      return out;
    }
    const U=knots(i=>i<3||i>=15?2:1),V=knots(j=>j<2?4:j<5?2:1);
    const cols=U.length-1,rows=V.length-1;
    const cubic=(a,b,c,d,t)=>{
      const s=t*(1.-t);
      return b+(c-b)*t+.38*s*((2*b-a-c)*(1-t)+(2*c-d-b)*t);
    };
    const polish=(net,i,j)=>{
      const u=U[i],v=V[j],x=Math.min(17,Math.floor(u)),y=Math.min(17,Math.floor(v)),e=u-x,f=v-y;
      const P=(a,b)=>net[Math.min(18,Math.max(0,x+a))][Math.min(18,Math.max(0,y+b))];
      const blend=(key,k)=>{
        const row=q=>cubic(P(-1,q)[key][k],P(0,q)[key][k],P(1,q)[key][k],P(2,q)[key][k],e);
        const t=cubic(row(-1),row(0),row(1),row(2),f);
        const p=P(0,0)[key][k],q=P(1,0)[key][k],r=P(0,1)[key][k],s=P(1,1)[key][k];
        const bound=k===2?.068:.021;
        return Math.max(Math.min(p,q,r,s)-bound,Math.min(Math.max(p,q,r,s)+bound,t));
      };
      const c=mix3(mix3(P(0,0).c,P(1,0).c,e),mix3(P(0,1).c,P(1,1).c,e),f);
      const p=[0,1,2].map(k=>blend('p',k));
      if(v<3&&p[2]<-2.1){
        const fade=Math.min(1,3-v,(-p[2]-2.1)*1.26);
        const ripple=.447*Math.sin(u*1.871+v*.49)+.281*Math.cos(u*3.459-v*.83)+.272*Math.sin(u*.563-v*1.89);
        p[2]+=.042*ripple*fade;
        p[1]+=.012*ripple*fade;
      }
      if(net===base){
        // 背流面回冲的浅槽给鱼群回转留出净空，厚度在不受冲刷的两侧恢复。
        const eddy=((p[0]-23.551)/.513)**2+((p[1]-6.025)/.344)**2;
        p[2]=Math.min(p[2]+.187*Math.exp(-eddy),sand[i][j].p[2]-.119);
      }
      return {p,c,n:net===slope?unit(...[0,1,2].map(k=>blend('n',k))):null};
    };
    const grid=net=>U.map((u,i)=>V.map((v,j)=>polish(net,i,j)));
    const sand=grid(slope),rockBed=grid(base);
    const shell=[],add=(a,b,c,mat)=>{
      const [x,y,z]=a.p;
      const i=b.p[0]-x,j=b.p[1]-y,k=(b.p[2]-z)/ZK;
      const u=c.p[0]-x,v=c.p[1]-y,w=(c.p[2]-z)/ZK;
      const face=unit(j*w-k*v,k*u-i*w,i*v-j*u);
      for(const q of [a,b,c]){
        const n=q.sum||=[0,0,0];
        for(let t=0;t<3;t++)n[t]+=face[t];
      }
      shell.push({a,b,c,mat,face});
    };
    for(const grid of [sand,rockBed])for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
      const a=grid[i][j],b=grid[i+1][j],c=grid[i+1][j+1],d=grid[i][j+1];
      if(grid===sand){
        // 裸露的石理止于覆砂下面，沟内的细砂舌伸得更低。
        const material=(p,q,r)=>p.p[2]+q.p[2]+r.p[2]<-7.228?M.rock:M.soil;
        add(a,b,c,material(a,b,c));add(a,c,d,material(a,c,d));
      }
      else{add(a,c,b,M.rock);add(a,d,c,M.rock);}
    }
    const fold=(i,j,u,v)=>{
      const a=sand[i][j],b=sand[u][v],c=rockBed[u][v],d=rockBed[i][j];
      add(a,d,c,M.rock);add(a,c,b,M.rock);
    };
    for(let i=0;i<cols;i++){fold(i,0,i+1,0);fold(i+1,rows,i,rows);}
    for(let j=0;j<rows;j++){fold(cols,j,cols,j+1);fold(0,j+1,0,j);}
    for(let i=0;i<=cols;i++)for(let j=0;j<=rows;j++){
      const a=sand[i][j],b=rockBed[i][j];
      // 砂滩中央仍用连续坡度，只在转入水下的陡边按真正的沉积截面算圆角。
      a.n=unit(...mix3(unit(...a.sum),a.n,Math.min(1,edge(U[i],V[j])/3)));
      b.n=unit(...b.sum);
    }
    const keep=m.sway;
    const soften=(n,f)=>{
      const dp=n[0]*f[0]+n[1]*f[1]+n[2]*f[2];
      // 在转角保留折光的边，不能把面背后的点法线插进正面。
      if(dp>=.215)return n;
      const t=.215-dp;
      return unit(n[0]+t*f[0],n[1]+t*f[1],n[2]+t*f[2]);
    };
    for(const {a,b,c,mat,face} of shell){
      m.sway=mat===M.soil?-994:-995;
      m.triN(a.p,b.p,c.p,soften(a.n,face),soften(b.n,face),soften(c.n,face),a.c,b.c,c.c,mat);
    }
    // 真实地面在坡边比近似高度函数更低。沿上层实面插值得到砾石的入土点。
    const soilZ=(x,y)=>{
      for(let i=0;i<cols*rows*2;i++){
        const {a:{p:a},b:{p:b},c:{p:c}}=shell[i];
        if(a[0]>x&&b[0]>x&&c[0]>x||a[0]<x&&b[0]<x&&c[0]<x||
          a[1]>y&&b[1]>y&&c[1]>y||a[1]<y&&b[1]<y&&c[1]<y)continue;
        const h=b[0]-a[0],k=b[1]-a[1],l=c[0]-a[0],g=c[1]-a[1];
        const d=h*g-k*l,u=((x-a[0])*g-(y-a[1])*l)/d,v=((y-a[1])*h-(x-a[0])*k)/d;
        if(u>=0&&v>=0&&u+v<=1)return a[2]+u*(b[2]-a[2])+v*(c[2]-a[2]);
      }
      return -Infinity;
    };
    // 小石聚在踩踏范围两侧，鹅卵石随机倾斜，一侧削平。中间有细砂，鞋底能平滑过渡。
    const palettes=['#604a3a','#776753','#4b4540','#8d755c','#b5a486','#534739','#685747'];
    for(let i=0;i<328;i++){
      const v=5.964+2.998*H(i,42),a=H(731,i);
      const d=i<85?.914*H(621,i):.448+.573*Math.sqrt(a);
      const x=axis(v)+(i%2?-1:1)*d+.074*Math.sin(4*v);
      const r=.009+(.024+.073*d*d)*H(i,57)**1.863;
      const z=soilZ(x,v)-.035;
      if(foot(x,v)>z+.074)continue;
      const c=palettes[Math.floor(H(78,i)*palettes.length)];
      m.sway=-995;
      mound(m,x,v,z-.296*r,r*1.151,r*(.613+H(i,771)*.348),1.214*r+.043,c,M.rock,i,6,true);
    }
    m.sway=keep;
    // 泉水把坡脚撕开成几处相错的泥岩露头。位置用坡面三角形的重心坐标，
    // 石屑和根须从坡皮里长出，不把独立的装饰带悬在鱼道上方。
    const anchor=(u,v)=>{
      const i=U.findIndex(x=>x>u)-1,j=V.findIndex(y=>y>v)-1;
      const a=(u-U[i])/(U[i+1]-U[i]),b=(v-V[j])/(V[j+1]-V[j]);
      const p=sand[i][j].p,q=(a>b?sand[i+1][j]:sand[i][j+1]).p,r=sand[i+1][j+1].p;
      return p.map((x,k)=>x*(1-Math.max(a,b))+q[k]*Math.abs(a-b)+r[k]*Math.min(a,b));
    };
    const slate=(u,v,r,h,s)=>{
      const [x,y,z]=anchor(u,v),n=r>.14?10:6;
      const layer=.34+.356*H(s,71),pitch=.121+.581*H(23,s);
      const color=mix3(g3.hex('#394444'),g3.hex('#75735d'),.175+.67*H(41,s));
      const rim=Array.from({length:n},(_,i)=>{
        const t=(i+.286*H(i,s))*TAU/n+.189*s,x0=Math.cos(t),y0=Math.sin(t);
        const k=r*(.791+.369*H(371+s,i)),a=x0*k,b=y0*k*layer;
        const tilt=pitch*a+.811*b+.192*h*H(s,i);
        const pos=(f,d,l)=>[x+a*f+d*h*.193,y+b*f-d*h*.088,z+tilt+h*l];
        // 正着看只有缝底最暗，转角仍有反光。片石上方受水流冲磨，下侧保留较陡的断口。
        const grain=.796+.182*H(141+s,i)+.057*Math.cos(2*t+s);
        const corner=(p,nz,value)=>({p,n:unit(x0,y0/Math.sqrt(layer),nz),c:tint(color,grain*value)});
        return [corner(pos(.783,-.234,-.931),-.624,.723),
          corner(pos(1.079,.472,-.347),.059,.911),corner(pos(.74,.649,.429),1.021,.983)];
      });
      const top={p:[x+.071*r,y+.114*r,z+.651*h],n:unit(-pitch,-.811,ZK),c:tint(color,1.032)};
      const low={p:[x,y,z-1.152*h],n:unit(pitch,.811,-ZK),c:tint(color,.578)};
      const facet=(a,b,c)=>{
        const [x,y,z]=a.p,dx=b.p[0]-x,dy=b.p[1]-y,dz=(b.p[2]-z)/ZK;
        const u=c.p[0]-x,v=c.p[1]-y,w=(c.p[2]-z)/ZK;
        const f=unit(dy*w-dz*v,dz*u-dx*w,dx*v-dy*u);
        const gloss=q=>unit(f[0]+.888*q.n[0],f[1]+.888*q.n[1],f[2]+.888*q.n[2]);
        m.triN(a.p,b.p,c.p,gloss(a),gloss(b),gloss(c),a.c,b.c,c.c,M.rock);
      };
      for(let i=0;i<n;i++){
        const a=rim[i],b=rim[(i+1)%n];
        facet(a[0],b[0],b[1]);facet(a[0],b[1],a[1]);
        facet(a[1],b[1],a[2]);facet(a[2],b[1],b[2]);
        facet(top,a[2],b[2]);facet(low,b[0],a[0]);
      }
    };
    // 石片疏密不一，沿同一节理叠压，留出两道细砂沟。
    m.sway=-995;
    for(const [i,j,r,h,k] of [[1.85,.511,.157,.155,21],[3.53,1.02,.307,.156,62],
      [4.94,.52,.279,.339,38],[8.83,.358,.304,.225,32],[10.26,.77,.236,.191,93],
      [12.66,.193,.379,.284,72],[13.49,.59,.228,.137,18],[15.57,1.049,.289,.331,53],
      [16.88,.528,.361,.276,92],[17.71,1.722,.274,.401,55]]){
      slate(i,j,r,h,k);
      const f=i>17?-1:1;
      slate(i+f*.973,j+.164,.072+.042*H(66,k),.121,k+7);
      if(k%3===2)slate(i-f*.648,j+.534,.067,.079,k+19);
    }
    m.sway=keep;
    const tendril=(u,v,dir,size,s)=>{
      const [x,y,z]=anchor(u,v);
      const a=(dx,dy,dz)=>[x+dir*dx*size,y+dy*size,z+dz*size];
      // 粗根沿砂砾往下探，细须随水折向两侧。根头埋入真坡面，末梢收尖。
      const pts=[a(-.082,.054,.031),a(.016,-.064,-.045),a(.26,-.164,-.388),
        a(.297,-.237,-.627),a(.416,-.243,-.988),a(.345,-.214,-1.456),a(.414,-.232,-1.774)];
      rootLine(m,pts,.032*size,.0028,'#67513d',M.bark,5);
      for(let i=1;i<=3;i++){
        const f=i===2?-1:1,b=pts[i],q=.053+.11*H(s,i),k=.211+.268*H(37+i,s);
        const off=(dx,dy,dz)=>[b[0]+dx*f*dir*size,b[1]+dy*size,b[2]-dz*size];
        rootLine(m,[b,off(.023,-q*.46,.12),off(q,-q,.213),off(q-.022,-q,k+.19)],
          .0093*size,.0016,'#907453',M.bark,3);
      }
    };
    tendril(2.92,.79,1,.757,7);
    tendril(15.19,.811,-1,.905,23);
    const shingle=(x,v,r,s,h,a,k)=>ledge(x,v,floor(x,v)+h,r,s,1.483,a,k,true);
    shingle(25.883,7.153,.327,.227,.086,-.69,11);
    shingle(24.272,7.667,.378,.261,.096,.126,26);
    shingle(23.89,8.321,.391,.314,.113,-.055,62);
    shingle(26.141,7.614,.249,.172,.077,-.156,64);
    shingle(25.546,6.96,.17,.138,.122,-.264,9);
    shingle(24.317,6.977,.165,.219,.149,-.343,10);
    const pillars=[
      [30.711,2.536,2.884,1.12,1.04,5.881,.119],
      [30.767,3.931,1.759,1.279,.96,4.996,-1.07],
      [29.506,2.015,1.098,.923,.481,3.23,.989],
      [29.737,3.964,.646,.881,.543,3.56,.954],
      [29.927,4.763,.233,.367,.412,2.44,.294],
      [30.68,5.577,.699,.403,.681,3.664,.831],
      [29.844,6.681,.248,.657,.467,2.53,-.675],
      [19.327,2.297,1.38,1.131,.667,5.73,-.375],
      [20.253,1.321,1.882,.449,.392,3.56,-.418],
      [20.832,1.056,.28,.571,.331,4.52,.587],
      [18.782,2.126,2.176,.68,.447,4.473,.641],
      [20.421,1.969,.524,.745,.458,3.63,-.713],
      [18.927,3.027,.558,.713,.499,4.442,.867],
      [19.386,4.361,.117,.597,.449,4.172,.831],
      [19.026,6.962,.627,.546,.831,3.51,-.649],
      [22.974,.838,.497,.507,.451,4.172,.61],

      [27.536,.881,.424,.692,.298,3.61,-.68],
      [21.106,8.996,.14,.669,.414,3.49,.113],
      [26.868,7.813,-.182,.487,.293,2.46,-.629]
    ];
    pillars.forEach((v,i)=>ledge(...v,59+i));
    for(let i=0;i<SHORE.length;i++){
      const [x,y]=SHORE[i],t=shoreShape.angle(x,y);
      if(y>5.47&&x>22.6&&x<26.611)continue;
      const sd=i+781,r=.142+.44*H(i,59)**2,d=H(i,62)*.614-.267;
      if(i%3&&H(i,129)>.456||y>7.081&&x<22.41||y<1.951&&x>22.75&&x<25.194)continue;
      const [u,v]=radial(x,y,t,d,0);
      const z=Math.max(WL-1.1,foot(u,v))+.94*r;
      ledge(u,v,z,r,r*(.368+.458*H(i,70)),r*3.72,t+1.511+H(i,12)*.624,sd,z<WL+.31);
      if(i%4===0)fern(m,[u,v,z-.026],t+2.991,.24+.361*H(i,191),sd,snow);
    }
  }
  function springFlow(m){
    // 岩隙里两道交错的跌水。上面出露的薄层沿石唇合流，跨过折角后截面缩小并露出空气间隙。
    const keepFlow=m.sway;
    m.sway=-996;
    function pour(nodes,width,split,sd){
      const N=unit(-.724,.163,.612),count=split?9:7;
      function stream(j,p,k,lane,spin){
        const B=nodes[j],C=nodes[j+1],A=nodes[j-1]||B,D=nodes[j+2]||C;
        const base=B.map((b,i)=>b+.5*p*((C[i]-A[i])+p*(2*A[i]-5*b+4*C[i]-D[i]+p*(3*(b-C[i])+D[i]-A[i]))));
        const q=(j+p)/(nodes.length-1);
        const s=Math.max(0,Math.min(1,(q-.325)*1.75));
        const bulge=.034*Math.cos(k*4.397+q*6.57)+.041*Math.sin(q*8.671-3.32*k);
        const w=width*(1.183-.27*Math.sin(q*2.647)+.167*Math.cos(q*7.19));
        const branch=s*(lane-.5);
        return [base[0]+w*(k*.237+bulge-.19*s*(1.-k*k)+.473*branch),
          base[1]+w*(k+.067*bulge+spin*.28*branch),base[2]-.045*k*k+.061*Math.cos(q*8+k*4)];
      }
      for(let i=0;i<count;i++){
        const t=i/count,f=(i+1)/count,b=H(sd,i+6),spin=H(sd,i)-.5;
        const band=(phase,u)=>[phase*.888+.019,.5+u*.473,b*.851+.032];
        const x=t*2-1,y=f*2-1;
        const order=i;
        const splitTip=(k,r,a)=>Math.sin(.967*k+sd+7.337*r)*.418+Math.cos(13.667*k+sd+.883*a)*.244;
        const leanW=.017+.036*Math.abs(spin);
        const start=split?.251+.124*H(i,sd+133):.314;
        const fat=1.782+H(i,sd+191)*2.467;
        const off=(k,phase)=>{
          const f=Math.min(1,Math.max(0,(phase-start)*fat));
          return k+f*(.046*splitTip(phase,order,k)+spin*.091);
        };

        for(let j=0;j+1<nodes.length;j++)for(let r=0;r<3;r++){
          const low=r/3,high=(r+1)/3,begin=(j+low)/(nodes.length-1),end=(j+high)/(nodes.length-1);
          const close=Math.max(0,Math.min(1,(begin-.307)*1.74)),open=Math.max(0,Math.min(1,(end-.307)*1.74));
          const gap=(i===2||i===7?.048:leanW)*(.478+H(i,sd)*1.16);
          const p=stream(j,low,off(x+close*gap,begin),b,spin),q=stream(j,high,off(x+open*gap,end),b,spin),
            u=stream(j,high,off(y-open*gap,end),b,spin),v=stream(j,low,off(y-close*gap,begin),b,spin);
          m.triN(p,q,u,N,N,N,band(begin,x),band(end,x),band(end,y),M.lake);
          m.triN(p,u,v,N,N,N,band(begin,x),band(end,y),band(begin,y),M.lake);
        }
      }
    }
    pour([[30.838,3.453,1.513],[30.251,3.501,1.773],[29.961,3.512,1.678],[29.757,3.548,1.351],
      [29.589,3.563,.931],[29.354,3.576,.638]],.208,false,467);
    pour([[29.804,3.569,.665],[29.329,3.623,.874],[29.018,3.691,.736],[28.862,3.689,.52],
      [28.707,3.717,-.092],[28.564,3.728,-.751],[28.468,3.733,WL-.172]],.309,true,514);
    // 断开主流的细股垂下，露出底下的湿石。
    pour([[29.447,3.451,.694],[29.216,3.318,.703],[29.048,3.267,.675],
      [28.862,3.271,.413],[28.687,3.211,-.433],[28.583,3.213,-1.251]],.047,true,329);
    // 石缝另一侧的几根短水线落在湿台上，让主瀑和散流之间留出一块暗岩。
    pour([[29.873,4.181,.819],[29.675,4.224,.823],[29.511,4.267,.596],
      [29.345,4.322,.117],[29.259,4.343,-.384],[29.201,4.369,WL-.051]],.041,false,647);
    m.sway=keepFlow;
  }
  function springSpray(m){
    // 透明水面读取不含泡沫的底色，翻起的碎沫在折射水面之后画。
    const old=m.sway;m.sway=-996;
    function tuft(x,y,z,w,h,key){
      const n=7,t=H(key,514)*TAU;
      const a=[x,y,z+h],top=[.986,.591+.397*H(key,824),.392],rim=[.984,.062,.413],up=[0,0,1];
      const side=i=>{
        const b=t+TAU*i/n,r=w*(.649+H(i%7,key)*.64);
        return [x+Math.cos(b)*r,y+Math.sin(b)*r,z+.021*Math.sin(b*3+.5)];
      };
      for(let i=0;i<n;i++)m.triN(a,side(i),side(i+1),up,up,up,top,rim,rim,M.lake);
    }
    for(let i=0;i<35;i++){
      const t=H(i,862)*TAU,d=.419*H(i,864),r=.019+(.077-d*.088)*H(i,121);
      const x=28.513+Math.cos(t)*d*.643,y=3.711+Math.sin(t)*d;
      tuft(x,y,WL+.008,r,.017+.115*(1-d*2.)*H(i,841),i);
    }
    for(let i=0;i<19;i++){
      const t=H(i,836)*TAU,r=.038+.121*H(i,46);
      tuft(29.509+.133*Math.cos(t),3.564+.197*Math.sin(t),.794,r,.045+.106*H(i,187),i+199);
    }
    m.sway=old;
  }
  // 老桤木贴着泉源避风生长。每根枝按弯曲的实际弧长分叉，叶丛沿细梢垂下，树冠在溪口留一整块天光。
  function wellWood(m,o,foot){
    const snow=o.snow,amber=o.season==='autumn',bud=o.season==='spring';
    const knot=snow?'#705f56':'#604c39',dry='#775a46',old='#493f32';
    const sw=m.sway,greens=snow?['#55726b','#698176','#b2c7bd','#e2e8df']:
      amber?['#586944','#916939','#bd8642','#e8b354']:bud?['#346b56','#507e4c','#83a74d','#bad166']:
        ['#2d604d','#457c51','#77a452','#a3bb62'];
    const pair=(p,a,r,z)=>radial(p[0],p[1],a,r,p[2]+z);
    function leaf(p,q,w,t,col){
      const M0=mix3(p,q,.461),a=t+Math.PI/2;
      const l=pair(M0,a,w,.009),r=pair(M0,a,-w,-.023),s=pair(M0,t,.027,w*.743);
      m.tri(p,l,s,col,M.leaf);m.tri(l,q,s,tint(col,1.069),M.leaf);
      m.tri(p,s,r,tint(col,.784),M.leaf);m.tri(s,q,r,tint(col,.894),M.leaf);
    }
    const flora=PP.BOTANY;
    // 枝梢由一段小枝和两三扇成对圆叶组成，叶柄固定，最高处向光，
    // 外圈长枝自然下垂。每扇沿弧度分段，逆光时能透过叶脉和梢间看到天。
    const winter=snow||o.season==='winter';
    const alder=winter?['#414c44','#596051','#76846a','#acb397']:
      amber?['#404b39','#716a40','#908449','#b6a660']:
      bud?['#365846','#577854','#819f58','#a5bb6c']:['#2e4e41','#45694f','#668755','#95a864'];
    function tuft(p,r,t,k,c){
      const shade=.96+.098*H(k,47);
      const lo=tint(alder[0],.926*shade),hi=tint(alder[3],shade),md=tint(alder[c],shade);
      if(winter){
        // 落叶后能看见二级分叉。沿末枝向外分几次短侧梢，不让所有细枝集中在一个点。
        const n=2+(k%3===0?1:0);
        for(let j=0;j<n;j++){
          const seed=k+141*j,theta=t+.927*(j-.63)+.448*(H(33,seed)-.5),l=r*(.669+.713*H(34,seed));
          const z=l*(.518+1.11*H(52,seed));
          const a=pair(p,theta-.173,.388*l,.528*z);
          const b=pair(p,theta+.025,.737*l,.748*z);
          const end=pair(p,theta+.091,l,z);
          rootLine(m,[p,a,b,end],.028*r,.0053*r,j%2?dry:knot,M.bark,4);
          for(let k=0;k<3;k++){
            const side=k%2===0?1:-1;
            const h=H(12+k,seed),along=theta+.312*side+.747*h*side;
            const u=k===0?a:k===1?mix3(a,b,.531):b,v=pair(u,along,l*(.294+.269*h),(.137+.38*h)*z);
            const bend=pair(mix3(u,v,.462),along-.688,.051*l,.09*l);
            rootLine(m,[u,bend,v],.012*r,.0027*r,old,M.bark,3);
            if(k===1&&j===0){
              // 短小的上一季木质球果成簇留在枝下。
              const size=.077+.037*H(k,seed+78);
              const pivot=pair(bend,theta,.056,-.059);
              rootLine(m,[bend,pivot],.007,.006,dry,M.bark,3);
              for(let d=0;d<3;d++){
                const bud=pair(pivot,theta+2.33*d,size*.389,-size*(.424+H(seed,d)));
                m.stem(pivot,bud,.023,.017,d%2?'#5e483b':'#77604b',M.bark,4);
              }
            }
          }
        }
        return;
      }
      const count=r>.978?10:7;
      const spray=(origin,a,l,h,b,s,side,scale)=>{
        const ca=Math.cos(a),sa=Math.sin(a),turn=H(s,10)-.5;
        const w=l*(.481+.104*H(9,s)),v0=.055+.172*H(13,s);
        const point=(f,across)=>{
          const v=across*w,lean=turn*(.55+.833*f)+side*.117;
          const roll=(v*lean-.118*Math.abs(v))*(f+.18),y=v+turn*l*.613*f*f;
          const q=pair(origin,a,l*f,h*f+4*b*f*(1-f)+roll);
          q[0]-=sa*y;q[1]+=ca*y;
          const h0=-(h+4*b*(1-2*f))/(ZK*l);
          const n=unit(ca*h0+sa*lean*.381,sa*h0-ca*lean*.381,1.018);
          const ink=tint(f<.49?mix3(lo,md,f*1.922):mix3(md,hi,(f-.49)*1.66),scale*(1+.073*across));
          return {p:q,n,ink,uv:[across,f,v0*f]};
        };
        const face=(a,b,c)=>m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.ink,b.ink,c.ink,M.leaf).crownUV(5,a.uv,b.uv,c.uv);
        const root=[point(0,-1),point(0,1)];
        for(let j=0;j<3;j++){
          const d=origin[j]-.5*(root[0].p[j]+root[1].p[j]);
          root[0].p[j]+=d;root[1].p[j]+=d;
        }
        const band=(a,b)=>{face(a[0],a[1],b[0]);face(b[0],a[1],b[1]);};
        const middle=[point(.523,-1),point(.523,1)];
        band(root,middle);band(middle,[point(1,-1),point(1,1)]);
      };
      for(let j=0;j<count;j++){
        const key=k*71+j,turn=t+j*2.399+.412*H(14,key);
        const u=H(key,13),len=r*(.543+.413*H(k+3,j)),high=(u-.457)*1.647*r;
        const start=pair(p,turn+.158,len*.444,.556*high+.324*len);
        const end=pair(p,turn,len,high+.142*len);
        rootLine(m,[p,start,end],.022*r,.0052*r,j%2?dry:knot,M.bark,3);
        for(const side of [-1,1]){
          const seed=key+83*side,a=turn+side*(.631+.596*H(87,seed));
          const axis=side<0?start:end,size=r*(.513+.457*H(69,seed));
          const h=size*(.864*u+.731*H(seed,3)-1.128);
          spray(axis,a,size,h,size*(.155+.247*H(0,seed)),seed,side,.879+.18*u);
        }
        {
          const l=r*(.723+.536*H(key,8));
          spray(end,turn-.172,l,l*(u-.391),l*.251,key,0,.917+.187*u);
          spray(p,turn+.091,len*1.014,high+.292*len,len*.296,key-12,0,.916);
        }
        // 越冬的小球果只落在外梢，年初花序比叶先下垂。
        if(j===1&&k%3===1&&(bud||amber)){
          const tone=bud?'#987045':'#614432';
          for(let i=-1;i<=1;i++){
            const d=pair(end,turn+i*.81,.099+.032*i,-.122+.073*i);
            rootLine(m,[end,d],.01,.008,dry,M.bark,3);
            const v=pair(d,turn+.28,.046,bud?-.34-.05*i:-.147);
            m.stem(d,v,bud?.023:.042,bud?.017:.031,tone,M.bark,5);
          }
        }
      }
    }
    // 逐段穿过原有控制点。主干和分叉分别按实际中心线连接。
    const soften=(rows,count)=>{
      const out=[rows[0]];
      for(let i=0;i+1<rows.length;i++){
        const a=rows[i-1]||rows[i],b=rows[i],c=rows[i+1],d=rows[i+2]||c;
        for(let j=1;j<=count;j++){
          const t=j/count,t2=t*t,s=t2*(3-2*t);
          out.push(b.map((x,k)=>x+(c[k]-x)*s+.446*t*(1-t)*((1-t)*(c[k]-a[k])-t*(d[k]-x))));
        }
      }
      return out;
    };
    const elbow=(trunk,h)=>{
      for(let i=1;i<trunk.length;i++)if(trunk[i][2]>=h){
        const a=trunk[i-1],b=trunk[i];
        return mix3(a,b,(h-a[2])/(b[2]-a[2]));
      }
      return trunk.at(-1);
    };
    function arbor(x,y,span,face,k,limbs){
      const z=foot(x,y)-.21,pt=([d,s,h])=>[x+span*(d*Math.cos(face)-s*Math.sin(face)),
        y+span*(d*Math.sin(face)+s*Math.cos(face)),z+span*h];
      const sd=k+591,main=limbs[0].map(pt),trunk=soften(main,4);
      m.sway=-992;
      rootLine(m,trunk,.547*span,.051*span,knot,M.bark,14);
      for(let i=0;i<8;i++){
        const a=i*TAU/8+.79*H(k,11),l=span*(.711+H(sd,i)*1.13);
        const A=pair(main[1],a,.22*span,.58*H(sd,i+8)),B=pair(main[0],a+.16,l*.54,0);
        B[2]=Math.max(z+.214,foot(B[0],B[1])+.205);
        const C=pair(main[0],a-.11,l,0);
        C[2]=foot(C[0],C[1])-.091;
        const q=mix3(A,B,.541);q[2]+=.137;
        rootLine(m,[A,q,B,C],.286*span,.037,i%3?knot:dry,M.bark,6);
        const e=pair(B,a+.436,.731,-.421);e[2]=foot(e[0],e[1])-.159;
        rootLine(m,[B,mix3(B,e,.69),e],.082,.007,old,M.bark,4);
      }
      m.sway=sw;
      for(let i=0;i<limbs.length;i++){
        const nodes=limbs[i].map(pt);
        if(i)nodes[0]=elbow(trunk,nodes[0][2]);
        const L=i?soften(nodes,3):trunk,tip=L.at(-1),a=Math.atan2(tip[1]-y,tip[0]-x);
        const r=i?.142+H(sd,i+42)*.083:.356;
        if(i)rootLine(m,L,span*r,.024,i%3?knot:old,M.bark,7);
        for(let j=0;j<3;j++){
          const pos=L.length-1-(i?3:4)*(.069+.867*H(k+41,i*3+j)),part=Math.floor(pos);
          const t=a+1.462*(j-1)+.37*(H(k+i,j)-.5),origin=mix3(L[part],L[part+1],pos-part);
          const f=span*(.572+.883*H(k+34,i+j*17)),u=pair(origin,t,f,span*(.621+H(k+4,i*3+j)*1.741));
          const q=pair(mix3(origin,u,.614),t+.6,.116,.121);
          rootLine(m,soften([origin,q,u],2),span*.054,.013,dry,M.bark,5);
          m.sway=.077;
          tuft(u,span*(.764+.581*H(k+8,j+5*i)),t,k+7*i+j,1+(j%2));
          m.sway=sw;
        }
        m.sway=.054;
        tuft(tip,span*(1.251+.541*H(k+8,i)),a,k+123+i,2);
        m.sway=sw;
      }
    }
    // 林下拣有土的缝，不把岸边画成一圈花圃。低枝挑出的新芽与林下叶片有不同的透光度。
    function berries(x,y,z,t,f,sd){
      const p=[x,y,z-.049],v=pair(p,t,.23*f,.779*f);
      rootLine(m,[p,mix3(p,v,.67),v],.015,.006,'#668749',M.leaf,4);
      for(let i=0;i<5;i++){
        const a=t+i*2.397,w=.179*(1-i*.079)*f;
        const q=mix3(p,v,.16+i*.163),r=pair(q,a,w*1.54,.091*f);
        leaf(q,r,w*.595,a,tint(greens[i<=2?1:2],.91+.17*H(sd,i)));
        if(i>1){
          const photo=amber?'#d48b4a':sd%3===0?'#b6b7f1':'#f7ebc6';
          const c=pair(q,a,w*.561,.114*f);
          for(let k=0;k<5;k++){
            const b=k*TAU/5,a1=pair(c,b,.066*f,.039*f),a2=pair(c,b+.91,.054*f,.048*f);
            m.tri(c,a1,a2,photo,M.flat);
          }
        }
      }
    }
    // 冬天芦秆会折，灌木会露出枝节，只有完全退到滩底的草芽藏到春天。
    // 同一根茎保留分叉和败絮的支点，冻住的残叶多半垂在背风一侧。
    function overwinter(p,size,k,axis,tall){
      const z=p[2],tip=(base,a,d,h)=>pair(base,a,d*size,h*size);
      const shade=H(k,682),old=shade>.57?'#705041':'#675343',cane=shade>.42?'#a27847':'#8f754d';
      const frost='#cad9dd',faded='#b79b70',core='#554135';
      for(let j=0;j<(tall?5:3);j++){
        const d=k*113+j*7,t=H(d,1),a=axis+2.398*j+.461*(H(k,j)-.7);
        const len=.178+.279*H(d,2),rise=(tall?1.071:.694)*(.572+.712*t);
        const hot=z<WL+.514;
        const sag=(hot?.209:-.048)+.116*H(d,483);
        const ash=H(d,6)>.64?'#a78957':shade>.6?'#88704f':'#716250';
        const end=j===0&&tall?'#d0af7a':ash;
        flora.leaf(m,p,a,len,rise*.457-sag,.916*rise,.026+.025*size,
          core,end,d+19,3,3,2);
        if((k+j)%3===0)flora.leaf(m,p,a-.341,len*.614,.612*rise,1.142*rise,
          .069*size,old,'#c6a273',d+47,3,2,2);
        if(!tall||j>2)continue;
        const b=tip(p,a,len*.319,.547*rise);
        const elbow=tip(b,a+.603,len*.344,rise*.379);
        const head=tip(elbow,a+.127,len*.258,rise*(.205+.176*H(d,69)));
        rootLine(m,[p,b,elbow,head],.014*size,.004*size,cane,M.leaf,4);
        const spur=tip(b,a+2.028,len*.291,.291*rise);
        rootLine(m,[b,spur],.008*size,.003*size,old,M.leaf,3);
        if(j===2&&t>.581){
          // 一两颗暗赭的果实挂在枝端，果柄从分叉往下垂。
          const near=tip(spur,a+.46,.031,-.054);
          rootLine(m,[spur,near],.004,.002,'#825134',M.leaf,3);
          mound(m,near[0],near[1],near[2]-.065*size,.042*size,.037*size,.079*size,'#9a4931',M.leaf,d+63,5,true);
        }else{
          const point=tip(head,a+.287,.149,.083);
          const cap=H(d,71)>.72?frost:faded;
          rootLine(m,[mix3(elbow,head,.16),head,point],.019*size,.005*size,cap,M.leaf,4);
          for(let i=0;i<3;i++){
            const bristle=mix3(elbow,head,.296+.244*i);
            const off=a+(i===1?-.617:.634);
            flora.leaf(m,bristle,off,.096*size,(.134+.111*t)*size,.241*size,
              .022*size,cane,i===1?faded:cap,d*7+i,3,2,1);
          }
        }
      }
      if(tall&&H(k,4)>.37){
        // 球果上还有枯黄，斜下方留一点过冬的深色常绿叶。
        const az=axis+.711;
        const mid=tip(p,az,.23,.891),top=tip(mid,az+.469,.292,.589);
        rootLine(m,[p,mid,top],.033*size,.006*size,old,M.leaf,5);
        for(let i=0;i<6;i++){
          const a=az+2.39*i,l=size*(.137+.151*H(k,i));
          const q=mix3(mid,top,.136*i);
          flora.leaf(m,q,a,l,-.428*l,.871*l,.32*l,
            '#294647',i===4?'#b4c7c9':i%2?'#577567':'#678479',k+i,0,3,2);
        }
      }
    }
    {
      const banks=[
        [19.296,.822,1.339,.789,1.71],[20.923,1.032,.881,.609,1.16],
        [22.588,.473,.94,.42,.972],[23.791,.299,.471,.253,.535],
        [26.97,.419,1.31,.457,.947],[29.38,1.246,1.103,.763,1.291],[31.374,4.493,.569,1.661,1.22],
        [28.737,7.899,1.177,.634,1.127],[27.318,8.499,.728,.462,.879],
        [22.04,9.679,.912,.474,.713],[19.574,7.887,.864,.719,1.282],[18.561,3.861,.941,1.172,.909]
      ];
      for(let k=0;k<banks.length;k++){
        const [u,v,rx,ry,z]=banks[k];
        const towards=Math.atan2(4.38-v,25-u);
        for(let i=0;i<28;i++){
          const sd=k*80+i+34,a=i*2.4+k*6.87,f=Math.sqrt(H(k+23,i));
          const x=u+rx*f*Math.cos(a),y=v+ry*f*Math.sin(a),h=foot(x,y);
          if(h<WL+.07||y<0||(x<18&&y>3.11))continue;
          const s=(.167+.861*H(sd,51))*z;
          m.sway=.024;
          const p=[x,y,h-.051];
          if(snow){
            const span=s*(.594+.488*H(sd,247));
            if(i<7&&span>.207&&H(sd,73)>.194)overwinter(p,span,sd,towards,i<=2);
            m.sway=sw;continue;
          }
          if(i<5)flora.fern(m,p,s*1.153,towards+a*.17,sd,i%2===1,amber,6);
          else if(i<8)berries(x,y,h,towards+.73*H(sd,771),s*1.311,sd);
          else if(i<12)flora.thicket(m,p,s*.874,sd,greens[0],greens[(i%2)+2],6,.182);
          else flora.sedge(m,p,s*.478,sd,amber&&i%4!==1,i%3===2,4);
          m.sway=sw;
        }
      }
    }
    {
      // 风从左边山口吹来，树后有灌丛，朝向光井一侧只留低草和种穗。
      const clumps=[[18.56,-1.99,1.87,1.94,1.423],[21.003,-.872,1.313,1.682,1.375],
        [22.811,-1.623,1.642,2.841,.989],[25.208,-3.087,2.341,1.073,.922],
        [27.081,-1.143,1.601,1.961,1.344],[29.138,-2.117,1.537,1.671,1.681],
        [30.716,.873,1.641,.987,.913],[22.3,.357,1.421,.813,1.126]];
      for(const [n,[u,v,A,B,R]] of clumps.entries())for(let i=0;i<72;i++){
        const k=n*79+i+211,d=Math.sqrt(H(k,291)),a=2.391*k;
        const x=u+A*d*Math.cos(a),y=v+B*d*Math.sin(a);
        if(Math.hypot(x-24,y-24)>rimR(Math.atan2(y-24,x-24))-.261||shoreDist(x,y)<.16)continue;
        const p=[x,y,foot(x,y)-.079],f=R*(1.122-.286*d)*(.467+.551*H(k,149));
        if(snow){
          if(i<17&&f>.335)overwinter(p,f*(i<4?1.139:.739),k,a,i<6);
          continue;
        }
        if(i<6){
          const tip=pair(p,a,.37*f,1.275*f);
          rootLine(m,[p,mix3(p,tip,.591),tip],.064*f,.023*f,old,M.bark,4);
          flora.thicket(m,tip,f*1.141,k,greens[0],greens[i%2+2],9,.36);
          flora.thicket(m,mix3(p,tip,.506),f*.713,16*k,greens[0],greens[1],7,.13);
        }
        else if(i<11)flora.fern(m,p,f*.89,a,k,true,amber,5);
        else if(i<17)berries(x,y,p[2],a,f*1.518,k);
        else flora.sedge(m,p,f*.471,k,amber||i%16===2,i%2===1,3);
      }
    }
    // 泉边低枝曾横在窄道的脸高。沿树干先上扬、再向水面挑，枝梢和分杈一起抬起。
    // 不增加道路碰撞体，保留原本可走的整条石道。两岸共用下垂幅度。
    arbor(19.083,1.169,1.131,.107,407,[
      [[0,0,-.55],[.02,.16,1.26],[.39,.23,3.48],[.44,-.028,5.984],[.808,-.061,8.373],[.363,-.521,11.281],[1.47,-.715,13.259]],
      [[.419,.121,4.64],[.646,.664,6.179],[1.424,1.195,7.453],[2.344,1.338,7.851],[3.116,1.922,8.967]],
      [[.44,.043,5.761],[-.063,.391,7.12],[-.542,1.142,8.127],[-1.21,2.472,8.631]],
      [[.81,-.014,8.086],[1.364,.319,8.894],[2.616,.38,9.251],[3.743,.542,10.441]],
      [[.39,-.47,10.78],[-.353,-1.028,11.471],[-1.353,-.98,12.622],[-2.1,-.793,12.675]],
      [[.446,-.137,6.217],[.67,-.491,7.007],[.216,-1.389,8.022],[-.418,-1.893,9.582]]]);
    arbor(30.934,2.17,.83,2.87,121,[
      [[0,0,-2.451],[.06,.11,1.42],[.39,-.142,3.161],[.668,.223,4.382],[1.413,.436,6.942],[2.142,.244,10.24],[3.054,.697,12.613]],
      [[.743,.233,4.628],[.412,-.167,6.778],[.265,-.777,8.801],[.693,-1.269,10.118],[1.179,-2.279,10.971]],
      [[1.374,.406,6.73],[2.107,-.17,8.382],[3.06,-.911,9.639],[4.294,-1.082,10.381]],
      [[1.001,.261,5.567],[1.54,1.273,7.658],[1.522,2.098,9.421],[2.17,2.57,11.096]],
      [[.694,.318,4.419],[-.177,.907,6.419],[-.952,.864,8.546],[-1.58,.714,10.792]]]);
  }
  function pond(m,o){
    const foot=springBank(m,o);
    springStones(m,o,foot);
    wellWood(m,o,foot);
    const padsAt=m.w.length;
    const pads=[[20.226,2.956,.349],[20.643,3.351,.271],[21.146,2.698,.251],[22.734,2.134,.365],
      [26.152,2.397,.374],[26.589,2.771,.244],[26.706,2.046,.173],[27.407,2.226,.219],
      [28.296,5.357,.296],[29.021,5.773,.235],[27.407,6.333,.229],[20.72,6.68,.449],
      [21.422,6.903,.287],[20.114,6.389,.269],[21.722,7.472,.328],[20.954,7.64,.196]];
    const sw=m.sway;
    m.sway=.052;
    if(!o.snow)for(const [i,[x,y,r]] of pads.entries()){
      const z=WL+.042+i*.002;
      lilyPad(m,x,y,z,r,i*1.619,o.season==='autumn'?i%3?'#868d4e':'#b6a359':i%3?'#538955':'#739d57');
      if(i%3===0&&o.season!=='autumn')lily(m,x,y,z,r*.717,i,!!(i%2));
    }
    const reedAt=m.w.length;
    // 七处浅水带在上下游的岩块之间留出扇面。花序顺着水光挑起，苞叶隔年压低。
    typha(m,o,foot);
    m.sway=sw;
    return [padsAt,reedAt,m.w.length];
  }
  function typha(m,o,foot){
    const sw=m.sway,start=m.w.length;
    for(const [i,[x,y,t,s]] of [[21.812,1.908,1.197,.83],[26.348,1.472,1.047,.624],
      [19.749,4.948,.359,.64],[29.186,2.617,1.706,.893],[29.976,5.612,2.732,.749],
      [20.359,7.532,-1.186,.674],[26.92,7.38,-1.832,.714]].entries()){
      const dry=o.snow||o.season==='autumn';
      m.sway=0;
      for(let j=0;j<16;j++){
        // 旧根茎曾是一根近半格粗的空筒，部分陷在石块里，另一些离开了岸坡。
        // 每片叶鞘单独埋进有沉积的三角面。露出水面的部分按生长年限变化。
        const sd=i*409+j+72,age=H(sd,107),stem=j%7===0;
        const a=t+(stem?1.712:2.954)*(H(i+51,j)-.5);
        const k=stem?.026:.082,[u,v]=radial(x,y,a,k*(.284+.716*H(i,17+j)),0);
        const z=foot(u,v)-.087,A=[u,v,z],below=WL-z;
        const length=below+s*(stem?1.521:1.162)*(.678+H(i+12,j)*.989);
        const outer=.09+.32*age+.173*H(i+69,j),tilt=.617*(H(i+326,j)-.5);
        const turn=f=>a+tilt*f;
        const point=(t,d,f=0)=>radial(u+Math.cos(turn(t))*d,v+Math.sin(turn(t))*d,turn(t)+1.571,f,z+t*length);
        if(stem){
          // 弯茎连续穿过雌花序。顶部圆收，伸出的残梗比绒穗纤细，冻后留下两三撮翻开的旧絮。
          const dir=.069+.237*H(sd,41),base=.574+.085*H(sd,64);
          const axis=t=>point(t,dir*t*t);
          rootLine(m,[A,axis(.307),axis(.462),axis(base),axis(.779),axis(.921),axis(1)],
            .013,.0027,dry?'#ae8e5f':'#8f9656',M.leaf,5);
          const rad=.02+.012*H(sd,318),head=.253+.061*H(sd,235),tone=j===7?'#78472c':dry?'#94724d':'#885538';
          const height=base+head,n=8;
          let prev;
          for(const [f,w] of [[0,.197],[.034,.79],[.097,1],[.423,1.064],[.824,.977],[.942,.88],[.984,.563],[1,.131]]){
            const t=base+f*head,C=axis(t);
            const ring=Array.from({length:n},(_,k)=>{
              const b=k*TAU/n+.13*f,d=rad*w*(.942+.093*H(sd+3*k,21));
              const u=Math.cos(b),v=Math.sin(b);
              const color=mix3(g3.hex(tone),g3.hex('#d3a366'),.278*f*f+.134*H(sd+k,3+f));
              return {p:[C[0]+u*d,C[1]+v*d,C[2]-.18*u*d],
                n:unit(u,v,f<.097?-1+f*10:f<.892?0:(f-.892)*11),c:tint(color,.754+.277*f+.18*H(k,sd))};
            });
            if(prev)for(let k=0;k<n;k++){
              const l=(k+1)%n,p=prev[k],q=prev[l],r=ring[l],s=ring[k];
              m.triN(p.p,q.p,r.p,p.n,q.n,r.n,p.c,q.c,r.c,M.leaf);
              m.triN(p.p,r.p,s.p,p.n,r.n,s.n,p.c,r.c,s.c,M.leaf);
            }
            prev=ring;
          }
          const tufts=dry?8:3;
          for(let k=0;k<tufts;k++){
            const t=height-(.027+.403*H(k+33,sd))*head,b=a+2.4*k;
            const p=axis(t),d=rad*(1.059+H(k,sd)*.424);
            const end=radial(...p.slice(0,2),b,d,p[2]+.011+.032*H(sd,k+76));
            const fade=mix3(g3.hex(tone),g3.hex('#e2cfa0'),dry?.759:.284);
            // 茸丝从花序内部挑出，斜光能看见亮毛边。
            m.tri(p,radial(...end.slice(0,2),b+1.02,.008,end[2]-.011),end,fade,M.leaf);
          }
        }else{
          // 叶尖弯垂时，横截面也绕着主脉转。取曲线的切向求叶面法线。
          const wide=.012+.014*H(sd,11),roll=(H(sd,181)-.53)*2.6;
          const fall=age*(dry?1.41:1.167),bend=.938+fall;
          const low=g3.hex(dry?'#655740':'#465b39');
          const spot=mix3(g3.hex(dry?'#917453':'#5e8146'),g3.hex(dry?'#c7ac74':'#a6b465'),H(sd,311));
          const tip=g3.hex(dry?'#e8ce98':age>.869?'#bb9152':'#ced578');
          const axis=t=>{
            const k=t*t,dist=outer*(.103*t+.996*k-.196*k*t)+.071*k*t;
            const p=radial(u,v,turn(t),dist,0);
            // 泥里裹紧的叶鞘先探出水面。老叶上半段再向池中搭下来。
            p[2]=z+below*t*(2.-t)+(length-below)*Math.sin(bend*t)/Math.max(1.,.704*bend);
            return p;
          };
          let last;
          const face=(p,q,r)=>m.triN(p.p,r.p,q.p,p.n,r.n,q.n,p.c,r.c,q.c,M.leaf);
          for(const [k,w] of [[0,.49],[.176,.854],[.317,1],[.526,.933],[.677,.82],[.79,.714],
            [.879,.631],[.952,.51],[.989,.313],[1,.095]]){
            const c=axis(k),m0=axis(k-.002),m1=axis(k+.002);
            const [dx,dy,dz]=unit(m1[0]-m0[0],m1[1]-m0[1],(m1[2]-m0[2])/ZK);
            const b=turn(k)+roll*k*k,cs=Math.cos(b),sn=Math.sin(b);
            const [nx,ny,nz]=unit(-cs*dz,-sn*dz,cs*dx+sn*dy);
            const brush=mix3(mix3(low,spot,Math.min(1,k*1.78)),tip,k*k*.713);
            const row=[-1,0,1].map(side=>{
              const l=side*w*wide,h=side?.269*w*wide:0;
              const tilt=side*(.341-.142*k);
              return {p:[c[0]+l*(ny*dz-nz*dy)+h*nx,c[1]+l*(nz*dx-nx*dz)+h*ny,c[2]+ZK*(l*(nx*dy-ny*dx)+h*nz)],
                n:unit(nx+tilt*sn,ny-tilt*cs,nz),c:tint(brush,side?.858+.091*side:1.12)};
            });
            if(last)for(let b=0;b<2;b++){
              face(last[b],last[b+1],row[b]);face(last[b+1],row[b+1],row[b]);
            }
            last=row;
          }
        }
      }
    }
    for(let j=start;j<m.w.length;j++){
      const h=m.p[3*j+2]-m.oz-WL;
      m.w[j]=Math.min(.091,Math.max(0,h*.042));
    }
    m.sway=sw;
  }
  // 泉底有三种轮廓。背流处生出轮状小叶，溪线里是狭长的带叶，较浅的砂缝里长短柄阔叶。
  // 每个叶节共用一个位移码，根部静止，叶脉和两缘不会在水流里脱开。
  function brookCurrent(x,y){
    // 在落水处向西散开，沿深槽绕过南侧石坎。石背短草略逆着回水抬头。
    return 2.719-.49*Math.sin(.57*x+.411*y)+.432*Math.sin(.71*y-.613*x);
  }
  function waterPlant(m,u,v,z,h,sd,kind,season){
    const winter=season==='winter',autumn=season==='autumn';
    const flow=brookCurrent(u,v),az=Math.round(flow*32/TAU+32)%32;
    const wet=H(sd,786),rank=Math.floor(15*H(Math.floor(u+.64*v),Math.floor(v+1.97*u)));
    const light=Math.min(1,Math.max(0,(z+20)/13)),bronze=autumn||wet>.813;
    const ink=g3.hex(winter?'#454f4a':'#284c47');
    const leaf=g3.hex(winter?'#7c9270':bronze?'#b09b54':wet<.416?'#6eb79a':'#88af5f');
    const yellow=g3.hex(autumn?'#d79447':winter?'#a09d6a':'#cdd878');
    const tone=t=>mix3(ink,leaf,t*(.863+.175*light));
    h=Math.min(h*(winter?.619:1.126),WL-z-.414);
    // 低矮的匍枝和寒季短叶不能被整株高草的位移压在泥里。低四位量化叶长。
    const flex=Math.max(1,Math.min(15,Math.round(h*7)))/32;
    const vertex=(p,n,c,t,edge=-1)=>{
      p.n=n;p.c=c;
      // 同一植株的根、轴、叶缘随同一水团运动。按叶高分成四段。
      p.w=4+(rank*512+az*16+flex+(edge>0?8:edge===0?.5:0)+Math.round(4*Math.min(1,t)))/8192;
      return p;
    };
    const put=(a,b,c)=>{
      m.triN(a,b,c,a.n,b.n,c.n,a.c,b.c,c.c,M.leaf);
      const j=m.w.length-3;
      m.w[j]=a.w;m.w[j+1]=b.w;m.w[j+2]=c.w;
    };
    const point=(p,a,x,y,rise)=>[p[0]+Math.cos(a)*x-Math.sin(a)*y,p[1]+Math.sin(a)*x+Math.cos(a)*y,p[2]+rise];
    const o=[u,v,z],lean=Math.min(.593,h*(.089+.114*wet));
    const stream=(p,t)=>point(p,flow,lean*t*t,.053*t*Math.sin(sd+5.3*t),0);
    if(kind===3){
      // 贴底的侧芽随水流向下游倒伏。只让低处重叠，梢部错开露出浅色的新叶。
      const tip=mix3(g3.hex(winter?'#73836a':autumn?'#a18c48':'#547548'),
        g3.hex(winter?'#97a386':autumn?'#cca059':'#98b05b'),.159+.591*wet);
      const n=(winter?3:5)+(sd&1);
      for(let j=0;j<n;j++){
        const t=(j+.51)/n,d=H(j+33,sd),r=h*(.17+.322*d);
        const a=flow+(t-.5)*(2.517+.961*H(sd,7))+.189*(H(sd,j)-.5);
        const ht=h*(.579+.513*H(j,sd))*(1.-.507*Math.abs(t-.48));
        const width=(.03+.036*H(j,sd+24))*(winter?.739:1.);
        const x=u+.026*Math.cos(a),y=v+.026*Math.sin(a);
        const base=vertex([x,y,z-.013],[0,0,1],ink,0,0);
        const dir=(b,lift,turn)=>{
          const q=a+.282*b*turn;
          return unit(-Math.cos(q),-Math.sin(q),lift);
        };
        let last;
        for(const [w,f,layer] of [[.512,.198,.274],[1,.541,.653],[.851,.793,.892],[.473,.942,.961]]){
          const q=a+.331*(d-.6)*f,nonlinear=r*f*f;
          const p=point([x,y,z],q,nonlinear,.022*f*Math.sin(j+f*2.86),ht*layer);
          const color=mix3(ink,tip,.145+.784*f);
          const rim=side=>vertex(point(p,q,0,width*w*side,side*.36*width*w),
            dir(side,.489+.587*f,f),tint(color,1.+.085*side),f,side);
          const left=rim(-1),right=rim(1);
          if(!last)put(base,left,right);
          else{put(last[0],left,last[1]);put(left,right,last[1]);}
          last=[left,right];
        }
        const p=point([x,y,z],a+.331*(d-.6),r,.019*Math.sin(j+2.86),ht*(.914+.143*d));
        put(last[0],vertex(p,dir(0,1.325,0),tip,1,0),last[1]);
      }
      return;
    }
    if(kind===1){
      const count=winter?1:2+(sd&1),rings=winter?4:6;
      for(let j=0;j<count;j++){
        const a=sd*2.371+j*2.198,ht=h*(.62+.316*H(sd,j+91));
        const spread=(.146+.187*H(sd,j+27))*(winter?.531:1);
        let prev;
        for(let i=0;i<=rings;i++){
          const t=i/rings,bend=a+.67*t,lit=tone(.22+.72*t);
          const p=stream(point(o,bend,.018+spread*t,.079*t*Math.sin(t*5+a),ht*t),t);
          const n=unit(Math.cos(bend),Math.sin(bend),.41);
          const ring=[];
          for(let k=0;k<4;k++){
            const theta=bend+1.571*k,radius=(.019-.009*t)*(.84+.247*wet);
            ring.push(vertex(point(p,theta,radius,0,0),unit(Math.cos(theta),Math.sin(theta),.127),
              tint(lit,1.02+.187*Math.cos(theta)),t));
          }
          if(prev)for(let k=0;k<4;k++){
            const l=(k+1)%4;
            put(prev[k],prev[l],ring[l]);put(prev[k],ring[l],ring[k]);
          }
          prev=ring;
          if(!i)continue;
          const base=vertex(p,n,lit,t,0);
          if(i===rings)for(let k=0;k<4;k++)put(ring[k],ring[(k+1)%4],base);
          // 叶序逐节错开，近梢收小。中脉的光从叶枕连续延伸到收圆的叶尖。
          for(let b=0;b<2;b++){
            const swing=H(sd+63*b+j*13,i+54),sideways=(swing-.5)*.74;
            const turn=a+b*2.895+2.161*i+.41*H(sd+b,i);
            const len=(.179+.087*H(i+21,sd*9+b))*(1.08-.46*t*t)*(winter?.665:1);
            const lift=len*(.384+1.367*t+.301*wet),width=len*(.151+.116*wet+.042*swing);
            const dye=mix3(lit,yellow,.036+.071*H(sd+i,b)+.094*t*t);
            // 枕部窄，叶片微合，离轴后顺水舒展。下部叶片外悬，梢上的嫩芽向光收拢。
            const profile=(f,side,span)=>{
              const tilt=sideways*f,dir=turn+.619*tilt;
              const arc=f*(1.+(.924-.653*t)*(1.-f));
              const wing=side*(1.+.281*side*sideways)*width*span;
              const p0=point(p,dir,len*f,wing+.22*width*tilt,lift*arc+wing*(.215*side+.517*tilt));
              return vertex(p0,unit(Math.cos(dir+.357*side),Math.sin(dir+.357*side),.812+.778*f),
                tint(dye,.733+.078*side+.243*arc+.117*(1.-Math.abs(side))),t,side);
            };
            let pair;
            for(const [f,span] of [[.138,.414],[.418,1],[.691,.885],[.9,.583]]){
              const left=profile(f,-1,span),right=profile(f,1,span);
              if(!pair)put(base,left,right);
              else{put(pair[0],left,pair[1]);put(left,right,pair[1]);}
              pair=[left,right];
            }
            put(pair[0],profile(1,0,0),pair[1]);
          }
        }
      }
      return;
    }
    const broad=kind===2,cuts=broad?6:9,N=(winter?3:5)+(sd&1);
    for(let j=0;j<N;j++){
      const age=j/N,a=sd*.649+2.399*j+.28*H(sd,j+7),phase=H(j+47,sd)*TAU;
      const ht=h*(.819+.22*H(sd,j+67))*(1-.456*age)*(broad?.768:1);
      const width=(broad?.148:.063)*(.684+.574*H(sd+79,j));
      const radius=(.069+.438*age)*(broad?1.098:.781)*(winter?.612:1);
      const tip=mix3(leaf,age>.554&&bronze?g3.hex('#c57f49'):yellow,.169+.358*H(sd+83,j));
      let last;
      for(let i=0;i<=cuts;i++){
        const t=i/cuts,f=t*t,curve=phase+t*(broad?3.125:5.717);
        const turn=a+t*(2.79*H(j,sd+74)-1.395)+.317*Math.sin(curve);
        const lift=t+age*(t*.339-t*f*.7);
        const p=stream(point(o,a,.024+radius*t*(.681+.443*t),.084*t*Math.sin(curve),ht*lift),t);
        const r=width*(broad?.149+.893*Math.sin(Math.PI*t*t):.697+.287*Math.sin(t*3.72))*
          (1-.865*f*f)*(1+.091*Math.sin(11.27*t+phase));
        const c=mix3(tone(.12+.771*t),tip,t*(.459+.407*t));
        const row=[-1,0,1].map(side=>{
          const n=turn-.403*side;
          return vertex(point(p,turn,side?.209*r:0,side*r,side?0:.32*r),
            unit(-Math.cos(n),-Math.sin(n),.119+.682*f+.222*age),tint(c,side?.901+.083*side:1.106),t,side);
        });
        if(last)for(let b=0;b<2;b++){
          put(last[b],last[b+1],row[b]);put(row[b],last[b+1],row[b+1]);
        }
        last=row;
      }
    }
  }
  const wakePaths=new WeakMap();
  function swimWake(c,t,eye,phase){
    if(!c.orbit)return null;
    let q=wakePaths.get(c);
    const radius=c.orbit,speed=c.sp||.2,margin=c.spread||0;
    const dx=eye?eye[0]-c.u:0,dy=eye?eye[1]-c.v:0,dz=eye?(eye[2]-c.z)/ZK:0;
    const reach=1.15+c.len*.87+radius*.37;
    const near=eye&&dx*dx+dy*dy+dz*dz<(radius+margin+reach)**2;
    if(!near&&!q)return null;
    if(!near&&q.t<=t&&Math.abs(q.rate)+Math.abs(q.turn)+1-q.scale+Math.abs(q.pace-1)+Math.abs(q.x)+Math.abs(q.y)<.0001){
      q.t=t;q.x=q.y=q.rate=q.turn=q.escape=q.vx=q.vy=0;q.dx=q.dy=null;q.pace=q.scale=1;
      return q;
    }
    if(!q||t<q.t){
      q={t,dx,dy,vx:0,vy:0,extra:0,pace:1,scale:1,rate:0,turn:0,x:0,y:0,steer:Array(c.school||1).fill(0)};
      // 首次看见这条轨道时若相机正落在鱼身里，在同一条弧上挑一个空位。
      // 已经游动的个体不再重选相位。
      if(!c.school&&near){
        const gap=a=>Math.hypot(dx-radius*Math.cos(a),dy-radius*.72*Math.sin(a),dz);
        const clear=.206+c.len*.634;
        let best=gap(phase);
        for(let k=1;k<=8&&best<clear;k++){
          const offset=k*Math.PI/8*Math.sign(speed),d=gap(phase+offset);
          if(d>best){q.extra=offset;best=d;}
        }
      }
      wakePaths.set(c,q);
    }
    const dt=Math.min(.14,t-q.t);
    if(dt<=0)return q;
    q.t=t;
    let danger=0,shrink=0,awayX=0,awayY=0;
    const clamp=x=>Math.min(1,Math.max(0,x));
    const distance=Math.hypot(dx,dy/.72),w=distance||1,px=dx/w,py=dy/w;
    const critical=.373+c.len*.47;
    const gap=Math.max(0,distance-radius-margin);
    const side=near?clamp(1.69-Math.hypot(gap,dz)/(critical*1.76+.43)):0;
    const oldRadius=radius*q.scale,approach=phase+q.extra-speed*dt;
    const stride=c.school?Math.min(.97,Math.max(c.school>7?.159:.21,1.02*c.len/radius)):0;
    if(near){
      for(let i=0;i<(c.school||1);i++){
        const turn=phase+q.extra+i*stride,co=Math.cos(turn),si=Math.sin(turn);
        const lane=c.school?Math.sin(i*2.1)*margin:0;
        const rx=radius+lane,ry=radius*.72+lane*.65;
        const du=dx-co*rx,dv=dy-si*ry,d=Math.hypot(du,dv,dz);
        danger=Math.max(danger,clamp((reach-d)/(reach*.731)));
      }
      const pos=distance/radius,border=Math.max(.29,1.074-critical*.62/radius);
      if(pos>border)q.flank=true;
      else if(pos<Math.max(.211,border-.176))q.flank=false;
      if(q.flank){
        if(c.school){
          const shift=(critical+margin+.132)*1.412*danger;
          awayX=-px*shift;awayY=-py*shift;
        }else{
          const beta=(critical+.142)/(radius*.746);
          shrink=side*Math.min(.771,Math.max(.12,(1+beta-pos)*.674));
          awayX=-px*shrink*radius;awayY=-py*shrink*radius;
        }
      }
    }
    if(near&&!c.school&&q.dx!=null){
      // 游者切过轨道时提前往侧面绕。一次经过只选一侧，避免正面迎上时左右犹豫。
      const mx=(dx-q.dx)/dt,my=(dy-q.dy)/dt,d=Math.hypot(mx,my);
      const gain=1-Math.exp(-8.2*dt),f=Math.min(1,3.63/(d||1));
      q.vx+=((mx*f)-q.vx)*gain;q.vy+=((my*f)-q.vy)*gain;
      const drift=Math.hypot(q.vx,q.vy),x=q.vx/(drift||1),y=q.vy/(drift||1);
      const where=dx*x+dy*y,cross=dy*x-dx*y;
      if(drift>.377&&where<(q.escape?radius+critical:radius*.485)&&Math.abs(cross)<radius+critical){
        if(!q.escape){
          const u=Math.cos(approach)*oldRadius+q.x,v=Math.sin(approach)*oldRadius*.72+q.y;
          q.escape=Math.abs(cross)>radius*.077?-Math.sign(cross):(v*x-u*y>=cross?1:-1);
        }
        const angle=q.escape,press=clamp((drift-.377)/.591)*clamp((reach-Math.abs(dz)-gap*.37)/(.679*reach));
        const amount=Math.min(.816,Math.max(.183,(critical+.137-Math.abs(cross)*.71+radius*.267)/(radius*.788)));
        shrink+=(amount-shrink)*press;
        awayX+=(-y*angle*radius*amount-awayX)*press;
        awayY+=(x*angle*radius*.72*amount-awayY)*press;
      }else q.escape=0;
    }else q.escape=q.vx=q.vy=0;
    q.dx=near?dx:null;q.dy=near?dy:null;
    const target=1+danger*Math.max(.061,Math.min(c.school?.71:1.17,1.079/Math.abs(speed)-1));
    const gain=1-Math.exp(-4.13*dt),pace=q.pace;
    q.pace+=(target-q.pace)*gain;
    q.extra=(q.extra+speed*dt*((pace+q.pace)*.5-1))%TAU;
    if(!c.school){
      const rate=q.escape?.874:Math.min(.56,Math.abs(speed)*.94+.275);
      const desired=Math.max(-rate,Math.min(rate,(1-shrink-q.scale)*2.43));
      q.rate+=(desired-q.rate)*(1-Math.exp(-6.6*dt));
      q.scale=Math.min(1,Math.max(.229,q.scale+q.rate*dt));
    }
    let x=q.x+(awayX-q.x)*gain,y=q.y+(awayY-q.y)*gain;
    const delta=Math.hypot(x-q.x,y-q.y),top=dt*(q.escape?1.71:Math.min(.953,.381+radius*Math.abs(speed)*.61));
    if(delta>top){x=q.x+top*(x-q.x)/delta;y=q.y+top*(y-q.y)/delta;}
    if(c.school){
      let x0=-1e5,x1=1e5,y0=-1e5,y1=1e5;
      for(let i=0;i<c.school;i++){
        const turn=phase+q.extra+i*stride,lane=Math.sin(i*2.1)*margin;
        const u=Math.cos(turn)*(radius+lane),v=Math.sin(turn)*(radius*.72+lane*.65);
        x0=Math.max(x0,-radius-margin-u);x1=Math.min(x1,radius+margin-u);
        y0=Math.max(y0,-radius*.72-margin-v);y1=Math.min(y1,radius*.72+margin-v);
      }
      x=Math.max(x0,Math.min(x1,x));y=Math.max(y0,Math.min(y1,y));
    }else{
      const d=Math.hypot(x,y/.72),limit=(1-q.scale)*radius;
      if(d>limit){x*=limit/d;y*=limit/d;}
    }
    // 每条鱼根据实际位移调整头部方向。单步转角有限，松开避让后缓回原轨道。
    q.turn=0;
    for(let i=0;i<q.steer.length;i++){
      const a=phase+q.extra+i*stride,prev=approach+i*stride,lane=c.school?Math.sin(i*2.1)*margin:0;
      const sin=Math.sin(a),cos=Math.cos(a);
      const vx=x-q.x+cos*(q.scale*radius+lane)-Math.cos(prev)*(oldRadius+lane);
      const vy=y-q.y+sin*(q.scale*radius*.72+lane*.65)-Math.sin(prev)*(oldRadius*.72+lane*.65);
      const tx=-sin*(radius+lane)*speed,ty=cos*(radius*.72+lane*.65)*speed;
      const facing=Math.atan2(tx*vy-ty*vx,tx*vx+ty*vy);
      const aim=(near||Math.abs(q.rate)+1-q.scale+Math.abs(q.x)+Math.abs(q.y)>.001)?
        Math.min(1.27,Math.max(-1.27,facing)):0;
      q.steer[i]+=Math.max(-dt*1.34,Math.min(dt*1.34,(aim-q.steer[i])*gain));
      q.turn=Math.max(q.turn,Math.abs(q.steer[i]));
    }
    q.x=x;q.y=y;
    return q;
  }
  // 泉底的卵石沿本地坡度埋入。外圈沉入坡面，亮顶略偏向上游，背水侧的砂脚掩住石底。
  function springPebble(m,x,y,z,rx,ry,h,dye,seed){
    const tiny=rx<.135,N=tiny?5:9,turn=1.74*seed;
    const mid=typeof dye==='string'?g3.hex(dye):dye;
    const sx=(groundZ(x+rx,y)-groundZ(x-rx,y))/(2*rx*ZK);
    const sy=(groundZ(x,y+ry)-groundZ(x,y-ry))/(2*ry*ZK);
    const stone=(p,n,l)=>({p,n,c:tint(mid,l)});
    const tri=(a,b,c)=>m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,M.rock);
    const crown=stone([x+.12*rx*Math.sin(turn),y+.119*ry*Math.cos(turn),z+h],unit(-sx,-sy,1),1.064);
    const foot=stone([x,y,z-h-.117],[0,0,-1],.61);
    const skirt=[],ring=[],brow=[];
    for(let i=0;i<N;i++){
      const t=turn+TAU*i/N,dx=Math.cos(t),dy=Math.sin(t),r=.827+.171*H(i,seed);
      const knot=(f,k,lift,L)=>{
        const u=x+rx*r*dx*f,v=y+ry*r*dy*f,bed=groundZ(u,v);
        const midZ=z+Math.min(h*.791,bed-z)*.569;
        const height=lift<0?Math.min(bed-.164,z-.083):Math.min(z+h*.937,midZ+h*lift);
        return stone([u,v,height],unit(dx-sx*k,dy-sy*k,k),L);
      };
      skirt.push(knot(.947,.219,-1,.599));
      ring.push(knot(.96,.568,.325+.136*H(i,seed+2),.838+.043*H(i,seed+7)));
      if(!tiny)brow.push(knot(.69,1.435,.718+.054*H(i,seed+3),.991));
    }
    for(let i=0;i<N;i++){
      const j=(i+1)%N;
      tri(foot,skirt[j],skirt[i]);
      tri(skirt[i],skirt[j],ring[j]);tri(skirt[i],ring[j],ring[i]);
      if(!tiny){
        tri(ring[i],ring[j],brow[j]);tri(ring[i],brow[j],brow[i]);
        tri(brow[i],brow[j],crown);
      }else tri(ring[i],ring[j],crown);
    }
  }
  function springBed(m,o){
    const {x0,y0,nx,ny,dx,bed}=springGrid;
    const pt=(i,j)=>{
      const x=x0+dx*i,y=y0+dx*j,k=i+nx*j,z=bed[k];
      const p=[x,y,z],a=H(i,j),steep=Math.hypot(bed[k-1]-bed[k+1],bed[k-nx]-bed[k+nx]);
      const silt=Math.max(0,1-steep*.76-.16*Math.sin(x*2.14+y));
      const wash=.5+.361*Math.sin(.793*x+.431*y)+.139*Math.cos(.327*y+.316*x);
      const hue=mix3(g3.hex('#435966'),mix3(g3.hex('#94aa80'),g3.hex('#c7b28b'),wash),silt*.914);
      p.c=tint(hue,.878+.08*Math.sin(x*.913+y*1.847)+.117*a);
      p.n=unit(bed[k-1]-bed[k+1],bed[k-nx]-bed[k+nx],2*dx*ZK);
      // 两片陡坡交界处的平均法线有时恰好向上。砾石按这个点周围最陡的一段
      // 退到坡脚，保留连续权重，避免按三角形分界投出锯齿形的沉砂带。
      const gx=Math.max(Math.abs(bed[k-1]-z),Math.abs(bed[k+1]-z));
      const gy=Math.max(Math.abs(bed[k-nx]-z),Math.abs(bed[k+nx]-z));
      const run=dx*ZK;
      p.w=-978-.5*run/Math.hypot(gx,gy,run);
      return p;
    };
    const row=j=>Array.from({length:nx-2},(_,i)=>pt(i+1,j));
    // 保留可碰撞岩底，渲染时用水成砂岩与沉积带，和浮岛外层崖面分开。
    const keep=m.sway;m.sway=-978;
    const tri=(a,b,c)=>{
      m.triN(a,b,c,a.n,b.n,c.n,a.c,b.c,c.c,M.rock);
      const k=m.w.length-3;
      m.w[k]=a.w;m.w[k+1]=b.w;m.w[k+2]=c.w;
    };
    let front=row(1);
    for(let j=2;j<ny-1;j++){
      const back=row(j);
      for(let i=0;i<front.length-1;i++){
        const a=front[i],b=front[i+1],c=back[i+1],d=back[i];
        if(Math.min(a[2],b[2],c[2],d[2])>=CEIL-.0001)continue;
        tri(a,b,c);tri(a,c,d);
      }
      front=back;
    }
    m.sway=keep;
    const S=SPRING,seeds=[],stones=[];
    for(let k=0;k<236;k++){
      const t=TAU*H(k,487),r=.167+.694*Math.sqrt(H(k,518));
      const x=S.u+Math.cos(t)*r*S.ru,y=S.v+Math.sin(t)*r*S.rv,z=groundZ(x,y);
      if(z>WL-3.31||groundZ(x-.21,y+.11)<z-1.18||SHELVES.some(([u,v])=>Math.hypot(x-u,y-v)<.74))continue;
      const w=.071+H(k,42)**3*.426,stone=H(k,410);
      if(k%3||r>.68){
        // 陡坡也要有完整石底，近岸看不到悬空的断面。在缓坡的背流侧留下同色的碎砾。
        const stoneC=['#748278','#70827e','#b7ae87','#859789'][k%4];
        stones.push([x,y,w*1.041]);
        springPebble(m,x,y,z,w,w*(.59+stone*.45),Math.max(.021,w*(1.19+.87*stone)-.128),stoneC,k);
        if(z<WL-6.2&&H(k,134)>.348){
          const flow=1.19+.557*Math.sin(.58*x+.34*y);
          for(let b=0;b<4;b++){
            const a=flow+(H(k,b+653)-.5)*1.414;
            const n=w+.079+H(k,b+369)*.514;
            const px=x+n*Math.cos(a),py=y+n*Math.sin(a),pz=groundZ(px,py);
            const size=.039+.086*H(k+42,b+69)**2;
            if(pz>=WL-5.61||Math.abs(pz-z)>.526||
               Math.abs(groundZ(px+size,py)-groundZ(px-size,py))>.257||
               Math.abs(groundZ(px,py+size)-groundZ(px,py-size))>.257||
               SHELVES.some(([u,v])=>Math.hypot(px-u,py-v)<.89))continue;
            const hue=mix3(g3.hex(stoneC),g3.hex(b%2?'#5e695b':'#d8c799'),.263+.382*H(k,b+31));
            stones.push([px,py,size]);
            springPebble(m,px,py,pz,size,size*(.53+.326*H(k,b+414)),.89*size,hue,k*13+b);
          }
        }
      }
      if(k%5===0||k%7===1){
        const flow=Math.sin(.83*x+.91*y)+.65*H(k,162);
        const kind=flow<-.066?0:z>-11&&flow>.48?2:1;
        seeds.push([x,y,z,w,.86+r*1.19+H(k,849)*1.01,k,kind]);
      }
    }
    // 石子与草丛共享沉积带，草根要从石间露出。候选点先避开石冠，再比较坡度和离母株的距离。
    const settled=[];
    function grow(u,v,base,h,k,kind){
      waterPlant(m,u,v,base-.1,h,k,kind,o.season);
    }
    for(const [x,y,z,w,h,k,kind] of seeds){
      let site=null,best=Infinity;
      // 极陡处让根沿等高方向在更宽的一圈砂缝试生，已扎稳的植株不再换位。
      for(let j=0;j<231&&(j<27||!site);j++){
        // 被卵石夹住时从内圈重搜，带着更密的角步试探等高线上的空隙。
        const arc=j-63;
        const a=k*1.6107+(arc<0?j*2.399963:(arc+.367*Math.floor(arc/24))*TAU/24);
        const r=arc<0?(j===0?0:w+.119+.049*Math.floor((j-1)/4)):.243+.168*Math.floor(arc/24);
        const u=x+r*Math.cos(a),v=y+r*Math.sin(a),base=groundZ(u,v);
        if(base>WL-3.31||Math.abs(base-z)>1.39||SHELVES.some(([a,b])=>(a-u)**2+(b-v)**2<.55))continue;
        if(stones.some(([a,b,d])=>(a-u)**2+(b-v)**2<(d+.079)**2))continue;
        if(settled.some(([a,b])=>(a-u)**2+(b-v)**2<.1024))continue;
        const slope=Math.abs(groundZ(u+.09,v)-groundZ(u-.09,v))+Math.abs(groundZ(u,v+.09)-groundZ(u,v-.09));
        const cost=slope+.42*Math.abs(base-z)+r*.719;
        if(cost<best){site=[u,v,base];best=cost;}
        if(cost<.176||site&&j>9&&best<.814)break;
      }
      if(site){
        const [u,v,base]=site;
        const height=h*(.773+.338*H(k,352)+.426*H(k,193)**2);
        grow(u,v,base,height,k,kind);
        settled.push([u,v,base,k,kind]);
      }
    }
    // 向水下紧贴石缝的根节伸出短匍枝。缓流侧沿缝密生，穿过阴影、陡坡
    // 或有驻留动物的砂台时整簇中断。最深的砂沟和入水口继续留空。
    const clumps=[];
    for(const [x,y,z,k,kind] of settled){
      if(z< -17.53||H(k,321)<.329)continue;
      const a=brookCurrent(x,y),n=6+Math.floor(H(k,748)*7);
      const u=Math.cos(a),v=Math.sin(a);
      for(let j=0;j<n;j++){
        const s=k*151+j+337;
        const along=.211+j*.117+.137*H(s,198);
        const side=(H(44,s)-.5)*(.617+.363*along)+.134*Math.sin(j*.629+k);
        const px=x+along*u-side*v,py=y+along*v+side*u,b=groundZ(px,py);
        if(b>WL-3.59||b< -17.898||Math.abs(b-z)>2.017||
          SHELVES.some(([a,c])=>(a-px)**2+(c-py)**2<.668))continue;
        if(stones.some(([a,c,r])=>(a-px)**2+(c-py)**2<(r+.086)**2))continue;
        if(clumps.some(([a,c])=>(a-px)**2+(c-py)**2<.022)||
           settled.some(([a,c])=>(a-px)**2+(c-py)**2<.049))continue;
        const grade=groundZ(px+.232*u,py+.232*v)-b;
        if(grade>.516||grade<-.862)continue;
        const h=.614+.319*H(93,s)+.183*Math.sin(j*.48+k);
        clumps.push([px,py]);grow(px,py,b,h,s,3);
      }
    }
    const rootsAt=m.w.length;
    alderRoots(m,o);
    return rootsAt;
  }
  // 每条水下侧根接到岩缝或地表树干。首圈完全埋进母体，末圈逐渐没入泥层。
  // 根颈在石缝处扁平分叉，迎水的一脊木质发亮，能积土的一面才长绒苔和附生小苗。
  function rootFlare(m,line,radius,key,o,low=.018){
    const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
    const ease=x=>(x=clamp(x),x*x*(3-2*x));
    const {cos,sin,abs,min,max}=Math,n=radius>.191?12:8,len=line.length-1;
    const cool=g3.hex('#493a31'),warm=g3.hex('#9b7853'),deep=g3.hex('#302d28');
    const cross=(a,b)=>unit(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]);
    const plus=(p,d,r)=>[p[0]+d[0]*r,p[1]+d[1]*r,p[2]+d[2]*r*ZK];
    const keep=m.sway;
    m.sway=-992;
    let X=null,last=null,sites=[];
    for(let i=0;i<=len;i++){
      const a=line[max(i-1,0)],b=line[min(len,i+1)],p=line[i];
      const d=unit(b[0]-a[0],b[1]-a[1],(b[2]-a[2])/ZK);
      const f=i/len,wet=1-ease((p[2]-WL+.127)/1.57);
      if(!X||abs(X[0]*d[0]+X[1]*d[1]+X[2]*d[2])>.96)X=abs(d[0])>.77?[0,1,0]:[1,0,0];
      const Y=cross(d,X);X=cross(Y,d);
      const broad=1+.129*cos(i*.546+key)+.066*sin(i*1.327-key);
      const r=low+(radius-low)*broad*((1-f)**1.82+.008)*(.671+.419*(1-ease(f*5.123)));
      const lean=key+.26*f+.45*sin(6.317*f);
      const ring=Array.from({length:n},(_,j)=>{
        const t=TAU*j/n+lean,ct=cos(t),st=sin(t);
        const u=X.map((x,k)=>x*ct+Y[k]*st);
        const ridge=.13*sin(t*3.0+.79*f)+.077*cos(5*t-key+f*2.66)+.033*(2*H(i,key+j)-1);
        const R=r*(1+ridge)*(1+.18*cos(t-.624));
        const v=plus(p,u,R);
        // 细褶沿木纹延续到水下，向地的半圈保留土痕，不抹成一根光滑的棕色圆管。
        const gold=clamp(.241+ridge*.916+.213*u[2]+.064*sin(t*3.82+i*.29),.044,.78);
        const color=mix3(mix3(cool,warm,gold),deep,.206*wet+.296*max(0,-u[2]));
        return {v,u,color,R};
      });
      if(last)for(let j=0;j<n;j++){
        const h=(j+1)%n,A=last[j],B=last[h],C=ring[h],D=ring[j];
        m.triN(A.v,B.v,C.v,A.u,B.u,C.u,A.color,B.color,C.color,M.bark);
        m.triN(A.v,C.v,D.v,A.u,C.u,D.u,A.color,C.color,D.color,M.bark);
      }
      if(!i||i===len)for(let j=1;j<n-1;j++){
        m.tri(ring[0].v,ring[j].v,ring[j+1].v,cool,M.bark);
      }
      const top=ring.reduce((a,b)=>a.v[2]>b.v[2]?a:b);
      if(i&&top.v[2]>WL+.045&&r>.032)sites.push({i,d,p,u:top.u,v:top.v,R:r});
      last=ring;
    }
    for(const {i,d,p,u,v,R} of sites){
      const seed=key*43+i,t=Math.atan2(d[1],d[0]),a=H(key,i+524);
      if(u[2]>.41&&a>.293&&R>.047){
        const moss=plus(v,u,-.012);
        if(o.snow){
          // Keep the alder's bark coordinate off the snow cap.
          const bark=m.sway;
          m.sway=0;
          m.ball(...moss,R*.94,R*.563,'#c5d3d4',M.snow,3,6);
          m.sway=bark;
        }
        else{
          bryophyte(m,moss,1.103*R,R*.77,seed,t,false);
          if(a>.671&&R>.096){
            const mark=plus(v,d,.031);
            const amber=o.season==='autumn';
            m.sway=.026;
            if(i%3!==2)PP.BOTANY.fern(m,mark,.164+R*1.579,t+.317,seed,true,amber,6);
            else PP.BOTANY.sedge(m,mark,.211+R*1.186,seed,amber,true,5);
            m.sway=-992;
          }
        }
      }
      if(a<.348&&i%2===1){
        const l=(.281+H(key,i+71)*.421)*min(1.31,R*12.9);
        const sign=i%4===1?1:-1;
        const w=root=>[p[0]-sin(t)*R*root*sign,p[1]+cos(t)*R*root*sign,p[2]];
        const q=w(.861),k=w(1.178),e=w(1.23);
        k[2]-=l*.42;e[0]+=.062;e[1]+=.035;e[2]-=l;
        rootLine(m,[q,k,e],.017,.003,'#564333',M.bark,5);
        rootLine(m,[k,[k[0]-.091,k[1]+.041,k[2]-l*.33],mix3(e,k,.239)],.009,.003,'#3f3829',M.bark,4);
      }
    }
    m.sway=keep;
  }
  function alderRoots(m,o){
    const paths=[
      [[19.113,1.23,2.846],[19.308,1.588,2.179],[19.78,1.94,1.624],
        [20.142,2.068,.746],[20.378,2.183,.581],[20.533,2.311,.161],[20.724,2.437,-.656],
        [20.866,2.628,-1.562],[20.832,3.169,-2.447]],
      [[30.79,2.101,2.414],[30.886,2.881,1.625],[30.727,3.688,1.11],
        [30.635,4.348,.966],[30.637,4.691,.689],[30.345,4.977,.482],
        [30.115,5.156,.173],[29.878,5.341,-.958],[29.601,5.529,-2.033]],
      [[21.026,9.191,-.761],[21.629,9.264,-.476],[21.981,9.102,-.588],
        [22.264,8.924,-.738],[22.648,8.896,-1.284],[22.678,8.652,-1.981]],
      [[28.408,-2.878,.27],[28.102,-2.172,-.492],[28.343,-.944,-.722],[28.213,-.164,-1.397]],
      [[24.636,12.247,-.726],[24.941,12.169,-.766],[25.216,11.663,-1.265]],
      [[18.368,5.312,-.423],[18.131,5.612,-.763],[18.284,5.889,-1.287]]
    ];
    function bend(nodes){
      const pts=[];
      for(let i=0;i<nodes.length-1;i++){
        const a=nodes[i-1]||nodes[i],b=nodes[i],c=nodes[i+1],d=nodes[i+2]||c;
        for(let j=0;j<3;j++){
          const t=j/3;
          pts.push(b.map((q,k)=>q+.5*t*(c[k]-a[k]+t*(2*a[k]-5*q+4*c[k]-d[k]+t*(3*(q-c[k])+d[k]-a[k])))));
        }
      }
      pts.push(nodes.at(-1));return pts;
    }
    const old=m.sway;m.sway=-992;
    // 浸在水里的老桤根从土层长入砂砾，向着水流下游分叉，根须连到同一条脊。
    for(const [k,[x,y,vx,vy]] of [[20.9,3.38,-.43,.83],[29.4,5.81,.62,.56],[22.82,8.29,-.77,.22],
      [28.27,-.08,1,.37],[25.26,11.42,-.62,-1],[18.31,5.96,.87,-.23]].entries()){
      const p=(t,z,w=0)=>[x+vx*t-vy*w,y+vy*t+vx*w,z];
      const at=p(3.31,0),top=groundZ(at[0],at[1])-.31;
      const trunk=paths[k];
      const axis=[...trunk,p(.636,-3.453,.348),p(.942,-5.438,.146),p(1.687,-7.33,-.16),
        p(2.601,.5*top-3.74,-.22),p(2.77,top+.94),p(3.31,top-.52)];
      const r0=[.313,.239,.136,.181,.173,.185][k];
      if(k<3)rootFlare(m,bend(axis),r0,71*k+815,o,.024);
      else rootLine(m,bend(axis),r0,.019,k%2?'#6c4c34':'#69513c',M.bark,7);
      for(let j=0;j<4;j++){
        const u=j%2?1:-1,n=H(k,j+560),h=3.56+j*1.251;
        const base=axis[trunk.length+Math.floor(j*.639)],next=axis[trunk.length+Math.floor(j*.639)+1];
        const start=mix3(base,next,j%2?.61:.055);
        const end=p(2.35+j*.43,-h-2.16-n*.806,u*1.31);
        const branch=[start,p(.83+j*.56,-h-.966,u*.87),p(1.443+j*.55,-h-1.89,u*.917),end];
        rootLine(m,bend(branch),.088-j*.014,.009,'#6e5b43',M.bark,6);
        const tip=p(2.71+j*.395,end[2]-.39,u*.962);
        rootLine(m,[branch[2],mix3(end,branch[2],.654),tip],.024,.003,'#61503d',M.bark,4);
      }
    }
    const foots=[
      [[19.11,1.238,2.473],[19.338,1.715,2.368],[19.521,2.134,2.032],
        [19.147,2.483,1.246],[19.179,2.714,.533],[19.432,2.946,.345],[19.552,2.972,-.335],
        [19.631,3.129,-1.368],[19.667,3.612,-2.227]],
      [[19.776,1.967,1.64],[20.062,2.441,1.021],[20.195,2.496,.308],
        [20.154,2.402,-.426],[20.448,2.331,-1.131],[20.393,2.438,-2.134]],
      [[20.751,2.496,-.883],[20.57,2.614,-1.24],[20.457,2.677,-1.717],[20.634,2.858,-2.537]],
      [[20.38,2.182,.588],[20.828,2.107,.376],[21.051,2.11,.104],[21.222,2.093,-.438],
        [21.568,2.118,-1.073],[21.641,2.437,-2.734]],
      [[30.498,4.827,.584],[30.437,5.16,.625],[30.394,5.407,.583],[30.139,5.651,.016],
        [30.042,5.842,-.364],[29.938,5.854,-1.215],[29.719,6.068,-2.462]]
    ];
    for(const [j,pts] of foots.entries()){
      const k=pts.length;
      rootFlare(m,bend(pts),[.187,.128,.059,.106,.128][j],916+16*j,o,.011);
      for(let i=1;i<k-2;i++){
        const a=pts[i],b=pts[i+1],p=mix3(a,b,.616),sign=i%2?1:-1;
        const q=[p[0]+sign*.16,p[1]+.06,p[2]-.13];
        const end=[b[0]+.327*sign,b[1]+.087,b[2]-.52];
        rootLine(m,[a,p,q,end],.035,.004,'#5c3e2e',M.bark,4);
      }
    }
    m.sway=old;
  }
  function build(m,o,opt={}){
    const underside=rock(m,o);
    ground(m,o);
    m.pk(0);const [pads,reeds,bank]=pond(m,o);m.pk(0);
    greenDoor(m,o);floatStone(m,underside);outflow(m,o);
    const start=m.w.length,roots=springBed(m,o),end=m.w.length;
    water(m,o,opt.pkFish);
    const film=m.w.length;
    springFlow(m);springSpray(m);
    // 根须和水线草木贯穿水面。球中只变更同一份顶点的绘制区间，不复制或切断几何。
    // 莲叶略高于波面，芦根与桤根只画入水段。冬季无花叶时不上传空区间。
    const wet=[[reeds,bank,7],[start,roots,9],[roots,end,10],[end,film,8]];
    if(pads<reeds)wet.unshift([pads,reeds,6]);
    m.globeLayers={dry:[[0,start],[roots,-1]],wet};
  }
  PP.CITY = {SHORE,shoreDist,vergeClear,BANK_SHOP,EAST_LANE,WALKWAYS,verge,FLOWER_COURT,greenDoor,glassTransom,
    ventSocket:()=>glassSpan().P(7,5.088,7.49),specimen,lilyCanopy,flowerPoint,flowerAxis,harvestPoint,cutBloom,
    gateBridge,SHORE_PATH,FROG_PADS,drawFrogPad,drawSpray,swimWake,GT,CEIL,POND,inPond,SPRING,inSpring,SHELVES,
    build,CEN,WL,FLOOR,RB,RI,rimR,basR,inBasin,polar,groundZ,STONE,CRACK,rootLine};
  (window.PP.geometryModules ||= {}).fort_city=loadFortCity;
})();
