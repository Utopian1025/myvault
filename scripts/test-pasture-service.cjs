// 重放正式牧场调度。先查真实地图落脚位再测试被玩家占用的槽后口。姿态核查走原 PET3DM。
'use strict';
const R=require('./inspect-traveler.cjs')(),{P}=R;
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
require('./load-landscapes.cjs')(R.ctx);
const source=fs.readFileSync(path.resolve(__dirname,'../renderer/js/dest3d.js'),'utf8');
vm.runInContext(source.replace('  PP.DEST = {','  PP.pastureCheck={herds,wildlife}; PP.DEST = {'),R.ctx);
const {herds,wildlife}=P.pastureCheck,D=P.DEST,C=P.COUNTRY3D,id='pasture',dt=1/24;
const poses=[],put=P.PET3DM.put,mesh={pk(){}};
P.PET3DM.put=(_,p,u,v,z,yaw,height)=>{poses.push({p,u,v,z,yaw,height});};
const at=(t,q)=>{poses.length=0;wildlife(mesh,id,t,q);return poses;};
const round=n=>+n.toFixed(4),dist=(a,b)=>Math.hypot(a.u-b.u,a.v-b.v);
const plans=[
  ['feed',0,21.24975,30.07608,7131],
  ['fleece',1,16.1489,33.0612,7132],
  ['nest',2,29.043,40.98,7130],
  ['lineNest',2,29.043,40.98,7130]
];
const issues=[],part={},stats={frames:0,calls:0,touched:0,duck:0};
function check(b,note){if(!b&&issues.length<14)issues.push(note);}
function play([verb,index,u,v,pk],delay,shift,speed){
  const s=C.sites(id).find(q=>q.pk===pk);
  const player={u:u+shift*Math.sin(.29),v:v+shift*Math.cos(.29),z:.75};
  herds.clear();
  let time=8,step=1/speed;at(time);
  for(let k=0;k<speed*delay;k++)at(time+=step);
  const a=herds.get(id)[index];
  D.tend(id,verb);stats.calls++;
  if(!a.called){check(false,verb+' 没有唤回动物');return;}
  const target={...a.called},start=time;
  let elapsed=Infinity,min=Infinity,prev={u:a.u,v:a.v};
  const delta=dist(target,player);
  check(delta>a.panic,verb+' 站位进入逃逸半径 '+round(delta)+' < '+a.panic);
  for(let k=0;k<12.4*speed;k++){
    const pose=at(time+=step,player)[index];
    min=Math.min(min,dist(a,player));stats.frames++;
    check(dist(a,prev)<=a.pace*2.7*step+1e-6,verb+' 瞬移');
    check(!C.animalBlock(id,a.u,a.v,[1.81,1.323,.469][index]),verb+' 身体旋转区碰到器具 '+k);
    prev={u:a.u,v:a.v};
    if(dist(a,target)<.035&&Math.cos(a.yaw-target.yaw)>.997){
      if(!isFinite(elapsed))elapsed=time-start;
      if(verb==='feed'&&delay===0&&shift===0&&speed===24&&k%3===0){
        let hits=0,clip=0;
        const measure=(x,y,z)=>{
          const dx=Math.abs(x-s.u),dy=y-s.v,dz=z-D.surfZ(id,s.u,s.v);
          if(dx<.719&&dy>-.981&&dy<.1&&dz>=2.06&&dz<=2.88)hits++;
          if(dx<.719&&dy>-.889&&dy<.1&&dz<2.053)clip++;
        };
        const m=new P.g3.Mesh();
        m.capturePet=(t,p)=>{for(let j=0;j<t.P.length;j+=3)measure(p[j],p[j+1],p[j+2]);return true;};
        put(m,pose.p,a.u,a.v,pose.z,a.yaw,pose.height);
        for(let j=0;j<m.p.length;j+=3)measure(m.p[j],m.p[j+1],m.p[j+2]);
        check(!clip,'下颚穿过槽口 '+clip);
        if(!pose.p.watch)stats.duck++;
        if(hits)stats.touched++;
      }
    }
  }
  const out=part[verb]||={maxWalk:0,minPlayer:Infinity,station:round(dist(s,target))};
  out.maxWalk=Math.max(out.maxWalk,round(elapsed));out.minPlayer=Math.min(out.minPlayer,round(min));
  check(elapsed<=10.8,verb+' 到站过迟 '+elapsed+' / '+JSON.stringify({delay,shift,speed}));
  check(min>a.panic,verb+' 在玩家身上停住 '+min);
}
for(const p of plans)for(const speed of [24,9])for(const delay of [0,5,14,37])for(const shift of [0,-.47,.47])play(p,delay,shift,speed);
// 当玩家挡在目标点，动物不得朝玩家身上走。玩家走开后仍能完成这次接近。
for(const [verb,index,u,v] of plans){
  herds.clear();at(0);D.tend(id,verb);
  const a=herds.get(id)[index];if(!a.called)continue;
  const target={...a.called,z:.75},initial=dist(a,target);
  for(let i=1;i<=36;i++)at(i*dt,target);
  check(dist(a,target)>=Math.min(initial,a.panic)-.015,verb+' 有人挡路时仍走向玩家');
  for(let i=37;i<235;i++)at(i*dt,{u,v,z:.75});
  check(dist(a,target)<.036,verb+' 让路后仍然没有到站 '+dist(a,target));
}
check(stats.touched>1,'牛嘴没有到草料层');
check(stats.duck>1,'牛始终抬头看人');
// 先在原地图位置等羊走到梳毛架，再走到每种身形实际使用的位置。
// 横向近身时一旦把梳毛误当追赶，羊就会在手下逃跑。两次落刷后应各有一次眨眼。
stats.groom={calls:0,frames:0,blinks:0};
const fleece=C.sites(id).find(s=>s.pk===7132);
for(const sp of Object.keys(P.SPECIES)){
  const start={u:16.148897642344263,v:33.061189279731934,z:.75};
  const end=C.handStand(fleece,'fleece',R.pet(sp));
  check(!C.solid(id,end.u,end.v,.398),sp+' 梳毛位不通');
  herds.clear();let t=0;at(t,start);D.tend(id,'fleece');
  const a=herds.get(id)[1];
  for(let j=0;j<270&&!D.groomPost();j++){
    at(t+=dt,start);D.tend(id,'fleece');
  }
  check(D.groomPost(),sp+' 羊没有到位');
  const steps=Math.ceil(dist(start,end)/3.8/dt);
  for(let i=1;i<=steps;i++){
    const f=i/steps,p={u:start.u+f*(end.u-start.u),v:start.v+f*(end.v-start.v),z:.75};
    at(t+=dt,p);
    check(D.groomPost()&&!a.flee&&dist(p,a)>1.135,sp+' 从身侧靠近时羊离位');
  }
  const count=Math.ceil(2.78/dt),blink=[false,false];
  for(let j=0;j<count;j++){
    const f=j/count;
    check(D.groomPost(f),sp+' 梳毛时离位 '+j);
    const pose=at(t+=dt,{...end,z:.75})[1];
    check(!a.flee&&!a.walking&&D.groomPost(),sp+' 接触时受惊 '+j);
    if(pose.p.blinking&&f>.288&&f<.382)blink[0]=true;
    if(pose.p.blinking&&f>.503&&f<.619)blink[1]=true;
    stats.groom.frames++;
  }
  check(blink.every(Boolean),sp+' 两次梳毛无反应');
  stats.groom.calls++;stats.groom.blinks+=blink.filter(Boolean).length;
}
console.log(JSON.stringify({part,stats,issues},null,2));
assert.deepEqual(issues,[]);
