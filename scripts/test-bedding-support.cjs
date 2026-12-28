// node scripts/test-bedding-support.cjs --all [--ids=166,168,169,159] [--dense]
// 用送显姿势和同一房间的真实曲面相交检查承托点，坐垫前缘、枕头中央都不能用标称高度代替。
'use strict';
require('node:os').setPriority(16);
const assert=require('node:assert/strict');
const {P,F,M,castle,placement,render,stations,names,clean}=require('./castle-seat-fixture.cjs');
const world=F.build({season:'summer',snow:false,t:1,water:1,furn:castle.econ.layout});
const tally={species:names.length,tested:0,failed:0,examples:[]};
const heights=(id,spot)=>{
  const p=world.p,rows=new Map();
  let used=0,front=-10;
  const dir=[Math.cos(spot.yaw),Math.sin(spot.yaw)];
  const along=(x,y)=>(x-spot.u)*dir[0]+(y-spot.v)*dir[1];
  const key=(x,y)=>x*8192+y;
  for(let j=0;j<p.length;j+=9){
    if(world.m[j/3]>>5!==id||(world.m[j/3]&31)!==M.cloth)continue;
    const [x,y,z,a,b,c,d,e,f]=p.slice(j,j+9),ds=(a-x)*(e-y)-(d-x)*(b-y);
    const hi=Math.max(z,c,f),lo=Math.min(z,c,f);
    if(Math.abs(ds)<1e-10||hi>spot.z+(id===166?.566:.123)||lo<spot.z-.81)continue;
    const minX=Math.min(x,a,d),minY=Math.min(y,b,e),maxX=Math.max(x,a,d),maxY=Math.max(y,b,e);
    front=Math.max(front,along(x,y),along(a,b),along(d,e));used++;
    const triangle=(u,v)=>{
      if(u<minX||u>maxX||v<minY||v>maxY)return -Infinity;
      const r=((u-x)*(e-y)-(v-y)*(d-x))/ds,s=((v-y)*(a-x)-(u-x)*(b-y))/ds;
      return r>=0&&s>=0&&r+s<=1?z+(c-z)*r+(f-z)*s:-Infinity;
    };
    for(let i=Math.floor(minX*8);i<=Math.floor(maxX*8);i++)for(let k=Math.floor(minY*8);k<=Math.floor(maxY*8);k++){
      const h=key(i,k);if(!rows.has(h))rows.set(h,[]);
      rows.get(h).push(triangle);
    }
  }
  assert(used>100,'缺少家具承托面 '+id);
  const at=(u,v)=>{
    const list=rows.get(key(Math.floor(u*8),Math.floor(v*8)));
    let z=-Infinity;
    if(list)for(const triangle of list)z=Math.max(z,triangle(u,v));
    return z;
  };
  return {at,used,along,front};
};
for(const station of stations.filter(x=>[166,168,169,159].includes(x.id))){
  const pr=placement(station);pr.floor=F.Z[pr.at[2]];
  const bed=pr.id===166,spot=bed?pr.sleeper:pr.spot;
  const surface=heights(pr.id,spot),yaw=Math.atan2(spot.v-pr.at[1],spot.u-pr.at[0]);
  const row=tally[pr.id]={front:surface.front,faces:surface.used};
  for(const sp of names)for(const pitch of (process.argv.includes('--dense')?[-.651,0,.609]:[0])){
    const {mesh}=render(pr,sp,{part:bed?'rest':'seat',t:1.242,yaw,pitch});
    const values={};
    for(const batch of bed?[mesh.cloth,mesh.head]:[mesh.cloth]){
      const {p,t}=batch;
      const areas=t.slots?.map(s=>/^thigh/.test(s)?'thigh':s);
      for(let j=0;j<p.length;j+=3){
        const label=batch===mesh.cloth?areas[t.muscle[j/3]]:'head';
        if(!['pelvis','thigh','head','chest','legR','legL'].includes(label))continue;
        const x=p[j],y=p[j+1],z=p[j+2],top=surface.at(x,y);
        if(!Number.isFinite(top))continue;
        const d=z-top,margin=surface.front-surface.along(x,y);
        if(values[label]==null||values[label]>d){
          values[label]=d;
          if(label==='pelvis')values.margin=margin;
        }
        if(!bed&&margin<.109&&/^(thigh|leg)/.test(label))values.lip=Math.min(values.lip??Infinity,d);
      }
    }
    for(const [key,val]of Object.entries(values)){
       const m=row[key]||={lo:Infinity,hi:-Infinity};
       if(val<m.lo){m.lo=val;m.min=sp}
       if(val>m.hi){m.hi=val;m.max=sp}
    }
    tally.tested++;
    const check=(ok,title)=>{
      if(ok)return;
      tally.failed++;
      if(tally.examples.length<5)tally.examples.push({sp,id:pr.id,title,values});
    };
    check(values.pelvis>=-.074&&values.pelvis<=.045,'臀部承托');
    if(bed){
      check(values.head>=-.083&&values.head<=.009,'后脑承托');
    }else{
      check(values.margin>=.126,'臀部过于靠前');
      check((values.lip??Infinity)>=-.061,'膝腿挤入前缘');
    }
  }
}
console.log(clean(tally));
assert(tally.tested&&tally.failed===0,'寝具或软垫不贴合');
