// 先由岸边准星与真实键鼠进入水中、上浮扶岸，再验证各尺寸按键提示与伙伴章。多次往返另见 test-swimming。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const fs=require('node:fs'),path=require('node:path');
const dir=process.argv[2];
const sizes=(process.argv[3]||'1088x680,480x360,312x296').split(',').map(s=>s.split('x').map(Number));
async function verify(page){
  if(dir)fs.mkdirSync(dir,{recursive:true});
  const out=[],errors=[];
  await page.evaluate(async()=>{
    const P=PP,G=P.G,I=P.isle,S=G.save.settings,D=I.fpDebug;
    const canvas=document.getElementById('stage'),ctx=canvas.getContext('2d');
    if(!P.g3.init()||!await P.g3.fullWorld())throw Error('WebGL 2 未启动');
    await document.fonts.ready;
    Object.assign(S,{petBar:true,fpFull:true,fpHands:true,fpKeysHide:true,fpMouse:false,fpDist:0,
      fpQ:'fine',fpAdaptive:false,fpMap:true,islePix:false,weather:'clear',seasonFix:'summer'});
    const e=P.env.get();
    P.env.get=()=>({...e,time:{...e.time,hour:12,phase:'day',light:1}});
    await P.HORIZON.prepare(null).ready;
    P.setView('isle');I.sync();I.fpStart();D.rebuild();
    const f=I.fpState(),renderText=ctx.fillText.bind(ctx),band=P.ROAM_SETTINGS.band;
    let trace=[],cards=[];
    ctx.fillText=(s,x,y,...args)=>{
      if(typeof s==='string')trace.push([s,x,y]);
      return renderText(s,x,y,...args);
    };
    P.ROAM_SETTINGS.band=(g,x,y,w,h,...args)=>{
      if(g===ctx)cards.push([x,y,w,h]);
      return band(g,x,y,w,h,...args);
    };
    const paint=()=>{
      trace=[];cards=[];
      f.last=performance.now();f._cam=f._camT=null;f.aimT=-Infinity;
      ctx.clearRect(0,0,canvas.width,canvas.height);I.renderBack(ctx);I.renderFront(ctx);
      const gl=P.g3.canvas().getContext('webgl2');
      if(gl.getError()||gl.isContextLost()||f._err||f._herr)throw Error(f._err||f._herr||'WebGL 2 出错');
    };
    window.swimLayout={
      faceSpring(){
        const u=25,v=9.631;
        Object.assign(f.q,{u,v,z:D.surf(u,v,1.05).z,lv:1});
        Object.assign(f,{swim:false,under:false,atPond:false,air:false,camD:0,
          yaw:-Math.PI/2,pitch:-.534,auto:null,vz:0,pose:null,camZ:f.q.z,fade:0});
        f.keys.clear();paint();
        const eye=D.cam().eye,wl=P.FORT.LAKE.z;
        for(const y of [4.312,5.27,3.576,5.697]){
          f.pitch=-Math.atan2((eye[2]-wl)*1.155,(eye[1]-y)*2.83);
          paint();
          const target=D.hot();
          if(target?.k==='fish'&&!D.fpRange(target))return {eye,aim:y};
        }
        throw Error('岸边的准星无法选到泉水 '+JSON.stringify({q:f.q,eye,hot:D.hot()?.k,pitch:f.pitch}));
      },
      walkUntil(state){
        let previous=D.cam().eye,maxStep=0,n=0,at,err;
        const ready=()=>state==='toe'?f.q.v<7.46:state==='wet'?f.swim:
          state==='down'?f.swim&&!f.auto:state==='up'?f.swim&&f.atPond&&!D.eyeInWater():
          state==='hand'?f.stair?.brace>.67:!f.stair&&!f.swim;
        while(!ready()&&n++<480){
          f.last+=1000/60;D.tick(1/60);
          const eye=D.cam().eye;
          maxStep=Math.max(maxStep,Math.abs(eye[2]-previous[2]));
          previous=eye;
          if(!eye.every(Number.isFinite)||D.bodyHits(f.q.u,f.q.v,f.q.z,f.swim?1.3:7.8)){
            err='镜头或身体碰撞';break;
          }
        }
        if(!ready())err='动作未到达';
        if(maxStep>.918)err='相邻两帧眼位跳变';
        at={state,n,maxStep,eye:previous,q:{...f.q},swim:f.swim,under:f.under};
        if(err)throw Error(err+' '+JSON.stringify(at));
        paint();
        const captions=trace.map(t=>t[0]),prompts={toe:'停止涉水',wet:'停止下潜',hand:'停止上岸'};
        const toast=[...document.querySelectorAll('#ui>.toast:not(.out)')].map(el=>el.textContent);
        at.instructions=captions.filter(s=>/Esc|上浮|下潜|上岸|涉水|悬停/.test(s)).concat(toast);
        if(prompts[state]&&(!captions.includes('Esc')||!captions.includes(prompts[state])||
            captions.includes('从池口上岸')))throw Error('动作与提示不符 '+JSON.stringify(at));
        if(state==='dry'&&at.instructions.some(s=>/上浮|下潜|上岸|涉水|悬停/.test(s))){
          throw Error('离水后残留游泳提示 '+JSON.stringify(at));
        }
        return at;
      },
      async setup(place){
        if(place==='sea'){
          I.travel(place);D.rebuild();await P.HORIZON.prepare(place).ready;
          const u=12.2,v=41.6,lv=1,z=P.DEST.B.sea.wl-3.9;
          if(!P.DEST.inside(u,v,.5,'sea')||D.surf(u,v,P.DEST.B.sea.wl+.6).z>z-.3)throw Error('珊瑚礁机位未在可游的水里');
          Object.assign(f.q,{u,v,lv,z});
        }else{
          const u=26.89,v=4.44,z=P.FORT.LAKE.z-4.25;
          if(!D.waterAt(u,v)||D.bodyHits(u,v,z))throw Error('北泉机位未在可潜泳的水里');
          Object.assign(f.q,{u,v,z,lv:1});
        }
        Object.assign(f,{swim:true,under:true,atPond:false,bank:null,air:false,beacon:null,camD:0,fade:0,
          yaw:place==='sea'?3.53:1.669,pitch:-.295,vz:0,auto:null,pose:null});
        paint();
      },
      test(expanded){
        S.fpKeysHide=!expanded;window.dispatchEvent(new Event('resize'));I.layout();
        paint();paint();
        const bar=document.querySelector('.petbar')?.getBoundingClientRect();
        const labels=trace.filter(([s])=>/^(U|T|I|按住 I|上浮|找岸|找池口|水城档案|档案.*|回程|按住跟游)$/.test(s));
        const overlaps=bar?cards.filter(([x,y,w,h])=>x+w>bar.left&&x<bar.right&&y+h>bar.top&&y<bar.bottom):[];
        return {w:innerWidth,h:innerHeight,swim:f.swim,under:f.under,skip:f.aim||f.beacon?.t||null,labels,
          obsolete:trace.filter(([s])=>/水城|古城|水下遗迹|水道档案/.test(s)),
          words:trace.slice(-21).map(a=>a[0]),cards,bar:bar&&[bar.x,bar.y,bar.width,bar.height],overlaps,room:!!f.roomPop};
      }
    };
  });
  const journey=[];
  const shot=async key=>{
    if(dir){
      fs.writeFileSync(path.join(dir,'entry.json'),JSON.stringify(journey,null,2));
      await page.screenshot({path:path.join(dir,'entry-'+key+'.jpg'),quality:95,timeout:20000});
    }
  };
  journey.push(await page.evaluate(()=>swimLayout.faceSpring()));await shot('bank');
  await page.keyboard.press('e');
  const dive=page.locator('.seedpick [data-a="dive"]');
  await dive.waitFor({state:'visible',timeout:5000});await shot('menu');
  const b=await dive.boundingBox();await page.mouse.click(b.x+b.width*.5,b.y+b.height*.5);
  await page.evaluate(()=>{const f=PP.isle.fpState();if(!f.auto?.spring||f.swim)throw Error('选择下潜后没有沿浅滩走入');});
  for(const key of ['toe','wet','down','up','hand','dry']){
    if(key==='up')await page.keyboard.down('Space');
    if(key==='hand'){await page.keyboard.up('Space');await page.keyboard.press('e');}
    journey.push(await page.evaluate(k=>swimLayout.walkUntil(k),key));await shot(key);
    if(key==='toe'||key==='wet'||key==='hand'){
      await page.keyboard.press('e');
      await page.evaluate(stage=>{
        const f=PP.isle.fpState();
        if(document.querySelector('.seedpick')||!(stage==='hand'?f.stair:f.auto?.spring))throw Error('E 连按打断了当前动作 '+stage);
      },key);
    }
  }
  for(const area of ['spring','sea']){
    await page.evaluate(id=>swimLayout.setup(id),area);
    await page.waitForTimeout(2310);
    for(const [width,height] of sizes){
      await page.setViewportSize({width,height});
      for(const expanded of [false,true]){
        const info=await page.evaluate(k=>swimLayout.test(k),expanded);
        const id=area+'-'+width+(expanded?'-keys':'-brief');
        if(dir)await page.screenshot({path:path.join(dir,id+'.jpg'),quality:95,timeout:20000});
        const count=s=>info.labels.filter(a=>a[0]===s).length;
        const ok=info.swim&&info.under&&!info.overlaps.length&&!info.obsolete.length&&!count('T')&&
          (!info.skip&&!expanded?count('U')===1&&count('I')===1:count('U')<=1&&count('I')<=1)&&
          (expanded||!info.skip)&&!info.room;
        if(!ok)errors.push({id,...info});
        out.push({id,ok,...info});
        if(dir)fs.writeFileSync(path.join(dir,'dock.json'),JSON.stringify(out,null,2));
      }
    }
  }
  if(errors.length)throw Error(errors.length+' 处水下按键异常 '+JSON.stringify(errors[0]));
  return {layouts:out.length,keys:out.reduce((sum,k)=>sum+k.labels.length,0),entry:journey.length,errors};
}
runPlaytest(verify,{nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width:sizes[0][0],height:sizes[0][1]},setup:async page=>{
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
}}).then(r=>console.log(JSON.stringify(r))).catch(e=>{console.error(e);process.exitCode=1;});
