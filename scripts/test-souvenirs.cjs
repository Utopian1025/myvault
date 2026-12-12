// 手作与布置。手作材料走同一个背包，记录只注入旅行中已完成的一次当地体验。
// 若传 light，只测 2D 页面和事务；完整模式才会真实建模和进房。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/keepsakes'),lite=process.argv[3]==='light';
fs.mkdirSync(out,{recursive:true});
const opts={nativeGPU:true,viewport:{width:990,height:690},async setup(page){
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
}};
async function play(page){
 const count=await page.evaluate(()=>{
    const S=PP.SOUVENIR,E=PP.econ,J=PP.journal;
    const v=S.catalog();if(v.length!==21)throw Error('目录 '+v.length);
    for(const k of ['kit_oak','kit_glass','kit_clay'])E.give(k,24);
    const check=(v,s)=>{if(!v)throw Error(s);};
    check(!S.make('nowhere'),'未知图样');check(!S.make('lake'),'没经历过的地点不能制作');
    J.note('visit',{place:'lake'});check(!J.has('lake'),'只是过门');
    J.note('fish',{id:'carp',name:'鲤鱼',eff:'gold',place:'lake'});check(J.has('lake'),'水域记录缺失');
    window.gameSV={S,E,J,check};
    if(!S.open('lake'))throw Error('UI 打不开');return v.length;
 });
 const modal='.souvenir-book',click=async sel=>{
    const btn=page.locator(modal+' '+sel);assert.ok(await btn.count(),sel);await btn.click({force:true,timeout:30000});
 };
 const art=async nm=>page.screenshot({path:path.join(out,nm+'.png')});
 const checkLayout=async()=>{
    const r=await page.evaluate(()=>{
      const el=document.querySelector('.souvenir-book'),b=el.getBoundingClientRect();
      return {x:b.left,y:b.top,r:b.right,w:el.scrollWidth-el.clientWidth,h:b.bottom,vw:innerWidth,vh:innerHeight};
    });
    assert.ok(r.x>=-1&&r.y>=-1&&r.r<r.vw+1&&r.h<r.vh+1&&r.w<=2,'面板越界 '+JSON.stringify(r));
 };
 await checkLayout();await art('lake');
 const size=await page.locator(modal).boundingBox();assert.ok(size.width>=680,'预览太窄 '+size.width);
 await click('[data-finish="3"]');await click('[data-glaze="1"]');await click('[data-do=right]');
 await click('[data-do=make]');await art('made');
 await page.evaluate(()=>{
    const {S,E,check}=gameSV,e=E.E(),l=e.keepsakes.lake;
    check(!S.make('lake'),'重复制作');
    check(l.finish===3&&l.glaze===1&&e.bag.kit_clay===23&&e.bag.kit_glass===23&&e.bag.kit_oak===24,'材料或选色错误 '+JSON.stringify(l));
 });
 await page.setViewportSize({width:380,height:458});await checkLayout();await art('small');
 await page.setViewportSize({width:990,height:690});
 if(!lite){
    await page.evaluate(()=>{
      const {S,E}=gameSV,I=PP.isle;
      if(!PP.g3.init())throw Error('WebGL 初始化');
      const env=PP.env.get();PP.env.get=()=>({...env,time:{...env.time,phase:'night'},fx:{}});
      const c=document.createElement('canvas');c.width=PP.G.W;c.height=PP.G.H;
      const ctx=c.getContext('2d');
      gameSV.paint=()=>{
        ctx.clearRect(0,0,c.width,c.height);I.renderBack(ctx);I.renderFront(ctx);
        const gl=PP.g3.canvas().getContext('webgl2');
        if(gl.isContextLost()||gl.getError())throw Error('GL invalid');
        return c.toDataURL('image/png').split(',')[1];
      };
    });
    const snap=async name=>fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(await page.evaluate(()=>gameSV.paint()),'base64'));
    await page.selectOption(modal+' .sv-room select','living',{force:true,timeout:2400});
    await click('[data-do=place]');
    console.log('PLACED',await page.evaluate(()=>({view:PP.G.isle,dest:PP.isle.dest(),layouts:PP.econ.E().layout.length,msg:document.querySelector('.toast')?.textContent,lamp:PP.SOUVENIR.catalog()[6]})));
    await page.waitForFunction(()=>!!document.querySelector('.furnbar'),null,{polling:120,timeout:15000});
    await snap('placed');
    const tap=async(a,k)=>{
      const pt=await page.evaluate(([a,k])=>{
        const b=document.querySelector('.furnbar [data-a="'+a+'"]'+(k?'[data-f="'+k+'"]':''));
        if(!b||b.disabled)throw Error('不可用 '+a+'/'+k);
        b.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
        const r=b.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
        const p=document.elementFromPoint(x,y);
        if(p?.closest('button')!==b)throw Error('遮挡 '+a+'/'+k+' '+JSON.stringify([x,y,p?.outerHTML.slice(0,110)]));
        return [x,y];
      },[a,k]);
      await page.mouse.click(...pt);
    };
    const checkLamp=async(room,off,glaze=1)=>{
      const row=await page.evaluate(()=>{
        const {S,E}=gameSV,l=E.E().keepsakes.lake,layout=E.E().layout;
        const entries=document.querySelectorAll('.furnbar .fd-library button[data-f="voyage_lake"]');
        const r=layout.filter(it=>it.f==='voyage_lake');
        return {count:r.length,room:r[0]?.room||null,stored:l.room,off:l.off,glaze:l.glaze,lights:S.bulbs().length,entries:entries.length,op:entries[0]?.dataset.a};
      });
      assert.deepEqual(row,{count:room?1:0,room,stored:room||row.stored,off,glaze,lights:room&&!off?1:0,entries:1,op:room?'locate':'add'});
    };
    await checkLamp('living',false);
    await tap('undo');await checkLamp(null,false);
    await tap('redo');await checkLamp('living',false);
    await page.evaluate(()=>PP.debug.render());
    await art('book-living');
    await tap('rooms');await tap('room','hall');await tap('mv','hall');await checkLamp('hall',false);
    await tap('rooms');await tap('room','workshop');await tap('mv','workshop');await checkLamp('workshop',false);
    await tap('unselect');await tap('rooms');await tap('room','living');
    await tap('locate','voyage_lake');
    assert.match(await page.locator('.fd-object small').textContent(),/工坊/);
    await tap('switchLamp');await checkLamp('workshop',true);
    await tap('undo');await checkLamp('hall',true);
    await tap('redo');await checkLamp('workshop',true);
    await tap('locate','voyage_lake');await tap('souvenir','lake');
    await click('[data-glaze="2"]');await click('[data-do=apply]');await click('[data-do=exit]');
    await checkLamp('workshop',true,2);
    await tap('stash');await checkLamp(null,true,2);
    await tap('rooms');await tap('room','living');
    await tap('add','voyage_lake');await checkLamp('living',true,2);
    await tap('undo');await checkLamp(null,true,2);
    await tap('redo');await checkLamp('living',true,2);
    await tap('switchLamp');await tap('souvenir','lake');
    await click('[data-glaze="1"]');await click('[data-do=apply]');await click('[data-do=exit]');
    await checkLamp('living',false);
    for(const [w,h] of [[380,560],[585,390],[812,460],[1180,735],[990,690]]){
      await page.setViewportSize({width:w,height:h});await page.waitForTimeout(130);
      await tap('switchLamp');await checkLamp('living',true);
      await tap('switchLamp');await checkLamp('living',false);
      await page.evaluate(()=>PP.debug.render());await art('book-'+w);
    }
    const st=await page.evaluate(()=>{
      const {S,E,check}=gameSV,layout=E.E().layout,lamp=layout.find(it=>it.f==='voyage_lake');
      check(!!lamp&&lamp.room==='living','不能放进起居室');
      check(S.bulbs().length===1&&S.bulbs()[0].blue,'没有月白照明');
      check(!PP.FURN.owned(E.E()).includes(lamp.f),'重复家具');
      check(S.catalog().find(v=>v.place==='lake').placed,'目录没刷新');
      const it=PP.isle.fpDebug.props().find(pr=>pr.it===lamp);
      check(it?.do==='voyage','不可点击');
      document.querySelector('.furnbar button[data-a=done]').click();
      S.use(lamp);return {id:it.id,room:it.room,stand:it.at,b:S.bulbs()[0]};
    });
    await art('use');await click('[data-do=lamp]');await snap('off');
    const state=await page.evaluate(()=>{
      const {S,J,E,check}=gameSV;
      check(S.bulbs().length===0,'关灯后光源仍存在');
      const v=E.E().layout.find(it=>it.f==='voyage_lake');S.use(v);
      PP.save.write();return !!E.E().keepsakes.lake.off;
    });assert.equal(state,true);
    await click('[data-do=lamp]');await snap('on');
    fs.writeFileSync(path.join(out,'placed.json'),JSON.stringify(st,null,2));
 }else await page.keyboard.press('Escape');
 const report=await page.evaluate(()=>{
    const {S,E,J,check}=gameSV;
    for(const v of S.catalog()){
      if(v.place==='lake')continue;
      J.note('work',{place:v.place,id:'kit_glass',verb:'craft'});
      check(J.has(v.place),'经历未被承认 '+v.place);
      check(S.make(v.place,{finish:v.index%5,glaze:v.index%3}),'未制成 '+v.place);
      check(!S.make(v.place),'重复扣款 '+v.place);
    }
    const e=E.E(),remain=e.bag.kit_oak+e.bag.kit_clay+e.bag.kit_glass;
    check(remain===30,'材料结算 '+remain);PP.save.write();
    return {remain,count:S.catalog().filter(v=>v.owned).length};
 });
 const saved=await page.evaluate(()=>localStorage.getItem('pixelpets.save.v1'));
 const fresh=await page.context().browser().newPage({viewport:opts.viewport}),errors=[];
 fresh.on('pageerror',error=>errors.push(error.message));
 let restored;
 try{
   await fresh.addInitScript(raw=>localStorage.setItem('pixelpets.save.v1',raw),saved);
   await opts.setup(fresh);await fresh.goto(page.url());await fresh.waitForFunction(()=>window.PP?.started);
   restored=await fresh.evaluate(()=>{
     const v=PP.SOUVENIR.catalog(),r=PP.econ.E(),a=v.find(it=>it.place==='lake'),s=r.keepsakes?.lake;
     return {count:v.filter(it=>it.owned).length,placed:a?.placed,room:a?.room,glaze:s?.glaze,finish:s?.finish,off:s?.off,bulbs:PP.SOUVENIR.bulbs().length};
   });
   assert.equal(restored.count,report.count);
   assert.equal(restored.placed,!lite);assert.equal(restored.off,false);
   assert.equal(restored.glaze,1);assert.equal(restored.finish,3);
   if(!lite){assert.equal(restored.room,'living');assert.equal(restored.bulbs,1);}
   assert.deepEqual(errors,[]);
 }finally{await fresh.close();}
 return {count,...report,lite,restored};
}
runPlaytest(play,opts).catch(e=>{console.error(e);process.exitCode=1;});
