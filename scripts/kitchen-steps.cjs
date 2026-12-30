// 菜谱确认后只读正式灶台与库存。三个步骤均由真实 E 键驱动，不替换状态或结算。
'use strict';
const assert=require('node:assert/strict');
const phases=['prep','tend','serve'];
async function kitchenSteps(page,{recipe,manual=false,cancelAt=null,onReady,onAct,onOven}={}){
  assert(!cancelAt||phases.includes(cancelAt));
  const snapshot=()=>page.evaluate(id=>{
    const I=PP.isle,f=I.fpState(),item=k=>PP.econ.count(k);
    const source=I.fpDebug.props().find(o=>o.do==='cookp');
    return {actor:f.p.d.id,dest:I.dest(),spot:source?.at,done:item('d_'+id),
      meals:PP.journal.econ().cooked?.[id]||0,food:Object.entries(PP.LIFE.DISH[id].need).map(([k,n])=>[k,n,item(k)])};
  },recipe);
  const initial=await snapshot(),stops=[],oven=[];
  const type=await page.evaluate(id=>PP.COOKERY.recipe(id),recipe);
  const baked=type.kind==='bread'||type.kind==='bake';
  assert.equal(!!type.oven,baked,'菜谱和烘烤工序不符 '+recipe);
  assert(initial.spot&&initial.dest===null&&initial.food.every(([,n,count])=>count>=n),JSON.stringify(initial));
  async function until(at,fraction=0){
    try{
      await page.waitForFunction(({at,manual,fraction})=>{
        const I=PP.isle;
        const ready=()=>{
          const h=I.fpState()?.hearth;
          if(!at)return !h;
          return h?.kind==='cook'&&h.state===at&&(!fraction||h.time>=PP.COOKERY.duration[at]*fraction);
        };
        // 旧旅途、手记脚本禁用请求动画帧，照常逐步推进真实世界，遇到等待按键的阶段就停。
        if(manual)for(let i=0;i<12&&!ready();i++)I.fpDebug.tick(1/60);
        return !!ready();
      },{at,manual,fraction},{polling:manual?55:'raf',timeout:32000});
    }catch(error){
      const state=await page.evaluate(()=>{
        const f=PP.isle.fpState(),h=f?.hearth;
        return {here:PP.isle.dest(),q:f&&[f.q.u,f.q.v,f.q.lv],walking:!!f?.auto,kind:h?.kind,state:h?.state,
          prompt:document.querySelector('.toast,.ecopanel,.journal-book')?.innerText.slice(0,140)};
      }).catch(()=>null);
      throw Error('灶台未进入 '+(at||'结束')+' '+JSON.stringify(state),{cause:error});
    }
    if(manual)await page.evaluate(()=>{
      // 禁用 RAF 时，上面的 tick 已把灶台推进到取样点。截图和轮询消耗的墙钟时间
      // 不应再由 fpFrame 补算一次，否则慢机在揭盖取样时会提前越过装盘边界。
      const f=PP.isle.fpState();if(f)f.last=performance.now();
      PP.debug.render();
    });
  }
  for(const at of phases){
    await until(at);
    assert.deepEqual(await snapshot(),initial,'尚未装盘就已结算或换了主角');
    const point=await page.evaluate(()=>{const q=PP.isle.fpState().q;return [q.u,q.v,q.lv];});
    const [u,v,lv]=initial.spot;
    assert.equal(point[2],lv);
    assert(Math.hypot(point[0]-u,point[1]-v)<=3.4,'没有站到灶台前 '+JSON.stringify({point,goal:initial.spot}));
    assert.equal(await page.locator('[data-cook]:visible,.journal-book:visible').count(),0);
    stops.push({at,point});await onReady?.(at);
    if(at==='serve'&&baked){
      assert.deepEqual(await page.evaluate(()=>{
        const t=PP.isle.fpState().hearth?.tools;return [t?.cover,t?.baked];
      }),[0,1],'端起时锅盖或食物状态不对');
    }
    if(cancelAt===at){await page.keyboard.press('Escape');break;}
    await page.keyboard.press('e');await onAct?.(at);
    // 在翻拌与出菜之间自动合盖、烘焙、揭盖。不能多按一次 E 或提前消耗食材。
    if(at==='tend'&&baked){
      for(const [name,time] of [['closing',.1],['covered',.5],['opening',.89]]){
        await until('oven',time);
        const state=await page.evaluate(()=>{
          const h=PP.isle.fpState().hearth;
          return {state:h.state,time:h.time,cover:h.tools.cover,baked:h.tools.baked,button:PP.COOKERY.guide(h)[0]};
        });
        assert.equal(state.state,'oven');assert.equal(state.button,'');
        assert(state.cover>=0&&state.cover<=1&&state.baked>=0&&state.baked<=1,JSON.stringify(state));
        if(name==='covered')assert.equal(state.cover,1,'烘焙中锅盖未合上');
        assert.deepEqual(await snapshot(),initial,'烘烤时库存提前变化');
        oven.push({name,...state});await onOven?.(name);
      }
      assert(oven[0].baked<oven[1].baked&&oven[1].baked<oven[2].baked,JSON.stringify(oven));
    }
  }
  await until(null);
  const last=await snapshot();
  assert.equal(last.actor,initial.actor);assert.equal(last.dest,null);
  if(cancelAt)assert.deepEqual(last,initial,'中断后材料、成品或次数有变化');
  else{
    assert.equal(last.done,initial.done+1);assert.equal(last.meals,initial.meals+1);
    assert.deepEqual(last.food,initial.food.map(([k,n,count])=>[k,n,count-n]),'结算数量与配方不符');
    assert.equal(await page.evaluate(()=>PP.ui.modalOpen()),false,'做完菜后不该自动弹页');
  }
  return {stops,initial,last,cancelAt,oven};
}
module.exports=kitchenSteps;
