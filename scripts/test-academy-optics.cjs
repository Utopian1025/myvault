// node scripts/test-academy-optics.cjs [旧版 wildlands3d.js]。取实绘三角面，不用碰撞格代替窄窗。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {P,context}=require('./isolated-castle.cjs')();
require('./load-landscapes.cjs')(context);
const before=process.argv[2];
if(before)vm.runInContext(fs.readFileSync(before,'utf8'),context);
const W=P.WILDLANDS,G=P.g3,M=G.MAT;
const sub=(p,q)=>p.map((v,k)=>v-q[k]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(p,q)=>p[0]*q[0]+p[1]*q[1]+p[2]*q[2];
for(const winter of [false,true]){
  const mesh=new G.Mesh();
  W.workshop(mesh,'academy',{season:winter?'winter':'summer',snowy:winter,z0:0},{u:24,v:20},P.DEST.PK,()=>0);
  assert(mesh.p.every(Number.isFinite)&&mesh.n.every(Number.isFinite),'模型出现无效值');
  const bounds=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
  for(let i=0;i<mesh.p.length;i+=3)for(let j=0;j<3;j++){
    bounds[j]=Math.min(bounds[j],mesh.p[i+j]);bounds[j+3]=Math.max(bounds[j+3],mesh.p[i+j]);
  }
  assert(bounds[0]>12&&bounds[1]>14&&bounds[2]>-3&&bounds[3]<30&&bounds[4]<29&&bounds[5]<38,
    '学院构件超出院墙及塔高 '+bounds);
  const faces=[];
  for(let i=0;i<mesh.p.length;i+=9){
    const v=j=>[mesh.p[i+j]-24,mesh.p[i+j+1]-20,mesh.p[i+j+2]];
    const a=v(0);faces.push({a,b:sub(v(3),a),c:sub(v(6),a),m:mesh.m[i/3]%32});
  }
  function ray(o,d,lo,hi){
    const hits=[];
    for(const {a,b,c,m}of faces){
      const n=cross(d,c),det=dot(b,n);if(Math.abs(det)<1e-9)continue;
      const e=sub(o,a),s=dot(e,n)/det;if(s<-.00001||s>1.00001)continue;
      const g=cross(e,b),r=dot(d,g)/det;if(r<-.00001||s+r>1.00001)continue;
      const t=dot(c,g)/det;if(t<=lo||t>hi)continue;
      hits.push({t:+t.toFixed(4),m});
    }
    return hits.sort((a,b)=>a.t-b.t).filter((a,i,arr)=>!i||a.t!==arr[i-1].t||a.m!==arr[i-1].m);
  }
  const axis=before?[-.843,.646,1.747]:[-.836,.549,2.135];
  const pivot=before?[-2.211,.386,6.153]:[-2.091,.377,6.284];
  const samples=[];
  for(const [y,z]of [[0,0],[.025,0],[-.025,0],[0,.061],[0,-.061]]){
    const p=[pivot[0],pivot[1]+y,pivot[2]+z];
    samples.push(ray(p,axis,.938,3.33));
  }
  const open=samples.filter(m=>m.length>0&&m.every(k=>k.m===M.glass)).length;
  const above=ray([.021,.014,7.46],[0,0,1],.1,30);
  const eyes=[];
  for(let i=0;i<10;i++){
    const a=(i+.5)*Math.PI/5;
    const path=ray([.011,0,7.42],[1.34*Math.sin(a),1.34*Math.cos(a),13.34],0,1.07);
    eyes.push(path[0]?.m===M.glass);
  }
  const lamp=W.room('academy',0,0,0).bulb,wire=ray(lamp,[0,0,1],1.31,19);
  const summary={winter,faces:faces.length,bounds,samples,open,above:above.slice(0,3),
    windows:eyes.filter(Boolean).length,lamp,wire:wire.slice(0,4)};
  console.log(JSON.stringify(summary));
  if(!before){
    assert.equal(open,5,'镜筒光轴碰到实墙或窗棂');
    assert(samples.every(s=>s.length===3),'物镜与双层窗缺失或重叠');
    assert(above[0]&&above[0].t>14&&above[0].t<17,'灯楼顶下有实心封层或屋面穿孔');
    assert.equal(summary.windows,10,'高窗在室内不可见');
    assert(wire.length&&wire[0].t>2&&wire[0].t<9,'吊灯正上方无吊点');
    assert(mesh.p.length/9<56000,'学院小楼面数预算');
  }
}
