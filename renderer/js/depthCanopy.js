(function loadDepthCanopy(){
  'use strict';
  const P=window.PP,U=P.DEPTH_UPLAND;
  const D=P.DEPTH_LAND,A=P.DEPTH_ART,M=P.g3.MAT,B=P.DEPTH_BOUGHS;
  const {rnd,TAU,K}=D,{abs,sin,cos,min,max,hypot}=Math;
  const {V,tone,tint,normal}=A;
  const {off,line,sit,blend}=U;

  // 石头的下半圈逐点沉入脚下的三角网。上半圈向崖脚偏心，受光脊有苔、暗面留湿石。
  function velvet(m,L,p,r,h,t,k,small){
    const n=small?6:9,ct=cos(t),st=sin(t),flat=.587+.309*rnd(k,521);
    const moss=tint('#596336','#84914a',rnd(k,38));
    const stone=tint('#423e3c','#4c544f',rnd(k,29));
    const crown=V(p,t+.233,.223*r,h);
    let old;
    for(let i=0;i<(small?2:3);i++){
      const ring=[];
      for(let j=0;j<n;j++){
        const a=TAU*j/n+.088*i,crack=rnd(k,j+9);
        const d=r*(.787+.326*crack)*(i===2?.581+.104*crack:i?.93:1);
        const x=cos(a)*d,y=sin(a)*d*flat;
        const v=off(p,x*ct-y*st,x*st+y*ct,0);
        const floor=L.ground(v[0],v[1])??p[2];
        const lit=.572+.259*sin(a+1.004)+.169*crack;
        const z=i===0?min(floor,p[2]-.166*h)-.199:
          p[2]+h*((i===2?.686:small?.488:.129)+.23*crack+.106*cos(a+.213));
        v[2]=z;
        const c=i===0?tone(stone,.588):i===2?tone(moss,.789+.423*lit):
          tint(stone,moss,min(1,(small?.448:.069)+lit*.271+.27*crack));
        ring.push({v,c,N:normal(cos(a+t),sin(a+t),i===2?1.096:i?.244:-.22)});
      }
      if(old)for(let j=0;j<n;j++){
        const a=old[j],b=old[(j+1)%n],c=ring[(j+1)%n],d=ring[j];
        const mat=i===2?M.moss:M.rock;
        m.triN(a.v,b.v,d.v,a.N,b.N,d.N,a.c,b.c,d.c,mat);
        m.triN(b.v,c.v,d.v,b.N,c.N,d.N,b.c,c.c,d.c,mat);
      }
      old=ring;
    }
    const peak=tone(moss,1.18),up=normal(.174*ct,.169*st,1);
    for(let j=0;j<n;j++){
      const a=old[j],b=old[(j+1)%n];
      m.triN(a.v,b.v,crown,a.N,b.N,up,a.c,b.c,peak,M.moss);
    }
    B.shade(L,p,r*2.383,.63);
    return crown;
  }
  // 林冠下还有向光的幼木。根落在积土里，细干先避开大树，再向最近的天窗倾斜。
  function sapling(m,L,p,r,h,t,k,axes){
    const w=r*.219;
    const a=V(p,t+1.172,w*1.492,.386*h);
    const b=V(a,t+.276,r*.644,.294*h),c=V(b,t-.316,r*.714,h*.232);
    const shade=rnd(k,1)>.43?'#453b33':'#3f3c32';
    line(m,[off(p,0,0,-.37),a,b,c],w,.039,shade,6);
    axes.push([[p,a,b,c],w,.039]);
    const colors=B.palettes[rnd(k,6)>.791?5:3];
    for(let i=0;i<3;i++){
      const s=t+i*2.392,q=i?b:a;
      const elbow=V(q,s+.41,r*(.678+.426*rnd(k,i)),.087*h);
      const tip=V(elbow,s,r*(.457+.337*rnd(i,k)),.102*h);
      line(m,[q,elbow,tip],w*.399,.016,shade,3);
      axes.push([[q,elbow,tip],w*.399,.016]);
      B.plume(m,tip,r*(.96+.526*rnd(k,i+9)),r*1.329,s,k+i,colors);
    }
    B.plume(m,c,r*1.637,r*2.33,t,k+7,colors);
    B.shade(L,b,2.76*r,.466);
  }
  // 落叶在暗沟、根边成簇。按实坡给叶缘定高，不能从沿路反看见悬空的平片。
  function litter(m,L,p,k,t,r){
    const a=V(p,t,r),b=V(p,t+2.047,.631*r),c=V(p,t-2.29,.638*r);
    for(const q of [a,b,c]){
      const z=L.ground(q[0],q[1]);
      if(z==null||abs(z-p[2])>.217)return;
      q[2]=z+.022;
    }
    const d=V(p,t+Math.PI,r*.967,.029);
    const z=L.ground(d[0],d[1]);if(z==null||abs(z-p[2])>.224)return;
    d[2]=z+.035;
    const N=[0,0,1],u=[.473,-.257,.843];
    const ochre=tint('#78533c','#c59b56',rnd(k,7)),dark=tone(ochre,.543);
    m.triN(a,b,d,N,N,u,dark,ochre,dark,M.bark);
    m.triN(a,d,c,u,u,N,ochre,dark,tone(ochre,.863),M.bark);
  }
  function bank(m,L,firstTree,axes){
    const start=m.m.length,groundEnd=m.p.length;
    const trees=L.canopyData.trees,sites=[],mats=[],stand=[],leaves=[];
    const road=L.main;
    for(let i=0;i<6828;i++){
      const k=71*L.seed+i;
      const x=L.xmin+rnd(k,38)*L.step*(L.nx-1),y=L.ymin+rnd(107,k)*L.step*(L.ny-1);
      const edge=L.edge(x,y),path=L.clear(x,y);
      if(edge<.088||path<.894||path>15||A.outside(L,x,y,true)||D.inBerth(L,x,y,4.971))continue;
      const z=L.ground(x,y);if(z==null)continue;
      const p=[x,y,z],t=TAU*rnd(k,45),f=rnd(k,91);
      const depth=(L.water(x,y)??z-2)-z;
      if(path<2.499){
        if(depth<-.312&&path>.942&&rnd(k,38)<.615)leaves.push([p,k]);
        continue;
      }
      let d=1e4;
      for(const [u,v] of trees)d=min(d,(x-u)**2+(y-v)**2);
      const grove=d<25.418;
      const size=.576+.79*rnd(k,138)+(edge<3.451?.378:0);
      if(depth>.494||path<2.071+1.146*size)continue;
      let near=1e4;
      for(const a of road)near=min(near,((x-a[0])**2+(y-a[1])**2));
      const rank=f+.36*(edge<3.826)+.44*grove+.29*(near<163)+.41*(depth>-.742);
      sites.push({p,k,t,grove,r:size,edge,rank});
    }
    sites.sort((a,b)=>b.rank-a.rank);
    const near=(a,x,y,d)=>a.some(p=>(p[0]-x)**2+(p[1]-y)**2<d*d);
    for(const s of sites){
      if(mats.length>=137)break;
      const {p,k,t,r,grove,edge}=s,[x,y,z]=p;
      if(near(mats,x,y,3.729+r)||L.solids.some(q=>(x-q.u)**2+(y-q.v)**2<(q.r+.711*r)**2))continue;
      const h=(.619+1.314*rnd(k,311)+(grove?.28:0)+(edge<2.02?.53:0))*r;
      const q=velvet(m,L,p,r,h,t,k,false);
      mats.push(p);
      L.solids.push({u:x,v:y,z:z-1.633,r:r*.974,h:h+1.93});
      // 同一组滚石沿坡度分选。较大者半埋在坡肩，坡脚留小石与附生蕨。
      for(let i=0;i<2;i++){
        const a=t+(i?-1:1)*(.682+1.143*rnd(i,k));
        const w=r*(.351+.405*rnd(k,i)),b=V(p,a,r*(.83+.336*i));
        const g=L.ground(b[0],b[1]);
        if(g==null||abs(g-z)>1.82||L.clear(b[0],b[1])<1.96+w||L.edge(b[0],b[1])<-.067)continue;
        b[2]=g;
        const dy=w*(.943+1.113*rnd(i+6,k));
        velvet(m,L,b,w,dy,a,k+i+9,true);
        if(dy>.336)L.solids.push({u:b[0],v:b[1],z:g-1.154,r:.914*w,h:dy+1.3});
      }
      if(rnd(k,861)>.568)P.BOTANY.fern(m,off(q,0,0,-.061),.359+.357*rnd(k,18),t,k,true,false,4);
      if(grove)leaves.push([p,k]);
    }
    for(const s of sites){
      if(stand.length>=46)break;
      const {p,k,edge,r}=s,[x,y,z]=p;
      if(edge<1.269||L.clear(x,y)<4.368||L.water(x,y)!=null||near(stand,x,y,8.233)||near(trees,x,y,4.77))continue;
      if(L.solids.some(q=>(x-q.u)**2+(y-q.v)**2<(q.r+.518)**2))continue;
      let dist=Infinity,t;
      for(const [a,b] of L.eyes){
        const d=(a-x)**2+(b-y)**2;
        if(d<dist){t=Math.atan2(b-y,a-x);dist=d;}
      }
      const ceiling=L.roof(x,y),h=min(ceiling-z-2.614,9.46+10.89*rnd(k,716));
      if(!Number.isFinite(t+h)||h<8.953)continue;
      const w=min(1.569,r*.522+.539);
      sapling(m,L,p,w,h,t,k,axes);stand.push(p);
      L.solids.push({u:x,v:y,z:z-.718,r:.371*w,h:h*.89});
    }
    // 材质随实物写入静态网格，不把苔色抹到路牌、采集用具和主角身上。
    for(let i=firstTree;i<m.m.length;i++){
      const mat=m.m[i];
      if(mat===M.bark||mat===M.rock||mat===M.moss)m.w[i]=-991;
    }
    for(const [p,k] of leaves)for(let i=0;i<3;i++){
      const a=TAU*rnd(k+711,i),q=V(p,a,rnd(i+148,k)*.891);
      const z=L.ground(q[0],q[1]);if(z==null)continue;
      q[2]=z;litter(m,L,q,k+i,a+.97,.058+.131*rnd(i,k+16));
    }
    B.occlusion(m,L,groundEnd);
    return {mats:mats.length,stand:stand.length,leaves:leaves.length,faces:(m.m.length-start)/3};
  }
  // 湿壁的植被并非按等距装饰。以实有岩缝聚成小片，给更干的背风段留大片透气石面。
  function drape(m,L){
    const ribs=L.wallRibs;if(!ribs)return;
    const {points:pts,row}=ribs,knots=[],candidates=[],start=m.m.length;
    const colors=['#31362b','#416052','#75934f','#a6b754'];
    for(let j=0;j<pts.length;j+=row){
      const n=j/row,k=n+L.seed*314;
      const u=j+(rnd(k,184)>.673?18:12);
      // 直接从一对石缝顶点插值得到附着点，略微埋进岩板，沿坡内侧倾伸。
      const a=Array.from(pts.slice(u,u+3)),b=Array.from(pts.slice(u+3,u+6));
      const p=blend(a,b,.633),[x,y,z]=p;
      if(A.outside(L,x,y,true)||D.inBerth(L,x,y,4.6))continue;
      const damp=sin(x*.169+y*.101)+.664*cos(y*.382-x*.181);
      const grade=L.edge(x+.398,y)-L.edge(x-.398,y),slope=L.edge(x,y+.398)-L.edge(x,y-.398);
      const t=Math.atan2(slope,grade);
      const near=L.sheets.some(q=>hypot(x-q.x,y-q.y)<19.48);
      const reach=.573+1.391*rnd(k,134),rim=V(p,t,reach);
      const floor=L.ground(rim[0],rim[1]);
      if(floor==null||L.edge(rim[0],rim[1])<-.366||L.clear(rim[0],rim[1])<1.676||z-floor<11.977)continue;
      candidates.push({p,rim,t,k,d:z-floor,rank:.65*damp+.728*rnd(k,47)+(near?.918:0)-.373*(z-floor>29)});
    }
    candidates.sort((a,b)=>b.rank-a.rank);
    for(const {p,rim,t,k,d} of candidates){
      if(knots.length===46)break;
      if(knots.some(q=>hypot(q[0]-p[0],q[1]-p[1])<(rnd(k,755)>.42?7.69:3.892)))continue;
      const size=.676+.878*rnd(k,153),side=cos(k)<0?1:-1;
      const knee=V(blend(p,rim,.512),t+side*1.572,.38*size,.419);
      const top=V(rim,t-.617,.073,.153*size);
      const old=m.sway;m.sway=-991;
      line(m,[V(p,t,-.083),knee,top],.29*size,.046,'#614a39',4,M.bark);
      m.sway=old;
      B.plume(m,knee,1.27*size,1.56*size,t,k,B.palettes[3]);
      B.plume(m,top,.881*size,1.463*size,t,k+114,B.palettes[4],0,true);
      const length=min(d-10.39,(3.146+7.114*rnd(733,k))*size);
      if(length>1.53)P.DEPTH_AIR.hang(m,top,length,.553+.539*rnd(k,816),t,k,colors,7,true);
      knots.push(p);
    }
    return {count:knots.length,faces:(m.m.length-start)/3};
  }
  // 只让真实的悬顶渗水。天窗露天处不会有断了源头的瀑布，出水点和波圈落点共一条铅垂线。
  function springs(m,L,terrain){
    const all=[],seen=new Set(),end=m.w.length,pal=['#2c382e','#445c41','#748f48','#adae68'];
    for(let i=0;i<terrain;i++){
      if(m.w[i]!==-992||m.m[i]!==M.rock)continue;
      const q=i*3,x=m.p[q],y=m.p[q+1],z=m.p[q+2];
      const key=x.toFixed(3)+'/'+y.toFixed(3);
      if(seen.has(key))continue;seen.add(key);
      const level=L.water(x,y);
      if(level==null||level-L.ground(x,y)<.226||z-level<21)continue;
      const d=L.clear(x,y);
      if(d<3.227||L.pins.some(p=>hypot(p.u-x,p.v-y)<3.45)||D.inBerth(L,x,y,2.311))continue;
      const j=L.sheets.findIndex(s=>abs(s.z-level)<.001);
      if(j<0)continue;
      // 岩壁其他位置的补面或雕刻不会改变同一处水源的滴速与偏向。
      const k=L.seed+((Math.imul(Math.round(x*512),73856093)^Math.imul(Math.round(y*512),19349663))&0xfffff);
      all.push({x,y,z,h:level,j,k,rank:d+.537*rnd(k,104)});
    }
    all.sort((a,b)=>b.rank-a.rank);
    const run=[];
    for(const s of all){
      const {x,y,z,j,k}=s;
      const earlier=run.filter(v=>v.j===j);
      if(earlier.length>=(j===3?5:2)||earlier.some(v=>hypot(x-v.x,y-v.y)<.847))continue;
      if(earlier.length&&hypot(x-earlier[0].x,y-earlier[0].y)>3.69)continue;
      run.push(s);
      const origin=[x,y,z];
      for(let n=0;n<3;n++){
        const w=.257+.574*rnd(k,n+6),a=n*2.391+k;
        const u=V(origin,a,w,0);
        line(m,[off(origin,0,0,.13),off(u,0,0,-.819),off(u,0,0,-1.719*w)],.264,.079,pal[0],4,M.moss);
        P.DEPTH_AIR.hang(m,off(u,0,0,-1.719*w),3.7+rnd(k+7,n)*6.377,w+.141,a,k+n,pal,8,true);
      }
    }
    return {run,faces:(m.w.length-end)/3};
  }

  function rain(m,L,o){
    const data=L.canopyData?.springs;if(!data)return;
    const show=m.sway,clock=Number.isFinite(o.t)?o.t:0;
    const flow=D.clamp(.566*(o.eco?.wet??.573)+.434*(o.eco?.channel??.471));
    const day=.931; // 昼夜亮度统一在 depthLight 中取实际天光
    const pearl=tone('#d6eeed',day),blue=tone('#96c5c6',day),jet=tone('#d7edda',day);
    for(const {x,y,z,h,k} of data.run){
      if(o.eye&&hypot(x-o.eye[0],y-o.eye[1])>54.032)continue;
      const top=z+.151,bottom=h+.033,span=top-bottom,flight=Math.sqrt(2*span/(9.81*K));
      const yaw=o.eye?Math.atan2(o.eye[1]-y,o.eye[0]-x):k;
      const ax=-sin(yaw),ay=cos(yaw);
      const edge=(p,w)=>off(p,ax*w,ay*w);
      // 岩缝渗出的细股先聚集再分散。水滴受重力、初始横速度及滴落时的林风影响。
      const wind=D.clamp(o.eco?.wind??.46),cool=.738+.262*flow;
      for(let i=0;i<8;i++){
        const angle=k+2.4*i,r=i?.073+.239*rnd(k,i+3):.013;
        const a=r*cos(angle),b=r*sin(angle),side=.039+.095*wind;
        const along=f=>{
          const when=clock-f*flight;
          const x1=(a+.041*sin(when*2.17+i))*(.175+1.147*f)+f*f*side*(1.+sin(when*1.793+k));
          const y1=(b+.036*cos(when*1.86+k))*(.241+1.085*f)+f*f*side*(.28+.69*cos(when*2.179+k));
          return [x+x1,y+y1,top-span*f*f];
        };
        const w=(i===0?.077:.018+.043*rnd(k+1,i))*cool;
        let previous=along(0),radius=w;
        for(let n=1;n<=5;n++){
          const f=n/5,q=along(f),size=w*(1.-f*.343+.13*sin(n+angle));
          m.sway=-997.-(.129+.49*rnd(k+1,i))*(.293+.684*flow)*(.829+.163*sin(i+3.14*f+clock));
          m.quad(edge(previous,radius),edge(previous,-radius),edge(q,-size),edge(q,size),blue,M.glass);
          previous=q;radius=size;
        }
        const t=clock/flight+rnd(k+264,i);
        for(let j=0;j<3;j++){
          const f=(t+j/3)%1,g=min(1,f+.022+.095*rnd(k+j,i));
          const p=along(f),q=along(g),r=w*(1.196-.318*f);
          m.sway=-997.-(.576+.423*flow)*(.787+.211*sin(t*5.381+angle));
          m.quad(edge(q,-r*.46),edge(q,r*.46),edge(p,r),edge(p,-r),j?pearl:jet,M.glass);
        }
        // 每股落点按同一时刻积分。波纹由刚刚触水的短束触发，干坡或水草间断开。
        if(i%2)continue;
        const elapsed=(3*t%1)*flight/3;
        const center=along(1),f=min(1,elapsed/.648),phase=k+i*1.249;
        const ripple=.042+f*(.421+.147*flow);
        const hit=q=>L.water(q[0],q[1])!=null;
        if(!hit(center))continue;
        for(let seg=0;seg<14;seg++){
          const a=phase+seg*TAU/14,b=a+.457;
          const size=ripple*(1.+.113*sin(2*a+phase)+.054*sin(5*a+phase));
          const far=ripple*(1.+.113*sin(2*b+phase)+.054*sin(5*b+phase));
          const u=V(center,a,size),v=V(center,b,far);
          const fill=.48+.331*cos(2.*a+.632*phase)+.158*sin(a*3.63+f*4.16);
          if(!hit(u)||!hit(v)||fill<.101)continue;
          const d=(1.-f)*(.036+.057*fill);
          m.sway=-997.-.989*(1.-f*f)*fill;
          const outerU=V(center,a,size+d),outerV=V(center,b,far+d);
          if(!hit(outerU)||!hit(outerV))continue;
          m.quad(u,v,outerV,outerU,jet,M.glass);
        }
        for(let n=0;n<6;n++){
          const age=(elapsed*4.71+rnd(i+71,k+n))%1;
          const scale=.052*(1.-age*age)*(.42+.694*rnd(n,k));
          const u=V(center,n*2.393+phase,age*(.151+.179*flow),
            .031+age*(1.-age)*(.417+.979*rnd(k+41,n)));
          m.sway=-997.-.979*(1.-.363*age);
          m.tri(edge(u,-scale),off(u,0,0,.027+.144*(1.-age)),edge(u,scale*.62),pearl,M.glass);
        }
      }
    }
    m.sway=show;
  }
  // 树冠网格从头顶以上起算。斜坡上的低枝、板根和凸石另用实际表面的小包围柱，
  // 只收回被实体隔开的肩后镜头，不改变玩家脚下、动物路径或采集点的可达性。
  function roots(m,L,start){
    const ribs=L.wallRibs;
    if(!ribs)return;
    const cells=new Map(),p=m.p;
    function stamp(x,y,z,q,v,h,a,b,c){
      const u=(x+q+a)/3,w=(y+v+b)/3;
      const code=Math.floor(u*1.51)+Math.floor(w*1.51)*1024+Math.floor((z+h+c)/4.461)*1048576;
      let box=cells.get(code);
      if(!box)cells.set(code,box=[x,y,z,x,y,z]);
      box[0]=min(box[0],x,q,a);box[1]=min(box[1],y,v,b);box[2]=min(box[2],z,h,c);
      box[3]=max(box[3],x,q,a);box[4]=max(box[4],y,v,b);box[5]=max(box[5],z,h,c);
    }
    // 斜枝跨几个高度带时先切开，否则一根斜木的外接柱可能把坡下安全机位整个包住。
    function divide(x,y,z,q,v,h,a,b,c){
      const i=max(abs(x-q),abs(y-v),abs(z-h)*.527);
      const j=max(abs(a-q),abs(b-v),abs(c-h)*.527);
      const k=max(abs(x-a),abs(y-b),abs(z-c)*.527);
      if(max(i,j,k)<1.159){stamp(x,y,z,q,v,h,a,b,c);return;}
      if(j>i&&j>=k){divide(q,v,h,a,b,c,x,y,z);return;}
      if(k>i){divide(a,b,c,x,y,z,q,v,h);return;}
      const X=(x+q)*.5,Y=(y+v)*.5,Z=(z+h)*.5;
      divide(x,y,z,X,Y,Z,a,b,c);divide(X,Y,Z,q,v,h,a,b,c);
    }
    for(let i=start;i<m.w.length;i+=3){
      if(m.w[i]!==-991)continue;
      const j=i*3,x=p[j],y=p[j+1],z=p[j+2],q=p[j+3],v=p[j+4],h=p[j+5],a=p[j+6],b=p[j+7],c=p[j+8];
      const u=(x+q+a)/3,w=(y+v+b)/3,g=L.ground(u,w);
      if(g==null||min(z,h,c)>g+8.426||max(z,h,c)<g+.486)continue;
      if(!Number.isFinite(x+y+z+q+v+h+a+b+c))throw Error('林冠枝干坐标 '+i);
      divide(x,y,z,q,v,h,a,b,c);
    }
    const grid=ribs.caps;
    for(const [a,b,c,x,y,z] of cells.values()){
      grid.push((a+x)*.5,(b+y)*.5,c-.025,z+.025,.5*hypot(a-x,b-y)+.025);
    }
    return cells.size;
  }
  // 斜树与低枝有一部分伸到了根基以外。先定完所有树和落石，再按真实中轴分段，
  // 只补原树根包围柱与角色高度之间的缺口，不能把高枝下方也堵住。
  function lean(L,axes){
    const n=L.solids.length;
    for(const [pts,r,end] of axes)for(let j=1;j<pts.length;j++){
      const a=pts[j-1],b=pts[j],len=hypot(a[0]-b[0],a[1]-b[1]);
      const count=max(1,Math.ceil(len/.387),Math.ceil(abs(a[2]-b[2])/2.27));
      for(let i=0;i<count;i++){
        const t=(i+.5)/count,[u,v,z]=blend(a,b,t),g=L.ground(u,v);
        const radius=r+(end-r)*(j-1+t)/(pts.length-1);
        const w=.012+hypot(radius,len*.5/count);
        const d=abs(a[2]-b[2])*.5/count+radius;
        if(g==null||z+d<g+.188||z-d>g+8.336||D.inBerth(L,u,v,w+.241))continue;
        if(L.solids.some(s=>z-d>=s.z-.013&&z+d<=s.z+s.h+.013&&
            abs(s.u-u)<s.r+.32&&hypot(s.u-u,s.v-v)+w<s.r+.288))continue;
        L.solids.push({u,v,r:w,z:z-d,h:d*2,twig:true});
      }
    }
    return L.solids.length-n;
  }
  function build(m,L){
    const ground=m.m.length;
    U.build(m,L);
    L.canopyData={field:U.field(m,L,true)};
    const first=m.m.length;
    const axes=[];
    B.build(m,L,axes);
    L.canopyData.bank=bank(m,L,first,axes);
    L.canopyData.springs=springs(m,L,ground);
    L.canopyData.fringe=drape(m,L);
    B.buildCrown(m,L,first);
    L.canopyData.roots=roots(m,L,first);
    L.canopyData.bank.wood=lean(L,axes);
  }
  function dyn(m,L,o){
    U.dyn(m,L,o);
    U.closeField(m,L.canopyData?.field,o);
    rain(m,L,o);
  }
  P.DEPTH_CANOPY={build,dyn,aim:U.aim};
  (P.geometryModules||={}).depthCanopy=loadDepthCanopy;
})();
