// 在隔离 WebGL2 页面里实走、按键、改样、重开存档，查每一步扣料与镜头。
const {runPlaytest}=require('./playtest-browser.cjs'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const [directory='',w='1080',h='690',place='metro',hour='11']=process.argv.slice(2);
const out=directory&&path.resolve(directory);
if(out)fs.mkdirSync(out,{recursive:true});
const viewport={width:+w,height:+h},opts={persistOnReload:true,nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport,
 async setup(page){
   page.setDefaultTimeout(90000);
   await page.addInitScript(({hour})=>{
    window.requestAnimationFrame=()=>0;
    const D=Date,t=D.now(),zero=+new D(2026,6,18,+hour,36);
    window.Date=class extends D{
      constructor(...a){super(...(a.length?a:[zero+D.now()-t]));}
      static now(){return zero+D.now()-t;}
    };
    let seed=2072;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
   },{hour});
 }};
async function run(page){
 const checks=[];
 async function boot(){
  await page.evaluate(async ({world,desktop})=>{
    // 网页模式另外留了网页横条，桌面布局下不应在底部露出这部分。仍跑同一套离线浏览器 QA 存档。
    if(desktop){document.body.classList.remove('web');window.dispatchEvent(new Event('resize'));}
    const P=PP,I=P.isle,D=I.fpDebug;
    if(!P.g3.init())throw Error('缺少 WebGL2');
    Object.assign(P.G.save.settings,{sound:true,quiet:true,fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,fpDist:0,isleBg:true,fpQ:'fine',islePix:false});
    P.setView('isle');I.sync();I.fpStart();
    if(P.HORIZON)await P.HORIZON.prepare(world).ready;
    I.travel(world);const f=I.fpState();D.rebuild();
    f.keys.clear();f.auto=null;f.mx=f.my=null;
    for(let j=0;j<18;j++)D.tick(1/30);
    const gl=P.g3.canvas().getContext('webgl2'),canvas=document.getElementById('stage');
    canvas.width=P.G.W;canvas.height=P.G.H;
    const ctx=canvas.getContext('2d'),m=P.G.save.econ.metro,Q=P.QUARTER,L=P.TOWNLIFE;
    function frame(){
      ctx.clearRect(0,0,canvas.width,canvas.height);I.renderBack(ctx);I.renderFront(ctx);
      if(f._herr||f._err||gl.isContextLost()||gl.getError())throw Error(f._herr||f._err||'画面错误');
    }
    async function aim(){
      Object.assign(f,{aimT:-Infinity,camZ:null,eyeH:null,_cam:null,_camT:null,last:performance.now(),fade:0});
      f.aim=null;f.waitPick=null;P.g3.cancelHover();
      frame();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
      await new Promise(r=>setTimeout(r,18));
      frame();
      return D.hot()?.pk;
    }
    async function walk(id,via=false){
      const s=Q.find(id)||L.district(id)||L.quays.find(q=>q.id===id);
      if(!s)throw Error('地点不存在 '+id);
      if(!via)D.walkAddress(s);
      else if(!f.mapGoal&&!f.auto)throw Error('没领路到 '+id);
      let steps=0;
      for(;steps<3400&&(f.auto||f.mapGoal);steps++){
        D.tick(1/30);
        if(f.q.lv!==1||f.fade||f.swim||D.bodyHits(f.q.u,f.q.v,f.q.z+.096,7.68))throw Error('行走穿插 '+JSON.stringify(f.q));
      }
      const [x,y]=P.METRO3D.footPlace(s,f);
      if(!Number.isFinite(x+y))throw Error(id+' 无有效脚点');
      const d=Math.hypot(f.q.u-x,f.q.v-y);
      if(d>.72||f.air||f.swim)throw Error('未走到目标 '+id+' '+JSON.stringify(f.q));
      const pk=await aim();
      if(pk!==s.pk)throw Error('未瞄准 '+id+' '+JSON.stringify([pk,s.pk,f.q,f.pitch,f.yaw]));
      return {id,pk,steps};
    }
    window.vl={I,D,f,m,walk,frame,aim};
    await aim();
  },{world:place.startsWith("post-")?"metro":place,desktop:process.argv.includes("--desktop")});
 }
 const press=key=>page.keyboard.press(key);
 const read=()=>page.evaluate(()=>{const m=PP.G.save.econ.metro;
   return {seq:m.seq,stage:PP.METRO.sampleState(m)?.stage,pool:[m.pool.earth,m.pool.sand,m.pool.pin,m.port.scrap],craft:m.windcraft||{},goal:vl.f.mapGoal?.address?.id,chair:vl.D.hot()?.pk};
 });
 const click=k=>page.evaluate(k=>{
   const el=document.querySelector('[data-vl="'+k+'"]');
   if(!el||el.disabled)throw Error('操作不可用 '+k+' '+document.querySelector('.vl-leaf')?.innerText);
   const r=el.getBoundingClientRect();
   const c=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
   return [r.x+r.width/2,r.y+r.height/2,el.contains(c),c?.outerHTML.slice(0,67)];
 },k).then(async([x,y,ok,at])=>{assert(ok,'点击被挡 '+k+' '+at);await page.mouse.click(x,y);});
 async function inspect(name,open=true){
   const info=await page.evaluate(async()=>{
     await document.fonts.ready;
     await Promise.all([...document.getAnimations()].filter(a=>/unseal/.test(a.animationName)).map(a=>a.finished.catch(()=>{})));
     vl.frame();
     const el=document.querySelector('.vl-leaf');
     if(!el)return null;
     const r=el.getBoundingClientRect();
     const overflow=[...el.querySelectorAll('button')].filter(x=>x.clientWidth+1<x.scrollWidth).map(x=>x.textContent);
     return {web:document.body.classList.contains('web'),canvas:[PP.G.W,PP.G.H,PP.G._g0],area:[r.x,r.y,r.width,r.height].map(Math.round),scroll:[el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight],
       overflow,body:el.innerText.slice(0,130)};
   });
   if(out)await page.screenshot({path:path.join(out,name+'.jpg'),type:'jpeg',quality:95,timeout:30000});
   checks.push({name,info,...await read()});
   if(open){
     assert(info,'未打开 '+name+' '+JSON.stringify(await read()));
     const [x,y,W,H]=info.area;
     if(process.argv.includes('--desktop'))assert(!info.web&&info.canvas[2]>=viewport.height-4,'桌面仍保留网页横条 '+info.canvas.join('×'));
     assert(x>=-1&&y>=-1&&x+W<=viewport.width+2&&y+H<=viewport.height+2,name+' 越界 '+info.area);
     assert(info.scroll[0]<=1&&!info.overflow.length,name+' 内容超宽 '+JSON.stringify(info));
   }else assert(!info,'未合上 '+name);
 }
 const walk=async(id,via=false)=>{
   checks.push(await page.evaluate(([id,via])=>vl.walk(id,via),[id,via]));
   if(place!=='metro')await inspect('approach-'+id,false);
   await press('e');await inspect('at-'+id);
 };
 try{
   await boot();const start=await read();
   if(place!=='metro'){
     await walk(place);
     const ids=await page.locator('.vl-person').evaluateAll(nodes=>nodes.map(el=>el.dataset.vl.slice(5)));
     assert(ids.length);
     for(const [i,id] of ids.entries()){
       if(i)await click('back');
       await click('talk/'+id);
       await page.waitForTimeout(359);await inspect('post-'+id);
       const query=()=>page.evaluate(id=>{
         const m=PP.G.save.econ.metro,w=PP.METRO.ecology.worker(m,id);
         return [m.seq,w.help,m.port.counter.aid];
       },id);
       const a=await query();
       await click('aid/'+id);
       await inspect('aid-'+id);
       const b=await query(),lab=await page.locator('.vl-leaf').innerText();
       if(b[1]){
         assert.equal(b[0],a[0],'缺少资源时不应改账');
         assert.equal(a[2],b[2]);assert(lab.length>20);
       }else{
         assert.equal(b[0],a[0]+1);assert.equal(b[2],a[2]+1);
         assert(await page.locator('[data-vl="aid/'+id+'"]').isDisabled());
         await press('e');assert.deepEqual(await query(),b,'不能重复扣料');
       }
       checks.push({id,before:a,after:b,reason:lab.split('\n').at(-1)});
     }
     await press('Escape');await page.waitForTimeout(247);await inspect('exit',false);
     return {place,start,results:checks.length};
   }
   if(process.argv.includes('--pass')){
     // 只点游戏现有入口。每段由目标世界预载引路，行走中不重设位置和朝向。
     const wait=async id=>{
       await page.waitForFunction(id=>{
         const I=PP.isle,f=I.fpState();
         return I.dest()===id&&(f?.mapGoal||f?.auto);
       },id,{polling:32});
       await page.evaluate(()=>vl.frame());
     };
     const depart=async id=>{
       await press('g');
       await page.waitForSelector('.routebook');
       const group=await page.evaluate(id=>PP.ROUTES.groupOf(id),id);
       await page.locator('.routebook [data-group="'+group+'"]').click();
       return page.locator('.routebook [data-dest="'+id+'"]').click();
     };
     const family=async(id,k)=>{
       const home=await page.evaluate(k=>PP.VELLORA.get(k).home,k);
       await depart('metro');
       await page.locator('.routebook [data-quarter="home"]').click();
       const pk=await page.evaluate(home=>PP.QUARTER.find(home).pk,home);
       await page.locator('.routebook [data-stop="'+pk+'"]').click();
       await wait('metro');await walk(home,true);
       await click('talk/'+k);await inspect('before-'+id);
       await click('seek/'+k);await wait(id);await walk(id,true);
       await click('talk/'+k);await inspect('onsite-'+id);
       await click('return/'+home);await wait('metro');await walk(home,true);
       await inspect('home-'+id);
       await press('Escape');await inspect('out-'+id,false);
     };
     for(const [region,k] of [['farm','farmer'],['garden','tiller'],['forest','charcoal'],['pasture','dairy'],['orchard','keeper']]){
       await family(region,k);
     }
     await depart('metro');
     await page.locator('.routebook .rt-hike').click();
     await wait('metro');await walk('potter',true);
     await press('Escape');await inspect('finished',false);
     for(const id of ['forest','snow']){
       await depart(id);
       await page.locator('.routebook .rt-hike').click();
       await wait(id);
       const target=await page.evaluate(async id=>{
         const {f,D,aim}=vl,first=PP.FIELDWORK.sites(id)[0];
         for(let i=0;i<3600&&(f.mapGoal||f.auto);i++)D.tick(1/30);
         const pk=await aim();return [id,first.pk,pk];
       },id);
       assert.equal(target[1],target[2]);checks.push(target);
       await inspect('site-'+id,false);
     }
     return {rows:checks.length,regions:5,shortcuts:3};
   }
   await walk('windArch');await click('walk/potter');
   const ids=['potter','glazier','ringer','windArch'];
   for(let j=0;j<3;j++){
     const name=ids[j];await walk(name,true);
     await press('ArrowRight');if(j===2)await press('ArrowRight');await inspect(name+'-choice');
     await press('e');await inspect(name+'-done');
     const b=await read();assert.equal(b.stage,j+1,JSON.stringify(b));
     assert.equal(b.pool.reduce((a,v)=>a+v,0),start.pool.reduce((a,v)=>a+v,0)-j-1,'扣料');
     await page.waitForTimeout(351);await click('walk/'+ids[j+1]);
   }
   await walk('windArch',true);
   await click('hang');await inspect('hung');
   const saved=await read();assert.deepEqual(saved.craft.hung,{form:1,glaze:1,tie:2});
   await click('hang');await page.waitForTimeout(317);
   assert(await page.evaluate(()=>!!PP.VILLAGE_BOOK.beat()));
   await click('walk/potter');await walk('potter',true);
   await press('3');await click('make');await inspect('revise');
   const revised=await read();assert.deepEqual(saved.pool,revised.pool);assert.equal(revised.craft.hung.form,2);
   await press('Escape');await inspect('escape',false);
   await walk('courtyard');await click('talk/grower');await inspect('market');
   await press('Escape');await inspect('closed',false);
   const data=await page.evaluate(()=>{PP.save.write();return JSON.parse(localStorage.getItem('pixelpets.save.v1'));});
   assert.deepEqual(data.econ.metro.windcraft,revised.craft);
   await page.reload();await page.waitForFunction(()=>PP.started,null,{polling:80});
   await boot();
   const final=await read();
   assert.deepEqual(final.craft,revised.craft);
   await walk('windArch');await inspect('arch-after-reload');
   assert((await page.locator('.vl-leaf').innerText()).includes('拨动铃舌'));
   await press('Escape');await page.waitForTimeout(293);await inspect('revisit',false);
   return {start,end:final,entries:checks.length};
 }finally{
   if(out)fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(checks,null,2));
 }
}
runPlaytest(run,opts).catch(e=>{console.error(e);process.exitCode=1;});
