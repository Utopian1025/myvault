// node scripts/test-farm-sight.cjs OUT [--at=秒]
// 隔离农场第一盏灯的近景。保留一次真正绘制的场景，只旋转相机，分开量真实眼形、动作和边缘透视。
// --at 仅固定动物动作时钟和眨眼，用于第二次同帧对照。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=process.argv[2],arg=k=>process.argv.find(v=>v.startsWith('--'+k+'='))?.slice(k.length+3);
assert(out);fs.mkdirSync(out,{recursive:true});
const probe=require('./living-eye-gauge.cjs')();
const setup=async page=>{
  page.setDefaultTimeout(135000);
  await page.route('**/js/pets3dm.js',r=>r.fulfill({contentType:'text/javascript',body:probe}));
  await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>0;
    const Native=Date,start=+new Native(2026,6,18,11,36);
    window.Date=class extends Native{
      constructor(...a){super(...(a.length?a:[start+performance.now()]));}
      static now(){return start+performance.now();}
    };
    let seed=2072;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  });
};
async function audit(page){
  const r=await page.evaluate(async ({at})=>{
    const P=PP,I=P.isle,id='farm',g=P.g3;
    if(!g.init())throw Error('WebGL2');
    Object.assign(P.G.save.settings,{quiet:true,sound:false,ambient:false,fpKeysHide:true,fpFull:true,fpHands:true,fpDist:0,
      fpMouse:false,isleBg:true,fpQ:'fine',fpAdaptive:false,islePix:false});
    P.setView('isle');I.sync();I.fpStart();
    const gl=g.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    if(!await g.fullWorld()||g.worldStage()!=='full')throw Error('需要完整材质');
    const driver=gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
    const surface=document.createElement('canvas');
    surface.width=P.G.W;surface.height=P.G.H;
    const ctx=surface.getContext('2d'),D=I.fpDebug;
    if(P.HORIZON)await P.HORIZON.prepare(id).ready;
    I.travel(id);
    const f=I.fpState();
    D.rebuild();D.nav();
    f.keys.clear();f.auto=null;f.mx=f.my=null;f.fade=0;f.orbit=null;
    for(let j=0;j<18;j++)D.tick(1/30);
    // 对应 test-trail-surface --lights 的原始近灯第一机位。灯从草坡移开时仍可作同位对照。
    const q={u:20.721248806276723,v:37.844786392056896,z:.75,lv:1};
    Object.assign(f.q,q);
    Object.assign(f,{yaw:-2.5600834652704516,pitch:-.38838809833921806,air:false,swim:false,under:false,crouch:false,
      crouchT:false,vz:0,camZ:q.z,bankAim:null,_hero:null,_cam:null,_camT:null,waitPick:null,aim:null,waterPose:null,eyeH:null});
    for(let j=0;j<8;j++)D.tick(1/30);
    // 以下所有临时钩子只在隔离页面，正式客户端不保留高光和眼线顶点表。
    const K=2.83/1.155,read=(a,i)=>[a[i*3],a[i*3+1],a[i*3+2]];
    const packets=[],draw=g.draw,put=P.PET3DM.put;
    let current=null,layer=null;
    if(at!=null)P.PET3DM.put=(m,p,...a)=>put(m,p.wild&&p.d.species==='pig'?{...p,t:at,blinking:false}:p,...a);
    g.draw=function(s,o){if(o.fp&&!o.pickAt&&!o.cutPass&&!o.portTarget)layer={s,o};return draw.call(g,s,o);};
    window.eyeGauge=(t,v,info)=>{
      if(!t.watchEyes||info.sp!=='pig')return;
      const eyes=t.watchEyes.map(({center,side,rings})=>{
        if(!Number.isInteger(center)||center<0||rings.length!==12||rings.some(row=>row.length!==28||row.some(i=>i<0)))throw Error('真实眼环索引缺失');
        const ring=(a,k)=>rings[k].map(j=>read(a,j));
        return {center:read(v,center),side,iris:ring(v,6),lid:ring(v,9),pupil:ring(v,2),base:ring(t.P,2)};
      });
      packets.push(current={...info,eyes});
    };
    const paint=()=>{
      f.last=performance.now();ctx.clearRect(0,0,surface.width,surface.height);
      I.renderBack(ctx);I.renderFront(ctx);
      if(f._err||f._herr||gl.getError()||gl.isContextLost())throw Error(f._err||f._herr||'GL ERROR');
    };
    paint();
    if(!current){await new Promise(r=>setTimeout(r,150));paint();}
    if(!current||!layer)throw Error('缺少眼环或世界网格 '+JSON.stringify([packets.length,!!layer]));
    const frame=current,{s,o}=layer,cam={...o.fp},a=g.canvas(),W=a.width,H=a.height;
    const shots={};
    const photograph=key=>{shots[key]=a.toDataURL('image/png').split(',')[1]};
    photograph('01-original');
    // 同一帧、同一只眼球的真实尺寸和画面尺寸。两组顶点各取两条直径，避免用有倾角的外接矩形估圆。
    const sub=(v,w)=>v.map((x,i)=>x-w[i]),world=v=>[v[0]*K,v[1]*K,v[2]];
    const dist=(v,w)=>Math.hypot(...sub(v,w));
    const aim=(v,b)=>{const [x,y,z]=world(sub(v,b.eye));return {...b,yaw:Math.atan2(y,x),pitch:Math.atan2(z,Math.hypot(x,y))}};
    const projection=({eye,yaw,pitch,fov})=>v=>{
      const [x,y,z]=world(sub(v,eye)),c=Math.cos(yaw),s=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
      const r=-s*x+c*y,d=x*c+y*s,z1=z*cp-d*sp,f=H*.5/Math.tan(fov*.5)/(z*sp+d*cp);
      return [W*.5+r*f,H*.5-z1*f];
    };
    const dim=(v,fn=x=>x)=>{
      const ring=v.map(fn),w=dist(ring[0],ring[14]),h=dist(ring[7],ring[21]);
      return {w,h,aspect:w/h};
    };
    const eyes=frame.eyes.sort((a,b)=>dist(world(a.center),world(cam.eye))-dist(world(b.center),world(cam.eye)));
    const target=eyes[0],aimed=aim(target.center,cam),half={...cam,yaw:(cam.yaw+aimed.yaw)/2,pitch:(cam.pitch+aimed.pitch)/2};
    const views=[['01-original',cam],['02-between',half],['03-gaze',aimed]];
    const data=views.map(([k,lens])=>{
      if(lens!==cam){
        draw.call(g,s,{...o,fp:lens});photograph(k);
        if(gl.getError()||gl.isContextLost())throw Error(k+' GL');
      }
      const fn=projection(lens);
      return {k,yaw:lens.yaw,pitch:lens.pitch,fov:lens.fov,eye:lens.eye,
        eyes:eyes.map(e=>({side:e.side,px:fn(e.center),pupil:dim(e.pupil,fn),iris:dim(e.iris,fn),lid:dim(e.lid,fn)}))};
    });
    const metrics=({eyes,...record})=>({...record,eyes:eyes.map(e=>({side:e.side,center:e.center,base:dim(e.base),pupil:dim(e.pupil,world),
      iris:dim(e.iris,world),lid:dim(e.lid,world)}))});
    const still=metrics(frame);
    const pet={d:{species:'pig'},pal:Object.values(P.SPR.PAL.pig)[0],wild:true,iw:{d:0},groundAt:()=>frame.z};
    const changes=[];
    for(const anim of ['idle','walk'])for(const watch of [false,true])for(let tick=0;tick<8;tick++){
      current=null;
      put({m:[],capturePet:()=>true},{...pet,anim,t:tick*.273,iw:{d:tick*.191},watch},frame.u,frame.v,frame.z,frame.yaw,frame.height);
      if(current)changes.push(metrics(current));
    }
    return {shots,driver,W,H,still,data,changes};
  },{at:arg('at')?Number(arg('at')):null});
  const {shots,...info}=r;
  for(const [k,v] of Object.entries(shots))fs.writeFileSync(path.join(out,k+'.png'),Buffer.from(v,'base64'));
  fs.writeFileSync(path.join(out,'sight.json'),JSON.stringify(info,(_,v)=>typeof v==='number'?+v.toFixed(7):v,2));
  assert(!/software|swiftshader/i.test(r.driver));
  assert(r.still.eyes.length===2&&r.changes.length===32);
  const v=r.data[2].eyes[0].px;
  assert(Math.hypot(v[0]-r.W/2,v[1]-r.H/2)<.001);
  const [edge,between,mid]=r.data.map(q=>q.eyes[0]);
  for(const eye of r.still.eyes){
    assert(Math.abs(eye.pupil.aspect-eye.base.aspect)<.002,'待机或抬头时拉扁了瞳孔');
    assert(eye.pupil.aspect>.872&&eye.pupil.aspect<1.163,'仔猪瞳孔没有贴合眼窝');
    assert(eye.lid.aspect>.959&&eye.lid.aspect<1.245,'仔猪眼眶长度异常');
  }
  // 只在可重放的近灯同帧做画角对照。自然游走不能保证每次都恰好从镜头右侧经过。
  if(Number(arg('at'))===1.4&&r.still.anim==='idle'&&r.still.watch){
    assert(edge.pupil.aspect<1.59&&edge.lid.aspect<1.77&&edge.iris.aspect<1.66,'近灯时横向拉长超出预期');
    assert(mid.pupil.aspect>.81&&mid.pupil.aspect<1.22,'旋转至镜头中间后仍然扁长');
    assert(Math.abs(between.pupil.aspect-mid.pupil.aspect)<.244,'半程转头时比例跳动');
  }
  console.log(JSON.stringify({W:r.W,H:r.H,still:r.still,views:r.data.map(q=>q.eyes[0])},(_,x)=>typeof x==='number'?+x.toFixed(4):x));
}
runPlaytest(audit,{nativeGPU:true,viewport:{width:928,height:754},setup}).catch(e=>{console.error(e);process.exitCode=1;});
