// node scripts/test-dio-stamps.cjs OUT [--cpu] [--trial=临时副本目录]
// 四季全部小景和住宅先看实际叶片编码，显卡在同一地点用完全相同的实体和光照绘制两次。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const out=process.argv[2],trial=process.argv.find(x=>x.startsWith('--trial='))?.slice(8);
fs.mkdirSync(out,{recursive:true});
function save(name,data){fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify(data,null,2));}
function inspect(){
  const {PP,G,env,getWorld}=require('./test-desktop-geometry.cjs').models(),homes=new Set(),rows=[];
  function sample(scene,season,inside=false){
    const m=getWorld().mesh;
    assert(m.w.length===m.p.length/3&&m.w.every(Number.isFinite),scene+' 网格数据不全');
    let cards=0;
    for(const w of m.w)if(w>=524288)cards++;
    rows.push({scene,season,inside,cards,triangles:m.w.length/3});
  }
  for(const season of ['summer','autumn','winter','spring'])for(const [id] of PP.WORLD){
    env.season=id==='snow'?'winter':season;
    G.save.settings.scene=id;
    for(const h of PP.scene.layout().L.homes)homes.add(h.species);
    sample(id,season);
  }
  for(const species of homes){
    PP.scene.enter(species);PP.scene.layout();
    sample(species,env.season,true);PP.scene.leave();
  }
  save('coverage',rows);
  assert.equal(homes.size,45);assert.equal(rows.length,60+45);
  assert(rows.some(x=>!x.cards)&&rows.every(x=>x.triangles>0));
  return {count:rows.length,triangles:rows.reduce((s,r)=>s+r.triangles,0),withInk:rows.filter(x=>x.cards).length};
}
async function live(){
  const {runPlaytest}=require('./playtest-browser.cjs');
  const source=name=>path.resolve(__dirname,'../renderer/js/'+name+'.js');
  const override=name=>trial&&fs.existsSync(path.join(trial,name+'.js'))?path.join(trial,name+'.js'):source(name);
  const replacements=[];
  const options={
    nativeGPU:true,viewport:{width:944,height:590},
    initialSettings:{mode:'mini',isle:false,sceneHidden:true,quiet:true,weather:'sun'},
    setup:async page=>{
      if(trial)for(const name of ['crownInk','dio','isle3d']){
        const file=override(name);if(file===source(name))continue;
        await page.route('**/js/'+name+'.js*',r=>{replacements.push(name);return r.fulfill({path:file,contentType:'application/javascript'});});
      }
    }
  };
  return runPlaytest(async page=>{
    // 同一 GL 上保有两组独立的纹理引用，避免对照图先画导致第二张偷用了第一张的缓存。
    const url=await page.evaluate(()=>{
      window.firstBrush=PP.CROWN_INK;
      return [...document.scripts].find(x=>x.src.split('?')[0].endsWith('/crownInk.js'))?.src;
    });
    assert(url,'未载入树冠模块');
    await page.addScriptTag({url});
    const result=await page.evaluate(()=>{
      const P=PP,S=P.scene,eng=P.g3,second=P.CROWN_INK;
      if(!eng.ok())throw Error('小景需要 WebGL2');
      const gl=eng.canvas().getContext('webgl2');
      if(second===window.firstBrush)throw Error('对照共用了缓存');
      P.CROWN_INK=window.firstBrush;
      const gpu=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
      if(/swiftshader|llvmpipe|warp/i.test(gpu)||!gpu)throw Error('没有硬件显卡');
      const tex=gl.texStorage3D,raw=eng.draw,upload=eng.upload,stats=[],textures=[],images={},checks=[];
      let caseName='outside',side='normal',active=false;
      gl.texStorage3D=function(...args){
        if(args[0]===this.TEXTURE_2D_ARRAY)textures.push({caseName,side,width:args[3],height:args[4],n:args[5]});
        return tex.apply(this,args);
      };
      // 在实际网格移交时量扫描次数。最后单独添加一个带真实贴图坐标的三角面，
      // 验证下一张小景会改走完整路径，不把前一张实面判断沿用到底。
      eng.upload=function(m,...args){
        if(active&&m?.w&&new Error().stack?.includes('dio.js')){
          if(caseName==='probe'){
            const normal=[0,-1,0],tone=[.2,.61,.29];
            m.triN([12,11,20],[14,11,20],[13,11,24],normal,normal,normal,tone,tone,tone,eng.MAT.leaf);
            m.crownUV(3,[-1,0,0],[1,0,0],[0,1,.45]);
          }
          const some=m.w.some,entry={caseName,calls:0,ms:0,n:m.w.length};
          checks.push(entry);
          Object.defineProperty(m.w,'some',{configurable:true,value:function(fn,...rest){
            if(!String(fn).includes('524288'))return some.call(this,fn,...rest);
            const t=performance.now(),r=some.call(this,fn,...rest);
            entry.calls++;entry.ms+=performance.now()-t;return r;
          }});
        }
        return upload.call(this,m,...args);
      };
      function sample(c){
        const rgba=new Uint8Array(c.width*c.height*4);
        gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
        return rgba;
      }
      eng.draw=function(meshes,o){
        if(!active||!o.diorama)return raw(meshes,o);
        const kind=o.mode===2?'depth':o.lit?'night':'day';
        if(caseName==='probe'){
          if(o.solid!==false)throw Error('新增叶片后仍沿用实面缓存');
          return raw(meshes,o);
        }
        const start=performance.now(),actual=raw(meshes,o),ms=performance.now()-start;
        const a=sample(actual),pair=caseName==='forest'&&kind==='day';
        if(pair)images.after=actual.toDataURL();
        let b,before;
        try{
          side='control';P.CROWN_INK=second;
          // 只更换投影缓存键，强制比较画面重绘阴影，不重新建模。
          const stamp=meshes.map(s=>({...s,serial:s.serial+.5})),t=performance.now();
          const old=raw(stamp,{...o,solid:false});
          before=performance.now()-t;b=sample(old);
          if(pair)images.before=old.toDataURL();
        }finally{side='normal';P.CROWN_INK=window.firstBrush;}
        let changed=0,opaque=0,max=0;
        for(let i=0;i<a.length;i+=4){
          let d=0;
          for(let j=i;j<i+4;j++)d=Math.max(d,Math.abs(a[j]-b[j]));
          if(d)changed++;if(a[i+3])opaque++;max=Math.max(d,max);
        }
        stats.push({caseName,kind,solid:o.solid,changed,max,opaque,n:a.length/4,ms,before,error:gl.getError()});
        return actual;
      };
      try{
        Object.assign(P.G.save.settings,{mode:'band',sceneHidden:false,bgH:2,sceneInfo:false,sceneZ:1.35,size:2});
        active=true;
        for(const id of ['forest','sea','academy','snow','farm']){
          if(!P.WORLD.some(w=>w[0]===id))throw Error('小景缺失 '+id);
          caseName=id;P.G.save.settings.scene=id;S.layout();
          for(let k=0;k<72;k++)S.layout();
        }
        caseName='cat';S.enter('cat');S.layout();
        for(let k=0;k<72;k++)S.layout();
        active=false;S.leave();caseName='probe';side='probe';active=true;
        P.G.save.settings.scene='jungle';S.layout();
        if(gl.getError())throw Error('回到贴片路径后 GL 状态异常');
      }finally{active=false;eng.draw=raw;eng.upload=upload;gl.texStorage3D=tex;}
      return {gpu,images,stats,textures,checks};
    });
    if(trial)assert(replacements.length>0,'没有加载试验文件');
    for(const [name,url] of Object.entries(result.images))fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(url.split(',')[1],'base64'));
    delete result.images;save('frames',{...result,replacements});
    const rows=result.stats;
    assert.equal(rows.length,18);
    assert(rows.every(r=>r.solid&&r.opaque>200&&!r.changed&&!r.error),'阴影、昼夜色彩或场景深度不一致');
    assert.deepEqual(result.textures.filter(t=>t.side==='normal').map(t=>[t.width,t.height,t.n]),[[1,1,1]]);
    assert(result.textures.some(t=>t.side==='control'&&t.width===256&&t.n>=24));
    assert(result.textures.some(t=>t.side==='probe'&&t.width===256&&t.n>=24),'加入贴片的网格未使用完整图集');
    assert.equal(result.checks.length,7);
    assert(result.checks.every(c=>c.calls===1),'同一网格扫描次数异常');
    return {passes:rows.length,pixels:rows.reduce((s,r)=>s+r.n,0),checks:result.checks,textures:result.textures};
  },options);
}
if(process.argv.includes('--cpu'))console.log(inspect());
else live().catch(e=>{console.error(e);process.exitCode=1;});
