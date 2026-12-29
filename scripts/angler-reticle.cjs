// 由 test-angling.cjs --reticle 调用。观察 HUD 真正落下的画笔，另存同帧照片。
// 只为复现长时间等待延后鱼靠近的时间。V、E、L、折起与重新进入都调用正式入口。
'use strict';
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
module.exports=async(page,out,id,site)=>{
  const sample=async(name,rod=false)=>{
    const r=await page.evaluate(async name=>{
      const {I,P,D,photo}=ang,ctx=document.querySelector('#stage').getContext('2d'),draw=ctx.stroke;
      const f=I.fpState(),s=P.G.save.settings,k=P.econ.E(),inks=[];
      const pen=document.createElement('canvas').getContext('2d');
      const probe=['#18332cc2','#18282098'].map(c=>{pen.strokeStyle=c;return pen.strokeStyle;});
      for(let i=0;i<30;i++)D.tick(1/30);
      f._cam=null;f.mx=f.my=null;f.last=performance.now();
      ctx.stroke=function(){
        if(probe.includes(this.strokeStyle)){
          const {e,f}=this.getTransform();inks.push({x:e,y:f,ink:this.strokeStyle});
        }
        return draw.apply(this,arguments);
      };
      try{
        ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height);
        I.renderBack(ctx);I.renderFront(ctx);await photo(name);
      }finally{ctx.stroke=draw;}
      return {name,inks,cover:f._cam?.rodCover?.strength||0,line:f.fish?.ph,tool:f.p.tool?.k,remaining:k.bag.bait_worm,
        winding:f._hero?.intent?.winding,lineOut:f._hero?.intent?.lineOut,tools:f._hero?.tools?.map?.(s=>s.id||s.k),
        mode:s.worldHigh?'high':s.fpDist<.5?'eyes':'follow',same:f.fish===window.heldLine,
        closed:window.heldLine?.closed,hit:f._herr?.message||null,keys:f.keys.size,showing:!!f.catchShow};
    },name);
    report.push(r);fs.writeFileSync(path.join(out,'reticle.json'),JSON.stringify(report,null,2)+'\n');
    assert(!r.hit&&!r.showing,name);
    assert.equal(r.tool==='rod',rod,name+' 钓竿工具');
    assert.equal(!!r.line,rod,name+' 线态');
    assert.equal(typeof r.lineOut,'number',name+' 缺少角色手里钓线的出线量');
    if(rod){
      assert(r.same&&!r.closed,name+' 应为同一根钓线');
      assert.equal(r.lineOut,1,name+' 实际钓线尚未放稳');
      assert.equal(r.cover,1,name+' 钓线和叶片不同步');
    }
    assert.equal(!!r.inks.length,!rod,name+' 准星状态');
    assert.equal(r.remaining,report[0].remaining,name+' 未咬钩就扣饵');
    return r;
  };
  const cast=async key=>{
    await page.keyboard.press(key);
    await page.locator('.tidepick [data-b="worm"]').click({timeout:4500});
    await page.evaluate(()=>{
      const f=window.heldLine=ang.I.fpState().fish;
      if(!f)throw Error('没有抛竿');
      const t=performance.now();
      f.t0=t-701;f.come+=60000;f.arrive+=60000;
    });
  };
  const report=[];
  if(process.argv.includes('--canopy')){
    assert.equal(id,'lake','收叶对照需用 lake --reticle');
    await require('./angler-canopy.cjs')(page,out,site,cast);
  }
  await page.evaluate(site=>{
    ang.set(site.q,site.yaw,site.pitch);
    PP.G.save.settings.worldHigh=false;
    PP.G.save.settings.fpDist=0;
    ang.f.camD=0;ang.f.orbit=null;
  },site);
  await sample('reticle-0');
  await cast('l');await sample('reticle-out',true);
  for(const mode of ['high','follow','eyes']){
    await page.keyboard.press('v');
    const r=await sample('reticle-'+mode,true);assert.equal(r.mode,mode);
  }
  await page.keyboard.press('e');
  assert((await sample('reticle-back')).closed,'提前收线没关钓线');
  await page.waitForTimeout(554);
  const settled=await sample('reticle-stow');
  assert(!settled.winding&&!settled.lineOut&&!settled.cover,'原地收线未归位');
  await cast('l');await sample('reticle-before-l',true);await page.keyboard.press('l');
  assert((await sample('reticle-l')).closed,'重复 L');
  await cast('l');await sample('reticle-before-travel',true);
  await page.evaluate(async id=>{
    const {I,D}=ang,where=id==='home'?'lake':null;
    await PP.HORIZON.prepare(where).ready;
    I.travel(where);D.rebuild();D.nav();
  },id);
  const crossed=await sample('reticle-travel');
  assert(crossed.closed&&!crossed.cover,'跨岛没收竿');
  await page.evaluate(async ({id,site})=>{
    const {I,D,set}=ang,where=id==='home'?null:id;
    await PP.HORIZON.prepare(where).ready;
    I.travel(where);D.rebuild();D.nav();set(site.q,site.yaw,site.pitch);
  },{id,site});
  await sample('reticle-home');await cast('l');await sample('reticle-before-fold',true);
  const gone=await page.evaluate(()=>{
    const p=ang.I.fpState().p;
    PP.JOURNEY.fold();
    return {off:!ang.I.fpState(),closed:window.heldLine.closed,rod:p.tool?.k==='rod'};
  });
  assert(gone.off&&gone.closed&&!gone.rod,'折回桌面没清理钓竿');
  await page.evaluate(async id=>{
    if(!PP.JOURNEY.enter(true))throw Error('没有恢复漫游');
    const {D}=ang;
    await PP.HORIZON.prepare(id==='home'?null:id).ready;
    D.rebuild();D.nav();
  },id);
  const back=await sample('reticle-reopen');
  assert(!back.cover,'桌面重新进入后遗留钓线退叶');
  assert(back.closed&&!back.lineOut,'重开后复活钓线');
  assert(!crossed.lineOut&&!crossed.winding,'跨岛首帧带入收线姿势');
  console.log(id+' 早收、三视角、重复 L、跨岛和折回桌面 '+report.length+' 帧');
};
