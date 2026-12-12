// 极远景只提供大气和地平线。碰撞、生物、树木、建筑和近景保持真实几何。
// m 表示图像中心线在北向视野的偏移，v 为视平线在画面中的相对高度。
(function () {
  'use strict';
  const PP = window.PP = window.PP || {};
  const biomes = {
    metro:      {name:'metro',    m:.555,v:.543,air:[.92,1.,1.04]},
    brook:      {name:'brook',    m:.33,v:.572,air:[.92,1.02,1.]},
    home:       {name:'aerie',    m:.60, v:.63},
    forest:     {name:'canopy',   m:.29, v:.53, air:[.82,.98,.93]},
    jungle:     {name:'monsoon',  m:.235,v:.506,air:[.93,1.01,.96]},
    meadow:     {name:'downs',    m:.39, v:.533},
    lake:       {name:'lakeside', m:.801,v:.573,air:[.9,1.,1.02]},
    farm:       {name:'valley',   m:.62, v:.51, air:[1.07,1.01,.92]},
    garden:     {name:'garden',   m:.31, v:.515,air:[1.01,1.02,.98]},
    orchard:    {name:'orchard',  m:.635,v:.531,air:[1.02,1.,1.0]},
    coffee:     {name:'cloudforest',m:.345,v:.532,air:[1.01,1.015,.96]},
    pasture:    {name:'pasture',  m:.24, v:.552,air:[.98,1.01,1.03]},
    academy:    {name:'orrery',   m:.646,v:.523,air:[1.01,.98,1.035]},
    cave:       {name:'cavern',   m:.58, v:.54, rock:1},
    undergrove: {name:'luminous', m:.56, v:.57, rock:2},
    beach:      {name:'shoals',   m:.57, v:.56, air:[.83,1.03,1.08]},
    sea:        {name:'atoll',    m:.239,v:.486, air:[.91,1,1.04]},
    savanna:    {name:'grasssea', m:.43, v:.529,air:[1.09,1,.90]},
    desert:     {name:'mesa',     m:.70, v:.52, air:[1.25,1,.79]},
    snow:       {name:'glacier',  m:.59, v:.58, air:[.89,.98,1.12],polar:true},
    mountain:   {name:'highlands',m:.329,v:.548,air:[.96,.99,1.035]},
    antarctic:  {name:'shelf',    m:.667,v:.625,air:[.94,1,1.05],polar:true}
  };
  const profile = id => biomes[id] || biomes.home;
  const images = new Map(), bundles = new WeakMap();
  // 接近传送门时就开始解码。保留当前和临近两个目的地，避免按地图数量累加显存。
  function prepare(id) {
    if(typeof Image==='undefined')return null;
    const name = profile(id).name;
    let info = images.get(name);
    if(!info){
      const im = new Image();
      im.decoding = 'async';
      info = {name, im, loaded:false};
      // 源码双击、本机安装及网站都可离线装载，不请求本地文件访问权限。
      const script=document.createElement('script');
      script.src='art/vistas/'+name+'.js';
      info.ready=new Promise(resolve=>{
        script.onerror=()=>{script.remove();resolve(false);};
        script.onload=()=>{
          im.src=script.vista;
          script.vista=null;
          script.remove();
          im.decode().then(()=>resolve(true),()=>resolve(false));
        };
        document.head.appendChild(script);
      }).then(ok=>{
        info.loaded=ok;
        if(!ok)console.warn('远景加载失败，使用动态天空',name);
        return ok;
      });
    }else images.delete(name);
    images.set(name, info);
    if(images.size>3)images.delete(images.keys().next().value);
    return info;
  }

  // 通过和世界相同的焦距、宽高比、俯仰角与朝向反投影，
  // 用方向采样远景，只写入世界实体没有覆盖的像素。方位过南时压叠两端 4%。
  const vertex = `#version 300 es
    uniform vec4 uView;
    out vec3 vRay;
    void main(){
      vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;
      vec2 d=p*vec2(uView.w,1.)*uView.z;
      float cy=cos(uView.x),sy=sin(uView.x),cp=cos(uView.y),sp=sin(uView.y);
      vRay=vec3(vec2(cy,sy)*(cp-sp*d.y)+vec2(-sy,cy)*d.x,sp+cp*d.y);
      gl_Position=vec4(p,1.,1.);
    }`;
  const fragment = `#version 300 es
    precision highp float;
    uniform sampler2D uImage;
    uniform vec4 uLayout; // 中心，地平线，岩洞，极地
    uniform vec4 uLight; // 夜色，暮色，云量，时间
    uniform vec4 uWind;  // 风，雨虹，降水（雪为负），像素
    uniform vec3 uTop,uHaze,uSolar,uTint;
    in vec3 vRay;
    out vec4 pixel;
    float hash(vec2 p){
      vec3 t=fract(p.xyx*vec3(.1031,.1030,.0973));
      t+=dot(t,t.yzx+33.33);
      return fract((t.x+t.y)*t.z);
    }
    float field(vec2 p){
      vec2 i=floor(p),x=fract(p);x=x*x*(3.-2.*x);
      return mix(mix(hash(i),hash(i+vec2(1,0)),x.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),x.x),x.y);
    }
    vec3 vista(vec2 uv){
      float edge=.04;
      vec2 dx=dFdx(uv),dy=dFdy(uv);
      dx.x-=round(dx.x); dy.x-=round(dy.x);
      dx.x*=1.-edge;dy.x*=1.-edge;
      uv.x=fract(uv.x)*(1.-edge);
      vec3 a=textureGrad(uImage,uv,dx,dy).rgb;
      if(uv.x<edge){
        vec3 b=textureGrad(uImage,uv+vec2(1.-edge,0),dx,dy).rgb;
        a=mix(b,a,smoothstep(0.,edge,uv.x));
      }
      return a;
    }
    void main(){
      vec3 r=normalize(vRay);
      float az=atan(r.y,r.x)*.159154943+.25;
      vec2 uv=vec2(az+uLayout.x,uLayout.y-asin(clamp(r.z,-1.,1.))*.68);
      vec3 plate=vista(uv);
      float night=uLight.x,twi=uLight.y,cloud=uLight.z,t=uLight.w;
      vec3 col=plate;
      if(uLayout.z>.5){
        // 穹顶与深渊收光。没有日月、彩虹和地表积雪。
        float mist=field(r.xy*vec2(4,10)+vec2(t*.017,t*.006))*smoothstep(-.8,.1,-r.z);
        col=plate*(.72+mist*.10+.035*sin(2.*t+4.*r.y));
        col+=vec3(.018,.05,.065);
        if(uLayout.z>1.5)col*=vec3(.97,1.03,1.025);
        col=mix(col,vec3(.027,.078,.14),1.-smoothstep(-.09,.12,uv.y)*smoothstep(-1.11,-.86,-uv.y));
      }else{
        float luma=dot(plate,vec3(.25,.61,.14));
        float high=smoothstep(.03,.63,r.z);
        float span=smoothstep(-.06,.21,uv.y)*smoothstep(-1.04,-.80,-uv.y);
        vec3 up=mix(uHaze,uTop,smoothstep(-.16,.69,r.z));
        col=mix(up,plate*uTint,span);
        // 暖色仅从地平线向上过渡，保留山谷与云影的局部层次。
        vec3 dusk=mix(uTop,uHaze,smoothstep(.0,1.,luma)*(.98-.52*high));
        col=mix(col,mix(up,dusk*vec3(1.06,.98,1.04)+plate*.10,span),twi);
        vec3 moonlit=vec3(.024,.045,.12)+plate*vec3(.12,.22,.36)*(.55+.48*luma);
        col=mix(col,mix(up,moonlit,span),night);
        col=mix(col,up*mix(.62,1.11,luma),cloud*.79);
        float fall=abs(uWind.z);
        if(fall>.01){
          // 同一场降水从地平线向高空过渡。以世界朝向采样，回头不会跳动。
          float ice=step(uWind.z,0.);
          float haze=smoothstep(-.118,.27,r.z);
          vec2 ray=r.xy*vec2(1.57,2.35)/(.268+max(.0,r.z));
          ray+=vec2(t*(.016+uWind.x*.033),.007*t);
          float bank=field(ray)*.563+field(ray*2.571+vec2(.66,.42))*.313+field(ray*7.82)*.124;
          float d=smoothstep(.23,.736,bank);
          float luminance=.79+.39*d;
          vec3 dark=mix(vec3(.339,.403,.493),vec3(.487,.576,.666),ice);
          vec3 light=mix(vec3(.716,.781,.806),vec3(.79,.835,.87),ice);
          vec3 cloudCol=mix(light,dark,smoothstep(.01,.728,r.z)*.76+.166*(1.-d));
          cloudCol*=luminance*(1.-.168*twi);
          cloudCol=mix(cloudCol,vec3(.062,.1,.16)*luminance,night);
          col=mix(col,cloudCol,fall*(.135+.686*haze)*(.83+.17*luma));
          cloud=max(cloud,.917*fall);
        }
        float sun=max(0.,dot(r,uSolar)), disc=length(r-uSolar);
        if(night>0.){
          // 正射到天球上半球，星光随世界转动，越接近远山越弱。
          vec2 p=r.xy*127./(.8+r.z*.73);
          float val=hash(floor(p));
          float stars=smoothstep(.969,.999,val)*(1.-smoothstep(.018,.188,length(fract(p)-.5)));
          col+=vec3(.85,.96,1.)*stars*(.67+.28*sin(180.*val+t*1.25))*high*(1.-cloud);
          if(uLayout.w>.5){
            float b=.35+.12*sin(r.x*9.+t*.18)+.06*cos(r.y*14.+t*.21);
            float ribbon=smoothstep(-.04,.01,r.z-b)*exp(-8.*abs(r.z-b));
            col+=mix(vec3(.09,.46,.35),vec3(.31,.10,.48),smoothstep(.33,.64,r.z))*ribbon*
              (.64+.36*field(r.xy*72.+t*.04))*(1.-cloud);
          }
          float moon=smoothstep(-.049,-.045,-disc);
          float shade=smoothstep(.038,.042,length(r-uSolar-vec3(.022,-.005,.015)));
          col+=(vec3(.74,.85,1.)*(.28*pow(sun,76.)+moon*(.21+.73*shade)))*(1.-cloud);
        }else{
          col+=vec3(1.,.80,.48)*(.31*pow(sun,11.)+.58*pow(sun,145.)+.66*(1.-smoothstep(.036,.043,disc)))*(1.-cloud);
          if(uWind.y>0.){
            float a=length(r-vec3(.974,.143,-.174));
            vec3 arc=.58+.42*cos((a-.73)*117.+vec3(.1,2.2,4.1));
            col+=arc*(1.-smoothstep(.013,.026,abs(a-.73)))*uWind.y*.23*smoothstep(.04,.23,r.z);
          }
        }
        // 高空薄云和岛底的云海有各自的空间方向、速度和尺度。
        if(r.z<-.20 || r.z>.42){
          vec2 p=r.xy/(.04+abs(r.z))*vec2(2.6,4.7)+vec2(t*(.009+.021*uWind.x),.004*t);
          float a=field(p)*.62+field(p*2.8+.14)*.26+field(p*6.8)*.12;
          if(r.z<0.){
            vec3 clouds=mix(uHaze*.87,mix(uHaze,vec3(1.),.8*(1.-night)),smoothstep(.28,.63,a));
            col=mix(col,clouds,smoothstep(.20,.78,-r.z)*.92);
          }else{
            float veil=smoothstep(.56,.86,a)*smoothstep(.42,.88,r.z);
            col=mix(col,mix(uHaze,vec3(1.),.4*(1.-night)),veil*(.41+.3*cloud));
          }
        }
      }
      if(uWind.w>0.)col=floor(col*uWind.w+.5)/uWind.w;
      pixel=vec4(col,1.);
    }`;
  function draw(gl,o,make) {
    const h=o.horizon;
    if(!h || !h.info.loaded)return false;
    let data=bundles.get(gl);
    if(!data){
      data={program:make(vertex,fragment),textures:new Map()};
      bundles.set(gl,data);
      gl.canvas.addEventListener('webglcontextlost',()=>bundles.delete(gl),{once:true});
    }
    const p=data.program,u=p.u,c=o.fp,b=profile(h.id),list=data.textures;
    gl.bindVertexArray(null);
    gl.useProgram(p);
    gl.activeTexture(gl.TEXTURE4);
    let texture=list.get(b.name);
    if(!texture){
      texture=gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      for(const wrap of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,wrap,gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,h.info.im);
      gl.generateMipmap(gl.TEXTURE_2D);
    }else{
      list.delete(b.name);gl.bindTexture(gl.TEXTURE_2D,texture);
    }
    list.set(b.name,texture);
    if(list.size>3){
      const first=list.keys().next().value;
      gl.deleteTexture(list.get(first));list.delete(first);
    }
    gl.uniform1i(u.uImage,4);
    gl.uniform4f(u.uView,c.yaw,c.pitch,Math.tan((c.fov||1.15)/2),o.w/o.h);
    gl.uniform4f(u.uLayout,b.m,b.v,b.rock||0,b.polar?1:0);
    gl.uniform4f(u.uLight,h.phase==='night'?1:0,h.phase==='dusk'?.96:h.phase==='dawn'?.61:0,h.overcast,o.time||0);
    gl.uniform4f(u.uWind,o.wind||0,h.rainbow,o.rain||-(o.flakes||0),o.posterize||0);
    gl.uniform3fv(u.uTop,o.skyTop);
    gl.uniform3fv(u.uHaze,o.skyBot);
    const mag=Math.hypot(...o.sun);
    gl.uniform3fv(u.uSolar,o.sun.map(x=>x/mag));
    gl.uniform3fv(u.uTint,h.tint);
    gl.depthMask(false);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.depthMask(true);
    gl.activeTexture(gl.TEXTURE0);
    return true;
  }

  function paint(ctx,x,y,w,h,o,yaw){
    const sky=o.horizon;
    if(!sky?.info.loaded || !w || !h)return false;
    const im=sky.info.im;
    const sw=Math.min(im.naturalWidth,im.naturalHeight*w/h);
    const sh=Math.min(im.naturalHeight,im.naturalWidth*h/w);
    const left=(.50+.39*Math.sin(yaw-.55))*(im.naturalWidth-sw);
    ctx.save();ctx.imageSmoothingEnabled=true;
    ctx.drawImage(im,left,(im.naturalHeight-sh)*.35,sw,sh,x,y,w,h);
    if(sky.phase!=='day'||sky.overcast>0){
      const style=(a,scale)=>'rgb('+a.map(v=>Math.round(255*v*scale)).join(',')+')';
      const g=ctx.createLinearGradient(0,y,0,y+h);
      const night=sky.phase==='night';
      g.addColorStop(0,style(o.skyTop,night?1.35:1.05));
      g.addColorStop(.53,style(o.skyBot,night?1.2:1.03));
      g.addColorStop(1,style(o.skyTop,night?1.6:1.45));
      ctx.globalCompositeOperation='multiply';ctx.fillStyle=g;ctx.fillRect(x,y,w,h);
      ctx.globalCompositeOperation='source-over';
      ctx.globalAlpha=night?.17:.25+.22*sky.overcast;ctx.fillRect(x,y,w,h);
    }
    ctx.restore();
    return true;
  }
  PP.HORIZON={profile,prepare,paint,draw};
})();
