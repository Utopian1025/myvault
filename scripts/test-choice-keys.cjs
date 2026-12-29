// 真实弹窗和临时存档。快捷数字按看得见的选项排列，保留禁用位。键盘不能从输入法候选误交付。
'use strict';
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const out=process.argv[2];
if(out)fs.mkdirSync(out,{recursive:true});
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH||undefined,
    args:['--disable-gpu','--disable-webgl','--disable-background-networking']});
  try{
    const page=await browser.newPage({viewport:{width:772,height:587}}),errors=[],photos=[];
    page.on('pageerror',e=>errors.push(String(e)));
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
    await page.goto(pathToFileURL(path.resolve(__dirname,'../renderer/index.html')).href);
    await page.waitForFunction(()=>window.PP?.started,undefined,{polling:100});
    const ev=f=>page.evaluate(f),key=k=>page.keyboard.press(k);
    const shot=async name=>{
      if(out)await page.screenshot({path:path.join(out,name+'.png')});
      photos.push(name);
    };
    await ev(async()=>{
      PP.onboard?.hide();PP.G.save.settings.sound=false;PP.G.save.settings.ambient=false;
      PP.ui.closeAll();PP.hud.close();
      const e=PP.econ.E(),D=PP.isle.fpDebug;
      e.shrine={incense:Date.now(),day:'',wishes:[{id:'a',text:'让风铃再响起',t:Date.now(),done:false}]};
      window.openShrine=()=>D.shrine();openShrine();await document.fonts.ready;
    });
    const stats=()=>ev(()=>{
      const root=document.querySelector('.orb-pop'),buttons=[...root?.querySelectorAll('button.sp')||[]];
      return {shown:!!root,focus:document.activeElement?.dataset?.a||document.activeElement?.className,
        disabled:buttons.filter(x=>x.disabled).map(b=>b.dataset.a),
        stamps:buttons.filter(b=>b.offsetParent).map(b=>[b.dataset.a,b.querySelector('.kn')?.textContent||'']),
        marked:buttons.filter(b=>b.classList.contains('kfocus')).map(b=>b.dataset.a),
        input:root?.querySelector('input')?.value,count:PP.econ.E().shrine.wishes.length};
    });
    const before=await stats();
    await shot('01-unlit');
    assert.deepEqual(before.disabled,['incense']);assert.deepEqual(before.marked,['wish']);
    assert.deepEqual(before.stamps,[['incense','1'],['wish','2'],['repay','3']]);
    await key('1');assert.deepEqual(await stats(),before);
    await ev(()=>{
      for(const o of [{isComposing:true},{altKey:true},{ctrlKey:true},{metaKey:true},{keyCode:229},{repeat:true}])
        document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,cancelable:true,code:'Digit2',key:'2',...o}));
    });
    assert.deepEqual(await stats(),before);
    await key('2');assert.equal((await stats()).focus,'wishin');
    assert.deepEqual((await stats()).stamps,[['incense','1'],['wish','2'],['wishok','3'],['repay','4']]);
    await page.keyboard.insertText('沿着林间小路找蘑菇');
    await page.keyboard.type(' 3wasdef');
    await ev(()=>{
      for(const o of [{isComposing:true},{keyCode:229},{repeat:true}]){
        document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',code:'Enter',...o,bubbles:true,cancelable:true}));
      }
    });
    const editing=await stats();
    assert.equal(editing.input,'沿着林间小路找蘑菇 3wasdef');assert.equal(editing.count,1);
    await key('Tab');assert.equal((await stats()).focus,'wishok');
    await key('Shift+Tab');assert.equal((await stats()).focus,'wishin');
    await shot('02-typing');await key('Enter');
    assert.equal((await stats()).count,2);assert(!(await stats()).shown);
    await ev(()=>openShrine());await key('3');
    assert(!(await stats()).shown);assert(await ev(()=>PP.econ.E().shrine.wishes[0].done));
    await ev(()=>openShrine());await key('ArrowRight');assert.deepEqual((await stats()).marked,['repay']);
    await key('ArrowLeft');assert.deepEqual((await stats()).marked,['wish']);
    await key('Shift+Tab');assert(String((await stats()).focus).includes('sp-close'));
    await key('Enter');assert(!(await stats()).shown);assert.equal((await stats()).count,2);
    await ev(()=>openShrine());await key('2');await key('Escape');assert(!(await stats()).shown);
    // 没有可用动作时仍能返回。勾选与取消保留原生空格行为。
    await ev(()=>{
      const el=document.createElement('section');el.className='seedpick';
      el.innerHTML='<div class="sp-list"><button class="sp" disabled>缺材料</button><input type="checkbox"></div>';
      PP.hud.pop(el);el.querySelector('input').focus();
    });
    await key('Space');assert(await ev(()=>document.activeElement.checked));
    await key('Escape');assert(!(await stats()).shown);
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({before,editing,errors,photos}));
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
