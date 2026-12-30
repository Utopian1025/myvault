// 真正的 fpTick、按键监听和隔离存档，关闭帧循环，只检查输入与 CPU 场景。
// node scripts/test-castle-walk.cjs（运行库和浏览器变量同 test-navigation.cjs）
const {runPlaytest}=require('./playtest-browser.cjs');
async function runCastleWalk(page, seed0=775655){
  return page.evaluate(seed0=>{
    window.requestAnimationFrame=()=>0;PP.g3.draw=()=>null;
    Object.assign(PP.G.save.settings,{fpMouse:false,fpSpeed:1});PP.setView('isle');PP.isle.sync();
    const F=PP.FORT,I=PP.isle,E=PP.econ.E(),fix=Object.values(F.outdoorFixtures);
    const check=(ok,msg)=>{if(!ok)throw new Error(msg)};
    const ids=m=>{
      const a=new Set();
      for(let i=0;i<m.m.length;i+=3)a.add(m.m[i]>>5);
      return a;
    };
    const countHuts=I.props().filter(q=>q.id>=110&&q.id<130).length;
    const mesh=F.fixtureMesh(null,null,{}),present=ids(mesh);
    // 北侧泉池的两盏铜荷灯已随旧直桥撤除。转检沿纵谷步道生效的三盏行灯。
    const counts={street:4,wall:12,flowers:12,gallery:9,trail:3};
    check(!fix.some(f=>f.kind==='quay')&&fix.length===Object.values(counts).reduce((a,b)=>a+b),'残留旧泉池灯座');
    for(const [kind,n] of Object.entries(counts))check(fix.filter(f=>f.kind===kind).length===n,'灯饰数量变化 '+kind);
    check(new Set(fix.map(f=>f.id)).size===fix.length&&fix.every(f=>present.has(f.id)),'门灯、花箱或行灯缺失或重复');
    check(countHuts===12,'凸窗互动缺失');
    const use=id=>I.click({k:'fixture',id},0,0);
    for(const f of fix)use(f.id);
    const toggled=fix.filter(f=>E.fixtures[f.id]).length;
    const next=F.fixtureMesh(null,null,E.fixtures),diff=next.c.filter((x,i)=>mesh.c[i]!==x).length;
    for(const f of fix){use(f.id);if(f.kind==='flowers')use(f.id)}
    const restored=fix.filter(f=>!E.fixtures[f.id]).length;
    check(toggled===fix.length&&restored===fix.length&&diff>0,'灯或花箱未改变/复原');
    I.fpStart();
    const f=I.fpState(),D=I.fpDebug,idx=ids(D.cpu());
    check(fix.every(q=>idx.has(q.id)),'缺少可点选的底座');
    const switches=F.switches().filter(Boolean);
    check(switches.length===F.ROOMS.length && switches.every(p=>D.hotFromId(F.SW_PK+p.i)?.k==='switch'),'室内开关拾取丢失');
    const keys=(code,down)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,key:code==='Space'?' ':code,cancelable:true}));
    const place=(q,yaw)=>{
      Object.assign(f.q,q); f.keys.clear();
      Object.assign(f,{swim:false,under:false,air:false,vz:0,auto:null,crouch:false,crouchT:false,pose:null,
        glide:false,yaw,pitch:0,safe:{...q},okUV:[q.u,q.v,q.z],stuckT:0,lastP:null});
    };
    const stand=(u,v,zmax)=>{
      const g=D.surf(u,v,zmax);
      return isFinite(g.z)&&!D.blocked(u,v,g.z)?{u,v,z:g.z,lv:g.lv}:null;
    };
    const roomPoint=id=>{
      const r=F.RM[id],c=r.c;
      for(let rad=0;rad<c[2]-.7;rad+=.5)for(let a=0;a<6.28;a+=.65){
        const q=stand(c[0]+Math.cos(a)*rad,c[1]+Math.sin(a)*rad,F.Z[r.lv]+.6);
        if(q&&Math.abs(q.z-F.Z[r.lv])<=.6)return q;
      }
      throw Error('找不到 ' + id);
    };
    // 灯柜和门口调同一组灯，各自按玩家到物件的距离判断可达性。
    const bedside=F.nightLamp,hot=D.hotFromId(bedside.id),room=F.ROOMS[hot.i];
    check(!F.outdoorFixtures[bedside.id]&&idx.has(bedside.id)&&hot.bedside&&room.id==='bedroom','床头灯实体编号冲突');
    const here={u:bedside.at[0]+1.576,v:bedside.at[1],z:F.Z[room.lv]};
    place(here,Math.PI);
    check(!D.fpRange(hot),'走到灯柜旁仍要求走到门口');
    place({...here,z:here.z-12},Math.PI);
    check(D.fpRange(hot),'隔层开启卧室灯');
    place({...here,u:bedside.at[0]-1.58,v:bedside.at[1]+.861},Math.PI);
    check(D.fpRange(hot),'卧室外隔墙开启床头灯');
    place({...here,u:here.u+10.3},Math.PI);
    check(D.fpRange(hot),'隔墙开启卧室灯');
    // 实际画一次小地图和大地图，捕捉旧地块接口遗留和画布裁切后没有复原的异常。
    const map=document.createElement('canvas');map.width=960;map.height=610;
    const ctx=map.getContext('2d');
    for(let i=0;i<2;i++){
      D.mapRender(ctx,map.width,map.height);
      ctx.fillStyle='#f11731';ctx.fillRect(0,0,1,1);
      check(ctx.getImageData(0,0,1,1).data[0]===241,'地图绘制后画布仍被裁切');
      D.mapToggle();
    }
    // 旧生产点不能留下悬空提示或遮挡。新点需要真实网格、可用表面和相符的动作。
    check(!F.PLOTS.length&&!F.HIVES.length&&!F.MODS.some(q=>q.kind==='farm'||q.kind==='hive'),'家中仍有在用的生产区');
    for(const id of [12,20,21,22,23,24,25])check(!idx.has(id)&&!D.hotFromId(id),'旧生产点仍能被拾取 '+id);
    const outdoors={};
    for(const [id,room,act] of [[168,'bower','read'],[169,'seaview','sit'],[159,'terrace','sit'],[F.PK.nest,'nest','nest']]){
      const h=D.hotFromId(id),pr=h?.pr;
      check(idx.has(id)&&pr?.do===act&&!/收蛋|捡蛋|蜂蜜|菜地/.test(h.label),'室外互动错误 '+room);
      const [u,v,lv]=pr.at, p=stand(u,v,F.Z[lv]+.6);
      check(p&&Math.abs(p.z-F.Z[lv])<=.6,'互动处不能站立 '+room);
      place(p,0);
      check(!D.fpRange(h),'站到互动点仍够不着 '+room);
      if(pr.spot){
        const {u:x,v:y,z}=pr.spot,seat=D.surf(x,y,z+.37);
        check(Number.isFinite(seat.z)&&Math.abs(seat.z-z)<.41,'座面错位 '+room+' '+JSON.stringify({seat,spot:pr.spot}));
      }
      outdoors[room]=p;
    }
    // 每 0.2 格沿中线取脚下表面，跨过码头、栈道、两座平台之间的三道接缝。
    const b=F.MD.bower,s=F.MD.seaview;
    const mid=(p,q)=>[(p[0]+q[0])/2,(p[1]+q[1])/2];
    const join=mid(b.poly[1],b.poly[2]),corner=mid(F.MD.walk2.poly[0],F.MD.walk2.poly[1]);
    const path=[[24,49.5],[36.44,49.5],corner,mid(s.poly[0],s.poly[2]),join,mid(b.poly[0],b.poly[2])];
    let support=0;
    for(let i=1;i<path.length;i++){
      const [x,y]=path[i-1],du=path[i][0]-x,dv=path[i][1]-y,n=Math.ceil(Math.hypot(du,dv)/.2);
      for(let t=0;t<=n;t++){
        const u=x+du*t/n,v=y+dv*t/n,p=stand(u,v,.6);
        check(p&&Math.abs(p.z)<=.35&&F.MODS.some(q=>F.inMod(q,u,v,-.001)),'栈道断开或被挡住 '+JSON.stringify({u,v,p}));
        support++;
      }
    }
    const dock=stand(24,50.42,.8);check(dock,'码头无立足点');
    place(dock,-Math.PI/2);
    const far=fix.find(g=>Math.hypot(g.u-f.q.u,g.v-f.q.v)>14);
    use(far.id);check(!E.fixtures[far.id],'远距离误操作');
    // 使用普通步行，不切跑步。新版步速与转向惯性受落脚约束。
    // 以实测路长和公开步速定时，同时检查连续停滞，禁止靠延长时间跨过障碍。
    const walkTo=(v,dir)=>{
      const start=f.q.v,dist=Math.abs(v-start),speed=PP.GROUND_STEP.walk;
      check(speed>1.5&&speed<3.6,'普通步速失常 '+speed);
      let idle=0,i=0;
      keys('KeyW',true);
      while((v-f.q.v)*dir>.0&&i<Math.ceil(30*(dist/speed+.62))){
        const y=f.q.v;D.tick(1/30);i++;
        idle=(f.q.v-y)*dir>.006?0:idle+1;
        check(idle<12,'码头至门厅连续停滞 '+JSON.stringify({i,y,v,q:f.q}));
      }
      keys('KeyW',false);
      return i;
    };
    const inward=walkTo(43.8,-1);
    const enter={...f.q};
    check(enter.v<=43.8&&F.inRoom(F.RM.hall,enter.u,enter.v),'码头未能走进门厅 '+JSON.stringify(enter));
    keys('ArrowRight',true);
    for(let i=0;i<80&&Math.cos(f.yaw+Math.PI/2)>-.998;i++)D.tick(1/30);
    keys('ArrowRight',false);
    const outward=walkTo(49,1);
    const exit={...f.q};check(exit.v>=49,'转身后未能出门 '+JSON.stringify({exit,yaw:f.yaw}));
    // 9 个房间和 4 个室外互动点各从一个可站立处出发，键盘按键和转角由固定种子决定。
    // 每帧水平上限 15/30 + 0.51 格（跑步与滑开墙角），垂直按 70/30 格终端落速加一个体素计算。
    const maxUV=1.011,maxZ=70/30+.251;
    let seed=seed0,rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const trials=[],landings=[];
    for(const room of ['hall','living','bedroom','bath','library','store','kitchen','green','cockpit',...Object.keys(outdoors)]){
      const start=outdoors[room]||roomPoint(room);place(start,rand()*Math.PI*2);
      let distance=0,jumps=0,steps=0,maxShift=0,maxRise=0,blocked=0,first=null,jumpShift=null;
      for(let i=0;i<600;i++){
        if(i%24===0){
          f.keys.clear();f.yaw+=(rand()-.5)*Math.PI*1.65;
          f.keys.add(rand()<.7?'f':rand()<.5?'r':'l');
          if(rand()<.22)f.keys.add('run');
          if(rand()<.35&&!f.air){keys('Space',true);keys('Space',false);if(f.air)jumps++}
        }
        const {u,v,z}=f.q,wasSwimming=f.swim;D.tick(1/30);
        check([f.q.u,f.q.v,f.q.z].every(Number.isFinite),'坐标无穷 '+room);
        const walked=Math.hypot(f.q.u-u,f.q.v-v);distance+=walked;
        if(walked>.02)steps++;
        const rise=Math.abs(f.q.z-z);
        // 上岸时由横卧切到站姿。只有水面附近游出、整只脚可站立、着陆高程一致时单独记账。
        const water=wasSwimming&&!f.swim&&!f.air?D.waterAt(u,v):null;
        const shore=water&&z+.75>water.z-.9&&D.shoreAt(f.q.u,f.q.v,water);
        const landed=shore&&Math.abs(shore.z-f.q.z)<.001&&rise<=3.75;
        if(landed)landings.push({room,i,from:{u,v,z},to:{...f.q},rise,water:water.z});
        maxShift=Math.max(maxShift,walked);if(!landed)maxRise=Math.max(maxRise,rise);
        if(!jumpShift&&(walked>maxUV||!landed&&rise>maxZ))jumpShift={i,from:{u,v,z},to:{...f.q},walked,rise,wasSwimming,swim:f.swim,shore};
        if(!f.swim&&!f.air&&D.blocked(f.q.u,f.q.v,f.q.z)){
          blocked++;
          if(!first)first={i,q:{...f.q},why:D.why(f.q.u,f.q.v,f.q.z)};
        }
      }
      f.keys.clear();for(let i=0;i<30;i++)D.tick(1/30);
      const end={...f.q},badEnd=!f.swim&&D.blocked(end.u,end.v,end.z);
      trials.push({room,start,distance:+distance.toFixed(3),steps,jumps,blocked,maxShift:+maxShift.toFixed(4),maxRise:+maxRise.toFixed(4),first,jumpShift,end,badEnd});
    }
    const issues=trials.filter(q=>q.distance<4||q.badEnd||q.blocked>0||q.jumpShift);
    const result={seed:seed0,countHuts,switches:switches.length,toggled,restored,diff,far:far.id,dock,enter,exit,inward,outward,outdoors,support,seconds:20*trials.length,trials,landings,issues};
    check(!issues.length,'跑跳异常 '+JSON.stringify(issues));
    return result;
  },seed0);
}
module.exports={runCastleWalk};
if(require.main===module)runPlaytest(runCastleWalk).catch(e=>{console.error(e);process.exitCode=1});
