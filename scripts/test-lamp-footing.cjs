// node scripts/test-lamp-footing.cjs [岛名，用英文逗号隔开] [summer|winter]
// 取地表成品网格中完全位于灯脚底面的线段，与每一格的两条边和实际对角线求交。
'use strict';
const vm=require('node:vm'),assert=require('node:assert/strict');
const P=require('./load-landscapes.cjs')(vm.createContext({window:{},Math,performance,console}));
const D=P.DEST,ids=process.argv[2]?.split(',')||D.LIST.filter(id=>!D.local(id)),season=process.argv[3]||'summer';
const failures=[];
let samples=0,total=0,min=Infinity;
for(const id of ids){
  const mesh=D.build(id,{season,snow:season==='winter'}),p=mesh.p;
  const positions=D.lamps(id);
  const lamps=positions.map(([x,y])=>({x,y,z:D.surfZ(id,x,y),bottom:Infinity,links:[]}));
  for(let i=0;i<mesh.m.length;i+=3){
    const lamp=lamps[Math.floor(mesh.m[i]/32)-D.PK.lamp];
    if(!lamp)continue;
    const k=i*3;
    for(let j=0;j<3;j++){
      const a=k+3*j,b=k+3*((j+1)%3);
      if(p[a+2]>lamp.z+.41||p[b+2]>lamp.z+.41)continue;
      if(Math.hypot(p[a]-lamp.x,p[a+1]-lamp.y)>.487||Math.hypot(p[b]-lamp.x,p[b+1]-lamp.y)>.487)continue;
      lamp.bottom=Math.min(lamp.bottom,p[a+2],p[b+2]);
      lamp.links.push([a,b]);
    }
  }
  for(const [number,lamp] of lamps.entries()){
    const trace=new Set(),key=id+'-'+number;
    let margin=Infinity,count=0;
    for(const [a,b] of lamp.links){
      if(p[a+2]>lamp.bottom+.009||p[b+2]>lamp.bottom+.009)continue;
      const x=p[a],y=p[a+1],z=p[a+2],dx=p[b]-x,dy=p[b+1]-y,dz=p[b+2]-z;
      const sample=t=>{
        const u=x+t*dx,v=y+t*dy;
        const k=u.toFixed(5)+':'+v.toFixed(5);
        if(trace.has(k))return;
        trace.add(k);samples++;count++;
        margin=Math.min(margin,D.bed(id,u,v)-z-t*dz);
      };
      sample(0);sample(.5);sample(1);
      for(const [origin,step] of [[x,dx],[y,dy],[x-y,dx-dy]]){
        const lo=Math.min(origin,origin+step),hi=Math.max(origin,origin+step);
        for(let j=Math.floor(lo)+1;j<hi;j++)sample((j-origin)/step);
      }
    }
    total++;min=Math.min(min,margin);
    if(count<7||!(margin>=.087))failures.push({key,margin,count});
    console.log(key,count,+margin.toFixed(4));
  }
}
console.log(JSON.stringify({season,samples,total,min,failures}));
assert.equal(failures.length,0,'有灯脚没能插稳在土里，或没有量到完整的灯座');
