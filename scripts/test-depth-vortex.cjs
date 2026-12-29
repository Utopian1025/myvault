// node scripts/test-depth-vortex.cjs [输出目录] [--dense|--shots|--studio]。
// 无参数校验正式层高、人体净空、潜游轨道与姿态。--shots 需要加载游戏的光照和整层地形。
'use strict';
require('node:os').setPriority(16);
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const args=process.argv.slice(2),out=args.find(x=>!x.startsWith('--')),dense=args.includes('--dense');
if(out)fs.mkdirSync(out,{recursive:true});
const {hypot,max,min,abs,PI,sin,cos}=Math;
function save(data){
 if(out)fs.writeFileSync(path.join(out,'depth-vortex.json'),JSON.stringify(data,null,2));
}
function cpu(){
 const {P,load}=require('./inspect-traveler.cjs')();
 load('fort_city');load('botany');load('depthLand');load('depthRelief');load('depthVortex');load('depthCraft');load('depthAir');
 const M=P.g3.Mesh,W=P.DEPTH_VORTEX,L=P.DEPTH_LAND.level('vortex');
 const report={mode:'cpu',peak:0,ceiling:1e3,end:1e3,route:1e3,access:1e3,gate:1e3,clear:1e3,water:1e3,bed:1e3,
  points:0,frames:0,stations:[],tracks:0,clearSwim:1e3,loops:0};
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
    lower('gate',hypot(x-L.start.u,y-L.start.v));
    if(z>floor+.52&&z<floor+8.74)lower('end',hypot(x-L.end.u,y-L.end.v));
    if(!pk&&z>floor+1.16&&z<floor+8.74)lower('route',L.clear(x,y));
    if(pk){
      const a=work[pk-7800],q=bounds[pk-7800];
      q.distance=max(q.distance,hypot(x-a.u,y-a.v));q.z=max(q.z,z-a.z);
    }
   }
   for(const a of work){
     if(z-a.z<.24||z-a.z>7.96)continue;
     // 只有真实人物能挡住飘来的气泡，空位仍检查固体与模型。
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
 // 旧层和八处鱼道维持原预算。新增化石、滤羽与公用岩层合在一起再验整层。
 const parts=L.vortexData.stats;
 assert(parts.core<=125000&&parts.core>80000);
 assert.equal(parts.total,report.static);assert.equal(parts.core+parts.whorls+parts.vents+parts.mussels+parts.ribbons+parts.patina,report.static);
 const extra=new M(),scene={...L,solids:L.solids.slice(),marks:(L.marks||[]).slice()};
 P.DEPTH_CRAFT.build(extra,scene);
 const ridge=extra.m.length;
 P.DEPTH_AIR.build(extra,scene);
 if(dense)report.ledges=require('./depth-ledge-contact.cjs')(scene,extra,ridge);
 report.scene=report.static+report.valley+extra.m.length/3;
 report.reaches={...parts,fossils:L.vortexData.fossils.length,towers:L.vortexData.vents.length,
   live:L.vortexData.vents.filter(v=>v.live).length,fringing:L.vortexData.fringing,peak:0,corePeak:0,roots:0};
 assert(report.reaches.fringing.length===L.sheets.length&&report.reaches.fringing.every(n=>n>0),'水缘缺少着床的新钙壳');
 assert(parts.whorls+parts.vents<=42600&&report.scene<=313000,'全层面数 '+report.scene);
 assert(report.reaches.fossils>16&&report.reaches.towers>32&&report.reaches.live>20);
 for(const s of L.vortexData.vents){
   const stone=L.solids.find(q=>q.vortex&&q.u===s.x&&q.v===s.y);
   assert(stone&&stone.r>s.radius,'钙塔缺碰撞');
   assert(L.clear(s.x,s.y)-stone.r>1.75,'塔根侵入中线');
   for(const q of L.vortexData.lanes)assert(hypot(s.x-q.x,s.y-q.y)>q.r+stone.r+1.27,'挡鱼道');
 }
 const P0=mesh.p;
 // 原先两个同名函数让冷凝丝在模型里叠了四份，而且挤掉了远景的晶幕。
 // 按每片三角形的三个真实顶点检查已有主体和末端丝幕，只比较同向全等面。
 const firstFan=P0.length-parts.patina*9,strandStart=firstFan-parts.ribbons*9;
 const signatures=new Set(),startX=new Set();
 for(let j=strandStart;j<firstFan;j+=9){
   const key=P0.slice(j,j+9).join('/');
   assert(!signatures.has(key),'丝幕内部重叠 '+j);
   signatures.add(key);startX.add(P0[j]);
 }
 for(let j=0;j<strandStart;j+=9)if(startX.has(P0[j]))
   assert(!signatures.has(P0.slice(j,j+9).join('/')),'丝幕提前重复 '+j);
 report.reaches.unique=signatures.size;
 // 透石廊的浅滩应能从两面过来，在廊前看到对岸。旧的固定机位曾正好落入一只钙塔。
 const pin=L.pins[6];
 for(const q of L.vortexData.vents)
   assert(abs(q.x-pin.u)>q.radius+1.06||abs(q.y-pin.v)>q.radius+6.31,'透石廊被钙塔挡住');
 const fixture={window:{PP:{g3:P.g3,DEPTH_LAND:P.DEPTH_LAND}}};
 const beadSource=String(P.geometryModules.depthVortex).replace('P.DEPTH_VORTEX={','P.DEPTH_VORTEX={pendant,');
 vm.runInNewContext('('+beadSource+')()',fixture);
 const test=report.drops={chimes:0,pulses:0,tip:0,impact:0,skin:0,nearest:1e3};
 for(const chime of L.vortexData.chimes){
   const {i,tip,contact}=chime;
   test.chimes++;
   assert(tip[0]===contact[0]&&tip[1]===contact[1]&&tip[2]-contact[2]===chime.depth);
   let source=false,basin=false;
   for(let j=0;j<9*parts.core;j+=3){
     if(P0[j]!==tip[0]||P0[j+1]!==tip[1])continue;
     if(abs(P0[j+2]-tip[2])<1.e-7)source=true;
     if(abs(P0[j+2]-contact[2])<1.e-7)basin=true;
   }
   assert(source&&basin,'钟丝和水面不在同一垂线 '+i);
   for(const wet of [.05,.36,1]){
     const {period,hold,duration}=W.falling(chime,0,wet),t=period*2-i*.573+hold;
     const start=W.falling(chime,t,wet);
     test.tip=max(test.tip,abs(start.p[2]+start.r*start.height*2.83/1.155-tip[2]));
     let last=0;
     for(let j=0;j<=96;j++){
       const q=W.falling(chime,t+j*duration/96,wet);
       assert(q.p[2]>contact[2]-.00001&&q.p[2]<tip[2]&&q.travel>=last);
       assert(j===96||q.level===0,'水珠触水前已有波纹');
       if(j===96)test.impact=max(test.impact,abs(q.p[2]-q.r*q.height*2.83/1.155-contact[2]));
       if(j%4===0){
         const actual=new M();fixture.window.PP.DEPTH_VORTEX.pendant(actual,q,i);
         const low=actual.p.filter((_,j)=>j%3===2);
         assert(low.every(Number.isFinite)&&low.length>401,'掉落的水珠没有完整外形');
         const start=tip[2]-max(...low),stop=min(...low)-contact[2];
         if(j===0)test.tip=max(test.tip,abs(start));
         if(j===96)test.impact=max(test.impact,abs(stop));
         if(j>0&&j<96)test.nearest=min(test.nearest,start,stop);
         assert(start>-1e-7&&stop>-1e-7,'飞行中的水滴越过钟芯或水面');
         test.skin+=low.length;
       }
       last=q.travel;test.pulses++;
     }
     assert(W.falling(chime,t+duration+.123,wet).level>0);
   }
 }
 assert(test.chimes>=4&&test.tip<1e-5&&test.impact<1e-5,'水滴接触误差 '+JSON.stringify(test));
 // 附着生物必须来自主体模型表面，查的范围止于添加新壳之前，不能由它自己证明站稳。
 const groups=report.reaches.beads=[0,0,0,0],found=new Map(),ribStart=9*(report.static-parts.ribbons-parts.patina),extraStart=ribStart-9*parts.mussels;
 assert(!L.vortexData.wetSites);
 assert(parts.mussels>0&&parts.ribbons>0&&parts.mussels+parts.ribbons<=4500,'增补面数 '+(parts.mussels+parts.ribbons));
 const claim=report.reaches.silk={rays:0,gap:0,head:1e3,anchors:L.vortexData.ribbons.length};
 claim.clusters=claim.anchors/9;claim.strands=L.vortexData.streamers;
 assert(parts.ribbons===13*claim.strands+claim.anchors&&claim.clusters>=5&&claim.strands>=14);
 // 沿倒垂丝尖向上扫实际封顶三角面，检查挂点没有落在开口或光井。
 for(const [s,x,y,z] of L.vortexData.ribbons){
   let gap=Infinity;
   const p=valley.p;
   for(let k=0;k<p.length;k+=9){
     if(valley.w[k/3]!==-992||x<min(p[k],p[k+3],p[k+6])||x>max(p[k],p[k+3],p[k+6])||
        y<min(p[k+1],p[k+4],p[k+7])||y>max(p[k+1],p[k+4],p[k+7]))continue;
     const dx=x-p[k],dy=y-p[k+1],a=p[k+3]-p[k],b=p[k+4]-p[k+1],c=p[k+6]-p[k],d=p[k+7]-p[k+1],det=a*d-b*c;
     if(abs(det)<1e-11)continue;
     const u=(dx*d-c*dy)/det,v=(a*dy-b*dx)/det;
     if(u<0||v<0||u+v>1)continue;
     const height=p[k+2]+u*(p[k+5]-p[k+2])+v*(p[k+8]-p[k+2]);
     gap=min(gap,abs(height-z));
   }
   claim.rays++;claim.gap=max(claim.gap,gap);
   assert(gap<.005,'冷凝丝悬在岩顶下方 '+[s,x,y,z,gap]);
 }
 for(let j=ribStart;j<firstFan;j+=3){
    const x=P0[j],y=P0[j+1];
    const g=max(L.ground(x,y),L.water(x,y)??-1e4);
    claim.head=min(claim.head,P0[j+2]-g);
 }
 const fans=report.reaches.fronds={counts:[0,0,0],height:0,gap:0};
 const marks=new Set();
 for(const [kind,x,y,z,u,v,w,t0,begin,end] of L.vortexData.flutes){
   fans.counts[kind]++;
   assert(begin>=firstFan&&end<=P0.length&&end>begin);
   const gap=hypot(P0[begin]-x-(u-x)*t0,P0[begin+1]-y-(v-y)*t0,P0[begin+2]-z-(w-z)*t0);
   fans.gap=max(fans.gap,gap);
   marks.add([x,y,z].join('/'));marks.add([u,v,w].join('/'));
   for(let j=begin;j<end;j+=3){
     const h=P0[j+2]-L.ground(P0[j],P0[j+1]);
     fans.height=max(h,fans.height);
   }
 }
 const xs=new Set([...marks].map(k=>Number(k.split('/')[0])));
 for(let i=0;i<9*parts.core;i+=3)if(xs.has(P0[i]))marks.delete(P0.slice(i,i+3).join('/'));
 assert.equal(marks.size,0,'岩岸未共用石拱的实际边');
 assert(fans.height<2.28&&fans.gap<1.e-7&&fans.counts[0]>0&&fans.counts[1]>0&&fans.counts[2]>0,'附壳根面 '+JSON.stringify(fans));
 assert(parts.patina===71*L.vortexData.flutes.length&&parts.patina<=3100,'近岸附壳 '+parts.patina);
 assert(claim.head>9.76,'冷凝丝最低端侵入游泳净空 '+claim.head);
 for(const [kind,x,y,z] of L.vortexData.beads){
   if(kind===0){
     const tide=L.water(x,y);assert(tide!=null&&z<=tide-.05,'拱上活贝脱离水体 '+[x,y,z,tide]);
     report.reaches.tideCover=min(report.reaches.tideCover??Infinity,tide-z);
   }
   const row=found.get(x)||[];
   row.push({kind,y,z,inside:false,join:false});found.set(x,row);
 }
 for(let j=0;j<ribStart;j+=3){
   const row=found.get(P0[j]);if(!row)continue;
   for(const q of row)if(P0[j+1]===q.y&&P0[j+2]===q.z)q[j<extraStart?'inside':'join']=true;
 }
 for(const rows of found.values())for(const q of rows){
   assert(q.inside&&q.join,'珠贝根脚没有落回矿层');
   groups[q.kind]++;
 }
 assert(groups.every(n=>n>=2),'矿肋、石盂、钙塔、水岸的珠贝有缺位 '+groups.join(','));
 assert.equal(parts.mussels,52*groups[0]+46*(groups[1]+groups[2]+groups[3]));
 const surface=new Set();
 for(let j=9*(parts.core+parts.whorls);j<extraStart;j+=3)surface.add(P0.slice(j,j+3).join(','));
 for(const s of L.vortexData.vents)for(const q of s.quills){
   assert(surface.has(q.join(',')),'滤羽未长在实际壳缘');report.reaches.roots++;
 }
 assert.equal(report.reaches.roots,report.reaches.live*3);
 assert(report.route>=1.75&&report.gate>=9&&report.end>=3.8,'通行宽度不足');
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
 const scan=structuredClone({vortexData:L.vortexData,solids:L.solids});
 report.bytes=Buffer.byteLength(JSON.stringify(scan));
 const counts=L.solids.length,m=new M();
 // 同一套构造器第二次运行时截取原始控制环。对照产出的三角面和无探针的完整构造，
 // 确认所有沉积壳从原肋起、在实地消失，不能用水平基准面代替脚下的斜地。
 const knees=[],spires=[],arches=[];
 const checkSeed=String(P.geometryModules.depthVortex);
 const hooks=checkSeed.replace('sheet(m,rings,M.rock,true,true);m.sway=mark;',
   'knees.push({p,base,inner,rings,at:m.m.length});sheet(m,rings,M.rock,true,true);m.sway=mark;')
   .replace('sheet(m,rib,M.rock,true);','arches.push({rib,at:m.m.length});sheet(m,rib,M.rock,true);')
   .replace('lid(m,rim,top,tint(hi,sap,','spires.push({p,r,h,rows,top,band});lid(m,rim,top,tint(hi,sap,');
 const view={window:{PP:{...P,geometryModules:{}}},knees,spires,arches};
 vm.runInNewContext('('+hooks+')()',view);
 view.window.PP.DEPTH_VORTEX.build(m,L);assert.equal(L.solids.length,counts);assert.equal(m.m.length,mesh.m.length);
 const forms=report.pillars={feet:knees.length,contacts:0,gap:0,outerRaise:0,softMin:1e3,
   roots:0,needles:spires.length,needleMin:1e3,needleMax:0,needleFlare:0};
 const delta3=(q,v)=>[q[0]-v[0],q[1]-v[1],q[2]-v[2]];
 const edgeGap=(q,a,b)=>{
   const x=delta3(b,a),y=delta3(q,a),prod=(v,w)=>v[0]*w[0]+v[1]*w[1]+v[2]*w[2];
   const t=min(1,max(0,prod(x,y)/prod(x,x)));
   return hypot(...x.map((v,i)=>t*v-y[i]));
 };
 // 拱腹必须留出站起、转身和跳跃空间。实测所有越过路中的控制点，
 // 若大段下缘同高，会重新出现横跨整条路的锯直线。
 const throat=report.throat={count:arches.length,samples:0,min:1e3,repeat:0,range:[]};
 for(const {rib,at} of arches){
   const faces=(rib.length-1)*rib[0].length*2;
   const real=new Set();
   for(let j=3*at;j<3*at+9*faces;j+=3)real.add(mesh.p.slice(j,j+3).join(','));
   const low=new Map();
   for(const row of rib.slice(2,-2))for(const {p} of row){
     if(L.clear(...p)>=2.067)continue;
     const h=p[2]-L.ground(p[0],p[1]);
     assert(real.has(p.join(',')),'拱腹测到未渲染的控制点');
     const level=Math.round(h*1000);
     low.set(level,(low.get(level)||0)+1);
     throat.min=min(throat.min,h);throat.samples++;
   }
   if(low.size)throat.range.push((max(...low.keys())-min(...low.keys()))*.001);
   throat.repeat=max(throat.repeat,0,...low.values());
 }
 assert(throat.count===4&&throat.samples>16&&throat.min>=9.28&&throat.repeat<6,'拱腹净空或平削 '+JSON.stringify(throat));
 for(const {p,base,inner,rings,at} of knees){
   const foot=L.solids.find(q=>q.vortex&&q.u===p[0]&&q.v===p[1]&&q.r>1.89);
   assert(foot,'拱脚失去落位');
   const count=base.length;
   const first=at*3,last=first+count*(rings.length-1)*18;
   const actual=new Set();
   for(let a=first;a<last;a+=3){
     const v=m.p.slice(a,a+3),same=mesh.p.slice(a,a+3);
     assert(v.every((q,j)=>q===same[j]),'连续两次实面不符');
     actual.add(v.join(','));
   }
   for(let j=0;j<count;j++){
     const q=rings[0][j].p,a=base[j].p,b=inner[j].p;
     const z=ring=>ring[2]-L.ground(ring[0],ring[1]);
     forms.gap=max(forms.gap,edgeGap(q,a,b));forms.contacts++;
     for(const ring of rings){
       const v=ring[j].p;
       assert(actual.has(v.join(',')),'缺拱脚表面');
       if(hypot(v[0]-p[0],v[1]-p[1])>foot.r+.005)forms.outerRaise=max(forms.outerRaise,z(v));
     }
     const outer=rings.at(-1)[j].p;
     forms.softMin=min(forms.softMin,-z(outer));
   }
 }
 assert(forms.feet===8&&forms.contacts===112&&forms.gap<1e-6&&forms.softMin>.024,'拱脚接缝 '+JSON.stringify(forms));
 assert(forms.outerRaise<.214,'石屑伸进脚边 '+JSON.stringify(forms));
 for(const {p,r,h,rows,top} of spires){
   const rock=L.solids.find(q=>q.vortex&&q.u===p[0]&&q.v===p[1]);
   assert(rock,'新生石笋缺通行限界');
   for(const row of rows)for(const {p:v} of row){
     const distance=hypot(v[0]-p[0],v[1]-p[1]);
     assert(distance<=rock.r+.00001,'矿柱超出碰撞半径');
     if(row===rows[0]){
       forms.roots++;
       assert(v[2]<=L.ground(v[0],v[1])-.084,'矿柱浮脚');
     }
     forms.needleFlare=max(forms.needleFlare,distance/r);
   }
   forms.needleMin=min(forms.needleMin,(top[2]-p[2])/h);
   forms.needleMax=max(forms.needleMax,(top[2]-p[2])/h);
 }
 assert(forms.roots>240&&forms.needleFlare>1&&forms.needleMax-forms.needleMin>.184,'矿柱轮廓异常 '+JSON.stringify(forms));
 const host={window:{PP:{g3:P.g3,DEPTH_LAND:P.DEPTH_LAND,CITY:P.CITY,BOTANY:P.BOTANY}}};
 vm.runInNewContext('('+String(P.geometryModules.depthVortex)+')()',host);
 const threaded=host.window.PP.DEPTH_VORTEX;
 assert(threaded?.dyn,'工作线程构造器不独立');
 const threadedM=new M(),threadedL={...L,solids:L.solids.filter(q=>!q.vortex)};
 threaded.build(threadedM,threadedL);
 assert.equal(threadedM.m.length,mesh.m.length);
 for(const key of ['p','c','n','m','w']){
   assert(Buffer.from(new Float32Array(threadedM[key]).buffer).equals(Buffer.from(new Float32Array(mesh[key]).buffer)),
     '工作线程生成的器物和前台不一致 '+key);
 }
 assert.equal(JSON.stringify(threadedL.vortexData),JSON.stringify(scan.vortexData));
 report.worker=true;Object.assign(L,structuredClone({vortexData:threadedL.vortexData,solids:threadedL.solids}));
 const lanes=L.vortexData.lanes;
 report.tracks=lanes.length;
 assert.equal(lanes.length,L.sheets.length,'部分有明水的池子没有游道');
 assert(lanes.length>=8,'七层实景水道过少');
 for(const l of lanes){
   const water=L.sheets[l.id].z;
   const r={offset:0,bed:1e3,water:1e3,body:1e3,clear:1e3,turns:0};
   (report.lanes??=[]).push({...l,measure:r});
   if(l.basin){
     const rim=L.solids.find(x=>x.u===l.x&&x.v===l.y&&x.vortex);
     assert(rim&&rim.r>l.r+.45&&rim.z+rim.h>water,'浅池幼体的矿环缺失');
   }
   for(const t of [1e3,3600*6,3600*96]){
     const calm=threaded.swim(l,t,0),surge=threaded.swim(l,t+.016,1);
     const gap=hypot(...calm.p.map((x,k)=>x-surge.p[k]));
     report.handoff=max(gap,report.handoff||0);
     assert(gap<.289,'长时间运行后涡速变化引发位置跳变');
   }
   // 网格触底边界是双线性采样。按数百次游动和人在浅岸往返的过程检查身体包络。
   const steps=dense?564:132;
   let previous;
   for(let i=0;i<steps;i++){
     const t=i*.143,near=2.177+5.817*sin(t*.42),heading=i*.0582;
     const range=max(.001,l.r+near),u=l.x+range*Math.cos(heading),v=l.y+range*Math.sin(heading);
     const player={u,v,z:max(L.ground(u,v)??water,water-4.36)};
     for(const second of [0,1]){
       const {p:[x,y,z],size,head,dive}=threaded.swim(l,t,.94,player,second);
       if(second&&(dive>.44||l.r<1.241))continue;
       if(!second){
         if(previous)assert(hypot(x-previous[0],y-previous[1],(z-previous[2])*.41)<1.09,'游鱼转弯瞬移');
         previous=[x,y,z];
       }
       const X=Math.cos(head),Y=Math.sin(head);
       // 头须、尾尖和鳍缘在图形测试时另取真正顶点。这里用保守的转体包络覆盖时刻之间的位置。
       for(const [a,b,h] of [[-.91,.18,.36],[-.91,-.18,.36],[.62,.2,.36],[.62,-.2,.36],
          [-.38,.78,.89],[-.38,-.78,.89],[0,0,.576]]){
         const q=x+size*(a*X-b*Y),s=y+size*(a*Y+b*X),g=L.ground(q,s);
         if(g==null||L.water(q,s)!==water)throw Error('错投到了水边 '+[l.id,q,s,g,water]);
         r.bed=min(r.bed,z-size*h-g);r.water=min(r.water,water-z-size*h);
         if(!l.basin){
           const d=hypot(q-u,s-v);
           if(d<.83)r.body=min(r.body,player.z-z-size*h);
           if(z+size*h>=player.z)r.clear=min(r.clear,d);
         }
         report.loops++;
       }
       r.turns++;
     }
   }
   lower('bed',r.bed);lower('water',r.water);lower('clearSwim',r.clear);
   assert(r.bed>.074&&r.water>.076,'游鱼露水或入岩 '+l.id+' '+JSON.stringify(r));
   assert(l.basin||r.body>.217,'玩家游到过近 '+l.id+' '+JSON.stringify(r));
 }
 const {face,touches}=require('./surface-contact.cjs');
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
   const eco={fauna:1,eddy:f,wind:f,bloom:.936,glow:1,wet:1,cover:.37,shelter:1-f,channel:f*.48,pollen:f};
   const d=new M(),from=performance.now();
   threaded.dyn(d,L,{eye,t,eco,work:busy,player:{u,v,z}});
   measure.push(performance.now()-from);
   const counts=examine(d,busy||true,p.name+' '+j);
   const core=new M();
   threaded.dyn(core,{...L,vortexData:{...L.vortexData,vents:[]}},{eye,t,eco,work:busy,player:{u,v,z}});
   report.reaches.corePeak=max(report.reaches.corePeak,core.m.length/3);
   report.reaches.peak=max(report.reaches.peak,(d.m.length-core.m.length)/3);
   if(busy)assert(counts[7800+p.at]>0);
   if(busy&&f>=.27&&f<=.76)contact(threaded,p,busy,d,eco,t);
   report.frames++;report.peak=max(report.peak,d.m.length/3);
 }
 assert(report.reaches.corePeak<=2600,'原动态预算超出');
 assert(report.reaches.peak>0&&report.reaches.peak<=1600&&report.peak<=4200,'动态预算超出或滤羽丢失');
 report.elapsed=performance.now()-render;report.p95=measure.sort((a,b)=>a-b)[Math.floor(measure.length*.95)];
 // 泉缝、滤食扇和沉砂。把顶点转成本处地面的相对高度，
 // 再按真实三角面检查接触，浮游物不参加。图形误差阈值 0.004 格。
 if(dense){
   // 逐三角复查壳内小鱼、主鱼和伴游鱼。锥塔和潮间植被都给它们留了空间，仍以实际摆尾和翅尖为准。
   const {face,touches}=require('./surface-contact.cjs');
   const check=report.fins={samples:0,points:0,triangles:0,body:1e3,bottom:1e3,surface:1e3,trials:0};
   const probe={window:{PP:{g3:P.g3,DEPTH_LAND:P.DEPTH_LAND,CITY:P.CITY,BOTANY:P.BOTANY}}};
   const src=String(P.geometryModules.depthVortex).replace('P.DEPTH_VORTEX={', 'P.DEPTH_VORTEX={swimmer,breath,skimWake,');
   vm.runInNewContext('('+src+')()',probe);
   const inspect=probe.window.PP.DEPTH_VORTEX;
   // 水勺约 .276～.739 贴水。弧纹顶点跟随勺口，既不能越出浅水，也不能悬在水面上。
   const wake=report.wake={frames:0,visible:0,points:0,peak:0,rad:0,height:0};
   const skim=work.find(p=>p.at===1);
   for(let j=0;j<=384;j++){
     const m=new M(),t=j/384,q=inspect.aim(L,skim,t);
     inspect.skimWake(m,L,skim,t,{});
     wake.frames++;
     wake.peak=max(wake.peak,m.m.length/3);
     if(t<.276||t>.739)assert(!m.p.length,'未碰水已有波纹');
     if(t>=.31&&t<=.71)assert(m.p.length>0,'拨开浮游群时失去水迹');
     if(m.p.length)wake.visible++;
     for(let i=0;i<m.p.length;i+=3){
       const x=m.p[i],y=m.p[i+1],z=m.p[i+2],h=L.water(x,y);
       assert(h!=null&&h===q[2]&&z>=h,'勺边弧纹越过浅汊');
       wake.height=max(wake.height,z-h);
       wake.rad=max(wake.rad,hypot(x-q[0],y-q[1]));wake.points++;
     }
   }
   assert(wake.height<.024&&wake.rad<.409&&wake.peak<=100,'勺边水纹超出合理范围');
   for(const l of lanes){
     const top=L.sheets[l.id].z,span=l.r+1.444,sheet=new Map(),solid=new Map();
     const key=(a,b)=>Math.floor(a*2)*8192+Math.floor(b*2);
     const skip=(a,b)=>b.X<a.x||b.Y<a.y||b.Z<a.z||a.X<b.x||a.Y<b.y||a.Z<b.z;
     for(const part of [mesh,valley])for(let j=0;j<part.p.length;j+=9){
       const p=part.p;
       if(min(p[j],p[j+3],p[j+6])>l.x+span||max(p[j],p[j+3],p[j+6])<l.x-span||
         min(p[j+1],p[j+4],p[j+7])>l.y+span||max(p[j+1],p[j+4],p[j+7])<l.y-span||
         min(p[j+2],p[j+5],p[j+8])>top+.14)continue;
       const tri=face(p,j);
       const list=part.m[j/3]%32===P.g3.MAT.lake?sheet:solid;
       for(let u=Math.floor(tri.x*2);u<=Math.floor(tri.X*2);u++)for(let v=Math.floor(tri.y*2);v<=Math.floor(tri.Y*2);v++){
         const id=u*8192+v;
         if(!list.has(id))list.set(id,[]);
         list.get(id).push(tri);
       }
     }
     const inside=(a,x,y)=>{
       const [u,v]=a.a,[r,s]=a.b,[k,b]=a.c,h=(r-u)*(b-v)-(s-v)*(k-u);
       if(abs(h)<1e-10)return false;
       const t=((x-u)*(b-v)-(y-v)*(k-u))/h,w=((r-u)*(y-v)-(s-v)*(x-u))/h;
       return t>=-.000001&&w>=-.000001&&t+w<=1.000001;
     };
     const steps=97;
     for(let i=0;i<steps;i++){
       const t=i*.772,d=l.r+2.177+5.817*sin(.42*t);
       const u=l.x+d*cos(i*.33),v=l.y+d*sin(i*.33),z=max(L.ground(u,v)??top,top-4.36);
       for(const second of [0,1]){
         const a=threaded.swim(l,t,.94,{u,v,z},second);
         if(second&&(a.dive>=.44||l.r<=1.241))continue;
         const active=new M();
         inspect.swimmer(active,a,.87,i%3!==0);
         check.samples++;
         for(let j=0;j<active.p.length;j+=3){
           const x=active.p[j],y=active.p[j+1],h=active.p[j+2],g=L.ground(x,y);
           const id=key(x,y);
           if(g==null||L.water(x,y)!==top||!sheet.get(id)?.some(q=>inside(q,x,y)))throw Error('鳍尖越过实际水缘 '+[l.id,t,x,y,h]);
           check.points++;check.bottom=min(check.bottom,h-g);check.surface=min(check.surface,top-h);
           if(!l.basin&&hypot(x-u,y-v)<.83)check.body=min(check.body,z-h);
           if(j%9)continue;
           const f=face(active.p,j);
           check.triangles++;
           for(let a0=Math.floor(f.x*2);a0<=Math.floor(f.X*2);a0++)for(let b0=Math.floor(f.y*2);b0<=Math.floor(f.Y*2);b0++){
             for(const s of solid.get(a0*8192+b0)||[]){
               if(skip(f,s))continue;
               check.trials++;
               if(touches(f,s,.00001))throw Error('游鱼实际面碰岸壁或石柱 '+[l.id,t,second,f.i,s.i,x,y,h]);
             }
           }
         }
       }
     }
   }
   assert(check.bottom>.015&&check.surface>.005&&check.body>.032,'鱼鳍碰底、水面或角色 '+JSON.stringify(check));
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
     for(const channel of [0,1]){
       const d=new M();
       threaded.dyn(d,L,{t:2.74,eye:[p.u-2.2,p.v,p.z+5.12],
         eco:{eddy:.442,channel,cover:.7,bloom:.6,shelter:channel,fauna:.72,wet:.648,glow:.772}});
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
   if(!(await page.evaluate(()=>!!PP.DEPTH_VORTEX)))await page.addScriptTag({url:new URL('js/depthVortex.js',page.url()).href});
   const result=await page.evaluate(async({studio,w,h})=>{
     const G=PP.g3,W=PP.DEPTH_VORTEX,A=PP.DEPTH_ART,L=PP.DEPTH_LAND.level('vortex');
     if(!W||!studio&&!A)throw Error('静旋渊或整层环境没有载入');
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
       const {u,v,z}=work[i],name=['seep','skim','shoal'][i],focus=[u,v,z+[2.36,2.26,1.65][i]];
       views[name]=[point(u-2.13,v,5.17),focus,1.073,1.98,i,.21];
       views[name+'-active']=[point(u-2.13,v,5.17),focus,1.073,2.76,i,.74];
       views[name+'-close']=[point(u-1.841,v-.743,3.293),focus,.843,3.34,i,.48];
       views[name+'-slope']=[point(u-7.15,v-2.14,5.044),focus,1.18,2.4,i,.035];
     }
     for(const [name,k,x,y,h,z0,angle] of [
       ['entry',0,8,6,5.2,4.34,1.07],['frost',1,9,4,5.2,6.5,1.191],['mist',5,5.2,-2.1,5.2,.31,1.09],
       ['shallow',3,-1,6,5.2,1.2,1.261],['gallery',6,7,-8,5.2,9.2,1.258],
       ['iris',12,7,5,5.2,6.931,1.188],['stairs',10,-8,-7,5.2,5.17,1.132],
       ['source',13,-3.1,-5.597,5.28,.0,1.17],['well',13,2.2,0,5.193,.974,1.114],
       ['eyes',13,1,0,4.63,37,1.462],['gaze',13,5,-5,5.17,22.8,1.178],
     ]){
       const {u,v,z}=L.pins[k];
       views[name]=[point(u,v,h),[u+x,v+y,z+z0],angle,2.379];
     }
     for(const [name,k,x,y,h,z0,angle] of [
       ['arch',9,0,-9.36,5.14,9.431,1.258],['rib',6,6.613,-7.831,5.136,8.86,1.136],
       ['bell',8,-4.781,.73,5.17,19.711,1.213],['mouth',2,-7.921,.853,5.157,1.38,1.041],
       ['down',13,5.11,6.612,16.84,0,1.244],['tall',13,3.21,-14.43,5.1,17.37,1.351],
       ['in',13,2.024,.001,5.08,.959,1.177],['heart',13,-1.957,1.421,5.19,28.5,1.153]
     ]){
       const {u,v,z}=L.pins[k];
       views[name]=[[u+x,v+y,z+h],[u,v,z+z0],angle,11.462];
     }
     PP.worldTime.flush();
     const stage=PP.DEPTH_ECO.read('vortex');
     for(const l of L.vortexData.lanes){
       const {x,y,z,id}=l;
       views['pool'+id]=[[x+2.83,y+.47,z+7.539],[x,y,z+.933],1.18,2.12];
     }
     const route=L.vortexData.lanes.find(l=>l.id===7);
     if(route){
       const t=2.037,v=W.swim(route,t,stage.eddy,L.end),[x,y,z]=v.p;
       const sign=Math.atan2(route.y-y,route.x-x);
       views.swimmer=[[x+2.349*Math.cos(sign),y+2.349*Math.sin(sign),z+1.332],v.p,1.017,t];
     }
     window.vortexPhoto=name=>{
       const [eye,target,fov,t,at,progress]=views[name],d=new G.Mesh();
       const fp={eye,fov,third:0,yaw:Math.atan2(target[1]-eye[1],target[0]-eye[0]),
         pitch:Math.atan2(target[2]-eye[2],K*Math.hypot(target[0]-eye[0],target[1]-eye[1]))};
       const area=work[at];
       const eco=stage;
       const o={eye,t,eco,player:name==='swimmer'?L.end:{u:eye[0],v:eye[1],z:L.ground(eye[0],eye[1])},work:area?{...area,t:progress}:null};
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
     const {jpg,...frame}=await page.evaluate(name=>vortexPhoto(name),name);assert.equal(frame.err,0);
     fs.writeFileSync(path.join(out,name+'.jpg'),Buffer.from(jpg,'base64'));
     report.shots.push({name,...frame});save(report);
   }
   return {frames:report.shots.length,renderer:report.device};
 },{nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width,height},setup:page=>{page.setDefaultTimeout(120000);return page.addInitScript(()=>window.requestAnimationFrame=()=>0)}});
}
if(args.includes('--shots')||args.includes('--studio'))shots().catch(e=>{console.error(e);process.exitCode=1;});
else cpu();
