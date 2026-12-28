// node scripts/test-world-link.cjs out [--busy]
// 独立空白新档测真实 GPU 首批与全材质的链接。只记录驱动返回，不渲染、没有存档上传。
// 通过 DESKTOPIA_TIDE_BASE 指向某次备份的 renderer/js 对照源码，默认使用当前仓库。
'use strict';
const fs=require('node:fs'),path=require('node:path'),{runPlaytest}=require('./playtest-browser.cjs');
const out=process.argv[2];
const prior=process.env.DESKTOPIA_TIDE_BASE;
fs.mkdirSync(out,{recursive:true});
async function run(page){
  const z=await page.evaluate(async busy=>{
    const P=window.PP,G=P.g3,now=()=>performance.now(),start=now();
    if(G.canvas())throw Error('已经启动');
    const type=WebGL2RenderingContext.prototype;
    const map=new WeakMap(),labels=new WeakMap(),pending=new Set(),jobs=[];
    const source=type.shaderSource,attach=type.attachShader,link=type.linkProgram,status=type.getProgramParameter,remove=type.deleteProgram;
    type.shaderSource=function(shader,s){
      const name=s.includes('#define FIRST_VIEW')?s.includes('#define TRANSPARENT_PASS')?'water':'first':
        s.includes('#define OPAQUE_PASS')?'world':s.includes('uOceanZ')?'ocean':s.includes('uPane[31]')?'isles':
          s.match(/uniform (?:highp )?\w+\s+(\w+)/)?.[1]||'shader';
      labels.set(shader,{name,len:s.length,start:now()-start});
      return source.apply(this,arguments);
    };
    type.attachShader=function(program,h){
      const data=labels.get(h);
      if(!map.has(program)){const entry={no:jobs.length,shaders:[]};map.set(program,entry);jobs.push(entry);}
      const item=map.get(program);
      item.shaders.push(data);
      if(item.shaders.length===2)item.name=data.name;
      return attach.apply(this,arguments);
    };
    type.linkProgram=function(program){
      const row=map.get(program);
      row.sent=now()-start;
      const v=link.apply(this,arguments);
      pending.add(program);row.link=now()-start;
      return v;
    };
    type.getProgramParameter=function(program,k){
      const m=map.get(program),a=now()-start;
      const v=status.apply(this,arguments);
      if(m&&k===this.LINK_STATUS){
        m.used=a;m.blocked=now()-start-a;
        m.ready??=now()-start;pending.delete(program);
      }
      return v;
    };
    type.deleteProgram=function(program){pending.delete(program);return remove.apply(this,arguments)};
    G.primeWorld();
    const gl=G.canvas().getContext('webgl2');
    const renderer=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
    const ext=gl.getExtension('KHR_parallel_shader_compile');
    const update=()=>{
      for(const program of pending)if(status.call(gl,program,ext.COMPLETION_STATUS_KHR)){
        map.get(program).ready=now()-start;
        pending.delete(program);
      }
    };
    const tick=ext&&setInterval(update,22);
    if(busy)P.JOURNEY.enter(true);
    const full=await G.fullWorld();
    if(tick){clearInterval(tick);update();}
    const frames=now()-start;
    return {renderer,parallel:!!ext,jobs,full,frames,err:gl.getError()};
  },process.argv.includes('--busy'));
  fs.writeFileSync(path.join(out,'link.json'),JSON.stringify(z,null,2));
  console.log(z.jobs.map(j=>[j.name,Math.round(j.sent),Math.round(j.ready||0),Math.round(j.blocked||0)].join('/')).join(' '));
  if(!z.full||z.err)throw Error('链接或绘制失败 '+z.err);
  return {time:z.frames,renderer:z.renderer,full:z.full};
}
runPlaytest(run,{initialSettings:{mode:'mini'},setup:async page=>{
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0});
  if(prior)for(const name of ['isle3d','skylands','tidewater']){
    const file=path.resolve(prior,name+'.js');
    if(fs.existsSync(file))await page.route('**/renderer/js/'+name+'.js',r=>r.fulfill({path:file,contentType:'text/javascript'}));
  }
}}).catch(e=>{console.error(e);process.exitCode=1});
