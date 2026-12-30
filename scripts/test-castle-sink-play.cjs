// node scripts/test-hearth-play.cjs <隔离输出目录> 820 820 --fine --sink [--species=dragon] [--last] [--fov=50]
// 从厨房门内侧看水槽，用真实准星和 E。验证走近、手动取消、盛水与喝下，保存双眼及左右肩画面。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
module.exports=async function sink(page,out,snap,checks){
  const species=process.argv.find(x=>x.startsWith('--species='))?.split('=')[1]||'cat';
  const fov=+process.argv.find(x=>x.startsWith('--fov='))?.split('=')[1]||0;
  if(fov)assert(fov>=50&&fov<=110,'视场应在 50° 至 110°');
  const initial=await page.evaluate(({species,fov})=>{
    if(fov)PP.G.save.settings.fpFov=fov;
    const {f,D,paint,check,V,begin,aimAt}=window.hk;
    const coat=PP.SPECIES[species].coats[0],adopted=PP.Pet.create(species,coat,'客人');
    f.p.d.species=species;f.p.d.coat=coat;f.p.pal=adopted.pal;
    V.water=8;V.reserve=15;V.drunk=0;(PP.econ.E().hearth??={}).cups={};
    const pr=D.props().find(p=>p.id===142),[u,v,lv]=pr.at;
    const a=Math.atan2(pr.target[1]-v,pr.target[0]-u);
    window.hk.locate=()=>{
      try{begin(142,false);}catch(e){
        // 记录首帧失败时的角色与场景状态，不能把空帧当作已命中。
        throw Error(e.message+' '+JSON.stringify({active:PP.isle.fpState()===f,stage:PP.isle.dest(),
          species:f.p.d.species,rect:PP.isle.rect()?.vw,hero:!!f._hero,ready:PP.g3.ok(),
          lost:PP.g3.canvas().getContext('webgl2').isContextLost(),err:String(f._err||f._herr||'')}));
      }
      f.q.u=u-1.173*Math.cos(a);
      f.q.v=v-1.173*Math.sin(a);
      f._cam=f._camT=f._vmPose=null;paint();
      check(aimAt(pr)&&D.hot()?.pr?.id===142,'厨房水槽没有拾取');
    };
    window.hk.locate();
    return {u,v,lv,thirst:f.p.n.thirst,water:V.water,fov:PP.G.save.settings.fpFov||78};
  },{species,fov});
  const station=async()=>page.evaluate(()=>{
    const {f,D,V}=window.hk;
    return {q:{u:f.q.u,v:f.q.v,z:f.q.z,lv:f.q.lv},route:f.auto?.rest?.pr?.id??null,
      place:f.hearth?.pr?.id??null,card:f.hearth?.amount,water:V.water,thirst:f.p.n.thirst,
      fov:D.camera().fov*180/Math.PI,chosen:PP.G.save.settings.fpFov||78,ratio:f._hero.cupRatio,
      third:D.camera().third,contact:f._hero.contact,drunk:V.drunk,origin:f._hero.frame.origin,eyes:f._hero.eyeWorld};
  });
  await snap('01-sink',[]);
  await page.keyboard.press('e');
  await snap('02-walk',[.083]);
  const moving=await station();
  assert.equal(moving.route,142,'没有开始走向水槽');
  await page.keyboard.down('a');
  await snap('03-cancel',[.088]);await page.keyboard.up('a');
  const stopped=await station();
  assert(!stopped.route&&!stopped.place,'手动操作后仍在自动走近');
  await page.evaluate(()=>window.hk.locate());
  await page.keyboard.press('e');
  const cup=await snap('04-cup',[1.118]);
  assert.equal(cup.state,'cup');
  const there=await station();
  assert.equal(there.place,142);
  assert.equal(there.q.lv,initial.lv);
  assert(Math.hypot(there.q.u-initial.u,there.q.v-initial.v)<.014,'取水时站位偏移');
  await page.keyboard.press('e');
  const pouring=await snap('05-kettle',[.854]);
  assert.equal(pouring.state,'pour');
  assert.equal(pouring.amount,1);
  const first=await station();
  const turn=async rad=>page.evaluate(rad=>{
    const {f}=window.hk;
    PP.isle.orbit(rad?{yaw:f.yaw+rad,pitch:-.55}:null);
    PP.G.save.settings.fpDist=f.camD=rad?3.8:0;
    f._cam=f._camT=null;
  },rad);
  const sides=[];
  for(const d of [-1,1]){
    await turn(d*1.272);await snap(d<0?'06-left':'07-right',[]);
    const view=await station();
    assert(view.third>0,'侧面退入双眼');
    assert(Math.hypot(...view.origin.map((v,j)=>v-first.origin[j]))<.001,'切换视角时失去站位');
    sides.push(view);
  }
  await turn(0);
  const drink=await snap('08-ready',[1.37]);
  assert.equal(drink.state,'drink');
  assert.equal(drink.amount,3);
  await page.keyboard.press('e');
  const sip=await snap('09-sip',[.735]);
  assert.equal(sip.state,'sip');
  const after=await station();
  assert(Math.abs(initial.water-after.water-.24)<.002,'水塔扣除量不符');
  assert.equal(after.card,2);assert(Math.abs(after.drunk-.08)<.001&&after.thirst>initial.thirst);
  let last=null;
  if(process.argv.includes('--last')){
    for(const i of [2,3]){
      const ready=await snap('10-'+i+'-hold',[.69]);
      assert.equal(ready.state,'drink');
      await page.keyboard.press('e');
      const sip=await snap('10-'+i+'-lip',[.678]);
      assert.equal(sip.state,'sip');assert.equal(sip.amount,4-i);
      const ref=await station();
      for(const side of [-1,1]){
        await turn(side*1.272);
        await snap('10-'+i+(side<0?'-left':'-right'),[]);
        const sideView=await station();
        assert(sideView.third>0,'饮用侧视退入双眼');
        assert(Math.hypot(...sideView.origin.map((v,j)=>v-ref.origin[j]))<.001,'端杯时站位偏移');
      }
      await turn(0);
      await snap('10-'+i+'-sip',[.064]);
      last=await station();
      assert.equal(last.card,3-i);assert(Math.abs(last.drunk-.08*i)<.001);
    }
    assert(Math.abs(initial.water-last.water-.24)<.003,'水塔重复扣水');
    assert(last.thirst>after.thirst,'吞咽与补水不一致');
  }
  await page.keyboard.press('Escape');
  // D.tick 仅推进模拟，收镜依据真实 performance.now()。各跑半秒，避免一帧
  // 快进了模拟时间却在取消后几毫秒就要求已归还视场。
  if(after.fov>initial.fov+.00001)await page.waitForTimeout(464);
  await snap('10-back',[.51]);
  const back=await station();
  assert(!back.route&&!back.place);
  for(const c of [first,after,last].filter(Boolean)){
    assert.equal(c.chosen,initial.fov,'饮用改变了视场选项');
    assert(c.fov>=initial.fov-.0001&&c.fov<=initial.fov+12.61,'补偿量不合理 '+c.fov);
    assert(Math.abs(c.fov-first.fov)<.025,'同一杯内变焦 '+first.fov+' → '+c.fov);
  }
  assert(Math.abs(back.fov-initial.fov)<.001,'没有归还原有视场 '+back.fov);
  const report={species,initial,moving,stopped,there,first,sides,after,last,back,checks};
  fs.writeFileSync(path.join(out,'sink.json'),JSON.stringify(report,null,2));
  return {species,shots:checks.length,pick:there.place,water:after.water,drunk:(last||after).drunk};
};
