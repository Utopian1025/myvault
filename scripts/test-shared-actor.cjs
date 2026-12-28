// 同一只主角、同一时刻、同一位置，只移动相机。为了看清关节特意补拍侧面和反打。
// node scripts/test-shared-actor.cjs 目录 cat,dog idle,water,carry,walk,glide first,follow,high,side,front 928x560 [stage|inspect]。指面近拍用 Lout,Rout,Ltop,Rtop,Lin,Rin,Lpad,Rpad,Lup,Rup,Ltip,Rtip
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const [folder,animals='cat',modes='idle,water,carry,swim,walk,glide',views='first,follow,side',size='928x560',option]=process.argv.slice(2);
if(!folder)throw Error('需要证据目录');
const [width,h]=size.split('x').map(Number),height=h+44;
fs.mkdirSync(folder,{recursive:true});
const opts={nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width,height},async setup(page){
  page.setDefaultTimeout(150000);await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>0;
    let seed=1377192;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  });
}};
async function run(page){
  await page.evaluate(async option=>{
    const P=PP,I=P.isle,D=I.fpDebug,S=P.G.save.settings;
    if(!P.g3.init()||!await P.g3.fullWorld())throw Error('WebGL 2');
    const base=P.env.get();
    P.env.get=()=>({...base,time:{...base.time,hour:12.5,phase:'day',light:1},fx:{},season:'summer'});
    P.season=()=>'summer';
    Object.assign(S,{pet3d:true,fpKeysHide:true,fpMouse:false,islePix:false,weather:'clear',fpQ:'fine',
       fpFull:true,fpAdaptive:false,fpDist:0,worldHigh:false,fpMap:false,reduceMotion:true});
    await P.HORIZON.prepare(null).ready;
    if(!P.JOURNEY.enter(true))throw Error('展开游戏失败');
    const f=I.fpState(),cv=document.createElement('canvas');cv.width=P.G.W;cv.height=P.G.H;
    const x=cv.getContext('2d'),gl=P.g3.canvas().getContext('webgl2'),p=f.p;
    let stats={},params,raw,lastMesh;
    // 从真实 WebGL 缓冲回读掌部，交替端杯、收杆、摊手和更换物种，比较 CPU 合批路径。
    const probe=P.g3.actorBatch();
    let slots;
    function verifyPads(){
      if(!lastMesh)return;
      const m=new P.g3.Mesh(),t=lastMesh.t,base=P.FOLK_FACES.put,part={tailMesh:lastMesh};
      m.capturePet=probe.begin();
      base(m,part);
      slots=probe.upload(slots);
      if(!slots?.[0]?.bufs?.[2])throw Error('无角色顶点色');
      if(!t.palms)return;
      const cpu=new P.g3.Mesh();base(cpu,part);
      const colors=new Float32Array(t.C.length),input=gl.getParameter(gl.ARRAY_BUFFER_BINDING);
      gl.bindBuffer(gl.ARRAY_BUFFER,slots[0].bufs[2]);
      gl.getBufferSubData(gl.ARRAY_BUFFER,0,colors);
      gl.bindBuffer(gl.ARRAY_BUFFER,input);
      let hash=2166136261;
      const words=new Uint32Array(colors.buffer);
      for(let i=0;i<t.I.length;i++){
        const j=3*t.I[i];
        if(!t.palms.some(p=>j>=p.start&&j<p.start+p.target.length))continue;
        for(let u=0;u<3;u++){
          if(Math.abs(colors[j+u]-cpu.c[3*i+u])>1e-6)throw Error('合批失色 '+i);
          hash=Math.imul(hash^words[j+u],16777619);
        }
      }
      stats.padColors=hash>>>0;stats.palms=[...lastMesh.grip];
    }
    f._actorProbe=true;
    const put=P.FOLK_BODY.putHero;
    P.FOLK_BODY.putHero=(m,q,frame,eyes)=>{
      const ret=put(m,q,frame,eyes);
      if(q===p){stats.body=ret;stats.eyes=!!eyes;}
      return ret;
    };
    const gear=P.EQUIPMENT.draw;
    P.EQUIPMENT.draw=(m,hero)=>{
      gear(m,hero);stats.all=hero.objects.length;
    };
    const look=P.PROTAGONIST.draw;
    const closeHand=/^[LR](out|in|top|pad|tip|up)$/;
    function study(hero,view){
      const f=hero.frame,mesh=P.FOLK_BODY.clothPose(f);
      const R=P.FOLK_RIG.math,{add,sub,mul,cross,unit,dot,mix}=R;
      const points=[];
      // 记录两手的实际蒙皮顶点，覆盖动作中掌、拇趾和三根主指，不止记录腕点。
      let hash=2166136261;
      const words=new Uint32Array(mesh.P.buffer);
      for(let j=0;j<mesh.t.muscle.length;j++){
        const name=mesh.t.slots[mesh.t.muscle[j]];
        if(!/^(?:finger|thumb|paw)/.test(name))continue;
        for(let a=j*3;a<j*3+3;a++)hash=Math.imul(hash^words[a],16777619);
        if(name.includes(view[0]))points.push([...mesh.P.subarray(3*j,3*j+3)]);
      }
      stats.hands=hash>>>0;lastMesh=mesh;
      if(!closeHand.test(view))return;
      const mid=points.reduce((p,q)=>add(p,q,1/points.length),[0,0,0]);
      const side=view[0]==='R'?1:-1,axis=f.rig.bones['paw'+view[0]];
      const d=unit(({out:[.62,side,.46],in:[1,-side*.55,-.27],top:[.05,side*.346,1],
        tip:[1,.079*side,.173],up:[.59,side*.29,-.68],pad:add(mul(axis[2],-side),axis[3],-.743)})[view.slice(1)]);
      const s=f.rig.style.scale;
      const eye=P.EQUIPMENT.world(f,add(mid,d,1.727*s));
      const yaw=f.yaw+Math.atan2(-d[1],-d[0]),pitch=Math.asin(-d[2]);
      params.orbit={eye,yaw,pitch,fov:.711,third:1};
      stats.inspection=params.orbit;
    }
    P.PROTAGONIST.draw=(m,p,hero,eyes)=>{
      if(params?.view&&p===f.p)study(hero,params.view);
      return look(m,p,hero,params?.orbit?false:eyes);
    };
    const draw=P.g3.draw;
    P.g3.draw=function(models,config,...args){
      if(params?.orbit&&config?.fp?.eye)config={...config,fp:{...config.fp,...params.orbit}};
      const frame=draw.call(this,models,config,...args);
      if(option==='stage'&&params&&frame&&config?.fp?.eye)raw=frame.toDataURL('image/jpeg',.976);
      return frame;
    };
    const real=performance.now.bind(performance);
    let now=real()+4000,t0=now;
    performance.now=()=>now;
    let pad;
    function openPad(){
      let best=-1e9,chosen=null;
      for(let x=16;x<41;x+=1.3)for(let y=26;y<50;y+=.88){
        const floor=D.surf(x,y,1.2);
        if(!Number.isFinite(floor.z)||floor.z<-.18||D.bodyHits(x,y,floor.z,8))continue;
        let score=-Math.hypot(x-28,y-40)*.028;
        for(let i=0;i<16;i++)for(let j=.5;j<=4.01;j+=.5){
          const u=x+Math.cos(i*.392699)*j,v=y+Math.sin(i*.392699)*j;
          if(Math.abs(D.surf(u,v,2).z-floor.z)>.24||D.bodyHits(u,v,floor.z,6.2))break;
          score++;
        }
        if(score>best){best=score;chosen={u:x,v:y,lv:1,z:floor.z};}
      }
      return chosen;
    }
    function pos(sp,mode){
      if(!P.SPECIES[sp])throw Error('物种 '+sp);
      const coat=P.SPECIES[sp].coats[0],n=P.Pet.create(sp,coat,'测试');
      p.d.species=sp;p.d.coat=coat;p.pal=n.pal;
      const [verb,percent]=mode.split('-'),fraction=percent?Number(percent)/100:.52;
      const swim=verb==='swim',glide=verb==='glide',jump=verb==='jump',walk=verb==='walk'||swim;
      now+=1937;t0=now;
      const fishing=verb==='rod'||verb==='fish',F=P.FORT;
      pad??=openPad();
      Object.assign(f.q,swim?{u:26.89,v:5.94,z:F.LAKE.z-4.25,lv:1}:glide?{u:24.6,v:50.42,z:22,lv:1}:
        fishing?{...F.FISH,z:D.surf(F.FISH.u,F.FISH.v,2).z}:pad);
      if(jump)f.q.z+=2.69;
      Object.assign(f,{yaw:swim?1.669:-1.594,pitch:swim?-.275:option==='down'?-1.117:-.12,glide,glideT:glide?now-925:0,air:glide||jump,swim,under:swim,
        pose:['sit','lie'].includes(verb)?verb:null,crouch:verb==='crouch',atPond:false,camZ:null,eyeH:null,
        _hwk:walk?1:0,_heroReport:null,_hero:null,_vmPose:null,_wa:null,_herr:'',_err:'',land:null,auto:null,bankAim:null,
        wood:verb==='wood'?5:0,work:null,twig:null,fish:null,cup:null,bob:walk?1.235:0,fade:0,aimT:-Infinity});
      f.keys.clear();if(walk)f.keys.add('f');
      p.anim=walk?'walk':'idle';
      const coffee={drink:'latte',roast:'medium',grind:'fine',art:'leaf',ice:false,sips:3};
      if(verb==='carry')f.cup=coffee;
      else if(fishing){
        f.fish={ph:'wait',scene:'home',...F.BOB,z:F.LAKE.z,t0:now-648,come:now+21000};
        f.yaw=Math.atan2(F.BOB.v-f.q.v,F.BOB.u-f.q.u);
      }
      else if(!['walk','idle','crouch','sit','lie','wood','glide','swim','jump'].includes(verb)){
        const dur=2200;
        f.work={verb,tool:verb==='water'?'water':verb==='eat'?'eat':'use',dur,t0:now-dur*fraction,label:verb,
          ...(['sip','steam','art'].includes(verb)?{coffee}:{})};
      }
    }
    function paint(view){
      const first=view==='first',high=view==='high',dist=first?0:high?16:7;
      S.worldHigh=high;S.worldZoom=16;S.fpDist=high?14:dist;f.boom=high?1:0;f.camD=dist;
      f.last=t0;f._cam=f._camT=f.aim=f.waitPick=null;f.aimT=-Infinity;P.g3.cancelHover?.();
      const close=option==='pose'||option==='stage';
      const h=P.PROTAGONIST.height(p),a=f.yaw+({side:1.391,front:2.805,right:-1.613,back:.104,left:-2.516,face:Math.PI}[view]||0);
      const d=Math.max(2.162,h*(close?.586:1.048));
      params={view,orbit:/side|front|right|back|left|face/.test(view)?{eye:[f.q.u-d*Math.cos(a),f.q.v-d*Math.sin(a),f.q.z+h*(close?.874:.998)],
        yaw:a,pitch:close?-.251:-.161,fov:close?.814:1.061}:null};
      raw=null;stats={};x.clearRect(0,0,cv.width,cv.height);I.renderBack(x);if(option!=='stage')I.renderFront(x);
      const c=D.camera();
      if(option!=='inspect')verifyPads();
      if(f._err||f._herr||gl.getError()||gl.isContextLost())throw Error(f._err||f._herr||'WebGL 故障');
      return {...stats,cam:c,at:[f.q.u,f.q.v,f.q.z],species:p.d.species,height:h,work:f.work?.verb,cup:f.cup?.drink,
        rig:f._heroReport||null,png:(raw||cv.toDataURL('image/jpeg',.95)).split(',')[1]};
    }
    window.film={pos,paint};
  },option);
  const report=[],errors=[];
  for(const species of animals.split(','))for(const mode of modes.split(',')){
    await page.evaluate(([sp,mode])=>film.pos(sp,mode),[species,mode]);
    let first;
    for(const view of views.split(',')){
      const row=await page.evaluate(view=>film.paint(view),view);
      const key=[species,mode,view].join('_');
      fs.writeFileSync(path.join(folder,key+'.jpg'),Buffer.from(row.png,'base64'));
      delete row.png;report.push({key,...row});
      if(!first)first=row;
      if(row.padColors!==first.padColors)errors.push(key+' 掌垫随视角变色');
      if(JSON.stringify([row.species,row.at,row.work,row.cup])!==JSON.stringify([first.species,first.at,first.work,first.cup]))
        errors.push(key+' 相机改变了角色状态');
      if(['carry','rod','water','sip','eat','wood','art'].includes(mode)&&!row.rig?.gear?.length)errors.push(key+' 道具丢失');
      if(!row.body||row.eyes!==(!row.inspection&&!/side|front|right|back|left|face/.test(view)&&row.cam.third<.6))errors.push(key+' 主角或自身遮挡错误');
      if(view==='first'&&row.rig&&Math.hypot(...row.cam.eye.map((v,i)=>v-row.rig.eye[i]))>.00003)errors.push(key+' 镜头不在眼睛上');
      if(option!=='inspect'&&(!row.hands||row.hands!==first.hands))errors.push(key+' 两手蒙皮顶点随镜头变化');
      if(option!=='inspect'&&!row.rig)errors.push(key+' 没有共用角色坐标');
      if(option!=='inspect'&&row.rig?.signature!==first.rig?.signature)errors.push(key+' 角色或道具不同步');
      fs.writeFileSync(path.join(folder,'pairs.json'),JSON.stringify({report,errors},null,2));
    }
    console.log(species,mode,report.slice(-views.split(',').length).map(k=>[k.cam.third.toFixed(1),k.body||0,k.all||0].join('/')).join(' '));
  }
  if(errors.length)throw Error(errors.length+' 处切换不一致 '+errors.slice(0,6));
  return {photos:report.length,errors};
}
runPlaytest(run,opts).catch(e=>{console.error(e);process.exitCode=1;});
