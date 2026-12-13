// node scripts/test-diorama-shader.cjs --cpu
// DESKTOPIA_GPU=1 node scripts/test-diorama-shader.cjs ../Desktopia-evidence/B8desk-shader [--compare] [--all]
// 在一个真正的 WebGL2 上下文中给两条路径送完全相同的顶点。对照版只去掉 diorama 标记。
'use strict';
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const args=process.argv.slice(2), compare=args.includes('--compare'), all=args.includes('--all');
const out=path.resolve(args.find(x=>!x.startsWith('--'))||'../Desktopia-evidence/B8desk-shader');
const target=pathToFileURL(path.resolve(__dirname,'../renderer/index.html')).href;
const supported=new Set([0,1,2,3,4,5,6,7,8,9,11,12,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,30]);
const seasons=['summer','winter','spring','autumn'];
function geometry(){
  const {PP,G,env,getWorld}=require('./test-desktop-geometry.cjs').models();
  require('../renderer/js/dioramaShader.js');
  const ids=new Set(), homes=new Set();
  let scenes=0,triangles=0;
  function check(){
    const {m}=getWorld().mesh;
    for(const packed of m){
      const id=Math.round(packed)&31;
      if(!supported.has(id))throw Error(getWorld().scene+' 未验证的桌面材质 '+id);
      ids.add(id);
    }
    triangles+=m.length/3;
  }
  for(const season of seasons)for(const [id] of PP.WORLD){
    env.season=id==='snow'?'winter':season;G.save.settings.scene=id;
    const {L}=PP.scene.layout();
    L.homes.forEach(h=>homes.add(h.species));check();scenes++;
  }
  for(const sp of homes){
    PP.scene.enter(sp);PP.scene.layout();check();PP.scene.leave();
  }
  assert.equal(scenes,60);assert.equal(homes.size,45);
  assert(PP.DIORAMA_SHADER.startsWith('#version 300 es'));
  assert(!/uVox|uCells|uTrack|uPond/.test(PP.DIORAMA_SHADER));
  return {scenes,homes:homes.size,triangles,materials:[...ids].sort((a,b)=>a-b)};
}

async function run(){
  assert.equal(process.env.DESKTOPIA_GPU,'1','本轮只测硬件，CPU 检查请用 --cpu');
  const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH||undefined,
    ignoreDefaultArgs:['--enable-unsafe-swiftshader'],args:['--disable-background-networking','--disable-software-rasterizer']});
  const report={compare,all,passed:false,errors:[],entries:[]};
  const persist=()=>fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
  try{
    const page=await browser.newPage({viewport:{width:1200,height:800}});
    page.on('pageerror',e=>report.errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error'||/diorama shader/.test(m.text()))report.errors.push(m.text().slice(0,275))});
    await page.addInitScript(()=>{
      let s=87735;
      Math.random=()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296);
      window.__linkStats=[];
      const p=WebGL2RenderingContext.prototype;
      const param=p.getProgramParameter,src=p.shaderSource;
      const shaders=new WeakMap();
      p.shaderSource=function(shader,source){shaders.set(shader,source);return src.call(this,shader,source);};
      p.getProgramParameter=function(program,key){
        const t=performance.now(),ok=param.call(this,program,key),ms=performance.now()-t;
        if(key===this.LINK_STATUS){
          const text=(this.getAttachedShaders(program)||[]).map(s=>shaders.get(s));
          window.__linkStats.push({ok,ms:+ms.toFixed(2),lengths:text.map(t=>t?.length),
            desktop:!!window.PP?.DIORAMA_SHADER&&text.includes(PP.DIORAMA_SHADER)});
        }
        return ok;
      };
    });
    const started=Date.now();
    await page.goto(target,{waitUntil:'domcontentloaded',timeout:100000});
    await page.waitForFunction(()=>window.PP?.started,null,{polling:30,timeout:50000});
    report.startMs=Date.now()-started;
    report.start=await page.evaluate(()=>{
      if(window.petAPI||!PP.g3.ok())throw Error('必须使用隔离的硬件浏览器');
      const gl=PP.g3.canvas().getContext('webgl2'),dbg=gl.getExtension('WEBGL_debug_renderer_info');
      return {driver:dbg&&gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL),links:window.__linkStats,
        dom:Math.round(performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd),
        error:gl.getError()};
    });
    console.log('启动',JSON.stringify({...report.start,totalMs:report.startMs}));
    assert(!/swiftshader|llvmpipe|warp/i.test(report.start.driver));
    assert.equal(report.start.error,0);
    assert(report.start.links.some(k=>k.desktop&&k.ok),'桌面没有走专用程序');
    if(compare)assert.ok(await page.evaluate(()=>PP.g3.fullWorld()),'对照图需要完整大场景材质');
    await page.evaluate(comparing=>{
      const {scene:S,g3,g3:{draw},G}=PP;
      const gl=g3.canvas().getContext('webgl2');
      const settings=G.save.settings;
      PP.noWarm=true;
      Object.assign(settings,{sceneZ:1.35,sceneInfo:false,bgH:2,size:2,sceneHidden:false,quiet:false,
        sound:false,ambient:false,autoQuiet:false,weather:'sun'});
      let active=null;
      const env=PP.env.at;
      PP.env.at=function(id){
        const e=env(id);
        return active?{...e,season:active.season,holiday:null}:e;
      };
      const grab=c=>{
        const a=new Uint8Array(c.width*c.height*4);
        gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,a);
        return a;
      };
      const stats=(a,b)=>{
        let covered=0,changed=0,max=0,total=0;
        for(let i=0;i<a.length;i+=4){
          covered+=+(a[i+3]>0);
          if(!b)continue;
          let delta=0;
          for(let j=i;j<i+4;j++){
            const d=Math.abs(a[j]-b[j]);total+=d;delta=Math.max(d,delta);
          }
          max=Math.max(max,delta);if(delta>0)changed++;
        }
        return {covered,changed,max,total,pixels:a.length/4};
      };
      g3.draw=function(meshes,o){
        if(!active||!o.diorama)return draw.call(this,meshes,o);
        const kind=o.mode===2?'depth':o.lit?'night':'day';
        const shot=active.sample&&(kind!=='depth'||active.id==='forest');
        const c=comparing&&draw.call(this,meshes,{...o,diorama:false});
        const b=c&&grab(c);
        if(shot&&c)active.images[kind+'-before']=c.toDataURL();
        const image=draw.call(this,meshes,o);
        const a=grab(image);
        if(shot)active.images[kind]=image.toDataURL();
        const item={kind,...stats(a,b),error:gl.getError()};
        active.draws.push(item);
        return image;
      };
      window.__desktopPair=request=>{
        if(S.inside()&&!request.home)S.leave();
        active={...request,images:{},draws:[]};
        try{
          if(request.home)S.enter(request.id);
          else settings.scene=request.id;
          const {L}=S.layout();
          if(!L.v)throw Error('没有小景 '+request.id);
          return {...active,homes:L.homes.map(h=>h.species),inside:S.inside()};
        }finally{active=null;}
      };
    },compare);
    const homes=new Set();
    async function capture(info){
      const {images,...result}=await page.evaluate(r=>window.__desktopPair(r),info);
      for(const [k,v] of Object.entries(images))fs.writeFileSync(path.join(out,info.id+'-'+info.season+'-'+k+'.png'),Buffer.from(v.split(',')[1],'base64'));
      report.entries.push(result);
      result.homes.forEach(sp=>homes.add(sp));
      if(info.home)assert.equal(info.id,result.inside);
      assert(result.draws.some(d=>d.kind==='day')&&result.draws.some(d=>d.kind==='depth'),JSON.stringify(result));
      for(const row of result.draws){
        assert.equal(row.error,0);assert(row.covered>200);
        if(compare&&row.kind==='depth')assert.equal(row.changed,0,JSON.stringify(result));
      }
    }
    const ids=await page.evaluate(()=>PP.WORLD.map(([id])=>id));
    for(const season of all?seasons:['summer']){
      for(const id of ids){
        await capture({id,season,home:false,sample:season==='summer'&&['forest','sea','academy','snow'].includes(id)});
      }
      console.log(season,report.entries.length);persist();
    }
    if(all)for(const sp of homes)await capture({id:sp,season:'summer',home:true,sample:sp==='cat'});
    const passes=report.entries.flatMap(e=>e.draws);
    report.summary=Object.fromEntries(['day','night','depth'].map(k=>{
      const list=passes.filter(r=>r.kind===k);
      const sum=key=>list.reduce((s,r)=>s+r[key],0);
      return [k,{count:list.length,pixels:sum('pixels'),covered:sum('covered'),changed:sum('changed'),
        max:Math.max(0,...list.map(d=>d.max)),total:sum('total')}];
    }));
    report.links=await page.evaluate(()=>window.__linkStats);
    assert.equal(report.links.filter(k=>k.desktop).length,1);
    assert.equal(report.entries.length,all?105:15);
    assert.deepEqual(report.errors,[]);
    if(compare){
      assert(report.summary.night.count>0);
      for(const row of Object.values(report.summary)){
        assert(row.changed/row.covered<.0001&&row.max<=1,JSON.stringify(row));
      }
    }
    console.log('逐像素',JSON.stringify(report.summary));
    report.passed=true;
  }finally{persist();await browser.close();}
}
if(args.includes('--cpu'))console.log(JSON.stringify(geometry()));
else run().catch(e=>{console.error(e.stack);process.exitCode=1;});
