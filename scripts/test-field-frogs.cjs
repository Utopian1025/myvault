// node scripts/test-field-frogs.cjs OUT lake|jungle [--survey]
// 站点、退让带、鱼群、路过的靴尖分开检查。只有 --survey 做候选筛选，正式检查不按报告调整栖地。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const out=process.argv[2],id=process.argv[3];
if(!out||!['lake','jungle'].includes(id))throw Error('需要证据目录及 lake 或 jungle');
fs.mkdirSync(out,{recursive:true});
const castle=require('./isolated-castle.cjs')(),{P,load,context}=castle;
require('./load-landscapes.cjs')(context);
load('js/fishdex');load('js/aqua3d');load('js/angling');
load('js/dest3d',source=>source.replace('  PP.DEST = { bed,','  PP.DEST = { frogBanks,bankFrog,bed,'));
const D=P.DEST,F=P.FIELDWORK,level=D.B[id].wl;
const floor=require('./field-ground.cjs')(D,id);
const K=2.83/1.155,dist=(u,v,x,y)=>Math.hypot(u-x,v-y),gap=(u,v)=>Math.min(...F.sites(id).flatMap(s=>[dist(u,v,s.u,s.v),dist(u,v,s.x,s.y)]));
const M=P.g3.MAT;
const season=process.argv.includes('--spring')?'spring':process.argv.includes('--autumn')?'autumn':'summer';
const m=D.build(id,{season,snow:false,furn:[],finishes:{},deco:[]});
function hard(){
  const faces=[];
  const {p}=m;
  for(let j=0;j<p.length;j+=9){
    const mat=m.m[j/3]%32;
    if(mat===M.leaf||mat===M.grass||mat===M.pgrass||mat===M.lake||mat===M.water)continue;
    if([0,3,6].every(q=>{const x=p[j+q],y=p[j+q+1],h=p[j+q+2];return x<12||x>32||y<21||y>35||h>5||h<level-.1||h-floor(x,y)<.117;}))continue;
    const b=[];
    for(let k=0;k<3;k++)b.push(Math.min(p[j+k],p[j+3+k],p[j+6+k]),Math.max(p[j+k],p[j+3+k],p[j+6+k]));
    faces.push({b,mat,pk:m.m[j/3]>>5,s:j});
  }
  return faces;
}
function survey(){
  const shapes=hard(),pads=[];
  console.log('障碍面的包围盒',shapes.length);
  for(const i of [0,1]){
    const candidates=[];
    for(let u=i?22:14;u<=(i?30:19);u+=.25)for(let v=24;v<32;v+=.25){
      if(gap(u,v)<2.53||floor(u,v)<level+.145)continue;
      let clear=5,near=null,spike=0;
      const z=floor(u,v);
      for(const b of shapes){
        const [x,X,y,Y,h,H]=b.b;
        if(h>z+1.702)continue;
        const d=Math.hypot(Math.max(x-u,0,u-X),Math.max(y-v,0,v-Y));
        if(d<clear){clear=d;near=[b.mat,b.pk];}
      }
      let low=5,high=-5;
      for(let k=0;k<32;k++){
        const a=k*2*Math.PI/32,t=Math.cos(a),s=Math.sin(a);
        const h=floor(u+1.311*t,v+1.311*s),g=floor(u+.97*t,v+.97*s);
        low=Math.min(low,h);high=Math.max(high,h);
        spike=Math.max(spike,Math.abs(h-g));
      }
      if(low-level<.003||clear<.76)continue;
      const dx=u-(i?26:17),dy=v-29;
      const score=Math.min(clear,1.87)*.631-1.5*spike-.273*Math.hypot(dx,dy)-.46*(low-level);
      candidates.push({u,v,clear,score,low,z,spike,high,near});
    }
    candidates.sort((a,b)=>b.score-a.score);pads.push(candidates);
    console.log(i,candidates.length,candidates.slice(0,3).map(q=>[q.u,q.v,+q.clear.toFixed(3),q.near,+q.low.toFixed(3)]));
  }
  fs.writeFileSync(path.join(out,id+'.json'),JSON.stringify(pads));
}
function verify(){
  const {tree,box,query}=require('./nearby-triangles.cjs'),A=P.AQUA;
  const p=m.p,qr=hard().map(({s,mat,pk})=>{
    const at=i=>p.slice(s+i,s+i+3);
    return {...box(at(0),at(3),at(6)),mat,pk};
  });
  const walls=tree(qr),cache=new Map();
  const h=(u,v)=>{
    const key=u+128*v;
    if(!cache.has(key))cache.set(key,D.surfZ(id,u,v));
    return cache.get(key);
  };
  const floorZ=(x,y)=>{
    const u=Math.floor(x),v=Math.floor(y),a=x-u,b=y-v;
    return (1-Math.max(a,b))*h(u,v)+Math.min(a,b)*h(u+1,v+1)+Math.abs(a-b)*(a>b?h(u+1,v):h(u,v+1));
  };
  const q={id,season,steps:0,contacts:0,tris:0,paths:0,maxStep:0,maxTurn:0,wet:9,gap:999,foot:9,stand:0,errors:{}};
  const note=(name,data)=>{
    const s=q.errors[name]??={n:0,one:data};s.n++;
  };
  function draw(bird,label){
    const {u,v,z,yaw,len,pose}=bird;
    const body=new P.g3.Mesh();
    A.put(body,'frog',u,v,z,yaw,len,pose);
    let boot=Infinity;
    const tp=body.p;
    assert(tp.length>540,'蛙足未绘制');
    for(let j=0;j<tp.length;j+=9){
      const a=tp.slice(j,j+3),b=tp.slice(j+3,j+6),c=tp.slice(j+6,j+9);
      const face=box(a,b,c);
      query(walls,face,w=>note('穿实物',{label,pt:a,target:w.a,pk:w.pk,mat:w.mat}));
      for(const p of [a,b,c])boot=Math.min(boot,p[2]-floorZ(p[0],p[1]));
      q.tris++;
    }
    q.foot=Math.min(q.foot,boot);
    if(!pose.walking)q.stand=Math.max(q.stand,boot);
    if(boot<-.08||!pose.walking&&boot>.108)note('足底',{label,boot});
  }
  for(let i=0;i<2;i++){
    const [x,y]=D.frogBanks[id][i],step=(t,a)=>D.bankFrog(id,i,t,a,h);
    for(let j=0;j<180;j++){
      const t=58+j*.371,b=step(t,null);
      q.gap=Math.min(q.gap,gap(b.u,b.v));q.steps++;
      if(j%12===0)draw(b,[i,j]);
    }
    // 模拟以三种速度从八个方位径直走过原地，随后停在对侧回看，保持原角色参数和同一个玩家对象。
    // 临近蛙足时可改变方向。垂直折向、反向原路返回、直行都按真实步长连续检查。
    const turns=process.argv.includes('--turn')?[0,1,-1,2]:[0];
    for(const turn of turns)for(const speed of [2.4,4.17,6.15])for(let n=0;n<8;n++){
      const yaw=n*.785398,k={u:0,v:0},a=Math.cos(yaw),b=Math.sin(yaw),total=Math.ceil(6.8*60/speed)+48;
      let prev,min=10;
      q.paths++;
      for(let j=0;j<total;j++){
        const t=83+j/60,d=Math.max(-3.4,3.4-speed*j/60);
        const change=.85,rot=d<change?turn*Math.PI/2:0;
        const tx=rot?x+change*a+(d-change)*Math.cos(yaw+rot):x+d*a;
        const ty=rot?y+change*b+(d-change)*Math.sin(yaw+rot):y+d*b;
        Object.assign(k,{u:tx,v:ty,z:floorZ(tx,ty)});
        const frog=step(t,k),{u,v}=frog,z=floorZ(u,v);
        q.wet=Math.min(q.wet,z-level);q.gap=Math.min(q.gap,gap(u,v));
        q.steps++;
        if(prev){
          const dx=dist(u,v,prev.u,prev.v),dyaw=frog.yaw-prev.yaw;
          q.maxStep=Math.max(q.maxStep,dx);
          q.maxTurn=Math.max(q.maxTurn,Math.abs(Math.atan2(Math.sin(dyaw),Math.cos(dyaw))));
          if(dx>.178)note('瞬移',{i,n,speed,j,dx,turn});
          if(Math.abs(Math.atan2(Math.sin(dyaw),Math.cos(dyaw)))>.463)note('突转',{i,n,speed,j,dyaw,turn});
        }
        if(j%23===7&&speed===4.17&&(!turn||n%4===2))draw(frog,[i,n,speed,j,turn]);
        prev=frog;
        min=Math.min(min,dist(u,v,k.u,k.v));
      }
      q.contacts++;
      if(q.closest==null||q.closest>min){q.closest=min;q.minimum={i,n,speed,turn};}
      if(min<.824)note('贴靴',{i,n,speed,min,turn});
    }
  }
  if(q.wet<0||q.gap<1.32)note('站脚或岸线',{wet:q.wet,gap:q.gap});
  q.success=!Object.keys(q.errors).length;
  fs.writeFileSync(path.join(out,id+'-'+season+'.json'),JSON.stringify(q,null,2));
  console.log(JSON.stringify(q));
  assert(q.success,'请复查岸线、站脚或交接');
}
if(process.argv.includes('--survey'))survey();
else verify();
