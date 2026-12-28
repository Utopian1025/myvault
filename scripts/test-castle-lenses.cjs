// 真实游戏的 WebGL 入口，隔离档，不读取玩家目录。每次只启动一个浏览器。
// node scripts/test-castle-lenses.cjs ../Desktopia-evidence/城堡实拍 rooms,huts,floors,fp-living,edit-attic 960 day summer
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const folder=path.resolve(process.argv[2]||'../Desktopia-evidence/城堡实拍');
const list=(process.argv[3]||'edit-living,edit-attic,room-hall,room-dining').split(',');
const width=Number(process.argv[4]||1000),height=Math.round(width*.684);
const phase=process.argv[5]||'day',season=process.argv[6]||'summer';
const rain=process.argv.includes('--rain')?.78:0,full=process.argv.includes('--fine');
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
  const start=await page.evaluate(async ({phase,season,rain,full})=>{
    const P=PP,I=P.isle,F=P.FORT,S=P.G.save.settings;
    if(!P.g3.init())throw Error('WebGL 2 未启动');
    const gl=P.g3.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const gpu=gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
    if(/swiftshader|llvmpipe/i.test(gpu))throw Error('没有硬件渲染 '+gpu);
    P.oops=(e,k)=>{throw new Error(k+' '+(e?.stack||e))};
    const env=P.env.get();
    const hour=phase==='night'?23:phase==='dusk'?18.36:phase==='dawn'?6.23:12.75;
    const time={...env.time,hour,light:phase==='night'?.07:phase==='dusk'?.391:1,rise:6,set:18.15,minutes:Math.floor(hour*60),phase,season};
    P.env.get=()=>({...env,time,fx:{rain,cloud:rain*.695,snow:season==='winter'?.73:0,wind:.19,dark:0,storm:false}});
    if(full){
      if(!await P.g3.fullWorld())throw Error('精细着色未启用');
      await P.HORIZON.prepare(null).ready;
    }
    P.season=()=>season;
    Object.assign(S,{fpKeysHide:true,fpFull:true,fpMouse:false,fpHands:true,fpQ:'fine',islePix:false,isleBg:true,weather:rain?'rain':'sun'});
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
      const lv=r?.lv||(['loft','bellfloor','maproom','liftmid','westlink','cargo'].includes(id)?2:['gallery','solarium','wick','lifthigh','winch','westflag','eastflag','liftturn','coldsteps'].includes(id)?3:1),ground=F.Z[lv];
      const outside={
        lanehead:[28.86,33.099,1.028,-.176],lemon:[30.487,36.181,.873,-.197],
        larder:[31.827,38.236,-1.819,.458],chives:[33.836,39.311,.129,-.147],
        walkback:[39.323,39.819,-3.001,-.147],palings:[36.486,39.884,1.247,-.397],
        roseturn:[44.482,13.187,.783,-.096],rosetree:[47.586,16.79,1.343,-.093],
        rosehall:[48.644,20.546,1.678,-.163],roseexit:[48.421,25.854,-1.648,-.018],
        apple:[48.303,18.739,-2.285,.365],highpier:[44.783,37.124,2.865,.672],
        liftground:[15.69,19.703,-2.664,-.024],liftmid:[15.69,19.703,-2.664,-.024],
        lifthigh:[15.69,19.703,-2.664,-.024],winch:[15.217,19.489,-2.648,.697],
        westflag:[15.831,18.862,-2.793,.644],eastflag:[34.063,23.817,-.028,.354],
        liftturn:[14.391,23.237,-1.173,-.186],westlink:[17.213,17.371,.183,-.253],
        cargo:[15.418,17.634,1.539,-.114],coldsteps:[17.412,17.107,2.229,-.112],
        dock:[24,50.321,-Math.PI/2,.044],stairs:[24.05,34.025,-Math.PI/2,-.041],
        canopy:[26.208,51.515,-1.769,.291],porch:[31.534,49.451,-1.74,.078],
        landing:[24,52.52,-1.358,-.29],rail:[24.18,49.695,.29,-.464],turn:[36.095,49.132,.822,-.442],
        underhill:[36.92,47.59,-.841,-.398],quay:[41.17,44.18,1.91,-.39],horizon:[48.5,36.871,-.247,-.401],
        bend:[50.612,22.464,-.688,-.481],bank:[23.833,48.281,2.61,-.349],jetty:[24.15,54.294,-1.531,-.256],
        pump:[23.568,51.723,.656,-.376], pumpback:[23.738,54.597,-.876,-.379], mailbox:[24.15,51.175,2.514,-.233],
        west:[24.72,48.971,-2.657,-.445], east:[25.213,49.773,-.977,-.593], cliff:[29.527,49.193,1.501,-.369],
        // 城堡花房入口、西岸、花廊和顶窗都按可达地面与实机眼高清点。
        loggia:[22.87,40.753,2.851,-.013],cloister:[16.189,42.699,2.853,.303],
        rosary:[10.445,44.47,1.989,1.168],fern:[12.513,43.373,2.571,-.456],
        apothecary:[9.4,44.682,1.86,-.28],wintergarden:[7.127,47.923,-.811,.177],
        nightbell:[10.451,44.203,-1.342,-.121],terrace:[11.395,43.967,2.326,-.145],
        slope:[14.338,50.697,-2.023,.301],garth:[3.619,40.553,.571,.467],
        interlude:[18.782,47.624,-1.941,.261],eaves:[15.341,38.182,1.091,.03],
        passage:[17.231,42.468,-2.054,.083],bed:[10.379,44.49,-2.629,-.539],
        sage:[10.575,44.346,2.921,-.456],spring:[10.244,45.032,1.634,-.502],
        sweep:[32.074,18.89,1.055,-.516],neststep:[20.64,33.531,-.396,-.488],
        moss:[30.566,16.355,2.608,-.55],fernwall:[14.516,20.511,.291,-.557],
        northwell:[24.58,12.425,1.528,-.183],footplate:[25.287,35.561,-1.839,-.436],
        belltower:[24.013,54.033,-1.571,.797],tideclock:[16.53,54.509,-1.014,.779],
        skyline:[12.159,51.824,-.691,.563],sunroom:[-2.468,30.403,-.55,.837],
        timberhall:[-2.195,23.21,.059,.847],barn:[1.281,37.581,-.361,.331],
        roofbay:[24,-4.591,1.597,1.033],dormer:[17.87,-4.58,1.133,.947],
        rook:[48.533,37.614,-2.793,1.043],ridge:[44.25,43.082,-2.222,.942],
        chimney:[50.537,28.584,2.759,.716],steam:[9.413,-2.859,1.181,.875],
        bellfloor:[15.806,30.213,-.597,-.542],maproom:[30.823,31.431,1.078,-.221],
        gallery:[16.538,18.308,1.475,-.511],solarium:[30.569,17.147,1.064,-.332],
        wick:[25.491,32.86,-1.571,-.281],
        petals:[12.772,44.354,.687,-.13],seeds:[12.772,44.354,.687,-.676],pots:[12.319,43.237,.879,-.283],
        raceme:[3.763,41.18,.23,.119],pinna:[3.672,40.447,.615,.357],gloss:[13.376,43.812,.697,-.245],
        tower:[24.125,52.5,-1.622,.552],flag:[34.101,48.991,-2.398,.598],
        portlane:[33.13,18.715,-.53,.067],porthome:[48.093,9.889,2.615,.135],
        split:[35.58,17.2,2.615,-.087],ringhome:[24.14,37.714,-1.571,-.074],
        rosewall:[12.069,45.826,-2.045,-.167],irises:[10.873,44.113,1.49,-.219],
        trefoil:[13.543,43.411,-3.108,.037],trellis:[9.131,46.04,-1.16,.131],
        companion:[26.849,33.409,-.336,-.013],loft:[23.82,33.919,1.574,.057],
        join:[51.165,23.669,-1.015,-.49], bendwide:[49.554,25.497,-1.059,-.38],ledge:[25.791,49.846,-1.452,-.38]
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
  },{phase,season,rain,full});
  const sets={rooms:start.pods.map(id=>'room-'+id),huts:start.huts.map(id=>'room-'+id),
    floors:['floor-1','floor-2','floor-3'],walk:start.pods.map(id=>'fp-'+id),nooks:start.huts.map(id=>'fp-'+id)};
  const names=list.flatMap(k=>sets[k]||k);
  const report={gpu:start.gpu,width,height,phase,season,rain,full,frames:[]};
  for(const name of names){
    if(!/^[a-z0-9_-]+$/i.test(name))throw Error('机位名称不合规 '+name);
    const item=await page.evaluate(async name=>{
      const I=PP.isle,S=PP.G.save.settings;
      const [mode,id,angle,tilt,zoom]=name.split('-');
      const start=performance.now();
      if(I.furnEditing())I.furnEdit(false);
      if(mode!=='fp' && I.fpOn())I.fpStop();
      let pos;
      if(mode==='fp'){
        if(!I.fpOn())I.fpStart();
        pos=castleStand(id,angle==='back');
      }else{
        S.isleYaw=(Number(angle)||0)*Math.PI/180;S.islePitch=Number(tilt)||45;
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
        else if(mode==='isle'){
          I.setCut(null,true);
          if(zoom)I.setZoom(Number(zoom)*.1,true);
        }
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
