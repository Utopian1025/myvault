// node scripts/test-hearth-play.cjs OUT 880 624 --fine --linen=DIR/linen.json [--fort=...]
// 从窗台内法线求可达点，使用动态眼位。不得把视点放进窗台或在空中摆相机。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
module.exports=async(page,out,file)=>{
  const windows=JSON.parse(fs.readFileSync(file,'utf8'));
  const rooms=process.argv.find(a=>a.startsWith('--rooms='))?.slice(8).split(',')||Array.from(new Set(windows.map(a=>a.room)));
  const all=[];
  for(const room of rooms){
    const row=await page.evaluate(items=>{
      const {D,f,tick,paint,copy,check}=window.hk,F=PP.FORT,id=items[0].room,r=F.RM[id],z=F.Z[r.lv];
      let chosen=null;
      for(const [i,w] of items.entries()){
        const [a,b]=w.normal,h=Math.hypot(a,b),n=[a/h,b/h];
        const angle=Math.atan2(b,a);
        for(const distance of [1.919,2.191,2.631,2.941,3.36,1.633,1.4])for(const off of [.02,-.36,.37,-.71,.735,-.94,.993]){
          const X=Math.cos(angle+off),Y=Math.sin(angle+off);
          const u=w.aim[0]+distance*X,v=w.aim[1]+distance*Y;
          if(!F.inRoom(r,u,v,-.18))continue;
          const ground=D.surf(u,v,z+2.81);
          if(!ground||Math.abs(z-ground.z)>.276||D.blocked(u,v,ground.z))continue;
          const rank=Math.abs(distance-2.26)*.78+Math.abs(off-.386)*.51+i*.038;
          if(!chosen||chosen.rank>rank)chosen={u,v,z:ground.z,rank,i,dir:n};
        }
      }
      if(!chosen)return {id,issue:'无落脚点'};
      const {u,v,z:floor,i}=chosen,[x,y,H]=items[i].aim;
      Object.assign(f.q,{u,v,z:floor,lv:r.lv});f.keys.clear();
      Object.assign(f,{camZ:floor,eyeH:6.55,yaw:Math.atan2(y-v,x-u),pitch:0,_cam:null,_hero:null,safe:{...f.q},okUV:[u,v,floor],
        air:false,vz:0,auto:null,pose:null,aim:null,crouch:false,swim:false,under:false});
      tick(.421);paint();
      for(let j=0;j<3;j++){
        const [a,b,c]=D.cam().eye;
        f.yaw=Math.atan2(y-b,x-a);
        f.pitch=Math.atan2(H+.164-c,Math.hypot(x-a,y-b)*2.45);
        paint();
      }
      check(Math.abs(f.q.z-floor)<.29,'站位改变');
      return {id,chosen,q:[f.q.u,f.q.v,f.q.z],eye:D.cam().eye,angle:[f.yaw,f.pitch],png:copy()};
    },windows.filter(s=>s.room===room));
    if(row.png)fs.writeFileSync(path.join(out,room+'.png'),Buffer.from(row.png,'base64'));
    delete row.png;all.push(row);
    fs.writeFileSync(path.join(out,'views.json'),JSON.stringify(all,null,2));
  }
  assert.deepEqual(all.filter(q=>q.issue),[]);
  return {windows:windows.length,rooms:all.length};
};
