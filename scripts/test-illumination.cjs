// 独立桌面存档。真实第一人称、透明水面和寒地，强制完成绘制才记帧时。
// node scripts/test-illumination.cjs [目录] [early|suite|reload|all] [每处帧数] [960x610] [castle,metro,...]
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const [out,kind='suite',count='24',size='960x610',sample='castle,metro,glass,brook,swim,under,snow,orchard,frost,sea,beach,storm,night,pixel']=process.argv.slice(2);
const native=process.env.DESKTOPIA_GPU==='1',frames=+count;
const batch=Math.max(1,Math.floor(+process.env.ILLUMINATION_BATCH||1));
const [width,height]=size.split('x').map(Number);
assert(['early','suite','reload','all'].includes(kind)&&frames>0&&width>=360&&height>=250);
if(out)fs.mkdirSync(out,{recursive:true});
const save=(f,s)=>{if(out)fs.writeFileSync(path.join(out,f),s);};
const record={kind,frames,batch,native,size,scenes:[],warnings:[]};
const dump=()=>save('lamp.json',JSON.stringify(record,null,2));
const log=(k,data)=>{record[k]=data;dump();console.log(k,JSON.stringify(data));};
const options={nativeGPU:native,viewport:{width,height},async setup(page){
  page.setDefaultTimeout(175000);
  page.on('console',m=>{if(m.type()==='warning'&&/GL_INVALID|world detail|first view|isle3d|incomplete|framebuffer|lost context/i.test(m.text()))record.warnings.push(m.text().slice(0,400));});
  await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>0;
    let seed=21588;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const D=Date,clock=+new D(2026,6,18,12,24);
    window.Date=class extends D{constructor(...a){super(...(a.length?a:[clock]));}static now(){return clock;}};
    const G=WebGL2RenderingContext.prototype,src=G.shaderSource,compile=G.compileShader,link=G.linkProgram,query=G.getProgramParameter;
    const info=new WeakMap(),names=new WeakMap(),jobs=new WeakMap(),attach=G.attachShader;
    const when=performance.now.bind(performance),round=x=>Math.round(x*100)/100;
    window.shaderJobs=[];
    G.shaderSource=function(h,source){
      info.set(h,{size:source.length,defines:source.split('\n').filter(s=>s.includes('#define ')).slice(0,3).map(s=>s.trim().slice(0,48))});
      return src.call(this,h,source);
    };
    G.compileShader=function(h){
      const piece=info.get(h);if(piece)piece.start=round(when());
      return compile.call(this,h);
    };
    G.attachShader=function(p,h){
      const piece=info.get(h);if(piece)names.set(p,piece);
      return attach.call(this,p,h);
    };
    G.linkProgram=function(p){
      const job={...names.get(p),link:round(when())};
      window.shaderJobs.push(job);jobs.set(p,job);
      return link.call(this,p);
    };
    G.getProgramParameter=function(p,k){
      const t=when(),r=query.call(this,p,k),o=jobs.get(p);
      if(o&&k===this.LINK_STATUS&&o.end===undefined){
        o.end=round(when());o.blockMs=round(o.end-t);o.linkMs=round(o.end-o.link);o.ok=r;
      }
      return r;
    };
  });
}};
async function run(page){
 const ev=(f,x)=>page.evaluate(f,x);
 const snap=({image,...meta})=>{save(meta.id+'.png',Buffer.from(image.split(',')[1],'base64'));return meta;};
 try{
  const boot=await ev(async()=>{
    const P=PP,g=P.g3,I=P.isle,D=I.fpDebug,S=P.G.save.settings;
    if(!g.init())throw Error('WebGL 2 不可用');
    const gl=g.canvas().getContext('webgl2'),dbg=gl.getExtension('WEBGL_debug_renderer_info');
    const renderer=gl.getParameter(dbg?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
    Object.assign(S,{fpAdaptive:false,fpHands:true,fpKeysHide:true,fpFull:true,fpQ:'fine',fpMouse:false,fpDist:0,isleBg:true,islePix:false,weather:'clear',quiet:true,seasonFix:'summer'});
    let season='summer',weather='clear',hour=12.4;
    const get=P.env.get;
    const base=get(), climates={};
    for(const [id] of P.WEATHER){
      S.weather=id;S.seasonFix='winter';get();S.seasonFix='summer';
      const e=get();climates[id]={fx:e.fx,weather:e.weather};
    }
    S.weather=weather;
    const climate=(hr,kind,ss)=>{
      hour=hr;weather=kind;season=ss;
      const phase=hour<5.4||hour>18.7?'night':hour<6.8?'dawn':hour>17.1?'dusk':'day';
      const date=new Date(2026,season==='winter'?0:6,18,0,Math.round(hour*60));
      const light=Math.max(0,Math.min(1,(hour-5.2)/1.6,(18.9-hour)/1.8));
      const time={...base.time,phase,hour,light,rise:6,set:18};
      if(!climates[weather])throw Error('无此天气 '+weather);
      const e={...base,...climates[weather],season,date,time,holiday:null};
      S.weather=weather;S.seasonFix=season;P.season=()=>season;P.env.get=()=>e;
    };
    climate(hour,weather,season);
    const start=performance.now();
    P.noWarm=true;
    P.setView('isle');I.sync();I.fpStart();D.rebuild();
    const f=I.fpState(),c=document.querySelector('#stage');
    c.width=P.G.W;c.height=P.G.H;
    const ctx=c.getContext('2d'),pixel=new Uint8Array(4);
    const now=performance.now.bind(performance),entry=now()-start;
    const sync=()=>{gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);const code=gl.getError();if(code||gl.isContextLost())throw Error('WebGL 错误 '+code);};
    const draw=()=>{ctx.clearRect(0,0,c.width,c.height);I.renderBack(ctx);I.renderFront(ctx);if(f._herr||f._err)throw Error(f._herr||f._err);};
    f.keys.clear();f.auto=f.mapGoal=f.mx=f.my=null;for(let j=0;j<17;j++)D.tick(1/30);
    draw();sync();
    window.lamp={P,g,I,D,S,gl,f,draw,sync,now,climate};
    return {renderer,stage:g.worldStage(),ms:Math.round(now()-start),entry:Math.round(entry),jobs:window.shaderJobs};
  });
  log('boot',boot);
  if(native)assert(!/swiftshader|warp|llvmpipe|software|basic render/i.test(boot.renderer),boot.renderer);
  if(kind!=='early'){
    const detail=await ev(async()=>{
      const {g,now}=lamp,t=now();
      if(!await g.fullWorld())throw Error('材质没有完成');
      return {stage:g.worldStage(),ms:Math.round(now()-t),jobs:window.shaderJobs};
    });
    log('detail',detail);
    assert.equal(detail.stage,'full');
    if(kind!=='reload'){
      const ids=kind==='all'?await ev(()=>['castle',...PP.DEST.LIST]):sample.split(',');
      for(const id of ids){
        const shot=await ev(async({id,frames,batch})=>{
          const {P,g,I,D,S,gl,f,draw,sync,now,climate}=lamp;
          const alias={pier:'metro',wharf:'metro',jetty:'metro',harbor:'metro',sunset:'metro',twilight:'metro',dockstorm:'metro',river:'metro',swim:'sea',under:null,castle:null,glass:'metro',frost:'antarctic',storm:'metro',pixel:'snow',night:'metro',ice:'snow'};
          const dest=Object.hasOwn(alias,id)?alias[id]:id;
          if(dest&&!P.DEST.LIST.includes(dest))throw Error('无此地点 '+id);
          const ice=id==='ice'||id==='frost'||id==='snow';
          climate(id==='night'||id==='twilight'?22:id==='sunset'?17.9:id==='storm'||id==='dockstorm'?17.5:12.4,id==='storm'||id==='dockstorm'?'storm':'clear',ice?'winter':'summer');
          S.fpQ=id==='pixel'?'pixel':'fine';
          if(!await P.HORIZON.prepare(dest).ready)throw Error('远景加载失败 '+id);
          if(I.dest()!==dest)I.travel(dest);
          D.rebuild();
          f.keys.clear();f.auto=f.mapGoal=null;
          for(let j=0;j<8;j++)D.tick(1/30);
          const q=f.q;
          let yaw=f.yaw,pitch=-.116,sub=false;
          if(['pier','wharf','jetty','harbor','sunset','twilight','dockstorm','river'].includes(id)){
            const a=id==='pier'?[35.96,24.88,-2.998,-.243]:
                    id==='wharf'?[35.96,29,-1.25,-.165]:
                    id==='jetty'?[41.15,21.62,-.286,-.159]:
                    id==='river'?[30.613,14.02,2.142,-.372]:
                    [36.31,29,-2.598,-.172];
            [q.u,q.v,yaw,pitch]=a;q.z=P.COVE.walkZ(q.u,q.v);
          }else if(id==='glass'){
            const h=P.METRO3D.find('garden');
            [q.u,q.v]=h.stand;q.z=P.COVE.walkZ(q.u,q.v);yaw=Math.atan2(h.v-q.v,h.u-q.u);pitch=.463;
          }else if(id==='under'){
            Object.assign(q,{u:25,v:5,z:-12,lv:1});yaw=1.16;pitch=-.33;sub=true;
          }else if(id==='swim'){
            Object.assign(q,{u:9.6806,v:9.68946,z:-3.6411,lv:1});yaw=-1.64784;pitch=-.083;sub=true;
          }else if(id==='night'){pitch=.287;}
          else if(id==='ice'){pitch=-.725;}
          Object.assign(f,{yaw,pitch,under:sub,swim:sub,_cam:null,_camT:null,eyeH:null,camZ:null,fade:0,vz:0,air:false,auto:null,last:now()});
          for(let i=0;i<5;i++)draw();
          sync();
          const saveNow=performance.now;
          performance.now=()=>32000;
          let image;
          try{f._cam=f._camT=null;f.last=32000;draw();sync();image=g.canvas().toDataURL('image/png');}
          finally{performance.now=saveNow;}
          const times=[],cpu=[],start=now();let group=start;
          for(let i=0;i<frames;i++){
            const begin=now();
            f.yaw=yaw+.23*Math.sin(i*.183);f._cam=null;f._camT=null;f.last=now();
            draw();cpu.push(now()-begin);
            if((i+1)%batch===0||i===frames-1){
               sync();times.push((now()-(batch===1?begin:group))/((i%batch)+1));group=now();
            }
            if(window.scheduler?.yield)await scheduler.yield();
            else await new Promise(r=>setTimeout(r,0));
          }
          const avg=(now()-start)/frames;
          const r=x=>Math.round(x*100)/100,stats=t=>{
            const z=t.slice().sort((a,b)=>a-b);
            return {mean:r(z.reduce((a,b)=>a+b,0)/z.length),p50:r(z[z.length>>1]),p95:r(z[Math.floor(.95*z.length)])};
          };
          sync();
          return {id,dest,avg:r(avg),cpu:stats(cpu),gpuInclusive:stats(times),batch,buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],details:g.worldStage(),yaw,pitch,q,ms:times.map(r),image};
        },{id,frames,batch});
        const meta=snap(shot);
        record.scenes.push(meta);dump();
        console.log('PLAYTEST',id,meta.avg,meta.cpu.p50,meta.gpuInclusive.p95);
        assert.equal(meta.details,'full');
      }
    }
  }
  log('jobs',await ev(()=>window.shaderJobs));
  if(kind==='early'||kind==='reload'){
    let t=Date.now();
    const stage=await ev(()=>{PP.setView('band');PP.save.write();return PP.g3.worldStage();});
    log('leave',{stage,ms:Date.now()-t});
    t=Date.now();
    await page.reload({timeout:160000});await page.waitForFunction(()=>window.PP?.started,null,{polling:60});
    log('reloadMs',Date.now()-t);
  }
  assert.deepEqual(record.warnings,[]);
  return {driver:record.boot.renderer,first:record.boot.ms,detail:record.detail?.ms,shots:record.scenes.length,early:kind==='early',reload:record.reloadMs};
 }finally{dump();}
}
runPlaytest(run,options).catch(e=>{console.error(e);process.exitCode=1;});
