// DESKTOPIA_GPU=1 node scripts/test-shore-art-play.cjs 证据目录 [sea,beach] [1280x720] [tour,water,weather,chart]
// tour 走实际出生相机、第三人称、像素和等距。water 与 weather 在原场景锁定几处光学检查机位。
// chart 使用游戏地图控件和明信片机位。角色沿路实走及上岸另见 test-wildlands.cjs swim。
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [folder,names='sea,beach',size='1280x720',runs='tour,water,weather,chart']=process.argv.slice(2);
assert(folder,'需要提供证据目录');
const dir=path.resolve(folder),ids=names.split(','),groups=runs.split(','),[width,height]=size.split('x').map(Number);
assert(ids.every(id=>id==='sea'||id==='beach')&&groups.every(k=>['tour','water','weather','chart'].includes(k)));
assert(width>=640&&height>=480);
const hash={};
for(const f of ['isle3d','island','dest3d','wildlands3d','horizons']){
  hash[f]=crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname,'../renderer/js',f+'.js'))).digest('hex');
}
const gpu=process.env.DESKTOPIA_GPU==='1';
async function setup(page){
  page.setDefaultTimeout(120000);
  await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>0;
    let n=71693;
    Math.random=()=>((n=(Math.imul(1664525,n)+1013904223)>>>0)/4294967296);
  });
}
async function main(page){
  fs.mkdirSync(dir,{recursive:true});
  const driver=await page.evaluate(gpu=>{
    const P=window.PP,I=P.isle,D=I.fpDebug,G=P.g3,S=P.G.save.settings;
    if(!G.init())throw Error('WebGL 2 初始化失败');
    const gl=G.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const driver=gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
    if(gpu&&/swiftshader|warp|basic render|software|llvmpipe/i.test(driver))throw Error(driver);
    const source=P.env.get,climate={};
    for(const kind of ['clear','rain','storm','fog']){
      S.weather=kind;S.seasonFix='spring';source();S.seasonFix='summer';
      const e=source();
      if(e.weather.kind!==kind)throw Error('缺少天气 '+kind);
      climate[kind]=e;
    }
    const f=()=>I.fpState(),round=x=>Math.round(x*1e4)/1e4;
    let id,environment,opening,live;
    function light(hour=12.6,weather='clear'){
      const e=climate[weather],phase=hour<5.4||hour>18.7?'night':hour<6.8?'dawn':hour>17.1?'dusk':'day';
      const level=Math.max(0,Math.min(1,(hour-5.2)/1.6,(18.9-hour)/1.8));
      environment={...e,date:new Date(2026,11,13,0,Math.round(hour*60)),season:'summer',holiday:null,
        time:{...e.time,hour,phase,rise:6,set:18.15,light:level}};
      S.weather=weather;
    }
    light();P.env.get=()=>environment;P.season=()=>environment.season;
    Object.assign(S,{fpFull:true,fpHands:true,fpKeysHide:true,fpMouse:false,fpDist:0,fpQ:'fine',
      pet3d:true,fpAdaptive:false,fpMap:false,isleBg:true,islePix:false});
    P.setView('isle');I.sync();I.fpStart();
    const frame=document.createElement('canvas'),photo=document.createElement('canvas');
    frame.width=P.G.W;frame.height=P.G.H;
    const ctx=frame.getContext('2d'),lens=photo.getContext('2d',{willReadFrequently:true});
    const draw=G.draw;
    G.draw=function(s,o){
      if(!o.pickAt&&!o.occ&&!o.mode&&!o.scissor&&!o.cutPass&&o.fp&&o.horizon)live={s,o};
      return draw.apply(this,arguments);
    };
    function check(){
      const code=gl.getError();
      if(code||gl.isContextLost()||f()?._herr)throw Error(id+' WebGL 异常 '+code+' '+f()?._herr);
    }
    function render(validate=true){
      ctx.clearRect(0,0,frame.width,frame.height);live=null;
      if(f())f().last=performance.now();
      I.renderBack(ctx);I.renderFront(ctx);check();
      if(!validate)return;
      const o=live?.o;
      if(!o?.horizon?.info?.loaded||o.day!==o.horizon.solar.day||o.coast!==(id==='sea'?1:2))throw Error(id+' 时段或水景缺失');
    }
    function face(yaw,pitch,dist=0){
      S.fpDist=dist;
      Object.assign(f(),{aimT:-Infinity,_cam:null,_camT:null,camZ:null,eyeH:null,camD:0,last:performance.now(),fade:0,
        yaw,pitch,auto:null,swim:false,under:false,air:false,vz:0});
      f().keys.clear();
      for(let i=0;i<32;i++){f()._cam=null;D.cam();}
    }
    async function enter(name){
      id=name;
      light();
      Object.assign(S,{fpQ:'fine',fpDist:0,fpHands:true,fpMap:false});
      if(!await P.HORIZON.prepare(name).ready)throw Error(name+' 天幕未加载');
      if(!f())I.fpStart();
      I.travel(id);D.rebuild();
      f().keys.clear();f().auto=null;f().mx=f().my=null;
      for(let j=0;j<15;j++)D.tick(1/30);
      if(I.dest()!==id)throw Error('未抵达 '+id);
      opening={yaw:f().yaw,pitch:f().pitch,q:{...f().q}};
      face(opening.yaw,opening.pitch);
      render();await new Promise(resolve=>setTimeout(resolve,41));render();
      return {at:[f().q.u,f().q.v,f().q.z],yaw:opening.yaw,pitch:opening.pitch};
    }
    // 按游戏透视矩阵投影实测岸缘。比较同一视线两侧 0.12 格，记录分布供逐帧回看。
    function junction(data,o){
      const {eye,yaw,pitch,fov}=o.fp,wl=o.lake[3],gain=photo.height*.5/Math.tan((fov||1.15)/2);
      const values=[],cs=Math.cos(pitch),sn=Math.sin(pitch),up=(wl-eye[2])*1.155;
      for(let k=0;k<181;k++){
        const off=(k/180-.5)*1.37,dx=Math.cos(off+yaw),dy=Math.sin(off+yaw);
        let a=0,b=60;
        for(let j=0;j<16;j++){
          const t=(a+b)*.5;
          if(P.DEST.inside(eye[0]+dx*t,eye[1]+dy*t,0,id))a=t;
          else b=t;
        }
        const pixel=d=>{
          const fw=d*2.83*Math.cos(off),near=up*sn+fw*cs;
          const i=Math.floor(photo.width*.5+gain*d*2.83*Math.sin(off)/near);
          const j=Math.floor(photo.height*.5-gain*(up*cs-fw*sn)/near);
          return i<0||j<0||i>=photo.width||j>=photo.height?-1:(j*photo.width+i)*4;
        };
        const l=pixel(a-.12),r=pixel(a+.12);
        if(l<0||r<0||l===r)continue;
        values.push((Math.abs(data[l]-data[r])+Math.abs(data[l+1]-data[r+1])+Math.abs(data[l+2]-data[r+2]))/765);
      }
      values.sort((a,b)=>a-b);
      const q=t=>round(values[Math.floor(t*(values.length-1))]);
      return values.length?{samples:values.length,median:q(.5),p90:q(.9),max:q(1)}:null;
    }
    function snapshot(image,options={},direct=false){
      const {vw,vh,vx0,vy0}=I.rect();
      photo.width=direct?image.width:vw;photo.height=direct?image.height:vh;
      lens.drawImage(image,direct?0:-vx0,direct?0:-vy0);
      const {width:w,height:h}=photo,pixels=lens.getImageData(0,0,w,h).data;
      let valid=0,dark=0,clip=0,sum=0;
      for(let i=0;i<pixels.length;i+=4){
        if(!pixels[i+3])continue;
        valid++;
        const l=(pixels[i]*.27+pixels[i+1]*.613+pixels[i+2]*.117)/255;
        if(l<.014)dark++;
        if(l>.973)clip++;
        sum+=l;
      }
      if(valid<w*h*.035||dark>valid*.971||clip>valid*.953)throw Error(id+' 空白帧 '+[valid,dark,clip,w,h]);
      const stats={w,h,alpha:round(valid/(w*h)),black:round(dark/valid),white:round(clip/valid),luma:round(sum/valid)};
      if(options.fp){
        const {fp,coast,day,rain,horizon}=options;
        Object.assign(stats,{eye:fp.eye.map(round),yaw:round(fp.yaw),pitch:round(fp.pitch),third:round(fp.third||0),
          coast,day:round(day),rain:round(rain||0),hour:horizon.solar.hour,pixel:!!options.cel});
        if(direct&&fp.eye[2]>options.lake[3])stats.edge=junction(pixels,options);
      }
      return {stats,src:photo.toDataURL('image/jpeg',.951).split(',')[1]};
    }
    async function card(name){
      if(name==='iso'){
        I.fpStop(true);render(false);return snapshot(frame);
      }
      if(name==='atlas'){
        const plate=P.ATLAS.warm(id);
        if(!await plate.ready||!plate.loaded)throw Error('航图未准备好 '+id);
        D.mapToggle();render(false);
        if(!D.mapState())throw Error('大地图未展开');
        const shot=snapshot(frame);
        D.mapToggle();return shot;
      }
      if(name==='postcard'){
        S.fpHands=false;
        const [u,v,z,yaw,pitch]=id==='sea'?[25,33,8,-1.875,-.42]:[23,38,4,-1.34,-.17];
        Object.assign(f().q,{u,v,z,lv:1});
        face(yaw,pitch);
        f().camZ=z;
        render();render();
        const shot=snapshot(G.canvas(),live.o,true);
        Object.assign(f().q,opening.q);S.fpHands=true;
        return shot;
      }
      const third=name==='third'||name==='thirdDusk',pixel=name==='pixel';
      light(name==='thirdDusk'?17.58:12.6);
      S.fpQ=pixel?'pixel':'fine';
      S.fpMap=name==='mini';
      face(opening.yaw,opening.pitch,third?9:0);render();
      if(third&&live.o.fp.third<.6)throw Error(id+' 第三人称未拉开');
      if(pixel&&!live.o.cel)throw Error(id+' 像素模式未生效');
      const shot=snapshot(frame,live.o);
      S.fpMap=false;S.fpQ='fine';
      return shot;
    }
    function optics({pose,hour,weather,flat,clock=27.41}){
      light(hour,weather);S.fpHands=false;
      face(opening.yaw,opening.pitch);render();
      const [u,v,z,yaw,pitch]=pose;
      const o={...live.o,fp:{...live.o.fp,eye:[u,v,z],yaw,pitch,third:0},vm:null,beyond:null,time:clock,rips:[]};
      o.immersed=z<o.lake[3];
      if(flat)o.contactShadows=false;
      const image=draw.call(G,live.s,o);
      check();S.fpHands=true;
      return snapshot(image,o,true);
    }
    window.coastQA={enter,card,optics};
    return driver;
  },gpu);
  const report={size,driver,hash,poses:{},images:{}},notes=()=>fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2));
  for(const id of ids){
    report.poses[id]=await page.evaluate(id=>window.coastQA.enter(id),id);
    const shot=async(name,scene=null)=>{
      const start=performance.now();
      const {src,stats}=await page.evaluate(({name,scene})=>scene?window.coastQA.optics(scene):window.coastQA.card(name),{name,scene});
      const key=id+'-'+name;
      const bytes=Buffer.from(src,'base64');
      assert(bytes.length>=1800,key+' 图像过小');
      fs.writeFileSync(path.join(dir,key+'.jpg'),bytes);
      report.images[key]={...stats,bytes:bytes.length,captureMs:Math.round(performance.now()-start)};
      notes();console.error(key,stats.w,stats.h,stats.luma,stats.white,stats.edge?.median||'');
    };
    if(groups.includes('tour'))for(const name of ['first','third','thirdDusk','pixel'])await shot(name);
    if(groups.includes('chart'))for(const name of ['mini','atlas','postcard'])await shot(name);
    const probes=id==='sea'?{
      gate:[27.196,37.679,8.45,1.890947,-.165],shoal:[26,42.8,8.45,1.049,-.246],
      bank:[18,18,8.1,-2.336,-.52],rise:[26,10,2.3,-1.571,-.29],
      crossing:[24.25,12.24,7.1,-1.65,-.22],ledge:[44,32,.2,.15,-.12],
      arch:[9.6806,9.68946,-3.6411,-1.64784,-.083],window:[9,10,-3.14,-2.288,.47],
      shelf:[6.3,17.1,-2.38,-2.38,-.03],flora:[19.49,36.38,4.15,-2.345,-.54]
    }:{
      bank:[28,17,7.6,-1.57,-.52],rise:[24,12,3.2,-1.58,-.46],
      crossing:[26.32,11.4,7.1,-1.51,-.22],ledge:[22,4.61,.241,-1.87,-.11],
      arch:[25.84972,5.18315,-1.60685,-1.76389,-.083],window:[24.75,5.16,-2.21,-1.313,.4],
      shelf:[34.41,17.11,6.3,-1.47,-.27],flora:[30.8,37.12,4.91,-1.41,-.513]
    };
    if(groups.includes('water')){
      for(const [name,pose]of Object.entries(probes))await shot(name,{pose});
      await shot('plain',{pose:probes.bank,flat:true});
      await shot('crest',{pose:probes.bank,clock:29.17});
    }
    if(groups.includes('weather')){
      for(const [name,hour,weather]of [['dawn',6.19],['dusk',17.81],['night',22.26],['fog',8,'fog'],['rain',10.4,'rain'],['storm',13.12,'storm']]){
        await shot(name,{pose:probes.bank,hour,weather});
      }
    }
    if(groups.includes('tour'))await shot('iso');
  }
  notes();
  return {driver,size,shots:Object.keys(report.images).length,dir};
}
runPlaytest(main,{viewport:{width,height},nativeGPU:gpu,setup}).catch(error=>{console.error(error);process.exitCode=1;});
