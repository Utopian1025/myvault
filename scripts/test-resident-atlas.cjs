// 各岛观察点。实点地图，逐步走到动物旁，按实景 WebGL 编号验收，不把目标编号当成瞄准结果。
// node scripts/test-resident-atlas.cjs <证据目录> [all|metro,brook] [宽] [高] [--pins] [--follow|--high] [--linger=forest,orchard] [--hour=10] [--hud] [--turn]
const path=require('node:path'),fs=require('node:fs');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=process.argv[2],names=process.argv[3]==='all'?null:process.argv[3]?.split(',');
const width=Number(process.argv[4])||1112,height=Number(process.argv[5])||720;
const pins=process.argv.includes('--pins'),turn=process.argv.includes('--turn'),hud=turn||process.argv.includes('--hud');
const hour=Number(process.argv.find(x=>x.startsWith('--hour='))?.slice(7)??-1);
if(!Number.isInteger(hour)||hour< -1||hour>23)throw Error('无效的当地小时');
const lens=process.argv.includes('--high')?'high':process.argv.includes('--follow')?'follow':'eyes';
const linger=(process.argv.find(x=>x.startsWith('--linger='))||'').slice(9).split(',').filter(Boolean);
if(linger.length&&lens!=='follow')throw Error('--linger 需要 --follow');
if(out)fs.mkdirSync(out,{recursive:true});
if(hud&&linger.length)throw Error('可见区域和持续跟随分别运行');
// 通过正式合成器重画同一帧，量取实际提交的动物与提示位置。读取像素前
// 已结束所有动作更新。用网格的投影外接框检查（比只看准星更严格）。
function watchOverlay(P,pk){
  const D=P.DEST,S=P.ROAM_SETTINGS,H=P.COMPANION_HUD;
  const dyn=D.dyn,prompt=S.prompt,avoid=H.avoid;
  let chip,field,body,record=false;
  const stage=document.getElementById('stage').getContext('2d'),stroke=stage.stroke,marks=[];
  stage.stroke=function(){
    if(this.strokeStyle==='#fff5cf'){
      const t=this.getTransform();marks.push([t.e,t.f]);
    }
    return stroke.apply(this,arguments);
  };
  H.avoid=function(x,y,w,h){
    if(record)chip={x,y,w,h};
    return avoid.apply(this,arguments);
  };
  S.prompt=function(ctx,x,y,w,h,options){
    const t=ctx.getTransform();
    field={x,y,w,h,scale:[t.a,t.b,t.c,t.d,t.e,t.f],label:options.label,key:options.key,observing:options.observing};
    record=true;
    try{return prompt.apply(this,arguments);}finally{record=false;}
  };
  D.dyn=function(id,o){
    const pass=o.capturePet;
    return dyn.call(this,id,{...o,capturePet(t,p,n,code){
      if(code===pk*32)body=p.slice(0,t.P.length);
      return pass?.apply(this,arguments);
    }});
  };
  try{P.debug.render();}finally{D.dyn=dyn;S.prompt=prompt;H.avoid=avoid;stage.stroke=stroke;}
  if(!chip||!field||!body?.length)return {error:'未取得真实投影或提示',chip,field,vertices:body?.length};
  const C=P.isle.fpDebug.camera(),{x,y,w,h}=field;
  const [u,v,z]=C.eye,c=Math.cos(C.yaw),s=Math.sin(C.yaw);
  const a=Math.cos(C.pitch),b=Math.sin(C.pitch),scale=h*.5/Math.tan(C.fov*.5);
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
  for(let j=0;j<body.length;j+=3){
    const dx=body[j]-u,dy=body[j+1]-v,dz=(body[j+2]-z)*1.155/2.83;
    const front=dx*c+dy*s,depth=front*a+dz*b;
    if(depth<=.01)continue;
    const r=scale/depth,i=x+w*.5+(dy*c-dx*s)*r,k=y+h*.5-(dz*a-front*b)*r;
    x0=Math.min(x0,i);x1=Math.max(x1,i);y0=Math.min(y0,k);y1=Math.max(y1,k);
  }
  const gap=b=>Math.max(x0-b.x-b.w,b.x-x1,y0-b.y-b.h,b.y-y1);
  const alerts=[...document.querySelectorAll('#ui>.toast[data-layer="3d"]:not(.out)')].map(e=>{
    const r=e.getBoundingClientRect(),b={x:r.x,y:r.y,w:r.width,h:r.height};
    return {...b,text:e.innerText,gap:gap(b)};
  });
  const reticle=marks.some(([u,v])=>Math.abs(u-(x+w*.5))<.01&&Math.abs(v-(y+h*.5))<.01);
  return {field,chip,body:[x0,y0,x1,y1],reticle,vertices:body.length/3,fov:C.fov,gap:gap(chip),alerts};
}

const opts={viewport:{width,height},nativeGPU:process.env.DESKTOPIA_GPU==='1',async setup(page){
  await page.addInitScript(h=>{
    window.requestAnimationFrame=()=>0;
    if(h!==-1){
      const now=Date.now,offset=new Date().setHours(h,25,0,0)-now();
      Date.now=()=>now()+offset;
    }
  },hour);
  if(hud)await page.addInitScript({content:'window.watchOverlay=('+watchOverlay.toString()+');'});
  await page.addInitScript({content:'window.residentSight=('+require('./animal-sight.cjs').toString()+');'});
}};
runPlaytest(async page=>{
  const list=await page.evaluate(async lens=>{
    if(!PP.g3.init()||!await PP.g3.fullWorld())throw Error('无法准备场景材质');
    const env=PP.env.get();
    PP.season=()=>'summer';PP.env.get=()=>({...env,time:{...env.time,phase:'day'},fx:{}});
    Object.assign(PP.G.save.settings,{fpHands:true,fpMouse:false,fpFull:true,fpKeysHide:true,fpDist:lens==='eyes'?0:lens==='high'?14:7,worldHigh:lens==='high',fpQ:'fine'});
    PP.G.save.flags.journalWelcome=1;
    if(!PP.JOURNEY.enter(true))throw Error('无法从桌宠展开世界');
    // 从玩家可见的目录、漫游分签与翻页按钮逐页核对。港口初始打开的是商街，不能用第一页代替整本索引。
    window.residentIndex=(g,id,pk,capture=false)=>{
      const D=PP.isle.fpDebug,{width:w,height:h}=g.canvas;
      const path=[],entries=[],visited=new Set();
      const background=capture&&g.getImageData(0,0,w,h);
      let m,picture;
      const fail=msg=>{throw Error(id+' '+w+'×'+h+' '+msg+' ['+path.join(' / ')+']');};
      const draw=()=>{
        if(background)g.putImageData(background,0,0);else g.clearRect(0,0,w,h);
        D.mapRender(g,w,h);
        m=D.mapState();
        if(!m?.r?.sc)fail('未打开地图');
      };
      const control=k=>m.controls.find(b=>b[4]===k);
      const hit=(x,y,b,p)=>{
        if(b<1||p<1||x<0||y<0||x+b>w+.5||y+p>h+.5)fail('目录项越出画面');
        D.mapClick(x+b/2,y+p/2);
      };
      const press=k=>{
        const b=control(k);if(!b)fail('找不到 '+k);
        path.push(k);hit(...b);draw();
      };
      D.mapToggle();draw();
      if(control('list')&&!m.open)press('list');
      if(id==='metro'&&control('shelf:walk'))press('shelf:walk');
      const count=m.pages;
      if(!Number.isInteger(count)||count<1)fail('目录页数无效');
      for(let page=0;page<count;page++){
        if(m.page!==page||visited.has(m.page)||m.pages!==count)fail('翻页顺序错误');
        visited.add(m.page);
        for(const {p,x,y,w,h} of m.links){
          if(!p.animal)continue;
          if(entries.includes(p.animal))fail('动物重复出现 '+p.animal);
          entries.push(p.animal);
          if(capture&&!picture)picture=g.canvas.toDataURL().split(',')[1];
          if(p.animal===pk){
            path.push('resident:'+pk);hit(x,y,w,h);
            if(D.mapState()||PP.isle.fpState().mapGoal?.animal!==pk)fail('没有选中对应动物');
            return path;
          }
        }
        if(page+1<count)press('next');
      }
      if(pk!=null)fail('目录中没有 '+pk);
      D.mapToggle();
      return {entries,pages:count,path,map:picture||(capture&&g.canvas.toDataURL().split(',')[1])};
    };
    return PP.DEST.LIST;
  },lens);
  const report=[],directories=[];
  const save=(id,src)=>{if(out&&src)fs.writeFileSync(path.join(out,id+'.png'),Buffer.from(src,'base64'));};
  for(const id of names||list){
    if(!list.includes(id))throw Error('未知目的地 '+id);
    const {pks,map,...directory}=await page.evaluate(async({id,shots,width,height})=>{
      const I=PP.isle,D=I.fpDebug;
      if(!await PP.HORIZON.prepare(id).ready)throw Error('未能载入远景 '+id);
      I.travel(id);D.rebuild();D.nav();
      const c=document.createElement('canvas');c.width=width;c.height=height;
      const g=c.getContext('2d');
      const draw=()=>{I.fpState().last=performance.now();I.renderBack(g);I.renderFront(g);};
      draw();
      const pks=PP.DEST.wildPositions(id).map(a=>a.pk);
      const gl=PP.g3.canvas().getContext('webgl2'),info=gl?.getExtension('WEBGL_debug_renderer_info');
      if(!gl||gl.isContextLost())throw Error('没有可用的 WebGL 场景 '+id);
      const renderer=gl.getParameter(info?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
      return {pks,renderer,...window.residentIndex(g,id,null,shots)};
    },{id,shots:!!out,width,height});
    save(id+'-atlas',map);
    directories.push({id,width,height,lens,...directory});
    if(out)fs.writeFileSync(path.join(out,'directories.json'),JSON.stringify(directories,null,2));
    if(directory.entries.length!==pks.length||pks.some(pk=>!directory.entries.includes(pk)))throw Error(id+' 岛上动物索引不全 '+JSON.stringify(directory));
    for(const pk of pks){
      const row=await page.evaluate(async({id,pk,shots,width,height,pins,linger})=>{
        const I=PP.isle,D=I.fpDebug,f=I.fpState(),g=PP.g3;
        f.keys.clear();f.mx=f.my=null;f.freeMouse=false;
        const c=document.createElement('canvas');c.width=width;c.height=height;const ctx=c.getContext('2d');
        const a=PP.DEST.wildPositions(id).find(a=>a.pk===pk);
        // 旧小窗口以图钉作为备用入口。保留这条独立检查，然后重新打开地图走完目录。
        let pin=null;
        if(pins){
          D.mapToggle();D.mapRender(ctx,width,height);
          // 港镇若从商街打开，先检查隐去的动物不会截获指针，再按真实页签去漫游页。
          const m=D.mapState(),via=[];
          const press=key=>{
            const c=m.controls.find(b=>b[4]===key);
            if(!c)throw Error(id+' '+pk+' 缺少控件 '+key);
            via.push(key);D.mapClick(c[0]+c[2]/2,c[1]+c[3]/2);D.mapRender(ctx,width,height);
          };
          if(id==='metro'&&m.r.section&&m.r.section!=='walk'){
            const spot=PP.ATLAS.nearest(m.r,m.stops,m.r.X(a.u),m.r.Y(a.v));
            if(spot?.animal)throw Error('隐去的动物仍能误选 '+pk);
            if(!m.controls.some(b=>b[4]==='shelf:walk'))press('list');
            press('shelf:walk');
            if(m.open)press('list');
            if(m.r.section!=='walk'||m.overlay)throw Error('未回到漫游地图 '+pk);
          }
          const r=m.r,x=r.X(a.u),y=r.Y(a.v);
          D.mapClick(x,y);
          pin={x,y,via,goal:f.mapGoal?.animal};
          if(D.mapState())D.mapToggle();
        }
        const route=window.residentIndex(ctx,id,pk);
        if(f.mapGoal?.animal!==pk ||D.mapState())throw Error(id+' '+pk+' 点击没有选中');
        let steps=0,blocked=0;
        for(;steps<1100&&(f.mapGoal||f.auto);steps++){
          D.tick(1/30);if(D.blocked(f.q.u,f.q.v,f.q.z))blocked++;
        }
        for(let j=0;j<12;j++)D.tick(1/30);
        f.aim=null;f.aimT=-Infinity;f.waitPick=null;g.cancelHover();
        for(let j=0;j<4&&!f.aim;j++){
          ctx.clearRect(0,0,width,height);f.last=performance.now();
          I.renderBack(ctx);I.renderFront(ctx);
          const gl=g.canvas().getContext('webgl2');
          gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
          if(gl.isContextLost()||gl.getError())throw Error('WebGL '+id);
          await new Promise(r=>setTimeout(r,0));
        }
        const hot=D.hot(), good=hot?.pk===pk&&hot?.k==='resident'&&!D.fpRange(hot);
        const png=shots&&c.toDataURL().split(',')[1];
        // 记录拾取帧的真实镜位，避免点击后打开观察页再读取到另一台镜头。
        const camera=D.camera(),view=camera.third?(PP.G.save.settings.worldHigh?'high':'follow'):'eyes';
        // 主角不参与拾取。即使 GPU 命中动物，也要确认画面中的身体、背包和帽子没挡住准星。
        const sight=camera.third?window.residentSight(PP,f,camera):null;
        const overlay=window.watchOverlay?.(PP,pk);
        if(good&&!overlay)I.click(hot);
        let hold=null;
        if(linger&&good){
          // 打完招呼后观察实景、手动环看。核对的是整帧后主角和相机的状态。
          const delta=c=>Math.hypot(c.eye[0]-camera.eye[0],c.eye[1]-camera.eye[1],(c.eye[2]-camera.eye[2])*1.155/2.83);
          hold={frames:0,shift:0,blocked:0,wrong:0};
          for(let j=0;j<8;j++){
            await new Promise(r=>setTimeout(r,34));
            D.tick(1/30);ctx.clearRect(0,0,width,height);f.last=performance.now();
            I.renderBack(ctx);I.renderFront(ctx);
            const c=D.camera();
            hold.frames++;hold.shift=Math.max(hold.shift,delta(c));
            if(!c.third||!f.bankAim?.animal||window.residentSight(PP,f,c).covered)hold.blocked++;
            if(f.bankAim?.animal!==pk)hold.wrong++;
          }
          const now=I.orbit();
          I.orbit({yaw:now.yaw+.01,pitch:now.pitch});
          const free=D.camera();
          hold.turn=delta(free);hold.released=!f.bankAim&&free.third>0;
          I.orbit(null);
        }
        const pos=n=>Math.round(n*100)/100;
        const spot=id==='metro'&&PP.COVE.lookout(pk);
        const offset=spot?Math.hypot(f.q.u-spot.u,f.q.v-spot.v):0;
        const people=[...(PP.TOWNLIFE.visible(id)||[]),...(id==='metro'?PP.METRO3D.traffic():[])];
        const space=people.filter(p=>Math.abs(p.z-f.q.z)<3.9).map(p=>Math.hypot(f.q.u-p.u,f.q.v-p.v));
        const clearance=space.length?pos(Math.min(...space)):null;
        return {id,pk,species:a.species,route,pin,overlay,steps,blocked,clearance,staff:people.map(p=>p.id||p.pk),where:[pos(f.q.u),pos(f.q.v),pos(f.q.z)],offset:pos(offset),view,
          origin:Array.from(camera.eye,pos),back:pos(camera.third||0),pitch:pos(camera.pitch),yaw:pos(camera.yaw),sight,hold,
          distance:pos(Math.hypot(f.q.u-a.u,f.q.v-a.v)),aim:f.aim||'',hot:hot?.pk,error:f._herr,
          ok:!!good&&(clearance==null||clearance>=1.16)&&(!pin||pin.goal===pk)&&!blocked&&!f._herr&&!f.swim&&!f.mapGoal&&!f.auto&&offset<.18&&I.dest()===id,png};
      },{id,pk,shots:!!out,width,height,pins:pins||id==='metro'&&width>=640,linger:linger.includes(id)});
      if(hud){
        if(out)await page.screenshot({path:path.join(out,id+'-'+pk+'-screen.png'),omitBackground:true});
        const o=row.overlay;
        if(!Number.isFinite(o?.gap)||o.gap<3||o.alerts.some(b=>b.gap<0)||o.field.key!=='E'||!o.field.observing||o.reticle)row.ok=false;
        if(turn){
          // 微转不到一度，仍对着同一目标，但已不处在地图锁定视角。重新合成并检查准星。
          row.turn=await page.evaluate(async pk=>{
            const f=PP.isle.fpState();
            f.yaw+=.0012;f._camT=null;
            let next;
            for(let i=0;i<5;i++){
              f.last=performance.now();next=window.watchOverlay(PP,pk);
              if(next.field?.label&&!next.error)break;
              await new Promise(r=>setTimeout(r,15));
            }
            return {released:!f.bankAim,tracking:next.field?.observing,shown:next.reticle,
              pk:PP.isle.fpDebug.hot()?.pk,why:next.error};
          },pk);
          if(!row.turn.released||row.turn.tracking||!row.turn.shown||row.turn.pk!==pk)row.ok=false;
          if(out)await page.screenshot({path:path.join(out,id+'-'+pk+'-turn.png'),omitBackground:true});
        }
        if(!await page.evaluate(pk=>{
          const I=PP.isle,hot=I.fpDebug.hot();
          if(hot?.k!=='resident'||hot.pk!==pk)return false;
          I.click(hot);return true;
        },pk))row.ok=false;
      }
      if(row.view!==lens)row.ok=false;
      if(row.sight&&(!row.sight.triangles||row.sight.covered||row.sight.gap<=.024))row.ok=false;
      if(row.hold&&(row.hold.shift>.1||row.hold.turn>.1||row.hold.wrong||row.hold.blocked||!row.hold.released))row.ok=false;
      save(id+'-'+pk,row.png);delete row.png;report.push(row);
      if(out)fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
      if(!row.ok)console.error('Failed',JSON.stringify(row));
    }
    console.error(id,pks.length);
  }
  const errors=report.filter(r=>!r.ok);
  if(errors.length)throw Error('未通过 '+errors.length+'/'+report.length);
  return {lens,worlds:directories.length,animals:report.length,pins:report.filter(r=>r.pin).length,steps:report.reduce((s,r)=>s+r.steps,0),blocked:report.reduce((s,r)=>s+r.blocked,0)};
},opts).catch(e=>{console.error(e);process.exitCode=1;});
