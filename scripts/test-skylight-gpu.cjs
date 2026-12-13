// 独立浏览器上下文。临时档、真 WebGL、完整游戏取景。只做本地模拟天气与时钟。
// node scripts/test-skylight-gpu.cjs [目录] [all 或 castle,sea,...] [tour,walk,third,lab,iso,season,compare,bench] [960x600] [旧 horizons.js]
// tour 为出生镜头实景，walk 用角色物理步进后回看，third 追加第三人称多时段，iso 为等距小窗。
// lab 为同一着色器不画近景的天球特写，compare 只替换旧远景着色器，保留当前的场景、日照和天气。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [out,which='all',modes='tour,walk',size='960x600',oldFile]=process.argv.slice(2);
if(process.env.DESKTOPIA_GPU!=='1')throw Error('需要原生显卡，在本机设置 DESKTOPIA_GPU=1');
const [width,height]=size.split('x').map(Number);
assert(out&&width>=380&&height>=280);
fs.mkdirSync(out,{recursive:true});
const flags=modes.split(',');
assert(flags.every(key=>['tour','walk','third','lab','iso','season','compare','bench'].includes(key)));
const baseline=flags.includes('compare')||flags.includes('bench');
if(baseline)assert(oldFile&&fs.statSync(oldFile).isFile(),'对照需指定旧 horizons.js');
const setup=async page=>{
  page.setDefaultTimeout(120000);
  await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>0;
    let seed=8197;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  });
  if(baseline){
    const old=fs.readFileSync(oldFile,'utf8');
    await page.addInitScript({content:'(function(window){\n'+old+'\n globalThis.oldHorizon=window.PP.HORIZON;})({});'});
  }
};
async function main(page){
  const spec=await page.evaluate(({which,flags})=>{
    const P=window.PP,I=P.isle,G=P.g3,H=P.HORIZON,S=P.G.save.settings;
    if(!G.init()||!H?.lighting)throw Error('天球或 WebGL 2 初始化失败');
    const gl=G.canvas().getContext('webgl2');
    const debug=gl.getExtension('WEBGL_debug_renderer_info');
    const renderer=gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
    if(/swiftshader|warp|llvmpipe|software|basic render/i.test(renderer))throw Error(renderer);
    const ids=which==='all'?['castle',...P.DEST.LIST]:which.split(',');
    if(ids.some(id=>id!=='castle'&&!P.DEST.LIST.includes(id)))throw Error('未知地点 '+which);
    const getEnv=P.env.get,climate={};
    for(const [kind] of P.WEATHER){
      // 使用当前项目的手动天气设置和音画共用参数，切换固定季节以清理一秒缓存。
      S.weather=kind;S.seasonFix='spring';getEnv();S.seasonFix='summer';
      const e=getEnv();
      if(e.weather.kind!==kind)throw Error('天气样本错误 '+kind);
      climate[kind]={fx:e.fx,weather:e.weather};
    }
    let state;
    function setTime(hour=13,weather='clear',season='summer',day=24){
      if(!climate[weather])throw Error(weather);
      const phase=hour<5.4||hour>18.7?'night':hour<6.8?'dawn':hour>17.1?'dusk':'day';
      const date=new Date(2026,11,day,0,Math.round(hour*60));
      const light=Math.max(0,Math.min(1,(hour-5.2)/1.6,(18.9-hour)/1.8));
      const time={...getEnv().time,phase,hour,light,rise:6,set:18};
      state={...getEnv(),...climate[weather],season,date,time,holiday:null};
      S.weather=weather;S.seasonFix=season;
    }
    setTime();
    P.env.get=()=>state;P.season=()=>state.season;
    Object.assign(S,{fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,fpDist:0,isleBg:true,
      fpQ:'fine',islePix:false,fpAdaptive:false,fpMap:false});
    P.setView('isle');I.sync();I.fpStart();
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
    canvas.width=P.G.W;canvas.height=P.G.H;
    const photo=document.createElement('canvas'),lens=photo.getContext('2d',{willReadFrequently:true});
    const draw=G.draw;
    let live=null,shot=null;
    G.draw=function(s,o){
      if(o.fp&&o.horizon&&!o.pickAt&&!o.occ&&!o.mode&&!o.scissor&&!o.cutPass)live={scenes:s,opts:o};
      return draw.apply(this,arguments);
    };
    function checkGL(){
      const code=gl.getError();
      if(code||gl.isContextLost())throw Error('WebGL 错误 '+code);
      if(I.fpState()?._herr)throw Error('角色绘制异常 '+I.fpState()._herr);
    }
    function render(){
      ctx.clearRect(0,0,canvas.width,canvas.height);
      live=null;
      I.renderBack(ctx);I.renderFront(ctx);checkGL();
      if(!I.fpState())return;
      shot=live;
      if(!shot?.opts.horizon?.info?.loaded||!shot.opts.horizon.solar)throw Error('缺少当前场景天球参数');
      if(Math.abs(shot.opts.horizon.solar.hour-state.time.hour)>.00001)throw Error('时段未同步');
      if(shot.opts.horizon.solar.day!==shot.opts.day&&!shot.opts.cave)throw Error('水面和天空时间不同步');
    }
    const read=(image,w=image.width,h=image.height,x=0,y=0)=>{
      if(w!==photo.width)photo.width=w;
      if(h!==photo.height)photo.height=h;
      lens.clearRect(0,0,w,h);
      lens.drawImage(image,-x,-y);
    };
    const round=x=>Math.round(x*10000)/10000;
    const metrics=pixels=>{
      let sum=0,min=255,max=0,empty=0;
      for(let i=0;i<pixels.length;i+=4){
        const y=.25*pixels[i]+.62*pixels[i+1]+.13*pixels[i+2];
        min=Math.min(min,y);max=Math.max(max,y);sum+=y;
        if(pixels[i+3]<250)empty++;
      }
      return {width:photo.width,height:photo.height,mean:round(sum*4/pixels.length),min:round(min),max:round(max),empty};
    };
    const diff=(a,b)=>{
      let sum=0,n=0,peak=0;
      if(a.length!==b.length)throw Error('画面尺寸改变');
      for(let i=0;i<a.length;i+=4){
        const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));
        if(d>5)n++;
        sum+=d;peak=Math.max(peak,d);
      }
      return {mean:round(sum*4/a.length),ratio:round(n*4/a.length),peak};
    };
    const pixels=()=>lens.getImageData(0,0,photo.width,photo.height).data;
    const jpg=()=>photo.toDataURL('image/jpeg',.961).split(',')[1];
    const snap=()=>{
      const r=I.rect();
      read(canvas,r.vw,r.vh,r.vx0,r.vy0);
      return {jpg:jpg(),...metrics(pixels())};
    };
    const sleep=ms=>new Promise(r=>setTimeout(r,ms));
    const D=I.fpDebug,hit=()=>I.fpState();
    const pose=()=>{const f=hit();return {u:f.q.u,v:f.q.v,z:f.q.z,yaw:f.yaw,pitch:f.pitch};};
    const orient=(yaw,pitch)=>{
      Object.assign(hit(),{aimT:-Infinity,camZ:null,eyeH:null,_cam:null,_camT:null,last:performance.now(),fade:0,yaw,pitch});
    };
    const settle=()=>{
      // 跟随相机通过每一帧实际的取景函数靠近目标距离。仅推进步行的 tick 不会把相机往后拉。
      const f=hit();
      for(let k=0;k<32;k++){f._cam=null;D.cam();}
      return D.cam();
    };
    const switchView=(old,scenes,opts)=>{
      const current=H.draw;
      try{
        if(old)H.draw=window.oldHorizon.draw;
        read(draw.call(G,scenes,opts));checkGL();
      }finally{H.draw=current;}
    };
    let initial;
    async function enter(name){
      setTime();S.fpDist=0;
      const id=name==='castle'?null:name;
      if(!await H.prepare(id).ready)throw Error('远景未就绪 '+name);
      if(!hit())I.fpStart();
      I.travel(id);D.rebuild();
      const f=hit();f.keys.clear();f.auto=null;f.mx=f.my=null;
      for(let i=0;i<14;i++)D.tick(1/30);
      if((I.dest()||null)!==id)throw Error('抵达地点错误 '+name);
      await sleep(70);initial=pose();
      orient(initial.yaw,initial.pitch);settle();render();
      await sleep(16);return initial;
    }
    function overview(kind,third){
      const f=hit(),q=pose();
      if(kind==='walk'){
        setTime(15.5,'partly');S.fpDist=7;
        orient(initial.yaw,initial.pitch);
        f.keys.add('f');
        for(let k=0;k<15;k++)D.tick(1/30);
        f.keys.clear();
        for(let k=0;k<16;k++)D.tick(1/30);
        orient(initial.yaw+.15,Math.min(.15,initial.pitch));settle();render();
        const end=pose(),moved=Math.hypot(end.u-q.u,end.v-q.v);
        if(!Number.isFinite(moved)||D.blocked(end.u,end.v,end.z))throw Error('步行后碰撞或坐标异常 '+JSON.stringify(end));
        return {...snap(),moved:round(moved),end,dist:shot.opts.fp.third};
      }
      if(third){
        S.fpDist=10;
        let best=null;
        for(const delta of [0,.38,-.38,.87,-.87,1.6,-1.6,Math.PI]){
          orient(initial.yaw+delta,-.073);
          const cam=settle();
          if(!best||cam.third>best.third)best=cam;
          if(cam.third>4)break;
        }
        if(best.third<.6)throw Error('当前位置无法使用第三人称');
        orient(best.yaw,best.pitch);
      }else orient(initial.yaw,kind==='spawn'?initial.pitch:.14);
      render();
      const o=shot.opts;
      if(third&&o.fp.third<.6||!third&&o.fp.third>=.6)throw Error('第一或第三人称切换未生效');
      return {...snap(),day:o.day,rain:o.rain,snow:o.flakes,angle:o.fp.yaw,pitch:o.fp.pitch,dist:o.fp.third,solar:o.horizon.solar};
    }
    function compare(){
      const {scenes,opts}=shot;
      switchView(false,scenes,opts);
      const current=jpg(),p=pixels();
      switchView(true,scenes,opts);
      return {jpg:current,legacy:jpg(),delta:diff(p,pixels())};
    }
    function study(kind,compareOld){
      // 用真实前景绘制一次，复用场景时钟、地形与天气在主渲染器设置的参数。
      orient(initial.yaw,.1);render();
      const o=shot.opts,s=o.horizon.solar;
      const body=kind==='lunar'||kind==='crescent'?s.moon:s.sun;
      let yaw=Math.atan2(body[1],body[0]),pitch=Math.asin(body[2]);
      if(kind==='seam'){yaw=(.75-H.profile(o.horizon.id).m)*Math.PI*2;pitch=.36;}
      if(kind==='zenith'){yaw=-1.57;pitch=Math.PI/2;}
      if(kind==='wind'){yaw=-1.27;pitch=.57;}
      if(['mist','storms','shower','frost','coast','dusk','sunrise','rainbow','clouds','winter','autumn','spring','summer'].includes(kind)){
        if(kind!=='dusk'&&kind!=='sunrise')yaw=-Math.PI*.5;
        if(kind==='rainbow')yaw=Math.atan2(-s.sun[1],-s.sun[0]);
        pitch=kind==='coast'?-.14:kind==='rainbow'?.308:.23;
      }
      const opts={...o,fp:{...o.fp,yaw,pitch},time:30,shadow:false,motionShadows:false,contactShadows:false,msaa:false,vm:null,lake:null,pond:null};
      if(kind==='rainbow')opts.horizon={...o.horizon,rainbow:1};
      // 保留阴雨天光和近处粒子的气候量，关闭飘落粒子本身。
      const fall=P.WEATHER3D;
      let p;
      try{
        P.WEATHER3D=null;
        switchView(false,[],opts);p=pixels();
        const frame={jpg:jpg(),...metrics(p),yaw:round(yaw),pitch:round(pitch),lunar:round(s.lunar),day:round(s.day),hour:s.hour};
        if(frame.empty||frame.mean<1)throw Error('天球有未填像素或全黑 '+JSON.stringify({...frame,jpg:''}));
        switchView(false,[],opts);
        frame.repeat=diff(p,pixels());
        if(frame.repeat.peak)throw Error('同帧重复绘制跳动 '+JSON.stringify(frame.repeat));
        if(kind==='seam'||kind==='zenith'){
          switchView(false,[],{...opts,fp:{...opts.fp,yaw:yaw+Math.PI*2}});
          const wrap=frame.wrap=diff(p,pixels());
          if(wrap.mean>.12||wrap.ratio>.005)throw Error('转一圈天空未复位 '+JSON.stringify(wrap));
        }
        if(kind==='wind'){
          switchView(false,[],{...opts,time:55});
          frame.motion=diff(p,pixels());
          if(frame.motion.mean<.015)throw Error('风中云层没有移动');
        }
        if(compareOld){
          switchView(true,[],opts);frame.legacy=jpg();frame.delta=diff(p,pixels());
        }
        return frame;
      }finally{P.WEATHER3D=fall;}
    }
    function sample({kind,key,args,compareOld}){
      setTime(...args);
      if(kind==='lab')return study(key,compareOld);
      if(kind==='iso'){
        if(hit())I.fpStop(true);
        render();return snap();
      }
      const frame=overview(key,kind==='third');
      if(compareOld){
        const c=compare();
        frame.legacy=c.legacy;frame.current=c.jpg;frame.delta=c.delta;
      }
      return frame;
    }
    // 锁住镜头和所有几何，交错测量，两套天空只在每轮结束时读一次像素。
    // 得到的是提交和 GPU 完成的总耗时。完整游戏帧间隔仍用 test-frame-cost。
    function bench(){
      const pixel=new Uint8Array(4);
      const sync=()=>gl.readPixels(1,1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      const median=values=>[...values].sort((a,b)=>a-b)[Math.floor(values.length/2)];
      const records=[];
      const current=H.draw,legacy=window.oldHorizon.draw;
      for(const hour of [13,22]){
        setTime(hour);orient(initial.yaw,.17);render();
        const {scenes,opts}=shot;
        for(const world of [false,true]){
          const s=world?scenes:[],o=world?opts:{...opts,fp:{...opts.fp,pitch:.47},vm:null,shadow:false,motionShadows:false,
            trackView:null,contactShadows:false,lake:null,pond:null,msaa:false};
          const n=world?4:10;
          const bins={current:[],legacy:[]};
          function group(name,count){
            H.draw=name==='current'?current:legacy;
            const start=performance.now();
            for(let i=0;i<count;i++)draw.call(G,s,o);
            sync();const ms=(performance.now()-start)/count;checkGL();return round(ms);
          }
          try{
            for(const name of Object.keys(bins))group(name,3);
            for(let i=0;i<7;i++){
              const order=i%2?['current','legacy']:['legacy','current'];
              for(const name of order)bins[name].push(group(name,n));
            }
          }finally{H.draw=current;}
          const after=median(bins.current),before=median(bins.legacy);
          records.push({hour,world,width:o.w,height:o.h,msaa:!!o.msaa,batch:n,after,before,costMs:round(after-before),bins});
        }
      }
      return records;
    }
    window.skyQA={enter,sample,bench};
    return {renderer,ids,viewport:[innerWidth,innerHeight],modes:flags,legacy:!!window.oldHorizon};
  },{which,flags});
  console.error('PLAYTEST sky',JSON.stringify(spec));
  const report={...spec,worlds:[]};
  const save=()=>fs.writeFileSync(path.join(out,'observations.json'),JSON.stringify(report,null,2));
  const tour={spawn:[13],dawn:[6.52],dusk:[17.58],night:[22],storm:[22,'storm'],fog:[8,'fog']};
  const lab={sunrise:[6.59],clouds:[11,'partly'],sun:[14],dusk:[17.44],rainbow:[16.9],coast:[22],lunar:[22],crescent:[19,'clear','summer',14],
    mist:[13,'fog'],shower:[13,'storm'],storms:[22,'storm'],frost:[9,'heavysnow','winter'],zenith:[22],seam:[12],wind:[12,'windy']};
  const seasons=Object.fromEntries(['spring','summer','autumn','winter'].map(s=>[s,[13,'clear',s]]));
  for(const name of spec.ids){
    const start=await page.evaluate(n=>window.skyQA.enter(n),name);
    const shots={};
    const timing=flags.includes('bench')?await page.evaluate(()=>window.skyQA.bench()):undefined;
    if(timing)console.error('PLAYTEST sky',name,'Δ ms',timing.map(t=>t.costMs));
    const snap=async(kind,key,args)=>{
      const compareOld=flags.includes('compare')&&kind!=='iso'&&key!=='walk';
      const shot=await page.evaluate(opts=>window.skyQA.sample(opts),{kind,key,args,compareOld});
      const stem=name+'-'+kind+'-'+key;
      for(const id of ['jpg','legacy','current'])if(shot[id]){
        const file=stem+(id==='jpg'?'':'-'+id)+'.jpg';
        fs.writeFileSync(path.join(out,file),Buffer.from(shot[id],'base64'));
        shot[id]=file;
      }
      if(shot.mean<1||shot.max-shot.min<1)throw Error(stem+' 无有效画面');
      shots[kind+'-'+key]=shot;
    };
    const set=async(kind,frames)=>{for(const [key,args] of Object.entries(frames))await snap(kind,key,args);};
    if(flags.includes('tour')||modes==='compare')await set('tour',tour);
    if(flags.includes('lab')){
      await set('lab',lab);
      if(!['cave','undergrove'].includes(name))assert(shots['lab-storms'].mean<shots['lab-shower'].mean*.69,name+' 白天与夜间雨色未区分');
    }
    if(flags.includes('season'))await set('lab',seasons);
    if(flags.includes('walk'))await snap('tour','walk',[15.5,'partly']);
    if(flags.includes('third'))await set('third',{day:[13],dusk:[17.5],night:[22],rain:[22,'storm']});
    if(flags.includes('iso'))await set('iso',{day:[13],dusk:[17.54],night:[22],storm:[22,'storm']});
    report.worlds.push({name,start,shots,timing});
    console.error('PLAYTEST sky',name,Object.keys(shots).length,shots['tour-walk']?.moved??'');
    save();
  }
  return {renderer:spec.renderer,files:fs.readdirSync(out).filter(n=>n.endsWith('.jpg')).length,places:report.worlds.length,modes};
}
runPlaytest(main,{viewport:{width,height},nativeGPU:true,setup}).catch(e=>{console.error(e);process.exitCode=1;});
