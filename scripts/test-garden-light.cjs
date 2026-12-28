// node scripts/test-garden-light.cjs <目录> [day|rain|night|snow] [宽度] [garden|coffee]
// 检查建筑固定观察位、仰看屋架及收进水晶球。真实路程、教学和门见 test-country-threshold。
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const dir=path.resolve(process.argv[2]),weather=process.argv[3]||'day',width=Number(process.argv[4])||1088;
const site=process.argv[5]||'garden';
if(!['garden','coffee'].includes(site))throw Error('未知工坊 '+site);
fs.mkdirSync(dir,{recursive:true});
runPlaytest(async page=>{
  await page.exposeFunction('gardenPic',(id,body)=>{
    if(!/^[a-z0-9-]+$/.test(id))throw Error(id);
    fs.writeFileSync(path.join(dir,id+'.png'),Buffer.from(body,'base64'));
  });
  const result=await page.evaluate(async ({weather,site})=>{
    const {isle:I,g3:g,G,env,JOURNEY:J,DEST:Z}=PP,S=G.save.settings,D=I.fpDebug;
    const e=env.get(),night=weather==='night',snow=weather==='snow',rain=weather==='rain';
    const sky={...e,season:snow?'winter':'spring',fx:{wind:.26,rain:rain?.831:0,snow:snow?.84:0},
      time:{...e.time,hour:night?22.8:11.57,light:night?.13:1,phase:night?'night':'day'}};
    env.get=env.at=()=>sky;PP.season=()=>sky.season;
    Object.assign(S,{fpFull:true,fpQ:'fine',fpAdaptive:false,fpKeysHide:true,fpMouse:false,fpHands:true,
      islePix:false,isleBg:true,fpDist:0,fpFov:76});
    if(!g.init()||!J.enter(true)||!await g.fullWorld())throw Error('展开失败');
    if(site==='garden'&&(rain||snow))PP.econ.E().farm=['tomato','carrot','cabbage','pumpkin','tulip','corn']
      .map((crop,i)=>({crop,water:i%3,t0:Date.now()-[9900,1226000,86400000][i%3]}));
    await PP.HORIZON.prepare(site).ready;I.travel(site);D.rebuild();D.nav();
    const f=I.fpState(),stage=document.getElementById('stage'),ctx=stage.getContext('2d'),l=Z.landmark(site);
    const gl=g.canvas().getContext('webgl2'),info=gl.getExtension('WEBGL_debug_renderer_info');
    const driver=info&&gl.getParameter(info.UNMASKED_RENDERER_WEBGL);
    if(!driver||/swiftshader|llvmpipe/i.test(driver))throw Error('缺少硬件加速 '+driver);
    const shots=[];
    const draw=()=>{
      f.last=performance.now();f.mx=f.my=null;
      ctx.clearRect(0,0,stage.width,stage.height);I.renderBack(ctx);I.renderFront(ctx);
      if(f._herr||gl.isContextLost()||gl.getError())throw Error(f._herr||'渲染失败');
    };
    const take=async key=>{
      draw();draw();draw();
      shots.push({key,q:{...f.q},yaw:f.yaw,pitch:f.pitch,planet:S.planetView,hit:D.hot()?.pk});
      await window.gardenPic(key,stage.toDataURL().split(',')[1]);
    };
    const stand=async(key,x,y,a,b,h,pitch)=>{
      let u=l.u+x,v=l.v+y,z=D.surf(u,v,Z.surfZ(site,u,v)+1.41).z,delta=0;
      if(site==='coffee'){
        for(let radius=.101;radius<1.54&&(!Number.isFinite(z)||D.bodyHits(u,v,z+.11,7.64));radius+=.101){
          for(let j=0;j<14;j++){
            const du=radius*Math.cos(j*Math.PI/7),dv=radius*Math.sin(j*Math.PI/7);
            const p=l.u+x+du,q=l.v+y+dv,w=D.surf(p,q,Z.surfZ(site,p,q)+1.36).z;
            if(Number.isFinite(w)&&!D.bodyHits(p,q,w+.11,7.64)){
              delta=radius;u=p;v=q;z=w;x+=du;y+=dv;break;
            }
          }
        }
      }
      if(!Number.isFinite(z)||D.bodyHits(u,v,z+.11,7.64))throw Error('立足点碰撞 '+JSON.stringify({key,u,v,z}));
      Object.assign(f.q,{u,v,z,lv:1});
      Object.assign(f,{yaw:Math.atan2(b-y,a-x),pitch:pitch??Math.atan2(h-5.76,2.45*Math.hypot(b-y,a-x)),
        mapGoal:null,swim:false,air:false,vz:0,camZ:null,eyeH:null,auto:null,waitPick:null,
        _cam:null,_camT:null,aimT:-Infinity,aim:null,fade:0});
      await take(key);shots.at(-1).delta=delta;
    };
    await stand('path',-4.36,7.167,0,0,9.46);
    await stand('front',0,9.77,0,0,8.14);
    await stand('east',6.11,5.71,0,-1,8.5);
    if(site==='coffee'){
      await stand('tall',-2.3,11.79,0,0,11.24);
      await stand('west',-8.24,4.716,-4.17,.37,8.56);
      await stand('arch',0,5.62,0,0,8.12);
      await stand('apron',.092,6.616,0,3.44,10.08);
      await stand('plaque',2.316,6.562,2.996,4.77,11.6);
      await stand('cups',0,-.576,0,-2.02,4.593);
      await stand('hatch',-1.121,1.239,-3.251,.432,6.576);
      await stand('pipe',-.336,.427,-2.672,-1.078,10.735);
      await stand('drum',-6.961,-1.674,-4.17,-.903,4.98);
      await stand('loft',-6.989,-5.192,-1.046,-.243,15.46);
    }else{
      await stand('west',-6.4,3.31,0,-.54,8.6);
      await stand('arch',0,5.62,0,0,8.12);
      await stand('apron',.092,6.616,0,3.44,10.08);
      await stand('seed',0,.67,0,-2.62,5.51);
      await stand('roof',0,1.02,.45,-.63,13,.924);
      await stand('bed',.17,-.35,2.88,-1.26,3.81);
      await stand('cistern',.34,-.21,2.91,1.49,3.11);
      await stand('bench',-1.309,-.341,-2.851,-.384,4.61);
    }
    await stand('return',0,-.41,0,5,5.33);
    await stand('approach',-4.36,7.167,0,0,9.46);
    const settle=async target=>{
      const at=performance.now();
      do{
        draw();await new Promise(resolve=>setTimeout(resolve,36));
        if(performance.now()-at>8200)throw Error('转换超时');
      }while(!!S.planetView!==target||PP.WORLD_WINDOW.transition());
    };
    J.planet();await settle(true);await take('crystal');
    J.expand();await settle(false);await take('expand');
    if(I.dest()!==site||Math.hypot(f.q.u-l.u+4.36,f.q.v-l.v-7.167)>.01)throw Error('水晶球改动地点');
    await PP.ATLAS.warm(site,1).ready;
    D.mapToggle();D.mapRender(ctx,stage.width,stage.height);
    const links=D.mapState()?.links?.length;
    if(!links)throw Error('工坊地图没有显示');
    await window.gardenPic('map',stage.toDataURL().split(',')[1]);D.mapToggle();
    const plots=PP.COUNTRY.sites(site).filter(s=>s.kind==='plot').map(s=>PP.COUNTRY.state(s)?.stage??null);
    if(site==='garden'&&(snow||rain)&&plots.includes(null))throw Error('菜苗档未生效 '+plots);
    return {driver,site,weather,count:D.cpu().p.length/9,shots,plots,links};
  },{weather,site});
  fs.writeFileSync(path.join(dir,'shots.json'),JSON.stringify(result,null,2));
  return {driver:result.driver,weather,frames:result.shots.length,count:result.count};
},{nativeGPU:true,viewport:{width,height:Math.round(width*.621)+46},async setup(page){
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;let seed=2583;
    Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);});
}}).catch(e=>{console.error(e);process.exitCode=1;});
