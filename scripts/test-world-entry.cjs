// DESKTOPIA_GPU=1 node scripts/test-world-entry.cjs ../Desktopia-evidence/B8entry
// 实际浏览器新档。测从欢迎笺第一次进入到完整材质，随后用该伙伴的档重开。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/B8entry');
const url=pathToFileURL(path.resolve(__dirname,'../renderer/index.html')).href;
async function run(){
  assert.equal(process.env.DESKTOPIA_GPU,'1');
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH||undefined,
    ignoreDefaultArgs:['--enable-unsafe-swiftshader'],args:['--disable-software-rasterizer','--disable-background-networking']});
  const page=await browser.newPage({viewport:{width:1136,height:730}});
  page.setDefaultTimeout(60000);
  const report={passed:false,errors:[],cycles:[]};
  const js=(f,v)=>page.evaluate(f,v), save=()=>fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
  const shot=async name=>page.screenshot({path:path.join(out,name+'.png'),animations:'disabled'});
  page.on('pageerror',e=>report.errors.push(e.stack||e.message));
  page.on('console',m=>{
    if(m.type()==='error'||/first view|world detail|diorama shader|isle3d|GL_INVALID/.test(m.text()))report.errors.push(m.text().slice(0,200));
  });
  await page.addInitScript(()=>{
    const Native=Date,delta=+new Native(2026,5,21,13,10)-Native.now();
    window.Date=class extends Native{constructor(...a){super(...(a.length?a:[Native.now()+delta]));}static now(){return Native.now()+delta;}};
    const t=()=>Math.round(performance.now());
    const r=window.metrics={links:[],timing:[],long:[],frames:0,stage:''};
    new PerformanceObserver(list=>r.long.push(...list.getEntries().map(q=>[Math.round(q.startTime),Math.round(q.duration)])))
      .observe({type:'longtask',buffered:true});
    const record=(...data)=>r.timing.push([t(),...data]);
    const p=WebGL2RenderingContext.prototype,src=p.shaderSource,orig=p.getProgramParameter,link=p.linkProgram;
    const labels=new WeakMap(),jobs=new WeakMap();
    p.shaderSource=function(h,s){labels.set(h,s.length);return src.call(this,h,s);};
    p.linkProgram=function(h){
      const q={length:Math.max(...this.getAttachedShaders(h).map(x=>labels.get(x)||0)),submitted:t(),wait:0};
      jobs.set(h,q);r.links.push(q);return link.call(this,h);
    };
    p.getProgramParameter=function(h,key){
      const now=t(),v=orig.call(this,h,key);const q=jobs.get(h);
      if(q){q.wait=Math.max(q.wait,t()-now);if(key===this.LINK_STATUS)q.checked=t();}
      return v;
    };
    function frame(){
      if(window.PP?.started){
        const stage=PP.g3.worldStage();
        if(stage!==r.stage){r.stage=stage;record(stage);}
        if(PP.isle.fpOn()&&PP.g3.canvas()?.width>400&&['first','full','fallback'].includes(stage)){
          if(!r.frames)r.first=t();
          r.frames++;
        }
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  });
  try{
    await page.goto(url,{waitUntil:'domcontentloaded'});
    for(const i of [0,1]){
      if(i)await page.reload({waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>window.PP?.started,null,{polling:40});
      const boot=await js(()=>{
        const gl=PP.g3.canvas()?.getContext('webgl2');
        const debug=gl?.getExtension('WEBGL_debug_renderer_info');
        Object.assign(PP.G.save.settings,{weather:'sun',fpFull:true});
        return {at:performance.now(),stage:PP.g3.worldStage(),driver:debug&&gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)};
      });
      console.log('boot',i,boot);
      assert.doesNotMatch(boot.driver||'',/SwiftShader|llvmpipe/i);
      if(!await js(()=>PP.isle.fpOn())){
        if(await page.locator('[data-start=castle]').first().isVisible())await page.locator('[data-start=castle]').first().click();
        else await js(()=>PP.isle.fpStart());
      }
      await page.waitForFunction(()=>window.metrics.frames>3,null,{polling:100});
      console.log('entered',await js(()=>metrics.timing));
      await shot(i+'-entered');
      const before=await js(()=>({stage:PP.g3.worldStage(),q:{...PP.isle.fpState().q},yaw:PP.isle.fpState().yaw}));
      await page.keyboard.down('ArrowRight');await page.waitForTimeout(280);await page.keyboard.up('ArrowRight');
      await page.waitForTimeout(260);
      const after=await js(()=>({yaw:PP.isle.fpState().yaw}));
      assert.notEqual(before.yaw,after.yaw,'渲染期间要能转身');
      await js(v=>{const f=PP.isle.fpState();f.yaw=v;f._cam=f._camT=null;},before.yaw);
      await js(()=>PP.save.write());
      await page.waitForFunction(()=>PP.g3.worldStage()==='full',null,{polling:150,timeout:160000});
      await page.waitForTimeout(420);await shot(i+'-full');
      const final=await js(()=>({q:PP.isle.fpState().q,errors:PP.G.save.flags.errs,fade:PP.isle.fpState().fade,metrics}));
      assert(!final.fade&&!final.errors?.length);
      const data=final.metrics;report.cycles.push({boot,before,after,final});save();
      console.log('cycle',i,JSON.stringify({timing:data.timing,first:data.first,frames:data.frames,waits:data.links.filter(q=>q.length>8000),blocked:data.long.sort((a,b)=>b[1]-a[1]).slice(0,5)}));
    }
    assert.deepEqual(report.errors,[]);
    report.passed=true;
  }catch(e){
    report.failure=e.stack;
    console.error(e.message);
    console.error(await js(()=>metrics).then(m=>[m.stage,m.timing,m.links.filter(q=>q.length>5000)]).catch(()=>null));
    await shot('failed').catch(()=>{});
    throw e;
  }finally{save();await browser.close();}
}
run().catch(e=>{console.error(e.stack);process.exitCode=1;});
