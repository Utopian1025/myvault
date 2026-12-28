// 纵谷内壁、泥沙、破顶和石道从角色脚下的三角网生成。不同层只在同一个物理门槛相接。
(function loadDepthRelief(){
  'use strict';
  const P=window.PP,D=P.DEPTH_LAND,{MAT:M,hex}=P.g3;
  const {rnd,ease,clamp,mix,K,PI,TAU}=D,{sin,cos,abs,min,max,floor,hypot,sqrt}=Math;
  const rgb=c=>typeof c==='string'?hex(c):c;
  const tone=(c,x)=>rgb(c).map(a=>clamp(a*x));
  const tint=(a,b,t)=>{const c=rgb(b);return rgb(a).map((x,i)=>mix(x,c[i],t))};
  const normal=(x,y,z)=>{const k=1/(hypot(x,y,z)||1);return [x*k,y*k,z*k]};
  const V=(p,a,r,h=0)=>[p[0]+cos(a)*r,p[1]+sin(a)*r,p[2]+h];
  const rock=[
    ['#574d42','#7e755c','#bd9767','#564f47','#786958','#b8b2a4','#ac9584','#424341'],
    ['#625149','#8a766b','#c9ac8c','#4d464b','#8b7264','#b9b3a9','#9d7f6c','#544c55'],
    ['#484355','#645963','#ae9588','#424456','#645c6c','#989ca6','#767284','#433c49'],
    ['#514548','#81716c','#ad8a69','#534347','#80675a','#a8937c','#af855d','#46414b'],
    ['#6d5943','#b19a68','#ddc28f','#6f5850','#9c8271','#c3b9a4','#ad9f89','#4a4c45'],
    ['#655951','#877966','#bdab8b','#645858','#87767a','#b7bda9','#9e877b','#464744'],
    ['#62514b','#9c735d','#ce9e6b','#654b4d','#835b59','#e1b481','#a9755b','#584749'],
    ['#424254','#665773','#9b879f','#423f59','#67677a','#c2ccd5','#777a8d','#343049']
  ].map(a=>a.map(rgb));
  function rocklet(m,p,r,h,a,seed,base='#7d7468',wet=false){
    const long=.58+rnd(seed,3)*.47,ca=cos(a),sa=sin(a),n=5+floor(rnd(seed,6)*3);
    const c=rgb(base),c0=tone(c,.789),c1=tone(c,1.168);
    const center=V(p,a+.24,r*.175,h);
    const ring=(j,s)=>{
      const t=j*TAU/n,rot=t+s*.081;
      const b=r*(.78+.285*rnd(j,seed))*(s?.47+.215*rnd(seed+6,j):1),x=b*cos(rot),y=b*sin(rot)*long;
      const q=[p[0]+x*ca-y*sa+s*r*.16,p[1]+y*ca+x*sa,p[2]+h*(s?.53+rnd(j+7,seed)*.45:-.56)];
      q.n=normal(x*ca-y*sa,y*ca+x*sa,r*(s?.867:.018));return q;
    };
    const sw=m.sway;m.sway=wet?-994:-995;
    let b=ring(0,0),u=ring(0,1);
    for(let j=1;j<=n;j++){
      const k=j%n,d=ring(k,0),v=ring(k,1);
      m.triN(b,d,v,b.n,d.n,v.n,c0,c0,c,M.rock);
      m.triN(b,v,u,b.n,v.n,u.n,c0,c,c,M.rock);
      m.triN(u,v,center,u.n,v.n,normal(.037,-.061,.9974),c,c,c1,M.rock);
      b=d;u=v;
    }
    m.sway=sw;
  }
  // 小于掌心的砾石从土面起伏。背水侧低，向水的圆肩偏心，石脚逐点埋入原网格。
  // 保留崩塌块、石径、植物根部的承重岩轮廓。细屑不生成地下侧面。
  function shingle(m,L,p,r,h,a,seed,base,wet){
    const f=rnd(seed+33,491),width=.464+.396*f;
    const ca=cos(a),sa=sin(a),n=r<.098?5:6;
    const rise=min(r*1.08,max(r*.423,h*.912));
    const foot=(x,y)=>L.raw.sample(L.raw.elev,x,y,p[2]);
    const head=V(p,a,r*(.127-.338*f));
    head[2]=foot(...head)+rise;
    const center=normal(.073*ca,.073*sa,1);
    const c=rgb(base),edge=tone(c,wet?.669:.751),light=tone(c,1.096+.096*f);
    const rim=j=>{
      const t=TAU*j/n,span=r*(.76+.328*rnd(j+5,seed));
      const x=span*cos(t),y=span*sin(t)*width;
      const q=[p[0]+x*ca-y*sa,p[1]+x*sa+y*ca];
      q[2]=foot(...q)-rise*(.186+.169*rnd(j,seed+12));
      q.n=normal(ca*cos(t)-sa*sin(t),sa*cos(t)+ca*sin(t),.693);
      return q;
    };
    const sw=m.sway;m.sway=wet?-994:-995;
    let b=rim(0),start=b;
    for(let j=1;j<=n;j++){
      const d=j===n?start:rim(j);
      m.triN(b,d,head,b.n,d.n,center,edge,edge,light,M.rock);
      b=d;
    }
    m.sway=sw;
  }
  // 琥珀庭和梯野是浅承窝，星潮窟上端是井口。内圈按舱身与护灯的实测外径留量，
  // 外圈沿岸坡落到真实地面。井中水位略高于篮底，凸起的挡水边要高过水面。
  function wellBorder(m,L,hub,upper){
    const [x,y,z]=hub,N=48,bronze=upper?'#988057':'#93734e',edge=upper?'#526263':'#625342';
    const radii=upper?[2.213,2.317,2.413,2.721,3.09,3.363,3.711,3.987,4.272,4.573,4.783,4.958]:
      [2.213,2.317,2.409,2.738,2.969,3.187,3.487];
    const panel=i=>{
      const a=i*TAU/N,dx=cos(a),dy=sin(a);
      return radii.map((r,j)=>{
        const u=x+r*dx,v=y+r*dy,grade=(L.ground(u,v)??z)-z;
        const worn=j<3?.016:.005+.017*rnd(i,j);
        const lift=upper?D.wellPad(r,grade):mix(0,grade,ease(2.9,3.342,r));
        return [u,v,z+lift+(j===radii.length-1?-.077:worn)];
      });
    };
    let last=panel(0);
    for(let i=1;i<=N;i++){
      const row=panel(i%N);
      const stone=tone(upper?'#62716b':'#725c49',.846+.232*rnd(i,72)+.094*cos(.444*i));
      for(let j=1;j<radii.length;j++){
        const metal=j<=2||j===4;
        const color=metal?j===2?edge:tone(bronze,.83+.22*rnd(i,j)):stone;
        m.quad(last[j-1],last[j],row[j],row[j-1],color,metal?M.metal:M.rock);
      }
      const lip=([u,v])=>[u,v,z-(upper?1.537:.873)];
      const root=([u,v])=>[x+(u-x)*1.321,y+(v-y)*1.321,z-(upper?2.643:.91)];
      m.quad(last[0],row[0],lip(row[0]),lip(last[0]),edge,M.metal);
      m.quad(lip(last[0]),lip(row[0]),root(row[0]),root(last[0]),tone(stone,.818),M.rock);
      if(i%4===1){
        const q=V(hub,i*TAU/N,2.359,upper?.337:-.015);
        m.cyl(...q,q[2]+.069,.055,.035,bronze,M.metal,6);
      }
      last=row;
    }
    if(!upper)m.cyl(x,y,z-1.021,z-.732,2.976,2.976,'#554b40',M.rock,N);
  }
  // 水线远处偶有滴水，真正成片的岩生植物只长在泉壁与沟槽。水平、标高共同限制湿度。
  function seep(L,x,y,z){
    let d=2;
    for(const w of L.sheets){
      const h=abs(w.z-z);
      if(h>10.1||abs(x-w.x)>w.rx*2||abs(y-w.y)>w.ry*2)continue;
      d=min(d,hypot((x-w.x)/w.rx,(y-w.y)/w.ry)+h*.069);
    }
    return 1-ease(.88,1.875,d);
  }
  // 狭长羽轴两侧的卷叶交错萌发。根端与石面共点，逐片接回羽轴，不用漂浮的贴花或风摆平面。
  function rockFern(m,p,a,r,seed,hanging,stone=false){
    const saved=m.sway;m.sway=0;
    const fresh=tint('#45604a','#83954f',.137+.643*rnd(seed,67));
    const base=tint('#2e3f34',fresh,.21);
    // 蕨根沿裂缝斜展，几枚匙状苔叶贴住背阴一侧。近水叶新，外缘有卷曲干叶。
    const n=hanging?5:3;
    const lay=(v,d,h)=>V(V(p,a+PI*.5,r*d),a,r*v,r*h);
    for(let i=0;i<7;i++){
      const u=i*TAU/7+.244*seed;
      const d=.094+.093*rnd(i+95,seed),l=.084+.086*rnd(i,seed+91);
      const cup=(t,w,z)=>{
        const x=d*(t*cos(u)+w*sin(u)),y=l*(t*sin(u)-w*cos(u));
        return stone?lay(y,x,z+.038):lay(z+.029,x,1.887*y+.452*x);
      };
      const left=cup(.766,.438,.05),right=cup(.766,-.395,.039);
      const tip=cup(.986,0,.037),bud=cup(.544,0,.084);
      const shade=tint(base,'#899353',.208+.462*rnd(seed+19,i));
      m.tri(p,left,bud,base,M.leaf);m.tri(bud,right,p,tone(base,1.114),M.leaf);
      m.tri(bud,left,tip,shade,M.leaf);m.tri(bud,tip,right,tone(shade,.848),M.leaf);
    }
    for(let j=0;j<n;j++){
      const dry=rnd(seed+3,j)>.876;
      const c=dry?'#937447':fresh;
      const fan=j/(n-1)-.5;
      const dir=a+(stone?4.218:2.39)*fan+.217*sin(seed+j);
      const size=r*(.647+.458*rnd(j,seed));
      const spread=size*(.278+.066*rnd(j,seed+1));
      const down=hanging&&j>0&&j<n-1;
      const side=dir+PI*.5;
      const height=down?-mix(.875,1.619,rnd(j+18,seed))*size:mix(.241,.787,rnd(j+8,seed))*size;
      const point=t=>V(V(p,dir,spread*(t+.212*sin(PI*t)),t*height+size*.206*sin(PI*t)),side,size*(fan*.468*t+.049*sin((3.82+j)*t)));
      let q=p;
      const steps=down?6:3;
      for(let i=1;i<=steps;i++){
        const t=i/steps,end=point(t),w=size*(.019-.013*t);
        const color=tint(base,c,.189+.775*t);
        m.tri(q,V(q,side,w),end,color,M.leaf);
        m.tri(V(q,side,w),V(end,side,w*.867),end,color,M.leaf);
        if(i<steps)for(const s of [-1,1]){
          const width=(.051+.071*sin(t*PI))*s*size*(.79+.28*rnd(i+seed,j+s));
          const q=t+(.411+.12*s)/steps;
          const tip=V(point(q+.33/steps),side,width,.041*s*size);
          const mid=V(V(point(q-.12/steps),side,.66*width),dir,.028*size,.024*size);
          const lip=V(point(t+.82/steps),side,width*.383,.013*size);
          const tooth=V(point(t+.044/steps),side,width*.417,.046*size);
          m.tri(end,tooth,mid,tone(color,1+s*.081),M.leaf);
          m.tri(mid,tooth,tip,tint(color,c,.727),M.leaf);
          m.tri(mid,tip,lip,tint(color,c,.36),M.leaf);
          m.tri(mid,lip,end,tone(color,.874),M.leaf);
        }
        q=end;
      }
    }
    m.sway=saved;
  }
  function surface(m,L,slice){
    const {index:k,xmin,ymin,step:ds,nx,ny,seed,raw:{rim,elev,roofH,track}}=L;
    const narrow=k===3,colors=rock[k],moist=k===0||k===2||k===5;
    // 只留施工时需要的几段实面。天窗卷边与岩顶挂根贴到切口本身，避开运行时重算网格。
    const lip=!slice&&(k===1||k===3)?L.windLips=[]:null;
    const half=2*ds*K,grid=new Array(nx*ny);
    const landing=k===2?L.end:k===4||k===6?L.start:null;
    const slit=L.cleft,ca=slit&&cos(slit[4]),sa=slit&&sin(slit[4]);
    function vertex(i){
      if(grid[i])return grid[i];
      const x=xmin+ds*(i%nx),y=ymin+ds*floor(i/nx);
      const z=elev[i],cap=roofH[i],coast=rim[i];
      const j=D.closest(k,x,y,z);
      // 只在门槛上截断地板。门后 2.42 格的插值余量以外再留一条网格对角线。
      // 更远处的另一股山路会绕回门背，不能让平面剖开隔水的完整崖壁。
      const run=j?D.away(j,x,y):20;
      const cut=j&&run>=-2.42-Math.SQRT2*ds&&abs(D.along(j,x,y))<j.radius+5.?run:20;
      const e=sin(x*.56+y*.27+seed)+sin(x*.275-y*.188)+.56*cos(x*1.53-y*.67);
      const worn=1.-ease(.586+.347*e,2.849+.552*e,track[i]);
      const edge=ease(5.,.15,coast);
      const strength=.79+.027*e+.096*cos(.563*x+.192*y)+.128*rnd(i,seed)-edge*.193;
      let col=tone(tint(tint(colors[1],colors[0],.382+.158*e),colors[2],worn*.731),strength+.137*worn);
      let wet=0,bed=-2e3,level=-2e3,thatch=0;
      for(const w of L.sheets){
        if(abs(x-w.x)>w.rx*1.83||abs(y-w.y)>w.ry*1.83)continue;
        const d=hypot((x-w.x)/w.rx,(y-w.y)/w.ry)+.06*sin(.799*x+.377*y)+.04*cos(.423*x-.561*y+.62*seed);
        const water=min(w.z-z,1.482*(1.137-d));
        if(water<=bed)continue;
        wet=ease(-1.641,.167,water);bed=water;level=w.z;
      }
      if(wet>0)col=tint(col,tint(colors[0],colors[5],.397+.132*e),wet*.956);
      // 低洼和有脚印的位置露出干土。草被、嫩芽与附生苔共用低频的水分和坡向，
      // 一片草地能延伸到相邻山脊，不会在每个可操作道具周围画出一圈绿色。
      if(k===4||k===0){
        const forest=k===0;
        const slope=cos(.14*x-.19*y+1.795)*.23+sin(.109*x+.147*y)*.287+.112*e;
        const tr=ease(.581+.205*e,2.47+.298*e,track[i]);
        const path=tint(forest?'#826c54':'#bfa07a',forest?'#65574a':'#947557',clamp(.385-.36*slope+.12*e));
        const straw=forest?tint('#334840','#617148',clamp(.654+slope*.886)):
          tint('#62774b','#afb062',clamp(.336+slope*.912));
        const grove=tint(straw,forest?'#273e3a':'#465d46',max(edge*.79,wet*.803));
        col=tint(path,grove,(.07+.907*tr)*(1-ease(.19,.98,wet)*.157));
        if(wet>0)col=tint(col,forest?'#48473e':'#76684d',wet*.716);
        col=tone(col,(forest?.902:.94)+.028*e+.088*slope-.142*edge+.037*sin(y*.79+x*1.323));
      }
      if(k===5){
        // 已经淹没的网格点由真实水盆给水深，尤其是水盆轮廓转弯处。露岸才沿用潮湿带。
        const pool=L.raw.basin[i],h=pool?L.sheets[pool-1].z:bed>-.481?L.water(x,y):null;
        if(h!=null){bed=h-z;level=h;wet=ease(-1.641,.167,bed);}
        else bed=min(0,bed);
        // 苔泥上有人来往的地方泛深褐色，淹水的沙床透出灰绿，莎草根垫只在退水线上延伸。
        const bump=.432*cos(.214*x-.153*y)+.367*sin(.117*x+.422*y)+.083*e;
        const width=.71+.571*bump+.266*sin(.193*x+.286*y)+.139*e;
        const growth=thatch=ease(max(.184,.589*width),max(1.51,1.583+width),track[i]);
        const drift=tint('#695247','#967750',clamp(.551+.177*e-.378*bump));
        const turf=tint('#384e40','#96975b',clamp(.56+.482*bump-edge*.271));
        col=tint(drift,turf,growth*(.839+.161*cos(.601*x+.487*y)));
        if(wet>0){
          const peat=tint('#3d4a42','#726445',clamp(.56+.381*bump));
          const clay=tint('#406052','#c3a878',clamp(.439+.151*e-.294*bump));
          col=tint(col,tint(peat,clay,ease(-.144,.745,bed)),wet);
        }
        col=tone(col,.864+.103*bump+.062*e-.124*edge);
      }
      const n=normal(elev[i-1]-elev[i+1],elev[i-nx]-elev[i+nx],half);
      const b=normal(roofH[i+1]-roofH[i-1],roofH[i+nx]-roofH[i-nx],-half);
      const h=normal(rim[i+1]-rim[i-1],rim[i+nx]-rim[i-nx],0);
      let vent=2;
      for(const t of L.eyes)vent=min(vent,hypot((x-t[0])/t[2],(y-t[1])/t[3])-1+.076*e);
      if(slit&&cut>4.07){
        const u=x-slit[0],v=y-slit[1],a=u*ca+v*sa,b=v*ca-u*sa;
        // 开窗沿两组节理延展到原有的崖壁，避免在两扇天窗间留下悬空的窄条。
        const notch=hypot(a/slit[2],(b+1.373*sin(a*.431))/slit[3])-.995+.049*e+.048*sin(.582*a-.313*b);
        vent=min(vent,notch);
      }
      if(k===4&&cut>4.07)vent=min(vent,(2.459+1.216*e+3.09*cos(.112*x-.147*y)-coast)*.178);
      if(k===0&&cut>4.07)vent=min(vent,(8.612+1.279*e+3.28*sin(.132*x-.147*y)-coast)*.217);
      // 井筒和林窗是不同的入口，井筒沿引索抵达地面，中间没有拦在头顶的岩板。
      const shaft=k===4||k===6?hypot(x-L.start.u,y-L.start.v)-6.636:100;
      const hatch=landing?hypot(x-landing.u,y-landing.v)-2.774:100;
      const shade=tone(tint(colors[3],colors[4],clamp(.458+.243*e)),.682+.268*ease(1,.126,vent));
      const stream=[x,y,level];
      return grid[i]={node:i,q:[x,y,z],c:col,w:bed,thatch,stream,n,p:[x,y,cap],b,h,r:coast,cut,vent,shaft,hatch,shade};
    }
    function crossing(a,b,t){
      const blend=(l,r)=>[mix(l[0],r[0],t),mix(l[1],r[1],t),mix(l[2],r[2],t)];
      return {q:blend(a.q,b.q),c:blend(a.c,b.c),n:normal(...blend(a.n,b.n)),p:blend(a.p,b.p),b:normal(...blend(a.b,b.b)),
        h:normal(...blend(a.h,b.h)),r:mix(a.r,b.r,t),cut:mix(a.cut,b.cut,t),w:mix(a.w,b.w,t),thatch:mix(a.thatch,b.thatch,t),stream:[mix(a.q[0],b.q[0],t),mix(a.q[1],b.q[1],t),a.w>0?a.stream[2]:b.stream[2]],
        vent:mix(a.vent,b.vent,t),shaft:mix(a.shaft,b.shaft,t),hatch:mix(a.hatch,b.hatch,t),shade:blend(a.shade,b.shade)};
    }
    // 天窗把岩顶切开后，薄面若不与任何真实崖顶连通，就不应留在空中。
    // 沿当前层实际取用的三角形邻接关系查到岩壁截线，既不封天窗，也不把孤片垂接到地上。
    const ribs=k===4||k===0||k===5?new Uint8Array(grid.length):null;
    const near=[-1,1,-nx,nx,-nx-1,nx+1];
    function rooted(list){
      if(!ribs)return true;
      let start;
      for(const v of list){
        if(v.vent<0||v.shaft<0)continue;
        if(v.r<=1e-6||v.cut<=1e-6)return true;
        start=v.node;
      }
      if(start==null)return true;
      if(ribs[start])return ribs[start]===2;
      const q=[start];
      ribs[start]=1;
      let attached=false;
      for(let i=0;i<q.length;i++){
        const s=q[i],a=vertex(s);
        for(const d of near){
          const n=s+d;
          if(ribs[n]===1)continue;
          if(ribs[n]===2){attached=true;break;}
          const b=vertex(n);
          if(b.r<=0){
            const t=a.r/(a.r-b.r);
            if(mix(a.vent,b.vent,t)>=0&&mix(a.shaft,b.shaft,t)>=0&&mix(a.cut,b.cut,t)>=0){attached=true;break;}
          }else if(b.vent>=0&&b.shaft>=0&&b.cut>=0){
            ribs[n]=1;q.push(n);
          }
        }
        if(attached)break;
      }
      if(attached)for(const n of q)ribs[n]=2;
      return attached;
    }
    function clipped(list,key,lip){
      if(!list.length||list.every(a=>a[key]>=0))return list;
      if(list.every(a=>a[key]<0))return [];
      let a=list.at(-1),hit;
      const arr=[];
      for(const b of list){
        if((a[key]<0)!==(b[key]<0)){
          const p=crossing(a,b,a[key]/(a[key]-b[key]));
          if(lip&&hit)lip(hit,p);
          arr.push(p);hit=p;
        }
        if(b[key]>=0)arr.push(b);
        a=b;
      }
      return arr;
    }
    const tiers=narrow?[0,.111,.472,.884,1]:[0,.103,.218,.449,.527,.701,.918,1];
    // 相机只需要每条岩唇的两个横断面。沿用同一组三角顶点，不复制整层的渲染网格。
    // 按四格见方建稀疏索引；每次只测从角色到机位之间经过的列。
    const verts=[],bands=tiers.length,row=6*bands,tile=4;
    function finishWalls(){
      const points=new Float32Array(verts),nx=Math.ceil(L.nx*ds/tile)+2,ny=Math.ceil(L.ny*ds/tile)+2;
      const bins=[],offsets=new Uint32Array(nx*ny+1),ox=L.xmin-tile,oy=L.ymin-tile;
      for(let i=0;i<points.length;i+=row){
        let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
        for(let j=i;j<i+row;j+=3){
          const x=points[j],y=points[j+1];x0=min(x0,x);x1=max(x1,x);y0=min(y0,y);y1=max(y1,y);
        }
        for(let y=max(0,floor((y0-oy)/tile));y<=min(ny-1,floor((y1-oy)/tile));y++)
          for(let x=max(0,floor((x0-ox)/tile));x<=min(nx-1,floor((x1-ox)/tile));x++)
            (bins[y*nx+x]||=[]).push(i/row);
      }
      for(let i=0;i<nx*ny;i++)offsets[i+1]=offsets[i]+(bins[i]?.length||0);
      const refs=points.length/row<65536?new Uint16Array(offsets[nx*ny]):new Uint32Array(offsets[nx*ny]);
      for(let i=0;i<nx*ny;i++)if(bins[i])refs.set(bins[i],offsets[i]);
      L.wallRibs={points,refs,offsets,row,nx,ny,ox,oy,tile,caps:[]};
    }
    function cliff(a,b){
      const dx=b.q[0]-a.q[0],dy=b.q[1]-a.q[1];
      // 切线掠过网格角时也要补上两条崖棱间的窄面。千分之一格的空隙在远景仍会漏出底色。
      if(dx*dx+dy*dy<1e-18)return;
      const along=p=>{
        const [x,y,z]=p.q,top=p.p[2],n=p.h;
        const turn=.138*x+.034*y+PI,blade=sin(.633*x-.456*y+k*.386);
        const hinge=ease(.151,2.128,p.cut);
        const cutback=(narrow?.417:1)*hinge;
        const damp=k===5?seep(L,x,y,z)*hinge:0;
        // 侧壁会掠过斜坡和浅水。沿内法线和两肩取高位落脚面，算进原地起跳最大约 3.43 的上升量。
        // 按本截面的下端判断可否内探，避免跨越数格的斜三角从上一行倒插到人物脸前。
        let bed=z,prev=z;
        for(const [d,s] of [[.614,0],[1.987,0],[1.247,-1.603],[1.247,1.603]]){
          const u=x+d*n[0]-s*n[1],v=y+d*n[1]+s*n[0],g=L.ground(u,v);
          if(g!=null)bed=max(bed,g,(L.water(u,v)??g)-4.36);
        }
        const back=ease(.312,.664,-L.edge(x-.852*n[0],y-.852*n[1]));
        return tiers.map((f,i)=>{
          const s=sin(f*PI),chip=sin(.418*y+.794*x+15.627*f+seed)+.467*cos(.49*y-1.485*x+3.697*f);
          const lip=min(clamp((f-.211)*6.),ease(11.935,14.677,prev-bed));
          let incise=cutback*s*((.226*chip+.275*blade+.84*sin(6.*PI*f+turn)+.531)*lip-(1.-lip)*.685*back);
          // 凹角的平均法线偶尔指向另一个可走谷口。保留原来的岩脚，不把负退让变成正凸出。
          if(incise<0&&L.edge(x+n[0]*incise,y+n[1]*incise)>-.029*abs(incise))incise=0;
          const dz=s*cutback*((narrow?.317:.907)*blade+.262*chip);
          prev=mix(z,top,f)+dz;
          const pt=[x+n[0]*incise,y+n[1]*incise,prev];
          const shift=clamp(.399+.165*chip+.323*cos(f*16.22+turn));
          const col=tint(colors[3],colors[6],shift);
          const light=.767+.211*s+.066*chip+(.041*blade)+(.064*lip);
          let levelColor=moist?tint(col,colors[7],(1.-ease(.036,.548,f))*.645):col;
          if(damp>.001){
            const depth=mix(z,top,f)-z,runoff=sin(1.61*x+.78*y+chip*.36);
            const band=clamp(.346+.274*runoff+.169*blade+.389*cos(depth*.691+.879*blade));
            const peat=tint('#38463b','#6c724a',band);
            levelColor=tint(levelColor,peat,(.164+.754*band)*damp*(1-ease(3.27,19.41,depth)));
          }
          const dir=normal(n[0]+.126*sin(1.544*y+f),n[1]+.126*cos(x),.276*cos(f*5*PI+turn+.36));
          return {pt,n:dir,c:tone(levelColor,light)};
        });
      };
      const f=along(a),g=along(b);
      for(let i=0;i<bands;i++)verts.push(...f[i].pt,...g[i].pt);
      for(let j=1;j<f.length;j++){
        const l=f[j-1],r=g[j-1],u=g[j],v=f[j];
        m.triN(l.pt,r.pt,u.pt,l.n,r.n,u.n,l.c,r.c,u.c,M.rock);
        m.triN(l.pt,u.pt,v.pt,l.n,u.n,v.n,l.c,u.c,v.c,M.rock);
      }
    }
    function ceiling(a,b,c){
      if(k===3&&lip&&a.cut>10&&a.r>1.433&&a.r<5.644&&a.p[2]-a.q[2]>19.3){
        lip.push([a.p,b.p,c.p]);
      }
      m.sway=-992;
      m.triN(c.p,b.p,a.p,c.b,b.b,a.b,c.shade,b.shade,a.shade,M.rock);
    }
    const up=[0,0,1];
    function film(a,b,c){
      // 红色通道储存地表距水面的厚度，蓝色通道储存所在水盆的冷暖差异。
      // 在片元内按实际厚度做底色与折射，不在岸线套一圈统一的亮边。
      const tintAt=p=>[min(1,max(0,p.w)/16),.34+.436*rnd(seed,k),k===5?.262:k===2?.908:k===7?.976:k===4?.453:.621];
      m.sway=-996;
      m.triN(a.stream,b.stream,c.stream,up,up,up,tintAt(a),tintAt(b),tintAt(c),M.lake);
    }
    function fan(q,fn){for(let j=2;j<q.length;j++)fn(q[0],q[j-1],q[j])}
    // 莎草根毡的疏密和泥滩的淹没高度沿原网格插值。两项各 8 位，门边仍用原土色渐变。
    const sediment=p=>262144+Math.round(p.thatch*255)+256*Math.round(255*clamp((p.w+1.6)/2.6));
    function soil(a,b,c){
      m.triN(a.q,b.q,c.q,a.n,b.n,c.n,a.c,b.c,c.c,k===4||k===0?M.grass:M.soil);
      if(k===5){
        const n=m.w.length;
        m.w[n-3]=sediment(a);m.w[n-2]=sediment(b);m.w[n-1]=sediment(c);
      }
    }
    function triangle(i,j,l,mask){
      if(max(rim[i],rim[j],rim[l])<=0)return;
      m.sway=-995;
      const q=clipped(clipped([vertex(i),vertex(j),vertex(l)],'cut'),'r',cliff);
      if(q.length<3)return;
      const pad=clipped(q,'hatch',(a,b)=>{
        const stone=p=>[p.q[0],p.q[1],landing.z-(k===2?4.147:.961)];
        const board=p=>[p.q[0],p.q[1],landing.z-.062];
        m.quad(stone(a),stone(b),board(b),board(a),'#68594c',M.rock);
      });
      if(mask&1)fan(pad,soil);
      const pond=L.raw.basin[i]||L.raw.basin[j]||L.raw.basin[l];
      if(mask&1&&pond&&pad.length){
        const z=L.sheets[pond-1].z;
        const basin=pad.map(p=>({...p,w:z-p.q[2],stream:[p.q[0],p.q[1],z]}));
        fan(clipped(basin,'w'),film);
      }
      m.sway=-995;
      if(mask&2&&rooted(q))fan(clipped(clipped(q,'vent',(a,b)=>{
        const lift=p=>{
          const [x,y,z]=p.p;
          const crack=slit?sin(.326*x-.478*y)+.47*cos(.71*x+.389*y)+.214*sin(x*2.731-.337*y):0;
          const span=.673+.219*crack,rise=5.633+.974*sin(x)+2.328*crack;
          // 坡面很陡时，天窗外缘即使比切口高，也可能伸进邻格的可见天空。
          // 只收窄受影响的岩沿，不抬高山体。镜头贴近顶面仰望时应能看见整条下缘。
          let ledge=span;
          if(slit)for(const f of [.125,.333,.666,1]){
            const g=L.roof(x-p.h[0]*span*f,y-p.h[1]*span*f);
            if(g!=null&&g>z)ledge=min(ledge,span*f*max(0,rise-.746)/(g-z));
          }
          return [x-p.h[0]*ledge,y-p.h[1]*ledge,z+rise];
        };
        const B=lift(b),A=lift(a);
        if(k===1&&lip)lip.push([a.p,b.p,B,A]);
        // 断面下沿保留顶板背阴色，外缘露出浅色石英和细薄风化层。
        const upper=p=>tone(tint(colors[4],colors[6],.624),.903+.224*sin(.391*p[0]-.725*p[1]));
        const x=b.p[0]-a.p[0],y=b.p[1]-a.p[1],z=(b.p[2]-a.p[2])/K;
        const u=A[0]-a.p[0],v=A[1]-a.p[1],w=(A[2]-a.p[2])/K;
        const n=normal(y*w-z*v,z*u-x*w,x*v-y*u);
        const c=upper(A),d=upper(B);
        m.triN(a.p,b.p,B,n,n,n,a.shade,b.shade,d,M.rock);
        m.triN(a.p,B,A,n,n,n,a.shade,d,c,M.rock);
      }),'shaft'),ceiling);
    }
    // 隔门的小块远景走同一条裁切路径。它只供观察，绝不替换真身的岩壁碰撞。
    const left=slice?max(1,floor((slice.x-slice.r-xmin)/ds)):1;
    const top=slice?max(1,floor((slice.y-slice.r-ymin)/ds)):1;
    const right=slice?min(nx-2,1+floor((slice.x+slice.r-xmin)/ds)):nx-2;
    const bottom=slice?min(ny-2,1+floor((slice.y+slice.r-ymin)/ds)):ny-2;
    for(let j=top;j<bottom;j++)for(let i=left;i<right;i++){
      if(slice){
        const x=xmin+(i+.5)*ds,y=ymin+(j+.5)*ds;
        if(D.away(slice.door,x,y)>ds||!slice.mask[j*nx+i])continue;
        if((x-slice.x)**2+(y-slice.y)**2>(slice.r+ds)**2)continue;
      }
      const k=j*nx+i;
      const mask=slice?slice.mask[k]:7;
      triangle(k,k+1,k+1+nx,mask);triangle(k,k+1+nx,k+nx,mask);
    }
    if(!slice)finishWalls();m.sway=0;
    if(landing&&!slice)wellBorder(m,L,[landing.u,landing.v,landing.z],k===2);
  }
  function outside(L,x,y,quiet){
    if(quiet&&L.pins.some(p=>p.kind==='work'&&hypot(x-p.u,y-p.v)<4.85))return true;
    return min(hypot(L.start.u-x,L.start.v-y),hypot(L.end.u-x,L.end.v-y))<(quiet?7.34:3.45)
      ||L.doors.some(j=>abs(j.z-L.raw.sample(L.raw.elev,x,y,999))<23&&D.away(j,x,y)<1.94);
  }
  // 高于一人肩膀的崩石有张开的基脚、受水蚀的肩部和偏向一侧的断面。
  // 仍使用原来的岩心、可站范围和顶点，长在顶部的苔丛不会因改了轮廓而悬空。
  function fallenStone(m,L,p,r,h,a,k,c,wet){
    const shelf=L.index===5;
    const saved=m.sway,n=shelf?10:6,b=V(p,a+.24,r*.175,h-.727);
    m.sway=wet?-994:-995;
    const warm=tint(c,rock[L.index][3],.39),dull=tint(warm,rock[L.index][6],.253);
    const stretch=.806+.189*rnd(k,332),turn=.293+.138*rnd(36,k);
    const damp=shelf?seep(L,...p):0;
    const band=(i,j)=>{
      const dark=rnd(i,k),f=.164*sin(i*3.571+k),t=TAU*(i+.163*dark)/n+turn*[0,.438,1][j];
      const x=cos(t),y=stretch*sin(t),r0=r*(.918+.079*rnd(i,k+1))*[.988,.953,.694+.14*f][j];
      const dx=r0*x+(j?j*.053*r:0),dy=r0*y;
      const u=p[0]+dx*cos(a)-dy*sin(a),v=p[1]+dy*cos(a)+dx*sin(a);
      const level=[0,.341+.131*x+.057*y+f*.477,.786+.085*x+.043*y+f*.306][j];
      const z=j?p[2]+level*(h-.727):min(p[2]-.911,(L.ground(u,v)??p[2])-.367);
      const light=(j===0?.534:j===1?.786:.977)+.183*dark-.042*y;
      let col=tone(j===2?warm:dull,light),dir;
      if(shelf){
        const coat=.15+.85*ease(-.7,.63,sin(3.715*x+1.38*y+.216*k));
        col=tint(col,tone(j===0?'#394036':'#69734d',light),clamp((.178+.746*damp)*coat));
        dir=normal(x*cos(a)-y*sin(a),x*sin(a)+y*cos(a),[.061,.237,.87][j]);
      }
      return {p:[u,v,z],c:col,dir};
    };
    const emit=(a,b,c,light)=>{
      const dx=b.p[0]-a.p[0],dy=b.p[1]-a.p[1],dz=(b.p[2]-a.p[2])/K;
      const ex=c.p[0]-a.p[0],ey=c.p[1]-a.p[1],ez=(c.p[2]-a.p[2])/K;
      const n=normal(dy*ez-dz*ey,dz*ex-dx*ez,dx*ey-dy*ex);
      const shade=v=>shelf?normal(...tint(n,v.dir,.747)):n;
      if(shelf)light=mix(1,light,.431);
      m.triN(a.p,b.p,c.p,shade(a),shade(b),shade(c),tone(a.c,light),tone(b.c,light),tone(c.c,light),M.rock);
    };
    const bridge=(lo,hi)=>{
      for(let i=0;i<n;i++){
        const k=(i+1)%n,s=.839+.141*abs(sin(a+i*2.186));
        emit(lo[i],lo[k],hi[k],s);
        emit(lo[i],hi[k],hi[i],s+.071*cos(a*1.66+i));
      }
    };
    let lower;
    for(let j=0;j<3;j++){
      const row=Array.from({length:n},(_,i)=>band(i,j));
      if(shelf&&j===2){
        // 岩肩薄层沿节理崩去一角，背水面留浅色石纹，迎水面苔色积在低处。
        const lip=lower.map((q,i)=>{
          const t=.417+.149*cos(i*TAU/n+k)+.107*rnd(i,k),pt=tint(q.p,row[i].p,t);
          const crumb=.128*cos(i*TAU/n*2+k)+.023;
          const dir=normal(q.dir[0],q.dir[1],.373+crumb);
          pt[0]+=.64*r*crumb*dir[0];pt[1]+=.64*r*crumb*dir[1];
          const dry=tint(q.c,'#968772',.317+.291*cos(i*2.442+k));
          return {p:pt,c:tint(dry,dull,damp*.512),dir};
        });
        bridge(lower,lip);
        lower=lip;
      }
      if(lower)bridge(lower,row);
      lower=row;
    }
    const cap={p:b,c:shelf?tint(warm,'#667247',.209+.542*damp):tone(warm,1.081),dir:[0,0,1]};
    for(let i=0;i<n;i++)emit(lower[i],lower[(i+1)%n],cap,.923+.103*sin(1.127*i));
    if(shelf&&damp>.131&&!D.inBerth(L,p[0],p[1],r+.68)){
      // 贴崖一侧会被岩壁贯穿，优先取朝向空地的两片石肩。
      const score=q=>L.edge(q.p[0],q.p[1]);
      const i=lower.reduce((best,q,j)=>score(q)>score(lower[best])?j:best,0);
      for(let j=0;j<(damp>.217?2:1);j++){
        const t=(i+2*j)%n;
        const root=tint(b,tint(lower[t].p,lower[(t+1)%n].p,.697),.886);
        if(L.edge(root[0],root[1])<.075)continue;
        rockFern(m,root,a+t*TAU/n,(.632+.435*damp)*r,k+j,false,true);
      }
    }
    m.sway=saved;
  }
  // 从已完成的实面取羽蕨基点。滞水夹层比光滑岩脊更密，成簇后留出大块露岩。
  function cliffFerns(m,L){
    const {points:p,row}=L.wallRibs;
    const at=i=>[p[i],p[i+1],p[i+2]];
    for(let i=0;i<p.length;i+=row){
      const x=p[i],y=p[i+1],z=p[i+2],dx=p[i+3]-x,dy=p[i+4]-y;
      const d=hypot(dx,dy),seed=13.272*x-17.332*y;
      if(d<.315||D.inBerth(L,x,y,1.17)||L.clear(x,y)<1.735)continue;
      const damp=seep(L,x,y,z);
      const patch=clamp(.524+.311*sin(.735*x+.326*y)+.427*cos(.53*y-.147*x));
      if(rnd(seed,11)>min(1,d)*(.071+(patch*.91+.23)*damp))continue;
      const nx=-dy/d,ny=dx/d;
      const side=L.edge(x+nx*.235,y+ny*.235)>L.edge(x-nx*.235,y-ny*.235)?1:-1;
      const a=Math.atan2(ny*side,nx*side);
      const hanging=rnd(seed,2)<.611;
      const layer=hanging?2:0;
      const q=i+layer*6;
      // 截面四边形的左上角和右下角不共面，沿绘制时同一条对角线做三角插值。
      const t=.112+.741*rnd(seed,14),r=.068+.801*rnd(seed,9);
      const base=at(q),tip=at(q+9),corner=at(t>r?q+6:q+3);
      const root=base.map((v,j)=>v*(1-max(t,r))+corner[j]*abs(t-r)+tip[j]*min(t,r));
      const wet=L.water(root[0],root[1]);
      if(wet!=null&&root[2]<wet-.178)continue;
      const size=hanging?min(2.031,(root[2]-z-.95)*.426):.52+.416*damp;
      if(size<.412)continue;
      rockFern(m,root,a,size*(.727+.269*rnd(seed,6)),seed,hanging);
    }
  }
  // 路边岩屑不承担地形。大于脚背的崩塌块立在岩壁内侧，登记实际阻挡半径。
  function scree(m,L){
    const colors=rock[L.index],grain=L.seed*17;
    const near=L.index===3;
    L.banks=[];
    if(L.index===5)cliffFerns(m,L);
    for(let i=0;i<(near?1527:4036);i++){
      const a=rnd(grain+9,i),b=rnd(i,grain+5);
      const x=L.xmin+a*(L.nx-1)*L.step,y=L.ymin+b*(L.ny-1)*L.step,z=L.ground(x,y);
      if(z==null)continue;
      const edge=L.edge(x,y),track=L.clear(x,y);
      if(track<.37||edge<.167||outside(L,x,y,true))continue;
      const g=rnd(i+2,grain+5),p=rnd(i+17,grain),h=rnd(i,grain+25);
      const ang=TAU*p;
      const rock=edge<1.758&&track>3.9&&g>.57&&z+13.<L.roof(x,y);
      if(!rock&&edge>5.21&&track>3.142&&p<.827)continue;
      const width=rock?.742+.886*h:track>1.98&&edge<3.84?.18+.408*g:.081+.167*g;
      const height=rock?1.815+5.792*p:(width*.873+.07)*(.24+.566*p);
      const wet=L.water(x,y)!=null;
      const color=tone(tint(colors[3],wet?colors[5]:colors[4],.311+.684*p),.791+h*.372);
      if(rock&&(height>1.614*K*width||L.index===5)){
        // 云沼台浅岸有大片潮湿泥炭。崩块露出的灰褐岩肩埋回坡面，抑制光滑锥尖的紫白高光。
        const cap=L.index===5?tint(color,wet?'#636656':'#70634c',.623):color;
        fallenStone(m,L,[x,y,z],width,height,ang,i,cap,wet);
      }
      else if(!rock&&width<.325)shingle(m,L,[x,y,z],width,height,ang,i,color,wet);
      else rocklet(m,[x,y,z-(rock?.727:.032)],width,height,ang,i,color,wet);
      if(rock){
        L.banks.push({u:x,v:y,r:width*.925,z:z-1,h:height+1});
        // 在陡岸下向上看，石脚可比脚下判定更低。只为摄影机存下实物延伸量。
        L.wallRibs.caps.push(x,y,z-.727-.56*height,z-.727+height,width*1.127);
        if(L.index===0){
          const spot=V([x,y,z-.751],ang+.24,width*.175,height*.981);
          P.BOTANY.thicket(m,spot,.4+.711*g,i,hex('#424831'),hex('#a0af65'),6,.518);
        }
      }
      if((i%4===0||wet)&&!rock)for(let k=1;k<3;k++){
        const q=V([x,y,z],ang+.726*k,(1.+.343*k)*width);
        q[2]=L.ground(q[0],q[1]);if(q[2]==null)continue;
        shingle(m,L,q,width*(.526-.133*k),height*(.35+.07*k),ang+k,i+k,tone(color,.897+k*.151),wet);
      }
    }
    L.solids.push(...L.banks);
  }
  // 水蚀滩上的层状页岩和冲积砾。沿水流同向沉积，但不按网格或步道排队。
  // 所有支点都从同一片三角网取样，石肩不能越出游动带，也不在工位和门槛上生成。
  function alluvium(m,L){
    const k=L.index,fen=k===5,opal=k===2,abyss=k===7;
    if(!(fen||opal||abyss))return;
    const seed=L.seed*23+796,step=fen?.824:.669;
    const pale=fen?'#c9a782':opal?'#b6b691':'#aaa5a8';
    const mud=fen?'#675341':opal?'#615754':'#554559';
    const slate=fen?'#898373':opal?'#728079':'#756b83';
    const sw=m.sway;
    for(let index=0;index<L.sheets.length;index++){
      const w=L.sheets[index],s=seed+277*index;
      let j=0;
      for(let y=w.y-w.ry;y<w.y+w.ry;y+=step)for(let x=w.x-w.rx;x<w.x+w.rx;x+=step){
        const id=s+17771*(j++),u=x+step*rnd(id,73),v=y+step*rnd(id+92,11);
        const z=L.ground(u,v);
        if(z==null||L.edge(u,v)<.417||L.water(u,v)!==w.z)continue;
        const d=w.z-z;
        if(d>4.86||outside(L,u,v,false))continue;
        const track=L.clear(u,v);
        if(track<.338)continue;
        const a=sin(.663*u+.441*v+.4*k),b=cos(.815*v-1.168*u+1.511*a);
        const strata=.478+.315*a+.259*b+.167*sin(u*2.17+v*1.26);
        const toe=ease(.48,1.59,d)*ease(.83,2.762,track);
        // 碎砾聚成一缕一缕浅滩，旧岩层的断面偏向坡下，给中间留出细砂。
        const chance=(.066+.575*clamp(strata)+.19*toe)*(fen?.48:.695);
        if(rnd(id,66)>chance)continue;
        const left=L.ground(u-.231,v),right=L.ground(u+.231,v);
        const down=L.ground(u,v-.231),up=L.ground(u,v+.231);
        if(left==null||right==null||down==null||up==null)continue;
        const dx=right-left,dy=up-down,sl=hypot(dx,dy)/(.462*K);
        if(sl>1.94)continue;
        const l=rnd(id,10),phase=rnd(id,8),ang=sl>.194?Math.atan2(dy,dx)+PI*.49+.927*(phase-.5):.677+.7*b+phase*.833;
        const t=rnd(id,17),chip=toe>.32&&sl<1.337&&t>.626;
        const width=chip?.235+.229*l:.065+(.166+.063*toe)*l*l;
        const pigment=tint(tint(mud,slate,clamp(.527+.633*b)),pale,.025+.445*phase**3);
        const c=tone(pigment,.797+.406*rnd(id,67));
        const point=[u,v,z];
        shingle(m,L,point,width,width*(.44+.332*phase),ang,id,c,true);
        if(t<.64)continue;
        // 细小的崩屑在主石背后沉降，离深水渐远。
        for(let n=1;n<=(chip?2:1);n++){
          const q=V(point,ang+1.57+1.357*(rnd(id,n+47)-.5),width*(.837+.566*n));
          const depth=L.ground(q[0],q[1]);if(depth==null||abs(depth-z)>.966||L.clear(q[0],q[1])<.186)continue;
          q[2]=depth;
          const r=width*(.61-.116*n);
          shingle(m,L,q,r,r*.666,ang-.44+.916*rnd(id,n),id+19*n,tone(c,.834+.37*rnd(id,n+6)),true);
        }
      }
    }
    m.sway=sw;
  }
  function trail(m,L,slice){
    const stem=P.CITY.rootLine,main=L.main,shard=L.index===2;
    const rail=shard?'#97dcd5':L.index===1?'#ffca86':'#f7dc8e';
    const spots=L.marks=[];
    for(let i=1;i<main.length;i++){
      const a=main[i-1],b=main[i],dx=b[0]-a[0],dy=b[1]-a[1],angle=Math.atan2(dy,dx);
      const side=angle+(rnd(L.seed,i)>.43?1:-1)*PI/2;
      const x=mix(a[0],b[0],.66)+cos(side)*2.051,y=mix(a[1],b[1],.66)+sin(side)*2.051,z=L.ground(x,y);
      if(z==null||L.edge(x,y)<1.09||outside(L,x,y,false)||L.clear(x,y)<1.332)continue;
      if(slice){
        const i=floor((x-L.xmin)/L.step),j=floor((y-L.ymin)/L.step);
        if(!slice.mask[i+j*L.nx])continue;
      }
      const p=[x,y,z],inWater=L.water(x,y),root=[x,y,(inWater??z)+.29];
      const onSill=V(root,angle,.057,1.797);
      if(!slice)L.wallRibs.caps.push(x,y,z-(shard?1.371:.495),onSill[2]+.537,shard?.477:.248);
      rocklet(m,p,.591,.862,angle,493+i,'#645a49');
      if(!shard){
        stem(m,[p,root,onSill],.135,.085,'#604332',M.bark,5);
        stem(m,[V(onSill,angle,-.413,-.124),V(onSill,angle,.413,-.073)],.098,.081,'#a37248',M.plank,5);
      }else{
        rocklet(m,p,.384,2.441,angle,583+i,'#654e5d');
      }
      const tip=V(onSill,angle,.614,-.069),cut=V(onSill,angle,.208,.289);
      for(const f of [-1,1]){
        const q=V(onSill,angle,.208,-.47);
        cut[0]+=f*.063*cos(side);cut[1]+=f*.063*sin(side);
        m.tri(tip,cut,q,rail,M.glow);
      }
      const s=V(onSill,angle-.08,-.143,.291);
      m.ball(s[0],s[1],s[2],.129,.46,rail,M.glow,3,6);
      m.cyl(s[0],s[1],s[2]+.344,s[2]+.491,.138,.037,'#79634e',M.metal,6);
      spots.push([...s,2.6]);
    }
    if(L.index!==3)return;
    // 坡脚冲出的深色碎屑、湿苔与落叶顺水流累积；中线留给实际脚印。
    // 真正能看清的淡色沉积只伏在小石外缘，不在路中央划等距的横线。
    for(const s of L.seg){
      const ang=Math.atan2(s.dy,s.dx),n=floor(s.d*.694);
      for(let j=1;j<n;j++){
        const k=s.j*239+j,a=rnd(271,k);
        const c=(j+.817*a)/n,p=[s.a[0]+c*s.dx,s.a[1]+c*s.dy,0];
        const bend=.663*sin(p[0]*.381+p[1]*.234);
        const r=ang+PI*.5,u=(rnd(k,441)<.476?-1:1)*(1.054+2.641*rnd(k,64));
        const q=V(p,r,bend+u,0),z=L.ground(q[0],q[1]);
        if(z==null||L.edge(q[0],q[1])<1.21||outside(L,q[0],q[1],true))continue;
        if(slice&&!slice.mask[floor((q[0]-L.xmin)/L.step)+L.nx*floor((q[1]-L.ymin)/L.step)])continue;
        q[2]=z-.031;
        const west=s.j<6,water=L.water(q[0],q[1])!=null;
        for(let b=0;b<(a>.481?4:2);b++){
          const f=rnd(k+b,486),d=.193+.612*rnd(k+b,193);
          const v=V(q,ang+.251*sin(k+b*3.676),d*(b-1),0);
          const vz=L.ground(v[0],v[1]);if(vz==null||L.edge(v[0],v[1])<.59)continue;
          v[2]=vz-.046;
          const root=water?'#4b625b':west?'#776752':'#5d5952';
          const pale=water?'#7f8a74':west?'#a88965':'#898778';
          const w=.097+.154*f;
          rocklet(m,v,w,.087+.062*a,ang+.47*f,k+b,tint(root,pale,.623*f),water);
          if(west&&b===0&&f<.461)P.BOTANY.leaf(m,v,ang-.531,w*1.43,.087,.526,.117,'#795734','#b68451',k,1,2,1);
        }
        if(water||L.clear(q[0],q[1])<2.148||rnd(884,k)>.514)continue;
        if(west){
          P.BOTANY.sedge(m,q,.414+.636*a,k,s.j<4,true,5);
          continue;
        }
        const night=s.j>=10;
        for(let b=0;b<3+2*(a>.37);b++){
          const f=rnd(k+64,b),d=k+b*2.469;
          const v=V(q,d,.476*rnd(k,b),0),vz=L.ground(v[0],v[1]);
          if(vz==null||L.water(v[0],v[1])!=null)continue;
          v[2]=vz-.068;
          const h=.304+.377*f,w=.081+.074*f;
          const tip=V(v,d,.079*f,h);
          stem(m,[v,tip],.03,.019,'#7b7e62',M.bark,3);
          const point=(i,s,dz)=>V(tip,i*TAU/6,s*w,dz*w);
          const top=point(0,0,1.097);
          const before=m.sway;
          if(night&&b===1)m.sway=-993;
          for(let i=0;i<6;i++){
            const right=point(i+1,1,-.3),left=point(i,1,-.3);
            m.tri(left,right,top,night?'#91afa0':'#9b8955',M.flat);
            m.tri(tip,right,left,night?'#617b71':'#786a4c',M.flat);
          }
          m.sway=before;
        }
      }
    }
  }
  function build(m,L){
    const old=L.banks||[];L.solids=L.solids.filter(p=>!old.includes(p));
    const start=m.sway;m.pk(0);
    surface(m,L);scree(m,L);alluvium(m,L);trail(m,L);
    m.pk(0);m.sway=start;
    return L;
  }
  P.DEPTH_ART={build,surface,trail,rocklet,V,normal,tint,tone,outside};
  (P.geometryModules||={}).depthRelief=loadDepthRelief;
})();
