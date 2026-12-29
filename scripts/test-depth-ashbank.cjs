// node scripts/test-depth-ashbank.cjs <证据目录> [--dense]
// 热泉及潜钟承口。只在内存中运行游戏水文，实体测试用正式 Worker 构建路径导出的顶点。
'use strict';
const fs=require('node:fs'),path=require('node:path'),{strict:assert}=require('node:assert');
const {P,load}=require('./inspect-traveler.cjs')();
for(const mod of ['fort_city','botany','depthEco','watershed','depthLand','depthRelief','depthLinks',
  'depthMap','depthCache','depthHearth','depthWind','depthWalk','depthAir'])load(mod);
const {abs,min,max,hypot,sin,cos,tan,PI}=Math;
const folder=process.argv[2],dense=process.argv.includes('--dense');
const G=P.g3,E=P.DEPTH_ECO,D=P.DEPTH_LAND,W=P.DEPTH_WALK,A=P.DEPTH_LINKS,H=P.DEPTH_HEARTH;
const test={dense,issues:[],failed:0},began=performance.now();
function check(ok,...detail){if(!ok){test.failed++;if(test.issues.length<13)test.issues.push(detail);}}
function matches(a,b,index){
  return ['m','w','c','n','p'].every(k=>{
    const off=index*(k==='m'||k==='w'?1:3);
    return a[k].every((v,j)=>v===b[k][j+off]);
  });
}
// 每个侧面既要验证正面，也要验证倒影中的反射面。以两点间连线为参数 t=1。
function probe(m,small=false,start=0,end=m.p.length/9){
  const p=m.p,ids=[];
  for(let i=9*start;i<9*end;i+=9){
    if((m.m[i/3]&31)!==G.MAT.rock)continue;
    if(small&&(abs(p[i]+78)>23||abs(p[i+1]-42)>23||p[i+2]<-1185))continue;
    ids.push(i);
  }
  return (origin,dir)=>{
    let dist=Infinity,face=-1;
    const [X,Y,Z]=origin,[dx,dy,dz]=dir;
    for(const i of ids){
      const x=p[i],y=p[i+1],z=p[i+2];
      const ax=p[i+3]-x,ay=p[i+4]-y,az=p[i+5]-z,bx=p[i+6]-x,by=p[i+7]-y,bz=p[i+8]-z;
      const gx=dy*bz-dz*by,gy=dz*bx-dx*bz,gz=dx*by-dy*bx;
      const d=ax*gx+ay*gy+az*gz;if(abs(d)<1e-10)continue;
      const cx=X-x,cy=Y-y,cz=Z-z;
      const u=(cx*gx+cy*gy+cz*gz)/d;if(u<0||u>1)continue;
      const fx=cy*az-cz*ay,fy=cz*ax-cx*az,fz=cx*ay-cy*ax;
      const v=(dx*fx+dy*fy+dz*fz)/d;if(v<0||v+u>1)continue;
      const t=(bx*fx+by*fy+bz*fz)/d;if(t>.0001&&t<dist){dist=t;face=i/9;}
    }
    return {dist,face};
  };
}
const diff=(x,y)=>x.map((z,j)=>z-y[j]);
function lip(m,L){
  const rim=new G.Mesh(),full=new G.Mesh();
  A.wellLip(rim);A.build(full,3);
  const count=rim.m.length;
  let index;
  for(let i=0;i<full.m.length-count;i+=3){
    if(rim.p[0]===full.p[i*3]&&matches(rim,full,i)){index=i;break;}
  }
  check(index!=null&&count===144*3&&matches(rim,m,m.m.length-count),'近景、远景或连续井筒的同面不同色',index);
  const ref=test.well={rim:count/3,full:full.m.length/3,sameAt:index/3,frames:[],views:0,reflection:0,worst:0};
  const near=probe(full,true),far=probe(m,true);
  const x=1.8,y=44.33,z=L.ground(x,y)+5.181,wl=L.water(x,y);
  const yaw=Math.atan2(32-y,-17-x),pitch=-.068,f=2*tan(1.327*.5)/568;
  check(wl!=null&&z>wl&&!W.hits(L,x,y,z-5.181,7.8,.397),'实拍位置漂移或不可落脚',x,y,z,wl);
  for(const px of [229,248])for(const mirror of [false,true]){
    const a=(px-474)*f,b=(284-111)*f,w=cos(pitch)-b*sin(pitch);
    const q=[x,y,mirror?2*wl-z:z],d=[w*cos(yaw)-a*sin(yaw),w*sin(yaw)+a*cos(yaw),(sin(pitch)+b*cos(pitch))*D.K];
    const hit=far(q,d),all=near(q,d);
    ref.frames.push({px,mirror,hit,all});
    check(hit.dist>7&&hit.dist<134&&Number.isFinite(hit.dist),'井口蓝天或反射漏光',{px,mirror,hit});
  }
  // 与实际载具加载分界同一个井半径。在两侧横移，获取物体和虚像的几何深度。
  const depth=probe(rim),ox=L.start.u,oy=L.start.v;
  const n=dense?93:19;
  for(let k=0;k<n;k++){
    const a=k*2*PI/n;
    for(const d of [55.4199,55.4201,76.84]){
      const x=ox+d*cos(a),y=oy+d*sin(a),z=L.ground(x,y);
      if(z==null||L.edge(x,y)<.749||W.hits(L,x,y,z,7.8,.397))continue;
      const levels=[z+5.181],w=L.water(x,y);
      if(w!=null)levels.push(2*w-z-5.181);
      for(const [j,eyeZ] of levels.entries())for(const h of [26,37,49]){
        const p=[x,y,eyeZ],b=[ox+11.8*cos(a),oy+11.8*sin(a),L.start.z+h],dir=diff(b,p);
        const d0=depth(p,dir),d1=near(p,dir),d2=far(p,dir);
        if(d0.face<0)continue;
        const gap=max(0,d2.dist-d1.dist);
        ref.views++;if(j)ref.reflection++;
        ref.worst=max(ref.worst,gap);
        check(d2.dist<=d1.dist+1e-6,'潜钟显隐后露出更远的背景',{k,x,y,z,dir,d0,d1,d2});
      }
    }
  }
  check(ref.views>=8,'观察位过少',ref.views);
}
// 量晶片实际绘出的根点及离开的后一帧，不用作业状态里的数值代替图形。
function testSpring(L,terrain,old,open){
  const paths=L.hearthData.scales,pin=L.pins.find(p=>p.kind==='work'&&p.at===0),frames=dense?96:25;
  const eye=[pin.u-2.13,pin.v,pin.z+5.15],d=new G.Mesh(),tags=new Set();
  const stats=test.spring={paths:paths.length,wet:0,dry:0,anchors:0,edges:0,far:0,step:0,returnGap:0,residue:0,reach:0,clear:-1e4};
  const key=(p,q)=>p.join('/')+'|'+q.join('/');
  for(let i=0;i<terrain.m.length;i+=3){
    if((terrain.m[i]>>5)!==7800)continue;
    const pt=j=>terrain.p.slice((i+j)*3,(i+j+1)*3);
    for(let j=0;j<3;j++)tags.add(key(pt(j),pt((j+1)%3)));
  }
  for(const path of paths)for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i];
    check(tags.has(key(a,b))||tags.has(key(b,a)),'晶片轨迹离开实面',a,b);
    stats.edges++;
  }
  function read(f,state){
    for(const name of ['m','p','n','c','w'])d[name].length=0;
    H.dyn(d,L,{eye,t:12.737,work:f===null?null:{at:0,t:f},eco:state});
    const first=d.m.findIndex(m=>m>>5===7800);
    check(first>=0,'无泉眼动态',f);
    const count=d.m.filter(m=>m>>5===7800&&(m&31)===G.MAT.lake).length;
    if(state.wet)stats.wet+=count;else stats.dry+=count;
    const pts=[];
    for(let j=0;j<paths.length;j++){
      const path=paths[j],start=first+72*j,p=d.p.slice(start*3,start*3+3);
      let closest=1e4;
      for(let t=1;t<path.length;t++){
        const a=path[t-1],b=path[t],dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
        const u=max(0,min(1,(dx*(p[0]-a[0])+dy*(p[1]-a[1])+dz*(p[2]-a[2]))/(dx*dx+dy*dy+dz*dz)));
        closest=min(closest,hypot(p[0]-a[0]-u*dx,p[1]-a[1]-u*dy,p[2]-a[2]-u*dz));
      }
      stats.far=max(stats.far,closest);stats.anchors++;
      for(let k=start;k<start+72;k++){
        const [x,y,z]=d.p.slice(k*3,k*3+3);
        check((d.m[k]>>5)===7800&&(d.m[k]&31)===G.MAT.rock,'晶片拾取或材料',f,k);
        stats.reach=max(stats.reach,hypot(x-pin.u,y-pin.v));
        stats.clear=max(stats.clear,z-pin.z);
      }
      pts.push(...p);
    }
    return pts;
  }
  let previous,first;
  const peak=(a,b)=>max(...a.map((n,j)=>abs(n-b[j])));
  for(let i=0;i<=frames;i++){
    const pts=read(i/frames,old);
    if(previous)stats.step=max(stats.step,peak(pts,previous));else first=pts;
    previous=pts;
  }
  const after=read(null,open);stats.returnGap=peak(after,previous);stats.residue=peak(after,first);
  read(null,{...open,wet:0,flow:0});
  check(!stats.dry&&stats.wet>50&&stats.paths>=15,'无流时有泉花或开口无水',stats);
  check(stats.reach<1.057&&stats.clear<3.923,'松动的晶片越出原泉眼交互范围',stats);
  check(stats.far<1e-6&&stats.returnGap<.00001&&stats.residue>.14&&stats.step<(dense?.19:.68),'结晶悬空、结算复位或松开跳变',stats);
  // 同一秒只改变极小的开口量，复核一小时、整天和一周在线后的真实水珠。
  // 若把累计秒数乘以可变的压力，旧版会沿抛物线任意跳点。
  const spray=(t,channel)=>{
    for(const name of ['m','p','n','c','w'])d[name].length=0;
    H.dyn(d,L,{eye,t,work:null,eco:{...open,channel,wet:.931}});
    const vertices=[];
    for(let j=0;j<d.m.length;j++)if((d.m[j]>>5)===7800&&(d.m[j]&31)===G.MAT.lake)
      vertices.push(...d.p.slice(j*3,j*3+3));
    return vertices;
  };
  stats.pressureSteps=[];
  for(const t of [7.746,3612.512,86412.487,604853.122]){
    const q=spray(t,.644),r=spray(t,.645);
    check(q.length>350&&q.length===r.length,'同流量区间演出不稳定',t,q.length,r.length);
    const jump=peak(q,r);
    stats.pressureSteps.push({t,jump});
    check(jump<.0025,'连续改变出水量时水花跳变',t,jump);
  }
  // 升温加深同一股气羽。极淡的边缘可凭浓度进入或退出，只追已有的可见中心点。
  const smoke=(eye,t,heat)=>{
    for(const name of ['m','p','n','c','w'])d[name].length=0;
    H.dyn(d,L,{eye,t,work:null,eco:{...open,heat,channel:heat}});
    const v=[];
    for(let j=0;j<d.m.length;j+=3){
      // 静态工具和其它气泡的顶点数无关，按独立的玻璃中心取点。
      if(!(d.w[j]< -997.026&&d.w[j]>= -998))continue;
      v.push([...d.p.slice(j*3,j*3+3),-997-d.w[j]]);
      j+=24;
    }
    return v;
  };
  stats.hot={count:0,stable:0,rich:0,worst:0};
  for(const q of L.hearthData.vents.slice(0,9)){
    const view=[q[0]-3.64,q[1]+2.73,q[2]+3.74];
    for(const t of [3612.512,86412.487,604853.122]){
      const a=smoke(view,t,.841),b=smoke(view,t,.842);
      for(const [x,y,z,h] of a){
        if(h<.068)continue;
        stats.hot.count++;let jump=1e5,next=0;
        for(const c of b){
          const gap=hypot(x-c[0],y-c[1],z-c[2]);
          if(gap<jump){jump=gap;next=c[3];}
        }
        if(jump<.003)stats.hot.stable++;
        if(next>h+1e-7)stats.hot.rich++;
        stats.hot.worst=max(stats.hot.worst,jump);
      }
    }
  }
  const hot=stats.hot;
  check(hot.count>=22&&hot.stable===hot.count&&hot.rich>=14,'热量微调后汽流相位、浓度异常',hot);
}
function deliver(L,terrain){
  const home={seed:716,fallen:18.41,aquifer:21.38,bank:5.28,mud:.144};
  E.settle(home,75);
  P.G={save:{}};P.BIOME={world:()=>({sites:{home}})};P.save={soon(){}};P.worldTime={resume(){}};
  const old=E.balance(home),e=E.read(6),reply=E.act(6,'crust'),open=reply.state,again=E.act(6,'crust'),now=E.balance(home);
  check(reply.ok&&open.channel>e.channel+.3&&!again.ok,'松晶或重复取用错误',{e,reply,again});
  testSpring(L,terrain,e,open);
  for(const k in old)check(abs(old[k]-now[k])<1e-8,'拨开晶壳丢失物质',k,old[k],now[k]);
  const out=test.pools={crusts:0,active:0,frames:0,peak:0,channel:[e.channel,open.channel],water:[]};
  const lips=out.chutes={samples:0,depth:0,least:100,errors:0,below:0,tail:0,drops:0,contact:1e4,wetting:0};
  const d=new G.Mesh(),times=[],trials=dense?30:7;
  for(const q of L.hearthData.crusts){
    out.crusts++;if(!q.landing)continue;
    const w=L.sheets[q.k],p=q.landing;
    check(q.anchors.length>1&&L.water(...p)===w.z&&L.ground(...p)<w.z,'泉水未流入原池',q.k,p);
    for(const r of q.anchors.at(-1))check(L.water(...r)===w.z,'水舌搭上干岸',r);
    for(const [j,row] of q.anchors.entries())for(let k=0;k<2;k++){
      const a=row[k],floor=L.ground(...a);
      check(floor!=null&&a[2]>floor,'流槽钻入岸壁',q.k,j,a,floor);
      if(j)check(a[2]<q.anchors[j-1][k][2],'水舌出现反坡',q.k,j,q.anchors[j-1][k],a);
    }
    const [start,end,n]=channels.get(q.k),cast=probe(terrain,false,start,end);
    const axis=diff(q.landing,q.q);axis[2]=0;
    const dir=axis.map(t=>-t/hypot(...axis));
    const at=(row,t)=>row[0].map((a,j)=>a*(1-t)+row[1][j]*t);
    if(q.impact!=null){
      lips.drops++;
      const hit=q.anchors[q.impact];
      const [x,y,z]=at(hit,.5),h=L.ground(x,y),d=z-h;
      lips.contact=min(lips.contact,d);
      check(d<.27&&d>0&&q.impact>=n,'溅水未落向滩石',q.k,d);
    }
    for(let j=1;j<q.anchors.length;j++)for(let i=0;i<=8;i++){
      const a=at(q.anchors[j-1],i*.125),b=at(q.anchors[j],i*.125);
      for(let l=0;l<=8;l++){
        const p=a.map((x,h)=>x+(b[h]-x)*(l+.5)/9);
        const gap=cast(p.map((x,k)=>x-dir[k]*.179),dir).dist-.179;
        if(p[2]<L.ground(...p))lips.below++;
        if(j>=n){lips.tail++;if(gap<.005)lips.errors++;continue;}
        if(!(gap>.005&&gap<.076))lips.errors++;
        lips.least=min(lips.least,gap);lips.depth=max(lips.depth,gap);
        lips.samples++;
      }
    }
    out.active++;
    const eye=[w.x,w.y,w.z+5.152];
    const widths=[];
    for(const state of [e,open,{...e,wet:0,flow:0}]){
      let maxFlow=0;
      for(let i=0;i<trials;i++){
        for(const a of ['p','n','c','m','w'])d[a].length=0;
        const tm=performance.now();
        H.dyn(d,L,{eye,eco:state,t:2*i/trials});
        times.push(performance.now()-tm);
        out.frames++;out.peak=max(out.peak,d.m.length/3);
        // 在真实出口截面上取两外缘。单看三角形最长边会误把上下层连接的对角线当成宽度。
        const [a,b]=q.anchors[0],v=diff(b,a),len=hypot(...v);
        let left=Infinity,right=-Infinity;
        for(let k=0;k<d.m.length;k++){
          if(d.m[k]!==G.MAT.lake)continue;
          if(d.w[k]===-994){
            const [x,y,z]=d.p.slice(3*k,3*k+3);
            lips.wetting++;
            if(z<=L.ground(x,y))check(false,'流动表面被淤土埋住',q.k,i,x,y,z);
          }
          if(d.w[k]===-994&&!state.wet)check(false,'干涸时仍在从矿物槽排水',q.k,i);
          const off=k*3,x=d.p[off]-a[0],y=d.p[off+1]-a[1],z=d.p[off+2]-a[2];
          const t=(x*v[0]+y*v[1]+z*v[2])/(len*len);
          if(t<0||t>1||hypot(x-t*v[0],y-t*v[1],z-t*v[2])>.00001)continue;
          check(d.w[k]===-994,'水舌没有使用流动材质',q.k,i,k);
          left=min(left,t);right=max(right,t);
        }
        const width=max(0,right-left)*len;
        check(state.wet?width>0:width===0,'出水口宽度和水量矛盾',q.k,i,width,state.wet);
        maxFlow=max(width,maxFlow);
        check(d.pick===0&&d.sway===0,'透明状态泄漏');
      }
      widths.push(maxFlow);
    }
    out.water.push({pool:q.k,widths});
    check(widths[1]>widths[0]+.0001&&widths[2]===0,'晶壳变化和画面失联',q.k,widths);
  }
  check(lips.drops>0&&lips.wetting>2300&&lips.samples>2100&&!lips.errors&&!lips.below,'水槽出水处穿面或入土',lips);
  out.msP95=times.sort((a,b)=>a-b)[Math.floor(times.length*.95)];
  check(out.active>=5&&out.peak<=6000,'泉口或动态预算',out);
}
function cooling(L){
  const {mats,drips,ribs}=L.hearthData;
  const stats=test.cooling={ribs:ribs.length,anchors:0,least:Infinity,most:-Infinity,wetLips:mats.length,drops:drips.length,opening:Infinity,rim:Infinity,frames:0,puddles:0,failing:0,peak:0,sites:mats.map(m=>m.p),points:drips};
  const wetPools=new Set();
  for(const b of ribs){
    const g=L.ground(...b.tip),gap=b.tip[2]-g;
    stats.opening=min(stats.opening,gap);
    check(g!=null&&gap>18.97,'钟乳低尖',b.tip,g);
    for(let j=0;j<b.foot.length;j++){
      const p=b.foot[j],q=b.foot[(j+1)%b.foot.length];
      for(let i=0;i<9;i++){
        const t=p.map((x,k)=>x+(q[k]-x)*i/9),z=L.roof(...t),margin=t[2]-z;
        stats.least=min(stats.least,margin);stats.most=max(stats.most,margin);stats.anchors++;
        check(z!=null&&margin>.011&&margin<.031,'钟乳顶圈脱空或过高',t,z);
      }
    }
  }
  for(const b of mats){
    const w=L.sheets[b.k];wetPools.add(b.k);
    for(const p of [b.p,b.q]){
      const g=L.ground(...p),d=L.clear(...p);
      stats.rim=min(stats.rim,d);
      check(g!=null&&p[2]<g-.019&&abs(g-w.z)<1.793,'耳菌不贴湿土',b.k,p,g,w.z);
      check(L.water(...p)==null&&d>2.791,'耳菌越界',b.k,p,d);
    }
  }
  stats.banks=wetPools.size;
  check(stats.banks>=3&&stats.drops>=4&&stats.ribs>=17,'潮湿小生态缺段',wetPools.size,drips.length,ribs.length);
  const frames=dense?88:19,d=new G.Mesh();
  for(const q of drips){
    const w=L.sheets[q.k],eye=[q.tip[0]-3.467,q.tip[1]+.676,w.z+5.101];
    check(L.water(...q.tip)===q.water&&q.water===w.z&&q.tip[2]>w.z+15,'凝露未回到泉面',q);
    let airborne=0,rings=0;
    for(let j=0;j<=frames;j++){
      for(const a of ['p','n','c','m','w'])d[a].length=0;
      H.dyn(d,L,{eye,t:5*j/frames,eco:{channel:1,wet:j===frames?0:.84,heat:.774,mineral:.54,ash:.611,humus:.731,shelter:.48,litter:.644}});
      stats.frames++;stats.peak=max(stats.peak,d.m.length/3);
      for(let n=0;n<d.w.length;n+=3){
        if(d.w[n]!==-993||d.m[n]%32!==G.MAT.flat)continue;
        check(j!==frames,'空泉仍然出水',q.k,j);
        const x=d.p[n*3],y=d.p[n*3+1],z=d.p[n*3+2];
        if(hypot(x-q.tip[0],y-q.tip[1])>.67)continue;
        if(abs(z-w.z-.031)<.001){rings++;check(L.water(x,y)===q.water,'凝露水环越过池沿',q.k,[x,y,z]);}
        else {airborne++;check(z>=w.z-.092&&z<=q.tip[2]+.09,'凝露侵入洞顶或地面',q.k,z);}
      }
      check(d.sway===0&&d.pick===0,'凝露改变拾取或风场');
    }
    check(airborne>12&&rings>4,'缺少悬珠、落水或扩散',q.k,airborne,rings);
    stats.puddles+=rings;
  }
  check(stats.peak<=6000,'凝露超过动态预算',stats.peak);
}
// 只在隔离回归中给正式函数加面号记录。运行中的地层和存档不保存任何测试数组。
const channels=new Map();
const rims=[],caps=[],drips=[],steps=[],ears=[],veils=[],treads=[];
function recordMinerals(){
  const src=P.geometryModules.depthHearth.toString()
    .replace('const n=layers.length-1;', '$& const crustBase=m.m.length/3;')
    .replace('const summit=points[n],center=', 'if(boil)channels.set(k,[crustBase,m.m.length/3,n]);$&')
    .replace('for(let i=1;i<strata.length;i++){','const curtainStart=m.m.length/3;$&')
    .replace('coverLimit(L,center,r,low,high);','veils.push([curtainStart,m.m.length/3-curtainStart,n]);$&')
    .replace('m.triN(inside,a.e,b.e,','treads.push(m.m.length/3);$&')
    .replace('const lip=blocks.at(-1),q=', 'caps.push([m.m.length/3,n,h]); const lip=blocks.at(-1),q=')
    .replace('if(start||end||near(p[2],q[2])>1.237){','const first=m.m.length/3;$&')
    .replace('}else stitch(p,q);','$& rims.push([first,m.m.length/3,start,end]);')
    .replace('const tip=polar(b,rot,size*.089);','const testDrip=m.m.length/3;$&')
    .replace('coverLimit(L,b,r,min(...zz),max(...zz));','$& if(h===3)drips.push([testDrip,m.m.length/3-testDrip]);');
  new Function('window','caps','rims','drips','veils','treads','channels','('+src+')()')({PP:P},caps,rims,drips,veils,treads,channels);
  const relief=P.geometryModules.depthRelief.toString()
    .replace('formed.cups++;','ears.push({rim,center,n,q,r,k}); $&')
    .replace('formed.ledges++;','steps.push([m.m.length/3-n*10,n*10]);$&');
  new Function('window','steps','ears','('+relief+')()')({PP:P},steps,ears);
}
function minerals(m,L){
  const stats=test.minerals={ledges:rims.length,flanks:0,samples:0,highest:-100,unburied:0,
    caps:caps.length,tall:0,open:0,near:1e8,bad:0};
  const p=m.p;
  const trail=stats.channelBeds={vertices:0,low:1e5,high:-1e5,bad:0,starts:0};
  for(let i=0;i<m.m.length;i++)if(m.w[i]===-995&&(m.m[i]&31)===G.MAT.lake){
    const x=p[3*i],y=p[3*i+1],z=p[3*i+2],d=z-L.ground(x,y);
    trail.vertices++;
    trail.low=min(trail.low,d);trail.high=max(trail.high,d);
    if(m.c[i*3+1]===0)trail.starts++;
    for(let j=0;j<3;j++)if(!(m.c[i*3+j]>=0&&m.c[i*3+j]<=1))trail.bad++;
  }
  check(trail.vertices>36&&trail.high<=.016&&trail.low>.009&&trail.bad===0&&trail.starts>=16,'旧泉印边缘或坡面贴合',trail);
  const cuplets=stats.cuplets={count:ears.length,root:0,checks:0,folds:0,over:0,least:1e5,peak:-1e3,margin:1e4};
  for(const {rim,n,center,k} of ears){
    check(n>=10,'菌杯轮廓仍有硬角',n);
    for(const [i,{root,low,tip}] of rim.entries()){
      const {root:next,tip:q}=rim[(i+1)%n];
      cuplets.margin=min(cuplets.margin,L.clear(...low));
      cuplets.peak=max(cuplets.peak,tip[2]-L.ground(...tip));
      const cross=(tip[0]-center[0])*(q[1]-center[1])-(q[0]-center[0])*(tip[1]-center[1]);
      if(cross<=0||tip[2]<=low[2])cuplets.folds++;
      for(let j=0;j<=8;j++){
        const [x,y,z]=root.map((v,i)=>v+(next[i]-v)*j/8);
        const rise=L.ground(x,y);
        cuplets.checks++;if(z>rise-.006)cuplets.root++;
        const [a,b,h]=center.map((v,i)=>v+(tip[i]-v)*j/8);
        cuplets.least=min(cuplets.least,h-L.ground(a,b));
        if(h<L.ground(a,b)||L.water(a,b)!=null)cuplets.over++;
      }
    }
  }
  check(cuplets.count>=80&&cuplets.margin>2.57&&cuplets.peak<.629&&!(cuplets.root+cuplets.folds+cuplets.over),'杯菌贴地与湿岸',cuplets);
  function lip(a,b){
    stats.flanks++;
    for(let j=0;j<=10;j++){
      const t=j*.1,x=p[a]+(p[b]-p[a])*t,y=p[a+1]+(p[b+1]-p[a+1])*t;
      const z=p[a+2]+(p[b+2]-p[a+2])*t,h=L.ground(x,y);
      stats.samples++;
      if(h==null||z>h-.004)stats.unburied++;
      else stats.highest=max(stats.highest,z-h);
    }
  }
  for(const [begin,finish,start,end] of rims){
    if(start)for(let j=begin;j<begin+16;j+=2)lip(9*j,9*j+3);
    if(end)for(let j=finish-16;j<finish;j+=2)lip(9*j+6,9*j+15);
    for(let j=begin;j<finish;j++){
      const k=9*j;
      const u=p[k],v=p[k+1];
      stats.near=min(stats.near,L.clear(u,v));
      if(!Number.isFinite(u+v+p[k+2])||(m.m[j*3]&31)!==G.MAT.rock)stats.bad++;
    }
  }
  for(const [at,n,h] of caps){
    if(h>12)stats.tall++;
    for(let i=0;i<n;i++){
      const a=(at+i)*9,b=(at+(i+1)%n)*9;
      for(let k=0;k<3;k++)if(abs(p[a+k+3]-p[b+k])>.000001||abs(p[a+k+6]-p[b+k+6])>.000001)stats.open++;
    }
  }
  // 唯一边须完整没入坡体或附着于石顶，收口不能再出现一圈空心三角。
  const seals=stats.seals={roof:0,floor:0,low:1e3,high:-1e3,bad:0,gap:0,joints:0,normals:0,maxShrink:0};
  function weld([first,count,segments],top){
    const map=new Map();
    for(let k=first;k<first+count;k++)for(let j=0;j<3;j++){
      const a=9*k+3*j,b=9*k+3*((j+1)%3);
      const shrink=abs(hypot(m.n[a],m.n[a+1],m.n[a+2])-1);
      seals.normals++;seals.maxShrink=max(seals.maxShrink,shrink);
      if(!(shrink<.002))seals.bad++;
      const key=[p.slice(a,a+3).join('/'),p.slice(b,b+3).join('/')].sort().join('|');
      const item=map.get(key)||{a,b,n:0};item.n++;map.set(key,item);
    }
    let n=0;
    for(const {a,b,n:repeat} of map.values()){
      if(repeat===2)continue;
      if(repeat!==1)seals.bad++;
      n++;
      for(let i=0;i<=12;i++){
        const t=i/12,x=p[a]*(1-t)+p[b]*t,y=p[a+1]*(1-t)+p[b+1]*t,z=p[a+2]*(1-t)+p[b+2]*t;
        const g=L.ground(x,y),h=L.roof(x,y);
        if(h==null||g==null)seals.bad++;
        if(top){
          seals.roof++;
          if(i===0&&abs(h-z)>.03)seals.bad++;
          seals.gap=max(seals.gap,h-z);
          seals.low=min(seals.low,z-g);
        }else{
          seals.floor++;seals.high=max(seals.high,z-g);
        }
      }
    }
    if(n!==(segments?count-6*segments-4:top?count-30:2*(count/10)+10))seals.bad++;
    seals.joints++;
  }
  drips.forEach(v=>weld(v,true));steps.forEach(v=>weld(v,false));
  const curtain=stats.curtain={groups:veils.length,faces:0,low:1e5,tread:0,bad:0,lip:0,slope:0,overlap:0};
  const clouds=veils.map(([start,count])=>probe(m,false,start,start+count));
  for(const v of veils){
    weld(v,true);curtain.faces+=v[1];
    for(let i=3*v[0];i<3*(v[0]+v[1]);i++){
      const [u,w,z]=p.slice(i*3,i*3+3);
      if(m.w[i]!==-992)curtain.bad++;
      curtain.low=min(curtain.low,z-L.ground(u,w));
      const point=p.slice(i*3,i*3+3),j=i%3===2?i-2:i+1,ray=diff(p.slice(j*3,j*3+3),point);
      for(const cloud of clouds)if(cloud(point,ray).dist<.9999)curtain.overlap++;
    }
  }
  for(const [first,count] of steps)for(let i=first;i<first+count;i++){
    curtain.lip++;if(m.w[i*3]!==-994||(m.m[i*3]&31)!==G.MAT.rock)curtain.bad++;
  }
  for(const tri of treads){
    const base=tri*9;curtain.tread++;
    for(let i=0;i<9*3;i+=3){
      const [x,y,z]=p.slice(base+i,base+i+3),[a,b,c]=m.n.slice(base+i,base+i+3);
      if(c<=0||abs(hypot(a,b,c)-1)>.001)curtain.bad++;
      curtain.slope=max(curtain.slope,abs(L.ground(x,y)-z));
    }
  }
  check(curtain.tread>=90&&curtain.slope<.149&&curtain.groups>=4&&curtain.faces>316&&curtain.low>21.6&&curtain.lip>=330&&!curtain.bad&&!curtain.overlap,
    '石幔净空、坡缘材质或踏石异常',curtain);
  check(drips.length>14&&steps.length>=6&&seals.bad===0&&seals.high<-.005&&seals.gap<.024&&seals.low>15,
    '钟乳悬空、未收口或坡唇露底',seals);
  check(stats.ledges>32&&stats.flanks>18&&stats.near>2.49&&!stats.bad&&!stats.unburied,'热泉水线的钙质边端没入泥床',stats);
  check(stats.caps>12&&stats.tall>1&&!stats.open,'沉积柱的旧泉口没有闭合',stats);
}
try{
  recordMinerals();
  const {m}=P.DEPTH_CACHE.assemble(P,6),L=D.level(6);
  test.total=m.m.length/3;test.stone=L.sinter;
  check(test.total<310000&&L.sinter.hi<.688&&L.sinter.margin>2.514,'岩壳体量、净距或面数',test.total,L.sinter);
  lip(m,L);deliver(L,m);cooling(L);minerals(m,L);
  console.log(JSON.stringify({faces:test.total,views:test.well.views,peak:test.pools.peak,failed:test.failed,first:test.issues[0]}));
  assert.equal(test.failed,0);
}finally{
  test.timeMs=performance.now()-began;
  if(folder){fs.mkdirSync(folder,{recursive:true});fs.writeFileSync(path.join(folder,'ashbank.json'),JSON.stringify(test,null,1));}
}
