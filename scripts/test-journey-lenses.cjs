// node scripts/test-journey-lenses.cjs [证据目录] [宽] [高] [castle,forest,metro]
// 隔离档只负责初始天气和起点。使用同一位主角，真实切镜头、展开菜单并核验点击归属。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [dir,w='1120',h='752',places='castle,forest,metro']=process.argv.slice(2);
const width=Number(w),height=Number(h),shots=[],issues=[];
if(dir)fs.mkdirSync(dir,{recursive:true});
runPlaytest(async page=>{
  const shot=async(id,wait=0)=>{
    if(wait)await page.waitForTimeout(wait);
    const data=await page.evaluate(()=>{
      const I=PP.isle,D=I.fpDebug,f=I.fpState(),c=D.cam(),L=I.rect(),s=PP.G.save.settings;
      const {vx0,vy0,vw,vh}=L;
      const check=sel=>Array.from(document.querySelectorAll(sel)).map(b=>{
        const r=b.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
        const t=document.elementFromPoint(x,y);
        return {a:b.dataset.a,hit:b.contains(t),box:[r.left,r.top,r.width,r.height].map(Math.round),text:b.innerText,at:t?.closest('button')?.dataset.a};
      });
      return {loc:I.dest(),body:{...f.q},yaw:f.yaw,pitch:f.pitch,actor:f.p.d.id,cam:c,high:s.worldHigh,dist:s.fpDist,
        view:[vx0,vy0,vw,vh],error:f._herr,source:D.blocked(f.q.u,f.q.v,f.q.z),bar:check('.fpbar > button'),menu:check('.jy-actions button')};
    });
    for(const b of data.menu.length?data.menu:data.bar){
      if(!b.hit)issues.push([id,b]);
    }
    if(data.source||data.error)issues.push([id,data.source,data.error]);
    const [x,y,ww,hh]=data.view;
    if(x<0||y<0||x+ww>width||y+hh>height)issues.push([id,data.view]);
    if(dir){
      const clip=id.endsWith('menu')||id.endsWith('settings')?undefined:{x,y,width:ww,height:hh};
      await page.screenshot({path:path.join(dir,id+'.jpg'),quality:93,clip});
    }
    shots.push({id,...data});return data;
  };
  const button=async id=>page.locator('.fpbar [data-a="'+id+'"]').first().click({timeout:4900});
  try{
    await page.evaluate(()=>{
      const e=PP.env.get();PP.env.get=()=>({...e,time:{...e.time,phase:'day',light:.91},fx:{}});
      Object.assign(PP.G.save.settings,{fpMouse:false,fpKeysHide:true,fpFull:false,fpDist:7});
      PP.JOURNEY.enter();
    });
    await page.waitForFunction(()=>PP.isle.fpOn()&&PP.isle.fpState()._cam);
    for(const dest of places.split(',')){
      await page.evaluate(id=>{const k=id==='castle'?null:id;if(k!==PP.isle.dest())PP.isle.travel(k);},dest);
      const a=await shot(dest+'-follow',995);
      await button('view');
      const near=await shot(dest+'-eyes',880);
      await page.keyboard.press('v');
      const high=await shot(dest+'-high',1100);
      await button('view');
      const back=await shot(dest+'-again',870);
      for(const b of [near,high,back]){
        if(a.actor!==b.actor||Math.hypot(a.body.u-b.body.u,a.body.v-b.body.v,a.body.z-b.body.z)>.08)issues.push([dest,'位置变化',a.body,b.body]);
      }
      if(near.cam.third||!high.high||high.cam.pitch>=-.42||high.cam.third<2||back.high||a.dist!==back.dist)issues.push([dest,'相机未拉开',a.cam,near.cam,high.cam,back.cam]);
      await button('menu');
      await shot(dest+'-menu',290);
      if(dest==='castle'){
        await button('roam0');await shot(dest+'-settings',240);
        await page.keyboard.press('Escape');
        assert((await page.locator('.jy-index').count())>0,'设置返回世界菜单');
      }
      await page.keyboard.press('Escape');
      await page.waitForFunction(()=>!document.querySelector('.fpmenu'));
    }
    assert.deepEqual(issues,[]);
    return {shots:shots.length,issues};
  }finally{
    if(dir)fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify({shots,issues},null,2));
  }
},{viewport:{width,height},scrollbars:true}).catch(e=>{console.error(e);process.exitCode=1;});
