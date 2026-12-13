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
  // 铰链到门梃的两条局部轴。行走检测不把活动件写进寻路栅格。
  // 从门前走近时挡在门板前，已在门内的玩家可沿内侧前后走，不会被旋转的门扇夹住。
  function clearance(at,last,opening){
    const x=Math.abs(at.side),y=at.depth;
    if(x>1.59||y<-1.8||y>.92||last?.depth>.01)return null;
    const angle=1.55*Math.max(0,Math.min(1,opening)),s=Math.sin(angle),c=Math.cos(angle);
    const f=1.3-x,along=f*c-y*s,d=f*s+y*c;
    const oldD=(1.3-Math.abs(last?.side??at.side))*s+(last?.depth??y)*c;
    if(opening<.00001&&x<1.43&&y>-.455&&(last?.depth??y)<=0)return {depth:-.455,side:at.side};
    if(along<-.19||along>1.522||d<-.457||d>.213&&oldD>.213)return null;
    const side=Math.sign(at.side)||1;
    if(s>.4&&oldD>.04){
      // 内侧倾斜平面滑动。保持步进方向，离门梃留出半径。
      const x1=Math.max(0,1.3-(.214-y*c)/s);
      if(x1>0&&x1<x)return {depth:y,side:side*x1};
      if(d>.212)return null;
    }
    if(oldD<.05&&c>.025){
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
  let fb;
  const stats={draws:0,reused:0,resizes:0,failed:0};
  function drop(gl){
    if(!fb)return;
    const old=fb;
    fb=null;
    if(old.gl===gl) {
      gl.deleteFramebuffer(old.buffer);gl.deleteRenderbuffer(old.depth);gl.deleteTexture(old.tex);
    }
  }
  function target(gl,w,h){
    if(fb&&fb.gl===gl&&fb.w===w&&fb.h===h)return fb;
    drop(gl);
    const buffer=gl.createFramebuffer(),tex=gl.createTexture(),depth=gl.createRenderbuffer();
    fb={gl,w,h,buffer,tex,depth};
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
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
    if(!ok||!buffer||!tex||!depth)throw Error('无法建立门内景深缓冲');
    stats.resizes++;
    return fb;
  }
  let retryAt=0;
  function render(gl,draw,o,w,h) {
    const req=o.beyond,now=performance.now();
    if(!req||!o.fp||o.pickAt||o.portTarget||now<retryAt)return null;
    const rect=windowOf(o.fp,req.from,w,h);
    if(!rect)return null;
    const f=camera(o.fp,req.from,req.to);
    const cameraKey=[...f.eye,f.yaw,f.pitch,f.fov,o.cel,w,h].join('/');
    const cap=o.cel?1:Math.min(1,1440/w,960/h);
    const tw=Math.max(2,Math.round(w*cap)),th=Math.max(2,Math.round(h*cap));
    // 门扇静止时让远景和原地呼吸的动物放慢更新。镜头一动，视差必须当帧同步。
    if(fb?.key===req.key&&fb.gl===gl&&fb.view===cameraKey&&now-fb.last<(rect.depth<-8?117:54)){
      stats.reused++;return fb.tex;
    }
    const x=Math.max(0,Math.floor(tw*rect.l)-3),y=Math.max(0,Math.floor(th*rect.t)-3);
    const scissor=[x,y,Math.min(tw,Math.ceil(tw*rect.r)+3)-x,Math.min(th,Math.ceil(th*rect.b)+3)-y];
    gl.activeTexture(gl.TEXTURE9);
    gl.bindTexture(gl.TEXTURE_2D,null);
    try{
      const frame=target(gl,tw,th),d=req.to;
      gl.activeTexture(gl.TEXTURE0);
      const scene=req.frame(f,now,rect.depth);
      if(!scene)return null;
      draw(scene.meshes,{...scene.options,fp:f,w:tw,h:th,k:1,ox:0,oy:0,scissor,
        portTarget:frame.buffer,portPlane:[d.nx,d.ny,d.u*d.nx+d.v*d.ny-.016,1],
        cel:o.cel,posterize:o.posterize,shadow:false,vox:true,contactShadows:false,msaa:false,
        rain:0,flakes:0,pets:[],rips:[],immersed:false,vm:null,beyond:null});
      frame.last=now;frame.key=req.key;frame.view=cameraKey;
      stats.draws++;stats.area=scissor[2]*scissor[3];stats.w=tw;stats.h=th;
      return frame.tex;
    }catch(err){
      drop(gl);stats.failed++;retryAt=now+4000;
      console.warn('暂以门灯照明',err);
      return null;
    }finally{
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.activeTexture(gl.TEXTURE0);
      gl.disable(gl.SCISSOR_TEST);gl.colorMask(true,true,true,true);gl.depthMask(true);
    }
  }
  P.DOORWAY={clearance,camera,turn,match,local,pad,windowOf,render,drop,stats:()=>({...stats})};
})();
