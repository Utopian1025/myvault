// node scripts/test-weather3d.cjs [folder] [id1,id2,...|lab]
// Render the same image with/without precipitation, compare real framebuffer pixels.
// A rain-free covered area must stay dry while the view through an opening changes.
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const [folder,which='forest,snow,antarctic,coffee,brook,metro,sea,lake,desert,castle']=process.argv.slice(2);
if(folder)fs.mkdirSync(folder,{recursive:true});
runPlaytest(async page=>{
  const lab=await page.evaluate(()=>{
    if(!PP.g3.init())throw Error('WebGL2 unavailable');
    const G=PP.g3,gl=G.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const driver=gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
    if(/swiftshader|warp|software|llvmpipe|basic render/i.test(driver))throw Error(driver);
    const w=520,h=328;
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    const fail=s=>{const e=gl.getError();if(e||gl.isContextLost())throw Error(s+' '+e)};
    const M=G.MAT;
    const ground=new G.Mesh();
    ground.box(-8,-8,-1,64,64,0,'#395a49');
    const v=G.upload(ground);
    const view={w,h,k:1,ox:0,oy:0,fp:{eye:[13,27,4],yaw:0,pitch:-.16,fov:1.05},vox:false,shadow:false,time:4.75,wind:.26,lit:0};
    const draw=(mesh,opts)=>{
      const img=G.draw([v,mesh],{...view,...opts});
      ctx.clearRect(0,0,w,h);
      ctx.drawImage(img,0,0);
      const rgb=ctx.getImageData(0,0,w,h).data;
      fail('lab');
      return rgb;
    };
    const diff=(a,b)=>{
      const r={left:0,right:0,n:0,peak:0};
      for(let i=0;i<a.length;i+=4){
        const delta=Math.max(...[0,1,2,3].map(j=>Math.abs(a[i+j]-b[i+j])));
        if(delta>3){
          const x=(i>>2)%w;
          if(x<w*.43)r.left++;
          if(x>w*.57)r.right++;
          r.n++;r.peak=Math.max(delta,r.peak);
        }
      }
      return r;
    };
    // 让同一屋顶走真实大场景的索引路径，露天、檐下、雨雪与多重采样都要一致。
    const plates=new G.Mesh();
    for(let i=0;i<64;i++)for(let j=0;j<52;j++){
      const x=-10+75*i/64,y=-12+82*j/52;
      plates.box(x,y,10,x+75/64,y+82/52,12,'#7d694f',M.plank);
    }
    const tiled=G.upload(plates);
    if(!tiled.corners)throw Error('large rain roof not indexed');
    const scores=[];
    for(const msaa of [false,true])for(const rain of [0,1]){
      const opts={rain,flakes:1-rain,msaa};
      const roof=(col,mat,y)=>{const m=new G.Mesh();m.box(-10,-12,10,65,y,12,col,mat);return G.upload(m)};
      const test=(mesh,x={})=>{
        // Keep identical wet-surface uniforms. Only skip the separate particle pass.
        const options={...opts,...x},emit=PP.WEATHER3D.draw;
        let before;
        PP.WEATHER3D.draw=()=>{};
        try{before=draw(mesh,options)}finally{PP.WEATHER3D.draw=emit}
        return diff(before,draw(mesh,options));
      };
      const open=test(null);
      const covered=roof('#7d694f',M.plank,70),dry=test(covered);
      const canopy=roof('#457f42',M.leaf,27.18);
      const edge=test(canopy);
      const wall=new G.Mesh();wall.box(13.19,-5,0,13.38,64,48,'#5e7784');
      const up=G.upload(wall),behind=test(up);
      const motion=diff(draw(null,opts),draw(null,{...opts,time:4.95}));
      const sea=test(null,{immersed:true}),cave=test(null,{cave:true});
      const again=test(null);
      const dryIndexed=test(tiled);
      const row={rain,msaa,open,dry,dryIndexed,edge,behind,motion,sea,cave,again};
      if(open.n<35||motion.n<40||dry.n||dryIndexed.n||behind.n||edge.left||edge.right<10||sea.n||cave.n||again.n!==open.n)throw Error('occlusion '+JSON.stringify(row));
      scores.push(row);
      for(const item of [covered,canopy,up])G.release(item);
    }
    G.release(tiled);G.release(v);
    const rows=[];
    for(const id of [...PP.DEST.LIST,null])for(const fx of [{rain:1},{snow:1},{rain:.45,snow:.4},{rain:0}]){
      const r=PP.WEATHER3D.climate(id,fx);
      if(id==='desert'&&(r.rain||r.flakes))throw Error('shelter '+id);
      if(['snow','antarctic'].includes(id)&&r.rain)throw Error('frost '+id);
      if(['coffee','jungle','sea','beach','savanna'].includes(id)&&r.flakes)throw Error('tropics '+id);
      if((!fx.snow&&!fx.rain)&&(r.rain||r.flakes))throw Error('clear '+id);
      rows.push({id,...fx,result:r});
    }
    return {driver,scores,rows};
  });
  console.log(lab.driver,lab.scores.map(s=>[s.rain,s.msaa,s.open.n,s.edge.right,s.motion.n]));
  if(folder)fs.writeFileSync(path.join(folder,'lab.json'),JSON.stringify(lab,null,2));
  if(which==='lab')return {rows:lab.rows.length,shots:0};
  await page.evaluate(()=>{
    const G=PP.g3,gl=G.canvas().getContext('webgl2'),I=PP.isle,env=PP.env.get();
    const fx={wind:.36,cloud:.7,rain:1,snow:0};
    PP.env.get=()=>({...env,time:{...env.time,phase:'day'},fx});
    PP.season=()=>fx.snow?'winter':'summer';
    Object.assign(PP.G.save.settings,{fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,fpDist:0,isleBg:true,fpQ:'fine',islePix:false});
    PP.setView('isle');I.sync();I.fpStart();
    const canvas=document.createElement('canvas');canvas.width=PP.G.W;canvas.height=PP.G.H;
    const ctx=canvas.getContext('2d'),D=I.fpDebug;
    let counted=null,inspect=false,weather=null;
    const draw=PP.WEATHER3D.draw;
    // The same frame before/after the instanced draw, so a moving animal,
    // animated water or a glowing lamp cannot be mistaken for a raindrop.
    PP.WEATHER3D.draw=(...args)=>{
      if(!inspect)return draw(...args);
      const [gl,scenes,o,mk,prog,ms,w,h]=args;
      const fb=gl.createFramebuffer(),rb=gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER,rb);
      gl.renderbufferStorage(gl.RENDERBUFFER,gl.RGBA8,w,h);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,fb);
      gl.framebufferRenderbuffer(gl.DRAW_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,rb);
      const read=()=>{
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER,ms);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,fb);
        gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
        gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
        const p=new Uint8Array(4*w*h);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,p);
        gl.bindFramebuffer(gl.FRAMEBUFFER,ms);
        return p;
      };
      const a=read();
      draw(...args);
      const b=read();
      gl.deleteFramebuffer(fb);gl.deleteRenderbuffer(rb);
      let n=0,max=0;
      for(let i=0;i<a.length;i+=4){
        const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));
        if(d>3)n++;
        max=Math.max(d,max);
      }
      counted={n,max,w,h,rain:o.rain,flakes:o.flakes,eye:o.fp.eye,immersed:o.immersed};
    };
    const orig=G.draw;
    G.draw=(s,o)=>{if(o.fp&&!o.mode&&!o.pickAt&&!o.cutPass&&!o.occ&&!o.scissor)weather=[o.rain,o.flakes];return orig(s,o)};
    window.wetScene=async id=>{
      const snow=id==='coffee'||id==='sea'||id==='metro';
      Object.assign(fx,{rain:snow?0:1,snow:snow?1:0});
      const code=id==='castle'?null:id;
      if(code&&!PP.DEST.B[code])throw Error('unknown id '+id);
      const sprite=PP.HORIZON.prepare(code);
      if(sprite?.ready)await sprite.ready;
      I.travel(code);
      const f=I.fpState();D.rebuild();
      f.keys.clear();Object.assign(f,{auto:null,mx:null,my:null,fade:0,aimT:-Infinity});
      for(let k=0;k<18;k++)D.tick(1/30);
      const shoot=()=>{
        ctx.clearRect(0,0,canvas.width,canvas.height);
        f.last=performance.now();I.renderBack(ctx);I.renderFront(ctx);
        if(f._herr)throw Error(f._herr);
        if(gl.getError()||gl.isContextLost())throw Error(id+' GL');
      };
      inspect=false;shoot();await new Promise(r=>setTimeout(r,10));
      weather=counted=null;inspect=true;shoot();inspect=false;
      const row={id,weather,counted};
      const expected=PP.WEATHER3D.climate(code,fx);
      if(!weather||weather[0]!==expected.rain||weather[1]!==expected.flakes||
        ((expected.rain||expected.flakes)?!counted?.n:counted?.n))throw Error('live '+JSON.stringify(row));
      const r=I.rect(),shot=document.createElement('canvas');shot.width=r.vw;shot.height=r.vh;
      shot.getContext('2d').drawImage(canvas,-r.vx0,-r.vy0);
      return {row,png:shot.toDataURL().split(',')[1]};
    };
  });
  const scenes=[];
  for(const id of which.split(',')){
    const {row,png}=await page.evaluate(id=>window.wetScene(id),id);
    if(folder)fs.writeFileSync(path.join(folder,id+'.png'),Buffer.from(png,'base64'));
    console.log(id,row.weather,row.counted?.n||0);
    scenes.push(row);
  }
  if(folder)fs.writeFileSync(path.join(folder,'scenes.json'),JSON.stringify(scenes,null,2));
  return {rows:lab.rows.length,shots:scenes.length};
},{viewport:{width:900,height:620},nativeGPU:true,async setup(page){
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0});
}}).catch(e=>{console.error(e);process.exitCode=1});
