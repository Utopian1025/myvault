// node scripts/test-wild-space-pen.cjs 证据目录 [--prior=脚本] [--strict]
// 沿着牛栏长边穿行，反复换向和停留，然后唤回牛添草。保留中低位槽口和脚下真实硬面，
// 由三角面细分采样，不把伸出槽沿上方的角当成扎入木头。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const [out,...args]=process.argv.slice(2);assert(out);
const arg=k=>args.find(x=>x.startsWith('--'+k+'='))?.slice(k.length+3);
const H=require('./wild-space-fixture.cjs')(arg('prior'));
const {P,D}=H,id='pasture',K=1.155/2.83,{hypot,min,max,floor,abs}=Math;
const {p,m,w}=D.build(id,{season:'summer'}),g=H.ground(id);
const dx=.047,N=208,M=175,L=68,x0=15.73,y0=21.884,z0=.804;
const occ=new Uint8Array(N*M*L);
const material=P.g3.MAT;
const hard=new Set([material.tile,material.plank,material.stone,material.glass,material.plaster,material.metal,
  material.pstone,material.pplank,material.pbrick,material.rock,material.bark,material.moss]);
function mark(x,y,z,type){
  const a=floor((x-x0)/dx),b=floor((y-y0)/dx),c=floor((z-z0)*K/dx);
  if(a>=0&&a<N&&b>=0&&b<M&&c>=0&&c<L)occ[a+N*(b+M*c)]=type+1;
}
let faces=0;
for(let j=0;j<m.length;j+=3){
  const i=j*3,x=p[i],y=p[i+1],z=p[i+2],u=p[i+3],v=p[i+4],h=p[i+5],a=p[i+6],b=p[i+7],c=p[i+8];
  if(!hard.has(m[j]%32)||w[j]>0||w[j+1]>0||w[j+2]>0||min(x,u,a)>24.6||max(x,u,a)<x0||
    min(y,v,b)>29.6||max(y,v,b)<y0||max(z,h,c)<z0||min(z,h,c)>7.26)continue;
  const n=Math.ceil(max(hypot(x-u,y-v,(z-h)*K),hypot(x-a,y-b,(z-c)*K),hypot(u-a,v-b,(h-c)*K))/.026)||1;
  for(let l=0;l<=n;l++)for(let k=0;k+l<=n;k++){
    const q=l/n,r=k/n,s=1-q-r;
    mark(q*x+r*u+s*a,q*y+r*v+s*b,q*z+r*h+s*c,m[j]%32);
  }
  faces++;
}
const report={faces,dx,frames:0,objects:0,probes:0,poses:0,issues:[],peak:0,spin:0,attempt:0,returned:0,near:99};
function cage(a,t,scene){
  const hit=H.shape(a,(p,len)=>{
    report.poses++;report.probes+=len/3;
    for(let i=0;i<len;i+=3){
      const x=p[i],y=p[i+1],z=p[i+2];
      const u=floor((x-x0)/dx),v=floor((y-y0)/dx),h=floor((z-z0)*K/dx);
      if(u<0||u>=N||v<0||v>=M||h<0||h>=L)continue;
      const kind=occ[u+N*(v+M*h)];
      if(kind)return {scene,t,x,y,z,u:a.u,v:a.v,yaw:a.yaw,kind:kind-1};
    }
  });
  if(hit){
    report.objects++;
    if(report.issues.length<14)report.issues.push(hit);
  }
}
for(const hz of [12,30])for(const direction of [-1,1])for(const speed of [6.8,12,15])for(const delay of [0,2.8,6.18,11.64]){
  H.herds.clear();
  let t=0;H.stand(id,t,null);
  for(let i=0;i<delay*8;i++)H.stand(id,t+=.125,null);
  const a=H.herds.get(id)[0],scene=[hz,direction,speed,delay];
  const q={u:a.x-direction*10,v:a.y,z:.6},end={u:a.x+direction*5,v:a.y};
  const route=speed===12?{i:0,pts:[end]}:null;
  let last,active=false;
  function tick(course,mark){
    const animal=H.stand(id,t+=1/hz,q,{route:course})[0];
    if(last){
      report.peak=max(report.peak,hypot(last.u-a.u,last.v-a.v)*hz);
      report.spin=max(report.spin,abs(last.yaw-a.yaw)*hz);
    }
    if(a.parallel)active=true;
    if(a.parallel||mark&&hypot(q.u-a.u,q.v-a.v)<2.4)cage(animal,t,scene);
    if(mark&&hypot(q.u-a.u,q.v-a.v)<2.6){
      const eye=[q.u+.387*direction,q.v,.6+4.624];
      const sample=H.surface({a:animal,q,eye});
      if(sample.body<.307){
        const q0={scene,t,u:animal.u,v:animal.v,yaw:animal.yaw,x:q.u,y:q.v,body:sample.body};
        const last=report.contacts?.at(-1);
        if(last?.scene!==scene)(report.contacts??=[]).push(q0);
        else if(last.body>sample.body)report.contacts[report.contacts.length-1]=q0;
      }
      report.near=min(report.near,sample.body);
    }
    last=animal;report.frames++;
  }
  const frames=Math.ceil(15*hz/speed);
  for(let i=0;i<=frames;i++){
    q.u=a.x+direction*(min(15,i*speed/hz)-10);q.z=g(q.u,q.v);
    tick(route,true);
  }
  if(active)report.attempt++;
  Object.assign(q,{u:21.24975,v:30.07608,z:.75});
  D.tend(id,'feed');
  for(let i=0;i<hz*12.59;i++)tick(null,false);
  const [u,v,yaw]=a.round.to;
  if(hypot(a.u-u,a.v-v)<.036&&Math.cos(a.yaw-yaw)>.997)report.returned++;
  else report.issues.push({scene,u:a.u,v:a.v,yaw:a.yaw});
}
fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
console.log({...report,issues:report.issues.slice(0,3)});
if(args.includes('--strict')){
  assert.equal(report.objects,0);assert.equal(report.returned,48);
  assert(report.near>=.307,'跑过草坪时身体与玩家重叠');
  assert(report.spin<=5.201&&report.peak<=3.945);
}
