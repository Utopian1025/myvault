// 在隔离存档里从游戏的实际渲染入口拍摄，不给测试画面另配光。
// node scripts/visual-tour.cjs <目录> [逗号分隔的机位] [宽度]；若要测默认硬件驱动，设置 DESKTOPIA_GPU=1。
const {runPlaytest}=require('./playtest-browser.cjs');
const path=require('node:path'), fs=require('node:fs');
const def=['isle','moon','dock','hall','living','hallNight','porch','third','pond','dive','avenue','forest','academy','savanna','snow','beach','mountain'];
const out=path.resolve(process.argv[2]||'dist/visual-tour');
const ids=process.argv[3]?process.argv[3].split(','):def;
const width=Number(process.argv[4])||960,height=Math.round(width*.603)+44;
const opts={
  viewport:{width,height},nativeGPU:process.env.DESKTOPIA_GPU==='1',
  async setup(page){
    page.on('console',m=>{if(m.type()==='error'||m.text().startsWith('isle3d '))console.error(m.text().slice(0,660));});
    page.setDefaultTimeout(120000);
    await page.addInitScript(()=>{
      window.requestAnimationFrame=()=>0;
      let state=97531;
      Math.random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
    });
  }
};
async function capture(page){
  fs.mkdirSync(out,{recursive:true});
  const driver=await page.evaluate(()=>{
    if(!PP.g3.init()) throw Error('WebGL 2 初始化失败');
    const gl=PP.g3.canvas().getContext('webgl2');
    const ext=gl.getExtension('WEBGL_debug_renderer_info');
    const env=PP.env.get();
    window.shotPhase='day';
    PP.env.get=()=>({...env,time:{...env.time,phase:window.shotPhase},fx:window.tourWeather||{}});
    PP.season=()=>'summer';
    Object.assign(PP.G.save.settings,{fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,isleBg:true,fpQ:'fine',islePix:false});
    PP.setView('isle');PP.isle.sync();
    const canvas=document.createElement('canvas');canvas.width=PP.G.W;canvas.height=PP.G.H;
    const x=canvas.getContext('2d');
    window.playFrame=()=>{
      x.clearRect(0,0,canvas.width,canvas.height);PP.isle.renderBack(x);PP.isle.renderFront(x);
      const f=PP.isle.fpState();
      if(f?._herr) throw Error(f._herr);
      if(gl.isContextLost()||gl.getError())throw Error('WebGL 渲染失败');
    };
    window.tourShot=()=>{
      const l=PP.isle.rect(),thumb=document.createElement('canvas');
      thumb.width=l.vw;thumb.height=l.vh;
      thumb.getContext('2d').drawImage(canvas,-l.vx0,-l.vy0);
      return thumb.toDataURL().split(',')[1];
    };
    return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
  });
  console.log(driver);
  const shots=[];
  for(const id of ids){
    if(!/^[a-z0-9_-]+$/i.test(id))throw Error('机位名称不合法');
    const item=await page.evaluate(async id=>{
      const I=PP.isle,F=PP.FORT,S=PP.G.save.settings;
      const iso=['isle','moon'].includes(id);
      window.shotPhase=({moon:'night',hallNight:'night',living:'dusk',cafeEvening:'dusk',cafeNight:'night',roasteryNight:'night',porch:'dusk',snow:'day',night:'night'})[id]||'day';
      window.tourWeather=id==='rain'?{rain:1,cloud:.8}:null;
      const start=performance.now();
      const named=id.match(/^([a-z]+)-(day|night|dusk|dawn|rain|snow)$/);
      const target=named?named[1]:id;
      if(named){
        const fx=named[2];
        window.shotPhase=['rain','snow'].includes(fx)?'day':fx;
        window.tourWeather=fx==='rain'?{rain:1,cloud:.81}:fx==='snow'?{snow:1,cloud:.66}:null;
      }
      const destination=id.startsWith('roastery')||id.startsWith('lantern')?'coffee':PP.DEST.LIST.includes(target)?target:null;
      if(id.startsWith('lantern'))window.shotPhase='night';
      if(PP.HORIZON && !(await PP.HORIZON.prepare(destination).ready)) throw Error('未加载远景 '+id);
      if(iso&&I.fpOn())I.fpStop();
      if(!iso&&!I.fpOn())I.fpStart();
      if(destination!==I.dest())I.travel(destination);
      const f=I.fpState(),D=I.fpDebug;
      if(f){
        const u=24.6,v=50.42;
        const r=F.RM.hut0,win=F.toW(r,r.r[2]+3.8,(r.r[1]+r.r[3])/2);
        const a=F.RM.living.c;
        const cafe=PP.COFFEE3D.station({do:'coffee',id:F.PK.coffee});
        const place=(dist=2.55,x=0,yaw=0,pitch=-.36)=>[...PP.COFFEE3D.standing(cafe,dist,x),cafe.angle-Math.PI/2+yaw,pitch,cafe.lv];
        const spot={
          cafe:place(),cafeNight:place(),cafeEvening:place(3.36,.9,-.208,-.26),
          cafeDetail:place(1.726,-.3,-.053,-.35),
          workshop:[33.04,3.15,.18,0,-.27],tools:[34.22,3.57,.18,-1.24,-.62],
          roasteryNight:[24,43.5,.75,-1.385,-.067],roastery:[30,32.46,.75,-1.57,-.245],
          lantern:[16.24,27.38,PP.DEST.surfZ('coffee',16.24,27.38),-1.57,-.18],
          lanternEast:[19.2,23.28,PP.DEST.surfZ('coffee',19.2,23.28),-1.48,-.33],
          dock:[u,v,.25,-1.594,-.12],rain:[u,v,.25,-1.594,-.12],night:[u,v,.25,-1.594,-.12],
          hall:[24.16,44,.25,-1.57,-.18],hallNight:[24.16,44,.25,-1.57,-.18],
          living:[a[0]+3.5,a[1]+.18,F.Z[2],Math.PI,-.16,2],
          porch:[...win,F.Z[r.lv],r.rot+Math.PI,-.12,r.lv],
          third:[24.2,47,.25,-1.57,-.38],
          pond:[24,9.8,0,-1.54,-.44],
          dive:[25,5,-10,1.16,-.41,1,true],
          avenue:[34,11,-21.75,1.276,-.024,1,true]
        }[target];
        if(spot){
          const [x,y,z,yaw,pitch,lv=1,swim=false]=spot;
          Object.assign(f.q,{u:x,v:y,z,lv});Object.assign(f,{yaw,pitch,swim,under:swim,atPond:swim});
        }else if(!destination&&id!=='start')throw Error(id+' 未知机位');
        S.fpDist=f.camD=id==='third'?6:0;
        I.fpState().aimT=-Infinity;
        Object.assign(f,{camZ:null,eyeH:null,_cam:null,_camT:null,last:performance.now(),vz:0,air:false,fade:0,auto:null});
      }
      playFrame();
      // 截图前等待读取上一帧准星结果，按钮、视角与场景对应。
      if(f?.waitPick){
        const gl=PP.g3.canvas().getContext('webgl2');
        gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
        await new Promise(r=>setTimeout(r,0));
      }
      const time=performance.now();
      playFrame();
      const png=tourShot();
      return {id,png,first:Math.round(time-start),nextReadback:Math.round(performance.now()-time),
        cam:f?D.cam():null,actual:f?{...f.q}:null,under:!!f?.under};
    },id);
    fs.writeFileSync(path.join(out,id+'.png'),Buffer.from(item.png,'base64'));delete item.png;
    console.log(id,item.first,item.nextReadback,item.actual||'');shots.push(item);
  }
  fs.writeFileSync(path.join(out,'tour.json'),JSON.stringify({driver,shots},null,2));
  return {driver,count:shots.length};
}
if(require.main===module)runPlaytest(capture,opts).catch(e=>{console.error(e);process.exitCode=1;});
