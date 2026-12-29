// node scripts/test-lake-swim.cjs OUT [summer] [day] [--detail] [--sign] [--visitors]
// 由地图到南岸后只给移动、游深、转向输入。脚步用定长时间步，游鱼按实机时钟运动，角色从未移入拍摄坐标。
'use strict';
const fs=require('node:fs'),path=require('node:path'),{runPlaytest}=require('./playtest-browser.cjs');
const [out,season='summer',phase='day']=process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
const ledger={season,phase,frames:[]};
const save=()=>fs.writeFileSync(path.join(out,'swim.json'),JSON.stringify(ledger,null,2)+'\n');
runPlaytest(async page=>{
 const trip=await page.evaluate(async({season,phase,detail,sign,visitors})=>{
  const P=PP,I=P.isle,D=I.fpDebug,id='lake',G=P.g3;
  if(!G.init())throw Error('WebGL2');
  const env=P.env.get(),hr=({day:11.17,night:22.41,dawn:6.445,dusk:17.987})[phase];
  P.season=()=>season;P.env.get=()=>({...env,season,time:{...env.time,phase,hour:hr,minutes:Math.floor(hr*60),
    light:phase==='day'?1:phase==='night'?.1:.51,rise:6,set:18.15},fx:{wind:.11}});
  Object.assign(P.G.save.settings,{fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,fpQ:'fine',fpAdaptive:false,
    sound:false,quiet:true,islePix:false,seasonFix:season,worldHigh:false,fpDist:0,fpFov:76,fpSpeed:1,fpAutoJump:false});
  P.setView('isle');I.sync();I.fpStart();
  const f=I.fpState(),c=document.createElement('canvas'),map=document.createElement('canvas');
  c.width=P.G.W;c.height=P.G.H;map.width=1104;map.height=714;
  const ctx=c.getContext('2d'),gl=G.canvas().getContext('webgl2'),env2=gl.getExtension('WEBGL_debug_renderer_info');
  const device=gl.getParameter(env2.UNMASKED_RENDERER_WEBGL);
  await Promise.all([P.HORIZON.prepare(id).ready,P.ATLAS.warm(id,1).ready]);
  I.travel(id);D.rebuild();D.nav();if(!await G.fullWorld())throw Error('完整着色不可用');
  f.keys.clear();f.freeMouse=false;f.mx=f.my=null;
  for(let i=0;i<18;i++)D.tick(1/30);
  const snapshot=P.WATERSHED.create(17439,1968421);P.G.save.econ.metro.watershed=snapshot;
  // 先由 test-lake-visitors 找到自然出现的暖春日，再以该日同一水况返回。这里不注入鱼、移动鱼或改存量。
  if(visitors){
    if(season!=='spring'||!['day','dawn'].includes(phase))throw Error('访客测试请用 spring day 或 spring dawn');
    (P.G.save.econ.metro.day||={}).date=20260302;
  }
  const menu=()=>{D.mapRender(map.getContext('2d'),map.width,map.height);return D.mapState();};
  if(!D.mapState())D.mapToggle();
  const name='南岸芦汀';
  let m=menu();
  for(let i=0;i<m.pages&&!m.links.find(item=>item.p.t===name);i++){
    const n=m.controls.find(a=>a[4]==='next');D.mapClick(n[0]+n[2]/2,n[1]+n[3]/2);m=menu();
  }
  const b=m.links.find(item=>item.p.t===name);if(!b)throw Error('岸位未标注');
  D.mapClick(b.x+b.w/2,b.y+b.h/2);
  let go=0;
  while((f.auto||f.mapGoal)&&go++<2400)D.tick(1/30);
  if(f.auto||f.mapGoal||!f.bankAim?.shore)throw Error('地图到岸失败');
  const q=f.q,r=n=>+n.toFixed(5),loc=()=>[q.u,q.v,q.z].map(r),from=loc();
  let t=0,swum=0,dove=0,hits=0,stuck=0;
  const tick=()=>{
    D.tick(1/60);t++;
    if(f.swim){swum++;if(D.bodyHits(q.u,q.v,q.z))hits++;if(f.under)dove++;}
  };
  let fishes=[];
  const old=P.AQUA.ambient;
  P.AQUA.ambient=function(m,g,id,x,y,z,a,len,pose){
    if(P.FISHDEX.BY[id]||id==='snail')fishes.push([id,r(x),r(y),r(z),r(len*45)]);
    return old.apply(this,arguments);
  };
  const photo=async(name,yaw,pitch)=>{
    if(yaw!=null){
      const start=f.yaw,tilt=f.pitch,turn=Math.atan2(Math.sin(yaw-f.yaw),Math.cos(yaw-f.yaw)),n=Math.ceil(21*Math.abs(turn))+12;
      for(let i=1;i<=n;i++){f.yaw=start+turn*i/n;f.pitch=tilt+(pitch-tilt)*i/n;tick();}
    }
    fishes=[];f.last=performance.now();f._cam=null;
    ctx.clearRect(0,0,c.width,c.height);I.renderBack(ctx);I.renderFront(ctx);
    if(f._herr||gl.isContextLost()||gl.getError())throw Error(f._herr?.message||'绘制失败');
    const cam=D.cam(),record={name,t,q:loc(),swim:f.swim,under:f.under,bed:P.DEST.bed(id,q.u,q.v),
       eye:cam.eye,yaw:cam.yaw,pitch:cam.pitch,fov:cam.fov,fishes};
    await window.catchPhoto(record,c.toDataURL('image/jpeg',.938).split(',')[1]);
  };
  const face=async (species,name=species)=>{
    const a=fishes.find(x=>x[0]===species);
    if(!a)throw Error('当前时段未看见 '+species);
    const dx=a[1]-q.u,dy=a[2]-q.v,d=Math.hypot(dx,dy);
    await photo(name,Math.atan2(dy,dx),Math.atan2(a[3]-q.z-.75,Math.max(.4,d-.603)*2.83/1.155));
    if(!fishes.some(x=>x[0]===species))throw Error('转向后丢失 '+species);
  };
  async function walk(u,v,z,limit=430){
    let blocked=0;
    for(let k=0;k<limit;k++){
      const x=q.u,y=q.v,dist=Math.hypot(u-x,v-y);
      if(dist<.056)break;
      f.yaw=Math.atan2(v-y,u-x);f.pitch=-.23;
      f.keys.add('f');
      if(f.swim&&q.z>z+.05)f.keys.add('sink');else f.keys.delete('sink');
      if(f.swim&&q.z<z-.09)f.keys.add('up');else f.keys.delete('up');
      tick();
      if(Math.hypot(q.u-x,q.v-y)<.0001)blocked++;else blocked=0;
      if(blocked>35){stuck++;break;}
    }
    f.keys.clear();
    for(let k=0;k<56&&f.swim&&Math.abs(q.z-z)>.07;k++){
      f.keys.add(q.z>z?'sink':'up');tick();f.keys.clear();
    }
  }
  await photo('pier',-.982,-.07);
  await walk(24.03,26.48,-1.33);
  await photo('sedge',-2.94,-.27);
  await walk(23.28,24.88,-5.46);
  await photo('fry',.521,-.572);
  await walk(23.11,22.08,-6.74);
  await photo('whitestone',-.085,-.446);
  if(detail){
    await photo('foothold',.133,-.595);
    await photo('pebble',1.09,-.837);
    await photo('shell',2.439,-.69);
    await photo('side',.456,-.877);
  }
  await walk(24.26,20.31,-5.06);
  await photo('shrimp',-.084,-.217);
  await walk(21.62,19.07,-8.17);
  await photo('claw',3.03,-.367);
  if(visitors){
    await walk(21.63,19.112,-10.335);
    await face('loach');
    await walk(21.62,19.07,-8.17);
  }
  if(detail){
    await walk(21.639,19.077,-10.464);
    await photo('burrow',2.707,-.758);
    await photo('quiet',.092,-.409);
    await walk(19.55,19.776,-9.474);
    await photo('prawn',3.184,-.808);
    await walk(21.62,19.07,-8.17);
  }
  await walk(19.78,17.11,-9.16);
  await photo('brook',-1.659,-.078);
  await walk(19.5,14.25,-7.33);
  await photo('channel',-1.433,-.231);
  if(visitors){
    const fish=phase==='dawn'?'goldcarp':'mandarin';
    await face(fish);
    await walk(23.353,14.387,-6.66);
    await face(fish,fish+'-east');
    if(phase==='day'){
      await walk(28.692,12.504,-3.68);
      await face('sakura');
      await walk(31.186,12.55,-3.84);
      await face('sakura','sakura-east');
      await walk(23.353,14.387,-6.66);
    }
    await walk(19.5,14.25,-7.33);
  }
  await walk(21.92,19.6,-3.5);await walk(23.05,24.53,-.48);
  await photo('return',.982,-.01);
  await walk(23.68,29.616,.15);
  await photo('exit',.27,-.05);
  if(sign){
    await photo('distant',-.254,.324);
    await walk(29.1,30.6,0);await photo('awning',-.694,.545);
    await walk(32.96,30.107,0);await photo('maker',-1.538,.951);
    await walk(35.401,30.363,0);await photo('tail',-2.23,.709);
  }
  P.AQUA.ambient=old;
  return {device,go,t,swum,dove,hits,stuck,from,to:loc(),dry:!f.swim&&!f.air,identity:P.G.save.econ.metro.watershed===snapshot};
 },{season,phase,detail:process.argv.includes('--detail'),sign:process.argv.includes('--sign'),visitors:process.argv.includes('--visitors')});
 ledger.trip=trip;save();
 if(!trip.swum||!trip.dove||trip.hits||!trip.dry||trip.stuck)throw Error('涉水未过 '+JSON.stringify(trip));
 return trip;
},{viewport:{width:1016,height:662},nativeGPU:process.env.DESKTOPIA_GPU==='1',async setup(page){
 page.setDefaultTimeout(120000);
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;let seed=91328;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);});
 await page.exposeFunction('catchPhoto',(row,jpg)=>{ledger.frames.push(row);save();fs.writeFileSync(path.join(out,row.name+'.jpg'),Buffer.from(jpg,'base64'));});
}}).catch(e=>{console.error(e);process.exitCode=1;});
