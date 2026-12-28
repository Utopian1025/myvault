// node scripts/test-country-seasons-gpu.cjs [目录] [orchard,garden,...] [summer,...]
// 独立档、同机位、强制核实硬件 WebGL。镜头检查和实际跑图分开，跑图用 test-country-art 和 test-coffee-garden。
'use strict';
const path=require('node:path'),fs=require('node:fs');
const {runPlaytest}=require('./playtest-browser.cjs');
if(process.env.DESKTOPIA_GPU!=='1')throw Error('请在硬件加速环境下启用 DESKTOPIA_GPU=1');
const out=process.argv[2]&&path.resolve(process.argv[2]);
if(out)fs.mkdirSync(out,{recursive:true});
const ids=(process.argv[3]||'orchard,garden,farm,pasture,coffee').split(',');
const seasons=(process.argv[4]||'summer,spring,autumn,winter').split(',');
runPlaytest(async page=>{
  await page.exposeFunction('saveCountryPhoto',(key,data)=>{
    if(!/^[a-z0-9-]+$/.test(key))throw Error('机位名错误');
    if(out)fs.writeFileSync(path.join(out,key+'.webp'),Buffer.from(data,'base64'));
  });
  const report=await page.evaluate(async({ids,seasons,photos})=>{
    // 四季由下方显式指定。一次验收内固定生态时钟，避免把渲染十余帧间的家畜饮水算到六畦灌溉。
    // 画面、操作与动作采样继续使用 performance.now()，另核灌溉账，必须正好是六份。
    const startAt=Date.now();Date.now=()=>startAt;
    const {g3,env,isle:I,COUNTRY:C,econ:EC,CIV}=PP,D=I.fpDebug,report=[];
    if(!g3.init())throw Error('无法启用 WebGL');
    const gl=g3.canvas().getContext('webgl2'),info=gl.getExtension('WEBGL_debug_renderer_info');
    const adapter=info&&gl.getParameter(info.UNMASKED_RENDERER_WEBGL);
    if(!adapter||/swiftshader|llvmpipe|WARP|basic render|software/i.test(adapter))throw Error('不能确认独显或集显 '+adapter);
    console.log('PLAYTEST '+adapter);
    let season='summer',phase='day';
    const e=env.get();
    PP.season=()=>season;
    env.get=()=>({...e,time:{...e.time,phase},fx:{}});
    const S=PP.G.save.settings;
    Object.assign(S,{fpKeysHide:true,fpHands:false,fpFull:true,fpMouse:false,isleBg:true,fpQ:'fine',islePix:false,fpMap:false,fpDist:0});
    PP.setView('isle');I.sync();I.fpStart();
    const f=I.fpState(),canvas=document.createElement('canvas');canvas.width=PP.G.W;canvas.height=PP.G.H;
    const ctx=canvas.getContext('2d');
    const draw=()=>{
      ctx.clearRect(0,0,canvas.width,canvas.height);f.last=performance.now();I.renderBack(ctx);I.renderFront(ctx);
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
      if(gl.getError()||gl.isContextLost()||f._herr)throw Error('渲染异常 '+f._herr);
    };
    const photograph=async name=>{
      if(!photos)return;
      const frame=document.createElement('canvas'),source=g3.canvas();
      frame.width=source.width;frame.height=source.height;
      const c=frame.getContext('2d');
      c.drawImage(source,0,0);
      const data=frame.toDataURL('image/webp',.947).split(',')[1];
      if(data.length<4200)throw Error('空截图 '+name);
      await window.saveCountryPhoto(name,data);
    };
    const views={
      orchard:[[18.1,37,2,-1.37,-.11],[20.7,29.75,.66,-Math.PI*.5,.149],[16.82,34.64,.68,-2.957,.196],
        [12.8,27.45,.66,-Math.PI*.5,.169],[27.82,32.88,5.2,-2.726,-.167]],
      garden:[[21.6,33.1,4.9,-1.69,-.37],[16.81,32.43,1.08,-1.57,-.189],[13.74,29.46,.68,-1.573,-.582],
        [12.61,35.29,.66,-1.636,-.552],[17.13,26,6.14,-1.77,-.674]],
      farm:[[20,39,2.3,-1.12,-.06],[15.51,35.51,.69,-2.356,-.489],[19.17,31.18,.62,-2.626,-.23]],
      pasture:[[23,38.9,1,-1.29,-.2],[16.1,27.8,.68,-1.913,-.443],[23.01,29.59,.68,-2.161,-.559]],
      coffee:[[22.7,39,2,-1.26,-.16],[15.93,28.84,1.34,-1.57,-.31],[13.2,34.8,.68,-1.57,-.487],
        [13.5,24,1.07,-1.95,-.429]]
    };
    const aim=([u,v,z,yaw,pitch])=>{
      Object.assign(f.q,{u,v,z,lv:1});
      Object.assign(f,{yaw,pitch,camZ:z,camD:0,vz:0,air:false,swim:false,fade:0,auto:null,_cam:null,_camT:null,
        mapGoal:null,aimT:-Infinity,aim:null,safe:{...f.q},okUV:[u,v]});
      draw();draw();
    };
    for(const target of seasons)for(const id of ids){
      season=target;phase='day';
      const key=id+'-'+season,E=EC.E();
      if(id==='garden')E.farm=['tomato','carrot','cabbage','pumpkin','tulip','corn'].map(crop=>({crop,water:2,t0:Date.now()-86400000}));
      if(id==='orchard'){
        E.country={};
        const delay={spring:1.5,summer:15,autumn:15,winter:.11}[target];
        for(let j=0;j<3;j++)E.country[7120+j]=Date.now()-delay*3600000;
      }
      if(!await PP.HORIZON.prepare(id).ready)throw Error('远景缺失 '+id);
      I.travel(id);
      if(I.dest()!==id)throw Error('未到目的地 '+id);
      const count=target==='summer'?views[id].length:2;
      const times=[];
      for(let i=0;i<count;i++){
        aim(views[id][i]);const start=performance.now();draw();
        times.push(+(performance.now()-start).toFixed(1));await photograph(key+'-'+i);
      }
      if(target==='winter'||(id==='coffee'&&target==='summer')){
        phase='night';aim(views[id][0]);await photograph(key+'-night');phase='day';
      }
      const triangles=D.cpu().p.length/9;
      if(triangles<20000||triangles>240000)throw Error(key+' 三角面 '+triangles);
      const rec={key,triangles,times};
      if(id==='garden'&&target==='summer'){
        D.rebuild();D.nav();
        for(let frame=0;frame<15;frame++)D.tick(1/30);
        E.farm=['tomato','carrot','cabbage','pumpkin','tulip','corn'].map(crop=>({crop,water:0,t0:Date.now()-9000}));
        PP.worldTime.flush(); // 先补齐进入测试页到固定时刻前的用水
        CIV.st().water=160;const before=CIV.st().water,used=CIV.st().bedBudget?.irrigation||0,s=C.byPk(id,7116);
        // 远处构图能看到水泵，但离现在的实体握杆位太远。用实际抓握位置测试。
        const stand=PP.COUNTRY3D.leverStand(s),z=PP.DEST.surfZ(id,stand.u,stand.v);
        const operate=[stand.u,stand.v,z,stand.yaw,-1.002];
        aim(operate);
        if(D.hot()?.site!==s||D.fpRange(D.hot()))throw Error('未瞄准灌溉水泵 '+D.hot()?.pk);
        S.fpHands=true;
        D.use();
        const w=f.work;
        if(w?.verb!=='pump')throw Error('未开始灌溉 '+JSON.stringify({action:C.action(s),stance:stand}));
        w.t0=performance.now()-w.dur*.453;draw();await photograph(key+'-working');
        S.fpDist=f.camD=5;
        w.t0=performance.now()-w.dur*.55;draw();draw();await photograph(key+'-flow');
        if(f.work!==w)throw Error('灌溉中途退出 '+JSON.stringify({q:f.q,stand,fp:I.fpState()===f,hot:w.site.pk,yaw:f.yaw}));
        w.t0=performance.now()-w.dur-100;D.tick(1/30);
        S.fpDist=f.camD=0;S.fpHands=false;
        rec.amount=before-CIV.st().water;
        rec.irrigation=CIV.st().bedBudget.irrigation-used;
        if(rec.amount!==6*CIV.waterCost()||rec.irrigation!==rec.amount||!E.farm.every(x=>x.water===1))throw Error('灌溉数量错误 '+JSON.stringify({rec,stand,action:C.action(s),q:f.q,work:f.work?.verb,fp:I.fpState()===f,yaw:f.yaw}));
      }
      report.push(rec);console.log('PLAYTEST '+JSON.stringify(rec));
    }
    return {adapter,report};
  },{ids,seasons,photos:!!out});
  if(out)fs.writeFileSync(path.join(out,'measure.json'),JSON.stringify(report,null,2));
  return report;
},{nativeGPU:true,viewport:{width:960,height:623},setup:page=>page.addInitScript(()=>{
  window.requestAnimationFrame=()=>0;
  let seed=1431;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
})}).catch(e=>{console.error(e);process.exitCode=1;});
