// 真正的窗口视角、视线拾取和 E 键。先到手轮，再换到拱窗看连杆。
// node scripts/test-thermoscope.cjs <目录> [day|night] [--baseline] [--probe] [--species=cat] [--square]
'use strict';
const path=require('node:path'),fs=require('node:fs');
const {runPlaytest}=require('./playtest-browser.cjs');
const [out,hour='day']=process.argv.slice(2),baseline=process.argv.includes('--baseline');
if(!out)throw Error('缺证据目录');
fs.mkdirSync(out,{recursive:true});
async function run(page){
  let report;
  try{report=await page.evaluate(async({hour,baseline,probe,species})=>{
    const P=PP,G=P.G,S=G.save.settings,I=P.isle,D=I.fpDebug,F=P.FORT;
    const check=(x,k)=>{if(!x)throw Error(k);};
    const env=P.env.get(),night=hour==='night',h=night?23:13;
    G.save.flags.journalWelcome=1;
    P.noWarm=true;
    P.env.get=()=>({...env,time:{...env.time,phase:hour,hour:h,light:night?.07:1,minutes:h*60,season:'spring'},
      fx:{...env.fx,wind:.18,dark:0,cloud:.2,rain:0,snow:0,storm:false}});
    P.season=()=>'spring';
    Object.assign(S,{islePix:false,fpHands:true,fpDist:0,fpSpeed:1,fpQ:'fine',fpFull:true,fpMouse:false,
      pet3d:true,reduceMotion:false,fpKeysHide:true});
    check(P.g3.init()&&await P.g3.fullWorld(),'WebGL');
    P.setView('isle');I.sync();I.fpStart();D.rebuild();
    const [u,v]=F.RM.green.c,t=F.RM.green.deg*Math.PI/180,c=Math.cos(t),s=Math.sin(t);
    const local=(x,y)=>[u+c*x-s*y,v+s*x+c*y];
    const f=I.fpState(),e=P.econ.E(),arr=[],photos={},positions={};
    if(species){
      const coat=P.SPECIES[species].coats[0],adopted=P.Pet.create(species,coat,'试穿');
      f.p.d.species=species;f.p.d.coat=coat;f.p.pal=adopted.pal;
    }
    const raw=F.dyn,observed=[];
    let time=performance.now();
    Object.defineProperty(performance,'now',{configurable:true,value:()=>time});
    F.dyn=o=>{observed.push(o.thermostat);return raw(o);};
    const cv=document.createElement('canvas');cv.width=G.W;cv.height=G.H;
    const g=cv.getContext('2d'),target=document.createElement('canvas');
    let rawView;
    window.__heatFailure=()=>({frame:cv.toDataURL('image/jpeg',.93).split(',')[1],images:photos});
    const hot=D.hotFromId(165),at=hot?.pr?.at;
    check(at,'阀门没有站位');
    function stand([x,y],reach=true){
      const {z}=D.surf(x,y,.81);
      check(Math.abs(z)<.72&&!D.blocked(x,y,z),'无站位 '+[x,y,z]);
      Object.assign(f.q,{u:x,v:y,z,lv:1});
      f.keys.clear();
      Object.assign(f,{air:false,swim:false,under:false,crouch:false,crouchT:false,auto:null,pose:null,
        safe:{...f.q},vz:0,okUV:[x,y,z],stuckT:0,camD:0,camZ:null,shoulder:null});
      if(reach)check(!D.fpRange(hot),'超出阀门范围 '+x+' '+y);
    }
    function aim([a,b],h){
      f.yaw=Math.atan2(b-f.q.v,a-f.q.u);
      const eye=P.PROTAGONIST.eyeLevel(f.p);
      f.pitch=Math.atan2((h-f.q.z-eye)*1.155/2.83,Math.max(.2,Math.hypot(a-f.q.u,b-f.q.v)-.324));
      Object.assign(f,{eyeH:null,_cam:null,aimT:-Infinity});
    }
    const frame=(name='',dt=0,pick=false)=>{
      time+=dt;f.last=time-Math.min(50,dt);rawView=null;
      g.clearRect(0,0,cv.width,cv.height);I.renderBack(g);
      if(!name.startsWith('probe-'))I.renderFront(g);
      const gl=P.g3.canvas().getContext('webgl2');
      check(!gl.getError()&&!f._herr,name+' '+f._herr);
      if(f.heating?.grip===1){
        check(f._hero?.heating&&f._hero.heating.gap<.006,name+' 真抓握偏离 '+JSON.stringify(f._hero?.heating));
        check(Math.abs(f._hero.heating.setting-observed.at(-1))<.0001,'手柄与温度不同步');
      }
      if(pick){
        const got=D.hot();
        check(got?.pr?.id===165,name+' 视线命中 '+got?.pr?.id);
      }
      if(name){
        const l=I.rect();target.width=l.vw;target.height=l.vh;
        const bg=target.getContext('2d');
        // 只有检查接缝的外置机位取游戏渲染层。正常走路和伸手保留状态、准星和中文提示。
        if(name.startsWith('probe-')){
          check(rawView,'外置机位未生效 '+name);
          const src=P.g3.canvas(),[w,h]=rawView;
          bg.drawImage(src,0,src.height-h,w,h,0,0,target.width,target.height);
        }else bg.drawImage(cv,-l.vx0,-l.vy0);
        photos[name]=target.toDataURL('image/png').split(',')[1];
        positions[name]={...f.q,yaw:f.yaw,pitch:f.pitch,setting:observed.at(-1),temp:e.gh.temp,
          actor:!baseline&&f._hero&&P.PROTAGONIST.report(f._hero),at:time,
          cam:f._cam&&{eye:f._cam.eye,yaw:f._cam.yaw,pitch:f._cam.pitch,third:f._cam.third},heating:f.heating};
      }
      return observed.at(-1);
    };
    const equalBody=(old,tag)=>{
      const pose=P.PROTAGONIST.report(f._hero);
      for(const k of ['origin','feet','paws','eye','mouth']){
        const gap=Math.max(...old[k].flat().map((n,i)=>Math.abs(n-pose[k].flat()[i])));
        check(gap<.001,tag+' 切镜改变 '+k+' '+gap);
      }
    };
    const views=tag=>{
      const old=P.PROTAGONIST.report(f._hero),saved=f.bankAim,dir=f.yaw;
      const view=(name,d,a)=>{
        S.fpDist=d;
        Object.assign(f,{camD:d,shoulder:null,orbit:a?{yaw:dir+a,pitch:-.152}:null,_cam:null,_camT:null});
        if(!a)f.bankAim=saved;
        frame(name);
        equalBody(old,name);
      };
      view(tag+'-follow',4.722);
      view(tag+'-right',3.226,-1.226);
      view(tag+'-left',3.226,1.226);
      view('',0);
    };
    const key=(reverse=false)=>{
      for(const type of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(type,{code:'KeyE',key:'e',cancelable:true,shiftKey:reverse}));
      check(!document.querySelector('[data-ghtemp]'),'拨动时遮住了阀门');
      check(f.wheel,'未进入调温动作 '+time+' '+D.hot()?.pr?.id+' '+JSON.stringify(f.q));
    };
    const approx=(x,b,k='')=>check(Math.abs(x-b)<.012,'指针应在 '+b+' 实为 '+x+' '+k);
    const waitFor=(test,name)=>{
      for(let i=0;i<80&&!test();i++)frame('',40);
      check(test(),name+' 超时 '+JSON.stringify([!!f.wheel,f.p.anim,f.q,f.wheel?.end,f.heating?.reach,e.gh.temp]));
    };
    P.LIFE.setTemp('mild');
    stand(local(.6,-1.93));aim(local(.6,-4.54),4.49);
    frame('',40);frame('first-map',40,!baseline);
    // 本脚本用同一事件循环模拟数秒行动。也保留点开时的第一帧，再等一轮实际图源解码，
    // 防止把整个实验拍成首帧小图。游戏循环、按键和图形状态均未被替换。
    const atlas=P.ATLAS.warm(null,1);
    check(await atlas.ready&&atlas.im.naturalWidth>=992,'温室地图没有进入精细层');
    frame('both',0,!baseline);
    const door=Math.atan2(40.4-v,24-u);
    const vent=(name,dt)=>{aim([u+5*Math.cos(door+Math.PI*.55),v+5*Math.sin(door+Math.PI*.55)],8.37);frame(name,dt);};
    vent('inside',20);
    if(!baseline){
      check(P.ATELIER.has('castleThermoscope'),'仪表未载入');
      stand(at);aim(local(.6,-4.69),5.43);approx(frame('dial',20,true),0);
      key();
      waitFor(()=>f.heating?.reach>.19,'走近手轮');
      frame('touch',50);
      check(e.gh.temp==='mild','抓住前改动了室温');
      f.keys.add('b');frame('break',40);
      f.keys.clear();check(!f.wheel&&!f.heating&&e.gh.temp==='mild','离开仍然调温');
      stand(at);aim(local(.6,-4.54),4.49);frame('',40,true);
      key();frame('approach',94);
      check(e.gh.temp==='mild','走近时改动了室温');
      waitFor(()=>f.heating?.reach>.438,'抬手');
      frame('reach',44);views('reach');
      waitFor(()=>f.heating?.grip>.04,'抓住');
      frame('grasp');
      waitFor(()=>f.wheel?.touched,'换档');
      check(e.gh.temp==='warm','换档后没有生效');
      approx(frame('latched',0),0);
      views('latched');
      for(const i of [1,2,3,4]){
        const p=i/4;
        approx(frame('hot'+i,174),p*p*(3-2*p));
        if(i===2||i===4)views('hot'+i);
      }
      frame('relax',105);
      frame('return',153);
      frame('rest',248,true);
      check(!f.wheel&&!f.heating,'没有放松手势');
      key();waitFor(()=>f.wheel?.touched,'回中档');
      approx(frame('',348),.5);
      key();approx(frame('',0),.5);
      approx(frame('half',348),-.25);approx(frame('cold',348),-1);views('cold');
      check(e.gh.temp==='cool','反拨失效');
      frame('release',510,true);
      key();waitFor(()=>f.wheel?.touched,'冷到温');
      approx(frame('',696),0);frame('',506);
      S.reduceMotion=true;key(true);approx(frame('reduced',16),-1);
      check(!f.heating&&!f.wheel&&e.gh.temp==='cool','减少动效');
      stand(at);aim(local(.6,-4.343),3.23);frame('wheel',30,true);
      P.LIFE.setTemp('warm');approx(frame('',16),1,'同步花架面板');
      vent('sealed',20);
      P.LIFE.setTemp('cool');vent('open',20);
      P.LIFE.setTemp('mild');approx(frame('',16),0);
      aim(local(.6,-4.54),4.49);frame('read',30,true);
      S.reduceMotion=false;
      arr.push('E 逐档','抓握后换档','离开取消','同帧四视角','中途反转不断位','Shift+E','减少动态效果','花架同步');
    }
    stand(local(-1.38,-1.87));aim(local(-1.181,-3.85),5.92);frame('tulips',20);
    aim(local(-1.181,-3.85),2.626);frame('seedlings',20);
    stand(local(-2.061,-.88));aim(local(-1.181,-3.81),4.3);frame('shelf',20);
    stand(local(-.3,-.38));aim(local(.53,-4.5),5.24);frame('alcove',20);
    stand(local(.6,-1.93));aim(local(.6,-4.54),4.49);
    S.fpDist=5;f.camD=5;f._cam=null;frame('follow',30);
    // 从房门外顺着两条桥取实际能落脚的位置。每组冷暖照不挪动相机。
    S.fpDist=0;S.reduceMotion=true;
    const rail=[];
    for(const [name,angle] of [['house',door],['landing',door+17*Math.PI/20]]){
      let ok=false;
      for(const r of [10.456,9.327,8.715,8.136,7.364,6.986,6.528]){
        const q=[u+r*Math.cos(angle),v+r*Math.sin(angle)];
        const {z}=D.surf(...q,.81);
        if(!Number.isFinite(z)||z<-.724||z>.724||D.blocked(...q,z))continue;
        stand(q,false);
        rail.push([name,q,z]);ok=true;
        aim([u,v],9.463);frame('',30);frame(name,80);
        if(!baseline){
          P.LIFE.setTemp('warm');frame(name+'-shut',100);
          P.LIFE.setTemp('cool');frame(name+'-wide',100);
          aim([u,v],16.472);frame(name+'-top',100);
          P.LIFE.setTemp('mild');
        }
        break;
      }
      check(ok,'门廊取景失败 '+name);
    }
    stand(local(.271,-.096));
    aim([u+3.064*Math.cos(door+Math.PI*.55),v+3.064*Math.sin(door+Math.PI*.55)],13.82);
    frame('vault',32);
    arr.push(...rail.map(v=>v[0]+' 站位通过'));
    // 只为检查拼缝而设的外置机位，不当成玩家落脚处或正常跟随机位。
    // 渲染仍走同一份岛、时间、光照和顶点，球面与常规走路另作独立验收。
    if(probe){
      const draw=P.g3.draw;
      let view;
      P.g3.draw=(models,cfg,...args)=>{
        if(view&&cfg?.fp?.eye&&!cfg.pickAt&&!cfg.mode&&!cfg.occ&&!cfg.portTarget){
          rawView=[Math.round(cfg.w),Math.round(cfg.h)];
          cfg={...cfg,fp:{...cfg.fp,...view}};
        }
        return draw(models,cfg,...args);
      };
      const orbit=(a,r,z,h,fov=1.09)=>({
        eye:[u+r*Math.cos(a),v+r*Math.sin(a),z],
        yaw:a+Math.PI,pitch:Math.atan2((h-z)*1.155,r*2.83),fov,third:r
      });
      for(const [tag,pose] of [['portico',orbit(door+2.326,12.972,13.656,7.865,.91)],
        ['sunward',orbit(door+2.884,11.95,14.621,8.16,1.013)],
        ['top',orbit(door+1.546,4.066,20.152,16.076,.914)],
        ['crown',orbit(door+2.026,6.781,16.854,14.272,.863)]]){
        view=pose;
        for(const t of (baseline?['mild']:['warm','mild','cool'])){
          P.LIFE.setTemp(t);
          frame('probe-'+tag+'-'+t,56);
        }
      }
      P.g3.draw=draw;
    }
    F.dyn=raw;
    return {arr,photos,positions,frames:observed.length};
  },{hour,baseline,species:process.argv.find(v=>v.startsWith('--species='))?.slice(10),probe:process.argv.includes('--probe')});
  }catch(err){
    const saved=await page.evaluate(()=>window.__heatFailure?.()).catch(()=>null);
    if(saved){
      fs.writeFileSync(path.join(out,'fail.jpg'),Buffer.from(saved.frame,'base64'));
      for(const [id,b] of Object.entries(saved.images))fs.writeFileSync(path.join(out,hour+'-'+id+'.png'),Buffer.from(b,'base64'));
    }
    throw err;
  }
  for(const [id,b] of Object.entries(report.photos))fs.writeFileSync(path.join(out,hour+'-'+id+'.png'),Buffer.from(b,'base64'));
  delete report.photos;
  fs.writeFileSync(path.join(out,hour+'.json'),JSON.stringify(report,null,2));
  return {frames:report.frames,checks:report.arr,shots:Object.keys(report.positions)};
}
runPlaytest(run,{nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:process.argv.includes('--square')?{width:665,height:709}:{width:1084,height:720},setup:async page=>{
  page.setDefaultTimeout(150000);
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;let seed=3911;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  });
}}).catch(e=>{console.error(e.stack||e);process.exitCode=1;});
