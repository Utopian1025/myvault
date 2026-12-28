// 门槛两侧共用一副透视相机，只有眼睛、朝向和当前世界的垂直基准会变。
// 离屏只画投影内的矩形。不复制主画布，也不让第二个世界继续打开另一扇门。
(function(){
  'use strict';
  const P=window.PP;
  const local=(q,p)=>({depth:(q.u-p.u)*p.nx+(q.v-p.v)*p.ny,side:-(q.u-p.u)*p.ny+(q.v-p.v)*p.nx});
  const turn=(a,b)=>Math.atan2(-b.ny,-b.nx)-Math.atan2(a.ny,a.nx);
  const match=(p,depth,side)=>[p.u-p.nx*depth+p.ny*side,p.v-p.ny*depth-p.nx*side];
  function camera(f,a,b) {
    const [u,v,z]=f.eye,{depth,side}=local({u,v},a);
    return {...f,eye:[...match(b,depth,side),b.z+z-a.z],yaw:f.yaw+turn(a,b)};
  }
  // 内扇先转到让人通过的位置，外扇随即沿铜轴向侧面折。相机、拾取、
  // 门上的铜饰和人的脚圈只读这两根局部轴，站在另一端也用同一条折线。
  function profile(opening){
    const t=Math.max(0,Math.min(1,opening)),a=1.55*t,c=Math.cos(a),s=Math.sin(a);
    const u=Math.max(0,(t-.68)/.32),b=a+u*u*(3-2*u)*.934;
    const cut=.652,x=1.3-cut*c,y=-cut*s;
    return [{x:1.3,y:0,c,s,from:0,to:cut},{x,y,c:Math.cos(b),s:Math.sin(b),from:cut,to:1.3}];
  }
  function closeToLeaf(leaves,x,y,r2=.093){
    if(!leaves)return false;
    for(const e of leaves){
      const i=e.x-x,j=e.y-y,t=Math.max(0,Math.min(e.to-e.from,i*e.c+j*e.s));
      if((i-e.c*t)**2+(j-e.s*t)**2<r2)return true;
    }
    return false;
  }
  // 两片折页后，外侧铜环有可能先于门板碰到肩膀。将真实的拉环、
  // 门闩、两段扇板投到平面，再用脚圈沿最近的表面滑动，避免外翼把人横推。
  function folded(at,last,leaves){
    const side=Math.sign(at.side)||1,sx=last?.side??at.side,sy=last?.depth??at.depth;
    const n=Math.max(1,Math.min(48,Math.ceil(Math.hypot(at.depth-sy,at.side-sx)/.103)));
    let x=sx*side,y=sy,moved=false;
    const ox=(at.side-sx)*side/n,oy=(at.depth-sy)/n,b=.212;
    const slide=(e,a,B,low,high)=>{
      const i=e.x-x,j=e.y-y,t=e.from+i*e.c+j*e.s,d=i*e.s-j*e.c;
      let u=t-Math.max(a,Math.min(B,t)),v=d-Math.max(low,Math.min(high,d));
      let k=u*u+v*v;
      if(k>=b*b-1e-8)return false;
      if(k<1e-9){
        // 门在眼前开合时才会落在板内，沿较近一面退开。
        v=(d>(low+high)*.5)?high-d+b:low-d-b;u=0;
      }else{
        const f=b/Math.sqrt(k)-1;
        u*=f;v*=f;
      }
      x-=e.c*u+e.s*v;
      y+=e.c*v-e.s*u;
      moved=true;
      return true;
    };
    for(let i=0;i<n;i++){
      x+=ox;y+=oy;
      const [a,e]=leaves;
      for(let k=0;k<5;k++){
        let q=slide(a,.009,a.to,-.158,.011);
        q=slide(e,e.from,1.296,-.158,.011)||q;
        q=slide(e,1.028,1.29,-.226,-.19)||q;
        q=slide(e,1.107,1.211,-.243,-.156)||q;
        // 城堡与对岸的局部轴相反，重叠止口只多留 0.048 格。
        q=slide(e,1.236,1.344,.001,.028)||q;
        if(!q)break;
      }
    }
    return moved?{side:x*side,depth:y}:null;
  }
  // 从门前走近时挡在门板前，转身时沿两段内侧滑动。门外的相机和人物
  // 可以绕到展开的外翼，已进门的人仍然可以立刻折返。
  function clearance(at,last,opening){
    const x=Math.abs(at.side),y=at.depth;
    if(x>2.357||y<-1.8||y>.92||last?.depth>.01)return null;
    if(opening<.00001&&x<1.43&&y>-.455&&(last?.depth??y)<=0)return {depth:-.455,side:at.side};
    // 合门时两个拉环靠得很近。先沿中心线等门缝变宽，不能在
    // 左右两扇的碰撞解之间来回横移，尤其是在低帧率下。
    const leaves=profile(opening);
    if(opening>.68||x>.939)return folded(at,last,leaves);
    const {c,s}=leaves[0],f=1.3-x;
    const along=f*c-y*s,d=f*s+y*c;
    if(along<-.19||along>1.522||d<-.457)return null;
    const oldD=(1.3-Math.abs(last?.side??at.side))*s+(last?.depth??y)*c;
    if(d>.213&&oldD>.213)return null;
    if(s>.4&&oldD>.04){
      const bound=Math.max(0,1.3-(.214-y*c)/s);
      if(bound>0&&bound<x)return {depth:y,side:Math.sign(at.side)*bound};
    }
    if(oldD<.05){
      const edge=-1.316*s-.244*c-.212;
      const next=Math.max(edge,(-.46-f*s)/c);
      if(next<y)return {depth:next,side:at.side};
    }
    return null;
  }
  const pad=.012;
  // 将门洞四个角转入相机空间，裁掉眼睛背后的部分后再做齐次除法。
  // 与顶点着色器的非等高格子保持一致。返回左上为原点的归一化区域。
  function windowOf(f,p,w,h) {
    const [u,v,z]=f.eye,q=local({u,v},p);
    if(q.depth>pad||q.depth<-42||Math.abs(q.side)>38||Math.abs(z-p.z)>33)return null;
    const cx=Math.cos(f.yaw),sy=Math.sin(f.yaw),cp=Math.cos(f.pitch),sp=Math.sin(f.pitch);
    const tt=.5/Math.tan((f.fov||1.15)*.5),points=[];
    for(const [s,t] of [[-1.302,.196],[1.302,.196],[1.302,9.304],[-1.302,9.304]]){
      const x=p.u+pad*p.nx-p.ny*s-u,y=p.v+pad*p.ny+p.nx*s-v,up=(p.z+t-z)*1.155/2.83;
      const forward=x*cx+y*sy;
      points.push([(y*cx-x*sy)*tt*h/w,(forward*sp-up*cp)*tt,forward*cp+up*sp]);
    }
    let l=Infinity,r=-Infinity,top=Infinity,bot=-Infinity;
    const project=(x,y,d)=>{
      const u=.5+x/d,v=.5+y/d;
      l=Math.min(u,l);r=Math.max(u,r);top=Math.min(v,top);bot=Math.max(v,bot);
    };
    const near=.0001;
    for(let i=0;i<4;i++){
      const a=points[i],b=points[(i+1)%4];
      if(a[2]>=near)project(...a);
      if((a[2]>=near)!==(b[2]>=near)){
        const k=(near-a[2])/(b[2]-a[2]);
        project(a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,near);
      }
    }
    if(r<=l||bot<=top||l>=1||r<=0||top>=1||bot<=0)return null;
    return {l:Math.max(0,l),r:Math.min(1,r),t:Math.max(0,top),b:Math.min(1,bot),depth:q.depth};
  }
  let fb,shade,lastVisible=0,idle=0,retryAt=0,lampRetry=0,reducedUntil=0;
  const stats={draws:0,reused:0,resizes:0,failed:0,shadowPasses:0,shadowHits:0,
    shadowMisses:0,fallbacks:0,sampled:0};
  function free(surface){
    if(!surface)return;
    const {gl,buffer,depth,tex}=surface;
    gl.deleteFramebuffer(buffer);
    if(depth)gl.deleteRenderbuffer(depth);
    gl.deleteTexture(tex);
  }
  function drop(){
    if(idle)clearTimeout(idle);
    idle=retryAt=lampRetry=reducedUntil=0;
    free(fb);free(shade);fb=shade=null;
  }
  // 回到桌宠时 g3.releaseWindow 会立即回收。人已离开门亭但还在世界中，短时回望可继续沿用。
  function expire(){
    const left=15000-(performance.now()-lastVisible);
    if(left>1)idle=setTimeout(expire,left);
    else drop();
  }
  function sampler(gl,tex){
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  }
  // 一次只保留一张对岸的静态投影图。换门、换光源时重绘，动物走动不失效。
  function shadows(gl,size,now){
    if(now<lampRetry)return null;
    if(shade?.size===size&&shade.gl===gl)return shade;
    free(shade);
    const buffer=gl.createFramebuffer(),tex=gl.createTexture();
    shade={gl,size,buffer,tex,key:null};
    try{
      if(!buffer||!tex)throw Error('无法分配投影图');
      sampler(gl,tex);
      gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT16,size,size);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
      gl.bindFramebuffer(gl.FRAMEBUFFER,buffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,tex,0);
      gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('投影图不可用');
      return shade;
    }catch(err){
      // 投影资源不足时仍应看见门后的实景。
      free(shade);shade=null;lampRetry=now+15000;stats.shadowMisses++;
      console.warn('暂时关闭门内投影',err);
      return null;
    }finally{
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindTexture(gl.TEXTURE_2D,null);
    }
  }
  function target(gl,w,h){
    if(fb&&fb.gl===gl&&fb.w===w&&fb.h===h)return fb;
    free(fb);
    const buffer=gl.createFramebuffer(),tex=gl.createTexture(),depth=gl.createRenderbuffer();
    fb={gl,w,h,buffer,tex,depth};
    if(!buffer||!tex||!depth)throw Error('无法分配门内缓冲');
    sampler(gl,tex);
    gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,w,h);
    gl.bindTexture(gl.TEXTURE_2D,null);
    gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
    gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);
    gl.bindRenderbuffer(gl.RENDERBUFFER,null);
    gl.bindFramebuffer(gl.FRAMEBUFFER,buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
    const ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    if(!ok)throw Error('无法建立门内景深缓冲');
    stats.resizes++;
    return fb;
  }
  function render(gl,draw,o,w,h) {
    const req=o.beyond,now=performance.now();
    if(!req||!o.fp||o.pickAt||o.portTarget||now<retryAt)return null;
    const rect=windowOf(o.fp,req.from,w,h);
    if(!rect)return null;
    if(fb&&fb.gl!==gl)drop();
    lastVisible=now;
    if(!idle)idle=setTimeout(expire,15000);
    const f=camera(o.fp,req.from,req.to);
    // 读整帧控制器的档位，门内不再单独追赶帧速。尺寸只随画质变化，走近一格不会重分配。
    const tier=P.isle?.fpState?.()?._pace?.tier||0;
    const cameraKey=[...f.eye,f.yaw,f.pitch,f.fov,o.cel,o.msaa,o.shadow,w,h,tier].join('/');
    // 门扇静止时让远景和原地呼吸的动物放慢更新。镜头一动，视差必须当帧同步。
    if(fb?.key===req.key&&fb.gl===gl&&fb.view===cameraKey&&now-fb.last<(rect.depth<-8?117:54)){
      stats.reused++;return fb.tex;
    }
    gl.activeTexture(gl.TEXTURE9);
    gl.bindTexture(gl.TEXTURE_2D,null);
    try{
      const budget=tier>=3?1180000:tier>=2?2020000:3686400;
      const allocate=pixels=>{
        const k=Math.min(1,Math.sqrt(pixels/(w*h)));
        return target(gl,Math.max(2,Math.round(w*k)),Math.max(2,Math.round(h*k)));
      };
      let frame;
      try{frame=allocate(now<reducedUntil?520000:budget);}
      catch(err){
        if(now<reducedUntil||w*h<=520000)throw err;
        stats.fallbacks++;reducedUntil=now+30000;
        frame=allocate(520000);
      }
      const {w:tw,h:th}=frame,d=req.to;
      const x=Math.max(0,Math.floor(tw*rect.l)-3),y=Math.max(0,Math.floor(th*rect.t)-3);
      const scissor=[x,y,Math.min(tw,Math.ceil(tw*rect.r)+3)-x,Math.min(th,Math.ceil(th*rect.b)+3)-y];
      const area=scissor[2]*scissor[3],near=area>=tw*th*.94;
      const strained=tier>=3||reducedUntil>now;
      // 极窄窗口即使在省电档，一整幅也不到常见视口的八分之一。最后半步和主画面
      // 共用采样，免得细枝和屋檐在这一步才突然变亮。正常视口的低档仍只用单采样。
      const narrow=tw*th<=180000&&reducedUntil<=now;
      const full=near&&(tier<2||narrow)&&tw===w&&th===h&&!!o.msaa&&!o.cel;
      gl.activeTexture(gl.TEXTURE0);
      const scene=req.frame(f,now,rect.depth);
      if(!scene)return null;
      const light=o.shadow===false?null:shadows(gl,strained?1024:2048,now);
      const before=light?.key;
      // 远看只画门洞。贴近门槛、门景已几乎占满画面时，先借主画面的多重采样和接触阴影。
      draw(scene.meshes,{...scene.options,fp:f,w:tw,h:th,k:1,ox:0,oy:0,scissor:full?null:scissor,
        time:o.time??scene.options.time,
        portTarget:frame.buffer,portPlane:[d.nx,d.ny,d.u*d.nx+d.v*d.ny-.016,1],
        cel:o.cel,posterize:o.posterize,shadow:!!light,portShadow:light,vox:true,
        motionShadows:(!strained&&rect.depth>=-8)||full,contactShadows:full,msaa:full,
        pets:[],rips:[],immersed:false,beyond:null});
      if(light){if(before!==light.key)stats.shadowPasses++;else stats.shadowHits++;}
      if(full)stats.sampled++;
      frame.last=now;frame.key=req.key;frame.view=cameraKey;
      stats.draws++;stats.area=area;stats.w=tw;stats.h=th;
      return frame.tex;
    }catch(err){
      drop();stats.failed++;retryAt=now+4000;
      console.warn('暂以门灯照明',err);
      return null;
    }finally{
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.activeTexture(gl.TEXTURE0);
      gl.disable(gl.SCISSOR_TEST);gl.colorMask(true,true,true,true);gl.depthMask(true);
    }
  }
  P.DOORWAY={profile,closeToLeaf,clearance,camera,turn,match,local,pad,windowOf,render,drop,
    stats:()=>({...stats,shadowSize:shade?.size||0,estimatedBytes:(fb?fb.w*fb.h*8:0)+(shade?shade.size**2*2:0)})};
})();
