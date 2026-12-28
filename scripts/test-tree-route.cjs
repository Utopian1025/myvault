// B9-92 至 B9-96. node scripts/test-tree-route.cjs 证据目录 [summer|winter] [--dense]
// 真城堡、实心网格、正式地图与逐步碰撞。CPU 不启动浏览器，不读写存档。
// 不借用地图楼梯线作通行证。逐条执行规划结果，检查岔路、反向、端点和井内的实面视线。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {cos,sin,abs,hypot,max,min,PI,atan2}=Math;
const fixture=require('./isolated-castle.cjs');
const {P,econ,load}=fixture();
load('js/coffee3d');
load('js/homePets');load('js/homeGrid');
const F=P.FORT,R=P.RAVINE,Z=F.Z,stairs=F.RAMPS.filter(s=>s.spiral);
const dir=process.argv[2],season=process.argv[3]||'summer',dense=process.argv.includes('--dense');
assert(dir&&['summer','autumn','spring','winter'].includes(season),'需要证据目录与季节');
assert(Z.length>=4&&Z[0]<0&&stairs.some(s=>s.a===0&&s.b===1),'缺少从根窟上行的梯段');
const options={season,snow:season==='winter',deco:[],furn:econ.layout,livePots:true,eco:{tree:1}};
const model=F.build(options);
for(const key of ['p','n','c','m','w']){
  const i=model[key].findIndex(v=>!Number.isFinite(v));
  assert.equal(i,-1,'正式几何包含非法数值 '+key+'['+i+']');
}
const [cx,cy]=F.CEN;
const output={season,dense,triangles:model.p.length/9,levels:Z,stairs,routes:[],companions:[],stride:[],restore:[],sight:[],failures:[]};
function check(ok,issue,data){if(!ok)output.failures.push({issue,...data});}
function world(){
  const src=fs.readFileSync(path.join(__dirname,'../renderer/js/island.js'),'utf8').replace(/\r\n/g,'\n');
  const slice=(from,to)=>{
    const i=src.indexOf('  '+from),j=src.indexOf('\n  '+to,i+1);
    assert(i>=0&&j>i,'入口变动 '+from);return src.slice(i,j);
  };
  const fn=id=>slice('function '+id+'(','}').concat('\n  }');
  const decl=id=>{
    const line=src.match(new RegExp('  const '+id+' = [^\\n]+'));
    assert(line,'缺少 '+id);return line[0];
  };
  const parts=[
    'const PP=P,U=P.U,F=P.FORT,Z=F.Z,g3=P.g3,FURN=P.FURN,E=()=>econ,dirtyK=1;',
    'const destId=()=>null,area=()=>F.AREA;let fp,routeVox=null;',
    decl('VX'),decl('PH'),decl('ZK3'),decl('BODYC'),fn('voxStart'),fn('fillVox'),
    fn('clearColumns'),
    'const stageGrid=voxStart(model,null);fillVox(stageGrid,null);const V=stageGrid.V,voxels=()=>V;let bodyNow=BODYH;',
    'const fdrag=null,SLOTS=F.SLOTS;',slice('const furnObs =','const AREA ='),
    slice('const rampT =','// ---------- 位置'),decl('rampZ'),
    slice('const stepAt =','// ----'),fn('cliffFace'),fn('surf'),
    slice('let basketRevision','let bodyNow'),fn('blocked'),fn('fpStepTo'),fn('fpMove'),
    slice('function navCell(','// 脚底一小圈'),
    'const map={V,g:Z.map(()=>new Uint8Array(GN*GN)),h:Z.map(()=>new Float32Array(GN*GN))};',
    'const nav=()=>map,vox=V,voxB=null,meshes={main:{cpu:V.m}},fedit=false;let navC=null;',
    'for(let l=0;l<Z.length;l++)for(let i=0;i<GN;i++)for(let j=0;j<GN;j++)navCell(F.AREA,map.g,map.h,l,i,j);',
    // 模拟一只伙伴，没有桌面投影。路径、步速、跟脚、切层和走完停步均执行产品函数。
    'const companions=P.HOME_PETS,G={pets:[],S:1},CEN=F.CEN,ipOf=p=>p.ip,roomFree=()=>true,clearWalk=()=>true;',
    'const rotUV=(x,y)=>[x,y],mir=()=>false,scrU=(u,v)=>u-v,scrV=(u,v,z)=>u+v-z;',
    decl('Zf'),fn('walkPlan'),fn('step'),fn('onFloor'),
    'const save={},S=()=>save,fpSync=()=>{};PP.ui={toast(){}};',
    'const start=()=>({lv:1,u:F.RAMPS[0].doorB[0],v:F.RAMPS[0].doorB[1]});',
    decl('SWH'),decl('FOOT'),fn('waterAt'),fn('hitsVolume'),fn('bodyHits'),fn('shoreAt'),fn('canWade'),
    fn('lowFooting'),fn('clearStandingSpot'),fn('ravineReturn'),fn('dryReturn'),
    slice('const validPoint=','// 地图行走与空中航行'),fn('fpRemember'),fn('fpRescue'),
    'return {V,map,GN,gu,ZK3,FOV,stepAt,blocked,surf,rampT,rampZ,spPt,companionZ,lvAt,navNear,navFree,navLos,routeCorner,fpPlan,plan,walkPlan,step,onFloor,stairPosition,fpMove,save,waterAt,readStanding,locatePlayer,fpRemember,fpRescue,set:(f)=>{fp=f;},live:()=>{navC=map;}};'
  ];
  return Function('P','econ','model',parts.join('\n'))(P,econ,model);
}
const T=world();
const pos=(angle,r)=>[cx+cos(angle)*r,cy+sin(angle)*r];
const radius=q=>hypot(q.u-cx,q.v-cy);
function point(lv,xy,snap=false){
  const at=snap?T.navNear(lv,...xy,true):xy;
  assert(at,'必需的楼层站位不可达 '+lv);
  const [u,v]=at;
  const base=lv===0?F.AREA.floor0(u,v):Z[lv];
  return {u,v,z:base==null?-Infinity:T.surf(u,v,base+1).z,lv};
}
function crossing(from,to,label,rate=30,speed=1){
  const pts=T.fpPlan(from,to.u,to.v,to.lv),q={...from},fp={q};
  const log={label,from,to,rate,speed,count:pts?.length,span:0,peakStep:0,frames:0,worstRadius:0};
  output.routes.push(log);
  const bad=(issue,trail)=>check(false,issue,{...log,at:{...q},trail});
  if(!pts?.length)return bad('无路径');
  if(T.blocked(q.u,q.v,q.z))return bad('起点碰撞');
  const g={pace:1,vx:0,vy:0};
  const dt=min(1/rate,.05);
  T.set(fp);
  let idle=0,last;
  for(let j=0;j<pts.length;j++){
    const t=pts[j];
    for(;;){
      const du=t.u-q.u,dv=t.v-q.v,d=hypot(du,dv);
      if(d<T.routeCorner(pts,j))break;
      if(!Number.isFinite(d)||++log.frames>rate*180)return bad('超时/非数值',[j,t]);
      const amount=P.GROUND_STEP.guided(g,dt,d,speed,T.stepAt(q.u,q.v,q.z)>1,j===pts.length-1);
      const k=min(1,amount*dt/d),u=q.u,v=q.v,z=q.z;
      T.fpMove(du*k,dv*k);
      const moved=hypot(u-q.u,v-q.v);log.span+=moved;log.peakStep=max(log.peakStep,abs(q.z-z));
      if(fp.air||T.blocked(q.u,q.v,q.z)||!Number.isFinite(q.z))return bad('离地或卡入实体',[j,t]);
      idle=moved<.0001?idle+dt:0;
      if(idle>.22)return bad('停在障碍物前',[j,t]);
      if(q.lv===0&&q.z<Z[0]-6&&q.u<cx){
        const r=stairs[0];
        if(radius(q)>=r.r0&&radius(q)<=r.r1)log.west=true;
      }
      if(t.ramp&&last?.ramp){
        log.worstRadius=max(log.worstRadius,radius(q));
        if(radius(q)>t.ramp.r1+.08)return bad('多段梯经过中间平台时折回室外',[j,t]);
      }
    }
    last=t;
  }
  log.end={...q};
  if(q.lv!==to.lv||abs(q.z-to.z)>.8||hypot(q.u-to.u,q.v-to.v)>.12)return bad('未到达目标');
  const lower=from.z<to.z?from:to;
  if(lower.z<Z[0]-10&&radius(lower)<stairs[0].r0&&max(from.z,to.z)>=Z[0]&&!log.west)return bad('谷底路未经过西侧崖道');
}
const endpoints=Z.map((_,lv)=>{
  const r=stairs.find(s=>s.a===lv||s.b===lv);
  const p=point(lv,r.a===lv?r.doorA:r.doorB);
  check(T.navFree(lv,p.u,p.v),'梯口不可达',{p});
  return p;
});
for(const r of stairs){
  const d=r.ang1-r.ang0;
  check(abs(r.length-r.mid*abs(d))<1e-5,'梯段长度与实际弧长不符',{r});
  for(let i=0;i<=180;i++){
    const f=i/180,p=T.spPt(r,f);
    const t=T.rampT(r,p.u,p.v,p.z),h=T.rampZ(r,p.u,p.v,p.z);
    check(abs(t-f)<1e-5&&abs(h-p.z)<1e-5,'楼梯跨零度时反推失真',{r:r.a,p,f,t,h});
  }
}
const low=stairs.find(r=>r.a===0);
const deep=point(0,pos(PI,low.r0*.647));
check(deep.z<Z[0]-10&&T.onFloor(deep),'谷底在路网生成前不能稳固站立',{deep});
check(!F.AREA.inF(0,cx,cy),'泉心被判成干地',{});
check(!F.AREA.petFloor(0,deep.u,deep.v),'伙伴误入深谷',{deep});
// 两条旧直连线仅在不足 .005 格的区间擦过门柱。用独立的细步长检查正反两向，
// 门窗或摆设改动时若该狭角不再存在，不故意要求仍绕路。
output.corners=[];
for(const [room,l,a,b] of [['library',2,[18.5,31.5],[14.5,26.5]],['dining',1,[35.5,25],[38,27]]]){
  const du=b[0]-a[0],dv=b[1]-a[1],n=Math.ceil(hypot(du,dv)*600);
  let hits=0;
  for(let i=0;i<=n;i++){
    const u=a[0]+du*i/n,v=a[1]+dv*i/n,z=T.surf(u,v,Z[l]+T.stepAt(u,v)).z;
    if(T.blocked(u,v,z))hits++;
  }
  const visible=[T.navLos(l,a,b,T.map.g[l]),T.navLos(l,b,a,T.map.g[l])];
  const c={room,n,hits,visible};
  output.corners.push(c);
  check(!hits||visible.every(v=>!v),'门柱斜切判为通行',c);
}
// 崖上灯前的落脚点由当前实面决定。窄道拐角会受头顶枝杈影响，正反向都要逐步走。
{
  const lamps=R.wick.map(w=>[String(w.id),point(0,[w.u-2.32*cos(w.t),w.v-2.32*sin(w.t)],true)]);
  const trials=[...lamps,...R.places.map(t=>[t.id,point(0,[t.u,t.v],true)])];
  for(const [name,a] of trials)for(const [key,b] of trials)if(name!==key&&(+name||+key)){
    for(const [rate,speed] of (dense?[[30,1.5],[60,1],[25,.7],[90,1.8]]:[[30,1.5]])){
      crossing(a,b,'提灯 '+name+'-'+key,rate,speed);
    }
  }
}
const profiles=dense?[[20,.5],[30,1],[60,1.5],[120,2.5]]:[[30,1]];
for(const [fps,speed] of profiles){
  for(const [id,r] of Object.entries(F.RM)){
    if(!r.pod&&!r.hut)continue;
    const [x,y,u,v]=r.r;
    const xy=r.c?r.c.slice(0,2):F.toW(r,(x+u)*.5,(y+v)*.5);
    const target=point(r.lv,xy,true);
    check(F.roomAt(target.u,target.v,r.lv)?.id===id,'落脚点不在目标房间',{id,target});
    crossing(endpoints[0],target,'进屋 '+id,fps,speed);
    crossing(target,endpoints[0],'下根窟 '+id,fps,speed);
  }
  for(const r of stairs)for(const shift of [-.14,0,.14]){
    const rad=r.mid+shift*(r.r1-r.r0);
    for(const f of dense?[.003,.028,.13,.21,.39,.51,.64,.738,.85,.973,.999]:[.028,.21,.51,.738,.973]){
      const [u,v]=pos(r.ang0+(r.ang1-r.ang0)*f,rad);
      const z=T.surf(u,v,Z[r.a]+f*(Z[r.b]-Z[r.a])+1.75).z;
      const from={u,v,z,lv:T.lvAt(z)};
      if(!Number.isFinite(z)||T.blocked(u,v,z)){check(false,'中途踏步阻挡',{r:r.a,f,rad,from});continue;}
      for(const lv of [0,Z.length-1])crossing(from,endpoints[lv],'半途换向 '+r.a+'/'+f+'/'+rad,fps,speed);
    }
  }
  for(const rad of [low.r0*.5,low.r0*.71])for(let i=0;i<(dense?12:4);i++){
    const p=point(0,pos(i*PI/(dense?6:2),rad));
    if(!T.navFree(0,p.u,p.v)){check(false,'底层路网不通',{p});continue;}
    crossing(endpoints.at(-1),p,'抵达谷底内沿 '+i+'/'+rad,fps,speed);
    crossing(p,endpoints[1],'内沿登梯 '+i+'/'+rad,fps,speed);
  }
  for(const start of endpoints)for(const end of endpoints){
    if(start.lv!==end.lv)crossing(start,end,'跨层 '+start.lv+'→'+end.lv,fps,speed);
  }
}

// 东崖聚落、实际采露工位、顺坡、下方泉岸。不拿平面的最邻格代替房内目标。
const places=R.places.map(p=>[p.id,point(0,[p.u,p.v])]);
for(const [name,at] of Object.entries(R.spots))places.push([name,point(0,at.slice(0,2))]);
places.push(['west',point(0,[13,24])]);
for(const deg of [46,76,92,118,151]){
  const angle=deg*PI/180,g=R.levels(angle);
  const q=point(0,pos(angle,(g.ledge+g.edge)/2),true);
  places.push(['slope'+deg,q]);
}
const overlap=[];
for(let i=0;i<=192;i++)for(let j=0;j<=96;j++){
  const u=i/4,v=j/4;
  if(F.AREA.floor0(u,v)!=null&&T.waterAt(u,v))overlap.push([u,v]);
}
check(!overlap.length,'北泉与低层路网平面重叠',{count:overlap.length,overlap:overlap.slice(0,8)});
function roundTrip(label,q,mode){
  const p={d:{id:'route-check'}};
  const f={q:{...q},safe:{...q},p,yaw:1.325,pitch:-.408};
  T.set(f);
  T.save.worldPoint=null;T.save.fpLast=null;
  T.fpRemember(false);
  T.set(null);
  const restored=T.locatePlayer(p);
  const same=(a,b)=>a&&a.lv===b.lv&&hypot(a.u-b.u,a.v-b.v,a.z-b.z)<.01;
  const log={label,mode,origin:q,record:T.save.worldPoint,restored};
  output.restore.push(log);
  check(same(log.record,q)&&same(restored?.q,q)&&restored?.yaw===f.yaw&&restored?.pitch===f.pitch,
    '低层或梯间存档重载错位',log);
  if(q.lv===0&&q.z<Z[0]-3){
    T.set(f);
    T.fpRescue(true);
    const at=log.rescued={...f.q};
    check(at.lv===0&&hypot(q.u-at.u,q.v-at.v)>.7&&abs(at.z-q.z)<3&&!!T.readStanding(at,null),
      '低层手动脱困未找到附近干地',log);
  }
}
for(const [label,q] of places){
  if(!T.navFree(0,q.u,q.v)||!Number.isFinite(q.z)){
    check(false,'低层站位不可达',{label,q});continue;
  }
  roundTrip(label,q,'cold');
  for(const side of [deep,endpoints[1]]){
    crossing(side,q,'低层到达 '+label);
    crossing(q,side,'低层离开 '+label);
  }
}
for(const r of stairs)for(const f of [.031,.29,.53,.747,.911]){
  const p=T.spPt(r,f),q={...p};
  q.z=T.surf(q.u,q.v,q.z+1.75).z;q.lv=T.lvAt(q.z);
  roundTrip('踏步 '+r.a+'/'+f,q,'cold');
}
// 两处台地的投影下方仍然是谷底。滑翔降落与从缺栏步入的脚高都应保持当前方向，
// 不能因同一平面还有一层就把脚下的岩台判成谷道，或把人物送回楼上。
output.ledges=[];
for(const b of R.outcrops){
  const ramp=stairs[0],angle=b.gate?ramp.ang0+(ramp.ang1-ramp.ang0)*b.gate/ramp.steps:0;
  const q=point(0,pos(angle,ramp.mid));q.z=T.surf(q.u,q.v,b.z+1.06).z;
  const start={...q},log={id:b.id,start,points:0,walked:0,peak:0};output.ledges.push(log);
  T.set({q});
  const blocked=()=>!Number.isFinite(q.z)||abs(q.z-b.z)>1.13||T.blocked(q.u,q.v,q.z);
  for(let i=0;i<254;i++){
    const prior={...q};
    T.fpMove(-b.dir*.025,0);
    log.peak=max(log.peak,abs(q.z-prior.z));
    if(blocked()||abs(q.u-prior.u)<.021||abs(q.v-prior.v)>.003){check(false,'岩台入口门槛未通',{id:b.id,start,at:{...q},prior});break;}
    log.walked+=abs(q.u-prior.u);
  }
  for(let j=1;j<b.rows.length;j++){
    const [d,lo,hi]=b.rows[j],u=cx+b.dir*(ramp.r0-d);
    for(const t of (dense?[.146,.298,.5,.674,.832]:[.5])){
      const v=cy+lo+t*(hi-lo),z=T.surf(u,v,b.z+1.014).z,start={u,v,z,lv:0};
      const label=b.nm+' '+j+' 纵比 '+t;
      if(!Number.isFinite(z)||abs(z-b.z)>.824||T.blocked(u,v,z)||!T.onFloor(start)){
        check(false,'岩台落脚或净空不足',{label,start});continue;
      }
      log.points++;roundTrip(label,start,'cliff');
      crossing(start,endpoints[1],'岩台回家 '+label,24,j%2?2.5:.5);
      crossing(start,places.find(([id])=>id==='pass')[1],'岩台进谷 '+label,60,j%2?.75:1.5);
    }
  }
}
T.set({q:{...endpoints[1]}});

// 伙伴走同一套曲线。门口不能跨越，连续段不能把动物送回屋外再倒退上梯。
function companion(from,to,label){
  const pts=T.plan(F.AREA,from,to.u,to.v,to.lv);
  const log={label,from,to,count:pts.length,span:0,samples:0,belowTread:0};
  output.companions.push(log);
  if(!pts.length)return check(false,'伙伴无路',{...log});
  let a=from;
  const height=max(...Object.values(P.HOME_PETS.sizes).map(s=>s[0]));
  for(const b of pts){
    const n=max(1,Math.ceil(hypot(a.u-b.u,a.v-b.v)*12));
    log.span+=hypot(a.u-b.u,a.v-b.v);
    for(let i=0;i<=n;i++){
      const u=a.u+(b.u-a.u)*i/n,v=a.v+(b.v-a.v)*i/n,z0=a.z??Z[a.lv],nominal=z0+((b.z??Z[b.lv])-z0)*i/n;
      const r=b.ramp,z=r?T.companionZ(r,u,v,nominal):nominal;
      const h=T.surf(u,v,z+T.stepAt(u,v)).z,at={u,v,z,h};
      log.samples++;
      if(r?.spiral){
        const index=T.rampT(r,u,v,nominal,true)*r.steps;
        const top=i=>Z[r.a]+(Z[r.b]-Z[r.a])*min(r.steps,max(0,Math.ceil(i)))/r.steps;
        log.belowTread=max(log.belowTread,top(index)-z);
        if(log.belowTread>.06||z>top(index+.4*r.steps/r.length)+.06)return check(false,'伙伴与踏面脱离',{...log,at});
      }
      if(!Number.isFinite(h)||abs(h-z)>1.65)return check(false,'伙伴踏空',{...log,at,a,b});
      if(T.blocked(u,v,h,height))return check(false,'伙伴撞到实体',{...log,at,a,b});
      if(a.ramp&&b.ramp&&radius(at)>b.ramp.r1+.08)return check(false,'伙伴中段折返',{...log,at,a,b});
      if(b.lv===0&&radius(at)<2.27)return check(false,'伙伴进入泉潭',{...log,at});
    }
    a=b;
  }
  check(a.lv===to.lv&&hypot(a.u-to.u,a.v-to.v)<.12,'伙伴未到达目标',{...log,a});
}
const watch=point(0,xyOf('fog'));
function xyOf(id){const p=R.places.find(p=>p.id===id);return [p.u,p.v];}
check(!T.plan(F.AREA,watch,deep.u,deep.v,0).length,'伙伴轻量路网误下深谷',{watch,deep});
for(const p of endpoints.slice(1)){
  companion(p,watch,'到谷底观察点 '+p.lv);
  companion(watch,p,'从谷底回程 '+p.lv);
}
for(const r of stairs){
  const p=T.spPt(r,.53);
  for(const target of [endpoints[0],endpoints.at(-1)])companion({...p,lv:r.b},target,'梯间改道 '+r.a+'→'+target.lv);
}

T.live();
for(const [label,q] of places)if(Number.isFinite(q.z))roundTrip(label,q,'warm');
for(const at of [[24,24,-16],[25,6,-28],[22,26,-20]]){
  T.save.worldPoint={u:at[0],v:at[1],z:at[2],rev:1,dest:null,lv:1,swim:true,safe:{...endpoints[1]}};
  const restored=T.locatePlayer({});
  output.restore.push({label:'旧水下位置',origin:at,restored});
  check(restored&&!restored.swim&&restored.q.lv===1&&restored.q.z>=-1,'旧水下位置未退回干地',{at,restored});
}
T.set({q:{...endpoints[1]}});
check(T.onFloor(deep),'已建立路网后不能停在谷底',{deep});
check(!T.plan(F.AREA,watch,deep.u,deep.v,0).length,'伙伴实面路网误下深谷',{watch,deep});
for(const [id,r] of Object.entries(F.RM)){
  if(!r.pod)continue;
  const target=point(r.lv,r.c.slice(0,2),true);
  companion(watch,target,'实面进屋 '+id);
  companion(target,watch,'实面下行 '+id);
}

for(const id of ['cat','camel','chick','antelope'])for(const rate of dense?[20,60]:[30]){
  const p={ip:{...watch},d:{species:id},gen:1};
  for(const [target,run] of [[endpoints.at(-1),false],[watch,true]]){
    const log={id,rate,run,target,frames:0,peak:0};
    output.stride.push(log);
    if(!T.walkPlan(p,target.u,target.v,target.lv,run)){check(false,'伙伴无法启程',log);break;}
    while(p.iw&&log.frames++<rate*240){
      const z=p.ip.z;
      T.step(p,1/rate);
      log.peak=max(log.peak,abs(z-p.ip.z));
      if(!Number.isFinite(p.ip.z)||p.ip.z<Z[0]-.5||p.ip.lv!==T.lvAt(p.ip.z)){
        check(false,'伙伴换层异常',{...log,at:{...p.ip}});break;
      }
    }
    check(!p.iw&&log.peak<.68&&hypot(p.ip.u-target.u,p.ip.v-target.v)<.12,'伙伴行进跳变或未归位',{...log,at:{...p.ip}});
  }
}

// B9-103。视线应能看见第一道岩台或上方天光，但不再从每个廊口看到泉心。
// 继续记录旧目标的可见比例，和邻近地貌的可见情况分开判断。
// 只做静态几何遮挡判断。雾、远景、相机避障及宠物自身遮挡仍须在实机单独检查。
const {step}=require('./shared-pose-fixture.cjs')();
const {p}=model,M=P.g3.MAT,extent=max(...stairs.map(r=>r.r1))+.5;
const sky=Z.at(-1)+16,bed=deep.z+1,near=[];
for(let i=0;i<p.length;i+=9){
  const x=p[i],y=p[i+1],z=p[i+2];
  if(min(x,p[i+3],p[i+6])>cx+extent||max(x,p[i+3],p[i+6])<cx-extent||
     min(y,p[i+4],p[i+7])>cy+extent||max(y,p[i+4],p[i+7])<cy-extent||
     min(z,p[i+5],p[i+8])>sky||max(z,p[i+5],p[i+8])<bed)continue;
  const mat=model.m[i/3]%32;
  if(mat===M.glow||mat===M.water||mat===M.pwater||mat===M.lake)continue;
  near.push([x,y,z,p[i+3]-x,p[i+4]-y,p[i+5]-z,p[i+6]-x,p[i+7]-y,p[i+8]-z]);
}
function rayPass(x,y,z,u,v,h){
  const dx=u-x,dy=v-y,dz=h-z;
  for(let i=0;i<near.length;i++){
    const [a,b,c,X,Y,Z,A,B,C]=near[i];
    const px=dy*C-dz*B,py=dz*A-dx*C,pz=dx*B-dy*A,d=X*px+Y*py+Z*pz;
    if(abs(d)<1e-7)continue;
    const l=x-a,n=y-b,o=z-c,f=(l*px+n*py+o*pz)/d;
    if(f<0||f>1)continue;
    const qx=n*Z-o*Y,qy=o*X-l*Z,qz=l*Y-n*X;
    const g=(dx*qx+dy*qy+dz*qz)/d;if(g<0||g+f>1)continue;
    const w=(A*qx+B*qy+C*qz)/d;
    if(w>.0001&&w<.9999)return false;
  }
  return true;
}
for(let lv=0;lv<Z.length;lv++){
  const r=stairs.find(s=>s.a===lv||s.b===lv);
  const landing=lv===r.a?r.landA:r.landB;
  const a=atan2(landing[1]-cy,landing[0]-cx);
  for(const [name,z] of [['up',sky],['down',bed],['ledge',R.outcrops[0].z+.719]]){
    if(name==='up'?lv===Z.length-1:lv===0)continue;
    for(const id of ['cat','chick','hamster','polarbear']){
      const row={lv,id,name,samples:[]};
      output.sight.push(row);
      for(const rad of [r.r0+.56,r.mid]){
        const q=point(lv,pos(a,rad));
        const sample={q,visible:[]};
        row.samples.push(sample);
        if(abs(q.z-Z[lv])>.8||T.blocked(q.u,q.v,q.z))continue;
        const pitch=min(1.3,max(-1.3,atan2(z-q.z-5.3,rad*T.ZK3)));
        const eye=step(id,'idle',1,.5,{q,yaw:a+PI,pitch}).a.eyeWorld;
        sample.eye=eye;sample.pitch=pitch;
        for(const f of [-.7,-.5,-.25,0,.25,.5,.7]){
          const [u,v]=pos(a,f*r.r0);
          const d=atan2(z-eye[2],hypot(u-eye[0],v-eye[1])*T.ZK3);
          if(abs(d-pitch)<T.FOV*.48&&rayPass(...eye,u,v,z))sample.visible.push(f);
        }
      }
      if(name==='down')check(row.samples.every(s=>s.visible.length<=2&&!s.visible.includes(0)),'平台仍可望见整片泉心',{...row});
      else check(row.samples.some(s=>s.visible.length>=2),'平台站立时看不见开口',{...row});
    }
  }
}
output.aperture={rays:0,floor:0,first:0};
for(let i=-9;i<=9;i++)for(let j=-9;j<=9;j++){
  const u=cx+i*.54,v=cy+j*.54;
  if(hypot(i,j)*.54>4.92)continue;
  output.aperture.rays++;
  if(rayPass(u,v,sky,u,v,bed))output.aperture.floor++;
  if(rayPass(u,v,sky,u,v,R.outcrops[0].z+.69))output.aperture.first++;
}
check(output.aperture.floor/output.aperture.rays<.216&&output.aperture.first/output.aperture.rays>.54,
  '崖口没有形成从敞亮到掩映的层次',output.aperture);

// --sweep 逐格验证实际可走的崖谷，区分路线与无路可出的夹缝。--steps 再逐帧跟脚。
if(process.argv.includes('--sweep')){
  const stats=output.lowCells={free:0,valid:0,bad:[]};
  const base=point(0,xyOf('rim')),g=T.map.g[0],h=T.map.h[0];
  const reaches=(s,t)=>{
    const end=T.fpPlan(s,t.u,t.v,0)?.at(-1);
    return !!end&&hypot(end.u-t.u,end.v-t.v)<.119;
  };
  for(let i=0;i<g.length;i++)if(g[i]===1){
    const q={u:T.gu(i%T.GN),v:T.gu(Math.floor(i/T.GN)),z:h[i],lv:0};
    const incoming=reaches(base,q),outgoing=reaches(q,base),onFloor=T.onFloor(q);
    stats.free++;
    if(incoming&&outgoing&&onFloor)stats.valid++;
    else stats.bad.push({q,incoming,outgoing,onFloor});
    if(incoming&&outgoing&&process.argv.includes('--steps')){
      crossing(base,q,'逐格进谷 '+i,30,1.5);
      crossing(q,base,'逐格回程 '+i,30,1.5);
    }
  }
  console.log({...stats,bad:stats.bad.slice(0,4)});
  check(stats.valid===stats.free&&stats.valid>0,'孤立的低层导航格',{count:stats.bad.length,first:stats.bad.slice(0,7)});
}
// 完整结果先留存，便于检查某一条失败的路线。
fs.mkdirSync(dir,{recursive:true});
const name=path.join(dir,'tree-route-'+season+(dense?'-dense':'')+'.json');
fs.writeFileSync(name,JSON.stringify(output,null,2));
console.log({name,triangles:output.triangles,routes:output.routes.length,companions:output.companions.length,
  frames:output.routes.reduce((n,r)=>n+r.frames,0),sight:output.sight.length,failures:output.failures.length});
if(output.failures.length)console.error(output.failures.slice(0,3));
assert.equal(output.failures.length,0,'所列的路线或眺望测试尚未通过');
