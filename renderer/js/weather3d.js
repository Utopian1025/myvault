// 降水在世界坐标中下落。俯视深度图记录最高露天表面，静态几何变化时才重绘。
// 屋瓦、树叶、篷布、地板和水都接得住雨。正常深度测试再让近处的墙挡住远处的雨。
(function(){
  'use strict';
  const P=window.PP;
  const cache=new WeakMap(),SIZE=768;
  const ceilingVertex=`#version 300 es
    in vec3 aP;
    uniform vec2 uAxle, uRoofOrigin; uniform vec3 uAnchor;
    void main(){
      vec3 p=aP;
      if(any(notEqual(uAxle,vec2(0.))))p=vec3(mat2(uAxle,vec2(-uAxle.y,uAxle.x))*aP.xy,aP.z)+uAnchor;
      gl_Position=vec4((p.xy-uRoofOrigin)/52.,(48.-p.z)/128.,1.);
    }`;
  const ceilingFragment=`#version 300 es
    precision highp float;
    void main(){}`;
  const dropsVertex=`#version 300 es
    precision highp float;
    uniform highp sampler2D uRoof;
    uniform vec3 uEye;
    uniform vec2 uRoofOrigin;
    uniform vec4 uProjection; // yaw, pitch, focal, aspect
    uniform vec4 uAir;        // local time, wind, light, snow
    uniform vec4 uDrift; // 横向位移、同一时刻的速度
    uniform vec2 uPixel;
    uniform vec2 uScale;
    uniform float uStrength;
    uniform float uShelter;
    out vec2 vLocal;
    out float vAlpha;
    flat out float vCool;
    float random(uint x){
      x=(x ^ (x>>16u))*0x7feb352du;
      x=(x ^ (x>>15u))*0x846ca68bu;
      return float(x ^ (x>>16u))*(1./4294967296.);
    }
    vec4 project(vec3 pt){
      vec3 p=(pt-uEye)*vec3(uScale.x,uScale.x,uScale.y);
      vec2 hz=vec2(cos(uProjection.x),sin(uProjection.x));
      float sp=sin(uProjection.y),cp=cos(uProjection.y);
      float side=dot(vec2(-hz.y,hz.x),p.xy),fw=dot(hz,p.xy),up=p.z*cp-fw*sp,d=p.z*sp+fw*cp;
      return vec4(side*uProjection.z/uProjection.w,up*uProjection.z,(d*600.25-300.)/599.75,d);
    }
    void main(){
      uint k=uint(gl_InstanceID)*9u+15u;
      float t=uAir.x,wind=uAir.y,snow=uAir.w;
      float a=random(k),b=random(k+1u),c=random(k+2u),d=random(k+3u),e=random(k+4u);
      // 落点不依赖视角。跟随相机平移的边缘在体积末端淡出，转头时不会贴屏幕滑动。
      vec3 bounds=vec3(43.,43.,54.);
      // 周期与盒子边长相配。长时间开着时，雨丝不会因浮点误差卡成一层层横线。
      float drag=.74+.01*floor(c*40.);
      float down=.1*floor(mix(37.+14.*d,2.48+2.92*d,snow)*10.+.5);
      vec3 speed=vec3(uDrift.z*drag,uDrift.w,-down);
      vec3 center=vec3(a,b,c)*bounds+vec3(uDrift.x*drag,uDrift.y,-down*t);
      float phase=t*.011635528;
      if(snow>.5)center.xy+=vec2(sin(phase*138.+41.*b),cos(phase*76.+10.*a))*(.16+.37*e);
      vec3 delta=mod(center-uEye+bounds*.5,bounds)-bounds*.5;
      center=delta+uEye;
      float dist=length(delta*vec3(1,1,.407));
      vec4 now=project(center);
      vLocal=vec2(0);vAlpha=0.;vCool=0.;
      gl_Position=vec4(2.,2.,2.,1.);
      if(now.w<1.2 || dist>21. || abs(delta.z)>26.4 || abs(now.x)>1.25*now.w || abs(now.y)>1.25*now.w)return;
      vec2 uv=(center.xy-uRoofOrigin)/104.+.5;
      float cover=176.-256.*textureLod(uRoof,uv,0.).r;
      float clearance=center.z-cover;
      if(clearance<.16)return;
      vec4 back=project(center-speed*(.013+.011*e));
      vec2 drift=(back.xy/max(.2,back.w)-now.xy/now.w)/uPixel;
      float trail=length(drift);
      vec2 dir=trail>.001?drift/trail:vec2(0.,1.);
      vec2 norm=vec2(-dir.y,dir.x);
      // 蜂蜡兜帽挡住面前近处的降水。风雪与远处的景深、密度保留原样。
      float nearFade=smoothstep(1.25+uShelter*2.18,3.4+uShelter*2.76,now.w);
      float farFade=(1.-smoothstep(11.,20.7,dist))*(1.-smoothstep(19.,26.,abs(delta.z)));
      vec2 corners[4]=vec2[4](vec2(-1.,-1.),vec2(1.,-1.),vec2(-1.,1.),vec2(1.,1.));
      vec2 corner=corners[gl_VertexID];
      float sy=.00093/uPixel.y;
      float sz=clamp((1.06+e*.98)*20./now.w,1.04,3.26)*clamp(sy+.66,.94,1.79);
      float halfwidth=mix(clamp(.69+sz*.25,.7,1.48),sz,snow);
      float halflen=mix(clamp(trail*.5,1.45,21.),sz*(1.08+.22*a),snow);
      if(snow>.5) {
        // 近处雪片在风里转侧，远处只留柔和亮点。
        float angle=phase*floor(68.+63.*b)+46.*c;
        float turn=.5+.5*cos(angle);
        halfwidth*=.64+.36*turn;
        dir=vec2(cos(angle),sin(angle));
        norm=vec2(-dir.y,dir.x);
      }
      vec2 ofs=corner.x*norm*halfwidth+dir*(corner.y*halflen+(1.-snow)*halflen);
      gl_Position=now;gl_Position.xy+=ofs*uPixel*now.w;
      vLocal=corner;
      float opacity=mix((.226+.131*c)*(1.+.104*wind),.718+.237*b,snow);
      vAlpha=opacity*(.61+.39*uStrength)*nearFade*farFade*smoothstep(.16,mix(.67,.38,snow),clearance);
      vCool=e;
    }`;
  const dropsFragment=`#version 300 es
    precision highp float;
    in vec2 vLocal;
    in float vAlpha;
    flat in float vCool;
    uniform vec3 uLitSky;
    uniform vec4 uAir;
    out vec4 frag;
    void main(){
      float d=dot(vLocal,vLocal);
      float flake=1.-smoothstep(.18,1.,d);
      float streak=(1.-smoothstep(.02,1.,abs(vLocal.x)))*(1.-smoothstep(.22,1.,abs(vLocal.y)));
      vec3 tint=mix(vec3(.72,.86,.97),vec3(.97,.988,1.),vCool);
      tint=mix(tint,vec3(.984,.993,1.),uAir.w);
      tint*=mix(vec3(1.),vec3(.68,.776,.97),uAir.z*.88)*uLitSky;
      frag=vec4(tint,vAlpha*mix(streak,flake,uAir.w));
    }`;
  const waiting=new WeakMap();
  function prelink(gl,enqueue,collect){
    if(cache.has(gl)||waiting.has(gl)||gl.isContextLost())return;
    const ceiling=enqueue(ceilingVertex,ceilingFragment),drops=enqueue(dropsVertex,dropsFragment);
    waiting.set(gl,()=>({ceiling:collect(ceiling),drops:collect(drops)}));
    gl.canvas.addEventListener('webglcontextlost',()=>waiting.delete(gl),{once:true});
  }
  function create(gl,compile){
    const ready=waiting.get(gl);
    waiting.delete(gl);
    const {ceiling,drops}=ready?ready():{ceiling:compile(ceilingVertex,ceilingFragment),drops:compile(dropsVertex,dropsFragment)};
    const tex=gl.createTexture(),fb=gl.createFramebuffer(),vao=gl.createVertexArray();
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,SIZE,SIZE,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
    for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.NEAREST);
    for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
    gl.bindTexture(gl.TEXTURE_2D,null);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,tex,0);
    gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('天气深度贴图不可用');
    return {fb,tex,ceiling,drops,vao,key:null};
  }
  function climate(id,fx={},covered=false){
    if(covered)return {rain:0,flakes:0};
    if(P.env?.effectsAt){
      const local=P.env.effectsAt(id,fx);
      return {rain:Math.min(1,Math.max(0,local.rain||0)),flakes:Math.min(1,Math.max(0,local.snow||0))};
    }
    const sat=x=>Math.min(1,Math.max(0,+x||0));
    let rain=sat(fx.rain),flakes=sat(fx.snow);
    if(id==='antarctic'||id==='snow'){flakes=Math.max(rain,flakes);rain=0;}
    if(['coffee','jungle','beach','sea','savanna','desert'].includes(id)){
      if(id!=='desert')rain=Math.max(rain,flakes*.86);
      flakes=0;
    }
    if(id==='desert')rain=0;
    return {rain,flakes};
  }
  function prepare(gl,scenes,o,compile,drawSpan){
    const {rain=0,flakes=0}=o;
    if(!o.fp||(!rain&&!flakes)||o.cave||o.immersed)return;
    let state=cache.get(gl);
    if(state?.broken)return;
    gl.activeTexture(gl.TEXTURE8); // 6、7 供水面和手持物体的主材质使用
    try {
      if(!state){
        state=create(gl,compile);
        cache.set(gl,state);
        gl.canvas.addEventListener('webglcontextlost',()=>cache.delete(gl),{once:true});
      }
      // 车厢随线路移动。遮雨图的原点也要跟随，不能把岛心外 52 格看成一整片晴天。
      state.origin=o.roofOrigin||[24,24];
      const key=state.origin.join(',')+':'+scenes.filter(s=>s&&(!s.noShadow||s.roof)).map(s=>s.serial).join(':');
      if(state.key!==key){
        gl.bindFramebuffer(gl.FRAMEBUFFER,state.fb);
        gl.bindTexture(gl.TEXTURE_2D,null);
        gl.viewport(0,0,SIZE,SIZE);
        gl.clearDepth(1);gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.useProgram(state.ceiling);
        const u=state.ceiling.u;
        gl.uniform2fv(u.uRoofOrigin,state.origin);
        for(const s of scenes){
          if(!s||(s.noShadow&&!s.roof))continue;
          if(s.site){
            const a=s.site;
            gl.uniform2f(u.uAxle,a.c,a.s);
            gl.uniform3f(u.uAnchor,a.x,a.y,a.z);
          }
          gl.bindVertexArray(s.vao);
          drawSpan(s,0,s.count);
          if(s.site)gl.uniform2f(u.uAxle,0,0);
        }
        state.key=key;
      }
      return state;
    }catch(e){
      console.error('降水遮挡已停用',String(e));
      cache.set(gl,{broken:true});
      return null;
    }finally{
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.bindVertexArray(null);gl.activeTexture(gl.TEXTURE0);
    }
  }
  function draw(gl,scenes,o,compile,main,frame,w,h,mu,mz){
    const {rain=0,flakes=0}=o;
    if(!o.fp||(!rain&&!flakes)||o.cave||o.immersed)return;
    const state=cache.get(gl);
    if(!state||state.broken)return;
    gl.activeTexture(gl.TEXTURE8);
    try{
      const f=o.fp,u=state.drops.u;
      gl.useProgram(state.drops);
      gl.bindVertexArray(state.vao);
      gl.bindTexture(gl.TEXTURE_2D,state.tex);
      gl.uniform1i(u.uRoof,8);
      gl.uniform2fv(u.uRoofOrigin,state.origin);
      gl.uniform2f(u.uScale,mu,mz);
      gl.uniform3fv(u.uEye,f.eye);
      gl.uniform1f(u.uShelter,o.hood&&f.third<.6?1:0);
      gl.uniform4f(u.uProjection,f.yaw,f.pitch,1/Math.tan((f.fov||1.15)/2),w/h);
      gl.uniform2f(u.uPixel,2/w,2/h);
      // 改风速只改变下一段的运动，不把当前雨幕按游戏运行总时长搬到别处。
      const t=o.time||0,wind=o.horizon?.solar?.gust??o.wind??0;
      if(state.last==null||t<state.last)state.windDistance=t*wind;
      else state.windDistance+=(t-state.last)*wind;
      state.last=t;
      // 两阵长短不同的风叠加。雨丝沿位移曲线的切线倾斜，变风时只改变速度。
      const d=state.windDistance,a=.675*d,b=1.87*d,c=.787*d;
      const x=.45*t+3.24*d+.64*Math.sin(a)+.27*Math.sin(b);
      const y=.32*t-.56*d+.67*Math.sin(c);
      const vx=.45+wind*(3.24+.64*.675*Math.cos(a)+.27*1.87*Math.cos(b));
      const vy=.32+wind*(-.56+.67*.787*Math.cos(c));
      gl.uniform4f(u.uDrift,x%4300,y%43,vx,vy);
      const light=o.skyBot||[1,1,1],k=.17+.12*(o.horizon?.solar?.twi||0);
      gl.uniform3f(u.uLitSky,1-k+k*light[0],1-k+k*light[1],1-k+k*light[2]);
      gl.depthMask(false);
      gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      for(const snow of [0,1]){
        const strength=snow?flakes:rain;
        if(!strength)continue;
        gl.uniform4f(u.uAir,t%540,wind,o.lit||0,snow);
        gl.uniform1f(u.uStrength,strength);
        const count=Math.round((snow?5830:5820)*strength*(o.cel?.73:1));
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,count);
      }
    }catch(e){
      console.error('降水效果已停用',String(e));
      cache.set(gl,{broken:true});
    }finally{
      gl.bindVertexArray(null);gl.bindTexture(gl.TEXTURE_2D,null);gl.activeTexture(gl.TEXTURE0);
      gl.bindFramebuffer(gl.FRAMEBUFFER,frame);gl.viewport(0,0,w,h);
      gl.depthMask(true);gl.disable(gl.BLEND);gl.useProgram(main);
    }
  }
  P.WEATHER3D={climate,prelink,prepare,draw};
})();
