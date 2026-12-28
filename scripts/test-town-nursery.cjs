// node scripts/test-town-nursery.cjs 输出目录。截取实际厅堂和气楼的几何，不换用包围盒。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
require('node:os').setPriority(16);
const [out]=process.argv.slice(2);
if(!out)throw Error('缺目录');
const ctx=vm.createContext({window:{},console,performance});
const P=require('./load-landscapes.cjs')(ctx),G=P.g3;
const src=fs.readFileSync(path.join(__dirname,'../renderer/js/metro3d.js'),'utf8');
vm.runInContext(src.replace('PP.METRO3D={appearance','PP.METRO3D={seedRoof,greenhouseAir,nursery,raisedBeds,pottingHall,lilyRoof,appearance'),ctx);
const T=P.METRO3D,s=T.sites[2],roof=T.lilyRoof,K=2.83/1.155;
const port={spring:{roof:0},nursery:{beds:[-1,-1,-1,-1]},temp:27};
P.G={save:{econ:{metro:{port}}}};
let summary=[],faults=[];
function geom(name,make){
  const m=new G.Mesh();make(m);
  const p=m.p,rows=[];
  assert([...p,...m.n,...m.c].every(Number.isFinite),name+' 几何与材质无效');
  let small=0;
  for(let i=0;i<p.length;i+=9){
    const tri=[];
    for(let j=0;j<9;j+=3)tri.push([...s.local(p[i+j],p[i+j+1]),p[i+j+2]-s.z]);
    const [A,B,C]=tri,[x,y,h]=A,[u,v,k]=B,[a,b,d]=C;
    const cross=Math.hypot((v-y)*(d-h)-(b-y)*(k-h),(u-x)*(d-h)-(k-h)*(a-x),(u-x)*(b-y)-(v-y)*(a-x));
    if(cross<1e-10){small++;if(small<4)faults.push({name,tri,cross});}
    rows.push(tri);
  }
  const points=rows.flat(),height=Math.max(...points.map(p=>p[2]));
  summary.push({name,n:rows.length,small,height});
  return points;
}
const roofP=geom('玻璃与斜梁',m=>T.seedRoof(m,s,{season:'summer'}));
geom('陶盆与吊篮',m=>T.pottingHall(m,s));
const beds=geom('错层育苗床',m=>T.raisedBeds(m,s));
const green=geom('百合根茎和外瓣',m=>T.nursery(m,s,'summer',false,null));
const staff=geom('蕊、藤和湿床',m=>T.nursery(m,s,'summer',true,[1,1,1,1]));
const maxAbs=(p,f=x=>x)=>Math.max(...p.map(q=>Math.abs(f(q))));
const min=(p,f=x=>x)=>Math.min(...p.map(f));
const highest=maxAbs(roofP,q=>q[2]);
assert(highest>=23&&highest<=25,'气楼高度');
assert(min(beds,q=>q[2])<.08,'床脚悬空');
const left=staff.filter(q=>q[0]<-s.w+1&&q[1]<s.d-.63);
const right=staff.filter(q=>q[0]>s.w-1&&q[1]<s.d-.63);
assert(maxAbs(left,q=>q[2])>7.75&&maxAbs(right,q=>q[2])>3.1);
for(const [name,points] of [['床',beds],['外瓣',green],['枝叶',staff]]){
  const near=points.filter(p=>p[1]>=1.125&&p[1]<=s.d+.46);
  assert(min(near,p=>Math.abs(p[0]))>1.18,'正门被阻挡 '+name);
}
function measure(label,rain,light,temp,roofN,seed){
  port.spring.roof=roofN;port.nursery.beds.fill(seed);port.temp=temp;
  P.env={get:()=>({fx:{rain}})};
  const points=geom(label,m=>T.greenhouseAir(m,{player:{u:s.cx,v:s.cy},season:'summer',t:10.64},light));
  const glass=points.filter(q=>q[2]>13),vent=maxAbs(glass,q=>q[0]);
  const basin=points.filter(p=>p[0]>s.w-1.86&&p[0]<s.w-.667&&p[1]<-s.d+1.13&&p[2]<3.32);
  const seeds=points.filter(q=>q[0]>1.55&&q[0]<3.69&&q[1]>s.d-1.67);
  const row=summary.at(-1);Object.assign(row,{vent,water:basin.length?min(basin,q=>q[2]):null,seedSamples:seeds.length});
  assert(vent>=roof.half&&vent<roof.half+1.1,'超出采风窗框');
  return row;
}
const dry=measure('空盆晴天',0,1,25,0,-1),half=measure('有水低温',0,1,3,30,23),full=measure('蓄满大雨',1,.75,28,60,100),night=measure('闭窗夜晚',0,0,28,12,71);
assert(dry.vent>full.vent+.36&&Math.abs(full.vent-half.vent)<.001&&Math.abs(full.vent-night.vent)<.001);
assert.equal(dry.water,null);assert(full.water>half.water&&half.water>night.water&&full.water<3.335);
assert(full.seedSamples>dry.seedSamples);
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({summary,faults},null,2));
console.log(summary,faults);
assert.equal(faults.length,0,'存在零面积面');
