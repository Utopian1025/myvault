(function contactShadows(){
  'use strict';
  // 近景的短程遮蔽。在不透明物体绘完后读取当前帧深度，玻璃、水和双手随后照常绘制。
  // 不依赖模型类别，摆放后的家具、动物和转动的齿轮也会在接触处产生柔和阴影。
  const PP=window.PP;
  const vs=`#version 300 es
  void main() {
    vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;
    gl_Position=vec4(p,0.,1.);
  }`;
  const fs=`#version 300 es
  precision highp float;
  precision highp sampler2D;
  uniform sampler2D uDepth;
  uniform vec4 uAxis;
  out vec4 color;
  // 与引擎透视相机一致的近远平面。由深度重建视空间位置，避免远处墙面随镜头变黑。
  float depth(ivec2 p) {
    return 150./(600.-texelFetch(uDepth,p,0).x*599.75);
  }
  vec3 ray(ivec2 p){return vec3((vec2(p)+.5-uAxis.xy)*uAxis.z,-1.);}
  vec3 point(ivec2 p){return ray(p)*depth(p);}
  void main(){
    ivec2 pix=ivec2(gl_FragCoord.xy),size=textureSize(uDepth,0);
    if(any(lessThan(pix,ivec2(1)))||any(greaterThanEqual(pix,size-1)))discard;
    float z=depth(pix);
    if(z>105.)discard;
    vec3 center=ray(pix)*z;
    vec3 l=center-point(pix-ivec2(1,0)),r=point(pix+ivec2(1,0))-center;
    vec3 b=center-point(pix-ivec2(0,1)),t=point(pix+ivec2(0,1))-center;
    // 深度断面只取同侧的两个切向，不从远墙取法线。
    vec3 N=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(b.z)<abs(t.z)?b:t));
    float px=z*uAxis.z;
    float sizePx=clamp(1.48/px,4.,32.);
    float radius=sizePx*px;
    // 对向的几组短射线，固定屏幕位置。采样分散到内外两圈，避免时间噪点。
    float occ=0.;
    vec2 axis=vec2(.94754,.31964);
    for(int i=0;i<8;i++){
      float f=(float(i)+.72)*.125;
      ivec2 s=ivec2(round(axis*(1.+f*f*(sizePx-1.))));
      axis=mat2(-.36237,.93204,-.93204,-.36237)*axis;
      for(int j=0;j<2;j++){
        ivec2 p=clamp(pix+(j==0?s:-s),ivec2(0),size-1);
        vec3 d=point(p)-center;
        float dist=dot(d,d);
        float horizon=(dot(d,N)-max(.002,px*.12))*inversesqrt(dist+.000001);
        // 近乎共面的两段缓坡只有很小的遮挡立体角。将掠射分量按高度衰减，
        // 保留屋脚、石檐和落脚点的近垂直遮挡，压住地形三角边上细如铅笔的假接缝。
        float coverage=min(1.,1.926*max(0.,horizon)*max(0.,horizon));
        occ+=max(0.,horizon-.073)*coverage*(1.-smoothstep(radius*radius*.06,radius*radius*2.25,dist));
      }
    }
    float shadow=clamp(occ*(1./16.)*1.16,0.,.325)*(1.-smoothstep(45.,105.,z));
    color=vec4(1.-vec3(.99,.96,.80)*shadow,1.);
  }`;
  let fb=null,tex=null,program=null,lastGL=null,W=0,H=0,bypass=false;
  const pending=new WeakMap();
  function prelink(gl,enqueue,collect){
    if(pending.has(gl)||(lastGL===gl&&program))return;
    const job=enqueue(vs,fs);
    pending.set(gl,()=>collect(job));
    gl.canvas.addEventListener('webglcontextlost',()=>pending.delete(gl),{once:true});
  }
  function apply(gl,source,sceneP,mk,w,h,fov,preparing=false){
    if(gl!==lastGL){lastGL=gl;tex=null;fb=null;program=null;bypass=false;W=H=0;}
    if(bypass)return;
    const unit=7;
    try{
      if(!program){
        const primed=pending.get(gl);pending.delete(gl);
        program=primed?primed():mk(vs,fs);
        fb=gl.createFramebuffer();tex=gl.createTexture();
      }
      gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,fb);
      if(w!==W||h!==H){
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,w,h,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
        gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,tex,0);
        gl.drawBuffers([gl.NONE]);
        if(gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){bypass=true;return;}
        W=w;H=h;
      }
      if(preparing)return;
      gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.DEPTH_BUFFER_BIT,gl.NEAREST);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,source);
      gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.enable(gl.BLEND);
      gl.blendFunc(gl.ZERO,gl.SRC_COLOR);
      gl.useProgram(program);gl.bindVertexArray(null);
      gl.uniform1i(program.u.uDepth,unit);
      gl.uniform4f(program.u.uAxis,w*.5,h*.5,2*Math.tan(fov*.5)/h,0);
      gl.drawArrays(gl.TRIANGLES,0,3);
      return true;
    }catch(err){bypass=true;console.warn('设备无法绘制近景遮蔽',err);}
    finally{
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,source);
      gl.useProgram(sceneP);gl.activeTexture(gl.TEXTURE0);gl.disable(gl.BLEND);
      gl.depthMask(true);gl.enable(gl.DEPTH_TEST);
    }
  }
  // 只有靠近水面且本帧已有可读深度时才解析一次颜色，不增加场景绘制次数。
  let water=null;
  function waterColor(gl,source,w,h) {
    if(!water||gl!==water.gl){
      water={gl,fb:gl.createFramebuffer(),color:gl.createTexture(),w:0,h:0};
    }
    if(water.bypass)return false;
    try{
      gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D,water.color);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,water.fb);
      if(water.w!==w||water.h!==h){
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
        for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,gl.LINEAR);
        for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
        gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,water.color,0);
        if(gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){water.bypass=true;return false;}
        water.w=w;water.h=h;
      }
      gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
      return true;
    }catch(e){water.bypass=true;console.warn('使用简化水面',e);return false;}
    finally{gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,source);gl.activeTexture(gl.TEXTURE0);}
  }
  function forget(gl){
    if(lastGL===gl)lastGL=fb=tex=program=null;
    if(water?.gl===gl)water=null;
    pending.delete(gl);
  }
  PP.ContactShadows={prelink,apply,waterColor,forget,prepare:(gl,mk,w,h)=>apply(gl,null,null,mk,w,h,0,true)};
})();
