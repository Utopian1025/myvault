// node scripts/test-harbour-buildings.cjs [输出目录] [--winter]
// 直接用港城的三角面和玩家步行网格。店员换班前，从门口和柜台分别走进后场再回来。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {P,load,context}=require('./isolated-castle.cjs')();
require('./load-landscapes.cjs')(context);
load('js/metroTerrain',s=>s.replace('  PP.COVE={','  PP.COVE={bellBank,railDistance,'));
for(const n of ['coffee3d','fishdex','aqua3d','angling'])load('js/'+n);
load('js/metro3d',src=>src.replace('  PP.METRO3D={','  PP.harbourPlate=orderTray;PP.harbourObjects=counterObjects;PP.METRO3D={'));
load('art/walkableRooms');load('js/homeGrid');
load('js/island',s=>s.replace('  function voxels() {','  function voxels() { if(vox)return vox;')
  .replace('  PP.isle = {',`  PP.harbourQA={start(m){
    S().dest='metro';const b=voxStart(m,'metro');fillVox(b,null);vox=b.V;navC=navB=null;
    fp={q:{lv:1},keys:new Set(),p:{}};return nav();
  },walk(u,v,z,h,fn){
    const was=fp,body=bodyNow;
    fp={q:{u,v,z,lv:1},keys:new Set(),p:{}};bodyNow=h;
    try{fn(fp.q,fpMove,()=>fp.air);}finally{fp=was;bodyNow=body;}
  },navFree,navPath,navLos,navH,surf,blocked,bodyHits,BODYH,BODY,CROUCH,STEP,wideTop,headroom,landingStreets,GN,gi}; PP.isle = {`));
const out=process.argv.slice(2).find(a=>!a.startsWith('--')),snow=process.argv.includes('--winter');
const season=snow?'winter':'summer',T=P.harbourQA,C=P.COVE,U=P.METRO3D,M=P.g3.MAT;
const mesh=P.DEST.build('metro',{season,snow,furn:[],finishes:{},deco:[]});
const navigation=T.start(mesh);
const issues=[],report={season,faces:mesh.p.length/9,issues,radius:T.BODY,height:T.BODYH,shops:[],homes:[]};
const round=v=>Number(v.toFixed(4)),dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function check(ok,id,title,data){if(!ok)issues.push({id,title,data});}
// 与地图、任务指引共用正式寻路。站在木栏旁也须能自由离开，短距离不绕屋。
function traceStreets(){
  const ix=([x,y])=>T.gi(x)+T.GN*T.gi(y),entries=[];
  const bell=P.QUARTER.arch.stand,gate=[24,43.5],side=[[8,.51],[8,-3],[8,-5],[8.87,-7.535],[10,-7.56],[8.38,-3]];
  const mask=T.landingStreets(navigation,1,ix(gate),ix(bell));
  check(mask?.soft&&mask.mark[ix([9,-3])]&&!mask.mark[ix([8,-3])],'civic','木栏与实际路面未分开');
  check(!T.landingStreets(navigation,1,ix([8,-3]),ix([8.38,-3])),'civic','短距离接近木栏也绕远');
  for(const [start,target] of [[gate,bell],[bell,gate],...side.flatMap(q=>[[q,bell],[bell,q],[q,gate],[gate,q]])]){
    const t=performance.now(),points=T.navPath(1,start,target)||[];
    let length=0,clear=Infinity,previous=start;
    for(const p of points){
      const span=dist(previous,p),n=Math.max(1,Math.ceil(span*25));
      length+=span;
      for(let j=0;j<=n;j++)clear=Math.min(clear,C.railDistance(previous[0]+(p[0]-previous[0])*j/n,previous[1]+(p[1]-previous[1])*j/n));
      previous=p;
    }
    const result={start,target,time:round(performance.now()-t),length:round(length),clear:round(clear),gap:round(dist(previous,target))};
    if(entries.length<2)check(clear>.96&&length<69,'civic','长途路线斜切护栏或过远绕行',result);
    check(points.length&&result.gap<.094,'civic','来回或起终点在边缘的路线未能抵达',result);
    entries.push(result);
  }
  check(mask===T.landingStreets(navigation,1,ix(bell),ix(gate)),'civic','同一次进镇未复用木栏间距');
  // 旧站位可能落在新加的摆臂余量之内。从栏杆边沿街走回去，不能被自己的余量锁住。
  // 靠墙跳上栏顶、进入栏下的低层也只应受当地实体约束。
  report.leaveRail=[];
  for(const height of [T.BODYH,T.CROUCH]){
    const z=C.walkZ(8.6,-3),side={u:8.6,v:-3};
    check(C.railCrowd(side.u,side.v,z,height)&&!C.railCrowd(9.2,-3,23.76,height)&&
      !C.railCrowd(9.2,-3,11.3,height),'civic','摆臂防护应沿真实木栏有效高度生效',{z,height});
    let reject=0,exit=0;
    if(T.blocked(side.u+.014,side.v,z,height,side))reject++;
    for(let j=1;j<=30;j++){
      const u=8.6-j*.02,h=C.walkZ(u,side.v);
      if(T.blocked(u,side.v,h,height,side))break;
      side.u=u;exit++;
    }
    const result={height,reject,exit};
    check(reject===1&&exit===30,'civic','旧站位向内推进或沿原路离开时拦截不当',result);
    report.leaveRail.push(result);
  }
  return entries;
}
report.streetRoutes=traceStreets();
// 用实测侧移时向前 0.45 格的试跳点，复现旧体素膨胀。再查街区四向的可踏宽台是否保留。
function checkPerch(){
  const u=8.945,v=-3,h=T.surf(u,v,23.2).z;
  const result={perch:[u,v,h],old:false,blocked:false,hops:0,changes:[],examples:[]};
  const cap=C.railCap;
  const old=(x,y,z,dx,dy)=>{
    C.railCap=null;
    try{return T.wideTop(x,y,z,dx,dy);}finally{C.railCap=cap;}
  };
  result.old=old(u,v,h,1,0);
  result.blocked=!T.wideTop(u,v,h,1,0);
  // 调整路肩之后，原试跳点可能已经退回到路面。继续沿五根现有柱顶从街边各方向实测。
  check(h<=21||result.blocked,'civic','侧移时仍能把窄柱顶当成跳台',result);
  result.posts=C.bellBank().posts.map(([,p])=>{
    let candidates=0,guarded=0;
    for(let i=0;i<16;i++)for(let j=1;j<=10;j++){
      const dx=Math.cos(i*Math.PI/8),dy=Math.sin(i*Math.PI/8);
      const x=p[0]+dx*j*.039,y=p[1]+dy*j*.039,z=T.surf(x,y,p[2]+3.2).z;
      if(z<=p[2]+1.91||!old(x,y,z,-dx,-dy))continue;
      candidates++;
      if(!T.wideTop(x,y,z,-dx,-dy))guarded++;
    }
    return {candidates,guarded};
  });
  check(result.posts.every(r=>r.candidates===r.guarded)&&result.posts.some(r=>r.candidates>0),
    'civic','新柱顶未按实物排除或没有模拟原错误判定',result.posts);
  for(let y=-18;y<61;y+=.5)for(let x=-15;x<66;x+=.5){
    if(!T.navFree(1,x,y))continue;
    const z=T.navH(1,x,y);
    for(const [dx,dy] of [[1,0],[-1,0],[0,-1],[0,1]]){
      const a=x+.45*dx,b=y+.45*dy,k=T.surf(a,b,z+3.2).z;
      if(!Number.isFinite(k)||k<=z+T.STEP||T.blocked(a,b,k)||T.headroom(a,b,k)<=T.BODYH+.3||
         !old(a,b,k,dx,dy))continue;
      const attempt={x,y,z,a:round(a),b:round(b),k};
      if(!T.wideTop(a,b,k,dx,dy)){result.changes.push(attempt);continue;}
      result.hops++;
      if(result.examples.length<3)result.examples.push(attempt);
    }
  }
  check(result.hops>0&&result.changes.every(q=>C.railDistance(q.a,q.b)<.5&&q.k>21&&q.k<24),
    'civic','正常宽台也被排除自动跳',result);
  return result;
}
report.wide=checkPerch();
// 四段的倾角各异。沿每一段来回压着横木走、退离，再沿末端独立下坡。
function checkSliding(){
  const report=[],posts=C.bellBank().posts;
  for(const high of [T.BODYH,T.CROUCH])for(let i=1;i<posts.length;i++){
    const a=posts[i-1][1],b=posts[i][1],L=dist(a,b),x=(b[0]-a[0])/L,y=(b[1]-a[1])/L;
    for(const dir of [1,-1]){
      const toEnd=dir===1&&i===posts.length-1||dir===-1&&i===1;
      const frac=dir===1?.22:.78,steps=Math.ceil(L*(toEnd?.935:.547)/.041);
      const u=a[0]+x*L*frac+y*.918,v=a[1]+y*L*frac-x*.918,z=T.surf(u,v,C.walkZ(u,v)+T.STEP).z;
      const row={i,dir,high,steps,toEnd,start:[u,v,z],pure:0,hits:0,maxDelta:0,air:0,advance:0};
      T.walk(u,v,z,high,(q,move,inAir)=>{
        for(let j=0;j<20;j++)move(-y*.022,x*.022);
        row.pure=dist([q.u,q.v],[u,v]);
        const checkStep=(du,dv)=>{
          const a=q.u,b=q.v;
          move(du,dv);
          if(inAir())row.air++;
          if(T.blocked(q.u,q.v,q.z,high)||T.bodyHits(q.u,q.v,q.z+.09,high-.09))row.hits++;
          row.maxDelta=Math.max(row.maxDelta,Math.hypot(q.u-a,q.v-b)-Math.hypot(du,dv));
        };
        for(let j=0;j<steps;j++)checkStep(x*dir*.041-y*.019,y*dir*.041+x*.019);
        row.advance=((q.u-u)*x+(q.v-v)*y)*dir;
        row.turn=[q.u,q.v,q.z];
        for(let j=0;j<21;j++)checkStep(y*.041,-x*.041);
        row.away=(q.u-row.turn[0])*y-(q.v-row.turn[1])*x;
      });
      check(row.pure<.005&&row.advance>=.93*.041*steps&&row.away>.74&&!row.hits&&!row.air&&row.maxDelta<1e-6,
        'civic','斜栏转角受阻、纯正推漂移或滑步加速',row);
      report.push(row);
    }
  }
  return report;
}
report.sliding=checkSliding();
// 路牙在公所背后折向海边，下面有比路面低七层的屋基。把碰撞网格中能容纳人的每个
// 低点沿实际可跨的一步扩散到扫描框外，防止留出一个看得见底、跳进后却出不来的缝。
function laneShoulder(height,step=.0461){
  const row={height,road:0,rail:0,margin:10,dz:0,low:0,traps:[]};
  const can=(x,y,z)=>Number.isFinite(z)&&!T.blocked(x,y,z,height)&&!T.bodyHits(x,y,z+.09,height-.09);
  for(let i=0;i<=100;i++){
    const x=8,y=-.03-.052*i,p=C.walkZ(x,y),g=T.surf(x,y,p+T.STEP+.001).z;
    if(can(x,y,g))row.road++;
    row.dz=Math.max(row.dz,Math.abs(g-p));
    for(let j=1;j<=48;j++){
      const u=x+.025*j;
      if(T.blocked(u,y,g,height)){
        row.rail++;row.margin=Math.min(row.margin,u-x);break;
      }
    }
  }
  const w=Math.round(5.35/step),n=Math.round(9.45/step),grid=new Map();
  for(let j=0;j<=n;j++)for(let i=0;i<=w;i++){
    const x=8.301+i*step,y=-7.811+j*step,h=C.walkZ(x,y),z=T.surf(x,y,h+T.STEP+.001).z;
    if(z<17.5&&can(x,y,z)){grid.set(j*(w+1)+i,{i,j,x,y,z});row.low++;}
  }
  for(const [key,p]of grid){
    const group=[p];grid.delete(key);let open=false;
    for(let k=0;k<group.length;k++){
      const a=group[k],idx=a.j*(w+1)+a.i;
      if(!a.i||!a.j||a.i===w||a.j===n)open=true;
      for(const d of [-1,1,-w-1,w+1]){
        const b=grid.get(idx+d);
        if(!b||Math.abs(b.i-a.i)>1||Math.abs(b.z-a.z)>T.STEP+.001)continue;
        if(a.z!==b.z&&(T.blocked(b.x,b.y,a.z,height)||T.blocked(a.x,a.y,b.z,height)))continue;
        group.push(b);grid.delete(idx+d);
      }
    }
    if(!open)row.traps.push({size:group.length,center:group[(group.length/2)|0]});
  }
  return row;
}
report.shoulder=[T.BODYH,T.CROUCH].map(h=>laneShoulder(h));
for(const row of report.shoulder){
  check(row.road===101&&row.rail===101&&row.margin>.206&&row.dz<T.STEP+.061,'civic','听风廊的石坎挤入来路或留口',row);
  check(row.low>0&&!row.traps.length,'civic','议事所外墙和石坎之间的低处有封闭盆地',row.traps.slice(0,6));
}
console.log('听风廊外坡',report.shoulder.map(q=>[q.height,q.road,q.rail,q.low,q.traps.length]));
// 从两户背面的岩唇往回扫。只接受脚以上、蹲姿头顶以下的真障碍，崖边本身不算木栏。
report.terraceGuard={samples:0,gaps:[],closest:Infinity};
for(let j=0;j<=180;j++){
  const a=(-141.19+22.63*j/180)*Math.PI/180,c=Math.cos(a),s=Math.sin(a),r=C.radius(a);
  let caught=false;
  for(let t=.79;t>=.13;t-=.039){
    const u=24+c*(r-t),v=24+s*(r-t),h=C.floor(u,v);
    if(T.bodyHits(u,v,h+1.232,T.CROUCH-1.28)){
      caught=true;report.terraceGuard.closest=Math.min(report.terraceGuard.closest,t);break;
    }
  }
  report.terraceGuard.samples++;
  if(!caught)report.terraceGuard.gaps.push(round(a));
}
check(!report.terraceGuard.gaps.length,'terrace','晾晒崖台木栏在蹲行高度有缺口',report.terraceGuard);
// 三角面化为地块局部坐标。投射轴可以是向上或朝后，穿窗须有玻璃，同时不得有挡住玻璃的实墙。
function localFaces(s,mesh){
  const p=mesh.p,faces=[],r=Math.hypot(s.w,s.d)+.4;
  for(let j=0;j<p.length;j+=9){
    if(Math.abs(p[j]-s.cx)>r||Math.abs(p[j+1]-s.cy)>r||p[j+2]<s.z-1||p[j+2]>s.z+38)continue;
    const pt=i=>[...s.local(p[j+i],p[j+i+1]),p[j+i+2]-s.z];
    faces.push({a:pt(0),b:pt(3),c:pt(6),mat:mesh.m[j/3]%32,pk:mesh.m[j/3]>>5});
  }
  return faces;
}
function roomMesh(s){
  const faces=localFaces(s,mesh);
  function scan(x,y,axis=2,filter=()=>true,source=faces){
    const u=axis===0?1:0,v=axis===2?1:2,hit=[];
    for(const t of source){
      const {a,b,c}=t,dx=b[u]-a[u],dy=b[v]-a[v],ex=c[u]-a[u],ey=c[v]-a[v],d=dx*ey-dy*ex;
      if(Math.abs(d)<1e-9)continue;
      const l=((x-a[u])*ey-(y-a[v])*ex)/d,k=(dx*(y-a[v])-dy*(x-a[u]))/d;
      if(l<-.00001||k<-.00001||l+k>1.00001)continue;
      const h=a[axis]+l*(b[axis]-a[axis])+k*(c[axis]-a[axis]);
      if(filter(h,t))hit.push({h,mat:t.mat,pk:t.pk});
    }
    return hit.sort((a,b)=>a.h-b.h);
  }
  const bulb=s.room.bulb;
  const glow=faces.filter(t=>t.mat===M.glow).flatMap(t=>[t.a,t.b,t.c]);
  const lamp=glow.filter(([x,y,z])=>dist(s.pt(x,y,z),bulb)<.35&&Math.abs(s.z+z-bulb[2])<.59);
  // 固定高度剖面，不改玩家。检查从案前到拿货点沿线有无别处的桌、椅、罩板或立柱挡住。
  // 这里只测静态网，实际宠物的眼点、手持物以及 GPU 拾取由实机脚本复核。
  function sight(target,eye){
    const a=[...s.local(...s.stand),eye],b=[...s.local(...target),target[2]-s.z];
    const d=b.map((v,i)=>v-a[i]);
    let t=1.001,pk=null;
    for(const f of faces){
      if(f.mat===M.glass)continue;
      const q=f.a,l=f.b,r=f.c;
      const x=l[0]-q[0],y=l[1]-q[1],z=l[2]-q[2];
      const X=r[0]-q[0],Y=r[1]-q[1],Z=r[2]-q[2];
      const rx=d[1]*Z-d[2]*Y,ry=d[2]*X-d[0]*Z,rz=d[0]*Y-d[1]*X;
      const det=x*rx+y*ry+z*rz;if(Math.abs(det)<1e-10)continue;
      const h=a[0]-q[0],k=a[1]-q[1],w=a[2]-q[2];
      const u=(h*rx+k*ry+w*rz)/det;if(u<0||u>1)continue;
      const vx=k*z-w*y,vy=w*x-h*z,vz=h*y-k*x;
      const v=(d[0]*vx+d[1]*vy+d[2]*vz)/det;if(v<0||u+v>1)continue;
      const hit=(X*vx+Y*vy+Z*vz)/det;
      if(hit<0||hit>=t)continue;
      t=hit;pk=f.pk;
    }
    const result={eye,pk,t:pk==null?1:round(t)};
    check(s.home&&pk==null||pk===s.pk,s.id,'案前瞄准线被其他物件挡住',result);
    return result;
  }
  const focus=U.shopFocus(s);
  const eyes=[.344,.46,1.246,1.931,2.556,3.334,4.521,4.75,5.389,6.05,7.2].map(z=>sight(focus,z));
  // 入门拱券、外挑布篷与招牌共同构成净空。逐点扣除正下方可站的地面，留出主角头发、耳尖与走步余量。
  const portal={clear:Infinity,samples:0,steps:0,blocked:0};
  const overhead=faces.filter(t=>Math.min(t.a[2],t.b[2],t.c[2])<18.69&&Math.max(t.a[2],t.b[2],t.c[2])>2.211);
  for(const axis of [-.184,0,.184])for(let i=-8;i<=11;i++){
    const y=s.d+.126*i,p=s.uv(axis,y),z=T.surf(...p,s.z+1.196).z,floor=z-s.z;
    portal.steps++;
    if(T.bodyHits(...p,z+.084,T.BODYH-.084))portal.blocked++;
    // 按脚点到耳尖的偏移范围复查。把耳尖的 x 当成脚点会取到门柱体素的截面。
    for(const dx of [-.537,-.342,0,.342,.537]){
      const x=axis+dx,hit=scan(x,y,2,h=>h>floor+1.93,overhead)[0];
      if(!hit)continue;
      const clear=hit.h-floor;
      if(clear<portal.clear)Object.assign(portal,{clear:round(clear),axis,x,y:round(y),floor:round(floor),h:round(hit.h),pk:hit.pk});
      portal.samples++;
    }
  }
  check(!portal.blocked&&portal.samples>=45&&portal.clear>8.291,s.id,'门口净空不足',portal);
  (report.entries||={})[s.id]=portal;
  // 从真实柜前、案前抽查镜头回缩。中途检验门洞内外的连续性，并保证在街上和屋顶上不误触。
  const boom=[];
  for(const eye of [2.31,7.2]){
    const origin=[...s.stand,s.z+eye];
    const allow=k=>U.insideBoom(origin,s.stand[0]+s.dx*k,s.stand[1]+s.dy*k);
    let range=0;
    while(range<5.3&&allow(range+.018))range+=.018;
    const data={eye,range:round(range)};
    boom.push(data);
    check(range>2.28&&range<3.029&&!allow(5.25),s.id,'肩镜被迫回眼前或穿出门廊',data);
    check(U.insideBoom([...s.outside,s.z+eye],...s.uv(0,s.d+6)),s.id,'街上误触室内回缩',data);
    check(U.insideBoom([...s.stand,s.z+18],...s.uv(0,s.d+6)),s.id,'楼顶误触室内回缩',data);
    let previous=9;
    for(let j=0;j<=36;j++){
      const end=[...s.uv(0,s.d-.041*j),s.z+eye];
      let k=0;
      while(k<7.32&&U.insideBoom(end,end[0]+s.dx*(k+.06),end[1]+s.dy*(k+.06)))k+=.06;
      check(k>2.253&&k<=previous+.061&&(j===0||previous-k<.369),s.id,'过门镜头突跳',{j,previous,k});
      previous=k;
    }
  }
  return {scan,eyes,boom,lamp:lamp.length};
}
function paths(s,row,start,target,interior){
  const points=T.navPath(1,start,target)||[],end=points.at(-1),id=s.id;
  const result={path:points.map(p=>s.local(...p).map(round)),checks:0,d:end?round(dist(end,target)):null,blocked:0};
  check(end&&dist(end,target)<.018,id,'路线没有到达原站位',result);
  let prev=start;
  for(const p of points){
    const n=Math.ceil(dist(prev,p)/.04);
    check(T.navLos(1,prev,p),id,'走线擦墙',result);
    for(let j=0;j<=n;j++){
      const t=n?j/n:1,u=prev[0]+(p[0]-prev[0])*t,v=prev[1]+(p[1]-prev[1])*t;
      const g=T.surf(u,v,C.walkZ(u,v)+1.001).z;
      if(!Number.isFinite(g)||Math.abs(g-s.z)>.54||T.blocked(u,v,g,T.BODYH)||T.bodyHits(u,v,g+.11,T.BODYH-.11)||
          interior&&(s.home?P.QUARTER.within(u,v)!==s:U.room(u,v)!==s.room)){
        if(!result.blocked++)result.first=s.local(u,v).map(round);
      }
      result.checks++;
    }
    prev=p;
  }
  check(result.blocked===0,id,'逐步检测穿过家具、屋顶或绕到室外',result);row.paths.push(result);
}
for(const [i,s] of U.sites.entries()){
  const {id,uv}=s,owner=uv(0,i===2?-1.999:i===4?-2.052:-2.158),side=i===5?-1:1;
  const work=uv([2.947,3.068,3.036,2.873,2.731,-3.601][i],-1.871);
  const row={id,paths:[]};report.shops.push(row);
  for(const p of [s.stand,s.door,owner,work]){
    check(T.navFree(1,...p)&&Math.abs(T.navH(1,...p)-s.z)<.53,id,'脚下不是可走地面',s.local(...p));
  }
  for(const [a,b] of [[s.outside,s.stand],[s.stand,owner],[owner,s.stand],[s.stand,work],[work,owner],[owner,s.outside]]){
    paths(s,row,a,b,a!==s.outside&&b!==s.outside);
  }
  // 逐截面量店员通道，单独扣除确实被身体碰到的格子。量得的是人体中心可以横移的范围。
  row.minSpan=Infinity;
  for(let j=0;j<=12;j++){
    const y=-1.17+j*.089;
    let current=0,max=0;
    for(let x=1.41;x<s.w-.151;x+=.025){
      const p=uv(side*x,y),z=T.surf(...p,s.z+1.001).z;
      const pass=Math.abs(z-s.z)<.42&&!T.blocked(...p,z,T.BODYH)&&!T.bodyHits(...p,z+.11,T.BODYH-.11);
      current=pass?current+.025:0;max=Math.max(max,current);
    }
    row.minSpan=Math.min(row.minSpan,round(max));
  }
  check(row.minSpan>=.41,id,'扣除身体后仍需要转身空间',row.minSpan);
  const {scan,lamp,eyes,boom}=roomMesh(s);row.eyes=eyes;row.boom=boom;
  row.lamp=lamp;check(lamp>=6,id,'屋内光源与灯腹不一致',lamp);
  row.delivery=[];
  // 同一组探针在交货时查两翼与实际升降板，收起后再查通透性。不能靠不可见的拾取面垫平。
  const raised=new P.g3.Mesh();
  P.harbourPlate(raised,s,4.3,0);
  const shelf=localFaces(s,raised);
  for(const x of [-.238,0,.238])for(const y of [-1.086,-.684,-.271]){
    const rest=scan(x,y,2,(h,t)=>h>4.276&&h<4.305&&t.pk===s.pk);
    const lift=scan(x,y,2,(h,t)=>h>4.276&&h<4.305&&t.pk===s.pk,shelf);
    const channel=x<.156&&y>-.846;
    const top=channel?lift:rest;
    check(top.length>0&&!(channel?rest:lift).length,id,'交货面下无支撑或升降板穿案',[x,y,rest,lift]);
    row.delivery.push({x,y,channel,z:top.at(-1)?.h});
  }
  for(const x of [-.426,-.183,.052])for(const y of [-.718,-.319,-.113]){
    const slot=scan(x,y,2,(h,t)=>h>.163&&h<4.325&&t.pk===s.pk);
    check(!slot.length,id,'交货槽内残留旧台面或悬空木条',{x,y,slot});
  }
  row.rear=[];
  for(const [u,z] of [[],[[0,10.05]],[[-2.762,5.83],[2.81,6.42]],[[-1.937,6.284]],[],[[-2.114,10.663],[2.114,10.663]]][i]){
    let clear=0;
    for(let j=-10;j<=10;j++){
      const rays=scan(u+j*.059,z,1,h=>h>=-s.d-.119&&h<=-s.d+.287);
      if(rays.length&&rays.every(t=>t.mat===M.glass))clear++;
    }
    row.rear.push(clear);check(clear>=9,id,'后窗堵住或玻璃脱离窗洞',[u,z,clear]);
  }
  if(i===1||i===3||i===4||i===5){
    const [x,y]=[null,[-2.216,-2.112],null,[2.717,-.182],[-2.608,-1.136],[3.324,-2.341]][i];
    // 引航塔的轴线下还有一根横梁和一根木斜撑，应保留并区分于石塔。验整片天花板和其下所有实物。
    const base=[0,11.883,0,11.878,11.933,14.858][i];
    let clear=0;
    for(const u of [-.381,0,.38])for(const v of [-.429,0,.421]){
      const rays=scan(x+u,y+v,2,h=>h>10.42&&h<=base+.016);
      const slab=rays.some(t=>Math.abs(t.h-base)<.013);
      const bad=rays.filter(t=>t.h<base-.025&&t.mat!==M.plank);
      if(!slab||bad.length)check(false,id,'塔底穿进屋内或仰望缺顶',{u,v,base,rays});else clear++;
    }
    row.soffit=clear;
  }
  if(i===1){
    row.hearth=[];
    for(const sign of [-1,1]){
      const x=sign*2.344,y=-s.d+.591;
      // 平视能隔着窑窗看到火床。火门挡条在余烬前，木堆和铲柄都有实际支撑。
      const clear=scan(x,6.204,1,(h,t)=>h>y+.261&&h<y+.691);
      const rack=scan(x-.292,5.781,1,(h,t)=>h>=y+.297&&h<y+.376&&t.mat===M.metal);
      const timber=[];
      for(let j=-1;j<=1;j++){
        const h=scan(x+.326*j,y+.272,2,(h,t)=>h>1.267&&h<1.642);
        const slab=h.find(t=>t.mat===M.stone),wood=h.find(t=>t.mat===M.bark);
        const gap=slab&&wood?round(wood.h-slab.h):null;
        timber.push(gap);
        check(gap!==null&&gap<.019&&gap>-.027,id,'窑下木料没有安放在石板上',{j,h});
      }
      row.hearth.push({sign,timber,rack:rack.length});
      check(!clear.length&&rack.length,id,'火床被蒙住或者缺少挡条',{sign,clear,rack});
    }
    const h=scan(3.538,5.313,1,(h,t)=>h>-s.d+.422&&h<-s.d+.721);
    check(h.some(t=>t.mat===M.plank)&&h.some(t=>t.mat===M.metal),id,'长柄铲缺握柄或挂扣',h);
  }
  // 航图墨线和议事厅沙盘只在靠近时随柜台发往渲染器。用实际站位提交近景。
  // 静态结构仍单独测，不能把 counterHits 碰撞副本当作已送绘的面。
  let near;
  if(i===4||i===5){
    const art=new P.g3.Mesh(),[u,v]=s.stand;
    P.harbourObjects(art,{player:{u,v,z:s.z}});
    near=localFaces(s,art);
    row.faces={fixed:localFaces(s,mesh).length,near:near.length};
    check(near.length>0,id,'柜前未绘制近景',row.faces);
  }
  if(i===4){
    // 每个点位从纸上透出来，背后有纸，前面没有木框或遮挡风标。
    const origin=2.393,y=-s.d+.483;
    const dot=([u,v],h)=>{
      const x=origin+.89*(u-24)/42,z=6.73-2.17*(v-20)/42;
      const front=(q,t)=>t.mat===M.flat&&q>=y+.04&&q<y+.147;
      const sheet=scan(x,z,1,front),ink=scan(x,z,1,front,near);
      const paper=sheet.some(t=>Math.abs(t.h-y-.046)<.001);
      return paper&&ink.length&&Math.abs(Math.max(sheet.at(-1).h,ink.at(-1).h)-y-h)<.002;
    };
    row.chart={houses:0,bridges:0};
    for(const b of C.homes){
      const valid=dot([b.cx,b.cy],.082);
      if(valid)row.chart.houses++;
      check(valid,id,'航图地标被盖住或钉出纸框',b.id);
    }
    for(const b of C.bridges)for(const t of [.02,.333,.5,.666,.98]){
      const pos=b.a.map((u,j)=>u+(b.b[j]-u)*t);
      const valid=dot(pos,.073);
      if(valid)row.chart.bridges++;
      check(valid,id,'航图桥梁不在纸面',pos);
    }
  }
  if(i===5){
    row.miniatures=0;
    for(const home of C.homes){
      const x=(s.w+1.12)*.5+(home.cx-23)*.031,y=s.d-1.548+(home.cy-19)*.031;
      const rays=scan(x,y,2,(h,t)=>t.pk===s.pk&&h>=3.58&&h<=5.48,near);
      const solid=rays.some(t=>t.h<3.88),roof=rays.some(t=>t.h>4.081);
      check(solid&&roof,id,'沙盘越过木边或缺少屋顶',[home.id,x,y,rays]);
      if(solid&&roof)row.miniatures++;
    }
    check(row.miniatures===16,id,'议事厅沙盘户数',row.miniatures);
  }
}
for(const s of P.QUARTER.homes){
  const {id,w,d,flip,room,desk}=s,row={id,paths:[]};
  report.homes.push(row);
  if(id==='courtyard'||id==='potter'){
    // 院后不能只在航拍里有石台。按真实步行图从门前走到晾架，再按反向重新规划。
    const target=s.uv(0,-d-1.64),legs=[];
    for(const [from,to] of [[s.outside,target],[target,s.outside]]){
      const pts=T.navPath(1,from,to)||[],end=pts.at(-1),q={n:0,blocked:0,edge:1e4,points:pts};
      q.gap=end?round(dist(end,to)):null;
      let p=from;
      for(const b of pts){
        const n=Math.max(1,Math.ceil(dist(p,b)/.045));
        for(let j=1;j<=n;j++){
          const u=p[0]+(b[0]-p[0])*j/n,v=p[1]+(b[1]-p[1])*j/n,z=T.surf(u,v,C.walkZ(u,v)+1.001).z;
          q.n++;
          q.edge=Math.min(q.edge,C.radius(Math.atan2(v-24,u-24))-Math.hypot(u-24,v-24));
          if(!Number.isFinite(z)||z<.25||T.blocked(u,v,z,T.BODYH)||T.bodyHits(u,v,z+.11,T.BODYH-.11)){
            if(!q.blocked++)q.first=[u,v,z].map(round);
          }
        }
        p=b;
      }
      check(q.n&&q.gap<.018&&!q.blocked&&q.edge>T.BODY,id,'晾架前缺路或贴崖',q);
      legs.push(q);
    }
    row.rearWalk=legs;
  }
  const {scan,lamp,eyes,boom}=roomMesh(s);row.eyes=eyes;row.boom=boom;
  for(const [a,b] of [[s.outside,s.stand],[s.stand,s.outside]])paths(s,row,a,b,false);
  if(s.work){
    const work=s.interior(1.99,.061,0).slice(0,2);
    for(const [a,b] of [[work,s.stand],[s.stand,work]])paths(s,row,a,b,true);
  }
  row.lamp=lamp;check(lamp>=6,id,'屋内光源与灯腹不一致',room.bulb);
  row.glass=[];
  const glass=(x,y,z,step)=>{
    let clear=0;
    for(let j=-9;j<=9;j++){
      const rays=scan(x+j*step,z,1,h=>Math.abs(h-y)<.113);
      if(rays.length&&rays.every(t=>t.mat===M.glass))clear++;
    }
    row.glass.push(clear);
    check(clear>=10,id,'窗框内部玻璃被实墙封住或缺失',[x,y,z,clear]);
  };
  for(const a of [-1,1])glass((w+1.181)*.505*a,d,5.274,.046);
  if(s.rear)glass(-flip*(w-2.122),-d,9.119,.07);
  if(s.work)glass(.032,d,id==='stone'?12.21:id==='glazier'?12.097:11.969,.079);
  // 取站立者可走宽度内的九处切片，检验门楣的连续实体和头顶余量。灯、帆布和托架之间不能交叉。
  row.lintel=[];
  for(let j=-4;j<=4;j++){
    const x=j*.211,ray=scan(x,d+.021,2,h=>h>=1.664&&h<=10.049);
    const h=ray[0]?.h;
    row.lintel.push(h?round(h):null);check(h>8.31&&h<9.541,id,'入户门楣悬空或擦头',{x,h});
  }
  if(s.entryLamp){
    const [x,y,z]=s.entryLamp;row.shade=[];
    for(let k=0;k<9;k++){
      const r=k?.196:0,a=k*Math.PI/4;
      const p=x+r*Math.cos(a),v=d+y+r*Math.sin(a);
      const blocked=scan(p,v,2,h=>h>z-.598&&h<z+.636);
      check(!blocked.length,id,'门灯被木撑或雨篷穿过',{p,v,blocked});row.shade.push(blocked.length);
    }
  }
  if(id==='potter')for(let k=-1;k<=1;k++){
    const x=1.136+.522*k,rest=scan(x,d+.476,2,(h,t)=>Math.abs(h-10.553)<.003&&t.mat===M.plank);
    check(rest.length>0,id,'晾胚台下没有实体桌板',{x});
  }
  // 取门口能看到屋顶的一段人行路，和实拍脚本沿用同样的实际朝向。
  outer:for(const away of [6.116,5.617,4.525,3.537,2.609])for(const offset of [0,1.755,-1.755,2.736,-2.736]){
    let clear=true;
    for(let j=0;j<=16;j++){
      const t=j/16,xy=s.uv(offset*t,s.d+1.229+t*(away-1.229));
      if(!T.navFree(1,...xy)||P.QUARTER.within(...xy,.498)){clear=false;break;}
    }
    if(clear){row.street=[offset,away];break outer;}
  }
  check(row.street,id,'沿街无一段能看到完整入口的直路',s.outside);
  const [x,y]=s.local(...desk.target),top=scan(x,y,2,(h,t)=>t.pk===s.pk&&h>2.747&&h<=3.01);
  row.desk=top.at(-1)?.h;
  check(top.length>0,id,'实物工件或账簿下没有可拾取台面',[x,y]);
  const crown=scan((w-1.142)*flip,-d+.339,2,(h,t)=>t.mat===M.rock&&h>s.top+1.339);
  row.chimney=crown.at(-1)?.h;
  check(crown.length>0,id,'烟道偏离炉心或埋入屋顶',row.chimney);
  const throat=scan((w-1.142)*flip,-d+.34,2,(h,t)=>t.mat===M.stone&&h>3.992&&Math.abs(h-s.stove.lip)<.016);
  check(throat.length>0,id,'烟道下没有炉体',throat);
  const hearth=scan((w-1.142)*flip,-d+.61,2,(h,t)=>t.mat===M.stone&&h>3.587&&h<3.654);
  check(hearth.length>0,id,'火床下面缺少支撑',hearth);
}
check(report.homes.length===10,'quarter','十户门牌数',report.homes.length);
if(out){
  fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,season+'-buildings.json'),JSON.stringify(report,null,2));
}
console.table(report.shops.map(({id,paths,minSpan,lamp,soffit,rear})=>({id,minSpan,paths:paths.length,checks:paths.reduce((a,b)=>a+b.checks,0),lamp,soffit,rear})));
console.table(report.homes.map(({id,paths,lamp,glass,desk,chimney})=>({id,paths:paths.length,checks:paths.reduce((a,b)=>a+b.checks,0),lamp,glass,desk,chimney})));
if(issues.length)console.error(issues.slice(0,24));
assert.equal(issues.length,0,season+' 山港店堂未通过');
