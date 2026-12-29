// 由 test-field-margins-live.cjs --pier 启动。使用真实站立碰撞，不给正常脚步放宽一级。
module.exports=async function pierProbe(page,shot,report,write){
  const assert=require('node:assert/strict');
  assert(report.id==='lake');
  report.pier=await page.evaluate(()=>{
    const {D,id}=marginQA,count=49,rows=[],steps=[];
    const sample=(u,v)=>{
      const g=D.surf(u,v,3.21),h=PP.DEST.walkZ(id,u,v);
      return [g.z,+h.toFixed(4),D.bodyHits(u,v,g.z+.097,7.68)?1:0];
    };
    for(let j=0;j<=68;j++){
      const v=24.07+j*.125,row=[];
      for(let i=0;i<count;i++){
        const u=14.58+i*.125,b=sample(u,v);
        row.push(b);
        for(const [du,dv] of [[-.125,0],[0,-.125],[-.125,-.125],[.125,-.125]]){
          const a=sample(u+du,v+dv);
          if(a[2]||b[2]||Math.abs(a[0]-b[0])<=1)continue;
          steps.push({u,v,du,dv,bank:u<17.6?'west':'east',bed:Math.min(a[1],b[1]),a:a[0],b:b[0]});
        }
      }
      rows.push(row);
    }
    return {origin:[14.58,24.07],stride:.125,count,rows,steps};
  });
  write();
  const views=[
    ['west',15.146893,24.623007,16.424,27.78,1.58],
    ['sole',17.591,28.092,15.902,27.106,1.49],
    ['east',19.73,31.6,18.987,28.60,1.44],
    ['bank',14.621,27.48,16.322,27.77,1.61],
    ['turn',18.079,25.483,18.97,29.784,1.105],
    ['lee',15.231,29.987,16.148,27.247,1.51]];
  for(const [name,...v] of views){
    const pose=await page.evaluate(async ([u,v,x,y,z])=>{
      const {D,f,aim,frame}=marginQA,S=PP.G.save.settings;
      const g=D.surf(u,v,3.21);
      if(g.z<.156||D.bodyHits(u,v,g.z+.097,7.68))return {blocked:true,u,v,g};
      f.keys.clear();f.auto=f.mapGoal=null;
      Object.assign(f.q,{u,v,z:g.z,lv:1});
      Object.assign(f,{air:false,swim:false,under:false,glide:false,vz:0,crouch:false,crouchT:false,orbit:null,bankAim:null,
        _hero:null,_cam:null,_camT:null,waitPick:null,aim:null,waterPose:null,eyeH:null,camZ:g.z});
      S.fpDist=0;S.fpFov=62;
      for(let i=0;i<8;i++)D.tick(1/30);
      for(let j=0;j<3;j++){
        frame();
        const e=f._cam.eye;
        f.yaw=Math.atan2(y-e[1],x-e[0]);f.pitch=Math.atan2(z-e[2],(2.83/1.155)*Math.hypot(x-e[0],y-e[1]));
      }
      await aim();
      return {u:f.q.u,v:f.q.v,z:f.q.z,yaw:f.yaw,pitch:f.pitch,eye:f._cam.eye,air:!!f.air,swim:!!f.swim};
    },v);
    report.views.push({name,...pose});
    if(!pose.blocked)await shot(name);
    write();
  }
  const h=report.pier.steps;
  if(!process.argv.includes('--report'))assert.equal(h.filter(t=>t.bed>=.15).length,0,'湖岸的干地仍有超过一级的落差');
  if(process.argv.includes('--cross'))await traverse(page,shot,report,write);
  console.log({steps:h.length,bed:h.filter(e=>e.bed>=.15).length,
    west:h.filter(e=>e.bank==='west'&&e.bed>=.15).length,
    views:report.views.filter(e=>!e.blocked).map(e=>e.name)});
};

async function traverse(page,shot,report,write){
  const assert=require('node:assert/strict');
  const traces=report.traces=[];
  const place=async(u,v,angle)=>{
    return page.evaluate(async ([u,v,angle])=>{
      const {f,D,aim}=marginQA,g=D.surf(u,v,3.21);
      if(!Number.isFinite(g.z)||g.z<1.143||D.bodyHits(u,v,g.z+.097,7.68))throw Error('跨桥起点异常 '+JSON.stringify([u,v,g]));
      f.keys.clear();f.auto=f.mapGoal=null;
      Object.assign(f.q,{u,v,z:g.z,lv:1});
      Object.assign(f,{yaw:angle,pitch:-.399,air:false,swim:false,under:false,glide:false,vz:0,crouch:false,crouchT:false,orbit:null,bankAim:null,
        _hero:null,_cam:null,_camT:null,waitPick:null,aim:null,waterPose:null,eyeH:null,camZ:g.z});
      for(let i=0;i<11;i++)D.tick(1/30);
      return {...f.q};
    },[u,v,angle]);
  };
  // 在两条岸边走出去再转身原路走回，另由栈桥直入水，调用真实按键引路。每条行程只设置开头。
  const run=async(name,k,end,yaw,from)=>{
    if(yaw!=null)await page.evaluate(y=>{marginQA.f.yaw=y;},yaw);
    await page.keyboard.down(k);
    const trace=await page.evaluate(({name,end,from})=>{
      const {f,D}=marginQA;
      const records=[],ticks=end.water||end.home?1800:254;
      for(let n=0;n<ticks;n++){
        D.tick(1/60);
        const {u,v,z}=f.q,body=D.bodyHits(u,v,z+.097,f.swim?2.92:7.68);
        records.push({u,v,z,body,swim:!!f.swim,air:!!f.air,auto:!!f.auto,pilot:f.keys.has('pilot')});
        if(end.water?f.swim&&v<end.water:end.home?!f.swim&&!f.air&&!f.auto:
          end.sign*(u-end.u)>=0)break;
      }
      return {name,from,records,ticks,goal:end,last:records.at(-1)};
    },{name,end,from});
    await page.keyboard.up(k);
    traces.push(trace);write();
    assert(trace.records.length<trace.ticks,name+' 未到 '+JSON.stringify(trace.last));
    if(!end.water&&!end.home){
      const issue=trace.records.find(s=>s.swim||s.air||s.body);
      assert(!issue,name+' 沿途失足或受阻 '+JSON.stringify(issue));
      trace.maxStep=Math.max(...trace.records.map((r,i)=>Math.abs((trace.records[i-1]||from).z-r.z)));
      assert(trace.maxStep<=1,name+' 超过一级');
    }else{
      assert(!trace.records.some(s=>s.body),name+' 上下水贴到障碍');
      trace.cam=await page.evaluate(async()=>{await marginQA.aim();return marginQA.f._cam?.eye;});
      await shot(name);
    }
    return trace.last;
  };
  for(const [bank,sign,end,marks] of [['west',-1,15.42,[25.78,26.963,27.251,27.954]],['east',1,19.715,[28.363,28.966,29.312]]]){
    for(const v of marks){
      const angle=sign<0?Math.PI:0,start=await place(17.53,v,angle);
      const away=await run(bank+'-'+v+'-out','w',{sign,u:end},angle,start);
      await run(bank+'-'+v+'-return','w',{sign:-sign,u:17.46},angle+Math.PI,away);
    }
  }
  const start=await place(17.569,25.852,-Math.PI/2);
  const wet=await run('swim','w',{water:22.45},-Math.PI/2,start);
  assert(wet.swim);
  const home=await run('land','i',{home:true},null,wet);
  assert(!home.swim&&!home.air&&!home.body);
  report.upright=await page.evaluate(async()=>{
    const {f,D,aim}=marginQA;
    for(let i=0;i<36;i++)D.tick(1/60);
    await aim();
    return {eye:f._cam?.eye,q:{...f.q},air:!!f.air,swim:!!f.swim};
  });
  await shot('stood');
  assert(!report.upright.air&&!report.upright.swim,'站稳前再次发生坠水');
  const shore=await page.evaluate(()=>{const {walk,f}=marginQA;return {n:walk(2),q:{...f.q}};});
  report.return=shore;write();
  await page.evaluate(()=>marginQA.aim());
  await shot('returned');
}
