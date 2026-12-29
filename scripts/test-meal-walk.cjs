// node scripts/test-hearth-play.cjs OUT 952 654 --fine --beakers --walk-seats --rise --step
// 沿用同一进程和存档。只在走近前摆初始位置，后续以游戏的实际输入、碰撞、时间和视角推进。
'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
module.exports=async(page,out,snap,dish)=>{
  const traces=[],save=()=>fs.writeFileSync(path.join(out,'seats.json'),JSON.stringify(traces,null,2));
  const setup=async(i,offset)=>{
    const entry=await page.evaluate(({i,offset})=>{
      const {f,D,check,aimAt,paint}=window.hk,H=PP.HEARTH;
      check(!f.hearth&&!f.auto,'上次用餐未清理');
      const pr=D.props().find(q=>q.id===143),s=pr.chairs[i],lv=pr.at[2],z=PP.FORT.Z[lv];
      let u=s.u-offset*Math.cos(s.yaw),v=s.v+(i%3===2?-.37:.37),barrier=0;
      if(!offset){
        // 另从餐桌端头试走，挑出直线确实会穿过凳腿的可站点，不用造墙或改碰撞。
        const [x,y]=H.diningSeat(pr,s).at;
        findCorner:for(const deep of [1.9,2.05,1.81,1.5])for(const side of [1.79,1.871,1.948,2.07,2.31]){
          const m=s.u+deep*Math.cos(s.yaw),n=s.v+(i%3===2?side:-side),ground=D.surf(m,n,z+1.061);
          if(ground.lv!==lv||Math.abs(ground.z-z)>.4||D.blocked(m,n,ground.z))continue;
          if(H.diningSeat(pr,{u:m,v:n}).seat!==s)continue;
          let blocked=0;
          for(let j=1;j<48;j++)if(D.blocked(m+(x-m)*j/48,n+(y-n)*j/48,ground.z))blocked++;
          if(blocked>0){u=m;v=n;barrier=blocked;break findCorner;}
        }
        check(barrier>0,'未找到从侧面必须绕路的凳子 '+i);
      }
      const a=D.surf(u,v,z+1.061);
      check(a.lv===lv&&Math.abs(a.z-z)<.826&&!D.blocked(u,v,a.z),'餐凳外侧已被挡 '+i+' '+JSON.stringify({u,v,a}));
      Object.assign(f.q,{u,v,z:a.z,lv});f.keys.clear();
      Object.assign(f,{air:false,camZ:a.z,yaw:s.yaw,pitch:-.494,vz:0,eyeH:6.55,aim:null,_cam:null,_camT:null});
      PP.isle.orbit(null);PP.G.save.settings.fpDist=f.camD=0;
      const h=H.diningSeat(pr,f.q),[x,y]=h.at;
      check(h.seat===s&&Math.abs(Math.hypot(s.u-x,s.v-y)-1.08)<.0001,'没有选到实际最近的座位 '+i);
      check(!D.fpRange({k:'prop',pr}),'同一餐桌被西侧的地图点挡住 '+i);
      paint();
      if(D.hot()?.pr?.id!==143)aimAt(pr);
      check(D.hot()?.pr?.id===143,'未真正对准餐桌 '+i);
      return {i,barrier,at:h.at,chair:[s.u,s.v,s.z],from:[u,v,a.z],yaw:f.yaw,side:s.yaw};
    },{i,offset});
    traces.push(entry);save();
    await page.keyboard.press('e');
    const use=await page.evaluate(()=>{
      const {f,tick}=window.hk;tick(.018);
      return {goal:f.auto?.rest?.pr.id,immediate:f.hearth?.pr?.id,at:f.auto?.rest?.place?.at,here:[f.q.u,f.q.v,f.q.z]};
    });
    Object.assign(entry,{use});save();
    assert.equal(use.goal,143,'没有按原路靠近');assert.equal(use.immediate,undefined,'从过道直接穿桌');
    assert.deepEqual(use.at,entry.at);
    return entry;
  };
  const abort=await setup(0,1.53);
  await page.keyboard.down('d');
  abort.stop=await page.evaluate(d=>{
    const {f,tick}=window.hk;tick(.052);
    return {walking:!!f.auto,active:!!f.hearth,stock:PP.econ.count(d)};
  },dish);await page.keyboard.up('d');save();
  assert.deepEqual(abort.stop,{walking:false,active:false,stock:1});
  const pathTests=process.argv.includes('--detour')?[0,1,2,3,4,5,6,11]:[0,1,2,3,4,5];
  for(const index of pathTests){
    const i=index%6,visit=await setup(i,index>5?0:1.51);
    const travel=await page.evaluate(({dish,visit})=>{
      const {f,D,check,tick,advanceCup}=window.hk;
      let trail=[visit.use.here],longest=0;
      for(let n=0;n<220&&f.auto;n++){
        const before=trail.at(-1);advanceCup(1/60);tick(1/60);
        const {u,v,z}=f.q,dist=Math.hypot(u-before[0],v-before[1]);
        longest=Math.max(longest,dist);
        check(dist<=.152&&!D.blocked(u,v,z),'跨进了桌或凳 '+JSON.stringify([u,v,z,before]));
        check(Math.abs(z-visit.from[2])<=.4,'沿路抬脚过高 '+z);
        trail.push([u,v,z]);
      }
      check(f.hearth?.pr?.id===143,'未能走到选中位置 '+JSON.stringify(trail.slice(-3)));
      const h=f.hearth;
      return {chair:h.chair,face:h.face,arrive:h.at,trail,longest,stock:PP.econ.count(dish)};
    },{dish,visit});
    Object.assign(visit,travel);save();
    assert.equal(travel.stock,1);assert.deepEqual(travel.chair,visit.chair);assert.equal(travel.face,visit.side);
    assert(Math.hypot(travel.arrive[0]-visit.at[0],travel.arrive[1]-visit.at[1])<.001);
    await page.evaluate(i=>{
      const {f}=window.hk;
      if(i%3!==1){
        PP.isle.orbit({yaw:f.hearth.face+(i%3?1:-1)*1.35,pitch:-.275});
        PP.G.save.settings.fpDist=f.camD=3.96;
      }
      f._cam=f._camT=null;
    },i);
    const seated=await snap((visit.barrier?'around-':'seat-')+i,[.776]);assert.equal(seated.state,'plate');
    await page.keyboard.press('Escape');
    const done=await page.evaluate(d=>{
      const {f,tick}=window.hk;tick(.73);
      return {active:!!f.hearth,walking:!!f.auto,stock:PP.econ.count(d),left:!!PP.econ.tableLeft(f.p),back:[f.q.u,f.q.v,f.q.z]};
    },dish);
    assert(!done.active&&!done.walking&&!done.left&&done.stock===1);assert.deepEqual(done.back,travel.arrive);
    visit.done=done;save();
  }
  await page.evaluate(()=>{
    const {f,begin}=window.hk;
    PP.isle.orbit(null);PP.G.save.settings.fpDist=f.camD=0;f._camT=null;
    begin(143,false);
  });
};
