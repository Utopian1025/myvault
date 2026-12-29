// 检查地图标记和各岸近处的水深、真实鱼种容量。射线净空与按键另走 test-angling。
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const {boot}=require('./isolated-habitats.cjs');
const terrain=require('./survey-fisheries.cjs').ground();
const out=process.argv[2],report=process.argv.includes('--report');
(async()=>{
  const {P}=await boot();
  Object.assign(P,{DEST:terrain.DEST,CITY:terrain.CITY,BROOK:terrain.BROOK});
  const H=P.FISHERY,D=P.FISHDEX,A=P.ANGLING;
  const banks=[],seen=new Set(),nearby=new Set();
  for(const scene of Object.keys(P.BASINS.sites)){
    const kind=A.kindOf(scene);
    for(const b of A.bankList(scene)){
      if(!b.aim)continue;
      const row={scene,name:b.name,bank:[b.u,b.v],aim:b.aim,r:Math.hypot(b.aim[0]-b.u,b.aim[1]-b.v),best:{}};
      function species(u,v){
        const h=H.place(scene,{u,v}),r=H.reserve(scene);
        return {depth:h.depth,flag:h.flag,fish:D.FISH.filter(f=>D.lives(f,kind)&&H.room(h,f,r)>0&&!P.BIOME.fishing(scene,f,h)?.closed).map(f=>f.id)};
      }
      row.here=species(...row.aim);
      row.here.fish.forEach(f=>seen.add(f));
      banks.push(row);
    }
  }
  const unknown=D.FISH.map(f=>f.id).filter(id=>!seen.has(id)&&id!=='caver');
  // 只搜索缺少的鱼种。由鱼线长度、可容纳体长和常规目标深度决定备选点。
  if(report)for(const k of unknown){
    const f=D.BY[k];
    for(const row of banks){
      const {scene,bank:[u,v],aim}=row,kind=A.kindOf(scene);
      if(!D.lives(f,kind)||!H.room(H.place(scene),f)&&k!=='glowfish')continue;
      if(k==='glowfish'&&scene!=='lake')continue;
      const r=H.reserve(scene),yaw=Math.atan2(aim[1]-v,aim[0]-u);
      for(let i=-52;i<=52;i++)for(let j=16;j<=130;j++){
        const a=yaw+i*.021,x=u+j*.1*Math.cos(a),y=v+j*.1*Math.sin(a),d=Math.hypot(x-aim[0],y-aim[1]);
        if(scene==='home'?!P.CITY.inPond(x,y,-.52):!P.DEST.inside(x,y,.68,scene))continue;
        const h=H.place(scene,{u:x,v:y}),max=H.room(h,f,r);
        if(!max||P.BIOME.fishing(scene,f,h)?.closed)continue;
        nearby.add(k);
        const score=k==='glowfish'?d+Math.abs(h.depth-2.63)*3:d+3.6*Math.max(0,4.95-h.depth);
        if(!row.best[k]||row.best[k].score>score)row.best[k]={d,x,y,depth:h.depth,j,max,score};
      }
    }
  }
  const far=report?unknown.filter(k=>!nearby.has(k)):unknown;
  if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'shores.json'),JSON.stringify({unknown,far,banks},null,2));}
  console.log('checked',banks.length,'unknown',unknown,'far',far);
  if(!report)assert.equal(unknown.length,0,unknown);
})().catch(e=>{console.error(e);process.exitCode=1});
