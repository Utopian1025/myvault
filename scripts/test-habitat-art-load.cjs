// 原生场景线程构建实体格。沿主路和两座洞拱分别检查中央与两侧的站位，再取猫主角的抵达机位。
// node scripts/test-habitat-art-load.cjs 输出目录 [岛名列表] [summer] [含旧 wildlands3d.js 和 dest3d.js 的目录或 -] [轮数]
// 这些是离线体素取样。真正的连续移动、视角和拾取交给 test-habitat-art-play.cjs。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {Worker}=require('node:worker_threads'),{nature}=require('./test-habitat-art.cjs');
const [out,ids=nature,season='summer',previous='-',rounds='1']=process.argv.slice(2);
assert(out&&Number.isSafeInteger(+rounds)&&+rounds>0);
for(const id of ids.split(','))assert(nature.split(',').includes(id),id);
fs.mkdirSync(out,{recursive:true});
const read=name=>fs.readFileSync(path.join(__dirname,'../renderer/js/'+name+'.js'),'utf8').replace(/\r\n/g,'\n');
const source=read('island');
function take(pattern){
  const found=source.match(pattern);
  assert(found,'无法从 island.js 取得 '+pattern);
  return found[0];
}
const defs=['VX','BODYC','surfTop','vAny','vAt','wallAt','portalLocal'].map(k=>take(new RegExp('^  const '+k+' = .*','m')));
const fns=['voxStart','fillVox','surf','waterAt','hitsVolume','bodyHits','portalFrame','orbitClearance','fpCam1'].map(k=>take(new RegExp('^  function '+k+'\\([\\s\\S]*?^  \\}','m')));
const figure=require('./shared-pose-fixture.cjs')();
function prepare(folder){
  const ctx=vm.createContext({window:{},Math,performance,console});
  const P=require('./load-landscapes.cjs')(ctx);
  P.PROTAGONIST=figure.A;ctx.player=figure.pet('cat');
  if(folder)for(const file of ['wildlands3d.js','dest3d.js']){
    vm.runInContext(fs.readFileSync(path.join(folder,file),'utf8'),ctx,{filename:file});
  }
  vm.runInContext(read('homePets'),ctx);
  vm.runInContext(read('gateBuilder'),ctx);
  // 只求自然岛的平地站姿。关闭相机晃动，门扇停在关闭位置。
  const model=vm.runInContext([
    '(()=>{const PP=window.PP,g3=PP.g3,companions=PP.HOME_PETS,F={GATEI:true};',
    'let V,fp,D;const U={clamp:(v,a,b)=>Math.max(a,Math.min(b,v))};',
    'const area=()=>null,lvAt=()=>1,voxels=()=>V,destId=()=>V.dest,destOpen=()=>0;',
    'const ZK3=2.83/1.155,S=()=>({reduceMotion:true}),fpDist=()=>D,fpFov=()=>Math.PI*78/180;',
    ...defs,...fns,
    'return {voxStart,fillVox,VX,VZ,MAT_SKIP,use(grid){V=grid;},surf,wallAt,waterAt,step:'+take(/(?<=STEP = )\d+(?:\.\d+)?(?=, BODY = )/)+',',
    'hits(u,v,z){return hitsVolume(V,u,v,z,.08,7.8,BODYC);},',
    'cam(q,yaw,dist){D=dist;fp={q,p:player,camD:dist,pitch:0,yaw,keys:new Set(),bob:0,last:1};',
    'return {...fpCam1({eye:[q.u,q.v,q.z+PP.PROTAGONIST.eyeLevel(player)],yaw,pitch:0}),at:q};}};})()'
  ].join('\n'),ctx);
  const worker=[
    "const {parentPort}=require('node:worker_threads');let start;",
    'const self={postMessage(message,transfer){if(start){const t=process.threadCpuUsage(start);message.cpuMs=(t.user+t.system)/1000;}',
    'parentPort.postMessage(message,transfer);}};',
    P.GATE_BUILDER.script(model),
    "parentPort.once('message',data=>{start=process.threadCpuUsage?.();self.onmessage({data});});"
  ].join('\n');
  return {P,model,worker};
}
const current=prepare(),baseline=previous==='-'?null:prepare(previous),round=n=>Math.round(n*10)/10;
async function build(site,id){
  const data={id,season,snow:season==='winter',models:site.P.ATELIER.collect(id)};
  const start=performance.now(),thread=new Worker(site.worker,{eval:true});
  const result=await new Promise((resolve,reject)=>{
    thread.once('error',reject);thread.once('message',resolve);
    thread.once('exit',code=>reject(Error('没有返回场景网格 '+code)));
    thread.postMessage(data);
  });
  if(result.error)throw Error(result.error);
  const {grid,mesh,cpuMs,modelMs,collisionMs}=result;
  const bytes=grid.g.byteLength+Object.values(mesh).reduce((n,b)=>n+b.byteLength,0);
  return {grid,metrics:{triangles:mesh.p.length/9,bytes,workerMs:round(performance.now()-start),cpuMs,
    modelMs:round(modelMs),collisionMs:round(collisionMs)}};
}
function inspect(site,id,grid){
  const D=site.P.DEST,m=site.model;
  m.use(grid);
  const routes={road:D.roads(id)};
  const bridges={antarctic:[13.19,15.2,.14],desert:[30.31,11.757,.212]};
  if(bridges[id]){
    const [u,v,a]=bridges[id],k='underArch';
    routes[k]=[4.8,-4.1].map(d=>[u-d*Math.sin(a),v+d*Math.cos(a)]);
  }
  const counts={},issues=[];
  // 用移动和寻路真正调用的 STEP，不能把地面分析水深的高度直接拿来找脚位。
  const b=D.B[id];
  const walk=(u,v)=>D.walkZ?D.walkZ(id,u,v):D.surfZ(id,u,v);
  if(site===current){
    const audit=counts.footing={floor:0,ice:0,surface:0,shore:0,water:0,deep:0,under:0,top:0};
    for(let y=0;y<=96;y++)for(let x=0;x<=96;x++){
      const u=x*.5+.17,v=y*.5+.25;
      if(!D.inside(u,v,.563,id))continue;
      const bed=D.surfZ(id,u,v),base=walk(u,v),w=m.waterAt(u,v),wet=b.wl!=null&&(!b.wet||b.wet(u,v));
      if(b.ice&&wet&&bed<b.wl){
        audit.ice++;assert(!w&&base===b.wl,id+' 冰面误作可游泳水域');
        const z=m.surf(u,v,base+m.step).z;
        if(z>=base&&z<=base+.37&&!m.hits(u,v,z))audit.surface++;
        if(Math.abs(bed-b.wl)<.21&&Math.abs(z-b.wl)<.37&&!m.hits(u,v,z))audit.shore++;
      }else{
        assert.equal(base,bed,id+' 原可踏地面发生变化');
        audit.floor++;
        if(w){
          assert(!b.ice&&wet&&w.z===b.wl,id+' 可游水面与原有液位不符');
          audit.water++;
          if(w.z-bed>3.91)audit.deep++;
        }else assert(!wet||b.ice,id+' 漏掉开放水面');
      }
    }
    if(id==='antarctic')assert(audit.ice>100&&audit.surface>100&&audit.shore>2,'冰岸抽样覆盖不足 '+JSON.stringify(audit));
    if(id==='sea'||id==='lake')assert(audit.water>80&&audit.deep>20,'深水回归覆盖不足 '+JSON.stringify(audit));
    assert(audit.floor>300);
  }
  for(const [name,way] of Object.entries(routes)){
    const n=counts[name]={points:0,blocked:0,eyes:0,steps:0,maxStep:0};
    for(let i=1;i<way.length;i++){
      const [x,y]=way[i-1],dx=way[i][0]-x,dy=way[i][1]-y,len=Math.hypot(dx,dy);
      const samples=Math.ceil(len/.134);
      for(const shift of [-.427,0,.427]){
        let last=null;
        for(let j=0;j<=samples;j++){
          const u=x+dx*j/samples+dy*shift/len,v=y+dy*j/samples-dx*shift/len;
          const base=walk(u,v),z=m.surf(u,v,base+m.step).z;
          if(site===current&&name==='underArch'){
            const high=m.surf(u,v,base+31).z,stat=counts.footing;
            stat.under++;
            if(high>z+7.91)stat.top++;
          }
          const climb=last===null?0:Math.abs(last-z);
          const solid=!Number.isFinite(z)||m.hits(u,v,z);
          const eye=m.wallAt(u,v,z+7.2);
          n.points++;n.maxStep=Math.max(n.maxStep,climb);
          n.blocked+=+solid;n.eyes+=+eye;n.steps+=+(climb>1);
          if((solid||eye||climb>1)&&issues.length<12)issues.push({name,shift,u,v,z,base,solid,eye,climb});
          last=z;
        }
      }
    }
  }
  // 天文台的外部观测位置独立于塔门。圆台半径 2.31 格，盘缘和脚边都需留出净空。
  if(site===current&&bridges[id])assert(counts.footing.top>31,id+' 没有采到足够拱顶');
  if(id==='academy'){
    const z0=D.surfZ(id,15,23);
    const n=counts.instrument={points:0,blocked:0,eyes:0,steps:0,maxStep:0};
    for(let j=0;j<96;j++){
      const a=Math.PI*j/48,u=15+Math.cos(a)*3.05,v=23+Math.sin(a)*3.05;
      const z=m.surf(u,v,z0+.9).z,edge=D.surfZ(id,15+2.31*Math.cos(a),23+2.31*Math.sin(a));
      const gap=Math.abs(edge-z0),solid=m.hits(u,v,z),eye=m.wallAt(u,v,z+7.2);
      n.points++;n.maxStep=Math.max(gap,n.maxStep);
      n.steps+=+(gap>.02);n.blocked+=+solid;n.eyes+=+eye;
      if((gap>.02||!Number.isFinite(z)||solid||eye)&&issues.length<12)issues.push({name:'instrument',u,v,z,gap,solid,eye});
    }
  }
  const {u,v,yaw}=D.spawn(id),z=m.surf(u,v,D.surfZ(id,u,v)+2.1).z;
  const cameras={};
  for(const distance of [0,6,8,11]){
    const pose=m.cam({u,v,z,lv:1},yaw,distance);
    if(!!distance!==(pose.third>=.6)||m.wallAt(...pose.eye))issues.push({distance,pose});
    cameras[distance]=pose;
  }
  return {counts,cameras,issues};
}
function median(rows){
  const m={};
  for(const key of Object.keys(rows[0])){
    const sorted=rows.map(r=>r[key]).sort((a,b)=>a-b),b=(rows.length-1)/2;
    if(Number.isFinite(sorted[0]))m[key]=round((sorted[Math.floor(b)]+sorted[Math.ceil(b)])*.5);
  }
  return m;
}
(async()=>{
  const all=[],bad=[];
  for(const [index,id] of ids.split(',').entries()){
    const record={id,season,current:[],before:[]};
    for(let i=0;i<+rounds;i++){
      const keys=baseline?(index+i)%2?['before','current']:['current','before']:['current'];
      for(const key of keys){
        const site=key==='current'?current:baseline;
        const {grid,metrics}=await build(site,id);
        record[key].push(metrics);
        if(!i&&key==='current'){
          Object.assign(record,inspect(site,id,grid));
          if(record.issues.length)bad.push(id);
        }else if(!i&&key==='before')record.oldCameras=inspect(site,id,grid).cameras;
      }
    }
    record.median={current:median(record.current),before:baseline?median(record.before):null};
    all.push(record);
    fs.writeFileSync(path.join(out,'load.json'),JSON.stringify(all,null,2));
    for(const d of [6,8,11]){
      const poses=Object.fromEntries(all.map(row=>[row.id,{first:row.cameras[0],third:row.cameras[d]}]));
      fs.writeFileSync(path.join(out,'poses-'+d+'.json'),JSON.stringify(poses,null,2));
      if(baseline){
        const old=Object.fromEntries(all.map(row=>[row.id,{first:row.oldCameras[0],third:row.oldCameras[d]}]));
        fs.writeFileSync(path.join(out,'poses-before-'+d+'.json'),JSON.stringify(old,null,2));
      }
    }
    console.log(JSON.stringify({id,counts:record.counts,issues:record.issues.slice(0,1),...record.median}));
  }
  assert.deepEqual(bad,[],'路面高度、净空或第三人称镜头异常，见 load.json');
})().catch(error=>{console.error(error);process.exitCode=1;});
