// Hit-test through real pointer events including a compact landscape and portrait.
// node scripts/test-interior-ui.cjs [output folder]
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/B8interior');
fs.mkdirSync(out,{recursive:true});
if(process.env.DESKTOPIA_GPU!=='1')throw Error('Requires hardware WebGL');
runPlaytest(async page=>{
  const js=(fn,p)=>page.evaluate(fn,p);
  const report={frames:{},checks:[],actions:[]};
  const check=(v,s)=>{if(!v)throw Error(s);report.checks.push(s);};
  const click=async(a,k)=>{
    const pt=await js(([a,k])=>{
      const b=document.querySelector('.furnbar [data-a="'+a+'"]'+(k?'[data-f="'+k+'"]':''));
      if(!b||b.disabled)throw Error('不可用 '+a+'/'+k);
      b.scrollIntoView({block:'center',inline:'nearest'});
      const r=b.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
      const p=document.elementFromPoint(x,y);
      if(!p?.closest('button')?.isSameNode(b))throw Error('遮挡 '+a+'/'+k+' '+JSON.stringify([x,y,p?.outerHTML.slice(0,110)]));
      return [x,y];
    },[a,k]);
    await page.mouse.click(...pt);
    report.actions.push(k?a+'-'+k:a);
  };
  const snap=async name=>{
    const metrics=await js(()=>{
      const start=performance.now();
      PP.debug.render();
      const el=document.querySelector('.furnbar'),S=PP.G.save.settings;
      const bounds=el=>{
        const r=el.getBoundingClientRect();
        if(r.left<-.5||r.top<-.5||r.right>innerWidth+.5||r.bottom>PP.safeB()+.5||r.width<20||r.height<16)
          throw Error('越界 '+el.className+' '+JSON.stringify(r));
        return [r.x,r.y,r.width,r.height].map(Math.round);
      };
      const panel=bounds(el),done=bounds(el.querySelector('[data-a=done]')),camera=bounds(el.querySelector('.fd-camera')),room=PP.isle.rect();
      const visible=sel=>[...document.querySelectorAll(sel)].some(e=>!!e.getClientRects().length);
      if(visible('.petbar,.cutbar,.sdock'))throw Error('布置时遮挡');
      const errors=[...el.querySelectorAll('.fd-body,.fd-library,.fd-rooms,header,.fd-actions,.fd-groups,.fd-object,.fd-confirm')].filter(x=>x.clientWidth&&x.scrollWidth>x.clientWidth+1).map(x=>x.className);
      return {panel,done,camera,room:[room.x0,room.y0,room.w,room.h],errors,ms:Math.round(performance.now()-start)};
    });
    report.frames[name]=metrics;
    await page.screenshot({path:path.join(out,name+'.png'),animations:'disabled'});
    if(metrics.errors.length)throw Error(name+' 横向溢出 '+metrics.errors);
  };
  const state=()=>js(()=>{const e=PP.econ.E();return JSON.stringify([e.layout,e.finishes||{}]);});
  await js(()=>{
    const g=document.createElement('canvas').getContext('webgl2');
    if(!g||/swiftshader|llvmpipe/i.test(g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)))throw Error('WebGL');
    PP.setView('isle');PP.isle.sync();
    const I=PP.isle,S=PP.G.save.settings;
    S.islePos={x:.8,y:.95};S.isleZ=11;S.isleYaw=.54;S.islePitch=31;
    I.setFocus('living',true);I.furnEdit(true);
    const img=new Image();img.src='art/furniture.webp';return img.decode();
  });
  await snap('living');
  await click('cat','placed');await snap('placed');
  await click('rooms');await snap('rooms');
  await click('room','hall');await click('finish','tide');
  await click('cat','living');await snap('hall');
  const base=await state();
  await click('cat','bath');await click('add','towel');
  const added=await state();
  assert.notEqual(base,added);
  await snap('towel');await click('rooms');await click('room','attic');
  check(added===await state(),'浏览楼上保留原坐标');
  await snap('moving');await click('mv','attic');
  const moved=await state();
  check(JSON.parse(moved)[0].at(-1).room==='attic','选择后才能搬上楼');
  await snap('attic');
  await page.keyboard.press('Control+z');assert.equal(added,await state());
  await page.keyboard.press('Control+Shift+z');assert.equal(moved,await state());
  await click('floor');await snap('floor');await click('floor');await click('cw');await click('larger');await snap('rotated');
  await click('fit');await click('restore');await snap('restore');
  await page.keyboard.press('Escape');
  assert.equal(moved,await state());await click('stash');await click('undo');
  check(moved===await state(),'收纳撤销、跨楼、旋转和缩放后可复原');
  for(const [w,h] of [[1440,900],[768,540],[639,442],[390,820],[352,436],[480,352],[865,720]]){
    await page.setViewportSize({width:w,height:h});
    await page.waitForFunction(w=>PP.G.W===w&&document.querySelector('.furnbar').dataset.box===w+'x'+PP.safeB(),w,{polling:120,timeout:6000});
    await click('rooms');await click('room',w%2?'hall':'living');
    await click('cat','living');await snap('view'+w);
    if(w<=480){
      const inspect=()=>js(()=>['.fd-groups .on','.fd-library button','.fd-tones button','[data-a=restore]'].every(sel=>{
        const b=document.querySelector('.furnbar '+sel);
        if(!b)return false;
        const r=b.getBoundingClientRect();
        return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      }));
      check(await inspect(),'小窗首件家具可点 '+w);
      await click('cat','attic');
      check(await inspect(),'切换后分类保持可见 '+w);await snap('attic'+w);
    }
    await click('rooms');await snap('rooms'+w);await page.keyboard.press('Escape');
  }
  await click('done');
  const after=await js(()=>{
    const s=PP.G.save.settings;
    return [PP.isle.furnEditing(),document.body.classList.contains('arranging'),s.isleZ,s.isleYaw,s.islePitch];
  });
  assert.deepEqual(after,[false,false,11,.54,31]);
  report.checks.push('视角独立、完成恢复');
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
  return report;
},{viewport:{width:1000,height:684},nativeGPU:true,setup:page=>page.addInitScript(()=>{window.requestAnimationFrame=()=>0;})}).catch(e=>{console.error(e);process.exitCode=1;});
