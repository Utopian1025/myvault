// 传送门选址验收。--world 由 G 打开真实城堡门，默认只测纸面与原生键鼠，避免重复编译同一张场景。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [dest,w='1000',h='680']=process.argv.slice(2),viewport={width:+w,height:+h};
const out=path.resolve(dest||'../Desktopia-evidence/B9/routes'),world=process.argv.includes('--world');
fs.mkdirSync(out,{recursive:true});
async function setup(page){
  page.setDefaultTimeout(12000);
  if(viewport.width<440)await page.emulateMedia({reducedMotion:'reduce'});
  if(!world)await page.addInitScript(()=>{
    const raf=requestAnimationFrame;
    window.requestAnimationFrame=fn=>fn.name==='loop'?0:raf(fn);
  });
}
runPlaytest(async page=>{
  const shots=[],problems=[],book=page.locator('.routebook'),key=k=>page.keyboard.press(k);
  const {groups}=await page.evaluate(world=>{
    const p=PP;
    p.season=()=>'summer';
    if(world){
      p.G.save.settings.fpKeysHide=true;
      p.setView('isle');p.isle.sync();
    }else{
      p.G.W=innerWidth;p.G.H=innerHeight;p.G.isle=true;
      p.ROUTES.open({current:null,selected:null,go(){},choose(){},preview(){}});
    }
    return {groups:p.ROUTES.groups};
  },world);
  if(world)await key('g');
  await book.waitFor();await page.waitForTimeout(260);
  const record=async(id,scene=id)=>{
    const entry=await book.evaluate(async(root,id)=>{
      await document.fonts.ready;
      await Promise.all(Array.from(root.querySelectorAll('img'),img=>img.decode()));
      const art=root.querySelector('article img'),a=art.getBoundingClientRect(),b=root.getBoundingClientRect(),safe=PP.safeB?.()||innerHeight;
      const miss=[],clip=[],round=Math.round;
      const hit=el=>{
        const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
        return r.width>10&&r.height>10&&y<=safe&&el.contains(document.elementFromPoint(x,y));
      };
      const pick=root.querySelector('.rt-list [aria-pressed=true][data-dest],nav [aria-pressed=true][data-dest]');
      if(!pick||pick.dataset.dest!==id||!hit(pick))miss.push('当前页');
      for(const el of root.querySelectorAll('button:enabled:not([hidden])')){
        if(!el.getClientRects().length)continue;
        const title=el.title||el.innerText||el.getAttribute('aria-label');
        if(el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1)clip.push(title.slice(0,28));
        if(!el.closest('.rt-list,.rt-copy')&&!hit(el))miss.push(title);
      }
      const box=[b.x,b.y,b.width,b.height].map(round);
      const fits=b.x>=-.9&&b.y>=-.9&&b.right<=innerWidth+1&&b.bottom<=safe+1&&root.scrollWidth<=root.clientWidth+1;
      const artOk=art.src.endsWith('/'+id+'.webp')&&art.naturalWidth>160&&a.width>100&&a.height>40;
      return {id,box,art:[a.width,a.height,art.naturalWidth,art.naturalHeight].map(round),artOk,miss,clip,fits};
    },id);
    shots.push({...entry,scene});
    if(!entry.artOk||entry.miss.length||entry.clip.length||!entry.fits)problems.push(entry);
    await page.screenshot({path:path.join(out,scene+'.jpg'),type:'jpeg',quality:94});
  };
  try{
    for(const [index,g] of groups.entries()){
      await book.locator('[data-group="'+index+'"]').click();
      for(const [j,id] of g.ids.entries()){
        if(j)await key('ArrowDown');
        await record(id);
      }
      if(g.ids.includes('metro')){
        // 港口和学院同一分类。切到学院必须收起门牌，切回港口再按街区检查。
        if(g.ids.at(-1)==='academy'){
          assert.equal(await book.locator('[data-quarter],[data-stop]').count(),0);
          await book.locator('.rt-list [data-dest="metro"]').click();
          assert.equal(await book.locator('[data-quarter="shop"]').getAttribute('aria-pressed'),'true');
        }
        for(const k of ['work','home']){
          await book.locator('[data-quarter="'+k+'"]').click();
          await record('metro','metro-'+k);
        }
      }
    }
    await key('Escape');await book.waitFor({state:'detached'});
    assert.equal(await page.locator('.scrollwork').count(),0,'关闭后残留卷边');
    assert.equal(problems.length,0,JSON.stringify(problems.slice(0,2)));
    if(!world){
      const reopen=async(current,selected)=>{
        await page.evaluate(({current,selected})=>{
          window.routeQA={actions:[],previews:[]};
          PP.ROUTES.open({current,selected,
            go:(...args)=>routeQA.actions.push(['go',...args]),
            choose:id=>routeQA.actions.push(['choose',id]),
            preview:id=>routeQA.previews.push(id)});
        },{current,selected});
        await book.waitFor();await page.waitForTimeout(245);
      };
      const action=()=>page.evaluate(()=>routeQA.actions);
      const inPlace=async id=>{
        assert.equal(await book.getAttribute('data-place'),id);
        assert.equal(await book.locator('[aria-current=location]').getAttribute('data-dest'),id);
        assert.equal(await book.locator('[data-cmd=go]').isVisible(),false);
        assert.equal(await book.locator('[data-cmd=home]').isVisible(),true);
        assert.deepEqual(await page.evaluate(()=>routeQA.previews),[]);
        assert.equal(await book.locator('figcaption').textContent(),'正在这里');
      };
      await reopen('sea','farm');await inPlace('sea');
      await key('Enter');assert.deepEqual(await action(),[],'当前地点禁止重复启程');
      const port=groups.findIndex(g=>g.ids.includes('metro'));
      assert(port>=0);
      await book.locator('nav [data-group="'+port+'"]').focus();
      await key('Enter');
      assert.deepEqual(await action(),[],'切换分类不可直接启程');
      assert.equal(await book.getAttribute('data-place'),'metro');
      const west=book.locator('[data-quarter="home"]');
      await west.click();await key('ArrowRight');
      assert.equal(await book.getAttribute('data-place'),'farm');
      await key('ArrowLeft');assert.equal(await west.getAttribute('aria-pressed'),'true','当前页记住最后选过的街区');
      await west.focus();
      await key('End');
      const last=await book.locator('[data-stop]').last().getAttribute('data-stop');
      assert.equal(await page.evaluate(()=>document.activeElement.dataset.stop),last);
      await key('e');await book.waitFor({state:'detached'});
      assert.deepEqual(await action(),[['go','metro',{address:Number(last)}]]);
      await reopen('metro','forest');await inPlace('metro');
      await book.locator('[data-cmd=home]').click();await book.waitFor({state:'detached'});
      assert.deepEqual(await action(),[['go',null]]);
      await reopen('_stale','brook');
      assert.equal(await book.getAttribute('data-place'),'brook');
      await book.locator('[data-cmd=choose]').click();await book.waitFor({state:'detached'});
      assert.deepEqual(await action(),[['choose','brook']]);
      await reopen(null,'farm');await key('ArrowDown');
      assert.equal(await book.getAttribute('data-place'),'garden');
      await key('Enter');await book.waitFor({state:'detached'});
      assert.deepEqual(await action(),[['go','garden']]);
      await reopen(null,'_stale');assert.equal(await book.getAttribute('data-place'),'farm');
      await key('g');await book.waitFor({state:'detached'});
      assert.deepEqual(await action(),[]);assert.equal(await page.locator('.scrollwork').count(),0);
    }
    return {world,viewport,frames:shots.length,reopens:world?0:5};
  }finally{
    fs.writeFileSync(path.join(out,'atlas.json'),JSON.stringify({world,viewport,shots,problems},null,2));
  }
},{setup,viewport,nativeGPU:world&&process.env.DESKTOPIA_GPU==='1'}).catch(e=>{console.error(e);process.exitCode=1;});
