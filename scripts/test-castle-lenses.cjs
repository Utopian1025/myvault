// 真实游戏的 WebGL 入口，隔离档，不读取玩家目录。每次只启动一个浏览器。
// node scripts/test-castle-lenses.cjs ../Desktopia-evidence/城堡实拍 rooms,huts,floors,fp-living,edit-attic 960 day summer
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const folder=path.resolve(process.argv[2]||'../Desktopia-evidence/城堡实拍');
const list=(process.argv[3]||'edit-living,edit-attic,room-hall,room-dining').split(',');
const width=Number(process.argv[4]||1000),height=Math.round(width*.684);
const phase=process.argv[5]||'day',season=process.argv[6]||'summer';
if(process.env.DESKTOPIA_GPU!=='1')throw Error('仅在硬件 WebGL 2 下运行');
const config={
  viewport:{width,height},nativeGPU:true,
  setup:async page=>{
    page.setDefaultTimeout(120000);
    await page.addInitScript(()=>{
      window.requestAnimationFrame=()=>0;
      let state=74195367;
      Math.random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
    });
  }
};
async function tour(page){
  fs.mkdirSync(folder,{recursive:true});
  const start=await page.evaluate(({phase,season})=>{
    const P=PP,I=P.isle,F=P.FORT,S=P.G.save.settings;
    if(!P.g3.init())throw Error('WebGL 2 未启动');
    const gl=P.g3.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const gpu=gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
    if(/swiftshader|llvmpipe/i.test(gpu))throw Error('没有硬件渲染 '+gpu);
    P.oops=(e,k)=>{throw new Error(k+' '+(e?.stack||e))};
    const env=P.env.get();
    P.env.get=()=>({...env,time:{...env.time,phase},fx:season==='winter'?{snow:.7}:{}});
    P.season=()=>season;
    Object.assign(S,{fpKeysHide:true,fpFull:true,fpMouse:false,fpHands:true,fpQ:'fine',islePix:false,isleBg:true,weather:'sun'});
    P.setView('isle');I.sync();
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
    canvas.width=P.G.W;canvas.height=P.G.H;
    window.castleFrame=()=>{
      ctx.clearRect(0,0,canvas.width,canvas.height);
      I.renderBack(ctx);I.renderFront(ctx);
      if(I.fpState()?._herr)throw Error(I.fpState()._herr);
      if(gl.isContextLost() || gl.getError())throw Error('WebGL 出错');
    };
    window.castlePng=()=>{
      const l=I.rect(),out=document.createElement('canvas');
      out.width=l.vw;out.height=l.vh;
      out.getContext('2d').drawImage(canvas,-l.vx0,-l.vy0);
      try{return out.toDataURL().split(',')[1];}
      catch(e){
        if(e.name!=='SecurityError')throw e;
        // file:// 下新地图让浏览器禁用画布读回。保留浏览器安全设置，直接截显示区域。
        out.id='castle-shot';
        out.style.cssText='display:block;position:fixed;top:0;left:0;z-index:2147483647;width:'+l.vw+'px;height:'+l.vh+'px;';
        document.body.appendChild(out);
        return {x:0,y:0,width:l.vw,height:l.vh};
      }
    };
    // 诊断机位从原门槛往里找正常落脚点，脚下和肩膀必须都能通过。
    window.castleStand=(id,reverse)=>{
      const f=I.fpState(),D=I.fpDebug,r=F.RM[id];
      const lv=r?.lv||1,ground=F.Z[lv];
      const outside={
        dock:[24,50.321,-Math.PI/2,.044],stairs:[24.05,34.025,-Math.PI/2,-.041],
        canopy:[26.208,51.515,-1.769,.291],porch:[31.534,49.451,-1.74,.078]
      };
      let [cx,cy,yaw,pitch]=outside[id]||[];
      if(r){
        const [a,b,c,d]=r.r;
        const dir=r.c?r.deg*Math.PI/180:r.rot,mid=r.c||F.toW(r,(a+c)/2,(b+d)/2);
        const offset=r.c?r.c[2]-1.383:(c-a)*.5-.47;
        yaw=dir+(reverse?Math.PI:0);
        cx=mid[0]-Math.cos(yaw)*offset;cy=mid[1]-Math.sin(yaw)*offset;
        pitch=r.c?-.199:-.334;
        if(id==='hall'){cx=24.026;cy=reverse?36.161:44.14;yaw=reverse?Math.PI/2:-Math.PI/2;}
      }
      let q=null;
      if(!Number.isFinite(cx))throw Error('未知机位 '+id);
      for(let d=0;!q&&d<3.5;d+=.105)for(let i=0;!q&&i<18;i++){
        const u=cx+d*Math.cos(i*Math.PI/9),v=cy+d*Math.sin(i*Math.PI/9);
        if(r&&!F.inRoom(r,u,v,.041))continue;
        const g=D.surf(u,v,ground+.62);
        if(Math.abs(g.z-ground)>.6 || !isFinite(g.z) || D.blocked(u,v,g.z))continue;
        q={u,v,z:g.z,lv};
      }
      if(!q)throw Error('机位不可站 '+id);
      f.keys.clear();
      S.fpDist=f.camD=0;
      Object.assign(f.q,q);
      Object.assign(f,{safe:{...q},okUV:[q.u,q.v,q.z],auto:null,glide:false,vz:0,air:false,
        yaw,pitch,aimT:-Infinity,fade:0,swim:false,under:false,camZ:null,eyeH:null,_cam:null,_camT:null,last:performance.now()});
      D.tick(1/30);
      if(D.blocked(f.q.u,f.q.v,f.q.z))throw Error('站立碰撞 '+id);
      return {...f.q,yaw:f.yaw,pitch:f.pitch};
    };
    return {gpu,pods:F.ROOMS.filter(r=>r.c).map(r=>r.id),huts:F.ROOMS.filter(r=>r.hut).map(r=>r.id)};
  },{phase,season});
  const sets={rooms:start.pods.map(id=>'room-'+id),huts:start.huts.map(id=>'room-'+id),
    floors:['floor-1','floor-2','floor-3'],walk:start.pods.map(id=>'fp-'+id),nooks:start.huts.map(id=>'fp-'+id)};
  const names=list.flatMap(k=>sets[k]||k);
  const report={gpu:start.gpu,width,height,phase,season,frames:[]};
  for(const name of names){
    if(!/^[a-z0-9_-]+$/i.test(name))throw Error('机位名称不合规 '+name);
    const item=await page.evaluate(async name=>{
      const I=PP.isle,S=PP.G.save.settings;
      const [mode,id,angle]=name.split('-');
      const start=performance.now();
      if(I.furnEditing())I.furnEdit(false);
      if(mode!=='fp' && I.fpOn())I.fpStop();
      let pos;
      if(mode==='fp'){
        if(!I.fpOn())I.fpStart();
        pos=castleStand(id,angle==='back');
      }else{
        S.isleYaw=(Number(angle)||0)*Math.PI/180;S.islePitch=45;
        if(mode==='edit'||mode==='room'){
          if(!PP.FORT.RM[id])throw Error('没有房间 '+id);
          I.setFocus(null,true);I.setFocus(id,true);
          if(mode==='edit'){
            I.furnEdit(true);
            const btn=document.querySelector('.furnbar [data-a="cw"]');
            for(let i=0;i<Math.round(Number(angle||0)/45);i++)btn.click();
            const image=new Image();image.src='art/furniture.webp';await image.decode();
            PP.debug.render();
            return {name,ms:Math.round(performance.now()-start),ui:true};
          }
        }else if(mode==='floor')I.setCut(Number(id),true);
        else if(mode==='isle')I.setCut(null,true);
        else throw Error('没有机位 '+name);
      }
      castleFrame();
      if(mode==='fp'){
        await new Promise(resolve=>setTimeout(resolve,0));
        castleFrame();
      }
      const png=castlePng();
      return {name,png,pos,ms:Math.round(performance.now()-start)};
    },name);
    const file=path.join(folder,name+'.png');
    if(item.ui)await page.screenshot({path:file,animations:'disabled'});
    else if(typeof item.png==='string')fs.writeFileSync(file,Buffer.from(item.png,'base64'));
    else {
      item.screenCapture=true;
      await page.screenshot({path:file,clip:item.png,animations:'disabled'});
      await page.evaluate(()=>document.querySelector('#castle-shot').remove());
    }
    delete item.png;
    console.info(name,item.ms);report.frames.push(item);
    fs.writeFileSync(path.join(folder,'tour.json'),JSON.stringify(report,null,2));
  }
  return {driver:report.gpu,frames:report.frames.length};
}
runPlaytest(tour,config).catch(e=>{console.error(e);process.exitCode=1;});
