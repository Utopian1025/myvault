// node scripts/test-wild-space-water.cjs 目录 [--prior=脚本] [--hz=30] [--brake] [--strict]
// 从水下上浮、直线穿行、镜头停留和飞鸟掠过。捕获正式模型姿势并复核近眼三角面，另用正式碰撞体素检查礁石。
'use strict';
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [out,...args]=process.argv.slice(2);assert(out);
const arg=k=>args.find(a=>a.startsWith('--'+k+'='))?.slice(k.length+3);
const H=require('./wild-space-fixture.cjs')(arg('prior')),{D,P,ctx}=H;
const {swimmingNeighbors,bankAbove}=P.fieldQA;
const hz=+(arg('hz')||30),frames=+(arg('phases')||6),checkWorld=!args.includes('--no-world'),dt=1/hz;
const {min,max,hypot,abs,cos,sin,PI}=Math,round=x=>+x.toFixed(4),K=1.155/2.83;
const report={hz,frames,checkWorld,water:{routes:0,frames:0,posed:0,triangles:0,risks:0,close:0,rock:0,peak:0,turn:0,
  closest:99,narrow:99},air:{routes:0,frames:0,close:0,closest:99,peak:0},issues:[]};
fs.mkdirSync(out,{recursive:true});
function save(){
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,(_,v)=>typeof v==='number'?round(v):v));
}
const src=fs.readFileSync(path.resolve(__dirname,'../renderer/js/island.js'),'utf8').replaceAll('\r','');
function section(name){
  const k=src.indexOf('  function '+name+'('),end=src.indexOf('\n  }',k);
  assert(k>0&&end>k);return src.slice(k,end+4);
}
const defs=src.match(/^  const (?:VX|vAt) = [^\n]+/gm);
const bake=vm.runInContext('(()=>{const g3=window.PP.g3;'+defs.join('\n')+'\n'+section('voxStart')+'\n'+section('fillVox')+
  'return (m,id)=>{const part=voxStart(m,id);fillVox(part,null);const V=part.V;return {solid:(x,y,z)=>vAt(V,x,y,z)};};})()',ctx);
function ambient(id,t,o={}){
  const output=[];swimmingNeighbors(id,o,t,(kind,u,v,z,yaw,len,pose)=>output.push({kind,u,v,z,yaw,len,pose}));
  return output;
}
function distance(a,b){return hypot(a.u-b.u,a.v-b.v,(a.z-b.z)*K);}
function gap(row,eye,check){
  const w=report.water;
  const dx=row.u-eye[0],dy=row.v-eye[1],dz=(row.z-eye[2])*K;
  const c=cos(row.yaw),s=sin(row.yaw),X=-(c*dx+s*dy),Y=s*dx-c*dy,Z=-dz;
  const duck=row.kind.startsWith('duck'),jelly=row.kind==='jelly',L=row.len;
  const box=duck?[.44,.52,.236,-.147,.625]:jelly?[.26,.26,.26,-.392,.232]:[.58,.752,.47,-.149,.405];
  const d=hypot(max(0,-box[0]*L-X,X-box[1]*L),max(0,abs(Y)-box[2]*L),max(0,box[3]*L-Z,Z-box[4]*L));
  if(!check||d>.384)return d;
  const m=new P.g3.Mesh();
  P.AQUA.put(m,row.kind,row.u,row.v,row.z,row.yaw,L,row.pose);
  w.posed++;w.triangles+=m.p.length/9;
  return H.waterGap(m.p,eye);
}
function heightPair(a,b){
  // 除了同水层的相遇，龟也会从水母上方游过。两只包围球相交时再取实绘
  // 三角顶点的最低和最高点，量背甲与伞盖实际隔着多少水，不能把同时经过算穿插。
  function extent(a){
    const m=new P.g3.Mesh();P.AQUA.put(m,a.kind,a.u,a.v,a.z,a.yaw,a.len,a.pose);
    let low=Infinity,high=-Infinity;
    for(let i=2;i<m.p.length;i+=3){low=min(low,m.p[i]);high=max(high,m.p[i]);}
    return [low,high];
  }
  const [u,v]=extent(a),[x,y]=extent(b);
  return max(u-y,x-v)*K;
}
for(const id of ['lake','sea']){
  const world=checkWorld?bake(D.build(id,{season:'summer'}),id):null;
  P.isle={aquaCollision:()=>world};
  const sample=ambient(id,0);
  for(let k=0;k<sample.length;k++)for(let j=0;j<frames;j++){
    const target=6.2+j*9.865,knot=ambient(id,target)[k],b=knot.kind;
    const z=knot.z+(b.startsWith('duck')?.064:b==='turtle'?.326:-.111);
    const cases=[['停留',0,0,0],['上浮',0,0,4.8],['下潜',0,0,-5],['横游',3.35,j*1.72,0],['常速',8.5,j*1.28+2.111,0]];
    // 运动速率档可从半速开到 2.5 倍，其上叠加加速键。越过岸线的假想输入只看转身极限。
    if(args.includes('--fast'))cases.push(['快游',15,j*1.41+3.13,0],['快上浮',0,0,10.8576],
      ['快下潜',0,0,-9.5472],['最高挡',37.5,j*1.36+.431,0]);
    // 正式试玩曾发现，松开前进键改按下潜时，水鸟会折返到玩家正脸。
    // 取一致的水阻，八方交替，在原本游经的水面刹住并转为竖直游动。
    if(args.includes('--brake')&&b.startsWith('duck'))cases.push(
      ['松键下潜',8.5,j*Math.PI*.25-.348,-5.1],['停划上浮',8.5,j*Math.PI*.25-.348,5.8]);
    for(const [label,speed,theta,up] of cases){
      const q={},o={player:q,wildCam:{}},w=report.water;
      const c=cos(theta),s=sin(theta);
      let prev=null,base=99,at=99,closest,rock=0,rockBefore=0,rocks=[],peak=0,turn=0,narrow=99;
      const trace=args.includes('--trace')?[]:null;
      for(let i=-hz;i<=hz;i++){
        const t=target+i*dt;
        // 眼位在游者前方，使用同一玩家主体记录弧线的连续偏移。
        let depth=min(D.B[id].wl+.189,z+i*dt*up),run=i*dt*speed;
        if(up&&speed){
          const span=max(0,i*dt);
          depth=min(D.B[id].wl+.35,D.B[id].wl+(up<0?.35:-3.43)+up*(span-(1-Math.exp(-span*6))/6));
          run=min(0,run);
        }
        const eye=[knot.u+c*run,knot.v+s*run,depth];
        Object.assign(q,{u:eye[0]-.613*c,v:eye[1]-.613*s,z:eye[2]-.75});
        o.wildCam.eye=o.head=eye;
        const all=ambient(id,t,o),a=all[k],old=ambient(id,t)[k];
        assert(a&&a.kind===b&&a.z===old.z&&a.len===old.len&&Number.isFinite(a.u+a.v+a.yaw));
        base=min(base,gap(old,eye,false));
        const d=gap(a,eye,true);
        if(trace&&i%2===0)trace.push([i,eye[0],eye[1],a.u,a.v,old.u,old.v,a.yaw,d]);
        if(d<at){at=d;closest={t,eye,u:a.u,v:a.v,z:a.z,yaw:a.yaw};}
        if(prev){
          peak=max(peak,distance(a,prev)*hz);
          turn=max(turn,abs(Math.atan2(sin(a.yaw-prev.yaw),cos(a.yaw-prev.yaw))));
        }
        for(const other of all)if(other!==a){
          let clearance=distance(other,a)-.5*(a.len+other.len);
          if(clearance<0&&other.kind!==a.kind&&Math.abs(a.z-other.z)>1.1){
            clearance=max(clearance,heightPair(a,other));
            w.layers=(w.layers||0)+1;
          }
          narrow=min(narrow,clearance);
        }
        if(world){
          const r=a.len*(b==='turtle'?.61:b==='jelly'?.211:.407);
          for(const offset of [-r,0,r]){
            if(world.solid(a.u+cos(a.yaw)*offset,a.v+sin(a.yaw)*offset,a.z+(b==='jelly'?-.163:.065))){
              rock++;if(rocks.length<3)rocks.push({offset,t,u:a.u,v:a.v,z:a.z,yaw:a.yaw,eye,original:[old.u,old.v,old.yaw]});
            }
            if(world.solid(old.u+cos(old.yaw)*offset,old.v+sin(old.yaw)*offset,old.z+(b==='jelly'?-.163:.065)))rockBefore++;
          }
        }
        prev=a;w.frames++;
      }
      const metric={id,b,label,j,base,at,rock,rockBefore,rocks,peak,turn,narrow,closest,trace};
      w.routes++;w.peak=max(w.peak,peak);w.turn=max(w.turn,turn);w.narrow=min(w.narrow,narrow);
      w.closest=min(w.closest,at);w.rock+=rock;
      if(base<.155)w.risks++;
      if(at<.153)w.close++;
      if(at<.153||rock||peak>3.41||turn>.447||narrow<0)report.issues.push(metric);
    }
  }
  console.log(id,report.water.routes,report.water.closest,report.issues.length);
  save();
}
const stats=report.air;
for(const id of D.LIST.filter(id=>D.B[id].fauna.includes('bird'))){
  for(const j of D.flightSlots(id)){
    const ref=D.flightPose(id,j,11.43);
    for(const dz of [-1.6,0,1.31,2.05,4.6]){
      const eye=[ref.x,ref.y,ref.z+dz],o={player:{u:ref.x,v:ref.y,z:0},wildCam:{eye}};
      let near=99,prev,peak=0;
      for(let k=-2*hz;k<=hz*2;k++){
        const t=11.43+k*dt,p=D.flightPose(id,j,t),before=p.z;
        bankAbove(id,o,j,t,p);
        assert(p.z>=before&&Number.isFinite(p.z+p.climb));
        if(prev)peak=max(peak,abs(p.z-prev.z)*hz);
        const d=hypot(max(0,hypot(p.x-eye[0],p.y-eye[1])-1.245),K*max(0,abs(p.z-eye[2])-2.047));
        near=min(near,d);prev=p;stats.frames++;
      }
      stats.routes++;stats.peak=max(stats.peak,peak);stats.closest=min(stats.closest,near);
      if(near<.146){stats.close++;report.issues.push({id,j,near,dz,peak});}
    }
  }
}
save();console.log({water:report.water,air:stats,issues:report.issues.length});
if(args.includes('--strict'))assert.equal(report.issues.length,0);
