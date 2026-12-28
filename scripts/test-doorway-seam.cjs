// 在眼睛离门板不到半步的位置检查门缝。将真实屏幕与同一帧对岸的实绘纹理
// 逐点比较，能发现“不黑屏、角色也能走，但有半截原场景远山漏出”的回归。
// node scripts/test-doorway-seam.cjs <目录> forest,metro,sea 800 540
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const fs=require('node:fs'),path=require('node:path');
const [folder='dist/door-check',places='forest,sea,metro',w='800',h='540']=process.argv.slice(2);
const width=+w,height=+h;
fs.mkdirSync(folder,{recursive:true});
async function test(page){
  const report=await page.evaluate(()=>{
    const P=window.PP,I=P.isle,D=I.fpDebug,G=P.g3,W=P.DOORWAY;
    if(window.petAPI||!G.init())throw Error('请用隔离浏览器运行');
    const gl=G.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const gpu=gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
    if(/swiftshader|basic render|software|warp|llvmpipe/i.test(gpu))throw Error(gpu);
    const settings=P.G.save.settings,env=P.env.get();
    P.season=()=> 'summer';
    P.env.get=()=>({...env,time:{...env.time,hour:10.3,phase:'day',light:1},fx:{}});
    Object.assign(settings,{fpKeysHide:true,fpFull:true,fpHands:false,fpMouse:false,fpDist:0,fpFov:78,
      fpAdaptive:false,islePix:false,isleBg:true,fpQ:'fine'});
    P.setView('isle');I.sync();I.fpStart();
    const canvas=document.createElement('canvas');
    canvas.width=P.G.W;canvas.height=P.G.H;
    const ctx=canvas.getContext('2d'),f=I.fpState();
    const render=W.render,draw=G.draw;
    let active=false,captured;
    W.render=function(g,command,o,w,h){
      const tex=render.apply(this,arguments);
      if(active&&tex&&!o.pickAt){
        const old=g.getParameter(g.READ_FRAMEBUFFER_BINDING);
        const b=g.createFramebuffer(),l=W.stats(),r=new Uint8Array(l.w*l.h*4);
        g.bindFramebuffer(g.READ_FRAMEBUFFER,b);
        g.framebufferTexture2D(g.READ_FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,tex,0);
        g.readPixels(0,0,l.w,l.h,g.RGBA,g.UNSIGNED_BYTE,r);
        g.bindFramebuffer(g.READ_FRAMEBUFFER,old);
        g.deleteFramebuffer(b);
        captured={r,tw:l.w,th:l.h,w,h,depth:D.portalLocal({u:o.fp.eye[0],v:o.fp.eye[1]},o.beyond.from).depth};
      }
      return tex;
    };
    G.draw=function(s,o){
      const c=draw.apply(this,arguments);
      if(active&&captured&&c&&o.beyond&&!o.pickAt&&!o.mode){
        const {w,h}=captured;
        const screen=new Uint8Array(w*h*4);
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,screen);
        captured.screen=screen;
      }
      return c;
    };
    function setPose(back,dist,side=.12,yaw=0,pitch=-.144){
      const p=D.portalFrame(I.dest()),u=p.u-p.nx*dist-p.ny*side,v=p.v-p.ny*dist+p.nx*side,z=D.surf(u,v,p.z+2.32).z;
      if(!Number.isFinite(z)||D.bodyHits(u,v,z,7.8))throw Error('起点不通 '+[u,v,z,back]);
      f.keys.clear();
      Object.assign(f.q,{u,v,z,lv:1});
      Object.assign(f,{yaw:Math.atan2(p.ny,p.nx)+yaw,pitch,air:false,vz:0,swim:false,under:false,auto:null,pose:null,camZ:null,
        crouch:false,crouchT:false,eyeH:null,bob:0,land:0,fade:0,_cam:null,_camT:null,bankAim:null});
    }
    function check(back,pose,picture){
      setPose(back,...pose);
      captured=null;active=true;
      I.renderBack(ctx);I.renderFront(ctx);active=false;
      if(!captured?.screen||f._herr||gl.getError()||W.stats().failed)throw Error('读不到门面 '+JSON.stringify([f._herr,W.stats(),pose]));
      const {w,h,tw,th,r,screen,depth}=captured;
      let samples=0,bad=0,worst=0,low=255,high=0;
      // 只看中央的门洞。离门框、边灯和手有足够余量，避免误算正常遮挡。
      for(let y=Math.floor(h*.253);y<h*.772;y+=5)for(let x=Math.floor(w*.31);x<w*.69;x+=5){
        const fx=(x+.5)*tw/w-.5,fy=(y+.5)*th/h-.5;
        const X=Math.floor(fx),Y=Math.floor(fy),u=fx-X,v=fy-Y;
        const j=4*(Y*tw+X),i=4*(y*w+x);
        let error=0;
        for(let channel=0;channel<3;channel++){
          const k=j+channel;
          const expected=(r[k]*(1-u)+r[k+4]*u)*(1-v)+(r[k+tw*4]*(1-u)+r[k+tw*4+4]*u)*v;
          error=Math.max(error,Math.abs(expected-screen[i+channel]));
          low=Math.min(low,expected);high=Math.max(high,expected);
        }
        samples++;bad+=error>5;worst=Math.max(worst,error);
      }
      const image=picture?G.canvas().toDataURL('image/jpeg',.93).split(',')[1]:null;
      return {back,pose,samples,bad,worst,depth,low,high,image,ok:high-low>31&&bad<samples*.003};
    }
    window.seam={
      begin(id,back){
        if(I.dest()!==(back?id:null))throw Error('路线不连续');
        settings.gateSel=id;setPose(back,2.32);D.doorPush(back);D.doorWalk();
      },
      check,
      cross(id,back){
        setPose(back,.365);f.keys.add('f');
        for(let i=0;i<80&&I.dest()!==(back?null:id);i++){D.tick(1/60);D.doorWalk();}
        f.keys.clear();
        if(I.dest()!==(back?null:id)||f.fade||D.bodyHits(f.q.u,f.q.v,f.q.z,7.8))throw Error('过门失败');
      }
    };
    return {gpu};
  });
  const poses=[[.071,.16,0,-.144],[.014,.22,0,.135],[.106,-.13,.234,-.17],[.152,-.214,-.082,.238],
     [.038,-.322,.32,-.393],[.017,.22,-.329,.353],[.085,.217,.248,0],[.002,.008,-.183,-.097]];
  report.rows=[];
  for(const id of places.split(','))for(const back of [false,true]){
    await page.evaluate(({id,back})=>seam.begin(id,back),{id,back});
    await page.waitForFunction(()=>{
      const s=PP.isle.fpDebug.portalStatus();
      if(s.error||s.fallback)throw Error(s.error||s.fallback);return s.ready;
    },null,{polling:100,timeout:45000});
    await page.waitForTimeout(995);
    for(const [i,pose] of poses.entries()){
      const {image,...row}=await page.evaluate(({back,pose,i})=>seam.check(back,pose,i===0||i===4),{back,pose,i});
      report.rows.push({...row,id});
      if(image)fs.writeFileSync(path.join(folder,id+'-'+(back?'home':'out')+'-'+i+'.jpg'),Buffer.from(image,'base64'));
    }
    fs.writeFileSync(path.join(folder,'proof.json'),JSON.stringify(report,null,2));
    await page.evaluate(({id,back})=>seam.cross(id,back),{id,back});
  }
  const missed=report.rows.filter(a=>!a.ok);
  if(missed.length)throw Error(missed.length+' 次近裁异常 '+JSON.stringify(missed.slice(0,2)));
  return {count:report.rows.length,samples:report.rows.reduce((n,o)=>n+o.samples,0),worst:Math.max(...report.rows.map(r=>r.worst))};
}
runPlaytest(test,{viewport:{width,height},nativeGPU:true,async setup(page){
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
}}).catch(err=>{console.error(err);process.exitCode=1;});
