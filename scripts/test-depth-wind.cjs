// node scripts/test-depth-wind.cjs [输出目录] [--dense|--shots|--studio]。
// 无参数校验正式层高、人体净空、风翼轨道与姿态。--shots 需要加载游戏的光照和整层地形。
'use strict';
require('node:os').setPriority(16);
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const args=process.argv.slice(2),out=args.find(x=>!x.startsWith('--')),dense=args.includes('--dense');
if(out)fs.mkdirSync(out,{recursive:true});
const {hypot,max,min,abs,PI}=Math;
function save(data){
 if(out)fs.writeFileSync(path.join(out,'depth-wind.json'),JSON.stringify(data,null,2));
}
function cpu(){
 const {P,load}=require('./inspect-traveler.cjs')();
 load('fort_city');load('botany');load('depthLand');load('depthRelief');load('depthWind');
 const M=P.g3.Mesh,W=P.DEPTH_WIND,L=P.DEPTH_LAND.level('wind');
 const report={mode:'cpu',peak:0,ceiling:1e3,air:1e3,route:1e3,access:1e3,gate:1e3,clear:1e3,
  points:0,frames:0,stations:[],tracks:0,altitude:1e3,loops:0};
 const lower=(tag,x)=>{report[tag]=min(report[tag],x)};
 const work=L.pins.filter(v=>v.kind==='work');
 const valley=new M();P.DEPTH_ART.build(valley,L);report.valley=valley.m.length/3;
 report.wallSolids=L.solids.length;
 function examine(m,active,label){
  assert.equal(m.p.length,m.n.length);assert.equal(m.p.length,m.c.length);
  assert.equal(m.p.length,m.m.length*3);assert.equal(m.m.length,m.w.length);
  assert.equal(m.pick,0,'拾取未复位');
  const pack={0:0,7800:0,7801:0,7802:0,65536:0};
  const bounds=work.map(()=>({distance:0,z:0}));
  for(let i=0;i<m.p.length;i+=3){
   const j=i/3,pk=m.m[j]>>5;
   const x=m.p[i],y=m.p[i+1],z=m.p[i+2],n=hypot(m.n[i],m.n[i+1],m.n[i+2]);
   if(!Number.isFinite(x+y+z+m.w[j])||!(abs(n-1)<.0021))throw Error(label+' 顶点或法线错误 '+j+' '+[x,y,z,n]);
   const floor=L.ground(x,y),roof=L.roof(x,y);
   if(floor==null||roof==null||z>=roof)throw Error(label+' 超出岩壁/顶 '+[x,y,z,roof]);
   lower('ceiling',roof-z);
   if(!Object.hasOwn(pack,pk))throw Error('未知拾取类别 '+pk);
   pack[pk]++;
   if(!active){
    lower('gate',min(hypot(x-L.start.u,y-L.start.v),hypot(x-L.end.u,y-L.end.v)));
    if(!pk&&z>floor+1.12)lower('route',L.clear(x,y));
    if(pk){
      const a=work[pk-7800],q=bounds[pk-7800];
      q.distance=max(q.distance,hypot(x-a.u,y-a.v));q.z=max(q.z,z-a.z);
    }
   }
   for(const a of work){
     if(z-a.z<.24||z-a.z>7.96)continue;
     // 只有真实人物能挡风。未站人的远端空位可有细沙穿过，固体和模型始终检查。
     if(pk===65536&&active?.at!==a.at)continue;
     const gap=hypot(x-a.u+2.13,y-a.v);
     lower('clear',gap);
     if(gap<.39)throw Error(label+' 操作器件伸进人物 '+[x,y,z,pk,gap]);
   }
  }
  if(!active)report.bounds=bounds;
  report.points+=m.m.length;return pack;
 }
 const mesh=new M(),start=performance.now();
 W.build(mesh,L);
 report.ms=performance.now()-start;
 report.parts=examine(mesh,false,'static');report.static=mesh.m.length/3;
 // 原基础风峡 98k，按 B9-106 预算新增 90–100k 迎风岩脊、旗树群与草甸。通路与身体判据维持。
 assert(report.static<198200&&report.static>70000);
 assert(report.route>=1.75&&report.gate>=9,'通行宽度不足');
 for(const p of work){
   const u=p.u-2.13,v=p.v,z=L.ground(u,v);assert(z!==null&&L.roof(u,v)>z+9);
   assert(report.parts[p.at+7800]>1100,p.name+' 没有真实可见面');
   const own=L.solids.find(q=>q.u===p.u&&q.v===p.v);
   assert(own&&own.r<=1.25);
   for(const q of L.solids){
     if(q===own)continue;
     lower('access',hypot(q.u-u,q.v-v)-q.r);
   }
   report.stations.push({name:p.name,pk:p.at+7800,position:[p.u,p.v,p.z],approach:[u,v,z],body:own});
 }
 assert(report.access>=2,'工作物附近有阻挡');
 const scan=structuredClone({windData:L.windData,solids:L.solids});
 report.bytes=Buffer.byteLength(JSON.stringify(scan));
 const counts=L.solids.length,m=new M();
 W.build(m,L);assert.equal(L.solids.length,counts);assert.equal(m.m.length,mesh.m.length);
 const host={window:{PP:{g3:P.g3,CITY:P.CITY,BOTANY:P.BOTANY}}};
 vm.runInNewContext('('+String(P.geometryModules.depthWind)+')()',host);
 const threaded=host.window.PP.DEPTH_WIND;
 assert(threaded?.dyn,'工作线程构造器不独立');
 const threadedM=new M(),threadedL={...L,solids:L.solids.filter(q=>!q.windFeature)};
 threaded.build(threadedM,threadedL);
 assert.equal(threadedM.m.length,mesh.m.length);
 for(const key of ['p','c','n','m','w']){
   assert(Buffer.from(new Float32Array(threadedM[key]).buffer).equals(Buffer.from(new Float32Array(mesh[key]).buffer)),
     '工作线程生成的器物和前台不一致 '+key);
 }
 assert.equal(JSON.stringify(threadedL.windData),JSON.stringify(scan.windData));
 report.worker=true;Object.assign(L,structuredClone({windData:threadedL.windData,solids:threadedL.solids}));
 const trail=threaded.paths(L);report.tracks=trail.length;
 assert.strictEqual(trail,L.windData.flight,'重建前台时重复计算飞行轨道');
 assert(trail.length>=4,'能容纳翼兽的回旋空间不足');
 for(const track of trail){
   for(const t of [1e3,3600*6,3600*96]){
     const calm=threaded.orbit(track,t,0,0),gale=threaded.orbit(track,t+.016,1,0);
     const gap=hypot(...calm.p.map((x,k)=>x-gale.p[k]));
     report.handoff=max(gap,report.handoff||0);
     assert(gap<.222,'长时间运行后风量变化引发位置跳变');
   }
   let previous;
   for(let i=0;i<(dense?500:120);i++){
     const v=threaded.orbit(track,i*.17,.79,0),[x,y,z]=v.p;
     if(previous)assert(hypot(x-previous[0],y-previous[1],(z-previous[2])*.41)<.81,'翼兽转弯瞬移');
     previous=v.p;
     const h=L.ground(x,y);
     assert(h!=null&&L.edge(x,y)>2.2);
     lower('altitude',z-h);lower('air',L.roof(x,y)-z);
     for(const q of L.solids)if(hypot(x-q.u,y-q.v)<q.r+2.19)lower('air',z-q.z-q.h);
     report.loops++;
   }
 }
 assert(report.air>2.69&&report.altitude>8.719,'翼兽飞行高度不足');
 const {face,touches}=require('./surface-contact.cjs');
 let role;
 function contact(w,p,busy,d,eco,t){
   const u=p.u-2.13,v=p.v,z=L.ground(u,v),q=w.aim(L,p,busy.t,eco,t);
   const anchors=(report.grip??=[]),row=(anchors[p.at]??={at:p.at,low:1e3,high:-1e3,near:1e3,far:0,frames:0});
   const distance=hypot(q[0]-u,q[1]-v);
   row.frames++;row.near=min(row.near,distance);row.far=max(row.far,distance);
   row.low=min(row.low,q[2]-z);row.high=max(row.high,q[2]-z);
   assert(distance>0&&distance<2.12&&q[2]>z,p.name+' 失去握持位置');
   if(L.id==='wind'&&p.at===2)assert(distance<1.1,'手指够不着巢缘的草茎');
   if(L.id==='vortex'&&p.at===1){
     assert.equal(q[2],L.water(q[0],q[1]),'拨水时勺头未碰到水面');
     return;
   }
   const point=face(q.concat(q,q),0);
   // 采样到杆轴内部的指尖允许在杆半径内。镐尖、砂脊和风口石片取实际表面，误差小于 1 毫格。
   const e=L.id==='wind'&&p.at===2?.019:L.id==='wind'&&p.at===1?.018:.001;
   if(p.at===2){
     // 这根草纤只在真实主角捏住时从窝沿抽出。第二份装饰草绳会与之错位。
     role??=require('./depth-pose-fixture.cjs')();
     const {a}=role.pose('cat','weave',busy.t,{stamp:t}),m=new role.P.g3.Mesh(),target=a.depthGrip?.target;
     assert(a.fieldTool?.tool==='thread'&&a.fieldTool.tipGap<.001,'没有捏紧草纤');
     assert(target&&hypot(...target.map((n,i)=>n-q[i]))<.001,'控制器与场景取样不一致');
     role.P.DEPTH_HANDS.draw(m,a);
     const tie=w.tie(p),root=face(tie.concat(tie,tie),0);
     function near(mesh,point,pick=0){
       for(let j=0;j<mesh.p.length;j+=9){
         if(pick&&(mesh.m[j/3]>>5)!==pick)continue;
         if(touches(face(mesh.p,j),point,e))return true;
       }
       return false;
     }
     assert(near(m,point),'主角指间草纤错位');
     assert(near(m,root),'手中的草纤没有伸到窝沿');
     assert(near(mesh,root,7802)||near(d,root,7802),'草纤末端未触及真实巢材');
     row.fibres=(row.fibres||0)+1;
     return;
   }
   for(let j=0;j<d.p.length;j+=9){
     if((d.m[j/3]>>5)!==7800+p.at)continue;
     if(touches(face(d.p,j),point,e))return;
   }
   throw Error(p.name+' 手部目标偏离实物 '+JSON.stringify({q,u,v,z,t,frame:busy.t,eco}));
 }
 const cycles=dense?42:8,measure=[];
 let render=performance.now();
 for(const p of L.pins)for(let j=0;j<=cycles;j++){
   const u=p.u-(p.kind==='work'?2.13:0),v=p.v,z=L.ground(u,v),eye=[u,v,z+5.06],t=j*8.35/cycles;
   const f=j/cycles,busy=p.kind==='work'?{at:p.at,u:p.u,v:p.v,z:p.z,t:f}:null;
   const eco={fauna:1,wind:f,bloom:.936,cover:.37,shelter:1-f,channel:f*.48,pollen:f};
   const d=new M(),from=performance.now();
   threaded.dyn(d,L,{eye,t,eco,work:busy,player:{u,v,z}});
   measure.push(performance.now()-from);
   const counts=examine(d,busy||true,p.name+' '+j);
   if(busy)assert(counts[7800+p.at]>0);
   if(busy&&f>=.27&&f<=.76)contact(threaded,p,busy,d,eco,t);
   report.frames++;report.peak=max(report.peak,d.m.length/3);
 }
 assert(report.peak<=2600,'动态预算超出');
 report.elapsed=performance.now()-render;report.p95=measure.sort((a,b)=>a-b)[Math.floor(measure.length*.95)];
 // 风口挪前挪后的石片、全部穗秆和窝心的连接。把顶点转成本处地面的相对高度，
 // 再按真实三角面检查接触，飞行粒子不参加。图形误差阈值 0.004 格。
 if(dense){
   const {detached}=require('./surface-contact.cjs');
   report.support=[];
   for(const p of work){
     const pick=obj=>{
       const a=[];
       for(let j=0;j<obj.p.length;j+=3){
         if((obj.m[j/3]>>5)!==7800+p.at)continue;
         const x=obj.p[j],y=obj.p[j+1],z=obj.p[j+2];
         a.push(x-p.u,y-p.v,z-L.ground(x,y));
       }
       return a;
     };
     const ground=pick(mesh);
     for(const channel of (p.at===0?[0,1]:[0])){
       const d=new M();
       threaded.dyn(d,L,{t:2.74,eye:[p.u-2.2,p.v,p.z+5.12],
         eco:{wind:.442,channel,cover:.7,bloom:.6,shelter:.68,fauna:.72}});
       const live=pick(d),all=ground.concat(live);
       const free=detached(all,.004);
       report.support.push({at:p.at,channel,base:ground.length/9,live:live.length/9,loose:free.length});
       assert.equal(free.length,0,p.name+' 孤立面 '+JSON.stringify(free.slice(0,6)));
     }
   }
 }
 report.pass=true;save(report);console.log(JSON.stringify(report));
}
async function shots(){
 assert(out,'请指定实拍目录');
 const {runPlaytest}=require('./playtest-browser.cjs');
 const studio=args.includes('--studio'),width=1056,height=676;
 const wanted=args.find(x=>x.startsWith('--views='))?.slice(8).split(/[\s,]+/);
 const report={mode:studio?'器物试光，仅用实测地面和器物，不作为整层交互证明':'整层实景机位，不代替实走',shots:[]};
 return runPlaytest(async page=>{
   if(studio&&!(await page.evaluate(()=>!!PP.DEPTH_WIND)))await page.addScriptTag({url:new URL('js/depthWind.js',page.url()).href});
   const result=await page.evaluate(async({studio,w,h})=>{
     const G=PP.g3,W=PP.DEPTH_WIND,A=PP.DEPTH_ART,L=PP.DEPTH_LAND.level('wind');
     if(!W||!studio&&!A)throw Error('鸣风峡或整层环境没有载入');
     if(!G.init()||studio&&!await G.fullWorld())throw Error('完整材质失败');
     if(!studio)G.warmDepth();
     const gl=G.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
     const m=new G.Mesh(),K=2.83/1.155,point=(u,v,dz=0)=>[u,v,L.ground(u,v)+dz];
     if(studio){
       for(let i=0;i<L.nx-1;i++)for(let j=0;j<L.ny-1;j++){
         const x=L.xmin+i*L.step,y=L.ymin+j*L.step,s=L.step;
         if([L.edge(x,y),L.edge(x+s,y),L.edge(x,y+s),L.edge(x+s,y+s)].some(a=>a<0))continue;
         m.quad(point(x,y),point(x+s,y),point(x+s,y+s),point(x,y+s),'#81775e',G.MAT.rock);
       }
     }else A.build(m,L);
     W.build(m,L);if(!studio)PP.DEPTH_AIR?.build(m,L);
     const mesh=G.upload(m),views={};
     const work=L.pins.filter(p=>p.kind==='work');
     for(let i=0;i<3;i++){
       const {u,v,z}=work[i],name=['vent','grain','nest'][i],focus=[u,v,z+[2.42,2.76,2.97][i]];
       views[name]=[point(u-2.13,v,5.17),focus,1.073,1.98,i,.21];
       views[name+'-active']=[point(u-2.13,v,5.17),focus,1.073,2.76,i,.74];
       views[name+'-close']=[point(u-1.784,v-.831,3.873),focus,.803,3.34,i,.48];
       views[name+'-slope']=[point(u-7.15,v-2.14,5.044),focus,1.18,2.4,i,.035];
     }
     const pin=i=>L.pins[i];
     for(const [name,k,a] of [['arrive',0,1.105],['birds',4,-1.688],['rocks',5,.706],['side',6,2.379],['way',8,.72],['stairs',10,-1.851]]){
       const {u,v,z}=pin(k);views[name]=[point(u,v,5.134),[u+10*Math.cos(a),v+10*Math.sin(a),z+4.219],1.097,4.731];
     }
     const first=L.windData.flag[2],pipes=L.windData.pipes[2],crag=L.windData.crags?.[2];
     if(crag){
       const [x,y,z]=crag,dir=Math.atan2(L.edge(x,y+.47)-L.edge(x,y-.47),L.edge(x+.47,y)-L.edge(x-.47,y));
       views.crag=[point(x+5.018*Math.cos(dir),y+5.018*Math.sin(dir),4.91),[x,y,z+2.13],1.079,4.49];
     }
     if(first)views.tree=[point(first[0]-5.272,first[1]+1,5.161),[first[0]-1,first[1],first[2]+5],1.31,5];
     if(pipes)views.flute=[point(pipes[0]-4.726,pipes[1]+1,4.461),[pipes[0],pipes[1],pipes[2]+3.383],1.093,4.6];
     const tr=W.paths(L)[2];
     if(tr){
       const {p,head}=W.orbit(tr,1.007,.665,0);
       views.wing=[[p[0]+2.53*Math.cos(head-.827),p[1]+2.53*Math.sin(head-.827),p[2]+1.234],p,.844,1.007];
     }
     PP.worldTime.flush();
     const stage=PP.DEPTH_ECO.read('wind');
     window.windPhoto=name=>{
       const [eye,target,fov,t,at,progress]=views[name],d=new G.Mesh();
       const fp={eye,fov,third:0,yaw:Math.atan2(target[1]-eye[1],target[0]-eye[0]),
         pitch:Math.atan2(target[2]-eye[2],K*Math.hypot(target[0]-eye[0],target[1]-eye[1]))};
       const area=work[at];
       const eco=name==='wing'?{...stage,wind:.665}:stage;
       const o={eye,t,eco,player:{u:eye[0],v:eye[1],z:L.ground(eye[0],eye[1])},work:area?{...area,t:progress}:null};
       if(!studio)A.dyn?.(d,L,o);
       const from=performance.now(),before=d.m.length;
       W.dyn(d,L,o);
       const geometryMs=performance.now()-from,own=(d.m.length-before)/3;
       if(!studio)PP.DEPTH_AIR?.dyn?.(d,L,o);
       const obj=d.m.length?G.upload(d):null;
       const opts={fp,w,h,k:1,ox:0,oy:0,time:t,msaa:true,immersed:false,vox:false,fullMesh:false,preDepth:true,
         bulbs:[],center:[eye[0],eye[1],eye[2]],radius:50,contactShadows:true,lake:[0,0,0,-900],
         lit:0,sun:[-.45,.315,.835],sunCol:[.932,.852,.719],sky:[.484,.529,.577],gnd:[.319,.306,.287]};
       if(!studio)PP.DEPTH_LIGHT.apply(opts,L,o.player,eco);
       const frame=G.draw(obj?[mesh,obj]:[mesh],opts),jpg=frame.toDataURL('image/jpeg',.966).split(',')[1];
       if(obj)G.release(obj);
       return {jpg,eye,target,t,err:gl.getError(),dyn:d.p.length/9,own,geometryMs};
     };
     return {device:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),eco:stage,static:m.p.length/9,names:Object.keys(views)};
   },{studio,w:width,h:height});
   Object.assign(report,result);
   for(const name of wanted||result.names){
     if(!result.names.includes(name))throw Error('镜头无效 '+name+' '+result.names.join('|'));
     const {jpg,...frame}=await page.evaluate(name=>windPhoto(name),name);assert.equal(frame.err,0);
     fs.writeFileSync(path.join(out,name+'.jpg'),Buffer.from(jpg,'base64'));
     report.shots.push({name,...frame});save(report);
   }
   return {frames:report.shots.length,renderer:report.device};
 },{nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width,height},setup:page=>{page.setDefaultTimeout(120000);return page.addInitScript(()=>window.requestAnimationFrame=()=>0)}});
}
if(args.includes('--shots')||args.includes('--studio'))shots().catch(e=>{console.error(e);process.exitCode=1;});
else cpu();
