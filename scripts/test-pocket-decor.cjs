// node scripts/test-pocket-decor.cjs OUT [--scale=1] [--audit]
// 只测真实 DOM、缩放和家具状态，三维另由 test-journey-tools --entries 拍摄。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const out=process.argv[2],audit=process.argv.includes('--audit');
const scale=Number(process.argv.find(x=>x.startsWith('--scale='))?.slice(8)||1);
fs.mkdirSync(out,{recursive:true});
async function test(page){
  const runs=[],errors=[];
  const capture=tag=>page.screenshot({path:path.join(out,tag+'.png'),animations:'disabled',omitBackground:true});
  const click=async(a,f='')=>{
    const selector='.furnbar button[data-a="'+a+'"]'+(f?'[data-f="'+f+'"]':'');
    const b=page.locator(selector).first();
    await b.click({timeout:3500});
    runs.at(-1).actions.push(a+(f?' '+f:''));
  };
  const state=()=>page.evaluate(()=>{const e=PP.econ.E();return JSON.stringify([e.layout,e.finishes||{}]);});
  const snap=async(name,tag='')=>{
    const q=await page.evaluate(()=>{
      const el=document.querySelector('.furnbar'),fail=[];
      const safe=PP.safeB(),R=PP.isle.rect(),room=[R.x0,R.y0,R.w,R.h].map(Math.round);
      const windows={};
      for(const b of [el,...el.querySelectorAll('button:not(:disabled)')]){
        let r=b.getBoundingClientRect();if(!r.width||!r.height)continue;
        const k=b.dataset.a||'frame',n=b.dataset.f;
        const x=r.x+r.width/2,y=r.y+r.height/2;
        const rail=b.closest('.fd-rooms,.fd-groups,.fd-library,.fd-confirm'),g=rail?.getBoundingClientRect();
        if(g&&(g.y>y||g.bottom<=y))continue;
        const box=[r.x,r.y,r.width,r.height].map(Math.round);
        if(k!=='frame'&&!b.contains(document.elementFromPoint(x,y)))fail.push([k,n,'遮挡',box]);
        // 可滚动清单允许在边缘露出下一项。检验可见交集并在交互阶段滚到具体条目。
        if(r.left<-.51||Math.max(r.top,g?.top??r.top)<-.51||Math.min(r.bottom,g?.bottom??r.bottom)>safe+.51||r.right>innerWidth+.51||r.width<20||r.height<19)
          fail.push([k,n,'越界',box]);
        if(b.scrollWidth>b.clientWidth+1&&k!=='frame')fail.push([k,n,'过宽',b.scrollWidth,b.clientWidth]);
        (windows[k]??=[]).push(box);
      }
      return {safe,room,windows,fail};
    });
    runs.at(-1).steps[name]=q;
    if(q.fail.length)errors.push([runs.at(-1).width,name,q.fail]);
    if(tag)await capture(tag+'-'+name);
    return q;
  };
  await page.evaluate(async()=>{
    window.requestAnimationFrame=()=>0;PP.g3.draw=()=>null;
    PP.setView('isle');PP.isle.sync();
    PP.isle.setFocus('living',true);PP.isle.furnEdit(true);
    const i=new Image();i.src='art/furniture.webp';
    await Promise.all([i.decode(),document.fonts.ready]);
  });
  try{
    for(const [width,height]of [[277,181],[320,217],[344,258],[380,306],[480,319],[563,252],[816,187]]){
      const tag=width===277||width===344||width===816?String(width):'';
      await page.setViewportSize({width,height});
      await page.evaluate(()=>{window.dispatchEvent(new Event('resize'));PP.isle.layout();});
      runs.push({width,height,actions:[],steps:{}});
      const before=await state(),first=await snap('closed',tag);
      assert(first.room[3]>=65,'矮窗房间过小 '+first.room);
      await click('browse');await snap('library',tag);
      await click('cat','bath');await click('add','towel');await snap('added',tag);
      const added=await state();assert.notEqual(added,before);
      await click('rot');const turned=await state()!==added;
      if(!turned)assert(await page.locator('.toast').filter({hasText:'转向后会挡路'}).count(),'转向未给原因');
      await click('unselect');
      assert(!await page.locator('.toast.info').filter({hasText:'转向后会挡路'}).count(),'上一步的短提示盖住新操作');
      if(turned){await click('undo');assert.equal(await state(),added);}
      await click('undo');assert.equal(await state(),before);
      await click('rooms');await snap('rooms',tag);
      await click('room','attic');await click('rooms');await click('room','hall');
      await click('browse');await click('finish','tide');await click('undo');assert.equal(await state(),before);
      await click('rooms');await click('room','living');
      await click('restore');await snap('reset',tag);await click('cancel');
      await click('browse');await click('cat','living');await page.keyboard.press('Escape');
      await click('ccw');await click('larger');await click('fit');await snap('again');
      assert.equal(before,await state());
    }
    await page.setViewportSize({width:784,height:645});
    await page.evaluate(()=>{window.dispatchEvent(new Event('resize'));PP.isle.layout();});
    assert(!await page.locator('.furnbar [data-a=browse]').isVisible());
    await click('done');assert(!await page.locator('.furnbar').count());
  }catch(e){await capture('failure');throw e;}
  finally{fs.writeFileSync(path.join(out,'decor.json'),JSON.stringify({runs,errors},null,2));}
  if(!audit)assert.deepEqual(errors.slice(0,3),[]);
  return {scale,sizes:runs.length,actions:runs.reduce((n,v)=>n+v.actions.length,0),errors:errors.length};
}
runPlaytest(test,{deviceScaleFactor:scale,viewport:{width:460,height:525}}).catch(e=>{console.error(e);process.exitCode=1;});
