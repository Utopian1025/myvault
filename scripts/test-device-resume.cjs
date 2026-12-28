// 在真实 WebGL2 里复现设备重置。只使用隔离存档和浏览器提供的丢失测试扩展。
// DESKTOPIA_GPU=1 node scripts/test-device-resume.cjs <目录> [cold|gate|forest|metro|pond|crystal|delayed|train|train-glass|train-wait|train-bench]
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [dir,mode='gate']=process.argv.slice(2);
assert(dir&&['cold','gate','forest','metro','pond','crystal','delayed','train','train-glass','train-wait','train-bench'].includes(mode));
fs.mkdirSync(dir,{recursive:true});
async function run(page){
  const out=await page.evaluate(async mode=>{
    const P=PP,G=P.g3,I=P.isle,D=I.fpDebug,S=P.G.save.settings,photos={};
    const check=(ok,msg)=>{if(!ok)throw Error(msg);};
    const wait=ms=>new Promise(r=>setTimeout(r,ms));
    const until=async(fn,ms=12000)=>{
      const end=performance.now()+ms;
      while(!fn()){if(performance.now()>end)throw Error('超时 '+fn);await wait(42);}
    };
    check(!window.petAPI,'不是隔离存档');
    if(mode==='cold'){
      check(!G.ok(),'首次拒绝创建未生效');
      await until(()=>G.ok());
    }else check(G.init(),'WebGL 不可用');
    const cv=G.canvas(),gl=cv.getContext('webgl2'),debug=gl.getExtension('WEBGL_debug_renderer_info');
    const gpu=gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
    check(!/swiftshader|basic render|warp|software|llvmpipe/i.test(gpu),gpu);
    const ext=gl.getExtension('WEBGL_lose_context');check(ext,'没有丢失扩展');
    const env=P.env.get();
    P.env.get=()=>({...env,time:{...env.time,hour:10.3,phase:'day',light:1},fx:{}});
    P.season=()=>'summer';
    Object.assign(S,{fpDist:7,fpKeysHide:true,fpFull:true,fpQ:'fine',fpMouse:false,fpSpeed:1,fpHands:true,fpAdaptive:false,
      fpMap:false,islePix:false,pet3d:true,reduceMotion:true,gateSel:'forest',planetView:mode==='crystal'});
    check(await G.fullWorld(),'完整材质未启动');
    P.setView('isle');I.sync();I.fpStart();D.rebuild();
    if(mode==='forest'){I.travel('forest');D.rebuild();}
    if(mode==='metro'){await P.HORIZON.prepare('metro').ready;I.travel('metro');D.rebuild();}
    const f=I.fpState(),canvas=document.createElement('canvas');
    canvas.width=P.G.W;canvas.height=P.G.H;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    const marker=P.G.save.flags._qaGL=913;
    f.keys.clear();f.mx=f.my=f.auto=f.mapGoal=null;
    if(mode==='metro'){
      // 港区最北侧听风廊。保留同一位主角、镜头和挂铃，用正式地图步行定位。
      S.fpDist=0;
      const a=P.QUARTER.arch;
      D.nav();D.walkAddress(a);
      for(let i=0;i<1500&&(f.mapGoal||f.auto);i++)D.tick(1/30);
      check(I.dest()==='metro'&&Math.hypot(f.q.u-a.stand[0],f.q.v-a.stand[1])<.49,'未到听风廊');
      f.fade=0;
    }
    if(mode==='gate'){
      const p=D.portalFrame(null);
      const u=p.u-p.nx*2.41,v=p.v-p.ny*2.41,z=D.surf(u,v,p.z+2.3).z;
      Object.assign(f.q,{u,v,z,lv:1});
      Object.assign(f,{yaw:Math.atan2(p.ny,p.nx),pitch:-.177,vz:0,air:false,under:false,auto:null,camD:7,camZ:null,shoulder:null,land:0,fade:0,_cam:null,_camT:null});
      D.doorPush(false);D.doorWalk();
      await until(()=>{D.doorWalk();return D.portalStatus().ready;},62000);
      await wait(612);
    }
    const rail=mode.startsWith('train');
    if(rail){
      await P.AIRWAYS.warm('home');
      D.nav();
      const st=P.TIDEWAY.stop('home');
      D.walkAddress({...st.berth,tide:true,board:true});
      for(let i=0;i<2200&&!f.rail;i++)D.tick(1/30);
      check(f.rail,'未走上栈桥');
      const r=f.rail;
      if(mode==='train-bench'){
        for(let i=0;i<1500&&P.TIDE_RIDE.station(r)!=='platform';i++)D.tick(1/30);
        D.tideTrip.act('bench');
        for(let i=0;i<700&&r.sit<1;i++)D.tick(1/30);
        check(!r.moving&&r.bench>=0&&r.sit===1&&P.TIDE_RIDE.station(r)==='platform','未在候车长椅坐稳');
      }else{
        for(let i=0;i<2800&&(!r.moving||r.timer<8.47);i++)D.tick(1/30);
        check(r.moving&&r.sit===1&&r.seat>=0,'乘车未坐稳');
      }
      if(mode==='train-glass')I.crystalView(true);
      await wait(150);
    }
    if(mode==='crystal'){I.crystalView(true);await wait(180);}
    if(mode==='pond'){D.dive();for(let i=0;i<75;i++)D.tick(1/30);}
    const frame=(name,down=false)=>{
      ctx.clearRect(0,0,canvas.width,canvas.height);
      f.last=performance.now();I.renderBack(ctx);I.renderFront(ctx);
      if(!down){
        const test=G.canvas().getContext('webgl2');
        const code=test.getError();
        check(!code&&!f._herr&&!P.DOORWAY.stats().failed,'绘制错误 '+[code,f._herr,JSON.stringify(P.DOORWAY.stats())]);
      }
      if(!name)return;
      photos[name]=canvas.toDataURL('image/png').split(',')[1];
      const {vx0,vy0,vw,vh}=I.rect(),x=ctx.getImageData(vx0,vy0,vw,vh).data;
      let solid=0;
      const colors=new Set();
      for(let i=0;i<x.length;i+=56)if(x[i+3]>180){
        colors.add((x[i]>>3)*1024+(x[i+1]>>3)*32+(x[i+2]>>3));solid++;
      }
      const share=solid*56/x.length;
      check(down||(share>.39&&colors.size>96),'图像不完整 '+[name,share,colors.size]);
      return {solid:share,colors:colors.size};
    };
    for(let i=0;i<4;i++)frame();
    const before=frame('before');
    const same=()=>({name:f.p.d.id,scene:I.dest(),swimming:!!f.swim,under:!!f.under,
      coord:[f.q.u,f.q.v,f.q.z,f.yaw,f.pitch].map(x=>Math.round(x*1000)),ball:S.planetView,
      marker:P.G.save.flags._qaGL,camera:S.fpDist,
      rail:f.rail&&[f.rail.st.key,f.rail.next.key,f.rail.seat,f.rail.phase,f.rail.view,f.rail.bench]});
    const journey=f.rail,sBefore=journey?.train.s;
    const actor=f.p,orig=same(),model=D.cpu(),first=G.generation(),start=performance.now();
    if(mode==='pond')check(orig.swimming&&orig.under,'未抵达水底');
    const events=[];
    for(const k of ['webglcontextlost','webglcontextrestored'])cv.addEventListener(k,()=>events.push([k,Math.round(performance.now()-start)]));
    ext.loseContext();
    await until(()=>events.length===1);
    check(G.lost()&&!G.ok()&&G.generation()===first+1,'未丢弃旧资源');
    check(G.readHover()===-1,'失联后仍能读到拾取');
    for(let i=0;i<6;i++){frame(null,true);await wait(41);}
    const during=frame('down',true);
    check(JSON.stringify(orig)===JSON.stringify(same()),'失联时人物或视角移动');
    check(during.solid>before.solid*.91&&during.colors>before.colors*.65,'恢复中丢失上一帧 '+JSON.stringify([before,during]));
    if(rail)check(f.rail===journey&&sBefore===f.rail.train.s,'屏幕不可见时列车仍在行进');
    if(mode==='delayed'||mode==='train-wait'){
      await wait(5900);
      await until(()=>G.ok(),30000);
      check(cv!==G.canvas(),'未替换超时设备');
    }else{
      ext.restoreContext();
      await until(()=>events.length===2&&G.ok(),32000);
      check(cv===G.canvas()&&!gl.isContextLost(),'未使用原画布恢复');
    }
    check(await G.fullWorld(),'精细材质未恢复');
    for(let i=0;i<5;i++){frame();await wait(46);}
    const after=frame('after'),end=same();
    check(G.worldStage()==='full','未回到完整材质');
    check(f===I.fpState()&&actor===f.p&&marker===end.marker&&model===D.cpu(),'人物、存档或世界被替换');
    check(JSON.stringify(orig)===JSON.stringify(end),'重连改变现场 '+JSON.stringify([orig,end]));
    if(mode==='gate'){
      check(D.portalStatus().ready,'门后世界丢失');
      f.keys.add('f');
      for(let i=0;i<120&&!I.dest();i++){D.tick(1/60);D.doorWalk();}
      f.keys.clear();check(I.dest()==='forest','恢复后无法走过门');
      f.fade=0;frame('through');
    }
    if(rail){
      const s=f.rail.train.s;
      check(journey===f.rail&&s-sBefore<.38,'设备重置时跳过了车程');
      if(mode==='train-glass')I.crystalView(false);
      if(mode==='train-bench'){
        check(f.rail.bench>=0&&f.rail.sit===1,'重绘后离开候车席');
        D.tideTrip.act('to:brook');
        for(let i=0;i<1150&&(!f.rail.moving||f.rail.timer<5.1);i++)D.tick(1/30);
        check(f.rail.seat>=0&&f.rail.sit===1&&f.rail.moving,'未能从长椅起身发车');
      }else for(let i=0;i<66;i++)D.tick(1/30);
      check(f.rail.train.s>s+10,'恢复后列车停摆');
      frame('resume');
    }else if(mode!=='crystal'){
      D.hot();frame();
      check(G.canvas().getContext('webgl2').getError()===0,'恢复后拾取异常');
    }
    return {mode,gpu,orig,end,before,during,after,events,generation:G.generation(),photos};
  },mode);
  for(const [name,p] of Object.entries(out.photos))fs.writeFileSync(path.join(dir,name+'.png'),Buffer.from(p,'base64'));
  delete out.photos;
  fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(out,null,2));return out;
}
runPlaytest(run,{nativeGPU:true,viewport:{width:740,height:759},async setup(page){
  page.on('console',m=>{if(m.type()==='warning'&&!/ReadPixels|frequent|stall/i.test(m.text()))console.log(m.text().slice(0,218));});
  page.setDefaultTimeout(110000);
  await page.addInitScript(cold=>{
    window.requestAnimationFrame=()=>0;
    if(cold){
      const get=HTMLCanvasElement.prototype.getContext;
      let remaining=2;
      HTMLCanvasElement.prototype.getContext=function(id,...args){
        if(id==='webgl2'&&remaining-->0)return null;
        return get.call(this,id,...args);
      };
    }
  },mode==='cold');
}}).catch(e=>{console.error(e.stack);process.exitCode=1;});
