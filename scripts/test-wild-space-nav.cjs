// node scripts/test-wild-space-nav.cjs 输出目录 [--ids=sea,academy] [--season=summer] [--hz=30] [--return] [--prior=旧dest3d.js]
// 烘焙正式地形和步行路网，从传送门到各处采集点、牧场照料位及图鉴观察点。
// 以真实路径、速度和角色眼位逐步重放，记录最接近动物的实际模型表面。实机另测坡地的脚底与准星。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [out,...args]=process.argv.slice(2);assert(out);
const arg=k=>args.find(a=>a.startsWith('--'+k+'='))?.slice(k.length+3);
const H=require('./wild-space-fixture.cjs')(arg('prior'));
const {P,context,load}=require('./isolated-castle.cjs')();
require('./load-landscapes.cjs')(context);
for(const n of ['coffee3d','fishdex','aqua3d','angling','townLife'])load('js/'+n);
load('art/walkableRooms');load('js/homeGrid');
load('js/island',src=>src.replace('  function scene() {','  function scene() { return PP.mesh;').replace('  PP.isle = {',`
  PP.watch={
    build(id,m){
      PP.mesh={cpu:m};S().dest=id;vox=null;voxB=null;navC=null;navB=null;
      fp={q:{lv:1},keys:new Set(),p:{}};return nav();
    },
    at(q,eye){fp={q:{...q,lv:1},p:{eye},keys:new Set()};return fp;},
    watchWalk,fpPlan,navFree,navH,blocked
  };
  PP.isle = {`));
P.PROTAGONIST={eyeLevel:p=>p.eye};P.SPECIES={};P.ui={toast(){}};
const W=P.watch,D=P.DEST,ids=arg('ids')?.split(',')??D.LIST;
const season=arg('season')||'summer',hz=+(arg('hz')||30);
const rig=require('./shared-pose-fixture.cjs')();
const eyes={};
for(const sp of ['cat','hamster','polarbear'])eyes[sp]=rig.step(sp,'walk',.7,.5,
  {yaw:0,pitch:0,q:{u:0,v:0,z:0,lv:1}},{id:'sea'}).a.eyeWorld;
const back=args.includes('--return'),argDelays=arg('delays')?.split(',').map(Number);
const speed=12*(+(arg('speed')||1));
const report={season,hz,preferred:speed,slower:0,steps:0,lowest:speed,paceChange:0,returns:0,frames:0,samples:0,faces:0,speed:0,spin:0,observations:0,calls:0,
  closest:{center:99,body:99,eye:99},routes:[],issues:[],pasture:{},offsets:[]};
const {min,max,hypot,abs}=Math,round=x=>+x.toFixed(4),dist=(a,b)=>hypot(a.u-b.u,a.v-b.v);
fs.mkdirSync(out,{recursive:true});
const paths=[];
function sample(id,from,to,points,sp,wait,duration=2.9){
  const q={...from},g=H.ground(id),[x,y,z]=eyes[sp];
  if(args.includes('--routes'))paths.push({id,from,to,points,sp,wait});
  const trace=args.includes('--trace')?[]:null;
  H.herds.clear();H.stand(id,0,null);
  for(let k=1;k<=wait;k++)H.stand(id,k*.25,null);
  const route={i:0,pts:points,animal:to.animal};
  const row={id,from:from.label,to:to.label,sp,wait,frames:0,eye:99,body:99,visible:99,center:99,fade:0,speed:0,spin:0};
  let prev=null;
  function probe(c,s){
    const eye=[q.u+c*x-s*y,q.v+s*x+c*y,q.z+z];
    const actors=H.stand(id,wait*.25+row.frames/hz,q,{eye,head:eye,route});
    for(let j=0;j<actors.length;j++){
      const a=actors[j],d=dist(a,q),state=H.herds.get(id)[j];
      if(prev){
        row.speed=max(row.speed,hz*dist(a,prev[j]));
        row.spin=max(row.spin,hz*abs(a.yaw-prev[j].yaw));
      }
      if(trace&&d<11)trace.push({i:row.frames,k:route.i,d,q:[q.u,q.v],pet:[a.u,a.v,a.yaw,a.id],pass:state.pass?{...state.pass}:null});
      if(!Number.isFinite(a.z)||a.z<(D.B[id].wl??-1e4)+.135)throw Error(id+' 误入水域 '+a.id);
      if(d<row.center){row.center=d;row.who=a.id;}
      // 多时机回放在窝边会原地等十余秒。对小鸡排除超出完整臂展和眼位的远帧。
      if(d>max(argDelays||args.includes('--thin')?2.19:3.15,(state.size||2.32)+1.29))continue;
      const {body,head}=H.surface({a,q,eye},report);
      if(body<row.body){row.body=body;row.near=[q.u,q.v,a.u,a.v,a.yaw,row.frames,a.id];}
      row.eye=min(row.eye,head);
      if(a.fade<.999)row.visible=min(row.visible,head);
      row.fade=max(row.fade,a.fade);
    }
    prev=actors.slice();row.frames++;
  }
  let c=0,s=-1;
  function walk(pts){
    route.pts=pts;route.i=0;
    let prior;
    for(const end of pts){
      const len=dist(end,q);
      if(len>.001){
        c=(end.u-q.u)/len;s=(end.v-q.v)/len;
        for(let k=0;k<1000;k++){
          probe(c,s);
          const left=dist(end,q);
          if(left<.001)break;
          const pace=H.D.walkPace?.(id,q,speed,1/hz,route,c,s)??speed;
          if(trace?.length)trace.at(-1).pace=pace;
          assert(pace>=min(speed,id==='pasture'?3.4:12)-.001&&pace<=speed+.001);
          report.steps++;
          if(pace<speed-.001){row.slow=(row.slow||0)+1;report.slower++;}
          report.lowest=min(report.lowest,pace);
          if(prior!==undefined)report.paceChange=max(report.paceChange,abs(pace-prior)*hz);
          prior=pace;
          const step=min(pace/hz,left);
          q.u+=step*c;q.v+=step*s;q.z=g(q.u,q.v);
        }
      }
      route.i++;
    }
  }
  walk(points);
  if(to.animal){
    const goal=H.herds.get(id)[to.animal-7200],len=dist(q,goal);
    c=(goal.u-q.u)/len;s=(goal.v-q.v)/len;
    row.attention=len;report.observations++;
  }
  if(to.verb){H.D.tend(id,to.verb);report.calls++;row.callSeconds=duration;}
  for(let i=0;i<hz*(to.verb?duration:.42);i++)probe(c,s);
  // 留在同一岛上。折返时沿已实测可通过的边走回去，保留尚在观察、让路或进食的动物。
  if(back){
    row.outbound=row.frames;
    route.animal=null;
    walk([from,...points.slice(0,-1)].reverse());
    for(let i=0;i<hz*.46;i++)probe(c,s);
    assert(dist(q,from)<.002);report.returns++;
  }
  report.frames+=row.frames;
  for(const k of ['speed','spin'])report[k]=max(report[k],row[k]);
  for(const k of ['center','body','eye'])report.closest[k]=min(report.closest[k],row[k]);
  if(row.speed>4.4||row.spin>6.8||row.visible<.267||row.body<.307||to.animal&&(row.attention<2.54||row.attention>7.9)||row.fade>.48)
    report.issues.push(trace?{...row,trace,points}:row);
  report.routes.push(row);
}
function survey(id){
  const scene=D.build(id,{season,snow:season==='winter',furn:[],finishes:{},deco:[]});
  const map=W.build(id,scene),g=H.ground(id);
  const here=(u,v,label,more)=>({u,v,z:g(u,v),label,lv:1,...more});
  const {u,v}=D.spawn(id),entry=here(u,v,'入口');
  const marks=[entry];
  for(const site of P.FIELDWORK?.sites?.(id)||[])marks.push(here(site.x,site.y,site.nm));
  if(id==='pasture'){
    marks.push(here(21.24975,30.07608,'草料',{verb:'feed'}),here(16.1489,33.0612,'羊毛',{verb:'fleece'}),here(29.043,40.98,'鸡窝',{verb:'nest'}));
    // 从窝点向外实测有多远能直行，区分确有通路与强穿墙、跨栏杆的压力输入。
    for(const a of D.wildPositions(id)){
      const axes=[];
      for(let j=0;j<8;j++){
        const theta=Math.PI*j/4;let n=0;
        for(;n<80;n++){
          const x=a.u-n*.125*Math.cos(theta),y=a.v-n*.125*Math.sin(theta);
          if(!W.navFree(1,x,y)||W.blocked(x,y,W.navH(1,x,y),7.8))break;
        }
        axes.push(n*.125);
      }
      report.pasture[a.species]=axes;
    }
  }
  const initial=report.routes.length;
  const tab=D.wildPositions(id);
  for(const from of [entry,...marks.slice(1,2)])for(const a of tab){
    const f=W.at(from,eyes.cat[2]);W.watchWalk(a.pk);
    if(f.auto?.pts?.length)sample(id,from,{label:'观察'+a.species,animal:a.pk},f.auto.pts,'cat',0);
    else if(from===entry)report.issues.push({id,from:from.label,animal:a.species,reason:'观察路线未建立'});
  }
  for(const from of marks)for(const to of marks){
    if(from===to)continue;
    const f=W.at(from,eyes.cat[2]),pts=W.fpPlan(f.q,to.u,to.v,1);
    if(!pts?.length){report.issues.push({id,from:from.label,to:to.label,reason:'路线未建立'});continue;}
    const delta=dist(pts.at(-1),to);
    if(delta>.54)report.offsets.push({id,to:to.label,delta});
    sample(id,from,to,pts,'cat',0);
    sample(id,from,to,pts,'hamster',27);
    sample(id,from,to,pts,'polarbear',53);
  }
  assert(map.g[1].length);
  console.log(id,report.routes.length-initial,'段',report.frames,'帧',report.issues.length,'处需检查');
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,(_,v)=>typeof v==='number'?round(v):v));
}
if(arg('replay')){
  for(const p of JSON.parse(fs.readFileSync(arg('replay'),'utf8')))if(ids.includes(p.id)){
    if(arg('call')&&p.to.verb!==arg('call'))continue;
    for(const seconds of argDelays||[2.9])sample(p.id,p.from,p.to,p.points,p.sp,p.wait,seconds);
  }
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,(_,v)=>typeof v==='number'?round(v):v));
}else for(const id of ids)survey(id);
if(paths.length)fs.writeFileSync(path.join(out,'routes.json'),JSON.stringify(paths));
console.log({routes:report.routes.length,frames:report.frames,observations:report.observations,calls:report.calls,
  samples:report.samples,faces:report.faces,closest:report.closest,issues:report.issues.length,offsets:report.offsets.length});
if(args.includes('--strict'))assert.equal(report.issues.length,0,'异常路线见 report.json 的 issues');
